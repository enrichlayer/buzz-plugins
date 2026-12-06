// The review model: a signed NIP-34 root, its head updates and the stock Buzz discussion around it, and the signed
// events the plugin queues to comment, decide and request reviewers or a merge.
import { COMMIT, HEX64, REVIEW_PROTOCOL, REVIEW_THREAD, REVIEW_UPDATE_KINDS, ROLES, isCommit, isHex64 } from "./constants";
import { cleanPath } from "./diff";
import { byTime, isStockReview, referencesReview, roles, tag, tags } from "./events";
import { truthy } from "./guards";
import { hostedCloneUrls } from "./provider";
import { SERVICE_KEYS } from "./service-keys";
import type {
  Anchor, DiffIdentity, EventInput, Review, ReviewBase, ReviewComment, ReviewDecisionKind, ReviewThread, ReviewVerdict,
  SignedEvent, ThreadAction,
} from "./types";
import * as VisualReview from "./visual-review";
import type { FrameDecision } from "./visual-review/types";

export function signedChangeAuthor(root: SignedEvent) {
  const author = tag(root, "author");
  return SERVICE_KEYS.includes(root.pubkey?.toLowerCase()) && isHex64(author) ? author.toLowerCase() : null;
}

export function ownerFromAddress(address: string | null | undefined) {
  const owner = String(address ?? "").split(":")[1] ?? "";
  return HEX64.test(owner) ? owner.toLowerCase() : null;
}

function anchorFrom(event: SignedEvent): Anchor | null {
  const path = cleanPath(tag(event, "file"));
  const side = tag(event, "side");
  const line = Number(tag(event, "line"));
  if (!path || (side !== "old" && side !== "new") || !Number.isSafeInteger(line) || line < 1) {
    // A visual review frame anchor when no line anchor is present.
    const frame = VisualReview.frameAnchorFromEvent(event);
    return frame ? { frame } : null;
  }
  return { path, side, line };
}

export function sameAnchor(a: Anchor | null | undefined, b: Anchor | null | undefined) {
  if (a?.frame || b?.frame) return VisualReview.sameFrame(a?.frame, b?.frame);
  return a?.path === b?.path && a?.side === b?.side && a?.line === b?.line;
}

function parseComment(event: SignedEvent): ReviewComment {
  const labels = roles(event);
  const semantic = ROLES.filter((role) => labels.includes(role));
  const role = semantic.length === 1 ? semantic[0] : null;
  const decision =
    role === "approval" ? "approval" : role === "changes-requested" ? "changes-requested" : null;
  const action =
    role === "review-thread-resolve" ? "resolve" : role === "review-thread-reopen" ? "reopen" : null;
  return {
    id: event.id,
    event,
    author: event.pubkey,
    createdAt: event.created_at,
    content: event.content,
    commit: tag(event, "c"),
    repoAddress: tag(event, "a"),
    anchor: decision === "approval" || role === "review-request" ? null : anchorFrom(event),
    frameDecision: role ? null : VisualReview.FRAME_DECISIONS.find((value) => value === tag(event, "frame-decision")) ?? null,
    replyTo: isStockReview(event)
      ? tag(event, "review-reply")
      : event.tags.find((value) => value[0] === "e" && value[3] === "reply")?.[1] ?? null,
    action,
    decision,
    isReviewRequest: role === "review-request",
    reviewers: role === "review-request" ? tags(event, "p").map((value) => value[1].toLowerCase()) : [],
  };
}

/** A review with its channel: every review opened from a channel has one. */
export const inChannel = <R extends Readonly<{ channelId: string | null }>>(review: R): review is R & Readonly<{ channelId: string }> =>
  Boolean(review.channelId);

/** The people who may resolve or reopen a discussion. */
type ThreadActors = Readonly<{ owner: string | null; author: string }>;

export function canResolveThread(viewer: string | null | undefined, review: ThreadActors, root: Readonly<{ author: string }>) {
  return Boolean(
    viewer && [review.owner, review.author, root.author].some(
      (actor) => actor?.toLowerCase() === viewer.toLowerCase(),
    ),
  );
}

export function allowedActors(review: ThreadActors) {
  return new Set([review.author.toLowerCase(), review.owner].filter(truthy));
}

/** Whether the viewer is one of these actors (lowercase keys, as the sets above hold them); no viewer never is. */
export const isActor = (actors: ReadonlySet<string>, viewer: string | null | undefined) =>
  viewer !== null && viewer !== undefined && actors.has(viewer.toLowerCase());

/** The review's fields that decide who gives a verdict. */
type VerdictActors = ThreadActors & Readonly<{ reviewers: readonly string[]; changeAuthor: string | null }>;

export function reviewActors(review: VerdictActors) {
  const actors = new Set(review.reviewers);
  for (const actor of allowedActors(review)) {
    if (actor !== review.author.toLowerCase()) actors.add(actor);
  }
  // The person who wrote the change never gives its verdict, even as the owner.
  if (review.changeAuthor) actors.delete(review.changeAuthor);
  return actors;
}

export function reviewModel(root: SignedEvent | null | undefined, related: readonly SignedEvent[] = [], evidence: DiffIdentity | null = null): Review {
  if (root?.kind !== 1618 || !HEX64.test(root.id) || !HEX64.test(root.pubkey)) {
    throw new Error("This is not a valid Buzz review root.");
  }
  const repoAddress = tag(root, "a");
  const owner = ownerFromAddress(repoAddress);
  // An owner is read from the address, so an address is present whenever an owner is.
  if (!owner || repoAddress === null) throw new Error("The review has no valid repository owner.");
  const fields = {
    id: root.id.toLowerCase(),
    author: root.pubkey,
    // Roots a worker signs name the change's author in an `author` tag.
    // Only a shipped service key is believed, as at a gate: anyone else could
    // name the owner here and silence them.
    changeAuthor: signedChangeAuthor(root),
    owner,
    repoAddress,
    title: tag(root, "subject") || root.content.split("\n")[0] || "Untitled review",
    content: root.content,
    initialCommit: tag(root, "c"),
    commit: tag(root, "c"),
    mergeBase: tag(root, "merge-base"),
    branchName: tag(root, "branch-name"),
    // Anyone can sign a review root, and its diff loads on open: a root may name a host, never a path on this computer.
    cloneUrls: hostedCloneUrls(tags(root, "clone").map((value) => value[1])).filter((url) => url.startsWith("https://")),
    channelId: tag(root, "h"),
    conversationId: tags(root, "e").find((value) => value[3] === "buzz-session" && HEX64.test(value[1]))?.[1]?.toLowerCase() ?? null,
    reviewers: tags(root, "p").map((value) => value[1].toLowerCase()),
    root,
  };
  if (!isCommit(fields.commit)) throw new Error("The review has no valid head commit.");
  if (fields.mergeBase && !COMMIT.test(fields.mergeBase)) throw new Error("The merge base is invalid.");
  // initialCommit is the same tag as commit, checked above.
  const base: ReviewBase = { ...fields, initialCommit: fields.commit, commit: fields.commit };

  const allowed = allowedActors(base);
  const update = related
    .filter((event) =>
      REVIEW_UPDATE_KINDS.includes(event.kind) &&
      allowed.has(event.pubkey.toLowerCase()) &&
      (tag(event, "E") === base.id || tag(event, "e") === base.id)
    )
    .sort(byTime)
    .at(-1);
  const updatedCommit = tag(update, "c");
  const updatedMergeBase = tag(update, "merge-base");
  const updatedBranchName = tag(update, "branch-name");
  if (update && isCommit(updatedCommit)) base.commit = updatedCommit;
  if (update && isCommit(updatedMergeBase)) base.mergeBase = updatedMergeBase;
  if (update && updatedBranchName) base.branchName = updatedBranchName;
  const comments = related
    .filter((event) => {
      if ([VisualReview.VISUAL_FEEDBACK, REVIEW_THREAD, "review-bundle", "bundle-approval", "bundle-changes-requested", VisualReview.VISUAL_REVIEW_LABEL].some((role) => roles(event).includes(role))) return false;
      if (event.kind === 1) {
        return referencesReview(event, base.id) &&
          (!event.tags.some((value) => value[0] === "e" && value[3] === "reply") ||
            event.tags.some((value) => value[0] === "e" && value[3] === "root" && value[1] === base.id));
      }
      const channels = tags(event, "h");
      return isStockReview(event) && referencesReview(event, base.id) &&
        channels.length === 1 && channels[0][1] === base.channelId;
    })
    .sort(byTime)
    .map(parseComment);
  for (const comment of comments) {
    if (comment.isReviewRequest && allowed.has(comment.author.toLowerCase())) {
      base.reviewers.push(...comment.reviewers);
    }
  }
  base.reviewers = [...new Set(base.reviewers)].filter((key) => key !== base.author.toLowerCase() && key !== base.changeAuthor);
  const trusted = reviewActors(base);
  const latest = new Map<string, ReviewVerdict>();
  for (const comment of comments) {
    if (!comment.decision || !trusted.has(comment.author.toLowerCase())) continue;
    const commit = comment.commit ?? base.initialCommit;
    const carried = commit !== base.commit && Boolean(
      evidence?.diffHash && tag(comment.event, "diff-epoch") === evidence.diffHash && !evidence.opaqueBinary,
    );
    if (commit !== base.commit && !carried) continue;
    const previous = latest.get(comment.author.toLowerCase());
    if (!previous || comment.createdAt > previous.createdAt ||
      (comment.createdAt === previous.createdAt && comment.id > previous.id)) {
      latest.set(comment.author.toLowerCase(), { ...comment, commit, carried });
    }
  }
  const decisions = [...latest.values()];
  const roots = comments.filter(
    (comment) => !comment.replyTo && !comment.action && !comment.isReviewRequest && comment.decision !== "approval",
  );
  const threads = new Map(roots.map((comment): [string, ReviewThread] => [comment.id, {
    root: comment,
    replies: [],
    resolved: false,
    stateEvent: null,
  }]));
  for (const comment of comments) {
    const thread = comment.replyTo ? threads.get(comment.replyTo) : null;
    if (!thread || comment.repoAddress !== base.repoAddress ||
      comment.commit !== thread.root.commit || !sameAnchor(comment.anchor, thread.root.anchor)) continue;
    if (comment.action) {
      if (!canResolveThread(comment.author, base, thread.root)) continue;
      if (!thread.stateEvent || comment.createdAt > thread.stateEvent.createdAt ||
        (comment.createdAt === thread.stateEvent.createdAt && comment.id > thread.stateEvent.id)) {
        thread.stateEvent = comment;
        thread.resolved = comment.action === "resolve";
      }
    } else if (!comment.isReviewRequest && !comment.decision) {
      thread.replies.push(comment);
    }
  }
  return {
    ...base,
    comments,
    threads: [...threads.values()],
    approvals: decisions.filter((comment) => comment.decision === "approval"),
    changeRequests: decisions.filter((comment) => comment.decision === "changes-requested"),
    // Frame decisions are evidence beside the verdict, never a second ledger.
    frameDecisions: VisualReview.frameDecisions(comments, {
      actors: trusted, commit: base.commit, initialCommit: base.initialCommit, diffIdentity: evidence,
    }),
  };
}

/** What a review event says: a comment, reply, verdict, discussion state change or frame decision. */
export type ReviewEventOptions = Readonly<{
  thread?: ReviewThread | null;
  content?: string | null;
  action?: ThreadAction | null;
  decision?: ReviewDecisionKind | null;
  anchor?: Anchor | null;
  frameDecision?: FrameDecision | null;
  diffIdentity?: DiffIdentity | null;
}>;

export function reviewEventInput(review: ReviewBase, viewer: string | null | undefined, { thread, content, action, decision, anchor, frameDecision, diffIdentity = null }: ReviewEventOptions): EventInput {
  if (frameDecision && (!VisualReview.FRAME_DECISIONS.includes(frameDecision) || thread || action || decision || !anchor?.frame)) {
    throw new Error("A frame decision starts its own discussion on one frame.");
  }
  if (frameDecision && !isActor(reviewActors(review), viewer)) {
    throw new Error("Only a requested reviewer or repository owner can accept or reject a frame.");
  }
  // A frame decision has a frame: the check above throws otherwise.
  const body = action
    ? action === "resolve" ? "Resolved this discussion." : "Reopened this discussion."
    : frameDecision && anchor?.frame ? VisualReview.frameDecisionContent(anchor.frame, frameDecision, content)
    : String(content ?? "").trim();
  if (!body) throw new Error("Comment cannot be empty.");
  if (body.length > 60_000) throw new Error("Comment is too long.");
  if (action && !["resolve", "reopen"].includes(action)) throw new Error("Unknown discussion action.");
  if (decision && !["approval", "changes-requested"].includes(decision)) {
    throw new Error("Unknown review decision.");
  }
  if (decision && !isActor(reviewActors(review), viewer)) {
    throw new Error("Only a requested reviewer or repository owner can submit a verdict.");
  }
  if (diffIdentity && !/^(?:[0-9a-f]{64}|empty)$/.test(diffIdentity.diffHash ?? "")) {
    throw new Error("The current diff identity is invalid.");
  }
  if (decision === "approval" && diffIdentity?.opaqueBinary) {
    throw new Error("Review the opaque binary change at the current head before approving.");
  }
  if (action && (!thread || !canResolveThread(viewer, review, thread.root))) {
    throw new Error("Only the discussion starter, review author or repository owner can change resolution.");
  }
  if (!review.channelId) throw new Error("This review has no channel for stock Buzz discussion messages.");
  const target = thread?.root;
  const commit = target?.commit ?? review.commit;
  const line = target?.anchor ?? anchor ?? null;
  const recipients = [...new Set([review.owner, review.author, target?.author].filter(truthy))];
  const conversation = review.conversationId;
  if (conversation && !HEX64.test(conversation)) throw new Error("The review's channel conversation is invalid.");
  // NIP-10 parents must be channel events. A global kind-1618 root or legacy
  // kind-1 note cannot parent a kind-9 reply on the Buzz relay.
  const channelParent = conversation ?? (target?.event?.kind === 9 ? target.id : null);
  return {
    kind: 9,
    content: body,
    tags: [
      ["h", review.channelId],
      ["e", review.id, "", "review"],
      // The root is the conversation, else the parent message: channelParent is exactly that whenever it is set.
      ...(channelParent ? [
        ["e", channelParent, "", "root"],
        ["e", channelParent, "", "reply"],
      ] : []),
      ...(target ? [["review-reply", target.id]] : []),
      ["a", review.repoAddress],
      ...recipients.map((pubkey) => ["p", pubkey]),
      ...(commit ? [["c", commit]] : []),
      ...((decision || frameDecision) && diffIdentity ? [["diff-epoch", diffIdentity.diffHash]] : []),
      ["t", REVIEW_PROTOCOL],
      ...(decision ? [["t", decision]] : []),
      ...(action ? [["t", `review-thread-${action}`]] : []),
      ...(frameDecision ? [["frame-decision", frameDecision]] : []),
      ...(line?.frame ? VisualReview.frameAnchorTags(line.frame) : line ? [
        ["t", "inline-comment"],
        ["file", line.path],
        ["side", line.side],
        ["line", String(line.line)],
      ] : []),
    ],
  };
}

export function reviewRequestInput(review: ReviewBase, viewer: string | null | undefined, reviewers: string[] | string): EventInput {
  if (!isActor(allowedActors(review), viewer)) {
    throw new Error("Only the review author or repository owner can request reviewers.");
  }
  const requested = [...new Set((Array.isArray(reviewers) ? reviewers : [reviewers])
    .map((value) => String(value).trim().toLowerCase()))];
  if (!requested.length || requested.length > 16 || requested.some((value) => !HEX64.test(value))) {
    throw new Error("Enter 1–16 exact reviewer public keys.");
  }
  if (requested.includes(review.author.toLowerCase())) throw new Error("The review author cannot review their own change.");
  if (!review.channelId) throw new Error("This review has no channel for stock Buzz review requests.");
  return {
    kind: 9,
    content: `Requested review from ${requested.map((key) => key.slice(0, 8)).join(", ")}.`,
    tags: [
      ["h", review.channelId], ["e", review.id, "", "review"],
      ...(review.conversationId ? [["e", review.conversationId, "", "root"], ["e", review.conversationId, "", "reply"]] : []),
      ["a", review.repoAddress], ["c", review.commit],
      ...requested.map((pubkey) => ["p", pubkey]),
      ["t", REVIEW_PROTOCOL], ["t", "review-request"],
    ],
  };
}

// A stock plugin cannot sign the NIP-34 kind-1618 root that defines a review,
// so it queues one instead: a signed kind-9 request that the canonical
// CLI/worker turns into the root. One root kind, one ledger, no plugin-side
// review identity.

export function mergeRequestInput(review: ReviewBase, viewer: string | null | undefined): EventInput {
  if (!HEX64.test(viewer ?? "")) throw new Error("A connected Buzz identity is required.");
  if (!review.channelId || !COMMIT.test(review.commit ?? "")) throw new Error("The review has no valid channel or head commit.");
  const tags = [["h", review.channelId], ["e", review.id, "", "review"]];
  if (review.conversationId) {
    if (!HEX64.test(review.conversationId)) throw new Error("The review's coding conversation is invalid.");
    tags.push(["e", review.conversationId, "", "root"], ["e", review.conversationId, "", "reply"]);
  }
  tags.push(["a", review.repoAddress], ["c", review.commit],
    ...[...new Set([review.owner, review.author].filter(truthy))].map((pubkey) => ["p", pubkey]),
    ["t", REVIEW_PROTOCOL], ["t", "merge-requested"]);
  return { kind: 9, content: `Merge requested for ${review.title} at ${review.commit}.`, tags };
}
