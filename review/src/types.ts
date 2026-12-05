// The review's own types: the review model built from signed events, the diff it shows and the relay session it reads.
import type { RelaySnapshot } from "@buzz/author";
import type { DiffIdentity, Frame, FrameDecision, FrameDecisionMap, SignedEvent } from "./visual-review/types";

export type { DiffIdentity, SignedEvent };

/** Buzz's relay session (the SDK names it only through RelaySnapshot). */
export type RelaySession = RelaySnapshot["session"];
/** One relay filter, as Buzz's session reads it. */
export type ReadFilter = Parameters<RelaySession["readRemote"]>[0][number];
/** What reads confirmed events: readRemote, or read where a host predates it (readConfirmedReviews). */
export type ReviewReader = Partial<Pick<RelaySession, "readRemote">> & Pick<RelaySession, "read">;
/** A reader that also knows the connected identity. */
export type ViewerReader = ReviewReader & Pick<RelaySession, "viewer">;

/** A channel event as Buzz delivers it: its local rows may say they are replies (threadRootId, replyParentId). */
export type ChannelEvent = SignedEvent & Readonly<{ threadRootId?: string; replyParentId?: string }>;

/** An unsigned event for Buzz's outbox. */
export type EventInput = { kind: number; content: string; tags: string[][] };

/** A comment's place in a diff: one line on one side, or one visual review frame. */
export type LineAnchor = Readonly<{ path: string; side: "old" | "new"; line: number; frame?: undefined }>;
export type FrameAnchor = Readonly<{ frame: Frame; path?: undefined; side?: undefined; line?: undefined }>;
export type Anchor = LineAnchor | FrameAnchor;

export type ReviewDecisionKind = "approval" | "changes-requested";
export type ThreadAction = "resolve" | "reopen";

/** A signed review comment, request, verdict or discussion state change (parseComment). */
export type ReviewComment = Readonly<{
  id: string;
  event: SignedEvent;
  author: string;
  createdAt: number;
  content: string;
  commit: string | null;
  repoAddress: string | null;
  anchor: Anchor | null;
  frameDecision: FrameDecision | null;
  replyTo: string | null;
  action: ThreadAction | null;
  decision: ReviewDecisionKind | null;
  isReviewRequest: boolean;
  reviewers: string[];
}>;

/** A reviewer's latest verdict: at the head, or carried from an earlier head with the same diff. */
export type ReviewVerdict = ReviewComment & Readonly<{ commit: string; carried: boolean }>;

export type ReviewThread = {
  root: ReviewComment;
  replies: ReviewComment[];
  resolved: boolean;
  stateEvent: ReviewComment | null;
};

/** The fields reviewModel reads from the root before it reads the discussion. */
export type ReviewBase = {
  id: string;
  author: string;
  changeAuthor: string | null;
  owner: string;
  repoAddress: string;
  title: string;
  content: string;
  initialCommit: string;
  commit: string;
  mergeBase: string | null;
  branchName: string | null;
  cloneUrls: string[];
  channelId: string | null;
  conversationId: string | null;
  reviewers: string[];
  root: SignedEvent;
};

/** A review: its root, latest head, discussion, verdicts and frame decisions (reviewModel). */
export type Review = ReviewBase & {
  comments: ReviewComment[];
  threads: ReviewThread[];
  approvals: ReviewVerdict[];
  changeRequests: ReviewVerdict[];
  frameDecisions: FrameDecisionMap<ReviewComment>;
};

/** A review in a channel: every review read from a channel has its `h` tag. */
export type ChannelReview = Review & { channelId: string };

/** A review as the workspace shows it: with the connected identity. */
export type ViewedReview = Review & { viewer?: string | undefined };

/** A review found in a thread (reviewsInThread), with the events it was read from. */
export type ThreadReview = ChannelReview & { related: readonly SignedEvent[]; hasVisual?: boolean };

/** One row of a parsed diff (parseDiff). */
export type DiffLine =
  | Readonly<{ type: "hunk"; text: string; oldLine?: undefined; newLine?: undefined }>
  | Readonly<{ type: "context"; oldLine: number; newLine: number; text: string }>
  | Readonly<{ type: "old"; oldLine: number; newLine?: undefined; text: string }>
  | Readonly<{ type: "new"; oldLine?: undefined; newLine: number; text: string }>;

/** One file of a parsed diff: its path, the path on each side (null for an added or deleted file) and its rows. */
export type DiffFile = {
  path: string;
  rows: DiffLine[];
  oldPath?: string | null;
  newPath?: string | null;
};

/** A row of the side-by-side view: the base line on the left, the head line on the right. */
export type DiffPair = Readonly<{ left: DiffLine | null; right: DiffLine | null }>;

/** A JJ review bundle (parseBundle): two or more reviews of one repository decided together. */
export type ReviewBundle = Readonly<{
  id: string;
  author: string;
  repository: string;
  title: string;
  memberIds: string[];
  event: SignedEvent;
}>;

export type BundleDecisionKind = "bundle-approval" | "bundle-changes-requested";

/** Each member review's diff identity, by review id. */
export type DiffIdentities = Readonly<Record<string, DiffIdentity>>;
