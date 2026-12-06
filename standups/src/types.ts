// The Buzz host as Standups uses it: the plugin Context from the vendored SDK (@buzz/author), with the parts Buzz has at
// v1.0.12-preview.5 that the SDK does not type yet, as Buzz declares them there: conversation.ui.Markdown and
// conversation.ui.Workspace (src/features/conversation/service.tsx, contracts.ts, src/features/messages/
// PluginMarkdown.tsx), a channel's viewerMembership, a profile's tz and a message's forward and pluginRequest
// (src/features/relay/contracts.ts). Then the plugin's own types: the roster's people, the Control Panel's answer and
// the channel history the roster reads.
import type { Context, Conversation, MessageRenderer, RelaySnapshot } from "@buzz/author";
import type { ComponentType } from "react";

/** The app-owned relay session a snapshot carries. */
export type RelaySession = RelaySnapshot["session"];
type ChannelSummary = ReturnType<RelaySession["channels"]["list"]>["channels"][number];
/** A channel as Buzz lists it, with the viewer's own membership when Buzz knows it. */
export type HostChannel = ChannelSummary & Readonly<{ viewerMembership?: Readonly<{ pubkey: string; joined: boolean }> }>;
type Profile = ReturnType<RelaySession["profiles"]["snapshot"]> extends ReadonlyMap<string, infer P> ? P : never;
/** A profile with its IANA time zone, when the person published one. */
export type HostProfile = Profile & Readonly<{ tz?: string }>;
/** One event a finite relay read returns. */
export type VisibleEvent = Awaited<ReturnType<RelaySession["read"]>>[number];

/** One message Buzz hands a message renderer. */
export type ChannelMessage = Parameters<MessageRenderer["matches"]>[0];
/** A message with the fields Buzz sends that the SDK does not list (a forward, a plugin's request), and tags, which
 * Buzz's ChannelMessage does not have: read in case a message is event-shaped. */
export type HostMessage = ChannelMessage & Readonly<{
  forward?: Readonly<{ note: string }>;
  pluginRequest?: Readonly<{ id: string }>;
  tags?: readonly (readonly string[])[];
}>;
/** What `sections` reads of a message: a HostMessage, or a relay event's channel and content. */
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

/** Buzz's Markdown renderer (MarkdownProps): openLink returns true when it handled the link. */
export type MarkdownProps = Readonly<{ content: string; openLink?: ((url: string) => boolean) | undefined }>;
/** Props of Buzz's conversation workspace that this plugin passes (ConversationWorkspaceProps). scope is undefined
 * only if a ready relay snapshot had none, which the page passes on as it always has. */
export type WorkspaceProps = Readonly<{
  id: string;
  scope: string | undefined;
  session: RelaySession;
  label: string;
  target: Readonly<{ channelId: string }>;
}>;
/** Buzz's conversation ui with Markdown, and the Workspace the Channels plugin supplies while it runs. */
export type HostConversationUi = Conversation["ui"] & Readonly<{
  Markdown?: ComponentType<MarkdownProps> | undefined;
  Workspace?: ComponentType<WorkspaceProps> | undefined;
}>;
export type HostConversation = Omit<Conversation, "ui"> & Readonly<{ ui: HostConversationUi }>;
/** The plugin Context with the conversation ui above. */
export type HostContext = Omit<Context, "conversation"> & Readonly<{ conversation: HostConversation }>;

/** Linear's issue preview (its window slot): the issue, the workspaces its references name (null: any), how to open it. */
export type IssuePreviewProps = Readonly<{
  id: string;
  workspaces: (string | null)[];
  open?: ((url: string) => boolean) | undefined;
}>;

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

/** Whether a value is an object whose fields can be read (JSON from the host command). */
export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null;

/** `list?.includes(value)` for a value that may be undefined (a session's viewer before sign-in), which the
 * library's typing of includes refuses on a list of strings. */
export const listIncludes = (list: readonly (string | undefined)[] | undefined, value: string | undefined): boolean | undefined =>
  list?.includes(value);
