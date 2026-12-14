// Weekly sprint tracks. A track is a Linear team named in SPRINT_TRACKS; who is on it is that team's members. Each
// member's sprint for a week is one issue in the track's team, assigned to them and titled
// "Sprint: <name>, week of <Monday>", in the team's cycle when one is running, its description the three sections as
// Markdown headings. Issue keys under Blockers are the issue's "blocked by" relations. Weeks start on Monday in the
// viewer's own time zone.
import { linearQuery } from "./client";
import { SPRINT_QUERIES } from "./queries";
import type { LinearRuntime } from "./runtime";
import type { SprintIssue, TeamSummary } from "./types";
import { errorText } from "./standard/errors";

/** The teams that are sprint tracks, by key. */
export const SPRINT_TRACKS: readonly string[] = ["GSP"];

/** The three sections of a sprint, each required, in the order they are written. */
export type SprintSections = { objectives: string; blockers: string; notes: string };
export const SPRINT_SECTIONS: readonly (readonly [keyof SprintSections, string])[] = [
  ["objectives", "Weekly objectives"],
  ["blockers", "Blockers / dependencies"],
  ["notes", "Notes"],
];

const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The Monday (YYYY-MM-DD) of the week `now` falls in, in `timeZone` (the viewer's own when not given). */
export function sprintWeek(now: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(part("weekday"));
  const day = Date.UTC(Number(part("year")), Number(part("month")) - 1, Number(part("day")));
  return isoDay(day - Math.max(weekday, 0) * DAY_MS);
}

/** The Monday a week before `week`. */
export const previousWeek = (week: string): string => isoDay(Date.parse(`${week}T00:00:00Z`) - 7 * DAY_MS);

export const sprintTitle = (name: string, week: string): string => `Sprint: ${name}, week of ${week}`;

const weekSuffix = (week: string) => `, week of ${week}`;

/** The sections as the issue's description: one Markdown heading each. */
export function sprintDescription(sections: SprintSections): string {
  return SPRINT_SECTIONS.map(([name, heading]) => `## ${heading}\n\n${sections[name].trim()}`).join("\n\n");
}

/** The sections of a description sprintDescription wrote; text outside them is dropped. */
export function parseSprintDescription(text: string | null): SprintSections {
  const sections: SprintSections = { objectives: "", blockers: "", notes: "" };
  let current: keyof SprintSections | null = null;
  const lines: Record<keyof SprintSections, string[]> = { objectives: [], blockers: [], notes: [] };
  for (const line of (text ?? "").split("\n")) {
    const heading = /^#{1,6}\s+(.+?)\s*$/.exec(line)?.[1];
    const section = heading ? SPRINT_SECTIONS.find(([, title]) => title.toLowerCase() === heading.toLowerCase()) : undefined;
    if (section) current = section[0];
    else if (current) lines[current].push(line);
  }
  for (const [name] of SPRINT_SECTIONS) sections[name] = lines[name].join("\n").trim();
  return sections;
}

/** The issue keys written in a text (GRO-1478), each once, in the order written. */
export function blockerKeys(text: string): string[] {
  return [...new Set(text.match(/\b[A-Z][A-Z0-9]{0,9}-\d+\b/g) ?? [])];
}

/** What to change so the issue is blocked by exactly `keys`: the keys to add, and the relation ids to remove. */
export function blockerChanges(issue: SprintIssue, keys: readonly string[]): { add: string[]; remove: string[] } {
  const current = issue.inverseRelations.nodes.filter((relation) => relation.type === "blocks");
  const have = new Set(current.map((relation) => relation.issue.identifier));
  return {
    add: keys.filter((key) => key !== issue.identifier && !have.has(key)),
    remove: current.filter((relation) => !keys.includes(relation.issue.identifier)).map((relation) => relation.id),
  };
}

/** The assignee's sprint issue for `week` among a track's issues, by assignee and title. */
export function sprintIssueFor(issues: readonly SprintIssue[], assigneeId: string, week: string): SprintIssue | null {
  return issues.find((issue) => issue.assignee?.id === assigneeId && issue.title.startsWith("Sprint: ") && issue.title.endsWith(weekSuffix(week))) ?? null;
}

/** A track's week as the viewer reads it: its team, running cycle, members and the sprint issues of this week and last. */
export type SprintTrack = {
  team: TeamSummary;
  week: string;
  cycleId: string | null;
  members: { id: string; name: string }[];
  issues: SprintIssue[];
};
/** The viewer's tracks (none when on no track), read for one key and week. */
export type SprintState = {
  status: "idle" | "loading" | "ready" | "error";
  viewer: { id: string; name: string } | null;
  week: string;
  tracks: SprintTrack[];
  error: string;
};
/** What a save did: the issue written, and blocker keys Linear did not find. */
export type SprintSaved = { issue: SprintIssue; missing: string[] };

export function createSprintStore(rt: LinearRuntime) {
  let state: SprintState = { status: "idle", viewer: null, week: "", tracks: [], error: "" };
  let loadedFor = "";
  let loading: Promise<void> | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const set = (next: SprintState) => {
    state = next;
    version += 1;
    for (const listener of [...listeners]) { try { listener(); } catch { /* one listener must not stop the rest */ } }
  };

  async function readTrack(key: string, team: TeamSummary, week: string): Promise<SprintTrack> {
    const filter = {
      team: { id: { eq: team.id } },
      title: { startsWith: "Sprint: " },
      or: [{ title: { endsWith: weekSuffix(week) } }, { title: { endsWith: weekSuffix(previousWeek(week)) } }],
    };
    const data = await linearQuery(rt.queryHost, key, SPRINT_QUERIES.sprintWeek, { teamId: team.id, filter });
    return {
      team,
      week,
      cycleId: data.team?.activeCycle?.id ?? null,
      members: (data.team?.members.nodes ?? []).filter((member) => member.active).map((member) => ({ id: member.id, name: member.name || member.displayName })),
      issues: data.issues?.nodes ?? [],
    };
  }

  /** Reads the viewer's tracks, once per key and week unless `force`. */
  function load(force = false): Promise<void> {
    const key = rt.auth.key;
    const week = sprintWeek(new Date());
    if (!key) {
      if (state.status !== "idle") set({ status: "idle", viewer: null, week: "", tracks: [], error: "" });
      loadedFor = "";
      return Promise.resolve();
    }
    const target = `${rt.auth.revision}:${week}`;
    // A forced read (after a save) must not settle for a read that started before the write.
    if (loading) return force ? loading.then(() => load(true)) : loading;
    if (!force && loadedFor === target && state.status !== "error") return Promise.resolve();
    loadedFor = target;
    if (state.week !== week || state.status === "idle") set({ ...state, status: "loading", week });
    loading = (async () => {
      try {
        const { viewer } = await linearQuery(rt.queryHost, key, SPRINT_QUERIES.sprintViewer);
        const teams = (viewer?.teamMemberships?.nodes ?? []).map((membership) => membership.team)
          .filter((team): team is TeamSummary => Boolean(team && SPRINT_TRACKS.includes(team.key)));
        const tracks = await Promise.all(teams.map((team) => readTrack(key, team, week)));
        if (rt.auth.key === key) set({ status: "ready", viewer: viewer ? { id: viewer.id, name: viewer.name || viewer.displayName } : null, week, tracks, error: "" });
      } catch (error) {
        if (rt.auth.key === key) set({ ...state, status: "error", week, error: errorText(error) });
      } finally {
        loading = null;
      }
    })();
    return loading;
  }

  /** Writes the viewer's sprint for this week on the track: updates this week's issue, or creates it. */
  async function save(team: TeamSummary, sections: SprintSections, now = new Date()): Promise<SprintSaved> {
    const key = rt.auth.key;
    const viewer = state.viewer;
    if (!viewer) throw new Error("Linear has not said who you are yet. Try again.");
    const week = sprintWeek(now);
    const track = await readTrack(key, team, week);
    const existing = sprintIssueFor(track.issues, viewer.id, week);
    const input = { title: sprintTitle(viewer.name, week), description: sprintDescription(sections), ...(track.cycleId ? { cycleId: track.cycleId } : {}) };
    const issue = existing
      ? (await linearQuery(rt.queryHost, key, SPRINT_QUERIES.updateSprint, { id: existing.id, input })).issueUpdate.issue
      : (await linearQuery(rt.queryHost, key, SPRINT_QUERIES.createSprint, { input: { ...input, teamId: team.id, assigneeId: viewer.id } })).issueCreate.issue;
    if (!issue) throw new Error("Linear did not save the sprint. Try again.");
    const { add, remove } = blockerChanges(issue, blockerKeys(sections.blockers));
    const missing: string[] = [];
    for (const blocker of add) {
      try {
        const found = (await linearQuery(rt.queryHost, key, SPRINT_QUERIES.sprintBlocker, { id: blocker })).issue;
        if (!found) { missing.push(blocker); continue; }
        await linearQuery(rt.queryHost, key, SPRINT_QUERIES.addBlocker, { input: { issueId: found.id, relatedIssueId: issue.id, type: "blocks" } });
      } catch {
        missing.push(blocker);
      }
    }
    for (const relation of remove) await linearQuery(rt.queryHost, key, SPRINT_QUERIES.removeBlocker, { id: relation });
    await load(true);
    return { issue, missing };
  }

  return {
    load,
    save,
    snapshot: () => state,
    version: () => version,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** Whether the viewer is on a track and has not set this week's sprint on one of them. */
    unset: () => state.status === "ready" && state.viewer !== null && state.tracks.some((track) => !sprintIssueFor(track.issues, state.viewer?.id ?? "", track.week)),
  };
}

export type SprintStore = ReturnType<typeof createSprintStore>;
