import type { FailedEntry, HistoryEntry, IdentifierFields, LookupFacts, PersonEntry, PersonProfile, StoreEvents } from "./types";
import type { MaybeStorage } from "./standard/storage";
import { ALL_SECTIONS, HISTORY_EVENT, HISTORY_MAX, HISTORY_MAX_CHARS, HISTORY_STORAGE, HISTORY_TRIMMED_ACTIVITIES } from "./constants";
import { withHandleLabel } from "./identifiers";
import { isObject, isPlainObject } from "./standard/json";
import { arr, postsNewestFirst } from "./profile";
import { createStoredList } from "./stored-list";

/**
 * Whether stored JSON is a history entry. A boundary: entries are this plugin's own writes (put, fail), so it checks
 * what a lookup needs (key, kind, value, at, and a profile object or an error) and trusts the rest as written.
 */
function validEntry(entry: unknown): entry is HistoryEntry {
  return isObject(entry) && typeof entry.key === "string" && /^(profile|email):./.test(entry.key)
    && (entry.kind === "profile" || entry.kind === "email") && typeof entry.value === "string"
    && Number.isFinite(entry.at)
    && (isPlainObject(entry.profile)
      || entry.profile === undefined && isObject(entry.error) && typeof entry.error.kind === "string" && typeof entry.error.message === "string");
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
 * profile yet, { key, kind, value, label, at, error: { kind, message }, private? } (never shared). Kept as
 * createStoredList keeps a list: storage errors and corrupt data never throw, and with `events` (the window) every copy
 * of the plugin in the document sees what the others saved.
 */
export function createHistory(storage: MaybeStorage, { max = HISTORY_MAX, maxChars = HISTORY_MAX_CHARS, events }: { max?: number; maxChars?: number; events?: StoreEvents } = {}) {
  const store = createStoredList(storage, { storageKey: HISTORY_STORAGE, eventName: HISTORY_EVENT, events, max, valid: validEntry, toEntry: withHandleLabel,
    fit: (entries: readonly HistoryEntry[]) => fitHistory(entries, maxChars) });
  const { list: read, write } = store;
  return {
    list: store.list,
    get: store.get,
    /** Adds or refreshes one lookup and moves it to the top. */
    put(identifier: IdentifierFields, profile: PersonProfile, at = Date.now(), { creditCost, durationMs, private: isPrivate = false }: LookupFacts = {}): PersonEntry {
      const entry: PersonEntry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at, profile, sections: ALL_SECTIONS,
        ...(Number.isFinite(creditCost) ? { creditCost } : {}), ...(Number.isFinite(durationMs) ? { durationMs } : {}), ...(isPrivate ? { private: true } : {}) };
      store.putFirst(entry);
      return entry;
    },
    /** Records a failed lookup at the top, unless a profile for this person is already kept; returns the entry or null. */
    fail(identifier: IdentifierFields, error: Readonly<{ kind?: unknown; message?: unknown }>, at = Date.now(), { private: isPrivate = false }: { private?: boolean } = {}): FailedEntry | null {
      if (read().some((item) => item.key === identifier.key && item.profile)) return null;
      const entry: FailedEntry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at,
        error: { kind: String(error.kind), message: String(error.message ?? "") }, ...(isPrivate ? { private: true } : {}) };
      store.putFirst(entry);
      return entry;
    },
    /** Drops a recorded failure (a lookup since found elsewhere); a kept profile stays. */
    forgetFailure(key: string) {
      if (read().some((item) => item.key === key && !item.profile)) write(read().filter((item) => item.key !== key));
    },
    /** Marks one lookup shared (no longer private), in place; returns the entry or null. */
    share(key: string): PersonEntry | null {
      return store.update(key, (found) => {
        if (!found.profile) return null;
        const { private: _private, ...entry } = found;
        return entry;
      });
    },
    clear: store.clear,
    subscribe: store.subscribe,
    dispose: store.dispose,
  };
}
