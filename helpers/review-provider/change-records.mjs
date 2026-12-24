// Change review records for the Reviews plugin (DEV-18844): what `el-git factory change review` recorded for one jj
// change, or for every change of a Factory workspace. Two GETs to the Workbench service and nothing else. The token
// stays in this process: it is never in an answer, an error message or a process argument.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const API = "/control-panel/api/workbench/changes/";
/** Factory workspace ids and jj change ids (Tools cli/shared-contracts/src/change-review.ts). Both are path-safe. */
const WORKSPACE = /^[0-9a-f]{64}$/;
const CHANGE = /^[k-z]{12,64}$/;
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;
const NAMES = ["EL_VE_SANDBOX_BRIDGE_URL", "EL_VE_SANDBOX_BRIDGE_TOKEN"];

/** A failure the page explains by its `code`. */
export class ChangeRecordRefusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const refuse = (code, message) => { throw new ChangeRecordRefusal(code, message); };

async function vault(name) {
  try {
    const { stdout } = await promisify(execFile)("el-vault", ["read", name], { timeout: 120000, killSignal: "SIGKILL" });
    if (stdout.trim()) return stdout.trim();
  } catch { /* Its own message is not repeated: the page says what to do. */ }
  return refuse("credentials", "Vault did not give this computer access to change records.");
}

/** The service's address and token: both from the environment, or both from Vault. */
export async function serviceAccess(env = process.env, read = vault) {
  const given = NAMES.map(name => env[name]?.trim());
  if (Boolean(given[0]) !== Boolean(given[1])) refuse("credentials", NAMES.join(" and ") + " must be set together.");
  const [address, token] = given[0] ? given : await Promise.all(NAMES.map(name => read(name)));
  const base = address.replace(/\/+$/, "");
  if (!(URL.canParse(base) && (base.startsWith("https://") || LOCAL.test(base)))) refuse("credentials", "The change record service has no HTTPS address.");
  return { base, token };
}

/** What the workspace list shows of a record, and what its verdict is worked out from. */
function summary(record) {
  const { workspaceId, change, repo, updatedAt, verdictSource, authorDecision, diffIdentity, checks, review, findings } = record;
  return { workspaceId, change, repo, updatedAt, verdictSource, authorDecision,
    diffIdentity: { diffHash: diffIdentity?.diffHash },
    checks: checks && { status: checks.status, diffHash: checks.diffHash },
    review: review && { diffHash: review.diffHash, verdict: review.verdict },
    findings: findings?.map(({ severity, disposition }) => ({ severity, disposition })) };
}

/** Answers `change` (one record, null when none is recorded) and `changes` (a workspace's records, summarised). */
export async function changeRecords(req, { access = serviceAccess, fetchImpl = fetch } = {}) {
  const { workspace, change } = req, one = req.action === "change";
  if (typeof workspace !== "string" || !WORKSPACE.test(workspace) || (one && !(typeof change === "string" && CHANGE.test(change)))) {
    refuse("request", "Name a Factory workspace id and a jj change id.");
  }
  const { base, token } = await access();
  let response, text;
  try {
    // A redirect is a sign-in page: following it would send the token to another address.
    response = await fetchImpl(base + API + workspace + (one ? "/" + change : ""), { method: "GET", redirect: "manual",
      headers: { authorization: "Bearer " + token, accept: "application/json" }, signal: AbortSignal.timeout(30000) });
    text = await response.text();
  } catch { refuse("unreachable", "The change record service did not answer."); }
  if ([401, 403].includes(response.status) || (response.status >= 300 && response.status < 400)) {
    refuse("forbidden", "The change record service refused this computer's access.");
  }
  let body;
  try { body = JSON.parse(text); } catch { /* Not the service's JSON: refused below. */ }
  // Only the service's own answer means that nothing is recorded; any other 404 is a wrong address.
  if (one && response.status === 404 && body?.error === "not-found") return { workspace, change, record: null };
  if (!response.ok) refuse("unreachable", "The change record service answered " + response.status + ".");
  if (one) {
    if (body?.workspaceId !== workspace || body.change?.changeId !== change) refuse("unexpected", "The service answered with another record.");
    return { workspace, change, record: body };
  }
  if (body?.workspaceId !== workspace || !Array.isArray(body.changes)) refuse("unexpected", "The service did not answer with this workspace's records.");
  return { workspace, changes: body.changes.map(summary) };
}
