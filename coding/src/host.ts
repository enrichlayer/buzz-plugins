// The Buzz host as Coding controls reads it: Buzz's types come from the vendored SDK and the standard
// (./standard/host); what is left here are the plugin's own narrowed views of them, each with its reason: the relay
// session as far as the plugin reads it (members older hosts lack are optional, as the plugin checks for them), the
// registrations as the plugin makes them, and the props its Deck callers add to its panels.
import type { Agents, ComposerAccessoryProps, ComposerToolProps, Panel, RelaySnapshot } from "@buzz/author";
import type * as ReactNamespace from "react";
import type { ComponentProps, ComponentType } from "react";
import type {
  HostAgents,
  HostMessage,
  HostPanel,
  HostPanelContext,
  HostTarget,
  ReadFilter,
  RelaySession,
  VisibleEvent,
} from "./standard/host";

/** A retained event view (session.observe); "restricted" where a host reports lost access. */
export type EventView = Readonly<{
  snapshot: () => Readonly<{ status: "idle" | "loading" | "ready" | "error" | "restricted"; events: readonly VisibleEvent[]; error?: string | undefined }>;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<void>;
  dispose: () => void;
}>;
/** The session's outbox: what this viewer sends, until the relay confirms it. */
export type Outbox = NonNullable<RelaySession["outbox"]>;
/** A message row (HostMessage, with mediaTargetUrl), and editedAt, which Buzz at preview.5 does not declare (its
 * ChannelMessage, src/features/relay/contracts.ts, has edited and editId but no time): read where a host has it. */
export type ChannelRow = HostMessage & Readonly<{ editedAt?: unknown }>;
/** One attachment of a message row. */
export type Attachment = ChannelRow["attachments"][number];

/** What a bounded thread reader (session.thread) holds: the root, its replies, or one exact target message. */
export type ThreadSnapshot = Readonly<{
  status: "idle" | "loading" | "ready" | "error";
  root: ChannelRow | undefined;
  replies: readonly ChannelRow[];
  error: string | undefined;
  canLoadMore: boolean;
  limited: boolean;
  target?: ChannelRow | undefined;
  targetStatus?: "loading" | "ready" | "unavailable" | "error" | undefined;
  /** Set while a restored snapshot waits for its first fresh read, where a host has it. */
  resumed?: boolean | undefined;
}>;
export type ThreadReader = Readonly<{
  snapshot: () => ThreadSnapshot;
  subscribe(listener: () => void): () => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  dispose: () => void;
}>;
/** A channel's history window and the channel list (session.channels), as the suggestions and the decision feed read them. */
export type ChannelWindow = Readonly<{ rows: readonly ChannelRow[] }>;
export type ChannelList = Readonly<{
  status?: string | null | undefined;
  channels?: readonly Readonly<{ id: string; cached?: unknown }>[] | undefined;
}> | null;
/** A profile, as far as the plugin reads it. */
export type ProfileView = Readonly<{ name?: string | undefined; isAgent?: boolean | undefined }>;
/** An agent the viewer can choose; older hosts named it under agent. */
export type AgentIdentity = Readonly<{ pubkey?: string | undefined; agent?: Readonly<{ pubkey?: string | undefined }> | undefined }>;
export type AgentChoices = Readonly<{ identities?: readonly AgentIdentity[] | undefined }>;

/** Buzz's relay session as Coding controls reads it. */
export type CodingSession = Readonly<{
  viewer: string | undefined;
  observe(input: readonly ReadFilter[]): EventView;
  read: RelaySession["read"];
  /** A fresh remote read, where a host has it. */
  readRemote?: RelaySession["readRemote"] | undefined;
  artifacts?: Readonly<{
    sync?: RelaySession["artifacts"]["sync"] | undefined;
    follow?: RelaySession["artifacts"]["follow"] | undefined;
  }> | undefined;
  thread(channelId: string, messageId: string, options?: { exact?: boolean }): ThreadReader;
  channels: Readonly<{
    window(channelId: string): ChannelWindow;
    subscribeWindow(channelId: string, listener: () => void): () => void;
    ensure(channelId: string): void;
    ensureList?: (() => void) | undefined;
    list?: (() => ChannelList) | undefined;
    subscribeList?: ((listener: () => void) => () => void) | undefined;
  }>;
  profiles?: Readonly<{
    snapshot(): ReadonlyMap<string, ProfileView> | undefined;
    subscribe(listener: () => void): () => void;
  }> | undefined;
  agentChoices?: Readonly<{
    snapshot(): AgentChoices | undefined;
    subscribe(listener: () => void): () => void;
  }> | undefined;
  media: RelaySession["media"];
  messages: Readonly<{
    reply(channelId: string, rootId: string, content: string, mentions?: readonly string[], attachments?: readonly never[],
      parentId?: string, references?: readonly string[], picks?: Readonly<Record<string, never>>, mediaTargetUrl?: string): string;
  }>;
  outbox?: Outbox | undefined;
}>;
/** Compile-time check that the SDK's session is one the plugin can read (tsc fails here if it is not). */
type SessionFits<T extends CodingSession> = T;
type RelaySessionFits = SessionFits<RelaySession>;

/** What ctx.relay.snapshot() gives: the connection, with the session as the plugin reads it. */
export type HostRelaySnapshot = Omit<RelaySnapshot, "session"> & Readonly<{ session: CodingSession }>;
export type HostRelay = Readonly<{
  snapshot(): HostRelaySnapshot;
  subscribe(listener: () => void): () => void;
}>;
/** messageSession's argument: React and the relay it reads. */
export type RelayBinding = Readonly<{ react: typeof ReactNamespace; service: HostRelay }>;

/** Opening a target through the host: whether a message renderer's target can open, and opening it. */
type TargetOpener = Readonly<{ canOpen(target: string): boolean; open(target: string): boolean }>;
/** A message renderer's props: the row, and (inside the work panel) compact. */
export type MessageProps = Partial<TargetOpener> & Readonly<{ message: ChannelRow; compact?: boolean | undefined }>;
export type CodingMessageRenderer = Readonly<{
  id: string;
  title: string;
  matches(message: ChannelRow): boolean;
  component: ComponentType<MessageProps>;
}>;
/** A composer or message accessory's props (ComposerAccessoryProps), with the session and row as the plugin reads them. */
export type AccessoryProps = Omit<ComposerAccessoryProps, "session" | "message"> & Readonly<{ session: CodingSession; message?: ChannelRow | undefined }>;
export type CodingAccessory = Readonly<{
  id: string;
  title: string;
  placement: "composer" | "message";
  component: ComponentType<AccessoryProps>;
}>;
/** A composer tool's props (ComposerToolProps), with the session as the suggestions read it. */
export type ToolProps = Omit<ComposerToolProps, "session"> & Readonly<{ session: CodingSession }>;
export type CodingTool = Readonly<{ id: string; title: string; component: ComponentType<ToolProps> }>;
export type HostConversation = Readonly<{
  registerMessage(renderer: CodingMessageRenderer): void;
  registerAccessory(accessory: CodingAccessory): void;
  registerTool(tool: CodingTool): void;
}>;

/**
 * A panel's props: what Buzz gives (PanelProps), and what Coding controls' Deck callers give its feed and question
 * panels when they draw them (the connection's scope, a refresh count and onSnapshot; the session, the agent and
 * openQuestion).
 */
export type CodingPanelProps = Omit<ComponentProps<Panel["component"]>, "context"> & Readonly<{
  context?: HostPanelContext | undefined;
  scope?: string | undefined;
  refresh?: unknown;
  onSnapshot?: ((snapshot: unknown) => void) | undefined;
  session?: CodingSession | undefined;
  openQuestion?: ((messageId: string) => void) | undefined;
  agent?: string | undefined;
}>;
export type CodingPanel = Omit<HostPanel, "component"> & Readonly<{ component: ComponentType<CodingPanelProps> }>;
export type HostPanels = Readonly<{ register(panel: CodingPanel): void }>;

/** OpenResult, its failure reason read as absent on the other outcomes. */
export type HostOpenResult = Readonly<{ status: "opened" | "cancelled" | "superseded"; reason?: undefined } | { status: "failed"; reason: string }>;
/** ctx.navigation as the plugin reads its answer: a failure's reason, and no answer at all from an older host. */
export type HostNavigation = Readonly<{ open(target: HostTarget): Promise<HostOpenResult | undefined> }>;

/** What an agent tool call gets as its arguments. */
export type ToolArgs = Parameters<Parameters<Agents["addTool"]>[0]["call"]>[2];

/** The plugin Context with the parts above. */
export type HostContext = Readonly<{
  react: typeof ReactNamespace;
  relay: HostRelay;
  conversation: HostConversation;
  // The plugin injects these, so Buzz applies it only once they are there (the plugin still checks, as it always has).
  agents: HostAgents;
  panels: HostPanels;
  navigation: HostNavigation;
  /** Buzz's service registry, read for its optional ui controls. */
  reflect?: Readonly<{ get?: ((name: string) => unknown) | undefined }> | undefined;
  /** Buzz's Context (cordis) runs the cleanup an effect returns when the plugin is disposed. */
  effect?: ((execute: () => () => void) => unknown) | undefined;
}>;
