// Choice prompts, answers and state lines: ordinary signed messages with a trailing marker. A person without the
// plugin reads the visible text and answers with !choose; the plugin draws buttons from the marker.
import { HEX_64, ID, MARKER, MARKER_RE, OPTION } from "./constants";
import type { VisibleEvent } from "./standard/host";
import { isObject, isOneOf } from "./standard/json";

export const CHOICE_KINDS = ["question", "permission", "plan"] as const;
/** One answer of a choice prompt; `recommended` is shown only when it is exactly true. */
export type ChoiceOption = { id: string; label: string; recommended?: unknown };
/** A choice prompt as its marker carries it (other JSON fields are kept as they are). */
export type ChoicePrompt = {
  id: string;
  kind: (typeof CHOICE_KINDS)[number];
  title: string;
  options: ChoiceOption[];
  multiple: boolean;
  allowOther: boolean;
};
/** A prompt read from a message: the marker's prompt and the text above the marker. */
export type ParsedChoice = ChoicePrompt & { body: string };

/** A person-readable sentence for a failed host navigation; the host's reason is a code. */
export function navigationFailure(reason: string | undefined, fallback: string): string {
  return reason === "unavailable" ? "That conversation is not available in this community." : fallback;
}
function validOption(option: unknown): option is ChoiceOption {
  return (
    isObject(option) &&
    typeof option.id === "string" &&
    OPTION.test(option.id) &&
    typeof option.label === "string" &&
    option.label.trim().length > 0 &&
    option.label.length <= 80
  );
}

/** Whether a parsed marker is a choice prompt the plugin can draw. */
function isChoicePrompt(value: unknown): value is ChoicePrompt {
  return !(
    !isObject(value) ||
    typeof value.id !== "string" ||
    !ID.test(value.id) ||
    typeof value.title !== "string" ||
    !value.title.trim() ||
    value.title.length > 2_000 ||
    !isOneOf(CHOICE_KINDS, value.kind) ||
    !Array.isArray(value.options) ||
    value.options.length < 1 ||
    value.options.length > 8 ||
    !value.options.every(validOption) ||
    new Set(value.options.map((option) => option.id)).size !== value.options.length ||
    typeof value.multiple !== "boolean" ||
    typeof value.allowOther !== "boolean" ||
    (value.multiple && value.options.length < 2)
  );
}

export function parseChoice(content: unknown): ParsedChoice | null {
  if (typeof content !== "string") return null;
  const match = MARKER_RE.exec(content);
  if (!match) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1]));
    if (!isChoicePrompt(value)) {
      return null;
    }
    const body = content.slice(0, match.index).trimEnd();
    if (!body.includes(`!choose ${value.id} `)) return null;
    return { ...value, body };
  } catch {
    return null;
  }
}

export function choiceContent(prompt: ChoicePrompt): string {
  const parsed = parseChoice(
    `placeholder\n\n!choose ${prompt.id} ${prompt.options[0]?.id ?? ""}\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`,
  );
  if (!parsed) throw new Error("Invalid coding choice prompt");
  const lines = [prompt.title.trim(), ""];
  const example = prompt.options[0].id;
  if (letteredChoice(prompt)) {
    // Lettered options read as a list a person answers by typing the letter.
    for (const option of prompt.options) {
      lines.push(`${option.id.toUpperCase()}. ${option.label.trim()}${option.recommended === true ? " (recommended)" : ""}`);
    }
    if (prompt.allowOther) lines.push("Or answer in your own words.");
    lines.push(
      "",
      `To answer: reply to this message with a letter such as \`${example.toUpperCase()}\`${prompt.allowOther ? ", or with your own words" : ""}.`,
      `Button command, not needed when you type: \`!choose ${prompt.id} ${example}\``,
    );
    if (prompt.multiple) lines.push("For multiple answers, separate the letters with commas.");
    return `${lines.join("\n")}\n\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`;
  }
  prompt.options.forEach((option, index) => {
    lines.push(`${index + 1}. ${option.label.trim()} (\`${option.id}\`)`);
  });
  if (prompt.allowOther) lines.push(`${prompt.options.length + 1}. Other (write an answer)`);
  lines.push(
    "",
    `Reply in this thread: \`!choose ${prompt.id} ${example}\`.`,
    "For multiple answers, separate option IDs with commas. For Other, use `other: your answer` as the final option.",
  );
  return `${lines.join("\n")}\n\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`;
}

const LETTER = /^[a-h]$/;

/** True when every option id is one letter a to h, so the card and the text can show the letter. */
export function letteredChoice(prompt: Partial<Pick<ChoicePrompt, "options">> | null | undefined): boolean {
  return Array.isArray(prompt?.options) && prompt.options.length > 0 && prompt.options.every((option) => LETTER.test(option?.id));
}

const CHOICE_INSTRUCTION = /^(?:Or answer in your own words\.?$|To answer: |Button command|Reply in this thread: |For multiple answers|\d+\. Other \(write an answer\)$)/;

/**
 * The wording a person answers, from the message text above the marker: the
 * option list, the answering instructions and any line the title already
 * carries are left out. Null when nothing beyond the title remains.
 */
export function choiceQuestionText(prompt: Partial<ParsedChoice> | null | undefined): string | null {
  if (typeof prompt?.body !== "string" || typeof prompt.title !== "string" || !Array.isArray(prompt.options)) return null;
  const title = prompt.title.trim();
  const labels = new Set(prompt.options.map((option) => option.label.trim()));
  const ids = new Set(prompt.options.map((option) => option.id));
  const optionLine = (text: string) => {
    const lettered = /^[A-Ha-h][.)] (.*?)(?: \(recommended\))?$/.exec(text);
    if (lettered && labels.has(lettered[1].trim())) return true;
    const numbered = /^\d+\. .* \(`([^`]+)`\)$/.exec(text);
    return Boolean(numbered && ids.has(numbered[1]));
  };
  const lines = prompt.body.split("\n").map((line) => line.trimEnd()).filter((line) => {
    const text = line.trim();
    return !text || !(CHOICE_INSTRUCTION.test(text) || optionLine(text) || text.includes(`!choose ${prompt.id} `) || title.includes(text));
  });
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return text && text.length <= 4_000 ? text : null;
}

// State lines. The asking session reports what happened to a
// question as ordinary signed replies; each ends in a marker naming the
// question's event. The visible first line is the whole message for a person
// without the plugin, so the card only repeats it and never adds to it.
const ASK_STATES = ["answered", "passed-on", "not-passed-on", "done", "blocked", "withdrawn", "expired"] as const;
const ASK_FINAL = { answered: "Answered", withdrawn: "Withdrawn", expired: "Expired", closed: "Closed" };
const ASK_TRAILER = /(?:^|\n)<!-- enrichlayer\.ask\.(state|closed) ([0-9a-f]{64})(?: (\S+))? -->\s*$/;
const ASK_ROUND = /(?:^|\n)<!-- enrichlayer\.ask\.round ([1-9][0-9]?) -->\s*$/;

/** A state a question's asker reports, or "closed" for a closed marker alone. */
export type AskState = (typeof ASK_STATES)[number] | "closed";
/** One state line: the question it names, its state, whether that state is final, and its visible first line. */
export type AskStateReport = { questionId: string; state: AskState; final: boolean; text: string };
/** A thread message as askStateLines reads it. */
export type AskEntry = Readonly<{ id: string; author: string; content: string; at: number }>;
export type AskStateLine = AskStateReport & { id: string; at: number };

/** Reads the trailing state and closed markers of one message. A closed marker alone reads as state "closed". */
export function parseAskState(content: unknown): AskStateReport | null {
  if (typeof content !== "string") return null;
  let rest = content;
  let questionId: string | null = null;
  let state: AskState | null = null;
  let closed = false;
  for (let match = ASK_TRAILER.exec(rest); match; match = ASK_TRAILER.exec(rest)) {
    const [, kind, id, value] = match;
    if (questionId && id !== questionId) return null;
    if (kind === "state") {
      if (state || !isOneOf(ASK_STATES, value)) return null;
      state = value;
    } else {
      if (closed || value !== undefined) return null;
      closed = true;
    }
    questionId = id;
    rest = rest.slice(0, match.index);
  }
  if (!questionId) return null;
  state ??= "closed";
  const text = rest.trim().split("\n")[0].trim().slice(0, 500);
  return { questionId, state, final: Object.hasOwn(ASK_FINAL, state), text: text || askStateLabel(state) };
}

/** The badge word for a state. */
export function askStateLabel(state: string): string {
  const labels: Readonly<Record<string, string | undefined>> = { "passed-on": "Passed on", "not-passed-on": "Not passed on", done: "Done", blocked: "Blocked" };
  return isFinalState(state) ? ASK_FINAL[state]
    : labels[state] ?? "Needs an answer";
}
function isFinalState(state: string): state is keyof typeof ASK_FINAL {
  return Object.hasOwn(ASK_FINAL, state);
}

/**
 * The state lines of one question in time order. Entries are
 * `{ id, author, content, at }`; only a line signed by the question's own
 * author counts, whatever marker another signer writes.
 */
export function askStateLines(questionId: string, author: string | undefined, entries: readonly (AskEntry | null | undefined)[] | undefined): AskStateLine[] {
  if (!HEX_64.test(questionId ?? "") || typeof author !== "string" || !author) return [];
  const lines: AskStateLine[] = [];
  for (const entry of entries ?? []) {
    if (!entry || entry.author !== author || entry.id === questionId) continue;
    const parsed = parseAskState(entry.content);
    if (parsed?.questionId === questionId) lines.push({ ...parsed, id: entry.id, at: entry.at });
  }
  return lines.sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || String(a.id).localeCompare(String(b.id)));
}

/** The first final state line (answered, withdrawn, expired or closed), or null while the question is open. */
export function askFinalState(lines: readonly AskStateLine[]): AskStateLine | null {
  return lines.find((line) => line.final) ?? null;
}

/** A round summary: a top-level message ending in the round marker. */
export function parseAskRound(content: unknown): { total: number; text: string } | null {
  if (typeof content !== "string") return null;
  const match = ASK_ROUND.exec(content);
  if (!match) return null;
  return { total: Number(match[1]), text: content.slice(0, match.index).trim() };
}

/** What the card says after this viewer's click, until the asking session posts a final state line. */
export function choiceAckText(sentAt: number, now: number, delivery = "sent"): string {
  const sent = delivery === "sent";
  if (now - sentAt >= 60_000) {
    return sent ? "No reply from the asking session after 1 minute. Your answer stays in this thread."
      : "Still queued after 1 minute. The answer is not confirmed in this thread yet.";
  }
  const time = new Date(sentAt);
  const clock = `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;
  return `${sent ? "Sent" : "Queued"} ${clock}. Waiting for the asking session to pick it up`;
}

export function choiceResponse(prompt: ChoicePrompt, selected: readonly string[], other = ""): string {
  const options = [...new Set(selected)];
  if (!options.length) throw new Error("Choose at least one option");
  if (!prompt.multiple && options.length !== 1) throw new Error("Choose one option");
  const known = new Set(prompt.options.map((option) => option.id));
  const answer = options.map((option) => {
    if (option === "other" && prompt.allowOther) {
      const text = other.trim();
      if (!text) throw new Error("Write an answer for Other");
      if (text.length > 4_000) throw new Error("The Other answer is too long");
      return `other:${text}`;
    }
    if (!known.has(option)) throw new Error("Unknown choice option");
    return option;
  });
  return `!choose ${prompt.id} ${answer.join(",")}`;
}

/** A !choose reply: the prompt it answers and its answer text (option IDs, maybe other:<text>). */
export type ChoiceResponse = { promptId: string; answer: string };

export function parseChoiceResponse(content: unknown): ChoiceResponse | null {
  if (typeof content !== "string") return null;
  const match = /^!choose ([A-Za-z0-9][A-Za-z0-9._:-]{0,127}) ([\s\S]+)$/.exec(content.trim());
  if (!match || match[2].length > 4_200) return null;
  return { promptId: match[1], answer: match[2] };
}

// One thread event as the entry askStateLines reads.
export function askEntry(event: VisibleEvent): AskEntry {
  return { id: event.id, author: event.pubkey, content: event.content, at: event.created_at };
}

/** A !choose reply found in a thread: the row (or the event read as one) and its answer. */
export type ReplyRow = Readonly<{ id: string; authorId: string; signerId?: string | undefined; createdAt: number; replyParentId?: string | undefined }>;
export type FoundReply = { row: ReplyRow; response: ChoiceResponse };

/** Adds a found reply to the replies of the prompt it answers. */
export function addReply(replies: Map<string, FoundReply[]>, reply: FoundReply): void {
  if (!replies.has(reply.response.promptId)) replies.set(reply.response.promptId, []);
  replies.get(reply.response.promptId)?.push(reply);
}

/** The first reply that answers a question for someone other than its asker, with the answer's text and the message to link. */
export function submittedChoice(row: ReplyRow, prompt: ChoicePrompt, replies: readonly FoundReply[], root: string): { answer: string; messageId: string } | null {
  for (const { row: reply, response } of replies) {
    if ((reply.signerId ?? reply.authorId) === (row.signerId ?? row.authorId) || reply.createdAt < row.createdAt ||
        (reply.replyParentId && reply.replyParentId !== root && reply.replyParentId !== row.id)) continue;
    const [ids, other] = response.answer.split(/(?:^|,)other:([\s\S]*)/);
    const selected = ids ? ids.split(",") : [];
    if (other !== undefined) {
      if (!prompt.allowOther) continue;
      selected.push("other");
    }
    if (selected.length !== new Set(selected).size) continue;
    try { choiceResponse(prompt, selected, other); } catch { continue; }
    // choiceResponse above accepted every id, so each names an option.
    const answer = selected.map((id) => id === "other" && other !== undefined ? other.trim() : prompt.options.find((item) => item.id === id)?.label).join(", ");
    return { answer, messageId: reply.replyParentId === row.id ? reply.id : row.id };
  }
  return null;
}
