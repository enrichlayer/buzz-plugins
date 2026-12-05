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
/** A daemon topic's observation (or another view's snapshot): when the source made it, and its fields. */
export type Observation = JsonObject & { readonly generatedAt?: string | number | null };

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
export type PipelineStage = { name?: string; jobs?: (PipelineJob | null)[] | null };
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
  stages?: (PipelineStage | null)[] | null;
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
  commits?: (Commit | null)[] | null;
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

/** A local evidence session. */
export type WorkbenchSession = { id: string };
/** The workbench topic: its sessions and how many there are. */
export type WorkbenchSnapshot = { sessions: WorkbenchSession[]; total?: number | null };

// ---------------------------------------------------------------- catalog (the catalog topic and catalogDetail)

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
