// What the cards read and fetch, for one apply(): X posts, refreshed at most once a day, and
// image bytes held only while something uses them. Made once per apply(), after the stores; see apply.ts.
import type { Context } from "@buzz/author";
import { FAILURE_RETRY_MS, IMAGE_SIDE, IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, MAX_REDIRECTS } from "./constants";
import { readsBytes, type UnfurlHost } from "./host";
import { settleWithin } from "./image-cache";
import { downscaleImage, imageFits, imageSize } from "./images";
import { publicUrl } from "./links";
import type { HostByteResponse } from "./standard/host";
import type { ImageCache, ImageOwner, Missing, PostEntry, PostRecord, RecordStore } from "./types";
import { fetchMedia, fetchPost } from "./x";

/** A card's claim on an image's bytes, shared with every other current holder, until `release()`. */
export type Hold = { pending: Promise<Blob | null>; release(): void };

/** One image's bytes while anything holds them. */
type Held = { pending: Promise<Blob | null>; holders: number };

/** What a post card can paint: a stored post, that it is missing, or nothing yet. */
export type PostView = PostEntry | Missing | undefined;

/**
 * One kind of card's state: its stored records, its recent failures (retried after the time kept, in ms, and only
 * in memory) and its refreshes in flight, each by key.
 */
type CardRecords<R extends PostEntry> = {
  records: RecordStore<R>;
  failures: Map<string, number>;
  inflight: Map<string, Promise<R | Missing | undefined>>;
};

/** The apply() state the runtime is made from. */
export interface RuntimeOptions {
  ctx: Context;
  now: () => number;
  imageCache: ImageCache | null;
  store: RecordStore<PostEntry>;
  /** Every store sharing the image cache. */
  owners: readonly ImageOwner[];
}

export interface Runtime {
  imageCache: ImageCache | null;
  /** Image bytes in use now, by URL (see apply). */
  held: Map<string, Held>;
  readPost(id: string): PostView;
  refreshPost(id: string): Promise<PostView> | null | undefined;
  holdImage(src: string): Hold;
}

export function createRuntime({ ctx, now, imageCache, store, owners }: RuntimeOptions): Runtime {
  /** Buzz's host as unfurl reads it, read when used as `ctx.host` was. */
  const host = (): UnfurlHost => ctx.host;
  const postCards: CardRecords<PostEntry> = { records: store, failures: new Map(), inflight: new Map() };
  /**
   * Image bytes are held only by what uses them now: a mounted card. Cards
   * mounted at the same time share one read; once the last one lets go, nothing in memory keeps the Blob, and
   * the next mount reads it again from the Cache API (or, with the cache off, from its site).
   */
  const held = new Map<string, Held>();
  /** Cache writes in progress by URL, so a card mounting meanwhile reads the bytes once they are on disk. */
  const puts = new Map<string, Promise<void>>();

  /** What a card's first render can paint: a stored record (marked most recently used), a recent failure, or undefined. */
  function readCard<R extends PostEntry>({ records, failures }: CardRecords<R>, key: string): R | Missing | undefined {
    const record = records.get(key);
    if (record) return record;
    const until = failures.get(key);
    if (until !== undefined && until > now()) return { missing: true };
    failures.delete(key);
    return undefined;
  }

  /**
   * Null when no refresh of `key` is due (its stored record is fresh, or with none stored it failed a moment ago),
   * else the refresh in flight, or undefined when there is none.
   */
  function runningRefresh<R extends PostEntry>(
    { records, failures, inflight }: CardRecords<R>, key: string,
  ): Promise<R | Missing | undefined> | null | undefined {
    const stored = records.posts.get(key);
    if (stored && !records.stale(stored)) return null;
    const until = failures.get(key);
    if (!stored && until !== undefined && until > now()) return null;
    return inflight.get(key);
  }

  /**
   * A refresh that could not reach its site: the stored record stays shown and waits another day before asking
   * again (undefined: keep the current card); with none stored, the card is missing until FAILURE_RETRY_MS passes.
   */
  function refreshFailed<R extends PostEntry>(
    { records, failures }: CardRecords<R>, key: string, stored: R | undefined,
  ): Missing | undefined {
    if (stored) {
      records.set(key, { ...stored, checkedAt: now() });
      return undefined;
    }
    failures.set(key, now() + FAILURE_RETRY_MS);
    return { missing: true };
  }

  /** What the first render of a post card can paint (see readCard). */
  function readPost(id: string): PostView {
    return readCard(postCards, id);
  }

  /** Fetches a post at most once a day. Resolves to the record to show, or undefined to keep the current one. */
  function refreshPost(id: string): Promise<PostView> | null | undefined {
    const running = runningRefresh(postCards, id);
    if (running !== undefined) return running;
    const stored = store.posts.get(id);
    const request = (async (): Promise<PostView> => {
      try {
        const post = await fetchPost(host(), id);
        if (!post) {
          store.set(id, { missing: true, checkedAt: now() });
          // A post that disappears keeps its card until the chat is opened again.
          return stored && !stored.missing ? undefined : { missing: true };
        }
        const media = host().requestBytes && /\bpic\.(twitter|x)\.com\//i.test(post.text)
          ? await fetchMedia(host(), id).catch(() => stored?.media ?? [])
          : [];
        const record: PostRecord = { ...post, media, checkedAt: now() };
        store.set(id, record);
        return record;
      } catch {
        return refreshFailed(postCards, id, stored);
      } finally {
        postCards.inflight.delete(id);
      }
    })();
    postCards.inflight.set(id, request);
    return request;
  }

  /** Records cached bytes with the stores that show `src`, or deletes them when none does. */
  function recordImage(src: string, bytes: number): void {
    const holders = owners.filter(owner => owner.ownsImage(src));
    if (!holders.length) imageCache?.delete(src).catch(() => {});
    for (const holder of holders) holder.imageStored(src, bytes);
  }

  /** Puts bytes a stored record shows into the image cache, when this session may cache images. */
  function cacheImage(src: string, blob: Blob): void {
    if (!imageCache || !blob.size || !owners.some(owner => owner.ownsImage(src) && owner.cachesImages())) return;
    const put: Promise<void> = imageCache.put(src, blob).then(() => recordImage(src, blob.size), () => {})
      .finally(() => { if (puts.get(src) === put) puts.delete(src); });
    puts.set(src, put);
  }

  /** Holds `src`'s bytes, shared with every other current holder, until `release()`. */
  function holdImage(src: string): Hold {
    let entry = held.get(src);
    if (!entry) {
      entry = { pending: readImage(src), holders: 0 };
      held.set(src, entry);
      const current = entry;
      // A failed image is asked for again by the next card that shows it.
      current.pending.then(blob => { if (!blob && held.get(src) === current) held.delete(src); });
    }
    entry.holders++;
    const holding = entry;
    let released = false;
    return {
      pending: holding.pending,
      release() {
        if (released) return;
        released = true;
        if (--holding.holders === 0 && held.get(src) === holding) held.delete(src);
      },
    };
  }

  /**
   * One raster image's bytes: from the image cache, then its site, checking each redirect. Resolves to null
   * when it cannot be shown.
   */
  function readImage(src: string): Promise<Blob | null> {
    const maxBytes = MAX_IMAGE_BYTES;
    return (async () => {
      await puts.get(src);
      const cached = imageCache ? await imageCache.match(src).catch(() => null) : null;
      const cachedBytes = cached
        ? new Uint8Array(await settleWithin(cached.arrayBuffer().catch(() => new ArrayBuffer(0)), 1000, new ArrayBuffer(0)))
        : null;
      if (cached && cachedBytes && IMAGE_TYPES.includes(cached.type) && cached.size > 0 && cached.size <= maxBytes &&
          imageFits(cachedBytes, MAX_IMAGE_PIXELS)) {
        // An entry cached at full size before v10 is replaced by its smaller copy.
        const smaller = await downscaleImage(cached, cachedBytes, IMAGE_SIDE);
        if (smaller !== cached) {
          cacheImage(src, smaller);
          return smaller;
        }
        recordImage(src, cached.size);
        return cached;
      }
      // A planted or damaged entry is never shown (`cached` came from the image cache).
      if (cached) imageCache?.delete(src).catch(() => {});
      let url = src;
      let image: HostByteResponse;
      for (let hop = 0; ; hop++) {
        const reader = host();
        // X media is fetched only where the host reads bytes; a host without it fails here, as calling it did.
        if (!readsBytes(reader)) throw new TypeError("host.requestBytes is not a function");
        image = await reader.requestBytes({ url, maxBytes, timeoutMs: 10_000 });
        if (image.status < 300 || image.status >= 400 || hop >= MAX_REDIRECTS) break;
        const next = publicUrl(image.headers?.location, url);
        if (!next) return null;
        url = next.href;
      }
      const type = image.headers?.["content-type"]?.split(";")[0];
      if (image.status !== 200 || type === undefined || !IMAGE_TYPES.includes(type) || !(image.body instanceof Uint8Array) ||
          !imageFits(image.body, MAX_IMAGE_PIXELS)) return null;
      // Only the smaller copy is kept: in the image cache and behind the blob URL.
      const blob = await downscaleImage(new Blob([image.body], { type }), image.body, IMAGE_SIDE);
      cacheImage(src, blob);
      return blob;
    })().catch(() => null);
  }

  return { imageCache, held, readPost, refreshPost, holdImage };
}
