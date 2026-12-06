// The agent tools' inputs, checked before anything is read or written, and the question each write asks the person
// with Buzz's notice before it runs.

/** A tool's arguments as the agent sent them (AddedTool.call's args): any field may hold anything. */
export type ToolArguments = Readonly<Record<string, unknown>>;

/** linear_create_issue's checked input, as IssueCreateInput takes it. teamId, stateId, projectId and every labelId
 * passed the UUID test. */
export interface CreateIssueInput {
  teamId: unknown;
  title: string;
  description?: string;
  stateId?: unknown;
  priority?: number;
  assigneeId?: unknown;
  projectId?: string;
  labelIds?: string[];
}

/** A write's question: the notice's title and one line of detail. */
export interface Question {
  title: string;
  description: string;
}

/** The conversation a tool call came from, as Buzz's channel list describes it. */
export interface AskedChannel {
  channelType?: string;
  name?: string;
  participants?: readonly string[];
}

/** An agent of Buzz's agents snapshot, as far as askedInText reads it. */
export interface AskedAgent {
  pubkey?: string;
  name?: string;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Linear's priority numbers and their names. */
export const PRIORITY_NAMES = ["No priority", "Urgent", "High priority", "Medium priority", "Low priority"];
/** How long a write waits for Allow before it counts as refused. */
export const CONFIRM_TIMEOUT_MS = 120_000;
/** The longest description or comment an agent may post: the owner must be able to review it before allowing. */
export const MAX_POSTED_TEXT = 2_000;
/** The most labels an issue may be created with: every one is then in the readback (ISSUE_FIELDS reads five). */
export const MAX_ISSUE_LABELS = 5;
/** How much of a description or comment the notice quotes. */
export const NOTICE_EXCERPT = 300;
/** Control, zero-width and text-direction characters: refused in titles, removed from notice text. */
const INVISIBLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/u;

/** Text as a notice shows it: line breaks and runs of spaces become one space, invisible characters go, at most `max` characters. */
export function noticeText(value: unknown, max = Infinity): string {
  const clean = Array.from(String(value ?? "").replace(/[\t\n\r\f\v\u2028\u2029]/g, " ").replace(new RegExp(INVISIBLE_CHARACTERS.source, "gu"), "")
    .replace(/\s+/gu, " ").trim());
  return clean.length > max ? `${clean.slice(0, max - 1).join("").trimEnd()}…` : clean.join("");
}
/** A description or comment as the notice quotes it: its first NOTICE_EXCERPT characters and how many more there are. */
export function noticeExcerpt(label: string, text: unknown): string {
  const clean = Array.from(noticeText(text));
  if (!clean.length) return "";
  const more = clean.length - NOTICE_EXCERPT;
  return `${label}: “${clean.slice(0, NOTICE_EXCERPT).join("").trimEnd()}”${more > 0 ? ` … ${more.toLocaleString("en-US")} more characters not shown` : ""}`;
}

// The UUID tests read an argument as text with a template literal: RegExp's test converts its argument the same way
// (ToString, which throws for a symbol), so any value the agent sends is tested as before.

/** linear_create_issue's arguments, checked and trimmed; throws a sentence the agent can act on. */
export function createIssueInput(args: ToolArguments | null | undefined): CreateIssueInput {
  const { teamId, title, description, stateId, priority, assigneeId, projectId, labelIds }: ToolArguments = args ?? {};
  if (!UUID.test(`${teamId ?? ""}`)) throw new Error("teamId must be a team UUID from linear_list_teams.");
  const name = typeof title === "string" ? title.trim() : "";
  if (!name || name.length > 255) throw new Error("title must contain 1-255 characters.");
  if (INVISIBLE_CHARACTERS.test(name)) throw new Error("title must not contain line breaks, control, invisible or text-direction characters.");
  if (description !== undefined && typeof description !== "string") throw new Error("description must be text.");
  if (description !== undefined && description.trim().length > MAX_POSTED_TEXT) {
    throw new Error("description must be at most 2,000 characters so the owner can review it before allowing; shorten it.");
  }
  if (stateId !== undefined && !UUID.test(`${stateId ?? ""}`)) throw new Error("stateId must be a workflow-state UUID from linear_list_teams.");
  // Number.isInteger is false for anything but a number, so the typeof test only tells TypeScript so.
  if (priority !== undefined && !(Number.isInteger(priority) && typeof priority === "number" && priority >= 0 && priority <= 4)) throw new Error("priority must be 0 (none), 1 (urgent), 2 (high), 3 (medium) or 4 (low).");
  if (assigneeId !== undefined && !UUID.test(`${assigneeId ?? ""}`)) throw new Error("assigneeId must be a Linear user UUID.");
  if (projectId !== undefined && !(typeof projectId === "string" && UUID.test(projectId))) throw new Error("projectId must be a project UUID from linear_list_projects.");
  const labels: unknown[] = labelIds === undefined ? [] : Array.isArray(labelIds) ? labelIds : [null];
  if (labels.length > MAX_ISSUE_LABELS || labels.some((id) => !(typeof id === "string" && UUID.test(id)))) {
    throw new Error(`labelIds must be a list of at most ${MAX_ISSUE_LABELS} label UUIDs from linear_list_labels.`);
  }
  if (new Set(labels).size !== labels.length) throw new Error("labelIds must not repeat a label.");
  const input: CreateIssueInput = { teamId, title: name };
  if (description?.trim()) input.description = description.trim();
  if (stateId) input.stateId = stateId;
  if (priority !== undefined) input.priority = priority;
  if (assigneeId) input.assigneeId = assigneeId;
  if (typeof projectId === "string") input.projectId = projectId;
  // Every item passed the UUID test above, so each is a string: the filter only tells TypeScript so.
  if (labels.length) input.labelIds = labels.filter((id): id is string => typeof id === "string");
  return input;
}

/** linear_add_comment's arguments: an issue UUID or identifier, and a body of 1-2,000 characters. */
export function commentInput(args: ToolArguments | null | undefined): { issueId: string; body: string } {
  const { issueId, body }: ToolArguments = args ?? {};
  const id = typeof issueId === "string" ? issueId.trim() : "";
  if (!UUID.test(id) && !/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(id)) throw new Error("issueId must be an issue UUID or an identifier such as TEAM-123.");
  const text = typeof body === "string" ? body.trim() : "";
  if (!text) throw new Error("body must contain 1-2,000 characters.");
  if (text.length > MAX_POSTED_TEXT) throw new Error("body must be at most 2,000 characters so the owner can review it before allowing; shorten it.");
  return { issueId: id, body: text };
}

/**
 * The question a write asks before it runs (Buzz's notice: a title and one line of detail). The team key or issue
 * identifier comes from Linear and goes first; every other string is cleaned and shortened. confirmWrite puts
 * "Asked in …" in front of the description.
 */
export function createIssueQuestion(team: { key: string; name: string }, input: CreateIssueInput, stateName: string | undefined, assigneeName: string | undefined,
  projectName?: string, labelNames: readonly string[] = []): Question {
  return {
    title: `${noticeText(team.key, 12)} · Create issue “${noticeText(input.title, 80)}”?`,
    description: [noticeText(team.name, 40), noticeText(stateName ?? "Team’s default state", 40), PRIORITY_NAMES[input.priority ?? 0],
      noticeText(assigneeName ?? "no assignee", 40),
      ...(projectName === undefined ? [] : [`Project: ${noticeText(projectName, 40)}`]),
      ...(labelNames.length ? [`Labels: ${labelNames.map((name) => noticeText(name, 40)).join(", ")}`] : []),
      noticeExcerpt("Description", input.description) || "No description"].join(" · "),
  };
}
export function commentQuestion(issue: { identifier: string; title: string }, body: string): Question {
  return { title: `${noticeText(issue.identifier, 20)} · Comment on “${noticeText(issue.title, 80)}”?`, description: noticeExcerpt("Comment", body) };
}
export function moveQuestion(issue: { identifier: string; title: string; state?: { name: string } | null }, stateName: string): Question {
  return {
    title: `${noticeText(issue.identifier, 20)} · Move to ${noticeText(stateName, 40)}?`,
    description: `“${noticeText(issue.title, 80)}” · now ${noticeText(issue.state?.name ?? "unknown", 40)}`,
  };
}
/** Where a write was asked for, from the conversation Buzz names in the tool context. */
export function askedInText(channel: AskedChannel | null | undefined, agents: readonly (AskedAgent | null | undefined)[] | null | undefined): string {
  if (!channel) return "Asked in a conversation this Buzz cannot name";
  if (channel.channelType === "dm") {
    const names = (channel.participants ?? []).map((pubkey) => agents?.find((agent) => agent?.pubkey === pubkey)?.name).filter(Boolean);
    return `Asked in DM with ${noticeText(names.join(", ") || channel.name || "someone", 40)}`;
  }
  return `Asked in #${noticeText(channel.name || "unnamed channel", 40)}`;
}
