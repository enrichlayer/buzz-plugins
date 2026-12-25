// The owner queue as the Decision inbox reads it: the task-dashboard helper's owner-queue-list and owner-queue-act
// operations (Tools, el-bot owner-queue), and what the view derives from their rows. The helper ranks the rows; the
// view keeps that order.
import type { Host } from "@buzz/author";
import { dashboardHelper } from "./dashboard-index";
import { isPlainObject, list } from "./standard/json";
import { parseTime } from "./time";

export type QueueState = "needs-you" | "provisional" | "answered" | "withdrawn" | "closed";
export type QueueKind = "question" | "open-item" | "waiting-tab" | "held-change" | "hand-action";
export type QueueOption = { letter: string; label: string; detail?: string | null };
/** One row of the queue: a question or a loose end, with who closes it and when it counts as closed. */
export type QueueRow = {
  itemKey: string;
  kind: QueueKind;
  state: QueueState;
  title: string;
  context?: string | null;
  options: QueueOption[];
  /** The letter of the recommended option. */
  recommended?: string | null;
  /** What an answer lets move again: issues, tabs or changes. */
  unblocks: string[];
  issue?: string | null;
  project?: string | null;
  /** Rows with the same key are the same kind of loose end and can be closed together. */
  groupKey?: string | null;
  sourceTab?: string | null;
  owner: string;
  closeCondition: string;
  askedAt: string;
  updatedAt: string;
  answer?: string | null;
  answeredAt?: string | null;
  deliveredAt?: string | null;
  deliveryDetail?: string | null;
};
export type QueueEvent = { itemKey: string; event: string; actor: string; at: string; title: string };
export type QueueSnapshot = {
  rows: QueueRow[];
  counts: Partial<Record<QueueState, number>>;
  since: { seenAt: string | null; events: QueueEvent[] };
};
export type QueueAction = "accept" | "answer" | "delegate" | "drop" | "close" | "seen";
export type QueueActRequest = { action: QueueAction; keys: readonly string[]; option?: string; text?: string; to?: string; reason?: string };
export type QueueActResult = {
  itemKey: string;
  outcome: "changed" | "unchanged" | "refused";
  state: QueueState;
  reason?: string | null;
  delivery: "delivered" | "refused" | "none";
  deliveryDetail?: string | null;
};

/** The queue exists and this machine could not read it: the helper's own reason, shown as it is. */
export class QueueUnreadable extends Error {}

export const KIND_LABEL: Readonly<Record<QueueKind, string>> = {
  question: "Question", "open-item": "Loose end", "waiting-tab": "Waiting tab", "held-change": "Held change", "hand-action": "By hand",
};
export const STATE_LABEL: Readonly<Record<QueueState, string>> = {
  "needs-you": "Needs you", provisional: "Going with the recommendation", answered: "Answered", withdrawn: "Withdrawn", closed: "Closed",
};

/** A reply the helper refused: its reason, or that it gave none. */
function refusal(reply: unknown, fallback: string): string {
  return isPlainObject(reply) && typeof reply.reason === "string" && reply.reason ? reply.reason : fallback;
}

export async function readQueue(host: Host, viewer: string, signal: AbortSignal): Promise<QueueSnapshot> {
  // The helper's { ok, rows, counts, since }: used only when rows is a list.
  const reply = await dashboardHelper(host, { op: "owner-queue-list", viewer }, signal) as (Partial<QueueSnapshot> & { ok?: boolean }) | null;
  if (reply?.ok !== true) throw new QueueUnreadable(refusal(reply, "The queue helper gave no reason."));
  if (!Array.isArray(reply.rows)) throw new Error("The queue helper's reply has no rows.");
  return { rows: reply.rows, counts: reply.counts ?? {}, since: { seenAt: reply.since?.seenAt ?? null, events: [...list(reply.since?.events)] } };
}

export async function actOnQueue(host: Host, viewer: string, request: QueueActRequest, signal: AbortSignal): Promise<QueueActResult[]> {
  const reply = await dashboardHelper(host, { op: "owner-queue-act", viewer, ...request }, signal) as { ok?: boolean; results?: QueueActResult[] } | null;
  if (reply?.ok !== true) throw new Error(refusal(reply, "The queue helper refused that without a reason."));
  return [...list(reply.results)];
}

/** Whether a row still waits on a person: unanswered, or running on its recommendation until someone confirms. */
export const isOpen = (row: QueueRow): boolean => row.state === "needs-you" || row.state === "provisional";

/** The recommended option of a row, when it names one of its options. */
export function recommendedOption(row: QueueRow): QueueOption | undefined {
  return row.recommended ? list(row.options).find(option => option.letter === row.recommended) : undefined;
}

/** How long a row has waited: "3h", "2d". */
export function waited(row: QueueRow, now: number): string {
  const minutes = Math.floor((now - parseTime(row.askedAt)) / 60_000);
  if (!Number.isFinite(minutes)) return "unknown time";
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
}

/** A row's facts under its title: what it holds up, how long it has waited, who has it, and where it came from. */
export function queueFacts(row: QueueRow, now: number): string {
  const unblocks = list(row.unblocks);
  return [unblocks.length > 0 && `unblocks ${unblocks.length === 1 ? unblocks[0] : `${unblocks.length} things`}`, `waiting ${waited(row, now)}`,
    row.issue, row.owner && `with ${row.owner}`, row.sourceTab && `from tab ${row.sourceTab}`].filter(Boolean).join(" · ");
}

/** The open rows that are the same kind of loose end as this one, itself included; a row without a group is alone. */
export function similarRows(row: QueueRow, rows: readonly QueueRow[]): QueueRow[] {
  return row.groupKey ? rows.filter(other => isOpen(other) && other.groupKey === row.groupKey) : [row];
}

/** Whether a row matches every word of the search, in its title, issue, project, owner, tab or context. */
export function matchesQueueRow(row: QueueRow, query: string): boolean {
  const text = [row.title, row.issue, row.project, row.owner, row.sourceTab, row.context, ...list(row.unblocks)].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every(word => text.includes(word));
}

/** What an event did, as a sentence fragment after the row's title. */
export function eventText(event: QueueEvent): string {
  const known: Readonly<Record<string, string>> = {
    added: "was added", answered: "was answered", provisional: "went ahead on its recommendation", delegated: "was handed over", dropped: "was dropped",
    closed: "was closed", reopened: "was reopened", withdrawn: "was withdrawn", delivered: "reached its tab", "delivery-refused": "could not reach its tab",
  };
  return `${known[event.event] ?? event.event}${event.actor ? ` by ${event.actor}` : ""}`;
}
