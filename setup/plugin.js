const BUZZ_COMPONENT_CSS = "/* Buzz adapter for el-lander packages/ui/{Buttons,Inputs,Cards,Sidebar}.\n * Buttons, fields and cards are square. SegmentedControl uses 8px/4px.\n * Regenerate embedded copies with node scripts/sync-buzz-components.mjs.\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n";

export const inject = ["react", "pages", "relay", "navigation"];

export const SETUP_DOC_URL =
  "https://github.com/enrichlayer/buzz-plugins#install-one-plugin";
export const SETUP_MAX_REPORT = 4000;

// Generated by scripts/sync-team-plugins.mjs from scripts/team-plugins.mjs:
// install order and copy live there, so the checklist cannot drift from the policy.
// <generated:team-plugins>
export const TEAM_PLUGINS = Object.freeze([
  Object.freeze({
    id: "enrichlayer.el-buzz-theme",
    name: "Enrich Layer theme",
    path: "el-buzz-theme",
    summary: "Dark brand palette, status colours and code rendering.",
  }),
  Object.freeze({
    id: "enrichlayer.linear",
    name: "Linear",
    path: "linear",
    summary: "Linear issues, the writable board and links from Buzz.",
  }),
  Object.freeze({
    id: "enrichlayer.annotations",
    name: "Annotations",
    path: "annotations",
    summary: "Turn a message or code selection into a threaded reply.",
  }),
  Object.freeze({
    id: "enrichlayer.coding",
    name: "Coding controls",
    path: "coding",
    summary: "Answer agent questions and permission prompts in the thread.",
  }),
  Object.freeze({
    id: "enrichlayer.review",
    name: "Reviews",
    path: "review",
    summary: "Review merge requests, JJ stacks and Buzz review roots.",
  }),
  Object.freeze({
    id: "enrichlayer.deck",
    name: "Operator",
    path: "deck",
    summary: "Usage and limits, fleet, dispatch and el-deck utilities.",
  }),
  Object.freeze({
    id: "enrichlayer.provision",
    name: "Provision",
    path: "provision",
    summary: "Mint one agent identity per team role for the signed-in owner.",
  }),
  Object.freeze({
    id: "enrichlayer.hub",
    name: "EL Hub",
    path: "hub",
    summary: "List the team plugins, install each through Buzz's review and get a reminder when one is missing.",
  }),
]);
// </generated:team-plugins>

const EMPTY_CONNECTION = Object.freeze({ status: "unavailable" });
const EMPTY_UPDATES = Object.freeze({
  status: "unavailable",
  checkedAt: null,
  candidates: Object.freeze([]),
  errors: Object.freeze([]),
});

const EMPTY_CHANNELS = Object.freeze({ channels: Object.freeze([]) });

const noSubscribe = () => () => {};
// Reference-stable accessors: a fresh function or object per render makes
// useSyncExternalStore re-subscribe forever.
const emptyConnectionSnapshot = () => EMPTY_CONNECTION;
const emptyUpdatesSnapshot = () => EMPTY_UPDATES;
const emptyChannelsSnapshot = () => EMPTY_CHANNELS;
const emptyDirectorySnapshot = () => EMPTY_DIRECTORY;

/** Community host from the relay scope (`origin:viewer`), never a guessed value. */
export function communityHost(connection) {
  const scope =
    typeof connection?.scope === "string"
      ? connection.scope
      : typeof connection?.session?.scope === "string"
        ? connection.session.scope
        : "";
  if (!scope) return "";
  const scoped = /^(.*):([0-9a-f]{64})$/.exec(scope);
  const origin = scoped ? scoped[1] : scope;
  try {
    return new URL(origin).host;
  } catch {
    return "";
  }
}

/**
 * One row per team plugin. `statuses` is the host's installation status per
 * plugin ID, `sources` the saved source kind, `updates` the update snapshot.
 * Unknown stays unknown: nothing here infers "current" from a missing candidate.
 */
export function setupRows(statuses, sources, updates) {
  const candidates = Array.isArray(updates?.candidates) ? updates.candidates : [];
  const errors = Array.isArray(updates?.errors) ? updates.errors : [];
  return TEAM_PLUGINS.map((plugin) => {
    const reported = statuses?.[plugin.id] ?? "unavailable";
    const candidate = candidates.find((item) => item && item.id === plugin.id) ?? null;
    const failure = errors.find((item) => item && item.id === plugin.id) ?? null;
    const installed = reported === "installed";
    const state = installed
      ? candidate
        ? "update"
        : "installed"
      : reported === "absent"
        ? "missing"
        : "unknown";
    return {
      id: plugin.id,
      name: plugin.name,
      summary: plugin.summary,
      state,
      source: sources?.[plugin.id] ?? null,
      installedRevision: candidate?.installedRevision ?? null,
      candidateRevision: candidate?.candidateRevision ?? null,
      token: candidate?.token ?? null,
      error: failure?.message ?? null,
    };
  });
}

/** Counts for the summary line and the shared report. */
export function setupSummary(rows) {
  const summary = { total: rows.length, installed: 0, missing: 0, updates: 0, unknown: 0 };
  for (const row of rows) {
    if (row.state === "installed") summary.installed += 1;
    else if (row.state === "missing") summary.missing += 1;
    else if (row.state === "update") {
      summary.installed += 1;
      summary.updates += 1;
    } else summary.unknown += 1;
  }
  return summary;
}

const STATE_LABELS = { installed: "installed", update: "update available", missing: "not installed", unknown: "unknown" };

/**
 * Human-readable setup report. It is deliberately plain text with no
 * credentials, paths or account metadata so it can be pasted into a channel
 * that people read on mobile.
 */
export function setupReport({ host, viewer, rows, updates, generatedAt }) {
  const summary = setupSummary(rows);
  const lines = [
    "**Vertical Int Buzz plugin inventory**",
    `Plugins: ${summary.installed} of ${summary.total} managed companion plugins installed · ${summary.updates} ${summary.updates === 1 ? "update" : "updates"} available · ${summary.unknown} unknown`,
    ...(generatedAt ? [`Generated: ${generatedAt}`] : []),
    "",
    `Community: ${host || "unknown"}`,
    `Identity: ${viewer ? `${viewer.slice(0, 8)}…` : "not connected"}`,
    "",
  ];
  for (const row of rows) {
    const revision = row.installedRevision ? ` · ${row.installedRevision.slice(0, 8)}` : "";
    const source = row.source && row.source !== "absent" ? ` · ${row.source}` : "";
    lines.push(`- ${row.name} (${row.id}): ${STATE_LABELS[row.state] ?? row.state}${source}${revision}`);
  }
  const checked = updates?.status ? `Update check: ${updates.status}${updates.checkedAt ? ` · ${new Date(updates.checkedAt).toISOString()}` : ""}` : "Update check: unavailable";
  lines.push("", checked);

  const text = lines.join("\n");
  return text.length > SETUP_MAX_REPORT ? `${text.slice(0, SETUP_MAX_REPORT - 1)}…` : text;
}

const EMPTY_DIRECTORY = Object.freeze([]);
const CHANNELS_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3 7 21M17 3l-2 18M4 8.5h17M3 15.5h17"/></svg>');
const BROWSABLE_TYPES = new Set(["stream", "forum"]);

/**
 * The rows of the Browse channels page: every open stream or forum channel the
 * relay's public directory names, joined state from the viewer's own list,
 * member counts when known, filtered by `query` (name or description) and
 * sorted with unjoined channels first, then by name.
 */
export function directoryRows(directory, joinedIds, counts, query = "") {
  const needle = query.trim().toLowerCase();
  const joined = joinedIds instanceof Set ? joinedIds : new Set(joinedIds ?? []);
  const rows = [];
  const seen = new Set();
  for (const channel of directory ?? []) {
    if (!channel?.id || seen.has(channel.id) || channel.archived) continue;
    if (channel.channelType && !BROWSABLE_TYPES.has(channel.channelType)) continue;
    seen.add(channel.id);
    const name = channel.name || channel.id;
    const description = channel.description ?? "";
    if (needle && !`${name}\n${description}`.toLowerCase().includes(needle)) continue;
    const members = counts?.get?.(channel.id);
    rows.push({
      id: channel.id,
      name,
      description,
      joined: joined.has(channel.id),
      ...(typeof members === "number" ? { members } : {}),
    });
  }
  return rows.sort((a, b) => Number(a.joined) - Number(b.joined) || a.name.localeCompare(b.name));
}

/** The ids of channels the viewer belongs to, from the session's own list. */
export function joinedChannelIds(list) {
  const ids = new Set();
  for (const channel of list?.channels ?? []) {
    if (!channel?.id) continue;
    if (channel.viewerMembership && channel.viewerMembership.joined === false) continue;
    ids.add(channel.id);
  }
  return ids;
}

// The theme is observed live. Stored diagnostic results need another check after a day.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function observationAge(checkedAt, now) {
  const elapsed = now - checkedAt;
  const unit = elapsed < HOUR ? MINUTE : elapsed < DAY ? HOUR : DAY;
  const count = Math.floor(elapsed / unit);
  const name = unit === MINUTE ? "minute" : unit === HOUR ? "hour" : "day";
  return {
    label: count ? `${count} ${name}${count === 1 ? "" : "s"} ago` : "just now",
    changesAt: checkedAt + (count + 1) * unit,
    stale: elapsed >= DAY,
  };
}

// Diagnostic observations belong to one Buzz window and one signed-in community.
function recentCheck(id, scope, now) {
  if (!scope) return null;
  try {
    const data = JSON.parse(window.sessionStorage.getItem(`el.readiness.v1:${id}:${scope}`));
    if (!["ready", "attention", "unavailable"].includes(data?.state) ||
        !Number.isFinite(data.checkedAt) || data.checkedAt <= 0 || data.checkedAt > now ||
        typeof data.summary !== "string") return null;
    return { state: data.state, summary: data.summary.slice(0, 180), checkedAt: data.checkedAt, age: observationAge(data.checkedAt, now),
      checkId: typeof data.checkId === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(data.checkId) ? data.checkId : null };
  } catch { return null; }
}

const HUB_ID = "enrichlayer.hub";

const controlButton = { className: "buzz-button", "data-variant": "outline", "data-button-shape": "control", "data-el-button": "outline" };

const SETUP_CSS = `
[data-el-setup] summary { cursor:pointer; padding-block:.5em; }
[data-el-setup] .el-setup-connection { font-size:1rem; overflow-wrap:anywhere; }
[data-el-setup] .el-setup-card { min-width:0; }
[data-el-setup] .el-readiness ul { list-style:none; margin:0; padding:0; }
[data-el-setup] .el-readiness li { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 18px; padding:10px 0; border-bottom:1px solid var(--border); }
[data-el-setup] .el-readiness li > div:first-child { min-width:0; flex:1 1 16rem; }
[data-el-setup] .el-readiness small { display:block; margin-block-start:.25rem; font-size:.8125rem; line-height:1.25rem; color:var(--neutral-11); }
[data-el-setup] .el-readiness time { white-space:nowrap; }
[data-el-setup] .el-readiness details { margin-top:10px; }
[data-el-setup] .el-readiness summary { width:fit-content; }
[data-el-setup] { color: var(--neutral-12); font-size: .875rem; line-height: 1.55; max-width: 60rem; margin: 0 auto; }
[data-el-setup] h1 { margin: 0 0 4px; font-size: 1.25rem; line-height: 1.3; font-weight: 600; }
[data-el-setup] h2 { margin: 0 0 8px; font-size: .9375rem; line-height: 1.4; font-weight: 600; }
[data-el-setup] h3 { margin: 12px 0 6px; font-size: .875rem; font-weight: 600; }
[data-el-setup] p { margin: 0; }
[data-el-setup] .el-setup-lead { color: var(--neutral-10); }
[data-el-setup]:not([data-el-readiness-page]) section.el-setup-card { padding: 16px; border: 1px solid color-mix(in srgb, var(--border) 60%, transparent); border-radius: 0; background: var(--neutral-raised); }
[data-el-setup] .el-setup-facts { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0; }
[data-el-setup] .el-setup-facts dt { color: var(--neutral-10); }
[data-el-setup] .el-setup-facts dd { margin: 0; overflow-wrap: anywhere; }
[data-el-setup] .el-setup-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
[data-el-setup] .el-setup-toolbar .el-setup-spacer { flex: 1 1 8px; }
[data-el-setup] ul.el-setup-rows { list-style: none; margin: 0; padding: 0; display: grid; }
[data-el-setup]:not([data-el-readiness-page]) ul.el-setup-rows { gap: 8px; }
[data-el-setup] li.el-setup-row { display: grid; grid-template-columns: minmax(0,1fr) max-content; gap: 4px 16px; }
[data-el-setup]:not([data-el-readiness-page]) li.el-setup-row { padding: 12px; border: 1px solid color-mix(in srgb, var(--border) 50%, transparent); border-radius: 0; background: var(--neutral-3); }
[data-el-setup] .el-setup-name { font-weight: 600; }
[data-el-setup] .el-setup-summary { color: var(--neutral-10); grid-column: 1; }
[data-el-setup] .el-setup-detail { color: var(--neutral-10); font-size: .75rem; grid-column: 1; overflow-wrap: anywhere; }
[data-el-setup] .el-setup-detail summary { width:fit-content; padding:0; }
[data-el-setup] .el-setup-action { grid-row: 1 / span 3; grid-column: 2; align-self: center; }
[data-el-setup] .el-setup-chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border: 1px solid color-mix(in srgb, var(--border) 60%, transparent); border-radius: 0; font-size: .75rem; white-space: nowrap; }
[data-el-setup] .el-setup-chip[data-state=installed] { color: var(--text-success); border-color: color-mix(in srgb, var(--text-success) 40%, transparent); }
[data-el-setup] .el-setup-note { margin-top: 12px; color: var(--neutral-10); font-size: .8125rem; }
[data-el-setup] .el-setup-share { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
[data-el-setup] .el-setup-share select { min-width: 12rem; }
[data-el-setup] [role=status], [data-el-setup] [role=alert] { margin-top: 12px; font-size: .8125rem; }
[data-el-setup] [role=alert] { color: var(--text-danger); }
[data-el-setup] pre.el-setup-report { margin: 12px 0 0; padding: 12px; max-height: 18rem; overflow: auto; border: 1px solid color-mix(in srgb, var(--border) 50%, transparent); border-radius: 0; background: var(--neutral-2); color: var(--neutral-11); font-size: .75rem; white-space: pre-wrap; overflow-wrap: anywhere; }
[data-el-setup] .el-setup-steps { margin: 8px 0 0; padding-left: 18px; color: var(--neutral-10); }
[data-el-setup] .el-setup-steps li { margin-bottom: 4px; }
[data-el-setup] .el-setup-filter { flex: 1 1 16rem; min-width: 0; }
[data-el-setup] .el-setup-count { color: var(--neutral-10); font-size: .75rem; white-space: nowrap; }
[data-el-setup] .el-setup-directory { container:el-channel-list / inline-size; }
[data-el-setup] li.el-setup-row[data-joined=true] { background: var(--neutral-2); }
@container el-channel-list (max-width:26rem) {
  [data-el-setup] li.el-setup-row[data-joined=false] { grid-template-columns:minmax(0,1fr); overflow-wrap:anywhere; }
  [data-el-setup] [data-joined=false] .el-setup-action { grid-area:auto / 1; }
}
[data-el-readiness-page] { container:el-readiness-page / inline-size; width:100%; max-width:72rem; }
[data-el-readiness-page] .el-readiness-layout { display:grid; gap:1rem; align-items:start; min-width:0; }
@container el-readiness-page (min-width:54rem) {
  [data-el-readiness-page] .el-readiness-layout { grid-template-columns:minmax(0,3fr) minmax(17rem,2fr); gap:1.5rem; }
}
[data-el-readiness-page] .el-readiness-panel {
  min-width:0; padding:clamp(1rem,3cqi,1.5rem); background:var(--neutral-raised,var(--neutral-2));
  border:1px solid color-mix(in srgb,var(--border) 65%,transparent);
}
[data-el-readiness-page] .el-readiness-panel:only-child { grid-column:1 / -1; }
[data-el-readiness-page] .el-readiness-panel h2 { margin:0; font:500 1.125rem/1.5 var(--el-font-ui); }
[data-el-readiness-page] .el-inventory-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.5rem 1rem; }
[data-el-readiness-page] .el-inventory-header .el-setup-toolbar { margin:0; }
[data-el-readiness-page] .el-plugin-group { margin-top:1rem; }
[data-el-readiness-page] .el-plugin-group > .el-setup-toolbar { margin:.5rem 0 0; }
[data-el-readiness-page] .el-setup-disclosure { margin:.5rem 0 0; }
[data-el-readiness-page] .el-setup-disclosure > summary { padding:.625rem 0; }
[data-el-readiness-page] .el-setup-feedback { padding:.625rem .75rem; background:var(--neutral-3); border-inline-start:2px solid var(--border); }
[data-el-readiness-page] .el-setup-feedback[role=alert] { border-color:var(--text-warning); color:var(--neutral-12); }
[data-el-readiness-page] .el-setup-utilities { display:flex; flex-direction:column; gap:.75rem; min-width:0; }
[data-el-readiness-page] .el-community-links { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem 1rem; }
[data-el-readiness-page] .el-setup-action .el-setup-toolbar { margin:0; }
[data-el-readiness-page] .el-setup-card {
  border-block-start:1px solid var(--border); padding-block-start:1.25rem;
}
[data-el-readiness-page] li.el-setup-row {
  padding-block:.75rem; border-block-end:1px solid var(--border); overflow-wrap:anywhere;
}
[data-el-readiness-page] .el-setup-name { display:flex; flex-wrap:wrap; align-items:center; gap:.375rem .5rem; }
[data-el-readiness-page] .el-setup-detail { font-size:.8125rem; color:var(--neutral-11); }
[data-el-readiness-page] .el-setup-lead { color:var(--neutral-11); }
[data-el-readiness-page] .el-setup-note { color:var(--neutral-11); }
[data-el-readiness-page] :is(a,summary,button,select,[tabindex="-1"]):focus-visible {
  outline:2px solid var(--border-focus); outline-offset:2px;
}
[data-el-readiness-page] a[href] { color:var(--text-link); text-decoration:underline; text-underline-offset:.15em; }
[data-el-readiness-page] .el-setup-share select {
  min-width:min(12rem,100%); max-width:100%;
}
[data-el-readiness-page] button { max-width:100%; white-space:normal; }
@container el-readiness-page (max-width:38rem) {
  [data-el-readiness-page] li.el-setup-row { grid-template-columns:minmax(0,1fr); }
  [data-el-readiness-page] .el-setup-action { grid-area:auto / 1; }
  [data-el-readiness-page] .el-setup-action:empty { display:none; }
}
@media (pointer: coarse) { [data-el-setup] button { min-height: 44px !important; } }
@media (prefers-reduced-motion: reduce) { [data-el-setup] * { transition: none !important; } }
`;

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const { useCallback, useEffect, useMemo, useState } = React;
  const useSyncExternalStore = React.useSyncExternalStore;

  function useSetupStyles() {
    useEffect(() => {
      const style = document.createElement("style");
      style.textContent = SETUP_CSS + BUZZ_COMPONENT_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    }, []);
  }

  function SetupPage() {
    useSetupStyles();
    const relay = ctx.relay;
    const connection = useSyncExternalStore(
      relay ? relay.subscribe : noSubscribe,
      relay ? relay.snapshot : emptyConnectionSnapshot,
      relay ? relay.snapshot : emptyConnectionSnapshot,
    );
    const session = connection?.status === "ready" ? connection.session : null;
    const installer = ctx.reflect?.get?.("pluginInstaller") ?? null;
    const updates = installer?.updates ?? null;
    const updateSnapshot = useSyncExternalStore(
      updates ? updates.subscribe : noSubscribe,
      updates ? updates.getSnapshot : emptyUpdatesSnapshot,
      updates ? updates.getSnapshot : emptyUpdatesSnapshot,
    );
    const [statusVersion, setStatusVersion] = useState(0);
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState(null);
    const [shareChannel, setShareChannel] = useState("");
    const channelSelect = React.useRef(null);

    useEffect(() => {
      if (!installer?.subscribeInstallationStatus) return undefined;
      const disposers = TEAM_PLUGINS.map(({ id }) => {
        try {
          return installer.subscribeInstallationStatus(id, () => setStatusVersion((version) => version + 1));
        } catch {
          return () => {};
        }
      });
      setStatusVersion(version => version + 1);
      return () => {
        for (const dispose of disposers) dispose();
      };
    }, [installer]);

    const channels = useSyncExternalStore(
      session?.channels?.subscribeList ?? noSubscribe,
      session?.channels?.list ?? emptyChannelsSnapshot,
      session?.channels?.list ?? emptyChannelsSnapshot,
    );
    useEffect(() => {
      session?.channels?.ensureList?.();
    }, [session]);

    const rows = useMemo(() => {
      if (!installer) return [];
      const statuses = {};
      const sources = {};
      for (const plugin of TEAM_PLUGINS) {
        try {
          statuses[plugin.id] = installer.getInstallationStatus(plugin.id);
        } catch {
          statuses[plugin.id] = "unavailable";
        }
        try {
          sources[plugin.id] = installer.getInstallationSource?.(plugin.id) ?? null;
        } catch {
          sources[plugin.id] = null;
        }
      }
      return setupRows(statuses, sources, updateSnapshot);
    }, [installer, updateSnapshot, statusVersion]);

    const hubInstalled = rows.some(row => row.id === HUB_ID && (row.state === "installed" || row.state === "update"));
    const summary = useMemo(() => setupSummary(rows), [rows]);
    const host = communityHost(connection);
    const viewer = session?.viewer ?? "";
    const report = useMemo(
      () => setupReport({ host, viewer, rows, updates: updateSnapshot, generatedAt: new Date().toISOString() }),
      [host, viewer, rows, updateSnapshot],
    );

    const run = useCallback(async (label, action, section = "plugins") => {
      setBusy(label);
      setNotice(null);
      try {
        const text = await action();
        if (text) setNotice({ section, kind: "status", text });
        setStatusVersion((version) => version + 1);
      } catch (error) {
        setNotice({ section, kind: "alert", text: error?.message || "The action could not be completed." });
      } finally {
        setBusy("");
      }
    }, []);

    function reviewUpdates(tokens) {
      if (!updates) return;
      if (!tokens.length || tokens.some(token => !token)) return;
      run("update-all", async () => {
        const queue = updates.queueUpdates(tokens);
        if (!queue) throw new Error("Buzz couldn’t open the review. Choose Look for updates, then try again.");
        return `Opened one review for ${tokens.length} ${tokens.length === 1 ? "update" : "updates"}. Confirm it in Buzz.`;
      });
    }

    function checkUpdates() {
      setStatusVersion(version => version + 1);
      if (!updates) return;
      run("refresh", async () => {
        const next = await updates.refresh();
        if (next?.status === "fresh") return "Update check finished.";
        if (next?.status === "disabled") return "Automatic update checks are disabled for these plugins.";
        return `Update check: ${next?.status ?? "unknown"}.`;
      });
    }

    function copyReport() {
      run("copy", async () => {
        await navigator.clipboard.writeText(report);
        return "Inventory report copied.";
      }, "report");
    }

    function shareReport() {
      if (!session) return;
      if (!shareChannel) {
        setNotice({ section: "report", kind: "alert", field: "channel", text: "Choose a channel to send the inventory report." });
        channelSelect.current?.focus();
        return;
      }
      run("share", async () => {
        await session.messages.send(shareChannel, report);
        return "Inventory report queued in the channel.";
      }, "report");
    }

    const disabled = busy !== "";
    const chip = (row) =>
      h(
        "span",
        { "data-el-badge": { installed: "success", missing: "warning", update: "info", unknown: "outline" }[row.state] },
        row.state === "installed"
          ? "Installed"
          : row.state === "update"
            ? "Update available"
            : row.state === "missing"
              ? "Not installed"
              : "Unknown",
      );

    const updateButton = row => h("button", {
      type: "button", ...controlButton, "data-variant": "prominent", "data-el-button": "primary",
      "aria-label": `Review update for ${row.name}`, disabled: disabled || !row.token,
      onClick: () => reviewUpdates([row.token]),
    }, "Review update");

    const renderRow = (row) => {
      const detail = row.error
        ? row.error
        : row.state === "update" && row.candidateRevision
          ? `Installed revision ${row.installedRevision?.slice(0, 8) ?? "unknown"} · Available revision ${row.candidateRevision.slice(0, 8)}`
          : row.installedRevision
            ? row.installedRevision.slice(0, 12)
            : row.source && row.source !== "absent"
              ? `source: ${row.source}`
              : "";
      return h(
        "li",
        { key: row.id, className: "el-setup-row", "data-state": row.state, "data-plugin": row.id },
        h("span", { className: "el-setup-name" }, row.name, " ", chip(row)),
        h("span", { className: "el-setup-summary" }, row.summary),
        detail && (!row.error
          ? h("details", { className: "el-setup-detail" }, h("summary", null, row.state === "update" || row.installedRevision ? "Revisions" : "Installation source"), detail)
          : h("span", { className: "el-setup-detail" }, detail)),
        row.state === "update" && h("div", { className: "el-setup-action" }, updateButton(row)),
        row.state === "missing" && summary.missing === 1 && h("div", { className: "el-setup-action" }, installActions),
      );
    };
    const needsAttention = rows.filter(row => row.state !== "installed" || row.error);
    const installed = rows.filter(row => row.state === "installed" && !row.error);
    const selectedChannel = channels?.channels?.find(channel => channel.id === shareChannel);

    const channelOptions = [
      h("option", { key: "", value: "" }, "Choose a channel…"),
      ...(channels?.channels ?? []).map((channel) =>
        h("option", { key: channel.id, value: channel.id }, channel.name || channel.id),
      ),
    ];

    function nextStep(label, target, section = "checks", prominent = false) {
      if (!ctx.navigation?.open) return label;
      return h("button", { type: "button", ...controlButton, "data-variant": prominent ? "prominent" : "outline", onClick: () => run("navigate", async () => {
        const result = await ctx.navigation.open({ version: 1, ...target });
        if (result?.status !== "opened") throw new Error(result?.reason || `Buzz could not open ${label}.`);
      }, section), disabled }, label);
    }

    const catalogTarget = { kind: "settings", section: "plugins" };
    const installActions = h("div", { className: "el-setup-toolbar" },
      hubInstalled && ctx.navigation?.open && nextStep("Open EL Hub", { kind: "page", pluginId: HUB_ID, pageId: "main" }, "plugins", true),
      ctx.navigation?.open ? nextStep("Manage plugins", catalogTarget, "plugins")
        : h("span", null, "Open Settings → Plugins → Manage plugins → Add."));
    const catalogHelp = h("a", { href: SETUP_DOC_URL, target: "_blank", rel: "noreferrer noopener" }, "Plugin install guide");

    const toolbar = h(
      "div",
      { className: "el-setup-toolbar" },
      h(
        "button",
        { type: "button", ...controlButton, disabled, onClick: checkUpdates },
        busy === "refresh" ? "Looking for updates…" : updates ? "Look for updates" : "Refresh installed plugins",
      ),
      summary.updates > 1
        ? h(
            "button",
            {
              type: "button",
              ...controlButton,
              "data-variant": "prominent", "data-el-button": "primary",
              disabled,
              onClick: () => reviewUpdates(rows.map(row => row.token).filter(Boolean)),
            },
            busy === "update-all" ? "Opening review…" : `Update all (${summary.updates})`,
          )
        : null,

    );

    const noticeView = section => notice?.section === section
      ? h("p", { id: notice.field === "channel" ? "el-setup-channel-error" : undefined, role: notice.kind, className: "el-setup-feedback" }, notice.text)
      : null;

    const [, refreshObservations] = useState(0);
    useEffect(() => {
      const changed = () => refreshObservations(n => n + 1);
      window.addEventListener("el-readiness-changed", changed);
      document.addEventListener("visibilitychange", changed);
      const observer = window.MutationObserver && new window.MutationObserver(changed);
      observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-el-buzz-theme-status"] });
      return () => {
        window.removeEventListener("el-readiness-changed", changed);
        document.removeEventListener("visibilitychange", changed);
        observer?.disconnect();
      };
    }, []);
    const scope = session && connection.scope?.endsWith(":" + viewer) && viewer ? connection.scope : null;
    const routeScope = scope ? { communityOrigin: scope.slice(0, -(viewer.length + 1)), viewer } : null;
    function destination(id, pageId, params) {
      return params && routeScope ? { kind: "plugin", pluginId: "enrichlayer." + id, pageId, params, scope: routeScope } :
        { kind: "page", pluginId: "enrichlayer." + id, pageId };
    }
    function dependency(id, title, owner, action, pageId, observation, instructions, params) {
      const installed = rows.find(row => row.id === "enrichlayer." + id);
      if (installed?.state === "missing") return null;
      const state = observation?.state ?? "unknown";
      return { title, owner, state: observation?.age.stale && state === "ready" ? "stale" : state,
        summary: observation?.summary ?? instructions, checkedAt: observation?.checkedAt,
        age: observation?.age, action, target: destination(id, pageId, params) };
    }
    const now = Date.now();
    const machine = recentCheck("machine", scope, now);
    const roles = recentCheck("roles", scope, now);
    const linear = recentCheck("linear", scope, now);
    const nextAgeChange = Math.min(...[machine, roles, linear].map(check => check?.age.changesAt ?? Infinity));
    useEffect(() => {
      if (!Number.isFinite(nextAgeChange)) return;
      const timer = setTimeout(() => refreshObservations(n => n + 1), Math.max(0, nextAgeChange - Date.now()));
      return () => clearTimeout(timer);
    }, [nextAgeChange]);
    const themeStatus = document.documentElement.getAttribute("data-el-buzz-theme-status");
    const theme = { title: "Appearance compatibility", owner: "Enrich Layer theme", action: "Open theme settings",
      target: { kind: "settings", section: "enrichlayer.el-buzz-theme/el-buzz-theme" }, state: "unknown", summary: "Open theme settings to inspect this window’s palette." };
    if (themeStatus === "check") Object.assign(theme, { state: "attention", summary: "Some dark colors differ in this window" });
    if (themeStatus === "active") Object.assign(theme, { state: "ready", summary: "Dark palette verified in this window" });
    if (themeStatus === "inactive") Object.assign(theme, { state: "ready", summary: "Using the stock light palette in this window" });
    const missingTheme = rows.find(row => row.id === "enrichlayer.el-buzz-theme" && row.state === "missing");
    const checks = [
      dependency("deck", "Machine dependencies", "Operator · Setup health", "Inspect machine checks", "operator", machine,
        "Open Setup health in Operator to read this machine’s checks.", { topic: "setup-health", ...(machine?.checkId ? { finding: machine.checkId } : {}) }),
      dependency("linear", "Linear connection", "Linear", "Open Linear connection", "issues", linear,
        "Open the live Linear issue list to check your connection."),
      dependency("provision", "Team agent roles", "Provision", "Inspect agent roles", "provision", roles,
        "In Provision, choose Check team agents to inspect this community’s roles.", roles?.checkId ? { role: roles.checkId } : null),
      missingTheme ? null : theme,
    ].filter(Boolean);
    function checkRows(items) {
      return h("ul", null, items.map(check => h("li", { key: check.title },
        h("div", null, h("strong", null, check.title), h("p", null, check.summary),
          h("small", null, check.owner, check.checkedAt ? h(React.Fragment, null,
            check.age.stale ? " · Check again · Last checked " : " · Last checked ",
            h("time", { dateTime: new Date(check.checkedAt).toISOString(), title: new Date(check.checkedAt).toLocaleString() },
              check.age.label)) : null)),
        nextStep(check.action, check.target))));
    }
    const attention = checks.filter(check => ["attention", "unavailable", "stale"].includes(check.state));
    const unverified = checks.filter(check => check.state === "unknown");
    const verified = checks.filter(check => check.state === "ready");
    const oldestVerified = Math.min(...verified.map(check => check.checkedAt ?? Infinity));
    const verifiedAge = Number.isFinite(oldestVerified)
      ? `oldest check ${observationAge(oldestVerified, now).label}` : "live in this window";
    return h(
      "section",
      { "data-el-setup": "", "data-el-page-stack": "", "data-el-readiness-page": "" },
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, "Readiness"),
        h("p", { "data-el-page-description": "", className: "el-setup-connection" },
          session && host ? `Connected to ${host}` : `Community connection · ${connection?.status ?? "unavailable"}`,
          viewer && ` · Signed in as ${viewer.slice(0, 8)}…`))),
      h("div", { className: "el-readiness-layout" },
        h("section", { className: "el-readiness-panel", "aria-label": "Plugins" },
          h("div", { className: "el-inventory-header" },
            h("div", null, h("h2", null, "Plugins"),
              installer && h("p", { className: "el-setup-lead" },
                `${summary.installed} of ${summary.total} installed`,
                summary.missing > 1 ? ` · ${summary.missing} to install` : "",
                summary.unknown ? ` · ${summary.unknown} unknown` : "")),
            installer && toolbar),
          noticeView("plugins"),
          !installer && h(React.Fragment, null,
            h("p", null, "This Buzz version does not let a plugin check or install other plugins."), installActions, catalogHelp),
          needsAttention.length > 0 && h("div", { className: "el-plugin-group" },
            summary.missing > 1 && installActions,
            h("ul", { className: "el-setup-rows", "aria-label": "Plugins needing attention" }, needsAttention.map(renderRow))),
          installed.length > 0 && h("details", { className: "el-setup-disclosure" },
            h("summary", null, `Installed plugins (${installed.length})`),
            h("ul", { className: "el-setup-rows" }, installed.map(renderRow)))),
        checks.length > 0 && h("section", { className: "el-readiness el-readiness-panel", "aria-label": "Readiness checks" },
          h("h2", null, "Readiness checks"),
          attention.length ? h(React.Fragment, null, h("h3", { "data-el-section-title": "" }, "Needs attention"), checkRows(attention)) : null,
          noticeView("checks"),
          unverified.length ? h("details", { className: "el-setup-disclosure", open: !attention.length && !needsAttention.length || undefined },
            h("summary", null, `Checks to run (${unverified.length})`), checkRows(unverified)) : null,
          verified.length ? h("details", { className: "el-setup-disclosure" },
            h("summary", null, `Verified checks (${verified.length}) · ${verifiedAge}`), checkRows(verified)) : null)),
      installer && h("details", { className: "el-setup-card", "aria-label": "Plugin inventory report" },
        h("summary", null, "Plugin inventory report"),
        h("div", { className: "el-setup-utilities" },
          h("pre", { className: "el-setup-report", "aria-label": "Plugin inventory report preview" }, report),
          h("div", null, h("button", { type: "button", ...controlButton, disabled, onClick: copyReport }, "Copy inventory report")),
          h(
            "div",
            { className: "el-setup-share" },
            h(
              "label",
              { htmlFor: "el-setup-channel" },
              "Report channel",
            ),
            h(
              "select",
              {
                id: "el-setup-channel",
                ref: channelSelect,
                "aria-invalid": notice?.field === "channel" || undefined,
                "aria-describedby": notice?.field === "channel" ? "el-setup-channel-error" : undefined,
                value: shareChannel,
                onChange: event => {
                  setShareChannel(event.target.value);
                  if (notice?.section === "report") setNotice(null);
                },
              },
              channelOptions,
            ),
            h(
              "button",
              { type: "button", ...controlButton, disabled: disabled || !session, onClick: shareReport },
              busy === "share" ? "Sending…" : selectedChannel ? `Send report to #${selectedChannel.name || selectedChannel.id}` : "Send report",
            ),
          ),
          noticeView("report"))),
      h(
        "section",
        { className: "el-setup-card", "aria-label": "Community" },
        h("div", { className: "el-community-links" },
          nextStep("Browse channels", destination("setup", "channels"), "community"),
          nextStep("Open Reviews", destination("review", "reviews"), "community"),
          h("a", { href: SETUP_DOC_URL, target: "_blank", rel: "noreferrer noopener" }, "Getting into Buzz")),
        noticeView("community"),
      ),
    );
  }

  // Stock Buzz 1.0 finds an unjoined public channel only by typing its name in
  // Search; nothing lists them. This page reads the relay's open-channel
  // directory (the same read Search uses) so a new member can see and join them.
  function ChannelsPage() {
    useSetupStyles();
    const relay = ctx.relay;
    const connection = useSyncExternalStore(
      relay ? relay.subscribe : noSubscribe,
      relay ? relay.snapshot : emptyConnectionSnapshot,
      relay ? relay.snapshot : emptyConnectionSnapshot,
    );
    const session = connection?.status === "ready" ? connection.session : null;
    const queries = session?.channels ?? null;
    const list = useSyncExternalStore(
      queries?.subscribeList ?? noSubscribe,
      queries?.list ?? emptyChannelsSnapshot,
      queries?.list ?? emptyChannelsSnapshot,
    );
    const browse = queries?.browseDirectory ?? queries?.openDirectory ?? emptyDirectorySnapshot;
    // Pages arrive on the directory subscription; the list says when an access
    // change drops the directory.
    const subscribeDirectory = useMemo(() => {
      if (!queries) return noSubscribe;
      return (listener) => {
        const offList = queries.subscribeList?.(listener);
        const offDirectory = queries.subscribeDirectory?.(listener);
        return () => {
          offList?.();
          offDirectory?.();
        };
      };
    }, [queries]);
    const directory = useSyncExternalStore(subscribeDirectory, browse, browse);
    const [read, setRead] = useState({ loading: false, done: false, partial: false, error: "" });
    const [attempt, setAttempt] = useState(0);
    const [counts, setCounts] = useState(null);
    const [query, setQuery] = useState("");
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState(null);
    const listReady = !list?.status || list.status === "ready";
    const supported = Boolean(queries?.readDirectory);

    useEffect(() => {
      queries?.ensureList?.();
    }, [queries]);

    useEffect(() => {
      if (!queries?.readDirectory || !listReady) return undefined;
      const controller = new AbortController();
      setRead({ loading: true, done: false, partial: false, error: "" });
      queries.readDirectory({ signal: controller.signal }).then(
        (result) => {
          if (!controller.signal.aborted) setRead({ loading: false, done: true, partial: Boolean(result?.partial), error: "" });
        },
        (error) => {
          if (!controller.signal.aborted) {
            setRead({ loading: false, done: false, partial: false, error: error instanceof Error ? error.message : String(error) });
          }
        },
      );
      return () => controller.abort();
    }, [queries, listReady, attempt]);

    // An access change empties a finished read's directory without ending the
    // session; read it again rather than report that the community has no channels.
    const stale = read.done && !read.loading && queries?.directoryComplete?.() === false;
    useEffect(() => {
      if (stale) setAttempt((value) => value + 1);
    }, [stale]);

    const directoryIds = useMemo(
      () => (directory ?? []).filter((channel) => channel?.id && !channel.archived).map((channel) => channel.id),
      [directory],
    );
    const directoryKey = directoryIds.join(",");
    useEffect(() => {
      if (!queries?.readMemberCounts || read.loading || directoryIds.length === 0) return undefined;
      const controller = new AbortController();
      queries.readMemberCounts(directoryIds, { signal: controller.signal }).then(
        (result) => {
          if (!controller.signal.aborted && result?.counts) setCounts(new Map(result.counts));
        },
        () => {},
      );
      return () => controller.abort();
    }, [queries, directoryKey, read.loading]);

    const joined = useMemo(() => joinedChannelIds(list), [list]);
    const rows = useMemo(() => directoryRows(directory, joined, counts, query), [directory, joined, counts, query]);
    const allRows = useMemo(() => directoryRows(directory, joined, null), [directory, joined]);
    const total = allRows.length;
    const unjoined = allRows.filter((row) => !row.joined).length;

    function navigationScope() {
      const scope = connection?.scope ?? "";
      const at = scope.lastIndexOf(":");
      if (at <= 0) return null;
      return { communityOrigin: scope.slice(0, at), viewer: scope.slice(at + 1) };
    }

    async function open(row) {
      setNotice(null);
      const scope = navigationScope();
      if (!ctx.navigation?.open || !scope) {
        setNotice({ kind: "alert", text: `Buzz could not open ${row.name} from here. Search for it by name instead.` });
        return;
      }
      let result;
      try {
        result = await ctx.navigation.open({ version: 1, kind: "conversation", scope, channelId: row.id });
      } catch (error) {
        setNotice({ kind: "alert", text: `Buzz could not open ${row.name}: ${error instanceof Error ? error.message : String(error)}` });
        return;
      }
      // Cancelled or superseded means the user went somewhere else first.
      if (result?.status === "failed") {
        setNotice({ kind: "alert", text: result.reason ? `Buzz could not open ${row.name}: ${result.reason}.` : `Buzz could not open ${row.name}.` });
      }
    }

    async function join(row) {
      setNotice(null);
      const lifecycle = session?.channelLifecycle;
      if (!lifecycle?.available || typeof lifecycle.run !== "function") {
        setNotice({ kind: "alert", text: `This Buzz can't join from here. Open ${row.name} and use its Join button.` });
        return;
      }
      setBusy(row.id);
      try {
        await lifecycle.run("join", row.id);
        queries?.refreshList?.();
        queries?.ensureList?.();
        setNotice({ kind: "status", text: `Joined ${row.name}.` });
      } catch (error) {
        if (error?.name === "ChannelLifecycleUnconfirmed") {
          setNotice({ kind: "status", text: `Buzz sent the request to join ${row.name} but has not confirmed it yet. Check the sidebar in a moment before trying again.` });
        } else {
          setNotice({ kind: "alert", text: `Could not join ${row.name}: ${error instanceof Error ? error.message : String(error)}` });
        }
      } finally {
        setBusy("");
      }
    }

    let body;
    if (!session) {
      body = h("p", { role: "status" }, "Connecting to the community…");
    } else if (!supported) {
      body = h(
        "p",
        { role: "status" },
        "This version of Buzz does not let plugins list channels. Use Search and type part of a channel's name to find one you haven't joined.",
      );
    } else if (!listReady && (list.status === "error" || list.status === "unavailable")) {
      body = h(
        "div",
        { role: "alert" },
        "Buzz could not load your channels, so it can't read the channel list yet. ",
        h(
          "button",
          {
            type: "button",
            ...controlButton,
            onClick: () => {
              queries?.refreshList?.();
              queries?.ensureList?.();
            },
          },
          "Try again",
        ),
      );
    } else if (read.error && rows.length === 0) {
      body = h(
        "div",
        { role: "alert" },
        `Could not read the channel list: ${read.error} `,
        h("button", { type: "button", ...controlButton, onClick: () => setAttempt((value) => value + 1) }, "Try again"),
      );
    } else if (rows.length === 0) {
      body = h(
        "p",
        { role: "status" },
        !read.done || stale || !listReady ? "Reading the channel list…" : query.trim() ? `No channel matches “${query.trim()}”.` : "This community has no open channels.",
      );
    } else {
      body = h(
        "ul",
        { className: "el-setup-rows el-setup-directory", "aria-label": "Channels" },
        rows.map((row) =>
          h(
            "li",
            { key: row.id, className: "el-setup-row", "data-joined": String(row.joined), "data-channel": row.id },
            h(
              "span",
              { className: "el-setup-name" },
              "#",
              row.name,
              " ",
              row.joined ? h("span", { className: "el-setup-chip", "data-state": "installed" }, "joined") : null,
            ),
            h("span", { className: "el-setup-summary" }, row.description || "No description."),
            typeof row.members === "number"
              ? h("span", { className: "el-setup-detail" }, row.members === 1 ? "1 member" : `${row.members} members`)
              : null,
            h(
              "span",
              { className: "el-setup-action" },
              row.joined
                ? h("button", { type: "button", ...controlButton, onClick: () => open(row) }, "Open")
                : h(
                    "span",
                    { className: "el-setup-toolbar", style: { marginBottom: 0 } },
                    h("button", { type: "button", ...controlButton, disabled: Boolean(busy), onClick: () => open(row) }, "Preview"),
                    h(
                      "button",
                      { type: "button", ...controlButton, disabled: Boolean(busy), onClick: () => join(row) },
                      busy === row.id ? "Joining…" : "Join",
                    ),
                  ),
            ),
          ),
        ),
      );
    }

    return h(
      "div",
      { "data-el-setup": "", "data-el-page-stack": "" },
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, "Browse channels"),
        h("p", { "data-el-page-description": "" }, "Preview an open channel or join it to add it to your sidebar."))),
      h(
        "section",
        { className: "el-setup-card", "aria-label": "Channel list" },
        h(
          "div",
          { className: "el-setup-toolbar" },
          h("input", {
            type: "search",
            className: "el-setup-filter",
            placeholder: "Filter by name or description",
            "aria-label": "Filter channels",
            value: query,
            onChange: (event) => setQuery(event.target.value),
          }),
          h(
            "span",
            { className: "el-setup-count", "aria-live": "polite" },
            supported && session && read.done && listReady && !stale ? `${total} channels · ${unjoined} not joined${read.partial ? " · list may be incomplete" : ""}` : "",
          ),
          supported && session
            ? h(
                "button",
                { type: "button", ...controlButton, disabled: read.loading, onClick: () => setAttempt((value) => value + 1) },
                read.loading ? "Reading…" : "Refresh",
              )
            : null,
        ),
        body,
        notice ? h("p", { role: notice.kind === "alert" ? "alert" : "status" }, notice.text) : null,
      ),
    );
  }

  ctx.pages.register({
    id: "setup",
    title: "Setup · Readiness",
    primary: true,
    component: SetupPage,
  });

  ctx.pages.register({
    id: "channels",
    title: "Browse channels",
    icon: CHANNELS_ICON,
    // Primary, so a new member finds it in the navigation without searching.
    primary: true,
    component: ChannelsPage,
  });
}
