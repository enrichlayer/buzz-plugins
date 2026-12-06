// A card's X (src/cards.ts withClose, src/hidden.ts): on a message the viewer may edit, Buzz passes the card a
// `dismiss` (block/buzz-app v1.0.12-preview.5 contracts.ts:175-191, LinkDismissalScope.tsx), one edit that rewrites the
// link as <url>, so no one gets the card; the X calls exactly that. Anywhere else the X hides the card for this person
// on this device, per community, message and link.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, HIDDEN_STORE_KEY, MAX_HIDDEN_CARDS, PAGE_STORE_KEY, POST_STORE_KEY, readHiddenCards } from "./plugin.ts";
import type { ReactNode } from "react";
import { host, present, type CardProps, type Renderer } from "./fakes.ts";

const h = React.createElement;
const NEWS = "https://news.example.org/2026/12/05/story";
const SCOPE = "wss://community.test:npub1viewer";
const RECORD = { url: NEWS, title: "Council approves a tram line", description: "", siteName: "", video: false, media: [], checkedAt: Date.now() };

/** Buzz's Button as the fake ui gives it (Buzz's own marks itself data-buzz-ui, which unfurl never reads). */
function Button({ children, onClick, "aria-label": label, title }: { children?: ReactNode; onClick?: () => void; "aria-label"?: string; title?: string }) {
  return h("button", { type: "button", "data-buzz-ui": "", "aria-label": label, title, onClick }, children);
}

function harness(t: TestContext, { ui = true, hidden }: { ui?: boolean; hidden?: unknown[] } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem(PAGE_STORE_KEY, JSON.stringify({ v: 1, posts: [[NEWS, RECORD]] }));
  localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: [["20", { author: "Jack", handle: "@jack", text: "Hello", media: [], checkedAt: Date.now() }]] }));
  if (hidden) localStorage.setItem(HIDDEN_STORE_KEY, JSON.stringify({ v: 1, cards: hidden }));
  const reads: string[] = [];
  const renderers: Record<string, Renderer> = {};
  apply(host({
    react: React,
    host: { async request() { return { status: 404, body: "" }; }, async readPage(url: string) { reads.push(url); return { status: 404 }; } },
    conversation: { registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
    relay: { snapshot: () => ({ status: "ready", scope: SCOPE, session: { channels: { list: () => ({ status: "ready", channels: [] }), subscribeList: () => () => {} } } }), subscribe: () => () => {} },
    reflect: { get: (name: string) => (name === "ui" && ui ? { Button } : undefined) },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (element: React.ReactNode) => React.act(async () => root.render(element));
  const page = (props: Partial<CardProps>) => h(renderers.pages.component, { url: NEWS, open: () => false, ...props });
  return { render, page, reads, renderers, window };
}
const card = () => document.querySelector<HTMLElement>("a.el-unfurl-card");
const close = () => document.querySelector<HTMLElement>(".el-unfurl-close button");

test("on a message the viewer may edit, the X removes the preview for everyone through Buzz's dismiss, and only that", async (t) => {
  const { render, page } = harness(t);
  const calls: string[] = [];
  await render(page({ messageId: "m1", dismiss: async () => { calls.push("dismiss"); } }));
  assert.equal(present(close()).getAttribute("aria-label"), "Remove preview for everyone");
  assert.equal(present(close()).title, "Remove preview for everyone");
  assert.equal(document.querySelector("a button, a a"), null, "the X sits beside the card's link, not in it");
  await React.act(async () => present(close()).click());
  assert.deepEqual(calls, ["dismiss"]);
  assert.equal(localStorage.getItem(HIDDEN_STORE_KEY), null, "nothing is hidden locally: Buzz's edit removes the card");
});

test("if Buzz refuses the edit (the message changed), the card is hidden for the viewer instead", async (t) => {
  const { render, page } = harness(t);
  await render(page({ messageId: "m1", dismiss: async () => { throw new Error("This link can’t be changed here."); } }));
  await React.act(async () => present(close()).click());
  await React.act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.equal(card(), null);
  assert.deepEqual(readHiddenCards(localStorage), new Set([JSON.stringify([SCOPE, "m1", NEWS])]));
});

test("on someone else's message the X hides that card for the viewer only, and it never paints again", async (t) => {
  const { render, page, reads } = harness(t);
  await render(h("div", null, page({ key: "a", messageId: "m1" }), page({ key: "b", messageId: "m2" })));
  assert.equal(document.querySelectorAll("a.el-unfurl-card").length, 2);
  assert.equal(present(close()).getAttribute("aria-label"), "Hide preview");
  await React.act(async () => present(close()).click());
  assert.equal(document.querySelectorAll("a.el-unfurl-card").length, 1, "the same link in another message keeps its card");
  assert.deepEqual(JSON.parse(present(localStorage.getItem(HIDDEN_STORE_KEY))), { v: 1, cards: [[SCOPE, "m1", NEWS]] });
  await render(h("div", null));
  await render(page({ messageId: "m1" }));
  assert.equal(present(document.querySelector<HTMLElement>("main")).innerHTML, "", "hidden from the first frame");
  assert.deepEqual(reads, []);
});

test("post cards get the X too, and a card outside a message (no messageId) has none", async (t) => {
  const { render, renderers, page } = harness(t);
  await render(h(renderers.twitter.component, { url: "https://x.com/jack/status/20", open: () => false, messageId: "m1" }));
  assert.equal(present(close()).getAttribute("aria-label"), "Hide preview");
  await render(page({}));
  assert.ok(card());
  assert.equal(close(), null);
});

test("Buzz's own Button draws the X where Buzz lends it; else a plain button", async (t) => {
  await t.test("with ui", async (t) => {
    const { render, page } = harness(t);
    await render(page({ messageId: "m1" }));
    assert.equal(present(close()).getAttribute("data-buzz-ui"), "");
  });
  await t.test("without ui", async (t) => {
    const { render, page } = harness(t, { ui: false });
    await render(page({ messageId: "m1" }));
    assert.equal(present(close()).className, "el-unfurl-close-button");
    assert.equal(present(present(close()).querySelector<HTMLElement>("svg")).getAttribute("aria-hidden"), "true");
  });
});

test("a card hidden in another window goes at once", async (t) => {
  const { render, page, window } = harness(t);
  await render(page({ messageId: "m1" }));
  await React.act(async () => {
    localStorage.setItem(HIDDEN_STORE_KEY, JSON.stringify({ v: 1, cards: [[SCOPE, "m1", NEWS]] }));
    window.dispatchEvent(new window.StorageEvent("storage", { key: HIDDEN_STORE_KEY }));
  });
  assert.equal(card(), null);
});

test("hidden cards are checked and capped at the newest 500", () => {
  const storage = new Map<string, string>();
  const local = { getItem: (key: string) => storage.get(key) ?? null };
  const cards = Array.from({ length: MAX_HIDDEN_CARDS + 20 }, (_, i) => [SCOPE, "m" + i, NEWS]);
  storage.set(HIDDEN_STORE_KEY, JSON.stringify({ v: 1, cards: [...cards, [SCOPE, "", NEWS], [SCOPE, "m", 7], "junk"] }));
  const keys = readHiddenCards(local);
  assert.equal(keys.size, MAX_HIDDEN_CARDS);
  assert.ok(keys.has(JSON.stringify([SCOPE, "m" + (MAX_HIDDEN_CARDS + 19), NEWS])));
  assert.ok(!keys.has(JSON.stringify([SCOPE, "m0", NEWS])));
  for (const value of ["", "{", JSON.stringify({ v: 2, cards: [] })]) {
    storage.set(HIDDEN_STORE_KEY, value);
    assert.equal(readHiddenCards(local).size, 0);
  }
});
