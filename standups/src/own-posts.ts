// What this person has posted to a standups channel today, shared by the composer, the Today panel and the page. A
// check-in or check-out is recorded here the moment the relay accepts it (the person's own post is no incoming
// message, so the roster would otherwise see it only at its next minute's read); the roster confirms on its reads.
// A recorded post stays until its day is over, so a read that is briefly behind does not undo it; a failed post is
// never recorded.
import { day } from "./roster";

/** A delivered post: when, and the message's id. */
export type OwnPost = Readonly<{ at: Date; id: string }>;
/** One person's posts and the roster's last word for one channel (key: community scope and channel id). */
export type OwnDay = Readonly<{
  checkIn?: OwnPost | undefined;
  checkOut?: OwnPost | undefined;
  /** Whether the roster last found a check-in, and on which of this device's days. */
  roster?: Readonly<{ day: string; checked: boolean }> | undefined;
}>;

/** The store of OwnDays, with a version that moves on every change (for useSyncExternalStore). */
export function createOwnPosts() {
  const days = new Map<string, OwnDay>();
  const listeners = new Set<() => void>();
  let version = 0;
  const change = (key: string, next: OwnDay) => {
    days.set(key, next);
    version++;
    for (const listener of [...listeners]) listener();
  };
  return {
    key: (scope: string, channelId: string) => scope + "\n" + channelId,
    get: (key: string): OwnDay => days.get(key) ?? {},
    version: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** Records a delivered check-in or check-out. */
    record(key: string, kind: "checkIn" | "checkOut", post: OwnPost) {
      change(key, { ...days.get(key), [kind]: post });
    },
    /** The roster's finding on a day: recorded only when it changes. */
    confirm(key: string, onDay: string, checked: boolean) {
      const roster = days.get(key)?.roster;
      if (roster?.day === onDay && roster.checked === checked) return;
      change(key, { ...days.get(key), roster: { day: onDay, checked } });
    },
    /** Whether the person has checked in today on this device's day: a check-in posted today, or the roster's word. */
    checkedToday(key: string, now: Date): boolean {
      const own = days.get(key);
      const today = day(now);
      return (!!own?.checkIn && day(own.checkIn.at) === today) || (own?.roster?.day === today && own.roster.checked);
    },
  };
}
export type OwnPosts = ReturnType<typeof createOwnPosts>;
