import type { HubInstaller } from "./host-types";
import type { UpdateQueue, UpdateSnapshot } from "./standard/host";
import type { CatalogRow, Details, InstallStatus, RetiredPlugin, SetupStep, SnapshotSummary, StatusCounts, UpdateAttempt, ValidRow } from "./types";
import { REMINDER_GAP_MS, RETIRED, SELF_ID } from "./catalog";
import { list } from "./standard/json";

// ---- Status helpers ----

/** A plugin row's chip (rowChip). */
export interface RowChip {
  tone: "success" | "warning" | "unknown";
  label: string;
  title?: string;
}

/** A catalog id with the update token Buzz's snapshot holds for it, if any (candidateTokens). */
export interface CandidateToken {
  id: string;
  token?: string;
}

/** Maps the host answer to "installed" | "absent" | "unknown". A missing method is unknown, not absent. */
export function readStatus(installer: HubInstaller | null | undefined, id: string): InstallStatus {
  try {
    if (typeof installer?.getInstallationStatus !== "function") return "unknown";
    const s = installer.getInstallationStatus(id);
    return s === "installed" || s === "absent" ? s : "unknown";
  } catch {
    return "unknown";
  }
}

/** Retired plugin ids that are installed here, in RETIRED order. statuses: installer status per id. */
export function installedRetired(statuses: Readonly<Record<string, string>> | null | undefined, retired: readonly RetiredPlugin[] = RETIRED) {
  return retired.filter((r) => statuses?.[r.id] === "installed").map((r) => r.id);
}

/** Plain steps to remove one plugin by hand, from the Buzz Manage plugins screen (upstream PluginMenu). */
export function removeSteps(name: string) {
  return `In Settings → Plugins → Manage plugins, open ${name}, choose ⋯ (More actions) → Delete, then Delete plugin.`;
}

/**
 * Counts over the valid rows: { missing, unknown, installed, outdated, pinned, remove }.
 * details: { id: { update } }; retired: installed retired ids (installedRetired).
 */
export function countStatuses(rows: readonly CatalogRow[], statuses: Readonly<Record<string, string>>, details: Details | null | undefined, retired: readonly string[] = []) {
  const out: StatusCounts = { missing: 0, unknown: 0, installed: 0, outdated: 0, pinned: 0, remove: Array.isArray(retired) ? retired.length : 0 };
  for (const r of rows) {
    if (!r.ok) continue;
    const s = statuses[r.id];
    if (s === "installed") {
      out.installed++;
      if (details?.[r.id]?.update === "available") out.outdated++;
      else if (details?.[r.id]?.update === "pinned") out.pinned++;
    } else if (s === "absent") out.missing++;
    else out.unknown++;
  }
  return out;
}

/** Required rows (and invalid rows, so their errors still show with the team plugins) vs valid optional rows. */
export const requiredRows = (rows: readonly CatalogRow[]) => rows.filter((r) => !r.ok || r.required !== false);
export const optionalRows = (rows: readonly CatalogRow[]) => rows.filter((r): r is ValidRow => r.ok && r.required === false);

/** Page header text. */
export function summary({ missing, unknown, outdated = 0, pinned = 0, remove = 0 }: Pick<StatusCounts, "missing" | "unknown"> & Partial<StatusCounts>) {
  const parts: string[] = [];
  if (missing > 0) parts.push(`${missing} to install`);
  if (outdated > 0) parts.push(`${outdated} to update`);
  if (pinned > 0) parts.push(`${pinned} on an old version`);
  if (remove > 0) parts.push(`${remove} to remove`);
  if (parts.length) return parts.join(", ");
  if (unknown > 0) return "Could not check yet";
  return "All installed";
}

/** Checklist chip. update: "available" | "current" | "pinned" | "unknown" | undefined (only read when installed). */
export function statusChip(status: string | undefined, update: string | undefined) {
  if (status === "installed") {
    if (update === "available") return "Update available";
    if (update === "pinned") return "Pinned to an old version";
    return update === "current" ? "Up to date" : "Installed";
  }
  return status === "absent" ? "Not installed" : "Unknown";
}

/**
 * The plugin row's chip in the fixed action column: { tone, label, title? }. Short labels so every state
 * fits the same column; the row text carries the longer hints. "Installed" without a verdict is
 * visually distinct (dashed outline) and explains itself in the title. checking: EL Hub's first updater run is
 * still to finish, so a plugin without a verdict is "Checking…" rather than "Not checked".
 */
export function rowChip(status: string | undefined, update: string | undefined, checking = false): RowChip {
  if (status === "installed") {
    if (update === "available") return { tone: "warning", label: "Update available" };
    if (update === "pinned") return { tone: "warning", label: "Old version", title: "An old copy (from a tag, another address or before version numbers). The line under the plugin says what happens next" };
    if (update === "current") return { tone: "success", label: "Up to date" };
    if (checking) return { tone: "unknown", label: "Checking…", title: "Installed. EL Hub is checking it against the team's plugin list" };
    return { tone: "unknown", label: "Not checked", title: "Installed. Buzz hasn't checked this one for updates" };
  }
  if (status === "absent") return { tone: "warning", label: "Not installed" };
  return { tone: "unknown", label: "Unknown", title: "Buzz did not say whether this plugin is installed" };
}

/**
 * When Buzz's checker last finished, in epoch ms, or null. Only Buzz's own times count: the snapshot's
 * checkedAt and the verdict times copied from earlier snapshots (pluginUpdateState), never when Hub
 * asked. The snapshot's checkedAt is reset when the installed set changes (a new install), while the
 * per-plugin verdicts it produced still stand, so the newest of those is the honest "last checked".
 * Times after `now` are ignored, so a skewed clock cannot read as "just now".
 */
export function lastCheckedAt(checker: Readonly<{ checkedAt?: unknown }> | null | undefined, details: Readonly<Record<string, Readonly<{ checkedAt?: unknown }> | null | undefined>> | null = {}, now = Infinity) {
  const times = [Number(checker?.checkedAt), ...Object.values(details ?? {}).map((d) => Number(d?.checkedAt))].filter((t) => Number.isFinite(t) && t > 0 && t <= now);
  return times.length ? Math.max(...times) : null;
}

/** The update queue's final state, or null while it is still running. */
export function queueOutcome(queue: UpdateQueue | null | undefined) {
  const s = queue?.status;
  return s === "completed" || s === "cancelled" || s === "failed" || s === "partial" ? s : null;
}

/** [{ id, token? }] for each id from this snapshot's candidates. Read at the moment of use, never kept. */
export function candidateTokens(snapshot: UpdateSnapshot | null | undefined, ids: readonly string[]): CandidateToken[] {
  const candidates = list(snapshot?.candidates);
  return ids.map((id) => {
    const c = candidates.find((x) => x && x.id === id && typeof x.token === "string");
    return c ? { id, token: c.token } : { id };
  });
}

export const secondsText = (ms: number) => `${Math.max(0, Math.round(ms / 1000))} s`;
/** "fresh, checkedAt 12 s before" for a snapshot summary { status, checkedAt } taken at `at`. */
export const snapshotText = (s: SnapshotSummary | null | undefined, at: number) => !s ? "no snapshot"
  : `${s.status ?? "?"}, checkedAt ${Number(s.checkedAt) > 0 ? `${secondsText(at - Number(s.checkedAt))} before` : "none"}`;

/** Plain Diagnostics lines for the last update request (requestUpdates). Ids and results only, no tokens. */
export function updateRequestLines(attempt: UpdateAttempt | null | undefined) {
  if (!attempt) return ["last update request: none"];
  const has = (list: UpdateAttempt["candidates"]) => (list ?? []).map((c) => `${c.id} ${c.token ? "candidate with token" : "no candidate"}`).join("; ") || "none";
  return [
    `last update request: ${new Date(attempt.at).toISOString()}`,
    `  ids: ${attempt.ids.join(", ")}`,
    ...(attempt.silent ? [`  silent update first: ${attempt.silent}`] : []),
    `  snapshot before try 1: ${snapshotText(attempt.before, attempt.at)}${attempt.waited != null ? ` (waited ${secondsText(attempt.waited)} for a running check)` : ""}`,
    `  candidates for try 1: ${has(attempt.candidates)}`,
    `  try 1: ${attempt.try1 ?? "not reached"}`,
    `  refresh: ${attempt.refresh ?? "not needed"}`,
    ...(attempt.candidates2 ? [`  snapshot before try 2: ${snapshotText(attempt.before2, attempt.at2 ?? NaN)}`, `  candidates for try 2: ${has(attempt.candidates2)}`] : []),
    `  try 2: ${attempt.try2 ?? "not needed"}`,
    `  fallback: ${attempt.fallback ?? "not needed"}`,
    ...(attempt.result ? [`  result: ${attempt.result}`] : []),
  ];
}

// ---- Set me up: everything needing action, one Buzz review at a time ----

/** What setupQueue reads (see there). */
export interface SetupQueueInput {
  rows?: readonly CatalogRow[];
  statuses?: Readonly<Record<string, string>>;
  details?: Details;
  retired?: readonly string[];
  retiredList?: readonly RetiredPlugin[];
}

/**
 * The Set me up steps, in order: installs of missing required plugins (catalog order), then updates of
 * required plugins Buzz lists with one, then retired plugins to remove. rows: validateCatalog output;
 * statuses, details: as on the page; retired: installed retired ids.
 * Step: { kind: "install" | "update" | "remove", id, name, source? (install) }. An update step runs the
 * same requestUpdates as the row's Update (tokens are read when it runs). Optional plugins keep their own
 * Install and Update; unknown states are skipped; a current plugin is never uninstalled.
 */
export function setupQueue({ rows = [], statuses = {}, details = {}, retired = [], retiredList = RETIRED }: SetupQueueInput = {}) {
  const steps: SetupStep[] = [];
  const valid = rows.filter((r): r is ValidRow => r.ok && r.required !== false);
  for (const r of valid) if (statuses[r.id] === "absent" && r.source) steps.push({ kind: "install", id: r.id, name: r.name, source: r.source });
  for (const r of valid) if (statuses[r.id] === "installed" && details[r.id]?.update === "available") steps.push({ kind: "update", id: r.id, name: r.name });
  for (const id of retired) {
    const r = retiredList.find((x) => x.id === id);
    if (r) steps.push({ kind: "remove", id, name: r.name });
  }
  // EL Hub's own update last: approving it reloads EL Hub, which ends the run.
  return [...steps.filter((s) => s.id !== SELF_ID || s.kind !== "update"), ...steps.filter((s) => s.id === SELF_ID && s.kind === "update")];
}

const STEP_VERB: Readonly<Partial<Record<string, string>>> = { install: "Install", update: "Update", remove: "Remove" };
/** "Install Linear". */
export const stepLabel = (step: Readonly<{ kind: string; name: string }>) => `${STEP_VERB[step.kind] ?? step.kind} ${step.name}`;
/** "2 of 5" for the zero-based index. */
export const progressText = (index: number, total: number) => `${Math.min(index + 1, total)} of ${total}`;

export function reminderText(missing: number) {
  return missing === 1 ? "1 company plugin to install" : `${missing} company plugins to install`;
}

/** True when something is missing and the last reminder is at least 20h old (or unreadable, or in the future). */
export function reminderDue(missing: number, last: unknown, now: number) {
  if (!(missing > 0)) return false;
  const t = typeof last === "string" && last.trim() !== "" ? Number(last) : typeof last === "number" ? last : NaN;
  if (!Number.isFinite(t) || t <= 0 || t > now) return true;
  return now - t >= REMINDER_GAP_MS;
}
