// The plugin's own types, and the Buzz types it reads that @buzz/author names only through other types.
import type { MessageRenderer, OpenTarget, RelaySnapshot } from "@buzz/author";

/** The app-owned relay session a snapshot carries. */
export type RelaySession = RelaySnapshot["session"];
/** One channel in the session's channel list. */
export type ChannelSummary = ReturnType<RelaySession["channels"]["list"]>["channels"][number];
/** One message Buzz hands a message renderer. */
export type ChannelMessage = Parameters<MessageRenderer["matches"]>[0];
/** One event a finite relay read returns. */
export type VisibleEvent = Awaited<ReturnType<RelaySession["read"]>>[number];

/** A session whose viewer is known: what `connected` checks. */
export type ConnectedSession = RelaySession & Readonly<{ viewer: string }>;
/** A ready snapshot with a scope and a viewer: what `isConnected` checks. */
export type Connection = RelaySnapshot & Readonly<{ scope: string; session: ConnectedSession }>;

export type Severity = "critical" | "warning" | "unknown";
export type Status = "Needs an owner" | "In progress" | "Recovered";

/** One published incident message, as `parse` reads it. */
export type Incident = {
  severity: Severity;
  status: Status;
  title: string;
  count: string;
  detail: string;
  id: string;
  version: number;
};

/** The newest version of one incident thread, as `queue` lists it. */
export type QueueItem = Incident & { root: string; at: number };

/** The parts of a relay event `queue` reads (a VisibleEvent from Buzz; plain objects in tests). */
export type QueueEvent = Readonly<{
  id: string;
  pubkey: string;
  kind: number;
  content: string;
  created_at: number;
  tags?: readonly (readonly string[])[];
}>;

/** A channel and publisher to check against the pinned hash, for one connected session. */
export type Candidate = Readonly<{
  session: ConnectedSession;
  scope: string;
  generation: number;
  origin: string | undefined;
  channel: string;
  publisher: string;
}>;

/** A candidate whose community, channel and publisher hash to the pin. */
export type Binding = Candidate & Readonly<{ origin: string }>;

/** The queue's last read: its items, or a failure. */
export type QueueView =
  | Readonly<{ items: readonly QueueItem[]; partial: boolean; failed?: undefined }>
  | Readonly<{ failed: true; items?: undefined; partial?: undefined }>;

/** Props of Buzz's `conversation.ui.Workspace` that this plugin passes (Buzz's ConversationWorkspaceProps). */
export type WorkspaceProps = {
  id: string;
  scope: string;
  session: RelaySession;
  label: string;
  target: Readonly<{ channelId: string }>;
};

/** A conversation target with `context`, which Buzz's navigation reads and the vendored SDK does not type yet. */
export type ConversationTarget = Extract<OpenTarget, { kind: "conversation" }> & Readonly<{ context: "channel" }>;
