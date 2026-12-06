// apply(ctx): Coding controls' message renderers, accessories, panels, composer tool and agent tools. The components
// share the plugin's React, its relay and navigation, so they stay in this one closure, moved from the hand-written
// plugin.js as they were; where typing needed a change to the code, a comment beside it says why it changes nothing.
import type { Dispatch, FormEvent, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject, SetStateAction, SyntheticEvent } from "react";
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import { registerCodingAgentTools } from "./agent-tools";
import {
  CAPTURE_PANEL,
  captureReplyTime,
  captureTime,
  evidenceCategoryOrder,
  evidencePickerLabels,
  isCaptureDocument,
  isCaptureReply,
  readCaptureDocument,
  uniqueCaptureKind,
  workEvidenceItems,
  type EvidenceItem,
} from "./capture";
import {
  askFinalState,
  askStateLabel,
  askStateLines,
  choiceAckText,
  choiceQuestionText,
  choiceResponse,
  letteredChoice,
  navigationFailure,
  parseAskRound,
  parseChoice,
  parseChoiceResponse,
  type AskEntry,
  type AskStateLine,
  type ChoicePrompt,
  type ChoiceResponse,
  type ParsedChoice,
} from "./choice";
import { acceptedCodingAnswerId, codingAnswerFromEvent, inCodingThread } from "./coding-question";
import { HEX_64, isHex64 } from "./constants";
import { readPermissionDecisionFeed, type DecisionFeed } from "./decision-feed";
import type {
  AccessoryProps,
  ChannelList,
  ChannelRow,
  CodingPanelProps,
  CodingSession,
  ConversationTarget,
  HostContext,
  MessageProps,
  PanelContext,
  ThreadReader,
  ThreadSnapshot,
  ToolProps,
  VisibleEvent,
} from "./host";
import { deliveryOf, isOneOf, messageOf, parseStringList, parseStringLists } from "./json";
import { parseCodingPlan, PLAN_TAG, type PlanEvidence, type PlanItem } from "./plan";
import { deliveredEvent, publishPromptArtifact, readConfirmed, readPromptArtifact, waitForOutboxDelivery, watchOperatorProgress } from "./questions-buzz";
import { createQuestionCard, hasHead, type HeadedArtifact } from "./questions-card";
import {
  AGENT_PROMPT_TYPE,
  operatorDisplayState,
  operatorOrigin,
  operatorRound,
  parseAgentPrompt,
  parseOperatorRound,
  resolvedArtifactPrompt,
  UUID,
  type OperatorPrompt,
  type PromptArtifact,
  type RoundEntry,
} from "./questions-protocol";
import { questionCardStyles } from "./questions-styles";
import { CHOICE_CSS } from "./styles";
import { latestPromptSuggestions, parsePromptSuggestions, suggestionFooter, type SuggestionSource } from "./suggestions";
import {
  CODING_ANSWER_TYPE,
  emptyThreadEvents,
  loadingPrompts,
  messageSession,
  watchAskStates,
  watchChoiceThread,
  watchPromptChannel,
  type ChannelHead,
  type PromptChannelState,
} from "./watch";

declare function announceVersion(): void;

/** A link that opens a message in its thread: its fallback href and the click that asks Buzz to reveal it. */
type MessageLinkProps = { href: string; onClick: (event: MouseEvent<HTMLAnchorElement>) => void };
type MessageLink = (messageId: string) => MessageLinkProps;
/** Opens a step's evidence in the work panel's Evidence view. */
type OpenStepEvidence = (ref: PlanEvidence, step: { index: number; title: string }) => void;
/** The work panel's evidence view: the category filter and the item shown. */
type EvidenceSelection = { filter: string | null; item: EvidenceItem | null | undefined };
/** One shared or marked question in the work panel's list. */
type QuestionPart = { key?: string; title: string; state: string | undefined; answer?: string | false | null | undefined; messageId: string };
type RenderLink = (part: QuestionPart) => ReactElement;
/** A !choose reply found in a thread: the row (or the event read as one) and its answer. */
type ReplyRow = Readonly<{ id: string; authorId: string; signerId?: string | undefined; createdAt: number; replyParentId?: string | undefined }>;
type FoundReply = { row: ReplyRow; response: ChoiceResponse };
/** The question an Operator anchor message carries: its artifact `d` (when marked) and the text to show without it. */
type OperatorAnchor = { d?: string; fallback: string };
/** A work-panel draft of a reply about a capture, with its delivery once sent. */
type CaptureDraft =
  | { state: "editing" | "sending"; text: string; seconds: number | null; id?: string | undefined }
  | { state: "queued" | "unknown"; text: string; seconds: number | null; id: string };
type CaptureStore = {
  get(key: string): CaptureDraft | undefined;
  set(key: string, value: CaptureDraft | undefined): void;
  subscribe(listener: () => void): () => void;
};
/** What the decision feed reports to its caller. */
type DecisionFeedSnapshot = DecisionFeed | { status: "loading" | "error"; items: [] };
/** The thread reader a component owns, and its latest snapshot. */
type ThreadRead = { snapshot: ThreadSnapshot | null; reader: RefObject<ThreadReader | null> };

/** Whether a panel was opened from a thread, as the work panel needs. */
function hasRoot(context: PanelContext): context is PanelContext & { rootId: string } {
  return Boolean(context.rootId);
}
/** deliveredEvent for a thread row that may be absent (a thread read's root). */
function deliveredRow(row: ChannelRow | undefined): row is ChannelRow {
  return Boolean(deliveredEvent(row));
}
/** One question of an Operator round with the state read from its head. */
type RoundQuestion = { entry: RoundEntry; index: number; head: ChannelHead; state: string | null | undefined };
/** Reports a round question's display state (RoundQuestionState) to its round. */
type RoundReport = (d: string, id: string, state: string | undefined) => void;
/** A question listed in the work panel: a shared prompt's head, or a marked question with its answer so far. */
type QuestionRecord =
  | { head: ChannelHead }
  | { head?: undefined; row: ChannelRow; prompt: ParsedChoice; receipt: VisibleEvent | undefined; submitted: { answer: string; messageId: string } | null; final: AskStateLine | null };

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  registerCodingAgentTools(ctx.agents);
  const React = ctx.react;
  const h = React.createElement;

  function CodingIcon() {
    return h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none",
      stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": true, focusable: false, style: { display: "inline-block", verticalAlign: "-.15em", marginInlineEnd: 8 } },
      h("path", { d: "m4 6 6 6-6 6m9 0h7" }));
  }

  const QuestionCard = createQuestionCard(React, {
    styles: questionCardStyles + BUZZ_COMPONENT_CSS, icon: CodingIcon,
  });

  function ArtifactPromptMessage({ session, artifact, reload, inRound, onStateChange }: {
    session: CodingSession; artifact: HeadedArtifact; reload(d: string): Promise<PromptArtifact>;
    inRound?: boolean; onStateChange?: (state: string | undefined) => void;
  }) {
    return h(QuestionCard, { viewer: session.viewer, artifact, reload, inRound, onStateChange,
      publish: (head, content) => publishPromptArtifact(session, head, content) });
  }

  function knownAgent(session: CodingSession, pubkey: string | undefined) {
    if (!isHex64(pubkey)) return false;
    if (session.profiles?.snapshot()?.get(pubkey)?.isAgent) return true;
    const identities = session.agentChoices?.snapshot()?.identities ?? [];
    return identities.some((identity) => (identity.pubkey ?? identity.agent?.pubkey) === pubkey);
  }

  function SuggestionMessage({ message }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const content = message.sourceContent ?? message.content;
    const known = session ? knownAgent(session, message.authorId) : false;
    return h("article", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { className: "el-choice-title", style: { whiteSpace: "pre-wrap" } },
        suggestionFooter(content, known)));
  }

  function SuggestionButtons({ source, disabled, insertText, focus }: Pick<ToolProps, "disabled" | "insertText" | "focus"> & { source: SuggestionSource }) {
    const [dismissed, setDismissed] = React.useState(false);
    React.useEffect(() => setDismissed(false), [source.messageId]);
    if (dismissed) return null;
    return h("fieldset", {
      className: "el-prompt-suggestions",
      "aria-label": "Suggested prompts to add to your draft",
      disabled,
      onKeyDown: (event: KeyboardEvent<HTMLFieldSetElement>) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setDismissed(true);
          focus();
        }
      },
    },
      h("span", null, `Add to your draft · ${source.author}`),
      source.suggestions.map((suggestion) => h("button", {
        key: suggestion.prompt,
        type: "button",
        title: suggestion.prompt,
        disabled,
        onClick: () => {
          // The host inserts at the caret in one undoable edit. It does not
          // replace the draft, resolve recipients or send the message.
          if (insertText(suggestion.prompt)) {
            setDismissed(true);
            focus();
          }
        },
      }, suggestion.label)),
      h("button", { type: "button", "aria-label": "Dismiss suggestions", disabled,
        onClick: () => { setDismissed(true); focus(); } }, "Dismiss"));
  }

  const EMPTY_PROFILES = new Map<string, never>();
  const EMPTY_AGENT_CHOICES = Object.freeze({ identities: Object.freeze([]) });
  const emptyProfiles = () => EMPTY_PROFILES;
  const emptyAgentChoices = () => EMPTY_AGENT_CHOICES;
  function useSuggestionProfiles(session: CodingSession) {
    React.useSyncExternalStore(
      session.profiles?.subscribe ?? (() => () => {}),
      session.profiles?.snapshot ?? emptyProfiles,
      session.profiles?.snapshot ?? emptyProfiles,
    );
    React.useSyncExternalStore(
      session.agentChoices?.subscribe ?? (() => () => {}),
      session.agentChoices?.snapshot ?? emptyAgentChoices,
      session.agentChoices?.snapshot ?? emptyAgentChoices,
    );
  }

  function suggestionSource(session: CodingSession, messages: readonly ChannelRow[]) {
    return latestPromptSuggestions(messages.map((message) => ({
      ...message,
      author: session.profiles?.snapshot()?.get(message.authorId)?.name ?? "agent",
    })), (pubkey) => knownAgent(session, pubkey));
  }

  function ChannelSuggestionTool(props: ToolProps) {
    const { session, channelId } = props;
    useSuggestionProfiles(session);
    const window = React.useSyncExternalStore(
      (listener) => session.channels.subscribeWindow(channelId, listener),
      () => session.channels.window(channelId),
      () => session.channels.window(channelId),
    );
    React.useEffect(() => { session.channels.ensure(channelId); }, [session, channelId]);
    const source = suggestionSource(session, window.rows ?? []);
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function ThreadSuggestionTool(props: ToolProps & { threadRootId: string }) {
    const { session, channelId, threadRootId } = props;
    useSuggestionProfiles(session);
    const thread = React.useMemo(() => session.thread(channelId, threadRootId), [session, channelId, threadRootId]);
    const snapshot = React.useSyncExternalStore(thread.subscribe, thread.snapshot, thread.snapshot);
    React.useEffect(() => {
      void thread.refresh();
      return () => thread.dispose();
    }, [thread]);
    const source = suggestionSource(session, [snapshot.root, ...(snapshot.replies ?? [])].filter((row): row is ChannelRow => Boolean(row)));
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function SuggestionTool(props: ToolProps) {
    return h("div", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      // React copies the props it is given, so passing a copy that says the thread is there changes nothing.
      props.threadRootId ? h(ThreadSuggestionTool, { ...props, threadRootId: props.threadRootId }) : h(ChannelSuggestionTool, props));
  }

  function useSharedPrompt(session: CodingSession, head: ChannelHead) {
    const [artifact, setArtifact] = React.useState<PromptArtifact | null>(null);
    const [error, setError] = React.useState("");
    const version = React.useRef(0);
    const reload = React.useCallback(async () => {
      const request = ++version.current;
      const result = await readPromptArtifact(session, head.h, head.root, head.d);
      if (request === version.current) {
        setArtifact(result);
        setError("");
      }
      return result;
    }, [session, head.h, head.root, head.d]);
    React.useEffect(() => {
      let live = true;
      void reload().catch((cause) => {
        if (live) setError(cause instanceof Error ? cause.message : String(cause));
      });
      return () => { live = false; ++version.current; };
    }, [reload, head.id]);
    return { artifact, error, reload };
  }

  function QuestionLink({ session, channelId, root, anchor, operatorAuthor, children }: {
    session: CodingSession | null; channelId: string; root: string; anchor: string; operatorAuthor?: string; children?: ReactNode;
  }) {
    const [error, setError] = React.useState("");
    const link = new URLSearchParams({ channel: channelId, id: anchor, thread: root });
    async function reveal(event: MouseEvent<HTMLAnchorElement>) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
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
    return h(React.Fragment, null, h("a", { href: "buzz://message/?" + link, onClick: reveal }, children),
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
    const heading = pending.length ? `${pending.length} blocking question${pending.length === 1 ? "" : "s"}`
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
      h("strong", { role: "status" }, `${open.length} blocking question${open.length === 1 ? "" : "s"}`),
      h(QuestionLink, { session, channelId, root, anchor: oldest.head.root, operatorAuthor: oldest.head.pubkey }, "Answer in thread"));
  }

  function OperatorRound({ message }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    return h(OperatorRoundBody, { key: `${connection.scope}:${connection.generation}:${message.id}`,
      session: connection.status === "ready" ? connection.session : null, message });
  }

  // Older Operator bridges published either a short anchor or the phone-readable question
  // without a marker. Only its verified, matching artifact can replace the ordinary body.
  function operatorAnchor(message: ChannelRow | null | undefined): OperatorAnchor | null {
    const content = message?.sourceContent ?? message?.content;
    if (!HEX_64.test(message?.id ?? "") || typeof content !== "string") return null;
    const marker = /(?:^|\n)<!-- enrichlayer\.operator\.question\.v1 ([a-f0-9-]{36}) -->\s*$/i.exec(content);
    if (marker && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(marker[1])) {
      return { d: marker[1], fallback: content.slice(0, marker.index).trimEnd() };
    }
    if (/^Question [1-9]\d? · [^\n]/.test(content) ||
        (/^Q[1-9]\d? of [1-9]\d? · [^\n]+\n/.test(content) && /\nReply `[1-9]\d?A` in this thread, or reply to this message with an option label/.test(content))) {
      return { fallback: content };
    }
    return null;
  }

  function AnchorText({ children }: { children?: ReactNode }) {
    return h("p", { style: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, children);
  }

  function SharedPrompt({ session, head, anchorMessage, fallback }: {
    session: CodingSession; head: ChannelHead; anchorMessage?: ChannelRow; fallback?: string;
  }) {
    const { artifact, error, reload } = useSharedPrompt(session, head);
    if (anchorMessage) {
      const current = artifact?.head && resolvedArtifactPrompt(artifact);
      // An Operator prompt has its creation, and its round in its operator block (operatorOrigin checked both).
      if (!current?.operator || !current.prompt || current.creation?.pubkey !== (anchorMessage.signerId ?? anchorMessage.authorId) ||
          (anchorMessage.threadRootId && operatorRound(current.prompt) !== anchorMessage.threadRootId)) {
        return h(AnchorText, null, fallback);
      }
    }
    if (error) return h("p", { role: "alert" }, `Could not load this question: ${error}`);
    if (!artifact) return h("p", { role: "status" }, "Loading question…");
    if (!hasHead(artifact)) return null;
    return h(ArtifactPromptMessage, { session, artifact, reload });
  }

  function PromptRow({ message, session, prompt, compact, anchor }: {
    message: ChannelRow; session: CodingSession | null; prompt?: ParsedChoice | null; compact?: boolean; anchor?: OperatorAnchor | null;
  }) {
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
    // The artifact's root names the anchor message. A reply's threadRootId
    // instead names the entire conversation and may contain several anchors.
    const anchors = session && channel.anchors.get(message.id);
    const heads = anchors?.filter((head) => head.type === AGENT_PROMPT_TYPE && (!anchor?.d || head.d === anchor.d));
    if (anchor) {
      // heads are read only with a session.
      if (!session || heads?.length !== 1 || isOneOf(["restricted", "error"], channel.status)) return h(AnchorText, null, anchor.fallback);
      return h(SharedPrompt, { key: heads[0].d, session, head: heads[0], anchorMessage: message, fallback: anchor.fallback });
    }
    if (session && heads?.length) return heads.map((head) => h(SharedPrompt, { key: head.d, session, head }));
    if (!prompt) return null;
    if (session && channel.status === "restricted") return h("p", { role: "status" }, "Access to this question changed.");
    if (session && channel.status === "loading") {
      return h("article", { "data-el-choice": "" },
        h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
        h("div", { className: "el-choice-title" }, h(CodingIcon), prompt.title),
        h("p", { role: "status" }, "Checking shared answer state…"));
    }
    const receipt = anchors?.find((head) => head.type === CODING_ANSWER_TYPE &&
      head.d === prompt.id && head.pubkey === (message.signerId ?? message.authorId))?.event;
    return h(LegacyChoice, { message, session, prompt, artifact: channel, receipt, compact });
  }

  function ChoiceMessage({ message, compact = false }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const prompt = parseChoice(message.sourceContent ?? message.content);
    return h(PromptRow, { key: `${connection.scope}:${connection.generation}:${message.id}`, message, session, prompt, compact });
  }

  function OperatorQuestionMessage({ message }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    return h(PromptRow, { key: `${connection.scope}:${connection.generation}:${message.id}`, message,
      session: connection.status === "ready" ? connection.session : null, anchor: operatorAnchor(message) });
  }

  function NativePromptAccessory({ message, session }: AccessoryProps) {
    // The whole-message contribution already owns marked anchors.
    if (!message || operatorAnchor(message) || parseChoice(message.sourceContent ?? message.content)) return null;
    return h(PromptRow, { message, session });
  }

  // One thread event as the entry askStateLines reads.
  function askEntry(event: VisibleEvent): AskEntry {
    return { id: event.id, author: event.pubkey, content: event.content, at: event.created_at };
  }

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
      catch (cause) { if (coding) setError(cause instanceof Error ? cause.message : String(cause)); }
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
      void resolve().catch((cause) => { if (live) setError(cause instanceof Error ? cause.message : String(cause)); });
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
        if (outgoing.current && deliveryOf(cause) !== "failed") {
          await checkDelivery();
        } else {
          outgoing.current = null;
          setQueued(false);
          setError(cause instanceof Error ? cause.message : "The answer could not be sent.");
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

  const STEP_LABELS: Readonly<Record<PlanItem["status"], string>> = { pending: "To do", in_progress: "In progress", blocked: "Blocked", skipped: "Skipped", done: "Done" };
  // Skipped steps leave the count; "x of y steps done" counts only the steps still meant to be done.
  function planCounts(items: readonly PlanItem[]) {
    const done = items.filter((item) => item.status === "done").length;
    const skipped = items.filter((item) => item.status === "skipped").length;
    return { done, skipped, counted: items.length - skipped };
  }
  function planTimeLabel(iso: string) {
    const time = new Date(iso);
    const today = time.toDateString() === new Date().toDateString();
    return h("time", { dateTime: iso, title: time.toLocaleString() }, today
      ? time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : time.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));
  }
  function PlanIssueLink({ issue }: { issue: string }) {
    const [error, setError] = React.useState("");
    const connection = messageSession({ react: React, service: ctx.relay });
    const viewer = connection?.session?.viewer;
    const scope = connection?.scope;
    const suffix = ":" + viewer;
    if (!ctx.navigation?.open || connection?.status !== "ready" || !isHex64(viewer) ||
        typeof scope !== "string" || !scope.endsWith(suffix)) return h("span", { className: "el-step-key" }, issue);
    const open = async () => {
      setError("");
      const current = ctx.relay.snapshot();
      if (current.status !== "ready" || current.scope !== scope || current.session !== connection.session) {
        setError("Return to this community to open the issue.");
        return;
      }
      try {
        const result = await ctx.navigation.open({
          version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues",
          params: { issue }, scope: { communityOrigin: scope.slice(0, -suffix.length), viewer },
        });
        if (result?.status !== "opened") setError(result?.reason || "Buzz could not open the issue.");
      } catch { setError("Buzz could not open the issue."); }
    };
    return h(React.Fragment, null,
      h("button", { type: "button", className: "el-step-key el-step-link", "aria-label": `Open issue ${issue}`, onClick: open }, issue),
      error && h("span", { role: "alert" }, " ", error));
  }
  // The chat card: one line per step; a blocker and criterion open under their step.
  function PlanSteps({ items }: { items: readonly PlanItem[] }) {
    return h("ol", { className: "el-work-plan-steps" }, items.map((item, index) => {
      const line = [h("span", { key: "title" }, item.text), h("small", { key: "state" }, STEP_LABELS[item.status])];
      const more = [
        item.status === "blocked" && item.blocker && h("p", { key: "blocker" }, h("strong", null, "Blocked by "), item.blocker.what,
          item.blocker.issue && " · ", item.blocker.issue && h(PlanIssueLink, { issue: item.blocker.issue })),
        item.criterion && h("p", { key: "criterion" }, h("strong", null, "Done when "), item.criterion),
      ].filter(Boolean);
      return h("li", { key: item.text + ":" + index, "data-state": item.status }, more.length
        ? h("details", null, h("summary", null, line), more) : line);
    }));
  }
  // The Work panel row: everything needed to judge a step stays visible; only finished steps fold.
  function PanelStep({ item, index, session, channelId, root, onEvidence, messageLink }: {
    item: PlanItem; index: number; session: CodingSession; channelId: string; root: string; onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined;
  }) {
    const [open, setOpen] = React.useState(false);
    const [opened, setOpened] = React.useState(false);
    const evidence = item.evidence ?? [];
    const head = [
      h("span", { key: "n", className: "el-step-n" }, h("span", { className: "el-sr" }, "Step "), index + 1, h("span", { className: "el-sr" }, ":")),
      h("span", { key: "title", className: "el-step-title" }, item.text),
      h("span", { key: "state", className: "el-step-badge" }, STEP_LABELS[item.status]),
    ];
    const issue = (key: string | undefined) => key ? [" · ", h(PlanIssueLink, { key: "issue", issue: key })] : null;
    const body = [
      item.status === "blocked" && item.blocker && h("p", { key: "blocker", className: "el-step-blocker" },
        h("span", null, "Blocked by"), " ", item.blocker.what, item.blocker.note ? " — " + item.blocker.note : null, issue(item.blocker.issue),
        item.blocker.since ? [" · since ", h(React.Fragment, { key: "t" }, planTimeLabel(item.blocker.since))] : null),
      onEvidence && evidence.length > 0 && h("div", { key: "evidence", className: "el-step-evidence", role: "group", "aria-label": "Evidence" },
        evidence.map((ref, i) => h("button", { type: "button", key: i, onClick: () => onEvidence(ref, { index, title: item.text }) },
          ref.label ?? ("Open " + ref.kind + (evidence.length > 1 ? " " + (i + 1) : ""))))),
      item.questionEvent && h(StepQuestion, { key: "question", session, channelId, root, messageId: item.questionEvent, messageLink }),
      item.status !== "done" && item.status !== "skipped" && (item.waits ?? []).map((wait, i) => {
        const overdue = wait.until && Date.parse(wait.until) < Date.now();
        return h("p", { key: "wait" + i, className: "el-step-wait", "data-overdue": overdue ? "" : undefined },
          h("span", null, overdue ? "Overdue" : "Waiting on"), " ", wait.what, wait.note ? " — " + wait.note : null, issue(wait.issue),
          wait.until ? [" · due ", h(React.Fragment, { key: "t" }, planTimeLabel(wait.until))]
            : wait.since ? [" · since ", h(React.Fragment, { key: "t" }, planTimeLabel(wait.since))] : null);
      }),
      item.criterion && h("p", { key: "criterion", className: "el-step-criterion" }, h("span", null, "Done when"), " ", item.criterion),
      item.detail && h("p", { key: "detail", className: "el-step-detail" }, item.detail),
      item.results !== undefined && item.results.length > 0 && h("ul", { key: "results", className: "el-step-results", "aria-label": "Results" },
        item.results.map((result, i) => h("li", { key: i }, result.url
          ? h("a", { href: result.url, target: "_blank", rel: "noopener noreferrer" }, result.title, h("span", { className: "el-sr" }, " (opens in a new tab)"))
          : result.title,
          result.note ? " — " + result.note : null))),
      item.issue && h("p", { key: "issue", className: "el-step-issue" }, h("span", null, "Issue"), " ", h("span", { className: "el-step-key" }, item.issue)),

    ].flat().filter(Boolean);
    // A finished step's details, including any question read, mount once it is first opened and then stay mounted.
    if ((item.status === "done" || item.status === "skipped") && body.length) return h("li", { "data-state": item.status },
      h("details", { className: "el-step-fold", open, onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) setOpened(true); } },
        h("summary", { className: "el-step-head" }, head), opened ? h("div", { className: "el-step-body" }, body) : null));
    return h("li", { "data-state": item.status }, h("div", { className: "el-step-head" }, head),
      body.length ? h("div", { className: "el-step-body" }, body) : null);
  }
  // A question the step waits on, answered in place; the answer posts to the thread as before.
  function StepQuestion({ session, channelId, root, messageId, messageLink }: {
    session: CodingSession; channelId: string; root: string; messageId: string; messageLink?: MessageLink | undefined;
  }) {
    const { snapshot } = useThreadRead(session, channelId, messageId, true);
    const row = snapshot?.targetStatus === "ready" ? snapshot.target : null;
    const valid = row && row.id === messageId && row.channelId === channelId && (row.threadRootId ?? row.id) === root &&
      parseChoice(row.sourceContent ?? row.content);
    return h("div", { className: "el-step-question" },
      valid ? h(ChoiceMessage, { message: row }) : snapshot && snapshot.targetStatus !== "loading"
        ? h("p", { role: "status" }, "This question is not available in the panel.") : null,
      messageLink && h("a", { className: "el-step-question-link", ...messageLink(messageId) }, "View question in chat"));
  }
  // The thread root's first line names the task; markers and markup are not part of the name.
  function threadTitle(row: ChannelRow | null | undefined) {
    const line = String(row?.sourceContent ?? row?.content ?? "").replace(/<!--[\s\S]*?-->/g, "")
      .split("\n").map((text) => text.replace(/<\/?[A-Za-z][^<>]*>/g, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^\s*(?:[#>*+-]+\s*|\d+[.)]\s+)(?:\[[ xX]\]\s+)?/, "").replace(/[*`]|(^|\W)_+|_+(?=\W|$)/g, "$1").trim()).find(Boolean);
    return line ? (line.length > 120 ? line.slice(0, 119) + "…" : line) : null;
  }
  function updatedAt(row: ChannelRow) {
    const value = [row?.editedAt, row?.createdAt].filter((time): time is number => typeof time === "number" && Number.isFinite(time)).sort((a, b) => b - a)[0];
    return value === undefined ? null : new Date(value < 1e12 ? value * 1000 : value);
  }
  function WorkNow({ title, items, updated }: { title?: string | null | undefined; items: readonly PlanItem[]; updated?: Date | null | undefined }) {
    const { done, skipped, counted } = planCounts(items);
    const currentIndex = items.findIndex((item) => item.status === "in_progress");
    const blockedIndex = items.findIndex((item) => item.status === "blocked");
    const nextIndex = items.findIndex((item) => item.status === "pending");
    const focus: [string, number] | null = currentIndex >= 0 ? ["Working on", currentIndex] : blockedIndex >= 0 ? ["Blocked at", blockedIndex]
      : nextIndex >= 0 ? ["Next", nextIndex] : null;
    const blocked = items.filter((item) => item.status === "blocked").length;
    const progress = counted === 0 ? "All steps skipped" : done === counted ? "All steps done" : `${done} of ${counted} steps done`;
    return h("header", { className: "el-work-now" },
      title ? h("h2", null, title) : null,
      h("p", { className: "el-work-progress" }, h("strong", null, progress), skipped && counted ? ` · ${skipped} skipped` : null,
        updated ? h(React.Fragment, null, " · Updated ", h("time", { dateTime: updated.toISOString(), title: updated.toLocaleString() },
          updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))) : null),
      counted ? h("progress", { max: counted, value: done, "aria-hidden": true }) : null,
      focus ? h("p", { className: "el-work-focus", "data-blocked": focus[0] === "Blocked at" ? "" : undefined },
        h("span", null, focus[0]), ` step ${focus[1] + 1}`) : null,
      blocked && focus?.[0] !== "Blocked at" ? h("p", { className: "el-work-focus", "data-blocked": "" },
        h("span", null, blocked === 1 ? "Blocked" : `${blocked} blocked`), ` · step ${blockedIndex + 1}`) : null);
  }
  function PlanSummary({ items, expanded = false, onEvidence, messageLink, panel, title, updated }: {
    items: PlanItem[]; expanded?: boolean; onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined;
    panel?: { session: CodingSession; channelId: string; root: string } | null; title?: string | null | undefined; updated?: Date | null;
  }) {
    const current = items.find((item) => item.status === "in_progress");
    const { done, counted } = planCounts(items);
    const [open, setOpen] = React.useState(expanded);
    if (panel) return h("section", { className: "el-work-plan", "data-el-choice": "", "aria-label": "Work plan" },
      h("style", null, CHOICE_CSS),
      h(WorkNow, { title, items, updated }),
      h("ol", { className: "el-work-plan-steps", role: "list" }, items.map((item, index) => h(PanelStep, { key: item.text + ":" + index, item, index,
        session: panel.session, channelId: panel.channelId, root: panel.root, onEvidence, messageLink }))));
    return h("details", { className: "el-work-plan", "data-el-choice": "", "data-compact-work-plan": expanded ? undefined : "", open,
      onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open) },
      h("style", null, CHOICE_CSS),
      h("summary", null, h("strong", null, "Work plan"), " · ", counted ? `${done} of ${counted} done` : "all skipped",
        current && !open ? h("span", { className: "el-work-plan-current" }, "Now: ", current.text) : null),
      h(PlanSteps, { items }));
  }
  function PlanMessage({ message }: MessageProps) {
    const items = parseCodingPlan(message.sourceContent ?? message.content);
    return items ? h(PlanSummary, { items, expanded: true }) : null;
  }
  // Exact reads let the host reconcile the author's edits and deletions,
  // even when the plan's original message has scrolled out of thread history.
  function useThreadRead(session: CodingSession, channelId: string, messageId: string | null | undefined, exact: boolean): ThreadRead {
    const [snapshot, setSnapshot] = React.useState<ThreadSnapshot | null>(null);
    const reader = React.useRef<ThreadReader | null>(null);
    React.useEffect(() => {
      if (!messageId) return;
      const view = session.thread(channelId, messageId, { exact });
      reader.current = view;
      const update = () => setSnapshot(view.snapshot());
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); reader.current = null; view.dispose(); };
    }, [session, channelId, messageId, exact]);
    return { snapshot, reader };
  }
  function RetainedPlan({ session, channelId, root, anchor, panel, onEvidence, messageLink, title }: {
    session: CodingSession; channelId: string; root: string; anchor: VisibleEvent; panel: boolean;
    onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined; title?: string | null | undefined;
  }) {
    const { snapshot } = useThreadRead(session, channelId, anchor.id, true);
    if (snapshot?.targetStatus === "error" || snapshot?.status === "error") {
      return h("small", { role: "status" }, "Could not refresh the work plan. Open its message in the thread.");
    }
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (!row || row.id !== anchor.id || row.authorId !== anchor.pubkey || row.channelId !== channelId || row.threadRootId !== root) {
      return panel ? h("p", { role: "status" }, !snapshot || snapshot.targetStatus === "loading" ? "Loading checklist…" : "This checklist is no longer available.") : null;
    }
    const items = parseCodingPlan(row.sourceContent ?? row.content);
    return items ? h(PlanSummary, { items, expanded: panel, onEvidence, messageLink, title, updated: panel ? updatedAt(row) : null,
      panel: panel ? { session, channelId, root } : null }) : panel ? h("p", null, "This message no longer contains a checklist.") : null;
  }
  // Drafts belong to the connected viewer session, thread and attached capture.
  // Keep pending delivery with the draft when the operator switches panes.
  const captureDrafts = new WeakMap<CodingSession, CaptureStore>();
  function captureStore(session: CodingSession): CaptureStore {
    const existing = captureDrafts.get(session);
    if (existing) return existing;
    const drafts = new Map<string, CaptureDraft>(), listeners = new Set<() => void>();
    const store: CaptureStore = {
      get: (key) => drafts.get(key),
      set(key, value) {
        if (value) drafts.set(key, value); else drafts.delete(key);
        for (const listener of listeners) listener();
      },
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    };
    captureDrafts.set(session, store);
    return store;
  }
  function CaptureDiscussion({ session, channelId, root, item, media, reader, description }: {
    session: CodingSession; channelId: string; root: string; item: EvidenceItem; media: RefObject<HTMLMediaElement | null>;
    reader: RefObject<ThreadReader | null>; description?: string | undefined;
  }) {
    const store = captureStore(session);
    const key = JSON.stringify([channelId, root, item.key]);
    const draft = React.useSyncExternalStore(store.subscribe, () => store.get(key));
    const [notice, setNotice] = React.useState("");
    const trigger = React.useRef<HTMLButtonElement>(null), input = React.useRef<HTMLTextAreaElement>(null), focus = React.useRef<"draft" | "trigger" | null>(null);
    const active = draft?.state === "editing";
    function begin() {
      if (store.get(key)) return;
      const video = item.kind === "video" && media.current;
      if (video && !video.paused) video.pause();
      const seconds = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      setNotice("");
      focus.current = "draft";
      store.set(key, { state: "editing", text: "", seconds });
    }
    React.useLayoutEffect(() => {
      if (focus.current === "draft" && active) input.current?.focus();
      if (focus.current === "trigger" && !draft) trigger.current?.focus();
      focus.current = null;
    }, [active, Boolean(draft)]);
    function delivered(id: string | undefined) {
      if (store.get(key)?.id !== id) return;
      store.set(key, undefined);
      setNotice("Reply sent.");
    }
    async function checkDelivery(entry: CaptureDraft & { id: string }) {
      try {
        const rows = await readConfirmed(session, [{ ids: [entry.id], kinds: [9], "#h": [channelId], limit: 1 }]);
        if (rows.some((event) => event.id === entry.id && event.pubkey === session.viewer)) {
          delivered(entry.id);
          return;
        }
      } catch { /* A missing receipt leaves the original send pending. */ }
      if (store.get(key)?.id !== entry.id) return;
      const pending = session.outbox?.snapshot().find((event) => event.event.id === entry.id);
      if (pending?.delivery === "failed" || pending?.refused) {
        setNotice(pending.error || "Buzz could not send this reply.");
        store.set(key, { text: entry.text, seconds: entry.seconds, state: "editing" });
      } else store.set(key, { ...entry, state: "unknown" });
    }
    async function send(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const current = store.get(key);
      if (!current || current.state !== "editing" || !current.text.trim()) return;
      const source = reader.current?.snapshot();
      const row = source?.target;
      if (ctx.relay.snapshot().session !== session || source?.status === "error" || source?.targetStatus !== "ready" || row?.id !== item.messageId ||
        row.audience === "agents" || row.channelId !== channelId || (row.threadRootId ?? row.id) !== root ||
        uniqueCaptureKind(row, item.url) !== item.kind) {
        setNotice("This capture is no longer available to reply to.");
        return;
      }
      const content = (current.seconds === null ? "" : "[" + captureTime(current.seconds) + "] ") + current.text.trim();
      let id: string | undefined;
      const enqueue = () => {
        const mentions = HEX_64.test(row.authorId) && row.authorId !== session.viewer ? [row.authorId] : [];
        id = session.messages.reply(channelId, root, content, mentions, [], row.id, [], {}, item.url);
        store.set(key, { ...current, state: "sending", id });
        return id;
      };
      try {
        setNotice("");
        store.set(key, { ...current, state: "sending" });
        if (session.outbox) {
          await waitForOutboxDelivery(session.outbox, enqueue);
          delivered(id);
        } else {
          const queued = enqueue();
          store.set(key, { ...current, state: "queued", id: queued });
        }
      } catch (error) {
        if (id && deliveryOf(error) !== "failed") { await checkDelivery({ ...current, id }); return; }
        store.set(key, { ...current, state: "editing" });
        // An Error's message is text already.
        setNotice(String(messageOf(error) || "Buzz could not send the reply."));
      }
    }
    if (!draft) return h(React.Fragment, null,
      h("button", { type: "button", ref: trigger, onClick: begin, "aria-label": `Discuss ${description || item.label}` }, "Discuss this capture"),
      notice && h("small", { role: "status" }, notice));
    if (!active) return h("p", { role: "status" }, draft.state === "unknown" ? "Buzz has not confirmed this reply. " :
      draft.state === "queued" ? "Reply queued in Buzz. " : "Sending reply…",
      (draft.state === "queued" || draft.state === "unknown") && h("button", { type: "button", onClick: () => checkDelivery(draft) }, "Check delivery"));
    return h("form", { className: "el-capture-discussion", onSubmit: send },
      h("label", null, "Reply about ", item.label, draft.seconds !== null ? " at " + captureTime(draft.seconds) : "",
        h("textarea", { ref: input, rows: 3, maxLength: 8000, value: draft.text,
          onInput: (event) => store.set(key, { ...draft, text: event.currentTarget.value }) })),
      h("button", { type: "submit", disabled: !draft.text.trim() }, "Send reply"),
      h("button", { type: "button", onClick: () => { focus.current = "trigger"; store.set(key, undefined); setNotice(""); } }, "Cancel"),
      notice && h("small", { role: "status" }, notice));
  }

  function EvidencePreview({ session, channelId, root, item, openMedia, messageLink, documents, snapshot, reader, seconds, description }: {
    session: CodingSession; channelId: string; root: string; item: EvidenceItem; openMedia?: PanelContext["openMedia"];
    messageLink?: MessageLink | undefined; documents: ReadonlyMap<string, unknown>; snapshot: ThreadSnapshot | null;
    reader: RefObject<ThreadReader | null>; seconds?: number | null | undefined; description?: string | undefined;
  }) {
    const [failed, setFailed] = React.useState(false);
    const media = React.useRef<HTMLMediaElement>(null);
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (snapshot?.status === "error" || snapshot?.targetStatus === "error") return h("p", { role: "status" },
      "Could not load the attachment. ", h("button", { type: "button", onClick: () => void reader.current?.refresh().catch(() => {}) }, "Retry"));
    if (!row && snapshot?.targetStatus !== "unavailable") return h("p", { role: "status" }, "Loading attachment…");
    const current = row && row.audience !== "agents" && row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.id === item.messageId && workEvidenceItems(row, documents).find((entry) => entry.key === item.key);
    if (!current) return h("p", { role: "status" }, "This evidence is no longer available in this thread.");
    if (current.kind === "review") return h("figure", null, h("figcaption", null, current.label),
      h("a", { className: "el-evidence-link", href: current.url, target: "_blank", rel: "noopener noreferrer" }, "Open full evidence review"));
    if (current.kind === "file") return h("figure", null, h("figcaption", null, current.label),
      // Only the work panel shows files, and it passes messageLink.
      h("a", { className: "el-evidence-link", ...messageLink?.(row.id) }, "View file in chat"));
    const attachment = row.attachments.find((file) => file.url === current.url && file.kind === current.kind);
    // current is one of this row's attachments (workEvidenceItems), so this finds it.
    if (!attachment) return h("p", { role: "status" }, "This evidence is no longer available in this thread.");
    const src = session.media(attachment.url);
    const name = current.label;
    const caption = description || name;
    if (!src || failed) return h("p", { role: "status" }, "Buzz could not display ", name, ". ",
      src && h("button", { type: "button", onClick: () => setFailed(false) }, "Retry preview"));
    return h("figure", null,
      h("figcaption", null, caption, attachment.name && !caption.includes(attachment.name) && h("small", { className: "el-evidence-filename" }, attachment.name)),
      h("div", { className: "el-evidence-actions" },
        openMedia && attachment.kind !== "audio" && h("button", { type: "button", onClick: () => openMedia(row.id, attachment) }, "Open in viewer"),
        ["image", "video"].includes(attachment.kind) && h(CaptureDiscussion, { session, channelId, root, item: current, media, reader, description })),
      attachment.kind === "image"
      ? h("img", { src, alt: name, onError: () => setFailed(true) })
      : h(attachment.kind, { src, ref: media, controls: true, preload: "metadata", "aria-label": name, onError: () => setFailed(true),
        onLoadedMetadata: (event) => {
          const time = seconds ?? captureStore(session).get(JSON.stringify([channelId, root, item.key]))?.seconds;
          if (time != null && Number.isFinite(time)) event.currentTarget.currentTime = time;
        } }));
  }
  function useCaptureDocuments(session: CodingSession, posts: readonly ChannelRow[]) {
    const urls = new Set(posts.flatMap((post) => (post.attachments ?? []).filter(isCaptureDocument).map((file) => file.url)));
    const sources = JSON.stringify([...urls].sort());
    const [documents, setDocuments] = React.useState(() => new Map<string, unknown>());
    const [retry, setRetry] = React.useState(0);
    const cache = React.useRef(new Map<string, unknown>());
    React.useEffect(() => {
      const controller = new AbortController();
      const current = cache.current;
      const wanted = new Set(parseStringList(sources));
      for (const url of current.keys()) if (!wanted.has(url)) current.delete(url);
      if (current.size !== documents.size) setDocuments(new Map(current));
      async function load() {
        for (const url of wanted) {
          if (current.has(url)) continue;
          let doc: unknown;
          try {
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
            doc = await readCaptureDocument(session, url, signal);
          }
          catch { doc = null; }
          if (controller.signal.aborted) return;
          current.set(url, doc);
          setDocuments(new Map(current));
        }
      }
      void load();
      return () => controller.abort();
    }, [session, sources, retry]);
    const loading = [...urls].some((url) => !documents.has(url));
    const failed = [...urls].filter((url) => documents.has(url) && !documents.get(url));
    function retryMetadata() {
      for (const url of failed) cache.current.delete(url);
      setDocuments(new Map(cache.current));
      setRetry((count) => count + 1);
    }
    return { documents, loading, failed, retryMetadata };
  }
  function WorkEvidence({ session, channelId, root, openMedia, selection, select, messageLink }: {
    session: CodingSession; channelId: string; root: string; openMedia?: PanelContext["openMedia"];
    selection: EvidenceSelection; select: Dispatch<SetStateAction<EvidenceSelection>>; messageLink: MessageLink;
  }) {
    const { snapshot, reader } = useThreadRead(session, channelId, root, false);
    const rows = [...(snapshot?.replies ?? [])].reverse();
    if (snapshot?.root) rows.push(snapshot.root);
    const posts = rows.filter((row) => row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.audience !== "agents");
    const { filter, item } = selection;
    // An exact read keeps the selected capture and its metadata together as chat advances.
    const exact = useThreadRead(session, channelId, item?.messageId, true);
    const retained = exact.snapshot?.targetStatus === "ready" && exact.snapshot.target;
    if (retained && retained.id === item?.messageId && retained.channelId === channelId && retained.audience !== "agents" &&
        (retained.threadRootId === root || retained.id === root) && !posts.some((row) => row.id === retained.id)) posts.push(retained);
    const { documents, loading, failed, retryMetadata } = useCaptureDocuments(session, posts);
    const files = posts.flatMap((row) => workEvidenceItems(row, documents));
    if (item && !files.some((file) => file.key === item.key)) files.push(item);
    const categories = [...new Set(files.flatMap((file) => file.categories))].sort(evidenceCategoryOrder);
    const category = isOneOf(categories, filter) || loading ? filter : null;
    const visible = category ? files.filter((file) => file.categories.includes(category)) : files;
    const active = visible.find((file) => file.key === item?.key) ?? visible[0];
    React.useEffect(() => {
      if (loading) return;
      if (active?.key !== item?.key || filter !== category || (active && item &&
        (active.label !== item.label || active.categories.join() !== item.categories.join()))) {
        select({ filter: category, item: active ?? null });
      }
    }, [loading, active?.key, active?.label, active?.categories.join(), category, filter, item, select]);
    const pickerLabels = evidencePickerLabels(visible, category);
    const categoryGroups: [string, string[]][] = [
      ["Device", categories.filter((name) => ["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
      ["Evidence", categories.filter((name) => !["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
    ];
    const title = snapshot?.root?.id === root && snapshot.root.channelId === channelId && snapshot.root.audience !== "agents" ? threadTitle(snapshot.root) : null;
    const activeIndex = visible.findIndex((entry) => entry.key === active?.key);
    const displayLabel = pickerLabels[activeIndex];
    const description = displayLabel && pickerLabels.filter((label) => label === displayLabel).length > 1
      ? `${displayLabel} · item ${activeIndex + 1} of ${visible.length}` : displayLabel;
    function chooseCategory(next: string | null) {
      const first = !next || active?.categories.includes(next) ? active : files.find((entry) => entry.categories.includes(next));
      select({ filter: next, item: first });
    }
    return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      categories.some((value) => value !== "Other evidence") && h(React.Fragment, null,
      h("label", { className: "el-evidence-filter" }, "Filter evidence",
        h("select", { value: category ?? "", onChange: (e: FormEvent<HTMLSelectElement>) => chooseCategory(e.currentTarget.value || null) },
          h("option", { value: "" }, "All evidence"),
          categoryGroups.filter(([, values]) => values.length).map(([label, values]) =>
            h("optgroup", { key: label, label }, values.map((name) => h("option", { key: name, value: name }, name)))))),
      h("div", { className: "el-evidence-categories", role: "group", "aria-label": "Evidence category" },
        [null, ...categories].map((value) => h("button", { key: value ?? "all", type: "button", "aria-pressed": category === value,
          onClick: () => chooseCategory(value) }, value ?? "All evidence")))),
      loading && h("small", { role: "status" }, "Reading capture metadata…"),
      failed.length > 0 && h("p", { role: "status" }, "Could not read capture metadata. ",
        h("button", { type: "button", onClick: retryMetadata }, "Retry metadata")),
      visible.length > 1 && h("label", { className: "el-evidence-picker" }, "Evidence item", h("select", { value: active.key,
        onChange: (e: FormEvent<HTMLSelectElement>) => select({ filter: category, item: visible.find((file) => file.key === e.currentTarget.value) }) },
        visible.map((file, i) => h("option", { key: file.key, value: file.key }, (i + 1) + ". " + pickerLabels[i])))),
      active && h(EvidencePreview, { key: active.key, session, channelId, root, item: active, openMedia, messageLink, documents, description,
        snapshot: active.messageId === item?.messageId ? exact.snapshot : null, reader: exact.reader }),
      snapshot?.status === "error" ? h("p", { role: "status" }, "Could not load this thread’s evidence. ",
        h("button", { type: "button", onClick: () => void reader.current?.refresh().catch(() => {}) }, "Retry"))
        : !active && h("p", { role: "status" }, !snapshot || snapshot.status !== "ready" ? "Loading evidence…"
          : snapshot.canLoadMore || snapshot.limited ? "No evidence in the loaded messages." : "No evidence attached or linked in this thread yet. Images, recordings and review links shared in its messages appear here."),
      snapshot?.canLoadMore && h("button", { type: "button", disabled: snapshot.status === "loading",
        onClick: () => void reader.current?.loadMore().catch(() => {}) }, "Load more messages"));
  }
  function CaptureReplyAccessory({ message, open }: Pick<AccessoryProps, "message" | "open">) {
    const [error, setError] = React.useState(false);
    if (!isCaptureReply(message)) return null;
    const time = captureReplyTime(message.content);
    return h(React.Fragment, null, h("button", { type: "button", onClick: () => setError(!open(CAPTURE_PANEL + message.id)) },
      time === null ? "Open capture" : "Open capture at " + captureTime(time)),
      error && h("small", { role: "status" }, "Could not open this capture here. Reopen its thread and try again."));
  }
  function DiscussedCapture({ target, context, close }: CodingPanelProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    if (connection.status !== "ready" || !context?.rootId) return h("p", { role: "status" }, "Open this reply in its Buzz thread.");
    return h(DiscussedCaptureBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId, target]),
      session: connection.session, scope: connection.scope, close, channelId: context.channelId, root: context.rootId, openMedia: context.openMedia, noteId: target.slice(CAPTURE_PANEL.length) });
  }
  function DiscussedCaptureBody({ session, scope, close, channelId, root, noteId, openMedia }: {
    session: CodingSession; scope: string | undefined; close: () => void; channelId: string; root: string; noteId: string;
    openMedia?: PanelContext["openMedia"];
  }) {
    const [openError, setOpenError] = React.useState("");
    const note = useThreadRead(session, channelId, noteId, true);
    // Absent as undefined rather than false: every read below treats the two alike.
    const reply = note.snapshot?.targetStatus === "ready" ? note.snapshot.target : undefined;
    const valid = reply?.id === noteId && reply.channelId === channelId && reply.threadRootId === root &&
      reply.audience !== "agents" && isCaptureReply(reply);
    const source = useThreadRead(session, channelId, valid ? reply.replyParentId : null, true);
    const row = source.snapshot?.targetStatus === "ready" ? source.snapshot.target : undefined;
    const readable = valid && row?.id === reply.replyParentId && row.channelId === channelId &&
      (row.threadRootId ?? row.id) === root && row.audience !== "agents";
    const { documents } = useCaptureDocuments(session, readable ? [row] : []);
    const kind = readable && uniqueCaptureKind(row, reply.mediaTargetUrl);
    const item = readable && (kind === "image" || kind === "video") && workEvidenceItems(row, documents)
      .find((file) => file.url === reply.mediaTargetUrl && file.kind === kind);
    const failed = [note, ...(valid ? [source] : [])].find(({ snapshot }) => snapshot?.status === "error" || snapshot?.targetStatus === "error");
    if (failed) return h("p", { role: "status" }, "Could not load this capture. ",
      h("button", { type: "button", onClick: () => void failed.reader.current?.refresh().catch(() => {}) }, "Retry"));
    const loading = [note, ...(valid ? [source] : [])].some(({ snapshot }) => !snapshot || snapshot.targetStatus === "loading");
    if (loading) return h("p", { role: "status" }, "Loading capture…");
    if (!item) return h("p", { role: "status" }, "This capture is no longer available in this thread.");
    return h("section", { className: "el-work-details", "data-el-choice": "", "aria-label": "Referenced capture" },
      h("style", null, CHOICE_CSS),
      h("blockquote", null, threadTitle(reply)),
      h("a", { className: "el-evidence-link", ...workMessageLink({ session, scope, channelId, root, messageId: noteId, close, setOpenError }) }, "Back to reply in thread"),
      openError && h("p", { role: "alert" }, openError),
      h(EvidencePreview, { key: item.key, session, channelId, root, item, openMedia, documents,
        snapshot: source.snapshot, reader: source.reader, seconds: item.kind === "video" ? captureReplyTime(reply.content) : null }));
  }
  // In a covering mobile dock, reveal the destination in chat. On desktop the work panel can stay beside it.
  function workMessageLink({ session, scope, channelId, root, messageId, close, setOpenError, keepDetails = false }: {
    session: CodingSession; scope: string | undefined; channelId: string; root: string; messageId: string; close?: (() => void) | undefined;
    setOpenError: (error: string) => void; keepDetails?: boolean;
  }): MessageLinkProps {
    const query = new URLSearchParams({ channel: channelId, id: messageId, thread: root });
    async function open(event: MouseEvent<HTMLAnchorElement>) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setOpenError("");
      try {
        const current = ctx.relay.snapshot();
        // A scope always names its viewer, so a session without one fails the scope check as well.
        if (current.status !== "ready" || current.session !== session || current.scope !== scope || !session.viewer ||
          !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open the message.");
        const dock = event.currentTarget.closest("[data-panel-dock]");
        const covering = Boolean(dock && window.getComputedStyle(dock).position === "absolute");
        if (covering) close?.();
        const result = await ctx.navigation.open({ version: 1, kind: "conversation",
          scope: { communityOrigin: scope.slice(0, -(session.viewer.length + 1)), viewer: session.viewer },
          channelId, messageId, threadRootId: root, context: "channel",
          ...(keepDetails && !covering ? { detail: { target: "enrichlayer.coding:work-details", rootId: root } } : {}) });
        if (result?.status !== "opened") throw new Error(navigationFailure(result?.reason, "Buzz could not open this message in its thread."));
      } catch (cause) { setOpenError(cause instanceof Error ? cause.message : String(cause)); }
    }
    return { href: "buzz://message/?" + query, onClick: open };
  }
  function WorkDetails({ context, close }: CodingPanelProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    if (connection.status !== "ready") return h("p", { role: "status" }, "Connect to Buzz to view work details.");
    if (!context?.channelId || !hasRoot(context)) return h("p", null, "Open a work thread to see its checklist and evidence.");
    return h(WorkDetailsBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId]),
      session: connection.session, scope: connection.scope, context, close });
  }
  // One thread read serves the questions and names the task in the plan header.
  function ChecklistView({ session, channelId, root, questionLink, openStepEvidence, messageLink }: {
    session: CodingSession; channelId: string; root: string; questionLink: RenderLink; openStepEvidence: OpenStepEvidence; messageLink: MessageLink;
  }) {
    const thread = useThreadRead(session, channelId, root, false);
    return h(React.Fragment, null,
      h(ThreadPlan, { session, channelId, threadRootId: root, panel: true, onEvidence: openStepEvidence, messageLink,
        title: threadTitle(thread.snapshot?.root?.id === root && thread.snapshot.root.channelId === channelId &&
          thread.snapshot.root.audience !== "agents" ? thread.snapshot.root : null) }),
      h(OperatorQuestions, { session, channelId, root, renderLink: questionLink, thread }));
  }
  function WorkDetailsBody({ session, scope, context, close }: {
    session: CodingSession; scope: string | undefined; context: PanelContext & { rootId: string }; close: () => void;
  }) {
    const [mode, setMode] = React.useState("Checklist");
    const evidenceTab = React.useRef<HTMLButtonElement>(null);
    const checklistTab = React.useRef<HTMLButtonElement>(null);
    const [selection, select] = React.useState<EvidenceSelection>({ filter: null, item: null });
    const [openError, setOpenError] = React.useState("");
    const { channelId, rootId: root, openMedia } = context;
    const messageLink = (messageId: string) => workMessageLink({ session, scope, channelId, root, messageId, close, setOpenError, keepDetails: true });
    const [sourceStep, setSourceStep] = React.useState<{ index: number; title: string; sourceKey: string } | null>(null);
    function openStepEvidence(ref: PlanEvidence, step: { index: number; title: string }) {
      setSourceStep({ ...step, sourceKey: JSON.stringify([ref.messageId, ref.kind, ref.url]) });
      const key = JSON.stringify([ref.messageId, ref.kind, ref.url]);
      select({ filter: null, item: { ...ref, key, label: ref.label ?? "Referenced evidence", categories: [] } });
      setMode("Evidence");
      evidenceTab.current?.focus();
    }
    function questionLink({ title, state, answer, messageId }: QuestionPart) {
      const done = state === "Answered";
      return h("a", messageLink(messageId),
        h("span", { className: "el-question-check", "data-complete": done, "aria-hidden": true }, done ? "✓" : state === "Cancelled" ? "–" : ""),
        h("span", null, h("span", { className: "el-question-label" }, title), h("small", null, answer ? state + " · " + answer : state)),
        h("span", { "aria-hidden": true }, "→"));
    }
    return h("section", { "data-el-choice": "", className: "el-work-details", "aria-label": "Work details" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { role: "group", "aria-label": "Work panel view", className: "el-choice-tabs" },
        ["Checklist", "Evidence"].map((label) => h("button", { key: label, ref: label === "Evidence" ? evidenceTab : checklistTab, type: "button", "aria-pressed": mode === label,
          "data-selected": mode === label, onClick: () => setMode(label) }, label))),
      mode === "Evidence" && sourceStep && sourceStep.sourceKey === selection.item?.key &&
        h("p", { className: "el-step-source" }, h("button", { type: "button", "data-el-button": "link", onClick: () => {
          setMode("Checklist");
          checklistTab.current?.focus();
        } }, "Back to checklist"), `Step ${sourceStep.index + 1} · ${sourceStep.title}`),
      mode === "Checklist" ? h(ChecklistView, { session, channelId, root, questionLink, openStepEvidence, messageLink })
        : h(WorkEvidence, { session, channelId, root, openMedia, selection, select, messageLink }),
      openError && h("p", { role: "alert" }, openError));
  }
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

  function submittedChoice(row: ReplyRow, prompt: ChoicePrompt, replies: readonly FoundReply[], root: string) {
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
        const parent = event.tags.find(([name, , , marker]) => name === "e" && marker === "reply")?.[1];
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
      if (response) {
        if (!replies.has(response.promptId)) replies.set(response.promptId, []);
        replies.get(response.promptId)?.push({ row, response });
      }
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

  function ThreadPlan({ session, channelId, threadRootId, panel = false, onEvidence, messageLink, title }: {
    session: CodingSession; channelId: string; threadRootId?: string | undefined; panel?: boolean;
    onEvidence?: OpenStepEvidence | undefined; messageLink?: MessageLink | undefined; title?: string | null | undefined;
  }) {
    const [anchors, setAnchors] = React.useState<VisibleEvent[]>([]);
    const [status, setStatus] = React.useState<string>("loading");
    React.useEffect(() => {
      if (!threadRootId || !session.observe || !session.thread) return;
      const view = session.observe([{ kinds: [9], "#h": [channelId], "#e": [threadRootId], "#t": [PLAN_TAG], limit: 16 }]);
      const update = () => {
        const latest = new Map<string, VisibleEvent>();
        const snapshot = view.snapshot();
        setStatus(snapshot.status);
        for (const event of snapshot.events) {
          if (!deliveredEvent(event) || !inCodingThread(event, channelId, threadRootId) || !parseCodingPlan(event.content) ||
              !event.tags.some(([name, value]) => name === "t" && value === PLAN_TAG)) continue;
          const previous = latest.get(event.pubkey);
          if (!previous || previous.created_at < event.created_at || (previous.created_at === event.created_at && previous.id < event.id))
            latest.set(event.pubkey, event);
        }
        setAnchors([...latest.values()]);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, channelId, threadRootId]);
    if (!threadRootId) return null;
    if (panel && !anchors.length) return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      h("p", { role: "status" }, status === "error" ? "Could not load this thread’s checklist."
        : status === "loading" || status === "idle" ? "Loading checklist…" : "The agent hasn’t posted a checklist in this thread yet."));
    return h(React.Fragment, null, anchors.map((anchor, index) =>
      h(RetainedPlan, { key: anchor.id, session, channelId, root: threadRootId, anchor, panel, onEvidence, messageLink,
        title: index === 0 ? title : null })));
  }
  // The round links to its original questions, which own all answer controls.
  function RoundMessage({ message }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const content = message.sourceContent ?? message.content;
    const round = parseAskRound(content);
    const [events, setEvents] = React.useState(emptyThreadEvents);
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setEvents(emptyThreadEvents);
      if (!session?.observe || !HEX_64.test(message.id)) return;
      // Without the thread read the summary text below is still the whole round.
      try { return watchChoiceThread(session, message.channelId, message.id, setEvents); } catch { /* text remains */ }
    }, [session, message.channelId, message.id]);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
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
      if (response) {
        if (!replies.has(response.promptId)) replies.set(response.promptId, []);
        // inCodingThread above found its one reply tag.
        const replyParentId = event.tags.find(([name, , , marker]) => name === "e" && marker === "reply")?.[1];
        replies.get(response.promptId)?.push({ row: { id: event.id, authorId: event.pubkey, createdAt: event.created_at, replyParentId }, response });
      }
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
      h("strong", { role: "status" }, pending.length ? `${pending.length} blocking question${pending.length === 1 ? "" : "s"}` :
        showSummary ? "Question round" : "No questions waiting"),
      first ? h("div", { className: "el-operator-index-line" }, h("span", null, first.prompt.title), action(first)) : null,
      showSummary && round.text ? h("p", { className: "el-choice-body" }, round.text) : null,
      partial && records.length > 0 ? h("small", null, `Showing ${records.length} of ${round.total} questions.`) : null,
      records.length > 1 ? h("details", null, h("summary", null, `All ${records.length} questions`),
        h("ol", null, records.map(q => h("li", { key: q.event.id }, q.prompt.title, " · ", action(q))))) : null);
  }

  function ChoiceReply({ message }: MessageProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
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

  ctx.conversation.registerMessage({
    id: "remote-coding-choice",
    title: "Remote coding choice",
    matches: (message) => parseChoice(message.sourceContent ?? message.content) !== null,
    component: ChoiceMessage,
  });
  ctx.conversation.registerAccessory({
    id: "native-agent-prompt",
    title: "Agent question",
    placement: "message",
    component: NativePromptAccessory,
  });
  ctx.conversation.registerMessage({
    id: "agent-prompt-suggestions",
    title: "Agent prompt suggestions",
    matches: (message) => parsePromptSuggestions(message.sourceContent ?? message.content) !== null,
    component: SuggestionMessage,
  });
  ctx.conversation.registerMessage({
    id: "work-plan", title: "Work plan",
    matches: (message) => Boolean(parseCodingPlan(message.sourceContent ?? message.content)), component: PlanMessage,
  });
  ctx.conversation.registerMessage({
    id: "choice-reply", title: "Selected answer",
    matches: (message) => Boolean(message.threadRootId && parseChoiceResponse(message.sourceContent ?? message.content)), component: ChoiceReply,
  });
  ctx.conversation.registerMessage({
    id: "operator-question", title: "Operator question",
    matches: message => Boolean(operatorAnchor(message)), component: OperatorQuestionMessage,
  });
  ctx.conversation.registerMessage({
    id: "operator-round", title: "Operator questions",
    matches: message => Boolean(parseOperatorRound(message.sourceContent ?? message.content)), component: OperatorRound,
  });
  ctx.conversation.registerMessage({
    id: "question-round", title: "Question round",
    matches: (message) => Boolean(message && !message.threadRootId && parseAskRound(message.sourceContent ?? message.content)), component: RoundMessage,
  });
  ctx.conversation.registerAccessory({
    id: "thread-work-plan", title: "Work plan", placement: "composer", component: ThreadPlan,
  });
  ctx.conversation.registerAccessory({
    id: "blocking-operator-question", title: "Blocking Operator questions", placement: "composer", component: ChannelQuestionShortcut,
  });
  ctx.conversation.registerAccessory({ id: "capture-reply", title: "Referenced capture", placement: "message", component: CaptureReplyAccessory });
  function PermissionDecisionFeed({ scope, onSnapshot, refresh }: CodingPanelProps) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" && connection.scope === scope ? connection.session : null;
    const list = React.useSyncExternalStore(session?.channels?.subscribeList ?? noopPermissionSubscribe,
      session?.channels?.list ?? emptyPermissionChannels, session?.channels?.list ?? emptyPermissionChannels);
    const channels = JSON.stringify((list?.channels ?? []).filter((row) => !row.cached).map((row) => row.id).sort());
    const ready = list?.status === "ready" || (list?.status == null && (list?.channels?.length ?? 0) > 0);
    React.useEffect(() => { session?.channels?.ensureList?.(); }, [session]);
    React.useEffect(() => {
      let live = true;
      if (typeof onSnapshot !== "function") return undefined;
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list?.status !== "error");
        onSnapshot({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      onSnapshot({ status: "loading", items: [] });
      readPermissionDecisionFeed(session, parseStringList(channels)).then(
        (snapshot) => { if (live) onSnapshot(snapshot); },
        () => { if (live) onSnapshot({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, scope, ready, channels, refresh, connection.status, list?.status, onSnapshot]);
    return null;
  }
  const noopPermissionSubscribe = () => () => {};
  const emptyPermissionChannels = (): ChannelList => null;
  ctx.panels?.register({ id: "decision-feed", title: "Permission requests", matches: (target) => target === "enrichlayer.coding:decision-feed",
    component: PermissionDecisionFeed });
  ctx.panels?.register({ id: "discussed-capture", title: "Evidence", matches: (target) => typeof target === "string" &&
    target.startsWith(CAPTURE_PANEL) && HEX_64.test(target.slice(CAPTURE_PANEL.length)), component: DiscussedCapture });
  ctx.panels?.register({ id: "question-shortcut", title: "Pending questions", matches: (target) => target === "enrichlayer.coding:question-shortcut",
    component: ({ session, context, openQuestion, agent }) => session?.thread && context?.rootId && openQuestion
      ? h(OperatorQuestions, { session, channelId: context.channelId, root: context.rootId, openQuestion, agent }) : null });
  // Addressable: a conversation link can open this panel beside its thread as a detail.
  ctx.panels?.register({ id: "work-details", title: "Work panel", matches: (target) => target === "enrichlayer.coding:work-details",
    component: WorkDetails, keepOpen: true, addressable: true });
  ctx.conversation.registerTool({
    id: "next-prompt-suggestions",
    title: "Suggested next prompts",
    component: SuggestionTool,
  });
}
