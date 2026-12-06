// The permission decision feed: the open permission requests a connected person owns, across their channels, for
// a Deck (or any caller of the decision-feed panel) to list. Only a signed, owner-bound permission identifies a
// specific person's inbox.
import { inCodingThread } from "./coding-question";
import { HEX_64 } from "./constants";
import { readConfirmed, type ConfirmedReader } from "./questions-buzz";
import {
  AGENT_PROMPT_TYPE,
  ARTIFACT_KIND,
  parseArtifactRevision,
  resolvedArtifactPrompt,
  selectArtifactHead,
  singleArtifactTag,
  type ArtifactRevision,
  type PermissionRequest,
  type RootedRevision,
} from "./questions-protocol";
import type { VisibleEvent } from "./standard/host";

/** One open permission request: where it was asked and what. */
export type DecisionFeedItem = { channelId: string; threadId: string; messageId: string; title: string; observedAt: number };
export type DecisionFeed = { status: "ready"; items: DecisionFeedItem[]; limited: boolean };
export type FeedSession = ConfirmedReader & Readonly<{ viewer: string | undefined }>;

// A shared prompt may be answered by any eligible participant. Only a signed
// owner-bound permission identifies a specific person's inbox.
export async function readPermissionDecisionFeed(session: FeedSession, channelIds: readonly string[]): Promise<DecisionFeed> {
  const channels = [...new Set(channelIds)];
  const viewer = session.viewer?.toLowerCase();
  if (!HEX_64.test(viewer ?? "")) throw new Error("A connected identity is required.");
  if (!channels.length) return { status: "ready", items: [], limited: false };
  const pageSize = 100;
  const current = await readConfirmed(session, [{ kinds: [ARTIFACT_KIND], "#h": channels,
    "#type": [AGENT_PROMPT_TYPE], artifact: "current", limit: pageSize }]);
  const heads = current.map(parseArtifactRevision).filter((head): head is RootedRevision =>
    Boolean(head?.root) && head?.type === AGENT_PROMPT_TYPE && head.op !== "delete" && channels.includes(head.h));
  const limited = current.length >= pageSize;
  if (!heads.length) return { status: "ready", items: [], limited };
  const occupied = new Map<string, Set<string>>();
  for (const head of heads) {
    const key = head.h + "/" + head.root;
    const entries = occupied.get(key) ?? new Set<string>();
    entries.add(head.d);
    occupied.set(key, entries);
  }
  const historyLimit = 500;
  const history = await readConfirmed(session, [{ kinds: [ARTIFACT_KIND], "#h": channels,
    "#d": [...new Set(heads.map((head) => head.d))], artifact: "history", limit: historyLimit }]);
  if (history.length >= historyLimit) return { status: "ready", items: [], limited: true };
  const revisions = history.map(parseArtifactRevision).filter((r): r is ArtifactRevision => r?.type === AGENT_PROMPT_TYPE);
  const candidates: { head: RootedRevision; permission: PermissionRequest; title: string }[] = [];
  for (const head of heads) {
    if (occupied.get(head.h + "/" + head.root)?.size !== 1) continue;
    const parts = revisions.filter((r) => r.h === head.h && r.d === head.d);
    if (selectArtifactHead(parts, head.d)?.id !== head.id) continue;
    const { permission, prompt, creation } = resolvedArtifactPrompt({ head, revisions: parts });
    if (!permission || prompt?.state !== "open" || permission.ownerPubkey !== viewer ||
      creation?.root !== head.root || creation.pubkey.toLowerCase() !== permission.agentPubkey) continue;
    candidates.push({ head, permission, title: prompt.questions[0].question });
  }
  if (!candidates.length) return { status: "ready", items: [], limited };
  const ids = [...new Set(candidates.map(({ head }) => head.root))];
  // A read event has no audience field (its audience tag is checked below); a message row would.
  const anchors: readonly (VisibleEvent & { audience?: unknown })[] = await readConfirmed(session, [{ kinds: [9], ids, "#h": channels, limit: ids.length }]);
  const items: DecisionFeedItem[] = [];
  const observedAt = Date.now();
  for (const { head, permission, title } of candidates) {
    const anchor = anchors.find((row) => row.kind === 9 && row.id === head.root && row.pubkey === permission.agentPubkey &&
      singleArtifactTag(row, "h") === head.h && row.audience !== "agents" &&
      !row.tags.some((entry) => entry[0] === "audience" && entry[1] === "agents"));
    if (!anchor) continue;
    const replies = anchor.tags.filter(([type, , , marker]) => type === "e" && marker === "reply");
    const roots = anchor.tags.filter(([type, , , marker]) => type === "e" && marker === "root");
    const threadId = roots[0]?.[1] ?? replies[0]?.[1] ?? anchor.id;
    if ((roots.length || replies.length) && !inCodingThread(anchor, head.h, threadId)) continue;
    items.push({ channelId: head.h, threadId, messageId: anchor.id, title, observedAt });
  }
  return { status: "ready", items, limited };
}
