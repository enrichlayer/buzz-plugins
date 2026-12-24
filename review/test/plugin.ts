// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const {
  CHANGE_STATUS_TYPE, REVIEW_OPEN_LABEL, REVIEW_PROTOCOL, SERVICE_CONFIG_STORAGE, SERVICE_CONFIG_TYPE, SERVICE_KEYS,
  SERVICE_KEY_CHANNEL, SERVICE_ROOT_KEYS, VERSION, apply, bundleVerdict, bundleVerdictInput, canResolveThread,
  GITLAB_ACCESS_STORAGE, GITLAB_TOKEN_STORAGE, cardAction, checkProviderTarget, computeDiffIdentity, gitlabReasonText, glabTransport, readGitLabReview, readerKind, tokenTransport, diffHunkEpochs, discoverReviewPage, discoverReviews, forgeLink, hasOpaqueBinaryChange, inject,
  loadLocalDiff, loadReviewDiff, markFileViewed, messageLinks, mergeRequestInput, parseBundle, parseChangeStatus, parseDiff,
  parseReviewOpen, readConfirmedReviews, readReviewById, readReviewDecisionFeed, resolveReviewThread, reviewActors,
  reviewEventInput, reviewFindings, reviewModel, reviewOpenCommand, reviewOpenInput, reviewOpenSatisfied,
  reviewRequestInput, reviewRoute, reviewThreadInput, reviewsInThread, searchDiff, serviceKeyConfig, serviceKeyOverride,
  changeRoute, currentChangeVerdict, isChangeRecord, isChangeSummary, pastedChange,
  sha256, splitDiffRows, statusForReview, teamServiceTrust, verifyReviewConversation, viewedFiles,
} = plugin;
