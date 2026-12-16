// What the cards read and fetch, for one apply(): posts, pages and site icons, refreshed at most once a day, and
// image bytes held only while something uses them. Made once per apply(), after the stores; see apply.ts.
import type { Context } from "@buzz/author";
import {
  FAILURE_RETRY_MS, HANDOVER_MS, ICON_BYTES, ICON_SIDE, IMAGE_SIDE, IMAGE_TYPES, MAX_ICON_PIXELS, MAX_IMAGE_BYTES,
  MAX_IMAGE_PIXELS, MAX_REDIRECTS, MAX_SITE_ICONS, PAGE_IMAGE_BYTES, SITE_ICON_PATHS,
} from "./constants";
import { readsBytes, readsPages, type UnfurlHost } from "./host";
import { settleWithin } from "./image-cache";
import { downscaleImage, imageFits, imageSize } from "./images";
import { publicUrl, siteKey, youtubeId } from "./links";
import { fetchPage, fetchVideoPage } from "./pages";
import { builtInSiteIconHost } from "./site-icons";
import type { HostByteResponse } from "./standard/host";
import type {
  ImageBox, ImageCache, ImageOwner, MediaItem, Missing, PageEntry, PageRecord, PostEntry, PostRecord, RecordStore, SiteIconEntry,
} from "./types";
import { fetchMedia, fetchPost } from "./x";

/** A card's claim on an image's bytes, shared with every other current holder, until `release()`. */
export type Hold = { pending: Promise<Blob | null>; release(): void };

/** One image's bytes while anything holds them. */
type Held = { pending: Promise<Blob | null>; holders: number };

/** What a post card can paint: a stored post, that it is missing, or nothing yet. */
export type PostView = PostEntry | Missing | undefined;
/** What a page card can paint: a stored page, that it is missing, or nothing yet. */
export type PageView = PageEntry | Missing | undefined;

/**
 * One kind of card's state: its stored records, its recent failures (retried after the time kept, in ms, and only
 * in memory) and its refreshes in flight, each by key.
 */
type CardRecords<R extends PostEntry | PageEntry> = {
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
  pages: RecordStore<PageEntry>;
  siteIcons: RecordStore<SiteIconEntry>;
  /** Every store sharing the image cache. */
  owners: readonly ImageOwner[];
}

export interface Runtime {
  imageCache: ImageCache | null;
  siteIcons: RecordStore<SiteIconEntry>;
  /** Blob URLs of the site icons shown this session, by URL (see apply). */
  sessionIcons: Map<string, string>;
  /** Image bytes in use now, by URL (see apply). */
  held: Map<string, Held>;
  readPost(id: string): PostView;
  refreshPost(id: string): Promise<PostView> | null | undefined;
  readStoredPage(key: string): PageView;
  refreshPage(key: string): Promise<PageView> | null | undefined;
  rememberIcon(src: string, blob: Blob): void;
  holdImage(src: string, maxBytes?: number, persist?: boolean): Hold;
}

export function createRuntime({ ctx, now, imageCache, store, pages, siteIcons, owners }: RuntimeOptions): Runtime {
  /** Buzz's host as unfurl reads it, read when used as `ctx.host` was. */
  const host = (): UnfurlHost => ctx.host;
  const siteIconInflight = new Map<string, Promise<void>>();
  /**
   * Blob URLs of the site icons shown this session, by URL, so a card for a known host paints its icon in the
   * first frame. Icons are at most 128 px; at most MAX_SITE_ICONS are kept, the oldest revoked first.
   */
  const sessionIcons = new Map<string, string>();
  const postCards: CardRecords<PostEntry> = { records: store, failures: new Map(), inflight: new Map() };
  const pageCards: CardRecords<PageEntry> = { records: pages, failures: new Map(), inflight: new Map() };
  /**
   * Image bytes are held only by what uses them now: a mounted card, or a page refresh reading them. Cards
   * mounted at the same time share one read; once the last one lets go, nothing in memory keeps the Blob, and
   * the next mount reads it again from the Cache API (or, with the cache off, from its site).
   */
  const held = new Map<string, Held>();
  /** Cache writes in progress by URL, so a card mounting meanwhile reads the bytes once they are on disk. */
  const puts = new Map<string, Promise<void>>();

  /** What a card's first render can paint: a stored record (marked most recently used), a recent failure, or undefined. */
  function readCard<R extends PostEntry | PageEntry>({ records, failures }: CardRecords<R>, key: string): R | Missing | undefined {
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
  function runningRefresh<R extends PostEntry | PageEntry>(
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
  function refreshFailed<R extends PostEntry | PageEntry>(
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

  /** What the first render of a page card can paint (see readCard). */
  function readStoredPage(key: string): PageView {
    return readCard(pageCards, key);
  }

  /** Reads a page's fields at most once a day, then its image and icon so the card knows their size before it shows. */
  function refreshPage(key: string): Promise<PageView> | null | undefined {
    const running = runningRefresh(pageCards, key);
    if (running !== undefined) return running;
    const stored = pages.posts.get(key);
    // The bytes this refresh reads stay held until the card can take them over (see handOver).
    const holds: Hold[] = [];
    let handedOver = false;
    const read = (src: string, maxBytes: number) => {
      const hold = holdImage(src, maxBytes, false);
      holds.push(hold);
      return hold.pending;
    };
    const request = (async (): Promise<PageView> => {
      try {
        const reader = host();
        // Only registered where the host reads pages; a host that lost it fails here, as calling it did.
        if (!readsPages(reader)) throw new TypeError("host.readPage is not a function");
        const videoId = youtubeId(key);
        const fields = videoId === null ? await fetchPage(reader, key) : await fetchVideoPage(reader, key, videoId);
        if (!fields) {
          pages.set(key, { url: key, missing: true, checkedAt: now() });
          return stored && !stored.missing ? undefined : { missing: true };
        }
        const video = videoId !== null;
        const canRead = typeof host().requestBytes === "function";
        const builtIn = builtInSiteIconHost(new URL(key).hostname) !== null;
        // Read before the record exists, then cached once it owns it, so no bytes are cached unowned.
        const [image] = await Promise.all([
          canRead && fields.image ? read(fields.image, PAGE_IMAGE_BYTES) : null,
          canRead && !builtIn ? refreshSiteIcon(siteKey(key), fields.icon) : null,
        ]);
        const media: MediaItem[] = [];
        if (image && fields.image) {
          const box: ImageBox = imageSize(new Uint8Array(await image.slice(0, 64 * 1024).arrayBuffer())) ?? {};
          media.push({ src: fields.image, alt: "", video, ...box });
        }
        const record: PageRecord = {
          url: key, title: fields.title, description: fields.description, siteName: fields.siteName, video, media,
          checkedAt: now(),
        };
        pages.set(key, record);
        if (image && fields.image) cacheImage(fields.image, image);
        handOver(holds, image && fields.image ? [fields.image] : []);
        handedOver = true;
        return record;
      } catch {
        return refreshFailed(pageCards, key, stored);
      } finally {
        pageCards.inflight.delete(key);
        if (!handedOver) for (const hold of holds) hold.release();
      }
    })();
    pageCards.inflight.set(key, request);
    return request;
  }

  /**
   * Checks a host's icon, shared by every page of the host, unless it was checked within SITE_ICON_REFRESH_MS
   * (a host with none, within a day): the icon the page declares, then apple-touch-icon.png, then favicon.png,
   * each downloaded from its site (never the cache, which would only repeat the old answer). When none can be
   * shown, an icon the host already had stays for another SITE_ICON_REFRESH_MS. Resolves once recorded.
   */
  function refreshSiteIcon(origin: string | null, declared: string | null): Promise<void> | null | undefined {
    const known = origin ? siteIcons.posts.get(origin) : null;
    if (!origin || known && !siteIcons.stale(known)) return null;
    if (siteIconInflight.has(origin)) return siteIconInflight.get(origin);
    const check = (async () => {
      try {
        const candidates = new Set([declared, ...SITE_ICON_PATHS.map(path => origin + path.slice(1))]
          .filter((src): src is string => Boolean(src)));
        for (const src of candidates) {
          const blob = await readImage(src, ICON_BYTES, false, true);
          if (!blob) continue;
          siteIcons.set(origin, { url: origin, icon: { src }, checkedAt: now() });
          rememberIcon(src, blob);
          cacheImage(src, blob);
          return;
        }
        const current = siteIcons.posts.get(origin);
        siteIcons.set(origin, current?.icon
          ? { ...current, checkedAt: now() }
          : { url: origin, missing: true, checkedAt: now() });
      } finally {
        siteIconInflight.delete(origin);
      }
    })();
    siteIconInflight.set(origin, check);
    return check;
  }

  /** Keeps a blob URL for an icon for the rest of the session (see sessionIcons). */
  function rememberIcon(src: string, blob: Blob): void {
    const previous = sessionIcons.get(src);
    if (previous) URL.revokeObjectURL(previous);
    sessionIcons.delete(src);
    sessionIcons.set(src, URL.createObjectURL(blob));
    while (sessionIcons.size > MAX_SITE_ICONS) {
      const first = sessionIcons.entries().next();
      if (first.done) break;
      const [oldest, url] = first.value;
      sessionIcons.delete(oldest);
      URL.revokeObjectURL(url);
    }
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

  /**
   * Lets go of a refresh's bytes once the card it serves can read them without a second download: when every
   * shown image has reached the Cache API, or, with images not cached, after HANDOVER_MS (the card mounts its
   * frames as soon as the refresh resolves, and shares the held read meanwhile).
   */
  function handOver(holds: readonly Hold[], shown: readonly string[]): void {
    const release = () => { for (const hold of holds) hold.release(); };
    const writes = shown.map(src => puts.get(src)).filter(Boolean);
    if (shown.length && writes.length === shown.length) Promise.allSettled(writes).then(release);
    else setTimeout(release, shown.length ? HANDOVER_MS : 0);
  }

  /** Holds `src`'s bytes, shared with every other current holder, until `release()`. */
  function holdImage(src: string, maxBytes = MAX_IMAGE_BYTES, persist = true): Hold {
    let entry = held.get(src);
    if (!entry) {
      entry = { pending: readImage(src, maxBytes, persist), holders: 0 };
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
   * when it cannot be shown. `persist` false leaves caching to the caller, for bytes read before the record
   * that owns them exists. `fromSite` skips the cache.
   */
  function readImage(src: string, maxBytes: number, persist: boolean, fromSite = false): Promise<Blob | null> {
    const maxPixels = maxBytes === ICON_BYTES ? MAX_ICON_PIXELS : MAX_IMAGE_PIXELS;
    const maxSide = maxBytes === ICON_BYTES ? ICON_SIDE : IMAGE_SIDE;
    return (async () => {
      await puts.get(src);
      const cached = imageCache && !fromSite ? await imageCache.match(src).catch(() => null) : null;
      const cachedBytes = cached
        ? new Uint8Array(await settleWithin(cached.arrayBuffer().catch(() => new ArrayBuffer(0)), 1000, new ArrayBuffer(0)))
        : null;
      if (cached && cachedBytes && IMAGE_TYPES.includes(cached.type) && cached.size > 0 && cached.size <= maxBytes &&
          imageFits(cachedBytes, maxPixels)) {
        // An entry cached at full size before v10 is replaced by its smaller copy.
        const smaller = await downscaleImage(cached, cachedBytes, maxSide);
        if (smaller !== cached) {
          if (persist) cacheImage(src, smaller);
          return smaller;
        }
        if (persist) recordImage(src, cached.size);
        return cached;
      }
      // A planted or damaged entry is never shown (`cached` came from the image cache).
      if (cached) imageCache?.delete(src).catch(() => {});
      let url = src;
      let image: HostByteResponse;
      for (let hop = 0; ; hop++) {
        const reader = host();
        // Pages read images only where the host reads bytes, and X media is fetched only there; a host without it
        // fails here, as calling it did.
        if (!readsBytes(reader)) throw new TypeError("host.requestBytes is not a function");
        image = await reader.requestBytes({ url, maxBytes, timeoutMs: 10_000 });
        if (image.status < 300 || image.status >= 400 || hop >= MAX_REDIRECTS) break;
        const next = publicUrl(image.headers?.location, url);
        if (!next) return null;
        url = next.href;
      }
      const type = image.headers?.["content-type"]?.split(";")[0];
      if (image.status !== 200 || type === undefined || !IMAGE_TYPES.includes(type) || !(image.body instanceof Uint8Array) ||
          !imageFits(image.body, maxPixels)) return null;
      // Only the smaller copy is kept: in the image cache and behind the blob URL.
      const blob = await downscaleImage(new Blob([image.body], { type }), image.body, maxSide);
      if (persist) cacheImage(src, blob);
      return blob;
    })().catch(() => null);
  }

  return { imageCache, siteIcons, sessionIcons, held, readPost, refreshPost, readStoredPage, refreshPage, rememberIcon, holdImage };
}
