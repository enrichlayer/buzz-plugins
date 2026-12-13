// What this person has posted to a standups channel today, shared by the composer, the Today panel and the page. A
// check-in or check-out is recorded here the moment the relay accepts it (the person's own post is no incoming
// message, so the roster would otherwise see it only at its next minute's read); the roster confirms on its reads.
// A recorded post stays until its day is over, so a read that is briefly behind does not undo it; a failed post is
// never recorded. "Today" here is always this device's local day, which is the day the reminders run on. A check-out
// counts today only when it closes a check-in made today (pairing.ts): one posted after midnight belongs to the day
// before, and leaves today not checked in.
import { closes, pairedDays, standupStamps } from "./pairing";
import type { ReminderStage } from "./reminders";
import { clock, day, rootPosts } from "./roster";
import type { RelaySession, VisibleEvent } from "./types";

/** A delivered post: when, the message's id, and its text. */
export type OwnPost = Readonly<{ at: Date; id: string; content?: string | undefined }>;
/** One person's posts and the roster's last word for one channel (key: community scope and channel id). */
export type OwnDay = Readonly<{
  checkIn?: OwnPost | undefined;
  checkOut?: OwnPost | undefined;
  /** Whether the roster last found a check-in (and optional check-out), and on which of this device's days. */
  roster?: Readonly<{
    day: string;
    checked: boolean;
    checkedOut?: boolean | undefined;
    checkInAt?: Date | undefined;
    checkOutAt?: Date | undefined;
  }> | undefined;
}>;

export type ViewerStatus = Readonly<{
  state: "none" | "in" | "out";
  checkInAt?: Date | undefined;
  checkOutAt?: Date | undefined;
}>;

export type StatusSummary = Readonly<{
  tone: "none" | "in" | "out" | "orange" | "red";
  shortLabel: string;
  fullLabel: string;
  timeLabel?: string | undefined;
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
  /** The check-out this device delivered today that closes today's check-in (the one a new check-out edits), or
   * undefined: a check-out delivered after midnight with no check-in yet today closed yesterday's. */
  const pairedCheckOut = (key: string, now: Date): OwnPost | undefined => {
    const own = days.get(key);
    const today = day(now);
    if (!own?.checkOut || day(own.checkOut.at) !== today) return;
    const ownIn = own.checkIn && day(own.checkIn.at) === today ? own.checkIn.at : undefined;
    const rosterToday = own.roster?.day === today && own.roster.checked ? own.roster : undefined;
    if (!ownIn && !rosterToday) return;
    // A roster check-in without a time (the type allows it) still counts as today's.
    const checkInAt = ownIn ?? rosterToday?.checkInAt;
    return !checkInAt || closes(own.checkOut.at, checkInAt) ? own.checkOut : undefined;
  };
  return {
    pairedCheckOut,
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
    confirm(key: string, onDay: string, checked: boolean, checkedOut?: boolean, checkInAt?: Date, checkOutAt?: Date) {
      const roster = days.get(key)?.roster;
      const nextOut = checkedOut ?? roster?.checkedOut;
      const nextInAt = checkInAt ?? (roster?.day === onDay ? roster.checkInAt : undefined);
      const nextOutAt = checkOutAt ?? (roster?.day === onDay ? roster.checkOutAt : undefined);
      if (
        roster?.day === onDay &&
        roster.checked === checked &&
        roster.checkedOut === nextOut &&
        +(roster.checkInAt ?? 0) === +(nextInAt ?? 0) &&
        +(roster.checkOutAt ?? 0) === +(nextOutAt ?? 0)
      ) return;
      change(key, {
        ...days.get(key),
        roster: {
          day: onDay,
          checked,
          ...(nextOut !== undefined ? { checkedOut: nextOut } : {}),
          ...(nextInAt ? { checkInAt: nextInAt } : {}),
          ...(nextOutAt ? { checkOutAt: nextOutAt } : {}),
        },
      });
    },
    /** Whether the person has checked in today on this device's day: a check-in posted today, or the roster's word. */
    checkedToday(key: string, now: Date): boolean {
      const own = days.get(key);
      const today = day(now);
      return (!!own?.checkIn && day(own.checkIn.at) === today) || (own?.roster?.day === today && own.roster.checked);
    },
    /** Viewer's status today (none / checked in / checked out) with known timestamps. */
    statusToday(key: string, now: Date): ViewerStatus {
      const own = days.get(key);
      const today = day(now);
      const ownIn = own?.checkIn && day(own.checkIn.at) === today ? own.checkIn.at : undefined;
      const ownOut = pairedCheckOut(key, now)?.at;
      const rosterToday = own?.roster?.day === today ? own.roster : undefined;
      const checkInAt = ownIn ?? rosterToday?.checkInAt;
      const checkOutAt = ownOut ?? rosterToday?.checkOutAt;
      const checkedIn = !!ownIn || rosterToday?.checked === true;
      // Checked out only of a check-in: without one today there is nothing a check-out closes.
      const checkedOut = checkedIn && (!!ownOut || rosterToday?.checkedOut === true);
      if (checkedOut) return { state: "out", checkInAt, checkOutAt };
      if (checkedIn) return { state: "in", checkInAt };
      return { state: "none" };
    },
  };
}
export type OwnPosts = ReturnType<typeof createOwnPosts>;

/** The viewer's latest check-in (or check-out) in dailyId on this device's day at now, as its author left it, among
 * the channel's root posts (rootPosts); undefined when there is none. A check-out is one that closes a check-in made
 * today (pairing.ts): a check-out posted after midnight, before today's check-in, is yesterday's and is not edited. */
export function latestOwn(roots: ReadonlyMap<string, VisibleEvent>, viewer: string, dailyId: string, now: Date,
  checkOut: boolean): VisibleEvent | undefined {
  const stamps = standupStamps(roots.values(), [viewer], dailyId);
  const counted = pairedDays(stamps, (time) => day(time));
  const today = day(now);
  let latest: VisibleEvent | undefined;
  for (const post of stamps) {
    if (post.checkOut !== checkOut || !post.parts || counted.get(post) !== today) continue;
    if (!latest || post.event.created_at >= latest.created_at) latest = post.event;
  }
  return latest;
}

/** Formats the viewer's status for the composer bar (color carries any due/overdue signal, no extra Due/Overdue words). */
export function myStatusSummary(
  status: ViewerStatus,
  stages: { checkIn: ReminderStage; checkOut: ReminderStage },
): StatusSummary {
  if (status.state === "out") {
    const timeLabel = status.checkOutAt ? clock(status.checkOutAt) : undefined;
    return {
      tone: "out",
      shortLabel: "Checked out",
      timeLabel,
      fullLabel: timeLabel ? `Checked out · ${timeLabel}` : "Checked out",
    };
  }
  if (status.state === "in") {
    const timeLabel = status.checkInAt ? clock(status.checkInAt) : undefined;
    return {
      tone: stages.checkOut !== "none" ? stages.checkOut : "in",
      shortLabel: "Checked in",
      timeLabel,
      fullLabel: timeLabel ? `Checked in · ${timeLabel}` : "Checked in",
    };
  }
  return {
    tone: stages.checkIn !== "none" ? stages.checkIn : "none",
    shortLabel: "Not checked in",
    fullLabel: "Not checked in",
  };
}

/** latestOwn read fresh from the relay: the viewer's posts, edits and deletions in dailyId since this device's day began. */
export async function readLatestOwn(session: RelaySession, viewer: string, dailyId: string, now: Date, checkOut: boolean) {
  const since = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000);
  const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], authors: [viewer], since, limit: 200 }],
    { fresh: true });
  return latestOwn(rootPosts(events, dailyId, now), viewer, dailyId, now, checkOut);
}
