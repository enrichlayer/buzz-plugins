// Copied from shared/standard/host.ts by `npm run sync`: edit it there, then run `npm run sync`.
// What Buzz gives plugins that the vendored @buzz/author (vendor/buzz-author-*.tgz) does not type yet, described once
// for every plugin: each type is Buzz's own at v1.0.12-preview.5 (block/buzz-app; the file and line are named above
// it), narrowed to the fields the plugins read or pass. Types only: nothing here reaches plugin.js but isNotices.
// Buzz versions before preview.5 may lack any of these; a plugin that runs on them reads each one as optional
// (Partial<...>) or checks it before use, as it always has. A field Buzz does not declare stays in the plugin's own
// types with its reason (shared/standard/README.md, Host types).
import type {
  Agents,
  Conversation,
  Host,
  JsonValue,
  MessageRenderer,
  Navigation,
  NavigationScope,
  OpenTarget,
  Panel,
  Panels,
  RelaySnapshot,
} from "@buzz/author";
import type { ComponentProps, ComponentType, ReactElement, ReactNode, RefObject } from "react";
import { fieldOf } from "./json";

// Relay -----------------------------------------------------------------------------------------------------------

/** The app-owned relay session a snapshot carries (ctx.relay.snapshot().session). */
export type RelaySession = RelaySnapshot["session"];
/** One event a finite relay read (session.read) returns. */
export type VisibleEvent = Awaited<ReturnType<RelaySession["read"]>>[number];
/** One filter of a relay read. */
export type ReadFilter = Parameters<RelaySession["read"]>[0][number];
/**
 * An event with the message fields Buzz adds when it has them: a send not yet confirmed (src/features/relay/contracts.ts:49),
 * the agents-only audience (:153), and thread links (:214, :216).
 */
export type HostEvent = VisibleEvent &
  Readonly<{ pending?: boolean; audience?: string; threadRootId?: string; replyParentId?: string }>;

/** One channel of the viewer's directory (session.channels.list(); ChannelSummary, src/features/relay/contracts.ts:18). */
export type ChannelSummary = ReturnType<RelaySession["channels"]["list"]>["channels"][number];
/** The viewer's own membership of a channel, when Buzz knows it (ChannelSummary.viewerMembership, contracts.ts:31). */
export type ViewerMembership = Readonly<{ pubkey: string; joined: boolean }>;
/** A channel with the viewer's membership. */
export type HostChannel = ChannelSummary & Readonly<{ viewerMembership?: ViewerMembership }>;

type SdkProfile = ReturnType<RelaySession["profiles"]["snapshot"]> extends ReadonlyMap<string, infer P> ? P : never;
/** A profile with the IANA time zone the person published (Profile.tz, src/features/relay/contracts.ts:96). */
export type HostProfile = SdkProfile & Readonly<{ tz?: string }>;
/** session.profiles with generation(), a counter that moves when a profile arrives (src/features/relay/profile-directory.ts:57). */
export type HostProfiles = RelaySession["profiles"] & Readonly<{ generation?(): number }>;

/** One message Buzz hands a message renderer or accessory (ChannelMessage, src/features/relay/contracts.ts:129). */
export type ChannelMessage = Parameters<MessageRenderer["matches"]>[0];
/**
 * A message with the fields Buzz sends that the vendored SDK does not list: a forward's note (contracts.ts:147), a
 * plugin's request (:183) and the media a timecoded reply names (:218).
 */
export type HostMessage = ChannelMessage &
  Readonly<{
    forward?: Readonly<{ note: string }>;
    pluginRequest?: Readonly<{ id: string }>;
    mediaTargetUrl?: string | undefined;
  }>;

// Navigation ------------------------------------------------------------------------------------------------------

/**
 * A target that opens a plugin's page with string route data, which the page's own validator checks
 * (src/features/navigation/targets.ts:83).
 */
export type PluginTarget = Readonly<{
  version: 1;
  kind: "plugin";
  pluginId: string;
  pageId?: string;
  params?: Readonly<Record<string, string>>;
  scope?: NavigationScope | null;
}>;
/**
 * Buzz's conversation target with `context: "channel"`: with threadRootId, the thread opens beside its root, revealed in
 * the channel (src/features/navigation/targets.ts:94, context at :106).
 */
export type ConversationTarget = Extract<OpenTarget, { kind: "conversation" }> & Readonly<{ context?: "channel" }>;
/** Read-only content beside a conversation: a panel target about a thread's root (targets.ts:112). */
export type ConversationDetail = Readonly<{ target: string; rootId?: string }>;
/** Every target navigation.open takes at preview.5. */
export type HostTarget = OpenTarget | PluginTarget | ConversationTarget;
/** ctx.navigation, opening the targets above (src/features/navigation/service.ts). */
export type HostNavigation = Omit<Navigation, "open"> & Readonly<{ open(target: HostTarget): ReturnType<Navigation["open"]> }>;
/**
 * A page visit (PageProps.navigation, src/features/navigation/service.ts:24): its entry, its target's route data,
 * whether Back or Forward returned to it (:31), and passThrough (:47), which lets the next page opened from it take its
 * place in history.
 */
export type PageVisit = Readonly<{
  entryId?: string;
  target?: Readonly<{ kind: string; route?: Readonly<{ params?: JsonValue }> }>;
  traversal?: true;
  passThrough?(passes: () => boolean): () => void;
}>;

// Conversation ----------------------------------------------------------------------------------------------------

/** A link renderer's props (registerLink; src/features/conversation/contracts.ts:171): interactive is false in a composer or preview. */
export type LinkProps = Readonly<{ url: string; messageId?: string | undefined; interactive?: boolean | undefined }>;
/** A link preview's props (LinkPreviewProps, contracts.ts:175): open() opens the link through Buzz, false when Buzz leaves it to the browser. */
export type LinkPreviewProps = Readonly<{ url: string; messageId?: string; open?(): boolean }>;
/** A link preview renderer (LinkPreviewRenderer, contracts.ts:206): the lowest order among matching renderers draws the card. */
export type LinkPreviewRenderer = Readonly<{
  id: string;
  title: string;
  order?: number;
  matches(url: string): boolean;
  component: ComponentType<LinkPreviewProps>;
}>;
/** A message to publish (OutgoingMessage, src/features/messages/outgoing-message.ts:12). */
export type OutgoingMessage = Readonly<{
  channelId: string;
  threadRootId?: string;
  parentId?: string;
  text: string;
  recipients: readonly string[];
  references: readonly string[];
  attachments: readonly never[];
  picks: Readonly<Record<string, never>>;
}>;
/** Buzz's Markdown renderer's props (MarkdownProps, src/features/messages/PluginMarkdown.tsx:19): openLink returns true when it handled the link. */
export type MarkdownProps = Readonly<{ content: string; openLink?: ((url: string) => boolean) | undefined }>;
/** A channel and the thread in it, as a conversation workspace shows them (PageTabTarget, contracts.ts:583). */
export type PageTabTarget = Readonly<{ channelId: string; threadId?: string }>;
/** The conversation workspace's props (ConversationWorkspaceProps, contracts.ts:602; actions :650, detail :652). */
export type ConversationWorkspaceProps = Readonly<{
  id: string;
  session: RelaySession;
  scope: string;
  target: PageTabTarget;
  label: string;
  intro?: ReactNode;
  actions?: readonly Readonly<{ label: string; run(): void }>[];
  detail?: ConversationDetail;
}>;
/** An embedded thread's props (EmbeddedThreadProps, src/features/conversation/EmbeddedThread.tsx:15). */
export type EmbeddedThreadProps = Readonly<{
  session: RelaySession;
  scope: string;
  channelId: string;
  channelName?: string;
  messageId: string;
}>;
/**
 * ctx.conversation.ui with Markdown (src/features/conversation/service.tsx:138), Thread (:141) and Workspace (:158),
 * which the Channels plugin supplies while it runs.
 */
export type HostConversationUi = Omit<Conversation["ui"], "Thread"> &
  Readonly<{
    Markdown?: ComponentType<MarkdownProps> | undefined;
    Thread?: ComponentType<EmbeddedThreadProps> | undefined;
    Workspace?: ComponentType<ConversationWorkspaceProps> | undefined;
  }>;
/** ctx.conversation with registerLinkPreview (service.tsx:117), publish (:129, resolves to the new message's id) and that ui. */
export type HostConversation = Omit<Conversation, "ui"> &
  Readonly<{
    registerLinkPreview?: ((renderer: LinkPreviewRenderer) => void) | undefined;
    publish?: ((session: RelaySession, message: OutgoingMessage) => Promise<string>) | undefined;
    ui: HostConversationUi;
  }>;

// Panels ----------------------------------------------------------------------------------------------------------

/** One tab of Buzz's panel workspace (PanelWorkspaceItem, src/features/panels/service.ts:21). */
export type PanelWorkspaceItem = { id: string; label: string; icon?: ReactNode; content: ReactNode; close?: (() => boolean | void) | undefined };
/** The panel workspace's props (PanelWorkspaceProps, service.ts:25). */
export type PanelWorkspaceProps = { items: PanelWorkspaceItem[]; value: string; select(id: string): void; label?: string };
/** A page's resizable split beside the panel workspace: its container's ref and the handle (src/features/panels/usePanelSplit.tsx:231). */
export type PanelSplit = { ref: RefObject<HTMLDivElement | null>; handle: ReactNode };
/** ctx.panels.ui (service.ts:151). */
export type PanelsUi = Readonly<{
  Workspace: ComponentType<PanelWorkspaceProps>;
  useSplit(scope: string | undefined, name: string, defaultWidth?: number, min?: number): PanelSplit;
}>;
/** ctx.panels with its ui and the tab title hook (service.ts:171). */
export type HostPanels = Panels & Readonly<{ ui?: PanelsUi | undefined; useTabTitle?: ((label: string) => void) | undefined }>;
/**
 * A panel with the link menu action Buzz offers for links to it (Panel.linkMenu, service.ts:97) and `addressable`
 * (:110): a conversation link can open it beside its thread as a detail.
 */
export type HostPanel = Panel & Readonly<{ linkMenu?: Readonly<{ label: string; icon?: ComponentType }>; addressable?: true }>;
/** Where a panel was opened, with openMedia, which opens an image or video in Buzz's viewer (PanelContext, service.ts:30, :36). */
export type HostPanelContext = NonNullable<ComponentProps<Panel["component"]>["context"]> &
  Readonly<{ openMedia?: ((messageId: string, attachment: ChannelMessage["attachments"][number]) => boolean) | undefined }>;

// Host ------------------------------------------------------------------------------------------------------------

/** Buzz's HostPagePreview (src/features/host/service.ts:128): the page's own metadata, each field the page's text. */
export type HostPagePreview = Readonly<{ title?: string; description?: string; siteName?: string; image?: string; imageAlt?: string; icon?: string }>;
/** Buzz's HostPage (service.ts:138): a redirect's location to check before asking again, or a page's preview. */
export type HostPage = Readonly<{ status: number; location?: string; preview?: HostPagePreview }>;
/** Buzz's HostByteRequest (service.ts:102): maxBytes is a required integer cap, 1 to 16777216; timeoutMs 1 to 30000. */
export type HostByteRequest = Readonly<{ url: string; maxBytes: number; timeoutMs?: number }>;
/**
 * Buzz's HostByteResponse (service.ts:109). A header the site did not send is absent, and the body is a view on an
 * ArrayBuffer, never a SharedArrayBuffer.
 */
export type HostByteResponse = Readonly<{ status: number; headers: Readonly<Record<string, string | undefined>>; body: Uint8Array<ArrayBuffer> }>;
/**
 * ctx.host with readPage (service.ts:407; one GET for a public HTTPS page, no redirect followed), requestBytes (:399;
 * raw bytes, no redirect followed), writeClipboardText (:435; plain text, natively on macOS) and resolveDirectory's
 * `create` (:370; false: a missing directory rejects).
 */
export type HostServices = Omit<Host, "resolveDirectory"> &
  Readonly<{
    readPage?: ((url: string, options?: Readonly<{ timeoutMs?: number }>) => Promise<HostPage>) | undefined;
    requestBytes?: ((input: HostByteRequest) => Promise<HostByteResponse>) | undefined;
    writeClipboardText?: ((text: string) => Promise<void>) | undefined;
    resolveDirectory?: ((path: string, options?: Readonly<{ create?: boolean }>) => Promise<string>) | undefined;
  }>;

// Agents ----------------------------------------------------------------------------------------------------------

/** An agent tool (ctx.agents.addTool) and its call. */
type AddedTool = Parameters<Agents["addTool"]>[0];
type ToolCall = AddedTool["call"];
type BuzzEvent = Awaited<ReturnType<Parameters<ToolCall>[0]["publish"]>>;
/**
 * A tool call's client, with its lifetime signal (src/buzz-mcp/client.ts:112), cancelled with the call, and
 * effectiveEdit (:190), the current revision of an edited message.
 */
export type ToolClient = Parameters<ToolCall>[0] &
  Readonly<{
    signal?: AbortSignal | undefined;
    effectiveEdit?: ((id: string, channel: string) => Promise<BuzzEvent | undefined>) | undefined;
  }>;
/**
 * Where the agent is working (client.ts:263): sourceRoot (:267) is the physical thread when root is an invocation
 * subthread, and session the coding session the host bound the call to.
 */
export type ToolContext = Parameters<ToolCall>[1] &
  Readonly<{
    sourceRoot?: string | undefined;
    session?: Readonly<{ router?: string | undefined; sessionKey?: string | undefined }> | undefined;
  }>;
/** What a tool call answers. */
export type ToolReply = Awaited<ReturnType<ToolCall>>;
/** Text sent with every agent turn (AgentInstructions, src/features/agents/service.ts:569). */
export type AgentInstructions = Readonly<{ id: string; text: string }>;
/** ctx.agents with addInstructions (service.ts:1977). */
export type HostAgents = Agents & Readonly<{ addInstructions?: ((instructions: AgentInstructions) => void) | undefined }>;
/** Local agent work (LocalWork, src/features/agents/local-activity.ts:58), as far as the plugins read it. */
export type LocalWork = Readonly<{
  agent: string;
  channelId: string;
  messageId: string;
  threadRootId: string;
  state: string;
  startedAt: number;
  step?: Readonly<{ tool: string }>;
  sourceRootId?: string | null;
  thread?: true;
  syntheticMessage?: true;
}>;
/** An agent turn seen on the relay (ActivityTurn, src/features/agents/activity.ts:30). */
export type ActivityTurn = Readonly<{
  agent: string;
  channelId: string | null;
  timestamp: number;
  state: string;
  ambiguous?: boolean;
  requests?: readonly Readonly<{ messageId: string; threadRootId: string }>[];
}>;

// Services read with ctx.reflect.get(name) ----------------------------------------------------------------------

/** Buzz's button (ctx.reflect.get("ui").Button; PluginButtonProps, src/features/plugin-ui/contract.ts:7). */
export type PluginButtonProps = Readonly<{
  children?: ReactNode;
  variant?: "prominent" | "subtle" | "ghost" | "destructive" | undefined;
  size?: "sm" | "md" | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  type?: "button" | "submit" | "reset" | undefined;
  form?: string | undefined;
  onClick?: (() => void) | undefined;
  title?: string | undefined;
  "aria-label"?: string | undefined;
}>;
/** Buzz's text input (PluginInputProps, contract.ts:28). */
export type PluginInputProps = Readonly<{
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  type?: "text" | "password" | undefined;
  placeholder?: string | undefined;
  name?: string | undefined;
  id?: string | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  maxLength?: number | undefined;
  "aria-label"?: string | undefined;
}>;
/** Buzz's labelled field (PluginFieldProps, contract.ts:48). */
export type PluginFieldProps = Readonly<{
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  optional?: boolean | undefined;
  children?: ReactNode;
}>;
/** Buzz's switch (PluginSwitchProps, contract.ts:60): a visible label or an aria-label. */
export type PluginSwitchProps = Readonly<
  {
    checked?: boolean | undefined;
    defaultChecked?: boolean | undefined;
    onCheckedChange?: ((checked: boolean) => void) | undefined;
    disabled?: boolean | undefined;
    name?: string | undefined;
    id?: string | undefined;
  } & ({ label: string; "aria-label"?: undefined } | { label?: undefined; "aria-label": string })
>;
/** Buzz's dialog (PluginDialogProps, contract.ts:78). */
export type PluginDialogProps = Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  size?: "compact" | "default" | undefined;
  dismissOnOutsideClick?: boolean | undefined;
  preventClose?: boolean | undefined;
}>;
/** One item of Buzz's action menu (PluginMenuItem, contract.ts:95). */
export type PluginMenuItem = Readonly<{
  label: string;
  onSelect: () => void;
  tone?: "default" | "destructive" | undefined;
  disabled?: boolean | undefined;
}>;
/** Buzz's action menu (PluginMenuProps, contract.ts:109): a visible label or an aria-label. */
export type PluginMenuProps = Readonly<
  {
    items: readonly PluginMenuItem[];
    icon?: ReactElement | undefined;
    disabled?: boolean | undefined;
    align?: "start" | "end" | undefined;
  } & ({ label: string; "aria-label"?: string | undefined } | { label?: undefined; "aria-label": string })
>;
/** Buzz's own controls (ctx.reflect.get("ui")); Menu is absent on hosts from before it was added. */
export type PluginUi = Readonly<{
  Button: ComponentType<PluginButtonProps>;
  Input: ComponentType<PluginInputProps>;
  Field: ComponentType<PluginFieldProps>;
  Switch: ComponentType<PluginSwitchProps>;
  Dialog: ComponentType<PluginDialogProps>;
  Menu?: ComponentType<PluginMenuProps> | undefined;
}>;

/** A notice's action (NoticeAction, src/features/notices/service.ts:3). */
export type NoticeAction = Readonly<{ id: string; label: string; prominent?: boolean }>;
/** A notice (NoticeContent, service.ts:8). */
export type NoticeContent = Readonly<{ title: string; description?: string; actions?: readonly NoticeAction[] }>;
/** Buzz's notices (ctx.reflect.get("notices"), service.ts:18): show resolves to the id of the action picked, else undefined. */
export type Notices = Readonly<{
  show(content: NoticeContent, options?: Readonly<{ signal?: AbortSignal | undefined }>): Promise<string | undefined>;
}>;
/** Whether a value from ctx.reflect.get("notices") has show: its signature is Buzz's, unchecked beyond that. */
export const isNotices = (value: unknown): value is Notices => typeof fieldOf(value, "show") === "function";

/** A sidebar card's header action (SidebarSectionAction, src/features/channel-navigation/sidebar-sections-service.ts:33). */
export type SidebarCardAction = Readonly<{ id: string; label: string; icon: ReactElement; onSelect: () => void | Promise<void> }>;
/** The Row a card body draws its rows with (SidebarCardRowProps, sidebar-sections-service.ts:55). */
export type SidebarCardRowProps = Readonly<{ label: string; icon?: ReactNode; trailing?: string | undefined; destination: HostTarget }>;
/** A card body's props (SidebarCardBodyProps, sidebar-sections-service.ts:65). */
export type SidebarCardBodyProps = Readonly<{ Row: ComponentType<SidebarCardRowProps> }>;
/** A row of the older sections shorthand (SidebarSectionRow, sidebar-sections-service.ts:24). */
export type SidebarSectionRow = Readonly<{ id: string; label: string; icon?: ReactNode; status?: string }>;
/** The sidebar sections service (ctx.reflect.get("sidebarSections")) where it has registerCard (sidebar-sections-service.ts:129). */
export type CardSections = Readonly<{
  registerCard(card: Readonly<{ id: string; title: string; icon?: ReactNode; actions?: readonly SidebarCardAction[]; component: ComponentType<SidebarCardBodyProps> }>): void;
}>;
/** The sidebar sections service on older hosts, with register (SidebarSectionContribution, sidebar-sections-service.ts:41). */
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

/** An update candidate in Buzz's plugin update snapshot (PluginUpdateSnapshot, src/plugins/updates.ts:76). */
export type UpdateCandidate = Readonly<{ token?: string; id: string; name?: string; installedRevision: string; candidateRevision: string }>;
/** The update checker's snapshot: an aggregate status, candidates and errors (updates.ts:76). */
export type UpdateSnapshot = Readonly<{
  status?: string;
  checkedAt?: number | null;
  candidates?: readonly (UpdateCandidate | null | undefined)[];
  errors?: readonly (Readonly<{ id?: string; message?: string }> | null | undefined)[];
}>;
/** An update queue Buzz reviews (PluginUpdateQueueSnapshot, updates.ts:109). */
export type UpdateQueue = Readonly<{
  id: string;
  status?: string;
  items?: readonly (Readonly<{ id?: string; status?: string; error?: string }> | null | undefined)[];
}>;
/** pluginInstaller.updates (PluginUpdateCapability, updates.ts:137); every member checked before use. */
export type UpdateChecker = Readonly<{
  getSnapshot?(): UpdateSnapshot | null | undefined;
  subscribe?(listener: () => void): () => void;
  refresh?(): Promise<unknown>;
  queueUpdates?(tokens: readonly string[]): UpdateQueue | null | undefined;
  getQueue?(id: string): UpdateQueue | null | undefined;
  subscribeQueue?(id: string, listener: () => void): () => void;
  cancelQueue?(id: string): unknown;
}>;
/** A saved git source, which some hosts return from getInstallationSource instead of its kind. */
export type GitSourceAnswer = Readonly<{ repository: string; reference?: unknown; path?: unknown; commit?: unknown }>;
/** getInstallationSource(id): the source kind ("git", "url", "folder", ...), the saved git source, or { kind }. */
export type InstallationSourceAnswer = string | GitSourceAnswer | Readonly<{ kind: string; repository?: undefined }> | null | undefined;
/**
 * Buzz's plugin installer (ctx.reflect.get("pluginInstaller"); PluginInstaller, src/plugins/installer.ts:58). Its answers
 * differ between Buzz versions, so each is typed as loosely as it varies and every member is checked before use.
 * `Source` is what the plugin passes to requestInstall.
 */
export type PluginInstaller<Source> = Readonly<{
  sources?: readonly string[];
  requestInstall?(source: Source): Promise<unknown>;
  getInstallationStatus?(id: string): string;
  getInstallationArtifactHash?(id: string): Readonly<{ status?: string; sha256?: string }> | null | undefined;
  getInstallationSource?(id: string): InstallationSourceAnswer;
  subscribeInstallationStatus?(id: string, listener: () => void): () => void;
  updates?: UpdateChecker | null;
}>;
