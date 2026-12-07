import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ANIMATED_KEEP_BYTES, animatedImage, apply, createPageStore, downscaleImage, ICON_SIDE, IMAGE_SIDE, createPostStore, createSiteIconStore, fetchPage, imageFits, imageSize, MAX_ICON_PIXELS, MAX_IMAGE_PIXELS,
  MISSING_PAGE_REFRESH_MS, normalisePageUrl, oneTimeLink, PAGE_STORE_KEY, previewsPage, REFRESH_AFTER_MS, SITE_ICON_STORE_KEY,
  builtInSiteIconHost, MAX_IMAGE_CACHE_BYTES, MAX_SITE_ICON_BYTES, MAX_SITE_ICONS, SITE_ICON_REFRESH_MS,
} from "./plugin.ts";
import { host as context, present, storage as fakeStorage, type BytesReply, type PageReply, type Renderer } from "./fakes.ts";
/** A stored image, as the stores write it. */
type StoredImage = { src: string; bytes?: number; viewedAt?: number; width?: number; height?: number };
/** The page store as JSON: pages as [url, record] pairs. */
type PageStore = { posts: [string, { missing?: boolean; checkedAt: number; media: StoredImage[]; icon?: StoredImage }][] };
/** The site icon store as JSON: hosts as [origin, record] pairs. */
type IconStore = { posts: [string, { missing?: boolean; checkedAt: number; icon: StoredImage }][] };

/** A PNG header naming `width` × `height`: enough for the card to size its image box. */
function png(width: number, height: number) {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

const NEWS = "https://news.example.org/2026/12/05/story";
const NEWS_PAGE = {
  status: 200,
  preview: {
    title: "Council approves <b>new</b> tram line",
    description: "The line opens in 2028 and links the harbour to the university.",
    siteName: "The Daily Example",
    image: "https://cdn.example.org/story.jpg",
    icon: "https://news.example.org/icon.png",
  },
};
const SO = "https://stackoverflow.com/questions/111/how-do-i-undo-a-commit";
const SO_PAGE = {
  status: 200,
  preview: {
    title: "How do I undo the most recent local commits in Git?",
    description: "I accidentally committed the wrong files to Git, but didn't push the commit to the server yet.",
    siteName: "Stack Overflow",
    icon: "https://cdn.sstatic.net/so/apple-touch-icon.png",
  },
};
const YOUTUBE = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
/** Where a YouTube video's card is read from: its music.youtube.com watch page (pages.ts fetchVideoPage). */
const YOUTUBE_READ = "https://music.youtube.com/watch?v=dQw4w9WgXcQ";
const YOUTUBE_PAGE = {
  status: 200,
  preview: { title: "A video", siteName: "YouTube", image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" },
};
const IMAGES: Record<string, Uint8Array> = {
  "https://cdn.example.org/story.jpg": png(1200, 630),
  "https://news.example.org/icon.png": png(32, 32),
  "https://cdn.sstatic.net/so/apple-touch-icon.png": png(180, 180),
  "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg": png(480, 360),
  "https://cdn.example.org/square.png": png(316, 316),
};

function setup(t: TestContext, { pages = {}, readPage, requestBytes, stored, host: hostOverride }: {
  pages?: Record<string, PageReply>; readPage?: (url: string) => PageReply | Promise<PageReply>;
  requestBytes?: (url: string) => BytesReply | Promise<BytesReply>; stored?: unknown[]; host?: object;
} = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (stored) localStorage.setItem(PAGE_STORE_KEY, JSON.stringify({ v: 1, posts: stored }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const key of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT", "IntersectionObserver"]) Reflect.deleteProperty(globalThis, key);
  });
  const reads: string[] = [];
  const bytes: string[] = [];
  let renderers: Record<string, Renderer & { order: number }> = {};
  const host = hostOverride ?? {
    async request() { throw new Error("no X request expected"); },
    async readPage(url: string, options: unknown) {
      reads.push(url);
      assert.deepEqual(options, { timeoutMs: 10_000 });
      if (readPage) return readPage(url);
      return pages[url] ?? { status: 404 };
    },
    async requestBytes({ url, maxBytes }: { url: string; maxBytes: number }) {
      bytes.push(url);
      assert.ok(maxBytes <= 2 * 1024 * 1024);
      if (requestBytes) return requestBytes(url);
      return IMAGES[url]
        ? { status: 200, headers: { "content-type": "image/png" }, body: IMAGES[url] }
        : { status: 404, headers: {}, body: new Uint8Array() };
    },
  };
  const restart = () => {
    renderers = {};
    apply(context({ react: React, conversation: { registerLinkPreview(value: Renderer & { order: number }) { renderers[value.id] = value; } }, host }));
  };
  restart();
  const element = (url: string, key = url) => React.createElement(present(renderers.pages).component, { key, url, open: () => false });
  const settle = () => React.act(() => new Promise(resolve => setTimeout(resolve, 0)));
  return { root, reads, bytes, element, restart, settle, renderers: () => renderers };
}

test("a news page shows its source, title, description and a large image below, fetched only through the host", async t => {
  const { root, reads, bytes, element, settle } = setup(t, { pages: { [NEWS]: NEWS_PAGE } });
  await React.act(() => root.render(element(NEWS)));
  await settle();
  await settle();
  const card = present(document.querySelector<HTMLElement>("a.el-unfurl-card"));
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "large");
  assert.equal(card.getAttribute("href"), NEWS);
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-site")).textContent, "The Daily Example");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "news.example.org");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-title")).textContent, "Council approves <b>new</b> tram line");
  assert.equal(card.querySelector("b, script"), null, "page text is never parsed as HTML");
  assert.match(present(card.querySelector<HTMLElement>(".el-unfurl-description")).textContent, /harbour/);
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-media .el-unfurl-frame")).style.aspectRatio, "1.905 / 1");
  assert.equal(card.querySelector(".el-unfurl-thumb"), null);
  assert.ok(card.querySelector(".el-unfurl-icon img"));
  for (const img of document.images) assert.match(img.src, /^blob:/, "no remote src reaches the page");
  assert.deepEqual(reads, [NEWS]);
  assert.deepEqual(bytes.sort(), ["https://cdn.example.org/story.jpg", "https://news.example.org/icon.png"]);
  assert.equal(document.querySelectorAll("a").length, 1);
  assert.equal(document.querySelector("a a, a button"), null);
});

test("a Stack Overflow question with only an icon has no image box; a small square image becomes a thumbnail", async t => {
  const square = "https://blog.example.org/post";
  const { root, element, settle } = setup(t, {
    pages: {
      [SO]: SO_PAGE,
      [square]: { status: 200, preview: { title: "Square", image: "https://cdn.example.org/square.png" } },
    },
  });
  await React.act(() => root.render([element(SO), element(square)]));
  await settle();
  await settle();
  const [so, thumb] = document.querySelectorAll<HTMLElement>("a.el-unfurl-card");
  assert.equal(so.dataset.layout, "none");
  assert.equal(present(so.querySelector<HTMLElement>(".el-unfurl-site")).textContent, "Stack Overflow");
  assert.equal(present(so.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "stackoverflow.com");
  assert.equal(present(so.querySelector<HTMLElement>(".el-unfurl-title")).textContent, SO_PAGE.preview.title);
  assert.ok(so.querySelector('.el-unfurl-icon[data-site-icon="stackoverflow.com"] svg'), "the built-in mark, not the declared icon");
  assert.equal(so.querySelector(".el-unfurl-frame, .el-unfurl-thumb"), null);
  assert.equal(thumb.dataset.layout, "thumb");
  assert.equal(thumb.querySelector(".el-unfurl-site"), null);
  assert.equal(present(thumb.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "blog.example.org", "the host name stands in for a site name");
  assert.ok(thumb.querySelector(".el-unfurl-thumb .el-unfurl-frame img"));
  assert.equal(thumb.querySelector(".el-unfurl-description"), null);
});

test("a YouTube link shows its still full width with the quiet play mark", async t => {
  const { root, reads, element, settle } = setup(t, { pages: { [YOUTUBE_READ]: YOUTUBE_PAGE } });
  const first = renderToStaticMarkup(element(YOUTUBE + "&si=share"));
  assert.match(first, /data-layout="large"/, "the placeholder reserves the video's box");
  await React.act(() => root.render(element(YOUTUBE + "&si=share")));
  await settle();
  await settle();
  assert.deepEqual(reads, [YOUTUBE_READ]);
  const card = present(document.querySelector<HTMLElement>("a.el-unfurl-card"));
  assert.equal(card.dataset.layout, "large");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-frame")).style.aspectRatio, "16 / 9");
  assert.equal(card.querySelectorAll(".el-unfurl-play[aria-hidden=true]").length, 1);
});

test("a page without a title folds its placeholder away and is not asked again until the short wait passes", async t => {
  const bare = "https://bare.example.org/";
  const { root, reads, element, restart, settle } = setup(t, { pages: { [bare]: { status: 200, preview: { description: "no title" } } } });
  await React.act(() => root.render(element(bare)));
  await settle();
  assert.equal(present(document.querySelector<HTMLElement>("a")).dataset.state, "collapsing");
  await React.act(() => new Promise(resolve => setTimeout(resolve, 250)));
  assert.equal(document.querySelector("a"), null);
  await settle();
  // the page store, read as JSON: its pages as [url, record] pairs
  const saved = (JSON.parse(present(localStorage.getItem(PAGE_STORE_KEY))) as PageStore).posts;
  assert.equal(saved.length, 1);
  assert.equal(saved[0][1].missing, true);
  await React.act(() => root.render(null));
  restart();
  await React.act(() => root.render(element(bare, "again")));
  await settle();
  assert.equal(document.querySelector("a"), null, "no placeholder for a page known to have no card");
  assert.deepEqual(reads, [bare]);
  let at = 0;
  const store = createPageStore({ storage: localStorage, now: () => at });
  at = saved[0][1].checkedAt + MISSING_PAGE_REFRESH_MS - 1;
  assert.equal(store.stale(present(store.posts.get(bare))), false);
  at += 1;
  assert.equal(store.stale(present(store.posts.get(bare))), true);
});

test("redirects are followed one checked hop at a time and never into a private name or plain http", async () => {
  const reads: string[] = [];
  const host = (pages: Record<string, PageReply>) => ({ async readPage(url: string) { reads.push(url); return pages[url] ?? { status: 404 }; } });
  const fields = await fetchPage(host({
    "https://short.example.net/x": { status: 301, location: "/y" },
    "https://short.example.net/y": { status: 302, location: "https://site.example.org/z" },
    "https://site.example.org/z": { status: 200, preview: { title: "Landed", image: "/i.png", icon: "http://site.example.org/i.ico" } },
  }), "https://short.example.net/x");
  assert.deepEqual(fields, { title: "Landed", description: "", siteName: "", image: "https://site.example.org/i.png", icon: null });
  assert.deepEqual(reads, ["https://short.example.net/x", "https://short.example.net/y", "https://site.example.org/z"]);
  for (const location of ["https://intranet.local/a", "http://site.example.org/", "https://10.0.0.2/", "https://localhost/", "https://[::1]/", "https://host:8443/"]) {
    reads.length = 0;
    assert.equal(await fetchPage(host({ "https://a.example.org/": { status: 301, location } }), "https://a.example.org/"), null);
    assert.equal(reads.length, 1, location + " is never asked");
  }
  const loop = { async readPage(url: string) { reads.push(url); return { status: 302, location: url + "a" }; } };
  reads.length = 0;
  assert.equal(await fetchPage(loop, "https://loop.example.org/"), null);
  assert.equal(reads.length, 5);
  await assert.rejects(fetchPage({ async readPage() { return { status: 503 }; } }, "https://a.example.org/"));
});

test("a slow page shows a placeholder of the card's box, then the page in the same element with one change", async t => {
  let answer: ((value: PageReply) => void) | undefined;
  const { root, element, settle } = setup(t, { readPage: () => new Promise<PageReply>(resolve => { answer = resolve; }) });
  await React.act(() => root.render(element(NEWS)));
  const card = present(document.querySelector<HTMLElement>("a"));
  assert.equal(card.dataset.state, "loading");
  assert.equal(card.getAttribute("aria-busy"), "true");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "news.example.org");
  assert.equal(card.querySelectorAll(".el-unfurl-line").length, 4);
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-thumb [data-placeholder]")).style.aspectRatio, "1 / 1");
  const states: string[] = [];
  new window.MutationObserver(() => states.push(card.dataset.state + "/" + card.dataset.layout))
    .observe(card, { attributes: true, attributeFilter: ["data-state", "data-layout"] });
  await React.act(async () => { present(answer)(NEWS_PAGE); });
  await settle();
  await settle();
  assert.equal(document.querySelector("a"), card);
  assert.deepEqual([...new Set(states)], ["ready/large"], "text and image box arrive in one render");
  assert.equal(present(card.querySelector<HTMLElement>(".el-unfurl-media .el-unfurl-frame")).style.aspectRatio, "1.905 / 1");
});

test("a stored page paints in the first render and is not read again within a day", async t => {
  const record = {
    url: NEWS, title: "Stored title", description: "Stored description", siteName: "The Daily Example", video: false,
    media: [{ src: "https://cdn.example.org/story.jpg", alt: "", video: false, width: 1200, height: 630 }],
    icon: { src: "https://news.example.org/icon.png" }, checkedAt: Date.now(),
  };
  const { root, reads, element, settle } = setup(t, { stored: [[NEWS, record]] });
  const first = renderToStaticMarkup(element(NEWS + "?utm_source=chat#top"));
  assert.match(first, /data-state="ready"/);
  assert.match(first, /Stored title/);
  assert.match(first, /aspect-ratio:1.905 \/ 1/);
  assert.doesNotMatch(first, /<img/);
  await React.act(() => root.render(element(NEWS)));
  await settle();
  assert.deepEqual(reads, []);
  assert.equal(present(document.querySelector<HTMLElement>(".el-unfurl-title")).textContent, "Stored title");
});

test("a stale page refreshes in the background and keeps its card when the refresh fails", async t => {
  const record = { url: SO, title: "Old title", description: "", siteName: "", video: false, media: [], checkedAt: Date.now() - REFRESH_AFTER_MS };
  const { root, reads, element, settle } = setup(t, { stored: [[SO, record]], readPage: () => Promise.reject(new Error("offline")) });
  await React.act(() => root.render(element(SO)));
  await settle();
  assert.deepEqual(reads, [SO]);
  assert.equal(present(document.querySelector<HTMLElement>(".el-unfurl-title")).textContent, "Old title");
  await settle();
  // the page store, read as JSON: its pages as [url, record] pairs
  const [[, saved]] = (JSON.parse(present(localStorage.getItem(PAGE_STORE_KEY))) as PageStore).posts;
  assert.ok(Date.now() - saved.checkedAt < 5_000, "the next try waits another day");
});

test("poisoned storage is dropped record by record", () => {
  const good = { url: SO, title: "Fine", description: "", siteName: "", video: false, media: [], checkedAt: 1 };
  const bad = [
    ["https://stackoverflow.com/other", good],
    [SO + "?utm_source=x", { ...good, url: SO + "?utm_source=x" }],
    ["http://plain.example.org/", { ...good, url: "http://plain.example.org/" }],
    ["https://intranet.local/", { ...good, url: "https://intranet.local/" }],
    ["https://a.example.org/", { ...good, url: "https://a.example.org/", title: "x".repeat(301) }],
    ["https://b.example.org/", { ...good, url: "https://b.example.org/", title: "bell\u0007" }],
    ["https://c.example.org/", { ...good, url: "https://c.example.org/", media: [{ src: "http://c.example.org/a.png" }] }],
    ["https://d.example.org/", { ...good, url: "https://d.example.org/", icon: { src: "https://10.1.1.1/i.png" } }],
    ["https://e.example.org/", { ...good, url: "https://e.example.org/", media: [{ src: "https://e.example.org/1.png" }, { src: "https://e.example.org/2.png" }] }],
    ["https://f.example.org/", { ...good, url: "https://f.example.org/", title: { toString: () => "x" } }],
    ["https://g.example.org/", { ...good, url: "https://g.example.org/", checkedAt: "1" }],
    ["https://h.example.org/", null],
  ];
  const storage = new Map([[PAGE_STORE_KEY, JSON.stringify({ v: 1, posts: [...bad, [SO, good]] })]]);
  const store = createPageStore({ storage: { getItem: key => storage.get(key) ?? null, setItem() {} }, now: () => 1 });
  assert.deepEqual([...store.posts.keys()], [SO]);
  assert.deepEqual(store.posts.get(SO), good);
  for (const value of ["{", "[]", JSON.stringify({ v: 2, posts: [[SO, good]] })]) {
    assert.equal(createPageStore({ storage: fakeStorage({ getItem: () => value }), now: () => 1 }).posts.size, 0);
  }
});

test("tracking parameters and fragments collapse to one read of the clean address", async t => {
  assert.equal(normalisePageUrl("https://News.Example.org/a?utm_source=x&id=7&fbclid=1&gclid=2#top"), "https://news.example.org/a?id=7");
  assert.equal(normalisePageUrl("https://open.example.com/track/1?si=abc"), "https://open.example.com/track/1");
  assert.equal(normalisePageUrl("https://example.com/a?b=1+2"), "https://example.com/a?b=1+2", "untouched queries keep their spelling");
  const { root, reads, element, settle } = setup(t, { pages: { [NEWS]: NEWS_PAGE } });
  const links = [NEWS + "?utm_campaign=x", NEWS + "#comments", NEWS + "?fbclid=abc&utm_medium=y"];
  await React.act(() => root.render(links.map((url, index) => element(url, String(index)))));
  await settle();
  await settle();
  assert.deepEqual(reads, [NEWS]);
  assert.deepEqual(Array.from(document.querySelectorAll("a"), a => a.getAttribute("href")), links);
});

test("X posts keep their own card; Buzz's own and file links get no page card", t => {
  const { renderers } = setup(t);
  const { twitter, pages } = renderers();
  assert.ok(twitter.order < pages.order && pages.order > 0, "any plugin at the default order wins over the page card");
  assert.ok(twitter.matches("https://x.com/jack/status/20"));
  assert.equal(pages.matches("https://x.com/jack/status/20"), false);
  assert.equal(pages.matches("https://x.com/jack"), true, "an X profile is an ordinary page");
  for (const url of ["buzz://plugin?id=a", "http://example.org/", "https://example.org/report.pdf", "https://cdn.example.org/a.png",
    "https://localhost/", "https://192.168.1.1/", "https://printer/", "https://user:pw@example.org/", "https://example.org:8443/"]) {
    assert.equal(pages.matches(url), false, url);
  }
  // A Linear issue's card is the Linear plugin's (it needs a Linear account): el-unfurl draws no page card for Linear's pages, which are behind a sign-in.
  for (const url of ["https://linear.app/acme/issue/ENG-1", "https://linear.app/acme/project/x-1a2b", "https://uploads.linear.app/a/b.png"]) {
    assert.equal(previewsPage(url), false, url);
    assert.equal(pages.matches(url), false, url);
  }
});

test("Buzz without host.readPage registers only the X card; without requestBytes a page card has no images", async t => {
  const registered: string[] = [];
  apply(context({ react: React, conversation: { registerLinkPreview(value: Renderer) { registered.push(value.id); } }, host: { async request() {} } }));
  assert.deepEqual(registered, ["twitter"]);
  const reads = [];
  const { root, element, settle } = setup(t, {
    host: { async request() {}, async readPage(url: string) { reads.push(url); return NEWS_PAGE; } },
  });
  await React.act(() => root.render(element(NEWS)));
  await settle();
  const card = present(document.querySelector<HTMLElement>("a"));
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "none");
  assert.equal(document.images.length, 0);
});

test("a card off screen reads nothing until it scrolls into view", async t => {
  const observers: FakeObserver[] = [];
  const { root, reads, element, settle } = setup(t, { pages: { [SO]: SO_PAGE } });
  class FakeObserver {
    callback: (entries: { isIntersecting: boolean }[]) => void;
    disconnected: boolean;
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { this.callback = callback; this.disconnected = false; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  Object.assign(globalThis, { IntersectionObserver: FakeObserver });
  await React.act(() => root.render(element(SO)));
  await settle();
  assert.deepEqual(reads, []);
  await React.act(async () => present(observers[0]).callback([{ isIntersecting: true }]));
  await settle();
  assert.deepEqual(reads, [SO]);
  assert.equal(present(observers[0]).disconnected, true);
});

test("image headers give real dimensions", () => {
  assert.deepEqual(imageSize(png(1200, 630)), { width: 1200, height: 630 });
  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x01, 0xf0, 0x00]);
  assert.deepEqual(imageSize(gif), { width: 320, height: 240 });
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x02, 0x58, 0x03, 0x20, 3]);
  assert.deepEqual(imageSize(jpeg), { width: 800, height: 600 });
  assert.equal(imageSize(new Uint8Array([1, 2, 3])), null);
});

test("page images are cached only once a saved page owns them, and the X store never drops them", async t => {
  const entries = new Map<string, Blob>();
  Object.assign(globalThis, { caches: { async open() { return {
    async match(key: string) { return entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key: string, response: Response) { entries.set(key, await response.blob()); },
    async delete(key: string) { return entries.delete(key); },
    async keys() { return [...entries.keys()].map(url => ({ url })); },
  }; }, async delete() { entries.clear(); } } });
  t.after(() => { Reflect.deleteProperty(globalThis, "caches"); });
  entries.set("https://stray.example.org/old.png", new Blob([png(1, 1)], { type: "image/png" }));
  const { root, element, settle } = setup(t, { pages: { [NEWS]: NEWS_PAGE } });
  await React.act(() => root.render(element(NEWS)));
  for (let i = 0; i < 4; i++) await settle();
  assert.deepEqual([...entries.keys()].sort(), ["https://cdn.example.org/story.jpg", "https://news.example.org/icon.png"],
    "the stray entry left at start-up; the page's image and its host's icon stayed");
  // the page store, read as JSON: its pages as [url, record] pairs
  const [[, saved]] = (JSON.parse(present(localStorage.getItem(PAGE_STORE_KEY))) as PageStore).posts;
  assert.equal(saved.media[0].bytes, IMAGES["https://cdn.example.org/story.jpg"].length);
  assert.equal(saved.icon, undefined, "the icon belongs to the host, not the page");
  // a store read back from localStorage, as JSON
  const [[host, site]] = (JSON.parse(present(localStorage.getItem(SITE_ICON_STORE_KEY))) as IconStore).posts;
  assert.equal(host, "https://news.example.org/");
  assert.equal(site.icon.bytes, IMAGES["https://news.example.org/icon.png"].length);
});

test("page and post stores share image ownership, expiry and the full-storage rule", () => {
  const deleted: string[] = [];
  const imageCache = { async delete(src: string) { deleted.push(src); } };
  const owners: NonNullable<Parameters<typeof createPageStore>[0]["peers"]> = [];
  const posts = createPostStore({ storage: null, imageCache, now: Date.now, peers: owners });
  const pages = createPageStore({ storage: { getItem: () => null, setItem() { throw new Error("quota"); } }, imageCache, now: Date.now, peers: owners });
  owners.push(posts, pages);
  const src = "https://cdn.example.org/story.jpg";
  pages.set(NEWS, { url: NEWS, title: "T", description: "", siteName: "", video: false, media: [{ src, alt: "", video: false }], checkedAt: Date.now() });
  posts.imageStored("https://pbs.twimg.com/media/none.jpg?name=small", 1);
  assert.deepEqual(deleted, ["https://pbs.twimg.com/media/none.jpg?name=small"]);
  pages.save();
  assert.equal(pages.posts.size, 1, "a page survives a refused write in memory");
  pages.imageStored(src, 10);
  assert.deepEqual(deleted.slice(1), [src], "no image is cached that a restart could not own");

  const old = { url: SO, title: "Old", description: "", siteName: "", video: false, media: [], checkedAt: Date.now() - 31 * 24 * 60 * 60_000 };
  const expired = createPageStore({ storage: fakeStorage({ getItem: () => JSON.stringify({ v: 1, posts: [[SO, old]] }) }), now: Date.now });
  assert.equal(expired.posts.size, 0);
});

test("a page whose image fails to load gets a card without an empty image box", async t => {
  let fail = true;
  const { root, bytes, element, settle } = setup(t, {
    pages: { [NEWS]: NEWS_PAGE },
    requestBytes: (url: string): BytesReply => fail && url.includes("story")
      ? { status: 404, headers: {}, body: new Uint8Array() }
      : { status: 200, headers: { "content-type": "image/png" }, body: IMAGES[url] },
  });
  await React.act(() => root.render(element(NEWS)));
  for (let i = 0; i < 3; i++) await settle();
  const card = present(document.querySelector<HTMLElement>("a"));
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "none");
  assert.equal(card.querySelector(".el-unfurl-frame"), null);
  assert.ok(card.querySelector(".el-unfurl-icon img"));
  assert.equal(bytes.filter(url => url.includes("story")).length, 1);
});

test("decoded-size limit: a 20000x20000 PNG, an unknown size or an oversized icon is never shown", async t => {
  assert.equal(imageFits(png(20000, 20000), MAX_IMAGE_PIXELS), false);
  assert.equal(imageFits(png(20001, 10), MAX_IMAGE_PIXELS), false, "a side past 20,000 is an unknown size");
  assert.equal(imageFits(new Uint8Array([1, 2, 3]), MAX_IMAGE_PIXELS), false, "an unknown size is refused");
  assert.equal(imageFits(png(4000, 4000), MAX_IMAGE_PIXELS), true);
  assert.equal(imageFits(png(1000, 1000), MAX_ICON_PIXELS), true);
  assert.equal(imageFits(png(1001, 1000), MAX_ICON_PIXELS), false);
  const huge = "https://huge.example.org/a";
  const unknown = "https://unknown.example.org/a";
  const bodies: Record<string, Uint8Array> = {
    "https://cdn.example.org/huge.png": png(20000, 20000),
    "https://huge.example.org/icon.png": png(2000, 2000),
    "https://cdn.example.org/unknown.png": new Uint8Array([1, 2, 3]),
  };
  const { root, element, settle } = setup(t, {
    pages: {
      [huge]: { status: 200, preview: { title: "Huge", image: "https://cdn.example.org/huge.png", icon: "https://huge.example.org/icon.png" } },
      [unknown]: { status: 200, preview: { title: "Unknown", image: "https://cdn.example.org/unknown.png" } },
    },
    requestBytes: (url: string): BytesReply => bodies[url]
      ? { status: 200, headers: { "content-type": "image/png" }, body: bodies[url] }
      : { status: 404, headers: {}, body: new Uint8Array() },
  });
  await React.act(() => root.render([element(huge), element(unknown)]));
  for (let i = 0; i < 4; i++) await settle();
  for (const card of document.querySelectorAll<HTMLElement>("a.el-unfurl-card")) {
    assert.equal(card.dataset.state, "ready");
    assert.equal(card.dataset.layout, "none", "no image box for an image that is never shown");
    assert.equal(card.querySelector("img"), null);
    assert.ok(card.querySelector(".el-unfurl-source svg"), "the globe stands in for the icon");
  }
});

test("one-time and signed links are never previewed; ordinary pages are", async t => {
  const skipped = [
    "https://app.example.com/login?next=/home",
    "https://app.example.com/auth/sign-in",
    "https://app.example.com/users/password/reset-password?t=1",
    "https://app.example.com/email/verify/abc",
    "https://app.example.com/account/email-verification",
    "https://app.example.com/confirm/123",
    "https://list.example.com/unsubscribe/xyz",
    "https://app.example.com/magic-link/abc",
    "https://team.example.com/invite/abc",
    "https://app.example.com/invitations/accept",
    "https://app.example.com/oauth/authorize?client_id=1",
    "https://app.example.com/auth/callback?state=abc",
    "https://app.example.com/activate/abc",
    "https://app.example.com/sso/start",
    "https://app.example.com/welcome?token=abc",
    "https://app.example.com/welcome?Code=abc",
    "https://api.example.com/v1/feed?key=abc",
    "https://files.example.com/a?sig=abc&se=2026",
    "https://d1.cloudfront.net/report?Expires=1&Signature=abc&Key-Pair-Id=K",
    "https://bucket.s3.amazonaws.com/report?X-Amz-Algorithm=AWS4&X-Amz-Signature=abc",
    "https://storage.googleapis.com/b/o?X-Goog-Signature=abc&X-Goog-Expires=60",
    "https://app.example.com/2fa?otp=123456",
    "https://app.example.com/a?auth=abc",
    "https://app.example.com/a?session=abc",
    "https://app.example.com/a?access_token=abc",
  ];
  for (const url of skipped) {
    assert.equal(oneTimeLink(new URL(url)), true, url);
    assert.equal(previewsPage(url), false, url);
  }
  const previewed = [
    NEWS, SO, YOUTUBE,
    "https://www.bbc.co.uk/news/articles/c4g0r9x3",
    "https://news.example.org/2026/12/05/senate-to-confirm-nominee",
    "https://news.example.org/2026/12/05/fed-confirms-rate-cut?page=2",
    "https://github.com/enrichlayer/buzz-plugins/pull/12",
  ];
  for (const url of previewed) assert.equal(previewsPage(url), true, url);

  const { root, reads, element, settle } = setup(t, {});
  await React.act(() => root.render(skipped.slice(0, 5).map(url => element(url))));
  await settle();
  assert.equal(document.querySelector("a"), null, "no card");
  assert.deepEqual(reads, [], "and nothing fetched");
});

test("one-time query names are caught inside longer names; ordinary query names still preview", () => {
  const names = ["reset_password_token", "confirmation_token", "invitation_token", "unlock_token", "jwt", "api_key",
    "apikey", "X-Api-Key", "client_secret", "refresh_token", "access_token", "resetPasswordToken", "email_otp",
    "auth_code", "verification_code", "passcode", "oauth_signature", "new_password"];
  for (const name of names) {
    const url = `https://app.example.com/a?${name}=abc`;
    assert.equal(oneTimeLink(new URL(url)), true, url);
    assert.equal(previewsPage(url), false, url);
  }
  for (const name of ["page", "q", "id", "zip_code", "country_code", "postcode", "promo_code", "keyword", "sort"]) {
    assert.equal(previewsPage(`https://shop.example.com/search?${name}=abc`), true, name);
  }
  assert.equal(previewsPage("https://en.wikipedia.org/wiki/OAuth?utm_source=x"), true, "tracking parameters alone are no query");
});

test("ordinary pages named for sign-in words still preview; a query string makes those words one-time", () => {
  const mustPreview = [
    "https://en.wikipedia.org/wiki/OAuth",
    "https://en.wikipedia.org/wiki/Magic_Johnson",
    "https://www.nba.com/magic",
    "https://developer.mozilla.org/en-US/docs/Glossary/Callback_function",
    "https://developers.google.com/identity/protocols/oauth2",
    "https://auth0.com/docs/authenticate/login",
  ];
  for (const url of mustPreview) assert.equal(previewsPage(url), true, url);
  for (const url of ["https://app.example.com/login?next=/home", "https://app.example.com/oauth2/authorize?state=1",
    "https://app.example.com/magic?email=a@example.com", "https://app.example.com/magic-link/abc"]) {
    assert.equal(previewsPage(url), false, url);
  }
});

test("a redirect to a one-time link stops there: shorteners and email click-tracking links", async () => {
  const reads: string[] = [];
  const host = (pages: Record<string, PageReply>) => ({ async readPage(url: string) { reads.push(url); return pages[url] ?? { status: 200, preview: { title: "Signed in" } }; } });
  const short = "https://sho.rt/abc";
  assert.equal(await fetchPage(host({ [short]: { status: 301, location: "https://app.example.com/welcome?token=secret" } }), short), null);
  assert.deepEqual(reads, [short], "the one-time target is never read");
  reads.length = 0;
  const click = "https://click.mail.example.net/ls/click?upn=abc";
  const hops = {
    [click]: { status: 302, location: "https://track.example.net/r/1" },
    "https://track.example.net/r/1": { status: 302, location: "https://app.example.com/users/password/reset-password/xyz" },
  };
  assert.equal(await fetchPage(host(hops), click), null);
  assert.deepEqual(reads, [click, "https://track.example.net/r/1"]);
});

test("a long host is cut from its start, so the registrable end stays visible, and the tooltip has all of it", async t => {
  const long = "https://login.microsoftonline.com.account-security-check.attacker.com/a";
  const { root, element, settle } = setup(t, {
    pages: { [long]: { status: 200, preview: { title: "Microsoft – Sign in", siteName: "Microsoft" } } },
  });
  await React.act(() => root.render(element(long)));
  for (let i = 0; i < 4; i++) await settle();
  const host = present(document.querySelector<HTMLElement>("a.el-unfurl-card .el-unfurl-host"));
  const name = "login.microsoftonline.com.account-security-check.attacker.com";
  assert.equal(host.dir, "rtl", "overflow and its ellipsis fall at the start");
  assert.equal(host.title, name);
  assert.equal(present(host.querySelector<HTMLElement>("bdi")).dir, "ltr", "the name itself still reads left to right");
  assert.equal(host.textContent, name);
});

test("a page's site name never replaces its host: Microsoft on another host still shows that host", async t => {
  const evil = "https://evil.example.net/account-help";
  const plain = "https://plain.example.org/a";
  const { root, element, settle } = setup(t, {
    pages: {
      [evil]: { status: 200, preview: { title: "Microsoft \u2013 Sign in", siteName: "Microsoft" } },
      [plain]: { status: 200, preview: { title: "Plain", siteName: "WWW.Plain.Example.org" } },
    },
  });
  await React.act(() => root.render([element(evil), element(plain)]));
  for (let i = 0; i < 4; i++) await settle();
  const [spoof, same] = document.querySelectorAll<HTMLElement>("a.el-unfurl-card");
  assert.equal(present(spoof.querySelector<HTMLElement>(".el-unfurl-site")).textContent, "Microsoft");
  assert.equal(present(spoof.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "evil.example.net");
  assert.equal(present(spoof.querySelector<HTMLElement>(".el-unfurl-source")).textContent, "Microsoft\u00b7evil.example.net");
  assert.equal(same.querySelector(".el-unfurl-site"), null, "a site name that is the host is shown once");
  assert.equal(present(same.querySelector<HTMLElement>(".el-unfurl-host")).textContent, "plain.example.org");
  const sheet = Array.from(document.querySelectorAll("style"), style => style.textContent).join("\n");
  assert.match(sheet, /\.el-unfurl-site \{ flex: 0 1000 auto; \}/, "the site name gives way before the host");
});

test("site icon fallback: apple-touch-icon.png, then favicon.png, remembered per host and probed at most once a day", async t => {
  const a = "https://shop.example.org/a";
  const b = "https://shop.example.org/b";
  const c = "https://shop.example.org/c";
  const other = "https://other.example.org/x";
  const ico = "https://shop.example.org/favicon.ico";
  const bodies: Record<string, Uint8Array> = { "https://shop.example.org/favicon.png": png(32, 32) };
  const { root, bytes, element, restart, settle } = setup(t, {
    pages: {
      [a]: { status: 200, preview: { title: "A", icon: ico } },
      [b]: { status: 200, preview: { title: "B" } },
      [c]: { status: 200, preview: { title: "C" } },
      [other]: { status: 200, preview: { title: "Other" } },
    },
    requestBytes: (url: string): BytesReply => bodies[url]
      ? { status: 200, headers: { "content-type": "image/png" }, body: bodies[url] }
      : url === ico ? { status: 200, headers: { "content-type": "image/x-icon" }, body: new Uint8Array([0, 0, 1, 0]) }
        : { status: 404, headers: {}, body: new Uint8Array() },
  });
  await React.act(() => root.render([element(a), element(b), element(other)]));
  for (let i = 0; i < 6; i++) await settle();
  assert.deepEqual(bytes.filter(url => url.startsWith("https://shop.")), [
    ico, "https://shop.example.org/apple-touch-icon.png", "https://shop.example.org/favicon.png",
  ], "the declared .ico fails, then one probe in order; the second page on the host shares it");
  assert.deepEqual(bytes.filter(url => url.startsWith("https://other.")), [
    "https://other.example.org/apple-touch-icon.png", "https://other.example.org/favicon.png",
  ]);
  const [cardA, cardB, cardOther] = document.querySelectorAll<HTMLElement>("a.el-unfurl-card");
  assert.ok(cardA.querySelector(".el-unfurl-icon img"), "the site's favicon.png");
  assert.ok(cardB.querySelector(".el-unfurl-icon img"));
  assert.equal(cardOther.querySelector(".el-unfurl-icon"), null, "no icon anywhere: the globe");
  assert.ok(cardOther.querySelector(".el-unfurl-source svg"));
  // a store read back from localStorage, as JSON
  const saved = new Map((JSON.parse(present(localStorage.getItem(SITE_ICON_STORE_KEY))) as IconStore).posts);
  assert.deepEqual(present(saved.get("https://shop.example.org/")).icon, { src: "https://shop.example.org/favicon.png" });
  assert.equal(present(saved.get("https://other.example.org/")).missing, true);

  // After a restart, a new page on either host does not probe again within the day.
  await React.act(() => root.render(null));
  restart();
  bytes.length = 0;
  await React.act(() => root.render([element(c), element(other + "?p=2")]));
  for (let i = 0; i < 6; i++) await settle();
  assert.ok(!bytes.includes("https://shop.example.org/apple-touch-icon.png"));
  assert.ok(!bytes.some(url => url.startsWith("https://other.")), "a host without an icon is not asked again today");
  assert.ok(document.querySelector("a.el-unfurl-card .el-unfurl-icon"), "the remembered icon is shown");

  // A day later the outcome is stale and the host may be probed once more.
  let at = 0;
  const icons = createSiteIconStore({ storage: localStorage, now: () => at });
  const missing = present(icons.posts.get("https://other.example.org/"));
  at = missing.checkedAt + REFRESH_AFTER_MS - 1;
  assert.equal(icons.stale(missing), false);
  at += 1;
  assert.equal(icons.stale(missing), true);
});

test("site icon fallback stops at apple-touch-icon.png when it works", async t => {
  const page = "https://touch.example.org/a";
  const { root, bytes, element, settle } = setup(t, {
    pages: { [page]: { status: 200, preview: { title: "Touch" } } },
    requestBytes: (url: string): BytesReply => url === "https://touch.example.org/apple-touch-icon.png"
      ? { status: 200, headers: { "content-type": "image/png" }, body: png(180, 180) }
      : { status: 404, headers: {}, body: new Uint8Array() },
  });
  await React.act(() => root.render(element(page)));
  for (let i = 0; i < 4; i++) await settle();
  assert.deepEqual(bytes, ["https://touch.example.org/apple-touch-icon.png"]);
  assert.ok(document.querySelector(".el-unfurl-icon img"));
});

test("built-in site icons: common hosts and their subdomains are drawn from the plugin, with no request", async t => {
  assert.equal(builtInSiteIconHost("music.youtube.com"), "youtube.com");
  assert.equal(builtInSiteIconHost("gist.github.com"), "github.com");
  assert.equal(builtInSiteIconHost("meta.stackexchange.com"), "stackexchange.com");
  assert.equal(builtInSiteIconHost("docs.google.com"), "docs.google.com");
  assert.equal(builtInSiteIconHost("mail.google.com"), null, "only the listed Google hosts");
  assert.equal(builtInSiteIconHost("notgithub.com"), null);
  const declared = "https://cdn.example.org/icon.png";
  const urls = [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube.com"],
    ["https://youtu.be/aaaaaaaaaaa", "youtu.be"],
    ["https://m.youtube.com/watch?v=bbbbbbbbbbb", "youtube.com"],
    ["https://github.com/enrichlayer/buzz-plugins", "github.com"],
    ["https://en.wikipedia.org/wiki/Tram", "wikipedia.org"],
    ["https://stackoverflow.com/questions/222/x", "stackoverflow.com"],
    ["https://x.com/jack", "x.com"],
  ];
  const { root, bytes, element, settle } = setup(t, {
    readPage: url => ({ status: 200, preview: { title: "Page " + url, icon: declared } }),
  });
  await React.act(() => root.render(urls.map(([url]) => element(url))));
  const cards = () => [...document.querySelectorAll<HTMLElement>("a.el-unfurl-card")];
  assert.equal(cards().length, 7);
  for (const [index, card] of cards().entries()) {
    const [url, expected] = urls[index];
    const host = builtInSiteIconHost(new URL(present(normalisePageUrl(url))).hostname);
    assert.equal(host, expected === "youtu.be" && host === "youtube.com" ? host : expected, url);
    assert.ok(card.querySelector(`.el-unfurl-icon[data-site-icon="${host}"]`), "drawn in the first frame: " + url);
  }
  for (let i = 0; i < 4; i++) await settle();
  assert.equal(cards().filter(card => card.dataset.state === "ready").length, 7);
  // A YouTube video's card reads its thumbnail (i.ytimg.com), which is not an icon.
  assert.deepEqual(bytes.filter(url => !url.startsWith("https://i.ytimg.com/")), [], "no icon is read for a built-in host, not even the one the page declares");
  assert.equal(document.querySelector(".el-unfurl-icon img"), null);
  assert.equal(localStorage.getItem(SITE_ICON_STORE_KEY), null);
  const x = present(cards()[6].querySelector("[data-site-icon]"));
  assert.equal(x.textContent, "𝕏", "the X card's own mark");
});

/** A Cache API double kept in `entries`, installed as globalThis.caches for one test. */
function installCaches(t: TestContext) {
  const entries = new Map<string, Blob>();
  Object.assign(globalThis, { caches: { async open() { return {
    async match(key: string) { return entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key: string, response: Response) { entries.set(key, await response.blob()); },
    async delete(key: string) { return entries.delete(key); },
    async keys() { return [...entries.keys()].map(url => ({ url })); },
  }; }, async delete() { entries.clear(); } } });
  t.after(() => { Reflect.deleteProperty(globalThis, "caches"); });
  return entries;
}

test("site icons are kept per host: pages share one download, and a daily page refresh does not download it again", async t => {
  const entries = installCaches(t);
  const icon = "https://shop.example.org/icon.png";
  const [a, b, c] = ["a", "b", "c"].map(path => "https://shop.example.org/" + path);
  const { root, reads, bytes, element, restart, settle } = setup(t, {
    readPage: url => ({ status: 200, preview: { title: url, icon } }),
    requestBytes: (url: string): BytesReply => url === icon
      ? { status: 200, headers: { "content-type": "image/png" }, body: png(64, 64) }
      : { status: 404, headers: {}, body: new Uint8Array() },
  });
  await React.act(() => root.render([element(a), element(b)]));
  for (let i = 0; i < 6; i++) await settle();
  assert.deepEqual(bytes, [icon], "two pages on one host: one download");
  assert.equal(document.querySelectorAll(".el-unfurl-icon img").length, 2);
  assert.ok(entries.has(icon));
  // a store read back from localStorage, as JSON
  const sites = (JSON.parse(present(localStorage.getItem(SITE_ICON_STORE_KEY))) as IconStore).posts;
  assert.deepEqual(sites.map(([key, record]) => [key, record.icon.src]), [["https://shop.example.org/", icon]]);

  // A third page on the host paints the icon in its first frame, already shown, with no fade (jsdom fires no load).
  await React.act(() => root.render([element(a), element(b), element(c)]));
  const third = document.querySelectorAll<HTMLElement>("a.el-unfurl-card")[2];
  assert.ok(third.querySelector(".el-unfurl-icon img[data-loaded]"));
  for (let i = 0; i < 4; i++) await settle();
  assert.deepEqual(bytes, [icon]);

  // A day later every page is read again; the host's icon, checked within 30 days, is not.
  // a store read back from localStorage, as JSON
  const stale = JSON.parse(present(localStorage.getItem(PAGE_STORE_KEY))) as PageStore;
  for (const [, record] of stale.posts) record.checkedAt -= REFRESH_AFTER_MS + 1;
  localStorage.setItem(PAGE_STORE_KEY, JSON.stringify(stale));
  await React.act(() => root.render(null));
  restart();
  reads.length = bytes.length = 0;
  await React.act(() => root.render([element(a), element(b)]));
  for (let i = 0; i < 6; i++) await settle();
  assert.deepEqual(reads.sort(), [a, b], "both pages refreshed");
  assert.deepEqual(bytes, [], "the icon came from disk");
  assert.equal(document.querySelectorAll(".el-unfurl-icon img").length, 2);
});

test("a host's icon is checked again after 30 days, and kept when the check fails", async t => {
  const entries = installCaches(t);
  const page = "https://keep.example.org/a";
  const icon = "https://keep.example.org/apple-touch-icon.png";
  const checkedAt = Date.now() - SITE_ICON_REFRESH_MS - 1;
  const { root, bytes, element, restart, settle } = setup(t, {
    pages: { [page]: { status: 200, preview: { title: "Keep" } } },
    requestBytes: () => ({ status: 503, headers: {}, body: new Uint8Array() }),
  });
  await settle();
  entries.set(icon, new Blob([png(64, 64)], { type: "image/png" }));
  localStorage.setItem(SITE_ICON_STORE_KEY, JSON.stringify({ v: 1, posts: [
    ["https://keep.example.org/", { url: "https://keep.example.org/", icon: { src: icon, bytes: 33, viewedAt: checkedAt }, checkedAt }],
  ] }));
  // setup() opened the plugin before the store was written: open it again to read it.
  restart();
  await React.act(() => root.render(element(page)));
  assert.ok(document.querySelector(".el-unfurl-icon"), "the known icon's box is there in the first frame");
  for (let i = 0; i < 6; i++) await settle();
  assert.deepEqual(bytes, [icon, "https://keep.example.org/favicon.png"], "checked again, from the site");
  // a store read back from localStorage, as JSON
  const [[, record]] = (JSON.parse(present(localStorage.getItem(SITE_ICON_STORE_KEY))) as IconStore).posts;
  assert.equal(record.icon.src, icon, "the failed check keeps the old icon");
  assert.ok(record.checkedAt > checkedAt + SITE_ICON_REFRESH_MS, "and waits another 30 days");
  assert.ok(entries.has(icon));
  assert.ok(document.querySelector(".el-unfurl-icon img"), "still shown, from disk");
});

test("site icon cap: at most 500 hosts and 5 MB, least recently viewed first; the shared budget takes icons last", () => {
  const values = new Map();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) };
  const deleted: string[] = [];
  const imageCache = { async delete(src: string) { deleted.push(src); } };
  let at = 1;
  const now = () => at;
  const host = (i: number) => `https://h${i}.example.org/`;
  const iconOf = (i: number) => host(i) + "favicon.png";
  const set = (store: ReturnType<typeof createSiteIconStore>, i: number) => store.set(host(i), { url: host(i), icon: { src: iconOf(i) }, checkedAt: at });

  const icons = createSiteIconStore({ storage, imageCache, now });
  for (let i = 0; i < MAX_SITE_ICONS; i++) set(icons, i);
  icons.get(host(0));
  set(icons, MAX_SITE_ICONS);
  assert.equal(icons.posts.size, MAX_SITE_ICONS);
  assert.equal(icons.posts.has(host(0)), true, "viewed lately, so kept");
  assert.equal(icons.posts.has(host(1)), false, "the least recently viewed host leaves");

  // 1 MB each: the sixth puts the icons over 5 MB, and the least recently viewed host with an icon leaves.
  const sized = createSiteIconStore({ storage: { getItem: () => null, setItem() {} }, imageCache, now });
  const megabyte = MAX_SITE_ICON_BYTES / 5;
  for (let i = 0; i < 6; i++) {
    at = 10 + i;
    set(sized, i);
    if (i === 0) sized.get(host(0));
    sized.imageStored(iconOf(i), megabyte);
    if (i === 4) sized.get(host(0));
  }
  assert.equal(sized.posts.has(host(0)), true);
  assert.equal(sized.posts.has(host(1)), false);
  assert.ok(deleted.includes(iconOf(1)));

  // The 100 MB budget shared with pages and posts drops a page image viewed later before an icon viewed earlier.
  deleted.length = 0;
  const owners: NonNullable<Parameters<typeof createPageStore>[0]["peers"]> = [];
  const sharedIcons = createSiteIconStore({ storage: { getItem: () => null, setItem() {} }, imageCache, now, peers: owners });
  const pages = createPageStore({ storage: { getItem: () => null, setItem() {} }, imageCache, now, peers: owners });
  owners.push(pages, sharedIcons);
  at = 100;
  set(sharedIcons, 0);
  sharedIcons.imageStored(iconOf(0), 1024);
  const page = (path: string, src: string) => pages.set("https://news.example.org/" + path, {
    url: "https://news.example.org/" + path, title: path, description: "", siteName: "", video: false,
    media: [{ src, alt: "", video: false }], checkedAt: at,
  });
  at = 200;
  page("big", "https://cdn.example.org/big.png");
  pages.imageStored("https://cdn.example.org/big.png", MAX_IMAGE_CACHE_BYTES - 1024);
  at = 300;
  page("more", "https://cdn.example.org/more.png");
  pages.imageStored("https://cdn.example.org/more.png", 1024);
  assert.deepEqual(deleted, ["https://cdn.example.org/big.png"], "the icon, though viewed first, stays");
  assert.equal(present(present(sharedIcons.posts.get(host(0))).icon).bytes, 1024);
});

// The fake decoder and canvas stand in for the page's own: downscaleImage's environment is typed as the browser's.
const platform = (fake: object): NonNullable<Parameters<typeof downscaleImage>[3]> => fake as NonNullable<Parameters<typeof downscaleImage>[3]>;

/** A fake decoder and canvas: records each decode and draw; encodes as `encodes` allows, else PNG, as browsers do. */
function fakeImageApi({ encodes = ["image/webp", "image/jpeg", "image/png"], resize = true, offscreen = true, fail = false }: {
  encodes?: string[]; resize?: boolean; offscreen?: boolean; fail?: boolean;
} = {}) {
  const log: { decodes: unknown[]; draws: unknown[][]; encodes: string[]; closed: number } = { decodes: [], draws: [], encodes: [], closed: 0 };
  const encode = (width: number, height: number, type: string) => {
    const out = encodes.includes(type) ? type : "image/png";
    log.encodes.push(type);
    return new Blob([png(width, height)], { type: out });
  };
  class FakeCanvas {
    width: number;
    height: number;
    constructor(width: number, height: number) { this.width = width; this.height = height; }
    getContext() { return { drawImage: (...args: unknown[]) => log.draws.push(args.slice(1)) }; }
    async convertToBlob({ type, quality }: { type: string; quality: number }) { assert.equal(quality, 0.82); return encode(this.width, this.height, type); }
    toBlob(callback: (blob: Blob) => void, type: string) { callback(encode(this.width, this.height, type)); }
  }
  return {
    log,
    async createImageBitmap(blob: Blob, options?: unknown) {
      if (fail) throw new Error("cannot decode");
      if (options && !resize) throw new TypeError("no resize options");
      log.decodes.push(options ?? null);
      return { close() { log.closed++; } };
    },
    ...(offscreen ? { OffscreenCanvas: FakeCanvas, document: undefined } : { OffscreenCanvas: undefined, document: { createElement: () => new FakeCanvas(0, 0) } }),
  };
}

test("downscale: the longest side goes to 1000 px (icons 128 px) as WebP, decoded once; never upscaled", async () => {
  const api = fakeImageApi();
  const big = new Blob([png(4000, 2000)], { type: "image/png" });
  const out = await downscaleImage(big, png(4000, 2000), IMAGE_SIDE, platform(api));
  assert.equal(out.type, "image/webp");
  assert.deepEqual(imageSize(new Uint8Array(await out.arrayBuffer())), { width: 1000, height: 500 });
  assert.deepEqual(api.log.decodes, [{ resizeWidth: 1000, resizeHeight: 500, resizeQuality: "high" }], "one decode, resized by the platform");
  assert.deepEqual(api.log.draws, [[0, 0, 1000, 500]]);
  assert.equal(api.log.closed, 1);

  const icon = await downscaleImage(new Blob([png(512, 256)], { type: "image/png" }), png(512, 256), ICON_SIDE, platform(api));
  assert.deepEqual(imageSize(new Uint8Array(await icon.arrayBuffer())), { width: 128, height: 64 });

  const small = new Blob([png(800, 600)], { type: "image/png" });
  assert.equal(await downscaleImage(small, png(800, 600), IMAGE_SIDE, platform(api)), small, "already small: the original, not upscaled");
  assert.equal(api.log.decodes.length, 2);
});

test("downscale: JPEG when WebP cannot be written (PNG for icons); a plain canvas and no resize options also work", async () => {
  const noWebp = fakeImageApi({ encodes: ["image/jpeg", "image/png"], resize: false, offscreen: false });
  const out = await downscaleImage(new Blob([png(3000, 3000)], { type: "image/png" }), png(3000, 3000), IMAGE_SIDE, platform(noWebp));
  assert.equal(out.type, "image/jpeg");
  assert.deepEqual(noWebp.log.encodes, ["image/webp", "image/jpeg"]);
  assert.deepEqual(noWebp.log.decodes, [null], "decoded at full size, then drawn scaled");
  assert.deepEqual(noWebp.log.draws, [[0, 0, 1000, 1000]]);
  const icon = await downscaleImage(new Blob([png(256, 256)], { type: "image/png" }), png(256, 256), ICON_SIDE, platform(noWebp));
  assert.equal(icon.type, "image/png", "icons keep their transparency");
});

test("downscale: without the APIs, or when decoding fails, the checked original is kept", async () => {
  const blob = new Blob([png(3000, 3000)], { type: "image/png" });
  assert.equal(await downscaleImage(blob, png(3000, 3000), IMAGE_SIDE, platform({})), blob);
  assert.equal(await downscaleImage(blob, png(3000, 3000), IMAGE_SIDE, platform(fakeImageApi({ fail: true }))), blob);
  assert.equal(await downscaleImage(blob, png(3000, 3000), IMAGE_SIDE, platform(fakeImageApi({ encodes: [] }))), blob, "nothing but PNG: keep the original");
});

test("downscale: a small animation is kept as it is; a large one keeps its first frame, scaled", async () => {
  const gif = (width: number, height: number, length: number) => {
    const bytes = new Uint8Array(length);
    bytes.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, width & 255, width >> 8, height & 255, height >> 8]);
    bytes.set(new TextEncoder().encode("NETSCAPE2.0"), 13);
    return bytes;
  };
  const webpAnim = new Uint8Array(30);
  webpAnim.set(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8X"));
  webpAnim[20] = 0x02;
  assert.equal(animatedImage(webpAnim), true);
  assert.equal(animatedImage(png(10, 10)), false);
  const api = fakeImageApi();
  const smallBytes = gif(1600, 900, 600 * 1024);
  const small = new Blob([smallBytes], { type: "image/gif" });
  assert.equal(animatedImage(smallBytes), true);
  assert.equal(await downscaleImage(small, smallBytes, IMAGE_SIDE, platform(api)), small, "small animation: kept, even above 1000 px");
  const bigBytes = gif(1600, 900, ANIMATED_KEEP_BYTES + 1);
  const first = await downscaleImage(new Blob([bigBytes], { type: "image/gif" }), bigBytes, IMAGE_SIDE, platform(api));
  assert.equal(first.type, "image/webp");
  assert.deepEqual(imageSize(new Uint8Array(await first.arrayBuffer())), { width: 1000, height: 563 });
  const bigSmallSide = gif(400, 300, ANIMATED_KEEP_BYTES + 1);
  const frame = await downscaleImage(new Blob([bigSmallSide], { type: "image/gif" }), bigSmallSide, IMAGE_SIDE, platform(api));
  assert.deepEqual(imageSize(new Uint8Array(await frame.arrayBuffer())), { width: 400, height: 300 }, "first frame, not upscaled");
});

test("GIF: a frame larger than the screen it claims sets the size checked", () => {
  const bytes = new Uint8Array(64);
  bytes.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 10, 0, 10, 0, 0x80, 0, 0]);
  let i = 13 + 6; // a two-colour global table
  bytes.set([0x21, 0xf9, 4, 0, 0, 0, 0, 0], i); // graphic control extension
  i += 8;
  bytes.set([0x2c, 0, 0, 0, 0, 0x20, 0x4e, 0x10, 0x27, 0, 2, 2, 0x4c, 1, 0], i); // 20000 x 10000 frame
  i += 15;
  bytes[i] = 0x3b;
  assert.deepEqual(imageSize(bytes), { width: 20000, height: 10000 });
  assert.equal(imageFits(bytes, 16_000_000), false, "a 10 x 10 screen does not let a 200-megapixel frame through");
  const plain = new Uint8Array(32);
  plain.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 64, 0, 48, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 64, 0, 48, 0, 0, 2, 0, 0x3b]);
  assert.deepEqual(imageSize(plain), { width: 64, height: 48 });
});

test("downscale: at most two images decode at a time; the rest wait their turn", async () => {
  const api = fakeImageApi();
  const started: (() => void)[] = [];
  const decode = api.createImageBitmap;
  api.createImageBitmap = (blob: Blob, options?: unknown) => new Promise(resolve => started.push(() => resolve(decode(blob, options))));
  const runs = [1, 2, 3].map(() => downscaleImage(new Blob([png(4000, 2000)], { type: "image/png" }), png(4000, 2000), IMAGE_SIDE, platform(api)));
  for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve));
  assert.equal(started.length, 2, "the third waits");
  started[0]();
  await runs[0];
  for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve));
  assert.equal(started.length, 3, "and starts when one finishes");
  started[1]();
  started[2]();
  for (const out of await Promise.all(runs)) assert.equal(out.type, "image/webp");
});

test("downscale in a card: the smaller copy goes to the Cache API and the blob URL, and its size is recorded", async t => {
  const api = fakeImageApi();
  const entries = new Map<string, Blob>();
  const shown: Blob[] = [];
  const { createObjectURL, revokeObjectURL } = URL;
  Object.assign(globalThis, {
    createImageBitmap: api.createImageBitmap, OffscreenCanvas: api.OffscreenCanvas,
    caches: { async open() { return {
      async match(key: string) { return entries.has(key) ? new Response(entries.get(key)) : undefined; },
      async put(key: string, response: Response) { entries.set(key, await response.blob()); },
      async delete(key: string) { return entries.delete(key); },
      async keys() { return [...entries.keys()].map(url => ({ url })); },
    }; } },
  });
  Object.assign(URL, { createObjectURL: (blob: Blob) => { shown.push(blob); return "blob:test/" + shown.length; } });
  URL.revokeObjectURL = () => {};
  t.after(() => {
    for (const key of ["createImageBitmap", "OffscreenCanvas", "caches"]) Reflect.deleteProperty(globalThis, key);
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });
  const original = png(4000, 2100);
  const page = "https://wide.example.org/a";
  const { root, element, settle } = setup(t, {
    pages: { [page]: { status: 200, preview: { title: "Wide", image: "https://cdn.example.org/wide.png", icon: "https://wide.example.org/i.png" } } },
    requestBytes: (url: string): BytesReply => url.endsWith("wide.png") ? { status: 200, headers: { "content-type": "image/png" }, body: original }
      : url.endsWith("i.png") ? { status: 200, headers: { "content-type": "image/png" }, body: png(512, 512) }
        : { status: 404, headers: {}, body: new Uint8Array() },
  });
  await React.act(() => root.render(element(page)));
  for (let i = 0; i < 8; i++) await settle();
  const cachedImage = present(entries.get("https://cdn.example.org/wide.png"));
  assert.equal(cachedImage.type, "image/webp", "the cache holds the smaller copy");
  assert.deepEqual(imageSize(new Uint8Array(await cachedImage.arrayBuffer())), { width: 1000, height: 525 });
  assert.deepEqual(imageSize(new Uint8Array(await present(entries.get("https://wide.example.org/i.png")).arrayBuffer())), { width: 128, height: 128 });
  assert.ok(shown.length >= 1 && shown.every(blob => blob.type === "image/webp"), "the blob URLs show the smaller copies");
  // a store read back from localStorage, as JSON
  const [[, record]] = (JSON.parse(present(localStorage.getItem(PAGE_STORE_KEY))) as PageStore).posts;
  assert.equal(record.media[0].bytes, cachedImage.size, "the cache cap counts the smaller size");
  assert.deepEqual([record.media[0].width, record.media[0].height], [1000, 525]);
  assert.equal(present(document.querySelector<HTMLElement>("a.el-unfurl-card")).dataset.layout, "large");
});
