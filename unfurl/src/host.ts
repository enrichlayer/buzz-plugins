// What unfurl reads of Buzz beyond the vendored @buzz/author: narrowed views of the standard's host types
// (src/standard/host.ts, Buzz v1.0.12-preview.5), each holding only the members unfurl calls.
import type { Context, Conversation, Host } from "@buzz/author";
import type { HostServices, LinkPreviewRenderer } from "./standard/host";

/** Asks X: Buzz's host.request. */
export type Requester = Pick<Host, "request">;

/** host.readPage (Buzz 1.0.11 and later, `host.publicPages`): one GET for a public HTTPS page, no redirects followed. */
export type PageReader = Readonly<{ readPage: NonNullable<HostServices["readPage"]> }>;

/** host.requestBytes (`host.publicImages`): one GET for raw bytes, no redirects followed. */
export type ByteReader = Readonly<{ requestBytes: NonNullable<HostServices["requestBytes"]> }>;

/** Buzz's host as unfurl reads it: request always, readPage and requestBytes where this Buzz has them. */
export type UnfurlHost = Host & Partial<PageReader> & Partial<ByteReader>;

/** Whether this host can read image bytes. */
export function readsBytes(host: UnfurlHost): host is UnfurlHost & ByteReader {
  return typeof host.requestBytes === "function";
}

/** Whether this host can read pages. */
export function readsPages(host: UnfurlHost): host is UnfurlHost & PageReader {
  return typeof host.readPage === "function";
}

/** ctx.conversation's registerLinkPreview, called as it is: a host without it throws, as calling it did. */
type LinkPreviews = Readonly<{ registerLinkPreview(renderer: LinkPreviewRenderer): void }>;

/** ctx.conversation with registerLinkPreview, read when called, as `ctx.conversation.registerLinkPreview` was. */
export function linkPreviews(ctx: Context): Conversation & LinkPreviews {
  // Untyped boundary: Buzz's conversation service has registerLinkPreview (service.tsx), the vendored SDK's type does not.
  return ctx.conversation as Conversation & LinkPreviews;
}
