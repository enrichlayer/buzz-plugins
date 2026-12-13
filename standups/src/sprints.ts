// Team sprints: a team that runs its own sprint (first Growth) posts one sprint a week to its private channel,
// #sprint-<team>. The channel is the only source of truth: its members are the team, and its description holds the
// sprint's format (cadence and sections). Nothing is stored anywhere else, and nothing about sprints is posted to the
// standups channel, which the whole company reads (and Control Panel reads for its roster).
import { day, rootPosts } from "./roster";
import { weekDates } from "./week";
import type { HostChannel, VisibleEvent } from "./types";

/** The three people who manage sprint teams, matched by Buzz key only (Coop's unused duplicate key is his too). */
export const SPRINT_ADMINS: ReadonlySet<string> = new Set([
  "15ddc3379dcf9aaff50de64f4a777f40336b4db3d76e06c4b904184d5cf888eb", // Coop
  "fc083ceeb69f4eba4870a9ff262bba626dadbadc23c2c82fbd88eac459a6da96", // Coop (duplicate key)
  "2426e90807d1652f60febea5042bc2ba18899e12fbc439d8a7e5429354e6287c", // Nico
  "a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431", // Yury
]);
export const isSprintAdmin = (key: string | undefined) => !!key && SPRINT_ADMINS.has(key);

/** A sprint team's channel is named this prefix and the team's slug. */
export const SPRINT_PREFIX = "sprint-";
/** A sprint team's format: its cadence (weekly, Monday to Sunday) and its post's sections, in order. */
export type SprintFormat = Readonly<{ cadence: "weekly"; sections: readonly string[] }>;
/** Growth's sections, the default for a new team. */
export const GROWTH_SECTIONS: readonly string[] = ["Weekly objectives", "Blockers / dependencies", "Notes"];
/** The channel description that marks a sprint channel: this label, the cadence and the sections. */
const FORMAT_LABEL = "Team sprint";
const SEPARATOR = " · ";
const SECTION_SEPARATOR = "; ";
const FORMAT_LINE = /Team sprint · (weekly) · ([^\n]+)/;

/** The channel description that holds a format. */
export const describeFormat = (format: SprintFormat) =>
  [FORMAT_LABEL, format.cadence, format.sections.join(SECTION_SEPARATOR)].join(SEPARATOR);

/** The format a channel description holds, or undefined when it holds none. */
export function parseFormat(description: string | undefined): SprintFormat | undefined {
  const match = description ? FORMAT_LINE.exec(description) : null;
  if (!match) return;
  const sections = match[2].split(SECTION_SEPARATOR.trim()).map((s) => s.trim()).filter(Boolean);
  return sections.length ? { cadence: "weekly", sections } : undefined;
}

/** Why a section name cannot be used, or "" when it can: it must fit the description and read as its own heading. */
export function sectionProblem(sections: readonly string[]): string {
  if (!sections.length) return "Add at least one section.";
  if (sections.length > 8) return "Use at most eight sections.";
  if (sections.some((s) => s.includes(";") || s.includes("·") || s.includes("*") || s.length > 60))
    return "Section names cannot contain ; · or *, and stay under 60 characters.";
  if (new Set(sections.map((s) => s.toLowerCase())).size !== sections.length) return "Give each section a different name.";
  return "";
}

/** A team name as its channel's slug (Growth → growth), or "" when nothing usable is left. */
export const teamSlug = (name: string) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** One sprint team: its channel, its name for people (sprint-growth → Growth) and its format. */
export type SprintTeam = Readonly<{ channel: HostChannel; name: string; format: SprintFormat }>;

/** The sprint teams among channels: private channels named sprint-<team> whose description holds a format. */
export function sprintTeams(channels: readonly HostChannel[]): SprintTeam[] {
  const teams: SprintTeam[] = [];
  for (const channel of channels) {
    if (!channel.name.startsWith(SPRINT_PREFIX) || channel.name.length === SPRINT_PREFIX.length) continue;
    if (channel.visibility !== "private" && !channel.private) continue;
    const format = parseFormat(channel.description);
    if (!format) continue;
    const slug = channel.name.slice(SPRINT_PREFIX.length).replace(/-/g, " ");
    teams.push({ channel, name: slug[0].toUpperCase() + slug.slice(1), format });
  }
  return teams.sort((a, b) => a.name.localeCompare(b.name));
}

/** The sprint week at now: its Monday on this device (YYYY-MM-DD), Monday to Sunday. */
export const sprintWeek = (now: Date) => weekDates(now)[0];
/** A week's Monday (YYYY-MM-DD) as a local Date at noon. */
const mondayOf = (week: string) => { const [y, m, d] = week.split("-").map(Number); return new Date(y, m - 1, d, 12); };
/** The week before a week (its Monday, YYYY-MM-DD). */
export const weekBefore = (week: string) => { const at = mondayOf(week); return day(new Date(at.getFullYear(), at.getMonth(), at.getDate() - 7, 12)); };
/** A week as people read it: "week of Dec 7". */
export const weekLabel = (week: string) => "week of " + mondayOf(week).toLocaleDateString([], { month: "short", day: "numeric" });
/** Unix seconds to read a team's sprints from: last week's Monday here, less a day for people up to a day ahead. */
export function sprintSince(now: Date): number {
  const at = mondayOf(weekBefore(sprintWeek(now)));
  return Math.floor(new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() / 1000) - 26 * 3600;
}

/** A sprint post's first line names its week. */
const HEADER = /^\*\*Sprint · week of (\d{4}-\d{2}-\d{2})\*\*$/;
const header = (week: string) => "**Sprint · week of " + week + "**";

/** The text a sprint posts: its week, then each answered section under its bold title. */
export function sprintText(week: string, sections: readonly string[], values: readonly string[]): string {
  const answers = sections.flatMap((title, i) => values[i]?.trim() ? ["**" + title + "**\n" + values[i].trim()] : []);
  return [header(week), ...answers].join("\n\n");
}

/** The week a post is the sprint of, or undefined when it is no sprint post. */
export const sprintPostWeek = (content: string) => HEADER.exec(content.trimStart().split("\n", 1)[0].trim())?.[1];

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

/** Each author's latest sprint post for each week among a team channel's events, as the author left it. */
export function sprintPosts(events: readonly VisibleEvent[], channelId: string, now: Date): Map<string, Map<string, VisibleEvent>> {
  const byAuthor = new Map<string, Map<string, VisibleEvent>>();
  for (const post of rootPosts(events, channelId, now).values()) {
    const week = sprintPostWeek(post.content);
    if (!week) continue;
    const weeks = byAuthor.get(post.pubkey) ?? new Map<string, VisibleEvent>();
    const known = weeks.get(week);
    if (!known || post.created_at >= known.created_at) weeks.set(week, post);
    byAuthor.set(post.pubkey, weeks);
  }
  return byAuthor;
}
