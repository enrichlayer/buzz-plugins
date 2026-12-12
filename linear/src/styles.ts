// The page's inline styles and its stylesheets (LINEAR_CSS, LINEAR_NATIVE_CSS, AGENT_CSS, KEY_LINK_CSS), which apply() puts in one <style>
// around Buzz's shared component styles.
import type { CSSProperties } from "react";

// Inline styles carry Buzz's tokens (block/buzz-app src/shared/design-system/styles/tokens.css) with
// Buzz's light values as fallbacks; LINEAR_NATIVE_CSS draws the rest. Inputs follow Buzz's search field
// (search-field.css), buttons Buzz's Button (components.css .buzz-button, capsule), board cards and
// lanes the conversation cards el-unfurl draws (LinkPreviews.module.css .setup).
export const pageStyle: CSSProperties = {
  fontSize: "var(--text-body-sm, .875rem)",
  lineHeight: "var(--text-body-sm--line-height, 1.4286)",
  boxSizing: "border-box",
  color: "var(--text-standard, #0f0f0f)",
  minHeight: 0,
  height: "100%",
  overflow: "auto",
};

/** The names of the page's inline styles. */
type StyleName = "page" | "row" | "input" | "button" | "list" | "subtle" | "meta" | "body" | "comment" | "board" | "column" | "columnTitle" | "card" | "cardButton" | "cardTitle";
export const styles: Record<StyleName, CSSProperties> = {
  page: {
    ...pageStyle,
    display: "flex",
    flexDirection: "column",
    gap: "var(--space-3, .75rem)",
    padding: "var(--space-panel-inset, 1.5rem)",
  },
  row: { display: "flex", gap: "var(--space-2, .5rem)", alignItems: "center", flexWrap: "wrap" },
  input: {
    flex: "1 1 12rem",
    minWidth: 0,
    padding: "0 var(--space-control-inset, 1rem)",
    color: "var(--text-standard, #0f0f0f)",
    background: "var(--surface-panel, #fff)",
    border: "1px solid var(--border-prominent, #808080)",
    borderRadius: "var(--radius-pill, 9999px)",
    font: "inherit",
    minHeight: "var(--size-control-sm, 2rem)",
    boxSizing: "border-box",
  },
  button: {
    padding: "0 var(--space-4, 1rem)",
    color: "var(--text-standard, #0f0f0f)",
    background: "var(--affordance-subtle, #f5f5f6)",
    border: 0,
    borderRadius: "var(--radius-capsule, 2.125rem)",
    font: "inherit",
    fontWeight: "var(--type-weight-semibold, 500)",
    minHeight: "var(--size-control-sm, 2rem)",
    cursor: "pointer",
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  subtle: { color: "var(--text-subtle, #525252)" },
  meta: { color: "var(--text-subtle, #525252)", fontSize: "var(--text-caption, .75rem)", margin: 0 },
  body: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0, lineHeight: 1.7, maxWidth: "72ch" },
  comment: {
    padding: "var(--space-4, 1rem) 0",
    borderTop: "1px solid var(--border-standard, #e8e8e8)",
  },
  board: {
    display: "flex",
    flex: "1 1 0",
    minHeight: "14rem",
    minWidth: 0,
    overflowX: "auto",
    overflowY: "hidden",
    alignItems: "stretch",
    gap: "var(--space-3, .75rem)",
    paddingBottom: "var(--space-3, .75rem)",
  },
  column: {
    flex: "1 0 clamp(15rem, 22%, 19rem)",
    alignSelf: "stretch",
    boxSizing: "border-box",
    minHeight: "14rem",
    padding: "var(--space-2, .5rem)",
    background: "var(--surface-inset, #f5f5f6)",
    border: 0,
    borderRadius: "var(--radius-container, 1rem)",
  },
  columnTitle: { margin: "0 0 var(--space-2, .5rem)", padding: "var(--space-1, .25rem) var(--space-2, .5rem)", fontSize: "var(--text-caption, .75rem)", display: "flex", alignItems: "center", gap: "var(--space-2, .5rem)", fontWeight: "var(--type-weight-semibold, 500)" },
  card: {
    position: "relative",
    display: "grid",
    gap: "var(--space-1, .25rem)",
    marginBottom: "var(--space-2, .5rem)",
    padding: "var(--space-3, .75rem)",
    color: "var(--text-standard, #0f0f0f)",
    background: "var(--surface-panel, #fff)",
    border: "1px solid var(--border-standard, #e8e8e8)",
    borderRadius: "var(--radius-row, 1rem)",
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
  cardTitle: { display: "block", marginTop: "var(--space-1, .25rem)", paddingRight: "var(--space-4, 1rem)", lineHeight: 1.45 },
};

export const boardSelectStyle: CSSProperties = { ...styles.input, width: "100%", fontSize: "12px", cursor: "pointer" };

/**
 * Container widths (rem) at which Journey may lay its stages side by side. relayMinWidth picks the
 * smallest that fits every label on one line (about .5rem per character at 12px plus the marker gap);
 * "none" keeps it vertical, as with ten states such as "Image Production".
 */
const RELAY_WIDTHS = [24, 32, 40, 48, 56, 64, 72, 80];
export function relayMinWidth(stages: readonly { label?: unknown }[]): number | "none" {
  const longest = Math.max(0, ...stages.map((stage) => String(stage.label ?? "").length));
  const needed = stages.length * Math.max(4.5, longest * 0.5 + 1.25);
  return RELAY_WIDTHS.find((width) => width >= needed) ?? "none";
}

export const LINEAR_CSS = `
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
[data-el-linear] .el-live-browse-controls { display:flex; flex-wrap:wrap; gap:8px 12px; align-items:center; }
[data-el-linear] .el-live-browse-controls .el-search { margin:0; flex:1 1 18rem; min-width:0; }
[data-el-linear] .el-live-browse-controls .el-toolbar { margin:0 0 0 auto; gap:8px; flex-wrap:nowrap; }
[data-el-linear] .el-result-summary { display:grid; gap:2px; }
[data-el-linear] .el-result-inline { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 12px; min-width:0; }
/* Toolbar row: the search field stretches, then List / Board and View on the same row. */
[data-el-linear] .el-live-browse-controls .el-search { flex:1 1 16rem; }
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
/* One line: state icon, name (ellipsis, full name in the tooltip), count, then ⋯ at the trailing edge. */
[data-el-linear] .el-lane-head { display:flex; flex-wrap:nowrap; align-items:center; gap:4px; margin:0 0 8px; min-width:0; }
[data-el-linear] .el-lane-head h3 { flex:1 1 auto; min-width:0; overflow:hidden; white-space:nowrap; }
[data-el-linear] .el-lane-head .el-state { display:inline-flex; align-items:center; gap:inherit; min-width:0; overflow:hidden; }
[data-el-linear] .el-lane-head .el-state-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
[data-el-linear] .el-lane-head .el-count { flex:none; }
[data-el-linear] :is(.el-lane-actions,.el-menu) { position:relative; flex:none; }
[data-el-linear] :is(.el-lane-actions,.el-menu)[open] { z-index:3; }
[data-el-linear] :is(.el-lane-actions,.el-menu) summary { cursor:pointer; list-style:none; display:grid; place-items:center; color:var(--neutral-11); }
[data-el-linear] :is(.el-lane-actions,.el-menu) summary::-webkit-details-marker { display:none; }
[data-el-linear] .el-lane-actions summary { width:28px; height:28px; }
/* As narrow as its one item, so it stays inside the lane and the board's clipping edge. */
[data-el-linear] .el-lane-actions .el-move-menu { min-width:0; white-space:nowrap; }
[data-el-linear] .el-menu summary { display:inline-flex; align-items:center; gap:6px; box-sizing:border-box; min-height:32px; padding:0 12px; white-space:nowrap; }
[data-el-linear] .el-menu-item { display:flex; align-items:center; gap:8px; width:100%; box-sizing:border-box; }
[data-el-linear] .el-menu-item .el-menu-hint { margin-inline-start:auto; }
[data-el-linear] .el-card-actions { position:absolute; top:5px; right:5px; z-index:1; }
[data-el-linear] .el-card-actions[open] { z-index:3; }
[data-el-linear] .el-card-actions summary { cursor:pointer; list-style:none; display:grid; place-items:center; width:30px; height:30px; color:var(--neutral-11); }
[data-el-linear] .el-card-actions summary::-webkit-details-marker { display:none; }
[data-el-linear] .el-card-actions summary:focus-visible { outline:2px solid var(--border-focus); }
[data-el-linear] .el-move-menu { display:grid; gap:4px; position:absolute; top:100%; right:0; min-width:11rem; padding:6px; border:1px solid var(--border); background:var(--neutral-raised); box-shadow:0 3px 12px #0004; }
[data-el-linear] .el-move-menu button { color:inherit; text-align:left; padding:5px; background:transparent; border:0; cursor:pointer; }
[data-el-linear] .el-card-title { display:block; text-align:left; width:100%; padding-right:12px; }
[data-el-linear] .el-card-meta { font-size:11px; color:var(--neutral-11); display:flex; gap:8px; flex-wrap:wrap; }
[data-el-linear] .el-connect { margin-top:12px; padding:20px; border:1px solid var(--border); border-radius:0; background:var(--neutral-2); }
[data-el-linear][data-el-page-stack] > .el-connect { margin-top:0; }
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
 * spaces) unless its own container fits every label side by side; see relayMinWidth and RELAY_WIDTHS.
 * Buzz has no stepper, so the markers follow Linear's state icons here: 10px circles, done filled in the
 * success tone, the current stage in the accent with a soft ring, stages ahead hollow. Each row draws the
 * connector into its marker (::before) and out of it (::after), stopping short of the marker, so rows of
 * any height stay joined (::before overlaps the row above by 1px so no seam shows at fractional offsets); the line is the prominent border colour up to the current stage, the standard
 * border colour after it. */
[data-el-linear] .el-journey { container:el-journey / inline-size; }
[data-el-linear] .el-relay { --el-relay-marker:10px; --el-relay-line:2px; --el-relay-gap:3px; --el-relay-row:var(--size-row, 2rem);
  --el-relay-reached:var(--border-prominent, #808080); --el-relay-ahead:var(--border-standard, #e8e8e8);
  display:grid; list-style:none; margin:0; padding:0; }
[data-el-linear] .el-relay li { position:relative; display:grid; grid-template-columns:var(--el-relay-marker) minmax(0,1fr) auto; align-items:center; column-gap:var(--space-3, .75rem); min-height:var(--el-relay-row); margin:0; padding:0; font-size:var(--text-body-sm, .875rem); line-height:1.25rem; text-align:start; color:var(--text-standard, #0f0f0f); }
[data-el-linear] .el-relay li::before, [data-el-linear] .el-relay li::after { content:""; position:absolute; left:calc((var(--el-relay-marker) - var(--el-relay-line)) / 2); width:var(--el-relay-line); background:var(--el-relay-ahead); }
[data-el-linear] .el-relay li::before { top:-1px; height:calc(50% - var(--el-relay-marker) / 2 - var(--el-relay-gap) + 1px); }
[data-el-linear] .el-relay li::after { bottom:0; height:calc(50% - var(--el-relay-marker) / 2 - var(--el-relay-gap)); }
[data-el-linear] .el-relay li:first-child::before, [data-el-linear] .el-relay li:last-child::after { display:none; }
[data-el-linear] .el-relay li:is([data-status=done],[data-status=current],[data-status=stopped])::before,
[data-el-linear] .el-relay li:has(+ li:is([data-status=done],[data-status=current],[data-status=stopped]))::after { background:var(--el-relay-reached); }
[data-el-linear] .el-relay-node { width:var(--el-relay-marker); height:var(--el-relay-marker); box-sizing:border-box; border-radius:50%; border:1.5px solid var(--border-prominent, #808080); background:transparent; }
[data-el-linear] .el-relay [data-status=done] .el-relay-node { border-color:var(--icon-success, #218358); background:var(--icon-success, #218358); }
[data-el-linear] .el-relay [data-status=current] .el-relay-node { border-color:var(--accent-9, var(--text-standard, #0f0f0f)); background:var(--accent-9, var(--text-standard, #0f0f0f)); box-shadow:0 0 0 3px color-mix(in srgb, var(--accent-9, var(--text-standard, #0f0f0f)) 22%, transparent); }
[data-el-linear] .el-relay [data-status=stopped] .el-relay-node { border-color:var(--text-danger, #ce2c31); }
[data-el-linear] .el-relay [data-status=ahead] { color:var(--text-subtle, #525252); }
[data-el-linear] .el-relay [aria-current=step] .el-relay-label { font-weight:var(--type-weight-semibold, 500); }
[data-el-linear] .el-relay-label { min-width:0; overflow-wrap:normal; word-break:normal; hyphens:none; }
${RELAY_WIDTHS.map((width) => `@container el-journey (min-width:${width}rem) {
  [data-el-linear] .el-relay[data-relay-min="${width}"] { display:flex; }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li { flex:1 1 0; min-width:0; min-height:0; display:grid; grid-template-columns:none; justify-items:center; align-content:start; gap:var(--space-1, .25rem); padding:0 var(--space-half, .125rem); text-align:center; font-size:var(--text-caption, .75rem); line-height:1rem; }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li::before, [data-el-linear] .el-relay[data-relay-min="${width}"] li::after { top:calc((var(--el-relay-marker) - var(--el-relay-line)) / 2); bottom:auto; height:var(--el-relay-line); width:calc(50% - var(--el-relay-marker) / 2 - var(--el-relay-gap)); }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li::before { left:-1px; width:calc(50% - var(--el-relay-marker) / 2 - var(--el-relay-gap) + 1px); }
  [data-el-linear] .el-relay[data-relay-min="${width}"] li::after { left:auto; right:0; }
}`).join("\n")}
[data-el-linear] .el-relay-note { color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); font-variant-numeric:tabular-nums; }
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

// Linear's own Buzz-native look, drawn on top of the pinned shared component styles
// (BUZZ_COMPONENT_CSS, still injected): :root×4 outranks them, and the few properties they force with
// !important are forced back here. It restyles shape, spacing and type only; icons, labels, focus rings
// and the data-el-* hooks stay. Colours come from Buzz's tokens (block/buzz-app
// src/shared/design-system/styles tokens.css, components.css) with Buzz's light value as the fallback,
// so the Enrich Layer theme (el-buzz-theme), which writes those same tokens, still shows through; where
// the theme's palette is applied, the primary button and state icons take its accent and status
// tokens, as the shared styles do. Models, by surface:
//   page header and section titles: content-header.css / typography (.text-heading, caption labels);
//   buttons: .buzz-button (capsule; data-variant="subtle" fill; "prominent" for the primary action);
//   search and selects: search-field.css (.search-field: pill, --surface-panel, --border-prominent);
//   List / Board toggle: .buzz-tabs[data-variant="segmented"];
//   issue rows and group heads: .navigation-item / .navigation-section-heading (rounded rows, no rules);
//   board lanes and cards, notices, the key form: el-unfurl's card (LinkPreviews.module.css .setup);
//   the move menu: .buzz-menu-popup; badges: .buzz-badge; the issue panel: Panels.module.css, its
//   properties as .buzz-preference-row rows (label left, value right).
const R = ":root:root:root:root";
export const LINEAR_NATIVE_CSS = `
${R} [data-el-linear] { --el-control-min-height: var(--size-control-sm, 2rem); color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] ::selection { background: var(--affordance-selected, #e8e8e8); }
${R} [data-el-linear] { scrollbar-color: var(--border-standard, #e8e8e8) transparent; }
${R} [data-el-linear] input::placeholder { color: var(--text-subtle, #525252); }
${R} [data-el-linear] mark.el-match { background: var(--affordance-selected, #e8e8e8); color: inherit; border-radius: var(--radius-xs, 2px); }
${R} [data-el-linear] .el-search-token { display: inline-flex; align-items: center; gap: var(--space-1, .25rem); flex: none; max-width: 50%; padding: 0 var(--space-1, .25rem) 0 var(--space-2, .5rem); border-radius: var(--radius-full, 999px); background: var(--affordance-subtle, #f2f2f2); color: var(--text-standard, #0f0f0f); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); line-height: 1.5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${R} [data-el-linear] .el-search-token-remove { display: inline-grid; place-items: center; width: 1rem; height: 1rem; padding: 0; border: 0; border-radius: var(--radius-full, 999px); background: transparent; color: var(--text-subtle, #525252); cursor: pointer; }
${R} [data-el-linear] .el-search-token-remove:hover { background: var(--affordance-selected, #e8e8e8); color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] .el-search-token-remove:focus-visible { outline: 2px solid var(--border-focus, #0f0f0f); outline-offset: 1px; }
${R} [data-el-linear] .el-search-token-remove svg { width: .75rem; height: .75rem; }
${R} [data-el-linear] [data-arrived] { animation: el-arrived 4s var(--ease-out, ease-out); }
@keyframes el-arrived { from, 40% { box-shadow: inset 0 0 0 100vmax var(--affordance-selected, #e8e8e8); } to { box-shadow: inset 0 0 0 100vmax transparent; } }
@media (prefers-reduced-motion: reduce) { ${R} [data-el-linear] [data-arrived] { animation: none; box-shadow: inset 2px 0 0 var(--border-focus, #0f0f0f); } }
${R} [data-el-linear] .el-search-status { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); margin: var(--space-2, .5rem) 0; }
${R} [data-el-linear] input { caret-color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] :is(button,input,select) { transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] button:hover:not(:disabled) { background: var(--affordance-subtle-hover, #f1f1f2) !important; }
${R} [data-el-linear] :is(button,input,select,textarea,summary,a):focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
${R} [data-el-linear] :disabled { opacity: .5; }
/* The shared styles force square corners and 36px fields with !important; Buzz's shapes are forced back. */
${R} [data-el-linear] :is(input:not([type=checkbox]):not([type=radio]),select) { height: var(--size-control-sm, 2rem) !important; min-height: var(--size-control-sm, 2rem) !important; padding-inline: var(--space-control-inset, 1rem) !important; border-radius: var(--radius-pill, 9999px) !important; }
${R} [data-el-linear] button:not(.el-issue-row):not(.el-card-title) { border-radius: var(--radius-capsule, 2.125rem) !important; }
${R} [data-el-linear] select:not([size]):not([multiple]) { padding-inline-end: calc(var(--space-control-inset, 1rem) + 1.5rem) !important; }
/* Page frame (content-header.css): title in Buzz's heading size, quiet captions, Buzz's panel inset. */
${R} [data-el-linear][data-el-page-stack] { display: grid; grid-template-columns: minmax(0,1fr); align-content: start; gap: var(--space-4, 1rem); box-sizing: border-box; padding: var(--space-panel-inset, 1.5rem); }
${R} [data-el-linear] [data-el-page-header] { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--space-3, .75rem) var(--space-4, 1rem); margin: 0; min-width: 0; }
${R} [data-el-linear] [data-el-page-header] > :first-child { min-width: 0; }
${R} [data-el-linear] [data-el-page-title] { font-family: inherit; color: var(--text-standard, #0f0f0f); font-size: var(--text-heading-sm, 1.25rem) !important; line-height: 1.3; font-weight: var(--type-weight-semibold, 500); letter-spacing: -.01em; margin: 0; overflow-wrap: anywhere; }
${R} [data-el-linear] [data-el-section-title] { font-family: inherit; font-size: var(--text-caption, .75rem) !important; line-height: var(--text-caption--line-height, 1.3333); font-weight: var(--type-weight-semibold, 500); letter-spacing: normal; text-transform: none; color: var(--text-subtle, #525252); margin: 0; }
${R} [data-el-linear] h1:not([data-el-page-title]) { font-size: var(--text-heading-sm, 1.25rem) !important; font-weight: var(--type-weight-semibold, 500); letter-spacing: -.01em; }
${R} [data-el-linear] .el-count, ${R} a[data-el-linear-preview] [data-el-badge] { display: inline-flex; align-items: center; min-height: 1.25rem; box-sizing: border-box; padding: var(--space-half, .125rem) var(--space-1h, .375rem); border: 0; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font: inherit; font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); font-weight: var(--type-weight-semibold, 500); text-transform: none; letter-spacing: normal; white-space: nowrap; }
${R} :is(a[data-el-linear-preview], .el-linear-preview-dismissable) ~ [data-el-button] { display: inline-flex; align-items: center; justify-content: center; min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-4, 1rem); border: 0; border-radius: var(--radius-capsule, 2.125rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); font: inherit; font-size: var(--text-body-sm, .875rem); font-weight: var(--type-weight-semibold, 500); cursor: pointer; }
${R} :is(a[data-el-linear-preview], .el-linear-preview-dismissable) ~ [data-el-button]:hover { background: var(--affordance-subtle-hover, #f1f1f2); }
/* Primary action: .buzz-button[data-variant="prominent"]. */
${R} [data-el-linear] .el-primary { background: var(--affordance-prominent, #0f0f0f) !important; color: var(--text-on-prominent, #fff) !important; font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-linear] .el-primary:hover:not(:disabled) { background: var(--affordance-prominent, #0f0f0f) !important; opacity: .88; }
/* With the Enrich Layer theme's palette applied, the primary takes its accent, as [data-el-emphasis=primary] does. */
${R}:is([data-el-buzz-theme-status=active],[data-el-buzz-theme-status=check]) [data-el-linear] .el-primary,
${R}:is([data-el-buzz-theme-status=active],[data-el-buzz-theme-status=check]) [data-el-linear] .el-primary:hover:not(:disabled) { background: var(--component-button-primary-bg, var(--main, var(--accent-9))) !important; color: var(--component-button-primary-fg, var(--accent-contrast, var(--neutral-1, #151715))) !important; }
/* State icons: with the Enrich Layer theme present, its status colours (warning, success). */
${R}[data-el-buzz-theme] [data-el-linear] [data-state-type=started] .el-state-icon { color: var(--icon-status-progress, var(--amber-11, #efc078)); }
${R}[data-el-buzz-theme] [data-el-linear] [data-state-type=completed] .el-state-icon { color: var(--icon-status-complete, var(--accent-11)); }
${R} [data-el-linear] .el-copy-link, ${R} [data-el-linear] .el-back { background: transparent !important; }
/* List / Board: .buzz-tabs[data-variant="segmented"]. */
${R} [data-el-linear] .el-segments { --el-control-min-height: calc(var(--size-control-sm, 2rem) - 2 * var(--space-1, .25rem)); min-height: 0; display: inline-flex; gap: var(--space-1, .25rem); padding: var(--space-1, .25rem); border: 0; border-radius: var(--radius-pill, 9999px) !important; background: var(--surface-inset, #f5f5f6); }
${R} [data-el-linear] .el-segments button { min-width: 4.5rem; min-height: calc(var(--size-control-sm, 2rem) - 2 * var(--space-1, .25rem)) !important; padding: 0 var(--space-3, .75rem) !important; border-radius: var(--radius-pill, 9999px) !important; background: transparent !important; color: var(--text-subtle, #525252) !important; }
${R} [data-el-linear] .el-segments button:hover:not([aria-pressed=true]) { background: var(--affordance-subtle-hover, #f1f1f2) !important; color: var(--text-standard, #0f0f0f) !important; }
${R} [data-el-linear] .el-segments button[aria-pressed=true] { background: var(--surface-control-selected, #fff) !important; color: var(--text-control-selected, #0f0f0f) !important; box-shadow: var(--shadow-xs, 0 1px 2px rgba(0,0,0,.05)); font-weight: var(--type-weight-semibold, 500); }
/* Issue list: .navigation-item rows (rounded, hover fill, no rules) under a caption header. */
${R} [data-el-linear] .el-list-head { padding: var(--space-1, .25rem) var(--space-3, .75rem); border: 0; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-linear] button.el-issue-row { min-height: var(--size-control, 2.5rem); padding: var(--space-2, .5rem) var(--space-3, .75rem) !important; border: 0; border-radius: var(--radius-row, 1rem) !important; background: transparent !important; align-items: center; }
${R} [data-el-linear] button.el-issue-row:hover { background: var(--affordance-row-hover, #f5f5f6) !important; }
${R} [data-el-linear] .el-issue-title { font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-linear] :is(.el-issue-id, .el-col-extra, .el-group-count, .el-card-meta, .el-refresh, .el-column-empty) { color: var(--text-subtle, #525252); }
${R} [data-el-linear] .el-assignment-groups { gap: var(--space-4, 1rem); }
${R} [data-el-linear] .el-assignment-groups .el-group-head { min-height: var(--size-row, 2rem); padding: 0 var(--space-3, .75rem); border: 0; border-radius: var(--radius-row, 1rem); background: transparent; font-size: var(--text-caption, .75rem) !important; color: var(--text-subtle, #525252); }
${R} [data-el-linear] .el-assignment-groups .el-group-head .el-state { font-weight: var(--type-weight-semibold, 500); color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] .el-assignment-groups button.el-issue-row { min-height: var(--size-row, 2rem); padding: var(--space-1h, .375rem) var(--space-3, .75rem) !important; }
/* Board: lanes on --surface-inset, cards drawn like Buzz's conversation cards. */
${R} [data-el-linear] .el-column { border-top: 0 !important; padding-top: var(--space-2, .5rem) !important; }
${R} [data-el-linear] .el-column .el-count { background: var(--surface-panel, #fff); }
${R} [data-el-linear] .el-column[data-drop] { background: var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-linear] .el-board-card { border-radius: var(--radius-row, 1rem) !important; transition: border-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] .el-board-card:hover { border-color: var(--border-prominent, #808080); }
${R} [data-el-linear] .el-board-card .el-card-title:hover { background: transparent !important; }
${R} [data-el-linear] .el-board-card[data-insert]::before, ${R} [data-el-linear] .el-board-end[data-insert]::before { height: 2px; border-radius: var(--radius-pill, 9999px); background: var(--border-focus, #000); }
${R} [data-el-linear] .el-drag-preview { padding: var(--space-2, .5rem) var(--space-3, .75rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-row, 1rem); background: var(--surface-panel, #fff); box-shadow: var(--shadow-popover, 0 8px 24px rgba(0,0,0,.12)); }
${R} [data-el-linear] .el-card-actions summary { border-radius: var(--radius-pill, 9999px); color: var(--text-subtle, #525252); }
${R} [data-el-linear] .el-card-actions summary:hover { background: var(--affordance-subtle-hover, #f1f1f2); }
/* Lane options, Jump to lane, the board scope and View: Buzz's menu button (a subtle .buzz-button with a
   chevron) and .buzz-menu-popup rows (.buzz-menu-item, -group-label, -separator, -note, check indicator). */
${R} [data-el-linear] .el-lane-head { margin: 0 0 var(--space-2, .5rem); gap: var(--space-1, .25rem); }
${R} [data-el-linear] :is(.el-lane-actions, .el-menu) summary { border-radius: var(--radius-pill, 9999px); color: var(--text-subtle, #525252); transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] :is(.el-lane-actions, .el-menu) summary:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] .el-menu > summary { min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-2h, .625rem) 0 var(--space-3, .75rem); gap: var(--space-1h, .375rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-linear] .el-menu[open] > summary { background: var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-linear] .el-menu-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${R} [data-el-linear] .el-menu-chevron { flex: none; color: var(--text-subtle, #525252); transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] .el-menu[open] .el-menu-chevron { transform: rotate(180deg); }
${R} [data-el-linear] .el-view-menu > summary .el-count { min-width: 1.25rem; justify-content: center; background: var(--surface-panel, #fff); color: var(--text-standard, #0f0f0f); }
${R} [data-el-linear] .el-menu-popup { top: calc(100% + var(--space-1, .25rem)); min-width: 11.5rem; max-width: min(20rem, calc(100vw - var(--space-4, 1rem))); max-height: min(32rem, 80vh); overflow-y: auto; white-space: normal; }
${R} [data-el-linear] .el-scope .el-menu-popup { left: 0; right: auto; min-width: 14rem; }
${R} [data-el-linear] .el-view-menu .el-menu-popup { width: 17rem; }
${R} [data-el-linear] .el-move-menu button.el-menu-item, ${R} [data-el-linear] .el-move-menu label.el-menu-check { min-height: var(--size-row, 2rem); margin: 0; padding: var(--space-1h, .375rem) var(--space-3, .75rem) !important; border: 0; border-radius: var(--radius-row, 1rem) !important; background: transparent; color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem); font-weight: normal; text-align: start; }
${R} [data-el-linear] .el-move-menu :is(button.el-menu-item, label.el-menu-check):hover { background: var(--affordance-subtle-hover, #f1f1f2) !important; }
${R} [data-el-linear] .el-move-menu label.el-menu-check { display: flex; align-items: center; gap: var(--space-2, .5rem); cursor: default; }
${R} [data-el-linear] .el-menu-check input { flex: none; width: 1rem; height: 1rem; margin: 0; accent-color: var(--affordance-prominent, #0f0f0f); }
${R} [data-el-linear] .el-menu-check:has(input:focus-visible) { outline: 2px solid var(--border-focus, #000); outline-offset: -2px; }
${R} [data-el-linear] .el-menu-check input:focus-visible { outline: none; }
${R} [data-el-linear] .el-menu-item-indicator { display: grid; flex: none; width: 1rem; height: 1rem; place-items: center; visibility: hidden; }
${R} [data-el-linear] [aria-current] > .el-menu-item-indicator { visibility: visible; }
${R} [data-el-linear] .el-menu-group-label { padding: var(--space-2, .5rem) var(--space-3, .75rem) var(--space-1, .25rem); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-linear] .el-menu-separator { height: 1px; margin: var(--space-1, .25rem) 0; background: var(--border-standard, #e8e8e8); }
${R} [data-el-linear] .el-menu-note { margin: 0; padding: var(--space-2, .5rem) var(--space-3, .75rem); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); }
${R} [data-el-linear] .el-move-menu .el-menu-danger { color: var(--text-danger, #b42318) !important; }
${R} [data-el-linear] .el-menu-hint { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-linear] .el-menu-item .el-state { font-size: inherit; gap: var(--space-2, .5rem); }
${R} [data-el-linear] .el-jump > summary { background: transparent; color: var(--text-subtle, #525252); font-weight: normal; font-size: var(--text-caption, .75rem); min-height: var(--size-control-sm, 2rem); }
/* Header: the scope menu sits on the title's line. */
${R} [data-el-linear] .el-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1, .25rem) var(--space-3, .75rem); min-width: 0; }
${R} [data-el-linear] .el-title-row .el-scope { min-width: 0; max-width: 100%; }
${R} [data-el-linear] .el-title-row .el-scope > summary { max-width: 100%; }
/* Search field (search-field.css .search-field): pill, the icon inside, Enter searches, × clears. */
${R} [data-el-linear] .el-search-field { display: flex; align-items: center; gap: var(--space-2, .5rem); box-sizing: border-box; width: 100%; min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-1, .25rem) 0 var(--space-control-inset, 1rem); border: 1px solid var(--border-prominent, #c9c9c9); border-radius: var(--radius-pill, 9999px); background: var(--surface-panel, #fff); color: var(--text-metadata, var(--text-subtle, #525252)); cursor: text; transition: border-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] .el-search-field:focus-within { border-color: var(--border-focus, #000); }
${R} [data-el-linear] .el-search-field .el-search-icon { flex: none; width: 1rem; height: 1rem; }
${R} [data-el-linear] .el-search-field input[type=search] { flex: 1; width: 0; min-width: 0; height: calc(var(--size-control-sm, 2rem) - 2px) !important; min-height: 0 !important; margin: 0; padding: 0 !important; border: 0 !important; border-radius: 0 !important; outline: none !important; box-shadow: none !important; background: transparent !important; color: var(--text-standard, #0f0f0f); font: inherit; font-size: var(--text-body-sm, .875rem); appearance: none; }
${R} [data-el-linear] .el-search-field input::-webkit-search-cancel-button { display: none; }
${R} [data-el-linear] .el-search-field button.el-search-clear { display: grid; flex: none; place-items: center; width: 1.5rem; height: 1.5rem; min-height: 0 !important; margin-inline-end: var(--space-half, .125rem); padding: 0 !important; border: 0 !important; border-radius: var(--radius-pill, 9999px) !important; background: transparent !important; color: var(--text-subtle, #525252) !important; }
${R} [data-el-linear] .el-search-field button.el-search-clear:hover { background: var(--affordance-subtle-hover, #f1f1f2) !important; color: var(--text-standard, #0f0f0f) !important; }
${R} [data-el-linear] .el-search-field button.el-search-clear svg { width: .875rem; height: .875rem; }
${R} [data-el-linear] .el-move-menu { gap: 0; padding: var(--space-1, .25rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); background: var(--surface-panel, #fff); box-shadow: var(--shadow-popover, 0 8px 24px rgba(0,0,0,.12)); }
${R} [data-el-linear] .el-move-menu button { min-height: var(--size-row, 2rem); padding: 0 var(--space-2, .5rem); border-radius: var(--radius-row, 1rem) !important; }
${R} [data-el-linear] .el-move-menu label { display: grid; gap: var(--space-1, .25rem); margin-top: var(--space-1, .25rem); padding: var(--space-2, .5rem) var(--space-2, .5rem) var(--space-1, .25rem); border-top: 1px solid var(--border-standard, #e8e8e8); }
/* Contained blocks (notices, key form, credentials, since-last-looked, code): rounded inset containers. */
${R} [data-el-linear] :is(.el-notice, .el-connect, .el-since, .el-rich-text pre, .el-mirror-graph) { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem) !important; background: var(--surface-inset, #f5f5f6); }
${R} [data-el-linear] .el-since-quiet { background: none; border-color: transparent; }
${R} [data-el-linear] .el-notice { padding: var(--space-3, .75rem) var(--space-4, 1rem); }
${R} [data-el-linear] .el-connect { padding: var(--space-4, 1rem); }
${R} [data-el-linear] :is(.el-since li, .el-graph-edges li, .el-handoffs li, .el-events li) { border-top-color: var(--border-standard, #e8e8e8); }
${R} [data-el-linear] .el-graph-node { border-color: var(--border-standard, #e8e8e8); border-radius: var(--radius-row, 1rem); background: var(--surface-panel, #fff); }
${R} [data-el-linear] .el-graph-node[aria-current="true"] { border-color: var(--border-focus, #000); }
${R} [data-el-linear] :is(.el-issue-nav a, .el-direct-link, .el-rich-text a, .el-rel-link) { color: var(--text-standard, #0f0f0f); }
/* Issue detail, on the page and in Buzz's panel (Panels.module.css): properties as caption/value pairs. */
${R} [data-el-linear] .el-properties { border-block: 0; padding: 0; gap: var(--space-3, .75rem) var(--space-6, 1.5rem); }
${R} [data-el-linear] .el-properties dt { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-linear] .el-properties dd { font-size: var(--text-body-sm, .875rem); }
/* In Buzz's side panel the properties are .buzz-preference-row rows: label left, value right. Below
   18rem of panel width a row stacks the value under its label. */
${R} .el-issue-panel [data-el-linear] .el-properties { grid-template-columns: minmax(0,1fr); gap: 0; margin-inline: calc(-1 * var(--space-3, .75rem)); }
${R} .el-issue-panel [data-el-linear] .el-properties > div { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-4, 1rem); min-height: var(--size-row, 2rem); box-sizing: border-box; padding: var(--space-2, .5rem) var(--space-3, .75rem); border-radius: var(--radius-row, 1rem); }
${R} .el-issue-panel [data-el-linear] .el-properties dt { flex: none; margin: 0; color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem); }
${R} .el-issue-panel [data-el-linear] .el-properties dd { min-width: 0; text-align: end; color: var(--text-subtle, #525252); }
${R} .el-issue-panel [data-el-linear] .el-properties dd .el-state { font-size: inherit; }
@container (max-width: 18rem) {
  ${R} .el-issue-panel [data-el-linear] .el-properties > div { display: grid; gap: var(--space-half, .125rem); }
  ${R} .el-issue-panel [data-el-linear] .el-properties dt { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
  ${R} .el-issue-panel [data-el-linear] .el-properties dd { text-align: start; color: var(--text-standard, #0f0f0f); }
}
${R} [data-el-linear] .el-journey { border-bottom-color: var(--border-standard, #e8e8e8); }
${R} [data-el-linear] .el-rich-text { font-size: var(--text-body, 1rem); }
${R} [data-el-linear] .el-rich-text code { background: var(--surface-inset, #f5f5f6); border-radius: var(--radius-badge, .375rem); }
.el-issue-panel { border-inline-start-color: var(--border-standard, #e8e8e8); }
/* The issue preview under a link or message: el-unfurl's card (LinkPreviews.module.css .setup).
   Its display stays at LINEAR_CSS's plain specificity, not under the :root prefix, so a plugin that
   reuses the preview link and hides one (Standups' bare-ID fallback) keeps it hidden. */
a[data-el-linear-preview] { display: flex; flex-direction: column; }
${R} a[data-el-linear-preview] {
  gap: var(--space-half, .125rem); box-sizing: border-box; width: 32.5rem; max-width: 100%; min-width: 0;
  margin-block: var(--space-half, .125rem); padding: var(--space-2, .5rem) var(--space-3, .75rem);
  border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem);
  background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); text-decoration: none; overflow-wrap: anywhere;
  font: inherit; font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4286);
  transition: background-color var(--duration-state, 150ms) var(--easing-state, ease);
}
${R} a[data-el-linear-preview]:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); text-decoration: none; }
${R} a[data-el-linear-preview]:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
${R} a[data-el-linear-preview] small { font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); color: var(--text-subtle, #525252); }
${R} a[data-el-linear-preview] strong { font-weight: var(--type-weight-semibold, 500); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
${R} a[data-el-linear-preview] .el-preview-heading { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-1, .25rem) var(--space-2, .5rem); }
${R} a[data-el-linear-preview] [data-el-badge] { align-self: center; min-height: 0; padding: 0 var(--space-1h, .375rem); background: var(--surface-panel, #fff); font-weight: var(--type-weight-semibold, 500); }
.el-linear-message-previews { display: flex; flex-direction: column; align-items: flex-start; width: 100%; min-width: 0; }
html:not([data-message-density="compact"]) .el-linear-message-previews[data-el-own] { align-items: flex-end; }
.el-linear-preview-dismissable { position: relative; display: flex; flex-direction: column; width: 32.5rem; max-width: 100%; min-width: 0; }
${R} .el-linear-preview-dismissable > a[data-el-linear-preview] { width: 100%; padding-inline-end: 2.25rem; }
.el-linear-preview-close { position: absolute; top: var(--space-1h, .375rem); inset-inline-end: var(--space-1h, .375rem); display: inline-flex; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); opacity: 0; transition: opacity var(--duration-state, 150ms) var(--easing-state, ease); }
.el-linear-preview-dismissable:hover .el-linear-preview-close, .el-linear-preview-dismissable:focus-within .el-linear-preview-close { opacity: 1; }
.el-linear-preview-close-btn { display: inline-grid; place-items: center; width: 1.75rem; height: 1.75rem; padding: 0; border: 0; border-radius: var(--radius-pill, 9999px); background: transparent; color: var(--text-subtle, #525252); cursor: pointer; }
.el-linear-preview-close-btn:hover { background: var(--affordance-subtle-hover, #f1f1f2); }
.el-linear-preview-close-btn:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { ${R} :is([data-el-linear], a[data-el-linear-preview]), ${R} :is([data-el-linear], a[data-el-linear-preview]) *, .el-linear-preview-close { transition: none !important; } }
`;

// Ask agent: the toolbar pill (modelled on the View menu's pill) and the agent tab (Buzz's PanelWorkspace content,
// Messages.module.css composer and chips). Buzz's variables throughout, light values as fallbacks.
export const AGENT_CSS = `
${R} [data-el-linear] .el-agent-toggle { display:inline-flex; align-items:center; gap:var(--space-2, .5rem); min-width:0; }
${R} [data-el-linear] .el-agent-button { display:inline-flex; align-items:center; gap:var(--space-1h, .375rem); min-height:2rem; padding:0 var(--space-3, .75rem) 0 var(--space-1, .25rem); border:1px solid var(--border-standard, #e4e4e7); border-radius:var(--radius-pill, 9999px); background:transparent; color:var(--text-standard, #18181b); font:inherit; font-size:var(--text-body-sm, .8125rem); font-weight:var(--type-weight-semibold, 500); cursor:pointer; transition:background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-linear] .el-agent-button:hover { background:var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-linear] .el-agent-button[aria-pressed=true] { background:var(--affordance-subtle, #f4f4f5); border-color:var(--border-focus, #18181b); }
${R} [data-el-linear] .el-agent-note { color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); }
@container (max-width:560px) { ${R} [data-el-linear] .el-agent-label { display:none; } ${R} [data-el-linear] .el-agent-button { padding:0 var(--space-1, .25rem); } }
${R} .el-agent-avatar { display:inline-grid; place-items:center; flex:none; width:1.5rem; height:1.5rem; overflow:hidden; border-radius:var(--radius-pill, 9999px); background:var(--surface-inset, #f4f4f5); color:var(--text-standard, #18181b); font-size:var(--text-caption, .75rem); font-weight:var(--type-weight-semibold, 500); }
${R} .el-agent-avatar img { width:100%; height:100%; object-fit:cover; }
${R} [role=tab] .el-agent-avatar, ${R} button .el-agent-avatar { width:1.25rem; height:1.25rem; }
${R} .el-agent-panel { display:flex; flex-direction:column; height:100%; min-height:0; box-sizing:border-box; color:var(--text-standard, #18181b); font-size:var(--text-body-sm, .8125rem); }
${R} .el-agent-head { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2, .5rem); padding:var(--space-2, .5rem) var(--space-panel-inset, 16px); border-bottom:1px solid var(--border-standard, #e4e4e7); color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); }
${R} .el-agent-head .el-agent-picker { margin-inline-start:auto; }
${R} .el-agent-head select { font:inherit; color:var(--text-standard, #18181b); background:transparent; border:1px solid var(--border-standard, #e4e4e7); border-radius:var(--radius-container, .75rem); padding:var(--space-0h, .125rem) var(--space-2, .5rem); }
${R} .el-agent-link { padding:0; border:0; background:none; color:var(--text-standard, #18181b); font:inherit; font-weight:var(--type-weight-semibold, 500); text-decoration:underline; text-underline-offset:2px; cursor:pointer; }
${R} .el-agent-panel .el-visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
${R} .el-agent-empty { display:grid; justify-items:center; align-content:center; gap:var(--space-2, .5rem); flex:1; margin:0; padding:var(--space-6, 1.5rem) var(--space-panel-inset, 16px); text-align:center; color:var(--text-subtle, #525252); }
${R} .el-agent-empty strong { color:var(--text-standard, #18181b); font-weight:var(--type-weight-semibold, 500); }
${R} .el-agent-empty p { margin:0; max-width:22rem; }
${R} .el-agent-start .el-agent-avatar { width:2.5rem; height:2.5rem; font-size:var(--text-body-sm, .8125rem); }
${R} .el-agent-thread { flex:1; min-height:0; display:flex; flex-direction:column; }
${R} .el-agent-thread > * { flex:1; min-height:0; }
${R} .el-agent-context { display:flex; flex-wrap:wrap; gap:var(--space-1h, .375rem); padding:var(--space-2, .5rem) var(--space-panel-inset, 16px) 0; }
${R} .el-agent-chip { display:inline-flex; align-items:center; gap:var(--space-1, .25rem); min-height:1.5rem; padding:0 var(--space-2, .5rem); border:1px solid var(--border-standard, #e4e4e7); border-radius:var(--radius-pill, 9999px); background:var(--surface-inset, #f4f4f5); color:var(--text-standard, #18181b); font:inherit; font-size:var(--text-caption, .75rem); }
${R} button.el-agent-chip { cursor:pointer; background:transparent; transition:background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} button.el-agent-chip:hover { background:var(--affordance-subtle-hover, #f1f1f2); }
${R} .el-agent-chip > button { padding:0; border:0; background:none; color:var(--text-subtle, #525252); font:inherit; cursor:pointer; }
${R} .el-agent-composer { display:grid; gap:var(--space-2, .5rem); padding-bottom:var(--space-panel-inset, 16px); }
${R} .el-agent-composer textarea { margin:0 var(--space-panel-inset, 16px); box-sizing:border-box; width:calc(100% - 2 * var(--space-panel-inset, 16px)); min-height:4.5rem; resize:vertical; padding:var(--space-2, .5rem) var(--space-3, .75rem); border:1px solid var(--border-standard, #e4e4e7); border-radius:var(--radius-container, .75rem); background:var(--surface-panel, #fff); color:var(--text-standard, #18181b); font:inherit; }
${R} .el-agent-composer textarea:focus-visible, ${R} .el-agent-panel button:focus-visible, ${R} .el-agent-panel select:focus-visible { outline:2px solid var(--border-focus, #000); outline-offset:2px; }
${R} .el-agent-actions { display:flex; align-items:center; justify-content:flex-end; gap:var(--space-2, .5rem); padding:0 var(--space-panel-inset, 16px); }
${R} .el-agent-actions [role=alert], ${R} .el-agent-error { margin:0; color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); }
${R} .el-agent-actions button { min-height:2rem; padding:0 var(--space-3, .75rem); border:0; border-radius:var(--radius-pill, 9999px); background:var(--affordance-strong, #18181b); color:var(--text-inverse, #fff); font:inherit; font-weight:var(--type-weight-semibold, 500); cursor:pointer; }
${R} .el-agent-actions button:disabled { opacity:.5; cursor:default; }
@media (prefers-reduced-motion: reduce) { ${R} :is(.el-agent-button, .el-agent-chip) { transition:none !important; } }
`;

// An issue key linked in a message (issue-keys.ts): Buzz's own inline link (InlineReference.module.css .link) with core
// tokens. Deliberately one class, so Buzz's message rules for links, such as a message bubble's own link colour and no
// hover fill (Messages.module.css .messageBubble .text a), outrank it as they outrank Buzz's own link class.
export const KEY_LINK_CSS = `
.el-linear-key-link { padding:var(--space-half, .125rem); margin-inline:calc(-1 * var(--space-half, .125rem)); border-radius:var(--radius-chip, .75rem); color:var(--text-link, #0f0f0f); background:transparent; text-decoration:underline; overflow-wrap:anywhere; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
.el-linear-key-link:hover { background:var(--affordance-link-hover, #f1f1f2); }
.el-linear-key-link:focus-visible { outline:2px solid var(--border-focus, #000); outline-offset:2px; }
.el-linear-key-link .el-linear-key-icon { display:inline-block; width:1em; height:1em; margin-right:calc(var(--space-half, .125rem) * 1.5); vertical-align:-0.125em; }
.el-linear-key-link .el-linear-key-lead { white-space:nowrap; }
.el-linear-quiet-settings { display:grid; gap:var(--space-3, .75rem); min-width:0; }
.el-linear-quiet-intro, .el-linear-quiet-note { margin:0; color:var(--text-subtle, #525252); font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.4285714285714286); }
.el-linear-quiet-group { min-width:0; overflow-wrap:anywhere; padding:0 var(--space-4, 1rem); border:1px solid var(--border-standard, #e8e8e8); border-radius:var(--radius-container, 1rem); }
.el-linear-quiet-row { display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:center; gap:var(--space-4, 1rem); min-width:0; padding:var(--space-3, .75rem) 0; }
.el-linear-quiet-row + .el-linear-quiet-row { border-top:1px solid var(--border-standard, #e8e8e8); }
.el-linear-quiet-text { display:grid; gap:var(--space-half, .125rem); min-width:0; }
.el-linear-quiet-name { color:var(--text-standard, #0f0f0f); cursor:pointer; font-size:var(--text-body-sm, .875rem); line-height:var(--text-body-sm--line-height, 1.4285714285714286); }
.el-linear-quiet-hint { color:var(--text-subtle, #525252); font-size:var(--text-caption, .75rem); line-height:var(--text-caption--line-height, 1.3333333333333333); }
`;
