import type { LinearState } from "./linear";
import type { RelaySnapshot } from "@buzz/author";
import type { GitSourceAnswer } from "./host-types";
// EL Hub's own types: the catalog, installer answers, team status reports and the shapes passed between modules.

/** The fields of an object that came from outside (JSON, localStorage, a relay event, the host), each still unknown. */
export type Fields = Readonly<Record<string, unknown>>;

/** True for any object (arrays too): its fields can be read, each unknown. The same test as `v && typeof v === "object"`. */
export const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null;

/** Whether value is one of list's items (Array#includes, kept as a type guard). */
export function isOneOf<T>(list: readonly T[], value: unknown): value is T {
  const items: readonly unknown[] = list;
  return items.includes(value);
}

/** A plugin's version: a semantic version ("1.2.3"), or the integer an older plugin announced. */
export type Version = string | number;

/** An installer status as EL Hub reads it (readStatus). */
export type InstallStatus = "installed" | "absent" | "unknown";

/** A plugin's update verdict (pluginUpdateState): set only for installed plugins. */
export type UpdateVerdict = "available" | "current" | "pinned" | "unknown";

/** When EL Hub first saw a plugin at its current version (trackVersionSince); since is null for the first record. */
export interface VersionSeen {
  version: Version;
  since: number | null;
}

/** One plugin's update state (pluginUpdateState), plus when EL Hub first saw its version (readAll). */
export interface PluginDetail {
  revision?: string;
  version?: Version;
  latestVersion?: Version;
  update?: UpdateVerdict;
  latest?: string;
  checkedAt?: number;
  seen?: VersionSeen;
}

/** A "current" verdict kept for this run (verdicts in apply), passed back to pluginUpdateState as previous. */
export interface KeptVerdict {
  revision: string;
  update: "current";
  at: number | undefined;
}

/** Installer status per catalog id. */
export type Statuses = Record<string, InstallStatus>;
/** Update state per catalog id. */
export type Details = Record<string, PluginDetail>;

/** Buzz's update checker's aggregate state, as the page keeps it (readAll's checker). */
export interface CheckerSummary {
  status?: string;
  checkedAt: number | null;
}

/** A git install source, in the grammar Buzz's installer accepts (parseInstallSource). */
export interface InstallSource {
  repository: string;
  reference: string;
  path?: string;
  commit?: string;
}

/** An entry of EL Hub's own catalog (CATALOG): every team plugin installs from this repository. */
export interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  required: boolean;
  source: InstallSource;
}

/** A catalog entry that passed validateCatalog. required is false only for optional plugins. */
export interface ValidRow {
  ok: true;
  id: string;
  name: string;
  description: string;
  required: boolean;
  source?: InstallSource;
}

/** A catalog entry validateCatalog refused: shown with its error, never installed. */
export interface InvalidRow {
  ok: false;
  label: string;
  error: string;
}

export type CatalogRow = ValidRow | InvalidRow;

/** A plugin we no longer ship (RETIRED). */
export interface RetiredPlugin {
  id: string;
  name: string;
  reason: string;
}

/** An install state as a team status report words it (reportState). */
export type ReportState = "installed" | "not-installed" | "unknown";

/** Where an installed plugin follows updates from (classifyInstallSource). */
export type InstallOrigin = "main" | "pinned" | "unknown";

/** readSourceInfo: the saved source kind, and the saved git source when the host gives it. */
export interface SourceInfo {
  kind?: string;
  details?: GitSourceAnswer;
}

/** Counts over the team rows (countStatuses). */
export interface StatusCounts {
  missing: number;
  unknown: number;
  installed: number;
  outdated: number;
  pinned: number;
  remove: number;
}

/** One Set me up step (setupQueue): an install carries its source; update and remove only name the plugin. */
export type SetupStep =
  | { kind: "install"; id: string; name: string; source: InstallSource }
  | { kind: "update"; id: string; name: string }
  | { kind: "remove"; id: string; name: string };

/** Buzz's update snapshot as a Diagnostics line reads it (snapshotText): its status and when it was checked. */
export interface SnapshotSummary {
  status?: string;
  checkedAt?: unknown;
}

/** A catalog id and whether Buzz's snapshot had an update token for it, as an update request records it (no token). */
export interface CandidateSeen {
  id: string;
  token: boolean;
}

/** The last update request, for Diagnostics (updateRequestLines). Ids and results only, never tokens. */
export interface UpdateAttempt {
  at: number;
  ids: string[];
  silent?: string;
  before?: SnapshotSummary | null;
  waited?: number;
  candidates?: CandidateSeen[];
  try1?: string;
  refresh?: string;
  at2?: number;
  before2?: SnapshotSummary | null;
  candidates2?: CandidateSeen[];
  try2?: string;
  fallback?: string;
  result?: string;
  waits?: boolean;
  moved?: string[];
}

/** The app-owned relay session a snapshot carries (Buzz's RelaySession). */
export type RelaySession = RelaySnapshot["session"];

/** One plugin in a team status report: its install state and, when installed, what EL Hub knows of its version. */
export interface ReportPluginEntry {
  state: ReportState;
  revision?: string;
  update?: UpdateVerdict;
  latest?: string;
  /** An integer for EL Hubs before semantic versions (LEGACY_VERSIONS), or the announced version itself. */
  version?: Version;
  semver?: string;
}

/** The Buzz a person runs and whether silent updates work there (parseBuzzEntry). */
export interface BuzzEntry {
  version: string;
  silent: "ok" | "unsupported";
}

/** A team status report's content (buildStatusPayload), as this EL Hub writes it. */
export interface StatusPayload {
  v: number;
  plugins: Record<string, ReportPluginEntry>;
  catalog: string[];
  retired?: string[];
  buzz?: BuzzEntry;
  mobile?: { seenAt: number };
  linear?: { state: LinearState; checkedAt: number };
  updatedAt: string;
}

/**
 * A relay event as EL Hub reads it: what Buzz's finite reads return (VisibleEvent, VerifiedEvent) and what an agent
 * client's query returns (BuzzEvent) both fit. delivery: the outbox's, for an event this person sent.
 */
export type RelayEvent = Readonly<{
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  content: string;
  tags: readonly (readonly string[])[];
  delivery?: string;
}>;

/** A valid team status report (parseStatusEvent). createdAt is in ms; version is the report's `v`. */
export interface StatusReport {
  pubkey: string;
  id: string;
  createdAt: number;
  version: 1 | 2;
  plugins: Record<string, ReportPluginEntry>;
  catalog: string[];
  retired: string[];
  buzz?: BuzzEntry;
  mobile?: { seenAt: number };
  linear?: { state: LinearState; checkedAt: number };
}

/** This person's last team status publish in one community (readLastReport): the payload's key and when. */
export interface LastReport {
  key: string;
  at: number;
}

/** A Buzz version EL Hub has no updater for (runSilentUpdate): the version, the catalog's stable one and its newest. */
export interface UnsupportedBuzz {
  version: string;
  stable: string | null;
  newest: string | null | undefined;
}

/**
 * One silent update run's result (runSilentUpdate). problem: why a run failed, a SILENT_PROBLEMS key (an error's own
 * `problem` when the run threw one, else "updater"). notReached: plugins the run updated in another copy of Buzz.
 */
export interface SilentResult {
  outcome: "applied" | "unchanged" | "skipped" | "failed";
  reason?: string;
  problem?: unknown;
  output?: string;
  policySha?: string;
  buzzVersion?: string;
  via?: string;
  policyInstalled?: boolean;
  unsupported?: UnsupportedBuzz;
  notReached?: string[];
}

/** A silent run as EL Hub keeps it (silentLast): its result, when it ran, how long it took, why, and its log. */
export interface SilentRun extends SilentResult {
  at: number;
  ms: number;
  trigger: string | null;
  log: string[];
}

/** One plugin the signed team policy pins (fetchTeamPolicy). */
export interface PolicyPin {
  repository: string;
  reference: string;
  path: string;
  commit: string;
}

/** The team policy as published now (fetchTeamPolicy): its SHA-256 and pins, or why it could not be used. */
export type TeamPolicy = { ok: true; sha: string; pins: Map<string, PolicyPin> } | { ok: false; reason: string };

/** What `buzzodz plugin managed --apply` reported for the plugins asked about (parseApplyOutput). */
export interface ApplyRun {
  updated: string[];
  needsOk: string[];
  current: string[];
  other: string[];
  failed: string[];
  revisions: Record<string, string>;
}
