/** Delivery state of one repository on Cloudflare Artifacts (DEV-18833, DEV-18834). Read only. Times are ISO 8601 UTC. */

/** Whether a source could be read, and when what it says was last true. `unavailable` never means "healthy" or "empty". */
export type SourceState = { status: "ok" | "unavailable"; observedAt: string | null; note?: string };
export type SourceName = "ledger" | "queueControl" | "lander" | "deploys";

/** review: waiting for a verdict. changes: the reviewer asked for changes. approved: approved, not in a batch.
 * batched: in a batch now. landed: on main. working: no review requested yet. */
export type ChangeState = "working" | "review" | "changes" | "approved" | "batched" | "landed";

export type ChangeRow = {
  changeId: string; issueId: string; state: ChangeState; headSha: string;
  /** Linear title when known; null means unknown, never an empty string. */
  title: string | null;
  reviewer: string | null; approvedAt: string | null; batchId: string | null;
  mergeSha: string | null; mergedAt: string | null;
  createdAt: string | null; updatedAt: string;
  /** Times it was returned from a batch, and the latest return. */
  returns: number; lastReturn: { at: string; reason: string; batchId: string | null } | null;
  /** The change page on Control Panel. */
  url: string | null;
};

export type JourneyEvent = {
  sequence: number; at: string;
  kind: "created" | "amended" | "restacked" | "review-requested" | "reviewed" | "batched" | "ejected" | "merged";
  actor: string; headSha: string | null; verdict: string | null; reviewer: string | null;
  batchId: string | null; mergeSha: string | null; reason: string | null; url: string | null;
};

/** The deploy-trigger ledger row for a head of main. Heads inside a newer deployed head are `superseded`. */
export type Deploy = {
  commit: string; state: "pending" | "claimed" | "done" | "failed" | "superseded";
  observedAt: string; startedAt: string | null; finishedAt: string | null; detail: string | null;
};
export type Commit = { sha: string; landedAt: string; batchId: string | null; changes: ChangeRow[]; deploy: Deploy | null };

export type Batch = { batchId: string; baseSha: string | null; headSha: string | null; startedAt: string; changes: ChangeRow[] };
export type Lander = {
  id: string; state: "running" | "idle" | "failed";
  /** The queue's own typed phase, for example "check-started". */
  phase: string | null; startedAt: string | null; heartbeatAt: string | null; landedThisTurn: number | null;
  /** The last finished turn's detail: why it refused or failed. */
  detail: string | null;
};
export type Queue = {
  paused: boolean | null; pauseReason: string | null; pausedBy: string | null; controlUpdatedAt: string | null;
  lock: { batchId: string | null; issueIds: string[]; phase: string; acquiredAt: string; phaseAt: string } | null;
  landers: Lander[]; batches: Batch[];
  /** Approved and not in a batch, most recently approved first, at most 50; `waitingTotal` counts all of them. */
  waiting: ChangeRow[]; waitingTotal: number;
};

type Base = { version: 1; repo: string; generatedAt: string; sources: Record<SourceName, SourceState>;
  /** Opaque position. Send it back as `cursor`; the summary answers 304 with no body when nothing moved. */
  cursor: string };

/** GET /api/factory/delivery?repo=&cursor= */
export type DeliverySummary = Base & { queue: Queue; commits: Commit[]; deploys: Deploy[]; counts: Record<ChangeState, number> };
/** GET /api/factory/delivery/changes?repo=&state=&q=&before=   (50 a page; q matches an issue id, a change id or a sha prefix) */
export type ChangeList = { version: 1; repo: string; changes: ChangeRow[]; nextBefore: string | null };
/** GET /api/factory/delivery/changes/<changeId>?repo= */
export type ChangeDetail = { version: 1; repo: string; change: ChangeRow; events: JourneyEvent[]; siblings: ChangeRow[]; deploy: Deploy | null };
