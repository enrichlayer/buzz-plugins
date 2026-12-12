// "For you": what changed on the person's assigned issues since they last caught up.
import { formatSpan } from "./journey";
import type { Issue } from "./types";
import { isObject } from "./standard/json";

/** Each assigned issue's state name when the person caught up `at` (CAUGHT_UP_STATES_STORAGE); stored, so unchecked. */
export interface CaughtUpStates {
  at: string;
  states: Readonly<Record<string, unknown>>;
}

/** What changed on an issue since the person caught up; `from` is the stored state name. */
export type ForYouChange = { kind: "new" } | { kind: "updated" } | { kind: "moved"; from: unknown; to: string };

export const LAST_SEEN_STORAGE = "enrichlayer.linear.last-seen.v1";
/** Each assigned issue's status when the person last caught up, to tell what changed since. */
export const CAUGHT_UP_STATES_STORAGE = "enrichlayer.linear.caught-up-states.v1";
/** Whether the "Linear · For you" card is shown in Buzz's left sidebar (default true). */
export const SIDEBAR_STORAGE = "enrichlayer.linear.sidebar.v1";
/** Issue preview cards hidden by the viewer on this device, keyed by [scope, messageId, issueId]. */
export const HIDDEN_PREVIEWS_STORAGE = "enrichlayer.linear.hidden-previews.v1";
/** Per-channel personal mute choices for Linear issue preview cards on this device. */
export const QUIET_CHANNELS_STORAGE = "enrichlayer.linear.quiet-channels.v1";
/** Issues the "For you" card lists before its "N more in Linear" row. */
export const FOR_YOU_LIMIT = 5;
export const PLUGIN_ID = "enrichlayer.linear";
export const PAGE_ID = "issues";
/** How often Buzz's "Linear · For you" sidebar card reloads the assigned issues while it is shown. */
export const FOR_YOU_REFRESH_MS = 5 * 60 * 1000;

/** Whether stored JSON is caught-up states: a time and an object of state names. */
export function isCaughtUpStates(value: unknown): value is CaughtUpStates {
  return isObject(value) && typeof value.at === "string" && isObject(value.states);
}

/** Issues updated after the last visit, newest first. */
export function changedSince<T extends Pick<Issue, "updatedAt">>(issues: readonly T[], lastSeen: string): T[] {
  const since = Date.parse(lastSeen ?? "");
  if (!Number.isFinite(since)) return [];
  return issues
    .filter((issue) => Date.parse(issue.updatedAt) > since)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** The status of every assigned issue at the moment the person caught up. */
export function caughtUpStates(issues: readonly Pick<Issue, "id" | "state">[], at: string): CaughtUpStates {
  return { at, states: Object.fromEntries(issues.map((issue) => [issue.id, issue.state?.name ?? ""])) };
}

/**
 * What changed on an issue since the person caught up: "new" (assigned since), "moved" (another
 * status) or "updated" (a comment or an edit). Without the states recorded at that moment, "updated".
 */
export function forYouChange(issue: Pick<Issue, "id" | "state">, baseline: CaughtUpStates | null, lastSeen: string): ForYouChange {
  const states = baseline?.at === lastSeen ? baseline.states : null;
  if (!states || typeof states !== "object") return { kind: "updated" };
  if (!Object.hasOwn(states, issue.id)) return { kind: "new" };
  const to = issue.state?.name ?? "";
  return states[issue.id] === to ? { kind: "updated" } : { kind: "moved", from: states[issue.id], to };
}

/** "1 new · 2 moved · 1 updated": the For you card's summary of a list of forYouChange results. */
export function forYouSummary(changes: readonly Pick<ForYouChange, "kind">[]): string {
  const counts: Record<string, number> = { new: 0, moved: 0, updated: 0 };
  for (const change of changes) counts[change.kind] += 1;
  return Object.keys(counts).filter((kind) => counts[kind]).map((kind) => `${counts[kind]} ${kind}`).join(" · ");
}

/** One line on what changed, for a tooltip: "Moved Backlog → In Progress", "Newly assigned · Todo". */
export function forYouChangeText(issue: Pick<Issue, "state">, change: ForYouChange): string {
  const state = issue.state?.name || "No status";
  if (change.kind === "moved") return `Moved ${change.from || "No status"} → ${state}`;
  return `${change.kind === "new" ? "Newly assigned" : "Updated"} · ${state}`;
}

/** The age of a change as the short text at a sidebar row's end: "now", "58m", "3h", "2d". */
export function forYouAge(updatedAt: string, now = Date.now()): string {
  const span = now - Date.parse(updatedAt);
  return span < 60_000 ? "now" : formatSpan(span);
}
