// The recorded review of a jj change (DEV-18844): its checks, findings and verdict, as `el-git factory change review`
// stores them and the review helper reads them (helpers/review-provider/change-records.mjs). The shapes and the
// verdict rule are Tools' (cli/shared-contracts/src/change-review.ts): keep them the same.
import { spawns, type ReviewHost } from "./host";
import { HelperMissing, HelperRefusal, providerCall, type ProviderRequest } from "./provider";
import { isObject, isOneOf, isPlainObject } from "./standard/json";

/** Factory workspace ids are 64 hex; jj change ids are the letters k to z. */
const WORKSPACE_ID = /^[0-9a-f]{64}$/;
const CHANGE_ID = /^[k-z]{12,64}$/;

const VERDICTS = ["approve", "changes-requested"] as const;
const SOURCES = ["reviewed", "carried", "author-decision"] as const;
const CHECK_STATES = ["passed", "failed", "unavailable"] as const;
const CHECK_TESTS = ["none", "related", "full"] as const;
const DISPOSITIONS = ["open", "question", "deferred", "fixed", "resolved"] as const;
const SEVERITIES = ["blocker", "nit", "question", "followup"] as const;

export type ChangeVerdict = (typeof VERDICTS)[number];
export type ChangeDisposition = (typeof DISPOSITIONS)[number];
type FindingState = Readonly<{ severity: (typeof SEVERITIES)[number]; disposition: ChangeDisposition }>;
/** Who overruled a change review, why, and for which diff. */
type AuthorDecision = Readonly<{ at: string; by: string; diffHash: string; reason: string }>;

/** What the workspace list holds of a record: enough for its verdict and checks. */
export type ChangeSummary = Readonly<{
  workspaceId: string;
  updatedAt: string;
  repo: Readonly<{ fullpath: string }>;
  change: Readonly<{ changeId: string; issueId: string | null; title: string; bookmark: string | null; commitId: string; parentCommitId: string }>;
  verdictSource: (typeof SOURCES)[number];
  authorDecision?: AuthorDecision | null;
  diffIdentity: Readonly<{ diffHash: string }>;
  checks: Readonly<{ status: (typeof CHECK_STATES)[number]; diffHash: string }> | null;
  review: Readonly<{ verdict: ChangeVerdict; diffHash: string }> | null;
  findings: readonly FindingState[];
}>;
export type ChangeCheck = Readonly<{ kind: string; ok: boolean; cached: boolean; durationMs: number; failure?: string }>;
export type CheckedPackage = Readonly<{ name: string; checks: readonly ChangeCheck[] }>;
export type ChangeFinding = FindingState & Readonly<{ text: string; fingerprint: string }>;
/** One change's whole record. */
export type ChangeRecord = ChangeSummary & Readonly<{
  commits: readonly unknown[];
  diffIdentity: Readonly<{ hunks: readonly Readonly<{ path: string; hunkEpoch: string }>[] }>;
  checks: Readonly<{ at: string; tests?: (typeof CHECK_TESTS)[number]; reason?: string; packages: readonly CheckedPackage[];
    reused?: Readonly<{ source: string; checkedAt: string }> }> | null;
  review: Readonly<{ at: string; body: string; scope: "full" | "delta"; deltaHunks: readonly string[];
    reviewer: Readonly<{ provider: string; model: string | null }> }> | null;
  findings: readonly ChangeFinding[];
}>;

const text = (value: unknown): value is string => typeof value === "string";
const textOrNull = (value: unknown): value is string | null => value === null || text(value);
const every = (value: unknown, check: (item: unknown) => boolean): boolean => Array.isArray(value) && value.every(check);

function isAuthorDecision(value: unknown): value is AuthorDecision {
  return isObject(value) && [value.at, value.by, value.reason].every((field) => text(field) && field.trim().length > 0) &&
    text(value.diffHash) && value.diffHash.length > 0;
}

/** A record's fields the list reads, checked one by one: a record in another form is refused, never half drawn. */
export function isChangeSummary(value: unknown): value is ChangeSummary {
  if (!isPlainObject(value)) return false;
  const { change, repo, diffIdentity, checks, review } = value;
  return text(value.workspaceId) && WORKSPACE_ID.test(value.workspaceId) && text(value.updatedAt) &&
    isPlainObject(repo) && text(repo.fullpath) &&
    isPlainObject(change) && text(change.changeId) && CHANGE_ID.test(change.changeId) && textOrNull(change.issueId) && text(change.title) &&
    textOrNull(change.bookmark) && text(change.commitId) && text(change.parentCommitId) &&
    isPlainObject(diffIdentity) && text(diffIdentity.diffHash) && isOneOf(SOURCES, value.verdictSource) &&
    (value.authorDecision == null || isAuthorDecision(value.authorDecision)) &&
    (checks === null || (isPlainObject(checks) && isOneOf(CHECK_STATES, checks.status) && text(checks.diffHash))) &&
    (review === null || (isPlainObject(review) && isOneOf(VERDICTS, review.verdict) && text(review.diffHash))) &&
    every(value.findings, (finding) => isPlainObject(finding) && isOneOf(SEVERITIES, finding.severity) && isOneOf(DISPOSITIONS, finding.disposition));
}

const isCheck = (value: unknown) => isPlainObject(value) && text(value.kind) && typeof value.ok === "boolean" && typeof value.cached === "boolean" &&
  typeof value.durationMs === "number" && (value.failure === undefined || text(value.failure));

export function isChangeRecord(value: unknown): value is ChangeRecord {
  if (!isPlainObject(value) || value.schemaVersion !== 1 || !isChangeSummary(value)) return false;
  // The same fields again as unknown: the summary's guard has only checked its own part of them.
  const { checks, review, diffIdentity, findings, commits }: Readonly<Record<string, unknown>> = value;
  return Array.isArray(commits) && isPlainObject(diffIdentity) &&
    every(diffIdentity.hunks, (hunk) => isPlainObject(hunk) && text(hunk.path) && text(hunk.hunkEpoch)) &&
    every(findings, (finding) => isPlainObject(finding) && text(finding.text) && text(finding.fingerprint)) &&
    (checks === null || (isPlainObject(checks) && text(checks.at) && (checks.tests === undefined || isOneOf(CHECK_TESTS, checks.tests)) &&
      (checks.reason === undefined || text(checks.reason)) &&
      (checks.reused === undefined || (isPlainObject(checks.reused) && text(checks.reused.source) && text(checks.reused.checkedAt))) &&
      every(checks.packages, (entry) => isPlainObject(entry) && text(entry.name) && every(entry.checks, isCheck)))) &&
    (review === null || (isPlainObject(review) && text(review.at) && text(review.body) && isOneOf(["full", "delta"], review.scope) &&
      every(review.deltaHunks, text) && isPlainObject(review.reviewer) && text(review.reviewer.provider) && textOrNull(review.reviewer.model)));
}

/** The author's decision on the diff the record is at now, when one is recorded for exactly that diff. */
export function currentAuthorDecision(record: ChangeSummary): AuthorDecision | null {
  const decision = record.authorDecision ?? null;
  return decision?.diffHash === record.diffIdentity.diffHash ? decision : null;
}

/**
 * Tools' currentChangeVerdict: the verdict on the diff the record is at now, or null when there is no review or the
 * diff moved since it. An author's decision approves only the diff it names, and never past an open blocker.
 */
export function currentChangeVerdict(record: ChangeSummary): ChangeVerdict | null {
  if (!record.review || record.review.diffHash !== record.diffIdentity.diffHash) return null;
  if (currentAuthorDecision(record) && !record.findings.some((finding) => finding.disposition === "open" && finding.severity === "blocker")) return "approve";
  return record.review.verdict;
}

export type Tone = "neutral" | "success" | "danger" | "warning";
export type ChangeStatus = Readonly<{ label: string; tone: Tone }>;
export function verdictStatus(record: ChangeSummary): ChangeStatus {
  const verdict = currentChangeVerdict(record);
  if (verdict === "approve") return { label: record.verdictSource === "carried" ? "Approved (carried)" : "Approved", tone: "success" };
  if (verdict === "changes-requested") return { label: "Changes requested", tone: "danger" };
  return record.review ? { label: "Stale: diff changed since review", tone: "warning" } : { label: "Not reviewed", tone: "neutral" };
}
export function checksStatus({ checks, diffIdentity }: ChangeSummary): ChangeStatus {
  if (!checks) return { label: "Not run", tone: "neutral" };
  if (checks.diffHash !== diffIdentity.diffHash) return { label: "Stale: diff changed", tone: "warning" };
  if (checks.status === "passed") return { label: "Passed", tone: "success" };
  return checks.status === "failed" ? { label: "Failed", tone: "danger" } : { label: "Unavailable", tone: "warning" };
}
/** The hunks a delta review looked at again: the record names each one `path:hunkEpoch`. */
export function reviewedAgain({ review, diffIdentity }: ChangeRecord): ReadonlySet<ChangeRecord["diffIdentity"]["hunks"][number]> {
  const again = new Set(review?.scope === "delta" ? review.deltaHunks : []);
  return new Set(diffIdentity.hunks.filter((hunk) => again.has(`${hunk.path}:${hunk.hunkEpoch}`)));
}
export const openFindings = (record: ChangeSummary) => record.findings.filter((finding) => finding.disposition === "open").length;
/** Findings with what is still open first, each group in the record's order. */
export const byDisposition = (findings: readonly ChangeFinding[]) => DISPOSITIONS.flatMap((state) => findings.filter((finding) => finding.disposition === state));

/** Where a link leads: a workspace's changes, one change in it, or a change whose link names no workspace. */
export type ChangeRoute = Readonly<{ workspace: string; change?: string } | { workspace?: undefined; change: string }>;

/** The Reviews page's route to recorded reviews: `{ workspace, change }`, `{ workspace }` or `{ change }`. */
export function changeRoute(params: unknown): ChangeRoute | null {
  if (!isPlainObject(params)) return null;
  const { workspace, change } = params;
  if (change !== undefined && !(text(change) && CHANGE_ID.test(change))) return null;
  if (workspace === undefined) return change === undefined ? null : { change };
  if (!(text(workspace) && WORKSPACE_ID.test(workspace))) return null;
  return change === undefined ? { workspace } : { workspace, change };
}

/**
 * What a person pasted: a hosted change page's address, or `workspace`, `change` or `workspace/change` by id. The
 * change ledger's own links name only the change (Tools change-ledger.ts, workbenchChangeUrl).
 */
export function pastedChange(value: string): ChangeRoute | null {
  const input = value.trim();
  const path = URL.canParse(input) ? /^\/control-panel\/workbench\/changes\/(.+)$/.exec(new URL(input).pathname)?.[1] : input;
  const parts = (path ?? "").replace(/\/$/, "").split("/");
  if (parts.length === 2) return changeRoute({ workspace: parts[0], change: parts[1] });
  return parts.length === 1 ? changeRoute({ workspace: parts[0] }) ?? changeRoute({ change: parts[0] }) : null;
}

/** Why records could not be read; each has its own words on the page (change-views.ts). */
export const FAILURES = ["desktop-only", "missing", "outdated", "setup", "identity", "credentials", "forbidden", "unreachable", "unexpected"] as const;
export type ChangeFailure = (typeof FAILURES)[number];
export class ChangeReadError extends Error {
  readonly reason: ChangeFailure;
  constructor(reason: ChangeFailure) { super(reason); this.reason = reason; }
}

async function ask(host: ReviewHost, request: ProviderRequest<"change" | "changes">, signal: AbortSignal): Promise<unknown> {
  if (!spawns(host)) throw new ChangeReadError("desktop-only");
  try {
    return await providerCall(host, request, signal);
  } catch (cause) {
    signal.throwIfAborted();
    if (cause instanceof HelperMissing) throw new ChangeReadError("missing");
    // A helper from before change records answers them with an error that has no code; a stopped one answers nothing.
    if (cause instanceof HelperRefusal && cause.answered) throw new ChangeReadError(FAILURES.find((reason) => reason === cause.code) ?? (cause.code ? "unexpected" : "outdated"));
    throw new ChangeReadError(cause instanceof HelperRefusal ? "unreachable" : "unexpected");
  }
}

/** One change's record; null when the service says none is recorded. */
export async function readChange(host: ReviewHost, viewer: string | undefined, workspace: string, change: string, signal: AbortSignal): Promise<ChangeRecord | null> {
  const answer = await ask(host, { action: "change", workspace, change, viewer }, signal);
  if (!isPlainObject(answer) || answer.workspace !== workspace || answer.change !== change) throw new ChangeReadError("unexpected");
  if (answer.record === null) return null;
  if (!isChangeRecord(answer.record)) throw new ChangeReadError("unexpected");
  return answer.record;
}

/** A workspace's records, and how many more are in a form this version cannot read. */
export type ChangeList = Readonly<{ changes: readonly ChangeSummary[]; unread: number }>;
export async function readChanges(host: ReviewHost, viewer: string | undefined, workspace: string, signal: AbortSignal): Promise<ChangeList> {
  const answer = await ask(host, { action: "changes", workspace, viewer }, signal);
  if (!isPlainObject(answer) || answer.workspace !== workspace || !Array.isArray(answer.changes)) throw new ChangeReadError("unexpected");
  const changes = answer.changes.filter(isChangeSummary);
  return { changes, unread: answer.changes.length - changes.length };
}
