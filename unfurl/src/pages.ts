// Web pages: the fields a card shows, read through host.readPage with every redirect checked, and the card's layout.
import { MAX_REDIRECTS } from "./constants";
import type { PageReader } from "./host";
import { oneTimeLink, publicUrl } from "./links";
import { isInteger, isObject } from "./standard/json";
import type { MediaItem } from "./types";

/** The fields a card shows from a page's preview, every one checked. */
export type PageFields = {
  title: string;
  description: string;
  siteName: string;
  image: string | null;
  icon: string | null;
};

/** Untrusted page text as one plain line: no control or direction-override characters, at most `max` characters. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, max).trim();
}

/** The fields a card shows from the host's preview of `url`, or null without a title. */
function pageFields(preview: unknown, url: string): PageFields | null {
  if (!isObject(preview)) return null;
  const title = cleanText(preview.title, 300);
  if (!title) return null;
  return {
    title,
    description: cleanText(preview.description, 600),
    siteName: cleanText(preview.siteName, 100),
    image: publicUrl(preview.image, url)?.href ?? null,
    icon: publicUrl(preview.icon, url)?.href ?? null,
  };
}

/**
 * One page's preview fields through `host.readPage`, checking every redirect's target before asking again.
 * Null when the page has no title, is gone, or leads somewhere not public. Throws when it could not be asked.
 */
export async function fetchPage(
  host: PageReader, key: string, stays: (url: URL) => boolean = () => true,
): Promise<PageFields | null> {
  let url = key;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // The host's answer is checked field by field: anything but an object has no status.
    const answer: unknown = await host.readPage(url, { timeoutMs: 10_000 });
    const page = isObject(answer) ? answer : {};
    const status = page.status;
    if (!isInteger(status)) throw new Error("The host answered without a status");
    if (status >= 300 && status < 400) {
      // A shortener or click-tracking link may lead to a one-time link: stop there too.
      const next = publicUrl(page.location, url);
      if (!next || oneTimeLink(next) || !stays(next)) return null;
      url = next.href;
      continue;
    }
    if (status >= 200 && status < 300) return pageFields(page.preview, url);
    if (status === 408 || status === 429 || status >= 500) throw new Error("The page answered " + status);
    return null;
  }
  return null;
}

/** YouTube's own hosts, which a video's read may be redirected between (not consent.youtube.com, whose page is a notice). */
const YOUTUBE_READ_HOST = /^(?:music|www|m)\.youtube\.com$/;

/**
 * A YouTube video's card fields, read through host.readPage from the video's music.youtube.com watch page. Buzz reads
 * at most 512 KB of a page's head (src-tauri/src/host_request/public_page.rs MAX_HEAD_BYTES), and www.youtube.com's
 * watch page names its title about 860 KB in, so that read gives no title and the card folded away; the
 * music.youtube.com page for the same video names the same title and description in its first few KB. Its site name
 * ("YouTube Music") and image are replaced: the card names YouTube and shows the video's standard thumbnail
 * (i.ytimg.com hqdefault.jpg, read like any page image through host.requestBytes). The channel's name is in neither
 * head, so the card has none. Null when the page has no title, is gone, or leads off YouTube (a consent notice).
 */
export async function fetchVideoPage(host: PageReader, key: string, id: string): Promise<PageFields | null> {
  // Both addresses are built on the video's own https link, which publicUrl checked, by changing its host and path:
  // they are read through readPage and requestBytes, which take any public https address, not networkOrigins.
  const page = new URL(key);
  page.hostname = "music.youtube.com";
  page.pathname = "/watch";
  page.search = "?v=" + id;
  page.hash = "";
  const thumbnail = new URL(page.href);
  thumbnail.hostname = "i.ytimg.com";
  thumbnail.pathname = "/vi/" + id + "/hqdefault.jpg";
  thumbnail.search = "";
  const fields = await fetchPage(host, page.href, url => YOUTUBE_READ_HOST.test(url.hostname));
  return fields && { ...fields, siteName: "YouTube", image: thumbnail.href };
}

/** What pageLayout reads of a page. */
export type LaidOutPage = { video?: boolean; media?: readonly MediaItem[] };

/** How a page's image sits on its card: full width below a large landscape image or a video, a square thumbnail otherwise. */
export function pageLayout(page: LaidOutPage): "none" | "large" | "thumb" {
  const [image] = page.media ?? [];
  if (!image) return "none";
  if (page.video) return "large";
  // Without a size, a comparison with it is false: a thumbnail.
  return image.width !== undefined && image.width >= 400 && image.width / image.height >= 1.3 ? "large" : "thumb";
}
