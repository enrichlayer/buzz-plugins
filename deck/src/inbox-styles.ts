// The Decision inbox's styles, on Buzz's core tokens with Buzz's light values as fallbacks. Cards are modelled on
// Buzz's inset settings groups (SettingsGroup with PreferenceRow): an inset surface, a standard border, container
// radius, and Buzz's focus ring on the card that has the keyboard. Buzz's own controls keep Buzz's look, as in the
// Task dashboards view (dashboard-styles.ts).
export const INBOX_CSS = `
:root:root:root:root:root [data-el-deck] .el-inbox :is([data-buzz-ui],[data-buzz-ui] *):not(.el-inbox-badges) { all:revert-layer !important; }
:root:root:root:root:root [data-el-deck] .el-inbox-search input[type="search"][data-buzz-ui]:focus-visible { outline:none !important; }
.el-inbox { display:grid; gap:var(--space-4,16px); min-width:0; margin-block-start:var(--space-2,8px); }
.el-inbox > * { min-width:0; }
:root:root:root [data-el-deck] .el-inbox > p, :root:root:root [data-el-deck] .el-inbox :is(h2,h3,p,ul,dl) { margin-block:0; }
.el-inbox-tools, .el-inbox-actions, .el-inbox-batch, .el-inbox-entry, .el-inbox-options { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2,8px); }
.el-inbox-search { flex:1 1 14rem; max-width:24rem; }
.el-inbox-filter { flex:0 1 26rem; }
.el-inbox-field { flex:1 1 16rem; max-width:28rem; }
.el-inbox-list { display:grid; gap:var(--space-2,8px); }
:root:root:root [data-el-deck] .el-inbox-card { display:grid; gap:var(--space-3,12px); padding:var(--space-3,12px) var(--space-4,16px); border:1px solid var(--border-standard,#e5e5e5);
  border-radius:var(--radius-container,12px); background:var(--surface-inset,#fafafa); color:var(--text-standard,#171717); transition:border-color var(--duration-fast,120ms) var(--easing-state,ease); }
:root:root:root [data-el-deck] .el-inbox-card[data-current] { border-color:var(--border-prominent,#a3a3a3); }
:root:root:root [data-el-deck] .el-inbox-card[data-selected] { border-color:var(--border-accent,#2563eb); }
:root:root:root [data-el-deck] .el-inbox-card:focus-visible { outline:2px solid var(--border-focus,#2563eb); outline-offset:2px; }
.el-inbox-head { display:flex; align-items:flex-start; justify-content:space-between; gap:var(--space-3,12px); }
.el-inbox-title { display:grid; gap:var(--space-1,4px); min-width:0; }
:root:root:root [data-el-deck] .el-inbox-title h3 { font-size:var(--text-card-title,0.9375rem); line-height:var(--text-card-title--line-height,1.4); font-weight:600; overflow-wrap:anywhere; }
:root:root:root [data-el-deck] .el-inbox-since h2 { font-size:var(--text-label,0.8125rem); line-height:var(--text-label--line-height,1.4); font-weight:600; }
:root:root:root [data-el-deck] .el-inbox-facts { color:var(--text-subtle,#737373); font-size:var(--text-body-sm,0.8125rem); line-height:var(--text-body-sm--line-height,1.5); font-weight:400; overflow-wrap:anywhere; }
.el-inbox-badges { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:var(--space-1,4px); flex:none; }
.el-inbox-body { display:grid; gap:var(--space-3,12px); }
:root:root:root [data-el-deck] .el-inbox-context { white-space:pre-wrap; overflow-wrap:anywhere; }
.el-inbox-letter { font-family:var(--font-mono,ui-monospace,monospace); font-weight:600; }
.el-inbox-recommended { font-weight:400; }
.el-inbox-options > * { max-width:100%; text-align:start; white-space:normal; }
.el-inbox-recommended { white-space:nowrap; }
:root:root:root [data-el-deck] .el-inbox-details { display:grid; grid-template-columns:max-content 1fr; gap:var(--space-1,4px) var(--space-3,12px); color:var(--text-subtle,#737373); font-size:var(--text-body-sm,0.8125rem); }
:root:root:root [data-el-deck] .el-inbox-details dt { font-family:var(--font-mono,ui-monospace,monospace); font-weight:600; }
:root:root:root [data-el-deck] .el-inbox-details dd { margin:0; }
:root:root:root [data-el-deck] .el-inbox-since { display:grid; gap:var(--space-2,8px); padding:var(--space-3,12px) var(--space-4,16px); border-radius:var(--radius-container,12px); background:var(--surface-inset-subtle,#f5f5f5); }
:root:root:root [data-el-deck] .el-inbox-since ul { display:grid; gap:var(--space-1,4px); padding:0; list-style:none; }
:root:root:root [data-el-deck] .el-inbox-batch { padding:var(--space-2,8px) var(--space-4,16px); border:1px solid var(--border-accent,#2563eb); border-radius:var(--radius-container,12px); }
@media (prefers-reduced-motion: reduce) { :root:root:root [data-el-deck] .el-inbox-card { transition:none; } }
@container operator (max-width:560px) {
  .el-inbox-search, .el-inbox-filter, .el-inbox-field { flex:1 1 100%; max-width:none; }
  .el-inbox-head { flex-direction:column; }
  .el-inbox-badges { justify-content:flex-start; }
}
`;
