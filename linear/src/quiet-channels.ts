// Quiet channels: where Linear draws no issue preview cards (the message accessory's previews and Buzz's link preview
// cards), because people there already discuss the issues. A person chooses per channel, per community, on this device
// in Settings -> Plugins -> Linear (QUIET_CHANNELS_STORAGE); where they have not chosen, EL Hub's team default decides
// (`linear.quietChannels` in TEAM_DEFAULTS_KEY, channel names matched exactly in the connected community). Read as
// el-unfurl reads its own (unfurl/src/quiet.ts): this device's storage, followed through `storage` events from other
// windows and EL Hub's TEAM_DEFAULTS_EVENT in this one, so a change applies without a reload. Issue key links, the
// issue panel and the Linear page are not affected.
import type { RelaySnapshot } from "@buzz/author";
import { QUIET_CHANNELS_STORAGE } from "./for-you";
import type { LinearRuntime } from "./runtime";
import { fieldOf, isObject, list } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";

/** EL Hub's team defaults in this device's storage, and the event it dispatches in this window when it writes them. */
export const TEAM_DEFAULTS_KEY = "enrichlayer.team-defaults.v1";
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
/** At most this many channel names or choices are read, each at most MAX_CHANNEL_NAME / MAX_QUIET_KEY characters. */
const MAX_QUIET_CHANNELS = 100;
const MAX_CHANNEL_NAME = 200;
const MAX_QUIET_COMMUNITIES = 32;
const MAX_QUIET_CHOICES = 200;
const MAX_QUIET_KEY = 256;
const MAX_QUIET_STORE_CHARS = 32_000;

/** The person's choices: per community partition (`origin:viewer`), quiet (true) or not (false) by channel id. */
export type QuietChoices = Map<string, Map<string, boolean>>;

/** A channel as the settings card lists it. */
export type QuietChannelRow = Readonly<{
  id: string;
  name: string;
  /** No issue preview cards in this channel. */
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

/** The team default's channel names (`linear.quietChannels`), or none when it is absent or malformed. */
export function readQuietChannelNames(storage: Pick<Storage, "getItem"> | null | undefined): string[] {
  const names = fieldOf(fieldOf(readStoredJson(TEAM_DEFAULTS_KEY, storage), "linear"), "quietChannels");
  if (!Array.isArray(names)) return [];
  return names.filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= MAX_CHANNEL_NAME)
    .slice(0, MAX_QUIET_CHANNELS);
}

const isQuietKey = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_QUIET_KEY;

function keepNewest<K, V>(map: Map<K, V>, max: number): Map<K, V> {
  for (const oldest of map.keys()) {
    if (map.size <= max) break;
    map.delete(oldest);
  }
  return map;
}

/** The person's per-channel choices in `storage`; malformed entries are dropped and caps are enforced. */
export function readQuietChoices(storage: Pick<Storage, "getItem"> | null | undefined): QuietChoices {
  const choices: QuietChoices = new Map();
  const saved = readStoredJson(QUIET_CHANNELS_STORAGE, storage);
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

export function writeQuietChoices(storage: Pick<Storage, "setItem"> | null | undefined, choices: QuietChoices): boolean {
  for (;;) {
    const value = JSON.stringify({ v: 1, scopes: [...choices].map(([scope, channels]) => [scope, [...channels]]) });
    const oldest = choices.keys().next();
    if (value.length > MAX_QUIET_STORE_CHARS && choices.size > 1 && !oldest.done) {
      choices.delete(oldest.value);
      continue;
    }
    return storage ? writeStored(QUIET_CHANNELS_STORAGE, value, storage) : false;
  }
}

/** The window's localStorage, or null where reading it throws. */
const windowStorage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

function relayScope(snapshot: RelaySnapshot | null): string | undefined {
  if (!snapshot) return undefined;
  if (typeof snapshot.scope === "string" && snapshot.scope.length > 0) return snapshot.scope;
  return snapshot.origin && snapshot.viewer ? `${snapshot.origin}:${snapshot.viewer}` : undefined;
}

/** Whether the settings card lists a channel: a channel or forum the person is in, not a DM, Solo chat or huddle. */
function listedInSettings(ch: unknown): ch is Readonly<{ id: string; name: string }> {
  const id = fieldOf(ch, "id");
  const name = fieldOf(ch, "name");
  if (typeof id !== "string" || !id || typeof name !== "string" || !name) return false;
  const type = fieldOf(ch, "channelType");
  const joined = fieldOf(fieldOf(ch, "viewerMembership"), "joined");
  return (type === undefined || type === "stream" || type === "forum") &&
    !fieldOf(ch, "hidden") && !fieldOf(ch, "huddle") && !fieldOf(ch, "archived") && joined !== false;
}

export type QuietChannels = Readonly<{
  /** Whether channel `channelId` of the connected community is quiet. */
  channel(channelId: string | undefined): boolean;
  /** Whether the conversation this window shows is a quiet channel (for a card Buzz tells only its message id). */
  here(): boolean;
  /** Calls `listener` when what these read may have changed; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** The connected community's channels, each quiet or not, for the settings card. */
  settingsView(): QuietSettingsView;
  /** Records the person's choice for a channel of community `scope`, in this window and every other. */
  choose(scope: string, channelId: string, isQuiet: boolean): void;
  /** Requests the connected community's channel list when the settings card mounts. */
  loadChannels(): void;
}>;

export function createQuietChannels(rt: LinearRuntime): QuietChannels {
  const { ctx } = rt;
  let names = readQuietChannelNames(windowStorage());
  let choices = readQuietChoices(windowStorage());
  let stored = windowStorage() !== null;
  const listeners = new Set<() => void>();
  let detach: (() => void) | null = null;
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const relay = (): RelaySnapshot | null => { try { return ctx.relay?.snapshot?.() ?? null; } catch { return null; } };

  function reread(): void {
    const storage = windowStorage();
    names = readQuietChannelNames(storage);
    if (stored) choices = readQuietChoices(storage);
  }

  /** The name of channel `channelId` in the connected community, when Buzz's channel list has it. */
  function channelName(channelId: string): string | undefined {
    try {
      const channels = relay()?.session?.channels;
      return (channels?.get?.(channelId) ?? channels?.list?.()?.channels?.find((item) => item.id === channelId))?.name;
    } catch {
      return undefined;
    }
  }

  function isQuietFor(scope: string | undefined, channelId: string, getName: () => string | undefined): boolean {
    if (scope) {
      const chosen = choices.get(scope)?.get(channelId);
      if (chosen !== undefined) return chosen;
    }
    if (!names.length) return false;
    const name = getName();
    return name !== undefined && names.includes(name);
  }

  function channel(channelId: string | undefined): boolean {
    if (!detach) reread();
    if (!channelId) return false;
    return isQuietFor(relayScope(relay()), channelId, () => channelName(channelId));
  }

  /** The channel the window's conversation shows, when it is in the connected community. */
  function shownChannel(): string | undefined {
    try {
      const target = ctx.navigation?.snapshot?.().entry.target;
      if (target?.kind !== "conversation") return undefined;
      const scope = relayScope(relay());
      return scope === `${target.scope.communityOrigin}:${target.scope.viewer}` ? target.channelId : undefined;
    } catch {
      return undefined;
    }
  }

  /** Follows storage, EL Hub, navigation and the relay's channel list while anything listens. */
  function attach(): () => void {
    reread();
    const stops: (() => void)[] = [];
    const refresh = () => { reread(); notify(); };
    const onStorage = (event: Event) => {
      const key = fieldOf(event, "key");
      // A null key: storage was cleared.
      if (key === null || key === TEAM_DEFAULTS_KEY || key === QUIET_CHANNELS_STORAGE) refresh();
    };
    try {
      window.addEventListener("storage", onStorage);
      window.addEventListener(TEAM_DEFAULTS_EVENT, refresh);
      stops.push(() => { window.removeEventListener("storage", onStorage); window.removeEventListener(TEAM_DEFAULTS_EVENT, refresh); });
    } catch { /* No window: the names are read when previews next render. */ }
    try { const off = ctx.navigation?.subscribe?.(notify); if (off) stops.push(off); } catch { /* Previews follow it when they next render. */ }
    // A channel's name arrives with the relay's channel list, which a new session (another community) replaces.
    let session: RelaySnapshot["session"] | undefined;
    let stopList: (() => void) | undefined;
    const followSession = () => {
      try {
        const next = relay()?.session;
        if (next === session) return;
        stopList?.();
        session = next;
        stopList = next?.channels?.subscribeList?.(notify);
      } catch { stopList = undefined; }
    };
    followSession();
    try { const off = ctx.relay?.subscribe?.(() => { followSession(); notify(); }); if (off) stops.push(off); } catch { /* Names are read when previews next render. */ }
    stops.push(() => stopList?.());
    return () => { for (const stop of stops) { try { stop(); } catch { /* Already stopped. */ } } };
  }

  function settingsView(): QuietSettingsView {
    if (!detach) reread();
    try {
      const snapshot = relay();
      const scope = relayScope(snapshot);
      if (!snapshot || !scope || !isQuietKey(scope)) return { kind: "offline" };
      const listed = snapshot.session?.channels?.list?.();
      if (!listed) return { kind: "offline" };
      const rawChannels = list(listed.channels);
      const rows = rawChannels.filter(listedInSettings).map((ch): QuietChannelRow => ({
        id: ch.id,
        name: ch.name,
        quiet: isQuietFor(scope, ch.id, () => ch.name),
        chosen: choices.get(scope)?.has(ch.id) === true,
        teamDefault: names.includes(ch.name),
      })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      if (!rows.length && listed.status !== "ready") return { kind: "loading" };
      return { kind: "ready", scope, rows };
    } catch {
      return { kind: "offline" };
    }
  }

  function choose(scope: string, channelId: string, isQuiet: boolean): void {
    if (!isQuietKey(scope) || !isQuietKey(channelId)) return;
    const storage = windowStorage();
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

  function loadChannels(): void {
    try {
      const ensure = fieldOf(relay()?.session?.channels, "ensureList");
      if (typeof ensure === "function") ensure.call(relay()?.session?.channels);
    } catch {}
  }

  return {
    channel,
    here: () => channel(shownChannel()),
    subscribe(listener) {
      listeners.add(listener);
      if (!detach) detach = attach();
      return () => {
        listeners.delete(listener);
        if (listeners.size || !detach) return;
        detach();
        detach = null;
      };
    },
    settingsView,
    choose,
    loadChannels,
  };
}
