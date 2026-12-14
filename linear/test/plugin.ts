// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const {
  AGENT_BETA_STORAGE, AGENT_CONFIRM_STORAGE, AGENT_STORAGE, AGENT_TAB, apply, applyIssueChanges, ARRIVAL_HIGHLIGHT_MS, askedInText,
  blockerChanges, blockerKeys, BOARD_PREFS_STORAGE, boardColumns, boardScopeKey, BROWSE_ISSUE_LIMIT, browseConnection, browseRequest,
  caughtUpStates, changedSince, clearSavedViews, commentInput, commentQuestion, CONFIRM_TIMEOUT_MS, createIssueInput,
  createIssueQuestion, createKeychainClient, directMessageWith, foldSearchText, FOR_YOU_LIMIT, formatSpan, forYouAge,
  forYouChange, forYouChangeText, forYouSummary, FULL_REFRESH_MS, highlightParts, HISTORY_LIMIT, inject,
  instantSearch, issueEvents, issueHandoffs, issueIdFromUrl, issueInView, issueJourney, linearIssueReferenceFromUrl,
  linearIssueRoute, linearMessageReferences, linearSprintRoute, linearQuery, localAgents, MAX_POSTED_TEXT, moreFromLinear, moveQuestion,
  NOTICE_EXCERPT, noticeExcerpt, noticeText, parseSprintDescription, parseTeamToken, previousWeek, PRIORITY_NAMES, readAgentBeta, readAgentPrefs,
  readBoardPrefs, readIssueWork, readSavedViews, relayMinWidth, SAVED_VIEWS_MAX, SAVED_VIEWS_MAX_CHARS,
  SAVED_VIEWS_STORAGE, savedViewName, savedViewsOwner, SPRINT_REMINDER, SPRINT_SECTIONS, SPRINT_TRACKS, sprintDescription,
  sprintIssueFor, sprintTitle, sprintWeek, SEARCH_CACHE_MS, SEARCH_DEBOUNCE_MS, SYNC_CHANGES_MAX,
  SYNC_INTERVAL_MS, syncedLabel, teamChoices, teamLabel, VERSION, viewLabel, VISIBLE_SYNC_MS, withLaneHidden,
  writeAgentBeta, writeAgentPrefs, writeBoardPrefs, writeSavedViews
} = plugin;
