import type { Context } from "@buzz/author";
import { IMAGE_CACHE_NAME } from "./constants";
import { createCards } from "./cards";
import {
  hasLinkRenderers, linkPreviews, navigationService, relayService, settingsCardsService, switchUi, type UnfurlHost,
} from "./host";
import { openImageCache } from "./image-cache";
import { normalisePageUrl, previewsPage, siteKey } from "./links";
import { createRuntime } from "./runtime";
import { builtInSiteIconHost } from "./site-icons";
import { createPageStore, createPostStore, createSiteIconStore } from "./store";
import { localStorageOrUndefined } from "./standard/storage";
import { createQuietChannels } from "./quiet";
import { createQuietSettings } from "./settings-card";
import { createShortLinkText, shortLink } from "./short-links";
import { CARD_CSS, LINK_CSS, SETTINGS_CSS } from "./styles";
import type { ImageOwner, StoreStorage } from "./types";
import { postId } from "./x";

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
  const owners: ImageOwner[] = [];
  const store = createPostStore({ storage, imageCache, now, peers: owners });
  const pages = createPageStore({ storage, imageCache, now, peers: owners });
  const siteIcons = createSiteIconStore({ storage, imageCache, now, peers: owners });
  owners.push(store, pages, siteIcons);
  // Pages stored by v12 and earlier kept their own icon: it becomes their host's, unless the host has one or a built-in mark.
  let pagesMoved = false;
  for (const [key, record] of pages.posts) {
    if (!record.icon) continue;
    const origin = siteKey(key);
    if (origin && !builtInSiteIconHost(new URL(key).hostname) && !siteIcons.posts.get(origin)?.icon) {
      siteIcons.set(origin, { url: origin, icon: { ...record.icon }, checkedAt: record.checkedAt });
    }
    delete record.icon;
    pagesMoved = true;
  }
  if (pagesMoved) pages.save();
  // A cache recorded over the budget (an older version's, or any other) is trimmed at start, least recently viewed first.
  store.enforceImageCap();
  const runtime = createRuntime({ ctx, now, imageCache, store, pages, siteIcons, owners });
  store.reconcile().catch(() => {});

  if (typeof document !== "undefined") {
    const sheet = document.createElement("style");
    sheet.textContent = CARD_CSS + SETTINGS_CSS + LINK_CSS;
    document.head.append(sheet);
    ctx.effect?.(() => () => sheet.remove());
  }

  const { PostCard, PageCard } = createCards({ createElement, useEffect, useRef, useState }, runtime);
  const h = createElement;
  const host: UnfurlHost = ctx.host;

  // Channels the person (or the team default) made quiet: no card there, so nothing is fetched for it either.
  const quiet = createQuietChannels({
    storage,
    events: typeof globalThis.window?.addEventListener === "function" ? globalThis.window : null,
    navigation: () => navigationService(ctx),
    relay: () => relayService(ctx),
  });
  /** Whether cards are quiet in the conversation this window shows, read in the first render and kept current. */
  const useQuiet = () => useSyncExternalStore(quiet.subscribe, quiet.here, quiet.here);

  // A catch-all behind every other preview: Buzz draws one card per link, the lowest order winning, so X
  // posts (-10) and any plugin at the default order (0), such as Linear issues, keep their own cards.
  // Buzz 1.0.11 and later have host.readPage; without it there is no generic card.
  if (typeof host?.readPage === "function") {
    linkPreviews(ctx).registerLinkPreview({
      id: "pages",
      title: "Web pages",
      order: 100,
      matches: previewsPage,
      component({ url, open }) {
        const quietHere = useQuiet();
        const pageKey = previewsPage(url) ? normalisePageUrl(url) : null;
        return pageKey && !quietHere ? h(PageCard, { key: pageKey, pageKey, url, open }) : null;
      },
    });
  }

  linkPreviews(ctx).registerLinkPreview({
    id: "twitter",
    title: "X posts",
    order: -10,
    matches: url => postId(url) !== null,
    component({ url, open }) {
      const quietHere = useQuiet();
      const id = postId(url);
      return id && !quietHere ? h(PostCard, { key: id, id, url, open }) : null;
    },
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
  }
}
