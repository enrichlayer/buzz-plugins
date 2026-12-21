import type { PageReader } from "./host";
import { publicUrl } from "./links";
import { PREVIEW_HOST, shareablePage } from "./public-page";

export type Page = { title: string; image?: string };

export function teamUrl(link: string): string | undefined {
  const url = shareablePage(link);
  if (!url) return;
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
    const pending = read(host, target);
    cache.set(target, { until: Date.now() + 60_000, pending });
    if (cache.size > 128) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
    return pending;
  };
}

export type Recovery = ReturnType<typeof createRecovery>;
