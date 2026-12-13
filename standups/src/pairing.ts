// A check-out closes a check-in, so the two stay a pair: a check-out counts on the day of the check-in it closes, not
// on the day its own clock time falls. Someone who checks in on Monday and checks out at 00:30 on Tuesday checked out
// of Monday; Tuesday has no check-out until Tuesday's check-in is closed. A check-out that closes no check-in (none
// that day before it, and none in the 24 hours before it) counts on no day. The roster, a person's week, the review
// page and the viewer's own status all read days through here, so they cannot disagree.
import { standupPost } from "./sections";
import type { Section, VisibleEvent } from "./types";

/** The longest a check-out can follow the check-in it closes when the two fall on different days. */
export const PAIR_WINDOW_MS = 24 * 3600 * 1000;

/** One standup post: its event, when it was posted, whether it is a check-out, and its sections when it has answers. */
export type StandupStamp = Readonly<{ event: VisibleEvent; time: Date; checkOut: boolean; parts?: Section[] | undefined }>;

/** The standup posts by any of keys among a channel's root posts (rootPosts), oldest first. */
export function standupStamps(roots: Iterable<VisibleEvent>, keys: readonly string[], dailyId: string): StandupStamp[] {
  const stamps: StandupStamp[] = [];
  for (const event of roots) {
    if (!keys.includes(event.pubkey)) continue;
    const post = standupPost(event.content, dailyId);
    if (post) stamps.push({ event, time: new Date(event.created_at * 1000), checkOut: post.checkOut, parts: post.parts });
  }
  return stamps.sort((a, b) => a.event.created_at - b.event.created_at);
}

/**
 * The day each of one person's standup posts (oldest first) counts on, by dayOf: a check-in on its own day, a
 * check-out on the day of the person's latest check-in before it. A check-out that closes no check-in is left out.
 */
export function pairedDays(stamps: readonly StandupStamp[], dayOf: (time: Date) => string): Map<StandupStamp, string> {
  const days = new Map<StandupStamp, string>();
  let open: Readonly<{ day: string; at: number }> | undefined;
  for (const stamp of stamps) {
    const on = dayOf(stamp.time);
    if (!stamp.checkOut) {
      days.set(stamp, on);
      open = { day: on, at: +stamp.time };
    } else if (open && (open.day === on || +stamp.time - open.at <= PAIR_WINDOW_MS)) {
      days.set(stamp, open.day);
    }
  }
  return days;
}

/** Whether a check-out at out closes a check-in at checkIn made the same day: it is not before it. */
export const closes = (out: Date, checkIn: Date | 0 | null | undefined): boolean => !!checkIn && +out >= +checkIn;
