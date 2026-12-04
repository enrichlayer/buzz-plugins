/*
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
// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
// BEGIN version: generated by `npm run sync` from shared/versions.json
export const VERSION = 3;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.linear", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// Linear for stock Buzz 1.0 (plugin API v1, no build step).
//
// Reads and updates Linear with the person's own API key; nothing is mirrored
// through the relay. With the optional native helper, the key stays in macOS
// Keychain and GraphQL requests leave through that helper. Without it, the
// explicit direct-key fallback uses this device's localStorage.

const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m6 15 9-9M8 18 10-10M5 11l6-6"/></svg>');

export const inject = ["react", "pages", "panels", "host", "relay", "agents", "navigation", "conversation"];

const API = "https://api.linear.app/graphql";
const KEY_STORAGE = "enrichlayer.linear.api-key.v1";
const KEYCHAIN_CREDENTIAL = "macos-keychain:v1";
const ISSUE_URL = /^https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:[/?#]|$)/;

const ISSUE_FIELDS =
  "id identifier title url priorityLabel updatedAt sortOrder state { id name type position } team { id key name } project { name } assignee { displayName }";

const QUERIES = {
  preview: `query IssuePreview($id: String!) {
    issue(id: $id) { identifier title url state { name type } assignee { displayName } }
  }`,
  viewer: `query MirrorViewer { viewer { id } }`,
  assigned: `query Assigned($filter: IssueFilter, $after: String) {
    organization { name }
    viewer {
      displayName
      assignedIssues(first: 100, after: $after, orderBy: updatedAt, filter: $filter) {
        nodes { ${ISSUE_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`,
  workflowStates: `query WorkflowStates {
    teams(first: 50) {
      nodes {
        id
        name
        states(first: 50) { nodes { id name type position } }
      }
    }
  }`,
  search: `query Search($term: String!, $after: String) {
    organization { name }
    viewer { displayName }
    searchIssues(term: $term, first: 25, after: $after) {
      nodes { ${ISSUE_FIELDS} }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  boardPlacement: `query BoardPlacement($ids: [ID!]!) {
    issues(first: 3, filter: { id: { in: $ids } }) { nodes { id sortOrder state { id name type position } } }
  }`,
  issueComments: `query IssueComments($id: String!, $after: String) {
    issue(id: $id) {
      id
      comments(first: 20, after: $after) {
        nodes { id body createdAt user { displayName } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`,
  issue: `query Issue($id: String!) {
    issue(id: $id) {
      ${ISSUE_FIELDS}
      description
      assignee { displayName }
      comments(first: 20) {
        nodes { id body createdAt user { displayName } }
        pageInfo { hasNextPage endCursor }
      }
      parent { id identifier url title }
      projectMilestone { id name targetDate }
      cycle { id number name startsAt endsAt }
      relations { nodes { type relatedIssue { id identifier url title } } }
      inverseRelations { nodes { type issue { id identifier url title } } }
      createdAt
      teamStates: team { states(first: 50) { nodes { id name type position } } }
      history(first: 50) { # HISTORY_LIMIT
        nodes {
          id createdAt
          actor { displayName }
          fromState { id name type } toState { id name type }
          fromAssignee { displayName } toAssignee { displayName }
        }
      }
    }
  }`,
};

const MUTATIONS = {
  moveCard: `mutation MoveBoardCard($id: String!, $input: IssueUpdateInput!) {
    issueUpdate(id: $id, input: $input) { success issue { ${ISSUE_FIELDS} } }
  }`,
  updateState: `mutation UpdateIssueState($id: String!, $stateId: String!) {
    issueUpdate(id: $id, input: { stateId: $stateId }) {
      success
      issue { ${ISSUE_FIELDS} }
    }
  }`,
};

// Journey, handoffs and recent changes. The relay mirrors the shared HandoffRelay: done stages filled, the current stage
// ringed, stages not yet reached dashed.
const JOURNEY_TYPES = ["triage", "backlog", "unstarted", "started", "completed", "canceled"];

function historyEntries(issue) {
  return [...(issue?.history?.nodes ?? [])]
    .filter((entry) => entry && Number.isFinite(Date.parse(entry.createdAt)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export function formatSpan(milliseconds) {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

/**
 * The team's workflow as ordered stages, each done, current, stopped or ahead,
 * with the time history records in each. Triage and canceled stages appear only
 * when the issue is in them; one completed stage ends the relay.
 */
export const HISTORY_LIMIT = 50;

export function issueJourney(issue, now = Date.now()) {
  const current = issue?.state;
  const states = [...(issue?.teamStates?.states?.nodes ?? [])]
    .filter((state) => JOURNEY_TYPES.includes(state.type))
    .filter((state) => !["triage", "canceled"].includes(state.type) || state.id === current?.id)
    .sort((a, b) => JOURNEY_TYPES.indexOf(a.type) - JOURNEY_TYPES.indexOf(b.type) || (a.position ?? 0) - (b.position ?? 0));
  const canceled = current?.type === "canceled";
  const completed = states.filter((state) => state.type === "completed");
  // A canceled issue never completed, so its relay ends at the canceled stage.
  const keepCompleted = canceled ? null : completed.find((state) => state.id === current?.id) ?? completed[0];
  const stages = states.filter((state) => state.type !== "completed" || state === keepCompleted);
  if (current?.id && !stages.some((state) => state.id === current.id)) stages.push(current);
  const spent = new Map();
  const add = (id, from, to) => { if (id && Number.isFinite(from) && Number.isFinite(to)) spent.set(id, (spent.get(id) ?? 0) + Math.max(0, to - from)); };
  const all = historyEntries(issue);
  const truncated = all.length >= HISTORY_LIMIT;
  const entries = all.filter((entry) => entry.toState?.id);
  // With the full history, the first state counts from the issue's creation.
  if (!truncated && entries[0]?.fromState?.id) add(entries[0].fromState.id, Date.parse(issue.createdAt), Date.parse(entries[0].createdAt));
  entries.forEach((entry, index) => {
    const next = entries[index + 1];
    // The open interval runs to now only when it is the move into the current state;
    // a truncated page could otherwise stretch an old state up to the present.
    const end = next ? Date.parse(next.createdAt) : entry.toState.id === current?.id ? now : NaN;
    add(entry.toState.id, Date.parse(entry.createdAt), end);
  });
  const visited = new Set(all.flatMap((entry) => [entry.fromState?.id, entry.toState?.id]).filter(Boolean));
  const currentIndex = stages.findIndex((state) => state.id === current?.id);
  return stages.map((state, index) => {
    let status = "ahead";
    // Stages before a cancellation count as done only if the issue actually passed through them.
    if (index < currentIndex) status = canceled && !visited.has(state.id) ? "ahead" : "done";
    else if (index === currentIndex) status = canceled ? "stopped" : state.type === "completed" ? "done" : "current";
    return { id: state.id, label: state.name, type: state.type, status, current: index === currentIndex,
      spent: spent.has(state.id) ? spent.get(state.id) : null };
  });
}

/** Assignee changes, oldest first: who held the issue, who took it over, who made the change, and when. */
export function issueHandoffs(issue) {
  return historyEntries(issue)
    .filter((entry) => entry.fromAssignee || entry.toAssignee)
    .map((entry) => ({
      id: entry.id,
      from: entry.fromAssignee?.displayName ?? "Unassigned",
      to: entry.toAssignee?.displayName ?? "Unassigned",
      by: entry.actor?.displayName ?? null,
      at: entry.createdAt,
    }));
}

/** State and assignee changes as sentences, newest first. */
export function issueEvents(issue) {
  const events = [];
  for (const entry of historyEntries(issue)) {
    const who = entry.actor?.displayName ?? "An integration";
    if (entry.toState?.name && entry.fromState?.id !== entry.toState.id) {
      events.push({ id: `${entry.id}:state`, at: entry.createdAt, text: entry.fromState?.name
        ? `${who} moved it from ${entry.fromState.name} to ${entry.toState.name}`
        : `${who} set it to ${entry.toState.name}` });
    }
    if (entry.fromAssignee || entry.toAssignee) {
      events.push({ id: `${entry.id}:assignee`, at: entry.createdAt, text: entry.toAssignee
        ? `${who} assigned it to ${entry.toAssignee.displayName}`
        : `${who} unassigned ${entry.fromAssignee.displayName}` });
    }
  }
  return events.reverse();
}

const LAST_SEEN_STORAGE = "enrichlayer.linear.last-seen.v1";
const PLUGIN_ID = "enrichlayer.linear";
const PAGE_ID = "issues";
/** How often Buzz's "Linear · For you" sidebar card reloads the assigned issues while it is shown. */
const FOR_YOU_REFRESH_MS = 5 * 60 * 1000;

/** Issues updated after the last visit, newest first. */
export function changedSince(issues, lastSeen) {
  const since = Date.parse(lastSeen ?? "");
  if (!Number.isFinite(since)) return [];
  return issues
    .filter((issue) => Date.parse(issue.updatedAt) > since)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** Combine matching workflow names while retaining each team's own state IDs. */
export function boardColumns(teams) {
  const typeOrder = { triage: 0, backlog: 1, unstarted: 2, started: 3, completed: 4, canceled: 5 };
  const columns = new Map();
  for (const team of teams) {
    for (const state of team.states?.nodes ?? []) {
      const current = columns.get(state.name);
      const candidate = { name: state.name, type: state.type, position: state.position };
      if (!current || candidate.position < current.position) columns.set(state.name, candidate);
    }
  }
  return [...columns.values()].sort(
    (a, b) =>
      (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99) ||
      a.position - b.position ||
      a.name.localeCompare(b.name),
  );
}

// A stored Linear relation has one source and target. Its label changes with the reader’s viewpoint.
function relationLabel(type, outgoing = true) {
  switch (type) {
    case "parent": return outgoing ? "Parent of" : "Child of";
    case "blocks": return outgoing ? "Blocks" : "Blocked by";
    case "duplicate": return outgoing ? "Duplicates" : "Duplicated by";
    case "related": return "Related to";
    case "similar": return "Similar to";
    default: return outgoing ? `Outgoing · ${type}` : `Incoming · ${type}`;
  }
}

function graphLayout(nodes, edges, rootId, viewport) {
  const minWidth = 184, maxWidth = 280, height = 72, gapX = 58, gapY = 14, pad = 18;
  const neighbors = new Map(nodes.map((node) => [node.id, []]));
  for (const { sourceId, targetId } of edges) {
    if (!neighbors.has(sourceId) || !neighbors.has(targetId)) continue;
    neighbors.get(sourceId).push({ id: targetId, direction: 1 });
    neighbors.get(targetId).push({ id: sourceId, direction: -1 });
  }
  const columns = new Map([[rootId, 0]]);
  const queue = [rootId];
  for (const id of queue) {
    const col = columns.get(id);
    for (const neighbor of neighbors.get(id) ?? []) {
      if (columns.has(neighbor.id)) continue;
      columns.set(neighbor.id, col + (Math.sign(col) || neighbor.direction));
      queue.push(neighbor.id);
    }
  }
  const groups = new Map();
  for (const node of nodes) {
    const col = columns.get(node.id) ?? 1;
    if (!groups.has(col)) groups.set(col, []);
    groups.get(col).push(node);
  }
  // Spend spare width on the tallest layer first. Its cards retain their distance
  // from the root, but a busy neighborhood can wrap into adjacent columns.
  const layers = [...groups.keys()].sort((a, b) => a - b).map((key) => ({
    nodes: groups.get(key).sort((a, b) => a.identifier.localeCompare(b.identifier, undefined, { numeric: true })),
    columns: 1,
  }));
  // Reserve space at the right for an edge connecting nodes in the same column.
  const edgeRoom = 48;
  const available = Math.max(0, viewport.width - 2 * pad - edgeRoom);
  const capacity = Math.floor((available + gapX) / (minWidth + gapX));
  let columnCount = layers.length;
  while (columnCount < capacity) {
    const tallest = layers.reduce((a, b) => a.nodes.length / a.columns >= b.nodes.length / b.columns ? a : b);
    if (tallest.nodes.length / tallest.columns <= 4) break;
    tallest.columns++;
    columnCount++;
  }
  const width = Math.max(minWidth, Math.min(maxWidth, Math.floor((available - gapX * (columnCount - 1)) / columnCount)));
  const maxRows = Math.max(...layers.map((layer) => Math.ceil(layer.nodes.length / layer.columns)));
  const positions = new Map();
  let firstColumn = 0;
  for (const layer of layers) {
    const rows = Math.ceil(layer.nodes.length / layer.columns);
    layer.nodes.forEach((node, index) => {
      const column = Math.floor(index / rows);
      const rowsInColumn = Math.min(rows, layer.nodes.length - column * rows);
      positions.set(node.id, {
        x: pad + (firstColumn + column) * (width + gapX),
        y: pad + (index % rows + (maxRows - rowsInColumn) / 2) * (height + gapY),
      });
    });
    firstColumn += layer.columns;
  }
  return { positions, nodeWidth: width, nodeHeight: height,
    width: 2 * pad + columnCount * width + (columnCount - 1) * gapX + edgeRoom,
    height: 2 * pad + maxRows * height + (maxRows - 1) * gapY };
}

// Linear accepts a fractional manual rank and may rebalance neighboring ranks.
function boardPlacement(cards, issue, index, sameColumn) {
  const rest = cards.filter((card) => card.id !== issue.id);
  if (sameColumn && cards.findIndex((card) => card.id === issue.id) === index) return null;
  const previous = rest[index - 1];
  const next = rest[index];
  const sortOrder = previous && next ? previous.sortOrder / 2 + next.sortOrder / 2
    : previous ? previous.sortOrder + 1024 : next ? next.sortOrder - 1024 : issue.sortOrder;
  if (!Number.isFinite(sortOrder) || (previous && sortOrder <= previous.sortOrder) ||
      (next && sortOrder >= next.sortOrder)) {
    throw new Error("Linear has no available position between these cards. Refresh the board or choose another position.");
  }
  return { previous: previous?.id, next: next?.id, sortOrder };
}

/** The identifier in a linear.app issue link, or null. */
export function issueIdFromUrl(url) {
  const match = ISSUE_URL.exec(String(url));
  return match ? match[1].toUpperCase() : null;
}

/** Strict single-URL matcher for Buzz's link preview registry. */
export function linearIssueReferenceFromUrl(value) {
  if (typeof value !== "string" || !/^https:\/\/linear\.app\//i.test(value) || /[\s\\]/.test(value)) return null;
  const url = new URL(value);
  const id = issueIdFromUrl(url.href);
  const workspace = url.pathname.split("/")[1];
  if (!id || !/^[a-z0-9_-]+$/i.test(workspace)) return null;
  return { id, workspace: workspace.toLowerCase() };
}

// BEGIN generated Linear Markdown parser
/* Bundled Markdown parser licenses
(The MIT License)

Copyright (c) 2015 Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

(The MIT License)

Copyright (c) Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

(The MIT License)

Copyright (c) 2016 Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
var LinearMarkdown=(()=>{var Wt=Object.defineProperty;var rn=Object.getOwnPropertyDescriptor;var an=Object.getOwnPropertyNames;var on=Object.prototype.hasOwnProperty;var we=(t,r)=>{for(var e in r)Wt(t,e,{get:r[e],enumerable:!0})},un=(t,r,e,n)=>{if(r&&typeof r=="object"||typeof r=="function")for(let i of an(r))!on.call(t,i)&&i!==e&&Wt(t,i,{get:()=>r[i],enumerable:!(n=rn(r,i))||n.enumerable});return t};var ln=t=>un(Wt({},"__esModule",{value:!0}),t);var Rr={};we(Rr,{fromMarkdown:()=>fe});var sn={};function Yt(t,r){let e=r||sn,n=typeof e.includeImageAlt=="boolean"?e.includeImageAlt:!0,i=typeof e.includeHtml=="boolean"?e.includeHtml:!0;return Se(t,n,i)}function Se(t,r,e){if(cn(t)){if("value"in t)return t.type==="html"&&!e?"":t.value;if(r&&"alt"in t&&t.alt)return t.alt;if("children"in t)return ye(t.children,r,e)}return Array.isArray(t)?ye(t,r,e):""}function ye(t,r,e){let n=[],i=-1;for(;++i<t.length;)n[i]=Se(t[i],r,e);return n.join("")}function cn(t){return!!(t&&typeof t=="object")}var Zt={AElig:"Æ",AMP:"&",Aacute:"Á",Abreve:"Ă",Acirc:"Â",Acy:"А",Afr:"𝔄",Agrave:"À",Alpha:"Α",Amacr:"Ā",And:"⩓",Aogon:"Ą",Aopf:"𝔸",ApplyFunction:"⁡",Aring:"Å",Ascr:"𝒜",Assign:"≔",Atilde:"Ã",Auml:"Ä",Backslash:"∖",Barv:"⫧",Barwed:"⌆",Bcy:"Б",Because:"∵",Bernoullis:"ℬ",Beta:"Β",Bfr:"𝔅",Bopf:"𝔹",Breve:"˘",Bscr:"ℬ",Bumpeq:"≎",CHcy:"Ч",COPY:"©",Cacute:"Ć",Cap:"⋒",CapitalDifferentialD:"ⅅ",Cayleys:"ℭ",Ccaron:"Č",Ccedil:"Ç",Ccirc:"Ĉ",Cconint:"∰",Cdot:"Ċ",Cedilla:"¸",CenterDot:"·",Cfr:"ℭ",Chi:"Χ",CircleDot:"⊙",CircleMinus:"⊖",CirclePlus:"⊕",CircleTimes:"⊗",ClockwiseContourIntegral:"∲",CloseCurlyDoubleQuote:"”",CloseCurlyQuote:"’",Colon:"∷",Colone:"⩴",Congruent:"≡",Conint:"∯",ContourIntegral:"∮",Copf:"ℂ",Coproduct:"∐",CounterClockwiseContourIntegral:"∳",Cross:"⨯",Cscr:"𝒞",Cup:"⋓",CupCap:"≍",DD:"ⅅ",DDotrahd:"⤑",DJcy:"Ђ",DScy:"Ѕ",DZcy:"Џ",Dagger:"‡",Darr:"↡",Dashv:"⫤",Dcaron:"Ď",Dcy:"Д",Del:"∇",Delta:"Δ",Dfr:"𝔇",DiacriticalAcute:"´",DiacriticalDot:"˙",DiacriticalDoubleAcute:"˝",DiacriticalGrave:"`",DiacriticalTilde:"˜",Diamond:"⋄",DifferentialD:"ⅆ",Dopf:"𝔻",Dot:"¨",DotDot:"⃜",DotEqual:"≐",DoubleContourIntegral:"∯",DoubleDot:"¨",DoubleDownArrow:"⇓",DoubleLeftArrow:"⇐",DoubleLeftRightArrow:"⇔",DoubleLeftTee:"⫤",DoubleLongLeftArrow:"⟸",DoubleLongLeftRightArrow:"⟺",DoubleLongRightArrow:"⟹",DoubleRightArrow:"⇒",DoubleRightTee:"⊨",DoubleUpArrow:"⇑",DoubleUpDownArrow:"⇕",DoubleVerticalBar:"∥",DownArrow:"↓",DownArrowBar:"⤓",DownArrowUpArrow:"⇵",DownBreve:"̑",DownLeftRightVector:"⥐",DownLeftTeeVector:"⥞",DownLeftVector:"↽",DownLeftVectorBar:"⥖",DownRightTeeVector:"⥟",DownRightVector:"⇁",DownRightVectorBar:"⥗",DownTee:"⊤",DownTeeArrow:"↧",Downarrow:"⇓",Dscr:"𝒟",Dstrok:"Đ",ENG:"Ŋ",ETH:"Ð",Eacute:"É",Ecaron:"Ě",Ecirc:"Ê",Ecy:"Э",Edot:"Ė",Efr:"𝔈",Egrave:"È",Element:"∈",Emacr:"Ē",EmptySmallSquare:"◻",EmptyVerySmallSquare:"▫",Eogon:"Ę",Eopf:"𝔼",Epsilon:"Ε",Equal:"⩵",EqualTilde:"≂",Equilibrium:"⇌",Escr:"ℰ",Esim:"⩳",Eta:"Η",Euml:"Ë",Exists:"∃",ExponentialE:"ⅇ",Fcy:"Ф",Ffr:"𝔉",FilledSmallSquare:"◼",FilledVerySmallSquare:"▪",Fopf:"𝔽",ForAll:"∀",Fouriertrf:"ℱ",Fscr:"ℱ",GJcy:"Ѓ",GT:">",Gamma:"Γ",Gammad:"Ϝ",Gbreve:"Ğ",Gcedil:"Ģ",Gcirc:"Ĝ",Gcy:"Г",Gdot:"Ġ",Gfr:"𝔊",Gg:"⋙",Gopf:"𝔾",GreaterEqual:"≥",GreaterEqualLess:"⋛",GreaterFullEqual:"≧",GreaterGreater:"⪢",GreaterLess:"≷",GreaterSlantEqual:"⩾",GreaterTilde:"≳",Gscr:"𝒢",Gt:"≫",HARDcy:"Ъ",Hacek:"ˇ",Hat:"^",Hcirc:"Ĥ",Hfr:"ℌ",HilbertSpace:"ℋ",Hopf:"ℍ",HorizontalLine:"─",Hscr:"ℋ",Hstrok:"Ħ",HumpDownHump:"≎",HumpEqual:"≏",IEcy:"Е",IJlig:"Ĳ",IOcy:"Ё",Iacute:"Í",Icirc:"Î",Icy:"И",Idot:"İ",Ifr:"ℑ",Igrave:"Ì",Im:"ℑ",Imacr:"Ī",ImaginaryI:"ⅈ",Implies:"⇒",Int:"∬",Integral:"∫",Intersection:"⋂",InvisibleComma:"⁣",InvisibleTimes:"⁢",Iogon:"Į",Iopf:"𝕀",Iota:"Ι",Iscr:"ℐ",Itilde:"Ĩ",Iukcy:"І",Iuml:"Ï",Jcirc:"Ĵ",Jcy:"Й",Jfr:"𝔍",Jopf:"𝕁",Jscr:"𝒥",Jsercy:"Ј",Jukcy:"Є",KHcy:"Х",KJcy:"Ќ",Kappa:"Κ",Kcedil:"Ķ",Kcy:"К",Kfr:"𝔎",Kopf:"𝕂",Kscr:"𝒦",LJcy:"Љ",LT:"<",Lacute:"Ĺ",Lambda:"Λ",Lang:"⟪",Laplacetrf:"ℒ",Larr:"↞",Lcaron:"Ľ",Lcedil:"Ļ",Lcy:"Л",LeftAngleBracket:"⟨",LeftArrow:"←",LeftArrowBar:"⇤",LeftArrowRightArrow:"⇆",LeftCeiling:"⌈",LeftDoubleBracket:"⟦",LeftDownTeeVector:"⥡",LeftDownVector:"⇃",LeftDownVectorBar:"⥙",LeftFloor:"⌊",LeftRightArrow:"↔",LeftRightVector:"⥎",LeftTee:"⊣",LeftTeeArrow:"↤",LeftTeeVector:"⥚",LeftTriangle:"⊲",LeftTriangleBar:"⧏",LeftTriangleEqual:"⊴",LeftUpDownVector:"⥑",LeftUpTeeVector:"⥠",LeftUpVector:"↿",LeftUpVectorBar:"⥘",LeftVector:"↼",LeftVectorBar:"⥒",Leftarrow:"⇐",Leftrightarrow:"⇔",LessEqualGreater:"⋚",LessFullEqual:"≦",LessGreater:"≶",LessLess:"⪡",LessSlantEqual:"⩽",LessTilde:"≲",Lfr:"𝔏",Ll:"⋘",Lleftarrow:"⇚",Lmidot:"Ŀ",LongLeftArrow:"⟵",LongLeftRightArrow:"⟷",LongRightArrow:"⟶",Longleftarrow:"⟸",Longleftrightarrow:"⟺",Longrightarrow:"⟹",Lopf:"𝕃",LowerLeftArrow:"↙",LowerRightArrow:"↘",Lscr:"ℒ",Lsh:"↰",Lstrok:"Ł",Lt:"≪",Map:"⤅",Mcy:"М",MediumSpace:" ",Mellintrf:"ℳ",Mfr:"𝔐",MinusPlus:"∓",Mopf:"𝕄",Mscr:"ℳ",Mu:"Μ",NJcy:"Њ",Nacute:"Ń",Ncaron:"Ň",Ncedil:"Ņ",Ncy:"Н",NegativeMediumSpace:"​",NegativeThickSpace:"​",NegativeThinSpace:"​",NegativeVeryThinSpace:"​",NestedGreaterGreater:"≫",NestedLessLess:"≪",NewLine:`
`,Nfr:"𝔑",NoBreak:"⁠",NonBreakingSpace:" ",Nopf:"ℕ",Not:"⫬",NotCongruent:"≢",NotCupCap:"≭",NotDoubleVerticalBar:"∦",NotElement:"∉",NotEqual:"≠",NotEqualTilde:"≂̸",NotExists:"∄",NotGreater:"≯",NotGreaterEqual:"≱",NotGreaterFullEqual:"≧̸",NotGreaterGreater:"≫̸",NotGreaterLess:"≹",NotGreaterSlantEqual:"⩾̸",NotGreaterTilde:"≵",NotHumpDownHump:"≎̸",NotHumpEqual:"≏̸",NotLeftTriangle:"⋪",NotLeftTriangleBar:"⧏̸",NotLeftTriangleEqual:"⋬",NotLess:"≮",NotLessEqual:"≰",NotLessGreater:"≸",NotLessLess:"≪̸",NotLessSlantEqual:"⩽̸",NotLessTilde:"≴",NotNestedGreaterGreater:"⪢̸",NotNestedLessLess:"⪡̸",NotPrecedes:"⊀",NotPrecedesEqual:"⪯̸",NotPrecedesSlantEqual:"⋠",NotReverseElement:"∌",NotRightTriangle:"⋫",NotRightTriangleBar:"⧐̸",NotRightTriangleEqual:"⋭",NotSquareSubset:"⊏̸",NotSquareSubsetEqual:"⋢",NotSquareSuperset:"⊐̸",NotSquareSupersetEqual:"⋣",NotSubset:"⊂⃒",NotSubsetEqual:"⊈",NotSucceeds:"⊁",NotSucceedsEqual:"⪰̸",NotSucceedsSlantEqual:"⋡",NotSucceedsTilde:"≿̸",NotSuperset:"⊃⃒",NotSupersetEqual:"⊉",NotTilde:"≁",NotTildeEqual:"≄",NotTildeFullEqual:"≇",NotTildeTilde:"≉",NotVerticalBar:"∤",Nscr:"𝒩",Ntilde:"Ñ",Nu:"Ν",OElig:"Œ",Oacute:"Ó",Ocirc:"Ô",Ocy:"О",Odblac:"Ő",Ofr:"𝔒",Ograve:"Ò",Omacr:"Ō",Omega:"Ω",Omicron:"Ο",Oopf:"𝕆",OpenCurlyDoubleQuote:"“",OpenCurlyQuote:"‘",Or:"⩔",Oscr:"𝒪",Oslash:"Ø",Otilde:"Õ",Otimes:"⨷",Ouml:"Ö",OverBar:"‾",OverBrace:"⏞",OverBracket:"⎴",OverParenthesis:"⏜",PartialD:"∂",Pcy:"П",Pfr:"𝔓",Phi:"Φ",Pi:"Π",PlusMinus:"±",Poincareplane:"ℌ",Popf:"ℙ",Pr:"⪻",Precedes:"≺",PrecedesEqual:"⪯",PrecedesSlantEqual:"≼",PrecedesTilde:"≾",Prime:"″",Product:"∏",Proportion:"∷",Proportional:"∝",Pscr:"𝒫",Psi:"Ψ",QUOT:'"',Qfr:"𝔔",Qopf:"ℚ",Qscr:"𝒬",RBarr:"⤐",REG:"®",Racute:"Ŕ",Rang:"⟫",Rarr:"↠",Rarrtl:"⤖",Rcaron:"Ř",Rcedil:"Ŗ",Rcy:"Р",Re:"ℜ",ReverseElement:"∋",ReverseEquilibrium:"⇋",ReverseUpEquilibrium:"⥯",Rfr:"ℜ",Rho:"Ρ",RightAngleBracket:"⟩",RightArrow:"→",RightArrowBar:"⇥",RightArrowLeftArrow:"⇄",RightCeiling:"⌉",RightDoubleBracket:"⟧",RightDownTeeVector:"⥝",RightDownVector:"⇂",RightDownVectorBar:"⥕",RightFloor:"⌋",RightTee:"⊢",RightTeeArrow:"↦",RightTeeVector:"⥛",RightTriangle:"⊳",RightTriangleBar:"⧐",RightTriangleEqual:"⊵",RightUpDownVector:"⥏",RightUpTeeVector:"⥜",RightUpVector:"↾",RightUpVectorBar:"⥔",RightVector:"⇀",RightVectorBar:"⥓",Rightarrow:"⇒",Ropf:"ℝ",RoundImplies:"⥰",Rrightarrow:"⇛",Rscr:"ℛ",Rsh:"↱",RuleDelayed:"⧴",SHCHcy:"Щ",SHcy:"Ш",SOFTcy:"Ь",Sacute:"Ś",Sc:"⪼",Scaron:"Š",Scedil:"Ş",Scirc:"Ŝ",Scy:"С",Sfr:"𝔖",ShortDownArrow:"↓",ShortLeftArrow:"←",ShortRightArrow:"→",ShortUpArrow:"↑",Sigma:"Σ",SmallCircle:"∘",Sopf:"𝕊",Sqrt:"√",Square:"□",SquareIntersection:"⊓",SquareSubset:"⊏",SquareSubsetEqual:"⊑",SquareSuperset:"⊐",SquareSupersetEqual:"⊒",SquareUnion:"⊔",Sscr:"𝒮",Star:"⋆",Sub:"⋐",Subset:"⋐",SubsetEqual:"⊆",Succeeds:"≻",SucceedsEqual:"⪰",SucceedsSlantEqual:"≽",SucceedsTilde:"≿",SuchThat:"∋",Sum:"∑",Sup:"⋑",Superset:"⊃",SupersetEqual:"⊇",Supset:"⋑",THORN:"Þ",TRADE:"™",TSHcy:"Ћ",TScy:"Ц",Tab:"	",Tau:"Τ",Tcaron:"Ť",Tcedil:"Ţ",Tcy:"Т",Tfr:"𝔗",Therefore:"∴",Theta:"Θ",ThickSpace:"  ",ThinSpace:" ",Tilde:"∼",TildeEqual:"≃",TildeFullEqual:"≅",TildeTilde:"≈",Topf:"𝕋",TripleDot:"⃛",Tscr:"𝒯",Tstrok:"Ŧ",Uacute:"Ú",Uarr:"↟",Uarrocir:"⥉",Ubrcy:"Ў",Ubreve:"Ŭ",Ucirc:"Û",Ucy:"У",Udblac:"Ű",Ufr:"𝔘",Ugrave:"Ù",Umacr:"Ū",UnderBar:"_",UnderBrace:"⏟",UnderBracket:"⎵",UnderParenthesis:"⏝",Union:"⋃",UnionPlus:"⊎",Uogon:"Ų",Uopf:"𝕌",UpArrow:"↑",UpArrowBar:"⤒",UpArrowDownArrow:"⇅",UpDownArrow:"↕",UpEquilibrium:"⥮",UpTee:"⊥",UpTeeArrow:"↥",Uparrow:"⇑",Updownarrow:"⇕",UpperLeftArrow:"↖",UpperRightArrow:"↗",Upsi:"ϒ",Upsilon:"Υ",Uring:"Ů",Uscr:"𝒰",Utilde:"Ũ",Uuml:"Ü",VDash:"⊫",Vbar:"⫫",Vcy:"В",Vdash:"⊩",Vdashl:"⫦",Vee:"⋁",Verbar:"‖",Vert:"‖",VerticalBar:"∣",VerticalLine:"|",VerticalSeparator:"❘",VerticalTilde:"≀",VeryThinSpace:" ",Vfr:"𝔙",Vopf:"𝕍",Vscr:"𝒱",Vvdash:"⊪",Wcirc:"Ŵ",Wedge:"⋀",Wfr:"𝔚",Wopf:"𝕎",Wscr:"𝒲",Xfr:"𝔛",Xi:"Ξ",Xopf:"𝕏",Xscr:"𝒳",YAcy:"Я",YIcy:"Ї",YUcy:"Ю",Yacute:"Ý",Ycirc:"Ŷ",Ycy:"Ы",Yfr:"𝔜",Yopf:"𝕐",Yscr:"𝒴",Yuml:"Ÿ",ZHcy:"Ж",Zacute:"Ź",Zcaron:"Ž",Zcy:"З",Zdot:"Ż",ZeroWidthSpace:"​",Zeta:"Ζ",Zfr:"ℨ",Zopf:"ℤ",Zscr:"𝒵",aacute:"á",abreve:"ă",ac:"∾",acE:"∾̳",acd:"∿",acirc:"â",acute:"´",acy:"а",aelig:"æ",af:"⁡",afr:"𝔞",agrave:"à",alefsym:"ℵ",aleph:"ℵ",alpha:"α",amacr:"ā",amalg:"⨿",amp:"&",and:"∧",andand:"⩕",andd:"⩜",andslope:"⩘",andv:"⩚",ang:"∠",ange:"⦤",angle:"∠",angmsd:"∡",angmsdaa:"⦨",angmsdab:"⦩",angmsdac:"⦪",angmsdad:"⦫",angmsdae:"⦬",angmsdaf:"⦭",angmsdag:"⦮",angmsdah:"⦯",angrt:"∟",angrtvb:"⊾",angrtvbd:"⦝",angsph:"∢",angst:"Å",angzarr:"⍼",aogon:"ą",aopf:"𝕒",ap:"≈",apE:"⩰",apacir:"⩯",ape:"≊",apid:"≋",apos:"'",approx:"≈",approxeq:"≊",aring:"å",ascr:"𝒶",ast:"*",asymp:"≈",asympeq:"≍",atilde:"ã",auml:"ä",awconint:"∳",awint:"⨑",bNot:"⫭",backcong:"≌",backepsilon:"϶",backprime:"‵",backsim:"∽",backsimeq:"⋍",barvee:"⊽",barwed:"⌅",barwedge:"⌅",bbrk:"⎵",bbrktbrk:"⎶",bcong:"≌",bcy:"б",bdquo:"„",becaus:"∵",because:"∵",bemptyv:"⦰",bepsi:"϶",bernou:"ℬ",beta:"β",beth:"ℶ",between:"≬",bfr:"𝔟",bigcap:"⋂",bigcirc:"◯",bigcup:"⋃",bigodot:"⨀",bigoplus:"⨁",bigotimes:"⨂",bigsqcup:"⨆",bigstar:"★",bigtriangledown:"▽",bigtriangleup:"△",biguplus:"⨄",bigvee:"⋁",bigwedge:"⋀",bkarow:"⤍",blacklozenge:"⧫",blacksquare:"▪",blacktriangle:"▴",blacktriangledown:"▾",blacktriangleleft:"◂",blacktriangleright:"▸",blank:"␣",blk12:"▒",blk14:"░",blk34:"▓",block:"█",bne:"=⃥",bnequiv:"≡⃥",bnot:"⌐",bopf:"𝕓",bot:"⊥",bottom:"⊥",bowtie:"⋈",boxDL:"╗",boxDR:"╔",boxDl:"╖",boxDr:"╓",boxH:"═",boxHD:"╦",boxHU:"╩",boxHd:"╤",boxHu:"╧",boxUL:"╝",boxUR:"╚",boxUl:"╜",boxUr:"╙",boxV:"║",boxVH:"╬",boxVL:"╣",boxVR:"╠",boxVh:"╫",boxVl:"╢",boxVr:"╟",boxbox:"⧉",boxdL:"╕",boxdR:"╒",boxdl:"┐",boxdr:"┌",boxh:"─",boxhD:"╥",boxhU:"╨",boxhd:"┬",boxhu:"┴",boxminus:"⊟",boxplus:"⊞",boxtimes:"⊠",boxuL:"╛",boxuR:"╘",boxul:"┘",boxur:"└",boxv:"│",boxvH:"╪",boxvL:"╡",boxvR:"╞",boxvh:"┼",boxvl:"┤",boxvr:"├",bprime:"‵",breve:"˘",brvbar:"¦",bscr:"𝒷",bsemi:"⁏",bsim:"∽",bsime:"⋍",bsol:"\\",bsolb:"⧅",bsolhsub:"⟈",bull:"•",bullet:"•",bump:"≎",bumpE:"⪮",bumpe:"≏",bumpeq:"≏",cacute:"ć",cap:"∩",capand:"⩄",capbrcup:"⩉",capcap:"⩋",capcup:"⩇",capdot:"⩀",caps:"∩︀",caret:"⁁",caron:"ˇ",ccaps:"⩍",ccaron:"č",ccedil:"ç",ccirc:"ĉ",ccups:"⩌",ccupssm:"⩐",cdot:"ċ",cedil:"¸",cemptyv:"⦲",cent:"¢",centerdot:"·",cfr:"𝔠",chcy:"ч",check:"✓",checkmark:"✓",chi:"χ",cir:"○",cirE:"⧃",circ:"ˆ",circeq:"≗",circlearrowleft:"↺",circlearrowright:"↻",circledR:"®",circledS:"Ⓢ",circledast:"⊛",circledcirc:"⊚",circleddash:"⊝",cire:"≗",cirfnint:"⨐",cirmid:"⫯",cirscir:"⧂",clubs:"♣",clubsuit:"♣",colon:":",colone:"≔",coloneq:"≔",comma:",",commat:"@",comp:"∁",compfn:"∘",complement:"∁",complexes:"ℂ",cong:"≅",congdot:"⩭",conint:"∮",copf:"𝕔",coprod:"∐",copy:"©",copysr:"℗",crarr:"↵",cross:"✗",cscr:"𝒸",csub:"⫏",csube:"⫑",csup:"⫐",csupe:"⫒",ctdot:"⋯",cudarrl:"⤸",cudarrr:"⤵",cuepr:"⋞",cuesc:"⋟",cularr:"↶",cularrp:"⤽",cup:"∪",cupbrcap:"⩈",cupcap:"⩆",cupcup:"⩊",cupdot:"⊍",cupor:"⩅",cups:"∪︀",curarr:"↷",curarrm:"⤼",curlyeqprec:"⋞",curlyeqsucc:"⋟",curlyvee:"⋎",curlywedge:"⋏",curren:"¤",curvearrowleft:"↶",curvearrowright:"↷",cuvee:"⋎",cuwed:"⋏",cwconint:"∲",cwint:"∱",cylcty:"⌭",dArr:"⇓",dHar:"⥥",dagger:"†",daleth:"ℸ",darr:"↓",dash:"‐",dashv:"⊣",dbkarow:"⤏",dblac:"˝",dcaron:"ď",dcy:"д",dd:"ⅆ",ddagger:"‡",ddarr:"⇊",ddotseq:"⩷",deg:"°",delta:"δ",demptyv:"⦱",dfisht:"⥿",dfr:"𝔡",dharl:"⇃",dharr:"⇂",diam:"⋄",diamond:"⋄",diamondsuit:"♦",diams:"♦",die:"¨",digamma:"ϝ",disin:"⋲",div:"÷",divide:"÷",divideontimes:"⋇",divonx:"⋇",djcy:"ђ",dlcorn:"⌞",dlcrop:"⌍",dollar:"$",dopf:"𝕕",dot:"˙",doteq:"≐",doteqdot:"≑",dotminus:"∸",dotplus:"∔",dotsquare:"⊡",doublebarwedge:"⌆",downarrow:"↓",downdownarrows:"⇊",downharpoonleft:"⇃",downharpoonright:"⇂",drbkarow:"⤐",drcorn:"⌟",drcrop:"⌌",dscr:"𝒹",dscy:"ѕ",dsol:"⧶",dstrok:"đ",dtdot:"⋱",dtri:"▿",dtrif:"▾",duarr:"⇵",duhar:"⥯",dwangle:"⦦",dzcy:"џ",dzigrarr:"⟿",eDDot:"⩷",eDot:"≑",eacute:"é",easter:"⩮",ecaron:"ě",ecir:"≖",ecirc:"ê",ecolon:"≕",ecy:"э",edot:"ė",ee:"ⅇ",efDot:"≒",efr:"𝔢",eg:"⪚",egrave:"è",egs:"⪖",egsdot:"⪘",el:"⪙",elinters:"⏧",ell:"ℓ",els:"⪕",elsdot:"⪗",emacr:"ē",empty:"∅",emptyset:"∅",emptyv:"∅",emsp13:" ",emsp14:" ",emsp:" ",eng:"ŋ",ensp:" ",eogon:"ę",eopf:"𝕖",epar:"⋕",eparsl:"⧣",eplus:"⩱",epsi:"ε",epsilon:"ε",epsiv:"ϵ",eqcirc:"≖",eqcolon:"≕",eqsim:"≂",eqslantgtr:"⪖",eqslantless:"⪕",equals:"=",equest:"≟",equiv:"≡",equivDD:"⩸",eqvparsl:"⧥",erDot:"≓",erarr:"⥱",escr:"ℯ",esdot:"≐",esim:"≂",eta:"η",eth:"ð",euml:"ë",euro:"€",excl:"!",exist:"∃",expectation:"ℰ",exponentiale:"ⅇ",fallingdotseq:"≒",fcy:"ф",female:"♀",ffilig:"ﬃ",fflig:"ﬀ",ffllig:"ﬄ",ffr:"𝔣",filig:"ﬁ",fjlig:"fj",flat:"♭",fllig:"ﬂ",fltns:"▱",fnof:"ƒ",fopf:"𝕗",forall:"∀",fork:"⋔",forkv:"⫙",fpartint:"⨍",frac12:"½",frac13:"⅓",frac14:"¼",frac15:"⅕",frac16:"⅙",frac18:"⅛",frac23:"⅔",frac25:"⅖",frac34:"¾",frac35:"⅗",frac38:"⅜",frac45:"⅘",frac56:"⅚",frac58:"⅝",frac78:"⅞",frasl:"⁄",frown:"⌢",fscr:"𝒻",gE:"≧",gEl:"⪌",gacute:"ǵ",gamma:"γ",gammad:"ϝ",gap:"⪆",gbreve:"ğ",gcirc:"ĝ",gcy:"г",gdot:"ġ",ge:"≥",gel:"⋛",geq:"≥",geqq:"≧",geqslant:"⩾",ges:"⩾",gescc:"⪩",gesdot:"⪀",gesdoto:"⪂",gesdotol:"⪄",gesl:"⋛︀",gesles:"⪔",gfr:"𝔤",gg:"≫",ggg:"⋙",gimel:"ℷ",gjcy:"ѓ",gl:"≷",glE:"⪒",gla:"⪥",glj:"⪤",gnE:"≩",gnap:"⪊",gnapprox:"⪊",gne:"⪈",gneq:"⪈",gneqq:"≩",gnsim:"⋧",gopf:"𝕘",grave:"`",gscr:"ℊ",gsim:"≳",gsime:"⪎",gsiml:"⪐",gt:">",gtcc:"⪧",gtcir:"⩺",gtdot:"⋗",gtlPar:"⦕",gtquest:"⩼",gtrapprox:"⪆",gtrarr:"⥸",gtrdot:"⋗",gtreqless:"⋛",gtreqqless:"⪌",gtrless:"≷",gtrsim:"≳",gvertneqq:"≩︀",gvnE:"≩︀",hArr:"⇔",hairsp:" ",half:"½",hamilt:"ℋ",hardcy:"ъ",harr:"↔",harrcir:"⥈",harrw:"↭",hbar:"ℏ",hcirc:"ĥ",hearts:"♥",heartsuit:"♥",hellip:"…",hercon:"⊹",hfr:"𝔥",hksearow:"⤥",hkswarow:"⤦",hoarr:"⇿",homtht:"∻",hookleftarrow:"↩",hookrightarrow:"↪",hopf:"𝕙",horbar:"―",hscr:"𝒽",hslash:"ℏ",hstrok:"ħ",hybull:"⁃",hyphen:"‐",iacute:"í",ic:"⁣",icirc:"î",icy:"и",iecy:"е",iexcl:"¡",iff:"⇔",ifr:"𝔦",igrave:"ì",ii:"ⅈ",iiiint:"⨌",iiint:"∭",iinfin:"⧜",iiota:"℩",ijlig:"ĳ",imacr:"ī",image:"ℑ",imagline:"ℐ",imagpart:"ℑ",imath:"ı",imof:"⊷",imped:"Ƶ",in:"∈",incare:"℅",infin:"∞",infintie:"⧝",inodot:"ı",int:"∫",intcal:"⊺",integers:"ℤ",intercal:"⊺",intlarhk:"⨗",intprod:"⨼",iocy:"ё",iogon:"į",iopf:"𝕚",iota:"ι",iprod:"⨼",iquest:"¿",iscr:"𝒾",isin:"∈",isinE:"⋹",isindot:"⋵",isins:"⋴",isinsv:"⋳",isinv:"∈",it:"⁢",itilde:"ĩ",iukcy:"і",iuml:"ï",jcirc:"ĵ",jcy:"й",jfr:"𝔧",jmath:"ȷ",jopf:"𝕛",jscr:"𝒿",jsercy:"ј",jukcy:"є",kappa:"κ",kappav:"ϰ",kcedil:"ķ",kcy:"к",kfr:"𝔨",kgreen:"ĸ",khcy:"х",kjcy:"ќ",kopf:"𝕜",kscr:"𝓀",lAarr:"⇚",lArr:"⇐",lAtail:"⤛",lBarr:"⤎",lE:"≦",lEg:"⪋",lHar:"⥢",lacute:"ĺ",laemptyv:"⦴",lagran:"ℒ",lambda:"λ",lang:"⟨",langd:"⦑",langle:"⟨",lap:"⪅",laquo:"«",larr:"←",larrb:"⇤",larrbfs:"⤟",larrfs:"⤝",larrhk:"↩",larrlp:"↫",larrpl:"⤹",larrsim:"⥳",larrtl:"↢",lat:"⪫",latail:"⤙",late:"⪭",lates:"⪭︀",lbarr:"⤌",lbbrk:"❲",lbrace:"{",lbrack:"[",lbrke:"⦋",lbrksld:"⦏",lbrkslu:"⦍",lcaron:"ľ",lcedil:"ļ",lceil:"⌈",lcub:"{",lcy:"л",ldca:"⤶",ldquo:"“",ldquor:"„",ldrdhar:"⥧",ldrushar:"⥋",ldsh:"↲",le:"≤",leftarrow:"←",leftarrowtail:"↢",leftharpoondown:"↽",leftharpoonup:"↼",leftleftarrows:"⇇",leftrightarrow:"↔",leftrightarrows:"⇆",leftrightharpoons:"⇋",leftrightsquigarrow:"↭",leftthreetimes:"⋋",leg:"⋚",leq:"≤",leqq:"≦",leqslant:"⩽",les:"⩽",lescc:"⪨",lesdot:"⩿",lesdoto:"⪁",lesdotor:"⪃",lesg:"⋚︀",lesges:"⪓",lessapprox:"⪅",lessdot:"⋖",lesseqgtr:"⋚",lesseqqgtr:"⪋",lessgtr:"≶",lesssim:"≲",lfisht:"⥼",lfloor:"⌊",lfr:"𝔩",lg:"≶",lgE:"⪑",lhard:"↽",lharu:"↼",lharul:"⥪",lhblk:"▄",ljcy:"љ",ll:"≪",llarr:"⇇",llcorner:"⌞",llhard:"⥫",lltri:"◺",lmidot:"ŀ",lmoust:"⎰",lmoustache:"⎰",lnE:"≨",lnap:"⪉",lnapprox:"⪉",lne:"⪇",lneq:"⪇",lneqq:"≨",lnsim:"⋦",loang:"⟬",loarr:"⇽",lobrk:"⟦",longleftarrow:"⟵",longleftrightarrow:"⟷",longmapsto:"⟼",longrightarrow:"⟶",looparrowleft:"↫",looparrowright:"↬",lopar:"⦅",lopf:"𝕝",loplus:"⨭",lotimes:"⨴",lowast:"∗",lowbar:"_",loz:"◊",lozenge:"◊",lozf:"⧫",lpar:"(",lparlt:"⦓",lrarr:"⇆",lrcorner:"⌟",lrhar:"⇋",lrhard:"⥭",lrm:"‎",lrtri:"⊿",lsaquo:"‹",lscr:"𝓁",lsh:"↰",lsim:"≲",lsime:"⪍",lsimg:"⪏",lsqb:"[",lsquo:"‘",lsquor:"‚",lstrok:"ł",lt:"<",ltcc:"⪦",ltcir:"⩹",ltdot:"⋖",lthree:"⋋",ltimes:"⋉",ltlarr:"⥶",ltquest:"⩻",ltrPar:"⦖",ltri:"◃",ltrie:"⊴",ltrif:"◂",lurdshar:"⥊",luruhar:"⥦",lvertneqq:"≨︀",lvnE:"≨︀",mDDot:"∺",macr:"¯",male:"♂",malt:"✠",maltese:"✠",map:"↦",mapsto:"↦",mapstodown:"↧",mapstoleft:"↤",mapstoup:"↥",marker:"▮",mcomma:"⨩",mcy:"м",mdash:"—",measuredangle:"∡",mfr:"𝔪",mho:"℧",micro:"µ",mid:"∣",midast:"*",midcir:"⫰",middot:"·",minus:"−",minusb:"⊟",minusd:"∸",minusdu:"⨪",mlcp:"⫛",mldr:"…",mnplus:"∓",models:"⊧",mopf:"𝕞",mp:"∓",mscr:"𝓂",mstpos:"∾",mu:"μ",multimap:"⊸",mumap:"⊸",nGg:"⋙̸",nGt:"≫⃒",nGtv:"≫̸",nLeftarrow:"⇍",nLeftrightarrow:"⇎",nLl:"⋘̸",nLt:"≪⃒",nLtv:"≪̸",nRightarrow:"⇏",nVDash:"⊯",nVdash:"⊮",nabla:"∇",nacute:"ń",nang:"∠⃒",nap:"≉",napE:"⩰̸",napid:"≋̸",napos:"ŉ",napprox:"≉",natur:"♮",natural:"♮",naturals:"ℕ",nbsp:" ",nbump:"≎̸",nbumpe:"≏̸",ncap:"⩃",ncaron:"ň",ncedil:"ņ",ncong:"≇",ncongdot:"⩭̸",ncup:"⩂",ncy:"н",ndash:"–",ne:"≠",neArr:"⇗",nearhk:"⤤",nearr:"↗",nearrow:"↗",nedot:"≐̸",nequiv:"≢",nesear:"⤨",nesim:"≂̸",nexist:"∄",nexists:"∄",nfr:"𝔫",ngE:"≧̸",nge:"≱",ngeq:"≱",ngeqq:"≧̸",ngeqslant:"⩾̸",nges:"⩾̸",ngsim:"≵",ngt:"≯",ngtr:"≯",nhArr:"⇎",nharr:"↮",nhpar:"⫲",ni:"∋",nis:"⋼",nisd:"⋺",niv:"∋",njcy:"њ",nlArr:"⇍",nlE:"≦̸",nlarr:"↚",nldr:"‥",nle:"≰",nleftarrow:"↚",nleftrightarrow:"↮",nleq:"≰",nleqq:"≦̸",nleqslant:"⩽̸",nles:"⩽̸",nless:"≮",nlsim:"≴",nlt:"≮",nltri:"⋪",nltrie:"⋬",nmid:"∤",nopf:"𝕟",not:"¬",notin:"∉",notinE:"⋹̸",notindot:"⋵̸",notinva:"∉",notinvb:"⋷",notinvc:"⋶",notni:"∌",notniva:"∌",notnivb:"⋾",notnivc:"⋽",npar:"∦",nparallel:"∦",nparsl:"⫽⃥",npart:"∂̸",npolint:"⨔",npr:"⊀",nprcue:"⋠",npre:"⪯̸",nprec:"⊀",npreceq:"⪯̸",nrArr:"⇏",nrarr:"↛",nrarrc:"⤳̸",nrarrw:"↝̸",nrightarrow:"↛",nrtri:"⋫",nrtrie:"⋭",nsc:"⊁",nsccue:"⋡",nsce:"⪰̸",nscr:"𝓃",nshortmid:"∤",nshortparallel:"∦",nsim:"≁",nsime:"≄",nsimeq:"≄",nsmid:"∤",nspar:"∦",nsqsube:"⋢",nsqsupe:"⋣",nsub:"⊄",nsubE:"⫅̸",nsube:"⊈",nsubset:"⊂⃒",nsubseteq:"⊈",nsubseteqq:"⫅̸",nsucc:"⊁",nsucceq:"⪰̸",nsup:"⊅",nsupE:"⫆̸",nsupe:"⊉",nsupset:"⊃⃒",nsupseteq:"⊉",nsupseteqq:"⫆̸",ntgl:"≹",ntilde:"ñ",ntlg:"≸",ntriangleleft:"⋪",ntrianglelefteq:"⋬",ntriangleright:"⋫",ntrianglerighteq:"⋭",nu:"ν",num:"#",numero:"№",numsp:" ",nvDash:"⊭",nvHarr:"⤄",nvap:"≍⃒",nvdash:"⊬",nvge:"≥⃒",nvgt:">⃒",nvinfin:"⧞",nvlArr:"⤂",nvle:"≤⃒",nvlt:"<⃒",nvltrie:"⊴⃒",nvrArr:"⤃",nvrtrie:"⊵⃒",nvsim:"∼⃒",nwArr:"⇖",nwarhk:"⤣",nwarr:"↖",nwarrow:"↖",nwnear:"⤧",oS:"Ⓢ",oacute:"ó",oast:"⊛",ocir:"⊚",ocirc:"ô",ocy:"о",odash:"⊝",odblac:"ő",odiv:"⨸",odot:"⊙",odsold:"⦼",oelig:"œ",ofcir:"⦿",ofr:"𝔬",ogon:"˛",ograve:"ò",ogt:"⧁",ohbar:"⦵",ohm:"Ω",oint:"∮",olarr:"↺",olcir:"⦾",olcross:"⦻",oline:"‾",olt:"⧀",omacr:"ō",omega:"ω",omicron:"ο",omid:"⦶",ominus:"⊖",oopf:"𝕠",opar:"⦷",operp:"⦹",oplus:"⊕",or:"∨",orarr:"↻",ord:"⩝",order:"ℴ",orderof:"ℴ",ordf:"ª",ordm:"º",origof:"⊶",oror:"⩖",orslope:"⩗",orv:"⩛",oscr:"ℴ",oslash:"ø",osol:"⊘",otilde:"õ",otimes:"⊗",otimesas:"⨶",ouml:"ö",ovbar:"⌽",par:"∥",para:"¶",parallel:"∥",parsim:"⫳",parsl:"⫽",part:"∂",pcy:"п",percnt:"%",period:".",permil:"‰",perp:"⊥",pertenk:"‱",pfr:"𝔭",phi:"φ",phiv:"ϕ",phmmat:"ℳ",phone:"☎",pi:"π",pitchfork:"⋔",piv:"ϖ",planck:"ℏ",planckh:"ℎ",plankv:"ℏ",plus:"+",plusacir:"⨣",plusb:"⊞",pluscir:"⨢",plusdo:"∔",plusdu:"⨥",pluse:"⩲",plusmn:"±",plussim:"⨦",plustwo:"⨧",pm:"±",pointint:"⨕",popf:"𝕡",pound:"£",pr:"≺",prE:"⪳",prap:"⪷",prcue:"≼",pre:"⪯",prec:"≺",precapprox:"⪷",preccurlyeq:"≼",preceq:"⪯",precnapprox:"⪹",precneqq:"⪵",precnsim:"⋨",precsim:"≾",prime:"′",primes:"ℙ",prnE:"⪵",prnap:"⪹",prnsim:"⋨",prod:"∏",profalar:"⌮",profline:"⌒",profsurf:"⌓",prop:"∝",propto:"∝",prsim:"≾",prurel:"⊰",pscr:"𝓅",psi:"ψ",puncsp:" ",qfr:"𝔮",qint:"⨌",qopf:"𝕢",qprime:"⁗",qscr:"𝓆",quaternions:"ℍ",quatint:"⨖",quest:"?",questeq:"≟",quot:'"',rAarr:"⇛",rArr:"⇒",rAtail:"⤜",rBarr:"⤏",rHar:"⥤",race:"∽̱",racute:"ŕ",radic:"√",raemptyv:"⦳",rang:"⟩",rangd:"⦒",range:"⦥",rangle:"⟩",raquo:"»",rarr:"→",rarrap:"⥵",rarrb:"⇥",rarrbfs:"⤠",rarrc:"⤳",rarrfs:"⤞",rarrhk:"↪",rarrlp:"↬",rarrpl:"⥅",rarrsim:"⥴",rarrtl:"↣",rarrw:"↝",ratail:"⤚",ratio:"∶",rationals:"ℚ",rbarr:"⤍",rbbrk:"❳",rbrace:"}",rbrack:"]",rbrke:"⦌",rbrksld:"⦎",rbrkslu:"⦐",rcaron:"ř",rcedil:"ŗ",rceil:"⌉",rcub:"}",rcy:"р",rdca:"⤷",rdldhar:"⥩",rdquo:"”",rdquor:"”",rdsh:"↳",real:"ℜ",realine:"ℛ",realpart:"ℜ",reals:"ℝ",rect:"▭",reg:"®",rfisht:"⥽",rfloor:"⌋",rfr:"𝔯",rhard:"⇁",rharu:"⇀",rharul:"⥬",rho:"ρ",rhov:"ϱ",rightarrow:"→",rightarrowtail:"↣",rightharpoondown:"⇁",rightharpoonup:"⇀",rightleftarrows:"⇄",rightleftharpoons:"⇌",rightrightarrows:"⇉",rightsquigarrow:"↝",rightthreetimes:"⋌",ring:"˚",risingdotseq:"≓",rlarr:"⇄",rlhar:"⇌",rlm:"‏",rmoust:"⎱",rmoustache:"⎱",rnmid:"⫮",roang:"⟭",roarr:"⇾",robrk:"⟧",ropar:"⦆",ropf:"𝕣",roplus:"⨮",rotimes:"⨵",rpar:")",rpargt:"⦔",rppolint:"⨒",rrarr:"⇉",rsaquo:"›",rscr:"𝓇",rsh:"↱",rsqb:"]",rsquo:"’",rsquor:"’",rthree:"⋌",rtimes:"⋊",rtri:"▹",rtrie:"⊵",rtrif:"▸",rtriltri:"⧎",ruluhar:"⥨",rx:"℞",sacute:"ś",sbquo:"‚",sc:"≻",scE:"⪴",scap:"⪸",scaron:"š",sccue:"≽",sce:"⪰",scedil:"ş",scirc:"ŝ",scnE:"⪶",scnap:"⪺",scnsim:"⋩",scpolint:"⨓",scsim:"≿",scy:"с",sdot:"⋅",sdotb:"⊡",sdote:"⩦",seArr:"⇘",searhk:"⤥",searr:"↘",searrow:"↘",sect:"§",semi:";",seswar:"⤩",setminus:"∖",setmn:"∖",sext:"✶",sfr:"𝔰",sfrown:"⌢",sharp:"♯",shchcy:"щ",shcy:"ш",shortmid:"∣",shortparallel:"∥",shy:"­",sigma:"σ",sigmaf:"ς",sigmav:"ς",sim:"∼",simdot:"⩪",sime:"≃",simeq:"≃",simg:"⪞",simgE:"⪠",siml:"⪝",simlE:"⪟",simne:"≆",simplus:"⨤",simrarr:"⥲",slarr:"←",smallsetminus:"∖",smashp:"⨳",smeparsl:"⧤",smid:"∣",smile:"⌣",smt:"⪪",smte:"⪬",smtes:"⪬︀",softcy:"ь",sol:"/",solb:"⧄",solbar:"⌿",sopf:"𝕤",spades:"♠",spadesuit:"♠",spar:"∥",sqcap:"⊓",sqcaps:"⊓︀",sqcup:"⊔",sqcups:"⊔︀",sqsub:"⊏",sqsube:"⊑",sqsubset:"⊏",sqsubseteq:"⊑",sqsup:"⊐",sqsupe:"⊒",sqsupset:"⊐",sqsupseteq:"⊒",squ:"□",square:"□",squarf:"▪",squf:"▪",srarr:"→",sscr:"𝓈",ssetmn:"∖",ssmile:"⌣",sstarf:"⋆",star:"☆",starf:"★",straightepsilon:"ϵ",straightphi:"ϕ",strns:"¯",sub:"⊂",subE:"⫅",subdot:"⪽",sube:"⊆",subedot:"⫃",submult:"⫁",subnE:"⫋",subne:"⊊",subplus:"⪿",subrarr:"⥹",subset:"⊂",subseteq:"⊆",subseteqq:"⫅",subsetneq:"⊊",subsetneqq:"⫋",subsim:"⫇",subsub:"⫕",subsup:"⫓",succ:"≻",succapprox:"⪸",succcurlyeq:"≽",succeq:"⪰",succnapprox:"⪺",succneqq:"⪶",succnsim:"⋩",succsim:"≿",sum:"∑",sung:"♪",sup1:"¹",sup2:"²",sup3:"³",sup:"⊃",supE:"⫆",supdot:"⪾",supdsub:"⫘",supe:"⊇",supedot:"⫄",suphsol:"⟉",suphsub:"⫗",suplarr:"⥻",supmult:"⫂",supnE:"⫌",supne:"⊋",supplus:"⫀",supset:"⊃",supseteq:"⊇",supseteqq:"⫆",supsetneq:"⊋",supsetneqq:"⫌",supsim:"⫈",supsub:"⫔",supsup:"⫖",swArr:"⇙",swarhk:"⤦",swarr:"↙",swarrow:"↙",swnwar:"⤪",szlig:"ß",target:"⌖",tau:"τ",tbrk:"⎴",tcaron:"ť",tcedil:"ţ",tcy:"т",tdot:"⃛",telrec:"⌕",tfr:"𝔱",there4:"∴",therefore:"∴",theta:"θ",thetasym:"ϑ",thetav:"ϑ",thickapprox:"≈",thicksim:"∼",thinsp:" ",thkap:"≈",thksim:"∼",thorn:"þ",tilde:"˜",times:"×",timesb:"⊠",timesbar:"⨱",timesd:"⨰",tint:"∭",toea:"⤨",top:"⊤",topbot:"⌶",topcir:"⫱",topf:"𝕥",topfork:"⫚",tosa:"⤩",tprime:"‴",trade:"™",triangle:"▵",triangledown:"▿",triangleleft:"◃",trianglelefteq:"⊴",triangleq:"≜",triangleright:"▹",trianglerighteq:"⊵",tridot:"◬",trie:"≜",triminus:"⨺",triplus:"⨹",trisb:"⧍",tritime:"⨻",trpezium:"⏢",tscr:"𝓉",tscy:"ц",tshcy:"ћ",tstrok:"ŧ",twixt:"≬",twoheadleftarrow:"↞",twoheadrightarrow:"↠",uArr:"⇑",uHar:"⥣",uacute:"ú",uarr:"↑",ubrcy:"ў",ubreve:"ŭ",ucirc:"û",ucy:"у",udarr:"⇅",udblac:"ű",udhar:"⥮",ufisht:"⥾",ufr:"𝔲",ugrave:"ù",uharl:"↿",uharr:"↾",uhblk:"▀",ulcorn:"⌜",ulcorner:"⌜",ulcrop:"⌏",ultri:"◸",umacr:"ū",uml:"¨",uogon:"ų",uopf:"𝕦",uparrow:"↑",updownarrow:"↕",upharpoonleft:"↿",upharpoonright:"↾",uplus:"⊎",upsi:"υ",upsih:"ϒ",upsilon:"υ",upuparrows:"⇈",urcorn:"⌝",urcorner:"⌝",urcrop:"⌎",uring:"ů",urtri:"◹",uscr:"𝓊",utdot:"⋰",utilde:"ũ",utri:"▵",utrif:"▴",uuarr:"⇈",uuml:"ü",uwangle:"⦧",vArr:"⇕",vBar:"⫨",vBarv:"⫩",vDash:"⊨",vangrt:"⦜",varepsilon:"ϵ",varkappa:"ϰ",varnothing:"∅",varphi:"ϕ",varpi:"ϖ",varpropto:"∝",varr:"↕",varrho:"ϱ",varsigma:"ς",varsubsetneq:"⊊︀",varsubsetneqq:"⫋︀",varsupsetneq:"⊋︀",varsupsetneqq:"⫌︀",vartheta:"ϑ",vartriangleleft:"⊲",vartriangleright:"⊳",vcy:"в",vdash:"⊢",vee:"∨",veebar:"⊻",veeeq:"≚",vellip:"⋮",verbar:"|",vert:"|",vfr:"𝔳",vltri:"⊲",vnsub:"⊂⃒",vnsup:"⊃⃒",vopf:"𝕧",vprop:"∝",vrtri:"⊳",vscr:"𝓋",vsubnE:"⫋︀",vsubne:"⊊︀",vsupnE:"⫌︀",vsupne:"⊋︀",vzigzag:"⦚",wcirc:"ŵ",wedbar:"⩟",wedge:"∧",wedgeq:"≙",weierp:"℘",wfr:"𝔴",wopf:"𝕨",wp:"℘",wr:"≀",wreath:"≀",wscr:"𝓌",xcap:"⋂",xcirc:"◯",xcup:"⋃",xdtri:"▽",xfr:"𝔵",xhArr:"⟺",xharr:"⟷",xi:"ξ",xlArr:"⟸",xlarr:"⟵",xmap:"⟼",xnis:"⋻",xodot:"⨀",xopf:"𝕩",xoplus:"⨁",xotime:"⨂",xrArr:"⟹",xrarr:"⟶",xscr:"𝓍",xsqcup:"⨆",xuplus:"⨄",xutri:"△",xvee:"⋁",xwedge:"⋀",yacute:"ý",yacy:"я",ycirc:"ŷ",ycy:"ы",yen:"¥",yfr:"𝔶",yicy:"ї",yopf:"𝕪",yscr:"𝓎",yucy:"ю",yuml:"ÿ",zacute:"ź",zcaron:"ž",zcy:"з",zdot:"ż",zeetrf:"ℨ",zeta:"ζ",zfr:"𝔷",zhcy:"ж",zigrarr:"⇝",zopf:"𝕫",zscr:"𝓏",zwj:"‍",zwnj:"‌"};var pn={}.hasOwnProperty;function wt(t){return pn.call(Zt,t)?Zt[t]:!1}function Z(t,r,e,n){let i=t.length,a=0,o;if(r<0?r=-r>i?0:i+r:r=r>i?i:r,e=e>0?e:0,n.length<1e4)o=Array.from(n),o.unshift(r,e),t.splice(...o);else for(e&&t.splice(r,e);a<n.length;)o=n.slice(a,a+1e4),o.unshift(r,0),t.splice(...o),a+=1e4,r+=1e4}function W(t,r){return t.length>0?(Z(t,t.length,0,r),t):r}var Ee={}.hasOwnProperty;function qe(t){let r={},e=-1;for(;++e<t.length;)mn(r,t[e]);return r}function mn(t,r){let e;for(e in r){let i=(Ee.call(t,e)?t[e]:void 0)||(t[e]={}),a=r[e],o;if(a)for(o in a){Ee.call(i,o)||(i[o]=[]);let u=a[o];hn(i[o],Array.isArray(u)?u:u?[u]:[])}}}function hn(t,r){let e=-1,n=[];for(;++e<r.length;)(r[e].add==="after"?t:n).push(r[e]);Z(t,0,0,n)}function Nt(t,r){let e=Number.parseInt(t,r);return e<9||e===11||e>13&&e<32||e>126&&e<160||e>55295&&e<57344||e>64975&&e<65008||(e&65535)===65535||(e&65535)===65534||e>1114111?"�":String.fromCodePoint(e)}function ut(t){return t.replace(/[\t\n\r ]+/g," ").replace(/^ | $/g,"").toLowerCase().toUpperCase()}var X=st(/[A-Za-z]/),Y=st(/[\dA-Za-z]/),Le=st(/[#-'*+\--9=?A-Z^-~]/);function It(t){return t!==null&&(t<32||t===127)}var Tt=st(/\d/),Ie=st(/[\dA-Fa-f]/),Te=st(/[!-/:-@[-`{-~]/);function w(t){return t!==null&&t<-2}function H(t){return t!==null&&(t<0||t===32)}function E(t){return t===-2||t===-1||t===32}var Ce=st(/\p{P}|\p{S}/u),Ae=st(/\s/);function st(t){return r;function r(e){return e!==null&&e>-1&&t.test(String.fromCharCode(e))}}function L(t,r,e,n){let i=n?n-1:1/0,a=0;return o;function o(m){return E(m)?(t.enter(e),u(m)):r(m)}function u(m){return E(m)&&a++<i?(t.consume(m),u):(t.exit(e),r(m))}}function Jt(t,r,e,n,i,a){let o=0;return u;function u(c){return a>0&&E(c)?(t.enter(n),m(c)):f(c)}function m(c){return E(c)&&o<a?(t.consume(c),o++,m):(t.exit(n),f(c))}function f(c){return o>=i?r(c):e(c)}}var ze={tokenize:fn};function fn(t){let r=t.attempt(this.parser.constructs.contentInitial,n,i),e;return r;function n(u){if(u===null){t.consume(u);return}return t.enter("lineEnding"),t.consume(u),t.exit("lineEnding"),L(t,r,"linePrefix")}function i(u){return t.enter("paragraph"),a(u)}function a(u){let m=t.enter("chunkText",{contentType:"text",previous:e});return e&&(e.next=m),e=m,o(u)}function o(u){if(u===null){t.exit("chunkText"),t.exit("paragraph"),t.consume(u);return}return w(u)?(t.consume(u),t.exit("chunkText"),a):(t.consume(u),o)}}var lt=class{constructor(){this.index=new Map,this.map=[]}add(r,e,n){De(this,r,e,n,!1)}addBefore(r,e,n){De(this,r,e,n,!0)}consume(r){if(this.map.sort(function(a,o){return a[0]-o[0]}),this.map.length===0)return;let e=this.map.length,n=[];for(;e>0;)e-=1,n.push(r.slice(this.map[e][0]+this.map[e][1]),this.map[e][2]),r.length=this.map[e][0];n.push(r.slice()),r.length=0;let i=n.pop();for(;i;){for(let a of i)r.push(a);i=n.pop()}this.map.length=0,this.index.clear()}};function De(t,r,e,n,i){if(e===0&&n.length===0)return;let a=t.index.get(r);if(a){a[1]+=e,i?(n.push(...a[2]),a[2]=n):a[2].push(...n);return}let o=[r,e,n];t.map.push(o),t.index.set(r,o)}var Fe={tokenize:gn},Be={tokenize:dn};function gn(t){let r=this,e=[],n=0,i,a,o;return u;function u(y){if(n<e.length){let R=e[n];return r.containerState=R[1],t.attempt(R[0].continuation,m,f)(y)}return f(y)}function m(y){if(n++,r.containerState._closeFlow){r.containerState._closeFlow=void 0,i&&V();let R=r.events.length,_=R,x;for(;_--;)if(r.events[_][0]==="exit"&&r.events[_][1].type==="chunkFlow"){x=r.events[_][1].end;break}b(n);let B=R;for(;B<r.events.length;)r.events[B][1].end={...x},B++;let v=new lt;return v.add(_+1,0,r.events.slice(R)),v.add(R,B-R,[]),v.consume(r.events),f(y)}return u(y)}function f(y){if(n===e.length){if(!i)return h(y);if(i.currentConstruct&&i.currentConstruct.concrete)return A(y);r.interrupt=!!(i.currentConstruct&&!i._gfmTableDynamicInterruptHack)}return r.containerState={},t.check(Be,c,g)(y)}function c(y){return i&&V(),b(n),h(y)}function g(y){return r.parser.lazy[r.now().line]=n!==e.length,o=r.now().offset,A(y)}function h(y){return r.containerState={},t.attempt(Be,p,A)(y)}function p(y){return n++,e.push([r.currentConstruct,r.containerState]),h(y)}function A(y){if(y===null){i&&V(),b(0),t.consume(y);return}return i=i||r.parser.flow(r.now()),t.enter("chunkFlow",{_tokenizer:i,contentType:"flow",previous:a}),z(y)}function z(y){if(y===null){P(t.exit("chunkFlow"),!0),b(0),t.consume(y);return}return w(y)?(t.consume(y),P(t.exit("chunkFlow")),n=0,r.interrupt=void 0,u):(t.consume(y),z)}function P(y,R){let _=r.sliceStream(y);if(R&&_.push(null),y.previous=a,a&&(a.next=y),a=y,i.defineSkip(y.start),i.write(_),r.parser.lazy[y.start.line]){let x=i.events.length;for(;x--;)if(i.events[x][1].start.offset<o&&(!i.events[x][1].end||i.events[x][1].end.offset>o))return;let B=r.events.length,v=B,D,O;for(;v--;)if(r.events[v][0]==="exit"&&r.events[v][1].type==="chunkFlow"){if(D){O=r.events[v][1].end;break}D=!0}for(b(n),x=B;x<r.events.length;)r.events[x][1].end={...O},x++;let j=new lt;j.add(v+1,0,r.events.slice(B)),j.add(B,x-B,[]),j.consume(r.events)}}function b(y){let R=e.length;for(;R-- >y;){let _=e[R];r.containerState=_[1],_[0].exit.call(r,t)}e.length=y}function V(){i.write([null]),a=void 0,i=void 0,r.containerState._closeFlow=void 0}}function dn(t,r,e){return L(t,t.attempt(this.parser.constructs.document,r,e),"linePrefix",this.parser.constructs.disable.null.includes("codeIndented")?void 0:4)}function Kt(t){if(t===null||H(t)||Ae(t))return 1;if(Ce(t))return 2}function yt(t,r,e){let n=[],i=-1;for(;++i<t.length;){let a=t[i].resolveAll;a&&!n.includes(a)&&(r=a(r,e),n.push(a))}return r}var Ct={name:"attention",resolveAll:xn,tokenize:kn};function xn(t,r){let e=-1,n;for(;++e<t.length;)if(t[e][0]==="enter"&&t[e][1].type==="attentionSequence"&&t[e][1]._close){let i=e;for(;i--;)if(t[i][0]==="exit"&&t[i][1].type==="attentionSequence"&&t[i][1]._open&&r.sliceSerialize(t[i][1]).charCodeAt(0)===r.sliceSerialize(t[e][1]).charCodeAt(0)){if((t[i][1]._close||t[e][1]._open)&&(t[e][1].end.offset-t[e][1].start.offset)%3&&!((t[i][1].end.offset-t[i][1].start.offset+t[e][1].end.offset-t[e][1].start.offset)%3))continue;let a=t[i][1].end.offset-t[i][1].start.offset>1&&t[e][1].end.offset-t[e][1].start.offset>1?2:1,o={...t[i][1].end},u={...t[e][1].start};Ne(o,-a),Ne(u,a);let m={type:a>1?"strongSequence":"emphasisSequence",start:o,end:{...t[i][1].end}},f={type:a>1?"strongSequence":"emphasisSequence",start:{...t[e][1].start},end:u},c={type:a>1?"strongText":"emphasisText",start:{...t[i][1].end},end:{...t[e][1].start}},g={type:a>1?"strong":"emphasis",start:{...m.start},end:{...f.end}};t[i][1].end={...m.start},t[e][1].start={...f.end},n=[],t[i][1].end.offset-t[i][1].start.offset&&(n=W(n,[["enter",t[i][1],r],["exit",t[i][1],r]])),n=W(n,[["enter",g,r],["enter",m,r],["exit",m,r],["enter",c,r]]),n=W(n,yt(r.parser.constructs.insideSpan.null,t.slice(i+1,e),r)),n=W(n,[["exit",c,r],["enter",f,r],["exit",f,r],["exit",g,r]]);let h=0;t[e][1].end.offset-t[e][1].start.offset&&(h=2,n=W(n,[["enter",t[e][1],r],["exit",t[e][1],r]])),Z(t,i-1,e-i+3,n),e=i+n.length-h-2;break}}for(e=-1;++e<t.length;)t[e][1].type==="attentionSequence"&&(t[e][1].type="data");return t}function kn(t,r){let e=this.parser.constructs.attentionMarkers.null,n=this.previous,i=Kt(n),a;return o;function o(m){return a=m,t.enter("attentionSequence"),u(m)}function u(m){if(m===a)return t.consume(m),u;let f=t.exit("attentionSequence"),c=Kt(m),g=!c||c===2&&i||e.includes(m)&&m!==42&&m!==95,h=!i||i===2&&c||e.includes(n)&&n!==42&&n!==95;return f._open=!!(a===42?g:g&&(i||!h)),f._close=!!(a===42?h:h&&(c||!g)),r(m)}}function Ne(t,r){t.column+=r,t.offset+=r,t._bufferIndex+=r}var Xt={name:"autolink",tokenize:bn};function bn(t,r,e){let n=0;return i;function i(p){return t.enter("autolink"),t.enter("autolinkMarker"),t.consume(p),t.exit("autolinkMarker"),t.enter("autolinkProtocol"),a}function a(p){return X(p)?(t.consume(p),o):p===64?e(p):f(p)}function o(p){return p===43||p===45||p===46||Y(p)?(n=1,u(p)):f(p)}function u(p){return p===58?(t.consume(p),n=0,m):(p===43||p===45||p===46||Y(p))&&n++<32?(t.consume(p),u):(n=0,f(p))}function m(p){return p===62?(t.exit("autolinkProtocol"),t.enter("autolinkMarker"),t.consume(p),t.exit("autolinkMarker"),t.exit("autolink"),r):p===null||p===32||p===60||It(p)?e(p):(t.consume(p),m)}function f(p){return p===64?(t.consume(p),c):Le(p)?(t.consume(p),f):e(p)}function c(p){return Y(p)?g(p):e(p)}function g(p){return p===46?(t.consume(p),n=0,c):p===62?(t.exit("autolinkProtocol").type="autolinkEmail",t.enter("autolinkMarker"),t.consume(p),t.exit("autolinkMarker"),t.exit("autolink"),r):h(p)}function h(p){if((p===45||Y(p))&&n++<63){let A=p===45?h:g;return t.consume(p),A}return e(p)}}var ct={partial:!0,tokenize:wn};function wn(t,r,e){return n;function n(a){return E(a)?L(t,i,"linePrefix")(a):i(a)}function i(a){return a===null||w(a)?r(a):e(a)}}var Rt={continuation:{tokenize:Sn},exit:En,name:"blockQuote",tokenize:yn};function yn(t,r,e){let n=this;return i;function i(o){if(o===62){let u=n.containerState;return u.open||(t.enter("blockQuote",{_container:!0}),u.open=!0),t.enter("blockQuotePrefix"),t.enter("blockQuoteMarker"),t.consume(o),t.exit("blockQuoteMarker"),a}return e(o)}function a(o){return E(o)?(t.enter("blockQuotePrefixWhitespace"),t.consume(o),t.exit("blockQuotePrefixWhitespace"),t.exit("blockQuotePrefix"),r):(t.exit("blockQuotePrefix"),r(o))}}function Sn(t,r,e){let n=this;return i;function i(o){return E(o)?L(t,a,"linePrefix",n.parser.constructs.disable.null.includes("codeIndented")?void 0:4)(o):a(o)}function a(o){return t.attempt(Rt,r,e)(o)}}function En(t){t.exit("blockQuote")}var Pt={name:"characterEscape",tokenize:qn};function qn(t,r,e){return n;function n(a){return t.enter("characterEscape"),t.enter("escapeMarker"),t.consume(a),t.exit("escapeMarker"),i}function i(a){return Te(a)?(t.enter("characterEscapeValue"),t.consume(a),t.exit("characterEscapeValue"),t.exit("characterEscape"),r):e(a)}}var vt={name:"characterReference",tokenize:Ln};function Ln(t,r,e){let n=this,i=0,a,o;return u;function u(g){return t.enter("characterReference"),t.enter("characterReferenceMarker"),t.consume(g),t.exit("characterReferenceMarker"),m}function m(g){return g===35?(t.enter("characterReferenceMarkerNumeric"),t.consume(g),t.exit("characterReferenceMarkerNumeric"),f):(t.enter("characterReferenceValue"),a=31,o=Y,c(g))}function f(g){return g===88||g===120?(t.enter("characterReferenceMarkerHexadecimal"),t.consume(g),t.exit("characterReferenceMarkerHexadecimal"),t.enter("characterReferenceValue"),a=6,o=Ie,c):(t.enter("characterReferenceValue"),a=7,o=Tt,c(g))}function c(g){if(g===59&&i){let h=t.exit("characterReferenceValue");return o===Y&&!wt(n.sliceSerialize(h))?e(g):(t.enter("characterReferenceMarker"),t.consume(g),t.exit("characterReferenceMarker"),t.exit("characterReference"),r)}return o(g)&&i++<a?(t.consume(g),c):e(g)}}var At={partial:!0,tokenize:In};function In(t,r,e){let n=this;return i;function i(o){return o===null?e(o):(t.enter("lineEnding"),t.consume(o),t.exit("lineEnding"),a)}function a(o){return n.parser.lazy[n.now().line]?e(o):r(o)}}var Ot={concrete:!0,name:"codeFenced",tokenize:Tn};function Tn(t,r,e){let n=this,i={partial:!0,tokenize:_},a=0,o=0,u;return m;function m(x){return f(x)}function f(x){let B=n.events[n.events.length-1];return a=B&&B[1].type==="linePrefix"?B[2].sliceSerialize(B[1],!0).length:0,u=x,t.enter("codeFenced"),t.enter("codeFencedFence"),t.enter("codeFencedFenceSequence"),c(x)}function c(x){return x===u?(o++,t.consume(x),c):o<3?e(x):(t.exit("codeFencedFenceSequence"),E(x)?L(t,g,"whitespace")(x):g(x))}function g(x){return x===null||w(x)?(t.exit("codeFencedFence"),n.interrupt?r(x):t.check(At,z,R)(x)):(t.enter("codeFencedFenceInfo"),t.enter("chunkString",{contentType:"string"}),h(x))}function h(x){return x===null||w(x)?(t.exit("chunkString"),t.exit("codeFencedFenceInfo"),g(x)):E(x)?(t.exit("chunkString"),t.exit("codeFencedFenceInfo"),L(t,p,"whitespace")(x)):x===96&&x===u?e(x):(t.consume(x),h)}function p(x){return x===null||w(x)?g(x):(t.enter("codeFencedFenceMeta"),t.enter("chunkString",{contentType:"string"}),A(x))}function A(x){return x===null||w(x)?(t.exit("chunkString"),t.exit("codeFencedFenceMeta"),g(x)):x===96&&x===u?e(x):(t.consume(x),A)}function z(x){return t.attempt(i,R,P)(x)}function P(x){return t.enter("lineEnding"),t.consume(x),t.exit("lineEnding"),b}function b(x){return a>0&&E(x)?L(t,V,"linePrefix",a+1)(x):V(x)}function V(x){return x===null||w(x)?t.check(At,z,R)(x):(t.enter("codeFlowValue"),y(x))}function y(x){return x===null||w(x)?(t.exit("codeFlowValue"),V(x)):(t.consume(x),y)}function R(x){return t.exit("codeFenced"),r(x)}function _(x,B,v){let D=0;return O;function O(I){return x.enter("lineEnding"),x.consume(I),x.exit("lineEnding"),j}function j(I){return x.enter("codeFencedFence"),E(I)?L(x,F,"linePrefix",n.parser.constructs.disable.null.includes("codeIndented")?void 0:4)(I):F(I)}function F(I){return I===u?(x.enter("codeFencedFenceSequence"),S(I)):v(I)}function S(I){return I===u?(D++,x.consume(I),S):D>=o?(x.exit("codeFencedFenceSequence"),E(I)?L(x,C,"whitespace")(I):C(I)):v(I)}function C(I){return I===null||w(I)?(x.exit("codeFencedFence"),B(I)):v(I)}}}var zt={name:"codeIndented",tokenize:An},Cn={partial:!0,tokenize:zn};function An(t,r,e){return n;function n(u){return t.enter("codeIndented"),Jt(t,i,e,"linePrefix",4,4)(u)}function i(u){return u===null?o(u):w(u)?t.attempt(Cn,i,o)(u):(t.enter("codeFlowValue"),a(u))}function a(u){return u===null||w(u)?(t.exit("codeFlowValue"),i(u)):(t.consume(u),a)}function o(u){return t.exit("codeIndented"),r(u)}}function zn(t,r,e){let n=this;return i;function i(o){return n.parser.lazy[n.now().line]?e(o):w(o)?(t.enter("lineEnding"),t.consume(o),t.exit("lineEnding"),i):Jt(t,r,a,"linePrefix",4,4)(o)}function a(o){return w(o)?i(o):e(o)}}var $t={name:"codeText",previous:Bn,resolve:Dn,tokenize:Fn};function Dn(t){let r=t.length-4,e=3,n,i;if((t[e][1].type==="lineEnding"||t[e][1].type==="space")&&(t[r][1].type==="lineEnding"||t[r][1].type==="space")){for(n=e;++n<r;)if(t[n][1].type==="codeTextData"){t[e][1].type="codeTextPadding",t[r][1].type="codeTextPadding",e+=2,r-=2;break}}for(n=e-1,r++;++n<=r;)i===void 0?n!==r&&t[n][1].type!=="lineEnding"&&(i=n):(n===r||t[n][1].type==="lineEnding")&&(t[i][1].type="codeTextData",n!==i+2&&(t[i][1].end=t[n-1][1].end,t.splice(i+2,n-i-2),r-=n-i-2,n=i+2),i=void 0);return t}function Bn(t){return t!==96||this.events[this.events.length-1][1].type==="characterEscape"}function Fn(t,r,e){let n=this,i=0,a,o;return u;function u(h){return t.enter("codeText"),t.enter("codeTextSequence"),m(h)}function m(h){return h===96?(t.consume(h),i++,m):(t.exit("codeTextSequence"),f(h))}function f(h){return h===null?e(h):h===32?(t.enter("space"),t.consume(h),t.exit("space"),f):h===96?(o=t.enter("codeTextSequence"),a=0,g(h)):w(h)?(t.enter("lineEnding"),t.consume(h),t.exit("lineEnding"),f):(t.enter("codeTextData"),c(h))}function c(h){return h===null||h===32||h===96||w(h)?(t.exit("codeTextData"),f(h)):(t.consume(h),c)}function g(h){return h===96?(t.consume(h),a++,g):a===i?(t.exit("codeTextSequence"),t.exit("codeText"),r(h)):(o.type="codeTextData",c(h))}}var _t=class{constructor(r){this.left=r?[...r]:[],this.right=[]}get(r){if(r<0||r>=this.left.length+this.right.length)throw new RangeError("Cannot access index `"+r+"` in a splice buffer of size `"+(this.left.length+this.right.length)+"`");return r<this.left.length?this.left[r]:this.right[this.right.length-r+this.left.length-1]}get length(){return this.left.length+this.right.length}shift(){return this.setCursor(0),this.right.pop()}slice(r,e){let n=e??Number.POSITIVE_INFINITY;return n<this.left.length?this.left.slice(r,n):r>this.left.length?this.right.slice(this.right.length-n+this.left.length,this.right.length-r+this.left.length).reverse():this.left.slice(r).concat(this.right.slice(this.right.length-n+this.left.length).reverse())}splice(r,e,n){let i=e||0;this.setCursor(Math.trunc(r));let a=this.right.splice(this.right.length-i,Number.POSITIVE_INFINITY);return n&&Dt(this.left,n),a.reverse()}pop(){return this.setCursor(Number.POSITIVE_INFINITY),this.left.pop()}push(r){this.setCursor(Number.POSITIVE_INFINITY),this.left.push(r)}pushMany(r){this.setCursor(Number.POSITIVE_INFINITY),Dt(this.left,r)}unshift(r){this.setCursor(0),this.right.push(r)}unshiftMany(r){this.setCursor(0),Dt(this.right,r.reverse())}setCursor(r){if(!(r===this.left.length||r>this.left.length&&this.right.length===0||r<0&&this.left.length===0))if(r<this.left.length){let e=this.left.splice(r,Number.POSITIVE_INFINITY);Dt(this.right,e.reverse())}else{let e=this.right.splice(this.left.length+this.right.length-r,Number.POSITIVE_INFINITY);Dt(this.left,e.reverse())}}};function Dt(t,r){let e=0;if(r.length<1e4)t.push(...r);else for(;e<r.length;)t.push(...r.slice(e,e+1e4)),e+=1e4}function Vt(t){let r={},e=-1,n,i,a,o,u,m,f,c=new _t(t);for(;++e<c.length;){for(;e in r;)e=r[e];if(n=c.get(e),e&&n[1].type==="chunkFlow"&&c.get(e-1)[1].type==="listItemPrefix"&&(m=n[1]._tokenizer.events,a=0,a<m.length&&m[a][1].type==="lineEndingBlank"&&(a+=2),a<m.length&&m[a][1].type==="content"))for(;++a<m.length&&m[a][1].type!=="content";)m[a][1].type==="chunkText"&&(m[a][1]._isInFirstContentOfListItem=!0,a++);if(n[0]==="enter")n[1].contentType&&(Object.assign(r,Nn(c,e)),e=r[e],f=!0);else if(n[1]._container){for(a=e,i=void 0;a--;)if(o=c.get(a),o[1].type==="lineEnding"||o[1].type==="lineEndingBlank")o[0]==="enter"&&(i&&(c.get(i)[1].type="lineEndingBlank"),o[1].type="lineEnding",i=a);else if(!(o[1].type==="linePrefix"||o[1].type==="listItemIndent"))break;i&&(n[1].end={...c.get(i)[1].start},u=c.slice(i,e),u.unshift(n),c.splice(i,e-i+1,u))}}return Z(t,0,Number.POSITIVE_INFINITY,c.slice(0)),!f}function Nn(t,r){let e=t.get(r)[1],n=t.get(r)[2],i=r-1,a=[],o=e._tokenizer;o||(o=n.parser[e.contentType](e.start),e._contentTypeTextTrailing&&(o._contentTypeTextTrailing=!0));let u=o.events,m=[],f={},c,g,h=-1,p=e,A=0,z=0,P=[z];for(;p;){for(;t.get(++i)[1]!==p;);a.push(i),p._tokenizer||(c=n.sliceStream(p),p.next||c.push(null),g&&o.defineSkip(p.start),p._isInFirstContentOfListItem&&(o._gfmTasklistFirstContentOfListItem=!0),o.write(c),p._isInFirstContentOfListItem&&(o._gfmTasklistFirstContentOfListItem=void 0)),g=p,p=p.next}for(p=e;++h<u.length;)u[h][0]==="exit"&&u[h-1][0]==="enter"&&u[h][1].type===u[h-1][1].type&&u[h][1].start.line!==u[h][1].end.line&&(z=h+1,P.push(z),p._tokenizer=void 0,p.previous=void 0,p=p.next);for(o.events=[],p?(p._tokenizer=void 0,p.previous=void 0):P.pop(),h=P.length;h--;){let b=u.slice(P[h],P[h+1]),V=a.pop();m.push([V,V+b.length-1]),t.splice(V,2,b)}for(m.reverse(),h=-1;++h<m.length;)f[A+m[h][0]]=A+m[h][1],A+=m[h][1]-m[h][0]-1;return f}var te={resolve:Pn,tokenize:vn},Rn={partial:!0,tokenize:On};function Pn(t){return Vt(t),t}function vn(t,r){let e;return n;function n(u){return t.enter("content"),e=t.enter("chunkContent",{contentType:"content"}),i(u)}function i(u){return u===null?a(u):w(u)?t.check(Rn,o,a)(u):(t.consume(u),i)}function a(u){return t.exit("chunkContent"),t.exit("content"),r(u)}function o(u){return t.consume(u),t.exit("chunkContent"),e.next=t.enter("chunkContent",{contentType:"content",previous:e}),e=e.next,i}}function On(t,r,e){let n=this;return i;function i(o){return t.exit("chunkContent"),t.enter("lineEnding"),t.consume(o),t.exit("lineEnding"),L(t,a,"linePrefix")}function a(o){if(o===null||w(o))return e(o);let u=n.events[n.events.length-1];return!n.parser.constructs.disable.null.includes("codeIndented")&&u&&u[1].type==="linePrefix"&&u[2].sliceSerialize(u[1],!0).length>=4?r(o):t.interrupt(n.parser.constructs.flow,e,r)(o)}}function Mt(t,r,e,n,i,a,o,u,m){let f=m||Number.POSITIVE_INFINITY,c=0;return g;function g(b){return b===60?(t.enter(n),t.enter(i),t.enter(a),t.consume(b),t.exit(a),h):b===null||b===32||b===41||It(b)?e(b):(t.enter(n),t.enter(o),t.enter(u),t.enter("chunkString",{contentType:"string"}),z(b))}function h(b){return b===62?(t.enter(a),t.consume(b),t.exit(a),t.exit(i),t.exit(n),r):(t.enter(u),t.enter("chunkString",{contentType:"string"}),p(b))}function p(b){return b===62?(t.exit("chunkString"),t.exit(u),h(b)):b===null||b===60||w(b)?e(b):(t.consume(b),b===92?A:p)}function A(b){return b===60||b===62||b===92?(t.consume(b),p):p(b)}function z(b){return!c&&(b===null||b===41||H(b))?(t.exit("chunkString"),t.exit(u),t.exit(o),t.exit(n),r(b)):c<f&&b===40?(t.consume(b),c++,z):b===41?(t.consume(b),c--,z):b===null||b===32||b===40||It(b)?e(b):(t.consume(b),b===92?P:z)}function P(b){return b===40||b===41||b===92?(t.consume(b),z):z(b)}}function Ht(t,r,e,n,i,a){let o=this,u=0,m;return f;function f(p){return t.enter(n),t.enter(i),t.consume(p),t.exit(i),t.enter(a),c}function c(p){return u>999||p===null||p===91||p===93&&!m||p===94&&!u&&"_hiddenFootnoteSupport"in o.parser.constructs?e(p):p===93?(t.exit(a),t.enter(i),t.consume(p),t.exit(i),t.exit(n),r):w(p)?(t.enter("lineEnding"),t.consume(p),t.exit("lineEnding"),c):(t.enter("chunkString",{contentType:"string"}),g(p))}function g(p){return p===null||p===91||p===93||w(p)||u++>999?(t.exit("chunkString"),c(p)):(t.consume(p),m||(m=!E(p)),p===92?h:g)}function h(p){return p===91||p===92||p===93?(t.consume(p),u++,g):g(p)}}function Ut(t,r,e,n,i,a){let o;return u;function u(h){return h===34||h===39||h===40?(t.enter(n),t.enter(i),t.consume(h),t.exit(i),o=h===40?41:h,m):e(h)}function m(h){return h===o?(t.enter(i),t.consume(h),t.exit(i),t.exit(n),r):(t.enter(a),f(h))}function f(h){return h===o?(t.exit(a),m(o)):h===null?e(h):w(h)?(t.enter("lineEnding"),t.consume(h),t.exit("lineEnding"),L(t,f,"linePrefix")):(t.enter("chunkString",{contentType:"string"}),c(h))}function c(h){return h===o||h===null||w(h)?(t.exit("chunkString"),f(h)):(t.consume(h),h===92?g:c)}function g(h){return h===o||h===92?(t.consume(h),c):c(h)}}function gt(t,r){let e;return n;function n(i){return w(i)?(t.enter("lineEnding"),t.consume(i),t.exit("lineEnding"),e=!0,n):E(i)?L(t,n,e?"linePrefix":"lineSuffix")(i):r(i)}}var ee={name:"definition",tokenize:Vn},_n={partial:!0,tokenize:Mn};function Vn(t,r,e){let n=this,i;return a;function a(p){return t.enter("definition"),o(p)}function o(p){return Ht.call(n,t,u,e,"definitionLabel","definitionLabelMarker","definitionLabelString")(p)}function u(p){return i=ut(n.sliceSerialize(n.events[n.events.length-1][1]).slice(1,-1)),p===58?(t.enter("definitionMarker"),t.consume(p),t.exit("definitionMarker"),m):e(p)}function m(p){return H(p)?gt(t,f)(p):f(p)}function f(p){return Mt(t,c,e,"definitionDestination","definitionDestinationLiteral","definitionDestinationLiteralMarker","definitionDestinationRaw","definitionDestinationString")(p)}function c(p){return t.attempt(_n,g,g)(p)}function g(p){return E(p)?L(t,h,"whitespace")(p):h(p)}function h(p){return p===null||w(p)?(t.exit("definition"),n.parser.defined.push(i),r(p)):e(p)}}function Mn(t,r,e){return n;function n(u){return H(u)?gt(t,i)(u):e(u)}function i(u){return Ut(t,a,e,"definitionTitle","definitionTitleMarker","definitionTitleString")(u)}function a(u){return E(u)?L(t,o,"whitespace")(u):o(u)}function o(u){return u===null||w(u)?r(u):e(u)}}var ne={name:"hardBreakEscape",tokenize:Hn};function Hn(t,r,e){return n;function n(a){return t.enter("hardBreakEscape"),t.consume(a),i}function i(a){return w(a)?(t.exit("hardBreakEscape"),r(a)):e(a)}}var re={name:"headingAtx",resolve:Un,tokenize:Gn};function Un(t,r){let e=t.length-2,n=3;if(t[n][1].type==="whitespace"&&(n+=2),e-2>n&&t[e][1].type==="whitespace"&&(e-=2),t[e][1].type==="atxHeadingSequence"&&(n===e-1||e-4>n&&t[e-2][1].type==="whitespace")&&(e-=n+1===e?2:4),e>n){let i={type:"atxHeadingText",start:t[n][1].start,end:t[e][1].end},a={type:"chunkText",start:t[n][1].start,end:t[e][1].end,contentType:"text"};Z(t,n,e-n+1,[["enter",i,r],["enter",a,r],["exit",a,r],["exit",i,r]])}return t}function Gn(t,r,e){let n=0;return i;function i(c){return t.enter("atxHeading"),a(c)}function a(c){return t.enter("atxHeadingSequence"),o(c)}function o(c){return c===35&&n++<6?(t.consume(c),o):c===null||H(c)?(t.exit("atxHeadingSequence"),u(c)):e(c)}function u(c){return c===35?(t.enter("atxHeadingSequence"),m(c)):c===null||w(c)?(t.exit("atxHeading"),r(c)):E(c)?L(t,u,"whitespace")(c):(t.enter("atxHeadingText"),f(c))}function m(c){return c===35?(t.consume(c),m):(t.exit("atxHeadingSequence"),u(c))}function f(c){return c===null||c===35||H(c)?(t.exit("atxHeadingText"),u(c)):(t.consume(c),f)}}var Re=["address","article","aside","base","basefont","blockquote","body","caption","center","col","colgroup","dd","details","dialog","dir","div","dl","dt","fieldset","figcaption","figure","footer","form","frame","frameset","h1","h2","h3","h4","h5","h6","head","header","hr","html","iframe","legend","li","link","main","menu","menuitem","nav","noframes","ol","optgroup","option","p","param","search","section","summary","table","tbody","td","tfoot","th","thead","title","tr","track","ul"],ie=["pre","script","style","textarea"];var ae={concrete:!0,name:"htmlFlow",resolveTo:Qn,tokenize:Wn},jn={partial:!0,tokenize:Yn};function Qn(t){let r=t.length;for(;r--&&!(t[r][0]==="enter"&&t[r][1].type==="htmlFlow"););return r>1&&t[r-2][1].type==="linePrefix"&&(t[r][1].start=t[r-2][1].start,t[r+1][1].start=t[r-2][1].start,t.splice(r-2,2)),t}function Wn(t,r,e){let n=this,i,a,o,u,m;return f;function f(s){return c(s)}function c(s){return t.enter("htmlFlow"),t.enter("htmlFlowData"),t.consume(s),g}function g(s){return s===33?(t.consume(s),h):s===47?(t.consume(s),a=!0,z):s===63?(t.consume(s),i=3,n.interrupt?r:l):X(s)?(t.consume(s),o=String.fromCharCode(s),P):e(s)}function h(s){return s===45?(t.consume(s),i=2,p):s===91?(t.consume(s),i=5,u=0,A):X(s)?(t.consume(s),i=4,n.interrupt?r:l):e(s)}function p(s){return s===45?(t.consume(s),n.interrupt?r:l):e(s)}function A(s){let J="CDATA[";return s===J.charCodeAt(u++)?(t.consume(s),u===J.length?n.interrupt?r:F:A):e(s)}function z(s){return X(s)?(t.consume(s),o=String.fromCharCode(s),P):e(s)}function P(s){if(s===null||s===47||s===62||H(s)){let J=s===47,mt=o.toLowerCase();return!J&&!a&&ie.includes(mt)?(i=1,n.interrupt?r(s):F(s)):Re.includes(o.toLowerCase())?(i=6,J?(t.consume(s),b):n.interrupt?r(s):F(s)):(i=7,n.interrupt&&!n.parser.lazy[n.now().line]?e(s):a?V(s):y(s))}return s===45||Y(s)?(t.consume(s),o+=String.fromCharCode(s),P):e(s)}function b(s){return s===62?(t.consume(s),n.interrupt?r:F):e(s)}function V(s){return E(s)?(t.consume(s),V):O(s)}function y(s){return s===47?(t.consume(s),O):s===58||s===95||X(s)?(t.consume(s),R):E(s)?(t.consume(s),y):O(s)}function R(s){return s===45||s===46||s===58||s===95||Y(s)?(t.consume(s),R):_(s)}function _(s){return s===61?(t.consume(s),x):E(s)?(t.consume(s),_):y(s)}function x(s){return s===null||s===60||s===61||s===62||s===96?e(s):s===34||s===39?(t.consume(s),m=s,B):E(s)?(t.consume(s),x):v(s)}function B(s){return s===m?(t.consume(s),m=null,D):s===null||w(s)?e(s):(t.consume(s),B)}function v(s){return s===null||s===34||s===39||s===47||s===60||s===61||s===62||s===96||H(s)?_(s):(t.consume(s),v)}function D(s){return s===47||s===62||E(s)?y(s):e(s)}function O(s){return s===62?(t.consume(s),j):e(s)}function j(s){return s===null||w(s)?F(s):E(s)?(t.consume(s),j):e(s)}function F(s){return s===45&&i===2?(t.consume(s),M):s===60&&i===1?(t.consume(s),U):s===62&&i===4?(t.consume(s),$):s===63&&i===3?(t.consume(s),l):s===93&&i===5?(t.consume(s),nt):w(s)&&(i===6||i===7)?(t.exit("htmlFlowData"),t.check(jn,rt,S)(s)):s===null||w(s)?(t.exit("htmlFlowData"),S(s)):(t.consume(s),F)}function S(s){return t.check(At,C,rt)(s)}function C(s){return t.enter("lineEnding"),t.consume(s),t.exit("lineEnding"),I}function I(s){return s===null||w(s)?S(s):(t.enter("htmlFlowData"),F(s))}function M(s){return s===45?(t.consume(s),l):F(s)}function U(s){return s===47?(t.consume(s),o="",tt):F(s)}function tt(s){if(s===62){let J=o.toLowerCase();return ie.includes(J)?(t.consume(s),$):F(s)}return X(s)&&o.length<8?(t.consume(s),o+=String.fromCharCode(s),tt):F(s)}function nt(s){return s===93?(t.consume(s),l):F(s)}function l(s){return s===62?(t.consume(s),$):s===45&&i===2?(t.consume(s),l):F(s)}function $(s){return s===null||w(s)?(t.exit("htmlFlowData"),rt(s)):(t.consume(s),$)}function rt(s){return t.exit("htmlFlow"),r(s)}}function Yn(t,r,e){return n;function n(i){return t.enter("lineEnding"),t.consume(i),t.exit("lineEnding"),t.attempt(ct,r,e)}}var oe={name:"htmlText",tokenize:Zn};function Zn(t,r,e){let n=this,i,a,o;return u;function u(l){return t.enter("htmlText"),t.enter("htmlTextData"),t.consume(l),m}function m(l){return l===33?(t.consume(l),f):l===47?(t.consume(l),_):l===63?(t.consume(l),y):X(l)?(t.consume(l),v):e(l)}function f(l){return l===45?(t.consume(l),c):l===91?(t.consume(l),a=0,A):X(l)?(t.consume(l),V):e(l)}function c(l){return l===45?(t.consume(l),p):e(l)}function g(l){return l===null?e(l):l===45?(t.consume(l),h):w(l)?(o=g,U(l)):(t.consume(l),g)}function h(l){return l===45?(t.consume(l),p):g(l)}function p(l){return l===62?M(l):l===45?h(l):g(l)}function A(l){let $="CDATA[";return l===$.charCodeAt(a++)?(t.consume(l),a===$.length?z:A):e(l)}function z(l){return l===null?e(l):l===93?(t.consume(l),P):w(l)?(o=z,U(l)):(t.consume(l),z)}function P(l){return l===93?(t.consume(l),b):z(l)}function b(l){return l===62?M(l):l===93?(t.consume(l),b):z(l)}function V(l){return l===null||l===62?M(l):w(l)?(o=V,U(l)):(t.consume(l),V)}function y(l){return l===null?e(l):l===63?(t.consume(l),R):w(l)?(o=y,U(l)):(t.consume(l),y)}function R(l){return l===62?M(l):y(l)}function _(l){return X(l)?(t.consume(l),x):e(l)}function x(l){return l===45||Y(l)?(t.consume(l),x):B(l)}function B(l){return w(l)?(o=B,U(l)):E(l)?(t.consume(l),B):M(l)}function v(l){return l===45||Y(l)?(t.consume(l),v):l===47||l===62||H(l)?D(l):e(l)}function D(l){return l===47?(t.consume(l),M):l===58||l===95||X(l)?(t.consume(l),O):w(l)?(o=D,U(l)):E(l)?(t.consume(l),D):M(l)}function O(l){return l===45||l===46||l===58||l===95||Y(l)?(t.consume(l),O):j(l)}function j(l){return l===61?(t.consume(l),F):w(l)?(o=j,U(l)):E(l)?(t.consume(l),j):D(l)}function F(l){return l===null||l===60||l===61||l===62||l===96?e(l):l===34||l===39?(t.consume(l),i=l,S):w(l)?(o=F,U(l)):E(l)?(t.consume(l),F):(t.consume(l),C)}function S(l){return l===i?(t.consume(l),i=void 0,I):l===null?e(l):w(l)?(o=S,U(l)):(t.consume(l),S)}function C(l){return l===null||l===34||l===39||l===60||l===61||l===96?e(l):l===47||l===62||H(l)?D(l):(t.consume(l),C)}function I(l){return l===47||l===62||H(l)?D(l):e(l)}function M(l){return l===62?(t.consume(l),t.exit("htmlTextData"),t.exit("htmlText"),r):e(l)}function U(l){return t.exit("htmlTextData"),t.enter("lineEnding"),t.consume(l),t.exit("lineEnding"),tt}function tt(l){return E(l)?L(t,nt,"linePrefix",n.parser.constructs.disable.null.includes("codeIndented")?void 0:4)(l):nt(l)}function nt(l){return t.enter("htmlTextData"),o(l)}}var dt={name:"labelEnd",resolveAll:$n,resolveTo:tr,tokenize:er},Jn={tokenize:nr},Kn={tokenize:rr},Xn={tokenize:ir};function $n(t){let r=-1,e=[];for(;++r<t.length;){let n=t[r][1];if(e.push(t[r]),n.type==="labelImage"||n.type==="labelLink"||n.type==="labelEnd"){let i=n.type==="labelImage"?4:2;n.type="data",r+=i}}return t.length!==e.length&&Z(t,0,t.length,e),t}function tr(t,r){let e=t.length,n=0,i,a,o;for(;e--;){let c=t[e][1];if(i){if(c.type==="link"||c.type==="labelLink"&&c._inactive)break;t[e][0]==="enter"&&c.type==="labelLink"&&(c._inactive=!0)}else if(a){if(t[e][0]==="enter"&&(c.type==="labelImage"||c.type==="labelLink")&&!c._balanced&&(i=e,c.type!=="labelLink")){n=2;break}}else c.type==="labelEnd"&&(a=e)}let u={type:t[i][1].type==="labelLink"?"link":"image",start:{...t[i][1].start},end:{...t[t.length-1][1].end}},m={type:"label",start:{...t[i][1].start},end:{...t[a][1].end}},f={type:"labelText",start:{...t[i+n+2][1].end},end:{...t[a-2][1].start}};return o=[["enter",u,r],["enter",m,r]],o=W(o,t.slice(i+1,i+n+3)),o=W(o,[["enter",f,r]]),o=W(o,yt(r.parser.constructs.insideSpan.null,t.slice(i+n+4,a-3),r)),o=W(o,[["exit",f,r],t[a-2],t[a-1],["exit",m,r]]),o=W(o,t.slice(a+1)),o=W(o,[["exit",u,r]]),Z(t,i,t.length,o),t}function er(t,r,e){let n=this,i=n._labelStarts,a,o;if(i){for(;i.length>0&&i[i.length-1]._balanced;)i.pop();a=i[i.length-1]}return u;function u(h){return a?a._inactive?g(h):(o=n.parser.defined.includes(ut(n.sliceSerialize({start:a.end,end:n.now()}))),t.enter("labelEnd"),t.enter("labelMarker"),t.consume(h),t.exit("labelMarker"),t.exit("labelEnd"),m):e(h)}function m(h){return h===40?t.attempt(Jn,c,o?c:g)(h):h===91?t.attempt(Kn,c,o?f:g)(h):o?c(h):g(h)}function f(h){return t.attempt(Xn,c,g)(h)}function c(h){return i.pop(),r(h)}function g(h){return a._balanced=!0,e(h)}}function nr(t,r,e){return n;function n(g){return t.enter("resource"),t.enter("resourceMarker"),t.consume(g),t.exit("resourceMarker"),i}function i(g){return H(g)?gt(t,a)(g):a(g)}function a(g){return g===41?c(g):Mt(t,o,u,"resourceDestination","resourceDestinationLiteral","resourceDestinationLiteralMarker","resourceDestinationRaw","resourceDestinationString",32)(g)}function o(g){return H(g)?gt(t,m)(g):c(g)}function u(g){return e(g)}function m(g){return g===34||g===39||g===40?Ut(t,f,e,"resourceTitle","resourceTitleMarker","resourceTitleString")(g):c(g)}function f(g){return H(g)?gt(t,c)(g):c(g)}function c(g){return g===41?(t.enter("resourceMarker"),t.consume(g),t.exit("resourceMarker"),t.exit("resource"),r):e(g)}}function rr(t,r,e){let n=this;return i;function i(u){return Ht.call(n,t,a,o,"reference","referenceMarker","referenceString")(u)}function a(u){return n.parser.defined.includes(ut(n.sliceSerialize(n.events[n.events.length-1][1]).slice(1,-1)))?r(u):e(u)}function o(u){return e(u)}}function ir(t,r,e){return n;function n(a){return t.enter("reference"),t.enter("referenceMarker"),t.consume(a),t.exit("referenceMarker"),i}function i(a){return a===93?(t.enter("referenceMarker"),t.consume(a),t.exit("referenceMarker"),t.exit("reference"),r):e(a)}}var ue={name:"labelStartImage",resolveAll:dt.resolveAll,tokenize:ar};function ar(t,r,e){let n=this,i;return a;function a(m){return t.enter("labelImage"),t.enter("labelImageMarker"),t.consume(m),t.exit("labelImageMarker"),o}function o(m){return m===91?(t.enter("labelMarker"),t.consume(m),t.exit("labelMarker"),i=t.exit("labelImage"),u):e(m)}function u(m){return m===94&&"_hiddenFootnoteSupport"in n.parser.constructs?e(m):(n._labelStarts=n._labelStarts||[],n._labelStarts.push(i),r(m))}}var le={name:"labelStartLink",resolveAll:dt.resolveAll,tokenize:or};function or(t,r,e){let n=this,i;return a;function a(u){return t.enter("labelLink"),t.enter("labelMarker"),t.consume(u),t.exit("labelMarker"),i=t.exit("labelLink"),o}function o(u){return u===94&&"_hiddenFootnoteSupport"in n.parser.constructs?e(u):(n._labelStarts=n._labelStarts||[],n._labelStarts.push(i),r(u))}}var Bt={name:"lineEnding",tokenize:ur};function ur(t,r){return e;function e(n){return t.enter("lineEnding"),t.consume(n),t.exit("lineEnding"),L(t,r,"linePrefix")}}var xt={name:"thematicBreak",tokenize:lr};function lr(t,r,e){let n=0,i;return a;function a(f){return t.enter("thematicBreak"),o(f)}function o(f){return i=f,u(f)}function u(f){return f===i?(t.enter("thematicBreakSequence"),m(f)):n>=3&&(f===null||w(f))?(t.exit("thematicBreak"),r(f)):e(f)}function m(f){return f===i?(t.consume(f),n++,m):(t.exit("thematicBreakSequence"),E(f)?L(t,u,"whitespace")(f):u(f))}}var Q={continuation:{tokenize:mr},exit:fr,name:"list",tokenize:pr},sr={partial:!0,tokenize:gr},cr={partial:!0,tokenize:hr};function pr(t,r,e){let n=this,i=n.events[n.events.length-1],a=i&&i[1].type==="linePrefix"?i[2].sliceSerialize(i[1],!0).length:0,o=0;return u;function u(p){let A=n.containerState.type||(p===42||p===43||p===45?"listUnordered":"listOrdered");if(A==="listUnordered"?!n.containerState.marker||p===n.containerState.marker:Tt(p)){if(n.containerState.type||(n.containerState.type=A,t.enter(A,{_container:!0})),A==="listUnordered")return t.enter("listItemPrefix"),p===42||p===45?t.check(xt,e,f)(p):f(p);if(!n.interrupt||p===49)return t.enter("listItemPrefix"),t.enter("listItemValue"),m(p)}return e(p)}function m(p){return Tt(p)&&++o<10?(t.consume(p),m):(!n.interrupt||o<2)&&(n.containerState.marker?p===n.containerState.marker:p===41||p===46)?(t.exit("listItemValue"),f(p)):e(p)}function f(p){return t.enter("listItemMarker"),t.consume(p),t.exit("listItemMarker"),n.containerState.marker=n.containerState.marker||p,t.check(ct,n.interrupt?e:c,t.attempt(sr,h,g))}function c(p){return n.containerState.initialBlankLine=!0,a++,h(p)}function g(p){return E(p)?(t.enter("listItemPrefixWhitespace"),t.consume(p),t.exit("listItemPrefixWhitespace"),h):e(p)}function h(p){return n.containerState.size=a+n.sliceSerialize(t.exit("listItemPrefix"),!0).length,r(p)}}function mr(t,r,e){let n=this;return n.containerState._closeFlow=void 0,t.check(ct,i,a);function i(u){return n.containerState.furtherBlankLines=n.containerState.furtherBlankLines||n.containerState.initialBlankLine,L(t,r,"listItemIndent",n.containerState.size+1)(u)}function a(u){return n.containerState.furtherBlankLines||!E(u)?(n.containerState.furtherBlankLines=void 0,n.containerState.initialBlankLine=void 0,o(u)):(n.containerState.furtherBlankLines=void 0,n.containerState.initialBlankLine=void 0,t.attempt(cr,r,o)(u))}function o(u){return n.containerState._closeFlow=!0,n.interrupt=void 0,L(t,t.attempt(Q,r,e),"linePrefix",n.parser.constructs.disable.null.includes("codeIndented")?void 0:4)(u)}}function hr(t,r,e){let n=this;return L(t,i,"listItemIndent",n.containerState.size+1);function i(a){let o=n.events[n.events.length-1];return o&&o[1].type==="listItemIndent"&&o[2].sliceSerialize(o[1],!0).length===n.containerState.size?r(a):e(a)}}function fr(t){t.exit(this.containerState.type)}function gr(t,r,e){let n=this;return L(t,i,"listItemPrefixWhitespace",n.parser.constructs.disable.null.includes("codeIndented")?void 0:5);function i(a){let o=n.events[n.events.length-1];return!E(a)&&o&&o[1].type==="listItemPrefixWhitespace"?r(a):e(a)}}var Gt={name:"setextUnderline",resolveTo:dr,tokenize:xr};function dr(t,r){let e=new lt,n=t.length,i,a,o;for(;n--;)if(t[n][0]==="enter"){if(t[n][1].type==="content"){i=n;break}t[n][1].type==="paragraph"&&(a=n)}else t[n][1].type==="content"&&e.add(n,1,[]),!o&&t[n][1].type==="definition"&&(o=n);let u={type:"setextHeading",start:{...t[i][1].start},end:{...t[t.length-1][1].end}};return t[a][1].type="setextHeadingText",o?(e.add(a,0,[["enter",u,r]]),e.add(o+1,0,[["exit",t[i][1],r]]),t[i][1].end={...t[o][1].end}):t[i][1]=u,e.add(t.length,0,[["exit",u,r]]),e.consume(t),t}function xr(t,r,e){let n=this,i;return a;function a(f){let c=n.events.length,g;for(;c--;)if(n.events[c][1].type!=="lineEnding"&&n.events[c][1].type!=="linePrefix"&&n.events[c][1].type!=="content"){g=n.events[c][1].type==="paragraph";break}return!n.parser.lazy[n.now().line]&&(n.interrupt||g)?(t.enter("setextHeadingLine"),i=f,o(f)):e(f)}function o(f){return t.enter("setextHeadingLineSequence"),u(f)}function u(f){return f===i?(t.consume(f),u):(t.exit("setextHeadingLineSequence"),E(f)?L(t,m,"lineSuffix")(f):m(f))}function m(f){return f===null||w(f)?(t.exit("setextHeadingLine"),r(f)):e(f)}}var Pe={tokenize:kr};function kr(t){let r=this,e=t.attempt(ct,n,t.attempt(this.parser.constructs.flowInitial,i,L(t,t.attempt(this.parser.constructs.flow,i,t.attempt(te,i)),"linePrefix")));return e;function n(a){if(a===null){t.consume(a);return}return t.enter("lineEndingBlank"),t.consume(a),t.exit("lineEndingBlank"),r.currentConstruct=void 0,e}function i(a){if(a===null){t.consume(a);return}return t.enter("lineEnding"),t.consume(a),t.exit("lineEnding"),r.currentConstruct=void 0,e}}var ve={resolveAll:Me()},Oe=Ve("string"),_e=Ve("text");function Ve(t){return{resolveAll:Me(t==="text"?br:void 0),tokenize:r};function r(e){let n=this,i=this.parser.constructs[t],a=e.attempt(i,o,u);return o;function o(c){return f(c)?a(c):u(c)}function u(c){if(c===null){e.consume(c);return}return e.enter("data"),e.consume(c),m}function m(c){return f(c)?(e.exit("data"),a(c)):(e.consume(c),m)}function f(c){if(c===null)return!0;let g=i[c],h=-1;if(g)for(;++h<g.length;){let p=g[h];if(!p.previous||p.previous.call(n,n.previous))return!0}return!1}}}function Me(t){return r;function r(e,n){let i=-1,a;for(;++i<=e.length;)a===void 0?e[i]&&e[i][1].type==="data"&&(a=i,i++):(!e[i]||e[i][1].type!=="data")&&(i!==a+2&&(e[a][1].end=e[i-1][1].end,e.splice(a+2,i-a-2),i=a+2),a=void 0);return t?t(e,n):e}}function br(t,r){let e=new lt,n=0;for(;++n<=t.length;)if((n===t.length||t[n][1].type==="lineEnding")&&t[n-1][1].type==="data"){let i=t[n-1][1],a=r.sliceStream(i),o=a.length,u=-1,m=0,f;for(;o--;){let c=a[o];if(typeof c=="string"){for(u=c.length;c.charCodeAt(u-1)===32;)m++,u--;if(u)break;u=-1}else if(c===-2)f=!0,m++;else if(c!==-1){o++;break}}if(r._contentTypeTextTrailing&&n===t.length&&(m=0),m){let c={type:n===t.length||f||m<2?"lineSuffix":"hardBreakTrailing",start:{_bufferIndex:o?u:i.start._bufferIndex+u,_index:i.start._index+o,line:i.end.line,column:i.end.column-m,offset:i.end.offset-m},end:{...i.end}};i.end={...c.start},i.start.offset===i.end.offset?Object.assign(i,c):e.add(n,0,[["enter",c,r],["exit",c,r]])}n++}return e.consume(t),t}var se={};we(se,{attentionMarkers:()=>Tr,contentInitial:()=>yr,disable:()=>Cr,document:()=>wr,flow:()=>Er,flowInitial:()=>Sr,insideSpan:()=>Ir,string:()=>qr,text:()=>Lr});var wr={42:Q,43:Q,45:Q,48:Q,49:Q,50:Q,51:Q,52:Q,53:Q,54:Q,55:Q,56:Q,57:Q,62:Rt},yr={91:ee},Sr={[-2]:zt,[-1]:zt,32:zt},Er={35:re,42:xt,45:[Gt,xt],60:ae,61:Gt,95:xt,96:Ot,126:Ot},qr={38:vt,92:Pt},Lr={[-5]:Bt,[-4]:Bt,[-3]:Bt,33:ue,38:vt,42:Ct,60:[Xt,oe],91:le,92:[ne,Pt],93:dt,95:Ct,96:$t},Ir={null:[Ct,ve]},Tr={null:[42,95]},Cr={null:[]};function He(t,r,e){let n={_bufferIndex:-1,_index:0,line:e&&e.line||1,column:e&&e.column||1,offset:e&&e.offset||0},i={},a=[],o=[],u=[],m=!0,f={attempt:D(B),check:D(v),consume:R,enter:_,exit:x,interrupt:D(v,{interrupt:!0})},c={code:null,containerState:{},defineSkip:b,events:[],now:P,parser:t,previous:null,sliceSerialize:A,sliceStream:z,write:p},g=r.tokenize.call(c,f),h;return r.resolveAll&&a.push(r),c;function p(S){return o=W(o,S),V(),o[o.length-1]!==null?[]:(O(r,0),c.events=yt(a,c.events,c),c.events)}function A(S,C){return zr(z(S),C)}function z(S){return Ar(o,S)}function P(){let{_bufferIndex:S,_index:C,line:I,column:M,offset:U}=n;return{_bufferIndex:S,_index:C,line:I,column:M,offset:U}}function b(S){i[S.line]=S.column,F()}function V(){for(;n._index<o.length;){let S=o[n._index];if(typeof S=="string"){let C=n._index;for(n._bufferIndex<0&&(n._bufferIndex=0);n._index===C&&n._bufferIndex<S.length;)y(S.charCodeAt(n._bufferIndex))}else y(S)}}function y(S){m=void 0,h=S,g=g(S)}function R(S){w(S)?(n.line++,n.column=1,n.offset+=S===-3?2:1,F()):S!==-1&&(n.column++,n.offset++),n._bufferIndex<0?n._index++:(n._bufferIndex++,n._bufferIndex===o[n._index].length&&(n._bufferIndex=-1,n._index++)),c.previous=S,m=!0}function _(S,C){let I=C||{};return I.type=S,I.start=P(),c.events.push(["enter",I,c]),u.push(I),I}function x(S){let C=u.pop();return C.end=P(),c.events.push(["exit",C,c]),C}function B(S,C){O(S,C.from)}function v(S,C){C.restore()}function D(S,C){return I;function I(M,U,tt){let nt,l,$,rt;return Array.isArray(M)?J(M):"tokenize"in M?J([M]):s(M);function s(G){return Et;function Et(it){let ht=it!==null&&G[it],kt=it!==null&&G.null,Qt=[...Array.isArray(ht)?ht:ht?[ht]:[],...Array.isArray(kt)?kt:kt?[kt]:[]];return J(Qt)(it)}}function J(G){return nt=G,l=0,G.length===0?tt:mt(G[l])}function mt(G){return Et;function Et(it){return rt=j(),$=G,G.partial||(c.currentConstruct=G),G.name&&c.parser.constructs.disable.null.includes(G.name)?Ft(it):G.tokenize.call(C?Object.assign(Object.create(c),C):c,f,jt,Ft)(it)}}function jt(G){return m=!0,S($,rt),U}function Ft(G){return m=!0,rt.restore(),++l<nt.length?mt(nt[l]):tt}}}function O(S,C){S.resolveAll&&!a.includes(S)&&a.push(S),S.resolve&&Z(c.events,C,c.events.length-C,S.resolve(c.events.slice(C),c)),S.resolveTo&&(c.events=S.resolveTo(c.events,c))}function j(){let S=P(),C=c.previous,I=c.currentConstruct,M=c.events.length,U=Array.from(u);return{from:M,restore:tt};function tt(){n=S,c.previous=C,c.currentConstruct=I,c.events.length=M,u=U,F()}}function F(){n.line in i&&n.column<2&&(n.column=i[n.line],n.offset+=i[n.line]-1)}}function Ar(t,r){let e=r.start._index,n=r.start._bufferIndex,i=r.end._index,a=r.end._bufferIndex,o;if(e===i)o=[t[e].slice(n,a)];else{if(o=t.slice(e,i),n>-1){let u=o[0];typeof u=="string"?o[0]=u.slice(n):o.shift()}a>0&&o.push(t[i].slice(0,a))}return o}function zr(t,r){let e=-1,n=[],i;for(;++e<t.length;){let a=t[e],o;if(typeof a=="string")o=a;else switch(a){case-5:{o="\r";break}case-4:{o=`
`;break}case-3:{o=`\r
`;break}case-2:{o=r?" ":"	";break}case-1:{if(!r&&i)continue;o=" ";break}default:o=String.fromCharCode(a)}i=a===-2,n.push(o)}return n.join("")}function ce(t){let n={constructs:qe([se,...(t||{}).extensions||[]]),content:i(ze),defined:[],document:i(Fe),flow:i(Pe),lazy:{},string:i(Oe),text:i(_e)};return n;function i(a){return o;function o(u){return He(n,a,u)}}}function pe(t){for(;!Vt(t););return t}var Ue=/[\0\t\n\r]/g;function me(){let t=1,r="",e=!0,n;return i;function i(a,o,u){a=r+(typeof a=="string"?a.toString():new TextDecoder(o||void 0).decode(a));let m=[],f=0;for(r="",e&&(a.charCodeAt(0)===65279&&f++,e=void 0);f<a.length;){Ue.lastIndex=f;let c=Ue.exec(a),g=c&&c.index!==void 0?c.index:a.length,h=a.charCodeAt(g);if(!c){r=a.slice(f);break}if(h===10&&f===g&&n)m.push(-3),n=void 0;else switch(n&&(m.push(-5),n=void 0),f<g&&(m.push(a.slice(f,g)),t+=g-f),h){case 0:{m.push(65533),t++;break}case 9:{let p=Math.ceil(t/4)*4;for(m.push(-2);t++<p;)m.push(-1);break}case 10:{m.push(-4),t=1;break}default:n=!0,t=1}f=g+1}return u&&(n&&m.push(-5),r&&m.push(r),m.push(null)),m}}var Dr=/\\([!-/:-@[-`{-~])|&(#(?:\d{1,7}|x[\da-f]{1,6})|[\da-z]{1,31});/gi;function Ge(t){return t.replace(Dr,Br)}function Br(t,r,e){if(r)return r;if(e.charCodeAt(0)===35){let i=e.charCodeAt(1),a=i===120||i===88;return Nt(e.slice(a?2:1),a?16:10)}return wt(e)||t}function St(t){return!t||typeof t!="object"?"":"position"in t||"type"in t?je(t.position):"start"in t||"end"in t?je(t):"line"in t||"column"in t?he(t):""}function he(t){return Qe(t&&t.line)+":"+Qe(t&&t.column)}function je(t){return he(t&&t.start)+"-"+he(t&&t.end)}function Qe(t){return t&&typeof t=="number"?t:1}var Ye={}.hasOwnProperty;function fe(t,r,e){return r&&typeof r=="object"&&(e=r,r=void 0),Fr(e)(pe(ce(e).document().write(me()(t,r,!0))))}function Fr(t){let r={transforms:[],canContainEols:["emphasis","fragment","heading","paragraph","strong"],enter:{autolink:a(ke),autolinkProtocol:D,autolinkEmail:D,atxHeading:a(ge),blockQuote:a(it),characterEscape:D,characterReference:D,codeFenced:a(ht),codeFencedFenceInfo:o,codeFencedFenceMeta:o,codeIndented:a(ht,o),codeText:a(kt,o),codeTextData:D,data:D,codeFlowValue:D,definition:a(Qt),definitionDestinationString:o,definitionLabelString:o,definitionTitleString:o,emphasis:a(Je),hardBreakEscape:a(de),hardBreakTrailing:a(de),htmlFlow:a(xe,o),htmlFlowData:D,htmlText:a(xe,o),htmlTextData:D,image:a(Ke),label:o,link:a(ke),listItem:a(Xe),listItemValue:h,listOrdered:a(be,g),listUnordered:a(be),paragraph:a($e),reference:s,referenceString:o,resourceDestinationString:o,resourceTitleString:o,setextHeading:a(ge),strong:a(tn),thematicBreak:a(nn)},exit:{atxHeading:m(),atxHeadingSequence:_,autolink:m(),autolinkEmail:Et,autolinkProtocol:G,blockQuote:m(),characterEscapeValue:O,characterReferenceMarkerHexadecimal:mt,characterReferenceMarkerNumeric:mt,characterReferenceValue:jt,characterReference:Ft,codeFenced:m(P),codeFencedFence:z,codeFencedFenceInfo:p,codeFencedFenceMeta:A,codeFlowValue:O,codeIndented:m(b),codeText:m(I),codeTextData:O,data:O,definition:m(),definitionDestinationString:R,definitionLabelString:V,definitionTitleString:y,emphasis:m(),hardBreakEscape:m(F),hardBreakTrailing:m(F),htmlFlow:m(S),htmlFlowData:O,htmlText:m(C),htmlTextData:O,image:m(U),label:nt,labelText:tt,lineEnding:j,link:m(M),listItem:m(),listOrdered:m(),listUnordered:m(),paragraph:m(),referenceString:J,resourceDestinationString:l,resourceTitleString:$,resource:rt,setextHeading:m(v),setextHeadingLineSequence:B,setextHeadingText:x,strong:m(),thematicBreak:m()}};Ze(r,(t||{}).mdastExtensions||[]);let e={};return n;function n(d){let k={type:"root",children:[]},q={stack:[k],tokenStack:[],config:r,enter:u,exit:f,buffer:o,resume:c,data:e},T=[],N=-1;for(;++N<d.length;)if(d[N][1].type==="listOrdered"||d[N][1].type==="listUnordered")if(d[N][0]==="enter")T.push(N);else{let et=T.pop();N=i(d,et,N)}for(N=-1;++N<d.length;){let et=r[d[N][0]];Ye.call(et,d[N][1].type)&&et[d[N][1].type].call(Object.assign({sliceSerialize:d[N][2].sliceSerialize},q),d[N][1])}if(q.tokenStack.length>0){let et=q.tokenStack[q.tokenStack.length-1];(et[1]||We).call(q,void 0,et[0])}for(k.position={start:pt(d.length>0?d[0][1].start:{line:1,column:1,offset:0}),end:pt(d.length>0?d[d.length-2][1].end:{line:1,column:1,offset:0})},N=-1;++N<r.transforms.length;)k=r.transforms[N](k)||k;return k}function i(d,k,q){let T=k-1,N=-1,et=!1,ft,at,qt,Lt;for(;++T<=q;){let K=d[T];switch(K[1].type){case"listUnordered":case"listOrdered":case"blockQuote":{K[0]==="enter"?N++:N--,Lt=void 0;break}case"lineEndingBlank":{K[0]==="enter"&&(ft&&!Lt&&!N&&!qt&&(qt=T),Lt=void 0);break}case"linePrefix":case"listItemValue":case"listItemMarker":case"listItemPrefix":case"listItemPrefixWhitespace":break;default:Lt=void 0}if(!N&&K[0]==="enter"&&K[1].type==="listItemPrefix"||N===-1&&K[0]==="exit"&&(K[1].type==="listUnordered"||K[1].type==="listOrdered")){if(ft){let bt=T;for(at=void 0;bt--;){let ot=d[bt];if(ot[1].type==="lineEnding"||ot[1].type==="lineEndingBlank"){if(ot[0]==="exit")continue;at&&(d[at][1].type="lineEndingBlank",et=!0),ot[1].type="lineEnding",at=bt}else if(!(ot[1].type==="linePrefix"||ot[1].type==="blockQuotePrefix"||ot[1].type==="blockQuotePrefixWhitespace"||ot[1].type==="blockQuoteMarker"||ot[1].type==="listItemIndent"))break}qt&&(!at||qt<at)&&(ft._spread=!0),ft.end=Object.assign({},at?d[at][1].start:K[1].end),d.splice(at||T,0,["exit",ft,K[2]]),T++,q++}if(K[1].type==="listItemPrefix"){let bt={type:"listItem",_spread:!1,start:Object.assign({},K[1].start),end:void 0};ft=bt,d.splice(T,0,["enter",bt,K[2]]),T++,q++,qt=void 0,Lt=!0}}}return d[k][1]._spread=et,q}function a(d,k){return q;function q(T){u.call(this,d(T),T),k&&k.call(this,T)}}function o(){this.stack.push({type:"fragment",children:[]})}function u(d,k,q){this.stack[this.stack.length-1].children.push(d),this.stack.push(d),this.tokenStack.push([k,q||void 0]),d.position={start:pt(k.start),end:void 0}}function m(d){return k;function k(q){d&&d.call(this,q),f.call(this,q)}}function f(d,k){let q=this.stack.pop(),T=this.tokenStack.pop();if(T)T[0].type!==d.type&&(k?k.call(this,d,T[0]):(T[1]||We).call(this,d,T[0]));else throw new Error("Cannot close `"+d.type+"` ("+St({start:d.start,end:d.end})+"): it’s not open");q.position.end=pt(d.end)}function c(){return Yt(this.stack.pop())}function g(){this.data.expectingFirstListItemValue=!0}function h(d){if(this.data.expectingFirstListItemValue){let k=this.stack[this.stack.length-2];k.start=Number.parseInt(this.sliceSerialize(d),10),this.data.expectingFirstListItemValue=void 0}}function p(){let d=this.resume(),k=this.stack[this.stack.length-1];k.lang=d}function A(){let d=this.resume(),k=this.stack[this.stack.length-1];k.meta=d}function z(){this.data.flowCodeInside||(this.buffer(),this.data.flowCodeInside=!0)}function P(){let d=this.resume(),k=this.stack[this.stack.length-1];k.value=d.replace(/^(\r?\n|\r)|(\r?\n|\r)$/g,""),this.data.flowCodeInside=void 0}function b(){let d=this.resume(),k=this.stack[this.stack.length-1];k.value=d.replace(/(\r?\n|\r)$/g,"")}function V(d){let k=this.resume(),q=this.stack[this.stack.length-1];q.label=k,q.identifier=ut(this.sliceSerialize(d)).toLowerCase()}function y(){let d=this.resume(),k=this.stack[this.stack.length-1];k.title=d}function R(){let d=this.resume(),k=this.stack[this.stack.length-1];k.url=d}function _(d){let k=this.stack[this.stack.length-1];if(!k.depth){let q=this.sliceSerialize(d).length;k.depth=q}}function x(){this.data.setextHeadingSlurpLineEnding=!0}function B(d){let k=this.stack[this.stack.length-1];k.depth=this.sliceSerialize(d).codePointAt(0)===61?1:2}function v(){this.data.setextHeadingSlurpLineEnding=void 0}function D(d){let q=this.stack[this.stack.length-1].children,T=q[q.length-1];(!T||T.type!=="text")&&(T=en(),T.position={start:pt(d.start),end:void 0},q.push(T)),this.stack.push(T)}function O(d){let k=this.stack.pop();k.value+=this.sliceSerialize(d),k.position.end=pt(d.end)}function j(d){let k=this.stack[this.stack.length-1];if(this.data.atHardBreak){let q=k.children[k.children.length-1];q.position.end=pt(d.end),this.data.atHardBreak=void 0;return}!this.data.setextHeadingSlurpLineEnding&&r.canContainEols.includes(k.type)&&(D.call(this,d),O.call(this,d))}function F(){this.data.atHardBreak=!0}function S(){let d=this.resume(),k=this.stack[this.stack.length-1];k.value=d}function C(){let d=this.resume(),k=this.stack[this.stack.length-1];k.value=d}function I(){let d=this.resume(),k=this.stack[this.stack.length-1];k.value=d}function M(){let d=this.stack[this.stack.length-1];if(this.data.inReference){let k=this.data.referenceType||"shortcut";d.type+="Reference",d.referenceType=k,delete d.url,delete d.title}else delete d.identifier,delete d.label;this.data.referenceType=void 0}function U(){let d=this.stack[this.stack.length-1];if(this.data.inReference){let k=this.data.referenceType||"shortcut";d.type+="Reference",d.referenceType=k,delete d.url,delete d.title}else delete d.identifier,delete d.label;this.data.referenceType=void 0}function tt(d){let k=this.sliceSerialize(d),q=this.stack[this.stack.length-2];q.label=Ge(k),q.identifier=ut(k).toLowerCase()}function nt(){let d=this.stack[this.stack.length-1],k=this.resume(),q=this.stack[this.stack.length-1];if(this.data.inReference=!0,q.type==="link"){let T=d.children;q.children=T}else q.alt=k}function l(){let d=this.resume(),k=this.stack[this.stack.length-1];k.url=d}function $(){let d=this.resume(),k=this.stack[this.stack.length-1];k.title=d}function rt(){this.data.inReference=void 0}function s(){this.data.referenceType="collapsed"}function J(d){let k=this.resume(),q=this.stack[this.stack.length-1];q.label=k,q.identifier=ut(this.sliceSerialize(d)).toLowerCase(),this.data.referenceType="full"}function mt(d){this.data.characterReferenceType=d.type}function jt(d){let k=this.sliceSerialize(d),q=this.data.characterReferenceType,T;q?(T=Nt(k,q==="characterReferenceMarkerNumeric"?10:16),this.data.characterReferenceType=void 0):T=wt(k);let N=this.stack[this.stack.length-1];N.value+=T}function Ft(d){let k=this.stack.pop();k.position.end=pt(d.end)}function G(d){O.call(this,d);let k=this.stack[this.stack.length-1];k.url=this.sliceSerialize(d)}function Et(d){O.call(this,d);let k=this.stack[this.stack.length-1];k.url="mailto:"+this.sliceSerialize(d)}function it(){return{type:"blockquote",children:[]}}function ht(){return{type:"code",lang:null,meta:null,value:""}}function kt(){return{type:"inlineCode",value:""}}function Qt(){return{type:"definition",identifier:"",label:null,title:null,url:""}}function Je(){return{type:"emphasis",children:[]}}function ge(){return{type:"heading",depth:0,children:[]}}function de(){return{type:"break"}}function xe(){return{type:"html",value:""}}function Ke(){return{type:"image",title:null,url:"",alt:null}}function ke(){return{type:"link",title:null,url:"",children:[]}}function be(d){return{type:"list",ordered:d.type==="listOrdered",start:null,spread:d._spread,children:[]}}function Xe(d){return{type:"listItem",spread:d._spread,checked:null,children:[]}}function $e(){return{type:"paragraph",children:[]}}function tn(){return{type:"strong",children:[]}}function en(){return{type:"text",value:""}}function nn(){return{type:"thematicBreak"}}}function pt(t){return{line:t.line,column:t.column,offset:t.offset}}function Ze(t,r){let e=-1;for(;++e<r.length;){let n=r[e];Array.isArray(n)?Ze(t,n):Nr(t,n)}}function Nr(t,r){let e;for(e in r)if(Ye.call(r,e))switch(e){case"canContainEols":{let n=r[e];n&&t[e].push(...n);break}case"transforms":{let n=r[e];n&&t[e].push(...n);break}case"enter":case"exit":{let n=r[e];n&&Object.assign(t[e],n);break}}}function We(t,r){throw t?new Error("Cannot close `"+t.type+"` ("+St({start:t.start,end:t.end})+"): a different token (`"+r.type+"`, "+St({start:r.start,end:r.end})+") is open"):new Error("Cannot close document, a token (`"+r.type+"`, "+St({start:r.start,end:r.end})+") is still open")}return ln(Rr);})();
// END generated Linear Markdown parser

/** References in visible prose. Use the host's Markdown grammar for links and code. */
export function linearMessageReferences(content) {
  if (typeof content !== "string" || content.length > 100_000 || !/-\d/.test(content)) return [];
  const tree = LinearMarkdown.fromMarkdown(content);
  const definitions = new Map();
  const pending = [tree];
  while (pending.length) {
    const node = pending.pop();
    if (node.type === "definition" && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    if (node.children) for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]);
  }
  const references = new Map();
  const add = ref => { if (ref) references.set(JSON.stringify([ref.id, ref.workspace]), ref); };
  function scanText(text) {
    // Consume entire URL tokens so a foreign URL or a Linear title slug cannot
    // contribute its own bare issue key.
    const tokens = /(?:\b[a-z][a-z\d+.-]{0,31}:\/\/|\/\/|\b[a-z\d-][a-z\d.-]{0,251}\.[a-z]{2,63}\/)[^\s<>`"\[\]|]+|\b[a-z][a-z\d]+-\d+\b/gi;
    for (const match of text.matchAll(tokens)) {
      const token = match[0];
      if (token.includes("/")) {
        add(linearIssueReferenceFromUrl(token.replace(/[).,;:!?]+$/, "")));
      } else {
        // el-linear excludes lowercase suffixes of compounds such as "add-oauth-2".
        if (token !== token.toUpperCase() && /\w-$/.test(text.slice(Math.max(0, match.index - 2), match.index))) continue;
        add({ id: token.toUpperCase(), workspace: null });
      }
    }
  }
  function visit(node, depth) {
    if (depth > 100) return;
    if (node.type === "link" || node.type === "linkReference") {
      if (content[node.position.start.offset] !== "<") add(linearIssueReferenceFromUrl(node.url ?? definitions.get(node.identifier)));
      return;
    }
    if (!node.children) return;
    // Buzz pairs spoiler delimiters in text siblings. A labeled link or formatted
    // phrase between two delimiters is hidden along with the surrounding text.
    const delimiters = [];
    for (const child of node.children) {
      if (child.type !== "text") continue;
      const start = child.position.start.offset;
      const raw = content.slice(start, child.position.end.offset);
      for (const match of raw.matchAll(/\\[\s\S]|\|\|/g)) {
        if (match[0] === "||") delimiters.push(start + match.index);
      }
    }
    if (delimiters.length % 2) delimiters.pop();
    let next = 0;
    for (const child of node.children) {
      let start = child.position.start.offset;
      const end = child.position.end.offset;
      if (child.type === "text") {
        if (!delimiters.length) { scanText(child.value); continue; }
        while (next < delimiters.length && delimiters[next] < end) {
          if (next % 2 === 0) scanText(content.slice(start, delimiters[next]));
          start = delimiters[next++] + 2;
        }
        if (next % 2 === 0) scanText(content.slice(start, end));
      } else if (next % 2 === 0) {
        visit(child, depth + 1);
      }
    }
  }
  visit(tree, 0);
  return [...references.values()];
}

/**
 * Plugin-owned deep links accept a single canonical issue identifier, and optionally in: "panel" (the
 * "For you" sidebar card) to open it in the side panel beside the issues rather than as a full page.
 */
export function linearIssueRoute(params) {
  if (!params || typeof params !== "object" || Array.isArray(params) ||
    Object.keys(params).some((key) => key !== "issue" && key !== "in") ||
    (params.in !== undefined && params.in !== "panel") ||
    typeof params.issue !== "string" || !/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(params.issue)) return null;
  return { issue: params.issue.toUpperCase(), ...(params.in === "panel" ? { panel: true } : {}) };
}

const eventTags = (event, name) => event.tags.filter((tag) => tag[0] === name);
const eventTag = (event, name) => eventTags(event, name)[0]?.[1] ?? null;

function contentReferencesIssue(content, issue) {
  if (content.includes(issue.url)) return true;
  const identifier = issue.identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9])${identifier}(?![A-Za-z0-9])`, "i").test(content);
}

async function readyChannelList(channels) {
  channels.ensureList();
  const current = channels.list();
  if (current.status === "ready") return current;
  if (current.status === "error" || current.status === "unavailable") {
    throw new Error("Buzz channels are unavailable. Reopen this issue after the channel list recovers.");
  }
  return new Promise((resolve, reject) => {
    let release = () => {};
    let finished = false;
    const timer = setTimeout(() => finish(new Error("Buzz channels are still loading. Reopen this issue to retry.")), 10_000);
    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      release();
      if (error) reject(error); else resolve(result);
    }
    function check() {
      const next = channels.list();
      if (next.status === "ready") finish(null, next);
      else if (next.status === "error" || next.status === "unavailable") {
        finish(new Error("Buzz channels are unavailable. Reopen this issue after the channel list recovers."));
      }
    }
    release = channels.subscribeList(check);
    if (finished) release();
    else check(); // Close the race between the first snapshot and subscription.
  });
}

/** Exact signed Linear associations only; never infer work from similar titles. */
export async function readIssueWork(session, issue) {
  if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(issue.identifier ?? "") ||
    issueIdFromUrl(issue.url) !== issue.identifier.toUpperCase()) {
    throw new Error("The Linear issue has no valid canonical URL and identifier.");
  }
  const channelList = await readyChannelList(session.channels);
  const channels = channelList.channels;
  const searched = channels.slice(0, 25);
  const filters = [
    { kinds: [1618], "#r": [issue.url], limit: 50 },
    ...searched.map((channel) => ({
      kinds: [9, 40002], "#h": [channel.id], search: issue.identifier, limit: 20,
    })),
  ];
  // The relay rejects mixed search/non-search requests. Stock Buzz also
  // accepts at most four filters per read. Keep the exact URL read separate
  // from bounded channel searches; never broaden their visibility constraints.
  const events = [...await session.read([filters[0]], { fresh: true })];
  for (let offset = 1; offset < filters.length; offset += 4) {
    events.push(...await session.read(filters.slice(offset, offset + 4), { fresh: true }));
  }
  // Full-text indexing does not reliably index identifiers inside URLs. Read
  // a bounded recent window as well, then apply the same exact-match predicate.
  const recentFilters = searched.map((channel) => ({
    kinds: [9, 40002], "#h": [channel.id], limit: 50,
  }));
  for (let offset = 0; offset < recentFilters.length; offset += 4) {
    events.push(...await session.read(recentFilters.slice(offset, offset + 4), { fresh: true }));
  }
  const channelIds = new Set(channels.map((channel) => channel.id));
  const reviews = [];
  const messages = [];
  for (const event of events) {
    if (event.kind === 1618) {
      if (!eventTags(event, "r").some((tag) => tag[1] === issue.url)) continue;
      const channelId = eventTag(event, "h");
      if (!channelIds.has(channelId)) continue;
      reviews.push({
        id: event.id,
        channelId,
        title: eventTag(event, "subject") || event.content.split("\n")[0] || "Buzz review",
        conversationId: eventTags(event, "e").find((tag) => tag[3] === "buzz-session")?.[1] ?? null,
      });
    } else if ([9, 40002].includes(event.kind)) {
      const channelId = eventTag(event, "h");
      if (!channelIds.has(channelId) ||
        !contentReferencesIssue(event.content, issue)) continue;
      messages.push({
        id: event.id,
        channelId,
        threadRootId: eventTags(event, "e").find((tag) => tag[3] === "root")?.[1] ?? null,
        directLink: event.content.includes(issue.url),
        content: event.content.slice(0, 500),
        createdAt: event.created_at,
      });
    }
  }
  const unique = (items) => [...new Map(items.map((item) => [item.id, item])).values()];
  return {
    reviews: unique(reviews),
    messages: unique(messages).sort((a, b) => Number(b.directLink) - Number(a.directLink) || b.createdAt - a.createdAt),
    channelsSearched: searched.length,
    truncated: channels.length > searched.length || channelList.coverage === "partial",
  };
}

function readKey() {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function writeKey(value) {
  if (value) localStorage.setItem(KEY_STORAGE, value);
  else localStorage.removeItem(KEY_STORAGE);
}

/** Serialize native requests so each response is bound to its originating call. */
function createNativeClient(host, processId, label) {
  let process = null;
  let closed = false;
  let buffered = "";
  let sequence = 0;
  let queue = Promise.resolve();
  const pending = new Map();

  function fail(error, kill = false) {
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    pending.clear();
    if (kill && process) {
      const old = process;
      process = null;
      void Promise.resolve(old.kill()).catch(() => {});
    }
  }

  async function start() {
    if (closed) throw new Error(`${label} closed.`);
    if (process) return process;
    if (typeof host.spawn !== "function") throw new Error(`${label} is unavailable.`);
    buffered = "";
    const started = await host.spawn(processId, {
      onStdout(chunk) {
        buffered += chunk;
        if (buffered.length > 16 * 1024 * 1024) {
          fail(new Error(`${label} returned an oversized response.`), true);
          return;
        }
        let newline = buffered.indexOf("\n");
        while (newline >= 0) {
          const line = buffered.slice(0, newline);
          buffered = buffered.slice(newline + 1);
          newline = buffered.indexOf("\n");
          if (!line) continue;
          let message;
          try {
            message = JSON.parse(line);
          } catch {
            fail(new Error(`${label} returned an invalid response.`), true);
            return;
          }
          const request = pending.get(message.id);
          if (!request) continue;
          pending.delete(message.id);
          clearTimeout(request.timer);
          if (message.ok) request.resolve(message.result);
          else request.reject(new Error(message.error || `${label} request failed.`));
        }
      },
      onStderr() {
        // The helper protocol carries actionable errors on stdout. Never log
        // stderr here: a native/library diagnostic must not enter chat logs.
      },
    });
    if (closed) {
      void started.kill().catch(() => {});
      throw new Error(`${label} closed.`);
    }
    process = started;
    void started.exited.then(
      () => {
        if (process !== started) return;
        process = null;
        fail(new Error(`${label} stopped. Start it again from the Linear page.`));
      },
      () => {
        if (process !== started) return;
        process = null;
        fail(new Error(`${label} stopped. Start it again from the Linear page.`));
      },
    );
    return started;
  }

  function call(operation, value = {}) {
    const run = async () => {
      const active = await start();
      const id = `linear-${++sequence}`;
      const result = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          fail(new Error(`${label} timed out.`), true);
        }, 35_000);
        pending.set(id, { resolve, reject, timer });
        try {
          Promise.resolve(active.write(`${JSON.stringify({ id, op: operation, ...value })}\n`)).catch(() => {
            fail(new Error(`${label} input failed.`), true);
          });
        } catch (error) {
          clearTimeout(timer);
          pending.delete(id);
          reject(error);
        }
      });
      return result;
    };
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  }

  return {
    call,
    close() {
      closed = true;
      fail(new Error(`${label} closed.`), true);
    },
  };
}

export function createKeychainClient(host) {
  const client = createNativeClient(host, "linear-credentials", "Keychain helper");
  return {
    status: () => client.call("status"),
    save: (token) => client.call("set", { token }),
    remove: () => client.call("delete"),
    graphql: (body) => client.call("graphql", body),
    close: client.close,
  };
}

/** One GraphQL read. Resolves to `data`, or throws an Error a person can read. */
export async function linearQuery(host, key, query, variables) {
  if (!key) throw new Error("Add your Linear API key first.");
  let response;
  try {
    response = await host.request({
      url: API,
      method: "POST",
      headers: { Authorization: key, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: variables ?? {} }),
    });
  } catch {
    throw new Error("Could not reach Linear. Check your connection and try again.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error("Linear refused this API key. Check it and save it again.");
  }
  let payload;
  try {
    payload = JSON.parse(response.body);
  } catch {
    throw new Error(`Linear returned an unreadable response (HTTP ${response.status}).`);
  }
  if (payload.errors?.length) {
    throw new Error(`Linear: ${payload.errors[0].message}`);
  }
  if (response.status < 200 || response.status >= 300 || !payload.data) {
    throw new Error(`Linear request failed (HTTP ${response.status}).`);
  }
  return payload.data;
}

const pageStyle = {
  fontSize: "13px",
  lineHeight: 1.5,
  boxSizing: "border-box",
  color: "var(--neutral-12)",
  minHeight: 0,
  height: "100%",
  overflow: "auto",
};

const styles = {
  page: {
    ...pageStyle,
    display: "flex",
    flexDirection: "column",
    gap: "var(--space-3, 12px)",
    padding: "24px",
  },
  row: { display: "flex", gap: "var(--space-2, 8px)", alignItems: "center", flexWrap: "wrap" },
  input: {
    flex: "1 1 12rem",
    minWidth: 0,
    padding: "0.375rem 0.5rem",
    color: "var(--neutral-12)",
    background: "var(--neutral-2)",
    border: "1px solid var(--border)",
    borderRadius: 0,
    font: "inherit",
    minHeight: "36px",
    boxSizing: "border-box",
  },
  button: {
    padding: "0.375rem 0.75rem",
    color: "var(--neutral-12)",
    background: "var(--neutral-raised)",
    border: "1px solid var(--border)",
    borderRadius: 0,
    font: "inherit",
    minHeight: "36px",
    cursor: "pointer",
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  subtle: { color: "var(--neutral-11)" },
  meta: { color: "var(--neutral-11)", fontSize: "12px", margin: 0 },
  body: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0, lineHeight: 1.7, maxWidth: "72ch" },
  comment: {
    padding: "16px 0",
    borderTop: "1px solid var(--border)",
  },
  board: {
    display: "flex",
    flex: "1 1 0",
    minHeight: "14rem",
    minWidth: 0,
    overflowX: "auto",
    overflowY: "hidden",
    alignItems: "stretch",
    gap: "var(--space-3, 12px)",
    paddingBottom: "var(--space-3, 12px)",
  },
  column: {
    flex: "1 0 clamp(15rem, 22%, 19rem)",
    alignSelf: "stretch",
    boxSizing: "border-box",
    minHeight: "14rem",
    padding: "var(--space-2, 8px)",
    background: "transparent",
    border: 0,
    borderRadius: 0,
  },
  columnTitle: { margin: "0 0 12px", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 },
  card: {
    position: "relative",
    display: "grid",
    gap: "var(--space-2, 8px)",
    marginBottom: "var(--space-2, 8px)",
    padding: "12px",
    color: "var(--neutral-12)",
    background: "var(--neutral-raised)",
    border: "1px solid var(--border)",
    borderRadius: 0,
  },
  cardButton: {
    padding: 0,
    textAlign: "left",
    color: "inherit",
    background: "transparent",
    border: 0,
    font: "inherit",
    cursor: "pointer",
  },
  cardTitle: { display: "block", marginTop: "4px", paddingRight: "16px", lineHeight: 1.45 },
};

const boardSelectStyle = { ...styles.input, width: "100%", fontSize: "12px", cursor: "pointer" };

/**
 * Container widths (rem) at which Journey may lay its stages side by side. relayMinWidth picks the
 * smallest that fits every label on one line (about .5rem per character at 12px plus the marker gap);
 * "none" keeps it vertical, as with ten states such as "Image Production".
 */
const RELAY_WIDTHS = [24, 32, 40, 48, 56, 64, 72, 80];
export function relayMinWidth(stages) {
  const longest = Math.max(0, ...stages.map((stage) => String(stage.label ?? "").length));
  const needed = stages.length * Math.max(4.5, longest * 0.5 + 1.25);
  return RELAY_WIDTHS.find((width) => width >= needed) ?? "none";
}

const LINEAR_CSS = `
a[data-el-linear-preview] {
  display:grid; gap:.25rem; box-sizing:border-box; width:fit-content; max-width:min(100%,36rem);
  padding:.625rem .875rem; margin-block:.125rem; border:1px solid var(--border);
  border-inline-start:3px solid var(--accent-8,var(--border)); background:var(--neutral-raised,var(--neutral-2));
  color:var(--neutral-12); text-decoration:none; overflow-wrap:anywhere;
  font:400 .875rem/1.35 var(--font-inter,Inter,system-ui,sans-serif);
}
a[data-el-linear-preview]:hover { background:var(--neutral-3); text-decoration:none; }
a[data-el-linear-preview]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
a[data-el-linear-preview] small { font-size:.75rem; color:var(--neutral-11); }
a[data-el-linear-preview] strong { font-weight:600; }
a[data-el-linear-preview] .el-preview-heading { display:flex; align-items:center; flex-wrap:wrap; gap:.375rem .625rem; }

[data-el-linear] button, [data-el-linear] input, [data-el-linear] select { transition: background-color 120ms ease, border-color 120ms ease; }
[data-el-linear] button:hover:not(:disabled) { background: var(--neutral-4) !important; }
[data-el-linear] :is(button,input,select,textarea):focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px; }
[data-el-linear] :disabled { opacity: .5; cursor: default !important; }
[data-el-linear] input::placeholder { color: var(--neutral-11); }
[data-el-linear] input { caret-color: var(--accent-11); }
[data-el-linear] ::selection { background: var(--accent-overlay); }
[data-el-linear] { scrollbar-color: var(--neutral-7) transparent; }
[data-el-linear] .el-segments { display: inline-flex; gap: 0; padding: 2px; border: 1px solid var(--border); border-radius: 7px; background: var(--neutral-2); }
[data-el-linear] .el-segments button { border: 0 !important; background: transparent !important; min-width: 64px; }
[data-el-linear] .el-segments button[aria-pressed=true] { background: var(--neutral-5) !important; color: var(--neutral-12) !important; font-weight: 600; }
[data-el-linear] .el-credentials { font-size: 12px; color: var(--neutral-11); }
[data-el-linear] .el-credentials summary { cursor: pointer; width: fit-content; }
[data-el-linear] .el-credentials > div { padding-top: 8px; }
[data-el-linear] { container-type:inline-size; }
/* The Linear page and Buzz's panel workspace beside it (LinearPage). The page keeps its own scroller;
 * the panel's width comes from Buzz's split (--secondary-panel-width). Narrow panes: the panel covers the list. */
.el-linear-split { position:relative; display:grid; grid-template-columns:minmax(0,1fr) auto; height:100%; min-height:0; min-width:0; container:el-linear-split / inline-size; }
.el-linear-split > [data-el-linear] { min-height:0; }
.el-issue-panel { position:relative; display:grid; grid-auto-rows:minmax(0,1fr); box-sizing:border-box; width:max(18.75rem, var(--secondary-panel-width, 27.5rem)); min-width:0; min-height:0; border-inline-start:1px solid var(--border); }
/* In the panel: one column, properties and links first, then description, comments, Journey, planning, Buzz work. */
.el-issue-panel [data-el-linear] .el-detail-layout { grid-template-columns:minmax(0,1fr) !important; }
.el-issue-panel [data-el-linear] .el-detail-side { display:contents; }
.el-issue-panel [data-el-linear] :is(.el-properties,.el-detail-links) { order:-1; }
.el-issue-panel [data-el-linear] .el-properties { border-top:0; padding-top:0; margin-top:0; }
.el-issue-panel [data-linear-view=detail] { height:100%; overflow:auto; box-sizing:border-box; padding:var(--space-panel-inset, 16px) !important; }
@container el-linear-split (max-width:48rem) {
  .el-issue-panel { position:absolute; inset:0; width:auto; z-index:2; border:0; background:var(--surface-panel, var(--background)); }
  .el-issue-panel > [data-panel-resize] { display:none; }
}
[data-el-linear][data-linear-view=board]:has(> .el-browse-results) { grid-template-rows:auto minmax(0, 1fr); }
[data-el-linear] .el-browse-results { display:flex; flex-direction:column; gap:var(--space-3, 12px); }
[data-el-linear] h1:not([data-el-page-title]) { font-size:1.5rem !important; font-weight:600; line-height:1.3; letter-spacing:-.02em; }
[data-el-linear] h2:not([data-el-section-title]) { font-size:1rem !important; font-weight:600; }
[data-el-linear] .el-back { display:inline-flex; align-items:center; gap:.5rem; min-height:32px; padding:.25rem .375rem; margin-left:-.375rem; border:0; background:transparent; color:var(--neutral-11); font:inherit; font-size:.8125rem; font-weight:500; cursor:pointer; }
[data-el-linear] .el-back:hover { color:var(--neutral-12); }
[data-el-linear] .el-copy-link { font-size:.8125rem !important; background:transparent !important; }
[data-el-linear] .el-primary { background:var(--accent-9) !important; color:var(--accent-contrast) !important; border-color:transparent !important; font-weight:600; }
[data-el-linear] .el-primary:hover:not(:disabled) { background:var(--accent-10) !important; }
[data-el-linear] .el-danger { color:var(--red-11,#f4a6b5); }
[data-el-linear] .el-search { margin-top:8px; }
[data-el-linear] .el-toolbar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin:4px 0 8px; }
[data-el-linear] .el-section-title { display:flex; align-items:center; gap:8px; margin:8px 0 0; }
[data-el-linear] .el-count { font-size:11px; font-weight:500; padding:1px 6px; border-radius:6px; background:var(--neutral-4); color:var(--neutral-11); font-variant-numeric:tabular-nums; }
[data-el-linear] .el-list-head { display:grid; width:100%; box-sizing:border-box; grid-template-columns:88px minmax(0,1fr) 136px; gap:8px; padding:8px 10px; border-bottom:1px solid var(--border); color:var(--neutral-11); font-size:11px; }
:root [data-el-linear] button.el-issue-row { display:grid; grid-template-columns:88px minmax(0,1fr) 136px; gap:8px; align-items:start; width:100%; min-height:48px; padding:12px 10px; border:0; border-bottom:1px solid var(--border); border-radius:0 !important; background:transparent; color:inherit; font:inherit; text-align:start; cursor:pointer; }
[data-el-linear] .el-issue-title { font-weight:500; overflow-wrap:anywhere; }
[data-el-linear] .el-issue-id { color:var(--neutral-11); font-size:12px; font-variant-numeric:tabular-nums; }
[data-el-linear] .el-state { display:inline-flex; align-items:center; gap:7px; font-size:12px; min-width:0; overflow-wrap:anywhere; }
[data-el-linear] .el-assignment-groups { display:grid; gap:12px; }
[data-el-linear] .el-assignment-groups .el-group-head { display:flex; align-items:center; gap:8px; min-height:36px; margin:0; padding:0 8px; font-size:inherit !important; background:var(--surface-inset,var(--neutral-2)); border-block:1px solid var(--border); }
[data-el-linear] .el-assignment-groups .el-state { font-weight:600; }
[data-el-linear] .el-group-count { font-size:.75rem; font-variant-numeric:tabular-nums; color:var(--neutral-11); }
:root [data-el-linear] .el-assignment-groups button.el-issue-row { grid-template-columns:5.5rem minmax(0,1fr); min-height:36px; align-items:baseline; padding:7px 8px !important; }
@media (pointer:coarse) { :root [data-el-linear] .el-assignment-groups button.el-issue-row, [data-el-linear] .el-assignment-groups .el-group-head { min-height:44px; } }
[data-el-linear] .el-assignment-groups .el-issue-title { grid-column:2; }
[data-el-linear] .el-live-browse-controls { display:flex; flex-wrap:wrap; gap:8px 16px; align-items:center; }
[data-el-linear] .el-live-browse-controls .el-search { margin:0; flex:1 1 18rem; min-width:0; }
[data-el-linear] .el-live-browse-controls .el-toolbar { margin:0; gap:8px 12px; }
[data-el-linear] .el-result-summary { display:grid; gap:2px; }
[data-el-linear] .el-result-inline { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 12px; min-width:0; }
/* Search row: the field stretches, then Search, List/Board and Include closed on the same row. */
[data-el-linear] .el-live-browse-controls .el-search { flex:1 1 24rem; }
/* List columns: Issue · Title (· Status) when narrow; from 48rem fixed-width extra columns. */
[data-el-linear] .el-col-extra { display:none; color:var(--neutral-11); font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
@container (min-width:48rem) {
  [data-el-linear] .el-col-extra { display:block; }
  [data-el-linear] [data-columns=flat] :is(.el-list-head, button.el-issue-row) { grid-template-columns:6rem minmax(0,1fr) 9rem 7rem 9rem 10rem 6.5rem !important; }
  :root [data-el-linear] [data-columns=grouped] button.el-issue-row { grid-template-columns:5.5rem minmax(0,1fr) 7rem 10rem 6.5rem !important; }
}
/* Board scroll model (see IssueBoard): the page does not scroll while the board fits; the board
   fills the remaining height and scrolls sideways; each lane scrolls its own cards. */
[data-el-linear][data-linear-view=board] .el-browse-results { min-height:0; }
[data-el-linear][data-linear-view=board] .el-board-nav { justify-content:space-between; }
[data-el-linear] .el-board-tools { display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; margin-inline-start:auto; }
[data-el-linear] .el-help { display:inline-grid; place-items:center; width:20px; height:20px; border:1px solid var(--border); border-radius:50%; font-size:11px; color:var(--neutral-11); cursor:help; }
:root:root [data-el-linear] .el-column { display:flex; flex-direction:column; min-height:0 !important; max-height:100%; }
[data-el-linear] .el-lane-cards { flex:1 1 0; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:2px 2px 8px; }
[data-el-linear] .el-lane-cards [data-linear-card] { scroll-margin-block:8px; }
:root:root [data-el-linear] .el-since li { padding:3px 0; }
[data-el-linear] .el-since ul { --el-control-min-height:28px; }
:root:root:root [data-el-linear] .el-since li button { padding:0 10px; font-size:12px !important; }
/* Refresh state of cached reads: one fixed slot per view, so the text never shifts the layout. */
[data-el-linear] .el-refresh { display:inline-block; min-width:11rem; min-height:1.25em; margin-inline-start:.5rem; font-size:12px; color:var(--neutral-11); vertical-align:baseline; }
[data-el-linear] .el-refresh .el-link-button { background:none; border:0; padding:0; margin:0; min-height:0 !important; font:inherit; color:inherit; text-decoration:underline; text-underline-offset:3px; cursor:pointer; }
:root:root:root [data-el-linear] .el-result-summary [data-el-section-title] { margin:0; }
[data-el-linear] .el-section-bar:has(.el-result-summary) { justify-content:space-between; gap:4px 8px; }
@container (max-width:560px) {
  :root [data-el-linear] .el-assignment-groups button.el-issue-row { display:block; }
  [data-el-linear] .el-assignment-groups .el-issue-id { margin-inline-end:8px; }
}
[data-el-linear] .el-state-icon { width:12px; height:12px; flex-shrink:0; color:var(--neutral-11); }
[data-el-linear] [data-state-type=started] .el-state-icon { color:var(--amber-11,#efc078); }
[data-el-linear] [data-state-type=completed] .el-state-icon { color:var(--accent-11); }
[data-el-linear] [data-state-type=canceled] .el-state-icon { color:var(--neutral-10); }
:root:root [data-el-linear] .el-column { min-height:14rem !important; border-top:2px solid var(--neutral-5); padding-top:12px !important; }
[data-el-linear] .el-column-empty { color:var(--neutral-11); font-size:12px; padding:16px 4px; }
/* Every view uses the full pane width; content edges line up (no per-block max widths). */
[data-el-linear]:is([data-linear-view=list],[data-linear-view=detail]) { width:100%; }
[data-el-linear][data-el-page-stack] { gap:12px; }
[data-el-linear] .el-section-bar, [data-el-linear] .el-board-nav, [data-el-linear] .el-issue-nav { display:flex; align-items:center; flex-wrap:wrap; gap:8px 16px; }
[data-el-linear] .el-section-bar h2 { margin:0; }
[data-el-linear] .el-board-nav label { display:inline-flex; gap:8px; align-items:center; }
[data-el-linear] .el-column[data-compact] { flex:0 0 7.5rem !important; }
[data-el-linear] .el-issue-nav a, [data-el-linear] .el-direct-link { text-decoration:underline; text-underline-offset:.18em; color:var(--accent-11); }
[data-el-linear] .el-issue-nav a:focus-visible, [data-el-linear] [tabindex="-1"]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-linear][data-linear-view=board] { width:100%; max-width:none; min-width:0; align-self:stretch; }
[data-el-linear] .el-board-card { border-radius:0 !important; cursor:grab; user-select:none; touch-action:pan-y; }
[data-el-linear] .el-board-card .el-card-title { cursor:grab; }
[data-el-linear] .el-board-card[data-lifted] { opacity:.45; }
[data-el-linear] .el-column[data-drop] { background:var(--neutral-2); }
[data-el-linear] .el-board-card[data-insert]::before, [data-el-linear] .el-board-end[data-insert]::before { content:""; position:absolute; top:-6px; left:0; right:0; height:3px; pointer-events:none; background:var(--accent-9,#8ebb95); }
[data-el-linear] .el-board-end { position:relative; min-height:1rem; }
[data-el-linear] .el-drag-preview { position:fixed; z-index:100; pointer-events:none; max-width:18rem; padding:8px 12px; color:var(--neutral-12); background:var(--neutral-raised); border:1px solid var(--accent-9); box-shadow:0 4px 16px #0005; }
[data-el-linear] .el-card-actions { position:absolute; top:5px; right:5px; z-index:1; }
[data-el-linear] .el-card-actions[open] { z-index:3; }
[data-el-linear] .el-card-actions summary { cursor:pointer; list-style:none; display:grid; place-items:center; width:30px; height:30px; color:var(--neutral-11); }
[data-el-linear] .el-card-actions summary::-webkit-details-marker { display:none; }
[data-el-linear] .el-card-actions summary:focus-visible { outline:2px solid var(--border-focus); }
[data-el-linear] .el-move-menu { display:grid; gap:4px; position:absolute; top:100%; right:0; min-width:11rem; padding:6px; border:1px solid var(--border); background:var(--neutral-raised); box-shadow:0 3px 12px #0004; }
[data-el-linear] .el-move-menu button { color:inherit; text-align:left; padding:5px; background:transparent; border:0; cursor:pointer; }
[data-el-linear] .el-card-title { display:block; text-align:left; width:100%; padding-right:12px; }
[data-el-linear] .el-card-meta { font-size:11px; color:var(--neutral-11); display:flex; gap:8px; flex-wrap:wrap; }
[data-el-linear] .el-credentials summary { min-height:36px; display:flex; align-items:center; gap:6px; list-style:none; }
[data-el-linear] .el-credentials summary::-webkit-details-marker { display:none; }
[data-el-linear] .el-credentials[open] { padding:12px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); }
[data-el-linear] .el-credentials [data-connection-icon] { color:var(--accent-11); }
[data-el-linear] .el-connect { margin-top:12px; padding:20px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); }
[data-el-page-stack] > .el-connect { margin-top:0; }
[data-el-linear] .el-connect label { font-weight:600; }
[data-el-linear] .el-notice { padding:20px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); margin:8px 0; }
[data-el-linear] .el-notice[role=alert] { color:var(--red-11,#f4a6b5); }
[data-el-linear] .el-properties { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px 24px; margin:4px 0 12px; padding:16px 0; border-block:1px solid var(--border); }
[data-el-linear] .el-properties dt { font-size:.75rem; color:var(--neutral-11); margin-bottom:4px; }
[data-el-linear] .el-properties dd { margin:0; font-size:.875rem; overflow-wrap:break-word; }
[data-el-linear] .el-rich-text { font-size:1rem; line-height:1.65; overflow-wrap:anywhere; }
[data-el-linear] .el-rich-text :is(p,ul,ol,pre) { margin:0 0 1rem; }
[data-el-linear] .el-rich-text :is(h2,h3,h4,h5,h6) { font-size:1.0625rem; line-height:1.35; font-weight:600; margin:1.75rem 0 .75rem; }
[data-el-linear] .el-rich-text > :first-child { margin-top:0; }
[data-el-linear] .el-rich-text :is(ul,ol) { padding-left:1.5rem; list-style-position:outside; }
[data-el-linear] .el-rich-text ul { list-style-type:disc; }
[data-el-linear] .el-rich-text ol { list-style-type:decimal; }
[data-el-linear] .el-rich-text li::marker { color:var(--neutral-11); }
[data-el-linear] .el-rich-text li { display:list-item; margin:.5rem 0; padding-left:.25rem; }
[data-el-linear] .el-rich-text a { color:var(--accent-11); text-decoration:underline; text-underline-offset:3px; }
[data-el-linear] .el-rich-text code { font-family:ui-monospace,monospace; font-size:.92em; background:var(--neutral-3); border-radius:4px; padding:2px 4px; }
[data-el-linear] .el-rich-text pre { overflow:auto; padding:12px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); }
[data-el-linear] .el-rich-text pre code { background:none; padding:0; }
[data-el-linear] .el-detail-heading h1 { overflow-wrap:anywhere; }
[data-el-linear] summary:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-linear] .el-credentials[open] summary > svg:last-child { transform:rotate(180deg); }
[data-el-linear] .el-description { display:grid; gap:1rem; font-size:1rem; margin-bottom:16px; }
[data-el-linear] .el-comments { font-size:1rem; margin-top:8px; }
/* Issue detail: one column; from 60rem a readable main column (about 70ch) and a sticky sidebar. */
[data-el-linear] .el-detail-layout { display:grid; grid-template-columns:minmax(0,1fr); gap:16px 48px; align-items:start; }
[data-el-linear] .el-detail-main, [data-el-linear] .el-detail-side { display:grid; gap:12px; min-width:0; align-content:start; }
[data-el-linear] .el-detail-main { max-width:46rem; }
@container (min-width:60rem) {
  [data-el-linear] .el-detail-layout { grid-template-columns:minmax(0,46rem) 20rem; justify-content:space-between; }
  [data-el-linear] .el-detail-side { position:sticky; top:0; }
  [data-el-linear] .el-detail-side .el-properties { grid-template-columns:minmax(0,1fr); margin-top:0; border-top:0; padding-top:0; }
}
[data-el-linear] .el-comments article p + p { margin-top:8px; }
[data-el-linear] .el-page-title { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
[data-el-linear] .el-mirror-subhead { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; }
[data-el-linear] .el-mirror-subhead h2, [data-el-linear] .el-mirror-issue-title { margin:0; }
[data-el-linear] .el-mirror-board .el-column { min-width:14rem; }
[data-el-linear] .el-mirror-board[data-filtered] .el-column { max-width:19rem; }
[data-el-linear] .el-mirror-board .el-card-title { padding:12px; }
[data-el-linear]:has(.el-graph-workspace) { gap:6px !important; padding:clamp(8px,1.2vw,16px) !important; }
[data-el-linear] .el-graph-workspace { display:flex; flex:1 1 0; min-width:0; min-height:12rem; flex-direction:column; gap:8px; }
[data-el-linear] .el-graph-workspace .el-detail-heading { display:flex; align-items:baseline; gap:4px 10px; flex-wrap:wrap; }
[data-el-linear] .el-graph-workspace .el-detail-heading h2 { font-size:1rem; }
[data-el-linear] .el-graph-tools { display:flex; flex-wrap:wrap; align-items:center; gap:6px 12px; }
[data-el-linear] .el-graph-depth { display:inline-flex; align-items:center; gap:8px; color:var(--neutral-11); font-size:.8125rem; }
[data-el-linear] .el-graph-depth select { flex:none !important; max-width:100%; cursor:pointer; }
[data-el-linear] .el-graph-tools .el-graph-list-toggle[data-list-active=false] { display:none; }
@container (max-width:600px) {
  [data-el-linear] .el-graph-tools .el-graph-list-toggle[data-list-active=false] { display:inline-flex; align-items:center; }
  [data-el-linear] details.el-graph-relation-list { display:none; }
}
[data-el-linear] .el-mirror-graph { flex:1 1 0; min-height:6rem; min-width:0; overflow:auto; position:relative; border:1px solid var(--border); background:var(--neutral-2); overscroll-behavior:contain; }
[data-el-linear] .el-graph-surface { position:relative; overflow:hidden; }
[data-el-linear] .el-graph-stage { position:absolute; transform-origin:0 0; }
[data-el-linear] .el-graph-relation-list[open] { max-height:24vh; overflow:auto; }
[data-el-linear] .el-graph-workspace .el-detail-heading .el-issue-id { margin:0 !important; }
@media (max-height:640px) { [data-el-linear]:has(.el-graph-workspace) .el-mirror-subhead { display:none; } }
[data-el-linear] .el-graph-stage [data-graph-edge] { color:var(--neutral-9); outline:none; }
[data-el-linear] .el-graph-stage .el-graph-stroke { stroke-width:1; opacity:.43; }
[data-el-linear] .el-graph-stage [data-direct] { color:var(--neutral-11); }
[data-el-linear] .el-graph-stage [data-direct] .el-graph-stroke { stroke-width:1.8; opacity:.95; }
[data-el-linear] .el-graph-stage [data-direct] .el-graph-stroke:where([stroke-dasharray]) { stroke-width:1.4; }
[data-el-linear] .el-graph-stage [data-active], [data-el-linear] .el-graph-stage [data-graph-edge]:focus { color:var(--accent-11); }
[data-el-linear] .el-graph-stage [data-active] .el-graph-stroke, [data-el-linear] .el-graph-stage [data-graph-edge]:focus .el-graph-stroke { stroke-width:2.8; opacity:1; }
[data-el-linear] .el-graph-stage-readout { overflow-wrap:anywhere; }
[data-el-linear] .el-graph-relation-list.el-graph-edges-panel { flex:1 1 0; min-height:6rem; overflow:auto; overscroll-behavior:contain; }
[data-el-linear] .el-graph-relation-list h3 { margin:.75rem 0 .15rem; font-size:.875rem; }
[data-el-linear] .el-graph-relation-list .el-graph-edges li { display:grid; grid-template-columns:minmax(6rem,auto) minmax(0,1fr); align-items:baseline; gap:.25rem 1rem; padding:.4rem 0; }
[data-el-linear] .el-graph-relation-list li[data-between] { grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); }
[data-el-linear] .el-graph-verb { color:var(--neutral-11); font-size:.78rem; font-weight:600; overflow-wrap:anywhere; }
[data-el-linear] .el-graph-endpoint { display:block; min-width:0; width:100%; padding:4px 6px; border:0; color:inherit; background:transparent; cursor:pointer; text-align:left; overflow-wrap:anywhere; font:inherit; }
[data-el-linear] .el-graph-endpoint .el-issue-id { color:var(--accent-11); font-weight:600; }
@container (max-width:560px) {
  [data-el-linear] .el-graph-relation-list .el-graph-edges li { grid-template-columns:minmax(0,1fr); gap:0; padding:.5rem 4px; }
  [data-el-linear] .el-graph-relation-list .el-graph-endpoint { padding-inline:0; }
}
[data-el-linear] .el-graph-stage svg { display:block; position:absolute; inset:0; color:var(--neutral-10); }
[data-el-linear] .el-graph-node { position:absolute; display:grid; align-content:center; gap:2px; padding:6px 10px; border:1px solid var(--border); background:var(--neutral-raised); color:var(--neutral-12); text-align:left; cursor:pointer; font:inherit; }
[data-el-linear] .el-graph-node[aria-current="true"] { border:2px solid var(--accent-9); background:var(--neutral-3); }
[data-el-linear] .el-graph-node span:last-child { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; overflow-wrap:anywhere; line-height:1.3; }
[data-el-linear] .el-graph-node .el-issue-id { font-weight:600; }
[data-el-linear] .el-graph-edges { list-style:none; padding:0; margin:0; }
[data-el-linear] .el-graph-edges li { display:flex; align-items:baseline; gap:4px 8px; flex-wrap:wrap; padding:5px 0; border-bottom:1px solid var(--border); }
[data-el-linear] .el-rel-link { color:var(--accent-11); text-decoration:underline; text-underline-offset:.2em; text-align:left; border:0; padding:2px; font:inherit; background:transparent; cursor:pointer; }
@container (max-width:560px) { [data-el-linear] .el-issue-row { grid-template-columns:72px minmax(0,1fr) !important; } [data-el-linear] .el-issue-row > :last-child { grid-column:2; } [data-el-linear] .el-list-head { display:none; } [data-el-linear] .el-properties { grid-template-columns:1fr; } }
@media (max-width: 640px) { [data-el-linear]:not([data-el-page-stack]) { padding: 16px !important; } [data-el-linear] li button { grid-template-columns: 70px minmax(0,1fr) !important; } [data-el-linear] li button > :last-child { grid-column: 2; } }
/* Journey: a vertical stepper (marker and line on the left, the label on one line, wrapping only at
 * spaces) unless its own container fits every label side by side; see relayMinWidth and RELAY_WIDTHS. */
[data-el-linear] .el-journey { container:el-journey / inline-size; }
[data-el-linear] .el-relay { display:grid; list-style:none; margin:0; padding:0; }
[data-el-linear] .el-relay li { position:relative; display:grid; grid-template-columns:14px minmax(0,1fr) auto; align-items:center; column-gap:10px; padding:5px 0; font-size:13px; text-align:start; }
[data-el-linear] .el-relay li::before { content:""; position:absolute; left:6px; top:-50%; width:2px; height:100%; background:var(--border); }
[data-el-linear] .el-relay li:first-child::before { display:none; }
[data-el-linear] .el-relay li:is([data-status=done],[data-status=current],[data-status=stopped])::before { background:var(--accent-9); }
[data-el-linear] .el-relay-node { position:relative; z-index:1; width:14px; height:14px; box-sizing:border-box; border-radius:50%; border:2px solid var(--neutral-8); background:var(--neutral-1,var(--background)); }
[data-el-linear] .el-relay [data-status=done] .el-relay-node { background:var(--accent-9); border-color:var(--accent-9); }
[data-el-linear] .el-relay [data-status=current] .el-relay-node { background:var(--accent-9); border-color:var(--accent-9); box-shadow:0 0 0 4px var(--accent-overlay,color-mix(in srgb,var(--accent-9) 25%,transparent)); }
[data-el-linear] .el-relay [data-status=stopped] .el-relay-node { border-color:var(--red-11,#f4a6b5); }
[data-el-linear] .el-relay [data-status=ahead] { color:var(--neutral-11); }
[data-el-linear] .el-relay [data-status=ahead] .el-relay-node { border-style:dashed; }
[data-el-linear] .el-relay [aria-current=step] .el-relay-label { font-weight:600; }
[data-el-linear] .el-relay-label { min-width:0; overflow-wrap:normal; word-break:normal; hyphens:none; }
${RELAY_WIDTHS.map((width) => `@container el-journey (min-width:${width}rem) {
  [data-el-linear] .el-relay[data-relay-min="${width}"] { display:flex; }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li { flex:1 1 0; min-width:0; display:grid; grid-template-columns:none; justify-items:center; align-content:start; gap:2px; padding:0 2px; text-align:center; font-size:12px; }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li::before { left:auto; top:6px; right:50%; width:100%; height:2px; }
}`).join("\n")}
[data-el-linear] .el-relay-note { color:var(--neutral-11); font-size:11px; font-variant-numeric:tabular-nums; }
[data-el-linear] .el-visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
[data-el-linear] .el-journey { display:grid; gap:12px; max-width:760px; padding:16px 0; border-bottom:1px solid var(--border); }
[data-el-linear] .el-detail-side .el-journey { max-width:none; }
/* Planning links read as text: start-aligned and wrapping only at spaces in the narrow sidebar. */
[data-el-linear] .el-planning button { display:block; width:100%; margin-top:4px; text-align:start; white-space:normal; overflow-wrap:break-word; }
[data-el-linear] .el-journey h2 { margin:0; }
[data-el-linear] .el-journey h3 { margin:0 0 6px; font-size:.75rem; font-weight:600; color:var(--neutral-11); }
[data-el-linear] .el-journey-columns { display:grid; grid-template-columns:minmax(0,1fr); gap:16px 24px; }
@container el-journey (min-width:40rem) { [data-el-linear] .el-journey-columns { grid-template-columns:repeat(2,minmax(0,1fr)); } }
[data-el-linear] :is(.el-handoffs,.el-events) { list-style:none; margin:0; padding:0; }
[data-el-linear] :is(.el-handoffs,.el-events) li { display:grid; gap:6px; align-items:baseline; padding:6px 0; border-top:1px solid var(--border); }
[data-el-linear] .el-handoffs li { grid-template-columns:minmax(0,1fr) 4.5rem; }
[data-el-linear] :is(.el-handoffs,.el-events) time { text-align:end; }
[data-el-linear] .el-events li { grid-template-columns:minmax(0,1fr) 4.5rem; }
[data-el-linear] :is(.el-handoffs,.el-events) time { color:var(--neutral-11); font-size:12px; font-variant-numeric:tabular-nums; white-space:nowrap; }
[data-el-linear] .el-handoff-arrow { color:var(--neutral-11); }
[data-el-linear] .el-since { padding:12px; border:1px solid var(--border); background:var(--neutral-2); }
[data-el-linear] .el-since-quiet { padding:8px 12px; background:none; }
[data-el-linear] .el-since-head { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; min-height:28px; }
[data-el-linear] .el-since-head > button { margin-inline-start:auto; }
:root:root:root [data-el-linear] .el-since-head h2 { margin:0; font-size:.9375rem !important; display:inline-flex; align-items:center; gap:6px; }
[data-el-linear] .el-since ul { list-style:none; margin:8px 0 0; padding:0; max-height:16rem; overflow:auto; overscroll-behavior:contain; }
[data-el-linear] .el-since li { display:grid; grid-template-columns:88px minmax(0,1fr) auto; gap:8px; align-items:center; padding:6px 0; border-top:1px solid var(--border); }
[data-el-linear] .el-since-title { overflow-wrap:anywhere; }
@container (max-width:560px) {
  [data-el-linear] .el-since li { grid-template-columns:minmax(0,1fr) auto; }
  [data-el-linear] .el-since li .el-issue-id { grid-column:1 / -1; }
}
@media (prefers-reduced-motion: reduce) { [data-el-linear] * { transition: none !important; } }
`;

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const sheet = document.createElement("style");
  sheet.textContent = LINEAR_CSS + BUZZ_COMPONENT_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const React = ctx.react;
  const h = React.createElement;
  const { useEffect, useRef, useState } = React;
  const host = ctx.host;
  const keychain = createKeychainClient(host);
  const queryHost = {
    request(input) {
      if (input.headers?.Authorization === KEYCHAIN_CREDENTIAL) {
        return keychain.graphql(JSON.parse(input.body));
      }
      return host.request(input);
    },
  };
  ctx.effect?.(() => () => { keychain.close(); });

  // Credentials and helper discovery are shared by the page and every panel.
  const keyListeners = new Set();
  const helperListeners = new Set();
  let currentKey = readKey();
  let credentialRevision = 0;
  let helperStatus = "unknown";

  const toolRead = (query, variables) => linearQuery(queryHost, currentKey, query, variables);
  // Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
  // tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".
  // A cancellation (the client's abort reason or an AbortError) passes through unchanged.
  const toolCall = (call) => async (client, context, args) => {
    try {
      return await call(client, context, args);
    } catch (error) {
      if ((client?.signal?.aborted && error === client.signal.reason) || error?.name === "AbortError") throw error;
      let message = String(error?.message ?? error).trim().replace(/^Linear:\s*/, "").replace(/^Linear request failed/, "Request failed");
      if (!/[.!?]$/.test(message)) message += ".";
      throw new Error(`Linear: ${message}`, { cause: error });
    }
  };
  ctx.agents?.addInstructions({
    id: "linear-tools",
    text: "Use Linear tools only with exact issue UUIDs/identifiers and canonical linear.app URLs. Do not infer Buzz work from titles. Change workflow state only when the owner explicitly requested that exact transition; check cancellation before writing and report the independent readback.",
  });
  ctx.agents?.addTool({
    name: "linear_get_issue",
    description: "Use to read one Linear issue in full, with its description and latest bounded comments. " +
      "Inputs: id, an exact identifier such as TEAM-123, an issue UUID or a canonical linear.app issue URL. Read-only.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "TEAM-123, issue UUID, or canonical Linear issue URL" } },
      required: ["id"], additionalProperties: false,
    },
    call: toolCall(async (_client, _context, args) => {
      const input = args?.id;
      if (typeof input !== "string" || input.length > 2_048) throw new Error("id must be an exact Linear identifier, UUID or URL.");
      const id = issueIdFromUrl(input) ?? input.trim();
      if (!/^(?:[A-Za-z][A-Za-z0-9]*-\d+|[0-9a-f-]{36})$/i.test(id)) throw new Error("id is not a valid Linear issue identifier or UUID.");
      const data = await toolRead(QUERIES.issue, { id });
      if (!data.issue) throw new Error(`Issue ${id} was not found or is not readable.`);
      return JSON.stringify(data.issue, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_search_issues",
    description: "Use to find Linear issues by text. Inputs: query, 1-200 characters. Returns a bounded result set from Linear only; " +
      "it does not infer Buzz conversation or review associations. Read-only.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "Linear search text, 1-200 characters" } },
      required: ["query"], additionalProperties: false,
    },
    call: toolCall(async (_client, _context, args) => {
      const query = args?.query?.trim();
      if (!query || query.length > 200) throw new Error("query must contain 1-200 characters.");
      const data = await toolRead(QUERIES.search, { term: query });
      return JSON.stringify(data.searchIssues.nodes, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_list_workflow_states",
    description: "Use before linear_set_issue_state to get exact workflow-state UUIDs instead of guessing a state ID. " +
      "No inputs. Returns Linear teams and their workflow states. Read-only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    call: toolCall(async () => {
      const data = await toolRead(QUERIES.workflowStates, {});
      return JSON.stringify(data.teams.nodes, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_set_issue_state",
    description: "Use only when the owner explicitly requested moving an issue to a specific workflow state. " +
      "Inputs: id, the issue UUID (not its identifier), and stateId, a UUID from linear_list_workflow_states. " +
      "The change is read back independently. Writes: the issue's workflow state in Linear.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Linear issue UUID" },
        stateId: { type: "string", description: "Workflow-state UUID from linear_list_workflow_states" },
      },
      required: ["id", "stateId"], additionalProperties: false,
    },
    call: toolCall(async (client, _context, args) => {
      const { id, stateId } = args ?? {};
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuid.test(id ?? "") || !uuid.test(stateId ?? "")) throw new Error("id and stateId must be Linear UUIDs.");
      const credential = currentKey;
      client?.signal?.throwIfAborted();
      const result = await linearQuery(queryHost, credential, MUTATIONS.updateState, { id, stateId });
      if (credential !== currentKey) throw new Error("The credentials changed before the write could be verified.");
      if (!result.issueUpdate?.success || !result.issueUpdate.issue) throw new Error("The workflow-state change was not confirmed.");
      client?.signal?.throwIfAborted();
      const readback = await toolRead(QUERIES.issue, { id });
      if (readback.issue?.state?.id !== stateId) throw new Error("The readback did not show the requested workflow state.");
      if (credential === currentKey) patchCachedIssue(readback.issue);
      return JSON.stringify(readback.issue, null, 2);
    }),
  });

  // Visible messages often repeat one issue. Keep these reads local to this plugin
  // activation and credential, and avoid flooding Linear when a channel opens.
  const previewCache = new Map();
  const previewSlots = [];
  let activePreviews = 0;
  function acquirePreview(id, revision) {
    let entry = previewCache.get(id);
    if (!entry || entry.until <= Date.now()) {
      entry = { users: 0, until: Infinity };
      previewCache.set(id, entry);
      entry.result = (async () => {
        if (activePreviews >= 4) await new Promise(resolve => previewSlots.push(resolve));
        else activePreviews++;
        try {
          // Let React attach consumers before checking a queued read.
          await Promise.resolve();
          if (!entry.users || revision !== credentialRevision) return null;
          const { issue } = await toolRead(QUERIES.preview, { id });
          return issue ?? null;
        } catch {
          return null;
        } finally {
          const next = previewSlots.shift();
          if (next) next();
          else activePreviews--;
        }
      })().then(issue => {
        entry.until = Date.now() + (issue ? 300_000 : 30_000);
        if (!entry.users && !issue && previewCache.get(id) === entry) previewCache.delete(id);
        for (const [key, cached] of previewCache) {
          if (previewCache.size <= 128) break;
          if (cached.until !== Infinity) previewCache.delete(key);
        }
        return issue;
      });
    }
    entry.users++;
    return entry;
  }

  // Stale-while-revalidate cache for useLinear reads, kept in memory only (no issue content at rest).
  // Keyed by the read's request string (credential, query, variables, revision), bounded LRU, and
  // cleared with the credential so nothing crosses accounts. A cached read renders at once and is
  // refreshed in the background unless it is under READ_FRESH_MS old; identical reads share one fetch.
  const READ_CACHE_MAX = 64;
  const READ_FRESH_MS = 30_000;
  const readCache = new Map(); // request -> { data?, at, inflight? }
  const readListeners = new Set(); // (request) => void, told when an entry changes outside a fetch
  let readGeneration = 0;
  function cachedRead(request, key, query, variables) {
    let entry = readCache.get(request);
    if (entry?.inflight) return entry.inflight;
    if (!entry) { entry = { at: 0 }; readCache.set(request, entry); }
    const generation = readGeneration;
    const inflight = linearQuery(queryHost, key, query, variables).then((data) => {
      if (generation !== readGeneration || readCache.get(request) !== entry) return data;
      // Keep the old object when nothing changed, so consumers can skip a re-render.
      if (entry.data === undefined || JSON.stringify(entry.data) !== JSON.stringify(data)) entry.data = data;
      entry.at = Date.now();
      return entry.data;
    }).finally(() => { if (entry.inflight === inflight) delete entry.inflight; });
    entry.inflight = inflight;
    // LRU: most recently used last; drop the oldest settled entries over the bound.
    readCache.delete(request);
    readCache.set(request, entry);
    for (const [name, old] of readCache) {
      if (readCache.size <= READ_CACHE_MAX) break;
      if (!old.inflight) readCache.delete(name);
    }
    return inflight;
  }
  /**
   * After a confirmed write: merge the issue's new fields into every cached read that holds it and
   * mark those reads stale, so no view shows the pre-write state and the next view revalidates.
   */
  function patchCachedIssue(issue) {
    if (!issue?.id) return;
    const patch = (value) => {
      if (Array.isArray(value)) { let changed = false; const out = value.map((v) => { const n = patch(v); changed ||= n !== v; return n; }); return changed ? out : value; }
      if (!value || typeof value !== "object") return value;
      let changed = false;
      const out = {};
      for (const [name, v] of Object.entries(value)) { const n = patch(v); changed ||= n !== v; out[name] = n; }
      if (value.id === issue.id) return { ...out, ...issue, ...(issue.state && out.state ? { state: { ...out.state, ...issue.state } } : {}) };
      return changed ? out : value;
    };
    for (const [request, entry] of readCache) {
      if (entry.data === undefined) continue;
      const next = patch(entry.data);
      if (next === entry.data) continue;
      entry.data = next;
      entry.at = 0;
      for (const listener of readListeners) listener(request);
    }
  }

  function setKey(value) {
    previewCache.clear();
    readCache.clear();
    readGeneration++;
    if (value === KEYCHAIN_CREDENTIAL) writeKey("");
    else writeKey(value);
    currentKey = value;
    credentialRevision++;
    for (const listener of keyListeners) listener(value);
  }
  function setHelperStatus(value) {
    helperStatus = value;
    for (const listener of helperListeners) listener(value);
  }
  function useKey() {
    const [key, setLocal] = useState(currentKey);
    useEffect(() => {
      keyListeners.add(setLocal);
      setLocal(currentKey);
      return () => keyListeners.delete(setLocal);
    }, []);
    return key;
  }
  function useHelperStatus() {
    const [status, setLocal] = useState(helperStatus);
    useEffect(() => {
      helperListeners.add(setLocal);
      setLocal(helperStatus);
      return () => helperListeners.delete(setLocal);
    }, []);
    return status;
  }
  void keychain.status().then(
    (status) => {
      setHelperStatus("available");
      if (!currentKey && status.configured) setKey(KEYCHAIN_CREDENTIAL);
    },
    () => setHelperStatus("unavailable"),
  );

  /**
   * Runs a query for `deps`; a newer run or unmount discards the older result. Reads go through
   * readCache: with a cached result the state is { status: "ready", data, refreshing } at once and
   * the read refreshes in the background (skipped while under READ_FRESH_MS old, unless retried);
   * a failed background refresh keeps the data and sets refreshError. "loading" only without a cache.
   */
  function useLinear(key, query, variables, enabled, revision = "") {
    const serialized = JSON.stringify(variables ?? {});
    // A result belongs to the request that produced it. Until the effect for a
    // changed request settles, the previous result must not be read as this one.
    const request = `${key}\n${query}\n${serialized}\n${revision}`;
    const cachedState = () => {
      const entry = enabled && key ? readCache.get(request) : undefined;
      return entry?.data !== undefined ? { status: "ready", data: entry.data, request, refreshing: Date.now() - entry.at >= READ_FRESH_MS } : null;
    };
    const [state, setState] = useState(() => cachedState() ?? { status: "idle" });
    const [attempt, setAttempt] = useState(0);
    const [changed, setChanged] = useState(0);
    const force = useRef(false);
    useEffect(() => {
      const listener = (name) => { if (name === request) setChanged((n) => n + 1); };
      readListeners.add(listener);
      return () => readListeners.delete(listener);
    }, [request]);
    useEffect(() => {
      if (!enabled || !key) {
        setState({ status: "idle", request });
        return undefined;
      }
      let current = true;
      const forced = force.current;
      force.current = false;
      const entry = readCache.get(request);
      const cached = entry?.data !== undefined;
      if (cached && !forced && !entry.inflight && Date.now() - entry.at < READ_FRESH_MS) {
        setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === entry.data && !prev.refreshing && !prev.refreshError
          ? prev : { status: "ready", data: entry.data, request }));
        return undefined;
      }
      setState((prev) => (cached
        ? { status: "ready", data: entry.data, request, refreshing: true }
        : prev.request === request && prev.status === "loading" ? prev : { status: "loading", request }));
      cachedRead(request, key, query, JSON.parse(serialized)).then(
        (data) => current && setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === data && !prev.refreshing && !prev.refreshError
          ? prev : { status: "ready", data, request })),
        (error) => current && setState((prev) => (prev.request === request && prev.status === "ready"
          ? { status: "ready", data: prev.data, request, refreshError: error.message }
          : { status: "error", message: error.message, request })),
      );
      return () => {
        current = false;
      };
    }, [request, enabled, attempt, changed]);
    const visible = state.request === request ? state : cachedState() ?? { status: key && enabled ? "loading" : "idle" };
    return [visible, () => { force.current = true; setAttempt((n) => n + 1); }];
  }

  /**
   * The one place a view says it is refreshing cached data, or that a background refresh failed.
   * A fixed-width slot, so the text never moves the layout.
   */
  function RefreshNote({ states, retry }) {
    const failed = states.find((s) => s?.status === "ready" && s.refreshError);
    const busy = states.some((s) => s?.status === "ready" && s.refreshing);
    return h("span", { className: "el-refresh", role: "status", "aria-live": "polite" },
      failed
        ? h(React.Fragment, null, h("span", { title: failed.refreshError }, "Could not refresh"), " · ",
            h("button", { type: "button", className: "el-link-button", onClick: retry }, "Retry"))
        : busy ? "Updating…" : null);
  }

  function Status({ state, retry, empty, loading = "Loading from Linear…" }) {
    if (state.status === "loading") {
      return h("p", { role: "status", className: "el-notice", style: styles.subtle }, loading);
    }
    if (state.status === "error") {
      return h(
        "div",
        { role: "alert", className: "el-notice", style: styles.row },
        h("span", null, state.message),
        h("button", { type: "button", style: styles.button, onClick: retry }, "Try again"),
      );
    }
    if (empty) return h("p", { role: "status", className: "el-notice", style: styles.subtle }, empty);
    return null;
  }

  const icon = (path, props = {}) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true, ...props }, h("path", {d:path,stroke:"currentColor",strokeWidth:1.5,strokeLinecap:"round",strokeLinejoin:"round"}));
  function State({ state, id }) {
    const type=state?.type;
    return h("span", {id, className:"el-state", "data-state-type":type},
      h("svg", {className:"el-state-icon",viewBox:"0 0 16 16",fill:"none","aria-hidden":true},
        h("circle",{cx:8,cy:8,r:6,stroke:"currentColor",strokeWidth:1.5,strokeDasharray:type === "backlog" || type === "triage" ? "2 2" : undefined}),
        type === "completed" ? h("path",{d:"M4.5 8l2.5 2.5 4.5-5",stroke:"currentColor",strokeWidth:1.5}) : type === "started" ? h("path",{d:"M8 2a6 6 0 010 12z",fill:"currentColor"}) : type === "canceled" ? h("path",{d:"M4 4l8 8",stroke:"currentColor",strokeWidth:1.5}) : null),
      state?.name ?? "No status");
  }

  const nativeStore = /Linux/i.test(navigator.platform || navigator.userAgent) ? "Secret Service" : "Keychain";
  const nativeStoreSystem = nativeStore === "Keychain" ? "macOS Keychain" : "Linux Secret Service";
  function KeyForm({ organization, account } = {}) {
    const key = useKey();
    const helper = useHelperStatus();
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function save(event) {
      event.preventDefault();
      const value = draft.trim();
      if (!value || busy || helper === "unknown") return;
      setBusy(true);
      setError("");
      try {
        if (helper === "available") {
          await keychain.save(value);
          setKey(KEYCHAIN_CREDENTIAL);
        } else {
          setKey(value);
        }
        setDraft("");
      } catch (cause) {
        setError(
          cause instanceof Error && helper === "available"
            ? cause.message
            : "Could not save the key on this device.",
        );
      } finally {
        setBusy(false);
      }
    }
    async function forget() {
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        if (key === KEYCHAIN_CREDENTIAL) await keychain.remove();
        setKey("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not remove the key.");
      } finally {
        setBusy(false);
      }
    }
    async function migrate() {
      if (busy || !key || key === KEYCHAIN_CREDENTIAL) return;
      setBusy(true);
      setError("");
      try {
        await keychain.save(key);
        setKey(KEYCHAIN_CREDENTIAL);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : `Could not move the key to ${nativeStore}.`);
      } finally {
        setBusy(false);
      }
    }
    if (key) {
      return h(
        "details",
        { className: "el-credentials" },
        h("summary", null, icon("M3 8l3 3 7-7", {"data-connection-icon":""}),
          organization || account ? ["Connected", organization, account].filter(Boolean).join(" · ") : "Linear connection",
          icon("M5 6l3 3 3-3")),
        h("div", { style: styles.row }, h(
          "span",
          { style: styles.meta },
          key === KEYCHAIN_CREDENTIAL
            ? `Linear API key saved in ${nativeStoreSystem}. Requests use the native helper.`
            : "Linear API key saved in WebView storage on this device.",
        ),
        h("button", { type: "button", disabled: busy, className:"el-danger", style: styles.button, onClick: forget }, "Remove key"),
        key !== KEYCHAIN_CREDENTIAL && helper === "available"
          ? h("button", { type: "button", disabled: busy, style: styles.button, onClick: migrate }, `Move to ${nativeStore}`)
          : null,
        error ? h("span", { role: "alert" }, error) : null),
      );
    }
    return h(
      "form",
      { onSubmit: save, className:"el-connect", style: { display: "grid", gap: "var(--space-2, 8px)" } },
      h(
        "label",
        { htmlFor: "enrichlayer-linear-key" },
        "Linear API key",
      ),
      h(
        "div",
        { style: styles.row },
        h("input", {
          id: "enrichlayer-linear-key",
          type: "password",
          autoComplete: "off",
          spellCheck: false,
          "aria-invalid": error ? true : undefined,
          value: draft,
          placeholder: "lin_api_…",
          disabled: busy,
          style: styles.input,
          onChange: (event) => setDraft(event.target.value),
        }),
        h(
          "button",
          { type: "submit", disabled: busy || helper === "unknown" || !draft.trim(), className:"el-primary", style: styles.button },
          busy ? "Saving…" : "Save key",
        ),
      ),
      h(
        "p",
        { style: styles.meta },
        helper === "available"
          ? `The native helper stores this key in ${nativeStoreSystem} and sends Linear requests on your behalf.`
          : helper === "unavailable"
            ? "The native credential helper is unavailable. The direct fallback stores this key unencrypted in this device's app storage."
            : "Checking for the native credential helper…",
      ),
      error ? h("p", { role: "alert" }, error) : null,
    );
  }

  // Render common Linear Markdown as React nodes: never inject HTML or load remote images.
  function RichText({ text }) {
    function inline(value) {
      return value.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^\s)]+\))/g).map((part, key) => {
        if (part.startsWith("`") && part.endsWith("`")) return h("code", { key }, part.slice(1, -1));
        if (part.startsWith("**") && part.endsWith("**")) return h("strong", { key }, part.slice(2, -2));
        const link = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part);
        if (link && /^https?:\/\//i.test(link[2])) return h("a", { key, href: link[2], target: "_blank", rel: "noopener noreferrer" }, link[1]);
        return part;
      });
    }
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^```/.test(line)) {
        const code = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        blocks.push(h("pre", { key: blocks.length }, h("code", null, code.join("\n")))); continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) { blocks.push(h(`h${Math.min(heading[1].length + 1, 6)}`, { key: blocks.length }, inline(heading[2]))); i++; continue; }
      const item = /^(?:[-*+] |\d+\. )/.exec(line);
      if (item) {
        const ordered = /^\d/.test(line), items = [];
        const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
        while (i < lines.length && pattern.test(lines[i])) items.push(h("li", { key: items.length }, inline(lines[i++].replace(pattern, "$1"))));
        blocks.push(h(ordered ? "ol" : "ul", { key: blocks.length }, items)); continue;
      }
      const paragraph = [line]; i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,6} |```|[-*+] |\d+\. )/.test(lines[i])) paragraph.push(lines[i++]);
      blocks.push(h("p", { key: blocks.length }, inline(paragraph.join("\n"))));
    }
    return h("div", { className: "el-rich-text" }, blocks);
  }

  function IssueWork({ issue, connection, sectionId }) {
    const session = connection?.status === "ready" ? connection.session : null;
    const [state, setState] = useState({ status: "idle", reviews: [], messages: [] });
    const [navigationError, setNavigationError] = useState("");
    useEffect(() => {
      if (!session) {
        setState({ status: "idle", reviews: [], messages: [] });
        return;
      }
      let live = true;
      setState({ status: "loading", reviews: [], messages: [] });
      readIssueWork(session, issue).then(
        (result) => live && setState({ status: "ready", ...result }),
        (error) => live && setState({ status: "error", message: error.message, reviews: [], messages: [] }),
      );
      return () => { live = false; };
    }, [session, issue.id, issue.identifier, issue.url, connection?.scope, connection?.generation]);

    async function open(item, kind) {
      setNavigationError("");
      const at = connection.scope.lastIndexOf(":");
      const scope = { communityOrigin: connection.scope.slice(0, at), viewer: connection.scope.slice(at + 1) };
      const target = kind === "review"
        ? { version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
            params: { channel: item.channelId, review: item.id }, scope }
        : { version: 1, kind: "conversation", scope, channelId: item.channelId,
            messageId: item.threadRootId ?? item.id,
            ...(item.threadRootId ? { threadRootId: item.threadRootId } : {}) };
      const result = await ctx.navigation?.open(target);
      if (result && result.status !== "opened") setNavigationError(result.reason ?? `Buzz could not open this ${kind}.`);
    }

    if (!session) return null;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-buzz-work", "aria-label": "Buzz work" },
      h("h2", null, "Buzz work"),
      state.status === "loading" ? h("p", { role: "status", style: styles.subtle }, "Finding exact Buzz associations…") : null,
      state.status === "error" ? h("p", { role: "alert" }, state.message) : null,
      state.status === "ready" && !state.reviews.length && !state.messages.length
        ? h("p", { role: "status", style: styles.subtle }, "No matches found in the channels searched.") : null,
      state.reviews.length ? h("div", null,
        h("h3", null, "Reviews"),
        state.reviews.map((review) => h("article", { key: review.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(review, "review") }, review.title),
          h("p", { style: styles.meta }, `${review.channelId} · ${review.id.slice(0, 12)}`)))) : null,
      state.messages.length ? h("div", null,
        h("h3", null, "Conversations"),
        state.messages.map((message) => h("article", { key: message.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(message, "conversation") },
            message.threadRootId ? "Open thread" : "Open message"),
          h("p", null, message.content)))) : null,
      state.status === "ready" ? h("details", null,
        h("summary", null, `Search scope · ${state.channelsSearched} ${state.channelsSearched === 1 ? "channel" : "channels"} searched`),
        h("p", { style: styles.meta }, "Search includes up to 20 indexed matches and 50 recent messages per channel. Older unindexed links may be missing."),
        state.truncated ? h("p", { style: styles.meta }, "Only the first 25 loaded readable channels are eligible. The channel list or search coverage is incomplete.") : null) : null,
      navigationError ? h("p", { role: "alert" }, navigationError) : null);
  }

  // Adapter for shared UI HandoffRelay; same states and list semantics.
  function Relay({ stages, label }) {
    return h("ol", { className: "el-relay", "aria-label": label, "data-relay-min": relayMinWidth(stages) },
      stages.map((stage) => h("li", { key: stage.id, "data-status": stage.status, "aria-current": stage.current ? "step" : undefined },
        h("span", { className: "el-relay-node", "aria-hidden": true }),
        h("span", { className: "el-relay-label" }, stage.label),
        h("span", { className: "el-visually-hidden" }, stage.status === "done" ? ", done" : stage.status === "current" ? ", current" : stage.status === "stopped" ? ", stopped here" : ", not reached"),
        stage.spent != null ? h("span", { className: "el-relay-note" }, stage.current && stage.status === "current" ? `${formatSpan(stage.spent)} so far` : formatSpan(stage.spent)) : null)));
  }

  function IssueJourney({ issue, sectionId }) {
    const stages = issueJourney(issue);
    const handoffs = issueHandoffs(issue);
    const events = issueEvents(issue);
    const recorded = issue.history?.nodes?.length ?? 0;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-journey", "aria-label": "Journey" },
      h("h2", null, "Journey"),
      stages.length ? h(Relay, { stages, label: `${issue.identifier} workflow` }) : h("p", { style: styles.subtle }, "Linear returned no workflow for this team."),
      h("div", { className: "el-journey-columns" },
        h("div", null,
          h("h3", null, "Handoffs"),
          handoffs.length ? h("ul", { className: "el-handoffs" }, handoffs.map((handoff) => h("li", { key: handoff.id },
            h("span", null, handoff.from, " ", h("span", { className: "el-handoff-arrow" }, h("span", { "aria-hidden": "true" }, "→"), h("span", { className: "el-visually-hidden" }, " to ")), " ", handoff.to),
            h("time", { dateTime: handoff.at, title: new Date(handoff.at).toLocaleString() }, `${formatSpan(Date.now() - Date.parse(handoff.at))} ago`))))
            : h("p", { style: styles.subtle }, issue.assignee ? `Assigned to ${issue.assignee.displayName}; no handoffs recorded.` : "Unassigned; no handoffs recorded.")),
        h("div", null,
          h("h3", null, "What happened"),
          events.length ? h("ul", { className: "el-events" }, events.slice(0, 8).map((event) => h("li", { key: event.id },
            h("span", null, event.text),
            h("time", { dateTime: event.at, title: new Date(event.at).toLocaleString() }, `${formatSpan(Date.now() - Date.parse(event.at))} ago`))))
            : h("p", { style: styles.subtle }, "No state or assignee changes recorded yet."),
          recorded >= HISTORY_LIMIT ? h("p", { style: styles.meta }, "Only 50 recorded changes are shown, so some may be missing.") : null)));
  }

  function IssueDetail({ id, onBack, onOpen, panel = false }) {
    const key = useKey();
    const sectionPrefix = React.useId();
    const relayConnection = React.useSyncExternalStore(
      ctx.relay?.subscribe ?? (() => () => {}),
      ctx.relay?.snapshot ?? (() => null),
      ctx.relay?.snapshot ?? (() => null),
    );
    const [state, retry] = useLinear(key, QUERIES.issue, { id }, true);
    const [copied, setCopied] = useState(false);
    const [commentPages, setCommentPages] = useState({ nodes: [], pageInfo: null, loading: false, error: "" });
    const commentGeneration = useRef(0);
    const issue = state.status === "ready" ? state.data.issue : null;
    const issueId = issue?.id;
    const comments = [...(issue?.comments?.nodes ?? []), ...commentPages.nodes]
      .filter((comment, index, all) => all.findIndex((other) => other.id === comment.id) === index);
    const commentPageInfo = commentPages.pageInfo ?? issue?.comments?.pageInfo;
    const commentLabel = `Comments (${comments.length}${commentPageInfo?.hasNextPage ? "+" : ""})`;
    const hasWorkSection = relayConnection?.status === "ready" && relayConnection.session;
    function jumpLink(section, label) {
      const identity = sectionPrefix + section;
      return h("a", { href: "#" + identity, onClick(event) {
        const target = document.getElementById(identity);
        if (!target) return;
        // Buzz owns the window hash. Keep this navigation inside this issue instance.
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: "start" });
      } }, label);
    }
    useEffect(() => {
      commentGeneration.current += 1;
      setCommentPages({ nodes: [], pageInfo: null, loading: false, error: "" });
    }, [issueId, key, state.data]);
    async function loadMoreComments() {
      if (!issue || commentPages.loading) return;
      const pageInfo = commentPages.pageInfo ?? issue.comments.pageInfo;
      if (!pageInfo?.hasNextPage || !pageInfo.endCursor) return;
      const generation = commentGeneration.current;
      const expectedIssue = issue.id;
      setCommentPages((previous) => ({ ...previous, loading: true, error: "" }));
      try {
        const data = await linearQuery(queryHost, key, QUERIES.issueComments, { id: issue.id, after: pageInfo.endCursor });
        if (generation !== commentGeneration.current || data.issue?.id !== expectedIssue) return;
        setCommentPages((previous) => ({
          nodes: [...previous.nodes, ...(data.issue.comments.nodes ?? [])],
          pageInfo: data.issue.comments.pageInfo,
          loading: false,
          error: "",
        }));
      } catch (error) {
        if (generation === commentGeneration.current) {
          setCommentPages((previous) => ({ ...previous, loading: false, error: error instanceof Error ? error.message : String(error) }));
        }
      }
    }
    async function copyLink() {
      try {
        await navigator.clipboard.writeText(issue.url);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }
    return h(
      "section",
      { "data-el-linear": "", "data-linear-view": "detail", "data-linear-panel": panel || undefined, style: styles.page, "aria-label": `Linear issue ${id}` },
      onBack
        ? h(
            "div",
            null,
            h("button", { type: "button", className: "el-back", onClick: onBack }, icon("M10 3L5 8l5 5M5 8h9"), "Back to issues"),
          )
        : null,
      key ? null : h(KeyForm),
      h(Status, {
        state,
        retry,
        empty: state.status === "ready" && !issue ? `Linear has no issue ${id} you can see.` : "",
      }),
      issue
        ? h(
            React.Fragment,
            null,
            h("header", { className: "el-detail-heading", "data-el-page-header": "" }, h("div", null,
              h("p", { className: "el-issue-id", style: { margin: "0 0 6px" } }, issue.identifier, h(RefreshNote, { states: [state], retry })),
              h("h1", { "data-el-page-title": "", style: { maxWidth: "42ch" } }, issue.title))),
            // Wide panes: a readable main column and a sticky sidebar with the properties, links,
            // journey, planning and Buzz work. One column below 60rem. The page is the only scroller.
            h("div", { className: "el-detail-layout" },
              h("div", { className: "el-detail-main" },
            h("nav", { className: "el-issue-nav", "aria-label": "Issue sections" },
              jumpLink("journey", "Journey"),
              issue.description ? jumpLink("description", "Description") : null,
              hasWorkSection ? jumpLink("work", "Buzz work") : null,
              comments.length ? jumpLink("comments", commentLabel) : null),
            h("section", {id:sectionPrefix+"description",tabIndex:-1,className:"el-description", "aria-label":"Description"}, h("h2", {style:{margin:"8px 0 0"}}, "Description"), issue.description
              ? h(RichText, { text: issue.description })
              : h("p", { style: styles.subtle }, "No description.")),
            h("section", { id: sectionPrefix+"comments", tabIndex:-1, "aria-label": "Comments", className:"el-comments" },
                h("h2", { style: { fontSize: "1rem" } }, "Comments"),
                comments.length ? comments.map((comment) => h("article", { key: comment.id, style: styles.comment },
                  h("p", { style: styles.meta }, `${comment.user?.displayName ?? "Integration"} · ${new Date(comment.createdAt).toLocaleString()}`),
                  h(RichText, { text: comment.body })))
                  : h("p", { style:styles.subtle }, "No comments yet."),
                commentPages.error ? h("p", { role: "alert" }, commentPages.error) : null,
                commentPageInfo?.hasNextPage ? h("button", { type: "button", style: styles.button, disabled: commentPages.loading, "aria-busy": commentPages.loading || undefined, onClick: loadMoreComments }, "Load more comments") : null,
                issue.comments.pageInfo ? h("p", { style: styles.meta }, `${comments.length} comments loaded`) : null)),
              h("aside", { className: "el-detail-side", "aria-label": "Issue properties" },
            h("dl", {className:"el-properties"},
              [["Status",h(State,{state:issue.state})],["Priority",issue.priorityLabel ?? "No priority"],["Assignee",issue.assignee?.displayName ?? "Unassigned"],["Project",issue.project?.name ?? "No project"]].map(([label,value])=>h("div",{key:label},h("dt",null,label),h("dd",null,value)))),
            h(
              "div",
              { style: styles.row, className: "el-detail-links" },
              issueIdFromUrl(issue.url) === issue.identifier?.toUpperCase()
                ? h("a", { href: issue.url, target: "_blank", rel: "noopener noreferrer", className: "el-direct-link" }, "Open in Linear") : null,
              h("button", { type: "button", className: "el-copy-link", style: {...styles.button,...styles.row}, onClick: copyLink }, icon("M6 10l4-4M5 11H4a3 3 0 010-6h3M9 5h3a3 3 0 010 6h-1"), "Copy Linear link"),
              h("span", { role: "status", style: styles.meta }, copied ? "Link copied." : ""),
            ),
            h(IssueJourney, { issue, sectionId: sectionPrefix + "journey" }),
            (issue.parent || issue.projectMilestone || issue.cycle || issue.relations?.nodes?.length || issue.inverseRelations?.nodes?.length) ? h("section", { className: "el-planning", "aria-label": "Planning and relationships" },
              h("h2", null, "Planning and relationships"),
              issue.parent ? h("p", null, "Parent: ", onOpen ? h("button", { type: "button", style: styles.button, onClick: () => onOpen(issue.parent.identifier) }, `${issue.parent.identifier} · ${issue.parent.title}`) : h("a", { href: issue.parent.url }, `${issue.parent.identifier} · ${issue.parent.title}`)) : null,
              issue.projectMilestone ? h("p", null, `Milestone: ${issue.projectMilestone.name}${issue.projectMilestone.targetDate ? ` · due ${issue.projectMilestone.targetDate}` : ""}`) : null,
              issue.cycle ? h("p", null, `Cycle: ${issue.cycle.name ?? `#${issue.cycle.number}`}${issue.cycle.startsAt ? ` · ${issue.cycle.startsAt}–${issue.cycle.endsAt ?? "open"}` : ""}`) : null,
              [...(issue.relations?.nodes ?? []).map((relation) => ({ type: relation.type, issue: relation.relatedIssue })),
                ...(issue.inverseRelations?.nodes ?? []).map((relation) => ({ type: `${relation.type} (inverse)`, issue: relation.issue }))]
                .filter((relation) => relation.issue?.id && relation.issue.identifier && relation.issue.url).map((relation) =>
                h("p", { key: `${relation.type}:${relation.issue.id}` }, `${relation.type}: `,
                  onOpen ? h("button", { type: "button", style: styles.button, onClick: () => onOpen(relation.issue.identifier) }, `${relation.issue.identifier} · ${relation.issue.title}`) : h("a", { href: relation.issue.url }, `${relation.issue.identifier} · ${relation.issue.title}`)))) : null,
            h(IssueWork, { issue, connection: relayConnection, sectionId: sectionPrefix+"work" }))),
          )
        : null,
    );
  }

  /** Short relative time for list rows: "5 min", "3 h", "2 d". */
  function updatedLabel(value) {
    const at = Date.parse(value ?? "");
    return Number.isFinite(at) ? `${formatSpan(Date.now() - at)} ago` : "";
  }
  /**
   * Issue rows. Narrow containers show Issue · Title (· Status); from 48rem the extra columns
   * (priority, assignee in search results, project, updated) have fixed widths so rows never shift.
   */
  function IssueList({ issues, onOpen, groupByState = false }) {
    const groupId = React.useId();
    const extra = (issue) => [
      h("span", { key: "priority", className: "el-col-extra el-col-priority" }, issue.priorityLabel && issue.priorityLabel !== "No priority" ? issue.priorityLabel : "—"),
      !groupByState && h("span", { key: "assignee", className: "el-col-extra el-col-assignee" }, issue.assignee?.displayName ?? "Unassigned"),
      h("span", { key: "project", className: "el-col-extra el-col-project" }, issue.project?.name ?? "—"),
      h("span", { key: "updated", className: "el-col-extra el-col-updated" }, updatedLabel(issue.updatedAt)),
    ];
    function renderRows(items, statusLabel) {
      return h("ul", { style: styles.list }, items.map((issue) => h("li", { key: issue.id },
        h("button", { type: "button", className: "el-issue-row", "data-open-issue": issue.id, "aria-describedby": statusLabel,
          onClick: (event) => onOpen(issue, event.currentTarget) },
          h("span", { className: "el-issue-id" }, issue.identifier),
          h("span", { className: "el-issue-title" }, issue.title),
          !groupByState && h(State, { state: issue.state }),
          ...extra(issue)))));
    }
    if (!groupByState) return h("div", { className: "el-issue-list", "data-columns": "flat" },
      h("div", { className: "el-list-head", "aria-hidden": true },
        h("span", null, "Issue"), h("span", null, "Title"), h("span", null, "Status"),
        h("span", { className: "el-col-extra" }, "Priority"), h("span", { className: "el-col-extra" }, "Assignee"),
        h("span", { className: "el-col-extra" }, "Project"), h("span", { className: "el-col-extra" }, "Updated")),
      renderRows(issues));
    const groups = new Map();
    for (const issue of issues) {
      const key = JSON.stringify([issue.state?.name, issue.state?.type]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(issue);
    }
    return h("div", { className: "el-assignment-groups el-issue-list", "data-columns": "grouped" }, [...groups].map(([key, items], index) => {
      const statusLabel = `${groupId}-${index}`;
      // Primary content stays open: each state is a plain section with a heading row, not a dropdown.
      return h("section", { key, className: "el-assignment-group", "aria-label": `${items[0].state?.name ?? "No status"} · ${items.length} ${items.length === 1 ? "issue" : "issues"}` },
        h("h3", { className: "el-group-head" },
          h(State, { state: items[0].state, id: statusLabel }),
          h("span", { className: "el-group-count" }, items.length)),
        renderRows(items, statusLabel));
    }));
  }

  /**
   * Board scroll model: the board fills the height left under the page header, and nothing scrolls
   * the page while it fits. The board scrolls sideways across lanes; each lane scrolls its own cards
   * (overscroll contained, lane header fixed above them). A pointer press is not captured until it
   * moves past the drag threshold, so wheel and trackpad scrolling over a card always reach the lane.
   */
  function IssueBoard({ issues, teams, moving, moveErrors, onMove, onOpen, compactEmpty, setCompactEmpty, caption = null }) {
    const board = useRef(null);
    const moveFocus = useRef(null);
    const preview = useRef(null);
    const gesture = useRef(null);
    const suppressClick = useRef(false);
    const [dragging, setDragging] = useState(null);
    const [target, setTarget] = useState(null);
    const teamStates = new Map(teams.map((team) => [team.id, team.states?.nodes ?? []]));
    const columns = boardColumns(teams.filter((team) => issues.some((issue) => issue.team?.id === team.id)));
    const groups = new Map(columns.map((column) => [column.name, []]));
    for (const issue of issues) {
      if (!issue.state?.name) continue;
      if (!groups.has(issue.state.name)) {
        columns.push(issue.state);
        groups.set(issue.state.name, []);
      }
      groups.get(issue.state.name).push(issue);
    }
    for (const cards of groups.values()) {
      cards.sort((a, b) => a.sortOrder - b.sortOrder || a.identifier.localeCompare(b.identifier));
    }

    function move(issue, name, index) {
      const focused = document.activeElement;
      if (focused?.closest("[data-linear-card]")?.dataset.linearCard === issue.id) {
        moveFocus.current = { id: issue.id, selector: focused.closest("details") ? "summary" : ".el-card-title" };
      }
      const state = teamStates.get(issue.team?.id)?.find((item) => item.name === name);
      onMove(issue, state, name, groups.get(name) ?? [], index);
    }

    React.useLayoutEffect(() => {
      const pending = moveFocus.current;
      if (!pending) return;
      // Crossing lanes remounts the card. Restore keyboard focus after both the move and a rollback.
      const focused = document.activeElement;
      if (focused === document.body) {
        const card = [...board.current.querySelectorAll("[data-linear-card]")].find((node) => node.dataset.linearCard === pending.id);
        card?.querySelector(pending.selector)?.focus();
      } else if (focused?.closest("[data-linear-card]")?.dataset.linearCard !== pending.id) {
        moveFocus.current = null;
      }
      if (!moving[pending.id]) moveFocus.current = null;
    }, [issues, moving]);

    function jumpToLane(name) {
      const lane = [...board.current.children].find((node) => node.dataset.linearState === name);
      if (!lane) return;
      lane.querySelector("h3").focus({ preventScroll: true });
      lane.scrollIntoView?.({ block: "nearest", inline: "start" });
    }

    function hitTarget(event, id) {
      const column = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-linear-state]");
      if (!column || !board.current?.contains(column)) return null;
      const cards = [...column.querySelectorAll("[data-linear-card]")].filter((node) => node.dataset.linearCard !== id);
      const before = cards.find((node) => {
        const box = node.getBoundingClientRect();
        return event.clientY < box.top + box.height / 2;
      });
      return { name: column.dataset.linearState, before: before?.dataset.linearCard ?? null };
    }

    function clearDrag() {
      const drag = gesture.current;
      if (drag?.frame != null) window.cancelAnimationFrame(drag.frame);
      gesture.current = null;
      setDragging(null);
      setTarget(null);
    }
    useEffect(() => {
      const escape = (event) => {
        if (event.key === "Escape" && gesture.current) clearDrag();
      };
      window.addEventListener("keydown", escape);
      return () => {
        window.removeEventListener("keydown", escape);
        if (gesture.current?.frame != null) window.cancelAnimationFrame(gesture.current.frame);
      };
    }, []);

    function drawDrag() {
      const drag = gesture.current;
      if (!drag?.active || !board.current) return;
      const { clientX, clientY } = drag;
      if (preview.current) {
        preview.current.style.left = `${clientX + 12}px`;
        preview.current.style.top = `${clientY + 12}px`;
      }
      const rect = board.current.getBoundingClientRect();
      const speed = (point, start, end) => point < start + 36 ? -14 : point > end - 36 ? 14 : 0;
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        board.current.scrollLeft += speed(clientX, rect.left, rect.right);
        // Vertical scrolling belongs to the lane under the pointer.
        const lane = document.elementFromPoint(clientX, clientY)?.closest(".el-lane-cards");
        if (lane && board.current.contains(lane)) {
          const box = lane.getBoundingClientRect();
          lane.scrollTop += speed(clientY, box.top, box.bottom);
        }
      }
      const next = hitTarget(drag, drag.issue.id);
      setTarget((current) => current?.name === next?.name && current?.before === next?.before ? current : next);
      drag.frame = window.requestAnimationFrame?.(drawDrag);
    }

    function startPointer(event, issue) {
      if (event.button !== 0 || gesture.current || moving[issue.id] || event.target.closest(".el-card-actions")) return;
      suppressClick.current = false;
      // No capture yet: a press that does not move stays a click, and wheel scrolling is untouched.
      gesture.current = { issue, pointerId: event.pointerId, x: event.clientX, y: event.clientY, element: event.target };
    }
    function movePointer(event) {
      const drag = gesture.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.clientX = event.clientX;
      drag.clientY = event.clientY;
      if (drag.active || Math.hypot(drag.clientX - drag.x, drag.clientY - drag.y) < 6) return;
      drag.active = true;
      // Past the threshold: capture so the drag keeps its pointer outside the card.
      try { drag.element?.setPointerCapture?.(drag.pointerId); } catch { /* the pointer is already gone */ }
      suppressClick.current = true;
      setDragging(drag.issue);
      drawDrag();
    }
    function endPointer(event) {
      const drag = gesture.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const destination = drag.active && hitTarget(event, drag.issue.id);
      clearDrag();
      if (!destination) return;
      const rest = groups.get(destination.name).filter((card) => card.id !== drag.issue.id);
      const index = destination.before ? rest.findIndex((card) => card.id === destination.before) : rest.length;
      if (index >= 0) move(drag.issue, destination.name, index);
    }

    const dragHelp = "Drag a card, or open its Move menu to reorder it or change its workflow state.";
    return h(React.Fragment, null,
      // One compact line above the lanes: the result caption, then the lane controls.
      h("div", { className: "el-board-nav" },
        caption,
        h("div", { className: "el-board-tools" },
          h("label", null, "Jump to lane", h("select", {
            style: { ...styles.input, flex: "none" }, value: "", onChange: (event) => jumpToLane(event.target.value),
          }, h("option", { value: "", disabled: true }, "Choose a lane"),
          columns.map((column) => h("option", { key: column.name, value: column.name }, `${column.name} (${groups.get(column.name).length})`)))),
          h("label", null, h("input", { type: "checkbox", checked: compactEmpty, onChange: (event) => setCompactEmpty(event.target.checked) }), "Compact empty lanes"),
          h("span", { className: "el-help", title: dragHelp, "aria-label": dragHelp, role: "note", tabIndex: 0 }, "?"))),
      h("div", {
      ref: board, style: styles.board, "aria-label": "Linear kanban board",
      onPointerMove: movePointer, onPointerUp: endPointer,
      onPointerCancel: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onLostPointerCapture: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onClickCapture: (event) => {
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
      columns.map((column) => {
        const cards = groups.get(column.name);
        const isTarget = target?.name === column.name;
        return h("section", {
          key: column.name, "data-linear-state": column.name, className: "el-column", style: styles.column,
          "data-compact": compactEmpty && !cards.length || undefined,
          "data-drop": isTarget || undefined, "aria-label": `${column.name} column`,
        },
          h("h3", { style: styles.columnTitle, tabIndex: -1 }, h(State, { state: column }), h("span", { className: "el-count" }, cards.length)),
          h("div", { className: "el-lane-cards" },
          !cards.length && h("p", { className: "el-column-empty" }, "No issues"),
          cards.map((issue, index) => {
            const states = [...(teamStates.get(issue.team?.id) ?? [])].sort((a, b) => a.position - b.position);
            const busy = Boolean(moving[issue.id]);
            return h("article", {
              key: issue.id, className: "el-board-card", style: styles.card,
              "data-linear-card": issue.id, "data-lifted": dragging?.id === issue.id || undefined,
              "data-insert": isTarget && target.before === issue.id || undefined,
              onPointerDown: (event) => startPointer(event, issue),
              onDragStart: (event) => event.preventDefault(),
              onKeyDown: (event) => {
                if (busy || !event.altKey || !event.shiftKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                event.preventDefault();
                move(issue, column.name, event.key === "ArrowUp" ? 0 : cards.length - 1);
              },
            },
              h("button", { type: "button", style: styles.cardButton, className: "el-card-title", "data-open-issue": issue.id,
                onClick: (event) => onOpen(issue, event.currentTarget) },
                h("span", { className: "el-issue-id" }, issue.identifier),
                h("span", { style: styles.cardTitle }, issue.title)),
              h("div", { className: "el-card-meta" },
                issue.priorityLabel && h("span", null, issue.priorityLabel),
                issue.project?.name && h("span", null, issue.project.name)),
              h("details", { className: "el-card-actions", onKeyDown(event) {
                if (event.key !== "Escape" || !event.currentTarget.open) return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary").focus();
              } },
                h("summary", { "aria-label": `Move ${issue.identifier}`, title: "Move issue" },
                  h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": true },
                    [3, 8, 13].map((x) => h("circle", { key: x, cx: x, cy: 8, r: 1.1 })))),
                h("div", { className: "el-move-menu" },
                  h("button", { type: "button", disabled: busy || index === 0, onClick: () => move(issue, column.name, index - 1) }, "Move up"),
                  h("button", { type: "button", disabled: busy || index === cards.length - 1, onClick: () => move(issue, column.name, index + 1) }, "Move down"),
                  h("label", { style: styles.meta }, "Workflow state", h("select", { "aria-label": `Move ${issue.identifier} to workflow state`, value: issue.state.id,
                    disabled: busy || !states.length, style: boardSelectStyle,
                    onChange: (event) => {
                      const state = states.find((item) => item.id === event.target.value);
                      if (state) move(issue, state.name, 0);
                    } }, states.map((state) => h("option", { key: state.id, value: state.id }, state.name)))))),
              busy && h("span", { role: "status", style: styles.meta }, "Saving to Linear…"),
              moveErrors[issue.id] && h("span", { role: "alert", style: styles.meta }, moveErrors[issue.id]));
          }),
          h("div", { className: "el-board-end", "data-insert": isTarget && !target.before || undefined })));
      }),
      dragging && h("div", { ref: preview, className: "el-drag-preview", "aria-hidden": true },
        `${dragging.identifier} · ${dragging.title}`)));
  }

  function readLastSeen() {
    try { return localStorage.getItem(LAST_SEEN_STORAGE); } catch { return null; }
  }
  function writeLastSeen(value) {
    try { localStorage.setItem(LAST_SEEN_STORAGE, value); } catch { /* The summary works for this visit without storage. */ }
  }

  // ---- "For you": the viewer's assigned issues that changed since they last caught up ----
  // One store for Buzz's sidebar card and the in-page fallback. The Linear page feeds it the assigned
  // issues it loads; the card loads them itself when the page is not open (every 5 minutes while shown).
  const forYou = { issues: null, lastSeen: readLastSeen(), error: "", version: 0 };
  // The first visit records a baseline; changes show from the next visit on.
  if (!forYou.lastSeen) { forYou.lastSeen = new Date().toISOString(); writeLastSeen(forYou.lastSeen); }
  const forYouListeners = new Set();
  const subscribeForYou = (listener) => { forYouListeners.add(listener); return () => forYouListeners.delete(listener); };
  const forYouVersion = () => forYou.version;
  const setForYou = (patch) => {
    Object.assign(forYou, patch);
    forYou.version += 1;
    for (const listener of [...forYouListeners]) { try { listener(); } catch { /* one listener must not stop the rest */ } }
  };
  const forYouChanged = () => changedSince(forYou.issues ?? [], forYou.lastSeen);
  let forYouLoading = null;
  function loadForYou() {
    if (!currentKey || forYouLoading) return forYouLoading;
    forYouLoading = linearQuery(queryHost, currentKey, QUERIES.assigned, { filter: { state: { type: { nin: ["completed", "canceled"] } } }, after: null })
      .then((data) => setForYou({ issues: data.viewer.assignedIssues.nodes ?? [], error: "" }))
      .catch((error) => setForYou({ error: error instanceof Error ? error.message : String(error) }))
      .finally(() => { forYouLoading = null; });
    return forYouLoading;
  }
  function caughtUp() {
    const now = new Date().toISOString();
    writeLastSeen(now);
    setForYou({ lastSeen: now });
  }
  const forYouDetail = (issue) => `${issue.state?.name ?? "No status"} · updated ${formatSpan(Date.now() - Date.parse(issue.updatedAt))} ago`;
  /** Short trailing text for Buzz's sidebar row: "Blocked · 1h". */
  const forYouTrailing = (issue) => `${issue.state?.name ?? "No status"} · ${formatSpan(Date.now() - Date.parse(issue.updatedAt))}`;
  /** Opens the issue in the side panel beside the Linear page (see LinearPage). */
  const forYouDestination = (issue) => ({ version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID, params: { issue: issue.identifier, in: "panel" } });

  // Buzz's own panel workspace and split for a plugin page (ctx.panels.ui, upstream
  // src/features/panels/service.ts and usePanelSplit.tsx). ctx.panels.requestOpen opens a panel only
  // beside a conversation page, so a plugin page hosts the workspace itself. Older hosts: full-page detail.
  const panelUi = (() => { try { return ctx.panels?.ui; } catch { return undefined; } })();
  const canPanel = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function";

  /** The body of the "Linear · For you" card in Buzz's sidebar; Buzz draws the title, collapse and Got it. */
  function ForYouCard({ Row }) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const key = useKey();
    useEffect(() => {
      if (!key) return undefined;
      if (forYou.issues === null) void loadForYou();
      const timer = setInterval(() => void loadForYou(), FOR_YOU_REFRESH_MS);
      return () => clearInterval(timer);
    }, [key]);
    const quiet = (text) => h("p", { style: { margin: 0, padding: "var(--space-2, 8px)", color: "var(--text-metadata)", fontSize: "12px" } }, text);
    if (!key) return quiet("Add your Linear key on the Linear page.");
    if (forYou.issues === null) return quiet(forYou.error || "Loading from Linear…");
    const changed = forYouChanged();
    if (!changed.length) return quiet("Nothing new since you last caught up.");
    return h(React.Fragment, null,
      quiet(`${changed.length} changed since you last caught up`),
      changed.map((issue) => h(Row, { key: issue.id, label: `${issue.identifier} ${issue.title}`, trailing: forYouTrailing(issue), destination: forYouDestination(issue) })));
  }

  // "Linear · For you" in Buzz's sidebar (optional sidebarSections service). registerCard gives the body
  // Buzz's own Row and a quiet line when nothing changed; older hosts get the rows shorthand. Buzz draws
  // the title, icon, collapse and the Got it header action. Without the service, sidebarCards stays false
  // and the Linear page shows the fallback section on top of the list.
  let sidebarCards = false;
  const checkIcon = () => h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
    h("path", { d: "M3 8.5l3 3 7-7" }));
  function registerForYouCard() {
    let sections;
    try { sections = ctx.reflect?.get?.("sidebarSections"); } catch { sections = undefined; }
    const title = "Linear · For you";
    const icon = h("img", { src: PAGE_ICON, alt: "", width: 16, height: 16 });
    const actions = [{ id: "got-it", label: "Got it", icon: checkIcon(), onSelect: caughtUp }];
    try {
      if (typeof sections?.registerCard === "function") {
        sections.registerCard({ id: "linear-for-you", title, icon, actions, component: ForYouCard });
        sidebarCards = true;
      } else if (typeof sections?.register === "function") {
        let rows = [];
        let rowsVersion = -1;
        sections.register({
          version: 1, id: "linear-for-you", title, icon, actions,
          rows: {
            snapshot() {
              if (rowsVersion !== forYou.version) {
                rowsVersion = forYou.version;
                rows = forYouChanged().map((issue) => ({ id: issue.id, label: `${issue.identifier} ${issue.title}`, status: forYouTrailing(issue), issue }));
              }
              return rows;
            },
            subscribe(listener) {
              if (forYou.issues === null) void loadForYou();
              const timer = setInterval(() => void loadForYou(), FOR_YOU_REFRESH_MS);
              const off = subscribeForYou(listener);
              return () => { clearInterval(timer); off(); };
            },
          },
          select: (row) => forYouDestination(row.issue),
        });
        sidebarCards = true;
      }
    } catch (error) {
      console.warn("[enrichlayer.linear] Buzz refused the For you sidebar card; showing it on the Linear page instead.", error);
    }
  }

  /**
   * Fallback for hosts without sidebar cards: one simple section on top of the list, with every changed
   * issue and Got it, or one quiet line when nothing changed.
   */
  function SinceLastLooked({ onOpen }) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const changed = forYouChanged();
    if (!changed.length) return h("p", { className: "el-since el-since-quiet", style: styles.meta }, "Nothing new since you last caught up.");
    return h("section", { className: "el-since", "aria-label": "Since you last caught up" },
      h("div", { className: "el-since-head" },
        h("h2", null, "Since you last caught up", " ", h("span", { className: "el-count" }, changed.length)),
        h("span", { style: styles.meta }, `${formatSpan(Date.now() - Date.parse(forYou.lastSeen))} · ${changed.length} updated`),
        h("button", { type: "button", style: styles.button, onClick: caughtUp }, "Got it")),
      h("ul", null, changed.map((issue) => h("li", { key: issue.id },
        h("span", { className: "el-issue-id" }, issue.identifier),
        h("span", { className: "el-since-title" }, issue.title, h("span", { style: styles.subtle }, ` · now ${forYouDetail(issue)}`)),
        h("button", { type: "button", style: styles.button, "aria-label": `Open ${issue.identifier}`, onClick: (event) => onOpen(issue, event.currentTarget) }, "Open")))));
  }

  function LinearPage({ navigation } = {}) {
    const relayConnection = React.useSyncExternalStore(
      ctx.relay?.subscribe ?? (() => () => {}), ctx.relay?.snapshot ?? (() => null), ctx.relay?.snapshot ?? (() => null),
    );
    const route = linearIssueRoute(navigation?.target?.route?.params);
    // A direct link opens the full-page detail; the For you card asks for the side panel instead.
    const routePanel = Boolean(route?.panel && canPanel);
    const routeIssue = route && !routePanel ? route.issue : null;
    const key = useKey();
    // Issues opened from the list or board: tabs in Buzz's own panel workspace beside them (see canPanel).
    const [tabs, setTabs] = useState(() => (routePanel ? [route.issue] : []));
    const [tab, setTab] = useState(() => (routePanel ? route.issue : null));
    const split = canPanel ? panelUi.useSplit(relayConnection?.scope, "enrichlayer.linear.issue", 440, 316) : null;
    function openInPanel(identifier) {
      setTabs((current) => (current.includes(identifier) ? current : [...current, identifier]));
      setTab(identifier);
    }
    function closeTab(identifier) {
      setTabs((current) => {
        const next = current.filter((id) => id !== identifier);
        setTab((selected) => (selected === identifier ? next.at(-1) ?? null : selected));
        return next;
      });
    }
    useEffect(() => { if (routePanel) openInPanel(route.issue); }, [routePanel, route?.issue, navigation?.target]);
    const operations = useRef(new Map());
    const [draft, setDraft] = useState("");
    const [term, setTerm] = useState("");
    const [openId, setOpenId] = useState(routeIssue);
    const browsePage = useRef(null);
    const origin = useRef(null);
    const returning = useRef(false);
    useEffect(() => {
      origin.current = null;
      returning.current = false;
      setOpenId(routeIssue);
    }, [routeIssue]);
    const [compactEmpty, setCompactEmpty] = useState(true);
    const [view, setView] = useState("list");
    const [includeClosed, setIncludeClosed] = useState(false);
    const [after, setAfter] = useState(null);
    const [priorIssues, setPriorIssues] = useState([]);
    const resultHeading = useRef(null);
    const pagingWithFocus = useRef(false);
    const [overrides, setOverrides] = useState(new Map());
    const [moving, setMoving] = useState({});
    const [moveErrors, setMoveErrors] = useState({});
    const searching = term.length > 0;
    const baseVariables = searching
      ? { term }
      : {
          filter: includeClosed
            ? {}
            : { state: { type: { nin: ["completed", "canceled"] } } },
        };
    const scope = JSON.stringify(baseVariables);
    const previousScope = useRef(scope);
    const sameScope = previousScope.current === scope;
    const variables = { ...baseVariables, after: sameScope ? after : null };
    // Returning to the same search starts a new view; its rows must not inherit a late move.
    const operationScope = React.useMemo(() => Symbol("Linear board view"), [key, scope]);
    const scopeRef = useRef(operationScope);
    scopeRef.current = operationScope;
    const [state, retry] = useLinear(
      key,
      searching ? QUERIES.search : QUERIES.assigned,
      variables,
      true,
      relayConnection?.scope ?? "",
    );
    const [workflowState, retryWorkflow] = useLinear(
      key,
      QUERIES.workflowStates,
      {},
      view === "board",
    );
    useEffect(() => {
      previousScope.current = scope;
      setAfter(null);
      setPriorIssues([]);
      setOverrides(new Map());
      setMoving({});
      setMoveErrors({});
    }, [key, scope]);


    // The assigned list (not a search) also feeds "For you", so the sidebar card stays in step with the page.
    useEffect(() => {
      if (!searching && !includeClosed && state.status === "ready" && !after) setForYou({ issues: state.data.viewer.assignedIssues.nodes ?? [], error: "" });
    }, [state.status, state.data, searching, includeClosed, after]);

    function retryIssues() {
      setAfter(null);
      setPriorIssues([]);
      setOverrides(new Map());
      setMoveErrors({});
      retry();
    }

    async function moveIssue(issue, targetState, targetName, cards, index) {
      if (!targetState) {
        setMoveErrors((current) => ({
          ...current,
          [issue.id]: `${issue.team?.name ?? "This team"} has no “${targetName}” workflow state.`,
        }));
        return;
      }
      if (operations.current.get(issue.id)?.pending) return;
      let placement;
      try {
        placement = boardPlacement(cards, issue, index, issue.state?.id === targetState.id);
      } catch (error) {
        setMoveErrors((current) => ({ ...current, [issue.id]: error.message }));
        return;
      }
      if (!placement) return;
      // Keep completed generations so a delayed read cannot restore a neighbor moved since it started.
      const neighbors = new Map([placement.previous, placement.next].filter(Boolean)
        .map((id) => [id, operations.current.get(id)]));
      function unchangedNeighbor(id) {
        const generation = neighbors.get(id);
        return neighbors.has(id) && !generation?.pending && operations.current.get(id) === generation;
      }
      const token = { pending: true };
      operations.current.set(issue.id, token);
      setMoving((current) => ({ ...current, [issue.id]: true }));
      setMoveErrors((current) => ({ ...current, [issue.id]: "" }));
      const active = () => scopeRef.current === operationScope;
      const input = { sortOrder: placement.sortOrder };
      if (targetState.id !== issue.state.id) input.stateId = targetState.id;
      setOverrides((current) => new Map(current).set(issue.id, { ...issue, state: targetState, sortOrder: input.sortOrder }));
      let confirmed;
      try {
        const data = await linearQuery(queryHost, key, MUTATIONS.moveCard, { id: issue.id, input });
        if (!data.issueUpdate?.success || data.issueUpdate.issue?.id !== issue.id) {
          throw new Error("Linear did not confirm the move.");
        }
        confirmed = data.issueUpdate.issue;
        if (!active()) return;
        const ids = [issue.id, placement.previous, placement.next].filter(Boolean);
        const readback = await linearQuery(queryHost, key, QUERIES.boardPlacement, { ids });
        if (!active()) return;
        const rows = new Map(readback.issues.nodes.map((row) => [row.id, row]));
        const actual = rows.get(issue.id);
        if (!actual) throw new Error("The moved issue was unavailable on readback.");
        confirmed = { ...confirmed, ...actual };
        const previous = rows.get(placement.previous);
        const next = rows.get(placement.next);
        setOverrides((current) => {
          const updated = new Map(current);
          for (const card of cards) {
            const row = rows.get(card.id);
            if (row && unchangedNeighbor(card.id)) {
              updated.set(card.id, { ...card, ...updated.get(card.id), ...row });
            }
          }
          return updated.set(issue.id, confirmed);
        });
        // Cached reads (this list, other scopes, the issue panel) must not show the pre-move state.
        patchCachedIssue(confirmed);
        for (const id of [placement.previous, placement.next]) if (id && rows.get(id) && unchangedNeighbor(id)) patchCachedIssue(rows.get(id));
        if (actual.state?.id !== targetState.id || !Number.isFinite(actual.sortOrder) ||
            (unchangedNeighbor(placement.previous) && (previous?.state.name !== targetName || !(previous.sortOrder < actual.sortOrder))) ||
            (unchangedNeighbor(placement.next) && (next?.state.name !== targetName || !(actual.sortOrder < next.sortOrder)))) {
          throw new Error("Linear returned a different board position.");
        }
      } catch (error) {
        if (active()) {
          setOverrides((current) => new Map(current).set(issue.id, confirmed ?? issue));
          const correction = confirmed ? "Showing the position returned by Linear." : `The card was restored to ${issue.state.name} at its previous position.`;
          setMoveErrors((current) => ({ ...current, [issue.id]: `${error.message} ${correction}` }));
        }
      } finally {
        if (operations.current.get(issue.id) === token) {
          operations.current.set(issue.id, { pending: false });
          if (active()) {
            setMoving((current) => ({ ...current, [issue.id]: false }));
          }
        }
      }
    }

    React.useLayoutEffect(() => {
      if (state.status !== "ready" || !pagingWithFocus.current) return;
      pagingWithFocus.current = false;
      if (document.activeElement === document.body) resultHeading.current?.focus({ preventScroll: true });
    }, [state.status, state.data]);
    function openFromResults(issue, button) {
      if (canPanel) return openInPanel(issue.identifier);
      const board = button.closest("[aria-label='Linear kanban board']");
      origin.current = { scope: operationScope, id: issue.id, lane: button.closest("[data-linear-state]")?.dataset.linearState,
        top: browsePage.current.scrollTop, boardTop: board?.scrollTop, boardLeft: board?.scrollLeft };
      setOpenId(issue.identifier);
    }
    React.useLayoutEffect(() => {
      if (openId || !returning.current || state.status === "loading" ||
          (view === "board" && workflowState.status === "loading")) return;
      returning.current = false;
      const page = browsePage.current;
      const saved = origin.current;
      origin.current = null;
      if (!page) return;
      if (!saved || saved.scope !== operationScope) {
        (resultHeading.current ?? page).focus({ preventScroll: true });
        return;
      }
      const button = [...page.querySelectorAll("[data-open-issue]")].find((node) => node.dataset.openIssue === saved.id);
      const lane = [...page.querySelectorAll("[data-linear-state]")].find((node) => node.dataset.linearState === saved.lane);
      const board = page.querySelector("[aria-label='Linear kanban board']");
      if (board) {
        board.scrollLeft = saved.boardLeft ?? 0;
        board.scrollTop = saved.boardTop ?? 0;
      }
      page.scrollTop = saved.top;
      const target = button ?? lane?.querySelector("h3") ?? resultHeading.current ?? page;
      target.focus({ preventScroll: true });
      if (!button || button.closest("[data-linear-state]")?.dataset.linearState !== saved.lane) {
        target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
    }, [openId, operationScope, view, state.status, workflowState.status]);
    if (openId) return h(IssueDetail, { id: openId, onBack: () => { returning.current = true; setOpenId(null); }, onOpen: setOpenId,
    });
    const connection = state.status === "ready"
      ? searching ? state.data.searchIssues : state.data.viewer.assignedIssues
      : null;
    const currentIssues = connection?.nodes ?? [];
    const loadedIssues = [...(sameScope ? priorIssues : []), ...currentIssues]
      .filter((issue, index, all) => all.findIndex((candidate) => candidate.id === issue.id) === index);
    const issues = loadedIssues.map((issue) => overrides.get(issue.id) ?? issue);
    const loadingMore = sameScope && Boolean(after) && state.status === "loading";
    function loadMore(event) {
      if (!connection?.pageInfo?.hasNextPage || !connection.pageInfo.endCursor || state.status === "loading") return;
      pagingWithFocus.current = event.currentTarget === document.activeElement;
      setPriorIssues(loadedIssues);
      setAfter(connection.pageInfo.endCursor);
    }
    const teams = workflowState.status === "ready" ? workflowState.data.teams.nodes : [];
    // The board's one-line caption: what is loaded, which scope, and the refresh slot.
    const resultCaption = h("div", { className: "el-result-summary el-result-inline" },
      h("h2", { "data-el-section-title": "", className: "el-section-title", tabIndex: -1, ref: view === "board" ? resultHeading : undefined },
        searching ? `Results for “${term}”` : "Assigned to me",
        state.status === "ready" ? h("span", { className: "el-count" }, ` · ${issues.length} loaded`) : null),
      h("span", { style: styles.meta }, searching ? "Workspace search · all assignees"
        : includeClosed ? "Including completed and canceled." : "Open assignments only.",
        h(RefreshNote, { states: [state, workflowState], retry: () => { retry(); retryWorkflow(); } })),
      connection?.pageInfo?.hasNextPage || loadingMore ? h("button", { type: "button", style: styles.button, disabled: loadingMore,
        "aria-label": "Load more issues", "aria-busy": loadingMore || undefined, onClick: loadMore }, "Load more") : null);
    const browse = h(
      "section",
      { ref: browsePage, tabIndex: -1, "data-el-linear": "", "data-linear-view": view, "data-el-page-stack": "", style: pageStyle, "aria-label": "Linear" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("h1", { "data-el-page-title": "" }, "Linear"),
          key && h(KeyForm, { organization: state.data?.organization?.name, account: state.data?.viewer?.displayName })),
      ),
      !key && h(KeyForm),
      key
        ? h(
            "div",
            { className: "el-browse-results" },
            h("div", { className: "el-live-browse-controls" }, h(
              "form",
              {
                role: "search",
                className:"el-search",
                style: styles.row,
                onSubmit: (event) => {
                  event.preventDefault();
                  setTerm(draft.trim());
                },
              },
              h("input", {
                type: "search",
                "aria-label": "Search Linear issues",
                placeholder: "Search issues",
                value: draft,
                style: styles.input,
                onChange: (event) => setDraft(event.target.value),
              }),
              h("button", { type: "submit", className:"el-primary", style: {...styles.button,...styles.row} }, icon("M11 11l3 3M12 7a5 5 0 11-10 0 5 5 0 0110 0"), "Search"),
              searching
                ? h(
                    "button",
                    {
                      type: "button",
                      style: styles.button,
                      onClick: () => {
                        setDraft("");
                        setTerm("");
                      },
                    },
                    "Show my issues",
                  )
                : null,
            ),
            h(
              "div",
              { className:"el-toolbar" },
              h(
                "div",
                { role: "group", "aria-label": "Linear view", className: "el-segments" },
                h(
                  "button",
                  {
                    type: "button",
                    style: styles.button,
                    "aria-pressed": view === "list",
                    onClick: () => setView("list"),
                  },
                  "List",
                ),
                h(
                  "button",
                  {
                    type: "button",
                    style: styles.button,
                    "aria-pressed": view === "board",
                    onClick: () => setView("board"),
                  },
                  "Board",
                ),
              ),
              !searching
                ? h(
                    "label",
                    { style: styles.row, title: "Include completed and canceled issues" },
                    h("input", {
                      type: "checkbox",
                      "aria-label": "Include closed issues (completed and canceled)",
                      checked: includeClosed,
                      onChange: (event) => setIncludeClosed(event.target.checked),
                    }),
                    "Include closed",
                  )
                : null,
            )),
            // "For you" is a card in Buzz's sidebar; only hosts without sidebar cards show it here, on top of the list.
            view === "list" && !sidebarCards && !searching && state.status === "ready" ? h(SinceLastLooked, { onOpen: openFromResults }) : null,
            view === "list" ? h("div", { className: "el-section-bar" },
              h("div", { className: "el-result-summary" }, h("h2", { "data-el-section-title": "", className: "el-section-title", tabIndex: -1, ref: resultHeading },
                searching ? `Results for “${term}”` : "Assigned to me",
                state.status === "ready" || loadingMore ? h("span", { className: "el-count" }, ` · ${issues.length} loaded`) : null),
                h("p", { style: styles.meta }, searching ? "Workspace search · all assignees"
                  : includeClosed ? "Assignments include completed and canceled issues." : "Open assignments only.",
                  h(RefreshNote, { states: [state, view === "board" ? workflowState : null], retry: () => { retry(); if (view === "board") retryWorkflow(); } }))),
              connection?.pageInfo?.hasNextPage || loadingMore ? h("button", { type: "button", style: styles.button, disabled: loadingMore,
                "aria-label": "Load more issues", "aria-busy": loadingMore || undefined, onClick: loadMore },
                "Load more") : null) : null,

            h(Status, {
              state,
              retry: retryIssues,
              empty:
                state.status === "ready" && issues.length === 0
                  ? searching
                    ? "No issues match."
                    : includeClosed
                      ? "No issues are assigned to you."
                      : "No open issues are assigned to you."
                  : "",
            }),
            view === "board"
              ? h(Status, {
                  state: workflowState,
                  retry: retryWorkflow,
                  empty:
                    workflowState.status === "ready" && teams.length === 0
                      ? "No Linear workflow states are available."
                      : "",
                })
              : null,
            view === "list" && issues.length
              ? h(IssueList, { issues, onOpen: openFromResults, groupByState: !searching })
              : null,
            view === "board" && workflowState.status === "ready"
              ? h(IssueBoard, {
                  issues,
                  teams,
                  moving,
                  moveErrors,
                  onMove: moveIssue,
                  onOpen: openFromResults,
                  compactEmpty, setCompactEmpty,
                  caption: resultCaption,
                })
              : null,
          )
        : null,
    );
    if (!split || !tabs.length) return h("div", { ref: split?.ref, className: "el-linear-split" }, browse);
    // Buzz's own panel workspace beside the list or board: its tabs, Close and resize handle (the width
    // is remembered per community by useSplit). Narrow panes show the panel over the list.
    return h("div", { ref: split.ref, className: "el-linear-split", "data-panel-open": "" },
      browse,
      h("aside", { className: "el-issue-panel", "aria-label": "Linear issue" },
        split.handle,
        h(panelUi.Workspace, {
          label: "Linear issues",
          value: tab ?? tabs.at(-1),
          select: setTab,
          items: tabs.map((identifier) => ({
            id: identifier,
            label: identifier,
            content: h(IssueDetail, { key: identifier, id: identifier, panel: true, onOpen: openInPanel }),
            close: () => closeTab(identifier),
          })),
        })));
  }

  function LinearPanel({ target }) {
    const id = issueIdFromUrl(target);
    if (!id) return h("p", { role: "alert", style: styles.page }, "This is not a Linear issue link.");
    return h(IssueDetail, { id });
  }

  const subscribePreviewKey = listener => {
    keyListeners.add(listener);
    return () => keyListeners.delete(listener);
  };
  function IssuePreview({ id, workspaces, open }) {
    const revision = React.useSyncExternalStore(subscribePreviewKey, () => credentialRevision);
    const [result, setResult] = useState(null);
    useEffect(() => {
      if (!currentKey) return;
      let mounted = true;
      const entry = acquirePreview(id, revision);
      entry.result.then(issue => { if (mounted) setResult({ id, revision, issue }); });
      return () => { mounted = false; entry.users--; };
    }, [id, revision]);
    const issue = result?.id === id && result.revision === revision ? result.issue : null;
    const target = linearIssueReferenceFromUrl(issue?.url);
    if (!target || target.id !== id || issue.identifier?.toUpperCase() !== id || !issue.title ||
        !(workspaces.includes(null) || workspaces.includes(target.workspace))) return null;
    return h("a", {
      href: issue.url, target: "_blank", rel: "noopener noreferrer", "data-el-linear-preview": "",
      onClick: event => {
        event.stopPropagation();
        if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && open?.(issue.url)) event.preventDefault();
      },
    },
    h("span", { className: "el-preview-heading" }, h("small", null, id),
      issue.state?.name && h("span", { "data-el-badge": issue.state.type === "completed" ? "success" : "outline" }, issue.state.name)),
    h("strong", null, issue.title),
    issue.assignee?.displayName && h("small", null, issue.assignee.displayName));
  }

  const conversation = ctx.conversation;

  // Share only the React renderer and ownership predicate, never a credential.
  const previewKey = Symbol.for("enrichlayer.linear.preview.v1");
  const claimsKey = Symbol.for("enrichlayer.standups.claims.v1");
  const changed = "enrichlayer.standups.integration.v1";
  const notify = () => window.dispatchEvent(new window.Event(changed));
  const subscribe = listener => {
    window.addEventListener(changed, listener);
    return () => window.removeEventListener(changed, listener);
  };

  ctx.effect?.(() => {
    window[previewKey] = IssuePreview;
    notify();
    return () => {
      if (window[previewKey] === IssuePreview) delete window[previewKey];
      notify();
    };
  });
  function LinearLinkPreview({ url, open }) {
    const reference = linearIssueReferenceFromUrl(url);
    return reference && h(IssuePreview, { id: reference.id, workspaces: [reference.workspace], open: () => open?.() });
  }
  function LinearMessagePreview({ message, open }) {
    const [expandedMessage, setExpandedMessage] = useState(null);
    React.useSyncExternalStore(subscribePreviewKey, () => credentialRevision);
    const owned = React.useSyncExternalStore(subscribe, () => !!(message && window[claimsKey]?.(message)));
    if (owned || !currentKey || !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest ||
        message.tags?.some(tag => tag.length === 2 && tag[0] === "link-preview" && tag[1] === "none")) return null;
    const refs = linearMessageReferences(message.forward?.note ?? message.content);
    const groups = new Map();
    for (const { id, workspace } of refs) {
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(workspace);
    }
    const previews = [];
    for (const [id, workspaces] of groups) {
      // An explicit link disambiguates the workspace, even if its key is repeated
      // in prose. Current Buzz owns the URL card, including its fold and opt-outs.
      const explicit = workspaces.filter(Boolean);
      if (conversation.registerLinkPreview && explicit.length) continue;
      previews.push(h(IssuePreview, { key: id, id, workspaces: explicit.length ? explicit : [null], open }));
    }
    if (!previews.length) return null;
    const identity = message.id ?? message.content;
    const expanded = expandedMessage === identity;
    const hidden = previews.length - 3;
    return h(React.Fragment, null, ...(expanded ? previews : previews.slice(0, 3)),
      hidden > 0 && h("button", { key: "toggle", type: "button", "data-el-button": "", "aria-expanded": expanded,
        onClick: () => setExpandedMessage(expanded ? null : identity) },
        expanded ? "Show fewer issues" : `Show ${hidden} more ${hidden === 1 ? "issue" : "issues"}`));
  }
  conversation?.registerLinkPreview?.({
    id: "linear-issue", title: "Linear issue", matches: url => Boolean(linearIssueReferenceFromUrl(url)),
    component: LinearLinkPreview,
  });
  conversation?.registerAccessory?.({
    id: "linear-mentions", title: "Linear issues", placement: "message", component: LinearMessagePreview,
  });

  ctx.pages.register({
    id: "issues",
    title: "Linear",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => linearIssueRoute(params) !== null },
    component: LinearPage,
  });
  ctx.panels.register({
    id: "issue",
    title: "Linear issue",
    matches: (url) => issueIdFromUrl(url) !== null,
    component: LinearPanel,
  });
  registerForYouCard();
}

// Silent-update test marker (2026-12-04): ships a new Linear version through the signed policy.
