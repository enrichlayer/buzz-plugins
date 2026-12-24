import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply } from "./plugin.ts";
import { host, present, storage as fakeStorage, type BytesReply, type Renderer } from "./fakes.ts";

/** A JPEG header naming 800 x 600: enough for imageSize, so the image passes the decoded-size limit. */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x02, 0x58, 0x03, 0x20, 3]);

test("equivalent status links share a text-only preview and disclose only the ID", async t => {
  // the plugin's manifest, read as JSON: its host block
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as { host: unknown };
  assert.deepEqual(manifest.host, {
    networkOrigins: ["https://publish.x.com", "https://cdn.syndication.twimg.com", "https://pbs.twimg.com", "https://buzz-private-preview.verticalint-cloudflare.workers.dev"],
    publicPages: true,
    publicImages: true,
    processes: [{ id: "unfurl-broker", program: "enrichlayer-unfurl-broker" }],
  });
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
    Reflect.deleteProperty(globalThis, "localStorage");
    Reflect.deleteProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT");
  });
  let renderer: Renderer | undefined;
  const requests: string[] = [];
  apply(host({
    react: React,
    conversation: { registerLinkPreview(value: Renderer) { if (value.id === "twitter") renderer = value; } },
    host: { async request({ url }: { url: string }) {
      requests.push(url);
      return { status: 200, body: JSON.stringify({
        url: "https://x.com/jack/status/20", author_name: "Jack",
        html: '<blockquote class="twitter-tweet"><p>A &amp; B<br><a>link</a><img src=x><script>bad</script></p></blockquote>',
      }) };
    } },
  }));
  for (const url of ["https://x.com.evil.test/jack/status/20", "https://x.com/jack",
    "https://user@x.com/i/status/20", "https://x.com/jack/status/20abc"]) {
    assert.equal(present(renderer).matches(url), false);
  }
  const urls = ["https://mobile.twitter.com/i/web/status/20?s=private", "https://x.com/jack/status/20/photo/1"];
  let opened: string | undefined;
  let handled = false;
  function card(url: string) {
    assert.ok(present(renderer).matches(url));
    return React.createElement(present(renderer).component, { key: url, url, open: () => { opened = url; return handled; } });
  }
  function click(element: Element, init: MouseEventInit = {}) {
    const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    element.dispatchEvent(event);
    return event;
  }
  await React.act(() => root.render(urls.map(card)));
  assert.deepEqual(requests, ["https://publish.x.com/oembed?url=https%3A%2F%2Fx.com%2Fi%2Fstatus%2F20&omit_script=true"]);
  const cards = document.querySelectorAll<HTMLElement>("main > a");
  assert.equal(cards.length, 2);
  assert.equal(document.querySelector("button"), null);
  for (const [index, link] of cards.entries()) {
    assert.equal(link.getAttribute("href"), urls[index]);
    assert.equal(link.getAttribute("target"), "_blank");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    assert.equal(link.title, "Open post on X");
    assert.equal(link.className, "el-unfurl-card");
  }
  assert.equal(cards[0].textContent, "𝕏x.com Jack @jackA & B\nlink");
  assert.equal(present(cards[0].querySelector(".el-unfurl-author")).textContent, "Jack");
  assert.equal(present(cards[0].querySelector(".el-unfurl-handle")).textContent, " @jack");
  assert.equal(document.querySelector("img, script, a a, a button"), null);
  // The host declines (an external URL): the native link opens the browser.
  assert.equal(click(cards[1]).defaultPrevented, false);
  assert.equal(opened, urls[1]);
  // The host handles it in the app: no browser.
  handled = true;
  opened = undefined;
  assert.equal(click(cards[0]).defaultPrevented, true);
  assert.equal(opened, urls[0]);
  // A modifier click is left to the browser without asking the host.
  opened = undefined;
  assert.equal(click(cards[0], { metaKey: true }).defaultPrevented, false);
  assert.equal(opened, undefined);
  handled = false;
  await React.act(() => root.render(card("https://x.com/i/status/21")));
  assert.equal(present(document.querySelector<HTMLElement>("a")).dataset.state, "collapsing");
  await React.act(() => new Promise(resolve => setTimeout(resolve, 250)));
  assert.equal(document.querySelector("a"), null);
  localStorage.clear();

  const images: string[] = [];
  apply(host({
    react: React,
    conversation: { registerLinkPreview(value: Renderer) { if (value.id === "twitter") renderer = value; } },
    host: {
      async request({ url }: { url: string }) {
        const endpoint = new URL(url);
        const id = endpoint.searchParams.get("id");
        const data = id ? {
          id_str: id, possibly_sensitive: id === "22",
          mediaDetails: [
            { type: "photo", media_url_https: "https://pbs.twimg.com/media/test.jpg", ext_alt_text: "Photo" },
            { type: "video", media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/1/img/test.jpg" },
            { type: "photo", media_url_https: "https://other.test/media/test.jpg" },
          ],
        } : {
          url: endpoint.searchParams.get("url"), author_name: "Jack",
          html: '<blockquote class="twitter-tweet"><p>Post pic.twitter.com/abc</p></blockquote>',
        };
        return { status: 200, body: JSON.stringify(data) };
      },
      async requestBytes({ url }: { url: string }) {
        images.push(url);
        return { status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG };
      },
    },
  }));
  await React.act(() => root.render(card(urls[0])));
  await React.act(() => new Promise(resolve => setTimeout(resolve, 0)));
  assert.deepEqual(Array.from(document.images, img => img.alt), ["Photo", "Video thumbnail"]);
  assert.equal(document.querySelectorAll(".el-unfurl-play[aria-hidden=true]").length, 1, "only the video still gets a play mark");
  // Buzz's card look, not the square Enrich Layer page styles.
  const sheet = Array.from(document.querySelectorAll("style"), style => style.textContent).join("\n");
  assert.match(sheet, /border-radius: var\(--radius-container, 1rem\)/);
  assert.doesNotMatch(sheet, /data-el-(?!unfurl)|border-radius: ?0[;\s]/);
  assert.equal(present(document.querySelector<HTMLElement>("a")).outerHTML.match(/data-el-(?!unfurl)/), null);
  assert.equal(document.querySelectorAll("a").length, 1);
  assert.ok(document.querySelector("a img"));
  assert.equal(document.querySelector("a a, a button"), null);
  assert.doesNotMatch(document.body.textContent, /pic.twitter/);
  await React.act(() => root.render(card("https://x.com/i/status/22")));
  await React.act(() => new Promise(resolve => setTimeout(resolve, 0)));
  assert.equal(document.images.length, 0);
  assert.match(document.body.textContent, /pic.twitter/);
  assert.equal(images.length, 2);
});

import { renderToStaticMarkup } from "react-dom/server";
import { createPostStore, MAX_STORED_POSTS, POST_STORE_KEY, REFRESH_AFTER_MS } from "./plugin.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.has(key) ? values.get(key) ?? null : null,
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

const STORED = {
  author: "Jack", handle: "@jack", text: "Stored post pic.twitter.com/abc",
  media: [{ src: "https://pbs.twimg.com/media/a.jpg?name=small", alt: "Photo", video: false, width: 1200, height: 675 }],
};

/** What a fake host.request answers. */
type Answer = { status: number; body: string };

function setup(t: TestContext, { stored, request, requestBytes }: {
  stored?: unknown[]; request?: (options: { url: string }) => Promise<Answer> | Answer; requestBytes?: (options: { url: string }) => Promise<BytesReply>;
} = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (stored) localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: stored }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const key of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, key);
  });
  const requests: string[] = [];
  let renderer: Renderer | undefined;
  // Each call is a fresh plugin instance on the same storage: a Buzz restart.
  const restart = () => apply(host({
    react: React,
    conversation: { registerLinkPreview(value: Renderer) { if (value.id === "twitter") renderer = value; } },
    host: {
      async request(options: { url: string }) { requests.push(options.url); return present(request)(options); },
      requestBytes: requestBytes ?? (() => new Promise(() => {})),
    },
  }));
  restart();
  const element = (url: string) => React.createElement(present(renderer).component, { url, open: () => false });
  return { root, requests, element, restart };
}

test("a stored post paints its card in the first render, with the image box reserved before any bytes", async t => {
  const { root, requests, element } = setup(t, {
    stored: [["30", { ...STORED, checkedAt: Date.now() }]],
    request: () => { throw new Error("no request expected"); },
  });
  // Server rendering runs the first render only: no effects, no fetch results.
  const first = renderToStaticMarkup(element("https://x.com/jack/status/30"));
  assert.match(first, /data-state="ready"/);
  assert.match(first, /<span class="el-unfurl-author">Jack<\/span>/);
  assert.match(first, /aspect-ratio:1200 \/ 675/);
  assert.doesNotMatch(first, /<img/);
  await React.act(() => root.render(element("https://x.com/jack/status/30")));
  assert.deepEqual(requests, [], "a post checked within a day is not fetched");
  const frame = present(document.querySelector<HTMLElement>("[data-el-unfurl-frame]"));
  assert.equal(frame.style.aspectRatio, "1200 / 675");
  assert.equal(frame.querySelector("img"), null, "bytes are still pending, the box is already there");
  assert.doesNotMatch(document.body.textContent, /pic\.twitter/);
});

test("an unseen post paints a placeholder of the card's box, then the post in the same element", async t => {
  let answer: ((value: Answer) => void) | undefined;
  const { root, element } = setup(t, {
    request: () => new Promise<Answer>(resolve => { answer = resolve; }),
  });
  const first = renderToStaticMarkup(element("https://x.com/jack/status/31"));
  assert.match(first, /class="el-unfurl-card"/);
  assert.match(first, /data-state="loading"/);
  assert.match(first, /aria-busy="true"/);
  assert.equal(present(first.match(/el-unfurl-line/g)).length, 4);
  assert.match(first, /class="el-unfurl-source"/);
  assert.doesNotMatch(first, /spinner|progress/);
  await React.act(() => root.render(element("https://x.com/jack/status/31")));
  const card = present(document.querySelector<HTMLElement>("a.el-unfurl-card"));
  assert.equal(card.dataset.state, "loading");
  assert.equal(card.getAttribute("href"), "https://x.com/jack/status/31");
  await React.act(async () => present(answer)({ status: 200, body: JSON.stringify({
    url: "https://x.com/jack/status/31", author_name: "Jack",
    html: '<blockquote class="twitter-tweet"><p>Hello</p></blockquote>',
  }) }));
  assert.equal(document.querySelector("a.el-unfurl-card"), card, "the same box swaps its content");
  assert.equal(card.dataset.state, "ready");
  assert.equal(card.getAttribute("aria-busy"), null);
  // the post store, read as JSON: its posts as [id, record] pairs
  const saved = JSON.parse(present(localStorage.getItem(POST_STORE_KEY))) as { posts: [string, { text: string; media: unknown[] }][] };
  assert.deepEqual(saved.posts.map(([id, record]) => [id, record.text, record.media]), [["31", "Hello", []]]);
});

test("a post that does not exist collapses its placeholder and is not asked for again on reopen", async t => {
  const { root, requests, element } = setup(t, { request: async () => ({ status: 404, body: "" }) });
  await React.act(() => root.render(element("https://x.com/jack/status/32")));
  assert.equal(present(document.querySelector<HTMLElement>("a")).dataset.state, "collapsing");
  await React.act(() => new Promise(resolve => setTimeout(resolve, 250)));
  assert.equal(document.querySelector("a"), null);
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("https://x.com/jack/status/32")));
  assert.equal(document.querySelector("a"), null, "a known missing post paints nothing, not a placeholder");
  assert.equal(requests.length, 1);
});

test("a stale post refreshes in the background and keeps its card when the refresh fails", async t => {
  const checkedAt = Date.now() - REFRESH_AFTER_MS - 1;
  const { root, requests, element } = setup(t, {
    stored: [["33", { ...STORED, text: "Old text", media: [], checkedAt }]],
    request: async () => ({ status: 503, body: "" }),
  });
  await React.act(() => root.render(element("https://x.com/jack/status/33")));
  await React.act(() => new Promise(resolve => setTimeout(resolve, 0)));
  assert.equal(requests.length, 1);
  assert.equal(present(document.querySelector<HTMLElement>("a")).dataset.state, "ready");
  assert.match(document.body.textContent, /Old text/);
  // the post store, read as JSON: its posts as [id, record] pairs
  const [[, saved]] = (JSON.parse(present(localStorage.getItem(POST_STORE_KEY))) as { posts: [string, { checkedAt: number }][] }).posts;
  assert.ok(saved.checkedAt > checkedAt, "the failed attempt counts as today's request");
  await React.act(() => root.render(null));
  await React.act(() => root.render(element("https://x.com/jack/status/33")));
  assert.equal(requests.length, 1, "at most one request per post per day");
});

test("the post store round-trips, evicts least recently used posts and ignores corrupt data", () => {
  const now = () => 1_000;
  const storage = memoryStorage();
  const store = createPostStore({ storage, now });
  for (let id = 1; id <= MAX_STORED_POSTS + 5; id++) store.set(String(id), { ...STORED, media: [], checkedAt: 1 });
  store.get("6");
  store.set("1000", { missing: true, checkedAt: 1 });
  store.save();
  const reread = createPostStore({ storage, now });
  const ids = [...reread.posts.keys()];
  assert.equal(ids.length, MAX_STORED_POSTS);
  assert.ok(!ids.includes("7") && ids.includes("6") && ids.includes("8"), "6 was used, 7 was the oldest");
  assert.deepEqual(ids.slice(-2), ["6", "1000"]);
  assert.deepEqual(reread.posts.get("6"), { ...STORED, media: [], checkedAt: 1 });
  assert.deepEqual(reread.posts.get("1000"), { missing: true, checkedAt: 1 });

  const big = memoryStorage();
  const bounded = createPostStore({ storage: big, now });
  for (let id = 1; id <= 150; id++) bounded.set(String(id), { ...STORED, media: [], text: "x".repeat(3900), checkedAt: 1 });
  bounded.save();
  const stored = present(big.getItem(POST_STORE_KEY));
  assert.ok(stored.length <= 400_000);
  assert.ok(createPostStore({ storage: big, now }).posts.has("150"));

  for (const value of ["{not json", "null", '{"v":2,"posts":[]}', '{"v":1,"posts":{}}']) {
    assert.equal(createPostStore({ storage: memoryStorage({ [POST_STORE_KEY]: value }), now }).posts.size, 0);
  }
  const mixed = createPostStore({ storage: memoryStorage({ [POST_STORE_KEY]: JSON.stringify({ v: 1, posts: [
    ["40", { ...STORED, checkedAt: 1, token: "secret" }],
    ["41", { ...STORED, checkedAt: 1, media: [{ ...STORED.media[0], src: "https://evil.test/a.jpg" }] }],
    ["x", { ...STORED, checkedAt: 1 }],
    ["42", { author: "", handle: "@a", text: "t", media: [], checkedAt: 1 }],
    "junk",
  ] }) }), now });
  assert.deepEqual([...mixed.posts.keys()], ["40"]);
  assert.equal("token" in present(mixed.posts.get("40")), false);
  assert.doesNotThrow(() => createPostStore({ storage: fakeStorage({ getItem() { throw new Error("blocked"); } }), now }));
  const full = createPostStore({ storage: { getItem: () => null, setItem() { throw new Error("quota"); } }, now });
  full.set("1", { ...STORED, media: [], checkedAt: 1 });
  assert.doesNotThrow(() => full.save());
});

test("cached image bytes are reused across restarts and leave with their post", async t => {
  const entries = new Map<string, Blob>();
  const deleted: string[] = [];
  Object.assign(globalThis, { caches: { async open() { return {
    async match(key: string) { return entries.has(key) ? new Response(entries.get(key)) : undefined; },
    async put(key: string, response: Response) { entries.set(key, await response.blob()); },
    async delete(key: string) { deleted.push(key); return entries.delete(key); },
  }; } } });
  t.after(() => { Reflect.deleteProperty(globalThis, "caches"); });
  const bytes: string[] = [];
  const requestBytes = async ({ url }: { url: string }) => {
    bytes.push(url);
    return { status: 200, headers: { "content-type": "image/jpeg" }, body: JPEG };
  };
  const { root, element, restart } = setup(t, {
    stored: [["50", { ...STORED, checkedAt: Date.now() }]], request: () => { throw new Error("none"); }, requestBytes,
  });
  await React.act(() => root.render(element("https://x.com/jack/status/50")));
  await React.act(() => new Promise(resolve => setTimeout(resolve, 10)));
  assert.equal(present(document.querySelector<HTMLImageElement>("[data-el-unfurl-frame] img")).alt, "Photo");
  assert.equal(bytes.length, 1);
  const saved = present(localStorage.getItem(POST_STORE_KEY));
  // the post store, read as JSON: its first post's first image
  assert.equal((JSON.parse(saved) as { posts: [string, { media: { bytes: number }[] }][] }).posts[0][1].media[0].bytes, JPEG.length);

  await React.act(() => root.render(null));
  restart();
  await React.act(() => root.render(element("https://x.com/jack/status/50")));
  await React.act(() => new Promise(resolve => setTimeout(resolve, 10)));
  assert.ok(document.querySelector("[data-el-unfurl-frame] img"));
  assert.equal(bytes.length, 1, "the image came from the cache, not pbs.twimg.com");

  const store = createPostStore({ storage: memoryStorage({ [POST_STORE_KEY]: saved }), now: Date.now,
    imageCache: { delete: async (key: string) => { deleted.push(key); } } });
  for (let id = 1; id <= MAX_STORED_POSTS; id++) store.set(String(100 + id), { ...STORED, media: [], checkedAt: 1 });
  assert.ok(deleted.includes(STORED.media[0].src), "evicting the post drops its image");
});
