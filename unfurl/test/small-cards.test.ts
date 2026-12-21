// The small rail cards (Buzz 1.0.16 and later): in Buzz's small slot, X post and YouTube cards are drawn with Buzz's own
// SmallCard (ctx.conversation.ui.SmallCard), so they look and size like Buzz's link cards.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, POST_STORE_KEY } from "./plugin.ts";
import { host, present, type CardProps, type Renderer } from "./fakes.ts";

const h = React.createElement;
type Drawn = { url: string; title: unknown; caption?: unknown; image?: string; loading?: boolean; dismiss?: unknown };

function harness(t: TestContext, overrides: object = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: [["20", { author: "Jack", handle: "@jack", text: "Hello world", media: [], checkedAt: Date.now() }]] }));
  const renderers: Record<string, Renderer> = {};
  const drawn: Drawn[] = [];
  function SmallCard(props: Drawn) { drawn.push(props); return h("a", { "data-small": "", href: props.url }, String(props.title)); }
  apply(host({
    react: React,
    host: { async request() { return { status: 404, body: "" }; }, readPage: () => new Promise(() => {}), async requestBytes() { return { status: 404, headers: {}, body: new Uint8Array() }; }, ...overrides },
    conversation: { ui: { SmallCard }, registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (id: string, props: Partial<CardProps> & { size?: "small" }) =>
    React.act(async () => root.render(h(present(renderers[id]).component, { open: () => false, url: "", ...props })));
  const renderTwice = (url: string) => React.act(async () => {
    const card = present(renderers["product-variant"]).component;
    root.render(h(React.Fragment, null, h(card, { url }), h(card, { url })));
  });
  return { render, drawn, renderers, renderTwice };
}

test("an X post in the small slot is Buzz's SmallCard: its text, then author and x.com, with Buzz's remove control", async (t) => {
  const { render, drawn } = harness(t);
  const dismiss = async () => {};
  await render("twitter", { url: "https://x.com/jack/status/20", size: "small", messageId: "m1", dismiss });
  const last = present(drawn.at(-1));
  assert.equal(last.title, "Hello world");
  assert.equal(last.caption, "Jack · @jack · x.com");
  assert.equal(last.loading, false);
  assert.equal(last.dismiss, dismiss);
  assert.equal(document.querySelector("a.el-unfurl-card"), null, "not el-unfurl's own large card");
});

test("a YouTube video in the small slot is Buzz's SmallCard, loading until its title is read", async (t) => {
  const { render, drawn } = harness(t);
  await render("youtube", { url: "https://youtu.be/dQw4w9WgXcQ", size: "small" });
  const last = present(drawn.at(-1));
  assert.equal(last.title, "YouTube video");
  assert.equal(last.caption, "YouTube");
  assert.equal(last.loading, true);
});

const product = "https://www.kodak.retopro.co/products/kodak-charmera-br-keychain-digital-camera-blind-box";
const variant = product + "?variant=51040726515876";

test("a failed variant read recovers the product title and thumbnail while opening the original variant", async t => {
  const reads: string[] = [];
  const image = "https://www.kodak.retopro.co/cdn/shop/files/photo.jpg";
  const { render, drawn, renderers } = harness(t, {
    async readPage(url: string) {
      reads.push(url);
      if (url === variant) throw new Error("timeout");
      return { status: 200, preview: { title: "KODAK CHARMERA", image } };
    },
    async requestBytes({ url }: { url: string }) {
      reads.push(url);
      return { status: 200, headers: { "content-type": "image/gif" },
        body: new Uint8Array(Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64")) };
    },
  });
  const renderer = present(renderers["product-variant"]);
  assert.ok(renderer.matches(variant));
  for (const url of [product, variant + "&key=1", variant.replace("www.kodak.retopro.co", "shop.local"), variant.replace("https:", "http:")]) {
    assert.equal(renderer.matches(url), false);
  }
  await render(renderer.id, { url: variant, size: "small" });
  const card = present(drawn.at(-1));
  assert.deepEqual(reads, [variant, product, image]);
  assert.equal(card.title, "KODAK CHARMERA");
  assert.equal(card.url, variant);
  assert.equal(card.caption, "kodak.retopro.co");
  assert.match(present(card.image), /^blob:/);
});

test("a variant with a title needs one read, missing metadata still leaves a readable name", async t => {
  let reads = 0;
  const { render, drawn } = harness(t, {
    async readPage() {
      return ++reads === 1 ? { status: 200, preview: { title: "Selected camera", image: "http://shop.local/image" } } : { status: 200 };
    },
  });
  await render("product-variant", { url: variant, size: "small" });
  assert.equal(present(drawn.at(-1)).title, "Selected camera");
  assert.equal(reads, 1);
  await render("product-variant", { url: variant + "1", size: "small" });
  assert.equal(present(drawn.at(-1)).title, "kodak charmera keychain digital camera blind box");
  assert.equal(reads, 3);
});

test("a rate-limited product leaves the store alone for a minute across channel and thread views", async t => {
  const variant = "https://store.example.com/products/camera?variant=123";
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  let reads = 0;
  const { render } = harness(t, {
    async readPage() { reads++; return { status: 429 }; },
  });
  await render("product-variant", { url: variant, size: "small" });
  await render("product-variant", { url: variant + "1", size: "small" });
  assert.equal(reads, 1);
  t.mock.timers.tick(60_000);
  await render("product-variant", { url: variant, size: "small" });
  assert.equal(reads, 2);
});

test("simultaneous product cards share one page read", async t => {
  let reads = 0;
  const { renderTwice } = harness(t, {
    async readPage() { reads++; return { status: 200, preview: { title: "Camera" } }; },
  });
  await renderTwice(variant);
  assert.equal(reads, 1);
  assert.equal(document.querySelectorAll("a[data-small]").length, 2);
});

test("Kodak 429 uses only the public handle and variant and keeps the original link in both views", async t => {
  const reads: string[] = [];
  const service = "https://buzz-product-preview.verticalint-cloudflare.workers.dev/v1/kodak/kodak-charmera-br-keychain-digital-camera-blind-box/51040726515876";
  const image = "https://www.kodak.retopro.co/cdn/shop/files/photo.jpg";
  const { render, drawn } = harness(t, {
    async readPage(url: string) {
      reads.push(url);
      if (url === variant) return { status: 429 };
      return { status: 200, preview: { title: "KODAK CHARMERA", image } };
    },
  });
  for (const hash of ["#one", "#two"]) {
    await render("product-variant", { url: variant + hash, size: "small" });
    assert.equal(present(drawn.at(-1)).title, "KODAK CHARMERA");
    assert.equal(present(drawn.at(-1)).url, variant + hash);
  }
  assert.deepEqual(reads, [variant, service, service]);
});

test("a failed team read or foreign image keeps the local product label", async t => {
  let reads = 0;
  const { render, drawn } = harness(t, {
    async readPage() {
      if (++reads === 1) return { status: 429 };
      if (reads === 2) throw new Error("unavailable");
      return { status: 200, preview: { title: "Other", image: "https://example.com/cdn/shop/image.jpg" } };
    },
  });
  for (const hash of ["#one", "#two"]) {
    await render("product-variant", { url: variant + hash, size: "small" });
    assert.equal(present(drawn.at(-1)).title, "kodak charmera keychain digital camera blind box");
  }
  assert.equal(reads, 3);
});
