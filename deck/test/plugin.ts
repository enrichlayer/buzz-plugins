// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const {
  apply, breakerState, calendarDays, capacityProjection, changeDispatchBreaker, checkKind, checksSummary, commitHasFailure,
  conversationNavigationTarget, createDeckController, inject, issueNavigationTarget, parseDeckEnvelope, parseFactoryNotice,
  readFleetSnapshot, readTopicSnapshot, relativeTime, resetCountdown, runDeckProcess, TOPIC_GROUPS, usageAccounts,
  VERSION, WORKBENCH_PANEL_TARGET, workbenchArgs, workConversations, workflowArgs,
} = plugin;
