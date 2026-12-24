// Coding controls' stylesheets. CHOICE_CSS is the plugin's own styles, which come after the shared question card's:
// legacy choice cards, the work plan, the work panel (checklist and evidence), Operator questions and suggested prompts.
import { questionCardStyles } from "./questions-styles";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

// The declarations Linear's page rules (Linear 1.11.0 and earlier: :root:root:root:root [data-el-page-stack],
// [data-el-page-header], [data-el-button], unscoped) gave this plugin's own elements, which it showed while Linear was
// installed. Linear scopes those rules to its own elements, so this plugin carries the ones that changed its look,
// with Linear's specificity, matching only [data-el-choice] and what is inside it. Measured in headless Chrome: with these and
// without Linear, every element of the plugin's test states computes as it did with Linear (light and dark).
export const PAGE_RULES_CSS = `
:root:root:root:root [data-el-button]:where([data-el-choice], [data-el-choice] *) { display: inline-flex; align-items: center; justify-content: center; padding: 0 var(--space-4, 1rem); border: 0; background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); line-height: inherit; }
`;

export const CHOICE_CSS = `
[data-el-choice] .el-choice-options { display: flex; width: fit-content; max-width: 100%; flex-wrap: wrap; align-items: stretch; gap: 2px; margin-top: 12px; padding: 2px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 8px; background: var(--neutral-1); }
[data-el-choice] .el-choice-options button { border: 0; border-radius: 4px; max-width: 100%; overflow-wrap: anywhere; font-size: .8125rem; padding-inline: 10px; }
[data-el-choice] .el-choice-options button:not([data-selected="true"]) { background: transparent; }
[data-el-choice] .el-choice-options button:hover:not(:disabled):not([data-selected="true"]) { background: var(--neutral-4); }
[data-el-choice] .el-choice-options button:focus-visible { z-index: 1; outline-offset: 0; }
/* Segmented controls: Buzz's corners, where the shared component styles draw a square-cornered track. */
:root:root:root:root [data-el-choice] :is(.el-choice-options, .el-choice-tabs) { border-radius: var(--radius-container, 1.25rem) !important; }
:root:root:root:root [data-el-choice] :is(.el-choice-options, .el-choice-tabs) button { border-radius: var(--radius-control, 1.25rem) !important; }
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
/* Buzz's own list (standard/choice-list.ts): Buzz's layered styles draw its trigger, not this plugin's button rules. */
:root:root:root:root:root [data-el-choice] button[role="combobox"][data-buzz-ui] { all:revert-layer !important; }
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
.el-operator-shortcut { display:flex; flex-wrap:wrap; align-items:center; gap:0 14px; }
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

/**
 * The plugin's stylesheets in head order: the question card's, the plugin's own (whose rules win over the card's where
 * both match with the same specificity), then Buzz-style components. Every view is drawn against all three, so it looks
 * the same whatever else is on the page and in whatever order.
 */
const STYLESHEETS: readonly string[] = [questionCardStyles, CHOICE_CSS, BUZZ_COMPONENT_CSS + PAGE_RULES_CSS];

let stylesheetUsers = 0;
let stylesheetElements: HTMLStyleElement[] = [];

/**
 * Adds one style element per stylesheet to the document's head, once however many times the plugin is applied, and
 * returns the release that removes them when the last application is disposed.
 */
export function installStylesheets(doc: Document): () => void {
  if (!stylesheetUsers++) {
    stylesheetElements = STYLESHEETS.map((text) => {
      const sheet = doc.createElement("style");
      sheet.textContent = text;
      doc.head.appendChild(sheet);
      return sheet;
    });
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--stylesheetUsers) return;
    for (const sheet of stylesheetElements) sheet.remove();
    stylesheetElements = [];
  };
}
