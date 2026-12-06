// The Buzz host as Standups uses it: the plugin Context from the vendored SDK (@buzz/author) with the conversation
// the standard describes (src/standard/host.ts). Then the plugin's own types: the roster's people, the Control
// Panel's answer and the channel history the roster reads.
import type { Context } from "@buzz/author";
import type { HostConversation, RelaySession, VisibleEvent } from "./standard/host";

export type { HostChannel, HostMessage, HostProfile, RelaySession, VisibleEvent } from "./standard/host";

/** What a standup's sections are read from: a message Buzz hands a renderer, or a relay event's channel and content. */
export type SectionSource = Readonly<{
  channelId: string;
  content: string;
  threadRootId?: string | undefined;
  replyParentId?: string | undefined;
  forward?: unknown;
  diff?: unknown;
  agentEnvelope?: unknown;
  pluginRequest?: unknown;
  audience?: string | undefined;
}>;
/** One titled part of a standup ("" before the first heading) and its lines. */
export type Section = { title: string; lines: string[] };

/** The plugin Context with the standard's conversation. */
export type HostContext = Omit<Context, "conversation"> & Readonly<{ conversation: HostConversation }>;
/** The parts of a session's outbox (src/features/relay/outbox.ts:68, Outbox) that follow one message's delivery. */
export type DeliveryOutbox = Pick<NonNullable<RelaySession["outbox"]>, "snapshot" | "subscribe" | "observeSend">;

/** Whether the viewer has checked in, for the composer under the team page's roster. */
export type CheckInStatus = Readonly<{ id: string; checked: boolean }>;

/** One teammate: a Control Panel row (helpers/standups/enrichlayer-standups), or a channel member with only id, keys
 * (their pubkeys) and name. first and last are Unix seconds. */
export type RosterPerson = Readonly<{
  id: string;
  keys: readonly string[];
  name: string;
  tz?: string | null;
  first?: number | null;
  last?: number | null;
  blocker?: string | null;
  blockerTs?: number | null;
}>;
/** The Control Panel's roster for one UTC day, as enrichlayer-standups prints it. */
export type RosterPanel = Readonly<{
  channel: string;
  date: string;
  partial?: boolean;
  rows: readonly RosterPerson[];
  error?: undefined;
}>;
/** The Control Panel roster's last load: none yet, its answer, or a failure. */
export type PanelState = RosterPanel | Readonly<{ error: true; channel?: undefined; date?: undefined; partial?: undefined; rows?: undefined }> | null;
/** The standups channel's last read: none yet, its events (partial when it hit the limit), or a failure. */
export type RosterHistory =
  | Readonly<{ events: readonly VisibleEvent[]; partial: boolean; unavailable?: undefined }>
  | Readonly<{ unavailable: true; events?: undefined; partial?: undefined }>
  | null;

/** `list?.includes(value)` for a value that may be undefined (a session's viewer before sign-in), which the
 * library's typing of includes refuses on a list of strings. */
export const listIncludes = (list: readonly (string | undefined)[] | undefined, value: string | undefined): boolean | undefined =>
  list?.includes(value);
