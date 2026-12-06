// Visual feedback: a reviewer's pins and finding responses on one capture run, saved as a signed message in the
// review's channel (draft or submit) and accepted only from an authorized reviewer of that exact captured head.
import { REVIEW_PROTOCOL, cleanFrame, field, frameKey, isObject } from "./protocol";
import type {
  Disposition, EventInput, FeedbackAction, FeedbackContext, FeedbackSubmission, FeedbackVerdict, Frame, PinKind, Shot,
  SignedEvent, VisualFeedback, VisualReviewDocument,
} from "./types";

export const VISUAL_FEEDBACK = "visual-feedback";
const FEEDBACK_KIND = "enrichlayer.visual-feedback";
const VERDICTS2: readonly FeedbackVerdict[] = ["comment", "approve", "request-changes"];
export const DISPOSITIONS = Object.freeze<Record<Disposition, string>>({ agree: "Fix this", dismiss: "Not an issue", override: "Defer to issue", elaborate: "Needs clarification" });
export const PIN_KINDS = Object.freeze<PinKind[]>(["fix", "question", "praise"]);
const ID = /^[a-f0-9]{64}$/;
const actions: readonly FeedbackAction[] = ["draft", "submit"];
const tags = (event: SignedEvent, key: string, marker?: string) => event.tags.filter((t) => Array.isArray(t) && t[0] === key && (!marker || t[3] === marker));
const exact = (event: SignedEvent, key: string, expected: string | null | undefined, marker?: string) => {
  const matches = tags(event, key, marker);
  return matches.length === 1 && matches[0][1] === expected;
};
const check: (ok: unknown, message: string) => asserts ok = (ok, message) => {
  if (!ok) throw new Error(message);
};
const shortText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const unit = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
/** Whether `value` is one of `list` (Array#includes, as a type guard). */
const oneOf = <T>(list: readonly T[], value: unknown): value is T => list.some((entry) => entry === value);
/** A disposition's name (a key of DISPOSITIONS). */
export const isDisposition = (value: unknown): value is Disposition => typeof value === "string" && Object.hasOwn(DISPOSITIONS, value);
export const isPinKind = (value: unknown): value is PinKind => oneOf(PIN_KINDS, value);
export const emptyVisualFeedback = (): VisualFeedback => ({ version: 1, kind: FEEDBACK_KIND, verdict: "comment", summary: "", pins: [], findingResponses: [] });
export const findingKey = (frame: Frame, index: unknown) => JSON.stringify([frameKey(frame), index]);
export function validDeferral(note: unknown): note is string {
  return shortText(note, 4e3) && /\b[A-Z][A-Z0-9]+-\d+\b/.test(note) && note.replace(/\b[A-Z][A-Z0-9]+-\d+\b/g, "").replace(/^[-—:\s]+/, "").trim().length >= 5;
}
function validateFeedback(value: unknown, document: VisualReviewDocument): VisualFeedback {
  check(isObject(value) && value.version === 1 && value.kind === FEEDBACK_KIND && oneOf(VERDICTS2, value.verdict) && shortText(value.summary, 4e3), "Invalid feedback summary or verdict.");
  check(Array.isArray(value.pins) && value.pins.length <= 200 && Array.isArray(value.findingResponses) && value.findingResponses.length <= 500, "Too many feedback entries.");
  const shots = new Map<string, Shot | null>();
  const shotIds = new Set<string>(), repeatedIds = new Set<string>();
  for (const shot of document.shots) {
    const key = frameKey(shot.frame);
    shots.set(key, shots.has(key) ? null : shot);
    if (shot.shotId && shotIds.has(shot.shotId)) repeatedIds.add(shot.shotId);
    if (shot.shotId) shotIds.add(shot.shotId);
  }
  function anchor(entry: unknown) {
    const frame = cleanFrame(field(entry, "frame"));
    const shot = frame && shots.get(frameKey(frame));
    const shotId = field(entry, "shotId");
    check(shot && !(shot.shotId !== undefined && repeatedIds.has(shot.shotId)) && (shotId === void 0 || shotId === shot.shotId), "Feedback does not match a unique captured frame.");
    return { shot, fields: { ...shot.shotId ? { shotId: shot.shotId } : {}, frame } };
  }
  const pinIds = new Set<string>();
  const pins = value.pins.map((pin) => {
    const { fields } = anchor(pin);
    // anchor read the pin's frame, so the pin is an object.
    const x = field(field(pin, "region"), "x"), y = field(field(pin, "region"), "y");
    check(
      isObject(pin) && typeof pin.id === "string" && /^[\w.-]{1,128}$/.test(pin.id) && !pinIds.has(pin.id) && isPinKind(pin.kind) && shortText(pin.comment, 4e3) && pin.comment.trim() && unit(x) && unit(y),
      "A pin needs a unique ID, a position on the image, and a comment."
    );
    pinIds.add(pin.id);
    return { ...fields, id: pin.id, kind: pin.kind, comment: pin.comment.trim(), region: { x, y } };
  });
  const answerIds = new Set<string>();
  const findingResponses = value.findingResponses.map((entry) => {
    const { shot, fields } = anchor(entry);
    const findingIndex = field(entry, "findingIndex");
    const key = findingKey(shot.frame, findingIndex);
    // anchor read the entry's frame, so the entry is an object.
    check(isObject(entry) && typeof findingIndex === "number" && Number.isInteger(findingIndex) && findingIndex >= 0 && findingIndex < shot.findings.length && !answerIds.has(key) && isDisposition(entry.disposition) && (entry.note === void 0 || shortText(entry.note, 4e3)), "Invalid or duplicate finding response.");
    check(entry.disposition !== "override" || validDeferral(entry.note), "Deferral needs a Linear issue and rationale.");
    answerIds.add(key);
    return { ...fields, findingIndex, disposition: entry.disposition, ...entry.note?.trim() ? { note: entry.note.trim() } : {} };
  });
  return { version: 1, kind: FEEDBACK_KIND, verdict: value.verdict, summary: value.summary.trim(), pins, findingResponses };
}
export function visualFeedbackInput(context: FeedbackContext, signer: string | undefined, action: unknown, value: unknown): EventInput {
  const { review, run, document, actors } = context;
  check(ID.test(review.id) && ID.test(run.id) && review.commit === run.commit && run.commit === document.change.commit && signer !== undefined && actors.has(signer) && oneOf(actions, action), "Only an authorized reviewer of this exact captured head can save feedback.");
  const feedback = validateFeedback(value, document);
  const content = JSON.stringify(feedback);
  check(new TextEncoder().encode(content).length <= 6e4, "Feedback exceeds the Buzz message size. Shorten the notes.");
  return { kind: 9, tags: [
    ["h", review.channelId],
    ["e", review.id, "", "review"],
    ["e", run.id, "", "visual-run"],
    ["a", review.repoAddress],
    ["c", review.commit],
    ["t", REVIEW_PROTOCOL],
    ["t", VISUAL_FEEDBACK],
    ["feedback-action", action]
  ], content };
}
export function feedbackInThread(event: SignedEvent, threadId: string) {
  return ID.test(threadId) && exact(event, "e", threadId, "root") && exact(event, "e", threadId, "reply");
}
export function parseVisualFeedbackEvent(event: SignedEvent | null | undefined, context: FeedbackContext): FeedbackSubmission | null {
  const { review, run, threadId } = context;
  if (event?.kind !== 9 || !ID.test(event.id) || !ID.test(event.pubkey) || !Number.isSafeInteger(event.created_at) || !Array.isArray(event.tags) || !shortText(event.content, 6e4) || event.pending || event.delivery && !["seen", "accepted"].includes(event.delivery) || event.audience === "agents" || tags(event, "audience").some((t) => t[1] === "agents") || !exact(event, "h", review.channelId) || !exact(event, "a", review.repoAddress) || !exact(event, "c", review.commit) || !exact(event, "e", review.id, "review") || !exact(event, "e", run.id, "visual-run") || threadId && !feedbackInThread(event, threadId)) return null;
  const roles = tags(event, "t").map((t) => t[1]);
  const action = tags(event, "feedback-action")[0]?.[1];
  // Another action fails visualFeedbackInput's check below, which also answers null.
  if (roles.length !== 2 || !roles.includes(REVIEW_PROTOCOL) || !roles.includes(VISUAL_FEEDBACK) || !exact(event, "feedback-action", action) || !oneOf(actions, action)) return null;
  try {
    const input = visualFeedbackInput(context, event.pubkey, action, JSON.parse(event.content));
    // Untyped boundary: input.content is the JSON text of the VisualFeedback validateFeedback returned.
    return { id: event.id, signer: event.pubkey, createdAt: event.created_at, action, feedback: JSON.parse(input.content) as VisualFeedback };
  } catch {
    return null;
  }
}
