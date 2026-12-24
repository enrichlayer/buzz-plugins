// Provision's page styles; the page puts the shared component styles after them, in the same <style>.
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

export { BUZZ_COMPONENT_CSS };

export const PROVISION_CSS = `
[data-el-provision] { max-width:58rem; margin:auto; min-width:0; color:var(--neutral-12); container:el-provision / inline-size; }
[data-el-provision] :is(h1,h2,p) { margin:0; }
[data-el-provision] h2 { font-size:1rem; }
[data-el-provision] :is(p,small,code), [data-el-provision] td:nth-child(n+4) { overflow-wrap:anywhere; }
[data-el-provision] .type-repair { display:block; margin-top:4px; }
[data-el-provision] td :is([role=status],[role=alert]) { display:block; }
[data-el-provision] .meta { color:var(--neutral-11); }
[data-el-provision] :is(input,button) { max-width:100%; min-width:0; min-height:36px; padding:6px 10px; box-sizing:border-box; color:var(--neutral-12); background:var(--neutral-3); border:1px solid var(--border); border-radius:var(--radius-control, 1.25rem); font:inherit; }
[data-el-provision] button { cursor:pointer; border-radius:var(--radius-capsule, 2.125rem); }
[data-el-provision] button[data-primary] { background:var(--accent-9); color:var(--accent-contrast); }
[data-el-provision] :is(button,input,summary):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-provision] .actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
[data-el-provision] label, [data-el-provision] details[open] > div { display:grid; gap:6px; margin-block:8px; }
[data-el-provision] table { width:100%; border-collapse:collapse; font-size:.875rem; }
[data-el-provision] :is(td,th) { padding:8px; text-align:left; vertical-align:top; border-bottom:1px solid var(--border); }
[data-el-provision] summary { cursor:pointer; }
[data-el-provision] td summary { white-space:nowrap; }
[data-el-provision] code { user-select:all; }
@container el-provision (max-width:34rem) {
  [data-el-provision] thead { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  [data-el-provision] tbody { display:grid; gap:10px; }
  [data-el-provision] tr { display:grid; grid-template-columns:minmax(0,1fr) auto; border-bottom:1px solid var(--border); padding-bottom:8px; }
  [data-el-provision] td { border:0; padding:3px 0; }
  [data-el-provision] td:first-child { grid-area:2/1; }
  [data-el-provision] td:nth-child(2) { grid-area:1/1; font-weight:600; }
  [data-el-provision] td:nth-child(3) { grid-area:1/2; }
  [data-el-provision] td:nth-child(n+4) { grid-column:1/-1; }
}
`;

// The declarations Linear's page rules (Linear 1.11.0 and earlier: :root:root:root:root [data-el-page-stack],
// [data-el-page-header], [data-el-button], unscoped) gave this plugin's own elements, which it showed while Linear was
// installed. Linear scopes those rules to its own elements, so this plugin carries the ones that changed its look,
// with Linear's specificity, matching only [data-el-provision] and what is inside it. Measured in headless Chrome: with these and
// without Linear, every element of the plugin's test states computes as it did with Linear (light and dark).
export const PAGE_RULES_CSS = `
:root:root:root:root [data-el-page-stack]:where([data-el-provision], [data-el-provision] *) { gap: var(--space-4, 1rem); }
`;
