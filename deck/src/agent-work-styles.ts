// The styles of the Factory workspaces view and Fleet's session tools, in Buzz's core tokens
// (shared/buzz-core-tokens.json), each with Buzz's light value for a Buzz without it. The form follows Buzz's settings
// card (the container radius and the standard border), without its inset fill, which Buzz's own fields and buttons have.
export const AGENT_WORK_CSS = `
/* Buzz's own controls keep Buzz's layered look: Deck's rules for its plain buttons and fields are undone on them. */
:root:root:root:root:root [data-el-deck] :is(.el-agent-form, .el-agent-tools, .el-agent-toolbar, .el-agent-actions, .el-agent-workspaces, .el-deck-fleet) :is([data-buzz-ui], [data-buzz-ui] *):not(textarea, [aria-hidden="true"]) { all:revert-layer !important; }
/* On a page as dark as Buzz's inset surface, its field needs an edge to be seen. */
:root:root:root:root:root:root [data-el-deck] .el-agent-form input[data-buzz-ui]:not(:focus) { box-shadow:inset 0 0 0 1px var(--border-standard, #e8e8e8) !important; }
:root:root [data-el-deck] .el-agent-form { display:grid; gap:var(--space-3, .75rem); margin-block:var(--space-3, .75rem) var(--space-4, 1rem); padding:var(--space-4, 1rem); border-radius:var(--radius-container, 1.25rem); border:1px solid var(--border-standard, #e8e8e8); color:var(--text-standard, #0f0f0f); }
:root:root [data-el-deck] .el-agent-form .el-deck-field { margin:0; max-width:none; }
:root:root [data-el-deck] .el-agent-form .el-deck-notice { margin:0; }
:root:root [data-el-deck] .el-agent-tools .el-deck-notice { background:transparent; }
:root:root [data-el-deck] .el-agent-tools .el-deck-notice .el-agent-actions { margin-block-start:var(--space-3, .75rem); }
:root:root [data-el-deck] .el-agent-form .el-deck-strong { font-weight:500; }
:root:root [data-el-deck] .el-agent-fields { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap:var(--space-3, .75rem); align-items:end; }
:root:root [data-el-deck] :is(.el-agent-actions, .el-agent-start-row, .el-agent-tools-row) { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2, .5rem) var(--space-3, .75rem); min-width:0; }
:root:root [data-el-deck] .el-agent-start-row { align-items:end; }
:root:root [data-el-deck] .el-agent-start-row > :first-child { flex:0 1 16rem; }
:root:root [data-el-deck] :is(.el-agent-actions, .el-agent-start-row, .el-agent-tools-row, .el-agent-outcome) p { margin:0; min-width:0; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-agent-start-row > p { flex:1 1 14rem; padding-block:var(--space-2, .5rem); }
:root:root [data-el-deck] .el-agent-tools { margin-block:var(--space-3, .75rem); }
:root:root [data-el-deck] .el-agent-problem { order:1; flex-basis:100%; margin:0; color:var(--text-danger, #a9252c); font-size:var(--text-body-sm, .875rem); white-space:normal; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-agent-tab { align-self:center; white-space:nowrap; }
:root:root [data-el-deck] .el-deck-fleet .el-deck-table-actions { flex-wrap:wrap; }
:root:root [data-el-deck] .el-agent-toolbar { overflow-wrap:normal; }
:root:root [data-el-deck] .el-agent-whose { flex:0 0 13rem; }
:root:root [data-el-deck] .el-agent-toolbar > .el-deck-field:is(:nth-child(2), :nth-child(3)) { flex:0 1 11rem; }
@container operator (min-width:561px) { :root:root [data-el-deck] .el-deck-fleet .el-deck-table td:last-child:not([colspan]) { width:45%; } }
:root:root [data-el-deck] .el-agent-reading { min-height:1.5em; margin-block:0 var(--space-3, .75rem); }
:root:root [data-el-deck] .el-agent-branch { overflow-wrap:anywhere; font-weight:400; }
:root:root [data-el-deck] .el-agent-workspaces tr[data-with-result] > :is(th, td) { border-block-end:0; }
:root:root [data-el-deck] .el-agent-outcome { display:grid; gap:var(--space-2, .5rem); padding:var(--space-3, .75rem); border-radius:var(--radius-row, 1rem); border:1px solid var(--border-standard, #e8e8e8); white-space:normal; }
:root:root [data-el-deck] .el-agent-outcome p[role=alert] { color:var(--text-danger, #a9252c); }
:root:root [data-el-deck] .el-agent-skeleton { display:grid; gap:var(--space-2, .5rem); }
:root:root [data-el-deck] .el-agent-skeleton > span { box-sizing:border-box; block-size:3.25rem; border-radius:var(--radius-row, 1rem); border:1px solid var(--border-standard, #e8e8e8); background:var(--surface-inset, #f5f5f6); }
`;
