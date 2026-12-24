// The page's stylesheet. Modelled on Buzz's own: .buzz-settings-group rows (settings-group.css), .buzz-content-header
// (content-header.css) and the capsule tabs (components.css). Core tokens only, each with Buzz's light value.
export const ROOT = "el-delivery";
const T = {
  text: "var(--text-standard,#0f0f0f)", subtle: "var(--text-subtle,#525252)", meta: "var(--text-metadata,#6b6b6b)",
  line: "var(--border-standard,#e8e8e8)", inset: "var(--surface-inset,#f5f5f6)", hover: "var(--affordance-subtle,#f5f5f6)",
  s1: "var(--space-1,.25rem)", s2: "var(--space-2,.5rem)", s3: "var(--space-3,.75rem)", s4: "var(--space-4,1rem)",
};
const caption = "font-size:var(--text-caption,.75rem);line-height:var(--text-caption--line-height,1.3333)";
const focus = "outline:2px solid var(--border-focus,#0f0f0f);outline-offset:2px";

export const CSS = `
.${ROOT}{box-sizing:border-box;height:100%;min-height:0;overflow:auto;container-type:inline-size;color:${T.text};font-size:var(--text-body-sm,.875rem);line-height:var(--text-body-sm--line-height,1.4286)}
.${ROOT} *{box-sizing:border-box}
.${ROOT}-inner{max-width:68rem;margin:0 auto;padding:var(--space-panel-inset,1.5rem);display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
:where(.${ROOT}) :where(h1,h2,h3,p,ol,ul,dl,dd){margin:0;padding:0}
:where(.${ROOT}) :where(ol,ul){list-style:none}
.${ROOT} h1{font-size:var(--text-heading,1.25rem);line-height:var(--text-heading--line-height,1.4);font-weight:500}
.${ROOT} h2{font-size:var(--text-label,1rem);line-height:var(--text-label--line-height,1.5);font-weight:500}
.${ROOT} h3{font-size:var(--text-body-sm,.875rem);font-weight:500}
.${ROOT} a{color:inherit;text-decoration:none;border-radius:${T.s1}}
.${ROOT} a:hover{text-decoration:underline;text-underline-offset:.2em}
.${ROOT} :is(a,button,summary,[tabindex]):focus-visible{${focus}}
.${ROOT}-list{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
.${ROOT}-list[hidden]{display:none}
.${ROOT}-head{display:flex;flex-wrap:wrap;align-items:start;gap:${T.s2} ${T.s4}}
.${ROOT}-head>:first-child{flex:1 1 16rem;min-width:0}
.${ROOT}-live{display:flex;align-items:center;gap:${T.s2};min-height:var(--space-8,2rem);color:${T.subtle};${caption};font-variant-numeric:tabular-nums}
.${ROOT}-subtle{color:${T.subtle}}
.${ROOT}-meta{color:${T.subtle};${caption};font-variant-numeric:tabular-nums}
.${ROOT}-mono{font-family:var(--font-mono,ui-monospace,monospace);font-size:var(--text-mono-sm,.75rem)}
.${ROOT}-tabs{display:flex;gap:${T.s1};overflow-x:auto;scrollbar-width:none;margin:-3px;padding:3px}
.${ROOT}-tab{flex:none;display:inline-flex;align-items:center;gap:var(--space-1h,.375rem);min-height:var(--space-8,2rem);padding:0 ${T.s3};border:0;border-radius:var(--radius-pill,9999px);background:transparent;color:${T.subtle};font:inherit;cursor:pointer;transition:background-color var(--duration-fast,120ms) var(--easing-state,ease)}
.${ROOT} .${ROOT}-tab:hover{background:${T.hover};text-decoration:none}
.${ROOT} a.${ROOT}-tab{color:${T.subtle};border-radius:var(--radius-pill,9999px)}
.${ROOT} .${ROOT}-tab:is([aria-current],[aria-pressed=true]){background:${T.hover};color:${T.text};font-weight:500}
.${ROOT}-label{display:inline-flex;align-items:center;gap:var(--space-1h,.375rem)}
.${ROOT}-count{color:${T.subtle};font-weight:400;font-variant-numeric:tabular-nums}
.${ROOT}-section{display:grid;grid-template-columns:minmax(0,1fr);gap:${T.s2}}
.${ROOT}-section-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:${T.s1} ${T.s2};padding-inline:calc(${T.s4} + 1px)}
.${ROOT}-group{min-width:0;border:1px solid ${T.line};border-radius:var(--radius-container,1rem);overflow:clip}
.${ROOT}-group>*+*{border-block-start:1px solid ${T.line}}
.${ROOT}-row{display:grid;grid-template-columns:1rem minmax(0,1fr) auto;gap:${T.s1} ${T.s3};align-items:start;padding:${T.s3} ${T.s4};min-width:0}
.${ROOT}-row-main{min-width:0;display:grid;gap:var(--space-half,.125rem)}
.${ROOT}-row-title{min-width:0;overflow-wrap:anywhere;font-weight:500}
.${ROOT}-row-meta{display:flex;flex-wrap:wrap;gap:0 ${T.s3};min-width:0;color:${T.subtle};${caption};font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.${ROOT}-row-end{display:flex;align-items:center;justify-content:flex-end;gap:${T.s3};color:${T.subtle};${caption};font-variant-numeric:tabular-nums;white-space:nowrap}
.${ROOT}-glyph{display:block;width:1rem;height:1rem;margin-top:.125rem;color:${T.subtle}}
.${ROOT}-glyph[data-tone=success]{color:var(--icon-success,#1a7f37)}
.${ROOT}-glyph[data-tone=danger]{color:var(--text-danger,#b42318)}
.${ROOT}-glyph[data-tone=progress]{color:var(--icon-status-progress,#b7791f)}
.${ROOT}-state{display:inline-flex;align-items:center;gap:var(--space-1h,.375rem);white-space:nowrap}
.${ROOT}-state .${ROOT}-glyph{margin:0}
.${ROOT}-notice{display:grid;gap:${T.s1};padding:${T.s3} ${T.s4};border-radius:var(--radius-container,1rem);background:${T.inset};overflow-wrap:anywhere}
.${ROOT}-empty{padding:var(--space-8,2rem) ${T.s4};text-align:center;color:${T.subtle}}
.${ROOT}-detail{margin:0;padding:${T.s3};max-height:18rem;overflow:auto;border-radius:var(--radius-chip,.75rem);background:${T.inset};white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--font-mono,ui-monospace,monospace);font-size:var(--text-mono-sm,.75rem);line-height:var(--text-mono-sm--line-height,1.5)}
.${ROOT} details>summary{width:fit-content;cursor:pointer;border-radius:${T.s1};color:${T.subtle};${caption}}
.${ROOT} details>summary:hover{color:${T.text}}
.${ROOT} details[open]>summary{margin-bottom:${T.s2}}
.${ROOT}-skeleton{height:3.75rem}
.${ROOT}-skeleton::before{content:"";display:block;width:min(60%,22rem);height:.75rem;margin:${T.s4};border-radius:var(--radius-pill,9999px);background:${T.inset};position:relative;top:.5rem}
.${ROOT}-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container (max-width:34rem){
.${ROOT}-tabs{gap:0}
.${ROOT} .${ROOT}-tab{padding-inline:${T.s2}}
.${ROOT}-inner{padding:${T.s4}}
.${ROOT}-row{padding:${T.s3};grid-template-columns:1rem minmax(0,1fr)}
.${ROOT}-row-end{grid-column:2;justify-content:flex-start;flex-wrap:wrap}
.${ROOT}-section-head{padding-inline:calc(${T.s3} + 1px)}
}
@media (prefers-reduced-motion:reduce){.${ROOT} *{transition:none!important}}
`;
