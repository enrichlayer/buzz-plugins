// A shared question card's styles (formerly the generated shared/questions block, styles.js).
export const questionCardStyles = `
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
[data-el-choice] .el-choice-option-wrap pre, [data-el-choice] details pre { border-radius:var(--radius-row,.75rem); max-height:256px; overflow:auto; margin:8px 0 0; padding:12px; background:var(--neutral-1); color:var(--neutral-12); white-space:pre-wrap; overflow-wrap:anywhere; }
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
