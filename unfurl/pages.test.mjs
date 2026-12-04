import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import {
  apply, createPageStore, createPostStore, fetchPage, imageSize, MISSING_PAGE_REFRESH_MS, normalisePageUrl, PAGE_STORE_KEY,
  previewsPage, REFRESH_AFTER_MS,
} from "./plugin.js";

/** A PNG header naming `width` × `height`: enough for the card to size its image box. */
function png(width, height) {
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
const YOUTUBE_PAGE = {
  status: 200,
  preview: { title: "A video", siteName: "YouTube", image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" },
};
const IMAGES = {
  "https://cdn.example.org/story.jpg": png(1200, 630),
  "https://news.example.org/icon.png": png(32, 32),
  "https://cdn.sstatic.net/so/apple-touch-icon.png": png(180, 180),
  "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg": png(480, 360),
  "https://cdn.example.org/square.png": png(316, 316),
};

function setup(t, { pages = {}, readPage, requestBytes, stored, host: hostOverride } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (stored) localStorage.setItem(PAGE_STORE_KEY, JSON.stringify({ v: 1, posts: stored }));
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const key of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT", "IntersectionObserver"]) delete globalThis[key];
  });
  const reads = [];
  const bytes = [];
  let renderers = {};
  const host = hostOverride ?? {
    async request() { throw new Error("no X request expected"); },
    async readPage(url, options) {
      reads.push(url);
      assert.deepEqual(options, { timeoutMs: 10_000 });
      if (readPage) return readPage(url);
      return pages[url] ?? { status: 404 };
    },
    async requestBytes({ url, maxBytes }) {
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
    apply({ react: React, conversation: { registerLinkPreview(value) { renderers[value.id] = value; } }, host });
  };
  restart();
  const element = (url, key = url) => React.createElement(renderers.pages.component, { key, url, open: () => false });
  const settle = () => React.act(() => new Promise(resolve => setTimeout(resolve, 0)));
  return { root, reads, bytes, element, restart, settle, renderers: () => renderers };
}

test("a news page shows its source, title, description and a large image below, fetched only through the host", async t => {
  const { root, reads, bytes, element, settle } = setup(t, { pages: { [NEWS]: NEWS_PAGE } });
  await React.act(() => root.render(element(NEWS)));
  await settle();
  await settle();
  const card = document.querySelector("a.el-unfurl-card");
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "large");
  assert.equal(card.getAttribute("href"), NEWS);
  assert.equal(card.querySelector(".el-unfurl-site").textContent, "The Daily Example");
  assert.equal(card.querySelector(".el-unfurl-title").textContent, "Council approves <b>new</b> tram line");
  assert.equal(card.querySelector("b, script"), null, "page text is never parsed as HTML");
  assert.match(card.querySelector(".el-unfurl-description").textContent, /harbour/);
  assert.equal(card.querySelector(".el-unfurl-media .el-unfurl-frame").style.aspectRatio, "1.905 / 1");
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
  const [so, thumb] = document.querySelectorAll("a.el-unfurl-card");
  assert.equal(so.dataset.layout, "none");
  assert.equal(so.querySelector(".el-unfurl-site").textContent, "Stack Overflow");
  assert.equal(so.querySelector(".el-unfurl-title").textContent, SO_PAGE.preview.title);
  assert.ok(so.querySelector(".el-unfurl-icon img"));
  assert.equal(so.querySelector(".el-unfurl-frame, .el-unfurl-thumb"), null);
  assert.equal(thumb.dataset.layout, "thumb");
  assert.equal(thumb.querySelector(".el-unfurl-site").textContent, "blog.example.org", "the host name stands in for a site name");
  assert.ok(thumb.querySelector(".el-unfurl-thumb .el-unfurl-frame img"));
  assert.equal(thumb.querySelector(".el-unfurl-description"), null);
});

test("a YouTube link shows its still full width with the quiet play mark", async t => {
  const { root, reads, element, settle } = setup(t, { pages: { [YOUTUBE]: YOUTUBE_PAGE } });
  const first = renderToStaticMarkup(element(YOUTUBE + "&si=share"));
  assert.match(first, /data-layout="large"/, "the placeholder reserves the video's box");
  await React.act(() => root.render(element(YOUTUBE + "&si=share")));
  await settle();
  await settle();
  assert.deepEqual(reads, [YOUTUBE]);
  const card = document.querySelector("a.el-unfurl-card");
  assert.equal(card.dataset.layout, "large");
  assert.equal(card.querySelector(".el-unfurl-frame").style.aspectRatio, "16 / 9");
  assert.equal(card.querySelectorAll(".el-unfurl-play[aria-hidden=true]").length, 1);
});

test("a page without a title folds its placeholder away and is not asked again until the short wait passes", async t => {
  const bare = "https://bare.example.org/";
  const { root, reads, element, restart, settle } = setup(t, { pages: { [bare]: { status: 200, preview: { description: "no title" } } } });
  await React.act(() => root.render(element(bare)));
  await settle();
  assert.equal(document.querySelector("a").dataset.state, "collapsing");
  await React.act(() => new Promise(resolve => setTimeout(resolve, 250)));
  assert.equal(document.querySelector("a"), null);
  await settle();
  const saved = JSON.parse(localStorage.getItem(PAGE_STORE_KEY)).posts;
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
  assert.equal(store.stale(store.posts.get(bare)), false);
  at += 1;
  assert.equal(store.stale(store.posts.get(bare)), true);
});

test("redirects are followed one checked hop at a time and never into a private name or plain http", async () => {
  const reads = [];
  const host = pages => ({ async readPage(url) { reads.push(url); return pages[url] ?? { status: 404 }; } });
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
  const loop = { async readPage(url) { reads.push(url); return { status: 302, location: url + "a" }; } };
  reads.length = 0;
  assert.equal(await fetchPage(loop, "https://loop.example.org/"), null);
  assert.equal(reads.length, 5);
  await assert.rejects(fetchPage({ async readPage() { return { status: 503 }; } }, "https://a.example.org/"));
});

test("a slow page shows a placeholder of the card's box, then the page in the same element with one change", async t => {
  let answer;
  const { root, element, settle } = setup(t, { readPage: () => new Promise(resolve => { answer = resolve; }) });
  await React.act(() => root.render(element(NEWS)));
  const card = document.querySelector("a");
  assert.equal(card.dataset.state, "loading");
  assert.equal(card.getAttribute("aria-busy"), "true");
  assert.equal(card.querySelector(".el-unfurl-site").textContent, "news.example.org");
  assert.equal(card.querySelectorAll(".el-unfurl-line").length, 4);
  assert.equal(card.querySelector(".el-unfurl-thumb [data-placeholder]").style.aspectRatio, "1 / 1");
  const states = [];
  new window.MutationObserver(() => states.push(card.dataset.state + "/" + card.dataset.layout))
    .observe(card, { attributes: true, attributeFilter: ["data-state", "data-layout"] });
  await React.act(async () => { answer(NEWS_PAGE); });
  await settle();
  await settle();
  assert.equal(document.querySelector("a"), card);
  assert.deepEqual([...new Set(states)], ["ready/large"], "text and image box arrive in one render");
  assert.equal(card.querySelector(".el-unfurl-media .el-unfurl-frame").style.aspectRatio, "1.905 / 1");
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
  assert.equal(document.querySelector(".el-unfurl-title").textContent, "Stored title");
});

test("a stale page refreshes in the background and keeps its card when the refresh fails", async t => {
  const record = { url: SO, title: "Old title", description: "", siteName: "", video: false, media: [], checkedAt: Date.now() - REFRESH_AFTER_MS };
  const { root, reads, element, settle } = setup(t, { stored: [[SO, record]], readPage: () => Promise.reject(new Error("offline")) });
  await React.act(() => root.render(element(SO)));
  await settle();
  assert.deepEqual(reads, [SO]);
  assert.equal(document.querySelector(".el-unfurl-title").textContent, "Old title");
  await settle();
  const [[, saved]] = JSON.parse(localStorage.getItem(PAGE_STORE_KEY)).posts;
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
    assert.equal(createPageStore({ storage: { getItem: () => value }, now: () => 1 }).posts.size, 0);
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
  assert.equal(previewsPage("https://linear.app/acme/issue/ENG-1"), true, "Linear's own card wins by order, not by a site list");
});

test("Buzz without host.readPage registers only the X card; without requestBytes a page card has no images", async t => {
  const registered = [];
  apply({ react: React, conversation: { registerLinkPreview(value) { registered.push(value.id); } }, host: { async request() {} } });
  assert.deepEqual(registered, ["twitter"]);
  const reads = [];
  const { root, element, settle } = setup(t, {
    host: { async request() {}, async readPage(url) { reads.push(url); return NEWS_PAGE; } },
  });
  await React.act(() => root.render(element(NEWS)));
  await settle();
  const card = document.querySelector("a");
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "none");
  assert.equal(document.images.length, 0);
});

test("a card off screen reads nothing until it scrolls into view", async t => {
  const observers = [];
  const { root, reads, element, settle } = setup(t, { pages: { [SO]: SO_PAGE } });
  globalThis.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; this.disconnected = false; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  await React.act(() => root.render(element(SO)));
  await settle();
  assert.deepEqual(reads, []);
  await React.act(async () => observers[0].callback([{ isIntersecting: true }]));
  await settle();
  assert.deepEqual(reads, [SO]);
  assert.equal(observers[0].disconnected, true);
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
  const entries = new Map();
  globalThis.caches = { async open() { return {
    async match(key) { return entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key, response) { entries.set(key, await response.blob()); },
    async delete(key) { return entries.delete(key); },
    async keys() { return [...entries.keys()].map(url => ({ url })); },
  }; }, async delete() { entries.clear(); } };
  t.after(() => { delete globalThis.caches; });
  entries.set("https://stray.example.org/old.png", new Blob([png(1, 1)], { type: "image/png" }));
  const { root, element, settle } = setup(t, { pages: { [NEWS]: NEWS_PAGE } });
  await React.act(() => root.render(element(NEWS)));
  for (let i = 0; i < 4; i++) await settle();
  assert.deepEqual([...entries.keys()].sort(), ["https://cdn.example.org/story.jpg", "https://news.example.org/icon.png"],
    "the stray entry left at start-up; the page's image and icon stayed");
  const [[, saved]] = JSON.parse(localStorage.getItem(PAGE_STORE_KEY)).posts;
  assert.equal(saved.media[0].bytes, IMAGES["https://cdn.example.org/story.jpg"].length);
  assert.equal(saved.icon.bytes, IMAGES["https://news.example.org/icon.png"].length);
});

test("page and post stores share image ownership, expiry and the full-storage rule", () => {
  const deleted = [];
  const imageCache = { async delete(src) { deleted.push(src); } };
  const owners = [];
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
  const expired = createPageStore({ storage: { getItem: () => JSON.stringify({ v: 1, posts: [[SO, old]] }) }, now: Date.now });
  assert.equal(expired.posts.size, 0);
});

test("a page whose image fails to load gets a card without an empty image box", async t => {
  let fail = true;
  const { root, bytes, element, settle } = setup(t, {
    pages: { [NEWS]: NEWS_PAGE },
    requestBytes: url => fail && url.includes("story")
      ? { status: 404, headers: {}, body: new Uint8Array() }
      : { status: 200, headers: { "content-type": "image/png" }, body: IMAGES[url] },
  });
  await React.act(() => root.render(element(NEWS)));
  for (let i = 0; i < 3; i++) await settle();
  const card = document.querySelector("a");
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.dataset.layout, "none");
  assert.equal(card.querySelector(".el-unfurl-frame"), null);
  assert.ok(card.querySelector(".el-unfurl-icon img"));
  assert.equal(bytes.filter(url => url.includes("story")).length, 1);
});
