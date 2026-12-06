// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const { VERSION, acceptedCodingAnswerId, apply, askFinalState, askStateLabel, askStateLines,
   buildAnsweredContent, buildArtifactUpdateTags, captureEvidenceMetadata, choiceAckText, choiceContent,
   choiceQuestionText, choiceResponse, codingAnswerFromEvent, codingPlanContent, codingToolCall, inject,
   isArtifactConflict, isValidQuestionAnswer, latestPromptSuggestions, letteredChoice, navigationFailure,
   parseAgentPrompt, parseArtifactRevision, parseAskRound, parseAskState, parseChoice, parseChoiceResponse,
   parseCodingPlan, parseOperatorRound, parsePermissionRequest, parsePromptSuggestions, publishPromptArtifact,
   readPermissionDecisionFeed, readPromptArtifact, registerCodingAgentTools, resolvePermissionRevision,
   resolvedOperatorUpdate, selectArtifactHead, suggestionFooter, waitForOutboxDelivery } = plugin;
