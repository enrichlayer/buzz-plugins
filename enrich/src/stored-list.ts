// ---------------------------------------------------------------------------------------------------------------
// A list kept in localStorage: the Personal history and the company history are each one.

import type { Listener, StoreEvents } from "./types";
import type { MaybeStorage } from "./standard/storage";
import { eventDetailSource, storageEventKey } from "./json";
import { list } from "./standard/json";
import { readStoredJson, removeStored, writeStored } from "./standard/storage";
import { storageOrNone } from "./settings";

/** How one stored list is kept: where, how many, what a valid stored item is and how it reads, how it is cut to fit. */
export interface StoredListOptions<S extends { key: string }, E extends { key: string; at: number }> {
  storageKey: string;
  /** Announced on `events` after every write. */
  eventName: string;
  events?: StoreEvents;
  max: number;
  /** Whether a stored item is an entry, as far as reading it needs. */
  valid: (item: unknown) => item is S;
  /** A valid stored item as an entry; called as Array.prototype.map calls its callback. */
  toEntry: (item: S, index: number, items: S[]) => E;
  /** The entries that fit the list's size cap, given the first `max`. */
  fit: (entries: readonly E[]) => E[];
}

/**
 * Entries newest first, deduped by key (the first stored wins), at most `max`, read once and cached. Storage errors and
 * corrupt data never throw: unreadable data reads as an empty list, invalid items are dropped; a write over the
 * storage quota drops the oldest entries until it fits (an empty list is always storable).
 *
 * With `events` (the window), every write is announced with `eventName`, and that event from another store or a
 * `storage` event for this key re-reads the list and notifies subscribers: Buzz can run more than one copy of the
 * plugin in one window (an update replaces it while the old copy's buttons and panels still draw), and each must see
 * what the others saved. `dispose` stops listening.
 */
export function createStoredList<S extends { key: string }, E extends { key: string; at: number }>(storage: MaybeStorage, options: StoredListOptions<S, E>) {
  const { storageKey, eventName, events, max, valid, toEntry, fit } = options;
  const listeners = new Set<Listener>();
  let cache: E[] | null = null;
  const source = {};
  const notify = () => { for (const listener of [...listeners]) listener(); };
  const reread = () => { cache = null; notify(); };
  const onListEvent = (event: Event) => { if (eventDetailSource(event) !== source) reread(); };
  const onStorage = (event: Event) => { const key = storageEventKey(event); if (key === storageKey || key === null) reread(); };
  const listen = typeof events?.addEventListener === "function";
  if (listen) {
    events.addEventListener(eventName, onListEvent);
    events.addEventListener("storage", onStorage);
  }
  function announce() {
    if (!listen) return;
    try {
      const Custom = events.CustomEvent ?? globalThis.CustomEvent;
      events.dispatchEvent(new Custom(eventName, { detail: { source } }));
    } catch {}
  }
  function read() {
    if (cache) return cache;
    const seen = new Set<string>();
    cache = list(readStoredJson(storageKey, storageOrNone(storage))).filter((item): item is S => valid(item) && !seen.has(item.key) && Boolean(seen.add(item.key)))
      .map(toEntry).sort((a, b) => b.at - a.at).slice(0, max);
    return cache;
  }
  function write(entries: readonly E[]) {
    let next = fit(entries.slice(0, max));
    // Refused (over the quota): drop the oldest until it fits.
    while (!writeStored(storageKey, JSON.stringify(next), storageOrNone(storage)) && storage && next.length) next = next.slice(0, -1);
    cache = next;
    notify();
    announce();
  }
  return {
    list: () => read(),
    get: (key: string) => read().find((entry) => entry.key === key) ?? null,
    write,
    /** Writes `entry` at the top, in place of the entry with its key. */
    putFirst(entry: E) {
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
    },
    /** Replaces one entry in place with `change(found)`, unless there is none or that is null; returns the new entry or null. */
    update<R extends E>(key: string, change: (found: E) => R | null): R | null {
      const entries = read();
      const found = entries.find((item) => item.key === key);
      const entry = found ? change(found) : null;
      if (!entry) return null;
      write(entries.map((item) => (item.key === key ? entry : item)));
      return entry;
    },
    clear() {
      removeStored(storageKey, storageOrNone(storage));
      cache = [];
      notify();
      announce();
    },
    subscribe(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() {
      if (!listen) return;
      events.removeEventListener(eventName, onListEvent);
      events.removeEventListener("storage", onStorage);
    },
  };
}
