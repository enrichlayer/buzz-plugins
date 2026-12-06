// X posts: which links are posts, the post's text from X's oEmbed answer, and its images from X's embed widget.
import type { Requester } from "./host";
import { knownSize } from "./images";
import { fieldOf, isObject, type JsonObject } from "./standard/json";
import type { ImageBox, MediaItem } from "./types";

const MEDIA_PATH = /^\/(?:media|amplify_video_thumb|ext_tw_video_thumb|tweet_video_thumb)\/[\w/-]+\.(?:jpe?g|png|webp)$/i;

/**
 * A parsed JSON answer read field by field the way `answer.field` reads it: an object as it is, any other value as
 * an object with none of the fields asked for (a string or number has none of them), and null, like reading a
 * field of null, a TypeError.
 */
function jsonObject(value: unknown): JsonObject {
  if (value === null || value === undefined) throw new TypeError("Cannot read fields of " + value);
  return isObject(value) ? value : {};
}

/** A post's text as X's oEmbed answer gives it. */
export type FetchedPost = { author: string; handle: string; text: string };

/** The numeric ID of an X (or Twitter) status link, or null. */
export function postId(value: unknown): string | null {
  let url;
  try {
    // String() is what the URL constructor does to a value that is not a string or URL.
    url = new URL(String(value));
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  if (!/^(?:(?:www|mobile|m)\.)?(?:twitter|x)\.com$/.test(url.hostname)) return null;
  const match = /^\/(?:[a-z0-9_]{1,15}|i\/web)\/status(?:es)?\/([1-9]\d{0,19})(?:\/(?:photo|video)\/[1-4])?\/?$/i.exec(url.pathname);
  return match?.[1] ?? null;
}

/** The post's text, or null when X says it does not exist. Throws when X could not be asked. */
export async function fetchPost(host: Requester, id: string): Promise<FetchedPost | null> {
  const endpoint = new URL("https://publish.x.com/oembed");
  endpoint.searchParams.set("url", "https://x.com/i/status/" + id);
  endpoint.searchParams.set("omit_script", "true");
  const response = await host.request({ method: "GET", url: endpoint.href });
  if ([400, 401, 403, 404, 410].includes(response.status)) return null;
  if (response.status !== 200) throw new Error("X answered " + response.status);
  if (response.body.length > 128 * 1024) return null;
  const post = jsonObject(JSON.parse(response.body));
  const postUrl = post.url;
  const html = post.html;
  const authorName = post.author_name;
  if (postId(postUrl) !== id || typeof html !== "string" ||
      typeof authorName !== "string" || !authorName.trim()) return null;

  // Template contents stay inert. Only text leaves the fragment.
  const template = document.createElement("template");
  template.innerHTML = html;
  const paragraph = template.content.querySelector("blockquote.twitter-tweet > p");
  if (!paragraph) return null;
  for (const node of paragraph.querySelectorAll("script, style")) node.remove();
  for (const br of paragraph.querySelectorAll("br")) br.replaceWith("\n");
  const text = paragraph.textContent.trim();
  if (!text) return null;
  // postId accepted it above, so it is a status link.
  const handle = new URL(String(postUrl)).pathname.split("/")[1];
  return { author: authorName.trim(), handle: handle === "i" ? "" : "@" + handle, text };
}

/** A pbs.twimg.com image link as the card asks for it (the small rendition), or null. */
export function mediaSrc(value: unknown): string | null {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    return null;
  }
  if (url.origin !== "https://pbs.twimg.com" || url.username || url.password || !MEDIA_PATH.test(url.pathname)) return null;
  url.search = "?name=small";
  url.hash = "";
  return url.href;
}

/** Image metadata with each box's size, so the card reserves it before any bytes arrive. */
export async function fetchMedia(host: Requester, id: string): Promise<MediaItem[]> {
  // X's public embed widget derives this value from the numeric post ID.
  const token = (Number(id) / 1e15 * Math.PI).toString(36).replace(/[0.]/g, "");
  const response = await host.request({
    url: "https://cdn.syndication.twimg.com/tweet-result?id=" + id + "&lang=en&token=" + token,
    timeoutMs: 10_000,
  });
  if (response.status !== 200 || response.body.length > 512 * 1024) return [];
  const data = jsonObject(JSON.parse(response.body));
  const details = data.mediaDetails;
  if (data.id_str !== id || data.possibly_sensitive || !Array.isArray(details)) return [];
  return details.slice(0, 4).flatMap((item): MediaItem[] => {
    // `item?.field`: a missing or non-object item has none of its fields.
    const entry = isObject(item) ? item : {};
    const type = entry.type;
    if (type !== "photo" && type !== "video" && type !== "animated_gif") return [];
    const src = mediaSrc(entry.media_url_https);
    if (!src) return [];
    const info = entry.original_info;
    const box: ImageBox = knownSize(fieldOf(info, "width"), fieldOf(info, "height")) ?? {};
    const alt = entry.ext_alt_text;
    return [{
      src,
      alt: typeof alt === "string" && alt ? alt.slice(0, 1000)
        : type === "photo" ? "Post photo" : "Video thumbnail",
      video: type !== "photo",
      ...box,
    }];
  });
}
