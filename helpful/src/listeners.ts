/** A set of listeners, as React's useSyncExternalStore subscribes to a store. */
export function createListeners() {
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    notify() {
      for (const listener of [...listeners]) listener();
    },
  };
}
