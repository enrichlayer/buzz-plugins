// EL Hub: one page that lists the team plugins, shows which are installed, opens Buzz's own
// install review for each missing one, and reminds people while something is missing. It also holds
// what the retired Setup plugin did: Readiness checks, Update all, the setup report and Browse channels.
// Buzz plugin API v1: single self-contained module, React from ctx.react, no imports, no build step.
// No host grants, no network, no secrets. Local writes: localStorage keys (reminder time, last status report,
// when this person's mobile app last registered for notifications in each community, their last Linear connection check,
// the team's default settings for other plugins: see "Team defaults").
// Relay write: one team-status report per person, a message in the #el-hub-status channel (status-channel.ts): plugin ids, install states,
// short installed revisions and update flags, the UTC day the mobile app last registered for notifications (see "Mobile")
// and whether their Linear key worked at the last check, with its UTC day (see "Linear"). Update checks are Buzz's own (pluginInstaller.updates).
//
// Add it once (Settings > Plugins > Add a plugin, this repository, folder `hub`), then install the
// rest from its page. It never installs silently: every Install button opens Buzz's review.

export { SELF_ID, CATALOG, RETIRED, TEAM_REPOSITORY, PAGE_ICON, UPDATE_OPENED, UPDATE_FAILED, UPDATE_SETTLE_MS, UPDATE_THROTTLE_MS, DIAGNOSTIC_KINDS } from "./catalog";
export { isValidPluginId, parseInstallSource, validateCatalog } from "./validation";
export { readStatus, installedRetired, removeSteps, countStatuses, requiredRows, optionalRows, summary, statusChip, rowChip, lastCheckedAt, queueOutcome, candidateTokens, snapshotText, updateRequestLines, setupQueue, stepLabel, progressText, reminderText, reminderDue } from "./status";
export { STATUS_KIND, STATUS_D, ROSTER_KIND, ARCHIVED_KIND, REPORT_REFRESH_MS, REPORT_STALE_MS, reportState } from "./status-report";
export { statusChannelReporting, setStatusChannelReporting, STATUS_CHANNEL_NAME, STATUS_MESSAGE_KIND, STATUS_MESSAGE_HEADER, STATUS_JOIN_NOTE, STATUS_MISSING_NOTE, STATUS_UNCHECKED_NOTE, findStatusChannel, statusMessageContent, statusMessageJson, isStatusMessage, isOwnStatusMessage } from "./status-channel";
export { repositoryKey, sameRepository, classifyInstallSource, REVISION_CHARS, UPDATE_VERDICT_MS, UPDATE_REFRESH_MS, readUpdateSnapshot, sameRevision, readRevision, readSource, readSourceInfo } from "./update-state";
export { TEAM_DEFAULTS_KEY, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS, publishTeamDefaults } from "./team-defaults";
export { VERSION_KEY_PREFIX, ANNOUNCEMENT_POLL_MS, LEGACY_VERSIONS, validSemver, compareVersions, readAnnouncedVersion, VERSION_SINCE_KEY_PREFIX, trackVersionSince, versionLabel, noteSeenVersion, noteHubVersion, bakedVersionOf, latestVersionOf, pluginUpdateState, updateRefreshDue } from "./versions";
export { REPORT_VERSION, buildStatusPayload } from "./payload";
export { MOBILE_LEASE_KIND, parseMobileEntry, mobileLeaseSummary, nextMobileSeen, readMobileSeen, writeMobileSeen, MOBILE_DETAIL, MOBILE_YES_TITLE, MOBILE_UNKNOWN_TITLE, MOBILE_COLUMN_NOTE, mobileCell, mobileDiagnostics } from "./mobile";
export { LINEAR_STATES, LINEAR_NO_KEY_SUMMARY, parseLinearEntry, linearStateOf, readLinearSeen, nextLinearSeen, writeLinearSeen, LINEAR_UNKNOWN_TITLE, LINEAR_COLUMN_NOTE, linearCell, linearDetail } from "./linear";
export { parseBuzzEntry, silentBuzz, reportKey, publishDue, readLastReport, writeLastReport, parsePluginEntry, parseStatusEvent, latestReports, parseRoster, parseArchived } from "./buzz-entry";
export { NOT_PEOPLE_D, buildNotPeoplePayload, notPeopleEventInput, parseNotPeopleEvent, rosterAdmins, resolveNotPeople, nextNotPeopleList, PROFILE_KIND, AGENT_PROFILE_KIND, MANAGED_AGENT_KIND, CHANNEL_MEMBERS_KIND, hasOwnerAttestation, parseProfiles, detectBots } from "./people";
export { reportRowState, PLUGIN_MARKS, versionNote, pluginMark, PERSON_STATUS, personStatus, statusTitle, rowLagText, unsupportedBuzzDetail, statusCounts, statusLine, NO_REPORT_DETAIL, OLD_HUB_DETAIL, ALL_SET_DETAIL, personDetails, buildTeamRows, NO_PROFILE_LABEL, isOldHub, OLD_HUB_LABEL, OLD_HUB_HINT, teamStatusLine, teamSummary, mergeTeamRows, applyStatusEvents, newestReportAt, lastUpdateCell, teamStatusModel, hideAgentsChange, notPeopleChange } from "./team-status";
export { REPORT_GROUPS, groupTeam, formatTeamReport, confirmSend, clearStaleStatusMessages, statusChannelIds, publishNotPeople, loadTeam, TEAM_TOOL_NAME, TEAM_TOOL, hubToolError, teamStatusTool, registerHubAgentTools } from "./report";
export { ageText } from "./format";
export { READINESS_KEY, observationAge, parseObservation, readinessChecks, readinessSummary, communityHost, SETUP_REPORT_MAX, setupReportText } from "./readiness";
export { directoryRows, joinedChannelIds } from "./channels";
export { collectDiagnostics } from "./diagnostics";
export { BUZZ_MAX_PENDING, OUTBOX_WARN_AT, OUR_D_PREFIX, OUTBOX_REFUSALS_KEY, OUTBOX_REFUSALS_MAX, OUTBOX_WARNED_KEY, REFUSAL_NOTIFIED_KEY, OUTBOX_SWEEP_DEBOUNCE_MS, OUTBOX_SWEEP_MS, hiddenSendPlugin, ourSendPlugin, clearHiddenSends, outboxTotals, readRefusals, refusalsIn, recordRefusals, outboxWatchLines, outboxFullText, refusalText } from "./outbox-watch";
export { SILENT_SIGNER, SILENT_SOURCE, POLICY_MARKER, SUMS_MARKER, SIGNATURE_KIND, RELEASES, POLICY_TAG, BLEEDING_POLICY_TAG, STABLE_BRANCH, BLEEDING_BRANCH, DEFAULT_TRACK, TRACK_KEY, isUpdateTrack, policyTagOf, branchOf, trackLabel, readUpdateTrack, writeUpdateTrack, SILENT_ORIGINS, SILENT_FIRST_MS, SILENT_POLL_MS, SILENT_SETTLE_MS, SILENT_RUN_LIMIT_MS, OTHER_COPY_MIN_MS, BUZZ_VERSIONS_ASSET, BUZZ_DOWNLOAD, MIN_BUZZ, SILENT_EXIT } from "./silent-constants";
export { sha256, schnorrVerify, verifyDetached } from "./signatures";
export { runningBuzzVersion, buzzodzAsset, compareBuzzVersions, meetsMinimum, parseBuzzVersions, fallbackBuzzodzVersion, BELOW_MINIMUM_TEXT, BELOW_MINIMUM_WHY } from "./buzz-versions";
export { reviewPath, SILENT_PROBLEMS, silentProblem, otherSourceText, nonMacText, OTHER_COPY_TEXT, approveText, APPROVE_UNAVAILABLE, APPROVE_RETRY_MS, APPROVE_CANCELLED, APPROVE_NO_POLICY, APPROVE_BAD_POLICY, APPROVE_NO_INSTALLER, APPROVE_SELF, APPROVE_TRY_OTHER, APPROVE_CANCELLED_KEPT, APPROVE_MOVE_WAIT_MS, approveBothRefusedText, APPROVE_SETTLED_KEY, readApproveSettled, settledIds, settledText, UPDATER_APPLIED_KEY, updateOffer, parseSums, isMac, fetchRelease, fetchTeamPolicy, approvalSource, repositorySpellings, APPROVE_MISS_WINDOW_MS, readApproveForm, approveInBuzz, parseApplyOutput } from "./approve";
export { runSilentUpdate, policyPinRevisions, updaterCannotRun, atPolicyPin, updaterVerdicts, updaterVerdictOf, UPDATER_VERDICT_KEY_PREFIX, saveUpdaterVerdicts, readSavedVerdict, silentUnchanged, SILENT_RETRY_FAST_MS, SILENT_RETRY_SLOW_MS, SILENT_RETRY_PLAIN, silentRetry, NEEDS_OK_KEY, NEEDS_OK_GAP_MS, updateNotifications, silentUpdater, silentThenSettled, updateStepOutcome, lastCheckText, CHECK_RESULT_KEY, CHECK_RESULT_MS, checkRecordResult, checkResultText, silentUpdateLines } from "./silent-updates";
export { inject, apply } from "./apply";
