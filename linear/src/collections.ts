// Map helpers the caches and groupings share.

/** Puts `key` last in `map` (most recent) and drops the oldest entries over `max`. */
export function rememberRecent<K, V>(map: Map<K, V>, key: K, value: V, max: number): void {
  map.delete(key);
  map.set(key, value);
  for (const old of map.keys()) {
    if (map.size <= max) break;
    map.delete(old);
  }
}

/** Adds `value` to the group `key` names, starting the group when it is new (groups keep their first-seen order). */
export function addToGroup<K, V>(groups: Map<K, V[]>, key: K, value: V): void {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
}
