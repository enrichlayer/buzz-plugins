// Saved issue views on this device: which issues belong in a view, a sync's changes applied to it, and the views
// kept in localStorage for one Linear credential.
import { boardScopeKey } from "./board";
import { BROWSE_ISSUE_LIMIT } from "./search";
import type { Issue, QueryData } from "./types";
import { isObject } from "./standard/json";
import type { KeyValueStorage } from "./standard/storage";
import { readStoredJson, removeStored } from "./standard/storage";

/** One saved view: its issues and when it was last synced, read in full and used. */
export interface SavedView {
  issues: Issue[];
  syncedAt: number;
  fullAt: number;
  usedAt: number;
}

/** The saved views for one credential, the viewer they belong to and the teams (WorkflowStates) last read. */
export interface SavedViews {
  viewerId: string;
  teams: QueryData["workflowStates"] | null;
  views: Record<string, SavedView>;
}

/** A saved view's name: "mine" or "team:<id>", with ":closed" when it includes closed issues. */
export const savedViewName = (team: { id: string } | null, includeClosed: boolean): string => `${boardScopeKey(team)}${includeClosed ? ":closed" : ""}`;

/** Whether an issue belongs in a saved view: its team (or assigned to the viewer), open unless closed are included, not archived. */
export function issueInView(issue: Issue | null | undefined, name: string, viewerId: string): boolean {
  if (!issue || issue.archivedAt || issue.trashed) return false;
  const [scope, id, closed] = name.split(":");
  if (scope === "team" ? issue.team?.id !== id : !viewerId || issue.assignee?.id !== viewerId) return false;
  return closed === "closed" || !["completed", "canceled"].includes(issue.state?.type);
}

/**
 * A saved view after a sync: each changed issue that still belongs is updated in place (or added at
 * the top, the view being newest first); one that no longer belongs (closed, moved to another team,
 * unassigned, archived or trashed) is dropped. Unchanged issues keep their objects and order.
 */
export function applyIssueChanges(issues: readonly Issue[], changed: readonly Issue[], name: string, viewerId: string): Issue[] {
  const updates = new Map(changed.map((issue) => [issue.id, issue]));
  const kept: Issue[] = [];
  for (const issue of issues) {
    const update = updates.get(issue.id);
    if (!update) kept.push(issue);
    else if (issueInView(update, name, viewerId)) kept.push({ ...issue, ...update });
  }
  const present = new Set(issues.map((issue) => issue.id));
  const added = changed.filter((issue) => !present.has(issue.id) && issueInView(issue, name, viewerId))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return [...added, ...kept].slice(0, BROWSE_ISSUE_LIMIT);
}

/** Saved issue views on this device: versioned, owned by one Linear key, at most a few views of BROWSE_ISSUE_LIMIT. */
export const SAVED_VIEWS_STORAGE = "enrichlayer.linear.saved-views.v1";
export const SAVED_VIEWS_MAX = 5;
/** The saved views' overall size in characters; least recently used views go first past it. */
export const SAVED_VIEWS_MAX_CHARS = 1_600_000;

/** A short, non-reversible fingerprint of the Linear credential, so a saved copy never crosses accounts. */
export function savedViewsOwner(key: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(36);
}

// Storage boundary: readSavedViews keeps saved teams whose teams.nodes is a list, and a saved issue with a string id
// and identifier, as it always has; the rest of each is what this plugin saved (writeSavedViews).
const isSavedTeams = (teams: unknown): teams is QueryData["workflowStates"] => isObject(teams) && isObject(teams.teams) && Array.isArray(teams.teams.nodes);

/** The saved views for this credential: { viewerId, teams, views: { name: { issues, syncedAt, fullAt, usedAt } } }. Corrupt data reads as empty. */
export function readSavedViews(storage: KeyValueStorage | null | undefined, key: string): SavedViews {
  const empty: SavedViews = { viewerId: "", teams: null, views: {} };
  if (!key) return empty;
  // `?? null`: no storage reads nothing (the standard's helpers take undefined as "this window's").
  const value = readStoredJson(SAVED_VIEWS_STORAGE, storage ?? null);
  if (!isObject(value) || value.v !== 1 || value.owner !== savedViewsOwner(key) || typeof value.views !== "object" || !value.views) return empty;
  const views: Record<string, SavedView> = {};
  for (const [name, view] of Object.entries(value.views)) {
    if (!/^(mine|team:[^:]+)(:closed)?$/.test(name) || !isObject(view) || !Array.isArray(view.issues)) continue;
    const issues = view.issues.filter((issue): issue is Issue => isObject(issue) && typeof issue.id === "string" && typeof issue.identifier === "string");
    views[name] = { issues: issues.slice(0, BROWSE_ISSUE_LIMIT), syncedAt: Number(view.syncedAt) || 0,
      fullAt: Number(view.fullAt) || 0, usedAt: Number(view.usedAt) || 0 };
  }
  return { viewerId: typeof value.viewerId === "string" ? value.viewerId : "",
    teams: isSavedTeams(value.teams) ? value.teams : null, views };
}

/**
 * Save the views: the SAVED_VIEWS_MAX most recently used, each at most BROWSE_ISSUE_LIMIT issues, and
 * least recently used views dropped while the whole is over SAVED_VIEWS_MAX_CHARS or storage is full.
 * Returns what was kept.
 */
export function writeSavedViews(storage: KeyValueStorage | null | undefined, key: string, saved: SavedViews): SavedViews {
  if (!key) return saved;
  let names = Object.keys(saved.views).sort((a, b) => saved.views[b].usedAt - saved.views[a].usedAt).slice(0, SAVED_VIEWS_MAX);
  for (;;) {
    const views = Object.fromEntries(names.map((name) => [name, { ...saved.views[name], issues: saved.views[name].issues.slice(0, BROWSE_ISSUE_LIMIT) }]));
    const kept = { ...saved, views };
    const text = JSON.stringify({ v: 1, owner: savedViewsOwner(key), ...kept });
    // Its own try rather than writeStored: without storage this keeps every view, where writeStored's false would drop them.
    if (text.length <= SAVED_VIEWS_MAX_CHARS || !names.length) {
      try { storage?.setItem(SAVED_VIEWS_STORAGE, text); return kept; } catch { if (!names.length) return kept; }
    }
    names = names.slice(0, -1);
  }
}

export function clearSavedViews(storage: KeyValueStorage | null | undefined): void {
  removeStored(SAVED_VIEWS_STORAGE, storage ?? null);
}

/** "updated just now", "updated 2 min ago", "updated 3 h ago": a saved view's freshness. */
export function syncedLabel(at: number, now = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "updated just now";
  if (minutes < 60) return `updated ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `updated ${hours} h ago` : `updated ${Math.floor(hours / 24)} d ago`;
}

/** How often saved views fetch what changed in Linear, and how often each is read in full (to drop deleted issues). */
export const SYNC_INTERVAL_MS = 3 * 60 * 1000;
/** How often saved views sync while the Linear page is open and visible (and at once on focus or a search). */
export const VISIBLE_SYNC_MS = 10_000;
/** How long an issue a sync brought in stays marked as new. */
export const ARRIVAL_HIGHLIGHT_MS = 4_000;
export const FULL_REFRESH_MS = 30 * 60 * 1000;
/** Changed issues one sync reads at most; more than that and the views are read in full instead. */
export const SYNC_CHANGES_MAX = 500;
