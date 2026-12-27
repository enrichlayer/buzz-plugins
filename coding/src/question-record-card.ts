// The card of a version 2 question: a form of typed fields, or a link to agree to. Only the agent's owner gets controls,
// and an answer or a decline publishes the next revision of the record. What was entered stays while the question is
// open, whatever anyone else adds to the record. The look and the keys are those of the shared question's card.
import type * as ReactNamespace from "react";
import type { ComponentType, CSSProperties, KeyboardEvent, ReactNode } from "react";
import { errorMessageOr } from "./json";
import { createLinkProblems } from "./link-problems";
import { dropHeldKey, dropRepeatedClick } from "./one-press";
import type { QuestionControls } from "./question-controls";
import { createDrafts, type Drafts } from "./question-drafts";
import { EMPTY_DRAFT, NONE, NONE_LABEL, YES_NO, answerParts, fieldHint, isLongText, optionName, readDraft, suggestedDraft, takesNone, type FieldDraft } from "./question-fields";
import {
  TOO_LARGE,
  buildRecordAnswer,
  buildRecordDecline,
  fitsOutbox,
  resolveQuestionRecord,
  writtenAuthority,
  type AnswerValue,
  type Closure,
  type QuestionRecord,
  type RecordAnswer,
  type RecordField,
  type RecordLink,
  type RecordResolution,
  type UnavailableReason,
} from "./question-record";
import { OUTGOING_TEXT, failureText, type Outgoing } from "./question-sends";
import type { QuestionCardProps } from "./questions-card";
import { createAnswerChoices, type ChoiceOption } from "./questions-choices";
import { isArtifactConflict, visibleText } from "./questions-protocol";
import { createQuestionTabs } from "./questions-tabs";

export type RecordCardProps = Pick<QuestionCardProps, "viewer" | "artifact" | "publish" | "reload"> & {
  /** Why the latest state could not be read, when it could not. */
  problem?: string;
  /** What became of the answer this person last sent. */
  outgoing: Outgoing;
};
type OpenRecord = Extract<RecordResolution, { state: "open" }>;
type SettledRecord = Exclude<RecordResolution, { state: "open" | "unavailable" }>;
/** Where the focus goes after a change: on to the next field, or back to this one when its button went away. */
type Focus = "next" | "field";
/** What an open question's controls do. off: an answer is being sent, or may still arrive, so nothing else can be sent. */
type Actions = { off: boolean; sending: boolean; send(answer: RecordAnswer): void; decline(): void };

const UNAVAILABLE: Record<UnavailableReason, string> = {
  record: "Its record is not one this version of Coding controls can show safely.",
  history: "Its full history could not be read, so its state is not known.",
  title: "It was answered after its title was changed, so that answer does not count.",
};
const CLOSED: Record<Closure, string> = {
  expired: "It expired before it was answered.",
  stopped: "The agent stopped before it was answered.",
  withdrawn: "The agent withdrew it.",
  replied: "The agent went on from a reply in the thread.",
  stale: "It is out of date: the agent no longer needs this answer.",
};

const CARD: CSSProperties = { maxWidth: 640, minWidth: 0, overflowWrap: "anywhere" };
const VERBATIM: CSSProperties = { whiteSpace: "pre-wrap" };
const ROW: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 12 };
const ACTIONS: CSSProperties = { ...ROW, justifyContent: "flex-end", marginTop: 16 };
const KEYS: CSSProperties = { flex: "1 1 240px", color: "var(--text-subtle)", fontSize: ".75rem" };
const LINK: CSSProperties = { color: "var(--text-link)", fontWeight: 600 };
/** Where a link opens: Buzz hands a click on such a link to the system browser, and gives a plugin no result. */
const NEW_PAGE = { target: "_blank", rel: "noopener noreferrer" };
const NOT_OPENED = "Buzz does not say whether the page opened. If it did not, use Open link.";

export function createRecordCard(React: typeof ReactNamespace, { icon, controls }: { icon?: ComponentType; controls: QuestionControls }) {
  const h = React.createElement;
  const { TextControl, ActionButton } = controls;
  const AnswerChoices = createAnswerChoices(React);
  const QuestionTabs = createQuestionTabs(React);
  const useDrafts = createDrafts<FieldDraft>(React);
  const linkProblems = createLinkProblems(React);

  /** The card's own look. Buzz's buttons stay outside it, as its rules restyle every button inside. */
  function Look({ children }: { children?: ReactNode }) {
    return h("div", { "data-el-choice": "" }, children);
  }
  function Message({ record, title }: { record: QuestionRecord; title: string | null }) {
    // A long request reads as text under the question's title.
    if (record.message.length <= 160) return h("div", { className: "el-choice-title", style: VERBATIM }, icon ? h(icon) : null, visibleText(record.message));
    return h(React.Fragment, null, h("div", { className: "el-choice-title" }, icon ? h(icon) : null, visibleText(title ?? "Question")), h("div", { className: "el-choice-body" }, visibleText(record.message)));
  }
  function LinkAddress({ link, open }: { link: RecordLink; open: boolean }) {
    const written = writtenAuthority(link.url).toLowerCase().replace(/:443$/, "");
    return h(React.Fragment, null,
      h("dl", { className: "el-choice-answers" },
        h("div", null, h("dt", null, "Address"), h("dd", null, h("bdo", { dir: "ltr", "data-el-link-address": "" }, link.url))),
        h("div", null, h("dt", null, "Goes to"), h("dd", null, h("strong", { "data-el-link-host": "" }, link.host)))),
      written === link.host ? null : h("p", { role: "note" }, "The address is written differently from the site it goes to. Check the site above before you open it."),
      open ? h("p", null, h("a", { ...NEW_PAGE, href: link.url, style: LINK }, "Open link")) : null);
  }

  /** The input, choices or date of one field, with what it accepts and what is wrong with what was entered. */
  function FieldPanel({ field, draft, disabled, onDraft }: { field: RecordField; draft: FieldDraft; disabled: boolean; onDraft(next: FieldDraft, focus?: Focus): void }) {
    const hintId = React.useId();
    const label = visibleText(field.label);
    const reading = readDraft(field, draft);
    const hint = fieldHint(field);
    const suggestion = suggestedDraft(field);
    const suggested = suggestion && readDraft(field, suggestion);
    // A suggestion in use whose hidden characters the input cannot show stays readable next to it.
    const entered = draft.otherSelected ? draft.otherText : draft.text;
    const hidesText = entered !== "" && entered === (suggestion?.otherText || suggestion?.text) && visibleText(entered) !== entered;
    const multiple = field.type === "choice" && field.multiple;
    const options: ChoiceOption[] | null = field.type === "boolean" ? YES_NO.map((option) => ({ ...option, description: null, preview: null }))
      : field.type === "choice" ? [...field.options.map((option) => ({ value: option.value, label: optionName(field, option), description: visibleText(option.description ?? "") || null, preview: null })),
        ...takesNone(field) ? [{ value: NONE, label: NONE_LABEL, description: null, preview: null }] : []] : null;
    const pick = (key: string) => {
      const on = !draft.selected.includes(key);
      if (!multiple) return onDraft({ ...draft, selected: on ? [key] : [], otherSelected: false }, on ? "next" : undefined);
      const others = key === NONE ? [] : draft.selected.filter((value) => value !== key && value !== NONE);
      onDraft({ ...draft, selected: on ? [...others, key] : others, otherSelected: key !== NONE && draft.otherSelected });
    };
    const chooseWritten = (on: boolean) => onDraft({ ...draft, selected: multiple ? draft.selected.filter((value) => value !== NONE) : [], otherSelected: on });
    return h(React.Fragment, null,
      h(Look, null,
        h("div", { className: "el-choice-title", style: VERBATIM }, label),
        field.required ? null : h("span", { className: "el-choice-badge" }, "Optional"),
        field.description ? h("div", { className: "el-choice-body" }, visibleText(field.description)) : null,
        options ? h(AnswerChoices, {
          question: { id: field.id, header: label, question: label, multiSelect: multiple, allowOther: field.type === "choice" && field.allowOther, options },
          draft, disabled, groupLabel: label, onPick: pick, onChooseWritten: chooseWritten,
          onWrite: (text) => onDraft({ ...draft, otherSelected: true, otherText: text }),
        }) : h("div", { style: { marginTop: 12 } }, h(TextControl, {
          kind: field.type === "date" ? "date" : isLongText(field) ? "lines" : "line",
          label: field.required ? label : `${label} (optional)`, value: draft.text, disabled, describedBy: hintId,
          onChange: (text) => onDraft({ ...draft, text }),
        })),
        h("div", { id: hintId },
          field.type === "date" ? h("p", { role: "status", "data-el-date-state": draft.text ? "set" : "empty" }, draft.text ? `Date: ${draft.text}` : "No date chosen") : null,
          hint ? h("p", null, hint) : null),
        reading.state === "invalid" ? h("p", { role: "alert" }, reading.problem) : null),
      field.type === "date" && draft.text ? h("div", { style: ROW }, h(ActionButton, { disabled, onClick: () => onDraft(EMPTY_DRAFT, "field") }, "Clear date")) : null,
      suggestion && suggested?.state === "value" && (reading.state === "empty" || hidesText) ? h("div", { style: ROW },
        h(Look, null, h("p", { style: { ...VERBATIM, margin: 0 } }, `Suggested: ${shorten(answerParts(field, suggested.value).join(", "))}`)),
        reading.state === "empty" ? h(ActionButton, { disabled, onClick: () => onDraft(suggestion, "field") }, "Use suggestion") : null) : null);
  }

  function OpenForm({ fields, drafts, onDraft, off, sending, send, decline, heading, notice }: Actions & {
    fields: RecordField[]; drafts: Drafts<FieldDraft>; onDraft(id: string, draft: FieldDraft): void; heading: ReactNode; notice: ReactNode;
  }) {
    const controlId = React.useId();
    const [active, setActive] = React.useState(0);
    const panel = React.useRef<HTMLElement>(null);
    const focusField = React.useRef(false);
    React.useEffect(() => {
      if (!focusField.current) return;
      focusField.current = false;
      firstControl()?.focus();
    }, [active, drafts]);
    const field = fields[active];
    const draftOf = (item: RecordField) => drafts[item.id] ?? EMPTY_DRAFT;
    const readings = fields.map((item) => ({ field: item, reading: readDraft(item, draftOf(item)) }));
    const missing = readings.filter(({ field: item, reading }) => reading.state === "invalid" || reading.state === "empty" && item.required);
    const rows = () => [...panel.current?.querySelectorAll<HTMLElement>("[data-question-option]") ?? []];
    const firstControl = () => rows().find((row) => row.getAttribute("aria-checked") === "true") ?? rows()[0] ??
      panel.current?.querySelector<HTMLElement>("input, textarea");
    const goTo = (index: number) => {
      setActive(index);
      focusField.current = true;
    };
    const setDraft = (next: FieldDraft, focus?: Focus) => {
      onDraft(field.id, next);
      // As on today's card, picking the one answer of a question moves on to the next.
      if (focus === "next" && active < fields.length - 1) goTo(active + 1);
      else if (focus === "field") focusField.current = true;
    };
    const submit = () => {
      if (off || missing.length) return;
      send(Object.fromEntries(readings.flatMap(({ field: item, reading }): [string, AnswerValue][] => reading.state === "value" ? [[item.id, reading.value]] : [])));
    };
    /** Tab goes through a field's own controls (its choices as one), then to the next field. */
    const moveByTab = (event: KeyboardEvent<HTMLElement>, target: HTMLElement) => {
      const back = event.shiftKey;
      const choices = rows();
      const stops = [...panel.current?.querySelectorAll<HTMLElement>("input, textarea, button:not([data-question-option])") ?? []];
      const inChoices = choices.includes(target);
      // Within a field the written answer and the buttons come after the choices.
      const at = inChoices ? -1 : stops.indexOf(target);
      const next = back ? inChoices ? undefined : stops[at - 1] ?? (choices.length ? firstControl() : undefined) : stops[at + 1];
      if (next) {
        event.preventDefault();
        next.focus();
        return;
      }
      const index = active + (back ? -1 : 1);
      if (index < 0 || index >= fields.length) return;
      event.preventDefault();
      goTo(index);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
      if (dropHeldKey(event) || off || event.altKey) return;
      // A keydown in the card targets an element in it (the DOM types any event's target as EventTarget).
      const target = event.target as HTMLElement;
      const inPanel = Boolean(panel.current?.contains(target));
      if (target.getAttribute("role") === "tab" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? fields.length - 1 : (active + (event.key === "ArrowRight" ? 1 : -1) + fields.length) % fields.length;
        setActive(next);
        target.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
        return;
      }
      if (!inPanel) return;
      if (event.key === "Enter") {
        if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          submit();
        }
        return;
      }
      if (event.metaKey || event.ctrlKey) return;
      if (event.key === "Tab") {
        if (fields.length > 1) moveByTab(event, target);
        return;
      }
      if (["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      const choices = rows();
      if (/^[1-9]$/.test(event.key) && choices[Number(event.key) - 1]) {
        event.preventDefault();
        choices[Number(event.key) - 1].click();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      const row = step && choices.includes(target) ? choices[choices.indexOf(target) + step] : undefined;
      if (row) {
        event.preventDefault();
        row.focus();
      }
    };
    const keys = [field.type === "choice" || field.type === "boolean" ? "Number keys pick" : null, fields.length > 1 ? "Tab changes question" : null, "Ctrl/⌘+Enter sends"];
    return h("article", { "data-el-question-record": "open", "aria-label": "Question for you", style: CARD, onKeyDown, onClickCapture: dropRepeatedClick },
      h(Look, null, heading, fields.length > 1 ? h("div", { style: { marginTop: 12 } }, h(QuestionTabs, {
        tabs: readings.map(({ field: item, reading }) => ({ id: item.id, header: visibleText(item.label), answered: reading.state === "value" })),
        active, disabled: off, controlId, onSelect: goTo })) : null),
      h("section", { ref: panel, id: `${controlId}-panel`, style: { marginTop: 12 }, role: fields.length > 1 ? "tabpanel" : undefined,
        "aria-labelledby": fields.length > 1 ? `${controlId}-tab-${active}` : undefined, "aria-label": fields.length > 1 ? undefined : visibleText(field.label) },
        h(FieldPanel, { key: field.id, field, draft: draftOf(field), disabled: off, onDraft: setDraft })),
      h(Look, null, !off && fields.length > 1 && missing.length ? h("p", { role: "status" }, `Still to answer: ${missing.map(({ field: item }) => visibleText(item.label)).join(", ")}`) : null, notice),
      h("div", { style: ACTIONS }, h("span", { style: KEYS }, keys.filter(Boolean).join(" · ")),
        h(ActionButton, { disabled: off, onClick: decline }, "Decline"),
        h(ActionButton, { primary: true, disabled: off || missing.length > 0, onClick: submit }, sending ? "Sending…" : "Send answer")));
  }

  /**
   * An open link. Its main button opens the page and then answers; once pressed, or while an answer is on its way, Open
   * link only opens the page. The button is Buzz's own, which cannot be a link, so it presses the card's hidden one.
   */
  function OpenLink({ link, pressed, first, off, sending, send, decline, heading, notice }: Actions & {
    link: RecordLink; pressed: boolean; first(): boolean; heading: ReactNode; notice: ReactNode;
  }) {
    const page = React.useRef<HTMLAnchorElement>(null);
    const onlyOpens = off || pressed;
    const open = () => {
      // A press from before this card was drawn again, here or on another card of this question, has done both already.
      if (!page.current || !onlyOpens && !first()) return;
      page.current.click();
      // The click has handed the page over by now: the answer comes second.
      if (!onlyOpens) send({});
    };
    return h("article", { "data-el-question-record": "open", "aria-label": "Link for you", style: CARD, onClickCapture: dropRepeatedClick, onKeyDown: dropHeldKey },
      h(Look, null, heading, h(LinkAddress, { link, open: false }),
        h("p", null, "Open link opens the page in your browser and tells the agent that you agree to open it, not that you finished anything there."), notice,
        pressed ? h("p", { role: "status" }, off ? NOT_OPENED : `Your answer was not saved. Send answer sends it without opening the page again. ${NOT_OPENED}`) : null),
      h("a", { ...NEW_PAGE, ref: page, href: link.url, hidden: true, tabIndex: -1 }),
      h("div", { style: ACTIONS },
        h(ActionButton, { disabled: off, onClick: decline }, "Decline"),
        h(ActionButton, { primary: !onlyOpens, onClick: open }, "Open link"),
        sending || pressed && !off ? h(ActionButton, { primary: true, disabled: off, onClick: () => send({}) }, sending ? "Sending…" : "Send answer") : null));
  }

  /** An open question as everyone but the owner sees it: what is asked, without a control. */
  function WaitingQuestion({ record, heading, children }: { record: QuestionRecord; heading: ReactNode; children?: ReactNode }) {
    return h("article", { "data-el-choice": "", "data-el-question-record": "waiting", "aria-label": "Question for the agent's owner" },
      heading,
      record.link ? h(LinkAddress, { link: record.link, open: false }) : h("ul", null, record.fields.map((field) =>
        h("li", { key: field.id }, visibleText(field.label), field.required ? "" : " (optional)", field.type === "choice" ? `: ${field.options.map((option) => optionName(field, option)).join(", ")}` : ""))),
      children);
  }

  function SettledQuestion({ resolution, viewer, lostRace, pressed, heading, focusRef }: {
    resolution: SettledRecord; viewer: string | undefined; lostRace: boolean; pressed: boolean; heading: ReactNode; focusRef: ReactNamespace.RefObject<HTMLParagraphElement | null>;
  }) {
    const { record, state } = resolution;
    const owner = record.owner === viewer ? "you" : `${record.owner.slice(0, 8)}…`;
    const did = state === "cancelled" ? "Question cancelled"
      : `${lostRace ? "Already " : ""}${state === "declined" ? "declined" : record.link ? "agreed" : "answered"} by ${owner}${resolution.typed ? ", by typing" : ""}`;
    const opens = record.link !== null && state === "answered" && record.owner === viewer;
    // The second click of the double click that answered lands on this card.
    return h("article", { "data-el-choice": "", "data-el-question-record": state, onClickCapture: dropRepeatedClick, onKeyDown: dropHeldKey },
      h("p", { role: "status", tabIndex: -1, ref: focusRef, className: "el-choice-title" }, did[0].toUpperCase() + did.slice(1)),
      state === "cancelled" ? h("p", null, CLOSED[resolution.closure]) : null,
      lostRace ? h("p", { role: "status" }, state === "cancelled" ? "Your answer was not accepted; the question was closed first." : "Your answer was not accepted; this answer won the race.") : null,
      heading,
      record.link ? h(React.Fragment, null, h(LinkAddress, { link: record.link, open: opens }), opens && pressed ? h("p", null, NOT_OPENED) : null)
        : state === "answered" ? h("dl", { className: "el-choice-answers" }, record.fields.map((field) => h("div", { key: field.id },
          h("dt", null, visibleText(field.label)),
          h("dd", { style: VERBATIM }, answerParts(field, Object.hasOwn(resolution.answer, field.id) ? resolution.answer[field.id] : undefined).map((part, index) =>
            h("span", { key: index }, part)))))) : null);
  }

  return function RecordCard({ viewer, artifact, publish, reload, problem, outgoing }: RecordCardProps) {
    const resolution = React.useMemo(() => resolveQuestionRecord(artifact), [artifact]);
    const [sending, setSending] = React.useState(false);
    const [error, setError] = React.useState("");
    const [lostRace, setLostRace] = React.useState(false);
    const settled = resolution.state !== "open" && resolution.state !== "unavailable";
    // An unavailable question may be read whole again: what was typed for it stays.
    const key = "creation" in resolution ? `${viewer}/${resolution.creation.id}` : null;
    const [drafts, setDraft] = useDrafts(key, "", settled);
    // Why the answer Open link sent was not saved, on every card of the question; undefined until it was pressed.
    const linkProblem = linkProblems.useProblem(key);
    const pressed = linkProblem !== undefined;
    const busy = React.useRef(false);
    const submitted = React.useRef(false);
    const settledRef = React.useRef<HTMLParagraphElement>(null);
    React.useEffect(() => {
      if (submitted.current && resolution.state !== "open") settledRef.current?.focus();
    }, [resolution.state]);

    const waiting = sending ? null : outgoing.state;
    React.useEffect(() => {
      // What became of the answer replaces the reason the card stopped waiting for it.
      if (waiting) setError("");
    }, [waiting]);

    /** Publishes the owner's settlement of an open question, under the title it was created with. fail is told why it was not saved. */
    async function settle({ record, creation, head }: OpenRecord, content: string, fail: (problem: string) => void = setError) {
      if (busy.current || outgoing.state || viewer !== record.owner) return;
      const base = { ...head, title: creation.title };
      if (!fitsOutbox(base, content)) {
        fail(TOO_LARGE);
        return;
      }
      busy.current = true;
      submitted.current = true;
      setSending(true);
      setError("");
      let sent = false;
      try {
        await publish(base, content);
        sent = true;
        const latest = resolveQuestionRecord(await reload(head.d));
        // Whatever the relay accepted, the first valid settlement in the chain is the one that counts.
        if (latest.state !== "open" && latest.state !== "unavailable" && latest.revision.content !== content) setLostRace(true);
      } catch (cause) {
        // A read that failed after the relay took the answer is tried again (outgoing).
        if (sent) return;
        if (!isArtifactConflict(cause)) fail(errorMessageOr(cause, "Could not send this answer."));
        else await afterConflict(head.d, fail);
      } finally {
        busy.current = false;
        setSending(false);
      }
    }
    async function afterConflict(d: string, fail: (problem: string) => void) {
      try {
        const latest = resolveQuestionRecord(await reload(d));
        if (latest.state === "open") fail("Another change to this question was saved first. It still waits for you, and what you entered is still here: send it again.");
        else if (latest.state !== "unavailable") setLostRace(true);
      } catch {
        fail("Another change to this question was saved first, and reading it failed. Try again.");
      }
    }

    const heading = resolution.record ? h(Message, { record: resolution.record, title: "creation" in resolution ? resolution.creation.title : "Question" }) : null;
    if (resolution.state === "unavailable") {
      return h("article", { "data-el-choice": "", "data-el-question-record": "unavailable" },
        h("p", { role: "status", className: "el-choice-title" }, icon && !heading ? h(icon) : null, "Question unavailable"),
        h("p", null, `${UNAVAILABLE[resolution.reason]} Reply in the thread instead.`),
        heading);
    }
    if (resolution.state !== "open") return h(SettledQuestion, { resolution, viewer, lostRace, pressed, heading, focusRef: settledRef });
    const { record } = resolution;
    if (viewer !== record.owner || resolution.full) {
      return h(WaitingQuestion, { record, heading }, h("p", { role: "status" }, viewer !== record.owner ? "Waiting for the agent's owner to answer."
        : "This question has too many changes to take an answer here. Reply in the thread instead."));
    }
    const alert = error || (outgoing.failure === null ? "" : failureText(outgoing.failure)) || (sending ? "" : linkProblem) || (problem ? `Could not read the latest state of this question: ${problem}` : "");
    const notice = waiting ? h("p", { role: "status", "data-el-outgoing": waiting }, OUTGOING_TEXT[waiting]) : alert ? h("p", { role: "alert" }, alert) : null;
    const actions: Actions = { off: sending || waiting !== null, sending,
      send: (answer) => void settle(resolution, buildRecordAnswer(record, answer)), decline: () => void settle(resolution, buildRecordDecline(record)) };
    if (!record.link) return h(OpenForm, { ...actions, fields: record.fields, heading, notice, drafts, onDraft: setDraft });
    const send = (answer: RecordAnswer) => {
      linkProblems.set(key, "");
      void settle(resolution, buildRecordAnswer(record, answer), (reason) => linkProblems.set(key, reason));
    };
    return h(OpenLink, { ...actions, send, link: record.link, pressed, first: () => !busy.current && linkProblems.current(key) === undefined, heading, notice });
  };
}

function shorten(text: string): string {
  const characters = [...text];
  return characters.length > 200 ? `${characters.slice(0, 200).join("")}…` : text;
}
