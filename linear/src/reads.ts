// Linear reads for the views: a stale-while-revalidate cache behind useLinear, the merge of a confirmed write into
// every cached copy of its issue, and Linear's own search for what the person types.
import { linearQuery } from "./client";
import type { Query } from "./queries";
import { QUERIES } from "./queries";
import { rememberRecent } from "./collections";
import type { LinearRuntime, ReadEntry } from "./runtime";
import { loadSaved, storeSaved, syncSavedViews } from "./saved-sync";
import { browseRequest, SEARCH_CACHE_MS, SEARCH_DEBOUNCE_MS } from "./search";
import type { Issue } from "./types";
import { isObject } from "./standard/json";

/** A useLinear read for a view: idle (no key or not asked), loading, ready (refreshing in the background or failing to), or failed. */
export type LinearState<T> =
  | { status: "idle" | "loading"; request?: string; data?: undefined; refreshing?: undefined; refreshError?: undefined; message?: undefined }
  | { status: "ready"; data: T; request: string; refreshing?: boolean; refreshError?: string; message?: undefined }
  | { status: "error"; message: string; request: string; data?: undefined; refreshing?: undefined; refreshError?: undefined };
/** Linear's own search for what the person types: its results, whether it runs, whether it failed. */
type ServerSearch = { request: string; nodes: Issue[]; searching: boolean; failed: boolean };
/** A written issue's new fields, merged into every cached copy of it: the whole issue, or a board readback's row. */
type IssuePatch = Pick<Issue, "id"> & Partial<Issue>;

// Stale-while-revalidate cache for useLinear reads, kept in memory only (no issue content at rest).
// Keyed by the read's request string (credential, query, variables, revision), bounded LRU, and
// cleared with the credential so nothing crosses accounts. A cached read renders at once and is
// refreshed in the background unless it is under READ_FRESH_MS old; identical reads share one fetch.
const READ_CACHE_MAX = 64;
const READ_FRESH_MS = 30_000;
const MORE_PAGES_CACHE_MAX = 16;
// Linear's server results per (credential, scope, term) for SEARCH_CACHE_MS, so a repeated search shows at once.
const SEARCH_CACHE_MAX = 32;

/** The cached read for a request. The entry for a request (which holds the query's text) holds that query's data:
 * the cache's one type, which a Map of every query's reads cannot say. */
const readEntry = <T>(rt: LinearRuntime, request: string) => rt.reads.cache.get(request) as ReadEntry<T> | undefined;
/** Whether a cached read has its data, which it then keeps (a later read or patch replaces it, never with undefined). */
const hasData = <T>(entry: ReadEntry<T> | undefined): entry is ReadEntry<T> & { data: T } => entry?.data !== undefined;

/** A browse view's issues after its first page, kept for its next visit. */
export const rememberMorePages = (rt: LinearRuntime, name: string, nodes: Issue[]) => rememberRecent(rt.morePages, name, nodes, MORE_PAGES_CACHE_MAX);

function cachedRead<T>(rt: LinearRuntime, request: string, key: string, query: Query<T>, variables: unknown): Promise<T> {
  const reads = rt.reads;
  let entry = readEntry<T>(rt, request);
  if (entry?.inflight) return entry.inflight;
  if (!entry) { entry = { at: 0 }; reads.cache.set(request, entry); }
  const generation = reads.generation;
  const inflight: Promise<T> = linearQuery(rt.queryHost, key, query, variables).then((data) => {
    if (generation !== reads.generation || reads.cache.get(request) !== entry) return data;
    // Keep the old object when nothing changed, so consumers can skip a re-render.
    if (entry.data === undefined || JSON.stringify(entry.data) !== JSON.stringify(data)) entry.data = data;
    entry.at = Date.now();
    return entry.data;
  }).finally(() => { if (entry.inflight === inflight) delete entry.inflight; });
  entry.inflight = inflight;
  // LRU: most recently used last; drop the oldest settled entries over the bound.
  reads.cache.delete(request);
  reads.cache.set(request, entry);
  for (const [name, old] of reads.cache) {
    if (reads.cache.size <= READ_CACHE_MAX) break;
    if (!old.inflight) reads.cache.delete(name);
  }
  return inflight;
}

/**
 * After a confirmed write: merge the issue's new fields into every cached read that holds it and
 * mark those reads stale, so no view shows the pre-write state and the next view revalidates.
 */
export function patchCachedIssue(rt: LinearRuntime, issue: IssuePatch | null | undefined): void {
  if (!issue?.id) return;
  const patch = (value: unknown): unknown => {
    if (Array.isArray(value)) { let changed = false; const out = value.map((v) => { const n = patch(v); changed ||= n !== v; return n; }); return changed ? out : value; }
    if (!isObject(value)) return value;
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [name, v] of Object.entries(value)) { const n = patch(v); changed ||= n !== v; out[name] = n; }
    if (value.id === issue.id) return { ...out, ...issue, ...(issue.state && isObject(out.state) ? { state: { ...out.state, ...issue.state } } : {}) };
    return changed ? out : value;
  };
  // patch keeps a value's shape (it only merges the issue's fields into the objects with its id): issues stay issues.
  const patchIssues = (issues: Issue[]) => patch(issues) as Issue[];
  for (const [request, entry] of rt.reads.cache) {
    if (entry.data === undefined) continue;
    const next = patch(entry.data);
    if (next === entry.data) continue;
    entry.data = next;
    entry.at = 0;
    for (const listener of rt.reads.listeners) listener(request);
  }
  for (const [name, nodes] of rt.morePages) rt.morePages.set(name, patchIssues(nodes));
  const saved = loadSaved(rt);
  if (Object.values(saved.views).some((view) => view.issues.some((item) => item.id === issue.id))) {
    storeSaved(rt, { ...saved, views: Object.fromEntries(Object.entries(saved.views).map(([name, view]) => [name, { ...view, issues: patchIssues(view.issues) }])) });
  }
}

/**
 * Runs a query for `deps`; a newer run or unmount discards the older result. Reads go through
 * the read cache: with a cached result the state is { status: "ready", data, refreshing } at once and
 * the read refreshes in the background (skipped while under READ_FRESH_MS old, unless retried);
 * a failed background refresh keeps the data and sets refreshError. "loading" only without a cache.
 */
export function useLinear<T>(rt: LinearRuntime, key: string, query: Query<T>, variables: object, enabled: boolean, revision = ""): [LinearState<T>, () => void] {
  const { ctx, auth } = rt;
  const { useEffect, useRef, useState } = rt.React;
  const serialized = JSON.stringify(variables ?? {});
  // A result belongs to the request that produced it. Until the effect for a
  // changed request settles, the previous result must not be read as this one.
  const request = `${key}\n${query}\n${serialized}\n${revision}`;
  const cachedState = (): LinearState<T> | null => {
    const entry = enabled && key ? readEntry<T>(rt, request) : undefined;
    return entry?.data !== undefined ? { status: "ready", data: entry.data, request, refreshing: Date.now() - entry.at >= READ_FRESH_MS } : null;
  };
  const [state, setState] = useState<LinearState<T>>(() => cachedState() ?? { status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState(0);
  const force = useRef(false);
  useEffect(() => {
    const listener = (name: string) => { if (name === request) setChanged((n) => n + 1); };
    rt.reads.listeners.add(listener);
    return () => { rt.reads.listeners.delete(listener); };
  }, [request]);
  useEffect(() => {
    let current = true;
    const startedWithCredential = auth.revision;
    function reportConnection(state: string, summary: string) {
      // Only the issue list supplies the active Buzz relay scope. A late response
      // from another viewer or credential must never become this window's health.
      const connection = ctx.relay?.snapshot?.();
      if (!enabled || !current || !revision || connection?.scope !== revision ||
          connection.status !== "ready" || auth.key !== key || auth.revision !== startedWithCredential) return;
      try {
        window.sessionStorage.setItem(`el.readiness.v1:linear:${revision}`, JSON.stringify({ state, summary, checkedAt: Date.now() }));
        window.dispatchEvent(new window.Event("el-readiness-changed"));
      } catch { /* Linear still works when window storage is unavailable. */ }
    }
    if (!enabled || !key) {
      if (!key) reportConnection("attention", "Connect your Linear account.");
      setState({ status: "idle", request });
      return undefined;
    }
    const forced = force.current;
    force.current = false;
    const entry = readEntry<T>(rt, request);
    const cached = hasData(entry);
    if (cached && !forced && !entry.inflight && Date.now() - entry.at < READ_FRESH_MS) {
      setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === entry.data && !prev.refreshing && !prev.refreshError
        ? prev : { status: "ready", data: entry.data, request }));
      return undefined;
    }
    setState((prev) => (cached
      ? { status: "ready", data: entry.data, request, refreshing: true }
      : prev.request === request && prev.status === "loading" ? prev : { status: "loading", request }));
    cachedRead(rt, request, key, query, JSON.parse(serialized)).then(
      (data) => {
        if (!current) return;
        reportConnection("ready", "Live Linear issue query succeeded.");
        setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === data && !prev.refreshing && !prev.refreshError
          ? prev : { status: "ready", data, request }));
      },
      (error: Error) => {
        if (!current) return;
        reportConnection("attention", "Live Linear issue query failed. Open Linear for details.");
        setState((prev) => (prev.request === request && prev.status === "ready"
          ? { status: "ready", data: prev.data, request, refreshError: error.message }
          : { status: "error", message: error.message, request }));
      },
    );
    return () => {
      current = false;
    };
  }, [request, enabled, attempt, changed]);
  const visible = state.request === request ? state : cachedState() ?? { status: key && enabled ? "loading" : "idle" };
  return [visible, () => { force.current = true; setAttempt((n) => n + 1); }];
}

/**
 * Linear's own search for what the person types: SEARCH_DEBOUNCE_MS after typing stops (at once when
 * `now` changes, on Enter), scoped like browseRequest. Each keystroke drops the request before it, whose
 * late answer is ignored. A cached answer shows while the search runs again.
 * Returns { nodes, searching, failed }.
 */
export function useServerSearch(rt: LinearRuntime, key: string, term: string, team: { id: string } | null, now: number): ServerSearch {
  const { useEffect, useRef, useState } = rt.React;
  const searchCache = rt.searches;
  const variables = term ? browseRequest({ term, team }).variables : null;
  const request = key && variables ? `${key}\n${JSON.stringify(variables)}` : "";
  const cachedNodes = () => {
    const entry = searchCache.get(request);
    return entry && Date.now() - entry.at < SEARCH_CACHE_MS ? entry.nodes : [];
  };
  const [result, setResult] = useState<ServerSearch>({ request: "", nodes: [], searching: false, failed: false });
  const nowSeen = useRef(now);
  useEffect(() => {
    if (!request) return undefined;
    let current = true;
    setResult({ request, nodes: cachedNodes(), searching: true, failed: false });
    const immediate = nowSeen.current !== now;
    nowSeen.current = now;
    const timer = setTimeout(() => {
      // In parallel: what changed in Linear just now, so an issue created seconds ago is found even
      // before Linear's search index has it (the instant results include recent changes).
      void syncSavedViews(rt);
      linearQuery(rt.queryHost, key, QUERIES.search, variables).then((data) => {
        if (!current) return;
        const nodes = data.searchIssues?.nodes ?? [];
        rememberRecent(searchCache, request, { nodes, at: Date.now() }, SEARCH_CACHE_MAX);
        setResult({ request, nodes, searching: false, failed: false });
      }, () => {
        if (current) setResult((prev) => ({ request, nodes: prev.request === request ? prev.nodes : [], searching: false, failed: true }));
      });
    }, immediate ? 0 : SEARCH_DEBOUNCE_MS);
    return () => { current = false; clearTimeout(timer); };
  }, [request, now]);
  return result.request === request ? result : { request, nodes: request ? cachedNodes() : [], searching: Boolean(request), failed: false };
}
