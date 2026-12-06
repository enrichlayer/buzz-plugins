import type { UpdateSnapshot } from "./standard/host";
import type { InstallOrigin, KeptVerdict, PluginDetail, Version, VersionSeen } from "./types";
import { SELF_ID } from "./catalog";
import { UPDATE_REFRESH_MS, UPDATE_VERDICT_MS, shortRevision } from "./update-state";
import { isObject, list } from "./standard/json";

/** This EL Hub's version, from the version block the build puts first in plugin.js (scripts/build-plugins.mjs bannerFor). */
declare const VERSION: string;
/**
 * Every other team plugin's latest version, by plugin id, as of this EL Hub's release: the block the build puts after
 * the version block, from src/latest-versions.json (npm run bump -- hub writes it).
 */
declare const LATEST_VERSIONS: Readonly<Record<string, string>>;

// ---- Plugin versions (VERSIONING.md; npm run sync stamps VERSION, npm run bump -- hub stamps LATEST_VERSIONS) ----
// Each plugin's apply() first writes { v: <its LEGACY_VERSIONS integer>, semver: VERSION, at } to localStorage under
// VERSION_KEY_PREFIX + id; external plugins are ES modules in the same app window (upstream
// src/plugins/modules.ts), so EL Hub reads them. A version is a semantic version string ("1.0.0"), or the
// integer an older plugin announced (before the reset to 1.0.0): any integer is older than every "x.y.z".
// v (integer) is only for EL Hubs from before semantic versions; delete it when no report says v50 or older.
export const VERSION_KEY_PREFIX = "enrichlayer.plugin-version:";
/** How often an open EL Hub page re-reads the announcements (a plugin that updates later in the same window). */
export const ANNOUNCEMENT_POLL_MS = 30_000;
/**
 * Each plugin's last integer version, frozen at the reset to 1.0.0 (shared/versions.json "legacy"; never changes).
 * New plugins announce it as `v` and new reports carry it as `version`, only for EL Hubs from before semantic
 * versions: it is at least what any of them knows as latest, so they show no false "Update available".
 */
export const LEGACY_VERSIONS: Readonly<Partial<Record<string, number>>> = {"enrichlayer.alerts":1,"enrichlayer.annotations":3,"enrichlayer.coding":3,"enrichlayer.deck":3,"enrichlayer.el-buzz-theme":3,"enrichlayer.hub":51,"enrichlayer.linear":11,"enrichlayer.provision":3,"enrichlayer.review":7,"enrichlayer.standups":6,"enrichlayer.unfurl":13};
export const validVersion = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 1e6 ? v : undefined);
const SEMVER = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
/** "1.2.3" when v is a semantic version, else undefined. */
export const validSemver = (v: unknown) => (typeof v === "string" && SEMVER.test(v) ? v : undefined);
/** A semantic version, or an older plugin's integer, or undefined. */
export const validAnyVersion = (v: unknown): Version | undefined => validSemver(v) ?? validVersion(v);
/** Negative, zero or positive as version a is older, equal or newer than b; any integer is older than any "x.y.z". */
export function compareVersions(a: unknown, b: unknown) {
  const [sa, sb] = [validSemver(a), validSemver(b)];
  if (sa && sb) {
    const [x, y] = [sa, sb].map((v) => v.split(".").map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  }
  if (sa || sb) return sa ? 1 : -1;
  return (validVersion(a) ?? 0) - (validVersion(b) ?? 0);
}

/** The version a plugin announced at its last activation in this app, or undefined. Never throws. */
export function readAnnouncedVersion(id: string, storage: Storage | undefined = globalThis.localStorage): Version | undefined {
  if (id === SELF_ID) return VERSION;
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(VERSION_KEY_PREFIX + id) ?? "null");
    const record = isObject(parsed) ? parsed : null;
    return validSemver(record?.semver) ?? validVersion(record?.v);
  } catch { return undefined; }
}

// When EL Hub first saw each plugin at its current version, so a row can say "v6 · updated today 2:17 PM".
// Buzz exposes no install time to plugins (upstream v1.0.12-preview.3 PluginInstaller), and a plugin's own
// announcement `at` is its last start, not its update. The first record for a plugin has since: null, so a
// row shows only the version rather than a wrong date; a later version change sets since to that moment.
export const VERSION_SINCE_KEY_PREFIX = "enrichlayer.hub.version-since:";

/** { version, since } for id at version, recording a change. since is a timestamp or null. Never throws. */
export function trackVersionSince(id: string, version: unknown, now: number, storage: Storage | undefined = globalThis.localStorage): VersionSeen | null {
  const v = validAnyVersion(version);
  if (!v) return null;
  let old: unknown = null;
  try { old = JSON.parse(storage?.getItem(VERSION_SINCE_KEY_PREFIX + id) ?? "null"); } catch {}
  // A stored record is an object; anything else (a primitive, from another writer) has none of its fields.
  const record = isObject(old) ? old : null;
  const oldSince = typeof record?.since === "number" && Number.isFinite(record.since) ? record.since : null;
  if (old && validAnyVersion(record?.v) === v) return { version: v, since: oldSince };
  const next = { version: v, since: old && validAnyVersion(record?.v) ? now : null };
  try { storage?.setItem(VERSION_SINCE_KEY_PREFIX + id, JSON.stringify({ v, since: next.since })); } catch {}
  return next;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "v1.0.0", "v1.0.0 · updated today 2:17 PM", "… yesterday 9:05 AM", "… Nov 28" ("Nov 28, 2025" in another year). Local time. */
export function versionLabel(version: unknown, since: number | null | undefined, now: number) {
  const v = validAnyVersion(version);
  if (!v) return "";
  if (typeof since !== "number" || !Number.isFinite(since) || !Number.isFinite(now)) return `v${v}`;
  const d = new Date(since);
  const day = (t: number) => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
  const days = Math.round((day(now) - day(since)) / 86400000);
  const time = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
  const when = days <= 0 ? `today ${time}` : days === 1 ? `yesterday ${time}`
    : `${MONTHS[d.getMonth()]} ${d.getDate()}${d.getFullYear() === new Date(now).getFullYear() ? "" : `, ${d.getFullYear()}`}`;
  return `v${v} · updated ${when}`;
}

// The highest semantic version of each plugin in teammates' reports: EL Hub cannot know a newer EL Hub exists
// otherwise, and its LATEST_VERSIONS table is only as new as EL Hub's own release. Integers (reports from EL Hubs
// before semantic versions) are never recorded: they say nothing about which 1.x is newest.
const seenVersions = new Map<string, string>();
export const hubVersionListeners = new Set<() => void>();
/** Records a plugin's semantic version seen in a report; listeners hear about a new highest one. */
export function noteSeenVersion(id: string, version: unknown) {
  const v = validSemver(version);
  if (!v || (seenVersions.has(id) && compareVersions(v, seenVersions.get(id)) <= 0)) return;
  seenVersions.set(id, v);
  for (const fn of [...hubVersionListeners]) { try { fn(); } catch {} }
}
/** Records an EL Hub version seen in a report (semantic versions only). */
export const noteHubVersion = (version: unknown) => noteSeenVersion(SELF_ID, version);

/** A catalog plugin's version in this EL Hub's baked LATEST_VERSIONS (or EL Hub's own), as new as EL Hub's own release. */
export const bakedVersionOf = (id: string) => (id === SELF_ID ? VERSION : validSemver(LATEST_VERSIONS[id]));

/** The latest version of a catalog plugin this EL Hub knows: its table (or itself), or a newer one seen in reports. */
export function latestVersionOf(id: string) {
  const own = bakedVersionOf(id);
  const seen = seenVersions.get(id);
  return own && seen ? (compareVersions(seen, own) > 0 ? seen : own) : (own ?? seen);
}

/** What pluginUpdateState reads about one plugin (see there). */
export interface UpdateStateInput {
  id: string;
  status: string;
  source?: string;
  origin?: InstallOrigin;
  revision?: string;
  snapshot?: UpdateSnapshot | null;
  previous?: KeptVerdict;
  now: number;
  version?: Version;
  latestVersion?: Version;
  updater?: string | null;
  updaterless?: boolean;
}

/**
 * Update verdict for one plugin: { update?, revision?, latest?, checkedAt?, version?, latestVersion? }.
 * id: plugin id; status: installer status; source: saved source kind; origin: classifyInstallSource(...);
 * revision: full installed digest or undefined;
 * snapshot: updates.getSnapshot() or null; previous: an earlier { revision, update: "current", at }.
 * update is set only for installed plugins and is "available" | "current" | "pinned" | "unknown".
 * "current" needs origin "main" or "unknown" (the host hides the reference); "pinned" never is.
 * version: what the plugin announced (readAnnouncedVersion), the code actually running; latestVersion: EL Hub's
 * baked version (bakedVersionOf), shown only when the plugin announced none. A baked list goes stale whenever
 * another plugin releases without an EL Hub release, and teammates' reports say what they run, so neither ever
 * replaces an announcement, nor decides a badge.
 * updater: the verdict of EL Hub's updater under the team's signed policy (updaterVerdictOf, else a saved one):
 * "current" (installed at the policy's pin) or "available" (held for review or could not apply), the only
 * source of a badge for a plugin in the baked list; without one its update is "unknown".
 * updaterless: this Buzz cannot run the updater (off macOS, unsupported: updaterCannotRun). Only there, and only
 * without a verdict, an announcement lower than the baked version (or none: code from before the version stamps)
 * is behind, since a baked list can only be older than the truth; versions never make a plugin "current".
 * Buzz's own candidate still wins, so the Update button can use its token.
 */
export function pluginUpdateState({ id, status, source, origin = "unknown", revision, snapshot, previous, now, version, latestVersion, updater, updaterless = false }: UpdateStateInput): PluginDetail {
  if (status !== "installed") return {};
  const known = validAnyVersion(latestVersion);
  const announced = validAnyVersion(version);
  const versions = known ? { version: announced ?? known, latestVersion: known } : {};
  const candidates = list(snapshot?.candidates);
  const errors = list(snapshot?.errors);
  const candidate = candidates.find((c) => c && c.id === id);
  const rev = revision ?? (candidate && /^[0-9a-f]{64}$/.test(candidate.installedRevision) ? candidate.installedRevision : undefined);
  const base = rev ? { revision: rev } : {};
  // A candidate for a different installed revision is left over from before an update: not a verdict.
  if (candidate && typeof candidate.token === "string" && (!revision || candidate.installedRevision === revision)) {
    const latest = shortRevision(candidate.candidateRevision);
    return { ...base, ...versions, update: "available", ...(latest ? { latest } : {}) };
  }
  if (origin === "pinned") return { ...base, ...versions, update: "pinned" };
  if (updater === "current" || updater === "available") return { ...base, ...versions, update: updater };
  if (known && updaterless) {
    if (!announced) return { ...base, ...versions, update: "pinned" };
    if (compareVersions(announced, known) < 0) return { ...base, ...versions, update: "available" };
  }
  // A team plugin: Buzz's own checker (below) is off by default for these (manifest updates.defaultEnabled false),
  // so its silence is no verdict, and the versions never are.
  if (known) return { ...base, ...versions, update: "unknown" };
  if (candidate || errors.some((e) => e && e.id === id) || source !== "git") return { ...base, update: "unknown" };
  const checkedAt = Number(snapshot?.checkedAt);
  if ((snapshot?.status === "fresh" || snapshot?.status === "error") && Number.isFinite(checkedAt) && checkedAt > 0) {
    return { ...base, update: "current", checkedAt };
  }
  const at = Number(previous?.at);
  if (rev && previous?.update === "current" && previous.revision === rev && Number.isFinite(at) && at <= now && now - at < UPDATE_VERDICT_MS) {
    return { ...base, update: "current", checkedAt: at };
  }
  return { ...base, update: "unknown" };
}

/** True when Hub should ask Buzz's checker to look again: stale, and nobody checked for 12h. */
export function updateRefreshDue(snapshot: UpdateSnapshot | null | undefined, lastAttempt: unknown, now: number) {
  if (!snapshot || snapshot.status !== "stale") return false;
  const checked = Number(snapshot.checkedAt) || 0;
  const tried = Number(lastAttempt) || 0;
  return now - Math.max(checked, tried > now ? 0 : tried) >= UPDATE_REFRESH_MS;
}
