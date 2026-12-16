// YouTube videos: Buzz labels a YouTube link inline and draws it no card, so el-unfurl does. The video's title is
// read through host.readPage and its thumbnail through host.requestBytes. Titles are kept in memory while Buzz runs:
// the card has one size whatever it has loaded, so nothing needs to be known before the first frame.
import { MAX_REDIRECTS } from "./constants";
import { readsPages, type UnfurlHost } from "./host";
import { publicUrl } from "./links";
import { isInteger, isObject } from "./standard/json";

/** The video ID of a YouTube watch, short, live or embed link, or null. */
export function youtubeId(value: unknown): string | null {
  const url = publicUrl(value);
  if (!url) return null;
  const name = url.hostname.replace(/^(?:www|m|music)\./, "");
  const id = name === "youtu.be" ? url.pathname.slice(1)
    : name === "youtube.com" || name === "youtube-nocookie.com"
      ? url.pathname === "/watch" ? url.searchParams.get("v") : /^\/(?:shorts|live|embed)\/([\w-]+)\/?$/.exec(url.pathname)?.[1]
      : null;
  return typeof id === "string" && /^[\w-]{11}$/.test(id) ? id : null;
}

/**
 * An address on one of YouTube's own hosts for the video `link` names, built on that link (https, public, checked by
 * youtubeId) by changing its host and path: it is read through readPage or requestBytes, which take any public https
 * address, not through networkOrigins.
 */
function onYouTube(link: string, hostname: string, pathname: string, search: string): string {
  const url = new URL(link);
  url.hostname = hostname;
  url.pathname = pathname;
  url.search = search;
  url.hash = "";
  return url.href;
}

/** A video's standard thumbnail (i.ytimg.com hqdefault.jpg), read like any image through host.requestBytes. */
export const videoThumbnail = (link: string, id: string): string => onYouTube(link, "i.ytimg.com", "/vi/" + id + "/hqdefault.jpg", "");

/** YouTube's own hosts, which a video's read may be redirected between (not consent.youtube.com, whose page is a notice). */
const YOUTUBE_READ_HOST = /^(?:music|www|m)\.youtube\.com$/;

/** Untrusted text as one plain line: no control or direction-override characters, at most `max` characters. */
function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, max).trim();
}

/**
 * A video's title, from its music.youtube.com watch page: Buzz reads at most 512 KB of a page's head
 * (src-tauri/src/host_request/public_page.rs MAX_HEAD_BYTES), www.youtube.com's watch page names its title about
 * 860 KB in, and the music.youtube.com page for the same video names it in its first few KB. Every redirect is checked
 * before it is followed and must stay on YouTube. Null when the page names no title, is gone, or leads off YouTube;
 * throws when it could not be asked.
 */
export async function fetchVideoTitle(host: UnfurlHost, link: string, id: string): Promise<string | null> {
  if (!readsPages(host)) throw new TypeError("host.readPage is not a function");
  let url = onYouTube(link, "music.youtube.com", "/watch", "?v=" + id);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // The host's answer is checked field by field: anything but an object has no status.
    const answer: unknown = await host.readPage(url, { timeoutMs: 10_000 });
    const page = isObject(answer) ? answer : {};
    const status = page.status;
    if (!isInteger(status)) throw new Error("The host answered without a status");
    if (status >= 300 && status < 400) {
      const next = publicUrl(page.location, url);
      if (!next || !YOUTUBE_READ_HOST.test(next.hostname)) return null;
      url = next.href;
      continue;
    }
    if (status >= 200 && status < 300) return cleanText(isObject(page.preview) ? page.preview.title : undefined, 300) || null;
    if (status === 408 || status === 429 || status >= 500) throw new Error("The page answered " + status);
    return null;
  }
  return null;
}

/** What a video card knows of its video: its title, that it has none, or nothing yet. */
export type VideoView = Readonly<{ title: string | null }> | undefined;

/** How many videos' titles are remembered while Buzz runs, the oldest leaving first. */
const MAX_VIDEOS = 200;

/** Video titles for one apply(): each asked once while Buzz runs, a failed read asked again by the next card. */
export function createVideos(host: () => UnfurlHost) {
  const known = new Map<string, Readonly<{ title: string | null }>>();
  const inflight = new Map<string, Promise<VideoView>>();
  return {
    read: (id: string): VideoView => known.get(id),
    /** The read in flight for `id`, started when none is; resolves to undefined when the page could not be asked. */
    refresh(id: string, link: string): Promise<VideoView> {
      const stored = known.get(id);
      if (stored) return Promise.resolve(stored);
      const running = inflight.get(id);
      if (running) return running;
      const request = fetchVideoTitle(host(), link, id).then((title): VideoView => {
        const record = { title };
        known.set(id, record);
        for (const oldest of known.keys()) {
          if (known.size <= MAX_VIDEOS) break;
          known.delete(oldest);
        }
        return record;
      }, () => undefined).finally(() => inflight.delete(id));
      inflight.set(id, request);
      return request;
    },
  };
}

/** createVideos' value. */
export type Videos = ReturnType<typeof createVideos>;
