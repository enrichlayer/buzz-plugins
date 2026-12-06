// The Buzz host as Linear uses it: the plugin Context from the vendored SDK (@buzz/author), with the parts Buzz has at
// v1.0.12-preview.5 that the SDK does not type yet, as Buzz declares them there: ctx.agents.addInstructions
// (src/features/agents/service.ts), a tool call's signal and sourceRoot (src/buzz-mcp/client.ts), ctx.conversation's
// publish and registerLinkPreview (src/features/conversation/service.tsx, contracts.ts), ctx.panels.ui
// (src/features/panels/service.ts, PanelWorkspace.tsx, usePanelSplit.tsx), plugin targets and failure reasons of
// ctx.navigation.open (src/features/navigation/targets.ts, controller.ts), the notices service
// (src/features/notices/service.ts) and sidebar cards (src/features/channel-navigation/sidebar-sections-service.ts).
// ctx.reflect.get reads services by name without a type, so notices and sidebar sections are checked before use.
import type { Agents, Context, Conversation, Navigation, OpenTarget, Panels, RelaySnapshot } from "@buzz/author";
import type { ComponentProps, ComponentType, ReactElement, ReactNode, RefObject } from "react";
import { fieldOf } from "./types";

/** An agent tool (ctx.agents.addTool) and what its call gets and answers. */
export type AddedTool = Parameters<Agents["addTool"]>[0];
type ToolCall = AddedTool["call"];
/** The call's client, with its lifetime signal (cancelled with the call), absent on older hosts. */
export type ToolClient = Parameters<ToolCall>[0] & Readonly<{ signal?: AbortSignal | undefined }>;
/** Where the agent is working; sourceRoot is the physical thread when root is an invocation subthread. */
export type ToolContext = Parameters<ToolCall>[1] & Readonly<{ sourceRoot?: string | undefined }>;
export type ToolReply = Awaited<ReturnType<ToolCall>>;

/** ctx.agents with addInstructions: text sent with every agent turn. */
export type HostAgents = Agents & Readonly<{ addInstructions(instructions: Readonly<{ id: string; text: string }>): void }>;

/** Buzz's relay session, as ctx.relay.snapshot() gives it. */
export type RelaySession = RelaySnapshot["session"];
/** A message Buzz hands a message accessory, with the fields the SDK does not list: a forward's note, a plugin's
 * request, and tags (read when an event-shaped message has them). */
/** The props Buzz gives a message accessory (ComposerAccessoryProps). */
export type AccessoryProps = ComponentProps<Parameters<Conversation["registerAccessory"]>[0]["component"]>;
export type HostMessage = NonNullable<AccessoryProps["message"]>
  & Readonly<{ forward?: Readonly<{ note: string }>; pluginRequest?: Readonly<{ id: string }>; tags?: readonly (readonly string[])[] }>;

/** A link preview's props (LinkPreviewProps): the link, and open(), which opens it through Buzz. */
export type LinkPreviewProps = Readonly<{ url: string; messageId?: string; open(): boolean }>;
/** A link preview renderer (LinkPreviewRenderer), as Linear registers it. */
export type LinkPreviewRenderer = Readonly<{ id: string; title: string; matches(url: string): boolean; component: ComponentType<LinkPreviewProps> }>;
/** What a message publishes (OutgoingMessage), as the Ask agent tab sends it. */
export type OutgoingMessage = Readonly<{
  channelId: string;
  text: string;
  recipients: readonly string[];
  references: readonly string[];
  attachments: readonly never[];
  picks: Readonly<Record<string, never>>;
}>;
/** ctx.conversation with publish (resolves to the new message's id) and registerLinkPreview, which older hosts lack. */
export type HostConversation = Conversation & Readonly<{
  publish(session: RelaySession, message: OutgoingMessage): Promise<string>;
  registerLinkPreview?: ((renderer: LinkPreviewRenderer) => void) | undefined;
}>;

/** One tab of Buzz's panel workspace. */
export type PanelWorkspaceItem = { id: string; label: string; icon?: ReactNode; content: ReactNode; close?: (() => boolean | void) | undefined };
export type PanelWorkspaceProps = { items: PanelWorkspaceItem[]; value: string; select(id: string): void; label?: string };
/** A page's resizable split beside Buzz's panel workspace: its container's ref and the resize handle. */
export type PanelSplit = { ref: RefObject<HTMLDivElement | null>; handle: ReactNode };
export type PanelsUi = Readonly<{
  Workspace: ComponentType<PanelWorkspaceProps>;
  useSplit(scope: string | undefined, name: string, defaultWidth?: number, min?: number): PanelSplit;
}>;
/** ctx.panels with its ui. */
export type HostPanels = Panels & Readonly<{ ui: PanelsUi }>;

/** The scope of a navigation target: whose view, in which community. */
export type NavigationScope = Readonly<{ viewer: string; communityOrigin: string }>;
/** A target that opens a plugin's page, with string route data. */
export type PluginTarget = Readonly<{
  version: 1;
  kind: "plugin";
  pluginId: string;
  pageId?: string;
  params?: Readonly<Record<string, string>>;
  scope?: NavigationScope | null;
}>;
export type HostTarget = OpenTarget | PluginTarget;
/** OpenResult, its failure reason read as absent on the other outcomes. */
export type HostOpenResult = Readonly<{ status: "opened" | "cancelled" | "superseded"; reason?: undefined } | { status: "failed"; reason: string }>;
export type HostNavigation = Omit<Navigation, "open"> & Readonly<{ open(target: HostTarget): Promise<HostOpenResult> }>;

/** The plugin Context with the parts above. */
export type HostContext = Omit<Context, "agents" | "conversation" | "navigation" | "panels"> & Readonly<{
  agents: HostAgents;
  conversation: HostConversation;
  navigation: HostNavigation;
  panels: HostPanels;
}>;

/** Buzz's notices (ctx.reflect.get("notices")): show resolves to the id of the action picked, else undefined. */
export type NoticeAction = Readonly<{ id: string; label: string; prominent?: boolean }>;
export type NoticeContent = Readonly<{ title: string; description?: string; actions?: readonly NoticeAction[] }>;
export type Notices = Readonly<{
  show(content: NoticeContent, options?: Readonly<{ signal?: AbortSignal | undefined }>): Promise<string | undefined>;
}>;
/** Whether a value from ctx.reflect.get("notices") has show: its signature is Buzz's, unchecked beyond that. */
export const isNotices = (value: unknown): value is Notices => typeof fieldOf(value, "show") === "function";

/** A sidebar card's header action (Mark all as seen). */
export type SidebarCardAction = Readonly<{ id: string; label: string; icon: ReactElement; onSelect: () => void | Promise<void> }>;
/** The Row a card body draws its rows with. */
export type SidebarCardRowProps = Readonly<{ label: string; icon?: ReactNode; trailing?: string | undefined; destination: HostTarget }>;
export type SidebarCardBodyProps = Readonly<{ Row: ComponentType<SidebarCardRowProps> }>;
/** A row of the older sections shorthand. */
export type SidebarSectionRow = Readonly<{ id: string; label: string; icon?: ReactNode; status?: string }>;
/** Buzz's sidebar sections service (ctx.reflect.get("sidebarSections")): registerCard where Buzz has it, register on older hosts. */
export type CardSections = Readonly<{
  registerCard(card: Readonly<{ id: string; title: string; icon?: ReactNode; actions?: readonly SidebarCardAction[]; component: ComponentType<SidebarCardBodyProps> }>): void;
}>;
export type RowSections<Row extends SidebarSectionRow> = Readonly<{
  register(section: Readonly<{
    version: 1;
    id: string;
    title: string;
    icon: ReactNode;
    actions?: readonly SidebarCardAction[];
    rows: Readonly<{ snapshot(): readonly Row[]; subscribe(listener: () => void): () => void }>;
    select(row: Row): HostTarget;
  }>): void;
}>;
/** Whether a sidebar sections service has registerCard / register: their signatures are Buzz's, unchecked beyond that. */
export const hasRegisterCard = (value: unknown): value is CardSections => typeof fieldOf(value, "registerCard") === "function";
export const hasRegister = <Row extends SidebarSectionRow>(value: unknown): value is RowSections<Row> => typeof fieldOf(value, "register") === "function";
