// Saved views (SAVED_VIEWS_STORAGE): the page paints a view's saved copy first, and saves it again
// after each full read. syncSavedViews reads what changed in Linear since the last sync (one small
// request) and applies it to every saved view: every VISIBLE_SYNC_MS while the Linear page is visible,
// at once when it regains focus or visibility and on each server search, else every SYNC_INTERVAL_MS
// while Buzz runs. A view is read in full once its last full read is FULL_REFRESH_MS old (deleted issues
// only drop out then). One request at a time; none while offline, without a key or backing off from
// Linear's rate limit.
import { linearQuery } from "./client";
import { QUERIES } from "./queries";
import type { LinearRuntime } from "./runtime";
import type { SavedViews } from "./saved-views";
import { applyIssueChanges, ARRIVAL_HIGHLIGHT_MS, FULL_REFRESH_MS, readSavedViews, SYNC_CHANGES_MAX, SYNC_INTERVAL_MS, writeSavedViews } from "./saved-views";
import { BROWSE_ISSUE_LIMIT, browseConnection, browseRequest } from "./search";
import type { BrowseData, Connection, Issue, QueryData } from "./types";
import { fieldOf } from "./standard/json";

/** A timer handle: a number in a browser, an object with unref in Node (the tests). */
type Interval = ReturnType<typeof setInterval> & { unref?(): void };

// The latest changed issues workspace-wide, so a search finds an issue created seconds ago before Linear's search does.
const RECENT_CHANGES_MAX = 200;

/** Whether the recent syncs brought this issue in within ARRIVAL_HIGHLIGHT_MS (it is then marked). */
export const arrivedRecently = (rt: LinearRuntime, id: string) => Date.now() - (rt.saved.arrivals.get(id) ?? -Infinity) < ARRIVAL_HIGHLIGHT_MS;

export function loadSaved(rt: LinearRuntime): SavedViews {
  const saved = rt.saved;
  if (saved.memo?.key !== rt.auth.key) saved.memo = { key: rt.auth.key, value: readSavedViews(globalThis.localStorage, rt.auth.key) };
  return saved.memo.value;
}
function notifySaved(rt: LinearRuntime) { for (const listener of rt.saved.listeners) listener(); }
export function storeSaved(rt: LinearRuntime, saved: SavedViews): SavedViews {
  rt.saved.memo = { key: rt.auth.key, value: writeSavedViews(globalThis.localStorage, rt.auth.key, saved) };
  notifySaved(rt);
  return rt.saved.memo.value;
}
export function useSavedViews(rt: LinearRuntime): SavedViews {
  const [, setRevision] = rt.React.useState(0);
  rt.React.useEffect(() => {
    const listener = () => setRevision((n) => n + 1);
    rt.saved.listeners.add(listener);
    return () => { rt.saved.listeners.delete(listener); };
  }, []);
  return loadSaved(rt);
}

/** A saved view's issues read in full, the way the page reads them (up to BROWSE_ISSUE_LIMIT). */
async function readViewInFull(rt: LinearRuntime, key: string, name: string) {
  const [scope, id, closed] = name.split(":");
  const read = browseRequest({ includeClosed: (scope === "team" ? closed : id) === "closed", team: scope === "team" ? { id } : null });
  const nodes: Issue[] = [];
  let cursor: string | null = null;
  let viewerId = "";
  do {
    const data: BrowseData = await linearQuery<BrowseData>(rt.queryHost, key, QUERIES[read.query], cursor ? { ...read.variables, after: cursor } : read.variables);
    const page: Connection<Issue> = browseConnection(read.query, data);
    viewerId ||= data.viewer?.id ?? "";
    nodes.push(...page.nodes);
    cursor = page.pageInfo?.hasNextPage ? page.pageInfo.endCursor ?? null : null;
  } while (cursor && nodes.length < BROWSE_ISSUE_LIMIT);
  return { nodes: nodes.slice(0, BROWSE_ISSUE_LIMIT), viewerId };
}

export async function syncSavedViews(rt: LinearRuntime): Promise<void> {
  const syncState = rt.saved.sync;
  const key = rt.auth.key;
  const started = Date.now();
  if (syncState.running || syncState.stopped || !key || globalThis.navigator?.onLine === false || started < syncState.until) return;
  const names = Object.keys(loadSaved(rt).views);
  if (!names.length) return;
  const revision = rt.auth.revision;
  const current = () => !syncState.stopped && revision === rt.auth.revision;
  syncState.running = true;
  notifySaved(rt);
  try {
    let saved = loadSaved(rt);
    const full = names.filter((name) => started - saved.views[name].fullAt >= FULL_REFRESH_MS);
    const changes = names.filter((name) => !full.includes(name));
    if (changes.length) {
      // A minute of overlap: re-applying a change is harmless, missing one is not.
      const since = new Date(Math.min(...changes.map((name) => saved.views[name].syncedAt)) - 60_000).toISOString();
      const changed: Issue[] = [];
      let viewerId = saved.viewerId;
      let cursor: string | null = null;
      do {
        const data: QueryData["syncChanges"] = await linearQuery(rt.queryHost, key, QUERIES.syncChanges, cursor ? { since, after: cursor } : { since });
        if (!current()) return;
        viewerId = data.viewer?.id || viewerId;
        changed.push(...(data.issues?.nodes ?? []));
        cursor = data.issues?.pageInfo?.hasNextPage ? data.issues.pageInfo.endCursor ?? null : null;
      } while (cursor && changed.length < SYNC_CHANGES_MAX);
      if (cursor) full.push(...changes);
      else {
        saved = loadSaved(rt);
        const views = { ...saved.views };
        const arrived = Date.now();
        const arrivals = rt.saved.arrivals;
        for (const name of changes) {
          if (!views[name]) continue;
          const before = new Set(views[name].issues.map((item) => item.id));
          views[name] = { ...views[name], issues: applyIssueChanges(views[name].issues, changed, name, viewerId), syncedAt: started };
          for (const item of views[name].issues) if (!before.has(item.id)) arrivals.set(item.id, arrived);
        }
        for (const [id, at] of arrivals) if (arrived - at >= ARRIVAL_HIGHLIGHT_MS) arrivals.delete(id);
        const fresh = new Set(changed.map((item) => item.id));
        rt.saved.recentChanges = [...changed, ...rt.saved.recentChanges.filter((item) => !fresh.has(item.id))].slice(0, RECENT_CHANGES_MAX);
        storeSaved(rt, { ...saved, viewerId, views });
      }
    }
    for (const name of full) {
      const { nodes, viewerId } = await readViewInFull(rt, key, name);
      if (!current()) return;
      const saved = loadSaved(rt);
      if (!saved.views[name]) continue;
      storeSaved(rt, { ...saved, viewerId: viewerId || saved.viewerId,
        views: { ...saved.views, [name]: { ...saved.views[name], issues: nodes, syncedAt: started, fullAt: started } } });
    }
    syncState.backoffMs = 0;
  } catch (error) {
    // Rate limited: wait one interval, then twice as long each time, up to FULL_REFRESH_MS.
    if (fieldOf(error, "rateLimited")) {
      syncState.backoffMs = Math.min(Math.max(syncState.backoffMs * 2, SYNC_INTERVAL_MS), FULL_REFRESH_MS);
      syncState.until = Date.now() + syncState.backoffMs;
    }
  } finally {
    syncState.running = false;
    notifySaved(rt);
  }
}

/** Syncs every SYNC_INTERVAL_MS while this activation runs. */
export function startSavedViewSync(rt: LinearRuntime): void {
  const syncState = rt.saved.sync;
  rt.ctx.effect?.(() => {
    syncState.stopped = false;
    const timer: Interval = setInterval(() => void syncSavedViews(rt), SYNC_INTERVAL_MS);
    timer?.unref?.(); // Outside a browser (tests), the sync never keeps the process alive.
    return () => { syncState.stopped = true; clearInterval(timer); };
  });
}
