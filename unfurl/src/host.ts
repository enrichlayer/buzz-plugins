// What unfurl uses of Buzz beyond the vendored @buzz/author, which predates it. Each type below copies Buzz's own
// (block/buzz-app v1.0.12-preview.5: src/features/host/service.ts for readPage and requestBytes,
// src/features/conversation/contracts.ts and service.tsx for link previews), narrowed to the fields unfurl reads.
import type { Context, Conversation, Host, HostRequest, HostResponse } from "@buzz/author";
import type { ComponentType } from "react";

/** Buzz's HostPagePreview: the page's own metadata, so every field is the page's text and checked before use. */
export type HostPagePreview = Readonly<{
  title?: string;
  description?: string;
  siteName?: string;
  image?: string;
  imageAlt?: string;
  icon?: string;
}>;

/** Buzz's HostPage: a redirect's `location` to check before asking again, or a page's `preview`. */
export type HostPage = Readonly<{
  status: number;
  location?: string;
  preview?: HostPagePreview;
}>;

/** Buzz's HostByteRequest. */
export type HostByteRequest = Readonly<{
  url: string;
  /** Required integer byte cap, 1–16777216. */
  maxBytes: number;
  /** 1–30000 milliseconds; defaults to 30000. */
  timeoutMs?: number;
}>;

/**
 * Buzz's HostByteResponse. A header the site did not send is absent (Buzz types the record without saying so), and
 * the body is a view on an ArrayBuffer (decodeByteFrame checks the frame is one), never a SharedArrayBuffer.
 */
export type HostByteResponse = Readonly<{
  status: number;
  headers: Readonly<Record<string, string | undefined>>;
  body: Uint8Array<ArrayBuffer>;
}>;

/** Asks X: Buzz's host.request. */
export type Requester = Readonly<{ request(input: HostRequest): Promise<HostResponse> }>;

/** host.readPage (Buzz 1.0.11 and later, `host.publicPages`): one GET for a public HTTPS page, no redirects followed. */
export type PageReader = Readonly<{
  readPage(url: string, options?: Readonly<{ timeoutMs?: number }>): Promise<HostPage>;
}>;

/** host.requestBytes (`host.publicImages`): one GET for raw bytes, no redirects followed. */
export type ByteReader = Readonly<{ requestBytes(input: HostByteRequest): Promise<HostByteResponse> }>;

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

/** The fields of Buzz's LinkPreviewProps a card reads; `open` is absent on hosts that predate it. */
export type LinkPreviewProps = Readonly<{
  url: string;
  /** Opens `url` through the host, as clicking the link does; false when the host leaves it to the browser. */
  open?: () => boolean;
}>;

/** Buzz's LinkPreviewRenderer, as unfurl registers it: the lowest `order` among matching renderers draws the card. */
export type LinkPreviewRenderer = Readonly<{
  id: string;
  title: string;
  order?: number;
  matches(url: string): boolean;
  component: ComponentType<LinkPreviewProps>;
}>;

export type LinkPreviews = Readonly<{ registerLinkPreview(renderer: LinkPreviewRenderer): void }>;

/** ctx.conversation with registerLinkPreview, read when called, as `ctx.conversation.registerLinkPreview` was. */
export function linkPreviews(ctx: Context): Conversation & LinkPreviews {
  // Untyped boundary: Buzz's conversation service has registerLinkPreview (service.tsx), the vendored SDK's type does not.
  return ctx.conversation as Conversation & LinkPreviews;
}
