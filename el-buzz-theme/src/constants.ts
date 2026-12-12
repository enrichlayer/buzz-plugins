// Names the theme writes into Buzz's document and this device's storage, and the Appearance page's identity.

// The Appearance page: reachable via Buzz search and deep links (not primary, so it does not permanently
// occupy a row in Buzz's left-sidebar Plugins card alongside daily tools). Same sliders glyph as the card.
export const APPEARANCE_PAGE_ID = "appearance";
export const APPEARANCE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v6m0 4v6m8-16v2m0 4v10m8-16v10m0 4v2M1 10h6m2-4h6m2 8h6"/></svg>');

export const MARK = "data-el-buzz-theme";
export const STATUS = "data-el-buzz-theme-status";
// How many host color tokens the coverage audit could not classify.
export const UNCLASSIFIED = "data-el-buzz-theme-unclassified";
export const STYLE_ID = "enrichlayer-el-buzz-theme";
// Enrich Layer sage or "buzz"; absent or anything else means Enrich Layer. Device-local.
export const ACCENT_PREFERENCE = "enrichlayer.el-buzz-theme.accent.v1";

// Theme colors and sidebar entry colors, saved per device as one JSON value so
// a single change is a single write. Accent keeps its own key from 1a42673.
export const APPEARANCE_PREFERENCE = "enrichlayer.el-buzz-theme.appearance.v1";
export const MAX_SIDEBAR_ENTRIES = 64;
export const MAX_ENTRY_LABEL = 80;
