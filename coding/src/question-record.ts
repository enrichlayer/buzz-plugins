// Version 2 of the question record: a form of typed fields, or a link to agree to, that one agent asks its owner. The
// records are untrusted (anyone in the channel can write a revision), so a record is read whole or not at all, and a
// revision settles the question only when the owner signed it, or the agent did where the record lets it.
import { HEX_64 } from "./constants";
import { MAX_REVISIONS, canonicalJson, creationOf, recordHistory, utf8Bytes, withinRecordSize } from "./question-history";
import { ARTIFACT_KIND, buildArtifactUpdateTags, type ArtifactRevision, type PromptArtifact } from "./questions-protocol";
import { isOneOf, isPlainObject, type JsonObject } from "./standard/json";

const CLOSURES = ["expired", "stopped", "withdrawn", "replied", "stale"] as const;
const TEXT_FORMATS = ["email", "uri", "date-time"] as const;
const SETTLEMENT_MEMBERS = ["answer", "answeredBy", "source", "typedReply", "closure"];
const REQUEST_MEMBERS = ["version", "kind", "state", "ownerPubkey", "agentPubkey", "message", "questions", "link"];
const RESERVED_IDS = ["__proto__", "constructor", "prototype"];
/** The longest written answer (Other) to a choice, in UTF-16 units. */
const MAX_OTHER = 2000;
/** Buzz's outbox refuses a larger event input: kind, content and tags as JSON (docs/buzz-surface.md, limits). */
const SEND_LIMIT_BYTES = 32 * 1024;

/** Why an agent closed its question without an answer. */
export type Closure = (typeof CLOSURES)[number];
export type FieldOption = { value: string; label: string; description?: string };
type FieldBase = { id: string; label: string; required: boolean; description?: string };
/** Bounds a field may have, each inclusive; lengths count code points. */
type Bounds = { min?: number; max?: number };
export type TextFormat = (typeof TEXT_FORMATS)[number];
/** One field of a form. bounds are lengths for text, dates and a single choice, items for a multiple choice, else values. */
export type RecordField = FieldBase & { bounds: Bounds } & (
  | { type: "text"; format?: TextFormat; suggested?: string }
  | { type: "date"; suggested?: string }
  | { type: "number" | "integer"; suggested?: number }
  | { type: "boolean"; suggested?: boolean }
  | { type: "choice"; multiple: boolean; allowOther: boolean; options: FieldOption[]; suggested?: string | string[] }
);
export type RecordLink = { url: string; host: string };
export type AnswerValue = string | number | boolean | string[];
export type RecordAnswer = Readonly<Record<string, AnswerValue>>;
/** A question as its creation asks it; raw is the creation's whole JSON, which every answer carries unchanged. */
export type QuestionRecord = { owner: string; agent: string; message: string; raw: JsonObject } & (
  | { fields: RecordField[]; link: null }
  | { fields: null; link: RecordLink }
);
/** Why a question's state cannot be told: its record is not one this card reads, its history is not whole, or its title changed. */
export type UnavailableReason = "record" | "history" | "title";
type Settled = { record: QuestionRecord; creation: ArtifactRevision; revision: ArtifactRevision };
/** What a record's history comes to. */
export type RecordResolution =
  | { state: "unavailable"; reason: UnavailableReason; record: QuestionRecord | null }
  /** full: the chain takes no further revision, so nothing more can be answered here. */
  | { state: "open"; record: QuestionRecord; creation: ArtifactRevision; head: ArtifactRevision; full: boolean }
  | (Settled & { state: "answered"; typed: boolean; answer: RecordAnswer })
  | (Settled & { state: "declined"; typed: boolean })
  | (Settled & { state: "cancelled"; closure: Closure });

// Reading ----------------------------------------------------------------------------------------------------------

function isKey(value: unknown): value is string {
  return typeof value === "string" && HEX_64.test(value);
}
/** Text that is not blank and at most limit UTF-16 units. */
function isText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= limit;
}
function hasOnly(value: JsonObject, members: readonly string[]): boolean {
  return Object.keys(value).every((key) => members.includes(key));
}
function jsonOf(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return undefined;
  }
}
function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

/** The bounds in two members of a field, or null when they are not numbers, not counts (when counted) or reversed. */
function readBounds(raw: JsonObject, minimum: string, maximum: string, counted: boolean): Bounds | null {
  const bounds: Bounds = {};
  for (const [side, member] of [["min", minimum], ["max", maximum]] as const) {
    const value = raw[member];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || counted && !(Number.isSafeInteger(value) && value >= 0)) return null;
    bounds[side] = value;
  }
  return bounds.min !== undefined && bounds.max !== undefined && bounds.min > bounds.max ? null : bounds;
}

function readOptions(value: unknown): FieldOption[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) return null;
  const options: FieldOption[] = [];
  for (const raw of value as unknown[]) {
    if (!isPlainObject(raw) || !hasOnly(raw, ["value", "label", "description"]) || !isText(raw.value, 200) || !isText(raw.label, 200)) return null;
    if (raw.description !== undefined && typeof raw.description !== "string") return null;
    if (options.some((option) => option.value === raw.value)) return null;
    options.push({ value: raw.value, label: raw.label, ...raw.description === undefined ? {} : { description: raw.description } });
  }
  return options;
}

/** A field without its suggested answer. */
function readFieldShape(raw: JsonObject, base: FieldBase): RecordField | null {
  const allowed = (...members: string[]) => hasOnly(raw, ["id", "label", "required", "description", "default", "type", ...members]);
  switch (raw.type) {
    case "text": {
      const bounds = allowed("format", "minLength", "maxLength") ? readBounds(raw, "minLength", "maxLength", true) : null;
      if (!bounds || raw.format !== undefined && !isOneOf(TEXT_FORMATS, raw.format)) return null;
      return { ...base, type: "text", bounds, ...raw.format === undefined ? {} : { format: raw.format } };
    }
    case "date": {
      const bounds = allowed("minLength", "maxLength") ? readBounds(raw, "minLength", "maxLength", true) : null;
      return bounds && { ...base, type: "date", bounds };
    }
    case "number":
    case "integer": {
      const bounds = allowed("minimum", "maximum") ? readBounds(raw, "minimum", "maximum", false) : null;
      return bounds && { ...base, type: raw.type, bounds };
    }
    case "boolean":
      return allowed() ? { ...base, type: "boolean", bounds: {} } : null;
    case "choice": {
      const { multiple, allowOther } = raw;
      const limits = multiple ? ["minItems", "maxItems"] : ["minLength", "maxLength"];
      if (typeof multiple !== "boolean" || typeof allowOther !== "boolean" || !allowed("multiple", "allowOther", "options", ...limits)) return null;
      const options = readOptions(raw.options);
      const bounds = readBounds(raw, limits[0], limits[1], true);
      return options && bounds && { ...base, type: "choice", multiple, allowOther, options, bounds };
    }
    default:
      return null;
  }
}

function readField(raw: unknown): RecordField | null {
  if (!isPlainObject(raw) || !isText(raw.id, 64) || RESERVED_IDS.includes(raw.id) || !isText(raw.label, 200) || typeof raw.required !== "boolean") return null;
  if (raw.description !== undefined && typeof raw.description !== "string") return null;
  const field = readFieldShape(raw, { id: raw.id, label: raw.label, required: raw.required,
    ...raw.description === undefined ? {} : { description: raw.description } });
  if (!field || !Object.hasOwn(raw, "default")) return field;
  // fieldFits checks that the suggested answer has the field's own type.
  return fieldFits(field, raw.default) ? { ...field, suggested: raw.default } as RecordField : null;
}

/** The authority of an https address as it is written, before any parsing. */
export function writtenAuthority(url: string): string {
  return url.slice("https://".length).split(/[/?#]/)[0];
}
function readLink(raw: unknown): RecordLink | null {
  if (!isPlainObject(raw) || !hasOnly(raw, ["url", "host"]) || typeof raw.url !== "string" || !raw.url.startsWith("https://")) return null;
  const { url } = raw;
  // Characters that cannot be seen or that turn the text around, and the backslash, which a browser reads as a slash.
  if (/[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u{2800}\\]/u.test(url)) return null;
  const authority = writtenAuthority(url);
  if (!authority || authority.includes("@")) return null;
  const parsed = parseUrl(url);
  return parsed?.protocol === "https:" && !parsed.username && !parsed.password && parsed.host === raw.host ? { url, host: parsed.host } : null;
}

/** Reads a version 2 body, whatever its state, or null when any part of it breaks the format. */
export function parseQuestionRecord(content: string): QuestionRecord | null {
  const raw = jsonOf(content);
  if (!isPlainObject(raw) || raw.version !== 2 || raw.kind !== "question" || !hasOnly(raw, [...REQUEST_MEMBERS, ...SETTLEMENT_MEMBERS])) return null;
  if (!isKey(raw.ownerPubkey) || !isKey(raw.agentPubkey) || raw.ownerPubkey === raw.agentPubkey || !isText(raw.message, 2000)) return null;
  const base = { owner: raw.ownerPubkey, agent: raw.agentPubkey, message: raw.message, raw };
  if (Object.hasOwn(raw, "questions") === Object.hasOwn(raw, "link")) return null;
  if (Object.hasOwn(raw, "link")) {
    const link = readLink(raw.link);
    return link && { ...base, fields: null, link };
  }
  if (!Array.isArray(raw.questions) || raw.questions.length < 1 || raw.questions.length > 4) return null;
  const fields: RecordField[] = [];
  for (const value of raw.questions as unknown[]) {
    const field = readField(value);
    if (!field || fields.some((existing) => existing.id === field.id)) return null;
    fields.push(field);
  }
  return { ...base, fields, link: null };
}

// Values -----------------------------------------------------------------------------------------------------------

export function inBounds(value: number, { min, max }: Bounds): boolean {
  return (min === undefined || value >= min) && (max === undefined || value <= max);
}
/** A text's length as the bounds count it: code points. */
export function textLength(text: string): number {
  return [...text].length;
}
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function fitsFormat(value: string, format: TextFormat | undefined): boolean {
  switch (format) {
    case undefined:
      return true;
    case "email": {
      const at = value.indexOf("@");
      const dot = value.lastIndexOf(".", value.length - 2);
      return at > 0 && at === value.lastIndexOf("@") && !/\s/u.test(value) && dot > at + 1 && dot < value.length - 1;
    }
    case "uri":
      return /^[A-Za-z][A-Za-z\d+.-]*:/.test(value) && !/\s/u.test(value) && parseUrl(value) !== null;
    case "date-time":
      return /^\d{4}-\d{2}-\d{2}[Tt](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) &&
        isCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
  }
}
/** Whether a value answers a field: its type, its bounds, and for a choice only its options and one written answer. */
export function fieldFits(field: RecordField, value: unknown): value is AnswerValue {
  switch (field.type) {
    case "text":
      return typeof value === "string" && inBounds(textLength(value), field.bounds) && fitsFormat(value, field.format);
    case "date":
      return typeof value === "string" && inBounds(textLength(value), field.bounds) && isCalendarDate(value);
    case "number":
    case "integer":
      return typeof value === "number" && Number.isFinite(value) && (field.type === "number" || Number.isInteger(value)) && inBounds(value, field.bounds);
    case "boolean":
      return typeof value === "boolean";
    case "choice": {
      const known = (item: unknown) => field.options.some((option) => option.value === item);
      const fits = (item: unknown) => typeof item === "string" && (known(item) || field.allowOther && isText(item, MAX_OTHER));
      if (!field.multiple) return typeof value === "string" && fits(value) && inBounds(textLength(value), field.bounds);
      return Array.isArray(value) && inBounds(value.length, field.bounds) && value.every(fits) && value.filter((item) => !known(item)).length <= 1;
    }
  }
}
/** An answer to a record: {} for a link; for a form its fields' values, only an optional one missing. */
function readAnswer(record: QuestionRecord, value: unknown): RecordAnswer | null {
  if (!isPlainObject(value)) return null;
  const fields = record.fields ?? [];
  if (!hasOnly(value, fields.map((field) => field.id))) return null;
  const answer: [string, AnswerValue][] = [];
  for (const field of fields) {
    if (!Object.hasOwn(value, field.id)) {
      if (field.required) return null;
      continue;
    }
    const given = value[field.id];
    if (!fieldFits(field, given)) return null;
    answer.push([field.id, given]);
  }
  return Object.fromEntries(answer);
}

// History ----------------------------------------------------------------------------------------------------------

function requestKey(raw: JsonObject): string {
  return canonicalJson(Object.fromEntries(Object.entries(raw).filter(([key]) => key !== "state" && !SETTLEMENT_MEMBERS.includes(key))));
}
/** What one revision settles; null when it settles nothing. */
function settlement(record: QuestionRecord, creation: ArtifactRevision, revision: ArtifactRevision): RecordResolution | null {
  const body = withinRecordSize(revision) ? parseQuestionRecord(revision.content)?.raw : undefined;
  if (!body || requestKey(body) !== requestKey(record.raw)) return null;
  const without = (...members: string[]) => members.every((member) => !Object.hasOwn(body, member));
  const settled = { record, creation, revision };
  if (body.state === "cancelled") {
    return revision.pubkey === record.agent && isOneOf(CLOSURES, body.closure) && without("answer", "answeredBy", "source", "typedReply")
      ? { ...settled, state: "cancelled", closure: body.closure } : null;
  }
  if (body.state !== "answered" && body.state !== "declined" || body.answeredBy !== record.owner || !without("closure")) return null;
  const typed = body.source === "typed";
  if (typed) {
    // The agent records what its owner typed in the thread.
    const reply = body.typedReply;
    if (revision.pubkey !== record.agent || !isPlainObject(reply) || !hasOnly(reply, ["id", "pubkey"]) || !isKey(reply.id) || reply.pubkey !== record.owner) return null;
  } else if (revision.pubkey !== record.owner || !without("source", "typedReply")) return null;
  if (body.state === "declined") return without("answer") ? { ...settled, state: "declined", typed } : null;
  const answer = readAnswer(record, body.answer);
  if (!answer) return null;
  return revision.title === creation.title ? { ...settled, state: "answered", typed, answer } : { state: "unavailable", reason: "title", record };
}

/**
 * The state of a version 2 question. Only a whole history says anything: its first valid settlement ends the question,
 * later ones and every invalid revision change nothing, and an answer under a changed title ends it without an answer.
 */
export function resolveQuestionRecord({ head, revisions, forked, anchored }: PromptArtifact): RecordResolution {
  const creation = head && creationOf(head, revisions);
  const record = creation && withinRecordSize(creation) ? parseQuestionRecord(creation.content) : null;
  if (creation && (!record || record.raw.state !== "open" || SETTLEMENT_MEMBERS.some((member) => Object.hasOwn(record.raw, member)) || creation.pubkey !== record.agent)) {
    return { state: "unavailable", reason: "record", record: null };
  }
  const history = head && !forked && anchored ? recordHistory(head, revisions) : null;
  if (!head || !history || !record) return { state: "unavailable", reason: "history", record };
  for (const revision of history.chain) {
    const result = settlement(record, history.creation, revision);
    if (result) return result;
  }
  return { state: "open", record, creation: history.creation, head, full: history.chain.length >= MAX_REVISIONS };
}

// Whose it is ------------------------------------------------------------------------------------------------------

type OwnedKind = "question" | "approval";
/**
 * A record that belongs to one agent and its owner: a version 2 question, an approval, or one whose creation was not
 * read (unknown). signers are its creation's signer and the agent it names: each must have signed the message too. A
 * record that was not read back to its creation, and whose newest revision names no agent, has none and belongs to no message.
 */
export type OwnedRecord = { kind: OwnedKind | "unknown"; signers: string[] };

function namedAgent(body: unknown): string[] {
  const holder = isPlainObject(body) && isPlainObject(body.permission) ? body.permission : body;
  return isPlainObject(holder) && typeof holder.agentPubkey === "string" ? [holder.agentPubkey] : [];
}
function ownedKind(body: unknown): OwnedKind | null {
  if (!isPlainObject(body)) return null;
  return body.version === 2 ? "question" : body.version === 1 && body.permission !== undefined ? "approval" : null;
}
/** The kind of owned record a creation makes; null for a version 1 question anyone may answer, and for other versions. */
export function ownedCreation(creation: ArtifactRevision | null | undefined): OwnedKind | null {
  return creation ? ownedKind(jsonOf(creation.content)) : null;
}
/** The owned record in an artifact, or null when it is a question anyone may answer. */
export function ownedRecord({ head, revisions }: PromptArtifact): OwnedRecord | null {
  if (!head) return null;
  const creation = creationOf(head, revisions) ?? revisions.find((revision) => revision.op === "create");
  if (creation) {
    const body = jsonOf(creation.content);
    const kind = ownedKind(body);
    return kind && { kind, signers: [creation.pubkey, ...namedAgent(body)] };
  }
  // Without its creation nothing in a record can be compared. Only a plain version 1 question is left as it was.
  const body = jsonOf(head.content);
  return isPlainObject(body) && body.version === 1 && body.permission === undefined ? null : { kind: "unknown", signers: namedAgent(body) };
}

// Writing ----------------------------------------------------------------------------------------------------------

/** The content of the owner's answer: the creation's request, unchanged, with the answer. */
export function buildRecordAnswer(record: QuestionRecord, answer: RecordAnswer): string {
  if (!readAnswer(record, answer)) throw new Error("Fill in every required question before sending.");
  return JSON.stringify({ ...record.raw, state: "answered", answeredBy: record.owner, answer });
}
export function buildRecordDecline(record: QuestionRecord): string {
  return JSON.stringify({ ...record.raw, state: "declined", answeredBy: record.owner });
}
/** What a card says instead of sending an answer that fitsOutbox refuses. */
export const TOO_LARGE = "This is too large for Buzz to send, so nothing was sent. What you entered is still here: shorten it, or answer by replying in the thread.";
/** Whether Buzz's outbox takes a revision after head with this content. */
export function fitsOutbox(head: ArtifactRevision, content: string): boolean {
  return utf8Bytes(JSON.stringify({ kind: ARTIFACT_KIND, content, tags: buildArtifactUpdateTags(head) })) <= SEND_LIMIT_BYTES;
}
