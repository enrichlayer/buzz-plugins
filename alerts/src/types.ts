// The plugin's own types. The Buzz types it reads are the standard's (src/standard/host.ts).
import type { RelaySnapshot } from "@buzz/author";
import type { RelaySession } from "./standard/host";

export type { ChannelMessage, ChannelSummary, ConversationTarget, RelaySession, VisibleEvent } from "./standard/host";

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

export type Route = Readonly<{
  name: string;
  provider: "grafana" | "sentry";
  pin: string;
}>;

/** A channel and publisher to check against the pinned hash, for one connected session. */
export type Candidate = Readonly<{
  route: Route;
  sentryHost: string | undefined;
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
