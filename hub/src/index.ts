// EL Hub: one page that lists the team plugins, shows which are installed, opens Buzz's own
// install review for each missing one, and reminds people while something is missing. It also holds
// what the retired Setup plugin did: Readiness checks, Update all, the setup report and Browse channels.
// Buzz plugin API v1: single self-contained module, React from ctx.react, no imports, no build step.
// No secrets. Local writes: localStorage keys (reminder time, update and outbox notices, the failed sends the outbox
// watch recorded, the team's default settings for other plugins: see "Team defaults"). Relay writes: only the setup
// report, a kind 9 in a channel the person picks when they choose Send report; the outbox watch only dismisses our
// plugins' stranded sends (outbox-watch.ts). Update checks are Buzz's own (pluginInstaller.updates).
//
// Add it once (Settings > Plugins > Add a plugin, this repository, folder `hub`), then install the
// rest from its page. It never installs silently: every Install button opens Buzz's review.

export { SELF_ID, CATALOG, RETIRED, TEAM_REPOSITORY, PAGE_ICON, UPDATE_OPENED, UPDATE_FAILED, UPDATE_SETTLE_MS, UPDATE_THROTTLE_MS } from "./catalog";
export { isHex, isValidPluginId, parseInstallSource, validateCatalog } from "./validation";
export { readStatus, installedRetired, removeSteps, countStatuses, requiredRows, optionalRows, summary, statusChip, rowChip, lastCheckedAt, queueOutcome, candidateTokens, snapshotText, updateRequestLines, setupQueue, stepLabel, progressText, reminderText, reminderDue } from "./status";
export { repositoryKey, sameRepository, classifyInstallSource, REVISION_CHARS, UPDATE_VERDICT_MS, UPDATE_REFRESH_MS, readUpdateSnapshot, sameRevision, readRevision, readSource, readSourceInfo } from "./update-state";
export { TEAM_DEFAULTS_KEY, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS, publishTeamDefaults } from "./team-defaults";
export { VERSION_KEY_PREFIX, ANNOUNCEMENT_POLL_MS, LEGACY_VERSIONS, validSemver, compareVersions, readAnnouncedVersion, VERSION_SINCE_KEY_PREFIX, trackVersionSince, versionLabel, bakedVersionOf, pluginUpdateState, updateRefreshDue } from "./versions";
export { ageText } from "./format";
export { READINESS_KEY, observationAge, parseObservation, readinessChecks, readinessSummary, communityHost, SETUP_REPORT_MAX, setupReportText } from "./readiness";
export { directoryRows, joinedChannelIds } from "./channels";
export { collectDiagnostics } from "./diagnostics";
export { BUZZ_MAX_PENDING, OUTBOX_WARN_AT, HIDDEN_SEND_KIND, OUR_D_PREFIX, OLD_STATUS_HEADER, OLD_STATUS_CHANNEL, FAILED_SENDS_KEY, FAILED_SENDS_MAX, OUTBOX_WARNED_KEY, REFUSAL_NOTIFIED_KEY, OUTBOX_DISMISS_PER_SWEEP, OUTBOX_SWEEP_DEBOUNCE_MS, OUTBOX_SWEEP_MS, INERT_OUTBOX_WATCH, hiddenSendPlugin, oldStatusMessage, oldStatusChannelIds, ourSendPlugin, refusedSend, clearStrandedSends, outboxTotals, readFailedSends, failedSendsIn, recordFailedSends, outboxWatchLines, outboxFullText, refusalText } from "./outbox-watch";
export { SILENT_SIGNER, SILENT_SOURCE, POLICY_MARKER, SUMS_MARKER, SIGNATURE_KIND, RELEASES, POLICY_TAG, BLEEDING_POLICY_TAG, STABLE_BRANCH, BLEEDING_BRANCH, DEFAULT_TRACK, TRACK_KEY, isUpdateTrack, policyTagOf, branchOf, trackLabel, readUpdateTrack, writeUpdateTrack, SILENT_ORIGINS, SILENT_FIRST_MS, SILENT_POLL_MS, SILENT_SETTLE_MS, SILENT_RUN_LIMIT_MS, OTHER_COPY_MIN_MS, BUZZ_VERSIONS_ASSET, BUZZ_DOWNLOAD, MIN_BUZZ, SILENT_EXIT } from "./silent-constants";
export { sha256, schnorrVerify, verifyDetached } from "./signatures";
export { runningBuzzVersion, buzzodzAsset, compareBuzzVersions, meetsMinimum, parseBuzzVersions, fallbackBuzzodzVersion, BELOW_MINIMUM_TEXT, BELOW_MINIMUM_WHY } from "./buzz-versions";
export { reviewPath, SILENT_PROBLEMS, silentProblem, otherSourceText, nonMacText, OTHER_COPY_TEXT, approveText, APPROVE_UNAVAILABLE, APPROVE_RETRY_MS, APPROVE_CANCELLED, APPROVE_NO_POLICY, APPROVE_BAD_POLICY, APPROVE_NO_INSTALLER, APPROVE_SELF, APPROVE_TRY_OTHER, APPROVE_CANCELLED_KEPT, APPROVE_MOVE_WAIT_MS, approveBothRefusedText, APPROVE_SETTLED_KEY, readApproveSettled, settledIds, settledText, UPDATER_APPLIED_KEY, updateOffer, parseSums, isMac, fetchRelease, fetchTeamPolicy, approvalSource, repositorySpellings, APPROVE_MISS_WINDOW_MS, readApproveForm, approveInBuzz, parseApplyOutput } from "./approve";
export { runSilentUpdate, policyPinRevisions, updaterCannotRun, atPolicyPin, updaterVerdicts, updaterVerdictOf, UPDATER_VERDICT_KEY_PREFIX, saveUpdaterVerdicts, readSavedVerdict, silentUnchanged, SILENT_RETRY_FAST_MS, SILENT_RETRY_SLOW_MS, SILENT_RETRY_PLAIN, silentRetry, NEEDS_OK_KEY, NEEDS_OK_GAP_MS, updateNotifications, silentUpdater, silentThenSettled, updateStepOutcome, lastCheckText, CHECK_RESULT_KEY, CHECK_RESULT_MS, checkRecordResult, checkResultText, silentUpdateLines } from "./silent-updates";
export { verifiedAgentStandard } from "./agent-standard";
export { inject, apply } from "./apply";
