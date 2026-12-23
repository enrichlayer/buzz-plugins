// What a person has entered in a question's card, kept by question while the page is open: the card itself goes away
// whenever its message scrolls out of view or the channel's subscription fails, and what was typed must not go with it.
import type * as ReactNamespace from "react";

export type Drafts<Draft> = Readonly<Record<string, Draft | undefined>>;
type Kept<Draft> = { version: string; drafts: Drafts<Draft> };
/** Questions whose drafts are kept; past it, the one written longest ago goes. */
const MAX_KEPT = 200;

/** useDrafts for one kind of card: every card it draws shares what it keeps. */
export function createDrafts<Draft>(React: typeof ReactNamespace) {
  const kept = new Map<string, Kept<Draft>>();
  const watchers = new Set<() => void>();
  const none: Drafts<Draft> = {};
  const changed = () => { for (const watch of watchers) watch(); };
  const subscribe = (watch: () => void) => {
    watchers.add(watch);
    return () => { watchers.delete(watch); };
  };
  /**
   * The drafts of the question named by key, by field (none without a key); version tells apart the revisions of one
   * question that each start empty. ended drops them.
   */
  return function useDrafts(key: string | null, version: string, ended: boolean) {
    const read = () => {
      const found = key === null ? undefined : kept.get(key);
      return found?.version === version ? found.drafts : none;
    };
    const drafts = React.useSyncExternalStore(subscribe, read, read);
    React.useEffect(() => {
      if (ended && key !== null && kept.delete(key)) changed();
    }, [ended, key]);
    const setDraft = (field: string, draft: Draft) => {
      if (key === null) return;
      const next = { version, drafts: { ...read(), [field]: draft } };
      kept.delete(key);
      kept.set(key, next);
      for (const oldest of kept.keys()) {
        if (kept.size <= MAX_KEPT) break;
        kept.delete(oldest);
      }
      changed();
    };
    return [drafts, setDraft] as const;
  };
}
