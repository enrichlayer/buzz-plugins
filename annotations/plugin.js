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
export const VERSION = 1;
/** Tells EL Hub which version is running: one key in the app's shared storage. Never throws. */
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.annotations", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// Annotations for stock Buzz 1.0 (plugin API v1, no build step).
//
// The selection observer deliberately scopes itself to one rendered message.
// Buzz does not expose semantic source ranges, so the reply carries an immutable
// message ID plus exact quote/context rather than pretending DOM offsets are
// canonical Markdown offsets. The visible reply remains useful on mobile.

export const inject = ["react", "relay", "conversation"];

const MARKER = "enrichlayer.annotation.v1";
const HEX_64 = /^[0-9a-f]{64}$/;
const MAX_SELECTION = 2_000;
const MAX_COMMENT = 4_000;
const CONTEXT = 120;
const MARKER_RE = /(?:^|\n)<!-- enrichlayer\.annotation\.v1 (\S+) -->\s*$/;

// A selection that sits inside one rendered code block is anchored to the
// fenced source rather than to surrounding prose: the fence body is immutable
// between edits, so line numbers resolve exactly, while quote/context
// heuristics would have to guess at whitespace and repetition.
const MAX_CODE = 8_000;
const MAX_CODE_LINES = 400;
const MAX_LINE = 200_000;
const MAX_LANGUAGE = 32;
const FENCE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;

function isCode(anchor) {
  return anchor?.kind === "code";
}

function newlines(text) {
  return (String(text).match(/\n/g) ?? []).length;
}

function normalizedCode(value) {
  return String(value ?? "").replace(/[ \t]+$/gm, "").replace(/\n+$/, "");
}

// Fenced blocks as the renderer sees them, so an anchor can be re-resolved from
// the signed Markdown instead of from whatever the DOM happened to show.
export function codeBlocks(content) {
  if (typeof content !== "string") return [];
  const blocks = [];
  let open = null;
  for (const line of content.split("\n")) {
    if (open) {
      const close = FENCE.exec(line);
      if (close && close[1][0] === open.fence[0] && close[1].length >= open.fence.length && !close[2].trim()) {
        blocks.push({ language: open.language, body: open.body.join("\n") });
        open = null;
        continue;
      }
      open.body.push(line);
      continue;
    }
    const match = FENCE.exec(line);
    if (!match) continue;
    open = { fence: match[1], language: (match[2].trim().split(/\s+/)[0] ?? "").slice(0, MAX_LANGUAGE), body: [] };
  }
  return blocks;
}

export function codeSelectionMatches(content, anchor) {
  const source = normalizedCode(anchor?.code);
  const selected = String(anchor?.selected ?? "").replace(/\s+/g, " ").trim();
  const start = anchor?.startLine;
  const end = anchor?.endLine;
  if (!source || !selected || !Number.isInteger(start) || !Number.isInteger(end)) return false;
  // Exactly one block may match: an identical snippet in two places is
  // ambiguous evidence, and guessing is worse than refusing.
  const matching = codeBlocks(content).filter((block) =>
    source ? normalizedCode(block.body) === source : block.body.length === anchor?.codeLength,
  );
  if (matching.length !== 1) return false;
  const lines = matching[0].body.split("\n");
  if (start < 1 || end < start || end > lines.length) return false;
  return lines.slice(start - 1, end).join("\n").replace(/\s+/g, " ").trim().includes(selected);
}

async function sha256Hex(text) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function encoded(value) {
  return encodeURIComponent(JSON.stringify(value));
}

export function annotationContent(anchor, comment) {
  const selected = anchor.selected.trim();
  const fence = "`".repeat(Math.max(3, ...(selected.match(/`+/g) ?? []).map((run) => run.length + 1)));
  const body = isCode(anchor)
    ? `Selection · ${anchor.language || "code"} lines ${anchor.startLine}–${anchor.endLine}\n\n${fence}\n${selected}\n${fence}\n\n${comment.trim()}`
    : `Selection · “${selected}”\n\n${comment.trim()}`;
  const metadata = encoded(
    isCode(anchor)
      ? {
          messageId: anchor.messageId,
          kind: "code",
          selected,
          language: anchor.language ?? "",
          code: anchor.code ?? "",
          codeLength: anchor.codeLength ?? (anchor.code ?? "").length,
          startLine: anchor.startLine,
          endLine: anchor.endLine,
          ...(anchor.revision ? { revision: anchor.revision } : {}),
          comment: comment.trim(),
        }
      : {
          messageId: anchor.messageId,
          kind: "prose",
          selected,
          before: anchor.before,
          after: anchor.after,
          comment: comment.trim(),
        },
  );
  return `${body}\n\n<!-- ${MARKER} ${metadata} -->`;
}

export function annotationSourceMatches(content, anchor) {
  if (isCode(anchor)) return codeSelectionMatches(content, anchor);
  const normalize = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
  const source = normalize(content);
  const selected = normalize(anchor?.selected);
  if (!source || !selected) return false;
  const prefix = normalize(anchor?.before);
  const suffix = normalize(anchor?.after);
  let index = source.indexOf(selected);
  let matches = 0;
  while (index !== -1) {
    const before = source.slice(0, index);
    const after = source.slice(index + selected.length);
    if ((!prefix || before.trimEnd().endsWith(prefix)) && (!suffix || after.trimStart().startsWith(suffix))) matches += 1;
    index = source.indexOf(selected, index + 1);
  }
  return matches === 1;
}

export function parseAnnotation(content) {
  if (typeof content !== "string") return null;
  const match = MARKER_RE.exec(content);
  if (!match) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1]));
    if (value === null || typeof value !== "object") return null;
    const kind = value.kind ?? "prose";
    if (kind !== "prose" && kind !== "code") return null;
    if (
      !HEX_64.test(value.messageId) ||
      typeof value.selected !== "string" ||
      !value.selected ||
      value.selected.length > MAX_SELECTION ||
      typeof value.comment !== "string" ||
      !value.comment.trim() ||
      value.comment.length > MAX_COMMENT
    ) {
      return null;
    }
    if (kind === "code") {
      const code = value.code ?? "";
      const length = value.codeLength ?? code.length;
      if (
        typeof code !== "string" ||
        code.length > MAX_CODE ||
        (code && length !== code.length) ||
        !Number.isInteger(length) ||
        length < 1 ||
        length > MAX_LINE * MAX_CODE_LINES ||
        typeof (value.language ?? "") !== "string" ||
        (value.language ?? "").length > MAX_LANGUAGE ||
        !Number.isInteger(value.startLine) ||
        !Number.isInteger(value.endLine) ||
        value.startLine < 1 ||
        value.endLine < value.startLine ||
        value.endLine > MAX_LINE ||
        (value.revision !== undefined && !HEX_64.test(value.revision))
      ) {
        return null;
      }
    } else if (
      typeof value.before !== "string" ||
      value.before.length > CONTEXT ||
      typeof value.after !== "string" ||
      value.after.length > CONTEXT
    ) {
      return null;
    }
    return { ...value, kind, body: content.slice(0, match.index).trimEnd() };
  } catch {
    return null;
  }
}

function rootId(event, fallback) {
  const tags = Array.isArray(event?.tags) ? event.tags : [];
  const root = tags.find((tag) => tag[0] === "e" && tag[3] === "root")?.[1];
  const first = tags.find((tag) => tag[0] === "e")?.[1];
  return HEX_64.test(root) ? root : HEX_64.test(first) ? first : fallback;
}

function editable(node) {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  return Boolean(
    element?.closest("input, textarea, [contenteditable='true'], [role='textbox']"),
  );
}

// Buzz renders each highlighted (and loading-state) line as a data-line
// span. CSS supplies the line breaks; textContent and Range.toString() do not.
// Rebuild the text and map DOM endpoints into that same representation.
function renderedCodeSelection(code, range) {
  if (!code.contains(range.startContainer) || !code.contains(range.endContainer)) return null;
  const lines = [...code.querySelectorAll(":scope > [data-line]")];
  if (!lines.length) {
    const before = range.cloneRange();
    before.selectNodeContents(code);
    before.setEnd(range.startContainer, range.startOffset);
    return { source: code.textContent ?? "", start: before.toString().length, text: range.toString() };
  }
  const source = lines.map((line) => line.textContent ?? "").join("\n");
  const offset = (node, position) => {
    let count = 0;
    for (const line of lines) {
      const within = range.cloneRange();
      within.selectNodeContents(line);
      const relation = within.comparePoint(node, position);
      if (relation < 0) return count;
      if (relation === 0) {
        within.setEnd(node, position);
        return count + within.toString().length;
      }
      count += (line.textContent ?? "").length + 1;
    }
    return source.length;
  };
  const start = offset(range.startContainer, range.startOffset);
  const end = offset(range.endContainer, range.endOffset);
  return { source, start, text: source.slice(start, end) };
}

function captureSelection() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const range = selection.getRangeAt(0);
  if (editable(range.startContainer) || editable(range.endContainer)) return null;
  const selected = range.toString().trim();
  if (!selected || selected.length > MAX_SELECTION) return null;
  const element =
    range.commonAncestorContainer.nodeType === 1
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;
  const row = element?.closest("[data-message-id]");
  const timeline = row?.closest("[data-channel-timeline]");
  const messageId = row?.getAttribute("data-message-id") ?? "";
  const channelId = timeline?.getAttribute("data-channel-timeline") ?? "";
  if (!row || !timeline || !HEX_64.test(messageId) || !channelId) return null;
  if (!row.contains(range.startContainer) || !row.contains(range.endContainer)) return null;

  // Stock Buzz's row also contains author, timestamp and action text. Those
  // are not part of the signed message and must never become quote context.
  const body = element.closest("[data-message-action-anchor]") ?? row;
  if (!body.contains(range.startContainer) || !body.contains(range.endContainer)) return null;

  // Code blocks carry their own canonical text: anchor to the fence body and
  // line numbers instead of prose context, which cannot distinguish repeated
  // snippets and is sensitive to renderer whitespace.
  const startElement =
    range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  // Theme code-block contributions replace the host's pre with their own
  // code element. Recognize that explicit boundary without treating inline
  // code as a fenced block.
  const block = startElement?.closest("pre, code[data-el-buzz-syntax]");
  if (block && row.contains(block) && block.contains(range.startContainer) && block.contains(range.endContainer)) {
    const codeElement = block.matches("code") ? block : block.querySelector("code") ?? block;
    const captured = renderedCodeSelection(codeElement, range);
    const source = captured?.source ?? "";
    const selectionText = captured?.text.replace(/\n+$/, "") ?? "";
    if (source && selectionText && selectionText.trim().length <= MAX_SELECTION) {
      const startLine = 1 + newlines(source.slice(0, captured.start));
      const endLine = startLine + newlines(selectionText);
      if (startLine >= 1 && endLine - startLine + 1 <= MAX_CODE_LINES) {
        const language = (
          codeElement.className.match(/language-(\S+)/)?.[1] ??
          codeElement.getAttribute("data-el-buzz-syntax") ??
          block.getAttribute("data-language") ??
          ""
        ).slice(0, MAX_LANGUAGE);
        return {
          messageId,
          channelId,
          row,
          kind: "code",
          language,
          code: source.length <= MAX_CODE ? source : "",
          codeLength: source.length,
          startLine,
          endLine,
          selected: selectionText.trim(),
          before: "",
          after: "",
          rect: range.getBoundingClientRect(),
        };
      }
    }
  }

  const preceding = range.cloneRange();
  preceding.selectNodeContents(body);
  preceding.setEnd(range.startContainer, range.startOffset);
  const following = range.cloneRange();
  following.selectNodeContents(body);
  following.setStart(range.endContainer, range.endOffset);
  return {
    messageId,
    channelId,
    row,
    selected,
    before: preceding.toString().slice(-CONTEXT),
    after: following.toString().slice(0, CONTEXT),
    rect: range.getBoundingClientRect(),
  };
}

function element(document, tag, properties = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, properties);
  for (const child of children) node.append(child);
  return node;
}

function place(node, rect, preferAbove = false) {
  const margin = 12;
  const gap = 8;
  const width = node.offsetWidth || 320;
  const height = node.offsetHeight || 48;
  const left = Math.max(
    margin,
    Math.min(rect.left, window.innerWidth - width - margin),
  );
  const below = rect.bottom + gap;
  const above = rect.top - height - gap;
  const top = preferAbove && above >= margin
    ? above
    : below + height <= window.innerHeight - margin ? below : Math.max(margin, above);
  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
}

const ANNOTATION_CSS = `
[data-el-annotation] { box-sizing: border-box; color: var(--neutral-12); font-family: inherit; font-size: 1rem; line-height: 1.6; }
[data-el-annotation] button, button[data-el-annotation] { box-sizing: border-box; min-height: 36px; padding: 5px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-raised); color: var(--neutral-12); font-family: inherit; font-size: .875rem; line-height: 20px; font-weight: 500; cursor: pointer; }
[data-el-annotation] button:hover:not(:disabled), button[data-el-annotation]:hover { background: var(--neutral-4); }
[data-el-annotation] button:active:not(:disabled) { background: var(--neutral-5); }
[data-el-annotation] button[data-primary] { background: var(--accent-9); border-color: var(--accent-9); color: var(--accent-contrast); }
[data-el-annotation] button[data-primary]:hover:not(:disabled) { background: var(--accent-10); }
[data-el-annotation] :is(button, textarea):focus-visible, button[data-el-annotation]:focus-visible { outline: 2px solid var(--border-focus, var(--accent-9)); outline-offset: 2px; }
[data-el-annotation] button:disabled, [data-el-annotation] textarea:disabled { opacity: .55; cursor: default; }
[data-el-annotation] textarea { min-height:100px; max-height:40vh; width: 100%; box-sizing: border-box; resize: vertical; padding: 10px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-1); color: var(--neutral-12); font: inherit; font-size: .875rem; caret-color: var(--accent-11); }
[data-el-annotation] textarea::placeholder { color: var(--neutral-11); }
[data-el-annotation] blockquote { margin: 0; padding: 8px 12px; border-left: 1px solid var(--accent-9); color: var(--neutral-11); white-space: pre-wrap; overflow-wrap: anywhere; font-size: .875rem; }
[data-el-annotation] blockquote code { font-family: var(--font-mono, ui-monospace, monospace); font-weight: 400; color: var(--neutral-12); }
[data-el-annotation] p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
[data-el-annotation="card"] { display: grid; gap: 12px; }
[data-el-annotation="card"] button { justify-self: start; background: transparent; color: var(--accent-11); border-color: transparent; padding-inline: 0; text-decoration: underline; text-underline-offset: 3px; }
[data-el-annotation="card"] button:hover { background: transparent; text-decoration: underline; text-underline-offset: 3px; }
[data-el-annotation] h2 { font-size:1rem; font-weight:600; margin:0; }
[data-el-annotation] label { font-size:.8125rem; font-weight:600; }
[data-el-annotation] button[data-secondary] { background:transparent; border-color:transparent; color:var(--neutral-11); }
[data-el-annotation="card"] { max-width:65ch; min-width:0; }
[data-el-annotation="editor"] { max-height:calc(100dvh - 24px); overflow:auto; scrollbar-color:var(--neutral-7) transparent; }
[data-el-annotation="editor"] [role=alert] { color:var(--red-11, #e99aaa); }
[data-el-annotation="editor"] p:empty { display:none; }
[data-el-annotation] ::selection { background: var(--accent-overlay); }
@media (pointer: coarse) { [data-el-annotation] button, button[data-el-annotation] { min-height: 44px; } }
`;

function selectionObserver(ctx) {
  const document = globalThis.document;
  const abort = new AbortController();
  const stylesheet = element(document, "style", { textContent: ANNOTATION_CSS + BUZZ_COMPONENT_CSS });
  document.head.append(stylesheet);
  let anchor = null;
  let previousFocus = null;
  let sending = false;
  let disposed = false;

  const modifier = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? "") ? "Cmd" : "Ctrl";
  const launcher = element(document, "button", {
    type: "button",
    textContent: "Annotate selection",
    ariaLabel: "Annotate selection",
    title: `Annotate selection (${modifier}+Shift+M)`,
  });
  const launcherIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value] of Object.entries({ viewBox: "0 0 24 24", width: "18", height: "18",
    fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round",
    "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) launcherIcon.setAttribute(name, value);
  const launcherPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  launcherPath.setAttribute("d", "M4 4h12v5M4 4v14h5m4-1 6-6 3 3-6 6-4 1 1-4Z");
  launcherIcon.append(launcherPath);
  Object.assign(launcherIcon.style, { verticalAlign: "-.15em", marginInlineEnd: "8px" });
  launcher.prepend(launcherIcon);
  launcher.dataset.elAnnotation = "launcher";
  launcher.hidden = true;
  Object.assign(launcher.style, { position: "fixed", zIndex: "70" });

  const quote = element(document, "blockquote");
  Object.assign(quote.style, { maxHeight: "7rem", overflow: "auto" });
  const input = element(document, "textarea", {
    rows: 5,
    maxLength: MAX_COMMENT,
    id: "el-annotation-comment",
    ariaLabel: "Annotation comment",
    placeholder: "Ask a question or describe the change…",
  });

  const status = element(document, "p", { id: "el-annotation-status", role: "status" });
  const help = element(document, "small", {
    id: "el-annotation-help",
    textContent: `Posts a reply in this thread. ${modifier}+Enter to send · Esc to cancel.`,
  });
  input.setAttribute("aria-describedby", `${help.id} ${status.id}`);
  Object.assign(status.style, { margin: "0", fontSize: "12px" });
  const cancel = element(document, "button", { type: "button", textContent: "Cancel" });
  cancel.dataset.secondary = "";
  const submit = element(document, "button", {
    type: "button",
    textContent: "Send annotation",
    disabled: true,
  });
  submit.dataset.primary = "";
  const actions = element(document, "div", {}, [cancel, submit]);
  Object.assign(actions.style, {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: "0.5rem",
  });
  const editor = element(
    document,
    "section",
    { role: "dialog", ariaLabel: "Annotate selected text" },
    [element(document, "h2", { textContent: "Annotate selection" }), quote, element(document, "label", { textContent: "Comment", htmlFor: "el-annotation-comment" }), input, help, status, actions],
  );
  editor.dataset.elAnnotation = "editor";
  editor.hidden = true;
  Object.assign(editor.style, {
    position: "fixed",
    zIndex: "71",
    display: "none",
    gap: "12px",
    width: "min(24rem, calc(100vw - 24px))",
    boxSizing: "border-box",
    padding: "16px",
    border: "1px solid var(--border, var(--neutral-6))",
    borderRadius: "12px",
    background: "var(--neutral-raised)",
    color: "var(--neutral-12)",
  });
  document.body.append(launcher, editor);

  function hideLauncher() {
    launcher.hidden = true;
  }

  function close(restoreFocus = true) {
    editor.hidden = true;
    editor.style.display = "none";
    sending = false;
    submit.disabled = false;
    cancel.disabled = false;
    input.disabled = false;
    status.textContent = "";
    status.removeAttribute("role");
    if (restoreFocus) {
      const target = previousFocus?.isConnected &&
        !previousFocus.hidden &&
        previousFocus !== document.body &&
        previousFocus !== input
        ? previousFocus
        : anchor?.row;
      if (target?.isConnected) {
        if (target === anchor?.row && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }
    previousFocus = null;
  }

  function open() {
    if (!anchor) return;
    previousFocus = document.activeElement;
    quote.replaceChildren(isCode(anchor)
      ? element(document, "code", { textContent: anchor.selected })
      : document.createTextNode(anchor.selected));
    input.value = "";
    submit.disabled = true;
    status.textContent = "";
    status.removeAttribute("role");
    hideLauncher();
    editor.hidden = false;
    editor.style.display = "grid";
    place(editor, anchor.rect);
    input.focus();
  }

  async function send() {
    if (!anchor || sending) return;
    const comment = input.value.trim();
    if (!comment) {
      status.setAttribute("role", "alert");
      status.textContent = "Write a comment before sending.";
      input.focus();
      return;
    }
    const operation = anchor;
    sending = true;
    submit.disabled = true;
    cancel.disabled = true;
    input.disabled = true;
    status.setAttribute("role", "status");
    status.textContent = "Sending annotation…";
    try {
      const connection = ctx.relay.snapshot();
      if (connection.status !== "ready") throw new Error("Buzz is not connected.");
      const events = await connection.session.read(
        [
          {
            ids: [operation.messageId],
            kinds: [9, 40002],
            "#h": [operation.channelId],
            limit: 1,
          },
        ],
        { signal: abort.signal },
      );
      const event = events.find((item) => item.id === operation.messageId);
      if (!event) throw new Error("Buzz could not verify the selected message.");
      if (!annotationSourceMatches(event.content, operation)) {
        throw new Error("The source message changed or no longer contains this exact selection. Reselect the text before sending.");
      }
      const root = rootId(event, operation.messageId);
      // The digest is the signed content the anchor was proven against, so a
      // later reader can tell whether the quoted block has since changed.
      const revision = isCode(operation) ? await sha256Hex(event.content) : null;
      if (disposed || abort.signal.aborted) return;
      await connection.session.messages.reply(
        operation.channelId,
        root,
        annotationContent({ ...operation, ...(revision ? { revision } : {}) }, comment),
      );
      if (disposed || abort.signal.aborted) return;
      input.value = "";
      close();
    } catch (error) {
      if (disposed || abort.signal.aborted) return;
      sending = false;
      submit.disabled = false;
      cancel.disabled = false;
      input.disabled = false;
      status.setAttribute("role", "alert");
      status.textContent =
        error instanceof Error ? error.message : "The annotation could not be sent.";
    }
  }

  function inspect() {
    if (!editor.hidden) return;
    anchor = captureSelection();
    if (!anchor) {
      hideLauncher();
      return;
    }
    launcher.hidden = false;
    place(launcher, anchor.rect, true);
  }

  const schedule = () => void Promise.resolve().then(inspect);
  const keydown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !editor.hidden) {
      event.preventDefault();
      void send();
      return;
    }
    if (event.key === "Escape" && !editor.hidden && !sending) {
      event.preventDefault();
      close();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "m") {
      if (captureSelection()) {
        event.preventDefault();
        anchor = captureSelection();
        open();
      }
    }
  };
  const updateSubmit = () => { submit.disabled = sending || !input.value.trim(); };
  input.addEventListener("input", updateSubmit);
  launcher.addEventListener("click", open);
  cancel.addEventListener("click", () => close());
  submit.addEventListener("click", send);
  document.addEventListener("pointerup", schedule);
  document.addEventListener("keyup", schedule);
  document.addEventListener("keydown", keydown);
  const resize = () => {
    if (!anchor) return;
    if (!launcher.hidden) place(launcher, anchor.rect, true);
    if (!editor.hidden) place(editor, anchor.rect);
  };
  window.addEventListener("resize", resize);

  return () => {
    disposed = true;
    abort.abort();
    input.removeEventListener("input", updateSubmit);
    launcher.removeEventListener("click", open);
    submit.removeEventListener("click", send);
    document.removeEventListener("pointerup", schedule);
    document.removeEventListener("keyup", schedule);
    document.removeEventListener("keydown", keydown);
    window.removeEventListener("resize", resize);
    launcher.remove();
    editor.remove();
    stylesheet.remove();
  };
}

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  ctx.conversation.registerMessage({
    id: "selection-annotation",
    title: "Selection annotation",
    matches: (message) => parseAnnotation(message.content) !== null,
    component: function SelectionAnnotation({ message, open }) {
      const annotation = parseAnnotation(message.content);
      if (!annotation) return null;
      return h(
        "article",
        { "data-el-annotation": "card", "aria-label": "Selection annotation" },
        annotation.kind === "code"
          ? h("small", null, `${annotation.language || "Code"} · ${annotation.startLine === annotation.endLine
            ? `line ${annotation.startLine}` : `lines ${annotation.startLine}–${annotation.endLine}`}`)
          : null,
        h("blockquote", null,
          annotation.kind === "prose" && annotation.before ? h("span", { className: "el-annotation-context" }, annotation.before.slice(-40)) : null,
          h(annotation.kind === "code" ? "code" : "strong", null, annotation.selected),
          annotation.kind === "prose" && annotation.after ? h("span", { className: "el-annotation-context" }, annotation.after.slice(0, 40)) : null,
        ),
        h("p", null, annotation.comment),
        h(
          "button",
          {
            type: "button",
            onClick: () =>
              open(
                `buzz://message?channel=${encodeURIComponent(message.channelId)}&id=${annotation.messageId}`,
              ),
          },
          "Open source message",
        ),
      );
    },
  });
  ctx.effect(() => selectionObserver(ctx));
}
