// Finding reviews: the viewer's reviews in a channel, the requested-reviews feed, the review thread a root belongs to,
// and the relay reads behind them, each checked against the signed channel tag.
import { bundleVerdict, parseBundle } from "./bundles";
import { HEX64, REVIEW_PROTOCOL, REVIEW_THREAD, REVIEW_UPDATE_KINDS, isHex64 } from "./constants";
import { byTime, roles, tag, tags } from "./events";
import { truthy } from "./guards";
import { inChannel, isActor, reviewActors, reviewModel, signedChangeAuthor } from "./model";
import { parseReviewOpen, reviewOpenSatisfied } from "./review-open";
import { SERVICE_KEYS } from "./service-keys";
import { isPlainObject } from "./standard/json";
import type {
  ChannelEvent, ChannelReview, EventInput, ReadFilter, Review, ReviewBundle, ReviewReader, SignedEvent, ThreadReview, ViewerReader,
} from "./types";
import * as VisualReview from "./visual-review";

/** Where the next page of reviews starts: the newest unfinished timestamp, and how many to read there. */
export type ReviewCursor = Readonly<{ until: number; limit: number }>;

// NIP-34 roots are stored as global repository events even when they carry h.
// A server #h query excludes those rows. Discover the viewer's review requests
// and authored reviews, then apply the signed channel tag locally.
export async function discoverReviewPage(session: ViewerReader, channel: string, cursor?: ReviewCursor | null) {
  const viewer = session.viewer;
  if (!isHex64(viewer)) throw new Error("A connected identity is required to discover reviews.");
  const limit = cursor?.limit ?? 50;
  const page = cursor ? { until: cursor.until, limit } : { limit };
  const events = await readConfirmedReviews(session, [
    { kinds: [1618], "#p": [viewer], ...page },
    { kinds: [1618], authors: [viewer], ...page },
    ...(SERVICE_KEYS.length ? [{ kinds: [1618], authors: SERVICE_KEYS, ...page }] : []),
  ]);
  const roots = [...new Map(events.filter(event => event.kind === 1618).map(event => [event.id, event])).values()];
  const requested = (event: SignedEvent) => tags(event, "p").some(value => value[1] === session.viewer);
  const signed = (event: SignedEvent) => event.pubkey === session.viewer;
  const worker = (event: SignedEvent) => SERVICE_KEYS.includes(event.pubkey);
  // The relay combines three newest-first filters. Start the next page at the
  // newest unfinished boundary so a busy worker cannot skip a personal review.
  const boundaries = [requested, signed, worker].flatMap(matches => {
    const times = roots.filter(matches).map(event => event.created_at).filter(Number.isInteger).sort((a, b) => b - a);
    return times.length >= limit ? [times[limit - 1]] : [];
  });
  const until = boundaries.length ? Math.max(...boundaries) : null;
  const tied = until !== null && until === cursor?.until;
  const crowded = tied && limit === 500;
  const next = until === null ? null : { until: crowded ? until - 1 : until, limit: tied && !crowded ? 500 : 50 };
  const reviews = roots.filter(event => {
    const destinations = tags(event, "h");
    return destinations.length === 1 && destinations[0][1] === channel &&
      (requested(event) || signed(event) || signedChangeAuthor(event) === session.viewer);
  });
  return { reviews, next, crowded };
}

/** Reads confirmed events for a list of filters. */
type ReadEvents = (filters: ReviewFilter[]) => Promise<readonly SignedEvent[]>;

/** Filters for the updates of these review roots, which name a root by `E` (NIP-34) or by `e`. */
export const reviewUpdateFilters = (ids: readonly string[], limit: number): ReadFilter[] => [
  { kinds: [...REVIEW_UPDATE_KINDS], "#E": ids, limit },
  { kinds: [...REVIEW_UPDATE_KINDS], "#e": ids, limit },
];

/** Whether a capped read may have left events out: it returned as many events of one of these groups of kinds as its limit. */
function reachedLimit(events: readonly SignedEvent[], limit: number, groups: readonly ((kind: number) => boolean)[]) {
  return groups.some((inGroup) => events.filter((event) => inGroup(event.kind)).length >= limit);
}
const isKind = (wanted: number) => (kind: number) => kind === wanted;

// A clipped history can omit either a head update or an earlier reviewer request.
export async function readFeedMemberHistory(read: ReadEvents, ids: string[], channels: readonly (string | null)[]) {
  const limit = 500;
  const events = await read([
    { kinds: [1], "#e": ids, limit }, { kinds: [9], "#e": ids, "#h": channels, limit },
    ...reviewUpdateFilters(ids, limit),
  ]);
  return reachedLimit(events, limit, [isKind(1), isKind(9), (kind) => REVIEW_UPDATE_KINDS.includes(kind)]) ? null : events;
}

/** Whether an event names exactly one channel and that channel is one of these. */
function inOneChannelOf(event: SignedEvent, channels: ReadonlySet<string>) {
  if (tags(event, "h").length !== 1) return false;
  const channel = tag(event, "h");
  return channel !== null && channels.has(channel);
}

async function readFeedBundleDecisions(read: ReadEvents, candidates: ReadonlyMap<string, Review>, history: readonly SignedEvent[], channels: ReadonlySet<string>) {
  const decisions = new Map<string, Set<string>>();
  const bundles = history.map(parseBundle).filter((bundle): bundle is ReviewBundle => bundle !== null && HEX64.test(bundle.id) &&
    bundle.memberIds.some((id) => candidates.has(id)));
  if (!bundles.length) return decisions;
  const models = new Map(candidates);
  const missing = [...new Set(bundles.flatMap((bundle) => bundle.memberIds).filter((id) => !models.has(id)))];
  const limit = 500;
  if (missing.length > limit || bundles.length >= limit) return null;
  if (missing.length) {
    const roots = (await read([{ kinds: [1618], ids: missing, limit: missing.length }])).filter((event) =>
      event.kind === 1618 && missing.includes(event.id) && inOneChannelOf(event, channels));
    if (roots.length) {
      const changes = await readFeedMemberHistory(read, roots.map((root) => root.id), [...channels]);
      if (!changes) return null;
      for (const root of roots) {
        try { models.set(root.id, reviewModel(root, changes)); } catch { /* An invalid member cannot satisfy the bundle. */ }
      }
    }
  }
  const ids = bundles.map((bundle) => bundle.id);
  const verdicts = await read([
    { kinds: [1], "#e": ids, "#t": ["bundle-approval", "bundle-changes-requested"], limit },
    { kinds: [9], "#e": ids, "#h": [...channels], "#t": ["bundle-approval", "bundle-changes-requested"], limit },
  ]);
  if (reachedLimit(verdicts, limit, [isKind(1), isKind(9)])) return null;
  for (const bundle of bundles) {
    const members = bundle.memberIds.map((id) => models.get(id));
    if (!members.every((member): member is Review => member !== undefined && member.repoAddress === bundle.repository && member.channelId === members[0]?.channelId)) continue;
    for (const event of verdicts) {
      const verdict = bundleVerdict(event, bundle, members);
      if (!verdict?.trusted || !verdict.current) continue;
      for (const member of members) {
        let signers = decisions.get(member.id);
        if (!signers) {
          signers = new Set();
          decisions.set(member.id, signers);
        }
        signers.add(event.pubkey.toLowerCase());
      }
    }
  }
  return decisions;
}

/** One review in the requested-reviews feed. */
export type DecisionFeedItem = {
  channelId: string | null;
  reviewId: string;
  title: string;
  head: string;
  requested: boolean;
  canDecide: boolean;
  repo: string;
  threadId?: string;
  threadChannelId?: string | null;
  issue?: string;
  hasVisual: boolean;
  observedAt: number;
};
/** The requested-reviews feed: its items, and whether a capped read may have left some out. */
export type DecisionFeedSnapshot = Readonly<{ status: "ready" | "loading" | "error"; items: DecisionFeedItem[]; limited?: boolean }>;

// Reviews owns the same signer, revision, membership and verdict checks used by the workspace.
// A capped history cannot establish that a verdict is still outstanding.
export async function readReviewDecisionFeed(session: ViewerReader, channelIds: Iterable<string>, servicePubkeys: Iterable<string> = [], audience = "mine"): Promise<DecisionFeedSnapshot> {
  if (!isHex64(session.viewer)) throw new Error("A connected reviewer is required.");
  const viewer = session.viewer.toLowerCase();
  const channels = new Set(channelIds);
  if (!channels.size) return { status: "ready", items: [], limited: false };
  const read = (filters: ReviewFilter[]) => readConfirmedReviews(session, filters);
  const limit = 50;
  const requestedFrom = audience === "team" ? {} : { "#p": [viewer] };
  const events = await read([
    { kinds: [1618], ...requestedFrom, limit },
    { kinds: [1, 9], "#t": ["review-request"], ...requestedFrom, limit },
  ]);
  const roots = new Map(events.filter((event) => event.kind === 1618).map((event) => [event.id, event]));
  const requests = events.filter((event) => [1, 9].includes(event.kind) && roles(event).includes("review-request"));
  const missing = new Set(requests.flatMap((event) => tags(event, "e")
    .filter((entry) => entry[3] === (event.kind === 1 ? "root" : "review") && HEX64.test(entry[1]) && !roots.has(entry[1]))
    .map((entry) => entry[1])));
  let limited = roots.size >= limit || requests.length >= limit || missing.size > limit;
  if (missing.size) {
    const ids = [...missing].slice(0, limit);
    for (const event of await read([{ kinds: [1618], ids, limit: ids.length }])) {
      if (event.kind === 1618 && ids.includes(event.id)) roots.set(event.id, event);
    }
  }
  const eligible = [...roots.values()].filter((event) => inOneChannelOf(event, channels));
  const ids = eligible.map((event) => event.id);
  if (!ids.length) return { status: "ready", items: [], limited };
  const history = await readFeedMemberHistory(read, ids, [...channels]);
  if (!history) return { status: "ready", items: [], limited: true };
  const models = new Map<string, Review>();
  for (const root of eligible) {
    try { models.set(root.id, reviewModel(root, history)); } catch { limited = true; }
  }
  const bundles = await readFeedBundleDecisions(read, models, history, channels);
  if (!bundles) return { status: "ready", items: [], limited: true };
  const observedAt = Date.now();
  const items: DecisionFeedItem[] = [];
  for (const root of eligible) {
    const model = models.get(root.id);
    if (!model) continue;
    const decided = new Set([...model.approvals, ...model.changeRequests].map((entry) => entry.author.toLowerCase()));
    for (const signer of bundles.get(model.id) ?? []) decided.add(signer);
    const pending = model.reviewers.filter((key) => !decided.has(key));
    const requested = pending.includes(viewer);
    if (!pending.length || (audience !== "team" && !requested)) continue;
    const references = root.tags.filter(([key]) => ["issue", "r", "linear"].includes(key));
    const issueKeys = new Set(references.flatMap(([key, value]) => {
      if (typeof value !== "string") return [];
      if (key === "issue" && /^[A-Z][A-Z0-9]*-[1-9]\d*$/.test(value)) return [value];
      const match = /^https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-[1-9]\d*)(?:[/?#]|$)/.exec(value);
      return match ? [match[1].toUpperCase()] : [];
    }));
    const frames = VisualReview.visualReviewMessages(history, model, VisualReview.visualReviewSigners(model, servicePubkeys));
    items.push({ channelId: model.channelId, reviewId: model.id, title: model.title, head: model.commit,
      requested, canDecide: reviewActors(model).has(viewer), repo: model.repoAddress.split(":").slice(2).join(":"),
      ...(model.conversationId ? { threadId: model.conversationId } : {}),
      ...(issueKeys.size === 1 ? { issue: [...issueKeys][0] } : {}),
      hasVisual: VisualReview.selectVisualReview(frames, model.commit)?.atHead === true, observedAt });
  }
  const threaded = items.filter((item) => item.threadId);
  if (threaded.length) {
    // Every threaded item has a thread id (the filter above).
    const ids = [...new Set(threaded.map((item) => item.threadId).filter(truthy))];
    let origins: readonly ChannelEvent[] = [];
    try {
      origins = await read([{ kinds: [9, 40002, 40008], ids, "#h": [...new Set(threaded.map((item) => item.channelId).filter(truthy))], limit: ids.length }]);
    } catch { /* Individual review items still open directly when a linked thread cannot be verified. */ }
    for (const item of threaded) {
      if (origins.some((event) => event.id === item.threadId && publicConversationRoot(event, item.channelId))) item.threadChannelId = item.channelId;
      else delete item.threadId;
    }
  }
  return { status: "ready", items, limited };
}

export async function discoverReviews(session: ViewerReader, channel: string) {
  return (await discoverReviewPage(session, channel)).reviews;
}

/** The Reviews page's route: a channel, a review in it, and the view it opens on. */
export type ReviewRoute = Readonly<{ channel: string; review: string; view: "visual" | "changes" }>;

export function reviewRoute(params: unknown): ReviewRoute | null {
  if (!isPlainObject(params)) return null;
  const channel = params.channel;
  const review = params.review;
  if (typeof channel !== "string" || !channel || channel.length > 128 ||
    typeof review !== "string" || !HEX64.test(review)) return null;
  // `view=visual` opens the review on its Visual view. Any other
  // value opens Changes, as does a review with no trusted visual run.
  return { channel, review: review.toLowerCase(), view: params.view === "visual" ? "visual" : "changes" };
}

export const channelTag = (event: SignedEvent, channel: string | null) => tags(event, "h").length === 1 && tag(event, "h") === channel;
export function markedId(event: SignedEvent, role: string) {
  const links = tags(event, "e").filter((entry) => entry[3] === role);
  return links.length === 1 && HEX64.test(links[0][1]) ? links[0][1].toLowerCase() : null;
}
function publicConversationRoot(event: ChannelEvent | null | undefined, channel: string | null) {
  return event !== null && event !== undefined && [9, 40002, 40008].includes(event.kind) && isHex64(event.id) && HEX64.test(event.pubkey ?? "") &&
    channelTag(event, channel) && !event.threadRootId && !event.replyParentId &&
    !tags(event, "e").some((entry) => ["reply", "root"].includes(entry[3])) &&
    event.audience !== "agents" && !tags(event, "audience").some((entry) => entry[1] === "agents");
}
export function topLevelMessage(event: ChannelEvent | null | undefined, channel: string | null) {
  return event?.kind === 9 && publicConversationRoot(event, channel);
}
/** A channel's top-level message, read by its id; undefined when the relay has no such message. */
export async function readTopLevelMessage(session: ReviewReader, channel: string, id: string) {
  return (await readConfirmedReviews(session, [{ kinds: [9], ids: [id], "#h": [channel], limit: 1 }]))
    .find((event) => event.id === id && topLevelMessage(event, channel));
}

/** The review's fields that decide who may start its thread. */
type ThreadStarters = Parameters<typeof reviewActors>[0] & Readonly<{ changeAuthor: string | null; owner: string | null }>;

export function threadAuthors(model: ThreadStarters) {
  return new Set([model.author, model.changeAuthor, model.owner, ...reviewActors(model)].filter(truthy));
}
export function reviewThreadInput(model: ChannelReview, viewer: string | null | undefined): EventInput {
  if (!isActor(threadAuthors(model), viewer)) throw new Error("Only a change author, repository owner or reviewer can start this review thread.");
  return { kind: 9, content: `Review: ${model.title}\n\n[Open review](buzz://plugin?id=enrichlayer.review&page=reviews&route.channel=${encodeURIComponent(model.channelId)}&route.review=${model.id})`,
    tags: [["h", model.channelId], ["e", model.id, "", "review"], ["a", model.repoAddress], ["c", model.initialCommit],
      ["t", REVIEW_PROTOCOL], ["t", REVIEW_THREAD]] };
}

/**
 * Channel messages read by reference and checked against their channels here (readConfirmedReviews): `#h` never
 * reaches the relay, so it may name a review's missing channel (null), which no channel tag with a value matches.
 */
export type ScopedReviewFilter = Readonly<{
  kinds: readonly [9];
  ids?: readonly string[];
  "#e": readonly string[];
  "#h": readonly (string | null)[];
  "#t"?: readonly string[];
  limit: number;
}>;
/** A relay filter, or channel messages read by reference. */
export type ReviewFilter = ReadFilter | ScopedReviewFilter;
// Every ScopedReviewFilter passes this check, so a filter that fails it is a relay filter.
const isScoped = (f: ReviewFilter): f is ScopedReviewFilter => Boolean(f.kinds?.length === 1 && f.kinds[0] === 9 && f["#e"] && f["#h"]);
const isRelayFilter = (f: ReviewFilter): f is ReadFilter => !isScoped(f);

export async function readConfirmedReviews(session: ReviewReader, filters: readonly ReviewFilter[], signal?: AbortSignal): Promise<readonly SignedEvent[]> {
  // The hosted relay can return zero rows for a combined #e and #h
  // query even when both match. Read by reference and enforce the
  // original single-channel constraint before exposing any record.
  const scoped = filters.filter(isScoped);
  if (scoped.length) {
    const rest = filters.filter(isRelayFilter);
    const batches: (readonly SignedEvent[])[] = await Promise.all(scoped.map(async f => {
      const { "#h": channels, ...reference } = f;
      const rows = await readConfirmedReviews(session, [reference], signal);
      if (rows.length >= f.limit) throw new Error("Review history may be truncated.");
      return rows.filter(e => e.kind === 9 && channels.some(c => channelTag(e, c)) &&
        tags(e, "e").some(t => f["#e"].includes(t[1])));
    }));
    if (rest.length) batches.push(await readConfirmedReviews(session, rest, signal));
    return [...new Map(batches.flat().map(e => [e.id, e])).values()];
  }
  // No scoped filter is left here (the branch above returned), so every filter is a relay filter.
  const relayFilters = filters.filter(isRelayFilter);
  const options = signal ? { fresh: true, signal } : { fresh: true };
  if (typeof session.readRemote === "function") return session.readRemote(relayFilters, options);
  const events: readonly SignedEvent[] = await session.read(relayFilters, options);
  return events.filter((event) => !event.pending && (!event.delivery || event.delivery === "seen" || event.delivery === "accepted"));
}

/** A review root's thread: its model, the events it was read from, and the thread's first message (or null). */
export type ReviewThreadLink = Readonly<{ model: ChannelReview; related: readonly SignedEvent[]; anchor: SignedEvent | null }>;

// The coding-session association may point at a completely different conversation.
// Only a signed request/root pair, a scoped worker receipt, or an authorized standalone anchor opens the review thread.
export async function resolveReviewThread(session: ReviewReader, root: SignedEvent, servicePubkeys: Iterable<string> = SERVICE_KEYS): Promise<ReviewThreadLink> {
  const channel = tag(root, "h");
  if (!channel || !channelTag(root, channel)) throw new Error("This review has no unique channel.");
  const limit = 100;
  const related = await readConfirmedReviews(session, [
    { kinds: [9], "#e": [root.id], "#h": [channel], "#t": [REVIEW_THREAD, "review-open-result", "review-request"], limit },
    { kinds: [1], "#e": [root.id], "#t": ["review-request"], limit },
    ...reviewUpdateFilters([root.id], limit),
  ]);
  if (reachedLimit(related, limit, [(kind) => ![1, 9].includes(kind), isKind(1), isKind(9)])) throw new Error("Review thread links could not be verified from the available history.");
  const model = reviewModel(root, related);
  // The model's channel is the root's `h` tag, checked above.
  if (!inChannel(model)) throw new Error("This review has no unique channel.");
  const direct = markedId(root, "review-request");
  const issuers = new Set([model.author, model.owner, model.changeAuthor, ...servicePubkeys]);
  const receipts = related.filter((event) => issuers.has(event.pubkey) && event.kind === 9 && markedId(event, "review-root") === model.id && roles(event).includes("review-open-result"));
  const requestIds = [...new Set([direct, ...receipts.map((event) => markedId(event, "review-request"))].filter(truthy))];
  if (requestIds.length) {
    const requests = await readConfirmedReviews(session, [{ kinds: [9], ids: requestIds, "#h": [channel], limit: requestIds.length }]);
    const verified = requests.filter((event) => {
      if (!requestIds.includes(event.id) || !topLevelMessage(event, channel)) return false;
      const request = parseReviewOpen(event, channel);
      if (!request || request.repoAddress !== model.repoAddress || request.commit !== model.initialCommit) return false;
      return !reviewOpenSatisfied([request], [root, ...receipts], servicePubkeys).length;
    }).sort(byTime);
    if (verified.length) return { model, related, anchor: verified.find((event) => event.id === direct) ?? verified[0] };
    // A signed immutable link must never be silently replaced if the host cannot read its message.
    if (direct) throw new Error("The original review request is unavailable in its channel.");
  }
  const actors = threadAuthors(model);
  const verified = related.filter((event) => topLevelMessage(event, channel) && roles(event).includes(REVIEW_PROTOCOL) &&
    roles(event).includes(REVIEW_THREAD) && markedId(event, "review") === model.id &&
    tags(event, "a").length === 1 && tag(event, "a") === model.repoAddress &&
    tags(event, "c").length === 1 && tag(event, "c") === model.initialCommit && actors.has(event.pubkey.toLowerCase())).sort(byTime);
  return { model, related, anchor: verified[0] ?? null };
}

// Resolve a native thread without matching user prose or claiming every ordinary message.
export async function reviewsInThread(session: ReviewReader, channel: string, threadId: string, servicePubkeys: Iterable<string> = SERVICE_KEYS, knownAnchor: SignedEvent | null = null): Promise<ThreadReview[]> {
  const anchor = knownAnchor
    ? knownAnchor.id === threadId && topLevelMessage(knownAnchor, channel) ? knownAnchor : undefined
    : await readTopLevelMessage(session, channel, threadId);
  if (!anchor) return [];
  let ids: string[] = [];
  const reviewId = markedId(anchor, "review");
  if (roles(anchor).includes(REVIEW_THREAD) && reviewId) ids = [reviewId];
  else if (parseReviewOpen(anchor, channel)) {
    const candidates = await readConfirmedReviews(session, [
      { kinds: [1618], "#e": [threadId], limit: 50 },
      { kinds: [9], "#h": [channel], "#e": [threadId], "#t": ["review-open-result"], limit: 50 },
    ]);
    ids = [...new Set(candidates.map((e) => e.kind === 1618 && markedId(e, "review-request") === threadId ? e.id :
      markedId(e, "review-request") === threadId ? markedId(e, "review-root") : null).filter(truthy))];
  }
  if (!ids.length || ids.length > 50) return [];
  const roots = await readConfirmedReviews(session, [{ kinds: [1618], ids, limit: ids.length }]);
  const matches: ThreadReview[] = [];
  for (const root of roots.filter((event) => event.kind === 1618 && ids.includes(event.id) && channelTag(event, channel))) {
    const result = await resolveReviewThread(session, root, servicePubkeys);
    if (result.anchor?.id === threadId) matches.push({ ...result.model, related: result.related });
  }
  return matches;
}

export class ReviewUnavailable extends Error {}

// Resolve a known signed root without depending on the relay's channel index.
// Keep the selected channel as a boundary even if a relay returns extra records.
export async function readReviewById(session: ReviewReader, channel: string | null, id: string) {
  const value = id.trim();
  if (!HEX64.test(value)) throw new Error("Enter a 64-character review event ID.");
  const events = await readConfirmedReviews(session, [{ kinds: [1618], ids: [value], limit: 1 }]);
  const root = events.find((event) => event.id === value && event.kind === 1618);
  if (!root) throw new ReviewUnavailable("Review not found or not accessible.");
  const channels = root.tags.filter(([name]) => name === "h");
  if (channels.length !== 1 || channels[0][1] !== channel) {
    throw new ReviewUnavailable("This review does not belong to the selected channel.");
  }
  reviewModel(root, []);
  return root;
}

const UNAVAILABLE_CONVERSATION = "The review's coding conversation is unavailable in this channel. Open the review from that conversation before replying.";

// A NIP-34 root is global and cannot parent a channel reply. When the signed
// root names a coding conversation, verify that channel event before using it
// as the NIP-10 parent. Standalone reviews deliberately omit this parent.
export async function verifyReviewConversation(session: ReviewReader, review: Readonly<{ conversationId: string | null; channelId: string | null }>) {
  if (!review.conversationId) return;
  // A review without a channel has no conversation in one (its events are never sent: they need a channel).
  if (review.channelId === null) throw new Error(UNAVAILABLE_CONVERSATION);
  const events = await readConfirmedReviews(session, [{
    ids: [review.conversationId],
    kinds: [9, 40002, 40008],
    "#h": [review.channelId],
    limit: 1,
  }]);
  if (!events.some((event) => event.id === review.conversationId && publicConversationRoot(event, review.channelId))) {
    throw new Error(UNAVAILABLE_CONVERSATION);
  }
}
