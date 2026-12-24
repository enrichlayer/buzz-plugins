// The Operator page's stylesheet, before the shared component styles (apply adds both, in that order).
export const DECK_CSS = `
[data-factory-notice]{display:grid;gap:.45rem;min-width:0;max-width:70ch;color:var(--neutral-12);overflow-wrap:anywhere;line-height:1.5}
[data-factory-notice] :is(p,h3,ol,ul,dl,dd){margin:0}
[data-factory-notice] h3{font-size:1rem;line-height:1.35;font-weight:600}
[data-factory-notice] .factory-label,[data-factory-notice] time{font-size:.8125rem;color:var(--neutral-11)}
[data-factory-notice="audit"] .factory-label{font-weight:600;color:var(--warning-11,var(--neutral-11))}
[data-factory-notice] :is(summary,button,a){color:var(--accent-11,var(--neutral-12));text-underline-offset:.16em}
[data-factory-notice] summary{cursor:pointer;min-height:2.75rem;align-content:center;width:fit-content}
[data-factory-notice] :is(summary,button,a):focus-visible{outline:2px solid var(--border-focus);outline-offset:2px}
[data-factory-notice] button{font:inherit;text-align:start;cursor:pointer;min-height:2.75rem;text-decoration:underline}
[data-factory-notice] .factory-detail{margin:.25rem 0 .5rem;padding-inline-start:.8rem;border-inline-start:2px solid var(--border);white-space:pre-line}
[data-factory-notice] :is(ol,ul){padding-inline-start:1.3rem}
[data-factory-notice] li{padding-block:.25rem}
[data-factory-notice] .factory-group{margin-block:.4rem}
[data-factory-notice] .factory-group dt{font-weight:600}
[data-factory-notice] .factory-history time{display:block}
[data-factory-notice] .factory-identifiers{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.2rem .75rem}
[data-factory-notice] .factory-identifiers dt{color:var(--neutral-11)}
/* Buzz wraps a registered page in a centered reading column. Operator's tables
   need the full page slot. Limit this override to the Operator mount. */
:root:root div:has(> [data-el-deck]),
:root:root div:has(> div > [data-el-deck]) { max-inline-size:none; }
:root:root [data-el-deck] { container:operator / inline-size; min-width:0; width:100%; color:var(--neutral-12); font-size:.875rem; line-height:1.5; overflow-wrap:anywhere; }
:root:root [data-el-deck] * { box-sizing:border-box; }
:root:root [data-el-deck] h1 { margin:0; font-size:1.5rem; line-height:1.25; font-weight:650; letter-spacing:-.02em; }
:root:root [data-el-deck] h2 { margin:0 0 8px; font-size:1rem; line-height:1.4; font-weight:600; }
:root:root [data-el-deck] h3 { margin:0 0 6px; font-size:.875rem; font-weight:600; }
:root:root [data-el-deck] p { margin:6px 0; }
:root:root [data-el-deck] strong { font-weight:600; }
:root:root [data-el-deck] button { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:5px 10px; min-height:36px; border:1px solid var(--border); background:var(--neutral-2); color:var(--neutral-12); font:inherit; font-weight:500; line-height:1.35; box-shadow:none; cursor:pointer; overflow-wrap:normal; }
:root:root [data-el-deck] button:hover:not(:disabled) { background:var(--neutral-4); border-color:var(--neutral-8); }
:root:root [data-el-deck] button:active:not(:disabled) { background:var(--neutral-5); }
:root:root [data-el-deck] button:disabled { opacity:.55; cursor:default; }
:root:root [data-el-deck] :is(button,input,textarea,select,a,summary,[tabindex]):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
:root:root [data-el-deck] a { color:var(--accent-link); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] a:hover { color:var(--accent-link-hover); }
:root:root [data-el-deck] .el-deck-quiet { background:transparent; border-color:transparent; }
:root:root [data-el-deck] .el-deck-strong { font-weight:600; }
:root:root [data-el-deck] button.el-deck-strong { background:var(--accent-4); border-color:var(--accent-7); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-danger { color:var(--text-danger); border-color:var(--border-danger); }
:root:root [data-el-deck] .el-deck-positive { background:var(--accent-4); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-meta { color:var(--neutral-11); font-size:.8125rem; line-height:1.5; }
:root:root [data-el-deck] .el-deck-layout { display:grid; grid-template-columns:10.5rem minmax(0,1fr); gap:clamp(16px,3cqw,36px); min-width:0; align-items:start; }
:root:root [data-el-deck] .el-deck-nav-disclosure { margin:0; min-width:0; align-self:start; position:sticky; top:12px; max-height:calc(100dvh - 116px); overflow:auto; scrollbar-color:var(--neutral-7) transparent; padding:0 12px 4px 2px; border-inline-end:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-nav-disclosure > summary { display:none; }
/* The work item owns the main pane; specialists stay in its destination picker. */
:root:root [data-el-deck] .el-deck-layout[data-work-home] { grid-template-columns:minmax(0,1fr); }
:root:root [data-el-deck] [data-work-home] .el-deck-nav-disclosure { position:static; max-height:50dvh; padding:0; border:0; }
:root:root [data-el-deck] [data-work-home] .el-deck-nav-disclosure > summary { display:list-item; cursor:pointer; border:1px solid var(--border); padding:7px 9px; }
:root:root [data-el-deck] [data-work-home] .el-deck-nav { grid-template-columns:repeat(auto-fit,minmax(min(12rem,100%),1fr)); padding-block:12px; }
:root:root [data-el-deck] .el-work-home { display:grid; gap:1rem; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-work-home > :is(button,h2,p) { justify-self:start; margin:0; }
:root:root [data-el-deck] .el-work-queue li { display:block; }
:root:root [data-el-deck] .el-work-home .el-work-queue li > button {
  display:inline-flex; justify-content:flex-start; text-align:start; padding-inline:0; margin:0;
  color:var(--neutral-12); font-weight:600;
}
:root:root [data-el-deck] .el-work-home .el-work-queue li { padding:.375rem 0 .625rem; }
:root:root [data-el-deck] .el-work-home > section { margin:0; }
:root:root [data-el-deck] .el-deck-nav { display:grid; gap:14px; }
:root:root [data-el-deck] .el-deck-nav .el-deck-nav-label { font-family:var(--el-font-label); text-transform:uppercase; letter-spacing:.05em; line-height:1rem; margin:0 0 .5rem; padding:0 8px; font-size:.75rem; font-weight:400; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-nav button { width:100%; justify-content:flex-start; border-color:transparent; background:transparent; text-align:left; padding:4px 8px; }
:root:root [data-el-deck] .el-deck-work-threads .el-deck-section > h2 { display:none; }
:root:root [data-el-deck] .el-deck-nav button[aria-current=page] { background:var(--accent-4); color:var(--accent-12); border-color:var(--accent-7); font-weight:600; }
:root:root [data-el-deck] .el-deck-content { min-width:0; }
:root:root [data-el-deck] .el-deck-content[data-narrow-content] { max-inline-size:58rem; }
:root:root [data-el-deck] .el-deck-content > :is(p,.el-deck-notice) { max-inline-size:72ch; }
:root:root [data-el-deck] .el-deck-view-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:10px 16px; margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-content > .el-deck-view-head { padding:0; border:0; }
:root:root [data-el-deck] .el-deck-page-meta { display:flex; flex-wrap:wrap; align-items:baseline; gap:.25rem 1rem; }
:root:root [data-el-deck] .el-deck-page-meta .el-deck-source { margin:0; }
:root:root [data-el-deck] .el-deck-head-title { display:flex; flex-wrap:wrap; align-items:center; gap:6px 12px; }
:root:root [data-el-deck] .el-deck-head-title > h2 { margin:0; }
:root:root [data-el-deck] .el-deck-source { margin-top:5px; }
:root:root [data-el-deck] .el-deck-source summary { min-width:0; color:var(--neutral-11); font-size:.8125rem; font-weight:400; padding:2px 0; }
:root:root [data-el-deck] .el-deck-facts { margin:4px 0 0; display:grid; grid-template-columns:auto minmax(0,1fr); gap:2px 12px; }
:root:root [data-el-deck] .el-deck-facts dd { margin:0; color:var(--neutral-12); }
:root:root [data-el-deck] .el-deck-status { display:inline-flex; align-items:center; gap:5px; font-size:.75rem; font-weight:600; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-status::before { content:""; display:block; inline-size:5px; block-size:5px; border-radius:50%; flex:none; background:currentColor; }
:root:root [data-el-deck] [data-tone=positive] { color:var(--text-success,var(--accent-12)); }
:root:root [data-el-deck] [data-tone=warning] { color:var(--text-warning,var(--neutral-12)); }
:root:root [data-el-deck] [data-tone=danger] { color:var(--text-danger,var(--neutral-12)); }
:root:root [data-el-deck] .el-deck-notice { padding:12px 14px; margin:12px 0; border:1px solid var(--border); background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-notice[data-tone=danger] { border-color:var(--border-danger); }
:root:root [data-el-deck] .el-deck-notice-body { margin-top:4px; color:var(--neutral-12); }
:root:root [data-el-deck] .el-deck-notice-body > :first-child { margin-top:0; }
:root:root [data-el-deck] .el-deck-notice-body > :last-child { margin-bottom:0; }
:root:root [data-el-deck] .el-deck-notice > strong { display:block; }
:root:root [data-el-deck] :is(.el-deck-toolbar,.el-deck-row-actions) { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; margin:12px 0; }
:root:root [data-el-deck] :is(.el-deck-toolbar,.el-deck-row-actions,.el-deck-filter) > .el-deck-field { margin:0; }
:root:root [data-el-deck] .el-deck-toolbar > .el-deck-field { flex:0 1 24rem; }
:root:root [data-el-deck] :is(form.el-deck-toolbar,.el-deck-definitions) { align-items:flex-end; }
:root:root [data-el-deck] .el-deck-tabs { display:flex; flex-wrap:wrap; gap:4px; min-width:0; }
:root:root [data-el-deck] .el-deck-tabs button { background:transparent; }
:root:root [data-el-deck] .el-deck-tabs button[aria-pressed=true] { background:var(--accent-4); border-color:var(--accent-8); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-summary { display:flex; flex-wrap:wrap; gap:6px 22px; margin:0 0 16px; padding-bottom:12px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-metric { display:flex; gap:7px; align-items:baseline; }
:root:root [data-el-deck] .el-deck-metric > span { color:var(--neutral-11); font-size:.8125rem; }
:root:root [data-el-deck] .el-deck-metric strong { font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-accounts { display:block; }
:root:root [data-el-deck] .el-deck-account { min-width:0; padding:12px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-account-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:6px 12px; }
:root:root [data-el-deck] .el-deck-account-head > div { min-width:0; flex:1 1 12rem; }
:root:root [data-el-deck] .el-deck-state { font-size:.8125rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-account[data-state=available] .el-deck-state { color:var(--text-success); }
:root:root [data-el-deck] .el-deck-account:is([data-state=credits-exhausted],[data-state=auth-expired]) .el-deck-state { color:var(--text-danger); }
:root:root [data-el-deck] .el-deck-window { display:grid; grid-template-columns:minmax(7rem,1fr) minmax(4rem,1.5fr) minmax(7rem,1fr); align-items:center; gap:6px 12px; margin-top:8px; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] progress { width:100%; min-width:0; accent-color:var(--accent-9); }
:root:root [data-el-deck] progress[data-risk=high] { accent-color:var(--text-danger); }
:root:root [data-el-deck] .el-capacity { container:capacity / inline-size; min-inline-size:0; color:var(--neutral-12); }
:root:root [data-el-deck] .el-cap-overview { display:grid; grid-template-columns:minmax(14rem,.85fr) minmax(19rem,1.15fr); border:1px solid var(--border-standard,var(--neutral-5)); background:var(--neutral-2); }
:root:root [data-el-deck] .el-cap-overview > section { min-inline-size:0; padding:clamp(15px,2.2cqi,26px); }
:root:root [data-el-deck] .el-cap-upcoming { border-inline-start:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-capacity h2[data-el-section-title] { margin:0; }
:root:root [data-el-deck] .el-cap-counts { display:flex; flex-wrap:wrap; align-items:start; gap:8px clamp(12px,3cqi,40px); margin-block:12px 14px; }
:root:root [data-el-deck] .el-cap-counts button { display:grid; gap:4px; min-width:0; justify-items:start; padding:2px 0; text-align:start; border:0; background:transparent; }
:root:root [data-el-deck] .el-cap-counts button strong { font-size:clamp(2.1rem,4cqi,3.25rem); font-weight:500; line-height:1; letter-spacing:-.045em; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-counts button span { font-size:.8125rem; font-weight:500; color:var(--neutral-11); text-decoration:underline; text-decoration-color:var(--neutral-7); text-underline-offset:4px; }
:root:root [data-el-deck] .el-cap-counts button:is(:hover,[aria-pressed=true]) span { color:var(--neutral-12); text-decoration:underline; text-underline-offset:4px; }
:root:root [data-el-deck] .el-cap-counts [data-capacity=capacity] strong,
:root:root [data-el-deck] .el-cap-account[data-capacity=capacity] .el-cap-reading strong { color:var(--accent-11); }
:root:root [data-el-deck] .el-cap-counts [data-capacity=limit] strong,
:root:root [data-el-deck] .el-cap-account[data-capacity=limit] .el-cap-reading strong { color:var(--text-danger); }
:root:root [data-el-deck] .el-cap-distribution { display:flex; gap:3px; block-size:5px; max-inline-size:29rem; }
:root:root [data-el-deck] .el-cap-distribution span { background:var(--neutral-7); }
:root:root [data-el-deck] .el-cap-distribution [data-capacity=capacity] { background:var(--accent-9); }
:root:root [data-el-deck] .el-cap-distribution [data-capacity=limit] { background:var(--border-danger); }
:root:root [data-el-deck] .el-cap-upcoming ol { list-style:none; margin:8px 0 0; padding:0; }
:root:root [data-el-deck] .el-cap-upcoming li + li { border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-cap-upcoming button { inline-size:100%; display:grid; grid-template-columns:5.5em minmax(0,1fr) auto; gap:8px; align-items:baseline; border:0; background:transparent; text-align:start; padding:6px 0; line-height:1.4; }
:root:root [data-el-deck] .el-cap-upcoming button:hover .el-cap-event-name { color:var(--accent-11); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] .el-cap-event-time { font-variant-numeric:tabular-nums; font-weight:600; }
:root:root [data-el-deck] .el-cap-event-name { min-width:0; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-event-name small { font-size:.75rem; margin-inline-start:8px; color:var(--neutral-11); }
:root:root [data-el-deck] .el-cap-link-arrow { align-self:center; justify-self:end; color:var(--accent-11); }
:root:root [data-el-deck] .el-cap-inventory { margin-block-start:clamp(20px,2.5cqi,32px); }
:root:root [data-el-deck] .el-cap-list-head { display:flex; align-items:end; justify-content:space-between; gap:8px 20px; margin-block-end:12px; }
:root:root [data-el-deck] .el-cap-list-head > div { display:flex; align-items:baseline; gap:8px; }
:root:root [data-el-deck] .el-cap-list-head .el-deck-field { width:min(16rem,100%); margin:0; }
:root:root [data-el-deck] .el-cap-clear { border:0; background:transparent; padding:0 4px; color:var(--accent-link); text-decoration:underline; text-underline-offset:3px; }
:root:root [data-el-deck] .el-cap-total { font-size:.8125rem; font-variant-numeric:tabular-nums; color:var(--neutral-11); }
:root:root [data-el-deck] :is(.el-cap-columns,.el-cap-account summary) { display:grid; grid-template-columns:minmax(0,1.6fr) minmax(8rem,1fr) minmax(9rem,.9fr) 1rem; gap:6px 18px; align-items:center; }
:root:root [data-el-deck] .el-cap-columns { border-block-end:1px solid var(--border-standard,var(--neutral-5)); padding:8px 10px; color:var(--neutral-11); font-size:.75rem; }
:root:root [data-el-deck] .el-cap-account { margin:0; border-block-end:1px solid var(--border-standard,var(--neutral-5)); }
:root:root [data-el-deck] .el-cap-account summary { padding:10px; color:var(--neutral-12); cursor:pointer; list-style:none; line-height:1.35; }
:root:root [data-el-deck] .el-cap-account summary:hover,
:root:root [data-el-deck] .el-cap-account[open] { background:var(--neutral-quiet-hover); }
:root:root [data-el-deck] .el-cap-account summary::-webkit-details-marker { display:none; }
:root:root [data-el-deck] :is(.el-cap-identity,.el-cap-reading,.el-cap-window) small { display:block; color:var(--neutral-11); font-size:.8125rem; font-weight:400; }
:root:root [data-el-deck] .el-cap-identity { overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-identity strong { font-weight:600; }
:root:root [data-el-deck] .el-cap-reading strong { font-size:1rem; font-weight:600; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-reset { color:var(--neutral-11); font-size:.8125rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-cap-chevron { align-self:center; justify-self:end; color:var(--neutral-11); }
:root:root [data-el-deck] .el-cap-account[open] .el-cap-chevron { transform:rotate(90deg); }
:root:root [data-el-deck] .el-cap-detail { padding:6px 12px 14px; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-cap-window { display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; margin-block-start:8px; }
:root:root [data-el-deck] .el-cap-measure { display:inline-flex; align-items:center; gap:6px; font-size:.8125rem; }
:root:root [data-el-deck] .el-cap-measure progress { width:4rem; height:6px; accent-color:var(--accent-9); }
:root:root [data-el-deck] .el-cap-scope { margin-block:12px 24px; color:var(--neutral-11); font-size:.8125rem; }
:root:root [data-el-deck] .el-cap-scope[open] > p { margin-block-start:8px; }
@container capacity (max-width:46rem) {
  :root:root [data-el-deck] .el-cap-overview { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-cap-upcoming { border-inline-start:0; border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
  :root:root [data-el-deck] .el-cap-distribution { max-inline-size:none; }
}
@container capacity (max-width:34rem) {
  :root:root [data-el-deck] .el-cap-overview > section { padding:12px 14px; }
  :root:root [data-el-deck] .el-cap-counts { margin-block:8px 10px; }
  :root:root [data-el-deck] .el-cap-list-head { flex-direction:column; align-items:stretch; }
  :root:root [data-el-deck] .el-cap-list-head .el-deck-field { width:100%; }
  :root:root [data-el-deck] .el-cap-inventory .el-cap-columns { display:none; }
  :root:root [data-el-deck] .el-cap-account:first-of-type { border-block-start:1px solid var(--border-standard,var(--neutral-5)); }
  :root:root [data-el-deck] .el-cap-account summary { grid-template-columns:minmax(0,1fr) minmax(5.8rem,35%) .8rem; gap:3px 8px; }
  :root:root [data-el-deck] .el-cap-identity { grid-column:1; }
  :root:root [data-el-deck] .el-cap-reading { grid-column:2; }
  :root:root [data-el-deck] .el-cap-reset { grid-column:1 / 3; grid-row:2; }
  :root:root [data-el-deck] .el-cap-chevron { grid-column:3; grid-row:1 / 3; }
}
:root:root [data-el-deck] .el-capacity-calendar { display:grid; grid-template-columns:minmax(16rem,20rem) minmax(0,1fr); gap:22px; margin:12px 0; }
:root:root [data-el-deck] .el-capacity-days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:2px; }
:root:root [data-el-deck] .el-capacity-days button { padding:0; min-width:0; min-height:44px; flex-direction:column; gap:0; }
:root:root [data-el-deck] .el-capacity-days button[aria-pressed=true] { background:var(--accent-9); color:var(--accent-contrast); border-color:var(--accent-9); }
:root:root [data-el-deck] .el-capacity-days button[data-outside=true]:not([aria-pressed=true]) { color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-days small { line-height:1.2; font-size:.625rem; }
:root:root [data-el-deck] .el-capacity-days + h3 { margin:16px 0 6px; }
:root:root [data-el-deck] .el-deck-window progress[data-risk=high] + span { color:var(--text-danger); }
:root:root [data-el-deck] .el-deck-window progress[data-risk=high] + span > span { color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-weekdays { display:grid; grid-template-columns:repeat(7,1fr); text-align:center; color:var(--neutral-11); }
:root:root [data-el-deck] .el-capacity-events { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-capacity-events li { padding:9px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-capacity-events li[data-selected=true] { background:var(--accent-3); padding:9px; }
:root:root [data-el-deck] .el-deck-table-wrap { max-width:100%; overflow:auto; scrollbar-color:var(--neutral-7) transparent; }
:root:root [data-el-deck] .el-deck-table { width:100%; border-collapse:collapse; font-size:.8125rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-table :is(th,td) { text-align:left; vertical-align:middle; padding:8px 10px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-table :is(th,td)[data-numeric] { text-align:right; white-space:nowrap; }
:root:root [data-el-deck] .el-deck-table thead th { color:var(--neutral-11); font-weight:600; background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-table tbody tr:hover { background:var(--neutral-3); }
:root:root [data-el-deck] .el-deck-table .el-deck-group-label { padding-block:12px 6px; color:var(--neutral-11); font-weight:600; }
:root:root [data-el-deck] .el-deck-table .el-deck-table-actions { display:flex; gap:4px 6px; margin:0; }
:root:root [data-el-deck] .el-deck-table .el-deck-decision-detail { padding:14px 16px; background:var(--accent-3); }
:root:root [data-el-deck] .el-deck-update-label { display:none; }
:root:root [data-el-deck] .el-deck-decision-detail p { max-inline-size:72ch; }
:root:root [data-el-deck] .el-deck-decision-detail .el-deck-table-actions { flex-wrap:wrap; margin-top:10px; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-gates) .el-deck-table details { margin:2px 0 0; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-gates) .el-deck-table summary { padding:2px 0; color:var(--neutral-11); font-weight:400; }
:root:root [data-el-deck] .el-deck-dispatch th .el-deck-meta { font-weight:400; }
:root:root [data-el-deck] .el-deck-dispatch-history { max-inline-size:48rem; }
:root:root [data-el-deck] .el-deck-dispatch .el-deck-group-label .el-deck-meta { display:inline-block; margin-inline-start:12px; }
:root:root [data-el-deck] .el-deck-project-list .el-deck-ref { display:inline-block; margin-inline-start:8px; }
:root:root [data-el-deck] :is(.el-deck-project-list,.el-deck-dispatch) .el-deck-status,
:root:root [data-el-deck] .el-deck-daily th:first-child { white-space:nowrap; }
:root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) details { margin:2px 0; }
:root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) summary { padding:3px 0; }
:root:root [data-el-deck] .el-deck-fleet summary { color:var(--neutral-11); font-weight:400; }
:root:root [data-el-deck] .el-deck-holds td { vertical-align:top; }
:root:root [data-el-deck] .el-deck-holds pre { max-inline-size:64ch; }
:root:root [data-el-deck] .el-deck-holds th[scope=row] { white-space:nowrap; }
:root:root [data-el-deck] .el-deck-input-states { max-inline-size:35rem; }
:root:root [data-el-deck] .el-deck-checks td:first-child { max-inline-size:50ch; }
:root:root [data-el-deck] .el-deck-graph th .el-deck-meta { font-weight:400; }
:root:root [data-el-deck] .el-deck-graph .el-deck-compact-list li { justify-content:flex-start; }
:root:root [data-el-deck] .el-deck-count { margin-inline-start:8px; color:var(--neutral-11); font-size:.8125rem; font-weight:400; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-deck-table td { min-width:4.75rem; max-width:32rem; }
:root:root [data-el-deck] .el-deck-table td:has(button) { width:1%; }
:root:root [data-el-deck] .el-deck-table :is(button,a[data-issue],.el-deck-id) { white-space:nowrap; }
:root:root [data-el-deck] .el-deck-table button { min-inline-size:max-content; }
:root:root [data-el-deck] .el-deck-table [data-selected=true] { background:var(--accent-3); }
:root:root [data-el-deck] .el-deck-panel-sessions { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-deck-panel-sessions li { padding:10px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-session-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-block-start:6px; }
:root:root [data-el-deck] .el-deck-question-shortcut { flex-direction:column; align-items:flex-start; text-align:start; gap:2px; max-width:100%; overflow-wrap:anywhere; }
.el-workbench-index { max-width:60rem; margin-inline:auto; padding:clamp(16px,3vw,36px); overflow:auto; height:100%; box-sizing:border-box; }
[data-el-work-dock] { box-sizing:border-box; padding:var(--space-4,16px); }
:root:root [data-el-work-dock] > .el-dashboard-connection { margin-block:1.5rem .75rem; }
:root:root [data-el-work-dock] summary { cursor:pointer; width:fit-content; padding-block:.375rem; }
:root:root [data-el-work-dock] .el-deck-section > ul { display:grid; gap:.75rem; margin:0; padding:0; list-style:none; }
:root:root [data-el-work-dock] label { display:grid; gap:.375rem; }
:root:root [data-el-work-dock] input { width:100%; min-width:0; }
.el-workbench-binding { display:grid; gap:.75rem; justify-items:start; min-width:0; }
.el-workbench-binding p, :root:root:root .el-workbench-binding > [data-el-section-title] { margin:0; }
.el-workbench-binding :is(label,form) { display:grid; gap:.375rem; width:100%; max-width:34rem; }
.el-workbench-binding :is(input,select,ul) { box-sizing:border-box; width:100%; max-width:100%; min-width:0; }
.el-workbench-binding button { justify-self:start; max-width:100%; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-workbench-binding .el-work-queue button { white-space:normal; height:auto; text-align:start; overflow-wrap:anywhere; }
.el-deck-workbench-actions { display:flex; flex-wrap:wrap; gap:6px; }
:root:root [data-el-deck-workbench-panel] { box-sizing:border-box; padding:12px 16px; }
:root:root [data-el-deck] .el-deck-panel-sessions li > button { margin-top:6px; }
:root:root [data-el-deck] .el-deck-session-cell-label { display:none; }
:root:root [data-el-deck] .el-deck-content > section, :root:root [data-el-deck] .el-deck-section { margin:22px 0; }
:root:root [data-el-deck] .el-deck-field { display:grid; gap:4px; margin:8px 0; min-width:0; max-width:52rem; }
:root:root [data-el-deck] .el-deck-field > span { font-size:.8125rem; font-weight:500; }
/* Buzz's own list (standard/choice-list.ts): Buzz's layered styles draw its trigger, not this plugin's button rules. */
:root:root:root:root:root [data-el-deck] button[role="combobox"][data-buzz-ui] { all:revert-layer !important; }
:root:root [data-el-deck] :is(input,textarea,select) { min-width:0; width:min(100%,28rem); background:var(--neutral-1); color:var(--neutral-12); border:1px solid var(--border); padding:7px 10px; caret-color:var(--accent-9); font:inherit; }
:root:root [data-el-deck] :is(input,textarea)::placeholder { color:var(--neutral-11); opacity:1; }
:root:root [data-el-deck] textarea { display:block; width:100%; max-width:52rem; resize:vertical; }
:root:root [data-el-deck] input[type=checkbox] { width:auto; min-height:0; margin-right:6px; }
:root:root [data-el-deck] .el-deck-operation { margin:12px 0; padding:10px 12px; border:1px solid var(--border); background:var(--neutral-2); }
:root:root [data-el-deck] .el-deck-operation > .el-deck-row-actions { margin:8px 0 0; }
:root:root [data-el-deck] .el-deck-error { margin:12px 0; padding:12px; border:1px solid var(--border-danger); color:var(--text-danger); }
:root:root [data-el-deck] pre { overflow:auto; max-height:22rem; white-space:pre-wrap; overflow-wrap:anywhere; margin:4px 0; padding:10px; background:var(--neutral-1); border:1px solid var(--border); font-size:.8125rem; line-height:1.55; }
:root:root [data-el-deck] details { margin:10px 0; }
:root:root [data-el-deck] summary { cursor:pointer; font-weight:500; padding:5px 0; }
:root:root [data-el-deck] .el-deck-rich-text { max-width:72ch; }
:root:root [data-el-deck] .el-deck-rich-text :is(h2,h3,h4) { font-size:1rem; margin:16px 0 6px; }
:root:root [data-el-deck] .el-deck-rich-text :is(ul,ol) { padding-left:22px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text ol { list-style:decimal outside; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text ul { list-style:disc outside; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text li + li { margin-block-start:4px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text h3 { font-size:1.0625rem; margin-block-start:18px; }
:root:root [data-el-deck] .el-deck-catalog-detail .el-deck-rich-text :is(h4,h5,h6) { font-size:.9375rem; font-weight:600; }
:root:root [data-el-deck] .el-deck-rich-text [tabindex="-1"] { scroll-margin-top:3.5rem; }
:root:root [data-el-deck] .el-deck-rich-text :not(pre) > code { background:var(--neutral-3); padding:1px 4px; }
:root:root [data-el-deck] ::selection { background:var(--accent-5); color:var(--accent-12); }
:root:root [data-el-deck] .el-deck-action-scope { border-top:1px solid var(--border); padding-top:10px; margin-top:12px; }
:root:root [data-el-deck] :is(.el-deck-compact-list,.el-deck-credential-list,.el-deck-catalog-list) { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-deck-compact-list li { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:4px 12px; padding:7px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-credential-list li { padding:6px 0; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-credential-list .el-deck-row-actions { display:grid; grid-template-columns:minmax(10rem,18rem) 9rem max-content; margin:4px 0; }
:root:root [data-el-deck] .el-deck-tour h2 { font-size:1.25rem; }
:root:root [data-el-deck] .el-deck-tour .el-deck-step { margin-bottom:2px; }
:root:root [data-el-deck] .el-deck-tour-findings { list-style:none; margin:4px 0 12px; padding-inline-start:12px; border-inline-start:2px solid var(--border); }
:root:root [data-el-deck] .el-deck-tour-findings details { margin:0; }
:root:root [data-el-deck] .el-deck-tour-footer { display:flex; align-items:center; gap:6px; margin-top:18px; }
:root:root [data-el-deck] .el-deck-onboarding { max-inline-size:36rem; }
:root:root [data-el-deck] .el-deck-onboarding :is(input:not([type=checkbox]),textarea) { width:100%; }
:root:root [data-el-deck] .el-deck-root-label { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 12px; }
:root:root [data-el-deck] .el-deck-utility > p { max-inline-size:65ch; }
:root:root [data-el-deck] .el-deck-utility + .el-deck-utility { margin-block-start:30px; }
:root:root [data-el-deck] .el-deck-catalog { display:grid; grid-template-columns:minmax(12rem,1fr) minmax(0,2fr); gap:16px; }
:root:root [data-el-deck] .el-deck-catalog-results { max-height:min(42rem,70dvh); overflow:auto; padding:2px; scrollbar-color:var(--neutral-7) transparent; }
:root:root [data-el-deck] .el-deck-catalog-list li { padding:3px 8px 9px; border-bottom:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-catalog-list li[data-selected=true] { background:var(--accent-3); box-shadow:inset 2px 0 var(--accent-8); }
:root:root [data-el-deck] .el-deck-catalog-list li p { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
:root:root [data-el-deck] .el-deck-catalog-list :is(button,p) { padding-inline:0; text-align:start; margin:0; }
:root:root [data-el-deck] .el-deck-catalog-detail > h2 { position:sticky; top:0; z-index:1; background:var(--neutral-2); font-size:1.25rem; }
[data-el-deck] .el-deck-catalog-detail { min-width:0; padding-inline-start:16px; border-inline-start:1px solid var(--border); }
:root:root [data-el-deck] .el-deck-catalog-return { display:none; }
:root:root [data-el-deck] .el-checks-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 16px; margin:12px 0; }
:root:root [data-el-deck] .el-checks-filter { display:inline-flex; align-items:center; gap:6px; font-weight:500; cursor:pointer; }
:root:root [data-el-deck] .el-checks-filter input { width:auto; margin:0; accent-color:var(--accent-9); }
:root:root [data-el-deck] :is(.el-checks-list,.el-checks-jobs) { list-style:none; margin:0; padding:0; }
:root:root [data-el-deck] .el-checks-list { border:1px solid var(--border); }
:root:root [data-el-deck] .el-checks-commit + .el-checks-commit { border-top:1px solid var(--border); }
:root:root [data-el-deck] .el-checks-toggle { display:grid; grid-template-columns:auto auto minmax(0,1fr); align-items:start; justify-content:start; gap:2px 10px; width:100%; min-height:44px; padding:9px 12px; border-color:transparent; background:transparent; text-align:left; font-weight:400; }
:root:root [data-el-deck] .el-checks-toggle > svg { margin-top:3px; }
:root:root [data-el-deck] .el-checks-chevron { inline-size:12px; block-size:12px; flex:none; color:var(--neutral-11); transition:transform .12s ease; }
:root:root [data-el-deck] .el-checks-toggle[aria-expanded=true] .el-checks-chevron { transform:rotate(90deg); }
:root:root [data-el-deck] .el-checks-icon { inline-size:16px; block-size:16px; flex:none; color:var(--neutral-11); }
:root:root [data-el-deck] .el-checks-icon[data-check=success] { color:var(--text-success,var(--accent-12)); }
:root:root [data-el-deck] .el-checks-icon[data-check=failed] { color:var(--text-danger,var(--neutral-12)); }
:root:root [data-el-deck] .el-checks-icon[data-check=running] { color:var(--text-warning,var(--neutral-12)); }
:root:root [data-el-deck] .el-checks-title { display:block; font-weight:600; }
:root:root [data-el-deck] .el-checks-facts { display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; }
:root:root [data-el-deck] .el-checks-body { padding:2px 12px 14px 50px; }
:root:root [data-el-deck] .el-checks-stage { margin:10px 0 0; }
:root:root [data-el-deck] .el-checks-stage :is(h3,h4) { margin:0 0 2px; font-size:.75rem; font-weight:600; color:var(--neutral-11); }
:root:root [data-el-deck] .el-checks-job { display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; padding:3px 0; }
:root:root [data-el-deck] .el-checks-name { min-width:0; }
:root:root [data-el-deck] .el-checks-reason { color:var(--text-danger,var(--neutral-12)); font-size:.8125rem; }
:root:root [data-el-deck] .el-checks-downstream { margin:6px 0 8px 7px; padding-inline-start:14px; border-inline-start:2px solid var(--border); }
:root:root [data-el-deck] .el-checks-error { color:var(--text-warning,var(--neutral-12)); font-size:.8125rem; }
@media (prefers-reduced-motion:reduce) { :root:root [data-el-deck] .el-checks-chevron { transition:none; } }
@container operator (max-width:720px) {
  :root:root [data-el-deck] .el-deck-layout { grid-template-columns:1fr; gap:14px; }
  :root:root [data-el-deck] .el-deck-nav-disclosure { position:static; max-height:50dvh; margin:0; padding:0 2px 2px; border:0; }
  :root:root [data-el-deck] .el-deck-nav-disclosure > summary { display:list-item; border:1px solid var(--border); padding:7px 9px; }
  :root:root [data-el-deck] .el-deck-nav { grid-template-columns:repeat(2,minmax(0,1fr)); padding-top:10px; }
  :root:root [data-el-deck] :is(.el-capacity-calendar,.el-deck-catalog) { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-deck-catalog-detail { padding-inline-start:0; border-inline-start:0; border-top:1px solid var(--border); padding-top:12px; }
  :root:root [data-el-deck] button.el-deck-catalog-return { display:inline-flex; margin-top:8px; }
}
@container operator (max-width:420px) {
  :root:root [data-el-deck] .el-checks-body { padding-inline-start:12px; }
  :root:root [data-el-deck] .el-deck-nav { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-deck-window { grid-template-columns:1fr; }
}
@container operator (max-width:560px) {
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) :is(table,tbody) { display:block; }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) tbody tr { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; gap:4px 12px; padding:10px 6px; border-bottom:1px solid var(--border); }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) .el-deck-table :is(th,td) { width:auto; min-width:0; max-width:none; padding:0; border:0; }
  :root:root [data-el-deck] :is(.el-deck-fleet,.el-deck-holds,.el-deck-checks,.el-deck-graph) :is([colspan],td:last-child) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-fleet td:first-child { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-fleet td:nth-child(2)::before { content:"Folder · "; color:var(--neutral-11); }
  :root:root [data-el-deck] .el-deck-fleet td:nth-child(3)::before { content:"Last active · "; color:var(--neutral-11); }
  :root:root [data-el-deck] :is(.el-deck-graph,.el-deck-holds) td:nth-child(3) { grid-column:2; grid-row:1; }
  :root:root [data-el-deck] :is(.el-deck-graph,.el-deck-holds) td:nth-child(2) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-graph td:has([aria-label="No loaded relationships"]) { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-checks td:last-child { display:flex; flex-wrap:wrap; gap:4px 16px; }
  :root:root [data-el-deck] .el-deck-checks td:last-child details[open] { flex-basis:100%; }
  :root:root [data-el-deck] .el-deck-credential-list .el-deck-row-actions { display:flex; }
  :root:root [data-el-deck] .el-deck-gates thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-gates :is(table,tbody) { display:block; }
  :root:root [data-el-deck] .el-deck-gates tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 12px; padding:12px 8px; border-bottom:1px solid var(--border); }
  :root:root [data-el-deck] .el-deck-gates .el-deck-table td { width:auto; min-width:0; max-width:none; border:0; padding:0; }
  :root:root [data-el-deck] .el-deck-gates td:first-child { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-gates td:last-child:not([colspan]) { grid-column:1 / -1; }
  :root:root [data-el-deck] .el-deck-gates tr:has(.el-deck-decision-detail) { display:block; padding:0; }
  :root:root [data-el-deck] .el-deck-gates .el-deck-table td.el-deck-decision-detail { display:block; padding:12px; }
  :root:root [data-el-deck] .el-deck-gates .el-deck-update-label { display:inline; color:var(--neutral-11); }
  :root:root [data-el-deck] .el-deck-session-list thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] .el-deck-session-list :is(table,tbody) { display:block; }
  :root:root [data-el-deck] .el-deck-session-list tbody tr { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 12px; padding:10px 6px; border-block:1px solid var(--border); }
  :root:root [data-el-deck] .el-deck-session-list tr + tr { border-top:0; }
  :root:root [data-el-deck] .el-deck-session-list td { grid-column:1; width:auto; min-width:0; padding:0; border:0; text-align:start; white-space:normal; }
  :root:root [data-el-deck] .el-deck-session-list td[data-numeric] { text-align:start; white-space:normal; }
  :root:root [data-el-deck] .el-deck-session-list td:last-child { grid-column:2; grid-row:1 / 3; align-self:start; }
  :root:root [data-el-deck] .el-deck-session-cell-label { display:inline; color:var(--neutral-11); }
}
/* @el/ui Cards, Inputs and Charts in a stock Buzz content pane. */
:root:root [data-el-deck] .el-operator-chart { min-width:0; margin:0 0 1rem; padding:.875rem 1rem; border:1px solid var(--border-standard,var(--border)); background:var(--neutral-2); }
:root:root [data-el-deck] .el-operator-chart figcaption { margin:0 0 .65rem; }
:root:root [data-el-deck] .el-chart-plot { min-width:0; }
:root:root [data-el-deck] .el-chart-plot svg { display:block; max-width:100%; }
:root:root [data-el-deck] .el-chart-compact { margin:0; padding:0; max-width:32rem; }
:root:root [data-el-deck] .el-chart-key { padding:0; margin:.5rem 0 0; display:flex; align-items:center; flex-wrap:wrap; gap:.35rem 1.25rem; list-style:none; }
:root:root [data-el-deck] .el-chart-key li { display:inline-flex; align-items:center; gap:.375rem; font-size:.8125rem; line-height:1.25rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-chart-key strong { color:var(--neutral-12); font-variant-numeric:tabular-nums; font-weight:550; }
:root:root [data-el-deck] .el-chart-key i { inline-size:.5rem; block-size:.5rem; flex:none; }
:root:root [data-el-deck] .el-chart-pair { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr)); gap:1rem; }
:root:root [data-el-deck] .el-chart-pair:empty { display:none; }
:root:root [data-el-deck] .el-chart-reading, :root:root [data-el-deck] .el-chart-range { display:flex; align-items:baseline; justify-content:space-between; gap:.5rem; color:var(--neutral-11); font-size:.75rem; }
:root:root [data-el-deck] .el-chart-reading strong { font:400 1.5rem/2rem var(--el-font-ui); color:var(--neutral-12); font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-chart-reading { margin-bottom:.5rem; }
:root:root [data-el-deck] .el-chart-range { border-block-start:1px solid var(--border); padding-block-start:.3rem; }
:root:root [data-el-deck] .el-chart-progress { display:flex; gap:.75rem; align-items:center; }
:root:root [data-el-deck] .el-chart-progress > span:empty { display:none; }
:root:root [data-el-deck] .el-chart-progress > div { flex:1; height:.375rem; overflow:hidden; background:var(--neutral-5); }
:root:root [data-el-deck] .el-chart-progress > div > div { height:100%; background:var(--accent-9); }
:root:root [data-el-deck] .el-cap-reading { display:grid; grid-template-columns:max-content minmax(2rem,5rem); align-items:center; justify-content:start; column-gap:.6rem; }
:root:root [data-el-deck] .el-cap-reading small { grid-column:1 / -1; }
:root:root [data-el-deck] .el-cap-row-bar { width:100%; }
:root:root [data-el-deck] .el-chart-step { max-width:30rem; gap:1rem; font-size:.8125rem; color:var(--neutral-11); }
:root:root [data-el-deck] .el-operator-stats { margin:0 0 1.5rem; padding:.75rem 0; border-block:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-stats > div { display:flex; flex-wrap:wrap; gap:.75rem 1.5rem; }
:root:root [data-el-deck] .el-operator-stats > div > div { display:flex; align-items:baseline; gap:.5rem; }
:root:root [data-el-deck] .el-operator-stats > div > div > :first-child { font-size:1rem; font-variant-numeric:tabular-nums; }
:root:root [data-el-deck] .el-operator-stats > div > div > :last-child { font:400 .75rem/1rem var(--el-font-label); text-transform:uppercase; color:var(--neutral-11); }
:root:root [data-el-deck] .el-deck-toolbar { align-items:flex-end; margin-block:.75rem 1rem; }
:root:root [data-el-deck] .el-deck-toolbar > .el-deck-meta { margin:0; padding-block:.4rem; }
:root:root [data-el-deck] .el-deck-section { margin-block:1.5rem; }
:root:root [data-el-deck] .el-operator-utilities { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr)); align-items:start; gap:1rem; }
:root:root [data-el-deck] .el-operator-utilities .el-deck-utility { margin:0; padding:1rem; border:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-utilities .el-deck-utility > p { line-height:1.5; }
:root:root [data-el-deck] .el-operator-notification, :root:root [data-el-deck] .el-operator-revision { padding:var(--space-3,.75rem) var(--space-4,1rem); border-radius:var(--radius-row,.75rem); background:var(--surface-inset,#f5f5f6); }
:root:root [data-el-deck] .el-operator-notification article { padding:.5rem 0 .875rem; }
:root:root [data-el-deck] .el-operator-notification p { max-width:65ch; }
:root:root [data-el-deck] .el-operator-revision .el-deck-metric { flex-direction:column; align-items:flex-start; gap:.2rem; }
:root:root [data-el-deck] .el-operator-revision .el-deck-metric code { font-size:1.375rem; line-height:1.75rem; overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-operator-revision details code { overflow-wrap:anywhere; }
:root:root [data-el-deck] .el-operator-review-head { padding:.875rem 1rem; background:var(--neutral-2); border-radius:var(--radius-row,.75rem); }
:root:root [data-el-deck] .el-operator-upload { align-items:center; }
:root:root [data-el-deck] .el-operator-upload progress { max-width:20rem; height:.5rem; }
:root:root [data-el-deck] [data-operator-view="catalog"] .el-deck-catalog-results { padding-inline-end:.75rem; border-inline-end:1px solid var(--border); }
:root:root [data-el-deck] .el-operator-threads li { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:baseline; gap:.25rem 1rem; }
:root:root [data-el-deck] .el-operator-threads .el-deck-meta { grid-column:1; }
:root:root [data-el-deck] .el-operator-threads .el-deck-session-actions { grid-column:2; grid-row:1 / 3; align-self:center; }
:root:root [data-el-deck] [data-operator-view="setup-wizard"] .el-deck-tour { padding:1rem; border:1px solid var(--border); }
@container (max-width:40rem) {
  :root:root [data-el-deck] .el-operator-threads li { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-operator-threads .el-deck-session-actions { grid-column:1; grid-row:auto; }
  :root:root [data-el-deck] .el-operator-chart { padding:.75rem; }
  :root:root [data-el-deck] .el-cap-reading { grid-template-columns:1fr; }
  :root:root [data-el-deck] .el-cap-row-bar { width:3.5rem; grid-row:3; }
  :root:root [data-el-deck] [data-operator-view="catalog"] .el-deck-catalog-results { border-inline-end:0; }
}


:root:root [data-el-deck] .el-cell-caption { display:none; }
:root:root [data-el-deck] .el-cell-caption::before { content:attr(data-label); }
@container operator (max-width:560px) {
  :root:root [data-el-deck] [data-record-rows] thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  :root:root [data-el-deck] [data-record-rows] :is(table,tbody) { display:block; }
  :root:root [data-el-deck] [data-record-rows] tbody tr { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:start; gap:.35rem .875rem; padding:.65rem .4rem; border-block-end:1px solid var(--border); }
  :root:root [data-el-deck] [data-record-rows] tbody tr:has(.el-deck-group-label) { background:var(--neutral-3); }
  :root:root [data-el-deck] [data-record-rows] .el-deck-table tbody :is(th,td) { width:auto; min-width:0; max-width:100%; padding:0; border:0; white-space:normal; text-align:start; }
  :root:root [data-el-deck] [data-record-rows] tbody :is(:first-child,[colspan],td:has(button)) { grid-column:1 / -1; }
  :root:root [data-el-deck] [data-record-rows] .el-cell-caption { display:block; color:var(--neutral-11); font-size:.75rem; line-height:1rem; margin-bottom:.125rem; }
}

:root:root [data-el-deck] .el-agent-family-body { display:grid; grid-template-columns:minmax(10rem,.8fr) minmax(14rem,1.2fr); gap:1rem; align-items:start; }
:root:root [data-el-deck] .el-agent-family-body .el-deck-field { margin:0; }
:root:root [data-el-deck] .el-agent-family-body p { margin:0 0 .25rem; }
:root:root [data-el-deck] .el-agent-family-body ul { list-style:none; padding:0 0 0 .5rem; margin:0; border-inline-start:1px solid var(--accent-7); }
:root:root [data-el-deck] .el-agent-family-body li { display:flex; flex-wrap:wrap; align-items:center; gap:.25rem .5rem; }
:root:root [data-el-deck] .el-agent-family-body li button { text-align:start; }
@container operator (max-width:40rem) {
  :root:root [data-el-deck] .el-agent-family-body { grid-template-columns:minmax(0,1fr); }
}

`;

// The declarations Linear's page rules (Linear 1.11.0 and earlier: :root:root:root:root [data-el-page-stack],
// [data-el-page-header], [data-el-button], unscoped) gave this plugin's own elements, which it showed while Linear was
// installed. Linear scopes those rules to its own elements, so this plugin carries the ones that changed its look,
// with Linear's specificity, matching only [data-el-deck] and what is inside it. Measured in headless Chrome: with these and
// without Linear, every element of the plugin's test states computes as it did with Linear (light and dark).
export const PAGE_RULES_CSS = `
:root:root:root:root [data-el-page-stack]:where([data-el-deck], [data-el-deck] *) { gap: var(--space-4, 1rem); }
:root:root:root:root [data-el-page-header]:where([data-el-deck], [data-el-deck] *) { margin-bottom: 0; }
/* Segmented controls: Buzz's corners, where the shared component styles draw a square-cornered track. */
:root:root:root:root [data-el-deck] [data-el-segmented-control] { border-radius: var(--radius-container, 1.25rem) !important; }
:root:root:root:root [data-el-deck] [data-el-segmented-control] button { border-radius: var(--radius-control, 1.25rem) !important; }
`;
