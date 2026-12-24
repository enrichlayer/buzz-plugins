// The Reviews page's own styles, and its inline styles for rows, buttons, inputs and code.
import type { CSSProperties } from "react";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

export { BUZZ_COMPONENT_CSS };

export const REVIEW_CSS = `

.el-repository-panel { padding:var(--space-4); color:var(--text-standard); font-size:var(--text-body-sm); overflow-wrap:anywhere; }
.el-repository-panel header, .el-repository-panel dl { display:flex; flex-wrap:wrap; gap:var(--space-3); align-items:center; }
.el-repository-panel h2 { flex:1 1 14rem; min-width:0; margin:0; font-size:var(--text-heading); line-height:var(--text-heading--line-height); }
.el-repository-panel h2 a { color:inherit; text-decoration:underline; }
.el-repository-panel h2 span, .el-repository-panel dt, .el-repository-panel footer { color:var(--text-subtle); }
.el-repository-panel .el-repository-open { display:inline-flex; align-items:center; gap:var(--space-2); padding:var(--space-2) var(--space-3); color:inherit; background:var(--affordance-subtle); border-radius:var(--radius-control); text-decoration:none; }
.el-repository-panel .el-repository-open:hover { background:var(--affordance-subtle-hover); }
.el-repository-panel .el-repository-open:active { background:var(--affordance-subtle-pressed); }
.el-repository-panel a:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
.el-repository-panel p, .el-repository-panel dl { margin-block:var(--space-4); }
.el-repository-panel dl > div, .el-repository-panel dt { display:inline-flex; flex-wrap:wrap; align-items:center; gap:var(--space-1); }
.el-repository-panel dd { margin:0; }
.el-repository-panel footer { padding-top:var(--space-3); border-top:1px solid var(--border-standard); font-size:var(--text-caption); }

button.el-review-action {
  display:inline-flex; align-items:center; justify-content:center; gap:var(--space-2);
  background:var(--affordance-subtle); color:var(--text-standard); border:0;
  border-radius:var(--radius-icon-button); padding:var(--space-1) var(--space-3); min-height:2rem; font:inherit; cursor:pointer;
}
button.el-review-action[data-tone=ghost] { background:transparent; }
button.el-review-action[data-tone=prominent] { background:var(--affordance-prominent); color:var(--text-inverse); }
button.el-review-action:enabled:hover { background:var(--affordance-subtle-hover); }
button.el-review-action[data-tone=prominent]:enabled:hover { background:var(--affordance-prominent-hover); }
button.el-review-action:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
button.el-review-action:disabled { opacity:.5; cursor:not-allowed; }
.el-composer-reviews { position:relative; min-width:0; margin:0 var(--space-3, .75rem) var(--space-1, .25rem); color:var(--text-standard, #0f0f0f); font-size:var(--text-body-sm, .875rem); }
.el-composer-reviews :is(button, summary) { display:inline-flex; align-items:center; min-height:36px; max-width:100%; gap:var(--space-2, .5rem); padding:var(--space-1, .25rem) var(--space-2, .5rem); border:0; border-radius:var(--radius-row, .5rem); background:transparent; color:inherit; font:inherit; text-align:start; cursor:pointer; }
.el-composer-reviews :is(button, summary):hover, .el-composer-reviews[open] > summary { background:var(--affordance-subtle-hover, #f1f1f2); }
.el-composer-reviews :is(button, summary):focus-visible { outline:2px solid var(--border-focus, #0f0f0f); outline-offset:-2px; }
.el-composer-reviews-toggle::-webkit-details-marker { display:none; }
.el-composer-reviews[open] > summary svg { transform:rotate(180deg); }
.el-composer-review-list { box-sizing:border-box; position:absolute; z-index:1; inset-inline-start:0; bottom:calc(100% + var(--space-1, .25rem)); width:min(27rem, 100%); max-height:40dvh; overflow:auto; overscroll-behavior:contain; background:var(--surface-popover, #fff); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-container, .75rem); padding:var(--space-1, .25rem); }
.el-composer-review-repo { padding:var(--space-2, .5rem); color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); overflow-wrap:anywhere; }
.el-composer-review-row button { width:100%; justify-content:flex-start; white-space:normal; }
.el-composer-review-number { flex:none; font-weight:500; }
.el-composer-review-title { min-width:0; overflow-wrap:anywhere; }
.el-composer-review-single .el-composer-review-title { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
@media (pointer:coarse) { .el-composer-reviews :is(button, summary) { min-height:44px; } }
.el-provider-bar a { display:inline-flex; align-items:center; gap:var(--space-1); }
.el-review-preview, .el-provider {
  color:var(--text-standard, #0f0f0f); overflow-wrap:anywhere; min-width:0;
  font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.42857);
}
.el-review-preview, .el-provider-bar {
  display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2, .5rem) var(--space-3, .75rem);
}
.el-review-preview {
  box-sizing:border-box; width:28rem; max-width:100%; margin-top:var(--space-2, .5rem);
  padding:var(--space-2, .5rem) var(--space-3, .75rem); background:var(--surface-inset, #f5f5f6);
  border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-icon-button, 1.125rem);
}
.el-review-preview a { flex:1 1 10rem; color:inherit; text-decoration:none; min-width:0; }
.el-review-preview strong { display:block; font-weight:500; }
.el-review-preview a:hover strong { text-decoration:underline; }
.el-review-preview a:focus-visible, .el-provider :is(a,summary,select):focus-visible { outline:2px solid var(--border-focus, #0f0f0f); outline-offset:2px; }
.el-review-preview a span, .el-provider-meta {
  color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem);
}
.el-review-preview-close {
  flex:none; display:inline-flex; margin-inline-end:calc(-1 * var(--space-1, .25rem));
  border-radius:var(--radius-pill, 9999px); opacity:0;
  transition:opacity var(--duration-state, 150ms) var(--easing-state, ease);
}
.el-review-preview:hover .el-review-preview-close, .el-review-preview:focus-within .el-review-preview-close { opacity:1; }
.el-review-preview-close-btn {
  display:inline-grid; place-items:center; width:1.75rem; height:1.75rem; padding:0; border:0;
  border-radius:var(--radius-pill, 9999px); background:transparent; color:var(--text-subtle, #525252); cursor:pointer;
}
.el-review-preview-close-btn:hover { background:var(--affordance-subtle-hover, #f1f1f2); }
.el-review-preview-close-btn:focus-visible { outline:2px solid var(--border-focus, #0f0f0f); outline-offset:2px; }
.el-review-thread-activity { display:flex; justify-content:flex-start; width:100%; min-width:0; }
html:not([data-message-density="compact"]) .el-review-thread-activity[data-el-own] { justify-content:flex-end; align-self:flex-end; margin-inline-start:auto; }
@media (prefers-reduced-motion: reduce) { .el-review-preview-close { transition:none; } }
.el-provider {
  box-sizing:border-box; padding:var(--space-4, 1rem); height:100%; overflow:auto;
}
.el-provider-bar a { color:var(--text-link, #0f0f0f); margin-inline-start:auto; }
.el-provider-top { column-gap:var(--space-1, .25rem); margin-inline-start:calc(-1 * var(--space-4, 1rem)); }
.el-provider-top a { display:inline-flex; align-items:center; gap:var(--space-1, .25rem); min-height:2rem; }
.el-provider-content { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-3, .75rem); margin-top:var(--space-4, 1rem); }
.el-provider *, .el-provider *::before, .el-provider *::after { box-sizing:border-box; }
.el-provider .el-review-prose { white-space:pre-wrap; max-width:72ch; }
.el-provider header, .el-provider-files { display:grid; gap:var(--space-1, .25rem); }
.el-provider header h1 {
  margin:0; font-size:var(--text-label, 1rem); font-weight:500; line-height:var(--text-label--line-height, 1.375);
}
.el-provider summary { cursor:pointer; padding-block:var(--space-2, .5rem); }
.el-provider summary:hover { background:var(--affordance-subtle-hover, #f1f1f2); }
.el-provider-discussions { padding-block:var(--space-2, .5rem); border-block:1px solid var(--border-standard, #e8e8e8); }
.el-provider-excerpt { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.el-provider-files-title, .el-provider-file-bar { display:flex; align-items:center; gap:var(--space-2, .5rem); }
.el-provider-files-title h2 { flex:1; margin:0; font-size:inherit; line-height:inherit; font-weight:500; }
.el-provider-files { gap:var(--space-2, .5rem); }
.el-provider-files > p { margin:0; }
.el-provider-notes { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-3, .75rem); padding-block:var(--space-2, .5rem); justify-items:start; }
.el-provider-notes > * { width:100%; }
.el-provider-notes p { margin:0; }
.el-provider-handoff { display:grid; gap:var(--space-2, .5rem); }
.el-provider-ref { display:flex; align-items:center; gap:var(--space-2, .5rem); color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); }
.el-provider-author { font-weight:500; }
.el-provider-thread { display:grid; min-width:0; text-align:start; font-weight:400; }
.el-provider-file { border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-control, 1.25rem); overflow:clip; }
.el-provider-file-bar { position:sticky; top:calc(-1 * var(--space-4, 1rem)); z-index:2; padding:var(--space-2, .5rem) var(--space-3, .75rem); background:var(--surface-inset, #f5f5f6); border-bottom:1px solid var(--border-standard, #e8e8e8); }
.el-provider-steps { display:flex; flex:none; }
.el-provider-empty { margin:0; padding:var(--space-4, 1rem) var(--space-3, .75rem); }
.el-provider-file .el-file-diff { margin:0; border:0; border-radius:0; }
/* A review's changed files (file-list.ts). Unscoped: a popover draws them outside the review. */
.el-file-list { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-2, .5rem); min-width:0; color:var(--text-standard, #0f0f0f); font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.42857); }
.el-file-rows { position:relative; display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-half, .125rem); max-height:min(20rem, 40dvh); padding:var(--space-half, .125rem); overflow:auto; }
.el-file-row { display:flex; align-items:center; gap:var(--space-2, .5rem); min-width:0; min-height:2.75rem; padding:var(--space-1, .25rem) var(--space-3, .75rem); border-radius:var(--radius-row, .75rem); cursor:pointer; }
.el-file-row:hover { background:var(--affordance-subtle-hover, #f1f1f2); }
.el-file-row[aria-selected=true] { background:var(--affordance-selected, #e8e8e8); }
.el-file-row:focus-visible { outline:2px solid var(--border-focus, #0f0f0f); outline-offset:-2px; }
.el-file-name { flex:1; display:grid; min-width:0; }
.el-file-name > span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.el-file-folder, .el-file-counts, .el-file-none { color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); line-height:var(--text-caption--line-height, 1.3333); }
.el-file-counts { flex:none; display:inline-flex; gap:var(--space-1, .25rem); font-variant-numeric:tabular-nums; }
.el-file-counts [data-added] { color:var(--text-success, #1a6b3c); }
.el-file-counts [data-removed] { color:var(--text-danger, #a9252c); }
.el-file-viewed { flex:none; display:inline-flex; color:var(--text-subtle, #525252); }
.el-file-none { margin:0; padding:var(--space-2, .5rem) var(--space-3, .75rem); }
.el-file-diff { margin-top:var(--space-3, .75rem); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-control, 1.25rem); overflow:hidden; }
.el-file-hunk { margin:0; padding:var(--space-2, .5rem) var(--space-3, .75rem); white-space:pre-wrap; overflow-wrap:anywhere; color:var(--text-subtle, #525252); background:var(--surface-inset, #f5f5f6); font-size:var(--text-caption, .75rem); }
.el-review-badge { flex:none; padding:0 var(--space-2, .5rem); border-radius:var(--radius-pill, 9999px); background:var(--surface-inset, #f5f5f6); font-size:var(--text-caption, .75rem); }
.el-review-control { box-sizing:border-box; width:100%; min-width:0; min-height:2rem; padding:var(--space-1, .25rem) var(--space-3, .75rem); font:inherit; color:var(--text-standard, #0f0f0f); background:var(--surface-inset, #f5f5f6); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-control, 1.25rem); }
textarea.el-review-control { resize:vertical; }
.el-review-control:focus-visible { outline:2px solid var(--border-focus, #0f0f0f); outline-offset:1px; }

[data-el-review] { font-size:.8125rem; line-height:1.5; color:var(--neutral-12); }
[data-el-review] * { box-sizing:border-box; }
[data-el-review] button, [data-el-review] input, [data-el-review] select, [data-el-review] textarea { font-family:inherit; font-size:.8125rem; line-height:1.4; }
[data-el-review] button { transition:background 120ms ease-out, border-color 120ms ease-out; }
[data-el-review] button:is([data-el-button],[class^="el-"]):not(.el-review-action):hover:not(:disabled) { background:var(--neutral-4) !important; border-color:var(--neutral-7) !important; }
[data-el-review] :is(button,input,select,textarea,summary):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-review] button:disabled { opacity:.5; cursor:not-allowed !important; }
[data-el-review] input::placeholder, [data-el-review] textarea::placeholder { color:var(--neutral-11); opacity:1; }
[data-el-review] :is(input,textarea) { caret-color:var(--accent-11); }
/* Buzz's own list (standard/choice-list.ts): Buzz's layered styles draw its trigger, not this plugin's button rules. */
:root:root:root:root:root [data-el-review] button[role="combobox"][data-buzz-ui] { all:revert-layer !important; }
[data-el-review] ::selection { background:var(--accent-overlay); }
[data-el-review] [data-segments] { display:inline-flex; gap:2px; padding:2px; height:32px; border:1px solid var(--border-standard,var(--border)); border-radius:8px; background:var(--surface-inset,var(--neutral-1)); flex-shrink:0; }
[data-el-review] [data-segments] button { border:0 !important; border-radius:6px !important; background:transparent; color:var(--text-subtle,var(--neutral-11)); min-width:56px; min-height:26px !important; height:26px; padding:2px 12px !important; font-size:12px; font-weight:500; flex:1; }
[data-el-review] [data-segments] button[aria-pressed=true] { background:var(--neutral-5) !important; color:var(--neutral-12) !important; font-weight:600; }
[data-el-review] [data-segments] button:focus-visible { outline-offset:-3px; }
[data-el-review] .el-review-line { min-height:24px; }
[data-el-review] .el-prose-diff code[data-change] { white-space:pre-wrap !important; overflow-wrap:anywhere !important; }
[data-el-review] code[data-change] { padding-inline-start:22px !important; position:relative; }
[data-el-review] code:is([data-change=new],[data-change=old])::before { position:absolute; inset-inline-start:6px; font-weight:600; }
[data-el-review] code[data-change=new]::before { content:"+"; }
[data-el-review] code[data-change=old]::before { content:"−"; }
:root:root:root:root .el-review-workspace > header { margin-block-start:var(--space-3); overflow-wrap:anywhere; }
:root:root:root:root .el-review-workspace .el-review-overview button[data-el-button=link] { border:none !important; background:transparent !important; border-radius:var(--radius-icon-button) !important; }
:root:root:root:root .el-review-workspace .el-review-overview button[data-el-button=link]:hover { background:var(--affordance-subtle-hover) !important; }
.el-review-workspace .el-review-reading-tools { display:grid; gap:8px; margin-block:8px; }
.el-review-workspace .el-review-reading-tools [role=status] { margin:0 !important; }
.el-review-workspace .el-review-request { margin-top:16px; }
.el-review-workspace .el-review-request form { margin-block:8px; }
.el-review-workspace summary { cursor:pointer; }
.el-review-workspace summary:hover { color:var(--text-standard); }
.el-review-workspace button:not(.el-review-line-action), .el-review-thread-link { display:inline-flex; align-items:center; justify-content:center; gap:6px; }
.el-review-workspace button svg, .el-review-thread-link svg { flex:none; }
.el-review-workspace button:is([data-el-button],[class^="el-"]):not(.el-review-action):active:not(:disabled), .el-review-thread-link:active { background:var(--affordance-subtle-pressed) !important; }
.el-review-thread-link:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
/* The shared component styles this plugin still embeds square every control; a review's own look like Buzz's. */
:root:root:root:root :is(.el-review-workspace,.el-provider [data-el-review]) button:not(.el-review-line-action,.el-review-list-item,[data-segments] button) { border-radius:var(--radius-capsule,2.125rem) !important; }
:root:root:root:root :is(.el-review-workspace,.el-provider [data-el-review]) :is(.el-file-picker summary,input,textarea,select,.el-review-summary) { border-radius:var(--radius-control,1.25rem) !important; }
:root:root:root:root [data-el-review] :is(.el-feedback-summary,.el-visual-form) textarea { border-radius:var(--radius-control,1.25rem) !important; }
:root:root:root:root .el-review-workspace[data-el-review] :is(.el-file-menu,.el-review-notice) { border-radius:var(--radius-container,1.25rem) !important; }
@media (hover:hover) { .el-review-workspace .el-review-line:has([data-change=new],[data-change=old]) .el-review-line-action { opacity:.65; } }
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
[data-el-review] .el-review-overview { position:sticky; inset-block-start:0; z-index:3; display:flex; align-items:center; flex-wrap:wrap; gap:4px 12px; background:var(--surface-panel); border-block:1px solid var(--border-standard); padding:8px 0; margin:8px 0; }
[data-el-review] .el-review-overview strong { font-variant-numeric:tabular-nums; }
[data-el-review] [data-review-checks] > summary { cursor:pointer; padding:8px 0; }
[data-el-review] .el-review-decision-evidence { display:grid; gap:2px; margin-block:4px; }
[data-el-review] .el-bundle-decision { display:grid; gap:8px; margin-top:12px; }
[data-el-review] .el-review-line-action { width:24px; height:24px; padding:4px; border:0; border-radius:4px; color:var(--accent-11); background:transparent; opacity:0; cursor:pointer; }
[data-el-review] .el-review-line:hover .el-review-line-action, [data-el-review] .el-review-line:focus-within .el-review-line-action { opacity:1; }
[data-el-review] .el-review-line-action:focus-visible { opacity:1; }
[data-el-review] .el-review-gutter { position:relative; display:flex; align-items:flex-start; justify-content:flex-end; background:var(--surface-inset,#f5f5f6); border-right:1px solid var(--border-standard,#e8e8e8); }
[data-el-review] .el-review-gutter .el-review-line-action { position:absolute; left:0; top:0; width:20px; padding:3px; }
[data-el-review] .el-review-number { white-space:nowrap; overflow-wrap:normal; font-variant-numeric:tabular-nums; text-align:right; padding-right:6px; color:var(--text-subtle,#525252); font-size:11px; line-height:24px; user-select:none; }
[data-el-review] [data-change=new] { background:color-mix(in srgb,var(--text-success,#1a6b3c) 12%,transparent); }
[data-el-review] [data-change=old] { background:color-mix(in srgb,var(--text-danger,#a9252c) 12%,transparent); }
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
[data-el-review] .el-file-picker summary { list-style:none; cursor:pointer; min-height:36px; padding:5px 10px; display:flex; align-items:center; gap:8px; border:1px solid var(--border-standard,#e8e8e8); border-radius:var(--radius-control,1.25rem); background:var(--surface-inset,#f5f5f6); font-size:.8125rem; }
[data-el-review] .el-file-picker summary::-webkit-details-marker { display:none; }
[data-el-review] .el-file-picker summary span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
[data-el-review] .el-file-menu { position:absolute; top:calc(100% + 6px); left:0; z-index:10; width:max(100%,280px); max-width:min(420px,calc(100vw - 64px)); padding:8px; border:1px solid var(--border-standard,#e8e8e8); border-radius:var(--radius-container,.75rem); background:var(--surface-popover,#fff); }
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
[data-el-review] .el-file-picker[open] > summary > svg:last-child { transform:rotate(180deg); }
@media (hover:none) { [data-el-review] .el-review-line-action { opacity:1; } }
@media (max-width:640px) { [data-el-review] .el-review-toolbar input { flex-basis:100% !important; } }
@media (prefers-reduced-motion:reduce) { [data-el-review] button { transition:none; } }
/* The Reviews page's GitLab section (gitlab-connection.ts), on Buzz's core tokens. */
[data-el-review] .el-gitlab-section { display:grid; gap:var(--space-2, .5rem); margin:0 0 var(--space-4, 1rem); padding:var(--space-3, .75rem) var(--space-4, 1rem); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-container, 1rem); max-width:68ch; }
[data-el-review] .el-gitlab-section h2 { margin:0; font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.4286); font-weight:500; }
.el-gitlab-connection { display:grid; gap:var(--space-2, .5rem); font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.4286); color:var(--text-standard, #0f0f0f); }
.el-gitlab-connection p { margin:0; }
.el-gitlab-connection .el-gitlab-note { color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); line-height:var(--text-caption--line-height, 1.3333); }
.el-gitlab-connection .el-gitlab-actions { display:flex; flex-wrap:wrap; gap:var(--space-2, .5rem); align-items:center; }
.el-gitlab-connection .el-gitlab-form { display:grid; gap:var(--space-2, .5rem); }
.el-gitlab-connection .el-gitlab-form label { font-weight:500; }
.el-gitlab-connection .el-gitlab-input { flex:1 1 16rem; min-width:0; min-height:2rem; padding:var(--space-1, .25rem) var(--space-3, .75rem); font:inherit; color:var(--text-standard, #0f0f0f); background:var(--surface-inset, #f5f5f6); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-control, 1.25rem); }
.el-gitlab-connection .el-gitlab-input:focus-visible { outline:2px solid var(--border-focus, #000); outline-offset:1px; }
.el-gitlab-connection [role=alert] { color:var(--text-danger, #a9252c); }
/* The header keeps its distance from what follows it. */
:root:root:root:root:root [data-el-review] > [data-el-page-header] { margin-bottom: var(--space-4, 1rem); }
/* Segmented controls: Buzz's corners, where the shared component styles draw a square-cornered track. */
:root:root:root:root [data-el-review] [data-segments] { border-radius: var(--radius-container, 1.25rem) !important; }
:root:root:root:root [data-el-review] [data-segments] button { border-radius: var(--radius-control, 1.25rem) !important; }
`;
export const styles = {
  page: { padding: "clamp(16px,3%,24px)", color: "var(--text-standard,var(--neutral-12))", overflow: "auto", height: "100%", fontSize: ".8125rem", lineHeight: 1.5 },
  row: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" },
  button: { minHeight: "36px", padding: "5px 10px", color: "var(--text-standard,var(--neutral-12))", background: "var(--surface-panel,var(--neutral-2))", border: "1px solid var(--border)", borderRadius: "0", fontSize: ".8125rem", lineHeight: "20px", cursor: "pointer", flexShrink: 0 },
  input: { minHeight: "36px", minWidth: 0, padding: "5px 10px", color: "var(--text-standard,var(--neutral-12))", background: "var(--surface-inset,var(--neutral-1))", border: "1px solid var(--border)", borderRadius: "0", fontSize: ".8125rem", lineHeight: "20px", maxWidth: "100%" },
  meta: { color: "var(--text-subtle,var(--neutral-11))", fontSize: ".75rem", margin: "6px 0 16px", overflowWrap: "anywhere" },
  code: { fontFamily: "var(--font-mono, monospace)", fontSize: "12px", lineHeight: "24px", whiteSpace: "pre-wrap", overflowWrap: "anywhere", minWidth: 0, padding: "0 8px" },
} satisfies Record<string, CSSProperties>;

// The declarations Linear's page rules (Linear 1.11.0 and earlier: :root:root:root:root [data-el-page-stack],
// [data-el-page-header], [data-el-button], unscoped) gave this plugin's own elements, which it showed while Linear was
// installed. Linear scopes those rules to its own elements, so this plugin carries the ones that changed its look,
// with Linear's specificity, matching only [data-el-review] and what is inside it. Measured in headless Chrome: with these and
// without Linear, every element of the plugin's test states computes as it did with Linear (light and dark).
export const PAGE_RULES_CSS = `
:root:root:root:root [data-el-page-header]:where([data-el-review], [data-el-review] *) { margin-bottom: 0; }
:root:root:root:root [data-el-button]:where([data-el-review], [data-el-review] *) { cursor: pointer; border-radius: var(--radius-capsule, 2.125rem); }
`;
