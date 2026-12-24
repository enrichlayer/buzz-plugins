import type { Context } from "@buzz/author";
import { IMAGE_CACHE_NAME } from "./constants";
import { createCards, type CardClose } from "./cards";
import { createHiddenCards } from "./hidden";
import {
  buttonUi, smallCardUi, readsPages, webRenderer, type PreviewProps, type WebRenderer, hasLinkRenderers, linkPreviews, navigationService, relayService, settingsCardsService, switchUi,
} from "./host";
import { openImageCache } from "./image-cache";
import { productVariant, createProducts, type Product } from "./product";
import { createRecovery, teamUrl, type Page } from "./web";
import { createRuntime } from "./runtime";
import { createPostStore } from "./store";
import { localStorageOrUndefined } from "./standard/storage";
import { createQuietChannels, relayScope } from "./quiet";
import { createQuietSettings } from "./settings-card";
import { createShortLinkText, shortLink } from "./short-links";
import { CARD_CSS, CLOSE_CSS, LINK_CSS, SETTINGS_CSS } from "./styles";
import type { StoreStorage } from "./types";
import { postId } from "./x";
import { createVideos, youtubeId } from "./youtube";
import { privatePreviews } from "./private";
import { createBrokerClient } from "./broker";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export function apply(ctx: Context): void {
  announceVersion();
  const { createElement, useEffect, useId, useRef, useState, useSyncExternalStore } = ctx.react;
  const now = () => Date.now();
  // Storage can be blocked; posts then last for this session.
  const storage: StoreStorage | null = localStorageOrUndefined() ?? null;
  // Image bytes are cached only beside a stored post that owns them: with no storage, none are kept.
  const imageCache = storage ? openImageCache() : null;
  if (!storage) {
    try {
      globalThis.caches?.delete?.(IMAGE_CACHE_NAME)?.catch?.(() => {});
    } catch {
      // No Cache API.
    }
  }
  const store = createPostStore({ storage, imageCache, now });
  // Page cards are Buzz's own now (bundled Link previews): what versions up to 1.7 stored for theirs is dropped. Their
  // images leave the Cache API with reconcile() below, which removes what no stored post shows.
  try {
    for (const key of ["enrichlayer.unfurl.pages.v1", "enrichlayer.unfurl.icons.v1"]) localStorageOrUndefined()?.removeItem(key);
  } catch {
    // Storage is blocked: nothing was stored.
  }
  // A cache recorded over the budget (an older version's, or any other) is trimmed at start, least recently viewed first.
  store.enforceImageCap();
  const runtime = createRuntime({ ctx, now, imageCache, store, owners: [store] });
  store.reconcile().catch(() => {});

  if (typeof document !== "undefined") {
    const sheet = document.createElement("style");
    sheet.textContent = CARD_CSS + SETTINGS_CSS + LINK_CSS + CLOSE_CSS;
    document.head.append(sheet);
    ctx.effect?.(() => () => sheet.remove());
  }

  const videos = createVideos(() => ctx.host);
  const team = privatePreviews(ctx);
  const broker = createBrokerClient(() => ctx.host, now, team);
  const brokerReady = broker.refreshHosts().then(() => true, () => false);
  const SmallCard = smallCardUi(ctx);
  const { PostCard, VideoCard, BrokerCard, useHeldImage } = createCards({ createElement, useEffect, useRef, useState }, runtime, videos, buttonUi(ctx), SmallCard, broker);
  const h = createElement;

  const windowEvents = typeof globalThis.window?.addEventListener === "function" ? globalThis.window : null;
  // Channels the person (or the team default) made quiet: no card there, so nothing is fetched for it either.
  const quiet = createQuietChannels({
    storage,
    events: windowEvents,
    navigation: () => navigationService(ctx),
    relay: () => relayService(ctx),
  });
  /** Whether cards are quiet in the conversation this window shows, read in the first render and kept current. */
  const useQuiet = () => useSyncExternalStore(quiet.subscribe, quiet.here, quiet.here);

  // Cards the person hid for themselves, per community (the relay's), message and link.
  const hidden = createHiddenCards({
    storage,
    events: windowEvents,
    scope: () => {
      try {
        const snapshot = relayService(ctx)?.snapshot();
        return (snapshot && relayScope(snapshot)) ?? "";
      } catch {
        return "";
      }
    },
  });
  /**
   * A card's X and whether the person hid it. On a message the person may edit, Buzz's `dismiss` rewrites the link
   * as <url> in it, an ordinary edit, so no one gets the card; anywhere else (or if Buzz refuses that edit) the X hides
   * the card for this person on this device. A card outside a message (no messageId) has no X.
   */
  const useClose = (url: string, messageId: string | undefined, dismiss: (() => Promise<void>) | undefined) => {
    const read = () => messageId !== undefined && hidden.has(messageId, url);
    const isHidden = useSyncExternalStore(hidden.subscribe, read, read);
    if (messageId === undefined) return { isHidden, close: undefined };
    const hide = () => hidden.hide(messageId, url);
    const close: CardClose = dismiss
      ? { label: "Remove preview for everyone", run: () => { dismiss().catch(hide); } }
      : { label: "Hide preview", run: hide };
    return { isHidden, close };
  };

  // X posts go before the default order (0), where a plugin such as Linear draws its own cards, and before Buzz's
  // own web page cards (bundled Link previews, order 100), which draw every other public page.
  linkPreviews(ctx).registerLinkPreview({
    id: "twitter",
    title: "X posts",
    order: -10,
    matches: url => postId(url) !== null,
    // In Buzz's preview rail (Buzz 1.0.16 and later) the card has Buzz's small slot, final in the first frame, drawn with Buzz's
    // own SmallCard: the post's text on one line, its author under it, its first photo in the tile.
    rail: true,
    sizes: () => ({ small: true, prefer: "small" }),
    component({ url, open, messageId, dismiss, size, report }) {
      const quietHere = useQuiet();
      const { isHidden, close } = useClose(url, messageId, dismiss);
      const id = postId(url);
      return id && !quietHere && !isHidden ? h(PostCard, { key: id, id, url, open, close, size, report, dismiss }) : null;
    },
  });

  // YouTube videos: Buzz labels the link inline and draws it no card (bundled/links, bundled/link-previews), so this
  // one is el-unfurl's, in Buzz's preview rail (Buzz 1.0.16 and later): Buzz's small card, final in the first frame.
  linkPreviews(ctx).registerLinkPreview({
    id: "youtube",
    title: "YouTube videos",
    order: -10,
    matches: url => youtubeId(url) !== null,
    rail: true,
    sizes: () => ({ small: true, prefer: "small" }),
    component({ url, open, messageId, dismiss, size }) {
      const quietHere = useQuiet();
      const { isHidden, close } = useClose(url, messageId, dismiss);
      const id = youtubeId(url);
      return id && !quietHere && !isHidden ? h(VideoCard, { key: id, id, url, open, close, size, dismiss }) : null;
    },
  });

  // Register after discovery so Buzz re-evaluates links already on screen.
  let disposed = false;
  ctx.effect?.(() => () => { disposed = true; });
  void brokerReady.then(ready => {
    if (!ready || disposed) return;
    linkPreviews(ctx).registerLinkPreview({
      id: "authenticated-broker",
      title: "Authenticated link previews",
      order: -5,
      ...(broker.previewDrafts ? { drafts: true as const } : {}),
      matches: url => broker.matches(url),
      rail: true,
      sizes: () => ({ small: true, prefer: "small" }),
      component({ url, open, messageId, dismiss, size }) {
        const quietHere = useQuiet();
        const { isHidden, close } = useClose(url, messageId, dismiss);
        const connection = team.useConnection();
        return (messageId || !broker.customer(url)) && broker.matches(url) && !quietHere && !isHidden ? h(BrokerCard, { key: connection + url, url, open, close, size, dismiss }) : null;
      },
    });
  });

  // Older hosts keep their own web card. A variant never changes the link Buzz opens or dismisses.
  if (SmallCard && readsPages(ctx.host)) {
    const recoverPublic = createRecovery(ctx.host);
    // Discovery may finish after Buzz has already mounted the native web card.
    const recover = async (url: string) =>
      (await brokerReady) && !broker.matches(url) ? recoverPublic(url) : null;
    const readProduct = createProducts(ctx.host, recover);
    const ProductCard = ({ url, open, dismiss }: { url: string; open: () => boolean; dismiss: (() => Promise<void>) | undefined }) => {
      const [product, setProduct] = useState<Product>();
      const image = useHeldImage(product?.image);
      useEffect(() => {
        let active = true;
        const variant = productVariant(url);
        if (variant) void readProduct(variant).then(value => { if (active) setProduct(value); });
        return () => { active = false; };
      }, [url]);
      return h(SmallCard, {
        url, open, dismiss, loading: !product, image, title: product?.title,
        caption: new URL(url).hostname.replace(/^www\./, ""),
      });
    };
    linkPreviews(ctx).registerLinkPreview({
      id: "product-variant",
      title: "Product variants",
      order: 90,
      matches: url => productVariant(url) !== null,
      rail: true,
      sizes: () => ({ small: true, prefer: "small" }),
      component({ url, open, messageId, dismiss }) {
        const quietHere = useQuiet();
        const { isHidden } = useClose(url, messageId, dismiss);
        return quietHere || isHidden ? null : h(ProductCard, { key: url, url, open: () => open?.() === true, dismiss });
      },
    });

    // Let Buzz render first. Its "empty" report covers failed reads and title-only cards.
    // Preserve the native component, including draft removal, unless recovery succeeds.
    const WebCard = ({ native, ...props }: PreviewProps & { native: WebRenderer }) => {
      const [state, setState] = useState<"loading" | "found" | "empty">("loading");
      const [page, setPage] = useState<Page | null>();
      const image = useHeldImage(page?.image);
      const { url, report } = props;
      useEffect(() => {
        if (state !== "empty") return;
        let active = true;
        void recover(url).then(result => { if (active) setPage(result); });
        return () => { active = false; };
      }, [state, url]);
      const status = state !== "empty" ? state : page === undefined ? "loading" : page ? "found" : "empty";
      useEffect(() => { report?.(status); }, [report, status]);
      if (!page || state !== "empty") return h(native.component, { ...props, report: setState });
      return h(SmallCard, {
        url, open: () => props.open?.() === true, dismiss: props.dismiss, image,
        title: page.title, caption: new URL(url).hostname.replace(/^www\./, ""),
      });
    };
    linkPreviews(ctx).registerLinkPreview({
      id: "web-recovery",
      title: "Recover empty web previews",
      order: 99,
      drafts: true,
      matches: url => !!teamUrl(url) && !!webRenderer(ctx)?.matches(url),
      component(props) {
        const quietHere = useQuiet();
        const native = webRenderer(ctx);
        if (!native) return null;
        if (!props.messageId || quietHere) return h(native.component, props);
        return h(WebCard, { ...props, native, key: props.url });
      },
    });
  }

  // A Linear issue link gets no card. Linear answers a page read with its sign-in page, so Buzz's web page card
  // (bundled Link previews, order 100) shows only the site ("Linear", linear.app) under a link that already reads as
  // the issue's key. A renderer at the default order that draws nothing leaves the link without a card, in a message
  // and in the composer's draft (bundled/link-previews/README.md, For plugin authors). Not affected by quiet channels.
  linkPreviews(ctx).registerLinkPreview({
    id: "linear-no-card",
    title: "Linear issue links",
    order: 0,
    matches: url => shortLink(url)?.site === "linear",
    component: () => null,
  });

  // Linear issue, Intercom conversation and GitLab merge request and issue links read as short names inside Buzz's
  // own link (Buzz 1.0.11 and later; without registerLink they stay as Buzz draws them). Not affected by quiet channels.
  const conversation: unknown = ctx.conversation;
  if (hasLinkRenderers(conversation)) {
    conversation.registerLink({
      id: "short-links",
      title: "Short link names",
      matches: url => shortLink(url) !== null,
      order: url => shortLink(url)?.order ?? 0,
      className: "el-unfurl-link",
      component: createShortLinkText({ createElement }),
    });
  }

  // The person's quiet channels, in Buzz's Settings for the selected community, built from Buzz's own switch.
  const cards = settingsCardsService(ctx);
  const ui = switchUi(ctx);
  if (cards && ui) {
    const loadChannels = () => {
      try {
        relayService(ctx)?.snapshot().session.channels.ensureList();
      } catch {
        // The card says the channels are not there yet.
      }
    };
    cards.register({
      id: "quiet-channels",
      title: "el-unfurl link previews",
      component: createQuietSettings({ createElement, useEffect, useId, useState }, quiet, ui, loadChannels),
    });
    if (buttonUi(ctx)) cards.register({ id: "private-previews", title: "Private link previews", component: team.Settings });
  }
}
