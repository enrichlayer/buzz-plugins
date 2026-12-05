// An issue's journey through its team's workflow, its handoffs and its recent changes, from its history.
import type { HistoryEntry, HistoryState, IssueDetailData } from "./types";

/** What issueJourney reads of an issue: its state, its team's states, its history and when it was created. */
export type JourneyIssue = Pick<IssueDetailData, "state" | "teamStates" | "history" | "createdAt">;

/** One stage of the journey: done, current, stopped (canceled) or ahead, with the time recorded in it. */
export interface JourneyStage {
  id: string;
  label: string;
  type: string;
  status: "ahead" | "done" | "stopped" | "current";
  current: boolean;
  spent: number | null | undefined;
}

export interface Handoff {
  id: string;
  from: string;
  to: string;
  by: string | null;
  at: string;
}

export interface IssueEvent {
  id: string;
  at: string;
  text: string;
}

// Journey, handoffs and recent changes. The relay mirrors the shared HandoffRelay: done stages filled, the current stage
// ringed, stages not yet reached hollow.
const JOURNEY_TYPES = ["triage", "backlog", "unstarted", "started", "completed", "canceled"];

function historyEntries(issue: Pick<IssueDetailData, "history"> | null | undefined): HistoryEntry[] {
  return [...(issue?.history?.nodes ?? [])]
    .filter((entry) => entry && Number.isFinite(Date.parse(entry.createdAt)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export function formatSpan(milliseconds: number): string {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

/**
 * The team's workflow as ordered stages, each done, current, stopped or ahead,
 * with the time history records in each. Triage and canceled stages appear only
 * when the issue is in them; one completed stage ends the relay.
 */
export const HISTORY_LIMIT = 50;

export function issueJourney(issue: JourneyIssue, now = Date.now()): JourneyStage[] {
  const current = issue?.state;
  const states = [...(issue?.teamStates?.states?.nodes ?? [])]
    .filter((state) => JOURNEY_TYPES.includes(state.type))
    .filter((state) => !["triage", "canceled"].includes(state.type) || state.id === current?.id)
    .sort((a, b) => JOURNEY_TYPES.indexOf(a.type) - JOURNEY_TYPES.indexOf(b.type) || (a.position ?? 0) - (b.position ?? 0));
  const canceled = current?.type === "canceled";
  const completed = states.filter((state) => state.type === "completed");
  // A canceled issue never completed, so its relay ends at the canceled stage.
  const keepCompleted = canceled ? null : completed.find((state) => state.id === current?.id) ?? completed[0];
  const stages = states.filter((state) => state.type !== "completed" || state === keepCompleted);
  if (current?.id && !stages.some((state) => state.id === current.id)) stages.push(current);
  const spent = new Map<string, number>();
  const add = (id: string, from: number, to: number) => { if (id && Number.isFinite(from) && Number.isFinite(to)) spent.set(id, (spent.get(id) ?? 0) + Math.max(0, to - from)); };
  const all = historyEntries(issue);
  const truncated = all.length >= HISTORY_LIMIT;
  const entries = all.filter((entry): entry is HistoryEntry & { toState: HistoryState } => Boolean(entry.toState?.id));
  // With the full history, the first state counts from the issue's creation.
  if (!truncated && entries[0]?.fromState?.id) add(entries[0].fromState.id, Date.parse(issue.createdAt), Date.parse(entries[0].createdAt));
  entries.forEach((entry, index) => {
    const next = entries[index + 1];
    // The open interval runs to now only when it is the move into the current state;
    // a truncated page could otherwise stretch an old state up to the present.
    const end = next ? Date.parse(next.createdAt) : entry.toState.id === current?.id ? now : NaN;
    add(entry.toState.id, Date.parse(entry.createdAt), end);
  });
  const visited = new Set(all.flatMap((entry) => [entry.fromState?.id, entry.toState?.id]).filter(Boolean));
  const currentIndex = stages.findIndex((state) => state.id === current?.id);
  return stages.map((state, index) => {
    let status: JourneyStage["status"] = "ahead";
    // Stages before a cancellation count as done only if the issue actually passed through them.
    if (index < currentIndex) status = canceled && !visited.has(state.id) ? "ahead" : "done";
    else if (index === currentIndex) status = canceled ? "stopped" : state.type === "completed" ? "done" : "current";
    return { id: state.id, label: state.name, type: state.type, status, current: index === currentIndex,
      spent: spent.has(state.id) ? spent.get(state.id) : null };
  });
}

/** Assignee changes, oldest first: who held the issue, who took it over, who made the change, and when. */
export function issueHandoffs(issue: Pick<IssueDetailData, "history"> | null | undefined): Handoff[] {
  return historyEntries(issue)
    .filter((entry) => entry.fromAssignee || entry.toAssignee)
    .map((entry) => ({
      id: entry.id,
      from: entry.fromAssignee?.displayName ?? "Unassigned",
      to: entry.toAssignee?.displayName ?? "Unassigned",
      by: entry.actor?.displayName ?? null,
      at: entry.createdAt,
    }));
}

/** State and assignee changes as sentences, newest first. */
export function issueEvents(issue: Pick<IssueDetailData, "history"> | null | undefined): IssueEvent[] {
  const events: IssueEvent[] = [];
  for (const entry of historyEntries(issue)) {
    const who = entry.actor?.displayName ?? "An integration";
    if (entry.toState?.name && entry.fromState?.id !== entry.toState.id) {
      events.push({ id: `${entry.id}:state`, at: entry.createdAt, text: entry.fromState?.name
        ? `${who} moved it from ${entry.fromState.name} to ${entry.toState.name}`
        : `${who} set it to ${entry.toState.name}` });
    }
    if (entry.fromAssignee || entry.toAssignee) {
      // Without toAssignee, fromAssignee is the one set (the test above): ?. only tells TypeScript so.
      events.push({ id: `${entry.id}:assignee`, at: entry.createdAt, text: entry.toAssignee
        ? `${who} assigned it to ${entry.toAssignee.displayName}`
        : `${who} unassigned ${entry.fromAssignee?.displayName}` });
    }
  }
  return events.reverse();
}
