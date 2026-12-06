// A marked !choose question in its message: option buttons that post the !choose reply in the thread, the delivery
// of that reply, the state lines its asker posts, and a coding question's one locked answer.
import type { FormEvent, ReactNode } from "react";
import {
  askEntry,
  askFinalState,
  askStateLabel,
  askStateLines,
  choiceAckText,
  choiceQuestionText,
  choiceResponse,
  letteredChoice,
  parseChoiceResponse,
  type ParsedChoice,
} from "./choice";
import { acceptedCodingAnswerId, codingAnswerFromEvent, inCodingThread } from "./coding-question";
import { HEX_64 } from "./constants";
import type { ChannelRow, CodingSession } from "./host";
import { errorMessageOr } from "./json";
import { deliveredEvent, readConfirmed, waitForOutboxDelivery } from "./questions-buzz";
import { UUID } from "./questions-protocol";
import type { CodingRuntime } from "./runtime";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { errorText, thrownField } from "./standard/errors";
import type { VisibleEvent } from "./standard/host";
import { CHOICE_CSS } from "./styles";
import { emptyThreadEvents, watchAskStates, watchChoiceThread, type PromptChannelState } from "./watch";

export function createLegacyChoice({ React, h, CodingIcon }: CodingRuntime) {
  function LegacyChoice({ message, session, prompt, artifact, receipt, compact = false }: {
    message: ChannelRow; session: CodingSession | null; prompt: ParsedChoice; artifact: PromptChannelState;
    receipt: VisibleEvent | undefined; compact?: boolean | undefined;
  }) {
    const [selected, setSelected] = React.useState<string[]>([]);
    const [other, setOther] = React.useState("");
    const [queued, setQueued] = React.useState(false);
    const [error, setError] = React.useState("");
    const [sending, setSending] = React.useState(false);
    const [delivery, setDelivery] = React.useState("");
    const [events, setEvents] = React.useState(emptyThreadEvents);
    const [exact, setExact] = React.useState<{ receiptId: string | undefined; events: VisibleEvent[] } | null>(null);
    const [sentAt, setSentAt] = React.useState(0);
    const [now, setNow] = React.useState(() => Date.now());
    const [windowRead, setWindowRead] = React.useState(false);
    const [stateEvents, setStateEvents] = React.useState(emptyThreadEvents);
    const outgoing = React.useRef<{ id: string; content: string } | null>(null);
    const statusRef = React.useRef<HTMLParagraphElement>(null);
    const focusAfterAnswer = React.useRef(false);
    const root = message.threadRootId ?? message.id;
    const coding = Boolean(message.threadRootId && prompt.kind === "question" && UUID.test(prompt.id));
    // Only a question's asker posts state lines. A permission, a plan and a coding question keep one locked answer.
    const reanswer = prompt.kind === "question" && !coding;
    const author = message.signerId ?? message.authorId;
    // Every question reads its thread: the asking session's state lines are replies there.
    React.useEffect(() => {
      if (!session?.observe || (!coding && !HEX_64.test(root))) return;
      let stop: (() => void) | undefined;
      try { stop = watchChoiceThread(session, message.channelId, root, (rows) => { setEvents(rows); setWindowRead(true); }); }
      catch (cause) { if (coding) setError(errorText(cause)); }
      return () => { stop?.(); setWindowRead(false); };
    }, [session, message.channelId, root, coding]);
    // The question's own event missing from the thread read means its state lines may be missing too.
    const needStates = Boolean(session?.observe && windowRead && HEX_64.test(message.id) && HEX_64.test(author ?? "") &&
      !events.some((event) => event.id === message.id));
    React.useEffect(() => {
      setStateEvents(emptyThreadEvents);
      // needStates holds only with a session and the question's author.
      if (!needStates || !session || !author) return;
      try { return watchAskStates(session, message.channelId, message.id, author, setStateEvents); }
      catch { /* The thread read above still supplies what it holds. */ }
    }, [session, message.channelId, message.id, author, needStates]);
    const stateSources = new Map([...events, ...stateEvents].filter(deliveredEvent).map((event): [string, VisibleEvent] => [event.id, event]));
    const stateLines = askStateLines(message.id, author, [...stateSources.values()].map(askEntry));
    const final = askFinalState(stateLines);

    const localAnchor = events.find((event) => event.id === message.id && deliveredEvent(event));
    // A fresh mount in a long thread can see the receipt after the original
    // question or answer has paged out. Read only the two referenced events.
    const verified = exact?.receiptId === receipt?.id ? exact?.events : null;
    const anchor = localAnchor ?? verified?.find((event) => event.id === message.id);
    const answerId = receipt && anchor && acceptedCodingAnswerId(receipt, anchor);
    const chosenEvent = answerId && (events.find((event) => event.id === answerId && deliveredEvent(event)) ??
      verified?.find((event) => event.id === answerId));
    const matchingReply = !anchor && events.some((event) => parseChoiceResponse(event.content)?.promptId === prompt.id);
    const needExact = Boolean(coding && ((!anchor && (receipt || matchingReply)) || (answerId && !chosenEvent)));
    React.useEffect(() => {
      // needExact holds only with a session (anchors and receipts are read with it).
      if (!needExact || !session) return;
      let live = true;
      const resolve = async () => {
        const lookup = (ids: string[]) => readConfirmed(session, [{ ids, kinds: [9], "#h": [message.channelId], limit: ids.length }]);
        const source = localAnchor ?? (await lookup([message.id])).find((event) => event.id === message.id);
        const id = source && receipt && acceptedCodingAnswerId(receipt, source);
        const rows = source ? [source] : [];
        if (id) rows.push(...await lookup([id]));
        if (live) setExact({ receiptId: receipt?.id, events: rows });
      };
      void resolve().catch((cause) => { if (live) setError(errorText(cause)); });
      return () => { live = false; };
    }, [session, needExact, localAnchor?.id, receipt?.id, message.channelId, message.id]);

    const answer = chosenEvent && codingAnswerFromEvent(chosenEvent, anchor, prompt);
    const candidate = coding && anchor && !answerId && events.filter(deliveredEvent)
      .sort((a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id))
      .map((event) => codingAnswerFromEvent(event, anchor, prompt)).find(Boolean);
    // The stock event view retains pending local intent across card remounts. (anchor is read only with a session.)
    const previous = coding && anchor && events.filter((event) => !deliveredEvent(event) &&
      event.pubkey === session?.viewer && codingAnswerFromEvent(event, anchor, prompt))
      .sort((a, b) => b.created_at - a.created_at || b.id.localeCompare(a.id))[0];
    const outstanding = !outgoing.current && previous && previous.delivery !== "failed" ? previous : null;
    // When this viewer's answer left, and one re-render a minute later if nothing picked it up.
    const ackAt = sentAt || (outstanding ? outstanding.created_at * 1000 : 0);
    const closed = Boolean(final);
    React.useEffect(() => {
      if (!reanswer || !ackAt || closed) return;
      const wait = ackAt + 60_000 - Date.now();
      if (wait <= 0) { setNow(Date.now()); return; }
      const timer = setTimeout(() => setNow(Date.now()), wait + 20);
      return () => clearTimeout(timer);
    }, [reanswer, ackAt, closed]);
    React.useLayoutEffect(() => {
      if (!focusAfterAnswer.current || !statusRef.current) return;
      statusRef.current.focus({ preventScroll: true });
      focusAfterAnswer.current = false;
    }, [queued, answer ? answer.answerEvent : undefined, candidate ? candidate.answerEvent : undefined]);
    const result = answer || candidate;
    if (result) {
      // An answer is read from the thread, which is read only with a session.
      const who = result.respondent === session?.viewer ? "you" : `${result.respondent.slice(0, 8)}…`;
      return h("article", { "data-el-choice": "" },
        h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
        h("div", { className: "el-choice-title" }, h(CodingIcon), prompt.title),
        h("p", { key: "queued", role: "status", tabIndex: -1, ref: statusRef }, answer ? `Answered by ${who}` : `Submitted by ${who} · awaiting agent confirmation`),
        h("p", null, result.answer));
    }
    if (answerId && !answer) {
      return h("article", { "data-el-choice": "" }, h("p", null, prompt.title),
        h("p", { role: verified || error ? "alert" : "status" },
          verified || error ? "The recorded answer could not be verified." : "Loading the recorded answer…"));
    }
    const shownDelivery = delivery || (outstanding?.delivery === "sending" ? "queued" : outstanding?.delivery);
    async function checkDelivery() {
      const attempt = outgoing.current ?? outstanding;
      // An answer left (or is outstanding) only with a session.
      if (!attempt || !session) return;
      try {
        const rows = await readConfirmed(session, [{ ids: [attempt.id], kinds: [9], "#h": [message.channelId], limit: 1 }]);
        const recorded = rows.some((event) => event.id === attempt.id && event.pubkey === session.viewer &&
          inCodingThread(event, message.channelId, root) && event.content === attempt.content);
        outgoing.current = attempt;
        setQueued(true);
        setDelivery(recorded ? "sent" : "unknown");
      } catch {
        setDelivery("unknown");
      }
    }

    async function send(options: string[]) {
      if (!session) {
        setError("Buzz is not connected.");
        return;
      }
      // A question whose asker reports state takes another click until a final state line closes it; anything else takes one answer.
      if (sending || closed || (reanswer ? queued && delivery === "unknown" : outgoing.current || outstanding)) return;
      if (reanswer) outgoing.current = null;
      setSending(true);
      setError("");
      try {
        if (!HEX_64.test(root)) throw new Error("The prompt has no valid thread root.");
        const recipients = HEX_64.test(message.authorId) ? [message.authorId] : [];
        const content = choiceResponse(prompt, options, other);
        const enqueue = () => {
          const id = coding
            ? session.messages.reply(message.channelId, root, content, recipients, [], message.id)
            : session.messages.reply(message.channelId, root, content, recipients);
          outgoing.current = { id, content };
          setSentAt(Date.now());
          focusAfterAnswer.current = true;
          setSelected(options);
          setQueued(true);
          setDelivery("queued");
          return id;
        };
        if (session.outbox) {
          await waitForOutboxDelivery(session.outbox, enqueue);
          setDelivery("sent");
        } else enqueue();
      } catch (cause) {
        if (outgoing.current && thrownField(cause, "delivery") !== "failed") {
          await checkDelivery();
        } else {
          outgoing.current = null;
          setQueued(false);
          setError(errorMessageOr(cause, "The answer could not be sent."));
        }
      } finally {
        setSending(false);
      }
    }

    function toggle(option: string) {
      setQueued(false);
      setSelected((current) =>
        current.includes(option)
          ? current.filter((value) => value !== option)
          : [...current, option],
      );
    }

    const controlsDisabled = sending || closed || (reanswer ? queued && delivery === "unknown" : queued || Boolean(outstanding));
    const waiting = !controlsDisabled && !queued && session?.viewer !== message.authorId && (coding || prompt.kind === "question");
    const lettered = letteredChoice(prompt);
    const bodyText = compact ? null : choiceQuestionText(prompt);
    const shownLines = compact ? stateLines.slice(-1) : stateLines;
    const children: ReactNode[] = [
      h("style", { key: "styles" }, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      final || waiting ? h("small", { key: "needs-answer", className: "el-choice-badge", "data-state": final ? final.state : "open" },
        final ? askStateLabel(final.state) : "Needs an answer") : null,
      h(
        "div",
        { key: "title", className: "el-choice-title", style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
        h(CodingIcon), prompt.title,
      ),
      bodyText ? h("p", { key: "body", className: "el-choice-body" }, bodyText) : null,
      h(
        "div",
        {
          key: "options",
          role: "group",
          "aria-label": prompt.multiple ? "Choose one or more answers" : "Choose an answer",
          className: "el-choice-options",
        },
        prompt.options.map((option) => {
          const active = selected.includes(option.id);
          return h(
            "button",
            {
              key: option.id,
              type: "button",
              "aria-pressed": prompt.multiple ? active : undefined,
              disabled: controlsDisabled,
              "data-selected": active ? "true" : undefined,
              "data-intent": prompt.kind === "permission" && /^(allow|deny)$/.test(option.id) ? option.id : undefined,
              "aria-label": lettered ? `${option.id.toUpperCase()}. ${option.label}${option.recommended === true ? ", recommended" : ""}` : undefined,
              onClick: () => (prompt.multiple ? toggle(option.id) : send([option.id])),
            },
            lettered ? h("span", { className: "el-choice-letter" }, option.id.toUpperCase()) : null,
            option.label,
            option.recommended === true ? h("span", { className: "el-choice-recommended" }, "recommended") : null,
          );
        }),
        prompt.allowOther &&
          h(
            "button",
            {
              key: "other",
              type: "button",
              "aria-pressed": prompt.multiple ? selected.includes("other") : undefined,
              disabled: controlsDisabled,
              "data-selected": selected.includes("other") ? "true" : undefined,
              onClick: () => (prompt.multiple ? toggle("other") : setSelected(["other"])),
            },
            "Other…",
          ),
      ),
    ];

    if (shownLines.length) {
      children.push(h("ol", { key: "states", className: "el-choice-states", "aria-label": "What happened to this question" },
        shownLines.map((line) => h("li", { key: line.id, "data-state": line.state }, line.text))));
    }
    if (artifact.status === "error") {
      children.push(h("p", { key: "artifact-error", role: "alert" },
        `Shared answer state is unavailable (${artifact.message}). Answers will use the visible !choose reply instead.`));
    }
    if (selected.includes("other")) {
      children.push(
        h("label", { key: "other-input", className: "el-choice-other-field" },
          "Other answer",
          h("textarea", {
          rows: 3,
          maxLength: 4_000,
          value: other,
          disabled: controlsDisabled,
          "aria-label": "Other answer",
          placeholder: "Write your answer…",
          onInput: (event: FormEvent<HTMLTextAreaElement>) => {
            setOther(event.currentTarget.value);
            setQueued(false);
          },
        })),
      );
    }
    if (prompt.multiple || selected.includes("other")) {
      children.push(
        h(
          "button",
          {
            key: "submit",
            type: "button",
            disabled: controlsDisabled || !selected.length || (selected.includes("other") && !other.trim()),
            onClick: () => send(selected),
            "data-primary": "",
            style: { marginTop: "12px" },
          },
          sending ? "Queueing answer…" : "Send answer",
        ),
      );
    }
    // A final state line is the acknowledgement; until then say when the answer left and whether anything picked it up.
    if (!closed && (queued || outstanding)) {
      children.push(
        h(
          "p",
          { key: "queued", role: "status", tabIndex: -1, ref: statusRef },
          shownDelivery === "unknown" ? "Delivery is unconfirmed."
            : reanswer ? choiceAckText(ackAt, Math.max(now, ackAt), shownDelivery)
            : shownDelivery === "sent" ? "Answer sent in this thread." : "Answer queued in this thread. ",
          shownDelivery === "unknown" ? h("button", { type: "button", onClick: () => void checkDelivery() }, "Check delivery")
            : !reanswer && !coding && !sending ? h("button", { type: "button", className: "el-choice-again",
              onClick: () => { outgoing.current = null; setQueued(false); } }, "Choose again") : null,
        ),
      );
    }
    const failure = error || (!queued && previous && previous.delivery === "failed" && previous.error);
    if (failure) children.push(h("p", { key: "error", role: "alert" }, failure));
    if (!compact) children.push(
      h(
        "details",
        { key: "fallback" },
        h("summary", null, "Text/mobile command"),
        h("code", { style: { overflowWrap: "anywhere" } }, `!choose ${prompt.id} ${prompt.options[0].id}`),
      ),
    );
    return h("article", { "data-el-choice": "", "aria-label": `${prompt.kind} choice` }, children);
  }

  return LegacyChoice;
}
