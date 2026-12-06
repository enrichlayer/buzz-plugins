// The work plan: an agent's task list for its coding thread, one signed message it edits in place (kind 40003), with
// each step's state as a Markdown checkbox line and its details (criterion, evidence, question, blocker, waits,
// results, issue) in a hidden footer that older readers ignore.
import { findCodingAnchor, inCodingThread, serializeCodingWrite, codingThreadScope } from "./coding-question";
import { HEX_64 } from "./constants";
import type { ToolArgs } from "./host";
import { singleArtifactTag, type ArtifactEvent } from "./questions-protocol";
import type { ToolClient, ToolContext } from "./standard/host";
import { hasFields, isObject, isOneOf, type JsonObject } from "./standard/json";

export type PlanStatus = "pending" | "in_progress" | "blocked" | "skipped" | "done";
export type PlanEvidenceKind = (typeof PLAN_EVIDENCE_KINDS)[number];
/** A message attachment or review a step points at. */
export type PlanEvidence = { messageId: string; kind: PlanEvidenceKind; url: string; label?: string };
export type PlanBlocker = { what: string; note?: string | undefined; issue?: string | undefined; since?: string | undefined };
export type PlanWait = { what: string; until?: string | undefined; note?: string | undefined; issue?: string | undefined; since?: string | undefined };
export type PlanResult = { title: string; url?: string | undefined; note?: string | undefined };
/** A step's details, as the footer keeps them. */
export type PlanDetails = {
  criterion?: string;
  questionEvent?: string;
  evidence?: PlanEvidence[];
  detail?: string;
  issue?: string;
  blocker?: PlanBlocker;
  waits?: PlanWait[];
  results?: PlanResult[];
};
/** One step: its text, its state and its details. */
export type PlanItem = PlanDetails & { text: string; status: PlanStatus };
/** A step as an agent gives it: its text and state checked, the rest read by planStepDetails. */
type PlanStepInput = JsonObject & { text: string; status: PlanStatus };

/** Whether a value names a step state. Object.hasOwn reads the value as a property key, as String does. */
function isPlanStatus(value: unknown): value is PlanStatus {
  return Object.hasOwn(PLAN_STATES, String(value));
}
/** `value?.length` for a value of unknown type. */
function lengthOf(value: unknown): unknown {
  return typeof value === "string" ? value.length : hasFields(value) ? value.length : undefined;
}
/** `{ ...value }` as a step reads it: an object's own fields; a primitive spreads none that a step reads. */
function fieldsOf(value: unknown): JsonObject {
  return isObject(value) ? value : {};
}
/** `waits.map(fn)` for the waits an agent gave: anything but an array has no map. */
function mapWaits<T>(waits: unknown, fn: (wait: unknown) => T): T[] {
  if (!Array.isArray(waits)) throw new TypeError("item.waits?.map is not a function");
  return waits.map(fn);
}

export const PLAN_TAG = "enrichlayer.work-plan.v1";
const PLAN_PREFIX = "**Work plan**\n\n";
const PLAN_SUFFIX = "\n\n<!-- " + PLAN_TAG + " -->";
// Step states follow the task dashboard's model (todo, doing, done, blocked, skipped) under this format's names.
// Blocked and skipped steps keep an open checkbox and a visible marker, so older readers still show them as steps.
export const PLAN_STATES = { pending: "- [ ] ", in_progress: "- [ ] **In progress** — ", blocked: "- [ ] **Blocked** — ",
  skipped: "- [ ] **Skipped** — ", done: "- [x] " };
const PLAN_MATCH_ORDER: PlanStatus[] = ["in_progress", "blocked", "skipped", "done", "pending"];
const PLAN_MARKERS = ["**In progress** — ", "**Blocked** — ", "**Skipped** — "];
export const PLAN_ISSUE = /^[A-Z][A-Z0-9]{0,9}-[1-9][0-9]{0,8}$/;
export const PLAN_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/;

function validPlanText(text: unknown): text is string {
  return typeof text === "string" && text.trim() === text && text.length >= 1 && text.length <= 240 &&
    !/[\u0000-\u001f\u007f\u2028\u2029]/u.test(text) && !text.includes("<!--") &&
    !PLAN_MARKERS.some((marker) => text.startsWith(marker));
}
function planOptionalText(value: unknown, message: string): string | undefined {
  if (value === undefined) return undefined;
  if (!validPlanText(value)) throw new Error(message);
  return value;
}
function planIssue(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !PLAN_ISSUE.test(value)) throw new Error("Name an issue by its key, such as ABC-123.");
  return value;
}
function planTime(value: unknown, message: string): string | undefined {
  if (value === undefined) return undefined;
  const time = typeof value === "string" && PLAN_TIME.test(value) ? Date.parse(value) : NaN;
  // A time that is not text parses as NaN above.
  if (!Number.isFinite(time) || typeof value !== "string") throw new Error(message);
  // Date.parse rolls impossible values (February 30, 24:00) into the next day; written and parsed wall times must agree.
  const zone = value.match(/(?:Z|([+-])(\d\d):(\d\d))$/);
  // PLAN_TIME above ends in a zone, so this matches.
  if (!zone) throw new Error(message);
  const offset = zone[1] ? (zone[1] === "-" ? -1 : 1) * (Number(zone[2]) * 60 + Number(zone[3])) : 0;
  if (new Date(time + offset * 60_000).toISOString().slice(0, 16) !== value.slice(0, 16)) throw new Error(message);
  return new Date(time).toISOString();
}
function planUrl(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  let url: URL | null;
  // new URL reads any value as text, as String does.
  try { url = new URL(String(value)); } catch { url = null; }
  if (typeof value !== "string" || value.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(value) ||
      url?.protocol !== "https:" || url.username || url.password) {
    throw new Error("A result link must be an https URL of up to 2,048 characters.");
  }
  return value;
}
/** The object without its undefined fields (own fields, in their order). */
function compact<T extends object>(object: T): T {
  const result = { ...object };
  for (const key in result) if (result[key] === undefined) delete result[key];
  return result;
}

const PLAN_DETAILS = "\n\n<!-- enrichlayer.work-plan.steps.v1 ";
export const PLAN_EVIDENCE_KINDS = ["image", "video", "audio", "file", "review"] as const;

function planStepDetails(item: unknown): PlanDetails {
  if (!isObject(item) || Array.isArray(item)) throw new Error("Step details must be an object.");
  const details: PlanDetails = {};
  if (item.criterion !== undefined) {
    if (!validPlanText(item.criterion)) throw new Error("Give a single-line completion criterion of up to 240 characters.");
    details.criterion = item.criterion;
  }
  if (item.questionEvent !== undefined) {
    if (typeof item.questionEvent !== "string" || !HEX_64.test(item.questionEvent)) throw new Error("Use the exact coding_ask_question question event ID.");
    details.questionEvent = item.questionEvent;
  }
  if (item.evidence !== undefined) {
    if (!Array.isArray(item.evidence) || item.evidence.length > 8) throw new Error("Give up to eight evidence references per step.");
    details.evidence = item.evidence.map((ref) => {
      if (!isObject(ref) || typeof ref.messageId !== "string" || !HEX_64.test(ref.messageId) || !isOneOf(PLAN_EVIDENCE_KINDS, ref.kind) ||
          typeof ref.url !== "string" || !ref.url.length || ref.url.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(ref.url) ||
          (ref.label !== undefined && !validPlanText(ref.label))) throw new Error("Evidence needs its exact message ID, kind and URL, with an optional short label.");
      return { messageId: ref.messageId, kind: ref.kind, url: ref.url, ...(ref.label ? { label: ref.label } : {}) };
    });
  }
  const detail = planOptionalText(item.detail, "Give a single-line step detail of up to 240 characters.");
  if (detail) details.detail = detail;
  const issue = planIssue(item.issue);
  if (issue) details.issue = issue;
  if (item.blocker !== undefined) {
    const blocker = item.blocker;
    if (!isObject(blocker) || Array.isArray(blocker) || !validPlanText(blocker.what)) {
      throw new Error("A blocker needs a single-line description of what blocks the step.");
    }
    details.blocker = compact({ what: blocker.what, note: planOptionalText(blocker.note, "Keep a blocker note to one line of up to 240 characters."),
      issue: planIssue(blocker.issue), since: planTime(blocker.since, "The blocker's start time is malformed.") });
  }
  if (item.waits !== undefined) {
    if (!Array.isArray(item.waits) || item.waits.length > 4) throw new Error("Give up to four waits per step.");
    details.waits = item.waits.map((wait) => {
      if (!isObject(wait) || Array.isArray(wait) || !validPlanText(wait.what)) {
        throw new Error("A wait needs a single-line description of what the step waits on.");
      }
      return compact({ what: wait.what, until: planTime(wait.until, "Give a wait's until as an ISO 8601 time with a time zone."),
        note: planOptionalText(wait.note, "Keep a wait note to one line of up to 240 characters."), issue: planIssue(wait.issue),
        since: planTime(wait.since, "The wait's start time is malformed.") });
    });
  }
  if (item.results !== undefined) {
    if (!Array.isArray(item.results) || item.results.length > 8) throw new Error("Give up to eight results per step.");
    details.results = item.results.map((result) => {
      if (!isObject(result) || Array.isArray(result) || !validPlanText(result.title)) {
        throw new Error("A result needs a single-line title.");
      }
      return compact({ title: result.title, url: planUrl(result.url),
        note: planOptionalText(result.note, "Keep a result note to one line of up to 240 characters.") });
    });
  }
  return details;
}

// A later format may loosen a newer field; drop fields this version cannot read rather than the whole plan.
function footerDetails(entry: unknown): PlanDetails {
  if (!isObject(entry) || Array.isArray(entry)) return planStepDetails(entry);
  const { criterion, questionEvent, evidence, ...newer } = entry;
  const details = planStepDetails({ criterion, questionEvent, evidence });
  for (const [key, value] of Object.entries(newer)) {
    if (!["detail", "issue", "blocker", "waits", "results"].includes(key)) continue;
    try { Object.assign(details, planStepDetails({ [key]: value })); } catch {}
  }
  return details;
}

export function parseCodingPlan(content: unknown): PlanItem[] | null {
  if (typeof content !== "string" || !content.startsWith(PLAN_PREFIX) || !content.endsWith(PLAN_SUFFIX)) return null;
  if (content.length > 64_000) return null;
  const body = content.slice(PLAN_PREFIX.length, -PLAN_SUFFIX.length);
  const at = body.indexOf(PLAN_DETAILS);
  const lines = (at < 0 ? body : body.slice(0, at)).split("\n");
  if (lines.length > 32) return null;
  const items: (PlanItem & { written: string })[] = [];
  for (const line of lines) {
    const status = PLAN_MATCH_ORDER.find(state => line.startsWith(PLAN_STATES[state]));
    if (!status) return null;
    // An older plugin reads "**Blocked** — " as part of the text, and keeps it when it moves the step on.
    // Its line state wins; the marker it carried is dropped so the plan stays readable.
    const written = line.slice(PLAN_STATES[status].length);
    let text = written;
    for (let marker = PLAN_MARKERS.find((marker) => text.startsWith(marker)); marker; marker = PLAN_MARKERS.find((marker) => text.startsWith(marker))) text = text.slice(marker.length);
    if (!validPlanText(text)) return null;
    items.push({ text, status, written });
  }
  if (at >= 0) {
    if (!body.endsWith(" -->")) return null;
    try {
      const details = JSON.parse(decodeURIComponent(body.slice(at + PLAN_DETAILS.length, -4)));
      if (!Array.isArray(details) || details.length !== items.length) return null;
      for (const [index, entry] of details.entries()) {
        // Manual text edits can retain the hidden footer. Never move its proof to a renamed or reordered step.
        const written = isObject(entry) ? entry.text : undefined;
        if (written === items[index].text || written === items[index].written) {
          Object.assign(items[index], footerDetails(entry));
        }
      }
    } catch { return null; }
  }
  return items.map(({ written, ...item }) => item);
}

// The tool stamps when a blocker or wait began and keeps that time while it stays on the same step, so agents never supply times.
export function codingPlanContent(items: unknown, { previous = [], now = new Date() }: { previous?: readonly PlanItem[]; now?: Date } = {}): string {
  if (!Array.isArray(items) || !items.length || items.length > 32 ||
      !items.every((item): item is PlanStepInput => isObject(item) && isPlanStatus(item.status) && validPlanText(item.text))) {
    throw new Error("Give one to 32 single-line tasks, each with text and a pending, in_progress, blocked, skipped or done status.");
  }
  const stamp = now.toISOString();
  const details = items.map((item) => {
    if (item.blocker !== undefined && item.status !== "blocked") throw new Error("Only a blocked step names a blocker.");
    if (lengthOf(item.waits) && (item.status === "done" || item.status === "skipped")) throw new Error("A finished or skipped step has nothing to wait on.");
    const entry = planStepDetails({ ...item, blocker: item.blocker && { ...fieldsOf(item.blocker), since: undefined },
      waits: item.waits == null ? undefined : mapWaits(item.waits, (wait) => ({ ...fieldsOf(wait), since: undefined })) });
    const before = previous.find((step) => step.text === item.text);
    if (entry.blocker) entry.blocker.since = (before?.status === "blocked" && before.blocker?.what === entry.blocker.what &&
      before.blocker.since) || stamp;
    for (const wait of entry.waits ?? []) wait.since = before?.waits?.find((old) => old.what === wait.what)?.since ?? stamp;
    if (entry.waits && !entry.waits.length) delete entry.waits;
    return entry;
  });
  const bound = details.map((entry, i) => Object.keys(entry).length ? { text: items[i].text, ...entry } : null);
  const extra = bound.some(Boolean)
    ? PLAN_DETAILS + encodeURIComponent(JSON.stringify(bound)).replaceAll("-", "%2D") + " -->" : "";
  const content = PLAN_PREFIX + items.map(item => PLAN_STATES[item.status] + item.text).join("\n") + extra + PLAN_SUFFIX;
  if (content.length > 64_000) throw new Error("This plan exceeds 64,000 characters. Shorten its step details or evidence list.");
  return content;
}

function isPlanEdit(event: ArtifactEvent | undefined, anchor: ArtifactEvent): event is ArtifactEvent {
  return event?.kind === 40003 && HEX_64.test(event.id) && event.pubkey === anchor.pubkey &&
    Number.isSafeInteger(event.created_at) && singleArtifactTag(event, "h") === singleArtifactTag(anchor, "h") &&
    event.tags.some(([name, target]) => name === "e" && target === anchor.id);
}

// The active desktop community can differ from the agent's running membership.
export async function codingPlan(client: ToolClient, context: ToolContext, args: ToolArgs, locks: Map<string, Promise<unknown>>): Promise<string> {
  const receipt = (values: unknown) => JSON.stringify(values);
  // Validate before any read; the content is built again once the current plan's times are known.
  if (args.items !== undefined) codingPlanContent(args.items);
  const build = (previous: readonly PlanItem[]) => args.items === undefined ? null : codingPlanContent(args.items, { previous });
  const scope = await codingThreadScope(client, context, PLAN_TAG);
  const { channel, root, key } = scope;
  return serializeCodingWrite(locks, scope.lock, async () => {
    const original = await findCodingAnchor(client, scope);
    client.signal?.throwIfAborted();
    if (!original) {
      if (args.ifRevision) throw new Error("The expected plan is missing from this session.");
      const content = build([]);
      if (!content) return receipt({ planEvent: null, revision: null, items: [] });
      const anchor = await client.publish({ kind: 9, content,
        tags: [["h", channel], ["e", root, "", "reply"], ["t", PLAN_TAG], ["d", key]] });
      if (!inCodingThread(anchor, channel, root) || anchor.pubkey !== client.pubkey || anchor.content !== content) {
        throw new Error("The task-list publication receipt did not match this agent and thread.");
      }
      return receipt({ planEvent: anchor.id, revision: anchor.id });
    }
    if (!original.tags.some(([name, tag]) => name === "t" && tag === PLAN_TAG) || !parseCodingPlan(original.content)) {
      throw new Error("The signed work-plan anchor is malformed.");
    }
    if (!client.effectiveEdit) throw new Error("This host cannot read the current revision of the task list.");
    const current = await client.effectiveEdit(original.id, channel);
    if (!(current?.id === original.id && current.kind === 9 && current.pubkey === original.pubkey) && !isPlanEdit(current, original)) {
      throw new Error("The latest plan was changed outside this agent's signed revision chain.");
    }
    const items = parseCodingPlan(current.content);
    if (!items) throw new Error("The latest plan was edited outside the task-list tool.");
    const content = build(items);
    if (!content || current.content === content) return receipt({ planEvent: original.id, revision: current.id, items });
    if (args.ifRevision && args.ifRevision !== current.id) throw new Error("The plan changed. Read its latest revision before updating it.");
    // Match stock send/edit ordering and preserve the current attachment set.
    const delay = (current.created_at + 1) * 1000 - Date.now();
    if (delay > 5000) throw new Error("Retry the plan update when the clock catches up to its previous revision.");
    if (delay > 0) await new Promise<void>(resolve => setTimeout(resolve, delay));
    client.signal?.throwIfAborted();
    const edit = await client.publish({ kind: 40003, content, tags: [["h", channel], ["e", original.id],
      ...current.tags.filter(([name]) => name === "imeta")] });
    if (!isPlanEdit(edit, original) || edit.content !== content || edit.created_at <= current.created_at) {
      throw new Error("The edit receipt did not confirm the requested plan revision.");
    }
    return receipt({ planEvent: original.id, revision: edit.id });
  });
}
