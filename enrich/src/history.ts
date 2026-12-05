import type { FailedEntry, HistoryEntry, IdentifierFields, Listener, LookupFacts, MaybeStorage, PersonEntry, PersonProfile, StoreEvents } from "./types";
import { ALL_SECTIONS, HISTORY_EVENT, HISTORY_MAX, HISTORY_MAX_CHARS, HISTORY_STORAGE, HISTORY_TRIMMED_ACTIVITIES } from "./constants";
import { withHandleLabel } from "./identifiers";
import { eventDetailSource, isPlainRecord, isRecord, list, storageEventKey } from "./json";
import { arr, postsNewestFirst } from "./profile";

/**
 * Whether stored JSON is a history entry. A boundary: entries are this plugin's own writes (put, fail), so it checks
 * what a lookup needs (key, kind, value, at, and a profile object or an error) and trusts the rest as written.
 */
function validEntry(entry: unknown): entry is HistoryEntry {
  return isRecord(entry) && typeof entry.key === "string" && /^(profile|email):./.test(entry.key)
    && (entry.kind === "profile" || entry.kind === "email") && typeof entry.value === "string"
    && Number.isFinite(entry.at)
    && (isPlainRecord(entry.profile)
      || entry.profile === undefined && isRecord(entry.error) && typeof entry.error.kind === "string" && typeof entry.error.message === "string");
}

/** The entry with its posts and articles cut to `keep` each (newest first), marked activitiesTrimmed. */
function trimActivities(entry: PersonEntry, keep: number): PersonEntry {
  const activities = entry.profile.activities;
  const profile: PersonProfile = { ...entry.profile, activities: { ...activities, posts: postsNewestFirst(activities?.posts).slice(0, keep), articles: arr(activities?.articles).slice(0, keep) } };
  if (!keep) delete profile.activities;
  return { ...entry, profile, activitiesTrimmed: true };
}

/**
 * The entries that fit in maxChars of JSON. Over the cap, older lookups give up their posts and articles first:
 * oldest first, each is cut to the newest HISTORY_TRIMMED_ACTIVITIES posts and articles, then, if still over, oldest
 * first, each loses them altogether (both marked activitiesTrimmed); then the oldest lookups are dropped. The newest
 * lookup, the one just made, keeps its posts unless it alone is over the cap; is it still, nothing is kept.
 */
export function fitHistory(entries: readonly HistoryEntry[], maxChars: number): HistoryEntry[] {
  const next = entries.slice();
  const sizes = next.map((entry) => JSON.stringify(entry).length);
  const total = () => sizes.reduce((sum, size) => sum + size, 0) + Math.max(0, next.length - 1) + 2;
  const trim = (from: number, to: number) => {
    for (const keep of [HISTORY_TRIMMED_ACTIVITIES, 0]) {
      for (let i = from; i >= to && total() > maxChars; i -= 1) {
        const entry = next[i];
        const activities = entry.profile?.activities;
        const over = keep ? arr(activities?.posts).length > keep || arr(activities?.articles).length > keep : activities !== undefined;
        // A failed lookup (no profile) has no activities, so is never over.
        if (!over || !entry.profile) continue;
        next[i] = trimActivities(entry, keep);
        sizes[i] = JSON.stringify(next[i]).length;
      }
    }
  };
  trim(next.length - 1, 1);
  while (next.length > 1 && total() > maxChars) { next.pop(); sizes.pop(); }
  if (next.length) trim(0, 0);
  return total() > maxChars ? [] : next;
}

/**
 * The lookup history: lookups, newest first, deduped by identifier key. An entry is
 * { key, kind, value, label, at, profile, sections?, creditCost?, durationMs?, private?, activitiesTrimmed? } where profile
 * is Enrich Layer's response, durationMs how long its request took, sections is ALL_SECTIONS for a lookup made with every optional section, private marks a lookup kept off
 * the team and activitiesTrimmed one whose posts were cut to fit (fitHistory), or, for a lookup that failed and has no
 * profile yet, { key, kind, value, label, at, error: { kind, message }, private? } (never shared). Storage errors and
 * corrupt data never throw: unreadable data reads as an empty history, invalid entries are dropped.
 *
 * With `events` (the window), every write is announced with a HISTORY_EVENT, and a HISTORY_EVENT from another store
 * or a `storage` event for the history re-reads it and notifies subscribers: Buzz can run more than one copy of the
 * plugin in one window (an update replaces it while the old copy's buttons and panels still draw), and each must see
 * what the others saved. `dispose` stops listening.
 */
export function createHistory(storage: MaybeStorage, { max = HISTORY_MAX, maxChars = HISTORY_MAX_CHARS, events }: { max?: number; maxChars?: number; events?: StoreEvents } = {}) {
  const listeners = new Set<Listener>();
  let cache: HistoryEntry[] | null = null;
  const source = {};
  const notify = () => { for (const listener of [...listeners]) listener(); };
  const reread = () => { cache = null; notify(); };
  const onHistoryEvent = (event: Event) => { if (eventDetailSource(event) !== source) reread(); };
  const onStorage = (event: Event) => { const key = storageEventKey(event); if (key === HISTORY_STORAGE || key === null) reread(); };
  const listen = typeof events?.addEventListener === "function";
  if (listen) {
    events.addEventListener(HISTORY_EVENT, onHistoryEvent);
    events.addEventListener("storage", onStorage);
  }
  function announce() {
    if (!listen) return;
    try {
      const Custom = events.CustomEvent ?? globalThis.CustomEvent;
      events.dispatchEvent(new Custom(HISTORY_EVENT, { detail: { source } }));
    } catch {}
  }
  function read() {
    if (cache) return cache;
    let parsed: unknown;
    try { parsed = JSON.parse(storage?.getItem(HISTORY_STORAGE) ?? "[]"); } catch { parsed = []; }
    const seen = new Set<string>();
    cache = list(parsed).filter((entry): entry is HistoryEntry => validEntry(entry) && !seen.has(entry.key) && Boolean(seen.add(entry.key)))
      .map(withHandleLabel).sort((a, b) => b.at - a.at).slice(0, max);
    return cache;
  }
  function write(entries: readonly HistoryEntry[]) {
    let next = fitHistory(entries.slice(0, max), maxChars);
    let text = JSON.stringify(next);
    for (;;) {
      try { storage?.setItem(HISTORY_STORAGE, text); break; } catch {
        // Quota: drop the oldest until it fits; an empty history is always storable.
        if (!next.length) break;
        next = next.slice(0, -1);
        text = JSON.stringify(next);
      }
    }
    cache = next;
    notify();
    announce();
  }
  return {
    list: () => read(),
    get: (key: string) => read().find((entry) => entry.key === key) ?? null,
    /** Adds or refreshes one lookup and moves it to the top. */
    put(identifier: IdentifierFields, profile: PersonProfile, at = Date.now(), { creditCost, durationMs, private: isPrivate = false }: LookupFacts = {}): PersonEntry {
      const entry: PersonEntry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at, profile, sections: ALL_SECTIONS,
        ...(Number.isFinite(creditCost) ? { creditCost } : {}), ...(Number.isFinite(durationMs) ? { durationMs } : {}), ...(isPrivate ? { private: true } : {}) };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return entry;
    },
    /** Records a failed lookup at the top, unless a profile for this person is already kept; returns the entry or null. */
    fail(identifier: IdentifierFields, error: Readonly<{ kind?: unknown; message?: unknown }>, at = Date.now(), { private: isPrivate = false }: { private?: boolean } = {}): FailedEntry | null {
      if (read().some((item) => item.key === identifier.key && item.profile)) return null;
      const entry: FailedEntry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at,
        error: { kind: String(error.kind), message: String(error.message ?? "") }, ...(isPrivate ? { private: true } : {}) };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return entry;
    },
    /** Drops a recorded failure (a lookup since found elsewhere); a kept profile stays. */
    forgetFailure(key: string) {
      if (read().some((item) => item.key === key && !item.profile)) write(read().filter((item) => item.key !== key));
    },
    /** Marks one lookup shared (no longer private), in place; returns the entry or null. */
    share(key: string): PersonEntry | null {
      const entries = read();
      const found = entries.find((item) => item.key === key);
      if (!found?.profile) return null;
      const { private: _private, ...entry } = found;
      write(entries.map((item) => (item.key === key ? entry : item)));
      return entry;
    },
    clear() {
      try { storage?.removeItem(HISTORY_STORAGE); } catch {}
      cache = [];
      notify();
      announce();
    },
    subscribe(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() {
      if (!listen) return;
      events.removeEventListener(HISTORY_EVENT, onHistoryEvent);
      events.removeEventListener("storage", onStorage);
    },
  };
}
