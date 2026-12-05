import type { Observation } from "./readiness";
import { isFields, isOneOf } from "./types";

// ---- Linear: whether this person's Linear plugin has a working API key ----
//
// The Linear plugin records its last live issue-list check in sessionStorage under
// `el.readiness.v1:linear:<relay scope>` (see "Readiness"): "ready" when the query succeeded, "attention"
// with LINEAR_NO_KEY_SUMMARY when no key is saved, and "attention" with another summary when Linear refused
// the key or could not be reached. sessionStorage ends with the window, so EL Hub keeps the latest result in
// localStorage per relay scope and reports it as `linear: { state, checkedAt }`: one of LINEAR_STATES and the
// start of the check's UTC day. Never the key, the workspace or the error. Left out while Linear is not
// installed or has never been checked here. Only a change of state republishes (see reportKey).
export type LinearState = "connected" | "failing" | "no-key";
export const LINEAR_STATES: readonly LinearState[] = ["connected", "failing", "no-key"];
/** A Linear check's state and when it ran: unix seconds in a report, ms where EL Hub keeps it (readLinearSeen). */
export interface LinearSeen {
  state: LinearState;
  checkedAt: number;
}
/** A kept or reported Linear result, read from storage or a report: LINEAR_STATES and a finite checkedAt. */
const isLinearSeen = (v: unknown): v is LinearSeen => isFields(v) && isOneOf(LINEAR_STATES, v.state) && typeof v.checkedAt === "number" && Number.isFinite(v.checkedAt);
/** The summary linear/plugin.js records when no key is saved. */
export const LINEAR_NO_KEY_SUMMARY = "Connect your Linear account.";
export const LINEAR_KEY = "enrichlayer.hub:linearSeen";

/** A report's `linear` entry as { state, checkedAt } (checkedAt unix seconds), or null. */
export function parseLinearEntry(value: unknown): LinearSeen | null {
  if (!isFields(value) || Array.isArray(value) || !isOneOf(LINEAR_STATES, value.state)) return null;
  const c = value.checkedAt;
  return typeof c === "number" && Number.isInteger(c) && c > 0 && c < 1e11 ? { state: value.state, checkedAt: c } : null;
}

/** The report state for the Linear plugin's readiness observation (parseObservation), or null. */
export function linearStateOf(observation: Observation | null | undefined): LinearState | null {
  if (observation?.state === "ready") return "connected";
  if (observation?.state !== "attention" && observation?.state !== "unavailable") return null;
  return observation.summary === LINEAR_NO_KEY_SUMMARY ? "no-key" : "failing";
}

/** The kept Linear result for one relay scope as { state, checkedAt } (ms), or null; one dated after now counts as absent. */
export function readLinearSeen(raw: string | null, scope: string, now: number): LinearSeen | null {
  try {
    const all = JSON.parse(raw ?? "null");
    const entry = isFields(all) && !Array.isArray(all) ? all[scope] : null;
    return isLinearSeen(entry) && entry.checkedAt > 0 && entry.checkedAt <= now
      ? { state: entry.state, checkedAt: entry.checkedAt } : null;
  } catch {
    return null;
  }
}

/** The later of the kept result and this window's observation (parseObservation), as { state, checkedAt } (ms), or null. */
export function nextLinearSeen(kept: LinearSeen | null, observation: Observation | null | undefined): LinearSeen | null {
  const state = linearStateOf(observation);
  return state && observation && (!kept || observation.checkedAt > kept.checkedAt) ? { state, checkedAt: observation.checkedAt } : kept ?? null;
}

/** The stored map with this scope's result set; keeps the 8 most recently checked scopes. */
export function writeLinearSeen(raw: string | null, scope: string, seen: LinearSeen) {
  let all: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (isFields(parsed) && !Array.isArray(parsed)) all = parsed;
  } catch {}
  all[scope] = { state: seen.state, checkedAt: seen.checkedAt };
  const kept = Object.entries(all).filter((entry): entry is [string, LinearSeen] => isLinearSeen(entry[1]))
    .sort(([, a], [, b]) => b.checkedAt - a.checkedAt).slice(0, 8);
  return JSON.stringify(Object.fromEntries(kept));
}

export const utcDate = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
export const LINEAR_UNKNOWN_TITLE = "Nothing reported about Linear. This is not a no: the person has not opened Linear's issue list since updating EL Hub, or their EL Hub is not installed or is older than 1.1.0.";
export const LINEAR_COLUMN_NOTE = "Linear shows whether each person's Linear API key worked at their last Linear check; — means unknown, not no.";
const LINEAR_CELLS: Readonly<Partial<Record<string, readonly [string, string, string]>>> = {
  connected: ["Connected", "A Linear API key is saved and Linear's last live check succeeded.", "connected"],
  failing: ["Check failing", "A Linear API key is saved, but the last live check failed: Linear refused the key or could not be reached.", "check failing (key saved; Linear refused it or could not be reached)"],
  "no-key": ["No key", "Linear is installed, but no Linear API key is saved.", "no key (no Linear API key saved)"],
};
/** Team status Linear cell: { text, title, state, known }; "—" (unknown, not a no) without a reported state. */
export function linearCell(linear: LinearSeen | null | undefined) {
  const cell = linear && LINEAR_CELLS[linear.state];
  if (!linear || !cell) return { text: "—", title: LINEAR_UNKNOWN_TITLE, state: "unknown", known: false };
  return { text: cell[0], title: `${cell[1]} Last checked ${utcDate(linear.checkedAt)} (UTC).`, state: linear.state, known: true };
}
/** Text-only Details line (hub_get_team_status, the CLI) for a person whose report says how their Linear check went. */
export function linearDetail(linear: LinearSeen | null | undefined) {
  const cell = linear && LINEAR_CELLS[linear.state];
  return linear && cell ? `Linear: ${cell[2]}, last checked ${utcDate(linear.checkedAt)}` : "";
}
