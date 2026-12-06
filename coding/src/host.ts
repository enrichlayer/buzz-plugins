// The Buzz host as Coding controls uses it: types from the vendored SDK (@buzz/author), with the parts Buzz has at
// v1.0.12-preview.5 that the SDK does not type yet, as Buzz declares them there: a message row's mediaTargetUrl
// (src/features/relay/contracts.ts) and the reply that sets it (src/features/relay/messages.ts), a panel's
// addressable flag and its context's openMedia (src/features/panels/service.ts), the conversation target's
// context and detail and plugin targets (src/features/navigation/targets.ts), ctx.agents.addInstructions
// (src/features/agents/service.ts), and a tool call's signal, effectiveEdit and session binding
// (src/buzz-mcp/client.ts). The relay session is typed as far as the plugin reads it: members older hosts lack are
// optional, as the plugin checks for them.
import type {
  Agents,
  ComposerAccessoryProps,
  ComposerToolProps,
  MessageRenderer,
  NavigationScope,
  OpenTarget,
  Panel,
  RelaySnapshot,
} from "@buzz/author";
import type * as ReactNamespace from "react";
import type { ComponentProps, ComponentType } from "react";

/** Buzz's relay session, as the SDK types it. */
type SdkSession = RelaySnapshot["session"];
/** A relay read's filter. */
export type ReadFilter = Parameters<SdkSession["read"]>[0][number];
/** An event a session read or view returns: a relay event or this device's own pending intent (delivery). */
export type VisibleEvent = Awaited<ReturnType<SdkSession["read"]>>[number];
/** A retained event view (session.observe); "restricted" where a host reports lost access. */
export type EventView = Readonly<{
  snapshot: () => Readonly<{ status: "idle" | "loading" | "ready" | "error" | "restricted"; events: readonly VisibleEvent[]; error?: string | undefined }>;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<void>;
  dispose: () => void;
}>;
/** The session's outbox: what this viewer sends, until the relay confirms it. */
export type Outbox = NonNullable<SdkSession["outbox"]>;
/** A message row (ChannelMessage), with mediaTargetUrl, the media a timecoded reply names, and editedAt, read
 * where a host has it. */
export type ChannelRow = Parameters<MessageRenderer["matches"]>[0] & Readonly<{ mediaTargetUrl?: string | undefined; editedAt?: unknown }>;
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
  read: SdkSession["read"];
  /** A fresh remote read, where a host has it. */
  readRemote?: SdkSession["readRemote"] | undefined;
  artifacts?: Readonly<{
    sync?: SdkSession["artifacts"]["sync"] | undefined;
    follow?: SdkSession["artifacts"]["follow"] | undefined;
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
  media: SdkSession["media"];
  messages: Readonly<{
    reply(channelId: string, rootId: string, content: string, mentions?: readonly string[], attachments?: readonly never[],
      parentId?: string, references?: readonly string[], picks?: Readonly<Record<string, never>>, mediaTargetUrl?: string): string;
  }>;
  outbox?: Outbox | undefined;
}>;
/** Compile-time check that the SDK's session is one the plugin can read (tsc fails here if it is not). */
type SessionFits<T extends CodingSession> = T;
type SdkSessionFits = SessionFits<SdkSession>;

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

/** Where a panel was opened (PanelContext), with openMedia, which opens an image or video in Buzz's viewer. */
export type PanelContext = NonNullable<ComponentProps<Panel["component"]>["context"]> & Readonly<{
  openMedia?: ((messageId: string, attachment: Attachment) => boolean) | undefined;
}>;
/**
 * A panel's props: what Buzz gives (PanelProps), and what Coding controls' Deck callers give its feed and question
 * panels when they draw them (the connection's scope, a refresh count and onSnapshot; the session, the agent and
 * openQuestion).
 */
export type CodingPanelProps = Omit<ComponentProps<Panel["component"]>, "context"> & Readonly<{
  context?: PanelContext | undefined;
  scope?: string | undefined;
  refresh?: unknown;
  onSnapshot?: ((snapshot: unknown) => void) | undefined;
  session?: CodingSession | undefined;
  openQuestion?: ((messageId: string) => void) | undefined;
  agent?: string | undefined;
}>;
export type CodingPanel = Omit<Panel, "component"> & Readonly<{
  component: ComponentType<CodingPanelProps>;
  /** A conversation link can open this panel beside its thread as a detail. */
  addressable?: true;
}>;
export type HostPanels = Readonly<{ register(panel: CodingPanel): void }>;

/** A conversation target, with context "channel" (open the thread beside its root, revealed in the channel) and detail. */
export type ConversationTarget = Readonly<{
  version: 1;
  kind: "conversation";
  scope: NavigationScope;
  channelId: string;
  messageId?: string;
  threadRootId?: string;
  context?: "channel";
  detail?: Readonly<{ target: string; rootId?: string }>;
}>;
/** A target that opens a plugin's page, with string route data. */
export type PluginTarget = Readonly<{
  version: 1;
  kind: "plugin";
  pluginId: string;
  pageId?: string;
  params?: Readonly<Record<string, string>>;
  scope?: NavigationScope | null;
}>;
export type HostTarget = OpenTarget | ConversationTarget | PluginTarget;
/** OpenResult, its failure reason read as absent on the other outcomes. */
export type HostOpenResult = Readonly<{ status: "opened" | "cancelled" | "superseded"; reason?: undefined } | { status: "failed"; reason: string }>;
export type HostNavigation = Readonly<{ open(target: HostTarget): Promise<HostOpenResult | undefined> }>;

/** An agent tool (ctx.agents.addTool) and what its call gets. */
type AddedTool = Parameters<Agents["addTool"]>[0];
type ToolCall = AddedTool["call"];
type BuzzEvent = Awaited<ReturnType<Parameters<ToolCall>[0]["publish"]>>;
/** The call's client, with its signal (cancelled with the call) and effectiveEdit (the current revision of an
 * edited message), absent on older hosts. */
export type ToolClient = Parameters<ToolCall>[0] & Readonly<{
  signal?: AbortSignal | undefined;
  effectiveEdit?: ((id: string, channel: string) => Promise<BuzzEvent | undefined>) | undefined;
}>;
/** Where the agent is working, and the coding session the host bound the call to. */
export type ToolContext = Parameters<ToolCall>[1] & Readonly<{
  session?: Readonly<{ router?: string | undefined; sessionKey?: string | undefined }> | undefined;
}>;
export type ToolArgs = Parameters<ToolCall>[2];
export type CodingAgentTool = Readonly<{
  name: string;
  description: string;
  inputSchema: Readonly<Record<string, unknown>>;
  call(client: ToolClient, context: ToolContext, args: ToolArgs): Promise<string>;
}>;
/** ctx.agents as the plugin uses it: addTool, and addInstructions (text sent with every agent turn) where a host has it. */
export type HostAgents = Readonly<{
  addTool(tool: CodingAgentTool): void;
  addInstructions?: ((instructions: Readonly<{ id: string; text: string }>) => void) | undefined;
}>;

/** The plugin Context with the parts above. */
export type HostContext = Readonly<{
  react: typeof ReactNamespace;
  relay: HostRelay;
  conversation: HostConversation;
  // The plugin injects these, so Buzz applies it only once they are there (the plugin still checks, as it always has).
  agents: HostAgents;
  panels: HostPanels;
  navigation: HostNavigation;
  /** Buzz's Context (cordis) runs the cleanup an effect returns when the plugin is disposed. */
  effect?: ((execute: () => () => void) => unknown) | undefined;
}>;
