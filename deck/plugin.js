// Generated from shared/buzz-components.css. Do not edit this block.
// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
// BEGIN version: generated by `npm run sync` from shared/versions.json
export const VERSION = 1;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.deck", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version

// Canonical el-deck macOS Enrich Layer logomark; embedded for standalone installation.
const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent("<svg id=\"a\" xmlns=\"http://www.w3.org/2000/svg\" width=\"60\" height=\"60\" viewBox=\"0 0 60 60\"><path d=\"M55.2903,12.8387v9.0323l-16.2581-5.4194,5.4194-14.4516,10.8387,10.8387ZM30,39.4839l25.2903.9032v-9.9355l-19.871-7.2258-5.4194,16.2581ZM39.0323,58h16.2581v-9.0323l-10.8387-4.4729-5.4194,13.5052Z\" fill=\"#f3eee8\"/><g opacity=\".5\"><polygon points=\"44.4516 2 44.4514 2.0001 4.7098 12.8387 4.7097 12.8387 4.7097 21.8709 39.0322 16.4516 44.4516 2\" fill=\"#f3eee8\"/><polygon points=\"35.4193 23.2258 35.4191 23.226 4.7098 30.4516 4.7097 30.4516 4.7097 40.3871 30 39.4839 35.4193 23.2258\" fill=\"#f3eee8\"/><path d=\"M4.7097,58h34.3226l5.4194-13.5051-39.7419,4.4729v9.0322Z\" fill=\"#f3eee8\"/></g></svg>");

export const inject = ["react", "pages", "panels", "host", "navigation", "relay", "conversation"];

const TOPICS = [
  { id: "work", static: true, title: "Work" },
  { id: "work-threads", static: true, title: "Work threads" },
  { id: "usage", topic: "usage", live: true, title: "Usage & limits" },
  { id: "fleet", topic: "fleet", live: true, title: "Fleet" },
  { id: "dispatch", topic: "dispatch", title: "Dispatch" },
  { id: "mrs", live: true, projectAction: "mrs.snapshot", title: "Merge requests" },
  { id: "setup-health", topic: "setupHealth", live: true, title: "Setup health" },
  { id: "hygiene", topic: "hygiene", live: true, title: "Hygiene" },
  { id: "factory-durability", topic: "factoryDurability", live: true, title: "Factory durability" },
  { id: "agent-graph", topic: "agentGraph", live: true, title: "Agent graph" },
  { id: "convergence-graph", topic: "convergenceGraph", live: true, title: "Convergence" },
  { id: "sync", topic: "sync", live: true, title: "Sync" },
  { id: "pipelines", live: true, projectAction: "pipelines.snapshot", title: "Pipelines" },
  { id: "checks", live: true, readAction: "ci.snapshot", pollMs: 20_000, title: "Checks" },
  { id: "notifications", topic: "notifications", live: true, title: "Notifications" },
  { id: "workflows", topic: "workflows", live: true, title: "Workflows" },
  { id: "presence", topic: "presence", live: true, title: "Team agents" },
  { id: "visual-evidence", topic: "visualEvidence", live: true, title: "Visual evidence" },
  { id: "workbench", topic: "workbench", live: true, title: "Local evidence sessions" },
  { id: "catalog", topic: "catalog", live: true, title: "Catalog" },
  { id: "setup-wizard", live: true, title: "Setup wizard" },
  { id: "utilities", static: true, title: "Utilities" },
];
export const TOPIC_GROUPS = [
  { title: "Operations", ids: ["work", "work-threads", "dispatch", "fleet", "usage", "presence", "workbench"] },
  { title: "Delivery", ids: ["mrs", "pipelines", "checks", "workflows", "visual-evidence"] },
  { title: "Diagnostics", ids: ["notifications", "agent-graph", "convergence-graph", "factory-durability", "sync"] },
  { title: "Setup & maintenance", ids: ["setup-health", "setup-wizard", "hygiene", "catalog", "utilities"] },
];
export function issueNavigationTarget(issue, connection) {
  if (typeof issue !== "string" || !/^[A-Z][A-Z0-9]+-\d+$/.test(issue) || connection?.status !== "ready" || typeof connection.scope !== "string") return null;
  const at = connection.scope.lastIndexOf(":");
  const communityOrigin = connection.scope.slice(0, at), viewer = connection.scope.slice(at + 1);
  if (!/^https?:\/\//.test(communityOrigin) || !/^[a-f0-9]{64}$/i.test(viewer)) return null;
  return { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue }, scope: { communityOrigin, viewer } };
}
/** The real Buzz channel, or a thread opened beside its root in that channel,
 * in the viewer's community. A thread can carry read-only work details beside it. */
export function conversationNavigationTarget({ channelId, threadId, messageId, detail } = {}, connection) {
  const viewer = connection?.session?.viewer;
  if (typeof channelId !== "string" || !channelId || connection?.status !== "ready" || typeof viewer !== "string" || !viewer ||
    typeof connection.scope !== "string" || !connection.scope.endsWith(":" + viewer)) return null;
  if (threadId !== undefined && !/^[a-f0-9]{64}$/i.test(threadId)) return null;
  if (messageId !== undefined && (!threadId || !/^[a-f0-9]{64}$/i.test(messageId))) return null;
  const target = { version: 1, kind: "conversation", scope: { communityOrigin: connection.scope.slice(0, -(viewer.length + 1)), viewer }, channelId };
  if (threadId) Object.assign(target, { messageId: messageId ?? threadId, threadRootId: threadId, context: "channel" }, detail ? { detail } : {});
  return target;
}
/** The panel target the channel-header Workbench button toggles. */
export const WORKBENCH_PANEL_TARGET = "enrichlayer.deck:workbench";
// The two Factory destinations and signer from the worker's deployment defaults.
// A matching display name or message body alone must never offer a workstation read.
const FACTORY_ORIGIN = null;
const FACTORY_SIGNER = null;
const FACTORY_OPERATORS = null;
const FACTORY_CHANNELS = new Set(); // Public builds trust no Factory channels.
const FACTORY_WORKSPACE = "resync:factory-workspace";
const FACTORY_ISSUE_URL = "https://linear.app/verticalint/issue/";
const DECISION_ID = /^[1-9]\d{0,18}$/;

function inFactoryCommunity(connection) {
  return connection?.status === "ready" && Boolean(connection.session?.viewer) &&
    connection.scope === FACTORY_ORIGIN + ":" + connection.session.viewer;
}

export function parseFactoryNotice(message) {
  if (!FACTORY_CHANNELS.has(message?.channelId) || (message.signerId ?? message.authorId) !== FACTORY_SIGNER) return null;
  const raw = message.sourceContent ?? message.content;
  if (typeof raw !== "string" || raw.length > 24000) return null;
  const lines = raw.trim().split(/\r?\n/);
  const first = lines[0];
  const completion = /^\*\*Complete\*\* — bot repair work finished for \[([A-Z][A-Z0-9]*-[1-9]\d*)\]\(https:\/\/linear\.app\/verticalint\/issue\/\1\)$/.exec(first);
  if (completion) {
    if (lines.at(-1) === "[Control Panel](https://cp.enrichlayer.com/orchestrator)") lines.pop();
    return { kind: "complete", issue: completion[1], reason: lines.slice(1).join("\n").trim() };
  }
  if (first.startsWith("[jev] weekly calibration verdict: ") && lines.length === 1) {
    const report = /^\[jev\] weekly calibration verdict: (.+?) — (?:(orchestrator: (\d+) decision\(s\) replayed|orchestrator replay skipped \(ledger unreadable\)|no orchestrator decisions in window|null) — )?(?:detail on|see) ([A-Z][A-Z0-9]*-[1-9]\d*)$/.exec(first);
    if (!report) return null;
    const groups = new Map();
    if (report[1] !== "no Jev surface has any ledgered decision") {
      for (const part of report[1].split("; ")) {
        const item = /^([a-z0-9][a-z0-9-]*) (insufficient references|no floor earned|floor earned|accruing nothing)$/.exec(part);
        if (!item) return null; // A newer producer still gets its complete native message.
        if (!groups.has(item[2])) groups.set(item[2], []);
        groups.get(item[2]).push(item[1]);
      }
    }
    const replay = report[3] === undefined ? null : Number(report[3]);
    if (replay !== null && !Number.isSafeInteger(replay)) return null;
    return { kind: "weekly", groups, replay, replayStatus: report[2], issue: report[4] };
  }
  // Accept the two shipped formats only for this particular source-silence alert.
  // Other escalations can carry different authority and keep their native controls.
  if (message.channelId !== FACTORY_OPERATORS) return null;
  const old = first === "**Needs a person** · ` resync:factory-workspace `" &&
    lines[1] === "` audit event source.silent: surfaced to a human `" &&
    lines[2] === "[Act on it in the Control Panel](https://cp.enrichlayer.com/orchestrator)" &&
    lines.length === 4 && /^Decision #([1-9]\d{0,18}) · (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/.exec(lines[3]);
  if (old && Number.isFinite(Date.parse(old[2]))) return { kind: "audit", decision: old[1], at: old[2] };
  const current = /^Escalation E-([1-9]\d{0,18}) · not a question, nothing to answer here$/.exec(first);
  if (current && lines.length === 5 && lines[1] === "About: ` resync:factory-workspace `" &&
      lines[2] === "Why: ` audit event source.silent: surfaced to a human `" &&
      lines[3] === `Replies and reactions in Buzz do nothing for this. Act in the Control Panel: [Open escalation E-${current[1]}](https://cp.enrichlayer.com/orchestrator)` &&
      /^Raised \d{1,2} [A-Z][a-z]{2} \d{4}, \d\d:\d\d UTC$/.test(lines[4])) {
    const [, day, month, year, time] = lines[4].split(" ");
    const monthIndex = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(month);
    const at = year.slice(0, 4) + "-" + String(monthIndex + 1).padStart(2, "0") + "-" + day.padStart(2, "0") + "T" + time + ":00Z";
    if (monthIndex >= 0 && Number.isFinite(Date.parse(at))) return { kind: "audit", decision: current[1], at };
  }
  return null;
}

function factoryTimeline(output) {
  if (typeof output !== "string" || output.length > 32768) throw new Error("Timeline unavailable");
  const value = JSON.parse(output);
  if (value?.entity !== FACTORY_WORKSPACE || !Array.isArray(value.entries) || value.entries.some(row =>
    !row || !["event", "decision"].includes(row.kind) || typeof row.id !== "string" || !DECISION_ID.test(row.id) ||
    !Number.isFinite(Date.parse(row.at)) || typeof row.summary !== "string" || !row.summary.trim() ||
    (row.mailboxIds !== undefined && (!Array.isArray(row.mailboxIds) || !row.mailboxIds.every(id => typeof id === "string" && DECISION_ID.test(id)))) ||
    (row.thresholdMinutes !== undefined && !(Number.isSafeInteger(row.thresholdMinutes) && row.thresholdMinutes >= 0)) ||
    (row.lastReceiptAt != null && !Number.isFinite(Date.parse(row.lastReceiptAt))))) throw new Error("Invalid timeline");
  return value.entries;
}
const WORK_DETAILS_TARGET = "enrichlayer.coding:work-details";
// The activity service already scopes work to the viewer and accessible channels.
// Keep the exact source root. A flat chat and a synthetic wake have no thread.
export function workConversations(snapshot) {
  const byThread = new Map();
  const localRequests = new Set();
  function add(channelId, threadId, agent, state, at, tool) {
    if (!channelId || !/^[a-f0-9]{64}$/i.test(threadId ?? "") || !agent || !Number.isFinite(at)) return;
    const key = JSON.stringify([channelId, threadId, agent]);
    if (byThread.has(key) && byThread.get(key).at >= at) return;
    byThread.set(key, { key, channelId, threadId, agent, state, at, tool });
  }
  for (const work of list(snapshot?.local)) {
    const root = work.sourceRootId === undefined && work.thread && !work.syntheticMessage ? work.threadRootId : work.sourceRootId;
    if (root) localRequests.add(JSON.stringify([work.channelId, work.agent, work.messageId, root]));
    add(work.channelId, root, work.agent, work.state, work.startedAt, work.state === "working" ? text(work.step?.tool, 80) : null);
  }
  for (const turn of list(snapshot?.turns)) {
    if (turn.ambiguous || !turn.channelId) continue;
    for (const request of list(turn.requests)) {
      // The local runner knows the outcome of its own request in more detail.
      if (localRequests.has(JSON.stringify([turn.channelId, turn.agent, request.messageId, request.threadRootId]))) continue;
      const state = turn.state === "working" && snapshot.status !== "listening" ? "unknown" : turn.state;
      add(turn.channelId, request.threadRootId, turn.agent, state, turn.timestamp, null);
    }
  }
  return [...byThread.values()].sort((a, b) => b.at - a.at);
}
function readinessRoute(params) {
  if (!params || !["setup-health", "setup-wizard"].includes(params.topic)) return false;
  return Object.keys(params).every(key => key === "topic" || key === "finding") &&
    (params.finding === undefined || (params.topic === "setup-health" && typeof params.finding === "string" && /^[\w.-]{1,200}$/.test(params.finding)));
}

function rememberMachineReadiness(data, scope) {
  if (!scope || !data?.generatedAt) return;
  const checkedAt = new Date(data.generatedAt).getTime();
  if (!Number.isFinite(checkedAt) || checkedAt <= 0 || checkedAt > Date.now() + 5000) return;
  const findings = list(data.findings);
  const blocking = findings.find(item => item?.severity === "broken") ?? findings.find(item => item?.severity === "degraded");
  const complete = data.available === true && findings.length > 0 && findings.every(item => item?.severity === "ok");
  const state = blocking ? "attention" : complete ? "ready" : "unavailable";
  const checkId = typeof blocking?.id === "string" && /^[\w.-]{1,200}$/.test(blocking.id) ? blocking.id : undefined;
  const affected = findings.filter(item => ["broken", "degraded"].includes(item?.severity)).length;
  const summary = blocking ? `${checkId ? checkId.replaceAll("-", " ") + " · " : ""}${affected} setup ${affected === 1 ? "check needs" : "checks need"} attention` :
    complete ? "All observed setup checks passed" : "Machine checks are incomplete";
  try {
    window.sessionStorage.setItem(`el.readiness.v1:machine:${scope}`, JSON.stringify({ state, summary, checkedAt, checkId }));
    window.dispatchEvent(new window.Event("el-readiness-changed"));
  } catch { /* The source check remains usable when storage is unavailable. */ }
}

function unboundWorkbenchId(params) {
  if (!params || Object.keys(params).length !== 1 || typeof params.sessionId !== "string") return null;
  return /^(?:[0-9a-f]{64}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.test(params.sessionId) ? params.sessionId : null;
}
function isWorkbenchChannel(row) {
  return Boolean(row?.id && row.name && row.viewerMembership?.joined !== false &&
    !row.hidden && !row.cached && !row.archived && !row.pending && !row.metadataPending && !row.huddle &&
    ["stream", "forum"].includes(row.channelType ?? "stream"));
}
function joinedWorkbenchChannels(directory) {
  if (!directory || (directory.status && directory.status !== "ready")) return [];
  return list(directory.channels).filter(isWorkbenchChannel);
}
function workbenchMembership(channels, id) {
  const roster = channels?.list?.();
  if (!roster || (roster.status && roster.status !== "ready")) return null;
  const listed = list(roster.channels).find(row => row.id === id);
  if (listed) return isWorkbenchChannel(listed);
  if (roster.coverage !== "partial") return false;
  const exact = channels.get?.(id);
  if (!exact || exact.cached || exact.metadataPending || exact.pending) return null;
  return exact.id === id && exact.viewerMembership?.joined === true && isWorkbenchChannel(exact);
}
function nativeWorkbenchRoot(event, channelId) {
  if (!event || ![9, 40002, 40008].includes(event.kind) || !/^[0-9a-f]{64}$/.test(event.id) ||
    event.pending || (event.delivery && !["seen", "accepted"].includes(event.delivery)) || !Array.isArray(event.tags)) return false;
  const channels = event.tags.filter(t => t[0] === "h");
  return channels.length === 1 && channels[0][1] === channelId && !event.threadRootId && !event.replyParentId && event.audience !== "agents" &&
    !event.tags.some(t => (t[0] === "audience" && t[1] === "agents") || (t[0] === "e" && ["root", "reply"].includes(t[3])));
}
function workbenchRoute(params) {
  if (!params || params.sessionId !== undefined || typeof params.channelId !== "string" || !params.channelId.trim() || params.channelId.length > 256 ||
    (params.threadId !== undefined && (typeof params.threadId !== "string" || !/^[a-f0-9]{64}$/i.test(params.threadId))) ||
    (params.messageId !== undefined && (!params.threadId || typeof params.messageId !== "string" || !/^[a-f0-9]{64}$/i.test(params.messageId)))) return null;
  if (params.communityOrigin !== undefined) {
    try {
      const origin = new URL(params.communityOrigin);
      if (origin.protocol !== "https:" || origin.origin !== params.communityOrigin || !params.threadId ||
        !/^[A-Za-z0-9._:-]{1,128}$/.test(params.channelId)) return null;
    } catch { return null; }
  }
  return { channelId: params.channelId, ...(params.threadId && { threadId: params.threadId.toLowerCase() }),
    ...(params.messageId && { messageId: params.messageId.toLowerCase() }) };
}
function completeWorkbenchList(data, count) {
  return data.sessions.length === count && (number(data.total) === null || data.total === count);
}
export function relativeTime(value, now = Date.now()) {
  const ms = value == null || value === "" ? NaN : typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return "Unknown";
  const seconds = Math.max(0, Math.floor((now - ms) / 1000));
  return seconds < 60 ? "just now" : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h ago` : `${Math.floor(seconds / 86400)}d ago`;
}
const CHECK_KINDS = {
  success: ["Passed", "passed"], failed: ["Failed", "failed"], running: ["Running", "running"],
  pending: ["Queued", "queued"], canceled: ["Canceled", "canceled"], manual: ["Manual", "manual"],
  skipped: ["Skipped", "skipped"], unknown: ["Unknown status", "unknown"],
};
/** The check shape a GitLab pipeline, job or bridge status is drawn with. */
export function checkKind(status) {
  if (status === "canceling") return "canceled";
  if (["created", "pending", "preparing", "waiting_for_resource", "scheduled"].includes(status)) return "pending";
  return typeof status === "string" && Object.hasOwn(CHECK_KINDS, status) ? status : "unknown";
}
const stageJobs = (stages) => (Array.isArray(stages) ? stages : []).flatMap((stage) => Array.isArray(stage?.jobs) ? stage.jobs : []);
const downstreamOf = (pipeline) => Array.isArray(pipeline?.downstream) ? pipeline.downstream : [];
const downstreamFailed = (entry) => entry?.status === "failed" || entry?.pipeline?.status === "failed" ||
  stageJobs(entry?.pipeline?.stages).some((job) => job?.status === "failed");
/** "4 passed, 1 failed, 96 manual" over a pipeline's jobs and its downstream pipelines' jobs. */
export function checksSummary(pipeline) {
  const counts = {};
  const jobs = [...stageJobs(pipeline?.stages), ...downstreamOf(pipeline).flatMap((entry) => stageJobs(entry?.pipeline?.stages))];
  for (const job of jobs) counts[checkKind(job?.status)] = (counts[checkKind(job?.status)] ?? 0) + 1;
  return Object.keys(CHECK_KINDS).filter((kind) => counts[kind]).map((kind) => `${counts[kind]} ${CHECK_KINDS[kind][1]}`).join(", ");
}
/** Whether a commit's pipeline, any of its jobs, or any downstream pipeline failed. */
export function commitHasFailure(commit) {
  const pipeline = commit?.pipeline;
  return pipeline?.status === "failed" || stageJobs(pipeline?.stages).some((job) => job?.status === "failed") ||
    downstreamOf(pipeline).some(downstreamFailed);
}
export function breakerState(output) {
  return /circuit-breaker:\s*TRIPPED/i.test(output ?? "") ? "paused" : /circuit-breaker:\s*clear/i.test(output ?? "") ? "running" : "unknown";
}
const ACCOUNT_STATES = new Set([
  "available", "auth-required", "auth-expired", "stale", "credits-exhausted",
  "rate-limited", "unreachable", "unsupported",
]);
const number = (value) => typeof value === "number" && Number.isFinite(value) ? value : null;
const text = (value, maximum = 4096) => typeof value === "string" ? value.slice(0, maximum) : null;
function diagnosticSummary(value) {
  const first = value.trim().split(/\n|;\s|\s[—–]\s|:\s+\/|(?<=[.!?])\s/)[0].trim() || value.trim();
  if (first.length <= 120) return first;
  return (first.slice(0, 117).replace(/\s+\S*$/, "") || first.slice(0, 117)) + "…";
}
const list = (value) => Array.isArray(value) ? value : [];

export function parseDeckEnvelope(output) {
  if (typeof output !== "string" || !output.trim()) {
    throw new Error("el-deck is unavailable. No snapshot was returned. Check the connection and try Refresh.");
  }
  let envelope;
  try { envelope = JSON.parse(output); } catch { throw new Error("el-deck returned an unreadable snapshot."); }
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
    throw new Error("el-deck returned an invalid snapshot envelope.");
  }
  // A successful CLI read can explicitly report that no snapshot is available.
  if (envelope.data === null) return null;
  if (typeof envelope.data !== "object" || Array.isArray(envelope.data)) {
    throw new Error("el-deck returned an invalid snapshot envelope.");
  }
  return envelope.data;
}

/** Read a daemon observation through the long-lived Operator bridge. */
export async function readTopicSnapshot(controller, topic, isCurrent = () => true) {
  const title = TOPICS.find((item) => item.topic === topic)?.title ?? topic;
  let warning = null;
  try {
    let result;
    try { result = await controller.read("refreshTopic", { topic }, isCurrent); }
    catch (error) {
      if (error?.message !== "not connected" || !isCurrent()) throw error;
      // A cold bridge can accept stdin before its daemon connection is ready.
      await new Promise((resolve, reject) => {
        let unsubscribe = () => {};
        const timer = setTimeout(() => { unsubscribe(); reject(error); }, 10000);
        const check = () => {
          const state = controller.snapshot();
          if (state.daemonStartupFailed) {
            clearTimeout(timer); unsubscribe(); reject(error);
          } else if (state.aggregate?.connected === true || !isCurrent()) {
            clearTimeout(timer); unsubscribe(); resolve();
          }
        };
        unsubscribe = controller.subscribe(check);
        check();
      });
      if (!isCurrent()) return null;
      result = await controller.read("refreshTopic", { topic }, isCurrent);
    }
    if (!result || !isCurrent()) return null;
  } catch (error) {
    if (!isCurrent()) return null;
    if (error?.message === "not connected") {
      const timeout = controller.snapshot().daemonHandshakeTimedOut;
      const failure = new Error(timeout ? "The Operator bridge timed out during the daemon handshake. Refresh to retry."
        : "The Operator runtime could not connect to the local el-deck daemon. Check the runtime status, then refresh.");
      failure.runtimeProblem = timeout ? "handshake-timeout" : "disconnected";
      throw failure;
    }
    const delivered = controller.snapshot().aggregate?.topics?.[topic];
    const generatedAt = delivered?.generatedAt == null ? NaN : new Date(delivered.generatedAt).getTime();
    if (!/^request refresh timed out after \d+ms$/.test(error?.message ?? "") || !delivered ||
      !Number.isFinite(generatedAt) || (topic === "fleet" && generatedAt < Date.now() - 60000) || generatedAt > Date.now() + 5000) throw error;
    warning = `The refresh acknowledgement timed out. Showing the latest ${title} observation. Check the source time before acting.`;
  }
  const data = controller.snapshot().aggregate?.topics?.[topic];
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`The Operator runtime has no ${title.toLowerCase()} observation. Refresh to check again.`);
  return { data, warning };
}

export function readFleetSnapshot(controller, isCurrent) {
  return readTopicSnapshot(controller, "fleet", isCurrent);
}

/** Whitelist the credential-free account projection; never render raw rows. */
export function usageAccounts(snapshot) {
  return list(snapshot?.accounts).flatMap((account) => {
    if (!account || typeof account.id !== "string" || typeof account.provider !== "string" ||
      !ACCOUNT_STATES.has(account.state)) return [];
    return [{
      id: account.id.slice(0, 200),
      provider: account.provider.slice(0, 40),
      label: text(account.label, 200) ?? account.id.slice(0, 200),
      plan: text(account.plan, 200),
      state: account.state,
      source: text(account.source, 40),
      detail: text(account.detail, 1000),
      registrySource: text(account.registrySource, 40),
      windows: list(account.windows).flatMap((window) => {
        if (!window || typeof window.id !== "string") return [];
        return [{
          id: window.id.slice(0, 100), label: text(window.label, 200) ?? window.id.slice(0, 100),
          usedPercent: number(window.usedPercent), resetsAt: text(window.resetsAt, 100),
        }];
      }),
      creditBalances: list(account.creditBalances).flatMap((balance) => {
        if (!balance || typeof balance.currency !== "string" || typeof balance.total !== "string") return [];
        return [{
          currency: balance.currency.slice(0, 20), total: balance.total.slice(0, 100),
          granted: text(balance.granted, 100), purchased: text(balance.purchased, 100),
        }];
      }),
      resetCredits: account.resetCredits && number(account.resetCredits.available) !== null ? {
        available: account.resetCredits.available,
        history: list(account.resetCredits.history).slice(0, 10).map((event) => ({
          id: text(event?.id, 100) ?? "reset", usedAt: text(event?.usedAt, 100), summary: text(event?.summary, 500) ?? "",
        })),
      } : null,
      ledger: account.ledger ? {
        today: { calls: number(account.ledger.today?.calls), ctx: number(account.ledger.today?.ctx), output: number(account.ledger.today?.output) },
        d7: { calls: number(account.ledger.d7?.calls), ctx: number(account.ledger.d7?.ctx), output: number(account.ledger.d7?.output) },
        lastAt: text(account.ledger.lastAt, 100),
        exhausted: account.ledger.exhausted ? { at: text(account.ledger.exhausted.at, 100), trigger: text(account.ledger.exhausted.trigger, 200) } : null,
      } : null,
    }];
  });
}

// Credit amounts are canonical display strings; never reinterpret or round them.
const creditAmount = (value) => typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null;

/** Display only the canonical, credential-free capacity contract. */
export function capacityProjection(value) {
  if (!value || value.schemaVersion !== 1 || !Array.isArray(value.accounts) || !Array.isArray(value.resetEvents)) return null;
  const accounts = value.accounts.flatMap((row) => !row || typeof row.id !== "string" || typeof row.provider !== "string" ? [] : [{
    id: text(row.id, 200), label: text(row.displayLabel, 200) || row.id.slice(0, 200), email: text(row.email, 250),
    provider: text(row.provider, 40), plan: text(row.planType, 200), status: text(row.status, 80) || "no-reading",
    stale: row.stale === true, lastSuccessAt: text(row.lastSuccessAt, 100), lastAttemptAt: text(row.lastAttemptAt, 100),
    creditBalances: list(row.creditBalances).flatMap((balance) => !balance || typeof balance.currency !== "string" ? [] : [{
      currency: text(balance.currency, 20), total: creditAmount(balance.total),
      granted: creditAmount(balance.granted), purchased: creditAmount(balance.purchased),
    }]),
    resetCredits: row.resetCredits && typeof row.resetCredits === "object" ? {
      available: Number.isSafeInteger(row.resetCredits.available) && row.resetCredits.available >= 0 ? row.resetCredits.available : null,
      history: list(row.resetCredits.history).slice(0, 10).flatMap((event) => !event || typeof event.id !== "string" ? [] : [{
        id: text(event.id, 100), summary: text(event.summary, 500) || "Reset credit event", usedAt: text(event.usedAt, 100),
      }]),
    } : null,
    windows: list(row.windows).flatMap((entry) => !entry || typeof entry.id !== "string" ? [] : [{
      id: text(entry.id, 100), label: text(entry.label, 200) || entry.id.slice(0, 100),
      usedPercent: number(entry.usedPercent) !== null && entry.usedPercent >= 0 && entry.usedPercent <= 100 ? entry.usedPercent : null,
      resetsAt: text(entry.resetsAt, 100), model: text(entry.model, 100), scope: text(entry.scope, 40),
    }]),
  }]);
  const ids = new Set(accounts.map((row) => row.id));
  return {
    generatedAt: text(value.generatedAt, 100), rolloutPending: value.rolloutPending === true, canRegister: value.canRegister === true,
    accounts,
    averages: list(value.averages).flatMap((row) => !row || typeof row.id !== "string" ||
      ![row.provider, row.planType, row.label].every((item) => typeof item === "string" && item.length > 0) ||
      !Number.isSafeInteger(row.sampleSize) || row.sampleSize < 2 ||
      number(row.remainingPercent) === null || row.remainingPercent < 0 || row.remainingPercent > 100 ||
      typeof row.validUntil !== "string" || !Number.isFinite(Date.parse(row.validUntil)) ? [] : [{
        id: text(row.id, 500), provider: text(row.provider, 40), plan: text(row.planType, 200),
        label: text(row.label, 200), sampleSize: row.sampleSize,
        remainingPercent: row.remainingPercent, validUntil: row.validUntil,
      }]),
    resetEvents: value.resetEvents.flatMap((event) => !event || typeof event.id !== "string" || !ids.has(event.accountId) || typeof event.resetsAt !== "string" || !Number.isFinite(Date.parse(event.resetsAt)) ? [] : [{
      id: text(event.id, 500), accountId: event.accountId, label: text(event.label, 200) || "Reset",
      resetsAt: event.resetsAt, period: text(event.period, 40), model: text(event.model, 100), scope: text(event.scope, 40),
      stale: event.stale === true,
    }]).sort((a, b) => a.resetsAt.localeCompare(b.resetsAt) || a.id.localeCompare(b.id)),
  };
}
const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shiftDay = (date, amount) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount, 12);
export function calendarDays(selected) {
  const month = new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
  const start = shiftDay(month, -((month.getDay() + 6) % 7));
  const week = shiftDay(selected, -((selected.getDay() + 6) % 7));
  return { month: Array.from({ length: 42 }, (_, index) => shiftDay(start, index)), week: Array.from({ length: 7 }, (_, index) => shiftDay(week, index)) };
}
export function resetCountdown(value, now = Date.now()) {
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return "Reset time unknown";
  const minutes = Math.ceil((at - now) / 60000);
  if (minutes <= 0) return "Reset time passed · awaiting reading";
  return minutes < 60 ? `Resets in ${minutes}m` : minutes < 1440 ? `Resets in ${Math.floor(minutes / 60)}h ${minutes % 60}m` : `Resets in ${Math.floor(minutes / 1440)}d ${Math.floor(minutes % 1440 / 60)}h`;
}

/** The existing native sidecar owns account resolution, provider login and claim execution. */
const EMPTY_DECK_STATE = Object.freeze({ connected: false, topics: Object.freeze({}), summary: null, skew: null });
const SIDECAR_ACTIONS = new Set([
  "refreshAll", "refreshTopic", "openFleet", "openVisualEvidence", "ingestVisualEvidence",
  "acceptDispatch", "healSetup", "readAutoClean", "toggleAutoClean", "wizardFlow",
  "runCredentialCeremony", "connectAccount", "onboardingPlan", "onboardingRun", "catalogDetail",
]);
const STANDALONE_ACTIONS = new Set([
  "refreshAll", "refreshTopic", "catalogDetail", "acceptDispatch", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot",
  "dispatch.abort", "dispatch.resume", "dispatch.status", "capacity.login",
]);

function createSidecarController(host, processId, allowedActions) {
  let child = null;
  let starting = null;
  let lifecycle = 0;
  let buffer = "";
  let sequence = 0;
  let active = null;
  let closed = false;
  let state = EMPTY_DECK_STATE;
  const listeners = new Set();
  const idleWaiters = new Set();
  function notifyIdle() { for (const resolve of idleWaiters) resolve(); idleWaiters.clear(); }

  function retireChild(process) {
    child = null;
    lifecycle += 1;
    buffer = "";
    void process.kill();
  }
  function failActive(error, expectedChild = child) {
    if (expectedChild && child !== expectedChild) return;
    if (expectedChild) retireChild(expectedChild);
    if (!active) return;
    const current = active;
    active = null;
    notifyIdle();
    clearTimeout(current.timer);
    current.reject(error);
  }
  function updateState(data) {
    state = { ...state, ...data,
      ...(data.aggregate && typeof data.aggregate === "object" ? { aggregate: {
        ...state.aggregate, ...data.aggregate,
        ...(data.aggregate.topics && typeof data.aggregate.topics === "object" ? {
          topics: { ...state.aggregate?.topics, ...data.aggregate.topics },
        } : {}),
      } } : {}),
    };
    for (const listener of listeners) listener();
  }
  function frame(value) {
    if (processId === "operator-agent" && value.t === "ready" && value.ok === false) {
      // The bridge closes its store on a failed handshake but can still serve independent reads over stdin.
      updateState({ daemonStartupFailed: true, daemonHandshakeTimedOut: /handshake timed out/i.test(value.error ?? ""), aggregate: { connected: false } });
      return;
    }
    if (value.t === "state" && value.data && typeof value.data === "object") {
      updateState(value.data);
      return;
    }
    if (active && ["connect", "heal", "ceremony"].includes(value.t)) {
      active.onLine(text(value.message, 4000) ?? "");
      return;
    }
    if (active && value.t === "onboarding") {
      active.onLine(text(value.data?.message, 4000) ?? "");
      return;
    }
    if (value.t === "result" && active && value.id === active.id) {
      const current = active;
      active = null;
      notifyIdle();
      clearTimeout(current.timer);
      if (value.ok) {
        // A refresh can arrive before its subscription update. Usage always uses the projected state frame.
        if (current.action === "refreshTopic" && current.topic !== "usage" && current.topic && Object.hasOwn(value, "data")) {
          updateState({ aggregate: { topics: { [current.topic]: value.data } } });
        }
        current.resolve(value);
      } else {
        const error = new Error(text(value.error ?? value.message, 4000) ?? "The Operator action failed.");
        error.frame = value;
        current.reject(error);
      }
      return;
    }
    if (value.t === "fatal") failActive(new Error(text(value.error, 4000) ?? "The Operator sidecar stopped."));
  }
  function stdout(chunk) {
    const epoch = lifecycle;
    buffer += chunk;
    if (buffer.length > 16 * 1_048_576) {
      const process = child;
      failActive(new Error("The Operator sidecar exceeded its output bound."), process);
      buffer = "";
      return;
    }
    for (;;) {
      if (lifecycle !== epoch) return;
      const newline = buffer.indexOf("\n");
      if (newline < 0) return;
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      try { frame(JSON.parse(line)); }
      catch (error) { failActive(error instanceof Error ? error : new Error(String(error))); }
    }
  }
  async function ensure() {
    if (closed) throw new Error("The Operator controller is closed.");
    if (child) return child;
    if (starting) return starting;
    if (!host.spawn) throw new Error("This Buzz build cannot start the reviewed el-deck sidecar.");
    const epoch = lifecycle;
    const pending = (async () => {
      const started = await host.spawn(processId, {
        onStdout: (chunk) => { if (!closed && lifecycle === epoch) stdout(chunk); },
        onStderr: () => {},
      });
      if (closed || lifecycle !== epoch) {
        await started.kill();
        throw new Error("The Operator startup was cancelled.");
      }
      child = started;
      void started.exited.then((code) => {
        if (child !== started) return;
        failActive(new Error(`The Operator sidecar exited (${code ?? "signal"}).`), started);
      }, (error) => {
        if (child === started) failActive(error instanceof Error ? error : new Error(String(error)), started);
      });
      return started;
    })();
    starting = pending;
    const clearStarting = () => { if (starting === pending) starting = null; };
    void pending.then(clearStarting, clearStarting);
    return pending;
  }
  async function call(action, payload = {}, onLine = () => {}) {
    if (!allowedActions.has(action)) throw new Error("That Operator sidecar action is not allowed.");
    if (active) throw new Error("Another Operator action is already running.");
    if (state.daemonStartupFailed) {
      // Start a fresh bridge for the new request. Never interrupt or replay the previous action.
      if (child) retireChild(child);
      updateState({ daemonStartupFailed: false, daemonHandshakeTimedOut: false });
    }
    const id = `buzz-${++sequence}`;
    return new Promise((resolve, reject) => {
      const longRunning = new Set(["connectAccount", "healSetup", "runCredentialCeremony", "onboardingRun", "capacity.login"]);
      // Fleet scans and setup checks have a 90-second daemon request budget, plus bridge startup.
      const providerSweep = action === "refreshTopic" && ["fleet", "setupHealth"].includes(payload.topic);
      const timeoutMs = providerSweep ? 120_000 : longRunning.has(action) ? 15 * 60_000 : action === "catalogDetail" ? 60_000 : 30_000;
      const timer = setTimeout(() => {
        if (active?.id !== id) return;
        const process = child;
        lifecycle += 1;
        starting = null;
        buffer = "";
        failActive(new Error("The Operator action timed out; inspect the current state before retrying."), process);
      }, timeoutMs);
      // Reserve the request before asynchronous startup so a second caller cannot overwrite it.
      active = { id, action, topic: payload.topic, onLine, resolve, reject, timer };
      void ensure().then(async (process) => {
        if (active?.id !== id) return;
        try { await process.write(`${JSON.stringify({ t: "action", id, action, ...payload })}\n`); }
        catch (error) { if (active?.id === id) failActive(error instanceof Error ? error : new Error(String(error)), process); }
      }, (error) => {
        if (active?.id === id) failActive(error instanceof Error ? error : new Error(String(error)));
      });
    });
  }
  return {
    connect: (accountId, onLine) => call("connectAccount", { accountId }, onLine),
    accept: (issue) => call("acceptDispatch", { issue }),
    request: call,
    async read(action, payload = {}, isCurrent = () => true) {
      if (!["refreshTopic", "wizardFlow", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot"].includes(action)) throw new Error("That Operator action is not a view read.");
      // View navigation waits behind operations; it never cancels their process.
      while (active) await new Promise((resolve) => idleWaiters.add(resolve));
      if (!isCurrent()) return null;
      return call(action, payload);
    },
    start: ensure,
    snapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    cancel() {
      lifecycle += 1;
      starting = null;
      buffer = "";
      const process = child;
      failActive(new Error("The Operator action was cancelled."), process);
    },
    close() {
      closed = true;
      lifecycle += 1;
      starting = null;
      buffer = "";
      const process = child;
      failActive(new Error("The Operator controller closed."), process);
    },
  };
}

/**
 * Route standalone reads/dispatch through buzz-operator-agent while retaining
 * the legacy sidecar only for actions not yet promoted into the headless daemon.
 */
export function createDeckController(host) {
  const standalone = createSidecarController(host, "operator-agent", STANDALONE_ACTIONS);
  const legacy = createSidecarController(host, "deck-agent", SIDECAR_ACTIONS);
  let activeController = null;
  let activeReadCurrent = null;
  const idleWaiters = new Set();
  function notifyIdle() { for (const resolve of idleWaiters) resolve(); idleWaiters.clear(); }
  async function call(action, payload = {}, onLine = () => {}, readCurrent = null) {
    if (activeController) throw new Error("Another Operator action is already running.");
    const controller = STANDALONE_ACTIONS.has(action) ? standalone : legacy;
    activeController = controller;
    activeReadCurrent = readCurrent;
    try {
      const result = await controller.request(action, payload, onLine);
      // The standalone daemon returns the requested manual as Markdown text.
      if (action === "catalogDetail" && typeof result.data === "string") {
        return { ...result, data: { kind: payload.kind, name: payload.name, body: result.data } };
      }
      return result;
    }
    finally { activeController = null; activeReadCurrent = null; notifyIdle(); }
  }
  return {
    connect: (accountId, onLine) => call("connectAccount", { accountId }, onLine),
    accept: (issue) => call("acceptDispatch", { issue }),
    request: call,
    async read(action, payload = {}, isCurrent = () => true) {
      if (!["refreshTopic", "wizardFlow", "mrs.snapshot", "pipelines.snapshot", "ci.snapshot", "dispatch.status"].includes(action)) {
        throw new Error("That Operator action is not a view read.");
      }
      while (activeController && isCurrent()) {
        // The bridge accepts one request at a time. Retire only a superseded
        // read's bridge. Commands and their confirmation always run to completion.
        if (activeReadCurrent && !activeReadCurrent()) activeController.cancel();
        await new Promise((resolve) => idleWaiters.add(resolve));
      }
      if (!isCurrent()) return null;
      return call(action, payload, undefined, isCurrent);
    },
    start: standalone.start,
    snapshot: standalone.snapshot,
    subscribe: standalone.subscribe,
    cancel() { (activeController ?? standalone).cancel(); },
    close() { standalone.close(); legacy.close(); },
  };
}

/** Run a bounded one-shot el-deck command with arguments appended after the reviewed declaration. */
export async function runDeckProcess(host, args, { input = "", timeoutMs = 30_000, processId = "deck-cli", maxOutputLength = 1_048_576, signal } = {}) {
  if (!host.spawn) throw new Error("This Buzz build cannot start the reviewed el-deck CLI process.");
  let stdout = "";
  let stderr = "";
  let timer;
  let child;
  let stopped = false;
  let killed = false;
  const kill = () => {
    if (child && !killed) { killed = true; void Promise.resolve(child.kill()).catch(() => {}); }
  };
  let rejectStop;
  const interruption = new Promise((_, reject) => { rejectStop = reject; });
  const stop = (message) => {
    if (stopped) return;
    stopped = true;
    kill();
    rejectStop(new Error(message));
  };
  const onAbort = () => stop("The el-deck command was cancelled; inspect current state before retrying.");
  if (signal?.aborted) throw new Error("The el-deck command was cancelled.");
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    timer = setTimeout(() => stop("The el-deck command timed out; inspect current state before retrying."), timeoutMs);
    const execution = (async () => {
      child = await host.spawn(processId, {
        args,
        onStdout(chunk) {
          if (stopped) return;
          if (stdout.length + chunk.length > maxOutputLength) { stop("The el-deck command exceeded its output bound."); return; }
          stdout += chunk;
        },
        onStderr(chunk) { stderr = `${stderr}${chunk}`.slice(-65_536); },
      });
      if (stopped) { kill(); return; }
      try { await child.end(input); } catch (error) { kill(); throw error; }
      return child.exited;
    })();
    const code = await Promise.race([execution, interruption]);
    if (code !== 0) throw new Error(text(stderr.trim() || stdout.trim(), 4000) ?? `el-deck exited with status ${code ?? "unknown"}.`);
    return stdout;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

const OPERATION_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const ISSUE_ID = /^[A-Z][A-Z0-9]+-\d+$/;
const GITLAB_PROJECT = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+$/;
function usesDaemonTopic(definition) {
  return Boolean(definition.topic) && definition.topic !== "usage" && definition.topic !== "sync";
}

const LAST_DAEMON_READ_KEY = "enrichlayer.operator.last-daemon-read";
const UPDATE_PHASES = {
  current: "Up to date", pending: "Update queued", probing: "Checking release", applying: "Installing update",
  "verification-pending": "Verifying update", "remote-unverified": "Remote release unverified",
  failed: "Update blocked", "rolled-back": "Update rolled back", pinned: "Automatic updates paused",
};
const BLOCKED_UPDATES = new Set(["failed", "rolled-back", "remote-unverified"]);

async function readRuntimeStatus(host) {
  // Stock Buzz returns null for missing grants, missing commands, and its host deadline.
  // Only a successful status response can establish that the daemon is stopped.
  try {
    const status = JSON.parse(await host.runCommand("daemon-status"));
    if (typeof status?.running !== "boolean") return null;
    let service = "stopped";
    if (status.running) {
      if (status.live?.ready === true) service = "ready";
      else if (status.liveError?.name === "ConnectTimeoutError" || /handshake timed out/i.test(status.liveError?.message ?? "")) service = "handshake-timeout";
      else service = "unready";
    }
    const update = status.live?.selfUpdate;
    const revision = value => typeof value === "string" && /^[a-f0-9]{40}$/i.test(value) ? value.slice(0, 12) : null;
    return { service, phase: Object.hasOwn(UPDATE_PHASES, update?.phase) ? update.phase : null,
      installed: revision(update?.installedSha), target: revision(update?.targetSha) };
  } catch { return null; }
}

// Keep the existing key so both GitLab views use the saved project.
const GITLAB_PROJECT_STORAGE_KEY = "enrichlayer.operator.mr-project";

function validatedGitLabProject(value) {
  const project = value.trim();
  return project.length <= 300 && GITLAB_PROJECT.test(project) ? project : "";
}

export function workflowArgs(action, id, decision = "approve") {
  if (!OPERATION_ID.test(id ?? "")) throw new Error("Enter an exact workflow ID.");
  if (action === "run") return ["workflow", "run", id];
  if (action === "resume") {
    if (decision !== "approve" && decision !== "reject") throw new Error("Choose approve or reject.");
    return ["workflow", "resume", id, decision === "reject" ? "--reject" : "--approve"];
  }
  throw new Error("Unknown workflow action.");
}

export function workbenchArgs(action, options = {}) {
  if (action === "gc") return ["workbench", "gc"];
  if (action === "create") {
    const args = ["workbench", "create", "--ttl-hours", String(options.ttlHours ?? 24), "--max-bytes", String(options.maxBytes ?? 67_108_864), "--max-artifacts", String(options.maxArtifacts ?? 200)];
    if (options.issue) {
      if (!ISSUE_ID.test(options.issue)) throw new Error("Enter an exact Linear issue ID, such as DEV-123.");
      args.push("--issue", options.issue);
    }
    if (!Number.isInteger(options.ttlHours ?? 24) || (options.ttlHours ?? 24) < 1 || (options.ttlHours ?? 24) > 168 ||
      !Number.isInteger(options.maxBytes ?? 67_108_864) || (options.maxBytes ?? 67_108_864) < 1_048_576 || (options.maxBytes ?? 67_108_864) > 268_435_456 ||
      !Number.isInteger(options.maxArtifacts ?? 200) || (options.maxArtifacts ?? 200) < 1 || (options.maxArtifacts ?? 200) > 1000) {
      throw new Error("Workbench quotas exceed the reviewed bounds.");
    }
    return args;
  }
  if (!OPERATION_ID.test(options.session ?? "")) throw new Error("Enter an exact workbench session ID.");
  if (action === "inspect") return ["workbench", "inspect", options.session];
  if (action === "exec") {
    const command = text(options.command, 16_000)?.trim();
    if (!command) throw new Error("Enter a command for the constrained workbench.");
    return ["workbench", "exec", options.session, "--command", command];
  }
  if (action === "finalize") {
    if (!options.submission || typeof options.submission !== "object" || Array.isArray(options.submission)) {
      throw new Error("A structured workbench submission is required.");
    }
    const args = ["workbench", "finalize", options.session, "--submission-file", "/dev/stdin"];
    if (options.postLinear === true) args.push("--post-linear");
    return args;
  }
  throw new Error("Unknown workbench action.");
}

export async function changeDispatchBreaker(controller, action) {
  if (action !== "abort" && action !== "resume") throw new Error("Unknown dispatch breaker action.");
  await controller.request(`dispatch.${action}`);
  const result = await controller.request("dispatch.status");
  const status = list(result.data?.lines).join("\n");
  if (!status) throw new Error(`Dispatch ${action} ran, but its state could not be read back.`);
  const tripped = /circuit-breaker:\s*TRIPPED/i.test(status);
  const clear = /circuit-breaker:\s*clear/i.test(status);
  if ((action === "abort" && !tripped) || (action === "resume" && !clear)) {
    throw new Error(`Dispatch ${action} was not confirmed by the independent status readback.`);
  }
  return status;
}

const DECK_CSS = `
[data-factory-notice]{display:grid;gap:.45rem;min-width:0;max-width:70ch;color:var(--neutral-12);overflow-wrap:anywhere;line-height:1.5}
[data-factory-notice] :is(p,h3,ol,ul,dl,dd){margin:0}
[data-factory-notice] h3{font-size:1rem;line-height:1.35;font-weight:600}
[data-factory-notice] .factory-label,[data-factory-notice] time{font-size:.8125rem;color:var(--neutral-11)}
[data-factory-notice="audit"] .factory-label{font-weight:600;color:var(--warning-11,var(--neutral-11))}
[data-factory-notice] :is(summary,button,a){color:var(--accent-11,var(--neutral-12));text-underline-offset:.16em}
[data-factory-notice] summary{cursor:pointer;min-height:2.75rem;align-content:center;width:fit-content}
[data-factory-notice] :is(summary,button,a):focus-visible{outline:2px solid var(--border-focus);outline-offset:2px}
[data-factory-notice] button{font:inherit;text-align:start;cursor:pointer;min-height:2.75rem;text-decoration:underline}
[data-factory-notice] .factory-detail{margin:.25rem 0 .5rem;padding-inline-start:.8rem;border-inline-start:2px solid var(--border);white-space:pre-line}
[data-factory-notice] :is(ol,ul){padding-inline-start:1.3rem}
[data-factory-notice] li{padding-block:.25rem}
[data-factory-notice] .factory-group{margin-block:.4rem}
[data-factory-notice] .factory-group dt{font-weight:600}
[data-factory-notice] .factory-history time{display:block}
[data-factory-notice] .factory-identifiers{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.2rem .75rem}
[data-factory-notice] .factory-identifiers dt{color:var(--neutral-11)}
/* Buzz wraps a registered page in a centered reading column. Operator's tables
   need the full page slot. Limit this override to the Operator mount. */
:root:root div:has(> [data-el-deck]),
:root:root div:has(> div > [data-el-deck]) { max-inline-size:none; }
:root:root [data-el-deck] { container:operator / inline-size; min-width:0; width:100%; color:var(--neutral-12); font-size:.875rem; line-height:1.5; overflow-wrap:anywhere; }
:root:root [data-el-deck] * { box-sizing:border-box; }
:root:root [data-el-deck] h1 { margin:0; font-size:1.5rem; line-height:1.25; font-weight:650; letter-spacing:-.02em; }
:root:root [data-el-deck] h2 { margin:0 0 8px; font-size:1rem; line-height:1.4; font-weight:600; }
:root:root [data-el-deck] h3 { margin:0 0 6px; font-size:.875rem; font-weight:600; }
:root:root [data-el-deck] p { margin:6px 0; }
:root:root [data-el-deck] strong { font-weight:600; }
:root:root [data-el-deck] button { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:5px 10px; min-height:36px; border:1px solid var(--border); background:var(--neutral-2); color:var(--neutral-12); font:inherit; font-weight:500; line-height:1.35; box-shadow:none; cursor:pointer; overflow-wrap:normal; }
:root:root [data-el-deck] button:hover:not(:disabled) { background:var(--neutral-4); border-color:var(--neutral-8); }
:root:root [data-el-deck] button:active:not(:disabled) { background:var(--neutral-5); }
:root:root [data-el-deck] button:disabled { opacity:.55; cursor:default; }
:root:root [data-el-deck] :is(button,input,textarea,select,a,summary,[tabindex]):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
:root:root [data-el-deck] a { color:var(--accent-link); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] a:hover { color:var(--accent-link-hover); }
:root:root [data-el-deck] .el-deck-quiet { background:transparent; border-color:transparent; }
:root:root [data-el-deck] .el-deck-strong { font-weight:600; }
:root:root [data-el-deck] button.el-deck-strong { background:var(--accent-4); border-color:var(--accent-7); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-danger { color:var(--text-danger); border-color:var(--border-danger); }
:root:root [data-el-deck] .el-deck-positive { background:var(--accent-4); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-meta { color:var(--neutral-11); font-size:.8125rem; line-height:1.5; }
:root:root [data-el-deck] .el-deck-layout { display:grid; grid-template-columns:10.5rem minmax(0,1fr); gap:clamp(16px,3cqw,36px); min-width:0; align-items:start; }
:root:root [data-el-deck] .el-deck-nav-disclosure { margin:0; min-width:0; align-self:start; position:sticky; top:12px; max-height:calc(100dvh - 116px); overflow:auto; scrollbar-color:var(--neutral-7) transparent; padding:0 12px 4px 2px; border-inline-end:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-nav-disclosure > summary { display:none; }
/* The work item owns the main pane; specialists stay in its destination picker. */
:root:root [data-el-deck] .el-deck-layout[data-work-home] { grid-template-columns:minmax(0,1fr); }
:root:root [data-el-deck] [data-work-home] .el-deck-nav-disclosure { position:static; max-height:50dvh; padding:0; border:0; }
:root:root [data-el-deck] [data-work-home] .el-deck-nav-disclosure > summary { display:list-item; cursor:pointer; border:1px solid var(--border); padding:7px 9px; }
:root:root [data-el-deck] [data-work-home] .el-deck-nav { grid-template-columns:repeat(auto-fit,minmax(min(12rem,100%),1fr)); padding-block:12px; }
:root:root [data-el-deck] .el-work-home { display:grid; gap:1rem; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-work-home > :is(button,h2,p) { justify-self:start; margin:0; }
:root:root [data-el-deck] .el-work-queue li { display:block; }
:root:root [data-el-deck] .el-work-home .el-work-queue li > button {
  display:inline-flex; justify-content:flex-start; text-align:start; padding-inline:0; margin:0;
  color:var(--neutral-12); font-weight:600;
}
:root:root [data-el-deck] .el-work-home .el-work-queue li { padding:.375rem 0 .625rem; }
:root:root [data-el-deck] .el-work-home > section { margin:0; }
:root:root [data-el-deck] .el-deck-nav { display:grid; gap:14px; }
:root:root [data-el-deck] .el-deck-nav .el-deck-nav-label { font-family:var(--el-font-label); text-transform:uppercase; letter-spacing:.05em; line-height:1rem; margin:0 0 .5rem; padding:0 8px; font-size:.75rem; font-weight:400; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-nav button { width:100%; justify-content:flex-start; border-color:transparent; background:transparent; text-align:left; padding:4px 8px; }
:root:root [data-el-deck] .el-deck-work-threads .el-deck-section > h2 { display:none; }
:root:root [data-el-deck] .el-deck-nav button[aria-current=page] { background:var(--accent-4); color:var(--accent-12); border-color:var(--accent-7); font-weight:600; }
:root:root [data-el-deck] .el-deck-content { min-width:0; }
:root:root [data-el-deck] .el-deck-content[data-narrow-content] { max-inline-size:58rem; }
:root:root [data-el-deck] .el-deck-content > :is(p,.el-deck-notice) { max-inline-size:72ch; }
:root:root [data-el-deck] .el-deck-view-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:10px 16px; margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-content > .el-deck-view-head { padding:0; border:0; }
:root:root [data-el-deck] .el-deck-page-meta { display:flex; flex-wrap:wrap; align-items:baseline; gap:.25rem 1rem; }
:root:root [data-el-deck] .el-deck-page-meta .el-deck-source { margin:0; }
:root:root [data-el-deck] .el-deck-head-title { display:flex; flex-wrap:wrap; align-items:center; gap:6px 12px; }
:root:root [data-el-deck] .el-deck-head-title > h2 { margin:0; }
:root:root [data-el-deck] .el-deck-source { margin-top:5px; }
:root:root [data-el-deck] .el-deck-source summary { min-width:0; color:var(--neutral-11); font-size:.8125rem; font-weight:400; padding:2px 0; }
:root:root [data-el-deck] .el-deck-facts { margin:4px 0 0; display:grid; grid-template-columns:auto minmax(0,1fr); gap:2px 12px; }
:root:root [data-el-deck] .el-deck-facts dd { margin:0; color:var(--neutral-12); }
:root:root [data-el-deck] .el-deck-status { display:inline-flex; align-items:center; gap:5px; font-size:.75rem; font-weight:600; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-status::before { content:""; display:block; inline-size:5px; block-size:5px; border-radius:50%; flex:none; background:currentColor; }
:root:root [data-el-deck] [data-tone=positive] { color:var(--text-success,var(--accent-12)); }
:root:root [data-el-deck] [data-tone=warning] { color:var(--text-warning,var(--neutral-12)); }
:root:root [data-el-deck] [data-tone=danger] { color:var(--text-danger,var(--neutral-12)); }
:root:root [data-el-deck] .el-deck-notice { padding:12px 14px; margin:12px 0; border:1px solid var(--border); background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-notice[data-tone=danger] { border-color:var(--border-danger); }
:root:root [data-el-deck] .el-deck-notice-body { margin-top:4px; color:var(--neutral-12); }
:root:root [data-el-deck] .el-deck-notice-body > :first-child { margin-top:0; }
:root:root [data-el-deck] .el-deck-notice-body > :last-child { margin-bottom:0; }
:root:root [data-el-deck] .el-deck-notice > strong { display:block; }
:root:root [data-el-deck] :is(.el-deck-toolbar,.el-deck-row-actions) { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; margin:12px 0; }
:root:root [data-el-deck] :is(.el-deck-toolbar,.el-deck-row-actions,.el-deck-filter) > .el-deck-field { margin:0; }
:root:root [data-el-deck] .el-deck-toolbar > .el-deck-field { flex:0 1 24rem; }
:root:root [data-el-deck] :is(form.el-deck-toolbar,.el-deck-definitions) { align-items:flex-end; }
:root:root [data-el-deck] .el-deck-tabs { display:flex; flex-wrap:wrap; gap:4px; min-width:0; }
:root:root [data-el-deck] .el-deck-tabs button { background:transparent; }
:root:root [data-el-deck] .el-deck-tabs button[aria-pressed=true] { background:var(--accent-4); border-color:var(--accent-8); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-summary { display:flex; flex-wrap:wrap; gap:6px 22px; margin:0 0 16px; padding-bottom:12px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-metric { display:flex; gap:7px; align-items:baseline; }
:root:root [data-el-deck] .el-deck-metric > span { color:var(--neutral-11); font-size:.8125rem; }
:root:root [data-el-deck] .el-deck-metric strong { font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-accounts { display:block; }
:root:root [data-el-deck] .el-deck-account { min-width:0; padding:12px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-account-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:6px 12px; }
:root:root [data-el-deck] .el-deck-account-head > div { min-width:0; flex:1 1 12rem; }
:root:root [data-el-deck] .el-deck-state { font-size:.8125rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-account[data-state=available] .el-deck-state { color:var(--text-success); }
:root:root [data-el-deck] .el-deck-account:is([data-state=credits-exhausted],[data-state=auth-expired]) .el-deck-state { color:var(--text-danger); }
:root:root [data-el-deck] .el-deck-window { display:grid; grid-template-columns:minmax(7rem,1fr) minmax(4rem,1.5fr) minmax(7rem,1fr); align-items:center; gap:6px 12px; margin-top:8px; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] progress { width:100%; min-width:0; accent-color:var(--accent-9); }
:root:root [data-el-deck] progress[data-risk=high] { accent-color:var(--text-danger); }
:root:root [data-el-deck] .el-capacity { container:capacity / inline-size; min-inline-size:0; color:var(--neutral-12); }
:root:root [data-el-deck] .el-cap-overview { display:grid; grid-template-columns:minmax(14rem,.85fr) minmax(19rem,1.15fr); border:1px solid var(--border-standard,var(--neutral-5)); background:var(--neutral-2); }
:root:root [data-el-deck] .el-cap-overview > section { min-inline-size:0; padding:clamp(15px,2.2cqi,26px); }
:root:root [data-el-deck] .el-cap-upcoming { border-inline-start:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-capacity h2[data-el-section-title] { margin:0; }
:root:root [data-el-deck] .el-cap-counts { display:flex; flex-wrap:wrap; align-items:start; gap:8px clamp(12px,3cqi,40px); margin-block:12px 14px; }
:root:root [data-el-deck] .el-cap-counts button { display:grid; gap:4px; min-width:0; justify-items:start; padding:2px 0; text-align:start; border:0; background:transparent; }
:root:root [data-el-deck] .el-cap-counts button strong { font-size:clamp(2.1rem,4cqi,3.25rem); font-weight:500; line-height:1; letter-spacing:-.045em; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-counts button span { font-size:.8125rem; font-weight:500; color:var(--neutral-11); text-decoration:underline; text-decoration-color:var(--neutral-7); text-underline-offset:4px; }
:root:root [data-el-deck] .el-cap-counts button:is(:hover,[aria-pressed=true]) span { color:var(--neutral-12); text-decoration:underline; text-underline-offset:4px; }
:root:root [data-el-deck] .el-cap-counts [data-capacity=capacity] strong,
:root:root [data-el-deck] .el-cap-account[data-capacity=capacity] .el-cap-reading strong { color:var(--accent-11); }
:root:root [data-el-deck] .el-cap-counts [data-capacity=limit] strong,
:root:root [data-el-deck] .el-cap-account[data-capacity=limit] .el-cap-reading strong { color:var(--text-danger); }
:root:root [data-el-deck] .el-cap-distribution { display:flex; gap:3px; block-size:5px; max-inline-size:29rem; }
:root:root [data-el-deck] .el-cap-distribution span { background:var(--neutral-7); }
:root:root [data-el-deck] .el-cap-distribution [data-capacity=capacity] { background:var(--accent-9); }
:root:root [data-el-deck] .el-cap-distribution [data-capacity=limit] { background:var(--border-danger); }
:root:root [data-el-deck] .el-cap-upcoming ol { list-style:none; margin:8px 0 0; padding:0; }
:root:root [data-el-deck] .el-cap-upcoming li + li { border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-cap-upcoming button { inline-size:100%; display:grid; grid-template-columns:5.5em minmax(0,1fr) auto; gap:8px; align-items:baseline; border:0; background:transparent; text-align:start; padding:6px 0; line-height:1.4; }
:root:root [data-el-deck] .el-cap-upcoming button:hover .el-cap-event-name { color:var(--accent-11); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] .el-cap-event-time { font-variant-numeric:tabular-nums; font-weight:600; }
:root:root [data-el-deck] .el-cap-event-name { min-width:0; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-event-name small { font-size:.75rem; margin-inline-start:8px; color:var(--neutral-11); }
:root:root [data-el-deck] .el-cap-link-arrow { align-self:center; justify-self:end; color:var(--accent-11); }
:root:root [data-el-deck] .el-cap-inventory { margin-block-start:clamp(20px,2.5cqi,32px); }
:root:root [data-el-deck] .el-cap-list-head { display:flex; align-items:end; justify-content:space-between; gap:8px 20px; margin-block-end:12px; }
:root:root [data-el-deck] .el-cap-list-head > div { display:flex; align-items:baseline; gap:8px; }
:root:root [data-el-deck] .el-cap-list-head .el-deck-field { width:min(16rem,100%); margin:0; }
:root:root [data-el-deck] .el-cap-clear { border:0; background:transparent; padding:0 4px; color:var(--accent-link); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] .el-cap-total { font-size:.8125rem; font-variant-numeric:tabular-nums; color:var(--neutral-11); }
:root:root [data-el-deck] :is(.el-cap-columns,.el-cap-account summary) { display:grid; grid-template-columns:minmax(0,1.6fr) minmax(8rem,1fr) minmax(9rem,.9fr) 1rem; gap:6px 18px; align-items:center; }
:root:root [data-el-deck] .el-cap-columns { border-block-end:1px solid var(--border-standard,var(--neutral-5)); padding:8px 10px; color:var(--neutral-11); font-size:.75rem; }
:root:root [data-el-deck] .el-cap-account { margin:0; border-block-end:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-cap-account summary { padding:10px; color:var(--neutral-12); cursor:pointer; list-style:none; line-height:1.35; }
:root:root [data-el-deck] .el-cap-account summary:hover,
:root:root [data-el-deck] .el-cap-account[open] { background:var(--neutral-quiet-hover); }
:root:root [data-el-deck] .el-cap-account summary::-webkit-details-marker { display:none; }
:root:root [data-el-deck] :is(.el-cap-identity,.el-cap-reading,.el-cap-window) small { display:block; color:var(--neutral-11); font-size:.8125rem; font-weight:400; }
:root:root [data-el-deck] .el-cap-identity { overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-identity strong { font-weight:600; }
:root:root [data-el-deck] .el-cap-reading strong { font-size:1rem; font-weight:600; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-reset { color:var(--neutral-11); font-size:.8125rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-chevron { align-self:center; justify-self:end; color:var(--neutral-11); }
:root:root [data-el-deck] .el-cap-account[open] .el-cap-chevron { transform:rotate(90deg); }
:root:root [data-el-deck] .el-cap-detail { padding:6px 12px 14px; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-window { display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; margin-block-start:8px; }
:root:root [data-el-deck] .el-cap-measure { display:inline-flex; align-items:center; gap:6px; font-size:.8125rem; }
:root:root [data-el-deck] .el-cap-measure progress { width:4rem; height:6px; accent-color:var(--accent-9); }
:root:root [data-el-deck] .el-cap-scope { margin-block:12px 24px; color:var(--neutral-11); font-size:.8125rem; }
:root:root [data-el-deck] .el-cap-scope[open] > p { margin-block-start:8px; }
@container capacity (max-width:46rem) {
  :root:root [data-el-deck] .el-cap-overview { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-cap-upcoming { border-inline-start:0; border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
  :root:root [data-el-deck] .el-cap-distribution { max-inline-size:none; }
}
@container capacity (max-width:34rem) {
  :root:root [data-el-deck] .el-cap-overview > section { padding:12px 14px; }
  :root:root [data-el-deck] .el-cap-counts { margin-block:8px 10px; }
  :root:root [data-el-deck] .el-cap-list-head { flex-direction:column; align-items:stretch; }
  :root:root [data-el-deck] .el-cap-list-head .el-deck-field { width:100%; }
  :root:root [data-el-deck] .el-cap-inventory .el-cap-columns { display:none; }
  :root:root [data-el-deck] .el-cap-account:first-of-type { border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
  :root:root [data-el-deck] .el-cap-account summary { grid-template-columns:minmax(0,1fr) minmax(5.8rem,35%) .8rem; gap:3px 8px; }
  :root:root [data-el-deck] .el-cap-identity { grid-column:1; }
  :root:root [data-el-deck] .el-cap-reading { grid-column:2; }
  :root:root [data-el-deck] .el-cap-reset { grid-column:1 / 3; grid-row:2; }
  :root:root [data-el-deck] .el-cap-chevron { grid-column:3; grid-row:1 / 3; }
}
:root:root [data-el-deck] .el-capacity-calendar { display:grid; grid-template-columns:minmax(16rem,20rem) minmax(0,1fr); gap:22px; margin:12px 0; }
:root:root [data-el-deck] .el-capacity-days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:2px; }
:root:root [data-el-deck] .el-capacity-days button { padding:0; min-width:0; min-height:44px; flex-direction:column; gap:0; }
:root:root [data-el-deck] .el-capacity-days button[aria-pressed=true] { background:var(--accent-9); color:var(--accent-contrast); border-color:var(--accent-9); }
:root:root [data-el-deck] .el-capacity-days button[data-outside=true]:not([aria-pressed=true]) { color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-days small { line-height:1.2; font-size:.625rem; }
:root:root [data-el-deck] .el-capacity-days + h3 { margin:16px 0 6px; }
:root:root [data-el-deck] .el-deck-window progress[data-risk=high] + span { color:var(--text-danger); }
:root:root [data-el-deck] .el-deck-window progress[data-risk=high] + span > span { color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-weekdays { display:grid; grid-template-columns:repeat(7,1fr); text-align:center; color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-events { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-capacity-events li { padding:9px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-capacity-events li[data-selected=true] { background:var(--accent-3); padding:9px; }
:root:root [data-el-deck] .el-deck-table-wrap { max-width:100%; overflow:auto; scrollbar-color:var(--neutral-7) transparent; }
:root:root [data-el-deck] .el-deck-table { width:100%; border-collapse:collapse; font-size:.8125rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-table :is(th,td) { text-align:left; vertical-align:middle; padding:8px 10px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-table :is(th,td)[data-numeric] { text-align:right; white-space:nowrap; }
:root:root [data-el-deck] .el-deck-table thead th { color:var(--neutral-11); font-weight:600; background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-table tbody tr:hover { background:var(--neutral-3); }
:root:root [data-el-deck] .el-deck-table .el-deck-group-label { padding-block:12px 6px; color:var(--neutral-11); font-weight:600; }
:root:root [data-el-deck] .el-deck-table .el-deck-table-actions { display:flex; gap:4px 6px; margin:0; }
:root:root [data-el-deck] .el-deck-table .el-deck-decision-detail { padding:14px 16px; background:var(--accent-3); border-inline-start:3px solid var(--accent-7); }
:root:root [data-el-deck] .el-deck-update-label { display:none; }
:root:root [data-el-deck] .el-deck-decision-detail p { max-inline-size:72ch; }
:root:root [data-el-deck] .el-deck-decision-detail .el-deck-table-actions { flex-wrap:wrap; margin-top:10px; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-gates) .el-deck-table details { margin:2px 0 0; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-gates) .el-deck-table summary { padding:2px 0; color:var(--neutral-11); font-weight:400; }
:root:root [data-el-deck] .el-deck-dispatch th .el-deck-meta { font-weight:400; }
:root:root [data-el-deck] .el-deck-dispatch-history { max-inline-size:48rem; }
:root:root [data-el-deck] .el-deck-dispatch .el-deck-group-label .el-deck-meta { display:inline-block; margin-inline-start:12px; }
:root:root [data-el-deck] .el-deck-project-list .el-deck-ref { display:inline-block; margin-inline-start:8px; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-dispatch) .el-deck-status,
:root:root [data-el-deck] .el-deck-daily th:first-child { white-space:nowrap; }
:root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) details { margin:2px 0; }
:root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) summary { padding:3px 0; }
:root:root [data-el-deck] .el-deck-fleet summary { color:var(--neutral-11); font-weight:400; }
:root:root [data-el-deck] .el-deck-holds td { vertical-align:top; }
:root:root [data-el-deck] .el-deck-holds pre { max-inline-size:64ch; }
:root:root [data-el-deck] .el-deck-holds th[scope=row] { white-space:nowrap; }
:root:root [data-el-deck] .el-deck-input-states { max-inline-size:35rem; }
:root:root [data-el-deck] .el-deck-checks td:first-child { max-inline-size:50ch; }
:root:root [data-el-deck] .el-deck-graph th .el-deck-meta { font-weight:400; }
:root:root [data-el-deck] .el-deck-graph .el-deck-compact-list li { justify-content:flex-start; }
:root:root [data-el-deck] .el-deck-count { margin-inline-start:8px; color:var(--neutral-11); font-size:.8125rem; font-weight:400; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-table td { min-width:4.75rem; max-width:32rem; }
:root:root [data-el-deck] .el-deck-table td:has(button) { width:1%; }
:root:root [data-el-deck] .el-deck-table :is(button,a[data-issue],.el-deck-id) { white-space:nowrap; }
:root:root [data-el-deck] .el-deck-table button { min-inline-size:max-content; }
:root:root [data-el-deck] .el-deck-table [data-selected=true] { background:var(--accent-3); }
:root:root [data-el-deck] .el-deck-panel-sessions { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-deck-panel-sessions li { padding:10px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-session-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-block-start:6px; }
:root:root [data-el-deck] .el-deck-question-shortcut { flex-direction:column; align-items:flex-start; text-align:start; gap:2px; max-width:100%; overflow-wrap:anywhere; }
.el-workbench-index { max-width:60rem; margin-inline:auto; padding:clamp(16px,3vw,36px); overflow:auto; height:100%; box-sizing:border-box; }
[data-el-work-dock] { box-sizing:border-box; padding:var(--space-4,16px); }
:root:root [data-el-work-dock] > .el-dashboard-connection { margin-block:1.5rem .75rem; }
:root:root [data-el-work-dock] summary { cursor:pointer; width:fit-content; padding-block:.375rem; }
:root:root [data-el-work-dock] .el-deck-section > ul { display:grid; gap:.75rem; margin:0; padding:0; list-style:none; }
:root:root [data-el-work-dock] label { display:grid; gap:.375rem; }
:root:root [data-el-work-dock] input { width:100%; min-width:0; }
.el-workbench-binding { display:grid; gap:.75rem; justify-items:start; min-width:0; }
.el-workbench-binding p, :root:root:root .el-workbench-binding > [data-el-section-title] { margin:0; }
.el-workbench-binding :is(label,form) { display:grid; gap:.375rem; width:100%; max-width:34rem; }
.el-workbench-binding :is(input,select,ul) { box-sizing:border-box; width:100%; max-width:100%; min-width:0; }
.el-workbench-binding button { justify-self:start; max-width:100%; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-workbench-binding .el-work-queue button { white-space:normal; height:auto; text-align:start; overflow-wrap:anywhere; }
.el-deck-workbench-actions { display:flex; flex-wrap:wrap; gap:6px; }
:root:root [data-el-deck-workbench-panel] { box-sizing:border-box; padding:12px 16px; }
:root:root [data-el-deck] .el-deck-panel-sessions li > button { margin-top:6px; }
:root:root [data-el-deck] .el-deck-session-cell-label { display:none; }
:root:root [data-el-deck] .el-deck-content > section, :root:root [data-el-deck] .el-deck-section { margin:22px 0; }
:root:root [data-el-deck] .el-deck-field { display:grid; gap:4px; margin:8px 0; min-width:0; max-width:52rem; }
:root:root [data-el-deck] .el-deck-field > span { font-size:.8125rem; font-weight:500; }
:root:root [data-el-deck] :is(input,textarea,select) { min-width:0; width:min(100%,28rem); background:var(--neutral-1); color:var(--neutral-12); border:1px solid var(--border); padding:7px 10px; caret-color:var(--accent-9); font:inherit; }
:root:root [data-el-deck] :is(input,textarea)::placeholder { color:var(--neutral-11); opacity:1; }
:root:root [data-el-deck] textarea { display:block; width:100%; max-width:52rem; resize:vertical; }
:root:root [data-el-deck] input[type=checkbox] { width:auto; min-height:0; margin-right:6px; }
:root:root [data-el-deck] .el-deck-operation { margin:12px 0; padding:10px 12px; border:1px solid var(--border); background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-operation > .el-deck-row-actions { margin:8px 0 0; }
:root:root [data-el-deck] .el-deck-error { margin:12px 0; padding:12px; border:1px solid var(--border-danger); color:var(--text-danger); }
:root:root [data-el-deck] pre { overflow:auto; max-height:22rem; white-space:pre-wrap; overflow-wrap:anywhere; margin:4px 0; padding:10px; background:var(--neutral-1); border:1px solid var(--border); font-size:.8125rem; line-height:1.55; }
:root:root [data-el-deck] details { margin:10px 0; }
:root:root [data-el-deck] summary { cursor:pointer; font-weight:500; padding:5px 0; }
:root:root [data-el-deck] .el-deck-rich-text { max-width:72ch; }
:root:root [data-el-deck] .el-deck-rich-text :is(h2,h3,h4) { font-size:1rem; margin:16px 0 6px; }
:root:root [data-el-deck] .el-deck-rich-text :is(ul,ol) { padding-left:22px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text ol { list-style:decimal outside; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text ul { list-style:disc outside; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text li + li { margin-block-start:4px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text h3 { font-size:1.0625rem; margin-block-start:18px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text :is(h4,h5,h6) { font-size:.9375rem; font-weight:600; }
:root:root [data-el-deck] .el-deck-rich-text [tabindex="-1"] { scroll-margin-top:3.5rem; }
:root:root [data-el-deck] .el-deck-rich-text :not(pre) > code { background:var(--neutral-3); padding:1px 4px; }
:root:root [data-el-deck] ::selection { background:var(--accent-5); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-action-scope { border-top:1px solid var(--border); padding-top:10px; margin-top:12px; }
:root:root [data-el-deck] :is(.el-deck-compact-list,.el-deck-credential-list,.el-deck-catalog-list) { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-deck-compact-list li { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:4px 12px; padding:7px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-credential-list li { padding:6px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-credential-list .el-deck-row-actions { display:grid; grid-template-columns:minmax(10rem,18rem) 9rem max-content; margin:4px 0; }
:root:root [data-el-deck] .el-deck-tour h2 { font-size:1.25rem; }
:root:root [data-el-deck] .el-deck-tour .el-deck-step { margin-bottom:2px; }
:root:root [data-el-deck] .el-deck-tour-findings { list-style:none; margin:4px 0 12px; padding-inline-start:12px; border-inline-start:2px solid var(--border); }
:root:root [data-el-deck] .el-deck-tour-findings details { margin:0; }
:root:root [data-el-deck] .el-deck-tour-footer { display:flex; align-items:center; gap:6px; margin-top:18px; }
:root:root [data-el-deck] .el-deck-onboarding { max-inline-size:36rem; }
:root:root [data-el-deck] .el-deck-onboarding :is(input:not([type=checkbox]),textarea) { width:100%; }
:root:root [data-el-deck] .el-deck-root-label { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 12px; }
:root:root [data-el-deck] .el-deck-utility > p { max-inline-size:65ch; }
:root:root [data-el-deck] .el-deck-utility + .el-deck-utility { margin-block-start:30px; }
:root:root [data-el-deck] .el-deck-catalog { display:grid; grid-template-columns:minmax(12rem,1fr) minmax(0,2fr); gap:16px; }
:root:root [data-el-deck] .el-deck-catalog-results { max-height:min(42rem,70dvh); overflow:auto; padding:2px; scrollbar-color:var(--neutral-7) transparent; }
:root:root [data-el-deck] .el-deck-catalog-list li { padding:3px 8px 9px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-catalog-list li[data-selected=true] { background:var(--accent-3); box-shadow:inset 2px 0 var(--accent-8); }
:root:root [data-el-deck] .el-deck-catalog-list li p { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
:root:root [data-el-deck] .el-deck-catalog-list :is(button,p) { padding-inline:0; text-align:start; margin:0; }
:root:root [data-el-deck] .el-deck-catalog-detail > h2 { position:sticky; top:0; z-index:1; background:var(--neutral-2); font-size:1.25rem; }
[data-el-deck] .el-deck-catalog-detail { min-width:0; padding-inline-start:16px; border-inline-start:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-catalog-return { display:none; }
:root:root [data-el-deck] .el-checks-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 16px; margin:12px 0; }
:root:root [data-el-deck] .el-checks-filter { display:inline-flex; align-items:center; gap:6px; font-weight:500; cursor:pointer; }
:root:root [data-el-deck] .el-checks-filter input { width:auto; margin:0; accent-color:var(--accent-9); }
:root:root [data-el-deck] :is(.el-checks-list,.el-checks-jobs) { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-checks-list { border:1px solid var(--border); }
:root:root [data-el-deck] .el-checks-commit + .el-checks-commit { border-top:1px solid var(--border); }
:root:root [data-el-deck] .el-checks-toggle { display:grid; grid-template-columns:auto auto minmax(0,1fr); align-items:start; justify-content:start; gap:2px 10px; width:100%; min-height:44px; padding:9px 12px; border-color:transparent; background:transparent; text-align:left; font-weight:400; }
:root:root [data-el-deck] .el-checks-toggle > svg { margin-top:3px; }
:root:root [data-el-deck] .el-checks-chevron { inline-size:12px; block-size:12px; flex:none; color:var(--neutral-11); transition:transform .12s ease; }
:root:root [data-el-deck] .el-checks-toggle[aria-expanded=true] .el-checks-chevron { transform:rotate(90deg); }
:root:root [data-el-deck] .el-checks-icon { inline-size:16px; block-size:16px; flex:none; color:var(--neutral-11); }
:root:root [data-el-deck] .el-checks-icon[data-check=success] { color:var(--text-success,var(--accent-12)); }
:root:root [data-el-deck] .el-checks-icon[data-check=failed] { color:var(--text-danger,var(--neutral-12)); }
:root:root [data-el-deck] .el-checks-icon[data-check=running] { color:var(--text-warning,var(--neutral-12)); }
:root:root [data-el-deck] .el-checks-title { display:block; font-weight:600; }
:root:root [data-el-deck] .el-checks-facts { display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; }
:root:root [data-el-deck] .el-checks-body { padding:2px 12px 14px 50px; }
:root:root [data-el-deck] .el-checks-stage { margin:10px 0 0; }
:root:root [data-el-deck] .el-checks-stage :is(h3,h4) { margin:0 0 2px; font-size:.75rem; font-weight:600; color:var(--neutral-11); }
:root:root [data-el-deck] .el-checks-job { display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; padding:3px 0; }
:root:root [data-el-deck] .el-checks-name { min-width:0; }
:root:root [data-el-deck] .el-checks-reason { color:var(--text-danger,var(--neutral-12)); font-size:.8125rem; }
:root:root [data-el-deck] .el-checks-downstream { margin:6px 0 8px 7px; padding-inline-start:14px; border-inline-start:2px solid var(--border); }
:root:root [data-el-deck] .el-checks-error { color:var(--text-warning,var(--neutral-12)); font-size:.8125rem; }
@media (prefers-reduced-motion:reduce) { :root:root [data-el-deck] .el-checks-chevron { transition:none; } }
@container operator (max-width:720px) {
  :root:root [data-el-deck] .el-deck-layout { grid-template-columns:1fr; gap:14px; }
  :root:root [data-el-deck] .el-deck-nav-disclosure { position:static; max-height:50dvh; margin:0; padding:0 2px 2px; border:0; }
  :root:root [data-el-deck] .el-deck-nav-disclosure > summary { display:list-item; border:1px solid var(--border); padding:7px 9px; }
  :root:root [data-el-deck] .el-deck-nav { grid-template-columns:repeat(2,minmax(0,1fr)); padding-top:10px; }
  :root:root [data-el-deck] :is(.el-capacity-calendar,.el-deck-catalog) { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-deck-catalog-detail { padding-inline-start:0; border-inline-start:0; border-top:1px solid var(--border); padding-top:12px; }
  :root:root [data-el-deck] button.el-deck-catalog-return { display:inline-flex; margin-top:8px; }
}
@container operator (max-width:420px) {
  :root:root [data-el-deck] .el-checks-body { padding-inline-start:12px; }
  :root:root [data-el-deck] .el-deck-nav { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-deck-window { grid-template-columns:1fr; }
}
@container operator (max-width:560px) {
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) :is(table,tbody) { display:block; }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) tbody tr { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; gap:4px 12px; padding:10px 6px; border-bottom:1px solid var(--border); }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) .el-deck-table :is(th,td) { width:auto; min-width:0; max-width:none; padding:0; border:0; }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) :is([colspan],td:last-child) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-fleet td:first-child { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-fleet td:nth-child(2)::before { content:"Folder · "; color:var(--neutral-11); }
  :root:root [data-el-deck] .el-deck-fleet td:nth-child(3)::before { content:"Last active · "; color:var(--neutral-11); }
  :root:root [data-el-deck] :is(.el-deck-graph,.el-deck-holds) td:nth-child(3) { grid-column:2; grid-row:1; }
  :root:root [data-el-deck] :is(.el-deck-graph,.el-deck-holds) td:nth-child(2) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-graph td:has([aria-label="No loaded relationships"]) { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-checks td:last-child { display:flex; flex-wrap:wrap; gap:4px 16px; }
  :root:root [data-el-deck] .el-deck-checks td:last-child details[open] { flex-basis:100%; }
  :root:root [data-el-deck] .el-deck-credential-list .el-deck-row-actions { display:flex; }
  :root:root [data-el-deck] .el-deck-gates thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-gates :is(table,tbody) { display:block; }
  :root:root [data-el-deck] .el-deck-gates tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 12px; padding:12px 8px; border-bottom:1px solid var(--border); }
  :root:root [data-el-deck] .el-deck-gates .el-deck-table td { width:auto; min-width:0; max-width:none; border:0; padding:0; }
  :root:root [data-el-deck] .el-deck-gates td:first-child { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-gates td:last-child:not([colspan]) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-gates tr:has(.el-deck-decision-detail) { display:block; padding:0; }
  :root:root [data-el-deck] .el-deck-gates .el-deck-table td.el-deck-decision-detail { display:block; padding:12px; border-inline-start:3px solid var(--accent-7); }
  :root:root [data-el-deck] .el-deck-gates .el-deck-update-label { display:inline; color:var(--neutral-11); }
  :root:root [data-el-deck] .el-deck-session-list thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-session-list :is(table,tbody) { display:block; }
  :root:root [data-el-deck] .el-deck-session-list tbody tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 12px; padding:10px 6px; border-block:1px solid var(--border); }
  :root:root [data-el-deck] .el-deck-session-list tr + tr { border-top:0; }
  :root:root [data-el-deck] .el-deck-session-list td { grid-column:1; width:auto; min-width:0; padding:0; border:0; text-align:start; white-space:normal; }
  :root:root [data-el-deck] .el-deck-session-list td[data-numeric] { text-align:start; white-space:normal; }
  :root:root [data-el-deck] .el-deck-session-list td:last-child { grid-column:2; grid-row:1 / 3; align-self:start; }
  :root:root [data-el-deck] .el-deck-session-cell-label { display:inline; color:var(--neutral-11); }
}
/* @el/ui Cards, Inputs and Charts in a stock Buzz content pane. */
:root:root [data-el-deck] .el-operator-chart { min-width:0; margin:0 0 1rem; padding:.875rem 1rem; border:1px solid var(--border-standard,var(--border)); background:var(--neutral-2); }
:root:root [data-el-deck] .el-operator-chart figcaption { margin:0 0 .65rem; }
:root:root [data-el-deck] .el-chart-plot { min-width:0; }
:root:root [data-el-deck] .el-chart-plot svg { display:block; max-width:100%; }
:root:root [data-el-deck] .el-chart-compact { margin:0; padding:0; max-width:32rem; }
:root:root [data-el-deck] .el-chart-key { padding:0; margin:.5rem 0 0; display:flex; align-items:center; flex-wrap:wrap; gap:.35rem 1.25rem; list-style:none; }
:root:root [data-el-deck] .el-chart-key li { display:inline-flex; align-items:center; gap:.375rem; font-size:.8125rem; line-height:1.25rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-chart-key strong { color:var(--neutral-12); font-variant-numeric:tabular-nums; font-weight:550; }
:root:root [data-el-deck] .el-chart-key i { inline-size:.5rem; block-size:.5rem; flex:none; }
:root:root [data-el-deck] .el-chart-pair { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr)); gap:1rem; }
:root:root [data-el-deck] .el-chart-pair:empty { display:none; }
:root:root [data-el-deck] .el-chart-reading, :root:root [data-el-deck] .el-chart-range { display:flex; align-items:baseline; justify-content:space-between; gap:.5rem; color:var(--neutral-11); font-size:.75rem; }
:root:root [data-el-deck] .el-chart-reading strong { font:400 1.5rem/2rem var(--el-font-ui); color:var(--neutral-12); font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-chart-reading { margin-bottom:.5rem; }
:root:root [data-el-deck] .el-chart-range { border-block-start:1px solid var(--border); padding-block-start:.3rem; }
:root:root [data-el-deck] .el-chart-progress { display:flex; gap:.75rem; align-items:center; }
:root:root [data-el-deck] .el-chart-progress > span:empty { display:none; }
:root:root [data-el-deck] .el-chart-progress > div { flex:1; height:.375rem; overflow:hidden; background:var(--neutral-5); }
:root:root [data-el-deck] .el-chart-progress > div > div { height:100%; background:var(--accent-9); }
:root:root [data-el-deck] .el-cap-reading { display:grid; grid-template-columns:max-content minmax(2rem,5rem); align-items:center; justify-content:start; column-gap:.6rem; }
:root:root [data-el-deck] .el-cap-reading small { grid-column:1 / -1; }
:root:root [data-el-deck] .el-cap-row-bar { width:100%; }
:root:root [data-el-deck] .el-chart-step { max-width:30rem; gap:1rem; font-size:.8125rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-operator-stats { margin:0 0 1.5rem; padding:.75rem 0; border-block:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-stats > div { display:flex; flex-wrap:wrap; gap:.75rem 1.5rem; }
:root:root [data-el-deck] .el-operator-stats > div > div { display:flex; align-items:baseline; gap:.5rem; }
:root:root [data-el-deck] .el-operator-stats > div > div > :first-child { font-size:1rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-operator-stats > div > div > :last-child { font:400 .75rem/1rem var(--el-font-label); text-transform:uppercase; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-toolbar { align-items:flex-end; margin-block:.75rem 1rem; }
:root:root [data-el-deck] .el-deck-toolbar > .el-deck-meta { margin:0; padding-block:.4rem; }
:root:root [data-el-deck] .el-deck-section { margin-block:1.5rem; }
:root:root [data-el-deck] .el-operator-utilities { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr)); align-items:start; gap:1rem; }
:root:root [data-el-deck] .el-operator-utilities .el-deck-utility { margin:0; padding:1rem; border:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-utilities .el-deck-utility > p { line-height:1.5; }
:root:root [data-el-deck] .el-operator-notification, :root:root [data-el-deck] .el-operator-revision { border-inline-start:2px solid var(--accent-8); padding-inline-start:1rem; }
:root:root [data-el-deck] .el-operator-notification article { padding:.5rem 0 .875rem; }
:root:root [data-el-deck] .el-operator-notification p { max-width:65ch; }
:root:root [data-el-deck] .el-operator-revision .el-deck-metric { flex-direction:column; align-items:flex-start; gap:.2rem; }
:root:root [data-el-deck] .el-operator-revision .el-deck-metric code { font-size:1.375rem; line-height:1.75rem; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-operator-revision details code { overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-operator-review-head { padding:.875rem 1rem; background:var(--neutral-2); border-inline-start:2px solid var(--accent-8); }
:root:root [data-el-deck] .el-operator-upload { align-items:center; }
:root:root [data-el-deck] .el-operator-upload progress { max-width:20rem; height:.5rem; }
:root:root [data-el-deck] [data-operator-view="catalog"] .el-deck-catalog-results { padding-inline-end:.75rem; border-inline-end:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-threads li { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:baseline; gap:.25rem 1rem; }
:root:root [data-el-deck] .el-operator-threads .el-deck-meta { grid-column:1; }
:root:root [data-el-deck] .el-operator-threads .el-deck-session-actions { grid-column:2; grid-row:1 / 3; align-self:center; }
:root:root [data-el-deck] [data-operator-view="setup-wizard"] .el-deck-tour { padding:1rem; border:1px solid var(--border); }
@container (max-width:40rem) {
  :root:root [data-el-deck] .el-operator-threads li { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-operator-threads .el-deck-session-actions { grid-column:1; grid-row:auto; }
  :root:root [data-el-deck] .el-operator-chart { padding:.75rem; }
  :root:root [data-el-deck] .el-cap-reading { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-cap-row-bar { width:3.5rem; grid-row:3; }
  :root:root [data-el-deck] [data-operator-view="catalog"] .el-deck-catalog-results { border-inline-end:0; }
}


:root:root [data-el-deck] .el-cell-caption { display:none; }
:root:root [data-el-deck] .el-cell-caption::before { content:attr(data-label); }
@container operator (max-width:560px) {
  :root:root [data-el-deck] [data-record-rows] thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] [data-record-rows] :is(table,tbody) { display:block; }
  :root:root [data-el-deck] [data-record-rows] tbody tr { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:start; gap:.35rem .875rem; padding:.65rem .4rem; border-block-end:1px solid var(--border); }
  :root:root [data-el-deck] [data-record-rows] tbody tr:has(.el-deck-group-label) { background:var(--neutral-3); }
  :root:root [data-el-deck] [data-record-rows] .el-deck-table tbody :is(th,td) { width:auto; min-width:0; max-width:100%; padding:0; border:0; white-space:normal; text-align:start; }
  :root:root [data-el-deck] [data-record-rows] tbody :is(:first-child,[colspan],td:has(button)) { grid-column:1 / -1; }
  :root:root [data-el-deck] [data-record-rows] .el-cell-caption { display:block; color:var(--neutral-11); font-size:.75rem; line-height:1rem; margin-bottom:.125rem; }
}

:root:root [data-el-deck] .el-agent-family-body { display:grid; grid-template-columns:minmax(10rem,.8fr) minmax(14rem,1.2fr); gap:1rem; align-items:start; }
:root:root [data-el-deck] .el-agent-family-body .el-deck-field { margin:0; }
:root:root [data-el-deck] .el-agent-family-body p { margin:0 0 .25rem; }
:root:root [data-el-deck] .el-agent-family-body ul { list-style:none; padding:0 0 0 .5rem; margin:0; border-inline-start:1px solid var(--accent-7); }
:root:root [data-el-deck] .el-agent-family-body li { display:flex; flex-wrap:wrap; align-items:center; gap:.25rem .5rem; }
:root:root [data-el-deck] .el-agent-family-body li button { text-align:start; }
@container operator (max-width:40rem) {
  :root:root [data-el-deck] .el-agent-family-body { grid-template-columns:minmax(0,1fr); }
}

`;

// BEGIN GENERATED OPERATOR CHARTS
/* @nivo/annotations, @nivo/axes, @nivo/bar, @nivo/canvas, @nivo/colors, @nivo/core, @nivo/legends, @nivo/scales, @nivo/text, @nivo/theming, @nivo/tooltip
Copyright (c) Raphaël Benitte

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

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
/* @react-spring/animated, @react-spring/core, @react-spring/rafz, @react-spring/shared, @react-spring/web
MIT License

Copyright (c) 2018-present Paul Henschel, react-spring, all contributors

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
/* d3-array, d3-color, d3-interpolate, d3-scale, d3-shape
Copyright 2010-2026 Mike Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
*/
/* d3-format
Copyright 2010-2015 Mike Bostock
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
/* d3-scale-chromatic
Copyright 2010-2026 Mike Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.

Apache-Style Software License for ColorBrewer software and ColorBrewer Color Schemes

Copyright 2002 Cynthia Brewer, Mark Harrower, and The Pennsylvania State University

Licensed under the Apache License, Version 2.0 (the "License"); you may not use
this file except in compliance with the License. You may obtain a copy of the
License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed
under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
CONDITIONS OF ANY KIND, either express or implied. See the License for the
specific language governing permissions and limitations under the License.
*/
/* d3-time
Copyright 2010-2016 Mike Bostock
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
/* d3-time-format
Copyright 2010-2017 Mike Bostock
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
/* lodash
Copyright OpenJS Foundation and other contributors <https://openjsf.org/>

Based on Underscore.js, copyright Jeremy Ashkenas,
DocumentCloud and Investigative Reporters & Editors <http://underscorejs.org/>

This software consists of voluntary contributions made by many
individuals. For exact contribution history, see the revision history
available at https://github.com/lodash/lodash

The following license applies to all parts of this software except as
documented below:

====

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

====

Copyright and related rights for sample code are waived via CC0. Sample
code is defined as all source code displayed within the prose of the
documentation.

CC0: http://creativecommons.org/publicdomain/zero/1.0/

====

Files located in the node_modules and vendor directories are externally
maintained libraries used by this software which have their own
licenses; we recommend you read them, as their terms may differ from the
terms above.
*/
/* react, react-dom
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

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
/* react-virtualized-auto-sizer
MIT License

Copyright (c) 2023 Brian Vaughn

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
/* use-debounce
MIT License

Copyright (c) 2018 Nikita Mostovoy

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
function createOperatorCharts(hostReact) {
var chartComponents=(()=>{var M8=Object.create;var lo=Object.defineProperty;var C8=Object.getOwnPropertyDescriptor;var A8=Object.getOwnPropertyNames;var P8=Object.getPrototypeOf,O8=Object.prototype.hasOwnProperty;var y=(e,t)=>()=>{try{return t||e((t={exports:{}}).exports,t),t.exports}catch(n){throw t=0,n}},q8=(e,t)=>{for(var n in t)lo(e,n,{get:t[n],enumerable:!0})},wd=(e,t,n,r)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of A8(t))!O8.call(e,i)&&i!==n&&lo(e,i,{get:()=>t[i],enumerable:!(r=C8(t,i))||r.enumerable});return e};var W=(e,t,n)=>(n=e!=null?M8(P8(e)):{},wd(t||!e||!e.__esModule?lo(n,"default",{value:e,enumerable:!0}):n,e)),R8=e=>wd(lo({},"__esModule",{value:!0}),e);var Be=y((fD,Sd)=>{Sd.exports=hostReact});var Fh=y(it=>{"use strict";/**
 * @license React
 * react-dom.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var q5=Be();function Dh(e){var t="https://react.dev/errors/"+e;if(1<arguments.length){t+="?args[]="+encodeURIComponent(arguments[1]);for(var n=2;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n])}return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function Rn(){}var ct={d:{f:Rn,r:function(){throw Error(Dh(522))},D:Rn,C:Rn,L:Rn,m:Rn,X:Rn,S:Rn,M:Rn},p:0,findDOMNode:null},R5=Symbol.for("react.portal"),E5=Symbol.for("react.recoverable"),Ih=Symbol.for("react.optimistic_key");function L5(e,t,n){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:R5,key:r==null?null:r===Ih?Ih:""+r,children:e,containerInfo:t,implementation:n}}var ha=q5.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;function Ao(e,t){if(e==="font")return"";if(typeof t=="string")return t==="use-credentials"?t:""}it.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=ct;it.browser=function(e){return{$$typeof:E5,_reason:e}};it.createPortal=function(e,t){var n=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!t||t.nodeType!==1&&t.nodeType!==9&&t.nodeType!==11)throw Error(Dh(299));return L5(e,t,null,n)};it.flushSync=function(e){var t=ha.T,n=ct.p;try{if(ha.T=null,ct.p=2,e)return e()}finally{ha.T=t,ct.p=n,ct.d.f()}};it.preconnect=function(e,t){typeof e=="string"&&(t?(t=t.crossOrigin,t=typeof t=="string"?t==="use-credentials"?t:"":void 0):t=null,ct.d.C(e,t))};it.prefetchDNS=function(e){typeof e=="string"&&ct.d.D(e)};it.preinit=function(e,t){if(typeof e=="string"&&t&&typeof t.as=="string"){var n=t.as,r=Ao(n,t.crossOrigin),i=typeof t.integrity=="string"?t.integrity:void 0,a=typeof t.fetchPriority=="string"?t.fetchPriority:void 0;n==="style"?ct.d.S(e,typeof t.precedence=="string"?t.precedence:void 0,{crossOrigin:r,integrity:i,fetchPriority:a}):n==="script"&&ct.d.X(e,{crossOrigin:r,integrity:i,fetchPriority:a,nonce:typeof t.nonce=="string"?t.nonce:void 0})}};it.preinitModule=function(e,t){if(typeof e=="string")if(typeof t=="object"&&t!==null){if(t.as==null||t.as==="script"){var n=Ao(t.as,t.crossOrigin);ct.d.M(e,{crossOrigin:n,integrity:typeof t.integrity=="string"?t.integrity:void 0,nonce:typeof t.nonce=="string"?t.nonce:void 0,fetchPriority:typeof t.fetchPriority=="string"?t.fetchPriority:void 0})}}else t==null&&ct.d.M(e)};it.preload=function(e,t){if(typeof e=="string"&&typeof t=="object"&&t!==null&&typeof t.as=="string"){var n=t.as,r=Ao(n,t.crossOrigin);ct.d.L(e,n,{crossOrigin:r,integrity:typeof t.integrity=="string"?t.integrity:void 0,nonce:typeof t.nonce=="string"?t.nonce:void 0,type:typeof t.type=="string"?t.type:void 0,fetchPriority:typeof t.fetchPriority=="string"?t.fetchPriority:void 0,referrerPolicy:typeof t.referrerPolicy=="string"?t.referrerPolicy:void 0,imageSrcSet:typeof t.imageSrcSet=="string"?t.imageSrcSet:void 0,imageSizes:typeof t.imageSizes=="string"?t.imageSizes:void 0,media:typeof t.media=="string"?t.media:void 0})}};it.preloadModule=function(e,t){if(typeof e=="string")if(t){var n=Ao(t.as,t.crossOrigin);ct.d.m(e,{as:typeof t.as=="string"&&t.as!=="script"?t.as:void 0,crossOrigin:n,integrity:typeof t.integrity=="string"?t.integrity:void 0,nonce:typeof t.nonce=="string"?t.nonce:void 0,fetchPriority:typeof t.fetchPriority=="string"?t.fetchPriority:void 0})}else ct.d.m(e)};it.requestFormReset=function(e){ct.d.r(e)};it.unstable_batchedUpdates=function(e,t){return e(t)};it.useFormState=function(e,t,n){return ha.H.useFormState(e,t,n)};it.useFormStatus=function(){return ha.H.useHostTransitionStatus()};it.version="19.3.1"});var zh=y((YD,Bh)=>{"use strict";function Nh(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Nh)}catch(e){console.error(e)}}Nh(),Bh.exports=Fh()});var Hh=y((QD,jh)=>{function G5(){this.__data__=[],this.size=0}jh.exports=G5});var zr=y((KD,Gh)=>{function V5(e,t){return e===t||e!==e&&t!==t}Gh.exports=V5});var pa=y((ZD,Vh)=>{var $5=zr();function X5(e,t){for(var n=e.length;n--;)if($5(e[n][0],t))return n;return-1}Vh.exports=X5});var Xh=y((JD,$h)=>{var Q5=pa(),K5=Array.prototype,Z5=K5.splice;function J5(e){var t=this.__data__,n=Q5(t,e);if(n<0)return!1;var r=t.length-1;return n==r?t.pop():Z5.call(t,n,1),--this.size,!0}$h.exports=J5});var Kh=y((eF,Qh)=>{var e3=pa();function t3(e){var t=this.__data__,n=e3(t,e);return n<0?void 0:t[n][1]}Qh.exports=t3});var Jh=y((tF,Zh)=>{var n3=pa();function r3(e){return n3(this.__data__,e)>-1}Zh.exports=r3});var t0=y((nF,e0)=>{var i3=pa();function a3(e,t){var n=this.__data__,r=i3(n,e);return r<0?(++this.size,n.push([e,t])):n[r][1]=t,this}e0.exports=a3});var ga=y((rF,n0)=>{var o3=Hh(),s3=Xh(),u3=Kh(),l3=Jh(),c3=t0();function Wr(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}Wr.prototype.clear=o3;Wr.prototype.delete=s3;Wr.prototype.get=u3;Wr.prototype.has=l3;Wr.prototype.set=c3;n0.exports=Wr});var i0=y((iF,r0)=>{var f3=ga();function d3(){this.__data__=new f3,this.size=0}r0.exports=d3});var o0=y((aF,a0)=>{function h3(e){var t=this.__data__,n=t.delete(e);return this.size=t.size,n}a0.exports=h3});var u0=y((oF,s0)=>{function m3(e){return this.__data__.get(e)}s0.exports=m3});var c0=y((sF,l0)=>{function p3(e){return this.__data__.has(e)}l0.exports=p3});var rl=y((uF,f0)=>{var g3=typeof global=="object"&&global&&global.Object===Object&&global;f0.exports=g3});var zt=y((lF,d0)=>{var b3=rl(),y3=typeof self=="object"&&self&&self.Object===Object&&self,v3=b3||y3||Function("return this")();d0.exports=v3});var nr=y((cF,h0)=>{var x3=zt(),_3=x3.Symbol;h0.exports=_3});var b0=y((fF,g0)=>{var m0=nr(),p0=Object.prototype,w3=p0.hasOwnProperty,S3=p0.toString,ba=m0?m0.toStringTag:void 0;function T3(e){var t=w3.call(e,ba),n=e[ba];try{e[ba]=void 0;var r=!0}catch{}var i=S3.call(e);return r&&(t?e[ba]=n:delete e[ba]),i}g0.exports=T3});var v0=y((dF,y0)=>{var k3=Object.prototype,M3=k3.toString;function C3(e){return M3.call(e)}y0.exports=C3});var $t=y((hF,w0)=>{var x0=nr(),A3=b0(),P3=v0(),O3="[object Null]",q3="[object Undefined]",_0=x0?x0.toStringTag:void 0;function R3(e){return e==null?e===void 0?q3:O3:_0&&_0 in Object(e)?A3(e):P3(e)}w0.exports=R3});var Wt=y((mF,S0)=>{function E3(e){var t=typeof e;return e!=null&&(t=="object"||t=="function")}S0.exports=E3});var ya=y((pF,T0)=>{var L3=$t(),I3=Wt(),D3="[object AsyncFunction]",F3="[object Function]",N3="[object GeneratorFunction]",B3="[object Proxy]";function z3(e){if(!I3(e))return!1;var t=L3(e);return t==F3||t==N3||t==D3||t==B3}T0.exports=z3});var M0=y((gF,k0)=>{var W3=zt(),Y3=W3["__core-js_shared__"];k0.exports=Y3});var P0=y((bF,A0)=>{var il=M0(),C0=(function(){var e=/[^.]+$/.exec(il&&il.keys&&il.keys.IE_PROTO||"");return e?"Symbol(src)_1."+e:""})();function U3(e){return!!C0&&C0 in e}A0.exports=U3});var al=y((yF,O0)=>{var j3=Function.prototype,H3=j3.toString;function G3(e){if(e!=null){try{return H3.call(e)}catch{}try{return e+""}catch{}}return""}O0.exports=G3});var R0=y((vF,q0)=>{var V3=ya(),$3=P0(),X3=Wt(),Q3=al(),K3=/[\\^$.*+?()[\]{}|]/g,Z3=/^\[object .+?Constructor\]$/,J3=Function.prototype,e6=Object.prototype,t6=J3.toString,n6=e6.hasOwnProperty,r6=RegExp("^"+t6.call(n6).replace(K3,"\\$&").replace(/hasOwnProperty|(function).*?(?=\\\()| for .+?(?=\\\])/g,"$1.*?")+"$");function i6(e){if(!X3(e)||$3(e))return!1;var t=V3(e)?r6:Z3;return t.test(Q3(e))}q0.exports=i6});var L0=y((xF,E0)=>{function a6(e,t){return e?.[t]}E0.exports=a6});var En=y((_F,I0)=>{var o6=R0(),s6=L0();function u6(e,t){var n=s6(e,t);return o6(n)?n:void 0}I0.exports=u6});var Oo=y((wF,D0)=>{var l6=En(),c6=zt(),f6=l6(c6,"Map");D0.exports=f6});var va=y((SF,F0)=>{var d6=En(),h6=d6(Object,"create");F0.exports=h6});var z0=y((TF,B0)=>{var N0=va();function m6(){this.__data__=N0?N0(null):{},this.size=0}B0.exports=m6});var Y0=y((kF,W0)=>{function p6(e){var t=this.has(e)&&delete this.__data__[e];return this.size-=t?1:0,t}W0.exports=p6});var j0=y((MF,U0)=>{var g6=va(),b6="__lodash_hash_undefined__",y6=Object.prototype,v6=y6.hasOwnProperty;function x6(e){var t=this.__data__;if(g6){var n=t[e];return n===b6?void 0:n}return v6.call(t,e)?t[e]:void 0}U0.exports=x6});var G0=y((CF,H0)=>{var _6=va(),w6=Object.prototype,S6=w6.hasOwnProperty;function T6(e){var t=this.__data__;return _6?t[e]!==void 0:S6.call(t,e)}H0.exports=T6});var $0=y((AF,V0)=>{var k6=va(),M6="__lodash_hash_undefined__";function C6(e,t){var n=this.__data__;return this.size+=this.has(e)?0:1,n[e]=k6&&t===void 0?M6:t,this}V0.exports=C6});var Q0=y((PF,X0)=>{var A6=z0(),P6=Y0(),O6=j0(),q6=G0(),R6=$0();function Yr(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}Yr.prototype.clear=A6;Yr.prototype.delete=P6;Yr.prototype.get=O6;Yr.prototype.has=q6;Yr.prototype.set=R6;X0.exports=Yr});var J0=y((OF,Z0)=>{var K0=Q0(),E6=ga(),L6=Oo();function I6(){this.size=0,this.__data__={hash:new K0,map:new(L6||E6),string:new K0}}Z0.exports=I6});var tm=y((qF,em)=>{function D6(e){var t=typeof e;return t=="string"||t=="number"||t=="symbol"||t=="boolean"?e!=="__proto__":e===null}em.exports=D6});var xa=y((RF,nm)=>{var F6=tm();function N6(e,t){var n=e.__data__;return F6(t)?n[typeof t=="string"?"string":"hash"]:n.map}nm.exports=N6});var im=y((EF,rm)=>{var B6=xa();function z6(e){var t=B6(this,e).delete(e);return this.size-=t?1:0,t}rm.exports=z6});var om=y((LF,am)=>{var W6=xa();function Y6(e){return W6(this,e).get(e)}am.exports=Y6});var um=y((IF,sm)=>{var U6=xa();function j6(e){return U6(this,e).has(e)}sm.exports=j6});var cm=y((DF,lm)=>{var H6=xa();function G6(e,t){var n=H6(this,e),r=n.size;return n.set(e,t),this.size+=n.size==r?0:1,this}lm.exports=G6});var qo=y((FF,fm)=>{var V6=J0(),$6=im(),X6=om(),Q6=um(),K6=cm();function Ur(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}Ur.prototype.clear=V6;Ur.prototype.delete=$6;Ur.prototype.get=X6;Ur.prototype.has=Q6;Ur.prototype.set=K6;fm.exports=Ur});var hm=y((NF,dm)=>{var Z6=ga(),J6=Oo(),ew=qo(),tw=200;function nw(e,t){var n=this.__data__;if(n instanceof Z6){var r=n.__data__;if(!J6||r.length<tw-1)return r.push([e,t]),this.size=++n.size,this;n=this.__data__=new ew(r)}return n.set(e,t),this.size=n.size,this}dm.exports=nw});var _a=y((BF,mm)=>{var rw=ga(),iw=i0(),aw=o0(),ow=u0(),sw=c0(),uw=hm();function jr(e){var t=this.__data__=new rw(e);this.size=t.size}jr.prototype.clear=iw;jr.prototype.delete=aw;jr.prototype.get=ow;jr.prototype.has=sw;jr.prototype.set=uw;mm.exports=jr});var ol=y((zF,pm)=>{var lw=En(),cw=(function(){try{var e=lw(Object,"defineProperty");return e({},"",{}),e}catch{}})();pm.exports=cw});var Ro=y((WF,bm)=>{var gm=ol();function fw(e,t,n){t=="__proto__"&&gm?gm(e,t,{configurable:!0,enumerable:!0,value:n,writable:!0}):e[t]=n}bm.exports=fw});var sl=y((YF,ym)=>{var dw=Ro(),hw=zr();function mw(e,t,n){(n!==void 0&&!hw(e[t],n)||n===void 0&&!(t in e))&&dw(e,t,n)}ym.exports=mw});var xm=y((UF,vm)=>{function pw(e){return function(t,n,r){for(var i=-1,a=Object(t),o=r(t),s=o.length;s--;){var l=o[e?s:++i];if(n(a[l],l,a)===!1)break}return t}}vm.exports=pw});var ul=y((jF,_m)=>{var gw=xm(),bw=gw();_m.exports=bw});var ll=y((wa,Hr)=>{var yw=zt(),km=typeof wa=="object"&&wa&&!wa.nodeType&&wa,wm=km&&typeof Hr=="object"&&Hr&&!Hr.nodeType&&Hr,vw=wm&&wm.exports===km,Sm=vw?yw.Buffer:void 0,Tm=Sm?Sm.allocUnsafe:void 0;function xw(e,t){if(t)return e.slice();var n=e.length,r=Tm?Tm(n):new e.constructor(n);return e.copy(r),r}Hr.exports=xw});var cl=y((HF,Mm)=>{var _w=zt(),ww=_w.Uint8Array;Mm.exports=ww});var Eo=y((GF,Am)=>{var Cm=cl();function Sw(e){var t=new e.constructor(e.byteLength);return new Cm(t).set(new Cm(e)),t}Am.exports=Sw});var fl=y((VF,Pm)=>{var Tw=Eo();function kw(e,t){var n=t?Tw(e.buffer):e.buffer;return new e.constructor(n,e.byteOffset,e.length)}Pm.exports=kw});var dl=y(($F,Om)=>{function Mw(e,t){var n=-1,r=e.length;for(t||(t=Array(r));++n<r;)t[n]=e[n];return t}Om.exports=Mw});var Em=y((XF,Rm)=>{var Cw=Wt(),qm=Object.create,Aw=(function(){function e(){}return function(t){if(!Cw(t))return{};if(qm)return qm(t);e.prototype=t;var n=new e;return e.prototype=void 0,n}})();Rm.exports=Aw});var hl=y((QF,Lm)=>{function Pw(e,t){return function(n){return e(t(n))}}Lm.exports=Pw});var Lo=y((KF,Im)=>{var Ow=hl(),qw=Ow(Object.getPrototypeOf,Object);Im.exports=qw});var Io=y((ZF,Dm)=>{var Rw=Object.prototype;function Ew(e){var t=e&&e.constructor,n=typeof t=="function"&&t.prototype||Rw;return e===n}Dm.exports=Ew});var ml=y((JF,Fm)=>{var Lw=Em(),Iw=Lo(),Dw=Io();function Fw(e){return typeof e.constructor=="function"&&!Dw(e)?Lw(Iw(e)):{}}Fm.exports=Fw});var wt=y((eN,Nm)=>{function Nw(e){return e!=null&&typeof e=="object"}Nm.exports=Nw});var zm=y((tN,Bm)=>{var Bw=$t(),zw=wt(),Ww="[object Arguments]";function Yw(e){return zw(e)&&Bw(e)==Ww}Bm.exports=Yw});var Sa=y((nN,Um)=>{var Wm=zm(),Uw=wt(),Ym=Object.prototype,jw=Ym.hasOwnProperty,Hw=Ym.propertyIsEnumerable,Gw=Wm((function(){return arguments})())?Wm:function(e){return Uw(e)&&jw.call(e,"callee")&&!Hw.call(e,"callee")};Um.exports=Gw});var at=y((rN,jm)=>{var Vw=Array.isArray;jm.exports=Vw});var Do=y((iN,Hm)=>{var $w=9007199254740991;function Xw(e){return typeof e=="number"&&e>-1&&e%1==0&&e<=$w}Hm.exports=Xw});var rr=y((aN,Gm)=>{var Qw=ya(),Kw=Do();function Zw(e){return e!=null&&Kw(e.length)&&!Qw(e)}Gm.exports=Zw});var pl=y((oN,Vm)=>{var Jw=rr(),e7=wt();function t7(e){return e7(e)&&Jw(e)}Vm.exports=t7});var Xm=y((sN,$m)=>{function n7(){return!1}$m.exports=n7});var ka=y((Ta,Gr)=>{var r7=zt(),i7=Xm(),Zm=typeof Ta=="object"&&Ta&&!Ta.nodeType&&Ta,Qm=Zm&&typeof Gr=="object"&&Gr&&!Gr.nodeType&&Gr,a7=Qm&&Qm.exports===Zm,Km=a7?r7.Buffer:void 0,o7=Km?Km.isBuffer:void 0,s7=o7||i7;Gr.exports=s7});var Ma=y((uN,ep)=>{var u7=$t(),l7=Lo(),c7=wt(),f7="[object Object]",d7=Function.prototype,h7=Object.prototype,Jm=d7.toString,m7=h7.hasOwnProperty,p7=Jm.call(Object);function g7(e){if(!c7(e)||u7(e)!=f7)return!1;var t=l7(e);if(t===null)return!0;var n=m7.call(t,"constructor")&&t.constructor;return typeof n=="function"&&n instanceof n&&Jm.call(n)==p7}ep.exports=g7});var np=y((lN,tp)=>{var b7=$t(),y7=Do(),v7=wt(),x7="[object Arguments]",_7="[object Array]",w7="[object Boolean]",S7="[object Date]",T7="[object Error]",k7="[object Function]",M7="[object Map]",C7="[object Number]",A7="[object Object]",P7="[object RegExp]",O7="[object Set]",q7="[object String]",R7="[object WeakMap]",E7="[object ArrayBuffer]",L7="[object DataView]",I7="[object Float32Array]",D7="[object Float64Array]",F7="[object Int8Array]",N7="[object Int16Array]",B7="[object Int32Array]",z7="[object Uint8Array]",W7="[object Uint8ClampedArray]",Y7="[object Uint16Array]",U7="[object Uint32Array]",ke={};ke[I7]=ke[D7]=ke[F7]=ke[N7]=ke[B7]=ke[z7]=ke[W7]=ke[Y7]=ke[U7]=!0;ke[x7]=ke[_7]=ke[E7]=ke[w7]=ke[L7]=ke[S7]=ke[T7]=ke[k7]=ke[M7]=ke[C7]=ke[A7]=ke[P7]=ke[O7]=ke[q7]=ke[R7]=!1;function j7(e){return v7(e)&&y7(e.length)&&!!ke[b7(e)]}tp.exports=j7});var ir=y((cN,rp)=>{function H7(e){return function(t){return e(t)}}rp.exports=H7});var Pa=y((Ca,Vr)=>{var G7=rl(),ip=typeof Ca=="object"&&Ca&&!Ca.nodeType&&Ca,Aa=ip&&typeof Vr=="object"&&Vr&&!Vr.nodeType&&Vr,V7=Aa&&Aa.exports===ip,gl=V7&&G7.process,$7=(function(){try{var e=Aa&&Aa.require&&Aa.require("util").types;return e||gl&&gl.binding&&gl.binding("util")}catch{}})();Vr.exports=$7});var Fo=y((fN,sp)=>{var X7=np(),Q7=ir(),ap=Pa(),op=ap&&ap.isTypedArray,K7=op?Q7(op):X7;sp.exports=K7});var bl=y((dN,up)=>{function Z7(e,t){if(!(t==="constructor"&&typeof e[t]=="function")&&t!="__proto__")return e[t]}up.exports=Z7});var No=y((hN,lp)=>{var J7=Ro(),e4=zr(),t4=Object.prototype,n4=t4.hasOwnProperty;function r4(e,t,n){var r=e[t];(!(n4.call(e,t)&&e4(r,n))||n===void 0&&!(t in e))&&J7(e,t,n)}lp.exports=r4});var ar=y((mN,cp)=>{var i4=No(),a4=Ro();function o4(e,t,n,r){var i=!n;n||(n={});for(var a=-1,o=t.length;++a<o;){var s=t[a],l=r?r(n[s],e[s],s,n,e):void 0;l===void 0&&(l=e[s]),i?a4(n,s,l):i4(n,s,l)}return n}cp.exports=o4});var dp=y((pN,fp)=>{function s4(e,t){for(var n=-1,r=Array(e);++n<e;)r[n]=t(n);return r}fp.exports=s4});var Oa=y((gN,hp)=>{var u4=9007199254740991,l4=/^(?:0|[1-9]\d*)$/;function c4(e,t){var n=typeof e;return t=t??u4,!!t&&(n=="number"||n!="symbol"&&l4.test(e))&&e>-1&&e%1==0&&e<t}hp.exports=c4});var yl=y((bN,mp)=>{var f4=dp(),d4=Sa(),h4=at(),m4=ka(),p4=Oa(),g4=Fo(),b4=Object.prototype,y4=b4.hasOwnProperty;function v4(e,t){var n=h4(e),r=!n&&d4(e),i=!n&&!r&&m4(e),a=!n&&!r&&!i&&g4(e),o=n||r||i||a,s=o?f4(e.length,String):[],l=s.length;for(var u in e)(t||y4.call(e,u))&&!(o&&(u=="length"||i&&(u=="offset"||u=="parent")||a&&(u=="buffer"||u=="byteLength"||u=="byteOffset")||p4(u,l)))&&s.push(u);return s}mp.exports=v4});var gp=y((yN,pp)=>{function x4(e){var t=[];if(e!=null)for(var n in Object(e))t.push(n);return t}pp.exports=x4});var yp=y((vN,bp)=>{var _4=Wt(),w4=Io(),S4=gp(),T4=Object.prototype,k4=T4.hasOwnProperty;function M4(e){if(!_4(e))return S4(e);var t=w4(e),n=[];for(var r in e)r=="constructor"&&(t||!k4.call(e,r))||n.push(r);return n}bp.exports=M4});var $r=y((xN,vp)=>{var C4=yl(),A4=yp(),P4=rr();function O4(e){return P4(e)?C4(e,!0):A4(e)}vp.exports=O4});var _p=y((_N,xp)=>{var q4=ar(),R4=$r();function E4(e){return q4(e,R4(e))}xp.exports=E4});var Cp=y((wN,Mp)=>{var wp=sl(),L4=ll(),I4=fl(),D4=dl(),F4=ml(),Sp=Sa(),Tp=at(),N4=pl(),B4=ka(),z4=ya(),W4=Wt(),Y4=Ma(),U4=Fo(),kp=bl(),j4=_p();function H4(e,t,n,r,i,a,o){var s=kp(e,n),l=kp(t,n),u=o.get(l);if(u){wp(e,n,u);return}var f=a?a(s,l,n+"",e,t,o):void 0,d=f===void 0;if(d){var c=Tp(l),h=!c&&B4(l),m=!c&&!h&&U4(l);f=l,c||h||m?Tp(s)?f=s:N4(s)?f=D4(s):h?(d=!1,f=L4(l,!0)):m?(d=!1,f=I4(l,!0)):f=[]:Y4(l)||Sp(l)?(f=s,Sp(s)?f=j4(s):(!W4(s)||z4(s))&&(f=F4(l))):d=!1}d&&(o.set(l,f),i(f,l,r,a,o),o.delete(l)),wp(e,n,f)}Mp.exports=H4});var Op=y((SN,Pp)=>{var G4=_a(),V4=sl(),$4=ul(),X4=Cp(),Q4=Wt(),K4=$r(),Z4=bl();function Ap(e,t,n,r,i){e!==t&&$4(t,function(a,o){if(i||(i=new G4),Q4(a))X4(e,t,o,n,Ap,r,i);else{var s=r?r(Z4(e,o),a,o+"",e,t,i):void 0;s===void 0&&(s=a),V4(e,o,s)}},K4)}Pp.exports=Ap});var qa=y((TN,qp)=>{function J4(e){return e}qp.exports=J4});var Ep=y((kN,Rp)=>{function e9(e,t,n){switch(n.length){case 0:return e.call(t);case 1:return e.call(t,n[0]);case 2:return e.call(t,n[0],n[1]);case 3:return e.call(t,n[0],n[1],n[2])}return e.apply(t,n)}Rp.exports=e9});var vl=y((MN,Ip)=>{var t9=Ep(),Lp=Math.max;function n9(e,t,n){return t=Lp(t===void 0?e.length-1:t,0),function(){for(var r=arguments,i=-1,a=Lp(r.length-t,0),o=Array(a);++i<a;)o[i]=r[t+i];i=-1;for(var s=Array(t+1);++i<t;)s[i]=r[i];return s[t]=n(o),t9(e,this,s)}}Ip.exports=n9});var Fp=y((CN,Dp)=>{function r9(e){return function(){return e}}Dp.exports=r9});var zp=y((AN,Bp)=>{var i9=Fp(),Np=ol(),a9=qa(),o9=Np?function(e,t){return Np(e,"toString",{configurable:!0,enumerable:!1,value:i9(t),writable:!0})}:a9;Bp.exports=o9});var Yp=y((PN,Wp)=>{var s9=800,u9=16,l9=Date.now;function c9(e){var t=0,n=0;return function(){var r=l9(),i=u9-(r-n);if(n=r,i>0){if(++t>=s9)return arguments[0]}else t=0;return e.apply(void 0,arguments)}}Wp.exports=c9});var xl=y((ON,Up)=>{var f9=zp(),d9=Yp(),h9=d9(f9);Up.exports=h9});var Bo=y((qN,jp)=>{var m9=qa(),p9=vl(),g9=xl();function b9(e,t){return g9(p9(e,t,m9),e+"")}jp.exports=b9});var _l=y((RN,Hp)=>{var y9=zr(),v9=rr(),x9=Oa(),_9=Wt();function w9(e,t,n){if(!_9(n))return!1;var r=typeof t;return(r=="number"?v9(n)&&x9(t,n.length):r=="string"&&t in n)?y9(n[t],e):!1}Hp.exports=w9});var Vp=y((EN,Gp)=>{var S9=Bo(),T9=_l();function k9(e){return S9(function(t,n){var r=-1,i=n.length,a=i>1?n[i-1]:void 0,o=i>2?n[2]:void 0;for(a=e.length>3&&typeof a=="function"?(i--,a):void 0,o&&T9(n[0],n[1],o)&&(a=i<3?void 0:a,i=1),t=Object(t);++r<i;){var s=n[r];s&&e(t,s,r,a)}return t})}Gp.exports=k9});var Xp=y((LN,$p)=>{var M9=Op(),C9=Vp(),A9=C9(function(e,t,n){M9(e,t,n)});$p.exports=A9});var Ra=y((IN,Qp)=>{var P9=$t(),O9=wt(),q9="[object Symbol]";function R9(e){return typeof e=="symbol"||O9(e)&&P9(e)==q9}Qp.exports=R9});var zo=y((DN,Kp)=>{var E9=at(),L9=Ra(),I9=/\.|\[(?:[^[\]]*|(["'])(?:(?!\1)[^\\]|\\.)*?\1)\]/,D9=/^\w*$/;function F9(e,t){if(E9(e))return!1;var n=typeof e;return n=="number"||n=="symbol"||n=="boolean"||e==null||L9(e)?!0:D9.test(e)||!I9.test(e)||t!=null&&e in Object(t)}Kp.exports=F9});var eg=y((FN,Jp)=>{var Zp=qo(),N9="Expected a function";function wl(e,t){if(typeof e!="function"||t!=null&&typeof t!="function")throw new TypeError(N9);var n=function(){var r=arguments,i=t?t.apply(this,r):r[0],a=n.cache;if(a.has(i))return a.get(i);var o=e.apply(this,r);return n.cache=a.set(i,o)||a,o};return n.cache=new(wl.Cache||Zp),n}wl.Cache=Zp;Jp.exports=wl});var ng=y((NN,tg)=>{var B9=eg(),z9=500;function W9(e){var t=B9(e,function(r){return n.size===z9&&n.clear(),r}),n=t.cache;return t}tg.exports=W9});var ig=y((BN,rg)=>{var Y9=ng(),U9=/[^.[\]]+|\[(?:(-?\d+(?:\.\d+)?)|(["'])((?:(?!\2)[^\\]|\\.)*?)\2)\]|(?=(?:\.|\[\])(?:\.|\[\]|$))/g,j9=/\\(\\)?/g,H9=Y9(function(e){var t=[];return e.charCodeAt(0)===46&&t.push(""),e.replace(U9,function(n,r,i,a){t.push(i?a.replace(j9,"$1"):r||n)}),t});rg.exports=H9});var Ea=y((zN,ag)=>{function G9(e,t){for(var n=-1,r=e==null?0:e.length,i=Array(r);++n<r;)i[n]=t(e[n],n,e);return i}ag.exports=G9});var fg=y((WN,cg)=>{var og=nr(),V9=Ea(),$9=at(),X9=Ra(),Q9=1/0,sg=og?og.prototype:void 0,ug=sg?sg.toString:void 0;function lg(e){if(typeof e=="string")return e;if($9(e))return V9(e,lg)+"";if(X9(e))return ug?ug.call(e):"";var t=e+"";return t=="0"&&1/e==-Q9?"-0":t}cg.exports=lg});var hg=y((YN,dg)=>{var K9=fg();function Z9(e){return e==null?"":K9(e)}dg.exports=Z9});var or=y((UN,mg)=>{var J9=at(),eS=zo(),tS=ig(),nS=hg();function rS(e,t){return J9(e)?e:eS(e,t)?[e]:tS(nS(e))}mg.exports=rS});var sr=y((jN,pg)=>{var iS=Ra(),aS=1/0;function oS(e){if(typeof e=="string"||iS(e))return e;var t=e+"";return t=="0"&&1/e==-aS?"-0":t}pg.exports=oS});var Xr=y((HN,gg)=>{var sS=or(),uS=sr();function lS(e,t){t=sS(t,e);for(var n=0,r=t.length;e!=null&&n<r;)e=e[uS(t[n++])];return n&&n==r?e:void 0}gg.exports=lS});var La=y((GN,bg)=>{var cS=Xr();function fS(e,t,n){var r=e==null?void 0:cS(e,t);return r===void 0?n:r}bg.exports=fS});var Sl=y((VN,vg)=>{var dS=No(),hS=or(),mS=Oa(),yg=Wt(),pS=sr();function gS(e,t,n,r){if(!yg(e))return e;t=hS(t,e);for(var i=-1,a=t.length,o=a-1,s=e;s!=null&&++i<a;){var l=pS(t[i]),u=n;if(l==="__proto__"||l==="constructor"||l==="prototype")return e;if(i!=o){var f=s[l];u=r?r(f,l,s):void 0,u===void 0&&(u=yg(f)?f:mS(t[i+1])?[]:{})}dS(s,l,u),s=s[l]}return e}vg.exports=gS});var Tl=y(($N,xg)=>{var bS=Sl();function yS(e,t,n){return e==null?e:bS(e,t,n)}xg.exports=yS});var wg=y(Wo=>{"use strict";/**
 * @license React
 * react-jsx-runtime.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var vS=Symbol.for("react.transitional.element"),xS=Symbol.for("react.fragment");function _g(e,t,n){var r=null;if(n!==void 0&&(r=""+n),t.key!==void 0&&(r=""+t.key),"key"in t){n={};for(var i in t)i!=="key"&&(n[i]=t[i])}else n=t;return t=n.ref,{$$typeof:vS,type:e,key:r,ref:t!==void 0?t:null,props:n}}Wo.Fragment=xS;Wo.jsx=_g;Wo.jsxs=_g});var Ye=y((QN,Sg)=>{"use strict";Sg.exports=wg()});var Bg=y((nB,Ng)=>{var FS=$t(),NS=at(),BS=wt(),zS="[object String]";function WS(e){return typeof e=="string"||!NS(e)&&BS(e)&&FS(e)==zS}Ng.exports=WS});var Mb=y((bB,kb)=>{var xT="__lodash_hash_undefined__";function _T(e){return this.__data__.set(e,xT),this}kb.exports=_T});var Ab=y((yB,Cb)=>{function wT(e){return this.__data__.has(e)}Cb.exports=wT});var rs=y((vB,Pb)=>{var ST=qo(),TT=Mb(),kT=Ab();function ns(e){var t=-1,n=e==null?0:e.length;for(this.__data__=new ST;++t<n;)this.add(e[t])}ns.prototype.add=ns.prototype.push=TT;ns.prototype.has=kT;Pb.exports=ns});var qb=y((xB,Ob)=>{function MT(e,t,n,r){for(var i=e.length,a=n+(r?1:-1);r?a--:++a<i;)if(t(e[a],a,e))return a;return-1}Ob.exports=MT});var Eb=y((_B,Rb)=>{function CT(e){return e!==e}Rb.exports=CT});var Ib=y((wB,Lb)=>{function AT(e,t,n){for(var r=n-1,i=e.length;++r<i;)if(e[r]===t)return r;return-1}Lb.exports=AT});var Fb=y((SB,Db)=>{var PT=qb(),OT=Eb(),qT=Ib();function RT(e,t,n){return t===t?qT(e,t,n):PT(e,OT,n)}Db.exports=RT});var Ql=y((TB,Nb)=>{var ET=Fb();function LT(e,t){var n=e==null?0:e.length;return!!n&&ET(e,t,0)>-1}Nb.exports=LT});var Kl=y((kB,Bb)=>{function IT(e,t,n){for(var r=-1,i=e==null?0:e.length;++r<i;)if(n(t,e[r]))return!0;return!1}Bb.exports=IT});var is=y((MB,zb)=>{function DT(e,t){return e.has(t)}zb.exports=DT});var Yb=y((CB,Wb)=>{var FT=rs(),NT=Ql(),BT=Kl(),zT=Ea(),WT=ir(),YT=is(),UT=200;function jT(e,t,n,r){var i=-1,a=NT,o=!0,s=e.length,l=[],u=t.length;if(!s)return l;n&&(t=zT(t,WT(n))),r?(a=BT,o=!1):t.length>=UT&&(a=YT,o=!1,t=new FT(t));e:for(;++i<s;){var f=e[i],d=n==null?f:n(f);if(f=r||f!==0?f:0,o&&d===d){for(var c=u;c--;)if(t[c]===d)continue e;l.push(f)}else a(t,d,r)||l.push(f)}return l}Wb.exports=jT});var jb=y((AB,Ub)=>{var HT=Yb(),GT=Bo(),VT=pl(),$T=GT(function(e,t){return VT(e)?HT(e,t):[]});Ub.exports=$T});var ou=y((AY,Gy)=>{function mC(e){var t=e==null?0:e.length;return t?e[t-1]:void 0}Gy.exports=mC});var $y=y((PY,Vy)=>{var pC=Xr(),gC=Sl(),bC=or();function yC(e,t,n){for(var r=-1,i=t.length,a={};++r<i;){var o=t[r],s=pC(e,o);n(s,o)&&gC(a,bC(o,e),s)}return a}Vy.exports=yC});var Qy=y((OY,Xy)=>{function vC(e,t){return e!=null&&t in Object(e)}Xy.exports=vC});var Zy=y((qY,Ky)=>{var xC=or(),_C=Sa(),wC=at(),SC=Oa(),TC=Do(),kC=sr();function MC(e,t,n){t=xC(t,e);for(var r=-1,i=t.length,a=!1;++r<i;){var o=kC(t[r]);if(!(a=e!=null&&n(e,o)))break;e=e[o]}return a||++r!=i?a:(i=e==null?0:e.length,!!i&&TC(i)&&SC(o,i)&&(wC(e)||_C(e)))}Ky.exports=MC});var _f=y((RY,Jy)=>{var CC=Qy(),AC=Zy();function PC(e,t){return e!=null&&AC(e,t,CC)}Jy.exports=PC});var tv=y((EY,ev)=>{var OC=$y(),qC=_f();function RC(e,t){return OC(e,t,function(n,r){return qC(e,r)})}ev.exports=RC});var su=y((LY,nv)=>{function EC(e,t){for(var n=-1,r=t.length,i=e.length;++n<r;)e[i+n]=t[n];return e}nv.exports=EC});var ov=y((IY,av)=>{var rv=nr(),LC=Sa(),IC=at(),iv=rv?rv.isConcatSpreadable:void 0;function DC(e){return IC(e)||LC(e)||!!(iv&&e&&e[iv])}av.exports=DC});var wf=y((DY,uv)=>{var FC=su(),NC=ov();function sv(e,t,n,r,i){var a=-1,o=e.length;for(n||(n=NC),i||(i=[]);++a<o;){var s=e[a];t>0&&n(s)?t>1?sv(s,t-1,n,r,i):FC(i,s):r||(i[i.length]=s)}return i}uv.exports=sv});var cv=y((FY,lv)=>{var BC=wf();function zC(e){var t=e==null?0:e.length;return t?BC(e,1):[]}lv.exports=zC});var Sf=y((NY,fv)=>{var WC=cv(),YC=vl(),UC=xl();function jC(e){return UC(YC(e,void 0,WC),e+"")}fv.exports=jC});var hv=y((BY,dv)=>{var HC=tv(),GC=Sf(),VC=GC(function(e,t){return e==null?{}:HC(e,t)});dv.exports=VC});var pv=y((zY,mv)=>{function $C(e,t){for(var n=-1,r=e==null?0:e.length;++n<r;)if(t(e[n],n,e))return!0;return!1}mv.exports=$C});var Tf=y((WY,gv)=>{var XC=rs(),QC=pv(),KC=is(),ZC=1,JC=2;function eA(e,t,n,r,i,a){var o=n&ZC,s=e.length,l=t.length;if(s!=l&&!(o&&l>s))return!1;var u=a.get(e),f=a.get(t);if(u&&f)return u==t&&f==e;var d=-1,c=!0,h=n&JC?new XC:void 0;for(a.set(e,t),a.set(t,e);++d<s;){var m=e[d],p=t[d];if(r)var b=o?r(p,m,d,t,e,a):r(m,p,d,e,t,a);if(b!==void 0){if(b)continue;c=!1;break}if(h){if(!QC(t,function(g,x){if(!KC(h,x)&&(m===g||i(m,g,n,r,a)))return h.push(x)})){c=!1;break}}else if(!(m===p||i(m,p,n,r,a))){c=!1;break}}return a.delete(e),a.delete(t),c}gv.exports=eA});var yv=y((YY,bv)=>{function tA(e){var t=-1,n=Array(e.size);return e.forEach(function(r,i){n[++t]=[i,r]}),n}bv.exports=tA});var uu=y((UY,vv)=>{function nA(e){var t=-1,n=Array(e.size);return e.forEach(function(r){n[++t]=r}),n}vv.exports=nA});var Tv=y((jY,Sv)=>{var xv=nr(),_v=cl(),rA=zr(),iA=Tf(),aA=yv(),oA=uu(),sA=1,uA=2,lA="[object Boolean]",cA="[object Date]",fA="[object Error]",dA="[object Map]",hA="[object Number]",mA="[object RegExp]",pA="[object Set]",gA="[object String]",bA="[object Symbol]",yA="[object ArrayBuffer]",vA="[object DataView]",wv=xv?xv.prototype:void 0,kf=wv?wv.valueOf:void 0;function xA(e,t,n,r,i,a,o){switch(n){case vA:if(e.byteLength!=t.byteLength||e.byteOffset!=t.byteOffset)return!1;e=e.buffer,t=t.buffer;case yA:return!(e.byteLength!=t.byteLength||!a(new _v(e),new _v(t)));case lA:case cA:case hA:return rA(+e,+t);case fA:return e.name==t.name&&e.message==t.message;case mA:case gA:return e==t+"";case dA:var s=aA;case pA:var l=r&sA;if(s||(s=oA),e.size!=t.size&&!l)return!1;var u=o.get(e);if(u)return u==t;r|=uA,o.set(e,t);var f=iA(s(e),s(t),r,i,a,o);return o.delete(e),f;case bA:if(kf)return kf.call(e)==kf.call(t)}return!1}Sv.exports=xA});var Mf=y((HY,kv)=>{var _A=su(),wA=at();function SA(e,t,n){var r=t(e);return wA(e)?r:_A(r,n(e))}kv.exports=SA});var Cf=y((GY,Mv)=>{function TA(e,t){for(var n=-1,r=e==null?0:e.length,i=0,a=[];++n<r;){var o=e[n];t(o,n,e)&&(a[i++]=o)}return a}Mv.exports=TA});var Af=y((VY,Cv)=>{function kA(){return[]}Cv.exports=kA});var lu=y(($Y,Pv)=>{var MA=Cf(),CA=Af(),AA=Object.prototype,PA=AA.propertyIsEnumerable,Av=Object.getOwnPropertySymbols,OA=Av?function(e){return e==null?[]:(e=Object(e),MA(Av(e),function(t){return PA.call(e,t)}))}:CA;Pv.exports=OA});var qv=y((XY,Ov)=>{var qA=hl(),RA=qA(Object.keys,Object);Ov.exports=RA});var Ev=y((QY,Rv)=>{var EA=Io(),LA=qv(),IA=Object.prototype,DA=IA.hasOwnProperty;function FA(e){if(!EA(e))return LA(e);var t=[];for(var n in Object(e))DA.call(e,n)&&n!="constructor"&&t.push(n);return t}Rv.exports=FA});var Di=y((KY,Lv)=>{var NA=yl(),BA=Ev(),zA=rr();function WA(e){return zA(e)?NA(e):BA(e)}Lv.exports=WA});var Pf=y((ZY,Iv)=>{var YA=Mf(),UA=lu(),jA=Di();function HA(e){return YA(e,jA,UA)}Iv.exports=HA});var Nv=y((JY,Fv)=>{var Dv=Pf(),GA=1,VA=Object.prototype,$A=VA.hasOwnProperty;function XA(e,t,n,r,i,a){var o=n&GA,s=Dv(e),l=s.length,u=Dv(t),f=u.length;if(l!=f&&!o)return!1;for(var d=l;d--;){var c=s[d];if(!(o?c in t:$A.call(t,c)))return!1}var h=a.get(e),m=a.get(t);if(h&&m)return h==t&&m==e;var p=!0;a.set(e,t),a.set(t,e);for(var b=o;++d<l;){c=s[d];var g=e[c],x=t[c];if(r)var v=o?r(x,g,c,t,e,a):r(g,x,c,e,t,a);if(!(v===void 0?g===x||i(g,x,n,r,a):v)){p=!1;break}b||(b=c=="constructor")}if(p&&!b){var _=e.constructor,S=t.constructor;_!=S&&"constructor"in e&&"constructor"in t&&!(typeof _=="function"&&_ instanceof _&&typeof S=="function"&&S instanceof S)&&(p=!1)}return a.delete(e),a.delete(t),p}Fv.exports=XA});var zv=y((eU,Bv)=>{var QA=En(),KA=zt(),ZA=QA(KA,"DataView");Bv.exports=ZA});var Yv=y((tU,Wv)=>{var JA=En(),eP=zt(),tP=JA(eP,"Promise");Wv.exports=tP});var Of=y((nU,Uv)=>{var nP=En(),rP=zt(),iP=nP(rP,"Set");Uv.exports=iP});var Hv=y((rU,jv)=>{var aP=En(),oP=zt(),sP=aP(oP,"WeakMap");jv.exports=sP});var $a=y((iU,Zv)=>{var qf=zv(),Rf=Oo(),Ef=Yv(),Lf=Of(),If=Hv(),Kv=$t(),Fi=al(),Gv="[object Map]",uP="[object Object]",Vv="[object Promise]",$v="[object Set]",Xv="[object WeakMap]",Qv="[object DataView]",lP=Fi(qf),cP=Fi(Rf),fP=Fi(Ef),dP=Fi(Lf),hP=Fi(If),Sr=Kv;(qf&&Sr(new qf(new ArrayBuffer(1)))!=Qv||Rf&&Sr(new Rf)!=Gv||Ef&&Sr(Ef.resolve())!=Vv||Lf&&Sr(new Lf)!=$v||If&&Sr(new If)!=Xv)&&(Sr=function(e){var t=Kv(e),n=t==uP?e.constructor:void 0,r=n?Fi(n):"";if(r)switch(r){case lP:return Qv;case cP:return Gv;case fP:return Vv;case dP:return $v;case hP:return Xv}return t});Zv.exports=Sr});var o2=y((aU,a2)=>{var Df=_a(),mP=Tf(),pP=Tv(),gP=Nv(),Jv=$a(),e2=at(),t2=ka(),bP=Fo(),yP=1,n2="[object Arguments]",r2="[object Array]",cu="[object Object]",vP=Object.prototype,i2=vP.hasOwnProperty;function xP(e,t,n,r,i,a){var o=e2(e),s=e2(t),l=o?r2:Jv(e),u=s?r2:Jv(t);l=l==n2?cu:l,u=u==n2?cu:u;var f=l==cu,d=u==cu,c=l==u;if(c&&t2(e)){if(!t2(t))return!1;o=!0,f=!1}if(c&&!f)return a||(a=new Df),o||bP(e)?mP(e,t,n,r,i,a):pP(e,t,l,n,r,i,a);if(!(n&yP)){var h=f&&i2.call(e,"__wrapped__"),m=d&&i2.call(t,"__wrapped__");if(h||m){var p=h?e.value():e,b=m?t.value():t;return a||(a=new Df),i(p,b,n,r,a)}}return c?(a||(a=new Df),gP(e,t,n,r,i,a)):!1}a2.exports=xP});var fu=y((oU,l2)=>{var _P=o2(),s2=wt();function u2(e,t,n,r,i){return e===t?!0:e==null||t==null||!s2(e)&&!s2(t)?e!==e&&t!==t:_P(e,t,n,r,u2,i)}l2.exports=u2});var f2=y((sU,c2)=>{var wP=fu();function SP(e,t){return wP(e,t)}c2.exports=SP});var I2=y((EU,L2)=>{function ZP(){}L2.exports=ZP});var F2=y((LU,D2)=>{var jf=Of(),JP=I2(),eO=uu(),tO=1/0,nO=jf&&1/eO(new jf([,-0]))[1]==tO?function(e){return new jf(e)}:JP;D2.exports=nO});var Hf=y((IU,N2)=>{var rO=rs(),iO=Ql(),aO=Kl(),oO=is(),sO=F2(),uO=uu(),lO=200;function cO(e,t,n){var r=-1,i=iO,a=e.length,o=!0,s=[],l=s;if(n)o=!1,i=aO;else if(a>=lO){var u=t?null:sO(e);if(u)return uO(u);o=!1,i=oO,l=new rO}else l=t?[]:s;e:for(;++r<a;){var f=e[r],d=t?t(f):f;if(f=n||f!==0?f:0,o&&d===d){for(var c=l.length;c--;)if(l[c]===d)continue e;t&&l.push(d),s.push(f)}else i(l,d,n)||(l!==s&&l.push(d),s.push(f))}return s}N2.exports=cO});var z2=y((DU,B2)=>{var fO=Hf();function dO(e){return e&&e.length?fO(e):[]}B2.exports=dO});var Y2=y((FU,W2)=>{var hO=_a(),mO=fu(),pO=1,gO=2;function bO(e,t,n,r){var i=n.length,a=i,o=!r;if(e==null)return!a;for(e=Object(e);i--;){var s=n[i];if(o&&s[2]?s[1]!==e[s[0]]:!(s[0]in e))return!1}for(;++i<a;){s=n[i];var l=s[0],u=e[l],f=s[1];if(o&&s[2]){if(u===void 0&&!(l in e))return!1}else{var d=new hO;if(r)var c=r(u,f,l,e,t,d);if(!(c===void 0?mO(f,u,pO|gO,r,d):c))return!1}}return!0}W2.exports=bO});var Gf=y((NU,U2)=>{var yO=Wt();function vO(e){return e===e&&!yO(e)}U2.exports=vO});var H2=y((BU,j2)=>{var xO=Gf(),_O=Di();function wO(e){for(var t=_O(e),n=t.length;n--;){var r=t[n],i=e[r];t[n]=[r,i,xO(i)]}return t}j2.exports=wO});var Vf=y((zU,G2)=>{function SO(e,t){return function(n){return n==null?!1:n[e]===t&&(t!==void 0||e in Object(n))}}G2.exports=SO});var $2=y((WU,V2)=>{var TO=Y2(),kO=H2(),MO=Vf();function CO(e){var t=kO(e);return t.length==1&&t[0][2]?MO(t[0][0],t[0][1]):function(n){return n===e||TO(n,e,t)}}V2.exports=CO});var Q2=y((YU,X2)=>{var AO=fu(),PO=La(),OO=_f(),qO=zo(),RO=Gf(),EO=Vf(),LO=sr(),IO=1,DO=2;function FO(e,t){return qO(e)&&RO(t)?EO(LO(e),t):function(n){var r=PO(n,e);return r===void 0&&r===t?OO(n,e):AO(t,r,IO|DO)}}X2.exports=FO});var Z2=y((UU,K2)=>{function NO(e){return function(t){return t?.[e]}}K2.exports=NO});var ex=y((jU,J2)=>{var BO=Xr();function zO(e){return function(t){return BO(t,e)}}J2.exports=zO});var nx=y((HU,tx)=>{var WO=Z2(),YO=ex(),UO=zo(),jO=sr();function HO(e){return UO(e)?WO(jO(e)):YO(e)}tx.exports=HO});var mu=y((GU,rx)=>{var GO=$2(),VO=Q2(),$O=qa(),XO=at(),QO=nx();function KO(e){return typeof e=="function"?e:e==null?$O:typeof e=="object"?XO(e)?VO(e[0],e[1]):GO(e):QO(e)}rx.exports=KO});var $f=y((VU,ix)=>{var ZO=mu(),JO=Hf();function eq(e,t){return e&&e.length?JO(e,ZO(t,2)):[]}ix.exports=eq});var ox=y(($U,ax)=>{var tq=ul(),nq=Di();function rq(e,t){return e&&tq(e,t,nq)}ax.exports=rq});var ux=y((XU,sx)=>{var iq=rr();function aq(e,t){return function(n,r){if(n==null)return n;if(!iq(n))return e(n,r);for(var i=n.length,a=t?i:-1,o=Object(n);(t?a--:++a<i)&&r(o[a],a,o)!==!1;);return n}}sx.exports=aq});var Xf=y((QU,lx)=>{var oq=ox(),sq=ux(),uq=sq(oq);lx.exports=uq});var fx=y((KU,cx)=>{var lq=Xf(),cq=rr();function fq(e,t){var n=-1,r=cq(e)?Array(e.length):[];return lq(e,function(i,a,o){r[++n]=t(i,a,o)}),r}cx.exports=fq});var hx=y((ZU,dx)=>{function dq(e,t){var n=e.length;for(e.sort(t);n--;)e[n]=e[n].value;return e}dx.exports=dq});var gx=y((JU,px)=>{var mx=Ra();function hq(e,t){if(e!==t){var n=e!==void 0,r=e===null,i=e===e,a=mx(e),o=t!==void 0,s=t===null,l=t===t,u=mx(t);if(!s&&!u&&!a&&e>t||a&&o&&l&&!s&&!u||r&&o&&l||!n&&l||!i)return 1;if(!r&&!a&&!u&&e<t||u&&n&&i&&!r&&!a||s&&n&&i||!o&&i||!l)return-1}return 0}px.exports=hq});var yx=y((ej,bx)=>{var mq=gx();function pq(e,t,n){for(var r=-1,i=e.criteria,a=t.criteria,o=i.length,s=n.length;++r<o;){var l=mq(i[r],a[r]);if(l){if(r>=s)return l;var u=n[r];return l*(u=="desc"?-1:1)}}return e.index-t.index}bx.exports=pq});var xx=y((tj,vx)=>{var Qf=Ea(),gq=Xr(),bq=mu(),yq=fx(),vq=hx(),xq=ir(),_q=yx(),wq=qa(),Sq=at();function Tq(e,t,n){t.length?t=Qf(t,function(a){return Sq(a)?function(o){return gq(o,a.length===1?a[0]:a)}:a}):t=[wq];var r=-1;t=Qf(t,xq(bq));var i=yq(e,function(a,o,s){var l=Qf(t,function(u){return u(a)});return{criteria:l,index:++r,value:a}});return vq(i,function(a,o){return _q(a,o,n)})}vx.exports=Tq});var Sx=y((nj,wx)=>{var kq=wf(),Mq=xx(),Cq=Bo(),_x=_l(),Aq=Cq(function(e,t){if(e==null)return[];var n=t.length;return n>1&&_x(e,t[0],t[1])?t=[]:n>2&&_x(t[0],t[1],t[2])&&(t=[t[0]]),Mq(e,kq(t,1),[])});wx.exports=Aq});var kx=y((rj,Tx)=>{var Pq=$t(),Oq=wt(),qq="[object Date]";function Rq(e){return Oq(e)&&Pq(e)==qq}Tx.exports=Rq});var Px=y((ij,Ax)=>{var Eq=kx(),Lq=ir(),Mx=Pa(),Cx=Mx&&Mx.isDate,Iq=Cx?Lq(Cx):Eq;Ax.exports=Iq});var zx=y((yj,Bx)=>{var oR=Xf();function sR(e,t){var n=[];return oR(e,function(r,i,a){t(r,i,a)&&n.push(r)}),n}Bx.exports=sR});var Yx=y((vj,Wx)=>{var uR=Cf(),lR=zx(),cR=mu(),fR=at();function dR(e,t){var n=fR(e)?uR:lR;return n(e,cR(t,3))}Wx.exports=dR});var jx=y((xj,Ux)=>{var hR=$t(),mR=wt(),pR="[object Number]";function gR(e){return typeof e=="number"||mR(e)&&hR(e)==pR}Ux.exports=gR});var Gx=y((_j,Hx)=>{function bR(e,t){for(var n=-1,r=e==null?0:e.length;++n<r&&t(e[n],n,e)!==!1;);return e}Hx.exports=bR});var $x=y((wj,Vx)=>{var yR=ar(),vR=Di();function xR(e,t){return e&&yR(t,vR(t),e)}Vx.exports=xR});var Qx=y((Sj,Xx)=>{var _R=ar(),wR=$r();function SR(e,t){return e&&_R(t,wR(t),e)}Xx.exports=SR});var Zx=y((Tj,Kx)=>{var TR=ar(),kR=lu();function MR(e,t){return TR(e,kR(e),t)}Kx.exports=MR});var td=y((kj,Jx)=>{var CR=su(),AR=Lo(),PR=lu(),OR=Af(),qR=Object.getOwnPropertySymbols,RR=qR?function(e){for(var t=[];e;)CR(t,PR(e)),e=AR(e);return t}:OR;Jx.exports=RR});var t_=y((Mj,e_)=>{var ER=ar(),LR=td();function IR(e,t){return ER(e,LR(e),t)}e_.exports=IR});var nd=y((Cj,n_)=>{var DR=Mf(),FR=td(),NR=$r();function BR(e){return DR(e,NR,FR)}n_.exports=BR});var i_=y((Aj,r_)=>{var zR=Object.prototype,WR=zR.hasOwnProperty;function YR(e){var t=e.length,n=new e.constructor(t);return t&&typeof e[0]=="string"&&WR.call(e,"index")&&(n.index=e.index,n.input=e.input),n}r_.exports=YR});var o_=y((Pj,a_)=>{var UR=Eo();function jR(e,t){var n=t?UR(e.buffer):e.buffer;return new e.constructor(n,e.byteOffset,e.byteLength)}a_.exports=jR});var u_=y((Oj,s_)=>{var HR=/\w*$/;function GR(e){var t=new e.constructor(e.source,HR.exec(e));return t.lastIndex=e.lastIndex,t}s_.exports=GR});var h_=y((qj,d_)=>{var l_=nr(),c_=l_?l_.prototype:void 0,f_=c_?c_.valueOf:void 0;function VR(e){return f_?Object(f_.call(e)):{}}d_.exports=VR});var p_=y((Rj,m_)=>{var $R=Eo(),XR=o_(),QR=u_(),KR=h_(),ZR=fl(),JR="[object Boolean]",eE="[object Date]",tE="[object Map]",nE="[object Number]",rE="[object RegExp]",iE="[object Set]",aE="[object String]",oE="[object Symbol]",sE="[object ArrayBuffer]",uE="[object DataView]",lE="[object Float32Array]",cE="[object Float64Array]",fE="[object Int8Array]",dE="[object Int16Array]",hE="[object Int32Array]",mE="[object Uint8Array]",pE="[object Uint8ClampedArray]",gE="[object Uint16Array]",bE="[object Uint32Array]";function yE(e,t,n){var r=e.constructor;switch(t){case sE:return $R(e);case JR:case eE:return new r(+e);case uE:return XR(e,n);case lE:case cE:case fE:case dE:case hE:case mE:case pE:case gE:case bE:return ZR(e,n);case tE:return new r;case nE:case aE:return new r(e);case rE:return QR(e);case iE:return new r;case oE:return KR(e)}}m_.exports=yE});var b_=y((Ej,g_)=>{var vE=$a(),xE=wt(),_E="[object Map]";function wE(e){return xE(e)&&vE(e)==_E}g_.exports=wE});var __=y((Lj,x_)=>{var SE=b_(),TE=ir(),y_=Pa(),v_=y_&&y_.isMap,kE=v_?TE(v_):SE;x_.exports=kE});var S_=y((Ij,w_)=>{var ME=$a(),CE=wt(),AE="[object Set]";function PE(e){return CE(e)&&ME(e)==AE}w_.exports=PE});var C_=y((Dj,M_)=>{var OE=S_(),qE=ir(),T_=Pa(),k_=T_&&T_.isSet,RE=k_?qE(k_):OE;M_.exports=RE});var R_=y((Fj,q_)=>{var EE=_a(),LE=Gx(),IE=No(),DE=$x(),FE=Qx(),NE=ll(),BE=dl(),zE=Zx(),WE=t_(),YE=Pf(),UE=nd(),jE=$a(),HE=i_(),GE=p_(),VE=ml(),$E=at(),XE=ka(),QE=__(),KE=Wt(),ZE=C_(),JE=Di(),eL=$r(),tL=1,nL=2,rL=4,A_="[object Arguments]",iL="[object Array]",aL="[object Boolean]",oL="[object Date]",sL="[object Error]",P_="[object Function]",uL="[object GeneratorFunction]",lL="[object Map]",cL="[object Number]",O_="[object Object]",fL="[object RegExp]",dL="[object Set]",hL="[object String]",mL="[object Symbol]",pL="[object WeakMap]",gL="[object ArrayBuffer]",bL="[object DataView]",yL="[object Float32Array]",vL="[object Float64Array]",xL="[object Int8Array]",_L="[object Int16Array]",wL="[object Int32Array]",SL="[object Uint8Array]",TL="[object Uint8ClampedArray]",kL="[object Uint16Array]",ML="[object Uint32Array]",we={};we[A_]=we[iL]=we[gL]=we[bL]=we[aL]=we[oL]=we[yL]=we[vL]=we[xL]=we[_L]=we[wL]=we[lL]=we[cL]=we[O_]=we[fL]=we[dL]=we[hL]=we[mL]=we[SL]=we[TL]=we[kL]=we[ML]=!0;we[sL]=we[P_]=we[pL]=!1;function gu(e,t,n,r,i,a){var o,s=t&tL,l=t&nL,u=t&rL;if(n&&(o=i?n(e,r,i,a):n(e)),o!==void 0)return o;if(!KE(e))return e;var f=$E(e);if(f){if(o=HE(e),!s)return BE(e,o)}else{var d=jE(e),c=d==P_||d==uL;if(XE(e))return NE(e,s);if(d==O_||d==A_||c&&!i){if(o=l||c?{}:VE(e),!s)return l?WE(e,FE(o,e)):zE(e,DE(o,e))}else{if(!we[d])return i?e:{};o=GE(e,d,s)}}a||(a=new EE);var h=a.get(e);if(h)return h;a.set(e,o),ZE(e)?e.forEach(function(b){o.add(gu(b,t,n,b,e,a))}):QE(e)&&e.forEach(function(b,g){o.set(g,gu(b,t,n,g,e,a))});var m=u?l?UE:YE:l?eL:JE,p=f?void 0:m(e);return LE(p||e,function(b,g){p&&(g=b,b=e[g]),IE(o,g,gu(b,t,n,g,e,a))}),o}q_.exports=gu});var L_=y((Nj,E_)=>{function CL(e,t,n){var r=-1,i=e.length;t<0&&(t=-t>i?0:i+t),n=n>i?i:n,n<0&&(n+=i),i=t>n?0:n-t>>>0,t>>>=0;for(var a=Array(i);++r<i;)a[r]=e[r+t];return a}E_.exports=CL});var D_=y((Bj,I_)=>{var AL=Xr(),PL=L_();function OL(e,t){return t.length<2?e:AL(e,PL(t,0,-1))}I_.exports=OL});var B_=y((zj,N_)=>{var qL=or(),RL=ou(),EL=D_(),F_=sr(),LL=Object.prototype,IL=LL.hasOwnProperty;function DL(e,t){t=qL(t,e);var n=-1,r=t.length;if(!r)return!0;for(;++n<r;){var i=F_(t[n]);if(i==="__proto__"&&!IL.call(e,"__proto__")||(i==="constructor"||i==="prototype")&&n<r-1)return!1}var a=EL(e,t);return a==null||delete a[F_(RL(t))]}N_.exports=DL});var W_=y((Wj,z_)=>{var FL=Ma();function NL(e){return FL(e)?void 0:e}z_.exports=NL});var U_=y((Yj,Y_)=>{var BL=Ea(),zL=R_(),WL=B_(),YL=or(),UL=ar(),jL=W_(),HL=Sf(),GL=nd(),VL=1,$L=2,XL=4,QL=HL(function(e,t){var n={};if(e==null)return n;var r=!1;t=BL(t,function(a){return a=YL(a,e),r||(r=a.length>1),a}),UL(e,GL(e),n),r&&(n=zL(n,VL|$L|XL,jL));for(var i=t.length;i--;)WL(n,t[i]);return n});Y_.exports=QL});var lD={};q8(lD,{DailyBars:()=>uD,Distribution:()=>sD,ProgressBar:()=>b8,StatRow:()=>y8});var oo=W(Be(),1);var te=W(Be(),1);var Rx=W(Be(),1),tt=W(Be(),1);var K=W(Be(),1);var Ae=W(Be(),1);var Td=Object.defineProperty,kd=(e,t)=>{let n={};for(var r in e)Td(n,r,{get:e[r],enumerable:!0});return t||Td(n,Symbol.toStringTag,{value:"Module"}),n};var Au=Qi(),G=e=>Xi(e,Au),Pu=Qi();G.write=e=>Xi(e,Pu);var co=Qi();G.onStart=e=>Xi(e,co);var Ou=Qi();G.onFrame=e=>Xi(e,Ou);var qu=Qi();G.onFinish=e=>Xi(e,qu);var qr=[];G.setTimeout=(e,t)=>{let n=G.now()+t,r=()=>{let a=qr.findIndex(o=>o.cancel==r);~a&&qr.splice(a,1),un-=~a?1:0},i={time:n,handler:e,cancel:r};return qr.splice(Md(n),0,i),un+=1,Cd(),i};var Md=e=>~(~qr.findIndex(t=>t.time>e)||~qr.length);G.cancel=e=>{co.delete(e),Ou.delete(e),qu.delete(e),Au.delete(e),Pu.delete(e)};G.sync=e=>{Cu=!0,G.batchedUpdates(e),Cu=!1};G.throttle=e=>{let t;function n(){try{e(...t)}finally{t=null}}function r(...i){t=i,G.onStart(n)}return r.handler=e,r.cancel=()=>{co.delete(n),t=null},r};var Ru=typeof window<"u"?window.requestAnimationFrame:()=>{};G.use=e=>Ru=e;G.now=typeof performance<"u"?()=>performance.now():Date.now;G.batchedUpdates=e=>e();G.catch=console.error;G.frameLoop="always";G.onDemand=()=>{};G.advance=()=>{G.frameLoop!=="demand"?console.warn("Cannot call the manual advancement of rafz whilst frameLoop is not set as demand"):Pd()};var Cn=-1,un=0,Cu=!1;function Xi(e,t){Cu?(t.delete(e),e(0)):(t.add(e),Cd(),G.frameLoop==="demand"&&G.onDemand())}function Cd(){Cn<0&&(Cn=0,G.frameLoop!=="demand"&&Ru(Ad))}function E8(){Cn=-1}function Ad(){~Cn&&(Ru(Ad),G.batchedUpdates(Pd))}function Pd(){let e=Cn;Cn=G.now();let t=Md(Cn);if(t&&(Od(qr.splice(0,t),n=>n.handler()),un-=t),!un){E8();return}co.flush(),Au.flush(e?Math.min(64,Cn-e):16.667),Ou.flush(),Pu.flush(),qu.flush(),G.frameLoop==="demand"&&un>0&&G.onDemand()}function Qi(){let e=new Set,t=e;return{add(n){un+=t==e&&!e.has(n)?1:0,e.add(n)},delete(n){return un-=t==e&&e.has(n)?1:0,e.delete(n)},flush(n){t.size&&(e=new Set,un-=t.size,Od(t,r=>r(n)&&e.add(r)),un+=e.size,t=e)}}}function Od(e,t){e.forEach(n=>{try{t(n)}catch(r){G.catch(r)}})}var Ft=W(Be(),1);function bo(){}var Wd=(e,t,n)=>Object.defineProperty(e,t,{value:n,writable:!0,configurable:!0}),P={arr:Array.isArray,obj:e=>!!e&&e.constructor.name==="Object",fun:(e=>typeof e=="function"),str:e=>typeof e=="string",num:e=>typeof e=="number",und:e=>e===void 0};function Gt(e,t){if(P.arr(e)){if(!P.arr(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(e[n]!==t[n])return!1;return!0}return e===t}var V=(e,t)=>e.forEach(t);function xt(e,t,n){if(P.arr(e)){for(let r=0;r<e.length;r++)t.call(n,e[r],`${r}`);return}for(let r in e)e.hasOwnProperty(r)&&t.call(n,e[r],r)}var Je=e=>P.und(e)?[]:P.arr(e)?e:[e];function Lr(e,t){if(e.size){let n=Array.from(e);e.clear(),V(n,t)}}var Ir=(e,...t)=>Lr(e,n=>n(...t)),Nu=()=>typeof window>"u"||!window.navigator||/ServerSideRendering|^Deno\//.test(window.navigator.userAgent),Ct=kd({assign:()=>L8,colors:()=>An,createStringInterpolator:()=>Bu,skipAnimation:()=>Ud,to:()=>Yd,willAdvance:()=>zu}),Bu,Yd,An=null,Ud=!1,zu=bo,L8=e=>{e.to&&(Yd=e.to),e.now&&(G.now=e.now),e.colors!==void 0&&(An=e.colors),e.skipAnimation!=null&&(Ud=e.skipAnimation),e.createStringInterpolator&&(Bu=e.createStringInterpolator),e.requestAnimationFrame&&G.use(e.requestAnimationFrame),e.batchedUpdates&&(G.batchedUpdates=e.batchedUpdates),e.willAdvance&&(zu=e.willAdvance),e.frameLoop&&(G.frameLoop=e.frameLoop),e.onDemand&&(G.onDemand=e.onDemand)},Ki=new Set,Mt=[],Eu=[],mo=0,Dr={get idle(){return!Ki.size&&!Mt.length},start(e){mo>e.priority?(Ki.add(e),G.onStart(I8)):(jd(e),G(Du))},advance:Du,sort(e){if(mo)G.onFrame(()=>Dr.sort(e));else{let t=Mt.indexOf(e);~t&&(Mt.splice(t,1),Hd(e))}},clear(){Mt=[],Ki.clear()}};function I8(){Ki.forEach(jd),Ki.clear(),G(Du)}function jd(e){Mt.includes(e)||Hd(e)}function Hd(e){Mt.splice(D8(Mt,t=>t.priority>e.priority),0,e)}function Du(e){let t=Eu;for(let n=0;n<Mt.length;n++){let r=Mt[n];mo=r.priority,r.idle||(zu(r),r.advance(e),r.idle||t.push(r))}return mo=0,Eu=Mt,Eu.length=0,Mt=t,Mt.length>0}function D8(e,t){let n=e.findIndex(t);return n<0?e.length:n}var F8=(e,t,n)=>Math.min(Math.max(n,e),t),Gd={transparent:0,aliceblue:4042850303,antiquewhite:4209760255,aqua:16777215,aquamarine:2147472639,azure:4043309055,beige:4126530815,bisque:4293182719,black:255,blanchedalmond:4293643775,blue:65535,blueviolet:2318131967,brown:2771004159,burlywood:3736635391,burntsienna:3934150143,cadetblue:1604231423,chartreuse:2147418367,chocolate:3530104575,coral:4286533887,cornflowerblue:1687547391,cornsilk:4294499583,crimson:3692313855,cyan:16777215,darkblue:35839,darkcyan:9145343,darkgoldenrod:3095792639,darkgray:2846468607,darkgreen:6553855,darkgrey:2846468607,darkkhaki:3182914559,darkmagenta:2332068863,darkolivegreen:1433087999,darkorange:4287365375,darkorchid:2570243327,darkred:2332033279,darksalmon:3918953215,darkseagreen:2411499519,darkslateblue:1211993087,darkslategray:793726975,darkslategrey:793726975,darkturquoise:13554175,darkviolet:2483082239,deeppink:4279538687,deepskyblue:12582911,dimgray:1768516095,dimgrey:1768516095,dodgerblue:512819199,firebrick:2988581631,floralwhite:4294635775,forestgreen:579543807,fuchsia:4278255615,gainsboro:3705462015,ghostwhite:4177068031,gold:4292280575,goldenrod:3668254975,gray:2155905279,green:8388863,greenyellow:2919182335,grey:2155905279,honeydew:4043305215,hotpink:4285117695,indianred:3445382399,indigo:1258324735,ivory:4294963455,khaki:4041641215,lavender:3873897215,lavenderblush:4293981695,lawngreen:2096890111,lemonchiffon:4294626815,lightblue:2916673279,lightcoral:4034953471,lightcyan:3774873599,lightgoldenrodyellow:4210742015,lightgray:3553874943,lightgreen:2431553791,lightgrey:3553874943,lightpink:4290167295,lightsalmon:4288707327,lightseagreen:548580095,lightskyblue:2278488831,lightslategray:2005441023,lightslategrey:2005441023,lightsteelblue:2965692159,lightyellow:4294959359,lime:16711935,limegreen:852308735,linen:4210091775,magenta:4278255615,maroon:2147483903,mediumaquamarine:1724754687,mediumblue:52735,mediumorchid:3126187007,mediumpurple:2473647103,mediumseagreen:1018393087,mediumslateblue:2070474495,mediumspringgreen:16423679,mediumturquoise:1221709055,mediumvioletred:3340076543,midnightblue:421097727,mintcream:4127193855,mistyrose:4293190143,moccasin:4293178879,navajowhite:4292783615,navy:33023,oldlace:4260751103,olive:2155872511,olivedrab:1804477439,orange:4289003775,orangered:4282712319,orchid:3664828159,palegoldenrod:4008225535,palegreen:2566625535,paleturquoise:2951671551,palevioletred:3681588223,papayawhip:4293907967,peachpuff:4292524543,peru:3448061951,pink:4290825215,plum:3718307327,powderblue:2967529215,purple:2147516671,rebeccapurple:1714657791,red:4278190335,rosybrown:3163525119,royalblue:1097458175,saddlebrown:2336560127,salmon:4202722047,sandybrown:4104413439,seagreen:780883967,seashell:4294307583,sienna:2689740287,silver:3233857791,skyblue:2278484991,slateblue:1784335871,slategray:1887473919,slategrey:1887473919,snow:4294638335,springgreen:16744447,steelblue:1182971135,tan:3535047935,teal:8421631,thistle:3636451583,tomato:4284696575,turquoise:1088475391,violet:4001558271,wheat:4125012991,white:4294967295,whitesmoke:4126537215,yellow:4294902015,yellowgreen:2597139199},Ht="[-+]?\\d*\\.?\\d+",po="[-+]?\\d*\\.?\\d+%";function yo(...e){return"\\(\\s*("+e.join(")\\s*,\\s*(")+")\\s*\\)"}var N8=new RegExp("rgb"+yo(Ht,Ht,Ht)),B8=new RegExp("rgba"+yo(Ht,Ht,Ht,Ht)),z8=new RegExp("hsl"+yo(Ht,po,po)),W8=new RegExp("hsla"+yo(Ht,po,po,Ht)),Y8=/^#([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})$/,U8=/^#([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})$/,j8=/^#([0-9a-fA-F]{6})$/,H8=/^#([0-9a-fA-F]{8})$/;function G8(e){let t;return typeof e=="number"?e>>>0===e&&e>=0&&e<=4294967295?e:null:(t=j8.exec(e))?parseInt(t[1]+"ff",16)>>>0:An&&An[e]!==void 0?An[e]:(t=N8.exec(e))?(Rr(t[1])<<24|Rr(t[2])<<16|Rr(t[3])<<8|255)>>>0:(t=B8.exec(e))?(Rr(t[1])<<24|Rr(t[2])<<16|Rr(t[3])<<8|Ed(t[4]))>>>0:(t=Y8.exec(e))?parseInt(t[1]+t[1]+t[2]+t[2]+t[3]+t[3]+"ff",16)>>>0:(t=H8.exec(e))?parseInt(t[1],16)>>>0:(t=U8.exec(e))?parseInt(t[1]+t[1]+t[2]+t[2]+t[3]+t[3]+t[4]+t[4],16)>>>0:(t=z8.exec(e))?(qd(Rd(t[1]),fo(t[2]),fo(t[3]))|255)>>>0:(t=W8.exec(e))?(qd(Rd(t[1]),fo(t[2]),fo(t[3]))|Ed(t[4]))>>>0:null}function Lu(e,t,n){return n<0&&(n+=1),n>1&&(n-=1),n<1/6?e+(t-e)*6*n:n<1/2?t:n<2/3?e+(t-e)*(2/3-n)*6:e}function qd(e,t,n){let r=n<.5?n*(1+t):n+t-n*t,i=2*n-r,a=Lu(i,r,e+1/3),o=Lu(i,r,e),s=Lu(i,r,e-1/3);return Math.round(a*255)<<24|Math.round(o*255)<<16|Math.round(s*255)<<8}function Rr(e){let t=parseInt(e,10);return t<0?0:t>255?255:t}function Rd(e){return(parseFloat(e)%360+360)%360/360}function Ed(e){let t=parseFloat(e);return t<0?0:t>1?255:Math.round(t*255)}function fo(e){let t=parseFloat(e);return t<0?0:t>100?1:t/100}function Ld(e){let t=G8(e);return t===null?e:(t=t||0,`rgba(${(t&4278190080)>>>24}, ${(t&16711680)>>>16}, ${(t&65280)>>>8}, ${(t&255)/255})`)}var Pn=(e,t,n)=>{if(P.fun(e))return e;if(P.arr(e))return Pn({range:e,output:t,extrapolate:n});if(P.str(e.output[0]))return Bu(e);let r=e,i=r.output,a=r.range||[0,1],o=r.extrapolateLeft||r.extrapolate||"extend",s=r.extrapolateRight||r.extrapolate||"extend",l=r.easing||(u=>u);return u=>{let f=$8(u,a);return V8(u,a[f],a[f+1],i[f],i[f+1],l,o,s,r.map)}};function V8(e,t,n,r,i,a,o,s,l){let u=l?l(e):e;if(u<t){if(o==="identity")return u;o==="clamp"&&(u=t)}if(u>n){if(s==="identity")return u;s==="clamp"&&(u=n)}return r===i?r:t===n?e<=t?r:i:(t===-1/0?u=-u:n===1/0?u=u-t:u=(u-t)/(n-t),u=a(u),r===-1/0?u=-u:i===1/0?u=u+r:u=u*(i-r)+r,u)}function $8(e,t){for(var n=1;n<t.length-1&&!(t[n]>=e);++n);return n-1}var X8=(e,t="end")=>n=>{n=t==="end"?Math.min(n,.999):Math.max(n,.001);let r=n*e;return F8(0,1,(t==="end"?Math.floor(r):Math.ceil(r))/e)},Fu=1.70158,Id=Fu*1.525,Dd=2.70158,Fd=2*Math.PI/3,Nd=2*Math.PI/4.5,ho=e=>e<1/2.75?7.5625*e*e:e<2/2.75?7.5625*(e-=1.5/2.75)*e+.75:e<2.5/2.75?7.5625*(e-=2.25/2.75)*e+.9375:7.5625*(e-=2.625/2.75)*e+.984375,Wu={linear:e=>e,easeInQuad:e=>e*e,easeOutQuad:e=>1-(1-e)*(1-e),easeInOutQuad:e=>e<.5?2*e*e:1-Math.pow(-2*e+2,2)/2,easeInCubic:e=>e*e*e,easeOutCubic:e=>1-Math.pow(1-e,3),easeInOutCubic:e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,easeInQuart:e=>e*e*e*e,easeOutQuart:e=>1-Math.pow(1-e,4),easeInOutQuart:e=>e<.5?8*e*e*e*e:1-Math.pow(-2*e+2,4)/2,easeInQuint:e=>e*e*e*e*e,easeOutQuint:e=>1-Math.pow(1-e,5),easeInOutQuint:e=>e<.5?16*e*e*e*e*e:1-Math.pow(-2*e+2,5)/2,easeInSine:e=>1-Math.cos(e*Math.PI/2),easeOutSine:e=>Math.sin(e*Math.PI/2),easeInOutSine:e=>-(Math.cos(Math.PI*e)-1)/2,easeInExpo:e=>e===0?0:Math.pow(2,10*e-10),easeOutExpo:e=>e===1?1:1-Math.pow(2,-10*e),easeInOutExpo:e=>e===0?0:e===1?1:e<.5?Math.pow(2,20*e-10)/2:(2-Math.pow(2,-20*e+10))/2,easeInCirc:e=>1-Math.sqrt(1-Math.pow(e,2)),easeOutCirc:e=>Math.sqrt(1-Math.pow(e-1,2)),easeInOutCirc:e=>e<.5?(1-Math.sqrt(1-Math.pow(2*e,2)))/2:(Math.sqrt(1-Math.pow(-2*e+2,2))+1)/2,easeInBack:e=>Dd*e*e*e-Fu*e*e,easeOutBack:e=>1+Dd*Math.pow(e-1,3)+Fu*Math.pow(e-1,2),easeInOutBack:e=>e<.5?Math.pow(2*e,2)*(3.5949095*2*e-Id)/2:(Math.pow(2*e-2,2)*(3.5949095*(e*2-2)+Id)+2)/2,easeInElastic:e=>e===0?0:e===1?1:-Math.pow(2,10*e-10)*Math.sin((e*10-10.75)*Fd),easeOutElastic:e=>e===0?0:e===1?1:Math.pow(2,-10*e)*Math.sin((e*10-.75)*Fd)+1,easeInOutElastic:e=>e===0?0:e===1?1:e<.5?-(Math.pow(2,20*e-10)*Math.sin((20*e-11.125)*Nd))/2:Math.pow(2,-20*e+10)*Math.sin((20*e-11.125)*Nd)/2+1,easeInBounce:e=>1-ho(1-e),easeOutBounce:ho,easeInOutBounce:e=>e<.5?(1-ho(1-2*e))/2:(1+ho(2*e-1))/2,steps:X8},Zi=Symbol.for("FluidValue.get"),Er=Symbol.for("FluidValue.observers"),lt=e=>!!(e&&e[Zi]),et=e=>e&&e[Zi]?e[Zi]():e,Yu=e=>e[Er]||null;function Q8(e,t){e.eventObserved?e.eventObserved(t):e(t)}function er(e,t){let n=e[Er];n&&n.forEach(r=>{Q8(r,t)})}var vo=class{constructor(e){if(!e&&!(e=this.get))throw Error("Unknown getter");K8(this,e)}},K8=(e,t)=>Vd(e,Zi,t);function ln(e,t){if(e[Zi]){let n=e[Er];n||Vd(e,Er,n=new Set),n.has(t)||(n.add(t),e.observerAdded&&e.observerAdded(n.size,t))}return t}function On(e,t){let n=e[Er];if(n&&n.has(t)){let r=n.size-1;r?n.delete(t):e[Er]=null,e.observerRemoved&&e.observerRemoved(r,t)}}var Vd=(e,t,n)=>Object.defineProperty(e,t,{value:n,writable:!0,configurable:!0}),go=/[+\-]?(?:0|[1-9]\d*)(?:\.\d*)?(?:[eE][+\-]?\d+)?/g,Z8=/(#(?:[0-9a-f]{2}){2,4}|(#[0-9a-f]{3})|(rgb|hsl)a?\((-?\d+%?[,\s]+){2,3}\s*[\d\.]+%?\))/gi,Bd=new RegExp(`(${go.source})(%|[a-z]+)`,"i"),J8=/rgba\(([0-9\.-]+), ([0-9\.-]+), ([0-9\.-]+), ([0-9\.-]+)\)/gi,xo=/var\((--[a-zA-Z0-9-_]+),? ?([a-zA-Z0-9 ()%#.,-]+)?\)/,$d=e=>{let[t,n]=e5(e);if(!t||Nu())return e;let r=window.getComputedStyle(document.documentElement).getPropertyValue(t);if(r)return r.trim();if(n&&n.startsWith("--")){let i=window.getComputedStyle(document.documentElement).getPropertyValue(n);return i||e}else{if(n&&xo.test(n))return $d(n);if(n)return n}return e},e5=e=>{let t=xo.exec(e);if(!t)return[,];let[,n,r]=t;return[n,r]},Iu,t5=(e,t,n,r,i)=>`rgba(${Math.round(t)}, ${Math.round(n)}, ${Math.round(r)}, ${i})`,zd=e=>e.match(go)??[],_o=e=>{Iu||(Iu=An?new RegExp(`(${Object.keys(An).join("|")})(?!\\w)`,"g"):/^\b$/);let t=e.output.map(s=>et(s).replace(xo,$d).replace(Z8,Ld).replace(Iu,Ld)),n=t.map(s=>zd(s).map(Number)),r=n[0].map((s,l)=>n.map(u=>{if(!(l in u))throw Error('The arity of each "output" value must be equal');return u[l]})).map(s=>Pn({...e,output:s})),i=e.range||[0,1],a=t.map(s=>zd(s)),o=a[0].map((s,l)=>{let u=a.map(f=>{let d=f[l],c=d.indexOf(".");return c===-1?0:d.length-c-1});return u.every(f=>f===u[0])&&u[0]>0?u[0]:null});return s=>{let l=i.indexOf(s);if(l!==-1)return t[l];let u=!Bd.test(t[0])&&t.find(d=>Bd.test(d))?.replace(go,""),f=0;return t[0].replace(go,()=>{let d=f++,c=r[d](s),h=o[d];return`${h!=null?c.toFixed(h):c}${u||""}`}).replace(J8,t5)}},Uu="react-spring: ",Xd=e=>{let t=e,n=!1;if(typeof t!="function")throw new TypeError(`${Uu}once requires a function parameter`);return(...r)=>{n||(t(...r),n=!0)}},n5=Xd(console.warn);function Qd(){n5(`${Uu}The "interpolate" function is deprecated in v9 (use "to" instead)`)}var r5=Xd(console.warn);function Kd(){r5(`${Uu}Directly calling start instead of using the api object is deprecated in v9 (use ".start" instead), this will be removed in later 0.X.0 versions`)}function Fr(e){return P.str(e)&&(e[0]=="#"||/\d/.test(e)||!Nu()&&xo.test(e)||e in(An||{}))}var Vt=Nu()?Ft.useEffect:Ft.useLayoutEffect,i5=()=>{let e=(0,Ft.useRef)(!1);return Vt(()=>(e.current=!0,()=>{e.current=!1}),[]),e};function Ji(){let e=(0,Ft.useState)()[1],t=i5();return()=>{t.current&&e(Math.random())}}var ea=e=>(0,Ft.useEffect)(e,a5),a5=[];function wo(e){let t=(0,Ft.useRef)(void 0);return(0,Ft.useEffect)(()=>{t.current=e}),t.current}var fn=W(Be(),1),Ge=W(Be(),1);var nh=W(Be(),1),cn=W(Be(),1),ta=Symbol.for("Animated:node"),o5=e=>!!e&&e[ta]===e,Nt=e=>e&&e[ta],To=(e,t)=>Wd(e,ta,t),na=e=>e&&e[ta]&&e[ta].getPayload(),rh=class{constructor(){To(this,this)}getPayload(){return this.payload||[]}},ra=class ih extends rh{constructor(t){super(),this._value=t,this.done=!0,this.durationProgress=0,P.num(this._value)&&(this.lastPosition=this._value)}static create(t){return new ih(t)}getPayload(){return[this]}getValue(){return this._value}setValue(t,n){return P.num(t)&&(this.lastPosition=t,n&&(t=Math.round(t/n)*n,this.done&&(this.lastPosition=t))),this._value===t?!1:(this._value=t,!0)}reset(){let{done:t}=this;this.done=!1,P.num(this._value)&&(this.elapsedTime=0,this.durationProgress=0,this.lastPosition=this._value,t&&(this.lastVelocity=null),this.v0=null)}},ia=class ah extends ra{constructor(t){super(0),this._string=null,this._toString=Pn({output:[t,t]})}static create(t){return new ah(t)}getValue(){let t=this._string;return t??(this._string=this._toString(this._value))}setValue(t){if(P.str(t)){if(t==this._string)return!1;this._string=t,this._value=1}else if(super.setValue(t))this._string=null;else return!1;return!0}reset(t){t&&(this._toString=Pn({output:[this.getValue(),t]})),this._value=0,super.reset()}},So={dependencies:null},aa=class extends rh{constructor(e){super(),this.source=e,this.setValue(e)}getValue(e){let t={};return xt(this.source,(n,r)=>{o5(n)?t[r]=n.getValue(e):lt(n)?t[r]=et(n):e||(t[r]=n)}),t}setValue(e){this.source=e,this.payload=this._makePayload(e)}reset(){this.payload&&V(this.payload,e=>e.reset())}_makePayload(e){if(e){let t=new Set;return xt(e,this._addToPayload,t),Array.from(t)}}_addToPayload(e){So.dependencies&&lt(e)&&So.dependencies.add(e);let t=na(e);t&&V(t,n=>this.add(n))}},s5=class oh extends aa{constructor(t){super(t)}static create(t){return new oh(t)}getValue(){return this.source.map(t=>t.getValue())}setValue(t){let n=this.getPayload();return t.length==n.length?n.map((r,i)=>r.setValue(t[i])).some(Boolean):(super.setValue(t.map(u5)),!0)}};function u5(e){return(Fr(e)?ia:ra).create(e)}function ko(e){let t=Nt(e);return t?t.constructor:P.arr(e)?s5:Fr(e)?ia:ra}var Zd=(e,t)=>{let n=!P.fun(e)||e.prototype&&e.prototype.isReactComponent;return(0,cn.forwardRef)((r,i)=>{let a=(0,cn.useRef)(null),o=n&&(0,cn.useCallback)(m=>{a.current=f5(i,m)},[i]),[s,l]=c5(r,t),u=Ji(),f=()=>{let m=a.current;n&&!m||(m?t.applyAnimatedValues(m,s.getValue(!0)):!1)===!1&&u()},d=new l5(f,l),c=(0,cn.useRef)(void 0);Vt(()=>(c.current=d,V(l,m=>ln(m,d)),()=>{c.current&&(V(c.current.deps,m=>On(m,c.current)),G.cancel(c.current.update))})),(0,cn.useEffect)(f,[]),ea(()=>()=>{let m=c.current;V(m.deps,p=>On(p,m))});let h=t.getComponentProps(s.getValue());return nh.createElement(e,{...h,ref:o})})},l5=class{constructor(e,t){this.update=e,this.deps=t}eventObserved(e){e.type=="change"&&G.write(this.update)}};function c5(e,t){let n=new Set;return So.dependencies=n,e.style&&(e={...e,style:t.createAnimatedStyle(e.style)}),e=new aa(e),So.dependencies=null,[e,n]}function f5(e,t){return e&&(P.fun(e)?e(t):e.current=t),t}var Jd=Symbol.for("AnimatedComponent"),eh=new WeakMap,sh=(e,{applyAnimatedValues:t=()=>!1,createAnimatedStyle:n=i=>new aa(i),getComponentProps:r=i=>i}={})=>{let i={applyAnimatedValues:t,createAnimatedStyle:n,getComponentProps:r},a=o=>{let s=th(o)||"Anonymous";if(P.str(o))o=a[o]||(a[o]=Zd(o,i));else{let l=o[Jd]??eh.get(o);if(!l){l=Zd(o,i);try{o[Jd]=l}catch{}eh.set(o,l)}o=l}return o.displayName=`Animated(${s})`,o};return xt(e,(o,s)=>{P.arr(e)&&(s=th(o)),a[s]=a(o)}),{animated:a}},th=e=>P.str(e)?e:e&&P.str(e.displayName)?e.displayName:P.fun(e)&&e.name||null;function mt(e,...t){return P.fun(e)?e(...t):e}var la=(e,t)=>e===!0||!!(t&&e&&(P.fun(e)?e(t):Je(e).includes(t))),bh=(e,t)=>P.obj(e)?t&&e[t]:e,yh=(e,t)=>e.default===!0?e[t]:e.default?e.default[t]:void 0,d5=e=>e,Mo=(e,t=d5)=>{let n=h5;e.default&&e.default!==!0&&(e=e.default,n=Object.keys(e));let r={};for(let i of n){let a=t(e[i],i);P.und(a)||(r[i]=a)}return r},h5=["config","onProps","onStart","onChange","onPause","onResume","onRest"],m5={config:1,from:1,to:1,ref:1,loop:1,reset:1,pause:1,cancel:1,reverse:1,immediate:1,default:1,delay:1,onProps:1,onStart:1,onChange:1,onPause:1,onResume:1,onRest:1,onResolve:1,items:1,trail:1,sort:1,expires:1,initial:1,enter:1,update:1,leave:1,children:1,onDestroyed:1,keys:1,callId:1,parentId:1};function p5(e){let t={},n=0;if(xt(e,(r,i)=>{m5[i]||(t[i]=r,n++)}),n)return t}function Zu(e){let t=p5(e);if(t){let n={to:t};return xt(e,(r,i)=>i in t||(n[i]=r)),n}return{...e}}function ca(e){let t=et(e);return P.arr(t)?t.map(ca):Fr(t)?Ct.createStringInterpolator({range:[0,1],output:[t,t]})(1):t}function vh(e){for(let t in e)return!0;return!1}function Gu(e){return P.fun(e)||P.arr(e)&&P.obj(e[0])}function Vu(e,t){e.ref?.delete(e),t?.delete(e)}function xh(e,t){t&&e.ref!==t&&(e.ref?.delete(e),t.add(e),e.ref=t)}var Ju={default:{tension:170,friction:26},gentle:{tension:120,friction:14},wobbly:{tension:180,friction:12},stiff:{tension:210,friction:20},slow:{tension:280,friction:60},molasses:{tension:280,friction:120}},$u={...Ju.default,mass:1,damping:1,easing:Wu.linear,clamp:!1},g5=class{constructor(){this.velocity=0,Object.assign(this,$u)}};function b5(e,t,n){n&&(n={...n},uh(n,t),t={...n,...t}),uh(e,t),Object.assign(e,t);for(let o in $u)e[o]==null&&(e[o]=$u[o]);let{frequency:r,damping:i}=e,{mass:a}=e;return P.und(r)||(r<.01&&(r=.01),i<0&&(i=0),e.tension=Math.pow(2*Math.PI/r,2)*a,e.friction=4*Math.PI*i*a/r),e}function uh(e,t){if(!P.und(t.decay))e.duration=void 0;else{let n=!P.und(t.tension)||!P.und(t.friction);(n||!P.und(t.frequency)||!P.und(t.damping)||!P.und(t.mass))&&(e.duration=void 0,e.decay=void 0),n&&(e.frequency=void 0)}}var lh=[],y5=class{constructor(){this.changed=!1,this.values=lh,this.toValues=null,this.fromValues=lh,this.config=new g5,this.immediate=!1}};function _h(e,{key:t,props:n,defaultProps:r,state:i,actions:a}){return new Promise((o,s)=>{let l,u,f=la(n.cancel??r?.cancel,t);if(f)h();else{P.und(n.pause)||(i.paused=la(n.pause,t));let m=r?.pause;m!==!0&&(m=i.paused||la(m,t)),l=mt(n.delay||0,t),m?(i.resumeQueue.add(c),a.pause()):(a.resume(),c())}function d(){i.resumeQueue.add(c),i.timeouts.delete(u),u.cancel(),l=u.time-G.now()}function c(){l>0&&!Ct.skipAnimation?(i.delayed=!0,u=G.setTimeout(h,l),i.pauseQueue.add(d),i.timeouts.add(u)):h()}function h(){i.delayed&&(i.delayed=!1),i.pauseQueue.delete(d),i.timeouts.delete(u),e<=(i.cancelId||0)&&(f=!0);try{a.start({...n,callId:e,cancel:f},o)}catch(m){s(m)}}})}var el=(e,t)=>t.length==1?t[0]:t.some(n=>n.cancelled)?Nr(e.get()):t.every(n=>n.noop)?wh(e.get()):Bt(e.get(),t.every(n=>n.finished)),wh=e=>({value:e,noop:!0,finished:!0,cancelled:!1}),Bt=(e,t,n=!1)=>({value:e,finished:t,cancelled:n}),Nr=e=>({value:e,cancelled:!0,finished:!1});function Sh(e,t,n,r){let{callId:i,parentId:a,onRest:o}=t,{asyncTo:s,promise:l}=n;return!a&&e===s&&!t.reset?l:n.promise=(async()=>{n.asyncId=i,n.asyncTo=e;let u=Mo(t,(x,v)=>v==="onRest"?void 0:x),f,d,c=new Promise((x,v)=>(f=x,d=v)),h=x=>{let v=i<=(n.cancelId||0)&&Nr(r)||i!==n.asyncId&&Bt(r,!1);if(v)throw x.result=v,d(x),x},m=0,p=1024,b=(x,v)=>{let _=new ch,S=new fh;return(async()=>{h(_);let w=P.obj(x)?{...x}:{...v,to:x};if(w.parentId=i,xt(u,(R,O)=>{P.und(w[O])&&(w[O]=R)}),Ct.skipAnimation){if(++m>p)throw Co(n),S.result=Bt(r,!1),d(S),S;return w.immediate=!0,await r.start(w)}let C=await r.start(w);return h(_),n.paused&&await new Promise(R=>{n.resumeQueue.add(R)}),C})()},g;try{let x;P.arr(e)?x=(async v=>{for(let _ of v)await b(_)})(e):x=Promise.resolve(e(b,r.stop.bind(r))),await Promise.all([x.then(f),c]),g=Bt(r.get(),!0,!1)}catch(x){if(x instanceof ch)g=x.result;else if(x instanceof fh)g=x.result;else throw x}finally{i==n.asyncId&&(n.asyncId=a,n.asyncTo=a?s:void 0,n.promise=a?l:void 0)}return P.fun(o)&&G.batchedUpdates(()=>{o(g,r,r.item)}),g})()}function Co(e,t){Lr(e.timeouts,n=>n.cancel()),e.pauseQueue.clear(),e.resumeQueue.clear(),e.asyncId=e.asyncTo=e.promise=void 0,t&&(e.cancelId=t)}var ch=class extends Error{constructor(){super("An async animation has been interrupted. You see this error because you forgot to use `await` or `.catch(...)` on its returned promise.")}},fh=class extends Error{constructor(){super("SkipAnimationSignal")}},Xu=e=>e instanceof tl,v5=1,tl=class extends vo{constructor(...e){super(...e),this.id=v5++,this._priority=0}get priority(){return this._priority}set priority(e){this._priority!=e&&(this._priority=e,this._onPriorityChange(e))}get(){let e=Nt(this);return e&&e.getValue()}to(...e){return Ct.to(this,e)}interpolate(...e){return Qd(),Ct.to(this,e)}toJSON(){return this.get()}observerAdded(e){e==1&&this._attach()}observerRemoved(e){e==0&&this._detach()}_attach(){}_detach(){}_onChange(e,t=!1){er(this,{type:"change",parent:this,value:e,idle:t})}_onPriorityChange(e){this.idle||Dr.sort(this),er(this,{type:"priority",parent:this,priority:e})}},tr=Symbol.for("SpringPhase"),x5=1,_5=2,Th=4,ju=e=>(e[tr]&x5)>0,qn=e=>(e[tr]&_5)>0,oa=e=>(e[tr]&Th)>0,dh=(e,t)=>t?e[tr]|=3:e[tr]&=-3,hh=(e,t)=>t?e[tr]|=Th:e[tr]&=-5,w5=class extends tl{constructor(e,t){if(super(),this.animation=new y5,this.defaultProps={},this._state={paused:!1,delayed:!1,pauseQueue:new Set,resumeQueue:new Set,timeouts:new Set},this._pendingCalls=new Set,this._lastCallId=0,this._lastToId=0,this._memoizedDuration=0,!P.und(e)||!P.und(t)){let n=P.obj(e)?{...e}:{...t,from:e};P.und(n.default)&&(n.default=!0),this.start(n)}}get idle(){return!(qn(this)||this._state.asyncTo)||oa(this)}get goal(){return et(this.animation.to)}get velocity(){let e=Nt(this);return e instanceof ra?e.lastVelocity||0:e.getPayload().map(t=>t.lastVelocity||0)}get hasAnimated(){return ju(this)}get isAnimating(){return qn(this)}get isPaused(){return oa(this)}get isDelayed(){return this._state.delayed}advance(e){let t=!0,n=!1,r=this.animation,{toValues:i}=r,{config:a}=r,o=na(r.to);!o&&lt(r.to)&&(i=Je(et(r.to))),r.values.forEach((u,f)=>{if(u.done)return;let d=u.constructor==ia?1:o?o[f].lastPosition:i[f],c=r.immediate,h=d;if(!c){if(h=u.lastPosition,a.tension<=0){u.done=!0;return}let m=u.elapsedTime+=e,p=r.fromValues[f],b=u.v0!=null?u.v0:u.v0=P.arr(a.velocity)?a.velocity[f]:a.velocity,g,x=a.precision||(p==d?.005:Math.max(Math.max(Math.abs(d),Math.abs(p),1)*Number.EPSILON,Math.min(1,Math.abs(d-p)*.001)));if(P.und(a.duration))if(a.decay){let v=a.decay===!0?.998:a.decay,_=Math.exp(-(1-v)*m);h=p+b/(1-v)*(1-_),c=Math.abs(u.lastPosition-h)<=x,g=b*_}else{g=u.lastVelocity==null?b:u.lastVelocity;let v=a.restVelocity||x/10,_=a.clamp?0:a.bounce,S=!P.und(_),w=p==d?u.v0>0:p<d,C,R=!1,O=1,E=Math.ceil(e/O);for(let k=0;k<E&&(C=Math.abs(g)>v,!(!C&&(c=Math.abs(d-h)<=x,c)));++k){S&&(R=h==d||h>d==w,R&&(g=-g*_,h=d));let D=(-a.tension*1e-6*(h-d)+-a.friction*.001*g)/a.mass;g=g+D*O,h=h+g*O}}else{let v=1;a.duration>0&&(this._memoizedDuration!==a.duration&&(this._memoizedDuration=a.duration,u.durationProgress>0&&(u.elapsedTime=a.duration*u.durationProgress,m=u.elapsedTime+=e)),v=(a.progress||0)+m/this._memoizedDuration,v=v>1?1:v<0?0:v,u.durationProgress=v),h=p+a.easing(v)*(d-p),g=(h-u.lastPosition)/e,c=v==1}u.lastVelocity=g,Number.isNaN(h)&&(console.warn("Got NaN while animating:",this),c=!0)}o&&!o[f].done&&(c=!1),c?u.done=!0:t=!1,u.setValue(h,a.round)&&(n=!0)});let s=Nt(this),l=s.getValue();if(t){let u=et(r.to);(l!==u||n)&&!a.decay?(s.setValue(u),this._onChange(u)):n&&a.decay&&this._onChange(l),this._stop()}else n&&this._onChange(l)}set(e){return G.batchedUpdates(()=>{this._stop(),this._focus(e),this._set(e)}),this}pause(){this._update({pause:!0})}resume(){this._update({pause:!1})}finish(){if(qn(this)){let{to:e,config:t}=this.animation;G.batchedUpdates(()=>{this._onStart(),t.decay||this._set(e,!1),this._stop()})}return this}update(e){return(this.queue||(this.queue=[])).push(e),this}start(e,t){let n;return P.und(e)?(n=this.queue||[],this.queue=[]):n=[P.obj(e)?e:{...t,to:e}],Promise.all(n.map(r=>this._update(r))).then(r=>el(this,r))}stop(e){let{to:t}=this.animation;return P.und(t)||this._focus(this.get()),Co(this._state,e&&this._lastCallId),G.batchedUpdates(()=>this._stop(t,e)),this}reset(){this._update({reset:!0})}eventObserved(e){e.type=="change"?this._start():e.type=="priority"&&(this.priority=e.priority+1)}_prepareNode(e){let t=this.key||"",{to:n,from:r}=e;n=P.obj(n)?n[t]:n,(n==null||Gu(n))&&(n=void 0),r=P.obj(r)?r[t]:r,r==null&&(r=void 0);let i={to:n,from:r};return ju(this)||(e.reverse&&([n,r]=[r,n]),r=et(r),P.und(r)?Nt(this)||this._set(n):this._set(r)),i}_update({...e},t){let{key:n,defaultProps:r}=this;e.default&&Object.assign(r,Mo(e,(o,s)=>/^on/.test(s)?bh(o,n):o)),ph(this,e,"onProps"),ua(this,"onProps",e,this);let i=this._prepareNode(e);if(Object.isFrozen(this))throw Error("Cannot animate a `SpringValue` object that is frozen. Did you forget to pass your component to `animated(...)` before animating its props?");let a=this._state;return _h(++this._lastCallId,{key:n,props:e,defaultProps:r,state:a,actions:{pause:()=>{oa(this)||(hh(this,!0),Ir(a.pauseQueue),ua(this,"onPause",Bt(this,sa(this,this.animation.to)),this))},resume:()=>{oa(this)&&(hh(this,!1),qn(this)&&this._resume(),Ir(a.resumeQueue),ua(this,"onResume",Bt(this,sa(this,this.animation.to)),this))},start:this._merge.bind(this,i)}}).then(o=>{if(e.loop&&o.finished&&!(t&&o.noop)){let s=kh(e);if(s)return this._update(s,!0)}return o})}_merge(e,t,n){if(t.cancel)return this.stop(!0),n(Nr(this));let r=!P.und(e.to),i=!P.und(e.from);if(r||i)if(t.callId>this._lastToId)this._lastToId=t.callId;else return n(Nr(this));let{key:a,defaultProps:o,animation:s}=this,{to:l,from:u}=s,{to:f=l,from:d=u}=e;i&&!r&&(!t.default||P.und(f))&&(f=d),t.reverse&&([f,d]=[d,f]);let c=!Gt(d,u);c&&(s.from=d),d=et(d);let h=!Gt(f,l);h&&this._focus(f);let m=Gu(t.to),{config:p}=s,{decay:b,velocity:g}=p;(r||i)&&!p.decay&&(p.velocity=0),t.config&&!m&&b5(p,mt(t.config,a),t.config!==o.config?mt(o.config,a):void 0);let x=Nt(this);if(!x||P.und(f))return n(Bt(this,!0));let v=P.und(t.reset)?i&&!t.default:!P.und(d)&&la(t.reset,a),_=v?d:this.get(),S=ca(f),w=P.num(S)||P.arr(S)||Fr(S),C=!m&&(!w||la(o.immediate||t.immediate,a));if(h){let k=ko(f);if(k!==x.constructor)if(C)x=this._set(S);else throw Error(`Cannot animate between ${x.constructor.name} and ${k.name}, as the "to" prop suggests`)}let R=x.constructor,O=lt(f),E=!1;if(!O){let k=v||!ju(this)&&c;(h||k)&&(E=Gt(ca(_),S),O=!E),(!Gt(s.immediate,C)&&!C||!Gt(p.decay,b)||!Gt(p.velocity,g))&&(O=!0)}if(E&&qn(this)&&(s.changed&&!v?O=!0:O||this._stop(l)),!m&&((O||lt(l))&&(s.values=x.getPayload(),s.toValues=lt(f)?null:R==ia?[1]:Je(S)),s.immediate!=C&&(s.immediate=C,!C&&!v&&this._set(l)),O)){let{onRest:k}=s;V(T5,I=>ph(this,t,I));let D=Bt(this,sa(this,l));Ir(this._pendingCalls,D),this._pendingCalls.add(n),s.changed&&G.batchedUpdates(()=>{s.changed=!v,k?.(D,this),v?mt(o.onRest,D):s.onStart?.(D,this)})}v&&this._set(_),m?n(Sh(t.to,t,this._state,this)):O?this._start():qn(this)&&!h?this._pendingCalls.add(n):n(wh(_))}_focus(e){let t=this.animation;e!==t.to&&(Yu(this)&&this._detach(),t.to=e,Yu(this)&&this._attach())}_attach(){let e=0,{to:t}=this.animation;lt(t)&&(ln(t,this),Xu(t)&&(e=t.priority+1)),this.priority=e}_detach(){let{to:e}=this.animation;lt(e)&&On(e,this)}_set(e,t=!0){let n=et(e);if(!P.und(n)){let r=Nt(this);if(!r||!Gt(n,r.getValue())){let i=ko(n);!r||r.constructor!=i?To(this,i.create(n)):r.setValue(n),r&&G.batchedUpdates(()=>{this._onChange(n,t)})}}return Nt(this)}_onStart(){let e=this.animation;e.changed||(e.changed=!0,ua(this,"onStart",Bt(this,sa(this,e.to)),this))}_onChange(e,t){let n=Bt(e,!1);t||(this._onStart(),mt(this.animation.onChange,n,this)),mt(this.defaultProps.onChange,n,this),super._onChange(e,t)}_start(){let e=this.animation;Nt(this).reset(et(e.to)),e.immediate||(e.fromValues=e.values.map(t=>t.lastPosition)),qn(this)||(dh(this,!0),oa(this)||this._resume())}_resume(){Ct.skipAnimation?this.finish():Dr.start(this)}_stop(e,t){if(qn(this)){dh(this,!1);let n=this.animation;V(n.values,i=>{i.done=!0}),n.toValues&&(n.onChange=n.onPause=n.onResume=void 0),er(this,{type:"idle",parent:this});let r=t?Nr(this.get()):Bt(this.get(),sa(this,e??n.to));Ir(this._pendingCalls,r),n.changed=!1,ua(this,"onRest",r,this)}}};function sa(e,t){let n=ca(t);return Gt(ca(e.get()),n)}function kh(e,t=e.loop,n=e.to){let r=mt(t);if(r){let i=r!==!0&&Zu(r),a=(i||e).reverse,o=!i||i.reset;return fa({...e,loop:t,default:!1,pause:void 0,to:!a||Gu(n)?n:void 0,from:o?e.from:void 0,reset:o,...i})}}function fa(e){let{to:t,from:n}=e=Zu(e),r=new Set;return P.obj(t)&&mh(t,r),P.obj(n)&&mh(n,r),e.keys=r.size?Array.from(r):null,e}function S5(e){let t=fa(e);return P.und(t.default)&&(t.default=Mo(t)),t}function mh(e,t){xt(e,(n,r)=>n!=null&&t.add(r))}var T5=["onStart","onRest","onChange","onPause","onResume"];function ph(e,t,n){e.animation[n]=t[n]!==yh(t,n)?bh(t[n],e.key):void 0}function ua(e,t,...n){e.animation[t]?.(...n),e.defaultProps[t]?.(...n)}var k5=["onStart","onChange","onRest"],M5=1,Mh=class{constructor(e,t){this.id=M5++,this.springs={},this.queue=[],this._lastAsyncId=0,this._lastLoopId=0,this._active=new Set,this._changed=new Set,this._started=!1,this._state={paused:!1,pauseQueue:new Set,resumeQueue:new Set,timeouts:new Set},this._events={onStart:new Map,onChange:new Map,onRest:new Map},this._onFrame=this._onFrame.bind(this),t&&(this._flush=t),e&&this.start({default:!0,...e})}get idle(){return!this._state.asyncTo&&Object.values(this.springs).every(e=>e.idle&&!e.isDelayed&&!e.isPaused)}get item(){return this._item}set item(e){this._item=e}get(){let e={};return this.each((t,n)=>e[n]=t.get()),e}set(e){for(let t in e){let n=e[t];P.und(n)||this.springs[t].set(n)}}update(e){return e&&this.queue.push(fa(e)),this}start(e){let{queue:t}=this;return e?t=Je(e).map(fa):this.queue=[],this._flush?this._flush(this,t):(qh(this,t),Qu(this,t))}stop(e,t){if(e!==!!e&&(t=e),t){let n=this.springs;V(Je(t),r=>n[r].stop(!!e))}else Co(this._state,this._lastAsyncId),this.each(n=>n.stop(!!e));return this}pause(e){if(P.und(e))this.start({pause:!0});else{let t=this.springs;V(Je(e),n=>t[n].pause())}return this}resume(e){if(P.und(e))this.start({pause:!1});else{let t=this.springs;V(Je(e),n=>t[n].resume())}return this}each(e){xt(this.springs,e)}onLoopReset(e){let t=this._onLoopReset??(this._onLoopReset=new Set);return t.add(e),()=>{t.delete(e)}}_onFrame(){let{onStart:e,onChange:t,onRest:n}=this._events,r=this._active.size>0,i=this._changed.size>0;(r&&!this._started||i&&!this._started)&&(this._started=!0,Lr(e,([s,l])=>{l.value=this.get(),s(l,this,this._item)}));let a=!r&&this._started,o=i||a&&n.size?this.get():null;i&&t.size&&Lr(t,([s,l])=>{l.value=o,s(l,this,this._item)}),a&&(this._started=!1,Lr(n,([s,l])=>{l.value=o,s(l,this,this._item)}))}eventObserved(e){if(e.type=="change")this._changed.add(e.parent),e.idle||this._active.add(e.parent);else if(e.type=="idle")this._active.delete(e.parent);else return;G.onFrame(this._onFrame)}};function Qu(e,t){return Promise.all(t.map(n=>Ch(e,n))).then(n=>el(e,n))}async function Ch(e,t,n){let{keys:r,to:i,from:a,loop:o,onRest:s,onResolve:l}=t,u=P.obj(t.default)&&t.default;o&&(t.loop=!1);let f=t,d=!n&&!f.parentId&&"loop"in t?++e._lastLoopId:n?f.loopId:e._lastLoopId;i===!1&&(t.to=null),a===!1&&(t.from=null);let c=P.arr(i)||P.fun(i)?i:void 0;c?(t.to=void 0,t.onRest=void 0,u&&(u.onRest=void 0)):V(k5,g=>{let x=t[g];if(P.fun(x)){let v=e._events[g];t[g]=(({finished:_,cancelled:S})=>{let w=v.get(x);w?(_||(w.finished=!1),S&&(w.cancelled=!0)):v.set(x,{value:null,finished:_||!1,cancelled:S||!1})}),u&&(u[g]=t[g])}});let h=e._state;t.pause===!h.paused?(h.paused=t.pause,Ir(t.pause?h.pauseQueue:h.resumeQueue)):h.paused&&(t.pause=!0);let m=(r||Object.keys(e.springs)).map(g=>e.springs[g].start(t)),p=t.cancel===!0||yh(t,"cancel")===!0;(c||p&&h.asyncId)&&m.push(_h(++e._lastAsyncId,{props:t,state:h,actions:{pause:bo,resume:bo,start(g,x){p?(Co(h,e._lastAsyncId),x(Nr(e))):(g.onRest=s,x(Sh(c,g,h,e)))}}})),h.paused&&await new Promise(g=>{h.resumeQueue.add(g)});let b=el(e,await Promise.all(m));if(o&&b.finished&&!(n&&b.noop)&&d===e._lastLoopId){let g=kh(t,o,i);if(g)return g.loopId=d,e._onLoopReset?.forEach(x=>x()),qh(e,[g]),Ch(e,g,!0)}return l&&G.batchedUpdates(()=>l(b,e,e.item)),b}function Ku(e,t){let n={...e.springs};return t&&V(Je(t),r=>{P.und(r.keys)&&(r=fa(r)),P.obj(r.to)||(r={...r,to:void 0}),Oh(n,r,i=>Ph(i))}),Ah(e,n),n}function Ah(e,t){xt(t,(n,r)=>{e.springs[r]||(e.springs[r]=n,ln(n,e))})}function Ph(e,t){let n=new w5;return n.key=e,t&&ln(n,t),n}function Oh(e,t,n){t.keys&&V(t.keys,r=>{(e[r]||(e[r]=n(r)))._prepareNode(t)})}function qh(e,t){V(t,n=>{Oh(e.springs,n,r=>Ph(r,e))})}var Rh=fn.createContext({pause:!1,immediate:!1}),Eh=()=>{let e=[],t=function(r){Kd();let i=[];return V(e,(a,o)=>{if(P.und(r))i.push(a.start());else{let s=n(r,a,o);s&&i.push(a.start(s))}}),i};t.current=e,t.add=function(r){e.includes(r)||e.push(r)},t.delete=function(r){let i=e.indexOf(r);~i&&e.splice(i,1)},t.pause=function(){return V(e,r=>r.pause(...arguments)),this},t.resume=function(){return V(e,r=>r.resume(...arguments)),this},t.set=function(r){V(e,(i,a)=>{let o=P.fun(r)?r(a,i):r;o&&i.set(o)})},t.start=function(r){let i=[];return V(e,(a,o)=>{if(P.und(r))i.push(a.start());else{let s=this._getProps(r,a,o);s&&i.push(a.start(s))}}),i},t.stop=function(){return V(e,r=>r.stop(...arguments)),this},t.update=function(r){return V(e,(i,a)=>i.update(this._getProps(r,i,a))),this};let n=function(r,i,a){return P.fun(r)?r(a,i):r};return t._getProps=n,t};function C5(e,t,n){let r=P.fun(t)&&t;r&&!n&&(n=[]);let i=(0,Ge.useMemo)(()=>r||arguments.length==3?Eh():void 0,[]),a=(0,Ge.useRef)(0),o=Ji(),s=(0,Ge.useMemo)(()=>({ctrls:[],queue:[],flush(g,x){let v=Ku(g,x);return a.current>0&&!s.queue.length&&!Object.keys(v).some(_=>!g.springs[_])?Qu(g,x):new Promise(_=>{Ah(g,v),s.queue.push(()=>{_(Qu(g,x))}),o()})}}),[]),l=(0,Ge.useRef)([...s.ctrls]),u=(0,Ge.useRef)([]),f=(0,Ge.useRef)([]);f.current=[];let d=wo(e)||0;(0,Ge.useMemo)(()=>{V(l.current.slice(e,d),g=>{Vu(g,i),g.stop(!0)}),l.current.length=e,c(d,e)},[e]),(0,Ge.useMemo)(()=>{c(0,Math.min(d,e))},n);function c(g,x){for(let v=g;v<x;v++){let _=l.current[v]||(l.current[v]=new Mh(null,s.flush)),S=r?r(v,_):t[v];S&&(u.current[v]=S5(S))}}let h=l.current.map((g,x)=>Ku(g,u.current[x])),m=(0,Ge.useContext)(Rh),p=m!==wo(m)&&vh(m);Vt(()=>{a.current++,s.ctrls=l.current;let{queue:g}=s;g.length&&(s.queue=[],V(g,v=>v()));let x=u.current.length>0?u.current:f.current;V(l.current,(v,_)=>{i?.add(v),p&&v.start({default:m});let S=x[_];S&&(xh(v,S.ref),v.ref?v.queue.push({...S,default:P.obj(S.default)?{...S.default}:S.default}):v.start(S))}),u.current.length>0&&(f.current=u.current),u.current=[]}),ea(()=>()=>{V(s.ctrls,g=>g.stop(!0))});let b=h.map(g=>({...g}));return i?[b,i]:b}function _t(e,t){let n=P.fun(e),[[r],i]=C5(1,n?e:[e],n?t||[]:t);return n||arguments.length==2?[r,i]:r}function Br(e,t,n){let r=P.fun(t)&&t,{reset:i,sort:a,trail:o=0,reverse:s=!1,expires:l=!0,exitBeforeEnter:u=!1,onDestroyed:f,ref:d,config:c}=r?r():t,h=(0,Ge.useMemo)(()=>r||arguments.length==3?Eh():void 0,[]),m=Je(e),p=[],b=(0,Ge.useRef)(null),g=i?null:b.current;Vt(()=>{b.current=p}),ea(()=>(V(p,T=>{h?.add(T.ctrl),T.ctrl.ref=void 0}),()=>{V(b.current,T=>{T.expired&&clearTimeout(T.expirationId),Vu(T.ctrl,h),T.ctrl.stop(!0)})}));let x=P5(m,r?r():t,g),v=i&&b.current||[];Vt(()=>V(v,({ctrl:T,item:M,key:q})=>{Vu(T,h),mt(f,M,q)}));let _=[];if(g&&V(g,(T,M)=>{T.expired?(clearTimeout(T.expirationId),v.push(T)):(M=_[M]=x.indexOf(T.key),~M&&(p[M]=T))}),V(m,(T,M)=>{p[M]||(p[M]={key:x[M],item:T,phase:"mount",ctrl:new Mh},p[M].ctrl.item=T)}),_.length){let T=-1,{leave:M}=r?r():t;V(_,(q,N)=>{let F=g[N];~q?(T=p.indexOf(F),p[T]={...F,item:m[q]}):M&&p.splice(++T,0,F)})}P.fun(a)&&p.sort((T,M)=>a(T.item,M.item));let S=-o,w=[],C=Ji(),R=Mo(t),O=new Map,E=(0,Ge.useRef)(new Map),k=(0,Ge.useRef)(!1);if(V(p,(T,M)=>{let q=T.key,N=T.phase,F=r?r():t,U,$,oe=mt(F.delay||0,q);if(N=="mount")U=F.enter,$="enter";else{let ne=x.indexOf(q)<0;if(N!="leave")if(ne)U=F.leave,$="leave";else if(U=F.update)$="update";else return;else if(!ne)U=F.enter,$="enter";else return}if(U=mt(U,T.item,M),U=P.obj(U)?Zu(U):{to:U},!U.config){let ne=c||R.config;U.config=mt(ne,T.item,M,$)}S+=o;let Z={...R,delay:oe+S,ref:d,immediate:F.immediate,reset:!1,...U};if($=="enter"&&P.und(Z.from)){let ne=r?r():t;Z.from=mt(P.und(ne.initial)||g?ne.from:ne.initial,T.item,M)}let{onResolve:X}=Z;Z.onResolve=ne=>{mt(X,ne);let se=b.current,me=se.find(L=>L.key===q);if(me&&!(ne.cancelled&&me.phase!="update")&&me.ctrl.idle){let L=se.every(Y=>Y.ctrl.idle);if(me.phase=="leave"){E.current.delete(me);let Y=mt(l,me.item);if(Y!==!1){let B=Y===!0?0:Y;if(me.expired=!0,!L&&B>0){B<=2147483647&&(me.expirationId=setTimeout(C,B));return}}}L&&se.some(Y=>Y.expired)&&(u&&(k.current=!0),C())}};let de=Ku(T.ctrl,Z);w.push({payload:Z,propsDelay:oe}),$==="leave"&&u?E.current.set(T,{phase:$,springs:de,payload:Z}):O.set(T,{phase:$,springs:de,payload:Z})}),s&&o){let T=w.length;V(w,({payload:M,propsDelay:q},N)=>{M.delay=q+(T-1-N)*o})}let D=(0,Ge.useContext)(Rh),I=D!==wo(D)&&vh(D);Vt(()=>{I&&V(p,T=>{T.ctrl.start({default:D})})},[D]),V(O,(T,M)=>{if(E.current.size){let q=p.findIndex(N=>N.key===M.key);p.splice(q,1)}}),Vt(()=>{V(E.current.size?E.current:O,({phase:T,payload:M},q)=>{let{ctrl:N}=q;q.phase=T,h?.add(N),I&&T=="enter"&&N.start({default:D}),M&&(xh(N,M.ref),N.ref&&!k.current?N.update(M):(N.start(M),k.current&&(k.current=!1)))})},i?void 0:n);let z=T=>fn.createElement(fn.Fragment,null,p.map((M,q)=>{let N=O.get(M)||E.current.get(M),{springs:F}=N||M.ctrl,U=N?{...M,phase:N.phase}:M,$=T({...F},M.item,U,q),oe=P.str(M.key)||P.num(M.key)?M.key:M.ctrl.id,Z=fn.version<"19.0.0",X=$?.props??{},de=Z?$?.ref:X?.ref;return $&&$.type?fn.createElement($.type,{...X,key:oe,ref:de}):$}));return h?[z,h]:z}var A5=1;function P5(e,{key:t,keys:n=t},r){if(n===null){let i=new Set;return e.map(a=>{let o=r&&r.find(s=>s.item===a&&s.phase!=="leave"&&!i.has(s));return o?(i.add(o),o.key):A5++})}return P.und(n)?e:P.fun(n)?e.map(n):Je(n)}var Lh=class extends tl{constructor(e,t){super(),this.source=e,this.idle=!0,this._active=new Set,this.calc=Pn(...t);let n=this._get(),r=ko(n);To(this,r.create(n))}advance(e){let t=this._get();Gt(t,this.get())||(Nt(this).setValue(t),this._onChange(t,this.idle)),!this.idle&&gh(this._active)&&Hu(this)}_get(){let e=P.arr(this.source)?this.source.map(et):Je(et(this.source));return this.calc(...e)}_start(){this.idle&&!gh(this._active)&&(this.idle=!1,V(na(this),e=>{e.done=!1}),Ct.skipAnimation?(G.batchedUpdates(()=>this.advance()),Hu(this)):Dr.start(this))}_attach(){let e=1;V(Je(this.source),t=>{lt(t)&&ln(t,this),Xu(t)&&(t.idle||this._active.add(t),e=Math.max(e,t.priority+1))}),this.priority=e,this._start()}_detach(){V(Je(this.source),e=>{lt(e)&&On(e,this)}),this._active.clear(),Hu(this)}eventObserved(e){e.type=="change"?e.idle?this.advance():(this._active.add(e.parent),this._start()):e.type=="idle"?this._active.delete(e.parent):e.type=="priority"&&(this.priority=Je(this.source).reduce((t,n)=>Math.max(t,(Xu(n)?n.priority:0)+1),0))}};function O5(e){return e.idle!==!1}function gh(e){return!e.size||Array.from(e).every(O5)}function Hu(e){e.idle||(e.idle=!0,V(na(e),t=>{t.done=!0}),er(e,{type:"idle",parent:e}))}var da=(e,...t)=>new Lh(e,t);Ct.assign({createStringInterpolator:_o,to:(e,t)=>new Lh(e,t)});var OD=Dr.advance;var Yh=W(zh(),1);var Uh=/^--/;function I5(e,t){return t==null||typeof t=="boolean"||t===""?"":typeof t=="number"&&t!==0&&!Uh.test(e)&&!(ma.hasOwnProperty(e)&&ma[e])?t+"px":(""+t).trim()}var Wh={};function D5(e,t){if(!e.nodeType||!e.setAttribute||!e.removeAttribute)return!1;let n=e.nodeName==="filter"||e.parentNode&&e.parentNode.nodeName==="filter",{className:r,style:i,children:a,scrollTop:o,scrollLeft:s,viewBox:l,...u}=t,f=Object.values(u),d=Object.keys(u).map(c=>n||e.hasAttribute(c)?c:Wh[c]||(Wh[c]=c.replace(/([A-Z])/g,h=>"-"+h.toLowerCase())));t.hasOwnProperty("children")&&(e.textContent=a);for(let c in i)if(i.hasOwnProperty(c)){let h=I5(c,i[c]);Uh.test(c)?e.style.setProperty(c,h):e.style[c]=h}d.forEach((c,h)=>{let m=f[h];m!==void 0?e.setAttribute(c,m):e.removeAttribute(c)}),t.hasOwnProperty("className")&&(r!==void 0?e.className=r:e.removeAttribute("class")),o!==void 0&&(e.scrollTop=o),s!==void 0&&(e.scrollLeft=s),t.hasOwnProperty("viewBox")&&(l!==void 0?e.setAttribute("viewBox",l):e.removeAttribute("viewBox"))}var ma={animationIterationCount:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},F5=(e,t)=>e+t.charAt(0).toUpperCase()+t.substring(1),N5=["Webkit","Ms","Moz","O"];ma=Object.keys(ma).reduce((e,t)=>(N5.forEach(n=>e[F5(n,t)]=e[t]),e),ma);var B5=/^(matrix3d|matrix|translate3d|translate[XYZ]?|scale3d|scale[XYZ]?|rotate3d|rotate[XYZ]?|skew[XY]?)$/,z5=/^(translate)/,W5=/^(rotate|skew)/,nl=(e,t)=>P.num(e)&&e!==0?e+t:e,Po=(e,t)=>P.arr(e)?e.every(n=>Po(n,t)):P.num(e)?e===t:parseFloat(e)===t,Y5=class extends aa{constructor({x:e,y:t,z:n,...r}){let i=[],a=[];(e||t||n)&&(i.push([e||0,t||0,n||0]),a.push(o=>[`translate3d(${o.map(s=>nl(s,"px")).join(",")})`,Po(o,0)])),xt(r,(o,s)=>{if(s==="transform")i.push([o||""]),a.push(l=>[l,l===""]);else if(B5.test(s)){if(delete r[s],P.und(o))return;let l=z5.test(s)?"px":W5.test(s)?"deg":"";i.push(Je(o)),a.push(s==="rotate3d"?([u,f,d,c])=>[`rotate3d(${u},${f},${d},${nl(c,l)})`,Po(c,0)]:u=>[`${s}(${u.map(f=>nl(f,l)).join(",")})`,Po(u,s.startsWith("scale")?1:0)])}}),i.length&&(r.transform=new U5(i,a)),super(r)}},U5=class extends vo{constructor(e,t){super(),this.inputs=e,this.transforms=t,this._value=null}get(){return this._value||(this._value=this._get())}_get(){let e="",t=!0;return V(this.inputs,(n,r)=>{let i=et(n[0]),[a,o]=this.transforms[r](P.arr(i)?i:n.map(et));e+=" "+a,t=t&&o}),t?"none":e}observerAdded(e){e==1&&V(this.inputs,t=>V(t,n=>lt(n)&&ln(n,this)))}observerRemoved(e){e==0&&V(this.inputs,t=>V(t,n=>lt(n)&&On(n,this)))}eventObserved(e){e.type=="change"&&(this._value=null),er(this,e)}},j5=["a","abbr","address","area","article","aside","audio","b","base","bdi","bdo","big","blockquote","body","br","button","canvas","caption","cite","code","col","colgroup","data","datalist","dd","del","details","dfn","dialog","div","dl","dt","em","embed","fieldset","figcaption","figure","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","iframe","img","input","ins","kbd","keygen","label","legend","li","link","main","map","mark","menu","menuitem","meta","meter","nav","noscript","object","ol","optgroup","option","output","p","param","picture","pre","progress","q","rp","rt","ruby","s","samp","script","section","select","small","source","span","strong","style","sub","summary","sup","table","tbody","td","textarea","tfoot","th","thead","time","title","tr","track","u","ul","var","video","wbr","circle","clipPath","defs","ellipse","foreignObject","g","image","line","linearGradient","mask","path","pattern","polygon","polyline","radialGradient","rect","stop","svg","text","tspan"];Ct.assign({batchedUpdates:Yh.unstable_batchedUpdates,createStringInterpolator:_o,colors:Gd});var H5=sh(j5,{applyAnimatedValues:D5,createAnimatedStyle:e=>new Y5(e),getComponentProps:({scrollTop:e,scrollLeft:t,...n})=>n}),ye=H5.animated;var ur=W(Be(),1),Ml=W(Xp(),1),Tg=W(La(),1),kg=W(Tl(),1),Mg=W(Ye(),1);function kl(){return kl=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},kl.apply(null,arguments)}function _S(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}var wS=["outlineWidth","outlineColor","outlineOpacity"];var Cg=function(e){return e.outlineWidth,e.outlineColor,e.outlineOpacity,_S(e,wS)};var SS=["axis.ticks.text","axis.legend.text","legends.title.text","legends.text","legends.ticks.text","legends.title.text","labels.text","dots.text","markers.text","annotations.text"],TS=function(e,t){return kl({},t,e)},kS=function(e,t){var n=(0,Ml.default)({},e,t);return SS.forEach((function(r){(0,kg.default)(n,r,TS((0,Tg.default)(n,r),n.text))})),n},Cl=function(e,t){return t?(0,Ml.default)({},e,t):e},MS={background:"transparent",text:{fontFamily:"sans-serif",fontSize:11,fill:"#333333",outlineWidth:0,outlineColor:"#ffffff",outlineOpacity:1},axis:{domain:{line:{stroke:"transparent",strokeWidth:1}},ticks:{line:{stroke:"#777777",strokeWidth:1},text:{}},legend:{text:{fontSize:12}}},grid:{line:{stroke:"#dddddd",strokeWidth:1}},legends:{hidden:{symbol:{fill:"#333333",opacity:.6},text:{fill:"#333333",opacity:.6}},text:{},ticks:{line:{stroke:"#777777",strokeWidth:1},text:{fontSize:10}},title:{text:{}}},labels:{text:{}},markers:{lineColor:"#000000",lineStrokeWidth:1,text:{}},dots:{text:{}},tooltip:{container:{background:"white",color:"inherit",fontSize:"inherit",borderRadius:"2px",boxShadow:"0 1px 2px rgba(0, 0, 0, 0.25)",padding:"5px 9px"},basic:{whiteSpace:"pre",display:"flex",alignItems:"center"},chip:{marginRight:7},table:{},tableCell:{padding:"3px 5px"},tableCellValue:{fontWeight:"bold"}},crosshair:{line:{stroke:"#000000",strokeWidth:1,strokeOpacity:.75,strokeDasharray:"6 6"}},annotations:{text:{fontSize:13,outlineWidth:2,outlineColor:"#ffffff",outlineOpacity:1},link:{stroke:"#000000",strokeWidth:1,outlineWidth:2,outlineColor:"#ffffff",outlineOpacity:1},outline:{fill:"none",stroke:"#000000",strokeWidth:2,outlineWidth:2,outlineColor:"#ffffff",outlineOpacity:1},symbol:{fill:"#000000",outlineWidth:2,outlineColor:"#ffffff",outlineOpacity:1}}},CS=function(e){return(0,ur.useMemo)((function(){return kS(MS,e)}),[e])},Ag=function(e,t){return(0,ur.useMemo)((function(){return Cl(e,t)}),[e,t])},Pg=(0,ur.createContext)(null),AS={},Og=function(e){var t=e.theme,n=t===void 0?AS:t,r=e.children,i=CS(n);return(0,Mg.jsx)(Pg.Provider,{value:i,children:r})},Me=function(){var e=(0,ur.useContext)(Pg);if(e===null)throw new Error("Unable to find the theme, did you forget to wrap your component with ThemeProvider?");return e};var Ce=W(Ye(),1);function lr(){return lr=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},lr.apply(null,arguments)}var PS=["basic","chip","container","table","tableCell","tableCellValue"],OS={pointerEvents:"none",position:"absolute",zIndex:10,top:0,left:0},qg=function(e,t){return"translate("+e+"px, "+t+"px)"},Rg=(0,Ae.memo)((function(e){var t,n=e.position,r=e.anchor,i=e.children,a=Me(),o=ft(),s=o.animate,l=o.config,u=Fg(),f=u[0],d=u[1],c=(0,Ae.useRef)(!1),h=void 0,m=!1,p=d.width>0&&d.height>0,b=Math.round(n[0]),g=Math.round(n[1]);p&&(r==="top"?(b-=d.width/2,g-=d.height+14):r==="right"?(b+=14,g-=d.height/2):r==="bottom"?(b-=d.width/2,g+=14):r==="left"?(b-=d.width+14,g-=d.height/2):r==="center"&&(b-=d.width/2,g-=d.height/2),h={transform:qg(b,g)},c.current||(m=!0),c.current=[b,g]);var x=_t({to:h,config:l,immediate:!s||m}),v=a.tooltip;v.basic,v.chip,v.container,v.table,v.tableCell,v.tableCellValue;var _=(function(w,C){if(w==null)return{};var R={};for(var O in w)if({}.hasOwnProperty.call(w,O)){if(C.indexOf(O)!==-1)continue;R[O]=w[O]}return R})(v,PS),S=lr({},OS,_,{transform:(t=x.transform)!=null?t:qg(b,g),opacity:x.transform?1:0});return(0,Ce.jsx)(ye.div,{ref:f,style:S,children:i})}));Rg.displayName="TooltipWrapper";var qS=(0,Ae.memo)((function(e){var t=e.size,n=t===void 0?12:t,r=e.color,i=e.style;return(0,Ce.jsx)("span",{style:lr({display:"block",width:n,height:n,background:r},i===void 0?{}:i)})})),Eg=(0,Ae.memo)((function(e){var t,n=e.id,r=e.value,i=e.format,a=e.enableChip,o=a!==void 0&&a,s=e.color,l=e.renderContent,u=Me(),f=Ia(i);if(typeof l=="function")t=l();else{var d=r;f!==void 0&&d!==void 0&&(d=f(d)),t=(0,Ce.jsxs)("div",{style:u.tooltip.basic,children:[o&&(0,Ce.jsx)(qS,{color:s,style:u.tooltip.chip}),d!==void 0?(0,Ce.jsxs)("span",{children:[n,": ",(0,Ce.jsx)("strong",{children:""+d})]}):n]})}return(0,Ce.jsx)("div",{style:u.tooltip.container,role:"tooltip",children:t})})),RS={width:"100%",borderCollapse:"collapse"},ES=(0,Ae.memo)((function(e){var t,n=e.title,r=e.rows,i=r===void 0?[]:r,a=e.renderContent,o=Me();return i.length?(t=typeof a=="function"?a():(0,Ce.jsxs)("div",{children:[n&&n,(0,Ce.jsx)("table",{style:lr({},RS,o.tooltip.table),children:(0,Ce.jsx)("tbody",{children:i.map((function(s,l){return(0,Ce.jsx)("tr",{children:s.map((function(u,f){return(0,Ce.jsx)("td",{style:o.tooltip.tableCell,children:u},f)}))},l)}))})})]}),(0,Ce.jsx)("div",{style:o.tooltip.container,children:t})):null}));ES.displayName="TableTooltip";var Al=(0,Ae.memo)((function(e){var t=e.x0,n=e.x1,r=e.y0,i=e.y1,a=Me(),o=ft(),s=o.animate,l=o.config,u=(0,Ae.useMemo)((function(){return lr({},a.crosshair.line,{pointerEvents:"none"})}),[a.crosshair.line]),f=_t({x1:t,x2:n,y1:r,y2:i,config:l,immediate:!s});return(0,Ce.jsx)(ye.line,lr({},f,{fill:"none",style:u}))}));Al.displayName="CrosshairLine";var LS=(0,Ae.memo)((function(e){var t,n,r=e.width,i=e.height,a=e.type,o=e.x,s=e.y;return a==="cross"?(t={x0:o,x1:o,y0:0,y1:i},n={x0:0,x1:r,y0:s,y1:s}):a==="top-left"?(t={x0:o,x1:o,y0:0,y1:s},n={x0:0,x1:o,y0:s,y1:s}):a==="top"?t={x0:o,x1:o,y0:0,y1:s}:a==="top-right"?(t={x0:o,x1:o,y0:0,y1:s},n={x0:o,x1:r,y0:s,y1:s}):a==="right"?n={x0:o,x1:r,y0:s,y1:s}:a==="bottom-right"?(t={x0:o,x1:o,y0:s,y1:i},n={x0:o,x1:r,y0:s,y1:s}):a==="bottom"?t={x0:o,x1:o,y0:s,y1:i}:a==="bottom-left"?(t={x0:o,x1:o,y0:s,y1:i},n={x0:0,x1:o,y0:s,y1:s}):a==="left"?n={x0:0,x1:o,y0:s,y1:s}:a==="x"?t={x0:o,x1:o,y0:0,y1:i}:a==="y"&&(n={x0:0,x1:r,y0:s,y1:s}),(0,Ce.jsxs)(Ce.Fragment,{children:[t&&(0,Ce.jsx)(Al,{x0:t.x0,x1:t.x1,y0:t.y0,y1:t.y1}),n&&(0,Ce.jsx)(Al,{x0:n.x0,x1:n.x1,y0:n.y0,y1:n.y1})]})}));LS.displayName="Crosshair";var Ol=(0,Ae.createContext)({showTooltipAt:function(){},showTooltipFromEvent:function(){},hideTooltip:function(){}}),Pl={isVisible:!1,position:[null,null],content:null,anchor:null},ql=(0,Ae.createContext)(Pl),Lg=function(e){var t=(0,Ae.useState)(Pl),n=t[0],r=t[1],i=(0,Ae.useCallback)((function(s,l,u){var f=l[0],d=l[1];u===void 0&&(u="top"),r({isVisible:!0,position:[f,d],anchor:u,content:s})}),[r]),a=(0,Ae.useCallback)((function(s,l,u){u===void 0&&(u="top");var f=e.current.getBoundingClientRect(),d=e.current.offsetWidth,c=d===f.width?1:d/f.width,h="touches"in l?l.touches[0]:l,m=h.clientX,p=h.clientY,b=(m-f.left)*c,g=(p-f.top)*c;u!=="left"&&u!=="right"||(u=b<f.width/2?"right":"left"),r({isVisible:!0,position:[b,g],anchor:u,content:s})}),[e,r]),o=(0,Ae.useCallback)((function(){r(Pl)}),[r]);return{actions:(0,Ae.useMemo)((function(){return{showTooltipAt:i,showTooltipFromEvent:a,hideTooltip:o}}),[i,a,o]),state:n}},Rl=function(){var e=(0,Ae.useContext)(Ol);if(e===void 0)throw new Error("useTooltip must be used within a TooltipProvider");return e},IS=function(){var e=(0,Ae.useContext)(ql);if(e===void 0)throw new Error("useTooltipState must be used within a TooltipProvider");return e},DS=function(e){return e.isVisible},Ig=function(){var e=IS();return DS(e)?(0,Ce.jsx)(Rg,{position:e.position,anchor:e.anchor,children:e.content}):null},Dg=function(e){var t=e.container,n=e.children,r=Lg(t),i=r.actions,a=r.state;return(0,Ce.jsx)(Ol.Provider,{value:i,children:(0,Ce.jsx)(ql.Provider,{value:a,children:n})})};var m2=W(Bg(),1);var ee=W(Ye(),1);var Uo=W(Be()),At;typeof window<"u"?At=window:typeof self<"u"?At=self:At=global;var Il=null,Dl=null,zg=20,El=At.clearTimeout,Wg=At.setTimeout,Ll=At.cancelAnimationFrame||At.mozCancelAnimationFrame||At.webkitCancelAnimationFrame,Yg=At.requestAnimationFrame||At.mozRequestAnimationFrame||At.webkitRequestAnimationFrame;Ll==null||Yg==null?(Il=El,Dl=function(t){return Wg(t,zg)}):(Il=function([t,n]){Ll(t),El(n)},Dl=function(t){let n=Yg(function(){El(r),t()}),r=Wg(function(){Ll(n),t()},zg);return[n,r]});function YS(e){let t,n,r,i,a,o,s,l=typeof document<"u"&&document.attachEvent;if(!l){o=function(g){let x=g.__resizeTriggers__,v=x.firstElementChild,_=x.lastElementChild,S=v.firstElementChild;_.scrollLeft=_.scrollWidth,_.scrollTop=_.scrollHeight,S.style.width=v.offsetWidth+1+"px",S.style.height=v.offsetHeight+1+"px",v.scrollLeft=v.scrollWidth,v.scrollTop=v.scrollHeight},a=function(g){return g.offsetWidth!==g.__resizeLast__.width||g.offsetHeight!==g.__resizeLast__.height},s=function(g){if(g.target.className&&typeof g.target.className.indexOf=="function"&&g.target.className.indexOf("contract-trigger")<0&&g.target.className.indexOf("expand-trigger")<0)return;let x=this;o(this),this.__resizeRAF__&&Il(this.__resizeRAF__),this.__resizeRAF__=Dl(function(){a(x)&&(x.__resizeLast__.width=x.offsetWidth,x.__resizeLast__.height=x.offsetHeight,x.__resizeListeners__.forEach(function(S){S.call(x,g)}))})};let c=!1,h="";r="animationstart";let m="Webkit Moz O ms".split(" "),p="webkitAnimationStart animationstart oAnimationStart MSAnimationStart".split(" "),b="";{let g=document.createElement("fakeelement");if(g.style.animationName!==void 0&&(c=!0),c===!1){for(let x=0;x<m.length;x++)if(g.style[m[x]+"AnimationName"]!==void 0){b=m[x],h="-"+b.toLowerCase()+"-",r=p[x],c=!0;break}}}n="resizeanim",t="@"+h+"keyframes "+n+" { from { opacity: 0; } to { opacity: 0; } } ",i=h+"animation: 1ms "+n+"; "}let u=function(c){if(!c.getElementById("detectElementResize")){let h=(t||"")+".resize-triggers { "+(i||"")+'visibility: hidden; opacity: 0; } .resize-triggers, .resize-triggers > div, .contract-trigger:before { content: " "; display: block; position: absolute; top: 0; left: 0; height: 100%; width: 100%; overflow: hidden; z-index: -1; } .resize-triggers > div { background: #eee; overflow: auto; } .contract-trigger:before { width: 200%; height: 200%; }',m=c.head||c.getElementsByTagName("head")[0],p=c.createElement("style");p.id="detectElementResize",p.type="text/css",e!=null&&p.setAttribute("nonce",e),p.styleSheet?p.styleSheet.cssText=h:p.appendChild(c.createTextNode(h)),m.appendChild(p)}};return{addResizeListener:function(c,h){if(l)c.attachEvent("onresize",h);else{if(!c.__resizeTriggers__){let m=c.ownerDocument,p=At.getComputedStyle(c);p&&p.position==="static"&&(c.style.position="relative"),u(m),c.__resizeLast__={},c.__resizeListeners__=[],(c.__resizeTriggers__=m.createElement("div")).className="resize-triggers";let b=m.createElement("div");b.className="expand-trigger",b.appendChild(m.createElement("div"));let g=m.createElement("div");g.className="contract-trigger",c.__resizeTriggers__.appendChild(b),c.__resizeTriggers__.appendChild(g),c.appendChild(c.__resizeTriggers__),o(c),c.addEventListener("scroll",s,!0),r&&(c.__resizeTriggers__.__animationListener__=function(v){v.animationName===n&&o(c)},c.__resizeTriggers__.addEventListener(r,c.__resizeTriggers__.__animationListener__))}c.__resizeListeners__.push(h)}},removeResizeListener:function(c,h){if(l)c.detachEvent("onresize",h);else if(c.__resizeListeners__.splice(c.__resizeListeners__.indexOf(h),1),!c.__resizeListeners__.length){c.removeEventListener("scroll",s,!0),c.__resizeTriggers__.__animationListener__&&(c.__resizeTriggers__.removeEventListener(r,c.__resizeTriggers__.__animationListener__),c.__resizeTriggers__.__animationListener__=null);try{c.__resizeTriggers__=!c.removeChild(c.__resizeTriggers__)}catch{}}}}}var Yo=class extends Uo.Component{constructor(...t){super(...t),this.state={height:this.props.defaultHeight||0,width:this.props.defaultWidth||0},this._autoSizer=null,this._detectElementResize=null,this._didLogDeprecationWarning=!1,this._parentNode=null,this._resizeObserver=null,this._timeoutId=null,this._onResize=()=>{this._timeoutId=null;let{disableHeight:n,disableWidth:r,onResize:i}=this.props;if(this._parentNode){let a=window.getComputedStyle(this._parentNode)||{},o=parseFloat(a.paddingLeft||"0"),s=parseFloat(a.paddingRight||"0"),l=parseFloat(a.paddingTop||"0"),u=parseFloat(a.paddingBottom||"0"),f=this._parentNode.getBoundingClientRect(),d=f.height-l-u,c=f.width-o-s;if(!n&&this.state.height!==d||!r&&this.state.width!==c){this.setState({height:d,width:c});let h=()=>{this._didLogDeprecationWarning||(this._didLogDeprecationWarning=!0,console.warn("scaledWidth and scaledHeight parameters have been deprecated; use width and height instead"))};typeof i=="function"&&i({height:d,width:c,get scaledHeight(){return h(),d},get scaledWidth(){return h(),c}})}}},this._setRef=n=>{this._autoSizer=n}}componentDidMount(){let{nonce:t}=this.props,n=this._autoSizer?this._autoSizer.parentNode:null;if(n!=null&&n.ownerDocument&&n.ownerDocument.defaultView&&n instanceof n.ownerDocument.defaultView.HTMLElement){this._parentNode=n;let r=n.ownerDocument.defaultView.ResizeObserver;r!=null?(this._resizeObserver=new r(()=>{this._timeoutId=setTimeout(this._onResize,0)}),this._resizeObserver.observe(n)):(this._detectElementResize=YS(t),this._detectElementResize.addResizeListener(n,this._onResize)),this._onResize()}}componentWillUnmount(){this._parentNode&&(this._detectElementResize&&this._detectElementResize.removeResizeListener(this._parentNode,this._onResize),this._timeoutId!==null&&clearTimeout(this._timeoutId),this._resizeObserver&&this._resizeObserver.disconnect())}render(){let{children:t,defaultHeight:n,defaultWidth:r,disableHeight:i=!1,disableWidth:a=!1,doNotBailOutOnEmptyChildren:o=!1,nonce:s,onResize:l,style:u={},tagName:f="div",...d}=this.props,{height:c,width:h}=this.state,m={overflow:"visible"},p={},b=!1;return i||(c===0&&(b=!0),m.height=0,p.height=c,p.scaledHeight=c),a||(h===0&&(b=!0),m.width=0,p.width=h,p.scaledWidth=h),o&&(b=!1),(0,Uo.createElement)(f,{ref:this._setRef,style:{...m,...u},...d},!b&&t(p))}};var Ee=W(Be());function US(e,t,n,r){var i=this,a=(0,Ee.useRef)(null),o=(0,Ee.useRef)(0),s=(0,Ee.useRef)(0),l=(0,Ee.useRef)(null),u=(0,Ee.useRef)([]),f=(0,Ee.useRef)(),d=(0,Ee.useRef)(),c=(0,Ee.useRef)(e),h=(0,Ee.useRef)(!0),m=(0,Ee.useRef)(),p=(0,Ee.useRef)();c.current=e;var b=typeof window<"u",g=!t&&t!==0&&b;if(typeof e!="function")throw new TypeError("Expected a function");t=+t||0;var x=!!(n=n||{}).leading,v=!("trailing"in n)||!!n.trailing,_=!!n.flushOnExit&&v,S="maxWait"in n,w="debounceOnServer"in n&&!!n.debounceOnServer,C=S?Math.max(+n.maxWait||0,t):null,R=(0,Ee.useMemo)(function(){var O=function(M){var q=u.current,N=f.current;return u.current=f.current=null,o.current=M,s.current=s.current||M,d.current=c.current.apply(N,q)},E=function(M,q){g&&cancelAnimationFrame(l.current),l.current=g?requestAnimationFrame(M):setTimeout(M,q)},k=function(M){if(!h.current)return!1;var q=M-a.current;return!a.current||q>=t||q<0||S&&M-o.current>=C},D=function(M){return l.current=null,v&&u.current?O(M):(u.current=f.current=null,d.current)},I=function M(){var q=Date.now();if(x&&s.current===o.current&&z(),k(q))return D(q);if(h.current){var N=t-(q-a.current),F=S?Math.min(N,C-(q-o.current)):N;E(M,F)}},z=function(){r&&r({})},T=function(){if(b||w){var M,q=Date.now(),N=k(q);if(u.current=[].slice.call(arguments),f.current=i,a.current=q,_&&!m.current&&(m.current=function(){var F;((F=globalThis.document)==null?void 0:F.visibilityState)==="hidden"&&p.current.flush()},(M=globalThis.document)==null||M.addEventListener==null||M.addEventListener("visibilitychange",m.current)),N){if(!l.current&&h.current)return o.current=a.current,E(I,t),x?O(a.current):d.current;if(S)return E(I,t),O(a.current)}return l.current||E(I,t),d.current}};return T.cancel=function(){var M=l.current;M&&(g?cancelAnimationFrame(l.current):clearTimeout(l.current)),o.current=0,u.current=a.current=f.current=l.current=null,M&&r&&r({})},T.isPending=function(){return!!l.current},T.flush=function(){return l.current?D(Date.now()):d.current},T},[x,S,t,C,v,_,g,b,w,r]);return p.current=R,(0,Ee.useEffect)(function(){return h.current=!0,function(){var O;_&&p.current.flush(),m.current&&((O=globalThis.document)==null||O.removeEventListener==null||O.removeEventListener("visibilitychange",m.current),m.current=null),h.current=!1}},[_]),R}function jS(e,t){return e===t}function Ug(e,t,n){var r=n&&n.equalityFn||jS,i=(0,Ee.useRef)(e),a=(0,Ee.useState)({})[1],o=US((0,Ee.useCallback)(function(l){i.current=l,a({})},[a]),t,n,a),s=(0,Ee.useRef)(e);return r(s.current,e)||(o(e),s.current=e),[i.current,o]}function Jr(e,t,n){e.prototype=t.prototype=n,n.constructor=e}function Na(e,t){var n=Object.create(e.prototype);for(var r in t)n[r]=t[r];return n}function Ln(){}var hr=.7,Zr=1/hr,Qr="\\s*([+-]?\\d+)\\s*",Da="\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)\\s*",Xt="\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)%\\s*",HS=/^#([0-9a-f]{3,8})$/,GS=new RegExp(`^rgb\\(${Qr},${Qr},${Qr}\\)$`),VS=new RegExp(`^rgb\\(${Xt},${Xt},${Xt}\\)$`),$S=new RegExp(`^rgba\\(${Qr},${Qr},${Qr},${Da}\\)$`),XS=new RegExp(`^rgba\\(${Xt},${Xt},${Xt},${Da}\\)$`),QS=new RegExp(`^hsl\\(${Da},${Xt},${Xt}\\)$`),KS=new RegExp(`^hsla\\(${Da},${Xt},${Xt},${Da}\\)$`),jg={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074};Jr(Ln,ei,{copy(e){return Object.assign(new this.constructor,this,e)},displayable(){return this.rgb().displayable()},hex:Hg,formatHex:Hg,formatHex8:ZS,formatHsl:JS,formatRgb:Gg,toString:Gg});function Hg(){return this.rgb().formatHex()}function ZS(){return this.rgb().formatHex8()}function JS(){return tb(this).formatHsl()}function Gg(){return this.rgb().formatRgb()}function ei(e){var t,n;return e=(e+"").trim().toLowerCase(),(t=HS.exec(e))?(n=t[1].length,t=parseInt(t[1],16),n===6?Vg(t):n===3?new Ve(t>>8&15|t>>4&240,t>>4&15|t&240,(t&15)<<4|t&15,1):n===8?jo(t>>24&255,t>>16&255,t>>8&255,(t&255)/255):n===4?jo(t>>12&15|t>>8&240,t>>8&15|t>>4&240,t>>4&15|t&240,((t&15)<<4|t&15)/255):null):(t=GS.exec(e))?new Ve(t[1],t[2],t[3],1):(t=VS.exec(e))?new Ve(t[1]*255/100,t[2]*255/100,t[3]*255/100,1):(t=$S.exec(e))?jo(t[1],t[2],t[3],t[4]):(t=XS.exec(e))?jo(t[1]*255/100,t[2]*255/100,t[3]*255/100,t[4]):(t=QS.exec(e))?Qg(t[1],t[2]/100,t[3]/100,1):(t=KS.exec(e))?Qg(t[1],t[2]/100,t[3]/100,t[4]):jg.hasOwnProperty(e)?Vg(jg[e]):e==="transparent"?new Ve(NaN,NaN,NaN,0):null}function Vg(e){return new Ve(e>>16&255,e>>8&255,e&255,1)}function jo(e,t,n,r){return r<=0&&(e=t=n=NaN),new Ve(e,t,n,r)}function Yl(e){return e instanceof Ln||(e=ei(e)),e?(e=e.rgb(),new Ve(e.r,e.g,e.b,e.opacity)):new Ve}function hn(e,t,n,r){return arguments.length===1?Yl(e):new Ve(e,t,n,r??1)}function Ve(e,t,n,r){this.r=+e,this.g=+t,this.b=+n,this.opacity=+r}Jr(Ve,hn,Na(Ln,{brighter(e){return e=e==null?Zr:Math.pow(Zr,e),new Ve(this.r*e,this.g*e,this.b*e,this.opacity)},darker(e){return e=e==null?hr:Math.pow(hr,e),new Ve(this.r*e,this.g*e,this.b*e,this.opacity)},rgb(){return this},clamp(){return new Ve(fr(this.r),fr(this.g),fr(this.b),Go(this.opacity))},displayable(){return-.5<=this.r&&this.r<255.5&&-.5<=this.g&&this.g<255.5&&-.5<=this.b&&this.b<255.5&&0<=this.opacity&&this.opacity<=1},hex:$g,formatHex:$g,formatHex8:eT,formatRgb:Xg,toString:Xg}));function $g(){return`#${cr(this.r)}${cr(this.g)}${cr(this.b)}`}function eT(){return`#${cr(this.r)}${cr(this.g)}${cr(this.b)}${cr((isNaN(this.opacity)?1:this.opacity)*255)}`}function Xg(){let e=Go(this.opacity);return`${e===1?"rgb(":"rgba("}${fr(this.r)}, ${fr(this.g)}, ${fr(this.b)}${e===1?")":`, ${e})`}`}function Go(e){return isNaN(e)?1:Math.max(0,Math.min(1,e))}function fr(e){return Math.max(0,Math.min(255,Math.round(e)||0))}function cr(e){return e=fr(e),(e<16?"0":"")+e.toString(16)}function Qg(e,t,n,r){return r<=0?e=t=n=NaN:n<=0||n>=1?e=t=NaN:t<=0&&(e=NaN),new Yt(e,t,n,r)}function tb(e){if(e instanceof Yt)return new Yt(e.h,e.s,e.l,e.opacity);if(e instanceof Ln||(e=ei(e)),!e)return new Yt;if(e instanceof Yt)return e;e=e.rgb();var t=e.r/255,n=e.g/255,r=e.b/255,i=Math.min(t,n,r),a=Math.max(t,n,r),o=NaN,s=a-i,l=(a+i)/2;return s?(t===a?o=(n-r)/s+(n<r)*6:n===a?o=(r-t)/s+2:o=(t-n)/s+4,s/=l<.5?a+i:2-a-i,o*=60):s=l>0&&l<1?0:o,new Yt(o,s,l,e.opacity)}function $o(e,t,n,r){return arguments.length===1?tb(e):new Yt(e,t,n,r??1)}function Yt(e,t,n,r){this.h=+e,this.s=+t,this.l=+n,this.opacity=+r}Jr(Yt,$o,Na(Ln,{brighter(e){return e=e==null?Zr:Math.pow(Zr,e),new Yt(this.h,this.s,this.l*e,this.opacity)},darker(e){return e=e==null?hr:Math.pow(hr,e),new Yt(this.h,this.s,this.l*e,this.opacity)},rgb(){var e=this.h%360+(this.h<0)*360,t=isNaN(e)||isNaN(this.s)?0:this.s,n=this.l,r=n+(n<.5?n:1-n)*t,i=2*n-r;return new Ve(Fl(e>=240?e-240:e+120,i,r),Fl(e,i,r),Fl(e<120?e+240:e-120,i,r),this.opacity)},clamp(){return new Yt(Kg(this.h),Ho(this.s),Ho(this.l),Go(this.opacity))},displayable(){return(0<=this.s&&this.s<=1||isNaN(this.s))&&0<=this.l&&this.l<=1&&0<=this.opacity&&this.opacity<=1},formatHsl(){let e=Go(this.opacity);return`${e===1?"hsl(":"hsla("}${Kg(this.h)}, ${Ho(this.s)*100}%, ${Ho(this.l)*100}%${e===1?")":`, ${e})`}`}}));function Kg(e){return e=(e||0)%360,e<0?e+360:e}function Ho(e){return Math.max(0,Math.min(1,e||0))}function Fl(e,t,n){return(e<60?t+(n-t)*e/60:e<180?n:e<240?t+(n-t)*(240-e)/60:t)*255}var nb=Math.PI/180,rb=180/Math.PI,Vo=18,ib=.96422,ab=1,ob=.82521,sb=4/29,Kr=6/29,ub=3*Kr*Kr,tT=Kr*Kr*Kr;function lb(e){if(e instanceof Qt)return new Qt(e.l,e.a,e.b,e.opacity);if(e instanceof dn)return fb(e);e instanceof Ve||(e=Yl(e));var t=Wl(e.r),n=Wl(e.g),r=Wl(e.b),i=Nl((.2225045*t+.7168786*n+.0606169*r)/ab),a,o;return t===n&&n===r?a=o=i:(a=Nl((.4360747*t+.3850649*n+.1430804*r)/ib),o=Nl((.0139322*t+.0971045*n+.7141733*r)/ob)),new Qt(116*i-16,500*(a-i),200*(i-o),e.opacity)}function cb(e,t,n,r){return arguments.length===1?lb(e):new Qt(e,t,n,r??1)}function Qt(e,t,n,r){this.l=+e,this.a=+t,this.b=+n,this.opacity=+r}Jr(Qt,cb,Na(Ln,{brighter(e){return new Qt(this.l+Vo*(e??1),this.a,this.b,this.opacity)},darker(e){return new Qt(this.l-Vo*(e??1),this.a,this.b,this.opacity)},rgb(){var e=(this.l+16)/116,t=isNaN(this.a)?e:e+this.a/500,n=isNaN(this.b)?e:e-this.b/200;return t=ib*Bl(t),e=ab*Bl(e),n=ob*Bl(n),new Ve(zl(3.1338561*t-1.6168667*e-.4906146*n),zl(-.9787684*t+1.9161415*e+.033454*n),zl(.0719453*t-.2289914*e+1.4052427*n),this.opacity)}}));function Nl(e){return e>tT?Math.pow(e,1/3):e/ub+sb}function Bl(e){return e>Kr?e*e*e:ub*(e-sb)}function zl(e){return 255*(e<=.0031308?12.92*e:1.055*Math.pow(e,1/2.4)-.055)}function Wl(e){return(e/=255)<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4)}function nT(e){if(e instanceof dn)return new dn(e.h,e.c,e.l,e.opacity);if(e instanceof Qt||(e=lb(e)),e.a===0&&e.b===0)return new dn(NaN,0<e.l&&e.l<100?0:NaN,e.l,e.opacity);var t=Math.atan2(e.b,e.a)*rb;return new dn(t<0?t+360:t,Math.sqrt(e.a*e.a+e.b*e.b),e.l,e.opacity)}function Xo(e,t,n,r){return arguments.length===1?nT(e):new dn(e,t,n,r??1)}function dn(e,t,n,r){this.h=+e,this.c=+t,this.l=+n,this.opacity=+r}function fb(e){if(isNaN(e.h))return new Qt(e.l,0,0,e.opacity);var t=e.h*nb;return new Qt(e.l,Math.cos(t)*e.c,Math.sin(t)*e.c,e.opacity)}Jr(dn,Xo,Na(Ln,{brighter(e){return new dn(this.h,this.c,this.l+Vo*(e??1),this.opacity)},darker(e){return new dn(this.h,this.c,this.l-Vo*(e??1),this.opacity)},rgb(){return fb(this).rgb()}}));var db=-.14861,Ul=1.78277,jl=-.29227,Qo=-.90649,Fa=1.97294,Zg=Fa*Qo,Jg=Fa*Ul,eb=Ul*jl-Qo*db;function rT(e){if(e instanceof dr)return new dr(e.h,e.s,e.l,e.opacity);e instanceof Ve||(e=Yl(e));var t=e.r/255,n=e.g/255,r=e.b/255,i=(eb*r+Zg*t-Jg*n)/(eb+Zg-Jg),a=r-i,o=(Fa*(n-i)-jl*a)/Qo,s=Math.sqrt(o*o+a*a)/(Fa*i*(1-i)),l=s?Math.atan2(o,a)*rb-120:NaN;return new dr(l<0?l+360:l,s,i,e.opacity)}function Pt(e,t,n,r){return arguments.length===1?rT(e):new dr(e,t,n,r??1)}function dr(e,t,n,r){this.h=+e,this.s=+t,this.l=+n,this.opacity=+r}Jr(dr,Pt,Na(Ln,{brighter(e){return e=e==null?Zr:Math.pow(Zr,e),new dr(this.h,this.s,this.l*e,this.opacity)},darker(e){return e=e==null?hr:Math.pow(hr,e),new dr(this.h,this.s,this.l*e,this.opacity)},rgb(){var e=isNaN(this.h)?0:(this.h+120)*nb,t=+this.l,n=isNaN(this.s)?0:this.s*t*(1-t),r=Math.cos(e),i=Math.sin(e);return new Ve(255*(t+n*(db*r+Ul*i)),255*(t+n*(jl*r+Qo*i)),255*(t+n*(Fa*r)),this.opacity)}}));function gb(e,t,n,r,i){var a=e*e,o=a*e;return((1-3*e+3*a-o)*t+(4-6*a+3*o)*n+(1+3*e+3*a-3*o)*r+o*i)/6}function iT(e){var t=e.length-1;return function(n){var r=n<=0?n=0:n>=1?(n=1,t-1):Math.floor(n*t),i=e[r],a=e[r+1],o=r>0?e[r-1]:2*i-a,s=r<t-1?e[r+2]:2*a-i;return gb((n-r/t)*t,o,i,a,s)}}function aT(e){var t=e.length;return function(n){var r=Math.floor(((n%=1)<0?++n:n)*t),i=e[(r+t-1)%t],a=e[r%t],o=e[(r+1)%t],s=e[(r+2)%t];return gb((n-r/t)*t,i,a,o,s)}}var Zo=e=>()=>e;function bb(e,t){return function(n){return e+n*t}}function oT(e,t,n){return e=Math.pow(e,n),t=Math.pow(t,n)-e,n=1/n,function(r){return Math.pow(e+r*t,n)}}function $l(e,t){var n=t-e;return n?bb(e,n>180||n<-180?n-360*Math.round(n/360):n):Zo(isNaN(e)?t:e)}function sT(e){return(e=+e)==1?pt:function(t,n){return n-t?oT(t,n,e):Zo(isNaN(t)?n:t)}}function pt(e,t){var n=t-e;return n?bb(e,n):Zo(isNaN(e)?t:e)}var hb=(function e(t){var n=sT(t);function r(i,a){var o=n((i=hn(i)).r,(a=hn(a)).r),s=n(i.g,a.g),l=n(i.b,a.b),u=pt(i.opacity,a.opacity);return function(f){return i.r=o(f),i.g=s(f),i.b=l(f),i.opacity=u(f),i+""}}return r.gamma=e,r})(1);function yb(e){return function(t){var n=t.length,r=new Array(n),i=new Array(n),a=new Array(n),o,s;for(o=0;o<n;++o)s=hn(t[o]),r[o]=s.r||0,i[o]=s.g||0,a[o]=s.b||0;return r=e(r),i=e(i),a=e(a),s.opacity=1,function(l){return s.r=r(l),s.g=i(l),s.b=a(l),s+""}}}var vb=yb(iT),sB=yb(aT);function uT(e,t){t||(t=[]);var n=e?Math.min(t.length,e.length):0,r=t.slice(),i;return function(a){for(i=0;i<n;++i)r[i]=e[i]*(1-a)+t[i]*a;return r}}function lT(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function cT(e,t){var n=t?t.length:0,r=e?Math.min(n,e.length):0,i=new Array(r),a=new Array(n),o;for(o=0;o<r;++o)i[o]=Jo(e[o],t[o]);for(;o<n;++o)a[o]=t[o];return function(s){for(o=0;o<r;++o)a[o]=i[o](s);return a}}function fT(e,t){var n=new Date;return e=+e,t=+t,function(r){return n.setTime(e*(1-r)+t*r),n}}function St(e,t){return e=+e,t=+t,function(n){return e*(1-n)+t*n}}function dT(e,t){var n={},r={},i;(e===null||typeof e!="object")&&(e={}),(t===null||typeof t!="object")&&(t={});for(i in t)i in e?n[i]=Jo(e[i],t[i]):r[i]=t[i];return function(a){for(i in n)r[i]=n[i](a);return r}}var Gl=/[-+]?(?:\d+\.?\d*|\.?\d+)(?:[eE][-+]?\d+)?/g,Hl=new RegExp(Gl.source,"g");function hT(e){return function(){return e}}function mT(e){return function(t){return e(t)+""}}function Xl(e,t){var n=Gl.lastIndex=Hl.lastIndex=0,r,i,a,o=-1,s=[],l=[];for(e=e+"",t=t+"";(r=Gl.exec(e))&&(i=Hl.exec(t));)(a=i.index)>n&&(a=t.slice(n,a),s[o]?s[o]+=a:s[++o]=a),(r=r[0])===(i=i[0])?s[o]?s[o]+=i:s[++o]=i:(s[++o]=null,l.push({i:o,x:St(r,i)})),n=Hl.lastIndex;return n<t.length&&(a=t.slice(n),s[o]?s[o]+=a:s[++o]=a),s.length<2?l[0]?mT(l[0].x):hT(t):(t=l.length,function(u){for(var f=0,d;f<t;++f)s[(d=l[f]).i]=d.x(u);return s.join("")})}function Jo(e,t){var n=typeof t,r;return t==null||n==="boolean"?Zo(t):(n==="number"?St:n==="string"?(r=ei(t))?(t=r,hb):Xl:t instanceof ei?hb:t instanceof Date?fT:lT(t)?uT:Array.isArray(t)?cT:typeof t.valueOf!="function"&&typeof t.toString!="function"||isNaN(t)?dT:St)(e,t)}function es(e,t){return e=+e,t=+t,function(n){return Math.round(e*(1-n)+t*n)}}var mb=180/Math.PI,Vl={translateX:0,translateY:0,rotate:0,skewX:0,scaleX:1,scaleY:1};function xb(e,t,n,r,i,a){var o,s,l;return(o=Math.sqrt(e*e+t*t))&&(e/=o,t/=o),(l=e*n+t*r)&&(n-=e*l,r-=t*l),(s=Math.sqrt(n*n+r*r))&&(n/=s,r/=s,l/=s),e*r<t*n&&(e=-e,t=-t,l=-l,o=-o),{translateX:i,translateY:a,rotate:Math.atan2(t,e)*mb,skewX:Math.atan(l)*mb,scaleX:o,scaleY:s}}var Ko;function pT(e){let t=new(typeof DOMMatrix=="function"?DOMMatrix:WebKitCSSMatrix)(e+"");return t.isIdentity?Vl:xb(t.a,t.b,t.c,t.d,t.e,t.f)}function gT(e){return e==null||(Ko||(Ko=document.createElementNS("http://www.w3.org/2000/svg","g")),Ko.setAttribute("transform",e),!(e=Ko.transform.baseVal.consolidate()))?Vl:(e=e.matrix,xb(e.a,e.b,e.c,e.d,e.e,e.f))}function _b(e,t,n,r){function i(u){return u.length?u.pop()+" ":""}function a(u,f,d,c,h,m){if(u!==d||f!==c){var p=h.push("translate(",null,t,null,n);m.push({i:p-4,x:St(u,d)},{i:p-2,x:St(f,c)})}else(d||c)&&h.push("translate("+d+t+c+n)}function o(u,f,d,c){u!==f?(u-f>180?f+=360:f-u>180&&(u+=360),c.push({i:d.push(i(d)+"rotate(",null,r)-2,x:St(u,f)})):f&&d.push(i(d)+"rotate("+f+r)}function s(u,f,d,c){u!==f?c.push({i:d.push(i(d)+"skewX(",null,r)-2,x:St(u,f)}):f&&d.push(i(d)+"skewX("+f+r)}function l(u,f,d,c,h,m){if(u!==d||f!==c){var p=h.push(i(h)+"scale(",null,",",null,")");m.push({i:p-4,x:St(u,d)},{i:p-2,x:St(f,c)})}else(d!==1||c!==1)&&h.push(i(h)+"scale("+d+","+c+")")}return function(u,f){var d=[],c=[];return u=e(u),f=e(f),a(u.translateX,u.translateY,f.translateX,f.translateY,d,c),o(u.rotate,f.rotate,d,c),s(u.skewX,f.skewX,d,c),l(u.scaleX,u.scaleY,f.scaleX,f.scaleY,d,c),u=f=null,function(h){for(var m=-1,p=c.length,b;++m<p;)d[(b=c[m]).i]=b.x(h);return d.join("")}}}var uB=_b(pT,"px, ","px)","deg)"),lB=_b(gT,", ",")",")"),bT=1e-12;function pb(e){return((e=Math.exp(e))+1/e)/2}function yT(e){return((e=Math.exp(e))-1/e)/2}function vT(e){return((e=Math.exp(2*e))-1)/(e+1)}var cB=(function e(t,n,r){function i(a,o){var s=a[0],l=a[1],u=a[2],f=o[0],d=o[1],c=o[2],h=f-s,m=d-l,p=h*h+m*m,b,g;if(p<bT)g=Math.log(c/u)/t,b=function(C){return[s+C*h,l+C*m,u*Math.exp(t*C*g)]};else{var x=Math.sqrt(p),v=(c*c-u*u+r*p)/(2*u*n*x),_=(c*c-u*u-r*p)/(2*c*n*x),S=Math.log(Math.sqrt(v*v+1)-v),w=Math.log(Math.sqrt(_*_+1)-_);g=(w-S)/t,b=function(C){var R=C*g,O=pb(S),E=u/(n*x)*(O*vT(t*R+S)-yT(S));return[s+E*h,l+E*m,u*O/pb(t*R+S)]}}return b.duration=Math.abs(g)*1e3*t/Math.SQRT2,b}return i.rho=function(a){var o=Math.max(.001,+a),s=o*o,l=s*s;return e(o,s,l)},i})(Math.SQRT2,2,4);function wb(e){return function(t,n){var r=e((t=$o(t)).h,(n=$o(n)).h),i=pt(t.s,n.s),a=pt(t.l,n.l),o=pt(t.opacity,n.opacity);return function(s){return t.h=r(s),t.s=i(s),t.l=a(s),t.opacity=o(s),t+""}}}var fB=wb($l),dB=wb(pt);function Sb(e){return function(t,n){var r=e((t=Xo(t)).h,(n=Xo(n)).h),i=pt(t.c,n.c),a=pt(t.l,n.l),o=pt(t.opacity,n.opacity);return function(s){return t.h=r(s),t.c=i(s),t.l=a(s),t.opacity=o(s),t+""}}}var hB=Sb($l),mB=Sb(pt);function Tb(e){return(function t(n){n=+n;function r(i,a){var o=e((i=Pt(i)).h,(a=Pt(a)).h),s=pt(i.s,a.s),l=pt(i.l,a.l),u=pt(i.opacity,a.opacity);return function(f){return i.h=o(f),i.s=s(f),i.l=l(Math.pow(f,n)),i.opacity=u(f),i+""}}return r.gamma=t,r})(1)}var pB=Tb($l),ts=Tb(pt);var Ff=W(jb(),1);function as(e){return function(){return e}}var XT=Math.cos;var Jl=Math.sin,ti=Math.sqrt,Hb=1e-12,os=Math.PI,PB=os/2,Qb=2*os;var OB=Array.prototype.slice;function QT(e){return typeof e=="object"&&"length"in e?e:Array.from(e)}function Kb(e){this._context=e}Kb.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._point=0},lineEnd:function(){(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2;default:this._context.lineTo(e,t);break}}};function ec(e){return new Kb(e)}var qB=KT(ec);function Zb(e){this._curve=e}Zb.prototype={areaStart:function(){this._curve.areaStart()},areaEnd:function(){this._curve.areaEnd()},lineStart:function(){this._curve.lineStart()},lineEnd:function(){this._curve.lineEnd()},point:function(e,t){this._curve.point(t*Math.sin(e),t*-Math.cos(e))}};function KT(e){function t(n){return new Zb(e(n))}return t._curve=e,t}var RB=ti(3);var ZT=ti(1/3),EB=ZT*2;var Jb=Jl(os/10)/Jl(7*os/10),LB=Jl(Qb/10)*Jb,IB=-XT(Qb/10)*Jb;var DB=ti(3);var FB=ti(3);var NB=ti(3)/2,JT=1/ti(12),BB=(JT/2+1)*3;function In(){}function ss(e,t,n){e._context.bezierCurveTo((2*e._x0+e._x1)/3,(2*e._y0+e._y1)/3,(e._x0+2*e._x1)/3,(e._y0+2*e._y1)/3,(e._x0+4*e._x1+t)/6,(e._y0+4*e._y1+n)/6)}function cs(e){this._context=e}cs.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._y0=this._y1=NaN,this._point=0},lineEnd:function(){switch(this._point){case 3:ss(this,this._x1,this._y1);case 2:this._context.lineTo(this._x1,this._y1);break}(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2;break;case 2:this._point=3,this._context.lineTo((5*this._x0+this._x1)/6,(5*this._y0+this._y1)/6);default:ss(this,e,t);break}this._x0=this._x1,this._x1=e,this._y0=this._y1,this._y1=t}};function e1(e){return new cs(e)}function t1(e){this._context=e}t1.prototype={areaStart:In,areaEnd:In,lineStart:function(){this._x0=this._x1=this._x2=this._x3=this._x4=this._y0=this._y1=this._y2=this._y3=this._y4=NaN,this._point=0},lineEnd:function(){switch(this._point){case 1:{this._context.moveTo(this._x2,this._y2),this._context.closePath();break}case 2:{this._context.moveTo((this._x2+2*this._x3)/3,(this._y2+2*this._y3)/3),this._context.lineTo((this._x3+2*this._x2)/3,(this._y3+2*this._y2)/3),this._context.closePath();break}case 3:{this.point(this._x2,this._y2),this.point(this._x3,this._y3),this.point(this._x4,this._y4);break}}},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._x2=e,this._y2=t;break;case 1:this._point=2,this._x3=e,this._y3=t;break;case 2:this._point=3,this._x4=e,this._y4=t,this._context.moveTo((this._x0+4*this._x1+e)/6,(this._y0+4*this._y1+t)/6);break;default:ss(this,e,t);break}this._x0=this._x1,this._x1=e,this._y0=this._y1,this._y1=t}};function n1(e){return new t1(e)}function r1(e){this._context=e}r1.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._y0=this._y1=NaN,this._point=0},lineEnd:function(){(this._line||this._line!==0&&this._point===3)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1;break;case 1:this._point=2;break;case 2:this._point=3;var n=(this._x0+4*this._x1+e)/6,r=(this._y0+4*this._y1+t)/6;this._line?this._context.lineTo(n,r):this._context.moveTo(n,r);break;case 3:this._point=4;default:ss(this,e,t);break}this._x0=this._x1,this._x1=e,this._y0=this._y1,this._y1=t}};function i1(e){return new r1(e)}function a1(e,t){this._basis=new cs(e),this._beta=t}a1.prototype={lineStart:function(){this._x=[],this._y=[],this._basis.lineStart()},lineEnd:function(){var e=this._x,t=this._y,n=e.length-1;if(n>0)for(var r=e[0],i=t[0],a=e[n]-r,o=t[n]-i,s=-1,l;++s<=n;)l=s/n,this._basis.point(this._beta*e[s]+(1-this._beta)*(r+l*a),this._beta*t[s]+(1-this._beta)*(i+l*o));this._x=this._y=null,this._basis.lineEnd()},point:function(e,t){this._x.push(+e),this._y.push(+t)}};var o1=(function e(t){function n(r){return t===1?new cs(r):new a1(r,t)}return n.beta=function(r){return e(+r)},n})(.85);function us(e,t,n){e._context.bezierCurveTo(e._x1+e._k*(e._x2-e._x0),e._y1+e._k*(e._y2-e._y0),e._x2+e._k*(e._x1-t),e._y2+e._k*(e._y1-n),e._x2,e._y2)}function tc(e,t){this._context=e,this._k=(1-t)/6}tc.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._x2=this._y0=this._y1=this._y2=NaN,this._point=0},lineEnd:function(){switch(this._point){case 2:this._context.lineTo(this._x2,this._y2);break;case 3:us(this,this._x1,this._y1);break}(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2,this._x1=e,this._y1=t;break;case 2:this._point=3;default:us(this,e,t);break}this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var s1=(function e(t){function n(r){return new tc(r,t)}return n.tension=function(r){return e(+r)},n})(0);function nc(e,t){this._context=e,this._k=(1-t)/6}nc.prototype={areaStart:In,areaEnd:In,lineStart:function(){this._x0=this._x1=this._x2=this._x3=this._x4=this._x5=this._y0=this._y1=this._y2=this._y3=this._y4=this._y5=NaN,this._point=0},lineEnd:function(){switch(this._point){case 1:{this._context.moveTo(this._x3,this._y3),this._context.closePath();break}case 2:{this._context.lineTo(this._x3,this._y3),this._context.closePath();break}case 3:{this.point(this._x3,this._y3),this.point(this._x4,this._y4),this.point(this._x5,this._y5);break}}},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._x3=e,this._y3=t;break;case 1:this._point=2,this._context.moveTo(this._x4=e,this._y4=t);break;case 2:this._point=3,this._x5=e,this._y5=t;break;default:us(this,e,t);break}this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var u1=(function e(t){function n(r){return new nc(r,t)}return n.tension=function(r){return e(+r)},n})(0);function rc(e,t){this._context=e,this._k=(1-t)/6}rc.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._x2=this._y0=this._y1=this._y2=NaN,this._point=0},lineEnd:function(){(this._line||this._line!==0&&this._point===3)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1;break;case 1:this._point=2;break;case 2:this._point=3,this._line?this._context.lineTo(this._x2,this._y2):this._context.moveTo(this._x2,this._y2);break;case 3:this._point=4;default:us(this,e,t);break}this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var l1=(function e(t){function n(r){return new rc(r,t)}return n.tension=function(r){return e(+r)},n})(0);function ic(e,t,n){var r=e._x1,i=e._y1,a=e._x2,o=e._y2;if(e._l01_a>Hb){var s=2*e._l01_2a+3*e._l01_a*e._l12_a+e._l12_2a,l=3*e._l01_a*(e._l01_a+e._l12_a);r=(r*s-e._x0*e._l12_2a+e._x2*e._l01_2a)/l,i=(i*s-e._y0*e._l12_2a+e._y2*e._l01_2a)/l}if(e._l23_a>Hb){var u=2*e._l23_2a+3*e._l23_a*e._l12_a+e._l12_2a,f=3*e._l23_a*(e._l23_a+e._l12_a);a=(a*u+e._x1*e._l23_2a-t*e._l12_2a)/f,o=(o*u+e._y1*e._l23_2a-n*e._l12_2a)/f}e._context.bezierCurveTo(r,i,a,o,e._x2,e._y2)}function c1(e,t){this._context=e,this._alpha=t}c1.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._x2=this._y0=this._y1=this._y2=NaN,this._l01_a=this._l12_a=this._l23_a=this._l01_2a=this._l12_2a=this._l23_2a=this._point=0},lineEnd:function(){switch(this._point){case 2:this._context.lineTo(this._x2,this._y2);break;case 3:this.point(this._x2,this._y2);break}(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){if(e=+e,t=+t,this._point){var n=this._x2-e,r=this._y2-t;this._l23_a=Math.sqrt(this._l23_2a=Math.pow(n*n+r*r,this._alpha))}switch(this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2;break;case 2:this._point=3;default:ic(this,e,t);break}this._l01_a=this._l12_a,this._l12_a=this._l23_a,this._l01_2a=this._l12_2a,this._l12_2a=this._l23_2a,this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var f1=(function e(t){function n(r){return t?new c1(r,t):new tc(r,0)}return n.alpha=function(r){return e(+r)},n})(.5);function d1(e,t){this._context=e,this._alpha=t}d1.prototype={areaStart:In,areaEnd:In,lineStart:function(){this._x0=this._x1=this._x2=this._x3=this._x4=this._x5=this._y0=this._y1=this._y2=this._y3=this._y4=this._y5=NaN,this._l01_a=this._l12_a=this._l23_a=this._l01_2a=this._l12_2a=this._l23_2a=this._point=0},lineEnd:function(){switch(this._point){case 1:{this._context.moveTo(this._x3,this._y3),this._context.closePath();break}case 2:{this._context.lineTo(this._x3,this._y3),this._context.closePath();break}case 3:{this.point(this._x3,this._y3),this.point(this._x4,this._y4),this.point(this._x5,this._y5);break}}},point:function(e,t){if(e=+e,t=+t,this._point){var n=this._x2-e,r=this._y2-t;this._l23_a=Math.sqrt(this._l23_2a=Math.pow(n*n+r*r,this._alpha))}switch(this._point){case 0:this._point=1,this._x3=e,this._y3=t;break;case 1:this._point=2,this._context.moveTo(this._x4=e,this._y4=t);break;case 2:this._point=3,this._x5=e,this._y5=t;break;default:ic(this,e,t);break}this._l01_a=this._l12_a,this._l12_a=this._l23_a,this._l01_2a=this._l12_2a,this._l12_2a=this._l23_2a,this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var h1=(function e(t){function n(r){return t?new d1(r,t):new nc(r,0)}return n.alpha=function(r){return e(+r)},n})(.5);function m1(e,t){this._context=e,this._alpha=t}m1.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._x2=this._y0=this._y1=this._y2=NaN,this._l01_a=this._l12_a=this._l23_a=this._l01_2a=this._l12_2a=this._l23_2a=this._point=0},lineEnd:function(){(this._line||this._line!==0&&this._point===3)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){if(e=+e,t=+t,this._point){var n=this._x2-e,r=this._y2-t;this._l23_a=Math.sqrt(this._l23_2a=Math.pow(n*n+r*r,this._alpha))}switch(this._point){case 0:this._point=1;break;case 1:this._point=2;break;case 2:this._point=3,this._line?this._context.lineTo(this._x2,this._y2):this._context.moveTo(this._x2,this._y2);break;case 3:this._point=4;default:ic(this,e,t);break}this._l01_a=this._l12_a,this._l12_a=this._l23_a,this._l01_2a=this._l12_2a,this._l12_2a=this._l23_2a,this._x0=this._x1,this._x1=this._x2,this._x2=e,this._y0=this._y1,this._y1=this._y2,this._y2=t}};var p1=(function e(t){function n(r){return t?new m1(r,t):new rc(r,0)}return n.alpha=function(r){return e(+r)},n})(.5);function g1(e){this._context=e}g1.prototype={areaStart:In,areaEnd:In,lineStart:function(){this._point=0},lineEnd:function(){this._point&&this._context.closePath()},point:function(e,t){e=+e,t=+t,this._point?this._context.lineTo(e,t):(this._point=1,this._context.moveTo(e,t))}};function b1(e){return new g1(e)}function Gb(e){return e<0?-1:1}function Vb(e,t,n){var r=e._x1-e._x0,i=t-e._x1,a=(e._y1-e._y0)/(r||i<0&&-0),o=(n-e._y1)/(i||r<0&&-0),s=(a*i+o*r)/(r+i);return(Gb(a)+Gb(o))*Math.min(Math.abs(a),Math.abs(o),.5*Math.abs(s))||0}function $b(e,t){var n=e._x1-e._x0;return n?(3*(e._y1-e._y0)/n-t)/2:t}function Zl(e,t,n){var r=e._x0,i=e._y0,a=e._x1,o=e._y1,s=(a-r)/3;e._context.bezierCurveTo(r+s,i+s*t,a-s,o-s*n,a,o)}function ls(e){this._context=e}ls.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x0=this._x1=this._y0=this._y1=this._t0=NaN,this._point=0},lineEnd:function(){switch(this._point){case 2:this._context.lineTo(this._x1,this._y1);break;case 3:Zl(this,this._t0,$b(this,this._t0));break}(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line=1-this._line},point:function(e,t){var n=NaN;if(e=+e,t=+t,!(e===this._x1&&t===this._y1)){switch(this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2;break;case 2:this._point=3,Zl(this,$b(this,n=Vb(this,e,t)),n);break;default:Zl(this,this._t0,n=Vb(this,e,t));break}this._x0=this._x1,this._x1=e,this._y0=this._y1,this._y1=t,this._t0=n}}};function y1(e){this._context=new v1(e)}(y1.prototype=Object.create(ls.prototype)).point=function(e,t){ls.prototype.point.call(this,t,e)};function v1(e){this._context=e}v1.prototype={moveTo:function(e,t){this._context.moveTo(t,e)},closePath:function(){this._context.closePath()},lineTo:function(e,t){this._context.lineTo(t,e)},bezierCurveTo:function(e,t,n,r,i,a){this._context.bezierCurveTo(t,e,r,n,a,i)}};function x1(e){return new ls(e)}function _1(e){return new y1(e)}function w1(e){this._context=e}w1.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x=[],this._y=[]},lineEnd:function(){var e=this._x,t=this._y,n=e.length;if(n)if(this._line?this._context.lineTo(e[0],t[0]):this._context.moveTo(e[0],t[0]),n===2)this._context.lineTo(e[1],t[1]);else for(var r=Xb(e),i=Xb(t),a=0,o=1;o<n;++a,++o)this._context.bezierCurveTo(r[0][a],i[0][a],r[1][a],i[1][a],e[o],t[o]);(this._line||this._line!==0&&n===1)&&this._context.closePath(),this._line=1-this._line,this._x=this._y=null},point:function(e,t){this._x.push(+e),this._y.push(+t)}};function Xb(e){var t,n=e.length-1,r,i=new Array(n),a=new Array(n),o=new Array(n);for(i[0]=0,a[0]=2,o[0]=e[0]+2*e[1],t=1;t<n-1;++t)i[t]=1,a[t]=4,o[t]=4*e[t]+2*e[t+1];for(i[n-1]=2,a[n-1]=7,o[n-1]=8*e[n-1]+e[n],t=1;t<n;++t)r=i[t]/a[t-1],a[t]-=r,o[t]-=r*o[t-1];for(i[n-1]=o[n-1]/a[n-1],t=n-2;t>=0;--t)i[t]=(o[t]-i[t+1])/a[t];for(a[n-1]=(e[n]+i[n-1])/2,t=0;t<n-1;++t)a[t]=2*e[t+1]-i[t+1];return[i,a]}function S1(e){return new w1(e)}function fs(e,t){this._context=e,this._t=t}fs.prototype={areaStart:function(){this._line=0},areaEnd:function(){this._line=NaN},lineStart:function(){this._x=this._y=NaN,this._point=0},lineEnd:function(){0<this._t&&this._t<1&&this._point===2&&this._context.lineTo(this._x,this._y),(this._line||this._line!==0&&this._point===1)&&this._context.closePath(),this._line>=0&&(this._t=1-this._t,this._line=1-this._line)},point:function(e,t){switch(e=+e,t=+t,this._point){case 0:this._point=1,this._line?this._context.lineTo(e,t):this._context.moveTo(e,t);break;case 1:this._point=2;default:{if(this._t<=0)this._context.lineTo(this._x,t),this._context.lineTo(e,t);else{var n=this._x*(1-this._t)+e*this._t;this._context.lineTo(n,this._y),this._context.lineTo(n,t)}break}}this._x=e,this._y=t}};function T1(e){return new fs(e,.5)}function k1(e){return new fs(e,0)}function M1(e){return new fs(e,1)}function mr(e,t){if((o=e.length)>1)for(var n=1,r,i,a=e[t[0]],o,s=a.length;n<o;++n)for(i=a,a=e[t[n]],r=0;r<s;++r)a[r][1]+=a[r][0]=isNaN(i[r][1])?i[r][0]:i[r][1]}function pr(e){for(var t=e.length,n=new Array(t);--t>=0;)n[t]=t;return n}function ek(e,t){return e[t]}function tk(e){let t=[];return t.key=e,t}function C1(){var e=as([]),t=pr,n=mr,r=ek;function i(a){var o=Array.from(e.apply(this,arguments),tk),s,l=o.length,u=-1,f;for(let d of a)for(s=0,++u;s<l;++s)(o[s][u]=[0,+r(d,o[s].key,u,a)]).data=d;for(s=0,f=QT(t(o));s<l;++s)o[f[s]].index=s;return n(o,f),o}return i.keys=function(a){return arguments.length?(e=typeof a=="function"?a:as(Array.from(a)),i):e},i.value=function(a){return arguments.length?(r=typeof a=="function"?a:as(+a),i):r},i.order=function(a){return arguments.length?(t=a==null?pr:typeof a=="function"?a:as(Array.from(a)),i):t},i.offset=function(a){return arguments.length?(n=a??mr,i):n},i}function A1(e,t){if((r=e.length)>0){for(var n,r,i=0,a=e[0].length,o;i<a;++i){for(o=n=0;n<r;++n)o+=e[n][i][1]||0;if(o)for(n=0;n<r;++n)e[n][i][1]/=o}mr(e,t)}}function ds(e,t){if((l=e.length)>0)for(var n,r=0,i,a,o,s,l,u=e[t[0]].length;r<u;++r)for(o=s=0,n=0;n<l;++n)(a=(i=e[t[n]][r])[1]-i[0])>0?(i[0]=o,i[1]=o+=a):a<0?(i[1]=s,i[0]=s+=a):(i[0]=0,i[1]=a)}function P1(e,t){if((i=e.length)>0){for(var n=0,r=e[t[0]],i,a=r.length;n<a;++n){for(var o=0,s=0;o<i;++o)s+=e[o][n][1]||0;r[n][1]+=r[n][0]=-s/2}mr(e,t)}}function O1(e,t){if(!(!((o=e.length)>0)||!((a=(i=e[t[0]]).length)>0))){for(var n=0,r=1,i,a,o;r<a;++r){for(var s=0,l=0,u=0;s<o;++s){for(var f=e[t[s]],d=f[r][1]||0,c=f[r-1][1]||0,h=(d-c)/2,m=0;m<s;++m){var p=e[t[m]],b=p[r][1]||0,g=p[r-1][1]||0;h+=b-g}l+=d,u+=h*d}i[r-1][1]+=i[r-1][0]=n,l&&(n-=u/l)}i[r-1][1]+=i[r-1][0]=n,mr(e,t)}}function nk(e){var t=e.map(rk);return pr(e).sort(function(n,r){return t[n]-t[r]})}function rk(e){for(var t=-1,n=0,r=e.length,i,a=-1/0;++t<r;)(i=+e[t][1])>a&&(a=i,n=t);return n}function ac(e){var t=e.map(q1);return pr(e).sort(function(n,r){return t[n]-t[r]})}function q1(e){for(var t=0,n=-1,r=e.length,i;++n<r;)(i=+e[n][1])&&(t+=i);return t}function R1(e){return ac(e).reverse()}function E1(e){var t=e.length,n,r,i=e.map(q1),a=nk(e),o=0,s=0,l=[],u=[];for(n=0;n<t;++n)r=a[n],o<s?(o+=i[r],l.push(r)):(s+=i[r],u.push(r));return u.reverse().concat(l)}function L1(e){return pr(e).reverse()}function Ba(e,t){return e==null||t==null?NaN:e<t?-1:e>t?1:e>=t?0:NaN}function ik(e,t){return e==null||t==null?NaN:t<e?-1:t>e?1:t>=e?0:NaN}function ps(e){let t,n,r;e.length!==2?(t=Ba,n=(s,l)=>Ba(e(s),l),r=(s,l)=>e(s)-l):(t=e===Ba||e===ik?e:ak,n=e,r=e);function i(s,l,u=0,f=s.length){if(u<f){if(t(l,l)!==0)return f;do{let d=u+f>>>1;n(s[d],l)<0?u=d+1:f=d}while(u<f)}return u}function a(s,l,u=0,f=s.length){if(u<f){if(t(l,l)!==0)return f;do{let d=u+f>>>1;n(s[d],l)<=0?u=d+1:f=d}while(u<f)}return u}function o(s,l,u=0,f=s.length){let d=i(s,l,u,f-1);return d>u&&r(s[d-1],l)>-r(s[d],l)?d-1:d}return{left:i,center:o,right:a}}function ak(){return 0}function ok(e){return e===null?NaN:+e}var D1=ps(Ba),F1=D1.right,WB=D1.left,YB=ps(ok).center;var UB=N1(B1),jB=N1(sk);function N1(e){return function(t,n,r=n){if(!((n=+n)>=0))throw new RangeError("invalid rx");if(!((r=+r)>=0))throw new RangeError("invalid ry");let{data:i,width:a,height:o}=t;if(!((a=Math.floor(a))>=0))throw new RangeError("invalid width");if(!((o=Math.floor(o!==void 0?o:i.length/a))>=0))throw new RangeError("invalid height");if(!a||!o||!n&&!r)return t;let s=n&&e(n),l=r&&e(r),u=i.slice();return s&&l?(ni(s,u,i,a,o),ni(s,i,u,a,o),ni(s,u,i,a,o),ri(l,i,u,a,o),ri(l,u,i,a,o),ri(l,i,u,a,o)):s?(ni(s,i,u,a,o),ni(s,u,i,a,o),ni(s,i,u,a,o)):l&&(ri(l,i,u,a,o),ri(l,u,i,a,o),ri(l,i,u,a,o)),t}}function ni(e,t,n,r,i){for(let a=0,o=r*i;a<o;)e(t,n,a,a+=r,1)}function ri(e,t,n,r,i){for(let a=0,o=r*i;a<r;++a)e(t,n,a,a+o,r)}function sk(e){let t=B1(e);return(n,r,i,a,o)=>{i<<=2,a<<=2,o<<=2,t(n,r,i+0,a+0,o),t(n,r,i+1,a+1,o),t(n,r,i+2,a+2,o),t(n,r,i+3,a+3,o)}}function B1(e){let t=Math.floor(e);if(t===e)return uk(e);let n=e-t,r=2*e+1;return(i,a,o,s,l)=>{if(!((s-=l)>=o))return;let u=t*a[o],f=l*t,d=f+l;for(let c=o,h=o+f;c<h;c+=l)u+=a[Math.min(s,c)];for(let c=o,h=s;c<=h;c+=l)u+=a[Math.min(s,c+f)],i[c]=(u+n*(a[Math.max(o,c-d)]+a[Math.min(s,c+d)]))/r,u-=a[Math.max(o,c-f)]}}function uk(e){let t=2*e+1;return(n,r,i,a,o)=>{if(!((a-=o)>=i))return;let s=e*r[i],l=o*e;for(let u=i,f=i+l;u<f;u+=o)s+=r[Math.min(a,u)];for(let u=i,f=a;u<=f;u+=o)s+=r[Math.min(a,u+l)],n[u]=s/t,s-=r[Math.max(i,u-l)]}}var za=class extends Map{constructor(t,n=fk){if(super(),Object.defineProperties(this,{_intern:{value:new Map},_key:{value:n}}),t!=null)for(let[r,i]of t)this.set(r,i)}get(t){return super.get(I1(this,t))}has(t){return super.has(I1(this,t))}set(t,n){return super.set(lk(this,t),n)}delete(t){return super.delete(ck(this,t))}};function I1({_intern:e,_key:t},n){let r=t(n);return e.has(r)?e.get(r):n}function lk({_intern:e,_key:t},n){let r=t(n);return e.has(r)?e.get(r):(e.set(r,n),n)}function ck({_intern:e,_key:t},n){let r=t(n);return e.has(r)&&(n=e.get(r),e.delete(r)),n}function fk(e){return e!==null&&typeof e=="object"?e.valueOf():e}var dk=Array.prototype,HB=dk.slice;var hk=Math.sqrt(50),mk=Math.sqrt(10),pk=Math.sqrt(2);function hs(e,t,n){let r=(t-e)/Math.max(0,n),i=Math.floor(Math.log10(r)),a=r/Math.pow(10,i),o=a>=hk?10:a>=mk?5:a>=pk?2:1,s,l,u;return i<0?(u=Math.pow(10,-i)/o,s=Math.round(e*u),l=Math.round(t*u),s/u<e&&++s,l/u>t&&--l,u=-u):(u=Math.pow(10,i)*o,s=Math.round(e/u),l=Math.round(t/u),s*u<e&&++s,l*u>t&&--l),l<s&&.5<=n&&n<2?hs(e,t,n*2):[s,l,u]}function gs(e,t,n){if(t=+t,e=+e,n=+n,!(n>0))return[];if(e===t)return[e];let r=t<e,[i,a,o]=r?hs(t,e,n):hs(e,t,n);if(!(a>=i))return[];let s=a-i+1,l=new Array(s);if(r)if(o<0)for(let u=0;u<s;++u)l[u]=(a-u)/-o;else for(let u=0;u<s;++u)l[u]=(a-u)*o;else if(o<0)for(let u=0;u<s;++u)l[u]=(i+u)/-o;else for(let u=0;u<s;++u)l[u]=(i+u)*o;return l}function ms(e,t,n){return t=+t,e=+e,n=+n,hs(e,t,n)[2]}function Wa(e,t,n){t=+t,e=+e,n=+n;let r=t<e,i=r?ms(t,e,n):ms(e,t,n);return(r?-1:1)*(i<0?1/-i:i)}function z1(e,t,n){e=+e,t=+t,n=(i=arguments.length)<2?(t=e,e=0,1):i<3?1:+n;for(var r=-1,i=Math.max(0,Math.ceil((t-e)/n))|0,a=new Array(i);++r<i;)a[r]=e+r*n;return a}var GB=gk(Math.random);function gk(e){return function(n,r=0,i=n.length){let a=i-(r=+r);for(;a;){let o=e()*a--|0,s=n[a+r];n[a+r]=n[o+r],n[o+r]=s}return n}}function W1(e){return Math.abs(e=Math.round(e))>=1e21?e.toLocaleString("en").replace(/,/g,""):e.toString(10)}function gr(e,t){if((n=(e=t?e.toExponential(t-1):e.toExponential()).indexOf("e"))<0)return null;var n,r=e.slice(0,n);return[r.length>1?r[0]+r.slice(2):r,+e.slice(n+1)]}function Kt(e){return e=gr(Math.abs(e)),e?e[1]:NaN}function Y1(e,t){return function(n,r){for(var i=n.length,a=[],o=0,s=e[0],l=0;i>0&&s>0&&(l+s+1>r&&(s=Math.max(1,r-l)),a.push(n.substring(i-=s,i+s)),!((l+=s+1)>r));)s=e[o=(o+1)%e.length];return a.reverse().join(t)}}function U1(e){return function(t){return t.replace(/[0-9]/g,function(n){return e[+n]})}}var bk=/^(?:(.)?([<>=^]))?([+\-( ])?([$#])?(0)?(\d+)?(,)?(\.\d+)?(~)?([a-z%])?$/i;function mn(e){if(!(t=bk.exec(e)))throw new Error("invalid format: "+e);var t;return new bs({fill:t[1],align:t[2],sign:t[3],symbol:t[4],zero:t[5],width:t[6],comma:t[7],precision:t[8]&&t[8].slice(1),trim:t[9],type:t[10]})}mn.prototype=bs.prototype;function bs(e){this.fill=e.fill===void 0?" ":e.fill+"",this.align=e.align===void 0?">":e.align+"",this.sign=e.sign===void 0?"-":e.sign+"",this.symbol=e.symbol===void 0?"":e.symbol+"",this.zero=!!e.zero,this.width=e.width===void 0?void 0:+e.width,this.comma=!!e.comma,this.precision=e.precision===void 0?void 0:+e.precision,this.trim=!!e.trim,this.type=e.type===void 0?"":e.type+""}bs.prototype.toString=function(){return this.fill+this.align+this.sign+this.symbol+(this.zero?"0":"")+(this.width===void 0?"":Math.max(1,this.width|0))+(this.comma?",":"")+(this.precision===void 0?"":"."+Math.max(0,this.precision|0))+(this.trim?"~":"")+this.type};function j1(e){e:for(var t=e.length,n=1,r=-1,i;n<t;++n)switch(e[n]){case".":r=i=n;break;case"0":r===0&&(r=n),i=n;break;default:if(!+e[n])break e;r>0&&(r=0);break}return r>0?e.slice(0,r)+e.slice(i+1):e}var oc;function H1(e,t){var n=gr(e,t);if(!n)return e+"";var r=n[0],i=n[1],a=i-(oc=Math.max(-8,Math.min(8,Math.floor(i/3)))*3)+1,o=r.length;return a===o?r:a>o?r+new Array(a-o+1).join("0"):a>0?r.slice(0,a)+"."+r.slice(a):"0."+new Array(1-a).join("0")+gr(e,Math.max(0,t+a-1))[0]}function sc(e,t){var n=gr(e,t);if(!n)return e+"";var r=n[0],i=n[1];return i<0?"0."+new Array(-i).join("0")+r:r.length>i+1?r.slice(0,i+1)+"."+r.slice(i+1):r+new Array(i-r.length+2).join("0")}var uc={"%":function(e,t){return(e*100).toFixed(t)},b:function(e){return Math.round(e).toString(2)},c:function(e){return e+""},d:W1,e:function(e,t){return e.toExponential(t)},f:function(e,t){return e.toFixed(t)},g:function(e,t){return e.toPrecision(t)},o:function(e){return Math.round(e).toString(8)},p:function(e,t){return sc(e*100,t)},r:sc,s:H1,X:function(e){return Math.round(e).toString(16).toUpperCase()},x:function(e){return Math.round(e).toString(16)}};function lc(e){return e}var G1=Array.prototype.map,V1=["y","z","a","f","p","n","\xB5","m","","k","M","G","T","P","E","Z","Y"];function $1(e){var t=e.grouping===void 0||e.thousands===void 0?lc:Y1(G1.call(e.grouping,Number),e.thousands+""),n=e.currency===void 0?"":e.currency[0]+"",r=e.currency===void 0?"":e.currency[1]+"",i=e.decimal===void 0?".":e.decimal+"",a=e.numerals===void 0?lc:U1(G1.call(e.numerals,String)),o=e.percent===void 0?"%":e.percent+"",s=e.minus===void 0?"-":e.minus+"",l=e.nan===void 0?"NaN":e.nan+"";function u(d){d=mn(d);var c=d.fill,h=d.align,m=d.sign,p=d.symbol,b=d.zero,g=d.width,x=d.comma,v=d.precision,_=d.trim,S=d.type;S==="n"?(x=!0,S="g"):uc[S]||(v===void 0&&(v=12),_=!0,S="g"),(b||c==="0"&&h==="=")&&(b=!0,c="0",h="=");var w=p==="$"?n:p==="#"&&/[boxX]/.test(S)?"0"+S.toLowerCase():"",C=p==="$"?r:/[%p]/.test(S)?o:"",R=uc[S],O=/[defgprs%]/.test(S);v=v===void 0?6:/[gprs]/.test(S)?Math.max(1,Math.min(21,v)):Math.max(0,Math.min(20,v));function E(k){var D=w,I=C,z,T,M;if(S==="c")I=R(k)+I,k="";else{k=+k;var q=k<0||1/k<0;if(k=isNaN(k)?l:R(Math.abs(k),v),_&&(k=j1(k)),q&&+k==0&&m!=="+"&&(q=!1),D=(q?m==="("?m:s:m==="-"||m==="("?"":m)+D,I=(S==="s"?V1[8+oc/3]:"")+I+(q&&m==="("?")":""),O){for(z=-1,T=k.length;++z<T;)if(M=k.charCodeAt(z),48>M||M>57){I=(M===46?i+k.slice(z+1):k.slice(z))+I,k=k.slice(0,z);break}}}x&&!b&&(k=t(k,1/0));var N=D.length+k.length+I.length,F=N<g?new Array(g-N+1).join(c):"";switch(x&&b&&(k=t(F+k,F.length?g-I.length:1/0),F=""),h){case"<":k=D+k+I+F;break;case"=":k=D+F+k+I;break;case"^":k=F.slice(0,N=F.length>>1)+D+k+I+F.slice(N);break;default:k=F+D+k+I;break}return a(k)}return E.toString=function(){return d+""},E}function f(d,c){var h=u((d=mn(d),d.type="f",d)),m=Math.max(-8,Math.min(8,Math.floor(Kt(c)/3)))*3,p=Math.pow(10,-m),b=V1[8+m/3];return function(g){return h(p*g)+b}}return{format:u,formatPrefix:f}}var ys,pn,vs;cc({decimal:".",thousands:",",grouping:[3],currency:["$",""],minus:"-"});function cc(e){return ys=$1(e),pn=ys.format,vs=ys.formatPrefix,ys}function fc(e){return Math.max(0,-Kt(Math.abs(e)))}function dc(e,t){return Math.max(0,Math.max(-8,Math.min(8,Math.floor(Kt(t)/3)))*3-Kt(Math.abs(e)))}function hc(e,t){return e=Math.abs(e),t=Math.abs(t)-e,Math.max(0,Kt(t)-Kt(e))+1}var mc=new Date,pc=new Date;function Ue(e,t,n,r){function i(a){return e(a=arguments.length===0?new Date:new Date(+a)),a}return i.floor=a=>(e(a=new Date(+a)),a),i.ceil=a=>(e(a=new Date(a-1)),t(a,1),e(a),a),i.round=a=>{let o=i(a),s=i.ceil(a);return a-o<s-a?o:s},i.offset=(a,o)=>(t(a=new Date(+a),o==null?1:Math.floor(o)),a),i.range=(a,o,s)=>{let l=[];if(a=i.ceil(a),s=s==null?1:Math.floor(s),!(a<o)||!(s>0))return l;let u;do l.push(u=new Date(+a)),t(a,s),e(a);while(u<a&&a<o);return l},i.filter=a=>Ue(o=>{if(o>=o)for(;e(o),!a(o);)o.setTime(o-1)},(o,s)=>{if(o>=o)if(s<0)for(;++s<=0;)for(;t(o,-1),!a(o););else for(;--s>=0;)for(;t(o,1),!a(o););}),n&&(i.count=(a,o)=>(mc.setTime(+a),pc.setTime(+o),e(mc),e(pc),Math.floor(n(mc,pc))),i.every=a=>(a=Math.floor(a),!isFinite(a)||!(a>0)?null:a>1?i.filter(r?o=>r(o)%a===0:o=>i.count(0,o)%a===0):i)),i}var xs=Ue(()=>{},(e,t)=>{e.setTime(+e+t)},(e,t)=>t-e);xs.every=e=>(e=Math.floor(e),!isFinite(e)||!(e>0)?null:e>1?Ue(t=>{t.setTime(Math.floor(t/e)*e)},(t,n)=>{t.setTime(+t+n*e)},(t,n)=>(n-t)/e):xs);var Lz=xs.range,gn=1e3,Ot=gn*60,bn=Ot*60,vn=bn*24,bc=vn*7,X1=vn*30,gc=vn*365,yn=Ue(e=>{e.setTime(e-e.getMilliseconds())},(e,t)=>{e.setTime(+e+t*gn)},(e,t)=>(t-e)/gn,e=>e.getUTCSeconds()),Iz=yn.range,_s=Ue(e=>{e.setTime(e-e.getMilliseconds()-e.getSeconds()*gn)},(e,t)=>{e.setTime(+e+t*Ot)},(e,t)=>(t-e)/Ot,e=>e.getMinutes()),Dz=_s.range,ws=Ue(e=>{e.setUTCSeconds(0,0)},(e,t)=>{e.setTime(+e+t*Ot)},(e,t)=>(t-e)/Ot,e=>e.getUTCMinutes()),Fz=ws.range,Ss=Ue(e=>{e.setTime(e-e.getMilliseconds()-e.getSeconds()*gn-e.getMinutes()*Ot)},(e,t)=>{e.setTime(+e+t*bn)},(e,t)=>(t-e)/bn,e=>e.getHours()),Nz=Ss.range,Ts=Ue(e=>{e.setUTCMinutes(0,0,0)},(e,t)=>{e.setTime(+e+t*bn)},(e,t)=>(t-e)/bn,e=>e.getUTCHours()),Bz=Ts.range,ks=Ue(e=>e.setHours(0,0,0,0),(e,t)=>e.setDate(e.getDate()+t),(e,t)=>(t-e-(t.getTimezoneOffset()-e.getTimezoneOffset())*Ot)/vn,e=>e.getDate()-1),zz=ks.range,yc=Ue(e=>{e.setUTCHours(0,0,0,0)},(e,t)=>{e.setUTCDate(e.getUTCDate()+t)},(e,t)=>(t-e)/vn,e=>e.getUTCDate()-1),Wz=yc.range,Q1=Ue(e=>{e.setUTCHours(0,0,0,0)},(e,t)=>{e.setUTCDate(e.getUTCDate()+t)},(e,t)=>(t-e)/vn,e=>Math.floor(e/vn)),Yz=Q1.range;function br(e){return Ue(t=>{t.setDate(t.getDate()-(t.getDay()+7-e)%7),t.setHours(0,0,0,0)},(t,n)=>{t.setDate(t.getDate()+n*7)},(t,n)=>(n-t-(n.getTimezoneOffset()-t.getTimezoneOffset())*Ot)/bc)}var Ms=br(0),yk=br(1),vk=br(2),xk=br(3),_k=br(4),wk=br(5),Sk=br(6),Uz=Ms.range,jz=yk.range,Hz=vk.range,Gz=xk.range,Vz=_k.range,$z=wk.range,Xz=Sk.range;function yr(e){return Ue(t=>{t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+7-e)%7),t.setUTCHours(0,0,0,0)},(t,n)=>{t.setUTCDate(t.getUTCDate()+n*7)},(t,n)=>(n-t)/bc)}var Cs=yr(0),Tk=yr(1),kk=yr(2),Mk=yr(3),Ck=yr(4),Ak=yr(5),Pk=yr(6),Qz=Cs.range,Kz=Tk.range,Zz=kk.range,Jz=Mk.range,eW=Ck.range,tW=Ak.range,nW=Pk.range,As=Ue(e=>{e.setDate(1),e.setHours(0,0,0,0)},(e,t)=>{e.setMonth(e.getMonth()+t)},(e,t)=>t.getMonth()-e.getMonth()+(t.getFullYear()-e.getFullYear())*12,e=>e.getMonth()),rW=As.range,Ps=Ue(e=>{e.setUTCDate(1),e.setUTCHours(0,0,0,0)},(e,t)=>{e.setUTCMonth(e.getUTCMonth()+t)},(e,t)=>t.getUTCMonth()-e.getUTCMonth()+(t.getUTCFullYear()-e.getUTCFullYear())*12,e=>e.getUTCMonth()),iW=Ps.range,Ya=Ue(e=>{e.setMonth(0,1),e.setHours(0,0,0,0)},(e,t)=>{e.setFullYear(e.getFullYear()+t)},(e,t)=>t.getFullYear()-e.getFullYear(),e=>e.getFullYear());Ya.every=e=>!isFinite(e=Math.floor(e))||!(e>0)?null:Ue(t=>{t.setFullYear(Math.floor(t.getFullYear()/e)*e),t.setMonth(0,1),t.setHours(0,0,0,0)},(t,n)=>{t.setFullYear(t.getFullYear()+n*e)});var aW=Ya.range,Ua=Ue(e=>{e.setUTCMonth(0,1),e.setUTCHours(0,0,0,0)},(e,t)=>{e.setUTCFullYear(e.getUTCFullYear()+t)},(e,t)=>t.getUTCFullYear()-e.getUTCFullYear(),e=>e.getUTCFullYear());Ua.every=e=>!isFinite(e=Math.floor(e))||!(e>0)?null:Ue(t=>{t.setUTCFullYear(Math.floor(t.getUTCFullYear()/e)*e),t.setUTCMonth(0,1),t.setUTCHours(0,0,0,0)},(t,n)=>{t.setUTCFullYear(t.getUTCFullYear()+n*e)});var oW=Ua.range;function K1(e,t,n,r,i,a){let o=[[yn,1,gn],[yn,5,5*gn],[yn,15,15*gn],[yn,30,30*gn],[a,1,Ot],[a,5,5*Ot],[a,15,15*Ot],[a,30,30*Ot],[i,1,bn],[i,3,3*bn],[i,6,6*bn],[i,12,12*bn],[r,1,vn],[r,2,2*vn],[n,1,bc],[t,1,X1],[t,3,3*X1],[e,1,gc]];function s(u,f,d){let c=f<u;c&&([u,f]=[f,u]);let h=d&&typeof d.range=="function"?d:l(u,f,d),m=h?h.range(u,+f+1):[];return c?m.reverse():m}function l(u,f,d){let c=Math.abs(f-u)/d,h=ps(([,,b])=>b).right(o,c);if(h===o.length)return e.every(Wa(u/gc,f/gc,d));if(h===0)return xs.every(Math.max(Wa(u,f,d),1));let[m,p]=o[c/o[h-1][2]<o[h][2]/c?h-1:h];return m.every(p)}return[s,l]}var[Z1,J1]=K1(Ua,Ps,Cs,Q1,Ts,ws),[ey,ty]=K1(Ya,As,Ms,ks,Ss,_s);var vc=new Date,xc=new Date;function ae(e,t,n,r){function i(a){return e(a=arguments.length===0?new Date:new Date(+a)),a}return i.floor=function(a){return e(a=new Date(+a)),a},i.ceil=function(a){return e(a=new Date(a-1)),t(a,1),e(a),a},i.round=function(a){var o=i(a),s=i.ceil(a);return a-o<s-a?o:s},i.offset=function(a,o){return t(a=new Date(+a),o==null?1:Math.floor(o)),a},i.range=function(a,o,s){var l=[],u;if(a=i.ceil(a),s=s==null?1:Math.floor(s),!(a<o)||!(s>0))return l;do l.push(u=new Date(+a)),t(a,s),e(a);while(u<a&&a<o);return l},i.filter=function(a){return ae(function(o){if(o>=o)for(;e(o),!a(o);)o.setTime(o-1)},function(o,s){if(o>=o)if(s<0)for(;++s<=0;)for(;t(o,-1),!a(o););else for(;--s>=0;)for(;t(o,1),!a(o););})},n&&(i.count=function(a,o){return vc.setTime(+a),xc.setTime(+o),e(vc),e(xc),Math.floor(n(vc,xc))},i.every=function(a){return a=Math.floor(a),!isFinite(a)||!(a>0)?null:a>1?i.filter(r?function(o){return r(o)%a===0}:function(o){return i.count(0,o)%a===0}):i}),i}var Os=ae(function(){},function(e,t){e.setTime(+e+t)},function(e,t){return t-e});Os.every=function(e){return e=Math.floor(e),!isFinite(e)||!(e>0)?null:e>1?ae(function(t){t.setTime(Math.floor(t/e)*e)},function(t,n){t.setTime(+t+n*e)},function(t,n){return(n-t)/e}):Os};var ii=Os,ny=Os.range;var vr=1e3,qt=6e4,ai=36e5,qs=864e5,Rs=6048e5;var ry=ae(function(e){e.setTime(e-e.getMilliseconds())},function(e,t){e.setTime(+e+t*vr)},function(e,t){return(t-e)/vr},function(e){return e.getUTCSeconds()}),oi=ry,iy=ry.range;var ay=ae(function(e){e.setTime(e-e.getMilliseconds()-e.getSeconds()*vr)},function(e,t){e.setTime(+e+t*qt)},function(e,t){return(t-e)/qt},function(e){return e.getMinutes()}),_c=ay,Ok=ay.range;var oy=ae(function(e){e.setTime(e-e.getMilliseconds()-e.getSeconds()*vr-e.getMinutes()*qt)},function(e,t){e.setTime(+e+t*ai)},function(e,t){return(t-e)/ai},function(e){return e.getHours()}),wc=oy,qk=oy.range;var sy=ae(function(e){e.setHours(0,0,0,0)},function(e,t){e.setDate(e.getDate()+t)},function(e,t){return(t-e-(t.getTimezoneOffset()-e.getTimezoneOffset())*qt)/qs},function(e){return e.getDate()-1}),Es=sy,Rk=sy.range;function xr(e){return ae(function(t){t.setDate(t.getDate()-(t.getDay()+7-e)%7),t.setHours(0,0,0,0)},function(t,n){t.setDate(t.getDate()+n*7)},function(t,n){return(n-t-(n.getTimezoneOffset()-t.getTimezoneOffset())*qt)/Rs})}var xn=xr(0),Dn=xr(1),Ls=xr(2),Is=xr(3),Zt=xr(4),Ds=xr(5),Fs=xr(6),uy=xn.range,Ek=Dn.range,Lk=Ls.range,Ik=Is.range,Dk=Zt.range,Fk=Ds.range,Nk=Fs.range;var ly=ae(function(e){e.setDate(1),e.setHours(0,0,0,0)},function(e,t){e.setMonth(e.getMonth()+t)},function(e,t){return t.getMonth()-e.getMonth()+(t.getFullYear()-e.getFullYear())*12},function(e){return e.getMonth()}),Sc=ly,Bk=ly.range;var Tc=ae(function(e){e.setMonth(0,1),e.setHours(0,0,0,0)},function(e,t){e.setFullYear(e.getFullYear()+t)},function(e,t){return t.getFullYear()-e.getFullYear()},function(e){return e.getFullYear()});Tc.every=function(e){return!isFinite(e=Math.floor(e))||!(e>0)?null:ae(function(t){t.setFullYear(Math.floor(t.getFullYear()/e)*e),t.setMonth(0,1),t.setHours(0,0,0,0)},function(t,n){t.setFullYear(t.getFullYear()+n*e)})};var _n=Tc,zk=Tc.range;var cy=ae(function(e){e.setUTCSeconds(0,0)},function(e,t){e.setTime(+e+t*qt)},function(e,t){return(t-e)/qt},function(e){return e.getUTCMinutes()}),kc=cy,Wk=cy.range;var fy=ae(function(e){e.setUTCMinutes(0,0,0)},function(e,t){e.setTime(+e+t*ai)},function(e,t){return(t-e)/ai},function(e){return e.getUTCHours()}),Mc=fy,Yk=fy.range;var dy=ae(function(e){e.setUTCHours(0,0,0,0)},function(e,t){e.setUTCDate(e.getUTCDate()+t)},function(e,t){return(t-e)/qs},function(e){return e.getUTCDate()-1}),Ns=dy,Uk=dy.range;function _r(e){return ae(function(t){t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+7-e)%7),t.setUTCHours(0,0,0,0)},function(t,n){t.setUTCDate(t.getUTCDate()+n*7)},function(t,n){return(n-t)/Rs})}var wn=_r(0),Fn=_r(1),Bs=_r(2),zs=_r(3),Jt=_r(4),Ws=_r(5),Ys=_r(6),hy=wn.range,jk=Fn.range,Hk=Bs.range,Gk=zs.range,Vk=Jt.range,$k=Ws.range,Xk=Ys.range;var my=ae(function(e){e.setUTCDate(1),e.setUTCHours(0,0,0,0)},function(e,t){e.setUTCMonth(e.getUTCMonth()+t)},function(e,t){return t.getUTCMonth()-e.getUTCMonth()+(t.getUTCFullYear()-e.getUTCFullYear())*12},function(e){return e.getUTCMonth()}),Cc=my,Qk=my.range;var Ac=ae(function(e){e.setUTCMonth(0,1),e.setUTCHours(0,0,0,0)},function(e,t){e.setUTCFullYear(e.getUTCFullYear()+t)},function(e,t){return t.getUTCFullYear()-e.getUTCFullYear()},function(e){return e.getUTCFullYear()});Ac.every=function(e){return!isFinite(e=Math.floor(e))||!(e>0)?null:ae(function(t){t.setUTCFullYear(Math.floor(t.getUTCFullYear()/e)*e),t.setUTCMonth(0,1),t.setUTCHours(0,0,0,0)},function(t,n){t.setUTCFullYear(t.getUTCFullYear()+n*e)})};var Sn=Ac,Kk=Ac.range;function Pc(e){if(0<=e.y&&e.y<100){var t=new Date(-1,e.m,e.d,e.H,e.M,e.S,e.L);return t.setFullYear(e.y),t}return new Date(e.y,e.m,e.d,e.H,e.M,e.S,e.L)}function Oc(e){if(0<=e.y&&e.y<100){var t=new Date(Date.UTC(-1,e.m,e.d,e.H,e.M,e.S,e.L));return t.setUTCFullYear(e.y),t}return new Date(Date.UTC(e.y,e.m,e.d,e.H,e.M,e.S,e.L))}function ja(e,t,n){return{y:e,m:t,d:n,H:0,M:0,S:0,L:0}}function qc(e){var t=e.dateTime,n=e.date,r=e.time,i=e.periods,a=e.days,o=e.shortDays,s=e.months,l=e.shortMonths,u=Ha(i),f=Ga(i),d=Ha(a),c=Ga(a),h=Ha(o),m=Ga(o),p=Ha(s),b=Ga(s),g=Ha(l),x=Ga(l),v={a:q,A:N,b:F,B:U,c:null,d:xy,e:xy,f:xM,g:OM,G:RM,H:bM,I:yM,j:vM,L:ky,m:_M,M:wM,p:$,q:oe,Q:Sy,s:Ty,S:SM,u:TM,U:kM,V:MM,w:CM,W:AM,x:null,X:null,y:PM,Y:qM,Z:EM,"%":wy},_={a:Z,A:X,b:de,B:ne,c:null,d:_y,e:_y,f:FM,g:VM,G:XM,H:LM,I:IM,j:DM,L:Cy,m:NM,M:BM,p:se,q:me,Q:Sy,s:Ty,S:zM,u:WM,U:YM,V:UM,w:jM,W:HM,x:null,X:null,y:GM,Y:$M,Z:QM,"%":wy},S={a:E,A:k,b:D,B:I,c:z,d:yy,e:yy,f:hM,g:by,G:gy,H:vy,I:vy,j:lM,L:dM,m:uM,M:cM,p:O,q:sM,Q:pM,s:gM,S:fM,u:nM,U:rM,V:iM,w:tM,W:aM,x:T,X:M,y:by,Y:gy,Z:oM,"%":mM};v.x=w(n,v),v.X=w(r,v),v.c=w(t,v),_.x=w(n,_),_.X=w(r,_),_.c=w(t,_);function w(L,Y){return function(B){var A=[],be=-1,re=0,Oe=L.length,Pe,Xe,Tt;for(B instanceof Date||(B=new Date(+B));++be<Oe;)L.charCodeAt(be)===37&&(A.push(L.slice(re,be)),(Xe=py[Pe=L.charAt(++be)])!=null?Pe=L.charAt(++be):Xe=Pe==="e"?" ":"0",(Tt=Y[Pe])&&(Pe=Tt(B,Xe)),A.push(Pe),re=be+1);return A.push(L.slice(re,be)),A.join("")}}function C(L,Y){return function(B){var A=ja(1900,void 0,1),be=R(A,L,B+="",0),re,Oe;if(be!=B.length)return null;if("Q"in A)return new Date(A.Q);if("s"in A)return new Date(A.s*1e3+("L"in A?A.L:0));if(Y&&!("Z"in A)&&(A.Z=0),"p"in A&&(A.H=A.H%12+A.p*12),A.m===void 0&&(A.m="q"in A?A.q:0),"V"in A){if(A.V<1||A.V>53)return null;"w"in A||(A.w=1),"Z"in A?(re=Oc(ja(A.y,0,1)),Oe=re.getUTCDay(),re=Oe>4||Oe===0?Fn.ceil(re):Fn(re),re=Ns.offset(re,(A.V-1)*7),A.y=re.getUTCFullYear(),A.m=re.getUTCMonth(),A.d=re.getUTCDate()+(A.w+6)%7):(re=Pc(ja(A.y,0,1)),Oe=re.getDay(),re=Oe>4||Oe===0?Dn.ceil(re):Dn(re),re=Es.offset(re,(A.V-1)*7),A.y=re.getFullYear(),A.m=re.getMonth(),A.d=re.getDate()+(A.w+6)%7)}else("W"in A||"U"in A)&&("w"in A||(A.w="u"in A?A.u%7:"W"in A?1:0),Oe="Z"in A?Oc(ja(A.y,0,1)).getUTCDay():Pc(ja(A.y,0,1)).getDay(),A.m=0,A.d="W"in A?(A.w+6)%7+A.W*7-(Oe+5)%7:A.w+A.U*7-(Oe+6)%7);return"Z"in A?(A.H+=A.Z/100|0,A.M+=A.Z%100,Oc(A)):Pc(A)}}function R(L,Y,B,A){for(var be=0,re=Y.length,Oe=B.length,Pe,Xe;be<re;){if(A>=Oe)return-1;if(Pe=Y.charCodeAt(be++),Pe===37){if(Pe=Y.charAt(be++),Xe=S[Pe in py?Y.charAt(be++):Pe],!Xe||(A=Xe(L,B,A))<0)return-1}else if(Pe!=B.charCodeAt(A++))return-1}return A}function O(L,Y,B){var A=u.exec(Y.slice(B));return A?(L.p=f.get(A[0].toLowerCase()),B+A[0].length):-1}function E(L,Y,B){var A=h.exec(Y.slice(B));return A?(L.w=m.get(A[0].toLowerCase()),B+A[0].length):-1}function k(L,Y,B){var A=d.exec(Y.slice(B));return A?(L.w=c.get(A[0].toLowerCase()),B+A[0].length):-1}function D(L,Y,B){var A=g.exec(Y.slice(B));return A?(L.m=x.get(A[0].toLowerCase()),B+A[0].length):-1}function I(L,Y,B){var A=p.exec(Y.slice(B));return A?(L.m=b.get(A[0].toLowerCase()),B+A[0].length):-1}function z(L,Y,B){return R(L,t,Y,B)}function T(L,Y,B){return R(L,n,Y,B)}function M(L,Y,B){return R(L,r,Y,B)}function q(L){return o[L.getDay()]}function N(L){return a[L.getDay()]}function F(L){return l[L.getMonth()]}function U(L){return s[L.getMonth()]}function $(L){return i[+(L.getHours()>=12)]}function oe(L){return 1+~~(L.getMonth()/3)}function Z(L){return o[L.getUTCDay()]}function X(L){return a[L.getUTCDay()]}function de(L){return l[L.getUTCMonth()]}function ne(L){return s[L.getUTCMonth()]}function se(L){return i[+(L.getUTCHours()>=12)]}function me(L){return 1+~~(L.getUTCMonth()/3)}return{format:function(L){var Y=w(L+="",v);return Y.toString=function(){return L},Y},parse:function(L){var Y=C(L+="",!1);return Y.toString=function(){return L},Y},utcFormat:function(L){var Y=w(L+="",_);return Y.toString=function(){return L},Y},utcParse:function(L){var Y=C(L+="",!0);return Y.toString=function(){return L},Y}}}var py={"-":"",_:" ",0:"0"},$e=/^\s*\d+/,Zk=/^%/,Jk=/[\\^$*+?|[\]().{}]/g;function le(e,t,n){var r=e<0?"-":"",i=(r?-e:e)+"",a=i.length;return r+(a<n?new Array(n-a+1).join(t)+i:i)}function eM(e){return e.replace(Jk,"\\$&")}function Ha(e){return new RegExp("^(?:"+e.map(eM).join("|")+")","i")}function Ga(e){return new Map(e.map((t,n)=>[t.toLowerCase(),n]))}function tM(e,t,n){var r=$e.exec(t.slice(n,n+1));return r?(e.w=+r[0],n+r[0].length):-1}function nM(e,t,n){var r=$e.exec(t.slice(n,n+1));return r?(e.u=+r[0],n+r[0].length):-1}function rM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.U=+r[0],n+r[0].length):-1}function iM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.V=+r[0],n+r[0].length):-1}function aM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.W=+r[0],n+r[0].length):-1}function gy(e,t,n){var r=$e.exec(t.slice(n,n+4));return r?(e.y=+r[0],n+r[0].length):-1}function by(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.y=+r[0]+(+r[0]>68?1900:2e3),n+r[0].length):-1}function oM(e,t,n){var r=/^(Z)|([+-]\d\d)(?::?(\d\d))?/.exec(t.slice(n,n+6));return r?(e.Z=r[1]?0:-(r[2]+(r[3]||"00")),n+r[0].length):-1}function sM(e,t,n){var r=$e.exec(t.slice(n,n+1));return r?(e.q=r[0]*3-3,n+r[0].length):-1}function uM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.m=r[0]-1,n+r[0].length):-1}function yy(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.d=+r[0],n+r[0].length):-1}function lM(e,t,n){var r=$e.exec(t.slice(n,n+3));return r?(e.m=0,e.d=+r[0],n+r[0].length):-1}function vy(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.H=+r[0],n+r[0].length):-1}function cM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.M=+r[0],n+r[0].length):-1}function fM(e,t,n){var r=$e.exec(t.slice(n,n+2));return r?(e.S=+r[0],n+r[0].length):-1}function dM(e,t,n){var r=$e.exec(t.slice(n,n+3));return r?(e.L=+r[0],n+r[0].length):-1}function hM(e,t,n){var r=$e.exec(t.slice(n,n+6));return r?(e.L=Math.floor(r[0]/1e3),n+r[0].length):-1}function mM(e,t,n){var r=Zk.exec(t.slice(n,n+1));return r?n+r[0].length:-1}function pM(e,t,n){var r=$e.exec(t.slice(n));return r?(e.Q=+r[0],n+r[0].length):-1}function gM(e,t,n){var r=$e.exec(t.slice(n));return r?(e.s=+r[0],n+r[0].length):-1}function xy(e,t){return le(e.getDate(),t,2)}function bM(e,t){return le(e.getHours(),t,2)}function yM(e,t){return le(e.getHours()%12||12,t,2)}function vM(e,t){return le(1+Es.count(_n(e),e),t,3)}function ky(e,t){return le(e.getMilliseconds(),t,3)}function xM(e,t){return ky(e,t)+"000"}function _M(e,t){return le(e.getMonth()+1,t,2)}function wM(e,t){return le(e.getMinutes(),t,2)}function SM(e,t){return le(e.getSeconds(),t,2)}function TM(e){var t=e.getDay();return t===0?7:t}function kM(e,t){return le(xn.count(_n(e)-1,e),t,2)}function My(e){var t=e.getDay();return t>=4||t===0?Zt(e):Zt.ceil(e)}function MM(e,t){return e=My(e),le(Zt.count(_n(e),e)+(_n(e).getDay()===4),t,2)}function CM(e){return e.getDay()}function AM(e,t){return le(Dn.count(_n(e)-1,e),t,2)}function PM(e,t){return le(e.getFullYear()%100,t,2)}function OM(e,t){return e=My(e),le(e.getFullYear()%100,t,2)}function qM(e,t){return le(e.getFullYear()%1e4,t,4)}function RM(e,t){var n=e.getDay();return e=n>=4||n===0?Zt(e):Zt.ceil(e),le(e.getFullYear()%1e4,t,4)}function EM(e){var t=e.getTimezoneOffset();return(t>0?"-":(t*=-1,"+"))+le(t/60|0,"0",2)+le(t%60,"0",2)}function _y(e,t){return le(e.getUTCDate(),t,2)}function LM(e,t){return le(e.getUTCHours(),t,2)}function IM(e,t){return le(e.getUTCHours()%12||12,t,2)}function DM(e,t){return le(1+Ns.count(Sn(e),e),t,3)}function Cy(e,t){return le(e.getUTCMilliseconds(),t,3)}function FM(e,t){return Cy(e,t)+"000"}function NM(e,t){return le(e.getUTCMonth()+1,t,2)}function BM(e,t){return le(e.getUTCMinutes(),t,2)}function zM(e,t){return le(e.getUTCSeconds(),t,2)}function WM(e){var t=e.getUTCDay();return t===0?7:t}function YM(e,t){return le(wn.count(Sn(e)-1,e),t,2)}function Ay(e){var t=e.getUTCDay();return t>=4||t===0?Jt(e):Jt.ceil(e)}function UM(e,t){return e=Ay(e),le(Jt.count(Sn(e),e)+(Sn(e).getUTCDay()===4),t,2)}function jM(e){return e.getUTCDay()}function HM(e,t){return le(Fn.count(Sn(e)-1,e),t,2)}function GM(e,t){return le(e.getUTCFullYear()%100,t,2)}function VM(e,t){return e=Ay(e),le(e.getUTCFullYear()%100,t,2)}function $M(e,t){return le(e.getUTCFullYear()%1e4,t,4)}function XM(e,t){var n=e.getUTCDay();return e=n>=4||n===0?Jt(e):Jt.ceil(e),le(e.getUTCFullYear()%1e4,t,4)}function QM(){return"+0000"}function wy(){return"%"}function Sy(e){return+e}function Ty(e){return Math.floor(+e/1e3)}var si,Nn,Us,js,Hs;Rc({dateTime:"%x, %X",date:"%-m/%-d/%Y",time:"%-I:%M:%S %p",periods:["AM","PM"],days:["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],shortDays:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],months:["January","February","March","April","May","June","July","August","September","October","November","December"],shortMonths:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]});function Rc(e){return si=qc(e),Nn=si.format,Us=si.parse,js=si.utcFormat,Hs=si.utcParse,si}function wr(e,t){switch(arguments.length){case 0:break;case 1:this.range(e);break;default:this.range(t).domain(e);break}return this}var Py=Symbol("implicit");function Tn(){var e=new za,t=[],n=[],r=Py;function i(a){let o=e.get(a);if(o===void 0){if(r!==Py)return r;e.set(a,o=t.push(a)-1)}return n[o%n.length]}return i.domain=function(a){if(!arguments.length)return t.slice();t=[],e=new za;for(let o of a)e.has(o)||e.set(o,t.push(o)-1);return i},i.range=function(a){return arguments.length?(n=Array.from(a),i):n.slice()},i.unknown=function(a){return arguments.length?(r=a,i):r},i.copy=function(){return Tn(t,n).unknown(r)},wr.apply(i,arguments),i}function Gs(){var e=Tn().unknown(void 0),t=e.domain,n=e.range,r=0,i=1,a,o,s=!1,l=0,u=0,f=.5;delete e.unknown;function d(){var c=t().length,h=i<r,m=h?i:r,p=h?r:i;a=(p-m)/Math.max(1,c-l+u*2),s&&(a=Math.floor(a)),m+=(p-m-a*(c-l))*f,o=a*(1-l),s&&(m=Math.round(m),o=Math.round(o));var b=z1(c).map(function(g){return m+a*g});return n(h?b.reverse():b)}return e.domain=function(c){return arguments.length?(t(c),d()):t()},e.range=function(c){return arguments.length?([r,i]=c,r=+r,i=+i,d()):[r,i]},e.rangeRound=function(c){return[r,i]=c,r=+r,i=+i,s=!0,d()},e.bandwidth=function(){return o},e.step=function(){return a},e.round=function(c){return arguments.length?(s=!!c,d()):s},e.padding=function(c){return arguments.length?(l=Math.min(1,u=+c),d()):l},e.paddingInner=function(c){return arguments.length?(l=Math.min(1,c),d()):l},e.paddingOuter=function(c){return arguments.length?(u=+c,d()):u},e.align=function(c){return arguments.length?(f=Math.max(0,Math.min(1,c)),d()):f},e.copy=function(){return Gs(t(),[r,i]).round(s).paddingInner(l).paddingOuter(u).align(f)},wr.apply(d(),arguments)}function Dy(e){var t=e.copy;return e.padding=e.paddingOuter,delete e.paddingInner,delete e.paddingOuter,e.copy=function(){return Dy(t())},e}function Fy(){return Dy(Gs.apply(null,arguments).paddingInner(1))}function KM(e){return function(){return e}}function ZM(e){return+e}var Oy=[0,1];function ui(e){return e}function Ec(e,t){return(t-=e=+e)?function(n){return(n-e)/t}:KM(isNaN(t)?NaN:.5)}function JM(e,t){var n;return e>t&&(n=e,e=t,t=n),function(r){return Math.max(e,Math.min(t,r))}}function eC(e,t,n){var r=e[0],i=e[1],a=t[0],o=t[1];return i<r?(r=Ec(i,r),a=n(o,a)):(r=Ec(r,i),a=n(a,o)),function(s){return a(r(s))}}function tC(e,t,n){var r=Math.min(e.length,t.length)-1,i=new Array(r),a=new Array(r),o=-1;for(e[r]<e[0]&&(e=e.slice().reverse(),t=t.slice().reverse());++o<r;)i[o]=Ec(e[o],e[o+1]),a[o]=n(t[o],t[o+1]);return function(s){var l=F1(e,s,1,r)-1;return a[l](i[l](s))}}function Vs(e,t){return t.domain(e.domain()).range(e.range()).interpolate(e.interpolate()).clamp(e.clamp()).unknown(e.unknown())}function Lc(){var e=Oy,t=Oy,n=Jo,r,i,a,o=ui,s,l,u;function f(){var c=Math.min(e.length,t.length);return o!==ui&&(o=JM(e[0],e[c-1])),s=c>2?tC:eC,l=u=null,d}function d(c){return c==null||isNaN(c=+c)?a:(l||(l=s(e.map(r),t,n)))(r(o(c)))}return d.invert=function(c){return o(i((u||(u=s(t,e.map(r),St)))(c)))},d.domain=function(c){return arguments.length?(e=Array.from(c,ZM),f()):e.slice()},d.range=function(c){return arguments.length?(t=Array.from(c),f()):t.slice()},d.rangeRound=function(c){return t=Array.from(c),n=es,f()},d.clamp=function(c){return arguments.length?(o=c?!0:ui,f()):o!==ui},d.interpolate=function(c){return arguments.length?(n=c,f()):n},d.unknown=function(c){return arguments.length?(a=c,d):a},function(c,h){return r=c,i=h,f()}}function Ny(){return Lc()(ui,ui)}function nC(e,t,n,r){var i=Wa(e,t,n),a;switch(r=mn(r??",f"),r.type){case"s":{var o=Math.max(Math.abs(e),Math.abs(t));return r.precision==null&&!isNaN(a=dc(i,o))&&(r.precision=a),vs(r,o)}case"":case"e":case"g":case"p":case"r":{r.precision==null&&!isNaN(a=hc(i,Math.max(Math.abs(e),Math.abs(t))))&&(r.precision=a-(r.type==="e"));break}case"f":case"%":{r.precision==null&&!isNaN(a=fc(i))&&(r.precision=a-(r.type==="%")*2);break}}return pn(r)}function By(e){var t=e.domain;return e.ticks=function(n){var r=t();return gs(r[0],r[r.length-1],n??10)},e.tickFormat=function(n,r){var i=t();return nC(i[0],i[i.length-1],n??10,r)},e.nice=function(n){n==null&&(n=10);var r=t(),i=0,a=r.length-1,o=r[i],s=r[a],l,u,f=10;for(s<o&&(u=o,o=s,s=u,u=i,i=a,a=u);f-- >0;){if(u=ms(o,s,n),u===l)return r[i]=o,r[a]=s,t(r);if(u>0)o=Math.floor(o/u)*u,s=Math.ceil(s/u)*u;else if(u<0)o=Math.ceil(o*u)/u,s=Math.floor(s*u)/u;else break;l=u}return e},e}function $s(){var e=Ny();return e.copy=function(){return Vs(e,$s())},wr.apply(e,arguments),By(e)}function zy(e,t){e=e.slice();var n=0,r=e.length-1,i=e[n],a=e[r],o;return a<i&&(o=n,n=r,r=o,o=i,i=a,a=o),e[n]=t.floor(i),e[r]=t.ceil(a),e}function qy(e){return Math.log(e)}function Ry(e){return Math.exp(e)}function rC(e){return-Math.log(-e)}function iC(e){return-Math.exp(-e)}function aC(e){return isFinite(e)?+("1e"+e):e<0?0:e}function oC(e){return e===10?aC:e===Math.E?Math.exp:t=>Math.pow(e,t)}function sC(e){return e===Math.E?Math.log:e===10&&Math.log10||e===2&&Math.log2||(e=Math.log(e),t=>Math.log(t)/e)}function Ey(e){return(t,n)=>-e(-t,n)}function uC(e){let t=e(qy,Ry),n=t.domain,r=10,i,a;function o(){return i=sC(r),a=oC(r),n()[0]<0?(i=Ey(i),a=Ey(a),e(rC,iC)):e(qy,Ry),t}return t.base=function(s){return arguments.length?(r=+s,o()):r},t.domain=function(s){return arguments.length?(n(s),o()):n()},t.ticks=s=>{let l=n(),u=l[0],f=l[l.length-1],d=f<u;d&&([u,f]=[f,u]);let c=i(u),h=i(f),m,p,b=s==null?10:+s,g=[];if(!(r%1)&&h-c<b){if(c=Math.floor(c),h=Math.ceil(h),u>0){for(;c<=h;++c)for(m=1;m<r;++m)if(p=c<0?m/a(-c):m*a(c),!(p<u)){if(p>f)break;g.push(p)}}else for(;c<=h;++c)for(m=r-1;m>=1;--m)if(p=c>0?m/a(-c):m*a(c),!(p<u)){if(p>f)break;g.push(p)}g.length*2<b&&(g=gs(u,f,b))}else g=gs(c,h,Math.min(h-c,b)).map(a);return d?g.reverse():g},t.tickFormat=(s,l)=>{if(s==null&&(s=10),l==null&&(l=r===10?"s":","),typeof l!="function"&&(!(r%1)&&(l=mn(l)).precision==null&&(l.trim=!0),l=pn(l)),s===1/0)return l;let u=Math.max(1,r*s/t.ticks().length);return f=>{let d=f/a(Math.round(i(f)));return d*r<r-.5&&(d*=r),d<=u?l(f):""}},t.nice=()=>n(zy(n(),{floor:s=>a(Math.floor(i(s))),ceil:s=>a(Math.ceil(i(s)))})),t}function Ic(){let e=uC(Lc()).domain([1,10]);return e.copy=()=>Vs(e,Ic()).base(e.base()),wr.apply(e,arguments),e}function Ly(e){return function(t){return Math.sign(t)*Math.log1p(Math.abs(t/e))}}function Iy(e){return function(t){return Math.sign(t)*Math.expm1(Math.abs(t))*e}}function lC(e){var t=1,n=e(Ly(t),Iy(t));return n.constant=function(r){return arguments.length?e(Ly(t=+r),Iy(t)):t},By(n)}function Dc(){var e=lC(Lc());return e.copy=function(){return Vs(e,Dc()).constant(e.constant())},wr.apply(e,arguments)}function cC(e){return new Date(e)}function fC(e){return e instanceof Date?+e:Math.round(e)}function Fc(e,t,n,r,i,a,o,s,l,u){var f=Ny(),d=f.invert,c=f.domain,h=u(".%L"),m=u(":%S"),p=u("%I:%M"),b=u("%I %p"),g=u("%a %d"),x=u("%b %d"),v=u("%B"),_=u("%Y");function S(w){return(l(w)<w?h:s(w)<w?m:o(w)<w?p:a(w)<w?b:r(w)<w?i(w)<w?g:x:n(w)<w?v:_)(w)}return f.invert=function(w){return new Date(Math.round(d(w)))},f.domain=function(w){return arguments.length?c(Array.from(w,fC)):c().map(cC)},f.ticks=function(w){var C=c();return e(C[0],C[C.length-1],w??10)},f.tickFormat=function(w,C){return C==null?S:u(C)},f.nice=function(w){var C=c();return(!w||typeof w.range!="function")&&(w=t(C[0],C[C.length-1],w??10)),w?c(zy(C,w)):f},f.copy=function(){return Vs(f,Fc(e,t,n,r,i,a,o,s,l,u))},f}function Wy(){return wr.apply(Fc(ey,ty,Ya,As,Ms,ks,Ss,_s,yn,Nn).domain([new Date(2e3,0,1),new Date(2e3,0,2)]),arguments)}function Yy(){return wr.apply(Fc(Z1,J1,Ua,Ps,Cs,yc,Ts,ws,yn,js).domain([Date.UTC(2e3,0,1),Date.UTC(2e3,0,2)]),arguments)}function Q(e){for(var t=e.length/6|0,n=new Array(t),r=0;r<t;)n[r]="#"+e.slice(r*6,++r*6);return n}var Ks=Q("1f77b4ff7f0e2ca02cd627289467bd8c564be377c27f7f7fbcbd2217becf"),Zs=Q("7fc97fbeaed4fdc086ffff99386cb0f0027fbf5b17666666"),Js=Q("1b9e77d95f027570b3e7298a66a61ee6ab02a6761d666666"),MY=Q("4269d0efb118ff725c6cc5b03ca951ff8ab7a463f297bbf59c6b4e9498a0"),eu=Q("a6cee31f78b4b2df8a33a02cfb9a99e31a1cfdbf6fff7f00cab2d66a3d9affff99b15928"),tu=Q("fbb4aeb3cde3ccebc5decbe4fed9a6ffffcce5d8bdfddaecf2f2f2"),nu=Q("b3e2cdfdcdaccbd5e8f4cae4e6f5c9fff2aef1e2cccccccc"),ru=Q("e41a1c377eb84daf4a984ea3ff7f00ffff33a65628f781bf999999"),iu=Q("66c2a5fc8d628da0cbe78ac3a6d854ffd92fe5c494b3b3b3"),Va=Q("8dd3c7ffffb3bebadafb807280b1d3fdb462b3de69fccde5d9d9d9bc80bdccebc5ffed6f"),Uy=Q("4e79a7f28e2ce1575976b7b259a14fedc949af7aa1ff9da79c755fbab0ab"),ve=e=>vb(e[e.length-1]),li=new Array(3).concat("d8b365f5f5f55ab4ac","a6611adfc27d80cdc1018571","a6611adfc27df5f5f580cdc1018571","8c510ad8b365f6e8c3c7eae55ab4ac01665e","8c510ad8b365f6e8c3f5f5f5c7eae55ab4ac01665e","8c510abf812ddfc27df6e8c3c7eae580cdc135978f01665e","8c510abf812ddfc27df6e8c3f5f5f5c7eae580cdc135978f01665e","5430058c510abf812ddfc27df6e8c3c7eae580cdc135978f01665e003c30","5430058c510abf812ddfc27df6e8c3f5f5f5c7eae580cdc135978f01665e003c30").map(Q),Nc=ve(li),ci=new Array(3).concat("af8dc3f7f7f77fbf7b","7b3294c2a5cfa6dba0008837","7b3294c2a5cff7f7f7a6dba0008837","762a83af8dc3e7d4e8d9f0d37fbf7b1b7837","762a83af8dc3e7d4e8f7f7f7d9f0d37fbf7b1b7837","762a839970abc2a5cfe7d4e8d9f0d3a6dba05aae611b7837","762a839970abc2a5cfe7d4e8f7f7f7d9f0d3a6dba05aae611b7837","40004b762a839970abc2a5cfe7d4e8d9f0d3a6dba05aae611b783700441b","40004b762a839970abc2a5cfe7d4e8f7f7f7d9f0d3a6dba05aae611b783700441b").map(Q),Bc=ve(ci),fi=new Array(3).concat("e9a3c9f7f7f7a1d76a","d01c8bf1b6dab8e1864dac26","d01c8bf1b6daf7f7f7b8e1864dac26","c51b7de9a3c9fde0efe6f5d0a1d76a4d9221","c51b7de9a3c9fde0eff7f7f7e6f5d0a1d76a4d9221","c51b7dde77aef1b6dafde0efe6f5d0b8e1867fbc414d9221","c51b7dde77aef1b6dafde0eff7f7f7e6f5d0b8e1867fbc414d9221","8e0152c51b7dde77aef1b6dafde0efe6f5d0b8e1867fbc414d9221276419","8e0152c51b7dde77aef1b6dafde0eff7f7f7e6f5d0b8e1867fbc414d9221276419").map(Q),zc=ve(fi),di=new Array(3).concat("998ec3f7f7f7f1a340","5e3c99b2abd2fdb863e66101","5e3c99b2abd2f7f7f7fdb863e66101","542788998ec3d8daebfee0b6f1a340b35806","542788998ec3d8daebf7f7f7fee0b6f1a340b35806","5427888073acb2abd2d8daebfee0b6fdb863e08214b35806","5427888073acb2abd2d8daebf7f7f7fee0b6fdb863e08214b35806","2d004b5427888073acb2abd2d8daebfee0b6fdb863e08214b358067f3b08","2d004b5427888073acb2abd2d8daebf7f7f7fee0b6fdb863e08214b358067f3b08").map(Q),Wc=ve(di),hi=new Array(3).concat("ef8a62f7f7f767a9cf","ca0020f4a58292c5de0571b0","ca0020f4a582f7f7f792c5de0571b0","b2182bef8a62fddbc7d1e5f067a9cf2166ac","b2182bef8a62fddbc7f7f7f7d1e5f067a9cf2166ac","b2182bd6604df4a582fddbc7d1e5f092c5de4393c32166ac","b2182bd6604df4a582fddbc7f7f7f7d1e5f092c5de4393c32166ac","67001fb2182bd6604df4a582fddbc7d1e5f092c5de4393c32166ac053061","67001fb2182bd6604df4a582fddbc7f7f7f7d1e5f092c5de4393c32166ac053061").map(Q),Yc=ve(hi),mi=new Array(3).concat("ef8a62ffffff999999","ca0020f4a582bababa404040","ca0020f4a582ffffffbababa404040","b2182bef8a62fddbc7e0e0e09999994d4d4d","b2182bef8a62fddbc7ffffffe0e0e09999994d4d4d","b2182bd6604df4a582fddbc7e0e0e0bababa8787874d4d4d","b2182bd6604df4a582fddbc7ffffffe0e0e0bababa8787874d4d4d","67001fb2182bd6604df4a582fddbc7e0e0e0bababa8787874d4d4d1a1a1a","67001fb2182bd6604df4a582fddbc7ffffffe0e0e0bababa8787874d4d4d1a1a1a").map(Q),Uc=ve(mi),pi=new Array(3).concat("fc8d59ffffbf91bfdb","d7191cfdae61abd9e92c7bb6","d7191cfdae61ffffbfabd9e92c7bb6","d73027fc8d59fee090e0f3f891bfdb4575b4","d73027fc8d59fee090ffffbfe0f3f891bfdb4575b4","d73027f46d43fdae61fee090e0f3f8abd9e974add14575b4","d73027f46d43fdae61fee090ffffbfe0f3f8abd9e974add14575b4","a50026d73027f46d43fdae61fee090e0f3f8abd9e974add14575b4313695","a50026d73027f46d43fdae61fee090ffffbfe0f3f8abd9e974add14575b4313695").map(Q),jc=ve(pi),gi=new Array(3).concat("fc8d59ffffbf91cf60","d7191cfdae61a6d96a1a9641","d7191cfdae61ffffbfa6d96a1a9641","d73027fc8d59fee08bd9ef8b91cf601a9850","d73027fc8d59fee08bffffbfd9ef8b91cf601a9850","d73027f46d43fdae61fee08bd9ef8ba6d96a66bd631a9850","d73027f46d43fdae61fee08bffffbfd9ef8ba6d96a66bd631a9850","a50026d73027f46d43fdae61fee08bd9ef8ba6d96a66bd631a9850006837","a50026d73027f46d43fdae61fee08bffffbfd9ef8ba6d96a66bd631a9850006837").map(Q),Hc=ve(gi),bi=new Array(3).concat("fc8d59ffffbf99d594","d7191cfdae61abdda42b83ba","d7191cfdae61ffffbfabdda42b83ba","d53e4ffc8d59fee08be6f59899d5943288bd","d53e4ffc8d59fee08bffffbfe6f59899d5943288bd","d53e4ff46d43fdae61fee08be6f598abdda466c2a53288bd","d53e4ff46d43fdae61fee08bffffbfe6f598abdda466c2a53288bd","9e0142d53e4ff46d43fdae61fee08be6f598abdda466c2a53288bd5e4fa2","9e0142d53e4ff46d43fdae61fee08bffffbfe6f598abdda466c2a53288bd5e4fa2").map(Q),Gc=ve(bi),yi=new Array(3).concat("e5f5f999d8c92ca25f","edf8fbb2e2e266c2a4238b45","edf8fbb2e2e266c2a42ca25f006d2c","edf8fbccece699d8c966c2a42ca25f006d2c","edf8fbccece699d8c966c2a441ae76238b45005824","f7fcfde5f5f9ccece699d8c966c2a441ae76238b45005824","f7fcfde5f5f9ccece699d8c966c2a441ae76238b45006d2c00441b").map(Q),Vc=ve(yi),vi=new Array(3).concat("e0ecf49ebcda8856a7","edf8fbb3cde38c96c688419d","edf8fbb3cde38c96c68856a7810f7c","edf8fbbfd3e69ebcda8c96c68856a7810f7c","edf8fbbfd3e69ebcda8c96c68c6bb188419d6e016b","f7fcfde0ecf4bfd3e69ebcda8c96c68c6bb188419d6e016b","f7fcfde0ecf4bfd3e69ebcda8c96c68c6bb188419d810f7c4d004b").map(Q),$c=ve(vi),xi=new Array(3).concat("e0f3dba8ddb543a2ca","f0f9e8bae4bc7bccc42b8cbe","f0f9e8bae4bc7bccc443a2ca0868ac","f0f9e8ccebc5a8ddb57bccc443a2ca0868ac","f0f9e8ccebc5a8ddb57bccc44eb3d32b8cbe08589e","f7fcf0e0f3dbccebc5a8ddb57bccc44eb3d32b8cbe08589e","f7fcf0e0f3dbccebc5a8ddb57bccc44eb3d32b8cbe0868ac084081").map(Q),Xc=ve(xi),_i=new Array(3).concat("fee8c8fdbb84e34a33","fef0d9fdcc8afc8d59d7301f","fef0d9fdcc8afc8d59e34a33b30000","fef0d9fdd49efdbb84fc8d59e34a33b30000","fef0d9fdd49efdbb84fc8d59ef6548d7301f990000","fff7ecfee8c8fdd49efdbb84fc8d59ef6548d7301f990000","fff7ecfee8c8fdd49efdbb84fc8d59ef6548d7301fb300007f0000").map(Q),Qc=ve(_i),wi=new Array(3).concat("ece2f0a6bddb1c9099","f6eff7bdc9e167a9cf02818a","f6eff7bdc9e167a9cf1c9099016c59","f6eff7d0d1e6a6bddb67a9cf1c9099016c59","f6eff7d0d1e6a6bddb67a9cf3690c002818a016450","fff7fbece2f0d0d1e6a6bddb67a9cf3690c002818a016450","fff7fbece2f0d0d1e6a6bddb67a9cf3690c002818a016c59014636").map(Q),Kc=ve(wi),Si=new Array(3).concat("ece7f2a6bddb2b8cbe","f1eef6bdc9e174a9cf0570b0","f1eef6bdc9e174a9cf2b8cbe045a8d","f1eef6d0d1e6a6bddb74a9cf2b8cbe045a8d","f1eef6d0d1e6a6bddb74a9cf3690c00570b0034e7b","fff7fbece7f2d0d1e6a6bddb74a9cf3690c00570b0034e7b","fff7fbece7f2d0d1e6a6bddb74a9cf3690c00570b0045a8d023858").map(Q),Zc=ve(Si),Ti=new Array(3).concat("e7e1efc994c7dd1c77","f1eef6d7b5d8df65b0ce1256","f1eef6d7b5d8df65b0dd1c77980043","f1eef6d4b9dac994c7df65b0dd1c77980043","f1eef6d4b9dac994c7df65b0e7298ace125691003f","f7f4f9e7e1efd4b9dac994c7df65b0e7298ace125691003f","f7f4f9e7e1efd4b9dac994c7df65b0e7298ace125698004367001f").map(Q),Jc=ve(Ti),ki=new Array(3).concat("fde0ddfa9fb5c51b8a","feebe2fbb4b9f768a1ae017e","feebe2fbb4b9f768a1c51b8a7a0177","feebe2fcc5c0fa9fb5f768a1c51b8a7a0177","feebe2fcc5c0fa9fb5f768a1dd3497ae017e7a0177","fff7f3fde0ddfcc5c0fa9fb5f768a1dd3497ae017e7a0177","fff7f3fde0ddfcc5c0fa9fb5f768a1dd3497ae017e7a017749006a").map(Q),ef=ve(ki),Mi=new Array(3).concat("edf8b17fcdbb2c7fb8","ffffcca1dab441b6c4225ea8","ffffcca1dab441b6c42c7fb8253494","ffffccc7e9b47fcdbb41b6c42c7fb8253494","ffffccc7e9b47fcdbb41b6c41d91c0225ea80c2c84","ffffd9edf8b1c7e9b47fcdbb41b6c41d91c0225ea80c2c84","ffffd9edf8b1c7e9b47fcdbb41b6c41d91c0225ea8253494081d58").map(Q),tf=ve(Mi),Ci=new Array(3).concat("f7fcb9addd8e31a354","ffffccc2e69978c679238443","ffffccc2e69978c67931a354006837","ffffccd9f0a3addd8e78c67931a354006837","ffffccd9f0a3addd8e78c67941ab5d238443005a32","ffffe5f7fcb9d9f0a3addd8e78c67941ab5d238443005a32","ffffe5f7fcb9d9f0a3addd8e78c67941ab5d238443006837004529").map(Q),nf=ve(Ci),Ai=new Array(3).concat("fff7bcfec44fd95f0e","ffffd4fed98efe9929cc4c02","ffffd4fed98efe9929d95f0e993404","ffffd4fee391fec44ffe9929d95f0e993404","ffffd4fee391fec44ffe9929ec7014cc4c028c2d04","ffffe5fff7bcfee391fec44ffe9929ec7014cc4c028c2d04","ffffe5fff7bcfee391fec44ffe9929ec7014cc4c02993404662506").map(Q),rf=ve(Ai),Pi=new Array(3).concat("ffeda0feb24cf03b20","ffffb2fecc5cfd8d3ce31a1c","ffffb2fecc5cfd8d3cf03b20bd0026","ffffb2fed976feb24cfd8d3cf03b20bd0026","ffffb2fed976feb24cfd8d3cfc4e2ae31a1cb10026","ffffccffeda0fed976feb24cfd8d3cfc4e2ae31a1cb10026","ffffccffeda0fed976feb24cfd8d3cfc4e2ae31a1cbd0026800026").map(Q),af=ve(Pi),Oi=new Array(3).concat("deebf79ecae13182bd","eff3ffbdd7e76baed62171b5","eff3ffbdd7e76baed63182bd08519c","eff3ffc6dbef9ecae16baed63182bd08519c","eff3ffc6dbef9ecae16baed64292c62171b5084594","f7fbffdeebf7c6dbef9ecae16baed64292c62171b5084594","f7fbffdeebf7c6dbef9ecae16baed64292c62171b508519c08306b").map(Q),of=ve(Oi),qi=new Array(3).concat("e5f5e0a1d99b31a354","edf8e9bae4b374c476238b45","edf8e9bae4b374c47631a354006d2c","edf8e9c7e9c0a1d99b74c47631a354006d2c","edf8e9c7e9c0a1d99b74c47641ab5d238b45005a32","f7fcf5e5f5e0c7e9c0a1d99b74c47641ab5d238b45005a32","f7fcf5e5f5e0c7e9c0a1d99b74c47641ab5d238b45006d2c00441b").map(Q),sf=ve(qi),Ri=new Array(3).concat("f0f0f0bdbdbd636363","f7f7f7cccccc969696525252","f7f7f7cccccc969696636363252525","f7f7f7d9d9d9bdbdbd969696636363252525","f7f7f7d9d9d9bdbdbd969696737373525252252525","fffffff0f0f0d9d9d9bdbdbd969696737373525252252525","fffffff0f0f0d9d9d9bdbdbd969696737373525252252525000000").map(Q),uf=ve(Ri),Ei=new Array(3).concat("efedf5bcbddc756bb1","f2f0f7cbc9e29e9ac86a51a3","f2f0f7cbc9e29e9ac8756bb154278f","f2f0f7dadaebbcbddc9e9ac8756bb154278f","f2f0f7dadaebbcbddc9e9ac8807dba6a51a34a1486","fcfbfdefedf5dadaebbcbddc9e9ac8807dba6a51a34a1486","fcfbfdefedf5dadaebbcbddc9e9ac8807dba6a51a354278f3f007d").map(Q),lf=ve(Ei),Li=new Array(3).concat("fee0d2fc9272de2d26","fee5d9fcae91fb6a4acb181d","fee5d9fcae91fb6a4ade2d26a50f15","fee5d9fcbba1fc9272fb6a4ade2d26a50f15","fee5d9fcbba1fc9272fb6a4aef3b2ccb181d99000d","fff5f0fee0d2fcbba1fc9272fb6a4aef3b2ccb181d99000d","fff5f0fee0d2fcbba1fc9272fb6a4aef3b2ccb181da50f1567000d").map(Q),cf=ve(Li),Ii=new Array(3).concat("fee6cefdae6be6550d","feeddefdbe85fd8d3cd94701","feeddefdbe85fd8d3ce6550da63603","feeddefdd0a2fdae6bfd8d3ce6550da63603","feeddefdd0a2fdae6bfd8d3cf16913d948018c2d04","fff5ebfee6cefdd0a2fdae6bfd8d3cf16913d948018c2d04","fff5ebfee6cefdd0a2fdae6bfd8d3cf16913d94801a636037f2704").map(Q),ff=ve(Ii);function jy(e){return e=Math.max(0,Math.min(1,e)),"rgb("+Math.max(0,Math.min(255,Math.round(-4.54-e*(35.34-e*(2381.73-e*(6402.7-e*(7024.72-e*2710.57)))))))+", "+Math.max(0,Math.min(255,Math.round(32.49+e*(170.73+e*(52.82-e*(131.46-e*(176.58-e*67.37)))))))+", "+Math.max(0,Math.min(255,Math.round(81.24+e*(442.36-e*(2482.43-e*(6167.24-e*(6614.94-e*2475.67)))))))+")"}var df=ts(Pt(300,.5,0),Pt(-240,.5,1)),hf=ts(Pt(-100,.75,.35),Pt(80,1.5,.8)),mf=ts(Pt(260,.75,.35),Pt(80,1.5,.8)),Xs=Pt();function pf(e){(e<0||e>1)&&(e-=Math.floor(e));var t=Math.abs(e-.5);return Xs.h=360*e-100,Xs.s=1.5-1.5*t,Xs.l=.8-.9*t,Xs+""}var Qs=hn(),dC=Math.PI/3,hC=Math.PI*2/3;function gf(e){var t;return e=(.5-e)*Math.PI,Qs.r=255*(t=Math.sin(e))*t,Qs.g=255*(t=Math.sin(e+dC))*t,Qs.b=255*(t=Math.sin(e+hC))*t,Qs+""}function Hy(e){return e=Math.max(0,Math.min(1,e)),"rgb("+Math.max(0,Math.min(255,Math.round(34.61+e*(1172.33-e*(10793.56-e*(33300.12-e*(38394.49-e*14825.05)))))))+", "+Math.max(0,Math.min(255,Math.round(23.31+e*(557.33+e*(1225.33-e*(3574.96-e*(1073.77+e*707.56)))))))+", "+Math.max(0,Math.min(255,Math.round(27.2+e*(3211.1-e*(15327.97-e*(27814-e*(22569.18-e*6838.66)))))))+")"}function au(e){var t=e.length;return function(n){return e[Math.max(0,Math.min(t-1,Math.floor(n*t)))]}}var bf=au(Q("44015444025645045745055946075a46085c460a5d460b5e470d60470e6147106347116447136548146748166848176948186a481a6c481b6d481c6e481d6f481f70482071482173482374482475482576482677482878482979472a7a472c7a472d7b472e7c472f7d46307e46327e46337f463480453581453781453882443983443a83443b84433d84433e85423f854240864241864142874144874045884046883f47883f48893e49893e4a893e4c8a3d4d8a3d4e8a3c4f8a3c508b3b518b3b528b3a538b3a548c39558c39568c38588c38598c375a8c375b8d365c8d365d8d355e8d355f8d34608d34618d33628d33638d32648e32658e31668e31678e31688e30698e306a8e2f6b8e2f6c8e2e6d8e2e6e8e2e6f8e2d708e2d718e2c718e2c728e2c738e2b748e2b758e2a768e2a778e2a788e29798e297a8e297b8e287c8e287d8e277e8e277f8e27808e26818e26828e26828e25838e25848e25858e24868e24878e23888e23898e238a8d228b8d228c8d228d8d218e8d218f8d21908d21918c20928c20928c20938c1f948c1f958b1f968b1f978b1f988b1f998a1f9a8a1e9b8a1e9c891e9d891f9e891f9f881fa0881fa1881fa1871fa28720a38620a48621a58521a68522a78522a88423a98324aa8325ab8225ac8226ad8127ad8128ae8029af7f2ab07f2cb17e2db27d2eb37c2fb47c31b57b32b67a34b67935b77937b87838b9773aba763bbb753dbc743fbc7340bd7242be7144bf7046c06f48c16e4ac16d4cc26c4ec36b50c46a52c56954c56856c66758c7655ac8645cc8635ec96260ca6063cb5f65cb5e67cc5c69cd5b6ccd5a6ece5870cf5773d05675d05477d1537ad1517cd2507fd34e81d34d84d44b86d54989d5488bd6468ed64590d74393d74195d84098d83e9bd93c9dd93ba0da39a2da37a5db36a8db34aadc32addc30b0dd2fb2dd2db5de2bb8de29bade28bddf26c0df25c2df23c5e021c8e020cae11fcde11dd0e11cd2e21bd5e21ad8e219dae319dde318dfe318e2e418e5e419e7e419eae51aece51befe51cf1e51df4e61ef6e620f8e621fbe723fde725")),yf=au(Q("00000401000501010601010802010902020b02020d03030f03031204041405041606051806051a07061c08071e0907200a08220b09240c09260d0a290e0b2b100b2d110c2f120d31130d34140e36150e38160f3b180f3d19103f1a10421c10441d11471e114920114b21114e22115024125325125527125829115a2a115c2c115f2d11612f116331116533106734106936106b38106c390f6e3b0f703d0f713f0f72400f74420f75440f764510774710784910784a10794c117a4e117b4f127b51127c52137c54137d56147d57157e59157e5a167e5c167f5d177f5f187f601880621980641a80651a80671b80681c816a1c816b1d816d1d816e1e81701f81721f817320817521817621817822817922827b23827c23827e24828025828125818326818426818627818827818928818b29818c29818e2a81902a81912b81932b80942c80962c80982d80992d809b2e7f9c2e7f9e2f7fa02f7fa1307ea3307ea5317ea6317da8327daa337dab337cad347cae347bb0357bb2357bb3367ab5367ab73779b83779ba3878bc3978bd3977bf3a77c03a76c23b75c43c75c53c74c73d73c83e73ca3e72cc3f71cd4071cf4070d0416fd2426fd3436ed5446dd6456cd8456cd9466bdb476adc4869de4968df4a68e04c67e24d66e34e65e44f64e55064e75263e85362e95462ea5661eb5760ec5860ed5a5fee5b5eef5d5ef05f5ef1605df2625df2645cf3655cf4675cf4695cf56b5cf66c5cf66e5cf7705cf7725cf8745cf8765cf9785df9795df97b5dfa7d5efa7f5efa815ffb835ffb8560fb8761fc8961fc8a62fc8c63fc8e64fc9065fd9266fd9467fd9668fd9869fd9a6afd9b6bfe9d6cfe9f6dfea16efea36ffea571fea772fea973feaa74feac76feae77feb078feb27afeb47bfeb67cfeb77efeb97ffebb81febd82febf84fec185fec287fec488fec68afec88cfeca8dfecc8ffecd90fecf92fed194fed395fed597fed799fed89afdda9cfddc9efddea0fde0a1fde2a3fde3a5fde5a7fde7a9fde9aafdebacfcecaefceeb0fcf0b2fcf2b4fcf4b6fcf6b8fcf7b9fcf9bbfcfbbdfcfdbf")),vf=au(Q("00000401000501010601010802010a02020c02020e03021004031204031405041706041907051b08051d09061f0a07220b07240c08260d08290e092b10092d110a30120a32140b34150b37160b39180c3c190c3e1b0c411c0c431e0c451f0c48210c4a230c4c240c4f260c51280b53290b552b0b572d0b592f0a5b310a5c320a5e340a5f3609613809623909633b09643d09653e0966400a67420a68440a68450a69470b6a490b6a4a0c6b4c0c6b4d0d6c4f0d6c510e6c520e6d540f6d550f6d57106e59106e5a116e5c126e5d126e5f136e61136e62146e64156e65156e67166e69166e6a176e6c186e6d186e6f196e71196e721a6e741a6e751b6e771c6d781c6d7a1d6d7c1d6d7d1e6d7f1e6c801f6c82206c84206b85216b87216b88226a8a226a8c23698d23698f24699025689225689326679526679727669827669a28659b29649d29649f2a63a02a63a22b62a32c61a52c60a62d60a82e5fa92e5eab2f5ead305dae305cb0315bb1325ab3325ab43359b63458b73557b93556ba3655bc3754bd3853bf3952c03a51c13a50c33b4fc43c4ec63d4dc73e4cc83f4bca404acb4149cc4248ce4347cf4446d04545d24644d34743d44842d54a41d74b3fd84c3ed94d3dda4e3cdb503bdd513ade5238df5337e05536e15635e25734e35933e45a31e55c30e65d2fe75e2ee8602de9612bea632aeb6429eb6628ec6726ed6925ee6a24ef6c23ef6e21f06f20f1711ff1731df2741cf3761bf37819f47918f57b17f57d15f67e14f68013f78212f78410f8850ff8870ef8890cf98b0bf98c0af98e09fa9008fa9207fa9407fb9606fb9706fb9906fb9b06fb9d07fc9f07fca108fca309fca50afca60cfca80dfcaa0ffcac11fcae12fcb014fcb216fcb418fbb61afbb81dfbba1ffbbc21fbbe23fac026fac228fac42afac62df9c72ff9c932f9cb35f8cd37f8cf3af7d13df7d340f6d543f6d746f5d949f5db4cf4dd4ff4df53f4e156f3e35af3e55df2e661f2e865f2ea69f1ec6df1ed71f1ef75f1f179f2f27df2f482f3f586f3f68af4f88ef5f992f6fa96f8fb9af9fc9dfafda1fcffa4")),xf=au(Q("0d088710078813078916078a19068c1b068d1d068e20068f2206902406912605912805922a05932c05942e05952f059631059733059735049837049938049a3a049a3c049b3e049c3f049c41049d43039e44039e46039f48039f4903a04b03a14c02a14e02a25002a25102a35302a35502a45601a45801a45901a55b01a55c01a65e01a66001a66100a76300a76400a76600a76700a86900a86a00a86c00a86e00a86f00a87100a87201a87401a87501a87701a87801a87a02a87b02a87d03a87e03a88004a88104a78305a78405a78606a68707a68808a68a09a58b0aa58d0ba58e0ca48f0da4910ea3920fa39410a29511a19613a19814a099159f9a169f9c179e9d189d9e199da01a9ca11b9ba21d9aa31e9aa51f99a62098a72197a82296aa2395ab2494ac2694ad2793ae2892b02991b12a90b22b8fb32c8eb42e8db52f8cb6308bb7318ab83289ba3388bb3488bc3587bd3786be3885bf3984c03a83c13b82c23c81c33d80c43e7fc5407ec6417dc7427cc8437bc9447aca457acb4679cc4778cc4977cd4a76ce4b75cf4c74d04d73d14e72d24f71d35171d45270d5536fd5546ed6556dd7566cd8576bd9586ada5a6ada5b69db5c68dc5d67dd5e66de5f65de6164df6263e06363e16462e26561e26660e3685fe4695ee56a5de56b5de66c5ce76e5be76f5ae87059e97158e97257ea7457eb7556eb7655ec7754ed7953ed7a52ee7b51ef7c51ef7e50f07f4ff0804ef1814df1834cf2844bf3854bf3874af48849f48948f58b47f58c46f68d45f68f44f79044f79143f79342f89441f89540f9973ff9983ef99a3efa9b3dfa9c3cfa9e3bfb9f3afba139fba238fca338fca537fca636fca835fca934fdab33fdac33fdae32fdaf31fdb130fdb22ffdb42ffdb52efeb72dfeb82cfeba2cfebb2bfebd2afebe2afec029fdc229fdc328fdc527fdc627fdc827fdca26fdcb26fccd25fcce25fcd025fcd225fbd324fbd524fbd724fad824fada24f9dc24f9dd25f8df25f8e125f7e225f7e425f6e626f6e826f5e926f5eb27f4ed27f3ee27f3f027f2f227f1f426f1f525f0f724f0f921"));var H=W(ou(),1),MP=W(at(),1),Nf=W(ya(),1);var Ja=W(La(),1),p2=W(Ma(),1),g2=W(hv(),1),b2=W(f2(),1),Za=W(Tl(),1),y2=(0,K.createContext)();var CP=function(e){var t=e.children,n=e.animate,r=n===void 0||n,i=e.config,a=i===void 0?"default":i,o=(0,K.useMemo)((function(){var s=(0,m2.default)(a)?Ju[a]:a;return{animate:r,config:s}}),[r,a]);return(0,ee.jsx)(y2.Provider,{value:o,children:t})},ft=function(){return(0,K.useContext)(y2)},AP=function(e){var t=e.children,n=e.condition,r=e.wrapper;return n?(0,K.cloneElement)(r,{},t):t},PP={position:"relative"},Bf=function(e){var t=e.children,n=e.theme,r=e.renderWrapper,i=r===void 0||r,a=e.isInteractive,o=a===void 0||a,s=e.animate,l=e.motionConfig,u=(0,K.useRef)(null);return(0,ee.jsx)(Og,{theme:n,children:(0,ee.jsx)(CP,{animate:s,config:l,children:(0,ee.jsx)(Dg,{container:u,children:(0,ee.jsxs)(AP,{condition:i,wrapper:(0,ee.jsx)("div",{style:PP,ref:u}),children:[t,o&&(0,ee.jsx)(Ig,{})]})})})})};var OP=function(e,t){return e.width===t.width&&e.height===t.height},qP=function(e){var t=e.children,n=e.width,r=e.height,i=e.onResize,a=e.debounceResize,o=Ug({width:n,height:r},a,{equalityFn:OP})[0];return(0,K.useEffect)((function(){i?.(o)}),[o,i]),(0,ee.jsx)(ee.Fragment,{children:t(o)})},zf=function(e){var t=e.children,n=e.defaultWidth,r=e.defaultHeight,i=e.onResize,a=e.debounceResize,o=a===void 0?0:a;return(0,ee.jsx)(Yo,{defaultWidth:n,defaultHeight:r,children:function(s){var l=s.width,u=s.height;return(0,ee.jsx)(qP,{width:l,height:u,onResize:i,debounceResize:o,children:t})}})};function d2(e,t){(t==null||t>e.length)&&(t=e.length);for(var n=0,r=Array(t);n<t;n++)r[n]=e[n];return r}function RP(e,t){var n=typeof Symbol<"u"&&e[Symbol.iterator]||e["@@iterator"];if(n)return(n=n.call(e)).next.bind(n);if(Array.isArray(e)||(n=(function(i,a){if(i){if(typeof i=="string")return d2(i,a);var o={}.toString.call(i).slice(8,-1);return o==="Object"&&i.constructor&&(o=i.constructor.name),o==="Map"||o==="Set"?Array.from(i):o==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o)?d2(i,a):void 0}})(e))||t&&e&&typeof e.length=="number"){n&&(e=n);var r=0;return function(){return r>=e.length?{done:!0}:{done:!1,value:e[r++]}}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function en(){return en=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},en.apply(null,arguments)}function v2(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}var EP=["id","colors"],LP=function(e){var t=e.id,n=e.colors,r=v2(e,EP);return(0,ee.jsx)("linearGradient",en({id:t,x1:0,x2:0,y1:0,y2:1},r,{children:n.map((function(i){var a=i.offset,o=i.color,s=i.opacity;return(0,ee.jsx)("stop",{offset:a+"%",stopColor:o,stopOpacity:s!==void 0?s:1},a)}))}))};var x2={linearGradient:LP},Xa={color:"#000000",background:"#ffffff",size:4,padding:4,stagger:!1},IP=(0,K.memo)((function(e){var t=e.id,n=e.background,r=n===void 0?Xa.background:n,i=e.color,a=i===void 0?Xa.color:i,o=e.size,s=o===void 0?Xa.size:o,l=e.padding,u=l===void 0?Xa.padding:l,f=e.stagger,d=f===void 0?Xa.stagger:f,c=s+u,h=s/2,m=u/2;return d===!0&&(c=2*s+2*u),(0,ee.jsxs)("pattern",{id:t,width:c,height:c,patternUnits:"userSpaceOnUse",children:[(0,ee.jsx)("rect",{width:c,height:c,fill:r}),(0,ee.jsx)("circle",{cx:m+h,cy:m+h,r:h,fill:a}),d&&(0,ee.jsx)("circle",{cx:1.5*u+s+h,cy:1.5*u+s+h,r:h,fill:a})]})}));var vU=2*Math.PI,Bn=function(e){return e*Math.PI/180},_2=function(e){return 180*e/Math.PI};var w2=function(e,t){return{x:Math.cos(e)*t,y:Math.sin(e)*t}},S2=function(e){var t=e%360;return t<0&&(t+=360),t};var T2={svg:{align:{left:"start",center:"middle",right:"end",start:"start",middle:"middle",end:"end"},baseline:{top:"text-before-edge",center:"central",bottom:"alphabetic"}},canvas:{align:{left:"left",center:"center",right:"right",start:"left",middle:"center",end:"right"},baseline:{top:"top",center:"middle",bottom:"bottom"}}};var Qa={spacing:5,rotation:0,background:"#000000",color:"#ffffff",lineWidth:2},DP=(0,K.memo)((function(e){var t=e.id,n=e.spacing,r=n===void 0?Qa.spacing:n,i=e.rotation,a=i===void 0?Qa.rotation:i,o=e.background,s=o===void 0?Qa.background:o,l=e.color,u=l===void 0?Qa.color:l,f=e.lineWidth,d=f===void 0?Qa.lineWidth:f,c=Math.round(a)%360,h=Math.abs(r);c>180?c-=360:c>90?c-=180:c<-180?c+=360:c<-90&&(c+=180);var m,p=h,b=h;return c===0?m=`
                M 0 0 L `+p+` 0
                M 0 `+b+" L "+p+" "+b+`
            `:c===90?m=`
                M 0 0 L 0 `+b+`
                M `+p+" 0 L "+p+" "+b+`
            `:(p=Math.abs(h/Math.sin(Bn(c))),b=h/Math.sin(Bn(90-c)),m=c>0?`
                    M 0 `+-b+" L "+2*p+" "+b+`
                    M `+-p+" "+-b+" L "+p+" "+b+`
                    M `+-p+" 0 L "+p+" "+2*b+`
                `:`
                    M `+-p+" "+b+" L "+p+" "+-b+`
                    M `+-p+" "+2*b+" L "+2*p+" "+-b+`
                    M 0 `+2*b+" L "+2*p+` 0
                `),(0,ee.jsxs)("pattern",{id:t,width:p,height:b,patternUnits:"userSpaceOnUse",children:[(0,ee.jsx)("rect",{width:p,height:b,fill:s,stroke:"rgba(255, 0, 0, 0.1)",strokeWidth:0}),(0,ee.jsx)("path",{d:m,strokeWidth:d,stroke:u,strokeLinecap:"square"})]})}));var Ka={color:"#000000",background:"#ffffff",size:4,padding:4,stagger:!1},FP=(0,K.memo)((function(e){var t=e.id,n=e.color,r=n===void 0?Ka.color:n,i=e.background,a=i===void 0?Ka.background:i,o=e.size,s=o===void 0?Ka.size:o,l=e.padding,u=l===void 0?Ka.padding:l,f=e.stagger,d=f===void 0?Ka.stagger:f,c=s+u,h=u/2;return d===!0&&(c=2*s+2*u),(0,ee.jsxs)("pattern",{id:t,width:c,height:c,patternUnits:"userSpaceOnUse",children:[(0,ee.jsx)("rect",{width:c,height:c,fill:a}),(0,ee.jsx)("rect",{x:h,y:h,width:s,height:s,fill:r}),d&&(0,ee.jsx)("rect",{x:1.5*u+s,y:1.5*u+s,width:s,height:s,fill:r})]})}));var k2={patternDots:IP,patternLines:DP,patternSquares:FP},NP=["type"],h2=en({},x2,k2),BP=(0,K.memo)((function(e){var t=e.defs;return!t||t.length<1?null:(0,ee.jsx)("defs",{"aria-hidden":!0,children:t.map((function(n){var r=n.type,i=v2(n,NP);return h2[r]?(0,K.createElement)(h2[r],en({key:i.id},i)):null}))})})),M2=(0,K.forwardRef)((function(e,t){var n=e.width,r=e.height,i=e.margin,a=e.defs,o=e.children,s=e.role,l=e.ariaLabel,u=e.ariaLabelledBy,f=e.ariaDescribedBy,d=e.isFocusable,c=Me();return(0,ee.jsxs)("svg",{xmlns:"http://www.w3.org/2000/svg",width:n,height:r,role:s,"aria-label":l,"aria-labelledby":u,"aria-describedby":f,focusable:d,tabIndex:d?0:void 0,ref:t,children:[(0,ee.jsx)(BP,{defs:a}),(0,ee.jsx)("rect",{width:n,height:r,fill:c.background}),(0,ee.jsx)("g",{transform:"translate("+i.left+","+i.top+")",children:o})]})})),zP=(0,K.memo)((function(e){var t=e.size,n=e.color,r=e.borderWidth,i=e.borderColor;return(0,ee.jsx)("circle",{r:t/2,fill:n,stroke:i,strokeWidth:r,style:{pointerEvents:"none"}})})),xU=(0,K.memo)((function(e){var t=e.x,n=e.y,r=e.symbol,i=r===void 0?zP:r,a=e.size,o=e.datum,s=e.color,l=e.borderWidth,u=e.borderColor,f=e.label,d=e.labelTextAnchor,c=d===void 0?"middle":d,h=e.labelYOffset,m=h===void 0?-12:h,p=e.ariaLabel,b=e.ariaLabelledBy,g=e.ariaDescribedBy,x=e.ariaHidden,v=e.ariaDisabled,_=e.isFocusable,S=_!==void 0&&_,w=e.tabIndex,C=w===void 0?0:w,R=e.onFocus,O=e.onBlur,E=e.testId,k=Me(),D=ft(),I=D.animate,z=D.config,T=_t({transform:"translate("+t+", "+n+")",config:z,immediate:!I}),M=(0,K.useCallback)((function(N){R?.(o,N)}),[R,o]),q=(0,K.useCallback)((function(N){O?.(o,N)}),[O,o]);return(0,ee.jsxs)(ye.g,{transform:T.transform,style:{pointerEvents:"none"},focusable:S,tabIndex:S?C:void 0,"aria-label":p,"aria-labelledby":b,"aria-describedby":g,"aria-disabled":v,"aria-hidden":x,onFocus:S&&R?M:void 0,onBlur:S&&O?q:void 0,"data-testid":E,children:[(0,K.createElement)(i,{size:a,color:s,datum:o,borderWidth:l,borderColor:u}),f&&(0,ee.jsx)("text",{textAnchor:c,y:m,style:Cg(k.dots.text),children:f})]})})),WP=(0,K.memo)((function(e){var t=e.width,n=e.height,r=e.axis,i=e.scale,a=e.value,o=e.lineStyle,s=e.textStyle,l=e.legend,u=e.legendNode,f=e.legendPosition,d=f===void 0?"top-right":f,c=e.legendOffsetX,h=c===void 0?14:c,m=e.legendOffsetY,p=m===void 0?14:m,b=e.legendOrientation,g=b===void 0?"horizontal":b,x=Me(),v=0,_=0,S=0,w=0;if(r==="y"?(S=i(a),_=t):(v=i(a),w=n),l&&!u){var C=(function(R){var O=R.axis,E=R.width,k=R.height,D=R.position,I=R.offsetX,z=R.offsetY,T=R.orientation,M=0,q=0,N=T==="vertical"?-90:0,F="start";if(O==="x")switch(D){case"top-left":M=-I,q=z,F="end";break;case"top":q=-z,F=T==="horizontal"?"middle":"start";break;case"top-right":M=I,q=z,F=T==="horizontal"?"start":"end";break;case"right":M=I,q=k/2,F=T==="horizontal"?"start":"middle";break;case"bottom-right":M=I,q=k-z,F="start";break;case"bottom":q=k+z,F=T==="horizontal"?"middle":"end";break;case"bottom-left":q=k-z,M=-I,F=T==="horizontal"?"end":"start";break;case"left":M=-I,q=k/2,F=T==="horizontal"?"end":"middle"}else switch(D){case"top-left":M=I,q=-z,F="start";break;case"top":M=E/2,q=-z,F=T==="horizontal"?"middle":"start";break;case"top-right":M=E-I,q=-z,F=T==="horizontal"?"end":"start";break;case"right":M=E+I,F=T==="horizontal"?"start":"middle";break;case"bottom-right":M=E-I,q=z,F="end";break;case"bottom":M=E/2,q=z,F=T==="horizontal"?"middle":"end";break;case"bottom-left":M=I,q=z,F=T==="horizontal"?"start":"end";break;case"left":M=-I,F=T==="horizontal"?"end":"middle"}return{x:M,y:q,rotation:N,textAnchor:F}})({axis:r,width:t,height:n,position:d,offsetX:h,offsetY:p,orientation:g});u=(0,ee.jsx)("text",{transform:"translate("+C.x+", "+C.y+") rotate("+C.rotation+")",textAnchor:C.textAnchor,dominantBaseline:"central",style:s,children:l})}return(0,ee.jsxs)("g",{transform:"translate("+v+", "+S+")",children:[(0,ee.jsx)("line",{x1:0,x2:_,y1:0,y2:w,stroke:x.markers.lineColor,strokeWidth:x.markers.lineStrokeWidth,style:o}),u]})})),C2=(0,K.memo)((function(e){var t=e.markers,n=e.width,r=e.height,i=e.xScale,a=e.yScale;return t&&t.length!==0?t.map((function(o,s){return(0,ee.jsx)(WP,en({},o,{width:n,height:r,scale:o.axis==="y"?a:i}),s)})):null}));var A2=function(e){var t=ft(),n=t.animate,r=t.config,i=(function(s){var l=(0,K.useRef)();return(0,K.useEffect)((function(){l.current=s}),[s]),l.current})(e),a=(0,K.useMemo)((function(){return Xl(i,e)}),[i,e]),o=_t({from:{value:0},to:{value:1},reset:!0,config:r,immediate:!n}).value;return da(o,a)},_U=(0,K.createContext)(void 0),YP={basis:e1,basisClosed:n1,basisOpen:i1,bundle:o1,cardinal:s1,cardinalClosed:u1,cardinalOpen:l1,catmullRom:f1,catmullRomClosed:h1,catmullRomOpen:p1,linear:ec,linearClosed:b1,monotoneX:x1,monotoneY:_1,natural:S1,step:T1,stepAfter:M1,stepBefore:k1},Wf=Object.keys(YP),wU=Wf.filter((function(e){return e.endsWith("Closed")})),SU=(0,Ff.default)(Wf,"bundle","basisClosed","basisOpen","cardinalClosed","cardinalOpen","catmullRomClosed","catmullRomOpen","linearClosed"),TU=(0,Ff.default)(Wf,"bundle","basisClosed","basisOpen","cardinalClosed","cardinalOpen","catmullRomClosed","catmullRomOpen","linearClosed");var UP={ascending:ac,descending:R1,insideOut:E1,none:pr,reverse:L1},kU=Object.keys(UP);var jP={expand:A1,diverging:ds,none:mr,silhouette:P1,wiggle:O1},MU=Object.keys(jP);var HP={nivo:["#d76445","#f47560","#e8c1a0","#97e3d5","#61cdbb","#00b0a7"],BrBG:(0,H.default)(li),PRGn:(0,H.default)(ci),PiYG:(0,H.default)(fi),PuOr:(0,H.default)(di),RdBu:(0,H.default)(hi),RdGy:(0,H.default)(mi),RdYlBu:(0,H.default)(pi),RdYlGn:(0,H.default)(gi),spectral:(0,H.default)(bi),blues:(0,H.default)(Oi),greens:(0,H.default)(qi),greys:(0,H.default)(Ri),oranges:(0,H.default)(Ii),purples:(0,H.default)(Ei),reds:(0,H.default)(Li),BuGn:(0,H.default)(yi),BuPu:(0,H.default)(vi),GnBu:(0,H.default)(xi),OrRd:(0,H.default)(_i),PuBuGn:(0,H.default)(wi),PuBu:(0,H.default)(Si),PuRd:(0,H.default)(Ti),RdPu:(0,H.default)(ki),YlGnBu:(0,H.default)(Mi),YlGn:(0,H.default)(Ci),YlOrBr:(0,H.default)(Ai),YlOrRd:(0,H.default)(Pi)},CU=Object.keys(HP);var AU={nivo:["#e8c1a0","#f47560","#f1e15b","#e8a838","#61cdbb","#97e3d5"],category10:Ks,accent:Zs,dark2:Js,paired:eu,pastel1:tu,pastel2:nu,set1:ru,set2:iu,set3:Va,brown_blueGreen:(0,H.default)(li),purpleRed_green:(0,H.default)(ci),pink_yellowGreen:(0,H.default)(fi),purple_orange:(0,H.default)(di),red_blue:(0,H.default)(hi),red_grey:(0,H.default)(mi),red_yellow_blue:(0,H.default)(pi),red_yellow_green:(0,H.default)(gi),spectral:(0,H.default)(bi),blues:(0,H.default)(Oi),greens:(0,H.default)(qi),greys:(0,H.default)(Ri),oranges:(0,H.default)(Ii),purples:(0,H.default)(Ei),reds:(0,H.default)(Li),blue_green:(0,H.default)(yi),blue_purple:(0,H.default)(vi),green_blue:(0,H.default)(xi),orange_red:(0,H.default)(_i),purple_blue_green:(0,H.default)(wi),purple_blue:(0,H.default)(Si),purple_red:(0,H.default)(Ti),red_purple:(0,H.default)(ki),yellow_green_blue:(0,H.default)(Mi),yellow_green:(0,H.default)(Ci),yellow_orange_brown:(0,H.default)(Ai),yellow_orange_red:(0,H.default)(Pi)};var PU=Tn(Va),GP={top:0,right:0,bottom:0,left:0},Yf=function(e,t,n){return n===void 0&&(n={}),(0,K.useMemo)((function(){var r=en({},GP,n);return{margin:r,innerWidth:e-r.left-r.right,innerHeight:t-r.top-r.bottom,outerWidth:e,outerHeight:t}}),[e,t,n])},Fg=function(){var e=(0,K.useRef)(null),t=(0,K.useState)({left:0,top:0,width:0,height:0}),n=t[0],r=t[1],i=(0,K.useState)((function(){return typeof ResizeObserver>"u"?null:new ResizeObserver((function(a){var o=a[0];return r(o.contentRect)}))}))[0];return(0,K.useEffect)((function(){return e.current&&i!==null&&i.observe(e.current),function(){i!==null&&i.disconnect()}}),[i]),[e,n]},P2=function(e){return typeof e=="function"?e:typeof e=="string"?e.indexOf("time:")===0?Nn(e.slice("5")):pn(e):function(t){return""+t}},Ia=function(e){return(0,K.useMemo)((function(){return P2(e)}),[e])};var Uf=function(e){return(0,Nf.default)(e)?e:function(t){return(0,Ja.default)(t,e)}},du=function(e){return(0,K.useMemo)((function(){return Uf(e)}),[e])};var O2=function(e,t,n,r,i,a){return e<=i&&i<=e+n&&t<=a&&a<=t+r},hu=function(e,t){var n,r="touches"in t?t.touches[0]:t,i=r.clientX,a=r.clientY,o=e.getBoundingClientRect(),s=(n=e.getBBox!==void 0?e.getBBox():{width:e.offsetWidth||0,height:e.offsetHeight||0}).width===o.width?1:n.width/o.width;return[(i-o.left)*s,(a-o.top)*s]},VP=Object.keys(x2),$P=Object.keys(k2),XP=function(e,t,n){if(e==="*")return!0;if((0,Nf.default)(e))return e(t);if((0,p2.default)(e)){var r=n?(0,Ja.default)(t,n):t;return(0,b2.default)((0,g2.default)(r,Object.keys(e)),e)}return!1},q2=function(e,t,n,r){var i=r===void 0?{}:r,a=i.dataKey,o=i.colorKey,s=o===void 0?"color":o,l=i.targetKey,u=l===void 0?"fill":l,f=[],d={};return e.length&&t.length&&(f=[].concat(e),t.forEach((function(c){for(var h,m=function(){var b=h.value,g=b.id,x=b.match;if(XP(x,c,a)){var v=e.find((function(k){return k.id===g}));if(v){if($P.includes(v.type))if(v.background==="inherit"||v.color==="inherit"){var _=(0,Ja.default)(c,s),S=v.background,w=v.color,C=g;v.background==="inherit"&&(C=C+".bg."+_,S=_),v.color==="inherit"&&(C=C+".fg."+_,w=_),(0,Za.default)(c,u,"url(#"+C+")"),d[C]||(f.push(en({},v,{id:C,background:S,color:w})),d[C]=1)}else(0,Za.default)(c,u,"url(#"+g+")");else if(VP.includes(v.type))if(v.colors.map((function(k){return k.color})).includes("inherit")){var R=(0,Ja.default)(c,s),O=g,E=en({},v,{colors:v.colors.map((function(k,D){return k.color!=="inherit"?k:(O=O+"."+D+"."+R,en({},k,{color:k.color==="inherit"?R:k.color}))}))});E.id=O,(0,Za.default)(c,u,"url(#"+O+")"),d[O]||(f.push(E),d[O]=1)}else(0,Za.default)(c,u,"url(#"+g+")")}return 1}},p=RP(n);!(h=p()).done&&!m(););}))),f};function R2(){for(var e=arguments.length,t=new Array(e),n=0;n<e;n++)t[n]=arguments[n];return function(r){for(var i=0,a=t;i<a.length;i++){var o=a[i];typeof o=="function"?o(r):o!=null&&(o.current=r)}}}var Tr=W(Ye(),1);var zn=function(e,t){e.font=(t.fontWeight?t.fontWeight+" ":"")+t.fontSize+"px "+t.fontFamily},Wn=function(e,t,n,r,i){r===void 0&&(r=0),i===void 0&&(i=0),t.outlineWidth>0&&(e.strokeStyle=t.outlineColor,e.lineWidth=2*t.outlineWidth,e.lineJoin="round",e.strokeText(n,r,i)),e.fillStyle=t.fill,e.fillText(n,r,i)};function eo(){return eo=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},eo.apply(null,arguments)}function E2(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}var QP=["style","children"],KP=["outlineWidth","outlineColor","outlineOpacity"],kr=function(e){var t=e.style,n=e.children,r=E2(e,QP),i=t.outlineWidth,a=t.outlineColor,o=t.outlineOpacity,s=E2(t,KP);return(0,Tr.jsxs)(Tr.Fragment,{children:[i>0&&(0,Tr.jsx)(ye.text,eo({},r,{style:eo({},s,{strokeWidth:2*i,stroke:a,strokeOpacity:o,strokeLinejoin:"round"}),children:n})),(0,Tr.jsx)(ye.text,eo({},r,{style:s,children:n}))]})};var Dq=W(z2(),1),Fq=W($f(),1),Nq=W(Sx(),1),Bq=W(ou(),1),zq=W(Px(),1);var Ni=[function(e){return e.setMilliseconds(0)},function(e){return e.setSeconds(0)},function(e){return e.setMinutes(0)},function(e){return e.setHours(0)},function(e){return e.setDate(1)},function(e){return e.setMonth(0)}],Wq={millisecond:[],second:Ni.slice(0,1),minute:Ni.slice(0,2),hour:Ni.slice(0,3),day:Ni.slice(0,4),month:Ni.slice(0,5),year:Ni.slice(0,6)},Yq=function(e){return function(t){return Wq[e].forEach((function(n){n(t)})),t}},Uq=function(e){var t=e.format,n=t===void 0?"native":t,r=e.precision,i=r===void 0?"millisecond":r,a=e.useUTC,o=a===void 0||a,s=Yq(i);return function(l){if(l===void 0)return l;if(n==="native"||l instanceof Date)return s(l);var u=o?Hs(n):Us(n);return s(u(l))}},Mr={type:"linear",min:0,max:"auto",stacked:!1,reverse:!1,clamp:!1,nice:!0,round:!1},jq=function(e,t,n,r){var i,a,o,s,l=e.min,u=l===void 0?Mr.min:l,f=e.max,d=f===void 0?Mr.max:f,c=e.stacked,h=c===void 0?Mr.stacked:c,m=e.reverse,p=m===void 0?Mr.reverse:m,b=e.clamp,g=b===void 0?Mr.clamp:b,x=e.nice,v=x===void 0?Mr.nice:x,_=e.round,S=_===void 0?Mr.round:_;u==="auto"?i=h===!0?(a=t.minStacked)!=null?a:0:t.min:i=u,d==="auto"?o=h===!0?(s=t.maxStacked)!=null?s:0:t.max:o=d;var w=$s().range(r==="x"?[0,n]:[n,0]).interpolate(S?es:St).domain(p?[o,i]:[i,o]).clamp(g);return v===!0?w.nice():typeof v=="number"&&w.nice(v),Hq(w,h)},Hq=function(e,t){t===void 0&&(t=!1);var n=e;return n.type="linear",n.stacked=t,n},Gq=function(e,t,n){var r=Fy().range([0,n]).domain(t.all);return r.type="point",r};var Vq={type:"band",round:!1},$q=function(e,t,n,r){var i=e.round,a=i===void 0?Vq.round:i,o=Gs().range(r==="x"?[0,n]:[n,0]).domain(t.all).round(a);return Xq(o)},Xq=function(e){var t=e;return t.type="band",t},Bi={type:"time",format:"native",precision:"millisecond",min:"auto",max:"auto",useUTC:!0,nice:!1},Qq=function(e,t,n){var r,i,a=e.format,o=a===void 0?Bi.format:a,s=e.precision,l=s===void 0?Bi.precision:s,u=e.min,f=u===void 0?Bi.min:u,d=e.max,c=d===void 0?Bi.max:d,h=e.useUTC,m=h===void 0?Bi.useUTC:h,p=e.nice,b=p===void 0?Bi.nice:p,g=Uq({format:o,precision:l,useUTC:m});r=f==="auto"?g(t.min):o!=="native"?g(f):f,i=c==="auto"?g(t.max):o!=="native"?g(c):c;var x=m?Yy():Wy();x.range([0,n]),r&&i&&x.domain([r,i]),b===!0?x.nice():typeof b!="object"&&typeof b!="number"||x.nice(b);var v=x;return v.type="time",v.useUTC=m,v},zi={type:"log",base:10,min:"auto",max:"auto",round:!1,reverse:!1,nice:!0},Kq=function(e,t,n,r){var i,a=e.base,o=a===void 0?zi.base:a,s=e.min,l=s===void 0?zi.min:s,u=e.max,f=u===void 0?zi.max:u,d=e.round,c=d===void 0?zi.round:d,h=e.reverse,m=h===void 0?zi.reverse:h,p=e.nice,b=p===void 0?zi.nice:p;if(t.all.some((function(C){return C===0})))throw new Error("a log scale domain must not include or cross zero");var g,x,v=!1;if(t.all.filter((function(C){return C!=null})).forEach((function(C){v||(i===void 0?i=Math.sign(C):Math.sign(C)!==i&&(v=!0))})),v)throw new Error("a log scale domain must be strictly-positive or strictly-negative");g=l==="auto"?t.min:l,x=f==="auto"?t.max:f;var _=Ic().base(o),S=r==="x"?[0,n]:[n,0];c===!0?_.rangeRound(S):_.range(S),m===!0?_.domain([x,g]):_.domain([g,x]),b===!0?_.nice():typeof b=="number"&&_.nice(b);var w=_;return w.type="log",w},Wi={type:"symlog",constant:1,min:"auto",max:"auto",round:!1,reverse:!1,nice:!0},Zq=function(e,t,n,r){var i,a,o=e.constant,s=o===void 0?Wi.constant:o,l=e.min,u=l===void 0?Wi.min:l,f=e.max,d=f===void 0?Wi.max:f,c=e.round,h=c===void 0?Wi.round:c,m=e.reverse,p=m===void 0?Wi.reverse:m,b=e.nice,g=b===void 0?Wi.nice:b;i=u==="auto"?t.min:u,a=d==="auto"?t.max:d;var x=Dc().constant(s),v=r==="x"?[0,n]:[n,0];h===!0?x.rangeRound(v):x.range(v),p===!0?x.domain([a,i]):x.domain([i,a]),g===!0?x.nice():typeof g=="number"&&x.nice(g);var _=x;return _.type="symlog",_};function pu(e,t,n,r){switch(e.type){case"linear":return jq(e,t,n,r);case"point":return Gq(0,t,n);case"band":return $q(e,t,n,r);case"time":return Qq(e,t,n);case"log":return Kq(e,t,n,r);case"symlog":return Zq(e,t,n,r);default:throw new Error("invalid scale spec")}}var Kf=function(e){var t=e.bandwidth();if(t===0)return e;var n=t/2;return e.round()&&(n=Math.round(n)),function(r){var i;return((i=e(r))!=null?i:0)+n}},Ox={millisecond:[ii,ii],second:[oi,oi],minute:[_c,kc],hour:[wc,Mc],day:[ae((function(e){return e.setHours(0,0,0,0)}),(function(e,t){return e.setDate(e.getDate()+t)}),(function(e,t){return(t.getTime()-e.getTime())/864e5}),(function(e){return Math.floor(e.getTime()/864e5)})),ae((function(e){return e.setUTCHours(0,0,0,0)}),(function(e,t){return e.setUTCDate(e.getUTCDate()+t)}),(function(e,t){return(t.getTime()-e.getTime())/864e5}),(function(e){return Math.floor(e.getTime()/864e5)}))],week:[xn,wn],sunday:[xn,wn],monday:[Dn,Fn],tuesday:[Ls,Bs],wednesday:[Is,zs],thursday:[Zt,Jt],friday:[Ds,Ws],saturday:[Fs,Ys],month:[Sc,Cc],year:[_n,Sn]},Jq=Object.keys(Ox),eR=new RegExp("^every\\s*(\\d+)?\\s*("+Jq.join("|")+")s?$","i"),Zf=function(e,t){if(Array.isArray(t))return t;if(typeof t=="string"&&"useUTC"in e){var n=t.match(eR);if(n){var r=n[1],i=n[2],a=Ox[i][e.useUTC?1:0];if(i==="day"){var o,s,l=e.domain(),u=l[0],f=l[1],d=new Date(f);return d.setDate(d.getDate()+1),(o=(s=a.every(Number(r??1)))==null?void 0:s.range(u,d))!=null?o:[]}if(r===void 0)return e.ticks(a);var c=a.every(Number(r));if(c)return e.ticks(c)}throw new Error("Invalid tickValues: "+t)}if("ticks"in e){if(t===void 0)return e.ticks();if(typeof(h=t)=="number"&&isFinite(h)&&Math.floor(h)===h)return e.ticks(t)}var h;return e.domain()};var ze=W(Ye(),1);function Ut(){return Ut=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},Ut.apply(null,arguments)}var Ex=function(e){var t,n=e.axis,r=e.scale,i=e.ticksPosition,a=e.tickValues,o=e.tickSize,s=e.tickPadding,l=e.tickRotation,u=e.truncateTickAt,f=e.engine,d=f===void 0?"svg":f,c=Zf(r,a),h=T2[d],m="bandwidth"in r?Kf(r):r,p={lineX:0,lineY:0},b={textX:0,textY:0},g=typeof document=="object"&&document.dir==="rtl",x=h.align.center,v=h.baseline.center;return n==="x"?(t=function(_){var S;return{x:(S=m(_))!=null?S:0,y:0}},p.lineY=o*(i==="after"?1:-1),b.textY=(o+s)*(i==="after"?1:-1),v=i==="after"?h.baseline.top:h.baseline.bottom,l===0?x=h.align.center:i==="after"&&l<0||i==="before"&&l>0?(x=h.align[g?"left":"right"],v=h.baseline.center):(i==="after"&&l>0||i==="before"&&l<0)&&(x=h.align[g?"right":"left"],v=h.baseline.center)):(t=function(_){var S;return{x:0,y:(S=m(_))!=null?S:0}},p.lineX=o*(i==="after"?1:-1),b.textX=(o+s)*(i==="after"?1:-1),x=i==="after"?h.align.left:h.align.right),{ticks:c.map((function(_){var S=typeof _=="string"?(function(w){var C=String(w).length;return u&&u>0&&C>u?""+String(w).slice(0,u).concat("..."):""+w})(_):_;return Ut({key:_ instanceof Date?""+_.valueOf():""+_,value:S},t(_),p,b)})),textAlign:x,textBaseline:v}},Lx=function(e,t){if(e===void 0||typeof e=="function")return e;if(t.type==="time"){var n=Nn(e);return function(r){return n(r instanceof Date?r:new Date(r))}}return pn(e)},Jf=function(e){var t,n=e.width,r=e.height,i=e.scale,a=e.axis,o=e.values,s=(t=o,(Array.isArray(t)?o:void 0)||Zf(i,o)),l="bandwidth"in i?Kf(i):i,u=a==="x"?s.map((function(f){var d,c;return{key:f instanceof Date?""+f.valueOf():""+f,x1:(d=l(f))!=null?d:0,x2:(c=l(f))!=null?c:0,y1:0,y2:r}})):s.map((function(f){var d,c;return{key:f instanceof Date?""+f.valueOf():""+f,x1:0,x2:n,y1:(d=l(f))!=null?d:0,y2:(c=l(f))!=null?c:0}}));return u},tR=(0,tt.memo)((function(e){var t,n=e.value,r=e.format,i=e.lineX,a=e.lineY,o=e.onClick,s=e.textBaseline,l=e.textAnchor,u=e.theme,f=e.animatedProps,d=(t=r?.(n))!=null?t:n,c=(0,tt.useMemo)((function(){var h={opacity:f.opacity};return o?{style:Ut({},h,{cursor:"pointer"}),onClick:function(m){return o(m,d)}}:{style:h}}),[f.opacity,o,d]);return(0,ze.jsxs)(ye.g,Ut({transform:f.transform},c,{children:[(0,ze.jsx)("line",{x1:0,x2:i,y1:0,y2:a,style:u.line}),(0,ze.jsx)(kr,{dominantBaseline:s,textAnchor:l,transform:f.textTransform,style:u.text,children:""+d})]}))})),tn={tickSize:5,tickPadding:5,tickRotation:0,legendPosition:"middle",legendOffset:0},nR=function(e){var t=e.axis,n=e.scale,r=e.x,i=r===void 0?0:r,a=e.y,o=a===void 0?0:a,s=e.length,l=e.ticksPosition,u=e.tickValues,f=e.tickSize,d=f===void 0?tn.tickSize:f,c=e.tickPadding,h=c===void 0?tn.tickPadding:c,m=e.tickRotation,p=m===void 0?tn.tickRotation:m,b=e.format,g=e.renderTick,x=g===void 0?tR:g,v=e.truncateTickAt,_=e.legend,S=e.legendPosition,w=S===void 0?tn.legendPosition:S,C=e.legendOffset,R=C===void 0?tn.legendOffset:C,O=e.style,E=e.onClick,k=e.ariaHidden,D=Me(),I=Ag(D.axis,O),z=(0,tt.useMemo)((function(){return Lx(b,n)}),[b,n]),T=Ex({axis:t,scale:n,ticksPosition:l,tickValues:u,tickSize:d,tickPadding:h,tickRotation:p,truncateTickAt:v}),M=T.ticks,q=T.textAlign,N=T.textBaseline,F=null;if(_!==void 0){var U,$=0,oe=0,Z=0;t==="y"?(Z=-90,$=R,w==="start"?(U="start",oe=s):w==="middle"?(U="middle",oe=s/2):w==="end"&&(U="end")):(oe=R,w==="start"?U="start":w==="middle"?(U="middle",$=s/2):w==="end"&&(U="end",$=s)),F=(0,ze.jsx)(ze.Fragment,{children:(0,ze.jsx)(kr,{transform:"translate("+$+", "+oe+") rotate("+Z+")",textAnchor:U,style:Ut({},I.legend.text,{dominantBaseline:"central"}),children:_})})}var X=ft(),de=X.animate,ne=X.config,se=_t({transform:"translate("+i+","+o+")",lineX2:t==="x"?s:0,lineY2:t==="x"?0:s,config:ne,immediate:!de}),me=(0,tt.useCallback)((function(B){return{opacity:1,transform:"translate("+B.x+","+B.y+")",textTransform:"translate("+B.textX+","+B.textY+") rotate("+p+")"}}),[p]),L=(0,tt.useCallback)((function(B){return{opacity:0,transform:"translate("+B.x+","+B.y+")",textTransform:"translate("+B.textX+","+B.textY+") rotate("+p+")"}}),[p]),Y=Br(M,{keys:function(B){return B.key},initial:me,from:L,enter:me,update:me,leave:{opacity:0},config:ne,immediate:!de});return(0,ze.jsxs)(ye.g,{transform:se.transform,"aria-hidden":k,children:[Y((function(B,A,be,re){return Rx.createElement(x,Ut({tickIndex:re,format:z,rotate:p,textBaseline:N,textAnchor:q,truncateTickAt:v,animatedProps:B,theme:I.ticks},A,E?{onClick:E}:{}))})),(0,ze.jsx)(ye.line,{style:I.domain.line,x1:0,x2:se.lineX2,y1:0,y2:se.lineY2}),F]})},rR=(0,tt.memo)(nR),Ix=["top","right","bottom","left"],Dx=(0,tt.memo)((function(e){var t=e.xScale,n=e.yScale,r=e.width,i=e.height,a={top:e.top,right:e.right,bottom:e.bottom,left:e.left};return(0,ze.jsx)(ze.Fragment,{children:Ix.map((function(o){var s=a[o];if(!s)return null;var l=o==="top"||o==="bottom";return(0,ze.jsx)(rR,Ut({},s,{axis:l?"x":"y",x:o==="right"?r:0,y:o==="bottom"?i:0,scale:l?t:n,length:l?r:i,ticksPosition:o==="top"||o==="left"?"before":"after",truncateTickAt:s.truncateTickAt}),o)}))})})),iR=(0,tt.memo)((function(e){var t=e.animatedProps,n=Me();return(0,ze.jsx)(ye.line,Ut({},t,n.grid.line))})),qx=(0,tt.memo)((function(e){var t=e.lines,n=ft(),r=n.animate,i=n.config,a=Br(t,{keys:function(o){return o.key},initial:function(o){return{opacity:1,x1:o.x1,x2:o.x2,y1:o.y1,y2:o.y2}},from:function(o){return{opacity:0,x1:o.x1,x2:o.x2,y1:o.y1,y2:o.y2}},enter:function(o){return{opacity:1,x1:o.x1,x2:o.x2,y1:o.y1,y2:o.y2}},update:function(o){return{opacity:1,x1:o.x1,x2:o.x2,y1:o.y1,y2:o.y2}},leave:{opacity:0},config:i,immediate:!r});return(0,ze.jsx)("g",{children:a((function(o,s){return(0,tt.createElement)(iR,Ut({},s,{key:s.key,animatedProps:o}))}))})})),Fx=(0,tt.memo)((function(e){var t=e.width,n=e.height,r=e.xScale,i=e.yScale,a=e.xValues,o=e.yValues,s=(0,tt.useMemo)((function(){return!!r&&Jf({width:t,height:n,scale:r,axis:"x",values:a})}),[r,a,t,n]),l=(0,tt.useMemo)((function(){return!!i&&Jf({width:t,height:n,scale:i,axis:"y",values:o})}),[n,t,i,o]);return(0,ze.jsxs)(ze.Fragment,{children:[s&&(0,ze.jsx)(qx,{lines:s}),l&&(0,ze.jsx)(qx,{lines:l})]})})),aR=function(e,t){var n,r,i=t.axis,a=t.scale,o=t.x,s=o===void 0?0:o,l=t.y,u=l===void 0?0:l,f=t.length,d=t.ticksPosition,c=t.tickValues,h=t.tickSize,m=h===void 0?tn.tickSize:h,p=t.tickPadding,b=p===void 0?tn.tickPadding:p,g=t.tickRotation,x=g===void 0?tn.tickRotation:g,v=t.format,_=t.legend,S=t.legendPosition,w=S===void 0?tn.legendPosition:S,C=t.legendOffset,R=C===void 0?tn.legendOffset:C,O=t.theme,E=t.style,k=Ex({axis:i,scale:a,ticksPosition:d,tickValues:c,tickSize:m,tickPadding:b,tickRotation:x,engine:"canvas"}),D=k.ticks,I=k.textAlign,z=k.textBaseline;e.save(),e.translate(s,u);var T=Cl(O.axis,E);e.textAlign=I,e.textBaseline=z,zn(e,T.ticks.text);var M=(n=T.domain.line.strokeWidth)!=null?n:0;typeof M!="string"&&M>0&&(e.lineWidth=M,e.lineCap="square",T.domain.line.stroke&&(e.strokeStyle=T.domain.line.stroke),e.beginPath(),e.moveTo(0,0),e.lineTo(i==="x"?f:0,i==="x"?0:f),e.stroke());var q=typeof v=="function"?v:function(X){return""+X},N=(r=T.ticks.line.strokeWidth)!=null?r:0,F=typeof N!="string"&&N>0;if(D.forEach((function(X){F&&(e.lineWidth=N,e.lineCap="square",T.ticks.line.stroke&&(e.strokeStyle=T.ticks.line.stroke),e.beginPath(),e.moveTo(X.x,X.y),e.lineTo(X.x+X.lineX,X.y+X.lineY),e.stroke());var de=q(X.value);e.save(),e.translate(X.x+X.textX,X.y+X.textY),e.rotate(Bn(x)),Wn(e,T.ticks.text,""+de),e.fillText(""+de,0,0),e.restore()})),_!==void 0){var U=0,$=0,oe=0,Z="center";i==="y"?(oe=-90,U=R,w==="start"?(Z="start",$=f):w==="middle"?(Z="center",$=f/2):w==="end"&&(Z="end")):($=R,w==="start"?Z="start":w==="middle"?(Z="center",U=f/2):w==="end"&&(Z="end",U=f)),e.translate(U,$),e.rotate(Bn(oe)),zn(e,T.legend.text),T.legend.text.fill&&(e.fillStyle=T.legend.text.fill),e.textAlign=Z,e.textBaseline="middle",Wn(e,T.legend.text,_)}e.restore()},Nx=function(e,t){var n=t.xScale,r=t.yScale,i=t.width,a=t.height,o=t.top,s=t.right,l=t.bottom,u=t.left,f=t.theme,d={top:o,right:s,bottom:l,left:u};Ix.forEach((function(c){var h=d[c];if(!h)return null;var m=c==="top"||c==="bottom",p=c==="top"||c==="left"?"before":"after",b=m?n:r,g=Lx(h.format,b);aR(e,Ut({},h,{axis:m?"x":"y",x:c==="right"?i:0,y:c==="bottom"?a:0,scale:b,format:g,length:m?i:a,ticksPosition:p,theme:f}))}))},ed=function(e,t){var n=t.width,r=t.height,i=t.scale,a=t.axis,o=t.values;Jf({width:n,height:r,scale:i,axis:a,values:o}).forEach((function(s){e.beginPath(),e.moveTo(s.x1,s.y1),e.lineTo(s.x2,s.y2),e.stroke()}))};var kn=W(Be(),1),G_=W(Yx(),1),rd=W(jx(),1),od=W(U_(),1);var ge=W(Ye(),1);function nn(){return nn=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},nn.apply(null,arguments)}var id={dotSize:4,noteWidth:120,noteTextOffset:8,animate:!0},KL=function(e){var t=typeof e;return(0,kn.isValidElement)(e)||t==="string"||t==="function"||t==="object"},ZL=function(e){var t=typeof e;return t==="string"||t==="function"},to=function(e){return e.type==="circle"},ad=function(e){return e.type==="dot"},no=function(e){return e.type==="rect"},JL=function(e){var t=e.data,n=e.annotations,r=e.getPosition,i=e.getDimensions;return n.reduce((function(a,o){var s=o.offset||0;return[].concat(a,(0,G_.default)(t,o.match).map((function(l){var u=r(l),f=i(l);return(to(o)||no(o))&&(f.size=f.size+2*s,f.width=f.width+2*s,f.height=f.height+2*s),nn({},(0,od.default)(o,["match","offset"]),u,f,{size:o.size||f.size,datum:l})})))}),[])},eI=function(e,t,n,r){var i=Math.atan2(r-t,n-e);return S2(_2(i))},V_=function(e){var t,n,r=e.x,i=e.y,a=e.noteX,o=e.noteY,s=e.noteWidth,l=s===void 0?id.noteWidth:s,u=e.noteTextOffset,f=u===void 0?id.noteTextOffset:u;if((0,rd.default)(a))t=r+a;else{if(a.abs===void 0)throw new Error("noteX should be either a number or an object containing an 'abs' property");t=a.abs}if((0,rd.default)(o))n=i+o;else{if(o.abs===void 0)throw new Error("noteY should be either a number or an object containing an 'abs' property");n=o.abs}var d=r,c=i,h=eI(r,i,t,n);if(to(e)){var m=w2(Bn(h),e.size/2);d+=m.x,c+=m.y}if(no(e)){var p=Math.round((h+90)/45)%8;p===0&&(c-=e.height/2),p===1&&(d+=e.width/2,c-=e.height/2),p===2&&(d+=e.width/2),p===3&&(d+=e.width/2,c+=e.height/2),p===4&&(c+=e.height/2),p===5&&(d-=e.width/2,c+=e.height/2),p===6&&(d-=e.width/2),p===7&&(d-=e.width/2,c-=e.height/2)}var b=t,g=t;return(h+90)%360>180?(b-=l,g-=l):g+=l,{points:[[d,c],[t,n],[g,n]],text:[b,n-f],angle:h+90}},sd=function(e){var t=e.data,n=e.annotations,r=e.getPosition,i=e.getDimensions;return(0,kn.useMemo)((function(){return JL({data:t,annotations:n,getPosition:r,getDimensions:i})}),[t,n,r,i])},$_=function(e){var t=e.annotations;return(0,kn.useMemo)((function(){return t.map((function(n){return nn({},n,{computed:V_(nn({},n))})}))}),[t])},tI=function(e){return(0,kn.useMemo)((function(){return V_(e)}),[e])},nI=function(e){var t=e.datum,n=e.x,r=e.y,i=e.note,a=Me(),o=ft(),s=o.animate,l=o.config,u=_t({x:n,y:r,config:l,immediate:!s});return typeof i=="function"?(0,kn.createElement)(i,{x:n,y:r,datum:t}):(0,ge.jsxs)(ge.Fragment,{children:[a.annotations.text.outlineWidth>0&&(0,ge.jsx)(ye.text,{x:u.x,y:u.y,style:nn({},a.annotations.text,{strokeLinejoin:"round",strokeWidth:2*a.annotations.text.outlineWidth,stroke:a.annotations.text.outlineColor}),children:i}),(0,ge.jsx)(ye.text,{x:u.x,y:u.y,style:(0,od.default)(a.annotations.text,["outlineWidth","outlineColor"]),children:i})]})},j_=function(e){var t=e.points,n=e.isOutline,r=n!==void 0&&n,i=Me(),a=(0,kn.useMemo)((function(){var l=t[0];return t.slice(1).reduce((function(u,f){return u+" L"+f[0]+","+f[1]}),"M"+l[0]+","+l[1])}),[t]),o=A2(a);if(r&&i.annotations.link.outlineWidth<=0)return null;var s=nn({},i.annotations.link);return r&&(s.strokeLinecap="square",s.strokeWidth=i.annotations.link.strokeWidth+2*i.annotations.link.outlineWidth,s.stroke=i.annotations.link.outlineColor,s.opacity=i.annotations.link.outlineOpacity),(0,ge.jsx)(ye.path,{fill:"none",d:o,style:s})},rI=function(e){var t=e.x,n=e.y,r=e.size,i=Me(),a=ft(),o=a.animate,s=a.config,l=_t({x:t,y:n,radius:r/2,config:s,immediate:!o});return(0,ge.jsxs)(ge.Fragment,{children:[i.annotations.outline.outlineWidth>0&&(0,ge.jsx)(ye.circle,{cx:l.x,cy:l.y,r:l.radius,style:nn({},i.annotations.outline,{fill:"none",strokeWidth:i.annotations.outline.strokeWidth+2*i.annotations.outline.outlineWidth,stroke:i.annotations.outline.outlineColor,opacity:i.annotations.outline.outlineOpacity})}),(0,ge.jsx)(ye.circle,{cx:l.x,cy:l.y,r:l.radius,style:i.annotations.outline})]})},iI=function(e){var t=e.x,n=e.y,r=e.size,i=r===void 0?id.dotSize:r,a=Me(),o=ft(),s=o.animate,l=o.config,u=_t({x:t,y:n,radius:i/2,config:l,immediate:!s});return(0,ge.jsxs)(ge.Fragment,{children:[a.annotations.outline.outlineWidth>0&&(0,ge.jsx)(ye.circle,{cx:u.x,cy:u.y,r:u.radius,style:nn({},a.annotations.outline,{fill:"none",strokeWidth:2*a.annotations.outline.outlineWidth,stroke:a.annotations.outline.outlineColor,opacity:a.annotations.outline.outlineOpacity})}),(0,ge.jsx)(ye.circle,{cx:u.x,cy:u.y,r:u.radius,style:a.annotations.symbol})]})},aI=function(e){var t=e.x,n=e.y,r=e.width,i=e.height,a=e.borderRadius,o=a===void 0?6:a,s=Me(),l=ft(),u=l.animate,f=l.config,d=_t({x:t-r/2,y:n-i/2,width:r,height:i,config:f,immediate:!u});return(0,ge.jsxs)(ge.Fragment,{children:[s.annotations.outline.outlineWidth>0&&(0,ge.jsx)(ye.rect,{x:d.x,y:d.y,rx:o,ry:o,width:d.width,height:d.height,style:nn({},s.annotations.outline,{fill:"none",strokeWidth:s.annotations.outline.strokeWidth+2*s.annotations.outline.outlineWidth,stroke:s.annotations.outline.outlineColor,opacity:s.annotations.outline.outlineOpacity})}),(0,ge.jsx)(ye.rect,{x:d.x,y:d.y,rx:o,ry:o,width:d.width,height:d.height,style:s.annotations.outline})]})},X_=function(e){var t=e.datum,n=e.x,r=e.y,i=e.note,a=tI(e);if(!KL(i))throw new Error("note should be a valid react element");return(0,ge.jsxs)(ge.Fragment,{children:[(0,ge.jsx)(j_,{points:a.points,isOutline:!0}),to(e)&&(0,ge.jsx)(rI,{x:n,y:r,size:e.size}),ad(e)&&(0,ge.jsx)(iI,{x:n,y:r,size:e.size}),no(e)&&(0,ge.jsx)(aI,{x:n,y:r,width:e.width,height:e.height,borderRadius:e.borderRadius}),(0,ge.jsx)(j_,{points:a.points}),(0,ge.jsx)(nI,{datum:t,x:a.text[0],y:a.text[1],note:i})]})},H_=function(e,t){t.forEach((function(n,r){var i=n[0],a=n[1];r===0?e.moveTo(i,a):e.lineTo(i,a)}))},Q_=function(e,t){var n=t.annotations,r=t.theme;n.length!==0&&(e.save(),n.forEach((function(i){if(!ZL(i.note))throw new Error("note is invalid for canvas implementation");r.annotations.link.outlineWidth>0&&(e.lineCap="square",e.strokeStyle=r.annotations.link.outlineColor,e.lineWidth=r.annotations.link.strokeWidth+2*r.annotations.link.outlineWidth,e.beginPath(),H_(e,i.computed.points),e.stroke(),e.lineCap="butt"),to(i)&&r.annotations.outline.outlineWidth>0&&(e.strokeStyle=r.annotations.outline.outlineColor,e.lineWidth=r.annotations.outline.strokeWidth+2*r.annotations.outline.outlineWidth,e.beginPath(),e.arc(i.x,i.y,i.size/2,0,2*Math.PI),e.stroke()),ad(i)&&r.annotations.symbol.outlineWidth>0&&(e.strokeStyle=r.annotations.symbol.outlineColor,e.lineWidth=2*r.annotations.symbol.outlineWidth,e.beginPath(),e.arc(i.x,i.y,i.size/2,0,2*Math.PI),e.stroke()),no(i)&&r.annotations.outline.outlineWidth>0&&(e.strokeStyle=r.annotations.outline.outlineColor,e.lineWidth=r.annotations.outline.strokeWidth+2*r.annotations.outline.outlineWidth,e.beginPath(),e.rect(i.x-i.width/2,i.y-i.height/2,i.width,i.height),e.stroke()),e.strokeStyle=r.annotations.link.stroke,e.lineWidth=r.annotations.link.strokeWidth,e.beginPath(),H_(e,i.computed.points),e.stroke(),to(i)&&(e.strokeStyle=r.annotations.outline.stroke,e.lineWidth=r.annotations.outline.strokeWidth,e.beginPath(),e.arc(i.x,i.y,i.size/2,0,2*Math.PI),e.stroke()),ad(i)&&(e.fillStyle=r.annotations.symbol.fill,e.beginPath(),e.arc(i.x,i.y,i.size/2,0,2*Math.PI),e.fill()),no(i)&&(e.strokeStyle=r.annotations.outline.stroke,e.lineWidth=r.annotations.outline.strokeWidth,e.beginPath(),e.rect(i.x-i.width/2,i.y-i.height/2,i.width,i.height),e.stroke()),typeof i.note=="function"?i.note(e,{datum:i.datum,x:i.computed.text[0],y:i.computed.text[1],theme:r}):(e.font=r.annotations.text.fontSize+"px "+r.annotations.text.fontFamily,e.textAlign="left",e.textBaseline="alphabetic",e.fillStyle=r.annotations.text.fill,e.strokeStyle=r.annotations.text.outlineColor,e.lineWidth=2*r.annotations.text.outlineWidth,r.annotations.text.outlineWidth>0&&(e.lineJoin="round",e.strokeText(i.note,i.computed.text[0],i.computed.text[1]),e.lineJoin="miter"),e.fillText(i.note,i.computed.text[0],i.computed.text[1]))})),e.restore())};var ce=W(Ye(),1);var gt=W(Ye(),1);var ud=W(Be(),1),ro=W(La(),1),ld=W(Ma(),1);function K_(e,t){(t==null||t>e.length)&&(t=e.length);for(var n=0,r=Array(t);n<t;n++)r[n]=e[n];return r}function oI(e,t){var n=typeof Symbol<"u"&&e[Symbol.iterator]||e["@@iterator"];if(n)return(n=n.call(e)).next.bind(n);if(Array.isArray(e)||(n=(function(i,a){if(i){if(typeof i=="string")return K_(i,a);var o={}.toString.call(i).slice(8,-1);return o==="Object"&&i.constructor&&(o=i.constructor.name),o==="Map"||o==="Set"?Array.from(i):o==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o)?K_(i,a):void 0}})(e))||t&&e&&typeof e.length=="number"){n&&(e=n);var r=0;return function(){return r>=e.length?{done:!0}:{done:!1,value:e[r++]}}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function yu(){return yu=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},yu.apply(null,arguments)}var Z_={nivo:["#e8c1a0","#f47560","#f1e15b","#e8a838","#61cdbb","#97e3d5"],category10:Ks,accent:Zs,dark2:Js,paired:eu,pastel1:tu,pastel2:nu,set1:ru,set2:iu,set3:Va,tableau10:Uy},sI=Object.keys(Z_),J_={brown_blueGreen:li,purpleRed_green:ci,pink_yellowGreen:fi,purple_orange:di,red_blue:hi,red_grey:mi,red_yellow_blue:pi,red_yellow_green:gi,spectral:bi},uI=Object.keys(J_),lI={brown_blueGreen:Nc,purpleRed_green:Bc,pink_yellowGreen:zc,purple_orange:Wc,red_blue:Yc,red_grey:Uc,red_yellow_blue:jc,red_yellow_green:Hc,spectral:Gc},e8={blues:Oi,greens:qi,greys:Ri,oranges:Ii,purples:Ei,reds:Li,blue_green:yi,blue_purple:vi,green_blue:xi,orange_red:_i,purple_blue_green:wi,purple_blue:Si,purple_red:Ti,red_purple:ki,yellow_green_blue:Mi,yellow_green:Ci,yellow_orange_brown:Ai,yellow_orange_red:Pi},cI=Object.keys(e8),fI={blues:of,greens:sf,greys:uf,oranges:ff,purples:lf,reds:cf,turbo:Hy,viridis:bf,inferno:vf,magma:yf,plasma:xf,cividis:jy,warm:hf,cool:mf,cubehelixDefault:df,blue_green:Vc,blue_purple:$c,green_blue:Xc,orange_red:Qc,purple_blue_green:Kc,purple_blue:Zc,purple_red:Jc,red_purple:ef,yellow_green_blue:tf,yellow_green:nf,yellow_orange_brown:rf,yellow_orange_red:af},bu=yu({},Z_,J_,e8),Kj=Object.keys(bu),dI=function(e){return sI.includes(e)},hI=function(e){return uI.includes(e)},mI=function(e){return cI.includes(e)},pI={rainbow:pf,sinebow:gf},gI=yu({},lI,fI,pI),Zj=Object.keys(gI),bI=function(e){return e.theme!==void 0},yI=function(e){return e.from!==void 0},vI=function(e,t){if(typeof e=="function")return e;if((0,ld.default)(e)){if(bI(e)){if(t===void 0)throw new Error("Unable to use color from theme as no theme was provided");var n=(0,ro.default)(t,e.theme);if(n===void 0)throw new Error("Color from theme is undefined at path: '"+e.theme+"'");return function(){return n}}if(yI(e)){var r=function(l){return(0,ro.default)(l,e.from)};if(Array.isArray(e.modifiers)){for(var i,a=[],o=function(){var l=i.value,u=l[0],f=l[1];if(u==="brighter")a.push((function(d){return d.brighter(f)}));else if(u==="darker")a.push((function(d){return d.darker(f)}));else{if(u!=="opacity")throw new Error("Invalid color modifier: '"+u+"', must be one of: 'brighter', 'darker', 'opacity'");a.push((function(d){return d.opacity=f,d}))}},s=oI(e.modifiers);!(i=s()).done;)o();return a.length===0?r:function(l){return a.reduce((function(u,f){return f(u)}),hn(r(l))).toString()}}return r}throw new Error("Invalid color spec, you should either specify 'theme' or 'from' when using a config object")}return function(){return e}},cd=function(e,t){return(0,ud.useMemo)((function(){return vI(e,t)}),[e,t])};var xI=function(e,t){if(typeof e=="function")return e;var n=typeof t=="function"?t:function(d){return(0,ro.default)(d,t)};if(Array.isArray(e)){var r=Tn(e),i=function(d){return r(n(d))};return i.scale=r,i}if((0,ld.default)(e)){if((function(d){return d.datum!==void 0})(e))return function(d){return(0,ro.default)(d,e.datum)};if((function(d){return d.scheme!==void 0})(e)){if(dI(e.scheme)){var a=Tn(bu[e.scheme]),o=function(d){return a(n(d))};return o.scale=a,o}if(hI(e.scheme)){if(e.size!==void 0&&(e.size<3||e.size>11))throw new Error("Invalid size '"+e.size+"' for diverging color scheme '"+e.scheme+"', must be between 3~11");var s=Tn(bu[e.scheme][e.size||11]),l=function(d){return s(n(d))};return l.scale=s,l}if(mI(e.scheme)){if(e.size!==void 0&&(e.size<3||e.size>9))throw new Error("Invalid size '"+e.size+"' for sequential color scheme '"+e.scheme+"', must be between 3~9");var u=Tn(bu[e.scheme][e.size||9]),f=function(d){return u(n(d))};return f.scale=u,f}}throw new Error("Invalid colors, when using an object, you should either pass a 'datum' or a 'scheme' property")}return function(){return e}},t8=function(e,t){return(0,ud.useMemo)((function(){return xI(e,t)}),[e,t])};var n8=W(Be(),1),Cr=W(Be(),1);var _I=function(e){var t=e.x,n=e.y,r=e.size,i=e.fill,a=e.opacity,o=a===void 0?1:a,s=e.borderWidth,l=s===void 0?0:s,u=e.borderColor;return(0,gt.jsx)("circle",{r:r/2,cx:t+r/2,cy:n+r/2,fill:i,opacity:o,strokeWidth:l,stroke:u===void 0?"transparent":u,style:{pointerEvents:"none"}})},wI=function(e){var t=e.x,n=e.y,r=e.size,i=e.fill,a=e.opacity,o=a===void 0?1:a,s=e.borderWidth,l=s===void 0?0:s,u=e.borderColor;return(0,gt.jsx)("g",{transform:"translate("+t+","+n+")",children:(0,gt.jsx)("path",{d:`
                    M`+r/2+` 0
                    L`+.8*r+" "+r/2+`
                    L`+r/2+" "+r+`
                    L`+.2*r+" "+r/2+`
                    L`+r/2+` 0
                `,fill:i,opacity:o,strokeWidth:l,stroke:u===void 0?"transparent":u,style:{pointerEvents:"none"}})})},SI=function(e){var t=e.x,n=e.y,r=e.size,i=e.fill,a=e.opacity,o=a===void 0?1:a,s=e.borderWidth,l=s===void 0?0:s,u=e.borderColor;return(0,gt.jsx)("rect",{x:t,y:n,fill:i,opacity:o,strokeWidth:l,stroke:u===void 0?"transparent":u,width:r,height:r,style:{pointerEvents:"none"}})},TI=function(e){var t=e.x,n=e.y,r=e.size,i=e.fill,a=e.opacity,o=a===void 0?1:a,s=e.borderWidth,l=s===void 0?0:s,u=e.borderColor;return(0,gt.jsx)("g",{transform:"translate("+t+","+n+")",children:(0,gt.jsx)("path",{d:`
                M`+r/2+` 0
                L`+r+" "+r+`
                L0 `+r+`
                L`+r/2+` 0
            `,fill:i,opacity:o,strokeWidth:l,stroke:u===void 0?"transparent":u,style:{pointerEvents:"none"}})})};function Yn(){return Yn=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},Yn.apply(null,arguments)}var Rt={translateX:0,translateY:0,padding:0,itemsSpacing:0,itemDirection:"left-to-right",justify:!1,symbolShape:"square",symbolSize:16,symbolSpacing:8};var kI={top:0,right:0,bottom:0,left:0},fd=function(e){var t,n=e.direction,r=e.itemsSpacing,i=e.padding,a=e.itemCount,o=e.itemWidth,s=e.itemHeight;if(typeof i!="number"&&(typeof(t=i)!="object"||Array.isArray(t)||t===null))throw new Error("Invalid property padding, must be one of: number, object");var l=typeof i=="number"?{top:i,right:i,bottom:i,left:i}:Yn({},kI,i),u=l.left+l.right,f=l.top+l.bottom,d=o+u,c=s+f,h=(a-1)*r;return n==="row"?d=o*a+h+u:n==="column"&&(c=s*a+h+f),{width:d,height:c,padding:l}},r8=function(e){var t=e.anchor,n=e.translateX,r=e.translateY,i=e.containerWidth,a=e.containerHeight,o=e.width,s=e.height,l=n,u=r;switch(t){case"top":l+=(i-o)/2;break;case"top-right":l+=i-o;break;case"right":l+=i-o,u+=(a-s)/2;break;case"bottom-right":l+=i-o,u+=a-s;break;case"bottom":l+=(i-o)/2,u+=a-s;break;case"bottom-left":u+=a-s;break;case"left":u+=(a-s)/2;break;case"center":l+=(i-o)/2,u+=(a-s)/2}return{x:l,y:u}},i8=function(e){var t,n,r,i,a,o,s=e.direction,l=e.justify,u=e.symbolSize,f=e.symbolSpacing,d=e.width,c=e.height;switch(s){case"left-to-right":t=0,n=(c-u)/2,i=c/2,o="central",l?(r=d,a="end"):(r=u+f,a="start");break;case"right-to-left":t=d-u,n=(c-u)/2,i=c/2,o="central",l?(r=0,a="start"):(r=d-u-f,a="end");break;case"top-to-bottom":t=(d-u)/2,n=0,r=d/2,a="middle",l?(i=c,o="alphabetic"):(i=u+f,o="text-before-edge");break;case"bottom-to-top":t=(d-u)/2,n=c-u,r=d/2,a="middle",l?(i=0,o="text-before-edge"):(i=c-u-f,o="alphabetic")}return{symbolX:t,symbolY:n,labelX:r,labelY:i,labelAnchor:a,labelAlignment:o}};var MI={circle:_I,diamond:wI,square:SI,triangle:TI},CI=function(e){var t,n,r,i,a,o,s,l,u,f,d,c=e.x,h=e.y,m=e.width,p=e.height,b=e.data,g=e.direction,x=g===void 0?Rt.itemDirection:g,v=e.justify,_=v===void 0?Rt.justify:v,S=e.textColor,w=e.background,C=w===void 0?"transparent":w,R=e.opacity,O=R===void 0?1:R,E=e.symbolShape,k=E===void 0?Rt.symbolShape:E,D=e.symbolSize,I=D===void 0?Rt.symbolSize:D,z=e.symbolSpacing,T=z===void 0?Rt.symbolSpacing:z,M=e.symbolBorderWidth,q=M===void 0?0:M,N=e.symbolBorderColor,F=N===void 0?"transparent":N,U=e.onClick,$=e.onMouseEnter,oe=e.onMouseLeave,Z=e.toggleSerie,X=e.effects,de=(0,Cr.useState)({}),ne=de[0],se=de[1],me=Me(),L=(0,Cr.useCallback)((function(ot){if(X){var bt=X.filter((function(Ke){return Ke.on==="hover"})).reduce((function(Ke,yt){return Yn({},Ke,yt.style)}),{});se(bt)}$?.(b,ot)}),[$,b,X]),Y=(0,Cr.useCallback)((function(ot){if(X){var bt=X.filter((function(Ke){return Ke.on!=="hover"})).reduce((function(Ke,yt){return Yn({},Ke,yt.style)}),{});se(bt)}oe?.(b,ot)}),[oe,b,X]),B=i8({direction:x,justify:_,symbolSize:(t=ne.symbolSize)!=null?t:I,symbolSpacing:T,width:m,height:p}),A=B.symbolX,be=B.symbolY,re=B.labelX,Oe=B.labelY,Pe=B.labelAnchor,Xe=B.labelAlignment,Tt=[U,$,oe,Z].some((function(ot){return ot!==void 0})),Qe=typeof k=="function"?k:MI[k];return(0,gt.jsxs)("g",{transform:"translate("+c+","+h+")",style:{opacity:(n=ne.itemOpacity)!=null?n:O},children:[(0,gt.jsx)("rect",{width:m,height:p,fill:(r=ne.itemBackground)!=null?r:C,style:{cursor:Tt?"pointer":"auto"},onClick:function(ot){U?.(b,ot),Z?.(b.id)},onMouseEnter:L,onMouseLeave:Y}),n8.createElement(Qe,Yn({id:b.id,x:A,y:be,size:(i=ne.symbolSize)!=null?i:I,fill:(a=(o=b.fill)!=null?o:b.color)!=null?a:"black",borderWidth:(s=ne.symbolBorderWidth)!=null?s:q,borderColor:(l=ne.symbolBorderColor)!=null?l:F},b.hidden?me.legends.hidden.symbol:void 0)),(0,gt.jsx)(kr,{textAnchor:Pe,style:Yn({},me.legends.text,{fill:(u=(f=(d=ne.itemTextColor)!=null?d:S)!=null?f:me.legends.text.fill)!=null?u:"black",dominantBaseline:Xe,pointerEvents:"none",userSelect:"none"},b.hidden?me.legends.hidden.text:void 0),x:re,y:Oe,children:b.label})]})},AI=function(e){var t=e.data,n=e.x,r=e.y,i=e.direction,a=e.padding,o=a===void 0?Rt.padding:a,s=e.justify,l=e.effects,u=e.itemWidth,f=e.itemHeight,d=e.itemDirection,c=d===void 0?Rt.itemDirection:d,h=e.itemsSpacing,m=h===void 0?Rt.itemsSpacing:h,p=e.itemTextColor,b=e.itemBackground,g=b===void 0?"transparent":b,x=e.itemOpacity,v=x===void 0?1:x,_=e.symbolShape,S=e.symbolSize,w=e.symbolSpacing,C=e.symbolBorderWidth,R=e.symbolBorderColor,O=e.onClick,E=e.onMouseEnter,k=e.onMouseLeave,D=e.toggleSerie,I=fd({itemCount:t.length,itemWidth:u,itemHeight:f,itemsSpacing:m,direction:i,padding:o}).padding,z=i==="row"?u+m:0,T=i==="column"?f+m:0;return(0,gt.jsx)("g",{transform:"translate("+n+","+r+")",children:t.map((function(M,q){return(0,gt.jsx)(CI,{data:M,x:q*z+I.left,y:q*T+I.top,width:u,height:f,direction:c,justify:s,effects:l,textColor:p,background:g,opacity:v,symbolShape:_,symbolSize:S,symbolSpacing:w,symbolBorderWidth:C,symbolBorderColor:R,onClick:O,onMouseEnter:E,onMouseLeave:k,toggleSerie:D},q)}))})},a8=function(e){var t=e.data,n=e.containerWidth,r=e.containerHeight,i=e.translateX,a=i===void 0?Rt.translateX:i,o=e.translateY,s=o===void 0?Rt.translateY:o,l=e.anchor,u=e.direction,f=e.padding,d=f===void 0?Rt.padding:f,c=e.justify,h=e.itemsSpacing,m=h===void 0?Rt.itemsSpacing:h,p=e.itemWidth,b=e.itemHeight,g=e.itemDirection,x=e.itemTextColor,v=e.itemBackground,_=e.itemOpacity,S=e.symbolShape,w=e.symbolSize,C=e.symbolSpacing,R=e.symbolBorderWidth,O=e.symbolBorderColor,E=e.onClick,k=e.onMouseEnter,D=e.onMouseLeave,I=e.toggleSerie,z=e.effects,T=fd({itemCount:t.length,itemsSpacing:m,itemWidth:p,itemHeight:b,direction:u,padding:d}),M=T.width,q=T.height,N=r8({anchor:l,translateX:a,translateY:s,containerWidth:n,containerHeight:r,width:M,height:q}),F=N.x,U=N.y;return(0,gt.jsx)(AI,{data:t,x:F,y:U,direction:u,padding:d,justify:c,effects:z,itemsSpacing:m,itemWidth:p,itemHeight:b,itemDirection:g,itemTextColor:x,itemBackground:v,itemOpacity:_,symbolShape:S,symbolSize:w,symbolSpacing:C,symbolBorderWidth:R,symbolBorderColor:O,onClick:E,onMouseEnter:k,onMouseLeave:D,toggleSerie:typeof I=="boolean"?void 0:I})},PI={start:"left",middle:"center",end:"right"},o8=function(e,t){var n=t.data,r=t.containerWidth,i=t.containerHeight,a=t.translateX,o=a===void 0?0:a,s=t.translateY,l=s===void 0?0:s,u=t.anchor,f=t.direction,d=t.padding,c=d===void 0?0:d,h=t.justify,m=h!==void 0&&h,p=t.itemsSpacing,b=p===void 0?0:p,g=t.itemWidth,x=t.itemHeight,v=t.itemDirection,_=v===void 0?"left-to-right":v,S=t.itemTextColor,w=t.symbolSize,C=w===void 0?16:w,R=t.symbolSpacing,O=R===void 0?8:R,E=t.theme,k=fd({itemCount:n.length,itemWidth:g,itemHeight:x,itemsSpacing:b,direction:f,padding:c}),D=k.width,I=k.height,z=k.padding,T=r8({anchor:u,translateX:o,translateY:l,containerWidth:r,containerHeight:i,width:D,height:I}),M=T.x,q=T.y,N=f==="row"?g+b:0,F=f==="column"?x+b:0;e.save(),e.translate(M,q),zn(e,E.legends.text),n.forEach((function(U,$){var oe,Z=$*N+z.left,X=$*F+z.top,de=i8({direction:_,justify:m,symbolSize:C,symbolSpacing:O,width:g,height:x}),ne=de.symbolX,se=de.symbolY,me=de.labelX,L=de.labelY,Y=de.labelAnchor,B=de.labelAlignment;e.fillStyle=(oe=U.color)!=null?oe:"black",e.fillRect(Z+ne,X+se,C,C),e.textAlign=PI[Y],B==="central"&&(e.textBaseline="middle"),Wn(e,Yn({},E.legends.text,{fill:S??E.legends.text.fill}),String(U.label),Z+me,X+L)})),e.restore()};var s8=function(e,t,n,r,i,a){a>0?(e.moveTo(t+a,n),e.lineTo(t+r-a,n),e.quadraticCurveTo(t+r,n,t+r,n+a),e.lineTo(t+r,n+i-a),e.quadraticCurveTo(t+r,n+i,t+r-a,n+i),e.lineTo(t+a,n+i),e.quadraticCurveTo(t,n+i,t,n+i-a),e.lineTo(t,n+a),e.quadraticCurveTo(t,n,t+a,n),e.closePath()):e.rect(t,n,r,i)};var hd=W($f(),1);function fe(){return fe=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e},fe.apply(null,arguments)}function Un(e,t){if(e==null)return{};var n={};for(var r in e)if({}.hasOwnProperty.call(e,r)){if(t.indexOf(r)!==-1)continue;n[r]=e[r]}return n}var u8,OI=function(e){var t=e.bars,n=e.annotations,r=sd({data:t,annotations:n,getPosition:function(i){return{x:i.x+i.width/2,y:i.y+i.height/2}},getDimensions:function(i){var a=i.height,o=i.width;return{width:o,height:a,size:Math.max(o,a)}}});return(0,ce.jsx)(ce.Fragment,{children:r.map((function(i,a){return(0,ce.jsx)(X_,fe({},i),a)}))})},qI=function(e){var t=e.width,n=e.height,r=e.legends,i=e.toggleSerie;return(0,ce.jsx)(ce.Fragment,{children:r.map((function(a,o){var s,l=a[0],u=a[1];return(0,ce.jsx)(a8,fe({},l,{containerWidth:t,containerHeight:n,data:(s=l.data)!=null?s:u,toggleSerie:l.toggleSerie&&l.dataFrom==="keys"?i:void 0}),o)}))})},RI=["data"],EI=function(e){var t,n=e.bar,r=n.data,i=Un(n,RI),a=e.style,o=a.borderColor,s=a.color,l=a.height,u=a.labelColor,f=a.labelOpacity,d=a.labelX,c=a.labelY,h=a.transform,m=a.width,p=a.textAnchor,b=e.borderRadius,g=e.borderWidth,x=e.label,v=e.shouldRenderLabel,_=e.isInteractive,S=e.onClick,w=e.onMouseEnter,C=e.onMouseLeave,R=e.tooltip,O=e.isFocusable,E=e.ariaLabel,k=e.ariaLabelledBy,D=e.ariaDescribedBy,I=e.ariaDisabled,z=e.ariaHidden,T=Me(),M=Rl(),q=M.showTooltipFromEvent,N=M.showTooltipAt,F=M.hideTooltip,U=(0,te.useMemo)((function(){return function(){return(0,te.createElement)(R,fe({},i,r))}}),[R,i,r]),$=(0,te.useCallback)((function(se){S?.(fe({color:i.color},r),se)}),[i,r,S]),oe=(0,te.useCallback)((function(se){return q(U(),se)}),[q,U]),Z=(0,te.useCallback)((function(se){w?.(r,se),q(U(),se)}),[r,w,q,U]),X=(0,te.useCallback)((function(se){C?.(r,se),F()}),[r,F,C]),de=(0,te.useCallback)((function(){N(U(),[i.absX+i.width/2,i.absY])}),[N,U,i]),ne=(0,te.useCallback)((function(){F()}),[F]);return(0,ce.jsxs)(ye.g,{transform:h,children:[(0,ce.jsx)(ye.rect,{width:da(m,(function(se){return Math.max(se,0)})),height:da(l,(function(se){return Math.max(se,0)})),rx:b,ry:b,fill:(t=r.fill)!=null?t:s,strokeWidth:g,stroke:o,focusable:O,tabIndex:O?0:void 0,"aria-label":E?E(r):void 0,"aria-labelledby":k?k(r):void 0,"aria-describedby":D?D(r):void 0,"aria-disabled":I?I(r):void 0,"aria-hidden":z?z(r):void 0,onMouseEnter:_?Z:void 0,onMouseMove:_?oe:void 0,onMouseLeave:_?X:void 0,onClick:_?$:void 0,onFocus:_&&O?de:void 0,onBlur:_&&O?ne:void 0,"data-testid":"bar.item."+r.id+"."+r.index}),v&&(0,ce.jsx)(kr,{x:d,y:c,textAnchor:p,dominantBaseline:"central",fillOpacity:f,style:fe({},T.labels.text,{pointerEvents:"none",fill:u}),children:x})]})},LI=["color","label"],II=function(e){var t=e.color,n=e.label,r=Un(e,LI);return(0,ce.jsx)(Eg,{id:n,value:r.formattedValue,enableChip:!0,color:t})},_e={indexBy:"id",keys:["value"],groupMode:"stacked",layout:"vertical",valueScale:{type:"linear",nice:!0,round:!1},indexScale:{type:"band",round:!1},padding:.1,innerPadding:0,enableGridX:!1,enableGridY:!0,enableLabel:!0,label:"formattedValue",labelPosition:"middle",labelOffset:0,labelSkipWidth:0,labelSkipHeight:0,labelTextColor:{theme:"labels.text.fill"},colorBy:"id",colors:{scheme:"nivo"},borderRadius:0,borderWidth:0,borderColor:{from:"color"},isInteractive:!0,tooltip:II,tooltipLabel:function(e){return e.id+" - "+e.indexValue},legends:[],initialHiddenIds:[],annotations:[],enableTotals:!1,totalsOffset:10},xe=fe({},_e,{layers:["grid","axes","bars","totals","markers","legends","annotations"],axisTop:null,axisRight:null,axisBottom:{},axisLeft:{},barComponent:EI,defs:[],fill:[],markers:[],animate:!0,animateOnMount:!1,motionConfig:"default",role:"img",isFocusable:!1}),We=fe({},_e,{layers:["grid","axes","bars","totals","legends","annotations"],axisTop:null,axisRight:null,axisBottom:{},axisLeft:{},renderBar:function(e,t){var n=t.bar,r=n.color,i=n.height,a=n.width,o=n.x,s=n.y,l=t.borderColor,u=t.borderRadius,f=t.borderWidth,d=t.label,c=t.shouldRenderLabel,h=t.labelStyle,m=t.labelX,p=t.labelY,b=t.textAnchor;e.fillStyle=r,f>0&&(e.strokeStyle=l,e.lineWidth=f),e.beginPath(),s8(e,o,s,a,i,Math.min(u,i)),e.fill(),f>0&&e.stroke(),c&&(e.textBaseline="middle",e.textAlign=b==="middle"?"center":b,Wn(e,h,d,o+m,s+p))},pixelRatio:typeof window<"u"&&(u8=window.devicePixelRatio)!=null?u8:1}),c8=function(e,t,n,r,i,a){return pu(r,{all:e.map(t),min:0,max:0},i,a).padding(n)},f8=function(e,t){return e.map((function(n){return fe({},t.reduce((function(r,i){return r[i]=null,r}),{}),n)}))},vu=function(e){return Object.keys(e).reduce((function(t,n){return e[n]&&(t[n]=e[n]),t}),{})},xu=function(e){return[e,Number(e)]};function d8(e,t,n,r){return e===void 0&&(e=_e.layout),n===void 0&&(n=_e.labelPosition),r===void 0&&(r=_e.labelOffset),function(i,a){var o=r*(t?-1:1);if(e==="horizontal"){var s=i/2;return n==="start"?s=t?i:0:n==="end"&&(s=t?0:i),{labelX:s+o,labelY:a/2,textAnchor:n==="middle"?"middle":t?"end":"start"}}var l=a/2;return n==="start"?l=t?0:a:n==="end"&&(l=t?a:0),{labelX:i/2,labelY:l-o,textAnchor:"middle"}}}var DI=["layout","width","height","padding","innerPadding","valueScale","indexScale","hiddenIds"],md=function(e,t){return e>t},h8=function(e,t){return e<t},m8=function(e,t){return Array.from(" ".repeat(t-e),(function(n,r){return e+r}))},FI=function(e){return md(e,0)?0:e},NI=function(e,t,n,r){var i=e.data,a=e.formatValue,o=e.getColor,s=e.getIndex,l=e.getTooltipLabel,u=e.innerPadding,f=u===void 0?0:u,d=e.keys,c=e.xScale,h=e.yScale,m=e.margin,p=n?h8:md,b=i.map(vu),g=[];return d.forEach((function(x,v){return m8(0,c.domain().length).forEach((function(_){var S,w,C,R=xu(i[_][x]),O=R[0],E=R[1],k=s(i[_]),D=((S=c(k))!=null?S:0)+t*v+f*v,I=p(w=E,0)?(C=h(w))!=null?C:0:r,z=(function(M,q){var N;return p(M,0)?r-q:((N=h(M))!=null?N:0)-r})(E,I),T={id:x,value:O===null?O:E,formattedValue:a(E),hidden:!1,index:_,indexValue:k,data:b[_]};g.push({key:x+"."+T.indexValue,index:g.length,data:T,x:D,y:I,absX:m.left+D,absY:m.top+I,width:t,height:z,color:o(T),label:l(T)})}))})),g},BI=function(e,t,n,r){var i=e.data,a=e.formatValue,o=e.getIndex,s=e.getColor,l=e.getTooltipLabel,u=e.keys,f=e.innerPadding,d=f===void 0?0:f,c=e.xScale,h=e.yScale,m=e.margin,p=n?h8:md,b=i.map(vu),g=[];return u.forEach((function(x,v){return m8(0,h.domain().length).forEach((function(_){var S,w,C,R=xu(i[_][x]),O=R[0],E=R[1],k=o(i[_]),D=p(w=E,0)?r:(C=c(w))!=null?C:0,I=((S=h(k))!=null?S:0)+t*v+d*v,z=(function(M,q){var N;return p(M,0)?((N=c(M))!=null?N:0)-r:r-q})(E,D),T={id:x,value:O===null?O:E,formattedValue:a(E),hidden:!1,index:_,indexValue:k,data:b[_]};g.push({key:x+"."+T.indexValue,index:g.length,data:T,x:D,y:I,absX:m.left+D,absY:m.top+I,width:z,height:t,color:s(T),label:l(T)})}))})),g},zI=function(e){var t,n,r,i=e.layout,a=e.width,o=e.height,s=e.padding,l=s===void 0?0:s,u=e.innerPadding,f=u===void 0?0:u,d=e.valueScale,c=e.indexScale,h=e.hiddenIds,m=h===void 0?[]:h,p=Un(e,DI),b=p.keys.filter((function(q){return!m.includes(q)})),g=f8(p.data,b),x=i==="vertical"?["y","x",a]:["x","y",o],v=x[0],_=x[1],S=x[2],w=c8(g,p.getIndex,l,c,S,_),C=d.min==="auto"?FI:function(q){return q},R=g.reduce((function(q,N){return[].concat(q,b.map((function(F){return N[F]})))}),[]).filter(Boolean),O=C(Math.min.apply(Math,R)),E=(r=Math.max.apply(Math,R),isFinite(r)?r:0),k=pu(d,{all:R,min:O,max:E},v==="x"?a:o,v),D=i==="vertical"?[w,k]:[k,w],I=D[0],z=D[1],T=(w.bandwidth()-f*(b.length-1))/b.length,M=[fe({},p,{data:g,keys:b,innerPadding:f,xScale:I,yScale:z}),T,(t=d.reverse)!=null&&t,(n=k(0))!=null?n:0];return{xScale:I,yScale:z,bars:T>0?i==="vertical"?NI.apply(void 0,M):BI.apply(void 0,M):[]}},WI=["data","layout","width","height","padding","valueScale","indexScale","hiddenIds"],p8=function(e){var t;return e.some(Array.isArray)?p8((t=[]).concat.apply(t,e)):e},YI=function(e,t,n){var r=e.formatValue,i=e.getColor,a=e.getIndex,o=e.getTooltipLabel,s=e.innerPadding,l=e.stackedData,u=e.xScale,f=e.yScale,d=e.margin,c=[];return l.forEach((function(h){return u.domain().forEach((function(m,p){var b,g,x=h[p],v=(b=u(a(x.data)))!=null?b:0,_=((g=(function(E){return f(E[n?0:1])})(x))!=null?g:0)+.5*s,S=(function(E,k){var D;return((D=f(E[n?1:0]))!=null?D:0)-k})(x,_)-s,w=xu(x.data[h.key]),C=w[0],R=w[1],O={id:h.key,value:C===null?C:R,formattedValue:r(R),hidden:!1,index:p,indexValue:m,data:vu(x.data)};c.push({key:h.key+"."+m,index:c.length,data:O,x:v,y:_,absX:d.left+v,absY:d.top+_,width:t,height:S,color:i(O),label:o(O)})}))})),c},UI=function(e,t,n){var r=e.formatValue,i=e.getColor,a=e.getIndex,o=e.getTooltipLabel,s=e.innerPadding,l=e.stackedData,u=e.xScale,f=e.yScale,d=e.margin,c=[];return l.forEach((function(h){return f.domain().forEach((function(m,p){var b,g,x=h[p],v=(b=f(a(x.data)))!=null?b:0,_=((g=(function(E){return u(E[n?1:0])})(x))!=null?g:0)+.5*s,S=(function(E,k){var D;return((D=u(E[n?0:1]))!=null?D:0)-k})(x,_)-s,w=xu(x.data[h.key]),C=w[0],R=w[1],O={id:h.key,value:C===null?C:R,formattedValue:r(R),hidden:!1,index:p,indexValue:m,data:vu(x.data)};c.push({key:h.key+"."+m,index:c.length,data:O,x:_,y:v,absX:d.left+_,absY:d.top+v,width:S,height:t,color:i(O),label:o(O)})}))})),c},jI=function(e){var t,n,r=e.data,i=e.layout,a=e.width,o=e.height,s=e.padding,l=s===void 0?0:s,u=e.valueScale,f=e.indexScale,d=e.hiddenIds,c=d===void 0?[]:d,h=Un(e,WI),m=h.keys.filter((function(T){return!c.includes(T)})),p=C1().keys(m).offset(ds)(f8(r,m)),b=i==="vertical"?["y","x",a]:["x","y",o],g=b[0],x=b[1],v=b[2],_=c8(r,h.getIndex,l,f,v,x),S=(n=p8(p),u.type==="log"?n.filter((function(T){return T!==0})):n),w=Math.min.apply(Math,S),C=Math.max.apply(Math,S),R=pu(u,{all:S,min:w,max:C},g==="x"?a:o,g),O=i==="vertical"?[_,R]:[R,_],E=O[0],k=O[1],D=h.innerPadding>0?h.innerPadding:0,I=_.bandwidth(),z=[fe({},h,{innerPadding:D,stackedData:p,xScale:E,yScale:k}),I,(t=u.reverse)!=null&&t];return{xScale:E,yScale:k,bars:I>0?i==="vertical"?YI.apply(void 0,z):UI.apply(void 0,z):[]}},HI=function(e){var t=e.bars,n=e.direction,r=e.from,i=e.groupMode,a=e.layout,o=e.legendLabel,s=e.reverse,l=Uf(o??(r==="indexes"?"indexValue":"id"));return r==="indexes"?(function(u,f,d){var c=(0,hd.default)(u.map((function(h){var m,p;return{id:(m=h.data.indexValue)!=null?m:"",label:d(h.data),hidden:h.data.hidden,color:(p=h.color)!=null?p:"#000"}})),(function(h){return h.id}));return f==="horizontal"&&c.reverse(),c})(t,a,l):(function(u,f,d,c,h,m){var p=(0,hd.default)(u.map((function(b){var g;return{id:b.data.id,label:m(b.data),hidden:b.data.hidden,color:(g=b.color)!=null?g:"#000"}})),(function(b){return b.id}));return(f==="vertical"&&c==="stacked"&&d==="column"&&h!==!0||f==="horizontal"&&c==="stacked"&&h===!0)&&p.reverse(),p})(t,a,n,i,s,l)},l8=function(e,t,n){var r=e.get(t)||0;e.set(t,r+n)},GI=function(e,t,n){var r=e.get(t)||0;e.set(t,r+(n>0?n:0))},VI=function(e,t,n){var r=e.get(t)||0;e.set(t,Math.max(r,Number(n)))},$I=function(e,t){var n=e.get(t)||0;e.set(t,n+1)},g8=function(e){var t,n=e.indexBy,r=n===void 0?_e.indexBy:n,i=e.keys,a=i===void 0?_e.keys:i,o=e.label,s=o===void 0?_e.label:o,l=e.tooltipLabel,u=l===void 0?_e.tooltipLabel:l,f=e.valueFormat,d=e.colors,c=d===void 0?_e.colors:d,h=e.colorBy,m=h===void 0?_e.colorBy:h,p=e.borderColor,b=p===void 0?_e.borderColor:p,g=e.labelTextColor,x=g===void 0?_e.labelTextColor:g,v=e.groupMode,_=v===void 0?_e.groupMode:v,S=e.layout,w=S===void 0?_e.layout:S,C=e.data,R=e.margin,O=e.width,E=e.height,k=e.padding,D=k===void 0?_e.padding:k,I=e.innerPadding,z=I===void 0?_e.innerPadding:I,T=e.valueScale,M=T===void 0?_e.valueScale:T,q=e.indexScale,N=q===void 0?_e.indexScale:q,F=e.initialHiddenIds,U=F===void 0?_e.initialHiddenIds:F,$=e.enableLabel,oe=$===void 0?_e.enableLabel:$,Z=e.labelSkipWidth,X=Z===void 0?_e.labelSkipWidth:Z,de=e.labelSkipHeight,ne=de===void 0?_e.labelSkipHeight:de,se=e.legends,me=se===void 0?_e.legends:se,L=e.legendLabel,Y=e.totalsOffset,B=Y===void 0?_e.totalsOffset:Y,A=(0,te.useState)(U??[]),be=A[0],re=A[1],Oe=(0,te.useCallback)((function(J){re((function(ue){return ue.indexOf(J)>-1?ue.filter((function(De){return De!==J})):[].concat(ue,[J])}))}),[]),Pe=du(r),Xe=du(s),Tt=du(u),Qe=Ia(f),ot=Me(),bt=t8(c,m),Ke=cd(b,ot),yt=cd(x,ot),kt=(_==="grouped"?zI:jI)({layout:w,data:C,getIndex:Pe,keys:a,width:O,height:E,getColor:bt,padding:D,innerPadding:z,valueScale:M,indexScale:N,hiddenIds:be,formatValue:Qe,getTooltipLabel:Tt,margin:R}),dt=kt.bars,rn=kt.xScale,st=kt.yScale,Gn=(0,te.useMemo)((function(){return dt.filter((function(J){return J.data.value!==null})).map((function(J,ue){return fe({},J,{index:ue})}))}),[dt]),Vn=(0,te.useCallback)((function(J){var ue=J.width,De=J.height;return!!oe&&!(X>0&&ue<X)&&!(ne>0&&De<ne)}),[oe,X,ne]),an=(0,te.useMemo)((function(){return a.map((function(J){var ue=dt.find((function(De){return De.data.id===J}));return fe({},ue,{data:fe({id:J},ue?.data,{hidden:be.includes(J)})})}))}),[be,a,dt]),$n=(t=M.reverse)!=null&&t,Xn=(0,te.useMemo)((function(){return me.map((function(J){return[J,HI({bars:J.dataFrom==="keys"?an:dt,direction:J.direction,from:J.dataFrom,groupMode:_,layout:w,legendLabel:L,reverse:$n})]}))}),[me,an,dt,_,w,L,$n]),ji=(0,te.useMemo)((function(){return(function(J,ue,De,Se,Ze,nt,Et){Se===void 0&&(Se=_e.layout),Ze===void 0&&(Ze=_e.groupMode);var vt=[];if(J.length===0)return vt;var Fe=new Map,je=J[0].width,Qn=J[0].height;if(Ze==="stacked"){var Lt=new Map;J.forEach((function(He){var Le=He.data,qe=Le.indexValue,Re=Le.value;l8(Fe,qe,Number(Re)),GI(Lt,qe,Number(Re))})),Lt.forEach((function(He,Le){var qe,Re,ut,ht=Fe.get(Le)||0;Se==="vertical"?(qe=ue(Le),Re=De(He),ut=De(He/2)):(qe=ue(He),Re=De(Le),ut=ue(He/2)),qe+=Se==="vertical"?je/2:nt,Re+=Se==="vertical"?-nt:Qn/2,vt.push({key:"total_"+Le,x:qe,y:Re,value:ht,formattedValue:Et(ht),animationOffset:ut})}))}else if(Ze==="grouped"){var jt=new Map,Mn=new Map;J.forEach((function(He){var Le=He.data,qe=Le.indexValue,Re=Le.value;l8(Fe,qe,Number(Re)),VI(jt,qe,Number(Re)),$I(Mn,qe)})),jt.forEach((function(He,Le){var qe,Re,ut,ht=Fe.get(Le)||0,Kn=Mn.get(Le);Se==="vertical"?(qe=ue(Le),Re=De(He),ut=De(He/2)):(qe=ue(He),Re=De(Le),ut=ue(He/2)),qe+=Se==="vertical"?Kn*je/2:nt,Re+=Se==="vertical"?-nt:Kn*Qn/2,vt.push({key:"total_"+Le,x:qe,y:Re,value:ht,formattedValue:Et(ht),animationOffset:ut})}))}return vt})(dt,rn,st,w,_,B,Qe)}),[dt,rn,st,w,_,B,Qe]);return{bars:dt,barsWithValue:Gn,xScale:rn,yScale:st,getIndex:Pe,getLabel:Xe,getTooltipLabel:Tt,formatValue:Qe,getColor:bt,getBorderColor:Ke,getLabelColor:yt,shouldRenderBarLabel:Vn,hiddenIds:be,toggleSerie:Oe,legendsWithData:Xn,barTotals:ji}},XI=function(e){var t=e.data,n=e.springConfig,r=e.animate,i=e.layout,a=i===void 0?xe.layout:i,o=Me();return Br(t,{keys:function(s){return s.key},from:function(s){return{x:a==="vertical"?s.x:s.animationOffset,y:a==="vertical"?s.animationOffset:s.y,labelOpacity:0}},enter:function(s){return{x:s.x,y:s.y,labelOpacity:1}},update:function(s){return{x:s.x,y:s.y,labelOpacity:1}},leave:function(s){return{x:a==="vertical"?s.x:s.animationOffset,y:a==="vertical"?s.animationOffset:s.y,labelOpacity:0}},config:n,immediate:!r,initial:r?void 0:null})((function(s,l){return(0,ce.jsx)(ye.text,{x:s.x,y:s.y,fillOpacity:s.labelOpacity,style:fe({},o.labels.text,{pointerEvents:"none"}),fontWeight:"bold",fontSize:o.labels.text.fontSize,fontFamily:o.labels.text.fontFamily,textAnchor:a==="vertical"?"middle":"start",alignmentBaseline:a==="vertical"?"alphabetic":"middle",children:l.formattedValue},l.key)}))},QI=["isInteractive","animate","motionConfig","theme","renderWrapper"],KI=function(e){var t,n=e.data,r=e.indexBy,i=e.keys,a=e.margin,o=e.width,s=e.height,l=e.groupMode,u=e.layout,f=e.valueScale,d=e.indexScale,c=e.padding,h=e.innerPadding,m=e.axisTop,p=e.axisRight,b=e.axisBottom,g=b===void 0?xe.axisBottom:b,x=e.axisLeft,v=x===void 0?xe.axisLeft:x,_=e.enableGridX,S=_===void 0?xe.enableGridX:_,w=e.enableGridY,C=w===void 0?xe.enableGridY:w,R=e.gridXValues,O=e.gridYValues,E=e.layers,k=E===void 0?xe.layers:E,D=e.barComponent,I=D===void 0?xe.barComponent:D,z=e.enableLabel,T=z===void 0?xe.enableLabel:z,M=e.label,q=e.labelSkipWidth,N=q===void 0?xe.labelSkipWidth:q,F=e.labelSkipHeight,U=F===void 0?xe.labelSkipHeight:F,$=e.labelTextColor,oe=e.labelPosition,Z=oe===void 0?xe.labelPosition:oe,X=e.labelOffset,de=X===void 0?xe.labelOffset:X,ne=e.markers,se=ne===void 0?xe.markers:ne,me=e.colorBy,L=e.colors,Y=e.defs,B=Y===void 0?xe.defs:Y,A=e.fill,be=A===void 0?xe.fill:A,re=e.borderRadius,Oe=re===void 0?xe.borderRadius:re,Pe=e.borderWidth,Xe=Pe===void 0?xe.borderWidth:Pe,Tt=e.borderColor,Qe=e.annotations,ot=Qe===void 0?xe.annotations:Qe,bt=e.legendLabel,Ke=e.tooltipLabel,yt=e.valueFormat,kt=e.isInteractive,dt=kt===void 0?xe.isInteractive:kt,rn=e.tooltip,st=rn===void 0?xe.tooltip:rn,Gn=e.onClick,Vn=e.onMouseEnter,an=e.onMouseLeave,$n=e.legends,Xn=e.role,ji=Xn===void 0?xe.role:Xn,J=e.ariaLabel,ue=e.ariaLabelledBy,De=e.ariaDescribedBy,Se=e.isFocusable,Ze=Se===void 0?xe.isFocusable:Se,nt=e.barAriaLabel,Et=e.barAriaLabelledBy,vt=e.barAriaDescribedBy,Fe=e.barAriaHidden,je=e.barAriaDisabled,Qn=e.initialHiddenIds,Lt=e.enableTotals,jt=Lt===void 0?xe.enableTotals:Lt,Mn=e.totalsOffset,He=Mn===void 0?xe.totalsOffset:Mn,Le=e.forwardedRef,qe=ft(),Re=qe.animate,ut=qe.config,ht=Yf(o,s,a),Kn=ht.outerWidth,so=ht.outerHeight,Pr=ht.margin,It=ht.innerWidth,on=ht.innerHeight,rt=g8({indexBy:r,label:M,tooltipLabel:Ke,valueFormat:yt,colors:L,colorBy:me,borderColor:Tt,labelTextColor:$,groupMode:l,layout:u,data:n,keys:i,margin:Pr,width:It,height:on,padding:c,innerPadding:h,valueScale:f,indexScale:d,enableLabel:T,labelSkipWidth:N,labelSkipHeight:U,legends:$n,legendLabel:bt,initialHiddenIds:Qn,totalsOffset:He}),Hi=rt.bars,uo=rt.barsWithValue,Zn=rt.xScale,Or=rt.yScale,Mu=rt.getLabel,ie=rt.getTooltipLabel,Te=rt.getBorderColor,pe=rt.getLabelColor,Dt=rt.shouldRenderBarLabel,Ne=rt.toggleSerie,Jn=rt.legendsWithData,Gi=rt.barTotals,w8=rt.getColor,Vi=d8(u,(t=f?.reverse)!=null&&t,Z,de),S8=Br(uo,{keys:function(j){return j.key},from:function(j){return fe({borderColor:Te(j),color:j.color,height:0,labelColor:pe(j),labelOpacity:0},Vi(j.width,j.height),{transform:"translate("+j.x+", "+(j.y+j.height)+")",width:j.width},u==="vertical"?{}:{height:j.height,transform:"translate("+j.x+", "+j.y+")",width:0})},enter:function(j){return fe({borderColor:Te(j),color:j.color,height:j.height,labelColor:pe(j),labelOpacity:1},Vi(j.width,j.height),{transform:"translate("+j.x+", "+j.y+")",width:j.width})},update:function(j){return fe({borderColor:Te(j),color:j.color,height:j.height,labelColor:pe(j),labelOpacity:1},Vi(j.width,j.height),{transform:"translate("+j.x+", "+j.y+")",width:j.width})},leave:function(j){return fe({borderColor:Te(j),color:j.color,height:0,labelColor:pe(j),labelOpacity:0},Vi(j.width,j.height),{labelY:0,transform:"translate("+j.x+", "+(j.y+j.height)+")",width:j.width},u==="vertical"?{}:fe({},Vi(j.width,j.height),{labelX:0,height:j.height,transform:"translate("+j.x+", "+j.y+")",width:0}))},config:ut,immediate:!Re,initial:Re?void 0:null}),xd=(0,te.useMemo)((function(){return{borderRadius:Oe,borderWidth:Xe,enableLabel:T,isInteractive:dt,labelSkipWidth:N,labelSkipHeight:U,onClick:Gn,onMouseEnter:Vn,onMouseLeave:an,getTooltipLabel:ie,tooltip:st,isFocusable:Ze,ariaLabel:nt,ariaLabelledBy:Et,ariaDescribedBy:vt,ariaHidden:Fe,ariaDisabled:je}}),[Oe,Xe,T,ie,dt,U,N,Gn,Vn,an,st,Ze,nt,Et,vt,Fe,je]),T8=q2(B,Hi,be,{dataKey:"data",targetKey:"data.fill"}),sn={annotations:null,axes:null,bars:null,grid:null,legends:null,markers:null,totals:null};k.includes("annotations")&&(sn.annotations=(0,ce.jsx)(OI,{bars:Hi,annotations:ot},"annotations")),k.includes("axes")&&(sn.axes=(0,ce.jsx)(Dx,{xScale:Zn,yScale:Or,width:It,height:on,top:m,right:p,bottom:g,left:v},"axes")),k.includes("bars")&&(sn.bars=(0,ce.jsx)(te.Fragment,{children:S8((function(j,$i){return(0,te.createElement)(I,fe({},xd,{bar:$i,style:j,shouldRenderLabel:Dt($i),label:Mu($i.data)}))}))},"bars")),k.includes("grid")&&(sn.grid=(0,ce.jsx)(Fx,{width:It,height:on,xScale:S?Zn:null,yScale:C?Or:null,xValues:R,yValues:O},"grid")),k.includes("legends")&&(sn.legends=(0,ce.jsx)(qI,{width:It,height:on,legends:Jn,toggleSerie:Ne},"legends")),k.includes("markers")&&(sn.markers=(0,ce.jsx)(C2,{markers:se,width:It,height:on,xScale:Zn,yScale:Or},"markers")),k.includes("totals")&&jt&&(sn.totals=(0,ce.jsx)(XI,{data:Gi,springConfig:ut,animate:Re,layout:u},"totals"));var k8=fe({},xd,{margin:Pr,width:o,height:s,innerWidth:It,innerHeight:on,bars:Hi,legendData:Jn,enableLabel:T,xScale:Zn,yScale:Or,tooltip:st,getTooltipLabel:ie,onClick:Gn,onMouseEnter:Vn,onMouseLeave:an,getColor:w8});return(0,ce.jsx)(M2,{width:Kn,height:so,margin:Pr,defs:T8,role:ji,ariaLabel:J,ariaLabelledBy:ue,ariaDescribedBy:De,isFocusable:Ze,ref:Le,children:k.map((function(j,$i){var _d;return typeof j=="function"?(0,ce.jsx)(te.Fragment,{children:(0,te.createElement)(j,k8)},$i):(_d=sn?.[j])!=null?_d:null}))})},io=(0,te.forwardRef)((function(e,t){var n=e.isInteractive,r=n===void 0?xe.isInteractive:n,i=e.animate,a=i===void 0?xe.animate:i,o=e.motionConfig,s=o===void 0?xe.motionConfig:o,l=e.theme,u=e.renderWrapper,f=Un(e,QI);return(0,ce.jsx)(Bf,{animate:a,isInteractive:r,motionConfig:s,renderWrapper:u,theme:l,children:(0,ce.jsx)(KI,fe({},f,{isInteractive:r,forwardedRef:t}))})})),ZI=["isInteractive","renderWrapper","theme"],dd=function(e,t,n,r){return e.find((function(i){return O2(i.x+t.left,i.y+t.top,i.width,i.height,n,r)}))},JI=function(e){var t,n=e.data,r=e.indexBy,i=e.keys,a=e.margin,o=e.width,s=e.height,l=e.groupMode,u=e.layout,f=e.valueScale,d=e.indexScale,c=e.padding,h=e.innerPadding,m=e.axisTop,p=e.axisRight,b=e.axisBottom,g=b===void 0?We.axisBottom:b,x=e.axisLeft,v=x===void 0?We.axisLeft:x,_=e.enableGridX,S=_===void 0?We.enableGridX:_,w=e.enableGridY,C=w===void 0?We.enableGridY:w,R=e.gridXValues,O=e.gridYValues,E=e.labelPosition,k=E===void 0?We.labelPosition:E,D=e.labelOffset,I=D===void 0?We.labelOffset:D,z=e.layers,T=z===void 0?We.layers:z,M=e.renderBar,q=M===void 0?We.renderBar:M,N=e.enableLabel,F=N===void 0?We.enableLabel:N,U=e.label,$=e.labelSkipWidth,oe=$===void 0?We.labelSkipWidth:$,Z=e.labelSkipHeight,X=Z===void 0?We.labelSkipHeight:Z,de=e.labelTextColor,ne=e.colorBy,se=e.colors,me=e.borderRadius,L=me===void 0?We.borderRadius:me,Y=e.borderWidth,B=Y===void 0?We.borderWidth:Y,A=e.borderColor,be=e.annotations,re=be===void 0?We.annotations:be,Oe=e.legendLabel,Pe=e.tooltipLabel,Xe=e.valueFormat,Tt=e.isInteractive,Qe=Tt===void 0?We.isInteractive:Tt,ot=e.tooltip,bt=ot===void 0?We.tooltip:ot,Ke=e.onClick,yt=e.onMouseEnter,kt=e.onMouseLeave,dt=e.legends,rn=e.pixelRatio,st=rn===void 0?We.pixelRatio:rn,Gn=e.role,Vn=e.forwardedRef,an=e.enableTotals,$n=an===void 0?We.enableTotals:an,Xn=e.totalsOffset,ji=Xn===void 0?We.totalsOffset:Xn,J=(0,te.useRef)(null),ue=Me(),De=Yf(o,s,a),Se=De.margin,Ze=De.innerWidth,nt=De.innerHeight,Et=De.outerWidth,vt=De.outerHeight,Fe=g8({indexBy:r,label:U,tooltipLabel:Pe,valueFormat:Xe,colors:se,colorBy:ne,borderColor:A,labelTextColor:de,groupMode:l,layout:u,data:n,keys:i,margin:Se,width:Ze,height:nt,padding:c,innerPadding:h,valueScale:f,indexScale:d,enableLabel:F,labelSkipWidth:oe,labelSkipHeight:X,legends:dt,legendLabel:Oe,totalsOffset:ji}),je=Fe.bars,Qn=Fe.barsWithValue,Lt=Fe.xScale,jt=Fe.yScale,Mn=Fe.getLabel,He=Fe.getTooltipLabel,Le=Fe.getBorderColor,qe=Fe.getLabelColor,Re=Fe.shouldRenderBarLabel,ut=Fe.legendsWithData,ht=Fe.barTotals,Kn=Fe.getColor,so=Rl(),Pr=so.showTooltipFromEvent,It=so.hideTooltip,on=$_({annotations:sd({data:je,annotations:re,getPosition:function(ie){return{x:ie.x,y:ie.y}},getDimensions:function(ie){var Te=ie.width,pe=ie.height;return{width:Te,height:pe,size:Math.max(Te,pe)}}})}),rt=(0,te.useMemo)((function(){return{borderRadius:L,borderWidth:B,isInteractive:Qe,isFocusable:!1,labelSkipWidth:oe,labelSkipHeight:X,margin:Se,width:o,height:s,innerWidth:Ze,innerHeight:nt,bars:je,legendData:ut,enableLabel:F,xScale:Lt,yScale:jt,tooltip:bt,getTooltipLabel:He,onClick:Ke,onMouseEnter:yt,onMouseLeave:kt,getColor:Kn}}),[L,B,Qe,oe,X,Se,o,s,Ze,nt,je,ut,F,Lt,jt,bt,He,Ke,yt,kt,Kn]),Hi=Ia(Xe),uo=d8(u,(t=f?.reverse)!=null&&t,k,I);(0,te.useEffect)((function(){if(J.current){J.current.width=Et*st,J.current.height=vt*st;var ie=J.current.getContext("2d");ie.scale(st,st),ie.fillStyle=ue.background,ie.fillRect(0,0,Et,vt),ie.translate(Se.left,Se.top),T.forEach((function(Te){Te==="grid"?typeof ue.grid.line.strokeWidth=="number"&&ue.grid.line.strokeWidth>0&&(ie.lineWidth=ue.grid.line.strokeWidth,ie.strokeStyle=ue.grid.line.stroke,S&&ed(ie,{width:Ze,height:nt,scale:Lt,axis:"x",values:R}),C&&ed(ie,{width:Ze,height:nt,scale:jt,axis:"y",values:O})):Te==="axes"?Nx(ie,{xScale:Lt,yScale:jt,width:Ze,height:nt,top:m,right:p,bottom:g,left:v,theme:ue}):Te==="bars"?(zn(ie,ue.text),Qn.forEach((function(pe){q(ie,fe({bar:pe,borderColor:Le(pe),borderRadius:L,borderWidth:B,label:Mn(pe.data),shouldRenderLabel:Re(pe),labelStyle:fe({},ue.labels.text,{fill:qe(pe)})},uo(pe.width,pe.height)))}))):Te==="legends"?ut.forEach((function(pe){var Dt=pe[0],Ne=pe[1];o8(ie,fe({},Dt,{data:Ne,containerWidth:Ze,containerHeight:nt,theme:ue}))})):Te==="annotations"?Q_(ie,{annotations:on,theme:ue}):Te==="totals"&&$n?(function(pe,Dt,Ne,Jn){Jn===void 0&&(Jn=We.layout),zn(pe,Ne.labels.text),pe.textBaseline=Jn==="vertical"?"alphabetic":"middle",pe.textAlign=Jn==="vertical"?"center":"start",Dt.forEach((function(Gi){Wn(pe,Ne.labels.text,Gi.formattedValue,Gi.x,Gi.y)}))})(ie,ht,ue,u):typeof Te=="function"&&Te(ie,rt)})),ie.save()}}),[g,v,p,m,Qn,L,B,on,S,C,Le,Mn,qe,R,O,l,s,nt,Ze,rt,T,u,ut,Se.left,Se.top,vt,Et,st,q,Lt,jt,Re,ue,o,ht,$n,Hi,uo]);var Zn=(0,te.useCallback)((function(ie){if(je&&J.current){var Te=hu(J.current,ie),pe=Te[0],Dt=Te[1],Ne=dd(je,Se,pe,Dt);Ne!==void 0?(Pr((0,te.createElement)(bt,fe({},Ne.data,{color:Ne.color,label:Ne.label,value:Number(Ne.data.value)})),ie),ie.type==="mouseenter"&&yt?.(Ne.data,ie)):It()}}),[It,Se,yt,je,Pr,bt]),Or=(0,te.useCallback)((function(ie){if(je&&J.current){It();var Te=hu(J.current,ie),pe=Te[0],Dt=Te[1],Ne=dd(je,Se,pe,Dt);Ne&&kt?.(Ne.data,ie)}}),[It,Se,kt,je]),Mu=(0,te.useCallback)((function(ie){if(je&&J.current){var Te=hu(J.current,ie),pe=Te[0],Dt=Te[1],Ne=dd(je,Se,pe,Dt);Ne!==void 0&&Ke?.(fe({},Ne.data,{color:Ne.color}),ie)}}),[Se,Ke,je]);return(0,ce.jsx)("canvas",{ref:R2(J,Vn),width:Et*st,height:vt*st,style:{width:Et,height:vt,cursor:Qe?"auto":"normal"},onMouseEnter:Qe?Zn:void 0,onMouseMove:Qe?Zn:void 0,onMouseLeave:Qe?Or:void 0,onClick:Qe?Mu:void 0,role:Gn})},eD=(0,te.forwardRef)((function(e,t){var n=e.isInteractive,r=e.renderWrapper,i=e.theme,a=Un(e,ZI);return(0,ce.jsx)(Bf,{isInteractive:n,renderWrapper:r,theme:i,animate:!1,children:(0,ce.jsx)(JI,fe({},a,{isInteractive:n,forwardedRef:t}))})})),tD=["defaultWidth","defaultHeight","onResize","debounceResize"],vH=(0,te.forwardRef)((function(e,t){var n=e.defaultWidth,r=e.defaultHeight,i=e.onResize,a=e.debounceResize,o=Un(e,tD);return(0,ce.jsx)(zf,{defaultWidth:n,defaultHeight:r,onResize:i,debounceResize:a,children:function(s){var l=s.width,u=s.height;return(0,ce.jsx)(io,fe({},o,{width:l,height:u,ref:t}))}})})),nD=["defaultWidth","defaultHeight","onResize","debounceResize"],xH=(0,te.forwardRef)((function(e,t){var n=e.defaultWidth,r=e.defaultHeight,i=e.onResize,a=e.debounceResize,o=Un(e,nD);return(0,ce.jsx)(zf,{defaultWidth:n,defaultHeight:r,onResize:i,debounceResize:a,children:function(s){var l=s.width,u=s.height;return(0,ce.jsx)(eD,fe({},o,{width:l,height:u,ref:t}))}})}));var he={color:{brand:{primary:{50:"#f0f4f1",100:"#dce5dc",200:"#c2d1c2",300:"#a8bda8",400:"#8ea98e",500:"#869978",600:"#67755b",700:"#4a5540",800:"#2d3525",900:"#1a1f16"},main:"#67755b","main-hover":"#4e5945",midnight:"#343633",pearl:"#fff6ed",dark:"#2d2d2d",peat:"#b4b897",egg:"#ede1d1"},neutral:{0:"#ffffff",50:"#fafafa",100:"#f5f5f6",200:"#e4e4e7",300:"#d1d5db",400:"#9ca3af",500:"#6b7280",600:"#4b5563",700:"#374151",800:"#1f2937",900:"#111827",950:"#0a0a0c"},status:{success:"#6b9b7a",warning:"#d4b76a",danger:"#e88a8a",info:"#7a9cbf","success-strong":"#8fc9a3","danger-strong":"#f0a0a0"},red:{100:"#fdebed",400:"#f66f78",900:"#4a1419",950:"#2e0d10"},accent:{pink:"#fa4b9a",cyan:"#19f9d8",orange:"#ffb86c"},enrichlayer:{cream:"#f3eee8","cold-blue":"#2a2e31"},page:{100:"#f5f5f5",200:"#eeeeee",300:"#e0e0e0",400:"#bdbdbd",500:"#9e9e9e",600:"#757575",700:"#616161",800:"#424242",900:"#282828"},ranger:{100:"#dce0d8",200:"#c2c9b8",300:"#a8b298",400:"#8d9c78",500:"#67755b",600:"#57634e",700:"#475240",800:"#373132",900:"#282224"},pine:{100:"#c8e6c6",200:"#ccd2c6",300:"#b2bca9",400:"#8eaa8c"},gray:{100:"#f7fafc",200:"#edf2f7",300:"#e2e8f0",400:"#cbd5e0",500:"#a0aec0",600:"#718096",700:"#4a5568",800:"#2d3748",900:"#1a202c"},grey:{50:"#f2f2f2",100:"#e6e6e6",200:"#cccccc",300:"#b3b3b3",400:"#999999",500:"#898989",600:"#666666",700:"#4d4d4d",800:"#3b3b3b",900:"#2d2d2d"},stone:{100:"#f5f5f4"},chart:{primary:"#98a68c",blue:"#7a9cbf",green:"#6b9b7a",red:"#e88a8a",amber:"#d4b76a",cyan:"#6bbfbf"},arc:{pine:"#98a68c",teal:"#7ca8b8",sand:"#b89a7c",steel:"#8c98a6",mauve:"#a68c98",sage:"#8ca698",plum:"#b87ca8","warm-gray":"#a6988c",seafoam:"#7cb8a8",lavender:"#988ca6",olive:"#a8b87c",blue:"#8ca6b8",terra:"#b88c7c",slate:"#7c98b8",taupe:"#a69c8c"},badge:{live:"#34d399","live-border":"#10b9814d","early-access":"#a78bfa","early-access-border":"#8b5cf64d",review:"#fbbf24","review-border":"#f59e0b4d"},"primary-var":{50:"#f3f3ff",100:"#e7e7ff",200:"#d2d2fe",300:"#bcbcfd",400:"#9b9bfc",500:"#7a7afb",600:"#5b5be6",700:"#4a4abf",800:"#393999",900:"#2f2f7c",950:"#1b1b48"},secondary:{50:"#fff3f9",100:"#ffe7f4",200:"#fed2e9",300:"#fdbcde",400:"#fc9bd0",500:"#fb7ac1",600:"#e65bad",700:"#bf4a8f",800:"#993972",900:"#7c2f5d",950:"#481b36"},semantic:{primary:"#869978","primary-foreground":"#111827",secondary:"#fa4b9a","secondary-foreground":"#111827",background:"#282828",foreground:"#ffffff",surface:"#2a2a2a","surface-variant":"#313131",border:"#4d4d4d",input:"#2d2d2d",ring:"#869978",muted:"#27272a","muted-foreground":"#a1a1aa",accent:"#343633","accent-foreground":"#ffffff",destructive:"#dc2626","destructive-foreground":"#ffffff","destructive-soft":"#2e0d10","destructive-soft-hover":"#4a1419","destructive-soft-foreground":"#f66f78","destructive-soft-border":"#f66f784d",success:"#6b9b7a",warning:"#d4b76a",info:"#7a9cbf",test:"#ef4444",card:"#313131","card-foreground":"#ffffff",popover:"#2a2a2a","popover-foreground":"#ffffff"}},font:{family:{sans:"'Inter', 'Helvetica Neue', system-ui, -apple-system, sans-serif",mono:"'Monaco', 'Menlo', 'Ubuntu Mono', monospace"},size:{xs:"0.75rem"},weight:{normal:400,medium:500,semibold:600,bold:700},semantic:{"family-base":"'Inter', 'Helvetica Neue', system-ui, -apple-system, sans-serif","family-mono":"'Monaco', 'Menlo', 'Ubuntu Mono', monospace","size-chart":"0.75rem"}},"line-height":{tight:1.25,normal:1.5,relaxed:1.75},space:{1:"0.25rem",2:"0.5rem",4:"1rem",6:"1.5rem",8:"2rem",16:"4rem",semantic:{xs:"0.25rem",sm:"0.5rem",md:"1rem",lg:"1.5rem",xl:"2rem","2xl":"4rem"}},radius:{sm:"0.125rem",md:"0.375rem",lg:"0.5rem",xl:"0.75rem",semantic:{default:"0.5rem"}}};function rD(e,t){if(!/^#[0-9a-f]{6}$/i.test(e))throw new Error(`Chart token must be a resolved six-digit hex colour, received: ${e}`);let n=Math.round(t*255).toString(16).padStart(2,"0");return`${e}${n}`}var jn=Object.freeze([he.color.chart.primary,he.color.chart.blue,he.color.chart.green,he.color.chart.red,he.color.chart.amber,he.color.chart.cyan]),_u=Object.freeze({ok:he.color.status.success,degraded:he.color.status.warning,broken:he.color.status.danger,unavailable:rD(he.color.semantic.foreground,.2)}),Yi={fill:he.color.semantic["muted-foreground"],fontFamily:he.font.semantic["family-base"],fontSize:he.font.semantic["size-chart"],fontWeight:he.font.weight.normal},iD={background:he.color.semantic.background,text:Yi,axis:{domain:{line:{stroke:he.color.semantic.border,strokeWidth:1}},ticks:{line:{stroke:he.color.semantic.border,strokeWidth:1},text:Yi},legend:{text:{...Yi,fill:he.color.semantic.foreground,fontWeight:he.font.weight.medium}}},grid:{line:{stroke:he.color.semantic.border,strokeWidth:1}},legends:{text:Yi,title:{text:{...Yi,fill:he.color.semantic.foreground,fontWeight:he.font.weight.medium}}},labels:{text:{...Yi,fill:he.color.semantic.foreground}},tooltip:{container:{background:he.color.semantic.popover,border:`1px solid ${he.color.semantic.border}`,borderRadius:he.radius.semantic.default,color:he.color.semantic["popover-foreground"],fontFamily:he.font.semantic["family-base"],fontSize:he.font.semantic["size-chart"]}}};function wu(){return iD}var Su={...wu(),background:"transparent"},Tu={animate:!1,isInteractive:!1,enableLabel:!1,axisTop:null,axisRight:null,axisLeft:null,axisBottom:null,enableGridX:!1,enableGridY:!1};var pd=W(Ye(),1),ao={left:38,right:1,top:8,bottom:8};function gd({width:e,height:t=92,samples:n,maximum:r,formatValue:i=s=>s.toLocaleString(void 0,{maximumFractionDigits:2}),color:a=jn[0],theme:o=Su}){if(e<=ao.left+ao.right||t<=ao.top+ao.bottom)return null;let s=-1,l=n.map(({day:c,value:h})=>{let m={day:c};return h!==null&&Number.isFinite(h)&&h>=0&&(m.value=h,s=Math.max(s,h)),m});if(s<0)return null;let u=r!==void 0&&Number.isFinite(r)&&r>0,f=u?r:s===0?1:"auto",d=u?[0,r/2,r]:3;return(0,pd.jsx)("div",{"aria-hidden":"true",children:(0,pd.jsx)(io,{...Tu,width:e,height:t,theme:o,data:l,keys:["value"],indexBy:"day",colors:[a],valueScale:{type:"linear",min:0,max:f,nice:!u,clamp:!0},margin:ao,axisLeft:{tickSize:0,tickPadding:4,tickValues:d,format:c=>i(Number(c))},padding:.25,enableGridY:!0,gridYValues:d,layers:["grid","axes","bars"]})})}var bd=W(Ye(),1);function yd({width:e,height:t=12,entries:n,theme:r=Su}){if(!(e>0&&t>0))return null;let i={},a={};for(let[s,l]of n.entries()){if(!Number.isFinite(l.value)||l.value<=0)continue;let u=`series${s}`;i[u]=l.value,a[u]=l.color??jn[s%jn.length]}let o=Object.keys(i);return o.length===0?null:(0,bd.jsx)("div",{"aria-hidden":"true",children:(0,bd.jsx)(io,{...Tu,width:e,height:t,theme:r,layout:"horizontal",data:[i],keys:o,indexBy:()=>"total",colors:({id:s})=>a[s],padding:0,layers:["bars"]})})}var Hn=(...e)=>e.filter(Boolean).join(" ");var Ar=W(Ye(),1),aD=({label:e,value:t,display:n,color:r="bg-chart-primary",height:i="h-2",labelWidth:a="w-20",displayWidth:o="w-8",className:s})=>(0,Ar.jsxs)("div",{className:Hn("flex items-center gap-3",s),children:[(0,Ar.jsx)("span",{className:Hn("text-sm text-foreground truncate",a),children:e}),(0,Ar.jsx)("div",{className:Hn("flex-1 bg-foreground/[0.06] overflow-hidden rounded-sm",i),children:(0,Ar.jsx)("div",{className:Hn("h-full rounded-sm",r),style:{width:`${t<=0?0:Math.max(1,t)}%`}})}),n&&(0,Ar.jsx)("span",{className:Hn("text-xs font-mono text-foreground/60 text-right",o),children:n})]}),b8=aD;var Ui=W(Ye(),1),oD=({items:e,className:t})=>(0,Ui.jsx)("div",{className:Hn("flex flex-wrap items-center gap-x-6 gap-y-3 text-sm",t),children:e.map(({label:n,value:r,title:i})=>(0,Ui.jsxs)("div",{className:"flex items-center gap-2",title:i,children:[(0,Ui.jsx)("span",{className:"text-foreground tabular-nums text-base font-inter",children:r}),(0,Ui.jsx)("span",{className:"text-foreground/70 text-[11px] font-retron uppercase tracking-wider",children:n})]},n))}),y8=oD;var Ie=W(Ye(),1),ku=wu(),v8={...ku.axis.ticks.text,fontFamily:"var(--el-font-ui)",fontSize:11,fill:"var(--neutral-11)"},x8={...ku,background:"transparent",text:v8,axis:{...ku.axis,ticks:{...ku.axis.ticks,text:v8}},grid:{line:{stroke:"var(--border)",strokeWidth:1}}},vd={primary:jn[0],info:jn[1],success:_u.ok,danger:_u.broken,warning:_u.degraded,neutral:"var(--neutral-8)"};function _8(){let[e,t]=(0,oo.useState)(null),[n,r]=(0,oo.useState)(0);return(0,oo.useEffect)(()=>{if(!e)return;let i=()=>r(Math.max(0,Math.floor(e.getBoundingClientRect().width)));if(i(),typeof window.ResizeObserver!="function")return window.addEventListener("resize",i),()=>window.removeEventListener("resize",i);let a=new window.ResizeObserver(i);return a.observe(e),()=>a.disconnect()},[e]),[t,n]}function sD({title:e,entries:t,compact:n=!1}){let[r,i]=_8(),o=t.filter(s=>Number.isFinite(s.value)&&s.value>=0).map(s=>({...s,color:vd[s.tone]||vd.primary}));return(0,Ie.jsxs)("figure",{className:n?"el-chart-compact":"el-operator-chart","aria-label":n?void 0:e,"aria-hidden":n||void 0,children:[!n&&(0,Ie.jsx)("figcaption",{"data-el-section-title":"",children:e}),(0,Ie.jsx)("div",{className:"el-chart-plot",ref:r,"aria-hidden":"true",children:(0,Ie.jsx)(yd,{width:i,entries:o,theme:x8})}),!n&&(0,Ie.jsx)("ul",{className:"el-chart-key",children:o.map(s=>(0,Ie.jsxs)("li",{children:[(0,Ie.jsx)("i",{"aria-hidden":"true",style:{backgroundColor:s.color}}),(0,Ie.jsx)("span",{children:s.label})," ",(0,Ie.jsx)("strong",{children:s.value.toLocaleString()})]},s.label))})]})}function uD({title:e,samples:t,unit:n,maximum:r}){let[i,a]=_8(),o=t.filter(l=>Number.isFinite(l.value)&&l.value>=0);if(o.length<2)return null;let s=o[o.length-1];return(0,Ie.jsxs)("figure",{className:"el-operator-chart el-chart-history","aria-label":e,children:[(0,Ie.jsx)("figcaption",{"data-el-section-title":"",children:e}),(0,Ie.jsxs)("div",{className:"el-chart-reading",children:[(0,Ie.jsxs)("strong",{children:[s.value.toLocaleString(void 0,{maximumFractionDigits:2}),n]}),(0,Ie.jsxs)("span",{children:[s.day," UTC"]})]}),(0,Ie.jsx)("div",{className:"el-chart-plot",ref:i,"aria-hidden":"true",children:(0,Ie.jsx)(gd,{width:a,samples:t,maximum:r,theme:x8,color:vd.primary,formatValue:l=>n==="%"?l+"%":l.toLocaleString(void 0,{maximumFractionDigits:2})})}),(0,Ie.jsxs)("div",{className:"el-chart-range",children:[(0,Ie.jsx)("span",{children:t[0].day}),(0,Ie.jsx)("span",{children:t[t.length-1].day})]})]})}return R8(lD);})();

return chartComponents;
}
// END GENERATED OPERATOR CHARTS

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const { Distribution, DailyBars, ProgressBar, StatRow } = createOperatorCharts(ctx.react);
  const React = ctx.react;
  const h = (type, props, ...children) => {
    const element = React.createElement(type, props, ...children);
    if (["input", "textarea", "select"].includes(type) && props?.["aria-label"] && props.type !== "checkbox") {
      return React.createElement("label", { className: "el-deck-field", key: props.key }, React.createElement("span", null, props["aria-label"], props.required ? " (required)" : ""), element);
    }
    return element;
  };
  const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React;
  const sheet = document.createElement("style");
  sheet.textContent = DECK_CSS + BUZZ_COMPONENT_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const host = ctx.host;
  const controller = createDeckController(host);
  ctx.effect?.(() => () => controller.close());
  const formatNumber = (value) => number(value) === null ? "—" : new Intl.NumberFormat().format(value);
  const formatTime = (value) => {
    const date = typeof value === "number" ? new Date(value) : new Date(String(value ?? ""));
    return Number.isNaN(date.getTime()) ? "unknown time" : date.toLocaleString();
  };
  let lastTopic = ctx.relay ? "work" : "usage";
  const formatDuration = (value) => number(value) === null ? "unknown" : value < 60_000 ? `${Math.round(value / 1000)}s` : `${(value / 60_000).toFixed(1)}m`;

  function IssueLink({ issue }) {
    const [fallback, setFallback] = useState(false);
    if (typeof issue !== "string" || !ISSUE_ID.test(issue)) return issue ?? "—";
    const href = `https://linear.app/verticalint/issue/${issue}`;
    return h("a", { href, target: "_blank", rel: "noreferrer", "data-issue": "", title: fallback ? "Open in Linear website" : "Open issue in Linear", onClick: async (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || fallback) return;
      const target = issueNavigationTarget(issue, ctx.relay?.snapshot?.());
      if (!target || !ctx.navigation?.open) return;
      event.preventDefault();
      try { const result = await ctx.navigation.open(target); if (result?.status !== "opened") setFallback(true); }
      catch { setFallback(true); }
    } }, issue, fallback ? " · open website" : "");
  }
  // Render the supported Markdown as React text nodes. Links are opt-in HTTP(S); source HTML stays inert.
  function inlineMarkdown(value, plain = false) {
    const parts = value.split(/(`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|\*\*(?=\S)[^*\n]+?\*\*|(?<!\w)__(?=\S)[^_\n]+?__(?!\w)|(?<![\w*])\*(?=\S)[^*\n]+?\*(?![\w*])|(?<![\w_])_(?=\S)[^_\n]+?_(?![\w_]))/g);
    const result = parts.map((part, key) => {
      if (key % 2 === 0) return part;
      if (part.startsWith("`")) return plain ? part.slice(1, -1) : h("code", { key }, part.slice(1, -1));
      if (part.startsWith("[")) {
        const [, label, url] = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part);
        if (plain) return inlineMarkdown(label, true);
        return /^https?:\/\//i.test(url) ? h("a", { key, href: url, target: "_blank", rel: "noopener noreferrer" }, inlineMarkdown(label)) : part;
      }
      const strong = part.startsWith("**") || part.startsWith("__");
      const inner = inlineMarkdown(part.slice(strong ? 2 : 1, strong ? -2 : -1), plain);
      return plain ? inner : h(strong ? "strong" : "em", { key }, inner);
    });
    return plain ? result.join("") : result;
  }

  function markdownBlocks(source) {
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const fence = /^ {0,3}(`{3,}|~{3,})/;
    const heading = /^(#{1,6})\s+(.+)$/;
    const listItem = /^(?:[-*+] |\d+\. )/;
    const blocks = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i++];
      if (!line.trim()) continue;
      const opener = fence.exec(line);
      if (opener) {
        const code = [];
        const closes = (candidate) => {
          const end = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(candidate);
          return end && end[1][0] === opener[1][0] && end[1].length >= opener[1].length;
        };
        while (i < lines.length && !closes(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        blocks.push({ type: "code", value: code.join("\n") });
      } else if (heading.test(line)) {
        const [, marks, value] = heading.exec(line);
        blocks.push({ type: "heading", depth: marks.length, value });
      } else if (listItem.test(line)) {
        const ordered = /^\d/.test(line);
        const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
        const items = [line.replace(pattern, "$1")];
        while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, "$1"));
        blocks.push({ type: "list", ordered, items });
      } else {
        const paragraph = [line];
        while (i < lines.length && lines[i].trim() && !heading.test(lines[i]) && !fence.test(lines[i]) && !listItem.test(lines[i])) paragraph.push(lines[i++]);
        blocks.push({ type: "paragraph", value: paragraph.join("\n") });
      }
    }
    return blocks;
  }

  function renderMarkdownBlock(block, key, props = {}) {
    if (block.type === "code") return h("pre", { key }, h("code", null, block.value));
    if (block.type === "heading") return h(`h${Math.min(block.depth + 1, 6)}`, { key, ...props }, inlineMarkdown(block.value));
    if (block.type === "list") return h(block.ordered ? "ol" : "ul", { key }, block.items.map((item, i) => h("li", { key: i }, inlineMarkdown(item))));
    return h("p", { key }, inlineMarkdown(block.value));
  }

  function RichText({ text }) {
    return h("div", { className: "el-deck-rich-text" }, markdownBlocks(String(text ?? "").slice(0, 200_000)).map((block, i) => renderMarkdownBlock(block, i)));
  }

  function CatalogManual({ manual, description }) {
    const id = React.useId();
    const [sourceOpen, setSourceOpen] = useState(false);
    const source = typeof manual.body === "string" ? manual.body : "";
    const { intro, sections } = useMemo(() => {
      const intro = [], sections = [];
      const blocks = markdownBlocks(source.slice(0, 200_000));
      if (blocks[0]?.type === "heading" && blocks[0].depth === 1 && inlineMarkdown(blocks[0].value, true).trim().toLowerCase() === manual.name.toLowerCase()) blocks.shift();
      let current = intro;
      for (const block of blocks) {
        if (block.type === "heading" && block.depth <= 2) {
          const name = inlineMarkdown(block.value, true).trim();
          const section = { heading: block, name, anchor: `${id}-section-${sections.length}`, body: [] };
          sections.push(section);
          current = section.body;
        } else current.push(block);
      }
      return { intro, sections };
    }, [source, manual.name, id]);
    if (!source.trim()) return h("p", null, "No manual content was provided.");
    const find = (title) => sections.find((section) => section.heading.depth === 2 && section.name.toLowerCase() === title);
    const commands = manual.kind === "cli" && find("commands");
    const contributor = [], reference = [];
    for (const section of sections) {
      if (section === commands) continue;
      const name = section.name.toLowerCase();
      const first = section.body[0]?.value ?? "";
      const scaffold = manual.name === "el-ask" && ((name === "auth" && first.startsWith("The starter scaffold does not wire up auth.")) ||
        (name === "output" && first.startsWith("Output helpers come from the shared ")));
      if (commands && (["development", "publishing", "contributing", "contributor notes"].includes(name) || scaffold)) contributor.push(section);
      else reference.push(section);
    }
    // This contributor paragraph is embedded inside the stock el-ask Commands section.
    // Keep unrecognized paragraphs and all code blocks in their original section.
    const isScaffoldNote = (block) => manual.name === "el-ask" && block.type === "paragraph" && block.value.startsWith("Add new subcommands under `src/commands/` using the `setup<Name>Command(program)` pattern.");
    const commandNotes = commands ? commands.body.filter(isScaffoldNote) : [];
    const renderSection = (section, blocks = section.body) => h("section", { key: section.anchor },
      renderMarkdownBlock(section.heading, "heading", { id: section.anchor, tabIndex: -1 }),
      blocks.map((block, i) => renderMarkdownBlock(block, i)));
    const jump = (section, label) => h("a", { href: `#${section.anchor}`, onClick: (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const target = event.currentTarget.ownerDocument.getElementById(section.anchor);
      target?.focus();
      target?.scrollIntoView?.({ block: "start" });
    } }, label);
    const scope = find("scope"), when = find("when to use"), outside = find("when not to use");
    const diff = find("mode: code diff"), plan = find("mode: implementation plan");
    const firstSentence = (value) => value?.trim().split(/(?<=[.!?])\s+/)[0];
    const reportedFields = (section) => {
      const index = section.body.findIndex((block) => block.type === "paragraph" && block.value.trim().toLowerCase() === "for each finding:");
      const fields = index >= 0 && section.body[index + 1];
      return fields?.type === "list" ? fields.items.map((item) => /^\*\*([^*]+)\*\*/.exec(item)?.[1]).filter(Boolean).join(", ") : "";
    };
    return h("div", { className: "el-deck-rich-text" },
      manual.kind === "skill" && when && outside ? h("section", { "aria-label": "Skill scope and routing" },
        description ? h("p", null, inlineMarkdown(firstSentence(description))) : null,
        outside.body[0]?.type === "list" ? h("p", null, inlineMarkdown(firstSentence(outside.body[0].items[0]))) : null,
        h("nav", { className: "el-deck-row-actions", "aria-label": "Skill guidance" }, scope ? jump(scope, "Scope") : null, jump(when, "When to use"), jump(outside, "When not to use"))) : null,
      manual.kind === "agent" && diff && plan ? h("section", { "aria-label": "Choose a review mode" },
        h("p", null, "Choose the input you have to see what the reviewer inspects and what each finding returns."),
        h("ul", null, [[diff, "Code diff"], [plan, "Implementation plan"]].map(([section, label]) => {
          const fields = reportedFields(section);
          return h("li", { key: section.anchor }, jump(section, label), fields ? h("span", { className: "el-deck-meta" }, ` · Returns ${fields}`) : null);
        }))) : null,
      intro.map((block, i) => renderMarkdownBlock(block, i)),
      commands ? renderSection(commands, commands.body.filter((block) => !isScaffoldNote(block))) : null,
      reference.map((section) => renderSection(section)),
      contributor.length || commandNotes.length ? h("details", null, h("summary", null, "Contributor notes"),
        commandNotes.map((block, i) => renderMarkdownBlock(block, i)), contributor.map((section) => renderSection(section))) : null,
      source.length > 200_000 ? h("p", { className: "el-deck-meta" }, "The formatted preview shows the first 200,000 characters. Open Original Markdown for the complete manual.") : null,
      h("details", { onToggle: (event) => setSourceOpen(event.currentTarget.open) }, h("summary", null, "Original Markdown"),
        sourceOpen ? h("pre", null, h("code", null, source)) : null));
  }

  function Status({ label, tone = "neutral" }) {
    return h("span", { className: "el-deck-status", "data-tone": tone }, label);
  }

  function Notice({ title, children, tone = "neutral" }) {
    return h("div", { className: "el-deck-notice", "data-tone": tone, role: tone === "danger" ? "alert" : "status" },
      h("strong", null, title), children ? h("div", { className: "el-deck-notice-body" }, children) : null);
  }

  function Table({ label, columns, children, groups, className = "", responsiveRows = false }) {
    const alignRow = (row) => {
      if (!React.isValidElement(row)) return row;
      if (row.type === React.Fragment) return React.cloneElement(row, {}, React.Children.map(row.props.children, alignRow));
      if (row.type !== "tr") return row;
      return React.cloneElement(row, {}, React.Children.toArray(row.props.children).map((cell, index) => {
        if (!React.isValidElement(cell)) return cell;
        const column = columns[index];
        const caption = typeof column === "string" ? column : column?.label;
        const labelled = responsiveRows && index > 0 && cell.props.children != null && !cell.props.colSpan && caption;
        return React.cloneElement(cell, { "data-numeric": column?.numeric ? "" : undefined },
          labelled && h("span", { className: "el-cell-caption", "aria-hidden": true, "data-label": caption }), cell.props.children);
      }));
    };
    return h("div", { className: `el-deck-table-wrap ${className}`.trimEnd(), "data-record-rows": responsiveRows ? "" : undefined, role: "region", "aria-label": label, tabIndex: 0 },
      h("table", { className: "el-deck-table", "data-el-data-table": "", "aria-label": label },
        h("thead", null, h("tr", null, columns.map((column) => {
          const name = typeof column === "string" ? column : column.label;
          return h("th", { key: name, scope: "col", "data-numeric": column.numeric ? "" : undefined }, name);
        }))),
        groups ? groups.map((group) => h("tbody", { key: group.id },
          h("tr", null, h("th", { className: "el-deck-group-label", scope: "rowgroup", colSpan: columns.length }, group.label)),
          React.Children.map(group.rows, alignRow)))
          : h("tbody", null, React.Children.map(children, alignRow))));
  }

  function Filter({ value, onChange, label, placeholder = "Search loaded results…" }) {
    return h("input", { type: "search", "aria-label": label, placeholder, value, onInput: (event) => onChange(event.target.value) });
  }
  const matches = (value, query) => JSON.stringify(value).toLowerCase().includes(query.trim().toLowerCase());

  function stateLabel(value) {
    const label = text(value, 100)?.trim().replace(/[-_]+/g, " ");
    return label ? label[0].toUpperCase() + label.slice(1) : "Unknown";
  }
  function distributionByState(rows, pick) {
    const counts = new Map();
    for (const row of rows) {
      const label = stateLabel(pick(row));
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const tones = { Success: "success", Passed: "success", Completed: "success", Running: "info",
      Failed: "danger", Blocked: "warning", Waiting: "warning", "Safety hold": "warning", Pending: "warning" };
    return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value, tone: tones[label] ?? "neutral" }));
  }
  function Time({ value }) { return h("time", { title: formatTime(value) }, relativeTime(value)); }
  function Unavailable({ data, label }) { return data.available === false ? h("p", { role: "status", className: "el-deck-meta" }, `${label} could not be measured. Refresh to retry; missing data is not zero.`) : null; }
  function Output({ value, label = "Result", expanded = true }) {
    let formatted = String(value ?? "");
    try { formatted = JSON.stringify(JSON.parse(formatted), null, 2); } catch { /* Text output keeps original line structure. */ }
    return h("details", { open: expanded }, h("summary", null, label), h("pre", null, h("code", null, formatted)));
  }
  function Window({ window }) {
    const percent = number(window.usedPercent);
    return h("div", { className: "el-deck-window" },
      h("span", null, window.label),
      percent === null ? h("span", { className: "el-deck-meta" }, "No measurement") : h("progress", { max: 100, value: Math.max(0, Math.min(100, percent)), "data-risk": percent >= 80 ? "high" : "normal", "aria-label": `${window.label} used` }),
      h("span", { className: "el-deck-meta" }, percent === null ? "—" : `${percent.toFixed(percent % 1 ? 1 : 0)}%${window.resetsAt ? ` · resets ${formatTime(window.resetsAt)}` : ""}`));
  }

  function Account({ account, operation, onConnect }) {
    const connectable = account.state === "auth-required" || account.state === "auth-expired";
    return h("article", { className: "el-deck-account", "data-state": account.state },
      h("div", { className: "el-deck-account-head" },
        h("div", null, h("strong", null, account.label), h("div", { className: "el-deck-meta" }, `${account.provider}${account.plan ? ` · ${account.plan}` : ""}`)),
        h(Status, { label: account.state.replaceAll("-", " "), tone: account.state === "available" ? "positive" : "warning" })),
      account.detail ? h("p", { className: "el-deck-meta" }, account.detail) : null,
      account.windows.map((window) => h(Window, { key: window.id, window })),
      account.creditBalances.map((balance) => h("p", { key: balance.currency },
        h("strong", null, `${balance.total} ${balance.currency}`),
        h("span", { className: "el-deck-meta" }, ` credit balance${balance.granted ? ` · ${balance.granted} granted` : ""}${balance.purchased ? ` · ${balance.purchased} purchased` : ""}`))),
      account.resetCredits ? h("div", null, h("p", null, `${formatNumber(account.resetCredits.available)} reset credits`),
        account.resetCredits.history.map((event) => h("div", { key: event.id, className: "el-deck-meta" }, `${event.summary}${event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""}`))) : null,
      account.ledger ? h("div", null,
        h("strong", null, "Pi ledger"),
        h("p", { className: "el-deck-meta" }, `Today: ${formatNumber(account.ledger.today.calls)} calls · ${formatNumber(account.ledger.today.ctx)} context · ${formatNumber(account.ledger.today.output)} output tokens`),
        h("p", { className: "el-deck-meta" }, `7 days: ${formatNumber(account.ledger.d7.calls)} calls · ${formatNumber(account.ledger.d7.ctx)} context · ${formatNumber(account.ledger.d7.output)} output tokens`),
        account.ledger.exhausted ? h("p", { role: "alert" }, `Quota exhausted ${formatTime(account.ledger.exhausted.at)} · ${account.ledger.exhausted.trigger ?? "provider refusal"}`) : null,
        account.ledger.lastAt ? h("p", { className: "el-deck-meta" }, `Last activity ${formatTime(account.ledger.lastAt)}`) : null) : null,
      !account.windows.length && !account.creditBalances.length && !account.ledger ? h("p", { className: "el-deck-meta" }, "No usage measurement is available for this account.") : null,
      connectable ? h("div", { className: "el-deck-row-actions" }, h("button", {
        type: "button", disabled: operation?.busy,
        onClick: () => onConnect(account),
      }, operation?.busy && operation.id === account.id ? "Connecting…" : "Connect account")) : null,
      null);
  }

  // Only fresh, account-wide measurements can establish usable account capacity.
  function capacityReading(account, now) {
    const lastRead = Date.parse(account.lastSuccessAt);
    const hasReading = Number.isFinite(lastRead);
    const stale = account.stale || account.status === "stale" || (hasReading && now - lastRead > 7200000);
    const accountWindows = account.windows.filter((window) => window.scope === "account" && !window.model);
    const ended = (window) => window.resetsAt && Date.parse(window.resetsAt) <= now;
    const current = accountWindows.filter((window) => window.usedPercent !== null && !ended(window));
    const limiting = current.reduce((highest, next) => !highest || next.usedPercent > highest.usedPercent ? next : highest, null);
    const reporting = ["reporting", "available", "ok", "ready"].includes(account.status);
    const providerLimit = ["quota-exhausted", "credits-exhausted", "rate-limited"].includes(account.status);
    const elapsed = accountWindows.some(ended);
    let bucket = "other";
    if (!stale) {
      if (providerLimit || (reporting && hasReading && limiting?.usedPercent === 100)) bucket = "limit";
      else if (reporting && hasReading && current.length && current.length === accountWindows.length) bucket = "capacity";
    }
    return { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting };
  }

  const capacityBuckets = [
    { key: "capacity", label: "With capacity", action: "Filter to accounts with capacity" },
    { key: "limit", label: "At limit", action: "Filter to accounts at limit" },
    { key: "other", label: "Other readings", action: "Filter to other account readings" },
  ];
  const remainingLabel = (window) => `${Number((100 - window.usedPercent).toFixed(1))}% left`;

  function capacityArrow(disclosure = false) {
    return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
      strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
      className: disclosure ? "el-cap-chevron" : "el-cap-link-arrow" },
      h("path", { d: disclosure ? "m9 5 7 7-7 7" : "M4 12h16m-7-7 7 7-7 7" }));
  }

  function CapacityAccount({ reading, now }) {
    const { account, limiting, bucket, stale, elapsed, providerLimit, hasReading, reporting } = reading;
    const showMeasurement = limiting && bucket !== "other" && !providerLimit;
    const reason = stale ? "Stale reading" : !reporting ? stateLabel(account.status)
      : elapsed ? "Awaiting reading" : account.creditBalances.length ? "Credit balance"
      : !hasReading ? "No reading" : limiting ? "Partial reading" : "Quota unknown";
    const provider = stateLabel(account.provider);
    const identity = [!account.label.toLowerCase().includes(account.provider.toLowerCase()) ? provider : null, account.email || "Email unavailable"].filter(Boolean).join(" · ");
    return h("details", { className: "el-cap-account", "data-capacity": bucket },
      h("summary", null,
        h("span", { className: "el-cap-identity" }, h("strong", null, account.label), h("small", null, identity)),
        h("span", { className: "el-cap-reading" },
          h("strong", null, showMeasurement ? remainingLabel(limiting) : reason),
          showMeasurement ? h("span", { className: "el-cap-row-bar", "aria-hidden": true },
            h(ProgressBar, { value: 100 - limiting.usedPercent, label: null, className: "el-chart-progress" })) : null,
          h("small", null, showMeasurement ? limiting.label : bucket === "limit" ? "Provider limit" : "Account reading")),
        h("span", { className: "el-cap-reset", title: limiting?.resetsAt ? formatTime(limiting.resetsAt) : undefined },
          limiting?.resetsAt ? resetCountdown(limiting.resetsAt, now) : "Reset time unknown"),
        capacityArrow(true)),
      h("div", { className: "el-cap-detail" },
        h("p", { className: "el-deck-meta" }, [provider, account.plan, stateLabel(account.status),
          account.lastSuccessAt ? `${stale ? "Stale · last known reading" : "Last reading"} ${relativeTime(account.lastSuccessAt, now)}` : "No usage reading yet"].filter(Boolean).join(" · ")),
        account.windows.map((window) => h("div", { key: window.id, className: "el-cap-window" },
          h("span", null, window.label, h("small", null, window.model || (window.scope === "account" ? "Shared account quota" : "Scope unknown"))),
          window.usedPercent === null ? h("span", { className: "el-deck-meta" }, "Remaining unknown") : h("div", { className: "el-cap-measure" },
            h("progress", { max: 100, value: 100 - window.usedPercent, "aria-label": `${account.label} ${window.label} remaining` }), h("span", null, remainingLabel(window))),
          h("span", { className: "el-deck-meta", title: window.resetsAt ? formatTime(window.resetsAt) : undefined }, resetCountdown(window.resetsAt, now)))),
        account.creditBalances.map((balance) => h("p", { key: balance.currency },
          h("strong", null, balance.total === null ? `Unknown ${balance.currency} credit balance` : `${balance.total} ${balance.currency} credit balance`),
          h("span", { className: "el-deck-meta" }, `${balance.granted !== null ? ` · ${balance.granted} granted` : ""}${balance.purchased !== null ? ` · ${balance.purchased} purchased` : ""}`))),
        account.resetCredits ? h("div", null,
          h("p", null, account.resetCredits.available === null ? "Reset credits unknown" : `${account.resetCredits.available} reset credits`),
          account.resetCredits.history.map((event) => h("p", { key: event.id, className: "el-deck-meta" }, event.summary, event.usedAt ? ` · ${formatTime(event.usedAt)}` : ""))) : null));
  }

  function Capacity({ value, access, operation, onSignIn, feedback }) {
    const capacity = useMemo(() => access?.mode === "unavailable" ? null : capacityProjection(value), [value, access?.mode]);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(() => new Date());
    const [filterBucket, setFilterBucket] = useState(null);
    const [now, setNow] = useState(Date.now);
    const calendarHeading = useRef(null);
    const accountsId = React.useId();
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
    const interactive = access?.mode === "interactive" && capacity !== null;
    const scopeLabel = interactive ? "Your private and shared accounts" : access?.mode === "shared" && capacity ? "Shared accounts" : capacity ? "Account scope not reported" : "Account access unavailable";
    const signIn = access?.canSignIn === true ? h("button", { type: "button", disabled: operation?.busy, onClick: onSignIn },
      operation?.busy && operation.id === "capacity-login" ? "Signing in…" : interactive ? "Sign in again" : "Sign in to view your accounts") : null;
    if (!capacity) return h(React.Fragment, null,
      h(Notice, { title: scopeLabel, tone: "warning" },
        h("p", null, access?.canSignIn === true
          ? "Model capacity is unavailable. Sign in to restore access, or refresh to retry the read."
          : "Model capacity is unavailable. Refresh to retry the Control Panel connection."),
        signIn),
      feedback?.("capacity-login"));

    const readings = capacity.accounts.map((account) => capacityReading(account, now));
    const counts = Object.fromEntries(capacityBuckets.map(({ key }) => [key, readings.filter((row) => row.bucket === key).length]));
    const queryText = query.trim().toLowerCase();
    const bucketOrder = { capacity: 0, limit: 1, other: 2 };
    const nextReset = (row) => Date.parse(row.limiting?.resetsAt) || Number.MAX_SAFE_INTEGER;
    const accounts = readings.filter(({ account, bucket }) => (!filterBucket || filterBucket === bucket) &&
      `${account.label} ${account.email || ""} ${account.provider} ${account.plan || ""} ${account.status}`.toLowerCase().includes(queryText))
      .sort((a, b) => {
        if (a.bucket !== b.bucket) return bucketOrder[a.bucket] - bucketOrder[b.bucket];
        if (a.bucket === "capacity") return a.limiting.usedPercent - b.limiting.usedPercent;
        return a.bucket === "limit" ? nextReset(a) - nextReset(b) : 0;
      });
    const averages = queryText || filterBucket ? [] : capacity.averages.filter((row) => Date.parse(row.validUntil) > now);
    const accountById = new Map(accounts.map((row) => [row.account.id, row]));
    const events = capacity.resetEvents.filter((event) => accountById.has(event.accountId));
    const upcoming = events.filter((event) => Date.parse(event.resetsAt) > now && !event.stale && !accountById.get(event.accountId).stale)
      .sort((a, b) => Date.parse(a.resetsAt) - Date.parse(b.resetsAt)).slice(0, 3);
    const days = calendarDays(selected);
    const weekKeys = new Set(days.week.map(dayKey));
    const weekEvents = events.filter((event) => weekKeys.has(dayKey(new Date(event.resetsAt))));
    const choose = (date) => setSelected(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12));
    const dateButton = (date, prefix) => {
      const key = dayKey(date), count = events.filter((event) => dayKey(new Date(event.resetsAt)) === key).length;
      const resets = `${count} ${count === 1 ? "reset" : "resets"}`;
      return h("button", { key, type: "button", "data-date": `${prefix}-${key}`, "data-outside": date.getMonth() !== selected.getMonth(),
        "aria-label": `${date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}, ${count ? resets : "no known resets"}`,
        "aria-pressed": key === dayKey(selected), tabIndex: key === dayKey(selected) ? 0 : -1, onClick: () => choose(date),
        onKeyDown: (event) => {
          const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
          if (!(event.key in offsets)) return;
          event.preventDefault(); const next = shiftDay(date, offsets[event.key]); choose(next);
          const section = event.currentTarget.closest("section");
          setTimeout(() => section?.querySelector(`[data-date="${prefix}-${dayKey(next)}"]`)?.focus(), 0);
        },
      }, date.getDate(), count ? h("small", { "aria-hidden": true }, resets) : null);
    };
    return h("div", { className: "el-capacity" },
      capacity.rolloutPending ? h(Notice, { title: "Account monitoring is being prepared" }, "Control Panel has not published readings yet.") : null,
      capacity.accounts.length ? h("div", { className: "el-cap-overview" },
        h("section", { "aria-label": "Account capacity" },
          h("h2", { "data-el-section-title": "" }, "Account capacity"),
          h("div", { className: "el-cap-counts" }, capacityBuckets.filter(({ key }) => key !== "other" || counts.other || filterBucket === key).map(({ key, label, action }) =>
            h("button", { key, type: "button", "data-capacity": key, "aria-label": action, "aria-controls": accountsId, "aria-description": `${counts[key]} ${counts[key] === 1 ? "account" : "accounts"}`, "aria-pressed": filterBucket === key,
              onClick: () => setFilterBucket((current) => current === key ? null : key) },
              h("strong", null, counts[key]), h("span", null, label)))),
          h(Distribution, { compact: true, title: "Account capacity", entries: capacityBuckets.map(({ key, label }) => ({
            label, value: counts[key], tone: { capacity: "primary", limit: "danger", other: "neutral" }[key],
          })) })),
        h("section", { className: "el-cap-upcoming", "aria-label": "Upcoming resets" }, h("h2", { "data-el-section-title": "" }, "Upcoming resets"),
          upcoming.length ? h("ol", null, upcoming.map((event) => {
            const name = accountById.get(event.accountId).account.label;
            return h("li", { key: event.id }, h("button", { type: "button", title: formatTime(event.resetsAt),
              "aria-label": `Show ${name} ${event.label} reset in calendar`,
              onClick: () => { choose(new Date(event.resetsAt)); calendarHeading.current?.focus(); } },
              h("span", { className: "el-cap-event-time" }, resetCountdown(event.resetsAt, now).replace(/^Resets in /, "")),
              h("span", { className: "el-cap-event-name" }, name, h("small", null, event.label)),
              capacityArrow()));
          })) : h("p", { className: "el-deck-meta" }, "No upcoming resets reported for these accounts."))) : null,
      h("section", { id: accountsId, className: "el-cap-inventory", "aria-label": "Accounts" },
        h("div", { className: "el-cap-list-head" },
          h("div", null, h("h2", { "data-el-section-title": "" }, "Accounts"), h("span", { className: "el-cap-total", role: "status" },
            filterBucket || queryText ? `${accounts.length} of ${capacity.accounts.length}` : capacity.accounts.length),
            filterBucket || queryText ? h("button", { className: "el-cap-clear", type: "button", onClick: () => { setFilterBucket(null); setQuery(""); } }, "Clear filters") : null),
          h(Filter, { value: query, onChange: setQuery, label: "Filter usage accounts", placeholder: "Name, email, provider or status" })),
        accounts.length ? h("div", { className: "el-cap-columns", "aria-hidden": true }, h("span", null, "Account"), h("span", null, "Remaining quota"), h("span", null, "Window reset")) : null,
        accounts.map((reading) => h(CapacityAccount, { key: reading.account.id, reading, now })),
        accounts.length ? null : h("p", { role: "status" }, capacity.accounts.length ? "No accounts match this filter." : "No accounts are available.")),
      h("details", { className: "el-cap-scope" }, h("summary", null, scopeLabel),
        !interactive ? h("p", { className: "el-deck-meta" }, access?.canSignIn === true
          ? "Private accounts require your browser sign-in." : "Private accounts require your browser sign-in in Control Panel.") : null,
        h("div", { className: "el-deck-row-actions" }, signIn, h("a", { href: "https://cp.enrichlayer.com/model-capacity", target: "_blank", rel: "noreferrer" }, "Manage registration in Control Panel"))),
      feedback?.("capacity-login"),
      averages.length ? h("section", { className: "el-deck-section", "aria-label": "Comparable account averages" },
        h("h2", { "data-el-section-title": "" }, "Comparable account averages"),
        h("p", { className: "el-deck-meta" }, "Average remaining quota across comparable accounts, as reported by Control Panel. Limits are per account."),
        averages.map((row) => h("div", { key: row.id, className: "el-deck-window" },
          h("span", null, `${row.provider} · ${row.plan} · ${row.label}`),
          h("progress", { max: 100, value: row.remainingPercent, "aria-label": `${row.provider} ${row.plan} ${row.label} average remaining` }),
          h("span", { className: "el-deck-meta" }, `${Number(row.remainingPercent.toFixed(1))}% left · ${row.sampleSize} accounts`)))) : null,
      !events.length ? h("section", { className: "el-deck-section", "aria-label": "Reset calendar" },
        h("h2", { "data-el-section-title": "" }, "Reset calendar"), h("p", { className: "el-deck-meta" }, "No reset times are available for these accounts."))
      : h("section", { className: "el-deck-section", "aria-label": "Reset calendar" }, h("h2", { ref: calendarHeading, tabIndex: -1, "data-el-section-title": "" }, "Reset calendar"),
        h("p", { className: "el-deck-meta", "aria-live": "polite" }, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()} · ${Intl.DateTimeFormat().resolvedOptions().timeZone} · Selected ${selected.toLocaleDateString()}`),
        h("div", { className: "el-deck-toolbar" }, h("button", { onClick: () => choose(shiftDay(selected, -7)) }, "Previous week"), h("button", { onClick: () => choose(new Date()) }, "Today"), h("button", { onClick: () => choose(shiftDay(selected, 7)) }, "Next week")),
        h("div", { className: "el-capacity-calendar" }, h("div", null,
          h("div", { className: "el-deck-toolbar" }, h("button", { "aria-label": "Previous month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() - 1, 1, 12)) }, "Previous"),
            h("strong", { "aria-live": "polite" }, selected.toLocaleDateString(undefined, { month: "long", year: "numeric" })),
            h("button", { "aria-label": "Next month", onClick: () => choose(new Date(selected.getFullYear(), selected.getMonth() + 1, 1, 12)) }, "Next")),
          h("div", { className: "el-capacity-weekdays", "aria-hidden": true }, ["M", "T", "W", "T", "F", "S", "S"].map((day, index) => h("span", { key: index }, day))),
          h("div", { className: "el-capacity-days", "aria-label": "Monthly minimap" }, days.month.map((date) => dateButton(date, "month"))),
          h("h3", null, "Selected week"), h("div", { className: "el-capacity-days", "aria-label": "Weekly minimap" }, days.week.map((date) => dateButton(date, "week")))),
          h("div", { "aria-live": "polite" }, h("h3", null, `${days.week[0].toLocaleDateString()} – ${days.week[6].toLocaleDateString()}`),
            weekEvents.length ? h("ol", { className: "el-capacity-events" }, weekEvents.map((event) => {
              const { account, stale } = accountById.get(event.accountId);
              return h("li", { key: event.id, "data-selected": dayKey(new Date(event.resetsAt)) === dayKey(selected) },
                h("strong", null, `${account.label} · ${event.label}`),
                h("div", null, h("time", { dateTime: event.resetsAt, title: event.resetsAt }, formatTime(event.resetsAt))),
                h("div", { className: "el-deck-meta" }, account.email || "Email unavailable"),
                h("div", { className: "el-deck-meta" }, `${account.provider} · ${event.model || (event.scope === "account" ? "Shared account quota" : "Scope unknown")}`),
                h("div", { className: "el-deck-meta" }, resetCountdown(event.resetsAt, now), event.stale || stale ? " · Stale observation" : ""));
            })) : h("p", { role: "status" }, "No known resets in this week. Unknown reset times are not predicted.")))));
  }

  function Usage(props) {
    return Object.prototype.hasOwnProperty.call(props.data, "capacity") ? h(Capacity, { value: props.data.capacity, access: props.data.capacityAccess, operation: props.operation, onSignIn: props.onSignIn, feedback: props.feedback }) : h(LegacyUsage, props);
  }

  function LegacyUsage({ data, operation, onConnect, feedback }) {
    const [filter, setFilter] = useState("");
    const accounts = useMemo(() => usageAccounts(data), [data]);
    const peakUse = (account) => Math.max(-1, ...account.windows.map((window) => window.usedPercent ?? -1));
    const visible = accounts.filter((account) => `${account.label} ${account.id} ${account.provider} ${account.state}`.toLowerCase().includes(filter.trim().toLowerCase()))
      .sort((a, b) => Number(a.state === "available") - Number(b.state === "available") || peakUse(b) - peakUse(a));
    const registry = data.accountRegistry;
    const claude = data.claude;
    const codex = data.codex?.usage;
    const pi = data.pi?.usage;
    return h(React.Fragment, null,
      registry?.state && registry.state !== "available" ? h("p", { role: "alert", className: "el-deck-error" }, `Account registry: ${registry.state}${registry.detail ? ` · ${registry.detail}` : ""}`) : null,
      data.usageAuthority === "control-panel" ? h("p", { className: "el-deck-meta", role: "status" }, "Canonical Control Panel observations · no provider scan is triggered by this view.") : null,
      h("div", { className: "el-deck-summary" },
        h("div", { className: "el-deck-metric" }, h("span", null, "Accounts"), h("strong", null, accounts.length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Available"), h("strong", null, accounts.filter((account) => account.state === "available").length)),
        h("div", { className: "el-deck-metric" }, h("span", null, "Needs attention"), h("strong", null, accounts.filter((account) => account.state !== "available").length))),
      h("div", { className: "el-deck-toolbar" }, h("input", { type: "search", "aria-label": "Filter usage accounts", placeholder: "Filter accounts, providers or states…", value: filter, onInput: (event) => setFilter(event.target.value) })),
      h("h2", null, "Accounts and limits"),
      visible.length ? h("div", { className: "el-deck-accounts" }, visible.map((account) => h(Account, { key: account.id, account, operation, onConnect }))) : h("p", { role: "status" }, accounts.length ? "No accounts match this filter." : "No account usage is available."),
      feedback?.("*"),
      h("details", null, h("summary", null, "Provider session totals"),
      claude ? h("section", { "aria-label": "Claude subscription limits" }, h("h2", null, `Claude subscription${claude.plan ? ` · ${claude.plan}` : ""}`),
        claude.available ? [claude.fiveHour, claude.weekly, claude.weeklyOpus, claude.weeklySonnet].filter(Boolean).map((window, index) => h(Window, { key: index, window: { ...window, id: String(index), label: window.label ?? ["Five hours", "Weekly", "Weekly Opus", "Weekly Sonnet"][index] } })) : h("p", { className: "el-deck-meta" }, "Claude subscription usage is unavailable; this is not zero usage.")) : null,
      codex ? h("section", { "aria-label": "Codex session usage" }, h("h2", null, `Codex session${codex.planType ? ` · ${codex.planType}` : ""}`),
        h("p", null, `${formatNumber(codex.total?.totalTokens)} total tokens · ${formatNumber(codex.total?.outputTokens)} output`),
        codex.primary ? h(Window, { window: { ...codex.primary, label: "Primary rate limit" } }) : null,
        codex.secondary ? h(Window, { window: { ...codex.secondary, label: "Secondary rate limit" } }) : null) : null,
      pi ? h("section", { "aria-label": "Pi session usage" }, h("h2", null, "Pi sessions"),
        h("p", null, `${formatNumber(pi.totalTokens)} tokens · ${formatNumber(pi.input)} input · ${formatNumber(pi.output)} output`),
        h("p", { className: "el-deck-meta" }, `${number(pi.estimatedCost) === null ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(pi.estimatedCost)} estimated provider cost · not subscription quota · ${formatNumber(pi.sessionCount)} sessions`)) : null));
  }

  function Fleet({ data, operation, onOpen, feedback, viewState }) {
    const [query, setQuery] = useState("");
    const loaded = list(data.sessions);
    const sessions = loaded.filter((session) => matches(session, query));
    const active = sessions.filter((session) => session.active);
    const idle = sessions.filter((session) => !session.active);
    const groupUnnamed = (rows) => [...rows.filter((row) => row.title || row.linearIssue || row.branch), ...rows.filter((row) => !row.title && !row.linearIssue && !row.branch)
      .sort((a, b) => String(a.cwd || "").localeCompare(String(b.cwd || "")) || String(a.kind || "").localeCompare(String(b.kind || "")))];
    const activeCount = number(data.active) ?? loaded.filter((session) => session.active).length;
    const total = number(data.sessionWindow?.total) ?? number(data.total) ?? loaded.length;
    const windowCount = number(data.sessionWindow?.count) ?? loaded.length;
    const unavailable = data.available === false;
    function sessionRows(rows) {
      return rows.map((session, index) => {
          const title = text(session.title, 500)?.trim();
          const issue = text(session.linearIssue, 100)?.trim();
          const branch = text(session.branch, 300)?.trim();
          const id = typeof session.sessionId === "string" ? session.sessionId : null;
          const harness = text(session.kind, 50);
          const cwd = text(session.cwd, 1000);
          const identity = id ? `#${id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id}` : null;
          const folder = cwd?.split("/").filter(Boolean).pop();
          const name = title || issue || branch || harness || "Unnamed session";
          const metadata = [harness !== name ? harness : null, branch !== name ? branch : null, title && issue && issue !== name ? h(IssueLink, { issue }) : null].filter(Boolean);
          return h("tr", { key: session.sessionId ?? index },
            h("td", null,
              h("span", { className: "el-deck-strong" }, !title && issue ? h(IssueLink, { issue }) : name),
              metadata.length ? h("div", { className: "el-deck-meta" }, metadata.map((item, index) => h(React.Fragment, { key: index },
                index ? " · " : null, item))) : null,
              id ? h("details", null, h("summary", null, "ID ", h("code", null, identity)), h("code", null, id)) : null),
            h("td", { title: cwd ?? "" }, folder ?? "—"),
            h("td", null, h(Time, { value: session.lastActivity })),
            h("td", null, h("div", { className: "el-deck-table-actions" },
              h("button", { type: "button", disabled: operation?.busy, "aria-label": `Open folder for ${id ?? name}`, onClick: () => onOpen("open-cwd", session) }, "Open folder"),
              h("button", { type: "button", disabled: operation?.busy, "aria-label": `Reveal transcript for ${id ?? name}`, onClick: () => onOpen("reveal-transcript", session) }, "Transcript"))));
        });
    }
    const groups = [
      { id: "active", label: `Active sessions (${formatNumber(active.length)})`, rows: active.length ? sessionRows(groupUnnamed(active)) :
        h("tr", null, h("td", { colSpan: 4, className: "el-deck-meta" }, query.trim() ? "No active sessions match." : "No active sessions were reported.")) },
    ];
    if (idle.length) groups.push({ id: "idle", label: `Idle sessions (${formatNumber(idle.length)})`, rows: sessionRows(groupUnnamed(idle)) });
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Fleet snapshot unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      loaded.length > 0 && h(Distribution, { title: "Activity in loaded sessions", entries: [
        { label: "Active", value: loaded.filter(s => s.active === true).length, tone: "primary" },
        { label: "Idle", value: loaded.filter(s => s.active === false).length, tone: "neutral" },
        ...loaded.some(s => typeof s.active !== "boolean") ? [{ label: "Unreported", value: loaded.filter(s => typeof s.active !== "boolean").length, tone: "warning" }] : [],
      ] }),
      !unavailable || loaded.length ? h("div", { className: "el-deck-toolbar" },
        loaded.length ? h(Filter, { value: query, onChange: setQuery, label: "Filter sessions", placeholder: "Session, issue, branch, or folder…" }) : null,
        h("p", { className: "el-deck-meta" },
          data.sessionWindow?.truncated
            ? `${formatNumber(activeCount)} active · ${formatNumber(windowCount)} of ${formatNumber(total)} sessions loaded. Search covers the loaded sessions.`
            : `${formatNumber(activeCount)} active · ${formatNumber(total)} sessions`,
          viewState !== "current" && data.generatedAt ? h(React.Fragment, null, " · Last observed ", h(Time, { value: data.generatedAt })) : null)) : null,
      feedback?.("fleet:*"),
      !sessions.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No sessions match this filter." : "No agent sessions are reported.") : null,
      sessions.length ? h(Table, { label: "Fleet sessions", className: "el-deck-fleet", columns: ["Session", "Working folder", "Last activity", "Actions"], groups }) : null);
  }

  function Dispatch({ data, operation, onAccept, onBreaker, feedback, exactIssue }) {
    const [query, setQuery] = useState("");
    const [outcome, setOutcome] = useState("");
    const [historyLimit, setHistoryLimit] = useState(10);
    const loaded = list(data.tasks);
    const tasks = loaded.filter((task) => (!exactIssue || task.issue === exactIssue) && matches(task, query));
    const ready = [], blocked = [], current = [], history = [];
    for (const task of tasks) {
      if (task.status === "queued" && ISSUE_ID.test(task.issue ?? "")) ready.push(task);
      else if (["blocked", "queued"].includes(task.status)) blocked.push(task);
      else if (["done", "completed", "cancelled", "failed"].includes(task.status)) history.push(task);
      else current.push(task);
    }
    const historyRows = history.filter((task) => !outcome || task.status === outcome);
    const running = data.breaker === "running";
    const paused = data.breaker === "paused";
    const unavailable = data.available === false;
    const displayEmpty = !unavailable || loaded.length > 0;
    const columns = ["Issue", "Status", "Harness", "Action"];
    function taskRows(rows, claim = false, showAction = true) {
      return rows.map((task, index) => h("tr", { key: task.id ?? index },
        h("th", { scope: "row" }, h(IssueLink, { issue: task.issue }),
          task.title ? h("div", null, text(task.title, 500)) : null,
          task.repo ? h("div", { className: "el-deck-meta" }, text(task.repo, 300)) : null),
        h("td", null, h(Status, {
          label: task.status === "queued" && !claim ? "Issue ID required" : stateLabel(task.status),
          tone: task.status === "failed" ? "danger" : ["blocked", "needs-feedback"].includes(task.status) || !claim && task.status === "queued" ? "warning" : "neutral",
        }), task.status === "blocked" ? h("div", { className: "el-deck-meta" }, text(task.blockedReason ?? task.reason ?? task.detail, 600) || (ISSUE_ID.test(task.issue ?? "") ? null : "No reason reported.")) : null),
        h("td", null, text(task.harness, 50) ?? "—",
          task.who ? h("div", { className: "el-deck-meta" }, text(task.who, 200)) : null),
        showAction ? h("td", null, claim ? h("button", {
          type: "button", disabled: operation?.busy || !running, "aria-label": `Claim task ${task.issue}`, onClick: () => onAccept(task.issue),
        }, operation?.busy && operation.id === task.issue ? "Claiming…" : "Claim task") : null) : null));
    }
    function queueGroup(label, rows, emptyMessage, claim = false, hint) {
      return { id: label, label: rows.length ? h(React.Fragment, null, label, " ",
        h("span", { className: "el-deck-count" }, formatNumber(rows.length)),
        hint ? h("span", { className: "el-deck-meta" }, hint) : null) : label,
        rows: rows.length ? taskRows(rows, claim) :
          h("tr", null, h("td", { colSpan: columns.length, className: "el-deck-meta" }, emptyMessage)) };
    }
    const groups = [
      queueGroup("Ready to claim", ready, query.trim() ? "No claimable tasks match this filter." : "No tasks are ready to claim.", true),
      queueGroup("Blocked", blocked, query.trim() ? "No blocked tasks match this filter." : "No tasks are blocked.", false,
        blocked.some((task) => task.status === "blocked" && ISSUE_ID.test(task.issue ?? "") && !text(task.blockedReason ?? task.reason ?? task.detail, 600)) ? "Open the issue when no blocker detail is shown." : null),
    ];
    if (current.length) groups.push(queueGroup("Other current tasks", current));
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Dispatch queue unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      tasks.length > 0 && h(Distribution, { title: query.trim() ? "Matching tasks" : "Loaded dispatch tasks", entries: [
        { label: "Ready", value: ready.length, tone: "primary" }, { label: "Blocked", value: blocked.length, tone: "warning" },
        { label: "Other current", value: current.length, tone: "info" }, { label: "History", value: history.length, tone: "neutral" },
      ] }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter dispatch tasks", placeholder: "Issue, repository, or harness…" }),
        h(Status, { label: running ? "Queue running" : paused ? "Queue paused" : "Queue status unknown", tone: running ? "positive" : "warning" })) : null,
      ready.length && !running ? h("p", { className: "el-deck-meta" }, paused
        ? "Global dispatch is paused. Resume it in Global dispatch controls to claim tasks."
        : "Refresh to verify dispatch before claiming tasks.") : null,
      operation?.kind === "accept" ? feedback?.(operation.id) : null,
      displayEmpty ? h(Table, { responsiveRows: true, label: "Dispatch queue", columns, groups, className: "el-deck-dispatch" }) : null,
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Global dispatch controls"),
        h("p", { className: "el-deck-meta" }, "Pausing prevents new claims across the entire queue."),
        h("div", { className: "el-deck-row-actions" },
          !loaded.length ? h(Status, { label: running ? "Running" : paused ? "Paused" : "Queue status unknown", tone: running ? "positive" : "warning" }) : null,
          running || paused ? h("button", {
            type: "button", className: running ? "el-deck-danger" : "el-deck-positive", disabled: operation?.busy,
            onClick: () => onBreaker(running ? "abort" : "resume"),
          }, running ? "Pause all dispatch claims" : "Resume dispatch claims") : h("span", { className: "el-deck-meta" }, "Refresh to verify dispatch before changing it.")),
        feedback?.("dispatch-abort", "dispatch-resume")),
      history.length ? h("details", { open: query.trim() ? true : undefined },
        h("summary", null, `Task history (${formatNumber(history.length)})`),
        h("div", { className: "el-deck-toolbar" },
          h("label", null, "Outcome ", h("select", { value: outcome, onChange: (event) => { setOutcome(event.target.value); setHistoryLimit(10); } },
            h("option", { value: "" }, "All outcomes"), [...new Set(history.map((row) => row.status))].sort().map((status) => h("option", { key: status, value: status }, stateLabel(status))))),
          h("span", { className: "el-deck-meta" }, `${Math.min(historyRows.length, historyLimit)} of ${historyRows.length} matching tasks`)),
        h(Table, { label: "Task history", columns: columns.slice(0, -1), className: "el-deck-dispatch el-deck-dispatch-history" }, taskRows(historyRows.slice(0, historyLimit), false, false)),
        historyRows.length > historyLimit ? h("button", { type: "button", onClick: () => setHistoryLimit((n) => n + 10) }, "Show more history") : null) : null);
  }

  function Mrs({ data, viewState }) {
    const [query, setQuery] = useState("");
    const loaded = list(data.mrs);
    const mrs = loaded.filter((mr) => matches(mr, query));
    const showReview = mrs.some((mr) => mr.draft || text(mr.reviewState, 100));
    const repo = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    if (!repo && !unavailable && !loaded.length) return null;
    return h("section", { className: "el-deck-section", "aria-label": "Project merge requests" },
      repo ? h("p", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, repo)) : null,
      unavailable ? h(Notice, { title: "Merge requests unavailable", tone: "danger" }, error) : null,
      showReview && mrs.length > 1 && h(Distribution, { title: query.trim() ? "Matching review states" : "Loaded review states",
        entries: distributionByState(mrs, mr => mr.draft ? "draft" : mr.reviewState) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter open merge requests", placeholder: "Search this project’s loaded rows…" }),
        h("p", { className: "el-deck-meta" }, `${formatNumber(loaded.length)} open`)) : null,
      mrs.length && !showReview ? h("p", { className: "el-deck-meta" }, "No review state reported for these merge requests.") : null,
      mrs.length ? h(Table, { responsiveRows: true, label: "Open merge requests", className: "el-deck-project-list", columns: showReview ? ["Merge request", "Review", "Updated"] : ["Merge request", "Updated"] },
        mrs.map((mr, index) => {
          const id = mr.iid == null ? null : `!${mr.iid}`;
          const title = [text(mr.title, 500) ?? "Untitled merge request", id].filter(Boolean).join(" · ");
          return h("tr", { key: mr.iid ?? index },
            h("td", null,
              /^https:\/\//.test(mr.webUrl ?? "") ? h("a", { className: "el-deck-strong", href: mr.webUrl, target: "_blank", rel: "noreferrer" }, title) : h("span", { className: "el-deck-strong" }, title),
              mr.author || mr.sourceBranch ? h("details", null, h("summary", null, "Author and source branch"),
                mr.author ? h("div", null, text(mr.author, 200)) : null, mr.sourceBranch ? h("code", null, text(mr.sourceBranch, 300)) : null) : null),
            showReview ? h("td", null, mr.draft ? h(Status, { label: "Draft" }) : text(mr.reviewState, 100) ?? "Not reported") : null,
            h("td", null, h(Time, { value: mr.updatedAt })));
        })) : loaded.length ? h("p", { role: "status" }, "No merge requests match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no open merge requests.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "This project has no open merge requests.") : null);
  }

  function SetupHealth({ data, operation, onHeal, feedback, initialFilter }) {
    const [query, setQuery] = useState(initialFilter ?? "");
    const findings = list(data.findings);
    const classify = (finding) => {
      if (finding.severity === "ok") return "Passed";
      if (finding.transient === true) return "Retry on refresh";
      if (finding.category === "gated-infra") return "Shared infrastructure";
      if (finding.category === "gated-provisioning") return "Access required";
      if (finding.category === "gated-credential" || finding.fixKind === "interactive") return "Interactive credential setup";
      if (finding.category === "operator" || finding.fix) return "Local setup";
      return "Needs diagnosis";
    };
    const severityLabel = { broken: "Broken", degraded: "Degraded", ok: "Passed" };
    const severityTone = { broken: "danger", degraded: "warning", ok: "positive" };
    const severityOrder = { broken: 0, degraded: 1, ok: 3 };
    const ordered = [...findings].sort((a, b) =>
      (severityOrder[a.severity] ?? 2) - (severityOrder[b.severity] ?? 2));
    const matching = ordered.filter((finding) => matches(finding, query));
    const issues = matching.filter((finding) => finding.severity !== "ok");
    const passed = matching.filter((finding) => finding.severity === "ok");
    const results = (label, rows) => h(Table, { label, className: "el-deck-checks", columns: ["Check", "Result", "Next step"] },
      rows.map((finding, index) => {
        const check = text(finding.id, 200) ?? "Unknown check";
        return h("tr", { key: finding.id ?? index },
          h("td", null, h("strong", { className: "el-deck-strong" }, text(finding.title, 200) ?? check.replaceAll("-", " ")),
            finding.severity !== "ok" ? h("div", null, diagnosticSummary(text(finding.impact, 500) ?? text(finding.detail, 2000) ?? "")) : null,
            finding.classification ? h("div", { className: "el-deck-meta" }, text(finding.classification, 100)) : null),
          h("td", null, h(Status, { label: severityLabel[finding.severity] ?? "Unknown", tone: severityTone[finding.severity] ?? "neutral" })),
          h("td", null, h("details", null, h("summary", null, "Check details"),
              h("code", null, check), finding.impact && finding.impact !== finding.detail ? h("p", null, text(finding.impact)) : null,
              h("p", null, typeof finding.detail === "string" ? finding.detail : "No details reported.")),
            finding.fix ? h("details", null, h("summary", null, "Show repair steps"), h("code", null, text(finding.fix, 2000))) : null));
      }));
    const hasUnresolved = findings.some((finding) => finding.severity !== "ok");
    const repairable = findings.filter((item) => item.severity !== "ok" && item.fix && item.fixKind !== "interactive" && (!item.category || item.category === "operator"));
    const categories = [...new Set(issues.map(classify))];
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Setup checks are incomplete", tone: "warning" },
        findings.length ? "The results below cover only the checks that returned an observation." : "No check results are available. Refresh to try the checks again.") : null,
      findings.length ? h(Distribution, { title: "Observed check outcomes", entries: [
        ...["broken", "degraded", "ok"].map(severity => ({ label: severityLabel[severity], value: findings.filter(finding => finding.severity === severity).length,
          tone: { broken: "danger", degraded: "warning", ok: "success" }[severity] })),
        ...findings.some(finding => !severityLabel[finding.severity]) ? [{ label: "Unreported", value: findings.filter(finding => !severityLabel[finding.severity]).length, tone: "neutral" }] : [],
      ] }) : null,
      findings.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter health findings" })) : null,
      issues.length ? h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Needs attention"), categories.map((category) => h("section", { key: category }, h("h3", null, category), results(category, issues.filter((row) => classify(row) === category))))) : null,
      query && !matching.length ? h("p", { role: "status" }, "No loaded checks match this search.") : null,
      !hasUnresolved && data.available !== false ? h("p", { role: "status" }, "No setup checks need attention.") : null,
      repairable.length || operation?.id === "heal-setup" ? h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Local repair"),
        h("p", { className: "el-deck-meta" }, `Repair setup applies the eligible fixes on this machine and checks setup again. Eligible checks: ${repairable.map((item) => item.id).join(", ") || "none in this observation"}.`),
        h("button", { type: "button", disabled: operation?.busy, onClick: onHeal }, "Repair setup"),
        feedback?.("heal-setup")) : null,
      passed.length ? h("details", { open: !issues.length || Boolean(query) },
        h("summary", null, `Passing checks (${passed.length})`), results("Passing checks", passed)) : null);
  }

  function Hygiene({ data, operation, onReadAutoClean, onToggle, onCli, feedback }) {
    const [enabled, setEnabled] = useState(null);
    const [checkedAt, setCheckedAt] = useState(null);
    const [settingAttempted, setSettingAttempted] = useState(false);
    const [consent, setConsent] = useState(false);
    const [report, setReport] = useState(null);
    const [applied, setApplied] = useState(null);
    const free = data.available === false ? null : number(data.freeDiskGb);
    const threshold = number(data.pressureThresholdGb);
    const gib = (value) => value === null ? "Unknown" : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} GiB`;
    const diskShortfall = data.pressured === true && threshold !== null && free !== null && free < threshold;
    const reportLabel = { scan: "Worktree scan", preview: "Cleanup preview", apply: "Cleanup result" };
    async function readPreference(read) {
      setSettingAttempted(true);
      const result = await read();
      setEnabled(typeof result?.data?.enabled === "boolean" ? result.data.enabled : null);
      setCheckedAt(typeof result?.data?.enabled === "boolean" ? Date.now() : null);
    }
    async function run(mode) {
      if (operation?.busy) return;
      if (mode === "apply" && (report?.mode !== "preview" || report.result.coverage?.partial === true || !consent)) return;
      setConsent(false);
      if (mode === "apply") setApplied(null);
      else { setReport(null); setApplied(null); }
      const [id, args] = mode === "scan" ? ["hygiene-scan", ["hygiene", "scan", "--json"]]
        : mode === "preview" ? ["hygiene-dry-run", ["hygiene", "clean", "--dry-run", "--json"]]
        : ["hygiene-apply", ["hygiene", "clean", "--apply", "--protect-live", "--json"]];
      const output = await onCli(id, reportLabel[mode], args);
      if (typeof output !== "string") return;
      let result;
      try { result = JSON.parse(output); } catch { return; }
      if (number(result?.summary?.safe) === null) return;
      if (mode === "apply") { setApplied(result); setReport(null); }
      else setReport({ mode, result });
    }
    const preview = report?.mode === "preview" ? report.result : null;
    const previewRows = list(preview?.worktrees).filter((row) => row.klass === "SAFE");
    const previewReady = preview && preview.coverage?.partial !== true;
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Disk and worktree readings unavailable", tone: "warning" },
        "Refresh to retry the readings, or run a worktree scan below.") : null,
      data.pressured === true && data.available !== false ? h(Notice, { title: "Disk pressure", tone: "warning" },
        diskShortfall ? `${gib(threshold - free)} below the free-space threshold · ${gib(free)} free.` : "The disk or worktree count has crossed a configured threshold.") : null,
      h("div", { className: "el-operator-stats", "aria-label": "Disk and worktree health" }, h(StatRow, { items: [...(diskShortfall ? [] : [["Free space", gib(free)], [free !== null && threshold !== null && free < threshold ? "Below free-space threshold" : "Headroom above threshold", gib(free === null || threshold === null ? null : Math.abs(free - threshold))]]),
          ["Worktrees", data.available === false ? "Unknown" : formatNumber(number(data.totalWorktrees))],
          ["Reaper cycles without reclaim", data.available === false ? "Unknown" : number(data.reaperDryCycles) ?? "Unknown"]]
          .map(([label, value]) => ({ label, value })) })),
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Worktree and cache cleanup"),
        h("p", { className: "el-deck-meta" }, "Scan checked-out repositories, then preview what the cleanup would consider. Apply checks eligibility and active processes again."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("scan") }, "Scan worktrees"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("preview") }, "Preview cleanup")),
        report ? h("div", null,
          h("h3", null, reportLabel[report.mode]),
          h("p", null, `${report.result.summary.safe} eligible worktrees${number(report.result.summary.review) === null ? "" : `, ${report.result.summary.review} need review`}`),
          report.result.coverage?.partial === true ? h(Notice, { title: "Partial scan", tone: "warning" },
            `Scanned ${formatNumber(number(report.result.coverage.reposScanned))} of ${formatNumber(number(report.result.coverage.reposTotal))} repositories. Run a complete preview before applying cleanup.`) : null,
          previewRows.length ? h("details", null,
            h("summary", null, `Eligible worktrees (${previewRows.length})`),
            h("ul", null, previewRows.map((row, index) => h("li", { key: row.path ?? index },
              h("strong", null, text(row.repoName, 200) ?? "Worktree"), " · ", text(row.branch, 200) ?? "Detached checkout",
              h("div", { className: "el-deck-meta" }, text(row.path, 1000), row.reason ? ` · ${text(row.reason, 1000)}` : ""))))) : null) : null,
        feedback?.("hygiene-scan", "hygiene-dry-run"),
        h("div", { className: "el-deck-action-scope" },
          h("p", { className: "el-deck-meta" }, previewReady
            ? "Applies protected cleanup across the scanned repositories and eligible local caches and resources. The preview enumerates worktrees. Resource eligibility is checked when cleanup runs."
            : "Run a cleanup preview to review the scope before applying it."),
          h("label", null, h("input", { type: "checkbox", checked: consent, disabled: !previewReady || operation?.busy, onChange: (event) => setConsent(event.target.checked) }), " Allow protected cleanup of eligible worktrees and caches"),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", className: "el-deck-danger", disabled: !previewReady || !consent || operation?.busy, onClick: () => run("apply") }, "Apply cleanup")),
          applied ? h("p", { role: "status" }, `Removed ${list(applied.removed).length} worktrees. ${list(applied.skippedPreRemove).length + list(applied.skippedRemove).length} eligible worktrees were kept after safety checks or removal refusals.`) : null,
          feedback?.("hygiene-apply"))),
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Automatic worktree cleanup"),
        h("div", { className: "el-deck-toolbar" },
          h(Status, { label: enabled === null ? (settingAttempted ? "Current setting unavailable" : "Automatic cleanup hasn’t been checked") : enabled ? "Enabled" : "Disabled", tone: enabled === true ? "positive" : "neutral" }),
          onReadAutoClean ? h("button", { type: "button", disabled: operation?.busy, onClick: () => readPreference(onReadAutoClean) }, "Read current setting") : null,
          checkedAt ? h("span", { className: "el-deck-meta" }, "Checked ", h(Time, { value: checkedAt })) : null,
          enabled !== null ? h("button", { type: "button", disabled: operation?.busy, onClick: () => readPreference(onToggle) },
            enabled ? "Disable automatic cleanup" : "Enable automatic cleanup") : null),
        h("p", { className: "el-deck-meta" }, "This preference controls the local el-deck reaper."),
        feedback?.("read-auto-clean", "toggle-auto-clean")));
  }

  function FactoryDurability({ data }) {
    const [selectedDate, setSelectedDate] = useState("");
    function timings(sample) {
      if (!sample || sample.count === 0) return null;
      const duration = value => Number.isFinite(value) && value >= 0 ? value : null;
      const rate = sample.failureRate;
      return { p50Ms: duration(sample.p50Ms), p95Ms: duration(sample.p95Ms),
        failureRate: Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : null };
    }
    const days = list(data.report?.days).map(day => ({ ...day, setup: timings(day.setup), createToFirstExec: timings(day.createToFirstExec) }))
      .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
    const formatMinutes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
    const minutes = (value) => {
      const ms = number(value);
      return ms === null ? "—" : ms > 0 && ms < 600 ? "<0.01" : formatMinutes.format(ms / 60_000);
    };
    const failureRate = (setup) => number(setup?.failureRate) === null ? "—" : `${Math.round(setup.failureRate * 100)}%`;
    const selected = days.find(day => day.date === selectedDate) ?? days[0];
    const metrics = [
      ["Fences opened", day => formatNumber(number(day.fencesOpened))],
      ["Admission held (min)", day => formatNumber(number(day.fenceMinutes))],
      ["Setup failure rate", day => failureRate(day.setup)],
      ["Lease budget lapses", day => formatNumber(number(day.leaseBudgetLapses))],
      ["Setup median (min)", day => minutes(day.setup?.p50Ms)],
      ["Setup p95 (min)", day => minutes(day.setup?.p95Ms)],
      ["First command median (min)", day => minutes(day.createToFirstExec?.p50Ms)],
      ["First command p95 (min)", day => minutes(day.createToFirstExec?.p95Ms)],
    ];
    const latest = days.find((day) => [day.fenceMinutes, day.leaseBudgetLapses, day.setup?.failureRate, day.setup?.p95Ms, day.createToFirstExec?.p95Ms].some((value) => number(value) !== null));
    const previous = latest && days[days.indexOf(latest) + 1];
    const signals = latest ? [
      number(latest.setup?.failureRate) > 0 ? ["Setup failures", `${failureRate(latest.setup)} of setup attempts failed`] : null,
      number(latest.leaseBudgetLapses) > 0 ? ["Lease budget lapses", `${formatNumber(latest.leaseBudgetLapses)} lease budget lapses`] : null,
      number(latest.fenceMinutes) > 0 ? ["Blocked admission", `${formatNumber(latest.fenceMinutes)} minutes of blocked author admission`] : null,
      number(previous?.setup?.p95Ms) !== null && number(latest.setup?.p95Ms) > previous.setup.p95Ms
        ? ["Setup p95", `95th percentile setup time rose to ${minutes(latest.setup.p95Ms)} min from ${minutes(previous.setup.p95Ms)} min`] : null,
      number(previous?.createToFirstExec?.p95Ms) !== null && number(latest.createToFirstExec?.p95Ms) > previous.createToFirstExec.p95Ms
        ? ["First command p95", `95th percentile time to first successful command rose to ${minutes(latest.createToFirstExec.p95Ms)} min from ${minutes(previous.createToFirstExec.p95Ms)} min`] : null,
    ].filter(Boolean) : [];
    const dayDelta = latest && previous && Date.parse(latest.date) - Date.parse(previous.date) === 86_400_000
      ? [
          ["Blocked admission", number(latest.fenceMinutes), number(previous.fenceMinutes), "min"],
          ["Lease budget lapses", number(latest.leaseBudgetLapses), number(previous.leaseBudgetLapses), "lapses"],
          ["Setup failures", number(latest.setup?.failureRate), number(previous.setup?.failureRate), "rate"],
          ["Setup p95", number(latest.setup?.p95Ms), number(previous.setup?.p95Ms), "ms"],
          ["First command p95", number(latest.createToFirstExec?.p95Ms), number(previous.createToFirstExec?.p95Ms), "ms"],
        ].filter(([, value, before]) => value !== null && before !== null && before > 0 && value !== before)
          .sort((a, b) => Math.abs(b[1] - b[2]) / Math.abs(b[2]) - Math.abs(a[1] - a[2]) / Math.abs(a[2]))[0] : null;
    const quantity = (n, unit) => unit === "ms" ? `${minutes(n)} min` : unit === "rate" ? `${Math.round(n * 100)}%` : `${formatNumber(n)} ${unit}`;
    const numericColumns = (labels) => ["Day (UTC)", ...labels.map((label) => ({ label, numeric: true }))];
    return h(React.Fragment, null,
      data.available === false ? h(Notice, { title: "Factory durability report unavailable", tone: "warning" }, text(data.error, 1000) ?? "Refresh to retry the Factory report.") : null,
      selected ? h("section", { className: "el-deck-section", "aria-label": "Daily measurements" },
        h("h2", { "data-el-section-title": "" }, "Daily measurements"),
        h("label", { className: "el-deck-filter" }, "Day (UTC)",
          h("select", { value: selected.date ?? "", onChange: event => setSelectedDate(event.target.value) },
            days.map((day, index) => h("option", { key: day.date ?? index, value: day.date ?? "" }, text(day.date, 30) ?? "Unreported date")))),
        h("dl", { className: "el-deck-facts" }, metrics.map(([label, value]) =>
          h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value(selected))))),
        h("details", null, h("summary", null, "Compare days"),
          h("p", { className: "el-deck-meta" }, "Fences pause workspace admission. First command measures the time from workspace creation to its first successful command. A dash means no measurement."),
          [["Daily Factory reliability", metrics.slice(0, 4)], ["Daily Factory latency", metrics.slice(4)]].map(([label, columns]) =>
            h(Table, { key: label, label, className: "el-deck-daily", columns: numericColumns(columns.map(([name]) => name)) },
              days.map((day, index) => h("tr", { key: day.date ?? index, "data-selected": day === selected },
                h("th", { scope: "row" }, text(day.date, 30) ?? "—"),
                columns.map(([name, value]) => h("td", { key: name }, value(day)))))))))
        : data.available === false ? null : h("p", { role: "status" }, "The Factory report contains no daily measurements."),
      days.length > 1 && h("div", { className: "el-chart-pair" },
        h(DailyBars, { title: "Setup failure rate by day", unit: "%", maximum: 100,
          samples: [...days].reverse().filter(day => day.date).map(day => ({ day: day.date, value: number(day.setup?.failureRate) === null ? null : day.setup.failureRate * 100 })) }),
        h(DailyBars, { title: "First command p95 by day", unit: " min",
          samples: [...days].reverse().filter(day => day.date).map(day => ({ day: day.date, value: number(day.createToFirstExec?.p95Ms) === null ? null : day.createToFirstExec.p95Ms / 60_000 })) })),
      latest ? h(Notice, { title: `Latest measurements · ${latest.date}`, tone: signals.length ? "warning" : "neutral" },
        dayDelta ? h("p", null, h("strong", null, `${dayDelta[0]} · ${quantity(dayDelta[1], dayDelta[3])}`),
          ` on ${latest.date} UTC, compared with ${quantity(dayDelta[2], dayDelta[3])} on ${previous.date}. Largest relative daily change.`) : null,
        signals.length ? h("ul", { className: "el-deck-compact-list" }, signals.filter(([name]) => name !== dayDelta?.[0]).map(([name, signal]) => h("li", { key: name }, signal)))
          : dayDelta ? null : "The tables below show the latest daily measurements and where the report has gaps.") : null);
  }

  function AgentGraph({ data, viewState }) {
    const [query, setQuery] = useState("");
    const [chosenParent, setChosenParent] = useState("");
    const [showAllChildren, setShowAllChildren] = useState(false);
    const nodes = list(data.nodes).filter(Boolean);
    const edges = list(data.edges).filter((edge) => typeof edge?.from === "string" && typeof edge?.to === "string");
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const connections = new Map();
    for (const edge of edges) {
      for (const id of [edge.from, edge.to]) {
        const related = connections.get(id) ?? [];
        related.push(edge);
        connections.set(id, related);
      }
    }
    const shortId = (id) => text(id, 200)?.slice(0, 12) ?? "Unknown entity";
    const entityLabel = (node, id = node?.id) => text(node?.title, 320) ?? text(node?.who, 200) ?? text(node?.subagentType, 100) ??
      text(node?.branch, 300) ?? text(node?.repo, 250) ??
      [text(node?.harness, 50), shortId(id)].filter(Boolean).join(" · ");
    const parents = [...new Set(edges.map(edge => edge.from))];
    const parent = parents.includes(chosenParent) ? chosenParent : parents[0];
    const children = parent ? edges.filter(edge => edge.from === parent) : [];
    function pickParent(id) { setChosenParent(id); setShowAllChildren(false); }
    const labelCounts = new Map();
    for (const node of nodes) {
      const name = entityLabel(node);
      labelCounts.set(name, (labelCounts.get(name) ?? 0) + 1);
    }
    const visible = nodes.filter((node) => [entityLabel(node), node.id, node.kind, node.harness, node.repo, node.branch, node.linearIssue, node.collision ? "identity collision" : ""]
      .filter((value) => typeof value === "string").join(" ").toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => Number(Boolean(b.collision)) - Number(Boolean(a.collision)) || Number(Boolean(b.active)) - Number(Boolean(a.active)));
    const unavailable = data.available === false || !Array.isArray(data.nodes) || viewState === "unavailable";
    const unconfirmed = ["stale", "unconfirmed", "partial", "unknown"].includes(viewState);
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Agent graph unavailable", tone: "warning" },
        text(data.error, 1000) ?? "Refresh to retry the Fleet and Team agents sources.") : null,
      nodes.length > 1 && h(Distribution, { title: "Loaded agent entities", entries: [
        { label: "With relationships", value: nodes.filter(node => connections.has(node.id)).length, tone: "info" },
        { label: "Without a loaded relationship", value: nodes.filter(node => !connections.has(node.id)).length, tone: "neutral" },
      ] }),
      children.length > 0 && h("figure", { "aria-label": "Agent relationships", className: "el-operator-chart el-agent-family" },
        h("figcaption", { "data-el-section-title": "" }, "Agent relationships"),
        h("div", { className: "el-agent-family-body" },
          h("select", { "aria-label": "Parent agent", value: parent, onChange: event => pickParent(event.target.value) },
            parents.map(id => h("option", { key: id, value: id }, entityLabel(nodeById.get(id), id)))),
          h("div", null, h("p", { className: "el-deck-meta" }, "Spawned agents"),
            h("ul", null, (showAllChildren ? children : children.slice(0, 5)).map((edge, index) => h("li", { key: index },
              h("span", { "aria-hidden": true }, "→"),
              nodeById.has(edge.to)
                ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => setQuery(edge.to),
                    title: "Filter the entity table to this agent" }, entityLabel(nodeById.get(edge.to), edge.to))
                : h("span", { title: edge.to }, entityLabel(null, edge.to)),
              (edge.state || edge.stale) && h("small", { className: "el-deck-meta" },
                [edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : text(edge.state, 80), edge.stale ? "Stale" : null].filter(Boolean).join(" · "))))),
            children.length > 5 && h("button", { type: "button", "aria-expanded": showAllChildren, onClick: () => setShowAllChildren(!showAllChildren) },
              showAllChildren ? "Show fewer agents" : `Show all ${children.length} connections`)))),
      nodes.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter agent nodes" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${nodes.length} loaded entities · ${edges.length} loaded relationships`)) : null,
      data.truncated ? h("p", { className: "el-deck-meta" }, "The source limits this view. Counts and relationships cover the loaded graph.") : null,
      visible.length ? h(Table, { label: "Agent graph entities", className: "el-deck-graph", columns: edges.length ? ["Entity", "Work", "State", "Relationships"] : ["Entity", "Work", "State"] },
        visible.map((node, index) => {
          const related = connections.get(node.id) ?? [];
          const name = entityLabel(node);
          const branch = name === node.branch ? null : text(node.branch, 300);
          return h("tr", { key: node.id ?? index },
            h("th", { scope: "row", title: text(node.id, 200) ?? undefined },
              h("strong", null, name), h("div", { className: "el-deck-meta" }, text(node.kind, 50) ?? "Agent",
                node.id && labelCounts.get(name) > 1 ? h(React.Fragment, null, " · ", h("code", null, shortId(node.id))) : null)),
            h("td", null,
              node.linearIssue ? h(IssueLink, { issue: node.linearIssue }) : text(node.repo, 200) ?? "—",
              branch || (node.linearIssue && node.repo) ? h("div", { className: "el-deck-meta" }, [text(node.linearIssue ? node.repo : null, 200), branch].filter(Boolean).join(" · ")) : null),
            h("td", null,
              h(Status, { label: node.collision ? "identity collision" : node.active ? "Active" : "Idle", tone: node.collision ? "danger" : node.active ? "positive" : "neutral" }),
              node.lastActivity !== null && node.lastActivity !== undefined ? h("div", { className: "el-deck-meta" }, h(Time, { value: node.lastActivity })) : null),
            edges.length ? h("td", null, related.length ? h("details", null,
              h("summary", null, `${related.length} ${related.length === 1 ? "relationship" : "relationships"}`),
              h("ul", { className: "el-deck-compact-list" }, related.map((edge, edgeIndex) => {
                const outgoing = edge.from === node.id;
                const otherId = outgoing ? edge.to : edge.from;
                const otherName = entityLabel(nodeById.get(otherId), otherId);
                return h("li", { key: edgeIndex, title: text(otherId, 200) },
                  h("span", null, `${outgoing ? "Spawned" : "Parent"} · ${otherName}`),
                  h("span", { className: "el-deck-meta" }, [edge.label !== otherName ? text(edge.label, 100) : null, edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : null, edge.stale ? "Stale" : null].filter(Boolean).join(" · ")));
              }))) : h("span", { className: "el-deck-meta", title: "No loaded relationships", role: "img", "aria-label": "No loaded relationships" }, "—")) : null);
        })) : nodes.length ? h("p", { role: "status" }, "No loaded entities match this search.")
        : unavailable ? null : h("p", { role: "status" }, unconfirmed ? "No entities appeared in the last observation. Refresh to check the current graph." : "No entities were reported in the agent graph."),
      edges.length ? h("details", null, h("summary", null, "Relationship data · JSON"),
        h("pre", null, h("code", null, JSON.stringify(edges.slice(0, 100).map((edge) => ({
          from: text(edge.from, 200), to: text(edge.to, 200), label: text(edge.label, 100), state: text(edge.state, 40),
          source: text(edge.source, 30), durationMs: number(edge.durationMs), stale: edge.stale === true,
        })), null, 2)))) : null);
  }

  const healthyConvergenceInput = (state) => ["available", "ready", "ok"].includes(state);
  function convergenceCoverage(data) {
    const inputs = data?.sources ?? {};
    const states = Object.values(inputs);
    if (data?.available !== false && healthyConvergenceInput(inputs.temporal) &&
        healthyConvergenceInput(inputs.observations) && states.every(healthyConvergenceInput)) return "complete";
    return states.some(healthyConvergenceInput) || list(data?.lanes).length || list(data?.observations).length
      ? "partial" : "unavailable";
  }
  function ConvergenceGraph({ data, operation, onCli, feedback }) {
    const [eventsPath, setEventsPath] = useState("");
    const [eventFile, setEventFile] = useState("");
    const [runId, setRunId] = useState("");
    const sources = data.sources && typeof data.sources === "object" ? Object.entries(data.sources) : [];
    const measured = convergenceCoverage(data) === "complete";
    const attention = new Set(["safety_hold", "failed", "blocked", "waiting"]);
    const observedLanes = list(data.lanes).slice().sort((a, b) => Number(attention.has(b.state)) - Number(attention.has(a.state)));
    const retainedRuns = observedLanes.length > 0 && data.sources?.temporal === "unavailable";
    const observedAt = number(data.temporalObservedAt);
    const errors = list(data.errors).map((error) => text(error, 1000)).filter(Boolean);
    const sourceName = (name) => ({ temporal: "Temporal workflows", observations: "Observation store" }[name] ?? name);
    const blocked = operation?.busy || !eventsPath.trim();
    return h(React.Fragment, null,
      !measured ? h(Notice, { title: "Convergence inventory is incomplete", tone: "warning" },
        retainedRuns ? h("p", null, "Temporal could not refresh. Showing the last observed runs",
          observedAt > 0 ? h(React.Fragment, null, " from ", h(Time, { value: observedAt })) : null, ".")
          : h("p", null, observedLanes.length ? "The table contains the runs that were returned. Other runs or observations may be missing." : "Operator could not verify whether there are active convergence runs."),
        errors.length ? h("details", null, h("summary", null, "Coverage limits"), h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null)
        : errors.length ? h(Notice, { title: "Convergence diagnostics", tone: "warning" },
          h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null,
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Inputs"),
        sources.length ? h("ul", { className: "el-deck-compact-list el-deck-input-states" }, sources.map(([name, state]) => h("li", { key: name },
          h("strong", null, sourceName(name)), h(Status, { label: healthyConvergenceInput(state) ? "Available" : state === "not_configured" ? "Not configured" : state === "unavailable" ? "Unavailable" : "Unknown", tone: healthyConvergenceInput(state) ? "positive" : "warning" }))))
          : h("p", { className: "el-deck-meta" }, "The runtime did not report its input sources."),
        h("details", null, h("summary", null, "Source diagnostics"),
          h("p", { className: "el-deck-meta" }, sources.length ? sources.map(([name, state]) => `${name}: ${text(state, 200) ?? "unknown"}`).join(" · ") : "No source status was reported."))),
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Runs and observations"),
        observedLanes.length > 0 && h(Distribution, { title: retainedRuns ? "Last observed run states" : "States of loaded runs", entries: distributionByState(observedLanes,
          lane => lane.status ?? lane.state ?? lane.temporalStatus) }),
        h("div", { className: "el-deck-summary" },
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded lanes"), h("strong", null, measured || observedLanes.length ? `${observedLanes.length} runs shown${measured ? "" : " · total unknown"}` : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded observations"), h("strong", null, measured || list(data.observations).length ? list(data.observations).length : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Malformed records in sample"), h("strong", null, (measured || observedLanes.length > 0 || list(data.observations).length > 0) && number(data.malformedLanes) !== null && number(data.malformedObservations) !== null ? data.malformedLanes + data.malformedObservations : "Unknown"))),
        data.generatedAt ? h("p", { className: "el-deck-meta" }, "Source checked ", h(Time, { value: data.generatedAt })) : null,
        observedLanes.length ? h(Table, { label: "Observed convergence runs", className: "el-deck-holds", columns: ["Run", "Repository", "Phase", "State"] },
          observedLanes.map((lane, index) => {
            const id = text(lane.runId ?? lane.workflowId ?? lane.id, 200);
            const state = text(lane.status ?? lane.state ?? lane.temporalStatus, 100) ?? "Unknown";
            const reason = state === "safety_hold" && typeof lane.reason === "string" ? lane.reason : "";
            const summary = diagnosticSummary(reason
              .replace(/^Factory MR repair parked after non-retryable author refusal in \S+:\s+/i, "")
              .replace(/^activity failure ceiling reached \(\d+ consecutive\):\s*/i, "")
              .replace(/^Factory workspace [a-f0-9]{20,} branch differs/i, "Workspace branch differs"));
            return h("tr", { key: lane.runId ?? lane.workflowId ?? lane.id ?? index },
              h("th", { scope: "row" }, lane.issue ? h(IssueLink, { issue: lane.issue }) : number(lane.iid) !== null ? `MR !${lane.iid}` : id ? h("span", { title: id }, id.length > 24 ? `${id.slice(0, 24)}…` : id) : "Unidentified run"),
              h("td", null, text(lane.repo, 300) ?? "—"),
              h("td", null, text(lane.phase, 100) ?? "—"),
              h("td", null, h(Status, { label: state.replaceAll("_", " "), tone: attention.has(state) ? "warning" : "neutral" }),
                summary && summary !== reason.trim() ? h("details", null, h("summary", null, summary), h("pre", null, reason))
                  : summary ? h("div", { className: "el-deck-meta" }, summary) : null));
          })) : measured ? h("p", { role: "status" }, "No convergence runs were reported.") : null),
      h("details", null, h("summary", null, "Advanced event-log operations"),
        h("p", { className: "el-deck-meta" }, "Choose the event log that these actions will read or modify."),
        h("input", { "aria-label": "Convergence event log", placeholder: "Absolute events.jsonl path", value: eventsPath, onInput: (event) => setEventsPath(event.target.value) }),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-snapshot", "Project convergence graph", ["graph", "snapshot", eventsPath.trim()], "", "workbench-cli") }, "Project snapshot")),
        h("h3", null, "Update the selected event log"),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-reconcile", "Reconcile convergence dispatch", ["graph", "reconcile", eventsPath.trim()], "", "workbench-cli") }, "Reconcile dispatch")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence event JSON file", placeholder: "Path to the event JSON", value: eventFile, onInput: (event) => setEventFile(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !eventFile.trim(), onClick: () => onCli("graph-append", "Append convergence event", ["graph", "append", eventsPath.trim(), "--event-file", eventFile.trim()], "", "workbench-cli") }, "Append event")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence run ID", placeholder: "Telemetry run ID", value: runId, onInput: (event) => setRunId(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !runId.trim(), onClick: () => onCli("graph-pull", "Pull convergence run", ["graph", "pull", eventsPath.trim(), "--run-id", runId.trim()], "", "workbench-cli") }, "Pull and reconcile"))),
      feedback?.("graph-*"));
  }

  function Sync({ data, bookmark, viewState }) {
    const commit = data.commitSha;
    const seen = bookmark?.lastSeenSha;
    return h("section", { className: "el-deck-section el-operator-revision", "aria-label": "Tools source mirror" },
      h("h2", { "data-el-section-title": "" }, "vertical-int/tools · main"),
      h("div", { className: "el-deck-metric" },
        h("span", null, viewState === "current" ? "Latest mirrored commit" : "Last verified mirror head"),
        h("code", { title: commit }, commit.slice(0, 12))),
      h("details", null, h("summary", null, "Commit details"),
        h("p", null, h("code", null, commit)),
        typeof seen === "string" && /^[a-f0-9]{40}$/i.test(seen) ? h("p", { className: "el-deck-meta" },
          "Last changelog entry seen · ", h("code", { title: seen }, seen.slice(0, 12))) : null));
  }

  function Pipelines({ data, viewState }) {
    const [query, setQuery] = useState("");
    const loaded = list(data.pipelines);
    const rows = loaded.filter((pipeline) => matches(pipeline, query));
    const showDuration = rows.some((row) => row.stuck || number(row.durationMs) !== null);
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    return h(React.Fragment, null,
      h("div", { className: "el-deck-section" },
        project ? h("div", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, project)) : null,
        unavailable ? h(Notice, { title: "Pipelines unavailable", tone: "danger" }, error)
          : h("p", { className: "el-deck-meta" }, "Recent pipelines across branches and tags.")),
      rows.length > 0 && h(Distribution, { title: query.trim() ? "Matching pipeline results" : "Loaded pipeline results",
        entries: distributionByState(rows, pipeline => pipeline.status) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter loaded pipelines" })) : null,
      rows.length ? h(Table, { responsiveRows: true, label: "Pipelines", className: "el-deck-project-list", columns: showDuration ? ["Pipeline", "Status", "Source", "Duration"] : ["Pipeline", "Status", "Source"] },
        rows.map((pipeline, index) => {
          const id = number(pipeline.id) ?? text(pipeline.id, 100);
          const label = id == null ? "Open pipeline" : `#${id}`;
          const ref = text(pipeline.ref, 500);
          const mr = /^refs\/merge-requests\/(\d+)\/(?:head|merge)$/.exec(ref ?? "");
          const tone = ["failed", "canceled"].includes(pipeline.status) ? "danger" : pipeline.status === "success" ? "positive" : "neutral";
          return h("tr", { key: pipeline.id ?? index },
            h("td", { className: "el-deck-id" }, /^https:\/\//.test(pipeline.webUrl ?? "") ? h("a", { href: pipeline.webUrl, target: "_blank", rel: "noreferrer" }, label) : id == null ? "—" : label),
            h("td", null, h(Status, { label: text(pipeline.status, 100) ?? "Unknown", tone }), text(pipeline.failedJob ?? pipeline.runningJob, 300) ? h("div", null, text(pipeline.failedJob ?? pipeline.runningJob, 300)) : null),
            h("td", null, mr ? h(React.Fragment, null, `Merge request !${mr[1]}`, h("details", { className: "el-deck-ref" }, h("summary", null, "Raw ref"), h("code", null, ref))) : ref ?? "—"),
            showDuration ? h("td", null, pipeline.stuck ? `Stuck · ${formatDuration(pipeline.stuckMs)}` : number(pipeline.durationMs) !== null ? formatDuration(pipeline.durationMs) : "—") : null);
        })) : loaded.length ? h("p", { role: "status" }, "No pipelines match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no pipelines.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "No pipelines were reported for this project.") : null);
  }

  const formatSeconds = (value) => {
    const seconds = number(value) === null || value < 0 ? null : Math.round(value);
    return seconds === null ? null : seconds < 60 ? `${seconds}s` : seconds < 3600 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s`
      : `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m`;
  };
  const httpsUrl = (value) => /^https:\/\//.test(value ?? "") ? value : null;
  // Each status has its own outline as well as its own colour.
  const checkShapes = {
    success: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5 8.3l2.1 2.1L11 6" })],
    failed: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" })],
    running: () => [h("path", { key: "arc", d: "M8 1.5a6.5 6.5 0 1 1-6.5 6.5" }), h("circle", { key: "dot", cx: 8, cy: 8, r: 2.2, fill: "currentColor", stroke: "none" })],
    pending: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5, strokeDasharray: "2 2.4" })],
    canceled: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M3.5 12.5l9-9" })],
    manual: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M6.6 5.3v5.4L11 8z", fill: "currentColor" })],
    skipped: () => [h("path", { key: "mark", d: "M3 4l4 4-4 4M9 4l4 4-4 4" })],
    unknown: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("circle", { key: "dot", cx: 8, cy: 8, r: 1, fill: "currentColor" })],
  };
  function CheckIcon({ status, label }) {
    const kind = checkKind(status);
    const name = label ?? CHECK_KINDS[kind][0];
    return h("svg", { className: "el-checks-icon", "data-check": kind, role: "img", "aria-label": name, width: 16, height: 16, viewBox: "0 0 16 16",
      fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, h("title", null, name), checkShapes[kind]());
  }
  function CheckJob({ job }) {
    const name = text(job.name, 300) ?? "Unnamed job";
    const failed = job.status === "failed";
    const reason = failed ? text(job.failureReason, 200) : null;
    const duration = formatSeconds(job.duration);
    const url = httpsUrl(job.webUrl);
    return h("li", { className: "el-checks-job" },
      h(CheckIcon, { status: job.status }),
      h("span", { className: "el-checks-name" }, name),
      reason ? h("code", { className: "el-checks-reason" }, reason) : null,
      failed && job.allowFailure ? h("span", { className: "el-deck-meta" }, "allowed to fail") : null,
      duration ? h("span", { className: "el-deck-meta" }, duration) : null,
      url ? h("a", { href: url, target: "_blank", rel: "noreferrer", "aria-label": `Log for ${name}` }, "Log") : null);
  }
  function CheckStages({ stages, downstream = [], failedOnly, heading = "h3" }) {
    const placed = new Set(list(stages).map((stage) => stage?.name));
    // A downstream pipeline whose stage was not reported still has to appear.
    const groups = [...list(stages), ...[...new Set(downstream.map((entry) => entry.stage))].filter((name) => !placed.has(name)).map((name) => ({ name, jobs: [] }))];
    return groups.map((stage, index) => {
      const jobs = list(stage?.jobs).filter((job) => job && (!failedOnly || job.status === "failed"));
      const triggered = downstream.filter((entry) => entry.stage === stage?.name && (!failedOnly || downstreamFailed(entry)));
      if (!jobs.length && !triggered.length) return null;
      return h("section", { key: `${stage.name}:${index}`, className: "el-checks-stage" },
        h(heading, null, text(stage.name, 200) ?? "Stage"),
        jobs.length ? h("ul", { className: "el-checks-jobs" }, jobs.map((job, jobIndex) => h(CheckJob, { key: job.id ?? jobIndex, job }))) : null,
        triggered.map((entry, entryIndex) => h(CheckDownstream, { key: `${entry.name}:${entryIndex}`, entry, failedOnly })));
    });
  }
  function CheckDownstream({ entry, failedOnly }) {
    const name = text(entry.name, 300) ?? "Downstream pipeline";
    const target = entry.pipeline;
    const url = httpsUrl(target?.webUrl);
    const reason = entry.status === "failed" ? text(entry.failureReason, 200) : null;
    const error = text(entry.error, 500);
    return h("div", { className: "el-checks-downstream", role: "group", "aria-label": `Downstream pipeline ${name}` },
      h("div", { className: "el-checks-job" },
        h(CheckIcon, { status: target?.status ?? entry.status }),
        h("strong", { className: "el-checks-name" }, name),
        target ? url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${target.id}`) : h("span", { className: "el-deck-meta" }, `Pipeline #${target.id}`)
          : h("span", { className: "el-deck-meta" }, "No downstream pipeline was started"),
        reason ? h("code", { className: "el-checks-reason" }, reason) : null),
      error ? h("p", { className: "el-checks-error", role: "status" }, `This pipeline’s jobs could not be read: ${error}`) : null,
      target?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
      target ? h(CheckStages, { stages: target.stages, failedOnly, heading: "h4" }) : null);
  }
  function CheckCommit({ commit, open, onToggle, failedOnly, regionId, missingPipelineLabel }) {
    const pipeline = commit.pipeline;
    const title = text(commit.title, 300) ?? "Untitled commit";
    const author = text(pipeline?.user, 200) ?? text(commit.authorName, 200);
    const when = commit.committedAt ?? pipeline?.createdAt;
    const duration = formatSeconds(pipeline?.duration);
    const summary = pipeline ? checksSummary(pipeline) : "";
    const error = text(pipeline?.error, 1000);
    const partial = Boolean(error) || downstreamOf(pipeline).some((entry) => entry?.error);
    const url = httpsUrl(pipeline?.webUrl);
    const downstream = downstreamOf(pipeline).filter(Boolean);
    return h("li", { className: "el-checks-commit" },
      h("button", { type: "button", className: "el-checks-toggle", "aria-expanded": open, "aria-controls": regionId, onClick: onToggle },
        h("svg", { className: "el-checks-chevron", viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true }, h("path", { d: "M4.5 2.5L8 6l-3.5 3.5" })),
        h(CheckIcon, { status: pipeline?.status ?? "unknown", label: pipeline ? undefined : missingPipelineLabel }),
        h("span", null,
          h("span", { className: "el-checks-title" }, title),
          h("span", { className: "el-checks-facts el-deck-meta" },
            h("code", null, text(commit.shortSha, 40) ?? commit.sha.slice(0, 8)),
            author ? h("span", null, author) : null,
            when ? h(Time, { value: when }) : null,
            duration ? h("span", null, `Ran ${duration}`) : null,
            partial ? h(Status, { label: "Partial", tone: "warning" }) : null),
          h("span", { className: "el-checks-facts el-deck-meta" }, pipeline ? summary || "No jobs reported" : missingPipelineLabel))),
      open ? h("div", { id: regionId, className: "el-checks-body", role: "region", "aria-label": `Checks for ${title}` },
        pipeline ? h("p", { className: "el-deck-meta" },
          url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${pipeline.id}`) : `Pipeline #${pipeline.id}`,
          ` · ${CHECK_KINDS[checkKind(pipeline.status)][0]}`) : null,
        error ? h("p", { className: "el-checks-error", role: "status" }, `Some of this pipeline could not be read: ${error}`) : null,
        pipeline?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
        pipeline ? h(CheckStages, { stages: pipeline.stages, downstream, failedOnly }) : null,
        pipeline && failedOnly && !commitHasFailure(commit) ? h("p", { className: "el-deck-meta" }, "No failed jobs.") : null) : null);
  }
  function Checks({ data }) {
    const [failedOnly, setFailedOnly] = useState(false);
    const [open, setOpen] = useState(() => new Set());
    const baseId = React.useId();
    const commits = list(data.commits).filter((commit) => text(commit?.sha));
    const shown = failedOnly ? commits.filter(commitHasFailure) : commits;
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const missingPipelineLabel = error || data.available === false ? "Pipeline status unavailable" : "No pipeline reported";
    const updated = number(data.generatedAt);
    const toggle = (sha) => setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(sha)) next.add(sha);
      return next;
    });
    return h(React.Fragment, null,
      h("div", { className: "el-checks-head" },
        h("p", { className: "el-deck-meta" }, "Commits on ", h("strong", null, text(data.ref, 100) ?? "main"), project ? " of " : null, project ? h("strong", null, project) : null,
          updated !== null ? h(React.Fragment, null, " · Last updated ", h("time", { dateTime: new Date(updated).toISOString(), title: formatTime(updated) }, new Date(updated).toLocaleTimeString())) : null),
        commits.length ? h("label", { className: "el-checks-filter" },
          h("input", { type: "checkbox", checked: failedOnly, onChange: (event) => setFailedOnly(event.target.checked) }), "Failed only") : null),
      !commits.length && (data.available === false || error) ? h(Notice, { title: "Checks unavailable", tone: "danger" }, error ?? "GitLab did not return the commits on main.")
        : error ? h(Notice, { title: "Some CI data could not be read", tone: "warning" }, error) : null,
      shown.length ? h("ul", { className: "el-checks-list", "aria-label": "Commits and their checks" }, shown.map((commit) =>
        h(CheckCommit, { key: commit.sha, commit, failedOnly, missingPipelineLabel, open: open.has(commit.sha), regionId: `${baseId}-${commit.sha}`, onToggle: () => toggle(commit.sha) })))
        : commits.length ? h("p", { role: "status" }, "No failures among the reported checks.")
        : data.available !== false && !error ? h("p", { role: "status" }, "No commits were reported for main.") : null);
  }

  function Notifications({ data, viewState, onNavigate }) {
    const [query, setQuery] = useState("");
    const alerts = list(data.alerts).filter(Boolean);
    const kinds = {
      "pipeline-failed": { title: "Pipeline failed", next: "Open the pipeline and check the first failed job." },
      "mr-stalled": { title: "Merge request needs a follow-up", next: "Open the merge request and check what is waiting." },
      "credential-unhealthy": { title: "Credential needs attention", next: "Check credential health in Setup health." },
      "disk-low": { title: "Disk space is low", next: "Open Hygiene to scan worktrees and preview what can be reclaimed." },
      "release-backlog": { title: "Managed releases need cleanup", next: "Inspect the release retention status before reclaiming disk space." },
      "agentgraph-replay-backlog": { title: "Agent graph replay is behind", next: "Check Agent graph before relying on its newest relationships." },
    };
    const routes = new Map([
      ["credential-unhealthy", ["setup-health", "Open Setup health"]], ["release-backlog", ["setup-health", "Inspect release retention", "cli-release-retention"]],
      ["disk-low", ["hygiene", "Open Hygiene"]], ["agentgraph-replay-backlog", ["agent-graph", "Open Agent graph"]],
    ]);
    const notices = alerts.map((alert, index) => {
      const kind = text(alert.kind, 100);
      const raw = text(alert.text, 4000)?.trim() ?? "";
      const commandMarker = /(?:\s+[—–]\s+|\n\s*)(?:run|inspect|repair|command)\s*:\s*/i.exec(raw);
      const command = commandMarker ? raw.slice(commandMarker.index + commandMarker[0].length).trim() : "";
      const impact = commandMarker ? raw.slice(0, commandMarker.index).trim() : raw;
      const releases = kind === "release-backlog" && /^managed-release estate backlogged: (\d+) release\(s\) on disk$/i.exec(impact);
      const copy = Object.hasOwn(kinds, kind) ? kinds[kind] : null;
      return {
        key: `${alert.webUrl ?? kind}:${index}`,
        title: copy?.title ?? (kind?.split(/[-_]/).filter(Boolean).map((part, i) => i === 0 ? part[0].toUpperCase() + part.slice(1) : part).join(" ") || "Notification"),
        kind, releaseSummary: Boolean(releases), impact: releases ? `${releases[1]} managed ${releases[1] === "1" ? "release" : "releases"} on disk` : impact, command, next: copy?.next ?? null,
        route: routes.get(kind),
        link: typeof alert.webUrl === "string" && /^https:\/\//.test(alert.webUrl) ? alert.webUrl : null,
      };
    });
    const visible = notices.filter((notice) => matches({ title: notice.title, impact: notice.impact }, query.trim()));
    const byAction = new Map();
    for (const notice of visible) {
      if (!byAction.has(notice.title)) byAction.set(notice.title, []);
      byAction.get(notice.title).push(notice);
    }
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);
    const total = number(data.count) ?? alerts.length;
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Notification source unavailable", tone: "warning" }, "Refresh to check for current alerts.") : null,
      alerts.length > 1 || query.trim() ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter notifications" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${total} alerts`)) : null,
      visible.length ? [...byAction].map(([title, items]) => h("section", { key: title, className: "el-deck-section el-operator-notification" },
        h("div", { className: "el-deck-head-title" }, h("h2", null, title),
          items.length === 1 && items[0].releaseSummary ? h("span", { className: "el-deck-meta" }, items[0].impact) : null),
        items.map((notice) => h("article", { key: notice.key, className: "el-deck-account" },
        notice.impact && (items.length > 1 || !notice.releaseSummary) ? h(RichText, { text: notice.impact }) : null,
        notice.next ? h("p", { className: "el-deck-meta" }, notice.next) : null,
        notice.link ? h("a", { href: notice.link, target: "_blank", rel: "noreferrer" }, notice.kind === "pipeline-failed" ? "Open affected pipeline" : notice.kind === "mr-stalled" ? "Open affected merge request" : "Open source") : null,
        Array.isArray(notice.route) ? h("button", { type: "button", onClick: () => onNavigate(notice.route[0], null, false, notice.route[2]) }, notice.route[1]) : null,
        notice.command ? h("details", null, h("summary", null, "Show inspection command"),
          h("pre", null, h("code", null, notice.command))) : null))))
        : alerts.length ? h("p", { role: "status" }, "No loaded alerts match this search.")
        : unavailable ? null : total > 0 ? h(Notice, { title: "Alert details unavailable", tone: "warning" },
          `The last snapshot reported ${formatNumber(total)} alerts without details. Refresh to check the alert list.`)
          : h("p", { role: "status" }, retained ? "The last snapshot contained no alerts. Current alerts have not been verified." : "No notifications were reported."));
  }

  function Presence({ data }) {
    const [query, setQuery] = useState("");
    const loaded = list(data.sessions);
    const sessions = loaded.filter((session) => matches(session, query));
    const identityCollisions = list(data.collisions).length;
    const issueOverlaps = list(data.issueOverlaps).length;
    const worktreeCollisions = loaded.filter((session) => session.worktreeCollision).length;
    const hasConflicts = identityCollisions || issueOverlaps || worktreeCollisions || loaded.some((session) => session.collision || session.issueOverlap);
    const unavailable = data.available === false;
    const groups = new Map();
    const idle = (session) => session.status?.toLowerCase() === "idle";
    const activeTeammates = new Set(loaded.filter((row) => !idle(row) && row.who).map((row) => row.who)).size;
    const checked = Array.isArray(data.collisions) && Array.isArray(data.issueOverlaps) || loaded.some((row) => typeof row.collision === "boolean");
    function flags(session) {
      return [
        session.collision ? "Identity collision" : null,
        session.issueOverlap ? "Issue overlap" : null,
        session.worktreeCollision ? "Worktree collision" : null,
      ].filter(Boolean);
    }
    for (const session of sessions) {
      const issue = text(session.linearIssue, 100)?.trim();
      const who = text(session.who, 200)?.trim();
      const key = `${issue ? `issue:${issue}` : `teammate:${who ?? ""}`}:${idle(session) ? "idle" : "active"}`;
      if (!groups.has(key)) groups.set(key, { key, issue, who, rows: [], hasConflict: false });
      const group = groups.get(key);
      const sessionFlags = flags(session);
      group.rows.push({ session, flags: sessionFlags });
      group.hasConflict ||= sessionFlags.length > 0;
    }
    const grouped = [...groups.values()];
    for (const group of grouped) {
      const flags = group.rows[0].flags.join(" · ");
      if (flags && group.rows.length > 1 && group.rows.every((row) => row.flags.join(" · ") === flags)) group.sharedConflict = flags;
    }
    function sessionTable(label, tableGroups) {
      const showConflicts = tableGroups.some((group) => group.hasConflict && !group.sharedConflict);
      return h(Table, { label, responsiveRows: true, columns: showConflicts ? ["Session", "Branch", "State", "Conflicts"] : ["Session", "Branch", "State"],
        groups: tableGroups.map((group) => ({
          id: group.key,
          label: h(React.Fragment, null, group.issue ? h(IssueLink, { issue: group.issue }) : group.who || "Unknown teammate", " ",
            h("span", { className: "el-deck-count" }, formatNumber(group.rows.length)),
            group.sharedConflict ? h("div", null, h(Status, { label: group.sharedConflict, tone: "warning" })) : null),
          rows: group.rows.sort((a, b) => b.flags.length - a.flags.length).map(({ session, flags: sessionFlags }, index) => {
            const harness = text(session.harness, 50) ?? "Unknown harness";
            const id = text(session.sessionId, 200);
            return h("tr", { key: id ?? index },
              h("th", { scope: "row", title: id ?? undefined },
                group.issue ? text(session.who, 200) ?? "Unknown teammate" : harness,
                group.issue ? h("div", { className: "el-deck-meta" }, harness) :
                  id ? h("div", { className: "el-deck-meta" }, id.length > 14 ? id.slice(0, 8) + "…" + id.slice(-4) : id) : null),
              h("td", null, text(session.branch, 300) ?? "—"),
              h("td", null, stateLabel(session.status)),
              showConflicts ? h("td", null, group.sharedConflict ? null : sessionFlags.length ? h(Status, { label: sessionFlags.join(" · "), tone: "warning" }) : "—") : null);
          }),
        })),
      });
    }
    const conflicts = grouped.filter((group) => group.hasConflict);
    const other = grouped.filter((group) => !group.hasConflict && !idle(group.rows[0].session));
    const idleGroups = grouped.filter((group) => !group.hasConflict && idle(group.rows[0].session));
    const conflictSummary = [
      identityCollisions ? `${formatNumber(identityCollisions)} identity ${identityCollisions === 1 ? "collision" : "collisions"}` : null,
      issueOverlaps ? `${formatNumber(issueOverlaps)} issue ${issueOverlaps === 1 ? "overlap" : "overlaps"}` : null,
      worktreeCollisions ? `${formatNumber(worktreeCollisions)} ${worktreeCollisions === 1 ? "session" : "sessions"} with worktree collisions` : null,
    ].filter(Boolean).join(" · ");
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Team presence unavailable", tone: "danger" }, text(data.error, 1000)) : null,
      grouped.length > 0 && h(Distribution, { title: query.trim() ? "Matching team sessions" : "Loaded team sessions", entries: [
        { label: "Need coordination", value: conflicts.reduce((sum, group) => sum + group.rows.length, 0), tone: "warning" },
        { label: "Active", value: other.reduce((sum, group) => sum + group.rows.length, 0), tone: "primary" },
        { label: "Idle", value: idleGroups.reduce((sum, group) => sum + group.rows.length, 0), tone: "neutral" },
      ] }),
      hasConflicts ? h(Status, { label: conflictSummary || "Conflicts reported", tone: "warning" })
        : !unavailable && loaded.length ? h("p", { className: "el-deck-meta" }, checked ? "No conflicts reported." : "Conflict coverage unknown.") : null,
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter team agents", placeholder: "Teammate, issue, or branch…" }),
        h("p", { className: "el-deck-meta" }, `${activeTeammates} active ${activeTeammates === 1 ? "teammate" : "teammates"} · ${formatNumber(loaded.length)} loaded ${loaded.length === 1 ? "session" : "sessions"}`)) : null,
      conflicts.length ? h("section", { className: "el-deck-section" }, h("h2", null, "Needs coordination"), sessionTable("Team sessions needing coordination", conflicts)) : null,
      other.length ? h("section", { className: "el-deck-section" }, h("h2", null, conflicts.length ? "Other active sessions" : "Active sessions"),
        sessionTable("Active team sessions", other)) : null,
      idleGroups.length ? h("details", { open: query.trim() ? true : undefined }, h("summary", null, `Idle sessions (${idleGroups.reduce((total, group) => total + group.rows.length, 0)})`),
        sessionTable("Idle team sessions", idleGroups)) : null,
      !sessions.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No sessions match this filter." : "No active team sessions.") : null);
  }

  function VisualEvidence({ data, operation, onAction, viewState, feedback }) {
    const review = data.review;
    const upload = data.uploadProgress;
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);
    const uploading = upload && !upload.done;
    const total = number(upload?.total);
    const uploaded = number(upload?.uploaded);
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Visual evidence source unavailable", tone: "warning" },
        text(data.error, 1000) ?? "Refresh to check the capture and review queue.") : null,
      review ? h("section", { className: "el-deck-section", "aria-label": "Visual review" },
        h("div", { className: "el-deck-account-head el-operator-review-head" },
          h("div", null,
            h("h2", null, text(review.title, 500) ?? "Visual evidence review"),
            h("p", { className: "el-deck-meta" }, [
              text(review.repo ?? review.project, 250),
              review.mrIid ? `Merge request !${review.mrIid}` : null,
              number(review.shotCount) === null ? "Capture count unknown" : `${formatNumber(review.shotCount)} captures`,
              number(review.replyCount) === null ? null : `${formatNumber(review.replyCount)} replies`,
            ].filter(Boolean).join(" · "))),
          h(Status, { label: text(review.status, 100)?.replaceAll("_", " ") ?? "Review state unknown", tone: "neutral" })),
        retained ? h("p", { className: "el-deck-meta" }, "This review comes from the last observation. Refresh for the latest reply count.") : null,
        h("div", { className: "el-deck-toolbar" },
          h("button", { type: "button", className: "el-deck-strong", disabled: operation?.busy, onClick: () => onAction("openVisualEvidence", "Open visual review", { review }) }, "Open review"),
          number(review.replyCount) > 0 ? h("button", { type: "button", disabled: operation?.busy, onClick: () => onAction("ingestVisualEvidence", "Ingest visual replies", { review }) }, "Import review replies") : null)) : null,
      feedback?.("visual:*"),
      uploading ? h("section", { className: "el-deck-section", "aria-label": "Capture upload" },
        h("h2", null, retained ? "Last reported capture upload" : "Capture upload"),
        h("div", { role: "status", className: "el-deck-toolbar el-operator-upload" },
          total > 0 ? h("progress", { max: total, value: uploaded ?? undefined, "aria-label": "Capture upload progress" }) : null,
          h("div", null, total > 0 && uploaded !== null ? `${formatNumber(uploaded)} of ${formatNumber(total)} captures uploaded` : "Upload progress is not yet known.",
            upload.component ? h("div", { className: "el-deck-meta" }, text(upload.component, 200)) : null))) : null,
      !review && !uploading && !unavailable ? h(Notice, { title: retained ? "No reviews in the last observation" : "No captures waiting for review", tone: retained ? "warning" : "neutral" },
        retained ? "Refresh to check for new captures." : "This machine’s el-visual-evidence capture queue is empty. Start a capture from the working tree. Buzz thread attachments stay with their conversations.") : null);
  }

  function Workflows({ data, operation, onCli, feedback, exactRun }) {
    const [view, setView] = useState("runs");
    const [query, setQuery] = useState("");
    const loaded = list(data.runs);
    const lastUpdate = (run) => new Date(run.updatedAt ?? "").getTime() || 0;
    const runs = loaded.filter((run) => (!exactRun || run.workflowId === exactRun) && matches(run, query)).sort((a, b) => lastUpdate(b) - lastUpdate(a));
    const gates = runs.filter((run) => run.status === "paused");
    const failures = runs.filter((run) => run.status === "failed");
    const other = runs.filter((run) => !["paused", "failed"].includes(run.status));
    const unavailable = data.available === false;
    const [definitions, setDefinitions] = useState(null);
    const [selected, setSelected] = useState("");
    const [decision, setDecision] = useState(null);
    const decisionListId = React.useId();
    const failedHeading = useRef(null);
    const otherHeading = useRef(null);
    const chosen = definitions?.find((workflow) => workflow.id === selected);
    const [definitionsError, setDefinitionsError] = useState("");
    async function loadDefinitions() {
      setDefinitionsError("");
      const output = await onCli("workflow-definitions", "Load workflow definitions", ["workflow", "list", "--json"]);
      if (typeof output !== "string") return;
      try {
        const parsed = JSON.parse(output);
        if (!Array.isArray(parsed)) throw new Error("Missing definitions list");
        const values = parsed.filter((workflow) => typeof workflow?.id === "string" && OPERATION_ID.test(workflow.id));
        setDefinitions(values);
        setSelected((current) => values.some((workflow) => workflow.id === current) ? current : "");
      } catch { setDefinitionsError("The runtime returned an unreadable definitions list. Reload definitions to retry."); }
    }
    function runTable(label, rows, approve = false) {
      const columns = approve ? ["Workflow", "Step and progress", "Updated", "Decision"] : ["Workflow", "Status", "Step and progress", "Updated"];
      return h(Table, { label, columns, responsiveRows: !approve, className: approve ? "el-deck-gates" : undefined }, rows.map((run, index) => {
        const id = text(run.workflowId, 200);
        const stepName = text(run.stepName, 500)?.trim();
        const detail = text(run.detail, 2000)?.trim();
        const step = number(run.stepIndex);
        const completed = number(run.okSteps);
        const progress = [
          completed == null ? null : `${formatNumber(completed)} complete`,
          step == null ? null : `Step ${formatNumber(step)}`,
        ].filter(Boolean).join(" · ");
        const tone = approve ? "warning" : run.status === "failed" ? "danger" : "neutral";
        const title = text(run.title, 500) ?? id ?? "Unnamed workflow";
        const showId = id && title !== id;
        const showDetail = detail && detail !== stepName;
        const actionable = approve && OPERATION_ID.test(run.workflowId ?? "");
        const expanded = actionable && decision === id;
        const detailId = `${decisionListId}-decision-${index}`;
        const receipt = actionable ? feedback?.(`approve:${id}`, `reject:${id}`) : null;
        return h(React.Fragment, { key: `${id ?? ""}:${run.updatedAt ?? ""}:${index}` }, h("tr", { "data-selected": expanded || undefined },
          h("td", null, h("strong", null, title)),
          approve ? null : h("td", null, h(Status, { label: stateLabel(run.status), tone })),
          h("td", null,
            stepName ? h("div", { className: "el-deck-strong" }, stepName) : null,
            progress ? h("div", { className: "el-deck-meta" }, progress) : null,
            showDetail || showId ? h("details", null, h("summary", null, "Run details"),
              showDetail ? h("p", null, detail) : null, showId ? h("code", null, id) : null) : null,
            !stepName && !detail && !progress && !showId ? "—" : null),
          h("td", null, h("span", { className: "el-deck-update-label", "aria-hidden": true }, "Updated "), h(Time, { value: run.updatedAt })),
          approve ? h("td", null, actionable ? h("button", { type: "button", "aria-expanded": expanded,
            "aria-controls": expanded ? detailId : undefined, disabled: operation?.busy,
            onClick: () => setDecision(expanded ? null : id) }, "Review decision") : "Workflow ID unavailable") : null),
          expanded || receipt ? h("tr", null, h("td", { id: detailId, colSpan: columns.length, className: "el-deck-decision-detail" },
            expanded ? h(React.Fragment, null,
              h("p", null, "Approving continues ", h("strong", null, title), " beyond this gate. Rejecting marks this step failed."),
              h("p", { className: "el-deck-meta" }, h("code", null, id)),
              h("div", { className: "el-deck-table-actions" },
                h("button", { type: "button", className: "el-deck-positive", disabled: operation?.busy, onClick: () => onCli(`approve:${id}`, `Approve ${id}`, workflowArgs("resume", id, "approve")) }, "Approve and resume"),
                h("button", { type: "button", className: "el-deck-danger", disabled: operation?.busy, onClick: () => onCli(`reject:${id}`, `Reject ${id}`, workflowArgs("resume", id, "reject")) }, "Reject this step"))) : null,
            receipt)) : null);
      }));
    }
    return h(React.Fragment, null,
      h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workflow views" },
        [["runs", "Runs"], ["definitions", "Definitions"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": view === id, onClick: () => {
          setView(id);
          if (id === "definitions" && definitions === null && !operation?.busy) void loadDefinitions();
        } }, label))),
      view === "definitions" ? h("section", { className: "el-deck-section", "aria-label": "Workflow definitions" },
        h("div", { className: "el-deck-toolbar el-deck-definitions" },
          definitions?.length ? h("select", { "aria-label": "Workflow to run", value: selected, onChange: (event) => setSelected(event.target.value) }, h("option", { value: "" }, "Choose a definition"), definitions.map((workflow) => h("option", { key: workflow.id, value: workflow.id }, text(workflow.name, 500) ?? workflow.id))) : null,
          definitions?.length ? h("button", { type: "button", disabled: operation?.busy || !selected, onClick: () => onCli(`run:${selected}`, `Run ${selected}`, workflowArgs("run", selected)) }, chosen ? `Run ${text(chosen.name, 500) ?? chosen.id}` : "Run workflow") : null,
          h("button", { type: "button", className: definitions?.length ? "el-deck-quiet" : undefined, disabled: operation?.busy, onClick: loadDefinitions }, definitions ? "Reload definitions" : "Load definitions")),
        chosen ? h("p", { className: "el-deck-meta" }, text(chosen.description, 800) ?? "Starts a new workflow run.", number(chosen.steps) !== null ? ` · ${chosen.steps} steps` : null, " · ", h("code", null, chosen.id)) : null,
        definitions === null || operation?.busy || operation?.error ? feedback?.("workflow-definitions") : null,
        chosen ? feedback?.(`run:${chosen.id}`) : null,
        definitionsError ? h("p", { role: "alert" }, definitionsError) : definitions?.length === 0 ? h("p", { role: "status" }, "No workflow definitions are available.") : null)
        : h(React.Fragment, null,
          unavailable ? h(Notice, { title: "Workflow runs unavailable", tone: "danger" }, text(data.error, 1000)) : null,
          runs.length > 0 && h(Distribution, { title: query.trim() ? "Matching runs" : "Loaded workflow runs", entries: [
            { label: "Need a decision", value: gates.length, tone: "warning" }, { label: "Failed", value: failures.length, tone: "danger" },
            { label: "Other runs", value: other.length, tone: "primary" },
          ] }),
          loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter workflow runs", placeholder: "Workflow, step, or status…" })) : null,
          gates.length && (failures.length || other.length) ? h("div", { className: "el-deck-toolbar" },
            failures.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => failedHeading.current?.focus() }, `Failed runs (${failures.length})`) : null,
            other.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => otherHeading.current?.focus() }, `Other runs (${other.length})`) : null) : null,
          operation && /^(approve|reject):/.test(operation.id) && !gates.some((run) => operation.id.endsWith(`:${run.workflowId}`)) ? feedback?.(operation.id) : null,
          gates.length ? h("section", { className: "el-deck-section" }, h("h2", { "aria-label": `Needs a decision, ${formatNumber(gates.length)} ${gates.length === 1 ? "run" : "runs"}` },
          "Needs a decision", h("span", { className: "el-deck-count" }, formatNumber(gates.length))), runTable("Workflow runs awaiting a decision", gates, true)) : null,
          failures.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: failedHeading, tabIndex: -1 }, "Failed runs"), runTable("Failed workflow runs", failures)) : null,
          other.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: otherHeading, tabIndex: -1 }, "Other runs"), runTable("Other workflow runs", other)) : null,
          !runs.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No workflow runs match this filter." : "No workflow runs are reported.") : null));
  }

  const noSubscribe = () => () => {};
  const noSnapshot = () => null;
  function NoticeTime({ at }) {
    return h("time", { dateTime: at }, new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  }

  function WorkspaceTimeline({ notice, connection }) {
    const [result, setResult] = useState({ status: "idle" });
    const reading = useRef(null);
    const mounted = useRef(false);
    useEffect(() => {
      mounted.current = true;
      return () => { mounted.current = false; reading.current?.abort(); };
    }, []);
    const current = () => {
      const now = ctx.relay?.snapshot?.();
      return mounted.current && inFactoryCommunity(now) && now.session === connection.session && now.generation === connection.generation;
    };
    async function load() {
      if (reading.current || !current()) return;
      const abort = new AbortController();
      reading.current = abort;
      setResult({ status: "loading" });
      try {
        // The authenticated read can outlast Buzz's five-second fixed-command deadline.
        const output = await runDeckProcess(host, [], {
          processId: "factory-workspace-timeline", input: notice.decision, maxOutputLength: 32768, signal: abort.signal,
        });
        const rows = factoryTimeline(output);
        if (current()) setResult({ status: "ready", rows });
      } catch {
        if (current()) setResult({ status: "error" });
      } finally {
        reading.current = null;
      }
    }
    const rows = result.rows ?? [];
    const decision = rows.find(row => row.kind === "decision" && row.id === notice.decision);
    const event = rows.find(row => row.kind === "event" && decision?.mailboxIds?.includes(row.id) &&
      row.thresholdMinutes !== undefined && Object.hasOwn(row, "lastReceiptAt"));
    const elapsedMinutes = event?.lastReceiptAt ? Math.floor((Date.parse(decision.at) - Date.parse(event.lastReceiptAt)) / 60_000) : null;
    const elapsed = elapsedMinutes === 0 ? "less than a minute" : elapsedMinutes === 1 ? "1 minute" : `${elapsedMinutes} minutes`;
    function history(items) {
      return h("ol", { className: "factory-history" }, items.map(row => h("li", { key: row.kind + row.id },
        h(NoticeTime, { at: row.at }), row.summary)));
    }
    return h("article", { "data-factory-notice": "audit" },
      h("p", { className: "factory-label" }, "Needs investigation"),
      h("h3", null, "Factory workspace sync is overdue"),
      h("p", null, event
        ? h(React.Fragment, null, event.lastReceiptAt === null ? "No sync receipt had arrived." :
          elapsedMinutes >= 0 ? `The last receipt arrived ${elapsed} before this alert.` : "The recorded receipt is later than this alert.",
          ` Alert threshold: ${event.thresholdMinutes} minute${event.thresholdMinutes === 1 ? "" : "s"}.`)
        : "The audit raised this alert after the expected sync receipt failed to arrive."),
      h("details", { onToggle: e => { if (e.currentTarget.open && result.status === "idle") void load(); } },
        h("summary", null, "Inspect timeline"),
        h("div", { className: "factory-detail" },
          h("p", null, "Alert raised ", h(NoticeTime, { at: notice.at })),
          event?.lastReceiptAt && h("p", null, "Last receipt ", h(NoticeTime, { at: event.lastReceiptAt })),
          result.status === "loading" && h("p", { role: "status" }, "Loading workspace sync history…"),
          result.status === "error" && h(React.Fragment, null,
            h("p", { role: "status" }, "Timeline unavailable. Check your Control Panel access and the installed Factory timeline helper."),
            h("button", { type: "button", onClick: load }, "Retry timeline")),
          result.status === "ready" && h(React.Fragment, null,
            !decision && h("p", null, rows.length ? "This decision is outside the returned history." : "No history was returned for this workspace sync."),
            decision && !event && h("p", null, "Receipt timing is unavailable for this decision."),
            rows.length > 0 && history(rows.slice(0, 4)),
            rows.length > 4 && h("details", null, h("summary", null, `Earlier entries (${rows.length - 4})`), history(rows.slice(4)))),
          h("details", null, h("summary", null, "Show recorded identifiers"),
            h("dl", { className: "factory-identifiers" },
              h("dt", null, "Decision"), h("dd", null, "#" + notice.decision),
              h("dt", null, "Entity"), h("dd", null, FACTORY_WORKSPACE),
              h("dt", null, "Audit event"), h("dd", null, "source.silent"))))));
  }

  function FactoryNotice({ message }) {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    const notice = parseFactoryNotice(message);
    if (!notice || !inFactoryCommunity(connection)) return h("span", null, message.content);
    const issueLink = label => h("a", { href: FACTORY_ISSUE_URL + notice.issue, target: "_blank", rel: "noopener noreferrer" }, label);
    if (notice.kind === "audit") return h(WorkspaceTimeline, {
      key: JSON.stringify([connection.scope, connection.generation, message.id]), notice, connection });
    if (notice.kind === "complete") return h("article", { "data-factory-notice": "complete" },
      h("p", null, issueLink(notice.issue), " · Repair complete"),
      notice.reason && h("details", null, h("summary", null, "Details"), h("p", { className: "factory-detail" }, notice.reason)));
    const insufficient = notice.groups.get("insufficient references") ?? [];
    const label = { "insufficient references": "Insufficient references", "no floor earned": "No floor earned",
      "floor earned": "Floor earned", "accruing nothing": "Accruing nothing" };
    return h("article", { "data-factory-notice": "weekly" },
      h("h3", null, "Weekly calibration", notice.replay !== null && ` · ${notice.replay.toLocaleString()} decisions replayed`),
      insufficient.length > 0 && h("p", null, insufficient.length === 1 ? "Insufficient references for " + insufficient[0] + "." :
        `${insufficient.length} categories have insufficient references.`),
      !notice.groups.size && h("p", null, "No calibration category has a recorded decision."),
      notice.replayStatus === "orchestrator replay skipped (ledger unreadable)" && h("p", null, "Replay skipped because the decision ledger was unreadable."),
      notice.replayStatus === "no orchestrator decisions in window" && h("p", null, "No Orchestrator decisions in this period."),
      h("details", null, h("summary", null, "Show findings"),
        h("dl", null, Object.keys(label).filter(key => notice.groups.has(key)).map(key => h("div", { key, className: "factory-group" },
          h("dt", null, label[key]), h("dd", null, notice.groups.get(key).join(", "))))),
        issueLink("Open report issue " + notice.issue)));
  }

  ctx.conversation?.registerMessage?.({ id: "factory-activity", title: "Factory activity",
    matches: message => inFactoryCommunity(ctx.relay?.snapshot?.()) && Boolean(parseFactoryNotice(message)), component: FactoryNotice });
  function WorkThreadTitle({ session, row, fallback }) {
    const cached = session.channels?.window?.(row.channelId)?.rows?.find((m) => m.id === row.threadId);
    const [content, setContent] = useState(cached?.content);
    useEffect(() => {
      if (!session.thread) return;
      const view = session.thread(row.channelId, row.threadId, { exact: true });
      const update = () => {
        const snap = view.snapshot();
        if (snap.targetStatus === "ready") setContent(snap.target?.id === row.threadId ? snap.target.content : undefined);
        else if (snap.targetStatus === "unavailable" || snap.targetStatus === "error") setContent(undefined);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, row.channelId, row.threadId]);
    return content?.split("\n").find((line) => line.trim())?.trim().slice(0, 100) || fallback;
  }
  function SessionConversations({ session, open, channelId, threadId }) {
    const QuestionShortcut = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => ctx.panels?.resolve?.("enrichlayer.coding:question-shortcut")?.component);
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    const profiles = useSyncExternalStore(session.profiles?.subscribe ?? noSubscribe, session.profiles?.snapshot ?? noSnapshot, noSnapshot);
    const channels = list(directory?.channels);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const writable = channels.filter((c) => c.name && !c.huddle && !c.metadataPending && !c.readOnly && !c.pending && !c.hidden && !c.archived && ["stream", "forum"].includes(c.channelType ?? "stream"));
    const [destination, setDestination] = useState("");
    const chosenChannel = writable.find((channel) => channel.id === destination);
    const [error, setError] = useState(null);
    const allRows = workConversations(feed).filter((row) => !channelId || (row.channelId === channelId && row.threadId === threadId));
    const [page, setPage] = useState(0);
    const lastPage = Math.max(0, Math.ceil(allRows.length / 8) - 1);
    const visiblePage = Math.min(page, lastPage);
    const rows = channelId ? allRows : allRows.slice(visiblePage * 8, visiblePage * 8 + 8);
    const agentIds = [...new Set(rows.map((row) => row.agent))].sort().join(",");
    const profileGeneration = session.profiles?.generation?.();
    useEffect(() => {
      if (agentIds) session.profiles?.ensure?.(agentIds.split(",")).catch(() => {});
    }, [session, agentIds, profileGeneration]);
    const labels = { waiting: "Queued", working: "Working", done: "Completed", ended: "Ended", stopped: "Stopped", superseded: "Superseded", error: "Failed", unknown: "Status unknown" };
    async function visit(target) {
      setError((await open(target)) ? null : "Buzz could not open this conversation. Check that you still have access to the channel.");
    }
    return h("section", { className: "el-deck-section", "aria-label": "Session conversations" },
      h("h2", { "data-el-section-title": "" }, channelId ? "Session activity" : "Session conversations"),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-operator-threads" }, rows.map((row) => {
        const person = profiles?.get(row.agent)?.name || `Agent ${row.agent.slice(0, 8)}`;
        const channel = channels.find((item) => item.id === row.channelId);
        const readable = channel && !channel.cached && !channel.metadataPending && !channel.pending;
        return h("li", { key: row.key, "data-work-row": row.key },
          h("div", null, h("strong", null, channelId ? person : readable ? h(WorkThreadTitle, { session, row, fallback: `Work thread ${row.threadId.slice(0, 8)}` }) : `Work thread ${row.threadId.slice(0, 8)}`),
            channelId ? null : ` · ${channel?.name || row.channelId.slice(0, 8)} · ${person}`),
          h("div", { className: "el-deck-meta" }, labels[row.state] ?? "Status unknown", row.tool ? ` · ${row.tool}` : "", " · ", h(Time, { value: row.at })),
          open && h("div", { className: "el-deck-session-actions" },
            !channelId && readable && QuestionShortcut ? h(QuestionShortcut, { session, context: { channelId: row.channelId, rootId: row.threadId },
              agent: row.agent, openQuestion: (messageId) => visit({ channelId: row.channelId, threadId: row.threadId, messageId }) }) : null,
            h("button", { type: "button", "data-open-thread": "", "aria-label": `Open thread ${row.threadId.slice(0, 8)} with ${person}`, onClick: () => visit({ channelId: row.channelId, threadId: row.threadId }) }, "Open thread")));
      })) : null,
      !channelId && lastPage ? h("nav", { className: "el-deck-toolbar", "aria-label": "Work thread pages" },
        h("button", { type: "button", disabled: visiblePage === 0, onClick: () => setPage(visiblePage - 1) }, "Previous"),
        h("span", null, `${visiblePage + 1} of ${lastPage + 1}`),
        h("button", { type: "button", disabled: visiblePage === lastPage, onClick: () => setPage(visiblePage + 1) }, "Next")) : null,
      !feed || ["unavailable", "disabled", "interrupted"].includes(feed.status)
        ? h("p", { role: "status" }, "Buzz session activity is unavailable.")
        : !rows.length ? h("p", { role: "status" }, feed.status === "connecting" ? "Connecting to session activity…" : channelId ? "No recent agent activity in this thread." : "No recent work threads. Open a channel and mention your coding agent to start one.") : null,
      open && writable.length ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        if (chosenChannel) visit({ channelId: chosenChannel.id });
      } }, h("select", { "aria-label": "Channel", value: destination, onChange: (event) => setDestination(event.target.value) },
        h("option", { value: "" }, "Choose a channel"), writable.map((c) => h("option", { key: c.id, value: c.id }, c.name))),
        h("button", { type: "submit", disabled: !chosenChannel }, chosenChannel ? `Open #${chosenChannel.name}` : "Open channel"),
        chosenChannel ? h("span", { className: "el-deck-meta" }, "Mention your coding agent in the channel to start a work thread.") : null) : null,
      error ? h("p", { role: "alert" }, error) : null);
  }
  // Buzz docks a side panel over the whole conversation when the window is 650px or less, or the
  // conversation is 40.6875rem or less. The conversation width is not known before it opens, so
  // allow for a 20rem channel sidebar; on a narrow screen the thread opens in chat alone.
  function roomForWorkPanel() {
    const rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
    return window.innerWidth > 650 && window.innerWidth - 20 * rem > 40.6875 * rem;
  }
  // A work thread opens in its real Buzz conversation, with the Work panel beside it when installed.
  async function openWorkThread({ channelId, threadId, messageId }, panelTarget = WORK_DETAILS_TARGET) {
    const detail = threadId && ctx.panels?.resolve?.(panelTarget) && roomForWorkPanel()
      ? { target: panelTarget, rootId: threadId } : undefined;
    const next = conversationNavigationTarget({ channelId, threadId, messageId, detail }, ctx.relay?.snapshot?.());
    if (!next || !ctx.navigation?.open) return false;
    try { return (await ctx.navigation.open(next))?.status === "opened"; }
    catch { return false; }
  }
  // Work threads, each opening in its real conversation; reads the relay only while shown.
  function WorkThreadIndex() {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, ctx.relay?.snapshot ?? noSnapshot);
    return connection?.status === "ready"
      ? h(SessionConversations, { key: JSON.stringify([connection.scope, connection.generation]), session: connection.session, open: openWorkThread })
      : h("p", { role: "status" }, "Connect to Buzz to list work threads.");
  }
  // Keep navigation per signed-in relay session. A new session cannot inherit another
  // viewer's review titles, history or selection. Review eligibility always comes from Reviews.
  const workLocations = new WeakMap();
  function RecentWorkThreads({ session, onVisit, restore }) {
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const channels = new Map(list(directory?.channels).filter(channel => !channel.cached && !channel.metadataPending && !channel.hidden)
      .map(channel => [channel.id, channel]));
    const rows = workConversations(feed).filter(row => channels.has(row.channelId));
    const seen = new Set(), latest = [];
    for (const row of rows) {
      const thread = JSON.stringify([row.channelId, row.threadId]);
      if (seen.has(thread)) continue;
      seen.add(thread);
      latest.push(row);
      if (latest.length === 5) break;
    }
    return h("section", { "aria-label": "Recent thread activity" }, h("h3", null, "Recent thread activity"),
      latest.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, latest.map(row =>
        h("li", { key: row.key }, h("button", { type: "button", className: "el-deck-quiet", ref: el => restore(el, "thread:" + row.key), onClick: () => onVisit(row) },
          h(WorkThreadTitle, { session, row, fallback: "Thread " + row.threadId.slice(0, 8) })),
          h("div", { className: "el-deck-meta" }, channels.get(row.channelId).name, " · ", row.state, " · ", relativeTime(row.at)))))
        : h("p", { role: "status" }, feed?.status === "listening" && directory?.channels ? "No recent activity in loaded work threads." :
          feed?.status === "connecting" || directory?.status === "loading" ? "Loading recent threads…" : "Recent thread activity is unavailable."));
  }

  function TeamBlockers({ topic, refresh, onSource, saved }) {
    const [state, setState] = useState({ status: "loading" });
    const group = useRef(null);
    const workflow = topic === "workflows";
    const title = workflow ? "Paused workflows" : "Dispatch blockers";
    useEffect(() => {
      let active = true;
      setState(previous => ({ ...previous, status: "loading" }));
      readTopicSnapshot(controller, topic, () => active).then(result => {
        if (!active || !result) return;
        const rows = workflow ? result.data.runs : result.data.tasks;
        const valid = result.data.available !== false && Array.isArray(rows);
        setState({ status: valid && !result.warning ? "ready" : "unconfirmed", rows: Array.isArray(rows) ? rows : [],
          generatedAt: result.data.generatedAt });
      }).catch(() => { if (active) setState(previous => ({ ...previous, status: "error" })); });
      return () => { active = false; };
    }, [topic, refresh, workflow]);
    const rows = list(state.rows).filter(row => workflow ? row.status === "paused" && OPERATION_ID.test(row.workflowId ?? "") :
      row.status === "blocked" && ISSUE_ID.test(row.issue ?? ""));
    useEffect(() => {
      if (!saved.teamFocus || state.status === "loading") return;
      const match = Array.from(group.current?.querySelectorAll("button") ?? []).find(b => b.dataset.workKey === saved.teamFocus);
      if (match) { match.focus(); saved.teamFocus = null; }
    }, [saved, state]);
    return h("section", { ref: group, "aria-label": title, className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, title),
      state.generatedAt && h("p", { className: "el-deck-meta" }, "Local Operator · observed ", relativeTime(state.generatedAt)),
      state.status !== "ready" && h("p", { role: "status" }, state.status === "loading" ? "Checking the local source…" :
        state.status === "unconfirmed" ? "The source could not confirm this observation." : "Could not refresh this source."),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, rows.map((row, index) => {
        const id = workflow ? row.workflowId : row.issue, key = JSON.stringify([topic, id]);
        return h("li", { key: key + index }, h("button", { type: "button", className: "el-deck-quiet", "data-work-key": key,
          onClick: () => onSource(topic, id) }, row.title || id),
          h("div", { className: "el-deck-meta" }, id, " · ", workflow ? row.stepName || "Workflow paused for a decision" : row.blockedReason || "Dispatch blocked",
            typeof row.who === "string" && row.who ? " · " + row.who : ""));
      })) : state.status === "ready" ? h("p", null, "None in this observation.") : null);
  }

  function PermissionDecisions({ connection, refresh, visit, restore }) {
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => ctx.panels?.resolve?.("enrichlayer.coding:decision-feed")?.component ?? null);
    const [response, setResponse] = useState(null);
    const receive = useCallback(data => setResponse({ feed: Feed, data }), [Feed]);
    const snapshot = Feed && response?.feed === Feed ? response.data : null;
    const permissions = list(snapshot?.items);
    return h(React.Fragment, null,
      Feed && h(Feed, { scope: connection.scope, refresh, onSnapshot: receive }),
      permissions.length > 0 && h("ul", { "aria-label": "Permission requests for you", className: "el-deck-panel-sessions el-work-queue" },
        permissions.map(row => h("li", { key: JSON.stringify([row.channelId, row.messageId]) },
          h("button", { type: "button", className: "el-deck-quiet", ref: el => restore(el, "permission:" + row.messageId), onClick: () => visit(conversationNavigationTarget(
            { channelId: row.channelId, threadId: row.threadId, messageId: row.messageId }, connection), "permission:" + row.messageId) }, row.title),
          h("div", { className: "el-deck-meta" }, "Permission requested from you · Observed ", relativeTime(row.observedAt))))),
      h("p", { className: "el-deck-meta", role: "status" }, !Feed ? "Enable Coding controls to check permission requests." :
        !snapshot || snapshot.status === "loading" ? "Checking permission requests…" :
        snapshot.status === "error" ? "Could not verify permission requests." :
        snapshot.limited ? "Permission requests cover the loaded history." :
        !permissions.length ? "No open permission requests for you in the loaded history." : null));
  }

  function WorkHome({ onThreads, onSource }) {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    if (connection?.status !== "ready" || !connection.session?.viewer ||
      !connection.scope?.endsWith(":" + connection.session.viewer)) return h("p", { role: "status" }, "Connect to Buzz to open your work.");
    let saved = workLocations.get(connection.session);
    if (saved?.scope !== connection.scope || saved.generation !== connection.generation) {
      saved = { scope: connection.scope, generation: connection.generation, filter: "mine", selected: null, recent: [], focus: null, scroll: 0 };
      workLocations.set(connection.session, saved);
    }
    return h(WorkQueue, { key: JSON.stringify([connection.scope, connection.generation]), connection, saved, onThreads, onSource });
  }

  function WorkQueue({ connection, saved, onThreads, onSource }) {
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => ctx.panels?.resolve?.("enrichlayer.review:decision-feed")?.component ?? null);
    const [snapshot, setSnapshot] = useState(null);
    const [version, refresh] = useState(0);
    const [filter, setFilter] = useState(saved.filter);
    const [selected, setSelected] = useState(saved.selected);
    const [error, setError] = useState("");
    const surface = useRef(null);
    const heading = useRef(null);
    const rows = useRef(new Map());
    const returnTo = useRef(saved.focus);
    const receive = useCallback(value => setSnapshot({ feed: Feed, audience: filter, value }), [Feed, filter]);
    const source = Feed && snapshot?.feed === Feed && snapshot.audience === filter ? snapshot.value : null;
    const items = Array.isArray(source?.items) ? source.items : [];
    const keyOf = item => JSON.stringify([item.channelId, item.reviewId]);
    const rowsForView = filter === "team" ? items : items.filter(item => item.canDecide && item.requested);
    const item = items.find(row => keyOf(row) === selected);
    const lastOpened = saved.recent.find(row => keyOf(row) === selected);
    function scrollContainer() {
      for (let el = surface.current?.parentElement; el; el = el.parentElement) {
        if (/auto|scroll/.test(window.getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) return el;
      }
      return document.scrollingElement;
    }
    function restoreOrigin(el, key) {
      if (!el || returnTo.current !== key) return;
      const container = scrollContainer();
      if (container) container.scrollTop = saved.scroll;
      el.focus({ preventScroll: true });
      returnTo.current = null;
    }
    function remember(row) {
      saved.teamFocus = null;
      const key = keyOf(row);
      saved.scroll = scrollContainer()?.scrollTop ?? 0;
      saved.recent = [{ channelId: row.channelId, reviewId: row.reviewId, title: row.title, openedAt: Date.now() },
        ...saved.recent.filter(previous => keyOf(previous) !== key)].slice(0, 8);
      saved.selected = key;
      returnTo.current = "detail";
      setSelected(key);
      setError("");
    }
    function back() {
      returnTo.current = selected;
      saved.selected = null;
      saved.focus = selected;
      setSelected(null);
      setError("");
    }
    useEffect(() => {
      if (!returnTo.current) return;
      if (selected && heading.current) {
        heading.current.focus();
        returnTo.current = null;
      } else if (!selected && source?.status === "ready" && !/^(permission|thread):/.test(returnTo.current)) {
        const row = rows.current.get(returnTo.current);
        if (row) {
          const container = scrollContainer();
          if (container) container.scrollTop = saved.scroll;
          row.focus({ preventScroll: true });
        } else heading.current?.focus();
        returnTo.current = null;
      }
    }, [selected, source?.status, saved]);
    async function visit(target, originKey = "detail") {
      const current = ctx.relay?.snapshot?.();
      if (!target || !ctx.navigation?.open || current?.session !== connection.session ||
        current?.generation !== connection.generation || current?.scope !== connection.scope) return;
      saved.focus = originKey;
      if (originKey !== "detail") saved.scroll = scrollContainer()?.scrollTop ?? 0;
      try {
        if ((await ctx.navigation.open(target))?.status === "opened") return;
      } catch { /* Keep the user on the selected item and provide a retry. */ }
      setError("Buzz could not open this destination. Check your access and try again.");
    }
    const recent = saved.recent;
    function itemList(list, section) {
      return h("ul", { className: "el-deck-panel-sessions el-work-queue" }, list.map(row => {
        const key = keyOf(row);
        return h("li", { key }, h("button", { type: "button", className: "el-deck-quiet", onClick: () => remember(row),
          ref: el => { if (section === "queue" || !rowsForView.some(entry => keyOf(entry) === key)) {
            if (el) rows.current.set(key, el); else rows.current.delete(key);
          } } }, row.title),
          section === "recent" ? h("div", { className: "el-deck-meta" }, "Opened ", relativeTime(row.openedAt)) :
          h("div", { className: "el-deck-meta" }, row.requested ? "Requested from you" : row.canDecide ? "You can review as repository owner" : "Team review",
            row.issue ? " · " + row.issue : "", row.repo ? " · " + row.repo : "", " · ", row.head.slice(0, 8),
            " · Observed ", relativeTime(row.observedAt)));
      }));
    }
    const retry = h("button", { type: "button", onClick: () => refresh(v => v + 1), disabled: source?.status === "loading" }, "Refresh decisions");
    const notices = !Feed ? h("p", { role: "status" }, "Enable Reviews to load review decisions.") :
      !source || source.status === "loading" ? h("p", { role: "status" }, "Checking review decisions…") :
      source.status === "error" ? h("p", { role: "alert" }, "Could not verify review decisions. Refresh to retry.") :
      source.limited ? h("p", { role: "status" }, "Showing decisions from the loaded review history.") : null;
    const destinationScope = { communityOrigin: connection.scope.slice(0, -(connection.session.viewer.length + 1)), viewer: connection.session.viewer };
    const reviewTarget = view => ({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
      params: { channel: (item ?? lastOpened).channelId, review: (item ?? lastOpened).reviewId, ...(view === "visual" ? { view } : {}) }, scope: destinationScope });
    return h("section", { ref: surface, className: "el-work-home", "aria-label": "Work queue" },
      Feed && h(Feed, { scope: connection.scope, audience: filter, onSnapshot: receive, refresh: version }),
      selected ? h(React.Fragment, null,
        h("button", { type: "button", className: "el-deck-quiet", onClick: back }, "Back to work"),
        h("h2", { ref: heading, tabIndex: -1 }, item?.title ?? lastOpened?.title ?? "Review decision"),
        notices,
        item ? h(React.Fragment, null,
          h("p", null, item.requested ? "Your review was requested for this revision." : item.canDecide ? "You can review this revision as repository owner." : "This revision is awaiting a team reviewer."),
          h("p", { className: "el-deck-meta" }, item.repo && item.repo + " · ", "Head ", h("code", null, item.head.slice(0, 12)), " · Observed ", relativeTime(item.observedAt)),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", className: "el-deck-strong", onClick: () => visit(reviewTarget()) }, item.canDecide ? "Review this revision" : "View review"),
            item.hasVisual && h("button", { type: "button", onClick: () => visit(reviewTarget("visual")) }, "Open visual evidence"),
            item.issue && ISSUE_ID.test(item.issue) && h("button", { type: "button", onClick: () => visit(issueNavigationTarget(item.issue, connection)) }, "Open " + item.issue),
            item.threadId && item.threadChannelId && h("button", { type: "button", onClick: () => visit(conversationNavigationTarget(
              { channelId: item.threadChannelId, threadId: item.threadId }, connection)) }, "Open originating thread")),
          h("details", null, h("summary", null, "Review identifiers"), h("p", { className: "el-deck-meta" }, "Channel ", item.channelId, " · Review ", item.reviewId, " · Head ", item.head)))
          : source?.status === "ready" && h("p", { role: "status" }, "This review is no longer in the loaded decision queue."),
        !item && lastOpened && h("button", { type: "button", onClick: () => visit(reviewTarget()) }, "Open current review"),
        error && h("p", { role: "alert" }, error), retry)
        : h(React.Fragment, null,
          h("div", { className: "el-deck-toolbar" }, h("div", { className: "el-deck-tabs", role: "group", "aria-label": "Decision scope", "data-el-segmented-control": "" },
            [["mine", "My work"], ["team", "Team work"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": id === filter,
              onClick: () => { saved.filter = id; setFilter(id); } }, label))), retry),
          h("section", { className: "el-deck-section" }, h("h2", { ref: heading, tabIndex: -1, "data-el-section-title": "" }, filter === "mine" ? "Needs your decision" : "Team decisions"),
            notices,
            rowsForView.length ? itemList(rowsForView, "queue") : source?.status === "ready" && h("p", null, source.limited ? "No pending review decisions could be verified in this partial result." : filter === "mine" ?
              "No review decisions assigned to you in the loaded history." : "No pending review decisions in the loaded history."),
            filter === "mine" && h(PermissionDecisions, { connection, refresh: version, visit, restore: restoreOrigin })),
          filter === "team" && ["workflows", "dispatch"].map(topic => h(TeamBlockers, { key: topic, topic, refresh: version,
            saved, onSource: (sourceTopic, id) => {
              saved.teamFocus = JSON.stringify([sourceTopic, id]); saved.focus = null;
              onSource(sourceTopic, id);
            } })),
          h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Continue work"),
            recent.length ? itemList(recent, "recent") : h("p", null, "Reviews you open here will appear in this list."),
            h(RecentWorkThreads, { session: connection.session, restore: restoreOrigin, onVisit: row => visit(conversationNavigationTarget(
              { channelId: row.channelId, threadId: row.threadId }, connection), "thread:" + row.key) }),
            error && h("p", { role: "alert" }, error),
            h("button", { type: "button", onClick: onThreads }, "Browse work threads"))));
  }

  function BindWorkbench({ connection, sessionId, navigation }) {
    const { session } = connection;
    const origin = connection.scope.slice(0, -(session.viewer.length + 1));
    const key = "enrichlayer.deck.workbench.v1." + session.viewer + "." + sessionId;
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot);
    const channels = joinedWorkbenchChannels(directory);
    const [saved, setSaved] = useState(() => {
      try {
        const value = JSON.parse(window.localStorage.getItem(key));
        return typeof value?.communityOrigin === "string" && value.threadId && workbenchRoute(value) ? value : null;
      } catch { return null; }
    });
    const [channelId, setChannel] = useState("");
    const [snapshot, setSnapshot] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [link, setLink] = useState("");
    const [editing, setEditing] = useState(false);
    const initialBinding = useRef(saved);
    const valid = useRef(true);
    useEffect(() => { valid.current = true; return () => { valid.current = false; }; }, []);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    function current() {
      const active = ctx.relay.snapshot();
      return valid.current && active.status === "ready" && active.scope === connection.scope &&
        active.session === session && active.generation === connection.generation;
    }
    const read = filters => (session.readRemote ?? session.read).call(session, filters, { fresh: true });
    const chosen = channels.find(row => row.id === channelId);
    useEffect(() => {
      if (!chosen || (saved && !editing)) return;
      let live = true;
      setSnapshot(null);
      Promise.resolve().then(() => read([{ kinds: [9, 40002, 40008], "#h": [channelId], limit: 100 }])).then(events => {
        if (live) setSnapshot({ channelId, rows: events.filter(event => nativeWorkbenchRoot(event, channelId))
          .sort((a, b) => b.created_at - a.created_at).slice(0, 20) });
      }, () => { if (live) setSnapshot({ channelId, error: true }); });
      return () => { live = false; };
    }, [chosen?.id, attempt, saved, editing]);
    async function visit(target, persist) {
      if (!current() || busy) return;
      setBusy(true);
      setError("");
      try {
        const membership = () => workbenchMembership(session.channels, target.channelId);
        if (membership() === null && session.channels?.resolve) {
          await session.channels.resolve([target.channelId], { priority: "foreground" });
          if (!current()) return;
        }
        const joined = membership();
        if (joined === null) throw new Error("Buzz could not verify membership in this channel. Try again.");
        if (!joined) throw new Error("Join this channel before opening its Workbench thread.");
        const rows = await read([{ kinds: [9, 40002, 40008], ids: [target.threadId], "#h": [target.channelId], limit: 1 }]);
        if (!current()) return;
        if (!membership()) throw new Error("Your channel membership changed. Choose a joined channel.");
        if (!rows.some(row => row.id === target.threadId && nativeWorkbenchRoot(row, target.channelId)))
          throw new Error("This thread could not be verified in its channel. Check your access or choose another thread.");
        if (persist) {
          try { window.localStorage.setItem(key, JSON.stringify(target)); }
          catch { throw new Error("Buzz could not save this Workbench binding on this device."); }
          setSaved(target);
          setEditing(false);
        }
        let panelTarget = WORK_DETAILS_TARGET;
        if (sessionId.includes("-") && host?.spawn && ctx.panels?.resolve?.("enrichlayer.deck:task-dashboard")) {
          const scope = {viewer: session.viewer, origin, channelId: target.channelId, threadId: target.threadId};
          try {
            const response = await runDeckProcess(host, [], {processId: "task-dashboard", timeoutMs: 3000,
              input: JSON.stringify({op: "open-session", scope, sessionId}) + "\n"});
            if (JSON.parse(response).connected === true) panelTarget = "enrichlayer.deck:task-dashboard";
          } catch { /* A generic Workbench link can still open when the machine helper is unavailable. */ }
          if (!current() || !membership()) return;
        }
        if (!await openWorkThread(target, panelTarget)) throw new Error("Buzz could not open this thread. Try opening it again.");
      } catch (cause) { if (current()) setError(cause.message || "Buzz could not check the thread."); }
      finally { if (current()) setBusy(false); }
    }
    useEffect(() => {
      const target = initialBinding.current;
      if (!target || target.communityOrigin !== origin || navigation?.traversal || !directory ||
        (directory.status && directory.status !== "ready")) return;
      initialBinding.current = null;
      const stop = navigation?.passThrough?.(() => true);
      void visit(target, false);
      return stop;
    }, [directory?.status, Boolean(directory)]); // Forward the initial binding once membership is available.
    function openLink(event) {
      event.preventDefault();
      try {
        const url = new URL(link.trim());
        const params = Object.fromEntries([...url.searchParams].filter(([k]) => k.startsWith("route.")).map(([k,v]) => [k.slice(6), v]));
        const route = workbenchRoute(params);
        if (url.protocol !== "buzz:" || url.host !== "plugin" || url.searchParams.get("id") !== "enrichlayer.deck" ||
          url.searchParams.get("page") !== "workbench" || !route?.threadId || params.communityOrigin !== origin)
          throw new Error();
        void visit({ communityOrigin: origin, channelId: route.channelId, threadId: route.threadId }, true);
      } catch { setError("Use Copy session link from a Workbench thread in this community."); }
    }
    const foreign = saved && saved.communityOrigin !== origin;
    return h("section", { className: "el-workbench-binding", "aria-label": "Workbench destination" },
      foreign ? h("p", { role: "status" }, "This Workbench is bound to ", saved.communityOrigin, ". Switch to that community to open its thread.") :
      saved && !editing ? h(React.Fragment, null,
        h("p", { role: "status" }, busy ? "Opening the saved work thread…" : "This Workbench has a saved thread on this device."),
        h("button", { type: "button", disabled: busy, onClick: () => visit(saved, false) }, "Open saved thread"),
        h("button", { type: "button", disabled: busy, onClick: () => { setEditing(true); setError(""); } }, "Choose another thread")) :
      h(React.Fragment, null, h("h2", { "data-el-section-title": "" }, "Choose a work thread"),
        h("p", null, "Future opens of this Workbench return to your chosen thread on this device."),
        h("label", null, "Buzz channel ", h("select", { value: channelId, disabled: busy, onChange: e => { setChannel(e.target.value); setError(""); } },
          h("option", { value: "" }, "Choose a channel"), channels.map(row => h("option", { key: row.id, value: row.id }, row.name)))),
        !channels.length && h("p", { role: "status" }, directory?.status === "ready" ? "No joined work channels are available." :
          directory?.status === "error" ? "Buzz could not load your channels." : "Loading joined channels…"),
        chosen && (snapshot?.channelId !== channelId ? h("p", { role: "status" }, "Reading recent threads…") :
          snapshot.error ? h("button", { type: "button", onClick: () => setAttempt(n => n + 1) }, "Retry reading threads") :
          snapshot.rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, snapshot.rows.map(row =>
            h("li", { key: row.id }, h("button", { type: "button", disabled: busy, onClick: () =>
              visit({ communityOrigin: origin, channelId, threadId: row.id }, true) },
              (row.tags.find(t => t[0] === "subject")?.[1] || row.content?.trim().split(/\r?\n/, 1)[0] || "Thread " + row.id.slice(0, 8)).slice(0, 140))))) :
          h("p", { role: "status" }, "No recent threads found.")),
        chosen && !chosen.readOnly && h("button", { type: "button", disabled: busy, onClick: async () => {
          if (current() && !await openWorkThread({ channelId })) setError("Buzz could not open this channel.");
        } }, "Open channel to start a thread"),
        h("p", { className: "el-deck-meta" }, "For an older or newly created thread, open its Workbench and choose Copy session link."),
        h("form", { onSubmit: openLink }, h("label", null, "Workbench session link ", h("input", { type: "text", value: link,
          onChange: e => setLink(e.target.value), placeholder: "buzz://plugin?…" })),
          h("button", { type: "submit", disabled: busy || !link.trim() }, "Use linked thread")),
        editing && h("button", { type: "button", onClick: () => setEditing(false) }, "Keep saved thread")),
      error && h("p", { role: "alert" }, error));
  }
  // Session links (buzz://plugin?id=enrichlayer.deck&page=workbench&route.*) predate the in-thread
  // Workbench. This hidden page only forwards them to the real thread and leaves no history entry.
  function WorkThreadLinkPage({ navigation } = {}) {
    const connection = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    const params = navigation?.target?.route?.params;
    const route = workbenchRoute(params);
    const origin = params?.communityOrigin;
    const ready = connection.status === "ready";
    const foreign = ready && Boolean(origin) && (!connection.session.viewer || connection.scope !== origin + ":" + connection.session.viewer);
    const forward = Boolean(ready && route && !foreign);
    const [failed, setFailed] = useState(null);
    const entry = navigation?.entryId;
    async function go() {
      setFailed((await openWorkThread(route)) ? null : entry);
    }
    useEffect(() => {
      // Back to this entry offers the link again instead of bouncing forward.
      if (!forward || navigation?.traversal) return;
      const stop = navigation?.passThrough?.(() => true);
      void go();
      return stop;
    }, [entry, forward, connection.scope, connection.generation]);
    let body;
    if (!ready) body = h("p", { role: "status" }, "Connect to Buzz to open this work thread.");
    else if (foreign) body = h("p", { role: "status" }, "This work thread belongs to ", origin, ". Switch to that community in Buzz and reopen the link.");
    else if (unboundWorkbenchId(params) && connection.scope?.endsWith(":" + connection.session.viewer))
      body = h(BindWorkbench, { key: JSON.stringify([connection.scope, connection.generation, navigation?.entryId, params.sessionId]),
        connection, sessionId: params.sessionId, navigation });
    else if (!route) body = h(SessionConversations, { session: connection.session, open: openWorkThread });
    else body = h(React.Fragment, null,
      failed === entry ? h("p", { role: "alert" }, "Buzz could not open this work thread. Check that you still have access to the channel.")
        : navigation?.traversal ? null : h("p", { role: "status" }, "Opening the work thread…"),
      h("button", { type: "button", onClick: go }, "Open the thread"));
    return h("main", { "data-el-deck": "", "data-el-page-stack": "", className: "el-workbench-index" },
      h("header", { "data-el-page-header": "" }, h("h1", { "data-el-page-title": "" }, route || unboundWorkbenchId(params) ? "Work thread" : "Work threads")), body);
  }
  function CopyWorkbenchLink({ route }) {
    const [status, setStatus] = useState("");
    const params = new URLSearchParams({ id: "enrichlayer.deck", page: "workbench", "route.channelId": route.channelId,
      "route.threadId": route.threadId, "route.communityOrigin": route.communityOrigin });
    const url = "buzz://plugin?" + params;
    async function copy() {
      try { await window.navigator.clipboard.writeText(url); setStatus("Copied"); }
      catch { setStatus("Select link"); }
    }
    return h(React.Fragment, null, h("button", { type: "button", className: "el-deck-quiet", onClick: copy }, "Copy session link"),
      status === "Copied" && h("span", { role: "status" }, status),
      status === "Select link" && h("input", { "aria-label": "Workbench session link", readOnly: true, value: url,
        onFocus: (event) => event.currentTarget.select() }));
  }
  function Workbench({ data, viewState, inventoryNoticeShown, operation, onCli, feedback }) {
    const available = data?.available !== false && Array.isArray(data?.sessions);
    const sessions = available ? data.sessions.filter((row) => typeof row?.id === "string" && OPERATION_ID.test(row.id)) : [];
    const isActive = (row) => row.state === "live";
    const active = sessions.filter(isActive);
    const [filter, setFilter] = useState("active");
    const [issue, setIssue] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [lastState, setLastState] = useState(null);
    const [command, setCommand] = useState("");
    const [submissionIssue, setSubmissionIssue] = useState("");
    const [summary, setSummary] = useState("");
    const [conclusion, setConclusion] = useState("");
    const [artifacts, setArtifacts] = useState("");
    const [postLinear, setPostLinear] = useState(false);
    const [exactId, setExactId] = useState("");
    const [showFinalize, setShowFinalize] = useState(false);
    const actionsTitle = useRef(null);
    useEffect(() => { if (sessionId) actionsTitle.current?.focus(); }, [sessionId]);
    const selected = sessions.find((row) => row.id === sessionId);
    useEffect(() => { if (selected?.state) setLastState(selected.state); }, [selected?.state]);
    const sessionState = selected?.state ?? lastState;
    const expired = sessionState === "expired";
    const complete = available && completeWorkbenchList(data, sessions.length);
    const current = viewState === "current";
    const empty = complete && sessions.length === 0;
    const metrics = available && sessions.length && sessions.every((row) => row.inventoryAvailable !== false) ? [
      number(data.bytes) !== null && number(data.maxBytes) !== null ? `${storage(data.bytes)} of ${storage(data.maxBytes)} used` : null,
      number(data.quotaPressured) > 0 ? `${formatNumber(data.quotaPressured)} near quota` : null,
      number(data.artifacts) !== null ? `${formatNumber(data.artifacts)} artifacts` : null,
      number(data.promotedArtifacts) !== null ? `${formatNumber(data.promotedArtifacts)} promoted` : null,
    ].filter(Boolean).join(" · ") : "";
    const rows = filter === "active" ? active : [...active, ...sessions.filter((row) => !isActive(row))];
    const shortId = (id) => id.length > 16 ? id.slice(0, 11) + "…" + id.slice(-4) : id;
    function storage(value) {
      if (number(value) === null) return "—";
      const unit = value >= 1_048_576 ? ["MiB", 1_048_576] : value >= 1024 ? ["KiB", 1024] : ["B", 1];
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value / unit[1]) + " " + unit[0];
    }
    function select(id, relatedIssue) {
      if (id === sessionId) return;
      setSessionId(id);
      setLastState(sessions.find((row) => row.id === id)?.state ?? null);
      setCommand("");
      setSubmissionIssue(ISSUE_ID.test(relatedIssue ?? "") ? relatedIssue : "");
      setSummary("");
      setConclusion("");
      setArtifacts("");
      setPostLinear(false);
      setShowFinalize(false);
    }
    function finalize(event) {
      event.preventDefault();
      if (!sessionId || expired || sessionState === "locked" || !ISSUE_ID.test(submissionIssue) || !summary.trim() || !conclusion.trim()) return;
      const submission = { summary: summary.trim(), conclusion: conclusion.trim(), issue: submissionIssue,
        artifactIds: artifacts.split(/[\s,]+/).filter(Boolean) };
      void onCli(`finalize:${sessionId}`, `Finalize ${sessionId}`, workbenchArgs("finalize", { session: sessionId, submission, postLinear }), JSON.stringify(submission));
    }
    return h(React.Fragment, null,
      !available && !inventoryNoticeShown && viewState !== "refreshing" ? h(Notice, { title: "Workbench inventory is unavailable", tone: "danger" },
        h("p", null, "Refresh to retry the session list. You can still create a session or enter its exact ID.")) : null,
      available && !empty ? h("div", { className: "el-deck-toolbar" },
        h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workbench sessions" },
          [["active", "Active sessions", data.live], ["all", "All sessions", data.total]].map(([id, label, count]) =>
            h("button", { type: "button", key: id, "aria-pressed": filter === id, onClick: () => setFilter(id) },
              number(count) !== null ? `${label} (${formatNumber(count)})` : label))),
        metrics ? h("details", null, h("summary", null, "Storage and promotion totals"), h("span", { className: "el-deck-meta" }, metrics)) : null) : null,
      rows.length ? h("div", { className: "el-deck-session-list" }, h(Table, { label: "Workbench session inventory", columns: ["Issue / session", "State", { label: "Storage", numeric: true }, { label: "Artifacts promoted", numeric: true }, "Action"] },
        rows.map((row) => h("tr", { key: row.id, "data-selected": sessionId === row.id },
          h("td", null, row.issue ? h(IssueLink, { issue: row.issue }) : row.inventoryAvailable === false ? "Issue unknown" : "Unlinked session",
            h("div", { className: "el-deck-meta el-deck-id", title: row.id }, shortId(row.id))),
          h("td", null, h(Status, { label: text(row.state, 50) ?? "Unknown", tone: isActive(row) && current ? "positive" : "neutral" })),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Storage "), row.inventoryAvailable === false ? "Unknown" : `${storage(row.bytes)} / ${storage(row.maxBytes)}`),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Artifacts promoted "), row.inventoryAvailable === false ? "Unknown" : `${formatNumber(row.promotedArtifactCount)} of ${formatNumber(row.artifactCount)}`),
          h("td", null, h("button", { type: "button", disabled: operation?.busy, "aria-pressed": sessionId === row.id,
            "aria-label": `View session ${row.id}`, onClick: () => select(row.id, row.issue) }, sessionId === row.id ? "Selected" : "View session"))))))
        : available && !complete ? h("p", { role: "status" }, "The session list is incomplete. Refresh to check the inventory.")
        : available && !empty ? h("p", { role: "status" },
          current ? "No active sessions. " : "No active sessions in the last observation. ",
          h("button", { type: "button", className: "el-deck-quiet", onClick: () => setFilter("all") }, `View ${sessions.length} earlier ${sessions.length === 1 ? "session" : "sessions"}`)) : null,
      sessionId ? h("section", { className: "el-deck-section" },
        h("h2", { ref: actionsTitle, tabIndex: -1, "data-el-section-title": "" }, "Session actions"),
        h("p", null, selected?.issue ? h(IssueLink, { issue: selected.issue }) : "Selected session"),
        h("p", { className: "el-deck-meta" }, h("code", null, sessionId)),
        !selected ? h("p", { className: "el-deck-meta" }, "This ID is outside the visible inventory. Inspect the session to check its details.") :
          !current ? h("p", { className: "el-deck-meta" }, "The session state comes from the last observation. Inspect it for current details.") : null,
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy,
            onClick: () => onCli(`inspect:${sessionId}`, `Inspect ${sessionId}`, workbenchArgs("inspect", { session: sessionId })) }, "Inspect session"),
          h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy, onClick: () => select("") }, "Clear selection")),
        expired ? h("p", { className: "el-deck-meta" }, "This session has expired. Inspect its saved evidence.") :
        sessionState === "locked" ? h("p", { className: "el-deck-meta" }, "This session was locked at the last check. Refresh after the current operation finishes.") : h(React.Fragment, null,
          h("textarea", { "aria-label": "Workbench command", rows: 3, value: command, onInput: (event) => setCommand(event.target.value), placeholder: "Enter a command for this session" }),
          h("p", { className: "el-deck-meta" }, "Workbench commands use a constrained shell. Direct network, Python, and JavaScript evaluation are disabled."),
          h("button", { type: "button", disabled: operation?.busy || !command.trim(),
            onClick: () => onCli(`exec:${sessionId}`, `Execute in ${sessionId}`, workbenchArgs("exec", { session: sessionId, command })) }, "Run command"),
          h("details", { open: showFinalize, onToggle: (event) => setShowFinalize(event.currentTarget.open) },
            h("summary", null, "Finalize evidence"),
            h("form", { onSubmit: finalize },
              h("input", { "aria-label": "Finalization issue", required: true, "aria-invalid": Boolean(submissionIssue && !ISSUE_ID.test(submissionIssue)), placeholder: "DEV-123", value: submissionIssue, onInput: (event) => setSubmissionIssue(event.target.value) }),
              submissionIssue && !ISSUE_ID.test(submissionIssue) ? h("p", { role: "status" }, "Enter an issue ID such as DEV-123.") : null,
              h("input", { "aria-label": "Workbench summary", required: true, value: summary, onInput: (event) => setSummary(event.target.value) }),
              h("textarea", { "aria-label": "Workbench conclusion", required: true, rows: 4, value: conclusion, onInput: (event) => setConclusion(event.target.value) }),
              h("input", { "aria-label": "Workbench artifact IDs", placeholder: "Comma-separated IDs", value: artifacts, onInput: (event) => setArtifacts(event.target.value) }),
              h("label", null, h("input", { type: "checkbox", checked: postLinear, onChange: (event) => setPostLinear(event.target.checked) }), " Post the validated conclusion to Linear"),
              h("div", { className: "el-deck-row-actions" }, h("button", { type: "submit",
                disabled: operation?.busy || !summary.trim() || !conclusion.trim() || !ISSUE_ID.test(submissionIssue) }, "Finalize evidence")))))) : null,
      feedback?.("inspect:*", "exec:*", "finalize:*"),
      h("section", { className: "el-deck-section" },
        h("h2", null, empty ? (current ? "No workbench sessions yet" : "No sessions in the last observation") : "Create a workbench session"),
        h("p", { className: "el-deck-meta" }, "Run commands and save evidence in a local session. Add a Linear issue to link it to the work."),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const value = issue.trim();
          if (!value || ISSUE_ID.test(value)) void onCli("workbench-create", "Create workbench", workbenchArgs("create", { issue: value || undefined }));
        } },
          h("input", { "aria-label": "Linear issue (optional)", placeholder: "DEV-123", value: issue, onInput: (event) => setIssue(event.target.value) }),
          h("button", { type: "submit", className: "el-deck-strong", disabled: operation?.busy || Boolean(issue.trim() && !ISSUE_ID.test(issue.trim())) }, "Create local session")),
        feedback?.("workbench-create")),
      h("details", null, h("summary", null, "Find by exact session ID"),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const id = exactId.trim();
          if (OPERATION_ID.test(id)) select(id, sessions.find((row) => row.id === id)?.issue);
        } },
          h("input", { "aria-label": "Workbench session ID", value: exactId, onInput: (event) => setExactId(event.target.value) }),
          h("button", { type: "submit", disabled: operation?.busy || !OPERATION_ID.test(exactId.trim()) }, "Select exact session"))),
      h("details", null, h("summary", null, "Session maintenance"),
        h("p", { className: "el-deck-meta" }, "Collect sessions that have expired according to Workbench retention."),
        h("button", { type: "button", disabled: operation?.busy, onClick: () => onCli("workbench-gc", "Collect expired workbenches", workbenchArgs("gc")) }, "Collect expired sessions")),
      feedback?.("workbench-gc"));
  }

  function Catalog({ data, operation, onDetail, feedback, initialKind = "cli" }) {
    const [kind, setKind] = useState(initialKind);
    const [query, setQuery] = useState("");
    const [selection, setSelection] = useState(null);
    const request = useRef(0);
    const manualTitle = useRef(null);
    const selectedEntry = useRef(null);
    useEffect(() => {
      const heading = manualTitle.current;
      const width = heading?.closest("[data-el-deck]")?.clientWidth;
      if (selection?.name && width > 0 && width <= 720) heading.focus();
    }, [selection?.name]);
    const kinds = [["cli", "Tools"], ["skill", "Skills"], ["agent", "Agents"]];
    const all = list(data.entries);
    const entries = all.filter((entry) => entry.kind === kind && matches(entry, query));
    const kindLabel = kinds.find(([id]) => kind === id)[1];
    const summary = (desc) => {
      const plain = inlineMarkdown(text(desc, 2000) ?? "", true).replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)[0];
      if (plain.length <= 140) return plain;
      const prefix = plain.slice(0, 139);
      const end = prefix.lastIndexOf(" ");
      return `${prefix.slice(0, end > 80 ? end : prefix.length)}…`;
    };
    async function open(entry) {
      if (operation?.busy) return;
      const version = ++request.current;
      const id = `catalog:${entry.kind}:${entry.name}`;
      setSelection({ name: entry.name, manual: null, loading: true });
      const result = await onDetail(id, `Open ${entry.name}`, "catalogDetail", { kind: entry.kind, name: entry.name });
      if (request.current !== version) return;
      const manual = result?.data?.kind === entry.kind && result.data.name === entry.name ? result.data : null;
      setSelection({ name: entry.name, manual, loading: false });
    }
    const panel = selection && (selection.loading || !selection.manual) ? feedback?.(`catalog:${kind}:${selection.name}`) : null;
    return h(React.Fragment, null,
      h("div", { className: "el-deck-toolbar" },
        h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Catalog types" },
          kinds.map(([id, label]) => {
            const count = number(data.counts?.[id]);
            return h("button", { type: "button", key: id, "aria-pressed": kind === id, onClick: () => {
              if (kind === id || operation?.busy) return;
              request.current += 1;
              setKind(id);
              setQuery("");
              setSelection(null);
            } }, count === null ? label : `${label} (${count})`);
          })),
        h(Filter, { value: query, onChange: setQuery, label: `Filter ${kindLabel.toLowerCase()}`, placeholder: `Search ${kindLabel.toLowerCase()}…` })),
      h("div", { className: "el-deck-catalog" },
        h("section", { className: "el-deck-catalog-results", "aria-label": kindLabel },
          entries.length ? h("ul", { className: "el-deck-catalog-list" }, entries.map((entry) => {
            const selected = selection?.name === entry.name;
            return h("li", { key: `${entry.kind}:${entry.name}`, "data-selected": selected },
              h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy,
                "aria-label": `Open manual for ${entry.name}`, "aria-pressed": selected, "aria-controls": "el-deck-catalog-manual", ref: selected ? selectedEntry : undefined,
                onClick: () => open(entry) }, text(entry.name, 200) ?? "Unnamed entry"),
              h("p", { className: "el-deck-meta" }, summary(entry.description)));
          })) : h("p", { role: "status" }, query ? "No catalog entries match this search." : "No entries are reported for this category.")),
        h("article", { id: "el-deck-catalog-manual", className: "el-deck-catalog-detail", "aria-label": "Catalog manual" },
          selection ? h(React.Fragment, null,
            h("h2", { ref: manualTitle, tabIndex: -1 }, selection.name),
            selection.manual ? h(CatalogManual, { key: `${kind}:${selection.name}`, manual: selection.manual, description: text(all.find((entry) => entry.kind === kind && entry.name === selection.name)?.description, 2000) }) :
              selection.loading ? h("p", { role: "status" }, "Loading manual…") :
                h("p", { role: panel ? undefined : "status" }, "This manual could not be loaded. Select its name to try again."),
            panel,
            entries.some((entry) => entry.name === selection.name) ? h("button", { type: "button", className: "el-deck-quiet el-deck-catalog-return",
              onClick: () => selectedEntry.current?.focus() }, "Back to selected entry") : null)
            : h(React.Fragment, null, h("h2", null, "Manual"), h("p", { className: "el-deck-meta" }, "Select an entry to read its manual."), panel))));
  }

  function SetupWizard({ data, operation, onAction, feedback, initialStep, onNavigate, catalog, health }) {
    const steps = list(data.steps).filter((step) => (step.kind ?? step.id) !== "setup-heal");
    const blocked = [...new Set(list(data.steps).flatMap((step) => list(step.blockers))
      .filter((message) => typeof message === "string" && message.trim()).map((message) => message.trim()))];
    const setupCheck = steps.find((step) => (step.kind ?? step.id) === "setup-check");
    const firstCredentialStep = steps.find((step) => list(step.credentials).some((credential) => credential.severity !== "ok"));
    const [stepId, setStepId] = useState(initialStep);
    const current = steps.find((step) => step.id === stepId) ?? (data.needsSetup ? setupCheck : firstCredentialStep) ?? steps[0];
    const currentKind = current?.kind ?? current?.id;
    const position = current ? steps.indexOf(current) : -1;
    const credentials = list(current?.credentials);
    const [catalogRead, setCatalogRead] = useState(null);
    const catalogData = catalog ?? catalogRead;
    const wantsCatalog = currentKind === "primer" && !catalogData;
    useEffect(() => {
      if (!wantsCatalog) return;
      let active = true;
      void readTopicSnapshot(controller, "catalog", () => active).then((result) => {
        if (active && result?.data) setCatalogRead(result.data);
      }).catch(() => {});
      return () => { active = false; };
    }, [wantsCatalog]);
    const [project, setProject] = useState("");
    const [roots, setRoots] = useState([""]);
    const rootFieldId = React.useId();
    const lastRootField = useRef(null);
    useEffect(() => { if (roots.length > 1) lastRootField.current?.focus(); }, [roots.length]);
    const [consent, setConsent] = useState(false);
    const [plan, setPlan] = useState(null);
    const [previewed, setPreviewed] = useState(null);
    const scope = { project: project.trim() || undefined, reposRoots: roots.flatMap((value) => value.split(/[\n,]+/)).map((value) => value.trim()).filter(Boolean) };
    const scopeKey = JSON.stringify(scope);
    const visiblePlan = plan?.scopeKey === scopeKey ? plan.data : null;
    const readyToApply = visiblePlan?.ready === true && previewed === scopeKey;
    function changeScope(set, value) {
      set(value);
      setPlan(null);
      setPreviewed(null);
      setConsent(false);
    }
    async function onboarding(mode) {
      if (operation?.busy || (mode === "apply" && (!readyToApply || !consent))) return;
      setConsent(false);
      if (mode === "plan") {
        setPlan(null);
        setPreviewed(null);
        const result = await onAction("onboardingPlan", "Build onboarding plan", scope);
        if (result?.data) setPlan({ scopeKey, data: result.data });
        return;
      }
      setPreviewed(null);
      const result = await onAction("onboardingRun", mode === "apply" ? "Apply onboarding bootstrap" : "Preview onboarding bootstrap",
        { ...scope, apply: mode === "apply" });
      if (mode === "preview" && result?.data?.ok === true) setPreviewed(scopeKey);
      if (mode === "apply" && result?.data?.ok === true) setPlan(null);
    }
    const showSetupBlockers = currentKind === "setup-check" && blocked.length > 0;
    const primer = { cli: ["Tools", "Command-line tools perform tasks on this machine."], skill: ["Skills", "Skills describe repeatable procedures for an agent."], agent: ["Agents", "Agent manuals describe specialist roles. Provision manages team identities and access."] }[current?.primerKind];
    const examples = list(catalogData?.entries).filter((entry) => entry.kind === current?.primerKind);
    const primerCount = number(catalogData?.counts?.[current?.primerKind]);
    const openPrimer = current?.primerKind === "cli" ? (primerCount === null ? "Browse CLI tools" : `Browse ${primerCount} CLI tools`) : current?.primerKind === "skill" ? "Browse skill catalog" : "Browse agent catalog";
    const onboardingStep = ["welcome", "finish"].includes(currentKind) || !current;
    const healthFindings = list(health?.findings);
    const findingByDetail = new Map(healthFindings.map((finding) => [finding.detail, finding]));
    const stepByDetail = new Map(list(current?.plan?.steps).map((step) => [step.detail, step]));
    return h(React.Fragment, null,
      h("section", { className: "el-deck-section el-deck-tour", "aria-label": "Setup tour" },
        current ? h(React.Fragment, null,
          h("div", { className: "el-deck-step" }, h(ProgressBar, { label: `Step ${position + 1} of ${steps.length}`,
            value: 100 * (position + 1) / steps.length, className: "el-chart-progress el-chart-step" })),
          h("h2", null, currentKind === "finish" ? "Tour complete" : text(current.title, 500) ?? "Setup step"),
          h("p", null, currentKind === "finish"
            ? data.needsSetup ? (blocked.length ? `${blocked.length} setup ${blocked.length === 1 ? "finding remains" : "findings remain"} open.` : "The setup check has open findings.") : "The catalog has manuals for tools, skills, and agents."
            : currentKind === "credentials" ? (credentials.some((credential) => credential.severity !== "ok") ? "Set up any credential that needs attention, then check its latest result." : "The credentials listed below are configured.")
            : currentKind === "welcome" ? "Check this machine’s setup and credentials, then explore the tools, skills, and agents available to you."
            : currentKind === "setup-check" ? (data.needsSetup ? "Some checks need attention. You can continue the tour while these are open." : "Review this machine’s latest setup checks.")
            : currentKind === "primer" ? primer?.[1] ?? "Find manuals in Catalog."
            : text(current.body, 4000)),
          showSetupBlockers ? h("details", { open: true },
            h("summary", null, `Setup blockers (${blocked.length})`),
            h("ul", { className: "el-deck-tour-findings" }, blocked.map((message, index) => {
              const finding = findingByDetail.get(message) ?? stepByDetail.get(message);
              const title = text(finding?.title, 200) ?? text(finding?.id, 160)?.replaceAll("-", " ") ?? message.split(/[:.\n]\s+/, 1)[0].slice(0, 110);
              return h("li", { key: index }, h("details", null, h("summary", null, title), h("p", { className: "el-deck-meta" }, text(message, 2000))));
            }))) : null,
          currentKind === "setup-check" ? h(React.Fragment, null,
            h("button", { type: "button", onClick: () => onNavigate("setup-health", current.id) }, "Review setup findings")) : null,
          primer ? h(React.Fragment, null,
            examples.length ? h("p", { className: "el-deck-meta" }, "From the catalog · ", h("strong", null, text(examples[0].name, 200))) : null,
            h("button", { type: "button", className: "el-deck-quiet", onClick: () => onNavigate("catalog", current.id, current.primerKind) }, openPrimer)) : null,
          credentials.length ? h("ul", { className: "el-deck-credential-list" }, credentials.map((credential) => {
            const label = text(credential.label, 200) ?? credential.key;
            const configured = credential.severity === "ok";
            return h("li", { key: credential.key },
              h("div", { className: "el-deck-row-actions" },
                h("strong", null, label),
                h(Status, { label: configured ? "Configured" : credential.severity ? "Needs attention" : "Unknown", tone: configured ? "positive" : "warning" }),
                h("button", { type: "button", className: configured ? "el-deck-quiet" : undefined, disabled: operation?.busy,
                  "aria-label": configured ? `Set up ${label} again` : `Set up credential: ${label}`,
                  onClick: () => {
                    setStepId(current.id);
                    return onAction("runCredentialCeremony", `Set up ${label}`, { key: credential.key });
                  } },
                  configured ? "Set up again" : "Set up credential")),
              credential.text ? h("details", null, h("summary", null, "What was checked"), h("p", { className: "el-deck-meta" }, text(credential.text, 1000))) : null);
          })) : null,
          currentKind === "credentials" ? feedback?.("wizard:runCredentialCeremony") : null,
          steps.length > 1 ? h("div", { className: "el-deck-tour-footer" },
            position > 0 ? h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy, onClick: () => setStepId(steps[position - 1].id) }, "Previous step") : null,
            position === steps.length - 1 ? h("button", { type: "button", className: "el-deck-strong", onClick: () => onNavigate(data.needsSetup ? "setup-health" : "fleet", current.id) }, data.needsSetup ? "Review setup findings" : "Open Operator")
              : h("button", { type: "button", className: "el-deck-strong", disabled: operation?.busy, onClick: () => setStepId(steps[position + 1].id) }, currentKind === "welcome" ? "Check my setup" : currentKind === "setup-check" ? "Continue tour" : "Next step")) : null)
          : data.needsSetup === false ? h("p", { role: "status" }, "Setup is complete.") : h("p", { role: "status" }, "Setup steps are unavailable. Refresh to try again.")),
      onboardingStep ? h("details", { className: "el-deck-section el-deck-onboarding" },
        h("summary", null, "Repository onboarding"),
        h("p", { className: "el-deck-meta" }, "Build a plan for the project and repository roots you want to onboard, then preview the bootstrap for that scope."),
        h("input", { "aria-label": "Onboarding project", placeholder: "Project path (optional)", value: project, disabled: operation?.busy,
          onInput: (event) => changeScope(setProject, event.target.value) }),
        roots.map((value, index) => h("div", { key: index },
          h("div", { className: "el-deck-root-label" }, h("label", { htmlFor: `${rootFieldId}-${index}` }, `Repository root ${index + 1}`),
            index === 0 && h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy,
              onClick: () => setRoots((fields) => [...fields, ""]) }, "Add another repository")),
          h("textarea", { id: `${rootFieldId}-${index}`, ref: index === roots.length - 1 ? lastRootField : undefined,
            rows: 1, placeholder: "Path or multiple paths separated by lines or commas", value, disabled: operation?.busy,
            onInput: (event) => changeScope(setRoots, roots.map((old, i) => i === index ? event.target.value : old)) }))),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => onboarding("plan") }, "Build onboarding plan"),
          h("button", { type: "button", disabled: operation?.busy || !visiblePlan, onClick: () => onboarding("preview") }, "Run bootstrap dry run")),
        visiblePlan ? h("div", null,
          h("h3", null, "Planned changes"),
          h("p", { className: "el-deck-meta" }, scope.project ? `Project: ${scope.project}` : "Project uses the bootstrap default."),
          scope.reposRoots.length ? h("p", { className: "el-deck-meta" }, `Repository roots: ${scope.reposRoots.join(", ")}`) : null,
          list(visiblePlan.steps).length ? h("ol", null, list(visiblePlan.steps).map((step, index) => h("li", { key: step.id ?? index },
            h("strong", null, text(step.title, 500) ?? "Setup step"),
            step.status ? ` · ${text(step.status, 100)}` : "",
            step.detail ? h("div", { className: "el-deck-meta" }, text(step.detail, 2000)) : null))) : null,
          list(visiblePlan.blockers).length ? h(Notice, { title: "Plan is blocked", tone: "warning" },
            h("ul", null, list(visiblePlan.blockers).map((message, index) => h("li", { key: index }, text(message, 2000))))) : null) : null,
        h("div", { className: "el-deck-action-scope" },
          h("p", { className: "el-deck-meta" }, readyToApply ? "The dry run completed for the scope above." : "Build a ready plan and complete its dry run before applying the bootstrap."),
          h("label", null, h("input", { type: "checkbox", checked: consent, disabled: !readyToApply || operation?.busy,
            onChange: (event) => setConsent(event.target.checked) }), " Allow the onboarding bootstrap to make the planned changes"),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", disabled: !readyToApply || !consent || operation?.busy, onClick: () => onboarding("apply") }, "Apply onboarding"))),
        feedback?.("wizard:onboardingPlan", "wizard:onboardingRun")) : null);
  }

  function Utilities({ operation, onCli, feedback }) {
    const [reports, setReports] = useState({});
    const [allowBotHeal, setAllowBotHeal] = useState(false);
    const [allowStatuslineInstall, setAllowStatuslineInstall] = useState(false);
    async function run(id, label, args) {
      if (operation?.busy) return;
      setReports((current) => ({ ...current, [id]: null }));
      const result = await onCli(id, label, args);
      if (typeof result === "string") setReports((current) => ({ ...current, [id]: result.trim().slice(0, 12_000) || `${label} completed successfully.` }));
    }
    const result = (id, label) => operation?.id === id && (operation.busy || operation.error || !reports[id])
      ? feedback?.(id) : reports[id] ? h(Output, { value: reports[id], label }) : null;
    return h("div", { className: "el-operator-utilities" },
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Activity and research"),
        h("p", { className: "el-deck-meta" }, "Harness usage measures recorded local agent activity. Research health checks the research tools separately."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("analytics", "Compute harness usage", ["analytics", "--no-autostart"]) }, "Compute harness usage"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("research-health", "Check research health", ["research-health", "--json"]) }, "Check research health")),
        result("analytics", "Harness analytics"), result("research-health", "Research health result")),
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Automation setup"),
        h("p", { className: "el-deck-meta" }, "The production bot check uses this runtime’s configured Tools root, bot role and expected contract digest. An authorized deployment supplies these settings."),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("bot-check", "Check bot runtime", ["bot-setup", "check", "--json"]) }, "Check bot runtime"),
          h("button", { type: "button", disabled: operation?.busy, onClick: () => run("bot-digest", "Read bot contract digest", ["bot-setup", "contract-digest"]) }, "View bot contract digest")),
        result("bot-check", "Bot runtime result"), result("bot-digest", "Bot contract digest"),
        h("details", null, h("summary", null, "Bot repair options"),
          h("label", null, h("input", { type: "checkbox", checked: allowBotHeal, disabled: operation?.busy,
            onChange: (event) => setAllowBotHeal(event.target.checked) }), " Allow repair of the local bot Tools projection"),
          h("div", { className: "el-deck-row-actions" }, h("button", { type: "button", disabled: operation?.busy || !allowBotHeal,
            onClick: () => { setAllowBotHeal(false); return run("bot-heal", "Repair bot projection", ["bot-setup", "heal", "--json"]); } }, "Repair bot projection"))),
        result("bot-heal", "Bot repair result")),
      h("section", { className: "el-deck-section el-deck-utility" }, h("h2", { "data-el-section-title": "" }, "Claude statusline"),
        h("button", { type: "button", disabled: operation?.busy, onClick: () => run("statusline-check", "Check local statusline", ["statusline", "check"]) }, "Check local statusline"),
        !reports["statusline-check"] && operation?.id !== "statusline-check" ? h("p", { className: "el-deck-meta" }, "The local statusline has not been checked in this view.") : null,
        result("statusline-check", "Statusline result"),
        h("details", null, h("summary", null, "Statusline installation options"),
          h("label", null, h("input", { type: "checkbox", checked: allowStatuslineInstall, disabled: operation?.busy,
            onChange: (event) => setAllowStatuslineInstall(event.target.checked) }), " Allow the reviewed statusline installer to update ~/.claude"),
          h("div", { className: "el-deck-row-actions" }, h("button", { type: "button", disabled: operation?.busy || !allowStatuslineInstall,
            onClick: () => { setAllowStatuslineInstall(false); return run("statusline-install", "Install team statusline", ["statusline", "install"]); } }, "Install statusline"))),
        result("statusline-install", "Statusline installation result")));
  }

  function OperationPanel({ operation, onCancel, onDismiss }) {
    if (!operation) return null;
    return h("section", { className: "el-deck-operation", "aria-label": "Operator action" },
      h("strong", null, operation.label),
      operation.lines.length ? h("pre", { "aria-label": "Operator action progress" }, operation.lines.join("\n")) : null,
      operation.message ? h("p", { role: operation.error ? "alert" : "status" }, operation.message) : h("p", { role: "status" }, "Action running…"),
      operation.command ? h(Output, { value: operation.command, label: operation.kind === "accept" ? "Launch command" : "Command result",
        expanded: operation.kind === "accept" }) : null,
      h("div", { className: "el-deck-row-actions" }, operation.busy
        ? h("button", { type: "button", onClick: onCancel }, "Cancel action")
        : h("button", { type: "button", onClick: onDismiss }, "Dismiss")));
  }

  function viewFreshness(definition, current, now, project) {
    const { id } = definition;
    const { data } = current;
    const canonical = id === "usage" && data && Object.prototype.hasOwnProperty.call(data, "capacity");
    const capacity = canonical && data.capacityAccess?.mode !== "unavailable" ? capacityProjection(data.capacity) : null;
    const source = canonical ? "Control Panel" : definition.projectAction || definition.readAction ? "GitLab" : id === "sync" ? "Artifacts source mirror" : "Operator runtime";
    const observation = canonical ? capacity?.generatedAt : data?.generatedAt;
    const sourceTime = observation == null ? NaN : new Date(observation).getTime();
    const timestamp = Number.isFinite(sourceTime) && sourceTime <= now + 5 * 60_000 ? observation : null;
    const stale = timestamp !== null && now - sourceTime > 5 * 60_000;
    const coverage = id === "convergence-graph" ? convergenceCoverage(data) : null;
    const partial = (id === "usage" && !canonical && data?.available === false && list(data.accounts).length > 0) ||
      (id === "setup-health" && data?.available === false && list(data.findings).length > 0) ||
      (id === "checks" && list(data?.commits).length > 0 && (data.available === false || Boolean(data.error) ||
        data.commits.some((commit) => commit?.pipeline?.error || downstreamOf(commit?.pipeline).some((entry) => entry?.error)))) ||
      coverage === "partial";
    const unavailable = !data || coverage === "unavailable" || (id === "workbench" && !Array.isArray(data.sessions)) ||
      (canonical ? !capacity || capacity.rolloutPending : data.available === false && !partial) ||
      (definition.projectAction && Boolean(data?.error));
    const state = definition.projectAction && !project ? "choose" :
      current.status === "loading" ? "refreshing" :
      unavailable ? "unavailable" :
      current.status === "error" || current.warning ? "unconfirmed" :
      partial ? "partial" :
      stale ? "stale" :
      timestamp === null ? (id === "catalog" || id === "setup-wizard" ? "loaded" : "unknown") : "current";
    return { state, source, timestamp, stale, usable: !unavailable };
  }

  const sourceStatuses = {
    choose: ["Choose a project", "neutral"],
    refreshing: ["Refreshing", "neutral"],
    unavailable: ["Unavailable", "danger"],
    unconfirmed: ["Refresh unconfirmed", "warning"],
    partial: ["Partial data", "warning"],
    stale: ["Stale", "warning"],
    unknown: ["Source time unknown", "neutral"],
    loaded: ["Loaded", "neutral"],
    current: ["Current", "positive"],
  };

  function ViewHeader({ definition, freshness, current, now, onRefresh, titleId, titleRef }) {
    const { state, source, timestamp, stale, usable } = freshness;
    const canRefresh = !definition.static && state !== "choose";
    const observation = canRefresh && h("details", { className: "el-deck-source" },
      h("summary", { "data-stale": stale || undefined }, source,
        usable && timestamp !== null ? ` · ${stale || state !== "current" ? "Last observed" : "Observed"} ${relativeTime(timestamp, now)}` : ""),
      h("dl", { className: "el-deck-meta el-deck-facts" },
        h("dt", null, usable ? "Source observation" : "Source response"),
        h("dd", null, timestamp !== null ? formatTime(timestamp) : "Time unavailable"),
        h("dt", null, "Last check"),
        h("dd", null, current.checkedAt != null ? formatTime(current.checkedAt) : "Pending")));
    return h("header", { className: "el-deck-view-head", "data-el-page-header": "" },
      h("div", null,
        h("h1", { "data-el-page-title": "", id: titleId, ref: titleRef, tabIndex: -1 }, definition.title),
        !definition.static && h("div", { className: "el-deck-page-meta", "data-el-page-description": "" },
          h("span", { role: "status", "aria-live": "polite" },
            h(Status, { label: sourceStatuses[state][0], tone: sourceStatuses[state][1] })),
          observation)),
      canRefresh && h("div", { "data-el-page-actions": "" },
        h("button", { type: "button", onClick: onRefresh, disabled: current.status === "loading", "aria-label": "Refresh current view" },
          h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2,
            strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("path", { d: "M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5" })),
          "Refresh")));
  }

  const contextualOperations = {
    usage: ["*"],
    fleet: ["fleet:*"],
    dispatch: ["*"],
    "setup-health": ["heal-setup"],
    hygiene: ["read-auto-clean", "toggle-auto-clean", "hygiene-*"],
    "convergence-graph": ["graph-*"],
    workflows: ["workflow-definitions", "run:*", "approve:*", "reject:*"],
    "visual-evidence": ["visual:*"],
    workbench: ["workbench-*", "inspect:*", "exec:*", "finalize:*"],
    catalog: ["catalog:*"],
    "setup-wizard": ["heal-setup", "wizard:*"],
    utilities: ["analytics", "research-health", "bot-*", "statusline-*"],
  };
  const matchesAction = (id, pattern) => pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : id === pattern;

  let mirrorRead = null;
  function readMirrorHead() {
    if (!mirrorRead) {
      mirrorRead = runDeckProcess(host, [], { processId: "tools-mirror-head", timeoutMs: 90_000, maxOutputLength: 8192 })
        .then((output) => {
          const record = JSON.parse(output)?.data;
          if (record?.ref !== "refs/remotes/mirror/main" || !/^[a-f0-9]{40}$/.test(record.commitSha ?? "")) {
            throw new Error("Invalid Tools mirror response");
          }
          return { commitSha: record.commitSha, generatedAt: Date.now() };
        }).catch(() => {
          throw new Error("Couldn’t read the Tools mirror. Check the Operator mirror helper and your Artifacts connection, then refresh.");
        }).finally(() => { mirrorRead = null; });
    }
    return mirrorRead;
  }

  function RuntimeHealth({ attempt, setup, problem, lastReadAt }) {
    const [report, setReport] = useState(undefined);
    useEffect(() => {
      let active = true;
      setReport(undefined);
      void readRuntimeStatus(host).then(result => { if (active) setReport(result); });
      return () => { active = false; };
    }, [attempt, setup, problem]);
    const phase = report?.phase;
    const service = report?.service;
    const updateBlocked = BLOCKED_UPDATES.has(phase);
    if (!setup && !problem && !updateBlocked && (!service || service === "ready")) return null;
    const serviceLabels = { ready: "Responding", stopped: "Stopped", unready: "Running, readiness unconfirmed", "handshake-timeout": "Handshake timed out" };
    const bridgeIssues = {
      "handshake-timeout": "Daemon handshake timed out",
      "bridge-missing": "Runtime missing from the Buzz executable path",
      disconnected: "Could not connect to the daemon",
    };
    const facts = [
      ["Daemon status", serviceLabels[service] ?? (report === undefined ? "Checking…" : "Status check unavailable")],
      ["Operator bridge", service === "handshake-timeout" && problem === "handshake-timeout" ? null : bridgeIssues[problem]],
      ["Last successful daemon read", lastReadAt ? formatTime(lastReadAt) : "None recorded on this device"],
      ["Managed Tools update", phase && h(Status, { label: UPDATE_PHASES[phase], tone: updateBlocked ? "warning" : "neutral" })],
      ["Installed revision", report?.installed && h("code", null, report.installed)],
      ["Reported target", report?.target && h("code", null, report.target)],
    ];
    let recovery;
    if (problem === "bridge-missing") recovery = "Run the team Tools setup to install buzz-operator-agent, then reopen Buzz.";
    else if (service === "stopped") recovery = "Check el-deckd supervisor status --json. Run el-deckd supervisor install to restore the managed service, then refresh.";
    else if (service === "handshake-timeout" || problem === "handshake-timeout") recovery = "Refresh to retry. If the timeout recurs, run el-deckd status --json to inspect the live error.";
    else if (report === null || service === "unready") recovery = "Run el-deckd status --json in a terminal to inspect daemon readiness. If the command is missing, run the team Tools setup.";
    else if (problem === "disconnected") recovery = "Refresh to reconnect the Operator bridge.";
    return h("section", { className: "el-deck-section", "aria-label": "Operator runtime health" },
      h("h2", { "data-el-section-title": "" }, "Operator runtime"),
      h("dl", { className: "el-deck-meta el-deck-facts" }, facts.map(([label, value]) => value &&
        h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value)))),
      recovery && h("p", null, recovery),
      updateBlocked && h("p", null, phase === "remote-unverified"
        ? "Check Tools distribution access and the managed update log, then run el-sync up to verify the target."
        : "Inspect the latest el-sync update log, resolve the reported failure, then run el-sync up."));
  }

  function ReadinessLink() {
    const [unavailable, setUnavailable] = useState(false);
    async function open() {
      try {
        const result = await ctx.navigation.open({ version: 1, kind: "page", pluginId: "enrichlayer.hub", pageId: "main" });
        setUnavailable(result?.status !== "opened");
      } catch { setUnavailable(true); }
    }
    return h("div", { className: "el-deck-toolbar" }, h("button", { type: "button", onClick: open }, "Open readiness"),
      unavailable && h("span", { role: "status" }, "Open EL Hub from the dock to check readiness."));
  }

  function DeckPage({ navigation } = {}) {
    const params = navigation?.target?.route?.params;
    const routeTopic = readinessRoute(params) ? params.topic : null;
    const routeFinding = routeTopic ? params.finding ?? "" : "";
    const [topic, setTopic] = useState(routeTopic ?? lastTopic);
    const [catalogKind, setCatalogKind] = useState("cli");
    const [workSource, setWorkSource] = useState(null);
    const [tourReturn, setTourReturn] = useState(null);
    const [healthFilter, setHealthFilter] = useState(routeFinding);
    useEffect(() => {
      if (routeTopic) {
        setTopic(routeTopic);
        setHealthFilter(routeFinding);
      }
    }, [routeTopic, routeFinding, navigation?.entryId]);
    const page = useRef(null);
    const navSummary = useRef(null);
    const titleRef = useRef(null);
    const focusSelectedTitle = useRef(false);
    useEffect(() => {
      if (focusSelectedTitle.current) {
        focusSelectedTitle.current = false;
        titleRef.current?.focus();
      }
    }, [topic]);
    const titleId = React.useId();
    const activeTopic = useRef(topic);
    activeTopic.current = topic;
    const [lastReadAt, setLastReadAt] = useState(() => {
      try {
        const at = Number(window.localStorage.getItem(LAST_DAEMON_READ_KEY));
        return at > 0 && at <= Date.now() ? at : null;
      } catch { return null; }
    });
    const [clock, setClock] = useState(Date.now);
    useEffect(() => {
      const timer = setInterval(() => setClock(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, []);
    const now = Math.max(clock, Date.now());
    const [gitLabProject, setGitLabProject] = useState(() => {
      try { return validatedGitLabProject(window.localStorage.getItem(GITLAB_PROJECT_STORAGE_KEY) ?? ""); } catch { return ""; }
    });
    const [gitLabProjectInput, setGitLabProjectInput] = useState(gitLabProject);
    const [gitLabProjectError, setGitLabProjectError] = useState("");
    const [wide, setWide] = useState(() => window.innerWidth > 720);
    const [navOpen, setNavOpen] = useState(false);
    useEffect(() => {
      const resize = () => setWide((page.current?.getBoundingClientRect().width || window.innerWidth) > 720);
      resize();
      if (typeof window.ResizeObserver === "function" && page.current) {
        const observer = new window.ResizeObserver(resize);
        observer.observe(page.current);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }, []);
    const [operation, setOperation] = useState(null);
    const cliAbort = useRef(null);
    useEffect(() => () => cliAbort.current?.abort(), []);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState({ status: "loading", topic });
    const generation = useRef(0);
    const retainedViews = useRef(new Map());
    const liveSnapshot = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
    const definition = TOPICS.find((item) => item.id === topic);
    const load = useCallback(async (selected, { quiet = false } = {}) => {
      if (activeTopic.current !== selected) return null;
      const selectedDefinition = TOPICS.find((item) => item.id === selected);
      const { projectAction } = selectedDefinition;
      if (selectedDefinition.static || (projectAction && !gitLabProject)) return null;
      const scope = { topic: selected, project: projectAction ? gitLabProject : null };
      const connection = ctx.relay?.snapshot?.();
      const cacheKey = JSON.stringify([scope.topic, scope.project]);
      const retain = (previous) => previous.topic === scope.topic && previous.project === scope.project
        ? previous : retainedViews.current.get(cacheKey) ?? scope;
      const current = ++generation.current;
      const isCurrent = () => generation.current === current && activeTopic.current === selected;
      // A background poll keeps the current view on screen instead of marking it as refreshing.
      if (!quiet) setState((previous) => ({ ...retain(previous), status: "loading", message: null }));
      try {
        let data;
        let warning = null;
        if (projectAction) {
          const result = await controller.read(projectAction, { project: scope.project }, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.[selected]) || (data.available === true && data.repo !== scope.project)) {
            const label = selected === "mrs" ? "merge-request" : "pipeline";
            throw new Error(`The Operator runtime returned an invalid ${label} snapshot for this project.`);
          }
          if (data.available !== true || data.error) data = { ...data, available: false, repo: scope.project, [selected]: [] };
        } else if (selectedDefinition.readAction) {
          const result = await controller.read(selectedDefinition.readAction, {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.commits)) throw new Error("The Operator runtime returned an invalid CI snapshot.");
        } else if (selected === "sync") {
          data = await readMirrorHead();
        } else if (selected === "setup-wizard") {
          const result = await controller.read("wizardFlow", {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!data) throw new Error("The Operator runtime returned no setup wizard.");
        } else {
          const result = await readTopicSnapshot(controller, selectedDefinition.topic, isCurrent);
          if (!result) return null;
          ({ data, warning } = result);
        }
        if (selected === "dispatch" && !warning && isCurrent()) {
          let status = null;
          try {
            const result = await controller.read("dispatch.status", {}, isCurrent);
            status = list(result?.data?.lines).join("\n");
          } catch { /* The dispatch rows remain useful when breaker status is unavailable. */ }
          data = { ...data, breaker: breakerState(status) };
        }
        if (isCurrent()) {
          const checkedAt = Date.now();
          if (selected === "setup-health" && !warning && connection?.status === "ready" &&
            ctx.relay?.snapshot?.()?.scope === connection.scope) rememberMachineReadiness(data, connection.scope);
          if (usesDaemonTopic(selectedDefinition) && !warning) {
            setLastReadAt(checkedAt);
            try { window.localStorage.setItem(LAST_DAEMON_READ_KEY, String(checkedAt)); } catch { /* Keep the timestamp for this session. */ }
          }
          const observation = { ...scope, status: "ready", data, warning, checkedAt };
          // Bound project-specific retained views for the life of this page.
          retainedViews.current.delete(cacheKey);
          retainedViews.current.set(cacheKey, observation);
          if (retainedViews.current.size > 40) retainedViews.current.delete(retainedViews.current.keys().next().value);
          setState(observation);
        }
        return warning ? null : data;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        const message = projectAction && detail.includes(`Unsupported Operator action: ${projectAction}`)
          ? selected === "mrs"
            ? "Update the managed CLI to load this project, then refresh. Project-scoped merge requests require the release containing DEV-16280."
            : "Update the managed CLI to a release with project-scoped pipeline support, then refresh."
          : selectedDefinition.readAction && detail.includes(`Unsupported Operator action: ${selectedDefinition.readAction}`)
          ? "Update the managed CLI to a release that reads CI for main (DEV-16668), then refresh."
          : detail;
        const missingBridge = /^Could not start buzz-operator-agent:.*(?:no such file|os error 2\b|cannot find the file)/i.test(detail);
        const runtimeProblem = missingBridge ? "bridge-missing" : error?.runtimeProblem;
        if (isCurrent()) setState((previous) => ({ ...retain(previous), status: "error", message, runtimeProblem, warning: null, checkedAt: Date.now() }));
        return null;
      }
    }, [gitLabProject]);
    function startOperation(kind, id, label) {
      if (operation?.busy) return false;
      setOperation({ kind, id, label, topic, busy: true, lines: [], message: "", error: false, command: "" });
      return true;
    }
    function finishOperation(id, message, error = false, command = "") {
      setOperation((previous) => previous?.id === id ? { ...previous, busy: false, message, error, command } : previous);
    }
    async function connect(account) {
      if (!startOperation("connect", account.id, `Connect ${account.label}`)) return;
      try {
        const result = await controller.connect(account.id, (line) => {
          if (!line) return;
          setOperation((previous) => previous?.id === account.id
            ? { ...previous, lines: [...previous.lines, line].slice(-12) } : previous);
        });
        finishOperation(account.id, result.message ?? "The provider login finished; refreshing account state.");
        await load("usage");
      } catch (error) {
        finishOperation(account.id, error instanceof Error ? error.message : String(error), true);
      }
    }
    async function accept(issue) {
      if (!startOperation("accept", issue, `Claim ${issue}`)) return;
      try {
        const result = await controller.accept(issue);
        if (!result.data?.accepted) throw new Error(`${issue} is already taken or unavailable.`);
        const snapshot = await load("dispatch");
        const row = list(snapshot?.tasks).find((task) => task.issue === issue);
        const confirmation = row?.status && row.status !== "queued"
          ? `Claimed. Dispatch now reports ${row.status}.`
          : "The claim was accepted. The queue hasn’t confirmed the new state yet. Check Dispatch before starting work.";
        finishOperation(issue, `${confirmation} Run the task in your supervised terminal:`, false, text(result.data.command, 4000) ?? "");
      } catch (error) {
        finishOperation(issue, error instanceof Error ? error.message : String(error), true);
      }
    }
    async function sidecar(id, label, action, payload = {}, refresh = true) {
      if (!startOperation(action, id, label)) return null;
      try {
        const result = await controller.request(action, payload, (line) => {
          if (!line) return;
          setOperation((previous) => previous?.id === id ? { ...previous, lines: [...previous.lines, line].slice(-12) } : previous);
        });
        if ((action === "catalogDetail" && result.data?.name === payload.name && result.data.kind === payload.kind) ||
            (action === "readAutoClean" && typeof result.data?.enabled === "boolean")) {
          setOperation((previous) => previous?.id === id ? null : previous);
        } else {
          finishOperation(id, result.message ?? `${label} completed.`);
        }
        if (refresh) await load(topic);
        return result;
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
        return null;
      }
    }
    async function cli(id, label, args, input = "", processId = "deck-cli") {
      if (!startOperation("cli", id, label)) return null;
      const abort = new AbortController();
      cliAbort.current = abort;
      try {
        const output = await runDeckProcess(host, args, { input, timeoutMs: 15 * 60_000, processId, signal: abort.signal });
        finishOperation(id, `${label} completed.`, false, text(output, 12_000) ?? "");
        await load(topic);
        return output;
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
        return null;
      } finally {
        if (cliAbort.current === abort) cliAbort.current = null;
      }
    }
    async function breaker(action) {
      const id = `dispatch-${action}`;
      if (!startOperation("breaker", id, action === "abort" ? "Pause all dispatch claims" : "Resume dispatch")) return;
      try {
        await changeDispatchBreaker(controller, action);
        await load("dispatch");
        finishOperation(id, action === "abort" ? "Dispatch halt confirmed by status readback." : "Dispatch resume confirmed by status readback.");
      } catch (error) {
        finishOperation(id, error instanceof Error ? error.message : String(error), true);
      }
    }
    useEffect(() => {
      if (definition.static) return;
      if (definition.pollMs) {
        // One read at a time: a poll that started a new read would discard the one still running.
        let reading = true;
        const done = () => { reading = false; };
        void load(topic).then(done, done);
        const timer = setInterval(() => {
          if (reading || document.visibilityState === "hidden") return;
          reading = true;
          void load(topic, { quiet: true }).then(done, done);
        }, definition.pollMs);
        return () => { clearInterval(timer); generation.current += 1; };
      }
      void load(topic);
      if (definition.live) return () => { generation.current += 1; };
      const timer = setInterval(() => void load(topic), 60_000);
      return () => { clearInterval(timer); generation.current += 1; };
    }, [topic, attempt, load, definition?.live, definition?.static, definition?.pollMs]);
    const streamed = topic !== "sync" && definition.live && definition.topic ? liveSnapshot.aggregate?.topics?.[definition.topic] : undefined;
    const selectedState = state.topic === topic && (!definition.projectAction || state.project === gitLabProject) ? state : { status: "loading" };
    const current = definition.static ? { status: "ready", data: {} } :
      streamed !== undefined ? { ...selectedState, data: streamed } : selectedState;
    const freshness = viewFreshness(definition, current, now, gitLabProject);
    const viewState = freshness.state;
    const connectionProblem = liveSnapshot.daemonStartupFailed
      ? (liveSnapshot.daemonHandshakeTimedOut ? "handshake-timeout" : "disconnected") : null;
    const runtimeProblem = current.status === "error"
      ? current.runtimeProblem || connectionProblem || (usesDaemonTopic(definition) ? "topic-read-failed" : null)
      : connectionProblem;
    const operationPanel = operation ? h(OperationPanel, { operation,
      onCancel: () => cliAbort.current ? cliAbort.current.abort() : controller.cancel(),
      onDismiss: () => setOperation(null) }) : null;
    const feedback = (...actions) => operation?.topic === topic && actions.some((action) => matchesAction(operation.id, action)) ? operationPanel : null;
    const actionInView = operation?.topic === topic;
    const placedInView = (current.data || topic === "workbench") && actionInView &&
      contextualOperations[topic]?.some((action) => matchesAction(operation.id, action));
    const fallbackPanel = !placedInView && (actionInView || operation?.busy) ? operationPanel : null;
    function chooseTopic(id, event, fromTour = false, finding = "", workId = null) {
      setWorkSource(workId ? { topic: id, id: workId } : null);
      setHealthFilter(finding);
      if (!fromTour) setTourReturn(null);
      lastTopic = id;
      setTopic(id);
      setNavOpen(false);
      if (!wide) navSummary.current?.focus();
      else if (!event || event.detail === 0) {
        if (id === topic) titleRef.current?.focus();
        else focusSelectedTitle.current = true;
      }
    }
    return h("section", { ref: page, "data-el-deck": "", "aria-label": "Operator" },
      h("div", { className: "el-deck-layout", "data-work-home": topic === "work" ? "" : undefined },
      h("details", { className: "el-deck-nav-disclosure", open: (wide && topic !== "work") || navOpen,
        onToggle: (event) => { if (!wide || topic === "work") setNavOpen(event.currentTarget.open); } },
      h("summary", { ref: navSummary }, `Operator views · ${definition.title}`),
      h("nav", { className: "el-deck-nav", "aria-label": "Operator topics" }, TOPIC_GROUPS.map((group) =>
        h("section", { key: group.title }, h("h2", { className: "el-deck-nav-label" }, group.title), group.ids.map((id) => {
          const item = TOPICS.find((entry) => entry.id === id);
          return h("button", { key: id, type: "button", "aria-current": topic === id ? "page" : undefined, onClick: (event) => chooseTopic(id, event) }, item.title);
        }))))),
      h("div", { className: "el-deck-content", "data-operator-view": topic, role: "region", "aria-labelledby": titleId,
        "data-narrow-content": ["hygiene", "notifications", "setup-wizard", "sync", "utilities", "visual-evidence"].includes(topic) ? "" : undefined },
      h(ViewHeader, { definition, freshness, current, now, titleId, titleRef, onRefresh: () => setAttempt((value) => value + 1) }),
      h(RuntimeHealth, { attempt, setup: topic === "setup-health", problem: runtimeProblem, lastReadAt }),
      fallbackPanel,
      (topic === "setup-health" || topic === "setup-wizard") && ctx.navigation?.open ? h(ReadinessLink) : null,
      topic === "work" ? h(WorkHome, { onThreads: () => chooseTopic("work-threads"), onSource: (id, workId) => chooseTopic(id, null, false, "", workId) }) : null,
      workSource?.topic === topic && h("div", { className: "el-deck-toolbar" },
        h("button", { type: "button", onClick: () => chooseTopic("work") }, "Back to work"),
        h("span", null, workSource.id), h("button", { type: "button", onClick: () => setWorkSource(null) }, topic === "workflows" ? "Show all runs" : "Show all tasks")),
      topic === "work-threads" ? h("section", { className: "el-deck-work-threads", "aria-label": "Work threads" }, h(WorkThreadIndex, null)) : null,
      tourReturn && topic !== "setup-wizard" ? h("button", { type: "button", onClick: () => chooseTopic("setup-wizard", null, true) }, "Return to setup tour") : null,
      definition.projectAction ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        const project = validatedGitLabProject(gitLabProjectInput);
        if (!project) {
          setGitLabProjectError("Enter a GitLab namespace/project, such as vertical-int/tools."); return;
        }
        setGitLabProjectError("");
        if (project === gitLabProject) return;
        try { window.localStorage.setItem(GITLAB_PROJECT_STORAGE_KEY, project); } catch { /* Read remains usable without persistence. */ }
        generation.current += 1;
        setState({ status: "loading", topic, project });
        setGitLabProject(project);
      } },
        h("input", { "aria-label": "GitLab project", value: gitLabProjectInput, placeholder: "namespace/project", "aria-invalid": Boolean(gitLabProjectError), onInput: (event) => {
          setGitLabProjectInput(event.target.value);
          setGitLabProjectError("");
        } }),
        h("button", { type: "submit", disabled: gitLabProjectInput.trim() === gitLabProject }, "Load project"),
        gitLabProjectError ? h("p", { role: "alert" }, gitLabProjectError) : null,
        !gitLabProject ? h("p", { className: "el-deck-meta" }, "Choose a project to load merge requests and pipelines.") : null) : null,
      topic === "workbench" ? h("p", { className: "el-deck-meta" }, "Local sessions store evidence on this machine. Use Work threads for Buzz conversations.") : null,
      current.status === "loading" && !current.data && viewState !== "choose" ? h("p", { className: "el-deck-meta" }, "Waiting for the source to respond.") : null,
      current.status === "error" ? h(Notice, { title: `Couldn’t refresh ${definition.title.toLowerCase()}`, tone: "danger" },
        !current.runtimeProblem && h("p", null, current.message),
        current.data && freshness.usable ? h("p", null, "Showing the last successful snapshot. Use Refresh to retry.") : null) : null,
      current.warning ? h(Notice, { title: "Refresh could not be confirmed", tone: "warning" }, h("p", null, current.warning)) : null,
      !current.data && current.status === "ready" && topic !== "workbench" ? h(Notice, { title: "Observation unavailable", tone: "warning" },
        "The Operator runtime cleared this observation. Refresh to check again.") : null,
      topic === "workbench" ? h(Workbench, { data: current.data, viewState,
        inventoryNoticeShown: current.status === "error" || Boolean(current.warning), operation, feedback, onCli: cli }) : null,
      current.data ? h(React.Fragment, null,
        topic === "usage" ? h(Usage, { data: current.data, operation, feedback, onConnect: connect, onSignIn: () => sidecar("capacity-login", "Sign in to Control Panel", "capacity.login") }) : null,
        topic === "fleet" ? h(Fleet, { data: current.data, operation, feedback, viewState, onOpen: (kind, session) => sidecar(`fleet:${kind}:${session.sessionId}`, "Open Fleet destination", "openFleet", { kind, session }) }) : null,
        topic === "dispatch" ? h(Dispatch, { data: { ...current.data, breaker: viewState === "current" ? current.data.breaker : "unknown" }, operation, feedback, onAccept: accept, onBreaker: breaker, exactIssue: workSource?.id }) : null,
        topic === "mrs" ? h(Mrs, { data: current.data, viewState }) : null,
        topic === "setup-health" ? h(SetupHealth, { key: healthFilter, data: current.data, initialFilter: healthFilter, operation, feedback, onHeal: () => sidecar("heal-setup", "Repair setup", "healSetup") }) : null,
        topic === "hygiene" ? h(Hygiene, { data: current.data, operation, feedback,
          onReadAutoClean: () => sidecar("read-auto-clean", "Read automatic cleanup setting", "readAutoClean", {}, false), onToggle: async () => {
          const result = await sidecar("toggle-auto-clean", "Toggle automatic worktree cleanup", "toggleAutoClean");
          if (typeof result?.data?.enabled === "boolean") finishOperation("toggle-auto-clean", `Automatic cleanup ${result.data.enabled ? "enabled" : "disabled"}.`);
          return result;
        }, onCli: cli }) : null,
        topic === "factory-durability" ? h(FactoryDurability, { data: current.data }) : null,
        topic === "agent-graph" ? h(AgentGraph, { data: current.data, viewState }) : null,
        topic === "convergence-graph" ? h(ConvergenceGraph, { data: current.data, operation, feedback, onCli: cli }) : null,
        topic === "sync" ? h(Sync, { data: current.data, bookmark: liveSnapshot.aggregate?.topics?.sync, viewState }) : null,
        topic === "pipelines" ? h(Pipelines, { data: current.data, viewState }) : null,
        topic === "checks" ? h(Checks, { data: current.data }) : null,
        topic === "notifications" ? h(Notifications, { data: current.data, viewState, onNavigate: chooseTopic }) : null,
        topic === "workflows" ? h(Workflows, { data: current.data, operation, feedback, onCli: cli, exactRun: workSource?.id }) : null,
        topic === "presence" ? h(Presence, { data: current.data }) : null,
        topic === "visual-evidence" ? h(VisualEvidence, { data: current.data, viewState, operation, feedback, onAction: (action, label, payload) => sidecar(`visual:${action}`, label, action, payload) }) : null,
        topic === "catalog" ? h(Catalog, { data: current.data, initialKind: catalogKind, operation, feedback, onDetail: (id, label, action, payload) => sidecar(id, label, action, payload, false) }) : null,
        topic === "setup-wizard" ? h(SetupWizard, { data: current.data, operation, feedback, initialStep: tourReturn, catalog: liveSnapshot.aggregate?.topics?.catalog, health: liveSnapshot.aggregate?.topics?.setupHealth,
          onNavigate: (id, step, kind) => { setTourReturn(step); if (kind) setCatalogKind(kind); chooseTopic(id, null, true); }, onAction: (action, label, payload) => sidecar(`wizard:${action}`, label, action, payload,
          action === "runCredentialCeremony" || (action === "onboardingRun" && payload.apply === true)) }) : null,
        topic === "utilities" ? h(Utilities, { operation, feedback, onCli: cli }) : null) : null)));
  }

  function DashboardContents({ model, send, busy }) {
    const state = model.state;
    const [drafts, setDrafts] = useState({});
    const questions = list(state.questions);
    const pending = new Map(list(model.pending).map(item => [item.questionId, item.answer]));
    const steps = list(state.steps);
    const now = Date.now();
    const elapsed = time => Number.isFinite(Date.parse(time)) ? relativeTime(time, now) : "Time unknown";
    const stale = !state.finishedAt && now - Date.parse(state.updatedAt) > 15 * 60_000;
    const waits = list(state.waits);
    const blockers = list(state.blockers);
    const slow = steps.some(step => step.status === "doing" && now - Date.parse(step.startedAt) > 30 * 60_000);
    const blocked = blockers.some(item => !item.clearedAt) || waits.some(item => !item.clearedAt && Date.parse(item.until) < now);
    const section = (title, rows, render) => rows.length ? h("section", { className: "el-deck-section" }, h("h3", null, title), h("ul", null, ...rows.map((row, index) => h("li", { key: row.id ?? index }, render(row))))) : null;
    const text = value => typeof value === "string" ? value : "";
    const href = value => { try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password ? u.href : null; } catch { return null; } };
    const link = (value, label) => href(value) ? h("a", { href: href(value), target: "_blank", rel: "noopener noreferrer" }, label) : label;
    const ago = (label, value) => value && h("span", null, label, " ", h("time", { dateTime: value, title: value }, elapsed(value)));
    const open = questions.filter(q => !q.answer && !pending.has(q.id));
    return h(React.Fragment, null,
      h("header", null, h("h2", null, state.title), state.context && h("p", null, state.context),
        h("p", null, state.finishedAt ? "Finished" : blocked ? "Blocked" : stale || slow ? "At risk" : state.overall === "auto" ? "On track" : state.overall,
          " · ", steps.filter(step => ["done", "skipped"].includes(step.status)).length, " of ", steps.length, " steps complete"),
        ago("Updated", state.updatedAt), state.note && h("p", null, state.note)),
      stale && h("p", { role: "status" }, "No dashboard update in more than 15 minutes."),
      slow && h("p", { role: "status" }, "A step has been running for more than 30 minutes."),
      section("Steps", steps, step => h(React.Fragment, null, h("strong", null, step.title), " · ", step.status, step.detail && h("p", null, step.detail),
        step.doneWhen && h("p", null, "Done when ", step.doneWhen), step.issue && h(IssueLink, { issue: step.issue }),
        list(step.history).length > 0 && h("details", null, h("summary", null, "Previous values"), ...step.history.map((entry, i) => h("p", { key: i }, [entry.at, entry.field, entry.value, entry.by].filter(Boolean).join(" · ")))))),
      section("Questions", questions, q => h(React.Fragment, null, h("strong", null, q.question), h("p", null, "Default: ", q.default),
        q.answer ? h("p", null, "Answered: ", q.answer) : pending.has(q.id) ? h("p", null, "Waiting for agent pickup: ", pending.get(q.id)) :
          h("label", null, "Your answer", h("input", { value: drafts[q.id] ?? "", disabled: busy, maxLength: 2000, onChange: e => setDrafts({ ...drafts, [q.id]: e.target.value }) })))),
      open.length > 0 && h("form", { onSubmit: async event => { event.preventDefault(); if (await send(open.map(q => ({ questionId: q.id, answer: drafts[q.id]?.trim() || "default", question: q.question, default: q.default })))) setDrafts({}); } },
        h("p", null, "Blank answers keep the displayed defaults."), h("button", { disabled: busy, type: "submit", className: "el-deck-strong" }, "Send answers to dashboard agent")),
      section("Stuck and waiting", [...blockers, ...waits], item => h(React.Fragment, null, item.what, " · ", item.clearedAt ? "Cleared" : item.until ? (Date.parse(item.until) < now ? "Overdue" : "Waiting") : "Blocked",
        item.until && h("p", null, item.until), item.note && h("p", null, item.note), item.issue && h(IssueLink, { issue: item.issue }))),
      section("Deliverables", list(state.deliverables), item => h(React.Fragment, null, link(item.url, item.title), item.note && h("p", null, item.note), item.url && !href(item.url) && h("code", null, item.url))),
      section("Linked issues", list(state.issues), item => h(React.Fragment, null, h(IssueLink, { issue: item.id }), " · ", text(item.role), " ", text(item.title))),
      section("Timeline", list(state.events).slice().reverse(), event => h(React.Fragment, null, ago("", event.at), " ", event.text)),
      state.agent && h("details", null, h("summary", null, "Agent session and resume"), h("p", null, [state.agent.harness, state.agent.branch, state.agent.runtime?.name, state.agent.sessionId].filter(Boolean).join(" · ")),
        model.resume && h("pre", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, model.resume)),
      model.hosted && link(model.hosted, "Open original hosted dashboard"));
  }

  function TaskDashboardPanel({ context, channelContext }) {
    const conn = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    const channelId = context?.channelId ?? channelContext?.channelId;
    const threadId = context?.rootId ?? channelContext?.threadId;
    if (conn.status !== "ready" || !channelId || !/^[0-9a-f]{64}$/.test(threadId ?? "")) return h("p", null, "Open a work thread to connect its task dashboard.");
    const scope = { viewer: conn.session.viewer, origin: conn.scope.slice(0, -(conn.session.viewer.length + 1)), channelId, threadId };
    return h(TaskDashboardView, { key: JSON.stringify([scope,conn.generation]), scope, generation: conn.generation });
  }

  function TaskDashboardView({ scope, generation }) {
    const [model, setModel] = useState(null);
    const [choices, setChoices] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const active = useRef(null);
    useEffect(() => {
      void perform("read", {optional: true});
      return () => { active.current?.abort(); active.current = null; };
    }, []);
    function current() {
      const conn = ctx.relay.snapshot();
      return conn.status === "ready" && conn.generation === generation && conn.session.viewer === scope.viewer && conn.scope === scope.origin + ":" + scope.viewer;
    }
    async function perform(op, body = {}) {
      if (active.current || !current()) return false;
      const abort = new AbortController();
      active.current = abort;
      setBusy(true); setError("");
      try {
        const output = await runDeckProcess(host, [], { processId: "task-dashboard", input: JSON.stringify({ op, scope, ...body }) + "\n", signal: abort.signal, timeoutMs: 40_000, maxOutputLength: 2_097_152 });
        if (!current() || abort.signal.aborted) return false;
        const data = JSON.parse(output);
        if (data.error) throw new Error(data.error);
        if (op === "list") setChoices(data.items);
        else { setChoices(null); setModel(data); }
        return true;
      } catch (e) { if (!abort.signal.aborted && current()) setError(e.message); return false; }
      finally { if (active.current === abort) { active.current = null; if (!abort.signal.aborted) setBusy(false); } }
    }
    const connectionControls = h(React.Fragment, null,
      h("div", { className: "el-deck-toolbar" }, h("button", { disabled: busy, onClick: () => perform("read") }, model?.state ? "Refresh dashboard" : "Open connected dashboard"),
        h("button", { disabled: busy, onClick: () => perform("list", { source: "local" }) }, "Choose local dashboard"),
        h("button", { disabled: busy, onClick: () => perform("list", { source: "hosted" }) }, "Choose hosted dashboard")),
      choices && h("section", null, h("h3", null, "Connect to this thread"),
        !choices.length && h("p", null, "No eligible dashboards found."),
        ...choices.map(item => h("button", { type: "button", key: item.id, disabled: busy, onClick: () => perform("bind", { id: item.id, source: item.source }) }, item.title, " · ", item.project, " · ", item.slug))));
    return h("section", { className: "el-deck-main", "data-el-deck": "", "data-el-work-dock": "", "aria-label": "Original task dashboard" },
      !model?.state && h(React.Fragment, null, h("h2", null, "Task dashboard"),
        h("p", null, "Open the connected dashboard or choose one for this thread."), connectionControls),
      busy && h("p", { role: "status" }, "Reading dashboard…"), error && h("p", { role: "alert" }, error),
      model?.state && h(DashboardContents, { key: model.id, model, busy, send: answers => perform("answer", { id: model.id, answers }) }),
      model?.state && h("details", { className: "el-dashboard-connection" }, h("summary", null, "Dashboard connection"), connectionControls),
      model?.state && h("button", { type: "button", disabled: busy, onClick: () => perform("export", { id: model.id }) }, "Save offline dashboard, state and resume brief"),
      model?.exportFile && h("p", { role: "status" }, "Offline copy saved on this machine ", h("code", { style: { overflowWrap: "anywhere" } }, model.exportFile)));
  }

  function WorkbenchPanel({ channelContext }) {
    const connection = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
    const { channelId, threadId } = channelContext ?? {};
    const hasDetails = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe, () => Boolean(ctx.panels?.resolve?.(WORK_DETAILS_TARGET)));
    const [detailStatus, setDetailStatus] = useState({ key: null, text: "" });
    if (connection.status !== "ready") return h("p", { role: "status" }, "Connect to Buzz to open Workbench.");
    const key = JSON.stringify([channelId, threadId]);
    // The plan, checklist and evidence open as a tab beside this thread; the page does not change.
    function showDetails() {
      const opened = ctx.panels.requestOpen({ target: WORK_DETAILS_TARGET, channelId, rootId: threadId });
      setDetailStatus({ key, text: opened ? "" : "Buzz could not open work details beside this thread." });
    }
    const sessionKey = JSON.stringify([connection.scope, connection.generation, channelId, threadId]);
    // Without an open thread, the panel lists every work thread; each opens in its real conversation.
    if (!threadId) return h("section", { "data-el-deck": "", "data-el-deck-workbench-panel": "", "aria-label": "Work threads" },
      h(SessionConversations, { key: sessionKey, session: connection.session, open: openWorkThread }));
    const suffix = ":" + connection.session.viewer;
    const communityOrigin = connection.scope?.endsWith(suffix) ? connection.scope.slice(0, -suffix.length) : undefined;
    const sessionLink = workbenchRoute({ channelId, threadId, communityOrigin }) && { channelId, threadId, communityOrigin };
    return h("section", { "data-el-deck": "", "data-el-deck-workbench-panel": "", "aria-label": "Workbench for this thread" },
      h("h2", null, h(WorkThreadTitle, { key: sessionKey, session: connection.session, row: { channelId, threadId }, fallback: `Thread ${threadId.slice(0, 8)}` })),
      h(SessionConversations, { key: sessionKey, session: connection.session, channelId, threadId }),
      h("div", { className: "el-deck-workbench-actions" },
        h("button", { type: "button", onClick: () => ctx.panels.requestOpen({ target: "enrichlayer.deck:task-dashboard", channelId, rootId: threadId }) }, "Open task dashboard"),
        hasDetails ? h("button", { type: "button", "data-show-work-details": "", onClick: showDetails }, "Open checklist and evidence") : null,
        sessionLink ? h(CopyWorkbenchLink, { key: sessionKey, route: sessionLink }) : null),
      detailStatus.key === key && detailStatus.text ? h("p", { role: "alert" }, detailStatus.text) : null);
  }
  function WorkbenchLauncher({ pressed, toggle, available }) {
    return h("button", { type: "button", "aria-pressed": pressed === true, title: "Show the workbench for the open thread",
      onClick: () => { if (available?.() !== false) toggle(WORKBENCH_PANEL_TARGET); } }, "Workbench");
  }

  ctx.pages.register({ id: "operator", title: "Operator", icon: PAGE_ICON, primary: true, route: { version: 1, validate: readinessRoute }, component: DeckPage });
  // Not primary, so it has no navigation slot; Buzz page search can still list it, where it shows the
  // work-thread index. It exists so posted session links still open their thread.
  ctx.pages.register({ id: "workbench", title: "Work thread", icon: PAGE_ICON,
    route: { version: 1, validate: (params) => Boolean(workbenchRoute(params) || unboundWorkbenchId(params)) }, component: WorkThreadLinkPage });
  // Older hosts have no panel service; the Operator page still works there.
  ctx.panels?.register({ id: "task-dashboard", title: "Task dashboard", matches: target => target === "enrichlayer.deck:task-dashboard", component: TaskDashboardPanel });
  ctx.panels?.register({ id: "workbench", title: "Workbench", matches: (target) => target === WORKBENCH_PANEL_TARGET,
    component: WorkbenchPanel, channelLauncher: WorkbenchLauncher, channelPlacement: "side" });
}
