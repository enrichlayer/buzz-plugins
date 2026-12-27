// Which links were opened to answer, and why such an answer was not saved: shared by every card of a question, as the
// timeline and a thread may each draw one, and a card goes away when its message scrolls out of view.
import type * as ReactNamespace from "react";

/** For one kind of card: what is known of each link, by viewer and question, until the plugin starts again. */
export function createLinkProblems(React: typeof ReactNamespace) {
  /** An entry from the first press of Open link on; empty while nothing went wrong. */
  const problems = new Map<string, string>();
  const watchers = new Set<() => void>();
  const subscribe = (watch: () => void) => {
    watchers.add(watch);
    return () => { watchers.delete(watch); };
  };
  return {
    /** What is known now, also when the card that asks has not been drawn again since it changed. */
    current: (key: string | null) => key === null ? undefined : problems.get(key),
    set(key: string | null, problem: string) {
      if (key === null) return;
      problems.set(key, problem);
      for (const watch of watchers) watch();
    },
    useProblem(key: string | null): string | undefined {
      const read = () => key === null ? undefined : problems.get(key);
      return React.useSyncExternalStore(subscribe, read, read);
    },
  };
}
