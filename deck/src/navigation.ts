// Where the plugin sends people: a Linear issue's page, a Buzz channel or thread, the Workbench panel.
import type { RelayScope } from "./host";
import type { ConversationDetail, ConversationTarget, PluginTarget } from "./standard/host";

/** Linear's page for an exact issue id in the viewer's community, or null. */
export function issueNavigationTarget(issue: unknown, connection: RelayScope | null | undefined): PluginTarget | null {
  if (typeof issue !== "string" || !/^[A-Z][A-Z0-9]+-\d+$/.test(issue) || connection?.status !== "ready" || typeof connection.scope !== "string") return null;
  const at = connection.scope.lastIndexOf(":");
  const communityOrigin = connection.scope.slice(0, at), viewer = connection.scope.slice(at + 1);
  if (!/^https?:\/\//.test(communityOrigin) || !/^[a-f0-9]{64}$/i.test(viewer)) return null;
  return { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue }, scope: { communityOrigin, viewer } };
}
/** A channel, or a thread in it (with a message of it and read-only work details beside it). */
export type ConversationRequest = { channelId?: unknown; threadId?: string | undefined; messageId?: string | undefined; detail?: ConversationDetail | undefined };
/** The real Buzz channel, or a thread opened beside its root in that channel,
 * in the viewer's community. A thread can carry read-only work details beside it. */
export function conversationNavigationTarget({ channelId, threadId, messageId, detail }: ConversationRequest = {}, connection: RelayScope | null | undefined): ConversationTarget | null {
  const viewer = connection?.session?.viewer;
  if (typeof channelId !== "string" || !channelId || connection?.status !== "ready" || typeof viewer !== "string" || !viewer ||
    typeof connection.scope !== "string" || !connection.scope.endsWith(":" + viewer)) return null;
  if (threadId !== undefined && !/^[a-f0-9]{64}$/i.test(threadId)) return null;
  if (messageId !== undefined && (!threadId || !/^[a-f0-9]{64}$/i.test(messageId))) return null;
  const target: ConversationTarget = { version: 1, kind: "conversation", scope: { communityOrigin: connection.scope.slice(0, -(viewer.length + 1)), viewer }, channelId };
  if (threadId) Object.assign(target, { messageId: messageId ?? threadId, threadRootId: threadId, context: "channel" }, detail ? { detail } : {});
  return target;
}
/** The panel target the channel-header Workbench button toggles. */
export const WORKBENCH_PANEL_TARGET = "enrichlayer.deck:workbench";
