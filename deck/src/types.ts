// What el-deck's sidecars and processes send the plugin, as far as the plugin reads it. Each observation enters as JSON
// (a sidecar frame or a process's output) and is read as one of these types: the shape its producer sends, which the
// plugin checks field by field where it always did and trusts where it always did.

/**
 * A value of type T as JSON may hold it: at every depth any field may be missing or null, and lists may hold nulls.
 * Read with guards (text, number, list).
 */
export type Loose<T> = T extends readonly (infer Item)[] ? Loose<Item>[] | null | undefined
  : T extends object ? LooseObject<T> | null | undefined
    : T | null | undefined;
/** An object of type T as JSON may hold it: every field optional and Loose. */
export type LooseObject<T> = { [K in keyof T]?: Loose<T[K]> };

/** A JSON object whose fields are read, and checked, where they are used. */
export type JsonObject = { readonly [field: string]: unknown };
/** A daemon topic's observation (or another read's snapshot) as the Operator page holds it: when the source made it,
 * and the fields the page itself reads to judge its freshness. Each view reads it as its own topic's type. */
export type Observation = JsonObject & {
  readonly generatedAt?: string | number | null;
  readonly capacity?: CapacityContract | null;
  readonly capacityAccess?: { mode?: string; canSignIn?: boolean } | null;
  readonly commits?: Commit[] | null;
  readonly sources?: Readonly<Record<string, unknown>> | null;
  readonly breaker?: string;
};

/** The daemon aggregate the Operator bridge streams: whether it is connected to el-deck's daemon, and each topic's latest
 * observation. */
export type DeckAggregate = Readonly<{ connected?: boolean; topics?: Readonly<Record<string, Observation | null | undefined>> }>;
/** The Operator bridge's state: the aggregate, and whether its daemon handshake failed (or timed out). */
export type DeckState = Readonly<{
  connected?: boolean;
  topics?: Readonly<Record<string, Observation | null | undefined>>;
  summary?: unknown;
  skew?: unknown;
  aggregate?: DeckAggregate;
  daemonStartupFailed?: boolean;
  daemonHandshakeTimedOut?: boolean;
}>;

// ---------------------------------------------------------------- usage (the usage topic)

/** One usage window of an account: how much of it is used and when it resets. */
export type UsageWindow = { id: string; label?: string | null; usedPercent: number; resetsAt?: string | null; model?: string | null; scope?: string | null };
/** A credit balance, as canonical display strings. */
export type CreditBalance = { currency: string; total?: string | null; granted?: string | null; purchased?: string | null };
/** Reset credits: how many are left and the latest uses. */
export type ResetCredits = { available: number; history?: ({ id?: string | null; usedAt?: string | null; summary?: string | null } | null)[] | null };
/** Calls and tokens over a period. */
export type LedgerPeriod = { calls?: number | null; ctx?: number | null; output?: number | null };
/** An account of the legacy usage projection (before the capacity contract). */
export type LegacyUsageAccount = {
  id: string;
  provider: string;
  state: string;
  label?: string | null;
  plan?: string | null;
  source?: string | null;
  detail?: string | null;
  registrySource?: string | null;
  windows?: (UsageWindow | null)[] | null;
  creditBalances?: (CreditBalance | null)[] | null;
  resetCredits?: ResetCredits | null;
  ledger?: { today?: LedgerPeriod | null; d7?: LedgerPeriod | null; lastAt?: string | null; exhausted?: { at?: string | null; trigger?: string | null } | null } | null;
};
/** The legacy usage projection: its accounts (the rest of the usage topic is read by the Usage view). */
export type LegacyUsage = { accounts?: (LegacyUsageAccount | null)[] | null };
/** A usage window as the Usage view draws it: a label, a reading if it has one, and when it resets. */
export type UsageWindowView = { id?: string; label?: string; usedPercent?: unknown; resetsAt?: string | number | null };
/** The usage topic: the capacity contract and who may see it, or the legacy projection with its provider sessions. */
export type UsageSnapshot = LegacyUsage & {
  capacity?: CapacityContract | null;
  capacityAccess?: { mode?: string; canSignIn?: boolean } | null;
  accountRegistry?: { state?: string; detail?: string } | null;
  usageAuthority?: string;
  claude?: {
    plan?: string;
    available?: boolean;
    fiveHour?: UsageWindowView | null;
    weekly?: UsageWindowView | null;
    weeklyOpus?: UsageWindowView | null;
    weeklySonnet?: UsageWindowView | null;
  } | null;
  codex?: { usage?: { planType?: string; total?: { totalTokens?: number; outputTokens?: number } | null; primary?: UsageWindowView | null; secondary?: UsageWindowView | null } | null } | null;
  pi?: { usage?: { totalTokens?: number; input?: number; output?: number; estimatedCost?: unknown; sessionCount?: number } | null } | null;
};
/** An account of the canonical capacity contract. */
export type CapacityAccountRow = {
  id: string;
  provider: string;
  displayLabel?: string | null;
  email?: string | null;
  planType?: string | null;
  status?: string | null;
  stale?: boolean;
  lastSuccessAt?: string | null;
  lastAttemptAt?: string | null;
  creditBalances?: (CreditBalance | null)[] | null;
  resetCredits?: ResetCredits | null;
  windows?: (UsageWindow | null)[] | null;
};
/** A pool's average remaining capacity, valid until a time. */
export type CapacityAverage = { id: string; provider: string; planType: string; label: string; sampleSize: number; remainingPercent: number; validUntil: string };
/** A coming reset of an account's window. */
export type CapacityResetEvent = {
  id: string;
  accountId: string;
  label?: string | null;
  resetsAt: string;
  period?: string | null;
  model?: string | null;
  scope?: string | null;
  stale?: boolean;
};
/** The canonical, credential-free capacity contract (schemaVersion 1). */
export type CapacityContract = {
  schemaVersion: number;
  generatedAt?: string | null;
  rolloutPending?: boolean;
  canRegister?: boolean;
  accounts: (CapacityAccountRow | null)[];
  averages?: (CapacityAverage | null)[] | null;
  resetEvents: (CapacityResetEvent | null)[];
};

// ---------------------------------------------------------------- checks (ci.snapshot)

/** A job of a GitLab pipeline. */
export type PipelineJob = {
  id?: string | number;
  name?: string;
  status?: string;
  failureReason?: string;
  duration?: number;
  webUrl?: string;
  allowFailure?: boolean;
};
/** A stage of a pipeline and its jobs. */
export type PipelineStage = { name?: string; jobs?: PipelineJob[] | null };
/** A downstream pipeline a bridge job triggered, in a stage of its parent. */
export type DownstreamPipeline = {
  name?: string;
  stage?: string;
  status?: string;
  failureReason?: string;
  error?: string;
  pipeline?: Pipeline | null;
};
/** A GitLab pipeline: its status, who ran it and when, its stages and downstream pipelines, and what could not be read. */
export type Pipeline = {
  id?: string | number;
  status?: string;
  user?: string;
  createdAt?: string;
  duration?: number;
  error?: string;
  webUrl?: string;
  truncated?: boolean;
  stages?: PipelineStage[] | null;
  downstream?: (DownstreamPipeline | null)[] | null;
};
/** A commit on the default branch and its pipeline. */
export type Commit = {
  sha: string;
  shortSha?: string;
  title?: string;
  authorName?: string;
  committedAt?: string;
  pipeline?: Pipeline | null;
};
/** The ci.snapshot read: the default branch's latest commits with their checks. */
export type ChecksSnapshot = {
  commits?: Commit[] | null;
  repo?: string;
  ref?: string;
  error?: string;
  available?: boolean;
  generatedAt?: number;
};

// ---------------------------------------------------------------- setup health (the setupHealth topic)

/** A setup check's finding: its id and severity (broken, degraded or ok), what it found and how to fix it. */
export type SetupFinding = {
  id?: string;
  severity: string;
  title?: string;
  detail?: string;
  impact?: string;
  classification?: string;
  category?: string;
  transient?: boolean;
  fix?: string;
  fixKind?: string;
};
/** The setupHealth topic. */
export type SetupHealthSnapshot = { generatedAt?: string | number | null; available?: boolean; findings?: SetupFinding[] | null };

// ---------------------------------------------------------------- workbench (the workbench topic)

/** A local evidence session: its state, issue and storage, when its inventory could be read. */
export type WorkbenchSession = {
  id: string;
  state?: string;
  issue?: string;
  inventoryAvailable?: boolean;
  bytes?: unknown;
  maxBytes?: unknown;
  artifactCount?: unknown;
  promotedArtifactCount?: unknown;
};
/** The workbench topic: its sessions, how many there are (live and in total), and storage and promotion totals. */
export type WorkbenchSnapshot = {
  available?: boolean;
  sessions: (WorkbenchSession | null)[];
  total?: unknown;
  live?: unknown;
  bytes?: unknown;
  maxBytes?: unknown;
  quotaPressured?: unknown;
  artifacts?: unknown;
  promotedArtifacts?: unknown;
};

// ---------------------------------------------------------------- catalog (the catalog topic and catalogDetail)

/** An entry of the catalog: a CLI tool, a skill or an agent, with its one-line description. */
export type CatalogEntry = { kind: string; name: string; description?: unknown };
/** The catalog topic: its entries and how many of each kind there are. */
export type CatalogSnapshot = { entries?: CatalogEntry[] | null; counts?: Readonly<Record<string, unknown>> | null };
/** A catalog manual (catalogDetail): which entry, and its Markdown. */
export type CatalogManualDetail = { kind?: string; name: string; body?: unknown };

// ---------------------------------------------------------------- fleet (the fleet topic)

/** An agent session on this machine. */
export type FleetSession = {
  sessionId?: string;
  title?: string;
  linearIssue?: string;
  branch?: string;
  kind?: string;
  cwd?: string;
  active?: boolean;
  lastActivity?: string | number;
};
/** The fleet topic: the loaded sessions, how many are active, and the window of all sessions they come from. */
export type FleetSnapshot = {
  sessions?: FleetSession[] | null;
  active?: number;
  total?: number;
  sessionWindow?: { total?: number; count?: number; truncated?: boolean } | null;
  available?: boolean;
  error?: string;
  generatedAt?: string | number | null;
};

// ---------------------------------------------------------------- dispatch (the dispatch topic)

/** A task of the dispatch queue. */
export type DispatchTask = {
  id?: string;
  issue: string;
  title?: string;
  repo?: string;
  status?: string;
  blockedReason?: string;
  reason?: string;
  detail?: string;
  harness?: string;
  who?: string;
};
/** The dispatch topic, with the breaker's state the page reads beside it (running, paused or unknown). */
export type DispatchSnapshot = { tasks?: DispatchTask[] | null; breaker?: string; available?: boolean; error?: string };

// ---------------------------------------------------------------- merge requests and pipelines (mrs.snapshot, pipelines.snapshot)

/** An open merge request of the project. */
export type MergeRequest = {
  iid?: number | string | null;
  title?: string;
  draft?: boolean;
  reviewState?: string;
  webUrl?: string;
  author?: string;
  sourceBranch?: string;
  updatedAt?: string | number;
};
/** A pipeline of the project, on any branch or tag. */
export type ProjectPipeline = {
  id?: number | string;
  ref?: string;
  status?: string;
  webUrl?: string;
  failedJob?: string;
  runningJob?: string;
  stuck?: boolean;
  stuckMs?: number;
  durationMs?: number;
};
/** The pipelines.snapshot read: the project's recent pipelines. */
export type PipelinesSnapshot = { pipelines?: ProjectPipeline[] | null; repo?: string; error?: string; available?: boolean };
/** The mrs.snapshot read: the project's open merge requests. */
export type MergeRequestsSnapshot = { mrs?: MergeRequest[] | null; repo?: string; error?: string; available?: boolean };

// ---------------------------------------------------------------- hygiene (the hygiene topic and el-deck hygiene)

/** The hygiene topic: free disk space against its threshold, worktrees and the reaper. */
export type HygieneSnapshot = {
  available?: boolean;
  freeDiskGb?: number;
  pressureThresholdGb?: number;
  pressured?: boolean;
  totalWorktrees?: number;
  reaperDryCycles?: number;
};
/** A worktree of a hygiene report. */
export type HygieneWorktree = { klass?: string; path?: string; repoName?: string; branch?: string; reason?: string };
/** el-deck hygiene --json: what a scan, preview or cleanup found or did. */
export type HygieneReport = {
  summary: { safe: number; review?: number };
  coverage?: { partial?: boolean; reposScanned?: number; reposTotal?: number } | null;
  worktrees?: HygieneWorktree[] | null;
  removed?: unknown[] | null;
  skippedPreRemove?: unknown[] | null;
  skippedRemove?: unknown[] | null;
};

// ---------------------------------------------------------------- factory durability (the factoryDurability topic)

/** Timings of a day's samples (setup, or workspace creation to its first successful command). */
export type TimingSample = { count?: number; p50Ms?: unknown; p95Ms?: unknown; failureRate?: unknown };
/** A day of the Factory durability report (UTC). */
export type FactoryDurabilityDay = {
  date?: string;
  fencesOpened?: number;
  fenceMinutes?: number;
  leaseBudgetLapses?: number;
  setup?: TimingSample | null;
  createToFirstExec?: TimingSample | null;
};
/** The factoryDurability topic: the report's days. */
export type FactoryDurabilitySnapshot = { report?: { days?: FactoryDurabilityDay[] | null } | null; available?: boolean; error?: string };

// ---------------------------------------------------------------- agent graph (the agentGraph topic)

/** An agent entity: a session or subagent, its work and state. */
export type AgentNode = {
  id?: string;
  title?: string;
  who?: string;
  subagentType?: string;
  branch?: string;
  repo?: string;
  harness?: string;
  kind?: string;
  linearIssue?: string;
  collision?: boolean;
  active?: boolean;
  lastActivity?: string | number | null;
};
/** A relationship: an agent that spawned another. */
export type AgentEdge = { from: string; to: string; label?: string; state?: string; stale?: boolean; source?: string; durationMs?: number };
/** The agentGraph topic. */
export type AgentGraphSnapshot = {
  nodes?: (AgentNode | null)[] | null;
  edges?: (AgentEdge | null)[] | null;
  available?: boolean;
  truncated?: boolean;
  error?: string;
};

// ---------------------------------------------------------------- convergence (the convergenceGraph topic)

/** A convergence run (a lane): which run, for what, and its state. */
export type ConvergenceLane = {
  runId?: string;
  workflowId?: string;
  id?: string;
  status?: string;
  state?: string;
  temporalStatus?: string;
  reason?: unknown;
  issue?: string;
  iid?: unknown;
  repo?: string;
  phase?: string;
};
/** The convergenceGraph topic: its inputs' states, the runs and observations it read, and what it could not. */
export type ConvergenceSnapshot = {
  sources?: Readonly<Record<string, unknown>> | null;
  lanes?: ConvergenceLane[] | null;
  observations?: unknown[] | null;
  errors?: unknown[] | null;
  available?: boolean;
  temporalObservedAt?: number;
  malformedLanes?: unknown;
  malformedObservations?: unknown;
  generatedAt?: string | number | null;
};

// ---------------------------------------------------------------- sync (the Tools mirror head)

/** The Tools mirror's head commit (tools-mirror-head). */
export type SyncSnapshot = { commitSha: string };

// ---------------------------------------------------------------- notifications (the notifications topic)

/** An alert: its kind, its text (with an inspection command after "run:"), and the page it is about. */
export type DeckAlert = { kind?: unknown; text?: unknown; webUrl?: unknown };
/** The notifications topic: the loaded alerts and how many there are. */
export type NotificationsSnapshot = { alerts?: (DeckAlert | null)[] | null; count?: number; available?: boolean };

// ---------------------------------------------------------------- team agents (the presence topic)

/** A teammate's agent session: who, on what, and what it collides with. */
export type PresenceSession = {
  sessionId?: string;
  who?: string;
  harness?: string;
  linearIssue?: string;
  branch?: string;
  status?: string;
  collision?: boolean;
  issueOverlap?: boolean;
  worktreeCollision?: boolean;
};
/** The presence topic: the team's sessions and the collisions and issue overlaps among them. */
export type PresenceSnapshot = {
  sessions?: PresenceSession[] | null;
  collisions?: unknown[] | null;
  issueOverlaps?: unknown[] | null;
  available?: boolean;
  error?: string;
};

// ---------------------------------------------------------------- visual evidence (the visualEvidence topic)

/** The visual review waiting on this machine: its merge request, captures and replies. */
export type VisualReview = {
  title?: string;
  repo?: string;
  project?: string;
  mrIid?: number | string;
  shotCount?: unknown;
  replyCount?: unknown;
  status?: string;
};
/** The visualEvidence topic: the review and the capture upload in progress. */
export type VisualEvidenceSnapshot = {
  review?: VisualReview | null;
  uploadProgress?: { done?: boolean; total?: unknown; uploaded?: unknown; component?: string } | null;
  available?: boolean;
  error?: string;
};

// ---------------------------------------------------------------- workflows (the workflows topic and el-deck workflow)

/** A workflow run: where it is and whether it waits on a decision (paused) or failed. */
export type WorkflowRun = {
  workflowId?: string;
  title?: string;
  status?: string;
  updatedAt?: string | number;
  stepName?: string;
  stepIndex?: unknown;
  okSteps?: unknown;
  detail?: string;
};
/** The workflows topic. */
export type WorkflowsSnapshot = { runs?: WorkflowRun[] | null; available?: boolean; error?: string };
/** A workflow definition (el-deck workflow list --json). */
export type WorkflowDefinition = { id: string; name?: string; description?: string; steps?: unknown };

// ---------------------------------------------------------------- setup wizard (wizardFlow, onboardingPlan)

/** A credential a setup step checks. */
export type WizardCredential = { key: string; label?: string; severity?: string; text?: unknown };
/** A step of an onboarding plan. */
export type OnboardingStep = { id?: string; title?: string; status?: unknown; detail?: string };
/** A step of the setup tour: its kind (welcome, setup-check, credentials, primer, finish...), what it shows, what blocks it. */
export type WizardStep = {
  id: string;
  kind?: string;
  title?: string;
  body?: unknown;
  blockers?: string[] | null;
  credentials?: WizardCredential[] | null;
  primerKind?: string;
  plan?: { steps?: OnboardingStep[] | null } | null;
};
/** The wizardFlow read: the tour's steps, and whether setup still needs work. */
export type WizardFlow = { steps?: WizardStep[] | null; needsSetup?: boolean };
/** The onboardingPlan reply: its steps and blockers, and whether it is ready to run. */
export type OnboardingPlan = { ready?: boolean; steps?: OnboardingStep[] | null; blockers?: unknown[] | null };

// ---------------------------------------------------------------- task dashboard (the task-dashboard helper)

/** A step of a task dashboard, with the earlier values of its fields. */
export type DashboardStep = {
  id?: string;
  title?: string;
  status?: string;
  detail?: string;
  doneWhen?: string;
  issue?: string;
  startedAt?: string;
  history?: { at?: string; field?: string; value?: string; by?: string }[] | null;
};
/** A question the dashboard's agent asks, with its default and the answer once given. */
export type DashboardQuestion = { id: string; question?: string; default?: string; answer?: string };
/** A blocker or a wait: what, until when, and whether it cleared. */
export type DashboardBlocker = { id?: string; what?: string; clearedAt?: string; until?: string; note?: string; issue?: string };
/** A task dashboard's state, as its agent keeps it. */
export type DashboardState = {
  title?: string;
  context?: string;
  note?: string;
  overall?: string;
  updatedAt?: string;
  finishedAt?: string;
  steps?: DashboardStep[] | null;
  questions?: DashboardQuestion[] | null;
  waits?: DashboardBlocker[] | null;
  blockers?: DashboardBlocker[] | null;
  deliverables?: { id?: string; url?: string; title?: string; note?: string }[] | null;
  issues?: { id?: string; role?: unknown; title?: unknown }[] | null;
  events?: { id?: string; at?: string; text?: string }[] | null;
  agent?: { harness?: string; branch?: string; runtime?: { name?: string } | null; sessionId?: string } | null;
};
/** An answer to a dashboard question, sent back to its agent. */
export type DashboardAnswer = { questionId: string; answer: string; question?: string; default?: string };
/** A dashboard the thread can connect to (op list). */
export type DashboardChoice = { id: string; source?: string; title?: string; project?: string; slug?: string };
/** The task-dashboard helper's reply: the connected dashboard (its state, answers waiting for pickup, resume brief,
 * hosted page and offline export), the dashboards to choose from, or an error. */
export type DashboardModel = {
  id?: string;
  state?: DashboardState | null;
  pending?: { questionId: string; answer: string }[] | null;
  resume?: string;
  hosted?: string;
  exportFile?: string;
  items?: DashboardChoice[];
  error?: string;
};
