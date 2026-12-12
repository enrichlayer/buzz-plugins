// What this person has posted to a standups channel today, shared by the composer, the Today panel and the page. A
// check-in or check-out is recorded here the moment the relay accepts it (the person's own post is no incoming
// message, so the roster would otherwise see it only at its next minute's read); the roster confirms on its reads.
// A recorded post stays until its day is over, so a read that is briefly behind does not undo it; a failed post is
// never recorded.
import type { ReminderStage } from "./reminders";
import { clock, day, rootPosts } from "./roster";
import { standupPost } from "./sections";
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
    /** Whether the person has checked out today on this device's day: a check-out posted today, or the relay's word. */
    checkedOutToday(key: string, now: Date): boolean {
      const own = days.get(key);
      const today = day(now);
      return (!!own?.checkOut && day(own.checkOut.at) === today) || (own?.roster?.day === today && own.roster.checkedOut === true);
    },
    /** Viewer's status today (none / checked in / checked out) with known timestamps. */
    statusToday(key: string, now: Date): ViewerStatus {
      const own = days.get(key);
      const today = day(now);
      const ownIn = own?.checkIn && day(own.checkIn.at) === today ? own.checkIn.at : undefined;
      const ownOut = own?.checkOut && day(own.checkOut.at) === today ? own.checkOut.at : undefined;
      const rosterToday = own?.roster?.day === today ? own.roster : undefined;
      const checkInAt = ownIn ?? rosterToday?.checkInAt;
      const checkOutAt = ownOut ?? rosterToday?.checkOutAt;
      const checkedOut = !!ownOut || rosterToday?.checkedOut === true;
      const checkedIn = !!ownIn || rosterToday?.checked === true;
      if (checkedOut) return { state: "out", checkInAt, checkOutAt };
      if (checkedIn) return { state: "in", checkInAt };
      return { state: "none" };
    },
  };
}
export type OwnPosts = ReturnType<typeof createOwnPosts>;

/** The viewer's latest check-in (or check-out) in dailyId on this device's day at now, as its author left it, among
 * the channel's root posts (rootPosts); undefined when there is none. */
export function latestOwn(roots: ReadonlyMap<string, VisibleEvent>, viewer: string, dailyId: string, now: Date,
  checkOut: boolean): VisibleEvent | undefined {
  let latest: VisibleEvent | undefined;
  for (const event of roots.values()) {
    if (event.pubkey !== viewer || day(new Date(event.created_at * 1000)) !== day(now)) continue;
    const post = standupPost(event.content, dailyId);
    if (post?.checkOut !== checkOut || !post.parts) continue;
    if (!latest || event.created_at >= latest.created_at) latest = event;
  }
  return latest;
}

/** Formats the viewer's status for the composer bar and the sidebar card. */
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
    const dueStage = stages.checkOut;
    const dueText = dueStage === "red" ? "Check out overdue" : "Check out due";
    return {
      tone: dueStage !== "none" ? dueStage : "in",
      shortLabel: "Checked in",
      timeLabel: dueStage !== "none" ? (timeLabel ? `${timeLabel} · ${dueText}` : dueText) : timeLabel,
      fullLabel: dueStage !== "none"
        ? (timeLabel ? `Checked in · ${timeLabel} · ${dueText}` : `Checked in · ${dueText}`)
        : (timeLabel ? `Checked in · ${timeLabel}` : "Checked in"),
    };
  }
  const dueStage = stages.checkIn;
  const dueText = dueStage === "red" ? "Overdue" : "Due";
  return {
    tone: dueStage !== "none" ? dueStage : "none",
    shortLabel: "Not checked in",
    timeLabel: dueStage !== "none" ? dueText : undefined,
    fullLabel: dueStage !== "none" ? `Not checked in · ${dueText}` : "Not checked in",
  };
}

/** latestOwn read fresh from the relay: the viewer's posts, edits and deletions in dailyId since this device's day began. */
export async function readLatestOwn(session: RelaySession, viewer: string, dailyId: string, now: Date, checkOut: boolean) {
  const since = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000);
  const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], authors: [viewer], since, limit: 200 }],
    { fresh: true });
  return latestOwn(rootPosts(events, dailyId, now), viewer, dailyId, now, checkOut);
}
