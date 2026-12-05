// The incident card and queue, over the shared component styles.
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";

const css = `
.el-grafana{color:var(--neutral-12);font:400 .875rem/1.5 var(--font-inter,system-ui);overflow-wrap:anywhere;min-width:0}
.el-grafana article{background:var(--neutral-2);border:1px solid var(--border);border-left:3px solid var(--signal);padding:1rem;display:grid;gap:.65rem}
.el-grafana .meta{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.el-grafana [data-el-badge]{color:var(--signal);border-color:currentColor}
.el-grafana small{color:var(--neutral-11);font-size:.8rem}
.el-grafana button{text-align:left;justify-self:start}
.el-grafana .queue{padding:1rem;max-height:38vh;overflow:auto;border-bottom:1px solid var(--border)}
.el-grafana .queue button{display:flex;margin:.5rem 0}
`;

export const STYLES = BUZZ_COMPONENT_CSS + css;
