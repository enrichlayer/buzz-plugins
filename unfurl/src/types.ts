// The records unfurl stores in local storage (each read back through stored.ts) and shows on its cards.

/** An image a record shows; `bytes` and `viewedAt` (ms) are set while its bytes are in the image cache. */
export interface ImageItem {
  src: string;
  bytes?: number;
  viewedAt?: number;
}

/** An image the image cache holds, by its record's account. */
export type CachedImage = ImageItem & { bytes: number };

/** An image's size as a record keeps it: known for both sides or for neither. */
export type ImageBox = { width: number; height: number } | { width?: undefined; height?: undefined };

/** A post's or page's image. */
export type MediaItem = ImageItem & { alt: string; video: boolean } & ImageBox;

/** What a card paints for a post or page that is gone, or failed a moment ago. */
export type Missing = { missing: true };

/** A stored answer that the post, page or site icon does not exist; it owns no image. */
export interface MissingRecord {
  missing: true;
  checkedAt: number;
  media?: undefined;
  icon?: undefined;
}

/** An X post as its card shows it. */
export interface PostRecord {
  missing?: undefined;
  author: string;
  handle: string;
  text: string;
  media: MediaItem[];
  checkedAt: number;
  icon?: undefined;
}

export type PostEntry = PostRecord | MissingRecord;

/** A web page as its card shows it. `icon` is only on pages stored by v12 and earlier, moved to their host at start. */
export interface PageRecord {
  missing?: undefined;
  url: string;
  title: string;
  description: string;
  siteName: string;
  video: boolean;
  media: MediaItem[];
  icon?: ImageItem;
  checkedAt: number;
}

export type MissingPage = MissingRecord & { url: string };
export type PageEntry = PageRecord | MissingPage;

/** A host's icon, shared by every page of the host. */
export interface SiteIconRecord {
  missing?: undefined;
  url: string;
  icon: ImageItem;
  checkedAt: number;
  media?: undefined;
}

export type SiteIconEntry = SiteIconRecord | MissingPage;

/** What every stored record has, as the record store reads it. */
export interface StoreRecord {
  missing?: boolean;
  checkedAt: number;
  media?: ImageItem[];
  icon?: ImageItem;
}

/** The fields of a stored image the cache counts: its byte size and when a card last showed it. */
export type CachedFields = { bytes?: number; viewedAt?: number };

/** Local storage, as far as the stores use it. */
export type StoreStorage = Pick<Storage, "getItem" | "setItem">;

/** The image cache as the stores use it: openImageCache's, or a stand-in with the same methods. */
export interface StoreImageCache {
  delete(src: string): Promise<unknown>;
  keys?(): Promise<readonly string[]>;
}

/** openImageCache's store for image bytes. */
export interface ImageCache extends StoreImageCache {
  match(src: string): Promise<Blob | null>;
  put(src: string, blob: Blob): Promise<void>;
  delete(src: string): Promise<void>;
  keys(): Promise<string[]>;
}

/** What every record store sharing the image cache answers for the others. */
export interface ImageOwner {
  readonly evictsLast: boolean;
  ownsImage(src: string): boolean;
  enforceImageCap(): void;
  cachedImages(): Iterable<CachedImage>;
  uncache(src: string): void;
  cachesImages(): boolean;
  imageStored(src: string, bytes: number): void;
}

/** A store of records by key, least recently used first; see createRecordStore. */
export interface RecordStore<R extends StoreRecord> extends ImageOwner {
  readonly posts: Map<string, R>;
  get(id: string): R | undefined;
  set(id: string, record: R): void;
  reconcile(): Promise<void>;
  stale(record: R): boolean;
  save(): void;
}

/** What the stores are made from. `peers` are every store sharing the image cache, this one among them. */
export interface StoreOptions {
  storage?: StoreStorage | null | undefined;
  imageCache?: StoreImageCache | null | undefined;
  now: () => number;
  peers?: ImageOwner[];
}
