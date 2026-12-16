// Every value comes from Buzz's own tokens (block/buzz-app src/shared/design-system/styles/tokens.css)
// and its conversation cards: the host's link-preview card (LinkPreviews.module.css .setup), the
// forwarded-message card (ForwardedMessage.module.css .card) and image attachments
// (Messages.module.css .attachmentImage, .mediaGridBadge). Fallbacks are Buzz's light values.
// No data-el-* attribute appears here, so the square Enrich Layer page styles never match.
export const CARD_CSS = `
.el-unfurl-card {
  display: flex; flex-direction: column; box-sizing: border-box;
  width: 24.375rem; max-width: 100%; min-width: 0; max-height: 27rem; overflow: hidden;
  margin-top: var(--space-1, .25rem); /* on top of Buzz's own --space-half above the previews */
  border: 1px solid var(--border-standard, #e8e8e8);
  border-radius: var(--radius-container, 1rem);
  background: var(--affordance-subtle, #f5f5f6);
  color: var(--text-standard, #0f0f0f);
  font: inherit; font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333);
  text-align: start; text-decoration: none; cursor: pointer;
  transition: background-color var(--duration-state, 150ms) var(--ease-state, ease),
    max-height var(--duration-settle, 220ms) var(--ease-settle, ease), opacity var(--duration-settle, 220ms) var(--ease-settle, ease);
}
.el-unfurl-card:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); text-decoration: none; }
.el-unfurl-card:focus { outline: none; }
.el-unfurl-card:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
.el-unfurl-card[data-state="collapsing"] { max-height: 0; opacity: 0; border-width: 0; }
.el-unfurl-body { display: flex; flex-direction: column; gap: var(--space-half, .125rem); min-width: 0; padding: var(--space-2, .5rem) var(--space-2h, .625rem); }
.el-unfurl-source {
  display: flex; align-items: center; gap: var(--space-1, .25rem); color: var(--text-subtle, #525252);
  font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333);
}
.el-unfurl-source svg { width: .75rem; height: .75rem; flex: none; fill: currentColor; }
.el-unfurl-byline { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.el-unfurl-author { font-weight: var(--type-weight-semibold, 600); }
.el-unfurl-handle { color: var(--text-subtle, #525252); }
.el-unfurl-text {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4;
  overflow: hidden; white-space: pre-wrap; overflow-wrap: anywhere;
}
.el-unfurl-line {
  display: block; height: calc(var(--text-body-sm--line-height, 1.4285714285714286) * 1em);
  background: linear-gradient(var(--border-standard, #e8e8e8), var(--border-standard, #e8e8e8)) left center / 100% .625rem no-repeat;
  animation: el-unfurl-pulse 1.6s var(--ease-state, ease) infinite;
}
@keyframes el-unfurl-pulse { 50% { opacity: .5; } }
.el-unfurl-media { display: grid; gap: 1px; border-top: 1px solid var(--border-standard, #e8e8e8); background: var(--border-standard, #e8e8e8); }
.el-unfurl-frame {
  /* Anything taller than this is cropped around its centre, so a card never dominates the conversation. */
  position: relative; display: block; width: 100%; max-height: 11.25rem; overflow: hidden;
  background: var(--surface-inset, #f5f5f6);
}
.el-unfurl-frame img {
  position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; border: 0;
  opacity: 0; transition: opacity var(--duration-settle, 220ms) var(--ease-enter, ease);
}
.el-unfurl-frame img[data-loaded] { opacity: 1; }
.el-unfurl-play {
  position: absolute; inset: 0; margin: auto; display: grid; place-items: center; width: 2.75rem; height: 2.75rem;
  border-radius: 50%; background: var(--bg-media-glass, rgb(0 0 0 / 35%)); color: var(--text-on-media, #fff);
}
/* In Buzz's preview rail the card fills the slot Buzz reserved: the text keeps its lines and the images take the rest. */
.el-unfurl-card[data-rail] { width: 100%; height: 100%; max-height: none; margin: 0; }
.el-unfurl-card[data-rail] > .el-unfurl-body { flex: none; }
.el-unfurl-card[data-rail] > .el-unfurl-media { flex: 1 1 auto; min-height: 0; grid-auto-rows: minmax(0, 1fr); }
.el-unfurl-card[data-rail] > .el-unfurl-media .el-unfurl-frame { height: 100%; max-height: none; aspect-ratio: auto !important; }
.el-unfurl-card[data-rail] .el-unfurl-text { -webkit-line-clamp: 3; }
.el-unfurl-card[data-rail]:not(:has(> .el-unfurl-media)) .el-unfurl-text { -webkit-line-clamp: 8; }
.el-unfurl-video-frame { flex: 1 1 auto; min-height: 0; max-height: none; }
.el-unfurl-video:not([data-rail]) .el-unfurl-video-frame { flex: none; aspect-ratio: 16 / 9; }
.el-unfurl-video-caption {
  flex: none; display: block; box-sizing: content-box; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  height: calc(var(--text-body-sm--line-height, 1.4285714285714286) * 1em); padding: var(--space-2, .5rem);
  font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4285714285714286);
}
.el-unfurl-play svg { width: 1rem; height: 1rem; margin-inline-start: .125rem; fill: currentColor; }
@media (prefers-reduced-motion: reduce) {
  .el-unfurl-card, .el-unfurl-frame img { transition: none; }
  .el-unfurl-line { animation: none; }
}
`;

// The Settings card's rows, modelled on Buzz's settings rows (src/shared/design-system/styles/settings-group.css,
// .buzz-settings-group; components.css, .buzz-preference-row): a bordered group, a divider between rows, the name
// and its hint on the leading side and Buzz's own switch on the trailing side.
export const SETTINGS_CSS = `
.el-unfurl-settings { display: grid; gap: var(--space-4, 1rem); min-width: 0; }
.el-unfurl-settings-intro, .el-unfurl-settings-note {
  margin: 0; color: var(--text-subtle, #525252);
  font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4285714285714286);
}
.el-unfurl-settings-group {
  min-width: 0; overflow-wrap: anywhere; padding: 0 var(--space-4, 1rem);
  border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem);
}
.el-unfurl-settings-row {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center;
  gap: var(--space-4, 1rem); min-width: 0; padding: var(--space-3, .75rem) 0;
}
.el-unfurl-settings-row + .el-unfurl-settings-row { border-top: 1px solid var(--border-standard, #e8e8e8); }
.el-unfurl-settings-text { display: grid; gap: var(--space-half, .125rem); min-width: 0; }
.el-unfurl-settings-name {
  color: var(--text-standard, #0f0f0f); cursor: pointer;
  font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4285714285714286);
}
.el-unfurl-settings-hint {
  color: var(--text-subtle, #525252);
  font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333333333333333);
}
`;

// A short link's text (short-links.ts) in Buzz's own inline link (InlineReference.module.css .link, .icon, .lead),
// with core tokens, as Linear's issue links draw it. One unprefixed class on the anchor, so Buzz's message rules for
// links (a bubble's own link colour, no hover fill: Messages.module.css .messageBubble .text a) outrank it as they
// outrank Buzz's own link class.
export const LINK_CSS = `
.el-unfurl-link { padding:var(--space-half, .125rem); margin-inline:calc(-1 * var(--space-half, .125rem)); border-radius:var(--radius-chip, .75rem); color:var(--text-link, #0f0f0f); background:transparent; text-decoration:underline; overflow-wrap:anywhere; box-decoration-break:clone; -webkit-box-decoration-break:clone; }
.el-unfurl-link:hover { background:var(--affordance-link-hover, #f1f1f2); }
.el-unfurl-link:focus-visible { outline:2px solid var(--border-focus, #000); outline-offset:2px; }
.el-unfurl-link .el-unfurl-link-icon { display:inline-block; width:1em; height:1em; margin-right:calc(var(--space-half, .125rem) * 1.5); vertical-align:-0.125em; }
.el-unfurl-link .el-unfurl-link-lead { white-space:nowrap; }
`;

// A card's X (cards.ts withClose): in the card's top trailing corner, beside its link rather than in it, shown while
// the card is hovered or anything in it has keyboard focus. Buzz's own Button draws it where Buzz lends one; the
// plain button below is the fallback for a Buzz without it, sized and coloured like Buzz's quiet icon buttons.
export const CLOSE_CSS = `
.el-unfurl-dismissable { position: relative; display: block; width: fit-content; max-width: 100%; }
.el-unfurl-close {
  position: absolute; top: var(--space-1, .25rem); inset-inline-end: var(--space-1, .25rem);
  display: inline-flex; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6);
  opacity: 0; transition: opacity var(--duration-state, 150ms) var(--easing-state, ease);
}
.el-unfurl-dismissable:hover .el-unfurl-close, .el-unfurl-dismissable:focus-within .el-unfurl-close { opacity: 1; }
.el-unfurl-close-button {
  display: inline-grid; place-items: center; width: 1.75rem; height: 1.75rem; padding: 0; border: 0;
  border-radius: var(--radius-pill, 9999px); background: transparent; color: var(--text-subtle, #525252); cursor: pointer;
}
.el-unfurl-close-button:hover { background: var(--affordance-subtle-hover, #f1f1f2); }
.el-unfurl-close-button:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .el-unfurl-close { transition: none; } }
`;
