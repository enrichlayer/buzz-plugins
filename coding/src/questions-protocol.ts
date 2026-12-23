// The shared question protocol (formerly the generated shared/questions block, protocol.js): a question is a
// NIP-AR artifact revision (kind 45010) of type buzz.agent_prompt rooted at its anchor message. Answering or
// cancelling publishes the next revision; a permission request binds who may decide it, and an Operator question
// accepts only the update its asking bridge publishes.
import { HEX_64, isHex64 } from "./constants";
import { MAX_REVISIONS, creationOf, recordHistory, withinRecordSize } from "./question-history";
import { isOneOf, isPlainObject, type JsonObject } from "./standard/json";

export const AGENT_PROMPT_TYPE = "buzz.agent_prompt";
export const ARTIFACT_KIND = 45010;
export const MAX_OTHER_ARTIFACT_ANSWER = 2e3;
const ARTIFACT_ENVELOPE_TAGS = ["ar", "d", "h", "type", "op", "title", "root", "prev"];
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PROMPT_STATES = ["open", "answered", "cancelled"] as const;
const ARTIFACT_OPS = ["create", "update", "move", "delete", "restore"] as const;

/** One answer of a shared question. */
export type PromptOption = { label: string; description: string | null; preview: string | null; recommended?: boolean };
/** One question of a shared prompt (up to four per prompt). */
export type PromptQuestion = { id: string; header: string; question: string; multiSelect: boolean; allowOther: boolean; options: PromptOption[] };
/** A signed permission request: who owns the agent, the agent, where it runs and what it asks to run. */
export type PermissionRequest = JsonObject & { version: 1; ownerPubkey: string; agentPubkey: string; cwd: string; command: string | null; toolCall: JsonObject };
/** An answer: each question's id and the labels (or written answer) chosen. */
export type PromptAnswer = Record<string, string[]>;
/** A parsed prompt: its state, questions, answer once answered, and the whole JSON it was read from. */
export type AgentPrompt = { questions: PromptQuestion[]; raw: JsonObject } & (
  | { state: "open" | "cancelled"; answer: null; answeredBy: null }
  | { state: "answered"; answer: PromptAnswer; answeredBy: string }
);
/** An Operator question: open, one question, no permission, and an operator block naming its blocking round. */
export type OperatorPrompt = AgentPrompt & { raw: { operator: { blocking: true; round: string } } };
/** An event as the protocol reads it: a relay event, an agent client's event or a local intent. */
export type ArtifactEvent = Readonly<{
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  content: string;
  tags: readonly (readonly string[])[];
}>;
/** One revision of an artifact, its envelope tags read. */
export type ArtifactRevision = {
  id: string;
  pubkey: string;
  createdAt: number;
  d: string;
  h: string;
  type: string;
  op: (typeof ARTIFACT_OPS)[number];
  title: string | null;
  root: string | null;
  prev: string | null;
  content: string;
  tags: readonly (readonly string[])[];
};
/** A revision that names its anchor message (root). */
export type RootedRevision = ArtifactRevision & { root: string };
/** One entry of an Operator round marker: the question's artifact `d`, its title and an optional short subject. */
export type RoundEntry = { d: string; title: string; subject?: string };

/** Whether a field of a parsed prompt is a 64-hex event ID or pubkey: a string first. */
function isHexId(value: unknown): value is string {
  return typeof value === "string" && HEX_64.test(value);
}
export function boundedText(value: unknown, maximum: number, preserveWhitespace = false): string | null {
  if (typeof value !== "string") return null;
  const result = preserveWhitespace ? value : value.trim();
  return result.length > 0 && result.length <= maximum ? result : null;
}
export function isValidQuestionAnswer(question: PromptQuestion, choices: unknown): boolean {
  if (!Array.isArray(choices) || !choices.length || !question.multiSelect && choices.length !== 1 || new Set(choices).size !== choices.length) return false;
  const labels = new Set<unknown>(question.options.map((option) => option.label));
  const other = choices.filter((choice) => !labels.has(choice));
  return other.length === 0 || question.allowOther && other.length === 1 && boundedText(other[0], MAX_OTHER_ARTIFACT_ANSWER) === other[0];
}
function parsePromptQuestion(value: unknown): PromptQuestion | null {
  if (!isPlainObject(value)) return null;
  const id = boundedText(value.id, 64);
  const header = boundedText(value.header, 40);
  const question = boundedText(value.question, 2e3);
  const multiSelect = value.multiSelect ?? false;
  const allowOther = value.allowOther ?? true;
  if (!id || !header || !question || typeof multiSelect !== "boolean" || typeof allowOther !== "boolean" || !Array.isArray(value.options) || value.options.length < 1 || value.options.length > 8) return null;
  const options: PromptOption[] = [];
  for (const raw of value.options) {
    if (!isPlainObject(raw)) return null;
    const label = boundedText(raw.label, 200);
    const description = raw.description == null ? null : boundedText(raw.description, 1e3);
    const preview = raw.preview == null ? null : boundedText(raw.preview, 1e4, true);
    if (!label || raw.recommended !== void 0 && typeof raw.recommended !== "boolean" || raw.description != null && !description || raw.preview != null && !preview || options.some((option) => option.label === label)) return null;
    options.push({ label, description, preview, ...raw.recommended ? { recommended: true } : {} });
  }
  return { id, header, question, multiSelect, allowOther, options };
}
/** Whether a value is a well-formed permission request. */
function isPermissionRequest(value: unknown): value is PermissionRequest {
  return !(!isPlainObject(value) || value.version !== 1 || !isHexId(value.ownerPubkey) || !isHexId(value.agentPubkey) || typeof value.cwd !== "string" || !value.cwd || value.cwd.length > 4096 || [...value.cwd].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) || value.command !== null && (typeof value.command !== "string" || value.command.length > 64e3) || !isPlainObject(value.toolCall));
}
export function parsePermissionRequest(value: unknown): PermissionRequest | null {
  if (!isPermissionRequest(value)) return null;
  return value;
}
/** Whether every choice is a string, as an answer's choices must be. */
function stringChoices(choices: unknown): choices is string[] {
  return Array.isArray(choices) && !choices.some((choice) => typeof choice !== "string");
}
export function parseAgentPrompt(content: string, signer: string): AgentPrompt | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!isPlainObject(raw) || raw.version !== 1 || raw.kind !== "question" || !isOneOf(PROMPT_STATES, raw.state) || !Array.isArray(raw.questions) || raw.questions.length < 1 || raw.questions.length > 4) return null;
  const permission = raw.permission === void 0 ? null : parsePermissionRequest(raw.permission);
  if (raw.permission !== void 0) {
    if (!permission || signer.toLowerCase() !== (raw.state === "answered" ? permission.ownerPubkey : permission.agentPubkey)) return null;
  }
  const questions: PromptQuestion[] = [];
  for (const value of raw.questions) {
    const question = parsePromptQuestion(value);
    if (!question || questions.some((existing) => existing.id === question.id)) return null;
    questions.push(question);
  }
  if (permission && (questions.length !== 1 || questions[0].id !== "permission" || questions[0].multiSelect || questions[0].allowOther || questions[0].options.length !== 2 || questions[0].options[0].label !== "Allow once" || questions[0].options[1].label !== "Deny")) return null;
  if (raw.state !== "answered") return { state: raw.state, questions, answer: null, answeredBy: null, raw };
  if (!isPlainObject(raw.answer) || Object.keys(raw.answer).length !== questions.length || typeof raw.answeredBy !== "string" || !HEX_64.test(raw.answeredBy) || raw.answeredBy !== signer.toLowerCase()) return null;
  const answer: PromptAnswer = {};
  for (const question of questions) {
    const choices = raw.answer[question.id];
    if (!stringChoices(choices) || !isValidQuestionAnswer(question, choices)) return null;
    answer[question.id] = [...choices];
  }
  return { state: "answered", questions, answer, answeredBy: raw.answeredBy, raw };
}
/** Whether a value is one well-formed round entry. */
function roundEntry(q: unknown): q is RoundEntry {
  return isPlainObject(q) && typeof q.d === "string" && UUID.test(q.d) && Boolean(boundedText(q.title, 2e3)) && (q.subject === void 0 || Boolean(boundedText(q.subject, 40)));
}
function validRoundEntries(entries: unknown): entries is RoundEntry[] {
  return Array.isArray(entries) && entries.length >= 1 && entries.length <= 99 && entries.every(roundEntry) && new Set(entries.map((q) => q.d)).size === entries.length;
}
export function buildOperatorRoundContent(title: string, entries: readonly RoundEntry[]): string {
  if (!boundedText(title, 2e3) || !validRoundEntries(entries)) throw new Error("Invalid Operator question round.");
  const subjects = entries.map((q, i) => "Q" + (i + 1) + ". " + (q.subject || q.title));
  const text = [title, ...subjects, "", "<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify(entries)) + " -->"].join("\n");
  if (text.length > 8e4) throw new Error("Operator question round is too long.");
  return text;
}
export function parseOperatorRound(content: unknown): RoundEntry[] | null {
  if (typeof content !== "string" || content.length > 8e4) return null;
  const marker = content.trimEnd().split("\n").pop()?.match(/^<!-- enrichlayer\.operator\.round\.v1 ([^\s]+) -->$/);
  if (!marker) return null;
  try {
    const entries = JSON.parse(decodeURIComponent(marker[1]));
    if (!validRoundEntries(entries)) return null;
    return entries;
  } catch {
    return null;
  }
}
/** A state line as the operator display state reads it. */
export type StateLineLike = Readonly<{ state: string }>;
export function operatorDisplayState(state: string | undefined, lines: readonly StateLineLike[] = []): string | undefined {
  if (state !== "open") return state;
  return lines.find((line) => ["answered", "withdrawn", "expired"].includes(line.state))?.state ?? state;
}
export function operatorOrigin(prompt: AgentPrompt | null | undefined): prompt is OperatorPrompt {
  return prompt?.state === "open" && !prompt.raw.permission && prompt.questions.length === 1 && isPlainObject(prompt.raw.operator) && prompt.raw.operator.blocking === true && isHexId(prompt.raw.operator.round);
}
/** A revision with its signer and envelope, as resolvedOperatorUpdate compares it with the creation. */
type RevisionEnvelope = Pick<ArtifactRevision, "op" | "prev" | "d" | "root" | "h" | "type" | "content" | "pubkey">;
export function resolvedOperatorUpdate(original: AgentPrompt | null | undefined, creation: Pick<ArtifactRevision, "id" | "d" | "root" | "h" | "type" | "pubkey">, revision: RevisionEnvelope | null | undefined): AgentPrompt | null {
  if (!operatorOrigin(original) || revision?.op !== "update" || revision.prev !== creation.id || revision.d !== creation.d || revision.root !== creation.root || revision.h !== creation.h || revision.type !== creation.type) return null;
  const prompt = parseAgentPrompt(revision.content, revision.pubkey);
  if (!prompt || !["answered", "cancelled"].includes(prompt.state)) return null;
  const { source, typedReply, closure, ...request } = prompt.raw;
  if (permissionRequestKey(request) !== permissionRequestKey(original.raw)) return null;
  if (source !== void 0 && (prompt.state !== "answered" || revision.pubkey !== creation.pubkey || !isOneOf(["typed", "terminal"], source))) return null;
  if (closure !== void 0 && (closure !== "expired" || prompt.state !== "cancelled")) return null;
  if (source === "typed") {
    if (!isPlainObject(typedReply) || !isHexId(typedReply.id) || !isHexId(typedReply.pubkey)) return null;
  } else if (typedReply !== void 0) return null;
  if (prompt.state === "cancelled" && revision.pubkey !== creation.pubkey) return null;
  return prompt;
}
function operatorRevision(creation: ArtifactRevision, original: AgentPrompt | null, head: ArtifactRevision, revisions: readonly ArtifactRevision[]): ArtifactRevision | null | undefined {
  if (head.id === creation.id) return creation;
  const chain = new Map(revisions.map((revision) => [revision.id, revision]));
  let first: ArtifactRevision | undefined = head;
  while (first?.prev && first.prev !== creation.id && chain.has(first.prev)) {
    const previous = chain.get(first.prev);
    chain.delete(first.prev);
    first = previous;
  }
  return resolvedOperatorUpdate(original, creation, first) ? first : null;
}
export function buildAnsweredContent(prompt: AgentPrompt, answer: unknown, answeredBy: string | undefined): string {
  if (!isHex64(answeredBy)) throw new Error("A connected Buzz identity is required.");
  if (!isPlainObject(answer) || Object.keys(answer).length !== prompt.questions.length) {
    throw new Error("Answer every question before submitting.");
  }
  for (const question of prompt.questions) {
    if (!isValidQuestionAnswer(question, answer[question.id])) {
      throw new Error(`Answer every question before submitting (${question.header}).`);
    }
  }
  return JSON.stringify({ ...prompt.raw, state: "answered", answer, answeredBy });
}
export function singleArtifactTag(event: Pick<ArtifactEvent, "tags">, name: string): string | null | false {
  const matches = event.tags.filter((tag) => tag[0] === name);
  return matches.length === 0 ? null : matches.length === 1 && matches[0].length === 2 ? matches[0][1] : false;
}
export function parseArtifactRevision(event: ArtifactEvent | null | undefined): ArtifactRevision | null {
  if (event?.kind !== ARTIFACT_KIND || !HEX_64.test(event.id ?? "") || !HEX_64.test(event.pubkey ?? "") || !Array.isArray(event.tags)) return null;
  const values = new Map(ARTIFACT_ENVELOPE_TAGS.map((name) => [name, singleArtifactTag(event, name)]));
  if ([...values.values()].includes(false)) return null;
  const d = values.get("d");
  const h = values.get("h");
  const type = values.get("type");
  const op = values.get("op");
  const title = values.get("title");
  const root = values.get("root");
  const prev = values.get("prev");
  // The checks below allow only these: d, h and type are text, the title, root and prev text or absent (null). Saying
  // so first lets them be read as text; the checks below refuse the same events.
  if (typeof d !== "string" || typeof h !== "string" || typeof type !== "string" || title === false || title === undefined || root === false || root === undefined || prev === false || prev === undefined) return null;
  if (values.get("ar") !== "1" || !UUID.test(d ?? "") || d === "00000000-0000-0000-0000-000000000000" || !h || !/^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)*$/.test(type ?? "") || !isOneOf(ARTIFACT_OPS, op) || (op === "delete" ? title !== null : !boundedText(title, 512) || new TextEncoder().encode(title ?? undefined).length > 512) || (op === "create" ? prev !== null : !HEX_64.test(prev ?? "")) || root !== null && !HEX_64.test(root)) return null;
  return {
    id: event.id,
    pubkey: event.pubkey,
    createdAt: event.created_at,
    d,
    h,
    type,
    op,
    title,
    root,
    prev,
    content: event.content,
    tags: event.tags
  };
}
export function selectArtifactHead(revisions: readonly ArtifactRevision[], d: string): ArtifactRevision | null {
  const candidates = revisions.filter((revision) => revision.d === d);
  const superseded = new Set(candidates.map((revision) => revision.prev).filter(Boolean));
  return candidates.filter((revision) => !superseded.has(revision.id) && revision.op !== "delete").sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))[0] ?? null;
}
export function buildArtifactUpdateTags(head: ArtifactRevision): string[][] {
  const result = [
    ["ar", "1"],
    ["d", head.d],
    ["h", head.h],
    ["type", head.type],
    ["title", head.title ?? ""],
    ["op", "update"],
    ["prev", head.id]
  ];
  if (head.root) result.push(["root", head.root]);
  for (const tag of head.tags) {
    if (!ARTIFACT_ENVELOPE_TAGS.includes(tag[0]) && !["auth", "client-id", "ms"].includes(tag[0])) {
      result.push([...tag]);
    }
  }
  return result;
}
function permissionRequestKey(raw: JsonObject): string {
  const { state: _state, answer: _answer, answeredBy: _by, ...request } = raw;
  const sort = (value: unknown): unknown => Array.isArray(value) ? value.map(sort) : isPlainObject(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]): [string, unknown] => [key, sort(entry)])) : value;
  return JSON.stringify(sort(request));
}
/** What an approval's history comes to: the revision that settles it (its creation while it is open), or why none can be told. */
export type ApprovalResolution = { revision: ArtifactRevision; full: boolean } | { revision: null; unavailable: "history" | "title" };
/**
 * Resolves an approval over its whole history. The first valid settlement counts: the owner's answer or the agent's
 * cancellation. An Allow under a title other than the creation's cannot count, and nothing after it does; a Deny always counts.
 */
export function resolveApproval(head: ArtifactRevision, revisions: readonly ArtifactRevision[]): ApprovalResolution {
  const unavailable = (reason: "history" | "title"): ApprovalResolution => ({ revision: null, unavailable: reason });
  const history = recordHistory(head, revisions, { createdTags: true });
  if (!history || !withinRecordSize(history.creation)) return unavailable("history");
  const { creation, chain } = history;
  const original = parseAgentPrompt(creation.content, creation.pubkey);
  if (original?.state !== "open" || !original.raw.permission) return unavailable("history");
  const request = permissionRequestKey(original.raw);
  for (const revision of chain) {
    // parseAgentPrompt checks the signer: the owner of an answer, the agent of a cancellation.
    const prompt = withinRecordSize(revision) ? parseAgentPrompt(revision.content, revision.pubkey) : null;
    if (!prompt || permissionRequestKey(prompt.raw) !== request) continue;
    if (prompt.state === "answered") {
      return prompt.answer.permission[0] === "Deny" || revision.title === creation.title ? { revision, full: false } : unavailable("title");
    }
    // An agent's own cancellation may carry the answer it never got, as null.
    if (prompt.state === "cancelled" && prompt.raw.answer == null && prompt.raw.answeredBy == null) return { revision, full: false };
  }
  return { revision: creation, full: chain.length >= MAX_REVISIONS };
}
export function resolvePermissionRevision(head: ArtifactRevision, revisions: readonly ArtifactRevision[]): ArtifactRevision | null {
  return resolveApproval(head, revisions).revision;
}
/**
 * Text with every character that cannot be seen, or that turns the text around it, written as its code (\u{202E}).
 * Line breaks and tabs stay, and a code that is already written out stays as it is.
 */
export function visibleText(text: string): string {
  return text.replace(/[^\n\t ]/gu, (character) => /[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u{2800}]/u.test(character)
    ? "\\u{" + (character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0") + "}" : character);
}
/** An artifact as read: its current head (null when there is none) and its revisions. */
export type PromptArtifact = {
  head: ArtifactRevision | null;
  revisions: ArtifactRevision[];
  /** For an approval or a version 2 question: its revisions branch, and none of them is known to be the current one. */
  forked?: boolean;
  /** For a version 2 question: the message it is attached to is its agent's own message in this channel. */
  anchored?: boolean;
  /** For an Operator question: follows the asking session's state lines (readPromptArtifact). */
  subscribeProgress?: (listener: (lines: OperatorStateLine[]) => void) => (() => void) | undefined;
};
/** An Operator question's state line, as the asking session reports it in the round's thread. */
export type OperatorStateLine = { id: string; state: string; text: string; at: number; sessionReceipt?: string };
/** What an artifact resolves to: its creation, whether it is an Operator question or a permission, and the prompt. */
export type ResolvedArtifactPrompt = {
  creation: ArtifactRevision | null;
  operator: boolean;
  permission: PermissionRequest | null;
  resolved: ArtifactRevision | null | undefined;
  prompt: AgentPrompt | null;
  /** Why an approval's state cannot be told, when it cannot. */
  unavailable: "history" | "title" | null;
  /** Whether an open approval has all the revisions it may have, and so takes no answer here. */
  full: boolean;
};
export function resolvedArtifactPrompt(artifact: Pick<PromptArtifact, "head" | "revisions" | "forked">): ResolvedArtifactPrompt {
  const creation = (artifact.head && creationOf(artifact.head, artifact.revisions)) ?? artifact.revisions.find((revision) => revision.op === "create") ?? null;
  const original = creation ? parseAgentPrompt(creation.content, creation.pubkey) : null;
  const permission = parsePermissionRequest(original?.raw.permission);
  const operator = operatorOrigin(original);
  const approval: ApprovalResolution | null = !permission || !artifact.head ? null
    : artifact.forked ? { revision: null, unavailable: "history" } : resolveApproval(artifact.head, artifact.revisions);
  const resolved = !creation || !artifact.head ? null : operator ? operatorRevision(creation, original, artifact.head, artifact.revisions) : approval ? approval.revision : artifact.head;
  return {
    creation,
    operator,
    permission,
    resolved,
    prompt: resolved ? parseAgentPrompt(resolved.content, resolved.pubkey) : null,
    unavailable: approval && !approval.revision ? approval.unavailable : null,
    full: Boolean(approval?.revision && approval.full)
  };
}
/** The blocking round an Operator prompt names (operatorOrigin checked its creation has one). */
export function operatorRound(prompt: AgentPrompt): unknown {
  const operator = prompt.raw.operator;
  return isPlainObject(operator) ? operator.round : undefined;
}
/** The author of the typed reply an Operator answer records (resolvedOperatorUpdate checked that it has one). */
export function typedReplyAuthor(prompt: AgentPrompt): string | undefined {
  const reply = prompt.raw.typedReply;
  return isPlainObject(reply) && typeof reply.pubkey === "string" ? reply.pubkey : undefined;
}
export function isArtifactConflict(error: unknown): boolean {
  return error instanceof Error && /(?:^|\b)conflict:/i.test(error.message);
}
