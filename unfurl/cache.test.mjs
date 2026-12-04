import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  apply, createPostStore, MAX_IMAGE_CACHE_BYTES, MAX_POST_AGE_MS, MAX_STORE_CHARS, openImageCache, POST_STORE_KEY,
} from "./plugin.js";

const SRC = "https://pbs.twimg.com/media/a.jpg?name=small";
const post = (src = SRC, extra = {}) => ({
  author: "Jack", handle: "@jack", text: "Post pic.twitter.com/abc",
  media: [{ src, alt: "Photo", video: false, width: 1200, height: 675 }], checkedAt: Date.now(), ...extra,
});
const settle = (ms = 0) => React.act(() => new Promise(resolve => setTimeout(resolve, ms)));

/** A Cache API double: entries by URL, with every put and delete recorded. */
function fakeCaches({ match, open } = {}) {
  const entries = new Map();
  const log = { puts: [], deletes: [], dropped: [] };
  const cache = {
    async match(key) { return match ? match(key, entries) : entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key, response) { log.puts.push(key); entries.set(key, await response.blob()); },
    async delete(key) { log.deletes.push(key); return entries.delete(key); },
    async keys() { return [...entries.keys()].map(url => ({ url })); },
  };
  return {
    entries, log, cache,
    api: { open: open ?? (async () => cache), async delete(name) { log.dropped.push(name); entries.clear(); return true; } },
  };
}

function memoryStorage(initial = {}, { failWrites = false } = {}) {
  const values = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem(key, value) {
      if (failWrites) throw new Error("QuotaExceededError");
      writes.push(key);
      values.set(key, String(value));
    },
    removeItem: key => { values.delete(key); },
  };
}

function setup(t, { storage, caches, request, requestBytes }) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: storage, caches, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.querySelector("main"));
  const urls = { made: 0, revoked: 0 };
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = () => { urls.made++; return "blob:test/" + urls.made; };
  URL.revokeObjectURL = () => { urls.revoked++; };
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    for (const key of ["window", "document", "localStorage", "caches", "IS_REACT_ACT_ENVIRONMENT"]) delete globalThis[key];
  });
  const bytes = [];
  let renderer;
  const restart = () => apply({
    react: React,
    conversation: { registerLinkPreview(value) { renderer = value; } },
    host: {
      request: request ?? (async ({ url }) => {
        const id = new URL(url).searchParams.get("id");
        if (id) return { status: 200, body: JSON.stringify({ id_str: id, mediaDetails: [{ type: "photo", media_url_https: "https://pbs.twimg.com/media/" + id + ".jpg", original_info: { width: 1200, height: 675 } }] }) };
        return { status: 200, body: JSON.stringify({ url: new URL(url).searchParams.get("url"), author_name: "Jack", html: '<blockquote class="twitter-tweet"><p>Post pic.twitter.com/abc</p></blockquote>' }) };
      }),
      async requestBytes(options) {
        bytes.push(options.url);
        return requestBytes ? requestBytes(options) : { status: 200, headers: { "content-type": "image/jpeg" }, body: new Uint8Array([1, 2, 3]) };
      },
    },
  });
  restart();
  const element = id => React.createElement(renderer.component, { key: id, url: "https://x.com/jack/status/" + id, open: () => false });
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
  const cache = { deleted: [], async delete(src) { this.deleted.push(src); } };
  const store = createPostStore({ storage: memoryStorage({}, { failWrites: true }), imageCache: cache, now: Date.now });
  for (let id = 1; id <= 5; id++) store.set(String(id), post("https://pbs.twimg.com/media/" + id + ".jpg?name=small"));
  store.save();
  assert.equal(store.posts.size, 5);
  assert.equal(store.cachesImages(), false);
  store.imageStored("https://pbs.twimg.com/media/1.jpg?name=small", 100);
  assert.deepEqual(cache.deleted, ["https://pbs.twimg.com/media/1.jpg?name=small"]);
  assert.equal(store.posts.get("1").media[0].bytes, undefined);
});

test("images saved before local storage filled up leave unless the saved store still owns them", () => {
  let fail = false;
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem(key, value) { if (fail) throw new Error("quota"); values.set(key, value); } };
  const deleted = [];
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
  assert.equal(store.posts.get("1").media[0].bytes, 10);
});

test("without local storage no image bytes are cached and the old cache is removed", async t => {
  const caches = fakeCaches();
  caches.entries.set(SRC, new Blob([new Uint8Array([1])], { type: "image/jpeg" }));
  const { root, element } = setup(t, { storage: undefined, caches: caches.api });
  await React.act(() => root.render(element("62")));
  await settle(20);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  assert.deepEqual(caches.log.dropped, ["enrichlayer.unfurl.media.v1"]);
  assert.deepEqual(caches.log.puts, []);
  assert.equal(caches.entries.size, 0);
});

test("an image recorded after its post left, or never stored, is deleted; start-up removes leftovers", async () => {
  const deleted = [];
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

test("the image byte cap holds when sizes are recorded, not only on save", () => {
  const deleted = [];
  const store = createPostStore({ storage: memoryStorage(), imageCache: { async delete(src) { deleted.push(src); } }, now: Date.now });
  const size = 1024 * 1024;
  const count = MAX_IMAGE_CACHE_BYTES / size + 3;
  for (let id = 1; id <= count; id++) {
    const src = "https://pbs.twimg.com/media/" + id + ".jpg?name=small";
    store.set(String(id), post(src));
    store.imageStored(src, size);
  }
  let total = 0;
  for (const record of store.posts.values()) for (const item of record.media) total += item.bytes ?? 0;
  assert.ok(total <= MAX_IMAGE_CACHE_BYTES);
  assert.equal(deleted.length, 3);
  assert.ok(!store.posts.has("1") && store.posts.has(String(count)));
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
  assert.equal(store.stale(store.posts.get("3")), true, "a clock gone wrong or a planted date cannot pin a post");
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
    requestBytes: () => fail ? { status: 404, headers: {}, body: new Uint8Array() } : { status: 200, headers: { "content-type": "image/jpeg" }, body: new Uint8Array([1]) },
  });
  await React.act(() => root.render(element("63")));
  await settle(20);
  assert.equal(document.querySelector("a").dataset.state, "ready");
  assert.equal(document.querySelector("[data-el-unfurl-frame]"), null);
  assert.equal(bytes.length, 1);
  fail = false;
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("63")));
  await settle(20);
  assert.equal(bytes.length, 2);
  assert.equal(document.querySelector("[data-el-unfurl-frame] img").alt, "Post photo");
});

test("a Cache API that does not answer within a second is turned off; its late answer is ignored", async t => {
  let late;
  const caches = fakeCaches({ match: () => new Promise(resolve => { late = resolve; }) });
  const { root, bytes, element } = setup(t, { storage: memoryStorage(), caches: caches.api });
  await React.act(() => root.render(element("64")));
  await settle(50);
  assert.equal(bytes.length, 0, "the cache gets one second");
  await settle(1000);
  assert.equal(bytes.length, 1);
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  late(new Response(new Blob([new Uint8Array([9])], { type: "image/jpeg" })));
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
  let answerImage;
  const { root, element, urls } = setup(t, {
    storage: memoryStorage(), caches: undefined,
    requestBytes: () => new Promise(resolve => { answerImage = resolve; }),
  });
  await React.act(() => root.render(element("68")));
  await settle(20);
  await React.act(() => root.render(null));
  answerImage({ status: 200, headers: { "content-type": "image/jpeg" }, body: new Uint8Array([1]) });
  await settle(10);
  assert.equal(urls.made, 0, "the late image is not turned into an object URL");
  await React.act(() => root.render(element("68")));
  await settle(10);
  assert.equal(urls.made, 1);
  await React.act(() => root.render(null));
  assert.equal(urls.revoked, 1);
});
