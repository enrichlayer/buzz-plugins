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
function announceVersion() { try { globalThis.localStorage?.setItem("enrichlayer.plugin-version:enrichlayer.coding", JSON.stringify({ v: VERSION, at: Date.now() })); } catch {} }
// END version
// Coding controls for stock Buzz 1.0 (plugin API v1, no build step).
//
// Prompts and answers are ordinary signed messages. Desktop renders buttons;
// mobile and plugin-free clients retain the visible !choose fallback. A button
// has no permission authority: the remote worker must authenticate the signer,
// verify the outstanding prompt and decide whether an answer is acceptable.

export const inject = ["react", "relay", "conversation", "agents", "panels", "navigation"];

const MARKER = "enrichlayer.choice.v1";
const MARKER_RE = /(?:^|\n)<!-- enrichlayer\.choice\.v1 (\S+) -->\s*$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const OPTION = /^[a-z][a-z0-9_-]{0,31}$/;
const HEX_64 = /^[0-9a-f]{64}$/;

/** A person-readable sentence for a failed host navigation; the host's reason is a code. */
export function navigationFailure(reason, fallback) {
  return reason === "unavailable" ? "That conversation is not available in this community." : fallback;
}
function validOption(option) {
  return (
    option !== null &&
    typeof option === "object" &&
    OPTION.test(option.id) &&
    typeof option.label === "string" &&
    option.label.trim().length > 0 &&
    option.label.length <= 80
  );
}

export function parseChoice(content) {
  if (typeof content !== "string") return null;
  const match = MARKER_RE.exec(content);
  if (!match) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1]));
    if (
      value === null ||
      typeof value !== "object" ||
      !ID.test(value.id) ||
      typeof value.title !== "string" ||
      !value.title.trim() ||
      value.title.length > 2_000 ||
      !["question", "permission", "plan"].includes(value.kind) ||
      !Array.isArray(value.options) ||
      value.options.length < 1 ||
      value.options.length > 8 ||
      !value.options.every(validOption) ||
      new Set(value.options.map((option) => option.id)).size !== value.options.length ||
      typeof value.multiple !== "boolean" ||
      typeof value.allowOther !== "boolean" ||
      (value.multiple && value.options.length < 2)
    ) {
      return null;
    }
    const body = content.slice(0, match.index).trimEnd();
    if (!body.includes(`!choose ${value.id} `)) return null;
    return { ...value, body };
  } catch {
    return null;
  }
}

export function choiceContent(prompt) {
  const parsed = parseChoice(
    `placeholder\n\n!choose ${prompt.id} ${prompt.options[0]?.id ?? ""}\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`,
  );
  if (!parsed) throw new Error("Invalid coding choice prompt");
  const lines = [prompt.title.trim(), ""];
  const example = prompt.options[0].id;
  if (letteredChoice(prompt)) {
    // Lettered options read as a list a person answers by typing the letter.
    for (const option of prompt.options) {
      lines.push(`${option.id.toUpperCase()}. ${option.label.trim()}${option.recommended === true ? " (recommended)" : ""}`);
    }
    if (prompt.allowOther) lines.push("Or answer in your own words.");
    lines.push(
      "",
      `To answer: reply to this message with a letter such as \`${example.toUpperCase()}\`${prompt.allowOther ? ", or with your own words" : ""}.`,
      `Button command, not needed when you type: \`!choose ${prompt.id} ${example}\``,
    );
    if (prompt.multiple) lines.push("For multiple answers, separate the letters with commas.");
    return `${lines.join("\n")}\n\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`;
  }
  prompt.options.forEach((option, index) => {
    lines.push(`${index + 1}. ${option.label.trim()} (\`${option.id}\`)`);
  });
  if (prompt.allowOther) lines.push(`${prompt.options.length + 1}. Other (write an answer)`);
  lines.push(
    "",
    `Reply in this thread: \`!choose ${prompt.id} ${example}\`.`,
    "For multiple answers, separate option IDs with commas. For Other, use `other: your answer` as the final option.",
  );
  return `${lines.join("\n")}\n\n<!-- ${MARKER} ${encodeURIComponent(JSON.stringify(prompt))} -->`;
}

const LETTER = /^[a-h]$/;

/** True when every option id is one letter a to h, so the card and the text can show the letter. */
export function letteredChoice(prompt) {
  return Array.isArray(prompt?.options) && prompt.options.length > 0 && prompt.options.every((option) => LETTER.test(option?.id));
}

const CHOICE_INSTRUCTION = /^(?:Or answer in your own words\.?$|To answer: |Button command|Reply in this thread: |For multiple answers|\d+\. Other \(write an answer\)$)/;

/**
 * The wording a person answers, from the message text above the marker: the
 * option list, the answering instructions and any line the title already
 * carries are left out. Null when nothing beyond the title remains.
 */
export function choiceQuestionText(prompt) {
  if (typeof prompt?.body !== "string" || typeof prompt.title !== "string" || !Array.isArray(prompt.options)) return null;
  const title = prompt.title.trim();
  const labels = new Set(prompt.options.map((option) => option.label.trim()));
  const ids = new Set(prompt.options.map((option) => option.id));
  const optionLine = (text) => {
    const lettered = /^[A-Ha-h][.)] (.*?)(?: \(recommended\))?$/.exec(text);
    if (lettered && labels.has(lettered[1].trim())) return true;
    const numbered = /^\d+\. .* \(`([^`]+)`\)$/.exec(text);
    return Boolean(numbered && ids.has(numbered[1]));
  };
  const lines = prompt.body.split("\n").map((line) => line.trimEnd()).filter((line) => {
    const text = line.trim();
    return !text || !(CHOICE_INSTRUCTION.test(text) || optionLine(text) || text.includes(`!choose ${prompt.id} `) || title.includes(text));
  });
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return text && text.length <= 4_000 ? text : null;
}

// State lines. The asking session reports what happened to a
// question as ordinary signed replies; each ends in a marker naming the
// question's event. The visible first line is the whole message for a person
// without the plugin, so the card only repeats it and never adds to it.
const ASK_STATES = ["answered", "passed-on", "not-passed-on", "done", "blocked", "withdrawn", "expired"];
const ASK_FINAL = { answered: "Answered", withdrawn: "Withdrawn", expired: "Expired", closed: "Closed" };
const ASK_TRAILER = /(?:^|\n)<!-- enrichlayer\.ask\.(state|closed) ([0-9a-f]{64})(?: (\S+))? -->\s*$/;
const ASK_ROUND = /(?:^|\n)<!-- enrichlayer\.ask\.round ([1-9][0-9]?) -->\s*$/;

/** Reads the trailing state and closed markers of one message. A closed marker alone reads as state "closed". */
export function parseAskState(content) {
  if (typeof content !== "string") return null;
  let rest = content;
  let questionId = null;
  let state = null;
  let closed = false;
  for (let match = ASK_TRAILER.exec(rest); match; match = ASK_TRAILER.exec(rest)) {
    const [, kind, id, value] = match;
    if (questionId && id !== questionId) return null;
    if (kind === "state") {
      if (state || !ASK_STATES.includes(value)) return null;
      state = value;
    } else {
      if (closed || value !== undefined) return null;
      closed = true;
    }
    questionId = id;
    rest = rest.slice(0, match.index);
  }
  if (!questionId) return null;
  state ??= "closed";
  const text = rest.trim().split("\n")[0].trim().slice(0, 500);
  return { questionId, state, final: Object.hasOwn(ASK_FINAL, state), text: text || askStateLabel(state) };
}

/** The badge word for a state. */
export function askStateLabel(state) {
  return Object.hasOwn(ASK_FINAL, state) ? ASK_FINAL[state]
    : { "passed-on": "Passed on", "not-passed-on": "Not passed on", done: "Done", blocked: "Blocked" }[state] ?? "Needs an answer";
}

/**
 * The state lines of one question in time order. Entries are
 * `{ id, author, content, at }`; only a line signed by the question's own
 * author counts, whatever marker another signer writes.
 */
export function askStateLines(questionId, author, entries) {
  if (!HEX_64.test(questionId ?? "") || typeof author !== "string" || !author) return [];
  const lines = [];
  for (const entry of entries ?? []) {
    if (!entry || entry.author !== author || entry.id === questionId) continue;
    const parsed = parseAskState(entry.content);
    if (parsed?.questionId === questionId) lines.push({ ...parsed, id: entry.id, at: entry.at });
  }
  return lines.sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || String(a.id).localeCompare(String(b.id)));
}

/** The first final state line (answered, withdrawn, expired or closed), or null while the question is open. */
export function askFinalState(lines) {
  return lines.find((line) => line.final) ?? null;
}

/** A round summary: a top-level message ending in the round marker. */
export function parseAskRound(content) {
  if (typeof content !== "string") return null;
  const match = ASK_ROUND.exec(content);
  if (!match) return null;
  return { total: Number(match[1]), text: content.slice(0, match.index).trim() };
}

/** What the card says after this viewer's click, until the asking session posts a final state line. */
export function choiceAckText(sentAt, now, delivery = "sent") {
  const sent = delivery === "sent";
  if (now - sentAt >= 60_000) {
    return sent ? "No reply from the asking session after 1 minute. Your answer stays in this thread."
      : "Still queued after 1 minute. The answer is not confirmed in this thread yet.";
  }
  const time = new Date(sentAt);
  const clock = `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;
  return `${sent ? "Sent" : "Queued"} ${clock}. Waiting for the asking session to pick it up`;
}

export function choiceResponse(prompt, selected, other = "") {
  const options = [...new Set(selected)];
  if (!options.length) throw new Error("Choose at least one option");
  if (!prompt.multiple && options.length !== 1) throw new Error("Choose one option");
  const known = new Set(prompt.options.map((option) => option.id));
  const answer = options.map((option) => {
    if (option === "other" && prompt.allowOther) {
      const text = other.trim();
      if (!text) throw new Error("Write an answer for Other");
      if (text.length > 4_000) throw new Error("The Other answer is too long");
      return `other:${text}`;
    }
    if (!known.has(option)) throw new Error("Unknown choice option");
    return option;
  });
  return `!choose ${prompt.id} ${answer.join(",")}`;
}

export function parseChoiceResponse(content) {
  if (typeof content !== "string") return null;
  const match = /^!choose ([A-Za-z0-9][A-Za-z0-9._:-]{0,127}) ([\s\S]+)$/.exec(content.trim());
  if (!match || match[2].length > 4_200) return null;
  return { promptId: match[1], answer: match[2] };
}

const SUGGESTION_FENCE = /(?:^|\n)```suggested-prompts\n([\s\S]{1,6000})\n```\s*$/;
const MENTION_START = /(?<![\p{L}\p{N}])@/u;

export function parsePromptSuggestions(content) {
  if (typeof content !== "string" || !content.includes("```suggested-prompts\n")) return null;
  const match = SUGGESTION_FENCE.exec(content);
  if (!match) return null;
  let value;
  try { value = JSON.parse(match[1]); } catch { return null; }
  if (!value || typeof value !== "object" || value.version !== 1 ||
    !Array.isArray(value.suggestions) || value.suggestions.length > 3) return null;
  const suggestions = [];
  const seen = new Set();
  for (const entry of value.suggestions) {
    if (!entry || typeof entry !== "object") return null;
    const { label, prompt } = entry;
    if (typeof label !== "string" || typeof prompt !== "string" ||
      !label.trim() || label.length > 64 || !prompt.trim() || prompt.length > 1_000 ||
      /[\p{Cf}\p{Zl}\p{Zp}]/u.test(label) || /[\p{Cf}\p{Zl}\p{Zp}]/u.test(prompt) ||
      [...label].some((character) => character.charCodeAt(0) < 32 || (character.charCodeAt(0) >= 127 && character.charCodeAt(0) <= 159)) ||
      [...prompt].some((character) => (character.charCodeAt(0) < 32 && character !== "\n" && character !== "\t") ||
        (character.charCodeAt(0) >= 127 && character.charCodeAt(0) <= 159)) ||
      label.includes("```") || prompt.includes("```") ||
      MENTION_START.test(label) || MENTION_START.test(prompt)) return null;
    const key = prompt.trim().toLowerCase();
    if (seen.has(key)) return null;
    seen.add(key);
    suggestions.push({ label: label.trim(), prompt: prompt.trim() });
  }
  return { body: content.slice(0, match.index).trimEnd(), suggestions };
}

export function latestPromptSuggestions(messages, isKnownAgent) {
  const latest = messages.reduce((current, message) =>
    !current || message.createdAt >= current.createdAt ? message : current, null);
  if (!latest || latest.pending || ["sending", "failed", "unknown"].includes(latest.delivery) ||
    !isKnownAgent(latest.authorId ?? latest.pubkey)) return null;
  const parsed = parsePromptSuggestions(latest.sourceContent ?? latest.content);
  if (!parsed?.suggestions.length) return null;
  return { messageId: latest.id, authorId: latest.authorId ?? latest.pubkey,
    author: latest.author ?? "agent", suggestions: parsed.suggestions };
}

export function suggestionFooter(content, isKnownAgent) {
  const parsed = parsePromptSuggestions(content);
  return isKnownAgent && parsed ? parsed.body : content;
}

// BEGIN generated shared/questions
var QuestionControls = (() => {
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

  // shared/questions/index.js
  var index_exports = {};
  __export(index_exports, {
    AGENT_PROMPT_TYPE: () => AGENT_PROMPT_TYPE,
    ARTIFACT_KIND: () => ARTIFACT_KIND,
    MAX_OTHER_ARTIFACT_ANSWER: () => MAX_OTHER_ARTIFACT_ANSWER,
    UUID: () => UUID,
    boundedText: () => boundedText,
    buildAnsweredContent: () => buildAnsweredContent,
    buildArtifactUpdateTags: () => buildArtifactUpdateTags,
    buildOperatorRoundContent: () => buildOperatorRoundContent,
    createAnswerChoices: () => createAnswerChoices,
    createQuestionCard: () => createQuestionCard,
    deliveredEvent: () => deliveredEvent,
    isArtifactConflict: () => isArtifactConflict,
    isValidQuestionAnswer: () => isValidQuestionAnswer,
    operatorDisplayState: () => operatorDisplayState,
    operatorOrigin: () => operatorOrigin,
    operatorStateLine: () => operatorStateLine,
    parseAgentPrompt: () => parseAgentPrompt,
    parseArtifactRevision: () => parseArtifactRevision,
    parseOperatorRound: () => parseOperatorRound,
    parsePermissionRequest: () => parsePermissionRequest,
    publishPromptArtifact: () => publishPromptArtifact,
    questionCardStyles: () => questionCardStyles,
    readConfirmed: () => readConfirmed,
    readPromptArtifact: () => readPromptArtifact,
    resolvePermissionRevision: () => resolvePermissionRevision,
    resolvedArtifactPrompt: () => resolvedArtifactPrompt,
    resolvedOperatorUpdate: () => resolvedOperatorUpdate,
    selectArtifactHead: () => selectArtifactHead,
    singleArtifactTag: () => singleArtifactTag,
    waitForOutboxDelivery: () => waitForOutboxDelivery,
    watchOperatorProgress: () => watchOperatorProgress
  });

  // shared/questions/protocol.js
  var HEX_64 = /^[0-9a-f]{64}$/;
  var AGENT_PROMPT_TYPE = "buzz.agent_prompt";
  var ARTIFACT_KIND = 45010;
  var MAX_OTHER_ARTIFACT_ANSWER = 2e3;
  var ARTIFACT_ENVELOPE_TAGS = ["ar", "d", "h", "type", "op", "title", "root", "prev"];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  function object(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function boundedText(value, maximum, preserveWhitespace = false) {
    if (typeof value !== "string") return null;
    const result = preserveWhitespace ? value : value.trim();
    return result.length > 0 && result.length <= maximum ? result : null;
  }
  function isValidQuestionAnswer(question, choices) {
    if (!Array.isArray(choices) || !choices.length || !question.multiSelect && choices.length !== 1 || new Set(choices).size !== choices.length) return false;
    const labels = new Set(question.options.map((option) => option.label));
    const other = choices.filter((choice) => !labels.has(choice));
    return other.length === 0 || question.allowOther && other.length === 1 && boundedText(other[0], MAX_OTHER_ARTIFACT_ANSWER) === other[0];
  }
  function parsePromptQuestion(value) {
    if (!object(value)) return null;
    const id = boundedText(value.id, 64);
    const header = boundedText(value.header, 40);
    const question = boundedText(value.question, 2e3);
    const multiSelect = value.multiSelect ?? false;
    const allowOther = value.allowOther ?? true;
    if (!id || !header || !question || typeof multiSelect !== "boolean" || typeof allowOther !== "boolean" || !Array.isArray(value.options) || value.options.length < 1 || value.options.length > 8) return null;
    const options = [];
    for (const raw of value.options) {
      if (!object(raw)) return null;
      const label = boundedText(raw.label, 200);
      const description = raw.description == null ? null : boundedText(raw.description, 1e3);
      const preview = raw.preview == null ? null : boundedText(raw.preview, 1e4, true);
      if (!label || raw.recommended !== void 0 && typeof raw.recommended !== "boolean" || raw.description != null && !description || raw.preview != null && !preview || options.some((option) => option.label === label)) return null;
      options.push({ label, description, preview, ...raw.recommended ? { recommended: true } : {} });
    }
    return { id, header, question, multiSelect, allowOther, options };
  }
  function parsePermissionRequest(value) {
    if (!object(value) || value.version !== 1 || !HEX_64.test(value.ownerPubkey ?? "") || !HEX_64.test(value.agentPubkey ?? "") || typeof value.cwd !== "string" || !value.cwd || value.cwd.length > 4096 || [...value.cwd].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) || value.command !== null && (typeof value.command !== "string" || value.command.length > 64e3) || !object(value.toolCall)) return null;
    return value;
  }
  function parseAgentPrompt(content, signer) {
    let raw;
    try {
      raw = JSON.parse(content);
    } catch {
      return null;
    }
    if (!object(raw) || raw.version !== 1 || raw.kind !== "question" || !["open", "answered", "cancelled"].includes(raw.state) || !Array.isArray(raw.questions) || raw.questions.length < 1 || raw.questions.length > 4) return null;
    const permission = raw.permission === void 0 ? null : parsePermissionRequest(raw.permission);
    if (raw.permission !== void 0) {
      if (!permission || signer.toLowerCase() !== (raw.state === "answered" ? permission.ownerPubkey : permission.agentPubkey)) return null;
    }
    const questions = [];
    for (const value of raw.questions) {
      const question = parsePromptQuestion(value);
      if (!question || questions.some((existing) => existing.id === question.id)) return null;
      questions.push(question);
    }
    if (permission && (questions.length !== 1 || questions[0].id !== "permission" || questions[0].multiSelect || questions[0].allowOther || questions[0].options.length !== 2 || questions[0].options[0].label !== "Allow once" || questions[0].options[1].label !== "Deny")) return null;
    if (raw.state !== "answered") return { state: raw.state, questions, answer: null, answeredBy: null, raw };
    if (!object(raw.answer) || Object.keys(raw.answer).length !== questions.length || !HEX_64.test(raw.answeredBy ?? "") || raw.answeredBy !== signer.toLowerCase()) return null;
    const answer = {};
    for (const question of questions) {
      const choices = raw.answer[question.id];
      if (!Array.isArray(choices) || choices.some((choice) => typeof choice !== "string") || !isValidQuestionAnswer(question, choices)) return null;
      answer[question.id] = [...choices];
    }
    return { state: "answered", questions, answer, answeredBy: raw.answeredBy, raw };
  }
  function validRoundEntries(entries) {
    return Array.isArray(entries) && entries.length >= 1 && entries.length <= 99 && entries.every((q) => object(q) && UUID.test(q.d) && boundedText(q.title, 2e3) && (q.subject === void 0 || boundedText(q.subject, 40))) && new Set(entries.map((q) => q.d)).size === entries.length;
  }
  function buildOperatorRoundContent(title, entries) {
    if (!boundedText(title, 2e3) || !validRoundEntries(entries)) throw new Error("Invalid Operator question round.");
    const subjects = entries.map((q, i) => "Q" + (i + 1) + ". " + (q.subject || q.title));
    const text = [title, ...subjects, "", "<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify(entries)) + " -->"].join("\n");
    if (text.length > 8e4) throw new Error("Operator question round is too long.");
    return text;
  }
  function parseOperatorRound(content) {
    if (typeof content !== "string" || content.length > 8e4) return null;
    const marker = content.trimEnd().split("\n").pop().match(/^<!-- enrichlayer\.operator\.round\.v1 ([^\s]+) -->$/);
    if (!marker) return null;
    try {
      const entries = JSON.parse(decodeURIComponent(marker[1]));
      if (!validRoundEntries(entries)) return null;
      return entries;
    } catch {
      return null;
    }
  }
  function operatorDisplayState(state, lines = []) {
    if (state !== "open") return state;
    return lines.find((line) => ["answered", "withdrawn", "expired"].includes(line.state))?.state ?? state;
  }
  function operatorOrigin(prompt) {
    return prompt?.state === "open" && !prompt.raw.permission && prompt.questions.length === 1 && prompt.raw.operator?.blocking === true && HEX_64.test(prompt.raw.operator.round ?? "");
  }
  function resolvedOperatorUpdate(original, creation, revision) {
    if (!operatorOrigin(original) || revision?.op !== "update" || revision.prev !== creation.id || revision.d !== creation.d || revision.root !== creation.root || revision.h !== creation.h || revision.type !== creation.type) return null;
    const prompt = parseAgentPrompt(revision.content, revision.pubkey);
    if (!prompt || !["answered", "cancelled"].includes(prompt.state)) return null;
    const { source, typedReply, closure, ...request } = prompt.raw;
    if (permissionRequestKey(request) !== permissionRequestKey(original.raw)) return null;
    if (source !== void 0 && (prompt.state !== "answered" || revision.pubkey !== creation.pubkey || !["typed", "terminal"].includes(source))) return null;
    if (closure !== void 0 && (closure !== "expired" || prompt.state !== "cancelled")) return null;
    if (source === "typed") {
      if (!object(typedReply) || !HEX_64.test(typedReply.id ?? "") || !HEX_64.test(typedReply.pubkey ?? "")) return null;
    } else if (typedReply !== void 0) return null;
    if (prompt.state === "cancelled" && revision.pubkey !== creation.pubkey) return null;
    return prompt;
  }
  function operatorRevision(creation, original, head, revisions) {
    if (head.id === creation.id) return creation;
    const chain = new Map(revisions.map((revision) => [revision.id, revision]));
    let first = head;
    while (first?.prev && first.prev !== creation.id && chain.has(first.prev)) {
      const previous = chain.get(first.prev);
      chain.delete(first.prev);
      first = previous;
    }
    return resolvedOperatorUpdate(original, creation, first) ? first : null;
  }
  function buildAnsweredContent(prompt, answer, answeredBy) {
    if (!HEX_64.test(answeredBy)) throw new Error("A connected Buzz identity is required.");
    if (!object(answer) || Object.keys(answer).length !== prompt.questions.length) {
      throw new Error("Answer every question before submitting.");
    }
    for (const question of prompt.questions) {
      if (!isValidQuestionAnswer(question, answer[question.id])) {
        throw new Error(`Answer every question before submitting (${question.header}).`);
      }
    }
    return JSON.stringify({ ...prompt.raw, state: "answered", answer, answeredBy });
  }
  function singleArtifactTag(event, name) {
    const matches = event.tags.filter((tag) => tag[0] === name);
    return matches.length === 0 ? null : matches.length === 1 && matches[0].length === 2 ? matches[0][1] : false;
  }
  function parseArtifactRevision(event) {
    if (event?.kind !== ARTIFACT_KIND || !HEX_64.test(event.id ?? "") || !HEX_64.test(event.pubkey ?? "") || !Array.isArray(event.tags)) return null;
    const values = new Map(ARTIFACT_ENVELOPE_TAGS.map((name) => [name, singleArtifactTag(event, name)]));
    if ([...values.values()].includes(false)) return null;
    const d = values.get("d");
    const h = values.get("h");
    const type = values.get("type");
    const op = values.get("op");
    const title = values.get("title");
    const root = values.get("root");
    const prev = values.get("prev");
    if (values.get("ar") !== "1" || !UUID.test(d ?? "") || d === "00000000-0000-0000-0000-000000000000" || !h || !/^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)*$/.test(type ?? "") || !["create", "update", "move", "delete", "restore"].includes(op) || (op === "delete" ? title !== null : !boundedText(title, 512) || new TextEncoder().encode(title).length > 512) || (op === "create" ? prev !== null : !HEX_64.test(prev ?? "")) || root !== null && !HEX_64.test(root)) return null;
    return {
      id: event.id,
      pubkey: event.pubkey,
      createdAt: event.created_at,
      d,
      h,
      type,
      op,
      title,
      root,
      prev,
      content: event.content,
      tags: event.tags
    };
  }
  function selectArtifactHead(revisions, d) {
    const candidates = revisions.filter((revision) => revision.d === d);
    const superseded = new Set(candidates.map((revision) => revision.prev).filter(Boolean));
    return candidates.filter((revision) => !superseded.has(revision.id) && revision.op !== "delete").sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))[0] ?? null;
  }
  function buildArtifactUpdateTags(head) {
    const result = [
      ["ar", "1"],
      ["d", head.d],
      ["h", head.h],
      ["type", head.type],
      ["title", head.title ?? ""],
      ["op", "update"],
      ["prev", head.id]
    ];
    if (head.root) result.push(["root", head.root]);
    for (const tag of head.tags) {
      if (!ARTIFACT_ENVELOPE_TAGS.includes(tag[0]) && !["auth", "client-id", "ms"].includes(tag[0])) {
        result.push([...tag]);
      }
    }
    return result;
  }
  function permissionRequestKey(raw) {
    const { state: _state, answer: _answer, answeredBy: _by, ...request } = raw;
    const sort = (value) => Array.isArray(value) ? value.map(sort) : object(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, sort(entry)])) : value;
    return JSON.stringify(sort(request));
  }
  function resolvePermissionRevision(head, revisions) {
    if (head.op === "create") return head;
    const byId = new Map(revisions.map((revision) => [revision.id, revision]));
    const chain = [];
    let cursor = head;
    while (cursor?.op !== "create") {
      if (chain.length >= 64 || !cursor?.prev) return null;
      chain.push(cursor);
      cursor = byId.get(cursor.prev);
    }
    if (!cursor) return null;
    const original = parseAgentPrompt(cursor.content, cursor.pubkey);
    const permission = parsePermissionRequest(original?.raw.permission);
    if (original?.state !== "open" || !permission) return null;
    const request = permissionRequestKey(original.raw);
    for (const revision of chain.reverse()) {
      if (revision.op !== "update") continue;
      const prompt = parseAgentPrompt(revision.content, revision.pubkey);
      if (!prompt || permissionRequestKey(prompt.raw) !== request) continue;
      const signer = revision.pubkey.toLowerCase();
      if (prompt.state === "answered" && signer === permission.ownerPubkey || prompt.state === "cancelled" && signer === permission.agentPubkey) return revision;
    }
    return cursor;
  }
  function resolvedArtifactPrompt(artifact) {
    const creation = artifact.revisions.find((revision) => revision.op === "create") ?? null;
    const original = creation ? parseAgentPrompt(creation.content, creation.pubkey) : null;
    const permission = parsePermissionRequest(original?.raw.permission);
    const operator = operatorOrigin(original);
    const resolved = !creation || !artifact.head ? null : operator ? operatorRevision(creation, original, artifact.head, artifact.revisions) : permission ? resolvePermissionRevision(artifact.head, artifact.revisions) : artifact.head;
    return {
      creation,
      operator,
      permission,
      resolved,
      prompt: resolved ? parseAgentPrompt(resolved.content, resolved.pubkey) : null
    };
  }
  function isArtifactConflict(error) {
    return error instanceof Error && /(?:^|\b)conflict:/i.test(error.message);
  }

  // shared/questions/choices.js
  function optionLetter(index) {
    return String.fromCharCode(65 + index);
  }
  function operatorOptionText(label, index) {
    const text = label.replace(/\s*\(recommended\)$/i, "").trim() || label;
    const prefix = /^([a-i])[.):]\s+(.+)$/is.exec(text);
    return prefix && prefix[1].toUpperCase() === optionLetter(index) ? prefix[2] : text;
  }
  function createAnswerChoices(React) {
    const h = React.createElement;
    return function AnswerChoices({ question, draft, disabled = false, lettered = false, onPick, onChooseWritten, onWrite }) {
      const controlId = React.useId();
      const singleRadio = lettered && !question.multiSelect;
      const selectingWithArrows = React.useRef(false);
      const writtenField = React.useRef(null);
      React.useEffect(() => {
        if (lettered && draft.otherSelected && !selectingWithArrows.current) writtenField.current?.focus();
        selectingWithArrows.current = false;
      }, [draft.otherSelected, lettered]);
      function moveRadio(event) {
        if (!singleRadio || disabled || event.altKey || event.metaKey || event.ctrlKey) return;
        const keys = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
        if (!keys.includes(event.key)) return;
        const rows = [...event.currentTarget.querySelectorAll("[role=radio]")];
        const index = rows.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        event.stopPropagation();
        const direction = keys.indexOf(event.key) < 2 ? -1 : 1;
        const next = (index + direction + rows.length) % rows.length;
        rows[next].focus();
        if (next === question.options.length) {
          selectingWithArrows.current = !draft.otherSelected;
          onChooseWritten(true);
        } else if (!draft.selected.includes(question.options[next].label)) {
          onPick(question.options[next].label);
        }
      }
      return h(
        React.Fragment,
        null,
        h(
          "div",
          {
            role: question.multiSelect ? "group" : "radiogroup",
            "aria-label": question.multiSelect ? "Choose one or more answers" : "Choose an answer",
            className: "el-choice-question-options",
            onKeyDown: moveRadio
          },
          question.options.map((option, optionIndex) => {
            const checked = draft.selected.includes(option.label);
            const optionId = `${controlId}-option-${optionIndex}`;
            const describedBy = [option.description && `${optionId}-description`, option.preview && `${optionId}-preview`].filter(Boolean).join(" ");
            return h(
              "div",
              { key: option.label, className: "el-choice-option-wrap" },
              h(
                "button",
                {
                  type: "button",
                  role: question.multiSelect ? "checkbox" : "radio",
                  "aria-checked": checked,
                  tabIndex: singleRadio ? checked || !draft.selected.length && !draft.otherSelected && optionIndex === 0 ? 0 : -1 : void 0,
                  "aria-describedby": describedBy || void 0,
                  "data-question-option": "",
                  "data-selected": checked ? "true" : void 0,
                  disabled,
                  onClick: () => {
                    if (!singleRadio || !checked) onPick(option.label);
                  }
                },
                lettered ? h("span", { className: "el-operator-letter" }, optionLetter(optionIndex) + ".") : null,
                lettered ? h(
                  "span",
                  { className: "el-operator-option-text" },
                  operatorOptionText(option.label, optionIndex),
                  option.recommended || /\(recommended\)$/i.test(option.label) ? h("small", null, "Recommended") : null
                ) : option.label
              ),
              option.description ? h("p", { id: `${optionId}-description` }, option.description) : null,
              option.preview ? h("pre", { id: `${optionId}-preview` }, option.preview) : null
            );
          }),
          question.allowOther ? h(
            "button",
            {
              type: "button",
              role: question.multiSelect ? "checkbox" : "radio",
              "aria-checked": draft.otherSelected,
              tabIndex: singleRadio ? draft.otherSelected ? 0 : -1 : void 0,
              "data-question-option": "",
              "data-selected": draft.otherSelected ? "true" : void 0,
              disabled,
              onClick: () => {
                if (!singleRadio || !draft.otherSelected) onChooseWritten(!draft.otherSelected);
              }
            },
            lettered ? h("span", { className: "el-operator-letter" }, optionLetter(question.options.length) + ".") : null,
            lettered ? "Write another answer" : "Other…"
          ) : null
        ),
        draft.otherSelected ? h("textarea", {
          rows: 3,
          maxLength: MAX_OTHER_ARTIFACT_ANSWER,
          value: draft.otherText,
          disabled,
          ref: writtenField,
          "data-question-other": "",
          "aria-label": `Other answer for ${question.header}`,
          onInput: (event) => onWrite(event.target.value)
        }) : null
      );
    };
  }

  // shared/questions/styles.js
  var questionCardStyles = `
[data-el-choice] { color: var(--neutral-12); font-size: 1rem; line-height: 1.6; font-family: inherit; max-width: 640px; min-width:0; overflow-wrap:anywhere; }
[data-el-choice] button { box-sizing: border-box; min-height: 36px; padding: 5px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-raised); color: var(--neutral-12); font-family: inherit; font-size: .8125rem; line-height: 20px; font-weight: 500; cursor: pointer; }
[data-el-choice] button:hover:not(:disabled) { background: var(--neutral-4); }
[data-el-choice] button:active:not(:disabled) { background: var(--neutral-5); }
[data-el-choice] :is(button, textarea, summary):focus-visible { outline: 2px solid var(--border-focus, var(--accent-9)); outline-offset: 2px; }
[data-el-choice] button:disabled { opacity: .55; cursor: default; }
[data-el-choice] button[data-selected="true"], [data-el-choice] button[data-primary] { background: var(--accent-9); border-color: var(--accent-9); color: var(--accent-contrast); }
[data-el-choice] button[data-primary]:hover:not(:disabled) { background: var(--accent-10); }
[data-el-choice] textarea { width: 100%; box-sizing: border-box; margin-top: 12px; padding: 10px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-1); color: var(--neutral-12); font: inherit; resize: vertical; caret-color: var(--accent-11); }
[data-el-choice] textarea::placeholder { color: var(--neutral-11); }
[data-el-choice] p { margin: 12px 0 0; font-size: .8125rem; }
[data-el-choice] details { margin-top: 12px; color: var(--neutral-11); font-size: .8125rem; }
[data-el-choice] summary { width: fit-content; cursor: pointer; padding: 4px 0; }
[data-el-choice] details code { display: block; margin-top: 6px; overflow-wrap: anywhere; white-space: pre-wrap; color: var(--neutral-11); }
[data-el-choice] .el-choice-title { font-weight:600; max-width:65ch; }
[data-el-choice] button[data-selected=true]:is(:hover,:active):not(:disabled) { background:var(--accent-10); color:var(--accent-contrast); }
[data-el-choice] [role=alert] { color:var(--red-11,#e99aaa); }
[data-el-choice] .el-choice-tabs { display:flex; flex-wrap:wrap; gap:2px; padding:2px; border:1px solid var(--border,var(--neutral-6)); border-radius:8px; background:var(--neutral-1); }
[data-el-choice] .el-choice-tabs button { display:inline-flex; align-items:center; gap:6px; min-width:0; max-width:100%; white-space:normal; overflow-wrap:anywhere; border:0; border-radius:4px; background:transparent; }
[data-el-choice] .el-choice-tabs button svg { flex:none; }
[data-el-choice] .el-choice-tabs button[aria-selected=true] { background:var(--accent-9); color:var(--accent-contrast); }
[data-el-choice] [role=tabpanel] { margin-top:12px; min-width:0; }
[data-el-choice] .el-choice-question-options { display:grid; gap:12px; margin-top:12px; }
[data-el-choice] .el-choice-option-wrap { min-width:0; }
[data-el-choice] [data-question-option] { max-width:100%; text-align:left; white-space:normal; overflow-wrap:anywhere; }
[data-el-choice] .el-choice-option-wrap p { margin:6px 0 0; color:var(--neutral-11); }
[data-el-choice] .el-choice-option-wrap pre, [data-el-choice] details pre { max-height:256px; overflow:auto; margin:8px 0 0; padding:12px; background:var(--neutral-1); color:var(--neutral-12); white-space:pre-wrap; overflow-wrap:anywhere; }
[data-operator-question] { border-inline-start:3px solid var(--amber-9,var(--accent-9)); padding-inline-start:14px; margin-block:10px; }
[data-operator-question=closed] { border-color:var(--border,var(--neutral-6)); }
[data-operator-question] .el-operator-status { color:var(--amber-11,var(--accent-11)); font-weight:600; font-size:.8125rem; margin:0 0 4px; }
[data-operator-question=closed] .el-operator-status { color:var(--text-subtle,var(--neutral-11)); }
[data-operator-question] :is(.el-choice-title,.el-operator-answer) { margin:0; font-size:1.0625rem; font-weight:600; line-height:1.4; white-space:pre-wrap; }
[data-operator-question] .el-operator-answer:focus-visible { outline:2px solid var(--border-focus,var(--accent-9)); outline-offset:2px; }
[data-operator-question] .el-operator-origin { margin:4px 0 0; color:var(--text-subtle,var(--neutral-11)); }
[data-operator-question] :is(.el-operator-context,.el-operator-details p) { margin:6px 0 0; color:var(--neutral-12); font-size:.9375rem; line-height:1.5; white-space:pre-wrap; }
[data-operator-question] .el-operator-details { margin-top:4px; }
[data-operator-question] .el-operator-details summary { box-sizing:border-box; min-height:44px; padding-block:10px; color:var(--accent-11); }
[data-operator-question] .el-choice-question-options { gap:6px; }
[data-operator-question] [data-question-option] { display:flex; gap:8px; align-items:baseline; width:100%; min-height:44px; padding:12px; line-height:1.45; font-size:.9375rem; background:transparent; }
[data-operator-question] button[data-question-option][aria-checked=true],
[data-operator-question] button[data-question-option][aria-checked=true]:is(:hover,:active):not(:disabled) { border-color:var(--accent-8,var(--accent-9)); background:var(--accent-3); color:var(--neutral-12); }
[data-operator-question] [data-question-option]::before { content:""; flex:none; box-sizing:border-box; align-self:baseline; width:.8em; height:.8em; border:1px solid var(--neutral-9); border-radius:50%; }
[data-operator-question] [data-question-option][role=checkbox]::before { border-radius:2px; }
[data-operator-question] [data-question-option][aria-checked=true]::before { border:.26em solid currentColor; }
[data-operator-question] .el-operator-letter { flex:none; color:var(--neutral-11); font-weight:600; }
[data-operator-question] .el-operator-option-text { min-width:0; }
[data-operator-question] [data-question-option] small { display:block; margin-top:2px; font-size:.8125rem; color:var(--neutral-11); }
[data-operator-question] .el-choice-option-wrap p { margin:3px 0 5px 12px; font-size:.8125rem; }
[data-operator-question] textarea { min-height:80px; }
[data-operator-question] .el-choice-actions button { min-height:44px; padding-block:12px; }
[data-el-choice] .el-choice-actions { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; margin-top:16px; }
[data-el-choice] .el-choice-actions > span { flex:1 1 240px; color:var(--neutral-11); font-size:.75rem; }
[data-operator-question] .el-choice-actions { justify-content:flex-start; }
[data-operator-question] .el-choice-actions > span { flex-basis:100%; }
[data-el-choice] .el-choice-answers { display:grid; gap:12px; margin:12px 0 0; }
[data-el-choice] .el-choice-answers dt { color:var(--neutral-11); font-size:.8125rem; }
[data-el-choice] .el-choice-answers dd { margin:4px 0 0; }
[data-el-choice] .el-choice-answers dd span { display:block; }
[data-el-choice] ::selection { background: var(--accent-overlay); }
@media (pointer: coarse) { [data-el-choice] button { min-height: 44px; } }
`;

  // shared/questions/card.js
  function createQuestionCard(React, { styles = questionCardStyles, icon } = {}) {
    const h = React.createElement;
    const AnswerChoices = createAnswerChoices(React);
    function Progress({ lines }) {
      return h(
        "details",
        { className: "el-operator-details" },
        h("summary", null, "Session updates"),
        lines.map((line) => h("p", { key: line.id }, line.text))
      );
    }
    function QuestionSubject({ question }) {
      if (question.question.length <= 160) return h("h3", { className: "el-choice-title" }, question.question);
      const ending = /^(.*[.!])\s+((?:who|what|which|when|where|why|how|should|would|could|can|is|are|do|does|will)\b[^.!?]{1,140}\?)$/is.exec(question.question);
      if (ending && !ending[1].includes("?")) {
        return h(
          React.Fragment,
          null,
          h("h3", { className: "el-choice-title" }, ending[2]),
          h("details", { className: "el-operator-details" }, h("summary", null, "Question background"), h("p", null, ending[1]))
        );
      }
      return h(
        React.Fragment,
        null,
        h("h3", { className: "el-choice-title" }, question.header),
        h("p", { className: "el-operator-context" }, question.question)
      );
    }
    return function QuestionCard({ viewer, artifact, publish, reload, inRound = false, onStateChange }) {
      const { creation, permission, operator, resolved, prompt } = resolvedArtifactPrompt(artifact);
      const [observed, setObserved] = React.useState(null);
      React.useEffect(() => {
        return artifact.subscribeProgress?.((lines) => setObserved({ artifact, lines }));
      }, [artifact]);
      const stateLines = observed?.artifact === artifact ? observed.lines : void 0;
      const state = operatorDisplayState(prompt?.state, operator ? stateLines : void 0);
      React.useEffect(() => {
        onStateChange?.(state);
      }, [onStateChange, state]);
      const promptControlId = React.useId();
      const [activeIndex, setActiveIndex] = React.useState(0);
      const [drafts, setDrafts] = React.useState({});
      const [sending, setSending] = React.useState(false);
      const [error, setError] = React.useState("");
      const [lostRace, setLostRace] = React.useState(false);
      const answeredRef = React.useRef(null);
      const cardRef = React.useRef(null);
      const submittedRef = React.useRef(false);
      const savingRef = React.useRef(false);
      const focusOptionRef = React.useRef(false);
      React.useEffect(() => {
        setActiveIndex(0);
        setDrafts({});
        setError("");
        setSending(false);
      }, [resolved?.id]);
      React.useEffect(() => {
        if (submittedRef.current && prompt?.state === "answered") answeredRef.current?.focus();
      }, [prompt?.state, resolved?.id]);
      React.useEffect(() => {
        if (!focusOptionRef.current) return;
        focusOptionRef.current = false;
        cardRef.current?.querySelector("[data-question-option][aria-checked=true], [data-question-option]")?.focus();
      }, [activeIndex]);
      async function submit(answer) {
        if (!prompt || prompt.state !== "open" || savingRef.current) return;
        if (permission && permission.ownerPubkey !== viewer) {
          setError("Only the agent's owner can decide this permission request.");
          return;
        }
        submittedRef.current = true;
        savingRef.current = true;
        setSending(true);
        setError("");
        try {
          await publish(artifact.head, buildAnsweredContent(prompt, answer, viewer));
          await reload(artifact.head.d);
        } catch (cause) {
          if (isArtifactConflict(cause)) {
            try {
              const latest = await reload(artifact.head.d);
              const state2 = resolvedArtifactPrompt(latest).prompt?.state;
              if (state2 === "answered") {
                setLostRace(true);
                setError("");
              } else if (state2 === "cancelled") {
                setError("");
              } else {
                setError("This question changed while you were answering. Review it and submit again.");
              }
            } catch {
              setError("Someone else updated this question first, and loading their change failed. Try again.");
            }
          } else {
            setError(cause instanceof Error ? cause.message : "Could not save the shared answer.");
          }
        } finally {
          savingRef.current = false;
          setSending(false);
        }
      }
      async function cancel() {
        if (!prompt || prompt.state !== "open" || savingRef.current || creation?.pubkey !== viewer) return;
        savingRef.current = true;
        setSending(true);
        setError("");
        try {
          const { answer: _answer, answeredBy: _answeredBy, ...request } = prompt.raw;
          await publish(artifact.head, JSON.stringify({ ...request, state: "cancelled" }));
          await reload(artifact.head.d);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Could not cancel this question.");
        } finally {
          savingRef.current = false;
          setSending(false);
        }
      }
      if (!prompt) {
        return h(
          "article",
          { "data-el-choice": "" },
          h("style", null, styles),
          h("p", { role: "status" }, artifact.head?.title ?? "Question"),
          h("p", { role: "alert" }, "This question cannot be shown safely in this version of Buzz.")
        );
      }
      if (prompt.state === "cancelled" || prompt.state === "open" && state !== "open") {
        return h(
          "article",
          { "data-el-choice": "", "data-operator-question": operator ? "closed" : void 0 },
          h("style", null, styles),
          h("p", { role: "status", className: "el-choice-title" }, icon ? h(icon) : null, permission ? "Permission cancelled" : state === "cancelled" ? "Question cancelled" : state === "answered" ? "Answer recorded" : "Question closed"),
          operator ? h("details", { className: "el-operator-details" }, h("summary", null, "View original question"), h("p", null, prompt.questions[0].question)) : h("p", null, artifact.head.title),
          operator && stateLines?.length ? h(Progress, { lines: stateLines }) : null
        );
      }
      if (operator && prompt.state === "answered") {
        const q = prompt.questions[0];
        const answers = prompt.answer[q.id].map((answer) => {
          const index = q.options.findIndex((option) => option.label === answer);
          return index < 0 ? answer : operatorOptionText(answer, index);
        });
        const via = prompt.raw.source;
        const author = via === "typed" ? prompt.raw.typedReply.pubkey : resolved.pubkey;
        const origin = via === "terminal" ? "Answered in the terminal" : "Answered in Buzz by " + (author === viewer ? "you" : author.slice(0, 8) + "…") + (via === "typed" ? " (typed)" : "");
        const acknowledged = stateLines?.some((line) => line.state === "answered" && line.sessionReceipt === resolved.id);
        const updates = stateLines?.filter((line) => line.state !== "answered");
        return h(
          "article",
          { "data-el-choice": "", "data-operator-question": "closed" },
          h("style", null, styles),
          h("p", { className: "el-operator-status" }, "Answer recorded"),
          h("h3", { className: "el-operator-answer", tabIndex: -1, ref: answeredRef }, answers.join("\n")),
          h(
            "p",
            { className: "el-operator-origin" },
            origin,
            " · ",
            h("span", { role: "status" }, acknowledged ? "Acknowledged by the asking session" : "Session receipt unconfirmed")
          ),
          h("details", { className: "el-operator-details" }, h("summary", null, "View original question"), h("p", null, q.question)),
          updates?.length ? h(Progress, { lines: updates }) : null,
          lostRace ? h("p", { role: "status" }, "Another answer was recorded first.") : null
        );
      }
      if (prompt.state === "answered") {
        return h(
          "article",
          { "data-el-choice": "" },
          h("style", null, styles),
          h(
            "p",
            { role: "status", tabIndex: -1, ref: answeredRef, className: "el-choice-title" },
            icon ? h(icon) : null,
            `${lostRace ? "Already answered" : "Answered"} by ${resolved.pubkey === viewer ? "you" : `${resolved.pubkey.slice(0, 8)}…`}`
          ),
          lostRace ? h("p", { role: "status" }, "Your answer was not accepted; this answer won the race.") : null,
          h("dl", { className: "el-choice-answers" }, prompt.questions.map((question) => {
            const labels = new Set(question.options.map((option) => option.label));
            return h(
              "div",
              { key: question.id },
              h("dt", null, question.question),
              h("dd", null, (prompt.answer[question.id] ?? []).map((choice) => h("span", { key: choice }, labels.has(choice) ? choice : `Other: ${choice}`)))
            );
          }))
        );
      }
      const active = prompt.questions[activeIndex] ?? prompt.questions[0];
      const draftFor = (question) => drafts[question.id] ?? { selected: [], otherSelected: false, otherText: "" };
      const answerFor = (question) => {
        const draft = draftFor(question);
        const choices = [...draft.selected];
        if (draft.otherSelected && draft.otherText.trim()) choices.push(draft.otherText.trim());
        return choices;
      };
      const complete = prompt.questions.every((question) => isValidQuestionAnswer(question, answerFor(question)));
      const canAnswer = Boolean(viewer) && (!permission || permission.ownerPubkey === viewer);
      const disabled = sending || !canAnswer;
      const setDraft = (question, next) => setDrafts((current) => ({ ...current, [question.id]: next }));
      const goTo = (index) => {
        setActiveIndex(index);
        focusOptionRef.current = true;
      };
      const pick = (label) => {
        const draft = draftFor(active);
        const selected = active.multiSelect ? draft.selected.includes(label) ? draft.selected.filter((value) => value !== label) : [...draft.selected, label] : !operator && draft.selected.includes(label) ? [] : [label];
        setDraft(active, { ...draft, selected, otherSelected: active.multiSelect && draft.otherSelected });
        if (!active.multiSelect && activeIndex < prompt.questions.length - 1) goTo(activeIndex + 1);
      };
      const chooseWritten = (on) => {
        const draft = draftFor(active);
        setDraft(active, { ...draft, selected: active.multiSelect ? draft.selected : [], otherSelected: on });
      };
      const submitIfReady = () => {
        if (!complete || disabled) return;
        const answer = Object.fromEntries(prompt.questions.map((question) => [question.id, answerFor(question)]));
        void submit(answer);
      };
      const onKeyDown = (event) => {
        if (disabled || event.altKey) return;
        const target = event.target;
        if (target.hasAttribute("data-question-other") && !((event.metaKey || event.ctrlKey) && event.key === "Enter")) return;
        if (target.getAttribute("role") === "tab" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? prompt.questions.length - 1 : (activeIndex + (event.key === "ArrowRight" ? 1 : -1) + prompt.questions.length) % prompt.questions.length;
          focusOptionRef.current = false;
          setActiveIndex(next);
          cardRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
          return;
        }
        if (event.key === "Enter") {
          if (!event.shiftKey && !event.isComposing && complete && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submitIfReady();
          }
          return;
        }
        if (event.metaKey || event.ctrlKey) return;
        if (event.key === "Tab" && prompt.questions.length > 1) {
          const next = activeIndex + (event.shiftKey ? -1 : 1);
          if (next >= 0 && next < prompt.questions.length) {
            event.preventDefault();
            goTo(next);
          }
          return;
        }
        const letter = operator && /^[a-i]$/i.test(event.key);
        if (letter || /^[1-9]$/.test(event.key)) {
          const index = letter ? event.key.toUpperCase().charCodeAt(0) - 65 : Number(event.key) - 1;
          if (index < active.options.length) {
            event.preventDefault();
            pick(active.options[index].label);
          } else if (index === active.options.length && active.allowOther) {
            event.preventDefault();
            chooseWritten(true);
            cardRef.current?.querySelector("[data-question-other]")?.focus();
          }
          return;
        }
        if (["ArrowDown", "ArrowUp"].includes(event.key) && target.hasAttribute("data-question-option")) {
          const rows = [...cardRef.current.querySelectorAll("[data-question-option]")];
          const next = rows[rows.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1)];
          if (next) {
            event.preventDefault();
            next.focus();
          }
        }
      };
      const activeDraft = draftFor(active);
      const submitButton = h(
        "button",
        { type: "button", "data-primary": "", disabled: disabled || !complete, onClick: submitIfReady },
        sending ? "Saving…" : permission ? "Send decision" : operator ? "Send answer" : "Submit answer"
      );
      const cancelButton = creation?.pubkey === viewer ? h("button", { type: "button", disabled: sending, onClick: () => void cancel() }, "Cancel question") : null;
      const shortcuts = h("span", null, prompt.questions.length > 1 ? "Number keys pick · Tab changes question · Ctrl/⌘+Enter submits" : operator ? "Letter keys select · Ctrl/⌘+Enter sends" : "Number keys pick · Ctrl/⌘+Enter submits");
      return h(
        "article",
        {
          "data-el-choice": "",
          "data-operator-question": operator ? "open" : void 0,
          "aria-label": permission ? "Permission request" : `Question: ${active.header}`,
          onKeyDown,
          ref: cardRef
        },
        h("style", null, styles),
        operator && stateLines?.length ? h(Progress, { lines: stateLines }) : null,
        prompt.questions.length > 1 ? h(
          "div",
          { role: "tablist", "aria-label": "Questions", "data-segments": "", className: "el-choice-tabs" },
          prompt.questions.map((question, index) => h("button", {
            key: question.id,
            type: "button",
            role: "tab",
            id: `${promptControlId}-tab-${index}`,
            "aria-selected": index === activeIndex,
            "aria-controls": `${promptControlId}-panel`,
            tabIndex: index === activeIndex ? 0 : -1,
            disabled,
            onClick: () => goTo(index),
            "aria-label": `${question.header}${isValidQuestionAnswer(question, answerFor(question)) ? ", answered" : ""}`
          }, isValidQuestionAnswer(question, answerFor(question)) ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true }, h("path", { d: "m5 12 4 4L19 6" })) : null, question.header))
        ) : null,
        h(
          "section",
          {
            role: prompt.questions.length > 1 ? "tabpanel" : void 0,
            id: `${promptControlId}-panel`,
            "aria-labelledby": prompt.questions.length > 1 ? `${promptControlId}-tab-${activeIndex}` : void 0,
            "aria-label": prompt.questions.length === 1 ? active.header : void 0
          },
          operator && !inRound ? h("p", { className: "el-operator-status", role: "status" }, "Waiting for your answer") : null,
          operator ? h(QuestionSubject, { question: active }) : h("div", { className: "el-choice-title" }, icon ? h(icon) : null, active.question),
          h(AnswerChoices, {
            question: active,
            draft: activeDraft,
            disabled,
            lettered: Boolean(operator),
            onPick: pick,
            onChooseWritten: chooseWritten,
            onWrite: (text) => setDraft(active, { ...draftFor(active), otherSelected: true, otherText: text })
          })
        ),
        permission ? h(
          "details",
          null,
          h("summary", null, "Tool request"),
          h("p", null, permission.cwd),
          h("pre", null, permission.command ?? JSON.stringify(permission.toolCall, null, 2))
        ) : null,
        !canAnswer ? h("p", { role: "status" }, permission ? "Waiting for the agent's owner to decide." : "Connect to Buzz to answer.") : null,
        error ? h("p", { role: "alert" }, error) : null,
        h(
          "div",
          { className: "el-choice-actions" },
          operator ? submitButton : shortcuts,
          cancelButton,
          operator ? shortcuts : submitButton
        )
      );
    };
  }

  // shared/questions/buzz.js
  function deliveredEvent(event) {
    return event && (!event.delivery || event.delivery === "accepted" || event.delivery === "seen");
  }
  async function readConfirmed(session, filters) {
    if (session.readRemote) return session.readRemote(filters, { fresh: true });
    return (await session.read(filters, { fresh: true })).filter(deliveredEvent);
  }
  async function readPromptArtifact(session, channelId, rootId, d = null) {
    if (!d) {
      const events2 = await readConfirmed(session, [{
        kinds: [ARTIFACT_KIND],
        "#h": [channelId],
        "#type": [AGENT_PROMPT_TYPE],
        "#root": [rootId],
        artifact: "current",
        limit: 2
      }]);
      const ids = new Set(events2.map(parseArtifactRevision).filter((head2) => head2?.root === rootId && head2.h === channelId && head2.type === AGENT_PROMPT_TYPE && head2.op !== "delete").map((head2) => head2.d));
      if (ids.size > 1) throw new Error("This message has ambiguous prompt artifacts.");
      if (!ids.size) return { head: null, revisions: [] };
      [d] = ids;
    }
    const events = await readConfirmed(session, [
      { kinds: [ARTIFACT_KIND], "#h": [channelId], "#d": [d], artifact: "history", limit: 64 }
    ]);
    const revisions = events.map(parseArtifactRevision).filter((revision) => revision?.d === d && revision.type === AGENT_PROMPT_TYPE && revision.h === channelId);
    const head = selectArtifactHead(revisions, d);
    const artifact = { head: head?.root === rootId ? head : null, revisions };
    const creation = revisions.find((r) => r.op === "create" && r.root === rootId);
    const prompt = creation && parseAgentPrompt(creation.content, creation.pubkey);
    if (artifact.head && operatorOrigin(prompt)) {
      artifact.subscribeProgress = (listener) => watchOperatorProgress(session, creation, prompt.raw.operator.round, listener);
    }
    return artifact;
  }
  var progressViews = /* @__PURE__ */ new WeakMap();
  function watchOperatorProgress(session, creation, round, listener) {
    if (!session?.observe && !session?.readRemote && !session?.read) return;
    let views = progressViews.get(session);
    if (!views) progressViews.set(session, views = /* @__PURE__ */ new Map());
    const key = JSON.stringify([creation.h, creation.pubkey, creation.root, round]);
    let view = views.get(key);
    if (!view) {
      const filter = { kinds: [9], authors: [creation.pubkey], "#h": [creation.h], "#e": [creation.root], limit: 64 };
      const listeners = /* @__PURE__ */ new Set();
      view = { listeners, lines: [], stop: () => {
      } };
      views.set(key, view);
      const update = (events) => {
        const lines = events.map((e) => operatorStateLine(e, creation, round)).filter(Boolean).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
        if (lines.length === view.lines.length && lines.every((line, index) => line.id === view.lines[index].id)) return;
        view.lines = lines;
        for (const notify of listeners) notify(lines);
      };
      let stopped = false, timer, stopObservation;
      let retryMs = 1e3;
      async function follow() {
        let source;
        try {
          source = session.observe?.([filter]);
        } catch {
        }
        if (source) {
          const changed = () => {
            if (stopped) return;
            const snapshot = source.snapshot();
            if (snapshot.status === "restricted") return update([]);
            if (snapshot.status === "ready" || snapshot.status == null && snapshot.events?.length) update(snapshot.events ?? []);
          };
          const off = source.subscribe(changed);
          stopObservation = () => {
            off();
            source.dispose();
          };
          changed();
          if (!stopped) void Promise.resolve().then(() => !stopped && source.refresh()).catch(() => {
          });
          return;
        }
        try {
          const events = await readConfirmed(session, [filter]);
          if (!stopped) update(events);
        } catch {
        }
        if (!stopped) {
          timer = setTimeout(follow, retryMs);
          retryMs = Math.min(3e4, retryMs * 2);
        }
      }
      view.stop = () => {
        stopped = true;
        clearTimeout(timer);
        stopObservation?.();
      };
      void follow();
    }
    view.listeners.add(listener);
    listener(view.lines);
    return () => {
      if (!view.listeners.delete(listener)) return;
      if (!view.listeners.size) {
        views.delete(key);
        view.stop();
      }
    };
  }
  function waitForOutboxDelivery(outbox, send, timeoutMs = 12e3) {
    return new Promise((resolve, reject) => {
      let done = false;
      let id;
      const receipts = /* @__PURE__ */ new Set();
      const cleanups = [];
      const finish = (error) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        for (const stop of cleanups.splice(0)) stop();
        if (error) reject(error);
        else resolve(id);
      };
      const watch = (stop) => {
        if (done) stop();
        else cleanups.push(stop);
      };
      const check = () => {
        if (!id || done) return;
        if (receipts.has(id)) return finish();
        const item = outbox.snapshot().find((entry) => entry.event.id === id);
        if (!item) return;
        if (["accepted", "seen"].includes(item.delivery)) finish();
        else if (["failed", "unknown"].includes(item.delivery) || item.refused) {
          finish(Object.assign(
            new Error(item.error || "The relay could not confirm this event."),
            { delivery: item.refused ? "failed" : item.delivery }
          ));
        }
      };
      const timer = setTimeout(() => finish(new Error("Timed out while saving the shared answer.")), timeoutMs);
      try {
        watch(outbox.observeSend((event) => () => {
          receipts.add(event.id);
          check();
        }));
        watch(outbox.subscribe(check));
        id = send();
        check();
      } catch (error) {
        finish(error);
      }
    });
  }
  async function publishPromptArtifact(session, head, content, timeoutMs) {
    if (!head || !session.viewer) throw new Error("A connected Buzz identity is required.");
    if (!session.outbox.supports(ARTIFACT_KIND)) {
      throw new Error("This relay does not accept shared prompt artifacts.");
    }
    let id;
    try {
      return await waitForOutboxDelivery(session.outbox, () => {
        id = session.outbox.send({ kind: ARTIFACT_KIND, content, tags: buildArtifactUpdateTags(head) });
        return id;
      }, timeoutMs);
    } catch (cause) {
      if (id && !isArtifactConflict(cause)) {
        try {
          const events = await readConfirmed(session, [
            { ids: [id], kinds: [ARTIFACT_KIND], "#h": [head.h], limit: 1 }
          ]);
          const recorded = events.map(parseArtifactRevision).find((revision) => revision?.id === id && revision.pubkey === session.viewer && revision.content === content && revision.d === head.d && revision.h === head.h && revision.root === head.root && revision.prev === head.id && revision.type === head.type && revision.op === "update");
          if (recorded) return id;
        } catch {
        }
      }
      throw cause;
    }
  }
  function operatorStateLine(event, creation, round) {
    if (!deliveredEvent(event) || event.kind !== 9 || event.pubkey !== creation.pubkey || !Array.isArray(event.tags) || typeof event.content !== "string") return null;
    const tagged = (name, value, mark) => {
      const matches = event.tags.filter((t) => t[0] === name && (mark === void 0 || t[3] === mark));
      return matches.length === 1 && matches[0][1] === value;
    };
    if (!tagged("h", creation.h) || !tagged("e", round, "root") || !tagged("e", creation.root, "reply")) return null;
    const content = event.content.trimEnd();
    const closed = /\n<!-- enrichlayer\.ask\.closed ([0-9a-f]{64}) -->$/.exec(content);
    if (closed && closed[1] !== creation.root) return null;
    const body = closed ? content.slice(0, closed.index).trimEnd() : content;
    const match = /\n<!-- enrichlayer\.ask\.state ([0-9a-f]{64}) (answered|passed-on|not-passed-on|done|blocked|withdrawn|expired) -->\s*$/.exec(body);
    if (!match || match[1] !== creation.root) return null;
    const text = body.slice(0, match.index).trim();
    if (!text) return null;
    const line = { id: event.id, state: match[2], text, at: event.created_at };
    if (line.state === "answered") {
      const receipts = event.tags.filter((tag) => tag[0] === "operator-session-receipt");
      if (receipts.length === 1 && receipts[0].length === 2 && /^[0-9a-f]{64}$/.test(receipts[0][1])) {
        line.sessionReceipt = receipts[0][1];
      }
    }
    return line;
  }
  return __toCommonJS(index_exports);
})();
// END generated shared/questions

// Preserve the Coding plugin's public helpers for existing clients.
export const { buildAnsweredContent, buildArtifactUpdateTags, isArtifactConflict, isValidQuestionAnswer,
  parseAgentPrompt, parseArtifactRevision, parseOperatorRound, parsePermissionRequest, resolvedOperatorUpdate,
  resolvePermissionRevision, selectArtifactHead, publishPromptArtifact, readPromptArtifact, waitForOutboxDelivery } = QuestionControls;
const { AGENT_PROMPT_TYPE, ARTIFACT_KIND, UUID, boundedText, deliveredEvent, operatorOrigin, readConfirmed, resolvedArtifactPrompt, singleArtifactTag } = QuestionControls;

const promptChannels = new WeakMap();
const choiceThreads = new WeakMap();
const CODING_ANSWER_TYPE = "enrichlayer.coding_answer";
const choiceArtifactTypes = [AGENT_PROMPT_TYPE, CODING_ANSWER_TYPE];
const emptyThreadEvents = Object.freeze([]);

function watchChoiceThread(session, channelId, root, listener) {
  return watchChoiceEvents(session, JSON.stringify([channelId, root]),
    { kinds: [9], "#h": [channelId], "#e": [root], limit: 200 }, listener);
}

// A long thread pages a question and its state lines out of the 200-event
// read. State lines reply to the question's own event, so one small read by
// that event and the question's signer still finds them. Shared per question.
function watchAskStates(session, channelId, questionId, author, listener) {
  return watchChoiceEvents(session, JSON.stringify([channelId, "states", questionId, author]),
    { kinds: [9], "#h": [channelId], "#e": [questionId], authors: [author], limit: 16 }, listener);
}

function watchChoiceEvents(session, key, filter, listener) {
  let threads = choiceThreads.get(session);
  if (!threads) choiceThreads.set(session, threads = new Map());
  let entry = threads.get(key);
  if (!entry) {
    const view = session.observe([filter]);
    entry = { view, users: 0 };
    threads.set(key, entry);
    void view.refresh();
  }
  entry.users++;
  const update = () => listener(entry.view.snapshot().events);
  const off = entry.view.subscribe(update);
  update();
  return () => {
    off();
    if (!--entry.users) {
      threads.delete(key);
      entry.view.dispose();
    }
  };
}

const loadingPrompts = { status: "loading", anchors: new Map() };

function watchPromptChannel(session, channelId, listener, bounded = false) {
  // Message accessories mount once per visible row, including replies. Share
  // the stock channel subscription and release it when its last row retires.
  let channels = promptChannels.get(session);
  if (!channels) promptChannels.set(session, channels = new Map());
  const cacheKey = bounded ? JSON.stringify([channelId, "index"]) : channelId;
  let entry = channels.get(cacheKey);
  if (!entry) {
    entry = { listeners: new Set(), state: loadingPrompts, stop: null };
    channels.set(cacheKey, entry);
  }
  entry.listeners.add(listener);
  listener(entry.state);
  if (!entry.stop) {
    const filter = { kinds: [ARTIFACT_KIND], "#h": [channelId], "#type": choiceArtifactTypes, artifact: "current" };
    let active = true;
    let readVersion = 0;
    let stopFollow;
    let stopView;
    let view;
    const update = (events, status, message) => {
      if (!active) return;
      const anchors = new Map();
      const seen = new Set();
      for (const event of events) {
        const head = deliveredEvent(event) && parseArtifactRevision(event);
        if (!head?.root || head.h !== channelId || !choiceArtifactTypes.includes(head.type) ||
          head.op === "delete" || seen.has(head.d)) continue;
        seen.add(head.d);
        if (!anchors.has(head.root)) anchors.set(head.root, []);
        anchors.get(head.root).push(head.type === AGENT_PROMPT_TYPE ? head : { ...head, event });
      }
      entry.state = { status, anchors, message };
      for (const notify of entry.listeners) notify(entry.state);
    };
    const readCurrent = async () => {
      const version = ++readVersion;
      try {
        const events = [];
        for (let offset = 0; ; offset += 200) {
          const page = await readConfirmed(session, [{ ...filter, limit: 200, offset }]);
          if (!active || version !== readVersion) return;
          events.push(...page);
          if (page.length < 200) break;
          // The session index never scans a whole legacy channel to prove an answer is absent.
          if (bounded) return update([], "limited");
        }
        update(events, "ready");
      } catch (cause) {
        if (version === readVersion) update([], "error", cause instanceof Error ? cause.message : String(cause));
      }
    };
    const useFallback = () => {
      if (stopFollow) return;
      // follow can replay while it is being attached. Start the catch-up
      // after attaching so a newer live head invalidates any stale read.
      stopFollow = session.artifacts?.follow?.([channelId], (events) => {
        if (events.some((event) => event.kind === ARTIFACT_KIND &&
          event.tags.some(([name, value]) => name === "type" && choiceArtifactTypes.includes(value)))) void readCurrent();
      }, () => {
        ++readVersion;
        update([], "restricted");
      }) ?? (() => {});
      void readCurrent();
    };
    entry.stop = () => {
      active = false;
      stopFollow?.();
      stopView?.();
      view?.dispose();
    };
    try { view = session.artifacts?.sync?.(filter); } catch { /* Use the finite reader if the host is at its view limit. */ }
    if (view) {
      const changed = () => {
        const snap = view.snapshot();
        if (snap.status === "unsupported") return useFallback();
        if (snap.status === "restricted") return update([], "restricted");
        if (snap.status === "error") return update([], "error", snap.error);
        update(snap.events, snap.status === "loading" ? "loading" : "ready");
      };
      stopView = view.subscribe(changed);
      changed();
    } else useFallback();
  }
  return () => {
    entry.listeners.delete(listener);
    if (!entry.listeners.size) {
      entry.stop();
      channels.delete(cacheKey);
    }
  };
}

function messageSession(relay) {
  const React = relay.react;
  return React.useSyncExternalStore(
    relay.service.subscribe,
    relay.service.snapshot,
    relay.service.snapshot,
  );
}

const CHOICE_CSS = QuestionControls.questionCardStyles + `
[data-el-choice] .el-choice-options { display: flex; width: fit-content; max-width: 100%; flex-wrap: wrap; align-items: stretch; gap: 2px; margin-top: 12px; padding: 2px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 8px; background: var(--neutral-1); }
[data-el-choice] .el-choice-options button { border: 0; border-radius: 4px; max-width: 100%; overflow-wrap: anywhere; font-size: .8125rem; padding-inline: 10px; }
[data-el-choice] .el-choice-options button:not([data-selected="true"]) { background: transparent; }
[data-el-choice] .el-choice-options button:hover:not(:disabled):not([data-selected="true"]) { background: var(--neutral-4); }
[data-el-choice] .el-choice-options button:focus-visible { z-index: 1; outline-offset: 0; }
.el-work-plan { min-width:0; max-width:100%; color:var(--neutral-12); font:inherit; }
.el-work-plan summary { padding:6px 2px; cursor:pointer; overflow-wrap:anywhere; }
.el-work-plan summary:focus-visible { outline:2px solid var(--border-focus); }
.el-work-plan-current { display:block; margin-inline-start:1rem; color:var(--neutral-11); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.el-work-plan-steps { padding-inline-start:1.5rem; margin:2px 0 8px; max-height:min(28vh,13rem); overflow:auto; }
.el-work-plan-steps li { padding:3px 0; overflow-wrap:anywhere; }
.el-work-plan-steps small { margin-inline-start:.6rem; color:var(--neutral-11); }
.el-work-plan-steps li[data-state=in_progress] { font-weight:600; }
.el-work-plan-steps > li > details { margin:0; }
.el-work-plan-steps > li > details > p { margin:2px 0 4px; color:var(--neutral-11); font-weight:400; }
.el-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.el-work-details[data-el-choice] { box-sizing:border-box; width:100%; max-width:none; height:100%; min-height:0; padding:12px 16px; overflow:auto; container-type:inline-size; }
.el-work-details .el-choice-tabs { width:fit-content; margin-bottom:12px; }
.el-work-details .el-choice-tabs button[aria-pressed=true] { background:var(--affordance-selected); color:var(--text-standard); font-weight:600; box-shadow:inset 0 -2px var(--border-prominent); }
.el-work-details .el-work-plan { color:var(--text-standard); }
.el-work-now { margin:0 0 14px; }
.el-work-now h2 { margin:0 0 6px; font-size:1rem; font-weight:600; line-height:1.35; max-width:65ch; overflow-wrap:anywhere; text-wrap:balance; }
.el-work-now p { margin:0; font-size:.875rem; color:var(--neutral-11); }
.el-work-now .el-work-progress strong { color:var(--text-standard); font-weight:600; font-variant-numeric:tabular-nums; }
.el-work-now progress { display:block; width:100%; height:4px; margin:8px 0; border:0; background:var(--neutral-4); appearance:none; }
.el-work-now progress::-webkit-progress-bar { background:var(--neutral-4); }
.el-work-now progress::-webkit-progress-value { background:var(--accent-9, var(--border-prominent)); }
.el-work-now progress::-moz-progress-bar { background:var(--accent-9, var(--border-prominent)); }
.el-work-now .el-work-focus { color:var(--text-standard); overflow-wrap:anywhere; }
.el-work-now .el-work-focus span { font-weight:600; }
.el-work-details .el-work-plan-steps { max-height:none; margin:0; padding:0; list-style:none; }
.el-work-details .el-work-plan-steps > li { display:block; padding:10px 0; border-bottom:1px solid var(--border); font-size:.875rem; font-weight:400; line-height:1.45; }
.el-work-details .el-step-head { display:grid; grid-template-columns:1.5rem minmax(0,1fr) auto; align-items:baseline; gap:8px; }
.el-work-details .el-step-n { color:var(--neutral-11); font-variant-numeric:tabular-nums; text-align:end; }
.el-work-details .el-step-title { overflow-wrap:anywhere; }
.el-work-details .el-step-badge { padding:1px 6px; border:1px solid var(--border); font-size:.75rem; line-height:1.4; color:var(--neutral-11); white-space:nowrap; }
.el-work-details li[data-state=in_progress] .el-step-title { font-weight:600; }
.el-work-details li[data-state=in_progress] .el-step-badge { border-color:var(--border-prominent); color:var(--text-standard); font-weight:600; }
.el-work-details li:is([data-state=done],[data-state=skipped]) .el-step-title { color:var(--neutral-11); }
.el-work-details li[data-state=blocked] .el-step-badge { border-color:var(--text-danger, var(--border-prominent)); color:var(--text-danger, var(--text-standard)); font-weight:600; }
.el-step-link { color:var(--accent-11); font:inherit; background:transparent; border:none; padding:0; text-decoration:underline; text-underline-offset:.16em; cursor:pointer; }
.el-work-details :is(.el-step-blocker,.el-step-wait,.el-step-detail,.el-step-issue) { margin:0; font-size:.875rem; color:var(--text-standard); }
.el-work-details :is(.el-step-wait,.el-step-issue) > span:first-child { color:var(--neutral-11); }
.el-work-details .el-step-blocker > span:first-child, .el-work-details .el-step-wait[data-overdue] > span:first-child { color:var(--text-danger, var(--text-standard)); font-weight:600; }
.el-work-details .el-step-key { font-variant-numeric:tabular-nums; white-space:nowrap; }
.el-work-details .el-step-results { margin:0; padding:0; list-style:none; display:grid; gap:2px; font-size:.875rem; }
.el-work-details .el-step-results a { color:var(--text-standard); text-decoration:underline; text-underline-offset:2px; overflow-wrap:anywhere; }
.el-work-now .el-work-focus[data-blocked] span { color:var(--text-danger, var(--text-standard)); }
.el-work-plan-steps li[data-state=blocked] small { color:var(--text-danger, var(--neutral-11)); }
.el-work-details .el-step-body { margin:6px 0 0 calc(1.5rem + 8px); display:grid; gap:6px; font-weight:400; }
.el-work-details .el-step-criterion { margin:0; font-size:.875rem; color:var(--text-standard); }
.el-work-details .el-step-criterion > span { display:block; color:var(--neutral-11); }
.el-work-details .el-step-evidence { display:flex; flex-wrap:wrap; gap:6px; }
.el-work-details .el-step-evidence button { margin:0; padding:2px 8px; overflow-wrap:anywhere; }
.el-work-details .el-step-question > [data-el-choice] { margin:0; }
.el-work-details .el-step-question-link { display:inline-block; margin-top:4px; font-size:.8125rem; color:var(--text-standard); text-decoration:underline; text-underline-offset:2px; }
.el-work-details details.el-step-fold { margin:0; color:inherit; font-size:inherit; }
.el-work-details details.el-step-fold > summary { width:auto; padding:0; cursor:pointer; list-style:none; }
.el-work-details details.el-step-fold > summary::-webkit-details-marker { display:none; }
.el-work-details details.el-step-fold > summary .el-step-badge::after { content:" ▸" / ""; }
.el-work-details details.el-step-fold[open] > summary .el-step-badge::after { content:" ▾" / ""; }
.el-work-details details.el-step-fold > summary:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
.el-work-details figure { display:grid; gap:8px; min-width:0; margin:12px 0; }
.el-work-details figure figcaption, .el-work-details .el-work-thread-name { font-size:.9375rem; font-weight:600; overflow-wrap:anywhere; }
.el-work-details .el-evidence-filename { display:block; font-weight:400; color:var(--neutral-11); }
.el-work-details .el-evidence-actions { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px; }
.el-work-details :is(img,video) { display:block; width:100%; max-height:min(48vh,28rem); object-fit:contain; object-position:left center; background:var(--neutral-2); }
.el-work-details :is(img,video):dir(rtl) { object-position:right center; }
.el-work-details select { max-width:100%; font:inherit; }
.el-evidence-filter { display:none; }
.el-step-source { display:flex; align-items:baseline; flex-wrap:wrap; gap:8px; margin:0 0 12px; }
@container (max-width:32rem) {
  .el-work-details .el-evidence-categories { display:none; }
  .el-work-details .el-evidence-filter { display:grid; gap:4px; margin-bottom:12px; }
}
.el-evidence-categories { display:flex; flex-wrap:wrap; align-items:center; gap:4px; margin:0 0 12px; }
.el-work-details .el-evidence-categories button { border:0; padding-inline:9px; background:transparent; color:var(--text-subtle); }
.el-work-details .el-evidence-categories button[aria-pressed=true] { background:var(--affordance-selected); color:var(--text-standard); box-shadow:inset 0 -2px var(--border-prominent); }
.el-work-details .el-evidence-picker { display:grid; gap:4px; font-size:.8125rem; }
.el-work-details .el-evidence-picker select, .el-work-details audio { width:100%; }
.el-work-details .el-capture-discussion { margin-block-start:8px; }
.el-capture-discussion button + button { margin-inline-start:6px; }
.el-work-details .el-evidence-link { display:inline-block; padding-block:8px; color:var(--text-standard); text-decoration:underline; }
.el-work-details figcaption { margin-block:6px; color:var(--neutral-11); font-size:.8125rem; }
.el-operator-questions { margin:8px 0 20px; }
.el-operator-questions h2 { margin:0 0 6px; font-size:.9375rem; font-weight:600; }
.el-operator-questions ul { list-style:none; padding:0; margin:0; }
.el-operator-questions a { display:grid; grid-template-columns:1rem minmax(0,1fr) 1em; align-items:start; gap:10px; min-height:44px; box-sizing:border-box; padding:9px 2px; border-bottom:1px solid var(--border); color:var(--text-standard); text-decoration:none; line-height:1.4; }
.el-operator-questions a:hover .el-question-label, .el-operator-questions a:focus-visible .el-question-label { text-decoration:underline; }
.el-operator-questions a:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
.el-question-check { box-sizing:border-box; display:grid; place-items:center; width:1rem; height:1rem; margin-top:2px; border:1px solid var(--border-prominent,currentColor); font-size:.75rem; }
.el-question-check[data-complete=true] { background:var(--affordance-selected); }
.el-operator-questions a small { display:block; margin-top:2px; color:var(--text-subtle); }
@media(pointer:coarse){ .el-work-plan summary { min-height:44px; box-sizing:border-box; } }
[data-el-choice] .el-choice-options button[data-intent=allow] { color:var(--accent-11); }
[data-el-choice] .el-choice-options button[data-intent=deny] { color:var(--red-11,#e99aaa); }
[data-el-choice] .el-choice-options button[data-selected=true] { background:var(--accent-9); color:var(--accent-contrast); }
[data-el-choice] .el-choice-other-field { display:grid; gap:6px; margin-top:12px; font-size:.875rem; font-weight:500; }
[data-el-choice] .el-choice-other-field textarea { margin-top:0; font-weight:400; }
[data-el-choice] .el-choice-again { border-color:transparent; background:transparent; color:var(--accent-11); }
.el-operator-shortcut { display:flex; flex-wrap:wrap; align-items:center; gap:0 14px; padding-inline-start:10px; border-inline-start:3px solid var(--border-focus,var(--accent-9)); }
.el-operator-index { display:grid; gap:2px; min-width:0; }
.el-operator-index strong { font-size:1rem; font-weight:600; color:var(--neutral-12); }
.el-operator-index-line { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 12px; overflow-wrap:anywhere; }
.el-operator-index details { color:var(--neutral-11); }
.el-operator-index ol { margin:0; padding-inline-start:1.5rem; }
.el-operator-index summary { cursor:pointer; }
.el-operator-index a, .el-operator-shortcut a { display:inline-flex; align-items:center; min-height:44px; color:var(--accent-11); text-decoration:underline; }
[data-operator-round] { min-width:0; }
[data-operator-round] > strong { display:block; font-size:.9375rem; }
[data-el-choice] .el-choice-badge { display:block; color:var(--neutral-11); font-size:.75rem; font-weight:600; }
[data-el-choice] .el-choice-badge[data-state=open] { color:var(--accent-11); }
[data-el-choice] .el-choice-body { margin:6px 0 0; max-width:65ch; color:var(--neutral-11); font-size:.875rem; white-space:pre-wrap; }
[data-el-choice] .el-choice-letter { margin-inline-end:8px; font-weight:700; }
[data-el-choice] .el-choice-recommended { margin-inline-start:8px; font-size:.75rem; font-weight:400; }
[data-el-choice] .el-choice-states { display:grid; gap:4px; margin:12px 0 0; padding:0; list-style:none; font-size:.8125rem; color:var(--neutral-11); }
[data-el-choice] .el-choice-states li:last-child { color:var(--neutral-12); }
[data-el-choice] .el-choice-round { display:grid; gap:12px; margin:12px 0 0; padding:0; list-style:none; }
[data-el-choice] .el-choice-round > li { padding-top:12px; border-top:1px solid var(--border, var(--neutral-6)); }
[data-el-choice] .el-prompt-suggestions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; min-width:0; margin:0 0 8px; padding:0; border:0; }
[data-el-choice] .el-prompt-suggestions > span { color:var(--neutral-11); font-size:.75rem; }
[data-el-choice] .el-prompt-suggestions button { max-width:100%; white-space:normal; overflow-wrap:anywhere; }
`;

// A question and its answers are ordinary signed messages. The relay keeps
// them across runner restarts, and a button reply mentions the asking agent.
function inCodingThread(event, channel, root) {
  if (event?.kind !== 9 || !Array.isArray(event.tags) || !HEX_64.test(event.id) ||
      !HEX_64.test(event.pubkey) || !Number.isSafeInteger(event.created_at)) return false;
  const channels = event.tags.filter(([name]) => name === "h");
  const roots = event.tags.filter(([name, , , marker]) => name === "e" && marker === "root");
  const replies = event.tags.filter(([name, , , marker]) => name === "e" && marker === "reply");
  return channels.length === 1 && channels[0][1] === channel &&
    replies.length === 1 && HEX_64.test(replies[0][1]) && roots.length <= 1 &&
    (roots[0]?.[1] ?? replies[0][1]) === root;
}

export function codingAnswerFromEvent(event, anchor, prompt) {
  if (!anchor || !Array.isArray(anchor.tags) || !prompt) return null;
  const channel = singleArtifactTag(anchor, "h");
  const root = anchor.tags.find(tag => tag[0] === "e" && tag[3] === "root")?.[1] ??
    anchor.tags.find(tag => tag[0] === "e" && tag[3] === "reply")?.[1];
  if (!inCodingThread(anchor, channel, root) || !inCodingThread(event, channel, root) ||
      event.pubkey === anchor.pubkey || event.created_at < anchor.created_at) return null;
  const response = parseChoiceResponse(event.content);
  if (!response || response.promptId !== prompt.id) return null;
  const option = prompt.options.find(candidate => candidate.id === response.answer);
  const other = prompt.allowOther && response.answer.startsWith("other:") &&
    boundedText(response.answer.slice(6), 4000);
  if (!option && !other) return null;
  return { state: "answered", questionEvent: anchor.id, answerEvent: event.id,
    respondent: event.pubkey, answer: option?.label ?? other };
}


export function acceptedCodingAnswerId(event, anchor) {
  const revision = parseArtifactRevision(event);
  if (!anchor || !Array.isArray(anchor.tags) || !revision || revision.type !== CODING_ANSWER_TYPE || revision.op !== "create" ||
      revision.pubkey !== anchor.pubkey || revision.root !== anchor.id ||
      revision.h !== singleArtifactTag(anchor, "h") || revision.d !== parseChoice(anchor.content)?.id) return null;
  try {
    const content = JSON.parse(revision.content);
    return content?.version === 1 && HEX_64.test(content.answerEvent ?? "") ? content.answerEvent : null;
  } catch { return null; }
}

async function recordedCodingAnswer(client, channel, anchor, prompt) {
  const receipts = await client.query([{ kinds: [ARTIFACT_KIND], "#h": [channel], "#d": [prompt.id],
    authors: [anchor.pubkey], artifact: "history", consistency: "strong", limit: 64 }]);
  const id = receipts.map(event => acceptedCodingAnswerId(event, anchor)).find(Boolean);
  if (!id) return null;
  const [event] = await client.query([{ kinds: [9], ids: [id], "#h": [channel], consistency: "strong", limit: 1 }]);
  const answer = event?.id === id && codingAnswerFromEvent(event, anchor, prompt);
  if (!answer) throw new Error("The recorded coding answer could not be verified in this thread.");
  return answer;
}

async function* codingThreadPages(client, filter) {
  let cursor = {};
  while (true) {
    client.signal?.throwIfAborted();
    const rows = await client.query([{ ...filter, ...cursor, consistency: "strong", limit: 200 }]);
    yield rows;
    if (rows.length < 200) return;
    const last = rows.at(-1);
    if (last.id === cursor.before_id || !HEX_64.test(last.id)) throw new Error("The Buzz thread read did not advance.");
    cursor = { until: last.created_at, before_id: last.id };
  }
}

async function settleCodingAnswer(client, filter, anchor, prompt) {
  const channel = filter["#h"][0];
  const recorded = await recordedCodingAnswer(client, channel, anchor, prompt);
  if (recorded) return recorded;
  let first;
  // The earliest eligible event across all pages, including timestamp ties.
  for await (const rows of codingThreadPages(client, { ...filter, since: anchor.created_at })) {
    for (const event of rows) {
      const answer = codingAnswerFromEvent(event, anchor, prompt);
      if (answer && (!first || event.created_at < first.event.created_at ||
          (event.created_at === first.event.created_at && event.id < first.event.id))) first = { event, answer };
    }
  }
  if (!first) return null;
  client.signal?.throwIfAborted();
  try {
    // Relay admits one create per artifact ID. Later or backdated replies
    // cannot replace it, and two running reads converge on that same create.
    const receipt = await client.publish({ kind: ARTIFACT_KIND,
      tags: [["ar", "1"], ["d", prompt.id], ["h", channel], ["type", CODING_ANSWER_TYPE],
        ["title", "Coding answer"], ["op", "create"], ["root", anchor.id]],
      content: JSON.stringify({ version: 1, answerEvent: first.event.id }) });
    if (acceptedCodingAnswerId(receipt, anchor) === first.event.id) return first.answer;
    throw new Error("The accepted-answer receipt did not match the coding question.");
  } catch (error) {
    client.signal?.throwIfAborted();
    const winner = await recordedCodingAnswer(client, channel, anchor, prompt);
    if (winner) return winner;
    throw error;
  }
}

function questionForTool(args, id) {
  if (typeof args.key !== "string" || !ID.test(args.key) ||
      typeof args.question !== "string" || !Array.isArray(args.options) || args.options.length < 1 || args.options.length > 8 ||
      (args.allowOther !== undefined && typeof args.allowOther !== "boolean") ||
      (args.answerEvent !== undefined && !HEX_64.test(args.answerEvent)) ||
      !args.options.every(label => typeof label === "string" && label.trim() && label.trim().length <= 80) ||
      new Set(args.options.map(label => label.trim())).size !== args.options.length) {
    throw new Error("Give the question a unique key and distinct, nonempty option labels.");
  }
  return { id, kind: "question", title: args.question.trim(), multiple: false,
    allowOther: args.allowOther === true,
    options: args.options.map((label, i) => ({ id: `option${i + 1}`, label: label.trim() })) };
}

async function codingThreadScope(client, { channel, root, topLevel, wholeChannel, session }, key) {
  if (!channel || !HEX_64.test(root ?? "") || topLevel || wholeChannel) {
    throw new Error("Use a coding session bound to one Buzz thread.");
  }
  if (session) {
    if (!session.router || !session.sessionKey) throw new Error("The host supplied an incomplete coding-session binding.");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([session.router, session.sessionKey])));
    key += ":" + Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  }
  return { channel, root, key, filter: { kinds: [9], "#h": [channel], "#e": [root] },
    lock: JSON.stringify([client.key, client.pubkey, channel, root, key]) };
}

async function findCodingAnchor(client, { channel, root, key, filter }) {
  // The HTTP relay applies kind-9 #d after the SQL limit. Page the indexed
  // thread/author set so an older anchor is still found after a restart.
  const anchors = [];
  for await (const rows of codingThreadPages(client, { ...filter, authors: [client.pubkey] })) {
    anchors.push(...rows.filter(event => inCodingThread(event, channel, root) &&
      event.pubkey === client.pubkey && event.tags.some(([name, value]) => name === "d" && value === key)));
    if (anchors.length > 1) throw new Error("This key has conflicting posts in the thread.");
  }
  return anchors[0];
}

async function serializeCodingWrite(locks, key, action) {
  const operation = (locks.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
  locks.set(key, operation);
  try { return await operation; }
  finally { if (locks.get(key) === operation) locks.delete(key); }
}

async function codingQuestion(client, context, args, locks) {
  const draft = questionForTool(args, crypto.randomUUID());
  const content = choiceContent(draft);
  const scope = await codingThreadScope(client, context, `coding-question:${args.key}`);
  const { channel, root, key, filter } = scope;
  // Only serialize lookup and publication, never the wait for human input.
  const { prompt, anchor } = await serializeCodingWrite(locks, scope.lock, async () => {
    const existing = await findCodingAnchor(client, scope);
    if (existing) {
      const prompt = parseChoice(existing.content);
      if (!prompt || choiceContent({ ...draft, id: prompt.id }) !== existing.content) {
        throw new Error("This key belongs to a different question. Give the new question its own key.");
      }
      return { prompt, anchor: existing };
    }
    client.signal?.throwIfAborted();
    const anchor = await client.publish({ kind: 9, content,
      tags: [["h", channel], ["e", root, "", "reply"], ["d", key]] });
    if (!inCodingThread(anchor, channel, root) || anchor.pubkey !== client.pubkey || anchor.content !== content) {
      throw new Error("The question publication receipt did not match this agent and thread.");
    }
    return { prompt: draft, anchor };
  });
  const deadline = Date.now() + 30_000;
  do {
    client.signal?.throwIfAborted();
    const answer = await settleCodingAnswer(client, filter, anchor, prompt);
    client.signal?.throwIfAborted();
    if (answer) return JSON.stringify(answer);
    if (args.answerEvent || Date.now() >= deadline) break;
    await new Promise(resolve => {
      const done = () => {
        clearTimeout(timer);
        client.signal?.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, 2000);
      client.signal?.addEventListener("abort", done, { once: true });
      if (client.signal?.aborted) done();
    });
  } while (true);
  return JSON.stringify({ state: "pending", questionEvent: anchor.id, prompt: prompt.id,
    next: "Wait for a thread reply. Call again with the same key and choices to read the answer." });
}

const PLAN_TAG = "enrichlayer.work-plan.v1";
const PLAN_PREFIX = "**Work plan**\n\n";
const PLAN_SUFFIX = "\n\n<!-- " + PLAN_TAG + " -->";
// Step states follow the task dashboard's model (todo, doing, done, blocked, skipped) under this format's names.
// Blocked and skipped steps keep an open checkbox and a visible marker, so older readers still show them as steps.
const PLAN_STATES = { pending: "- [ ] ", in_progress: "- [ ] **In progress** — ", blocked: "- [ ] **Blocked** — ",
  skipped: "- [ ] **Skipped** — ", done: "- [x] " };
const PLAN_MATCH_ORDER = ["in_progress", "blocked", "skipped", "done", "pending"];
const PLAN_MARKERS = ["**In progress** — ", "**Blocked** — ", "**Skipped** — "];
const PLAN_ISSUE = /^[A-Z][A-Z0-9]{0,9}-[1-9][0-9]{0,8}$/;
const PLAN_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/;

function validPlanText(text) {
  return typeof text === "string" && text.trim() === text && text.length >= 1 && text.length <= 240 &&
    !/[\u0000-\u001f\u007f\u2028\u2029]/u.test(text) && !text.includes("<!--") &&
    !PLAN_MARKERS.some((marker) => text.startsWith(marker));
}
function planOptionalText(value, message) {
  if (value === undefined) return undefined;
  if (!validPlanText(value)) throw new Error(message);
  return value;
}
function planIssue(value) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !PLAN_ISSUE.test(value)) throw new Error("Name an issue by its key, such as ABC-123.");
  return value;
}
function planTime(value, message) {
  if (value === undefined) return undefined;
  const time = typeof value === "string" && PLAN_TIME.test(value) ? Date.parse(value) : NaN;
  if (!Number.isFinite(time)) throw new Error(message);
  // Date.parse rolls impossible values (February 30, 24:00) into the next day; written and parsed wall times must agree.
  const zone = value.match(/(?:Z|([+-])(\d\d):(\d\d))$/);
  const offset = zone[1] ? (zone[1] === "-" ? -1 : 1) * (Number(zone[2]) * 60 + Number(zone[3])) : 0;
  if (new Date(time + offset * 60_000).toISOString().slice(0, 16) !== value.slice(0, 16)) throw new Error(message);
  return new Date(time).toISOString();
}
function planUrl(value) {
  if (value === undefined) return undefined;
  let url;
  try { url = new URL(value); } catch { url = null; }
  if (typeof value !== "string" || value.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(value) ||
      url?.protocol !== "https:" || url.username || url.password) {
    throw new Error("A result link must be an https URL of up to 2,048 characters.");
  }
  return value;
}
function compact(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}

const PLAN_DETAILS = "\n\n<!-- enrichlayer.work-plan.steps.v1 ";
const PLAN_EVIDENCE_KINDS = ["image", "video", "audio", "file", "review"];

function planStepDetails(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Step details must be an object.");
  const details = {};
  if (item.criterion !== undefined) {
    if (!validPlanText(item.criterion)) throw new Error("Give a single-line completion criterion of up to 240 characters.");
    details.criterion = item.criterion;
  }
  if (item.questionEvent !== undefined) {
    if (typeof item.questionEvent !== "string" || !HEX_64.test(item.questionEvent)) throw new Error("Use the exact coding_ask_question question event ID.");
    details.questionEvent = item.questionEvent;
  }
  if (item.evidence !== undefined) {
    if (!Array.isArray(item.evidence) || item.evidence.length > 8) throw new Error("Give up to eight evidence references per step.");
    details.evidence = item.evidence.map((ref) => {
      if (!ref || typeof ref.messageId !== "string" || !HEX_64.test(ref.messageId) || !PLAN_EVIDENCE_KINDS.includes(ref.kind) ||
          typeof ref.url !== "string" || !ref.url.length || ref.url.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(ref.url) ||
          (ref.label !== undefined && !validPlanText(ref.label))) throw new Error("Evidence needs its exact message ID, kind and URL, with an optional short label.");
      return { messageId: ref.messageId, kind: ref.kind, url: ref.url, ...(ref.label ? { label: ref.label } : {}) };
    });
  }
  const detail = planOptionalText(item.detail, "Give a single-line step detail of up to 240 characters.");
  if (detail) details.detail = detail;
  const issue = planIssue(item.issue);
  if (issue) details.issue = issue;
  if (item.blocker !== undefined) {
    const blocker = item.blocker;
    if (!blocker || typeof blocker !== "object" || Array.isArray(blocker) || !validPlanText(blocker.what)) {
      throw new Error("A blocker needs a single-line description of what blocks the step.");
    }
    details.blocker = compact({ what: blocker.what, note: planOptionalText(blocker.note, "Keep a blocker note to one line of up to 240 characters."),
      issue: planIssue(blocker.issue), since: planTime(blocker.since, "The blocker's start time is malformed.") });
  }
  if (item.waits !== undefined) {
    if (!Array.isArray(item.waits) || item.waits.length > 4) throw new Error("Give up to four waits per step.");
    details.waits = item.waits.map((wait) => {
      if (!wait || typeof wait !== "object" || Array.isArray(wait) || !validPlanText(wait.what)) {
        throw new Error("A wait needs a single-line description of what the step waits on.");
      }
      return compact({ what: wait.what, until: planTime(wait.until, "Give a wait's until as an ISO 8601 time with a time zone."),
        note: planOptionalText(wait.note, "Keep a wait note to one line of up to 240 characters."), issue: planIssue(wait.issue),
        since: planTime(wait.since, "The wait's start time is malformed.") });
    });
  }
  if (item.results !== undefined) {
    if (!Array.isArray(item.results) || item.results.length > 8) throw new Error("Give up to eight results per step.");
    details.results = item.results.map((result) => {
      if (!result || typeof result !== "object" || Array.isArray(result) || !validPlanText(result.title)) {
        throw new Error("A result needs a single-line title.");
      }
      return compact({ title: result.title, url: planUrl(result.url),
        note: planOptionalText(result.note, "Keep a result note to one line of up to 240 characters.") });
    });
  }
  return details;
}

// A later format may loosen a newer field; drop fields this version cannot read rather than the whole plan.
function footerDetails(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return planStepDetails(entry);
  const { criterion, questionEvent, evidence, ...newer } = entry;
  const details = planStepDetails({ criterion, questionEvent, evidence });
  for (const [key, value] of Object.entries(newer)) {
    if (!["detail", "issue", "blocker", "waits", "results"].includes(key)) continue;
    try { Object.assign(details, planStepDetails({ [key]: value })); } catch {}
  }
  return details;
}

export function parseCodingPlan(content) {
  if (typeof content !== "string" || !content.startsWith(PLAN_PREFIX) || !content.endsWith(PLAN_SUFFIX)) return null;
  if (content.length > 64_000) return null;
  const body = content.slice(PLAN_PREFIX.length, -PLAN_SUFFIX.length);
  const at = body.indexOf(PLAN_DETAILS);
  const lines = (at < 0 ? body : body.slice(0, at)).split("\n");
  if (lines.length > 32) return null;
  const items = [];
  for (const line of lines) {
    const status = PLAN_MATCH_ORDER.find(state => line.startsWith(PLAN_STATES[state]));
    if (!status) return null;
    // An older plugin reads "**Blocked** — " as part of the text, and keeps it when it moves the step on.
    // Its line state wins; the marker it carried is dropped so the plan stays readable.
    const written = line.slice(PLAN_STATES[status].length);
    let text = written;
    while (PLAN_MARKERS.some((marker) => text.startsWith(marker))) text = text.slice(PLAN_MARKERS.find((marker) => text.startsWith(marker)).length);
    if (!validPlanText(text)) return null;
    items.push({ text, status, written });
  }
  if (at >= 0) {
    if (!body.endsWith(" -->")) return null;
    try {
      const details = JSON.parse(decodeURIComponent(body.slice(at + PLAN_DETAILS.length, -4)));
      if (!Array.isArray(details) || details.length !== items.length) return null;
      for (const [index, entry] of details.entries()) {
        // Manual text edits can retain the hidden footer. Never move its proof to a renamed or reordered step.
        if (entry?.text === items[index].text || entry?.text === items[index].written) {
          Object.assign(items[index], footerDetails(entry));
        }
      }
    } catch { return null; }
  }
  return items.map(({ written, ...item }) => item);
}

// The tool stamps when a blocker or wait began and keeps that time while it stays on the same step, so agents never supply times.
export function codingPlanContent(items, { previous = [], now = new Date() } = {}) {
  if (!Array.isArray(items) || !items.length || items.length > 32 ||
      !items.every(item => item && Object.hasOwn(PLAN_STATES, item.status) && validPlanText(item.text))) {
    throw new Error("Give one to 32 single-line tasks, each with text and a pending, in_progress, blocked, skipped or done status.");
  }
  const stamp = now.toISOString();
  const details = items.map((item) => {
    if (item.blocker !== undefined && item.status !== "blocked") throw new Error("Only a blocked step names a blocker.");
    if (item.waits?.length && (item.status === "done" || item.status === "skipped")) throw new Error("A finished or skipped step has nothing to wait on.");
    const entry = planStepDetails({ ...item, blocker: item.blocker && { ...item.blocker, since: undefined },
      waits: item.waits?.map((wait) => ({ ...wait, since: undefined })) });
    const before = previous.find((step) => step.text === item.text);
    if (entry.blocker) entry.blocker.since = (before?.status === "blocked" && before.blocker?.what === entry.blocker.what &&
      before.blocker.since) || stamp;
    for (const wait of entry.waits ?? []) wait.since = before?.waits?.find((old) => old.what === wait.what)?.since ?? stamp;
    if (entry.waits && !entry.waits.length) delete entry.waits;
    return entry;
  });
  const bound = details.map((entry, i) => Object.keys(entry).length ? { text: items[i].text, ...entry } : null);
  const extra = bound.some(Boolean)
    ? PLAN_DETAILS + encodeURIComponent(JSON.stringify(bound)).replaceAll("-", "%2D") + " -->" : "";
  const content = PLAN_PREFIX + items.map(item => PLAN_STATES[item.status] + item.text).join("\n") + extra + PLAN_SUFFIX;
  if (content.length > 64_000) throw new Error("This plan exceeds 64,000 characters. Shorten its step details or evidence list.");
  return content;
}

function isPlanEdit(event, anchor) {
  return event?.kind === 40003 && HEX_64.test(event.id) && event.pubkey === anchor.pubkey &&
    Number.isSafeInteger(event.created_at) && singleArtifactTag(event, "h") === singleArtifactTag(anchor, "h") &&
    event.tags.some(([name, target]) => name === "e" && target === anchor.id);
}

// The active desktop community can differ from the agent's running membership.
async function codingPlan(client, context, args, locks) {
  const receipt = (values) => JSON.stringify(values);
  // Validate before any read; the content is built again once the current plan's times are known.
  if (args.items !== undefined) codingPlanContent(args.items);
  const build = (previous) => args.items === undefined ? null : codingPlanContent(args.items, { previous });
  const scope = await codingThreadScope(client, context, PLAN_TAG);
  const { channel, root, key } = scope;
  return serializeCodingWrite(locks, scope.lock, async () => {
    const original = await findCodingAnchor(client, scope);
    client.signal?.throwIfAborted();
    if (!original) {
      if (args.ifRevision) throw new Error("The expected plan is missing from this session.");
      const content = build([]);
      if (!content) return receipt({ planEvent: null, revision: null, items: [] });
      const anchor = await client.publish({ kind: 9, content,
        tags: [["h", channel], ["e", root, "", "reply"], ["t", PLAN_TAG], ["d", key]] });
      if (!inCodingThread(anchor, channel, root) || anchor.pubkey !== client.pubkey || anchor.content !== content) {
        throw new Error("The task-list publication receipt did not match this agent and thread.");
      }
      return receipt({ planEvent: anchor.id, revision: anchor.id });
    }
    if (!original.tags.some(([name, tag]) => name === "t" && tag === PLAN_TAG) || !parseCodingPlan(original.content)) {
      throw new Error("The signed work-plan anchor is malformed.");
    }
    if (!client.effectiveEdit) throw new Error("This host cannot read the current revision of the task list.");
    const current = await client.effectiveEdit(original.id, channel);
    if (!(current?.id === original.id && current.kind === 9 && current.pubkey === original.pubkey) && !isPlanEdit(current, original)) {
      throw new Error("The latest plan was changed outside this agent's signed revision chain.");
    }
    const items = parseCodingPlan(current.content);
    if (!items) throw new Error("The latest plan was edited outside the task-list tool.");
    const content = build(items);
    if (!content || current.content === content) return receipt({ planEvent: original.id, revision: current.id, items });
    if (args.ifRevision && args.ifRevision !== current.id) throw new Error("The plan changed. Read its latest revision before updating it.");
    // Match stock send/edit ordering and preserve the current attachment set.
    const delay = (current.created_at + 1) * 1000 - Date.now();
    if (delay > 5000) throw new Error("Retry the plan update when the clock catches up to its previous revision.");
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    client.signal?.throwIfAborted();
    const edit = await client.publish({ kind: 40003, content, tags: [["h", channel], ["e", original.id],
      ...current.tags.filter(([name]) => name === "imeta")] });
    if (!isPlanEdit(edit, original) || edit.content !== content || edit.created_at <= current.created_at) {
      throw new Error("The edit receipt did not confirm the requested plan revision.");
    }
    return receipt({ planEvent: original.id, revision: edit.id });
  });
}

/**
 * Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
 * tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".
 * A cancellation (the client's abort reason or an AbortError) passes through unchanged.
 */
export function codingToolCall(call) {
  return async (client, context, args) => {
    try {
      return await call(client, context, args);
    } catch (error) {
      if ((client?.signal?.aborted && error === client.signal.reason) || error?.name === "AbortError") throw error;
      let message = String(error?.message ?? error).trim().replace(/^Coding controls:\s*/, "");
      if (!/[.!?]$/.test(message)) message += ".";
      throw new Error(`Coding controls: ${message}`, { cause: error });
    }
  };
}

export function registerCodingAgentTools(agents) {
  if (!agents?.addTool) return;
  const locks = new Map();
  agents.addTool({ name: "coding_update_plan", description:
    "Use for multi-step work in a coding thread: create, update or read the thread's shared task list. " +
    "Inputs: items, the complete list (omit to read the latest state), each with text and status plus optional criterion, questionEvent, " +
    "evidence, detail, issue, blocker, waits and results; ifRevision when updating from a previous read. " +
    "Writes: the work-plan message in this thread, created or edited in place (nothing when reading).",
    inputSchema: { type: "object", additionalProperties: false, properties: {
      items: { type: "array", minItems: 1, maxItems: 32, items: { type: "object", additionalProperties: false,
        required: ["text", "status"], properties: { text: { type: "string", minLength: 1, maxLength: 240 },
          status: { type: "string", enum: Object.keys(PLAN_STATES) },
          criterion: { type: "string", minLength: 1, maxLength: 240, description: "Observable completion criterion for this step." },
          questionEvent: { type: "string", pattern: HEX_64.source, description: "Exact questionEvent returned by coding_ask_question in this thread." },
          evidence: { type: "array", maxItems: 8, items: { type: "object", additionalProperties: false,
            required: ["messageId", "kind", "url"], properties: {
              messageId: { type: "string", pattern: HEX_64.source, description: "ID of the source message in this thread." },
              kind: { type: "string", enum: PLAN_EVIDENCE_KINDS },
              url: { type: "string", minLength: 1, maxLength: 2048, description: "Exact posted attachment URL or canonical full review URL." },
              label: { type: "string", minLength: 1, maxLength: 240 },
            } } },
          detail: { type: "string", minLength: 1, maxLength: 240, description: "One line about the step: why it was skipped, or what it produced." },
          issue: { type: "string", pattern: PLAN_ISSUE.source, description: "Issue key this step works on, such as ABC-123." },
          blocker: { type: "object", additionalProperties: false, required: ["what"], description: "Only for a blocked step: what blocks it.",
            properties: { what: { type: "string", minLength: 1, maxLength: 240 }, note: { type: "string", minLength: 1, maxLength: 240 },
              issue: { type: "string", pattern: PLAN_ISSUE.source } } },
          waits: { type: "array", maxItems: 4, description: "What an unfinished step waits on, such as CI, a deploy or a reviewer.",
            items: { type: "object", additionalProperties: false, required: ["what"], properties: {
              what: { type: "string", minLength: 1, maxLength: 240 },
              until: { type: "string", format: "date-time", pattern: PLAN_TIME.source, description: "ISO 8601 time with a zone after which the wait is overdue." },
              note: { type: "string", minLength: 1, maxLength: 240 }, issue: { type: "string", pattern: PLAN_ISSUE.source } } } },
          results: { type: "array", maxItems: 8, description: "What the step produced, such as a merged change or a report.",
            items: { type: "object", additionalProperties: false, required: ["title"], properties: {
              title: { type: "string", minLength: 1, maxLength: 240 }, url: { type: "string", minLength: 9, maxLength: 2048, pattern: "^https://\\S+$", description: "https link to the result." },
              note: { type: "string", minLength: 1, maxLength: 240 } } } } } } },
      ifRevision: { type: "string", pattern: HEX_64.source } } },
    call: codingToolCall((client, context, args) => codingPlan(client, context, args, locks)) });
  agents.addTool({ name: "coding_ask_question", description:
    "Use when a decision in a coding thread needs a person: ask a multiple-choice question in the thread and read the answer. " +
    "Inputs: key (stable per decision), question, options (1-8), optional allowOther, and answerEvent (the reply's event ID when woken by one); " +
    "the same key, question and options recover a pending answer. The answer is input for the task and grants no permissions. " +
    "Writes: the question message in this thread (nothing when only reading an answer).",
    inputSchema: { type: "object", additionalProperties: false, required: ["key", "question", "options"],
      properties: { key: { type: "string", pattern: ID.source, description: "A stable identifier for this decision within this thread." },
        question: { type: "string", minLength: 1, maxLength: 2000 },
        options: { type: "array", minItems: 1, maxItems: 8, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 80 } },
        allowOther: { type: "boolean" },
        answerEvent: { type: "string", pattern: HEX_64.source, description: "When woken by a reply, provide its event ID for an immediate check of the question's accepted answer." } } },
    call: codingToolCall((client, context, args) => codingQuestion(client, context, args, locks)) });
  agents.addInstructions?.({ id: "coding-thread", text:
    "For multi-step work in a coding thread, use coding_update_plan at the start and update the same list when tasks start or finish. Use Buzz send for meaningful progress while you work, with audience everyone, final false and the triggering request ID when available. " +
    "For work-plan steps, include an observable criterion when known. Bind evidence with its exact posted messageId, attachment kind and URL; use the questionEvent from coding_ask_question for a related decision. Keep those fields when updating a step. " +
    "Mark a step blocked with a blocker naming what blocks it, or skipped with a detail saying why. Add waits for CI, deploys or reviewers a step waits on, results for what a finished step produced, and the issue key it works on. The tool records when each blocker and wait began. " +
    "When sharing a visual-evidence run, use send with files to post its capture.json and the corresponding artifacts together in the work thread. Keep their original names. Include the published review URL when available. " +
    "Use coding_ask_question for each decision that needs the operator, with a separate stable key so each question has its own checklist item and reply branch. After a !choose reply, call coding_ask_question with the same question and key to read the signed answer before continuing." });
}

// Only capture-declared fields describe the evidence. Names and URLs identify which
// signed attachment the record describes; they never determine a viewport or role.
function captureBasename(ref) {
  if (typeof ref !== "string" || !ref || ref.length > 16384) return "";
  let path = ref;
  if (/^https?:\/\//i.test(ref) || ref.startsWith("/api/image?")) {
    try {
      const url = new URL(ref, "https://capture.invalid");
      path = url.pathname === "/api/image" && url.searchParams.has("p")
        ? url.searchParams.get("p") : url.pathname;
    } catch { return ""; }
  }
  const name = path.split(/[\\/]/).pop();
  if (!name || name.length > 512) return "";
  try { return decodeURIComponent(name); } catch { return name; }
}

function captureMediaDigest(url) {
  try {
    const { pathname, protocol } = new URL(url, "https://capture.invalid");
    if (protocol !== "http:" && protocol !== "https:") return "";
    return /^\/media\/([a-f0-9]{64})(?:\.[a-z0-9]+)?$/i.exec(pathname)?.[1].toLowerCase() || "";
  } catch { return ""; }
}

function captureDigest(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : "";
}

function captureViewport(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,47}$/.test(value)) return "";
  if (/^(mobile|phone|iphone|pixel)(?:[ ._-]|$)/i.test(value)) return "Mobile";
  if (/^(tablet|ipad)(?:[ ._-]|$)/i.test(value)) return "Tablet";
  if (/^(desktop|laptop|macbook|wide)(?:[ ._-]|$)/i.test(value)) return "Desktop";
  if (value.toLowerCase() === "ios-simulator") return "iOS simulator";
  const label = value.replace(/[-_]/g, " ").trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function captureLabel(record, fallback) {
  const text = (value) => typeof value === "string" ? value.trim().slice(0, 160) : "";
  const subject = text(record.component) || text(record.area) || text(record.routePath);
  const state = text(record.state);
  return text(record.title) || (subject && state ? subject + " (" + state + ")" : subject || state)
    || text(record.whatToWatch) || fallback;
}

export function captureEvidenceMetadata(document, attachments) {
  const result = new Map();
  if (!Array.isArray(attachments) || attachments.length > 512) return result;
  const hosted = typeof document?.captureRef === "string" && Array.isArray(document.shots);
  const payload = hosted ? document : document?.data;
  if (!payload || !(Array.isArray(payload.captured) || Array.isArray(payload.composites) ||
      Array.isArray(payload.motion) || hosted)) return result;
  const groups = [
    [hosted ? payload.shots : payload.captured, "shot"],
    [payload.composites, "composite"],
    [payload.motion, "motion"],
  ];
  if (groups.reduce((count, [rows]) => count + (Array.isArray(rows) ? rows.length : 0), 0) > 2048) return result;

  // Null is an ambiguous key. Distinct records can legitimately use the same
  // basename (for example mobile/session.webm and desktop/session.webm).
  const byUrl = new Map();
  const byDigest = new Map();
  const byName = new Map();
  const digestByName = new Map();
  const nameOwners = new Map();
  function index(map, key, value) {
    if (key) map.set(key, !map.has(key) || map.get(key) === value ? value : null);
  }
  for (const [rows, group] of groups) {
    if (!Array.isArray(rows)) continue;
    for (const record of rows) {
      if (!record || typeof record !== "object") continue;
      const viewport = captureViewport(record.viewport);
      const categories = [];
      if (group === "motion") categories.push("Walkthrough");
      else if (record.compositeKind === "responsive-overview") categories.push("Responsive overview");
      else if (record.compositeKind === "workflow-storyboard") categories.push("Storyboard");
      else if (group === "composite" || viewport === "Composite") categories.push("Composite");
      if (record.comparison === "before-after") categories.push("Comparison");
      if (viewport && viewport !== "Composite") categories.push(viewport);
      if (!categories.length) categories.push("Screenshot");
      const metadata = { categories, label: captureLabel(record, categories[0]) };
      const sourceDigest = captureDigest(record.sha256);
      const artifactDigest = captureDigest(record.artifact?.sha256);
      // The motion SHA identifies the source recording only. GIF and viewer files
      // have separate bytes and the raw capture contract carries no digest for them.
      const videoRefs = [record.videoPath, record.videoR2Url, record.webmPath, record.webmR2Url];
      const frameDigest = sourceDigest && artifactDigest && sourceDigest !== artifactDigest
        ? "" : artifactDigest || sourceDigest;
      if (!hosted && group !== "motion") index(byDigest, frameDigest, metadata);
      const refs = group === "motion"
        ? hosted ? [record.gifUrl, record.videoUrl, record.webmUrl, record.viewerUrl]
          : [record.gifPath, record.gifR2Url, ...videoRefs, record.viewerPath, record.viewerR2Url]
        : hosted ? [record.imageUrl] : [record.artifact?.url, record.r2Url, record.relativePath, record.localPath];
      for (const ref of refs) {
        if (typeof ref !== "string" || ref.length > 16384) continue;
        if (/^https?:\/\//i.test(ref)) index(byUrl, ref, metadata);
        const name = captureBasename(ref);
        index(byName, name, metadata);
        // Rehydrated remote review bundles name their assets <sha256>.<ext>.
        const digest = hosted ? /^([a-f0-9]{64})\.[a-z0-9]+$/i.exec(name)?.[1].toLowerCase()
          : group === "motion" ? (videoRefs.includes(ref) ? sourceDigest : "") : frameDigest;
        if (digest) {
          index(byDigest, digest, metadata);
          index(digestByName, name, digest);
        }
      }
    }
  }
  const files = [];
  for (const file of attachments) {
    if (typeof file?.url !== "string" || !file.url || file.url.length > 16384) continue;
    const names = new Set([captureBasename(file.url), captureBasename(file.name)].filter(Boolean));
    for (const name of names) index(nameOwners, name, file.url);
    files.push({ url: file.url, names });
  }
  for (const { url, names } of files) {
    if (byUrl.has(url)) {
      if (byUrl.get(url)) result.set(url, byUrl.get(url));
      continue;
    }
    const digest = captureMediaDigest(url);
    if (byDigest.has(digest)) {
      if (byDigest.get(digest)) result.set(url, byDigest.get(digest));
      continue;
    }
    const candidates = new Set();
    for (const name of names) {
      if (!byName.has(name)) continue;
      const expected = digestByName.get(name);
      candidates.add(nameOwners.get(name) === url && !(expected && digest && expected !== digest)
        ? byName.get(name) : null);
    }
    const [match] = candidates;
    if (candidates.size === 1 && match) result.set(url, match);
  }
  return result;
}

function isCaptureDocument(file) {
  return file.kind === "file" && (file.name === "capture.json" || file.name === "data.json");
}

async function readCaptureDocument(session, url, signal) {
  const src = session.media(url);
  if (!src || src === url) throw new Error("Expected a relay media URL");
  const media = new URL(src, window.location.href);
  const native = media.host === "localhost" && media.protocol === "buzz-media:" ||
    media.origin === "http://buzz-media.localhost";
  const relay = media.origin === window.location.origin &&
    /^\/api\/relay(?:\/[^/]+)?\/media$/.test(media.pathname) && media.searchParams.get("url") === url;
  if ((!native && !relay) || media.username || media.password) throw new Error("Expected Buzz media");
  const response = await fetch(media.href, { signal, redirect: "error", credentials: "same-origin" });
  const limit = 4 * 1024 * 1024;
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error("Unreadable capture metadata");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error("Capture metadata is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

function workEvidenceItems(row, documents) {
  const items = [];
  const attachments = row.attachments ?? [];
  const metadata = new Map();
  const sources = new Set();
  // Prefer the original capture over the published review's flattened shot list.
  for (const name of ["data.json", "capture.json"]) {
    for (const source of attachments.filter((file) => isCaptureDocument(file) && file.name === name)) {
      const doc = documents?.get(source.url);
      if (!doc) continue;
      const matched = captureEvidenceMetadata(doc, attachments);
      if (matched.size) sources.add(source.url);
      for (const [url, entry] of matched) metadata.set(url, entry);
    }
  }
  for (const file of attachments) {
    if (sources.has(file.url) || !["image", "video", "audio", "file"].includes(file.kind)) continue;
    const entry = metadata.get(file.url);
    items.push({ kind: file.kind, categories: entry?.categories ?? ["Other evidence"], url: file.url,
      name: file.name, label: entry?.label || file.name || "Attachment" });
  }
  return items.map((item) => ({ ...item, messageId: row.id, key: JSON.stringify([row.id, item.kind, item.url]) }));
}

// Stock Buzz media replies identify the attachment with buzz:media and the source
// with a signed reply parent. Its bracketed timecode syntax also accepts milliseconds.
const CAPTURE_PANEL = "enrichlayer.coding:capture/";
function captureTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const whole = Math.floor(ms / 1000);
  const minutes = Math.floor(whole / 60);
  const clock = (minutes >= 60 ? Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0") : minutes) +
    ":" + String(whole % 60).padStart(2, "0");
  return ms % 1000 ? clock + "." + String(ms % 1000).padStart(3, "0") : clock;
}

function captureReplyTime(content) {
  const match = /^\s*(?:\[((?:\d+:)?\d{1,2}:\d{2}(?:\.\d{1,3})?)\](?![[(:])|⏱\uFE0F?\s*((?:\d+:)?\d{1,2}:\d{2})\s+—)/u.exec(content);
  if (!match) return null;
  const parts = (match[1] ?? match[2]).split(":").map(Number);
  if (parts.at(-1) >= 60 || (parts.length === 3 && parts[1] >= 60)) return null;
  const seconds = parts.reduce((value, unit) => value * 60 + unit, 0);
  return Number.isFinite(seconds) ? seconds : null;
}

function isCaptureReply(row) {
  return Boolean(row?.audience !== "agents" && HEX_64.test(row?.id ?? "") && HEX_64.test(row?.threadRootId ?? "") &&
    HEX_64.test(row?.replyParentId ?? "") && typeof row?.mediaTargetUrl === "string" && row.mediaTargetUrl);
}

function uniqueCaptureKind(row, url) {
  const kinds = new Set((row.attachments ?? []).filter((file) => file.url === url).map((file) => file.kind));
  return kinds.size === 1 ? [...kinds][0] : null;
}

function evidencePickerLabels(files, filter) {
  const labels = files.map((file) => {
    const context = file.categories.filter((category) => category !== filter &&
      category !== "Other evidence" && category !== "Full review" && category !== file.label);
    return [...context, file.label].join(" · ");
  });
  const counts = new Map();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return labels.map((label, i) => counts.get(label) > 1 && files[i].name && files[i].name !== files[i].label
    ? label + " (" + files[i].name + ")" : label);
}

function evidenceCategoryOrder(a, b) {
  const first = ["Walkthrough", "Mobile", "Tablet", "Desktop"];
  const rank = (category) => category === "Other evidence" ? first.length + 1 :
    first.includes(category) ? first.indexOf(category) : first.length;
  return rank(a) - rank(b) || a.localeCompare(b);
}

// A shared prompt may be answered by any eligible participant. Only a signed
// owner-bound permission identifies a specific person's inbox.
export async function readPermissionDecisionFeed(session, channelIds) {
  const channels = [...new Set(channelIds)];
  const viewer = session.viewer?.toLowerCase();
  if (!HEX_64.test(viewer ?? "")) throw new Error("A connected identity is required.");
  if (!channels.length) return { status: "ready", items: [], limited: false };
  const pageSize = 100;
  const current = await readConfirmed(session, [{ kinds: [ARTIFACT_KIND], "#h": channels,
    "#type": [AGENT_PROMPT_TYPE], artifact: "current", limit: pageSize }]);
  const heads = current.map(parseArtifactRevision).filter((head) =>
    head?.root && head.type === AGENT_PROMPT_TYPE && head.op !== "delete" && channels.includes(head.h));
  const limited = current.length >= pageSize;
  if (!heads.length) return { status: "ready", items: [], limited };
  const occupied = new Map();
  for (const head of heads) {
    const key = head.h + "/" + head.root;
    const entries = occupied.get(key) ?? new Set();
    entries.add(head.d);
    occupied.set(key, entries);
  }
  const historyLimit = 500;
  const history = await readConfirmed(session, [{ kinds: [ARTIFACT_KIND], "#h": channels,
    "#d": [...new Set(heads.map((head) => head.d))], artifact: "history", limit: historyLimit }]);
  if (history.length >= historyLimit) return { status: "ready", items: [], limited: true };
  const revisions = history.map(parseArtifactRevision).filter((r) => r?.type === AGENT_PROMPT_TYPE);
  const candidates = [];
  for (const head of heads) {
    if (occupied.get(head.h + "/" + head.root).size !== 1) continue;
    const parts = revisions.filter((r) => r.h === head.h && r.d === head.d);
    if (selectArtifactHead(parts, head.d)?.id !== head.id) continue;
    const { permission, prompt, creation } = resolvedArtifactPrompt({ head, revisions: parts });
    if (!permission || prompt?.state !== "open" || permission.ownerPubkey !== viewer ||
      creation.root !== head.root || creation.pubkey.toLowerCase() !== permission.agentPubkey) continue;
    candidates.push({ head, permission, title: prompt.questions[0].question });
  }
  if (!candidates.length) return { status: "ready", items: [], limited };
  const ids = [...new Set(candidates.map(({ head }) => head.root))];
  const anchors = await readConfirmed(session, [{ kinds: [9], ids, "#h": channels, limit: ids.length }]);
  const items = [];
  const observedAt = Date.now();
  for (const { head, permission, title } of candidates) {
    const anchor = anchors.find((row) => row.kind === 9 && row.id === head.root && row.pubkey === permission.agentPubkey &&
      singleArtifactTag(row, "h") === head.h && row.audience !== "agents" &&
      !row.tags.some((entry) => entry[0] === "audience" && entry[1] === "agents"));
    if (!anchor) continue;
    const replies = anchor.tags.filter(([type, , , marker]) => type === "e" && marker === "reply");
    const roots = anchor.tags.filter(([type, , , marker]) => type === "e" && marker === "root");
    const threadId = roots[0]?.[1] ?? replies[0]?.[1] ?? anchor.id;
    if ((roots.length || replies.length) && !inCodingThread(anchor, head.h, threadId)) continue;
    items.push({ channelId: head.h, threadId, messageId: anchor.id, title, observedAt });
  }
  return { status: "ready", items, limited };
}

export function apply(ctx) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  registerCodingAgentTools(ctx.agents);
  const React = ctx.react;
  const h = React.createElement;

  function CodingIcon() {
    return h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none",
      stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": true, focusable: false, style: { display: "inline-block", verticalAlign: "-.15em", marginInlineEnd: 8 } },
      h("path", { d: "m4 6 6 6-6 6m9 0h7" }));
  }

  const QuestionCard = QuestionControls.createQuestionCard(React, {
    styles: QuestionControls.questionCardStyles + BUZZ_COMPONENT_CSS, icon: CodingIcon,
  });

  function ArtifactPromptMessage({ session, artifact, reload, inRound, onStateChange }) {
    return h(QuestionCard, { viewer: session.viewer, artifact, reload, inRound, onStateChange,
      publish: (head, content) => publishPromptArtifact(session, head, content) });
  }

  function knownAgent(session, pubkey) {
    if (!HEX_64.test(pubkey ?? "")) return false;
    if (session.profiles?.snapshot()?.get(pubkey)?.isAgent) return true;
    const identities = session.agentChoices?.snapshot()?.identities ?? [];
    return identities.some((identity) => (identity.pubkey ?? identity.agent?.pubkey) === pubkey);
  }

  function SuggestionMessage({ message }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const content = message.sourceContent ?? message.content;
    const known = session ? knownAgent(session, message.authorId) : false;
    return h("article", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { className: "el-choice-title", style: { whiteSpace: "pre-wrap" } },
        suggestionFooter(content, known)));
  }

  function SuggestionButtons({ source, disabled, insertText, focus }) {
    const [dismissed, setDismissed] = React.useState(false);
    React.useEffect(() => setDismissed(false), [source.messageId]);
    if (dismissed) return null;
    return h("fieldset", {
      className: "el-prompt-suggestions",
      "aria-label": "Suggested prompts to add to your draft",
      disabled,
      onKeyDown: (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setDismissed(true);
          focus();
        }
      },
    },
      h("span", null, `Add to your draft · ${source.author}`),
      source.suggestions.map((suggestion) => h("button", {
        key: suggestion.prompt,
        type: "button",
        title: suggestion.prompt,
        disabled,
        onClick: () => {
          // The host inserts at the caret in one undoable edit. It does not
          // replace the draft, resolve recipients or send the message.
          if (insertText(suggestion.prompt)) {
            setDismissed(true);
            focus();
          }
        },
      }, suggestion.label)),
      h("button", { type: "button", "aria-label": "Dismiss suggestions", disabled,
        onClick: () => { setDismissed(true); focus(); } }, "Dismiss"));
  }

  const EMPTY_PROFILES = new Map();
  const EMPTY_AGENT_CHOICES = Object.freeze({ identities: Object.freeze([]) });
  const emptyProfiles = () => EMPTY_PROFILES;
  const emptyAgentChoices = () => EMPTY_AGENT_CHOICES;
  function useSuggestionProfiles(session) {
    React.useSyncExternalStore(
      session.profiles?.subscribe ?? (() => () => {}),
      session.profiles?.snapshot ?? emptyProfiles,
      session.profiles?.snapshot ?? emptyProfiles,
    );
    React.useSyncExternalStore(
      session.agentChoices?.subscribe ?? (() => () => {}),
      session.agentChoices?.snapshot ?? emptyAgentChoices,
      session.agentChoices?.snapshot ?? emptyAgentChoices,
    );
  }

  function suggestionSource(session, messages) {
    return latestPromptSuggestions(messages.map((message) => ({
      ...message,
      author: session.profiles?.snapshot()?.get(message.authorId)?.name ?? "agent",
    })), (pubkey) => knownAgent(session, pubkey));
  }

  function ChannelSuggestionTool(props) {
    const { session, channelId } = props;
    useSuggestionProfiles(session);
    const window = React.useSyncExternalStore(
      (listener) => session.channels.subscribeWindow(channelId, listener),
      () => session.channels.window(channelId),
      () => session.channels.window(channelId),
    );
    React.useEffect(() => { session.channels.ensure(channelId); }, [session, channelId]);
    const source = suggestionSource(session, window.rows ?? []);
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function ThreadSuggestionTool(props) {
    const { session, channelId, threadRootId } = props;
    useSuggestionProfiles(session);
    const thread = React.useMemo(() => session.thread(channelId, threadRootId), [session, channelId, threadRootId]);
    const snapshot = React.useSyncExternalStore(thread.subscribe, thread.snapshot, thread.snapshot);
    React.useEffect(() => {
      void thread.refresh();
      return () => thread.dispose();
    }, [thread]);
    const source = suggestionSource(session, [snapshot.root, ...(snapshot.replies ?? [])].filter(Boolean));
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function SuggestionTool(props) {
    return h("div", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      props.threadRootId ? h(ThreadSuggestionTool, props) : h(ChannelSuggestionTool, props));
  }

  function useSharedPrompt(session, head) {
    const [artifact, setArtifact] = React.useState(null);
    const [error, setError] = React.useState("");
    const version = React.useRef(0);
    const reload = React.useCallback(async () => {
      const request = ++version.current;
      const result = await readPromptArtifact(session, head.h, head.root, head.d);
      if (request === version.current) {
        setArtifact(result);
        setError("");
      }
      return result;
    }, [session, head.h, head.root, head.d]);
    React.useEffect(() => {
      let live = true;
      void reload().catch((cause) => {
        if (live) setError(cause instanceof Error ? cause.message : String(cause));
      });
      return () => { live = false; ++version.current; };
    }, [reload, head.id]);
    return { artifact, error, reload };
  }

  function QuestionLink({ session, channelId, root, anchor, operatorAuthor, children }) {
    const [error, setError] = React.useState("");
    const link = new URLSearchParams({ channel: channelId, id: anchor, thread: root });
    async function reveal(event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const connection = ctx.relay.snapshot();
      const suffix = ":" + session.viewer;
      if (!ctx.navigation?.open || connection.session !== session || !connection.scope?.endsWith(suffix)) return;
      event.preventDefault();
      setError("");
      try {
        const target = { version: 1, kind: "conversation",
          scope: { communityOrigin: connection.scope.slice(0, -suffix.length), viewer: session.viewer },
          channelId, messageId: anchor, threadRootId: root, context: "channel" };
        let result = await ctx.navigation.open(target);
        if (operatorAuthor && result?.status === "failed" && ["not-found", "unavailable"].includes(result.reason)) {
          // Early bridges used only a root tag. Buzz stored those anchors as top-level messages.
          const rows = await readConfirmed(session, [{ kinds: [9], ids: [anchor], authors: [operatorAuthor], "#h": [channelId], limit: 1 }]);
          const detached = rows.some(e => e.kind === 9 && e.id === anchor && e.pubkey === operatorAuthor &&
            e.tags?.some(t => t[0] === "h" && t[1] === channelId) &&
            e.tags.some(t => t[0] === "e" && t[1] === root && t[3] === "root") &&
            !e.tags.some(t => t[0] === "e" && t[3] === "reply"));
          if (detached && ctx.relay.snapshot().session === session) {
            result = await ctx.navigation.open({ ...target, threadRootId: anchor });
          }
        }
        if (!["opened", "superseded", "cancelled"].includes(result?.status)) throw new Error();
      } catch { setError("Buzz could not open the question."); }
    }
    return h(React.Fragment, null, h("a", { href: "buzz://message/?" + link, onClick: reveal }, children),
      error ? h("span", { role: "alert" }, error) : null);
  }

  function RoundQuestionState({ session, head, message, entry, report }) {
    const { artifact, error } = useSharedPrompt(session, head);
    React.useEffect(() => {
      if (error) { report(head.d, head.id, "unavailable"); return; }
      if (!artifact || artifact.head?.id !== head.id) return;
      const { operator, creation, prompt } = resolvedArtifactPrompt(artifact);
      if (!operator || creation.pubkey !== (message.signerId ?? message.authorId) ||
          prompt?.raw.operator.round !== message.id || prompt.questions[0].question !== entry.title) {
        report(head.d, head.id, "unavailable");
        return;
      }
      report(head.d, head.id, prompt.state);
      if (prompt.state === "open") return artifact.subscribeProgress?.(lines =>
        report(head.d, head.id, QuestionControls.operatorDisplayState(prompt.state, lines)));
    }, [artifact, error, head.d, head.id, entry.title, message.id, message.signerId, message.authorId, report]);
    return null;
  }

  function OperatorRoundBody({ session, message }) {
    const entries = parseOperatorRound(message.sourceContent ?? message.content);
    const [channel, setChannel] = React.useState(loadingPrompts);
    const [states, setStates] = React.useState({});
    const report = React.useCallback((d, id, state) => {
      setStates(last => last[d]?.id === id && last[d]?.state === state ? last : { ...last, [d]: { id, state } });
    }, []);
    React.useEffect(() => {
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
    if (!entries) return null;
    const heads = new Map();
    for (const list of channel.anchors.values()) {
      for (const head of list) if (head.type === AGENT_PROMPT_TYPE) heads.set(head.d, head);
    }
    const questions = entries.map((entry, index) => {
      const head = heads.get(entry.d);
      const state = head && states[entry.d]?.id === head.id ? states[entry.d].state : null;
      return { entry, index, head, state };
    });
    const pending = questions.filter(q => q.state === "open");
    const available = questions.filter(q => q.state && q.state !== "unavailable");
    const unavailable = ["restricted", "error"].includes(channel.status) ||
      questions.some(q => q.state === "unavailable" || (!q.head && channel.status === "ready"));
    const heading = pending.length ? `${pending.length} blocking question${pending.length === 1 ? "" : "s"}`
      : unavailable ? "Question status unavailable" : available.length !== questions.length ? "Checking questions…"
      : questions.every(q => q.state === "answered") ? "All questions answered" : "No questions waiting";
    const first = pending[0] ?? available[0];
    const action = q => h(QuestionLink, { session, channelId: message.channelId, root: message.id, anchor: q.head.root, operatorAuthor: message.signerId ?? message.authorId },
      q.state === "open" ? "Answer in thread" : q.state === "answered" ? "View answer" : "View question");
    return h("section", { "data-el-choice": "", "data-operator-round": "", className: "el-operator-index", "aria-label": "Operator questions" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, heading),
      first ? h("div", { className: "el-operator-index-line" },
        h("span", null, first.entry.subject || first.head.title || `Question ${first.index + 1}`), action(first)) : null,
      pending.length > 0 && unavailable ? h("small", null, "Some question statuses are unavailable.") : null,
      available.length > 1 ? h("details", null, h("summary", null, `All ${available.length} questions`),
        h("ol", null, available.map(q => h("li", { key: q.entry.d }, q.entry.subject || q.head.title || `Question ${q.index + 1}`, " · ", action(q))))) : null,
      session && !["restricted", "error"].includes(channel.status) ? questions.map(({ head, entry }) => head ?
        h(RoundQuestionState, { key: head.d, session, head, message, entry, report }) : null) : null);
  }

  function ChannelQuestionShortcut({ session, channelId, threadRootId }) {
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session && channelId && !threadRootId) return watchPromptChannel(session, channelId, setChannel);
    }, [session, channelId, threadRootId]);
    const candidates = React.useMemo(() => {
      const result = [];
      if (!threadRootId && channelId && channel.status === "ready") {
        for (const list of channel.anchors.values()) {
          for (const head of list) {
            if (head.h !== channelId || head.type !== AGENT_PROMPT_TYPE || head.op !== "create") continue;
            const prompt = parseAgentPrompt(head.content, head.pubkey);
            if (operatorOrigin(prompt)) result.push({ head, prompt });
          }
        }
      }
      return result;
    }, [channel, channelId, threadRootId]);
    const [closed, setClosed] = React.useState(new Set());
    React.useEffect(() => {
      const finalIds = new Set();
      const stops = candidates.map(({ head, prompt }) => QuestionControls.watchOperatorProgress(session, head,
        prompt.raw.operator.round, lines => {
          const final = QuestionControls.operatorDisplayState("open", lines) !== "open";
          if (final === finalIds.has(head.id)) return;
          if (final) finalIds.add(head.id); else finalIds.delete(head.id);
          setClosed(new Set(finalIds));
        }));
      setClosed(new Set(finalIds));
      return () => { for (const stop of stops) stop?.(); };
    }, [session, candidates]);
    const open = candidates.filter(({ head }) => !closed.has(head.id));
    if (!open.length) return null;
    open.sort((a, b) => a.head.createdAt - b.head.createdAt || a.head.id.localeCompare(b.head.id));
    const oldest = open[0];
    const root = oldest.prompt.raw.operator.round;
    return h("div", { "data-el-choice": "", className: "el-operator-shortcut" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, `${open.length} blocking question${open.length === 1 ? "" : "s"}`),
      h(QuestionLink, { session, channelId, root, anchor: oldest.head.root, operatorAuthor: oldest.head.pubkey }, "Answer in thread"));
  }

  function OperatorRound({ message }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    return h(OperatorRoundBody, { key: `${connection.scope}:${connection.generation}:${message.id}`,
      session: connection.status === "ready" ? connection.session : null, message });
  }

  // Older Operator bridges published either a short anchor or the phone-readable question
  // without a marker. Only its verified, matching artifact can replace the ordinary body.
  function operatorAnchor(message) {
    const content = message?.sourceContent ?? message?.content;
    if (!HEX_64.test(message?.id ?? "") || typeof content !== "string") return null;
    const marker = /(?:^|\n)<!-- enrichlayer\.operator\.question\.v1 ([a-f0-9-]{36}) -->\s*$/i.exec(content);
    if (marker && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(marker[1])) {
      return { d: marker[1], fallback: content.slice(0, marker.index).trimEnd() };
    }
    if (/^Question [1-9]\d? · [^\n]/.test(content) ||
        (/^Q[1-9]\d? of [1-9]\d? · [^\n]+\n/.test(content) && /\nReply `[1-9]\d?A` in this thread, or reply to this message with an option label/.test(content))) {
      return { fallback: content };
    }
    return null;
  }

  function AnchorText({ children }) {
    return h("p", { style: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, children);
  }

  function SharedPrompt({ session, head, anchorMessage, fallback }) {
    const { artifact, error, reload } = useSharedPrompt(session, head);
    if (anchorMessage) {
      const current = artifact?.head && resolvedArtifactPrompt(artifact);
      if (!current?.operator || !current.prompt || current.creation.pubkey !== (anchorMessage.signerId ?? anchorMessage.authorId) ||
          (anchorMessage.threadRootId && current.prompt.raw.operator.round !== anchorMessage.threadRootId)) {
        return h(AnchorText, null, fallback);
      }
    }
    if (error) return h("p", { role: "alert" }, `Could not load this question: ${error}`);
    if (!artifact) return h("p", { role: "status" }, "Loading question…");
    if (!artifact.head) return null;
    return h(ArtifactPromptMessage, { session, artifact, reload });
  }

  function PromptRow({ message, session, prompt, compact, anchor }) {
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
    // The artifact's root names the anchor message. A reply's threadRootId
    // instead names the entire conversation and may contain several anchors.
    const anchors = session && channel.anchors.get(message.id);
    const heads = anchors?.filter((head) => head.type === AGENT_PROMPT_TYPE && (!anchor?.d || head.d === anchor.d));
    if (anchor) {
      if (heads?.length !== 1 || ["restricted", "error"].includes(channel.status)) return h(AnchorText, null, anchor.fallback);
      return h(SharedPrompt, { key: heads[0].d, session, head: heads[0], anchorMessage: message, fallback: anchor.fallback });
    }
    if (heads?.length) return heads.map((head) => h(SharedPrompt, { key: head.d, session, head }));
    if (!prompt) return null;
    if (session && channel.status === "restricted") return h("p", { role: "status" }, "Access to this question changed.");
    if (session && channel.status === "loading") {
      return h("article", { "data-el-choice": "" },
        h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
        h("div", { className: "el-choice-title" }, h(CodingIcon), prompt.title),
        h("p", { role: "status" }, "Checking shared answer state…"));
    }
    const receipt = anchors?.find((head) => head.type === CODING_ANSWER_TYPE &&
      head.d === prompt.id && head.pubkey === (message.signerId ?? message.authorId))?.event;
    return h(LegacyChoice, { message, session, prompt, artifact: channel, receipt, compact });
  }

  function ChoiceMessage({ message, compact = false }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const prompt = parseChoice(message.sourceContent ?? message.content);
    return h(PromptRow, { key: `${connection.scope}:${connection.generation}:${message.id}`, message, session, prompt, compact });
  }

  function OperatorQuestionMessage({ message }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    return h(PromptRow, { key: `${connection.scope}:${connection.generation}:${message.id}`, message,
      session: connection.status === "ready" ? connection.session : null, anchor: operatorAnchor(message) });
  }

  function NativePromptAccessory({ message, session }) {
    // The whole-message contribution already owns marked anchors.
    if (!message || operatorAnchor(message) || parseChoice(message.sourceContent ?? message.content)) return null;
    return h(PromptRow, { message, session });
  }

  // One thread event as the entry askStateLines reads.
  function askEntry(event) {
    return { id: event.id, author: event.pubkey, content: event.content, at: event.created_at };
  }

  function LegacyChoice({ message, session, prompt, artifact, receipt, compact = false }) {
    const [selected, setSelected] = React.useState([]);
    const [other, setOther] = React.useState("");
    const [queued, setQueued] = React.useState(false);
    const [error, setError] = React.useState("");
    const [sending, setSending] = React.useState(false);
    const [delivery, setDelivery] = React.useState("");
    const [events, setEvents] = React.useState(emptyThreadEvents);
    const [exact, setExact] = React.useState(null);
    const [sentAt, setSentAt] = React.useState(0);
    const [now, setNow] = React.useState(() => Date.now());
    const [windowRead, setWindowRead] = React.useState(false);
    const [stateEvents, setStateEvents] = React.useState(emptyThreadEvents);
    const outgoing = React.useRef(null);
    const statusRef = React.useRef(null);
    const focusAfterAnswer = React.useRef(false);
    const root = message.threadRootId ?? message.id;
    const coding = Boolean(message.threadRootId && prompt.kind === "question" && UUID.test(prompt.id));
    // Only a question's asker posts state lines. A permission, a plan and a coding question keep one locked answer.
    const reanswer = prompt.kind === "question" && !coding;
    const author = message.signerId ?? message.authorId;
    // Every question reads its thread: the asking session's state lines are replies there.
    React.useEffect(() => {
      if (!session?.observe || (!coding && !HEX_64.test(root))) return;
      let stop;
      try { stop = watchChoiceThread(session, message.channelId, root, (rows) => { setEvents(rows); setWindowRead(true); }); }
      catch (cause) { if (coding) setError(cause instanceof Error ? cause.message : String(cause)); }
      return () => { stop?.(); setWindowRead(false); };
    }, [session, message.channelId, root, coding]);
    // The question's own event missing from the thread read means its state lines may be missing too.
    const needStates = Boolean(session?.observe && windowRead && HEX_64.test(message.id) && HEX_64.test(author ?? "") &&
      !events.some((event) => event.id === message.id));
    React.useEffect(() => {
      setStateEvents(emptyThreadEvents);
      if (!needStates) return;
      try { return watchAskStates(session, message.channelId, message.id, author, setStateEvents); }
      catch { /* The thread read above still supplies what it holds. */ }
    }, [session, message.channelId, message.id, author, needStates]);
    const stateSources = new Map([...events, ...stateEvents].filter(deliveredEvent).map((event) => [event.id, event]));
    const stateLines = askStateLines(message.id, author, [...stateSources.values()].map(askEntry));
    const final = askFinalState(stateLines);

    const localAnchor = events.find((event) => event.id === message.id && deliveredEvent(event));
    // A fresh mount in a long thread can see the receipt after the original
    // question or answer has paged out. Read only the two referenced events.
    const verified = exact?.receiptId === receipt?.id ? exact?.events : null;
    const anchor = localAnchor ?? verified?.find((event) => event.id === message.id);
    const answerId = receipt && anchor && acceptedCodingAnswerId(receipt, anchor);
    const chosenEvent = answerId && (events.find((event) => event.id === answerId && deliveredEvent(event)) ??
      verified?.find((event) => event.id === answerId));
    const matchingReply = !anchor && events.some((event) => parseChoiceResponse(event.content)?.promptId === prompt.id);
    const needExact = Boolean(coding && ((!anchor && (receipt || matchingReply)) || (answerId && !chosenEvent)));
    React.useEffect(() => {
      if (!needExact) return;
      let live = true;
      async function resolve() {
        const lookup = (ids) => readConfirmed(session, [{ ids, kinds: [9], "#h": [message.channelId], limit: ids.length }]);
        const source = localAnchor ?? (await lookup([message.id])).find((event) => event.id === message.id);
        const id = source && receipt && acceptedCodingAnswerId(receipt, source);
        const rows = source ? [source] : [];
        if (id) rows.push(...await lookup([id]));
        if (live) setExact({ receiptId: receipt?.id, events: rows });
      }
      void resolve().catch((cause) => { if (live) setError(cause instanceof Error ? cause.message : String(cause)); });
      return () => { live = false; };
    }, [session, needExact, localAnchor?.id, receipt?.id, message.channelId, message.id]);

    const answer = chosenEvent && codingAnswerFromEvent(chosenEvent, anchor, prompt);
    const candidate = coding && anchor && !answerId && events.filter(deliveredEvent)
      .sort((a, b) => a.created_at - b.created_at || a.id.localeCompare(b.id))
      .map((event) => codingAnswerFromEvent(event, anchor, prompt)).find(Boolean);
    // The stock event view retains pending local intent across card remounts.
    const previous = coding && anchor && events.filter((event) => !deliveredEvent(event) &&
      event.pubkey === session.viewer && codingAnswerFromEvent(event, anchor, prompt))
      .sort((a, b) => b.created_at - a.created_at || b.id.localeCompare(a.id))[0];
    const outstanding = !outgoing.current && previous && previous.delivery !== "failed" ? previous : null;
    // When this viewer's answer left, and one re-render a minute later if nothing picked it up.
    const ackAt = sentAt || (outstanding ? outstanding.created_at * 1000 : 0);
    const closed = Boolean(final);
    React.useEffect(() => {
      if (!reanswer || !ackAt || closed) return;
      const wait = ackAt + 60_000 - Date.now();
      if (wait <= 0) { setNow(Date.now()); return; }
      const timer = setTimeout(() => setNow(Date.now()), wait + 20);
      return () => clearTimeout(timer);
    }, [reanswer, ackAt, closed]);
    React.useLayoutEffect(() => {
      if (!focusAfterAnswer.current || !statusRef.current) return;
      statusRef.current.focus({ preventScroll: true });
      focusAfterAnswer.current = false;
    }, [queued, answer?.answerEvent, candidate?.answerEvent]);
    if (answer || candidate) {
      const result = answer || candidate;
      const who = result.respondent === session.viewer ? "you" : `${result.respondent.slice(0, 8)}…`;
      return h("article", { "data-el-choice": "" },
        h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
        h("div", { className: "el-choice-title" }, h(CodingIcon), prompt.title),
        h("p", { key: "queued", role: "status", tabIndex: -1, ref: statusRef }, answer ? `Answered by ${who}` : `Submitted by ${who} · awaiting agent confirmation`),
        h("p", null, result.answer));
    }
    if (answerId && !answer) {
      return h("article", { "data-el-choice": "" }, h("p", null, prompt.title),
        h("p", { role: verified || error ? "alert" : "status" },
          verified || error ? "The recorded answer could not be verified." : "Loading the recorded answer…"));
    }
    const shownDelivery = delivery || (outstanding?.delivery === "sending" ? "queued" : outstanding?.delivery);
    async function checkDelivery() {
      const attempt = outgoing.current ?? outstanding;
      if (!attempt) return;
      try {
        const rows = await readConfirmed(session, [{ ids: [attempt.id], kinds: [9], "#h": [message.channelId], limit: 1 }]);
        const recorded = rows.some((event) => event.id === attempt.id && event.pubkey === session.viewer &&
          inCodingThread(event, message.channelId, root) && event.content === attempt.content);
        outgoing.current = attempt;
        setQueued(true);
        setDelivery(recorded ? "sent" : "unknown");
      } catch {
        setDelivery("unknown");
      }
    }

    async function send(options) {
      if (!session) {
        setError("Buzz is not connected.");
        return;
      }
      // A question whose asker reports state takes another click until a final state line closes it; anything else takes one answer.
      if (sending || closed || (reanswer ? queued && delivery === "unknown" : outgoing.current || outstanding)) return;
      if (reanswer) outgoing.current = null;
      setSending(true);
      setError("");
      try {
        if (!HEX_64.test(root)) throw new Error("The prompt has no valid thread root.");
        const recipients = HEX_64.test(message.authorId) ? [message.authorId] : [];
        const content = choiceResponse(prompt, options, other);
        const enqueue = () => {
          const id = coding
            ? session.messages.reply(message.channelId, root, content, recipients, [], message.id)
            : session.messages.reply(message.channelId, root, content, recipients);
          outgoing.current = { id, content };
          setSentAt(Date.now());
          focusAfterAnswer.current = true;
          setSelected(options);
          setQueued(true);
          setDelivery("queued");
          return id;
        };
        if (session.outbox) {
          await waitForOutboxDelivery(session.outbox, enqueue);
          setDelivery("sent");
        } else enqueue();
      } catch (cause) {
        if (outgoing.current && cause.delivery !== "failed") {
          await checkDelivery();
        } else {
          outgoing.current = null;
          setQueued(false);
          setError(cause instanceof Error ? cause.message : "The answer could not be sent.");
        }
      } finally {
        setSending(false);
      }
    }

    function toggle(option) {
      setQueued(false);
      setSelected((current) =>
        current.includes(option)
          ? current.filter((value) => value !== option)
          : [...current, option],
      );
    }

    const controlsDisabled = sending || closed || (reanswer ? queued && delivery === "unknown" : queued || Boolean(outstanding));
    const waiting = !controlsDisabled && !queued && session?.viewer !== message.authorId && (coding || prompt.kind === "question");
    const lettered = letteredChoice(prompt);
    const bodyText = compact ? null : choiceQuestionText(prompt);
    const shownLines = compact ? stateLines.slice(-1) : stateLines;
    const children = [
      h("style", { key: "styles" }, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      final || waiting ? h("small", { key: "needs-answer", className: "el-choice-badge", "data-state": final ? final.state : "open" },
        final ? askStateLabel(final.state) : "Needs an answer") : null,
      h(
        "div",
        { key: "title", className: "el-choice-title", style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
        h(CodingIcon), prompt.title,
      ),
      bodyText ? h("p", { key: "body", className: "el-choice-body" }, bodyText) : null,
      h(
        "div",
        {
          key: "options",
          role: "group",
          "aria-label": prompt.multiple ? "Choose one or more answers" : "Choose an answer",
          className: "el-choice-options",
        },
        prompt.options.map((option) => {
          const active = selected.includes(option.id);
          return h(
            "button",
            {
              key: option.id,
              type: "button",
              "aria-pressed": prompt.multiple ? active : undefined,
              disabled: controlsDisabled,
              "data-selected": active ? "true" : undefined,
              "data-intent": prompt.kind === "permission" && /^(allow|deny)$/.test(option.id) ? option.id : undefined,
              "aria-label": lettered ? `${option.id.toUpperCase()}. ${option.label}${option.recommended === true ? ", recommended" : ""}` : undefined,
              onClick: () => (prompt.multiple ? toggle(option.id) : send([option.id])),
            },
            lettered ? h("span", { className: "el-choice-letter" }, option.id.toUpperCase()) : null,
            option.label,
            option.recommended === true ? h("span", { className: "el-choice-recommended" }, "recommended") : null,
          );
        }),
        prompt.allowOther &&
          h(
            "button",
            {
              key: "other",
              type: "button",
              "aria-pressed": prompt.multiple ? selected.includes("other") : undefined,
              disabled: controlsDisabled,
              "data-selected": selected.includes("other") ? "true" : undefined,
              onClick: () => (prompt.multiple ? toggle("other") : setSelected(["other"])),
            },
            "Other…",
          ),
      ),
    ];

    if (shownLines.length) {
      children.push(h("ol", { key: "states", className: "el-choice-states", "aria-label": "What happened to this question" },
        shownLines.map((line) => h("li", { key: line.id, "data-state": line.state }, line.text))));
    }
    if (artifact.status === "error") {
      children.push(h("p", { key: "artifact-error", role: "alert" },
        `Shared answer state is unavailable (${artifact.message}). Answers will use the visible !choose reply instead.`));
    }
    if (selected.includes("other")) {
      children.push(
        h("label", { key: "other-input", className: "el-choice-other-field" },
          "Other answer",
          h("textarea", {
          rows: 3,
          maxLength: 4_000,
          value: other,
          disabled: controlsDisabled,
          "aria-label": "Other answer",
          placeholder: "Write your answer…",
          onInput: (event) => {
            setOther(event.target.value);
            setQueued(false);
          },
        })),
      );
    }
    if (prompt.multiple || selected.includes("other")) {
      children.push(
        h(
          "button",
          {
            key: "submit",
            type: "button",
            disabled: controlsDisabled || !selected.length || (selected.includes("other") && !other.trim()),
            onClick: () => send(selected),
            "data-primary": "",
            style: { marginTop: "12px" },
          },
          sending ? "Queueing answer…" : "Send answer",
        ),
      );
    }
    // A final state line is the acknowledgement; until then say when the answer left and whether anything picked it up.
    if (!closed && (queued || outstanding)) {
      children.push(
        h(
          "p",
          { key: "queued", role: "status", tabIndex: -1, ref: statusRef },
          shownDelivery === "unknown" ? "Delivery is unconfirmed."
            : reanswer ? choiceAckText(ackAt, Math.max(now, ackAt), shownDelivery)
            : shownDelivery === "sent" ? "Answer sent in this thread." : "Answer queued in this thread. ",
          shownDelivery === "unknown" ? h("button", { type: "button", onClick: () => void checkDelivery() }, "Check delivery")
            : !reanswer && !coding && !sending ? h("button", { type: "button", className: "el-choice-again",
              onClick: () => { outgoing.current = null; setQueued(false); } }, "Choose again") : null,
        ),
      );
    }
    const failure = error || (!queued && previous?.delivery === "failed" && previous.error);
    if (failure) children.push(h("p", { key: "error", role: "alert" }, failure));
    if (!compact) children.push(
      h(
        "details",
        { key: "fallback" },
        h("summary", null, "Text/mobile command"),
        h("code", { style: { overflowWrap: "anywhere" } }, `!choose ${prompt.id} ${prompt.options[0].id}`),
      ),
    );
    return h("article", { "data-el-choice": "", "aria-label": `${prompt.kind} choice` }, children);
  }

  const STEP_LABELS = { pending: "To do", in_progress: "In progress", blocked: "Blocked", skipped: "Skipped", done: "Done" };
  // Skipped steps leave the count; "x of y steps done" counts only the steps still meant to be done.
  function planCounts(items) {
    const done = items.filter((item) => item.status === "done").length;
    const skipped = items.filter((item) => item.status === "skipped").length;
    return { done, skipped, counted: items.length - skipped };
  }
  function planTimeLabel(iso) {
    const time = new Date(iso);
    const today = time.toDateString() === new Date().toDateString();
    return h("time", { dateTime: iso, title: time.toLocaleString() }, today
      ? time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : time.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));
  }
  function PlanIssueLink({ issue }) {
    const [error, setError] = React.useState("");
    const connection = messageSession({ react: React, service: ctx.relay });
    const viewer = connection?.session?.viewer;
    const scope = connection?.scope;
    const suffix = ":" + viewer;
    if (!ctx.navigation?.open || connection?.status !== "ready" || !HEX_64.test(viewer ?? "") ||
        typeof scope !== "string" || !scope.endsWith(suffix)) return h("span", { className: "el-step-key" }, issue);
    async function open() {
      setError("");
      const current = ctx.relay.snapshot();
      if (current.status !== "ready" || current.scope !== scope || current.session !== connection.session) {
        setError("Return to this community to open the issue.");
        return;
      }
      try {
        const result = await ctx.navigation.open({
          version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues",
          params: { issue }, scope: { communityOrigin: scope.slice(0, -suffix.length), viewer },
        });
        if (result?.status !== "opened") setError(result?.reason || "Buzz could not open the issue.");
      } catch { setError("Buzz could not open the issue."); }
    }
    return h(React.Fragment, null,
      h("button", { type: "button", className: "el-step-key el-step-link", "aria-label": `Open issue ${issue}`, onClick: open }, issue),
      error && h("span", { role: "alert" }, " ", error));
  }
  // The chat card: one line per step; a blocker and criterion open under their step.
  function PlanSteps({ items }) {
    return h("ol", { className: "el-work-plan-steps" }, items.map((item, index) => {
      const line = [h("span", { key: "title" }, item.text), h("small", { key: "state" }, STEP_LABELS[item.status])];
      const more = [
        item.status === "blocked" && item.blocker && h("p", { key: "blocker" }, h("strong", null, "Blocked by "), item.blocker.what,
          item.blocker.issue && " · ", item.blocker.issue && h(PlanIssueLink, { issue: item.blocker.issue })),
        item.criterion && h("p", { key: "criterion" }, h("strong", null, "Done when "), item.criterion),
      ].filter(Boolean);
      return h("li", { key: item.text + ":" + index, "data-state": item.status }, more.length
        ? h("details", null, h("summary", null, line), more) : line);
    }));
  }
  // The Work panel row: everything needed to judge a step stays visible; only finished steps fold.
  function PanelStep({ item, index, session, channelId, root, onEvidence, messageLink }) {
    const [open, setOpen] = React.useState(false);
    const [opened, setOpened] = React.useState(false);
    const evidence = item.evidence ?? [];
    const head = [
      h("span", { key: "n", className: "el-step-n" }, h("span", { className: "el-sr" }, "Step "), index + 1, h("span", { className: "el-sr" }, ":")),
      h("span", { key: "title", className: "el-step-title" }, item.text),
      h("span", { key: "state", className: "el-step-badge" }, STEP_LABELS[item.status]),
    ];
    const issue = (key) => key ? [" · ", h(PlanIssueLink, { key: "issue", issue: key })] : null;
    const body = [
      item.status === "blocked" && item.blocker && h("p", { key: "blocker", className: "el-step-blocker" },
        h("span", null, "Blocked by"), " ", item.blocker.what, item.blocker.note ? " — " + item.blocker.note : null, issue(item.blocker.issue),
        item.blocker.since ? [" · since ", h(React.Fragment, { key: "t" }, planTimeLabel(item.blocker.since))] : null),
      onEvidence && evidence.length > 0 && h("div", { key: "evidence", className: "el-step-evidence", role: "group", "aria-label": "Evidence" },
        evidence.map((ref, i) => h("button", { type: "button", key: i, onClick: () => onEvidence(ref, { index, title: item.text }) },
          ref.label ?? ("Open " + ref.kind + (evidence.length > 1 ? " " + (i + 1) : ""))))),
      item.questionEvent && h(StepQuestion, { key: "question", session, channelId, root, messageId: item.questionEvent, messageLink }),
      item.status !== "done" && item.status !== "skipped" && (item.waits ?? []).map((wait, i) => {
        const overdue = wait.until && Date.parse(wait.until) < Date.now();
        return h("p", { key: "wait" + i, className: "el-step-wait", "data-overdue": overdue ? "" : undefined },
          h("span", null, overdue ? "Overdue" : "Waiting on"), " ", wait.what, wait.note ? " — " + wait.note : null, issue(wait.issue),
          wait.until ? [" · due ", h(React.Fragment, { key: "t" }, planTimeLabel(wait.until))]
            : wait.since ? [" · since ", h(React.Fragment, { key: "t" }, planTimeLabel(wait.since))] : null);
      }),
      item.criterion && h("p", { key: "criterion", className: "el-step-criterion" }, h("span", null, "Done when"), " ", item.criterion),
      item.detail && h("p", { key: "detail", className: "el-step-detail" }, item.detail),
      item.results?.length > 0 && h("ul", { key: "results", className: "el-step-results", "aria-label": "Results" },
        item.results.map((result, i) => h("li", { key: i }, result.url
          ? h("a", { href: result.url, target: "_blank", rel: "noopener noreferrer" }, result.title, h("span", { className: "el-sr" }, " (opens in a new tab)"))
          : result.title,
          result.note ? " — " + result.note : null))),
      item.issue && h("p", { key: "issue", className: "el-step-issue" }, h("span", null, "Issue"), " ", h("span", { className: "el-step-key" }, item.issue)),

    ].flat().filter(Boolean);
    // A finished step's details, including any question read, mount once it is first opened and then stay mounted.
    if ((item.status === "done" || item.status === "skipped") && body.length) return h("li", { "data-state": item.status },
      h("details", { className: "el-step-fold", open, onToggle: (event) => { setOpen(event.currentTarget.open); if (event.currentTarget.open) setOpened(true); } },
        h("summary", { className: "el-step-head" }, head), opened ? h("div", { className: "el-step-body" }, body) : null));
    return h("li", { "data-state": item.status }, h("div", { className: "el-step-head" }, head),
      body.length ? h("div", { className: "el-step-body" }, body) : null);
  }
  // A question the step waits on, answered in place; the answer posts to the thread as before.
  function StepQuestion({ session, channelId, root, messageId, messageLink }) {
    const { snapshot } = useThreadRead(session, channelId, messageId, true);
    const row = snapshot?.targetStatus === "ready" ? snapshot.target : null;
    const valid = row && row.id === messageId && row.channelId === channelId && (row.threadRootId ?? row.id) === root &&
      parseChoice(row.sourceContent ?? row.content);
    return h("div", { className: "el-step-question" },
      valid ? h(ChoiceMessage, { message: row }) : snapshot && snapshot.targetStatus !== "loading"
        ? h("p", { role: "status" }, "This question is not available in the panel.") : null,
      messageLink && h("a", { className: "el-step-question-link", ...messageLink(messageId) }, "View question in chat"));
  }
  // The thread root's first line names the task; markers and markup are not part of the name.
  function threadTitle(row) {
    const line = String(row?.sourceContent ?? row?.content ?? "").replace(/<!--[\s\S]*?-->/g, "")
      .split("\n").map((text) => text.replace(/<\/?[A-Za-z][^<>]*>/g, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^\s*(?:[#>*+-]+\s*|\d+[.)]\s+)(?:\[[ xX]\]\s+)?/, "").replace(/[*`]|(^|\W)_+|_+(?=\W|$)/g, "$1").trim()).find(Boolean);
    return line ? (line.length > 120 ? line.slice(0, 119) + "…" : line) : null;
  }
  function updatedAt(row) {
    const value = [row?.editedAt, row?.createdAt].filter((time) => typeof time === "number" && Number.isFinite(time)).sort((a, b) => b - a)[0];
    return value === undefined ? null : new Date(value < 1e12 ? value * 1000 : value);
  }
  function WorkNow({ title, items, updated }) {
    const { done, skipped, counted } = planCounts(items);
    const currentIndex = items.findIndex((item) => item.status === "in_progress");
    const blockedIndex = items.findIndex((item) => item.status === "blocked");
    const nextIndex = items.findIndex((item) => item.status === "pending");
    const focus = currentIndex >= 0 ? ["Working on", currentIndex] : blockedIndex >= 0 ? ["Blocked at", blockedIndex]
      : nextIndex >= 0 ? ["Next", nextIndex] : null;
    const blocked = items.filter((item) => item.status === "blocked").length;
    const progress = counted === 0 ? "All steps skipped" : done === counted ? "All steps done" : `${done} of ${counted} steps done`;
    return h("header", { className: "el-work-now" },
      title ? h("h2", null, title) : null,
      h("p", { className: "el-work-progress" }, h("strong", null, progress), skipped && counted ? ` · ${skipped} skipped` : null,
        updated ? h(React.Fragment, null, " · Updated ", h("time", { dateTime: updated.toISOString(), title: updated.toLocaleString() },
          updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))) : null),
      counted ? h("progress", { max: counted, value: done, "aria-hidden": true }) : null,
      focus ? h("p", { className: "el-work-focus", "data-blocked": focus[0] === "Blocked at" ? "" : undefined },
        h("span", null, focus[0]), ` step ${focus[1] + 1}`) : null,
      blocked && focus?.[0] !== "Blocked at" ? h("p", { className: "el-work-focus", "data-blocked": "" },
        h("span", null, blocked === 1 ? "Blocked" : `${blocked} blocked`), ` · step ${blockedIndex + 1}`) : null);
  }
  function PlanSummary({ items, expanded = false, onEvidence, messageLink, panel, title, updated }) {
    const current = items.find((item) => item.status === "in_progress");
    const { done, counted } = planCounts(items);
    const [open, setOpen] = React.useState(expanded);
    if (panel) return h("section", { className: "el-work-plan", "data-el-choice": "", "aria-label": "Work plan" },
      h("style", null, CHOICE_CSS),
      h(WorkNow, { title, items, updated }),
      h("ol", { className: "el-work-plan-steps", role: "list" }, items.map((item, index) => h(PanelStep, { key: item.text + ":" + index, item, index,
        session: panel.session, channelId: panel.channelId, root: panel.root, onEvidence, messageLink }))));
    return h("details", { className: "el-work-plan", "data-el-choice": "", "data-compact-work-plan": expanded ? undefined : "", open,
      onToggle: (event) => setOpen(event.currentTarget.open) },
      h("style", null, CHOICE_CSS),
      h("summary", null, h("strong", null, "Work plan"), " · ", counted ? `${done} of ${counted} done` : "all skipped",
        current && !open ? h("span", { className: "el-work-plan-current" }, "Now: ", current.text) : null),
      h(PlanSteps, { items }));
  }
  function PlanMessage({ message }) {
    const items = parseCodingPlan(message.sourceContent ?? message.content);
    return items ? h(PlanSummary, { items, expanded: true }) : null;
  }
  // Exact reads let the host reconcile the author's edits and deletions,
  // even when the plan's original message has scrolled out of thread history.
  function useThreadRead(session, channelId, messageId, exact) {
    const [snapshot, setSnapshot] = React.useState(null);
    const reader = React.useRef(null);
    React.useEffect(() => {
      if (!messageId) return;
      const view = session.thread(channelId, messageId, { exact });
      reader.current = view;
      const update = () => setSnapshot(view.snapshot());
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); reader.current = null; view.dispose(); };
    }, [session, channelId, messageId, exact]);
    return { snapshot, reader };
  }
  function RetainedPlan({ session, channelId, root, anchor, panel, onEvidence, messageLink, title }) {
    const { snapshot } = useThreadRead(session, channelId, anchor.id, true);
    if (snapshot?.targetStatus === "error" || snapshot?.status === "error") {
      return h("small", { role: "status" }, "Could not refresh the work plan. Open its message in the thread.");
    }
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (!row || row.id !== anchor.id || row.authorId !== anchor.pubkey || row.channelId !== channelId || row.threadRootId !== root) {
      return panel ? h("p", { role: "status" }, !snapshot || snapshot.targetStatus === "loading" ? "Loading checklist…" : "This checklist is no longer available.") : null;
    }
    const items = parseCodingPlan(row.sourceContent ?? row.content);
    return items ? h(PlanSummary, { items, expanded: panel, onEvidence, messageLink, title, updated: panel ? updatedAt(row) : null,
      panel: panel ? { session, channelId, root } : null }) : panel ? h("p", null, "This message no longer contains a checklist.") : null;
  }
  // Drafts belong to the connected viewer session, thread and attached capture.
  // Keep pending delivery with the draft when the operator switches panes.
  const captureDrafts = new WeakMap();
  function captureStore(session) {
    if (captureDrafts.has(session)) return captureDrafts.get(session);
    const drafts = new Map(), listeners = new Set();
    const store = {
      get: (key) => drafts.get(key),
      set(key, value) {
        if (value) drafts.set(key, value); else drafts.delete(key);
        for (const listener of listeners) listener();
      },
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    };
    captureDrafts.set(session, store);
    return store;
  }
  function CaptureDiscussion({ session, channelId, root, item, media, reader, description }) {
    const store = captureStore(session);
    const key = JSON.stringify([channelId, root, item.key]);
    const draft = React.useSyncExternalStore(store.subscribe, () => store.get(key));
    const [notice, setNotice] = React.useState("");
    const trigger = React.useRef(null), input = React.useRef(null), focus = React.useRef(null);
    const active = draft?.state === "editing";
    function begin() {
      if (store.get(key)) return;
      const video = item.kind === "video" && media.current;
      if (video && !video.paused) video.pause();
      const seconds = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      setNotice("");
      focus.current = "draft";
      store.set(key, { state: "editing", text: "", seconds });
    }
    React.useLayoutEffect(() => {
      if (focus.current === "draft" && active) input.current?.focus();
      if (focus.current === "trigger" && !draft) trigger.current?.focus();
      focus.current = null;
    }, [active, Boolean(draft)]);
    function delivered(id) {
      if (store.get(key)?.id !== id) return;
      store.set(key, undefined);
      setNotice("Reply sent.");
    }
    async function checkDelivery(entry) {
      try {
        const rows = await readConfirmed(session, [{ ids: [entry.id], kinds: [9], "#h": [channelId], limit: 1 }]);
        if (rows.some((event) => event.id === entry.id && event.pubkey === session.viewer)) {
          delivered(entry.id);
          return;
        }
      } catch { /* A missing receipt leaves the original send pending. */ }
      if (store.get(key)?.id !== entry.id) return;
      const pending = session.outbox?.snapshot().find((event) => event.event.id === entry.id);
      if (pending?.delivery === "failed" || pending?.refused) {
        setNotice(pending.error || "Buzz could not send this reply.");
        store.set(key, { text: entry.text, seconds: entry.seconds, state: "editing" });
      } else store.set(key, { ...entry, state: "unknown" });
    }
    async function send(event) {
      event.preventDefault();
      const current = store.get(key);
      if (!current || current.state !== "editing" || !current.text.trim()) return;
      const source = reader.current?.snapshot();
      const row = source?.target;
      if (ctx.relay.snapshot().session !== session || source?.status === "error" || source?.targetStatus !== "ready" || row?.id !== item.messageId ||
        row.audience === "agents" || row.channelId !== channelId || (row.threadRootId ?? row.id) !== root ||
        uniqueCaptureKind(row, item.url) !== item.kind) {
        setNotice("This capture is no longer available to reply to.");
        return;
      }
      const content = (current.seconds === null ? "" : "[" + captureTime(current.seconds) + "] ") + current.text.trim();
      let id;
      const enqueue = () => {
        const mentions = HEX_64.test(row.authorId) && row.authorId !== session.viewer ? [row.authorId] : [];
        id = session.messages.reply(channelId, root, content, mentions, [], row.id, [], {}, item.url);
        store.set(key, { ...current, state: "sending", id });
        return id;
      };
      try {
        setNotice("");
        store.set(key, { ...current, state: "sending" });
        if (session.outbox) {
          await waitForOutboxDelivery(session.outbox, enqueue);
          delivered(id);
        } else {
          enqueue();
          store.set(key, { ...current, state: "queued", id });
        }
      } catch (error) {
        if (id && error.delivery !== "failed") { await checkDelivery({ ...current, id }); return; }
        store.set(key, { ...current, state: "editing" });
        setNotice(error.message || "Buzz could not send the reply.");
      }
    }
    if (!draft) return h(React.Fragment, null,
      h("button", { type: "button", ref: trigger, onClick: begin, "aria-label": `Discuss ${description || item.label}` }, "Discuss this capture"),
      notice && h("small", { role: "status" }, notice));
    if (!active) return h("p", { role: "status" }, draft.state === "unknown" ? "Buzz has not confirmed this reply. " :
      draft.state === "queued" ? "Reply queued in Buzz. " : "Sending reply…",
      (draft.state === "queued" || draft.state === "unknown") && h("button", { type: "button", onClick: () => checkDelivery(draft) }, "Check delivery"));
    return h("form", { className: "el-capture-discussion", onSubmit: send },
      h("label", null, "Reply about ", item.label, draft.seconds !== null ? " at " + captureTime(draft.seconds) : "",
        h("textarea", { ref: input, rows: 3, maxLength: 8000, value: draft.text,
          onInput: (event) => store.set(key, { ...draft, text: event.currentTarget.value }) })),
      h("button", { type: "submit", disabled: !draft.text.trim() }, "Send reply"),
      h("button", { type: "button", onClick: () => { focus.current = "trigger"; store.set(key, undefined); setNotice(""); } }, "Cancel"),
      notice && h("small", { role: "status" }, notice));
  }

  function EvidencePreview({ session, channelId, root, item, openMedia, messageLink, documents, snapshot, reader, seconds, description }) {
    const [failed, setFailed] = React.useState(false);
    const media = React.useRef(null);
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (snapshot?.status === "error" || snapshot?.targetStatus === "error") return h("p", { role: "status" },
      "Could not load the attachment. ", h("button", { type: "button", onClick: () => void reader.current?.refresh().catch(() => {}) }, "Retry"));
    if (!row && snapshot?.targetStatus !== "unavailable") return h("p", { role: "status" }, "Loading attachment…");
    const current = row && row.audience !== "agents" && row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.id === item.messageId && workEvidenceItems(row, documents).find((entry) => entry.key === item.key);
    if (!current) return h("p", { role: "status" }, "This evidence is no longer available in this thread.");
    if (current.kind === "review") return h("figure", null, h("figcaption", null, current.label),
      h("a", { className: "el-evidence-link", href: current.url, target: "_blank", rel: "noopener noreferrer" }, "Open full evidence review"));
    if (current.kind === "file") return h("figure", null, h("figcaption", null, current.label),
      h("a", { className: "el-evidence-link", ...messageLink(row.id) }, "View file in chat"));
    const attachment = row.attachments.find((file) => file.url === current.url && file.kind === current.kind);
    const src = session.media(attachment.url);
    const name = current.label;
    const caption = description || name;
    if (!src || failed) return h("p", { role: "status" }, "Buzz could not display ", name, ". ",
      src && h("button", { type: "button", onClick: () => setFailed(false) }, "Retry preview"));
    return h("figure", null,
      h("figcaption", null, caption, attachment.name && !caption.includes(attachment.name) && h("small", { className: "el-evidence-filename" }, attachment.name)),
      h("div", { className: "el-evidence-actions" },
        openMedia && attachment.kind !== "audio" && h("button", { type: "button", onClick: () => openMedia(row.id, attachment) }, "Open in viewer"),
        ["image", "video"].includes(attachment.kind) && h(CaptureDiscussion, { session, channelId, root, item: current, media, reader, description })),
      attachment.kind === "image"
      ? h("img", { src, alt: name, onError: () => setFailed(true) })
      : h(attachment.kind, { src, ref: media, controls: true, preload: "metadata", "aria-label": name, onError: () => setFailed(true),
        onLoadedMetadata: (event) => {
          const time = seconds ?? captureStore(session).get(JSON.stringify([channelId, root, item.key]))?.seconds;
          if (time != null && Number.isFinite(time)) event.currentTarget.currentTime = time;
        } }));
  }
  function useCaptureDocuments(session, posts) {
    const urls = new Set(posts.flatMap((post) => (post.attachments ?? []).filter(isCaptureDocument).map((file) => file.url)));
    const sources = JSON.stringify([...urls].sort());
    const [documents, setDocuments] = React.useState(() => new Map());
    const [retry, setRetry] = React.useState(0);
    const cache = React.useRef(new Map());
    React.useEffect(() => {
      const controller = new AbortController();
      const current = cache.current;
      const wanted = new Set(JSON.parse(sources));
      for (const url of current.keys()) if (!wanted.has(url)) current.delete(url);
      if (current.size !== documents.size) setDocuments(new Map(current));
      async function load() {
        for (const url of wanted) {
          if (current.has(url)) continue;
          let doc;
          try {
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
            doc = await readCaptureDocument(session, url, signal);
          }
          catch { doc = null; }
          if (controller.signal.aborted) return;
          current.set(url, doc);
          setDocuments(new Map(current));
        }
      }
      void load();
      return () => controller.abort();
    }, [session, sources, retry]);
    const loading = [...urls].some((url) => !documents.has(url));
    const failed = [...urls].filter((url) => documents.has(url) && !documents.get(url));
    function retryMetadata() {
      for (const url of failed) cache.current.delete(url);
      setDocuments(new Map(cache.current));
      setRetry((count) => count + 1);
    }
    return { documents, loading, failed, retryMetadata };
  }
  function WorkEvidence({ session, channelId, root, openMedia, selection, select, messageLink }) {
    const { snapshot, reader } = useThreadRead(session, channelId, root, false);
    const rows = [...(snapshot?.replies ?? [])].reverse();
    if (snapshot?.root) rows.push(snapshot.root);
    const posts = rows.filter((row) => row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.audience !== "agents");
    const { filter, item } = selection;
    // An exact read keeps the selected capture and its metadata together as chat advances.
    const exact = useThreadRead(session, channelId, item?.messageId, true);
    const retained = exact.snapshot?.targetStatus === "ready" && exact.snapshot.target;
    if (retained && retained.id === item?.messageId && retained.channelId === channelId && retained.audience !== "agents" &&
        (retained.threadRootId === root || retained.id === root) && !posts.some((row) => row.id === retained.id)) posts.push(retained);
    const { documents, loading, failed, retryMetadata } = useCaptureDocuments(session, posts);
    const files = posts.flatMap((row) => workEvidenceItems(row, documents));
    if (item && !files.some((file) => file.key === item.key)) files.push(item);
    const categories = [...new Set(files.flatMap((file) => file.categories))].sort(evidenceCategoryOrder);
    const category = categories.includes(filter) || loading ? filter : null;
    const visible = category ? files.filter((file) => file.categories.includes(category)) : files;
    const active = visible.find((file) => file.key === item?.key) ?? visible[0];
    React.useEffect(() => {
      if (loading) return;
      if (active?.key !== item?.key || filter !== category || (active && item &&
        (active.label !== item.label || active.categories.join() !== item.categories.join()))) {
        select({ filter: category, item: active ?? null });
      }
    }, [loading, active?.key, active?.label, active?.categories.join(), category, filter, item, select]);
    const pickerLabels = evidencePickerLabels(visible, category);
    const categoryGroups = [
      ["Device", categories.filter((name) => ["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
      ["Evidence", categories.filter((name) => !["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
    ];
    const title = snapshot?.root?.id === root && snapshot.root.channelId === channelId && snapshot.root.audience !== "agents" ? threadTitle(snapshot.root) : null;
    const activeIndex = visible.findIndex((entry) => entry.key === active?.key);
    const displayLabel = pickerLabels[activeIndex];
    const description = displayLabel && pickerLabels.filter((label) => label === displayLabel).length > 1
      ? `${displayLabel} · item ${activeIndex + 1} of ${visible.length}` : displayLabel;
    function chooseCategory(next) {
      const first = !next || active?.categories.includes(next) ? active : files.find((entry) => entry.categories.includes(next));
      select({ filter: next, item: first });
    }
    return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      categories.some((value) => value !== "Other evidence") && h(React.Fragment, null,
      h("label", { className: "el-evidence-filter" }, "Filter evidence",
        h("select", { value: category ?? "", onChange: (e) => chooseCategory(e.target.value || null) },
          h("option", { value: "" }, "All evidence"),
          categoryGroups.filter(([, values]) => values.length).map(([label, values]) =>
            h("optgroup", { key: label, label }, values.map((name) => h("option", { key: name, value: name }, name)))))),
      h("div", { className: "el-evidence-categories", role: "group", "aria-label": "Evidence category" },
        [null, ...categories].map((value) => h("button", { key: value ?? "all", type: "button", "aria-pressed": category === value,
          onClick: () => chooseCategory(value) }, value ?? "All evidence")))),
      loading && h("small", { role: "status" }, "Reading capture metadata…"),
      failed.length > 0 && h("p", { role: "status" }, "Could not read capture metadata. ",
        h("button", { type: "button", onClick: retryMetadata }, "Retry metadata")),
      visible.length > 1 && h("label", { className: "el-evidence-picker" }, "Evidence item", h("select", { value: active.key,
        onChange: (e) => select({ filter: category, item: visible.find((file) => file.key === e.target.value) }) },
        visible.map((file, i) => h("option", { key: file.key, value: file.key }, (i + 1) + ". " + pickerLabels[i])))),
      active && h(EvidencePreview, { key: active.key, session, channelId, root, item: active, openMedia, messageLink, documents, description,
        snapshot: active.messageId === item?.messageId ? exact.snapshot : null, reader: exact.reader }),
      snapshot?.status === "error" ? h("p", { role: "status" }, "Could not load this thread’s evidence. ",
        h("button", { type: "button", onClick: () => void reader.current?.refresh().catch(() => {}) }, "Retry"))
        : !active && h("p", { role: "status" }, !snapshot || snapshot.status !== "ready" ? "Loading evidence…"
          : snapshot.canLoadMore || snapshot.limited ? "No evidence in the loaded messages." : "No evidence attached or linked in this thread yet. Images, recordings and review links shared in its messages appear here."),
      snapshot?.canLoadMore && h("button", { type: "button", disabled: snapshot.status === "loading",
        onClick: () => void reader.current?.loadMore().catch(() => {}) }, "Load more messages"));
  }
  function CaptureReplyAccessory({ message, open }) {
    const [error, setError] = React.useState(false);
    if (!isCaptureReply(message)) return null;
    const time = captureReplyTime(message.content);
    return h(React.Fragment, null, h("button", { type: "button", onClick: () => setError(!open(CAPTURE_PANEL + message.id)) },
      time === null ? "Open capture" : "Open capture at " + captureTime(time)),
      error && h("small", { role: "status" }, "Could not open this capture here. Reopen its thread and try again."));
  }
  function DiscussedCapture({ target, context, close }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    if (connection.status !== "ready" || !context?.rootId) return h("p", { role: "status" }, "Open this reply in its Buzz thread.");
    return h(DiscussedCaptureBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId, target]),
      session: connection.session, scope: connection.scope, close, channelId: context.channelId, root: context.rootId, openMedia: context.openMedia, noteId: target.slice(CAPTURE_PANEL.length) });
  }
  function DiscussedCaptureBody({ session, scope, close, channelId, root, noteId, openMedia }) {
    const [openError, setOpenError] = React.useState("");
    const note = useThreadRead(session, channelId, noteId, true);
    const reply = note.snapshot?.targetStatus === "ready" && note.snapshot.target;
    const valid = reply?.id === noteId && reply.channelId === channelId && reply.threadRootId === root &&
      reply.audience !== "agents" && isCaptureReply(reply);
    const source = useThreadRead(session, channelId, valid ? reply.replyParentId : null, true);
    const row = source.snapshot?.targetStatus === "ready" && source.snapshot.target;
    const readable = valid && row?.id === reply.replyParentId && row.channelId === channelId &&
      (row.threadRootId ?? row.id) === root && row.audience !== "agents";
    const { documents } = useCaptureDocuments(session, readable ? [row] : []);
    const kind = readable && uniqueCaptureKind(row, reply.mediaTargetUrl);
    const item = (kind === "image" || kind === "video") && workEvidenceItems(row, documents)
      .find((file) => file.url === reply.mediaTargetUrl && file.kind === kind);
    const failed = [note, ...(valid ? [source] : [])].find(({ snapshot }) => snapshot?.status === "error" || snapshot?.targetStatus === "error");
    if (failed) return h("p", { role: "status" }, "Could not load this capture. ",
      h("button", { type: "button", onClick: () => void failed.reader.current?.refresh().catch(() => {}) }, "Retry"));
    const loading = [note, ...(valid ? [source] : [])].some(({ snapshot }) => !snapshot || snapshot.targetStatus === "loading");
    if (loading) return h("p", { role: "status" }, "Loading capture…");
    if (!item) return h("p", { role: "status" }, "This capture is no longer available in this thread.");
    return h("section", { className: "el-work-details", "data-el-choice": "", "aria-label": "Referenced capture" },
      h("style", null, CHOICE_CSS),
      h("blockquote", null, threadTitle(reply)),
      h("a", { className: "el-evidence-link", ...workMessageLink({ session, scope, channelId, root, messageId: noteId, close, setOpenError }) }, "Back to reply in thread"),
      openError && h("p", { role: "alert" }, openError),
      h(EvidencePreview, { key: item.key, session, channelId, root, item, openMedia, documents,
        snapshot: source.snapshot, reader: source.reader, seconds: item.kind === "video" ? captureReplyTime(reply.content) : null }));
  }
  // In a covering mobile dock, reveal the destination in chat. On desktop the work panel can stay beside it.
  function workMessageLink({ session, scope, channelId, root, messageId, close, setOpenError, keepDetails = false }) {
    const query = new URLSearchParams({ channel: channelId, id: messageId, thread: root });
    async function open(event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setOpenError("");
      try {
        const current = ctx.relay.snapshot();
        if (current.status !== "ready" || current.session !== session || current.scope !== scope ||
          !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open the message.");
        const dock = event.currentTarget.closest("[data-panel-dock]");
        const covering = Boolean(dock && window.getComputedStyle(dock).position === "absolute");
        if (covering) close?.();
        const result = await ctx.navigation.open({ version: 1, kind: "conversation",
          scope: { communityOrigin: scope.slice(0, -(session.viewer.length + 1)), viewer: session.viewer },
          channelId, messageId, threadRootId: root, context: "channel",
          ...(keepDetails && !covering ? { detail: { target: "enrichlayer.coding:work-details", rootId: root } } : {}) });
        if (result?.status !== "opened") throw new Error(navigationFailure(result?.reason, "Buzz could not open this message in its thread."));
      } catch (cause) { setOpenError(cause instanceof Error ? cause.message : String(cause)); }
    }
    return { href: "buzz://message/?" + query, onClick: open };
  }
  function WorkDetails({ context, close }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    if (connection.status !== "ready") return h("p", { role: "status" }, "Connect to Buzz to view work details.");
    if (!context?.channelId || !context.rootId) return h("p", null, "Open a work thread to see its checklist and evidence.");
    return h(WorkDetailsBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId]),
      session: connection.session, scope: connection.scope, context, close });
  }
  // One thread read serves the questions and names the task in the plan header.
  function ChecklistView({ session, channelId, root, questionLink, openStepEvidence, messageLink }) {
    const thread = useThreadRead(session, channelId, root, false);
    return h(React.Fragment, null,
      h(ThreadPlan, { session, channelId, threadRootId: root, panel: true, onEvidence: openStepEvidence, messageLink,
        title: threadTitle(thread.snapshot?.root?.id === root && thread.snapshot.root.channelId === channelId &&
          thread.snapshot.root.audience !== "agents" ? thread.snapshot.root : null) }),
      h(OperatorQuestions, { session, channelId, root, renderLink: questionLink, thread }));
  }
  function WorkDetailsBody({ session, scope, context, close }) {
    const [mode, setMode] = React.useState("Checklist");
    const evidenceTab = React.useRef(null);
    const checklistTab = React.useRef(null);
    const [selection, select] = React.useState({ filter: null, item: null });
    const [openError, setOpenError] = React.useState("");
    const { channelId, rootId: root, openMedia } = context;
    const messageLink = (messageId) => workMessageLink({ session, scope, channelId, root, messageId, close, setOpenError, keepDetails: true });
    const [sourceStep, setSourceStep] = React.useState(null);
    function openStepEvidence(ref, step) {
      setSourceStep({ ...step, sourceKey: JSON.stringify([ref.messageId, ref.kind, ref.url]) });
      const key = JSON.stringify([ref.messageId, ref.kind, ref.url]);
      select({ filter: null, item: { ...ref, key, label: ref.label ?? "Referenced evidence", categories: [] } });
      setMode("Evidence");
      evidenceTab.current?.focus();
    }
    function questionLink({ title, state, answer, messageId }) {
      const done = state === "Answered";
      return h("a", messageLink(messageId),
        h("span", { className: "el-question-check", "data-complete": done, "aria-hidden": true }, done ? "✓" : state === "Cancelled" ? "–" : ""),
        h("span", null, h("span", { className: "el-question-label" }, title), h("small", null, answer ? state + " · " + answer : state)),
        h("span", { "aria-hidden": true }, "→"));
    }
    return h("section", { "data-el-choice": "", className: "el-work-details", "aria-label": "Work details" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { role: "group", "aria-label": "Work panel view", className: "el-choice-tabs" },
        ["Checklist", "Evidence"].map((label) => h("button", { key: label, ref: label === "Evidence" ? evidenceTab : checklistTab, type: "button", "aria-pressed": mode === label,
          "data-selected": mode === label, onClick: () => setMode(label) }, label))),
      mode === "Evidence" && sourceStep && sourceStep.sourceKey === selection.item?.key &&
        h("p", { className: "el-step-source" }, h("button", { type: "button", "data-el-button": "link", onClick: () => {
          setMode("Checklist");
          checklistTab.current?.focus();
        } }, "Back to checklist"), `Step ${sourceStep.index + 1} · ${sourceStep.title}`),
      mode === "Checklist" ? h(ChecklistView, { session, channelId, root, questionLink, openStepEvidence, messageLink })
        : h(WorkEvidence, { session, channelId, root, openMedia, selection, select, messageLink }),
      openError && h("p", { role: "alert" }, openError));
  }
  // Resolve a shared question against its creation before showing it to an operator.
  // The index uses the same verified parts and answers as the full checklist.
  function useSharedQuestionParts(session, heads) {
    const [parts, setParts] = React.useState(() => new Map());
    const cache = React.useRef(new Map());
    const sources = JSON.stringify(heads.map(({ id, h, root, d }) => [id, h, root, d]));
    React.useEffect(() => {
      let live = true;
      const requests = JSON.parse(sources);
      const wanted = new Set(requests.map(([id]) => id));
      for (const id of cache.current.keys()) if (!wanted.has(id)) cache.current.delete(id);
      async function load() {
        for (const [id, channelId, root, d] of requests) {
          if (cache.current.has(id)) continue;
          let rows;
          try {
            const artifact = await readPromptArtifact(session, channelId, root, d);
            const { prompt, permission } = resolvedArtifactPrompt(artifact);
            const state = { open: "Needs an answer", answered: "Answered", cancelled: "Cancelled" }[prompt?.state];
            rows = prompt && !permission ? prompt.questions.map((part) => ({ key: d + "/" + part.id,
              title: part.question, state, answer: prompt.answer?.[part.id]?.join(", "), messageId: root })) : [];
          } catch { rows = null; }
          if (!live) return;
          cache.current.set(id, rows);
          setParts(new Map(cache.current));
        }
      }
      void load();
      return () => { live = false; };
    }, [session, sources]);
    return parts;
  }

  function submittedChoice(row, prompt, replies, root) {
    for (const { row: reply, response } of replies) {
      if ((reply.signerId ?? reply.authorId) === (row.signerId ?? row.authorId) || reply.createdAt < row.createdAt ||
          (reply.replyParentId && reply.replyParentId !== root && reply.replyParentId !== row.id)) continue;
      const [ids, other] = response.answer.split(/(?:^|,)other:([\s\S]*)/);
      const selected = ids ? ids.split(",") : [];
      if (other !== undefined) {
        if (!prompt.allowOther) continue;
        selected.push("other");
      }
      if (selected.length !== new Set(selected).size) continue;
      try { choiceResponse(prompt, selected, other); } catch { continue; }
      const answer = selected.map((id) => id === "other" && other !== undefined ? other.trim() : prompt.options.find((item) => item.id === id).label).join(", ");
      return { answer, messageId: reply.replyParentId === row.id ? reply.id : row.id };
    }
    return null;
  }
  function MarkedQuestionItem({ session, row, prompt, submitted, receipt, final, root, renderLink }) {
    const [verified, setVerified] = React.useState(null);
    React.useEffect(() => {
      if (!receipt) return;
      let current = true;
      async function verify() {
        const read = (id) => readConfirmed(session, [{ kinds: [9], "#h": [row.channelId], ids: [id], limit: 1 }])
          .then((events) => events.find((event) => event.id === id && deliveredEvent(event)));
        const anchor = await read(row.id);
        const answerId = anchor && inCodingThread(anchor, row.channelId, root) && acceptedCodingAnswerId(receipt, anchor);
        const event = answerId && await read(answerId);
        const answer = event && codingAnswerFromEvent(event, anchor, prompt);
        if (!answer) return null;
        const parent = event.tags.find(([name, , , marker]) => name === "e" && marker === "reply")?.[1];
        return { answer: answer.answer, messageId: parent === row.id ? event.id : row.id };
      }
      void verify().then((answer) => { if (current) setVerified({ answer }); },
        () => { if (current) setVerified({ answer: null }); });
      return () => { current = false; };
    }, [session, row.channelId, root, row.id, receipt?.id, row.sourceContent, row.content]);
    const state = receipt ? !verified ? "Checking answer" : verified.answer ? "Answered" : "Answer unavailable"
      : final ? askStateLabel(final.state) : submitted ? "Submitted" : "Needs an answer";
    const result = receipt ? verified?.answer : submitted;
    return h("li", null, renderLink({ key: row.id, title: prompt.title, state, answer: result?.answer, messageId: result?.messageId ?? row.id }));
  }

  function OperatorQuestions({ session, channelId, root, renderLink, openQuestion, agent, thread }) {
    const compact = Boolean(openQuestion);
    const own = useThreadRead(session, channelId, thread ? null : root, false);
    const { snapshot, reader } = thread ?? own;
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => watchPromptChannel(session, channelId, setChannel, compact), [session, channelId, compact]);
    const unavailable = channel.status === "restricted" || channel.status === "error" || snapshot?.status === "error";
    const loading = !snapshot || snapshot.resumed || snapshot.status === "idle" || channel.status === "loading";
    const rows = unavailable || loading ? [] : [snapshot.root, ...snapshot.replies].filter((row) =>
      deliveredEvent(row) && row.audience !== "agents" && row.channelId === channelId &&
      (row.id === root || row.threadRootId === root));
    const replies = new Map();
    const questions = new Map();
    const ids = new Set();
    const ambiguous = new Set();
    for (const row of rows) {
      const content = row.sourceContent ?? row.content;
      const prompt = parseChoice(content);
      if (prompt?.kind === "question") {
        if (ids.has(prompt.id)) ambiguous.add(prompt.id);
        ids.add(prompt.id);
        questions.set(row.id, prompt);
      }
      const response = parseChoiceResponse(content);
      if (response) {
        if (!replies.has(response.promptId)) replies.set(response.promptId, []);
        replies.get(response.promptId).push({ row, response });
      }
    }
    const records = [];
    const sharedHeads = [];
    const entries = rows.map((row) => ({ id: row.id, author: row.signerId ?? row.authorId,
      content: row.sourceContent ?? row.content, at: row.createdAt }));
    for (const row of rows) {
      if (agent && (row.signerId ?? row.authorId) !== agent) continue;
      const heads = channel.anchors.get(row.id) ?? [];
      const shared = heads.filter((head) => head.type === AGENT_PROMPT_TYPE);
      if (shared.length) {
        for (const head of shared) {
          const parsed = parseAgentPrompt(head.content, head.pubkey);
          if (parsed && !parsed.raw.permission) {
            records.push({ head });
            sharedHeads.push(head);
          }
        }
        continue;
      }
      const prompt = questions.get(row.id);
      if (!prompt) continue;
      const receipt = heads.find((head) => head.type === CODING_ANSWER_TYPE && head.d === prompt.id &&
        head.pubkey === (row.signerId ?? row.authorId))?.event;
      const matching = replies.get(prompt.id) ?? [];
      const submitted = submittedChoice(row, prompt,
        ambiguous.has(prompt.id) ? matching.filter((entry) => entry.row.replyParentId === row.id) : matching, root);
      const final = askFinalState(askStateLines(row.id, row.signerId ?? row.authorId, entries));
      records.push({ row, prompt, receipt, submitted, final });
    }
    const parts = useSharedQuestionParts(session, sharedHeads);
    const more = snapshot?.canLoadMore;
    const pending = loading || snapshot?.status === "loading";
    const open = [];
    const items = [];
    const openItems = [];
    let incomplete = Boolean(more || snapshot?.limited);
    for (const record of records) {
      if (record.head) {
        const rows = parts.get(record.head.id);
        if (!rows) {
          incomplete = true;
          if (!compact) items.push(h("li", { key: record.head.id, role: "status" },
            rows === null ? "Could not read the shared question." : "Loading shared question…"));
          continue;
        }
        for (const part of rows) {
          const waiting = part.state === "Needs an answer";
          if (waiting) open.push(part);
          if (!compact) (waiting ? openItems : items).push(h("li", { key: part.key }, renderLink(part)));
        }
      } else {
        const { row, prompt, submitted, receipt, final } = record;
        // Open means no final state line from the asking session and no !choose reply or receipt.
        const waiting = !submitted && !receipt && !final;
        if (waiting) open.push({ title: prompt.title, messageId: row.id });
        if (!compact) (waiting ? openItems : items).push(h(MarkedQuestionItem, { key: row.id + ":" + (receipt?.id ?? ""),
          session, row, prompt, submitted, receipt, final, root, renderLink }));
      }
    }
    if (compact) {
      if (!open.length || pending || unavailable || channel.status !== "ready") return null;
      const label = open.length === 1 ? "1 question needs you" : open.length + " questions need you";
      const target = open[0].messageId;
      return h("button", { type: "button", className: "el-deck-question-shortcut", "data-question-shortcut": target,
        onClick: () => openQuestion(target) },
        h("strong", null, label + (incomplete ? " in loaded messages" : "")),
        h("span", null, open[0].title));
    }
    items.unshift(...openItems);
    // An empty section would lead the panel with nothing to do; say nothing until there is a question.
    if (!items.length && !unavailable && !more) return null;
    return h("section", { className: "el-operator-questions", "aria-label": "Questions for you" },
      h("h2", null, openItems.length ? `Questions for you · ${openItems.length} open` : "Questions for you"),
      items.length ? h("ul", null, items) : h("p", { role: "status" }, unavailable ? "Could not load questions for this thread."
        : pending ? "Loading questions…" : "No questions in the loaded messages."),
      !unavailable && items.length > 0 && snapshot?.limited && !more && h("p", null, "Showing questions in the loaded messages."),
      !unavailable && more && h("button", { type: "button", disabled: pending,
        onClick: () => void reader.current?.loadMore().catch(() => {}) }, "Load more questions"));
  }

  function ThreadPlan({ session, channelId, threadRootId, panel = false, onEvidence, messageLink, title }) {
    const [anchors, setAnchors] = React.useState([]);
    const [status, setStatus] = React.useState("loading");
    React.useEffect(() => {
      if (!threadRootId || !session.observe || !session.thread) return;
      const view = session.observe([{ kinds: [9], "#h": [channelId], "#e": [threadRootId], "#t": [PLAN_TAG], limit: 16 }]);
      const update = () => {
        const latest = new Map();
        const snapshot = view.snapshot();
        setStatus(snapshot.status);
        for (const event of snapshot.events) {
          if (!deliveredEvent(event) || !inCodingThread(event, channelId, threadRootId) || !parseCodingPlan(event.content) ||
              !event.tags.some(([name, value]) => name === "t" && value === PLAN_TAG)) continue;
          const previous = latest.get(event.pubkey);
          if (!previous || previous.created_at < event.created_at || (previous.created_at === event.created_at && previous.id < event.id))
            latest.set(event.pubkey, event);
        }
        setAnchors([...latest.values()]);
      };
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); view.dispose(); };
    }, [session, channelId, threadRootId]);
    if (!threadRootId) return null;
    if (panel && !anchors.length) return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      h("p", { role: "status" }, status === "error" ? "Could not load this thread’s checklist."
        : status === "loading" || status === "idle" ? "Loading checklist…" : "The agent hasn’t posted a checklist in this thread yet."));
    return h(React.Fragment, null, anchors.map((anchor, index) =>
      h(RetainedPlan, { key: anchor.id, session, channelId, root: threadRootId, anchor, panel, onEvidence, messageLink,
        title: index === 0 ? title : null })));
  }
  // The round links to its original questions, which own all answer controls.
  function RoundMessage({ message }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const content = message.sourceContent ?? message.content;
    const round = parseAskRound(content);
    const [events, setEvents] = React.useState(emptyThreadEvents);
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setEvents(emptyThreadEvents);
      if (!session?.observe || !HEX_64.test(message.id)) return;
      // Without the thread read the summary text below is still the whole round.
      try { return watchChoiceThread(session, message.channelId, message.id, setEvents); } catch { /* text remains */ }
    }, [session, message.channelId, message.id]);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session) return watchPromptChannel(session, message.channelId, setChannel);
    }, [session, message.channelId]);
    if (!round) return h("span", null, message.content);
    const delivered = session ? events.filter(event => deliveredEvent(event) && inCodingThread(event, message.channelId, message.id)) : [];
    const entries = delivered.map(askEntry);
    const questions = [];
    const promptCounts = new Map();
    const replies = new Map();
    for (const event of delivered) {
      const prompt = parseChoice(event.content);
      if (prompt?.kind === "question" && event.id !== message.id) {
        promptCounts.set(prompt.id, (promptCounts.get(prompt.id) ?? 0) + 1);
        if (event.pubkey === (message.signerId ?? message.authorId)) questions.push({ event, prompt });
      }
      const response = parseChoiceResponse(event.content);
      if (response) {
        if (!replies.has(response.promptId)) replies.set(response.promptId, []);
        const replyParentId = event.tags.find(([name, , , marker]) => name === "e" && marker === "reply")[1];
        replies.get(response.promptId).push({ row: { id: event.id, authorId: event.pubkey, createdAt: event.created_at, replyParentId }, response });
      }
    }
    const records = questions.sort((a, b) => a.event.created_at - b.event.created_at || a.event.id.localeCompare(b.event.id))
      .map(({ event, prompt }) => {
        const candidates = replies.get(prompt.id) ?? [];
        const matched = promptCounts.get(prompt.id) > 1 ? candidates.filter(({ row }) => row.replyParentId === event.id) : candidates;
        const submitted = submittedChoice({ id: event.id, authorId: event.pubkey, createdAt: event.created_at }, prompt, matched, message.id);
        const receipt = channel.anchors.get(event.id)?.some(head => acceptedCodingAnswerId(head.event, event));
        const final = askFinalState(askStateLines(event.id, event.pubkey, entries));
        return { event, prompt, waiting: !submitted && !receipt && !final && channel.status === "ready" };
      });
    const pending = records.filter(q => q.waiting);
    const partial = records.length < round.total;
    const showSummary = partial || channel.status !== "ready";
    const first = pending[0] ?? records[0];
    const action = q => h(QuestionLink, { session, channelId: message.channelId, root: message.id, anchor: q.event.id },
      q.waiting ? "Answer in thread" : "View question");
    return h("article", { "data-el-choice": "", className: "el-operator-index", "aria-label": "Question round" },
      h("style", null, CHOICE_CSS),
      h("strong", { role: "status" }, pending.length ? `${pending.length} blocking question${pending.length === 1 ? "" : "s"}` :
        showSummary ? "Question round" : "No questions waiting"),
      first ? h("div", { className: "el-operator-index-line" }, h("span", null, first.prompt.title), action(first)) : null,
      showSummary && round.text ? h("p", { className: "el-choice-body" }, round.text) : null,
      partial && records.length > 0 ? h("small", null, `Showing ${records.length} of ${round.total} questions.`) : null,
      records.length > 1 ? h("details", null, h("summary", null, `All ${records.length} questions`),
        h("ol", null, records.map(q => h("li", { key: q.event.id }, q.prompt.title, " · ", action(q))))) : null);
  }

  function ChoiceReply({ message }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" ? connection.session : null;
    const root = message.threadRootId;
    const [events, setEvents] = React.useState(emptyThreadEvents);
    React.useEffect(() => {
      setEvents(emptyThreadEvents);
      if (session?.observe && root) return watchChoiceThread(session, message.channelId, root, setEvents);
    }, [session, message.channelId, root]);
    const response = events.find((row) => row.id === message.id && row.pubkey === message.authorId && deliveredEvent(row));
    const command = parseChoiceResponse(message.sourceContent ?? message.content);
    for (const event of response && command ? events : []) {
      if (!inCodingThread(event, message.channelId, root)) continue;
      const prompt = parseChoice(event.content);
      if (prompt?.id !== command.promptId) continue;
      const answer = codingAnswerFromEvent(response, event, prompt);
      if (answer) return h("div", null, h("span", null, "Selected ", h("strong", null, answer.answer)),
        h("details", null, h("summary", null, "Original reply"), h("code", null, message.sourceContent ?? message.content)));
    }
    return command ? h("details", null, h("summary", null, "Coding prompt reply"), h("code", null, message.sourceContent ?? message.content)) : h("span", null, message.content);
  }

  ctx.conversation.registerMessage({
    id: "remote-coding-choice",
    title: "Remote coding choice",
    matches: (message) => parseChoice(message.sourceContent ?? message.content) !== null,
    component: ChoiceMessage,
  });
  ctx.conversation.registerAccessory({
    id: "native-agent-prompt",
    title: "Agent question",
    placement: "message",
    component: NativePromptAccessory,
  });
  ctx.conversation.registerMessage({
    id: "agent-prompt-suggestions",
    title: "Agent prompt suggestions",
    matches: (message) => parsePromptSuggestions(message.sourceContent ?? message.content) !== null,
    component: SuggestionMessage,
  });
  ctx.conversation.registerMessage({
    id: "work-plan", title: "Work plan",
    matches: (message) => Boolean(parseCodingPlan(message.sourceContent ?? message.content)), component: PlanMessage,
  });
  ctx.conversation.registerMessage({
    id: "choice-reply", title: "Selected answer",
    matches: (message) => Boolean(message.threadRootId && parseChoiceResponse(message.sourceContent ?? message.content)), component: ChoiceReply,
  });
  ctx.conversation.registerMessage({
    id: "operator-question", title: "Operator question",
    matches: message => Boolean(operatorAnchor(message)), component: OperatorQuestionMessage,
  });
  ctx.conversation.registerMessage({
    id: "operator-round", title: "Operator questions",
    matches: message => Boolean(parseOperatorRound(message.sourceContent ?? message.content)), component: OperatorRound,
  });
  ctx.conversation.registerMessage({
    id: "question-round", title: "Question round",
    matches: (message) => Boolean(message && !message.threadRootId && parseAskRound(message.sourceContent ?? message.content)), component: RoundMessage,
  });
  ctx.conversation.registerAccessory({
    id: "thread-work-plan", title: "Work plan", placement: "composer", component: ThreadPlan,
  });
  ctx.conversation.registerAccessory({
    id: "blocking-operator-question", title: "Blocking Operator questions", placement: "composer", component: ChannelQuestionShortcut,
  });
  ctx.conversation.registerAccessory({ id: "capture-reply", title: "Referenced capture", placement: "message", component: CaptureReplyAccessory });
  function PermissionDecisionFeed({ scope, onSnapshot, refresh }) {
    const connection = messageSession({ react: React, service: ctx.relay });
    const session = connection.status === "ready" && connection.scope === scope ? connection.session : null;
    const list = React.useSyncExternalStore(session?.channels?.subscribeList ?? noopPermissionSubscribe,
      session?.channels?.list ?? emptyPermissionChannels, session?.channels?.list ?? emptyPermissionChannels);
    const channels = JSON.stringify((list?.channels ?? []).filter((row) => !row.cached).map((row) => row.id).sort());
    const ready = list?.status === "ready" || (list?.status == null && list?.channels?.length > 0);
    React.useEffect(() => { session?.channels?.ensureList?.(); }, [session]);
    React.useEffect(() => {
      let live = true;
      if (typeof onSnapshot !== "function") return undefined;
      if (!session || !ready) {
        const waiting = connection.status === "connecting" || (session?.channels?.list && list?.status !== "error");
        onSnapshot({ status: waiting ? "loading" : "error", items: [] });
        return undefined;
      }
      onSnapshot({ status: "loading", items: [] });
      readPermissionDecisionFeed(session, JSON.parse(channels)).then(
        (snapshot) => { if (live) onSnapshot(snapshot); },
        () => { if (live) onSnapshot({ status: "error", items: [] }); });
      return () => { live = false; };
    }, [session, scope, ready, channels, refresh, connection.status, list?.status, onSnapshot]);
    return null;
  }
  const noopPermissionSubscribe = () => () => {};
  const emptyPermissionChannels = () => null;
  ctx.panels?.register({ id: "decision-feed", title: "Permission requests", matches: (target) => target === "enrichlayer.coding:decision-feed",
    component: PermissionDecisionFeed });
  ctx.panels?.register({ id: "discussed-capture", title: "Evidence", matches: (target) => typeof target === "string" &&
    target.startsWith(CAPTURE_PANEL) && HEX_64.test(target.slice(CAPTURE_PANEL.length)), component: DiscussedCapture });
  ctx.panels?.register({ id: "question-shortcut", title: "Pending questions", matches: (target) => target === "enrichlayer.coding:question-shortcut",
    component: ({ session, context, openQuestion, agent }) => session?.thread && context?.rootId && openQuestion
      ? h(OperatorQuestions, { session, channelId: context.channelId, root: context.rootId, openQuestion, agent }) : null });
  // Addressable: a conversation link can open this panel beside its thread as a detail.
  ctx.panels?.register({ id: "work-details", title: "Work panel", matches: (target) => target === "enrichlayer.coding:work-details",
    component: WorkDetails, keepOpen: true, addressable: true });
  ctx.conversation.registerTool({
    id: "next-prompt-suggestions",
    title: "Suggested next prompts",
    component: SuggestionTool,
  });
}
