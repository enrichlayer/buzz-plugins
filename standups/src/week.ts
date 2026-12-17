// A person's standups week includes weekdays and any weekend days worked, each classified for the person by the roster's day rule (their profile time zone, else this
// device's) from the standups channel's posts since that Monday. Only posts count, so a check-in made outside Buzz
// (Control Panel's Slack check-ins) is not seen here. A check-out counts on the day of the check-in it closes
// (pairing.ts), so one posted after midnight stays with the day before.
import { plainMentions } from "./mentions";
import { pairedDays, standupStamps } from "./pairing";
import { isBlockersTitle, saysNoBlockers } from "./sections";
import { day } from "./roster";
import type { VisibleEvent } from "./types";

/** The most posts one week read asks for (Buzz's read limit). */
export const WEEK_READ_LIMIT = 500;

/** A weekday's state for one person: checked in, missed, today and not yet, still to come, or before the read. */
export type DayState = "in" | "missed" | "open" | "future" | "unknown";
/** One weekday of a person's week. */
export type WeekDay = Readonly<{
  /** The date, YYYY-MM-DD. */
  date: string;
  state: DayState;
  /** The latest blocker reported that day, "" for none. */
  blocker: string;
  /** The day's first standup (the check-in), and the day's last check-out. */
  standup?: VisibleEvent | undefined;
  checkOut?: VisibleEvent | undefined;
}>;

/** The seven dates of the week containing now, starting on Monday in device local time. */
export function weekDates(now: Date): string[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7, 12);
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => day(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset, 12)));
}

/** Unix seconds to read the week's posts from: that Monday's start here, less 26 hours for people up to a day ahead. */
export function weekSince(now: Date): number {
  const [year, month, date] = weekDates(now)[0].split("-").map(Number);
  return Math.floor(new Date(year, month - 1, date).getTime() / 1000) - 26 * 3600;
}

/** The week's name, for example "Dec 1 to 5", or "Nov 29 to Dec 3" across a month. */
export function weekName(dates: readonly string[], latestActivity?: string): string {
  const at = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const first = at(dates[0]), last = at(latestActivity && latestActivity > dates[4] ? latestActivity : dates[4]);
  const end = first.getMonth() === last.getMonth() ? String(last.getDate()) : last.toLocaleDateString([], { month: "short", day: "numeric" });
  return first.toLocaleDateString([], { month: "short", day: "numeric" }) + " to " + end;
}

/**
 * One person's week from the channel's root posts (rootPosts): their keys, their time zone (undefined: this
 * device's), now, and where a read that hit its limit starts (its oldest post), before which a day with no standup is
 * unknown rather than missed. ownCheckIn is the viewer's own check-in delivered but not yet read (own-posts.ts).
 */
export function personWeek(roots: ReadonlyMap<string, VisibleEvent>, keys: readonly string[], tz: string | undefined,
  dates: readonly string[], now: Date, dailyId: string, readFrom?: Date, ownCheckIn?: Date): WeekDay[] {
  const today = day(now, tz);
  const knownFrom = readFrom ? day(readFrom, tz) : undefined;
  const mine = standupStamps(roots.values(), keys, dailyId);
  const counted = pairedDays(mine, (time) => day(time, tz));
  return dates.map((date): WeekDay => {
    let standup: VisibleEvent | undefined, checkOut: VisibleEvent | undefined, blocker = "";
    for (const post of mine) {
      if (counted.get(post) !== date) continue;
      if (post.checkOut) checkOut = post.event;
      else standup ??= post.event;
      // Read as text, so a mention shows as its "@Name" (mentions.ts).
      const written = post.parts?.find((p) => isBlockersTitle(p.title))?.lines.join(" ").trim();
      const answer = written && plainMentions(written);
      if (answer) blocker = saysNoBlockers(answer) ? "" : answer.slice(0, 400);
    }
    const checked = !!standup || (!!ownCheckIn && day(ownCheckIn, tz) === date);
    const state: DayState = checked ? "in" : date > today ? "future" : knownFrom && date <= knownFrom ? "unknown"
      : date === today ? "open" : "missed";
    return { date, state, blocker, standup, checkOut };
  }).filter((entry, index) => index < 5 || entry.state === "in");
}

/** Days checked in, of the days so far that the read covers. */
export function weekCount(days: readonly WeekDay[]): Readonly<{ checked: number; of: number }> {
  return { checked: days.filter((d) => d.state === "in").length, of: days.filter((d) => d.state !== "future" && d.state !== "unknown").length };
}
