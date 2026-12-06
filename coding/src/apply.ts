// apply(ctx): Coding controls' message renderers, accessories, panels, composer tool and agent tools. The views share
// one runtime object (runtime.ts: the plugin's React, its relay and navigation), made here and passed to each module.
import { registerCodingAgentTools } from "./agent-tools";
import { CAPTURE_PANEL } from "./capture";
import { parseAskRound, parseChoice, parseChoiceResponse } from "./choice";
import { HEX_64 } from "./constants";
import { createDecisionFeedPanel } from "./decision-feed-panel";
import { createEvidenceViews } from "./evidence-views";
import type { ChannelRow, HostContext } from "./host";
import { createLegacyChoice } from "./legacy-choice";
import { parseCodingPlan } from "./plan";
import { createPlanViews } from "./plan-views";
import { createPromptViews, operatorAnchor } from "./prompt-views";
import { createQuestionList } from "./question-list";
import { parseOperatorRound } from "./questions-protocol";
import { createRoundViews } from "./round-views";
import { createRuntime } from "./runtime";
import { installStylesheets } from "./styles";
import { createSuggestionViews } from "./suggestion-views";
import { parsePromptSuggestions } from "./suggestions";
import { createWorkPanel } from "./work-panel";

declare function announceVersion(): void;

/** A message renderer's match: the message's text (its source when Buzz kept it) parses as this kind. */
function readsAs(parse: (content: unknown) => object | null): (message: ChannelRow) => boolean {
  return (message) => parse(message.sourceContent ?? message.content) !== null;
}

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  registerCodingAgentTools(ctx.agents);
  const doc = globalThis.document;
  if (doc?.head) {
    const release = installStylesheets(doc);
    ctx.effect?.(() => release);
  }
  const runtime = createRuntime(ctx);
  const { h } = runtime;
  const { ChoiceMessage, OperatorQuestionMessage, NativePromptAccessory, useSharedPrompt } =
    createPromptViews(runtime, createLegacyChoice(runtime));
  const { OperatorRound, ChannelQuestionShortcut, RoundMessage, ChoiceReply } = createRoundViews(runtime, { useSharedPrompt });
  const { SuggestionMessage, SuggestionTool } = createSuggestionViews(runtime);
  const { PlanMessage, ThreadPlan } = createPlanViews(runtime, { ChoiceMessage });
  const { WorkEvidence, CaptureReplyAccessory, DiscussedCapture } = createEvidenceViews(runtime);
  const OperatorQuestions = createQuestionList(runtime);
  const WorkDetails = createWorkPanel(runtime, { ThreadPlan, OperatorQuestions, WorkEvidence });
  const PermissionDecisionFeed = createDecisionFeedPanel(runtime);

  ctx.conversation.registerMessage({
    id: "remote-coding-choice", title: "Remote coding choice", matches: readsAs(parseChoice), component: ChoiceMessage,
  });
  ctx.conversation.registerAccessory({
    id: "native-agent-prompt", title: "Agent question", placement: "message", component: NativePromptAccessory,
  });
  ctx.conversation.registerMessage({
    id: "agent-prompt-suggestions", title: "Agent prompt suggestions", matches: readsAs(parsePromptSuggestions), component: SuggestionMessage,
  });
  ctx.conversation.registerMessage({
    id: "work-plan", title: "Work plan", matches: readsAs(parseCodingPlan), component: PlanMessage,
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
    id: "operator-round", title: "Operator questions", matches: readsAs(parseOperatorRound), component: OperatorRound,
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
  // decision-feed and question-shortcut exist only for Deck 1.0.3, which draws them with its own props (scope, refresh and
  // onSnapshot; session, agent and openQuestion). Opened by Buzz with its panel props they draw nothing
  // (test/isolation.test.ts). Remove both, and those props from CodingPanelProps, once a Deck release stops drawing them.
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
