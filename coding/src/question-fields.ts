// What a person has entered for a form's fields so far, and what of it can be sent: the value it reads as, why it does
// not fit, and how a field's limits, its suggested answer and a recorded answer read in words.
import type { QuestionDraft } from "./questions-choices";
import { fieldFits, fitsFormat, inBounds, textLength, type AnswerValue, type FieldOption, type RecordField, type TextFormat } from "./question-record";
import { visibleText } from "./questions-protocol";

/** A field's draft: the text of a typed field, and a choice's picks and written answer. */
export type FieldDraft = QuestionDraft & { text: string };
export const EMPTY_DRAFT: FieldDraft = { text: "", selected: [], otherSelected: false, otherText: "" };
/** What a draft reads as. */
export type DraftReading = { state: "empty" } | { state: "value"; value: AnswerValue } | { state: "invalid"; problem: string };

/** The option of a required multiple choice that answers with an empty list. No real option's value is blank. */
export const NONE = "";
export const NONE_LABEL = "None of these";
/** Yes and No as options, by the values a draft holds. */
export const YES_NO = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const FORMAT_HINTS: Record<TextFormat, string> = {
  email: "An email address, such as name@example.com",
  uri: "A full address, starting with its scheme (such as https:)",
  "date-time": "A date and time with its time zone, such as 2026-01-31T09:30:00Z",
};
const FORMAT_PROBLEMS: Record<TextFormat, string> = {
  email: "This is not an email address.",
  uri: "This is not a full address: start with its scheme (such as https:) and leave out spaces.",
  "date-time": "Write the date and time like 2026-01-31T09:30:00Z, or with an offset such as +01:00.",
};

/** "3 to 10 characters", "At least 1 item", or null without bounds. */
function boundsText({ min, max }: RecordField["bounds"], unit = ""): string | null {
  const units = (count: number) => unit ? ` ${unit}${count === 1 ? "" : "s"}` : "";
  if (min !== undefined && max !== undefined) return min === max ? `Exactly ${plainNumber(min)}${units(min)}` : `${plainNumber(min)} to ${plainNumber(max)}${units(max)}`;
  if (min !== undefined) return `At least ${plainNumber(min)}${units(min)}`;
  return max === undefined ? null : `At most ${plainNumber(max)}${units(max)}`;
}
function limitsText(field: RecordField): string | null {
  const unit = field.type === "text" || field.type === "date" || field.type === "choice" && !field.multiple ? "character" : field.type === "choice" ? "answer" : "";
  return boundsText(field.bounds, unit);
}
/** What a field accepts, in words; null when there is nothing to say. */
export function fieldHint(field: RecordField): string | null {
  const limits = limitsText(field);
  switch (field.type) {
    case "number":
    case "integer": {
      const kind = field.type === "integer" ? "A whole number" : "A number";
      return limits ? `${kind}. ${limits}.` : `${kind}.`;
    }
    case "text": {
      const format = field.format && FORMAT_HINTS[field.format];
      return [format, limits].filter(Boolean).map((part) => `${part}.`).join(" ") || null;
    }
    default:
      return limits && `${limits}.`;
  }
}

/** Whether an empty list answers a field, which then needs an option that says so. */
export function takesNone(field: RecordField): boolean {
  return field.type === "choice" && field.multiple && field.required && fieldFits(field, []);
}
/** Whether a text field gets several lines: free text with no short limit, or a suggested answer that has a line break. */
export function isLongText(field: RecordField): boolean {
  return field.type === "text" && (field.format === undefined && (field.bounds.max === undefined || field.bounds.max > 200) || /[\r\n]/.test(field.suggested ?? ""));
}

/** A number as JSON writes it, without an exponent: every digit that is sent. */
export function plainNumber(value: number): string {
  const [, sign, whole, fraction = "", exponent] = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(value)) ?? [];
  if (exponent === undefined) return String(value);
  const digits = whole + fraction;
  const point = whole.length + Number(exponent);
  return sign + (point <= 0 ? `0.${"0".repeat(-point)}${digits}` : digits.padEnd(point, "0"));
}
/** A plain decimal in its one shortest form, to compare how two are written. */
function shortestDecimal(written: string): string {
  const [whole, fraction = ""] = written.replace(/^[+-]/, "").split(".");
  const shortest = `${whole.replace(/^0+/, "") || "0"}.${fraction.replace(/0+$/, "")}`;
  return written.startsWith("-") && shortest !== "0." ? `-${shortest}` : shortest;
}

function readNumber(text: string, whole: boolean): number | string {
  const written = text.trim();
  if (/^[+-]?[\d.]+[eE][+-]?\d+$/.test(written)) return "Write the number out in full, without an exponent.";
  if (!NUMBER.test(written)) return whole ? "Write a whole number, with digits only." : "Write a number, with a point for decimals.";
  const value = Number(written);
  if (!Number.isFinite(value)) return "This number is too large to send.";
  if (whole && !Number.isInteger(value)) return "Write a whole number.";
  if (shortestDecimal(written) !== shortestDecimal(plainNumber(value))) return `This number has too many digits to send exactly: it would be sent as ${plainNumber(value)}.`;
  return value;
}

/** What the draft of a field would send. Text is sent as it was written: nothing is trimmed or filled in. */
export function readDraft(field: RecordField, draft: FieldDraft): DraftReading {
  const checked = (value: AnswerValue): DraftReading => fieldFits(field, value) ? { state: "value", value }
    : { state: "invalid", problem: problemWith(field, value) };
  switch (field.type) {
    case "text":
    case "date":
      return draft.text === "" ? { state: "empty" } : checked(draft.text);
    case "number":
    case "integer": {
      if (draft.text.trim() === "") return { state: "empty" };
      const value = readNumber(draft.text, field.type === "integer");
      return typeof value === "string" ? { state: "invalid", problem: value } : checked(value);
    }
    case "boolean":
      return draft.selected.length ? checked(draft.selected[0] === "yes") : { state: "empty" };
    case "choice": {
      if (draft.otherSelected && !draft.otherText.trim()) return { state: "invalid", problem: "Write the other answer, or leave Other out." };
      const values = [...draft.selected.filter((value) => value !== NONE), ...draft.otherSelected ? [draft.otherText] : []];
      if (!values.length && !draft.selected.includes(NONE)) return { state: "empty" };
      return checked(field.multiple ? values : values[0]);
    }
  }
}
function problemWith(field: RecordField, value: AnswerValue): string {
  const size = typeof value === "number" ? value : Array.isArray(value) ? value.length : typeof value === "string" ? textLength(value) : 0;
  if (field.type === "text" && typeof value === "string" && !fitsFormat(value, field.format) && field.format) return FORMAT_PROBLEMS[field.format];
  if (!inBounds(size, field.bounds)) return `This does not fit. ${limitsText(field)}.`;
  return field.type === "date" ? "This is not a date in the calendar." : "This answer does not fit the question.";
}

/** The draft that holds a field's suggested answer, or null when it suggests nothing to use. */
export function suggestedDraft(field: RecordField): FieldDraft | null {
  const { suggested } = field;
  if (suggested === undefined || suggested === "") return null;
  if (typeof suggested === "boolean") return { ...EMPTY_DRAFT, selected: [suggested ? "yes" : "no"] };
  if (field.type !== "choice") return { ...EMPTY_DRAFT, text: typeof suggested === "number" ? plainNumber(suggested) : String(suggested) };
  const values = Array.isArray(suggested) ? suggested : [String(suggested)];
  if (!values.length) return takesNone(field) ? { ...EMPTY_DRAFT, selected: [NONE] } : null;
  const known = values.filter((value) => field.options.some((option) => option.value === value));
  const other = values.find((value) => !known.includes(value));
  return { ...EMPTY_DRAFT, selected: [...new Set(known)], otherSelected: other !== undefined, otherText: other ?? "" };
}

/** Text as it looks once drawn: runs of white space are one space there, and none at the ends. */
const looks = (text: string) => visibleText(text).normalize("NFC").replace(/\s+/g, " ").trim();
/** An option's label as the card shows it, with its value where another choice of the field looks the same. */
export function optionName(field: Extract<RecordField, { type: "choice" }>, option: FieldOption): string {
  const others = [...field.options.filter((other) => other !== option).map((other) => other.label), NONE_LABEL, "Other…"];
  const label = visibleText(option.label);
  return others.some((other) => looks(other) === looks(option.label)) ? `${label} ("${visibleText(option.value)}")` : label;
}
/** An answer's parts as a person reads them: an option by its name, a written answer marked as Other. */
export function answerParts(field: RecordField, value: AnswerValue | undefined): string[] {
  if (value === undefined) return ["Left empty"];
  if (typeof value === "boolean") return [value ? "Yes" : "No"];
  if (field.type !== "choice") return [value === "" ? "Empty text" : typeof value === "number" ? plainNumber(value) : visibleText(String(value))];
  const values = Array.isArray(value) ? value : [String(value)];
  if (!values.length) return ["None"];
  return values.map((item) => {
    const option = field.options.find((candidate) => candidate.value === item);
    return option ? optionName(field, option) : `Other: ${visibleText(item)}`;
  });
}
