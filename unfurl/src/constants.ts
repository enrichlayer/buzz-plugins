// Storage keys, caps and timings. The image-cache values (MAX_IMAGE_CACHE_BYTES, IMAGE_CACHE_NAME, ICON_BYTES,
// MAX_ICON_PIXELS) are written exactly as before: the Cache API and local storage already hold data under them.

/** Resolved posts persist in the app's local storage, least recently used first. */
export const POST_STORE_KEY = "enrichlayer.unfurl.posts.v1";
export const MAX_STORED_POSTS = 200;
/** JSON characters for the whole store, so it stays far below the origin's quota. */
export const MAX_STORE_CHARS = 100_000;
/**
 * Image bytes kept in the Cache API, all stores together (X media, page images and icons), counted with the
 * downscaled sizes. Past it, the least recently viewed images leave the cache first; their records stay.
 */
export const MAX_IMAGE_CACHE_BYTES = 100 * 1024 * 1024;
export const IMAGE_CACHE_NAME = "enrichlayer.unfurl.media.v1";
export const IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 1024 * 1024;
/** A stored post is fetched again at most once a day. */
export const REFRESH_AFTER_MS = 24 * 60 * 60_000;
/** A stored post not checked for this long is dropped when Buzz starts. */
export const MAX_POST_AGE_MS = 30 * 24 * 60 * 60_000;
/** A failed first fetch is retried after this long, in memory only. */
export const FAILURE_RETRY_MS = 30_000;
/** Web pages persist like posts, under their own key and with the same caps. */
export const PAGE_STORE_KEY = "enrichlayer.unfurl.pages.v1";
/** A page that named no title is asked again after this long. */
export const MISSING_PAGE_REFRESH_MS = 60 * 60_000;
export const MAX_REDIRECTS = 4;
export const MAX_URL = 2048;
export const PAGE_IMAGE_BYTES = 2 * 1024 * 1024;
export const ICON_BYTES = 256 * 1024;
/** Decoded-size limits: an image whose header names more pixels, or no size at all, is never shown. */
export const MAX_IMAGE_PIXELS = 16_000_000;
export const MAX_ICON_PIXELS = 1_000_000;
/**
 * Site icons are remembered per host under their own key, shared by every page of the host. They do not age out:
 * a host's icon is checked again at most every SITE_ICON_REFRESH_MS (a host with none, daily), and at most
 * MAX_SITE_ICONS hosts and MAX_SITE_ICON_BYTES of icons are kept, the least recently viewed hosts leaving first.
 */
export const SITE_ICON_STORE_KEY = "enrichlayer.unfurl.icons.v1";
export const SITE_ICON_REFRESH_MS = 30 * 24 * 60 * 60_000;
export const MAX_SITE_ICONS = 500;
export const MAX_SITE_ICON_BYTES = 5 * 1024 * 1024;
/** Standard raster icons tried, in order, when a page names no icon Buzz can read (requestBytes takes no .ico or SVG). */
export const SITE_ICON_PATHS: readonly string[] = ["/apple-touch-icon.png", "/favicon.png"];

/** Longest side, in pixels, of the copy kept for a page image or X photo, and for an icon. Never upscaled. */
export const IMAGE_SIDE = 1000;
export const ICON_SIDE = 128;
/** An animated image under this many bytes is kept as it is, since a resized copy would lose the animation. */
export const ANIMATED_KEEP_BYTES = 1024 * 1024;
export const ENCODE_QUALITY = 0.82;
/** How long a page refresh keeps bytes it could not cache, for the card it serves to take over. */
export const HANDOVER_MS = 2000;
