// The cards Buzz draws below a message: an X post's, and any public page's. Each paints what is stored in its
// first frame, reserves its images' boxes before their bytes arrive, and fades them in (AGENTS.md, Design).
import type * as React from "react";
import type { LinkPreviewProps } from "./standard/host";
import { ICON_BYTES, PAGE_IMAGE_BYTES } from "./constants";
import { builtInSiteIconHost, BUILT_IN_SITE_ICONS } from "./site-icons";
import { pageLayout } from "./pages";
import { siteKey, youtubeId } from "./links";
import type { ButtonUi } from "./host";
import type { Runtime } from "./runtime";
import type { MediaItem } from "./types";

/** The parts of the host's React the cards use (ctx.react). */
export type CardReact = Pick<typeof React, "createElement" | "useEffect" | "useRef" | "useState">;

/** A post card: the post's ID and the link it was written as. */
export type PostCardProps = LinkPreviewProps & { id: string; close?: CardClose | undefined };
/** A page card: the page's normalised URL (its key) and the link it was written as. */
export type PageCardProps = LinkPreviewProps & { pageKey: string; close?: CardClose | undefined };

/** A card's X: what it says (its accessible name and tooltip) and what it does. */
export type CardClose = Readonly<{ label: "Remove preview for everyone" | "Hide preview"; run(): void }>;

type FrameShape = { ratio: string; span: boolean };

type MediaFrameProps = {
  item: MediaItem;
  ratio: string;
  span?: boolean;
  onFail: (src: string) => void;
  maxBytes?: number;
  className?: string;
};

function reducedMotion(): boolean {
  try {
    return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  } catch {
    return false;
  }
}

/** The two cards, drawing with `react` from what `runtime` holds. */
export function createCards(react: CardReact, runtime: Runtime, ui: ButtonUi | null): {
  PostCard: React.FC<PostCardProps>;
  PageCard: React.FC<PageCardProps>;
} {
  const { createElement: h, useEffect, useRef, useState } = react;
  const { imageCache, siteIcons, sessionIcons, held, readPost, refreshPost, readStoredPage, refreshPage, rememberIcon, holdImage } = runtime;

  /** A box whose size is known before the bytes arrive; the image fades in over it. */
  function MediaFrame({ item, ratio, span, onFail, maxBytes, className = "el-unfurl-frame" }: MediaFrameProps) {
    const [src, setSrc] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
      let active = true;
      let objectUrl: string | null = null;
      const hold = holdImage(item.src, maxBytes);
      hold.pending.then(blob => {
        if (!active) return;
        if (!blob) {
          onFail(item.src);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      });
      return () => {
        active = false;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        hold.release();
      };
    }, [item.src]);
    return h("span", {
      className,
      style: { aspectRatio: ratio, gridColumn: span ? "span 2" : undefined },
      "data-el-unfurl-frame": "",
    },
    src && h("img", {
      src,
      alt: item.alt,
      "data-loaded": loaded ? "" : undefined,
      onLoad: () => setLoaded(true),
      onError: () => {
        // Bytes that do not decode are never shown again: other cards let go of them, and the cache drops them.
        held.delete(item.src);
        imageCache?.delete(item.src).catch(() => {});
        onFail(item.src);
      },
    }),
    item.video && h("span", { className: "el-unfurl-play", "aria-hidden": "true" },
      h("svg", { viewBox: "0 0 16 16" }, h("path", { d: "M4 2.5v11l9.5-5.5z" }))));
  }

  /**
   * A host's icon in its fixed 1rem box: painted in the first frame when this session has shown it, else read
   * from the cache (or its site) and faded in.
   */
  function IconFrame({ src, onFail }: { src: string; onFail: (src: string) => void }) {
    const [url, setUrl] = useState<string | null | undefined>(() => sessionIcons.get(src) ?? null);
    const [loaded, setLoaded] = useState(url !== null);
    useEffect(() => {
      if (sessionIcons.has(src)) return undefined;
      let active = true;
      const hold = holdImage(src, ICON_BYTES);
      hold.pending.then(blob => {
        if (!active) return;
        if (!blob) {
          onFail(src);
          return;
        }
        if (!sessionIcons.has(src)) rememberIcon(src, blob);
        setUrl(sessionIcons.get(src));
      });
      return () => {
        active = false;
        hold.release();
      };
    }, [src]);
    return h("span", { className: "el-unfurl-icon", "data-el-unfurl-frame": "" },
      url && h("img", {
        src: url,
        alt: "",
        "data-loaded": loaded ? "" : undefined,
        onLoad: () => setLoaded(true),
        onError: () => {
          held.delete(src);
          sessionIcons.delete(src);
          imageCache?.delete(src).catch(() => {});
          onFail(src);
        },
      }));
  }

  /** A built-in site mark from BUILT_IN_SITE_ICONS, drawn with no request. */
  function BuiltInIcon({ host }: { host: string }) {
    const mark = BUILT_IN_SITE_ICONS[host];
    return h("span", { className: "el-unfurl-icon", "data-site-icon": host, "aria-hidden": "true" }, mark.glyph ?? h("svg", {
      viewBox: "0 0 16 16",
    }, h("path", { d: mark.d, fill: mark.color ?? "currentColor", fillRule: "evenodd" })));
  }

  /** One image keeps its own shape; several share a grid, the first spanning when there are three. */
  function frameShape(media: readonly MediaItem[], index: number): FrameShape {
    if (media.length === 1) {
      const [item] = media;
      return { ratio: item.width && item.height ? item.width + " / " + item.height : "16 / 9", span: false };
    }
    if (media.length === 2) return { ratio: "1 / 1", span: false };
    if (media.length === 3 && index === 0) return { ratio: "32 / 9", span: true };
    return { ratio: "16 / 9", span: false };
  }

  /** The images (and icon) that failed in a card, which leave it and are asked for again next time, and how one is added. */
  function useFailedImages(): [string[], (src: string) => void] {
    const [failed, setFailed] = useState<string[]>([]);
    return [failed, (src: string) => setFailed(list => list.includes(src) ? list : [...list, src])];
  }

  /** Ends a card's collapse once it has shrunk away: after 240 ms, at once with reduced motion. */
  function useCollapseEnd(collapsing: boolean, setGone: (gone: boolean) => void): void {
    useEffect(() => {
      if (!collapsing) return undefined;
      const timer = setTimeout(() => setGone(true), reducedMotion() ? 0 : 240);
      return () => clearTimeout(timer);
    }, [collapsing]);
  }

  /**
   * A card's click. A card is a real link, like Buzz's own message links: the host's open() only handles in-app
   * targets, so when it declines (or a modifier key is held) the native click lets Buzz open the link in the
   * default browser.
   */
  function openThroughHost(open: LinkPreviewProps["open"]) {
    return (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (open?.() === true) event.preventDefault();
    };
  }

  /** A loading card's text lines, one of each width. */
  function placeholderLines(widths: readonly string[]): React.ReactElement[] {
    return widths.map((width, index) => h("span", {
      key: index, className: "el-unfurl-line", "aria-hidden": "true", style: { width },
    }));
  }

  /**
   * A card with its X in the top trailing corner, shown on hover and keyboard focus (styles.ts), beside the card's link
   * rather than in it. Drawn with Buzz's own Button where Buzz lends it (ctx.reflect.get("ui")), else a plain button.
   */
  function withClose(close: CardClose | undefined, collapsing: boolean, card: React.ReactElement): React.ReactElement {
    if (!close || collapsing) return card;
    const icon = h("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor",
      strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" },
    h("path", { d: "M18 6l-12 12" }), h("path", { d: "M6 6l12 12" }));
    const run = () => close.run();
    return h("span", { className: "el-unfurl-dismissable" }, card,
      h("span", { className: "el-unfurl-close" }, ui
        ? h(ui.Button, { variant: "ghost", size: "sm", type: "button", "aria-label": close.label, title: close.label, onClick: run }, icon)
        : h("button", { type: "button", className: "el-unfurl-close-button", "aria-label": close.label, title: close.label, onClick: run }, icon)));
  }

  function PostCard({ id, url, open, close }: PostCardProps) {
    const [post, setPost] = useState(() => readPost(id));
    const placeholderShown = useRef(post === undefined);
    const [gone, setGone] = useState(false);
    const [failed, onFail] = useFailedImages();
    useEffect(() => {
      let active = true;
      refreshPost(id)?.then(next => {
        if (active && next !== undefined) setPost(next);
      });
      return () => {
        active = false;
      };
    }, [id]);
    const collapsing = post?.missing === true && placeholderShown.current && !gone;
    useCollapseEnd(collapsing, setGone);
    if (post?.missing && !collapsing) return null;

    const ready = post && !post.missing ? post : null;
    // An image that fails leaves the card, as in v6, and is asked for again next time.
    const media = ready ? ready.media.filter(item => !failed.includes(item.src)) : [];
    const source = h("span", { key: "source", className: "el-unfurl-source" },
      h("span", { "aria-hidden": "true" }, "𝕏"), "x.com ");
    return withClose(close, collapsing, h("a", {
      href: url,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "el-unfurl-card",
      "data-state": ready ? "ready" : collapsing ? "collapsing" : "loading",
      "aria-busy": ready ? undefined : "true",
      onClick: openThroughHost(open),
      title: "Open post on X",
    },
    h("span", { className: "el-unfurl-body" }, ready ? [
      source,
      h("span", { key: "byline", className: "el-unfurl-byline", dir: "auto" },
        h("span", { className: "el-unfurl-author" }, ready.author),
        ready.handle && h("span", { className: "el-unfurl-handle" }, " ", ready.handle)),
      h("span", { key: "text", className: "el-unfurl-text", dir: "auto" },
        media.length ? ready.text.replace(/\s*pic\.(?:twitter|x)\.com\/\w+$/i, "") : ready.text),
    ] : [
      source,
      ...placeholderLines(["40%", "100%", "92%", "60%"]),
    ]),
    media.length > 0 && h("span", {
      className: "el-unfurl-media",
      style: { gridTemplateColumns: media.length > 1 ? "repeat(2,minmax(0,1fr))" : "minmax(0,1fr)" },
    }, media.map((item, index) => h(MediaFrame, { key: item.src, item, onFail, ...frameShape(media, index) })))));
  }

  const globe = () => h("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" },
    h("path", { d: "M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm4.9 6.2h-2.1a11 11 0 0 0-.9-4 5.5 5.5 0 0 1 3 4ZM8 2.6c.6.8 1.2 2.4 1.3 4.6H6.7C6.8 5 7.4 3.4 8 2.6ZM6.1 3.2a11 11 0 0 0-.9 4H3.1a5.5 5.5 0 0 1 3-4ZM3.1 8.8h2.1a11 11 0 0 0 .9 4 5.5 5.5 0 0 1-3-4ZM8 13.4c-.6-.8-1.2-2.4-1.3-4.6h2.6c-.1 2.2-.7 3.8-1.3 4.6Zm1.9-.6a11 11 0 0 0 .9-4h2.1a5.5 5.5 0 0 1-3 4Z" }));

  /**
   * The source row's text: the page's site name and then the real host ("The Verge · theverge.com"), or the host
   * alone when the page names none or names the host itself. A page can never replace the host it came from.
   */
  function sourceLabel(siteName: string, hostName: string): React.ReactElement[] {
    // Right-to-left so a long host loses its start, never the registrable end ("…login.attacker.com");
    // the inner bdi keeps the name itself left to right, and the tooltip holds all of it.
    const host = h("span", { key: "host", className: "el-unfurl-host", dir: "rtl", title: hostName },
      h("bdi", { dir: "ltr" }, hostName));
    const sameAsHost = !siteName || siteName.toLowerCase().replace(/^www\./, "") === hostName.toLowerCase();
    if (sameAsHost) return [host];
    return [h("span", { key: "site", className: "el-unfurl-site", dir: "auto" }, siteName),
      h("span", { key: "dot", className: "el-unfurl-dot", "aria-hidden": "true" }, "·"), host];
  }

  /**
   * Any public page: source row, title, description and the page's image, which sits full width below the
   * text when it is a large landscape image (or a video still) and as a square thumbnail on the trailing edge
   * otherwise. The page is read only once the card is on screen.
   */
  function PageCard({ pageKey, url, open, close }: PageCardProps) {
    const video = youtubeId(pageKey) !== null;
    const [page, setPage] = useState(() => readStoredPage(pageKey));
    const placeholderShown = useRef(page === undefined);
    const [gone, setGone] = useState(false);
    const [failed, onFail] = useFailedImages();
    const card = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
      let active = true;
      let observer: IntersectionObserver | null = null;
      const run = () => refreshPage(pageKey)?.then(next => {
        if (active && next !== undefined) setPage(next);
      });
      const Observer = globalThis.IntersectionObserver;
      if (typeof Observer === "function" && card.current) {
        observer = new Observer(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          // Set until the effect ends, which also stops these callbacks.
          if (!observer) return;
          observer.disconnect();
          observer = null;
          run();
        }, { rootMargin: "200px 0px" });
        observer.observe(card.current);
      } else {
        run();
      }
      return () => {
        active = false;
        observer?.disconnect();
      };
    }, [pageKey]);
    const collapsing = page?.missing === true && placeholderShown.current && !gone;
    useCollapseEnd(collapsing, setGone);
    if (page?.missing && !collapsing) return null;

    const ready = page && !page.missing ? page : null;
    const hostName = new URL(pageKey).hostname.replace(/^www\./, "");
    // An image or icon that fails leaves the card and is asked for again next time.
    const shown = ready ? { ...ready, media: ready.media.filter(item => !failed.includes(item.src)) } : null;
    const layout = shown ? pageLayout(shown) : video ? "large" : "thumb";
    const image: MediaItem | undefined = shown ? shown.media[0] : undefined;
    // A built-in mark wins over any icon; a host's known icon shows from the first frame, before the page is read.
    const builtIn = builtInSiteIconHost(new URL(pageKey).hostname);
    const iconKey = builtIn ? null : siteKey(pageKey);
    const iconSrc = iconKey === null ? null : siteIcons.get(iconKey)?.icon?.src;
    const source = h("span", { key: "source", className: "el-unfurl-source" },
      builtIn ? h(BuiltInIcon, { host: builtIn })
        : iconSrc && !failed.includes(iconSrc) ? h(IconFrame, { key: iconSrc, src: iconSrc, onFail })
          : globe(),
      ...sourceLabel(ready ? ready.siteName : "", hostName));
    const placeholderFrame = (className: string) => h("span", {
      className, style: { aspectRatio: className === "el-unfurl-frame" ? "16 / 9" : "1 / 1" },
      "data-placeholder": "", "aria-hidden": "true",
    });
    return withClose(close, collapsing, h("a", {
      ref: card,
      href: url,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "el-unfurl-card",
      "data-kind": "page",
      "data-layout": layout,
      "data-state": ready ? "ready" : collapsing ? "collapsing" : "loading",
      "aria-busy": ready ? undefined : "true",
      onClick: openThroughHost(open),
      title: "Open " + hostName,
    },
    h("span", { className: "el-unfurl-page" },
      h("span", { className: "el-unfurl-body" }, ready ? [
        source,
        h("span", { key: "title", className: "el-unfurl-title", dir: "auto" }, ready.title),
        ready.description && h("span", { key: "description", className: "el-unfurl-description", dir: "auto" }, ready.description),
      ] : [
        source,
        ...placeholderLines(["100%", "70%", "100%", "55%"]),
      ]),
      layout === "thumb" && h("span", { className: "el-unfurl-thumb" },
        image ? h(MediaFrame, { key: image.src, item: image, ratio: "1 / 1", maxBytes: PAGE_IMAGE_BYTES, onFail })
          : placeholderFrame("el-unfurl-frame el-unfurl-pending"))),
    layout === "large" && h("span", { className: "el-unfurl-media" },
      image ? h(MediaFrame, {
        key: image.src, item: image, maxBytes: PAGE_IMAGE_BYTES, onFail,
        ratio: video || !image.width ? "16 / 9" : Math.round(Math.min(image.width / image.height, 2.4) * 1000) / 1000 + " / 1",
      }) : placeholderFrame("el-unfurl-frame"))));
  }

  return { PostCard, PageCard };
}
