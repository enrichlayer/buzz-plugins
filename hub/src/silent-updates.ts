import type { Host } from "@buzz/author";
import type { SilentResult, SilentRun, Version } from "./types";
import { fetchRelease, isMac, parseApplyOutput, parseSums, silentProblem, updateOffer } from "./approve";
import { buzzodzAsset, fallbackBuzzodzVersion, meetsMinimum, parseBuzzVersions, runningBuzzVersion } from "./buzz-versions";
import { SELF_ID, UPDATE_FAILED } from "./catalog";
import { errText } from "./diagnostics";
import { ageText } from "./format";
import { bytesHex, sha256, verifyDetached } from "./signatures";
import { BUZZ_VERSIONS_ASSET, MIN_BUZZ, POLICY_MARKER, POLICY_TAG, RELEASES, SILENT_EXIT, SILENT_POLL_MS, SILENT_RUN_LIMIT_MS, SILENT_SETTLE_MS, SILENT_SIGNER, SILENT_SOURCE, SUMS_MARKER } from "./silent-constants";
import { sameRevision } from "./update-state";
import { compareVersions, validAnyVersion, validSemver } from "./versions";
import { isObject } from "./standard/json";

/** This EL Hub's version, from the version block the build puts first in plugin.js (scripts/build-plugins.mjs bannerFor). */
declare const VERSION: string;

/** What runSilentUpdate keeps for EL Hub's lifetime (see there); cleared when the signer changes. */
export interface SilentCache {
  [key: string]: unknown;
  signer?: string;
  policy?: { tag: string; sha256: string; sigSha: string };
  version?: string | null;
  machine?: string | null;
  binaries?: Record<string, string>;
}

/** What runSilentUpdate reads (see there). */
export interface SilentRunInput {
  host: Host | undefined;
  runtime?: Window;
  nav?: Readonly<{ userAgent?: string; platform?: string }>;
  log?: (line: string) => void;
  signer?: string;
  policyTag?: string;
  cache?: SilentCache;
  unchanged?: (run: { policySha: string }) => boolean;
}

/** id → installed revision (or null) after an applied run, for the plugins it reported in one state. */
export type PinRevisions = Record<string, string | null>;

/** The last applied run's verdicts (updaterVerdicts). */
export interface UpdaterVerdicts {
  current: PinRevisions;
  behind: PinRevisions;
}

/** One plugin an applied run left behind (silentRetry). */
export interface RetryEntry {
  revision: string | null;
  since: number;
  failed: boolean;
  plain: number;
  held: boolean;
}

/** silentRetry's answer: the plugins left behind under a policy, and when the next run is due (null: none). */
export interface SilentRetry {
  policySha: string | undefined;
  behind: Record<string, RetryEntry>;
  due: number | null;
}

/** One OS notification for a silent run (updateNotifications). */
export interface UpdateNote {
  kind: string;
  ids: string[];
  body: string;
}

/** The part of a run's result a CHECK_RESULT_KEY record keeps (checkRecordResult). */
export type CheckedResult = Pick<SilentResult, "outcome"> & Partial<Pick<SilentResult, "reason" | "problem" | "unsupported" | "policyInstalled" | "output">>;

/** A CHECK_RESULT_KEY record as this or another EL Hub version stored it: { at, version, endedAt?, result? }. */
export interface CheckRecord {
  at?: unknown;
  version?: unknown;
  endedAt?: unknown;
  result?: CheckedResult | null;
}

/** requestUpdates' answer, as Set me up reads it (updateStepOutcome). */
export interface UpdateRequestOutcome {
  note: string;
  result: string;
  waits: boolean;
}

/**
 * One silent update run. host: Buzz's host service; log(line) collects Diagnostics. cache: an object kept
 * for EL Hub's lifetime so a run does as little as possible: the Buzz version and machine, each buzzodz
 * release's verified SHA256SUMS entry, and the last verified policy (its SHA-256 and its signature's).
 * The policy is downloaded every run (that is how a new one is seen); its signature is downloaded and
 * checked again only when the policy's SHA-256 changed. unchanged({ policySha }) is asked once the policy
 * checks out: true ends the run there as "unchanged", with no buzzodz work (the 5-minute check). The
 * updater keeps its own copies on disk and downloads a file only when its signed SHA-256 differs. Resolves
 * { outcome: "applied" | "unchanged" | "skipped" | "failed", reason?, problem?, output?, policySha?, via? }; never
 * throws. via: the older Buzz version whose buzzodz ran because this Buzz version has no release (yet). On a Buzz
 * below MIN_BUZZ, or one whose version cannot be read, only the policy is downloaded and checked, nothing runs:
 * the run fails with `unsupported`. Any other failed run has a problem (see SILENT_PROBLEMS): "download" (GitHub could not be
 * reached or a file is missing), "signature" (a file failed its signature or SHA-256 check), "pending" (the
 * older buzzodz refused this newer Buzz until its own is published) or "updater" (the updater or buzzodz stopped).
 */
export async function runSilentUpdate({ host, runtime = globalThis.window, nav = globalThis.navigator, log = () => {}, signer = SILENT_SIGNER, policyTag = POLICY_TAG, cache = {}, unchanged = () => false }: SilentRunInput): Promise<SilentResult> {
  // policySha once the policy checked out: a review that left a plugin as it was stays settled after a failed run.
  let verifiedSha: string | undefined;
  const fail = (reason: string, outcome: "failed" | "skipped" = "failed", problem: unknown = "updater"): SilentResult => {
    log(`${outcome}: ${reason}`);
    const sha = verifiedSha ? { policySha: verifiedSha } : {};
    return outcome === "failed" ? { outcome, reason, problem, ...sha } : { outcome, reason, ...sha };
  };
  let policySha: string | undefined;
  try {
    if (!isMac(nav)) return fail("not macOS", "skipped");
    if (typeof host?.spawn !== "function" || typeof host?.runCommand !== "function" || typeof host?.request !== "function") return fail("this Buzz has no process host", "skipped");
    // Defined once host is known to have request (they run only from here on).
    const download = (url: string, what = (e: unknown) => errText(e)) => fetchRelease(host, url).catch((e: unknown) => { throw Object.assign(new Error(what(e)), { problem: "download" }); });
    // The catalog of supported Buzz versions (parseBuzzVersions), or undefined when it cannot be read.
    const catalog = () => fetchRelease(host, `${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`).then(parseBuzzVersions).catch(() => undefined);
    if (cache.signer !== signer) { for (const k of Object.keys(cache)) delete cache[k]; cache.signer = signer; }
    const policy = await download(`${RELEASES}${policyTag}/managed-plugins.json`, (e) => `policy: ${errText(e)}`);
    policySha = bytesHex(await sha256(policy));
    let sigSha = cache.policy?.tag === policyTag && cache.policy?.sha256 === policySha ? cache.policy.sigSha : null;
    if (!sigSha) {
      const policySig = await download(`${RELEASES}${policyTag}/managed-plugins.json.sig`, (e) => `policy is unsigned (${errText(e)})`);
      const policyOk = await verifyDetached(policy, policySig, POLICY_MARKER, signer);
      if (!policyOk.ok) return fail(`policy: ${policyOk.reason}`, "failed", "signature");
      let parsed: unknown;
      try { parsed = JSON.parse(policy); } catch { return fail("policy is not JSON", "failed", "signature"); }
      if (!isObject(parsed) || parsed.version !== 2 || parsed.source !== SILENT_SOURCE) return fail("policy is not Enrich Layer's version 2 policy", "failed", "signature");
      sigSha = bytesHex(await sha256(policySig));
      cache.policy = { tag: policyTag, sha256: policySha, sigSha };
    }
    verifiedSha = policySha;
    // Below MIN_BUZZ (or unreadable, or not a release version): no updater runs and no buzzodz is downloaded;
    // Update is the path. After the policy check, so a settled review (keyed by its SHA-256) stays settled.
    cache.version ??= await runningBuzzVersion(runtime);
    const version = cache.version;
    const shown = typeof version === "string" ? version.trim().slice(0, 40) : undefined;
    if (!meetsMinimum(version)) {
      delete cache.version;
      const reason = `automatic updates need Buzz ${MIN_BUZZ} or newer (Buzz ${shown ?? "version unreadable"})`;
      log(`failed: ${reason}`);
      return { outcome: "failed", reason, policySha, unsupported: shown ? { version: shown } : {} };
    }
    if (unchanged({ policySha })) return { outcome: "unchanged", policySha };
    cache.machine ??= await host.runCommand("machine");
    let asset = buzzodzAsset(version, cache.machine);
    if (!asset) {
      const machine = String(cache.machine ?? "unreadable").trim().slice(0, 40);
      delete cache.machine;
      return fail(`unknown machine (${machine})`, "failed", "stuck");
    }
    const buzzVersion = version;
    log(`Buzz ${buzzVersion}: ${asset.name}`);
    cache.binaries ??= {};
    let binary: string | undefined = cache.binaries[asset.name];
    // via: the older Buzz version whose buzzodz runs because buzzodz-v<buzzVersion> does not exist (yet). Not
    // cached: every run tries the exact release first.
    let via: string | undefined, missing: string | undefined, sums: string | undefined;
    if (!binary) {
      try {
        sums = await fetchRelease(host, `${RELEASES}${asset.tag}/SHA256SUMS`);
      } catch (e) {
        missing = `no buzzodz for Buzz ${buzzVersion} (${errText(e)})`;
        if (!/HTTP 404/.test(errText(e))) throw Object.assign(new Error(missing), { problem: "download" });
        const supported = await catalog();
        via = supported && fallbackBuzzodzVersion(buzzVersion, supported);
        if (!via) return fail(supported ? `${missing}; no older buzzodz from ${MIN_BUZZ} up` : `${missing}; ${BUZZ_VERSIONS_ASSET} unreadable`, "failed", "download");
        asset = buzzodzAsset(via, cache.machine);
        // Never null: via is a supported version, which has buzzodzAsset's grammar, on the machine read above.
        if (!asset) throw new Error(`no buzzodz asset for Buzz ${via}`);
        log(`Buzz ${buzzVersion}: no buzzodz yet, using buzzodz-v${via}`);
        binary = cache.binaries[asset.name];
        if (!binary) sums = await download(`${RELEASES}${asset.tag}/SHA256SUMS`, (e) => `SHA256SUMS of buzzodz-v${via}: ${errText(e)}`);
      }
    }
    if (!binary) {
      // Never undefined here: without a cached binary, SHA256SUMS was downloaded above (or the run ended).
      if (sums === undefined) throw new Error("no SHA256SUMS");
      const sumsSig = await download(`${RELEASES}${asset.tag}/SHA256SUMS.sig`, (e) => `SHA256SUMS is unsigned (${errText(e)})`);
      const sumsOk = await verifyDetached(sums, sumsSig, SUMS_MARKER, signer);
      if (!sumsOk.ok) return fail(`SHA256SUMS: ${sumsOk.reason}`, "failed", "signature");
      binary = parseSums(sums).get(asset.name);
      if (!binary) return fail(`SHA256SUMS lists no ${asset.name}`, "failed", "signature");
      cache.binaries[asset.name] = binary;
    }
    const output: string[] = [];
    const proc = await host.spawn("apply-updates", {
      args: [policySha, sigSha, asset.name, binary, asset.tag, policyTag],
      onStdout: (t) => { output.push(String(t)); },
      onStderr: (t) => { output.push(String(t)); },
    });
    try { await proc.end?.(); } catch {}
    let limit: ReturnType<typeof setTimeout> | undefined;
    const code = await Promise.race([proc.exited, new Promise<"hung">((resolve) => { limit = setTimeout(() => resolve("hung"), SILENT_RUN_LIMIT_MS); })])
      .finally(() => clearTimeout(limit));
    if (code === "hung") {
      try { proc.kill?.(); } catch {}
      return fail(`the updater did not finish within ${SILENT_RUN_LIMIT_MS / 60000} minutes`, "failed", "hung");
    }
    const text = output.join("").slice(-8000);
    for (const line of text.split("\n").filter((l) => /^(Status|Ignored|Not signed|Could not|Error|Updated|Installed)/.test(l.trim())).slice(0, 16)) log(line.trim());
    if (code === 75) return fail(SILENT_EXIT[75], "skipped");
    // A download that no longer matches (65) may be a replaced release: verify everything afresh next time.
    if (code === 65) { delete cache.binaries; delete cache.policy; }
    // An older buzzodz refuses a newer Buzz's data it does not know before it writes anything (README "Silent
    // updates"): this Buzz waits for its own buzzodz.
    if (via && code === 70) return fail(`${missing}; buzzodz-v${via} failed on it (${SILENT_EXIT[70]})`, "failed", "pending");
    // code is a number here (null: no exit code); Number(null) is 0, which, like "null", is no key of either table.
    const exitProblem: Readonly<Partial<Record<number, string>>> = { 64: "stuck", 65: "signature", 69: "download", 71: "stuck" };
    if (code !== 0 && code !== 66) return fail(`exit ${code}: ${SILENT_EXIT[Number(code)] ?? "updater failed"}`, "failed", exitProblem[Number(code)] ?? "updater");
    if (/Not signed by the build's policy signer/.test(text)) return fail("buzzodz did not accept the policy signature", "failed", "signature");
    if (code === 66) log(SILENT_EXIT[66]);
    log(/Ignored:/.test(text) ? "applied, with ignored entries (see above)" : "applied");
    // policyInstalled: Buzz's own copy of the policy is now ours, so its Settings offers Review update for
    // whatever it held back. Not after 66 (another organization's policy stays in place).
    return { outcome: "applied", output: text, policySha, buzzVersion, ...(via ? { via } : {}), policyInstalled: code === 0 };
  } catch (e) {
    return fail(errText(e), "failed", (isObject(e) ? e.problem : undefined) ?? "updater");
  }
}

/**
 * id → installed revision (or null) for each plugin in ids an applied updater run reported at the team policy's
 * pin: "installed, current" or just updated to it. revisions: installed revisions read after the run; a plugin
 * whose revision later differs is no longer known to be at the pin (atPolicyPin).
 */
export function policyPinRevisions(result: SilentResult | null | undefined, ids: readonly string[], revisions: Readonly<PinRevisions> | undefined): PinRevisions {
  if (result?.outcome !== "applied") return {};
  const run = parseApplyOutput(result.output, ids);
  return Object.fromEntries([...run.current, ...run.updated].map((id) => [id, revisions?.[id] ?? null]));
}
/** True when a silent run's result says this Buzz cannot run the updater at all (not one that may succeed later). */
export const updaterCannotRun = (result: SilentResult | null | undefined) => !!result?.unsupported || (result?.outcome === "skipped" && !/in progress/.test(result?.reason ?? ""));

/** True when id is at the policy pin per policyPinRevisions and its installed revision has not changed since. */
export const atPolicyPin = (pinned: Readonly<PinRevisions> | null | undefined, id: string, revision: string | null | undefined) => Object.hasOwn(pinned ?? {}, id) && (pinned?.[id] ?? null) === (revision ?? null);

/**
 * The last applied updater run's verdicts: { current, behind }, each id → installed revision (or null) read after
 * the run. current: at the policy's pin (policyPinRevisions); behind: still "installed, update available" (held
 * for review) or "Could not apply". Plugins the run did not report (another source, not installed) are in neither.
 */
export function updaterVerdicts(result: SilentResult | null | undefined, ids: readonly string[], revisions: Readonly<PinRevisions> | undefined): UpdaterVerdicts {
  if (result?.outcome !== "applied") return { current: {}, behind: {} };
  const run = parseApplyOutput(result.output, ids);
  return {
    current: policyPinRevisions(result, ids, revisions),
    behind: Object.fromEntries([...run.needsOk, ...run.failed].map((id) => [id, revisions?.[id] ?? null])),
  };
}
/** "current" | "available" | undefined for id at revision under updaterVerdicts; none once its revision changed. */
export function updaterVerdictOf(verdicts: UpdaterVerdicts | null | undefined, id: string, revision: string | null | undefined) {
  if (atPolicyPin(verdicts?.current, id, revision)) return "current";
  return atPolicyPin(verdicts?.behind, id, revision) ? "available" : undefined;
}

// The last updater verdict per plugin, kept across restarts so a row shows its badge in the first frame instead
// of waiting for the first run: { update, policySha, version } with the version the plugin announced then. It
// stands until a run of this EL Hub replaces it, and never for another policy or another announced version.
export const UPDATER_VERDICT_KEY_PREFIX = "enrichlayer.hub.updater-verdict:";

/** Saves each id's verdict (updaterVerdictOf) from an applied run, removing ids without one. Never throws. */
export function saveUpdaterVerdicts({ verdicts, ids, revisions, policySha, versionOf, storage = globalThis.localStorage }: {
  verdicts: UpdaterVerdicts; ids: readonly string[]; revisions: Readonly<PinRevisions>; policySha: string | undefined; versionOf: (id: string) => Version | undefined; storage?: Storage;
}) {
  for (const id of ids) {
    const update = updaterVerdictOf(verdicts, id, revisions?.[id]);
    try {
      if (update) storage?.setItem(UPDATER_VERDICT_KEY_PREFIX + id, JSON.stringify({ update, policySha: policySha ?? null, version: versionOf(id) ?? null }));
      else storage?.removeItem(UPDATER_VERDICT_KEY_PREFIX + id);
    } catch {}
  }
}

/**
 * The saved verdict for id ("current" | "available") when it was for the version the plugin announces now and,
 * once a run has read the policy (policySha), for that policy; else undefined. Never throws.
 */
export function readSavedVerdict(id: string, { version, policySha }: { version: Version | undefined; policySha: string | null | undefined }, storage: Storage | undefined = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(UPDATER_VERDICT_KEY_PREFIX + id) ?? "null");
    // A saved verdict is an object; anything else (a primitive) has none of its fields.
    const saved = isObject(parsed) ? parsed : null;
    if (saved?.update !== "current" && saved?.update !== "available") return undefined;
    if ((saved.version ?? null) !== (validAnyVersion(version) ?? null)) return undefined;
    if (policySha && saved.policySha !== policySha) return undefined;
    return saved.update;
  } catch { return undefined; }
}

/**
 * True when the 5-minute check can stop after the policy download: the policy is the one the last applied
 * run used, every team plugin's installed revision is still what it was after that run, and that run left
 * no plugin behind that is due for another try (last.retry, from silentRetry; due within half a check of now).
 * last: { policySha, revisions, retry? } from the last applied run, or null (then a run always applies).
 */
export function silentUnchanged({ last, policySha, revisions, now = Date.now() }: {
  last: Readonly<{ policySha?: string; revisions: Readonly<PinRevisions>; retry?: SilentRetry }> | null; policySha: string; revisions: Readonly<PinRevisions>; now?: number;
}) {
  if (!last || last.policySha !== policySha || JSON.stringify(last.revisions) !== JSON.stringify(revisions)) return false;
  const due = last.retry?.due;
  return !(typeof due === "number" && Number.isFinite(due) && now >= due - SILENT_POLL_MS / 2);
}

export const SILENT_RETRY_FAST_MS = 30 * 60 * 1000; // a plugin that keeps failing is retried at every 5-minute check this long
export const SILENT_RETRY_SLOW_MS = 30 * 60 * 1000; // then at most this often
export const SILENT_RETRY_PLAIN = 3; // retries for a plain "update available" before it counts as held for review

/**
 * Which team plugins an applied run left behind for a reason that can heal, and when the 5-minute check runs
 * the updater again. result: the applied run (output, policySha); revisions: installed revisions after it;
 * at: when it started; prev: this function's last answer. Resolves { policySha, behind: { id: { revision,
 * since, plain, held } }, due } (due: epoch ms, null when nothing is left to retry).
 * - "Could not apply" (a fetch failure, e.g. a commit pushed seconds before), or an installed plugin missing
 *   from a run that printed the plugin list: retried at every check for SILENT_RETRY_FAST_MS since it was
 *   first left behind, then every SILENT_RETRY_SLOW_MS, for as long as the policy and its revision stay.
 * - "installed, update available" with no "Could not apply": buzzodz prints no separate marker for an update it
 *   holds for review (host access or publisher changed), and a race (the plugin or policy changed during the
 *   fetch) prints the same line. So it is retried SILENT_RETRY_PLAIN times (next check, the one after, then
 *   SILENT_RETRY_SLOW_MS later); still behind after that, it is held: settled, never retried again.
 * A new policy, or a new installed revision for a plugin, starts that plugin afresh.
 */
export function silentRetry({ prev, result, ids, revisions, at }: {
  prev: SilentRetry | undefined; result: SilentResult | null | undefined; ids: readonly string[]; revisions: Readonly<PinRevisions> | undefined; at: number;
}): SilentRetry {
  const parsed = parseApplyOutput(result?.output, ids);
  const lines = String(result?.output ?? "").split("\n").map((l) => /^([a-z0-9._-]+)\s+(?:not installed|installed)\b/i.exec(l.trim())?.[1]).filter(Boolean);
  const listed = new Set(lines);
  const behind: Record<string, RetryEntry> = {};
  for (const id of ids) {
    const revision = revisions?.[id] ?? null;
    const failed = parsed.failed.includes(id) || (lines.length > 0 && revision !== null && !listed.has(id));
    const plain = !failed && parsed.needsOk.includes(id);
    if (!failed && !plain) continue;
    const old = prev?.policySha === result?.policySha ? prev?.behind?.[id] : undefined;
    const same = !!old && (old.revision === revision || sameRevision(old.revision, revision));
    const tries = (same ? old.plain : 0) + (plain ? 1 : 0);
    behind[id] = { revision, since: same ? old.since : at, failed, plain: tries, held: plain && tries > SILENT_RETRY_PLAIN };
  }
  // at: the next check (polls are SILENT_POLL_MS apart, so never a tight loop).
  const dues = Object.values(behind).filter((b) => !b.held).map((b) => b.failed
    ? (at - b.since < SILENT_RETRY_FAST_MS ? at : at + SILENT_RETRY_SLOW_MS)
    : (b.plain < SILENT_RETRY_PLAIN ? at : at + SILENT_RETRY_SLOW_MS));
  return { policySha: result?.policySha, behind, due: dues.length ? Math.min(...dues) : null };
}

export const NEEDS_OK_KEY = "enrichlayer.hub:needsOk";
export const NEEDS_OK_GAP_MS = 24 * 60 * 60 * 1000;
/** Whether a notification kept as sent at `at` (epoch ms) went out within NEEDS_OK_GAP_MS: EL Hub's once-a-day rule. */
export const notifiedWithinADay = (at: unknown, now: number) => { const t = Number(at); return Number.isFinite(t) && t <= now && now - t < NEEDS_OK_GAP_MS; };

/**
 * The OS notifications for one silent run, and the updated "needs your OK" times (id → epoch ms).
 * result: runSilentUpdate's; names: id → display name; outdated: ids EL Hub shows as out of date;
 * lastNeedsOk: earlier times. "Team plugins updated: …" after every applied run that moved a plugin
 * (informational); "<plugin> needs your OK: Settings → Plugins → <plugin> → Review update" only for a plugin
 * the run's own output says Buzz left for review, and only when the run installed our policy (Buzz's
 * Settings then offers it); a plugin the run "Could not apply" gets its own note (Update's review still works).
 * A failed run notifies only when the person has something to do (a Buzz below MIN_BUZZ: each out-of-date
 * plugin waits for Update); failures EL Hub retries by itself stay quiet (the page says why). At most once a day per plugin. Nothing when nothing changed, and
 * nothing for a run that was skipped (not macOS, another run in progress).
 */
export function updateNotifications({ result, names = {}, outdated = [], lastNeedsOk = {}, now, quiet = [] }: {
  result: SilentResult | null | undefined; names?: Readonly<Record<string, string>>; outdated?: string[]; lastNeedsOk?: Readonly<Record<string, unknown>>; now: number; quiet?: readonly string[];
}) {
  const notes: UpdateNote[] = [];
  const label = (ids: readonly string[]) => ids.map((id) => names[id] ?? id).join(", ");
  let kind = "needs-ok";
  let due: string[] = [];
  let notApplied: string[] = []; // the run's "Could not apply" plugins: Update's review still works for them
  let body = (ids: readonly string[]) => ids.length === 1
    ? `${label(ids)} needs your OK: open EL Hub and choose Update, then approve it in Buzz's review`
    : `${label(ids)} need your OK: open EL Hub and choose Update all, then approve each in Buzz's review`;
  if (result?.outcome === "applied") {
    const parsed = parseApplyOutput(result.output, Object.keys(names));
    if (parsed.updated.length) notes.push({ kind: "updated", ids: parsed.updated, body: `Team plugins updated: ${label(parsed.updated)}` });
    due = result.policyInstalled === false ? [] : parsed.needsOk;
    notApplied = parsed.failed;
  } else if (result?.outcome === "failed" && result.unsupported) {
    // No updater below MIN_BUZZ, for as long as it stays on it: each out-of-date plugin waits for one approval.
    due = outdated;
    body = (ids: readonly string[]) => `${ids.length === 1 ? "An update for" : "Updates for"} ${label(ids)} ${ids.length === 1 ? "is" : "are"} waiting for your approval: open EL Hub and choose Update${ids.length === 1 ? "" : " all"}`;
  } else if (result?.outcome === "failed" && silentProblem(result)?.act) {
    kind = "not-updated";
    due = outdated;
    body = (ids: readonly string[]) => `${label(ids)} not updated: ${silentProblem(result)?.text}`;
  }
  const next: Record<string, unknown> = { ...lastNeedsOk };
  // quiet: Buzz's review already left these as they were under this policy (APPROVE_SETTLED_KEY).
  const owed = (id: string) => !quiet.includes(id) && !notifiedWithinADay(lastNeedsOk[id], now);
  due = due.filter(owed);
  if (due.length) {
    notes.push({ kind, ids: due, body: body(due) });
    for (const id of due) next[id] = now;
  }
  notApplied = notApplied.filter((id) => owed(id) && !due.includes(id));
  if (notApplied.length) {
    notes.push({ kind: "not-applied", ids: notApplied, body: notApplied.length === 1
      ? `EL Hub's updater could not install ${label(notApplied)}. Open EL Hub and choose Update, then approve it in Buzz.`
      : `EL Hub's updater could not install ${label(notApplied)}. Open EL Hub and choose Update all, then approve each in Buzz.` });
    for (const id of notApplied) next[id] = now;
  }
  return { notes, lastNeedsOk: next };
}

/**
 * Runs at most one silent update at a time. A call while one runs returns that run; with { again: true }
 * it instead returns one more run that starts when that one ends (a new candidate, or Check for updates, needs
 * a policy downloaded after the call, which the running one may not have seen). Several such calls during one
 * run share a single follow-up.
 */
export function silentUpdater<T>(run: () => T | Promise<T>) {
  let current: Promise<T> | null = null;
  let again: { promise: Promise<T>; resolve?: (value: T) => void; reject?: (reason: unknown) => void } | null = null; // { promise, resolve } of the follow-up run
  const start = (): Promise<T> => (current = Promise.resolve().then(run).finally(() => {
    current = null;
    if (again) { const next = again; again = null; start().then(next.resolve, next.reject); }
  }));
  return ({ again: more = false } = {}) => {
    if (!current) return start();
    if (!more) return current;
    if (!again) {
      let resolve: ((value: T) => void) | undefined, reject: ((reason: unknown) => void) | undefined;
      const promise = new Promise<T>((ok, no) => { resolve = ok; reject = no; });
      promise.catch(() => {}); // a caller that did not wait for it still sees nothing unhandled
      again = { promise, resolve, reject };
    }
    return again.promise;
  };
}

/**
 * Update's silent path: run the updater (run() resolves with a runSilentUpdate result) and, once it applied,
 * wait at most settleMs for outdated() (the rows still reading "available" while Buzz reloads them) to empty.
 * Resolves { done, text }: done means every row is up to date and Buzz's review is not needed.
 */
export async function silentThenSettled({ run, outdated, sleep, settleMs = SILENT_SETTLE_MS, now = Date.now, stepMs = 250 }: {
  run: () => Promise<SilentResult | null | undefined>; outdated: () => readonly string[]; sleep: (ms: number) => Promise<unknown>; settleMs?: number; now?: () => number; stepMs?: number;
}) {
  const result = await run();
  if (result?.outcome !== "applied") return { done: false, text: `${result?.outcome ?? "not run"}${result?.reason ? ` (${result.reason})` : ""}` };
  const until = now() + settleMs;
  let left = outdated();
  while (left.length && now() < until) { await sleep(stepMs); left = outdated(); }
  return left.length ? { done: false, text: `applied; still out of date: ${left.join(", ")}` } : { done: true, text: "applied" };
}

/**
 * Set me up's update step, from requestUpdates' { note, result, waits } (null: another update was running):
 * "done" once EL Hub updated it silently or Buzz's review completed, "cancelled", { waiting } when it updates
 * by itself (nothing for the person to do), else { stopped } with the note that says what to do.
 */
export function updateStepOutcome(r: UpdateRequestOutcome | null) {
  if (!r) return { stopped: "Another update is running. Choose Set me up again when it has finished." };
  if (r.result === "updated silently" || r.result === "queue completed" || r.result === "queue gone" || r.result === "approved in Buzz") return "done";
  if (r.result === "queue cancelled" || r.result === "approve cancelled") return "cancelled";
  if (r.waits) return { waiting: r.note };
  return { stopped: r.note || UPDATE_FAILED };
}

/**
 * The toolbar's "last checked" line, for EL Hub's own check (Buzz's checker is off for team plugins).
 * silent: the last run (silentLast); checkedAt: when a run last read the policy and ended applied or
 * unchanged. A later run that did not get that far says when it was and why, so "Not checked yet" only
 * shows before any run has ended.
 */
export function lastCheckText(silent: (SilentResult & { at?: number }) | null, checkedAt: number, now: number) {
  const at = Number(silent?.at);
  if (silent && Number.isFinite(at) && at > (Number(checkedAt) || 0)) {
    if (silent.unsupported) return `Not checked: automatic updates need Buzz ${MIN_BUZZ} or newer`;
    if (silent.outcome === "failed") return `Last check failed ${ageText(at, now)}: ${silentProblem(silent)?.short}`;
    if (silent.outcome === "skipped" && /not macOS/.test(silent.reason ?? "")) return "Automatic updates are macOS only";
    if (silent.outcome === "skipped" && !/in progress/.test(silent.reason ?? "")) return `Not checked ${ageText(at, now)}: this Buzz cannot run EL Hub's updater`;
  }
  return checkedAt ? `Checked ${ageText(checkedAt, now)}` : "Not checked yet";
}

/** Where Check for updates, Update and Update all record their run, so an EL Hub that replaced itself can say so. */
export const CHECK_RESULT_KEY = "enrichlayer.hub:checkResult";
/** How long the toolbar shows a run's result before it reads "Checked <age>" again. */
export const CHECK_RESULT_MS = 60 * 1000;

/** The part of a runSilentUpdate result checkResultText reads, small enough for localStorage. */
export function checkRecordResult(result: SilentResult | null | undefined) {
  if (!result || typeof result !== "object") return null;
  const keep: (keyof CheckedResult)[] = ["outcome", "reason", "problem", "unsupported", "policyInstalled", "output"];
  return Object.fromEntries(keep.filter((k) => result[k] !== undefined).map((k) => [k, result[k]]));
}

/**
 * The toolbar's line right after Check for updates, Update or Update all, or null once it no longer applies
 * (then lastCheckText). record: { at, version, endedAt?, result? } from CHECK_RESULT_KEY (version: the EL Hub
 * that started the run; result: checkRecordResult). A record from another EL Hub version means this run
 * replaced EL Hub (Buzz reloads a plugin the updater replaced, usually before the run ends). Shown for
 * CHECK_RESULT_MS after the run ended. names: id → display name for the team plugins; versionOf(id): the
 * version a plugin runs now (its announcement, else bakedVersionOf); outdated: ids still out of date.
 */
export function checkResultText({ record, now, version = VERSION, names = {}, versionOf = () => undefined, outdated = [] }: {
  record: CheckRecord | null; now: number; version?: string; names?: Readonly<Record<string, string>>; versionOf?: (id: string) => Version | undefined; outdated?: readonly string[];
}) {
  const at = Number(record?.at);
  if (!record || !Number.isFinite(at)) return null;
  const ended = Number(record.endedAt);
  const replaced = typeof record.version === "string" && record.version !== version;
  const until = Number.isFinite(ended) ? ended + CHECK_RESULT_MS : replaced ? at + SILENT_RUN_LIMIT_MS : 0;
  if (!(now >= at && now < until)) return null;
  const result = record.result;
  const run = result?.outcome === "applied" ? parseApplyOutput(result.output, Object.keys(names)) : null;
  const updated = run?.updated ?? [];
  const label = (id: string) => { const v = versionOf(id); return v ? `${names[id] ?? id} to ${v}` : names[id] ?? id; };
  const others = updated.filter((id) => id !== SELF_ID);
  const othersText = others.length === 1 ? label(others[0]) : `${others.length} plugins: ${others.map((id) => names[id] ?? id).join(", ")}`;
  if (replaced || updated.includes(SELF_ID)) {
    const newer = validSemver(versionOf(SELF_ID));
    const hub = replaced ? `EL Hub updated to ${version}`
      : `EL Hub updated${newer && compareVersions(newer, version) > 0 ? ` to ${newer}` : ""}; it reloads by itself`;
    return others.length ? `${hub}; also updated ${othersText}` : hub;
  }
  if (others.length) return `Updated ${othersText}`;
  if (!result) return null;
  const checked = `checked ${ageText(ended, now)}`;
  if (result.outcome === "skipped" && /in progress/.test(result.reason ?? "")) return "EL Hub is already updating team plugins; nothing to do.";
  if (result.outcome !== "applied" && result.outcome !== "unchanged") return lastCheckText({ ...result, at: ended }, 0, now);
  const pending = run ? [...run.failed, ...run.needsOk.filter((id) => !run.failed.includes(id))] : [];
  if (pending.length) return updateOffer({ silent: { ...result, at: ended }, ids: pending, names: pending.map((id) => names[id] ?? id), now }).text;
  if (outdated.length) return `Nothing new to install: the team's plugin list does not have the newer version yet · ${checked}`;
  return `Everything is up to date · ${checked}`;
}

/** Diagnostics lines for the last silent update run. */
export function silentUpdateLines(last: SilentRun | null) {
  if (!last) return ["silent updates: not run yet"];
  return [`silent updates: ${last.outcome}${last.reason ? ` (${last.reason})` : ""} at ${new Date(last.at).toISOString()}${last.trigger ? ` (${last.trigger})` : ""}${Number.isFinite(last.ms) ? `, took ${(last.ms / 1000).toFixed(1)}s` : ""}`, ...last.log.map((l) => `  ${l}`)];
}
