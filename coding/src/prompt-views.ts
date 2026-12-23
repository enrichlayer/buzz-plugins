// A question in a message: a shared prompt's card (its artifact), a marked !choose question (LegacyChoice), or an
// Operator anchor that only its verified artifact may replace.
import type { ReactNode } from "react";
import { parseChoice, type ParsedChoice } from "./choice";
import { HEX_64 } from "./constants";
import type { AccessoryProps, ChannelRow, CodingSession, MessageProps } from "./host";
import type { createLegacyChoice } from "./legacy-choice";
import { createQuestionControls } from "./question-controls";
import { ownedRecord } from "./question-record";
import { createRecordCard } from "./question-record-card";
import { createQuestionSends, type Outgoing } from "./question-sends";
import { readPromptArtifact } from "./questions-buzz";
import { createQuestionCard, hasHead, type HeadedArtifact } from "./questions-card";
import { AGENT_PROMPT_TYPE, operatorRound, resolvedArtifactPrompt, type PromptArtifact } from "./questions-protocol";
import { connectionKey, readySession, type CodingRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import { isOneOf } from "./standard/json";
import { CODING_ANSWER_TYPE, type ChannelHead } from "./watch";

/** The question an Operator anchor message carries: its artifact `d` (when marked) and the text to show without it. */
type OperatorAnchor = { d?: string; fallback: string };

// Older Operator bridges published either a short anchor or the phone-readable question
// without a marker. Only its verified, matching artifact can replace the ordinary body.
export function operatorAnchor(message: ChannelRow | null | undefined): OperatorAnchor | null {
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

/** What was found not to belong to its message: a whole record, or one as of its newest revision. */
type ForeignTo = "record" | "revision";

export function createPromptViews({ ctx, React, h, CodingIcon, useConnection, usePromptChannel }: CodingRuntime,
  LegacyChoice: ReturnType<typeof createLegacyChoice>) {
  const QuestionCard = createQuestionCard(React, { icon: CodingIcon });
  const RecordCard = createRecordCard(React, { icon: CodingIcon, controls: createQuestionControls(ctx) });
  const sends = createQuestionSends(React);

  function ArtifactPromptMessage({ session, artifact, reload, outgoing, inRound, onStateChange }: {
    session: CodingSession; artifact: HeadedArtifact; reload(d: string): Promise<PromptArtifact>; outgoing: Outgoing;
    inRound?: boolean; onStateChange?: (state: string | undefined) => void;
  }) {
    return h(QuestionCard, { viewer: session.viewer, artifact, reload, outgoing, inRound, onStateChange,
      publish: (head, content) => sends.publish(session, head, content) });
  }

  function useSharedPrompt(session: CodingSession, head: ChannelHead) {
    const [artifact, setArtifact] = React.useState<PromptArtifact | null>(null);
    const [error, setError] = React.useState("");
    const version = React.useRef(0);
    // A read started from the card compares with the newest head the channel has by then.
    const newest = React.useRef(head);
    newest.current = head;
    const reload = React.useCallback(async () => {
      const request = ++version.current;
      const result = await readPromptArtifact(session, head.h, head.root, head.d, newest.current);
      if (request === version.current) {
        setArtifact(result);
        setError("");
      }
      return result;
    }, [session, head.h, head.root, head.d]);
    React.useEffect(() => {
      let live = true;
      void reload().catch((cause) => {
        if (live) setError(errorText(cause));
      });
      return () => { live = false; ++version.current; };
    }, [reload, head.id]);
    return { artifact, error, reload };
  }

  function AnchorText({ children }: { children?: ReactNode }) {
    return h("p", { style: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, children);
  }

  function SharedPrompt({ session, head, message, anchorMessage, fallback, onForeign }: {
    session: CodingSession; head: ChannelHead; message: ChannelRow; anchorMessage?: ChannelRow; fallback?: string; onForeign?(until: ForeignTo): void;
  }) {
    const { artifact, error, reload } = useSharedPrompt(session, head);
    const outgoing = sends.useOutgoing(session, head, artifact, reload);
    const signer = message.signerId ?? message.authorId;
    const owned = React.useMemo(() => artifact && ownedRecord(artifact), [artifact]);
    // An owned question speaks for its agent, so it counts only on that agent's own message.
    const foreign = Boolean(owned && (!owned.signers.length || owned.signers.some((key) => key !== signer)));
    React.useEffect(() => {
      // Whose a record is never changes once its creation is read; before that, only until its next revision.
      if (foreign) onForeign?.(owned?.signers.length ? "record" : "revision");
    }, [foreign]);
    const record = artifact && hasHead(artifact) && owned && !foreign && owned.kind !== "approval"
      ? h(RecordCard, { viewer: session.viewer, artifact, reload, outgoing, problem: error,
        publish: (base, content) => sends.publish(session, base, content) }) : null;
    if (record && anchorMessage && owned?.kind === "question") return h(React.Fragment, null, h(AnchorText, null, fallback), record);
    if (anchorMessage) {
      const current = artifact?.head && resolvedArtifactPrompt(artifact);
      // An Operator prompt has its creation, and its round in its operator block (operatorOrigin checked both).
      if (!current?.operator || !current.prompt || current.creation?.pubkey !== (anchorMessage.signerId ?? anchorMessage.authorId) ||
          (anchorMessage.threadRootId && operatorRound(current.prompt) !== anchorMessage.threadRootId)) {
        return h(AnchorText, null, fallback);
      }
    }
    if (foreign) return null;
    if (record) return record;
    if (error) return h("p", { role: "alert" }, `Could not load this question: ${error}`);
    if (!artifact) return h("p", { role: "status" }, "Loading question…");
    if (!hasHead(artifact)) return null;
    return h(ArtifactPromptMessage, { session, artifact, reload, outgoing });
  }

  function PromptRow({ message, session, prompt, compact, anchor }: {
    message: ChannelRow; session: CodingSession | null; prompt?: ParsedChoice | null; compact?: boolean; anchor?: OperatorAnchor | null;
  }) {
    const channel = usePromptChannel(session, message.channelId);
    // Questions someone else attached to this message: they are not drawn, and leave the message as it is.
    const [foreign, setForeign] = React.useState<ReadonlySet<string>>(new Set<string>());
    const attachment = (head: ChannelHead, until: ForeignTo) => JSON.stringify([message.id, head.d, until === "revision" ? head.id : null]);
    // The artifact's root names the anchor message. A reply's threadRootId
    // instead names the entire conversation and may contain several anchors.
    const anchors = session && channel.anchors.get(message.id);
    const heads = anchors?.filter((head) => head.type === AGENT_PROMPT_TYPE && (!anchor?.d || head.d === anchor.d));
    if (anchor) {
      // heads are read only with a session.
      if (!session || heads?.length !== 1 || isOneOf(["restricted", "error"], channel.status)) return h(AnchorText, null, anchor.fallback);
      return h(SharedPrompt, { key: heads[0].d, session, head: heads[0], message, anchorMessage: message, fallback: anchor.fallback });
    }
    const drawn = heads?.filter((head) => !foreign.has(attachment(head, "record")) && !foreign.has(attachment(head, "revision")));
    if (session && drawn?.length) {
      return drawn.map((head) => h(SharedPrompt, { key: head.d, session, head, message,
        onForeign: (until) => setForeign((known) => new Set([...known, attachment(head, until)])) }));
    }
    if (!prompt) return null;
    if (session && channel.status === "restricted") return h("p", { role: "status" }, "Access to this question changed.");
    if (session && channel.status === "loading") {
      return h("article", { "data-el-choice": "" },
        h("div", { className: "el-choice-title" }, h(CodingIcon), prompt.title),
        h("p", { role: "status" }, "Checking shared answer state…"));
    }
    const receipt = anchors?.find((head) => head.type === CODING_ANSWER_TYPE &&
      head.d === prompt.id && head.pubkey === (message.signerId ?? message.authorId))?.event;
    return h(LegacyChoice, { message, session, prompt, artifact: channel, receipt, compact });
  }

  function ChoiceMessage({ message, compact = false }: MessageProps) {
    const connection = useConnection();
    const session = readySession(connection);
    const prompt = parseChoice(message.sourceContent ?? message.content);
    return h(PromptRow, { key: connectionKey(connection, message.id), message, session, prompt, compact });
  }

  function OperatorQuestionMessage({ message }: MessageProps) {
    const connection = useConnection();
    return h(PromptRow, { key: connectionKey(connection, message.id), message,
      session: readySession(connection), anchor: operatorAnchor(message) });
  }

  function NativePromptAccessory({ message, session }: AccessoryProps) {
    // The whole-message contribution already owns marked anchors.
    if (!message || operatorAnchor(message) || parseChoice(message.sourceContent ?? message.content)) return null;
    return h(PromptRow, { message, session });
  }

  return { useSharedPrompt, ChoiceMessage, OperatorQuestionMessage, NativePromptAccessory };
}
