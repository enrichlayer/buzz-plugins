// The board: its lanes from the teams' workflow states, the team switch, hidden lanes kept on this device, and where
// a dropped card goes.
import type { JsonObject } from "./standard/json";
import type { TeamSummary, WorkflowState } from "./types";
import { isObject } from "./standard/json";
import type { KeyValueStorage } from "./standard/storage";
import { readStoredJson, writeStored } from "./standard/storage";

/** One lane: a workflow state name across teams, with the lowest position any team gives it. */
export interface BoardColumn {
  name: string;
  type: string;
  position: number;
}

/** The chosen scope (null: My issues) and each scope's hidden lane names (boardScopeKey). */
export interface BoardPrefs {
  team: TeamSummary | null;
  hidden: Record<string, string[]>;
}

/** A card as boardPlacement ranks it. */
export interface Placeable {
  id: string;
  sortOrder: number;
}

/** Where a dropped card goes: between `previous` and `next`, at `sortOrder`. */
export interface Placement {
  previous: string | undefined;
  next: string | undefined;
  sortOrder: number;
}

/** Combine matching workflow names while retaining each team's own state IDs. */
export function boardColumns(teams: readonly { states?: { nodes?: readonly WorkflowState[] } }[]): BoardColumn[] {
  const typeOrder: Record<string, number> = { triage: 0, backlog: 1, unstarted: 2, started: 3, completed: 4, canceled: 5 };
  const columns = new Map<string, BoardColumn>();
  for (const team of teams) {
    for (const state of team.states?.nodes ?? []) {
      const current = columns.get(state.name);
      const candidate = { name: state.name, type: state.type, position: state.position };
      if (!current || candidate.position < current.position) columns.set(state.name, candidate);
    }
  }
  return [...columns.values()].sort(
    (a, b) =>
      (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99) ||
      a.position - b.position ||
      a.name.localeCompare(b.name),
  );
}

/** A team as the board switch names it: "Growth · GRO", the key being its issue IDs' prefix. */
export const teamLabel = (team: { name: string; key?: string }): string => (team.key ? `${team.name} · ${team.key}` : team.name);

/** The board switch's teams: the viewer's own teams first, then the rest, each by name. */
export function teamChoices<T extends { id: string; name: string }>(teams: readonly T[], memberIds: readonly string[] | null | undefined): { yours: T[]; others: T[] } {
  const byName = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const members = new Set(memberIds ?? []);
  return { yours: byName.filter((team) => members.has(team.id)), others: byName.filter((team) => !members.has(team.id)) };
}

/** Hidden lanes and the chosen scope, kept on this device for the person using it. */
export const BOARD_PREFS_STORAGE = "enrichlayer.linear.board-prefs.v1";
/** The key a scope's hidden lanes are stored under: "mine" or "team:<id>". */
export const boardScopeKey = (team: { id: string } | null | undefined): string => (team ? `team:${team.id}` : "mine");

export function readBoardPrefs(storage: KeyValueStorage | null | undefined): BoardPrefs {
  // `?? null`: no storage reads nothing (the standard's helpers take undefined as "this window's"). Defaults below.
  const value = readStoredJson(BOARD_PREFS_STORAGE, storage ?? null);
  // Stored JSON that is not an object has no team and no hidden lanes, as before (its fields read as undefined).
  const stored: JsonObject = isObject(value) ? value : {};
  const team = isObject(stored.team) && typeof stored.team.id === "string"
    ? { id: stored.team.id, name: String(stored.team.name ?? ""), key: String(stored.team.key ?? "") } : null;
  const hidden: Record<string, string[]> = {};
  for (const [scope, names] of Object.entries(stored.hidden ?? {})) {
    if (Array.isArray(names)) hidden[scope] = names.filter((name): name is string => typeof name === "string");
  }
  return { team, hidden };
}

export function writeBoardPrefs(storage: KeyValueStorage | null | undefined, prefs: BoardPrefs): void {
  writeStored(BOARD_PREFS_STORAGE, JSON.stringify(prefs), storage ?? null); // without storage the choice holds for this visit
}

/** Lane names hidden in a scope after hiding (hide true) or showing one lane, in the order they were hidden. */
export function withLaneHidden(prefs: BoardPrefs, team: { id: string } | null | undefined, name: string, hide: boolean): BoardPrefs {
  const scope = boardScopeKey(team);
  const current = prefs.hidden[scope] ?? [];
  const names = hide ? (current.includes(name) ? current : [...current, name]) : current.filter((item) => item !== name);
  const hidden = { ...prefs.hidden };
  if (names.length) hidden[scope] = names;
  else delete hidden[scope];
  return { ...prefs, hidden };
}

// Linear accepts a fractional manual rank and may rebalance neighboring ranks.
export function boardPlacement(cards: readonly Placeable[], issue: Placeable, index: number, sameColumn: boolean): Placement | null {
  const rest = cards.filter((card) => card.id !== issue.id);
  if (sameColumn && cards.findIndex((card) => card.id === issue.id) === index) return null;
  const previous = rest[index - 1];
  const next = rest[index];
  const sortOrder = previous && next ? previous.sortOrder / 2 + next.sortOrder / 2
    : previous ? previous.sortOrder + 1024 : next ? next.sortOrder - 1024 : issue.sortOrder;
  if (!Number.isFinite(sortOrder) || (previous && sortOrder <= previous.sortOrder) ||
      (next && sortOrder >= next.sortOrder)) {
    throw new Error("Linear has no available position between these cards. Refresh the board or choose another position.");
  }
  return { previous: previous?.id, next: next?.id, sortOrder };
}
