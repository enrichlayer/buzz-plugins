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
// Buzz-native and mirrored MR/PR/JJ reviews for stock Buzz 1.0.
// The signed event contract follows Buzz's review-workspace and
// review-bundle contracts. Git/JJ only read an explicitly named local checkout;
// this plugin never fetches, moves refs, merges or publishes source code.

export { apply } from "./apply";
export { bundleVerdict, bundleVerdictInput, parseBundle } from "./bundles";
export { REVIEW_PROTOCOL } from "./constants";
export { computeDiffIdentity, diffHunkEpochs, hasOpaqueBinaryChange, parseDiff, searchDiff, sha256, splitDiffRows } from "./diff";
export { changeRoute, currentChangeVerdict, isChangeRecord, isChangeSummary, pastedChange } from "./change-record";
export { loadLocalDiff } from "./diff-source";
export {
  discoverReviewPage, discoverReviews, readConfirmedReviews, readReviewById, readReviewDecisionFeed, resolveReviewThread,
  reviewRoute, reviewThreadInput, reviewsInThread, verifyReviewConversation,
} from "./discovery";
export { canResolveThread, mergeRequestInput, reviewActors, reviewEventInput, reviewModel, reviewRequestInput } from "./model";
export { forgeLink, loadReviewDiff, messageLinks, reviewFindings } from "./provider";
export { gitlabReasonText, glabTransport, readGitLabReview, tokenTransport } from "./gitlab";
export { GITLAB_ACCESS_STORAGE, GITLAB_TOKEN_STORAGE, cardAction, readerKind } from "./gitlab-access";
export { checkProviderTarget } from "./provider-link";
export { REVIEW_OPEN_LABEL, parseReviewOpen, reviewOpenCommand, reviewOpenInput, reviewOpenSatisfied } from "./review-open";
export {
  CHANGE_STATUS_TYPE, SERVICE_CONFIG_STORAGE, SERVICE_CONFIG_TYPE, SERVICE_KEYS, SERVICE_KEY_CHANNEL, SERVICE_ROOT_KEYS,
  parseChangeStatus, serviceKeyConfig, serviceKeyOverride, statusForReview, teamServiceTrust,
} from "./service-keys";
export { markFileViewed, viewedFiles } from "./storage";

export const inject = ["react", "pages", "relay", "host", "panels", "navigation", "conversation"];
