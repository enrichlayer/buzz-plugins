// The record store: X posts in local storage, their images in the Cache API under one budget.
import { MAX_IMAGE_CACHE_BYTES, MAX_POST_AGE_MS, MAX_STORE_CHARS, MAX_STORED_POSTS, POST_STORE_KEY, REFRESH_AFTER_MS } from "./constants";
import { isObject } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import { cachedFields, storedRecord } from "./stored";
import type { CachedImage, ImageItem, ImageOwner, PostEntry, RecordStore, StoreOptions, StoreRecord } from "./types";

/** The images a stored record keeps in the Cache API: a post's media. */
function recordImages(record: StoreRecord | undefined): ImageItem[] {
  return record?.media ?? [];
}

/** Forgets that `item` is in the image cache: its card reads it again when next shown. */
function forgetCached(item: ImageItem): void {
  delete item.bytes;
  delete item.viewedAt;
}

/** Whether a record counts `item` as being in the image cache. */
function isCached(item: ImageItem): item is CachedImage {
  return !!item.bytes;
}

/** What one kind of record store is made of, beyond StoreOptions. */
interface RecordStoreOptions<R extends StoreRecord> extends StoreOptions {
  storeKey: string;
  validKey: (key: string) => boolean;
  readRecord: (value: unknown, key: string) => R | null;
}

/** One image across every store sharing the cache, while the cap is enforced. */
type ImageCount = { bytes: number; viewedAt: number };

/**
 * Records in memory, least recently used first, mirrored to local storage under `storeKey`.
 * Images live in the Cache API under their URL, and only while a stored record shows them: an image no
 * record owns (here or in a store in `peers`, which share the cache) is deleted as soon as that is known,
 * and `reconcile` removes leftovers once per start. `validKey` and `readRecord` decide what storage may return.
 */
function createRecordStore<R extends StoreRecord>({
  storage, imageCache, now, storeKey, validKey, readRecord, peers = [],
}: RecordStoreOptions<R>): RecordStore<R> {
  const maxAgeMs = MAX_POST_AGE_MS, maxRecords = MAX_STORED_POSTS, maxStoreChars = MAX_STORE_CHARS;
  const posts = new Map<string, R>();
  try {
    // `storage ?? null`: with no storage nothing is read, never the window's.
    const saved = readStoredJson(storeKey, storage ?? null);
    if (isObject(saved) && saved.v === 1 && Array.isArray(saved.posts)) {
      for (const pair of saved.posts.slice(-maxRecords)) {
        if (!Array.isArray(pair) || typeof pair[0] !== "string" || !validKey(pair[0])) continue;
        const record = readRecord(pair[1], pair[0]);
        // Records not checked for a month leave, so a post deleted on X does not stay on this device.
        if (record && now() - record.checkedAt <= maxAgeMs) posts.set(pair[0], record);
      }
    }
  } catch {
    // Missing, corrupt or unreadable storage starts empty.
  }
  let saving = false;
  /** Image URLs the last successful save wrote down: the only images a restart can still own. */
  let persisted = new Set(imageUrls());
  /** False once local storage cannot hold the store: images are then not cached for this session. */
  let imagesPersist = !!storage && !!imageCache;

  /** Every image the stored records show, record by record: an image two records show comes once for each. */
  function* storedImages(): Generator<ImageItem> {
    for (const record of posts.values()) yield* recordImages(record);
  }
  function imageUrls(): string[] {
    return Array.from(storedImages(), item => item.src);
  }
  function ownsImage(src: string): boolean {
    for (const item of storedImages()) if (item.src === src) return true;
    return false;
  }
  function owned(src: string): boolean {
    return ownsImage(src) || peers.some(peer => peer.ownsImage(src));
  }
  function drop(src: string): void {
    imageCache?.delete(src).catch(() => {});
  }
  /** Every store sharing the image cache: `peers` when given (this store among them), else this one. */
  function stores(): ImageOwner[] {
    return peers.length ? peers : [self];
  }
  /**
   * Holds MAX_IMAGE_CACHE_BYTES across every store sharing the cache: while the images they record (each URL
   * counted once) are over it, the least recently viewed leaves the cache, and every record showing it forgets
   * its size, so the card downloads it again when next shown. The records themselves stay.
   */
  function enforceImageCap(): void {
    for (;;) {
      const sizes = new Map<string, ImageCount>();
      for (const store of stores()) {
        for (const item of store.cachedImages()) {
          const seen = sizes.get(item.src);
          sizes.set(item.src, { bytes: item.bytes, viewedAt: Math.max(seen?.viewedAt ?? 0, item.viewedAt ?? 0) });
        }
      }
      let total = 0;
      let oldest: (ImageCount & { src: string }) | null = null;
      for (const [src, entry] of sizes) {
        total += entry.bytes;
        if (!oldest || entry.viewedAt < oldest.viewedAt) oldest = { src, ...entry };
      }
      if (total <= MAX_IMAGE_CACHE_BYTES || !oldest) return;
      for (const store of stores()) store.uncache(oldest.src);
      drop(oldest.src);
    }
  }
  function forget(id: string): void {
    const record = posts.get(id);
    posts.delete(id);
    for (const item of recordImages(record)) if (item.bytes && !owned(item.src)) drop(item.src);
  }
  /** The least recently used record, or null in an empty store. */
  function leastRecent(): string | null {
    const first = posts.keys().next();
    return first.done ? null : first.value;
  }
  function enforceCaps(): void {
    while (posts.size > maxRecords) {
      const first = leastRecent();
      if (first === null) break;
      forget(first);
    }
    enforceImageCap();
  }
  /** Local storage is full or refusing: keep every post in memory, and drop the images a restart could not own. */
  function stopCachingImages(): void {
    imagesPersist = false;
    for (const item of storedImages()) {
      if (item.bytes && !persisted.has(item.src)) {
        forgetCached(item);
        drop(item.src);
      }
    }
  }
  function save(): void {
    saving = false;
    enforceCaps();
    if (!storage) return;
    for (;;) {
      const value = JSON.stringify({ v: 1, posts: [...posts] });
      const first = leastRecent();
      if (value.length > maxStoreChars && first !== null) {
        forget(first);
        continue;
      }
      if (writeStored(storeKey, value, storage)) persisted = new Set(imageUrls());
      else stopCachingImages();
      return;
    }
  }
  function scheduleSave(): void {
    if (saving) return;
    saving = true;
    Promise.resolve().then(save);
  }
  const self: RecordStore<R> = {
    posts,
    ownsImage,
    enforceImageCap,
    /** The image items this store records as cached, with their sizes. */
    *cachedImages() {
      for (const item of storedImages()) if (isCached(item)) yield item;
    },
    /** Forgets that `src` is cached; the records keep showing it and read it again when next shown. */
    uncache(src) {
      let changed = false;
      for (const item of storedImages()) {
        if (item.src === src && item.bytes) {
          forgetCached(item);
          changed = true;
        }
      }
      if (changed) scheduleSave();
    },
    /** The stored record, marked most recently used. The new order is written with the next change. */
    get(id) {
      const record = posts.get(id);
      if (!record) return undefined;
      posts.delete(id);
      posts.set(id, record);
      return record;
    },
    set(id, record) {
      const previous = posts.get(id);
      // Keep cached image sizes for images the refreshed record still shows.
      for (const item of recordImages(record)) {
        const old = recordImages(previous).find(candidate => candidate.src === item.src);
        if (old?.bytes && !item.bytes) Object.assign(item, cachedFields(old));
      }
      posts.delete(id);
      posts.set(id, record);
      for (const item of recordImages(previous)) if (item.bytes && !owned(item.src)) drop(item.src);
      enforceCaps();
      scheduleSave();
    },
    /** Whether new image bytes may go into the Cache API. */
    cachesImages() {
      return imagesPersist;
    },
    /**
     * Records that `src` is in the image cache with `bytes` bytes and was viewed now (every card that shows a
     * cached image calls this), or deletes it when no stored record shows it.
     */
    imageStored(src, bytes) {
      if (!imagesPersist || !owned(src)) {
        drop(src);
        return;
      }
      for (const item of storedImages()) if (item.src === src) Object.assign(item, { bytes, viewedAt: now() });
      enforceCaps();
      scheduleSave();
    },
    /** Deletes every cached image no stored post shows. */
    async reconcile() {
      if (!imageCache?.keys) return;
      for (const src of await imageCache.keys()) if (!imagesPersist || !owned(src)) drop(src);
    },
    stale(record) {
      const age = now() - record.checkedAt;
      return age >= REFRESH_AFTER_MS || age < 0;
    },
    save,
  };
  return self;
}

/** Posts by ID. Their images live in the Cache API under their pbs.twimg.com URL. */
export function createPostStore({ storage, imageCache, now, peers }: StoreOptions): RecordStore<PostEntry> {
  return createRecordStore({
    storage, imageCache, now, peers, storeKey: POST_STORE_KEY,
    validKey: key => /^[1-9]\d{0,19}$/.test(key),
    readRecord: storedRecord,
  });
}
