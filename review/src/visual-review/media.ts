// Reads a visual-review.json attachment through Buzz's own media proxy, bounded in size and checked against the
// digest its signed message declares.
import { MAX_DOCUMENT_BYTES } from "./protocol";

/** What reading relay media needs from the session: its media URL for an attachment. */
export type MediaSession = Readonly<{ media?: (url: string) => string | undefined }>;
export type ReadDocumentOptions = Readonly<{
  fetch?: typeof globalThis.fetch;
  base?: string;
  limit?: number;
  expectedHash?: string | null;
}>;

export async function readVisualReviewDocument(session: MediaSession, url: string, signal: AbortSignal, {
  fetch: fetchImpl = globalThis.fetch,
  base = globalThis.window?.location?.href,
  limit = MAX_DOCUMENT_BYTES,
  expectedHash
}: ReadDocumentOptions = {}) {
  const src = session.media?.(url);
  if (!src || src === url) throw new Error("Expected a relay media URL");
  const media = new URL(src, base);
  const native = media.host === "localhost" && media.protocol === "buzz-media:" || media.origin === "http://buzz-media.localhost";
  // String(base): the URL constructor reads a missing base as the string "undefined", as here.
  const relay = media.origin === new URL(String(base)).origin && /^\/api\/relay(?:\/[^/]+)?\/media$/.test(media.pathname) && media.searchParams.get("url") === url;
  if (!native && !relay || media.username || media.password) throw new Error("Expected Buzz media");
  const response = await fetchImpl(media.href, { signal, redirect: "error", credentials: "same-origin" });
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw new Error("The visual review record could not be read");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error("The visual review record is too large");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (expectedHash) {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
    if (Array.from(hash, (n) => n.toString(16).padStart(2, "0")).join("") !== expectedHash) {
      throw new Error("The visual review record differs from its signed attachment.");
    }
  }
  return new TextDecoder().decode(body);
}
