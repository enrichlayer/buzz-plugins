// The Cache API store for image bytes, which never holds an image back: a cache that stalls is turned off.
import { IMAGE_CACHE_NAME } from "./constants";
import type { ImageCache } from "./types";

/** The Cache API calls the image cache makes. */
interface CacheLike {
  /** Only the response's blob is read. */
  match(request: string): Promise<Pick<Response, "blob"> | undefined>;
  put(request: string, response: Response): Promise<void>;
  delete(request: string): Promise<boolean>;
  /** Only each request's url is read. */
  keys(): Promise<readonly Readonly<{ url: string }>[]>;
}

/** `caches`, or a stand-in; without `open` there is no image cache. */
export interface CacheStorageLike {
  open?(cacheName: string): Promise<CacheLike>;
}

/** Settles with `fallback` if `promise` takes longer than `ms`, so a stalled cache never holds an image back. */
export function settleWithin<T, F>(promise: Promise<T>, ms: number, fallback: F, onTimeout?: () => void): Promise<T | F> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<F>(resolve => { timer = setTimeout(() => { onTimeout?.(); resolve(fallback); }, ms); }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * The Cache API store for image bytes, or null without one. The first time it takes longer than a second
 * to answer it is turned off for the session, so no image waits on it and no bytes are held for it.
 */
export function openImageCache(caches: CacheStorageLike | null | undefined = globalThis.caches): ImageCache | null {
  if (typeof caches?.open !== "function") return null;
  let cache: CacheLike | null = null;
  let off = false;
  const opening = settleWithin(caches.open(IMAGE_CACHE_NAME).then(opened => { cache = opened; }), 1000, null,
    () => { off = true; }).catch(() => { off = true; });
  const ready = async (): Promise<CacheLike | null> => {
    await opening;
    return off ? null : cache;
  };
  return {
    async match(src) {
      const open = await ready();
      if (!open) return null;
      const response = await settleWithin(open.match(src).catch(() => undefined), 1000, undefined, () => { off = true; });
      return response ? await settleWithin(response.blob().catch(() => null), 1000, null, () => { off = true; }) : null;
    },
    put(src, blob) {
      // Only an open, answering cache gets the bytes; never queue them behind one that is not.
      if (off || !cache) return Promise.reject(new Error("The image cache is off"));
      // A write that stalls turns the cache off, so it holds no read and no bytes behind it.
      const write = cache.put(src, new Response(blob, { headers: { "content-type": blob.type } })).then(() => true);
      return settleWithin(write, 5000, false, () => { off = true; }).then(written => {
        if (!written) throw new Error("The image cache did not answer");
      });
    },
    async delete(src) {
      const open = await ready();
      if (open) await open.delete(src);
    },
    async keys() {
      const open = await ready();
      if (!open) return [];
      const requests = await settleWithin(open.keys(), 5000, []);
      return requests.map(request => request.url);
    },
  };
}
