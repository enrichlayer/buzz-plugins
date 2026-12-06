// Reading the publisher's incident messages: one message, and the queue of incident threads.
import { isOneOfStrictly } from "./standard/json";
import type { ChannelMessage, Incident, QueueEvent, QueueItem, Severity, Status } from "./types";

export const hex = /^[a-f0-9]{64}$/;
export const statuses: readonly Status[] = ["Needs an owner", "In progress", "Recovered"];
export const limit = 200;
const severities: readonly Severity[] = ["critical", "warning", "unknown"];

const isSeverity = (value: string): value is Severity => isOneOfStrictly(severities, value);
const isStatus = (value: string): value is Status => isOneOfStrictly(statuses, value);

export const priority = (severity: Severity) =>
  severity === "critical" ? "P1 · Critical" : severity === "warning" ? "P2 · Warning" : "Unclassified";

export function parse(content: unknown): Incident | undefined {
  if (typeof content !== "string" || content.length > 8192) return;
  const lines = content.split("\n");
  const head = /^Grafana · (critical|warning|unknown) · (Needs an owner|In progress|Recovered)$/.exec(lines[0]);
  const count = /^(\d+) of (\d+) firing$/.exec(lines[2]);
  const tail = /^Incident ([a-f0-9]{16}) · update (\d+)$/.exec(lines[lines.length - 1]);
  if (
    !head ||
    !count ||
    !tail ||
    // Always true after the pattern above; they narrow the captures to their types.
    !isSeverity(head[1]) ||
    !isStatus(head[2]) ||
    lines.length !== 6 ||
    !lines[1] ||
    !Number.isSafeInteger(+tail[2]) ||
    !Number.isSafeInteger(+count[2]) ||
    +count[2] < 1 ||
    +count[1] > +count[2] ||
    (+count[1] === 0) !== (head[2] === "Recovered")
  )
    return;
  return {
    severity: head[1],
    status: head[2],
    title: lines[1],
    count: lines[2],
    detail: lines[3],
    id: tail[1],
    version: +tail[2],
  };
}

export function queue(
  events: readonly QueueEvent[],
  { channel, publisher }: Readonly<{ channel: string; publisher: string }>,
): QueueItem[] {
  const items = new Map<string, QueueItem>(),
    deleted = new Set<string>();
  for (const e of events) {
    if (e.pubkey !== publisher || !e.tags?.some((t) => t[0] === "h" && t[1] === channel)) continue;
    const refs = e.tags.filter((t) => t[0] === "e");
    if (e.kind === 5) {
      refs.forEach((t) => deleted.add(t[1]));
      continue;
    }
    if (![9, 40003].includes(e.kind)) continue;
    const item = parse(e.content);
    const root = refs.find((t) => t[3] === "root")?.[1] ?? refs[0]?.[1] ?? (e.kind === 9 ? e.id : null);
    if (!item || root === null || !hex.test(root)) continue;
    const prev = items.get(root);
    if (!prev || prev.version < item.version) items.set(root, { ...item, root, at: e.created_at });
  }
  return [...items.values()].filter((x) => !deleted.has(x.root)).sort((a, b) => a.at - b.at);
}

/** The incident a top-level message from a well-formed author carries, if any. */
export function incident(message: ChannelMessage): Incident | undefined {
  if (message && !message.threadRootId && hex.test(message.id) && hex.test(message.authorId)) {
    return parse(message.sourceContent ?? message.content);
  }
}
