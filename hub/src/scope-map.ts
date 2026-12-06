// The per-scope maps EL Hub keeps in localStorage (its last report, mobile and Linear results): one JSON object
// keyed by community and identity (scope), cut to the 8 most recent scopes on every write.
import { isFields } from "./types";

/** The stored map (raw JSON text) as an object; empty when raw is missing, unreadable or not a JSON object. */
export function parseScopeMap(raw: string | null): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (isFields(parsed) && !Array.isArray(parsed)) return parsed;
  } catch {}
  return {};
}

/** The map as JSON text, with only its entries that pass valid: the 8 with the highest time, highest first. */
export function scopeMapText<T>(all: Readonly<Record<string, unknown>>, valid: (value: unknown) => value is T, time: (value: T) => number) {
  const kept = Object.entries(all).filter((entry): entry is [string, T] => valid(entry[1])).sort(([, a], [, b]) => time(b) - time(a)).slice(0, 8);
  return JSON.stringify(Object.fromEntries(kept));
}
