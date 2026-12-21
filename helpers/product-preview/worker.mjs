import { shareablePage } from "../../unfurl/src/public-page.ts";

// Keep the original route for installed builds that predate general web recovery.
const legacyStore = "https://www.kodak.retopro.co";
export function target(request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.href.length > 2048) return null;
  if (url.pathname.startsWith("/v2/")) {
    const address = url.pathname.slice(4);
    if (!/^[a-z0-9.-]+\//i.test(address)) return null;
    return shareablePage("https://" + address + url.search)?.href ?? null;
  }
  if (url.search || url.pathname.length > 300) return null;
  const match = /^\/v1\/kodak\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(\d{1,20})$/.exec(url.pathname);
  return match ? legacyStore + "/products/" + match[1] + "?variant=" + match[2] : null;
}

// HTMLRewriter exposes raw entity references. Decode once before escaping the new attributes.
const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’" };
function decode(text) {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (raw, key) => {
    if (key[0] !== "#") return Object.hasOwn(entities, key) ? entities[key] : raw;
    const code = Number("0" + key.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : raw;
  });
}

const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function metadata(fields, base) {
  const title = decode(fields.get("og:title") || fields.get("twitter:title") || fields.get("ld:title") || fields.get("title") || "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .trim().replace(/\s+/g, " ").slice(0, 300);
  if (!title || /^(just a moment[.!…]*|access denied|attention required!.*|captcha|verify you are human|sign in|log in|forbidden|too many requests)$/i.test(title)) return null;
  const tags = ['<meta property="og:title" content="' + escape(title) + '">'];
  for (const key of ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src", "ld:image", "image_src"]) {
    const raw = fields.get(key);
    const image = raw && shareablePage(decode(raw), base);
    if (!image) continue;
    tags.push('<meta property="og:image" content="' + escape(image.href) + '">');
    break;
  }
  return '<!doctype html><html><head><meta charset="utf-8">' + tags.join("") + '</head></html>';
}

// Read data only. Never run scripts, follow schema references or use unrelated site logos.
export function structured(fields, text) {
  if (fields.has("ld:title") || text.length > 65536) return;
  let data;
  try { data = JSON.parse(text); } catch { return; }
  const entries = Array.isArray(data) ? data : Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
  for (const entry of entries) {
    const types = entry?.["@type"];
    if (![types].flat().some(type => typeof type === "string" &&
      /^(Product|Article|NewsArticle|BlogPosting|VideoObject|Recipe|Book|Event|CreativeWork)$/.test(type))) continue;
    const title = entry.headline || entry.name;
    if (typeof title !== "string" || !title.trim()) continue;
    fields.set("ld:title", title.slice(0, 512));
    const image = entry.image ?? entry.thumbnailUrl;
    const first = Array.isArray(image) ? image[0] : image;
    const src = typeof first === "string" ? first : first?.url ?? first?.contentUrl;
    if (typeof src === "string" && src.trim() && src.length <= 2048) fields.set("ld:image", src);
    return;
  }
}

const keys = new Set(["og:title", "twitter:title", "og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"]);
const MAX_BYTES = 1024 * 1024;
async function extract(page, base) {
  const fields = new Map();
  let json = "";
  const parser = new HTMLRewriter()
    .on('script[type="application/ld+json"]', {
      element(tag) {
        json = "";
        tag.onEndTag(() => structured(fields, json));
      },
      text(chunk) { if (json.length <= 65536) json += chunk.text.slice(0, 65537); },
    })
    .on('head link[rel="image_src"]', { element(tag) {
      const href = tag.getAttribute("href");
      if (href && href.length <= 2048) fields.set("image_src", href);
    } })
    .on("head title", { text(chunk) {
      const text = fields.get("title") ?? "";
      if (text.length < 512) fields.set("title", text + chunk.text.slice(0, 512));
    } })
    .on("head meta", { element(tag) {
      const key = (tag.getAttribute("property") || tag.getAttribute("name"))?.toLowerCase();
      const value = tag.getAttribute("content")?.trim();
      if (keys.has(key) && value && value.length <= 2048 && !fields.has(key)) fields.set(key, value);
    } });
  let left = MAX_BYTES;
  const bounded = page.body.pipeThrough(new TransformStream({
    transform(bytes, controller) {
      controller.enqueue(bytes.subarray(0, left));
      left -= bytes.length;
      if (left <= 0) controller.terminate();
    },
  }));
  const reader = parser.transform(new Response(bounded)).body.getReader();
  try {
    while (!(await reader.read()).done) {
      if (fields.get("og:title") && fields.get("og:image:secure_url")) break;
    }
  } finally {
    await reader.cancel();
  }
  return metadata(fields, base);
}

// Deployed with strictly public fetch. Check each hop before the network call and never
// forward caller headers, credentials, redirect responses or arbitrary response bodies.
export async function readPage(url, load = fetch) {
  const signal = AbortSignal.timeout(7500);
  const visited = new Set();
  for (let hop = 0; hop <= 4; hop++) {
    const next = shareablePage(url);
    if (!next || visited.has(next.href)) break;
    visited.add(next.href);
    const page = await load(next.href, {
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "BuzzLinkPreview/1.0" },
      redirect: "manual", signal,
    });
    if (page.status === 200 && /^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(page.headers.get("content-type") ?? "")) {
      return extract(page, next.href);
    }
    await page.body?.cancel();
    const location = page.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(page.status) || !location) break;
    url = shareablePage(location, next.href)?.href;
    if (!url) break;
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = target(request);
    if (!url) return new Response(null, { status: 404 });
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip || !(await env.LIMIT.limit({ key: ip })).success) return new Response(null, { status: 429 });
    const html = await readPage(url).catch(() => null);
    return new Response(html, { status: html ? 200 : 502, headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store",
    } });
  },
};
