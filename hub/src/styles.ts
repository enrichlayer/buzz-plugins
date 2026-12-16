// The page stylesheet of EL Hub and Browse channels: the shared component styles bound to [data-el-hub], with
// EL Hub's Buzz-native layer after them.
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";

// The declarations Linear's page rules (Linear 1.11.0 and earlier: :root:root:root:root [data-el-page-stack],
// [data-el-page-header], [data-el-button], unscoped) gave this plugin's own elements, which it showed while Linear was
// installed. Linear scopes those rules to its own elements, so this plugin carries the ones that changed its look,
// with Linear's specificity, matching only [data-el-hub] and what is inside it. Measured in headless Chrome: with these and
// without Linear, every element of the plugin's test states computes as it did with Linear (light and dark).
export const PAGE_RULES_CSS = `
:root:root:root:root [data-el-page-stack]:where([data-el-hub], [data-el-hub] *) { gap: var(--space-4, 1rem); }
:root:root:root:root [data-el-button]:where([data-el-hub], [data-el-hub] *) { cursor: pointer; }
`;

/*
 * Buzz-native look for EL Hub, layered after the pinned export (which stays untouched for its action
 * icons, focus rings and data-el-* hooks). Modelled on block/buzz-app v1.0.12-preview.4:
 * plugin lists and Readiness are .buzz-settings-group[data-layout="rows"] with .buzz-preference-row
 * rows; chips are .buzz-badge; buttons are .buzz-button (control shape, outline); notices are Buzz's
 * inset callout surface. Colours come from Buzz's role tokens, which the Enrich Layer theme feeds
 * (--neutral-*, --accent-*, --text-success/-warning/-danger, --affordance-*, --border-focus), so a
 * person's theme still shows; each fallback is Buzz's light value. :root:root:root:root outranks the
 * export's :root:root:root !important rules, which other plugins also inject globally.
 */
const N = ":root:root:root:root [data-el-hub]";
// The disclosure chevron of Buzz's accordion, as a mask so it takes the text colour.
const CHEVRON = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>')}")`;
// Team status glyphs for the collapsed narrow row, masks like CHEVRON: a phone (Mobile) and a striped disc (Linear).
const PHONE_GLYPH = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4.25" y="1.75" width="7.5" height="12.5" rx="1.75"/><path d="M7 11.75h2"/></svg>')}")`;
const LINEAR_GLYPH = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.25"/><path d="M3.6 7.4l5 5M4.9 4.9l6.2 6.2M7.4 3.6l5 5"/></svg>')}")`;
const HUB_NATIVE_CSS = `
    ${N} { color: var(--text-standard, #191919); font-size: var(--text-body-sm, .875rem); }
    ${N} [data-el-page-title] { color: var(--text-standard, #191919); }
    ${N} :is([data-el-page-description], [data-el-muted], [data-el-section-note], [data-el-last-checked], [data-el-plugin-version], [data-el-quiet], summary, [data-el-agents]) { color: var(--text-subtle, #525252); }
    /* Section captions: sentence case in the content face, as Buzz's navigation section headings. */
    ${N} [data-el-section-title] { font-family: inherit; text-transform: none; letter-spacing: normal; font-size: var(--text-caption, .75rem); line-height: 1rem; font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); padding-inline: var(--space-1, .25rem); }
    ${N} [data-el-plugin-group] { gap: var(--space-2, .5rem); }
    ${N} [data-el-section-note] { font-size: var(--text-caption, .75rem); padding-inline: var(--space-1, .25rem); }
    /* Lists: a rounded settings group; rows divided by Buzz's standard border. */
    ${N} > ul, ${N} :is(section, details) > ul { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: 0 var(--space-4, 1rem); background: transparent; }
    ${N} > ul > li, ${N} :is(section, details) > ul > li { padding: var(--space-3, .75rem) 0; border: 0; }
    ${N} > ul > li + li, ${N} :is(section, details) > ul > li + li { border-top: 1px solid var(--border-standard, #e8e8e8); }
    ${N} details > ul { border-width: 1px 0 0; border-radius: 0; padding: 0; margin-top: var(--space-3, .75rem); }
    ${N} li h2 { font-size: var(--text-body-sm, .875rem); line-height: 1.25rem; font-weight: var(--type-weight-semibold, 500); color: var(--text-standard, #191919); }
    ${N} :is(li, details) p { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: 1rem; margin-top: var(--space-half, .125rem); }
    ${N} li [role=status] { color: var(--text-standard, #191919); }
    /* Badges: Buzz's pill badge; status tones from the theme's status roles. */
    ${N} [data-el-badge] { min-height: var(--space-5, 1.25rem); padding: var(--space-half, .125rem) var(--space-2, .5rem); border: 0; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font: var(--type-weight-semibold, 500) var(--text-caption, .75rem)/1rem inherit; vertical-align: middle; }
    ${N} [data-el-badge="success"] { background: var(--affordance-success, #e6f6eb); color: var(--text-success, #1e7a3c); }
    ${N} [data-el-badge="warning"] { background: var(--affordance-warning, #fff4d6); color: var(--text-warning, #6b4b00); }
    ${N} [data-el-badge="danger"] { background: var(--affordance-danger, #fde8e8); color: var(--text-danger, #b42318); }
    ${N} [data-el-badge="unknown"] { background: transparent; box-shadow: inset 0 0 0 1px var(--border-standard, #e8e8e8); color: var(--text-subtle, #525252); }
    ${N} [data-el-row-action] [data-el-badge] { font-size: var(--text-caption, .75rem); }
    ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] { justify-content: flex-end; }
    ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] > [data-el-badge] { flex: 0 0 auto; width: auto; }
    /* Buttons: Buzz's control-shape button. Outline is a 1px ring on the panel; the primary keeps the
       theme's primary colour (the export's chain), in Buzz's shape. */
    ${N} [data-el-button] { min-height: var(--size-control-sm, 2rem) !important; padding: 0 var(--space-4, 1rem) !important; border-radius: var(--radius-control, 1.25rem) !important; font-size: var(--text-body-sm, .875rem) !important; font-weight: var(--type-weight-semibold, 500) !important; line-height: 1.25rem !important; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease), box-shadow var(--duration-state, 150ms) var(--easing-state, ease) !important; }
    ${N} :is([data-el-button="outline"], [data-variant="outline"]) { background: transparent !important; border: 1px solid var(--border-standard, #e8e8e8) !important; color: var(--text-standard, #191919) !important; }
    ${N} :is([data-el-button="outline"], [data-variant="outline"]):hover:not(:disabled) { background: var(--affordance-subtle, #f5f5f6) !important; border-color: var(--border-standard, #e8e8e8) !important; }
    ${N} [data-el-button="primary"] { border: 1px solid transparent !important; background: var(--component-button-primary-bg, var(--main, var(--accent-9, #000))) !important; color: var(--component-button-primary-fg, var(--accent-contrast, #fff)) !important; }
    ${N} [data-el-button="primary"]:hover:not(:disabled) { background: var(--component-button-primary-hover, var(--main-hover, var(--accent-10, var(--accent-9, #000)))) !important; }
    ${N} [data-el-size="sm"] { min-height: 1.75rem !important; padding-inline: var(--space-3, .75rem) !important; font-size: var(--text-caption, .75rem) !important; }
    ${N} :is([data-el-button], summary):focus-visible { outline-offset: 2px; }
    /* Notices: Buzz's inset callout surface, rounded, no rule. */
    ${N} [data-el-notice] { border: 0; border-radius: var(--radius-container, 1rem); background: var(--surface-inset, #f5f5f6); padding: var(--space-3, .75rem) var(--space-4, 1rem); }
    ${N} [data-el-notice="alert"] { background: var(--affordance-danger, #fde8e8); }
    ${N} [data-el-notice] > p:not([role=alert]) { font-size: var(--text-body-sm, .875rem); color: var(--text-standard, #191919); }
    /* Team status: a rounded list with Buzz's caption header, rows divided like a settings group. */
    ${N} [data-el-section="team-status"] { gap: var(--space-3, .75rem); }
    ${N} [data-el-team-table] { border-collapse: separate; border-spacing: 0; border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); overflow: clip; font-size: var(--text-body-sm, .875rem); }
    ${N} [data-el-team-table] :is(th, td) { padding: var(--space-2, .5rem) var(--space-4, 1rem); border-top: 1px solid var(--border-standard, #e8e8e8); vertical-align: middle; }
    ${N} [data-el-team-table] thead th { padding-block: var(--space-2, .5rem); border: 0; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
    ${N} [data-el-team-table] tbody th { font-weight: var(--type-weight-semibold, 500); }
    ${N} [data-el-team-table] tbody tr { transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} [data-el-team-table] tbody tr:hover { background: var(--affordance-row-hover, var(--affordance-subtle, #f5f5f6)); }
    ${N} [data-el-team-table] td[data-label="Details"] p { color: var(--text-standard, #191919); }
    ${N} [data-el-team-table] [data-el-quiet], ${N} [data-el-team-table] td[data-label="Details"] p[data-el-quiet] { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
    ${N} [data-el-person] { gap: var(--space-2, .5rem); }
    /* One line per person in both layouts; the Name cell's toggle shows the rest. Modelled on Buzz's
       .buzz-preference-row (row height, hover, focus ring) and its accordion chevron. */
    ${N} [data-el-team-note] { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2, .5rem); }
    ${N} [data-el-team-note] > p { margin: 0; }
    ${N} [data-el-team-table] [data-el-team-toggle] { display: grid; grid-template-columns: minmax(0, 1fr) 1rem; align-items: center; gap: var(--space-2, .5rem); width: 100%; min-width: 0; --el-control-min-height: 0; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: var(--radius-control, .5rem); background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
    ${N} [data-el-team-table] [data-el-team-toggle]:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
    ${N} [data-el-team-summary] { display: none; align-items: center; gap: var(--space-2, .5rem); min-width: 0; }
    ${N} [data-el-team-summary] > [data-el-badge] { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ${N} [data-el-team-updated] { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); white-space: nowrap; }
    ${N} [data-el-team-lag] { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
    ${N} [data-el-indicator] { flex: none; width: 1rem; height: 1rem; background: currentColor; }
    ${N} [data-el-indicator="mobile"] { -webkit-mask: ${PHONE_GLYPH} center / contain no-repeat; mask: ${PHONE_GLYPH} center / contain no-repeat; }
    ${N} [data-el-indicator="linear"] { -webkit-mask: ${LINEAR_GLYPH} center / contain no-repeat; mask: ${LINEAR_GLYPH} center / contain no-repeat; }
    ${N} [data-el-indicator-tone="on"] { color: var(--text-standard, #191919); }
    ${N} [data-el-indicator-tone="warning"] { color: var(--text-warning, #b45309); }
    ${N} [data-el-indicator-tone="unknown"] { color: var(--text-subtle, #525252); opacity: .4; }
    ${N} [data-el-chevron] { flex: none; width: 1rem; height: 1rem; background: var(--text-subtle, #525252); -webkit-mask: ${CHEVRON} center / contain no-repeat; mask: ${CHEVRON} center / contain no-repeat; transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} [aria-expanded="true"] > [data-el-chevron] { transform: rotate(180deg); }
    @keyframes el-hub-team-reveal { from { opacity: 0; transform: translateY(-.25rem); } }
    ${N} [data-el-section="hide-agents"] { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); }
    ${N} [data-el-section="hide-agents"] legend { float: left; width: 100%; padding: 0; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
    /* Readiness, setup report and Diagnostics: a rounded disclosure like Buzz's settings accordion. */
    ${N} > details { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: 0 var(--space-4, 1rem); }
    ${N} > details > summary { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2, .5rem); min-height: 2.75rem; list-style: none; font-weight: var(--type-weight-semibold, 500); color: var(--text-standard, #191919); }
    ${N} > details > summary::-webkit-details-marker { display: none; }
    ${N} > details > summary::after { content: ""; flex: none; width: 1rem; height: 1rem; background: var(--text-subtle, #525252); -webkit-mask: ${CHEVRON} center / contain no-repeat; mask: ${CHEVRON} center / contain no-repeat; transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} > details[open] > summary::after { transform: rotate(180deg); }
    ${N} > details[open] { padding-bottom: var(--space-4, 1rem); }
    ${N} > details > p { margin-top: 0; }
    ${N} pre { margin-bottom: var(--space-3, .75rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); border-radius: var(--space-3, .75rem); background: var(--surface-inset, #f5f5f6); color: var(--text-standard, #191919); font-size: var(--text-caption, .75rem); line-height: 1.125rem; }
    /* Fields (Browse channels filter, report channel): Buzz's rounded search field. */
    ${N} :is(input[type=search], select) { min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-4, 1rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999px) !important; background: var(--surface-panel, #fff); color: var(--text-standard, #191919); font: inherit; }
    ${N} :is(input[type=search], select):focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) {
      ${N} :is([data-el-button], [data-el-team-table] tbody tr, details > summary::after, [data-el-team-toggle], [data-el-chevron]) { transition: none !important; }
      ${N} [data-el-team-table] :is(td, td p) { animation: none !important; }
    }
    @container (max-width: 39.99rem) {
      ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] { justify-content: flex-start; }
    }
    @container (min-width: 60rem) {
      /* Wide table: every cell on one line; Details joined with · and cut with an ellipsis (full text on hover), whole once expanded. */
      ${N} [data-el-team-table] tbody td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      ${N} [data-el-team-table] td[data-label="Details"] p { display: inline; }
      ${N} [data-el-team-table] td[data-label="Details"] p + p::before { content: " · "; color: var(--text-subtle, #525252); }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] { white-space: normal; }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] p { display: block; animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] p + p::before { content: none; }
    }
    @container (max-width: 59.99rem) {
      /* Narrow: a divided list, no cards. Each person is one row (the Name cell's toggle: name, status, Mobile and
         Linear glyphs, last update); Mobile, Linear and Details show in a compact block under it once expanded. */
      ${N} [data-el-team-table] tr + tr { border-top: 1px solid var(--border-standard, #e8e8e8); }
      ${N} [data-el-team-table] tr > * { border: 0; padding: 0; }
      ${N} [data-el-team-table] tbody tr:hover { background: none; }
      ${N} [data-el-team-table] td:is([data-label="Mobile"],[data-label="Linear"])::before { color: var(--text-subtle, #525252); }
      ${N} [data-el-team-table] [data-el-team-toggle] { grid-template-columns: minmax(4.5rem, 1fr) minmax(0, max-content) 1rem; gap: var(--space-3, .75rem); --el-control-min-height: 2.75rem; min-height: 2.75rem; padding: var(--space-2, .5rem) var(--space-4, 1rem); border-radius: 0; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
      ${N} [data-el-team-table] [data-el-team-toggle]:hover { background: var(--affordance-row-hover, var(--affordance-subtle, #f5f5f6)); }
      ${N} [data-el-team-table] [data-el-team-toggle]:focus-visible { outline-offset: -2px; }
      ${N} [data-el-team-summary] { display: flex; }
      ${N} [data-el-team-table] tr > td { display: none; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td:is([data-label="Mobile"],[data-label="Linear"],[data-label="Details"]) { margin: 0; font-size: var(--text-caption, .75rem); animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td:is([data-label="Mobile"],[data-label="Linear"]) { display: inline-block; margin-inline-end: var(--space-4, 1rem); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Mobile"] { margin-inline-start: calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] { display: block; padding: var(--space-1, .25rem) var(--space-4, 1rem) var(--space-2, .5rem) calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] p { font-size: var(--text-caption, .75rem); }
    }
    @container (max-width: 29rem) {
      /* Phone width: the row keeps name, status and glyphs; the last update moves into the expanded block. */
      ${N} [data-el-team-updated] { display: none; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] { padding-bottom: var(--space-1, .25rem); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Last update"] { display: block; margin: 0; padding: 0 var(--space-4, 1rem) var(--space-2, .5rem) calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); font-size: var(--text-caption, .75rem); animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Last update"]::before { content: "Last update: "; color: var(--text-subtle, #525252); }
    }
  `;

/** Both pages' stylesheet: the same standalone Buzz adapter as Readiness, bound to Hub's own root, then HUB_NATIVE_CSS. */
export const HUB_STYLES = BUZZ_COMPONENT_CSS
  .replaceAll("[data-el-review]", "[data-el-hub]")
  .replaceAll(".el-review-primary", '[data-el-button="primary"]') + `
    [data-el-hub] { max-width: 56rem; margin-inline: auto; container-type: inline-size; overflow-wrap: anywhere; }
    [data-el-hub] ul { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); }
    [data-el-hub] li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; }
    [data-el-hub] li + li { border-top: 1px solid var(--border); }
    [data-el-hub] h2 { font-size: 1rem; font-weight: 600; line-height: 1.35; margin: 0; }
    [data-el-hub] :is(li,details) p { margin: .25rem 0 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    [data-el-hub] li button { flex-shrink: 0; min-width: 6rem; }
    [data-el-hub] li > div:first-child { min-width: 0; flex: 1 1 auto; }
    [data-el-hub] details > :is(ul,pre,div) { margin-top: .75rem; }
    [data-el-hub] [role=alert] { color: var(--text-danger, inherit); }
    [data-el-hub] summary { cursor: pointer; color: var(--muted-foreground); }
    [data-el-hub] pre { white-space: pre-wrap; user-select: text; font-size: .875rem; }
    :root:root:root [data-el-hub] :is([data-el-button],summary):focus-visible { outline: 2px solid var(--border-focus, var(--ring, currentColor)); outline-offset: 3px; }
    [data-el-hub] [data-el-muted] { color: var(--muted-foreground); font-size: .875rem; margin: 0; }
    [data-el-hub] [data-el-plugin-version] { color: var(--muted-foreground); font-size: .75rem; line-height: 1rem; margin: .125rem 0 0; font-variant-numeric: tabular-nums; }
    :root:root:root [data-el-hub] > [data-el-page-header][data-el-hub-header] { display: block; }
    /* Older plugins inject a global icon mask, even for actions without a matching icon. */
    :root:root:root [data-el-hub] button[data-el-action]::before { content: none; }
    :root:root:root [data-el-hub] button[data-el-button] { box-shadow: none; font-family: inherit; }
    [data-el-hub] [data-el-toolbar-summary] [data-el-muted] { font-weight: 400; }
    [data-el-hub] [data-el-row-action] [data-el-badge] { font-size: .8125rem; }
    [data-el-hub] [data-el-badge="unknown"] { border-style: dashed; color: var(--neutral-11); cursor: help; }
    :root:root:root [data-el-hub] button[data-el-action="check-updates"] { border-color: transparent !important; }
    /* Toolbar: summary left, a fixed right-aligned action group. */
    [data-el-hub] [data-el-toolbar] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; min-width: 0; }
    [data-el-hub] [data-el-toolbar-summary]:not([data-el-badge]) { font-weight: 600; }
    [data-el-hub] [data-el-toolbar-actions] { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: .5rem; margin-inline-start: auto; }
    [data-el-hub] [data-el-action="update-all"] { min-width: 9.5rem; justify-content: center; }
    [data-el-hub] [data-el-last-checked] { display: block; margin-block-start: .25rem; color: var(--muted-foreground); font-size: .8125rem; }
    /* Plugin rows: the right-hand column is fixed, so a state change never reflows the row. */
    [data-el-hub] [data-el-row-action] { flex: 0 0 9.5rem; width: 9.5rem; display: flex; justify-content: stretch; }
    [data-el-hub] [data-el-row-action] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    [data-el-hub] li [data-el-row-action] button { min-width: 0; }
    /* Plugin rows: three fixed slots (status chip, Install/Update or empty, More or Uninstall). */
    [data-el-hub] [data-el-row-action="plugin"] { flex: 0 0 auto; width: auto; display: grid; grid-template-columns: 8rem 6.5rem 2.25rem; gap: .5rem; align-items: center; }
    [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: 8rem 6.5rem 6.5rem; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] { display: flex; min-width: 0; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    /* Notices: one style for progress, results and hints; padding matches the plugin rows. */
    [data-el-hub] [data-el-notice] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; padding: 1rem; border: 1px solid var(--border); }
    [data-el-hub] [data-el-notice="alert"] { border-color: color-mix(in srgb, var(--text-danger, currentColor) 40%, var(--border)); }
    [data-el-hub] [data-el-notice] > p { margin: 0; flex: 1 1 20rem; min-width: 0; font-size: .875rem; line-height: 1.45; }
    [data-el-hub] details[data-el-notice] { display: block; }
    [data-el-hub] details[data-el-notice] > p { margin-top: .5rem; }
    [data-el-hub] [data-el-notice-actions] { display: flex; gap: .5rem; flex-wrap: wrap; }
    /* Plugin groups: Team plugins (required), then Optional, each a caption over its list. */
    [data-el-hub] [data-el-plugin-group] { display: grid; gap: .75rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-plugin-group] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section-note] { margin: 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    /* Team status: a section, not a dropdown. */
    [data-el-hub] [data-el-section="team-status"] { display: grid; gap: 1rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-section="team-status"] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section="team-status"] > p { margin: 0; font-size: .875rem; }
    /* Team status: Name and Status have fixed widths so nothing shifts; Details wraps. */
    [data-el-hub] [data-el-team-table] { width: 100%; table-layout: fixed; border-collapse: collapse; border: 1px solid var(--border); font-size: .875rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="name"] { width: 12rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="status"] { width: 11.5rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="mobile"] { width: 6.5rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="linear"] { width: 8rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="updated"] { width: 7.5rem; }
    [data-el-hub] [data-el-team-table] td[data-label="Last update"] { white-space: nowrap; }
    [data-el-hub] [data-el-team-table] :is(th,td) { padding: .75rem 1rem; vertical-align: top; text-align: start; border-top: 1px solid var(--border); }
    [data-el-hub] [data-el-team-table] thead th { font-weight: 500; color: var(--muted-foreground); padding-block: .625rem; border-top: 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
    [data-el-hub] [data-el-team-table] tbody th { font-weight: 600; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p { margin: 0; line-height: 1.45; overflow-wrap: anywhere; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p + p { margin-top: .125rem; }
    [data-el-hub] [data-el-team-table] [data-el-quiet] { color: var(--muted-foreground); font-size: .8125rem; }
    [data-el-hub] [data-el-person] { display: inline-flex; align-items: center; gap: .75rem; min-width: 0; max-width: 100%; }
    [data-el-hub] [data-el-person] > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    [data-el-hub] [data-el-status] { white-space: nowrap; }
    [data-el-hub] [data-el-badge="danger"] { color: var(--text-danger, #dc2626); background: color-mix(in srgb, currentColor 10%, transparent); border-color: color-mix(in srgb, currentColor 20%, transparent); }
    [data-el-hub] [data-el-size="sm"] { --el-control-min-height: 28px; padding-inline: 8px !important; font-size: .8125rem !important; }
    [data-el-hub] [data-el-agents] { display: flex; flex-wrap: wrap; align-items: center; gap: .375rem; color: var(--muted-foreground); }
    [data-el-hub] [data-el-section="hide-agents"] { display: grid; gap: .75rem; margin: 0; padding: 1rem; border: 1px solid var(--border); min-width: 0; }
    [data-el-hub] [data-el-section="hide-agents"] legend { font-weight: 600; padding-inline: .25rem; }
    [data-el-hub] [data-el-section="hide-agents"] ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
    [data-el-hub] [data-el-section="hide-agents"] li { display: block; padding: 0; border: 0; }
    [data-el-hub] [data-el-section="hide-agents"] label { display: inline-flex; align-items: center; gap: .75rem; cursor: pointer; }
    [data-el-hub] [data-el-section="hide-agents"] li button { width: auto; }
    [data-el-hub] [data-el-hub-footer] { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    @container (max-width: 39.99rem) {
      [data-el-hub] [data-el-toolbar-actions] { flex-basis: 100%; justify-content: flex-start; margin-inline-start: 0; }
      [data-el-hub] [data-el-toolbar="plugins"] button { flex: 1 1 11rem; }
      [data-el-hub] li[data-el-plugin-row] { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action="plugin"] { width: 100%; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 2.25rem; }
      [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @container (max-width: 59.99rem) {
      /* The table becomes a list (below the five fixed columns plus room for Details): one row per person,
         then Mobile and Linear (labelled) and the details once expanded. */
      [data-el-hub] [data-el-team-table] :is(colgroup,thead) { display: none; }
      [data-el-hub] [data-el-team-table] :is(tbody,tr,th,td) { display: block; }
      [data-el-hub] [data-el-team-table] tr > * { border: 0; padding: 0; }
      [data-el-hub] [data-el-team-table] td:is([data-label="Mobile"],[data-label="Linear"])::before { content: attr(data-label) ": "; color: var(--muted-foreground); }
    }
    @container (max-width: 29rem) {
      [data-el-hub] li { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action] { flex-basis: auto; width: 100%; }
      [data-el-hub] li button { width: 100%; }
    }
  ` + HUB_NATIVE_CSS + PAGE_RULES_CSS;
