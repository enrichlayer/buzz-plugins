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
export async function readProduct(host: PageReader, url: URL): Promise<Product> {
  for (const target of [url.origin + url.pathname + url.search, url.origin + url.pathname]) {
    try {
      const page = await host.readPage(target, { timeoutMs: 10_000 });
      if (page.status >= 300 && page.status < 500 && page.status !== 404) break;
      if (page.status !== 200) continue;
      const title = page.preview?.title?.trim();
      if (title) return { title, image: publicUrl(page.preview?.image)?.href };
    } catch {
      // A failed read must still leave a useful name in the card.
    }
  }
  return { title: url.pathname.split("/")[2].split("-").join(" ").replace(/ br /gi, " ") };
}
