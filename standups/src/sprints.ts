// Sprint tracks: a group that runs its own sprint (first Growth) posts one sprint per period to its private channel,
// #sprint-<track>. The channel is the source of truth: its members are the track, and its format (cadence and
// sections), when an admin has set one in Settings, is a "Sprint format" section of the channel's canvas, which the
// plugin writes and reads. A track with none uses the default (weekly, Growth's sections). Nothing about sprints is
// posted to the standups channel, which the whole company reads (and Control Panel reads for its roster).
import { day, rootPosts } from "./roster";
import { weekDates } from "./week";
import type { HostChannel, VisibleEvent } from "./types";

/** The three people who manage sprint tracks, matched by Buzz key only (Coop's unused duplicate key is his too). */
export const SPRINT_ADMINS: ReadonlySet<string> = new Set([
  "15ddc3379dcf9aaff50de64f4a777f40336b4db3d76e06c4b904184d5cf888eb", // Coop
  "fc083ceeb69f4eba4870a9ff262bba626dadbadc23c2c82fbd88eac459a6da96", // Coop (duplicate key)
  "2426e90807d1652f60febea5042bc2ba18899e12fbc439d8a7e5429354e6287c", // Nico
  "a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431", // Yury
]);
export const isSprintAdmin = (key: string | undefined) => !!key && SPRINT_ADMINS.has(key);

/** A sprint track's channel is named this prefix and the track's slug. */
export const SPRINT_PREFIX = "sprint-";

/** How often a track posts: every week, or every two weeks counted from a Monday (start, YYYY-MM-DD). */
export type Cadence = "weekly" | "biweekly";
/** A track's format: its cadence and its post's sections, in order. */
export type SprintFormat = Readonly<{ cadence: Cadence; start?: string | undefined; sections: readonly string[] }>;
/** The format of a track whose canvas holds none: weekly, Monday to Sunday, with Growth's sections. */
export const DEFAULT_FORMAT: SprintFormat = { cadence: "weekly", sections: ["Weekly objectives", "Blockers / dependencies", "Notes"] };

// The canvas section that holds a format: a heading, a line on where it is set, and two items.
const FORMAT_HEADING = "## Sprint format";
const CADENCE_LINE = /^- Cadence: (?:(Weekly)|Every two weeks, from (\d{4}-\d{2}-\d{2}))$/;
const SECTIONS_LINE = /^- Sections: (.+)$/;
/** Where the format section ends: the next heading of its level or above. */
const NEXT_HEADING = /^#{1,2} /;

/** The canvas section that holds a format. */
export function formatSection(format: SprintFormat): string {
  const cadence = format.cadence === "biweekly" ? "Every two weeks, from " + format.start : "Weekly";
  return [FORMAT_HEADING, "Set in Standups → Settings.", "", "- Cadence: " + cadence, "- Sections: " + format.sections.join("; ")].join("\n");
}

/** The lines of a canvas's format section (from its heading up to the next heading), as [start, end) indexes. */
function sectionRange(lines: readonly string[]): [number, number] | undefined {
  const start = lines.findIndex((line) => line.trim() === FORMAT_HEADING);
  if (start < 0) return;
  const next = lines.findIndex((line, i) => i > start && NEXT_HEADING.test(line));
  return [start, next < 0 ? lines.length : next];
}

/** The format a canvas holds, or undefined when it holds none (or one this plugin cannot read). */
export function parseFormat(canvas: string | undefined): SprintFormat | undefined {
  const lines = (canvas ?? "").split("\n");
  const range = sectionRange(lines);
  if (!range) return;
  let cadence: Cadence | undefined, start: string | undefined, sections: string[] | undefined;
  for (const line of lines.slice(...range).map((l) => l.trim())) {
    const c = CADENCE_LINE.exec(line);
    if (c) { cadence = c[1] ? "weekly" : "biweekly"; start = c[2]; }
    const s = SECTIONS_LINE.exec(line);
    if (s) sections = s[1].split(";").map((x) => x.trim()).filter(Boolean);
  }
  if (!cadence || !sections?.length || sectionProblem(sections)) return;
  return cadence === "biweekly" ? { cadence, start, sections } : { cadence, sections };
}

/** A canvas with its format section set to format: replaced where it was, else added at the end; the rest kept. */
export function withFormat(canvas: string | undefined, format: SprintFormat): string {
  const lines = (canvas ?? "").split("\n");
  const range = sectionRange(lines);
  const section = formatSection(format).split("\n");
  if (range) {
    const after = lines.slice(range[1]);
    return [...lines.slice(0, range[0]), ...section, ...(after.length ? ["", ...after] : [])].join("\n").replace(/\n{3,}/g, "\n\n");
  }
  const text = (canvas ?? "").trimEnd();
  return (text ? text + "\n\n" : "") + section.join("\n");
}

/** Why a list of section names cannot be used, or "" when it can. */
export function sectionProblem(sections: readonly string[]): string {
  if (!sections.length) return "Add at least one section.";
  if (sections.length > 8) return "Use at most eight sections.";
  if (sections.some((s) => /[;*#]/.test(s) || s.length > 60)) return "Section names cannot contain ; * or #, and stay under 60 characters.";
  if (new Set(sections.map((s) => s.toLowerCase())).size !== sections.length) return "Give each section a different name.";
  return "";
}

/** A track name as its channel's slug (Content Ops → content-ops), or "" when nothing usable is left. */
export const trackSlug = (name: string) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** One sprint track: its channel and its name for people (sprint-growth → Growth). */
export type SprintTrack = Readonly<{ channel: HostChannel; name: string }>;

/** The sprint tracks among channels: the private channels named sprint-<track>. */
export function sprintTracks(channels: readonly HostChannel[]): SprintTrack[] {
  return channels
    .filter((c) => c.name.startsWith(SPRINT_PREFIX) && c.name.length > SPRINT_PREFIX.length && (c.visibility === "private" || !!c.private))
    .map((channel) => {
      const words = channel.name.slice(SPRINT_PREFIX.length).replace(/-/g, " ");
      return { channel, name: words[0].toUpperCase() + words.slice(1) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A Monday (YYYY-MM-DD) as a local Date at noon, and a number of days from it. */
const dateOf = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (date: string, days: number) => { const at = dateOf(date); return day(new Date(at.getFullYear(), at.getMonth(), at.getDate() + days, 12)); };
/** Whole days from one date (YYYY-MM-DD) to another, by the calendar. */
const daysBetween = (from: string, to: string) => Math.round((Date.UTC(...ymd(to)) - Date.UTC(...ymd(from))) / 86400000);
const ymd = (date: string): [number, number, number] => { const [y, m, d] = date.split("-").map(Number); return [y, m - 1, d]; };
const periodDays = (format: SprintFormat) => format.cadence === "biweekly" ? 14 : 7;

/** The sprint period at now, as its first Monday on this device (YYYY-MM-DD): this week's, or for a two-week cadence
 * the Monday its current two weeks began, counted from its start. */
export function sprintPeriod(now: Date, format: SprintFormat): string {
  const monday = weekDates(now)[0];
  if (format.cadence !== "biweekly" || !format.start) return monday;
  const weeks = Math.round(daysBetween(format.start, monday) / 7);
  return addDays(monday, -7 * (((weeks % 2) + 2) % 2));
}
/** The period before a period. */
export const periodBefore = (period: string, format: SprintFormat) => addDays(period, -periodDays(format));
/** A period as people read it: "week of Dec 7", or "Dec 7 to Dec 20". */
export function periodLabel(period: string, format: SprintFormat): string {
  const at = (date: string) => dateOf(date).toLocaleDateString([], { month: "short", day: "numeric" });
  return format.cadence === "biweekly" ? at(period) + " to " + at(addDays(period, 13)) : "week of " + at(period);
}
/** The cadence as people read it. */
export const cadenceLabel = (format: SprintFormat) =>
  format.cadence === "biweekly" ? "Every two weeks, Monday to Sunday" : "Weekly, Monday to Sunday";
/** Unix seconds to read a track's sprints from: the previous period's Monday here, less a day for people ahead. */
export function sprintSince(now: Date, format: SprintFormat): number {
  const at = dateOf(periodBefore(sprintPeriod(now, format), format));
  return Math.floor(new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() / 1000) - 26 * 3600;
}

/** A sprint post's first line names its period. */
const HEADER = /^\*\*Sprint · (?:week of|two weeks from) (\d{4}-\d{2}-\d{2})\*\*$/;
const header = (period: string, format: SprintFormat) =>
  "**Sprint · " + (format.cadence === "biweekly" ? "two weeks from " : "week of ") + period + "**";

/** The text a sprint posts: its period, then each answered section under its bold title. */
export function sprintText(period: string, format: SprintFormat, values: readonly string[]): string {
  const answers = format.sections.flatMap((title, i) => values[i]?.trim() ? ["**" + title + "**\n" + values[i].trim()] : []);
  return [header(period, format), ...answers].join("\n\n");
}

/** The period (its first Monday) a post is the sprint of, or undefined when it is no sprint post. */
export const sprintPostPeriod = (content: string) => HEADER.exec(content.trimStart().split("\n", 1)[0].trim())?.[1];

/** A sprint post's answers for the form, in the order of sections; text under another heading is left out. */
export function sprintValues(content: string, sections: readonly string[]): string[] {
  const answers: string[][] = sections.map(() => []);
  const titles = sections.map((s) => "**" + s.toLowerCase() + "**");
  let at = -1;
  for (const line of content.split("\n").slice(1)) {
    const title = titles.indexOf(line.trim().toLowerCase());
    if (title >= 0) at = title;
    else if (at >= 0) answers[at].push(line);
  }
  return answers.map((lines) => lines.join("\n").trim());
}

/** Each author's latest sprint post for each period among a track channel's events, as the author left it. */
export function sprintPosts(events: readonly VisibleEvent[], channelId: string, now: Date): Map<string, Map<string, VisibleEvent>> {
  const byAuthor = new Map<string, Map<string, VisibleEvent>>();
  for (const post of rootPosts(events, channelId, now).values()) {
    const period = sprintPostPeriod(post.content);
    if (!period) continue;
    const periods = byAuthor.get(post.pubkey) ?? new Map<string, VisibleEvent>();
    const known = periods.get(period);
    if (!known || post.created_at >= known.created_at) periods.set(period, post);
    byAuthor.set(post.pubkey, periods);
  }
  return byAuthor;
}
