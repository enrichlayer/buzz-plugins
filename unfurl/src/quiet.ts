// Quiet channels: where el-unfurl draws no link preview cards. A person chooses per channel, per community, on this
// device; where they have not chosen, EL Hub's team default decides (`unfurl.quietChannels`, channel names). Buzz
// tells a card only its message, not its channel, so a card is quiet when the conversation its window shows is a
// quiet channel (that channel and its threads); anywhere else (a plugin's page, a panel, search) cards show as before.
import type { RelaySnapshot } from "@buzz/author";
import {
  MAX_CHANNEL_NAME, MAX_QUIET_CHOICES, MAX_QUIET_COMMUNITIES, MAX_QUIET_KEY, MAX_QUIET_STORE_CHARS,
  MAX_TEAM_QUIET_CHANNELS, QUIET_STORE_KEY, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_KEY,
} from "./constants";
import type { NavigationView, RelayView } from "./host";
import type { HostChannel } from "./standard/host";
import { fieldOf, isObject, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import type { StoreStorage } from "./types";

/** The person's choices: per community partition (`origin:viewer`), quiet (true) or not (false) by channel id. */
export type QuietChoices = Map<string, Map<string, boolean>>;

/** A channel as the settings card lists it. */
export type QuietChannelRow = Readonly<{
  id: string;
  name: string;
  /** No cards in this channel. */
  quiet: boolean;
  /** The person chose for this channel (else the team default, if any, decides). */
  chosen: boolean;
  /** The team default names this channel. */
  teamDefault: boolean;
}>;

/** What the settings card can show: no connected community, its channels still loading, or its channels. */
export type QuietSettingsView =
  | Readonly<{ kind: "offline" }>
  | Readonly<{ kind: "loading" }>
  | Readonly<{ kind: "ready"; scope: string; rows: readonly QuietChannelRow[] }>;

/** The window events quiet channels listen to: `storage` (other windows) and EL Hub's TEAM_DEFAULTS_EVENT. */
export type QuietEvents = Pick<EventTarget, "addEventListener" | "removeEventListener">;

export type QuietChannels = Readonly<{
  /** Whether cards are quiet in the conversation this window shows now. */
  here(): boolean;
  /** Calls `listener` when what `here()` or `settingsView()` reads may have changed; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** The connected community's channels, each quiet or not, for the settings card. */
  settingsView(): QuietSettingsView;
  /** Records the person's choice for a channel of community `scope`, in this window and every other. */
  choose(scope: string, channelId: string, quiet: boolean): void;
}>;

/** What quiet channels are made from: this device's storage, the window's events, and Buzz's optional services. */
export type QuietOptions = Readonly<{
  storage: StoreStorage | null;
  events: QuietEvents | null;
  navigation: () => NavigationView | null;
  relay: () => RelayView | null;
}>;

/** A stored community partition or channel id: a non-empty string of at most MAX_QUIET_KEY characters. */
function isQuietKey(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_QUIET_KEY;
}

/** `map` with only its `max` newest entries (the last set), the oldest leaving first. */
function keepNewest<K, V>(map: Map<K, V>, max: number): Map<K, V> {
  for (const oldest of map.keys()) {
    if (map.size <= max) break;
    map.delete(oldest);
  }
  return map;
}

/** The person's choices in `storage`; anything malformed is dropped, and at most the caps are kept (the newest). */
export function readQuietChoices(storage: Pick<Storage, "getItem"> | null): QuietChoices {
  const choices: QuietChoices = new Map();
  const saved = readStoredJson(QUIET_STORE_KEY, storage);
  if (!isObject(saved) || saved.v !== 1) return choices;
  for (const community of list(saved.scopes)) {
    if (!Array.isArray(community) || !isQuietKey(community[0])) continue;
    const channels = new Map<string, boolean>();
    for (const entry of list(community[1])) {
      if (!Array.isArray(entry) || !isQuietKey(entry[0]) || typeof entry[1] !== "boolean") continue;
      channels.delete(entry[0]);
      channels.set(entry[0], entry[1]);
    }
    if (!channels.size) continue;
    choices.delete(community[0]);
    choices.set(community[0], keepNewest(channels, MAX_QUIET_CHOICES));
  }
  return keepNewest(choices, MAX_QUIET_COMMUNITIES);
}

/**
 * Writes `choices` to `storage`, least recently changed communities first, dropping the oldest communities until it
 * fits MAX_QUIET_STORE_CHARS. False when storage refused it (the choices then last for this session).
 */
export function writeQuietChoices(storage: StoreStorage | null, choices: QuietChoices): boolean {
  for (;;) {
    const value = JSON.stringify({ v: 1, scopes: [...choices].map(([scope, channels]) => [scope, [...channels]]) });
    const oldest = choices.keys().next();
    if (value.length > MAX_QUIET_STORE_CHARS && choices.size > 1 && !oldest.done) {
      choices.delete(oldest.value);
      continue;
    }
    return storage ? writeStored(QUIET_STORE_KEY, value, storage) : false;
  }
}

/** EL Hub's team default: the channel names in `unfurl.quietChannels`, or none when it is absent or malformed. */
export function readTeamQuietChannels(storage: Pick<Storage, "getItem"> | null): string[] {
  const names = fieldOf(fieldOf(readStoredJson(TEAM_DEFAULTS_KEY, storage), "unfurl"), "quietChannels");
  if (!Array.isArray(names)) return [];
  return names
    .filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= MAX_CHANNEL_NAME)
    .slice(0, MAX_TEAM_QUIET_CHANNELS);
}

/** A relay snapshot's community partition (`origin:viewer`, as Buzz builds it), or undefined. */
export function relayScope(snapshot: RelaySnapshot): string | undefined {
  if (snapshot.scope !== undefined) return snapshot.scope;
  return snapshot.origin && snapshot.viewer ? snapshot.origin + ":" + snapshot.viewer : undefined;
}

/** Whether the settings card lists a channel: a channel or forum the person is in, not a DM, Solo chat or huddle. */
function listedInSettings(channel: HostChannel): boolean {
  const type = channel.channelType;
  return (type === undefined || type === "stream" || type === "forum") && !channel.hidden && !channel.huddle &&
    !channel.archived && channel.viewerMembership?.joined !== false && channel.name.length > 0;
}

export function createQuietChannels({ storage, events, navigation, relay }: QuietOptions): QuietChannels {
  let choices = readQuietChoices(storage);
  let team = readTeamQuietChannels(storage);
  /** False once storage is missing or refused a choice: the choices in memory then hold for this session. */
  let stored = storage !== null;
  /** Reads the person's choices and the team default again from storage (choices only while it holds them). */
  function reread(): void {
    if (stored) choices = readQuietChoices(storage);
    team = readTeamQuietChannels(storage);
  }
  const listeners = new Set<() => void>();
  /** Set while anything listens: storage events keep `choices` and `team` current only then. */
  let detach: (() => void) | null = null;
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  /** With nothing listening, storage may have changed unseen: read it again before answering. */
  function current(): void {
    if (!detach) reread();
  }

  /** The conversation this window shows, or null for anything else (or a Buzz without navigation). */
  function shown(): Readonly<{ scope: string; channelId: string }> | null {
    try {
      const target = navigation()?.snapshot().entry.target;
      if (target?.kind !== "conversation") return null;
      const scope = target.scope.communityOrigin + ":" + target.scope.viewer;
      return isQuietKey(target.channelId) && isQuietKey(scope) ? { scope, channelId: target.channelId } : null;
    } catch {
      return null;
    }
  }

  /** The name of channel `channelId` of community `scope`, when Buzz's relay is connected to that community. */
  function channelName(scope: string, channelId: string): string | undefined {
    try {
      const snapshot = relay()?.snapshot();
      if (!snapshot || relayScope(snapshot) !== scope) return undefined;
      const channels = snapshot.session.channels;
      return (channels.get?.(channelId) ?? channels.list().channels.find(channel => channel.id === channelId))?.name;
    } catch {
      return undefined;
    }
  }

  /** Whether a channel is quiet: the person's choice, else whether the team default names it. */
  function quiet(scope: string, channelId: string, name: () => string | undefined): boolean {
    const chosen = choices.get(scope)?.get(channelId);
    if (chosen !== undefined) return chosen;
    if (!team.length) return false;
    const known = name();
    return known !== undefined && team.includes(known);
  }

  function here(): boolean {
    const place = shown();
    if (!place) return false;
    current();
    return quiet(place.scope, place.channelId, () => channelName(place.scope, place.channelId));
  }

  /** Listens to storage, EL Hub, navigation and the relay's channel list while anything listens here. */
  function attach(): () => void {
    reread();
    const stops: (() => void)[] = [];
    if (events) {
      const onStorage = (event: Event) => {
        const key = fieldOf(event, "key");
        // A null key: storage was cleared.
        if (key !== null && key !== QUIET_STORE_KEY && key !== TEAM_DEFAULTS_KEY) return;
        if (key !== TEAM_DEFAULTS_KEY && stored) choices = readQuietChoices(storage);
        if (key !== QUIET_STORE_KEY) team = readTeamQuietChannels(storage);
        notify();
      };
      const onTeamDefaults = () => {
        team = readTeamQuietChannels(storage);
        notify();
      };
      events.addEventListener("storage", onStorage);
      events.addEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
      stops.push(() => {
        events.removeEventListener("storage", onStorage);
        events.removeEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
      });
    }
    try {
      const nav = navigation();
      if (nav) stops.push(nav.subscribe(notify));
    } catch {
      // A navigation that cannot be followed: cards follow it when they next render.
    }
    // A channel's name arrives with the relay's channel list, which a new session (another community) replaces.
    let session: RelaySnapshot["session"] | undefined;
    let stopList: (() => void) | undefined;
    const followSession = (source: RelayView) => {
      try {
        const next = source.snapshot().session;
        if (next === session) return;
        stopList?.();
        session = next;
        stopList = next.channels.subscribeList(notify);
      } catch {
        stopList = undefined;
      }
    };
    try {
      const source = relay();
      if (source) {
        followSession(source);
        stops.push(source.subscribe(() => {
          followSession(source);
          notify();
        }));
      }
    } catch {
      // A relay that cannot be followed: names are read when cards next render.
    }
    stops.push(() => stopList?.());
    return () => {
      for (const stop of stops) {
        try {
          stop();
        } catch {
          // Already stopped.
        }
      }
    };
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    if (!detach) detach = attach();
    return () => {
      listeners.delete(listener);
      if (listeners.size || !detach) return;
      detach();
      detach = null;
    };
  }

  function settingsView(): QuietSettingsView {
    current();
    try {
      const snapshot = relay()?.snapshot();
      const scope = snapshot ? relayScope(snapshot) : undefined;
      if (!snapshot || !scope || !isQuietKey(scope)) return { kind: "offline" };
      const listed = snapshot.session.channels.list();
      const rows = listed.channels.filter(listedInSettings).map((channel): QuietChannelRow => ({
        id: channel.id,
        name: channel.name,
        quiet: quiet(scope, channel.id, () => channel.name),
        chosen: choices.get(scope)?.has(channel.id) === true,
        teamDefault: team.includes(channel.name),
      })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      if (!rows.length && listed.status !== "ready") return { kind: "loading" };
      return { kind: "ready", scope, rows };
    } catch {
      return { kind: "offline" };
    }
  }

  function choose(scope: string, channelId: string, isQuiet: boolean): void {
    if (!isQuietKey(scope) || !isQuietKey(channelId)) return;
    // Another window may have chosen meanwhile: start from what storage holds now.
    if (stored) choices = readQuietChoices(storage);
    const channels = choices.get(scope) ?? new Map<string, boolean>();
    channels.delete(channelId);
    channels.set(channelId, isQuiet);
    choices.delete(scope);
    choices.set(scope, keepNewest(channels, MAX_QUIET_CHOICES));
    keepNewest(choices, MAX_QUIET_COMMUNITIES);
    if (!writeQuietChoices(storage, choices)) stored = false;
    notify();
  }

  return { here, subscribe, settingsView, choose };
}
