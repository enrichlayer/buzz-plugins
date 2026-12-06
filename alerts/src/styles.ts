// The incident card and queue, over the shared component styles.
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

const css = `
.el-grafana-update {
  --el-event: var(--text-subtle);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  width: 20rem;
  max-width: 100%;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border-standard);
  border-radius: var(--radius-container);
  background: var(--surface-inset-subtle);
  color: var(--text-standard);
  font-size: var(--text-body-sm);
  line-height: var(--text-body-sm--line-height);
}
.el-grafana-update[data-tone=claim] { --el-event: var(--text-accent); }
.el-grafana-update[data-tone=critical] { --el-event: var(--text-danger); }
.el-grafana-update[data-tone=warning] { --el-event: var(--text-warning); }
.el-grafana-update[data-tone=done] {
  --el-event: var(--text-success);
  border-color: var(--border-success-subtle);
  background: color-mix(in srgb, var(--text-success) 7%, var(--surface-inset-subtle));
}
.el-grafana-update .event-icon {
  display: grid;
  place-items: center;
  width: var(--space-6);
  height: var(--space-6);
  border-radius: var(--radius-pill);
  color: var(--el-event);
  background: color-mix(in srgb, var(--el-event) 12%, transparent);
}
.el-grafana-update .event-copy { flex: 1 1 6rem; min-width: 0; overflow-wrap: anywhere; font-weight: 500; }
.el-grafana-update small, .el-grafana-update .event-count {
  display: block;
  font-size: var(--text-caption);
  line-height: var(--text-caption--line-height);
  font-weight: 400;
  color: var(--text-subtle);
}
.el-grafana-update .event-count { margin-inline-start: auto; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.el-grafana-update[data-tone=done] .event-count { color: var(--text-success); }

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
