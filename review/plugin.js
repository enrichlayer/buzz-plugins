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
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.review", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// Buzz-native and mirrored MR/PR/JJ reviews for stock Buzz 1.0.
// The signed event contract follows Buzz's review-workspace and
// review-bundle contracts. Git/JJ only read an explicitly named local checkout;
// this plugin never fetches, moves refs, merges or publishes source code.

// BEGIN generated shared/visual-review
var VisualReview = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // shared/visual-review/index.js
  var index_exports = {};
  __export(index_exports, {
    DISPOSITIONS: () => DISPOSITIONS,
    FRAME_COMMENT_LABEL: () => FRAME_COMMENT_LABEL,
    FRAME_DECISIONS: () => FRAME_DECISIONS,
    MAX_DOCUMENT_BYTES: () => MAX_DOCUMENT_BYTES,
    MAX_MECHANICS: () => MAX_MECHANICS,
    MAX_SHOTS: () => MAX_SHOTS,
    PIN_KINDS: () => PIN_KINDS,
    REVIEW_PROTOCOL: () => REVIEW_PROTOCOL,
    VISUAL_FEEDBACK: () => VISUAL_FEEDBACK,
    VISUAL_REVIEW_FILE: () => VISUAL_REVIEW_FILE,
    VISUAL_REVIEW_KIND: () => VISUAL_REVIEW_KIND,
    VISUAL_REVIEW_LABEL: () => VISUAL_REVIEW_LABEL,
    cleanFrame: () => cleanFrame,
    createVisualReview: () => createVisualReview,
    emptyVisualFeedback: () => emptyVisualFeedback,
    feedbackInThread: () => feedbackInThread,
    findingKey: () => findingKey,
    frameAnchorFromEvent: () => frameAnchorFromEvent,
    frameAnchorTags: () => frameAnchorTags,
    frameDecisionContent: () => frameDecisionContent,
    frameDecisions: () => frameDecisions,
    frameKey: () => frameKey,
    frameRejectionNotice: () => frameRejectionNotice,
    frameRollup: () => frameRollup,
    frameTitle: () => frameTitle,
    imetaAttachments: () => imetaAttachments,
    parseVisualFeedbackEvent: () => parseVisualFeedbackEvent,
    parseVisualReviewDocument: () => parseVisualReviewDocument,
    readVisualReviewDocument: () => readVisualReviewDocument,
    resolveFrame: () => resolveFrame,
    sameFrame: () => sameFrame,
    selectVisualReview: () => selectVisualReview,
    validDeferral: () => validDeferral,
    verdictText: () => verdictText,
    visualFeedbackInput: () => visualFeedbackInput,
    visualReviewFreshness: () => visualReviewFreshness,
    visualReviewMessage: () => visualReviewMessage,
    visualReviewMessages: () => visualReviewMessages,
    visualReviewSigners: () => visualReviewSigners,
    visualReviewState: () => visualReviewState,
    visualReviewStyles: () => visualReviewStyles
  });

  // shared/visual-review/protocol.js
  var REVIEW_PROTOCOL = "enrichlayer.review.v2";
  var VISUAL_REVIEW_LABEL = "visual-review";
  var VISUAL_REVIEW_KIND = "enrichlayer.visual-review";
  var VISUAL_REVIEW_FILE = "visual-review.json";
  var FRAME_COMMENT_LABEL = "frame-comment";
  var FRAME_DECISIONS = Object.freeze(["accept", "reject"]);
  var MAX_DOCUMENT_BYTES = 1024 * 1024;
  var MAX_SHOTS = 200;
  var MAX_MECHANICS = 500;
  var MAX_ATTACHMENTS = 512;
  var MAX_TEXT = 4e3;
  var MAX_SUMMARY = 2e4;
  var MAX_LIST = 50;
  var MAX_FINDINGS = 100;
  var HEX64 = /^[0-9a-f]{64}$/i;
  var COMMIT = /^[0-9a-f]{40,64}$/i;
  var VERDICTS = /* @__PURE__ */ new Set(["APPROVE", "NEEDS_WORK", "BLOCKER"]);
  var DELTA_CLASSES = /* @__PURE__ */ new Set(["exact-match", "noise-candidate", "changed", "unknown"]);
  var SEVERITIES = /* @__PURE__ */ new Set(["blocker", "nit", "question"]);
  var VIEWPORT = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/;
  var CONTROL = /[\u0000-\u001f\u007f]/;
  var tagsNamed = (event, name) => (Array.isArray(event?.tags) ? event.tags : []).filter((tag) => Array.isArray(tag) && tag[0] === name);
  var firstTag = (event, name) => tagsNamed(event, name)[0]?.[1] ?? null;
  var labels = (event) => tagsNamed(event, "t").map((tag) => tag[1]);
  var later = (a, b) => a.createdAt > b.createdAt || a.createdAt === b.createdAt && a.id > b.id;
  var Unreadable = class extends Error {
  };
  var fail = (message) => {
    throw new Unreadable(message);
  };
  var isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  function text(value, maximum, name, { optional = false, empty = false } = {}) {
    if (value == null && optional) return null;
    if (typeof value !== "string" || value.length > maximum || !empty && !value.trim()) fail(`${name} is missing or too long`);
    return value;
  }
  function textList(value, maximum, name) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > maximum) fail(`${name} is not a bounded list`);
    return value.map((entry) => text(entry, MAX_TEXT, name));
  }
  function cleanFrame(frame) {
    const route = frame?.route;
    const viewport = frame?.viewport;
    const sha256 = typeof frame?.sha256 === "string" ? frame.sha256.toLowerCase() : "";
    if (typeof route !== "string" || !route.trim() || route.length > 2048 || CONTROL.test(route) || typeof viewport !== "string" || !VIEWPORT.test(viewport) || !HEX64.test(sha256)) return null;
    return { route, viewport, sha256 };
  }
  var frameKey = (frame) => JSON.stringify([frame.route, frame.viewport, frame.sha256]);
  var frameTitle = (frame) => `${frame.route} · ${frame.viewport}`;
  var sameFrame = (a, b) => Boolean(a && b) && a.route === b.route && a.viewport === b.viewport && a.sha256 === b.sha256;
  function frameAnchorFromEvent(event) {
    const tag = tagsNamed(event, "frame")[0];
    return tag ? cleanFrame({ route: tag[1], viewport: tag[2], sha256: tag[3] }) : null;
  }
  function frameAnchorTags(frame) {
    const clean = cleanFrame(frame);
    if (!clean) throw new Error("This frame anchor is invalid.");
    return [["t", FRAME_COMMENT_LABEL], ["frame", clean.route, clean.viewport, clean.sha256]];
  }
  function frameDecisionContent(frame, decision, note = "") {
    const title = frameTitle(frame);
    if (decision === "accept") return `Accepted the ${title} frame.`;
    if (decision !== "reject") throw new Error("Unknown frame decision.");
    const detail = String(note ?? "").trim();
    return detail ? `Rejected the ${title} frame: ${detail}` : `Rejected the ${title} frame.`;
  }
  function frameFile(value, name) {
    if (!isObject(value)) fail(`${name} frame is missing`);
    const file = value.file;
    if (typeof file !== "string" || !file || file.length > 255 || /[/\\]/.test(file) || CONTROL.test(file)) fail(`${name} frame names no attachment`);
    if (!HEX64.test(value.sha256 ?? "")) fail(`${name} frame has no SHA-256`);
    const size = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e5 ? n : null;
    return { file, sha256: value.sha256.toLowerCase(), width: size(value.width), height: size(value.height) };
  }
  function shortStrings(value, keys) {
    if (!isObject(value)) return null;
    const out = {};
    for (const key of keys) {
      if (typeof value[key] === "string" && value[key].trim() && value[key].length <= 1e3) out[key] = value[key];
    }
    return out;
  }
  function validFindingRegion(region, frame) {
    return region && frame.width && frame.height && [region.x, region.y, region.width, region.height].every(Number.isFinite) && region.x >= 0 && region.y >= 0 && region.width > 0 && region.height > 0 && region.x + region.width <= frame.width && region.y + region.height <= frame.height;
  }
  function parseShot(value) {
    if (!isObject(value)) fail("a shot is not an object");
    const route = text(value.route, 2048, "route");
    const viewport = text(value.viewport, 64, "viewport");
    const after = frameFile(value.after, "after");
    if (!cleanFrame({ route, viewport, sha256: after.sha256 })) fail("a shot has an invalid route or viewport");
    let baselineReplanned = null;
    if (value.baselineReplanned != null) {
      if (!isObject(value.baselineReplanned)) fail("baselineReplanned is not an object");
      const replanned = shortStrings(value.baselineReplanned, ["label", "verdict", "reason", "shotId"]);
      replanned.decision = shortStrings(value.baselineReplanned.decision, ["decision", "mode", "reason"]);
      if (!replanned.label) fail("baselineReplanned has no label");
      baselineReplanned = replanned;
    }
    const before = baselineReplanned || value.before == null ? null : frameFile(value.before, "before");
    const findings = value.findings == null ? [] : value.findings;
    if (!Array.isArray(findings) || findings.length > MAX_FINDINGS) fail("findings is not a bounded list");
    const ratio = value.deltaRatio;
    return {
      route,
      viewport,
      before,
      after,
      ...typeof value.shotId === "string" && value.shotId.trim() && value.shotId.length <= 300 ? { shotId: value.shotId } : {},
      frame: { route, viewport, sha256: after.sha256 },
      deltaClass: DELTA_CLASSES.has(value.deltaClass) ? value.deltaClass : "unknown",
      deltaRatio: typeof ratio === "number" && Number.isFinite(ratio) && ratio >= 0 && ratio <= 1 ? ratio : null,
      reviewVerdict: VERDICTS.has(value.reviewVerdict) ? value.reviewVerdict : null,
      reasons: textList(value.reasons, MAX_LIST, "reasons"),
      findings: findings.map((finding) => {
        if (!isObject(finding) || !SEVERITIES.has(finding.severity)) fail("a finding has no known severity");
        return {
          description: text(finding.description, MAX_TEXT, "finding description"),
          dimension: text(finding.dimension, 200, "finding dimension", { optional: true }),
          severity: finding.severity,
          ...validFindingRegion(finding.region, after) ? { region: {
            x: finding.region.x,
            y: finding.region.y,
            width: finding.region.width,
            height: finding.region.height
          } } : {}
        };
      }),
      baselineReplanned,
      baselineDecision: value.baselineDecision == null ? null : shortStrings(value.baselineDecision, ["label", "decision", "reason"])
    };
  }
  function parseSupporting(value) {
    if (!value || !isObject(value)) return null;
    const list = (array, parse) => Array.isArray(array) ? array.slice(0, 200).flatMap((entry) => {
      try {
        return isObject(entry) ? [parse(entry)] : [];
      } catch (error) {
        if (error instanceof Unreadable) return [];
        throw error;
      }
    }) : [];
    const counts = (entry, keys) => Object.fromEntries(keys.filter((k) => Number.isSafeInteger(entry[k]) && entry[k] >= 0).map((k) => [k, entry[k]]));
    const result = {
      composites: list(value.composites, (entry) => ({ title: text(entry.title, 500, "composite"), image: frameFile(entry.image, "composite") })),
      motion: list(value.motion, (entry) => ({
        title: text(entry.title, 500, "recording"),
        video: frameFile(entry.video, "video"),
        ...entry.poster ? { poster: frameFile(entry.poster, "poster") } : {},
        ...counts(entry, ["durationMs"])
      })),
      qa: { ...shortStrings(value.qa, ["status"]), actions: list(value.qa?.actions, (entry) => shortStrings(entry, ["workflow", "viewport", "routePath", "state", "kind", "status", "error"])) },
      improveRun: {
        rounds: list(value.improveRun?.rounds, (entry) => ({
          ...shortStrings(entry, ["agent", "overallVerdict"]),
          ...counts(entry, ["round", "shotCount", "actionableFindingCount", "waivedFindingCount", "qaActionCount"])
        })),
        diffScopeNotes: Array.isArray(value.improveRun?.diffScopeNotes) ? value.improveRun.diffScopeNotes.filter((s) => typeof s === "string" && s.length <= 4e3).slice(0, 200) : []
      },
      existingFeedback: isObject(value.existingFeedback) ? {
        ...shortStrings(value.existingFeedback, ["verdict", "summary"]),
        ...counts(value.existingFeedback, ["pinCount", "findingResponseCount"]),
        pins: list(value.existingFeedback.pins, (p) => ({
          ...shortStrings(p, ["shotId", "route", "kind"]),
          comment: text(p.comment, MAX_TEXT, "pin comment"),
          ...Number.isFinite(p.region?.x) && Number.isFinite(p.region?.y) ? { region: { x: p.region.x, y: p.region.y } } : {}
        })),
        findingResponses: list(value.existingFeedback.findingResponses, (f) => ({
          ...shortStrings(f, ["shotId", "disposition"]),
          ...counts(f, ["findingIndex"]),
          note: text(f.note, MAX_TEXT, "note", { optional: true }),
          question: text(f.question, MAX_TEXT, "question", { optional: true })
        }))
      } : null
    };
    return result;
  }
  function parseVisualReviewDocument(value) {
    try {
      if (typeof value === "string") {
        if (value.length > MAX_DOCUMENT_BYTES) fail("the record is too large");
        try {
          value = JSON.parse(value);
        } catch {
          fail("the record is not JSON");
        }
      }
      if (!isObject(value) || value.version !== 1 || value.kind !== VISUAL_REVIEW_KIND) fail("the record is not a version 1 visual review");
      if (!isObject(value.change) || !COMMIT.test(value.change.commit ?? "")) fail("the record names no captured commit");
      const change = value.change;
      if (!Array.isArray(value.shots) || value.shots.length > MAX_SHOTS) fail("the record has no bounded shot list");
      const mechanics = value.mechanics == null ? [] : value.mechanics;
      if (!Array.isArray(mechanics) || mechanics.length > MAX_MECHANICS) fail("mechanics is not a bounded list");
      let rejection = null;
      if (value.rejection != null) {
        if (!isObject(value.rejection) || !["source", "tooling"].includes(value.rejection.cause)) fail("the rejection has no known cause");
        rejection = { cause: value.rejection.cause, line: text(value.rejection.line, MAX_TEXT, "rejection line") };
      }
      const shots = [];
      let skippedShots = 0;
      for (const shot of value.shots) {
        try {
          shots.push(parseShot(shot));
        } catch (error) {
          if (!(error instanceof Unreadable)) throw error;
          skippedShots += 1;
        }
      }
      return {
        ok: true,
        document: {
          change: {
            commit: change.commit.toLowerCase(),
            diffIdentity: /^(?:[0-9a-f]{64}|empty)$/.test(change.diffIdentity ?? "") ? change.diffIdentity : null,
            issue: typeof change.issue === "string" && /^[A-Z][A-Z0-9]{0,15}-\d{1,9}$/.test(change.issue) ? change.issue : null,
            mr: Number.isSafeInteger(change.mr) && change.mr > 0 ? change.mr : null,
            jjChange: typeof change.jjChange === "string" && /^[a-z0-9]{1,128}$/i.test(change.jjChange) ? change.jjChange : null
          },
          verdict: VERDICTS.has(value.verdict) ? value.verdict : null,
          summary: value.summary == null ? "" : text(value.summary, MAX_SUMMARY, "summary", { empty: true }),
          rejection,
          blockedStages: textList(value.blockedStages, MAX_LIST, "blocked stages"),
          shots,
          skippedShots,
          ...value.supporting ? { supporting: parseSupporting(value.supporting) } : {},
          mechanics: mechanics.map((entry) => {
            if (!isObject(entry) || !Number.isSafeInteger(entry.count) || entry.count < 0) fail("a mechanics row is malformed");
            return { frame: text(entry.frame, 300, "mechanics frame"), code: text(entry.code, 200, "mechanics code"), count: entry.count };
          })
        }
      };
    } catch (error) {
      if (error instanceof Unreadable) return { ok: false, reason: error.message };
      throw error;
    }
  }
  function basename(url) {
    try {
      return decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    } catch {
      return "";
    }
  }
  function imetaAttachments(event) {
    const entries = tagsNamed(event, "imeta").slice(0, MAX_ATTACHMENTS).map((tag) => {
      const fields = {};
      for (const part of tag.slice(1)) {
        if (typeof part !== "string") continue;
        const space = part.indexOf(" ");
        if (space > 0 && !(part.slice(0, space) in fields)) fields[part.slice(0, space)] = part.slice(space + 1);
      }
      return fields;
    });
    return entries.filter((fields) => typeof fields.url === "string" && fields.url && fields.url.length <= 16384).map((fields) => ({
      url: fields.url,
      name: fields.filename || basename(fields.url),
      mime: fields.m ?? null,
      sha256: HEX64.test(fields.x ?? "") ? fields.x.toLowerCase() : null,
      declaredSha256: fields.x ?? null
    }));
  }
  function resolveFrame(attachments, frame) {
    if (!frame) return { status: "absent" };
    const named = attachments.filter((file) => file.name === frame.file);
    const urls = new Set(named.map((file) => file.url));
    if (!named.length) return { status: "unavailable", reason: "the attachment is missing" };
    if (urls.size > 1) return { status: "unavailable", reason: "more than one attachment has this name" };
    if (named.some((file) => file.declaredSha256 != null && file.sha256 !== frame.sha256)) {
      return { status: "unavailable", reason: "the attachment digest does not match the record" };
    }
    return { status: "available", url: named[0].url };
  }
  function visualReviewMessage(event, review) {
    if (event?.kind !== 9 || !HEX64.test(event.id ?? "") || !HEX64.test(event.pubkey ?? "") || !Number.isSafeInteger(event.created_at)) return null;
    const tags2 = labels(event);
    const channels = tagsNamed(event, "h");
    const commit = firstTag(event, "c");
    if (!tags2.includes(REVIEW_PROTOCOL) || !tags2.includes(VISUAL_REVIEW_LABEL) || channels.length !== 1 || channels[0][1] !== review.channelId || !tagsNamed(event, "e").some((tag) => tag[1] === review.id && tag[3] === "review") || !COMMIT.test(commit ?? "")) return null;
    if (review.repoAddress && firstTag(event, "a") !== review.repoAddress) return null;
    const attachments = imetaAttachments(event);
    const documents = attachments.filter((file) => file.name === VISUAL_REVIEW_FILE);
    return {
      id: event.id.toLowerCase(),
      event,
      signer: event.pubkey.toLowerCase(),
      createdAt: event.created_at,
      commit: commit.toLowerCase(),
      attachments,
      document: new Set(documents.map((file) => file.url)).size === 1 ? documents[0] : null
    };
  }
  function visualReviewSigners(review, servicePubkeys = []) {
    return new Set([review.author, review.changeAuthor, review.owner, ...servicePubkeys].filter((key) => typeof key === "string" && HEX64.test(key)).map((key) => key.toLowerCase()));
  }
  function visualReviewMessages(events, review, signers) {
    const unique = /* @__PURE__ */ new Map();
    for (const event of events ?? []) {
      const message = visualReviewMessage(event, review);
      if (message && signers.has(message.signer)) unique.set(message.id, message);
    }
    return [...unique.values()];
  }
  function selectVisualReview(messages, commit) {
    const head = String(commit ?? "").toLowerCase();
    const latest = (rows) => rows.reduce((best, row) => !best || later(row, best) ? row : best, null);
    const current = latest(messages.filter((message) => message.commit === head));
    if (current) return { message: current, atHead: true };
    const older = latest(messages);
    return older ? { message: older, atHead: false } : null;
  }
  function visualReviewFreshness(selection, document, diffIdentity) {
    if (!selection) return null;
    if (selection.atHead) return "current";
    return document?.change.diffIdentity && !diffIdentity?.opaqueBinary && document.change.diffIdentity === diffIdentity?.diffHash ? "carried" : "stale";
  }
  function visualReviewState(selection, loaded, diffIdentity) {
    if (!selection) return { status: "none" };
    const base = { message: selection.message, commit: selection.message.commit };
    if (!selection.message.document) return { ...base, status: "unreadable", reason: `the message has no single ${VISUAL_REVIEW_FILE} attachment` };
    if (!loaded || loaded.status === "loading") return { ...base, status: "loading" };
    if (loaded.status === "error") return { ...base, status: "unreadable", reason: loaded.reason };
    const parsed = parseVisualReviewDocument(loaded.value);
    if (!parsed.ok) return { ...base, status: "unreadable", reason: parsed.reason };
    if (parsed.document.change.commit !== selection.message.commit) {
      return { ...base, status: "unreadable", reason: "the record names a different commit than its message" };
    }
    const attachments = selection.message.attachments;
    return {
      ...base,
      status: "ready",
      freshness: visualReviewFreshness(selection, parsed.document, diffIdentity),
      document: parsed.document,
      shots: parsed.document.shots.map((shot) => ({
        ...shot,
        beforeMedia: resolveFrame(attachments, shot.before),
        afterMedia: resolveFrame(attachments, shot.after)
      }))
    };
  }
  function frameDecisions(comments, { actors, commit, initialCommit = null, diffIdentity = null }) {
    const byFrame = /* @__PURE__ */ new Map();
    for (const comment of comments ?? []) {
      const frame = comment.anchor?.frame;
      if (!frame || !FRAME_DECISIONS.includes(comment.frameDecision) || comment.replyTo || comment.action) continue;
      const author = String(comment.author ?? "").toLowerCase();
      if (!actors.has(author)) continue;
      const at = comment.commit ?? initialCommit;
      const carried = at !== commit && Boolean(diffIdentity?.diffHash && !diffIdentity.opaqueBinary && firstTag(comment.event, "diff-epoch") === diffIdentity.diffHash);
      if (at !== commit && !carried) continue;
      const key = frameKey(frame);
      const reviewers = byFrame.get(key) ?? /* @__PURE__ */ new Map();
      const previous = reviewers.get(author);
      if (!previous || later(comment, previous)) reviewers.set(author, { ...comment, carried });
      byFrame.set(key, reviewers);
    }
    return byFrame;
  }
  function frameRollup(shots, decisions, viewer) {
    const me = String(viewer ?? "").toLowerCase();
    const byFrame = /* @__PURE__ */ new Map();
    const totals = { frames: 0, accepted: 0, rejected: 0, pending: 0, mine: { accepted: 0, rejected: 0 } };
    for (const shot of shots ?? []) {
      const key = frameKey(shot.frame);
      if (byFrame.has(key)) continue;
      const reviewers = [...decisions?.get(key)?.values() ?? []];
      const accepted = reviewers.filter((entry) => entry.frameDecision === "accept").length;
      const rejected = reviewers.length - accepted;
      const mine = decisions?.get(key)?.get(me)?.frameDecision ?? null;
      const state = rejected ? "rejected" : accepted ? "accepted" : "pending";
      byFrame.set(key, { state, accepted, rejected, mine });
      totals.frames += 1;
      totals[state] += 1;
      if (mine === "accept") totals.mine.accepted += 1;
      if (mine === "reject") totals.mine.rejected += 1;
    }
    return { ...totals, byFrame };
  }
  function frameRejectionNotice(rollup) {
    const count = rollup?.mine?.rejected ?? 0;
    if (!count) return null;
    return count === 1 ? "You rejected 1 frame. Request changes, or accept the frame to withdraw the rejection." : `You rejected ${count} frames. Request changes, or accept the frames to withdraw the rejections.`;
  }

  // shared/visual-review/feedback.js
  var VISUAL_FEEDBACK = "visual-feedback";
  var FEEDBACK_KIND = "enrichlayer.visual-feedback";
  var VERDICTS2 = ["comment", "approve", "request-changes"];
  var DISPOSITIONS = Object.freeze({ agree: "Fix this", dismiss: "Not an issue", override: "Defer to issue", elaborate: "Needs clarification" });
  var PIN_KINDS = Object.freeze(["fix", "question", "praise"]);
  var ID = /^[a-f0-9]{64}$/;
  var actions = ["draft", "submit"];
  var tags = (event, key, marker) => event.tags.filter((t) => Array.isArray(t) && t[0] === key && (!marker || t[3] === marker));
  var exact = (event, key, expected, marker) => {
    const matches = tags(event, key, marker);
    return matches.length === 1 && matches[0][1] === expected;
  };
  var check = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  var shortText = (value, max) => typeof value === "string" && value.length <= max;
  var unit = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
  var emptyVisualFeedback = () => ({ version: 1, kind: FEEDBACK_KIND, verdict: "comment", summary: "", pins: [], findingResponses: [] });
  var findingKey = (frame, index) => JSON.stringify([frameKey(frame), index]);
  function validDeferral(note) {
    return shortText(note, 4e3) && /\b[A-Z][A-Z0-9]+-\d+\b/.test(note) && note.replace(/\b[A-Z][A-Z0-9]+-\d+\b/g, "").replace(/^[-—:\s]+/, "").trim().length >= 5;
  }
  function validateFeedback(value, document) {
    check(value?.version === 1 && value.kind === FEEDBACK_KIND && VERDICTS2.includes(value.verdict) && shortText(value.summary, 4e3), "Invalid feedback summary or verdict.");
    check(Array.isArray(value.pins) && value.pins.length <= 200 && Array.isArray(value.findingResponses) && value.findingResponses.length <= 500, "Too many feedback entries.");
    const shots = /* @__PURE__ */ new Map();
    const shotIds = /* @__PURE__ */ new Set(), repeatedIds = /* @__PURE__ */ new Set();
    for (const shot of document.shots) {
      const key = frameKey(shot.frame);
      shots.set(key, shots.has(key) ? null : shot);
      if (shot.shotId && shotIds.has(shot.shotId)) repeatedIds.add(shot.shotId);
      if (shot.shotId) shotIds.add(shot.shotId);
    }
    function anchor(entry) {
      const frame = cleanFrame(entry?.frame);
      const shot = frame && shots.get(frameKey(frame));
      check(shot && !repeatedIds.has(shot.shotId) && (entry.shotId === void 0 || entry.shotId === shot.shotId), "Feedback does not match a unique captured frame.");
      return { shot, fields: { ...shot.shotId ? { shotId: shot.shotId } : {}, frame } };
    }
    const pinIds = /* @__PURE__ */ new Set();
    const pins = value.pins.map((pin) => {
      const { fields } = anchor(pin);
      check(
        typeof pin.id === "string" && /^[\w.-]{1,128}$/.test(pin.id) && !pinIds.has(pin.id) && PIN_KINDS.includes(pin.kind) && shortText(pin.comment, 4e3) && pin.comment.trim() && unit(pin.region?.x) && unit(pin.region?.y),
        "A pin needs a unique ID, a position on the image, and a comment."
      );
      pinIds.add(pin.id);
      return { ...fields, id: pin.id, kind: pin.kind, comment: pin.comment.trim(), region: { x: pin.region.x, y: pin.region.y } };
    });
    const answerIds = /* @__PURE__ */ new Set();
    const findingResponses = value.findingResponses.map((entry) => {
      const { shot, fields } = anchor(entry);
      const key = findingKey(shot.frame, entry.findingIndex);
      check(Number.isInteger(entry.findingIndex) && entry.findingIndex >= 0 && entry.findingIndex < shot.findings.length && !answerIds.has(key) && Object.hasOwn(DISPOSITIONS, entry.disposition) && (entry.note === void 0 || shortText(entry.note, 4e3)), "Invalid or duplicate finding response.");
      check(entry.disposition !== "override" || validDeferral(entry.note), "Deferral needs a Linear issue and rationale.");
      answerIds.add(key);
      return { ...fields, findingIndex: entry.findingIndex, disposition: entry.disposition, ...entry.note?.trim() ? { note: entry.note.trim() } : {} };
    });
    return { version: 1, kind: FEEDBACK_KIND, verdict: value.verdict, summary: value.summary.trim(), pins, findingResponses };
  }
  function visualFeedbackInput(context, signer, action, value) {
    const { review, run, document, actors } = context;
    check(ID.test(review.id) && ID.test(run.id) && review.commit === run.commit && run.commit === document.change.commit && actors.has(signer) && actions.includes(action), "Only an authorized reviewer of this exact captured head can save feedback.");
    const feedback = validateFeedback(value, document);
    const content = JSON.stringify(feedback);
    check(new TextEncoder().encode(content).length <= 6e4, "Feedback exceeds the Buzz message size. Shorten the notes.");
    return { kind: 9, tags: [
      ["h", review.channelId],
      ["e", review.id, "", "review"],
      ["e", run.id, "", "visual-run"],
      ["a", review.repoAddress],
      ["c", review.commit],
      ["t", REVIEW_PROTOCOL],
      ["t", VISUAL_FEEDBACK],
      ["feedback-action", action]
    ], content };
  }
  function feedbackInThread(event, threadId) {
    return ID.test(threadId) && exact(event, "e", threadId, "root") && exact(event, "e", threadId, "reply");
  }
  function parseVisualFeedbackEvent(event, context) {
    const { review, run, threadId } = context;
    if (event?.kind !== 9 || !ID.test(event.id) || !ID.test(event.pubkey) || !Number.isSafeInteger(event.created_at) || !Array.isArray(event.tags) || !shortText(event.content, 6e4) || event.pending || event.delivery && !["seen", "accepted"].includes(event.delivery) || event.audience === "agents" || tags(event, "audience").some((t) => t[1] === "agents") || !exact(event, "h", review.channelId) || !exact(event, "a", review.repoAddress) || !exact(event, "c", review.commit) || !exact(event, "e", review.id, "review") || !exact(event, "e", run.id, "visual-run") || threadId && !feedbackInThread(event, threadId)) return null;
    const roles = tags(event, "t").map((t) => t[1]);
    const action = tags(event, "feedback-action")[0]?.[1];
    if (roles.length !== 2 || !roles.includes(REVIEW_PROTOCOL) || !roles.includes(VISUAL_FEEDBACK) || !exact(event, "feedback-action", action)) return null;
    try {
      const input = visualFeedbackInput(context, event.pubkey, action, JSON.parse(event.content));
      return { id: event.id, signer: event.pubkey, createdAt: event.created_at, action, feedback: JSON.parse(input.content) };
    } catch {
      return null;
    }
  }

  // shared/visual-review/media.js
  async function readVisualReviewDocument(session, url, signal, {
    fetch: fetchImpl = globalThis.fetch,
    base = globalThis.window?.location?.href,
    limit = MAX_DOCUMENT_BYTES,
    expectedHash
  } = {}) {
    const src = session.media?.(url);
    if (!src || src === url) throw new Error("Expected a relay media URL");
    const media = new URL(src, base);
    const native = media.host === "localhost" && media.protocol === "buzz-media:" || media.origin === "http://buzz-media.localhost";
    const relay = media.origin === new URL(base).origin && /^\/api\/relay(?:\/[^/]+)?\/media$/.test(media.pathname) && media.searchParams.get("url") === url;
    if (!native && !relay || media.username || media.password) throw new Error("Expected Buzz media");
    const response = await fetchImpl(media.href, { signal, redirect: "error", credentials: "same-origin" });
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
      await response.body?.cancel();
      throw new Error("The visual review record could not be read");
    }
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new Error("The visual review record is too large");
      }
      chunks.push(value);
    }
    const body = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (expectedHash) {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
      if (Array.from(hash, (n) => n.toString(16).padStart(2, "0")).join("") !== expectedHash) {
        throw new Error("The visual review record differs from its signed attachment.");
      }
    }
    return new TextDecoder().decode(body);
  }

  // shared/visual-review/feedback-view.js
  function createFeedbackControls(React) {
    const { createElement: h, useEffect, useRef, useState } = React;
    const button = (label, onClick, props = {}) => h("button", { type: "button", "data-el-button": "outline", onClick, ...props }, label);
    function useFeedback(saved, onPublish, drafts, runId) {
      const draftKey = "visual-feedback/" + runId;
      const [local, setLocal] = useState(() => drafts?.get(draftKey) ?? null);
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");
      const pending = useRef(false);
      const value = local ?? saved?.feedback ?? emptyVisualFeedback();
      function edit(next) {
        setLocal(next);
        drafts?.set(draftKey, next);
        setMessage("");
      }
      async function persist(action) {
        if (pending.current || !onPublish) return;
        pending.current = true;
        setBusy(true);
        setMessage("");
        try {
          const id = await onPublish(action, value);
          if (!id) throw new Error("The feedback could not be queued. Your edits are available here.");
          setMessage(action === "submit" ? "Feedback queued for submission." : "Feedback draft queued.");
        } catch (error) {
          setMessage(error.message);
        } finally {
          pending.current = false;
          setBusy(false);
        }
      }
      useEffect(() => {
        if (local && saved && JSON.stringify(local) === JSON.stringify(saved.feedback)) {
          drafts?.delete(draftKey);
          setLocal(null);
        }
      }, [saved?.id, local, drafts, draftKey]);
      return { value, edit, persist, busy, local, message, saved };
    }
    function FindingCrop({ shot, finding, media }) {
      const [full, setFull] = useState(false);
      const region = finding.region;
      const width = shot.after.width, height = shot.after.height;
      const src = shot.afterMedia?.status === "available" && media(shot.afterMedia.url);
      if (!region || !width || !height || !src) return null;
      const { x, y, width: w, height: hgt } = region;
      const paddedW = Math.min(width, Math.max(w * 2, Math.min(160, width)));
      const paddedH = Math.min(height, Math.max(hgt * 2, Math.min(100, height)));
      const cw = full ? width : paddedW, ch = full ? height : paddedH;
      const left = full ? 0 : Math.max(0, Math.min(width - cw, x + w / 2 - cw / 2));
      const top = full ? 0 : Math.max(0, Math.min(height - ch, y + hgt / 2 - ch / 2));
      return h(
        "figure",
        { className: "el-finding-crop" },
        h(
          "div",
          { className: "el-crop-window", style: { aspectRatio: cw + "/" + ch } },
          h("img", { src, alt: full ? "Full frame with finding outlined" : "Crop around finding", loading: "lazy", style: {
            width: width / cw * 100 + "%",
            height: height / ch * 100 + "%",
            left: -left / cw * 100 + "%",
            top: -top / ch * 100 + "%"
          } }),
          h("span", { "aria-hidden": true, style: {
            left: (x - left) / cw * 100 + "%",
            top: (y - top) / ch * 100 + "%",
            width: w / cw * 100 + "%",
            height: hgt / ch * 100 + "%"
          } })
        ),
        button(full ? "Show finding crop" : "Show full frame", () => setFull(!full))
      );
    }
    function Finding({ finding, index, shot, controls, canEdit, media, answer }) {
      const [editing, setEditing] = useState(false);
      const [disposition, setDisposition] = useState("agree");
      const [note, setNote] = useState("");
      const [error, setError] = useState("");
      const id = React.useId();
      function save(remove) {
        if (!remove && disposition === "override" && !validDeferral(note)) {
          setError("Enter a Linear issue and a rationale of at least five characters.");
          return;
        }
        const key = findingKey(shot.frame, index);
        const next = controls.value.findingResponses.filter((f) => findingKey(f.frame, f.findingIndex) !== key);
        if (!remove) next.push({
          ...shot.shotId ? { shotId: shot.shotId } : {},
          frame: shot.frame,
          findingIndex: index,
          disposition,
          ...note.trim() ? { note: note.trim() } : {}
        });
        controls.edit({ ...controls.value, findingResponses: next });
        setEditing(false);
        setError("");
      }
      return h(
        "li",
        { "data-severity": finding.severity, "data-finding": "", "data-unanswered": !answer, tabIndex: -1 },
        h("strong", null, finding.severity[0].toUpperCase() + finding.severity.slice(1) + ": "),
        finding.description,
        finding.dimension && " (" + finding.dimension + ")",
        h(FindingCrop, { shot, finding, media }),
        answer && h("p", null, DISPOSITIONS[answer.disposition], answer.note && " · " + answer.note),
        canEdit && !editing && button(answer ? "Edit response" : "Respond to finding", () => {
          setDisposition(answer?.disposition ?? "agree");
          setNote(answer?.note ?? "");
          setError("");
          setEditing(true);
        }, { disabled: controls.busy }),
        canEdit && editing && h(
          "form",
          { className: "el-visual-form", onSubmit: (e) => {
            e.preventDefault();
            save(false);
          } },
          h("label", { htmlFor: id }, "Finding response"),
          h("select", {
            id,
            value: disposition,
            autoFocus: true,
            onChange: (e) => {
              setDisposition(e.target.value);
              setError("");
            }
          }, Object.entries(DISPOSITIONS).map(([key, label]) => h("option", { value: key, key }, label))),
          h("label", null, disposition === "override" ? "Linear issue and rationale" : "Response note", h("textarea", {
            maxLength: 4e3,
            required: disposition === "override",
            value: note,
            onChange: (e) => setNote(e.target.value)
          })),
          error && h("p", { role: "alert" }, error),
          h(
            "div",
            { className: "el-visual-row" },
            h("button", { type: "submit", "data-el-button": "primary", disabled: controls.busy }, "Keep response"),
            answer && button("Clear response", () => save(true)),
            button("Cancel", () => setEditing(false))
          )
        )
      );
    }
    function PinEditor({ shot, media, controls, canEdit }) {
      const [placing, setPlacing] = useState(false);
      const [spot, setSpot] = useState({ x: 0.5, y: 0.5 });
      const [kind, setKind] = useState("fix"), [comment, setComment] = useState("");
      const src = shot.afterMedia?.status === "available" && media(shot.afterMedia.url);
      const pins = controls.value.pins.filter((p) => frameKey(p.frame) === frameKey(shot.frame));
      if (!src) return null;
      function add() {
        const id = "pin_" + globalThis.crypto.randomUUID();
        const entry = { ...shot.shotId ? { shotId: shot.shotId } : {}, frame: shot.frame, region: spot, id, kind, comment: comment.trim() };
        controls.edit({ ...controls.value, pins: [...controls.value.pins, entry] });
        setPlacing(false);
        setComment("");
      }
      return h(
        "div",
        { className: "el-pin-editor" },
        canEdit && !placing && button("Pin feedback on image", () => {
          setSpot({ x: 0.5, y: 0.5 });
          setPlacing(true);
        }, { disabled: controls.busy }),
        (placing || pins.length > 0) && h(
          "div",
          { className: "el-pin-canvas" },
          h("img", { src, alt: "Pin positions on " + frameTitle(shot.frame) }),
          placing && h("button", {
            type: "button",
            "aria-label": "Place pin on image; use arrow keys to adjust",
            className: "el-pin-target",
            autoFocus: true,
            onClick: (e) => {
              if (!e.detail) return;
              const bounds = e.currentTarget.getBoundingClientRect();
              if (bounds.width && bounds.height) setSpot({ x: Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height)) });
            },
            onKeyDown: (e) => {
              const step = e.shiftKey ? 0.1 : 0.01;
              const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
              if (delta) {
                e.preventDefault();
                setSpot((p) => ({ x: Math.max(0, Math.min(1, p.x + delta[0])), y: Math.max(0, Math.min(1, p.y + delta[1])) }));
              }
            }
          }),
          [...pins.map((p, i) => ({ ...p.region, label: String(i + 1) })), ...placing ? [{ ...spot, label: "+" }] : []].map((p, i) => h("span", { key: i, className: "el-pin-marker", "aria-hidden": true, style: { left: p.x * 100 + "%", top: p.y * 100 + "%" } }, p.label))
        ),
        pins.length > 0 && h("ol", null, pins.map((p) => h(
          "li",
          { key: p.id },
          p.kind + " · " + p.comment,
          " ",
          canEdit && button("Remove pin", () => controls.edit({ ...controls.value, pins: controls.value.pins.filter((other) => other.id !== p.id) }), { disabled: controls.busy })
        ))),
        placing && canEdit && h(
          "form",
          { className: "el-visual-form", onSubmit: (e) => {
            e.preventDefault();
            if (comment.trim()) add();
          } },
          h("output", { "aria-live": "polite" }, "Position " + Math.round(spot.x * 100) + "% across, " + Math.round(spot.y * 100) + "% down"),
          h("label", null, "Pin type", h("select", { value: kind, onChange: (e) => setKind(e.target.value) }, PIN_KINDS.map((k) => h("option", { key: k }, k)))),
          h("label", null, "Pin comment", h("textarea", { value: comment, required: true, maxLength: 4e3, onChange: (e) => setComment(e.target.value) })),
          h(
            "div",
            { className: "el-visual-row" },
            h("button", { type: "submit", "data-el-button": "primary", disabled: !comment.trim() || controls.busy }, "Keep pin"),
            button("Cancel", () => setPlacing(false))
          )
        )
      );
    }
    function FeedbackSummary({ controls, unanswered, canEdit, submissions }) {
      const [confirm, setConfirm] = useState(false);
      const { value } = controls;
      return h(
        "section",
        { className: "el-feedback-summary", "aria-label": "Visual feedback submission" },
        h("h3", { "data-el-section-title": "" }, "Visual feedback"),
        submissions.length > 0 && h(
          "details",
          null,
          h("summary", null, "Reviewer feedback (" + submissions.length + ")"),
          submissions.map((row) => h(
            "details",
            { key: row.id },
            h("summary", null, row.signer.slice(0, 12) + " · " + row.action + " · " + row.feedback.verdict),
            row.action === "submit" && h("small", null, "Submission ", h("code", null, row.id)),
            h("p", null, row.feedback.summary),
            h(
              "ul",
              null,
              row.feedback.findingResponses.map((f) => h(
                "li",
                { key: findingKey(f.frame, f.findingIndex) },
                frameTitle(f.frame),
                " · Finding ",
                f.findingIndex + 1,
                " · ",
                DISPOSITIONS[f.disposition],
                f.note && " · " + f.note
              )),
              row.feedback.pins.map((p) => h("li", { key: p.id }, frameTitle(p.frame), " · ", p.kind, " · ", p.comment))
            )
          ))
        ),
        canEdit && h(
          React.Fragment,
          null,
          h("label", null, "Evidence verdict", h("select", {
            disabled: controls.busy,
            value: value.verdict,
            onChange: (e) => controls.edit({ ...value, verdict: e.target.value })
          }, ["comment", "approve", "request-changes"].map((v) => h("option", { key: v, value: v }, { comment: "Comment", approve: "Approve evidence", "request-changes": "Request changes" }[v])))),
          h("label", null, "Feedback summary", h("textarea", { value: value.summary, maxLength: 4e3, disabled: controls.busy, onChange: (e) => controls.edit({ ...value, summary: e.target.value }) })),
          h(
            "div",
            { className: "el-visual-row" },
            button("Save shared draft", () => controls.persist("draft"), { disabled: controls.busy || !controls.local }),
            button("Submit feedback", () => unanswered ? setConfirm(true) : controls.persist("submit"), { disabled: controls.busy, "data-el-button": "primary" })
          ),
          confirm && h(
            "div",
            { role: "group", "aria-label": "Partial feedback" },
            h("p", null, unanswered + " findings still need a response."),
            button("Submit with unanswered findings", () => {
              setConfirm(false);
              controls.persist("submit");
            }),
            button("Keep reviewing", () => setConfirm(false))
          ),
          h("p", { role: "status" }, controls.message || (controls.local ? "Unsaved visual feedback" : controls.saved?.action === "submit" ? "Feedback submitted" : controls.saved ? "Feedback draft saved" : ""))
        )
      );
    }
    return { useFeedback, Finding, PinEditor, FeedbackSummary };
  }

  // shared/visual-review/view.js
  var VERDICT_TEXT = { APPROVE: "Approve", NEEDS_WORK: "Needs work", BLOCKER: "Blocker" };
  var DELTA_TEXT = { "exact-match": "exact match", "noise-candidate": "noise candidate", changed: "changed", unknown: "unknown" };
  var STATE_TEXT = { accepted: "accepted", rejected: "rejected", pending: "pending" };
  var plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  function verdictText(verdict) {
    return VERDICT_TEXT[verdict] ?? "No verdict";
  }
  function createVisualReview(React) {
    const h = React.createElement;
    const { useEffect, useState, useRef } = React;
    const { useFeedback, Finding, PinEditor, FeedbackSummary } = createFeedbackControls(React);
    function useVisualReviewDocument(session, selection, read = readVisualReviewDocument) {
      const url = selection?.message?.document?.url ?? null;
      const expectedHash = selection?.message?.document?.declaredSha256 ?? null;
      const run = selection?.message?.id;
      const [loaded, setLoaded] = useState(null);
      useEffect(() => {
        if (!url) {
          setLoaded(null);
          return void 0;
        }
        const controller = new AbortController();
        setLoaded({ url, run, status: "loading" });
        const signal = typeof AbortSignal.any === "function" && typeof AbortSignal.timeout === "function" ? AbortSignal.any([controller.signal, AbortSignal.timeout(12e3)]) : controller.signal;
        read(session, url, signal, { expectedHash }).then(
          (value) => {
            if (!controller.signal.aborted) setLoaded({ url, run, status: "ready", value });
          },
          (error) => {
            if (!controller.signal.aborted) setLoaded({ url, run, status: "error", reason: error instanceof Error ? error.message : String(error) });
          }
        );
        return () => controller.abort();
      }, [session, url, run, expectedHash]);
      return loaded?.url === url && loaded?.run === run ? loaded : url ? { url, status: "loading" } : null;
    }
    function Frame({ label, shot, resolve }) {
      const [failed, setFailed] = useState(false);
      const [zoom, setZoom] = useState(false);
      const record = label === "Before" ? shot.before : shot.after;
      const resolved = label === "Before" ? shot.beforeMedia : shot.afterMedia;
      const src = resolved?.status === "available" ? resolve(resolved.url) : null;
      const alt = `${label}: ${shot.route} at ${shot.viewport}`;
      return h(
        "figure",
        { className: "el-visual-frame" },
        h("figcaption", null, label),
        src && !failed && h("button", { type: "button", "data-el-button": "link", "aria-label": (zoom ? "Fit " : "Actual size: ") + alt, "aria-pressed": zoom, onClick: () => setZoom(!zoom) }, zoom ? "Fit" : "Actual size"),
        src && !failed ? h(
          "div",
          { className: "el-frame-scroll", "data-zoom": zoom, tabIndex: zoom ? 0 : void 0, "aria-label": zoom ? "Scroll image at actual size" : void 0 },
          h("img", { src, alt, width: record.width ?? void 0, height: record.height ?? void 0, loading: "lazy", onError: () => setFailed(true) })
        ) : h(
          "p",
          { role: "status", className: "el-visual-unavailable" },
          `${label} frame unavailable: ${resolved?.status === "unavailable" ? resolved.reason : "Buzz could not display it"}.`
        )
      );
    }
    function ShotActions({ shot, status, canDecide, decideHint, stale, onDecide, onAsk, buttonStyle, inputStyle, drafts }) {
      const key = frameKey(shot.frame);
      const remembered = drafts?.get(key);
      const [mode, setMode] = useState(remembered?.mode ?? null);
      const [draft, setDraft] = useState(remembered?.[remembered?.mode] ?? "");
      function updateDraft(text2) {
        setDraft(text2);
        drafts?.set(key, { ...drafts.get(key), mode, [mode]: text2 });
      }
      function discard() {
        setDraft("");
        setMode(null);
        if (drafts) {
          const current = { ...drafts.get(key), mode: null, [mode]: "" };
          if (current.ask || current.reject) drafts.set(key, current);
          else drafts.delete(key);
        }
      }
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const field = useRef(null);
      const title = frameTitle(shot.frame);
      useEffect(() => {
        if (mode) field.current?.focus();
      }, [mode]);
      async function run(action) {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          if (await action()) discard();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "The action could not be queued.");
        } finally {
          setBusy(false);
        }
      }
      const decisionsOpen = canDecide && !stale;
      const open = (next) => {
        setError("");
        const active = mode === next ? null : next;
        const current = drafts?.get(key);
        setDraft(current?.[active] ?? "");
        setMode(active);
        if (current) drafts.set(key, { ...current, mode: active });
      };
      return h(
        "div",
        { className: "el-visual-actions" },
        h(
          "div",
          { className: "el-visual-row" },
          h("button", {
            type: "button",
            "data-el-button": "outline",
            style: buttonStyle,
            disabled: busy || !decisionsOpen || status?.mine === "accept",
            onClick: () => run(() => onDecide(shot.frame, "accept", ""))
          }, status?.mine === "accept" ? "Accepted" : "Accept"),
          h("button", {
            type: "button",
            "data-el-button": "outline",
            style: buttonStyle,
            disabled: busy || !decisionsOpen,
            "aria-expanded": mode === "reject",
            onClick: () => open("reject")
          }, "Reject"),
          h("button", {
            type: "button",
            "data-el-button": "outline",
            style: buttonStyle,
            disabled: busy,
            "aria-expanded": mode === "ask",
            onClick: () => open("ask")
          }, "Ask")
        ),
        !decisionsOpen ? h("p", { className: "el-visual-meta" }, stale ? "Accept and reject need a capture of the current head." : decideHint) : null,
        mode ? h(
          "form",
          { className: "el-visual-form", onSubmit: (event) => {
            event.preventDefault();
            if (mode === "ask") {
              if (draft.trim()) void run(() => onAsk(shot.frame, draft));
            } else void run(() => onDecide(shot.frame, "reject", draft));
          } },
          h(
            "label",
            { className: "el-review-field" },
            mode === "ask" ? `Question about ${title}` : `Note for rejecting ${title} (optional)`,
            h("textarea", {
              ref: field,
              rows: 3,
              maxLength: 2e4,
              value: draft,
              disabled: busy,
              className: "el-review-comment-input",
              style: inputStyle,
              onInput: (event) => updateDraft(event.target.value),
              onChange: (event) => updateDraft(event.target.value)
            })
          ),
          error ? h("p", { role: "alert" }, error) : null,
          h(
            "div",
            { className: "el-visual-row" },
            mode === "ask" ? h("button", { type: "submit", className: "el-review-primary", "data-el-button": "primary", style: buttonStyle, disabled: busy || !draft.trim() }, busy ? "Queueing…" : "Send") : h("button", { type: "submit", className: "el-request", "data-el-button": "destructive", style: buttonStyle, disabled: busy }, busy ? "Queueing…" : "Reject frame"),
            h("button", { type: "button", className: "el-review-quiet", "data-el-button": "link", style: buttonStyle, disabled: busy, onClick: discard }, "Cancel")
          )
        ) : null
      );
    }
    function ShotCard({ shot, index, rollup, stale, props }) {
      const status = rollup.byFrame.get(frameKey(shot.frame));
      const [side, setSide] = useState("After");
      const titleId = `el-visual-shot-${index}`;
      const delta = `Delta: ${DELTA_TEXT[shot.deltaClass]}${shot.deltaRatio == null ? "" : ` (${(shot.deltaRatio * 100).toFixed(2)}%)`}`;
      const baseline = shot.baselineReplanned?.label ?? null;
      const decided = shot.baselineDecision ? [shot.baselineDecision.label, shot.baselineDecision.decision, shot.baselineDecision.reason].filter(Boolean) : [];
      const threads = props.threadsFor(shot.frame);
      const controls = props.controls;
      return h(
        "article",
        { className: "el-visual-shot", tabIndex: -1, "aria-labelledby": titleId, "data-frame": frameKey(shot.frame) },
        h("h3", { id: titleId, className: "el-visual-title" }, frameTitle(shot.frame)),
        h(
          "p",
          { className: "el-visual-meta" },
          `AI verdict: ${verdictText(shot.reviewVerdict)} · ${delta} · Frame ${STATE_TEXT[status?.state ?? "pending"]}`,
          status?.mine ? ` · You ${status.mine === "accept" ? "accepted" : "rejected"} it` : ""
        ),
        baseline ? h("p", { className: "el-visual-baseline" }, baseline) : null,
        decided.length ? h("p", { className: "el-visual-meta" }, `Baseline decision: ${decided.join(" · ")}`) : null,
        shot.before ? h(
          "div",
          { className: "el-visual-compare", role: "group", "aria-label": `Compare ${frameTitle(shot.frame)}`, "data-segments": "" },
          ["Before", "After"].map((label) => h("button", {
            key: label,
            type: "button",
            "data-el-button": "outline",
            "aria-pressed": side === label,
            onClick: () => setSide(label)
          }, label))
        ) : null,
        h(
          "div",
          { className: shot.before ? "el-visual-pair" : "el-visual-pair el-visual-single", "data-side": side },
          shot.before ? h(Frame, { label: "Before", shot, resolve: props.media }) : null,
          h(Frame, { label: "After", shot, resolve: props.media })
        ),
        shot.reasons.length ? h(
          "div",
          null,
          h("h4", { className: "el-visual-subtitle" }, "Reasons"),
          h("ul", { className: "el-visual-list" }, shot.reasons.map((reason, position) => h("li", { key: position }, reason)))
        ) : null,
        shot.findings.length ? h(
          "div",
          null,
          h("h4", { className: "el-visual-subtitle" }, "Findings"),
          h("ul", { className: "el-visual-list" }, shot.findings.map((finding, position) => h(Finding, {
            key: position,
            finding,
            shot,
            index: position,
            controls,
            canEdit: props.canEdit,
            media: props.media,
            answer: props.answers.get(findingKey(shot.frame, position))
          })))
        ) : null,
        h(PinEditor, { shot, media: props.media, controls, canEdit: props.canEdit }),
        h(ShotActions, {
          shot,
          status,
          stale,
          canDecide: props.canDecide,
          decideHint: props.decideHint,
          onDecide: props.onDecide,
          onAsk: props.onAsk,
          buttonStyle: props.buttonStyle,
          inputStyle: props.inputStyle,
          drafts: props.drafts
        }),
        threads.length ? h(
          "div",
          { className: "el-visual-threads", "aria-label": `Discussions on ${frameTitle(shot.frame)}`, role: "group" },
          threads.map((thread) => props.renderThread(thread))
        ) : null
      );
    }
    function Header({ state, rollup }) {
      const document = state.document;
      const short = state.commit.slice(0, 12);
      return h(
        "header",
        { className: "el-visual-header" },
        h("h2", { "data-el-section-title": "" }, "Visual review"),
        h("p", null, h("strong", null, `AI verdict: ${verdictText(document.verdict)}`)),
        document.summary ? h("p", { className: "el-visual-summary" }, document.summary) : null,
        document.rejection ? h(
          "p",
          { className: "el-visual-rejection" },
          h("strong", null, document.rejection.cause === "tooling" ? "Tooling rejection: " : "Rejection: "),
          document.rejection.line
        ) : null,
        document.blockedStages.length ? h(
          "div",
          null,
          h("h3", { className: "el-visual-subtitle" }, "Blocked stages"),
          h("ul", { className: "el-visual-list" }, document.blockedStages.map((stage, index) => h("li", { key: index }, stage)))
        ) : null,
        state.freshness === "stale" ? h("p", { role: "status", className: "el-review-notice" }, `Captured at ${short}, the change has moved on.`) : state.freshness === "carried" ? h("p", { role: "status", className: "el-visual-meta" }, `Captured at ${short}. The diff is unchanged at this head, so the capture still applies.`) : h("p", { className: "el-visual-meta" }, `Captured at ${short}.`),
        h(
          "p",
          { role: "status", className: "el-visual-counts" },
          `${plural(rollup.frames, "frame")} · ${rollup.accepted} accepted · ${rollup.rejected} rejected · ${rollup.pending} pending`
        ),
        rollup.mine.accepted || rollup.mine.rejected ? h("p", { className: "el-visual-meta" }, `Your decisions: ${rollup.mine.accepted} accepted, ${rollup.mine.rejected} rejected.`) : null,
        document.skippedShots ? h("p", { role: "alert" }, `${plural(document.skippedShots, "shot")} could not be read and ${document.skippedShots === 1 ? "is" : "are"} not shown.`) : null,
        h("p", { className: "el-visual-meta" }, "Accepting or rejecting a frame does not approve the change. Your review decision below is the verdict that counts.")
      );
    }
    function Mechanics({ rows }) {
      if (!rows.length) return null;
      return h(
        "section",
        { className: "el-visual-mechanics", "aria-labelledby": "el-visual-mechanics" },
        h("h3", { id: "el-visual-mechanics", "data-el-section-title": "" }, "Capture mechanics"),
        h("p", { className: "el-visual-meta" }, "Not blocking. These describe how frames were captured, not the change."),
        h(
          "div",
          { className: "el-visual-table" },
          h(
            "table",
            { "data-el-data-table": "" },
            h("thead", null, h("tr", null, h("th", { scope: "col" }, "Frame"), h("th", { scope: "col" }, "Code"), h("th", { scope: "col" }, "Count"))),
            h("tbody", null, rows.map((row, index) => h(
              "tr",
              { key: index },
              h("td", null, row.frame),
              h("td", null, h("code", null, row.code)),
              h("td", null, String(row.count))
            )))
          )
        )
      );
    }
    function SupportingEvidence({ state, media }) {
      const data = state.document.supporting;
      const [zoom, setZoom] = useState(null);
      if (!data) return null;
      const src = (file) => {
        const resolved = resolveFrame(state.message.attachments, file);
        return resolved.status === "available" ? media(resolved.url) : null;
      };
      return h(
        "section",
        { className: "el-visual-support", "aria-label": "Supporting evidence" },
        data.composites.length > 0 && h(
          "details",
          null,
          h("summary", null, "Composite images (" + data.composites.length + ")"),
          data.composites.map((item, index) => h(
            "figure",
            { key: index },
            h("figcaption", null, item.title),
            src(item.image) ? h(
              React.Fragment,
              null,
              h("button", { type: "button", "data-el-button": "outline", "aria-pressed": zoom === index, onClick: () => setZoom(zoom === index ? null : index) }, zoom === index ? "Fit image" : "Actual size"),
              h("div", { className: "el-frame-scroll", "data-zoom": zoom === index, tabIndex: zoom === index ? 0 : void 0 }, h("img", { src: src(item.image), alt: item.title, loading: "lazy" }))
            ) : h("p", { role: "status" }, "Composite attachment unavailable.")
          ))
        ),
        data.motion.length > 0 && h(
          "details",
          null,
          h("summary", null, "Workflow recordings (" + data.motion.length + ")"),
          data.motion.map((item, index) => h(
            "figure",
            { key: index },
            h(
              "figcaption",
              null,
              item.title,
              item.durationMs ? " · " + Math.round(item.durationMs / 1e3) + "s" : ""
            ),
            src(item.video) ? h("video", {
              src: src(item.video),
              poster: item.poster ? src(item.poster) || void 0 : void 0,
              controls: true,
              preload: "metadata",
              "aria-label": item.title
            }) : h("p", { role: "status" }, "Video attachment unavailable.")
          ))
        ),
        data.qa.actions.length > 0 && h(
          "details",
          null,
          h("summary", null, "Generated QA", data.qa.status && " · " + data.qa.status),
          h("ul", null, data.qa.actions.map((item, n) => h("li", { key: n }, [item.workflow, item.state || item.kind, item.routePath, item.viewport, item.status, item.error].filter(Boolean).join(" · "))))
        ),
        (data.improveRun.rounds.length > 0 || data.improveRun.diffScopeNotes.length > 0) && h(
          "details",
          null,
          h("summary", null, "Improvement history"),
          h("ol", null, data.improveRun.rounds.map((item, i) => h("li", { key: i }, [
            "Round " + (item.round ?? i + 1),
            item.agent,
            item.overallVerdict,
            ...[["shotCount", "shots"], ["actionableFindingCount", "actionable"], ["waivedFindingCount", "waived"], ["qaActionCount", "QA actions"]].filter(([key]) => item[key] != null).map(([key, label]) => item[key] + " " + label)
          ].filter(Boolean).join(" · ")))),
          data.improveRun.diffScopeNotes.map((note, index) => h("p", { key: index }, note))
        ),
        data.existingFeedback && h(
          "details",
          null,
          h("summary", null, "Previous capture feedback"),
          h(
            "p",
            null,
            [
              data.existingFeedback.verdict,
              data.existingFeedback.summary,
              data.existingFeedback.pinCount != null && data.existingFeedback.pinCount + " pins",
              data.existingFeedback.findingResponseCount != null && data.existingFeedback.findingResponseCount + " finding responses"
            ].filter(Boolean).join(" · ")
          ),
          data.existingFeedback.pins.map((p, i) => h("p", { key: "p" + i }, [
            p.shotId || p.route,
            p.kind,
            p.comment,
            p.region && Math.round(p.region.x * 100) + "% across, " + Math.round(p.region.y * 100) + "% down"
          ].filter(Boolean).join(" · "))),
          data.existingFeedback.findingResponses.map((f, i) => h("p", { key: "f" + i }, [
            f.shotId,
            f.findingIndex != null && "Finding " + (f.findingIndex + 1),
            f.question,
            Object.hasOwn(DISPOSITIONS, f.disposition) ? DISPOSITIONS[f.disposition] : "",
            f.note
          ].filter(Boolean).join(" · ")))
        )
      );
    }
    function ReviewRun({ props }) {
      const { state, rollup } = props;
      const submissions = props.submissions ?? [];
      const [selectedSigner, setSelectedSigner] = useState("");
      const saved = submissions.find((row) => row.signer === props.viewer);
      const own = useFeedback(saved, props.onFeedback, props.drafts, state.message.id);
      const other = submissions.find((row) => row.signer === selectedSigner) ?? (!props.canDecide && !saved ? submissions[0] : null);
      const controls = other && other.signer !== props.viewer ? { ...own, value: other.feedback } : own;
      const [onlyUnanswered, setOnlyUnanswered] = useState(false);
      const surface = useRef(null);
      const currentFinding = useRef(null);
      const answers = new Map(controls.value.findingResponses.map((entry) => [findingKey(entry.frame, entry.findingIndex), entry]));
      const isUnanswered = (shot, index) => !answers.has(findingKey(shot.frame, index));
      const unanswered = state.shots.reduce((total, shot) => total + shot.findings.filter((_, i) => isUnanswered(shot, i)).length, 0);
      const visible = onlyUnanswered ? state.shots.filter((shot) => shot.findings.some((_, i) => isUnanswered(shot, i))) : state.shots;
      const canEdit = Boolean(controls === own && props.onFeedback && props.canDecide && state.freshness === "current" && !state.document.skippedShots);
      function nextFinding() {
        const nodes = [...surface.current.querySelectorAll("[data-unanswered=true]")];
        const index = nodes.indexOf(currentFinding.current);
        const node = nodes[(index + 1) % nodes.length];
        if (node) {
          currentFinding.current = node;
          node.focus();
          node.scrollIntoView?.({ block: "center" });
        }
      }
      return h(
        "div",
        { ref: surface },
        h(Header, { state, rollup }),
        submissions.some((row) => row.signer !== props.viewer) && h("label", null, "Show feedback from ", h(
          "select",
          {
            value: controls === own ? "" : other.signer,
            onChange: (e) => {
              setOnlyUnanswered(false);
              setSelectedSigner(e.target.value);
            }
          },
          props.canDecide && h("option", { value: "" }, "You"),
          submissions.filter((row) => row.signer !== props.viewer).map((row) => h("option", { key: row.signer, value: row.signer }, row.signer.slice(0, 12) + " · " + row.action))
        )),
        state.shots.some((shot) => shot.findings.length > 0) && h(
          "div",
          { className: "el-visual-row", role: "group", "aria-label": "Finding navigation" },
          h("label", null, h("input", { type: "checkbox", checked: onlyUnanswered, onChange: (e) => setOnlyUnanswered(e.target.checked) }), " Shots needing a response"),
          h("span", { role: "status" }, unanswered + " unanswered"),
          h("button", { type: "button", "data-el-button": "outline", onClick: nextFinding, disabled: !unanswered }, "Next unanswered finding")
        ),
        visible.map((shot, index) => h(ShotCard, {
          key: frameKey(shot.frame) + index,
          shot,
          index,
          rollup,
          stale: state.freshness === "stale",
          props: { ...props, controls, canEdit, answers }
        })),
        !visible.length && h("p", { role: "status" }, onlyUnanswered ? "All findings have a response." : "This visual review has no frames."),
        h(Mechanics, { rows: state.document.mechanics }),
        h(SupportingEvidence, { state, media: props.media }),
        h(FeedbackSummary, { controls, canEdit, unanswered, submissions })
      );
    }
    function VisualReviewTab(props) {
      const { state, rollup } = props;
      let body;
      if (state.status === "none") body = h("p", { role: "status", className: "el-review-notice" }, "No visual review was published for this change.");
      else if (state.status === "loading") body = h("p", { role: "status", className: "el-review-status" }, "Loading the visual review…");
      else if (state.status === "unreadable") {
        body = h(
          "div",
          { className: "el-review-notice" },
          h("p", { role: "alert" }, `This visual review is unreadable: ${state.reason}.`),
          h("p", { className: "el-visual-meta" }, `Published at ${state.commit.slice(0, 12)} by ${state.message.signer.slice(0, 8)}.`)
        );
      } else {
        body = h(ReviewRun, { key: state.message.id, props });
      }
      return h("section", { className: "el-visual", tabIndex: -1, "aria-label": "Visual review" }, body);
    }
    return { useVisualReviewDocument, VisualReviewTab };
  }

  // shared/visual-review/styles.js
  var visualReviewStyles = `
[data-el-review] .el-visual { display:grid; gap:16px; margin-top:16px; container-type:inline-size; }
[data-el-review] .el-visual p { margin:0; }
[data-el-review] .el-visual-header { display:grid; gap:8px; max-width:68ch; }
[data-el-review] .el-visual-header [data-el-section-title] { margin:0; }
[data-el-review] .el-visual-summary, [data-el-review] .el-visual-rejection, [data-el-review] .el-visual-list li { white-space:pre-wrap; overflow-wrap:anywhere; }
[data-el-review] .el-visual-meta { color:var(--neutral-11); font-size:.75rem; overflow-wrap:anywhere; }
[data-el-review] .el-visual-counts { font-variant-numeric:tabular-nums; font-weight:500; }
[data-el-review] .el-visual-shot { display:grid; gap:10px; padding:16px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); min-width:0; }
[data-el-review] .el-visual-title { margin:0; font-size:1rem; font-weight:600; overflow-wrap:anywhere; }
[data-el-review] .el-visual-subtitle { margin:0 0 4px; font-size:.8125rem; font-weight:600; }
[data-el-review] .el-visual-baseline { font-weight:500; }
[data-el-review] .el-visual-list { margin:0; padding-inline-start:1.25rem; display:grid; gap:4px; }
[data-el-review] .el-visual-pair { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:12px; }
[data-el-review] .el-visual-pair.el-visual-single { grid-template-columns:minmax(0,1fr); max-width:50%; }
[data-el-review] .el-visual-frame { margin:0; display:grid; gap:4px; align-content:start; min-width:0; }
[data-el-review] .el-visual-frame figcaption { font-weight:600; font-size:.75rem; color:var(--neutral-11); }
[data-el-review] .el-visual-frame img { display:block; max-width:100%; width:auto; height:auto; max-height:min(70vh,40rem); border:1px solid var(--border); background:var(--neutral-1); }
[data-el-review] .el-visual-unavailable { padding:12px; border:1px dashed var(--border); color:var(--neutral-11); }
[data-el-review] .el-visual-actions, [data-el-review] .el-visual-form { display:grid; gap:8px; }
[data-el-review] .el-visual-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
[data-el-review] .el-visual-threads { display:grid; gap:4px; }
[data-el-review] .el-visual-table { overflow-x:auto; }
[data-el-review] .el-visual-table :is(th,td) { padding:6px 8px; text-align:start; vertical-align:top; overflow-wrap:anywhere; }
[data-el-review] .el-visual-notice { color:var(--neutral-12); font-size:.8125rem; flex-basis:100%; }
[data-el-review] .el-visual-compare { display:none; }
@container (max-width:39.99rem) {
  [data-el-review] .el-visual-compare { display:inline-flex; width:fit-content; }
  [data-el-review] .el-visual-pair:not(.el-visual-single)[data-side="After"] > figure:first-child,
  [data-el-review] .el-visual-pair:not(.el-visual-single)[data-side="Before"] > figure:last-child { display:none; }
  [data-el-review] .el-visual-pair, [data-el-review] .el-visual-pair.el-visual-single { grid-template-columns:minmax(0,1fr); max-width:none; }
}
[data-el-review] .el-visual-support { display:grid; gap:.5rem; margin-block:1rem; }
[data-el-review] .el-visual-support :is(img,video) { max-width:100%; height:auto; }
[data-el-review] .el-frame-scroll { max-width:100%; overflow:auto; }
[data-el-review] .el-frame-scroll[data-zoom=true] img { max-width:none; width:auto; height:auto; }
[data-el-review] .el-visual-frame figcaption { display:flex; align-items:center; justify-content:space-between; gap:.5rem; }
[data-el-review] .el-finding-crop { max-width:32rem; margin:.5rem 0; }
[data-el-review] .el-crop-window,[data-el-review] .el-pin-canvas { position:relative; overflow:hidden; }
[data-el-review] .el-crop-window img,[data-el-review] .el-crop-window span { position:absolute; max-width:none; }
[data-el-review] .el-crop-window span { border:2px solid var(--accent-10); box-shadow:0 0 0 1px var(--neutral-1); }
[data-el-review] .el-pin-canvas { max-width:48rem; width:fit-content; }
[data-el-review] .el-pin-canvas img { display:block; width:auto; max-width:100%; height:auto; }
[data-el-review] .el-pin-target { position:absolute; inset:0; width:100%; height:100%; cursor:crosshair; background:transparent; border:0; }
[data-el-review] .el-pin-target:focus-visible { outline:2px solid var(--accent-10); outline-offset:-3px; }
[data-el-review] .el-pin-marker { pointer-events:none; position:absolute; transform:translate(-50%,-50%); border-radius:50%; background:var(--accent-9); color:var(--neutral-1); padding:.05rem .35rem; }
[data-el-review] .el-feedback-summary,[data-el-review] .el-pin-editor { display:grid; gap:.5rem; min-width:0; }
[data-el-review] .el-feedback-summary > label,[data-el-review] .el-visual-form label { display:grid; gap:.25rem; }
[data-el-review] .el-feedback-summary { margin-top:1rem; }
[data-el-review] .el-feedback-summary textarea,[data-el-review] .el-visual-form :is(textarea,select) { box-sizing:border-box; max-width:100%; }
[data-el-review] .el-visual-list > li { overflow-wrap:anywhere; margin-block:.5rem; }
`;
  return __toCommonJS(index_exports);
})();
// END generated shared/visual-review

const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M7 12h4m-2-2v4m5-2h4"/></svg>');

export const inject = ["react", "pages", "relay", "host", "panels", "navigation", "conversation"];

const HEX64 = /^[0-9a-f]{64}$/i;
const COMMIT = /^[0-9a-f]{40,64}$/i;
const ROLES = [
  "review-request",
  "approval",
  "changes-requested",
  "review-thread-resolve",
  "review-thread-reopen",
];
export const REVIEW_PROTOCOL = "enrichlayer.review.v2";
const CHECKOUT_STORAGE = "enrichlayer.review.checkouts.v1";
const VIEWED_STORAGE = "enrichlayer.review.viewed.v1";
const MAX_DIFF = 16 * 1024 * 1024;


export async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

export function searchDiff(files, query, split = false, limit = 200, includeLine = false) {
  const needle = query.toLocaleLowerCase();
  const matches = [];
  if (!needle) return { matches, truncated: false };
  for (const file of files) {
    const rows = split ? splitDiffRows(file.rows) : file.rows.map((row) => ({ left: row, right: row }));
    for (let sourceIndex = 0; sourceIndex < rows.length; sourceIndex++) {
      const { left, right } = rows[sourceIndex];
      const text = `${left?.text ?? ""}\n${right?.text ?? ""}`.toLocaleLowerCase();
      if (!text.includes(needle)) continue;
      if (matches.length >= limit) return { matches, truncated: true };
      const match = { filePath: file.path, sourceIndex };
      if (includeLine) {
        match.rows = [left, right].filter((row, index, both) => row && both.indexOf(row) === index && row.text.toLocaleLowerCase().includes(needle));
      }
      matches.push(match);
    }
  }
  return { matches, truncated: false };
}

function viewedScopes(storage) {
  try {
    const value = JSON.parse(storage.getItem(VIEWED_STORAGE) ?? "[]");
    return Array.isArray(value) ? value.filter((entry) => entry &&
      typeof entry.scope === "string" && typeof entry.digest === "string" &&
      Array.isArray(entry.files) && entry.files.every((file) => typeof file === "string")) : [];
  } catch {
    return [];
  }
}

export function viewedFiles(storage, scope, digest) {
  const entry = viewedScopes(storage).find((entry) => entry.scope === scope && entry.digest === digest);
  return new Set(entry?.files ?? []);
}

export function markFileViewed(storage, scope, digest, filePath) {
  const entries = viewedScopes(storage).filter((entry) => !(entry.scope === scope && entry.digest === digest));
  const files = [...new Set([...viewedFiles(storage, scope, digest), filePath])].slice(-2_000);
  entries.push({ scope, digest, files });
  storage.setItem(VIEWED_STORAGE, JSON.stringify(entries.slice(-50)));
  return new Set(files);
}

const tags = (event, name) =>
  (Array.isArray(event?.tags) ? event.tags : []).filter((tag) => tag[0] === name);
const tag = (event, name) => tags(event, name)[0]?.[1] ?? null;
function signedChangeAuthor(root) {
  const author = tag(root, "author");
  return SERVICE_KEYS.includes(root.pubkey?.toLowerCase()) && HEX64.test(author ?? "") ? author.toLowerCase() : null;
}
const roles = (event) => tags(event, "t").map((value) => value[1]);
const byTime = (a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id);
const isStockReview = (event) => event?.kind === 9 && roles(event).includes(REVIEW_PROTOCOL);
const referencesReview = (event, id) => tags(event, "e").some((value) =>
  value[1] === id && value[3] === (event.kind === 1 ? "root" : "review")
);

function ownerFromAddress(address) {
  const owner = String(address ?? "").split(":")[1] ?? "";
  return HEX64.test(owner) ? owner.toLowerCase() : null;
}

function cleanPath(path) {
  if (
    typeof path !== "string" ||
    !path ||
    path.length > 4096 ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    return null;
  }
  return path;
}

function anchorFrom(event) {
  const path = cleanPath(tag(event, "file"));
  const side = tag(event, "side");
  const line = Number(tag(event, "line"));
  if (!path || !["old", "new"].includes(side) || !Number.isSafeInteger(line) || line < 1) {
    // A visual review frame anchor when no line anchor is present.
    const frame = VisualReview.frameAnchorFromEvent(event);
    return frame ? { frame } : null;
  }
  return { path, side, line };
}

function sameAnchor(a, b) {
  if (a?.frame || b?.frame) return VisualReview.sameFrame(a?.frame, b?.frame);
  return a?.path === b?.path && a?.side === b?.side && a?.line === b?.line;
}

function parseComment(event) {
  const labels = roles(event);
  const semantic = ROLES.filter((role) => labels.includes(role));
  const role = semantic.length === 1 ? semantic[0] : null;
  const decision =
    role === "approval" ? "approval" : role === "changes-requested" ? "changes-requested" : null;
  const action =
    role === "review-thread-resolve" ? "resolve" : role === "review-thread-reopen" ? "reopen" : null;
  return {
    id: event.id,
    event,
    author: event.pubkey,
    createdAt: event.created_at,
    content: event.content,
    commit: tag(event, "c"),
    repoAddress: tag(event, "a"),
    anchor: decision === "approval" || role === "review-request" ? null : anchorFrom(event),
    frameDecision: role ? null : VisualReview.FRAME_DECISIONS.find((value) => value === tag(event, "frame-decision")) ?? null,
    replyTo: isStockReview(event)
      ? tag(event, "review-reply")
      : event.tags.find((value) => value[0] === "e" && value[3] === "reply")?.[1] ?? null,
    action,
    decision,
    isReviewRequest: role === "review-request",
    reviewers: role === "review-request" ? tags(event, "p").map((value) => value[1].toLowerCase()) : [],
  };
}

export function canResolveThread(viewer, review, root) {
  return Boolean(
    viewer && [review.owner, review.author, root.author].some(
      (actor) => actor?.toLowerCase() === viewer.toLowerCase(),
    ),
  );
}

function allowedActors(review) {
  return new Set([review.author.toLowerCase(), review.owner].filter(Boolean));
}

export function reviewActors(review) {
  const actors = new Set(review.reviewers);
  for (const actor of allowedActors(review)) {
    if (actor !== review.author.toLowerCase()) actors.add(actor);
  }
  // The person who wrote the change never gives its verdict, even as the owner.
  if (review.changeAuthor) actors.delete(review.changeAuthor);
  return actors;
}

export function reviewModel(root, related = [], evidence = null) {
  if (root?.kind !== 1618 || !HEX64.test(root.id) || !HEX64.test(root.pubkey)) {
    throw new Error("This is not a valid Buzz review root.");
  }
  const repoAddress = tag(root, "a");
  const owner = ownerFromAddress(repoAddress);
  if (!owner) throw new Error("The review has no valid repository owner.");
  const base = {
    id: root.id.toLowerCase(),
    author: root.pubkey,
    // Roots a worker signs name the change's author in an `author` tag.
    // Only a shipped service key is believed, as at a gate: anyone else could
    // name the owner here and silence them.
    changeAuthor: signedChangeAuthor(root),
    owner,
    repoAddress,
    title: tag(root, "subject") || root.content.split("\n")[0] || "Untitled review",
    content: root.content,
    initialCommit: tag(root, "c"),
    commit: tag(root, "c"),
    mergeBase: tag(root, "merge-base"),
    branchName: tag(root, "branch-name"),
    // Anyone can sign a review root, and its diff loads on open: a root may name a host, never a path on this computer.
    cloneUrls: hostedCloneUrls(tags(root, "clone").map((value) => value[1])).filter((url) => url.startsWith("https://")),
    channelId: tag(root, "h"),
    conversationId: tags(root, "e").find((value) => value[3] === "buzz-session" && HEX64.test(value[1]))?.[1]?.toLowerCase() ?? null,
    reviewers: tags(root, "p").map((value) => value[1].toLowerCase()),
    root,
  };
  if (!COMMIT.test(base.commit ?? "")) throw new Error("The review has no valid head commit.");
  if (base.mergeBase && !COMMIT.test(base.mergeBase)) throw new Error("The merge base is invalid.");

  const allowed = allowedActors(base);
  const update = related
    .filter((event) =>
      [1619, 1630, 1631, 1632, 1633].includes(event.kind) &&
      allowed.has(event.pubkey.toLowerCase()) &&
      (tag(event, "E") === base.id || tag(event, "e") === base.id)
    )
    .sort(byTime)
    .at(-1);
  if (update && COMMIT.test(tag(update, "c") ?? "")) base.commit = tag(update, "c");
  if (update && COMMIT.test(tag(update, "merge-base") ?? "")) base.mergeBase = tag(update, "merge-base");
  if (update && tag(update, "branch-name")) base.branchName = tag(update, "branch-name");
  const comments = related
    .filter((event) => {
      if ([VisualReview.VISUAL_FEEDBACK, REVIEW_THREAD, "review-bundle", "bundle-approval", "bundle-changes-requested", VisualReview.VISUAL_REVIEW_LABEL].some((role) => roles(event).includes(role))) return false;
      if (event.kind === 1) {
        return referencesReview(event, base.id) &&
          (!event.tags.some((value) => value[0] === "e" && value[3] === "reply") ||
            event.tags.some((value) => value[0] === "e" && value[3] === "root" && value[1] === base.id));
      }
      const channels = tags(event, "h");
      return isStockReview(event) && referencesReview(event, base.id) &&
        channels.length === 1 && channels[0][1] === base.channelId;
    })
    .sort(byTime)
    .map(parseComment);
  for (const comment of comments) {
    if (comment.isReviewRequest && allowed.has(comment.author.toLowerCase())) {
      base.reviewers.push(...comment.reviewers);
    }
  }
  base.reviewers = [...new Set(base.reviewers)].filter((key) => key !== base.author.toLowerCase() && key !== base.changeAuthor);
  const trusted = reviewActors(base);
  const latest = new Map();
  for (const comment of comments) {
    if (!comment.decision || !trusted.has(comment.author.toLowerCase())) continue;
    const commit = comment.commit ?? base.initialCommit;
    const carried = commit !== base.commit && Boolean(
      evidence?.diffHash && tag(comment.event, "diff-epoch") === evidence.diffHash && !evidence.opaqueBinary,
    );
    if (commit !== base.commit && !carried) continue;
    const previous = latest.get(comment.author.toLowerCase());
    if (!previous || comment.createdAt > previous.createdAt ||
      (comment.createdAt === previous.createdAt && comment.id > previous.id)) {
      latest.set(comment.author.toLowerCase(), { ...comment, commit, carried });
    }
  }
  const decisions = [...latest.values()];
  const roots = comments.filter(
    (comment) => !comment.replyTo && !comment.action && !comment.isReviewRequest && comment.decision !== "approval",
  );
  const threads = new Map(roots.map((comment) => [comment.id, {
    root: comment,
    replies: [],
    resolved: false,
    stateEvent: null,
  }]));
  for (const comment of comments) {
    const thread = comment.replyTo ? threads.get(comment.replyTo) : null;
    if (!thread || comment.repoAddress !== base.repoAddress ||
      comment.commit !== thread.root.commit || !sameAnchor(comment.anchor, thread.root.anchor)) continue;
    if (comment.action) {
      if (!canResolveThread(comment.author, base, thread.root)) continue;
      if (!thread.stateEvent || comment.createdAt > thread.stateEvent.createdAt ||
        (comment.createdAt === thread.stateEvent.createdAt && comment.id > thread.stateEvent.id)) {
        thread.stateEvent = comment;
        thread.resolved = comment.action === "resolve";
      }
    } else if (!comment.isReviewRequest && !comment.decision) {
      thread.replies.push(comment);
    }
  }
  return {
    ...base,
    comments,
    threads: [...threads.values()],
    approvals: decisions.filter((comment) => comment.decision === "approval"),
    changeRequests: decisions.filter((comment) => comment.decision === "changes-requested"),
    // Frame decisions are evidence beside the verdict, never a second ledger.
    frameDecisions: VisualReview.frameDecisions(comments, {
      actors: trusted, commit: base.commit, initialCommit: base.initialCommit, diffIdentity: evidence,
    }),
  };
}

export function reviewEventInput(review, viewer, { thread, content, action, decision, anchor, frameDecision, diffIdentity = null }) {
  if (frameDecision && (!VisualReview.FRAME_DECISIONS.includes(frameDecision) || thread || action || decision || !anchor?.frame)) {
    throw new Error("A frame decision starts its own discussion on one frame.");
  }
  if (frameDecision && !reviewActors(review).has(viewer?.toLowerCase())) {
    throw new Error("Only a requested reviewer or repository owner can accept or reject a frame.");
  }
  const body = action
    ? action === "resolve" ? "Resolved this discussion." : "Reopened this discussion."
    : frameDecision ? VisualReview.frameDecisionContent(anchor.frame, frameDecision, content)
    : String(content ?? "").trim();
  if (!body) throw new Error("Comment cannot be empty.");
  if (body.length > 60_000) throw new Error("Comment is too long.");
  if (action && !["resolve", "reopen"].includes(action)) throw new Error("Unknown discussion action.");
  if (decision && !["approval", "changes-requested"].includes(decision)) {
    throw new Error("Unknown review decision.");
  }
  if (decision && !reviewActors(review).has(viewer?.toLowerCase())) {
    throw new Error("Only a requested reviewer or repository owner can submit a verdict.");
  }
  if (diffIdentity && !/^(?:[0-9a-f]{64}|empty)$/.test(diffIdentity.diffHash ?? "")) {
    throw new Error("The current diff identity is invalid.");
  }
  if (decision === "approval" && diffIdentity?.opaqueBinary) {
    throw new Error("Review the opaque binary change at the current head before approving.");
  }
  if (action && (!thread || !canResolveThread(viewer, review, thread.root))) {
    throw new Error("Only the discussion starter, review author or repository owner can change resolution.");
  }
  if (!review.channelId) throw new Error("This review has no channel for stock Buzz discussion messages.");
  const target = thread?.root;
  const commit = target?.commit ?? review.commit;
  const line = target?.anchor ?? anchor ?? null;
  const recipients = [...new Set([review.owner, review.author, target?.author].filter(Boolean))];
  const conversation = review.conversationId;
  if (conversation && !HEX64.test(conversation)) throw new Error("The review's channel conversation is invalid.");
  // NIP-10 parents must be channel events. A global kind-1618 root or legacy
  // kind-1 note cannot parent a kind-9 reply on the Buzz relay.
  const channelParent = conversation ?? (target?.event?.kind === 9 ? target.id : null);
  return {
    kind: 9,
    content: body,
    tags: [
      ["h", review.channelId],
      ["e", review.id, "", "review"],
      ...(channelParent ? [
        ["e", conversation ?? target.id, "", "root"],
        ["e", channelParent, "", "reply"],
      ] : []),
      ...(target ? [["review-reply", target.id]] : []),
      ["a", review.repoAddress],
      ...recipients.map((pubkey) => ["p", pubkey]),
      ...(commit ? [["c", commit]] : []),
      ...((decision || frameDecision) && diffIdentity ? [["diff-epoch", diffIdentity.diffHash]] : []),
      ["t", REVIEW_PROTOCOL],
      ...(decision ? [["t", decision]] : []),
      ...(action ? [["t", `review-thread-${action}`]] : []),
      ...(frameDecision ? [["frame-decision", frameDecision]] : []),
      ...(line?.frame ? VisualReview.frameAnchorTags(line.frame) : line ? [
        ["t", "inline-comment"],
        ["file", line.path],
        ["side", line.side],
        ["line", String(line.line)],
      ] : []),
    ],
  };
}

export function reviewRequestInput(review, viewer, reviewers) {
  if (!allowedActors(review).has(viewer?.toLowerCase())) {
    throw new Error("Only the review author or repository owner can request reviewers.");
  }
  const requested = [...new Set((Array.isArray(reviewers) ? reviewers : [reviewers])
    .map((value) => String(value).trim().toLowerCase()))];
  if (!requested.length || requested.length > 16 || requested.some((value) => !HEX64.test(value))) {
    throw new Error("Enter 1–16 exact reviewer public keys.");
  }
  if (requested.includes(review.author.toLowerCase())) throw new Error("The review author cannot review their own change.");
  if (!review.channelId) throw new Error("This review has no channel for stock Buzz review requests.");
  return {
    kind: 9,
    content: `Requested review from ${requested.map((key) => key.slice(0, 8)).join(", ")}.`,
    tags: [
      ["h", review.channelId], ["e", review.id, "", "review"],
      ...(review.conversationId ? [["e", review.conversationId, "", "root"], ["e", review.conversationId, "", "reply"]] : []),
      ["a", review.repoAddress], ["c", review.commit],
      ...requested.map((pubkey) => ["p", pubkey]),
      ["t", REVIEW_PROTOCOL], ["t", "review-request"],
    ],
  };
}

// A stock plugin cannot sign the NIP-34 kind-1618 root that defines a review,
// so it queues one instead: a signed kind-9 request that the canonical
// CLI/worker turns into the root. One root kind, one ledger, no plugin-side
// review identity.
export const REVIEW_OPEN_LABEL = "review-open";

const MAX_OPEN_BODY = 20_000;
const MAX_OPEN_SUBJECT = 500;
const MAX_CLONES = 5;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function repoAddressParts(value) {
  const parts = String(value ?? "").trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts[0] !== "30617") return null;
  const owner = parts[1].toLowerCase();
  if (!HEX64.test(owner)) return null;
  const repoId = parts[2] ?? "";
  if (parts.length === 3 && !repoId.trim()) return null;
  return { owner, repoId: repoId.trim() };
}

export function reviewOpenInput(options) {
  const viewer = String(options?.viewer ?? "").toLowerCase();
  if (!HEX64.test(viewer)) throw new Error("Connect a Buzz identity before requesting a review root.");
  const channelId = String(options?.channelId ?? "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(channelId)) throw new Error("Choose the channel that owns this review.");
  const repo = repoAddressParts(options?.repoAddress);
  if (!repo) throw new Error("Enter a repository address like 30617:<owner key>[:<repo id>].");
  const subject = String(options?.subject ?? "").trim();
  if (!subject || subject.length > MAX_OPEN_SUBJECT) throw new Error(`Enter a subject of 1\u2013${MAX_OPEN_SUBJECT} characters.`);
  const body = String(options?.body ?? "");
  if (body.length > MAX_OPEN_BODY) throw new Error(`The description must stay under ${MAX_OPEN_BODY} characters.`);
  const commit = String(options?.commit ?? "").trim().toLowerCase();
  if (!COMMIT.test(commit)) throw new Error("Enter the full head commit to review.");
  const mergeBase = String(options?.mergeBase ?? "").trim().toLowerCase();
  if (mergeBase && !COMMIT.test(mergeBase)) throw new Error("Enter the merge base as a full commit.");
  const branchName = String(options?.branchName ?? "").trim().slice(0, 200);
  const clones = [...new Set((options?.cloneUrls ?? []).map((url) => String(url).trim()).filter(Boolean))];
  if (!clones.length || clones.length > MAX_CLONES) throw new Error(`Enter 1\u2013${MAX_CLONES} clone URLs.`);
  for (const url of clones) {
    if (!/^(https|file):\/\/\S+$/.test(url) || url.length > 2_048) throw new Error(`Clone URL is not a supported address: ${url}`);
  }
  const reviewers = [...new Set((options?.reviewers ?? []).map((key) => String(key).trim().toLowerCase()).filter(Boolean))];
  if (reviewers.length > 16 || reviewers.some((key) => !HEX64.test(key))) throw new Error("Enter up to 16 exact reviewer public keys.");
  if (reviewers.includes(viewer)) throw new Error("The review author cannot review their own change.");
  const requestId = globalThis.crypto?.randomUUID?.() ?? `${commit.slice(0, 24)}-request`;
  return {
    kind: 9,
    content: body.trim(),
    tags: [
      ["h", channelId],
      ["t", REVIEW_PROTOCOL],
      ["t", REVIEW_OPEN_LABEL],
      ["request-id", requestId],
      ["subject", subject],
      ["a", `30617:${repo.owner}${repo.repoId ? `:${repo.repoId}` : ""}`],
      ["c", commit],
      ...(mergeBase ? [["merge-base", mergeBase]] : []),
      ...(branchName ? [["branch-name", branchName]] : []),
      ...clones.map((url) => ["clone", url]),
      ["p", repo.owner],
      ["p", viewer],
      ...reviewers.map((key) => ["p", key]),
    ],
  };
}

export function parseReviewOpen(event, channelId) {
  if (!event || event.kind !== 9 || !HEX64.test(String(event.id ?? ""))) return null;
  const tags = Array.isArray(event.tags) ? event.tags : [];
  const roles = tags.filter((tag) => tag[0] === "t").map((tag) => tag[1]);
  if (!roles.includes(REVIEW_OPEN_LABEL) || !roles.includes(REVIEW_PROTOCOL)) return null;
  const h = tags.filter((tag) => tag[0] === "h").map((tag) => tag[1]);
  if (h.length !== 1 || h[0] !== channelId) return null;
  const repo = repoAddressParts(tags.find((tag) => tag[0] === "a")?.[1]);
  const commit = String(tags.find((tag) => tag[0] === "c")?.[1] ?? "").toLowerCase();
  const subject = String(tags.find((tag) => tag[0] === "subject")?.[1] ?? "").trim();
  const requestId = String(tags.find((tag) => tag[0] === "request-id")?.[1] ?? "");
  if (!repo || !COMMIT.test(commit) || !subject || subject.length > MAX_OPEN_SUBJECT) return null;
  if (typeof event.content !== "string" || event.content.length > MAX_OPEN_BODY) return null;
  const mergeBase = String(tags.find((tag) => tag[0] === "merge-base")?.[1] ?? "").toLowerCase();
  return {
    id: event.id,
    pubkey: String(event.pubkey ?? "").toLowerCase(),
    channelId,
    requestId,
    repoAddress: `30617:${repo.owner}${repo.repoId ? `:${repo.repoId}` : ""}`,
    owner: repo.owner,
    repoId: repo.repoId,
    commit,
    mergeBase: COMMIT.test(mergeBase) ? mergeBase : null,
    branchName: String(tags.find((tag) => tag[0] === "branch-name")?.[1] ?? "").slice(0, 200),
    cloneUrls: tags.filter((tag) => tag[0] === "clone").map((tag) => tag[1]).filter((url) => /^(https|file):\/\//.test(url)).slice(0, MAX_CLONES),
    subject,
    body: event.content,
    reviewers: tags.filter((tag) => tag[0] === "p").map((tag) => String(tag[1]).toLowerCase()).filter((key) => key !== repo.owner && key !== String(event.pubkey).toLowerCase()),
  };
}

// Callers supply signature-verified events. Only a scoped root or an explicit
// result from the requester, repository owner or configured worker completes it.
export function reviewOpenSatisfied(requests, events, servicePubkeys = SERVICE_KEYS) {
  return (requests ?? []).filter((request) => !(events ?? []).some((event) => {
    const trusted = new Set([request.pubkey, request.owner, ...servicePubkeys]);
    if (!HEX64.test(event?.id ?? "") || !HEX64.test(event?.pubkey ?? "") || !trusted.has(event.pubkey)) return false;
    const tags = Array.isArray(event.tags) ? event.tags : [];
    const exact = (name, value) => {
      const matches = tags.filter((tag) => tag[0] === name);
      return matches.length === 1 && matches[0][1] === value;
    };
    if (!exact("h", request.channelId) || !exact("a", request.repoAddress) || !exact("c", request.commit)) return false;
    const references = tags.filter((tag) => tag[0] === "e" && tag[3] === "review-request");
    if (references.length !== 1 || references[0][1] !== request.id) return false;
    if (event.kind === 1618) return true;
    const roots = tags.filter((tag) => tag[0] === "e" && tag[3] === "review-root");
    return event.kind === 9 &&
      tags.some((tag) => tag[0] === "t" && tag[1] === REVIEW_PROTOCOL) &&
      tags.some((tag) => tag[0] === "t" && tag[1] === "review-open-result") &&
      roots.length === 1 && HEX64.test(roots[0][1]) && roots[0][1] !== request.id;
  }));
}

export function reviewOpenCommand(request) {
  if (!request || !HEX64.test(request.owner ?? "")) throw new Error("The review request has no repository owner.");
  if (!request.repoId) throw new Error("The repository address has no repo id, so the canonical CLI cannot open it. Use 30617:<owner>:<repo id>.");
  if (!COMMIT.test(request.commit ?? "")) throw new Error("The review request has no usable head commit.");
  if (!Array.isArray(request.cloneUrls) || !request.cloneUrls.length) throw new Error("The review request has no clone URL.");
  return [
    "pr", "open",
    "--repo-owner", request.owner,
    "--repo-id", request.repoId,
    "--subject", request.subject,
    "--body-file", "-",
    "--commit", request.commit,
    ...(request.mergeBase ? ["--merge-base", request.mergeBase] : []),
    ...(request.branchName ? ["--branch-name", request.branchName] : []),
    ...request.cloneUrls.flatMap((url) => ["--clone", url]),
    "--channel", request.channelId,
    ...request.reviewers.flatMap((key) => ["--to", key]),
    "--label", REVIEW_OPEN_LABEL,
  ];
}

export const CHANGE_STATUS_TYPE = "enrichlayer.change_status.v1";
export const SERVICE_CONFIG_TYPE = "enrichlayer.service_keys.v1";
export const SERVICE_CONFIG_STORAGE = "enrichlayer.review.service-keys.dev.v1";
// No service or rotation authority is trusted by default.
export const SERVICE_ROOT_KEYS = [];
export const SERVICE_KEY_CHANNEL = null;
export const SERVICE_KEYS = [];
const CI_STATES = new Set(["queued", "running", "passed", "failed", "cancelled", "interrupted"]);
const TASK_STATES = new Set(["would_execute", "reused", "blocked", "executed", "passed", "failed", "refused", "cancelled", "indeterminate"]);
const MERGE_STATES = new Set(["none", "requested", "merged", "refused"]);

function boundedString(value, maximum, fallback = "") {
  return typeof value === "string" && value.length <= maximum ? value : fallback;
}

function serviceKeyList(value) {
  if (!Array.isArray(value) || value.length > 64) return null;
  const keys = [...new Set(value.map((key) => typeof key === "string" ? key.toLowerCase() : ""))];
  return keys.every((key) => HEX64.test(key)) ? keys : null;
}

// Configuration is trusted only from a root key shipped by the team release.
// The artifact's own service list cannot promote itself into a root of trust.
export function serviceKeyConfig(event, rootPubkeys) {
  const roots = new Set((rootPubkeys ?? []).map((key) => key.toLowerCase()));
  if (event?.kind !== 45010 || !roots.has(event.pubkey?.toLowerCase()) ||
    tag(event, "type") !== SERVICE_CONFIG_TYPE || !HEX64.test(event.id ?? "")) return null;
  try {
    const value = JSON.parse(event.content);
    const servicePubkeys = serviceKeyList(value?.servicePubkeys);
    if (value?.version !== 1 || !servicePubkeys) return null;
    return { id: event.id, channelId: tag(event, "h"), servicePubkeys, updatedAt: event.created_at };
  } catch { return null; }
}

// Team trust: the newest artifact signed by one of the shipped roots decides
// which service keys are trusted. An anchored team with no published artifact
// trusts nothing (an empty set), which is how the UI can tell "configured but
// silent" apart from "not configured at all" (null).
// Shipped keys are filtered per entry: one stale literal must not silently
// disable the whole trusted set (an artifact, by contrast, is all-or-nothing
// because it is authoritative).
function directServiceKeys(value) {
  if (!Array.isArray(value) || value.length > 64) return [];
  const keys = value
    .filter((key) => typeof key === "string" && HEX64.test(key))
    .map((key) => key.toLowerCase());
  return [...new Set(keys)];
}

export function teamServiceTrust(events, rootPubkeys, directKeys = []) {
  const direct = directServiceKeys(directKeys);
  if (!Array.isArray(rootPubkeys) || rootPubkeys.length === 0) {
    return direct.length > 0 ? new Set(direct) : null;
  }
  const current = (events ?? [])
    .map((event) => serviceKeyConfig(event, rootPubkeys))
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const keys = new Set(current?.servicePubkeys ?? []);
  for (const key of direct) keys.add(key);
  return keys;
}

// Per-device development configuration is never mistaken for team trust.
export function serviceKeyOverride(storage) {
  try {
    const value = JSON.parse(storage.getItem(SERVICE_CONFIG_STORAGE) ?? "null");
    if (!value || value.development !== true) return null;
    const rootPubkeys = serviceKeyList(value.rootPubkeys);
    const servicePubkeys = serviceKeyList(value.servicePubkeys);
    if (!rootPubkeys || !servicePubkeys || typeof value.channelId !== "string" || value.channelId.length > 128) return null;
    return { development: true, channelId: value.channelId, rootPubkeys, servicePubkeys };
  } catch { return null; }
}

export function parseChangeStatus(event, trustedPubkeys) {
  const trusted = trustedPubkeys instanceof Set ? trustedPubkeys : new Set(trustedPubkeys ?? []);
  if (event?.kind !== 45010 || !HEX64.test(event.id ?? "") ||
    !trusted.has(event.pubkey?.toLowerCase()) || tag(event, "type") !== CHANGE_STATUS_TYPE ||
    !HEX64.test(tag(event, "root") ?? "") || !tag(event, "h")) return null;
  try {
    const value = JSON.parse(event.content);
    if (value?.version !== 1 || value.changeId !== tag(event, "root") ||
      typeof value.repo !== "string" || !value.repo || value.repo.length > 512 ||
      !COMMIT.test(value.headSha ?? "") || !CI_STATES.has(value.ci?.state)) return null;
    const tasks = (Array.isArray(value.ci.tasks) ? value.ci.tasks : []).slice(0, 200).map((task) => ({
      name: boundedString(task?.name, 200),
      state: TASK_STATES.has(task?.state) ? task.state : "indeterminate",
      detail: boundedString(task?.detail, 4000),
      reusedFrom: boundedString(task?.reusedFrom, 200),
      logExcerpt: boundedString(task?.logExcerpt, 8000),
      logUrl: /^https:\/\//.test(task?.logUrl ?? "") ? task.logUrl : "",
      startedAt: typeof task?.startedAt === "string" ? task.startedAt : null,
      endedAt: typeof task?.endedAt === "string" ? task.endedAt : null,
    })).filter((task) => task.name);
    const gates = (Array.isArray(value.gates) ? value.gates : []).slice(0, 50).map((gate) => ({
      id: boundedString(gate?.id, 100),
      state: ["pass", "fail", "waiting"].includes(gate?.state) ? gate.state : "waiting",
      reason: boundedString(gate?.reason, 1000),
    })).filter((gate) => gate.id);
    const merge = {
      state: MERGE_STATES.has(value.merge?.state) ? value.merge.state : "none",
      requestedBy: HEX64.test(value.merge?.requestedBy ?? "") ? value.merge.requestedBy.toLowerCase() : null,
      mergeSha: COMMIT.test(value.merge?.mergeSha ?? "") ? value.merge.mergeSha : null,
      requestHeadSha: COMMIT.test(value.merge?.requestHeadSha ?? "") ? value.merge.requestHeadSha : null,
      reason: boundedString(value.merge?.reason, 4000),
    };
    return {
      id: event.id,
      signer: event.pubkey.toLowerCase(),
      createdAt: event.created_at,
      channelId: tag(event, "h"),
      changeId: value.changeId,
      repo: value.repo,
      headSha: value.headSha,
      ci: {
        state: value.ci.state,
        runId: boundedString(value.ci.runId, 200),
        updatedAt: boundedString(value.ci.updatedAt, 100),
        tasks,
      },
      gates,
      merge,
    };
  } catch { return null; }
}

export function statusForReview(events, review, trustedPubkeys) {
  const records = events.map((event) => parseChangeStatus(event, trustedPubkeys))
    .filter((record) => record?.changeId === review.id && record.channelId === review.channelId)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
  const record = records[0] ?? null;
  return record ? { ...record, stale: record.headSha !== review.commit } : null;
}

export function mergeRequestInput(review, viewer) {
  if (!HEX64.test(viewer ?? "")) throw new Error("A connected Buzz identity is required.");
  if (!review.channelId || !COMMIT.test(review.commit ?? "")) throw new Error("The review has no valid channel or head commit.");
  const tags = [["h", review.channelId], ["e", review.id, "", "review"]];
  if (review.conversationId) {
    if (!HEX64.test(review.conversationId)) throw new Error("The review's coding conversation is invalid.");
    tags.push(["e", review.conversationId, "", "root"], ["e", review.conversationId, "", "reply"]);
  }
  tags.push(["a", review.repoAddress], ["c", review.commit],
    ...[...new Set([review.owner, review.author].filter(Boolean))].map((pubkey) => ["p", pubkey]),
    ["t", REVIEW_PROTOCOL], ["t", "merge-requested"]);
  return { kind: 9, content: `Merge requested for ${review.title} at ${review.commit}.`, tags };
}

export function parseBundle(event) {
  if (event?.kind !== 1 || roles(event).length !== 1 || roles(event)[0] !== "review-bundle") return null;
  const memberIds = tags(event, "e")
    .filter((value) => value[3] === "bundle-member" && HEX64.test(value[1]))
    .map((value) => value[1].toLowerCase());
  const repository = tag(event, "a");
  if (memberIds.length < 2 || new Set(memberIds).size !== memberIds.length || !ownerFromAddress(repository)) {
    return null;
  }
  return {
    id: event.id,
    author: event.pubkey,
    repository,
    title: tag(event, "subject") || "JJ review bundle",
    memberIds,
    event,
  };
}

export function hasOpaqueBinaryChange(diff) {
  let declaresBinary = false;
  let carriesPayload = false;
  const opaque = () => declaresBinary && !carriesPayload;
  for (const raw of String(diff).split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line.startsWith("diff --git ")) {
      if (opaque()) return true;
      declaresBinary = false;
      carriesPayload = false;
    } else if (line.startsWith("Binary files ") && line.endsWith(" differ")) {
      declaresBinary = true;
    } else if (line === "GIT binary patch") {
      declaresBinary = true;
      carriesPayload = true;
    }
  }
  return opaque();
}

async function changedContentHash(diff) {
  const material = [];
  let inHunk = false;
  for (const raw of diff.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (!line) continue;
    if (line.startsWith("diff --git ")) {
      inHunk = false;
      material.push(line);
    } else if (line.startsWith("@@")) {
      inHunk = true;
    } else if (!line.startsWith("index ") && !(!inHunk && (line.startsWith("--- ") || line.startsWith("+++ "))) && !(inHunk && line.startsWith(" "))) {
      material.push(line);
    }
  }
  return sha256(material.join("\n"));
}

export async function diffHunkEpochs(diff) {
  const result = [];
  let header = null;
  let path = "";
  let metadata = [];
  let body = null;
  let sawHunk = false;
  const identity = async (lines) => sha256(lines.join("\n"));
  const flushHunk = async () => {
    if (header !== null && body !== null) result.push({ path, hunkEpoch: await identity([header, ...metadata, "@@", ...body]) });
    body = null;
  };
  const flushFile = async () => {
    await flushHunk();
    if (header !== null && !sawHunk) result.push({ path, hunkEpoch: await identity([header, ...metadata]) });
  };
  for (const raw of String(diff).split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line.startsWith("diff --git ")) {
      await flushFile();
      header = line;
      const rest = line.slice("diff --git ".length);
      const split = rest.lastIndexOf(" b/");
      path = split === -1 ? rest : rest.slice(split + 3);
      metadata = [];
      sawHunk = false;
    } else if (header !== null && line.startsWith("@@")) {
      await flushHunk();
      body = [];
      sawHunk = true;
    } else if (header !== null && line) {
      if (body !== null) body.push(line);
      else if (!line.startsWith("index ")) {
        if (line.startsWith("+++ ")) {
          if (line.startsWith("+++ b/")) path = line.slice(6);
        } else if (!line.startsWith("--- ")) metadata.push(line);
      }
    }
  }
  await flushFile();
  return result;
}

async function runPatchId(host, diff, signal) {
  let output = "";
  let child;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 30_000);
  const stop = () => child?.kill();
  timeout.signal.addEventListener("abort", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    child = await host.spawn("git", {
      args: ["patch-id", "--stable"],
      onStdout(chunk) {
        output += chunk;
        if (output.length > 4096) timeout.abort(new Error("git patch-id returned too much output."));
      },
      onStderr() {},
    });
    await child.end(diff);
    const code = await child.exited;
    if (timeout.signal.aborted || signal?.aborted) throw timeout.signal.reason ?? signal.reason;
    if (code !== 0) return null;
    const id = output.trim().split(/\s+/)[0];
    if (!id) return "no-textual-hunks";
    return /^[0-9a-f]{40,64}$/.test(id) ? id : null;
  } finally {
    clearTimeout(timer);
    timeout.signal.removeEventListener("abort", stop);
    signal?.removeEventListener("abort", stop);
  }
}

// Canonical identity: stable patch-id plus whitespace-exact
// changed content. An opaque binary marker can never carry an approval.
export async function computeDiffIdentity(host, diff, signal) {
  if (typeof host?.spawn !== "function") throw new Error("Diff identity requires the desktop Git host.");
  if (diff.length > MAX_DIFF) throw new Error("This diff is too large to identify.");
  signal?.throwIfAborted();
  const opaqueBinary = hasOpaqueBinaryChange(diff);
  if (!diff.trim()) return { diffHash: "empty", hunks: [], opaqueBinary };
  const structural = diff.split("\n").some((line) => line.startsWith("@@"))
    ? await runPatchId(host, diff, signal)
    : "no-textual-hunks";
  if (!structural) throw new Error("Git could not compute a stable patch identity.");
  return {
    diffHash: await sha256(`${structural}:${await changedContentHash(diff)}`),
    hunks: await diffHunkEpochs(diff),
    opaqueBinary,
  };
}

export function bundleVerdictInput(bundle, members, viewer, decision, content, diffIdentities = null) {
  if (!["bundle-approval", "bundle-changes-requested"].includes(decision)) {
    throw new Error("Unknown bundle decision.");
  }
  const body = String(content ?? "").trim();
  if (!body || body.length > 60_000) throw new Error("Write a bundle verdict summary.");
  if (members.length < 2 || !members.every((member) => reviewActors(member).has(viewer?.toLowerCase()))) {
    throw new Error("Only a reviewer of every bundle member can submit a bundle verdict.");
  }
  const repository = bundle.repository;
  const channelId = members[0].channelId;
  if (!channelId || !members.every((member) => member.repoAddress === repository && member.channelId === channelId && COMMIT.test(member.commit ?? ""))) {
    throw new Error("Bundle members must share one repository and channel with valid current heads.");
  }
  if (diffIdentities) {
    for (const member of members) {
      const identity = diffIdentities[member.id];
      if (!identity || !/^(?:[0-9a-f]{64}|empty)$/.test(identity.diffHash ?? "")) {
        throw new Error("Compute every member's diff identity before submitting a bundle verdict.");
      }
      if (decision === "bundle-approval" && identity.opaqueBinary) {
        throw new Error("An opaque binary change requires a new review at the current head.");
      }
    }
  }
  const conversation = members[0].conversationId;
  return {
    kind: 9,
    content: body,
    tags: [
      ["h", channelId],
      ["e", bundle.id, "", "bundle"],
      ...(conversation ? [["e", conversation, "", "root"], ["e", conversation, "", "reply"]] : []),
      ["a", repository],
      ...[...new Set(members.flatMap((member) => [member.owner, member.author]))].map((pubkey) => ["p", pubkey]),
      ["t", REVIEW_PROTOCOL],
      ["t", decision],
      ...members.map((member) => ["member-head", member.id, member.commit]),
      ...(diffIdentities ? members.map((member) => ["member-diff", member.id, diffIdentities[member.id].diffHash]) : []),
    ],
  };
}

export function bundleVerdict(event, bundle, members, diffIdentities = null) {
  if (!bundle || !event || ![1, 9].includes(event.kind)) return null;
  if (event.kind === 9 && !isStockReview(event)) return null;
  const decision = roles(event).filter((role) =>
    ["bundle-approval", "bundle-changes-requested"].includes(role)
  );
  const associated = event.kind === 1
    ? event.tags.some((value) => value[0] === "e" && value[1] === bundle.id && value[3] === "root")
    : event.tags.some((value) => value[0] === "e" && value[1] === bundle.id && value[3] === "bundle") &&
      tags(event, "h").length === 1 && tag(event, "h") === members[0]?.channelId;
  if (decision.length !== 1 || tag(event, "a") !== bundle.repository || !associated) {
    return null;
  }
  const heads = tags(event, "member-head").map((value) => ({ id: value[1]?.toLowerCase(), commit: value[2] }));
  if (heads.length !== members.length || new Set(heads.map((head) => head.id)).size !== heads.length) {
    return null;
  }
  const byId = new Map(members.map((member) => [member.id, member]));
  if (heads.some((head) => !byId.has(head.id) || !COMMIT.test(head.commit ?? ""))) return null;
  const memberDiffs = new Map(tags(event, "member-diff").map((value) => [value[1]?.toLowerCase(), value[2]]));
  const current = heads.every((head) => {
    const member = byId.get(head.id);
    if (member.commit === head.commit) return true;
    const identity = diffIdentities?.[member.id];
    return Boolean(identity && memberDiffs.get(member.id) === identity.diffHash && !identity.opaqueBinary);
  });
  const trusted = members.every((member) => reviewActors(member).has(event.pubkey.toLowerCase()));
  return {
    id: event.id,
    decision: decision[0],
    current,
    carried: heads.some((head) => byId.get(head.id).commit !== head.commit) && current,
    trusted,
    memberHeads: heads,
    memberVerdicts: tags(event, "e")
      .filter((value) => value[3] === "member-verdict")
      .map((value) => value[1]),
    createdAt: event.created_at,
  };
}

export function parseDiff(text) {
  if (typeof text !== "string" || text.length > MAX_DIFF) throw new Error("This diff is too large to show.");
  const files = [];
  let file = null;
  let oldLine = 0;
  let newLine = 0;
  let lines = 0;
  const finish = () => {
    if (file) files.push(file);
    file = null;
  };
  for (const line of text.split("\n")) {
    if (line.startsWith("diff --git ")) {
      finish();
      file = { path: null, rows: [] };
      oldLine = 0;
      newLine = 0;
      continue;
    }
    if (!file) continue;
    if (!file.rows.length && line.startsWith("--- ")) {
      const raw = line.slice(4);
      file.oldPath = raw === "/dev/null" ? null : cleanPath(raw.replace(/^a\//, ""));
      if (raw !== "/dev/null" && !file.oldPath) throw new Error("The diff contains an unsafe file path.");
      continue;
    }
    if (!file.rows.length && line.startsWith("+++ ")) {
      const raw = line.slice(4);
      file.newPath = raw === "/dev/null" ? null : cleanPath(raw.replace(/^b\//, ""));
      if (raw !== "/dev/null" && !file.newPath) throw new Error("The diff contains an unsafe file path.");
      file.path = file.newPath ?? file.oldPath;
      if (!file.path) throw new Error("The diff contains an unsafe file path.");
      continue;
    }
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      file.rows.push({ type: "hunk", text: line });
      continue;
    }
    if (line.startsWith("\\")) continue;
    if (!file.path || (!oldLine && !newLine)) continue;
    if (++lines > 100_000) throw new Error("This diff has too many lines to show.");
    if (line.startsWith(" ")) {
      file.rows.push({ type: "context", oldLine: oldLine++, newLine: newLine++, text: line.slice(1) });
    } else if (line.startsWith("-")) {
      file.rows.push({ type: "old", oldLine: oldLine++, text: line.slice(1) });
    } else if (line.startsWith("+")) {
      file.rows.push({ type: "new", newLine: newLine++, text: line.slice(1) });
    }
  }
  finish();
  return files.filter((value) => value.path);
}

export function splitDiffRows(rows) {
  const paired = [];
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    if (row.type === "hunk" || row.type === "context") {
      paired.push({ left: row, right: row });
      index++;
      continue;
    }
    if (row.type === "old") {
      const oldRows = [];
      const newRows = [];
      while (rows[index]?.type === "old") oldRows.push(rows[index++]);
      while (rows[index]?.type === "new") newRows.push(rows[index++]);
      const count = Math.max(oldRows.length, newRows.length);
      for (let offset = 0; offset < count; offset++) {
        paired.push({ left: oldRows[offset] ?? null, right: newRows[offset] ?? null });
      }
      continue;
    }
    paired.push({ left: null, right: row });
    index++;
  }
  return paired;
}

// NIP-34 roots are stored as global repository events even when they carry h.
// A server #h query excludes those rows. Discover the viewer's review requests
// and authored reviews, then apply the signed channel tag locally.
export async function discoverReviewPage(session, channel, cursor) {
  if (!HEX64.test(session.viewer ?? "")) throw new Error("A connected identity is required to discover reviews.");
  const limit = cursor?.limit ?? 50;
  const page = cursor ? { until: cursor.until, limit } : { limit };
  const events = await readConfirmedReviews(session, [
    { kinds: [1618], "#p": [session.viewer], ...page },
    { kinds: [1618], authors: [session.viewer], ...page },
    ...(SERVICE_KEYS.length ? [{ kinds: [1618], authors: SERVICE_KEYS, ...page }] : []),
  ]);
  const roots = [...new Map(events.filter(event => event.kind === 1618).map(event => [event.id, event])).values()];
  const requested = event => tags(event, "p").some(value => value[1] === session.viewer);
  const signed = event => event.pubkey === session.viewer;
  const worker = event => SERVICE_KEYS.includes(event.pubkey);
  // The relay combines three newest-first filters. Start the next page at the
  // newest unfinished boundary so a busy worker cannot skip a personal review.
  const boundaries = [requested, signed, worker].flatMap(matches => {
    const times = roots.filter(matches).map(event => event.created_at).filter(Number.isInteger).sort((a, b) => b - a);
    return times.length >= limit ? [times[limit - 1]] : [];
  });
  const until = boundaries.length ? Math.max(...boundaries) : null;
  const tied = until !== null && until === cursor?.until;
  const crowded = tied && limit === 500;
  const next = until === null ? null : { until: crowded ? until - 1 : until, limit: tied && !crowded ? 500 : 50 };
  const reviews = roots.filter(event => {
    const destinations = tags(event, "h");
    return destinations.length === 1 && destinations[0][1] === channel &&
      (requested(event) || signed(event) || signedChangeAuthor(event) === session.viewer);
  });
  return { reviews, next, crowded };
}

// A clipped history can omit either a head update or an earlier reviewer request.
async function readFeedMemberHistory(read, ids, channels) {
  const limit = 500;
  const updates = [1619, 1630, 1631, 1632, 1633];
  const events = await read([
    { kinds: [1], "#e": ids, limit }, { kinds: [9], "#e": ids, "#h": channels, limit },
    { kinds: updates, "#E": ids, limit }, { kinds: updates, "#e": ids, limit },
  ]);
  return [events.filter((e) => e.kind === 1), events.filter((e) => e.kind === 9), events.filter((e) => updates.includes(e.kind))]
    .some((rows) => rows.length >= limit) ? null : events;
}

async function readFeedBundleDecisions(read, candidates, history, channels) {
  const decisions = new Map();
  const bundles = history.map(parseBundle).filter((bundle) => bundle && HEX64.test(bundle.id) &&
    bundle.memberIds.some((id) => candidates.has(id)));
  if (!bundles.length) return decisions;
  const models = new Map(candidates);
  const missing = [...new Set(bundles.flatMap((bundle) => bundle.memberIds).filter((id) => !models.has(id)))];
  const limit = 500;
  if (missing.length > limit || bundles.length >= limit) return null;
  if (missing.length) {
    const roots = (await read([{ kinds: [1618], ids: missing, limit: missing.length }])).filter((event) =>
      event.kind === 1618 && missing.includes(event.id) && tags(event, "h").length === 1 && channels.has(tag(event, "h")));
    if (roots.length) {
      const changes = await readFeedMemberHistory(read, roots.map((root) => root.id), [...channels]);
      if (!changes) return null;
      for (const root of roots) {
        try { models.set(root.id, reviewModel(root, changes)); } catch { /* An invalid member cannot satisfy the bundle. */ }
      }
    }
  }
  const ids = bundles.map((bundle) => bundle.id);
  const verdicts = await read([
    { kinds: [1], "#e": ids, "#t": ["bundle-approval", "bundle-changes-requested"], limit },
    { kinds: [9], "#e": ids, "#h": [...channels], "#t": ["bundle-approval", "bundle-changes-requested"], limit },
  ]);
  if ([1, 9].some((kind) => verdicts.filter((event) => event.kind === kind).length >= limit)) return null;
  for (const bundle of bundles) {
    const members = bundle.memberIds.map((id) => models.get(id));
    if (!members.every((member) => member && member.repoAddress === bundle.repository && member.channelId === members[0]?.channelId)) continue;
    for (const event of verdicts) {
      const verdict = bundleVerdict(event, bundle, members);
      if (!verdict?.trusted || !verdict.current) continue;
      for (const member of members) {
        if (!decisions.has(member.id)) decisions.set(member.id, new Set());
        decisions.get(member.id).add(event.pubkey.toLowerCase());
      }
    }
  }
  return decisions;
}

// Reviews owns the same signer, revision, membership and verdict checks used by the workspace.
// A capped history cannot establish that a verdict is still outstanding.
export async function readReviewDecisionFeed(session, channelIds, servicePubkeys = [], audience = "mine") {
  if (!HEX64.test(session.viewer ?? "")) throw new Error("A connected reviewer is required.");
  const viewer = session.viewer.toLowerCase();
  const channels = new Set(channelIds);
  if (!channels.size) return { status: "ready", items: [], limited: false };
  const read = (filters) => readConfirmedReviews(session, filters);
  const limit = 50;
  const requestedFrom = audience === "team" ? {} : { "#p": [viewer] };
  const events = await read([
    { kinds: [1618], ...requestedFrom, limit },
    { kinds: [1, 9], "#t": ["review-request"], ...requestedFrom, limit },
  ]);
  const roots = new Map(events.filter((event) => event.kind === 1618).map((event) => [event.id, event]));
  const requests = events.filter((event) => [1, 9].includes(event.kind) && roles(event).includes("review-request"));
  const missing = new Set(requests.flatMap((event) => tags(event, "e")
    .filter((entry) => entry[3] === (event.kind === 1 ? "root" : "review") && HEX64.test(entry[1]) && !roots.has(entry[1]))
    .map((entry) => entry[1])));
  let limited = roots.size >= limit || requests.length >= limit || missing.size > limit;
  if (missing.size) {
    const ids = [...missing].slice(0, limit);
    for (const event of await read([{ kinds: [1618], ids, limit: ids.length }])) {
      if (event.kind === 1618 && ids.includes(event.id)) roots.set(event.id, event);
    }
  }
  const eligible = [...roots.values()].filter((event) => tags(event, "h").length === 1 && channels.has(tag(event, "h")));
  const ids = eligible.map((event) => event.id);
  if (!ids.length) return { status: "ready", items: [], limited };
  const history = await readFeedMemberHistory(read, ids, [...channels]);
  if (!history) return { status: "ready", items: [], limited: true };
  const models = new Map();
  for (const root of eligible) {
    try { models.set(root.id, reviewModel(root, history)); } catch { limited = true; }
  }
  const bundles = await readFeedBundleDecisions(read, models, history, channels);
  if (!bundles) return { status: "ready", items: [], limited: true };
  const observedAt = Date.now();
  const items = [];
  for (const root of eligible) {
    const model = models.get(root.id);
    if (!model) continue;
    const decided = new Set([...model.approvals, ...model.changeRequests].map((entry) => entry.author.toLowerCase()));
    for (const signer of bundles.get(model.id) ?? []) decided.add(signer);
    const pending = model.reviewers.filter((key) => !decided.has(key));
    const requested = pending.includes(viewer);
    if (!pending.length || (audience !== "team" && !requested)) continue;
    const references = root.tags.filter(([key]) => ["issue", "r", "linear"].includes(key));
    const issueKeys = new Set(references.flatMap(([key, value]) => {
      if (typeof value !== "string") return [];
      if (key === "issue" && /^[A-Z][A-Z0-9]*-[1-9]\d*$/.test(value)) return [value];
      const match = /^https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-[1-9]\d*)(?:[/?#]|$)/.exec(value);
      return match ? [match[1].toUpperCase()] : [];
    }));
    const frames = VisualReview.visualReviewMessages(history, model, VisualReview.visualReviewSigners(model, servicePubkeys));
    items.push({ channelId: model.channelId, reviewId: model.id, title: model.title, head: model.commit,
      requested, canDecide: reviewActors(model).has(viewer), repo: model.repoAddress.split(":").slice(2).join(":"),
      ...(model.conversationId ? { threadId: model.conversationId } : {}),
      ...(issueKeys.size === 1 ? { issue: [...issueKeys][0] } : {}),
      hasVisual: VisualReview.selectVisualReview(frames, model.commit)?.atHead === true, observedAt });
  }
  const threaded = items.filter((item) => item.threadId);
  if (threaded.length) {
    const ids = [...new Set(threaded.map((item) => item.threadId))];
    let origins = [];
    try {
      origins = await read([{ kinds: [9, 40002, 40008], ids, "#h": [...new Set(threaded.map((item) => item.channelId))], limit: ids.length }]);
    } catch { /* Individual review items still open directly when a linked thread cannot be verified. */ }
    for (const item of threaded) {
      if (origins.some((event) => event.id === item.threadId && publicConversationRoot(event, item.channelId))) item.threadChannelId = item.channelId;
      else delete item.threadId;
    }
  }
  return { status: "ready", items, limited };
}

export async function discoverReviews(session, channel) {
  return (await discoverReviewPage(session, channel)).reviews;
}

export function reviewRoute(params) {
  if (!params || typeof params !== "object" || Array.isArray(params)) return null;
  const channel = params.channel;
  const review = params.review;
  if (typeof channel !== "string" || !channel || channel.length > 128 ||
    !HEX64.test(review ?? "")) return null;
  // `view=visual` opens the review on its Visual view. Any other
  // value opens Changes, as does a review with no trusted visual run.
  return { channel, review: review.toLowerCase(), view: params.view === "visual" ? "visual" : "changes" };
}

const REVIEW_THREAD = "review-thread";
const THREAD_PANEL = "enrichlayer.review:thread/";
const REVIEW_PANEL_ROUTE = /^enrichlayer\.review:thread\/([0-9a-f]{64})(\/visual)?$/;
const channelTag = (event, channel) => tags(event, "h").length === 1 && tag(event, "h") === channel;
function markedId(event, role) {
  const links = tags(event, "e").filter((entry) => entry[3] === role);
  return links.length === 1 && HEX64.test(links[0][1]) ? links[0][1].toLowerCase() : null;
}
function publicConversationRoot(event, channel) {
  return [9, 40002, 40008].includes(event?.kind) && HEX64.test(event.id ?? "") && HEX64.test(event.pubkey ?? "") &&
    channelTag(event, channel) && !event.threadRootId && !event.replyParentId &&
    !tags(event, "e").some((entry) => ["reply", "root"].includes(entry[3])) &&
    event.audience !== "agents" && !tags(event, "audience").some((entry) => entry[1] === "agents");
}
function topLevelMessage(event, channel) {
  return event?.kind === 9 && publicConversationRoot(event, channel);
}
function threadAuthors(model) {
  return new Set([model.author, model.changeAuthor, model.owner, ...reviewActors(model)].filter(Boolean));
}
export function reviewThreadInput(model, viewer) {
  if (!threadAuthors(model).has(viewer?.toLowerCase())) throw new Error("Only a change author, repository owner or reviewer can start this review thread.");
  return { kind: 9, content: `Review: ${model.title}\n\n[Open review](buzz://plugin?id=enrichlayer.review&page=reviews&route.channel=${encodeURIComponent(model.channelId)}&route.review=${model.id})`,
    tags: [["h", model.channelId], ["e", model.id, "", "review"], ["a", model.repoAddress], ["c", model.initialCommit],
      ["t", REVIEW_PROTOCOL], ["t", REVIEW_THREAD]] };
}

async function readConfirmedReviews(session, filters) {
  if (typeof session.readRemote === "function") return session.readRemote(filters, { fresh: true });
  const events = await session.read(filters, { fresh: true });
  return events.filter((event) => !event.pending && (!event.delivery || event.delivery === "seen" || event.delivery === "accepted"));
}

// The coding-session association may point at a completely different conversation.
// Only a signed request/root pair, a scoped worker receipt, or an authorized standalone anchor opens the review thread.
export async function resolveReviewThread(session, root, servicePubkeys = SERVICE_KEYS) {
  const channel = tag(root, "h");
  if (!channel || !channelTag(root, channel)) throw new Error("This review has no unique channel.");
  const limit = 100;
  const related = await readConfirmedReviews(session, [
    { kinds: [9], "#e": [root.id], "#h": [channel], "#t": [REVIEW_THREAD, "review-open-result", "review-request"], limit },
    { kinds: [1], "#e": [root.id], "#t": ["review-request"], limit },
    { kinds: [1619, 1630, 1631, 1632, 1633], "#E": [root.id], limit },
    { kinds: [1619, 1630, 1631, 1632, 1633], "#e": [root.id], limit },
  ]);
  if (related.filter((event) => ![1, 9].includes(event.kind)).length >= limit || [1, 9].some((kind) => related.filter((event) => event.kind === kind).length >= limit)) throw new Error("Review thread links could not be verified from the available history.");
  const model = reviewModel(root, related);
  const direct = markedId(root, "review-request");
  const issuers = new Set([model.author, model.owner, model.changeAuthor, ...servicePubkeys]);
  const receipts = related.filter((event) => issuers.has(event.pubkey) && event.kind === 9 && markedId(event, "review-root") === model.id && roles(event).includes("review-open-result"));
  const requestIds = [...new Set([direct, ...receipts.map((event) => markedId(event, "review-request"))].filter(Boolean))];
  if (requestIds.length) {
    const requests = await readConfirmedReviews(session, [{ kinds: [9], ids: requestIds, "#h": [channel], limit: requestIds.length }]);
    const verified = requests.filter((event) => {
      if (!requestIds.includes(event.id) || !topLevelMessage(event, channel)) return false;
      const request = parseReviewOpen(event, channel);
      if (!request || request.repoAddress !== model.repoAddress || request.commit !== model.initialCommit) return false;
      return !reviewOpenSatisfied([request], [root, ...receipts], servicePubkeys).length;
    }).sort(byTime);
    if (verified.length) return { model, related, anchor: verified.find((event) => event.id === direct) ?? verified[0] };
    // A signed immutable link must never be silently replaced if the host cannot read its message.
    if (direct) throw new Error("The original review request is unavailable in its channel.");
  }
  const actors = threadAuthors(model);
  const verified = related.filter((event) => topLevelMessage(event, channel) && roles(event).includes(REVIEW_PROTOCOL) &&
    roles(event).includes(REVIEW_THREAD) && markedId(event, "review") === model.id &&
    tags(event, "a").length === 1 && tag(event, "a") === model.repoAddress &&
    tags(event, "c").length === 1 && tag(event, "c") === model.initialCommit && actors.has(event.pubkey.toLowerCase())).sort(byTime);
  return { model, related, anchor: verified[0] ?? null };
}

// Resolve a native thread without matching user prose or claiming every ordinary message.
export async function reviewsInThread(session, channel, threadId, servicePubkeys = SERVICE_KEYS, knownAnchor = null) {
  const [anchor] = (knownAnchor ? [knownAnchor] : await readConfirmedReviews(session, [{ kinds: [9], ids: [threadId], "#h": [channel], limit: 1 }]))
    .filter((event) => event.id === threadId && topLevelMessage(event, channel));
  if (!anchor) return [];
  let ids = [];
  if (roles(anchor).includes(REVIEW_THREAD) && markedId(anchor, "review")) ids = [markedId(anchor, "review")];
  else if (parseReviewOpen(anchor, channel)) {
    const candidates = await readConfirmedReviews(session, [
      { kinds: [1618], "#e": [threadId], limit: 50 },
      { kinds: [9], "#h": [channel], "#e": [threadId], "#t": ["review-open-result"], limit: 50 },
    ]);
    ids = [...new Set(candidates.map((e) => e.kind === 1618 && markedId(e, "review-request") === threadId ? e.id :
      markedId(e, "review-request") === threadId ? markedId(e, "review-root") : null).filter(Boolean))];
  }
  if (!ids.length || ids.length > 50) return [];
  const roots = await readConfirmedReviews(session, [{ kinds: [1618], ids, limit: ids.length }]);
  const matches = [];
  for (const root of roots.filter((event) => event.kind === 1618 && ids.includes(event.id) && channelTag(event, channel))) {
    const result = await resolveReviewThread(session, root, servicePubkeys);
    if (result.anchor?.id === threadId) matches.push({ ...result.model, related: result.related });
  }
  return matches;
}

class ReviewUnavailable extends Error {}

// Resolve a known signed root without depending on the relay's channel index.
// Keep the selected channel as a boundary even if a relay returns extra records.
export async function readReviewById(session, channel, id) {
  const value = id.trim();
  if (!HEX64.test(value)) throw new Error("Enter a 64-character review event ID.");
  const events = await readConfirmedReviews(session, [{ kinds: [1618], ids: [value], limit: 1 }]);
  const root = events.find((event) => event.id === value && event.kind === 1618);
  if (!root) throw new ReviewUnavailable("Review not found or not accessible.");
  const channels = root.tags.filter(([name]) => name === "h");
  if (channels.length !== 1 || channels[0][1] !== channel) {
    throw new ReviewUnavailable("This review does not belong to the selected channel.");
  }
  reviewModel(root, []);
  return root;
}

// A NIP-34 root is global and cannot parent a channel reply. When the signed
// root names a coding conversation, verify that channel event before using it
// as the NIP-10 parent. Standalone reviews deliberately omit this parent.
export async function verifyReviewConversation(session, review) {
  if (!review.conversationId) return;
  const events = await readConfirmedReviews(session, [{
    ids: [review.conversationId],
    kinds: [9, 40002, 40008],
    "#h": [review.channelId],
    limit: 1,
  }]);
  if (!events.some((event) => event.id === review.conversationId && publicConversationRoot(event, review.channelId))) {
    throw new Error("The review's coding conversation is unavailable in this channel. Open the review from that conversation before replying.");
  }
}

export async function loadLocalDiff(host, adapter, directory, review, signal) {
  if (!["git", "jj"].includes(adapter)) throw new Error("Choose Git or JJ.");
  signal?.throwIfAborted();
  if (typeof host.spawn !== "function" || typeof host.resolveDirectory !== "function") {
    throw new Error("Local Git/JJ diff loading requires the desktop host.");
  }
  const cwd = await host.resolveDirectory(directory, { create: false });
  const args = adapter === "git"
    ? review.mergeBase
      // A revision range also prevents Git from interpreting two object IDs as file paths outside a checkout.
      ? ["diff", "--no-ext-diff", "--no-textconv", `${review.mergeBase}..${review.commit}`, "--"]
      : ["show", "--format=", "--no-ext-diff", "--no-textconv", review.commit, "--"]
    : review.mergeBase
      ? ["diff", "--git", "--from", review.mergeBase, "--to", review.commit]
      : ["diff", "--git", "-r", review.commit];
  let output = "";
  let diagnostic = "";
  let child;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 30_000);
  const stop = () => child?.kill();
  timeout.signal.addEventListener("abort", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    child = await host.spawn(adapter, {
      args,
      cwd,
      onStdout(chunk) {
        output += chunk;
        if (output.length > MAX_DIFF) timeout.abort(new Error("This diff is too large to show."));
      },
      onStderr(chunk) {
        if (diagnostic.length < 65_536) diagnostic = `${diagnostic}${chunk}`.slice(0, 65_536);
      },
    });
    await child.end();
    const code = await child.exited;
    if (timeout.signal.aborted || signal?.aborted) {
      throw timeout.signal.reason ?? signal?.reason ?? new Error("Diff loading was cancelled.");
    }
    if (code !== 0) {
      const missingObjects = /invalid revision range|bad (?:object|revision)|unknown revision|no such revision|cannot resolve revision|revision .{1,120} (?:does not exist|doesn.t exist)/i.test(diagnostic);
      let message = `${adapter === "git" ? "Git" : "JJ"} could not load this diff. Check the checkout and try again.`;
      if (adapter === "git" && /not a git repository/i.test(diagnostic)) {
        message = "Choose a Git checkout containing this review’s commits. The selected directory is not a Git repository.";
      } else if (adapter === "jj" && /there is no jj repo|not a jj repo/i.test(diagnostic)) {
        message = "Choose a JJ workspace containing this review’s commits. The selected directory is not a JJ workspace.";
      } else if (missingObjects) {
        const range = [review.mergeBase, review.commit].filter(Boolean).map((value) => value.slice(0, 12)).join(" → ");
        message = `This checkout could not resolve the review revisions (${range}). Fetch the missing revisions or choose a checkout that contains them.`;
      }
      const error = new Error(message);
      error.detail = diagnostic.trim();
      throw error;
    }
    return output;
  } finally {
    clearTimeout(timer);
    timeout.signal.removeEventListener("abort", stop);
    signal?.removeEventListener("abort", stop);
  }
}

const REVIEW_CSS = `
[data-el-review] { font-size:.8125rem; line-height:1.5; color:var(--neutral-12); }
[data-el-review] * { box-sizing:border-box; }
[data-el-review] button, [data-el-review] input, [data-el-review] select, [data-el-review] textarea { font-family:inherit; font-size:.8125rem; line-height:1.4; }
[data-el-review] button { transition:background 120ms ease-out, border-color 120ms ease-out; }
[data-el-review] button:hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--neutral-7) !important; }
[data-el-review] :is(button,input,select,textarea,summary):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-review] button:disabled { opacity:.5; cursor:not-allowed !important; }
[data-el-review] input::placeholder, [data-el-review] textarea::placeholder { color:var(--neutral-11); opacity:1; }
[data-el-review] :is(input,textarea) { caret-color:var(--accent-11); }
[data-el-review] ::selection { background:var(--accent-overlay); }
[data-el-review] [data-segments] { display:inline-flex; gap:2px; padding:2px; height:32px; border:1px solid var(--border-standard,var(--border)); border-radius:8px; background:var(--surface-inset,var(--neutral-1)); flex-shrink:0; }
[data-el-review] [data-segments] button { border:0 !important; border-radius:6px !important; background:transparent; color:var(--text-subtle,var(--neutral-11)); min-width:56px; min-height:26px !important; height:26px; padding:2px 12px !important; font-size:12px; font-weight:500; flex:1; }
[data-el-review] [data-segments] button[aria-pressed=true] { background:var(--neutral-5) !important; color:var(--neutral-12) !important; font-weight:600; }
[data-el-review] [data-segments] button:focus-visible { outline-offset:-3px; }
[data-el-review] .el-review-line { min-height:24px; }
[data-el-review] .el-review-line:hover { background:var(--neutral-3); }
[data-el-review] [data-review-search-active=true] { outline:2px solid var(--border-focus); outline-offset:-2px; background:var(--accent-overlay); }
[data-el-review] .el-review-head, [data-el-review] .el-review-diagnostic { overflow-wrap:anywhere; white-space:pre-wrap; }
[data-el-review] .el-review-reading-tools { display:grid; gap:8px; margin-top:12px; }
@media(min-width:720px) and (min-height:600px) {
  [data-el-review] .el-review-reading-tools { position:sticky; top:var(--el-review-overview-height,0px); z-index:2; padding-block:6px; background:var(--surface-panel,var(--neutral-2)); }
}
[data-el-review] [data-review-search-active] mark { background:var(--accent-9); color:var(--accent-contrast); }
[data-el-review] .el-review-sides { display:grid; grid-template-columns:1fr 1fr; font-weight:600; border-bottom:1px solid var(--border); }
[data-el-review] .el-review-sides span { padding:6px 12px; }
[data-el-review] .el-review-diff-search { display:flex; flex-wrap:wrap; min-width:0; align-items:center; gap:4px 8px; flex:1 1 24rem; }
[data-el-review] .el-review-diff-search input { flex:1 1 12rem; min-width:0; }
@media(min-width:641px) { [data-el-review] .el-review-diff-search input { flex:0 1 20rem; } }
[data-el-review] .el-review-reading-tools [role=status] { margin:0 !important; }
@media(max-width:640px) { [data-el-review] .el-review-diff-search input { flex-basis:100%; } }
[data-el-review] .el-review-decision-facts { display:grid; gap:4px; }
[data-el-review] .el-review-decision-facts p { margin:0 !important; }
[data-el-review] .el-review-decision-facts summary { cursor:pointer; width:fit-content; }
[data-el-review] .el-review-head { user-select:all; }
.el-review-thread-entry { display:grid; gap:8px; padding:12px 16px; }
.el-review-thread-entry > :is(p,h1) { margin:0; }
.el-review-thread-entry > button { justify-self:start; }
.el-review-thread-intro { padding-inline:0; }
.el-review-thread-intro > .el-thread-meta { margin:0; overflow-wrap:anywhere; color:var(--text-subtle,var(--neutral-11)); font-size:.75rem; }
.el-review-thread-strip { box-sizing:border-box; width:min(calc(100% - 2 * var(--space-4,16px)),var(--buzz-message-width,52rem)); margin-inline:auto; padding-block:var(--space-1,4px); display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2,8px); }
.el-review-thread-strip > .el-thread-revision { display:flex; flex:1 1 auto; min-width:0; align-items:center; flex-wrap:wrap; gap:var(--space-2,8px); }
.el-thread-revision-label { display:grid; flex:1 1 12ch; min-width:0; overflow-wrap:anywhere; }
.el-thread-revision-label > code { color:var(--text-subtle,var(--neutral-11)); font-size:.75rem; }
.el-review-thread-strip .el-thread-refresh { margin-inline-start:auto; }
@media (max-width:40.625rem) { .el-review-thread-strip { width:min(calc(100% - 2 * var(--space-3,12px)),var(--buzz-message-width,52rem)); } }
:root:root:root [data-head-decision] > [data-el-section-title] { margin:0; }
.el-review-hosted-thread { display:grid; grid-template-rows:auto minmax(0,1fr); height:100%; min-height:0; }
[data-el-review] .el-review-overview { position:sticky; inset-block-start:0; z-index:3; display:flex; align-items:baseline; flex-wrap:wrap; gap:4px 12px; background:var(--neutral-1); border-block:1px solid var(--border); padding:8px 0; margin:8px 0; }
[data-el-review] .el-review-overview strong { font-variant-numeric:tabular-nums; }
[data-el-review] [data-review-checks] > summary { cursor:pointer; padding:8px 0; }
[data-el-review] .el-review-decision-evidence { display:grid; gap:2px; margin-block:4px; }
[data-el-review] .el-bundle-decision { display:grid; gap:8px; margin-top:12px; }
[data-el-review] .el-review-line-action { width:24px; height:24px; padding:4px; border:0; border-radius:4px; color:var(--accent-11); background:transparent; opacity:0; cursor:pointer; }
[data-el-review] .el-review-line:hover .el-review-line-action, [data-el-review] .el-review-line:focus-within .el-review-line-action { opacity:1; }
[data-el-review] .el-review-line-action:focus-visible { opacity:1; }
[data-el-review] .el-review-gutter { position:relative; display:flex; align-items:center; justify-content:flex-end; padding-left:20px; background:var(--neutral-2); border-right:1px solid var(--border); }
[data-el-review] .el-review-gutter .el-review-line-action { position:absolute; left:0; top:0; width:20px; padding:3px; }
[data-el-review] .el-review-number { font-variant-numeric:tabular-nums; text-align:right; padding-right:6px; color:var(--neutral-11); font-size:11px; line-height:24px; user-select:none; }
[data-el-review] [data-change=new] { background:color-mix(in srgb,var(--accent-9) 12%,transparent); }
[data-el-review] [data-change=old] { background:color-mix(in srgb,var(--red-9,#d05a6e) 12%,transparent); }
[data-el-review] [role=alert] { color:var(--red-11,#f4a6b5); margin:8px 0; }
[data-el-review] .el-queue-tools { display:flex; flex-wrap:wrap; gap:0 18px; margin-block:10px; }
[data-el-review] .el-queue-tools > details[open] { flex-basis:100%; }
[data-el-review] .el-queue-tools summary { width:fit-content; cursor:pointer; padding-block:5px; }
[data-el-review] .el-review-groups { display:grid; gap:16px; container-type:inline-size; }
[data-el-review] .el-group-title { display:flex; align-items:baseline; gap:8px; padding-block:6px; border-bottom:1px solid var(--border); }
:root:root:root [data-el-review] .el-group-title [data-el-section-title] { margin:0; }
[data-el-review] .el-group-title span { color:var(--neutral-11); font-size:.75rem; font-variant-numeric:tabular-nums; }
[data-el-review] .el-review-list-item { display:grid; grid-template-columns:minmax(0,1fr) minmax(9rem,30%); width:100%; align-items:baseline; gap:4px 12px; text-align:start; padding:8px 4px; border:0; border-bottom:1px solid var(--border); background:transparent; color:var(--neutral-12); cursor:pointer; font-size:.875rem; font-weight:500; line-height:1.45; overflow-wrap:anywhere; }
[data-el-review] .el-review-list-item[data-has-ci] { grid-template-columns:minmax(0,1fr) minmax(8rem,25%) minmax(5rem,17%); }
:root [data-el-review] button.el-review-list-item { border-radius:0 !important; }
[data-el-review] .el-row-revision, [data-el-review] .el-row-ci { min-width:0; font-size:.75rem; color:var(--neutral-11); font-weight:400; }
[data-el-review] .el-row-revision { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 6px; }
[data-el-review] .el-row-revision code { font-family:var(--font-mono,ui-monospace,monospace); }
[data-el-review] .el-row-ci[data-ci-state=failed] { color:var(--red-11,var(--neutral-12)); }
@container (max-width:560px) {
  [data-el-review] .el-review-list-item, [data-el-review] .el-review-list-item[data-has-ci] { display:flex; flex-wrap:wrap; gap:2px 12px; }
  [data-el-review] .el-row-title { flex-basis:100%; }
}
[data-el-review] .el-review-summary { display:block; width:100%; min-height:96px; padding:12px 14px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); color:var(--neutral-12); resize:vertical; font:inherit; line-height:1.5; }
[data-el-review] .el-decision-action { display:inline-flex; align-items:center; gap:7px; font-weight:600; }
[data-el-review] .el-approve { background:var(--accent-9) !important; color:var(--accent-contrast) !important; border-color:transparent !important; }
[data-el-review] .el-approve:hover:not(:disabled) { background:var(--accent-10) !important; }
[data-el-review] .el-request { background:var(--neutral-2) !important; color:var(--amber-11,#efc078) !important; border-color:var(--amber-7,#806744) !important; }
[data-el-review] .el-request:hover:not(:disabled) { background:var(--amber-3,#403629) !important; }
[data-el-review] .el-file-picker { position:relative; min-width:160px; max-width:100%; }
[data-el-review] .el-file-picker summary { list-style:none; cursor:pointer; min-height:36px; padding:5px 10px; display:flex; align-items:center; gap:8px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); font-size:.8125rem; }
[data-el-review] .el-file-picker summary::-webkit-details-marker { display:none; }
[data-el-review] .el-file-picker summary span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
[data-el-review] .el-file-menu { position:absolute; top:calc(100% + 6px); left:0; z-index:10; width:max(100%,280px); max-width:min(420px,calc(100vw - 64px)); padding:8px; border:1px solid var(--border); border-radius:0; background:var(--neutral-raised); }
[data-el-review] .el-file-menu input { width:100%; margin-bottom:6px; }
[data-el-review] .el-file-options { max-height:240px; overflow:auto; }
[data-el-review] .el-file-options button { display:block; width:100%; border:0; background:transparent; color:var(--neutral-12); border-radius:4px; padding:8px; text-align:left; overflow-wrap:anywhere; }
[data-el-review] .el-file-options button[aria-pressed=true] { background:var(--neutral-5); }
[data-el-review] h1 { font-size:1.5rem !important; line-height:1.3; font-weight:600; letter-spacing:-.02em; overflow-wrap:anywhere; }
[data-el-review] .el-review-back { display:inline-flex; align-items:center; justify-self:start; gap:8px; min-height:36px; padding:4px 6px; margin-left:-6px; border:0; background:transparent; color:var(--neutral-11); font:inherit; font-weight:500; cursor:pointer; }
[data-el-review] .el-review-back:hover { color:var(--neutral-12); }
[data-el-review] .el-review-quiet { background:transparent !important; border-color:transparent !important; color:var(--neutral-11) !important; }
[data-el-review] .el-review-primary { background:var(--accent-9) !important; color:var(--accent-contrast) !important; border-color:transparent !important; font-weight:600; }
[data-el-review] .el-review-primary:hover:not(:disabled) { background:var(--accent-10) !important; }
[data-el-review] .el-review-prose { font-size:1rem; line-height:1.65; max-width:68ch; white-space:pre-wrap; overflow-wrap:anywhere; margin:0 0 12px; }
[data-el-review] .el-review-discussion { border-left:1px solid var(--border); padding:12px 16px; margin:8px 0; }
[data-el-review] .el-review-discussion-actions { margin-bottom:8px; }
[data-el-review] .el-review-discussion-actions > span { margin:0 !important; }
[data-el-review] .el-review-comment-input { width:100%; min-width:0; font-size:1rem !important; line-height:1.6 !important; padding:12px !important; }
[data-el-review] .el-review-summary { font-size:1rem; line-height:1.6; border-radius:0; }
[data-el-review] .el-review-notice { padding:16px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); max-width:68ch; }
[data-el-review] .el-review-field { display:grid; gap:6px; min-width:0; font-size:.875rem; font-weight:500; }
[data-el-review] .el-review-field :is(input,textarea,select) { font-weight:400; }
[data-el-review] .el-review-open-form { align-items:end; }
[data-el-review] .el-review-open-form .el-review-field { flex:1 1 20rem; }
[data-el-review] .el-review-status { margin:16px 0; padding:16px; border:1px solid var(--border); max-width:68ch; }
[data-el-review] .el-file-options { scrollbar-color:var(--neutral-7) transparent; }
[data-el-review] .el-file-options button { min-height:36px; }
[data-el-review] .el-file-picker[open] > summary > svg:last-child { transform:rotate(180deg); }
@media (hover:none) { [data-el-review] .el-review-line-action { opacity:1; } }
@media (max-width:640px) { [data-el-review] .el-review-toolbar input { flex-basis:100% !important; } }
@media (prefers-reduced-motion:reduce) { [data-el-review] button { transition:none; } }
`;
const styles = {
  page: { padding: "clamp(16px,3%,24px)", color: "var(--text-standard,var(--neutral-12))", overflow: "auto", height: "100%", fontSize: ".8125rem", lineHeight: 1.5 },
  row: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" },
  button: { minHeight: "36px", padding: "5px 10px", color: "var(--text-standard,var(--neutral-12))", background: "var(--surface-panel,var(--neutral-2))", border: "1px solid var(--border)", borderRadius: "0", fontSize: ".8125rem", lineHeight: "20px", cursor: "pointer", flexShrink: 0 },
  input: { minHeight: "36px", minWidth: 0, padding: "5px 10px", color: "var(--text-standard,var(--neutral-12))", background: "var(--surface-inset,var(--neutral-1))", border: "1px solid var(--border)", borderRadius: "0", fontSize: ".8125rem", lineHeight: "20px", maxWidth: "100%" },
  meta: { color: "var(--text-subtle,var(--neutral-11))", fontSize: ".75rem", margin: "6px 0 16px", overflowWrap: "anywhere" },
  code: { fontFamily: "var(--font-mono, monospace)", fontSize: "12px", lineHeight: "24px", whiteSpace: "pre", overflowWrap: "normal", padding: "0 8px", overflowX: "auto" },
};

function readCheckouts() {
  try {
    const value = JSON.parse(localStorage.getItem(CHECKOUT_STORAGE) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeCheckout(repository, directory) {
  const values = readCheckouts();
  values[repository] = directory;
  const entries = Object.entries(values).slice(-50);
  localStorage.setItem(CHECKOUT_STORAGE, JSON.stringify(Object.fromEntries(entries)));
}

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  const { useCallback, useEffect, useRef, useState } = React;
  function useReviewStyles() {
    useEffect(() => {
      const style = document.createElement("style");
      style.textContent = REVIEW_CSS + VisualReview.visualReviewStyles + BUZZ_COMPONENT_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    }, []);
  }
  const { useVisualReviewDocument, VisualReviewTab } = VisualReview.createVisualReview(React);
  const plus = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true }, h("path", { d: "M8 3v10M3 8h10", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }));

  function connectionSnapshot() {
    return useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot, ctx.relay.snapshot);
  }
  const useSyncExternalStore = React.useSyncExternalStore;

  function CommentForm({ destination, finding, fixHead, label, visible, onCancel, onSend }) {
    const [draft, setDraft] = useState("");
    const [prefix, setPrefix] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function submit(event) {
      event.preventDefault();
      if (!draft.trim() || busy) return;
      setBusy(true);
      setError("");
      try {
        if (await onSend(prefix + draft)) {
          setPrefix("");
          setDraft("");
          onCancel();
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The comment could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h(
      "form",
      { onSubmit: submit, style: { display: visible ? "grid" : "none", gap: "0.5rem", margin: "0.5rem 0" } },
      (finding || fixHead) && h("select", { "aria-label": "Feedback type", value: prefix, style: styles.input, onChange: e => setPrefix(e.target.value) },
        h("option", { value: "" }, "Discussion"),
        finding && h("option", { value: "[Blocking] " }, "Blocking finding"),
        finding && h("option", { value: "[Advisory] " }, "Advisory finding"),
        fixHead && h("option", { value: "Fixed in " + fixHead + "\n" }, "Submit fix at " + fixHead.slice(0, 12) + " for verification")),
      h("label", { className: "el-review-field" }, label, h("textarea", {
        rows: 3, maxLength: 60_000, value: draft, disabled: busy,
        "aria-label": label, placeholder: label,
        onInput: (event) => setDraft(event.target.value),
        className: "el-review-comment-input", style: { ...styles.input, resize: "vertical" },
      })),
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { style: styles.row },
        h("button", { type: "submit", disabled: busy || !draft.trim(), className: "el-review-primary", "data-el-button": "primary", style: styles.button }, busy ? "Sending…" : destination ? "Post to " + destination : "Comment"),
        h("button", { type: "button", disabled: busy, onClick: onCancel, className: "el-review-quiet", "data-el-button": "link", style: styles.button }, "Cancel"),
      ),
    );
  }

  function Discussion({ thread, model, publish }) {
    const [replyOpen, setReplyOpen] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const viewer = model.viewer;
    const permitted = canResolveThread(viewer, model, thread.root);
    return h(
      "article",
      { "aria-label": "Review discussion", className: "el-review-discussion" },
      h("p", { className: "el-review-prose" }, thread.root.content),
      reviewFindings([thread], model.commit)[0]?.verificationRequested && h("strong", null, "Ready for verification"),
      thread.root.anchor ? h("p", { style: styles.meta }, `${thread.root.anchor.frame ? `${VisualReview.frameTitle(thread.root.anchor.frame)} frame` : `${thread.root.anchor.path} · ${thread.root.anchor.side} line ${thread.root.anchor.line}`}${thread.root.commit !== model.commit ? " · earlier revision" : ""}`) : null,
      thread.replies.map((reply) => h("p", { key: reply.id, className: "el-review-prose" }, reply.content)),
      h(
        "div",
        { className: "el-review-discussion-actions", style: styles.row },
        h("span", { style: styles.meta }, thread.resolved ? "Resolved" : "Open"),
        permitted ? h(
          "button",
          {
            type: "button", "data-el-button": "outline", style: styles.button,
            disabled: actionBusy,
            onClick: async () => {
              setActionBusy(true);
              try {
                await publish(reviewEventInput(model, viewer, {
                  thread,
                  action: thread.resolved ? "reopen" : "resolve",
                }));
              } finally {
                setActionBusy(false);
              }
            },
          },
          thread.resolved ? "Reopen" : "Resolve",
        ) : null,
        h("button", { type: "button", style: styles.button, "data-el-button": "link", className: "el-review-quiet", onClick: () => setReplyOpen(true) }, "Reply"),
      ),
      h(CommentForm, {
        fixHead: model.commit, label: "Reply to discussion", visible: replyOpen,
        onCancel: () => setReplyOpen(false),
        onSend: (content) => publish(reviewEventInput(model, viewer, { thread, content })),
      }),
    );
  }

  function highlightMatch(text, query) {
    if (!query || !text) return text;
    const start = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
    return start < 0 ? text : h(React.Fragment, null, text.slice(0, start), h("mark", null, text.slice(start, start + query.length)), text.slice(start + query.length));
  }
  function DiffRow({ left, right, file, model, publish, split, highlighted = false, query }) {
    const [anchor, setAnchor] = useState(null);
    const [open, setOpen] = useState(false);
    const oldAnchor = left?.oldLine ? { path: file.path, side: "old", line: left.oldLine } : null;
    const newAnchor = right?.newLine ? { path: file.path, side: "new", line: right.newLine } : null;
    const anchors = [oldAnchor, newAnchor].filter(Boolean);
    const threads = model.threads.filter((thread) =>
      thread.root.commit === model.commit && anchors.some((anchor) => sameAnchor(anchor, thread.root.anchor))
    );
    const choose = (value) => {
      setAnchor(value);
      setOpen(true);
    };
    const oldButton = !model.readOnly && oldAnchor && h("button", { type: "button", className: "el-review-line-action", "aria-label": `Comment on old line ${oldAnchor.line}`, onClick: () => choose(oldAnchor) }, plus());
    const newButton = !model.readOnly && newAnchor && h("button", { type: "button", className: "el-review-line-action", "aria-label": `Comment on new line ${newAnchor.line}`, onClick: () => choose(newAnchor) }, plus());
    return h(
      "div",
      { className: "el-review-line", "data-review-search-active": highlighted ? "true" : undefined },
      split
        ? h(
            "div",
            { style: { display: "grid", gridTemplateColumns: "48px minmax(0,1fr) 48px minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? "")),
            h("code", { style: styles.code, "data-change": left?.type }, highlightMatch(left?.text ?? "", highlighted && query)),
            h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": right?.type }, highlightMatch(right?.text ?? "", highlighted && query)),
          )
        : h(
            "div",
            { style: { display: "grid", gridTemplateColumns: file.oldPath === null || file.newPath === null ? "48px minmax(0,1fr)" : "48px 48px minmax(0,1fr)", gap: 0, overflowX: "auto" } },
            file.oldPath !== null && h("span", { className: "el-review-gutter" }, oldButton, h("span", { className: "el-review-number" }, left?.oldLine ?? right?.oldLine ?? "")),
            file.newPath !== null && h("span", { className: "el-review-gutter" }, newButton, h("span", { className: "el-review-number" }, right?.newLine ?? left?.newLine ?? "")),
            h("code", { style: styles.code, "data-change": (right ?? left)?.type }, highlightMatch((right ?? left)?.text ?? "", highlighted && query)),
          ),
      threads.map((thread) => h(Discussion, { key: thread.root.id, thread, model, publish })),
      anchor ? h(CommentForm, {
        label: `Comment on ${anchor.path} ${anchor.side} line ${anchor.line}`,
        visible: open,
        onCancel: () => setOpen(false),
        finding: true, destination: model.provider,
        onSend: (content) => publish(model.provider ? { action: "comment", content, anchor } : reviewEventInput(model, model.viewer, { content, anchor })),
      }) : null,
    );
  }

  function FileDiff({ file, model, publish, split, query, highlightSourceIndex = null }) {
    const [expandEmptySide, setExpandEmptySide] = useState(false);
    const oneSide = file.oldPath === null ? "New file · no previous contents" : file.newPath === null ? "Deleted file · no new contents" : null;
    const sideBySide = split && (!oneSide || expandEmptySide);
    const rows = [];
    const source = sideBySide ? splitDiffRows(file.rows) : file.rows.map((row) => ({ left: row, right: row }));
    for (let index = 0; index < source.length; index++) {
      const { left, right } = source[index];
      if (left?.type === "hunk") {
        rows.push(h("pre", { key: `h-${index}`, "data-review-search-active": highlightSourceIndex === index ? "true" : undefined,
          style: { ...styles.meta, whiteSpace: "pre-wrap", margin: 0, padding: "8px 12px", background: "var(--neutral-3)", fontSize: "11px" } }, highlightMatch(left.text, highlightSourceIndex === index && query)));
        continue;
      }
      rows.push(h(DiffRow, { key: index, left, right, file, model, publish, split: sideBySide, query, highlighted: highlightSourceIndex === index }));
    }
    return h("section", { "aria-label": `Diff for ${file.path}`, style: { marginTop: "12px", border: "1px solid var(--border)", borderRadius: "0", overflow: "hidden" } },
      oneSide && h("div", { style: styles.row }, h("strong", null, oneSide),
        split && h("button", { type: "button", "data-el-button": "outline", "aria-pressed": expandEmptySide,
          onClick: () => setExpandEmptySide(!expandEmptySide) }, expandEmptySide ? "Show changed side only" : "Show both sides")),
      sideBySide && h("div", { className: "el-review-sides" }, h("span", null, "Base"), h("span", null, "Head")),
      rows);
  }

  const decisionIcon = (d) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true }, h("path", {d, stroke:"currentColor", strokeWidth:1.6, strokeLinecap:"round", strokeLinejoin:"round"}));
  function FilePicker({ files, value, onChange }) {
    const [filter, setFilter] = useState("");
    const ref = useRef(null);
    return h("details", { className:"el-file-picker", ref, onToggle: e => { if (e.currentTarget.open) e.currentTarget.querySelector("input")?.focus(); }, onKeyDown: e => { if(e.key === "Escape") { ref.current.open = false; ref.current.querySelector("summary").focus(); } } },
      h("summary", { "aria-label":"Changed file" }, decisionIcon("M4 2h5l3 3v9H4zM9 2v4h3"), h("span", { title: value }, value), decisionIcon("M4 6l4 4 4-4")),
      h("div", { className:"el-file-menu" },
        h("input", { type:"search", "aria-label":"Filter changed files", placeholder:"Find a file…", value:filter, onChange:e=>setFilter(e.target.value), style:styles.input }),
        h("div", { className:"el-file-options", role:"group", "aria-label":"Changed files" },
          files.filter(f=>f.path.toLowerCase().includes(filter.toLowerCase())).map(f=>h("button", { key:f.path, type:"button", "aria-pressed":f.path===value, onClick:()=>{onChange(f.path);ref.current.open=false;ref.current.querySelector("summary").focus();} },f.path)),
          !files.some(f=>f.path.toLowerCase().includes(filter.toLowerCase())) ? h("p", {role:"status"},"No matching files.") : null)));
  }

  function Decision({ model, publish, diffIdentity, diffLoaded, status, configured, frameNotice = null }) {
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const trusted = reviewActors(model).has(model.viewer?.toLowerCase());
    if (!trusted) return h("p", { style: styles.meta }, "You are not a requested reviewer for this change. You can comment, but cannot submit a trusted verdict.");
    async function decide(decision) {
      if (busy) return;
      if (decision === "changes-requested" && !draft.trim()) {
        setError("Explain the changes you are requesting.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const content = draft.trim() || "Approved these changes.";
        const sent = await publish(reviewEventInput(model, model.viewer, { content, decision, diffIdentity }));
        if (sent) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review decision could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    const reportedAt = Number.isFinite(status?.createdAt) ? new Date(status.createdAt * 1000) : null;
    return h(
      "section",
      { "aria-label": "Submit review decision", "data-head-decision": "", tabIndex: -1, style: { display: "grid", gap: "8px", margin: "24px 0 0", paddingTop: "16px", borderTop: "1px solid var(--border)", maxWidth: "680px" } },
      h("h2", { "data-el-section-title": "" }, "Your review decision"),
      h("div", { className: "el-review-decision-facts" },
        h("details", null,
          h("summary", { title: "Show full head revision" }, `Head ${model.commit.slice(0, 12)}`),
          h("code", { className: "el-review-head" }, model.commit)),
        h("span", null, model.owner === model.viewer?.toLowerCase() ? "Your role: repository owner" : "Your role: requested reviewer"),
        h("div", { className: "el-review-decision-evidence" },
          h("p", { style: styles.meta }, configured
            ? status && !status.stale ? `CI for this head: ${status.ci.state}.`
              : status ? `Latest CI is for a different head (${status.headSha.slice(0, 12)}). No CI reported for this head.` : "No CI run for this head."
            : "CI reporting is not configured.",
            configured && reportedAt && Number.isFinite(reportedAt.getTime())
              ? h("time", { dateTime: reportedAt.toISOString() }, ` Reported ${reportedAt.toLocaleString()}.`)
              : null),
          h("p", { style: styles.meta }, diffLoaded ? "Diff loaded for this head." : "Diff has not been loaded for this head.")),
        h("p", { style: styles.meta }, "Your verdict records a review of this head. Merging is a separate action.")),
      h("label", { style: { display: "grid", gap: "8px", fontWeight: 600 } }, "Review summary", h("textarea", { rows: 3, maxLength: 60_000, value: draft, disabled: busy, onInput: (event) => setDraft(event.target.value), "aria-label": "Review summary", "aria-describedby": "review-summary-help", placeholder: "Share your review…", className: "el-review-summary", style: { fontWeight: 400 } })),
      h("p", { id: "review-summary-help", style: { ...styles.meta, margin: "0 0 4px" } }, "Optional for approval. Required when requesting changes."),
      error ? h("p", { role: "alert" }, error) : null,
      h(
        "div",
        { style: styles.row },
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-approve", "data-el-button": "primary", style: styles.button, onClick: () => decide("approval") }, decisionIcon("M3 8l3 3 7-7"), "Approve this head"),
        h("button", { type: "button", disabled: busy, className: "el-decision-action el-request", "data-el-button": "destructive", style: styles.button, onClick: () => decide("changes-requested") }, decisionIcon("M3 6h7a3 3 0 010 6H8M3 6l3-3M3 6l3 3"), "Request changes"),
        frameNotice ? h("p", { role: "status", className: "el-visual-notice" }, frameNotice) : null,
      ),
    );
  }

  function ReviewRequest({ model, publish }) {
    const [value, setValue] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    if (!allowedActors(model).has(model.viewer?.toLowerCase())) return null;
    async function submit(event) {
      event.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        const input = reviewRequestInput(model, model.viewer, value.split(/[\s,]+/).filter(Boolean));
        if (await publish(input)) setValue("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The review request could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("form", { onSubmit: submit, className: "el-review-request", style: styles.row },
      h("input", { "aria-label": "Reviewer public keys", value, required: true, disabled: busy,
        placeholder: "Request reviewer · 64-character public key", onInput: (event) => setValue(event.target.value),
        style: { ...styles.input, flex: "1 1 24rem" } }),
      h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy || !value.trim() },
        busy ? "Requesting…" : "Request review"),
      error ? h("span", { role: "alert" }, error) : null);
  }

  function BundleDecision({ bundle, members, model, publish, currentIdentity, adapter, directory, localSource, onIdentities }) {
    const summaryHelp = React.useId();
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const trusted = members.every((member) => reviewActors(member).has(model.viewer?.toLowerCase()));
    if (!trusted) return h("p", { style: styles.meta }, "A bundle verdict requires a reviewer of every member.");
    async function decide(decision) {
      if (busy || !draft.trim()) {
        if (!draft.trim()) setError("Write a bundle verdict summary first.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        if (members.length > 20) throw new Error("Bundle verdicts are limited to 20 members at a time.");
        const identities = {};
        for (const member of members) {
          if (member.id === model.id && currentIdentity) identities[member.id] = currentIdentity;
          else {
            const patch = await loadReviewDiff(ctx.host, { ...member, viewer: model.viewer }, { hosted: member.cloneUrls.length > 0 && !localSource, adapter, directory });
            identities[member.id] = await computeDiffIdentity(ctx.host, patch.diff);
          }
        }
        onIdentities(identities);
        const input = bundleVerdictInput(bundle, members, model.viewer, decision, draft, identities);
        if (await publish(input, { ...model, conversationId: members[0].conversationId })) setDraft("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The bundle verdict could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    return h("div", { className: "el-bundle-decision" },
      h("label", { className: "el-review-field" }, "Bundle verdict summary",
        h("textarea", { rows: 2, maxLength: 60_000, value: draft, disabled: busy, required: true,
          "aria-describedby": summaryHelp, className: "el-review-summary",
          onInput: (event) => setDraft(event.target.value) })),
      h("p", { id: summaryHelp, style: { ...styles.meta, margin: 0 } },
        "A summary is required for both actions. Your decision applies to every listed revision."),
      error ? h("p", { role: "alert" }, error) : null,
      h("div", { style: styles.row },
        h("button", { type: "button", className: "el-approve", "data-el-button": "primary", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-approval") }, busy ? "Queueing…" : "Approve bundle"),
        h("button", { type: "button", className: "el-request", "data-el-button": "outline", style: styles.button,
          disabled: busy || !draft.trim(), onClick: () => void decide("bundle-changes-requested") }, "Request bundle changes")));
  }

  const EMPTY_ARTIFACT_EVENTS = Object.freeze([]);
  const EMPTY_ARTIFACT_SNAPSHOT = Object.freeze({ status: "unsupported", events: EMPTY_ARTIFACT_EVENTS });
  const emptyArtifactSnapshot = () => EMPTY_ARTIFACT_SNAPSHOT;
  const noopArtifactSubscribe = () => () => {};
  const EMPTY_SERVICE_KEYS = Object.freeze({ development: false, servicePubkeys: new Set() });

  function useArtifactEvents(session, channelId, type) {
    const view = React.useMemo(() => {
      if (!session?.artifacts?.sync || !channelId) return null;
      return session.artifacts.sync({ artifact: "current", kinds: [45010], "#h": [channelId], "#type": [type] });
    }, [session, channelId, type]);
    useEffect(() => () => view?.dispose(), [view]);
    const snapshot = useSyncExternalStore(
      view ? view.subscribe : noopArtifactSubscribe,
      view ? view.snapshot : emptyArtifactSnapshot,
      view ? view.snapshot : emptyArtifactSnapshot,
    );
    const [fallback, setFallback] = useState(EMPTY_ARTIFACT_EVENTS);
    useEffect(() => {
      if (!session || !channelId || snapshot.status !== "unsupported") return;
      let live = true;
      const read = async () => {
        try {
          const events = await readConfirmedReviews(session, [{ kinds: [45010], "#h": [channelId], "#type": [type], artifact: "current", limit: 500 }]);
          if (live) setFallback(events);
        } catch { /* No status is better than an invented status. */ }
      };
      void read();
      const stop = session.artifacts?.follow?.([channelId], (events) => {
        if (events.some((event) => tag(event, "type") === type)) void read();
      });
      return () => { live = false; stop?.(); };
    }, [session, channelId, type, snapshot.status]);
    return snapshot.status === "unsupported" ? fallback : snapshot.events;
  }

  // Service keys are read by their shipped root author, so trust does not depend
  // on knowing which channel the team published them in. A finite read is enough:
  // keys rotate rarely, and only a root-signed revision can ever be trusted.
  function useAuthoredServiceKeys(session, authors, type) {
    const key = (authors ?? []).join(",");
    const [events, setEvents] = useState(EMPTY_ARTIFACT_EVENTS);
    useEffect(() => {
      if (!session || !key) { setEvents(EMPTY_ARTIFACT_EVENTS); return undefined; }
      let live = true;
      const read = async () => {
        try {
          const found = await readConfirmedReviews(session, [{ kinds: [45010], authors: key.split(","), limit: 50 }]);
          if (live) setEvents(Object.freeze((found ?? []).filter((event) => tag(event, "type") === type)));
        } catch {
          if (live) setEvents(EMPTY_ARTIFACT_EVENTS);
        }
      };
      void read();
      return () => { live = false; };
    }, [session, key, type]);
    return events;
  }

  function useServiceKeys(session) {
    const override = React.useMemo(() => serviceKeyOverride(localStorage), []);
    const channelId = override?.channelId ?? SERVICE_KEY_CHANNEL ?? "";
    const channelEvents = useArtifactEvents(session, channelId, SERVICE_CONFIG_TYPE);
    const authoredEvents = useAuthoredServiceKeys(session, SERVICE_KEY_CHANNEL === null ? SERVICE_ROOT_KEYS : [], SERVICE_CONFIG_TYPE);
    const events = override?.channelId ? channelEvents : SERVICE_KEY_CHANNEL === null ? authoredEvents : channelEvents;
    return React.useMemo(() => {
      // A development override names keys directly; an artifact, when present,
      // is still checked against the roots that override declares.
      if (override) {
        const current = events.map((event) => serviceKeyConfig(event, override.rootPubkeys))
          .filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt)[0];
        return { development: true, servicePubkeys: new Set(current?.servicePubkeys ?? override.servicePubkeys) };
      }
      const team = teamServiceTrust(events, SERVICE_ROOT_KEYS, SERVICE_KEYS);
      if (!team || team.size === 0) return EMPTY_SERVICE_KEYS;
      return { development: false, servicePubkeys: team };
    }, [events, override]);
  }

  // A per-device override replaces the team's trusted service keys.
  function DevelopmentKeysNotice() {
    return h("p", { role: "status", className: "el-review-notice", "data-development-keys": "" },
      "Development service keys are set on this device. CI and merge status shown here is not checked against the team's trusted keys.");
  }

  function ChangeStatusPanel({ status, model, publish, configured }) {
    const [busy, setBusy] = useState(false);
    if (!configured) return null;
    if (!status) return h("p", { role: "status", className: "el-review-notice" }, "No CI run for this head.");
    const running = new Set(["would_execute", "executed"]);
    const failed = new Set(["failed", "refused"]);
    const passed = status.ci.tasks.filter((task) => task.state === "passed").length;
    const active = status.ci.tasks.filter((task) => running.has(task.state)).length;
    const failures = status.ci.tasks.filter((task) => failed.has(task.state)).length;
    const requestVoid = status.merge.requestHeadSha && status.merge.requestHeadSha !== model.commit;
    return h("section", { "aria-label": "CI and merge status", className: "el-review-notice" },
      h("div", { style: styles.row },
        h("strong", { "data-ci-state": status.ci.state }, status.stale ? `CI ${status.ci.state} · stale head` : `CI ${status.ci.state}`),
        status.ci.runId ? h("span", { style: styles.meta }, `Run ${status.ci.runId}`) : null,
        h("span", { style: styles.meta }, `Head ${status.headSha.slice(0, 12)}`)),
      status.ci.tasks.length ? h("p", { role: "status", style: styles.meta }, `${passed} passed · ${active} running · ${failures} failed · ${status.ci.tasks.length} total`) : null,
      status.ci.tasks.length ? h("div", { role: "table", "aria-label": "Pipeline tasks" }, status.ci.tasks.map((task) => {
        const start = task.startedAt ? Date.parse(task.startedAt) : NaN;
        const end = task.endedAt ? Date.parse(task.endedAt) : NaN;
        const duration = Number.isFinite(start) && Number.isFinite(end) && end >= start ? `${Math.round((end - start) / 1000)}s` : null;
        return h("div", { role: "row", key: task.name, style: { padding: "6px 0", borderTop: "1px solid var(--border)" } },
          h("div", { role: "cell" }, h("strong", null, task.name), " · ", task.state,
            task.reusedFrom ? ` · reused from ${task.reusedFrom}` : "", duration ? ` · ${duration}` : ""),
          task.detail ? h("p", { style: styles.meta }, task.detail) : null,
          task.logExcerpt ? h("pre", null, task.logExcerpt) : null,
          task.logUrl ? h("a", { href: task.logUrl, target: "_blank", rel: "noreferrer" }, "Full logs") : null);
      })) : null,
      status.gates.length ? h("ul", { "aria-label": "Merge gates" }, status.gates.map((gate) =>
        h("li", { key: gate.id, "data-gate-state": gate.state }, `${gate.id}: ${gate.state} · ${gate.reason}`))) : null,
      status.merge.state !== "none" ? h("p", { role: status.merge.state === "refused" ? "alert" : "status" },
        requestVoid ? "Merge request void: the review head changed." :
          status.merge.state === "merged" ? `Merged${status.merge.mergeSha ? ` at ${status.merge.mergeSha}` : ""}` :
            status.merge.state === "refused" ? `Merge refused: ${status.merge.reason}` :
              `Merge requested${status.merge.requestedBy ? ` by ${status.merge.requestedBy.slice(0, 8)}…` : ""}`) : null,
      h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: busy,
        onClick: async () => {
          setBusy(true);
          try { await publish(mergeRequestInput(model, model.viewer)); } finally { setBusy(false); }
        } }, busy ? "Queueing…" : "Request merge"),
      h("span", { style: styles.meta }, " The service re-checks authority and gates. A queued request is not a merge."));
  }

  function Workspace({ root, session, scope, onBack, onOpenMember, servicePubkeys, developmentKeys, statusEvents, initialView = "changes", threadId = null, backLabel = "All reviews", publishUnavailable = false }) {
    const [snapshot, setSnapshot] = useState({ status: "loading" });
    const generation = useRef(0);
    const [notice, setNotice] = useState("");
    const [split, setSplit] = useState(() => {
      try { return localStorage.getItem("enrichlayer.review.diff-layout.v1") === "split"; }
      catch { return false; }
    });
    const workspaceRef = useRef(null);
    const [adapter, setAdapter] = useState("jj");
    const [directory, setDirectory] = useState(() => readCheckouts()[tag(root, "a")] ?? "");
    const [editingCheckout, setEditingCheckout] = useState(false);
    const [localSource, setLocalSource] = useState(false);
    const [diff, setDiff] = useState({ status: "idle", files: [] });
    const [diffIdentity, setDiffIdentity] = useState(null);
    const [bundleIdentities, setBundleIdentities] = useState({});
    const [filePath, setFilePath] = useState("");
    const diffGeneration = useRef(0);
    const diffAbort = useRef(null);

    const load = useCallback(async () => {
      const current = ++generation.current;
      setSnapshot((previous) => ({ ...previous, status: previous.model ? "refreshing" : "loading" }));
      try {
        const related = await readConfirmedReviews(session, [
          { kinds: [1], "#e": [root.id], limit: 500 },
          ...(root.tags.some((value) => value[0] === "h")
            ? [{ kinds: [9], "#e": [root.id], "#h": [tag(root, "h")], limit: 500 }]
            : []),
          { kinds: [1619, 1630, 1631, 1632, 1633], "#E": [root.id], limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#e": [root.id], limit: 100 },
        ]);
        const model = reviewModel(root, related);
        let bundle = null;
        let members = [];
        let verdicts = [];
        let allRelated = related;
        let verdictEvents = [];
        const bundleEvent = related.map(parseBundle).find((value) => value?.memberIds.includes(model.id));
        if (bundleEvent) {
          const extra = await readConfirmedReviews(session, [
            { ids: bundleEvent.memberIds, kinds: [1618], limit: bundleEvent.memberIds.length },
            { kinds: [1619, 1630, 1631, 1632, 1633], "#E": bundleEvent.memberIds, limit: 100 },
            { kinds: [1619, 1630, 1631, 1632, 1633], "#e": bundleEvent.memberIds, limit: 100 },
            { kinds: [1], "#e": bundleEvent.memberIds, limit: 500 },
            { kinds: [9], "#e": bundleEvent.memberIds, "#h": [model.channelId], limit: 500 },
            { kinds: [1], "#e": [bundleEvent.id], limit: 100 },
            { kinds: [9], "#e": [bundleEvent.id], "#h": [model.channelId], limit: 100 },
          ]);
          const memberEvents = [...new Map([...related, ...extra].map((event) => [event.id, event])).values()];
          const roots = new Map(extra.filter((event) => event.kind === 1618).map((event) => [event.id.toLowerCase(), event]));
          bundle = bundleEvent;
          members = bundle.memberIds.map((id) => {
            const memberRoot = roots.get(id);
            if (!memberRoot) throw new Error(`Bundle member ${id.slice(0, 8)} is unavailable.`);
            return reviewModel(memberRoot, memberEvents);
          });
          verdicts = extra.map((event) => bundleVerdict(event, bundle, members)).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
          allRelated = memberEvents;
          verdictEvents = extra;
        }
        if (generation.current !== current) return;
        setSnapshot({ status: "ready", model, bundle, members, verdicts,
          related: allRelated, verdictEvents, viewer: session.viewer });
      } catch (error) {
        if (generation.current === current) {
          setSnapshot((previous) => ({ ...previous, status: "error", message: error instanceof Error ? error.message : String(error) }));
        }
      }
    }, [root, session]);
    useEffect(() => { void load(); }, [load]);

    const members = React.useMemo(() => (snapshot.members ?? []).map((member) =>
      reviewModel(member.root, snapshot.related ?? [], bundleIdentities[member.id] ?? null)
    ), [snapshot.members, snapshot.related, bundleIdentities]);
    const model = React.useMemo(() => {
      if (!snapshot.model) return null;
      const selected = members.find((member) => member.id === snapshot.model.id);
      return { ...(selected ?? reviewModel(root, snapshot.related ?? [], diffIdentity)), viewer: session.viewer };
    }, [snapshot.model, snapshot.related, members, root, diffIdentity, session.viewer]);
    useEffect(() => {
      ++diffGeneration.current;
      diffAbort.current?.abort();
      setEditingCheckout(false);
      setDiff({ status: "idle", files: [] });
      setDiffIdentity(null);
      setBundleIdentities({});
      setFilePath("");
      setNotice("");
    }, [root.id, model?.commit]);
    // A review that names a hosted repository shows its diff without being asked.
    const hasHosted = (model?.cloneUrls.length ?? 0) > 0;
    const useHosted = hasHosted && !localSource;
    useEffect(() => {
      if (useHosted) void readDiff();
      // Choosing the local checkout drops a hosted load still under way.
      return () => {
        ++diffGeneration.current;
        diffAbort.current?.abort();
        setDiff((previous) => (previous.status === "loading" ? { status: "idle", files: [] } : previous));
      };
    }, [root.id, model?.commit, model?.mergeBase, useHosted]);

    async function publish(input, verification = model) {
      setNotice("");
      try {
        if (publishUnavailable) throw new Error("The linked review thread is unavailable. Check the thread before posting.");
        if (!session.outbox.supports(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        if (threadId) {
          const current = await resolveReviewThread(session, root, servicePubkeys);
          if (ctx.relay.snapshot().session !== session) throw new Error("This review session changed. Reopen it before posting.");
          if (current.anchor?.id !== threadId) throw new Error("This thread no longer matches the selected review. Reopen it from Reviews.");
          if (current.model.commit !== model.commit) throw new Error("The review head changed. Refresh the review before posting.");
          input = { ...input, tags: [...input.tags.filter((entry) => entry[0] !== "e" || !["root", "reply"].includes(entry[3])),
            ["e", threadId, "", "root"], ["e", threadId, "", "reply"]] };
        } else await verifyReviewConversation(session, verification);
        const id = await session.outbox.send(input);
        setNotice(`Signed event ${id.slice(0, 12)} queued. Refresh does not prove relay acceptance.`);
        await load();
        return id;
      } catch (error) {
        setNotice("");
        setSnapshot((previous) => ({ ...previous, status: "error", message: error instanceof Error ? error.message : String(error) }));
        return null;
      }
    }

    async function readDiff() {
      if (!model) return;
      const current = ++diffGeneration.current;
      diffAbort.current?.abort();
      const controller = new AbortController();
      diffAbort.current = controller;
      setDiff({ status: "loading", files: [] });
      setDiffIdentity(null);
      try {
        const loaded = await loadReviewDiff(ctx.host, model, { hosted: useHosted, adapter, directory, signal: controller.signal });
        const content = loaded.diff;
        const files = parseDiff(content);
        const identity = await computeDiffIdentity(ctx.host, content, controller.signal);
        if (diffGeneration.current !== current) return;
        setDiffIdentity(identity);
        setBundleIdentities((previous) => ({ ...previous, [model.id]: identity }));
        if (!useHosted) writeCheckout(model.repoAddress, directory);
        setDiff({ status: "ready", files, raw: content, head: model.commit, label: loaded.label });
        setEditingCheckout(false);
        setFilePath((currentPath) => files.some((file) => file.path === currentPath) ? currentPath : files[0]?.path ?? "");
      } catch (error) {
        if (diffGeneration.current === current) setDiff({ status: "error", message: error instanceof Error ? error.message : String(error), detail: error?.detail, files: [] });
      } finally {
        if (diffAbort.current === controller) diffAbort.current = null;
      }
    }
    useEffect(() => () => diffAbort.current?.abort(), []);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchIndex, setSearchIndex] = useState(0);
    const [viewedDigest, setViewedDigest] = useState("");
    const [viewed, setViewed] = useState(new Set());
    const viewedScope = `${scope ?? session.scope ?? session.viewer}:${model?.repoAddress ?? ""}:${root.id}:${model?.commit ?? ""}`;
    useEffect(() => {
      let live = true;
      setViewed(new Set());
      setViewedDigest("");
      if (!diff.raw) return;
      sha256(diff.raw).then((digest) => {
        if (!live) return;
        setViewedDigest(digest);
        setViewed(viewedFiles(localStorage, viewedScope, digest));
      }).catch(() => {});
      return () => { live = false; };
    }, [diff.raw, viewedScope]);
    const search = React.useMemo(
      () => searchDiff(diff.files, searchQuery, split, 200, true),
      [diff.files, searchQuery, split],
    );
    useEffect(() => setSearchIndex(0), [searchQuery, diff.raw]);
    function chooseLayout(next) {
      if (next === split) return;
      const current = search.matches[searchIndex];
      if (current) {
        const alternate = searchDiff(diff.files, searchQuery, next, 200, true);
        const same = alternate.matches.findIndex((item) => item.filePath === current.filePath && item.rows.some((row) => current.rows.includes(row)));
        setSearchIndex(Math.max(0, same));
      }
      setSplit(next);
      try { localStorage.setItem("enrichlayer.review.diff-layout.v1", next ? "split" : "unified"); } catch { /* Optional layout preference. */ }
    }
    useEffect(() => {
      if (!search.matches.length) return;
      const index = Math.min(searchIndex, search.matches.length - 1);
      setFilePath(search.matches[index].filePath);
    }, [search, searchIndex]);
    useEffect(() => {
      const active = workspaceRef.current?.querySelector("[data-review-search-active='true']");
      const visibleMatch = active?.querySelector("mark") ?? active;
      visibleMatch?.scrollIntoView?.({ block: "center", inline: "nearest" });
    }, [filePath, searchIndex, searchQuery, split]);
    // the latest trusted visual review run and per-frame decisions.
    const [view, setView] = useState(initialView);
    const frameDrafts = React.useMemo(() => new Map(), [session, scope, model?.id, model?.commit]);
    const [jump, setJump] = useState(null);
    useEffect(() => {
      const page = workspaceRef.current;
      const nav = page?.querySelector(".el-review-overview");
      if (!nav || typeof ResizeObserver !== "function") return undefined;
      const measure = () => page.style.setProperty("--el-review-overview-height", nav.offsetHeight + "px");
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(nav);
      return () => observer.disconnect();
    }, [model?.id]);
    useEffect(() => {
      if (!jump) return;
      const target = workspaceRef.current?.querySelector(jump);
      if (target) { target.focus({ preventScroll: true }); target.scrollIntoView?.({ block: "center" }); }
      setJump(null);
    }, [jump, view]);
    const visualIdentity = diff.status === "ready" && diff.head === model?.commit ? diffIdentity : null;
    const visualMessages = React.useMemo(() => model ? VisualReview.visualReviewMessages(snapshot.related ?? [], model,
      VisualReview.visualReviewSigners(model, servicePubkeys)) : [], [snapshot.related, model, servicePubkeys]);
    const visualSelection = React.useMemo(() => model ? VisualReview.selectVisualReview(visualMessages, model.commit) : null,
      [visualMessages, model?.commit]);
    const visualLoaded = useVisualReviewDocument(session, visualSelection);
    const visual = React.useMemo(() => VisualReview.visualReviewState(visualSelection, visualLoaded, visualIdentity),
      [visualSelection, visualLoaded, visualIdentity]);
    const visualShots = visual.status === "ready" ? visual.shots : [];
    const submissions = React.useMemo(() => {
      if (!model || visual.status !== "ready" || visual.freshness !== "current") return [];
      const context = { review: model, run: visual.message, document: visual.document, actors: reviewActors(model), threadId };
      const latest = new Map();
      for (const event of snapshot.related ?? []) {
        const row = VisualReview.parseVisualFeedbackEvent(event, context);
        if (!row) continue;
        const previous = latest.get(row.signer);
        if (!previous || row.createdAt > previous.createdAt || (row.createdAt === previous.createdAt && row.id > previous.id)) latest.set(row.signer, row);
      }
      return [...latest.values()].sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    }, [model, visual, snapshot.related, threadId]);

    async function saveVisualFeedback(action, value) {
      if (visual.status !== "ready" || visual.freshness !== "current" || visual.document.skippedShots) throw new Error("Open the complete current capture to save feedback.");
      const confirmed = await readReviewById(session, model.channelId, model.id);
      const history = await readFeedMemberHistory((filters) => readConfirmedReviews(session, filters), [model.id], [model.channelId]);
      if (!history) throw new Error("The complete review history is unavailable. Refresh before saving feedback.");
      const current = reviewModel(confirmed, history);
      const messages = VisualReview.visualReviewMessages(history, current, VisualReview.visualReviewSigners(current, servicePubkeys));
      const selection = VisualReview.selectVisualReview(messages, current.commit);
      if (!selection?.atHead || selection.message.id !== visual.message.id || ctx.relay.snapshot().session !== session) {
        throw new Error("This capture or review session changed. Refresh before saving feedback.");
      }
      const context = { review: current, run: selection.message, document: visual.document, actors: reviewActors(current) };
      const input = VisualReview.visualFeedbackInput(context, session.viewer, action, value);
      if (!threadId) {
        const link = await resolveReviewThread(session, confirmed, servicePubkeys);
        const parent = link.anchor?.id ?? current.conversationId;
        if (!parent) throw new Error("Open the review conversation before submitting feedback.");
        input.tags.push(["e", parent, "", "root"], ["e", parent, "", "reply"]);
      }
      return publish(input, current);
    }
    const visualRollup = VisualReview.frameRollup(visualShots, model?.frameDecisions, session.viewer);
    const showVisual = view === "visual" && visualMessages.length > 0;

    if (snapshot.status === "loading") return h("section", { "data-el-review": "", style: styles.page }, h("p", { role: "status", className: "el-review-status" }, "Loading review…"));
    if (!model) return h("section", { "data-el-review": "", style: styles.page }, h("button", { type: "button", className: "el-review-back", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel), h("p", { role: "alert", className: "el-review-status" }, snapshot.message), h("button", { type: "button", "data-el-button": "outline", style: styles.button, onClick: load }, "Try again"));
    const file = diff.files.find((candidate) => candidate.path === filePath);
    const loadedForHead = diff.status === "ready" && diff.head === model.commit;
    const status = statusForReview(statusEvents, model, servicePubkeys);
    const match = search.matches[Math.min(searchIndex, search.matches.length - 1)];
    const matchedLine = match?.rows[0];
    const matchLocation = !matchedLine ? "" : matchedLine.type === "hunk" ? "hunk heading" :
      matchedLine.type === "old" ? `base line ${matchedLine.oldLine}` : `head line ${matchedLine.newLine}`;
    const shownFrames = new Set(visualShots.map((shot) => VisualReview.frameKey(shot.frame)));
    const otherThreads = model.threads.filter((thread) => thread.root.commit !== model.commit || !thread.root.anchor ||
      (thread.root.anchor.frame && !shownFrames.has(VisualReview.frameKey(thread.root.anchor.frame))));
    const freshFrames = visual.status === "ready" && visual.freshness !== "stale";
    const rejectedShots = freshFrames ? visualShots.map((shot, index) => ({ shot, index }))
      .filter(({ shot }) => visualRollup.byFrame.get(VisualReview.frameKey(shot.frame))?.state === "rejected") : [];
    const ciLabel = !servicePubkeys.size ? "CI unavailable" : !status ? "No CI reported" : status.stale ? "CI for earlier head" : `CI ${status.ci.state}`;
    const latestVerdict = snapshot.bundle ? snapshot.verdictEvents
      .map((event) => bundleVerdict(event, snapshot.bundle, members, bundleIdentities))
      .filter(Boolean).sort((a, b) => b.createdAt - a.createdAt)[0] : null;
    const jumpButton = (label, selector, visualView) => h("button", { type: "button", "data-el-button": "link", onClick: () => {
      if (visualView) setView("visual");
      if (selector === "[data-review-checks]") { const checks = workspaceRef.current?.querySelector(selector); if (checks) checks.open = true; }
      setJump(selector);
    } }, label);
    return h(
      "section",
      { ref: workspaceRef, "data-el-review": "", style: styles.page, "aria-label": `Review ${model.title}` },
      h("button", { type: "button", className: "el-review-back", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, model.title),
        h("p", { "data-el-page-description": "" }, `${model.branchName ?? model.id.slice(0, 12)} · ${model.commit.slice(0, 12)} · ${model.approvals.length} approvals · ${model.changeRequests.length} change requests`))),
      h("nav", { className: "el-review-overview", "aria-label": "Current revision and decisions" },
        h("strong", { title: model.commit }, `Head ${model.commit.slice(0, 12)}`),
        model.changeRequests.length ? jumpButton(`${model.changeRequests.length} change request${model.changeRequests.length === 1 ? "" : "s"}`, "[data-change-requests]") : null,
        jumpButton(ciLabel, "[data-review-checks]"),
        freshFrames && visualRollup.frames > 0 ? jumpButton(`${visualRollup.rejected ? visualRollup.rejected + " rejected" : visualRollup.pending + " pending"} of ${visualRollup.frames} frames`,
          rejectedShots.length ? `[aria-labelledby="el-visual-shot-${rejectedShots[0].index}"]` : ".el-visual", true) : null,
        snapshot.bundle ? jumpButton(`Bundle · ${members.length} revisions`, "[data-review-bundle]") : null,
        reviewActors(model).has(session.viewer?.toLowerCase()) ? jumpButton("Review this head", "[data-head-decision]") : null),
      rejectedShots.length > 1 && h("details", null, h("summary", null, "Rejected frames"),
        rejectedShots.map(({ shot, index }) => h("div", { key: VisualReview.frameKey(shot.frame) },
          jumpButton(VisualReview.frameTitle(shot.frame), `[aria-labelledby="el-visual-shot-${index}"]`, true)))),
      visualMessages.length ? h("div", { role: "group", "aria-label": "Review view", "data-segments": "" },
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !showVisual, onClick: () => setView("changes") }, "Changes"),
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": showVisual, onClick: () => setView("visual") }, "Visual")) : null,

      developmentKeys ? h(DevelopmentKeysNotice) : null,
      h("details", { "data-review-checks": "", tabIndex: -1 }, h("summary", null, "Checks and merge"),
        h(ChangeStatusPanel, { status, model, publish, configured: servicePubkeys.size > 0 })),
      snapshot.bundle ? h(
        "section",
        { "aria-label": "JJ review bundle", "data-review-bundle": "", tabIndex: -1, style: { border: "1px solid var(--border)", padding: "0.65rem", borderRadius: "0" } },
        h("strong", null, snapshot.bundle.title),
        h("div", { style: styles.row }, members.map((member, index) => h("button", { key: member.id, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": member.id === model.id, onClick: () => onOpenMember(member.root) }, `${index + 1}. ${member.title} · ${member.commit.slice(0, 8)}`))),
        latestVerdict ? h("p", { role: "status" }, `${latestVerdict.decision === "bundle-approval" ? "Bundle approved" : "Bundle changes requested"} · ${latestVerdict.current ? "current heads" : "historical heads"}${latestVerdict.trusted ? "" : " · untrusted signer"}`) : h("p", { style: styles.meta }, "No bundle verdict covers these members."),
        h(BundleDecision, { bundle: snapshot.bundle, members, model, publish, currentIdentity: diffIdentity,
          adapter, directory, localSource, onIdentities: setBundleIdentities }),
      ) : null,
      notice ? h("p", { role: "status" }, notice) : null,
      snapshot.status === "error" ? h("p", { role: "alert" }, snapshot.message) : null,
      showVisual ? h(VisualReviewTab, {
        state: visual, rollup: visualRollup, submissions, onFeedback: saveVisualFeedback, viewer: session.viewer, drafts: frameDrafts, media: (url) => session.media?.(url) ?? null,
        canDecide: reviewActors(model).has(session.viewer?.toLowerCase()),
        decideHint: "Only a requested reviewer or the repository owner can accept or reject frames.",
        threadsFor: (frame) => model.threads.filter((thread) => thread.root.commit === model.commit && sameAnchor(thread.root.anchor, { frame })),
        renderThread: (thread) => h(Discussion, { key: thread.root.id, thread, model, publish }),
        onDecide: (frame, frameDecision, note) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, frameDecision, content: note, diffIdentity: visualIdentity })),
        onAsk: (frame, content) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, content })),
        buttonStyle: styles.button, inputStyle: { ...styles.input, resize: "vertical" },
      }) : h(React.Fragment, null,
      loadedForHead && h("div", { style: styles.row }, h("span", { style: styles.meta },
        diff.label), h("button", { type: "button", "data-el-button": "outline", style: styles.button,
        "aria-expanded": editingCheckout, onClick: () => setEditingCheckout(!editingCheckout) }, editingCheckout ? "Hide checkout settings" : "Change checkout")),
      hasHosted && (!loadedForHead || editingCheckout) && h("div", { style: { ...styles.row, margin: "20px 0 8px" } },
        h("div", { role: "group", "aria-label": "Read the diff from", "data-segments": "" },
          [[false, "Hosted repository"], [true, "Local checkout"]].map(([value, label]) => h("button", { key: label, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": localSource === value, onClick: () => setLocalSource(value) }, label))),
        useHosted && h("button", { type: "button", disabled: diff.status === "loading", "data-el-button": "outline", style: styles.button, onClick: () => void readDiff() }, diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      !useHosted && (!loadedForHead || editingCheckout) && h(
        "form",
        { className: "el-review-toolbar", style: { ...styles.row, margin: "20px 0 8px" }, onSubmit: (event) => { event.preventDefault(); void readDiff(); } },
        h("input", { "aria-label": "Local checkout path", value: directory, onInput: (event) => setDirectory(event.target.value), placeholder: "/path/to/checkout", required: true, style: { ...styles.input, flex: "1 1 18rem" } }),
        h("div", { role: "group", "aria-label": "Diff source", "data-segments": "" },
          ["jj", "git"].map((value) => h("button", { key: value, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": adapter === value, onClick: () => setAdapter(value) }, value === "jj" ? "JJ" : "Git"))),
        h("button", { type: "submit", disabled: diff.status === "loading", "data-el-button": "outline", style: styles.button }, diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      (!loadedForHead || editingCheckout) && h("p", { style: styles.meta }, useHosted
        ? "The diff is read from the hosted repository this review names. Nothing is typed, and no checkout is needed."
        : "Load a read-only diff from a local checkout containing this review’s commits."),
      diff.status === "error" && h("div", null, h("p", { role: "alert" }, diff.message), diff.detail &&
        h("details", null, h("summary", null, useHosted ? "Show diagnostic" : "Show checkout diagnostic"), h("pre", { className: "el-review-diagnostic" }, diff.detail))),
      diff.files.length ? h(
        React.Fragment,
        null,
        h("div", { className: "el-review-reading-tools" },
          h("div", { style: styles.row },
            h(FilePicker, { files: diff.files, value: filePath, onChange: (path) => {
              if (path !== filePath) setSearchQuery("");
              setFilePath(path);
            } }),
            file && h("button", { type: "button", "data-el-button": "outline", style: styles.button,
              disabled: !viewedDigest || viewed.has(file.path),
              onClick: () => setViewed(markFileViewed(localStorage, viewedScope, viewedDigest, file.path)) },
              viewed.has(file.path) ? "Viewed" : "Mark file viewed"),
            h("span", { role: "status", style: styles.meta }, `${diff.files.filter((candidate) => viewed.has(candidate.path)).length} of ${diff.files.length} files viewed`)),
          h("div", { style: styles.row },
            h("div", { role: "group", "aria-label": "Diff layout", "data-segments": "" },
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !split, onClick: () => chooseLayout(false) }, "Unified"),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": split, onClick: () => chooseLayout(true) }, "Split")),
            h("div", { role: "search", className: "el-review-diff-search" },
              h("input", { type: "search", "aria-label": "Search diff", placeholder: "Search all changed files…",
                value: searchQuery, onInput: (event) => setSearchQuery(event.target.value), style: styles.input }),
              searchQuery && h("span", { role: "status", style: styles.meta }, match
                ? `${Math.min(searchIndex + 1, search.matches.length)} of ${search.matches.length} matches · ${matchLocation}${search.truncated ? " · first 200 shown" : ""}` : "No diff matches."),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: search.matches.length < 2,
                onClick: () => setSearchIndex((index) => (index - 1 + search.matches.length) % search.matches.length) }, "Previous"),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, disabled: search.matches.length < 2,
                onClick: () => setSearchIndex((index) => (index + 1) % search.matches.length) }, "Next")))),
        file && h(FileDiff, { key: file.path, file, model, publish, split, query: searchQuery,
          highlightSourceIndex: match?.filePath === file.path ? match.sourceIndex : null }),
      ) : null,
      diff.status === "ready" && !diff.files.length ? h("pre", { style: { whiteSpace: "pre-wrap" } }, diff.raw || "No file changes.") : null,
      ),
      model.changeRequests.length ? h("section", { "data-change-requests": "", tabIndex: -1, "aria-label": "Changes requested on this head" },
        h("h2", { "data-el-section-title": "" }, "Changes requested on this head"),
        model.changeRequests.map((entry) => h("p", { key: entry.id, className: "el-review-prose" }, entry.content))) : null,
      h(ReviewRequest, { model, publish }),
      h(Decision, { key: model.commit, model, publish, diffIdentity: loadedForHead ? diffIdentity : null,
        diffLoaded: loadedForHead, status, configured: servicePubkeys.size > 0,
        frameNotice: visual.status === "ready" && visual.freshness !== "stale" ? VisualReview.frameRejectionNotice(visualRollup) : null }),
      otherThreads.length ? h("section", null, h("h2", { style: { fontSize: "1rem" } }, "General and earlier discussions"), otherThreads.map((thread) => h(Discussion, { key: thread.root.id, thread, model, publish }))) : null,
    );
  }

  // Stock Buzz cannot sign a review root, so the page queues one. The form is
  // collapsed by default: opening a review is the common path, requesting a
  // root is occasional and needs a worker to consume it.
  function ReviewOpenForm({ session, scope, channel, channelName }) {
    const [fields, setFields] = useState({
      repoAddress: "", subject: "", body: "", commit: "",
      mergeBase: "", branchName: "", clones: "", reviewers: "",
    });
    const [busy, setBusy] = useState(false);
    const [queued, setQueued] = useState("");
    const [error, setError] = useState("");
    const update = (key) => (change) => setFields((value) => ({ ...value, [key]: change.target.value }));
    const submit = async (change) => {
      change.preventDefault();
      setBusy(true);
      setError("");
      setQueued("");
      try {
        if (!session.outbox.supports?.(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        const input = reviewOpenInput({
          viewer: session.viewer,
          channelId: channel,
          repoAddress: fields.repoAddress,
          subject: fields.subject,
          body: fields.body,
          commit: fields.commit,
          mergeBase: fields.mergeBase,
          branchName: fields.branchName,
          cloneUrls: fields.clones.split(/[\s,]+/).filter(Boolean),
          reviewers: fields.reviewers.split(/[\s,]+/).filter(Boolean),
        });
        const id = await session.outbox.send(input);
        setQueued(id);
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : String(problem));
      } finally {
        setBusy(false);
      }
    };
    const field = (key, label, extra = {}) => h("label", { className: "el-review-field" }, label,
      h("input", { "aria-label": label, value: fields[key], onInput: update(key), style: styles.input, ...extra }));
    return h("details", { className: "el-review-open-root" },
      h("summary", null, "Request a review"),
      h("form", { style: { ...styles.row, alignItems: "end", margin: "12px 0 0" }, onSubmit: submit },
        h("p", { style: { ...styles.meta, width: "100%" } }, `Request a review in ${channelName}.`),
        field("repoAddress", "Repository address", { placeholder: `30617:${session.viewer ?? ""}:repository` }),
        field("subject", "Subject", { maxLength: 500 }),
        field("commit", "Head commit", { placeholder: "40–64 hex" }),
        field("mergeBase", "Merge base"),
        field("branchName", "Branch"),
        field("clones", "Clone URLs", { placeholder: "https://… or file:///…" }),
        field("reviewers", "Reviewer public keys"),
        h("label", { className: "el-review-field" }, "Description",
          h("textarea", { "aria-label": "Description", value: fields.body, onInput: update("body"), rows: 4, style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy }, busy ? "Queuing…" : "Request review")),
      error ? h("p", { role: "alert" }, error) : null,
      queued ? h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, `Signed request ${queued} queued. A review worker turns it into the review root.`),
        HEX64.test(queued) && h(OpenThreadButton, { session, scope, channel, thread: queued }, "Open request thread")) : null);
  }

  function ReviewPage({ navigation }) {
    const route = reviewRoute(navigation?.target?.route?.params);
    useReviewStyles();
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    if (!session) return h("section", { "data-el-review": "", style: styles.page }, h("h1", { "data-el-page-title": "" }, "Reviews"), h("p", { role: "status", className: "el-review-status" }, "Connect to a community to load reviews."));
    const scope = connection.scope ?? session.scope;
    const storageKey = scope && session.viewer ? "enrichlayer.review.navigation.v1." + JSON.stringify([scope, session.viewer]) : null;
    return h(ReviewBrowser, { key: JSON.stringify([scope, session.viewer, connection.generation, route]), session, scope, storageKey, route });
  }

  function ReviewQueue({ reviews, viewer, statusEvents, servicePubkeys, openRoot }) {
    const requested = [], authored = [];
    let hasCi = false;
    for (const { event, model } of reviews) {
      const status = statusForReview(statusEvents, model, servicePubkeys);
      if (status) hasCi = true;
      const ownReview = model.author === viewer || model.changeAuthor === viewer;
      (ownReview ? authored : requested).push({ event, model, status });
    }
    return h("div", { className: "el-review-groups" },
      [["Requested from you", requested], ["Authored by you", authored]].map(([title, rows]) =>
        rows.length > 0 && h("section", { key: title, "aria-label": title },
          h("div", { className: "el-group-title" }, h("h2", { "data-el-section-title": "" }, title), h("span", null, rows.length)),
          rows.map(({ event, model, status }) => h("button", { key: event.id, type: "button",
            className: "el-review-list-item", "data-review-id": event.id, "data-has-ci": hasCi ? "" : undefined,
            onClick: () => openRoot(event) },
            h("span", { className: "el-row-title" }, model.title),
            h("span", { className: "el-row-revision" },
              model.branchName && h("span", { title: `Branch ${model.branchName}` }, model.branchName),
              h("code", { title: `Head ${model.commit}` }, model.commit.slice(0, 12))),
            hasCi && h("span", { className: "el-row-ci", "data-ci-state": status?.ci.state ?? "none" },
              status ? `CI ${status.ci.state}${status.stale ? " (stale)" : ""}` : "No CI run"))))),
      !hasCi && h("p", { style: { ...styles.meta, margin: 0 } }, servicePubkeys.size
        ? "No CI run has been reported for these heads." : "CI reporting is not configured."));
  }

  function ChannelLinks({ session, scope, channel, refresh }) {
    const [inbox, setInbox] = useState(null);
    const [enabled, setEnabled] = useState(false);
    const [filter, setFilter] = useState("requested");
    const [queued, setQueued] = useState({});
    const [rows, setRows] = useState([]);
    const [notice, setNotice] = useState("");
    useEffect(() => {
      let live = true;
      let pending = false;
      const load = async () => {
        if (pending) return;
        pending = true;
        try {
          const messages = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], limit: 250 }]);
          const found = new Map();
          for (const event of messages.filter(e => topLevelMessage(e, channel)).sort(byTime)) {
            for (const link of providerLinks(event)) if (!found.has(link.url)) found.set(link.url, { thread: event.id, link });
          }
          if (live) { setRows([...found.values()].reverse()); setNotice(""); }
          if (enabled) {
            const snapshot = await providerCall(ctx.host, { viewer: session.viewer, action: "inbox" });
            if (live) setInbox(snapshot);
          }
        } catch { if (live) { setInbox(null); setNotice("Check the desktop review helper and channel access, then refresh."); } }
        finally { pending = false; }
      };
      void load();
      const timer = setInterval(() => { if (!document.hidden) void load(); }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [session, scope, channel, refresh, enabled]);
    async function start(item) {
      setQueued(q => ({ ...q, [item.url]: "Pending" }));
      try {
        const marker = "review-link-" + await sha256(item.url);
        const prior = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], "#t": [marker], limit: 50 }]);
        const previous = prior.find(e => topLevelMessage(e, channel) && providerLinks(e).some(l => l.url === item.url));
        const id = previous?.id ?? await session.outbox.send({ kind: 9, tags: [["h",channel],["t",marker]], content: item.url });
        const events = await readConfirmedReviews(session, [{ ids:[id], kinds:[9], "#h":[channel] }]);
        if (events.some(e => e.id === id && topLevelMessage(e,channel) && providerLinks(e).some(l => l.url === item.url)))
          setRows(rows => [{thread:id,link:item}, ...rows.filter(row => row.link.url !== item.url)]);
      } catch { setQueued(q => ({ ...q, [item.url]: "Check channel before retrying" })); }
    }
    const items = inbox?.items.filter(item => filter === "all" || item[filter]);
    return h("section", { "aria-label": "Linked reviews", style: { overflowWrap: "anywhere" } },
      !enabled && h("button", { "data-el-button":"outline", onClick: () => setEnabled(true) }, "Show my provider inbox"),
      enabled && !inbox && !notice && h("p", {role:"status"}, "Checking open reviews…"),
      inbox && h("div", null, h("h2", null, "Open on GitLab and GitHub"),
        h("div", {role:"group", "aria-label":"Provider reviews", "data-segments":""},
          [["requested","Assigned to me"],["authored","Mine"],["all","All open"]].map(([key,text]) =>
            h("button", {key, "data-el-button":"outline","aria-pressed":key === filter,onClick:()=>setFilter(key)}, text))),
        !items.length && h("p",null,"No matching reviews in configured repositories."),
        items.map(item => {
          const row = rows.find(row => row.link.url === item.url);
          return h("article", {key:item.url,className:"el-review-discussion"},
            h("strong",null,item.title), h("p",null,item.url),
            h("p",null,item.head.slice(0,12) + " · " + (item.reviewers.join(", ") || "No reviewers assigned")),
            row ? h(OpenThreadButton,{session,scope,channel,thread:row.thread},"Open thread") :
              inbox.destination?.channel === channel && scope === inbox.destination.relay + ":" + session.viewer && h("button",{"data-el-button":"outline",disabled:!!queued[item.url],onClick:()=>start(item)},
                queued[item.url] || "Post link to #reviews"));
        })),
      rows.length > 0 && h("h2", null, "Recent provider threads"),
      notice && h("p", { role: "status" }, notice),
      rows.map(({ thread, link }) => h("div", { key: link.url, style: styles.row },
        h(OpenThreadButton, { session, scope, channel, thread }, link.name + " · " + link.repo + " · " + link.number))));
  }

  function ReviewBrowser({ session, scope, storageKey, route }) {
    const channels = useSyncExternalStore(session.channels.subscribeList, session.channels.list, session.channels.list);
    const [initial] = useState(() => {
      if (route) return route;
      try {
        const saved = storageKey && JSON.parse(localStorage.getItem(storageKey));
        if (saved && typeof saved.channel === "string" && saved.channel && saved.channel.length <= 128) {
          return { channel: saved.channel, review: HEX64.test(saved.review ?? "") ? saved.review : "" };
        }
      } catch { /* Browser storage can be unavailable. */ }
      return { channel: "", review: "" };
    });
    function remember(channel, review = "") {
      if (!storageKey) return;
      try { localStorage.setItem(storageKey, JSON.stringify({ channel, review })); } catch { /* Optional navigation history. */ }
    }
    const [channelId, setChannelId] = useState(initial.channel);
    const [pending, setPending] = useState(initial.review);
    const [selected, setSelected] = useState(null);
    const [refresh, setRefresh] = useState(0);
    const [eventId, setEventId] = useState(initial.review);
    const [openError, setOpenError] = useState("");
    const [snapshot, setResult] = useState(null);
    const [olderRequest, setOlderRequest] = useState(null);
    const listed = channels.channels.some((entry) => entry.id === channelId && !entry.cached);
    const listReady = channels.status === "ready" || (channels.status == null && channels.channels.length > 0);
    const [lookup, setLookup] = useState(null);
    const lookupIntent = React.useMemo(() => ({}), [session, channelId, listed, listReady, refresh]);
    const canResolve = typeof session.channels.resolve === "function";
    useEffect(() => {
      if (!listReady || !channelId || listed || !canResolve) return;
      const controller = new AbortController();
      async function resolve() {
        try {
          await session.channels.resolve([channelId], { signal: controller.signal, priority: "foreground" });
          if (controller.signal.aborted) return;
          const current = session.channels.list();
          const found = session.channels.get ? session.channels.get(channelId) : current.channels.find((entry) => entry.id === channelId);
          const missing = !found && (typeof session.channels.get === "function" || (current.status === "ready" && current.coverage !== "partial"));
          setLookup({ intent: lookupIntent, found: found?.cached ? null : found, missing });
        } catch {
          if (!controller.signal.aborted) setLookup({ intent: lookupIntent, failed: true });
        }
      }
      void resolve();
      return () => controller.abort();
    }, [lookupIntent, canResolve]);
    const checked = lookup?.intent === lookupIntent ? lookup : null;
    // Exact resolution can authorize a readable channel that never appears in the roster.
    const exact = checked?.found && (session.channels.get ? session.channels.get(channelId) : checked.found);
    const resolvedChannel = exact?.cached ? null : exact;
    const lostResolution = Boolean(checked?.found && !resolvedChannel);
    useEffect(() => { if (lostResolution) setRefresh((value) => value + 1); }, [lostResolution]);
    const availableChannels = resolvedChannel && !listed ? [...channels.channels.filter((entry) => entry.id !== channelId), resolvedChannel] : channels.channels;
    const authorized = listed || Boolean(resolvedChannel);
    const absentFromRoster = !channels.channels.some((entry) => entry.id === channelId);
    const missing = listReady && channelId && !authorized && (checked?.missing || (!canResolve && absentFromRoster && channels.coverage !== "partial"));
    const joined = channels.channels.filter((entry) => !entry.cached && entry.viewerMembership?.joined !== false);
    const reviewChannels = joined.filter((entry) => /^#?reviews?$/i.test(entry.name?.trim() ?? ""));
    const defaultChannel = reviewChannels.length === 1 ? reviewChannels[0] : joined[0];
    const channel = authorized ? channelId : listReady && (!channelId || missing) ? defaultChannel?.id ?? "" : "";
    const result = snapshot?.channel === channel ? snapshot : { status: "loading", reviews: [] };
    const channelName = availableChannels.find((entry) => entry.id === channel)?.name ?? channel;
    const channelSelect = useRef(null);
    const listRef = useRef(null);
    const returnRow = useRef(null);
    const returning = useRef(false);
    const opening = Boolean(pending);
    function selectChannel(id) {
      setOlderRequest(null);
      setChannelId(id);
      setPending("");
      setSelected(null);
      setEventId("");
      returnRow.current = null;
      remember(id);
    }
    function openRoot(event) {
      const destination = tags(event, "h");
      const destinationId = destination.length === 1 ? destination[0][1] : null;
      if (!availableChannels.some((entry) => entry.id === destinationId)) {
        setSelected(null);
        setPending("");
        setOpenError("This review has no available channel.");
        return;
      }
      if (!selected) returnRow.current = { id: event.id, channel, top: listRef.current?.scrollTop ?? 0 };
      setSelected(event);
      setChannelId(destinationId);
      setOpenError("");
      setPending("");
      remember(destinationId, event.id);
    }
    function backToList() {
      returning.current = true;
      const previous = returnRow.current?.channel;
      const destination = availableChannels.some((entry) => entry.id === previous) ? previous : channel;
      setSelected(null);
      setChannelId(destination);
      remember(destination);
    }
    React.useLayoutEffect(() => {
      if (selected || !returning.current || result.status === "loading") return;
      returning.current = false;
      const page = listRef.current;
      const saved = returnRow.current;
      const row = [...page.querySelectorAll("[data-review-id]")].find((node) => node.dataset.reviewId === saved?.id);
      if (saved) page.scrollTop = saved.top;
      (row ?? channelSelect.current)?.focus({ preventScroll: true });
      if (!row) channelSelect.current?.scrollIntoView?.({ block: "nearest" });
    }, [selected, result]);
    useEffect(() => { session.channels.ensureList(); }, [session]);
    useEffect(() => {
      if (!listReady) return;
      if (missing) {
        selectChannel(channel);
        setOpenError("That review channel is no longer available. Choose an available channel.");
        return;
      }
      if (!channel || !pending) return;
      let live = true;
      readReviewById(session, channel, pending).then(
        (event) => { if (live) openRoot(event); },
        (error) => {
          if (!live) return;
          setPending("");
          setOpenError(error instanceof Error ? error.message : String(error));
          if (error instanceof ReviewUnavailable) remember(channel);
        },
      );
      return () => { live = false; };
    }, [session, listReady, missing, channel, pending]);
    const older = olderRequest?.channel === channel && olderRequest.refresh === refresh ? olderRequest : null;
    useEffect(() => {
      if (!channel) return;
      let current = true;
      setResult(previous => older ? { ...previous, loadingOlder: true, moreError: "" } : { channel, status: "loading", reviews: [] });
      discoverReviewPage(session, channel, older?.cursor).then(
        (page) => {
          if (!current) return;
          setResult(previous => {
            const records = new Map((older ? previous.reviews : []).map(row => [row.event.id, row]));
            const skipped = new Set(older ? previous.skippedIds : []);
            for (const event of page.reviews) {
              try { records.set(event.id, { event, model: reviewModel(event, []) }); }
              catch { skipped.add(event.id); }
            }
            return { channel, status: "ready", reviews: [...records.values()], skippedIds: skipped, skipped: skipped.size,
              next: page.next, crowded: page.crowded || (older && previous.crowded) };
          });
        },
        (error) => {
          if (!current) return;
          const message = error instanceof Error ? error.message : String(error);
          setResult(previous => older ? { ...previous, loadingOlder: false, moreError: message } :
            { channel, status: "error", message, reviews: [] });
        },
      );
      return () => { current = false; };
    }, [session, channel, refresh, older]);
    const trust = useServiceKeys(session);
    const statusEvents = useArtifactEvents(session, channel, CHANGE_STATUS_TYPE);
    if (selected && authorized) return h(ctx.conversation?.ui?.Workspace || ctx.conversation?.ui?.Thread ? ReviewThreadEntry : Workspace, { key: selected.id, root: selected, session, scope, onBack: backToList, onOpenMember: openRoot, servicePubkeys: trust.servicePubkeys, developmentKeys: trust.development, statusEvents,
      initialView: route?.review === selected.id ? route.view : "changes" });
    return h(
      "section",
      { ref: listRef, "data-el-review": "", style: styles.page, "aria-label": "Reviews" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("h1", { "data-el-page-title": "" }, "Reviews"),
          h("p", { "data-el-page-description": "" }, result.status === "ready" && channel
            ? `${channelName} · ${result.reviews.length} native ${result.reviews.length === 1 ? "review" : "reviews"}`
            : "Reviews you authored or were asked to review.")),
        h("div", { "data-el-page-actions": "" },
          h("select", { ref: channelSelect, "aria-label": "Review channel", value: channel, onChange: (event) => {
            setOpenError(""); selectChannel(event.target.value);
          }, style: styles.input }, !channel && h("option", { value: "", disabled: true }, "Choose a channel"),
          availableChannels.map((value) => h("option", { key: value.id, value: value.id }, value.name))),
          h("button", { type: "button", "data-el-button": "outline", style: styles.button,
            disabled: result.status === "loading", onClick: () => setRefresh((value) => value + 1) }, "Refresh reviews"))),
      trust.development ? h(DevelopmentKeysNotice) : null,
      h("div", { className: "el-queue-tools" },
        channel && h(ReviewOpenForm, { key: channel, session, scope, channel, channelName }),
        h("details", { className: "el-review-open-form-wrap" }, h("summary", null, "Open by event ID"),
      h("form", { className: "el-review-open-form", style: { ...styles.row, alignItems: "end", marginBottom: "20px" }, onSubmit: (event) => {
        event.preventDefault();
        setOpenError("");
        setPending(eventId.trim().toLowerCase());
      } },
        h("label", { className: "el-review-field" }, "Open a review by event ID", h("input", { "aria-label": "Review event ID", placeholder: "Paste a review event ID", value: eventId, onChange: (event) => setEventId(event.target.value), style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: opening || !channel || !eventId.trim() }, opening ? "Opening…" : "Open review")))),
      openError ? h("p", { role: "alert" }, openError) : null,
      !channel && channelId && listReady ? h("div", null,
        h("p", { role: "status", className: "el-review-status" }, checked?.failed ? "Could not check access to the selected channel."
          : "Waiting for the selected channel to become available."),
        checked && canResolve ? h("button", { type: "button", style: styles.button, onClick: () => setRefresh((value) => value + 1) }, "Retry channel lookup") : null)
        : !channel ? h("p", { role: "status", className: "el-review-status" }, listReady ? "Join a channel to discover its reviews."
          : ["error", "unavailable"].includes(channels.status) ? "Review channels are unavailable." : "Loading channels…") : null,
      channel && result.status === "loading" ? h("p", { role: "status", className: "el-review-status" }, "Loading reviews…") : null,
      result.status === "error" ? h("p", { role: "alert" }, result.message) : null,
      result.skipped ? h("p", { role: "alert" }, `${result.skipped} malformed review roots were skipped.`) : null,

      result.status === "ready" && !result.reviews.length && !/^#?reviews$/i.test(channelName) && h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, result.next || result.crowded ? "No matching reviews in the history loaded so far." : "No Buzz reviews in this channel."),
        channels.channels.length > 1 && h("button", { type: "button", style: styles.button, onClick: () => channelSelect.current?.focus() }, "Choose another channel")),
      channel && /^#?reviews$/i.test(channelName) && h(ChannelLinks, { key: scope + channel, session, scope, channel, refresh }),
      result.reviews.length > 0 && h(ReviewQueue, { reviews: result.reviews, viewer: session.viewer,
        statusEvents, servicePubkeys: trust.servicePubkeys, openRoot }),
      result.crowded && h("p", { style: styles.meta }, "At least 500 reviews share a timestamp. Use the review event ID to open an omitted review."),
      result.moreError && h("p", { role: "alert" }, result.moreError),
      result.next && h("button", { type: "button", style: styles.button, disabled: result.loadingOlder,
        onClick: () => setOlderRequest({ channel, refresh, cursor: result.next }) }, result.loadingOlder ? "Loading older reviews…" : "Load older reviews"),
    );
  }

  // Resolve through the host panel registry, keeping review discovery inside this plugin.
  function threadTarget(session, scope, channel, thread, reviewId, view) {
    if (!HEX64.test(session.viewer ?? "") || !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open its review thread.");
    const communityOrigin = scope.slice(0, -(session.viewer.length + 1));
    return { version: 1, kind: "conversation", scope: { communityOrigin, viewer: session.viewer },
      channelId: channel, threadRootId: thread, messageId: thread, context: "channel",
      ...(view ? { detail: { target: THREAD_PANEL + reviewId + (view === "visual" ? "/visual" : ""), rootId: thread } } : {}) };
  }
  function OpenThreadButton({ session, scope, channel, thread, reviewId, view, open, children }) {
    const [error, setError] = useState("");
    const href = "buzz://message/?" + new URLSearchParams({ channel, id: thread, thread }).toString();
    return h(React.Fragment, null,
      h("a", { href, "data-el-button": "outline", onClick: open || ctx.navigation?.open ? async (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        try {
          const target = threadTarget(session, scope, channel, thread, reviewId, view);
          if (open && target.detail && open(target.detail.target)) { setError(""); return; }
          const result = await ctx.navigation?.open?.(target);
          if (result?.status !== "opened") throw new Error("Buzz could not open this thread in the current community.");
          setError("");
        } catch (cause) { setError(cause.message); }
      } : undefined }, children),
      error && h("span", { role: "alert" }, error));
  }
  const pendingThreads = new WeakMap();
  function useReviewThread(session, root, keys, refresh) {
    const [state, setState] = useState(null);
    const intent = React.useMemo(() => ({}), [session, root, keys, refresh]);
    useEffect(() => {
      if (!session || !root) return;
      let live = true;
      resolveReviewThread(session, root, keys).then((value) => {
        if (live) setState({ intent, ...value });
      }, (error) => { if (live) setState({ intent, error: error.message }); });
      return () => { live = false; };
    }, [intent]);
    return state?.intent === intent ? state : null;
  }

  const WorkspaceRefresh = React.createContext(null);
  function ReviewThreadEntry(props) {
    const { session, scope, root, servicePubkeys, initialView, onBack } = props;
    const NativeWorkspace = ctx.conversation?.ui?.Workspace;
    const NativeThread = ctx.conversation?.ui?.Thread;
    const [refresh, setRefresh] = useState(0);
    const [legacy, setLegacy] = useState(false);
    const [composerRefresh, setComposerRefresh] = useState(0);
    const [notice, setNotice] = useState("");
    const [busy, setBusy] = useState(false);
    const active = useRef(false);
    const creating = useRef(false);
    const resolution = useReviewThread(session, root, servicePubkeys, refresh);
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    const model = resolution?.model;
    const anchor = resolution?.anchor;
    function refreshAnchor() { setRefresh((n) => n + 1); }
    const pending = pendingThreads.get(session);
    const queued = pending?.get(root.id);
    useEffect(() => {
      if (anchor) pending?.delete(root.id);
      if (!queued || anchor) return;
      const timer = setTimeout(refreshAnchor, 1800);
      return () => clearTimeout(timer);
    }, [queued, anchor]);
    async function startThread() {
      if (!model || creating.current) return;
      creating.current = true; setBusy(true); setNotice("");
      try {
        const confirmedRoot = await readReviewById(session, model.channelId, model.id);
        const verified = await resolveReviewThread(session, confirmedRoot, servicePubkeys);
        if (!active.current || ctx.relay.snapshot().session !== session) return;
        if (verified.anchor) { refreshAnchor(); return; }
        const sent = pendingThreads.get(session) ?? new Map();
        const previous = sent.get(root.id);
        if (previous && !session.outbox.snapshot?.().some((item) => item.event?.id === previous && item.delivery === "failed")) {
          setNotice("The thread was queued. Check again after Buzz confirms delivery."); refreshAnchor(); return;
        }
        if (!session.outbox?.supports?.(9)) throw new Error("This relay cannot post a review thread.");
        const input = reviewThreadInput(verified.model, session.viewer);
        pendingThreads.set(session, sent);
        sent.set(root.id, "sending");
        let id;
        try { id = await session.outbox.send(input); } catch (error) { sent.delete(root.id); throw error; }
        sent.set(root.id, id);
        if (active.current) { setNotice("Thread queued. Waiting for relay confirmation."); refreshAnchor(); }
      } catch (error) { if (active.current) setNotice(error.message); }
      finally { creating.current = false; if (active.current) setBusy(false); }
    }
    const back = h("button", { type: "button", "data-el-button": "link", onClick: onBack }, "All reviews");
    if (!resolution) return h("section", { "data-el-review": "", style: styles.page }, back, h("p", { role: "status" }, "Finding the review thread…"));
    if (!anchor || legacy) return h(React.Fragment, null,
      h("section", { "data-el-review": "", className: "el-review-thread-entry" },
        resolution.error ? h("p", { role: "alert" }, resolution.error) : null,
        !resolution.error && model && !anchor ? h("p", null, "This review has no discussion thread yet.") : null,
        model && !anchor && threadAuthors(model).has(session.viewer?.toLowerCase()) && session.outbox?.supports?.(9) &&
          h("button", { type: "button", "data-el-button": "outline", disabled: busy, onClick: startThread }, busy ? "Checking…" : "Start review thread"),
        anchor && h("button", { type: "button", "data-el-button": "outline", onClick: () => setLegacy(false) }, "Return to thread"),
        !anchor && h("button", { type: "button", "data-el-button": "link", onClick: refreshAnchor }, "Check for thread"),
        notice && h("p", { role: "status" }, notice)),
      h(Workspace, { ...props, threadId: anchor?.id ?? null, publishUnavailable: Boolean(resolution.error) }));
    const detail = THREAD_PANEL + model.id + (initialView === "visual" ? "/visual" : "");
    const card = h("section", { "data-el-review": "", className: "el-review-thread-entry el-review-thread-intro", "aria-label": "Review conversation" },
      back, h("h1", { "data-el-page-title": "" }, model.title),
      h("p", { className: "el-thread-meta" }, [model.branchName || model.repoAddress, model.commit.slice(0, 12)].join(" · ")),
      h("div", { style: styles.row },
        (!NativeWorkspace || !ctx.conversation.registerAccessory) && ctx.navigation?.open && h(OpenThreadButton, { session, scope, channel: model.channelId, thread: anchor.id, reviewId: model.id, view: "changes" }, "Inspect change"),
        h(OpenThreadButton, { session, scope, channel: model.channelId, thread: anchor.id, reviewId: model.id }, "Open in Channels"),
        !ctx.navigation?.open && h("button", { type: "button", "data-el-button": "outline", onClick: () => setLegacy(true) }, "Inspect change")));
    if (NativeWorkspace) return h(WorkspaceRefresh.Provider, { value: composerRefresh }, h(NativeWorkspace, { id: "enrichlayer.review:" + model.id,
      session, scope, label: model.title, target: { channelId: model.channelId, threadId: anchor.id },
      intro: card, ...(initialView === "visual" ? { detail: { target: detail, rootId: anchor.id } } : {}),
      actions: [{ label: "All reviews", run: onBack }, { label: "Review details", run: () => setLegacy(true) },
        { label: "Refresh reviews", run: () => setComposerRefresh(n => n + 1) }] }));
    return h("div", { className: "el-review-hosted-thread" }, card,
      h(NativeThread, { session, scope, channelId: model.channelId, messageId: anchor.id }));
  }

  function ThreadPanel(props) {
    return h("div", { "data-el-review-dock": "", style: { display: "contents" } }, h(ThreadPanelContents, props));
  }
  function ThreadPanelContents({ target, context, close }) {
    const parsed = REVIEW_PANEL_ROUTE.exec(target ?? "");
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    const channel = context?.channelId, thread = context?.rootId;
    const [state, setState] = useState(null);
    const [error, setError] = useState("");
    const trust = useServiceKeys(session);
    const statuses = useArtifactEvents(session, channel, CHANGE_STATUS_TYPE);
    useReviewStyles();
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, thread, target, trust.servicePubkeys]);
    useEffect(() => {
      if (!session || !parsed || !channel || !HEX64.test(thread ?? "")) return;
      let live = true;
      (async () => {
        const root = await readReviewById(session, channel, parsed[1]);
        const result = await resolveReviewThread(session, root, trust.servicePubkeys);
        if (result.anchor?.id !== thread) throw new Error("This review belongs to another discussion thread.");
        if (live) setState({ intent, root });
      })().catch((cause) => { if (live) setState({ intent, error: cause.message }); });
      return () => { live = false; };
    }, [intent]);
    if (!session || !parsed || !channel || !HEX64.test(thread ?? "")) return h("p", { role: "status" }, "Open the review from its discussion thread.");
    if (state?.intent !== intent || !state.root) return h("p", { role: state?.intent === intent && state.error ? "alert" : "status" },
      state?.intent === intent && state.error ? state.error : "Loading the linked review…");
    return h(React.Fragment, null, error && h("p", { role: "alert" }, error),
      h(Workspace, { key: target + thread, session, scope: connection.scope, root: state.root, threadId: thread, initialView: parsed[2] ? "visual" : "changes",
        servicePubkeys: trust.servicePubkeys, developmentKeys: trust.development, statusEvents: statuses, onBack: close, backLabel: "Back to thread",
        onOpenMember: async (member) => {
          try {
            const memberChannel = tag(member, "h");
            if (!memberChannel || !channelTag(member, memberChannel)) throw new Error("The bundle member has no unique review channel.");
            const targetScope = threadTarget(session, connection.scope, channel, thread).scope;
            const result = await ctx.navigation.open({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews", scope: targetScope,
              params: { channel: memberChannel, review: member.id } });
            if (result?.status !== "opened") throw new Error("Buzz could not open the bundle member.");
          } catch (cause) { setError(cause.message); }
        } }));
  }
  // The host still owns message text, replying and composer state. Only the active
  // review thread reads protocol activity; ordinary messages don't start per-row reads.
  const visibleActivity = new WeakMap();
  const activityListeners = new Set();
  function publishActivity(session, key, value) {
    let channels = visibleActivity.get(session);
    if (!channels) { channels = new Map(); visibleActivity.set(session, channels); }
    channels.set(key, value);
    for (const notify of activityListeners) notify();
    return () => {
      if (channels.get(key) !== value) return;
      channels.delete(key);
      for (const notify of activityListeners) notify();
    };
  }
  const subscribeActivity = (notify) => { activityListeners.add(notify); return () => activityListeners.delete(notify); };
  function ReviewMessageActivity({ session, scope, channelId, threadRootId, message, open }) {
    const thread = threadRootId || message?.threadRootId || message?.id;
    const read = () => visibleActivity.get(session)?.get(channelId + "/" + thread)?.get(message?.id) ?? null;
    const row = useSyncExternalStore(subscribeActivity, read, read);
    if (!row || message?.channelId !== channelId) return null;
    return h("span", { "data-el-review": "", className: "el-review-thread-activity" },
      h(OpenThreadButton, { session, scope, channel: channelId, thread, open, reviewId: row.reviewId, view: row.visual ? "visual" : "changes" }, row.label));
  }
  function ProviderPanel({ target, context, close }) {
    const connection = connectionSnapshot();
    const session = connection.status === "ready" ? connection.session : null;
    const channel = context?.channelId, thread = context?.rootId;
    const intent = React.useMemo(() => ({}), [session, connection.scope, channel, thread, target]);
    const [verified, setVerified] = useState(null);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      if (session && channel && HEX64.test(thread || "")) {
        readConfirmedReviews(session, [{ kinds: [9], ids: [thread], "#h": [channel], limit: 1 }]).then(events => {
          const root = events.find(event => event.id === thread && topLevelMessage(event, channel));
          const link = providerLinks(root).find(l => providerTarget(l) === target);
          if (live) setVerified({ intent, link });
        }, () => { if (live) setVerified({ intent }); });
      }
      return () => { live = false; };
    }, [intent]);
    if (!session || verified?.intent !== intent) return h("p", null, "Checking the review thread…");
    return verified.link ? h(ProviderReview, { link: verified.link, viewer: session.viewer, close }) :
      h("p", { role: "alert" }, "This review link could not be verified in this thread.");
  }

  function ProviderReview({ link, viewer, close }) {
    const { name, url } = link;
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    const [reply, setReply] = useState(null);
    const [path, setPath] = useState("");
    const [anchor, setAnchor] = useState(null);
    const diffRef = React.useRef(null);
    const [baseline, setBaseline] = useState(null);
    const [fingerprints, setFingerprints] = useState(null);
    useEffect(() => {
      if (!data) return;
      let live = true;
      async function compare() {
        const key = "review-pass:" + await sha256(viewer + "/" + url);
        const hashes = await Promise.all(data.files.map(f => sha256(JSON.stringify(f))));
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        if (!live) return;
        setBaseline(Array.isArray(saved?.hashes) ? saved : null);
        setFingerprints({ key, version:data.version, hashes });
      }
      compare().catch(() => { if (live) setFingerprints(null); });
      return () => { live = false; };
    }, [data?.version, viewer, url]);
    useEffect(() => {
      if (!anchor) return;
      const row = diffRef.current?.querySelector('[data-review-search-active="true"]');
      if (row) { row.tabIndex = -1; row.focus(); row.scrollIntoView({block:"center"}); }
    }, [anchor]);
    const running = React.useRef(false);
    async function submit(input = { action: "read" }) {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      setNotice(input.action === "read" ? "Loading " + name + "…" : "Pending confirmation from " + name + "…");
      try {
        const snapshot = await providerCall(ctx.host, { viewer, url, version: data?.version, ...input });
        if (snapshot.url !== url || !snapshot.version) throw new Error("Provider returned a different review.");
        setData(snapshot);
        setNotice(input.action === "read" ? "" : "Confirmed on " + name);
        return true;
      } catch (e) {
        if (input.action === "read") setData(null);
        setNotice(e.message + " Check the desktop review helper and refresh.");
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    }
    useEffect(() => { void submit(); }, []);
    useEffect(() => {
      if (!data) return;
      let live = true, checking = false;
      const timer = setInterval(async () => {
        if (document.hidden || running.current || checking) return;
        checking = true;
        try {
          const next = await providerCall(ctx.host, { viewer, url, action:"read" });
          if (!live || running.current || next.url !== url) return;
          if (next.version !== data.version) setNotice("Revision changed. Copy any draft and refresh before posting.");
          else setData(next);
        } catch {
          if (live && !running.current) { setData(null); setNotice("Access or connection changed. Refresh this review."); }
        } finally { checking = false; }
      }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [data]);
    const file = data?.files.find(f => f.path === path) ?? data?.files[0];
    const button = (text, action) => h("button", { type: "button", "data-el-button": "outline", disabled: busy, onClick: action }, text);
    const compare = data && fingerprints?.version === data.version;
    const changed = compare && baseline ? new Set(data.files.filter((f,i) =>
      f.partial || !baseline.hashes.includes(fingerprints.hashes[i])).map(f => f.path)) : null;
    function rememberPass() {
      const pass = {head:data.head,hashes:fingerprints.hashes};
      try { localStorage.setItem(fingerprints.key, JSON.stringify(pass)); setBaseline(pass); }
      catch { setNotice("Cannot save your place on this device."); }
    }
    const comment = (id, label) => data.writable && (reply === id
      ? h(CommentForm, { key: id, finding: !id, fixHead: id ? data.head : null, visible: true, destination: name, label, onCancel: () => setReply(null),
        onSend: content => submit({ action: "comment", content, thread: id || undefined }) })
      : button(label, () => setReply(id)));
    return h("section", { "data-el-review": "", style: { ...styles.page, overflowWrap: "anywhere", minWidth: 0 }, "aria-label": name + " review" },
      h("div", { style: styles.row }, button("Back to thread", close), button("Refresh", () => submit()),
        h("a", { href: url, "data-el-button": "link" }, "Open in " + name)),
      h("p", { role: "status" }, notice),
      data && h("div", { key: data.version },
        h("header", { "data-el-page-header": "" }, h("div", null,
          h("p", { style: styles.meta }, link.repo + " · " + link.number + " · " + data.state),
          h("h1", { "data-el-page-title": "" }, data.title),
          h("p", null, data.branch + " · " + data.head.slice(0,12)))),
        h("p", null, data.reviewers.length ? "Reviewers · " + data.reviewers.join(", ") : "No reviewers assigned"),
        h("p", { className: "el-review-notice" }, (data.writable ? "Posts to " : "Read-only view of ") + name +
          " as @" + data.actor + ". Buzz replies stay in this channel. Check approvals and merge on " + name + "."),
        compare && h("div", {style:styles.row},
          changed && h("span", null, changed.size + " current file patches new or changed since " + String(baseline.head).slice(0,12)),
          button("Remember this review pass", rememberPass)),
        h("details", null, h("summary",null,"Coding session handoff"),
          h("p",null,"Send this read request to enrichlayer-review-provider on your computer. The session must verify the branch before editing. This grants no write access."),
          h("textarea",{readOnly:true,rows:4,style:styles.input,"aria-label":"Coding session request",
            onFocus:e=>e.target.select(),value:JSON.stringify({action:"read",viewer,url,head:data.head})})),
        data.partial && h("p", { role: "alert" }, "Some changes have no complete text diff. Inspect them on " + name + "."),
        h("details", { open: true }, h("summary", null, "Discussions · " + data.discussions.length),
          comment("", "Comment on " + name),
          data.discussions.map(d => h("details", { key: d.id, className: "el-review-discussion" },
            h("summary", null, "@" + d.root.author + " · " +
              (reviewFindings([d], data.head)[0]?.verificationRequested ? "Ready for verification · " : d.resolved === true ? "Resolved · " : d.resolved === false ? "Open · " : "") +
              (d.root.anchor ? d.root.anchor.path + " · " + d.root.anchor.side + " " + d.root.anchor.line +
                (d.root.commit !== data.head ? " · earlier revision" : "") : "Discussion") +
              " · " + displayBody(d.root.content).slice(0,96)),
            [d.root,...d.replies].map(n => h("p", { key: n.id, className: "el-review-prose" }, "@" + n.author + "\n" + displayBody(n.content))),
            d.root.commit === data.head && d.root.anchor && data.files.some(f =>
              f.path === d.root.anchor.path && !f.partial && f.rows.some(r => r[d.root.anchor.side + "Line"] === d.root.anchor.line)) &&
              button("Show line in diff", () => { setPath(d.root.anchor.path); setAnchor({...d.root.anchor,head:data.head}); }),
            d.reply && comment(d.id, "Reply on " + name),
            data.writable && d.resolvable && button((d.resolved ? "Reopen" : "Resolve") + " on " + name,
              () => submit({ action: d.resolved ? "reopen" : "resolve", thread: d.id, discussionVersion: d.version }))))),
        file && h("label", { className: "el-review-field" }, "Changed files · " + data.files.length,
          h("select", { style: { ...styles.input, maxWidth: "100%" }, value: file.path, onChange: e => setPath(e.target.value) },
            data.files.map(f => h("option", { key: f.path, value: f.path }, (changed?.has(f.path) ? "Changed · " : "") + f.path)))),
        file && (file.partial ? h("p", null, "Open this file on " + name + ".") :
          h("div",{ref:diffRef},h(FileDiff, { key: file.path, file, model: { threads: [], provider: name, readOnly: !data.writable },
            highlightSourceIndex: anchor?.path === file.path && anchor.head === data.head ?
              file.rows.findIndex(r => r[anchor.side + "Line"] === anchor.line) : null,
            publish: submit, split: false })))));

  }

  function ReviewComposerCard(props) {
    const { session, scope, channelId, threadRootId } = props;
    const [seen, setSeen] = useState(null);
    const intent = React.useMemo(() => ({}), [session, scope, channelId, threadRootId]);
    useEffect(() => {
      if (!session || !HEX64.test(threadRootId ?? "")) return;
      let live = true;
      readConfirmedReviews(session, [{ kinds: [9], ids: [threadRootId], "#h": [channelId], limit: 1 }]).then((events) => {
        const anchor = events.find((event) => event.id === threadRootId && topLevelMessage(event, channelId));
        if (live && anchor && (parseReviewOpen(anchor, channelId) || roles(anchor).includes(REVIEW_THREAD))) setSeen({ intent, anchor });
        else if (live && anchor) setSeen({ intent, links: providerLinks(anchor) });
      }, () => {});
      return () => { live = false; };
    }, [intent]);
    if (seen?.intent === intent && seen.links) return seen.links.map(link =>
      h("button", { key: link.url, type: "button", "data-el-button": "outline", onClick: () =>
        ctx.panels?.requestOpen ? ctx.panels.requestOpen({ target: providerTarget(link), channelId, rootId: threadRootId }) :
        props.open?.(providerTarget(link)) }, "Inspect " + link.name + " · " + link.repo + " · " + link.number));
    return seen?.intent === intent ? h(BoundReviewCard, { ...props, anchor: seen.anchor }) : null;
  }
  function BoundReviewCard({ session, scope, channelId, threadRootId, anchor, open }) {
    const [state, setState] = useState(null);
    const [refresh, setRefresh] = useState(0);
    const keys = useServiceKeys(session);
    const workspaceRefresh = React.useContext(WorkspaceRefresh);
    const intent = React.useMemo(() => ({}), [session, scope, channelId, threadRootId, refresh, workspaceRefresh, keys.servicePubkeys, anchor]);
    const request = parseReviewOpen(anchor, channelId);
    useReviewStyles();
    useEffect(() => {
      let live = true;
      let release;
      (async () => {
        const models = await reviewsInThread(session, channelId, threadRootId, keys.servicePubkeys, anchor);
        const rows = new Map();
        if (models.length === 1) rows.set(anchor.id, { reviewId: models[0].id, label: request ? "Review request" : "Review thread" });
        if (models.length) {
          const events = await readConfirmedReviews(session, [
            { kinds: [9], "#e": [threadRootId], "#h": [channelId], "#t": [REVIEW_PROTOCOL], limit: 200 },
            { kinds: [9], "#e": models.map((model) => model.id), "#h": [channelId], "#t": [VisualReview.VISUAL_REVIEW_LABEL], limit: 100 },
          ]);
          for (const model of models) {
            const current = reviewModel(model.root, [...model.related, ...events]);
            const runs = VisualReview.visualReviewMessages(events, model, VisualReview.visualReviewSigners(model, keys.servicePubkeys));
            model.hasVisual = runs.length > 0;
            for (const event of events) {
              if (markedId(event, "root") !== threadRootId || !channelTag(event, channelId) || markedId(event, "review") !== model.id ||
                tag(event, "a") !== model.repoAddress || tag(event, "c") !== model.commit) continue;
              const decision = [...current.approvals, ...current.changeRequests].find((item) => item.id === event.id);
              const comment = current.comments.find((item) => item.id === event.id);
              let label = decision ? (decision.decision === "approval" ? "Head approval" : "Changes requested") : null;
              if (!label && runs.some((run) => run.id === event.id)) label = "Visual evidence";
              if (!label && comment?.anchor?.frame) label = "Frame discussion";
              if (!label && comment?.anchor?.path) label = `Line discussion · ${comment.anchor.path}`;
              if (label) rows.set(event.id, { reviewId: model.id, label, visual: model.hasVisual && (label === "Visual evidence" || Boolean(comment?.anchor?.frame)) });
            }
          }
        }
        if (live) { release = publishActivity(session, channelId + "/" + threadRootId, rows); setState({ intent, models }); }
      })().catch(() => { if (live) setState({ intent, error: true, models: [] }); });
      return () => { live = false; release?.(); };
    }, [intent]);
    const reviewIds = (state?.models ?? []).map((model) => model.id).sort().join(",");
    useEffect(() => {
      let feed;
      const filters = [{ kinds: [9], "#h": [channelId], "#e": [threadRootId], "#t": [REVIEW_PROTOCOL], limit: 200 }];
      if (reviewIds) {
        const ids = reviewIds.split(",");
        filters.push({ kinds: [9], "#h": [channelId], "#e": ids, "#t": [VisualReview.VISUAL_REVIEW_LABEL, "review-request"], limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#E": ids, limit: 100 },
          { kinds: [1619, 1630, 1631, 1632, 1633], "#e": ids, limit: 100 });
      }
      try { feed = session.observe?.(filters); }
      catch { return; } // The manual refresh also works when the host is at its subscription limit.
      if (!feed) return;
      const version = () => (feed.snapshot()?.events ?? []).map((event) => [event.id, event.delivery, event.pending].join(":")).sort().join(",");
      let observed = version();
      const stop = feed.subscribe(() => {
        const current = version();
        if (current !== observed) { observed = current; setRefresh((n) => n + 1); }
      });
      return () => { stop(); feed.dispose(); };
    }, [session, channelId, threadRootId, reviewIds]);
    const models = state?.intent === intent ? state.models : [];
    if (!request && !models.length) return null;
    // Composer callbacks can open a panel without its root. Carry the verified
    // thread through the host's panel request or its conversation target.
    const openDetails = ctx.panels?.requestOpen
      ? target => ctx.panels.requestOpen({ target, channelId, rootId: threadRootId })
      : ctx.navigation?.open ? undefined : open;
    return h("section", { "data-el-review": "", className: "el-review-thread-strip", "aria-label": "Reviews in this thread" },
      !models.length && request && h("div", null, h("strong", null, request.subject),
        h("p", { role: "status", style: styles.meta }, state?.error ? "Review details are unavailable." :
          state?.intent === intent ? "Waiting for the review to open." : "Checking review details…")),
      models.map((model) => h("div", { key: model.id, className: "el-thread-revision" },
        h("span", { className: "el-thread-revision-label" }, h("strong", null, model.title), h("code", null, model.commit.slice(0, 12))),
        h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "changes" }, "Inspect change"),
        model.hasVisual && h(React.Fragment, null, " ", h(OpenThreadButton, { session, scope, channel: channelId, thread: threadRootId, open: openDetails, reviewId: model.id, view: "visual" }, "Visual evidence")))),
      workspaceRefresh === null && h("button", { type: "button", "data-el-button": "link", className: "el-thread-refresh",
        "aria-label": "Refresh reviews", title: "Refresh reviews", onClick: () => setRefresh((n) => n + 1) },
        decisionIcon("M13 6a5 5 0 1 0 0 5M13 2v4H9")));
  }

  function ReviewDecisionFeed({ scope, onSnapshot, refresh, audience = "mine" }) {
    const connection = connectionSnapshot();
    const session = connection.status === "ready" && connection.scope === scope ? connection.session : null;
    const trust = useServiceKeys(session);
    const list = useSyncExternalStore(session?.channels?.subscribeList ?? noopArtifactSubscribe,
      session?.channels?.list ?? emptyArtifactSnapshot, session?.channels?.list ?? emptyArtifactSnapshot);
    const ids = JSON.stringify((list.channels ?? []).filter((channel) => !channel.cached).map((channel) => channel.id).sort());
    const ready = list.status === "ready" || (list.status == null && list.channels?.length > 0);
    useEffect(() => { session?.channels?.ensureList?.(); }, [session]);
    useEffect(() => {
      let live = true;
      if (typeof onSnapshot !== "function") return undefined;
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list.status !== "error");
        onSnapshot({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      onSnapshot({ status: "loading", items: [] });
      readReviewDecisionFeed(session, JSON.parse(ids), trust.servicePubkeys, audience).then(
        (snapshot) => { if (live) onSnapshot(snapshot); },
        () => { if (live) onSnapshot({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, ready, scope, ids, refresh, audience, trust.servicePubkeys, connection.status, list.status, onSnapshot]);
    return null;
  }
  ctx.panels?.register({ id: "provider-review", title: "Provider review", matches: target =>
    typeof target === "string" && target.startsWith("enrichlayer.review:provider:"), component: ProviderPanel });
  ctx.panels?.register({ id: "thread-review", title: "Review details", matches: (target) => typeof target === "string" && REVIEW_PANEL_ROUTE.test(target),
    addressable: true, keepOpen: true, component: ThreadPanel });
  // The message body is a signed interchange record. Give the conversation a
  // readable rendition; authority and action controls live in the review panel.
  function messageFeedback(message) {
    const body = message?.sourceContent ?? message?.content;
    if (typeof body !== "string" || body.length > 60000 || !body.startsWith('{"version":1,"kind":"enrichlayer.visual-feedback"')) return null;
    try {
      const value = JSON.parse(body);
      if (typeof value.summary !== "string" || !Array.isArray(value.pins) || !Array.isArray(value.findingResponses)) return null;
      return value;
    } catch { return null; }
  }
  ctx.conversation?.registerMessage?.({
    id: "visual-feedback", title: "Visual feedback", matches: message => Boolean(messageFeedback(message)),
    component: ({ message }) => {
      const value = messageFeedback(message);
      if (!value) return null;
      return h("div", null, h("strong", null, "Visual feedback"), value.summary && h("p", null, value.summary),
        h("span", null, value.findingResponses.length + " finding responses · " + value.pins.length + " pins"));
    },
  });
  ctx.conversation?.registerAccessory?.({ id: "thread-activity", title: "Review activity", placement: "message", component: ReviewMessageActivity });
  ctx.conversation?.registerAccessory?.({ id: "thread-review", title: "Review in this thread", placement: "composer", component: ReviewComposerCard });
  ctx.panels?.register({ id: "decision-feed", title: "Requested reviews", matches: (target) => target === "enrichlayer.review:decision-feed",
    component: ReviewDecisionFeed });
  ctx.pages.register({
    id: "reviews",
    title: "Reviews",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => reviewRoute(params) !== null },
    component: ReviewPage,
  });
}

function hostedCloneUrls(values) {
  return values.filter(url => /^https:\/\/[a-f0-9]{32}\.artifacts\.cloudflare\.net\/git\/[\w-]+\/[\w.-]+\.git$/.test(url));
}

// Only literal, standalone, canonical links. No redirects or inferred repositories.
export function forgeLink(url) {
  const match = /^https:\/\/(gitlab|github)\.com\/([\w.-]+(?:\/[\w.-]+)+)\/(\-\/merge_requests|pull)\/([1-9]\d{0,8})$/.exec(url);
  if (!match) return null;
  const [, host, repo, type, number] = match;
  if (repo.split("/").some(s => !/^[\w][\w.-]*$/.test(s)) ||
      (host === "github" && repo.split("/").length !== 2) ||
      (host === "github") !== (type === "pull")) return null;
  return { url, host, repo, number, name: host === "github" ? "GitHub" : "GitLab" };
}

async function providerCall(host, input, signal) {
  let data = "";
  signal?.throwIfAborted();
  const child = await host.spawn("review-provider", { args: [], onStdout(chunk) {
    if (data.length <= MAX_DIFF * 4) data += chunk;
  } });
  const stop = () => child.kill();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 180000);
  try {
    if (signal?.aborted) stop();
    await child.end(JSON.stringify(input));
    const code = await child.exited;
    signal?.throwIfAborted();
    if (data.length > MAX_DIFF * 4) throw new Error("Review exceeds the desktop size limit.");
    const result = JSON.parse(data || "{}");
    if (code || result.error) throw new Error(result.error || "Review helper stopped. Refresh before retrying.");
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

export async function loadReviewDiff(host, review, { hosted, adapter, directory, signal } = {}) {
  if (!hosted) return { diff: await loadLocalDiff(host, adapter, directory, review, signal),
    label: String(adapter).toUpperCase() + " · " + directory };
  const { id, commit, mergeBase, viewer, cloneUrls } = review;
  const result = await providerCall(host, { action: "artifacts", id, commit, mergeBase, viewer, cloneUrls }, signal);
  if (result.commit !== commit || typeof result.diff !== "string") throw new Error("Hosted revision was not confirmed.");
  return { diff: result.diff, label: "Artifacts · " + commit.slice(0, 12) };
}

function providerTarget(link) { return "enrichlayer.review:provider:" + link.url; }
function providerLinks(root) {
  return [...new Set((root?.content ?? "").split(/\s+/))].map(forgeLink).filter(Boolean).slice(0, 12);
}
function displayBody(body) { return body.replace(/\n\n<!-- buzz-review:[a-f0-9]{64} -->$/, ""); }

// A repair claim is evidence for a reviewer, never a resolution or approval.
export function reviewFindings(threads, head) {
  return threads.filter(d => d.resolved !== true).map(d => {
    const { root, replies } = d;
    const severity = /^\[(Blocking|Advisory)\] /.exec(root.content)?.[1].toLowerCase() ?? "unclassified";
    const claim = replies.findLast(n => /^Fixed in [0-9a-f]{40}\b/.test(n.content));
    return { id: String(d.id ?? root.id), author: root.author, revision: root.commit ?? null, anchor: root.anchor,
      severity, content: displayBody(root.content), resolution: d.resolved === false ? "open" : "unknown",
      replies: replies.map(n => ({ id: n.id, author: n.author, content: displayBody(n.content) })),
      verificationRequested: !!claim && claim.content.startsWith("Fixed in " + head) };
  });
}
