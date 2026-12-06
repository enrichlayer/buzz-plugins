// Service keys and the CI and merge status they sign: trusted only from a root key shipped by the team release, or
// from this device's development override.
import { COMMIT, HEX64 } from "./constants";
import { tag } from "./events";
import { truthy } from "./guards";
import { isOneOf, isPlainObject, list, plainFieldOf } from "./standard/json";
import { readStoredJson } from "./standard/storage";
import type { SignedEvent } from "./types";

export const CHANGE_STATUS_TYPE = "enrichlayer.change_status.v1";
export const SERVICE_CONFIG_TYPE = "enrichlayer.service_keys.v1";
export const SERVICE_CONFIG_STORAGE = "enrichlayer.review.service-keys.dev.v1";
// No service or rotation authority is trusted by default.
export const SERVICE_ROOT_KEYS: string[] = [];
export const SERVICE_KEY_CHANNEL: string | null = null;
export const SERVICE_KEYS: string[] = [];
type CiState = "queued" | "running" | "passed" | "failed" | "cancelled" | "interrupted";
type TaskState = "would_execute" | "reused" | "blocked" | "executed" | "passed" | "failed" | "refused" | "cancelled" | "indeterminate";
type GateState = "pass" | "fail" | "waiting";
type MergeState = "none" | "requested" | "merged" | "refused";
const CI_STATES: ReadonlySet<string> = new Set<CiState>(["queued", "running", "passed", "failed", "cancelled", "interrupted"]);
const TASK_STATES: ReadonlySet<string> = new Set<TaskState>(["would_execute", "reused", "blocked", "executed", "passed", "failed", "refused", "cancelled", "indeterminate"]);
const GATE_STATES: readonly GateState[] = ["pass", "fail", "waiting"];
const MERGE_STATES: ReadonlySet<string> = new Set<MergeState>(["none", "requested", "merged", "refused"]);

/** Membership of each closed vocabulary, as a type guard (a set or list of strings has no other members). */
const isCiState = (value: unknown): value is CiState => typeof value === "string" && CI_STATES.has(value);
const isTaskState = (value: unknown): value is TaskState => typeof value === "string" && TASK_STATES.has(value);
const isGateState = (value: unknown): value is GateState => isOneOf(GATE_STATES, value);
const isMergeState = (value: unknown): value is MergeState => typeof value === "string" && MERGE_STATES.has(value);
/** A string the pattern matches. */
const matching = (pattern: RegExp, value: unknown): value is string => typeof value === "string" && pattern.test(value);

function boundedString(value: unknown, maximum: number, fallback = "") {
  return typeof value === "string" && value.length <= maximum ? value : fallback;
}

function serviceKeyList(value: unknown) {
  if (!Array.isArray(value) || value.length > 64) return null;
  const keys = [...new Set(value.map((key) => typeof key === "string" ? key.toLowerCase() : ""))];
  return keys.every((key) => HEX64.test(key)) ? keys : null;
}

/** A service key configuration a shipped root signed (serviceKeyConfig). */
export type ServiceKeyConfig = Readonly<{ id: string; channelId: string | null; servicePubkeys: string[]; updatedAt: number }>;

// Configuration is trusted only from a root key shipped by the team release.
// The artifact's own service list cannot promote itself into a root of trust.
export function serviceKeyConfig(event: SignedEvent | null | undefined, rootPubkeys: readonly string[] | null | undefined): ServiceKeyConfig | null {
  const roots = new Set((rootPubkeys ?? []).map((key) => key.toLowerCase()));
  if (event?.kind !== 45010 || !roots.has(event.pubkey?.toLowerCase()) ||
    tag(event, "type") !== SERVICE_CONFIG_TYPE || !HEX64.test(event.id ?? "")) return null;
  try {
    const value = JSON.parse(event.content);
    const servicePubkeys = serviceKeyList(plainFieldOf(value, "servicePubkeys"));
    if (plainFieldOf(value, "version") !== 1 || !servicePubkeys) return null;
    return { id: event.id, channelId: tag(event, "h"), servicePubkeys, updatedAt: event.created_at };
  } catch { return null; }
}

// Team trust: the newest artifact signed by one of the shipped roots decides
// which service keys are trusted. An anchored team with no published artifact
// trusts nothing (an empty set), which is how the UI can tell "configured but
// silent" apart from "not configured at all" (null).
// Shipped keys are filtered per entry: one stale literal must not silently
// disable the whole trusted set (an artifact, by contrast, is all-or-nothing
// because it is authoritative).
function directServiceKeys(value: unknown) {
  if (!Array.isArray(value) || value.length > 64) return [];
  const keys = value
    .filter((key): key is string => typeof key === "string" && HEX64.test(key))
    .map((key) => key.toLowerCase());
  return [...new Set(keys)];
}

/** The newest service-key configuration among these events that one of the root keys signed, if any. */
export function latestServiceKeyConfig(events: readonly SignedEvent[], rootPubkeys: readonly string[] | null | undefined) {
  return events
    .map((event) => serviceKeyConfig(event, rootPubkeys))
    .filter(truthy)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export function teamServiceTrust(events: readonly SignedEvent[] | null | undefined, rootPubkeys: readonly string[] | null | undefined, directKeys: readonly string[] = []) {
  const direct = directServiceKeys(directKeys);
  if (!Array.isArray(rootPubkeys) || rootPubkeys.length === 0) {
    return direct.length > 0 ? new Set(direct) : null;
  }
  const current = latestServiceKeyConfig(events ?? [], rootPubkeys);
  const keys = new Set(current?.servicePubkeys ?? []);
  for (const key of direct) keys.add(key);
  return keys;
}

/** This device's development configuration (serviceKeyOverride). */
export type ServiceKeyOverride = Readonly<{ development: true; channelId: string; rootPubkeys: string[]; servicePubkeys: string[] }>;

// Per-device development configuration is never mistaken for team trust.
export function serviceKeyOverride(storage: Pick<Storage, "getItem">): ServiceKeyOverride | null {
  const value = readStoredJson(SERVICE_CONFIG_STORAGE, storage);
  if (!isPlainObject(value) || value.development !== true) return null;
  const rootPubkeys = serviceKeyList(value.rootPubkeys);
  const servicePubkeys = serviceKeyList(value.servicePubkeys);
  if (!rootPubkeys || !servicePubkeys || typeof value.channelId !== "string" || value.channelId.length > 128) return null;
  return { development: true, channelId: value.channelId, rootPubkeys, servicePubkeys };
}

/** One CI task of a change status. */
export type CiTask = Readonly<{
  name: string;
  state: TaskState;
  detail: string;
  reusedFrom: string;
  logExcerpt: string;
  logUrl: string;
  startedAt: string | null;
  endedAt: string | null;
}>;

/** A change's CI and merge status, signed by a trusted service key (parseChangeStatus). */
export type ChangeStatus = Readonly<{
  id: string;
  signer: string;
  createdAt: number;
  channelId: string | null;
  changeId: string;
  repo: string;
  headSha: string;
  ci: Readonly<{ state: CiState; runId: string; updatedAt: string; tasks: CiTask[] }>;
  gates: Readonly<{ id: string; state: GateState; reason: string }>[];
  merge: Readonly<{
    state: MergeState;
    requestedBy: string | null;
    mergeSha: string | null;
    requestHeadSha: string | null;
    reason: string;
  }>;
}>;

export function parseChangeStatus(event: SignedEvent | null | undefined, trustedPubkeys: ReadonlySet<string> | readonly string[] | null | undefined): ChangeStatus | null {
  const trusted = trustedPubkeys instanceof Set ? trustedPubkeys : new Set(trustedPubkeys ?? []);
  const changeId = tag(event, "root");
  if (event?.kind !== 45010 || !HEX64.test(event.id ?? "") ||
    !trusted.has(event.pubkey?.toLowerCase()) || tag(event, "type") !== CHANGE_STATUS_TYPE ||
    !matching(HEX64, changeId) || !tag(event, "h")) return null;
  try {
    const value = JSON.parse(event.content);
    const ci = plainFieldOf(value, "ci");
    if (!isPlainObject(value) || value.version !== 1 || value.changeId !== changeId ||
      typeof value.repo !== "string" || !value.repo || value.repo.length > 512 ||
      !matching(COMMIT, value.headSha) || !isPlainObject(ci) || !isCiState(ci.state)) return null;
    const tasks = list(ci.tasks).slice(0, 200).map((task): CiTask => {
      const state = plainFieldOf(task, "state");
      const logUrl = plainFieldOf(task, "logUrl");
      const startedAt = plainFieldOf(task, "startedAt");
      const endedAt = plainFieldOf(task, "endedAt");
      return {
        name: boundedString(plainFieldOf(task, "name"), 200),
        state: isTaskState(state) ? state : "indeterminate",
        detail: boundedString(plainFieldOf(task, "detail"), 4000),
        reusedFrom: boundedString(plainFieldOf(task, "reusedFrom"), 200),
        logExcerpt: boundedString(plainFieldOf(task, "logExcerpt"), 8000),
        logUrl: matching(/^https:\/\//, logUrl) ? logUrl : "",
        startedAt: typeof startedAt === "string" ? startedAt : null,
        endedAt: typeof endedAt === "string" ? endedAt : null,
      };
    }).filter((task) => task.name);
    const gates = list(value.gates).slice(0, 50).map((gate) => {
      const state = plainFieldOf(gate, "state");
      return {
        id: boundedString(plainFieldOf(gate, "id"), 100),
        state: isGateState(state) ? state : "waiting",
        reason: boundedString(plainFieldOf(gate, "reason"), 1000),
      };
    }).filter((gate) => gate.id);
    const mergeState = plainFieldOf(value.merge, "state");
    const requestedBy = plainFieldOf(value.merge, "requestedBy");
    const mergeSha = plainFieldOf(value.merge, "mergeSha");
    const requestHeadSha = plainFieldOf(value.merge, "requestHeadSha");
    const merge = {
      state: isMergeState(mergeState) ? mergeState : "none",
      requestedBy: matching(HEX64, requestedBy) ? requestedBy.toLowerCase() : null,
      mergeSha: matching(COMMIT, mergeSha) ? mergeSha : null,
      requestHeadSha: matching(COMMIT, requestHeadSha) ? requestHeadSha : null,
      reason: boundedString(plainFieldOf(value.merge, "reason"), 4000),
    };
    return {
      id: event.id,
      signer: event.pubkey.toLowerCase(),
      createdAt: event.created_at,
      channelId: tag(event, "h"),
      changeId,
      repo: value.repo,
      headSha: value.headSha,
      ci: {
        state: ci.state,
        runId: boundedString(ci.runId, 200),
        updatedAt: boundedString(ci.updatedAt, 100),
        tasks,
      },
      gates,
      merge,
    };
  } catch { return null; }
}

/** A change status for one review: whether it reports an earlier head (statusForReview). */
export type ReviewStatus = ChangeStatus & Readonly<{ stale: boolean }>;

export function statusForReview(events: readonly SignedEvent[], review: Readonly<{ id: string; channelId: string | null; commit: string }>, trustedPubkeys: ReadonlySet<string> | readonly string[] | null | undefined): ReviewStatus | null {
  const records = events.map((event) => parseChangeStatus(event, trustedPubkeys))
    .filter((record): record is ChangeStatus => record?.changeId === review.id && record.channelId === review.channelId)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
  const record = records[0] ?? null;
  return record ? { ...record, stale: record.headSha !== review.commit } : null;
}
