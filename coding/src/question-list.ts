// The questions of a work thread: the work panel's list of shared and marked questions with their answers, and the
// compact shortcut to the first open one.
import type { ReactElement, ReactNode } from "react";
import {
  addReply,
  askFinalState,
  askStateLabel,
  askStateLines,
  parseChoice,
  parseChoiceResponse,
  submittedChoice,
  type AskStateLine,
  type FoundReply,
  type ParsedChoice,
} from "./choice";
import { acceptedCodingAnswerId, codingAnswerFromEvent, inCodingThread, replyParentOf } from "./coding-question";
import type { ChannelRow, CodingSession } from "./host";
import { parseStringLists } from "./json";
import { deliveredEvent, readConfirmed, readPromptArtifact } from "./questions-buzz";
import { AGENT_PROMPT_TYPE, parseAgentPrompt, resolvedArtifactPrompt } from "./questions-protocol";
import type { CodingRuntime, ThreadRead } from "./runtime";
import type { VisibleEvent } from "./standard/host";
import { CODING_ANSWER_TYPE, loadingPrompts, watchPromptChannel, type ChannelHead } from "./watch";

/** One shared or marked question in the work panel's list. */
export type QuestionPart = { key?: string; title: string; state: string | undefined; answer?: string | false | null | undefined; messageId: string };
export type RenderLink = (part: QuestionPart) => ReactElement;
/** A question listed in the work panel: a shared prompt's head, or a marked question with its answer so far. */
type QuestionRecord =
  | { head: ChannelHead }
  | { head?: undefined; row: ChannelRow; prompt: ParsedChoice; receipt: VisibleEvent | undefined; submitted: { answer: string; messageId: string } | null; final: AskStateLine | null };

/** deliveredEvent for a thread row that may be absent (a thread read's root). */
function deliveredRow(row: ChannelRow | undefined): row is ChannelRow {
  return Boolean(deliveredEvent(row));
}

export function createQuestionList({ React, h, useThreadRead }: CodingRuntime) {
  // Resolve a shared question against its creation before showing it to an operator.
  // The index uses the same verified parts and answers as the full checklist.
  function useSharedQuestionParts(session: CodingSession, heads: readonly ChannelHead[]) {
    const [parts, setParts] = React.useState(() => new Map<string, QuestionPart[] | null>());
    const cache = React.useRef(new Map<string, QuestionPart[] | null>());
    const sources = JSON.stringify(heads.map(({ id, h, root, d }) => [id, h, root, d]));
    React.useEffect(() => {
      let live = true;
      const requests = parseStringLists(sources);
      const wanted = new Set(requests.map(([id]) => id));
      for (const id of cache.current.keys()) if (!wanted.has(id)) cache.current.delete(id);
      async function load() {
        for (const [id, channelId, root, d] of requests) {
          if (cache.current.has(id)) continue;
          let rows: QuestionPart[] | null;
          try {
            const artifact = await readPromptArtifact(session, channelId, root, d);
            const { prompt, permission } = resolvedArtifactPrompt(artifact);
            const state = prompt ? { open: "Needs an answer", answered: "Answered", cancelled: "Cancelled" }[prompt.state] : undefined;
            rows = prompt && !permission ? prompt.questions.map((part) => ({ key: d + "/" + part.id,
              title: part.question, state, answer: prompt.answer?.[part.id]?.join(", "), messageId: root })) : [];
          } catch { rows = null; }
          if (!live) return;
          cache.current.set(id, rows);
          setParts(new Map(cache.current));
        }
      }
      void load();
      return () => { live = false; };
    }, [session, sources]);
    return parts;
  }
  function MarkedQuestionItem({ session, row, prompt, submitted, receipt, final, root, renderLink }: {
    session: CodingSession; row: ChannelRow; prompt: ParsedChoice; submitted: { answer: string; messageId: string } | null;
    receipt: VisibleEvent | undefined; final: AskStateLine | null; root: string; renderLink: RenderLink;
  }) {
    const [verified, setVerified] = React.useState<{ answer: { answer: string | false | null; messageId: string } | null } | null>(null);
    React.useEffect(() => {
      if (!receipt) return;
      let current = true;
      async function verify() {
        const read = (id: string) => readConfirmed(session, [{ kinds: [9], "#h": [row.channelId], ids: [id], limit: 1 }])
          .then((events) => events.find((event) => event.id === id && deliveredEvent(event)));
        const anchor = await read(row.id);
        const answerId = anchor && inCodingThread(anchor, row.channelId, root) && acceptedCodingAnswerId(receipt, anchor);
        const event = answerId && await read(answerId);
        const answer = event && codingAnswerFromEvent(event, anchor, prompt);
        if (!answer) return null;
        const parent = replyParentOf(event);
        return { answer: answer.answer, messageId: parent === row.id ? event.id : row.id };
      }
      void verify().then((answer) => { if (current) setVerified({ answer }); },
        () => { if (current) setVerified({ answer: null }); });
      return () => { current = false; };
    }, [session, row.channelId, root, row.id, receipt?.id, row.sourceContent, row.content]);
    const state = receipt ? !verified ? "Checking answer" : verified.answer ? "Answered" : "Answer unavailable"
      : final ? askStateLabel(final.state) : submitted ? "Submitted" : "Needs an answer";
    const result = receipt ? verified?.answer : submitted;
    return h("li", null, renderLink({ key: row.id, title: prompt.title, state, answer: result?.answer, messageId: result?.messageId ?? row.id }));
  }

  function OperatorQuestions({ session, channelId, root, renderLink, openQuestion, agent, thread }: {
    session: CodingSession; channelId: string; root: string; renderLink?: RenderLink | undefined;
    openQuestion?: ((messageId: string) => void) | undefined; agent?: string | undefined; thread?: ThreadRead;
  }) {
    const compact = Boolean(openQuestion);
    const own = useThreadRead(session, channelId, thread ? null : root, false);
    const { snapshot, reader } = thread ?? own;
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => watchPromptChannel(session, channelId, setChannel, compact), [session, channelId, compact]);
    const unavailable = channel.status === "restricted" || channel.status === "error" || snapshot?.status === "error";
    const loading = !snapshot || snapshot.resumed || snapshot.status === "idle" || channel.status === "loading";
    const rows = unavailable || loading ? [] : [snapshot.root, ...snapshot.replies].filter((row): row is ChannelRow =>
      deliveredRow(row) && row.audience !== "agents" && row.channelId === channelId &&
      (row.id === root || row.threadRootId === root));
    const replies = new Map<string, FoundReply[]>();
    const questions = new Map<string, ParsedChoice>();
    const ids = new Set<string>();
    const ambiguous = new Set<string>();
    for (const row of rows) {
      const content = row.sourceContent ?? row.content;
      const prompt = parseChoice(content);
      if (prompt?.kind === "question") {
        if (ids.has(prompt.id)) ambiguous.add(prompt.id);
        ids.add(prompt.id);
        questions.set(row.id, prompt);
      }
      const response = parseChoiceResponse(content);
      if (response) addReply(replies, { row, response });
    }
    const records: QuestionRecord[] = [];
    const sharedHeads: ChannelHead[] = [];
    const entries = rows.map((row) => ({ id: row.id, author: row.signerId ?? row.authorId,
      content: row.sourceContent ?? row.content, at: row.createdAt }));
    for (const row of rows) {
      if (agent && (row.signerId ?? row.authorId) !== agent) continue;
      const heads = channel.anchors.get(row.id) ?? [];
      const shared = heads.filter((head) => head.type === AGENT_PROMPT_TYPE);
      if (shared.length) {
        for (const head of shared) {
          const parsed = parseAgentPrompt(head.content, head.pubkey);
          if (parsed && !parsed.raw.permission) {
            records.push({ head });
            sharedHeads.push(head);
          }
        }
        continue;
      }
      const prompt = questions.get(row.id);
      if (!prompt) continue;
      const receipt = heads.find((head) => head.type === CODING_ANSWER_TYPE && head.d === prompt.id &&
        head.pubkey === (row.signerId ?? row.authorId))?.event;
      const matching = replies.get(prompt.id) ?? [];
      const submitted = submittedChoice(row, prompt,
        ambiguous.has(prompt.id) ? matching.filter((entry) => entry.row.replyParentId === row.id) : matching, root);
      const final = askFinalState(askStateLines(row.id, row.signerId ?? row.authorId, entries));
      records.push({ row, prompt, receipt, submitted, final });
    }
    const parts = useSharedQuestionParts(session, sharedHeads);
    const more = snapshot?.canLoadMore;
    const pending = loading || snapshot?.status === "loading";
    const open: { title: string; messageId: string }[] = [];
    const items: ReactNode[] = [];
    const openItems: ReactNode[] = [];
    let incomplete = Boolean(more || snapshot?.limited);
    for (const record of records) {
      if (record.head) {
        const rows = parts.get(record.head.id);
        if (!rows) {
          incomplete = true;
          if (!compact) items.push(h("li", { key: record.head.id, role: "status" },
            rows === null ? "Could not read the shared question." : "Loading shared question…"));
          continue;
        }
        for (const part of rows) {
          const waiting = part.state === "Needs an answer";
          if (waiting) open.push(part);
          // A full list (not compact) is drawn with renderLink.
          if (!compact && renderLink) (waiting ? openItems : items).push(h("li", { key: part.key }, renderLink(part)));
        }
      } else {
        const { row, prompt, submitted, receipt, final } = record;
        // Open means no final state line from the asking session and no !choose reply or receipt.
        const waiting = !submitted && !receipt && !final;
        if (waiting) open.push({ title: prompt.title, messageId: row.id });
        if (!compact && renderLink) (waiting ? openItems : items).push(h(MarkedQuestionItem, { key: row.id + ":" + (receipt?.id ?? ""),
          session, row, prompt, submitted, receipt, final, root, renderLink }));
      }
    }
    if (compact) {
      // A compact list is drawn with openQuestion.
      if (!open.length || pending || unavailable || channel.status !== "ready" || !openQuestion) return null;
      const label = open.length === 1 ? "1 question needs you" : open.length + " questions need you";
      const target = open[0].messageId;
      return h("button", { type: "button", className: "el-deck-question-shortcut", "data-question-shortcut": target,
        onClick: () => openQuestion(target) },
        h("strong", null, label + (incomplete ? " in loaded messages" : "")),
        h("span", null, open[0].title));
    }
    items.unshift(...openItems);
    // An empty section would lead the panel with nothing to do; say nothing until there is a question.
    if (!items.length && !unavailable && !more) return null;
    return h("section", { className: "el-operator-questions", "aria-label": "Questions for you" },
      h("h2", null, openItems.length ? `Questions for you · ${openItems.length} open` : "Questions for you"),
      items.length ? h("ul", null, items) : h("p", { role: "status" }, unavailable ? "Could not load questions for this thread."
        : pending ? "Loading questions…" : "No questions in the loaded messages."),
      !unavailable && items.length > 0 && snapshot?.limited && !more && h("p", null, "Showing questions in the loaded messages."),
      !unavailable && more && h("button", { type: "button", disabled: pending,
        onClick: () => void reader.current?.loadMore().catch(() => {}) }, "Load more questions"));
  }

  return OperatorQuestions;
}
