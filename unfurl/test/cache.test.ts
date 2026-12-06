import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  apply, createPageStore, createPostStore, createSiteIconStore, MAX_IMAGE_CACHE_BYTES, MAX_POST_AGE_MS, MAX_STORE_CHARS, openImageCache, POST_STORE_KEY,
} from "./plugin.ts";
import { host, present, storage as fakeStorage, type BytesReply, type Renderer } from "./fakes.ts";

/** What a fake host.request answers. */
type Answer = { status: number; body: string };
/** The fake Cache API's entries, by URL. */
type Entries = Map<string, Blob>;
/** One cache of the fake Cache API. */
type FakeCache = {
  match(key: string): Promise<Pick<Response, "blob"> | undefined>;
  put(key: string, response: Response): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(): Promise<{ url: string }[]>;
};

/** A JPEG header naming 800 x 600: enough for imageSize, so the image passes the decoded-size limit. */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x02, 0x58, 0x03, 0x20, 3]);

const SRC = "https://pbs.twimg.com/media/a.jpg?name=small";
const post = (src = SRC, extra: object = {}) => ({
  author: "Jack", handle: "@jack", text: "Post pic.twitter.com/abc",
  media: [{ src, alt: "Photo", video: false, width: 1200, height: 675 }], checkedAt: Date.now(), ...extra,
});
const settle = (ms = 0) => React.act(() => new Promise(resolve => setTimeout(resolve, ms)));

/** A Cache API double: entries by URL, with every put and delete recorded. */
function fakeCaches({ match, open }: {
  match?: (key: string, entries: Entries) => Pick<Response, "blob"> | undefined | Promise<Pick<Response, "blob"> | undefined>; open?: () => Promise<FakeCache>;
} = {}) {
  const entries: Entries = new Map();
  const log: { puts: string[]; deletes: string[]; dropped: string[] } = { puts: [], deletes: [], dropped: [] };
  const cache: FakeCache = {
    async match(key: string) { return match ? match(key, entries) : entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key: string, response: Response) { log.puts.push(key); entries.set(key, await response.blob()); },
    async delete(key: string) { log.deletes.push(key); return entries.delete(key); },
    async keys() { return [...entries.keys()].map(url => ({ url })); },
  };
  return {
    entries, log, cache,
    api: { open: open ?? (async () => cache), async delete(name: string) { log.dropped.push(name); entries.clear(); return true; } },
  };
}

function memoryStorage(initial: Record<string, string> = {}, { failWrites = false }: { failWrites?: boolean } = {}) {
  const values = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    writes,
    getItem: (key: string) => values.has(key) ? values.get(key) ?? null : null,
    setItem(key: string, value: string) {
      if (failWrites) throw new Error("QuotaExceededError");
      writes.push(key);
      values.set(key, String(value));
    },
    removeItem: (key: string) => { values.delete(key); },
  };
}

function setup(t: TestContext, { storage, caches, request, requestBytes }: {
  storage?: object | null; caches?: object; request?: (options: { url: string }) => Promise<Answer>;
  requestBytes?: (options: { url: string }) => BytesReply | Promise<BytesReply>;
}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: storage, caches, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(present(document.querySelector("main")));
  const urls = { made: 0, revoked: 0 };
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = () => { urls.made++; return "blob:test/" + urls.made; };
  URL.revokeObjectURL = () => { urls.revoked++; };
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    for (const key of ["window", "document", "localStorage", "caches", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
  });
  const bytes: string[] = [];
  let renderer: Renderer | undefined;
  const restart = () => apply(host({
    react: React,
    conversation: { registerLinkPreview(value: Renderer) { renderer = value; } },
    host: {
      request: request ?? (async ({ url }: { url: string }) => {
        const id = new URL(url).searchParams.get("id");
        if (id) return { status: 200, body: JSON.stringify({ id_str: id, mediaDetails: [{ type: "photo", media_url_https: "https://pbs.twimg.com/media/" + id + ".jpg", original_info: { width: 1200, height: 675 } }] }) };
        return { status: 200, body: JSON.stringify({ url: new URL(url).searchParams.get("url"), author_name: "Jack", html: '<blockquote class="twitter-tweet"><p>Post pic.twitter.com/abc</p></blockquote>' }) };
      }),
      async requestBytes(options: { url: string }) {
        bytes.push(options.url);
        return requestBytes ? requestBytes(options) : { status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG };
      },
    },
  }));
  restart();
  const element = (id: string, key: string | number = id) => React.createElement(present(renderer).component, { key, url: "https://x.com/jack/status/" + id, open: () => false });
  return { root, bytes, element, restart, urls };
}

test("when local storage refuses every write, posts stay in memory and no image is left in the cache", async t => {
  const caches = fakeCaches();
  const storage = memoryStorage({}, { failWrites: true });
  const { root, bytes, element } = setup(t, { storage, caches: caches.api });
  await React.act(() => root.render(["60", "61"].map(element)));
  await settle(20);
  assert.equal(document.querySelectorAll("a[data-state=ready]").length, 2, "both cards still show");
  assert.equal(document.querySelectorAll("[data-el-unfurl-frame] img").length, 2, "their images too, from memory");
  assert.equal(bytes.length, 2);
  assert.equal(caches.entries.size, 0, "nothing is cached that no saved post could own");

  // The store itself: posts survive a failing save, and images recorded later are deleted.
  const cache: { deleted: string[]; delete(src: string): Promise<void> } = { deleted: [], async delete(src) { this.deleted.push(src); } };
  const store = createPostStore({ storage: memoryStorage({}, { failWrites: true }), imageCache: cache, now: Date.now });
  for (let id = 1; id <= 5; id++) store.set(String(id), post("https://pbs.twimg.com/media/" + id + ".jpg?name=small"));
  store.save();
  assert.equal(store.posts.size, 5);
  assert.equal(store.cachesImages(), false);
  store.imageStored("https://pbs.twimg.com/media/1.jpg?name=small", 100);
  assert.deepEqual(cache.deleted, ["https://pbs.twimg.com/media/1.jpg?name=small"]);
  assert.equal(present(present(store.posts.get("1")).media)[0].bytes, undefined);
});

test("images saved before local storage filled up leave unless the saved store still owns them", () => {
  let fail = false;
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem(key: string, value: string) { if (fail) throw new Error("quota"); values.set(key, value); } };
  const deleted: string[] = [];
  const store = createPostStore({ storage, imageCache: { async delete(src) { deleted.push(src); } }, now: Date.now });
  const a = "https://pbs.twimg.com/media/a.jpg?name=small";
  const b = "https://pbs.twimg.com/media/b.jpg?name=small";
  store.set("1", post(a));
  store.save();
  store.imageStored(a, 10);
  store.save();
  store.set("2", post(b));
  store.imageStored(b, 10);
  fail = true;
  store.save();
  assert.deepEqual(deleted, [b], "a is in the saved store, b never reached it");
  assert.equal(present(present(store.posts.get("1")).media)[0].bytes, 10);
});

test("without local storage no image bytes are cached and the old cache is removed", async t => {
  const caches = fakeCaches();
  caches.entries.set(SRC, new Blob([JPEG], { type: "image/jpeg" }));
  const { root, element } = setup(t, { storage: undefined, caches: caches.api });
  await React.act(() => root.render(element("62")));
  await settle(20);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  assert.deepEqual(caches.log.dropped, ["enrichlayer.unfurl.media.v1"]);
  assert.deepEqual(caches.log.puts, []);
  assert.equal(caches.entries.size, 0);
});

test("an image recorded after its post left, or never stored, is deleted; start-up removes leftovers", async () => {
  const deleted: string[] = [];
  const store = createPostStore({ storage: memoryStorage(), imageCache: { async delete(src) { deleted.push(src); } }, now: Date.now });
  store.set("1", post());
  store.set("1", { missing: true, checkedAt: Date.now() });
  store.imageStored(SRC, 10);
  assert.deepEqual(deleted, [SRC], "the download finished after the post was marked missing");

  // A stored post that fails validation on load leaves its image behind; reconcile removes it.
  const caches = fakeCaches();
  const kept = "https://pbs.twimg.com/media/kept.jpg?name=small";
  for (const src of [SRC, kept, "https://pbs.twimg.com/media/stray.jpg?name=small"]) caches.entries.set(src, new Blob([new Uint8Array([1])]));
  const storage = memoryStorage({ [POST_STORE_KEY]: JSON.stringify({ v: 1, posts: [
    ["1", post(SRC, { text: "x".repeat(4001) })],
    ["2", post(kept)],
  ] }) });
  const reread = createPostStore({ storage, imageCache: openImageCache(caches.api), now: Date.now });
  assert.deepEqual([...reread.posts.keys()], ["2"]);
  await reread.reconcile();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual([...caches.entries.keys()], [kept]);
});

test("one 100 MB image cap holds whenever a size is recorded: the least recently viewed image leaves, its post stays", () => {
  assert.equal(MAX_IMAGE_CACHE_BYTES, 100 * 1024 * 1024);
  const deleted: string[] = [];
  let at = 1000;
  const store = createPostStore({ storage: memoryStorage(), imageCache: { async delete(src) { deleted.push(src); } }, now: () => at++ });
  const size = 1024 * 1024;
  const count = MAX_IMAGE_CACHE_BYTES / size + 3;
  const src = (id: string | number) => "https://pbs.twimg.com/media/" + id + ".jpg?name=small";
  for (let id = 1; id <= count; id++) {
    store.set(String(id), post(src(id)));
    store.imageStored(src(id), size);
    // Post 1 is viewed again before every new image, so it stays the most recently viewed.
    if (id > 1) store.imageStored(src(1), size);
  }
  let total = 0;
  for (const record of store.posts.values()) for (const item of present(record.media)) total += item.bytes ?? 0;
  assert.ok(total <= MAX_IMAGE_CACHE_BYTES);
  assert.deepEqual(deleted, [src(2), src(3), src(4)], "the least recently viewed leave first");
  assert.equal(store.posts.size, count, "every post keeps its text");
  assert.equal(present(present(store.posts.get("2")).media)[0].bytes, undefined, "an evicted image is read again when next shown");
  assert.equal(present(present(store.posts.get("1")).media)[0].bytes, size);
});

test("the cap is one budget across X media, page images and icons, persisted with view times", () => {
  const storage = memoryStorage();
  const deleted: string[] = [];
  const imageCache = { async delete(src: string) { deleted.push(src); } };
  let at = 1;
  const now = () => at++;
  const owners: NonNullable<Parameters<typeof createPostStore>[0]["peers"]> = [];
  const posts = createPostStore({ storage, imageCache, now, peers: owners });
  const pages = createPageStore({ storage, imageCache, now, peers: owners });
  const icons = createSiteIconStore({ storage, imageCache, now, peers: owners });
  owners.push(posts, pages, icons);
  const third = Math.floor(MAX_IMAGE_CACHE_BYTES / 3);
  const xSrc = "https://pbs.twimg.com/media/x.jpg?name=small";
  posts.set("1", post(xSrc));
  posts.imageStored(xSrc, third);
  const page = "https://news.example.org/a";
  const pageImage = "https://cdn.example.org/a.jpg";
  pages.set(page, { url: page, title: "A", description: "", siteName: "", video: false, media: [{ src: pageImage, alt: "", video: false }],
    icon: { src: "https://news.example.org/favicon.png" }, checkedAt: Date.now() });
  pages.imageStored(pageImage, third);
  icons.set("https://news.example.org/", { url: "https://news.example.org/", icon: { src: "https://news.example.org/favicon.png" }, checkedAt: Date.now() });
  icons.imageStored("https://news.example.org/favicon.png", 1024);
  pages.imageStored("https://news.example.org/favicon.png", 1024);
  assert.deepEqual(deleted, [], "an icon two stores record counts once; all fit");
  // The X photo and the page image are viewed again; the icon is now the one viewed longest ago.
  posts.imageStored(xSrc, third);
  pages.imageStored(pageImage, third);
  const second = "https://cdn.example.org/b.jpg";
  pages.set(page + "b", { url: page + "b", title: "B", description: "", siteName: "", video: false, media: [{ src: second, alt: "", video: false }], checkedAt: Date.now() });
  pages.imageStored(second, third - 4096);
  assert.deepEqual(deleted, [], "under the cap: nothing leaves");
  // Re-cached to fill the budget exactly, the icon's 1 KB puts the total over 100 MB: only the icon leaves.
  pages.imageStored(second, MAX_IMAGE_CACHE_BYTES - 2 * third);
  assert.deepEqual(deleted, ["https://news.example.org/favicon.png"], "the icon, viewed longest ago, leaves first, from both stores");
  let total = 0;
  for (const store of owners) for (const item of store.cachedImages()) total += item.src.endsWith("favicon.png") ? 0 : item.bytes;
  assert.ok(total <= MAX_IMAGE_CACHE_BYTES);
  pages.save();
  posts.save();
  icons.save();
  const reread = createPageStore({ storage, imageCache, now });
  assert.equal(present(present(reread.posts.get(page)).icon).bytes, undefined);
  assert.equal(present(present(reread.posts.get(page)).media)[0].bytes, third);
  assert.ok(Number.isFinite(present(present(reread.posts.get(page)).media)[0].viewedAt), "view times survive a restart");
  const iconsAgain = createSiteIconStore({ storage, imageCache, now });
  assert.equal(present(present(iconsAgain.posts.get("https://news.example.org/")).icon).bytes, undefined);
});

test("at start, a cache recorded over the budget is trimmed, least recently viewed first, until all fit in 100 MB", async t => {
  const size = 1024 * 1024;
  const stored = [];
  for (let id = 1; id <= 110; id++) {
    stored.push([String(id), post("https://pbs.twimg.com/media/" + id + ".jpg?name=small", {
      media: [{ src: "https://pbs.twimg.com/media/" + id + ".jpg?name=small", alt: "Photo", video: false, width: 1200, height: 675, bytes: size, viewedAt: id }],
    })]);
  }
  const caches = fakeCaches();
  const storage = memoryStorage({ [POST_STORE_KEY]: JSON.stringify({ v: 1, posts: stored }) });
  setup(t, { storage, caches: caches.api });
  await settle(10);
  // the post store, read as JSON: its posts as [id, record] pairs
  const kept = (JSON.parse(present(storage.getItem(POST_STORE_KEY))) as { posts: [string, { media: { bytes?: number }[] }][] }).posts;
  assert.equal(kept.length, 110, "every post keeps its text");
  assert.equal(kept.filter(([, record]) => record.media[0].bytes).length, 100);
  assert.equal(present(kept.find(([id]) => id === "10"))[1].media[0].bytes, undefined, "the ten viewed longest ago lost their bytes");
  assert.equal(present(kept.find(([id]) => id === "11"))[1].media[0].bytes, size);
});

test("posts expire after a month, a future check date counts as stale, and reading does not rewrite the store", () => {
  const now = Date.now();
  const storage = memoryStorage({ [POST_STORE_KEY]: JSON.stringify({ v: 1, posts: [
    ["1", post(SRC, { checkedAt: now - MAX_POST_AGE_MS - 1 })],
    ["2", post(SRC, { checkedAt: now - MAX_POST_AGE_MS + 60_000 })],
    ["3", post(SRC, { checkedAt: now + 365 * 24 * 60 * 60_000 })],
  ] }) });
  const store = createPostStore({ storage, now: () => now });
  assert.deepEqual([...store.posts.keys()], ["2", "3"]);
  assert.equal(store.stale(present(store.posts.get("3"))), true, "a clock gone wrong or a planted date cannot pin a post");
  store.get("2");
  store.get("3");
  return Promise.resolve().then(() => {
    assert.deepEqual(storage.writes, [], "a read only reorders in memory");
    assert.ok(MAX_STORE_CHARS <= 100_000);
  });
});

test("a failed image leaves the card instead of a grey box and is asked for again next time", async t => {
  let fail = true;
  const { root, bytes, element } = setup(t, {
    storage: memoryStorage(), caches: undefined,
    requestBytes: (): BytesReply => fail ? { status: 404, headers: {}, body: new Uint8Array() } : { status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG },
  });
  await React.act(() => root.render(element("63")));
  await settle(20);
  assert.equal(present(document.querySelector<HTMLElement>("a")).dataset.state, "ready");
  assert.equal(document.querySelector("[data-el-unfurl-frame]"), null);
  assert.equal(bytes.length, 1);
  fail = false;
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("63")));
  await settle(20);
  assert.equal(bytes.length, 2);
  assert.equal(present(document.querySelector<HTMLImageElement>("[data-el-unfurl-frame] img")).alt, "Post photo");
});

test("a Cache API that does not answer within a second is turned off; its late answer is ignored", async t => {
  let late: ((value: Pick<Response, "blob">) => void) | undefined;
  const caches = fakeCaches({ match: () => new Promise<Pick<Response, "blob">>(resolve => { late = resolve; }) });
  const { root, bytes, element } = setup(t, { storage: memoryStorage(), caches: caches.api });
  await React.act(() => root.render(element("64")));
  await settle(50);
  assert.equal(bytes.length, 0, "the cache gets one second");
  await settle(1000);
  assert.equal(bytes.length, 1);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  present(late)(new Response(new Blob([JPEG], { type: "image/jpeg" })));
  await React.act(() => root.render([element("64"), element("65")]));
  await settle(50);
  assert.equal(bytes.length, 2, "the next image does not wait on the cache");
  assert.deepEqual(caches.log.puts, [], "no bytes are queued for a cache that is off");
});

test("a planted cache entry of the wrong type or size is not shown and is deleted", async t => {
  const caches = fakeCaches();
  const { root, bytes, element } = setup(t, { storage: memoryStorage(), caches: caches.api });
  caches.entries.set("https://pbs.twimg.com/media/66.jpg?name=small", new Blob(["<svg/>"], { type: "image/svg+xml" }));
  caches.entries.set("https://pbs.twimg.com/media/67.jpg?name=small", new Blob([new Uint8Array(1024 * 1024 + 1)], { type: "image/jpeg" }));
  await React.act(() => root.render(["66", "67"].map(element)));
  await settle(30);
  assert.equal(bytes.length, 2, "both came from pbs.twimg.com instead");
  assert.ok(caches.log.deletes.includes("https://pbs.twimg.com/media/66.jpg?name=small"));
  assert.ok(caches.log.deletes.includes("https://pbs.twimg.com/media/67.jpg?name=small"));
  for (const blob of caches.entries.values()) assert.equal(blob.type, "image/jpeg");
});

test("unmounting while a post or image is loading leaves no state update and no object URL", async t => {
  let answerImage: ((value: BytesReply) => void) | undefined;
  const { root, element, urls } = setup(t, {
    storage: memoryStorage(), caches: undefined,
    requestBytes: () => new Promise<BytesReply>(resolve => { answerImage = resolve; }),
  });
  await React.act(() => root.render(element("68")));
  await settle(20);
  await React.act(() => root.render(null));
  present(answerImage)({ status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG });
  await settle(10);
  assert.equal(urls.made, 0, "the late image is not turned into an object URL");
  await React.act(() => root.render(element("68")));
  await settle(10);
  assert.equal(urls.made, 0, "nothing kept the late bytes: the next mount asks again");
  present(answerImage)({ status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG });
  await settle(10);
  assert.equal(urls.made, 1);
  await React.act(() => root.render(null));
  assert.equal(urls.revoked, 1);
});

test("a cached response whose body never arrives is given one second, like the cache read, and the cache is then off", async () => {
  const caches = fakeCaches({ match: () => ({ blob: () => new Promise(() => {}) }) });
  const imageCache = openImageCache(caches.api);
  const started = Date.now();
  assert.equal(await present(imageCache).match(SRC), null);
  const waited = Date.now() - started;
  assert.ok(waited >= 900 && waited < 3000, `waited ${waited} ms`);
  await assert.rejects(present(imageCache).put(SRC, new Blob([JPEG], { type: "image/jpeg" })), /off/);
});

test("a cached image that fails to decode leaves the card and its cache entry is deleted", async t => {
  const caches = fakeCaches();
  const src = "https://pbs.twimg.com/media/69.jpg?name=small";
  const { root, element } = setup(t, { storage: memoryStorage(), caches: caches.api });
  caches.entries.set(src, new Blob([JPEG], { type: "image/jpeg" }));
  await React.act(() => root.render(element("69")));
  await settle(30);
  const img = document.querySelector("[data-el-unfurl-frame] img");
  assert.ok(img, "the cached bytes are shown first");
  await React.act(() => { img.dispatchEvent(new window.Event("error")); });
  assert.ok(caches.log.deletes.includes(src), "the entry that did not decode is deleted");
  assert.equal(document.querySelector("[data-el-unfurl-frame]"), null);
});

test("X media whose header names more than 16 megapixels, or no size, is not shown", async t => {
  const huge = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0x4e, 0x20, 0x4e, 0x20, 3, 0, 0, 0, 0, 0, 0]);
  let body = huge;
  const { root, bytes, element } = setup(t, {
    storage: memoryStorage(), caches: undefined,
    requestBytes: () => ({ status: 200, headers: { "content-type": "image/jpeg" }, body }),
  });
  await React.act(() => root.render(element("70")));
  await settle(30);
  assert.equal(bytes.length, 1);
  assert.equal(document.querySelector("[data-el-unfurl-frame]"), null, "20000 x 20000 is refused");
  body = new Uint8Array([0xff, 0xd8, 1, 2, 3]);
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("70")));
  await settle(30);
  assert.equal(bytes.length, 2);
  assert.equal(document.querySelector("[data-el-unfurl-frame]"), null, "an unknown size is refused");
});

/** Node's garbage collector, so a test can show that nothing still references a Blob. */
function collectGarbage() {
  setFlagsFromString("--expose-gc");
  return runInNewContext("gc");
}

test("images live on disk: cards mounted together share one read, and unmounting every card leaves no Blob or object URL", async t => {
  let matches = 0;
  const caches = fakeCaches({ match: (key, entries) => { matches++; return entries.has(key) ? new Response(entries.get(key)) : undefined; } });
  const { root, bytes, element, urls } = setup(t, { storage: memoryStorage(), caches: caches.api });
  const blobs: WeakRef<Blob | MediaSource>[] = [];
  const made = URL.createObjectURL;
  URL.createObjectURL = blob => { blobs.push(new WeakRef(blob)); return made(blob); };
  await React.act(() => root.render([element("71", "a"), element("71", "b")]));
  await settle(30);
  assert.equal(document.querySelectorAll("[data-el-unfurl-frame] img").length, 2);
  assert.equal(bytes.length, 1, "two cards on screen together share one read");
  assert.equal(urls.made, 2, "each card has its own object URL");
  assert.ok(caches.entries.has("https://pbs.twimg.com/media/71.jpg?name=small"), "the bytes are on disk");

  await React.act(() => root.render(null));
  await settle(10);
  assert.equal(urls.revoked, urls.made, "every object URL is revoked");
  const gc = collectGarbage();
  for (let i = 0; i < 5 && blobs.some(ref => ref.deref()); i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
    gc();
  }
  assert.ok(blobs.length > 0 && blobs.every(ref => ref.deref() === undefined), "no Blob is referenced once no card shows it");

  const before = matches;
  await React.act(() => root.render(element("71")));
  await settle(30);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  assert.ok(matches > before, "the next mount reads the bytes from disk");
  assert.equal(bytes.length, 1, "not from the network");
});

test("with the Cache API off, each mount downloads its image again, still within the size checks", async t => {
  const { root, bytes, element, urls } = setup(t, { storage: memoryStorage(), caches: undefined });
  await React.act(() => root.render(element("72")));
  await settle(20);
  assert.equal(bytes.length, 1);
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("72")));
  await settle(20);
  assert.equal(bytes.length, 2);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  await React.act(() => root.render(null));
  assert.equal(urls.revoked, urls.made);
});
