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
// Linear for stock Buzz 1.0 (plugin API v1, no build step).
//
// Reads and updates Linear with the person's own API key; nothing is mirrored
// through the relay. With the optional native helper, the key stays in macOS
// Keychain and GraphQL requests leave through that helper. Without it, the
// explicit direct-key fallback uses this device's localStorage.

export { AGENT_BETA_STORAGE, AGENT_CONFIRM_STORAGE, AGENT_STORAGE, AGENT_TAB, directMessageWith, localAgents, readAgentBeta, readAgentConfirm, readAgentPrefs, viewLabel, writeAgentBeta, writeAgentConfirm, writeAgentPrefs } from "./agent-prefs";
export { askedInText, commentInput, commentQuestion, CONFIRM_TIMEOUT_MS, createIssueInput, createIssueQuestion, MAX_POSTED_TEXT, moveQuestion, NOTICE_EXCERPT, noticeExcerpt, noticeText, PRIORITY_NAMES } from "./agent-input";
export { apply } from "./apply";
export { BOARD_PREFS_STORAGE, boardColumns, boardScopeKey, readBoardPrefs, teamChoices, teamLabel, withLaneHidden, writeBoardPrefs } from "./board";
export { createKeychainClient, linearQuery } from "./client";
export { caughtUpStates, changedSince, FOR_YOU_LIMIT, forYouAge, forYouChange, forYouChangeText, forYouSummary } from "./for-you";
export { readIssueWork } from "./issue-work";
export { formatSpan, HISTORY_LIMIT, issueEvents, issueHandoffs, issueJourney } from "./journey";
export { linearIssueRoute, linearSprintRoute } from "./links";
export { blockerChanges, blockerKeys, parseSprintDescription, previousWeek, SPRINT_SECTIONS, SPRINT_TRACKS, sprintDescription, sprintIssueFor, sprintTitle, sprintWeek } from "./sprint";
export { SPRINT_REMINDER } from "./for-you-card";
export { issueIdFromUrl, linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";
export { applyIssueChanges, ARRIVAL_HIGHLIGHT_MS, clearSavedViews, FULL_REFRESH_MS, issueInView, readSavedViews, SAVED_VIEWS_MAX, SAVED_VIEWS_MAX_CHARS, SAVED_VIEWS_STORAGE, savedViewName, savedViewsOwner, SYNC_CHANGES_MAX, SYNC_INTERVAL_MS, syncedLabel, VISIBLE_SYNC_MS, writeSavedViews } from "./saved-views";
export { BROWSE_ISSUE_LIMIT, browseConnection, browseRequest, foldSearchText, highlightParts, instantSearch, moreFromLinear, parseTeamToken, SEARCH_CACHE_MS, SEARCH_DEBOUNCE_MS } from "./search";
export { relayMinWidth } from "./styles";

export const inject = ["react", "pages", "panels", "host", "relay", "agents", "navigation", "conversation", "settingsCards"];
