import type { LinearSeen } from "./linear";
import type { NotPeopleList } from "./people";
import type { RelayEvent, ReportPluginEntry, StatusReport } from "./types";
import { latestReports } from "./buzz-entry";
import { meetsMinimum } from "./buzz-versions";
import { MIN_BUZZ } from "./silent-constants";
import { RETIRED, SELF_ID } from "./catalog";
import { ageText } from "./format";
import { linearCell, linearDetail } from "./linear";
import { MOBILE_DETAIL, mobileCell } from "./mobile";
import { REPORT_VERSION } from "./payload";
import { BOT_ROLES, nextNotPeopleList, notPeopleEventInput } from "./people";
import { REPORT_FRESH_MS, REPORT_STALE_MS, isHex } from "./status-report";
import { compareVersions, latestVersionOf, validSemver } from "./versions";

/** A team row's state (reportRowState, buildTeamRows), in STATE_ORDER. */
export type RowState = "old-hub" | "missing" | "outdated" | "remove" | "no-report" | "unclear" | "unchecked" | "all-set";

/** Optional plugins in a report, by name, per state (reportRowState). */
export interface OptionalLists {
  installed: string[];
  missing: string[];
  outdated: string[];
  unclear: string[];
}

/** reportRowState's lists of required plugins by name, its optional plugins and the row state it sets last. */
export interface ReportRowLists {
  missing: string[];
  outdated: string[];
  pinned: string[];
  unclear: string[];
  unchecked: string[];
  remove: string[];
  optional: OptionalLists;
  state?: RowState;
}

/** What keeps a person from "up to date" (personStatus), by plugin name; unsupportedBuzz: their Buzz version. */
export interface PersonIssues {
  missing: string[];
  outOfDate: string[];
  pinned: string[];
  couldNotCheck: string[];
  unsupportedBuzz?: string;
}

/** A catalog plugin as Team status reads it. */
export interface TeamPlugin {
  id: string;
  name: string;
  required?: boolean;
}

/** A Team status column: a catalog plugin, required or not. */
export interface TeamColumn {
  id: string;
  name: string;
  required: boolean;
}

/** What a profile says of a person, from a report reader (loadTeam) or a loaded row (applyStatusEvents). */
export type TeamProfile = Readonly<{ name?: unknown; picture?: unknown; isAgent?: unknown; bot?: unknown; nameIsFallback?: unknown }> | undefined;

/** A person's shown name (their profile's, else the start of their key) and their profile's https picture. */
export function profileIdentity(pubkey: string, p: TeamProfile) {
  const name = typeof p?.name === "string" && p.name.trim() && !p.nameIsFallback ? p.name.trim() : `${pubkey.slice(0, 8)}…`;
  const picture = typeof p?.picture === "string" && /^https:\/\//.test(p.picture) ? p.picture : undefined;
  return { name, picture };
}

/** One person in Team status (buildTeamRows); the report's lists and personStatus are assigned onto it. */
export interface TeamRow extends Omit<ReportRowLists, "optional"> {
  pubkey: string;
  name: string;
  picture: string | undefined;
  role: string | undefined;
  reportedAt: number | null;
  stale: boolean;
  version: number | undefined;
  optional?: OptionalLists;
  mobileUsed?: true;
  linear?: LinearSeen;
  noProfile?: true;
  status?: PersonStatusKey;
  marks?: Record<string, PluginMarkKey>;
  issues?: PersonIssues;
}

/** Team status counts (buildTeamRows). */
export interface TeamCounts {
  upToDate: number;
  oldHub: number;
  missing: number;
  outdated: number;
  remove: number;
  noReport: number;
  unclear: number;
  unchecked: number;
  bots: number;
  hidden: number;
  archived: number;
  noProfile: number;
  unsupportedBuzz: number;
}

/** buildTeamRows' result. */
export interface TeamRows {
  rows: TeamRow[];
  counts: TeamCounts;
  rosterAvailable: boolean;
  optionalPlugins: (string | undefined)[];
  columns: TeamColumn[];
}

/** A person an admin hid as an agent, as Team status lists them. */
export interface HiddenPerson {
  pubkey: string;
  name: string;
  picture?: string;
}

/** A loaded team (loadTeam), or the parts of one Team status reads. */
export interface LoadedTeam extends TeamRows {
  error?: undefined;
  memberKeys?: string[];
  rosterNote?: string;
  botNote?: string;
  notPeopleNote?: string;
  /** Why the status channel's reports could not be read (loadTeam), when they could not. */
  statusChannelNote?: string;
  botSignals?: Record<string, string[]>;
  admins?: string[];
  hiddenPeople?: HiddenPerson[];
  notPeopleLists?: Record<string, NotPeopleList>;
  loadedAt?: number;
}

const STATE_ORDER: Readonly<Record<RowState, number>> = { "old-hub": -1, missing: 0, outdated: 1, remove: 2, "no-report": 3, unclear: 4, unchecked: 5, "all-set": 6 };
const RETIRED_NAMES = new Map(RETIRED.map((r) => [r.id, r.name]));

/**
 * Per-member lists and state from one parsed report and the catalog ids/names.
 * missing: not installed; outdated: installed with an update available; pinned: installed from a tag,
 * another branch or another repository; unclear: install state unknown (or not in the report);
 * unchecked: installed, update state unknown (always so for v1 reports); remove: retired plugins still
 * installed (report.retired), by name.
 * state: "missing" (also when some are out of date) | "outdated" (also pinned) | "remove" | "unclear" |
 * "unchecked" | "all-set". ids are the required plugins and set the state; optionalIds never do, and
 * land in out.optional: { installed, missing, outdated, unclear } by name.
 */
export function reportRowState(report: StatusReport | undefined, ids: readonly string[], names: ReadonlyMap<string, string> = new Map(), retiredNames: ReadonlyMap<string, string> = RETIRED_NAMES,
  optionalIds: readonly string[] = []) {
  const out: ReportRowLists = { missing: [], outdated: [], pinned: [], unclear: [], unchecked: [], remove: [], optional: { installed: [], missing: [], outdated: [], unclear: [] } };
  for (const id of optionalIds) {
    const p = report?.plugins?.[id];
    const name = names.get(id) ?? id;
    if (p?.state === "not-installed") out.optional.missing.push(name);
    else if (p?.state !== "installed") out.optional.unclear.push(name);
    else {
      out.optional.installed.push(name);
      if (p.update === "available" || p.update === "pinned" || versionBehind(p, latestVersionOf(id))) out.optional.outdated.push(name + versionNote(p, latestVersionOf(id)));
    }
  }
  for (const id of report?.retired ?? []) out.remove.push(retiredNames.get(id) ?? id);
  for (const id of ids) {
    const p = report?.plugins?.[id];
    const name = names.get(id) ?? id;
    if (selfUnreported(id, p)) continue;
    if (p?.state === "not-installed") out.missing.push(name);
    else if (p?.state !== "installed") out.unclear.push(name);
    else if (p.update === "available" || versionBehind(p, latestVersionOf(id))) out.outdated.push(name + versionNote(p, latestVersionOf(id)));
    else if (p.update === "pinned") out.pinned.push(name);
    else if (p.update !== "current") out.unchecked.push(name);
  }
  out.state = out.missing.length ? "missing" : out.outdated.length || out.pinned.length ? "outdated" : out.remove.length ? "remove"
    : out.unclear.length ? "unclear" : out.unchecked.length ? "unchecked" : "all-set";
  return out;
}

// ---- Per-person status over the catalog: one helper for Team status, hub_get_team_status and the CLI ----

/** A plugin's state in a person's latest report (pluginMark). */
export type PluginMarkKey = "up-to-date" | "update-available" | "pinned" | "unknown" | "not-installed" | "no-data";

/** Per-plugin state from a person's latest report; one vocabulary for the matrix cells and the JSON. */
export const PLUGIN_MARKS: Readonly<Record<PluginMarkKey, string>> = {
  "up-to-date": "Up to date",
  "update-available": "Update available",
  pinned: "Pinned to an old version",
  unknown: "Installed, update status unknown",
  "not-installed": "Not installed",
  "no-data": "No data",
};

/**
 * True when a reported semantic version is lower than the latest this EL Hub knows. A report with only an integer
 * (an EL Hub before semantic versions) gives no version verdict: its own update state stands, so a mixed fleet
 * shows no false "Update available".
 */
const versionBehind = (entry: ReportPluginEntry | undefined, latest: string | undefined): entry is ReportPluginEntry & { semver: string } => Boolean(validSemver(entry?.semver) && validSemver(latest) && compareVersions(entry?.semver, latest) < 0);
/** " (v1.0.0, latest v1.1.0)" after a name when the report says which older version is installed. */
export const versionNote = (entry: ReportPluginEntry | undefined, latest: string | undefined) => (versionBehind(entry, latest) ? ` (v${entry.semver}, latest v${latest})` : "");

/** True for EL Hub's own entry when a report does not give its state (EL Hubs before it listed itself). */
const selfUnreported = (id: string, entry: ReportPluginEntry | undefined) => id === SELF_ID && entry?.state !== "installed" && entry?.state !== "not-installed";

/** entry: a parsed report plugin entry ({ state, update? }); reported: the person has a report at all. */
export function pluginMark(entry: ReportPluginEntry | undefined, reported = true, latest: string | undefined = undefined): PluginMarkKey {
  if (!reported) return "no-data";
  if (entry?.state === "not-installed") return "not-installed";
  if (entry?.state !== "installed") return "no-data"; // not in the report, or its state was unknown
  if (entry.update === "available" || versionBehind(entry, latest)) return "update-available";
  if (entry.update === "pinned") return "pinned";
  return entry.update === "current" ? "up-to-date" : "unknown";
}

/** Overall status per person, from required plugins only. rank orders the Team status table. */
/** A person's overall status (personStatus). */
export type PersonStatusKey = "not-installed" | "old-hub" | "not-up-to-date" | "partial" | "updating" | "up-to-date";

export const PERSON_STATUS: Readonly<Record<PersonStatusKey, { label: string; tone: "danger" | "warning" | "success"; rank: number }>> = {
  "not-installed": { label: "Not installed", tone: "danger", rank: 0 },
  "old-hub": { label: "Old EL Hub", tone: "danger", rank: 1 },
  "not-up-to-date": { label: "Not up to date", tone: "danger", rank: 2 },
  partial: { label: "Partially up to date", tone: "warning", rank: 3 },
  updating: { label: "Updating", tone: "success", rank: 4 },
  "up-to-date": { label: "Up to date", tone: "success", rank: 5 },
};

/**
 * { status, marks: { id: mark }, issues: { missing, outOfDate, pinned, couldNotCheck } (names, required only) }.
 * report: parsed status report or undefined; catalog: [{ id, name, required? }].
 * "up-to-date": every required plugin installed and current or unknown (unknown does not downgrade);
 * "updating": EL Hub itself up to date (its updater said so) and every other required plugin either that or only out
 * of date, in a fresh report (fresh: younger than REPORT_FRESH_MS) whose Buzz entry says its silent updates run
 * (buzz.silent "ok"): EL Hub updates the rest without the person, so the summary counts them as fine. Without that
 * evidence (Linux and Windows send no Buzz entry, a failing updater, a laptop closed for days) the status is as before;
 * "partial": at least one such and at least one missing, out of date, pinned or not reported;
 * "not-up-to-date": none; "not-installed": no report; "old-hub": a report older than REPORT_VERSION.
 */
export function personStatus(report: StatusReport | undefined, catalog: readonly TeamPlugin[] = [], fresh = false): { status: PersonStatusKey; marks: Record<string, PluginMarkKey>; issues: PersonIssues } {
  const marks = Object.fromEntries(catalog.map((c) => [c.id, pluginMark(report?.plugins?.[c.id], !!report, latestVersionOf(c.id))]));
  const issues: PersonIssues = { missing: [], outOfDate: [], pinned: [], couldNotCheck: [] };
  if (!report) return { status: "not-installed", marks, issues };
  // An older EL Hub also reported a supported Buzz still waiting for its updater as "unsupported": only below MIN_BUZZ counts.
  if (report.buzz?.silent === "unsupported" && !meetsMinimum(report.buzz.version)) issues.unsupportedBuzz = report.buzz.version;
  // EL Hub's own entry, when a report does not give it, is left out rather than counted as not reported.
  const required = catalog.filter((c) => c.required !== false && !selfUnreported(c.id, report.plugins?.[c.id]));
  let good = 0;
  for (const c of required) {
    const m = marks[c.id];
    if (m === "up-to-date" || m === "unknown") good++;
    else if (m === "not-installed") issues.missing.push(c.name);
    else if (m === "update-available") issues.outOfDate.push(c.name + versionNote(report.plugins?.[c.id], latestVersionOf(c.id)));
    else if (m === "pinned") issues.pinned.push(c.name);
    else issues.couldNotCheck.push(c.name);
  }
  if (isOldHub(report)) return { status: "old-hub", marks, issues };
  const updating = fresh && report.buzz?.silent === "ok" && marks[SELF_ID] === "up-to-date" && issues.outOfDate.length > 0 && !issues.missing.length && !issues.pinned.length &&
    !issues.couldNotCheck.length && !issues.unsupportedBuzz;
  if (updating) return { status: "updating", marks, issues };
  return { status: good === required.length ? "up-to-date" : good ? "partial" : "not-up-to-date", marks, issues };
}

/** The status chip's tooltip: why a person is not up to date. */
export function statusTitle(status: string | undefined, issues: Partial<PersonIssues> = {}) {
  if (status === "not-installed") return "No report: EL Hub not installed or never opened";
  if (status === "old-hub") return OLD_HUB_HINT;
  if (status === "updating") return `EL Hub is up to date and updates these by itself: ${(issues.outOfDate ?? []).join(", ")}`;
  const parts: string[] = [];
  if (issues.missing?.length) parts.push(`Missing: ${issues.missing.join(", ")}`);
  if (issues.outOfDate?.length) parts.push(`Update available: ${issues.outOfDate.join(", ")}`);
  if (issues.pinned?.length) parts.push(`Pinned to an old version: ${issues.pinned.join(", ")}`);
  if (issues.couldNotCheck?.length) parts.push(`Not reported: ${issues.couldNotCheck.join(", ")}`);
  if (issues.unsupportedBuzz) parts.push(unsupportedBuzzDetail(issues.unsupportedBuzz));
  return parts.length ? parts.join(" · ") : "Every team plugin is installed and none has an update waiting";
}

/** Team status line for a person on a Buzz below MIN_BUZZ, where team plugins never update by themselves. */
export const unsupportedBuzzDetail = (version: string) => `On Buzz ${version}, older than ${MIN_BUZZ}: automatic updates are off; plugins update with Update in EL Hub.`;

/**
 * Status counts and the Team status header line ("2 up to date · 1 partially · 0 not up to date · 1 not installed").
 * upToDate includes the people whose EL Hub is updating the rest (updating, also counted on its own).
 */
export function statusCounts(rows: readonly Pick<TeamRow, "status" | "issues">[] = []) {
  const c = { upToDate: 0, updating: 0, partial: 0, notUpToDate: 0, notInstalled: 0, oldHub: 0, unsupportedBuzz: 0 };
  const key: Readonly<Partial<Record<string, "upToDate" | "partial" | "notUpToDate" | "notInstalled" | "oldHub">>> = { "up-to-date": "upToDate", updating: "upToDate", partial: "partial", "not-up-to-date": "notUpToDate", "not-installed": "notInstalled", "old-hub": "oldHub" };
  for (const r of rows) {
    const counted = key[r.status ?? ""];
    if (counted) c[counted]++;
    if (r.status === "updating") c.updating++;
    if (r.issues?.unsupportedBuzz) c.unsupportedBuzz++;
  }
  return c;
}
export function statusLine(c: ReturnType<typeof statusCounts>) {
  return `${c.upToDate} up to date${c.updating ? ` (${c.updating} updating)` : ""} · ${c.partial} partially · ${c.notUpToDate} not up to date · ${c.notInstalled} not installed${c.oldHub ? ` · ${c.oldHub} old EL Hub` : ""}${c.unsupportedBuzz ? ` · ${c.unsupportedBuzz} on Buzz older than ${MIN_BUZZ}` : ""}`;
}

export const NO_REPORT_DETAIL = "EL Hub is not installed or has never been opened.";
/**
 * A report in an old format (isOldHub) says only that the EL Hub is old, not where it came from. The retired
 * el.hub is a different plugin id, so the current EL Hub installs beside it with one review and nothing to
 * delete; only an old enrichlayer.hub makes Buzz refuse the install ("already installed").
 */
export const OLD_HUB_DETAIL = "On an old EL Hub. To fix: in Settings → Plugins → Manage plugins → Add, use https://github.com/enrichlayer/buzz-plugins.git on main, folder hub, and approve Buzz's review. Only if Buzz says EL Hub is already installed: Settings → Plugins → EL Hub → ⋯ → Delete, then add it again the same way.";
export const ALL_SET_DETAIL = "All plugins installed and up to date.";

/**
 * The plain-text Details lines for one person, shared by Team status, hub_get_team_status and hub/report.mjs.
 * row: buildTeamRows row (status, marks, remove); columns: [{ id, name, required }].
 * Returns [{ text, quiet? }]; every line names plugins and appears only when it has entries. Required
 * plugins are all accounted for: Out of date, Not installed, Installed (listed whenever anything else is),
 * Not checked for updates, Not reported. Then Remove (retired plugins), a quiet Optional line and a quiet
 * Mobile line when the report says when their mobile app last registered (no line when it says nothing).
 * mobile false leaves the Mobile line out (the in-app table shows it in its own column, mobileCell). A quiet
 * Linear line (linearDetail) when the report says how their Linear check went; linear false leaves it out (linearCell).
 */
export function personDetails(row: TeamRow | null | undefined, columns: readonly TeamColumn[] = [], now = Date.now(), { mobile = true, linear = true } = {}): DetailLine[] {
  if (!row || row.status === "not-installed" || !row.marks) return [{ text: NO_REPORT_DETAIL }];
  const marked = row.marks;
  const names = (required: boolean, ...marks: PluginMarkKey[]) => columns.filter((c) => c.required === required && marks.includes(marked[c.id])).map((c) => c.name);
  const lines: DetailLine[] = [];
  if (row.issues?.unsupportedBuzz) lines.push({ text: unsupportedBuzzDetail(row.issues.unsupportedBuzz) });
  const add = (label: string, list: readonly string[], extra: { quiet?: true } = {}) => { if (list.length) lines.push({ text: `${label}: ${list.join(", ")}`, ...extra }); };
  if (row.status === "old-hub") {
    lines.push({ text: OLD_HUB_DETAIL });
    add("Installed", names(true, "up-to-date", "update-available", "pinned", "unknown"));
    add("Not installed", names(true, "not-installed"));
  } else {
    const outOfDate = columns.filter((c) => c.required && (marked[c.id] === "update-available" || marked[c.id] === "pinned"))
      .map((c) => (marked[c.id] === "pinned" ? `${c.name} (pinned to an old version)` : c.name));
    const missing = names(true, "not-installed");
    const unknown = names(true, "unknown");
    const unreported = columns.filter((c) => c.required && c.id !== SELF_ID && marked[c.id] === "no-data").map((c) => c.name);
    const current = names(true, "up-to-date");
    if (!outOfDate.length && !missing.length && !unknown.length && !unreported.length) lines.push({ text: ALL_SET_DETAIL });
    else {
      add("Out of date", outOfDate);
      add("Not installed", missing);
      add("Installed", current);
      add("Not checked for updates", unknown);
      add("Not reported", unreported);
    }
  }
  add("Remove", row.remove ?? []);
  const optionalIn = names(false, "up-to-date", "update-available", "pinned", "unknown");
  const optionalOut = names(false, "not-installed");
  const optional = [optionalIn.length ? `${optionalIn.join(", ")} installed` : "", optionalOut.length ? `${optionalOut.join(", ")} not installed` : ""].filter(Boolean);
  if (optional.length) lines.push({ text: `Optional: ${optional.join(" · ")}`, quiet: true });
  if (mobile && row.mobileUsed) lines.push({ text: MOBILE_DETAIL, quiet: true });
  if (linear && row.linear) lines.push({ text: linearDetail(row.linear), quiet: true });
  return lines;
}

/**
 * Joins the member roster with the latest reports. With roster null, lists the reporters only.
 * Drops bots (any detectBots signal, or profile isAgent) and archived identities; reporters who are
 * not members are left out. Bots are in no row and no count except counts.bots. Identities an admin
 * hid as agents (hidden, from resolveNotPeople) are dropped the same way and counted in counts.hidden.
 * catalog: [{ id, name, required? }] as this Hub knows it; a report that omits an id counts that id as unclear.
 * Only required entries (required !== false) decide a row's state; optional ones fill row.optional and
 * the returned optionalPlugins names.
 * counts.missing, counts.outdated and counts.remove count people with any; one person can be in several.
 * profile(pk) -> { name?, picture?, isAgent?, nameIsFallback? } | undefined; no profile at all sets row.noProfile.
 */
export function buildTeamRows({ roster, reports, catalog, profile = () => undefined, archived = new Set(), bots = new Map(), hidden = new Set(), now }: {
  roster: readonly Readonly<{ pubkey: string; role: string | undefined }>[] | null; reports: ReadonlyMap<string, StatusReport> | undefined; catalog: readonly TeamPlugin[] | undefined;
  profile?: (pubkey: string) => TeamProfile; archived?: ReadonlySet<string>; bots?: ReadonlyMap<string, readonly string[]>; hidden?: ReadonlySet<string>; now: number;
}): TeamRows {
  const names = new Map((catalog ?? []).map((r) => [r.id, r.name]));
  const ids = (catalog ?? []).filter((r) => r.required !== false).map((r) => r.id);
  const optionalIds = (catalog ?? []).filter((r) => r.required === false).map((r) => r.id);
  const reportsMap: ReadonlyMap<string, StatusReport> = reports instanceof Map ? reports : new Map();
  const members = roster ? roster : [...reportsMap.keys()].map((pubkey) => ({ pubkey, role: undefined }));
  const counts: TeamCounts = { upToDate: 0, oldHub: 0, missing: 0, outdated: 0, remove: 0, noReport: 0, unclear: 0, unchecked: 0, bots: 0, hidden: 0, archived: 0, noProfile: 0, unsupportedBuzz: 0 };
  const rows: TeamRow[] = [];
  const seen = new Set<string>();
  for (const { pubkey, role } of members) {
    if (!isHex(pubkey) || seen.has(pubkey)) continue;
    seen.add(pubkey);
    if (archived.has(pubkey)) { counts.archived++; continue; }
    let p: TeamProfile;
    try { p = profile(pubkey); } catch {}
    if (p?.isAgent || p?.bot === true || (typeof role === "string" && BOT_ROLES.has(role.toLowerCase())) || bots.get(pubkey)?.length) { counts.bots++; continue; }
    if (hidden.has(pubkey)) { counts.hidden++; continue; }
    const { name, picture } = profileIdentity(pubkey, p);
    const report = reportsMap.get(pubkey);
    const row: TeamRow = { pubkey, name, picture, role, reportedAt: report ? report.createdAt : null, stale: !!report && now - report.createdAt > REPORT_STALE_MS, version: report?.version, missing: [], outdated: [], pinned: [], unclear: [], unchecked: [], remove: [] };
    if (report?.mobile) row.mobileUsed = true;
    if (report?.linear) row.linear = report.linear;
    if (!p) { row.noProfile = true; counts.noProfile++; }
    Object.assign(row, personStatus(report, catalog ?? [], !!report && now - report.createdAt <= REPORT_FRESH_MS));
    if (row.issues?.unsupportedBuzz) counts.unsupportedBuzz++;
    if (!report) {
      row.state = "no-report";
      counts.noReport++;
    } else if (isOldHub(report)) {
      // The v1 lists still fill the row (what the old report says), but the person is not set up.
      Object.assign(row, reportRowState(report, ids, names, RETIRED_NAMES, optionalIds), { state: "old-hub" });
      counts.oldHub++;
    } else {
      Object.assign(row, reportRowState(report, ids, names, RETIRED_NAMES, optionalIds));
      if (row.missing.length) counts.missing++;
      if (row.outdated.length || row.pinned.length) counts.outdated++;
      if (row.remove.length) counts.remove++;
      if (row.state === "unclear") counts.unclear++;
      else if (row.state === "unchecked") counts.unchecked++;
      else if (row.state === "all-set") counts.upToDate++;
    }
    rows.push(row);
  }
  // Every row has a state by now (no-report, old-hub or reportRowState's); one without would sort as NaN, as before.
  rows.sort((a, b) => (a.state ? STATE_ORDER[a.state] : NaN) - (b.state ? STATE_ORDER[b.state] : NaN) || a.name.localeCompare(b.name));
  const columns = [...(catalog ?? []).filter((r) => r.required !== false), ...(catalog ?? []).filter((r) => r.required === false)]
    .map((r) => ({ id: r.id, name: r.name, required: r.required !== false }));
  return { rows, counts, rosterAvailable: !!roster, optionalPlugins: optionalIds.map((id) => names.get(id)), columns };
}

export const NO_PROFILE_LABEL = "no profile: check this is a person";

/** True for a report from an EL Hub older than REPORT_VERSION. */
export const isOldHub = (report: Pick<StatusReport, "version"> | null | undefined) => !!report && Number(report.version) < REPORT_VERSION;
export const OLD_HUB_LABEL = "Old EL Hub";
export const OLD_HUB_HINT = "On an old EL Hub. Add the current one from https://github.com/enrichlayer/buzz-plugins.git (main, folder hub); delete the old one first only if Buzz says EL Hub is already installed.";

/** One line per member; missing and out of date are combined when both apply. */
export function teamStatusLine(row: TeamRow) {
  if (row.state === "no-report") return "No report (Hub not installed or never opened)";
  if (row.state === "old-hub") return `${OLD_HUB_LABEL}: ${OLD_HUB_HINT}`;
  const buzz = row.issues?.unsupportedBuzz ? ` · ${unsupportedBuzzDetail(row.issues.unsupportedBuzz)}` : "";
  if (row.state === "all-set") return `All set & up to date${buzz}`;
  const line = teamStatusParts(row);
  return line ? line + buzz : buzz.slice(3);
}

function teamStatusParts(row: TeamRow) {
  const parts: string[] = [];
  if (row.missing?.length) parts.push(`Missing: ${row.missing.join(", ")}`);
  if (row.outdated?.length) parts.push(`Out of date: ${row.outdated.join(", ")}`);
  if (row.pinned?.length) parts.push(`Pinned to an old version: ${row.pinned.join(", ")}`);
  if (row.remove?.length) parts.push(`Remove: ${row.remove.join(", ")}`);
  if (parts.length) return parts.join(" · ");
  if (row.state === "unclear") return `Could not check: ${row.unclear.join(", ")}`;
  if (row.state === "unchecked") {
    if (row.version === 1) return "All installed · Update status not reported (older EL Hub)";
    return `All installed · Update status unknown: ${row.unchecked.join(", ")}`;
  }
  return "";
}

export function teamSummary(counts: TeamCounts) {
  const parts = [`${counts.upToDate} up to date`, ...(counts.oldHub ? [`${counts.oldHub} old EL Hub`] : []), `${counts.missing} missing`, `${counts.outdated ?? 0} out of date`, `${counts.noReport} no report`];
  if (counts.remove > 0) parts.push(`${counts.remove} to remove old plugins`);
  if (counts.unchecked > 0) parts.push(`${counts.unchecked} update status unknown`);
  if (counts.unclear > 0) parts.push(`${counts.unclear} could not check`);
  if (counts.unsupportedBuzz > 0) parts.push(`${counts.unsupportedBuzz} on Buzz older than ${MIN_BUZZ} (no automatic updates)`);
  if (counts.bots > 0) parts.push(`${counts.bots} bot${counts.bots === 1 ? "" : "s"} excluded`);
  if (counts.hidden > 0) parts.push(`${counts.hidden} agent${counts.hidden === 1 ? "" : "s"} excluded`);
  return parts.join(" / ");
}

const agentsText = (n: number) => `${n} agent${n === 1 ? "" : "s"} hidden`;

/** Reuses the previous row object for every person whose row is unchanged, so React keeps those rows as they are. */
export function mergeTeamRows(prevRows: readonly TeamRow[] = [], nextRows: readonly TeamRow[] = []) {
  const prev = new Map((prevRows ?? []).map((r) => [r.pubkey, r]));
  return (nextRows ?? []).map((r) => {
    const p = prev.get(r.pubkey);
    return p && JSON.stringify(p) === JSON.stringify(r) ? p : r;
  });
}

/**
 * Applies status report events to a loaded team without reloading it: only people whose latest report
 * is newer than the one their row shows get a rebuilt row; every other row object is kept. People who
 * are not listed (bots, hidden agents, non-members, members who joined since the load) are ignored
 * until the next full load. Returns { team, changed } with the pubkeys whose rows changed.
 */
export function applyStatusEvents<T extends Readonly<{ rows?: TeamRow[] }>>(team: T | null | undefined, events: readonly RelayEvent[] | null | undefined, catalog: readonly TeamPlugin[], now = Date.now()) {
  if (!team?.rows) return { team, changed: [] };
  let rows = team.rows;
  const changed: string[] = [];
  for (const [pubkey, report] of latestReports(events ?? [])) {
    const index = rows.findIndex((r) => r.pubkey === pubkey);
    if (index < 0) continue;
    const old = rows[index];
    if (old.reportedAt && report.createdAt <= old.reportedAt) continue;
    const profile = () => (old.noProfile ? undefined : { name: old.name, picture: old.picture });
    const row = buildTeamRows({ roster: [{ pubkey, role: old.role }], reports: new Map([[pubkey, report]]), catalog, profile, now }).rows[0];
    if (!row) continue;
    if (rows === team.rows) rows = [...rows];
    rows[index] = row;
    changed.push(pubkey);
  }
  return { team: changed.length ? { ...team, rows } : team, changed };
}

/** The newest report time held in a loaded team, in ms (0 when none). */
export const newestReportAt = (team: Pick<TeamRows, "rows"> | null | undefined) => Math.max(0, ...(team?.rows ?? []).map((r) => r.reportedAt ?? 0));

/** "Last update" cell: relative time, the exact time as a title, quiet when older than REPORT_STALE_MS. */
export function lastUpdateCell(row: Pick<TeamRow, "reportedAt"> | null | undefined, now = Date.now()) {
  if (!row?.reportedAt) return { text: "Never", title: "This person's EL Hub has never reported", old: false };
  return { text: ageText(row.reportedAt, now), title: new Date(row.reportedAt).toLocaleString(), old: now - row.reportedAt > REPORT_STALE_MS };
}

/** One Details line for a person (personDetails). */
export interface DetailLine {
  text: string;
  quiet?: true;
}

/**
 * What a collapsed Team status row says is behind, after the status chip: "Out of date: Linear, Standups" (pinned ones
 * included) and "Not installed: Deck", required plugins only, by name. "" when nothing is, or for no report or an old EL Hub.
 */
export function rowLagText(row: Pick<TeamRow, "status" | "marks"> | null | undefined, columns: readonly TeamColumn[] = []) {
  const marks = row?.marks;
  if (!marks || row.status === "not-installed" || row.status === "old-hub") return "";
  const names = (...wanted: PluginMarkKey[]) => columns.filter((c) => c.required && wanted.includes(marks[c.id])).map((c) => c.name);
  const outOfDate = names("update-available", "pinned");
  const missing = names("not-installed");
  return [outOfDate.length ? `Out of date: ${outOfDate.join(", ")}` : "", missing.length ? `Not installed: ${missing.join(", ")}` : ""].filter(Boolean).join(" · ");
}

/** A Team status row as teamStatusModel shows it. */
export interface DecoratedRow extends Omit<TeamRow, "linear"> {
  chip: { label: string; tone: string; title: string };
  /** rowLagText: what is behind, in the collapsed row. */
  lag: string;
  mobile: ReturnType<typeof mobileCell>;
  linear: ReturnType<typeof linearCell>;
  details: DetailLine[];
}

// teamStatusModel decorates each row once, so an unchanged row keeps one object across renders.
const decoratedRows = new WeakMap<TeamRow, DecoratedRow>();

/**
 * What the in-app Team status shows for a loadTeam result and the signed-in viewer: summary (the
 * statusLine), counts (statusCounts), rows sorted by status rank then name, each with chip
 * { label, tone, title }, mobile (mobileCell), linear (linearCell) and details (personDetails lines without Mobile or Linear), agentsHidden (automatic bots plus admin-hidden
 * agents), agentsLine, hidden (admin-hidden agents) and candidates (visible members an admin may mark
 * as agents; never the viewer). Only a roster owner/admin manages the list, and only when the lists
 * were read (otherwise a publish could drop entries).
 */
export function teamStatusModel(team: Partial<Omit<LoadedTeam, "error">> | null | undefined, viewer: string | undefined, now = Date.now()) {
  const canManage = !!team?.rosterAvailable && !team?.notPeopleNote && isHex(viewer) && (team?.admins ?? []).includes(viewer);
  const rank = (r: Pick<TeamRow, "status">) => (r.status ? PERSON_STATUS[r.status] : undefined)?.rank ?? 0;
  const rows = (team?.rows ?? []).map((row) => {
    const cached = decoratedRows.get(row);
    if (cached) return cached;
    const s = (row.status ? PERSON_STATUS[row.status] : undefined) ?? PERSON_STATUS["not-installed"];
    const decorated: DecoratedRow = { ...row, chip: { label: s.label, tone: s.tone, title: statusTitle(row.status, row.issues) }, lag: rowLagText(row, team?.columns ?? []), mobile: mobileCell(row.mobileUsed),
      linear: linearCell(row.linear), details: personDetails(row, team?.columns ?? [], now, { mobile: false, linear: false }) };
    decoratedRows.set(row, decorated);
    return decorated;
  }).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const counts = statusCounts(rows);
  const agentsHidden = (team?.counts?.bots ?? 0) + (team?.counts?.hidden ?? 0);
  return {
    canManage,
    summary: statusLine(counts),
    counts,
    rows,
    agentsHidden,
    agentsLine: `Showing people only. ${agentsText(agentsHidden)}.`,
    hidden: team?.hiddenPeople ?? [],
    candidates: canManage ? rows.filter((r) => r.pubkey !== viewer).map(({ pubkey, name, picture }) => ({ pubkey, name, picture })).sort((a, b) => a.name.localeCompare(b.name)) : [],
  };
}

/** The hide/show change an admin's "Which of these are agents?" selection makes against the hidden list. */
export function hideAgentsChange(hiddenPubkeys: readonly string[], selected: Iterable<string>) {
  const was = new Set(hiddenPubkeys);
  const now = new Set(selected);
  return { hide: [...now].filter((pk) => !was.has(pk)), show: [...was].filter((pk) => !now.has(pk)) };
}

/** The viewer's next hidden-agents list event input after hiding `hide` / restoring `show` (team: loadTeam output). */
export function notPeopleChange(team: Partial<Omit<LoadedTeam, "error">> | null | undefined, viewer: string, { hide = [], show = [] }: { hide?: readonly string[]; show?: readonly string[] } = {}) {
  const own = team?.notPeopleLists?.[viewer];
  const hidden = new Set((team?.hiddenPeople ?? []).map((p) => p.pubkey));
  return notPeopleEventInput(nextNotPeopleList({ own, hidden, hide, show }));
}
