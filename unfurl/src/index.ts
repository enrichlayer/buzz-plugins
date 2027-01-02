// el-unfurl for Buzz: how links read in a message, for the sites Buzz does not cover itself. An X post's card shows
// its text and images (X's oEmbed answer and embed widget, through host.request and host.requestBytes). Every other
// public page's card is Buzz's own (its bundled Link previews), except a YouTube video's, which Buzz only labels inline
// and el-unfurl draws at one fixed size in Buzz's preview rail. Posts are remembered in local storage and their
// images, downscaled, in the Cache API, so a card seen before paints in its first frame. A person can make channels quiet (no cards while that channel is
// open, the team default from EL Hub applying where they have not chosen), and Linear issue, Intercom conversation
// and GitLab merge request and issue links read as short names in every message.

export {
  POST_STORE_KEY, MAX_STORED_POSTS, MAX_STORE_CHARS, MAX_IMAGE_CACHE_BYTES, REFRESH_AFTER_MS, MAX_POST_AGE_MS,
  MAX_IMAGE_PIXELS, IMAGE_SIDE, ANIMATED_KEEP_BYTES,
} from "./constants";
export {
  QUIET_STORE_KEY, MAX_QUIET_CHOICES, MAX_QUIET_COMMUNITIES, MAX_QUIET_STORE_CHARS, TEAM_DEFAULTS_KEY, TEAM_DEFAULTS_EVENT,
} from "./constants";
export { LINK_MARKS } from "./standard/link-marks";
export { shortLinkName } from "./short-links";
export { readQuietChoices, readTeamQuietChannels } from "./quiet";
export { HIDDEN_STORE_KEY, MAX_HIDDEN_CARDS } from "./constants";
export { readHiddenCards } from "./hidden";
export { publicUrl } from "./links";
export { youtubeId, fetchVideoTitle, videoThumbnail } from "./youtube";
export { createBrokerClient, matchesBrokerHost, normalizeHostPattern } from "./broker";
export { imageFits, imageSize, animatedImage, downscaleImage } from "./images";
export { createPostStore } from "./store";
export { openImageCache } from "./image-cache";
export { apply } from "./apply";

// navigation, relay and settingsCards are core services Buzz provides at start on every version unfurl runs on
// (src/app/services.ts at v1.0.11 and v1.0.12-preview.5), so injecting them never holds activation back.
export const inject = ["react", "conversation", "host", "navigation", "relay", "settingsCards"];
