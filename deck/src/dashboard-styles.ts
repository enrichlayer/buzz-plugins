// The task dashboard index's styles. Buzz's own controls keep Buzz's look: Deck's rules for its plain buttons, fields
// and headings are undone on them, as styles.ts does for Buzz's list. That works because Buzz styles these controls in
// cascade layers; SearchField's compact and capsule looks are not in one, so the view uses its default look.
export const DASHBOARDS_CSS = `
:root:root:root:root:root [data-el-deck] .el-dashboards :is([data-buzz-ui],[data-buzz-ui] *):not(.el-dashboards-badges) { all:revert-layer !important; }
/* Buzz's search field shows keyboard focus on its frame. */
:root:root:root:root:root [data-el-deck] .el-dashboards-search input[type="search"][data-buzz-ui]:focus-visible { outline:none !important; }
.el-dashboards { display:grid; gap:var(--space-6,24px); min-width:0; margin-block-start:var(--space-2,8px); }
.el-dashboards > *, .el-dashboards-group > * { min-width:0; }
.el-dashboards-tools { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-3,12px); }
.el-dashboards-search { flex:1 1 14rem; max-width:24rem; }
.el-dashboards-filter { flex:0 1 25rem; }
.el-dashboards-group { display:grid; gap:var(--space-3,12px); }
.el-dashboards-badges { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:var(--space-1,4px); }
.el-dashboards-more { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-3,12px); }
:root:root:root [data-el-deck] .el-dashboards > p, :root:root:root [data-el-deck] .el-dashboards-group > h2 { margin-block:0; }
:root:root:root [data-el-deck] .el-dashboards button.el-dashboards-row { display:flex; justify-content:space-between; width:100%; padding:10px 12px; border-radius:var(--radius-container,8px); text-align:start; }
.el-dashboards-rows { display:grid; gap:var(--space-1,4px); }
.el-dashboards-row .el-deck-meta { display:block; }
:root:root:root [data-el-deck] .el-dashboards-open[data-el-work-dock] { padding:0; }
@container operator (max-width:560px) {
  .el-dashboards-search, .el-dashboards-filter { flex:1 1 100%; max-width:none; }
  .el-dashboards-badges { flex-direction:column; align-items:flex-end; }
}
`;
