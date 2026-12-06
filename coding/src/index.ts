/*!
MIT License

Copyright (c) 2026 Enrich Layer

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Coding controls for stock Buzz 1.0 (plugin API v1, no build step).
//
// Prompts and answers are ordinary signed messages. Desktop renders buttons;
// mobile and plugin-free clients retain the visible !choose fallback. A button
// has no permission authority: the remote worker must authenticate the signer,
// verify the outstanding prompt and decide whether an answer is acceptable.

export { registerCodingAgentTools, codingToolCall } from "./agent-tools";
export { apply } from "./apply";
export { captureEvidenceMetadata } from "./capture";
export {
  askFinalState,
  askStateLabel,
  askStateLines,
  choiceAckText,
  choiceContent,
  choiceQuestionText,
  choiceResponse,
  letteredChoice,
  navigationFailure,
  parseAskRound,
  parseAskState,
  parseChoice,
  parseChoiceResponse,
} from "./choice";
export { acceptedCodingAnswerId, codingAnswerFromEvent } from "./coding-question";
export { readPermissionDecisionFeed } from "./decision-feed";
export { codingPlanContent, parseCodingPlan } from "./plan";
// The shared question protocol's helpers, which the plugin has always exported for existing clients.
export { publishPromptArtifact, readPromptArtifact, waitForOutboxDelivery } from "./questions-buzz";
export {
  buildAnsweredContent,
  buildArtifactUpdateTags,
  isArtifactConflict,
  isValidQuestionAnswer,
  parseAgentPrompt,
  parseArtifactRevision,
  parseOperatorRound,
  parsePermissionRequest,
  resolvedOperatorUpdate,
  resolvePermissionRevision,
  selectArtifactHead,
} from "./questions-protocol";
export { latestPromptSuggestions, parsePromptSuggestions, suggestionFooter } from "./suggestions";

export const inject = ["react", "relay", "conversation", "agents", "panels", "navigation"];
