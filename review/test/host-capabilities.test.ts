// A Buzz without a capability the Reviews page uses: a session that cannot write (no outbox) and a host that cannot
// run processes (no spawn, as in web Buzz). Each gets the plugin's own message instead of the engine's TypeError.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import { host, hostPart, present } from "./fakes.ts";
import { apply, loadReviewDiff } from "./plugin.ts";
import type { Plugin } from "./plugin.ts";

/** A page apply registers, as the test draws it. */
type Rendered = Readonly<{ component: ComponentType<{ navigation?: object }> }>;

const VIEWER = "a".repeat(64);
const CHANNEL = "reviews";
const SCOPE = "https://example.invalid:" + VIEWER;

test("a session without an outbox cannot request a review root", async () => {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://example.invalid/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const list = { status: "ready", channels: [{ id: CHANNEL, name: "design" }] };
  const session = {
    viewer: VIEWER,
    scope: SCOPE,
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} },
    outbox: undefined,
    readRemote: async () => [],
  };
  const pages: Rendered[] = [];
  const connection = { status: "ready", generation: 1, scope: SCOPE, session };
  apply(host({
    react: React,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    host: {},
    pages: { register: (page: Rendered) => pages.push(page) },
    panels: { register: () => {}, requestOpen: () => false },
    navigation: { open: async () => ({ status: "opened" }) },
    conversation: { registerMessage: () => {}, registerAccessory: () => {} },
  }));
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(pages[0].component, { navigation: {} })));
  for (let i = 0; i < 4; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  const form = present(document.querySelector(".el-review-open-root form"));
  await act(() => form.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
  assert.equal(present(document.querySelector(".el-review-open-root [role=alert]")).textContent,
    "This relay does not accept stock Buzz review messages.");
  await act(() => root.unmount());
  dom.window.close();
});

test("a host without processes cannot read a hosted diff", async () => {
  const review = { id: "1".repeat(64), commit: "d".repeat(40), mergeBase: null, viewer: VIEWER, cloneUrls: [] };
  await assert.rejects(loadReviewDiff(hostPart<Parameters<Plugin["loadReviewDiff"]>[0]>({ request: async () => ({}) }), review, { hosted: true }),
    { message: "The review helper requires the desktop host." });
});
