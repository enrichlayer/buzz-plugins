// A shared question's card (formerly the generated shared/questions block, card.js): the question and its choices,
// tabs for several questions, a permission's tool request, and the recorded answer once there is one. Answering
// publishes the next revision of the question's artifact; a conflict means another answer won the race.
import type * as ReactNamespace from "react";
import type { ComponentType, KeyboardEvent, ReactElement } from "react";
import { errorMessageOr } from "./json";
import { createAnswerChoices, operatorOptionText, type QuestionDraft } from "./questions-choices";
import {
  buildAnsweredContent,
  isArtifactConflict,
  isValidQuestionAnswer,
  operatorDisplayState,
  resolvedArtifactPrompt,
  typedReplyAuthor,
  type ArtifactRevision,
  type OperatorStateLine,
  type PromptAnswer,
  type PromptArtifact,
  type PromptQuestion,
} from "./questions-protocol";
import { questionCardStyles } from "./questions-styles";

/** An artifact the card can show: one with a current head. */
export type HeadedArtifact = PromptArtifact & { head: ArtifactRevision };
/** Whether an artifact has a current head, as the card needs. */
export function hasHead(artifact: PromptArtifact): artifact is HeadedArtifact {
  return Boolean(artifact.head);
}
export type QuestionCardOptions = { styles?: string; icon?: ComponentType };
export type QuestionCardProps = {
  viewer: string | undefined;
  artifact: HeadedArtifact;
  /** Publishes the next revision after `head` with `content`. */
  publish(head: ArtifactRevision, content: string): Promise<unknown>;
  /** Reads the artifact `d` again. */
  reload(d: string): Promise<PromptArtifact>;
  inRound?: boolean | undefined;
  onStateChange?: ((state: string | undefined) => void) | undefined;
};

export function createQuestionCard(React: typeof ReactNamespace, { styles = questionCardStyles, icon }: QuestionCardOptions = {}): (props: QuestionCardProps) => ReactElement {
  const h = React.createElement;
  const AnswerChoices = createAnswerChoices(React);
  function Progress({ lines }: { lines: readonly OperatorStateLine[] }) {
    return h(
      "details",
      { className: "el-operator-details" },
      h("summary", null, "Session updates"),
      lines.map((line) => h("p", { key: line.id }, line.text))
    );
  }
  function QuestionSubject({ question }: { question: PromptQuestion }) {
    if (question.question.length <= 160) return h("h3", { className: "el-choice-title" }, question.question);
    const ending = /^(.*[.!])\s+((?:who|what|which|when|where|why|how|should|would|could|can|is|are|do|does|will)\b[^.!?]{1,140}\?)$/is.exec(question.question);
    if (ending && !ending[1].includes("?")) {
      return h(
        React.Fragment,
        null,
        h("h3", { className: "el-choice-title" }, ending[2]),
        h("details", { className: "el-operator-details" }, h("summary", null, "Question background"), h("p", null, ending[1]))
      );
    }
    return h(
      React.Fragment,
      null,
      h("h3", { className: "el-choice-title" }, question.header),
      h("p", { className: "el-operator-context" }, question.question)
    );
  }
  return function QuestionCard({ viewer, artifact, publish, reload, inRound = false, onStateChange }: QuestionCardProps) {
    const { creation, permission, operator, resolved, prompt } = resolvedArtifactPrompt(artifact);
    const [observed, setObserved] = React.useState<{ artifact: PromptArtifact; lines: OperatorStateLine[] } | null>(null);
    React.useEffect(() => {
      return artifact.subscribeProgress?.((lines) => setObserved({ artifact, lines }));
    }, [artifact]);
    const stateLines = observed?.artifact === artifact ? observed.lines : void 0;
    const state = operatorDisplayState(prompt?.state, operator ? stateLines : void 0);
    React.useEffect(() => {
      onStateChange?.(state);
    }, [onStateChange, state]);
    const promptControlId = React.useId();
    const [activeIndex, setActiveIndex] = React.useState(0);
    const [drafts, setDrafts] = React.useState<Record<string, QuestionDraft | undefined>>({});
    const [sending, setSending] = React.useState(false);
    const [error, setError] = React.useState("");
    const [lostRace, setLostRace] = React.useState(false);
    const answeredRef = React.useRef<HTMLElement>(null);
    const cardRef = React.useRef<HTMLElement>(null);
    const submittedRef = React.useRef(false);
    const savingRef = React.useRef(false);
    const focusOptionRef = React.useRef(false);
    React.useEffect(() => {
      setActiveIndex(0);
      setDrafts({});
      setError("");
      setSending(false);
    }, [resolved?.id]);
    React.useEffect(() => {
      if (submittedRef.current && prompt?.state === "answered") answeredRef.current?.focus();
    }, [prompt?.state, resolved?.id]);
    React.useEffect(() => {
      if (!focusOptionRef.current) return;
      focusOptionRef.current = false;
      cardRef.current?.querySelector<HTMLElement>("[data-question-option][aria-checked=true], [data-question-option]")?.focus();
    }, [activeIndex]);
    async function submit(answer: PromptAnswer) {
      if (!prompt || prompt.state !== "open" || savingRef.current) return;
      if (permission && permission.ownerPubkey !== viewer) {
        setError("Only the agent's owner can decide this permission request.");
        return;
      }
      submittedRef.current = true;
      savingRef.current = true;
      setSending(true);
      setError("");
      try {
        await publish(artifact.head, buildAnsweredContent(prompt, answer, viewer));
        await reload(artifact.head.d);
      } catch (cause) {
        if (isArtifactConflict(cause)) {
          try {
            const latest = await reload(artifact.head.d);
            const state2 = resolvedArtifactPrompt(latest).prompt?.state;
            if (state2 === "answered") {
              setLostRace(true);
              setError("");
            } else if (state2 === "cancelled") {
              setError("");
            } else {
              setError("This question changed while you were answering. Review it and submit again.");
            }
          } catch {
            setError("Someone else updated this question first, and loading their change failed. Try again.");
          }
        } else {
          setError(errorMessageOr(cause, "Could not save the shared answer."));
        }
      } finally {
        savingRef.current = false;
        setSending(false);
      }
    }
    async function cancel() {
      if (!prompt || prompt.state !== "open" || savingRef.current || creation?.pubkey !== viewer) return;
      savingRef.current = true;
      setSending(true);
      setError("");
      try {
        const { answer: _answer, answeredBy: _answeredBy, ...request } = prompt.raw;
        await publish(artifact.head, JSON.stringify({ ...request, state: "cancelled" }));
        await reload(artifact.head.d);
      } catch (cause) {
        setError(errorMessageOr(cause, "Could not cancel this question."));
      } finally {
        savingRef.current = false;
        setSending(false);
      }
    }
    if (!prompt) {
      return h(
        "article",
        { "data-el-choice": "" },
        h("style", null, styles),
        h("p", { role: "status" }, artifact.head?.title ?? "Question"),
        h("p", { role: "alert" }, "This question cannot be shown safely in this version of Buzz.")
      );
    }
    if (prompt.state === "cancelled" || prompt.state === "open" && state !== "open") {
      return h(
        "article",
        { "data-el-choice": "", "data-operator-question": operator ? "closed" : void 0 },
        h("style", null, styles),
        h("p", { role: "status", className: "el-choice-title" }, icon ? h(icon) : null, permission ? "Permission cancelled" : state === "cancelled" ? "Question cancelled" : state === "answered" ? "Answer recorded" : "Question closed"),
        operator ? h("details", { className: "el-operator-details" }, h("summary", null, "View original question"), h("p", null, prompt.questions[0].question)) : h("p", null, artifact.head.title),
        operator && stateLines?.length ? h(Progress, { lines: stateLines }) : null
      );
    }
    if (operator && prompt.state === "answered") {
      const q = prompt.questions[0];
      const answers = prompt.answer[q.id].map((answer) => {
        const index = q.options.findIndex((option) => option.label === answer);
        return index < 0 ? answer : operatorOptionText(answer, index);
      });
      const via = prompt.raw.source;
      // resolved is the revision prompt was read from, so it is there whenever prompt is.
      const author = via === "typed" ? typedReplyAuthor(prompt) : resolved?.pubkey;
      const origin = via === "terminal" ? "Answered in the terminal" : "Answered in Buzz by " + (author === viewer ? "you" : author?.slice(0, 8) + "…") + (via === "typed" ? " (typed)" : "");
      const acknowledged = stateLines?.some((line) => line.state === "answered" && line.sessionReceipt === resolved?.id);
      const updates = stateLines?.filter((line) => line.state !== "answered");
      return h(
        "article",
        { "data-el-choice": "", "data-operator-question": "closed" },
        h("style", null, styles),
        h("p", { className: "el-operator-status" }, "Answer recorded"),
        h("h3", { className: "el-operator-answer", tabIndex: -1, ref: answeredRef }, answers.join("\n")),
        h(
          "p",
          { className: "el-operator-origin" },
          origin,
          " · ",
          h("span", { role: "status" }, acknowledged ? "Acknowledged by the asking session" : "Session receipt unconfirmed")
        ),
        h("details", { className: "el-operator-details" }, h("summary", null, "View original question"), h("p", null, q.question)),
        updates?.length ? h(Progress, { lines: updates }) : null,
        lostRace ? h("p", { role: "status" }, "Another answer was recorded first.") : null
      );
    }
    if (prompt.state === "answered") {
      return h(
        "article",
        { "data-el-choice": "" },
        h("style", null, styles),
        h(
          "p",
          { role: "status", tabIndex: -1, ref: answeredRef, className: "el-choice-title" },
          icon ? h(icon) : null,
          `${lostRace ? "Already answered" : "Answered"} by ${resolved?.pubkey === viewer ? "you" : `${resolved?.pubkey.slice(0, 8)}…`}`
        ),
        lostRace ? h("p", { role: "status" }, "Your answer was not accepted; this answer won the race.") : null,
        h("dl", { className: "el-choice-answers" }, prompt.questions.map((question) => {
          const labels = new Set(question.options.map((option) => option.label));
          return h(
            "div",
            { key: question.id },
            h("dt", null, question.question),
            h("dd", null, (prompt.answer[question.id] ?? []).map((choice) => h("span", { key: choice }, labels.has(choice) ? choice : `Other: ${choice}`)))
          );
        }))
      );
    }
    const active = prompt.questions[activeIndex] ?? prompt.questions[0];
    const draftFor = (question: PromptQuestion): QuestionDraft => drafts[question.id] ?? { selected: [], otherSelected: false, otherText: "" };
    const answerFor = (question: PromptQuestion) => {
      const draft = draftFor(question);
      const choices = [...draft.selected];
      if (draft.otherSelected && draft.otherText.trim()) choices.push(draft.otherText.trim());
      return choices;
    };
    const complete = prompt.questions.every((question) => isValidQuestionAnswer(question, answerFor(question)));
    const canAnswer = Boolean(viewer) && (!permission || permission.ownerPubkey === viewer);
    const disabled = sending || !canAnswer;
    const setDraft = (question: PromptQuestion, next: QuestionDraft) => setDrafts((current) => ({ ...current, [question.id]: next }));
    const goTo = (index: number) => {
      setActiveIndex(index);
      focusOptionRef.current = true;
    };
    const pick = (label: string) => {
      const draft = draftFor(active);
      const selected = active.multiSelect ? draft.selected.includes(label) ? draft.selected.filter((value) => value !== label) : [...draft.selected, label] : !operator && draft.selected.includes(label) ? [] : [label];
      setDraft(active, { ...draft, selected, otherSelected: active.multiSelect && draft.otherSelected });
      if (!active.multiSelect && activeIndex < prompt.questions.length - 1) goTo(activeIndex + 1);
    };
    const chooseWritten = (on: boolean) => {
      const draft = draftFor(active);
      setDraft(active, { ...draft, selected: active.multiSelect ? draft.selected : [], otherSelected: on });
    };
    const submitIfReady = () => {
      if (!complete || disabled) return;
      const answer = Object.fromEntries(prompt.questions.map((question): [string, string[]] => [question.id, answerFor(question)]));
      void submit(answer);
    };
    // React's keyboard event has no isComposing: read as Buzz gives it, it is always undefined here.
    const onKeyDown = (event: KeyboardEvent<HTMLElement> & { isComposing?: boolean }) => {
      if (disabled || event.altKey) return;
      // A keydown in the card targets an element in it (the DOM types any event's target as EventTarget).
      const target = event.target as HTMLElement;
      if (target.hasAttribute("data-question-other") && !((event.metaKey || event.ctrlKey) && event.key === "Enter")) return;
      if (target.getAttribute("role") === "tab" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? prompt.questions.length - 1 : (activeIndex + (event.key === "ArrowRight" ? 1 : -1) + prompt.questions.length) % prompt.questions.length;
        focusOptionRef.current = false;
        setActiveIndex(next);
        cardRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
        return;
      }
      if (event.key === "Enter") {
        if (!event.shiftKey && !event.isComposing && complete && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          submitIfReady();
        }
        return;
      }
      if (event.metaKey || event.ctrlKey) return;
      if (event.key === "Tab" && prompt.questions.length > 1) {
        const next = activeIndex + (event.shiftKey ? -1 : 1);
        if (next >= 0 && next < prompt.questions.length) {
          event.preventDefault();
          goTo(next);
        }
        return;
      }
      const letter = operator && /^[a-i]$/i.test(event.key);
      if (letter || /^[1-9]$/.test(event.key)) {
        const index = letter ? event.key.toUpperCase().charCodeAt(0) - 65 : Number(event.key) - 1;
        if (index < active.options.length) {
          event.preventDefault();
          pick(active.options[index].label);
        } else if (index === active.options.length && active.allowOther) {
          event.preventDefault();
          chooseWritten(true);
          cardRef.current?.querySelector<HTMLElement>("[data-question-other]")?.focus();
        }
        return;
      }
      if (["ArrowDown", "ArrowUp"].includes(event.key) && target.hasAttribute("data-question-option")) {
        const rows = [...(cardRef.current?.querySelectorAll<HTMLElement>("[data-question-option]") ?? [])];
        const next = rows[rows.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1)];
        if (next) {
          event.preventDefault();
          next.focus();
        }
      }
    };
    const activeDraft = draftFor(active);
    const submitButton = h(
      "button",
      { type: "button", "data-primary": "", disabled: disabled || !complete, onClick: submitIfReady },
      sending ? "Saving…" : permission ? "Send decision" : operator ? "Send answer" : "Submit answer"
    );
    const cancelButton = creation?.pubkey === viewer ? h("button", { type: "button", disabled: sending, onClick: () => void cancel() }, "Cancel question") : null;
    const shortcuts = h("span", null, prompt.questions.length > 1 ? "Number keys pick · Tab changes question · Ctrl/⌘+Enter submits" : operator ? "Letter keys select · Ctrl/⌘+Enter sends" : "Number keys pick · Ctrl/⌘+Enter submits");
    return h(
      "article",
      {
        "data-el-choice": "",
        "data-operator-question": operator ? "open" : void 0,
        "aria-label": permission ? "Permission request" : `Question: ${active.header}`,
        onKeyDown,
        ref: cardRef
      },
      h("style", null, styles),
      operator && stateLines?.length ? h(Progress, { lines: stateLines }) : null,
      prompt.questions.length > 1 ? h(
        "div",
        { role: "tablist", "aria-label": "Questions", "data-segments": "", className: "el-choice-tabs" },
        prompt.questions.map((question, index) => h("button", {
          key: question.id,
          type: "button",
          role: "tab",
          id: `${promptControlId}-tab-${index}`,
          "aria-selected": index === activeIndex,
          "aria-controls": `${promptControlId}-panel`,
          tabIndex: index === activeIndex ? 0 : -1,
          disabled,
          onClick: () => goTo(index),
          "aria-label": `${question.header}${isValidQuestionAnswer(question, answerFor(question)) ? ", answered" : ""}`
        }, isValidQuestionAnswer(question, answerFor(question)) ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true }, h("path", { d: "m5 12 4 4L19 6" })) : null, question.header))
      ) : null,
      h(
        "section",
        {
          role: prompt.questions.length > 1 ? "tabpanel" : void 0,
          id: `${promptControlId}-panel`,
          "aria-labelledby": prompt.questions.length > 1 ? `${promptControlId}-tab-${activeIndex}` : void 0,
          "aria-label": prompt.questions.length === 1 ? active.header : void 0
        },
        operator && !inRound ? h("p", { className: "el-operator-status", role: "status" }, "Waiting for your answer") : null,
        operator ? h(QuestionSubject, { question: active }) : h("div", { className: "el-choice-title" }, icon ? h(icon) : null, active.question),
        h(AnswerChoices, {
          question: active,
          draft: activeDraft,
          disabled,
          lettered: Boolean(operator),
          onPick: pick,
          onChooseWritten: chooseWritten,
          onWrite: (text: string) => setDraft(active, { ...draftFor(active), otherSelected: true, otherText: text })
        })
      ),
      permission ? h(
        "details",
        null,
        h("summary", null, "Tool request"),
        h("p", null, permission.cwd),
        h("pre", null, permission.command ?? JSON.stringify(permission.toolCall, null, 2))
      ) : null,
      !canAnswer ? h("p", { role: "status" }, permission ? "Waiting for the agent's owner to decide." : "Connect to Buzz to answer.") : null,
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { className: "el-choice-actions" },
        operator ? submitButton : shortcuts,
        cancelButton,
        operator ? shortcuts : submitButton
      )
    );
  };
}
