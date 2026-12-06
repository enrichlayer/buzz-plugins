// A question in a message: a shared prompt's card (its artifact), a marked !choose question (LegacyChoice), or an
// Operator anchor that only its verified artifact may replace.
import type { ReactNode } from "react";
import { parseChoice, type ParsedChoice } from "./choice";
import { HEX_64 } from "./constants";
import type { AccessoryProps, ChannelRow, CodingSession, MessageProps } from "./host";
import type { createLegacyChoice } from "./legacy-choice";
import { publishPromptArtifact, readPromptArtifact } from "./questions-buzz";
import { createQuestionCard, hasHead, type HeadedArtifact } from "./questions-card";
import { AGENT_PROMPT_TYPE, operatorRound, resolvedArtifactPrompt, type PromptArtifact } from "./questions-protocol";
import { questionCardStyles } from "./questions-styles";
import { connectionKey, readySession, type CodingRuntime } from "./runtime";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { errorText } from "./standard/errors";
import { isOneOf } from "./standard/json";
import { CHOICE_CSS } from "./styles";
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

export function createPromptViews({ React, h, CodingIcon, useConnection, usePromptChannel }: CodingRuntime,
  LegacyChoice: ReturnType<typeof createLegacyChoice>) {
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
        if (live) setError(errorText(cause));
      });
      return () => { live = false; ++version.current; };
    }, [reload, head.id]);
    return { artifact, error, reload };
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
    const channel = usePromptChannel(session, message.channelId);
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
