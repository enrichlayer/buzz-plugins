// The card Buzz draws below a message for an X post. It paints what is stored in its
// first frame, reserves its images' boxes before their bytes arrive, and fades them in (AGENTS.md, Design).
import type * as React from "react";
import type { LinkPreviewProps } from "./standard/host";
import type { ButtonUi, SmallCardUi } from "./host";
import type { Runtime } from "./runtime";
import type { MediaItem } from "./types";
import { videoThumbnail, type Videos } from "./youtube";
import { LINK_MARKS } from "./standard/link-marks";
import type { BrokerClient } from "./broker";

/** The parts of the host's React the cards use (ctx.react). */
export type CardReact = Pick<typeof React, "createElement" | "useEffect" | "useRef" | "useState">;

/** A post card: the post's ID and the link it was written as. */
export type PostCardProps = LinkPreviewProps & {
  id: string;
  close?: CardClose | undefined;
  /** The rail slot Buzz gave the card, if any, and how the card tells Buzz what it has to show (PreviewProps). */
  size?: "small" | "large" | undefined;
  report?: ((content: "loading" | "found" | "empty") => void) | undefined;
  /** Buzz's remove control for the small rail card (LinkPreviewProps.dismiss). */
  dismiss?: (() => Promise<void>) | undefined;
};
/** A YouTube video's card: the video's ID, the link it was written as, and the rail slot Buzz gave it, if any. */
export type VideoCardProps = LinkPreviewProps & {
  id: string;
  close?: CardClose | undefined;
  size?: "small" | "large" | undefined;
  dismiss?: (() => Promise<void>) | undefined;
};
/** A broker-resolved authenticated link card (generic helper-backed preview). */
export type BrokerCardProps = LinkPreviewProps & {
  close?: CardClose | undefined;
  size?: "small" | "large" | undefined;
  dismiss?: (() => Promise<void>) | undefined;
};

/** A card's X: what it says (its accessible name and tooltip) and what it does. */
export type CardClose = Readonly<{ label: "Remove preview for everyone" | "Hide preview"; run(): void }>;

type FrameShape = { ratio: string; span: boolean };

type MediaFrameProps = {
  item: MediaItem;
  ratio: string;
  span?: boolean;
  onFail: (src: string) => void;
};

function reducedMotion(): boolean {
  try {
    return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  } catch {
    return false;
  }
}

/** The X post card and the YouTube video card, drawing with `react` from what `runtime` and `videos` hold. */
export function createCards(react: CardReact, runtime: Runtime, videos: Videos, ui: ButtonUi | null, SmallCard: SmallCardUi | null = null, broker: BrokerClient | null = null): {
  useHeldImage(src: string | undefined): string | undefined;
  PostCard: React.FC<PostCardProps>;
  VideoCard: React.FC<VideoCardProps>;
  BrokerCard: React.FC<BrokerCardProps>;
} {
  const { createElement: h, useEffect, useRef, useState } = react;
  const { imageCache, held, readPost, refreshPost, holdImage } = runtime;

  /** An object URL for `src`'s bytes while the card is mounted, or undefined until (and unless) they arrive. */
  function useHeldImage(src: string | undefined): string | undefined {
    const [url, setUrl] = useState<string | undefined>(undefined);
    useEffect(() => {
      if (!src) return undefined;
      let active = true;
      let objectUrl: string | null = null;
      const hold = holdImage(src);
      hold.pending.then(blob => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      });
      return () => {
        active = false;
        hold.release();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        setUrl(undefined);
      };
    }, [src]);
    return url;
  }

  const xMark = () => h("span", { "aria-hidden": "true", className: "el-unfurl-small-mark" }, "𝕏");
  const playMark = () => h("svg", { viewBox: "0 0 16 16", width: "20", height: "20", "aria-hidden": "true", fill: "currentColor" },
    h("path", { d: "M4 2.5v11l9.5-5.5z" }));
  const lockMark = () => h("svg", { viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true", fill: "currentColor" },
    h("path", { d: "M5 7V5a3 3 0 1 1 6 0v2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2z" }));

  /** A box whose size is known before the bytes arrive; the image fades in over it. */
  function MediaFrame({ item, ratio, span, onFail }: MediaFrameProps) {
    const [src, setSrc] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
      let active = true;
      let objectUrl: string | null = null;
      const hold = holdImage(item.src);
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
      className: "el-unfurl-frame",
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

  /** The images that failed in a card, which leave it and are asked for again next time, and how one is added. */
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

  function PostCard({ id, url, open, close, size, report, dismiss }: PostCardProps) {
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
    // In Buzz's preview rail (`size` given) the slot is Buzz's: a post that is gone is reported empty, and Buzz takes
    // the slot away, instead of the card collapsing itself.
    const railed = size !== undefined;
    const missing = post?.missing === true;
    useEffect(() => { report?.(post === undefined ? "loading" : missing ? "empty" : "found"); }, [report, post, missing]);
    // Before any return: a hook that runs on some renders only would break the card's state.
    const thumb = useHeldImage(size === "small" && post && !post.missing ? post.media[0]?.src : undefined);
    const collapsing = !railed && missing && placeholderShown.current && !gone;
    useCollapseEnd(collapsing, setGone);
    if (missing && !collapsing) return null;

    const ready = post && !post.missing ? post : null;
    // Buzz's small rail card, as Buzz draws its own link cards: the post's text on one line, its author and x.com under
    // it, and the post's first photo in the tile (the X mark until it loads, or when the post has none).
    if (size === "small" && SmallCard) {
      return h(SmallCard, {
        url,
        open: () => open?.() === true,
        loading: !ready,
        dismiss,
        icon: xMark(),
        image: thumb,
        title: ready ? ready.text.replace(/\s*pic\.(?:twitter|x)\.com\/\w+$/i, "") || ready.author : "Post on X",
        caption: ready ? [ready.author, ready.handle, "x.com"].filter(Boolean).join(" · ") : "x.com",
      });
    }
    // An image that fails leaves the card, as in v6, and is asked for again next time.
    const media = ready ? ready.media.filter(item => !failed.includes(item.src)) : [];
    const source = h("span", { key: "source", className: "el-unfurl-source" },
      h("span", { "aria-hidden": "true" }, "𝕏"), "x.com ");
    // In the rail the remove control is Buzz's, in the square the card leaves it at the top right.
    return withClose(railed ? undefined : close, collapsing, h("a", {
      href: url,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "el-unfurl-card",
      "data-rail": railed ? "" : undefined,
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

  /**
   * A YouTube video's card: its thumbnail under a play mark, then one line with the title. In Buzz's preview rail
   * (`size` given, Buzz 1.0.16 and later) it fills the slot Buzz reserved, and the X is Buzz's; before the rail it keeps
   * a 16:9 frame at the card's own width. Either way its size is final in the first frame: the thumbnail fades in over
   * the frame and the title replaces a placeholder line of the same height.
   */
  function VideoCard({ id, url, open, close, size, dismiss }: VideoCardProps) {
    const [video, setVideo] = useState(() => videos.read(id));
    const [src, setSrc] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    useEffect(() => {
      let active = true;
      videos.refresh(id, url).then(next => { if (active && next !== undefined) setVideo(next); });
      return () => { active = false; };
    }, [id, url]);
    useEffect(() => {
      let active = true;
      let objectUrl: string | null = null;
      const hold = holdImage(videoThumbnail(url, id));
      hold.pending.then(blob => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      });
      return () => {
        active = false;
        hold.release();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }, [id, url]);
    const title = video?.title;
    if (size === "small" && SmallCard) {
      return h(SmallCard, {
        url,
        open: () => open?.() === true,
        loading: !video,
        dismiss,
        icon: playMark(),
        image: src ?? undefined,
        title: title ?? "YouTube video",
        caption: "YouTube",
      });
    }
    const card = h("a", {
      href: url,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "el-unfurl-card el-unfurl-video",
      "data-rail": size ? "" : undefined,
      "data-state": video ? "ready" : "loading",
      "aria-busy": video ? undefined : "true",
      onClick: openThroughHost(open),
      title: "Open video on YouTube",
    },
    h("span", { className: "el-unfurl-frame el-unfurl-video-frame" },
      src && h("img", { src, alt: "", "data-loaded": loaded ? "" : undefined, onLoad: () => setLoaded(true), onError: () => setSrc(null) }),
      h("span", { className: "el-unfurl-play", "aria-hidden": "true" },
        h("svg", { viewBox: "0 0 16 16" }, h("path", { d: "M4 2.5v11l9.5-5.5z" })))),
    h("span", { className: "el-unfurl-video-caption", dir: "auto" },
      video ? h("span", { className: "el-unfurl-author" }, title ?? "YouTube video") : h("span", { className: "el-unfurl-line", style: { width: "60%" } })));
    // In the rail the remove control is Buzz's, in the square the card leaves it at the top right.
    return size ? card : withClose(close, false, card);
  }

  function BrokerCard({ url, open, close, size, dismiss }: BrokerCardProps) {
    const [resolved, setResolved] = useState(() => broker?.read(url));
    useEffect(() => {
      if (!broker) return undefined;
      let active = true;
      const refresh = () => {
        broker.load(url).then(next => { if (active) setResolved(next); });
      };
      const onReturn = () => {
        if (document.visibilityState !== "hidden" && broker.read(url) === undefined) refresh();
      };
      refresh();
      if (typeof window !== "undefined") {
        window.addEventListener("focus", onReturn);
        document.addEventListener("visibilitychange", onReturn);
      }
      return () => {
        active = false;
        if (typeof window !== "undefined") {
          window.removeEventListener("focus", onReturn);
          document.removeEventListener("visibilitychange", onReturn);
        }
      };
    }, [url]);
    if (resolved === null) return null;
    let hostLabel = "Link";
    try { hostLabel = new URL(url).hostname; } catch {}
    const caption = resolved
      ? [resolved.provider, resolved.badge, resolved.subtitle].filter(Boolean).join(" · ") || hostLabel
      : hostLabel;
    if (size === "small" && SmallCard) {
      return h(SmallCard, {
        url: resolved?.url ?? url,
        open: () => open?.() === true,
        loading: resolved === undefined,
        dismiss,
        icon: resolved?.provider === "Intercom" ? h("svg", { viewBox: "0 0 24 24", width: 20, height: 20, "aria-hidden": true, fill: "currentColor" },
          h("path", { d: LINK_MARKS.intercom, fillRule: "evenodd" })) : lockMark(),
        title: resolved?.title ?? hostLabel,
        caption,
      });
    }
    const card = h("a", {
      href: resolved?.url ?? url,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "el-unfurl-card",
      "data-rail": size ? "" : undefined,
      "data-state": resolved ? "ready" : "loading",
      "aria-busy": resolved ? undefined : "true",
      onClick: openThroughHost(open),
      title: resolved ? `Open on ${resolved.provider ?? hostLabel}` : `Loading preview for ${hostLabel}`,
    },
    h("span", { className: "el-unfurl-author", dir: "auto" }, resolved?.title ?? hostLabel),
    resolved && (resolved.subtitle || resolved.badge) && h("span", { className: "el-unfurl-text", dir: "auto" }, caption));
    return size ? card : withClose(close, false, card);
  }

  return { PostCard, VideoCard, BrokerCard, useHeldImage };
}
