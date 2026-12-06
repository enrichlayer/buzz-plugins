// The Linear credential and the native helper, shared by the page and every panel: changing the key clears every
// cache that holds its data, and components follow both through useKey and useHelperStatus.
import { clearSavedViews } from "./saved-views";
import { writeKey } from "./client";
import { KEYCHAIN_CREDENTIAL } from "./queries";
import type { HelperStatus, LinearRuntime } from "./runtime";

export function setKey(rt: LinearRuntime, value: string): void {
  // A removed or replaced key takes this device's saved issues with it.
  if (!value || rt.auth.key) {
    clearSavedViews(globalThis.localStorage);
    rt.saved.memo = null;
    rt.saved.arrivals.clear();
    rt.saved.recentChanges = [];
  }
  rt.previews.cache.clear();
  rt.searches.clear();
  rt.reads.cache.clear();
  rt.morePages.clear();
  rt.reads.generation++;
  if (value === KEYCHAIN_CREDENTIAL) writeKey("");
  else writeKey(value);
  rt.auth.key = value;
  rt.auth.revision++;
  for (const listener of rt.keyListeners) listener(value);
}

function setHelperStatus(rt: LinearRuntime, value: HelperStatus) {
  rt.auth.helper = value;
  for (const listener of rt.helperListeners) listener(value);
}

/** A value kept in step with its listeners: the current one at once, then every change. */
function useListened<T>(rt: LinearRuntime, listeners: Set<(value: T) => void>, current: () => T): T {
  const [value, setLocal] = rt.React.useState(current());
  rt.React.useEffect(() => {
    listeners.add(setLocal);
    setLocal(current());
    return () => { listeners.delete(setLocal); };
  }, []);
  return value;
}
export const useKey = (rt: LinearRuntime) => useListened(rt, rt.keyListeners, () => rt.auth.key);
export const useHelperStatus = (rt: LinearRuntime) => useListened(rt, rt.helperListeners, () => rt.auth.helper);

/** Asks the native helper whether it is there and holds a key; a held key is used when none is saved here. */
export function discoverHelper(rt: LinearRuntime): void {
  void rt.keychain.status().then(
    (status) => {
      setHelperStatus(rt, "available");
      if (!rt.auth.key && status.configured) setKey(rt, KEYCHAIN_CREDENTIAL);
    },
    () => setHelperStatus(rt, "unavailable"),
  );
}
