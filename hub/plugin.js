// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
// BEGIN version: generated by `npm run sync` from shared/versions.json
export const VERSION = 10;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.hub", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// BEGIN latest versions: generated by `npm run sync` from shared/versions.json
export const LATEST_VERSIONS = {"enrichlayer.annotations":1,"enrichlayer.coding":1,"enrichlayer.deck":1,"enrichlayer.el-buzz-theme":1,"enrichlayer.linear":3,"enrichlayer.provision":1,"enrichlayer.review":3,"enrichlayer.standups":3,"enrichlayer.unfurl":1};
// END latest versions
// EL Hub: one page that lists the team plugins, shows which are installed, opens Buzz's own
// install review for each missing one, and reminds people while something is missing. It also holds
// what the retired Setup plugin did: Readiness checks, Update all, the setup report and Browse channels.
// Buzz plugin API v1: single self-contained module, React from ctx.react, no imports, no build step.
// No host grants, no network, no secrets. Local writes: two localStorage keys (reminder time, last status report).
// Relay write: one team-status report per person (see "Team status" below): plugin ids, install states,
// short installed revisions and update flags only. Update checks are Buzz's own (pluginInstaller.updates).
//
// Add it once (Settings > Plugins > Add a plugin, this repository, folder `hub`), then install the
// rest from its page. It never installs silently: every Install button opens Buzz's review.

/**
 * Catalog entry: { id, name, description, required, source?: { repository, reference, path?, commit? } }.
 * All published plugins count toward team setup and status.
 */
// The team plugins, in install order. They live in enrichlayer/buzz-plugins; the folder name is the path.
const TEAM_REPOSITORY = "https://github.com/enrichlayer/buzz-plugins.git";
const team = (id, name, description, path, required) => ({ id, name, description, required, source: { repository: TEAM_REPOSITORY, reference: "main", path } });

/**
 * EL Hub itself: the first team plugin, so the list and the count cover every plugin a teammate needs.
 * It is running, so on its own page it is always installed (never an Install button); its update state is
 * Buzz's like any other row. Reports from EL Hubs before it listed itself have no entry for it: that
 * counts as not reported and never lowers anyone's status (see personStatus and reportRowState).
 */
export const SELF_ID = "enrichlayer.hub";

export const CATALOG = [
  team(SELF_ID, "EL Hub", "Install and update the team plugins, check readiness and see team status.", "hub", true),
  team("enrichlayer.el-buzz-theme", "Enrich Layer theme", "Customize Buzz colors, icons and code display.", "el-buzz-theme", true),
  team("enrichlayer.linear", "Linear", "Preview issues and move cards using your Linear key.", "linear", true),
  team("enrichlayer.annotations", "Annotations", "Reply to a selected passage or lines of code.", "annotations", true),
  team("enrichlayer.coding", "Coding controls", "Answer agent questions and review requests in a thread.", "coding", true),
  team("enrichlayer.review", "Reviews", "Read diffs with Git or JJ. The optional enrichlayer-review-provider helper reads hosted code and posts to enabled MRs or PRs.", "review", true),
  team("enrichlayer.standups", "Standups", "Daily updates. Runs the read-only enrichlayer-standups Control Panel helper for Vertical Int.", "standups", true),
  team("enrichlayer.unfurl", "el-unfurl", "Preview public X and Twitter links. X sees your IP address and the post IDs you view.", "unfurl", true),
  team("enrichlayer.deck", "Operator", "Monitor agents and dispatch work. Requires team services and local programs.", "deck", true),
  team("enrichlayer.provision", "Provision", "Can list agents, create identities and change agent types. Buzz omits this native access from its review.", "provision", true),
];

/**
 * Plugins we no longer ship. If one is still installed, Hub shows "No longer used: remove it", counts it
 * as needing action and reports it (payload field `retired`). Buzz gives plugins no remove call, so
 * Remove opens the plugin's page in Manage plugins and shows the steps (see REMOVE_STEPS).
 */
export const RETIRED = [
  { id: "enrichlayer.setup", name: "Vertical Int Setup", reason: "EL Hub does everything it did." },
  { id: "el.hub", name: "EL Hub (old version)", reason: "Replaced by EL Hub from github.com/enrichlayer/buzz-plugins." },
  { id: "enrichlayer.linear-web", name: "Linear (web)", reason: "Parked: the embedded linear.app view cannot use password managers or passkeys. Use the Linear plugin." },
];

const PLUGIN_ID = SELF_ID;
const PAGE_ID = "main";
const CHANNELS_PAGE_ID = "channels";
const API_VERSION = 1;
const REMINDER_KEY = "enrichlayer.hub:lastReminder";
const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;
const REMINDER_CHECK_MS = 60 * 60 * 1000;
/** Dock icon: the Enrich Layer logomark on a dark tile, as an SVG data URL (the pages API takes data:image URLs only). */
export const DOCK_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#282828"/><svg x="12" y="10" width="40" height="44" viewBox="6 3 40 44"><polygon points="7.261 18.9527 32.827 14.916 15.2552 12.7424 7.261 18.9527" fill="#688466"/><polygon points="7.2611 12.2248 7.261 18.9527 15.2552 12.7424 7.2611 12.2248" fill="#597358"/><polygon points="15.2552 12.7424 32.827 14.916 36.8637 4.1514 15.2552 12.7424" fill="#8eaa8c"/><polygon points="7.261 32.7449 26.0991 32.0721 13.1011 27.2819 7.261 32.7449" fill="#688466"/><polygon points="7.2611 25.3442 7.261 32.7449 13.1011 27.2819 7.2611 25.3442" fill="#597358"/><polygon points="13.1011 27.2819 26.0991 32.0721 30.1358 19.9619 13.1011 27.2819" fill="#8eaa8c"/><polygon points="30.1357 19.9621 7.2611 25.3442 13.1011 27.2819 30.1357 19.9621" fill="#769174"/><polygon points="7.2611 12.2248 15.2552 12.7424 36.8635 4.1514 7.2611 12.2248" fill="#769174"/><polygon points="7.261 45.8643 32.827 45.8643 15.2552 41.4196 7.261 45.8643" fill="#688466"/><polygon points="7.2612 39.1364 7.261 45.8643 15.2552 41.4196 7.2612 39.1364" fill="#597358"/><polygon points="15.2552 41.4196 32.827 45.8643 36.8637 35.8046 15.2552 41.4196" fill="#8eaa8c"/><polygon points="7.2612 39.1364 15.2552 41.4195 36.8637 35.8046 7.2612 39.1364" fill="#769174"/><path d="M44.9372,12.2248v6.7279l-12.1102-4.0367,4.0367-10.7646,8.0735,8.0735ZM26.0991,32.0721l18.8381.6728v-7.4007l-14.8014-5.3823-4.0367,12.1102ZM32.827,45.8643h12.1102v-6.7279l-8.0735-3.3317-4.0367,10.0596Z" fill="#f3eee8"/></svg></svg>');
/**
 * Update and Update all go through requestUpdates (see "Updates" in apply). Buzz's queueUpdates refuses
 * tokens it still lists in its snapshot while a check runs, once a plugin's own check is over an hour
 * old, and after its provider is replaced, so requestUpdates reads fresh tokens, waits out a running
 * check, refreshes and retries once, then opens Buzz's own plugin page in Settings. These are its texts.
 */
export const UPDATE_OPENED = "Buzz opened the update review. Confirm it there.";
export const UPDATE_IN_SETTINGS_OPENED = "Opened Settings. Choose Update there.";
export const UPDATE_IN_SETTINGS = "In Settings → Plugins → Manage plugins, choose Look for updates, then Update.";
/** How long requestUpdates waits for a running check, and Buzz's per-caller refresh throttle. */
export const UPDATE_SETTLE_MS = 30000;
export const UPDATE_THROTTLE_MS = 60000;
const INSTALL_HINT = "In Settings → Plugins → Manage plugins → Add, use github.com/enrichlayer/buzz-plugins on main and select folder ";
const PINNED_HINT = "An old copy (installed from a tag, another branch, the old repository or before version numbers), so it never gets updates. In Settings → Plugins → Manage plugins, remove it, then install it again from github.com/enrichlayer/buzz-plugins on main, folder ";
const NO_UPDATES_HINT = "Use Settings → Plugins → Look for updates";

/**
 * Event kinds layer 2 might publish; diagnostics only asks session.outbox.supports(kind), never sends.
 * 9 is the ordinary channel message, shown as a baseline next to the two candidates.
 */
export const DIAGNOSTIC_KINDS = [
  { kind: 9, label: "channel message (baseline)" },
  { kind: 1078, label: "regular app event (not in the Buzz write list)" },
  { kind: 30078, label: "addressable app data (Buzz signs it only as an encrypted channel recipe)" },
  { kind: 30315, label: "user status (team status reports use this)" },
];

// ---- Validation: same grammar as Buzz src/plugins/installer.ts (git sources) ----

const pluginIdRe = /^[a-z][a-z0-9.-]{0,127}$/;
const referenceRe = /^[A-Za-z0-9._/-]{1,200}$/;
const pathSegmentRe = /^[A-Za-z0-9._@+-]{1,100}$/;
const commitRe = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const sshUserRe = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const scpRepositoryRe = /^([A-Za-z0-9][A-Za-z0-9._-]{0,63})@([A-Za-z0-9.-]+):([A-Za-z0-9._~/+-]+)$/;

/** Installer id regex plus the manifest rules: at most 80 bytes, no empty segments, no trailing dot. */
export function isValidPluginId(id) {
  return typeof id === "string" && pluginIdRe.test(id) && id.length <= 80 && !id.includes("..") && !id.includes("-.") && !id.endsWith(".");
}

function githubTree(host, path) {
  const name = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  return name === "github.com" && path.split("/").filter(Boolean).length !== 2;
}

function gitRepository(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  if (/[\s\p{Cc}\p{Cf}\P{ASCII}]/u.test(value)) return null;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\/[^/?#]*%/.test(value)) return null;
  const scp = scpRepositoryRe.exec(value);
  if (scp) return scp[2].startsWith("-") || githubTree(scp[2], scp[3]) ? null : value;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "ssh:") ||
      !url.hostname ||
      url.hostname.startsWith("-") ||
      url.password ||
      (url.protocol === "https:" && url.username) ||
      (url.protocol === "ssh:" && url.username && !sshUserRe.test(url.username)) ||
      url.search ||
      url.hash ||
      url.pathname.replaceAll("/", "") === "" ||
      githubTree(url.hostname, url.pathname)
    ) return null;
    return value;
  } catch {
    return null;
  }
}

function gitReference(value) {
  if (
    typeof value !== "string" ||
    !referenceRe.test(value) ||
    value.startsWith("-") ||
    value.startsWith("/") ||
    value.endsWith("/") ||
    value.includes("//") ||
    value.includes("..")
  ) return null;
  return value;
}

function relativePath(value) {
  if (value === ".") return value;
  if (typeof value !== "string" || value.length > 512) return null;
  return value.split("/").every((s) => s !== "." && s !== ".." && pathSegmentRe.test(s)) ? value : null;
}

/** The normalized git install source, or null when any field is outside the grammar Buzz accepts. */
export function parseInstallSource(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { repository, reference, path, commit, ...rest } = input;
  if (Object.keys(rest).length) return null;
  const repo = gitRepository(repository);
  const ref = gitReference(reference);
  if (!repo || !ref) return null;
  const p = path === undefined ? undefined : relativePath(path);
  if (p === null) return null;
  let pin;
  if (commit !== undefined) {
    if (typeof commit !== "string" || !commitRe.test(commit.toLowerCase())) return null;
    pin = commit.toLowerCase();
  }
  return { repository: repo, reference: ref, ...(p === undefined ? {} : { path: p }), ...(pin === undefined ? {} : { commit: pin }) };
}

/**
 * Checks every catalog entry; never throws.
 * Returns rows: { ok: true, id, name, description, required, source? } or { ok: false, label, error }.
 * required defaults to true; only an explicit false makes an entry optional.
 */
export function validateCatalog(catalog) {
  if (!Array.isArray(catalog)) return [{ ok: false, label: "Plugin list", error: "The plugin list could not be read" }];
  const seen = new Set();
  return catalog.map((entry, i) => {
    const e = entry && typeof entry === "object" ? entry : {};
    const name = typeof e.name === "string" ? e.name.trim() : "";
    const label = name || (typeof e.id === "string" && e.id) || `Entry ${i + 1}`;
    const bad = (error) => ({ ok: false, label, error });
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return bad("This entry is not set up correctly");
    if (!isValidPluginId(e.id)) return bad("This entry has an invalid plugin id");
    if (seen.has(e.id)) return bad("This plugin is listed twice");
    if (!name || name.length > 80) return bad("This entry needs a name");
    if (e.description !== undefined && typeof e.description !== "string") return bad("This entry has an invalid description");
    if (e.required !== undefined && typeof e.required !== "boolean") return bad("This entry has an invalid required flag");
    let source;
    if (e.source !== undefined) {
      source = parseInstallSource(e.source);
      if (!source) return bad("This entry has an invalid install link");
    }
    seen.add(e.id);
    return { ok: true, id: e.id, name, description: e.description ?? "", required: e.required !== false, ...(source ? { source } : {}) };
  });
}

// ---- Status helpers ----

/** Maps the host answer to "installed" | "absent" | "unknown". A missing method is unknown, not absent. */
export function readStatus(installer, id) {
  try {
    if (typeof installer?.getInstallationStatus !== "function") return "unknown";
    const s = installer.getInstallationStatus(id);
    return s === "installed" || s === "absent" ? s : "unknown";
  } catch {
    return "unknown";
  }
}

/** Retired plugin ids that are installed here, in RETIRED order. statuses: installer status per id. */
export function installedRetired(statuses, retired = RETIRED) {
  return retired.filter((r) => statuses?.[r.id] === "installed").map((r) => r.id);
}

/** Plain steps to remove one plugin by hand, from the Buzz Manage plugins screen (upstream PluginMenu). */
export function removeSteps(name) {
  return `In Settings → Plugins → Manage plugins, open ${name}, choose ⋯ (More actions) → Delete, then Delete plugin.`;
}

/**
 * Counts over the valid rows: { missing, unknown, installed, outdated, pinned, remove }.
 * details: { id: { update } }; retired: installed retired ids (installedRetired).
 */
export function countStatuses(rows, statuses, details, retired = []) {
  const out = { missing: 0, unknown: 0, installed: 0, outdated: 0, pinned: 0, remove: Array.isArray(retired) ? retired.length : 0 };
  for (const r of rows) {
    if (!r.ok) continue;
    const s = statuses[r.id];
    if (s === "installed") {
      out.installed++;
      if (details?.[r.id]?.update === "available") out.outdated++;
      else if (details?.[r.id]?.update === "pinned") out.pinned++;
    } else if (s === "absent") out.missing++;
    else out.unknown++;
  }
  return out;
}

/** Required rows (and invalid rows, so their errors still show with the team plugins) vs valid optional rows. */
export const requiredRows = (rows) => rows.filter((r) => !r.ok || r.required !== false);
export const optionalRows = (rows) => rows.filter((r) => r.ok && r.required === false);

/** Page header text. */
export function summary({ missing, unknown, outdated = 0, pinned = 0, remove = 0 }) {
  const parts = [];
  if (missing > 0) parts.push(`${missing} to install`);
  if (outdated > 0) parts.push(`${outdated} to update`);
  if (pinned > 0) parts.push(`${pinned} to reinstall from main`);
  if (remove > 0) parts.push(`${remove} to remove`);
  if (parts.length) return parts.join(", ");
  if (unknown > 0) return "Could not check yet";
  return "All installed";
}

/** Checklist chip. update: "available" | "current" | "pinned" | "unknown" | undefined (only read when installed). */
export function statusChip(status, update) {
  if (status === "installed") {
    if (update === "available") return "Update available";
    if (update === "pinned") return "Pinned to an old version · Reinstall from main";
    return update === "current" ? "Up to date" : "Installed";
  }
  return status === "absent" ? "Not installed" : "Unknown";
}

/**
 * The plugin row's chip in the fixed action column: { tone, label, title? }. Short labels so every state
 * fits the same column; the row text carries the longer hints. "Installed" without a verdict is
 * visually distinct (dashed outline) and explains itself in the title.
 */
export function rowChip(status, update) {
  if (status === "installed") {
    if (update === "available") return { tone: "warning", label: "Update available" };
    if (update === "pinned") return { tone: "warning", label: "Old version", title: "An old copy (a tag, the old repository or before version stamps): reinstall from main" };
    if (update === "current") return { tone: "success", label: "Up to date" };
    return { tone: "unknown", label: "Not checked", title: "Installed. Buzz hasn't checked this one for updates" };
  }
  if (status === "absent") return { tone: "warning", label: "Not installed" };
  return { tone: "unknown", label: "Unknown", title: "Buzz did not say whether this plugin is installed" };
}

/**
 * When Buzz's checker last finished, in epoch ms, or null. Only Buzz's own times count: the snapshot's
 * checkedAt and the verdict times copied from earlier snapshots (pluginUpdateState), never when Hub
 * asked. The snapshot's checkedAt is reset when the installed set changes (a new install), while the
 * per-plugin verdicts it produced still stand, so the newest of those is the honest "last checked".
 * Times after `now` are ignored, so a skewed clock cannot read as "just now".
 */
export function lastCheckedAt(checker, details = {}, now = Infinity) {
  const times = [Number(checker?.checkedAt), ...Object.values(details ?? {}).map((d) => Number(d?.checkedAt))].filter((t) => Number.isFinite(t) && t > 0 && t <= now);
  return times.length ? Math.max(...times) : null;
}

/** The update queue's final state, or null while it is still running. */
export function queueOutcome(queue) {
  const s = queue?.status;
  return s === "completed" || s === "cancelled" || s === "failed" || s === "partial" ? s : null;
}

/** [{ id, token? }] for each id from this snapshot's candidates. Read at the moment of use, never kept. */
export function candidateTokens(snapshot, ids) {
  const candidates = Array.isArray(snapshot?.candidates) ? snapshot.candidates : [];
  return ids.map((id) => {
    const c = candidates.find((x) => x && x.id === id && typeof x.token === "string");
    return c ? { id, token: c.token } : { id };
  });
}

const secondsText = (ms) => `${Math.max(0, Math.round(ms / 1000))} s`;
/** "fresh, checkedAt 12 s before" for a snapshot summary { status, checkedAt } taken at `at`. */
export const snapshotText = (s, at) => !s ? "no snapshot"
  : `${s.status ?? "?"}, checkedAt ${Number(s.checkedAt) > 0 ? `${secondsText(at - Number(s.checkedAt))} before` : "none"}`;

/** Plain Diagnostics lines for the last update request (requestUpdates). Ids and results only, no tokens. */
export function updateRequestLines(attempt) {
  if (!attempt) return ["last update request: none"];
  const has = (list) => (list ?? []).map((c) => `${c.id} ${c.token ? "candidate with token" : "no candidate"}`).join("; ") || "none";
  return [
    `last update request: ${new Date(attempt.at).toISOString()}`,
    `  ids: ${attempt.ids.join(", ")}`,
    `  snapshot before try 1: ${snapshotText(attempt.before, attempt.at)}${attempt.waited != null ? ` (waited ${secondsText(attempt.waited)} for a running check)` : ""}`,
    `  candidates for try 1: ${has(attempt.candidates)}`,
    `  try 1: ${attempt.try1 ?? "not reached"}`,
    `  refresh: ${attempt.refresh ?? "not needed"}`,
    ...(attempt.candidates2 ? [`  snapshot before try 2: ${snapshotText(attempt.before2, attempt.at2)}`, `  candidates for try 2: ${has(attempt.candidates2)}`] : []),
    `  try 2: ${attempt.try2 ?? "not needed"}`,
    `  fallback: ${attempt.fallback ?? "not needed"}`,
    ...(attempt.result ? [`  result: ${attempt.result}`] : []),
  ];
}

// ---- Set me up: everything needing action, one Buzz review at a time ----

/**
 * The Set me up steps, in order: installs of missing required plugins (catalog order), then updates of
 * required plugins Buzz lists with one, then retired plugins to remove. rows: validateCatalog output;
 * statuses, details: as on the page; retired: installed retired ids.
 * Step: { kind: "install" | "update" | "remove", id, name, source? (install) }. An update step runs the
 * same requestUpdates as the row's Update (tokens are read when it runs). Optional plugins keep their own
 * Install and Update; unknown states are skipped; a current plugin is never uninstalled.
 */
export function setupQueue({ rows = [], statuses = {}, details = {}, retired = [], retiredList = RETIRED } = {}) {
  const steps = [];
  const valid = rows.filter((r) => r.ok && r.required !== false);
  for (const r of valid) if (statuses[r.id] === "absent" && r.source) steps.push({ kind: "install", id: r.id, name: r.name, source: r.source });
  for (const r of valid) if (statuses[r.id] === "installed" && details[r.id]?.update === "available") steps.push({ kind: "update", id: r.id, name: r.name });
  for (const id of retired) {
    const r = retiredList.find((x) => x.id === id);
    if (r) steps.push({ kind: "remove", id, name: r.name });
  }
  return steps;
}

const STEP_VERB = { install: "Install", update: "Update", remove: "Remove" };
/** "Install Linear". */
export const stepLabel = (step) => `${STEP_VERB[step.kind] ?? step.kind} ${step.name}`;
/** "2 of 5" for the zero-based index. */
export const progressText = (index, total) => `${Math.min(index + 1, total)} of ${total}`;

export function reminderText(missing) {
  return missing === 1 ? "1 company plugin to install" : `${missing} company plugins to install`;
}

/** True when something is missing and the last reminder is at least 20h old (or unreadable, or in the future). */
export function reminderDue(missing, last, now) {
  if (!(missing > 0)) return false;
  const t = typeof last === "string" && last.trim() !== "" ? Number(last) : typeof last === "number" ? last : NaN;
  if (!Number.isFinite(t) || t <= 0 || t > now) return true;
  return now - t >= REMINDER_GAP_MS;
}

// ---- Team status: one report per person, read by everyone in the community ----
//
// Kind: 30315 (NIP-38 user status) with its own d tag. Checked against upstream source:
// - buzz-app signs every kind 30078 through `relay_kit_sign`, which only accepts an encrypted channel
//   recipe, so a plain JSON 30078 is refused before it reaches the relay (30078 is not usable here).
// - 30315 is in the native write list and `relay_sign` passes it without content rules; the relay
//   stores it globally (not channel scoped), keyed by (pubkey, kind, d), and it is not an author-only
//   kind, so any member can read anyone's. Buzz's own status UI reads only d = "general", so this
//   d tag never shows up as a person's visible status.
// The content is plugin install states and nothing else. Every community member can read it.
export const STATUS_KIND = 30315;
export const STATUS_D = "enrichlayer.hub/status";
/** NIP-43 member list, signed by the relay: ["member", pubkey, role] tags. */
export const ROSTER_KIND = 13534;
/** NIP-IA archived identities, signed by the relay: ["p", pubkey] tags. */
export const ARCHIVED_KIND = 13535;
const REPORT_KEY = "enrichlayer.hub:lastReport";
export const REPORT_REFRESH_MS = 24 * 60 * 60 * 1000;
export const REPORT_STALE_MS = 7 * 24 * 60 * 60 * 1000;
const REPORT_DEBOUNCE_MS = 3000;
const REPORT_CONFIRM_MS = 15000;
const REPORT_STATES = new Set(["installed", "not-installed", "unknown"]);
const HEX64 = /^[0-9a-f]{64}$/;
const isHex = (v) => typeof v === "string" && HEX64.test(v);

/** Installer status ("installed" | "absent" | anything) to the reported word. */
export function reportState(status) {
  return status === "installed" ? "installed" : status === "absent" ? "not-installed" : "unknown";
}

// ---- Update state, from what this person's own Buzz reports (no network, no grants) ----
//
// Checked against upstream block/buzz-app src/plugins/installer.ts and updates.ts:
// - pluginInstaller.getInstallationArtifactHash(id) (optional, newer hosts) returns the SHA-256 Buzz
//   recorded for the installed revision. Buzz exposes no manifest version and no git commit to
//   plugins, so this digest is the installed "revision". Reports carry its first 12 hex characters.
// - pluginInstaller.updates (optional) is Buzz's own update checker: getSnapshot() gives an aggregate
//   status plus known candidates { token, id, installedRevision, candidateRevision } and errors.
//   Absence from candidates is not a per-plugin verdict, so "current" is only claimed when the check
//   is fresh (Buzz: under 1h old, sources unchanged), the plugin came from git (the only source Buzz
//   checks) and it has no candidate and no error. A "current" verdict is kept for 24h while the same
//   revision stays installed, so the report does not flip to unknown when the 1h freshness lapses.
// - updates.queueUpdates(tokens) opens Buzz's own update review; it never updates silently. EL Hub
//   calls it only from requestUpdates, with tokens read from the snapshot at that moment.
//
// Install source ("Pinned to an old version"). Buzz's checker follows the saved reference: a plugin
// installed from the v1.0.0 tag is checked against that tag, which never moves, so the check finds
// nothing newer. "current" therefore also needs the install source to be this repository's main.
// Checked against upstream block/buzz-app:
// - src/plugins/installer.ts: getInstallationSource(id) returns only the source kind
//   ("git" | "url" | "folder" | "bundled" | "absent" | "unavailable"); no repository or reference.
//   compareInstallationRelease needs a signed publisher and a saved commit, so it answers "unknown"
//   for these unsigned plugins. Plugins cannot see the reference today.
// - src/plugins/update-checks.ts: checkGit(repository, reference, ..., gitScope(undefined, path)) and
//   crates/plugin-manager/src/imports.rs clone_tip: an empty reference clones without --branch, so it
//   follows the repository default branch (main here). A commit beside an empty reference is the
//   installed revision, not a pin.
// So with a host that only gives the kind (origin "unknown"), a clean fresh git check counts as
// "current": a tag-pinned install then also reads "current" (known gap, see README). A host that
// returns { repository, reference, ... } from getInstallationSource gets the full main/pinned check.
export const TEAM_REPO_KEY = "github.com/enrichlayer/buzz-plugins";

/** "host/owner/repo" for https, ssh and scp-style git URLs (lowercase, no .git, no trailing slash); null otherwise. */
export function repositoryKey(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  let v = value.trim();
  const scp = scpRepositoryRe.exec(v);
  if (scp) v = `ssh://${scp[1]}@${scp[2]}/${scp[3]}`;
  try {
    const url = new URL(v);
    if (!["https:", "ssh:", "http:", "git:"].includes(url.protocol) || !url.hostname) return null;
    const path = url.pathname.replace(/\/+$/, "").replace(/\.git$/i, "").replace(/^\/+/, "");
    return path ? `${url.hostname.toLowerCase().replace(/^www\./, "")}/${path.toLowerCase()}` : null;
  } catch {
    return null;
  }
}

/**
 * Where an installed plugin follows updates from: "main" (this repository, main or the repository
 * default), "pinned" (a tag, another branch or another repository) or "unknown" (no details).
 * source: a kind string (all upstream Buzz gives plugins today) or { repository, reference, path?, commit? }.
 */
export function classifyInstallSource(source, home = TEAM_REPO_KEY) {
  if (!source || typeof source !== "object" || Array.isArray(source)) return "unknown";
  const repo = repositoryKey(source.repository);
  if (!repo) return "unknown";
  if (repo !== home) return "pinned";
  const ref = typeof source.reference === "string" ? source.reference.trim() : source.reference == null ? "" : null;
  if (ref === null) return "unknown";
  return ref === "" || ref === "main" || ref === "refs/heads/main" ? "main" : "pinned";
}

export const REVISION_CHARS = 12;
export const UPDATE_VERDICT_MS = 24 * 60 * 60 * 1000;
export const UPDATE_REFRESH_MS = 12 * 60 * 60 * 1000;
const UPDATE_STATES = new Set(["available", "current", "pinned", "unknown"]);
const REVISION_RE = /^[0-9a-f]{7,64}$/;
const shortRevision = (v) => (typeof v === "string" && REVISION_RE.test(v.toLowerCase()) ? v.toLowerCase().slice(0, REVISION_CHARS) : undefined);

/** The update snapshot, or null when this Buzz has no update checker for plugins. Never throws. */
export function readUpdateSnapshot(installer) {
  try {
    const s = installer?.updates?.getSnapshot?.();
    return s && typeof s === "object" ? s : null;
  } catch {
    return null;
  }
}

/** Installed revision digest from getInstallationArtifactHash, or undefined. Never throws. */
export function readRevision(installer, id) {
  try {
    const r = installer?.getInstallationArtifactHash?.(id);
    return r?.status === "available" && typeof r.sha256 === "string" && /^[0-9a-f]{64}$/.test(r.sha256) ? r.sha256 : undefined;
  } catch {
    return undefined;
  }
}

/** Saved source kind ("git" | "url" | "folder" | "bundled" | ...) or undefined. Never throws. */
export function readSource(installer, id) {
  const s = readSourceInfo(installer, id);
  return s.kind;
}

/** { kind?, details? }: details only when the host returns the saved git source object. Never throws. */
export function readSourceInfo(installer, id) {
  try {
    const s = installer?.getInstallationSource?.(id);
    if (typeof s === "string") return { kind: s };
    if (s && typeof s === "object" && typeof s.repository === "string") return { kind: "git", details: s };
    if (s && typeof s === "object" && typeof s.kind === "string") return { kind: s.kind };
  } catch {}
  return {};
}

// ---- Plugin versions (npm run sync stamps VERSION in every plugin and LATEST_VERSIONS in EL Hub) ----
// Each plugin's apply() first writes { v: VERSION, at } to localStorage under VERSION_KEY_PREFIX + id;
// external plugins are ES modules in the same app window (upstream src/plugins/modules.ts), so EL Hub
// reads them. Code from before the stamps (the old repository, the v1.0.0 tag) announces nothing.
export const VERSION_KEY_PREFIX = "enrichlayer.plugin-version:";
const validVersion = (v) => (Number.isInteger(v) && v > 0 && v < 1e6 ? v : undefined);

/** The version a plugin announced at its last activation in this app, or undefined. Never throws. */
export function readAnnouncedVersion(id, storage = globalThis.localStorage) {
  if (id === SELF_ID) return VERSION;
  try { return validVersion(JSON.parse(storage?.getItem(VERSION_KEY_PREFIX + id) ?? "null")?.v); } catch { return undefined; }
}

// The highest EL Hub version in teammates' reports: EL Hub cannot know a newer EL Hub exists otherwise.
let seenHubVersion = 0;
const hubVersionListeners = new Set();
/** Records an EL Hub version seen in a report; listeners hear about a new highest one. */
export function noteHubVersion(version) {
  const v = validVersion(version);
  if (!v || v <= seenHubVersion) return;
  seenHubVersion = v;
  for (const fn of [...hubVersionListeners]) { try { fn(); } catch {} }
}

/** The latest version of a catalog plugin this EL Hub knows: its stamped catalog, or for itself its own. */
export function latestVersionOf(id) {
  return id === SELF_ID ? Math.max(VERSION, seenHubVersion) : validVersion(LATEST_VERSIONS[id]);
}

/**
 * Update verdict for one plugin: { update?, revision?, latest?, checkedAt?, version?, latestVersion? }.
 * id: plugin id; status: installer status; source: saved source kind; origin: classifyInstallSource(...);
 * revision: full installed digest or undefined;
 * snapshot: updates.getSnapshot() or null; previous: an earlier { revision, update: "current", at }.
 * update is set only for installed plugins and is "available" | "current" | "pinned" | "unknown".
 * "current" needs origin "main" or "unknown" (the host hides the reference); "pinned" never is.
 * version: what the plugin announced (readAnnouncedVersion); latestVersion: latestVersionOf(id). With a
 * latest version known, the versions decide, whatever Buzz's checker says: none announced → "pinned"
 * (code from before the stamps: reinstall from main), lower → "available", same or higher → "current".
 * Buzz's own candidate still wins, so the Update button can use its token.
 */
export function pluginUpdateState({ id, status, source, origin = "unknown", revision, snapshot, previous, now, version, latestVersion }) {
  if (status !== "installed") return {};
  const known = validVersion(latestVersion);
  const announced = validVersion(version);
  const versions = known ? { ...(announced ? { version: announced } : {}), latestVersion: known } : {};
  const candidates = Array.isArray(snapshot?.candidates) ? snapshot.candidates : [];
  const errors = Array.isArray(snapshot?.errors) ? snapshot.errors : [];
  const candidate = candidates.find((c) => c && c.id === id);
  const rev = revision ?? (candidate && /^[0-9a-f]{64}$/.test(candidate.installedRevision) ? candidate.installedRevision : undefined);
  const base = rev ? { revision: rev } : {};
  // A candidate for a different installed revision is left over from before an update: not a verdict.
  if (candidate && typeof candidate.token === "string" && (!revision || candidate.installedRevision === revision)) {
    const latest = shortRevision(candidate.candidateRevision);
    return { ...base, ...versions, update: "available", ...(latest ? { latest } : {}) };
  }
  if (origin === "pinned") return { ...base, ...versions, update: "pinned" };
  if (known) {
    if (!announced) return { ...base, ...versions, update: "pinned" };
    if (announced < known) return { ...base, ...versions, update: "available" };
    const checked = Number(snapshot?.checkedAt);
    const fresh = (snapshot?.status === "fresh" || snapshot?.status === "error") && Number.isFinite(checked) && checked > 0;
    return { ...base, ...versions, update: "current", ...(fresh && source === "git" ? { checkedAt: checked } : {}) };
  }
  if (candidate || errors.some((e) => e && e.id === id) || source !== "git") return { ...base, update: "unknown" };
  const checkedAt = Number(snapshot?.checkedAt);
  if ((snapshot?.status === "fresh" || snapshot?.status === "error") && Number.isFinite(checkedAt) && checkedAt > 0) {
    return { ...base, update: "current", checkedAt };
  }
  const at = Number(previous?.at);
  if (rev && previous?.update === "current" && previous.revision === rev && Number.isFinite(at) && at <= now && now - at < UPDATE_VERDICT_MS) {
    return { ...base, update: "current", checkedAt: at };
  }
  return { ...base, update: "unknown" };
}

/** True when Hub should ask Buzz's checker to look again: stale, and nobody checked for 12h. */
export function updateRefreshDue(snapshot, lastAttempt, now) {
  if (!snapshot || snapshot.status !== "stale") return false;
  const checked = Number(snapshot.checkedAt) || 0;
  const tried = Number(lastAttempt) || 0;
  return now - Math.max(checked, tried > now ? 0 : tried) >= UPDATE_REFRESH_MS;
}

/**
 * The current status report version. A person whose latest report has a lower `v` runs an old EL Hub
 * (installed from the archived private repository): it never updates, so Team status counts them as
 * not set up ("Old EL Hub") whatever the report lists.
 */
export const REPORT_VERSION = 2;

/**
 * The report content for this person:
 * { v: 2, plugins: { id: { state, revision?, update?, latest?, version? } }, catalog: [ids], retired?: [ids], updatedAt }.
 * version is the plugin's announced VERSION; older EL Hubs ignore it, so the payload stays v2.
 * retired lists installed plugins we no longer ship; it is left out when empty, and older EL Hubs
 * ignore it, so the payload stays v2 and backward compatible.
 * details: { id: pluginUpdateState(...) }; only state, a 12-character revision, the update flag and
 * the 12-character newer revision are published (never tokens, paths, errors or account data).
 */
export function buildStatusPayload(statuses, ids, now, details, retired = []) {
  const catalog = [...new Set((Array.isArray(ids) ? ids : []).filter(isValidPluginId))];
  const old = [...new Set((Array.isArray(retired) ? retired : []).filter((id) => isValidPluginId(id) && !catalog.includes(id)))].sort();
  const plugins = {};
  for (const id of catalog) {
    const state = reportState(statuses?.[id]);
    const entry = { state };
    if (state === "installed") {
      const d = details?.[id] ?? {};
      const revision = shortRevision(d.revision);
      if (revision) entry.revision = revision;
      entry.update = UPDATE_STATES.has(d.update) ? d.update : "unknown";
      const latest = entry.update === "available" ? shortRevision(d.latest) : undefined;
      if (latest) entry.latest = latest;
      const version = validVersion(d.version);
      if (version) entry.version = version;
    }
    plugins[id] = entry;
  }
  return { v: REPORT_VERSION, plugins, catalog, ...(old.length ? { retired: old } : {}), updatedAt: new Date(now).toISOString() };
}

/** Order-independent identity of a payload's meaning; updatedAt is left out on purpose. */
export function reportKey(payload) {
  const plugins = Object.entries(payload?.plugins ?? {})
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, p]) => [id, p && typeof p === "object" ? [p.state, p.revision ?? null, p.update ?? null, p.latest ?? null, ...(p.version ? [p.version] : [])] : p]);
  const retired = [...(payload?.retired ?? [])].sort();
  return JSON.stringify([[...(payload?.catalog ?? [])].sort(), plugins, ...(retired.length ? [retired] : [])]);
}

/** True when there is no usable last publish, the content changed, or the last one is 24h old (or in the future). */
export function publishDue(last, key, now) {
  if (!last || typeof last !== "object" || last.key !== key) return true;
  const at = Number(last.at);
  if (!Number.isFinite(at) || at <= 0 || at > now) return true;
  return now - at >= REPORT_REFRESH_MS;
}

/** Last publish for one community and identity, from the stored map; null when absent or unreadable. */
export function readLastReport(raw, scope) {
  try {
    const all = JSON.parse(raw);
    const entry = all && typeof all === "object" && !Array.isArray(all) ? all[scope] : null;
    return entry && typeof entry === "object" && typeof entry.key === "string" ? { key: entry.key, at: Number(entry.at) } : null;
  } catch {
    return null;
  }
}

/** The stored map with this scope's last publish set; keeps the 8 most recent scopes. */
export function writeLastReport(raw, scope, key, at) {
  let all = {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) all = parsed;
  } catch {}
  all[scope] = { key, at };
  const kept = Object.entries(all).filter(([, v]) => v && typeof v === "object").sort(([, a], [, b]) => Number(b.at) - Number(a.at)).slice(0, 8);
  return JSON.stringify(Object.fromEntries(kept));
}

/** One reported plugin entry (v1 string or v2 object) as { state, revision?, update?, latest? }, or null. */
export function parsePluginEntry(value, version) {
  if (version === 1) return REPORT_STATES.has(value) ? { state: value, ...(value === "installed" ? { update: "unknown" } : {}) } : null;
  if (!value || typeof value !== "object" || Array.isArray(value) || !REPORT_STATES.has(value.state)) return null;
  const entry = { state: value.state };
  if (value.state !== "installed") return entry;
  const revision = shortRevision(value.revision);
  if (revision) entry.revision = revision;
  entry.update = UPDATE_STATES.has(value.update) ? value.update : "unknown";
  const latest = entry.update === "available" ? shortRevision(value.latest) : undefined;
  if (latest) entry.latest = latest;
  const v = validVersion(value.version);
  if (v) entry.version = v;
  return entry;
}

/**
 * A valid status report event as { pubkey, id, createdAt (ms), version, plugins, catalog }, or null.
 * plugins: { id: { state, revision?, update?, latest? } }. v1 reports (states only) read as update unknown.
 */
export function parseStatusEvent(event) {
  if (!event || typeof event !== "object" || event.kind !== STATUS_KIND || !isHex(event.pubkey)) return null;
  if (!Number.isInteger(event.created_at) || event.created_at <= 0 || !Array.isArray(event.tags)) return null;
  const d = event.tags.filter((t) => Array.isArray(t) && t[0] === "d");
  if (d.length !== 1 || d[0][1] !== STATUS_D) return null;
  if (typeof event.content !== "string" || event.content.length > 16384) return null;
  let body;
  try { body = JSON.parse(event.content); } catch { return null; }
  if (!body || (body.v !== 1 && body.v !== 2) || !body.plugins || typeof body.plugins !== "object" || Array.isArray(body.plugins)) return null;
  const plugins = {};
  for (const [id, value] of Object.entries(body.plugins)) {
    const entry = isValidPluginId(id) ? parsePluginEntry(value, body.v) : null;
    if (entry) plugins[id] = entry;
  }
  if (plugins[SELF_ID]?.version) noteHubVersion(plugins[SELF_ID].version);
  const catalog = Array.isArray(body.catalog) ? body.catalog.filter(isValidPluginId) : Object.keys(plugins);
  const retired = Array.isArray(body.retired) ? [...new Set(body.retired.filter(isValidPluginId))].slice(0, 32) : [];
  return { pubkey: event.pubkey, id: typeof event.id === "string" ? event.id : "", createdAt: event.created_at * 1000, version: body.v, plugins, catalog, retired };
}

/** NIP-01 replaceable order: newer created_at wins, then the lower id. */
function newer(a, b) {
  if (!b) return true;
  if (a.created_at !== b.created_at) return a.created_at > b.created_at;
  return String(a.id) < String(b.id);
}

/** Latest valid report per author: Map pubkey -> report. */
export function latestReports(events) {
  const best = new Map();
  for (const event of Array.isArray(events) ? events : []) {
    const report = parseStatusEvent(event);
    if (!report) continue;
    const held = best.get(report.pubkey);
    if (!held || newer(event, held.event)) best.set(report.pubkey, { event, report });
  }
  return new Map([...best].map(([k, v]) => [k, v.report]));
}

function newestFrom(events, kind, authorities) {
  let found;
  for (const e of Array.isArray(events) ? events : []) {
    if (e?.kind === kind && authorities.includes(e.pubkey) && Array.isArray(e.tags) && Number.isInteger(e.created_at) && newer(e, found)) found = e;
  }
  return found;
}

/** Members from the newest relay-signed 13534 list: [{ pubkey, role }], or null when there is none. */
export function parseRoster(events, authorities) {
  const list = newestFrom(events, ROSTER_KIND, (authorities ?? []).filter(isHex));
  if (!list) return null;
  const seen = new Map();
  for (const t of list.tags) {
    if (Array.isArray(t) && t[0] === "member" && isHex(t[1]) && !seen.has(t[1])) seen.set(t[1], typeof t[2] === "string" ? t[2] : "member");
  }
  return [...seen].map(([pubkey, role]) => ({ pubkey, role }));
}

/** Archived identities from the newest relay-signed 13535 list (empty when there is none). */
export function parseArchived(events, authorities) {
  const list = newestFrom(events, ARCHIVED_KIND, (authorities ?? []).filter(isHex));
  return new Set((list?.tags ?? []).filter((t) => Array.isArray(t) && t[0] === "p" && isHex(t[1])).map((t) => t[1]));
}

// ---- Hidden agents: identities an admin hid from Team status ----
//
// Some agents run outside Buzz and carry no bot marker at all (no profile flag, no NIP-OA tag, no agent
// records), so detectBots cannot see them. Owners and admins can hide those by hand. Each admin's Hub
// publishes its own list as kind 30315 (the same kind and send path as the status report, see above)
// with d = NOT_PEOPLE_D and content { v: 1, pubkeys: [...], shown?: [...] }. Only lists by a current
// owner/admin in the relay-signed member list (kind 13534) or by the relay key count, so a regular
// member cannot hide anyone. With no member list, no list is applied and everyone stays visible.
// Lists are joined per identity: the newest counted list that names it decides. `pubkeys` hides,
// `shown` is an admin's Undo, so one admin can reverse another's mistake. With no Undo involved this
// is the plain union of every admin's list.
export const NOT_PEOPLE_D = "enrichlayer.hub/not-people";
const NOT_PEOPLE_MAX = 500;
const ADMIN_ROLES = new Set(["owner", "admin"]);

const hexSet = (list) => [...new Set((Array.isArray(list) ? list : []).filter(isHex))];

/** The list content: { v: 1, pubkeys, shown? }, sorted, deduplicated, an identity in one of the two only. */
export function buildNotPeoplePayload({ pubkeys = [], shown = [] } = {}) {
  const hide = hexSet(pubkeys).sort().slice(0, NOT_PEOPLE_MAX);
  const held = new Set(hide);
  const back = hexSet(shown).filter((pk) => !held.has(pk)).sort().slice(0, NOT_PEOPLE_MAX);
  return { v: 1, pubkeys: hide, ...(back.length ? { shown: back } : {}) };
}

/** The event input for the outbox. */
export function notPeopleEventInput(payload) {
  return { kind: STATUS_KIND, content: JSON.stringify(buildNotPeoplePayload(payload)), tags: [["d", NOT_PEOPLE_D]] };
}

/** { pubkey, id, createdAt (seconds), pubkeys, shown } or null when the event is not a valid list. */
export function parseNotPeopleEvent(event) {
  if (!event || typeof event !== "object" || event.kind !== STATUS_KIND || !isHex(event.pubkey) || !Number.isInteger(event.created_at) || !Array.isArray(event.tags)) return null;
  const d = event.tags.filter((t) => Array.isArray(t) && t[0] === "d");
  if (d.length !== 1 || d[0][1] !== NOT_PEOPLE_D) return null;
  if (typeof event.content !== "string" || event.content.length > 65536) return null;
  let body;
  try { body = JSON.parse(event.content); } catch { return null; }
  if (!body || body.v !== 1 || !Array.isArray(body.pubkeys)) return null;
  const { pubkeys, shown = [] } = buildNotPeoplePayload(body);
  return { pubkey: event.pubkey, id: typeof event.id === "string" ? event.id : "", createdAt: event.created_at, pubkeys, shown };
}

/** Owners and admins in the member list (roster from parseRoster). */
export function rosterAdmins(roster) {
  return hexSet((roster ?? []).filter((m) => typeof m?.role === "string" && ADMIN_ROLES.has(m.role.toLowerCase())).map((m) => m.pubkey));
}

/**
 * Joins the counted lists. roster null: nothing applies (applied false). Returns { hidden: Set, lists: Map
 * author -> parsed list, applied }. Lists by anyone but a roster owner/admin or an authority are ignored.
 */
export function resolveNotPeople(events, { roster = null, authorities = [] } = {}) {
  if (!roster) return { hidden: new Set(), lists: new Map(), applied: false };
  const trusted = new Set([...rosterAdmins(roster), ...hexSet(authorities)]);
  const latest = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    if (!trusted.has(e?.pubkey)) continue;
    const list = parseNotPeopleEvent(e);
    if (list && newer(e, latest.get(e.pubkey)?.event)) latest.set(e.pubkey, { event: e, list });
  }
  const decided = new Map();
  for (const { event, list } of latest.values()) {
    for (const [pks, hide] of [[list.pubkeys, true], [list.shown, false]]) {
      for (const pk of pks) {
        const held = decided.get(pk);
        if (!held || newer(event, held.event)) decided.set(pk, { event, hide });
      }
    }
  }
  const hidden = new Set([...decided].filter(([, v]) => v.hide).map(([pk]) => pk));
  return { hidden, lists: new Map([...latest].map(([pk, v]) => [pk, v.list])), applied: true };
}

/**
 * The viewer's next list after hiding `hide` and undoing `show`. own: the viewer's current list (or
 * undefined); hidden: the joined result. Entries another admin has since overruled are dropped, so
 * republishing never brings back a decision someone else reversed.
 */
export function nextNotPeopleList({ own, hidden = new Set(), hide = [], show = [] }) {
  const add = new Set(hexSet(hide));
  const back = new Set(hexSet(show));
  const pubkeys = [...(own?.pubkeys ?? []).filter((pk) => hidden.has(pk) && !back.has(pk)), ...add];
  const shown = [...(own?.shown ?? []).filter((pk) => !hidden.has(pk) && !add.has(pk)), ...[...back].filter((pk) => !add.has(pk))];
  return buildNotPeoplePayload({ pubkeys, shown });
}

// ---- Bots: only people need the plugins ----
//
// An identity is a bot when any of these signals says so (checked against upstream block/buzz and
// block/buzz-app; see README "Team report from the command line" for file references):
// - "profile-flag": kind 0 content is_agent / isAgent true (buzz-app features/relay/profiles.ts) or
//   the NIP-24 bot flag true; also Buzz's own profile projection isAgent.
// - "owner-attestation": a NIP-OA ["auth", owner, conditions, sig] tag on any event the identity signed
//   (profiles.ts marks such a kind 0 as an agent; buzz-app features/agents/owner-attestation.ts).
// - "agent-profile": the identity published a kind 10100 agent profile (buzz-core kind.rs
//   KIND_AGENT_PROFILE: "Agent metadata + owner reference (agent-authored)").
// - "managed-agent": a community member published a kind 30177 managed-agent record whose d tag is
//   this identity (buzz-core kind.rs KIND_MANAGED_AGENT, keyed by agent pubkey).
// - "member-role": the relay-signed roles. NIP-43 relay roles are owner/admin/member only (buzz
//   schema/tables/public/relay_members.sql), so the agent role lives on the relay-signed channel member
//   lists, kind 39002 ["p", pubkey, relay, "bot"] (buzz-core channel.rs MemberRole::Bot). A "bot" or
//   "agent" NIP-43 role is honoured too.
export const PROFILE_KIND = 0;
export const AGENT_PROFILE_KIND = 10100;
export const MANAGED_AGENT_KIND = 30177;
export const CHANNEL_MEMBERS_KIND = 39002;
const BOT_ROLES = new Set(["bot", "agent"]);
const SIG128 = /^[0-9a-f]{128}$/;

/** True when the event carries a NIP-OA owner attestation tag (same shape test as Buzz's profiles.ts). */
export function hasOwnerAttestation(event) {
  return Array.isArray(event?.tags) && event.tags.some((t) => Array.isArray(t) && t.length === 4 && t[0] === "auth" &&
    isHex(t[1]) && t[1] !== event.pubkey && typeof t[2] === "string" && SIG128.test(t[3] ?? ""));
}

function cleanName(value) {
  if (typeof value !== "string") return undefined;
  const name = value.trim();
  return name && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}\ufff9-\ufffb]/u.test(name) ? name.slice(0, 80) : undefined;
}

/** Latest kind 0 per author: Map pubkey -> { name?, picture?, isAgent?, bot? }. display_name wins, as in Buzz. */
export function parseProfiles(events) {
  const latest = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    if (e?.kind !== PROFILE_KIND || !isHex(e.pubkey) || !Number.isInteger(e.created_at) || !Array.isArray(e.tags)) continue;
    if (newer(e, latest.get(e.pubkey))) latest.set(e.pubkey, e);
  }
  const out = new Map();
  for (const [pubkey, e] of latest) {
    let body = {};
    try { const b = JSON.parse(e.content); if (b && typeof b === "object" && !Array.isArray(b)) body = b; } catch {}
    const name = cleanName(body.display_name) ?? cleanName(body.name);
    const picture = typeof body.picture === "string" && /^https:\/\//.test(body.picture) ? body.picture : undefined;
    const flagged = body.is_agent === true || body.isAgent === true;
    out.set(pubkey, { ...(name ? { name } : {}), ...(picture ? { picture } : {}), ...(flagged ? { isAgent: true } : {}), ...(body.bot === true ? { bot: true } : {}) });
  }
  return out;
}

/**
 * Bot signals per identity: Map pubkey -> sorted signal names (only identities with at least one).
 * roster: [{ pubkey, role }] or null; events: every raw event read (profiles, agent profiles, managed
 * agents, channel member lists, status reports); authorities: relay keys trusted for kind 39002;
 * profile(pk): Buzz's profile projection, if any.
 */
export function detectBots({ pubkeys = [], roster = null, events = [], authorities = [], profile = () => undefined }) {
  const wanted = new Set(pubkeys.filter(isHex));
  const members = new Set((roster ?? []).map((m) => m.pubkey).filter(isHex));
  const trusted = new Set(authorities.filter(isHex));
  const signals = new Map();
  const add = (pk, signal) => {
    if (!wanted.has(pk)) return;
    if (!signals.has(pk)) signals.set(pk, new Set());
    signals.get(pk).add(signal);
  };
  for (const m of roster ?? []) if (typeof m.role === "string" && BOT_ROLES.has(m.role.toLowerCase())) add(m.pubkey, "member-role");
  const list = Array.isArray(events) ? events : [];
  for (const [pk, p] of parseProfiles(list)) if (p.isAgent || p.bot) add(pk, "profile-flag");
  for (const e of list) {
    if (!e || !Array.isArray(e.tags)) continue;
    if (isHex(e.pubkey) && hasOwnerAttestation(e)) add(e.pubkey, "owner-attestation");
    if (e.kind === AGENT_PROFILE_KIND && isHex(e.pubkey)) add(e.pubkey, "agent-profile");
    if (e.kind === MANAGED_AGENT_KIND && members.has(e.pubkey)) {
      const d = e.tags.find((t) => Array.isArray(t) && t[0] === "d")?.[1];
      if (isHex(d) && d !== e.pubkey) add(d, "managed-agent");
    }
    if (e.kind === CHANNEL_MEMBERS_KIND && trusted.has(e.pubkey)) {
      for (const t of e.tags) if (Array.isArray(t) && t[0] === "p" && isHex(t[1]) && typeof t[3] === "string" && BOT_ROLES.has(t[3].toLowerCase())) add(t[1], "member-role");
    }
  }
  for (const pk of wanted) {
    let p;
    try { p = profile(pk); } catch {}
    if (p?.isAgent) add(pk, "profile-flag");
  }
  return new Map([...signals].map(([pk, s]) => [pk, [...s].sort()]));
}

const STATE_ORDER = { "old-hub": -1, missing: 0, outdated: 1, remove: 2, "no-report": 3, unclear: 4, unchecked: 5, "all-set": 6 };
const RETIRED_NAMES = new Map(RETIRED.map((r) => [r.id, r.name]));

/**
 * Per-member lists and state from one parsed report and the catalog ids/names.
 * missing: not installed; outdated: installed with an update available; pinned: installed from a tag,
 * another branch or another repository; unclear: install state unknown (or not in the report);
 * unchecked: installed, update state unknown (always so for v1 reports); remove: retired plugins still
 * installed (report.retired), by name.
 * state: "missing" (also when some are out of date) | "outdated" (also pinned) | "remove" | "unclear" |
 * "unchecked" | "all-set". ids are the required plugins and set the state; optionalIds never do, and
 * land in out.optional: { installed, missing, outdated, unclear } by name.
 */
export function reportRowState(report, ids, names = new Map(), retiredNames = RETIRED_NAMES, optionalIds = []) {
  const out = { missing: [], outdated: [], pinned: [], unclear: [], unchecked: [], remove: [], optional: { installed: [], missing: [], outdated: [], unclear: [] } };
  for (const id of optionalIds) {
    const p = report?.plugins?.[id];
    const name = names.get(id) ?? id;
    if (p?.state === "not-installed") out.optional.missing.push(name);
    else if (p?.state !== "installed") out.optional.unclear.push(name);
    else {
      out.optional.installed.push(name);
      if (p.update === "available" || p.update === "pinned" || versionBehind(p, latestVersionOf(id))) out.optional.outdated.push(name + versionNote(p, latestVersionOf(id)));
    }
  }
  for (const id of report?.retired ?? []) out.remove.push(retiredNames.get(id) ?? id);
  for (const id of ids) {
    const p = report?.plugins?.[id];
    const name = names.get(id) ?? id;
    if (selfUnreported(id, p)) continue;
    if (p?.state === "not-installed") out.missing.push(name);
    else if (p?.state !== "installed") out.unclear.push(name);
    else if (p.update === "available" || versionBehind(p, latestVersionOf(id))) out.outdated.push(name + versionNote(p, latestVersionOf(id)));
    else if (p.update === "pinned") out.pinned.push(name);
    else if (p.update !== "current") out.unchecked.push(name);
  }
  out.state = out.missing.length ? "missing" : out.outdated.length || out.pinned.length ? "outdated" : out.remove.length ? "remove"
    : out.unclear.length ? "unclear" : out.unchecked.length ? "unchecked" : "all-set";
  return out;
}

// ---- Per-person status over the catalog: one helper for Team status, hub_get_team_status and the CLI ----

/** Per-plugin state from a person's latest report; one vocabulary for the matrix cells and the JSON. */
export const PLUGIN_MARKS = {
  "up-to-date": "Up to date",
  "update-available": "Update available",
  pinned: "Pinned to an old version",
  unknown: "Installed, update status unknown",
  "not-installed": "Not installed",
  "no-data": "No data",
};

/** True when a reported version is lower than the latest this EL Hub knows (its own catalog). */
const versionBehind = (entry, latest) => Boolean(entry?.version && latest && entry.version < latest);
/** " (v12, latest v15)" after a name when the report says which older version is installed. */
export const versionNote = (entry, latest) => (versionBehind(entry, latest) ? ` (v${entry.version}, latest v${latest})` : "");

/** True for EL Hub's own entry when a report does not give its state (EL Hubs before it listed itself). */
const selfUnreported = (id, entry) => id === SELF_ID && entry?.state !== "installed" && entry?.state !== "not-installed";

/** entry: a parsed report plugin entry ({ state, update? }); reported: the person has a report at all. */
export function pluginMark(entry, reported = true, latest = undefined) {
  if (!reported) return "no-data";
  if (entry?.state === "not-installed") return "not-installed";
  if (entry?.state !== "installed") return "no-data"; // not in the report, or its state was unknown
  if (entry.update === "available" || versionBehind(entry, latest)) return "update-available";
  if (entry.update === "pinned") return "pinned";
  return entry.update === "current" ? "up-to-date" : "unknown";
}

/** Overall status per person, from required plugins only. rank orders the Team status table. */
export const PERSON_STATUS = {
  "not-installed": { label: "Not installed", tone: "danger", rank: 0 },
  "old-hub": { label: "Old EL Hub", tone: "danger", rank: 1 },
  "not-up-to-date": { label: "Not up to date", tone: "danger", rank: 2 },
  partial: { label: "Partially up to date", tone: "warning", rank: 3 },
  "up-to-date": { label: "Up to date", tone: "success", rank: 4 },
};

/**
 * { status, marks: { id: mark }, issues: { missing, outOfDate, pinned, couldNotCheck } (names, required only) }.
 * report: parsed status report or undefined; catalog: [{ id, name, required? }].
 * "up-to-date": every required plugin installed and current or unknown (unknown does not downgrade);
 * "partial": at least one such and at least one missing, out of date, pinned or not reported;
 * "not-up-to-date": none; "not-installed": no report; "old-hub": a report older than REPORT_VERSION.
 */
export function personStatus(report, catalog = []) {
  const marks = Object.fromEntries(catalog.map((c) => [c.id, pluginMark(report?.plugins?.[c.id], !!report, latestVersionOf(c.id))]));
  const issues = { missing: [], outOfDate: [], pinned: [], couldNotCheck: [] };
  if (!report) return { status: "not-installed", marks, issues };
  // EL Hub's own entry, when a report does not give it, is left out rather than counted as not reported.
  const required = catalog.filter((c) => c.required !== false && !selfUnreported(c.id, report.plugins?.[c.id]));
  let good = 0;
  for (const c of required) {
    const m = marks[c.id];
    if (m === "up-to-date" || m === "unknown") good++;
    else if (m === "not-installed") issues.missing.push(c.name);
    else if (m === "update-available") issues.outOfDate.push(c.name + versionNote(report.plugins?.[c.id], latestVersionOf(c.id)));
    else if (m === "pinned") issues.pinned.push(c.name);
    else issues.couldNotCheck.push(c.name);
  }
  if (isOldHub(report)) return { status: "old-hub", marks, issues };
  return { status: good === required.length ? "up-to-date" : good ? "partial" : "not-up-to-date", marks, issues };
}

/** The status chip's tooltip: why a person is not up to date. */
export function statusTitle(status, issues = {}) {
  if (status === "not-installed") return "No report: EL Hub not installed or never opened";
  if (status === "old-hub") return OLD_HUB_HINT;
  const parts = [];
  if (issues.missing?.length) parts.push(`Missing: ${issues.missing.join(", ")}`);
  if (issues.outOfDate?.length) parts.push(`Update available: ${issues.outOfDate.join(", ")}`);
  if (issues.pinned?.length) parts.push(`Pinned to an old version: ${issues.pinned.join(", ")}`);
  if (issues.couldNotCheck?.length) parts.push(`Not reported: ${issues.couldNotCheck.join(", ")}`);
  return parts.length ? parts.join(" · ") : "Every team plugin is installed and none has an update waiting";
}

/** Status counts and the Team status header line ("2 up to date · 1 partially · 0 not up to date · 1 not installed"). */
export function statusCounts(rows = []) {
  const c = { upToDate: 0, partial: 0, notUpToDate: 0, notInstalled: 0, oldHub: 0 };
  const key = { "up-to-date": "upToDate", partial: "partial", "not-up-to-date": "notUpToDate", "not-installed": "notInstalled", "old-hub": "oldHub" };
  for (const r of rows) if (key[r.status]) c[key[r.status]]++;
  return c;
}
export function statusLine(c) {
  return `${c.upToDate} up to date · ${c.partial} partially · ${c.notUpToDate} not up to date · ${c.notInstalled} not installed${c.oldHub ? ` · ${c.oldHub} old EL Hub` : ""}`;
}

export const NO_REPORT_DETAIL = "EL Hub is not installed or has never been opened.";
export const OLD_HUB_DETAIL = "On an old EL Hub from the old repository. Delete EL Hub and add it again from buzz-plugins main.";
export const ALL_SET_DETAIL = "All plugins installed and up to date.";

/**
 * The plain-text Details lines for one person, shared by Team status, hub_get_team_status and hub/report.mjs.
 * row: buildTeamRows row (status, marks, remove); columns: [{ id, name, required }].
 * Returns [{ text, quiet? }]; every line names plugins and appears only when it has entries. Required
 * plugins are all accounted for: Out of date, Not installed, Installed (listed whenever anything else is),
 * Not checked for updates, Not reported. Then Remove (retired plugins) and a quiet Optional line.
 */
export function personDetails(row, columns = []) {
  if (!row || row.status === "not-installed" || !row.marks) return [{ text: NO_REPORT_DETAIL }];
  const names = (required, ...marks) => columns.filter((c) => c.required === required && marks.includes(row.marks[c.id])).map((c) => c.name);
  const lines = [];
  const add = (label, list, extra = {}) => { if (list.length) lines.push({ text: `${label}: ${list.join(", ")}`, ...extra }); };
  if (row.status === "old-hub") {
    lines.push({ text: OLD_HUB_DETAIL });
    add("Installed", names(true, "up-to-date", "update-available", "pinned", "unknown"));
    add("Not installed", names(true, "not-installed"));
  } else {
    const outOfDate = columns.filter((c) => c.required && (row.marks[c.id] === "update-available" || row.marks[c.id] === "pinned"))
      .map((c) => (row.marks[c.id] === "pinned" ? `${c.name} (pinned to an old version)` : c.name));
    const missing = names(true, "not-installed");
    const unknown = names(true, "unknown");
    const unreported = columns.filter((c) => c.required && c.id !== SELF_ID && row.marks[c.id] === "no-data").map((c) => c.name);
    const current = names(true, "up-to-date");
    if (!outOfDate.length && !missing.length && !unknown.length && !unreported.length) lines.push({ text: ALL_SET_DETAIL });
    else {
      add("Out of date", outOfDate);
      add("Not installed", missing);
      add("Installed", current);
      add("Not checked for updates", unknown);
      add("Not reported", unreported);
    }
  }
  add("Remove", row.remove ?? []);
  const optionalIn = names(false, "up-to-date", "update-available", "pinned", "unknown");
  const optionalOut = names(false, "not-installed");
  const optional = [optionalIn.length ? `${optionalIn.join(", ")} installed` : "", optionalOut.length ? `${optionalOut.join(", ")} not installed` : ""].filter(Boolean);
  if (optional.length) lines.push({ text: `Optional: ${optional.join(" · ")}`, quiet: true });
  return lines;
}

/**
 * Joins the member roster with the latest reports. With roster null, lists the reporters only.
 * Drops bots (any detectBots signal, or profile isAgent) and archived identities; reporters who are
 * not members are left out. Bots are in no row and no count except counts.bots. Identities an admin
 * hid as agents (hidden, from resolveNotPeople) are dropped the same way and counted in counts.hidden.
 * catalog: [{ id, name, required? }] as this Hub knows it; a report that omits an id counts that id as unclear.
 * Only required entries (required !== false) decide a row's state; optional ones fill row.optional and
 * the returned optionalPlugins names.
 * counts.missing, counts.outdated and counts.remove count people with any; one person can be in several.
 * profile(pk) -> { name?, picture?, isAgent?, nameIsFallback? } | undefined; no profile at all sets row.noProfile.
 */
export function buildTeamRows({ roster, reports, catalog, profile = () => undefined, archived = new Set(), bots = new Map(), hidden = new Set(), now }) {
  const names = new Map((catalog ?? []).map((r) => [r.id, r.name]));
  const ids = (catalog ?? []).filter((r) => r.required !== false).map((r) => r.id);
  const optionalIds = (catalog ?? []).filter((r) => r.required === false).map((r) => r.id);
  const reportsMap = reports instanceof Map ? reports : new Map();
  const members = roster ? roster : [...reportsMap.keys()].map((pubkey) => ({ pubkey, role: undefined }));
  const counts = { upToDate: 0, oldHub: 0, missing: 0, outdated: 0, remove: 0, noReport: 0, unclear: 0, unchecked: 0, bots: 0, hidden: 0, archived: 0, noProfile: 0 };
  const rows = [];
  const seen = new Set();
  for (const { pubkey, role } of members) {
    if (!isHex(pubkey) || seen.has(pubkey)) continue;
    seen.add(pubkey);
    if (archived.has(pubkey)) { counts.archived++; continue; }
    let p;
    try { p = profile(pubkey); } catch {}
    if (p?.isAgent || (typeof role === "string" && BOT_ROLES.has(role.toLowerCase())) || bots.get(pubkey)?.length) { counts.bots++; continue; }
    if (hidden.has(pubkey)) { counts.hidden++; continue; }
    const named = typeof p?.name === "string" && p.name.trim() && !p.nameIsFallback ? p.name.trim() : undefined;
    const name = named ?? `${pubkey.slice(0, 8)}…`;
    const picture = typeof p?.picture === "string" && /^https:\/\//.test(p.picture) ? p.picture : undefined;
    const report = reportsMap.get(pubkey);
    const row = { pubkey, name, picture, role, reportedAt: report ? report.createdAt : null, stale: !!report && now - report.createdAt > REPORT_STALE_MS, version: report?.version, missing: [], outdated: [], pinned: [], unclear: [], unchecked: [], remove: [] };
    if (!p) { row.noProfile = true; counts.noProfile++; }
    Object.assign(row, personStatus(report, catalog ?? []));
    if (!report) {
      row.state = "no-report";
      counts.noReport++;
    } else if (isOldHub(report)) {
      // The v1 lists still fill the row (what the old report says), but the person is not set up.
      Object.assign(row, reportRowState(report, ids, names, RETIRED_NAMES, optionalIds), { state: "old-hub" });
      counts.oldHub++;
    } else {
      Object.assign(row, reportRowState(report, ids, names, RETIRED_NAMES, optionalIds));
      if (row.missing.length) counts.missing++;
      if (row.outdated.length || row.pinned.length) counts.outdated++;
      if (row.remove.length) counts.remove++;
      if (row.state === "unclear") counts.unclear++;
      else if (row.state === "unchecked") counts.unchecked++;
      else if (row.state === "all-set") counts.upToDate++;
    }
    rows.push(row);
  }
  rows.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.name.localeCompare(b.name));
  const columns = [...(catalog ?? []).filter((r) => r.required !== false), ...(catalog ?? []).filter((r) => r.required === false)]
    .map((r) => ({ id: r.id, name: r.name, required: r.required !== false }));
  return { rows, counts, rosterAvailable: !!roster, optionalPlugins: optionalIds.map((id) => names.get(id)), columns };
}

export const NO_PROFILE_LABEL = "no profile: check this is a person";

/** True for a report from an EL Hub older than REPORT_VERSION. */
export const isOldHub = (report) => !!report && Number(report.version) < REPORT_VERSION;
export const OLD_HUB_LABEL = "Old EL Hub";
export const OLD_HUB_HINT = "Installed from the old repository. Delete EL Hub and add it again from buzz-plugins main.";

/** One line per member; missing and out of date are combined when both apply. */
export function teamStatusLine(row) {
  if (row.state === "no-report") return "No report (Hub not installed or never opened)";
  if (row.state === "old-hub") return `${OLD_HUB_LABEL}: ${OLD_HUB_HINT}`;
  if (row.state === "all-set") return "All set & up to date";
  const parts = [];
  if (row.missing?.length) parts.push(`Missing: ${row.missing.join(", ")}`);
  if (row.outdated?.length) parts.push(`Out of date: ${row.outdated.join(", ")}`);
  if (row.pinned?.length) parts.push(`Pinned to an old version (reinstall from main): ${row.pinned.join(", ")}`);
  if (row.remove?.length) parts.push(`Remove: ${row.remove.join(", ")}`);
  if (parts.length) return parts.join(" · ");
  if (row.state === "unclear") return `Could not check: ${row.unclear.join(", ")}`;
  if (row.state === "unchecked") {
    if (row.version === 1) return "All installed · Update status not reported (older EL Hub)";
    return `All installed · Update status unknown: ${row.unchecked.join(", ")}`;
  }
  return "";
}

export function teamSummary(counts) {
  const parts = [`${counts.upToDate} up to date`, ...(counts.oldHub ? [`${counts.oldHub} old EL Hub`] : []), `${counts.missing} missing`, `${counts.outdated ?? 0} out of date`, `${counts.noReport} no report`];
  if (counts.remove > 0) parts.push(`${counts.remove} to remove old plugins`);
  if (counts.unchecked > 0) parts.push(`${counts.unchecked} update status unknown`);
  if (counts.unclear > 0) parts.push(`${counts.unclear} could not check`);
  if (counts.bots > 0) parts.push(`${counts.bots} bot${counts.bots === 1 ? "" : "s"} excluded`);
  if (counts.hidden > 0) parts.push(`${counts.hidden} agent${counts.hidden === 1 ? "" : "s"} excluded`);
  return parts.join(" / ");
}

const agentsText = (n) => `${n} agent${n === 1 ? "" : "s"} hidden`;

/** Reuses the previous row object for every person whose row is unchanged, so React keeps those rows as they are. */
export function mergeTeamRows(prevRows = [], nextRows = []) {
  const prev = new Map((prevRows ?? []).map((r) => [r.pubkey, r]));
  return (nextRows ?? []).map((r) => {
    const p = prev.get(r.pubkey);
    return p && JSON.stringify(p) === JSON.stringify(r) ? p : r;
  });
}

/**
 * Applies status report events to a loaded team without reloading it: only people whose latest report
 * is newer than the one their row shows get a rebuilt row; every other row object is kept. People who
 * are not listed (bots, hidden agents, non-members, members who joined since the load) are ignored
 * until the next full load. Returns { team, changed } with the pubkeys whose rows changed.
 */
export function applyStatusEvents(team, events, catalog, now = Date.now()) {
  if (!team?.rows) return { team, changed: [] };
  let rows = team.rows;
  const changed = [];
  for (const [pubkey, report] of latestReports(events ?? [])) {
    const index = rows.findIndex((r) => r.pubkey === pubkey);
    if (index < 0) continue;
    const old = rows[index];
    if (old.reportedAt && report.createdAt <= old.reportedAt) continue;
    const profile = () => (old.noProfile ? undefined : { name: old.name, picture: old.picture });
    const row = buildTeamRows({ roster: [{ pubkey, role: old.role }], reports: new Map([[pubkey, report]]), catalog, profile, now }).rows[0];
    if (!row) continue;
    if (rows === team.rows) rows = [...rows];
    rows[index] = row;
    changed.push(pubkey);
  }
  return { team: changed.length ? { ...team, rows } : team, changed };
}

/** The newest report time held in a loaded team, in ms (0 when none). */
export const newestReportAt = (team) => Math.max(0, ...(team?.rows ?? []).map((r) => r.reportedAt ?? 0));

/** "Last update" cell: relative time, the exact time as a title, quiet when older than REPORT_STALE_MS. */
export function lastUpdateCell(row, now = Date.now()) {
  if (!row?.reportedAt) return { text: "Never", title: "This person's EL Hub has never reported", old: false };
  return { text: ageText(row.reportedAt, now), title: new Date(row.reportedAt).toLocaleString(), old: now - row.reportedAt > REPORT_STALE_MS };
}

// teamStatusModel decorates each row once, so an unchanged row keeps one object across renders.
const decoratedRows = new WeakMap();

/**
 * What the in-app Team status shows for a loadTeam result and the signed-in viewer: summary (the
 * statusLine), counts (statusCounts), rows sorted by status rank then name, each with chip
 * { label, tone, title } and details (personDetails lines), agentsHidden (automatic bots plus admin-hidden
 * agents), agentsLine, hidden (admin-hidden agents) and candidates (visible members an admin may mark
 * as agents; never the viewer). Only a roster owner/admin manages the list, and only when the lists
 * were read (otherwise a publish could drop entries).
 */
export function teamStatusModel(team, viewer) {
  const canManage = !!team?.rosterAvailable && !team?.notPeopleNote && isHex(viewer) && (team?.admins ?? []).includes(viewer);
  const rank = (r) => PERSON_STATUS[r.status]?.rank ?? 0;
  const rows = (team?.rows ?? []).map((row) => {
    let decorated = decoratedRows.get(row);
    if (!decorated) {
      const s = PERSON_STATUS[row.status] ?? PERSON_STATUS["not-installed"];
      decorated = { ...row, chip: { label: s.label, tone: s.tone, title: statusTitle(row.status, row.issues) }, details: personDetails(row, team?.columns ?? []) };
      decoratedRows.set(row, decorated);
    }
    return decorated;
  }).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const counts = statusCounts(rows);
  const agentsHidden = (team?.counts?.bots ?? 0) + (team?.counts?.hidden ?? 0);
  return {
    canManage,
    summary: statusLine(counts),
    counts,
    rows,
    agentsHidden,
    agentsLine: `Showing people only. ${agentsText(agentsHidden)}.`,
    hidden: team?.hiddenPeople ?? [],
    candidates: canManage ? rows.filter((r) => r.pubkey !== viewer).map(({ pubkey, name, picture }) => ({ pubkey, name, picture })).sort((a, b) => a.name.localeCompare(b.name)) : [],
  };
}

/** The hide/show change an admin's "Which of these are agents?" selection makes against the hidden list. */
export function hideAgentsChange(hiddenPubkeys, selected) {
  const was = new Set(hiddenPubkeys);
  const now = new Set(selected);
  return { hide: [...now].filter((pk) => !was.has(pk)), show: [...was].filter((pk) => !now.has(pk)) };
}

/** The viewer's next hidden-agents list event input after hiding `hide` / restoring `show` (team: loadTeam output). */
export function notPeopleChange(team, viewer, { hide = [], show = [] } = {}) {
  const own = team?.notPeopleLists?.[viewer];
  const hidden = new Set((team?.hiddenPeople ?? []).map((p) => p.pubkey));
  return notPeopleEventInput(nextNotPeopleList({ own, hidden, hide, show }));
}

// ---- Grouped report: the CLI (hub/report.mjs), its --json and the hub_get_team_status agent tool ----

export const REPORT_GROUPS = [
  ["noReport", "No report (EL Hub not installed or never opened)"],
  ["oldHub", "Old EL Hub (reinstall from main)"],
  ["missing", "Missing"],
  ["outOfDate", "Out of date"],
  ["remove", "No longer used: remove"],
  ["couldNotCheck", "Could not check / update unknown"],
  ["allSet", "All set"],
];

/**
 * loadTeam/buildTeamRows output as people grouped by what they need. One person can be in both
 * missing and outOfDate. filter "needs-action" leaves the allSet list empty (its count stays).
 */
export function groupTeam(team, { now = Date.now(), filter = "all" } = {}) {
  const groups = Object.fromEntries(REPORT_GROUPS.map(([k]) => [k, []]));
  // Optional plugins never put a person in a group; each entry carries its own optional states.
  const optionalOf = (row) => {
    const o = row.optional;
    if (!o) return null;
    const out = Object.fromEntries([["installed", o.installed], ["missing", o.missing], ["outOfDate", o.outdated], ["couldNotCheck", o.unclear]].filter(([, v]) => v?.length));
    return Object.keys(out).length ? out : null;
  };
  const person = (row, plugins, extra = {}) => ({
    name: row.name, pubkey: row.pubkey, shortPubkey: `${row.pubkey.slice(0, 8)}…${row.pubkey.slice(-4)}`,
    ...(row.role && row.role !== "member" ? { role: row.role } : {}),
    ...(row.noProfile ? { noProfile: true, note: NO_PROFILE_LABEL } : {}),
    plugins,
    reportedAt: row.reportedAt ? new Date(row.reportedAt).toISOString() : null,
    reportAge: row.reportedAt ? ageText(row.reportedAt, now) : null,
    ...(row.stale ? { stale: true } : {}),
    ...(optionalOf(row) ? { optional: optionalOf(row) } : {}),
    ...(row.status ? { status: row.status } : {}),
    ...(row.marks ? { pluginStatus: Object.fromEntries((team?.columns ?? []).map((c) => [c.name, row.marks[c.id]])) } : {}),
    details: personDetails(row, team?.columns ?? []).map((l) => l.text),
    ...extra,
  });
  for (const row of team?.rows ?? []) {
    if (row.state === "no-report") groups.noReport.push(person(row, []));
    if (row.state === "old-hub") { groups.oldHub.push(person(row, [], { note: OLD_HUB_HINT })); continue; }
    if (row.missing?.length) groups.missing.push(person(row, row.missing));
    if (row.outdated?.length || row.pinned?.length) groups.outOfDate.push(person(row, [...row.outdated, ...row.pinned.map((n) => `${n} (pinned: reinstall from main)`)]));
    if (row.remove?.length) groups.remove.push(person(row, row.remove));
    if (row.state === "unclear" || row.state === "unchecked") {
      groups.couldNotCheck.push(person(row, [...row.unclear, ...row.unchecked], row.version === 1 ? { note: "older EL Hub: update status not reported" } : row.unclear.length ? {} : { note: "update status unknown" }));
    }
    if (row.state === "all-set") groups.allSet.push(person(row, []));
  }
  const c = team?.counts ?? {};
  const counts = {
    people: team?.rows?.length ?? 0,
    allSet: groups.allSet.length,
    needsAction: (team?.rows ?? []).filter((r) => r.state !== "all-set").length,
    noReport: groups.noReport.length,
    oldHub: groups.oldHub.length,
    missing: groups.missing.length,
    outOfDate: groups.outOfDate.length,
    remove: groups.remove.length,
    couldNotCheck: groups.couldNotCheck.length,
    botsExcluded: c.bots ?? 0,
    agentsExcluded: c.hidden ?? 0,
    archivedExcluded: c.archived ?? 0,
    noProfile: c.noProfile ?? 0,
  };
  if (filter === "needs-action") groups.allSet = [];
  // Per optional plugin, over the people with a report: { name, installed, notInstalled, outOfDate, couldNotCheck }.
  const optional = (team?.optionalPlugins ?? []).map((name) => {
    const reported = (team?.rows ?? []).filter((r) => r.optional);
    const has = (key) => reported.filter((r) => r.optional[key]?.includes(name)).length;
    return { name, installed: has("installed"), notInstalled: has("missing"), outOfDate: has("outdated"), couldNotCheck: has("unclear") };
  });
  const notes = [];
  if (!team?.rosterAvailable) notes.push(`The member list could not be read${team?.rosterNote ? ` (${team.rosterNote})` : ""}: only people whose EL Hub has reported are listed, so "No report" is incomplete.`);
  if (team?.botNote) notes.push(team.botNote);
  if (team?.notPeopleNote) notes.push(team.notPeopleNote);
  const summary = `${counts.needsAction} of ${counts.people} people need action: ${counts.noReport} no report, ${counts.oldHub ? `${counts.oldHub} old EL Hub, ` : ""}${counts.missing} missing, ${counts.outOfDate} out of date, ${counts.remove ? `${counts.remove} remove old plugins, ` : ""}${counts.couldNotCheck} could not check; ${counts.allSet} all set. ${counts.botsExcluded} bot${counts.botsExcluded === 1 ? "" : "s"} excluded.${counts.agentsExcluded ? ` ${counts.agentsExcluded} agent${counts.agentsExcluded === 1 ? "" : "s"} excluded (hidden as agents by an admin).` : ""}`;
  return { summary, generatedAt: new Date(now).toISOString(), filter, rosterAvailable: !!team?.rosterAvailable, counts, statusCounts: statusCounts(team?.rows), groups, optional, notes };
}

/** Plain text for people: header counts, then one block per non-empty group. */
export function formatTeamReport(report) {
  const lines = ["EL Hub team status", report.summary];
  for (const note of report.notes ?? []) lines.push(`Note: ${note}`);
  const counted = { noReport: "noReport", oldHub: "oldHub", missing: "missing", outOfDate: "outOfDate", remove: "remove", couldNotCheck: "couldNotCheck", allSet: "allSet" };
  for (const [key, title] of REPORT_GROUPS) {
    const people = report.groups[key] ?? [];
    if (!people.length) continue;
    lines.push("", `${title} (${report.counts[counted[key]]})`);
    for (const p of people) {
      const bits = [`  - ${p.name} (${p.shortPubkey})`];
      if (p.role) bits.push(p.role);
      if (p.noProfile) bits.push(NO_PROFILE_LABEL);
      // The same Details lines as EL Hub's Team status (personDetails).
      for (const line of p.details ?? []) bits.push(line);
      bits.push(p.reportAge ? `reported ${p.reportAge}${p.stale ? " (old report)" : ""}` : "never reported");
      lines.push(bits.join(" · "));
    }
  }
  if (report.optional?.length) {
    lines.push("", "Optional plugins (not counted above; people with a report)");
    for (const o of report.optional) {
      lines.push(`  - ${o.name}: ${o.installed} installed, ${o.notInstalled} not installed${o.outOfDate ? `, ${o.outOfDate} out of date` : ""}${o.couldNotCheck ? `, ${o.couldNotCheck} could not check` : ""}`);
    }
  }
  return lines.join("\n");
}

/** "just now", "12 min ago", "5 h ago", "3 days ago". */
export function ageText(at, now) {
  const ms = now - at;
  if (!Number.isFinite(ms) || ms < 60000) return "just now";
  if (ms < 3600000) return `${Math.floor(ms / 60000)} min ago`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)} h ago`;
  const days = Math.floor(ms / 86400000);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** Fresh relay read, the same way coding/plugin.js does it: confirmed events only. */
async function readConfirmed(session, filters) {
  if (typeof session.readRemote === "function") return session.readRemote(filters, { fresh: true });
  const events = await session.read(filters, { fresh: true });
  return (events ?? []).filter((e) => e && (!e.delivery || e.delivery === "accepted" || e.delivery === "seen"));
}

/**
 * Sends through the outbox and resolves with the event id once the relay accepted it
 * (outbox delivery "accepted"/"seen" or a send receipt); rejects on failure or timeout.
 * Same pattern as waitForOutboxDelivery in coding/plugin.js.
 */
export function confirmSend(outbox, input, timeoutMs = REPORT_CONFIRM_MS) {
  return new Promise((resolve, reject) => {
    let done = false;
    let id;
    const receipts = new Set();
    const cleanups = [];
    const finish = (error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      for (const stop of cleanups.splice(0)) { try { stop(); } catch {} }
      if (error) reject(Object.assign(error instanceof Error ? error : new Error(String(error)), { eventId: id }));
      else resolve(id);
    };
    let pending = false;
    const check = () => {
      if (!id || done) return;
      if (receipts.has(id)) return finish();
      let item;
      try { item = outbox.snapshot?.().find((entry) => entry?.event?.id === id); } catch {}
      // The outbox lists outstanding sends only; one it held that is gone without a failure was confirmed.
      if (!item) { if (pending) finish(); return; }
      pending = true;
      if (item.delivery === "accepted" || item.delivery === "seen") finish();
      else if (item.delivery === "failed" || item.delivery === "unknown" || item.refused) finish(new Error(item.error || "The relay did not accept the status report"));
    };
    const timer = setTimeout(() => finish(new Error("Timed out waiting for the relay")), timeoutMs);
    try {
      if (typeof outbox.observeSend === "function") cleanups.push(outbox.observeSend((event) => () => { receipts.add(event.id); check(); }));
      if (typeof outbox.subscribe === "function") cleanups.push(outbox.subscribe(check));
      id = outbox.send(input);
      check();
    } catch (error) {
      finish(error);
    }
  });
}

/** Publishes a hidden-agents list through the same kind 30315 + confirmSend path as the status report. Resolves "" or an error sentence. */
export async function publishNotPeople(session, input) {
  const outbox = session?.outbox;
  const viewer = session?.viewer;
  if (typeof outbox?.send !== "function" || !isHex(viewer)) return "Not signed in to this community.";
  let supported = false;
  try { supported = outbox.supports?.(STATUS_KIND) === true; } catch {}
  if (!supported) return `This Buzz does not let plugins publish kind ${STATUS_KIND}.`;
  try {
    await confirmSend(outbox, input);
    return "";
  } catch (error) {
    if (isHex(error?.eventId)) {
      try {
        const found = await readConfirmed(session, [{ ids: [error.eventId], kinds: [STATUS_KIND], authors: [viewer], limit: 1 }]);
        if ((found ?? []).some((e) => e?.id === error.eventId && e.pubkey === viewer && e.content === input.content)) return "";
      } catch {}
    }
    return `The relay did not take the change: ${errText(error)}`;
  }
}

/** Reads reports, the member list, bot signals and profiles; returns buildTeamRows output plus notes. Rejects only on a programming error. */
export async function loadTeam(session, catalog, now = Date.now()) {
  if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) {
    return { error: "Not connected to a community yet. Open a channel, then Refresh." };
  }
  const authorities = [...new Set([session.workflowAuthority, session.relayAuthor].filter(isHex))];
  const [reportRead, rosterRead] = await Promise.allSettled([
    readConfirmed(session, [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 }]),
    authorities.length
      ? readConfirmed(session, authorities.flatMap((a) => [{ kinds: [ROSTER_KIND], authors: [a], limit: 1 }, { kinds: [ARCHIVED_KIND], authors: [a], limit: 1 }]))
      : Promise.reject(new Error("This relay does not name its signing key")),
  ]);
  if (reportRead.status === "rejected") return { error: `Could not read status reports: ${errText(reportRead.reason)}` };
  const reports = latestReports(reportRead.value);
  const roster = rosterRead.status === "fulfilled" ? parseRoster(rosterRead.value, authorities) : null;
  const archived = rosterRead.status === "fulfilled" ? parseArchived(rosterRead.value, authorities) : new Set();
  const rosterNote = roster ? "" : rosterRead.status === "rejected" ? errText(rosterRead.reason) : "The relay returned no member list";
  const pubkeys = [...new Set([...(roster ?? []).map((m) => m.pubkey), ...reports.keys()])];
  // Bot signals: profiles, agent profiles, managed-agent records and relay-signed channel member lists.
  const signalReads = [];
  for (let i = 0; i < pubkeys.length; i += 100) {
    const batch = pubkeys.slice(i, i + 100);
    signalReads.push(readConfirmed(session, [
      { kinds: [PROFILE_KIND], authors: batch, limit: batch.length * 2 },
      { kinds: [AGENT_PROFILE_KIND], authors: batch, limit: batch.length * 2 },
      { kinds: [MANAGED_AGENT_KIND], "#d": batch, limit: 500 },
    ]));
  }
  if (authorities.length) signalReads.push(readConfirmed(session, [{ kinds: [CHANNEL_MEMBERS_KIND], authors: authorities, limit: 500 }]));
  // Hidden-agent lists: only from current owners/admins and the relay key, and only with a member list.
  const listAuthors = roster ? [...new Set([...rosterAdmins(roster), ...authorities])] : [];
  const listRead = listAuthors.length
    ? readConfirmed(session, [{ kinds: [STATUS_KIND], "#d": [NOT_PEOPLE_D], authors: listAuthors, limit: listAuthors.length * 2 }]).then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }))
    : Promise.resolve({ ok: true, v: [] });
  const [signalResults, listResult] = await Promise.all([Promise.allSettled(signalReads), listRead]);
  const signalEvents = signalResults.flatMap((r) => (r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []));
  const failed = signalResults.find((r) => r.status === "rejected");
  const botNote = failed ? `Some bot checks could not be read (${errText(failed.reason)}); a bot may be listed as a person.` : "";
  const profiles = session.profiles;
  if (typeof profiles?.ensure === "function") {
    for (let i = 0; i < pubkeys.length; i += 100) {
      try { await profiles.ensure(pubkeys.slice(i, i + 100), "background"); } catch {}
    }
  }
  let snap;
  try { snap = profiles?.snapshot?.(); } catch {}
  const parsed = parseProfiles(signalEvents);
  const buzzProfile = (pk) => { try { return typeof snap?.get === "function" ? snap.get(pk) : undefined; } catch { return undefined; } };
  const profile = (pk) => {
    const own = parsed.get(pk);
    const buzz = buzzProfile(pk);
    if (!own && !buzz) return undefined;
    return { ...(own ?? {}), ...(buzz ?? {}), ...(buzz?.nameIsFallback && own?.name ? { name: own.name, nameIsFallback: undefined } : {}) };
  };
  const bots = detectBots({ pubkeys, roster, events: [...signalEvents, ...reportRead.value], authorities, profile: buzzProfile });
  const notPeople = resolveNotPeople(listResult.ok ? listResult.v : [], { roster, authorities });
  const notPeopleNote = !roster
    ? "Admins' hidden-agent lists were not applied because the member list could not be read, so everyone stays listed."
    : !listResult.ok ? `The hidden-agent lists could not be read (${errText(listResult.e)}); agents an admin hid may be listed as people.` : "";
  const team = buildTeamRows({ roster, reports, catalog, profile, archived, bots, hidden: notPeople.hidden, now });
  const hiddenPeople = [...notPeople.hidden].map((pubkey) => {
    let p;
    try { p = profile(pubkey); } catch {}
    const name = typeof p?.name === "string" && p.name.trim() && !p.nameIsFallback ? p.name.trim() : `${pubkey.slice(0, 8)}…`;
    const picture = typeof p?.picture === "string" && /^https:\/\//.test(p.picture) ? p.picture : undefined;
    return { pubkey, name, ...(picture ? { picture } : {}) };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return {
    ...team, rosterNote, ...(botNote ? { botNote } : {}), ...(notPeopleNote ? { notPeopleNote } : {}), botSignals: Object.fromEntries(bots),
    admins: rosterAdmins(roster), hiddenPeople, notPeopleLists: Object.fromEntries(notPeople.lists), loadedAt: now,
  };
}

// ---- Agent tool: hub_get_team_status ----
// Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
// tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".

export const TEAM_TOOL_NAME = "hub_get_team_status";
export const TEAM_TOOL = {
  name: TEAM_TOOL_NAME,
  description:
    "Use to answer who in this community has not installed EL Hub or the team Buzz plugins, who is missing plugins, " +
    "whose plugins are out of date or pinned to an old version, who is on an old EL Hub, who still has a plugin we no longer use " +
    "installed (Remove: X), and who is all set (for example \"who hasn't installed the EL Hub plugins?\" or \"who is out of date?\"). " +
    "Inputs: filter, \"needs-action\" (default; omits the all-set list) or \"all\". " +
    "Returns JSON: summary (one line to quote), counts, statusCounts, groups noReport, oldHub, missing, outOfDate, remove, " +
    "couldNotCheck, allSet, and optional. Each person has status (up-to-date | partial | not-up-to-date | not-installed | old-hub, " +
    "from required plugins), pluginStatus (plugin name -> up-to-date | update-available | pinned | unknown | not-installed | no-data), " +
    "details (the plain-text lines EL Hub's Team status shows, such as \"Out of date: Linear\"; quote these) and reportedAt/reportAge " +
    "(the last update). Groups cover the required team plugins (EL Hub itself included; its pluginStatus is no-data for a report from an " +
    "EL Hub that did not list itself, which never counts against anyone); all published plugins count toward team setup. " +
    "People only: bots and agents are excluded, including agents an owner/admin hid " +
    "in Team status. Read-only.",
  inputSchema: {
    type: "object", additionalProperties: false,
    properties: { filter: { type: "string", enum: ["needs-action", "all"], description: "needs-action (default) omits the all-set list; all includes it." } },
  },
};

/** "EL Hub: <sentence>." for an error from the tool; a cancellation reason passes through unchanged. */
export function hubToolError(error, client) {
  if (client?.signal?.aborted && error === client.signal.reason) return error;
  if (error?.name === "AbortError") return error;
  let message = String(error?.message ?? error).trim().replace(/^EL Hub:\s*/, "");
  if (!/[.!?]$/.test(message)) message += ".";
  return new Error(`EL Hub: ${message}`, { cause: error });
}

/** The tool body: the same grouped JSON as `node hub/report.mjs --json`, read through the agent's client. */
export async function teamStatusTool(client, args = {}, catalog = CATALOG, now = Date.now()) {
  try {
    const filter = args?.filter ?? "needs-action";
    if (filter !== "needs-action" && filter !== "all") throw new Error('filter must be "needs-action" or "all"');
    if (typeof client?.query !== "function") throw new Error("This agent cannot read the community.");
    let relayAuthor = [client.relayAuthor, client.signingAuthority].find(isHex);
    let lookupNote = "";
    if (!relayAuthor && typeof client.relayAuthorLookup === "function") {
      try { relayAuthor = await client.relayAuthorLookup(); } catch (e) { lookupNote = errText(e); }
    }
    const signal = client.signal;
    const session = { relayAuthor, readRemote: (filters) => client.query(filters, signal ? { signal } : undefined) };
    const team = await loadTeam(session, validateCatalog(catalog).filter((r) => r.ok), now);
    if (team.error) throw new Error(team.error);
    if (!team.rosterAvailable && lookupNote) team.rosterNote = `${team.rosterNote}; relay key: ${lookupNote}`;
    return JSON.stringify(groupTeam(team, { now, filter }));
  } catch (error) {
    throw hubToolError(error, client);
  }
}

/** Adds hub_get_team_status when the host offers agent tools; quiet on hosts without them. */
export function registerHubAgentTools(agents) {
  if (!agents?.addTool) return false;
  agents.addTool({ ...TEAM_TOOL, call: (client, _context, args) => teamStatusTool(client, args) });
  return true;
}

// ---- Readiness: credential and local-service checks the other plugins record (moved from Setup) ----
//
// Operator (deck) and Provision write their last check result to sessionStorage under
// `el.readiness.v1:<id>:<scope>` and fire `el-readiness-changed`; the theme sets
// data-el-buzz-theme-status on <html>. Hub only reads these, and each row opens the plugin page
// that runs the real check. No host grants: nothing here touches files, programs or the network.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const READINESS_KEY = "el.readiness.v1";
const READINESS_STATES = new Set(["ready", "attention", "unavailable"]);

/** { label, changesAt, stale }: "3 hours ago", when the label next changes, and whether a day has passed. */
export function observationAge(checkedAt, now) {
  const elapsed = Math.max(0, now - checkedAt);
  const unit = elapsed < HOUR ? MINUTE : elapsed < DAY ? HOUR : DAY;
  const count = Math.floor(elapsed / unit);
  const name = unit === MINUTE ? "minute" : unit === HOUR ? "hour" : "day";
  return {
    label: count ? `${count} ${name}${count === 1 ? "" : "s"} ago` : "just now",
    changesAt: checkedAt + (count + 1) * unit,
    stale: elapsed >= DAY,
  };
}

/** One stored check result (the raw sessionStorage string), or null when absent, malformed or from the future. */
export function parseObservation(raw, now) {
  try {
    const data = JSON.parse(raw);
    if (!READINESS_STATES.has(data?.state) || !Number.isFinite(data.checkedAt) || data.checkedAt <= 0 ||
        data.checkedAt > now || typeof data.summary !== "string") return null;
    return {
      state: data.state, summary: data.summary.slice(0, 180), checkedAt: data.checkedAt, age: observationAge(data.checkedAt, now),
      checkId: typeof data.checkId === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(data.checkId) ? data.checkId : null,
    };
  } catch {
    return null;
  }
}

/**
 * The Readiness rows. statuses: installer status per plugin id; observations: { machine, roles, linear }
 * from parseObservation; themeStatus: the theme's <html> attribute. A check is left out while its plugin
 * is not installed (installing it is the Plugins list's job). state: "ready" | "attention" |
 * "unavailable" | "stale" (ready but a day old) | "unknown" (never checked in this window).
 * target: { pluginId, pageId, params? } or { settings } for the page that runs the real check.
 */
export function readinessChecks({ statuses = {}, observations = {}, themeStatus = null } = {}) {
  const checks = [];
  const dependency = (id, title, owner, action, pageId, observation, instructions, params) => {
    if (statuses[`enrichlayer.${id}`] === "absent") return;
    const state = observation?.state ?? "unknown";
    checks.push({
      id, title, owner, action,
      state: observation?.age?.stale && state === "ready" ? "stale" : state,
      summary: observation?.summary ?? instructions,
      ...(observation ? { checkedAt: observation.checkedAt, age: observation.age } : {}),
      target: { pluginId: `enrichlayer.${id}`, pageId, ...(params ? { params } : {}) },
    });
  };
  const { machine, roles, linear } = observations;
  dependency("deck", "Machine dependencies", "Operator · Setup health", "Inspect machine checks", "operator", machine,
    "Open Setup health in Operator to read this machine's checks.", { topic: "setup-health", ...(machine?.checkId ? { finding: machine.checkId } : {}) });
  dependency("linear", "Linear connection", "Linear", "Open Linear connection", "issues", linear,
    "Open the live Linear issue list to check your connection.");
  dependency("provision", "Team agent roles", "Provision", "Inspect agent roles", "provision", roles,
    "In Provision, choose Check team agents to inspect this community's roles.", roles?.checkId ? { role: roles.checkId } : undefined);
  if (statuses["enrichlayer.el-buzz-theme"] !== "absent") {
    const theme = { id: "theme", title: "Appearance", owner: "Enrich Layer theme", action: "Open theme settings",
      target: { settings: "enrichlayer.el-buzz-theme/el-buzz-theme" }, state: "unknown", summary: "Open theme settings to inspect this window's palette." };
    if (themeStatus === "check") Object.assign(theme, { state: "attention", summary: "Some dark colors differ in this window" });
    if (themeStatus === "active") Object.assign(theme, { state: "ready", summary: "Dark palette verified in this window" });
    if (themeStatus === "inactive") Object.assign(theme, { state: "ready", summary: "Using the stock light palette in this window" });
    checks.push(theme);
  }
  return checks;
}

/** Readiness headline: "2 need attention", "3 to check" or "All checks passed". */
export function readinessSummary(checks) {
  const attention = checks.filter((c) => c.state === "attention" || c.state === "unavailable" || c.state === "stale").length;
  const unknown = checks.filter((c) => c.state === "unknown").length;
  if (attention) return `${attention} need${attention === 1 ? "s" : ""} attention`;
  if (unknown) return `${unknown} to check`;
  return checks.length ? "All checks passed" : "Nothing to check";
}

/** Community host from the relay scope (`origin:viewer`), never a guessed value. */
export function communityHost(connection) {
  const scope = typeof connection?.scope === "string" ? connection.scope : typeof connection?.session?.scope === "string" ? connection.session.scope : "";
  if (!scope) return "";
  const scoped = /^(.*):([0-9a-f]{64})$/.exec(scope);
  try {
    return new URL(scoped ? scoped[1] : scope).host;
  } catch {
    return "";
  }
}

export const SETUP_REPORT_MAX = 4000;

/**
 * Plain-text setup report to copy or send to a channel (moved from Setup). No credentials, paths or
 * account data: plugin names and ids, install and update states, short revisions, the community host
 * and the first 8 characters of the person's key.
 */
export function setupReportText({ host, viewer, rows = [], statuses = {}, details = {}, checker, generatedAt, extra = [] }) {
  const valid = rows.filter((r) => r.ok);
  const required = requiredRows(valid);
  const c = countStatuses(required, statuses, details);
  const lines = [
    "**EL Hub setup report**",
    `Team plugins: ${c.installed} of ${required.length} installed · ${c.missing} to install · ${c.outdated} to update${c.pinned ? ` · ${c.pinned} pinned` : ""}${c.unknown ? ` · ${c.unknown} unknown` : ""}`,
    ...(generatedAt ? [`Generated: ${generatedAt}`] : []),
    "",
    `Community: ${host || "unknown"}`,
    `Identity: ${isHex(viewer) ? `${viewer.slice(0, 8)}…` : "not connected"}`,
    "",
  ];
  for (const r of valid) {
    const d = details[r.id] ?? {};
    const rev = d.revision ? ` · ${String(d.revision).slice(0, REVISION_CHARS)}` : "";
    lines.push(`- ${r.name} (${r.id})${r.required === false ? " · optional" : ""}: ${statusChip(statuses[r.id], d.update)}${rev}`);
  }
  for (const line of extra) lines.push(line);
  const at = Number(checker?.checkedAt);
  lines.push("", checker ? `Update check: ${checker.status ?? "unknown"}${at > 0 ? ` · ${new Date(at).toISOString()}` : ""}` : "Update check: unavailable");
  const text = lines.join("\n");
  return text.length > SETUP_REPORT_MAX ? `${text.slice(0, SETUP_REPORT_MAX - 1)}…` : text;
}

// ---- Browse channels (moved from Setup): stock Buzz finds an unjoined channel only through Search ----
const BROWSABLE_TYPES = new Set(["stream", "forum"]);

/**
 * Rows for Browse channels: every open stream or forum channel in the relay's directory, joined state
 * from the viewer's own list, member counts when known, filtered by `query` (name or description),
 * unjoined first, then by name.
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
    rows.push({ id: channel.id, name, description, joined: joined.has(channel.id), ...(typeof members === "number" ? { members } : {}) });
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

// ---- Diagnostics (read only) ----

const yn = (v) => (v ? "yes" : "no");
const errText = (e) => String(e?.message ?? e).slice(0, 120);

/** Plain text lines describing what this Buzz and relay offer. Reads only; never throws. */
export function collectDiagnostics({ installer, relay, pageProps, owner, ids = [], report, details }) {
  const lines = [];
  const add = (label, fn) => {
    try { lines.push(`${label}: ${fn()}`); } catch (e) { lines.push(`${label}: error (${errText(e)})`); }
  };
  add("pluginInstaller available", () => yn(installer));
  add("getInstallationStatus available", () => yn(typeof installer?.getInstallationStatus === "function"));
  add("subscribeInstallationStatus available", () => yn(typeof installer?.subscribeInstallationStatus === "function"));
  add("requestInstall available", () => yn(typeof installer?.requestInstall === "function"));
  add("getInstallationSource available", () => yn(typeof installer?.getInstallationSource === "function"));
  add("getInstallationArtifactHash available", () => yn(typeof installer?.getInstallationArtifactHash === "function"));
  add("update checker (updates) available", () => yn(typeof installer?.updates?.getSnapshot === "function"));
  add("update check", () => {
    const s = readUpdateSnapshot(installer);
    if (!s) return "n/a";
    const at = Number(s.checkedAt);
    return `${s.status ?? "?"}${at > 0 ? ` at ${new Date(at).toISOString()}` : ""}, ${Array.isArray(s.candidates) ? s.candidates.length : 0} updates known`;
  });
  add("install source kinds accepted", () => (Array.isArray(installer?.sources) ? installer.sources.join(", ") : "not listed"));
  for (const id of ids) {
    add(`${id}`, () => {
      const status = typeof installer?.getInstallationStatus === "function" ? installer.getInstallationStatus(id) : "n/a";
      const source = typeof installer?.getInstallationSource === "function" ? installer.getInstallationSource(id) : "n/a";
      const d = details?.[id];
      const rev = d?.revision ? `, revision ${d.revision.slice(0, REVISION_CHARS)}` : "";
      const version = d?.latestVersion ? `, version ${d.version ?? "none announced"} (latest ${d.latestVersion})` : "";
      return `status ${status}, source ${source}${rev}, update ${d?.update ?? "n/a"}${version}`;
    });
  }

  let session;
  let how = "";
  add("page props received", () => Object.keys(pageProps ?? {}).join(", ") || "none");
  add("session from page prop", () => {
    const s = pageProps?.session;
    if (s && typeof s === "object") { session = s; how = "page prop `session`"; return "yes"; }
    return "no";
  });
  add("relay service", () => {
    if (!relay) return "not available";
    const snap = relay.snapshot();
    const viaService = snap?.session && typeof snap.session === "object";
    if (!session && viaService) { session = snap.session; how = "service `relay` (ctx.reflect.get), snapshot().session"; }
    return `status ${snap?.status ?? "?"}, generation ${snap?.generation ?? "?"}${snap?.cached ? ", cached" : ""}, session ${yn(viaService)}`;
  });
  add("relay session reachable from page", () => (session ? `yes, via ${how}` : "no"));
  add("session.outbox", () => (session ? yn(typeof session.outbox?.supports === "function") : "n/a"));
  for (const { kind, label } of DIAGNOSTIC_KINDS) {
    add(`outbox.supports(${kind}) ${label}`, () => (typeof session?.outbox?.supports === "function" ? yn(session.outbox.supports(kind)) : "n/a"));
  }
  add("channels visible", () => {
    if (typeof session?.channels?.list !== "function") return "n/a";
    const list = session.channels.list();
    const n = Array.isArray(list?.channels) ? list.channels.length : 0;
    return `${n} (list ${list?.status ?? "?"}${list?.coverage ? `, ${list.coverage}` : ""})`;
  });
  add("channel named el-hub", () => {
    if (typeof session?.channels?.list !== "function") return "n/a";
    const channels = session.channels.list()?.channels ?? [];
    return yn(channels.some((c) => typeof c?.name === "string" && c.name.trim().replace(/^#/, "").toLowerCase() === "el-hub"));
  });
  add("team status report", () => {
    if (!report) return "not started";
    const at = report.at ? ` at ${new Date(report.at).toISOString()}` : "";
    return `${report.status}${at}${report.detail ? ` (${report.detail})` : ""}`;
  });
  add("plugin apiVersion", () => `${API_VERSION} (from this plugin manifest)`);
  add("plugin revision", () => (owner ? `${owner.id} ${owner.revision ?? "?"}` : "not exposed"));
  add("Buzz app version", () => "not exposed to plugins");
  return lines;
}

// ---- Silent updates (macOS) ----
// EL Hub keeps team plugins at the versions the signed policy pins, without a review, through Buzz's own
// code: buzzodz (Buzz's plugin CLI) built with our policy signer compiled in, running
// `buzzodz plugin managed --apply`. Buzz still leaves an update that changes host access or publisher for
// review and never replaces a folder install. Everything here fails closed: anything unsigned, mismatched,
// missing or failing is logged to Diagnostics and Buzz's own update prompt (and Hub's Update) stays the path.
// Steps: read Buzz's version and the machine, fetch SHA256SUMS(.sig) for that Buzz version and the policy
// (.sig), check both signatures against SILENT_SIGNER, then start the declared "apply-updates" process
// (hub/updater.sh, verbatim in manifest.json) with the hashes. It downloads the files again, refuses any whose
// SHA-256 differs, runs buzzodz against our copy of the policy, then installs the policy in Buzz's app data
// folder unless another organization's policy is there.

export const SILENT_SIGNER = "2372a688a8aa4b246bad7df5eb91e22ebf39d18d764585cf7c72fc32b7cb2b3b";
export const SILENT_SOURCE = "Enrich Layer";
export const POLICY_MARKER = "buzz-managed-plugins-v2"; // Buzz's own domain for policy signatures
export const SUMS_MARKER = "enrichlayer-buzzodz-sha256sums-v1"; // ours, so neither signature stands in for the other
export const SIGNATURE_KIND = 1064;
export const RELEASES = "https://github.com/enrichlayer/buzz-plugins/releases/download/";
export const POLICY_TAG = "managed-policy";
export const SILENT_ORIGINS = ["https://github.com", "https://release-assets.githubusercontent.com", "https://objects.githubusercontent.com"];
export const SILENT_INTERVAL_MS = 30 * 60 * 1000;
export const SILENT_FIRST_MS = 15 * 1000;
export const SILENT_EXIT = {
  64: "the updater refused its arguments", 65: "a download did not match its signed SHA-256", 66: "another organization's plugin policy is installed; updates applied, policy left alone",
  69: "download failed", 70: "buzzodz failed", 71: "could not write the policy to Buzz's app data folder", 75: "another update run is in progress", 143: "stopped",
};

const hexBytes = (hex) => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));
const bytesHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const utf8 = (text) => new TextEncoder().encode(text);
export async function sha256(bytes) {
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", typeof bytes === "string" ? utf8(bytes) : bytes));
}

// BIP-340 Schnorr verification over secp256k1 (Nostr signatures), BigInt and Jacobian points.
const FP = 2n ** 256n - 0x1000003d1n;
const FN = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
const md = (a, m = FP) => ((a % m) + m) % m;
function mpow(b, e) { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = (r * b) % FP; b = (b * b) % FP; e >>= 1n; } return r; }
const ZERO = [0n, 1n, 0n];
function pdbl([X, Y, Z]) {
  if (Z === 0n || Y === 0n) return ZERO;
  const YY = (Y * Y) % FP, S = (4n * X * YY) % FP, M = (3n * X * X) % FP;
  const X3 = md(M * M - 2n * S);
  return [X3, md(M * (S - X3) - 8n * YY * YY), (2n * Y * Z) % FP];
}
function padd(a, b) {
  const [X1, Y1, Z1] = a, [X2, Y2, Z2] = b;
  if (Z1 === 0n) return b;
  if (Z2 === 0n) return a;
  const Z1Z1 = (Z1 * Z1) % FP, Z2Z2 = (Z2 * Z2) % FP;
  const U1 = (X1 * Z2Z2) % FP, U2 = (X2 * Z1Z1) % FP, S1 = (Y1 * Z2 * Z2Z2) % FP, S2 = (Y2 * Z1 * Z1Z1) % FP;
  if (U1 === U2) return S1 === S2 ? pdbl(a) : ZERO;
  const H = md(U2 - U1), R = md(S2 - S1), HH = (H * H) % FP, HHH = (H * HH) % FP, V = (U1 * HH) % FP;
  const X3 = md(R * R - HHH - 2n * V);
  return [X3, md(R * (V - X3) - S1 * HHH), (H * Z1 * Z2) % FP];
}
function pmul(k, p) { let r = ZERO; while (k > 0n) { if (k & 1n) r = padd(r, p); p = pdbl(p); k >>= 1n; } return r; }
const big = (bytes) => BigInt("0x" + (bytesHex(bytes) || "0"));
async function taggedHash(tag, ...parts) {
  const t = await sha256(tag);
  const all = new Uint8Array(64 + parts.reduce((n, p) => n + p.length, 0));
  all.set(t, 0); all.set(t, 32);
  let at = 64;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return sha256(all);
}
/** True when sig (128 hex) is pubkey's (64 hex, x-only) BIP-340 signature of msg (64 hex). */
export async function schnorrVerify(sigHex, msgHex, pubHex) {
  if (![sigHex, msgHex, pubHex].every((v, i) => typeof v === "string" && /^[0-9a-f]+$/.test(v) && v.length === [128, 64, 64][i])) return false;
  const x = BigInt("0x" + pubHex);
  if (x >= FP) return false;
  const c = md(x ** 3n + 7n);
  let y = mpow(c, (FP + 1n) / 4n);
  if ((y * y) % FP !== c) return false;
  if (y & 1n) y = FP - y;
  const r = BigInt("0x" + sigHex.slice(0, 64)), s = BigInt("0x" + sigHex.slice(64));
  if (r >= FP || s >= FN) return false;
  const e = big(await taggedHash("BIP0340/challenge", hexBytes(sigHex.slice(0, 64)), hexBytes(pubHex), hexBytes(msgHex))) % FN;
  const [X, Y, Z] = padd(pmul(s, G), pmul(md(FN - e, FN), [x, y, 1n]));
  if (Z === 0n) return false;
  const zi = mpow(Z, FP - 2n), z2 = (zi * zi) % FP;
  return ((Y * z2 * zi) % FP) % 2n === 0n && (X * z2) % FP === r;
}

/**
 * Checks a detached signature the way Buzz checks a policy's (crates/plugin-manager/src/lib.rs
 * policy_signer): a kind 1064 event with empty content, exactly one x tag (the file's SHA-256) and one t tag
 * (marker), signed by signer. Resolves { ok: true, sha256 } or { ok: false, reason }.
 */
export async function verifyDetached(text, sigText, marker, signer = SILENT_SIGNER) {
  const fail = (reason) => ({ ok: false, reason });
  let event;
  try { event = JSON.parse(sigText); } catch { return fail("signature is not JSON"); }
  if (!event || typeof event !== "object") return fail("signature is not an event");
  if (event.pubkey !== signer) return fail("signed by another key");
  if (event.kind !== SIGNATURE_KIND || event.content !== "" || !Array.isArray(event.tags) || !Number.isInteger(event.created_at)) return fail("not a signature event");
  const digest = bytesHex(await sha256(text));
  for (const [key, want] of [["x", digest], ["t", marker]]) {
    const values = event.tags.filter((t) => Array.isArray(t) && t[0] === key);
    if (values.length !== 1 || values[0].length !== 2 || values[0][1] !== want) return fail(key === "x" ? "signature is for other bytes" : "signature is for another purpose");
  }
  const id = bytesHex(await sha256(JSON.stringify([0, event.pubkey, event.created_at, event.kind, event.tags, event.content])));
  if (event.id !== id) return fail("signature event id mismatch");
  if (!(await schnorrVerify(event.sig, id, signer))) return fail("bad signature");
  return { ok: true, sha256: digest };
}

/** The buzzodz release asset for Buzz `version` on `machine` (uname -m), or null. */
export function buzzodzAsset(version, machine) {
  const arch = { arm64: "aarch64", aarch64: "aarch64", x86_64: "x86_64" }[String(machine ?? "").trim()];
  const v = String(version ?? "").trim();
  if (!arch || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v) || v.includes("..")) return null;
  return { tag: `buzzodz-v${v}`, name: `buzzodz-${v}-${arch}-apple-darwin` };
}

/** SHA256SUMS text to Map(name → sha256). */
export function parseSums(text) {
  const sums = new Map();
  for (const line of String(text).split("\n")) {
    const m = /^([0-9a-f]{64}) [ *]([A-Za-z0-9._-]+)$/.exec(line.trim());
    if (m) sums.set(m[2], m[1]);
  }
  return sums;
}

export const isMac = (nav = globalThis.navigator) => /Mac OS X|Macintosh/.test(String(nav?.userAgent ?? nav?.platform ?? ""));

/** GET text from a release URL with host.request, following GitHub's redirects within SILENT_ORIGINS. */
export async function fetchRelease(host, url) {
  for (let hop = 0; hop < 4; hop++) {
    if (!SILENT_ORIGINS.includes(new URL(url).origin)) throw new Error(`redirect to ${new URL(url).origin}`);
    const res = await host.request({ url, method: "GET", timeoutMs: 60000 });
    if (res.status >= 300 && res.status < 400) {
      const loc = Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === "location")?.[1];
      if (!loc) throw new Error(`HTTP ${res.status} without location`);
      url = new URL(loc, url).href;
      continue;
    }
    if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url.slice(0, 120)}`);
    return res.body;
  }
  throw new Error("too many redirects");
}

/**
 * One silent update run. host: Buzz's host service; log(line) collects Diagnostics. Resolves
 * { outcome: "applied" | "skipped" | "failed", reason?, output? } and never throws.
 */
export async function runSilentUpdate({ host, nav = globalThis.navigator, log = () => {}, signer = SILENT_SIGNER }) {
  const fail = (reason, outcome = "failed") => { log(`${outcome}: ${reason}`); return { outcome, reason }; };
  try {
    if (!isMac(nav)) return fail("not macOS", "skipped");
    if (typeof host?.spawn !== "function" || typeof host?.runCommand !== "function" || typeof host?.request !== "function") return fail("this Buzz has no process host", "skipped");
    const version = await host.runCommand("buzz-version");
    const asset = buzzodzAsset(version, await host.runCommand("machine"));
    if (!asset) return fail(`unknown Buzz version or machine (${String(version ?? "unreadable").trim().slice(0, 40)})`);
    log(`Buzz ${String(version).trim()}: ${asset.name}`);
    const sums = await fetchRelease(host, `${RELEASES}${asset.tag}/SHA256SUMS`).catch((e) => { throw new Error(`no buzzodz for Buzz ${String(version).trim()} (${errText(e)})`); });
    const sumsSig = await fetchRelease(host, `${RELEASES}${asset.tag}/SHA256SUMS.sig`);
    const sumsOk = await verifyDetached(sums, sumsSig, SUMS_MARKER, signer);
    if (!sumsOk.ok) return fail(`SHA256SUMS: ${sumsOk.reason}`);
    const binary = parseSums(sums).get(asset.name);
    if (!binary) return fail(`SHA256SUMS lists no ${asset.name}`);
    const policy = await fetchRelease(host, `${RELEASES}${POLICY_TAG}/managed-plugins.json`);
    const policySig = await fetchRelease(host, `${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`).catch((e) => { throw new Error(`policy is unsigned (${errText(e)})`); });
    const policyOk = await verifyDetached(policy, policySig, POLICY_MARKER, signer);
    if (!policyOk.ok) return fail(`policy: ${policyOk.reason}`);
    let parsed;
    try { parsed = JSON.parse(policy); } catch { return fail("policy is not JSON"); }
    if (parsed?.version !== 2 || parsed?.source !== SILENT_SOURCE) return fail("policy is not Enrich Layer's version 2 policy");
    const sigSha = bytesHex(await sha256(policySig));
    const output = [];
    const proc = await host.spawn("apply-updates", {
      args: [policyOk.sha256, sigSha, asset.name, binary, asset.tag],
      onStdout: (t) => { output.push(String(t)); },
      onStderr: (t) => { output.push(String(t)); },
    });
    try { await proc.end?.(); } catch {}
    const code = await proc.exited;
    const text = output.join("").slice(-4000);
    for (const line of text.split("\n").filter((l) => /^(Status|Ignored|Not signed|Could not|Error)/.test(l.trim())).slice(0, 12)) log(line.trim());
    if (code === 75) return fail(SILENT_EXIT[75], "skipped");
    if (code !== 0 && code !== 66) return fail(`exit ${code}: ${SILENT_EXIT[code] ?? "updater failed"}`);
    if (/Not signed by the build's policy signer/.test(text)) return fail("buzzodz did not accept the policy signature");
    if (code === 66) log(SILENT_EXIT[66]);
    log(/Ignored:/.test(text) ? "applied, with ignored entries (see above)" : "applied");
    return { outcome: "applied", output: text };
  } catch (e) {
    return fail(errText(e));
  }
}

/** Runs at most one silent update at a time; a call while one runs returns that run. */
export function silentUpdater(run) {
  let current = null;
  return () => current ?? (current = Promise.resolve().then(run).finally(() => { current = null; }));
}

/** Diagnostics lines for the last silent update run. */
export function silentUpdateLines(last) {
  if (!last) return ["silent updates: not run yet"];
  return [`silent updates: ${last.outcome}${last.reason ? ` (${last.reason})` : ""} at ${new Date(last.at).toISOString()}`, ...last.log.map((l) => `  ${l}`)];
}

// ---- Plugin ----

/** Optional or core service without listing it in inject, so a host lacking it cannot block activation. */
function service(ctx, name) {
  try {
    const s = ctx.reflect?.get?.(name);
    if (s) return s;
  } catch {}
  try { return ctx[name] ?? undefined; } catch { return undefined; }
}

export const inject = ["react", "pages", "host"];

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  const rows = validateCatalog(CATALOG);
  const validRows = rows.filter((r) => r.ok);
  const teamRows = requiredRows(rows);
  const extraRows = optionalRows(rows);
  const getInstaller = () => service(ctx, "pluginInstaller");
  const target = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };

  // Store: installation status and update verdict per catalog id; listeners notified on change.
  // verdicts keeps each plugin's last "current" verdict ({ revision, update, at }) for this run only.
  const verdicts = new Map();
  const readAll = () => {
    const installer = getInstaller();
    const snapshot = readUpdateSnapshot(installer);
    const now = Date.now();
    const statuses = {};
    const details = {};
    let sourceDetails = false;
    for (const r of validRows) {
      // EL Hub is running, so it is installed whatever the installer says; its update state is still Buzz's.
      const status = r.id === SELF_ID ? "installed" : readStatus(installer, r.id);
      statuses[r.id] = status;
      const source = readSourceInfo(installer, r.id);
      if (source.details) sourceDetails = true;
      const d = pluginUpdateState({
        id: r.id, status, source: source.kind, origin: classifyInstallSource(source.details), revision: readRevision(installer, r.id),
        snapshot, previous: verdicts.get(r.id), now,
        version: readAnnouncedVersion(r.id), latestVersion: latestVersionOf(r.id),
      });
      details[r.id] = d;
      if (d.update === "current" && d.revision) verdicts.set(r.id, { revision: d.revision, update: "current", at: d.checkedAt });
      else if (d.update === "available" || d.update === "pinned" || status !== "installed") verdicts.delete(r.id);
    }
    const retiredStatuses = {};
    for (const r of RETIRED) retiredStatuses[r.id] = readStatus(installer, r.id);
    return { statuses, details, sourceDetails, retiredStatuses, retired: installedRetired(retiredStatuses), checker: snapshot ? { status: snapshot.status, checkedAt: snapshot.checkedAt ?? null } : null };
  };
  const stateKey = (s) => JSON.stringify([validRows.map((r) => [s.statuses[r.id], s.details[r.id]]), s.retiredStatuses, s.checker]);
  let state = readAll();
  const listeners = new Set();
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const getState = () => state;
  // The installed count, header, badge and reminders cover required plugins only.
  const counts = () => countStatuses(teamRows, state.statuses, state.details, state.retired);
  let onChange = () => {};
  const refresh = () => {
    const next = readAll();
    if (stateKey(next) === stateKey(state)) return;
    state = next;
    for (const fn of [...listeners]) { try { fn(); } catch {} }
    onChange();
    onReportChange();
    onStatusesChanged();
  };
  let onReportChange = () => {};
  let onStatusesChanged = () => {};
  const useStore = () => React.useSyncExternalStore(subscribe, getState, getState);

  // Live status: subscribe first, then read (the documented order).
  ctx.effect(() => {
    const installer = getInstaller();
    const stops = [];
    if (typeof installer?.subscribeInstallationStatus === "function") {
      for (const r of [...validRows, ...RETIRED]) {
        try { stops.push(installer.subscribeInstallationStatus(r.id, () => refresh())); } catch {}
      }
    }
    if (typeof installer?.updates?.subscribe === "function") {
      try { stops.push(installer.updates.subscribe(() => refresh())); } catch {}
    }
    // Versions: a newer EL Hub seen in a report, and plugins that activate after EL Hub and announce late.
    hubVersionListeners.add(refresh);
    stops.push(() => hubVersionListeners.delete(refresh));
    for (const delay of [2000, 10000]) { const t = setTimeout(refresh, delay); stops.push(() => clearTimeout(t)); }
    refresh();
    return () => { for (const stop of stops) { try { stop(); } catch {} } listeners.clear(); };
  });

  // Silent updates (macOS, see "Silent updates" above): shortly after start, then every SILENT_INTERVAL_MS.
  // The existing chips, Update and Set me up stay as they are; an applied update shows as Up to date.
  let silentLast = null;
  const silentListeners = new Set();
  const runSilent = silentUpdater(async () => {
    const log = [];
    const result = await runSilentUpdate({ host: service(ctx, "host"), log: (l) => log.push(String(l).slice(0, 300)) });
    silentLast = { ...result, at: Date.now(), log };
    for (const fn of [...silentListeners]) { try { fn(); } catch {} }
    if (result.outcome === "applied") refresh();
  });
  ctx.effect(() => {
    const first = setTimeout(() => void runSilent(), SILENT_FIRST_MS);
    const every = setInterval(() => void runSilent(), SILENT_INTERVAL_MS);
    return () => { clearTimeout(first); clearInterval(every); };
  });

  // Reminders: one OS notification at most every 20h while something is missing.
  let submit;
  try {
    const n = service(ctx, "notifications");
    if (typeof n?.register === "function") submit = n.register({ id: "reminders", label: "Plugin reminders" })?.submit;
  } catch {}
  let sending = false;
  async function maybeRemind() {
    if (sending || typeof submit !== "function") return;
    const { missing } = counts();
    const now = Date.now();
    let last = null;
    try { last = globalThis.localStorage?.getItem(REMINDER_KEY) ?? null; } catch {}
    if (!reminderDue(missing, last, now)) return;
    sending = true;
    try {
      const accepted = await submit({ sourceKey: `missing:${now}`, target, title: "EL Hub", body: reminderText(missing) });
      if (!accepted) return;
      try { globalThis.localStorage?.setItem(REMINDER_KEY, String(now)); } catch {}
    } catch {} finally { sending = false; }
  }
  ctx.effect(() => {
    let stopped = false;
    const check = () => { if (!stopped) void maybeRemind(); };
    onChange = check; // the plugin list may not be ready at activation; re-check when a status arrives
    check();
    const t = setInterval(check, REMINDER_CHECK_MS);
    return () => { stopped = true; onChange = () => {}; clearInterval(t); };
  });

  const button = (primary = false) => ({
    type: "button", className: "buzz-button", "data-button-shape": "control",
    "data-variant": primary ? "prominent" : "outline",
    "data-el-button": primary ? "primary" : "outline",
  });

  // Team status reporter: publish this person's install states to the relay (see "Team status" above).
  const getSession = () => {
    try {
      const s = service(ctx, "relay")?.snapshot?.()?.session;
      return s && typeof s === "object" ? s : undefined;
    } catch {
      return undefined;
    }
  };
  let report = { status: "waiting" };
  const setReport = (status, at, detail) => { report = { status, ...(at ? { at } : {}), ...(detail ? { detail } : {}) }; };
  const storage = () => { try { return globalThis.localStorage ?? undefined; } catch { return undefined; } };
  // Ask Buzz's own checker to look again when its result is stale and nobody checked for 12h, so the
  // report can say "current". Buzz fetches; Hub itself makes no request. Waits at most 60s.
  let lastUpdateAttempt = 0;
  let updateCheck = null;
  // "Checking…" for the Check for updates button; same store pattern as the install states.
  let checking = false;
  const checkingListeners = new Set();
  const subscribeChecking = (fn) => { checkingListeners.add(fn); return () => checkingListeners.delete(fn); };
  const setChecking = (value) => { checking = value; for (const fn of [...checkingListeners]) { try { fn(); } catch {} } };
  /** Asks Buzz's checker to look now; re-reads the snapshot after (which re-sends the report if it changed). */
  function runUpdateCheck() {
    if (updateCheck) return updateCheck;
    const installer = getInstaller();
    if (typeof installer?.updates?.refresh !== "function") return null;
    lastUpdateAttempt = Date.now();
    setChecking(true);
    let timer;
    updateCheck = Promise.race([
      Promise.resolve().then(() => { noteRefreshCall(Date.now()); return installer.updates.refresh(); }),
      new Promise((resolve) => { timer = setTimeout(resolve, 60000); }),
    ]).catch(() => {}).finally(() => { clearTimeout(timer); updateCheck = null; setChecking(false); refresh(); });
    return updateCheck;
  }
  // Buzz runs at most one real check per 60s for plugin callers (any plugin's call starts the 60s) and
  // otherwise returns the old snapshot. refreshAnchor mirrors that for Hub's own calls only.
  let refreshAnchor = 0;
  function noteRefreshCall(now) { if (now - refreshAnchor >= UPDATE_THROTTLE_MS) refreshAnchor = now; }

  // ---- Updates: one routine behind Update, Update all ----
  // updateState: { busyIds, scope ("all" or a plugin id) while running, notes: { [scope]: text } }.
  let updateState = { busyIds: [], scope: null, notes: {} };
  let lastUpdateRequest = null; // Diagnostics: the last attempt (updateRequestLines); never holds tokens
  const updateListeners = new Set();
  const subscribeUpdates = (fn) => { updateListeners.add(fn); return () => updateListeners.delete(fn); };
  const setUpdateState = (patch) => {
    updateState = { ...updateState, ...patch };
    for (const fn of [...updateListeners]) { try { fn(); } catch {} }
  };
  const setUpdateNote = (scope, text) => setUpdateState({ notes: { ...updateState.notes, [scope]: text } });
  const useUpdates = () => React.useSyncExternalStore(subscribeUpdates, () => updateState, () => updateState);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const snapshotSummary = (s) => (s ? { status: s.status, checkedAt: s.checkedAt ?? null } : null);

  /** Waits (max UPDATE_SETTLE_MS) while the snapshot says "checking"; resolves with the ms waited. */
  function settleCheck(updates) {
    const started = Date.now();
    return new Promise((resolve) => {
      let off = () => {};
      let timer;
      let poll;
      const done = () => { try { off(); } catch {} clearTimeout(timer); clearInterval(poll); resolve(Date.now() - started); };
      const check = () => { if (readUpdateSnapshot(getInstaller())?.status !== "checking") done(); };
      try { const stop = updates?.subscribe?.(check); if (typeof stop === "function") off = stop; } catch {}
      timer = setTimeout(done, UPDATE_SETTLE_MS);
      poll = setInterval(check, 1000); // in case a subscription never fires
      check();
    });
  }

  /** Calls queueUpdates once with every token found; { queue?, text } for Diagnostics. Never throws. */
  function tryQueue(updates, found) {
    const tokens = found.filter((f) => f.token).map((f) => f.token);
    if (typeof updates?.queueUpdates !== "function") return { text: "not called (this Buzz has no queueUpdates)" };
    if (!tokens.length) return { text: "not called (no candidate tokens in the snapshot)" };
    try {
      const queue = updates.queueUpdates(tokens);
      return queue ? { queue, text: `queue opened (${tokens.length} token${tokens.length === 1 ? "" : "s"}, status ${queue.status ?? "?"})` }
        : { text: `refused (returned ${queue === null ? "null" : "undefined"} for ${tokens.length} token${tokens.length === 1 ? "" : "s"})` };
    } catch (e) {
      return { text: `error (${errText(e)})` };
    }
  }

  /** Follows Buzz's update review to its end; resolves with queueOutcome, "gone" or "not followed". */
  function waitForQueue(updates, queue) {
    if (typeof updates?.getQueue !== "function") return Promise.resolve("not followed");
    return new Promise((resolve) => {
      let stop = () => {};
      let finished = false;
      const check = () => {
        if (finished) return;
        let q;
        try { q = updates.getQueue(queue.id); } catch {}
        const outcome = q ? queueOutcome(q) : "gone";
        if (outcome) { finished = true; try { stop(); } catch {} resolve(outcome); }
      };
      try { const off = updates.subscribeQueue?.(queue.id, check); if (typeof off === "function") stop = off; } catch {}
      if (typeof updates.subscribeQueue !== "function") {
        const t = setInterval(check, 1000);
        stop = () => clearInterval(t);
      }
      check();
    });
  }

  /** Note under the row (or the toolbar) once Buzz's review is over. */
  let activeQueue = null; // { updates, id } while Buzz's review is open, so Set me up's Stop can cancel it
  async function followQueue(updates, queue, scope, attempt) {
    setUpdateNote(scope, UPDATE_OPENED);
    activeQueue = { updates, id: queue.id };
    const outcome = await waitForQueue(updates, queue).finally(() => { activeQueue = null; });
    attempt.result = `queue ${outcome}`;
    if (outcome === "completed" || outcome === "gone") return "";
    if (outcome === "not followed") return UPDATE_OPENED;
    if (outcome === "cancelled") return "Update cancelled in Buzz.";
    return `Buzz could not finish the update (${outcome}). Choose Update to try again.`;
  }

  /**
   * The one update routine behind Update and Update all. ids: catalog ids; scope: "all" or the row id.
   * 1. Fresh snapshot and tokens now; wait out a running check. 2. queueUpdates once with all tokens.
   * 3. If refused: refresh (wait out Buzz's 60s throttle if the snapshot did not advance), fresh tokens,
   * queueUpdates once more. 4. Still refused: open Buzz's own plugin page in Settings (or Manage
   * plugins for Update all), else say where to go. Records each step for Diagnostics. Never throws.
   */
  async function requestUpdates(ids, scope) {
    if (updateState.busyIds.length || !ids.length) return null;
    const attempt = { at: Date.now(), ids: [...ids] };
    lastUpdateRequest = attempt;
    setUpdateState({ busyIds: [...ids], scope, notes: { ...updateState.notes, [scope]: "" } });
    let note = "";
    try {
      note = await runUpdateRequest(ids, scope, attempt);
    } catch (e) {
      attempt.result = `error (${errText(e)})`;
      note = UPDATE_IN_SETTINGS;
    }
    setUpdateState({ busyIds: [], scope: null, notes: { ...updateState.notes, [scope]: note } });
    refresh();
    return { note, result: attempt.result ?? "" };
  }

  async function runUpdateRequest(ids, scope, attempt) {
    const installer = getInstaller();
    const updates = installer?.updates;
    let snap = readUpdateSnapshot(installer);
    attempt.before = snapshotSummary(snap);
    if (snap?.status === "checking") { attempt.waited = await settleCheck(updates); snap = readUpdateSnapshot(installer); }
    let found = candidateTokens(snap, ids);
    attempt.candidates = found.map(({ id, token }) => ({ id, token: !!token }));
    let tried = tryQueue(updates, found);
    attempt.try1 = tried.text;
    if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);

    if (typeof updates?.refresh === "function") {
      const before = Number(readUpdateSnapshot(installer)?.checkedAt) || 0;
      const calledAt = Date.now();
      await runUpdateCheck();
      if ((Number(readUpdateSnapshot(installer)?.checkedAt) || 0) > before) attempt.refresh = "ran a real check";
      else {
        // Throttled (or the check did not finish): wait until 60s after the call that started the
        // throttle. Another plugin may have started it, so at most 60s after this call.
        const anchor = refreshAnchor < calledAt ? refreshAnchor : calledAt;
        const wait = Math.max(0, anchor + UPDATE_THROTTLE_MS - Date.now()) + 500;
        await sleep(wait);
        await runUpdateCheck();
        const advanced = (Number(readUpdateSnapshot(installer)?.checkedAt) || 0) > before;
        attempt.refresh = `first refresh did not advance checkedAt; waited ${secondsText(wait)}, refreshed again: ${advanced ? "ran a real check" : "still no new check"}`;
      }
    } else {
      attempt.refresh = "not available (this Buzz has no updates.refresh)";
    }
    snap = readUpdateSnapshot(installer);
    if (snap?.status === "checking") { await settleCheck(updates); snap = readUpdateSnapshot(installer); }
    attempt.at2 = Date.now();
    attempt.before2 = snapshotSummary(snap);
    found = candidateTokens(snap, ids);
    attempt.candidates2 = found.map(({ id, token }) => ({ id, token: !!token }));
    tried = tryQueue(updates, found);
    attempt.try2 = tried.text;
    if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);

    // Still refused: Buzz's own updater, at the plugin (same target as Remove) or Manage plugins.
    const one = scope !== "all" && ids.length === 1;
    const name = validRows.find((r) => r.id === ids[0])?.name ?? ids[0];
    const destination = one ? { kind: "settings", section: "plugins", pluginId: ids[0] } : { kind: "settings", section: "plugins" };
    const failed = await openTarget(destination, one ? `${name} in Manage plugins` : "Manage plugins");
    const described = one ? `settings/plugins with pluginId ${ids[0]}` : "settings/plugins (Manage plugins)";
    attempt.fallback = failed ? `instruction text (navigation to ${described} failed: ${failed})` : `opened ${described}`;
    return failed ? UPDATE_IN_SETTINGS : UPDATE_IN_SETTINGS_OPENED;
  }

  function maybeCheckUpdates() {
    if (updateCheck) return updateCheck;
    const installer = getInstaller();
    if (typeof installer?.updates?.refresh !== "function") return null;
    if (!updateRefreshDue(readUpdateSnapshot(installer), lastUpdateAttempt, Date.now())) return null;
    return runUpdateCheck();
  }
  async function reportOnce() {
    const pendingCheck = maybeCheckUpdates();
    if (pendingCheck) await pendingCheck;
    const session = getSession();
    const outbox = session?.outbox;
    const viewer = session?.viewer;
    if (!session || typeof outbox?.send !== "function" || !isHex(viewer)) return setReport("no relay session");
    let supported = false;
    try { supported = outbox.supports?.(STATUS_KIND) === true; } catch {}
    if (!supported) return setReport("unsupported", 0, `outbox does not accept kind ${STATUS_KIND}`);
    const now = Date.now();
    refresh();
    const payload = buildStatusPayload(state.statuses, validRows.map((r) => r.id), now, state.details, state.retired);
    const key = reportKey(payload);
    const scope = `${isHex(session.relayAuthor) ? session.relayAuthor : "relay"}:${viewer}`;
    let raw = null;
    try { raw = storage()?.getItem(REPORT_KEY) ?? null; } catch {}
    const last = readLastReport(raw, scope);
    if (!publishDue(last, key, now)) return setReport("up to date", last.at);
    const input = { kind: STATUS_KIND, content: JSON.stringify(payload), tags: [["d", STATUS_D]] };
    try {
      await confirmSend(outbox, input);
    } catch (error) {
      // As coding/plugin.js does: a send whose confirmation was lost may still have landed. Look it up once.
      let landed = false;
      if (isHex(error?.eventId)) {
        try {
          const found = await readConfirmed(session, [{ ids: [error.eventId], kinds: [STATUS_KIND], authors: [viewer], limit: 1 }]);
          landed = (found ?? []).some((e) => e?.id === error.eventId && e.pubkey === viewer && e.content === input.content);
        } catch {}
      }
      if (!landed) return setReport("failed", now, errText(error));
    }
    try { storage()?.setItem(REPORT_KEY, writeLastReport(raw, scope, key, now)); } catch {}
    setReport("sent", now);
  }
  let reportTimer;
  let reporting = false;
  let reportAgain = false;
  let reportStopped = true;
  async function runReport() {
    if (reportStopped) return;
    if (reporting) { reportAgain = true; return; }
    reporting = true;
    try { await reportOnce(); } catch (e) { setReport("failed", Date.now(), errText(e)); } finally {
      reporting = false;
      if (reportAgain) { reportAgain = false; scheduleReport(); }
    }
  }
  function scheduleReport(delay = REPORT_DEBOUNCE_MS) {
    if (reportStopped) return;
    clearTimeout(reportTimer);
    reportTimer = setTimeout(() => void runReport(), delay);
  }
  ctx.effect(() => {
    reportStopped = false;
    onReportChange = () => scheduleReport();
    scheduleReport();
    // A new community or sign-in changes the session; report there too.
    let lastSession = getSession();
    let stopRelay;
    try {
      stopRelay = service(ctx, "relay")?.subscribe?.(() => {
        const s = getSession();
        if (s !== lastSession) { lastSession = s; scheduleReport(); }
      });
    } catch {}
    const t = setInterval(() => scheduleReport(0), REMINDER_CHECK_MS); // re-send once the 24h mark passes
    return () => {
      reportStopped = true;
      onReportChange = () => {};
      clearTimeout(reportTimer);
      clearInterval(t);
      try { if (typeof stopRelay === "function") stopRelay(); } catch {}
    };
  });

  const muted = { opacity: 0.65 };

  function PluginRow({ row, status, detail, first }) {
    const [busy, setBusy] = React.useState(false);
    const [hint, setHint] = React.useState("");
    const u = useUpdates();
    if (!row.ok) return h("li", null, h("p", { role: "alert" }, row.label, " · ", row.error));
    const pinned = status === "installed" && detail?.update === "pinned";
    const outdated = status === "installed" && detail?.update === "available";
    const updating = u.busyIds.includes(row.id);
    const updateNote = updating && u.scope === "all" ? "" : u.notes[row.id];
    const install = async () => {
      setBusy(true);
      setHint("");
      let outcome = "unavailable";
      try {
        const installer = getInstaller();
        if (typeof installer?.requestInstall === "function") outcome = await installer.requestInstall(row.source);
      } catch {}
      if (outcome === "unavailable") setHint(INSTALL_HINT + row.source.path + ".");
      else if (outcome === "installed" || outcome === "updated") refresh();
      setBusy(false);
    };
    const [removing, setRemoving] = React.useState(false);
    const [removeNote, setRemoveNote] = React.useState("");
    const uninstall = async () => {
      setRemoving(true);
      setRemoveNote(await openUninstall(row.id, row.name));
      setRemoving(false);
    };
    // The right-hand column has three fixed slots, so a row never reflows between states: the status
    // chip, the primary action (Install / Opening…, Update / Updating…, or reserved empty space) and,
    // for installed plugins, More (Buzz's ui.Menu with Uninstall) or a plain Uninstall button.
    const chip = rowChip(status, detail?.update);
    const primary = status === "absent" && row.source
      ? h("button", { ...button(first), onClick: install, disabled: busy, "data-el-action": "install", "aria-busy": busy || undefined,
          "aria-label": "Install " + row.name, "aria-describedby": row.id },
          busy ? "Opening…" : "Install")
      : outdated || updating
        ? h("button", { ...button(), onClick: () => { void requestUpdates([row.id], row.id); }, disabled: u.busyIds.length > 0,
            "data-el-action": "update", "aria-busy": updating || undefined, "aria-label": "Update " + row.name, "aria-describedby": row.id },
            updating ? "Updating…" : "Update")
        : null;
    const Menu = hostMenu();
    const more = status !== "installed" ? null
      : Menu
        ? h(Menu, { items: [{ label: "Uninstall", tone: "destructive", onSelect: () => { void uninstall(); }, disabled: removing || updating }],
            "aria-label": "More actions for " + row.name, align: "end" })
        : h("button", { ...button(), onClick: () => { void uninstall(); }, disabled: removing || updating, "data-el-action": "uninstall",
            "aria-busy": removing || undefined, "aria-label": "Uninstall " + row.name, "aria-describedby": row.id }, "Uninstall");
    return h("li", { "data-plugin": row.id, "data-el-plugin-row": "" },
      h("div", null,
        h("h2", null, row.name),
        h("p", { id: row.id }, row.description),
        pinned && h("p", { role: "status" }, PINNED_HINT + row.source?.path + "."),
        hint && status === "absent" && h("p", { role: "status" }, hint),
        updateNote && (outdated || updating) && h("p", { role: "status", "data-el-update-note": "" }, updateNote),
        removeNote && status === "installed" && h("p", { role: "status", "data-el-remove-note": "" }, removeNote)),
      h("div", { "data-el-row-action": "plugin", "data-el-more": Menu ? "menu" : "button" },
        h("span", { "data-el-slot": "status" }, h("span", { "data-el-badge": chip.tone, ...(chip.title ? { title: chip.title } : {}) }, chip.label)),
        h("span", { "data-el-slot": "primary" }, primary),
        h("span", { "data-el-slot": "more" }, more)));
  }

  /** Check for updates: asks Buzz's own checker now and shows when it last finished. */
  function UpdateCheck() {
    const { checker } = useStore();
    const busy = React.useSyncExternalStore(subscribeChecking, () => checking, () => checking);
    const [, tick] = React.useState(0);
    React.useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
    const available = typeof getInstaller()?.updates?.refresh === "function";
    const at = lastCheckedAt(checker, getState().details, Date.now()); // Buzz's own check times only
    const when = at ? `Checked ${ageText(at, Date.now())}` : "Not checked yet";
    // The button label never changes (only disabled/aria-busy); the reserved slot says "Checking…".
    return h(React.Fragment, null,
      h("button", { ...button(), "data-el-action": "check-updates", disabled: !available || busy, "aria-busy": busy || undefined,
        "aria-describedby": "el-hub-update-check", onClick: () => { void runUpdateCheck(); } }, "Check for updates"),
      h("small", { id: "el-hub-update-check", "data-el-last-checked": "", "aria-live": "polite", ...(available ? {} : { title: NO_UPDATES_HINT }) },
        available ? (busy || checker?.status === "checking" ? "Checking…" : when) : "Update checks unavailable"));
  }

  function Diagnostics({ pageProps }) {
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const relay = service(ctx, "relay");
      if (typeof relay?.subscribe !== "function") return undefined;
      try { return relay.subscribe(() => tick((n) => n + 1)); } catch { return undefined; }
    }, []);
    useStore();
    useUpdates();
    React.useSyncExternalStore((fn) => { silentListeners.add(fn); return () => silentListeners.delete(fn); }, () => silentLast);
    const lines = collectDiagnostics({
      installer: getInstaller(),
      relay: service(ctx, "relay"),
      pageProps,
      owner: (() => { try { return ctx.pluginOwner; } catch { return undefined; } })(),
      ids: [...validRows.map((r) => r.id), ...RETIRED.map((r) => `${r.id}`)],
      report,
      details: getState().details,
    }).concat(updateRequestLines(lastUpdateRequest), silentUpdateLines(silentLast));
    return h("details", null,
      h("summary", null, "Diagnostics"),
      h("p", null, "Technical details for troubleshooting. Review before sharing."),
      h("pre", null, lines.join("\n")),
      h("button", { ...button(), onClick: () => { refresh(); tick(n => n + 1); } }, "Refresh"));
  }

  // Bind the same standalone Buzz adapter as Readiness to Hub's own root.
  const styles = BUZZ_COMPONENT_CSS
    .replaceAll("[data-el-review]", "[data-el-hub]")
    .replaceAll(".el-review-primary", '[data-el-button="primary"]') + `
    [data-el-hub] { max-width: 56rem; margin-inline: auto; container-type: inline-size; overflow-wrap: anywhere; }
    [data-el-hub] ul { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); }
    [data-el-hub] li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; }
    [data-el-hub] li + li { border-top: 1px solid var(--border); }
    [data-el-hub] h2 { font-size: 1rem; font-weight: 600; line-height: 1.35; margin: 0; }
    [data-el-hub] :is(li,details) p { margin: .25rem 0 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    [data-el-hub] li button { flex-shrink: 0; min-width: 6rem; }
    [data-el-hub] li > div:first-child { min-width: 0; flex: 1 1 auto; }
    [data-el-hub] details > :is(ul,pre,div) { margin-top: .75rem; }
    [data-el-hub] [role=alert] { color: var(--text-danger, inherit); }
    [data-el-hub] summary { cursor: pointer; color: var(--muted-foreground); }
    [data-el-hub] pre { white-space: pre-wrap; user-select: text; font-size: .875rem; }
    :root:root:root [data-el-hub] :is([data-el-button],summary):focus-visible { outline: 2px solid var(--border-focus, var(--ring, currentColor)); outline-offset: 3px; }
    [data-el-hub] [data-el-muted] { color: var(--muted-foreground); font-size: .875rem; margin: 0; }
    :root:root:root [data-el-hub] > [data-el-page-header][data-el-hub-header] { display: block; }
    /* One control height for every chip and button in a toolbar or a row's action column. */
    [data-el-hub] :is([data-el-toolbar],[data-el-row-action]) [data-el-badge] { box-sizing: border-box; min-height: var(--el-control-min-height, 36px); padding-inline: .75rem; font-size: .8125rem; }
    [data-el-hub] [data-el-badge="unknown"] { border-style: dashed; color: var(--neutral-11); cursor: help; }
    /* Toolbar: summary left, a fixed right-aligned action group with a reserved last-checked slot. */
    [data-el-hub] [data-el-toolbar] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; min-width: 0; }
    [data-el-hub] [data-el-toolbar-summary]:not([data-el-badge]) { font-weight: 600; }
    [data-el-hub] [data-el-toolbar-actions] { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: .5rem; margin-inline-start: auto; }
    [data-el-hub] [data-el-action="update-all"] { min-width: 9.5rem; justify-content: center; }
    [data-el-hub] [data-el-last-checked] { box-sizing: border-box; display: inline-block; width: 9.5rem; text-align: end; color: var(--muted-foreground); font-size: .8125rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* Plugin rows: the right-hand column is fixed, so a state change never reflows the row. */
    [data-el-hub] [data-el-row-action] { flex: 0 0 9.5rem; width: 9.5rem; display: flex; justify-content: stretch; }
    [data-el-hub] [data-el-row-action] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    [data-el-hub] li [data-el-row-action] button { min-width: 0; }
    /* Plugin rows: three fixed slots (status chip, Install/Update or empty, More or Uninstall). */
    [data-el-hub] [data-el-row-action="plugin"] { flex: 0 0 auto; width: auto; display: grid; grid-template-columns: 8rem 6.5rem 2.25rem; gap: .5rem; align-items: center; }
    [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: 8rem 6.5rem 6.5rem; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] { display: flex; min-width: 0; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    /* Notices: one style for progress, results and hints; padding matches the plugin rows. */
    [data-el-hub] [data-el-notice] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; padding: 1rem; border: 1px solid var(--border); }
    [data-el-hub] [data-el-notice="alert"] { border-color: color-mix(in srgb, var(--text-danger, currentColor) 40%, var(--border)); }
    [data-el-hub] [data-el-notice] > p { margin: 0; flex: 1 1 20rem; min-width: 0; font-size: .875rem; line-height: 1.45; }
    [data-el-hub] details[data-el-notice] { display: block; }
    [data-el-hub] details[data-el-notice] > p { margin-top: .5rem; }
    [data-el-hub] [data-el-notice-actions] { display: flex; gap: .5rem; flex-wrap: wrap; }
    /* Plugin groups: Team plugins (required), then Optional, each a caption over its list. */
    [data-el-hub] [data-el-plugin-group] { display: grid; gap: .75rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-plugin-group] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section-note] { margin: 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    /* Team status: a section, not a dropdown. */
    [data-el-hub] [data-el-section="team-status"] { display: grid; gap: 1rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-section="team-status"] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section="team-status"] > p { margin: 0; font-size: .875rem; }
    /* Team status: Name and Status have fixed widths so nothing shifts; Details wraps. */
    [data-el-hub] [data-el-team-table] { width: 100%; table-layout: fixed; border-collapse: collapse; border: 1px solid var(--border); font-size: .875rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="name"] { width: 12rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="status"] { width: 11.5rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="updated"] { width: 7.5rem; }
    [data-el-hub] [data-el-team-table] td[data-label="Last update"] { white-space: nowrap; }
    [data-el-hub] [data-el-team-table] :is(th,td) { padding: .75rem 1rem; vertical-align: top; text-align: start; border-top: 1px solid var(--border); }
    [data-el-hub] [data-el-team-table] thead th { font-weight: 500; color: var(--muted-foreground); padding-block: .625rem; border-top: 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
    [data-el-hub] [data-el-team-table] tbody th { font-weight: 600; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p { margin: 0; line-height: 1.45; overflow-wrap: anywhere; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p + p { margin-top: .125rem; }
    [data-el-hub] [data-el-team-table] [data-el-quiet] { color: var(--muted-foreground); font-size: .8125rem; }
    [data-el-hub] [data-el-person] { display: inline-flex; align-items: center; gap: .75rem; min-width: 0; max-width: 100%; }
    [data-el-hub] [data-el-person] > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    [data-el-hub] [data-el-status] { white-space: nowrap; }
    [data-el-hub] [data-el-badge="danger"] { color: var(--text-danger, #dc2626); background: color-mix(in srgb, currentColor 10%, transparent); border-color: color-mix(in srgb, currentColor 20%, transparent); }
    [data-el-hub] [data-el-size="sm"] { --el-control-min-height: 28px; padding-inline: 8px !important; font-size: .8125rem !important; }
    [data-el-hub] [data-el-agents] { display: flex; flex-wrap: wrap; align-items: center; gap: .375rem; color: var(--muted-foreground); }
    [data-el-hub] [data-el-section="hide-agents"] { display: grid; gap: .75rem; margin: 0; padding: 1rem; border: 1px solid var(--border); min-width: 0; }
    [data-el-hub] [data-el-section="hide-agents"] legend { font-weight: 600; padding-inline: .25rem; }
    [data-el-hub] [data-el-section="hide-agents"] ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
    [data-el-hub] [data-el-section="hide-agents"] li { display: block; padding: 0; border: 0; }
    [data-el-hub] [data-el-section="hide-agents"] label { display: inline-flex; align-items: center; gap: .75rem; cursor: pointer; }
    [data-el-hub] [data-el-section="hide-agents"] li button { width: auto; }
    [data-el-hub] [data-el-hub-footer] { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    @container (max-width: 39.99rem) {
      [data-el-hub] [data-el-toolbar-actions] { flex-basis: 100%; justify-content: flex-start; margin-inline-start: 0; }
      [data-el-hub] [data-el-last-checked] { text-align: start; }
      [data-el-hub] li[data-el-plugin-row] { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action="plugin"] { width: 100%; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 2.25rem; }
      [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @container (max-width: 30rem) {
      /* The table stacks each person as a card: name, status chip, then the details. */
      [data-el-hub] [data-el-team-table] { border: 0; }
      [data-el-hub] [data-el-team-table] :is(colgroup,thead) { display: none; }
      [data-el-hub] [data-el-team-table] :is(tbody,tr,th,td) { display: block; }
      [data-el-hub] [data-el-team-table] tr { padding: .75rem 1rem; border: 1px solid var(--border); margin-bottom: .5rem; }
      [data-el-hub] [data-el-team-table] tr > * { border: 0; padding: 0; }
      [data-el-hub] [data-el-team-table] tr > * + * { margin-top: .5rem; }
    }
    @container (max-width: 29rem) {
      [data-el-hub] li { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action] { flex-basis: auto; width: 100%; }
      [data-el-hub] li button { width: 100%; }
    }
  `;

  const avatarStyle = { width: 32, height: 32, borderRadius: "50%", flex: "0 0 32px", objectFit: "cover", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "color-mix(in srgb, currentColor 12%, transparent)", fontWeight: 600 };

  function Avatar({ row, session }) {
    let src;
    if (row.picture) {
      try { const m = session?.media?.(row.picture, "small"); src = typeof m === "string" && m ? m : row.picture; } catch { src = row.picture; }
    }
    return src
      ? h("img", { src, alt: "", style: avatarStyle, referrerPolicy: "no-referrer" })
      : h("span", { "aria-hidden": "true", style: avatarStyle }, row.name.slice(0, 1).toUpperCase());
  }

  /** One Team status row. Memoized on the row object and the minute, so unchanged rows are not re-rendered. */
  const memo = typeof React.memo === "function" ? React.memo : (component) => component;
  const TeamRow = memo(function TeamRow({ row, session, minute }) {
    const updated = lastUpdateCell(row, minute * 60000);
    return h("tr", { "data-status": row.status },
      h("th", { scope: "row", "data-label": "Name" }, h("span", { "data-el-person": "" }, h(Avatar, { row, session }), h("span", { title: row.name }, row.name))),
      h("td", { "data-label": "Status" }, h("span", { "data-el-status": row.status, "data-el-badge": row.chip.tone, title: row.chip.title }, row.chip.label)),
      h("td", { "data-label": "Details" }, row.details.map((line, i) => h("p", { key: i, ...(line.quiet ? { "data-el-quiet": "" } : {}) }, line.text))),
      h("td", { "data-label": "Last update" }, h("span", { title: updated.title, ...(updated.old ? { "data-el-quiet": "" } : {}) }, updated.text)));
  }, (a, b) => a.row === b.row && a.minute === b.minute && a.session === b.session);

  /**
   * Who on the team is set up: an always-visible section with a Name / Status / Details table. Details
   * name the plugins in plain text (personDetails, the same wording as hub_get_team_status and the CLI).
   * Reads the relay and writes nothing, except an admin's own hidden-agents list when they save the
   * "Which of these are agents?" panel.
   */
  function TeamStatus({ pageProps }) {
    const [view, setView] = React.useState({ loading: true });
    const [nonce, setNonce] = React.useState(0);
    const [picking, setPicking] = React.useState(null);
    const [action, setAction] = React.useState({ busy: false, error: "" });
    const [mode, setMode] = React.useState(""); // "live" (relay subscription) | "polling" | ""
    const [now, setNow] = React.useState(() => Date.now());
    const session = (pageProps?.session && typeof pageProps.session === "object" ? pageProps.session : undefined) ?? getSession();
    const viewer = session?.viewer;
    const viewRef = React.useRef(view);
    viewRef.current = view;
    // Full loads (first load, Refresh, a changed hidden-agents list). After the first load the table stays:
    // a reload shows "Updating…" in the status slot and keeps every unchanged row object.
    React.useEffect(() => {
      let live = true;
      setView((v) => ({ ...v, loading: true, refreshError: "" }));
      loadTeam(session, validRows).then(
        (result) => { if (live) setView((v) => (result.error && v.rows ? { ...v, loading: false, refreshError: result.error }
          : { loading: false, ...result, ...(result.rows && v.rows ? { rows: mergeTeamRows(v.rows, result.rows) } : {}) })); },
        (e) => { if (live) setView((v) => (v.rows ? { ...v, loading: false, refreshError: errText(e) } : { loading: false, error: errText(e) })); });
      return () => { live = false; };
    }, [nonce, session]);
    // Relative times tick once a minute, without refetching.
    React.useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 60000);
      return () => clearInterval(t);
    }, []);
    // Live updates after the first load: a relay subscription when the session offers one, else a
    // background poll every 60 s while the page is visible (only reports newer than the newest held).
    // A new report rebuilds only that person's row; a changed hidden-agents list triggers a reload.
    const loaded = Boolean(view.rows);
    React.useEffect(() => {
      if (!loaded || !session) return undefined;
      let stopped = false;
      const applyEvents = (events) => {
        if (stopped) return;
        const lists = events.filter((e) => e?.tags?.some?.((t) => t[0] === "d" && t[1] === NOT_PEOPLE_D));
        const loadedAt = viewRef.current.loadedAt ?? 0;
        if (lists.some((e) => e.created_at * 1000 > loadedAt)) { setNonce((n) => n + 1); return; }
        setView((v) => {
          const { team, changed } = applyStatusEvents(v, events.filter((e) => !lists.includes(e)), validRows, Date.now());
          return changed.length ? { ...v, ...team } : v;
        });
      };
      const listAuthors = [...new Set([...(viewRef.current.admins ?? []), session.workflowAuthority, session.relayAuthor].filter(isHex))];
      const filters = [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 },
        ...(listAuthors.length ? [{ kinds: [STATUS_KIND], "#d": [NOT_PEOPLE_D], authors: listAuthors, limit: listAuthors.length * 2 }] : [])];
      let feed;
      try { feed = typeof session.observe === "function" ? session.observe(filters) : undefined; } catch { feed = undefined; }
      if (feed && typeof feed.subscribe === "function" && typeof feed.snapshot === "function") {
        setMode("live");
        let off;
        try { off = feed.subscribe(() => applyEvents(feed.snapshot()?.events ?? [])); } catch {}
        try { void feed.refresh?.(); } catch {}
        return () => { stopped = true; try { off?.(); } catch {} try { feed.dispose?.(); } catch {} };
      }
      setMode("polling");
      const poll = async () => {
        if (stopped || globalThis.document?.visibilityState === "hidden") return;
        const since = Math.floor(Math.max(newestReportAt(viewRef.current), viewRef.current.loadedAt ?? 0) / 1000) - 60;
        try { applyEvents(await readConfirmed(session, filters.map((f) => ({ ...f, since })))); } catch { /* the next poll or Refresh retries */ }
      };
      const t = setInterval(() => { void poll(); }, 60000);
      return () => { stopped = true; clearInterval(t); };
    }, [session, loaded]);
    const model = view.rows && !view.error ? teamStatusModel(view, viewer) : null;
    const openPanel = () => { setAction({ busy: false, error: "" }); setPicking(model.hidden.map((p) => p.pubkey)); };
    async function saveAgents() {
      const change = hideAgentsChange(model.hidden.map((p) => p.pubkey), picking);
      if (!change.hide.length && !change.show.length) { setPicking(null); return; }
      setAction({ busy: true, error: "" });
      const error = await publishNotPeople(session, notPeopleChange(view, viewer, change));
      setAction({ busy: false, error });
      if (!error) { setPicking(null); setNonce((n) => n + 1); }
    }
    const toolbar = h("div", { "data-el-toolbar": "team" },
      h("span", { role: "status", "aria-live": "polite", "data-el-toolbar-summary": "" },
        model ? model.summary : view.error ? "Could not load" : "Loading…"),
      h("div", { "data-el-toolbar-actions": "" },
        h("button", { ...button(), "data-el-action": "refresh", disabled: !!view.loading, "aria-busy": view.loading || undefined, onClick: () => setNonce((n) => n + 1) }, "Refresh"),
        h("small", { "data-el-last-checked": "", ...(view.refreshError ? { title: view.refreshError } : {}) },
          !view.rows ? "" : view.loading ? "Updating…" : view.refreshError ? "Could not refresh"
            : mode === "live" ? "Live" : view.loadedAt ? `Loaded ${ageText(view.loadedAt, now)}` : "")));
    let body = null;
    if (view.error) body = h("p", { role: "alert" }, view.error);
    else if (!model) body = h("p", { "data-el-muted": "" }, "Loading team status…");
    else {
      const small = { ...button(), "data-el-size": "sm", disabled: action.busy };
      const picked = new Set(picking ?? []);
      const toggle = (pk) => setPicking((cur) => (cur.includes(pk) ? cur.filter((x) => x !== pk) : [...cur, pk]));
      const choices = [...model.hidden, ...model.candidates];
      const panel = picking ? h("fieldset", { "data-el-section": "hide-agents" },
        h("legend", null, "Which of these are agents?"),
        h("p", { "data-el-muted": "" }, `Checked identities are hidden from Team status for everyone. Uncheck one to show it again.${view.counts?.bots ? " Agents Buzz already marks are hidden automatically and are not listed." : ""}`),
        choices.length
          ? h("ul", { "aria-label": "Team members" }, choices.map((p) => h("li", { key: p.pubkey },
              h("label", null,
                h("input", { type: "checkbox", "data-el-agent-choice": p.pubkey, checked: picked.has(p.pubkey), disabled: action.busy, onChange: () => toggle(p.pubkey) }),
                h(Avatar, { row: p, session }),
                h("span", null, p.name)))))
          : h("p", { "data-el-muted": "" }, "Nobody to choose from."),
        h("div", { "data-el-notice-actions": "" },
          h("button", { ...button(true), disabled: action.busy, "aria-busy": action.busy || undefined, "data-el-action": "save-agents", onClick: () => void saveAgents() }, "Save"),
          h("button", { ...button(), disabled: action.busy, "data-el-action": "cancel-agents", onClick: () => { setPicking(null); setAction({ busy: false, error: "" }); } }, "Cancel"))) : null;
      body = h(React.Fragment, null,
        view.rosterAvailable
          ? h("p", { "data-el-muted": "" }, "Status counts the team plugins only; optional plugins are shown for information.")
          : h("p", { role: "alert" }, `The member list could not be read (${view.rosterNote}), so this lists only people whose EL Hub has reported. Members without EL Hub are not shown.`),
        view.botNote ? h("p", { role: "status" }, view.botNote) : null,
        view.notPeopleNote ? h("p", { role: "status" }, view.notPeopleNote) : null,
        model.rows.length
          ? h("table", { "data-el-team-table": "", "aria-label": "Team status" },
              h("colgroup", null, h("col", { "data-el-col": "name" }), h("col", { "data-el-col": "status" }), h("col", { "data-el-col": "details" }), h("col", { "data-el-col": "updated" })),
              h("thead", null, h("tr", null, ["Name", "Status", "Details", "Last update"].map((c) => h("th", { key: c, scope: "col" }, c)))),
              h("tbody", null, model.rows.map((row) => h(TeamRow, { key: row.pubkey, row, session, minute: Math.floor(now / 60000) }))))
          : h("p", { "data-el-muted": "" }, "Nobody to show yet."),
        h("p", { "data-el-agents": "" },
          h("span", null, model.agentsLine),
          model.canManage && model.hidden.length && !picking ? h(React.Fragment, null, h("span", { "aria-hidden": "true" }, "·"),
            h("button", { ...small, "data-el-action": "manage-agents", onClick: openPanel }, "Manage")) : null),
        model.canManage && !picking ? h("p", { "data-el-agents": "" }, "Agents showing up here?",
          h("button", { ...small, "data-el-action": "hide-agents", onClick: openPanel }, "Hide agents")) : null,
        panel,
        action.error ? h("p", { role: "alert" }, action.error) : null);
    }
    return h("section", { "data-el-section": "team-status", "aria-labelledby": "el-hub-team-title" },
      h("h2", { id: "el-hub-team-title", "data-el-section-title": "" }, "Team status"),
      toolbar,
      body);
  }

  // ---- Navigation, Readiness, setup report (moved from Setup) ----
  const getNavigation = () => service(ctx, "navigation");
  const getRelay = () => service(ctx, "relay");
  /** Opens a Buzz destination; resolves to "" when it opened, else a sentence for the person. */
  async function openTarget(target, label) {
    const nav = getNavigation();
    if (typeof nav?.open !== "function") return `Buzz could not open ${label} from here.`;
    try {
      const result = await nav.open({ version: 1, ...target });
      return result?.status === "opened" ? "" : result?.reason ? `Buzz could not open ${label}: ${result.reason}.` : `Buzz could not open ${label}.`;
    } catch (e) {
      return `Buzz could not open ${label}: ${errText(e)}`;
    }
  }
  /** The relay scope (`origin:viewer`) when it belongs to the signed-in viewer, else null. */
  const relayScope = () => {
    try {
      const snap = getRelay()?.snapshot?.();
      const viewer = snap?.session?.viewer;
      return typeof snap?.scope === "string" && isHex(viewer) && snap.scope.endsWith(":" + viewer) ? { scope: snap.scope, viewer } : null;
    } catch {
      return null;
    }
  };
  const checkDestination = (t) => {
    if (t.settings) return { kind: "settings", section: t.settings };
    const s = relayScope();
    return t.params && s
      ? { kind: "plugin", pluginId: t.pluginId, pageId: t.pageId, params: t.params, scope: { communityOrigin: s.scope.slice(0, -(s.viewer.length + 1)), viewer: s.viewer } }
      : { kind: "page", pluginId: t.pluginId, pageId: t.pageId };
  };
  const readObservations = (scope, now) => {
    const read = (id) => {
      if (!scope) return null;
      try { return parseObservation(globalThis.sessionStorage?.getItem(`${READINESS_KEY}:${id}:${scope}`), now); } catch { return null; }
    };
    return { machine: read("machine"), roles: read("roles"), linear: read("linear") };
  };
  const CHECK_CHIP = { ready: ["success", "Ready"], attention: ["warning", "Needs attention"], unavailable: ["warning", "Unavailable"], stale: ["warning", "Check again"], unknown: ["outline", "Not checked"] };

  /** Credentials and local services, read from what Operator, Provision, Linear and the theme record. */
  function Readiness() {
    const { statuses } = useStore();
    const [, tick] = React.useState(0);
    const [notice, setNotice] = React.useState("");
    React.useEffect(() => {
      const changed = () => tick((n) => n + 1);
      const stops = [];
      try {
        globalThis.addEventListener?.("el-readiness-changed", changed);
        globalThis.document?.addEventListener?.("visibilitychange", changed);
        stops.push(() => { globalThis.removeEventListener?.("el-readiness-changed", changed); globalThis.document?.removeEventListener?.("visibilitychange", changed); });
        const Observer = globalThis.MutationObserver;
        if (Observer && globalThis.document?.documentElement) {
          const observer = new Observer(changed);
          observer.observe(globalThis.document.documentElement, { attributes: true, attributeFilter: ["data-el-buzz-theme-status"] });
          stops.push(() => observer.disconnect());
        }
        const off = getRelay()?.subscribe?.(changed);
        if (typeof off === "function") stops.push(off);
      } catch {}
      return () => { for (const stop of stops) { try { stop(); } catch {} } };
    }, []);
    const now = Date.now();
    let themeStatus = null;
    try { themeStatus = globalThis.document?.documentElement?.getAttribute?.("data-el-buzz-theme-status") ?? null; } catch {}
    const checks = readinessChecks({ statuses, observations: readObservations(relayScope()?.scope, now), themeStatus });
    const nextChange = Math.min(...checks.map((c) => c.age?.changesAt ?? Infinity));
    React.useEffect(() => {
      if (!Number.isFinite(nextChange)) return undefined;
      const t = setTimeout(() => tick((n) => n + 1), Math.max(1000, nextChange - Date.now()));
      return () => clearTimeout(t);
    }, [nextChange]);
    if (!checks.length) return null;
    const attention = checks.some((c) => c.state !== "ready" && c.state !== "unknown");
    return h("details", { "data-el-section": "readiness", open: attention || undefined },
      h("summary", null, `Readiness · ${readinessSummary(checks)}`),
      h("p", null, "Credentials and local services the plugins need. Each check runs in its own plugin."),
      h("ul", { "aria-label": "Readiness checks" }, checks.map((check) => {
        const [tone, label] = CHECK_CHIP[check.state] ?? CHECK_CHIP.unknown;
        return h("li", { key: check.id, "data-check": check.id },
          h("div", null,
            h("h2", null, check.title, " ", h("span", { "data-el-badge": tone }, label)),
            h("p", null, check.summary),
            h("p", null, check.owner, check.age ? ` · Last checked ${check.age.label}` : "")),
          h("button", { ...button(), onClick: async () => setNotice(await openTarget(checkDestination(check.target), check.action)) }, check.action));
      })),
      notice && h("p", { role: "alert" }, notice));
  }

  function SetupReport({ extraLines = () => [] }) {
    const { statuses, details, checker } = useStore();
    const [channel, setChannel] = React.useState("");
    const [notice, setNotice] = React.useState(null);
    const [busy, setBusy] = React.useState(false);
    const session = getSession();
    const list = (() => { try { return session?.channels?.list?.()?.channels ?? []; } catch { return []; } })();
    const text = setupReportText({ host: communityHost(getRelay()?.snapshot?.()), viewer: session?.viewer, rows: validRows, statuses, details, checker, generatedAt: new Date().toISOString(), extra: extraLines() });
    const copy = async () => {
      try { await globalThis.navigator.clipboard.writeText(text); setNotice({ kind: "status", text: "Setup report copied." }); } catch (e) { setNotice({ kind: "alert", text: `Could not copy: ${errText(e)}` }); }
    };
    const send = async () => {
      if (!channel) return setNotice({ kind: "alert", text: "Choose a channel first." });
      setBusy(true);
      try { await session.messages.send(channel, text); setNotice({ kind: "status", text: "Setup report sent to the channel." }); } catch (e) { setNotice({ kind: "alert", text: `Could not send: ${errText(e)}` }); } finally { setBusy(false); }
    };
    return h("details", { "data-el-section": "report" },
      h("summary", null, "Share a setup report"),
      h("p", null, "Plugin names, install and update states only. Nothing is sent until you choose Send."),
      h("pre", { "aria-label": "Setup report preview" }, text),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("button", { ...button(), onClick: copy }, "Copy report"),
        typeof session?.messages?.send === "function" && h(React.Fragment, null,
          h("select", { "aria-label": "Channel for the report", value: channel, onChange: (e) => setChannel(e.target.value) },
            h("option", { value: "" }, "Choose a channel…"),
            list.filter((c) => c?.id && c.channelType !== "dm").map((c) => h("option", { key: c.id, value: c.id }, c.name || c.id))),
          h("button", { ...button(), disabled: busy, onClick: send }, busy ? "Sending…" : "Send report"))),
      notice && h("p", { role: notice.kind }, notice.text));
  }

  /**
   * Opens Buzz's Manage plugins at one plugin so the person can delete it. Buzz gives plugins no remove
   * call (upstream PluginInstaller has none); "" when it opened, else the failure sentence.
   */
  const openRemove = (id, name) => openTarget({ kind: "settings", section: "plugins", pluginId: id }, `${name} in Manage plugins`);
  /**
   * The one uninstall path (retired Remove, a row's Uninstall, Set me up's remove step): opens the plugin
   * in Settings → Plugins and returns the line to show. The row flips to Not installed by itself through
   * subscribeInstallationStatus once the person deletes it there.
   */
  async function openUninstall(id, name) {
    const failed = await openRemove(id, name);
    return failed ? `${failed} ${removeSteps(name)}` : `Opened ${name} in Settings. Choose ⋯ → Delete, then Delete plugin.`;
  }
  /** Buzz's own action menu (ui.Menu, newer hosts), or null. */
  const hostMenu = () => { try { const m = service(ctx, "ui")?.Menu; return typeof m === "function" ? m : null; } catch { return null; } };

  /** "No longer used: remove it" for every retired plugin still installed here. */
  function RetiredRows() {
    const { retired } = useStore();
    const [opened, setOpened] = React.useState({});
    if (!retired.length) return null;
    return h("ul", { "aria-label": "Plugins no longer used", "data-el-section": "retired" }, retired.map((id) => {
      const r = RETIRED.find((x) => x.id === id);
      const note = opened[id];
      return h("li", { key: id, "data-plugin": id },
        h("div", null,
          h("h2", null, r.name, " ", h("span", { "data-el-badge": "warning" }, "No longer used: remove it")),
          h("p", { id: `retired-${id}` }, r.reason),
          h("p", { role: "status" }, note === undefined ? removeSteps(r.name) : note)),
        h("div", { "data-el-row-action": "" },
          h("button", { ...button(), "data-el-action": "remove", "aria-label": `Remove ${r.name}`, "aria-describedby": `retired-${id}`,
            onClick: async () => { const line = await openUninstall(id, r.name); setOpened((o) => ({ ...o, [id]: line })); } }, "Remove")));
    }));
  }

  // ---- Set me up runner: one step at a time, each through Buzz's own review; stops on cancel ----
  // run: { status: "idle" | "running" | "remove" | "done" | "stopped" | "failed", steps, index, message }
  let run = { status: "idle", steps: [], index: 0, message: "" };
  const runListeners = new Set();
  const subscribeRun = (fn) => { runListeners.add(fn); return () => runListeners.delete(fn); };
  const setRun = (patch) => { run = { ...run, ...patch }; for (const fn of [...runListeners]) { try { fn(); } catch {} } };
  let stopRequested = false;
  let removeChoice = null; // resolves the wait on a remove step: "next" | "stop"
  const currentSteps = () => setupQueue({ rows, statuses: state.statuses, details: state.details, retired: state.retired });

  /** Waits until a retired plugin is gone, or the person chooses Continue or Stop. */
  function waitForRemoval(id) {
    return new Promise((resolve) => {
      const stops = [];
      const done = (value) => { for (const s of stops.splice(0)) { try { s(); } catch {} } removeChoice = null; resolve(value); };
      removeChoice = done;
      const check = () => { if (readStatus(getInstaller(), id) === "absent") done("removed"); };
      try { const off = getInstaller()?.subscribeInstallationStatus?.(id, check); if (typeof off === "function") stops.push(off); } catch {}
      check();
    });
  }

  async function runStep(step) {
    const installer = getInstaller();
    if (step.kind === "install") {
      if (readStatus(installer, step.id) === "installed") return "done";
      let outcome = "unavailable";
      try { if (typeof installer?.requestInstall === "function") outcome = await installer.requestInstall(step.source); } catch {}
      if (outcome === "installed" || outcome === "updated") return "done";
      if (outcome === "cancelled") return "cancelled";
      return { failed: INSTALL_HINT + step.source.path + "." };
    }
    if (step.kind === "update") {
      if (state.details[step.id]?.update !== "available") return "done";
      const r = await requestUpdates([step.id], step.id);
      if (!r) return { stopped: "Another update is running. Choose Set me up again when it has finished." };
      if (r.result === "queue completed" || r.result === "queue gone") return "done";
      if (r.result === "queue cancelled") return "cancelled";
      return { stopped: r.note || UPDATE_IN_SETTINGS };
    }
    if (readStatus(installer, step.id) !== "installed") return "done";
    const line = await openUninstall(step.id, step.name);
    setRun({ status: "remove", message: `${line} EL Hub continues when it is gone.` });
    const choice = await waitForRemoval(step.id);
    setRun({ status: "running", message: "" });
    return choice === "stop" ? "cancelled" : "done";
  }

  async function setMeUp() {
    if (run.status === "running" || run.status === "remove") return;
    refresh();
    const steps = currentSteps();
    stopRequested = false;
    if (!steps.length) return setRun({ status: "done", steps, index: 0, message: "Nothing to do: every team plugin is installed and up to date." });
    setRun({ status: "running", steps, index: 0, message: "" });
    for (let i = 0; i < steps.length; i++) {
      if (stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped before step ${progressText(i, steps.length)}.` });
      setRun({ status: "running", index: i, message: "" });
      let result;
      try { result = await runStep(steps[i]); } catch (e) { result = { failed: errText(e) }; }
      refresh();
      if (result === "cancelled" || stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped at ${progressText(i, steps.length)}: ${stepLabel(steps[i])} was not finished. Choose Set me up to continue.` });
      if (result?.stopped) return setRun({ status: "stopped", index: i, message: `${stepLabel(steps[i])}: ${result.stopped} Then choose Set me up to continue.` });
      if (result?.failed) return setRun({ status: "failed", index: i, message: `${stepLabel(steps[i])}: ${result.failed}` });
    }
    setRun({ status: "done", index: steps.length, message: `Done: ${steps.length} step${steps.length === 1 ? "" : "s"} finished.` });
  }

  function stopSetup() {
    stopRequested = true;
    if (activeQueue) { try { activeQueue.updates.cancelQueue?.(activeQueue.id); } catch {} }
    if (removeChoice) removeChoice("stop");
  }

  // A result (stopped, failed, done) describes the statuses it saw; any later change makes it stale.
  onStatusesChanged = () => {
    if (run.status !== "idle" && run.status !== "running" && run.status !== "remove") setRun({ status: "idle", steps: [], index: 0, message: "" });
  };
  const useRun = () => React.useSyncExternalStore(subscribeRun, () => run, () => run);

  /** The one primary action, in the toolbar's action group. Same place and size while it runs. */
  function SetMeUpButton() {
    useStore();
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    if (!busy && !pending.length) return null;
    const count = busy ? r.steps.length : pending.length;
    return h("button", { ...button(true), "data-el-action": "set-me-up", disabled: busy, "aria-busy": busy || undefined,
      title: `Installs, updates and removals one at a time. Each opens Buzz's review${pending.length ? `: ${pending.map(stepLabel).join(", ")}` : ""}.`,
      onClick: () => { void setMeUp(); } }, `Set me up (${count} step${count === 1 ? "" : "s"})`);
  }

  /** Set me up progress or its result, as a page notice. A stale result clears itself; Dismiss hides it. */
  function SetMeUpNotice() {
    useStore();
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    const step = r.steps[r.index];
    if (!busy && (r.status === "idle" || !r.message || (!pending.length && r.status !== "done"))) return null;
    const text = busy
      ? `Step ${progressText(r.index, r.steps.length)}: ${step ? stepLabel(step) : ""}. ${r.status === "remove" ? r.message : "Review it in Buzz."}`.trim()
      : r.message;
    return h("div", { "data-el-notice": r.status === "failed" ? "alert" : "", "data-el-section": "set-me-up", role: "group", "aria-label": "Set me up" },
      h("p", { role: r.status === "failed" ? "alert" : "status", "aria-live": "polite" }, text),
      h("div", { "data-el-notice-actions": "" },
        r.status === "remove" && h("button", { ...button(), "data-el-action": "removed-continue", onClick: () => removeChoice?.("next") }, "Continue"),
        busy
          ? h("button", { ...button(), "data-el-action": "stop-setup", onClick: stopSetup }, "Stop")
          : h("button", { ...button(), "data-el-action": "dismiss-setup", "aria-label": "Dismiss the Set me up result", onClick: () => setRun({ status: "idle", steps: [], index: 0, message: "" }) }, "Dismiss")));
  }

  /** Settings → Plugins → Manage plugins (where "Recommended by" sources show), and Browse channels. */
  function MoreLinks() {
    const [notice, setNotice] = React.useState("");
    if (typeof getNavigation()?.open !== "function") return h("p", { style: muted }, "Manage plugins: Settings → Plugins → Manage plugins.");
    return h("footer", { "data-el-hub-footer": "" },
      h("button", { ...button(), "data-el-action": "manage-plugins", onClick: async () => setNotice(await openTarget({ kind: "settings", section: "plugins" }, "Manage plugins")) }, "Manage plugins"),
      h("button", { ...button(), "data-el-action": "browse-channels", onClick: async () => setNotice(await openTarget({ kind: "page", pluginId: PLUGIN_ID, pageId: CHANNELS_PAGE_ID }, "Browse channels")) }, "Browse channels"),
      notice && h("p", { role: "alert" }, notice));
  }

  /** Catalog ids (team and optional) that Buzz lists with an update. */
  const outdatedIds = (statuses, details) =>
    validRows.filter((r) => statuses[r.id] === "installed" && details[r.id]?.update === "available").map((r) => r.id);

  /** Update all (N): one requestUpdates for every out-of-date plugin. Hidden below two. */
  function UpdateAll() {
    const { statuses, details } = useStore();
    const u = useUpdates();
    const ids = outdatedIds(statuses, details);
    const running = u.scope === "all";
    if (!running && ids.length < 2) return null;
    // Secondary: Set me up is the one primary action. Same place and size while it runs.
    return h("button", { ...button(), "data-el-action": "update-all", disabled: u.busyIds.length > 0, "aria-busy": running || undefined,
      onClick: () => { void requestUpdates(ids, "all"); } }, running ? "Updating…" : `Update all (${ids.length})`);
  }

  /** Update all's status line, below the toolbar. Dismiss hides it. */
  function UpdateAllNotice() {
    const { statuses, details } = useStore();
    const u = useUpdates();
    const note = u.notes.all;
    if (!note || (u.scope !== "all" && !outdatedIds(statuses, details).length)) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "updates", role: "group", "aria-label": "Update all" },
      h("p", { role: "status", "aria-live": "polite" }, note),
      u.scope !== "all" && h("div", { "data-el-notice-actions": "" },
        h("button", { ...button(), "data-el-action": "dismiss-updates", onClick: () => setUpdateNote("all", "") }, "Dismiss")));
  }

  function HubPage(props) {
    const { statuses, details } = useStore();
    const { installed, missing, unknown, outdated, pinned, remove } = counts();
    // Set me up is the prominent action; a row's own button is prominent only when Set me up has no step for it.
    const first = currentSteps().length ? undefined : teamRows.find(row => row.source && statuses[row.id] === "absent");
    const required = teamRows.filter((r) => r.ok).length;
    const pluginList = (list, label) => h("ul", { "aria-label": label },
      list.map((row, i) => h(PluginRow, { key: row.id ?? i, row, status: statuses[row.id], detail: details[row.id], first: row === first })));
    const anyOutdated = outdatedIds(statuses, details).length > 0;
    // Title and description on top; below, one toolbar: the summary on the left and a right-aligned
    // action group with a reserved last-checked slot. Same placement in every state and width.
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, styles),
      h("header", { "data-el-page-header": "", "data-el-hub-header": "" },
        h("div", null,
          h("h1", { "data-el-page-title": "" }, "EL Hub"),
          h("p", { "data-el-page-description": "" },
            missing > 0 && "Choose Install, review access in Buzz, then return here for the next plugin. ",
            anyOutdated && "Choose Update to review the newer version in Buzz. ",
            pinned > 0 && "Reinstall old versions from main to get updates. ",
            remove > 0 && "Remove the plugins we no longer use. ",
            unknown > 0 && "Check unknown entries in Settings → Plugins → Manage plugins.",
            installed === required && outdated === 0 && pinned === 0 && remove === 0 && "All team plugins are installed. Readiness below checks credentials and local services."))),
      h("div", { "data-el-toolbar": "plugins" },
        h("span", { role: "status", "data-el-toolbar-summary": "", "data-el-badge": installed === required && !outdated && !pinned && !remove ? "success" : "outline" },
          installed + " of " + required + " installed" + (outdated > 0 ? " · " + outdated + " to update" : "") + (pinned > 0 ? " · " + pinned + (pinned === 1 ? " old version" : " old versions") : "")),
        h("div", { "data-el-toolbar-actions": "" },
          h(SetMeUpButton, null),
          h(UpdateAll, null),
          unknown > 0 && h("button", { ...button(), "data-el-action": "check-again", onClick: refresh }, "Check again"),
          h(UpdateCheck, null))),
      h(SetMeUpNotice, null),
      h(UpdateAllNotice, null),
      h("section", { "data-el-plugin-group": "team", "aria-labelledby": "el-hub-team-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-team-plugins" }, "Team plugins"),
        pluginList(teamRows, "Team plugins")),
      extraRows.length > 0 && h("section", { "data-el-plugin-group": "optional", "aria-labelledby": "el-hub-optional-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-optional-plugins" }, "Optional"),
        h("p", { "data-el-section-note": "" }, "Not everyone needs these. Not counted above and not part of Set me up."),
        pluginList(extraRows, "Optional plugins")),
      h(RetiredRows, null),
      // Team status right after the plugin list; every collapsible/secondary section below it.
      h(TeamStatus, { pageProps: props }),
      h(Readiness, null),
      h(SetupReport, { extraLines: () => state.retired.map((id) => `Remove: ${RETIRED.find((r) => r.id === id)?.name ?? id} (${id}), no longer used`) }),
      h(Diagnostics, { pageProps: props }),
      h(MoreLinks, null));
  }

  function Badge() {
    useStore();
    const c = counts();
    const n = c.missing + c.outdated + c.pinned + c.remove;
    return n > 0 ? h("span", { "aria-label": summary(c) }, String(n)) : null;
  }

  // Browse channels (moved from Setup): reads the relay's open-channel directory, the same read Search
  // uses, so a new member can see and join channels without guessing names.
  const noSubscribe = () => () => {};
  const EMPTY_CONNECTION = Object.freeze({ status: "unavailable" });
  const EMPTY_CHANNELS = Object.freeze({ channels: Object.freeze([]) });
  const EMPTY_DIRECTORY = Object.freeze([]);
  const emptyConnection = () => EMPTY_CONNECTION;
  const emptyChannels = () => EMPTY_CHANNELS;
  const emptyDirectory = () => EMPTY_DIRECTORY;
  function ChannelsPage() {
    const relay = getRelay();
    const connection = React.useSyncExternalStore(relay?.subscribe ?? noSubscribe, relay?.snapshot ?? emptyConnection, relay?.snapshot ?? emptyConnection);
    const session = connection?.status === "ready" ? connection.session : null;
    const queries = session?.channels ?? null;
    const list = React.useSyncExternalStore(queries?.subscribeList ?? noSubscribe, queries?.list ?? emptyChannels, queries?.list ?? emptyChannels);
    const browse = queries?.browseDirectory ?? queries?.openDirectory ?? emptyDirectory;
    const subscribeDirectory = React.useMemo(() => {
      if (!queries) return noSubscribe;
      return (listener) => {
        const offList = queries.subscribeList?.(listener);
        const offDirectory = queries.subscribeDirectory?.(listener);
        return () => { offList?.(); offDirectory?.(); };
      };
    }, [queries]);
    const directory = React.useSyncExternalStore(subscribeDirectory, browse, browse);
    const [read, setRead] = React.useState({ loading: false, done: false, partial: false, error: "" });
    const [attempt, setAttempt] = React.useState(0);
    const [counts, setCounts] = React.useState(null);
    const [query, setQuery] = React.useState("");
    const [busy, setBusy] = React.useState("");
    const [notice, setNotice] = React.useState(null);
    const listReady = !list?.status || list.status === "ready";
    const supported = Boolean(queries?.readDirectory);
    React.useEffect(() => { queries?.ensureList?.(); }, [queries]);
    React.useEffect(() => {
      if (!queries?.readDirectory || !listReady) return undefined;
      const controller = new AbortController();
      setRead({ loading: true, done: false, partial: false, error: "" });
      queries.readDirectory({ signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted) setRead({ loading: false, done: true, partial: Boolean(result?.partial), error: "" }); },
        (error) => { if (!controller.signal.aborted) setRead({ loading: false, done: false, partial: false, error: errText(error) }); });
      return () => controller.abort();
    }, [queries, listReady, attempt]);
    // An access change empties a finished read's directory without ending the session: read it again.
    const stale = read.done && !read.loading && queries?.directoryComplete?.() === false;
    React.useEffect(() => { if (stale) setAttempt((v) => v + 1); }, [stale]);
    const directoryIds = React.useMemo(() => (directory ?? []).filter((c) => c?.id && !c.archived).map((c) => c.id), [directory]);
    const directoryKey = directoryIds.join(",");
    React.useEffect(() => {
      if (!queries?.readMemberCounts || read.loading || directoryIds.length === 0) return undefined;
      const controller = new AbortController();
      queries.readMemberCounts(directoryIds, { signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted && result?.counts) setCounts(new Map(result.counts)); }, () => {});
      return () => controller.abort();
    }, [queries, directoryKey, read.loading]);
    const joined = React.useMemo(() => joinedChannelIds(list), [list]);
    const rowsShown = React.useMemo(() => directoryRows(directory, joined, counts, query), [directory, joined, counts, query]);
    const allRows = React.useMemo(() => directoryRows(directory, joined, null), [directory, joined]);
    const unjoined = allRows.filter((r) => !r.joined).length;
    const scope = () => {
      const s = connection?.scope ?? "";
      const at = s.lastIndexOf(":");
      return at > 0 ? { communityOrigin: s.slice(0, at), viewer: s.slice(at + 1) } : null;
    };
    async function open(row) {
      setNotice(null);
      const sc = scope();
      if (!sc) return setNotice({ kind: "alert", text: `Buzz could not open ${row.name} from here. Search for it by name instead.` });
      const failed = await openTarget({ kind: "conversation", scope: sc, channelId: row.id }, row.name);
      if (failed) setNotice({ kind: "alert", text: failed });
    }
    async function join(row) {
      setNotice(null);
      const lifecycle = session?.channelLifecycle;
      if (!lifecycle?.available || typeof lifecycle.run !== "function") return setNotice({ kind: "alert", text: `This Buzz can't join from here. Open ${row.name} and use its Join button.` });
      setBusy(row.id);
      try {
        await lifecycle.run("join", row.id);
        queries?.refreshList?.();
        queries?.ensureList?.();
        setNotice({ kind: "status", text: `Joined ${row.name}.` });
      } catch (error) {
        setNotice(error?.name === "ChannelLifecycleUnconfirmed"
          ? { kind: "status", text: `Buzz sent the request to join ${row.name} but has not confirmed it yet. Check the sidebar in a moment before trying again.` }
          : { kind: "alert", text: `Could not join ${row.name}: ${errText(error)}` });
      } finally {
        setBusy("");
      }
    }
    let body;
    if (!session) body = h("p", { role: "status" }, "Connecting to the community…");
    else if (!supported) body = h("p", { role: "status" }, "This version of Buzz does not let plugins list channels. Use Search and type part of a channel's name.");
    else if (!listReady && (list.status === "error" || list.status === "unavailable")) {
      body = h("div", { role: "alert" }, "Buzz could not load your channels yet. ",
        h("button", { ...button(), onClick: () => { queries?.refreshList?.(); queries?.ensureList?.(); } }, "Try again"));
    } else if (read.error && rowsShown.length === 0) {
      body = h("div", { role: "alert" }, `Could not read the channel list: ${read.error} `, h("button", { ...button(), onClick: () => setAttempt((v) => v + 1) }, "Try again"));
    } else if (rowsShown.length === 0) {
      body = h("p", { role: "status" }, !read.done || stale || !listReady ? "Reading the channel list…" : query.trim() ? `No channel matches “${query.trim()}”.` : "This community has no open channels.");
    } else {
      body = h("ul", { "aria-label": "Channels" }, rowsShown.map((row) => h("li", { key: row.id, "data-joined": String(row.joined), "data-channel": row.id },
        h("div", null,
          h("h2", null, "#", row.name, " ", row.joined ? h("span", { "data-el-badge": "success" }, "Joined") : null),
          h("p", null, row.description || "No description."),
          typeof row.members === "number" ? h("p", null, row.members === 1 ? "1 member" : `${row.members} members`) : null),
        row.joined
          ? h("button", { ...button(), onClick: () => open(row) }, "Open")
          : h("div", { style: { display: "flex", gap: ".5rem", flexWrap: "wrap" } },
              h("button", { ...button(), disabled: Boolean(busy), onClick: () => open(row) }, "Preview"),
              h("button", { ...button(true), disabled: Boolean(busy), onClick: () => join(row) }, busy === row.id ? "Joining…" : "Join")))));
    }
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, styles),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, "Browse channels"),
        h("p", { "data-el-page-description": "" }, "Preview an open channel or join it to add it to your sidebar."))),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("input", { type: "search", placeholder: "Filter by name or description", "aria-label": "Filter channels", value: query, style: { flex: "1 1 16rem", minWidth: 0 }, onChange: (e) => setQuery(e.target.value) }),
        h("small", { style: muted, "aria-live": "polite" }, supported && session && read.done && listReady && !stale ? `${allRows.length} channels · ${unjoined} not joined${read.partial ? " · list may be incomplete" : ""}` : ""),
        supported && session ? h("button", { ...button(), disabled: read.loading, onClick: () => setAttempt((v) => v + 1) }, read.loading ? "Reading…" : "Refresh") : null),
      body,
      notice ? h("p", { role: notice.kind === "alert" ? "alert" : "status" }, notice.text) : null);
  }

  // hub_get_team_status: lets any Buzz agent answer "who hasn't installed the EL Hub plugins?" from chat.
  try { registerHubAgentTools(service(ctx, "agents")); } catch {}

  const page = { id: PAGE_ID, title: "EL Hub", component: HubPage, primary: true };
  // Preferred: an icon in the dock (the icon rail). Fall back for hosts that reject a field.
  const attempts = [
    { ...page, placement: "dock", icon: DOCK_ICON, badge: Badge },
    { ...page, badge: Badge },
    page,
  ];
  for (let i = 0; i < attempts.length; i++) {
    try { ctx.pages.register(attempts[i]); break; } catch (e) { if (i === attempts.length - 1) throw e; }
  }
  // A second page; a host that rejects it still has the main page.
  try { ctx.pages.register({ id: CHANNELS_PAGE_ID, title: "Browse channels", component: ChannelsPage }); } catch {}
}
