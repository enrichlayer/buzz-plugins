// Storage keys, caps and timings. The image-cache values (MAX_IMAGE_CACHE_BYTES, IMAGE_CACHE_NAME) are written exactly as before: the Cache API and local storage already hold data under them.

/** Resolved posts persist in the app's local storage, least recently used first. */
export const POST_STORE_KEY = "enrichlayer.unfurl.posts.v1";
export const MAX_STORED_POSTS = 200;
/** JSON characters for the whole store, so it stays far below the origin's quota. */
export const MAX_STORE_CHARS = 100_000;
/**
 * Image bytes kept in the Cache API, X media, counted with the
 * downscaled sizes. Past it, the least recently viewed images leave the cache first; their records stay.
 */
export const MAX_IMAGE_CACHE_BYTES = 100 * 1024 * 1024;
export const IMAGE_CACHE_NAME = "enrichlayer.unfurl.media.v1";
export const IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
export const MAX_IMAGE_BYTES = 1024 * 1024;
/** A stored post is fetched again at most once a day. */
export const REFRESH_AFTER_MS = 24 * 60 * 60_000;
/** A stored post not checked for this long is dropped when Buzz starts. */
export const MAX_POST_AGE_MS = 30 * 24 * 60 * 60_000;
/** A failed first fetch is retried after this long, in memory only. */
export const FAILURE_RETRY_MS = 30_000;
export const MAX_REDIRECTS = 4;
export const MAX_URL = 2048;
/** Decoded-size limits: an image whose header names more pixels, or no size at all, is never shown. */
export const MAX_IMAGE_PIXELS = 16_000_000;

/** Longest side, in pixels, of the copy kept for an X photo. Never upscaled. */
export const IMAGE_SIDE = 1000;
/** An animated image under this many bytes is kept as it is, since a resized copy would lose the animation. */
export const ANIMATED_KEEP_BYTES = 1024 * 1024;
export const ENCODE_QUALITY = 0.82;
/**
 * The channels a person chose for link preview cards, per community (Buzz's `origin:viewer` partition): quiet or
 * not, by channel id. At most MAX_QUIET_CHOICES channels per community and MAX_QUIET_COMMUNITIES communities, the
 * least recently changed leaving first, in at most MAX_QUIET_STORE_CHARS JSON characters.
 */
export const QUIET_STORE_KEY = "enrichlayer.unfurl.quiet.v1";
export const MAX_QUIET_CHOICES = 200;
export const MAX_QUIET_COMMUNITIES = 20;
export const MAX_QUIET_STORE_CHARS = 50_000;
/** EL Hub's team defaults (docs/cross-plugin-contract.md): `unfurl.quietChannels` names channels with no cards. */
export const TEAM_DEFAULTS_KEY = "enrichlayer.team-defaults.v1";
/** The same-document event EL Hub dispatches when it writes TEAM_DEFAULTS_KEY (`storage` covers other windows). */
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
/** At most this many team channel names are read, each at most MAX_CHANNEL_NAME characters. */
export const MAX_TEAM_QUIET_CHANNELS = 100;
export const MAX_CHANNEL_NAME = 200;
/** A channel id or community partition longer than this is not stored. */
export const MAX_QUIET_KEY = 512;
/**
 * Cards a person hid for themselves on this device: per community, message and link. At most MAX_HIDDEN_CARDS, the
 * oldest leaving first, in at most MAX_HIDDEN_STORE_CHARS JSON characters.
 */
export const HIDDEN_STORE_KEY = "enrichlayer.unfurl.hidden.v1";
export const MAX_HIDDEN_CARDS = 500;
export const MAX_HIDDEN_STORE_CHARS = 100_000;
