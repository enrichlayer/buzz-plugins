// Sprint Focus: the two-week sprints (Wednesday to Tuesday) the team posts a focus for, and the posts themselves.
// A sprint's proposal is handed in from the Friday before it starts until Monday 23:59 on the poster's own clock (their
// Buzz profile's time zone, else this device's); on and after the Wednesday it starts, a post is the active focus.
// Sprints come from the sprint team's Linear cycles when Linear's bridge answers, else from a fixed 14-day cadence
// anchored on Wednesday 2026-12-09 (Cycle 5).
//
// A Sprint Focus post is a root message in the standups channel whose first line is a "Sprint focus" title or heading
// (the plugin posts "**Sprint focus (Dec 23 – Jan 5)** · ALL-1825"; people type "**Sprint focus**" or start with the
// "Sprint focus:" section), or a relay event tagged ["el-kind", "sprint-focus"]. Buzz's send takes no tags, so the
// plugin's own posts are read by their title like anyone's; the tag is honoured for a future Buzz that keeps it. Sprint
// Focus posts are never check-ins or check-outs (sections.ts, standupSections).
import { day } from "./roster";
import { eventTag, isSprintFocusContent } from "./sections";
import type { VisibleEvent } from "./types";

/** The SOP's fields, in the order the post lists them (daily-standup-format-guide.mdx, Sprint focus post). */
export const SPRINT_FIELDS = ["Last sprint", "Sprint focus", "Why", "Connections", "Done looks like"] as const;
export type SprintField = (typeof SPRINT_FIELDS)[number];
/** A post's answers by field ("" for one it leaves out). */
export type SprintValues = Readonly<Record<SprintField, string>>;
export const EMPTY_SPRINT_VALUES: SprintValues = { "Last sprint": "", "Sprint focus": "", Why: "", Connections: "", "Done looks like": "" };

/** The first sprint of the fallback cadence, its Linear cycle number, and a sprint's length. */
export const SPRINT_ANCHOR = "2026-12-09";
export const SPRINT_ANCHOR_NUMBER = 5;
export const SPRINT_DAYS = 14;
/** How many days before a sprint starts its proposal window opens (the Friday before a Wednesday start). */
export const PROPOSAL_OPENS_DAYS = 5;

/** One sprint: its first and last day (YYYY-MM-DD, Wednesday and Tuesday), its cycle number and Linear cycle, if known. */
export type Sprint = Readonly<{ start: string; end: string; number?: number | undefined; cycleId?: string | undefined }>;
/** A post's mode: a proposal handed in before the sprint, or the active focus posted once it has started. */
export type SprintMode = "proposal" | "kickoff";
/** A Linear cycle as the bridge answers it. */
export type CycleDates = Readonly<{ id: string; number: number; startsAt: string; endsAt: string }>;

const DAY_MS = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A date (YYYY-MM-DD) as UTC milliseconds at its midnight. */
const utc = (date: string) => { const [y, m, d] = date.split("-").map(Number); return Date.UTC(y, m - 1, d); };
/** UTC milliseconds as their date. */
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** A date n days later (earlier for negative n). */
export const addDays = (date: string, n: number) => isoDay(utc(date) + n * DAY_MS);
/** Whole days from a to b. */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY_MS);

/** The fallback cadence's sprint holding a date. */
export function cadenceSprintAt(date: string): Sprint {
  const k = Math.floor(daysBetween(SPRINT_ANCHOR, date) / SPRINT_DAYS);
  const start = addDays(SPRINT_ANCHOR, k * SPRINT_DAYS);
  return { start, end: addDays(start, SPRINT_DAYS - 1), number: SPRINT_ANCHOR_NUMBER + k };
}

/**
 * Linear cycles as sprints. A cycle's start and end are instants on the team's clock; the nearest midnight to each
 * names its day, so a cycle starting at 23:00 UTC on Tuesday (midnight in Berlin) starts on Wednesday. Its end is
 * exclusive (the next cycle's start) or the last instant of its last day; either way its last day is the day before
 * the nearest midnight.
 */
export function cycleSprints(cycles: readonly CycleDates[] | undefined): Sprint[] {
  return (cycles ?? []).flatMap((cycle) => {
    const starts = Date.parse(cycle.startsAt), ends = Date.parse(cycle.endsAt);
    if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) return [];
    const start = isoDay(Math.round(starts / DAY_MS) * DAY_MS);
    const end = addDays(isoDay(Math.round(ends / DAY_MS) * DAY_MS), -1);
    return end >= start ? [{ start, end, number: cycle.number, cycleId: cycle.id }] : [];
  }).sort((a, b) => a.start.localeCompare(b.start));
}

/** The sprint holding a date: a known (Linear) sprint when one does, else the cadence's. */
export function sprintAt(date: string, known: readonly Sprint[] = []): Sprint {
  return known.find((sprint) => sprint.start <= date && date <= sprint.end) ?? cadenceSprintAt(date);
}
/** The sprint after one. */
export const sprintAfter = (sprint: Sprint, known: readonly Sprint[] = []) => sprintAt(addDays(sprint.end, 1), known);
/** The sprint before one. */
export const sprintBefore = (sprint: Sprint, known: readonly Sprint[] = []) => sprintAt(addDays(sprint.start, -1), known);
/** The proposal deadline of a sprint: the Monday before it starts (23:59 on the poster's clock). */
export const proposalDeadline = (sprint: Sprint) => addDays(sprint.start, -2);

/** Where the viewer is in the sprint cycle today. */
export type SprintPhase = Readonly<{
  /** Today on the viewer's clock (YYYY-MM-DD). */
  today: string;
  current: Sprint;
  upcoming: Sprint;
  /** The proposal window (Fri–Tue before a sprint), the kickoff (its Wednesday and Thursday), or neither. */
  window: "proposal" | "kickoff" | "none";
  /** What a post made now is, and for which sprint: a proposal for the upcoming sprint in its window, else the
   * current sprint's active focus. */
  mode: SprintMode;
  target: Sprint;
}>;

/** The viewer's sprint phase at now on their clock (tz; this device's when undefined). */
export function sprintPhase(now: Date, tz?: string, known: readonly Sprint[] = []): SprintPhase {
  const today = day(now, tz);
  const current = sprintAt(today, known);
  const upcoming = sprintAfter(current, known);
  if (daysBetween(today, upcoming.start) <= PROPOSAL_OPENS_DAYS)
    return { today, current, upcoming, window: "proposal", mode: "proposal", target: upcoming };
  return { today, current, upcoming, window: daysBetween(current.start, today) <= 1 ? "kickoff" : "none", mode: "kickoff", target: current };
}

/** A sprint's dates as a title names them: "Dec 23 – Jan 5". */
export function sprintName(sprint: Sprint): string {
  const part = (date: string) => { const [, m, d] = date.split("-").map(Number); return MONTHS[m - 1] + " " + d; };
  return part(sprint.start) + " – " + part(sprint.end);
}

/** Whether a post at `at` was handed in on time for a sprint: on or before its Monday deadline on the poster's clock. */
export const onTime = (at: Date, sprint: Sprint, tz?: string) => day(at, tz) <= proposalDeadline(sprint);
/** A post's mode by when it was made: before the sprint's first day on the poster's clock, a proposal. */
export const modeAt = (at: Date, sprint: Sprint, tz?: string): SprintMode => day(at, tz) < sprint.start ? "proposal" : "kickoff";

// Posts -----------------------------------------------------------------------------------------------------------

/** A title line: "Sprint focus", its dates in brackets, then anything (an issue key) that is not a colon's answer. */
const TITLE = /^\s*(?:#{1,3}\s*)?[*_]{0,3}\s*sprint focus\b\s*(?:\(([^)\n]*)\))?\s*[*_]{0,3}\s*(.*)$/i;
/** A section heading line, with an answer after its colon on the same line, or alone on its line. */
const SECTION = /^\s*(?:#{1,3}\s*)?[*_]{0,3}\s*(last sprint|sprint focus|why|connections|done looks like)(?:[*_]{0,3}\s*:\s*[*_]{0,3}|\s*[*_]{0,3}\s*$)\s*(.*)$/i;
/** An issue key (ALL-1825). */
const ISSUE_KEY = /\b([A-Z][A-Z0-9]{1,9}-\d{1,7})\b/;

export { isSprintFocusContent };
/** Whether a relay event is tagged a Sprint Focus post. */
export const taggedSprintFocus = (event: Pick<VisibleEvent, "tags"> | undefined) =>
  !!event && Array.isArray(event.tags) && eventTag(event, "el-kind") === "sprint-focus";

/** A Sprint Focus post as read: its title's dates and issue key, and its answers. */
export type SprintFocusPost = Readonly<{
  /** The text in the title's brackets ("Dec 23 – Jan 5"), or "". */
  dates: string;
  /** The issue key after the title (ALL-1825), or "". */
  issueKey: string;
  values: SprintValues;
}>;

const fieldOf = (label: string): SprintField => SPRINT_FIELDS.find((field) => field.toLowerCase() === label.toLowerCase()) ?? "Sprint focus";
const sectionMatch = (line: string) => {
  const match = SECTION.exec(line);
  return match ? { field: fieldOf(match[1]), rest: match[2].trim() } : undefined;
};

/** A Sprint Focus post's parts, or undefined when the text is not one (and the event, when given, is not tagged one). */
export function sprintFocusPost(content: string, event?: Pick<VisibleEvent, "tags">): SprintFocusPost | undefined {
  if (!content || content.length > 100000 || (!isSprintFocusContent(content) && !taggedSprintFocus(event))) return;
  const lines = content.split("\n");
  const firstIndex = lines.findIndex((line) => line.trim());
  const answers: Record<SprintField, string[]> = { "Last sprint": [], "Sprint focus": [], Why: [], Connections: [], "Done looks like": [] };
  let dates = "", issueKey = "", start = firstIndex;
  // The first line is the title unless it is the Sprint focus section's own heading ("Sprint focus:"): a title has its
  // dates, or text after it, or a Sprint focus section later on.
  const title = firstIndex >= 0 ? TITLE.exec(lines[firstIndex]) : null;
  const asSection = firstIndex >= 0 ? sectionMatch(lines[firstIndex]) : undefined;
  const laterFocus = lines.slice(firstIndex + 1).some((line) => sectionMatch(line)?.field === "Sprint focus");
  if (title && (title[1] !== undefined || !asSection || laterFocus)) {
    dates = (title[1] ?? "").trim();
    issueKey = ISSUE_KEY.exec(title[2])?.[1] ?? "";
    start = firstIndex + 1;
  }
  let at: SprintField | undefined;
  for (const line of lines.slice(Math.max(start, 0))) {
    const section = sectionMatch(line);
    if (section) {
      at = section.field;
      if (section.rest) answers[at].push(section.rest);
    } else if (at) answers[at].push(line);
    else if (line.trim()) answers["Sprint focus"].push(line);
  }
  const values = Object.fromEntries(SPRINT_FIELDS.map((field) => [field, answers[field].join("\n").trim()])) as Record<SprintField, string>;
  return { dates, issueKey, values };
}

/** Whether an answer repeats a section heading (posting it would split the post differently when read back). */
export const repeatsSprintHeading = (value: string) => value.split("\n").some((line) => !!sectionMatch(line) || isSprintFocusContent(line));

/** The text the form posts: the title with its dates (and issue key), then each answered field under its bold title.
 * Last sprint goes only with a proposal. */
export function sprintFocusText(values: SprintValues, mode: SprintMode, sprint: Sprint, issueKey?: string): string {
  const title = "**Sprint focus (" + sprintName(sprint) + ")**" + (issueKey ? " · " + issueKey : "");
  const answers = SPRINT_FIELDS.flatMap((field) => field === "Last sprint" && mode !== "proposal" ? []
    : values[field].trim() ? ["**" + field + ":**\n" + values[field].trim()] : []);
  return [title, ...answers].join("\n\n");
}

/** The month and day in a title's dates ("Dec 23 – Jan 5") as the start date nearest to `at`, or undefined. */
export function titleStart(dates: string, at: Date): string | undefined {
  const match = /^\s*([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\b/.exec(dates);
  if (!match) return;
  const month = MONTHS.findIndex((name) => name.toLowerCase() === match[1].toLowerCase());
  const date = Number(match[2]);
  if (month < 0 || date < 1 || date > 31) return;
  const year = at.getUTCFullYear();
  const candidates = [year - 1, year, year + 1].map((y) => Date.UTC(y, month, date));
  const best = candidates.reduce((a, b) => Math.abs(b - +at) < Math.abs(a - +at) ? b : a);
  return isoDay(best);
}

/**
 * The sprint a post is for: the sprint its title's dates start, when that is a sprint's first day within 30 days of
 * the post; else by when it was posted on the poster's clock: from the Friday before a sprint on, that sprint.
 */
export function sprintOfPost(post: SprintFocusPost, at: Date, tz?: string, known: readonly Sprint[] = []): Sprint {
  const named = titleStart(post.dates, at);
  if (named && Math.abs(daysBetween(day(at, tz), named)) <= 30) {
    const sprint = sprintAt(named, known);
    if (sprint.start === named) return sprint;
  }
  return sprintAt(addDays(day(at, tz), PROPOSAL_OPENS_DAYS), known);
}

/** One Sprint Focus post found in the channel, with the sprint it is for. */
export type FoundSprintPost = Readonly<{ event: VisibleEvent; post: SprintFocusPost; sprint: Sprint; at: Date }>;

/** The Sprint Focus posts among a channel's root posts by any of `keys` for a sprint, oldest first. */
export function sprintPostsBy(roots: ReadonlyMap<string, VisibleEvent>, keys: readonly string[], sprint: Sprint, tz?: string,
  known: readonly Sprint[] = []): FoundSprintPost[] {
  const found: FoundSprintPost[] = [];
  for (const event of roots.values()) {
    if (!keys.includes(event.pubkey)) continue;
    const post = sprintFocusPost(event.content, event);
    if (!post) continue;
    const at = new Date(event.created_at * 1000);
    const of = sprintOfPost(post, at, tz, known);
    if (of.start === sprint.start) found.push({ event, post, sprint: of, at });
  }
  return found.sort((a, b) => a.event.created_at - b.event.created_at);
}

/** The latest of a person's posts for a sprint in a mode (a proposal before its start, the active focus after). */
export function latestSprintPost(posts: readonly FoundSprintPost[], mode: SprintMode, tz?: string): FoundSprintPost | undefined {
  return posts.filter((found) => modeAt(found.at, found.sprint, tz) === mode).at(-1);
}

/** The first line or two of a post's Sprint focus answer, for a reminder or a preview: at most `max` characters. */
export function focusSnippet(values: SprintValues, max = 160): string {
  const text = values["Sprint focus"].split("\n").map((line) => line.replace(/^\s*(?:[-*•]|\d+\.)\s+/, "").trim()).filter(Boolean).slice(0, 2).join(" · ");
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

/** Buzz's link to a message in a channel (buzz://message/?channel=…&id=…), which the Linear issue gets. */
export const messageLink = (channelId: string, messageId: string) =>
  "buzz://message/?" + new URLSearchParams({ channel: channelId, id: messageId });
