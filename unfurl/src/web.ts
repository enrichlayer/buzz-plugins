import type { PageReader } from "./host";
import { publicUrl } from "./links";
import { PREVIEW_HOST, shareablePage } from "./public-page";

export type Page = { title: string; image?: string };

// A traffic check can carry a signed query. Reconstruct only a same-store public item path.
function shopeeItem(link: string): URL | null {
  const url = publicUrl(link);
  if (!url || !/^shopee\.(co\.th|co\.id|com\.(my|br)|sg|vn|ph|tw)$/.test(url.hostname)) return null;
  let item = url;
  if (url.pathname === "/verify/traffic/error") {
    const next = url.searchParams.getAll("next");
    const destination = next.length === 1 && publicUrl(next[0]);
    if (!destination || destination.origin !== url.origin) return null;
    item = destination;
  }
  return /^\/product\/\d{1,20}\/\d{1,20}$/.test(item.pathname) ? new URL(item.pathname, url.origin) : null;
}

export function teamUrl(link: string): string | undefined {
  const url = shareablePage(shopeeItem(link)?.href ?? link);
  if (!url) return;
  // Never send team-internal links to the public service, even without a local helper.
  if (/(^|\.)verticalint\.co$|\.enrichlayer\.com$/i.test(url.hostname) ||
      /^\/internal(?:\/|$)/i.test(decodeURIComponent(url.pathname))) return;
  const page = new URL(url.origin);
  page.hostname = PREVIEW_HOST;
  page.pathname = "/v2/" + url.hostname + url.pathname;
  page.search = url.search;
  return publicUrl(page.href)?.href;
}

/** The host reads only a metadata page, even if the service fails or redirects. */
async function read(host: PageReader, target: string): Promise<Page | null> {
  try {
    const page = await host.readPage(target, { timeoutMs: 10_000 });
    const title = page.preview?.title?.trim();
    if (page.status !== 200 || !title) return null;
    const image = page.preview?.image && shareablePage(page.preview.image);
    return { title, image: image ? image.href : undefined };
  } catch {
    return null;
  }
}

/** One request across a thread and its channel. Keep recent outcomes only in memory. */
export function createRecovery(host: PageReader) {
  const cache = new Map<string, { until: number; pending: Promise<Page | null> }>();
  return (link: string): Promise<Page | null> => {
    const target = teamUrl(link);
    if (!target) return Promise.resolve(null);
    const known = cache.get(target);
    if (known && known.until > Date.now()) return known.pending;
    const item = shopeeItem(link);
    const pending = read(host, target).then(page => page ?? (item
      ? { title: "Shopee product #" + item.pathname.split("/")[3] }
      : null));
    cache.set(target, { until: Date.now() + 60_000, pending });
    if (cache.size > 128) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
    return pending;
  };
}

export type Recovery = ReturnType<typeof createRecovery>;
