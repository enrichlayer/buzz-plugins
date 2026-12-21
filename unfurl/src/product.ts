import type { PageReader } from "./host";
import { publicUrl } from "./links";

/** Only storefront product links with a single numeric variant. Never strip arbitrary query parameters. */
export function productVariant(link: string): URL | null {
  const url = publicUrl(link);
  return url && /^\/products\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/i.test(url.pathname) && /^\?variant=\d+$/.test(url.search)
    ? url : null;
}

export type Product = { title: string; image?: string | undefined };

/** Keep the selected variant when possible. If the read fails, ask the same store for the base product once. */
async function readProduct(host: PageReader, url: URL, limited: () => void): Promise<Product> {
  for (const target of [url.origin + url.pathname + url.search, url.origin + url.pathname]) {
    try {
      const page = await host.readPage(target, { timeoutMs: 10_000 });
      if (page.status === 429) limited();
      if (page.status >= 300 && page.status < 500 && page.status !== 404) break;
      if (page.status !== 200) continue;
      const title = page.preview?.title?.trim();
      if (title) return { title, image: publicUrl(page.preview?.image)?.href };
    } catch {
      // A failed read must still leave a useful name in the card.
    }
  }
  return productLabel(url);
}

function productLabel(url: URL): Product {
  return { title: url.pathname.split("/")[2].split("-").join(" ").replace(/ br /gi, " ") };
}

/** A channel and its thread can show the same product together. Share the read and back off
 * for a minute if the store rate limits it (readPage exposes no Retry-After header). */
export function createProducts(host: PageReader) {
  const pending = new Map<string, Promise<Product>>();
  const limitedUntil = new Map<string, number>();
  return (url: URL): Promise<Product> => {
    const key = url.origin + url.pathname + url.search;
    const running = pending.get(key);
    if (running) return running;
    const now = Date.now();
    for (const [origin, until] of limitedUntil) {
      if (until <= now) limitedUntil.delete(origin);
    }
    if (limitedUntil.has(url.origin)) return Promise.resolve(productLabel(url));
    const request = readProduct(host, url, () => {
      limitedUntil.set(url.origin, Date.now() + 60_000);
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}
