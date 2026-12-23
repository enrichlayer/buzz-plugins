// The queue still uses the shared page styles. Conversation cards follow Buzz 1.0.21's
// ForwardedMessage.module.css .card and LinkPreviews.module.css .setup, using only core roles.
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

const css = `
.el-alert-card:where([data-el-alerts]) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2, .5rem);
  width: 32.5rem;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: var(--space-3, .75rem);
  border: 1px solid var(--border-standard, #e8e8e8);
  border-radius: var(--radius-container, 1rem);
  background: var(--surface-panel, #fff);
  color: var(--text-standard, #0f0f0f);
  font: inherit;
  font-size: var(--text-body-sm, .875rem);
  line-height: var(--text-body-sm--line-height, 1.4285714285714286);
  overflow-wrap: anywhere;
}
.el-alert-card:where([data-el-alerts]) > * { min-width: 0; max-width: 100%; }
.el-alert-card:where([data-el-alerts]) strong { font-weight: 500; }
.el-alert-card:where([data-el-alerts]) .meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-2, .5rem);
  width: 100%;
}
.el-alert-card:where([data-el-alerts]) .meta,
.el-alert-card:where([data-el-alerts]) small {
  font-size: var(--text-caption, .75rem);
  line-height: var(--text-caption--line-height, 1.3333333333333333);
  color: var(--text-subtle, #525252);
}
.el-alert-card:where([data-el-alerts]) .detail { color: var(--text-subtle, #525252); }
.el-alert-card:where([data-el-alerts]) .claim-label { white-space: normal; overflow-wrap: anywhere; }
.el-alert-card:where([data-el-alerts]) a {
  color: var(--text-link, #0f0f0f);
  text-decoration: underline;
  text-underline-offset: var(--space-half, .125rem);
}
.el-alert-card:where([data-el-alerts]) a:focus-visible {
  outline: 2px solid var(--border-focus, #000);
  outline-offset: var(--space-half, .125rem);
}
.el-alert-card:where([data-el-alerts]) [data-alert-tone=danger],
.el-alert-card:where([data-el-alerts]) [role=alert] { color: var(--text-danger, #a9252c); }
.el-alert-card:where([data-el-alerts]) [data-alert-tone=warning] { color: var(--text-warning, #4f3422); }
.el-alert-card:where([data-el-alerts]) [data-alert-tone=success] { color: var(--text-success, #1e6a49); }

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
.el-grafana:where([data-el-alerts]) small{color:var(--neutral-11);font-size:.8rem}
.el-grafana:where([data-el-alerts]) button{text-align:left;justify-self:start}
.el-grafana:where([data-el-alerts]) .queue{padding:1rem;max-height:38vh;overflow:auto;border-bottom:1px solid var(--border)}
.el-grafana:where([data-el-alerts]) .queue button{display:flex;margin:.5rem 0}
`;

export const STYLES = BUZZ_COMPONENT_CSS + css;
