const BUZZ_COMPONENT_CSS = "/* Buzz adapter for el-lander packages/ui/{Buttons,Inputs,Cards,Sidebar}.\n * Buttons, fields and cards are square. SegmentedControl uses 8px/4px.\n * Regenerate embedded copies with node scripts/sync-buzz-components.mjs.\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n";
// EL Hub: one page that lists the team plugins, shows which are installed, opens Buzz's own
// install review for each missing one, and reminds people while something is missing.
// Buzz plugin API v1: single self-contained module, React from ctx.react, no imports, no build step.
// No host grants, no network, no secrets. The only write is one localStorage key for the reminder time.
//
// Add it once (Settings > Plugins > Add a plugin, this repository, folder `hub`), then install the
// rest from its page. It never installs silently: every Install button opens Buzz's review.

/** Catalog entry: { id, name, description, source?: { repository, reference, path?, commit? } }. */
// The team plugins, in install order. They live in enrichlayer/buzz-plugins; the folder name is the path.
const TEAM_REPOSITORY = "https://github.com/enrichlayer/buzz-plugins.git";
const team = (id, name, description, path) => ({ id, name, description, source: { repository: TEAM_REPOSITORY, reference: "main", path } });

export const CATALOG = [
  team("enrichlayer.setup", "Vertical Int Setup", "Check plugin readiness and browse open channels.", "setup"),
  team("enrichlayer.el-buzz-theme", "Enrich Layer theme", "Customize Buzz colors, icons and code display.", "el-buzz-theme"),
  team("enrichlayer.linear", "Linear", "Preview issues and move cards using your Linear key.", "linear"),
  team("enrichlayer.annotations", "Annotations", "Reply to a selected passage or lines of code.", "annotations"),
  team("enrichlayer.coding", "Coding controls", "Answer agent questions and review requests in a thread.", "coding"),
  team("enrichlayer.review", "Reviews", "Read diffs and send signed reviews. Local diffs need Git or JJ.", "review"),
  team("enrichlayer.deck", "Operator", "Monitor agents and dispatch work. Requires team services and local programs.", "deck"),
  team("enrichlayer.provision", "Provision", "Can list agents, create identities and change agent types. Buzz omits this native access from its review.", "provision"),
];

const PLUGIN_ID = "enrichlayer.hub";
const PAGE_ID = "main";
const API_VERSION = 1;
const REMINDER_KEY = "enrichlayer.hub:lastReminder";
const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;
const REMINDER_CHECK_MS = 60 * 60 * 1000;
/** Dock icon: the Enrich Layer logomark on a dark tile, as an SVG data URL (the pages API takes data:image URLs only). */
export const DOCK_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#282828"/><svg x="12" y="10" width="40" height="44" viewBox="6 3 40 44"><polygon points="7.261 18.9527 32.827 14.916 15.2552 12.7424 7.261 18.9527" fill="#688466"/><polygon points="7.2611 12.2248 7.261 18.9527 15.2552 12.7424 7.2611 12.2248" fill="#597358"/><polygon points="15.2552 12.7424 32.827 14.916 36.8637 4.1514 15.2552 12.7424" fill="#8eaa8c"/><polygon points="7.261 32.7449 26.0991 32.0721 13.1011 27.2819 7.261 32.7449" fill="#688466"/><polygon points="7.2611 25.3442 7.261 32.7449 13.1011 27.2819 7.2611 25.3442" fill="#597358"/><polygon points="13.1011 27.2819 26.0991 32.0721 30.1358 19.9619 13.1011 27.2819" fill="#8eaa8c"/><polygon points="30.1357 19.9621 7.2611 25.3442 13.1011 27.2819 30.1357 19.9621" fill="#769174"/><polygon points="7.2611 12.2248 15.2552 12.7424 36.8635 4.1514 7.2611 12.2248" fill="#769174"/><polygon points="7.261 45.8643 32.827 45.8643 15.2552 41.4196 7.261 45.8643" fill="#688466"/><polygon points="7.2612 39.1364 7.261 45.8643 15.2552 41.4196 7.2612 39.1364" fill="#597358"/><polygon points="15.2552 41.4196 32.827 45.8643 36.8637 35.8046 15.2552 41.4196" fill="#8eaa8c"/><polygon points="7.2612 39.1364 15.2552 41.4195 36.8637 35.8046 7.2612 39.1364" fill="#769174"/><path d="M44.9372,12.2248v6.7279l-12.1102-4.0367,4.0367-10.7646,8.0735,8.0735ZM26.0991,32.0721l18.8381.6728v-7.4007l-14.8014-5.3823-4.0367,12.1102ZM32.827,45.8643h12.1102v-6.7279l-8.0735-3.3317-4.0367,10.0596Z" fill="#f3eee8"/></svg></svg>');
const INSTALL_HINT = "In Settings → Plugins → Manage plugins → Add, use github.com/enrichlayer/buzz-plugins on main and select folder ";

/**
 * Event kinds layer 2 might publish; diagnostics only asks session.outbox.supports(kind), never sends.
 * 9 is the ordinary channel message, shown as a baseline next to the two candidates.
 */
export const DIAGNOSTIC_KINDS = [
  { kind: 9, label: "channel message (baseline)" },
  { kind: 1078, label: "regular app event (candidate: status report)" },
  { kind: 30078, label: "addressable app data (candidate: catalog and per-person status)" },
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
 * Returns rows: { ok: true, id, name, description, source? } or { ok: false, label, error }.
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
    let source;
    if (e.source !== undefined) {
      source = parseInstallSource(e.source);
      if (!source) return bad("This entry has an invalid install link");
    }
    seen.add(e.id);
    return { ok: true, id: e.id, name, description: e.description ?? "", ...(source ? { source } : {}) };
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

/** Counts over the valid rows: { missing, unknown, installed }. */
export function countStatuses(rows, statuses) {
  const out = { missing: 0, unknown: 0, installed: 0 };
  for (const r of rows) {
    if (!r.ok) continue;
    const s = statuses[r.id];
    if (s === "installed") out.installed++;
    else if (s === "absent") out.missing++;
    else out.unknown++;
  }
  return out;
}

/** Page header text. */
export function summary({ missing, unknown }) {
  if (missing > 0) return `${missing} to install`;
  if (unknown > 0) return "Could not check yet";
  return "All installed";
}

export function statusChip(status) {
  return status === "installed" ? "Installed" : status === "absent" ? "Not installed" : "Unknown";
}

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

// ---- Diagnostics (read only) ----

const yn = (v) => (v ? "yes" : "no");
const errText = (e) => String(e?.message ?? e).slice(0, 120);

/** Plain text lines describing what this Buzz and relay offer. Reads only; never throws. */
export function collectDiagnostics({ installer, relay, pageProps, owner, ids = [] }) {
  const lines = [];
  const add = (label, fn) => {
    try { lines.push(`${label}: ${fn()}`); } catch (e) { lines.push(`${label}: error (${errText(e)})`); }
  };
  add("pluginInstaller available", () => yn(installer));
  add("getInstallationStatus available", () => yn(typeof installer?.getInstallationStatus === "function"));
  add("subscribeInstallationStatus available", () => yn(typeof installer?.subscribeInstallationStatus === "function"));
  add("requestInstall available", () => yn(typeof installer?.requestInstall === "function"));
  add("getInstallationSource available", () => yn(typeof installer?.getInstallationSource === "function"));
  add("install source kinds accepted", () => (Array.isArray(installer?.sources) ? installer.sources.join(", ") : "not listed"));
  for (const id of ids) {
    add(`${id}`, () => {
      const status = typeof installer?.getInstallationStatus === "function" ? installer.getInstallationStatus(id) : "n/a";
      const source = typeof installer?.getInstallationSource === "function" ? installer.getInstallationSource(id) : "n/a";
      return `status ${status}, source ${source}`;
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
  add("plugin apiVersion", () => `${API_VERSION} (from this plugin manifest)`);
  add("plugin revision", () => (owner ? `${owner.id} ${owner.revision ?? "?"}` : "not exposed"));
  add("Buzz app version", () => "not exposed to plugins");
  return lines;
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

export const inject = ["react", "pages"];

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const rows = validateCatalog(CATALOG);
  const validRows = rows.filter((r) => r.ok);
  const getInstaller = () => service(ctx, "pluginInstaller");
  const target = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };

  // Store: installation status per catalog id; listeners notified on change.
  const readAll = () => {
    const installer = getInstaller();
    const statuses = {};
    for (const r of validRows) statuses[r.id] = readStatus(installer, r.id);
    return statuses;
  };
  let state = { statuses: readAll() };
  const listeners = new Set();
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const getState = () => state;
  const counts = () => countStatuses(rows, state.statuses);
  let onChange = () => {};
  const refresh = () => {
    const next = readAll();
    if (validRows.every((r) => next[r.id] === state.statuses[r.id])) return;
    state = { statuses: next };
    for (const fn of [...listeners]) { try { fn(); } catch {} }
    onChange();
  };
  const useStore = () => React.useSyncExternalStore(subscribe, getState, getState);

  // Live status: subscribe first, then read (the documented order).
  ctx.effect(() => {
    const installer = getInstaller();
    const stops = [];
    if (typeof installer?.subscribeInstallationStatus === "function") {
      for (const r of validRows) {
        try { stops.push(installer.subscribeInstallationStatus(r.id, () => refresh())); } catch {}
      }
    }
    refresh();
    return () => { for (const stop of stops) { try { stop(); } catch {} } listeners.clear(); };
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

  function PluginRow({ row, status, first }) {
    const [busy, setBusy] = React.useState(false);
    const [hint, setHint] = React.useState("");
    if (!row.ok) return h("li", null, h("p", { role: "alert" }, row.label, " · ", row.error));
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
    return h("li", null,
      h("div", null,
        h("h2", null, row.name),
        h("p", { id: row.id }, row.description),
        hint && status === "absent" && h("p", { role: "status" }, hint)),
      status === "absent" && row.source
        ? h("button", { ...button(first), onClick: install, disabled: busy,
            "aria-label": "Install " + row.name, "aria-describedby": row.id },
            busy ? "Opening…" : "Install")
        : h("span", { "data-el-badge": status === "installed" ? "success" : "warning" }, statusChip(status)));
  }

  function Diagnostics({ pageProps }) {
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const relay = service(ctx, "relay");
      if (typeof relay?.subscribe !== "function") return undefined;
      try { return relay.subscribe(() => tick((n) => n + 1)); } catch { return undefined; }
    }, []);
    useStore();
    const lines = collectDiagnostics({
      installer: getInstaller(),
      relay: service(ctx, "relay"),
      pageProps,
      owner: (() => { try { return ctx.pluginOwner; } catch { return undefined; } })(),
      ids: validRows.map((r) => r.id),
    });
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
    [data-el-hub] summary { cursor: pointer; color: var(--muted-foreground); }
    [data-el-hub] pre { white-space: pre-wrap; user-select: text; font-size: .875rem; }
    :root:root:root [data-el-hub] :is([data-el-button],summary):focus-visible { outline: 2px solid var(--border-focus, var(--ring, currentColor)); outline-offset: 3px; }
    @container (max-width: 29rem) {
      [data-el-hub] li { flex-direction: column; align-items: flex-start; gap: .75rem; }
      [data-el-hub] li button { width: 100%; }
    }
  `;

  function HubPage(props) {
    const { statuses } = useStore();
    const { installed, missing, unknown } = counts();
    const first = rows.find(row => row.source && statuses[row.id] === "absent");
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, styles),
      h("header", { "data-el-page-header": "" },
        h("div", null,
          h("h1", { "data-el-page-title": "" }, "EL Hub"),
          h("p", { "data-el-page-description": "" },
            missing > 0 && "Choose Install, review access in Buzz, then return here for the next plugin. ",
            unknown > 0 && "Check unknown entries in Settings → Plugins → Manage plugins.",
            installed === rows.length && "Open Setup · Readiness to check credentials and local services.")),
        h("span", { role: "status", "data-el-badge": installed === rows.length ? "success" : "outline" },
          installed + " of " + rows.length + " installed")),
      unknown > 0 && h("div", null, h("button", { ...button(), onClick: refresh }, "Check again")),
      h("ul", { "aria-label": "Companion plugins" },
        rows.map((row, i) => h(PluginRow, { key: row.id ?? i, row, status: statuses[row.id], first: row === first }))),
      h(Diagnostics, { pageProps: props }));
  }

  function Badge() {
    useStore();
    const { missing } = counts();
    return missing > 0 ? h("span", { "aria-label": `${missing} to install` }, String(missing)) : null;
  }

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
}
