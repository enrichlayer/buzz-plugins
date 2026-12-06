// What the Operator page hands its views: the operation in progress, where its feedback goes, how fresh the view is.
import type { ReactNode } from "react";
import type { ActionPayload, SidecarFrame } from "./controller";
import type { CreateElement } from "./elements";
import type { Observation } from "./types";
import type { UsageAccount } from "./usage";
import type { OperatorViews } from "./views";

/** An operation the page runs for a view (a sidecar action, an el-deck command, a claim, a sign-in): what it is, its
 * progress lines, and how it ended. */
export type Operation = {
  kind: string;
  id: string;
  label: string;
  topic: string;
  busy: boolean;
  lines: string[];
  message: string;
  error: boolean;
  command: string;
};
/** The operation panel, placed in a view beside the controls of the actions it ran (patterns may end in *). */
export type Feedback = (...actions: string[]) => ReactNode;
/** How fresh a view's data is: current, stale, refreshing, unavailable, choose (a project first)... */
export type ViewState = string;
/** Runs an el-deck command for a view: its operation id and label, the arguments, stdin and the declared process. */
export type RunCli = (id: string, label: string, args: string[], input?: string, processId?: string) => Promise<string | null>;
/** Opens a view of the Operator page: its id, the click that asked (for focus), whether the setup tour asked, a Setup
 * health finding to filter to, and the work item it was opened for. */
export type ChooseTopic = (id: string, event?: { detail: number } | null, fromTour?: boolean, finding?: string, workId?: string | null) => void;

/** A review decision from enrichlayer.review's decision feed. */
export type ReviewItem = {
  channelId: string;
  reviewId: string;
  title?: string;
  head: string;
  requested?: boolean;
  canDecide?: boolean;
  hasVisual?: boolean;
  issue?: string;
  repo?: string;
  observedAt?: string | number;
  threadId?: string;
  threadChannelId?: string;
};
/** A permission request from enrichlayer.coding's decision feed. */
export type PermissionItem = { channelId: string; threadId?: string; messageId: string; title?: string; observedAt?: string | number };
/** What a decision feed reports: whether it is loading, failed or limited to loaded history, and its items. */
export type FeedSnapshot<Item> = { status?: string; limited?: boolean; items?: Item[] };
/** A decision feed's props (the review and coding plugins' decision-feed panels): whose decisions, and where they go. */
export type DecisionFeedProps<Item> = { scope: string | undefined; audience?: string; refresh: number; onSnapshot: (snapshot: FeedSnapshot<Item>) => void };
/** A review the person opened from the Work view. */
export type RecentReview = { channelId: string; reviewId: string; title?: string; openedAt: number };
/** A row of the Work view's lists: a decision of the queue, or a review opened before. */
export type WorkRow = {
  channelId: string;
  reviewId: string;
  title?: string;
  openedAt?: number;
  head?: string;
  requested?: boolean;
  canDecide?: boolean;
  issue?: string;
  repo?: string;
  observedAt?: string | number;
};
/** Where the Work view left off in one relay session: its scope, the filter and selection, the reviews opened, and what
 * to focus and scroll back to. */
export type WorkSaved = {
  scope: string;
  generation: number;
  filter: string;
  selected: string | null;
  recent: RecentReview[];
  focus: string | null;
  scroll: number;
  teamFocus?: string | null;
};
/** A row of the Work view's team blockers: a paused workflow run or a blocked dispatch task. */
export type TeamBlockerRow = {
  status?: string;
  workflowId?: string;
  issue?: string;
  title?: string;
  stepName?: string;
  blockedReason?: string;
  who?: unknown;
};

/** A view's read as the page tracks it: for which topic and project, whether it is loading, ready or failed, its data and
 * the warning or message with it, and when it was checked. */
export type ViewObservation = {
  status: string;
  topic?: string;
  project?: string | null;
  data?: Observation | null;
  warning?: string | null;
  message?: string | null;
  runtimeProblem?: string;
  checkedAt?: number;
};

/** What the Operator page hands a view's renderer (topics.ts): h and the view components, the view's read and how fresh
 * it is, the operation and its feedback, what the page remembers for the view, and the operations the page runs. */
export type ViewPage = Readonly<{
  h: CreateElement;
  views: OperatorViews;
  current: ViewObservation;
  viewState: ViewState;
  operation: Operation | null;
  feedback: Feedback;
  /** The task or run a work item opened the view for. */
  workId: string | undefined;
  /** The Setup health finding to filter to. */
  healthFilter: string;
  /** The catalog kind the setup tour asked for. */
  catalogKind: string;
  /** The setup tour's step to return to. */
  tourReturn: string | null;
  /** The topics the Operator bridge streams. */
  streamed: Readonly<Record<string, Observation | null | undefined>> | undefined;
  cli: RunCli;
  sidecar: (id: string, label: string, action: string, payload?: ActionPayload, refresh?: boolean) => Promise<SidecarFrame | null>;
  connect: (account: UsageAccount) => Promise<void>;
  accept: (issue: string) => Promise<void>;
  breaker: (action: string) => Promise<void>;
  finishOperation: (id: string, message: string, error?: boolean, command?: string) => void;
  chooseTopic: ChooseTopic;
  setTourReturn: (step: string | null) => void;
  setCatalogKind: (kind: string) => void;
}>;
