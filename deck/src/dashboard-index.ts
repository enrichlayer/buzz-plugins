// The task dashboard index: the task-dashboard helper's thread-less reads, and the order, statuses and counts the
// hosted Workbench index gave them (its src/dashboard/model.ts and IndexView.tsx).
import type { Host } from "@buzz/author";
import { runDeckProcess } from "./controller";
import { fieldOf, list } from "./standard/json";
import { parseTime, relativeTime } from "./time";
import type { DashboardModel } from "./types";

/** Where a dashboard is kept: this machine, or the team's hosted bridge. */
export type DashboardSource = "local" | "hosted";
/** The Buzz thread a dashboard is connected to. */
export type DashboardThread = { origin: string; channelId: string; threadId: string };
/** One dashboard in the helper's overview. Statuses depend on the time they are read, so it carries their inputs. */
export type DashboardRow = {
  id: string;
  source: DashboardSource;
  slug: string;
  title: string;
  issue?: string;
  overall?: string;
  startedAt?: string;
  updatedAt?: string;
  finishedAt?: string | null;
  stepsDone: number;
  stepsTotal: number;
  stepsBlocked: number;
  /** When each running step started. */
  doingSince?: string[];
  currentStep?: string;
  openQuestions: number;
  /** Answers sent and not yet picked up by the dashboard's agent. */
  pendingAnswers: number;
  openBlockers: number;
  /** Each open wait's time limit, null for one without. */
  waitsUntil?: (string | null)[];
  harness?: string;
  sessionId?: string;
  runtime?: { kind?: string; name?: string };
  thread?: DashboardThread;
};
/** The helper's overview of one source, with how many dashboards there it could not read. */
export type DashboardOverview = { rows: DashboardRow[]; unreadable: number };
/** The helper's reply for one dashboard, with the thread it is connected to. */
export type OpenDashboard = DashboardModel & { thread?: DashboardThread };
export type DashboardStatus = "on-track" | "at-risk" | "blocked" | "done";
export type DashboardSummary = { overall: DashboardStatus; stuck: number };
export type DashboardFilter = "all" | "questions" | "stuck";

const SLOW_STEP_MS = 30 * 60_000;
const STALE_MS = 15 * 60_000;
/** The hosted read signs in and loads each published dashboard, so it gets the longest limit Deck gives a helper. */
const READ_TIMEOUT_MS = 90_000;
const STATUSES: readonly string[] = ["on-track", "at-risk", "blocked", "done"] satisfies DashboardStatus[];

/** Managed Tools on this machine has no thread-less dashboard reads yet. */
export class OutdatedHelper extends Error {}

/** One request to the task-dashboard helper without a thread. */
export async function dashboardHelper(host: Host, input: Readonly<Record<string, unknown>>, signal: AbortSignal): Promise<unknown> {
  try {
    const output = await runDeckProcess(host, [], { processId: "task-dashboard", input: JSON.stringify(input) + "\n", signal, timeoutMs: READ_TIMEOUT_MS, maxOutputLength: 2_097_152 });
    return JSON.parse(output);
  } catch (error) {
    const message = String(fieldOf(error, "message") ?? "");
    // An older helper asks every operation for a thread first; its launcher says when it has no helper at all.
    if (/from a verified Buzz thread|Unknown Workbench action|^Update managed Tools/.test(message)) throw new OutdatedHelper(message);
    throw new Error(message.replace(/^dashboard: /, "") || "The dashboard helper gave no reason.");
  }
}

export async function readOverview(host: Host, source: DashboardSource, signal: AbortSignal): Promise<DashboardOverview> {
  // The helper's { source, rows, unreadable }: its rows are used only when they are a list.
  const reply = await dashboardHelper(host, { op: "overview", source }, signal) as Partial<DashboardOverview> | null;
  if (!Array.isArray(reply?.rows)) throw new Error("The dashboard helper's reply has no dashboards list.");
  return { rows: reply.rows, unreadable: reply.unreadable ?? 0 };
}

/** Reads one dashboard, or sends answers to its agent (op answer) and reads it back. */
export async function openDashboard(host: Host, row: DashboardRow, body: Readonly<Record<string, unknown>>, signal: AbortSignal): Promise<OpenDashboard> {
  const { source, slug, id } = row;
  const reply = await dashboardHelper(host, { ...body, source, slug, id }, signal) as OpenDashboard | null;
  if (reply?.error) throw new Error(reply.error);
  if (reply?.id !== id || !reply.state) throw new Error("The dashboard helper answered for another dashboard.");
  return reply;
}

/** A dashboard's status and how many things hold it up: open blockers, steps running over 30 minutes, overdue waits. */
export function summarizeDashboard(row: DashboardRow, now: number): DashboardSummary {
  const slow = list(row.doingSince).filter(at => now - parseTime(at) > SLOW_STEP_MS).length;
  const overdue = list(row.waitsUntil).filter(until => until !== null && parseTime(until) < now).length;
  const stale = now - parseTime(row.updatedAt) > STALE_MS;
  const derived = row.finishedAt ? "done" : row.openBlockers > 0 || row.stepsBlocked > 0 ? "blocked" : slow || overdue || stale ? "at-risk" : "on-track";
  // Any status the agent set by hand, other than "auto", wins.
  const overall = STATUSES.includes(row.overall ?? "") ? row.overall as DashboardStatus : derived;
  return { overall, stuck: row.openBlockers + slow + overdue };
}

/** Running dashboards first, then finished ones, each newest first. */
export function sortDashboards(rows: readonly DashboardRow[]): DashboardRow[] {
  return [...rows].sort((a, b) => Number(Boolean(a.finishedAt)) - Number(Boolean(b.finishedAt)) || (parseTime(b.updatedAt) || 0) - (parseTime(a.updatedAt) || 0));
}

/** Whether a dashboard matches every word of the search, in its title, issue, step, name or session. */
export function matchesDashboard(row: DashboardRow, query: string): boolean {
  const text = [row.title, row.issue, row.slug, row.currentStep, row.harness, row.sessionId, row.runtime?.name].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every(word => text.includes(word));
}

/** "<1m", "5m", "2h 3m" or "1d 4h". */
export function taskDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (!Number.isFinite(minutes)) return "unknown time";
  if (minutes < 1) return "<1m";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/** A row's facts under its title: issue, progress, current step, and when it changed or how long it took. */
export function dashboardFacts(row: DashboardRow, now: number): string {
  return [row.issue, `${row.stepsDone}/${row.stepsTotal} steps`, !row.finishedAt && row.currentStep && `on: ${row.currentStep}`,
    row.finishedAt ? `took ${taskDuration(parseTime(row.finishedAt) - parseTime(row.startedAt))}` : `updated ${relativeTime(row.updatedAt, now)}`,
    row.source === "hosted" && (row.runtime?.name ? `hosted from ${row.runtime.name}` : "hosted"),
    row.thread && "in a thread"].filter(Boolean).join(" · ");
}
