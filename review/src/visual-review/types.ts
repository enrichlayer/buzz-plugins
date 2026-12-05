// Types of the visual review record (visual-review.json), its signed Buzz messages and the feedback on it.

/** A nostr event as the relay and Buzz deliver it; only the fields visual review reads. */
export type SignedEvent = Readonly<{
  id: string;
  pubkey: string;
  kind: number;
  created_at: number;
  content: string;
  tags: readonly (readonly string[])[];
  /** Buzz's local outbox state, present on events the viewer is still sending. */
  pending?: boolean;
  delivery?: string;
  audience?: string;
}>;

/** The review a visual record belongs to: the fields of the review model visual review reads. */
export type VisualReviewTarget = Readonly<{
  id: string;
  channelId: string | null;
  repoAddress: string | null;
  commit: string;
  author?: string;
  changeAuthor?: string | null;
  owner?: string | null;
}>;

/** One captured frame: a route at a viewport, identified by its image digest. */
export type Frame = Readonly<{ route: string; viewport: string; sha256: string }>;
export type FrameFile = Readonly<{ file: string; sha256: string; width: number | null; height: number | null }>;
export type Region = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Severity = "blocker" | "nit" | "question";
export type Verdict = "APPROVE" | "NEEDS_WORK" | "BLOCKER";
export type DeltaClass = "exact-match" | "noise-candidate" | "changed" | "unknown";

export type ShotFinding = Readonly<{
  description: string;
  dimension: string | null;
  severity: Severity;
  region?: Region;
}>;

export type BaselineReplanned = Readonly<{
  label?: string;
  verdict?: string;
  reason?: string;
  shotId?: string;
  decision: Readonly<{ decision?: string; mode?: string; reason?: string }> | null;
}>;

export type Shot = Readonly<{
  route: string;
  viewport: string;
  before: FrameFile | null;
  after: FrameFile;
  shotId?: string;
  frame: Frame;
  deltaClass: DeltaClass;
  deltaRatio: number | null;
  reviewVerdict: Verdict | null;
  reasons: string[];
  findings: ShotFinding[];
  baselineReplanned: BaselineReplanned | null;
  baselineDecision: Readonly<{ label?: string; decision?: string; reason?: string }> | null;
}>;

export type SupportingPin = Readonly<{
  shotId?: string;
  route?: string;
  kind?: string;
  comment: string;
  region?: Readonly<{ x: number; y: number }>;
}>;

export type SupportingResponse = Readonly<{
  shotId?: string;
  disposition?: string;
  findingIndex?: number;
  note: string | null;
  question: string | null;
}>;

export type Supporting = Readonly<{
  composites: Readonly<{ title: string; image: FrameFile }>[];
  motion: Readonly<{ title: string; video: FrameFile; poster?: FrameFile; durationMs?: number }>[];
  qa: Readonly<{
    status?: string;
    actions: (Readonly<{ workflow?: string; viewport?: string; routePath?: string; state?: string; kind?: string; status?: string; error?: string }> | null)[];
  }>;
  improveRun: Readonly<{
    rounds: Readonly<{
      agent?: string;
      overallVerdict?: string;
      round?: number;
      shotCount?: number;
      actionableFindingCount?: number;
      waivedFindingCount?: number;
      qaActionCount?: number;
    }>[];
    diffScopeNotes: string[];
  }>;
  existingFeedback: Readonly<{
    verdict?: string;
    summary?: string;
    pinCount?: number;
    findingResponseCount?: number;
    pins: SupportingPin[];
    findingResponses: SupportingResponse[];
  }> | null;
}>;

export type MechanicsRow = Readonly<{ frame: string; code: string; count: number }>;

export type VisualReviewDocument = Readonly<{
  change: Readonly<{
    commit: string;
    diffIdentity: string | null;
    issue: string | null;
    mr: number | null;
    jjChange: string | null;
  }>;
  verdict: Verdict | null;
  summary: string;
  rejection: Readonly<{ cause: "source" | "tooling"; line: string }> | null;
  blockedStages: string[];
  shots: Shot[];
  skippedShots: number;
  supporting?: Supporting | null;
  mechanics: MechanicsRow[];
}>;

export type ParsedDocument = Readonly<{ ok: true; document: VisualReviewDocument }> | Readonly<{ ok: false; reason: string }>;

export type Attachment = Readonly<{
  url: string;
  name: string;
  mime: string | null;
  sha256: string | null;
  declaredSha256: string | null;
}>;

export type ResolvedMedia =
  | Readonly<{ status: "absent" }>
  | Readonly<{ status: "unavailable"; reason: string }>
  | Readonly<{ status: "available"; url: string }>;

export type VisualReviewMessage = Readonly<{
  id: string;
  event: SignedEvent;
  signer: string;
  createdAt: number;
  commit: string;
  attachments: Attachment[];
  document: Attachment | null;
}>;

export type VisualReviewSelection = Readonly<{ message: VisualReviewMessage; atHead: boolean }>;

/** A diff's canonical identity: stable patch-id with changed content, and whether it hides a binary change. */
export type DiffIdentity = Readonly<{
  diffHash: string;
  hunks: readonly Readonly<{ path: string; hunkEpoch: string }>[];
  opaqueBinary: boolean;
}>;

export type Freshness = "current" | "carried" | "stale";

/** The visual review record as loaded by useVisualReviewDocument. */
export type LoadedDocument =
  | Readonly<{ url: string; run?: string; status: "loading" }>
  | Readonly<{ url: string; run?: string; status: "ready"; value: string }>
  | Readonly<{ url: string; run?: string; status: "error"; reason: string }>;

export type ResolvedShot = Shot & Readonly<{ beforeMedia: ResolvedMedia; afterMedia: ResolvedMedia }>;

type StateBase = Readonly<{ message: VisualReviewMessage; commit: string }>;
export type VisualReviewState =
  | Readonly<{ status: "none" }>
  | (StateBase & Readonly<{ status: "unreadable"; reason: string }>)
  | (StateBase & Readonly<{ status: "loading" }>)
  | (StateBase & Readonly<{
    status: "ready";
    freshness: Freshness | null;
    document: VisualReviewDocument;
    shots: ResolvedShot[];
  }>);
export type ReadyVisualReviewState = Extract<VisualReviewState, { status: "ready" }>;

export type FrameDecision = "accept" | "reject";

/** A review comment as visual review reads it to collect frame decisions. */
export type FrameComment = Readonly<{
  id: string;
  event: SignedEvent;
  author: string;
  createdAt: number;
  commit: string | null;
  anchor: Readonly<{ frame?: Frame }> | null;
  frameDecision: FrameDecision | null;
  replyTo: string | null;
  action: string | null;
}>;

export type FrameDecisionEntry<C extends FrameComment = FrameComment> = C & Readonly<{ carried: boolean }>;
export type FrameDecisionMap<C extends FrameComment = FrameComment> = Map<string, Map<string, FrameDecisionEntry<C>>>;

export type FrameState = "accepted" | "rejected" | "pending";
export type FrameStatus = Readonly<{ state: FrameState; accepted: number; rejected: number; mine: FrameDecision | null }>;
export type FrameRollup = Readonly<{
  frames: number;
  accepted: number;
  rejected: number;
  pending: number;
  mine: Readonly<{ accepted: number; rejected: number }>;
  byFrame: Map<string, FrameStatus>;
}>;

export type Disposition = "agree" | "dismiss" | "override" | "elaborate";
export type PinKind = "fix" | "question" | "praise";
export type FeedbackVerdict = "comment" | "approve" | "request-changes";
export type FeedbackAction = "draft" | "submit";

export type FeedbackPin = Readonly<{
  shotId?: string;
  frame: Frame;
  id: string;
  kind: PinKind;
  comment: string;
  region: Readonly<{ x: number; y: number }>;
}>;

export type FindingResponse = Readonly<{
  shotId?: string;
  frame: Frame;
  findingIndex: number;
  disposition: Disposition;
  note?: string;
}>;

export type VisualFeedback = Readonly<{
  version: 1;
  kind: "enrichlayer.visual-feedback";
  verdict: FeedbackVerdict;
  summary: string;
  pins: FeedbackPin[];
  findingResponses: FindingResponse[];
}>;

export type FeedbackContext = Readonly<{
  /** Feedback is saved only on a review with a channel and repository (its tags name both). */
  review: VisualReviewTarget & Readonly<{ channelId: string; repoAddress: string }>;
  run: Readonly<{ id: string; commit: string }>;
  document: VisualReviewDocument;
  actors: ReadonlySet<string>;
  threadId?: string | null;
}>;

export type FeedbackSubmission = Readonly<{
  id: string;
  signer: string;
  createdAt: number;
  action: FeedbackAction;
  feedback: VisualFeedback;
}>;

/** An unsigned event for Buzz's outbox. */
export type EventInput = { kind: number; content: string; tags: string[][] };

/** A frame's unsent Ask or Reject text, kept while the tab remounts. */
export type FrameDraftMode = "ask" | "reject";
export type FrameDraft = Readonly<{ mode: FrameDraftMode | null; ask?: string; reject?: string }>;
/** The open review's unsent drafts: each frame's by its frame key, the feedback by `visual-feedback/<run id>`. */
export type VisualDrafts = Map<string, FrameDraft | VisualFeedback>;
