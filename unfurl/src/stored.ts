// Records read back from local storage, which anything may have written: each keeps only what its card shows,
// every field checked again, and anything else in storage is dropped.
import { knownSize } from "./images";
import { publicUrl } from "./links";
import { cleanText } from "./pages";
import { isFiniteNumber, isInteger, isObject } from "./standard/json";
import type { CachedFields, ImageBox, ImageItem, MediaItem, PageEntry, PostEntry, SiteIconEntry } from "./types";
import { mediaSrc } from "./x";

/** A stored image's cache fields: its byte size and when a card last showed it (ms), or none. */
export function cachedFields(item: ImageItem | { readonly [key: string]: unknown }): CachedFields {
  const bytes = item.bytes;
  const viewedAt = item.viewedAt;
  if (!isInteger(bytes) || bytes <= 0) return {};
  return { bytes, ...(isFiniteNumber(viewedAt) ? { viewedAt } : {}) };
}

/** A stored icon (`{ src }` and its cache fields) with its URL checked again, or null. */
function storedIcon(value: unknown): ImageItem | null {
  if (!isObject(value)) return null;
  const src = value.src;
  if (typeof src !== "string" || publicUrl(src)?.href !== src) return null;
  return { src, ...cachedFields(value) };
}

/** Keeps only what the card shows; anything else in storage is dropped. */
export function storedRecord(value: unknown): PostEntry | null {
  if (!isObject(value)) return null;
  const checkedAt = value.checkedAt;
  if (!isFiniteNumber(checkedAt)) return null;
  if (value.missing === true) return { missing: true, checkedAt };
  const { author, handle, text, media: items } = value;
  if (typeof author !== "string" || !author || author.length > 200 ||
      typeof handle !== "string" || !/^(?:@\w{1,15})?$/.test(handle) ||
      typeof text !== "string" || !text || text.length > 4000 ||
      !Array.isArray(items) || items.length > 4) return null;
  const media: MediaItem[] = [];
  for (const item of items) {
    if (!isObject(item)) return null;
    const { src, alt, video } = item;
    if (typeof src !== "string" || mediaSrc(src) !== src || typeof alt !== "string" || alt.length > 1000 ||
        typeof video !== "boolean") return null;
    const box: ImageBox = knownSize(item.width, item.height) ?? {};
    media.push({ src, alt, video,
      ...box, ...cachedFields(item) });
  }
  return { author, handle, text, media, checkedAt };
}

/** Keeps only what a page card shows, with every URL checked again; anything else in storage is dropped. */
export function storedPage(value: unknown, key: string): PageEntry | null {
  if (!isObject(value) || value.url !== key) return null;
  const checkedAt = value.checkedAt;
  if (!isFiniteNumber(checkedAt)) return null;
  if (value.missing === true) return { url: key, missing: true, checkedAt };
  const text = (field: unknown, max: number): field is string =>
    typeof field === "string" && field.length <= max && cleanText(field, max) === field;
  const { title, description, siteName, video, media: items } = value;
  if (!text(title, 300) || !title || !text(description, 600) || !text(siteName, 100) ||
      typeof video !== "boolean" || !Array.isArray(items) || items.length > 1) return null;
  const media: MediaItem[] = [];
  for (const item of items) {
    if (!isObject(item)) return null;
    const src = item.src;
    if (typeof src !== "string" || publicUrl(src)?.href !== src) return null;
    const box: ImageBox = knownSize(item.width, item.height) ?? {};
    media.push({ src, alt: "", video, ...box, ...cachedFields(item) });
  }
  const savedIcon = value.icon;
  let icon: ImageItem | null = null;
  if (savedIcon !== undefined) {
    icon = storedIcon(savedIcon);
    if (!icon) return null;
  }
  return { url: key, title, description, siteName,
    video, media, ...(icon ? { icon } : {}), checkedAt };
}

/** Keeps a remembered site icon (or that the site has none), with its URL checked again. */
export function storedSiteIcon(value: unknown, key: string): SiteIconEntry | null {
  if (!isObject(value) || value.url !== key) return null;
  const checkedAt = value.checkedAt;
  if (!isFiniteNumber(checkedAt)) return null;
  if (value.missing === true) return { url: key, missing: true, checkedAt };
  const icon = storedIcon(value.icon);
  if (!icon) return null;
  return { url: key, icon, checkedAt };
}
