// The Buzz host as Standups uses it: the plugin Context from the vendored SDK (@buzz/author) with the conversation
// the standard describes (src/standard/host.ts). Then the plugin's own types: the channel history the roster
// reads.
import type { Context } from "@buzz/author";
import type { HostConversation, RelaySession, VisibleEvent } from "./standard/host";

export type { HostChannel, HostMessage, HostProfile, RelaySession, VisibleEvent } from "./standard/host";

/** One titled part of a standup ("" before the first heading) and its lines. */
export type Section = { title: string; lines: string[] };

/** The plugin Context with the standard's conversation. */
export type HostContext = Omit<Context, "conversation"> & Readonly<{ conversation: HostConversation }>;
/** The parts of a session's outbox (src/features/relay/outbox.ts:68, Outbox) that follow one message's delivery. */
export type DeliveryOutbox = Pick<NonNullable<RelaySession["outbox"]>, "snapshot" | "subscribe" | "observeSend">;

/** Whether the viewer has checked in, for the composer under the team page's roster. */
export type CheckInStatus = Readonly<{ id: string; checked: boolean }>;

/** The standups channel's last read: none yet, its events (partial when it hit the limit), or a failure. */
export type RosterHistory =
  | Readonly<{ events: readonly VisibleEvent[]; partial: boolean; unavailable?: undefined }>
  | Readonly<{ unavailable: true; events?: undefined; partial?: undefined }>
  | null;

/** `list?.includes(value)` for a value that may be undefined (a session's viewer before sign-in), which the
 * library's typing of includes refuses on a list of strings. */
export const listIncludes = (list: readonly (string | undefined)[] | undefined, value: string | undefined): boolean | undefined =>
  list?.includes(value);
