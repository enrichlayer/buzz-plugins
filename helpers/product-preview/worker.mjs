// No caller-supplied destination, headers, cookies, redirects or page body in the reply.
const store = "https://www.kodak.retopro.co";
export function target(request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.search || url.pathname.length > 300) return null;
  const match = /^\/v1\/kodak\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(\d{1,20})$/.exec(url.pathname);
  return match ? store + "/products/" + match[1] + "?variant=" + match[2] : null;
}

const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function metadata(title, image) {
  const name = title?.trim().replace(/\s+/g, " ").slice(0, 300);
  if (!name || !image || image.length > 1800) return null;
  const url = URL.parse(image.replaceAll("&amp;", "&"), store);
  if (!url || url.origin !== store || url.username || url.password || !url.pathname.startsWith("/cdn/shop/")) return null;
  return '<!doctype html><html><head><meta charset="utf-8"><meta property="og:title" content="' +
    escape(name) + '"><meta property="og:image" content="' + escape(url.href) + '"></head></html>';
}

async function readProduct(url) {
  const page = await fetch(url, {
    headers: { Accept: "text/html", "User-Agent": "BuzzProductPreview/1.0" },
    redirect: "manual", signal: AbortSignal.timeout(7000),
  });
  if (page.status !== 200 || !/^text\/html\b/i.test(page.headers.get("content-type") ?? "")) {
    await page.body?.cancel();
    return { status: [403, 404, 429].includes(page.status) ? page.status : 502 };
  }
  const fields = new Map();
  const parser = new HTMLRewriter().on("head meta[property]", {
    element(tag) {
      const key = tag.getAttribute("property");
      if (["og:title", "og:image:secure_url", "og:image"].includes(key) && !fields.has(key)) {
        fields.set(key, tag.getAttribute("content"));
      }
    },
  });
  const reader = parser.transform(page).body.getReader();
  try {
    for (let size = 0; size < 524288;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (fields.get("og:title") && fields.get("og:image:secure_url")) break;
    }
  } finally {
    await reader.cancel();
  }
  const html = metadata(fields.get("og:title"), fields.get("og:image:secure_url") || fields.get("og:image"));
  return html ? { status: 200, html } : { status: 502 };
}

export default {
  async fetch(request, env, ctx) {
    const url = target(request);
    if (!url) return new Response(null, { status: 404 });
    const key = new Request(request.url);
    const cache = caches.default;
    const hit = await cache.match(key);
    if (hit) return hit;
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip || !(await env.LIMIT.limit({ key: ip })).success) return new Response(null, { status: 429 });
    const { status, html } = await readProduct(url).catch(() => ({ status: 502 }));
    const result = new Response(html ?? null, { status, headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "public, max-age=" + (html ? 3600 : 60),
    } });
    ctx.waitUntil(cache.put(key, result.clone()));
    return result;
  },
};
