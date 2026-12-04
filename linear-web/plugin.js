// Linear (web): the Linear website inside Buzz, with an "In Buzz" sidebar that
// shows where the issue on screen was talked about in Buzz.
//
// Single self-contained ES module for Buzz plugin API v1: no imports, no build
// step, React comes from ctx.react. Only "react" and "pages" are injected so
// the plugin always starts; every other service is read with
// ctx.reflect.get(name) and the page degrades when one is missing.
//
// The plugin itself never sends anything. The embedded thread in the sidebar
// is Buzz's own thread view, so the person can reply there with Buzz's own
// composer.

export const inject = ["react", "pages"];

const PAGE_ID = "main";
const HOME = "https://linear.app/";
const STORAGE_NAME = "linear";
const LAST_URL_KEY = "enrichlayer.linear-web.last-url";
const SIDEBAR_KEY = "enrichlayer.linear-web.sidebar";
const MESSAGE_KINDS = [9, 40002];
const REVIEW_KIND = 1618;
const CHANNEL_CAP = 25;
const RECENT_PER_CHANNEL = 50;
const SEARCH_PER_CHANNEL = 20;
const RECENT_TTL_MS = 60_000;
const CACHE_CAP = 4000;
const WIDTH_MIN = 18;
const WIDTH_MAX = 32;
const WIDTH_DEFAULT = 20;
const KEY_SHAPE = /^[A-Za-z][A-Za-z0-9]*-\d+$/;
const ISSUE_URL = /^https:\/\/linear\.app\/([A-Za-z0-9_-]+)\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:\/([^/?#\s]*))?/i;
const ISSUE_URL_GLOBAL = /https:\/\/linear\.app\/([A-Za-z0-9_-]+)\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:\/[A-Za-z0-9._~%-]*)?/gi;
// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`
const BUZZ_COMPONENT_CSS = "/* Shared component styles for every plugin: a Buzz adapter for the el-lander packages/ui\n * {Buttons,Inputs,Cards,Sidebar} conventions. Buttons, fields and cards are square;\n * SegmentedControl uses 8px/4px. Edit this file, then run `npm run sync` to embed it in\n * each plugin.js (scripts/sync-buzz-components.mjs; `npm run sync:check` verifies).\n */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) {\n  --el-control-min-height: 36px;\n  --el-font-ui: var(--font-inter, \"EL Buzz Inter\", Inter, system-ui, sans-serif);\n  --el-font-label: var(--font-retron, \"EL Buzz Retron\", Retron2000, ui-monospace, monospace);\n  font-family: var(--el-font-ui);\n}\n\n/* Workspace pages follow the Control Panel's space-y-6 section layout.\n * Percentage padding follows the host pane even inside a wide window. */\n[data-el-page-stack] {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  align-content: start;\n  gap: 1.5rem;\n  box-sizing: border-box;\n  padding: clamp(1rem, 3%, 1.5rem);\n}\n:root:root:root [data-el-page-stack] > [data-el-page-header] { margin-block-end: 0; }\n\n/* Cards/PageHeader: the title and its metadata form one group, and actions\n * have their own trailing slot. Use the available pane width on desktop. */\n:root:root:root [data-el-page-header] {\n  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;\n  gap: .75rem 1rem; margin: 0 0 1.5rem; min-width: 0;\n}\n:root:root:root [data-el-page-header] > :first-child { min-width: 0; }\n:root:root:root [data-el-page-title] {\n  font-family: var(--el-font-ui); color: var(--neutral-12); font-size: 1.5rem;\n  line-height: 2rem; font-weight: 400; letter-spacing: normal; margin: 0; overflow-wrap: anywhere;\n}\n:root:root:root [data-el-page-description] {\n  font-family: var(--el-font-ui); color: var(--neutral-11); font-size: .875rem;\n  line-height: 1.25rem; font-weight: 400; margin: .25rem 0 0;\n}\n:root:root:root [data-el-page-actions] {\n  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0;\n}\n@container (max-width:39.99rem) {\n  :root:root:root [data-el-page-actions] { flex-basis: 100%; }\n}\n/* Cards/SectionHeader: captions group records. Keep record titles and\n * decision prompts in sentence case using the surrounding content face. */\n:root:root:root [data-el-section-title] {\n  font-family: var(--el-font-label); font-size: .75rem; line-height: 1rem; font-weight: 400;\n  letter-spacing: .05em; text-transform: uppercase; color: var(--neutral-11); margin: 0 0 1rem;\n}\n[data-el-section-header] {\n  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap;\n  gap:.5rem 1rem; margin-block-end:1rem;\n}\n:root:root:root [data-el-section-header] > [data-el-section-title] { margin:0; }\n\n/* Cards/Badge, size sm. The status label provides the meaning in both palettes. */\n[data-el-badge] {\n  display:inline-flex; align-items:center; align-self:center; width:fit-content;\n  padding:.125rem .5rem; font:400 .75rem/1rem var(--el-font-ui);\n  color:var(--neutral-11); border:1px solid var(--border); white-space:nowrap;\n}\n[data-el-badge=\"success\"] { color:var(--text-success); }\n[data-el-badge=\"warning\"] { color:var(--text-warning); }\n[data-el-badge=\"info\"] { color:var(--text-categorical-blue,var(--neutral-11)); }\n:is([data-el-badge=\"success\"],[data-el-badge=\"warning\"],[data-el-badge=\"info\"]) {\n  background:color-mix(in srgb,currentColor 10%,transparent);\n  border-color:color-mix(in srgb,currentColor 20%,transparent);\n}\n:root:root:root :is([data-el-page-actions] :is(button,a),[data-el-button]):has(> svg[aria-hidden=\"true\"]) {\n  display: inline-flex; align-items: center; gap: .5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-annotation],[data-el-theme-settings]) :is(button,a) > svg[aria-hidden=\"true\"] {\n  vertical-align: middle; flex: none; align-self: center;\n}\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-theme-settings],[data-el-deck],[data-el-setup]) :is(button,input,textarea,select,article),\n:root:root:root button[data-el-annotation], :root:root:root [data-el-annotation=\"editor\"] { border-radius:0 !important; }\n:root:root:root :is([data-el-review],[data-el-linear]) :is(.el-file-picker summary,.el-file-menu,.el-review-notice,.el-notice,.el-connect,.el-credentials[open]) { border-radius:0 !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:8px !important; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:4px !important; }\n\n\n/* Button sm / primary / outline / destructive / link from @el/ui/Buttons/buttonStyles.ts. */\n:root:root:root [data-el-review] [data-el-button] { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:var(--el-control-min-height,36px) !important; padding:0 12px !important; font-size:.875rem !important; font-weight:500 !important; line-height:1.4 !important; background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important; transition:background-color 200ms,border-color 200ms,color 200ms; }\n:root:root:root [data-el-review] [data-el-button]:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--border) !important; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary) { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; border-color:color-mix(in srgb,var(--neutral-12) 15%,transparent) !important; box-shadow:none; }\n:root:root:root [data-el-review] :is(.el-approve,.el-review-primary):hover:not(:disabled) { background:var(--main-hover,var(--accent-10)) !important; color:var(--accent-contrast) !important; }\n:root:root:root [data-el-review] .el-request { background:var(--destructive-soft,var(--affordance-danger)) !important; color:var(--destructive-soft-foreground,var(--text-danger)) !important; border-color:color-mix(in srgb,var(--destructive-soft-foreground,var(--text-danger)) 30%,transparent) !important; }\n:root:root:root [data-el-review] .el-request:hover:not(:disabled) { background:var(--destructive-soft-hover,var(--affordance-danger-hover)) !important; }\n:root:root:root [data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; }\n:root:root:root [data-el-review] .el-review-quiet:hover:not(:disabled) { text-decoration:underline; text-underline-offset:4px; }\n:root:root:root [data-el-review] [data-el-button]:disabled { pointer-events:none; opacity:.5; }\n:root:root:root [data-el-review] [data-el-button]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }\n@media (prefers-reduced-motion:reduce) { :root:root:root [data-el-review] [data-el-button] { transition:none; } }\n\n:root:root:root [data-el-review] [data-segments] [data-el-button] { border:0 !important; background:transparent !important; }\n:root:root:root [data-el-review] [data-segments] [data-el-button][aria-pressed=true] { background:var(--main,var(--accent-9)) !important; color:var(--accent-contrast) !important; }\n\n:root:root:root [data-el-review] [data-segments] { height:auto; min-height:40px; }\n\n/* @el/ui size=sm: align single-line fields and their actions at 36px. */\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(input:not([type=checkbox]):not([type=radio]),select) { box-sizing:border-box; height:36px !important; min-height:var(--el-control-min-height,36px) !important; padding-block:0 !important; padding-inline:12px !important; font-size:.875rem !important; line-height:1.4 !important; }\n:root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) button:not(.el-review-line-action):not(.el-drag):not(.el-issue-row):not(.el-review-list-item):not(.el-card-title) { box-sizing:border-box; min-height:var(--el-control-min-height,36px) !important; font-size:.875rem !important; }\n:root:root:root [data-el-review] .el-file-picker summary { box-sizing:border-box; min-height:36px; padding-block:0; font-size:.875rem; }\n:root:root:root :is([data-segments],.el-segments,.el-choice-options) { height:auto !important; min-height:40px; }\n/* Inputs/Select, size sm. Keep the native popup and keyboard behavior. */\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) {\n  appearance:none; -webkit-appearance:none;\n  padding-inline-end:40px !important;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='%23888' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") !important;\n  background-repeat:no-repeat !important; background-position:right 1rem center !important;\n}\n:root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]):dir(rtl) { background-position:left 1rem center !important; }\n@media (forced-colors:active) {\n  :root:root:root :is([data-el-linear],[data-el-review],[data-el-deck]) select:not([size]):not([multiple]) { appearance:auto; -webkit-appearance:auto; background-image:none !important; padding-inline-end:12px !important; }\n}\n@media (pointer:coarse) {\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) {\n    --el-control-min-height:44px;\n  }\n  :root:root:root :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation],[data-el-deck],[data-el-setup]) :is(a[data-el-button],button:not(.el-review-line-action):not(.el-drag)) {\n    min-height:var(--el-control-min-height) !important;\n  }\n}\n\n/* @el/ui Cards/DataTable and Inputs/SegmentedControl. The container retains\n * overflow and narrow row layouts set by each view. */\n:root:root:root [data-el-data-table] { width:100%; border-collapse:collapse; font:400 .875rem/1.25rem var(--el-font-ui); }\n:root:root:root [data-el-data-table] thead th { color:var(--neutral-12); font-weight:500; background:var(--neutral-3); border-block-end:1px solid var(--border); }\n:root:root:root [data-el-data-table] tbody tr:hover { background:var(--neutral-2); }\n:root:root:root [data-el-segmented-control] { display:inline-flex; align-items:center; flex-wrap:wrap; gap:.25rem; padding:.125rem; border:1px solid var(--border); border-radius:.5rem; background:var(--neutral-2); }\n:root:root:root [data-el-deck] [data-el-segmented-control] button { min-height:2rem; padding-inline:.75rem; margin:0; border:1px solid transparent; border-radius:.25rem !important; background:transparent; }\n:root:root:root [data-el-segmented-control] button[aria-pressed=true] { color:var(--accent-12); background:var(--accent-4); border-color:var(--accent-7); }\n\n/* Shared UX rules for every plugin root (the EL Hub consistency rules):\n * one focus ring, one notice style, one outline style for secondary buttons, one chip height,\n * and busy buttons that keep their label and size (aria-busy only). */\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is(button,a,input,select,textarea,summary,[tabindex]):focus-visible {\n  outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice) {\n  box-sizing:border-box; padding:1rem; border:1px solid var(--border); border-radius:0;\n  background:var(--neutral-2); color:var(--neutral-12); font-size:.875rem; line-height:1.45;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-notice],.el-notice,.el-review-notice,.el-deck-notice,.el-visual-notice):is([role=alert],[data-el-notice=alert]) {\n  border-color:color-mix(in srgb,var(--text-danger,#e5484d) 45%,var(--border));\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]) {\n  background:transparent !important; border:1px solid color-mix(in srgb,var(--border) 60%,transparent) !important; color:var(--neutral-12) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) :is([data-el-button=\"outline\"],[data-el-button=\"secondary\"],[data-variant=\"outline\"]):hover:not(:disabled) {\n  background:var(--neutral-4) !important; border-color:var(--border) !important;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) [data-el-badge] {\n  box-sizing:border-box; min-height:1.5rem;\n}\n:root:root:root :is([data-el-deck],[data-el-linear],[data-el-review],[data-el-hub],[data-el-linear-web],[data-el-setup],[data-el-provision],[data-el-choice],[data-el-theme-settings],[data-el-annotation]) button[aria-busy=true] { cursor:progress; }\n";
// END shared/buzz-components.css
const ICON = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#5e6ad2"/>' +
  '<path d="M8 19l5 5M8 14l10 10M9 10l13 13M12 8l12 12M17 8l7 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>');

// ---------------------------------------------------------------------------
// Pure helpers (exported for the local smoke test)

/** A linear.app https URL Buzz may open in the view, or null. */
export function linearUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "linear.app" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** The issue a linear.app issue URL shows: key, workspace, slug and canonical URLs. */
export function parseIssueUrl(value) {
  if (typeof value !== "string") return null;
  const match = ISSUE_URL.exec(value);
  if (!match) return null;
  const workspace = match[1].toLowerCase();
  const key = match[2].toUpperCase();
  const slug = match[3] ? safeDecode(match[3]) : "";
  const base = `https://linear.app/${workspace}/issue/${key}`;
  const urls = [base, `${base}/`];
  if (slug) urls.push(`${base}/${slug}`, `https://linear.app/${match[1]}/issue/${match[2]}/${match[3]}`);
  return { key, workspace, slug, url: slug ? `${base}/${slug}` : base, urls: [...new Set(urls)] };
}

/** A typed or pasted issue key or Linear URL. */
export function parseLookup(text, workspace) {
  const value = String(text ?? "").trim();
  if (!value) return null;
  const fromUrl = parseIssueUrl(value);
  if (fromUrl) return fromUrl;
  if (!KEY_SHAPE.test(value)) return null;
  const key = value.toUpperCase();
  const base = workspace ? `https://linear.app/${workspace}/issue/${key}` : null;
  return { key, workspace: workspace ?? null, slug: "", url: base, urls: base ? [base, `${base}/`] : [] };
}

/** The Linear workspace a linear.app URL belongs to, if it names one. */
export function workspaceOf(value) {
  const url = linearUrl(value);
  if (!url) return null;
  const first = new URL(url).pathname.split("/")[1] ?? "";
  if (!/^[A-Za-z0-9_-]+$/.test(first)) return null;
  if (["login", "signup", "join", "oauth", "settings", "invite", "auth", "logout", "download"].includes(first.toLowerCase())) return null;
  return first.toLowerCase();
}

/** "fix-the-login-loop" -> "Fix the login loop"; a slug is a hint, not the title. */
export function humanizeSlug(slug) {
  const words = String(slug ?? "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words) return "";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whether `content` names the issue key as a whole token (bare or inside a URL). */
export function mentionsKey(content, key) {
  if (typeof content !== "string" || !KEY_SHAPE.test(key ?? "")) return false;
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(key)}(?![A-Za-z0-9])`, "i").test(content);
}

/** Linear issues a message names: every linear.app issue URL, plus bare keys
 * whose team prefix is already known (bare "UTF-8" style tokens are not issues). */
export function issueRefs(content, knownPrefixes) {
  const found = new Map();
  if (typeof content !== "string") return [];
  for (const match of content.matchAll(ISSUE_URL_GLOBAL)) {
    const key = match[2].toUpperCase();
    if (!found.has(key)) found.set(key, { key, workspace: match[1].toLowerCase(), url: match[0] });
  }
  if (knownPrefixes && knownPrefixes.size) {
    for (const match of content.matchAll(/(?<![A-Za-z0-9/])([A-Za-z][A-Za-z0-9]*)-(\d+)(?![A-Za-z0-9])/g)) {
      const prefix = match[1].toUpperCase();
      const key = `${prefix}-${match[2]}`;
      if (knownPrefixes.has(prefix) && !found.has(key)) found.set(key, { key, workspace: null, url: null });
    }
  }
  return [...found.values()];
}

const tagsNamed = (event, name) => (Array.isArray(event?.tags) ? event.tags.filter((tag) => tag[0] === name) : []);
const tagValue = (event, name) => tagsNamed(event, name)[0]?.[1] ?? null;

/** A Buzz message event as the sidebar uses it. */
export function toMention(event) {
  const e = tagsNamed(event, "e");
  const root = e.find((tag) => tag[3] === "root")?.[1];
  const reply = e.find((tag) => tag[3] === "reply")?.[1];
  return {
    id: event.id,
    kind: event.kind,
    channelId: tagValue(event, "h"),
    authorId: event.pubkey,
    createdAt: Number(event.created_at) || 0,
    content: String(event.content ?? ""),
    threadRootId: root && root !== event.id ? root : undefined,
    replyParentId: reply && reply !== event.id ? reply : undefined,
    mentions: tagsNamed(event, "p").map((tag) => tag[1]).filter((id) => typeof id === "string"),
  };
}

/** The minimal message row Buzz's MessageBody draws from. */
function messageRow(mention) {
  return {
    id: mention.id,
    channelId: mention.channelId,
    authorId: mention.authorId,
    createdAt: mention.createdAt,
    createdAtMs: mention.createdAt * 1000,
    content: mention.content,
    mentions: mention.mentions,
    attachments: [],
    reactions: [],
    replyCount: 0,
    participants: [],
    ...(mention.threadRootId ? { threadRootId: mention.threadRootId } : {}),
    ...(mention.replyParentId ? { replyParentId: mention.replyParentId } : {}),
  };
}

/** `origin:viewer` from the relay snapshot, as navigation targets want it. */
export function navigationScope(scope) {
  if (typeof scope !== "string") return null;
  const at = scope.lastIndexOf(":");
  if (at <= 0) return null;
  return { communityOrigin: scope.slice(0, at), viewer: scope.slice(at + 1) };
}

/** Opens exactly this message: in its thread for a reply, in the channel otherwise. */
export function messageTarget(scope, mention) {
  const navScope = navigationScope(scope);
  if (!navScope || !mention?.channelId) return null;
  return {
    version: 1,
    kind: "conversation",
    scope: navScope,
    channelId: mention.channelId,
    messageId: mention.id,
    ...(mention.threadRootId ? { threadRootId: mention.threadRootId, context: "channel" } : {}),
  };
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readStorage(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage is a convenience; losing it only resets a preference.
  }
}

function clampWidth(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return WIDTH_DEFAULT;
  return Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Math.round(number * 4) / 4));
}

function readSidebar() {
  try {
    const saved = JSON.parse(readStorage(SIDEBAR_KEY) ?? "null");
    return { open: saved?.open !== false, width: clampWidth(saved?.width ?? WIDTH_DEFAULT) };
  } catch {
    return { open: true, width: WIDTH_DEFAULT };
  }
}

function createStore(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch {
          // One failing listener must not stop the others.
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function relativeTime(seconds, format) {
  try {
    if (typeof format === "function") return format(seconds);
  } catch {
    // Fall through to the local ladder.
  }
  const age = Math.max(0, Date.now() / 1000 - seconds);
  if (age < 60) return "just now";
  if (age < 3600) return `${Math.floor(age / 60)}m ago`;
  if (age < 86400) return `${Math.floor(age / 3600)}h ago`;
  if (age < 604800) return `${Math.floor(age / 86400)}d ago`;
  return new Date(seconds * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ---------------------------------------------------------------------------
// Buzz reads (adapted from enrichlayer.linear's readIssueWork; reads only)

async function readyChannelList(channels) {
  if (!channels || typeof channels.list !== "function") throw new Error("Buzz channels are unavailable.");
  channels.ensureList?.();
  const current = channels.list();
  if (current.status === "ready") return current;
  if (current.status === "error" || current.status === "unavailable") throw new Error("Buzz channels are unavailable.");
  if (typeof channels.subscribeList !== "function") throw new Error("Buzz channels are still loading.");
  return new Promise((resolve, reject) => {
    let release = () => {};
    let finished = false;
    const timer = setTimeout(() => finish(new Error("Buzz channels are still loading. Try Refresh.")), 10_000);
    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      release();
      if (error) reject(error);
      else resolve(result);
    }
    function check() {
      const next = channels.list();
      if (next.status === "ready") finish(null, next);
      else if (next.status === "error" || next.status === "unavailable") finish(new Error("Buzz channels are unavailable."));
    }
    release = channels.subscribeList(check);
    if (finished) release();
    else check();
  });
}

/** The channels searched: the most recently active readable ones, at most 25. */
function pickChannels(channels) {
  return [...channels]
    .filter((channel) => channel && typeof channel.id === "string")
    .sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0))
    .slice(0, CHANNEL_CAP);
}

/** Stock Buzz accepts at most four filters per read and rejects mixing search
 * with non-search filters, so reads go in batches of four of one shape. */
async function readBatched(session, filters, signal) {
  const events = [];
  for (let offset = 0; offset < filters.length; offset += 4) {
    if (signal?.aborted) throw new Error("aborted");
    const batch = await session.read(filters.slice(offset, offset + 4), { fresh: true });
    if (Array.isArray(batch)) events.push(...batch);
  }
  return events;
}

// One recent-message window per relay session, shared by every issue lookup
// and the "Recently talked about" list, and kept current from live events.
const recentBySession = new WeakMap();
const recentVersion = createStore(0);
const bumpRecent = () => recentVersion.set(recentVersion.get() + 1);

function recentFor(session) {
  let entry = recentBySession.get(session);
  if (!entry) {
    entry = { events: new Map(), channels: [], names: new Map(), truncated: false, status: "idle", error: "", loadedAt: 0, promise: null };
    recentBySession.set(session, entry);
  }
  return entry;
}

function remember(entry, event) {
  if (!event || typeof event.id !== "string" || !MESSAGE_KINDS.includes(event.kind) || !tagValue(event, "h")) return false;
  if (entry.events.has(event.id)) return false;
  entry.events.set(event.id, event);
  if (entry.events.size > CACHE_CAP) {
    const oldest = [...entry.events.values()].sort((a, b) => a.created_at - b.created_at).slice(0, entry.events.size - CACHE_CAP);
    for (const old of oldest) entry.events.delete(old.id);
  }
  return true;
}

function loadRecent(session, force = false) {
  const entry = recentFor(session);
  if (entry.promise) return entry.promise;
  if (!force && entry.status === "ready" && Date.now() - entry.loadedAt < RECENT_TTL_MS) return Promise.resolve(entry);
  entry.status = entry.status === "ready" ? "ready" : "loading";
  bumpRecent();
  entry.promise = (async () => {
    const list = await readyChannelList(session.channels);
    const channels = pickChannels(list.channels ?? []);
    const events = await readBatched(session, channels.map((channel) => ({ kinds: MESSAGE_KINDS, "#h": [channel.id], limit: RECENT_PER_CHANNEL })));
    for (const event of events) remember(entry, event);
    entry.channels = channels;
    for (const channel of list.channels ?? []) if (channel?.id) entry.names.set(channel.id, channel.name || channel.id);
    entry.truncated = (list.channels?.length ?? 0) > channels.length || list.coverage === "partial";
    entry.status = "ready";
    entry.error = "";
    entry.loadedAt = Date.now();
    return entry;
  })().catch((error) => {
    entry.status = entry.loadedAt ? "ready" : "error";
    entry.error = error instanceof Error ? error.message : String(error);
    return entry;
  }).finally(() => {
    entry.promise = null;
    bumpRecent();
  });
  return entry.promise;
}

/** Indexed search for one issue key in the searched channels, plus reviews
 * tagged with the issue URL. The recent window is matched separately. */
export async function searchIssue(session, issue, signal) {
  const entry = await loadRecent(session);
  if (entry.status !== "ready" || !entry.channels.length) {
    if (entry.error) throw new Error(entry.error);
    return { events: [], channelsSearched: entry.channels.length, truncated: entry.truncated };
  }
  const events = [];
  if (issue.urls?.length) {
    try {
      events.push(...await session.read([{ kinds: [REVIEW_KIND], "#r": issue.urls, limit: 50 }], { fresh: true }));
    } catch {
      // Reviews are an extra; their absence is not an error.
    }
  }
  events.push(...await readBatched(session, entry.channels.map((channel) => ({
    kinds: MESSAGE_KINDS, "#h": [channel.id], search: issue.key, limit: SEARCH_PER_CHANNEL,
  })), signal));
  return { events, channelsSearched: entry.channels.length, truncated: entry.truncated };
}

/** Best effort: reply counts for matched thread roots and the roots of matched replies. */
async function readThreadContext(session, mentions, known) {
  const byChannel = new Map();
  for (const mention of mentions) {
    if (!mention.channelId) continue;
    const slot = byChannel.get(mention.channelId) ?? { roots: new Set(), parents: new Set() };
    if (mention.threadRootId) {
      if (!known.has(mention.threadRootId)) slot.parents.add(mention.threadRootId);
    } else {
      slot.roots.add(mention.id);
    }
    byChannel.set(mention.channelId, slot);
  }
  const filters = [];
  for (const [channelId, slot] of [...byChannel.entries()].slice(0, 12)) {
    if (slot.parents.size) filters.push({ kinds: MESSAGE_KINDS, "#h": [channelId], ids: [...slot.parents].slice(0, 50) });
    if (slot.roots.size) filters.push({ kinds: MESSAGE_KINDS, "#h": [channelId], "#e": [...slot.roots].slice(0, 50), limit: 200 });
  }
  const events = filters.length ? await readBatched(session, filters) : [];
  const parents = new Map();
  const replies = new Map();
  for (const event of events) {
    if (!event || typeof event.id !== "string") continue;
    const root = tagsNamed(event, "e").find((tag) => tag[3] === "root")?.[1];
    if (root && root !== event.id) {
      const set = replies.get(root) ?? new Set();
      set.add(event.id);
      replies.set(root, set);
    }
    parents.set(event.id, event);
  }
  return { parents, replyCounts: new Map([...replies].map(([id, set]) => [id, set.size])) };
}

// ---------------------------------------------------------------------------

export function apply(ctx) {
  try {
    setup(ctx);
  } catch (error) {
    try {
      console.warn("[enrichlayer.linear-web] could not start:", error);
    } catch {
      // Never throw out of apply.
    }
  }
}

function setup(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const { useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } = React;

  const services = new Map();
  function service(name) {
    if (services.has(name)) return services.get(name);
    let value;
    try {
      value = ctx.reflect?.get?.(name);
    } catch {
      value = undefined;
    }
    if (value) services.set(name, value);
    return value;
  }

  // Cordis wraps service functions on each access, so React components and
  // store functions are captured once to keep their identity stable.
  const browser = service("browser");
  let BrowserView = null;
  try {
    BrowserView = browser && typeof browser.View === "function" ? browser.View : null;
  } catch {
    BrowserView = null;
  }
  const browserAvailable = () => {
    try {
      return Boolean(BrowserView && browser.available);
    } catch {
      return false;
    }
  };

  const NO_RELAY = { subscribe: () => () => {}, snapshot: () => null };
  let relayStore = null;
  function relayFns() {
    if (relayStore) return relayStore;
    const relay = service("relay");
    if (!relay || typeof relay.subscribe !== "function" || typeof relay.snapshot !== "function") return NO_RELAY;
    relayStore = { subscribe: relay.subscribe, snapshot: relay.snapshot };
    return relayStore;
  }

  const hostParts = {};
  function hostPart(name, read) {
    if (hostParts[name]) return hostParts[name];
    let value;
    try {
      value = read();
    } catch {
      value = undefined;
    }
    if (value) hostParts[name] = value;
    return value;
  }
  const conversationUi = () => hostPart("conversationUi", () => service("conversation")?.ui);
  const HostThread = () => hostPart("Thread", () => conversationUi()?.Thread);
  const HostMessageBody = () => hostPart("MessageBody", () => conversationUi()?.MessageBody);
  const relativeFormat = () => hostPart("relative", () => service("conversation")?.format?.relativeTimestamp);
  const ui = () => hostPart("ui", () => service("ui"));

  async function openTarget(target) {
    const navigation = service("navigation");
    if (!target || typeof navigation?.open !== "function") return "Buzz can't open messages from here.";
    try {
      const result = await navigation.open(target);
      if (result && result.status && result.status !== "opened") return result.reason ? `Buzz couldn't open it (${result.reason}).` : "Buzz couldn't open it.";
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "Buzz couldn't open it.";
    }
  }

  // What the web view was asked to open, and where its page actually is.
  // `requested` changes only on an explicit navigation, so a remounted page
  // adopts the guest Buzz parked for it instead of reloading.
  const view = {
    requested: createStore(linearUrl(readStorage(LAST_URL_KEY)) ?? HOME),
    current: createStore(null),
  };
  let persistTimer;
  // A stable predicate: BrowserHostView calls it with every polled URL of the
  // guest (WKWebView.URL, so in-app pushState routes count too). Answering
  // true keeps Buzz's default resume behavior for an ordinary web view.
  function canResumeUrl(url) {
    try {
      if (typeof url === "string" && url) {
        view.current.set(url);
        // Remember a workspace page to reopen next time: never sign-in pages
        // or one-use query strings.
        const keep = linearUrl(url) && workspaceOf(url) ? `${HOME.slice(0, -1)}${new URL(url).pathname}` : null;
        if (keep && keep !== readStorage(LAST_URL_KEY)) {
          clearTimeout(persistTimer);
          persistTimer = setTimeout(() => writeStorage(LAST_URL_KEY, keep), 1000);
        }
      }
    } catch {
      // Observing must never break the view.
    }
    return true;
  }
  function navigateTo(url) {
    const target = linearUrl(url);
    if (!target) return false;
    // The view loads a new `url`; asking again for the one it was given is
    // told apart with an empty fragment so the view really goes there.
    const same = view.requested.get() === target;
    view.requested.set(same ? (target.endsWith("#") ? target.slice(0, -1) : `${target}#`) : target);
    return true;
  }

  class Guard extends React.Component {
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }
    static getDerivedStateFromError() {
      return { failed: true };
    }
    componentDidCatch(error) {
      try {
        console.warn("[enrichlayer.linear-web]", error);
      } catch {
        // Ignore.
      }
    }
    render() {
      return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
    }
  }

  const css = {
    page: { display: "flex", width: "100%", height: "100%", minHeight: 0, minWidth: 0, overflow: "hidden" },
    left: { flex: "1 1 auto", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
    // Outside the web view's rectangle: the native view would cover any overlap.
    handle: { flex: "none", width: 6, cursor: "col-resize", touchAction: "none", outlineOffset: -2 },
    aside: { flex: "none", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", borderLeft: "1px solid var(--border-standard)", background: "var(--surface-panel)", color: "var(--text-standard)" },
    rail: { flex: "none", width: "2.25rem", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "var(--space-1, 0.25rem)", borderLeft: "1px solid var(--border-standard)", background: "var(--surface-panel)" },
    header: { flex: "none", display: "flex", alignItems: "center", gap: "var(--space-1, 0.25rem)", padding: "var(--space-1, 0.25rem) var(--space-2, 0.5rem)", borderBottom: "1px solid var(--border-standard)", minHeight: "2.5rem" },
    title: { flex: 1, minWidth: 0, margin: 0, fontSize: "0.875rem", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    subtitle: { margin: "0 var(--space-2, 0.5rem)", padding: "var(--space-1, 0.25rem) 0 0", color: "var(--text-subtle)", fontSize: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    scroll: { flex: 1, minHeight: 0, overflowY: "auto", padding: "var(--space-1, 0.25rem) 0 var(--space-2, 0.5rem)" },
    group: { margin: "var(--space-2, 0.5rem) 0 0" },
    groupHeading: { margin: 0, padding: "var(--space-1, 0.25rem) var(--space-3, 0.75rem)", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-subtle)" },
    row: { display: "block", width: "100%", textAlign: "left", padding: "var(--space-1, 0.25rem) var(--space-3, 0.75rem) var(--space-2, 0.5rem)", cursor: "pointer", borderRadius: 8, outlineOffset: -2 },
    context: { display: "block", margin: "0 0 0.125rem 2.5rem", color: "var(--text-subtle)", fontSize: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    rowInner: { display: "flex", gap: "0.625rem", alignItems: "flex-start" },
    avatar: { flex: "none", width: "1.875rem", height: "1.875rem", borderRadius: "50%", objectFit: "cover", background: "var(--surface-muted, rgba(127,127,127,.2))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.75rem", fontWeight: 600, overflow: "hidden" },
    byline: { display: "flex", alignItems: "baseline", gap: "0.375rem", minWidth: 0 },
    author: { fontWeight: 600, fontSize: "0.875rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    time: { color: "var(--text-subtle)", fontSize: "0.75rem", whiteSpace: "nowrap" },
    body: { minWidth: 0, flex: 1 },
    plain: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 4, overflow: "hidden", fontSize: "0.875rem" },
    mark: { background: "var(--surface-highlight, rgba(255, 214, 0, .35))", color: "inherit", borderRadius: 3, padding: "0 1px" },
    replies: { display: "block", marginTop: "0.125rem", color: "var(--text-link, var(--text-subtle))", fontSize: "0.75rem" },
    quiet: { margin: "var(--space-2, 0.5rem) var(--space-3, 0.75rem)", color: "var(--text-subtle)", fontSize: "0.8125rem" },
    scope: { flex: "none", margin: 0, padding: "var(--space-1, 0.25rem) var(--space-3, 0.75rem)", borderTop: "1px solid var(--border-standard)", color: "var(--text-subtle)", fontSize: "0.75rem" },
    lookup: { display: "flex", gap: "var(--space-1, 0.25rem)", padding: "var(--space-2, 0.5rem) var(--space-3, 0.75rem) 0" },
    input: { flex: 1, minWidth: 0, font: "inherit", fontSize: "0.8125rem", padding: "0.25rem 0.5rem", borderRadius: 6, border: "1px solid var(--border-standard)", background: "transparent", color: "inherit" },
    plainButton: { font: "inherit", fontSize: "0.8125rem", padding: "0.25rem 0.5rem", borderRadius: 6, border: "1px solid var(--border-standard)", background: "transparent", color: "inherit", cursor: "pointer" },
    iconButton: { font: "inherit", fontSize: "1rem", lineHeight: 1, width: "1.75rem", height: "1.75rem", borderRadius: 6, border: "none", background: "transparent", color: "inherit", cursor: "pointer", flex: "none" },
    recentItem: { display: "flex", alignItems: "baseline", gap: "0.5rem", padding: "0.375rem var(--space-3, 0.75rem)" },
    recentKey: { font: "inherit", fontWeight: 600, fontSize: "0.8125rem", border: "none", background: "transparent", color: "var(--text-link, inherit)", cursor: "pointer", padding: 0, whiteSpace: "nowrap" },
    recentMeta: { flex: 1, minWidth: 0, color: "var(--text-subtle)", fontSize: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    linkButton: { font: "inherit", fontSize: "0.75rem", border: "none", background: "transparent", color: "var(--text-link, inherit)", cursor: "pointer", padding: 0, whiteSpace: "nowrap" },
    threadBody: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" },
    fallback: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.75rem", padding: "2rem", textAlign: "center" },
    anchorButton: { display: "inline-block", padding: "0.375rem 0.875rem", borderRadius: 8, border: "1px solid var(--border-standard)", color: "inherit", textDecoration: "none", fontWeight: 600 },
    alert: { margin: "var(--space-1, 0.25rem) var(--space-3, 0.75rem)", color: "var(--text-danger)", fontSize: "0.75rem" },
  };

  function Button({ children, onClick, title, label, variant = "ghost", style }) {
    const Host = ui()?.Button;
    if (Host) return h(Host, { type: "button", size: "sm", variant, onClick, title, "aria-label": label }, children);
    return h("button", { type: "button", onClick, title, "aria-label": label, style: style ?? css.plainButton }, children);
  }

  function IconButton({ children, onClick, label }) {
    return h("button", { type: "button", onClick, title: label, "aria-label": label, style: css.iconButton }, children);
  }

  // -------------------------------------------------------------------------
  // Left: the website

  function WebArea() {
    const requested = useSyncExternalStore(view.requested.subscribe, view.requested.get, view.requested.get);
    if (!browserAvailable()) {
      return h("div", { style: css.fallback, role: "status" },
        h("p", { style: { margin: 0 } }, "This Buzz can't embed websites."),
        h("a", { href: linearUrl(requested) ?? HOME, target: "_blank", rel: "noopener noreferrer", style: css.anchorButton }, "Open Linear in your browser"));
    }
    return h(Guard, {
      fallback: h("div", { style: css.fallback, role: "alert" },
        h("p", { style: { margin: 0 } }, "Linear couldn't open here."),
        h("a", { href: linearUrl(requested) ?? HOME, target: "_blank", rel: "noopener noreferrer", style: css.anchorButton }, "Open Linear in your browser")),
    }, h(BrowserView, { url: requested, storage: STORAGE_NAME, label: "Linear", canResumeUrl }));
  }

  // -------------------------------------------------------------------------
  // Right: "In Buzz"

  function useRelaySession() {
    const fns = relayFns();
    const connection = useSyncExternalStore(fns.subscribe, fns.snapshot, fns.snapshot);
    const session = connection?.status === "ready" && connection.session ? connection.session : null;
    return { connection, session, scope: session ? (connection.scope ?? session.scope ?? null) : null };
  }

  function useProfiles(session, ids) {
    const profiles = session?.profiles;
    const subscribe = useCallback((listener) => (typeof profiles?.subscribe === "function" ? profiles.subscribe(listener) : () => {}), [profiles]);
    const snapshot = useCallback(() => (typeof profiles?.snapshot === "function" ? profiles.snapshot() : null), [profiles]);
    const map = useSyncExternalStore(subscribe, snapshot, snapshot);
    const wanted = ids.join(",");
    useEffect(() => {
      if (!wanted || typeof profiles?.ensure !== "function") return;
      Promise.resolve(profiles.ensure(wanted.split(","), "background")).catch(() => {});
    }, [profiles, wanted]);
    return map instanceof Map ? map : new Map();
  }

  function Avatar({ session, profile, authorId, channelId }) {
    const [broken, setBroken] = useState(false);
    let src = null;
    const picture = profile?.picture;
    if (picture && !broken) {
      try {
        src = session?.media?.(picture, "small", channelId) ?? (/^https:\/\//.test(picture) ? picture : null);
      } catch {
        src = /^https:\/\//.test(picture) ? picture : null;
      }
    }
    const name = profile?.name || authorId || "?";
    if (src) return h("img", { src, alt: "", style: css.avatar, onError: () => setBroken(true) });
    return h("span", { "aria-hidden": true, style: css.avatar }, name.replace(/^[^A-Za-z0-9]+/, "").slice(0, 1).toUpperCase() || "?");
  }

  function Highlighted({ text, keyName }) {
    const parts = String(text).split(new RegExp(`(${escapeRegExp(keyName)})`, "ig"));
    return h("p", { style: css.plain }, parts.map((part, index) =>
      part.toUpperCase() === keyName.toUpperCase() ? h("mark", { key: index, style: css.mark }, part) : part));
  }

  function MentionBody({ mention, session, scope, issueKey, profiles }) {
    const MessageBody = HostMessageBody();
    const plain = h(Highlighted, { text: mention.content.slice(0, 1200), keyName: issueKey ?? "" });
    if (!MessageBody || !session) return plain;
    return h(Guard, { fallback: plain }, h(MessageBody, {
      row: messageRow(mention),
      session,
      scope: scope ?? undefined,
      participantProfiles: profiles,
      lines: 4,
      media: (url, size, channel) => {
        try {
          return session.media?.(url, size, channel ?? mention.channelId);
        } catch {
          return undefined;
        }
      },
      onOpenLink: (url) => navigateTo(url) || false,
      canOpenLink: (url) => Boolean(linearUrl(url)),
    }));
  }

  function MentionRow({ mention, session, scope, issueKey, profiles, parent, replyCount, onOpen }) {
    const profile = profiles.get(mention.authorId);
    const name = profile?.name || `${mention.authorId?.slice(0, 8) ?? "Someone"}…`;
    const parentProfile = parent ? profiles.get(parent.pubkey) : null;
    function activate(event) {
      if (event.target instanceof Element && event.target.closest("a, button, input, textarea, [role='menu']")) return;
      onOpen(mention);
    }
    return h("div", {
      role: "button",
      tabIndex: 0,
      style: css.row,
      "data-linear-web-row": "",
      "aria-label": `${name}, ${relativeTime(mention.createdAt, relativeFormat())}. Open the thread`,
      onClick: activate,
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(mention);
        }
      },
    },
    mention.threadRootId
      ? h("span", { style: css.context },
        parent
          ? `↳ ${parentProfile?.name ?? "Thread"}: ${String(parent.content ?? "").replace(/\s+/g, " ").slice(0, 120)}`
          : "↳ Reply in a thread")
      : null,
    h("div", { style: css.rowInner },
      h(Avatar, { session, profile, authorId: mention.authorId, channelId: mention.channelId }),
      h("div", { style: css.body },
        h("div", { style: css.byline },
          h("span", { style: css.author }, name),
          h("time", { style: css.time, dateTime: new Date(mention.createdAt * 1000).toISOString(), title: new Date(mention.createdAt * 1000).toLocaleString() },
            relativeTime(mention.createdAt, relativeFormat()))),
        h(MentionBody, { mention, session, scope, issueKey, profiles }),
        replyCount ? h("span", { style: css.replies }, `${replyCount} ${replyCount === 1 ? "reply" : "replies"}`) : null)));
  }

  function useIssueMentions(session, issue, refresh) {
    const [state, setState] = useState({ status: "idle", events: [], channelsSearched: 0, truncated: false, error: "" });
    const key = issue?.key ?? "";
    const urls = (issue?.urls ?? []).join(" ");
    useEffect(() => {
      if (!session || !key) {
        setState({ status: "idle", events: [], channelsSearched: 0, truncated: false, error: "" });
        return;
      }
      const controller = new AbortController();
      setState((previous) => ({ ...previous, status: "loading", error: "" }));
      searchIssue(session, { key, urls: urls ? urls.split(" ") : [] }, controller.signal).then(
        (result) => !controller.signal.aborted && setState({ status: "ready", error: "", ...result }),
        (error) => !controller.signal.aborted && setState({ status: "error", events: [], channelsSearched: 0, truncated: false, error: error instanceof Error ? error.message : String(error) }),
      );
      return () => controller.abort();
    }, [session, key, urls, refresh]);
    return state;
  }

  function IssueView({ session, scope, issue, refresh, onOpen, onOpenReview }) {
    const version = useSyncExternalStore(recentVersion.subscribe, recentVersion.get, recentVersion.get);
    const search = useIssueMentions(session, issue, refresh);
    const entry = session ? recentFor(session) : null;
    const { mentions, reviews } = useMemo(() => {
      const byId = new Map();
      const reviewRows = [];
      const all = [...search.events, ...(entry ? entry.events.values() : [])];
      for (const event of all) {
        if (!event || typeof event.id !== "string") continue;
        if (event.kind === REVIEW_KIND) {
          const channelId = tagValue(event, "h");
          const tagged = tagsNamed(event, "r").some((tag) => issue.urls.includes(tag[1]) || parseIssueUrl(tag[1])?.key === issue.key);
          if (channelId && tagged && !reviewRows.some((row) => row.id === event.id)) {
            reviewRows.push({ id: event.id, channelId, title: tagValue(event, "subject") || String(event.content ?? "").split("\n")[0] || "Buzz review", createdAt: event.created_at });
          }
          continue;
        }
        if (!MESSAGE_KINDS.includes(event.kind) || byId.has(event.id) || !mentionsKey(event.content, issue.key)) continue;
        const mention = toMention(event);
        if (mention.channelId) byId.set(event.id, mention);
      }
      return { mentions: [...byId.values()], reviews: reviewRows };
    }, [search.events, version, issue.key, issue.urls.join(" ")]);

    const [context, setContext] = useState({ parents: new Map(), replyCounts: new Map() });
    const mentionIds = mentions.map((mention) => mention.id).sort().join(",");
    useEffect(() => {
      if (!session || !mentions.length) return;
      let live = true;
      const known = entry ? entry.events : new Map();
      readThreadContext(session, mentions, known).then(
        (next) => live && setContext(next),
        () => {},
      );
      return () => { live = false; };
    }, [session, mentionIds, refresh]);

    const authorIds = [...new Set([
      ...mentions.map((mention) => mention.authorId),
      ...[...context.parents.values()].map((event) => event.pubkey),
    ].filter((id) => typeof id === "string"))].sort();
    const profiles = useProfiles(session, authorIds);

    const groups = useMemo(() => {
      const map = new Map();
      for (const mention of mentions) {
        const list = map.get(mention.channelId) ?? [];
        list.push(mention);
        map.set(mention.channelId, list);
      }
      return [...map.entries()]
        .map(([channelId, list]) => ({ channelId, list: list.sort((a, b) => a.createdAt - b.createdAt), newest: Math.max(...list.map((item) => item.createdAt)) }))
        .sort((a, b) => b.newest - a.newest);
    }, [mentions]);

    const channelName = (id) => entry?.names.get(id) ?? session?.channels?.get?.(id)?.name ?? id.slice(0, 8);
    const parentOf = (mention) => (mention.threadRootId ? (context.parents.get(mention.threadRootId) ?? entry?.events.get(mention.threadRootId) ?? null) : null);

    const loading = search.status === "loading" && !mentions.length;
    return h(React.Fragment, null,
      h("div", { style: css.scroll, "aria-busy": search.status === "loading" || undefined },
        loading ? h("p", { role: "status", style: css.quiet }, "Looking in Buzz…") : null,
        search.status === "error" && !mentions.length ? h("p", { role: "status", style: css.quiet }, search.error || "Buzz couldn't search right now.") : null,
        search.status === "ready" && !mentions.length && !reviews.length ? h("p", { role: "status", style: css.quiet }, "Not mentioned in Buzz yet.") : null,
        reviews.length ? h("section", { style: css.group, "aria-label": "Reviews" },
          h("h3", { style: css.groupHeading }, "Reviews"),
          reviews.map((review) => h("div", { key: review.id, style: css.recentItem },
            h("button", { type: "button", style: css.recentKey, onClick: () => onOpenReview(review) }, review.title),
            h("span", { style: css.recentMeta }, `#${channelName(review.channelId)}`)))) : null,
        groups.map((group) => h("section", { key: group.channelId, style: css.group, "aria-label": `#${channelName(group.channelId)}` },
          h("h3", { style: css.groupHeading }, `# ${channelName(group.channelId)}`),
          group.list.map((mention) => h(MentionRow, {
            key: mention.id,
            mention,
            session,
            scope,
            issueKey: issue.key,
            profiles,
            parent: parentOf(mention),
            replyCount: mention.threadRootId ? 0 : (context.replyCounts.get(mention.id) ?? 0),
            onOpen: (target) => onOpen(target, channelName(target.channelId)),
          }))))),
      search.status === "ready" || search.channelsSearched
        ? h("p", { style: css.scope }, `Search scope · ${search.channelsSearched} ${search.channelsSearched === 1 ? "channel" : "channels"} searched${search.truncated ? " (most active)" : ""}`)
        : null);
  }

  function RecentView({ session, workspace, refresh, onLookup, onOpen }) {
    const version = useSyncExternalStore(recentVersion.subscribe, recentVersion.get, recentVersion.get);
    const [text, setText] = useState("");
    const [invalid, setInvalid] = useState(false);
    useEffect(() => {
      if (session) loadRecent(session, refresh > 0).catch(() => {});
    }, [session, refresh]);
    const entry = session ? recentFor(session) : null;
    const items = useMemo(() => {
      if (!entry) return [];
      const events = [...entry.events.values()].sort((a, b) => b.created_at - a.created_at);
      const prefixes = new Set();
      for (const event of events) for (const ref of issueRefs(event.content, null)) prefixes.add(ref.key.split("-")[0]);
      const byKey = new Map();
      for (const event of events) {
        for (const ref of issueRefs(event.content, prefixes)) {
          const item = byKey.get(ref.key) ?? { key: ref.key, url: null, workspace: null, count: 0, latest: null };
          item.count += 1;
          if (!item.url && ref.url) {
            item.url = ref.url;
            item.workspace = ref.workspace;
          }
          if (!item.latest) item.latest = toMention(event);
          byKey.set(ref.key, item);
        }
      }
      return [...byKey.values()].slice(0, 20);
    }, [entry, version]);
    function submit(event) {
      event.preventDefault();
      const found = parseLookup(text, workspace);
      setInvalid(!found);
      if (found) onLookup(found);
    }
    const Input = ui()?.Input;
    return h(React.Fragment, null,
      h("form", { style: css.lookup, onSubmit: submit, role: "search" },
        Input
          ? h("div", { style: { flex: 1, minWidth: 0 } }, h(Input, { value: text, onValueChange: (value) => { setText(value); setInvalid(false); }, placeholder: "ABC-123 or a Linear link", "aria-label": "Issue key" }))
          : h("input", { value: text, onChange: (event) => { setText(event.target.value); setInvalid(false); }, placeholder: "ABC-123 or a Linear link", "aria-label": "Issue key", style: css.input }),
        h("button", { type: "submit", style: css.plainButton }, "Look up")),
      invalid ? h("p", { role: "alert", style: css.alert }, "Enter an issue key like ABC-123 or a linear.app issue link.") : null,
      h("div", { style: css.scroll },
        h("h3", { style: css.groupHeading }, "Recently talked about in Buzz"),
        !session ? h("p", { style: css.quiet }, "Connect to a community to see Buzz mentions.") : null,
        session && entry?.status === "loading" && !items.length ? h("p", { role: "status", style: css.quiet }, "Looking in Buzz…") : null,
        session && entry?.status === "error" && !items.length ? h("p", { role: "status", style: css.quiet }, entry.error || "Buzz couldn't read recent messages.") : null,
        session && entry?.status === "ready" && !items.length ? h("p", { role: "status", style: css.quiet }, "No Linear issues mentioned recently.") : null,
        items.map((item) => h("div", { key: item.key, style: css.recentItem },
          h("button", {
            type: "button",
            style: css.recentKey,
            title: item.url || workspace ? "Show in the Linear view" : "Show its Buzz mentions",
            onClick: () => {
              const found = item.url ? parseIssueUrl(item.url) : parseLookup(item.key, workspace);
              if (found) onLookup(found);
            },
          }, item.key),
          h("span", { style: css.recentMeta }, `${item.count > 1 ? `${item.count} mentions · ` : ""}${item.latest ? relativeTime(item.latest.createdAt, relativeFormat()) : ""}${item.latest?.channelId && entry?.names.get(item.latest.channelId) ? ` · #${entry.names.get(item.latest.channelId)}` : ""}`),
          item.latest ? h("button", { type: "button", style: css.linkButton, onClick: () => onOpen(item.latest, entry?.names.get(item.latest.channelId) ?? "") }, "Thread") : null))),
      entry?.status === "ready"
        ? h("p", { style: css.scope }, `Search scope · ${entry.channels.length} ${entry.channels.length === 1 ? "channel" : "channels"} searched`)
        : null);
  }

  function ThreadView({ session, scope, open, onBack }) {
    const Thread = HostThread();
    const [error, setError] = useState("");
    async function openInBuzz() {
      setError(await openTarget(messageTarget(scope, open.mention)));
    }
    useEffect(() => {
      if (!Thread) void openInBuzz();
    }, []);
    return h(React.Fragment, null,
      h("div", { style: css.header },
        h(IconButton, { label: "Back to mentions", onClick: onBack }, "‹"),
        h("p", { style: css.title }, open.channelName ? `# ${open.channelName}` : "Thread"),
        h(Button, { onClick: openInBuzz, title: "Open this message in Buzz" }, "Open in Buzz")),
      error ? h("p", { role: "alert", style: css.alert }, error) : null,
      Thread
        ? h("div", { style: css.threadBody },
          h(Guard, { fallback: h("p", { style: css.quiet }, "Buzz couldn't show this thread here. Use Open in Buzz.") },
            h(Thread, {
              session,
              scope,
              channelId: open.mention.channelId,
              channelName: open.channelName || undefined,
              messageId: open.mention.threadRootId ?? open.mention.id,
            })))
        : h("p", { style: css.quiet }, "This Buzz can't show threads in a plugin; it opened the message instead."));
  }

  function Sidebar({ onCollapse }) {
    const { session, scope } = useRelaySession();
    const current = useSyncExternalStore(view.current.subscribe, view.current.get, view.current.get);
    const requested = useSyncExternalStore(view.requested.subscribe, view.requested.get, view.requested.get);
    const shownUrl = current ?? requested;
    const onScreen = parseIssueUrl(shownUrl);
    const workspace = workspaceOf(shownUrl);
    const [manual, setManual] = useState(null);
    const [open, setOpen] = useState(null);
    const [refresh, setRefresh] = useState(0);
    const [notice, setNotice] = useState("");

    // The issue on screen wins: once the view shows an issue, follow it.
    const onScreenKey = onScreen?.key ?? null;
    useEffect(() => {
      if (onScreenKey) {
        setManual(null);
        setOpen(null);
      }
    }, [onScreenKey]);

    // Live: new messages land in the shared window as they arrive.
    useEffect(() => {
      if (!session || typeof session.subscribeLive !== "function") return;
      const entry = recentFor(session);
      let stop = () => {};
      try {
        stop = session.subscribeLive((batch) => {
          let changed = false;
          for (const event of batch?.events ?? []) changed = remember(entry, event) || changed;
          if (changed) bumpRecent();
        }) ?? (() => {});
      } catch {
        stop = () => {};
      }
      return () => {
        try {
          stop();
        } catch {
          // Ignore.
        }
      };
    }, [session]);

    const issue = onScreen ?? manual;
    function lookup(found) {
      setOpen(null);
      if (found.url && browserAvailable() && navigateTo(found.url)) {
        setManual(found);
        return;
      }
      setManual(found);
    }
    async function openReview(review) {
      const navScope = navigationScope(scope);
      if (!navScope) return;
      setNotice(await openTarget({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews", params: { channel: review.channelId, review: review.id }, scope: navScope }));
    }

    const title = issue ? `${issue.key} · In Buzz` : "In Buzz";
    const hint = issue?.slug ? humanizeSlug(issue.slug) : "";
    if (open && session) {
      return h(ThreadView, { session, scope, open, onBack: () => setOpen(null) });
    }
    return h(React.Fragment, null,
      h("div", { style: css.header },
        manual && !onScreen ? h(IconButton, { label: "Back to recent issues", onClick: () => setManual(null) }, "‹") : null,
        h("h2", { style: css.title, title }, title),
        session ? h(IconButton, { label: "Refresh", onClick: () => setRefresh((n) => n + 1) }, "↻") : null,
        h(IconButton, { label: "Hide In Buzz", onClick: onCollapse }, "›")),
      hint ? h("p", { style: css.subtitle, title: hint }, hint) : null,
      notice ? h("p", { role: "alert", style: css.alert }, notice) : null,
      !session
        ? h("p", { style: css.quiet }, "Connect to a community to see Buzz mentions.")
        : issue
          ? h(IssueView, { key: issue.key, session, scope, issue, refresh, onOpen: (mention, channelName) => setOpen({ mention, channelName }), onOpenReview: openReview })
          : h(RecentView, { session, workspace, refresh, onLookup: lookup, onOpen: (mention, channelName) => setOpen({ mention, channelName }) }));
  }

  function ResizeHandle({ width, setWidth, commit }) {
    const drag = useRef(null);
    const remPx = () => {
      try {
        return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      } catch {
        return 16;
      }
    };
    return h("div", {
      role: "separator",
      tabIndex: 0,
      "aria-orientation": "vertical",
      "aria-label": "Resize In Buzz",
      "aria-valuemin": WIDTH_MIN,
      "aria-valuemax": WIDTH_MAX,
      "aria-valuenow": width,
      style: css.handle,
      onPointerDown: (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        drag.current = { x: event.clientX, width, rem: remPx() };
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Capture is a nicety.
        }
      },
      onPointerMove: (event) => {
        if (!drag.current) return;
        setWidth(clampWidth(drag.current.width + (drag.current.x - event.clientX) / drag.current.rem));
      },
      onPointerUp: () => {
        if (!drag.current) return;
        drag.current = null;
        commit();
      },
      onPointerCancel: () => {
        drag.current = null;
        commit();
      },
      onKeyDown: (event) => {
        const step = event.shiftKey ? 2 : 0.5;
        let next = null;
        if (event.key === "ArrowLeft") next = width + step;
        else if (event.key === "ArrowRight") next = width - step;
        else if (event.key === "Home") next = WIDTH_MAX;
        else if (event.key === "End") next = WIDTH_MIN;
        if (next === null) return;
        event.preventDefault();
        setWidth(clampWidth(next));
        commit(clampWidth(next));
      },
    });
  }

  function LinearPage({ navigation }) {
    const [sidebar, setSidebar] = useState(readSidebar);
    const latest = useRef(sidebar);
    latest.current = sidebar;
    function save(next) {
      writeStorage(SIDEBAR_KEY, JSON.stringify(next));
    }
    const setWidth = (width) => setSidebar((previous) => ({ ...previous, width }));
    const commit = (width) => save({ ...latest.current, ...(width !== undefined ? { width } : {}) });
    const toggle = (openState) => setSidebar((previous) => {
      const next = { ...previous, open: openState };
      save(next);
      return next;
    });

    // A plugin link may carry a linear.app URL for the view to show.
    const target = navigation?.target;
    useEffect(() => {
      const params = target?.kind === "plugin" ? target.params : target?.kind === "page" ? target.route?.params : null;
      const url = params && typeof params === "object" ? linearUrl(params.url) : null;
      if (url) navigateTo(url);
    }, [navigation?.entryId]);

    // data-el-linear-web scopes the shared EL UX rules (focus ring, notices, outline buttons, badges).
    return h("div", { style: css.page, "data-linear-web": "", "data-el-linear-web": "" },
      h("style", null, BUZZ_COMPONENT_CSS),
      h("div", { style: css.left }, h(WebArea)),
      sidebar.open
        ? h(React.Fragment, null,
          h(ResizeHandle, { width: sidebar.width, setWidth, commit }),
          h("aside", { style: { ...css.aside, width: `${sidebar.width}rem` }, "aria-label": "In Buzz" },
            h(Guard, { fallback: h("p", { style: css.quiet }, "In Buzz is unavailable right now.") },
              h(Sidebar, { onCollapse: () => toggle(false) }))))
        : h("div", { style: css.rail },
          h(IconButton, { label: "Show In Buzz", onClick: () => toggle(true) }, "‹")));
  }

  ctx.pages.register({
    id: PAGE_ID,
    title: "Linear (web)",
    primary: true,
    layout: "workspace",
    icon: ICON,
    route: {
      version: 1,
      validate: (params) => Boolean(params && typeof params === "object" && !Array.isArray(params) && linearUrl(params.url)),
    },
    component: LinearPage,
  });
}
