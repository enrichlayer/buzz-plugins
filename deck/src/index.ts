// Operator for stock Buzz 1.0 (plugin API v1): the el-deck Operator page (work, usage, fleet, dispatch, delivery,
// diagnostics, setup), the work-thread page, the task dashboard and Workbench panels, read through the reviewed el-deck
// sidecars and processes this plugin's manifest declares.

export { apply } from "./apply";
export { breakerState, checkKind, checksSummary, commitHasFailure } from "./checks";
export { createDeckController, runDeckProcess } from "./controller";
export { parseFactoryNotice } from "./factory";
export { conversationNavigationTarget, issueNavigationTarget, WORKBENCH_PANEL_TARGET } from "./navigation";
export { changeDispatchBreaker, workbenchArgs, workflowArgs } from "./operations";
export { parseDeckEnvelope, readFleetSnapshot, readTopicSnapshot } from "./snapshots";
export { calendarDays, relativeTime, resetCountdown } from "./time";
export { TOPIC_GROUPS } from "./topics";
export { capacityProjection, usageAccounts } from "./usage";
export { workConversations } from "./work";

export const inject = ["react", "pages", "panels", "host", "navigation", "relay", "conversation"];
