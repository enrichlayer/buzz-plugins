// Question rounds and links: an Operator round's index of its questions, the composer's shortcut to the oldest blocking
// Operator question, a question round's summary, a !choose reply read as its answer, and the link that reveals a
// question in its thread.
import type { MouseEvent, ReactNode } from "react";
import {
  addReply,
  askEntry,
  askFinalState,
  askStateLines,
  parseAskRound,
  parseChoice,
  parseChoiceResponse,
  submittedChoice,
  type FoundReply,
  type ParsedChoice,
} from "./choice";
import { acceptedCodingAnswerId, codingAnswerFromEvent, inCodingThread, replyParentOf } from "./coding-question";
import { HEX_64 } from "./constants";
import type { AccessoryProps, ChannelRow, CodingSession, MessageProps } from "./host";
import { isPlainClick, messageHref } from "./message-links";
import type { createPromptViews } from "./prompt-views";
import { deliveredEvent, readConfirmed, watchOperatorProgress } from "./questions-buzz";
import {
  AGENT_PROMPT_TYPE,
  operatorDisplayState,
  operatorOrigin,
  operatorRound,
  parseAgentPrompt,
  parseOperatorRound,
  resolvedArtifactPrompt,
  type OperatorPrompt,
  type RoundEntry,
} from "./questions-protocol";
import { connectionKey, readySession, type CodingRuntime } from "./runtime";
import type { ConversationTarget, VisibleEvent } from "./standard/host";
import { isOneOf } from "./standard/json";
import { CHOICE_CSS } from "./styles";
import { emptyThreadEvents, loadingPrompts, watchChoiceThread, watchPromptChannel, type ChannelHead } from "./watch";

/** One question of an Operator round with the state read from its head. */
type RoundQuestion = { entry: RoundEntry; index: number; head: ChannelHead; state: string | null | undefined };
/** Reports a round question's display state (RoundQuestionState) to its round. */
type RoundReport = (d: string, id: string, state: string | undefined) => void;

/** The heading of a round with questions still open. */
function blockingQuestions(count: number): string {
  return `${count} blocking question${count === 1 ? "" : "s"}`;
}

export function createRoundViews({ ctx, React, h, useConnection, usePromptChannel }: CodingRuntime,
  { useSharedPrompt }: Pick<ReturnType<typeof createPromptViews>, "useSharedPrompt">) {
  function QuestionLink({ session, channelId, root, anchor, operatorAuthor, children }: {
    session: CodingSession | null; channelId: string; root: string; anchor: string; operatorAuthor?: string; children?: ReactNode;
  }) {
    const [error, setError] = React.useState("");
    async function reveal(event: MouseEvent<HTMLAnchorElement>) {
      if (!isPlainClick(event)) return;
      const connection = ctx.relay.snapshot();
      // Without a session (no link is drawn then) or its viewer, the scope check below fails as it always has.
      const suffix = ":" + session?.viewer;
      if (!ctx.navigation?.open || !session?.viewer || connection.session !== session || !connection.scope?.endsWith(suffix)) return;
      event.preventDefault();
      setError("");
      try {
        const target: ConversationTarget = { version: 1, kind: "conversation",
          scope: { communityOrigin: connection.scope.slice(0, -suffix.length), viewer: session.viewer },
          channelId, messageId: anchor, threadRootId: root, context: "channel" };
        let result = await ctx.navigation.open(target);
        if (operatorAuthor && result?.status === "failed" && ["not-found", "unavailable"].includes(result.reason)) {
          // Early bridges used only a root tag. Buzz stored those anchors as top-level messages.
          const rows = await readConfirmed(session, [{ kinds: [9], ids: [anchor], authors: [operatorAuthor], "#h": [channelId], limit: 1 }]);
          const detached = rows.some(e => e.kind === 9 && e.id === anchor && e.pubkey === operatorAuthor &&
            e.tags?.some(t => t[0] === "h" && t[1] === channelId) &&
            e.tags.some(t => t[0] === "e" && t[1] === root && t[3] === "root") &&
            !e.tags.some(t => t[0] === "e" && t[3] === "reply"));
          if (detached && ctx.relay.snapshot().session === session) {
            result = await ctx.navigation.open({ ...target, threadRootId: anchor });
          }
        }
        if (!isOneOf(["opened", "superseded", "cancelled"], result?.status)) throw new Error();
      } catch { setError("Buzz could not open the question."); }
    }
    return h(React.Fragment, null, h("a", { href: messageHref(channelId, anchor, root), onClick: reveal }, children),
      error ? h("span", { role: "alert" }, error) : null);
  }

  function RoundQuestionState({ session, head, message, entry, report }: {
    session: CodingSession; head: ChannelHead; message: ChannelRow; entry: RoundEntry; report: RoundReport;
  }) {
    const { artifact, error } = useSharedPrompt(session, head);
    React.useEffect(() => {
      if (error) { report(head.d, head.id, "unavailable"); return; }
      if (!artifact || artifact.head?.id !== head.id) return;
      const { operator, creation, prompt } = resolvedArtifactPrompt(artifact);
      // An Operator prompt has its creation, and its round in its operator block (operatorOrigin checked both).
      if (!operator || creation?.pubkey !== (message.signerId ?? message.authorId) ||
          !prompt || operatorRound(prompt) !== message.id || prompt.questions[0].question !== entry.title) {
        report(head.d, head.id, "unavailable");
        return;
      }
      report(head.d, head.id, prompt.state);
      if (prompt.state === "open") return artifact.subscribeProgress?.(lines =>
        report(head.d, head.id, operatorDisplayState(prompt.state, lines)));
    }, [artifact, error, head.d, head.id, entry.title, message.id, message.signerId, message.authorId, report]);
    return null;
  }

  function OperatorRoundBody({ session, message }: { session: CodingSession | null; message: ChannelRow }) {
    const entries = parseOperatorRound(message.sourceContent ?? message.content);
    const [channel, setChannel] = React.useState(loadingPrompts);
    const [states, setStates] = React.useState<Record<string, { id: string; state: string | undefined } | undefined>>({});
    const report: RoundReport = React.useCallback((d: string, id: string, state: string | undefined) => {
      setStates(last => last[d]?.id === id && last[d]?.state === state ? last : { ...last, [d]: { id, state } });
    }, []);
    React.useEffect(() => {
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
    if (!entries) return null;
    const heads = new Map<string, ChannelHead>();
    for (const list of channel.anchors.values()) {
      for (const head of list) if (head.type === AGENT_PROMPT_TYPE) heads.set(head.d, head);
    }
    const questions = entries.map((entry, index) => {
      const head = heads.get(entry.d);
      const state = head && states[entry.d]?.id === head.id ? states[entry.d]?.state : null;
      return { entry, index, head, state };
    });
    // A question with a state has its head (the state is read from it).
    const pending = questions.filter((q): q is RoundQuestion => q.state === "open");
    const available = questions.filter((q): q is RoundQuestion => Boolean(q.state && q.state !== "unavailable"));
    const unavailable = isOneOf(["restricted", "error"], channel.status) ||
      questions.some(q => q.state === "unavailable" || (!q.head && channel.status === "ready"));
    const heading = pending.length ? blockingQuestions(pending.length)
      : unavailable ? "Question status unavailable" : available.length !== questions.length ? "Checking questions…"
      : questions.every(q => q.state === "answered") ? "All questions answered" : "No questions waiting";
    const first = pending[0] ?? available[0];
    const action = (q: RoundQuestion) => h(QuestionLink, { session, channelId: message.channelId, root: message.id, anchor: q.head.root, operatorAuthor: message.signerId ?? message.authorId },
      q.state === "open" ? "Answer in thread" : q.state === "answered" ? "View answer" : "View question");
    return h("section", { "data-el-choice": "", "data-operator-round": "", className: "el-operator-index", "aria-label": "Operator questions" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, heading),
      first ? h("div", { className: "el-operator-index-line" },
        h("span", null, first.entry.subject || first.head.title || `Question ${first.index + 1}`), action(first)) : null,
      pending.length > 0 && unavailable ? h("small", null, "Some question statuses are unavailable.") : null,
      available.length > 1 ? h("details", null, h("summary", null, `All ${available.length} questions`),
        h("ol", null, available.map(q => h("li", { key: q.entry.d }, q.entry.subject || q.head.title || `Question ${q.index + 1}`, " · ", action(q))))) : null,
      session && !isOneOf(["restricted", "error"], channel.status) ? questions.map(({ head, entry }) => head ?
        h(RoundQuestionState, { key: head.d, session, head, message, entry, report }) : null) : null);
  }

  function ChannelQuestionShortcut({ session, channelId, threadRootId }: Pick<AccessoryProps, "session" | "channelId" | "threadRootId">) {
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session && channelId && !threadRootId) return watchPromptChannel(session, channelId, setChannel);
    }, [session, channelId, threadRootId]);
    const candidates = React.useMemo(() => {
      const result: { head: ChannelHead; prompt: OperatorPrompt }[] = [];
      if (!threadRootId && channelId && channel.status === "ready") {
        for (const list of channel.anchors.values()) {
          for (const head of list) {
            if (head.h !== channelId || head.type !== AGENT_PROMPT_TYPE || head.op !== "create") continue;
            const prompt = parseAgentPrompt(head.content, head.pubkey);
            if (operatorOrigin(prompt)) result.push({ head, prompt });
          }
        }
      }
      return result;
    }, [channel, channelId, threadRootId]);
    const [closed, setClosed] = React.useState(new Set<string>());
    React.useEffect(() => {
      const finalIds = new Set<string>();
      const stops = candidates.map(({ head, prompt }) => watchOperatorProgress(session, head,
        prompt.raw.operator.round, lines => {
          const final = operatorDisplayState("open", lines) !== "open";
          if (final === finalIds.has(head.id)) return;
          if (final) finalIds.add(head.id); else finalIds.delete(head.id);
          setClosed(new Set(finalIds));
        }));
      setClosed(new Set(finalIds));
      return () => { for (const stop of stops) stop?.(); };
    }, [session, candidates]);
    const open = candidates.filter(({ head }) => !closed.has(head.id));
    if (!open.length) return null;
    open.sort((a, b) => a.head.createdAt - b.head.createdAt || a.head.id.localeCompare(b.head.id));
    const oldest = open[0];
    const root = oldest.prompt.raw.operator.round;
    return h("div", { "data-el-choice": "", className: "el-operator-shortcut" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, blockingQuestions(open.length)),
      h(QuestionLink, { session, channelId, root, anchor: oldest.head.root, operatorAuthor: oldest.head.pubkey }, "Answer in thread"));
  }

  function OperatorRound({ message }: MessageProps) {
    const connection = useConnection();
    return h(OperatorRoundBody, { key: connectionKey(connection, message.id), session: readySession(connection), message });
  }

  // The round links to its original questions, which own all answer controls.
  function RoundMessage({ message }: MessageProps) {
    const session = readySession(useConnection());
    const content = message.sourceContent ?? message.content;
    const round = parseAskRound(content);
    const [events, setEvents] = React.useState(emptyThreadEvents);
    React.useEffect(() => {
      setEvents(emptyThreadEvents);
      if (!session?.observe || !HEX_64.test(message.id)) return;
      // Without the thread read the summary text below is still the whole round.
      try { return watchChoiceThread(session, message.channelId, message.id, setEvents); } catch { /* text remains */ }
    }, [session, message.channelId, message.id]);
    const channel = usePromptChannel(session, message.channelId);
    if (!round) return h("span", null, message.content);
    const delivered = session ? events.filter(event => deliveredEvent(event) && inCodingThread(event, message.channelId, message.id)) : [];
    const entries = delivered.map(askEntry);
    const questions: { event: VisibleEvent; prompt: ParsedChoice }[] = [];
    const promptCounts = new Map<string, number>();
    const replies = new Map<string, FoundReply[]>();
    for (const event of delivered) {
      const prompt = parseChoice(event.content);
      if (prompt?.kind === "question" && event.id !== message.id) {
        promptCounts.set(prompt.id, (promptCounts.get(prompt.id) ?? 0) + 1);
        if (event.pubkey === (message.signerId ?? message.authorId)) questions.push({ event, prompt });
      }
      const response = parseChoiceResponse(event.content);
      // inCodingThread above found its one reply tag.
      if (response) addReply(replies, { row: { id: event.id, authorId: event.pubkey, createdAt: event.created_at, replyParentId: replyParentOf(event) }, response });
    }
    const records = questions.sort((a, b) => a.event.created_at - b.event.created_at || a.event.id.localeCompare(b.event.id))
      .map(({ event, prompt }) => {
        const candidates = replies.get(prompt.id) ?? [];
        const matched = (promptCounts.get(prompt.id) ?? 0) > 1 ? candidates.filter(({ row }) => row.replyParentId === event.id) : candidates;
        const submitted = submittedChoice({ id: event.id, authorId: event.pubkey, createdAt: event.created_at }, prompt, matched, message.id);
        const receipt = channel.anchors.get(event.id)?.some(head => acceptedCodingAnswerId(head.event, event));
        const final = askFinalState(askStateLines(event.id, event.pubkey, entries));
        return { event, prompt, waiting: !submitted && !receipt && !final && channel.status === "ready" };
      });
    const pending = records.filter(q => q.waiting);
    const partial = records.length < round.total;
    const showSummary = partial || channel.status !== "ready";
    const first = pending[0] ?? records[0];
    const action = (q: { event: VisibleEvent; prompt: ParsedChoice; waiting: boolean }) => h(QuestionLink, { session, channelId: message.channelId, root: message.id, anchor: q.event.id },
      q.waiting ? "Answer in thread" : "View question");
    return h("article", { "data-el-choice": "", className: "el-operator-index", "aria-label": "Question round" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, pending.length ? blockingQuestions(pending.length) :
        showSummary ? "Question round" : "No questions waiting"),
      first ? h("div", { className: "el-operator-index-line" }, h("span", null, first.prompt.title), action(first)) : null,
      showSummary && round.text ? h("p", { className: "el-choice-body" }, round.text) : null,
      partial && records.length > 0 ? h("small", null, `Showing ${records.length} of ${round.total} questions.`) : null,
      records.length > 1 ? h("details", null, h("summary", null, `All ${records.length} questions`),
        h("ol", null, records.map(q => h("li", { key: q.event.id }, q.prompt.title, " · ", action(q))))) : null);
  }

  function ChoiceReply({ message }: MessageProps) {
    const session = readySession(useConnection());
    const root = message.threadRootId;
    const [events, setEvents] = React.useState(emptyThreadEvents);
    React.useEffect(() => {
      setEvents(emptyThreadEvents);
      if (session?.observe && root) return watchChoiceThread(session, message.channelId, root, setEvents);
    }, [session, message.channelId, root]);
    const response = events.find((row) => row.id === message.id && row.pubkey === message.authorId && deliveredEvent(row));
    const command = parseChoiceResponse(message.sourceContent ?? message.content);
    if (response && command) for (const event of events) {
      if (!inCodingThread(event, message.channelId, root)) continue;
      const prompt = parseChoice(event.content);
      if (prompt?.id !== command.promptId) continue;
      const answer = codingAnswerFromEvent(response, event, prompt);
      if (answer) return h("div", null, h("span", null, "Selected ", h("strong", null, answer.answer)),
        h("details", null, h("summary", null, "Original reply"), h("code", null, message.sourceContent ?? message.content)));
    }
    return command ? h("details", null, h("summary", null, "Coding prompt reply"), h("code", null, message.sourceContent ?? message.content)) : h("span", null, message.content);
  }


  return { QuestionLink, OperatorRound, ChannelQuestionShortcut, RoundMessage, ChoiceReply };
}
