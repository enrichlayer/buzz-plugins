// The Linear page's route to one issue. Linear's issue link rules (issueIdFromUrl, linearIssueReferenceFromUrl,
// linearMessageReferences) are the standard's optional module, src/standard/linear-links.ts, which Standups carries too.
import { isObject } from "./standard/json";

/**
 * Plugin-owned deep links accept a single canonical issue identifier, and optionally in: "panel" (the
 * "For you" sidebar card) to open it in the side panel beside the issues rather than as a full page.
 */
export function linearIssueRoute(params: unknown): { issue: string; panel?: boolean } | null {
  if (!isObject(params) || Array.isArray(params) ||
    Object.keys(params).some((key) => key !== "issue" && key !== "in") ||
    (params.in !== undefined && params.in !== "panel") ||
    typeof params.issue !== "string" || !/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(params.issue)) return null;
  return { issue: params.issue.toUpperCase(), ...(params.in === "panel" ? { panel: true } : {}) };
}

/** The Sprint tab's deep link ({ view: "sprint" }), which the For you card's sprint reminder opens. */
export function linearSprintRoute(params: unknown): boolean {
  return isObject(params) && !Array.isArray(params) && Object.keys(params).length === 1 && params.view === "sprint";
}
