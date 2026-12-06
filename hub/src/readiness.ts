import type { RelaySnapshot } from "@buzz/author";
import type { CatalogRow, CheckerSummary, Details } from "./types";
import { countStatuses, requiredRows, statusChip } from "./status";
import { isHex } from "./status-report";
import { REVISION_CHARS } from "./update-state";
import { isObject } from "./standard/json";

// ---- Readiness: credential and local-service checks the other plugins record (moved from Setup) ----
//
// Operator (deck) and Provision write their last check result to sessionStorage under
// `el.readiness.v1:<id>:<scope>` and fire `el-readiness-changed`; the theme sets
// data-el-buzz-theme-status on <html>. Hub only reads these, and each row opens the plugin page
// that runs the real check. No host grants: nothing here touches files, programs or the network.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const READINESS_KEY = "el.readiness.v1";
export type ReadinessState = "ready" | "attention" | "unavailable";
const READINESS_STATES: ReadonlySet<unknown> = new Set<ReadinessState>(["ready", "attention", "unavailable"]);
const isReadinessState = (v: unknown): v is ReadinessState => READINESS_STATES.has(v);

/** An observation's age (observationAge). */
export interface ObservationAge {
  label: string;
  changesAt: number;
  stale: boolean;
}

/** One check result another plugin recorded (parseObservation). */
export interface Observation {
  state: ReadinessState;
  summary: string;
  checkedAt: number;
  age: ObservationAge;
  checkId: string | null;
}

/** Where a Readiness row leads: a plugin page (with params) or a settings card. */
export type ReadinessTarget = { pluginId: string; pageId: string; params?: Readonly<Record<string, string>> } | { settings: string };

/** One Readiness row (readinessChecks). state adds "stale" (ready but a day old) and "unknown" (never checked here). */
export interface ReadinessCheck {
  id: string;
  title: string;
  owner: string;
  action: string;
  state: ReadinessState | "stale" | "unknown";
  summary: string;
  checkedAt?: number;
  age?: ObservationAge;
  target: ReadinessTarget;
}


/** { label, changesAt, stale }: "3 hours ago", when the label next changes, and whether a day has passed. */
export function observationAge(checkedAt: number, now: number): ObservationAge {
  const elapsed = Math.max(0, now - checkedAt);
  const unit = elapsed < HOUR ? MINUTE : elapsed < DAY ? HOUR : DAY;
  const count = Math.floor(elapsed / unit);
  const name = unit === MINUTE ? "minute" : unit === HOUR ? "hour" : "day";
  return {
    label: count ? `${count} ${name}${count === 1 ? "" : "s"} ago` : "just now",
    changesAt: checkedAt + (count + 1) * unit,
    stale: elapsed >= DAY,
  };
}

/** One stored check result (the raw sessionStorage string), or null when absent, malformed or from the future. */
export function parseObservation(raw: string | null, now: number): Observation | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (!isObject(data) || !isReadinessState(data.state) || typeof data.checkedAt !== "number" || !Number.isFinite(data.checkedAt) || data.checkedAt <= 0 ||
        data.checkedAt > now || typeof data.summary !== "string") return null;
    return {
      state: data.state, summary: data.summary.slice(0, 180), checkedAt: data.checkedAt, age: observationAge(data.checkedAt, now),
      checkId: typeof data.checkId === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(data.checkId) ? data.checkId : null,
    };
  } catch {
    return null;
  }
}

/**
 * The Readiness rows. statuses: installer status per plugin id; observations: { machine, roles, linear }
 * from parseObservation; themeStatus: the theme's <html> attribute. A check is left out while its plugin
 * is not installed (installing it is the Plugins list's job). state: "ready" | "attention" |
 * "unavailable" | "stale" (ready but a day old) | "unknown" (never checked in this window).
 * target: { pluginId, pageId, params? } or { settings } for the page that runs the real check.
 */
export function readinessChecks({ statuses = {}, observations = {}, themeStatus = null }: ReadinessInput = {}) {
  const checks: ReadinessCheck[] = [];
  const dependency = (id: string, title: string, owner: string, action: string, pageId: string, observation: Observation | null | undefined,
    instructions: string, params?: Readonly<Record<string, string>>) => {
    if (statuses[`enrichlayer.${id}`] === "absent") return;
    const state = observation?.state ?? "unknown";
    checks.push({
      id, title, owner, action,
      state: observation?.age?.stale && state === "ready" ? "stale" : state,
      summary: observation?.summary ?? instructions,
      ...(observation ? { checkedAt: observation.checkedAt, age: observation.age } : {}),
      target: { pluginId: `enrichlayer.${id}`, pageId, ...(params ? { params } : {}) },
    });
  };
  const { machine, roles, linear } = observations;
  dependency("deck", "Machine dependencies", "Operator · Setup health", "Inspect machine checks", "operator", machine,
    "Open Setup health in Operator to read this machine's checks.", { topic: "setup-health", ...(machine?.checkId ? { finding: machine.checkId } : {}) });
  dependency("linear", "Linear connection", "Linear", "Open Linear connection", "issues", linear,
    "Open the live Linear issue list to check your connection.");
  dependency("provision", "Team agent roles", "Provision", "Inspect agent roles", "provision", roles,
    "In Provision, choose Check team agents to inspect this community's roles.", roles?.checkId ? { role: roles.checkId } : undefined);
  if (statuses["enrichlayer.el-buzz-theme"] !== "absent") {
    const theme: ReadinessCheck = { id: "theme", title: "Appearance", owner: "Enrich Layer theme", action: "Open theme settings",
      target: { settings: "enrichlayer.el-buzz-theme/el-buzz-theme" }, state: "unknown", summary: "Open theme settings to inspect this window's palette." };
    if (themeStatus === "check") Object.assign(theme, { state: "attention", summary: "Some dark colors differ in this window" });
    if (themeStatus === "active") Object.assign(theme, { state: "ready", summary: "Dark palette verified in this window" });
    if (themeStatus === "inactive") Object.assign(theme, { state: "ready", summary: "Using the stock light palette in this window" });
    checks.push(theme);
  }
  return checks;
}

/** What readinessChecks reads (see there). */
export interface ReadinessInput {
  statuses?: Readonly<Record<string, string>>;
  observations?: Readonly<{ machine?: Observation | null; roles?: Observation | null; linear?: Observation | null }>;
  themeStatus?: string | null;
}

/** Readiness headline: "2 need attention", "3 to check" or "All checks passed". */
export function readinessSummary(checks: readonly ReadinessCheck[]) {
  const attention = checks.filter((c) => c.state === "attention" || c.state === "unavailable" || c.state === "stale").length;
  const unknown = checks.filter((c) => c.state === "unknown").length;
  if (attention) return `${attention} need${attention === 1 ? "s" : ""} attention`;
  if (unknown) return `${unknown} to check`;
  return checks.length ? "All checks passed" : "Nothing to check";
}

/** Community host from the relay scope (`origin:viewer`), never a guessed value. */
export function communityHost(connection: RelaySnapshot | null | undefined) {
  const scope = typeof connection?.scope === "string" ? connection.scope : typeof connection?.session?.scope === "string" ? connection.session.scope : "";
  if (!scope) return "";
  const scoped = /^(.*):([0-9a-f]{64})$/.exec(scope);
  try {
    return new URL(scoped ? scoped[1] : scope).host;
  } catch {
    return "";
  }
}

export const SETUP_REPORT_MAX = 4000;

/** What setupReportText reads (see there). */
export interface SetupReportInput {
  host: string;
  viewer: string | undefined;
  rows?: readonly CatalogRow[];
  statuses?: Readonly<Record<string, string>>;
  details?: Details;
  checker: CheckerSummary | null;
  generatedAt?: string;
  extra?: readonly string[];
}

/**
 * Plain-text setup report to copy or send to a channel (moved from Setup). No credentials, paths or
 * account data: plugin names and ids, install and update states, short revisions, the community host
 * and the first 8 characters of the person's key.
 */
export function setupReportText({ host, viewer, rows = [], statuses = {}, details = {}, checker, generatedAt, extra = [] }: SetupReportInput) {
  const valid = rows.filter((r) => r.ok);
  const required = requiredRows(valid);
  const c = countStatuses(required, statuses, details);
  const lines = [
    "**EL Hub setup report**",
    `Team plugins: ${c.installed} of ${required.length} installed · ${c.missing} to install · ${c.outdated} to update${c.pinned ? ` · ${c.pinned} pinned` : ""}${c.unknown ? ` · ${c.unknown} unknown` : ""}`,
    ...(generatedAt ? [`Generated: ${generatedAt}`] : []),
    "",
    `Community: ${host || "unknown"}`,
    `Identity: ${isHex(viewer) ? `${viewer.slice(0, 8)}…` : "not connected"}`,
    "",
  ];
  for (const r of valid) {
    const d = details[r.id] ?? {};
    const rev = d.revision ? ` · ${String(d.revision).slice(0, REVISION_CHARS)}` : "";
    lines.push(`- ${r.name} (${r.id})${r.required === false ? " · optional" : ""}: ${statusChip(statuses[r.id], d.update)}${rev}`);
  }
  for (const line of extra) lines.push(line);
  const at = Number(checker?.checkedAt);
  lines.push("", checker ? `Update check: ${checker.status ?? "unknown"}${at > 0 ? ` · ${new Date(at).toISOString()}` : ""}` : "Update check: unavailable");
  const text = lines.join("\n");
  return text.length > SETUP_REPORT_MAX ? `${text.slice(0, SETUP_REPORT_MAX - 1)}…` : text;
}
