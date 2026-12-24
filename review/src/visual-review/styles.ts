// Visual review's styles, added to the Reviews page's stylesheet after its own.
export const visualReviewStyles = `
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
[data-el-review] :is(.el-feedback-summary,.el-visual-form) textarea { padding:var(--space-2, .5rem) var(--space-3, .75rem); border:1px solid var(--border-standard, #e8e8e8); background:var(--surface-panel, transparent); }
[data-el-review] .el-visual-list > li { overflow-wrap:anywhere; margin-block:.5rem; }
`;
