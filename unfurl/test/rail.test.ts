// The X post card in Buzz's preview rail (contracts.ts LinkPreviewRenderer.rail, Buzz 1.0.16 and later): Buzz gives the
// card one fixed slot and passes its `size`; the card fills it, leaves the remove control to Buzz, and tells Buzz when
// it has nothing to show instead of collapsing itself. Without a size (an older Buzz) it draws as before.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, POST_STORE_KEY } from "./plugin.ts";
import { host, present, type CardProps, type Renderer } from "./fakes.ts";

const h = React.createElement;
const POST = "https://x.com/jack/status/20";
type RailProps = Partial<CardProps> & { size?: "small" | "large"; report?: (content: string) => void };

function harness(t: TestContext, { stored = true }: { stored?: boolean } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (stored) localStorage.setItem(POST_STORE_KEY, JSON.stringify({ v: 1, posts: [["20", { author: "Jack", handle: "@jack", text: "Hello", media: [], checkedAt: Date.now() }]] }));
  const renderers: Record<string, Renderer & { rail?: true; sizes?: (url: string) => unknown }> = {};
  apply(host({
    react: React,
    host: { async request() { return { status: 404, body: "" }; } },
    conversation: { registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (props: RailProps) => React.act(async () => root.render(h(renderers.twitter.component, { url: POST, open: () => false, ...props })));
  return { render, renderers };
}
const card = () => document.querySelector<HTMLElement>("a.el-unfurl-card");
const settle = () => React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

test("X posts ask for one large slot in the rail", (t) => {
  const { renderers } = harness(t);
  assert.equal(renderers.twitter.rail, true);
  assert.deepEqual(present(renderers.twitter.sizes)(POST), { large: { aspect: 1.6 }, prefer: "large" });
});

test("in the rail the card fills Buzz's slot, leaves the remove control to Buzz and reports what it found", async (t) => {
  const { render } = harness(t);
  const reports: string[] = [];
  await render({ size: "large", messageId: "m1", dismiss: async () => {}, report: (content) => reports.push(content) });
  assert.equal(present(card()).getAttribute("data-rail"), "");
  assert.equal(document.querySelector(".el-unfurl-close"), null);
  assert.match(present(card()).textContent ?? "", /Jack/);
  assert.deepEqual([...new Set(reports)], ["found"]);
});

test("in the rail a post that is gone is reported empty, so Buzz takes the slot away: the card never collapses itself", async (t) => {
  const { render } = harness(t, { stored: false });
  const reports: string[] = [];
  await render({ size: "large", report: (content) => reports.push(content) });
  await settle();
  assert.equal(card(), null);
  assert.deepEqual([...new Set(reports)], ["loading", "empty"]);
});

test("without a size (a Buzz before the rail) the card draws as before, with el-unfurl's own X", async (t) => {
  const { render } = harness(t);
  await render({ messageId: "m1" });
  assert.equal(present(card()).getAttribute("data-rail"), null);
  assert.ok(document.querySelector(".el-unfurl-close button"));
});
