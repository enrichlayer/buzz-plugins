// The selection launcher, the editor and the message card. The shared component styles follow it in one stylesheet.

export const ANNOTATION_CSS = `
[data-el-annotation] { box-sizing: border-box; color: var(--neutral-12); font-family: inherit; font-size: 1rem; line-height: 1.6; }
[data-el-annotation] button, button[data-el-annotation] { box-sizing: border-box; min-height: 36px; padding: 5px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-raised); color: var(--neutral-12); font-family: inherit; font-size: .875rem; line-height: 20px; font-weight: 500; cursor: pointer; }
[data-el-annotation] button:hover:not(:disabled), button[data-el-annotation]:hover { background: var(--neutral-4); }
[data-el-annotation] button:active:not(:disabled) { background: var(--neutral-5); }
[data-el-annotation] button[data-primary] { background: var(--accent-9); border-color: var(--accent-9); color: var(--accent-contrast); }
[data-el-annotation] button[data-primary]:hover:not(:disabled) { background: var(--accent-10); }
[data-el-annotation] :is(button, textarea):focus-visible, button[data-el-annotation]:focus-visible { outline: 2px solid var(--border-focus, var(--accent-9)); outline-offset: 2px; }
[data-el-annotation] button:disabled, [data-el-annotation] textarea:disabled { opacity: .55; cursor: default; }
[data-el-annotation] textarea { min-height:100px; max-height:40vh; width: 100%; box-sizing: border-box; resize: vertical; padding: 10px 12px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 0; background: var(--neutral-1); color: var(--neutral-12); font: inherit; font-size: .875rem; caret-color: var(--accent-11); }
[data-el-annotation] textarea::placeholder { color: var(--neutral-11); }
[data-el-annotation] blockquote { margin: 0; padding: 8px 12px; border-left: 1px solid var(--accent-9); color: var(--neutral-11); white-space: pre-wrap; overflow-wrap: anywhere; font-size: .875rem; }
[data-el-annotation] blockquote code { font-family: var(--font-mono, ui-monospace, monospace); font-weight: 400; color: var(--neutral-12); }
[data-el-annotation] p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
[data-el-annotation="card"] { display: grid; gap: 12px; }
[data-el-annotation="card"] button { justify-self: start; background: transparent; color: var(--accent-11); border-color: transparent; padding-inline: 0; text-decoration: underline; text-underline-offset: 3px; }
[data-el-annotation="card"] button:hover { background: transparent; text-decoration: underline; text-underline-offset: 3px; }
[data-el-annotation] h2 { font-size:1rem; font-weight:600; margin:0; }
[data-el-annotation] label { font-size:.8125rem; font-weight:600; }
[data-el-annotation] button[data-secondary] { background:transparent; border-color:transparent; color:var(--neutral-11); }
[data-el-annotation="card"] { max-width:65ch; min-width:0; }
[data-el-annotation="editor"] { max-height:calc(100dvh - 24px); overflow:auto; scrollbar-color:var(--neutral-7) transparent; }
[data-el-annotation="editor"] [role=alert] { color:var(--red-11, #e99aaa); }
[data-el-annotation="editor"] p:empty { display:none; }
[data-el-annotation] ::selection { background: var(--accent-overlay); }
@media (pointer: coarse) { [data-el-annotation] button, button[data-el-annotation] { min-height: 44px; } }
`;
