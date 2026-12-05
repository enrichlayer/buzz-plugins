export const CHANGE_STATUS_TYPE = "enrichlayer.change_status.v1";
export const SERVICE_CONFIG_TYPE = "enrichlayer.service_keys.v1";
export const SERVICE_CONFIG_STORAGE = "enrichlayer.review.service-keys.dev.v1";
// No service or rotation authority is trusted by default.
export const SERVICE_ROOT_KEYS = [];
export const SERVICE_KEY_CHANNEL = null;
export const SERVICE_KEYS = [];
const CI_STATES = new Set(["queued", "running", "passed", "failed", "cancelled", "interrupted"]);
const TASK_STATES = new Set(["would_execute", "reused", "blocked", "executed", "passed", "failed", "refused", "cancelled", "indeterminate"]);
const MERGE_STATES = new Set(["none", "requested", "merged", "refused"]);

function boundedString(value, maximum, fallback = "") {
  return typeof value === "string" && value.length <= maximum ? value : fallback;
}

function serviceKeyList(value) {
  if (!Array.isArray(value) || value.length > 64) return null;
  const keys = [...new Set(value.map((key) => typeof key === "string" ? key.toLowerCase() : ""))];
  return keys.every((key) => HEX64.test(key)) ? keys : null;
}

// Configuration is trusted only from a root key shipped by the team release.
// The artifact's own service list cannot promote itself into a root of trust.
export function serviceKeyConfig(event, rootPubkeys) {
  const roots = new Set((rootPubkeys ?? []).map((key) => key.toLowerCase()));
  if (event?.kind !== 45010 || !roots.has(event.pubkey?.toLowerCase()) ||
    tag(event, "type") !== SERVICE_CONFIG_TYPE || !HEX64.test(event.id ?? "")) return null;
  try {
    const value = JSON.parse(event.content);
    const servicePubkeys = serviceKeyList(value?.servicePubkeys);
    if (value?.version !== 1 || !servicePubkeys) return null;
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
function directServiceKeys(value) {
  if (!Array.isArray(value) || value.length > 64) return [];
  const keys = value
    .filter((key) => typeof key === "string" && HEX64.test(key))
    .map((key) => key.toLowerCase());
  return [...new Set(keys)];
}

export function teamServiceTrust(events, rootPubkeys, directKeys = []) {
  const direct = directServiceKeys(directKeys);
  if (!Array.isArray(rootPubkeys) || rootPubkeys.length === 0) {
    return direct.length > 0 ? new Set(direct) : null;
  }
  const current = (events ?? [])
    .map((event) => serviceKeyConfig(event, rootPubkeys))
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const keys = new Set(current?.servicePubkeys ?? []);
  for (const key of direct) keys.add(key);
  return keys;
}

// Per-device development configuration is never mistaken for team trust.
export function serviceKeyOverride(storage) {
  try {
    const value = JSON.parse(storage.getItem(SERVICE_CONFIG_STORAGE) ?? "null");
    if (!value || value.development !== true) return null;
    const rootPubkeys = serviceKeyList(value.rootPubkeys);
    const servicePubkeys = serviceKeyList(value.servicePubkeys);
    if (!rootPubkeys || !servicePubkeys || typeof value.channelId !== "string" || value.channelId.length > 128) return null;
    return { development: true, channelId: value.channelId, rootPubkeys, servicePubkeys };
  } catch { return null; }
}

export function parseChangeStatus(event, trustedPubkeys) {
  const trusted = trustedPubkeys instanceof Set ? trustedPubkeys : new Set(trustedPubkeys ?? []);
  if (event?.kind !== 45010 || !HEX64.test(event.id ?? "") ||
    !trusted.has(event.pubkey?.toLowerCase()) || tag(event, "type") !== CHANGE_STATUS_TYPE ||
    !HEX64.test(tag(event, "root") ?? "") || !tag(event, "h")) return null;
  try {
    const value = JSON.parse(event.content);
    if (value?.version !== 1 || value.changeId !== tag(event, "root") ||
      typeof value.repo !== "string" || !value.repo || value.repo.length > 512 ||
      !COMMIT.test(value.headSha ?? "") || !CI_STATES.has(value.ci?.state)) return null;
    const tasks = (Array.isArray(value.ci.tasks) ? value.ci.tasks : []).slice(0, 200).map((task) => ({
      name: boundedString(task?.name, 200),
      state: TASK_STATES.has(task?.state) ? task.state : "indeterminate",
      detail: boundedString(task?.detail, 4000),
      reusedFrom: boundedString(task?.reusedFrom, 200),
      logExcerpt: boundedString(task?.logExcerpt, 8000),
      logUrl: /^https:\/\//.test(task?.logUrl ?? "") ? task.logUrl : "",
      startedAt: typeof task?.startedAt === "string" ? task.startedAt : null,
      endedAt: typeof task?.endedAt === "string" ? task.endedAt : null,
    })).filter((task) => task.name);
    const gates = (Array.isArray(value.gates) ? value.gates : []).slice(0, 50).map((gate) => ({
      id: boundedString(gate?.id, 100),
      state: ["pass", "fail", "waiting"].includes(gate?.state) ? gate.state : "waiting",
      reason: boundedString(gate?.reason, 1000),
    })).filter((gate) => gate.id);
    const merge = {
      state: MERGE_STATES.has(value.merge?.state) ? value.merge.state : "none",
      requestedBy: HEX64.test(value.merge?.requestedBy ?? "") ? value.merge.requestedBy.toLowerCase() : null,
      mergeSha: COMMIT.test(value.merge?.mergeSha ?? "") ? value.merge.mergeSha : null,
      requestHeadSha: COMMIT.test(value.merge?.requestHeadSha ?? "") ? value.merge.requestHeadSha : null,
      reason: boundedString(value.merge?.reason, 4000),
    };
    return {
      id: event.id,
      signer: event.pubkey.toLowerCase(),
      createdAt: event.created_at,
      channelId: tag(event, "h"),
      changeId: value.changeId,
      repo: value.repo,
      headSha: value.headSha,
      ci: {
        state: value.ci.state,
        runId: boundedString(value.ci.runId, 200),
        updatedAt: boundedString(value.ci.updatedAt, 100),
        tasks,
      },
      gates,
      merge,
    };
  } catch { return null; }
}

export function statusForReview(events, review, trustedPubkeys) {
  const records = events.map((event) => parseChangeStatus(event, trustedPubkeys))
    .filter((record) => record?.changeId === review.id && record.channelId === review.channelId)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
  const record = records[0] ?? null;
  return record ? { ...record, stale: record.headSha !== review.commit } : null;
}
