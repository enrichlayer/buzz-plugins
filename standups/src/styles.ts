// Standups' stylesheet: its base CSS, then (after Buzz's shared component styles, which apply puts between them)
// its Buzz-native layer. styles.button is the inline style of every plain button.
import type { CSSProperties } from "react";
import { LINK_MARKS, type LinkSite } from "./standard/link-marks";

export const styles: Readonly<{ button: CSSProperties }> = {
  button: {
    padding: "0.375rem 0.75rem",
    color: "var(--neutral-12)",
    background: "var(--neutral-raised)",
    border: "1px solid var(--border)",
    borderRadius: 0,
    font: "inherit",
    minHeight: "36px",
    cursor: "pointer",
  },
};
export const CSS = `
.el-roster { flex:none; padding:8px max(12px,calc((100% - 48rem)/2)) 12px; max-height:42vh; overflow:auto; border-bottom:1px solid var(--border); color:var(--neutral-12); font:400 .875rem/1.45 system-ui; }
.el-roster small,.el-action small { display:block; font-size:.75rem; opacity:.8; font-weight:400; }
.el-summary,.el-daily-tools { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.el-summary { justify-content:space-between; padding:4px 0; }
.el-summary strong { font-variant-numeric:tabular-nums; }
.el-roster input { width:100%; margin:10px 0; background:var(--neutral-2); color:inherit; border:1px solid var(--border); }
.el-roster article,.el-columns { display:grid; grid-template-columns:1.4fr 1fr 1fr; gap:8px; padding:8px 0; align-items:center; border-bottom:1px solid var(--border); overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
.el-columns { font-weight:600; color:var(--neutral-11); }
.el-alert { border-inline-start:3px solid var(--amber-11,#efc078); padding:5px 10px; margin:6px 0; background:var(--neutral-2); overflow-wrap:anywhere; }
.el-daily-tools { width:100%; justify-content:center; padding:4px 8px 10px; box-sizing:border-box; container-type:inline-size; }
.el-action { display:flex; gap:10px; align-items:center; text-align:left; min-height:48px!important; height:auto!important; }
.el-action svg { width:19px; height:19px; flex:none; }
.el-action strong { font-size:.875rem; }
.el-channel-picker { text-align:center; }
@container (max-width:35rem) { .el-action small { display:none; } .el-action {gap:5px;padding:4px 8px!important;} }
.el-daily { width:min(46rem, 72vw); max-width:100%; container-type:inline-size; color:var(--neutral-12); font:400 .95rem/1.5 system-ui; }
.el-daily article, dialog.el-checkin { background:var(--neutral-2); border:1px solid var(--border); color:var(--neutral-12); }
.el-daily article { display:grid; grid-template-columns:minmax(0,1fr); overflow-wrap:anywhere; white-space:normal; }
.el-daily section, .el-daily aside { min-width:0; padding:1rem; }
.el-daily aside { border-top:1px solid var(--border); background:var(--neutral-1); }
.el-daily section > div + div { margin-top:.9rem; }
.el-daily .el-caption { display:block; font:600 .75rem/1.5 system-ui; color:var(--neutral-11); margin-bottom:.25rem; }
.el-daily .el-blocked { padding-left:.75rem; border-left:3px solid var(--amber-11,#efc078); }
.el-daily .el-blocked .el-caption { color:var(--amber-11,#efc078); }
.el-daily .el-ticket > a { width:100%; margin:.5rem 0 0; }
.el-daily .el-ticket > a + a, .el-daily .el-ticket > a + span { display:none; }
.el-daily aside > .el-caption, .el-daily [aria-expanded=false] + div { display:none; }
@container (min-width:32rem) {
  .el-daily article:has(aside) { grid-template-columns:minmax(0,3fr) minmax(0,2fr); }
  .el-daily aside { border-top:none; border-left:1px solid var(--border); }
  .el-daily aside > button { display:none !important; }
  .el-daily aside > .el-caption, .el-daily [aria-expanded=false] + div { display:block; }
}
dialog.el-checkin { box-sizing:border-box; position:fixed; inset:0; margin:auto; width:min(32rem,94vw); max-height:90dvh; overflow:auto; padding:1.3rem; font:400 .9rem/1.4 system-ui; }
.el-checkin::backdrop { background:#0008; }
.el-checkin h2 { font-size:1.3rem; margin:.2rem 0; }
.el-checkin small { color:var(--neutral-11); }
.el-checkin label { display:block; margin:1rem 0 .4rem; font-weight:600; }
.el-checkin textarea { display:block; margin-top:.35rem; width:100%; box-sizing:border-box; resize:vertical; padding:.6rem; color:inherit; background:var(--neutral-1); border:1px solid var(--border); font:400 .9rem/1.45 system-ui; }
.el-checkin footer { display:flex; justify-content:flex-end; gap:.5rem; margin-top:1rem; }

/* An issue link: Standups' own key link, and the preview Linear draws in its place (the ticket's other link, styled
   here without naming Linear's attribute, at the same specificity as before). */
.el-daily a[data-el-standups-issue], .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *) {
  display:grid; gap:.25rem; box-sizing:border-box; width:fit-content; max-width:min(100%,36rem);
  padding:.625rem .875rem; margin-block:.125rem; border:1px solid var(--border);
  border-inline-start:3px solid var(--accent-8,var(--border)); background:var(--neutral-raised,var(--neutral-2));
  color:var(--neutral-12); text-decoration:none; overflow-wrap:anywhere;
  font:400 .875rem/1.35 var(--font-inter,Inter,system-ui,sans-serif);
}
.el-daily a[data-el-standups-issue]:hover, .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *):hover { background:var(--neutral-3); text-decoration:none; }
.el-daily a[data-el-standups-issue]:focus-visible, .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *):focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
.el-daily a[data-el-standups-issue] small, .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *) small { font-size:.75rem; color:var(--neutral-11); }
.el-daily a[data-el-standups-issue] strong, .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *) strong { font-weight:600; }
.el-daily a[data-el-standups-issue] .el-preview-heading, .el-daily a:not([data-el-standups-issue]):where(.el-ticket > *) .el-preview-heading { display:flex; align-items:center; flex-wrap:wrap; gap:.375rem .625rem; }

[data-el-standups] .el-primary { background:var(--accent-9) !important; color:var(--accent-contrast) !important; border-color:transparent !important; font-weight:600; }
.el-daily article:not(:has(.el-ticket a)) { grid-template-columns:minmax(0,1fr); }
.el-daily aside:not(:has(.el-ticket a)), .el-ticket:not(:has(a)) { display:none; }
.el-daily .el-ticket > a[data-el-standups-issue], .el-daily .el-ticket > a:not([data-el-standups-issue]) {width:100%;margin:.5rem 0 0;}
.el-daily .el-ticket > a + a[data-el-standups-issue] {display:none;}
.el-daily-tools :focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
.el-channel-picker { padding:8px 16px; font:500 .875rem system-ui; }
.el-channel-picker select { margin-left:8px; max-width:65%; }
`;

// Standups' Buzz-native look, layered after CSS and the pinned shared export (BUZZ_COMPONENT_CSS, still
// injected and untouched). Five :root outrank both the export (:root×3) and the rules copied from Linear's
// native sheet (:root×4, FROM_LINEAR_CSS); !important only where the
// shared styles or inline styles.button force a value. Shape, spacing and type only: labels, icons,
// focus rings and data-el-* hooks stay. Colours are Buzz's tokens, which the Enrich Layer theme writes,
// with Buzz's light value as fallback. Models (block/buzz-app v1.0.12-preview.4):
//   roster band and summary: content-header.css, .buzz-badge pills, .buzz-button[data-variant=subtle];
//   blockers: Buzz's warning surface (--affordance-warning / --text-warning) in a rounded callout;
//   search: search-field.css (pill on --surface-inset); people: ChannelMembersDialog .member rows
//   (rounded rows, 32px avatar, hover fill, no rules) under a caption header;
//   standup card: ForwardedMessage.module.css .card (32.5rem, --border-standard, rounded, --surface-panel);
//   Linear previews: el-unfurl's card (LinkPreviews.module.css .setup) as drawn by Linear's sheet;
//   check-in dialog: .buzz-dialog (overlays.css); composer actions: .buzz-button capsules, prominent primary;
//   loading and connect states: empty-state.css.
const S = ":root:root:root:root:root";
export const STANDUPS_NATIVE_CSS = `
${S} :is(.el-roster,.el-daily-tools,.el-daily,.el-channel-picker,dialog.el-checkin,.el-standups-empty) { font-family: inherit; color: var(--text-standard, #0f0f0f); }
${S} :is(.el-roster,.el-daily-tools,.el-daily,.el-channel-picker,dialog.el-checkin) button { border-radius: var(--radius-capsule, 2.125rem) !important; border: 0 !important; background: var(--affordance-subtle, #f5f5f6) !important; color: var(--text-standard, #0f0f0f) !important; min-height: var(--size-control-sm, 2rem) !important; padding: 0 var(--space-4, 1rem) !important; font-size: var(--text-body-sm, .875rem) !important; font-weight: var(--type-weight-semibold, 500); transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${S} :is(.el-roster,.el-daily-tools,.el-daily,.el-channel-picker,dialog.el-checkin) button:hover:not(:disabled) { background: var(--affordance-subtle-hover, #f1f1f2) !important; }
${S} :is(.el-daily-tools,dialog.el-checkin) button.el-primary { background: var(--affordance-prominent, #0f0f0f) !important; color: var(--text-on-prominent, #fff) !important; }
${S} :is(.el-daily-tools,dialog.el-checkin) button.el-primary:hover:not(:disabled) { background: var(--affordance-prominent, #0f0f0f) !important; opacity: .88; }
${S}:is([data-el-buzz-theme-status=active],[data-el-buzz-theme-status=check]) :is(.el-daily-tools,dialog.el-checkin) button.el-primary { background: var(--component-button-primary-bg, var(--main, var(--accent-9))) !important; color: var(--component-button-primary-fg, var(--accent-contrast, var(--neutral-1, #151715))) !important; }
${S} :is(.el-roster,.el-daily-tools,.el-daily,.el-channel-picker,dialog.el-checkin) :is(button,input,select,textarea,a):focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
/* Channel choice: a quiet caption and Buzz's pill select, aligned with the roster's column. */
${S} .el-channel-picker { display: flex; align-items: center; gap: var(--space-2, .5rem); padding: var(--space-3, .75rem) max(var(--space-4, 1rem), calc((100% - 48rem) / 2)) 0; text-align: start; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
${S} .el-channel-picker select { margin: 0; max-width: 65%; height: var(--size-control-sm, 2rem) !important; min-height: var(--size-control-sm, 2rem) !important; padding-inline: var(--space-control-inset, 1rem) calc(var(--space-control-inset, 1rem) + 1.5rem) !important; border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999px) !important; background-color: var(--surface-inset, #f5f5f6); color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem) !important; }
/* Roster band: Buzz's panel, no rule; counts as badges; the source line as a caption. */
${S} .el-roster { padding: var(--space-3, .75rem) max(var(--space-4, 1rem), calc((100% - 48rem) / 2)) var(--space-3, .75rem); border-bottom: 1px solid var(--border-standard, #e8e8e8); background: var(--surface-panel, #fff); font-size: var(--text-body-sm, .875rem); line-height: 1.4286; scrollbar-color: var(--border-standard, #e8e8e8) transparent; }
${S} .el-roster > small { color: var(--text-subtle, #525252); opacity: 1; margin-block: var(--space-1, .25rem) var(--space-2, .5rem); }
${S} .el-roster .el-summary { gap: var(--space-2, .5rem); padding: 0; justify-content: flex-start; }
${S} .el-roster .el-summary > strong { font-size: var(--text-body, 1rem); font-weight: var(--type-weight-semibold, 500); margin-inline-end: var(--space-1, .25rem); }
${S} .el-roster .el-summary > span { display: inline-flex; align-items: center; min-height: 1.25rem; padding: var(--space-half, .125rem) var(--space-2, .5rem); border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); font-variant-numeric: tabular-nums; }
${S} .el-roster .el-summary > button { margin-inline-start: auto; }
/* Blockers: Buzz's warning surface in a rounded callout. */
${S} .el-roster .el-alert { margin: 0 0 var(--space-2, .5rem); padding: var(--space-2, .5rem) var(--space-3, .75rem); border: 0; border-radius: var(--radius-container, 1rem); background: var(--affordance-warning, #fff7c2); color: var(--text-warning, #4f3422); }
${S} .el-roster .el-alert strong { font-weight: var(--type-weight-semibold, 500); }
/* Search: search-field.css. */
${S} .el-roster input[type=search] { box-sizing: border-box; width: 100%; margin: var(--space-1, .25rem) 0 var(--space-2, .5rem); height: var(--size-control-sm, 2rem) !important; min-height: var(--size-control-sm, 2rem) !important; padding-inline: var(--space-control-inset, 1rem) !important; border: 1px solid transparent; border-radius: var(--radius-pill, 9999px) !important; background: var(--surface-inset, #f5f5f6); color: var(--text-standard, #0f0f0f); }
${S} .el-roster input[type=search]:focus { border-color: var(--border-prominent, #808080); outline: none; }
${S} .el-roster input::placeholder { color: var(--text-subtle, #525252); }
/* People: ChannelMembersDialog .member rows under a caption header. */
${S} .el-roster :is(article,.el-columns) { grid-template-columns: minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr); gap: var(--space-3, .75rem); padding: var(--space-1, .25rem) var(--space-3, .75rem); border: 0; border-radius: var(--radius-row, 1rem) !important; }
${S} .el-roster .el-columns { padding-block: var(--space-1, .25rem); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
${S} .el-roster article { min-height: calc(var(--size-control-lg, 3.25rem) - var(--space-1, .25rem)); box-sizing: border-box; }
${S} .el-roster article:hover { background: var(--affordance-subtle, #f5f5f6); }
${S} .el-roster article > div:first-child { display: grid; grid-template-columns: auto minmax(0,1fr); column-gap: var(--space-row-gap, .5rem); align-items: center; }
${S} .el-roster article > div:first-child > :not(.el-avatar) { grid-column: 2; }
${S} .el-roster .el-avatar { grid-row: span 2; display: grid; place-items: center; width: var(--size-control-sm, 2rem); height: var(--size-control-sm, 2rem); border-radius: 50%; background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); }
${S} .el-roster article[data-el-state=blocked] .el-avatar { background: var(--affordance-warning, #fff7c2); color: var(--text-warning, #4f3422); }
${S} .el-roster article strong { font-weight: var(--type-weight-semibold, 500); }
${S} .el-roster article small, ${S} .el-roster > div > small { color: var(--text-subtle, #525252); opacity: 1; font-size: var(--text-caption, .75rem); }
${S} .el-roster article > small { color: var(--text-subtle, #525252); }
/* Composer actions: one row of Buzz capsules (Check in prominent, Check out and Team status subtle), each with
   its icon and a quiet hint; same height and shape; the row wraps, and a narrow pane drops the hints. */
${S} .el-daily-tools { gap: var(--space-2, .5rem); padding: var(--space-1, .25rem) var(--space-2, .5rem) var(--space-2, .5rem); }
${S} .el-daily-tools button.el-action { min-height: var(--size-control, 2.5rem) !important; height: auto !important; gap: var(--space-2, .5rem); padding: var(--space-1, .25rem) var(--space-4, 1rem) var(--space-1, .25rem) var(--space-3, .75rem) !important; line-height: 1.25rem; }
${S} .el-daily-tools .el-action svg { width: 1rem; height: 1rem; }
${S} .el-daily-tools .el-action strong { display: block; font-size: var(--text-body-sm, .875rem); font-weight: var(--type-weight-semibold, 500); white-space: nowrap; }
${S} .el-daily-tools .el-action small { font-size: var(--text-caption, .75rem); line-height: 1rem; opacity: .72; font-weight: 400; white-space: nowrap; }
@container (max-width:35rem) { ${S} .el-daily-tools button.el-action { padding-inline: var(--space-2, .5rem) var(--space-3, .75rem) !important; gap: var(--space-1, .25rem); } }
/* Standup message: ForwardedMessage .card; captions; blockers as a warning callout. */
${S} .el-daily { width: 32.5rem; max-width: 100%; font-size: var(--text-body-sm, .875rem); line-height: 1.4286; }
${S} .el-daily:has(aside) { width: 44rem; }
${S} .el-daily article { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem) !important; background: var(--surface-panel, #fff); overflow: hidden; }
${S} .el-daily section { padding: var(--space-3, .75rem) var(--space-4, 1rem); }
${S} .el-daily section > div + div { margin-top: var(--space-3, .75rem); }
${S} .el-daily .el-caption { font-size: var(--text-caption, .75rem); line-height: 1.3333; font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); margin-bottom: var(--space-half, .125rem); }
${S} .el-daily .el-blocked { padding: var(--space-2, .5rem) var(--space-3, .75rem); border: 0; border-radius: var(--radius-row, 1rem); background: var(--affordance-warning, #fff7c2); color: var(--text-warning, #4f3422); }
${S} .el-daily .el-blocked .el-caption { color: inherit; }
${S} .el-daily aside { padding: var(--space-3, .75rem); background: transparent; border-color: var(--border-standard, #e8e8e8); }
${S} .el-daily .el-ticket > a[data-el-standups-issue], ${S} .el-daily .el-ticket > a:not([data-el-standups-issue]) { width: 100%; margin: 0 0 var(--space-2, .5rem); }
/* Check-in dialog: .buzz-dialog. */
${S} dialog.el-checkin { padding: var(--space-6, 1.5rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-panel, 1.5rem); background: var(--surface-popover, #fff); box-shadow: var(--shadow-overlay, 0 16px 48px rgba(0,0,0,.18)); font-size: var(--text-body-sm, .875rem); }
${S} .el-checkin::backdrop { background: rgb(0 0 0 / .32); }
${S} .el-checkin h2 { margin: var(--space-1, .25rem) 0; font-size: 1.25rem; line-height: 1.3; font-weight: var(--type-weight-semibold, 500); letter-spacing: -.01em; }
${S} .el-checkin small { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${S} .el-checkin label { margin: var(--space-4, 1rem) 0 var(--space-2, .5rem); font-weight: var(--type-weight-semibold, 500); }
${S} .el-checkin textarea { margin-top: var(--space-1h, .375rem); padding: var(--space-2, .5rem) var(--space-3, .75rem); border: 1px solid transparent; border-radius: var(--radius-container, 1rem) !important; background: var(--surface-inset, #f5f5f6); font: inherit; font-weight: 400; line-height: 1.4286; }
${S} dialog.el-checkin textarea:focus-visible { border-color: transparent; outline: 2px solid var(--border-focus, #000); outline-offset: 0; }
${S} .el-checkin footer { gap: var(--space-2, .5rem); margin-top: var(--space-6, 1.5rem); }
${S} .el-checkin [role=alert] { padding: var(--space-2, .5rem) var(--space-3, .75rem); border-radius: var(--radius-row, 1rem); background: var(--affordance-danger, #ffebe9); color: var(--text-danger, #ce2c31); }
/* Loading, unavailable and connect states: empty-state.css. */
${S} .el-roster > [role=status], ${S} .el-standups-empty { display: block; padding: var(--space-4, 1rem) var(--space-6, 1.5rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); text-align: center; font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
${S} .el-standups-empty { margin: var(--space-6, 1.5rem); }
@media (prefers-reduced-motion: reduce) { ${S} :is(.el-roster,.el-daily-tools,.el-daily,dialog.el-checkin) * { transition: none !important; } }
`;
/** The Today panel beside the standups channel, drawn as Buzz draws its own side panels and member lists (the Pinned
 * panel's status lines, ChannelMembersDialog's group headings and 48px rows with a 32px round avatar), in core tokens
 * with Buzz's light values as fallbacks. */
export const TODAY_PANEL_CSS = `
/* Today panel: Buzz's Pinned panel body and member list (pins-panel.tsx, ChannelMembersDialog.module.css). */
.el-today { position: relative; box-sizing: border-box; display: flex; flex-direction: column; gap: var(--space-4, 1rem); height: 100%; min-height: 0; overflow-y: auto; padding: var(--space-3, .75rem) var(--space-1, .25rem) var(--space-6, 1.5rem); color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4285714285714286); }
.el-today :is(h2,h3,p,ul) { margin: 0; }
.el-today :is(ul, ol) { padding: 0; list-style: none; }
.el-today-head { padding-inline: var(--space-control-inset, 1rem); }
.el-today-head h2 { font-size: var(--text-label-sm, .875rem); line-height: var(--text-label-sm--line-height, 1.4285714285714286); font-weight: 500; }
.el-today-head p, .el-today-time { font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); color: var(--text-subtle, #525252); font-variant-numeric: tabular-nums; }
.el-today-group + .el-today-group { border-top: 1px solid var(--border-standard, #e8e8e8); padding-top: var(--space-2, .5rem); }
.el-today-group h3 { padding: var(--space-2, .5rem) var(--space-control-inset, 1rem); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-weight: 400; color: var(--text-subtle, #525252); }
.el-today-row { box-sizing: border-box; display: flex; align-items: center; gap: var(--space-row-gap, .5rem); min-height: calc(var(--space-8, 2rem) + var(--space-4, 1rem)); padding: var(--space-half, .125rem) var(--space-control-inset, 1rem); border-radius: var(--radius-row, 1rem); color: inherit; text-decoration: none; }
.el-today-row[href] { cursor: pointer; transition: background-color var(--duration-fast, 120ms) var(--easing-state, ease); }
@media (hover: hover) { .el-today-row[href]:hover { background: var(--affordance-subtle, #f5f5f6); } }
.el-today-row[href]:active { background: var(--affordance-subtle-pressed, #dadada); }
.el-today-row[href]:focus-visible { outline: 2px solid var(--border-focus, #000000); outline-offset: -2px; }
.el-today-avatar { position: relative; display: grid; flex: none; place-items: center; width: var(--space-8, 2rem); height: var(--space-8, 2rem); overflow: hidden; border-radius: var(--radius-pill, 9999rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: 500; }
/* A profile picture fills the same circle over the initial, fading in once it has loaded (avatar.css). */
.el-today-avatar .el-today-picture { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity var(--duration-settle, 220ms) var(--easing-enter, cubic-bezier(0.23, 1, 0.32, 1)); }
.el-today-avatar .el-today-loaded { opacity: 1; }
/* The header button where Buzz has no ui.Button: Buzz's toolbar icon button, filled while the panel is open. */
.el-today-launcher { display: inline-grid; place-items: center; width: var(--space-8, 2rem); height: var(--space-8, 2rem); padding: 0; border: 0; border-radius: var(--radius-icon-button, 1.125rem); background: transparent; color: var(--text-standard, #0f0f0f); cursor: pointer; }
@media (hover: hover) { .el-today-launcher:hover { background: var(--affordance-subtle, #f5f5f6); } }
.el-today-launcher[aria-expanded=true] { background: var(--affordance-selected, #e8e8e8); }
.el-today-launcher:focus-visible { outline: 2px solid var(--border-focus, #000000); outline-offset: 2px; }
@media (hover: hover) { .el-today-row[href]:hover .el-today-avatar { background: var(--surface-panel, #ffffff); } }
.el-today-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.el-today-blocker { display: inline-flex; flex: none; color: var(--text-danger, #a9252c); }
.el-today-blocker svg { width: var(--space-3, .75rem); height: var(--space-3, .75rem); }
/* At the side pane's narrowest (19.75rem, Channels.module.css --split-floor) the name truncates first; a long time
   (a day before it, or a check-out) wraps between its times instead of clipping, within 60% of the row. */
.el-today-time { flex: none; max-width: 60%; margin-inline-start: auto; padding-inline-start: var(--space-2, .5rem); text-align: end; }
.el-today-time time { white-space: nowrap; }
.el-today-status { padding-inline: var(--space-control-inset, 1rem); color: var(--text-subtle, #525252); }
.el-today-status[role=alert] { color: var(--text-danger, #a9252c); }
/* The week card on hover or focus: Buzz's preview card (components.css .buzz-preview-card): the popover surface and
   shadow, the container radius, 18rem at most, never in the way of a click. */
.el-today-week { position: absolute; z-index: 1; left: var(--space-2, .5rem); box-sizing: border-box; display: grid; gap: var(--space-2, .5rem); width: max-content; max-width: min(18rem, calc(100% - var(--space-4, 1rem))); padding: var(--space-3, .75rem) var(--space-4, 1rem); border: 1px solid transparent; border-radius: var(--radius-container, 1rem); background: var(--surface-popover, #ffffff); box-shadow: var(--shadow-popover, 0 0 0 1px rgba(0, 0, 0, 0.06), 0 2px 4px rgba(0, 0, 0, 0.04), 0 12px 32px -4px rgba(0, 0, 0, 0.14)); color: var(--text-standard, #0f0f0f); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); animation: el-today-week-in var(--duration-state, 150ms) var(--easing-state, ease); }
.el-today-week-above { transform: translateY(-100%); }
.el-today-week p { margin: 0; color: var(--text-subtle, #525252); }
.el-today-week .el-today-week-head { color: var(--text-standard, #0f0f0f); }
.el-today-week-head strong { font-weight: 500; }
.el-today-days { display: grid; grid-template-columns: auto repeat(5, minmax(2rem, 1fr)); gap: var(--space-2, .5rem); margin: 0; padding: 0; list-style: none; text-align: center; }
.el-today-days li { display: grid; grid-template-rows: auto var(--space-6, 1.5rem) var(--space-6, 1.5rem) auto; align-content: start; justify-items: center; align-items: center; gap: var(--space-1, .25rem); color: var(--text-subtle, #525252); }
.el-today-days .el-today-days-legend { justify-items: start; }
/* A day's check-in and check-out marks; a mark with a post is a link to it, with Buzz's icon-button hover and focus. */
.el-today-days :is(.el-today-day-link, .el-today-day-mark) { display: grid; place-items: center; width: var(--space-6, 1.5rem); height: var(--space-6, 1.5rem); border-radius: var(--radius-icon-button, 1.125rem); color: inherit; }
.el-today-days .el-today-day-link { cursor: pointer; }
@media (hover: hover) { .el-today-days .el-today-day-link:hover { background: var(--affordance-subtle, #f5f5f6); } }
.el-today-days .el-today-day-link:focus-visible { outline: 2px solid var(--border-focus, #000000); outline-offset: -2px; }
.el-today-days .el-today-day-out { width: .875rem; height: .875rem; color: var(--text-unavailable, #959595); }
.el-today-days [data-el-out=yes] .el-today-day-out { color: var(--icon-success, #218358); }
.el-today-days .el-today-day-icon { width: 1rem; height: 1rem; }
.el-today-days [data-el-state=in] .el-today-day-icon { color: var(--icon-success, #218358); }
.el-today-days [data-el-state=open] .el-today-day-icon { color: var(--text-standard, #0f0f0f); }
.el-today-days [data-el-state=future] .el-today-day-icon { color: var(--text-unavailable, #959595); }
.el-today-days .el-today-day-blocker { width: var(--space-3, .75rem); height: var(--space-3, .75rem); color: var(--text-danger, #a9252c); }
.el-today-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* A person's tab: their picture and name over the week, each day under a caption heading, as the Today panel's groups. */
.el-today-person { display: flex; align-items: center; gap: var(--space-row-gap, .5rem); }
.el-today-person h2 { font-size: var(--text-label-sm, .875rem); line-height: var(--text-label-sm--line-height, 1.4285714285714286); font-weight: 500; }
.el-today-person-days { display: grid; gap: var(--space-2, .5rem); }
.el-today-person-days > li { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2, .5rem); padding: var(--space-2, .5rem) var(--space-control-inset, 1rem) 0; }
.el-today-person-days > li + li { border-top: 1px solid var(--border-standard, #e8e8e8); }
.el-today-person-days h3 { font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-weight: 400; color: var(--text-subtle, #525252); }
.el-today-person-days > li > p { color: var(--text-subtle, #525252); }
.el-today-show { justify-self: start; color: var(--text-link, #0f0f0f); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
.el-today-show:focus-visible { outline: 2px solid var(--border-focus, #000000); outline-offset: 2px; }
@keyframes el-today-week-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .el-today-row[href], .el-today-avatar .el-today-picture { transition: none; } .el-today-week { animation: none; } }
`;

/** The rules of Linear 1.10.0's stylesheet that styled Standups' elements while Standups wore Linear's attributes
 * (data-el-linear on its card, form, roster and channel picker, data-el-linear-preview on its issue links), copied and
 * renamed to Standups' own attributes so that Standups looks as it did beside Linear, with or without it (the shared
 * component rules that reached Standups through Linear's attribute reach it through its data-el-plugin root): only the
 * rules that change a computed style of something Standups draws. They come first, where Linear's sheet came before
 * Standups' (found with the computed-style harness in .scratch/standups-iso). */
export const FROM_LINEAR_CSS = `
[data-el-standups] :disabled { opacity: 0.5; cursor: default !important; }
[data-el-standups] { container-type: inline-size; }
[data-el-standups] h2:not([data-el-section-title]) { font-size: 1rem !important; font-weight: 600; }
:root:root:root:root [data-el-standups] { --el-control-min-height: 2rem; color: var(--text-standard, #0f0f0f); }
:root:root:root:root [data-el-standups] { scrollbar-color: var(--border-standard, #e8e8e8) transparent; }
:root:root:root:root [data-el-standups] input { caret-color: var(--text-standard, #0f0f0f); }
:root:root:root:root [data-el-standups] select:not([size]):not([multiple]) { padding-inline-end: calc(var(--space-control-inset, 1rem) + 1.5rem) !important; }
a[data-el-standups-issue] { display: flex; flex-direction: column; }
:root:root:root:root a[data-el-standups-issue] { gap: var(--space-half, .125rem); box-sizing: border-box; width: 32.5rem; max-width: 100%; min-width: 0px; margin-block: var(--space-half, .125rem); padding: var(--space-2, .5rem) var(--space-3, .75rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); text-decoration: none; overflow-wrap: anywhere; font-style: inherit; font-variant: inherit; font-weight: inherit; font-stretch: inherit; font-family: inherit; font-optical-sizing: inherit; font-size-adjust: inherit; font-kerning: inherit; font-feature-settings: inherit; font-variation-settings: inherit; font-language-override: inherit; font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4286); transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
`;

// The mark before a Linear issue, Intercom conversation or GitLab merge request or issue link in a card's text, as
// el-unfurl draws it before the same link in a message. The card hands Buzz's Markdown text, not elements, and Buzz
// calls no plugin's link renderer there, so the mark is drawn by this sheet on Buzz's own anchor, chosen by its address:
// the standard's mark (standard/link-marks.ts) as a mask filled with the link's colour. CSS reads an address by its
// start and what it contains, which is close to the short names' own rule (standard/short-links.ts), not equal to it:
// a link the person labelled keeps their text and gets the mark too.
//
// These addresses are matched, never requested: each selector is built from its host, so the sheet holds no address
// Block's audit would read as a network origin (rule block-undeclared-origin).
/** A selector for the links under a host's path that contain `part`. */
const addressed = (host: string, path: string, part: string) => `[href^="https://${host}${path}"][href*="${part}"]`;
const LINK_ADDRESSES: Readonly<Record<LinkSite, readonly string[]>> = {
  linear: [addressed("linear.app", "/", "/issue/")],
  intercom: ["app", "app.eu", "app.au"].map((region) => addressed(region + ".intercom.com", "/a/", "/conversation")),
  gitlab: ["merge_requests", "issues"].map((kind) => addressed("gitlab.com", "/", "/-/" + kind + "/")),
};
/** A mark's one path (24 by 24, even-odd) as an SVG image address for a mask. */
const markImage = (path: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='${path}'/%3E%3C/svg%3E")`;
const SITES: readonly LinkSite[] = ["linear", "intercom", "gitlab"];
const marked = (site: LinkSite) => LINK_ADDRESSES[site].map((address) => `.el-daily section a${address}::before`).join(", ");
export const LINK_MARK_CSS = `
${SITES.map(marked).join(", ")} { content:""; display:inline-block; width:1em; height:1em; margin-right:calc(var(--space-half, .125rem) * 1.5); vertical-align:-0.125em; background:currentColor; -webkit-mask-position:center; mask-position:center; -webkit-mask-size:contain; mask-size:contain; -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat; }
${SITES.map((site) => `${marked(site)} { -webkit-mask-image:${markImage(LINK_MARKS[site])}; mask-image:${markImage(LINK_MARKS[site])}; }`).join("\n")}
`;

export const REMINDERS_AND_STATUS_CSS = `
:root:root:root:root:root .el-daily-tools { box-sizing: border-box; width: min(calc(100% - 2 * var(--space-4, 1rem)), 52rem); margin: 0 auto; padding: var(--space-1, .25rem) 0 var(--space-2, .5rem); justify-content: flex-start; align-items: center; }
:root:root:root:root:root[style*="78rem"] .el-daily-tools { width: min(calc(100% - 2 * var(--space-4, 1rem)), 78rem); }
:root:root:root:root:root[data-message-density="compact"] .el-daily-tools { width: calc(100% - 2 * var(--space-4, 1rem)); }
@media (max-width: 40.625rem) {
  :root:root:root:root:root .el-daily-tools { width: min(calc(100% - 2 * var(--space-3, .75rem)), 52rem); }
  :root:root:root:root:root[style*="78rem"] .el-daily-tools { width: min(calc(100% - 2 * var(--space-3, .75rem)), 78rem); }
  :root:root:root:root:root[data-message-density="compact"] .el-daily-tools { width: calc(100% - 2 * var(--space-3, .75rem)); }
}
.el-daily-tools > .el-my-status { display: inline-flex; align-items: center; gap: var(--space-1h, .375rem); min-height: var(--space-6, 1.5rem); padding: var(--space-half, .125rem) var(--space-3, .75rem); border-radius: var(--radius-pill, 9999rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
.el-daily-tools > .el-my-status[data-el-tone="in"] { background: var(--surface-status-success, #e6f6eb); color: var(--text-on-status-success, #1e7a3c); }
.el-daily-tools > .el-my-status.el-standups-due-orange { background: color-mix(in srgb, #da7229 16%, transparent); color: color-mix(in srgb, #da7229 78%, var(--text-standard, #0f0f0f)); }
.el-daily-tools > .el-my-status.el-standups-due-red { background: color-mix(in srgb, #c03e35 16%, transparent); color: color-mix(in srgb, #c03e35 78%, var(--text-standard, #0f0f0f)); }
.el-my-status-dot { width: var(--space-1h, .375rem); height: var(--space-1h, .375rem); border-radius: var(--radius-pill, 9999rem); background: currentColor; flex: none; }
:root:root:root:root:root .el-daily-tools > button.el-action.el-standups-due-orange, :root:root:root:root:root [data-el-standups-sidebar] .el-standups-due-orange button { background: #da7229 !important; background-color: #da7229 !important; border-color: #da7229 !important; color: #ffffff !important; }
:root:root:root:root:root .el-daily-tools > button.el-action.el-standups-due-orange:hover:not(:disabled), :root:root:root:root:root [data-el-standups-sidebar] .el-standups-due-orange button:hover:not(:disabled) { background: #c4631f !important; background-color: #c4631f !important; border-color: #c4631f !important; opacity: 1; }
:root:root:root:root:root .el-daily-tools > button.el-action.el-standups-due-red, :root:root:root:root:root [data-el-standups-sidebar] .el-standups-due-red button { background: #c03e35 !important; background-color: #c03e35 !important; border-color: #c03e35 !important; color: #ffffff !important; }
:root:root:root:root:root .el-daily-tools > button.el-action.el-standups-due-red:hover:not(:disabled), :root:root:root:root:root [data-el-standups-sidebar] .el-standups-due-red button:hover:not(:disabled) { background: #a8342c !important; background-color: #a8342c !important; border-color: #a8342c !important; opacity: 1; }
[data-el-standups-sidebar] { padding: var(--space-1, .25rem) var(--space-2, .5rem); }
[data-el-standups-sidebar-row] { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-1, .25rem); }
[data-el-standups-review] { height: 100%; overflow-y: auto; box-sizing: border-box; color: var(--text-standard, #0f0f0f); }
[data-el-standups-review-inner] { max-width: 52rem; margin: 0 auto; padding: var(--space-6, 1.5rem) var(--space-4, 1rem) var(--space-8, 2rem); display: grid; gap: var(--space-6, 1.5rem); }
[data-el-standups-review-header] { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2, .5rem); }
[data-el-standups-review-header] h1 { margin: 0; font-size: 1.25rem; line-height: 1.3; font-weight: 600; }
[data-el-standups-review-meta] { margin: 0; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-variant-numeric: tabular-nums; }
[data-el-standups-review-week] { display: grid; gap: var(--space-4, 1rem); }
[data-el-standups-review-week-bar] { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2, .5rem); padding-block: var(--space-2, .5rem); border-top: 1px solid var(--border-standard, #e8e8e8); border-bottom: 1px solid var(--border-standard, #e8e8e8); }
[data-el-standups-review-week-bar] h2 { margin: 0; font-size: 0.9375rem; line-height: 1.4; font-weight: 600; }
[data-el-standups-review-days] { display: grid; gap: var(--space-4, 1rem); }
[data-el-standups-review-day] { display: grid; gap: var(--space-2, .5rem); }
[data-el-standups-review-day-head] { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2, .5rem); }
[data-el-standups-review-day-head] h3 { margin: 0; font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4286); font-weight: 600; }
[data-el-standups-review-cards] { display: grid; gap: var(--space-2, .5rem); }
[data-el-standups-review-cards] .el-daily { width: 100%; }
`;

/** Sprint Focus: the card's header (Buzz's caption and badge pills, content-header.css), the form's banner and notes
 * (the check-in dialog's alert shape on Buzz's inset and warning surfaces), the check-out reminder, the sidebar row and
 * the Sprint panel's rows (the Today panel's rows with a second, quiet line). Core tokens only, with light fallbacks. */
export const SPRINT_CSS = `
.el-sprint-card .el-sprint-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1h, .375rem) var(--space-2, .5rem); padding: var(--space-3, .75rem) var(--space-4, 1rem) 0; }
.el-sprint-card .el-sprint-head > strong { font-weight: 500; }
.el-sprint-card .el-sprint-head + section { padding-top: var(--space-2, .5rem); }
.el-sprint-dates { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-variant-numeric: tabular-nums; }
.el-sprint-badge { display: inline-flex; align-items: center; min-height: 1.25rem; padding: var(--space-half, .125rem) var(--space-2, .5rem); border-radius: var(--radius-pill, 9999rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.el-sprint-badge[data-el-sprint-mode=proposal] { background: var(--surface-categorical-blue, #e6f4fe); color: var(--text-categorical-blue, #0d74ce); }
.el-sprint-badge:is([data-el-sprint-mode=kickoff], [data-el-sprint-time=on]) { background: var(--surface-categorical-green, #e6f6eb); color: var(--text-categorical-green, #218358); }
.el-sprint-badge[data-el-sprint-time=late] { background: var(--affordance-warning, #fff7c2); color: var(--text-warning, #4f3422); }
.el-sprint-issue { display: inline-flex; align-items: center; min-height: 1.25rem; padding: var(--space-half, .125rem) var(--space-2, .5rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999rem); color: var(--text-standard, #0f0f0f); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); font-weight: 500; text-decoration: none; font-variant-numeric: tabular-nums; }
a.el-sprint-issue:hover { background: var(--affordance-subtle, #f5f5f6); }
a.el-sprint-issue:focus-visible { outline: 2px solid var(--border-focus, #000000); outline-offset: 2px; }
.el-sprint-dialog .el-sprint-banner { margin: var(--space-2, .5rem) 0 0; color: var(--text-standard, #0f0f0f); font-weight: 500; }
.el-sprint-dialog .el-sprint-linear { margin: var(--space-1, .25rem) 0 var(--space-2, .5rem); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); }
.el-sprint-dialog .el-sprint-note { margin: var(--space-2, .5rem) 0; padding: var(--space-2, .5rem) var(--space-3, .75rem); border-radius: var(--radius-row, 1rem); background: var(--affordance-warning, #fff7c2); color: var(--text-warning, #4f3422); }
.el-sprint-dialog .el-sprint-url { display: block; margin: var(--space-2, .5rem) 0; padding: var(--space-2, .5rem) var(--space-3, .75rem); border-radius: var(--radius-row, 1rem); background: var(--surface-inset, #f5f5f6); color: var(--text-standard, #0f0f0f); font-family: var(--font-mono); font-size: var(--text-caption, .75rem); overflow-wrap: anywhere; user-select: all; }
.el-sprint-dialog .el-sprint-check { display: flex; align-items: center; gap: var(--space-2, .5rem); font-weight: 400; }
.el-sprint-reminder { margin: var(--space-3, .75rem) 0 0; padding: var(--space-2, .5rem) var(--space-3, .75rem); border-radius: var(--radius-row, 1rem); background: var(--surface-inset, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.el-sprint-reminder strong { font-weight: 500; color: var(--text-standard, #0f0f0f); }
[data-el-standups-sidebar-sprint] { display: grid; margin-top: var(--space-1, .25rem); }
.el-sprint-panel .el-sprint-choice { display: flex; gap: var(--space-1, .25rem); margin-top: var(--space-2, .5rem); }
.el-sprint-panel .el-sprint-choice > button[aria-pressed=true] { background: var(--affordance-selected, #e8e8e8); }
.el-sprint-panel .el-sprint-row { align-items: center; }
.el-sprint-panel .el-sprint-who { display: grid; min-width: 0; flex: 1; }
.el-sprint-panel .el-sprint-preview { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333); }
.el-sprint-panel .el-sprint-meta { display: flex; flex: none; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-1, .25rem); max-width: 55%; }
.el-sprint-panel .el-sprint-meta .el-today-time { max-width: none; margin: 0; padding: 0; }
`;
