// Quiet channels: where Linear draws no issue preview cards (the message accessory's previews and Buzz's link preview
// cards), because people there already discuss the issues. EL Hub's team default names them (`linear.quietChannels`
// in TEAM_DEFAULTS_KEY, channel names matched exactly in the connected community); there is no personal switch. Read
// as el-unfurl reads its own (unfurl/src/quiet.ts): this device's storage, followed through `storage` events from
// other windows and EL Hub's TEAM_DEFAULTS_EVENT in this one, so a change applies without a reload. Issue key links,
// the issue panel and the Linear page are not affected.
import type { RelaySnapshot } from "@buzz/author";
import type { LinearRuntime } from "./runtime";
import { fieldOf } from "./standard/json";
import { readStoredJson } from "./standard/storage";

/** EL Hub's team defaults in this device's storage, and the event it dispatches in this window when it writes them. */
export const TEAM_DEFAULTS_KEY = "enrichlayer.team-defaults.v1";
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
/** At most this many channel names are read, each at most MAX_CHANNEL_NAME characters. */
const MAX_QUIET_CHANNELS = 100;
const MAX_CHANNEL_NAME = 200;

/** The team default's channel names (`linear.quietChannels`), or none when it is absent or malformed. */
export function readQuietChannelNames(storage: Pick<Storage, "getItem"> | null | undefined): string[] {
  const names = fieldOf(fieldOf(readStoredJson(TEAM_DEFAULTS_KEY, storage), "linear"), "quietChannels");
  if (!Array.isArray(names)) return [];
  return names.filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= MAX_CHANNEL_NAME)
    .slice(0, MAX_QUIET_CHANNELS);
}

/** The window's localStorage, or null where reading it throws. */
const windowStorage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export type QuietChannels = Readonly<{
  /** Whether channel `channelId` of the connected community is quiet. */
  channel(channelId: string | undefined): boolean;
  /** Whether the conversation this window shows is a quiet channel (for a card Buzz tells only its message id). */
  here(): boolean;
  /** Calls `listener` when what these read may have changed; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}>;

export function createQuietChannels(rt: LinearRuntime): QuietChannels {
  const { ctx } = rt;
  let names = readQuietChannelNames(windowStorage());
  const listeners = new Set<() => void>();
  let detach: (() => void) | null = null;
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const relay = (): RelaySnapshot | null => { try { return ctx.relay?.snapshot?.() ?? null; } catch { return null; } };

  /** The name of channel `channelId` in the connected community, when Buzz's channel list has it. */
  function channelName(channelId: string): string | undefined {
    try {
      const channels = relay()?.session?.channels;
      return channels?.list?.()?.channels?.find((item) => item.id === channelId)?.name;
    } catch {
      return undefined;
    }
  }
  function channel(channelId: string | undefined): boolean {
    if (!detach) names = readQuietChannelNames(windowStorage());
    if (!names.length || !channelId) return false;
    const name = channelName(channelId);
    return name !== undefined && names.includes(name);
  }
  /** The channel the window's conversation shows, when it is in the connected community. */
  function shownChannel(): string | undefined {
    try {
      const target = ctx.navigation?.snapshot?.().entry.target;
      if (target?.kind !== "conversation") return undefined;
      const snapshot = relay();
      const scope = snapshot?.scope ?? (snapshot?.origin && snapshot.viewer ? `${snapshot.origin}:${snapshot.viewer}` : undefined);
      return scope === `${target.scope.communityOrigin}:${target.scope.viewer}` ? target.channelId : undefined;
    } catch {
      return undefined;
    }
  }

  /** Follows storage, EL Hub, navigation and the relay's channel list while anything listens. */
  function attach(): () => void {
    names = readQuietChannelNames(windowStorage());
    const stops: (() => void)[] = [];
    const reread = () => { names = readQuietChannelNames(windowStorage()); notify(); };
    const onStorage = (event: Event) => {
      const key = fieldOf(event, "key");
      // A null key: storage was cleared.
      if (key === null || key === TEAM_DEFAULTS_KEY) reread();
    };
    try {
      window.addEventListener("storage", onStorage);
      window.addEventListener(TEAM_DEFAULTS_EVENT, reread);
      stops.push(() => { window.removeEventListener("storage", onStorage); window.removeEventListener(TEAM_DEFAULTS_EVENT, reread); });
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
  };
}
