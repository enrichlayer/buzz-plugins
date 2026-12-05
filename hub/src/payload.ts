import type { Details, PluginDetail, ReportPluginEntry, StatusPayload } from "./types";
import { parseBuzzEntry } from "./buzz-entry";
import { parseLinearEntry } from "./linear";
import { mobileDay, parseMobileEntry } from "./mobile";
import { reportState } from "./status-report";
import { UPDATE_STATES, shortRevision } from "./update-state";
import { isValidPluginId } from "./validation";
import { LEGACY_VERSIONS, validAnyVersion, validSemver } from "./versions";

/**
 * The current status report version. A person whose latest report has a lower `v` runs an old EL Hub
 * (the report does not say which one or where from: see OLD_HUB_DETAIL), so Team status counts them as
 * not set up ("Old EL Hub") whatever the report lists.
 */
export const REPORT_VERSION = 2;

/**
 * The report content for this person:
 * { v: 2, plugins: { id: { state, revision?, update?, latest?, version? } }, catalog: [ids], retired?: [ids], updatedAt }.
 * version is the plugin's announced VERSION; older EL Hubs ignore it, so the payload stays v2.
 * retired lists installed plugins we no longer ship; it is left out when empty, and older EL Hubs
 * ignore it, so the payload stays v2 and backward compatible.
 * details: { id: pluginUpdateState(...) }; only state, a 12-character revision, the update flag and
 * the 12-character newer revision are published (never tokens, paths, errors or account data).
 * buzz: { version, silent: "ok" | "unsupported" } from the last silent run (macOS), published as `buzz` so
 * Team status can flag people whose Buzz has no silent updates; left out when unknown, ignored by older Hubs.
 * mobile: { seenAt } (unix seconds), when this person's mobile app last registered for notifications in this
 * community (see "Mobile"), published as the start of its UTC day; left out when never seen or unknown,
 * ignored by older Hubs.
 * linear: { state, checkedAt } (unix seconds), this person's last Linear connection check (see "Linear"),
 * published with the start of its UTC day; left out when Linear is not installed or never checked, ignored by older Hubs.
 */
export function buildStatusPayload(statuses: Readonly<Record<string, string>> | undefined, ids: readonly string[], now: number, details: Details | undefined,
  retired: readonly string[] = [], buzz: unknown = null, mobile: unknown = null, linear: unknown = null): StatusPayload {
  const catalog = [...new Set((Array.isArray(ids) ? ids : []).filter(isValidPluginId))];
  const old = [...new Set((Array.isArray(retired) ? retired : []).filter((id) => isValidPluginId(id) && !catalog.includes(id)))].sort();
  const plugins: Record<string, ReportPluginEntry> = {};
  for (const id of catalog) {
    const state = reportState(statuses?.[id]);
    const entry: ReportPluginEntry = { state };
    if (state === "installed") {
      const d: PluginDetail = details?.[id] ?? {};
      const revision = shortRevision(d.revision);
      if (revision) entry.revision = revision;
      entry.update = UPDATE_STATES.has(d.update) ? d.update : "unknown";
      const latest = entry.update === "available" ? shortRevision(d.latest) : undefined;
      if (latest) entry.latest = latest;
      // version is an integer for EL Hubs before semantic versions (the frozen LEGACY_VERSIONS one); semver is the real one.
      const version = validAnyVersion(d.version);
      if (validSemver(version)) Object.assign(entry, { ...(LEGACY_VERSIONS[id] ? { version: LEGACY_VERSIONS[id] } : {}), semver: version });
      else if (version) entry.version = version;
    }
    plugins[id] = entry;
  }
  const b = parseBuzzEntry(buzz);
  const m = parseMobileEntry(mobile);
  const l = statuses?.["enrichlayer.linear"] === "installed" ? parseLinearEntry(linear) : null;
  return { v: REPORT_VERSION, plugins, catalog, ...(old.length ? { retired: old } : {}), ...(b ? { buzz: b } : {}), ...(m ? { mobile: { seenAt: mobileDay(m.seenAt) } } : {}),
    ...(l ? { linear: { state: l.state, checkedAt: mobileDay(l.checkedAt) } } : {}), updatedAt: new Date(now).toISOString() };
}
