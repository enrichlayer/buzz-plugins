// What Reviews uses of Buzz beyond the vendored @buzz/author, which predates it. Each type below copies Buzz's own
// (block/buzz-app v1.0.12-preview.5: src/features/host/service.ts, src/features/navigation/targets.ts,
// src/features/panels/service.ts and src/features/conversation/service.tsx and contracts.ts), narrowed to the fields
// Reviews reads or passes.
import type { Context, Conversation, Host, Panels, RelaySnapshot } from "@buzz/author";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { DecisionFeedSnapshot } from "./discovery";

/** A running host process (host.spawn). */
export type HostProcess = Awaited<ReturnType<NonNullable<Host["spawn"]>>>;
/** host.spawn's options. */
export type HostProcessOptions = NonNullable<Parameters<NonNullable<Host["spawn"]>>[1]>;

/** Buzz's host as Reviews reads it: resolveDirectory takes `create` (false: a missing directory rejects). */
export type ReviewHost = Omit<Host, "resolveDirectory"> & {
  resolveDirectory?: (path: string, options?: Readonly<{ create?: boolean }>) => Promise<string>;
};
/** A host that runs processes: the desktop app. */
export type SpawningHost = ReviewHost & Required<Pick<ReviewHost, "spawn">>;
/** Whether this host runs processes. */
export const spawns = (host: ReviewHost | null | undefined): host is SpawningHost => typeof host?.spawn === "function";

type NavigationScope = Readonly<{ viewer: string; communityOrigin: string }>;

/** Buzz's conversation target, with `context: "channel"`: the thread opens beside its root in the channel. */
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

/** Buzz's plugin target: a plugin's page, with string route data its validator checks. */
export type PluginTarget = Readonly<{
  version: 1;
  kind: "plugin";
  pluginId: string;
  pageId?: string;
  params?: Readonly<Record<string, string>>;
  scope?: NavigationScope | null;
}>;

/** What navigation.open answers; Reviews reads only whether it opened. */
export type OpenResult = Readonly<{ status: string }>;

/** A channel as Buzz lists it, with the viewer's membership (Buzz's ChannelSummary has it; the vendored SDK's does not). */
export type ReviewChannel = ReturnType<RelaySnapshot["session"]["channels"]["list"]>["channels"][number] &
  Readonly<{ viewerMembership?: Readonly<{ pubkey: string; joined: boolean }> }>;

/** ctx.navigation as Reviews calls it. */
export type ReviewNavigation = Readonly<{ open?: (target: ConversationTarget | PluginTarget) => Promise<OpenResult> }>;

/** ctx.navigation, read when called, as `ctx.navigation` was. */
export function navigation(ctx: Context): ReviewNavigation | undefined {
  // Untyped boundary: Buzz's navigation opens plugin and channel-context targets (targets.ts); the vendored SDK's does not.
  return ctx.navigation as ReviewNavigation | undefined;
}

/** The workspace target: a channel and the thread in it. */
export type PageTabTarget = Readonly<{ channelId: string; threadId?: string }>;

/** Buzz's ConversationWorkspaceProps, as Reviews passes them. */
export type ConversationWorkspaceProps = Readonly<{
  id: string;
  session: RelaySnapshot["session"];
  scope: string;
  target: PageTabTarget;
  label: string;
  intro?: ReactNode;
  actions?: readonly Readonly<{ label: string; run(): void }>[];
  detail?: Readonly<{ target: string; rootId?: string }>;
}>;

/** Buzz's EmbeddedThreadProps as Reviews passes them: without `channelName`, which Buzz's type requires. */
export type ReviewThreadProps = Readonly<{
  session: RelaySnapshot["session"];
  scope: string;
  channelId: string;
  messageId: string;
}>;

/** ctx.conversation's ui with Channels' Workspace (absent until Channels provides it), and its Thread as Reviews renders it. */
export type ConversationUi = Omit<Conversation["ui"], "Thread"> & Readonly<{
  Thread?: ComponentType<ReviewThreadProps>;
  Workspace?: ComponentType<ConversationWorkspaceProps>;
}>;

/** ctx.conversation with its ui as Reviews reads it; a Buzz before message renderers and accessories lacks them. */
export type ReviewConversation = Omit<Conversation, "ui" | "registerMessage" | "registerAccessory"> &
  Partial<Pick<Conversation, "registerMessage" | "registerAccessory">> & { ui?: ConversationUi };

/** ctx.conversation, read when called, as `ctx.conversation` was. */
export function conversation(ctx: Context): ReviewConversation | undefined {
  // Untyped boundary: Buzz's conversation ui has Workspace (service.tsx), the vendored SDK's type does not; Reviews
  // renders ui.Thread without the channelName Buzz's type asks for (it always has), and checks registerMessage and
  // registerAccessory before calling them, for Buzz versions without them.
  return ctx.conversation as ReviewConversation | undefined;
}

/** What Deck renders the requested-reviews panel with (deck/plugin.js resolves it), not Buzz's PanelProps. */
export type DecisionFeedProps = Readonly<{
  scope?: string;
  onSnapshot?: (snapshot: DecisionFeedSnapshot) => void;
  refresh?: unknown;
  audience?: string;
}>;

/** What Buzz renders a composer or message accessory with. */
export type AccessoryProps = ComponentProps<Parameters<Conversation["registerAccessory"]>[0]["component"]>;

/** What Buzz renders a panel with. */
export type PanelProps = ComponentProps<Parameters<Panels["register"]>[0]["component"]>;

/** A panel Reviews registers: Buzz's Panel with `addressable`, or Deck's requested-reviews feed. */
export type ReviewPanel = Parameters<Panels["register"]>[0] & Readonly<{ addressable?: true }>;
export type FeedPanel = Omit<ReviewPanel, "component"> & Readonly<{ component: ComponentType<DecisionFeedProps> }>;

/** ctx.panels as Reviews registers and opens with it; requestOpen is checked before use, for Buzz versions without it. */
export type ReviewPanels = Omit<Panels, "register" | "requestOpen"> & Partial<Pick<Panels, "requestOpen">> &
  { register(panel: ReviewPanel | FeedPanel): void };

/** ctx.panels, read when called, as `ctx.panels` was. */
export function panels(ctx: Context): ReviewPanels | undefined {
  // Untyped boundary: Buzz's Panel has `addressable` (panels/service.ts) and Deck renders the feed panel's component
  // with its own props; the vendored SDK's Panel has neither.
  return ctx.panels as ReviewPanels | undefined;
}
