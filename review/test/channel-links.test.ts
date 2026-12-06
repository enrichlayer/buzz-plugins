// Posting a provider link from #reviews: the plugin posts the link, reads the posted message back and adds its row.
// The fake session reads the way Buzz's reader does: it rejects a filter without a limit between 1 and 500
// (src/features/relay/reader.ts in v1.0.11 and v1.0.12-preview.5).
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import { host, matches, present, type FakeEvent, type Filter } from "./fakes.ts";
import { apply } from "./plugin.ts";

/** An event the plugin sends, as the fake outbox reads it. */
type Input = Readonly<{ kind: number; content: string; tags: string[][] }>;
/** A read filter, as this fake reads it: the plugin gives every read a limit (the check below fails one without). */
type ReadFilter = Filter & Readonly<{ ids?: readonly string[]; limit: number }>;
/** What the plugin passes to host.spawn, as this fake reads it. */
type SpawnOptions = Readonly<{ onStdout(text: string): void }>;
/** A page apply registers, as the test draws it. */
type Rendered = Readonly<{ component: ComponentType<{ navigation?: object }> }>;

const VIEWER = "a".repeat(64);
const CHANNEL = "reviews-channel";
const RELAY = "https://example.invalid";
const SCOPE = RELAY + ":" + VIEWER;
const POSTED_ID = "f".repeat(64);
const LINK = "https://gitlab.com/acme/tools/-/merge_requests/7";

test("posting a provider link reads the posted message back with a limit and adds its row", async () => {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: RELAY + "/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const events: (FakeEvent & Readonly<{ sig: string }>)[] = [];
  const reads: (readonly ReadFilter[])[] = [];
  const sent: Input[] = [];
  const list = { status: "ready", channels: [{ id: CHANNEL, name: "reviews" }] };
  const session = {
    viewer: VIEWER,
    scope: SCOPE,
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} },
    outbox: {
      supports: () => true,
      send: async (input: Input) => {
        sent.push(input);
        events.push({ ...input, id: POSTED_ID, pubkey: VIEWER, created_at: 100, sig: "" });
        return POSTED_ID;
      },
    },
    readRemote: async (filters: readonly ReadFilter[]) => {
      reads.push(filters);
      for (const filter of filters)
        if (!Number.isInteger(filter.limit) || filter.limit < 1 || filter.limit > 500)
          throw new Error("Relay read limit must be between 1 and 500");
      return events.filter((event) => matches(filters, event));
    },
  };
  const inbox = {
    items: [{ url: LINK, host: "gitlab", repo: "acme/tools", number: "7", name: "GitLab", title: "Fix the parser",
      head: "d".repeat(40), requested: true, authored: false, reviewers: [] }],
    destination: { relay: RELAY, channel: CHANNEL },
  };
  const desktopHost = {
    spawn: async (id: string, options: SpawnOptions) => ({
      exited: Promise.resolve(0),
      kill: async () => {},
      write: async () => {},
      end: async (input: string) => {
        assert.equal(id, "review-provider");
        // The plugin's request to the desktop helper, as JSON text.
        assert.equal((JSON.parse(input) as Readonly<Record<string, unknown>>).action, "inbox");
        options.onStdout(JSON.stringify(inbox));
      },
    }),
  };
  const pages: Rendered[] = [];
  const connection = { status: "ready", generation: 1, scope: SCOPE, session };
  apply(host({
    react: React,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    host: desktopHost,
    pages: { register: (page: Rendered) => pages.push(page) },
    panels: { register: () => {}, requestOpen: () => false },
    navigation: { open: async () => ({ status: "opened" }) },
    conversation: { registerMessage: () => {}, registerAccessory: () => {} },
  }));
  const settle = async () => { for (let i = 0; i < 8; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5))); };
  const button = (text: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === text);
  const root = createRoot(present(document.querySelector("main")));
  try {
    await act(() => root.render(React.createElement(pages[0].component, { navigation: {} })));
    await settle();
    await act(() => present(button("Show my provider inbox")).click());
    await settle();
    await act(() => present(button("Post link to #reviews")).click());
    await settle();

    assert.equal(sent.length, 1);
    assert.equal(sent[0].content, LINK);
    const verification = reads.find((filters) => filters.some((filter) => filter.ids?.includes(POSTED_ID)));
    assert.deepEqual(verification, [{ ids: [POSTED_ID], kinds: [9], "#h": [CHANNEL], limit: 1 }]);
    assert.equal(button("Check channel before retrying")?.textContent, undefined);
    // The row: the inbox item opens the posted thread, which is listed under recent provider threads.
    const href = "buzz://message/?" + new URLSearchParams({ channel: CHANNEL, id: POSTED_ID, thread: POSTED_ID });
    const links = [...document.querySelectorAll("a")].filter((a) => a.getAttribute("href") === href);
    assert.deepEqual(links.map((a) => a.textContent), ["Open thread", "GitLab · acme/tools · 7"]);
    assert.ok([...document.querySelectorAll("h2")].some((h2) => h2.textContent === "Recent provider threads"));
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});
