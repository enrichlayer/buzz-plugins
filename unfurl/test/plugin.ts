// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const {
  POST_STORE_KEY,
  MAX_STORED_POSTS,
  MAX_STORE_CHARS,
  MAX_IMAGE_CACHE_BYTES,
  REFRESH_AFTER_MS,
  MAX_POST_AGE_MS,
  MAX_IMAGE_PIXELS,
  IMAGE_SIDE,
  ANIMATED_KEEP_BYTES,
  QUIET_STORE_KEY,
  MAX_QUIET_CHOICES,
  MAX_QUIET_COMMUNITIES,
  MAX_QUIET_STORE_CHARS,
  TEAM_DEFAULTS_KEY,
  TEAM_DEFAULTS_EVENT,
  LINK_MARKS,
  shortLinkName,
  readQuietChoices,
  readTeamQuietChannels,
  HIDDEN_STORE_KEY,
  MAX_HIDDEN_CARDS,
  readHiddenCards,
  publicUrl,
  youtubeId,
  fetchVideoTitle,
  videoThumbnail,
  createBrokerClient,
  matchesBrokerHost,
  normalizeHostPattern,
  imageFits,
  imageSize,
  animatedImage,
  downscaleImage,
  createPostStore,
  openImageCache,
  apply,
  inject,
  VERSION,
} = plugin;
