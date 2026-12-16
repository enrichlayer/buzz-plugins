// Records read back from local storage, which anything may have written: each keeps only what its card shows,
// every field checked again, and anything else in storage is dropped.
import { knownSize } from "./images";
import { publicUrl } from "./links";
import { isFiniteNumber, isInteger, isObject } from "./standard/json";
import type { CachedFields, ImageBox, ImageItem, MediaItem, PostEntry } from "./types";
import { mediaSrc } from "./x";

/** A stored image's cache fields: its byte size and when a card last showed it (ms), or none. */
export function cachedFields(item: ImageItem | { readonly [key: string]: unknown }): CachedFields {
  const bytes = item.bytes;
  const viewedAt = item.viewedAt;
  if (!isInteger(bytes) || bytes <= 0) return {};
  return { bytes, ...(isFiniteNumber(viewedAt) ? { viewedAt } : {}) };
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
