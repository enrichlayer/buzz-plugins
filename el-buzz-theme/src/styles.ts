// The theme's stylesheet: the palette's tokens and sidebar entry colors, then fixed rules (syntax colors, the
// Settings controls, Enrich Layer geometry), the brand font and the shared component styles, in that order.
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import { THEME_FONT_CSS } from "./font";
import { themeCss } from "./palette";
import { sidebarEntryCss } from "./sidebar";
import type { Appearance } from "./types";

const SYNTAX_CSS = `
[data-el-buzz-syntax] { --el-code-keyword: #9c2560; --el-code-string: #35602e; --el-code-value: #6c419c; --el-code-comment: #666; --el-code-added: #286728; --el-code-removed: #a32d49; }
:root[data-color-mode="dark"] [data-el-buzz-syntax] { --el-code-keyword: #f59ac3; --el-code-string: #b8d5a8; --el-code-value: #c4b0ee; --el-code-comment: #a1a1aa; --el-code-added: #b8d5a8; --el-code-removed: #f59ac3; }
[data-el-buzz-syntax] [data-token="keyword"] { color: var(--el-code-keyword); font-weight: 600; }
[data-el-buzz-syntax] [data-token="string"] { color: var(--el-code-string); }
[data-el-buzz-syntax] [data-token="value"] { color: var(--el-code-value); }
[data-el-buzz-syntax] [data-token="comment"] { color: var(--el-code-comment); font-style: italic; }
[data-el-buzz-syntax] [data-token="added"] { color: var(--el-code-added); }
[data-el-buzz-syntax] [data-token="removed"] { color: var(--el-code-removed); }
`;


// Canonical Enrich Layer geometry: square fields/cards, 8px/4px segments.
export const GEOMETRY_CSS = `
:root[data-el-buzz-theme] { --el-radius-sm:4px; --el-radius-segment:8px; --el-radius-control:0px; --el-radius-card:0px; }
:root[data-el-buzz-theme] :is(.buzz-input,.buzz-textarea) { border-radius:var(--el-radius-control); --radius-control:var(--el-radius-control); --radius-capsule:var(--el-radius-control); }
:root[data-el-buzz-theme] .panel[data-shape="card"] { --radius-card:var(--el-radius-card); }
/* Join the hosted Reviews, Work Details and Task dashboard panels to their dock. The composer
 * and outer workspace have separate surfaces. Hidden sibling tabs keep theirs. */
:root[data-el-buzz-theme] [data-panel-dock] aside > .panel[data-buzz-surface][data-shape="panel"]:has(:is([data-el-review-dock],[data-el-work-dock],.el-work-details[data-el-choice])):not(:has(.panel :is([data-el-review-dock],[data-el-work-dock],.el-work-details[data-el-choice]))) {
  border:0; border-radius:0; box-shadow:none;
}
:root[data-el-buzz-theme] :is([data-el-review],[data-el-linear],[data-el-choice],[data-el-annotation]) :is(input,textarea,select,button),
:root[data-el-buzz-theme] button[data-el-annotation],
:root[data-el-buzz-theme] .el-file-picker summary { border-radius:var(--el-radius-control) !important; }
:root[data-el-buzz-theme] :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) { border-radius:var(--el-radius-segment) !important; }
:root[data-el-buzz-theme] :is([data-segments],.el-segments,.el-choice-options,.el-theme-segments) button { border-radius:var(--el-radius-sm) !important; }
:root[data-el-buzz-theme] :is(.el-review-line-action,.el-drag) { border-radius:var(--el-radius-sm) !important; }
:root[data-el-buzz-theme] [data-el-linear] article,
:root[data-el-buzz-theme] [data-el-annotation][role="dialog"] { border-radius:var(--el-radius-card) !important; }
`;


const SETTINGS_CSS = `
.el-theme-swatch { display:inline-block; inline-size:1em; block-size:1em; border:1px solid var(--border); border-radius:50%; margin-inline-end:.4em; vertical-align:-.12em; }
[data-el-theme-settings] .el-theme-segments { display: inline-flex; flex-wrap:wrap; width: fit-content; max-width: 100%; padding: 2px; gap: 0; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-inset, var(--neutral-2)); }
[data-el-theme-settings] button { min-height: 36px; padding: 0 12px; border: 0; border-radius: 5px; font: inherit; font-size: .875rem; font-weight: 500; color: var(--neutral-11); background: transparent; cursor: pointer; }
[data-el-theme-settings] button[aria-pressed=true] { color: var(--neutral-12); background: var(--neutral-5); }
[data-el-theme-settings] button:hover { color: var(--neutral-12); }
[data-el-theme-settings] button:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px; }
[data-el-theme-settings] p { max-width: 70ch; overflow-wrap:anywhere; }
[data-el-theme-settings] .el-theme-coverage { list-style:none; margin:6px 0; padding:0; line-height:1.55; font-variant-numeric:tabular-nums; }
[data-el-theme-settings] .el-theme-advisory { margin:12px 0 0; }
[data-el-theme-settings] .el-theme-token-list { max-height:16rem; overflow:auto; margin:8px 0 16px; padding:0 0 0 20px; list-style:disc; }
[data-el-theme-settings] .el-theme-token-list li { white-space:normal; overflow-wrap:anywhere; text-overflow:clip; margin:4px 0; }
[data-el-theme-settings] .el-theme-color-list { display:grid; gap:8px; margin:0; padding:0; list-style:none; }
[data-el-theme-settings] .el-theme-color-list li { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; font-size:.875rem; color:var(--neutral-12); }
[data-el-theme-settings] .el-theme-color-list input[type=color] { inline-size:2.25rem; block-size:2.25rem; padding:2px; border:1px solid var(--border); background:transparent; cursor:pointer; }
[data-el-theme-settings] .el-theme-color-list input[type=color]:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
[data-el-theme-settings] .el-theme-color-list .el-theme-note { color:var(--neutral-11); }
[data-el-theme-settings] .el-theme-color-list input[type=color][data-unset] { border-style:dashed; }
[data-el-theme-settings] .el-theme-color-list input[type=color][data-unset]::-webkit-color-swatch { background:transparent !important; border-color:transparent; }
[data-el-theme-settings] .el-theme-color-list input[type=color][data-unset]::-moz-color-swatch { background:transparent !important; border-color:transparent; }
[data-el-theme-settings] .el-theme-link { min-height:auto; padding:0; color:var(--accent-link, var(--accent-11)); text-decoration:underline; background:transparent; }
[data-el-theme-settings] summary { min-height:36px; }
[data-el-theme-settings] summary:focus-visible { outline:2px solid var(--border-focus); outline-offset:2px; }
@media (pointer:coarse) { [data-el-theme-settings] :is(button,summary) { min-height:44px; } }
`;


/** The whole stylesheet for a palette choice and saved appearance. */
export function themeStylesheet(accent: string, appearance: Appearance): string {
  return themeCss(accent, appearance.colors) + sidebarEntryCss(appearance.entries) +
    SYNTAX_CSS + SETTINGS_CSS + GEOMETRY_CSS + THEME_FONT_CSS + BUZZ_COMPONENT_CSS;
}
