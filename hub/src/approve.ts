import type { Host } from "@buzz/author";
import type { HubInstaller } from "./host-types";
import type { InstallationSourceAnswer } from "./standard/host";
import type { ApplyRun, PolicyPin, SilentResult, TeamPolicy, Version } from "./types";
import { unsupportedBuzzWhy } from "./buzz-versions";
import { SELF_ID } from "./catalog";
import { errText } from "./diagnostics";
import { bytesHex, sha256, verifyDetached } from "./signatures";
import { BUZZ_DOWNLOAD, POLICY_MARKER, POLICY_TAG, RELEASES, SILENT_ORIGINS, SILENT_RUN_LIMIT_MS, SILENT_SETTLE_MS, SILENT_SIGNER, SILENT_SOURCE } from "./silent-constants";
import { REVISION_CHARS, sameRepository } from "./update-state";
import { isValidPluginId } from "./validation";
import { isObject } from "./standard/json";

/** What a failed silent run means for the person (SILENT_PROBLEMS). act: the person has something to do. */
export interface SilentProblemNote {
  short: string;
  text: string;
  act?: true;
}

/** Update's offer for some plugins (updateOffer): whether Update opens Buzz's review, and the texts. */
export interface UpdateOffer {
  approve: boolean;
  text: string;
  hint: string;
  waits: boolean;
}

/** What updateOffer reads (see there). */
export interface UpdateOfferInput {
  silent: (SilentResult & { at?: number }) | null;
  ids?: readonly string[];
  names?: readonly string[];
  candidate?: boolean;
  pinned?: boolean;
  folders?: readonly string[];
  settled?: readonly string[];
  now?: number;
}

/** The spelling of the team's address approveInBuzz sends for one plugin, and what it remembers of it. */
export type ApproveSpelling = "git" | "bare";
export interface ApproveForm {
  form: ApproveSpelling;
  missAt: number | null;
  good: boolean;
}

/** approveInBuzz's outcome: a note for the person, a line for Diagnostics, the plugins moved and those left as they were. */
export interface ApproveResult {
  note: string;
  result: string;
  moved: string[];
  kept?: string[];
}

/** What approveInBuzz reads (see there). */
export interface ApproveInput {
  installer: HubInstaller | undefined;
  policy: TeamPolicy | null | undefined;
  ids: readonly string[];
  names?: Readonly<Record<string, string>>;
  opened?: (id: string, name: string) => void;
  revision?: (id: string) => string | undefined;
  version?: (id: string) => Version | undefined;
  sleep?: (ms: number) => Promise<unknown>;
  log?: (line: string) => void;
  updaterApplied?: boolean;
  held?: readonly string[];
  storage?: Storage;
  now?: () => number;
}

const RETRY = "EL Hub tries again by itself every 5 minutes while Buzz is open";
/**
 * What a failed silent run (runSilentUpdate's problem) means for the person: text, the sentence for the row,
 * Update's note and the page header; short, for the toolbar ("Last check failed … : <short>"); act, true when
 * the person has something to do (only then a notification says so). Every other failure heals by itself.
 */
/** Buzz Settings' place for a managed plugin's held update (scripts/managed-policy.mjs uses it). */
export const reviewPath = (name: string) => `Settings → Plugins → ${name} → Review update`;

export const SILENT_PROBLEMS: Readonly<Partial<Record<string, SilentProblemNote>> & Record<"updater" | "version", SilentProblemNote>> = {
  download: { short: "could not reach GitHub", text: `EL Hub could not download the team's update files from GitHub. ${RETRY}; nothing to do.` },
  signature: { short: "an update file failed its signature check", text: `EL Hub installed nothing because an update file on GitHub failed its signature check. That is not something to fix on this Mac; ${RETRY}.` },
  stuck: { short: "the updater cannot run on this Mac", act: true, text: "EL Hub's updater cannot run on this Mac. Open EL Hub, choose Update and approve it in Buzz; please send Diagnostics to the EL Hub maintainers." },
  updater: { short: "the updater stopped", text: `EL Hub's updater stopped before it finished. ${RETRY}; nothing to do.` },
  hung: { short: "the updater did not finish", text: `EL Hub's updater did not finish within ${SILENT_RUN_LIMIT_MS / 60000} minutes, so EL Hub stopped waiting for it. ${RETRY}; Diagnostics has details.` },
  version: { short: "could not read the Buzz version", act: true, text: `open EL Hub and choose Update, then approve it in Buzz's review. EL Hub could not read which Buzz version this is, so it cannot update plugins by itself; installing the current stable Buzz from ${BUZZ_DOWNLOAD} is optional and brings that back.` },
};

/** SILENT_PROBLEMS' entry for a failed run (an unknown or missing problem reads as "updater"), or null. */
export function silentProblem(silent: SilentResult | null | undefined) {
  if (silent?.outcome !== "failed" || silent.unsupported) return null;
  // problem is a SILENT_PROBLEMS key, or whatever a thrown error carried (looked up as its text, as before).
  return SILENT_PROBLEMS[String(silent.problem)] ?? SILENT_PROBLEMS.updater;
}

/**
 * For plugins buzzodz reports "installed from another source": the team policy never moves them (managed.rs
 * same_repository), and Buzz refuses a review from the team's address for them (PluginImport.tsx conflict).
 * Unmanaged, a git install's own page has Check for updates (PluginImport.tsx:1010-1030), which follows its
 * recorded address. A folder install has no update source, so only Delete, then Install here, helps.
 * folder: they are folder installs (getInstallationSource "folder").
 */
export function otherSourceText(names: readonly string[], { folder = false } = {}) {
  const one = names.length === 1;
  const page = one ? `Settings → Plugins → ${names[0]}` : "Settings → Plugins → each of them";
  const it = one ? "it" : "them";
  if (folder) {
    return `${names.join(", ")} ${one ? "is" : "are"} installed from a folder on this computer, so EL Hub's automatic updates skip ${it}. ${one ? "It keeps" : "They keep"} working. `
      + `To have EL Hub update ${it}: ${page} → ⋯ → Delete, then choose Install here.`;
  }
  return `${names.join(", ")} ${one ? "is" : "are"} installed from a different address than EL Hub's (for example over SSH, or from another repository), so EL Hub's automatic updates skip ${it}. ${one ? "It keeps" : "They keep"} working. `
    + `To update ${it} from that address: ${page} → Check for updates, then Update. `
    + `To have EL Hub update ${it} instead: ⋯ → Delete there, then choose Install here.`;
}

/** Off macOS there is no buzzodz: why the plugin did not update by itself (approveText adds what Update does). */
export function nonMacText() {
  return "EL Hub installs team plugin updates by itself on macOS only.";
}

/** The updater writes to the main Buzz app's folder (updater.sh: xyz.block.buzz.desktop); another copy is not reached. */
export const OTHER_COPY_TEXT = "EL Hub's automatic updates reach only the main Buzz app, not this copy of Buzz.";

/** One sentence on why it did not update by itself, then what Update does (approveInBuzz). */
export function approveText(why: string, names: readonly string[]) {
  const what = names.length === 1 ? names[0] : names.length ? "each of them" : "it";
  return `${why} Choose Update: Buzz opens its review, and you approve ${what} once.`;
}

/** Notes for approveInBuzz's outcomes. */
/** Still "unavailable" after about APPROVE_RETRY_MS: Buzz says only that it cannot take the request now. */
export const APPROVE_UNAVAILABLE = "Buzz did not open its review: it may already have a review open, or it is still loading its plugins. Finish or close any open review, then choose Update again.";
export const APPROVE_RETRY_MS = 10 * 1000;
/** After any cancelled review: a mismatched address also settles as cancelled (see readApproveForm). */
export const APPROVE_CANCELLED = "Update cancelled in Buzz. If Buzz said it is already installed from another address, choose Update again: EL Hub then asks with the other address.";
export const APPROVE_NO_POLICY = "EL Hub could not download the team's signed plugin list from GitHub, so it opened no update. Choose Update again later; Diagnostics has details.";
export const APPROVE_BAD_POLICY = "EL Hub opened no update: the team's plugin list on GitHub did not pass its signature check. That is not something to fix on this Mac; please send Diagnostics to the EL Hub maintainers.";
export const APPROVE_NO_INSTALLER = `This Buzz cannot open its review for a plugin update. Install the current stable Buzz from ${BUZZ_DOWNLOAD}, then reopen Buzz.`;
export const APPROVE_SELF = "Buzz opened its review for EL Hub. After you approve, EL Hub reloads with the new version.";
/** A cancelled review whose next press uses the other spelling of the team's address (approveInBuzz). */
export const APPROVE_TRY_OTHER = APPROVE_CANCELLED;
/** A cancelled review whose spelling has worked for this plugin before: the next press asks with it again. */
export const APPROVE_CANCELLED_KEPT = "Update cancelled in Buzz. Choose Update to try again; if Buzz then says it is already installed from another address, close that and choose Update once more: EL Hub then asks with the other address.";
/** How long approveInBuzz looks for the new revision after Buzz answers "updated" (its catalog can lag). */
export const APPROVE_MOVE_WAIT_MS = 10 * 1000;
/**
 * Both spellings cancelled in a row: one more try, then the last resort. held: the updater held this plugin under
 * the policy Buzz has now, so Buzz's own Review update works and ignores ".git" (managed same_repository); only
 * otherwise Delete, then install again (approveInBuzz).
 */
export function approveBothRefusedText(name: string, self: boolean, held = false) {
  const last = held ? `go to ${reviewPath(name)} instead`
    : `go to Settings → Plugins → ${name} → ⋯ → Delete, then ${self ? "add EL Hub again as the EL Hub README says" : "choose Install here"}`;
  return `Buzz did not update ${name} from either spelling of the team's address. Choose Update once more; if Buzz again says ${name} is already installed from another address, ${last}.`;
}

/** (id → policy sha) where Buzz's review left the plugin as it was: no review or notification until the policy changes. */
export const APPROVE_SETTLED_KEY = "enrichlayer.hub:approveSettled";
export function readApproveSettled(storage: Storage | undefined): Record<string, unknown> {
  try { const v = JSON.parse(storage?.getItem(APPROVE_SETTLED_KEY) ?? "{}"); return isObject(v) ? v : {}; } catch { return {}; }
}
/** Ids whose remembered settled policy sha is policySha. */
export function settledIds(ids: readonly string[], policySha: string | undefined, settled: Readonly<Record<string, unknown>> | undefined) {
  return policySha ? ids.filter((id) => settled?.[id] === policySha) : [];
}
export function settledText(names: readonly string[]) {
  return `Buzz's review left ${names.join(", ")} as ${names.length === 1 ? "it was" : "they were"} under the team's current plugin list, so EL Hub offers no review until that list changes; nothing to do.`;
}
/** Set once any updater run applied the team policy on this Buzz (it then records every install with ".git"). */
export const UPDATER_APPLIED_KEY = "enrichlayer.hub:updaterApplied";

/**
 * What Update does when the silent path did not finish, and the texts for rows and the page header.
 * approve: Update opens Buzz's own review at the team's freshly verified pin (approveInBuzz), for every state
 * where the plugin is still behind and only an approval is missing: held because its access changed (or Buzz
 * lists a candidate itself), no updater for this Buzz version, not macOS, a Buzz copy the updater does not
 * reach (silent.notReached), or the Buzz version could not be read. Otherwise the text says what is known:
 * another address (Buzz refuses a review from the team's address there), already at the pinned version,
 * updating by itself, or a download or signature problem (the team's list cannot be checked either).
 * Returns { approve, text, hint, waits }: waits, true when the person has nothing to do.
 */
export function updateOffer({ silent, ids = [], names = [], candidate = false, pinned = false, folders = [], settled = [], now = Date.now() }: UpdateOfferInput): UpdateOffer {
  const nameOf = (id: string) => names[ids.indexOf(id)] ?? id;
  // Buzz's review already left these as they were under this policy (approveInBuzz): stay quiet until it changes.
  if (ids.length && ids.every((id) => settled.includes(id))) return { approve: false, text: settledText(names), hint: settledText(names), waits: true };
  const run = silent?.outcome === "applied" ? parseApplyOutput(silent.output, ids) : null;
  const ours = !!run && silent?.policyInstalled !== false;
  const say = (text: string, waits = false): UpdateOffer => ({ approve: false, text, hint: text, waits });
  const approve = (why: string): UpdateOffer => ({ approve: true, text: approveText(why, names), hint: approveText(why, names), waits: false });
  // Another address first: Buzz refuses a review from the team's address for them (PluginImport.tsx conflict).
  const other = run ? run.other : [];
  if (other.length) return say(otherSourceText(other.map(nameOf), { folder: other.every((id) => folders.includes(id)) }));
  const couldNot = run ? run.failed.map(nameOf) : [];
  if (couldNot.length) return approve(`EL Hub's updater could not install ${couldNot.join(", ")} (Diagnostics has its message; please send it to the EL Hub maintainers).`);
  const held = candidate ? names : ours ? run.needsOk.map(nameOf) : [];
  if (held.length) return approve(`${held.join(", ")} ${held.length === 1 ? "asks" : "ask"} for different access, so Buzz does not update ${held.length === 1 ? "it" : "them"} by itself.`);
  if (silent?.unsupported) return approve(unsupportedBuzzWhy(silent.unsupported.version));
  const notReached = run ? ids.filter((id) => run.updated.includes(id) && silent?.notReached?.includes(id)) : [];
  if (notReached.length) return approve(OTHER_COPY_TEXT);
  if (run) {
    if (!ours && run.needsOk.length) return say("Buzz needs your OK for this update, but another organization's plugin policy on this Mac keeps Buzz from offering it. Diagnostics has details.");
    const reported = new Set([...run.updated, ...run.current, ...run.needsOk]);
    if (ids.some((id) => !reported.has(id))) return say("EL Hub's last update run did not report on this plugin. Choose Check for updates to run it again; Diagnostics has details.");
    // Updated moments ago: Buzz is reloading it. Later, still behind: the run installed what the policy pins.
    const fresh = Number.isFinite(Number(silent?.at)) && now - Number(silent?.at) < SILENT_SETTLE_MS * 2;
    if (fresh && run.updated.length === ids.length) return say("Updated; Buzz is loading the new version.", true);
    if (pinned) return say("Buzz has the version the team policy pins, but this copy does not report a version number, so EL Hub cannot tell how old it is. Diagnostics has details.");
    return say("Buzz already has the version the team policy pins; the newer version is not in the policy yet. It installs by itself once it is; nothing to do.", true);
  }
  if (silent?.outcome === "skipped" && /not macOS/.test(silent.reason ?? "")) return approve(nonMacText());
  if (silent?.outcome === "skipped" && /in progress/.test(silent.reason ?? "")) return say("EL Hub is already updating team plugins; nothing to do.", true);
  if (silent?.outcome === "skipped") return approve("This Buzz cannot run EL Hub's automatic updates.");
  const problem = silentProblem(silent);
  // A download or signature problem means the team's plugin list cannot be checked either: no review then.
  if (problem?.act) return approve(problem === SILENT_PROBLEMS.version ? "EL Hub could not read which Buzz version this is, so its automatic updates cannot run."
    : "EL Hub's updater cannot run on this Mac (please send Diagnostics to the EL Hub maintainers).");
  if (problem) return say(problem.text, true);
  // No run yet: EL Hub runs one 15 seconds after it starts.
  return say(`EL Hub ${pinned ? "moves old copies to the current version" : "installs team plugin updates"} by itself shortly after it starts; nothing to do.`, true);
}

/** SHA256SUMS text to Map(name → sha256). */
export function parseSums(text: string) {
  const sums = new Map<string, string>();
  for (const line of String(text).split("\n")) {
    const m = /^([0-9a-f]{64}) [ *]([A-Za-z0-9._-]+)$/.exec(line.trim());
    if (m) sums.set(m[2], m[1]);
  }
  return sums;
}

export const isMac = (nav: Readonly<{ userAgent?: string; platform?: string }> | undefined = globalThis.navigator) => /Mac OS X|Macintosh/.test(String(nav?.userAgent ?? nav?.platform ?? ""));

/** GET text from a release URL with host.request, following GitHub's redirects within SILENT_ORIGINS. */
export async function fetchRelease(host: Host, url: string) {
  for (let hop = 0; hop < 4; hop++) {
    if (!SILENT_ORIGINS.includes(new URL(url).origin)) throw new Error(`redirect to ${new URL(url).origin}`);
    const res = await host.request({ url, method: "GET", timeoutMs: 60000 });
    if (res.status >= 300 && res.status < 400) {
      const loc = Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === "location")?.[1];
      if (!loc) throw new Error(`HTTP ${res.status} without location`);
      url = new URL(loc, url).href;
      continue;
    }
    if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url.slice(0, 120)}`);
    return res.body;
  }
  throw new Error("too many redirects");
}

/**
 * The team policy as published now: downloaded and its signature checked every call (no cache, no local copy),
 * so Update never installs a stale or unsigned pin. Resolves { ok: true, sha, pins: Map(id → { repository,
 * reference, path, commit }) } or { ok: false, reason }. Needs only host.request to SILENT_ORIGINS, so it works
 * off macOS too. Never throws.
 */
export async function fetchTeamPolicy({ host, signer = SILENT_SIGNER }: { host: Host | undefined; signer?: string }): Promise<TeamPolicy> {
  try {
    if (typeof host?.request !== "function") return { ok: false, reason: "this Buzz has no network host" };
    const text = await fetchRelease(host, `${RELEASES}${POLICY_TAG}/managed-plugins.json`);
    const sig = await fetchRelease(host, `${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`);
    const checked = await verifyDetached(text, sig, POLICY_MARKER, signer);
    if (!checked.ok) return { ok: false, reason: `signature: ${checked.reason}` };
    const parsed = JSON.parse(text);
    if (!isObject(parsed) || parsed.version !== 2 || parsed.source !== SILENT_SOURCE || !Array.isArray(parsed.plugins)) return { ok: false, reason: "not Enrich Layer's version 2 policy" };
    const pins = new Map<string, PolicyPin>();
    for (const e of parsed.plugins) {
      if (!isObject(e) || !isValidPluginId(e.id) || typeof e.repository !== "string" || typeof e.path !== "string" || typeof e.commit !== "string" || !/^[0-9a-f]{40}$/.test(e.commit)) continue;
      pins.set(e.id, { repository: e.repository, reference: typeof e.reference === "string" && e.reference ? e.reference : "main", path: e.path, commit: e.commit });
    }
    return { ok: true, sha: bytesHex(await sha256(text)), pins };
  } catch (e) {
    return { ok: false, reason: errText(e) };
  }
}

/**
 * The requestInstall source for a pin. Buzz shows its review as an Update only when the repository matches the
 * recorded one exactly after trailing slashes (PluginImport.tsx conflict: trimSlash equality, so ".git" and case
 * count) and the path matches, so the recorded repository text is used when the host exposes it and it names
 * the same repository; otherwise the policy's, which is what EL Hub's installs and the updater record.
 */
export function approvalSource(pin: PolicyPin, recorded: Readonly<{ repository?: unknown; path?: unknown }> | undefined) {
  const mine = typeof recorded?.repository === "string" && sameRepository(recorded.repository.trim(), pin.repository)
    && (recorded.path ?? pin.path) === pin.path;
  return { repository: mine ? recorded.repository.trim() : pin.repository, reference: pin.reference, path: pin.path, commit: pin.commit.toLowerCase(), recorded: mine };
}

/** The two spellings of the policy's repository Buzz may have recorded: { git: "…/repo.git", bare: "…/repo" }. */
export function repositorySpellings(repository: string): Record<ApproveSpelling, string> {
  const bare = repository.trim().replace(/\/+$/, "").replace(/\.git$/, "");
  return { git: `${bare}.git`, bare };
}

const APPROVE_FORM_KEY_PREFIX = "enrichlayer.hub:approveForm:";
const defaultStorage = () => { try { return globalThis.localStorage ?? undefined; } catch { return undefined; } };
/** A cancel within this long of the previous one counts as the second spelling refused too. */
export const APPROVE_MISS_WINDOW_MS = 30 * 60 * 1000;

/**
 * Which spelling of the team's address to send for id, when Buzz does not expose the recorded one. On an
 * address mismatch Buzz still opens its review, shows "already installed from …; remove it first" with no
 * Update button, and settles "cancelled" once the person closes it (PluginImport.tsx conflict and
 * releaseRequest), so a mismatch cannot be told from a person's Cancel. Hence: the remembered spelling (the
 * one that worked, good: true, kept through a single cancel; or the other one after a cancel), else from evidence: ".git" (EL Hub's installs and
 * the updater record it), except EL Hub itself on a Buzz the updater has not applied to (added by hand from
 * the README's older address; one hand-added from its current ".git" address costs one cancel, once).
 * storage: localStorage-like. Returns { form, missAt, good }.
 */
export function readApproveForm(id: string, { updaterApplied = false, storage }: { updaterApplied?: boolean; storage?: Storage } = {}): ApproveForm {
  let parsed: unknown = null;
  try { parsed = JSON.parse(storage?.getItem(APPROVE_FORM_KEY_PREFIX + id) ?? "null"); } catch {}
  // A kept form is an object; anything else (a primitive) has none of its fields.
  const kept = isObject(parsed) ? parsed : null;
  const valid = kept?.form === "git" || kept?.form === "bare";
  const form = kept?.form === "git" || kept?.form === "bare" ? kept.form : id === SELF_ID && !updaterApplied ? "bare" : "git";
  return { form, missAt: typeof kept?.missAt === "number" && Number.isFinite(kept.missAt) ? kept.missAt : null, good: valid && kept?.good === true };
}

function writeApproveForm(id: string, value: Readonly<{ form: ApproveSpelling; good?: true; missAt?: number }>, storage: Storage | undefined) {
  try { storage?.setItem(APPROVE_FORM_KEY_PREFIX + id, JSON.stringify(value)); } catch {}
}

/**
 * Update's manual route: Buzz's own review for each plugin at the freshly verified pin (pluginInstaller.requestInstall,
 * which Buzz shows as Update for an installed plugin, managed or not). One review at a time, EL Hub last (approving
 * it reloads EL Hub, which ends this loop). policy: a fetchTeamPolicy result. opened(id, name): before each review.
 * revision(id): the installed artifact hash, to tell a real move from a reinstall of the same version.
 * Resolves { note, result, moved: ids }. Never throws.
 */
export async function approveInBuzz({ installer, policy, ids, names = {}, opened = () => {}, revision = () => undefined, version = () => undefined, sleep: wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {}, updaterApplied = false, held = [], storage = defaultStorage(), now = () => Date.now() }: ApproveInput): Promise<ApproveResult> {
  if (typeof installer?.requestInstall !== "function") return { note: APPROVE_NO_INSTALLER, result: "approve: no requestInstall", moved: [] };
  if (!policy?.ok) {
    log(`policy not used: ${policy?.reason ?? "not fetched"}`);
    // A signature or format failure is not a connection problem (fetchTeamPolicy's reasons).
    const bad = /^signature:|not Enrich Layer's version 2 policy|JSON/.test(policy?.reason ?? "");
    return { note: bad ? APPROVE_BAD_POLICY : APPROVE_NO_POLICY, result: "approve: no verified policy", moved: [] };
  }
  // Durable evidence: an updater run on this Buzz recorded its installs with ".git" (UPDATER_APPLIED_KEY).
  let appliedHere = updaterApplied;
  try { appliedHere ||= storage?.getItem(UPDATER_APPLIED_KEY) === "1"; } catch {}
  const order = [...ids].sort((a, b) => Number(a === SELF_ID) - Number(b === SELF_ID));
  const moved: string[] = [];
  const missing: string[] = [];
  const kept: string[] = [];
  const downgraded: string[] = []; // EL Hub cannot see the pinned version before the review; it can see it after
  for (const id of order) {
    const name = names[id] ?? id;
    const pin = policy.pins.get(id);
    if (!pin) { missing.push(name); continue; }
    let recorded: Exclude<InstallationSourceAnswer, string | null | undefined> | undefined;
    try { const s = installer.getInstallationSource?.(id); if (s && typeof s === "object") recorded = s; } catch {}
    const { recorded: known, ...source } = approvalSource(pin, recorded);
    // Buzz exposes no recorded address: one of the two spellings of the team's, alternating after a cancel.
    const choice = known ? null : readApproveForm(id, { updaterApplied: appliedHere, storage });
    if (choice) source.repository = repositorySpellings(pin.repository)[choice.form];
    const before = revision(id);
    const versionBefore = version(id);
    opened(id, name);
    const ask = async () => { try { return await installer.requestInstall?.(source); } catch (e) { return `error (${errText(e)})`; } };
    let outcome = await ask();
    // Buzz counts a review until its dialog has closed, and answers "unavailable" while its catalog loads: ask
    // again every second for about APPROVE_RETRY_MS.
    for (let waited = 0; outcome === "unavailable" && waited < APPROVE_RETRY_MS; waited += 1000) { await wait(1000); outcome = await ask(); }
    log(`${id} at ${pin.commit.slice(0, REVISION_CHARS)}${choice ? ` (${choice.form === "git" ? ".git" : "no .git"})` : ""}: ${outcome}`);
    if (outcome === "updated" || outcome === "installed") {
      if (choice) writeApproveForm(id, { form: choice.form, good: true }, storage);
      // Buzz's catalog may show the new revision a few seconds after its answer: look again for up to
      // APPROVE_MOVE_WAIT_MS before concluding the review left the plugin as it was.
      let after = revision(id);
      for (let waited = 0; before && after === before && waited < APPROVE_MOVE_WAIT_MS; waited += 500) { await wait(500); after = revision(id); }
      // Both are integers here, so Number() changes neither.
      const older = Number.isInteger(versionBefore) && Number.isInteger(version(id)) && Number(version(id)) < Number(versionBefore);
      if (older) { log(`${id}: version ${versionBefore} → ${version(id)}`); downgraded.push(id); }
      else if (before && after === before) kept.push(id);
      else moved.push(id);
      continue;
    }
    if (outcome === "cancelled" && choice) {
      const other = choice.form === "git" ? "bare" : "git";
      const recent = choice.missAt !== null && now() - choice.missAt >= 0 && now() - choice.missAt < APPROVE_MISS_WINDOW_MS;
      // A spelling that has worked for this plugin: one cancel is a person's Cancel, so the next press asks
      // with it again; only a second cancel in a row moves to the other spelling.
      if (choice.good && !recent) {
        writeApproveForm(id, { form: choice.form, good: true, missAt: now() }, storage);
        return { note: APPROVE_CANCELLED_KEPT, result: "approve cancelled", moved };
      }
      const second = recent && !choice.good;
      // Bounded: after two cancels in a row the next press starts over, so a person's Cancel never pins a spelling.
      writeApproveForm(id, second ? { form: other } : { form: other, missAt: now() }, storage);
      return { note: second ? approveBothRefusedText(name, id === SELF_ID, held.includes(id)) : APPROVE_TRY_OTHER, result: "approve cancelled", moved };
    }
    if (outcome === "cancelled") return { note: APPROVE_CANCELLED, result: "approve cancelled", moved };
    if (outcome === "unavailable") return { note: APPROVE_UNAVAILABLE, result: "approve unavailable", moved };
    return { note: `Buzz could not open its review for ${name} (${outcome}). Choose Update to try again.`, result: `approve ${outcome}`, moved };
  }
  if (missing.length) return { note: `${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not in the team's plugin list yet, so there is nothing to approve.`, result: "approve: not in policy", moved };
  if (kept.length || downgraded.length) {
    // Remembered per (id, policy): the same review would change nothing again (or go back again), so EL Hub
    // stays quiet until the policy changes.
    const settled = readApproveSettled(storage);
    for (const id of [...kept, ...downgraded]) settled[id] = policy.sha;
    try { storage?.setItem(APPROVE_SETTLED_KEY, JSON.stringify(settled)); } catch {}
    const label = (list: readonly string[]) => list.map((id) => names[id] ?? id).join(", ");
    const note = [kept.length && settledText(kept.map((id) => names[id] ?? id)),
      downgraded.length && `The team's plugin list pins an older version of ${label(downgraded)} than you had, and Buzz installed it. EL Hub offers no review for ${downgraded.length === 1 ? "it" : "them"} until that list changes; Diagnostics has details.`].filter(Boolean).join(" ");
    return { note, result: "approve: unchanged", moved, kept: [...kept, ...downgraded] };
  }
  return { note: "", result: "approved in Buzz", moved };
}

/**
 * What `buzzodz plugin managed --apply` reported for the plugins in ids (crates/plugin-manager/src/main.rs
 * print_managed): updated, "Updated <name> (<id>) at <revision>"; needsOk, an entry still "installed, update
 * available" after the apply (Buzz left it for review: its host access or publisher changed); failed, one it
 * "Could not apply" (a failure, not a review: a held access change prints no such line); current, "installed, current" (at the version the policy pins); other, "installed from
 * another source" (another repository or address, a folder: the policy never moves it). Plugins not
 * installed stay recommendations and are never listed.
 */
export function parseApplyOutput(text: unknown, ids: readonly string[]): ApplyRun {
  const wanted = new Set(ids);
  const lines = String(text ?? "").split("\n");
  const updated = new Set<string>();
  const needsOk = new Set<string>();
  const current = new Set<string>();
  const other = new Set<string>();
  const couldNot = new Set<string>();
  const revisions: Record<string, string> = {}; // id → the revision the updater printed for it
  for (const line of lines) {
    const done = /^(?:Updated|Installed) .* \(([a-z0-9._-]+)\) at ([0-9a-f]+)\s*$/i.exec(line.trim());
    if (done && wanted.has(done[1])) { updated.add(done[1]); revisions[done[1]] = done[2].toLowerCase(); }
    const state = /^([a-z0-9._-]+)\s+installed(?:, (update available|current)| from (another source))\b/i.exec(line.trim());
    if (state && wanted.has(state[1])) (state[2] === "update available" ? needsOk : state[2] ? current : other).add(state[1]);
    const failed = /^Could not apply managed plugin ([a-z0-9._-]+):/i.exec(line.trim());
    if (failed && wanted.has(failed[1])) couldNot.add(failed[1]);
  }
  for (const id of updated) { needsOk.delete(id); current.delete(id); couldNot.delete(id); }
  for (const id of couldNot) needsOk.delete(id);
  const list = (set: ReadonlySet<string>) => ids.filter((id) => set.has(id));
  return { updated: list(updated), needsOk: list(needsOk), current: list(current), other: list(other), failed: list(couldNot), revisions };
}
