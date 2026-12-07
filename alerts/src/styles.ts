// The incident card and queue, over the shared component styles. Every rule matches only inside Alerts' own root,
// [data-el-alerts] (its copy of the shared styles is scoped to it by npm run sync; :where adds no specificity).
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

const css = `
.el-grafana-update:where([data-el-alerts]) {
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
.el-grafana-update:where([data-el-alerts])[data-tone=claim] { --el-event: var(--text-accent); }
.el-grafana-update:where([data-el-alerts])[data-tone=critical] { --el-event: var(--text-danger); }
.el-grafana-update:where([data-el-alerts])[data-tone=warning] { --el-event: var(--text-warning); }
.el-grafana-update:where([data-el-alerts])[data-tone=done] {
  --el-event: var(--text-success);
  border-color: var(--border-success-subtle);
  background: color-mix(in srgb, var(--text-success) 7%, var(--surface-inset-subtle));
}
.el-grafana-update:where([data-el-alerts]) .event-icon {
  display: grid;
  place-items: center;
  width: var(--space-6);
  height: var(--space-6);
  border-radius: var(--radius-pill);
  color: var(--el-event);
  background: color-mix(in srgb, var(--el-event) 12%, transparent);
}
.el-grafana-update:where([data-el-alerts]) .event-copy { flex: 1 1 6rem; min-width: 0; overflow-wrap: anywhere; font-weight: 500; }
.el-grafana-update:where([data-el-alerts]) small, .el-grafana-update:where([data-el-alerts]) .event-count {
  display: block;
  font-size: var(--text-caption);
  line-height: var(--text-caption--line-height);
  font-weight: 400;
  color: var(--text-subtle);
}
.el-grafana-update:where([data-el-alerts]) .event-count { margin-inline-start: auto; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.el-grafana-update:where([data-el-alerts])[data-tone=done] .event-count { color: var(--text-success); }

.el-grafana:where([data-el-alerts]){color:var(--neutral-12);font:400 .875rem/1.5 var(--font-inter,system-ui);overflow-wrap:anywhere;min-width:0}
.el-grafana:where([data-el-alerts]) article{background:var(--neutral-2);border:1px solid var(--border);border-left:3px solid var(--signal);padding:1rem;display:grid;gap:.65rem}
.el-grafana:where([data-el-alerts]) .meta{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.el-grafana:where([data-el-alerts]) [data-el-badge]{color:var(--signal);border-color:currentColor}
.el-grafana:where([data-el-alerts]) small{color:var(--neutral-11);font-size:.8rem}
.el-grafana:where([data-el-alerts]) button{text-align:left;justify-self:start}
.el-grafana:where([data-el-alerts]) .queue{padding:1rem;max-height:38vh;overflow:auto;border-bottom:1px solid var(--border)}
.el-grafana:where([data-el-alerts]) .queue button{display:flex;margin:.5rem 0}
`;

export const STYLES = BUZZ_COMPONENT_CSS + css;
