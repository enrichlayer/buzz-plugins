// The Buzz host as the deck uses it: the plugin Context from the vendored SDK (@buzz/author), with the parts Buzz has at
// v1.0.12-preview.5 that the SDK does not type yet, as Buzz declares them there: plugin targets and a thread's context
// (src/features/navigation/targets.ts), a page visit's traversal and passThrough (src/features/navigation/service.ts),
// and the fields of the relay session, agent activity and channels listed below.
import type { Context, Conversation, JsonValue, Navigation, NavigationScope, OpenTarget, RelaySnapshot } from "@buzz/author";
import type { ComponentType } from "react";

/** What the navigation helpers read of a relay snapshot: its status, its `origin:viewer` scope and the viewer. */
export type RelayScope = Readonly<{
  status: RelaySnapshot["status"];
  scope?: string | undefined;
  session: Readonly<{ viewer?: string | undefined }>;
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
/** Read-only content shown beside a conversation: another plugin's panel target, about a thread's root. */
export type WorkDetail = Readonly<{ target: string; rootId?: string }>;
/** A conversation target: a channel, or a thread opened beside its root in the channel (context), with read-only
 * details beside it. Built in place, then handed to navigation.open. */
export type ConversationTarget = {
  version: 1;
  kind: "conversation";
  scope: NavigationScope;
  channelId: string;
  messageId?: string;
  threadRootId?: string;
  context?: "channel";
  detail?: WorkDetail;
};

/** Buzz's relay session, as ctx.relay.snapshot() gives it, with its profiles' generation (a counter that moves when a
 * profile arrives; src/features/relay/profile-directory.ts), which the SDK does not list. */
type SdkRelaySession = RelaySnapshot["session"];
export type RelaySession = Omit<SdkRelaySession, "profiles"> & Readonly<{ profiles: SdkRelaySession["profiles"] & { generation?(): number } }>;
/** The viewer's channel directory (session.channels.list()). */
export type ChannelDirectory = ReturnType<RelaySession["channels"]["list"]>;
/** A channel of the directory, with the viewer's membership Buzz reports at v1.0.12-preview.5 (relay/contracts.ts). */
export type WorkbenchChannel = ChannelDirectory["channels"][number] & Readonly<{ viewerMembership?: Readonly<{ pubkey: string; joined: boolean }> }>;
/** A relay read's filter (session.read). */
export type ReadFilter = Parameters<RelaySession["read"]>[0][number];
/** An event session.read returns, with the message fields Buzz adds when it has them (a pending send, thread links, the
 * agents-only audience). */
export type WorkbenchEvent = Awaited<ReturnType<RelaySession["read"]>>[number]
  & Readonly<{ pending?: boolean; threadRootId?: string; replyParentId?: string; audience?: string }>;
/** Local agent work (Buzz's LocalWork, src/features/agents/local-activity.ts), with the fields the SDK does not list:
 * its canonical source root, whether it is in a thread, and whether its request has no published message. */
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
/** An agent turn seen on the relay (Buzz's ActivityTurn, src/features/agents/activity.ts), with ambiguous. */
export type ActivityTurn = Readonly<{
  agent: string;
  channelId: string | null;
  timestamp: number;
  state: string;
  ambiguous?: boolean;
  requests?: readonly Readonly<{ messageId: string; threadRootId: string }>[];
}>;
/** The agent activity snapshot (session.agentActivity.snapshot()), as far as the deck reads it. */
export type ActivitySnapshot = Readonly<{ status: string; turns: readonly ActivityTurn[]; local?: readonly LocalWork[] }>;
/** Route data as the deck's pages read it: Buzz hands any JSON value, whose fields the page checks one by one (a value
 * that is not an object has none of them). */
export type RouteParams = Readonly<{
  topic?: string;
  finding?: string;
  sessionId?: string;
  channelId?: string;
  threadId?: string;
  messageId?: string;
  communityOrigin?: string;
}>;

/** A target navigation.open takes: the SDK's, a plugin page, or a conversation with a thread's context. */
export type HostTarget = OpenTarget | PluginTarget | ConversationTarget;
/** ctx.navigation, opening the targets above; the deck checks open is there before using it, as older hosts lack it. */
export type HostNavigation = Omit<Navigation, "open"> & Readonly<{ open?(target: HostTarget): ReturnType<Navigation["open"]> }>;
/** The plugin Context with that navigation. */
export type HostContext = Omit<Context, "navigation"> & Readonly<{ navigation: HostNavigation }>;
/** A page visit (PageProps.navigation) as the deck's pages read it: its entry, its target's route data, whether
 * Back/Forward returned to it, and passThrough, which lets the next page opened from it take its place in history. */
export type DeckPageNavigation = Readonly<{
  entryId?: string;
  target?: Readonly<{ kind: string; route?: Readonly<{ params?: JsonValue }> }>;
  traversal?: true;
  passThrough?(passes: () => boolean): () => void;
}>;
/** What the deck's pages read of their props (PageProps): the visit that opened them. */
export type DeckPageProps = { navigation?: DeckPageNavigation | undefined };
/** A message as Buzz hands a message renderer (the SDK's ChannelMessage). */
export type ChannelMessage = Parameters<Conversation["registerMessage"]>[0]["component"] extends ComponentType<infer Props>
  ? Props extends { message: infer Message } ? Message : never : never;
/** A Workbench session bound to a thread: the community, channel and thread, as saved on this device and in links. */
export type WorkbenchBinding = { communityOrigin: string; channelId: string; threadId: string };
