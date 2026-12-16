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

function harness(t: TestContext) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: [["20", { author: "Jack", handle: "@jack", text: "Hello world", media: [], checkedAt: Date.now() }]] }));
  const renderers: Record<string, Renderer> = {};
  const drawn: Drawn[] = [];
  function SmallCard(props: Drawn) { drawn.push(props); return h("a", { "data-small": "", href: props.url }, String(props.title)); }
  apply(host({
    react: React,
    host: { async request() { return { status: 404, body: "" }; }, readPage: () => new Promise(() => {}), async requestBytes() { return { status: 404, headers: {}, body: new Uint8Array() }; } },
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
  return { render, drawn };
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
