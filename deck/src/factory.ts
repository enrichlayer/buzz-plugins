// Factory notices: the completion, weekly calibration and source-silence messages the Factory posts, drawn natively
// when they come from its trusted channels and signer (none in this build), and the workspace timeline beside them.
import type { RelayScope } from "./host";

/** A message as parseFactoryNotice reads it: where it was posted, who signed it, its body. */
export type FactoryMessage = Readonly<{ channelId?: string; signerId?: string | undefined; authorId?: string; sourceContent?: string; content?: unknown }>;
/** A Factory notice drawn natively: a finished repair, a weekly calibration verdict, or a source-silence audit. */
export type FactoryNotice =
  | Readonly<{ kind: "complete"; issue: string; reason: string }>
  | Readonly<{ kind: "weekly"; groups: Map<string, string[]>; replay: number | null; replayStatus: string | undefined; issue: string }>
  | Readonly<{ kind: "audit"; decision: string; at: string; issue?: undefined }>;
/** One entry of the Factory workspace timeline (factory-workspace-timeline), as factoryTimeline checks it. */
export type FactoryTimelineEntry = Readonly<{
  kind: "event" | "decision";
  id: string;
  at: string;
  summary: string;
  mailboxIds?: readonly string[];
  thresholdMinutes?: number;
  lastReceiptAt?: string | null;
}>;
/** The timeline process's output: the entity it is about and its entries. */
type FactoryTimelineOutput = Readonly<{ entity?: string; entries?: FactoryTimelineEntry[] }>;

// The two Factory destinations and signer from the worker's deployment defaults.
// A matching display name or message body alone must never offer a workstation read.
export const FACTORY_ORIGIN: string | null = null;
const FACTORY_SIGNER: string | null = null;
const FACTORY_OPERATORS: string | null = null;
const FACTORY_CHANNELS = new Set<string>(); // Public builds trust no Factory channels.
export const FACTORY_WORKSPACE = "resync:factory-workspace";
export const FACTORY_ISSUE_URL = "https://linear.app/verticalint/issue/";
const DECISION_ID = /^[1-9]\d{0,18}$/;

export function inFactoryCommunity<Connection extends RelayScope>(connection: Connection | null | undefined): connection is Connection {
  return connection?.status === "ready" && Boolean(connection.session?.viewer) &&
    connection.scope === FACTORY_ORIGIN + ":" + connection.session.viewer;
}

export function parseFactoryNotice(message: FactoryMessage): FactoryNotice | null {
  const channelId = message?.channelId;
  if (channelId === undefined || !FACTORY_CHANNELS.has(channelId) || (message.signerId ?? message.authorId) !== FACTORY_SIGNER) return null;
  const raw = message.sourceContent ?? message.content;
  if (typeof raw !== "string" || raw.length > 24000) return null;
  const lines = raw.trim().split(/\r?\n/);
  const first = lines[0];
  const completion = /^\*\*Complete\*\* — bot repair work finished for \[([A-Z][A-Z0-9]*-[1-9]\d*)\]\(https:\/\/linear\.app\/verticalint\/issue\/\1\)$/.exec(first);
  if (completion) {
    if (lines.at(-1) === "[Control Panel](https://cp.enrichlayer.com/orchestrator)") lines.pop();
    return { kind: "complete", issue: completion[1], reason: lines.slice(1).join("\n").trim() };
  }
  if (first.startsWith("[jev] weekly calibration verdict: ") && lines.length === 1) {
    const report = /^\[jev\] weekly calibration verdict: (.+?) — (?:(orchestrator: (\d+) decision\(s\) replayed|orchestrator replay skipped \(ledger unreadable\)|no orchestrator decisions in window|null) — )?(?:detail on|see) ([A-Z][A-Z0-9]*-[1-9]\d*)$/.exec(first);
    if (!report) return null;
    const groups = new Map<string, string[]>();
    if (report[1] !== "no Jev surface has any ledgered decision") {
      for (const part of report[1].split("; ")) {
        const item = /^([a-z0-9][a-z0-9-]*) (insufficient references|no floor earned|floor earned|accruing nothing)$/.exec(part);
        if (!item) return null; // A newer producer still gets its complete native message.
        if (!groups.has(item[2])) groups.set(item[2], []);
        groups.get(item[2])?.push(item[1]);
      }
    }
    const replay = report[3] === undefined ? null : Number(report[3]);
    if (replay !== null && !Number.isSafeInteger(replay)) return null;
    return { kind: "weekly", groups, replay, replayStatus: report[2], issue: report[4] };
  }
  // Accept the two shipped formats only for this particular source-silence alert.
  // Other escalations can carry different authority and keep their native controls.
  if (message.channelId !== FACTORY_OPERATORS) return null;
  const old = first === "**Needs a person** · ` resync:factory-workspace `" &&
    lines[1] === "` audit event source.silent: surfaced to a human `" &&
    lines[2] === "[Act on it in the Control Panel](https://cp.enrichlayer.com/orchestrator)" &&
    lines.length === 4 && /^Decision #([1-9]\d{0,18}) · (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/.exec(lines[3]);
  if (old && Number.isFinite(Date.parse(old[2]))) return { kind: "audit", decision: old[1], at: old[2] };
  const current = /^Escalation E-([1-9]\d{0,18}) · not a question, nothing to answer here$/.exec(first);
  if (current && lines.length === 5 && lines[1] === "About: ` resync:factory-workspace `" &&
      lines[2] === "Why: ` audit event source.silent: surfaced to a human `" &&
      lines[3] === `Replies and reactions in Buzz do nothing for this. Act in the Control Panel: [Open escalation E-${current[1]}](https://cp.enrichlayer.com/orchestrator)` &&
      /^Raised \d{1,2} [A-Z][a-z]{2} \d{4}, \d\d:\d\d UTC$/.test(lines[4])) {
    const [, day, month, year, time] = lines[4].split(" ");
    const monthIndex = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(month);
    const at = year.slice(0, 4) + "-" + String(monthIndex + 1).padStart(2, "0") + "-" + day.padStart(2, "0") + "T" + time + ":00Z";
    if (monthIndex >= 0 && Number.isFinite(Date.parse(at))) return { kind: "audit", decision: current[1], at };
  }
  return null;
}

export function factoryTimeline(output: unknown): FactoryTimelineEntry[] {
  if (typeof output !== "string" || output.length > 32768) throw new Error("Timeline unavailable");
  // The timeline process's output: its shape is checked below, as it always was.
  const value = JSON.parse(output) as FactoryTimelineOutput | null;
  if (value?.entity !== FACTORY_WORKSPACE || !Array.isArray(value.entries) || value.entries.some(row =>
    !row || !["event", "decision"].includes(row.kind) || typeof row.id !== "string" || !DECISION_ID.test(row.id) ||
    !Number.isFinite(Date.parse(row.at)) || typeof row.summary !== "string" || !row.summary.trim() ||
    (row.mailboxIds !== undefined && (!Array.isArray(row.mailboxIds) || !row.mailboxIds.every(id => typeof id === "string" && DECISION_ID.test(id)))) ||
    (row.thresholdMinutes !== undefined && !(Number.isSafeInteger(row.thresholdMinutes) && row.thresholdMinutes >= 0)) ||
    (row.lastReceiptAt != null && !Number.isFinite(Date.parse(row.lastReceiptAt))))) throw new Error("Invalid timeline");
  return value.entries;
}
