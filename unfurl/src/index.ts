// el-unfurl for Buzz: link preview cards drawn the way Buzz draws its own. An X post's card shows its text and
// images (X's oEmbed answer and embed widget, through host.request and host.requestBytes); any other public https
// page gets a card with its title, description, image and site icon (host.readPage, Buzz 1.0.11 and later), behind
// every other plugin's previews. One-time and signed links get no card, since every viewer's client would fetch
// them. Posts, pages and site icons are remembered in local storage and their images, downscaled, in the Cache API,
// so a card seen before paints in its first frame. A person can make channels quiet (no cards while that channel is
// open, the team default from EL Hub applying where they have not chosen), and Linear issue, Intercom conversation
// and GitLab merge request and issue links read as short names in every message.

export {
  POST_STORE_KEY, MAX_STORED_POSTS, MAX_STORE_CHARS, MAX_IMAGE_CACHE_BYTES, REFRESH_AFTER_MS, MAX_POST_AGE_MS,
  PAGE_STORE_KEY, MISSING_PAGE_REFRESH_MS, MAX_IMAGE_PIXELS, MAX_ICON_PIXELS, SITE_ICON_STORE_KEY, SITE_ICON_REFRESH_MS,
  MAX_SITE_ICONS, MAX_SITE_ICON_BYTES, IMAGE_SIDE, ICON_SIDE, ANIMATED_KEEP_BYTES,
} from "./constants";
export {
  QUIET_STORE_KEY, MAX_QUIET_CHOICES, MAX_QUIET_COMMUNITIES, MAX_QUIET_STORE_CHARS, TEAM_DEFAULTS_KEY, TEAM_DEFAULTS_EVENT,
} from "./constants";
export { BUILT_IN_SITE_ICONS, builtInSiteIconHost } from "./site-icons";
export { LINK_MARKS } from "./standard/link-marks";
export { shortLinkName } from "./short-links";
export { readQuietChoices, readTeamQuietChannels } from "./quiet";
export { HIDDEN_STORE_KEY, MAX_HIDDEN_CARDS } from "./constants";
export { readHiddenCards } from "./hidden";
export { publicUrl, normalisePageUrl, youtubeId, oneTimeLink, previewsPage, siteKey } from "./links";
export { imageFits, imageSize, animatedImage, downscaleImage } from "./images";
export { fetchPage, fetchVideoPage, pageLayout } from "./pages";
export { createPostStore, createPageStore, createSiteIconStore } from "./store";
export { openImageCache } from "./image-cache";
export { apply } from "./apply";

// navigation, relay and settingsCards are core services Buzz provides at start on every version unfurl runs on
// (src/app/services.ts at v1.0.11 and v1.0.12-preview.5), so injecting them never holds activation back.
export const inject = ["react", "conversation", "host", "navigation", "relay", "settingsCards"];
