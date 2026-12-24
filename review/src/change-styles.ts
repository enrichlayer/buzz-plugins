// The recorded reviews' stylesheet (change-views.ts). Modelled on Buzz's own: .buzz-settings-group rows
// (settings-group.css) and .buzz-content-header (content-header.css), as the Delivery page is. Core tokens only,
// each with Buzz's light value. Its own root: the page's older [data-el-review] rules do not reach it.
export const CHANGE_ROOT = "el-change";
const T = {
  text: "var(--text-standard,#0f0f0f)", subtle: "var(--text-subtle,#525252)", line: "var(--border-standard,#e8e8e8)", inset: "var(--surface-inset,#f5f5f6)",
  s1: "var(--space-1,.25rem)", s1h: "var(--space-1h,.375rem)", s2: "var(--space-2,.5rem)", s3: "var(--space-3,.75rem)", s4: "var(--space-4,1rem)",
};
const caption = "font-size:var(--text-caption,.75rem);line-height:var(--text-caption--line-height,1.3333)";
const mono = "font-family:var(--font-mono,ui-monospace,monospace);font-size:var(--text-mono-sm,.75rem)";
const R = `.${CHANGE_ROOT}`;

export const CHANGE_CSS = `
${R}{box-sizing:border-box;height:100%;min-height:0;overflow:auto;container-type:inline-size;color:${T.text};font-size:var(--text-body-sm,.875rem);line-height:var(--text-body-sm--line-height,1.4286)}
${R} *{box-sizing:border-box}
${R}-inner{max-width:68rem;margin:0 auto;padding:var(--space-panel-inset,1.5rem);display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-5,1.25rem)}
:where(${R}) :where(h1,h2,p,ul,dl,dt,dd,pre){margin:0;padding:0}
:where(${R}) :where(ul){list-style:none}
${R} h1{font-size:var(--text-heading,1.25rem);line-height:var(--text-heading--line-height,1.4);font-weight:500;overflow-wrap:anywhere;text-wrap:pretty}
${R} h2{font-size:var(--text-label,1rem);line-height:var(--text-label--line-height,1.5);font-weight:500}
${R} a{color:inherit;border-radius:${T.s1};text-decoration:none}
${R} a:hover{text-decoration:underline;text-underline-offset:.2em}
/* The title only takes focus when the page opens (tabIndex -1), so it draws no ring. */
${R} h1:focus{outline:none}
${R} :is(a,button,summary,pre):focus-visible,${R}-input:focus-visible{outline:2px solid var(--border-focus,#0f0f0f);outline-offset:2px}
${R} code,${R}-mono{${mono}}
${R}-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:${T.s2};margin-inline:calc(-1*${T.s2})}
${R}-head{display:grid;gap:${T.s1}}
${R}-facts{display:flex;flex-wrap:wrap;gap:${T.s1} ${T.s3};min-width:0;color:${T.subtle};${caption};font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
${R}-facts>*{min-width:0}
${R} ${R}-facts a{text-decoration:underline;text-underline-offset:.2em}
${R}-subtle{color:${T.subtle}}
${R}-failed{color:var(--text-danger,#b42318)}
${R} strong{font-weight:500}
${R}-section{display:grid;grid-template-columns:minmax(0,1fr);gap:${T.s2}}
${R}-section-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:${T.s1} ${T.s2};padding-inline:calc(${T.s4} + 1px);color:${T.subtle};font-variant-numeric:tabular-nums}
${R}-section-head h2{color:${T.text}}
${R}-group{min-width:0;border:1px solid ${T.line};border-radius:var(--radius-container,1rem);overflow:clip}
${R}-group>*+*{border-block-start:1px solid ${T.line}}
${R}-row{display:grid;grid-template-columns:1rem minmax(0,1fr) auto;gap:${T.s1} ${T.s3};align-items:start;padding:${T.s3} ${T.s4};min-width:0}
${R}-main{min-width:0;display:grid;gap:${T.s1};overflow-wrap:anywhere}
${R}-title{font-weight:500}
${R}-end{color:${T.subtle};${caption};font-variant-numeric:tabular-nums;white-space:nowrap}
${R}-text{max-width:75ch;white-space:pre-wrap}
${R}-glyph{display:block;width:1rem;height:1rem;margin-top:.125rem;color:${T.subtle}}
${R}-glyph[data-tone=success]{color:var(--icon-success,#1a7f37)}
${R}-glyph[data-tone=danger]{color:var(--text-danger,#b42318)}
${R}-glyph[data-tone=warning]{color:var(--icon-status-progress,#b7791f)}
${R}-more{padding:${T.s3} ${T.s4}}
${R}-more>summary{width:fit-content;cursor:pointer;border-radius:${T.s1};color:${T.subtle}}
${R}-more>summary:hover{color:${T.text}}
${R}-plain{display:grid;gap:${T.s2};margin-block-start:${T.s3}}
${R}-plain>li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 ${T.s4};min-width:0;overflow-wrap:anywhere}
${R}-plain>li>*{min-width:0}
${R}-pairs>div{display:grid;grid-template-columns:9rem minmax(0,1fr);gap:0 ${T.s4};padding:${T.s2} ${T.s4}}
${R}-pairs dt{color:${T.subtle}}
${R}-pairs dd{overflow-wrap:anywhere}
${R}-body{margin-block-start:${T.s3};max-width:80ch;white-space:pre-wrap;overflow-wrap:anywhere;font-family:inherit}
${R}-notice{display:grid;justify-items:start;gap:${T.s2};padding:${T.s4};border-radius:var(--radius-container,1rem);background:${T.inset};overflow-wrap:anywhere}
${R}-notice>p{max-width:70ch}
${R}-form{display:grid;gap:${T.s2};width:100%;max-width:44rem}
${R}-form>div{display:flex;flex-wrap:wrap;gap:${T.s2}}
${R}-form>div>div{flex:1 1 16rem;min-width:0}
${R}-input{width:100%;min-height:2rem;padding:${T.s1} ${T.s3};font:inherit;color:${T.text};background:var(--surface-base,#fff);border:1px solid ${T.line};border-radius:var(--radius-control,1.25rem)}
${R}-form [role=alert]{color:var(--text-danger,#b42318)}
${R}-skeleton{height:3.75rem}
${R}-skeleton::before{content:"";display:block;width:min(60%,22rem);height:.75rem;margin:${T.s4};border-radius:var(--radius-pill,9999px);background:${T.inset};position:relative;top:.5rem}
@container (max-width:34rem){
${R}-inner{padding:${T.s4}}
${R}-row{padding:${T.s3};grid-template-columns:1rem minmax(0,1fr)}
${R}-end{grid-column:2}
${R}-more{padding:${T.s3}}
${R}-section-head{padding-inline:calc(${T.s3} + 1px)}
${R}-pairs>div{grid-template-columns:minmax(0,1fr);padding:${T.s2} ${T.s3}}
}
`;
