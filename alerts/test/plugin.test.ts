import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Context } from "@buzz/author";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { parse, queue } from "./plugin.ts";
import type { Plugin } from "./plugin.ts";

// EL Hub's built plugin.js: this test declares only the catalog fields it checks (a contract between the two plugins).
const { CATALOG }: { CATALOG: readonly Readonly<{ id: string; required: boolean }>[] } = await import(
  new URL("../../hub/plugin.js", import.meta.url).href
);

/** What the tests read of what apply registers: a message card's matches and component, and the page's component. */
type Rendered = Readonly<{ component: ComponentType<{ message?: object }> }>;
type Card = Rendered & Readonly<{ matches: (message: object) => boolean }>;
type Filter = Readonly<Record<string, unknown>>;
type Batch = readonly Readonly<{ channelId: string; messageId: string }>[];

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
const host = (services: object): Context => services as Context;

/** value, failing the test when it is missing (where the test expects it present). */
function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

const viewer = "1".repeat(64),
  publisher = "2".repeat(64),
  id = "3".repeat(64);
const origin = "https://example.invalid",
  channel = "fixture-channel";
const binding = { origin, channel, publisher };
function content(status = "Needs an owner", version = 1, count = 3) {
  return [
    "Grafana · warning · " + status,
    "Test service",
    count + " of 3 firing",
    version > 1 ? "Test · Owner " + viewer.slice(0, 12) : "Test",
    "Reply ack in this thread to claim.",
    "Incident abcdef9876543210 · update " + version,
  ].join("\n");
}
const message = { channelId: channel, authorId: publisher, id, content: content() };
const event = { kind: 9, pubkey: publisher, id, tags: [["h", channel]], content: content(), created_at: 1 };

test("optional Hub row and consistent incident counts", () => {
  assert.equal(present(CATALOG.find((row) => row.id === "enrichlayer.alerts")).required, false);
  assert.equal(parse(content("Recovered")), undefined);
  assert.equal(parse(content("In progress", 2, 0)), undefined);
  assert.equal(parse(content("In progress", 2, 4)), undefined);
});

test("one queue item per root, including reordered edits, recoveries and deletions", () => {
  const edit = { ...event, kind: 40003, tags: [...event.tags, ["e", id]], content: content("In progress", 2) };
  const done = {
    ...edit,
    kind: 9,
    tags: [...event.tags, ["e", id, "", "root"]],
    content: content("Recovered", 4, 0),
  };
  const rows = queue(
    [done, edit, event, { ...edit, pubkey: viewer, content: content("In progress", 5) }],
    binding,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "Recovered");
  assert.deepEqual(queue([event, { ...edit, kind: 5 }], binding), []);
  assert.deepEqual(queue([{ ...event, tags: [["h", "another"]] }], binding), []);
});

// Exercise the shipped plugin with a fictitious pin. Keep real channel data out of fixtures.
const source = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
const pin = createHash("sha256")
  .update(JSON.stringify([origin, channel, publisher]))
  .digest("hex");
const fixture = source.replace(/const BINDING = "[a-f0-9]{64}"/, 'const BINDING = "' + pin + '"');
assert.notEqual(fixture, source);
const { apply }: Plugin = await import("data:text/javascript;base64," + Buffer.from(fixture).toString("base64"));

test("verify private membership and all three identities before reading, rendering or replying", async () => {
  const dom = new JSDOM("<main></main>");
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const replies: unknown[][] = [],
    reads: (readonly Filter[])[] = [],
    routes: Filter[] = [],
    subscribe = () => () => {},
    profiles = new Map<string, unknown>();
  const info = { id: channel, name: "alerts", visibility: "private", members: [viewer, publisher] };
  const list = { channels: [info] };
  const c = {
    status: "ready",
    scope: origin + ":" + viewer,
    generation: 1,
    session: {
      viewer,
      channels: { list: () => list, subscribeList: subscribe },
      messages: { reply: (...args: unknown[]) => replies.push(args) },
      profiles: { subscribe, snapshot: () => profiles, ensure: () => {} },
      read: async (filters: readonly Filter[]) => {
        reads.push(filters);
        return [event];
      },
    },
  };
  let card: Card | undefined, page: Rendered | undefined;
  apply(host({
    react: React,
    relay: { subscribe, snapshot: () => c },
    conversation: { ui: { Workspace: () => null }, registerMessage: (x: Card) => (card = x) },
    pages: { register: (x: Rendered) => (page = x) },
    navigation: { open: (target: Filter) => routes.push(target) },
  }));
  const root = createRoot(present(document.querySelector("main")));
  const button = () => document.querySelector("button");
  const render = async (entry: Rendered | undefined, m?: object) => {
    await act(() => root.render(React.createElement(present(entry).component, { message: m })));
    // Drain the effect and the asynchronous digest before checking the DOM.
    for (let i = 0; i < 5; i++) await act(() => new Promise((r) => setTimeout(r, 10)));
  };
  try {
    for (const change of [{ threadRootId: id }, { channelId: "other" }, { content: "ack" }])
      assert.equal(present(card).matches({ ...message, ...change }), false);
    assert.equal(present(card).matches(message), true);
    for (const change of [
      { visibility: "open" },
      { cached: true },
      { metadataPending: true },
      { archived: true },
      { viewerMembership: { joined: false } },
      { members: [publisher] },
    ]) {
      list.channels = [{ ...info, ...change }];
      assert.equal(present(card).matches(message), false);
    }
    list.channels = [info];
    c.scope = "https://other.invalid:" + viewer;
    await render(page);
    assert.equal(reads.length, 0);
    await render(card, message);
    assert.equal(button(), null);
    c.scope = origin + ":" + viewer;
    await render(card, { ...message, authorId: viewer });
    assert.equal(button(), null);
    info.id = "other-channel";
    await render(card, { ...message, channelId: info.id });
    assert.equal(button(), null);
    info.id = channel;
    await render(card, message);
    assert.match(document.body.textContent, /P2 · Warning/);
    info.visibility = "open";
    await act(() => present(button()).click());
    assert.equal(replies.length, 0);
    info.visibility = "private";
    await act(() => {
      present(button()).click();
      present(button()).click();
    });
    assert.deepEqual(replies, [[channel, id, "ack", [publisher]]]);
    assert.equal(present(button()).disabled, true);
    assert.match(document.body.textContent, /Awaiting confirmation/);
    await render(card, { ...message, sourceContent: content("In progress", 2, 2) });
    assert.equal(button(), null);
    assert.match(document.body.textContent, /Owner You/);
    const update = {
      ...message, id: "4".repeat(64), threadRootId: id,
      content: content("In progress", 2).replace("Test · Owner", "Acknowledged · Owner"),
    };
    assert.equal(present(card).matches(update), true);
    assert.equal(present(card).matches({ ...message, signerId: viewer }), false);
    assert.equal(present(card).matches({ ...update, signerId: viewer }), false);
    assert.equal(present(card).matches({ ...update, content: "ack" }), false);
    await render(card, update);
    const row = () => document.querySelector(".el-grafana-update");
    assert.match(present(row()).textContent, /You took ownership/);
    for (const [status, count, detail, tone] of [
      ["Needs an owner", 3, "docs-01 firing", "warning"],
      ["In progress", 2, "docs-01 recovered", "warning"],
      ["Recovered", 0, "docs-03 recovered", "done"],
    ] as const) {
      await render(card, { ...update, sourceContent: content(status, 3, count).replace("Test · Owner", detail + " · Owner") });
      const node = present(row());
      assert.equal(node.getAttribute("data-tone"), tone);
      assert.ok(node.textContent.includes(detail));
      assert.ok(node.textContent.includes(count + " of 3 firing"));
      assert.equal(node.textContent.includes("Incident recovered"), count === 0);
      assert.doesNotMatch(node.textContent, /Owner|abcdef|update|Test service|111111/);
      assert.equal(button(), null);
    }
    for (const [content, title] of [
      ["Ownership confirmed · 3 of 3 firing", "Ownership confirmed"],
      ["docs-01 recovered · 2 of 3 firing", "docs-01 recovered"],
      ["docs-02 recovered · 1 of 3 firing", "docs-02 recovered"],
      ["docs-01 recovered, docs-02 firing … · 1 of 3 firing", "docs-01 recovered, docs-02 firing …"],
      ["Incident recovered · docs-03 recovered · 0 of 3 firing", "Incident recovered"],
    ]) {
      assert.equal(present(card).matches({ ...message, content }), false);
      assert.equal(present(card).matches({ ...update, content }), true);
      await render(card, { ...update, content });
      assert.ok(present(row()).textContent.startsWith(title));
      assert.ok(present(row()).textContent.endsWith(present(content.split(" · ").at(-1))));
      assert.equal(button(), null);
      const old = queue([event, { ...event, content, id: update.id, tags: [...event.tags, ["e", id]] }], binding);
      assert.equal(old[0].status, "Needs an owner");
    }
    for (const content of [
      "Ownership confirmed · 0 of 3 firing",
      "Incident recovered · docs-03 recovered · 1 of 3 firing",
      "docs-01 recovered · 4 of 3 firing",
      "docs-01 recovered · 1 of 0 firing",
      "Incident recovered · Ownership confirmed · 0 of 3 firing",
      "unrelated · 1 of 3 firing",
    ]) assert.equal(present(card).matches({ ...update, content }), false);
    await render(card, { ...update, authorId: viewer });
    assert.equal(row(), null);
    assert.ok(document.body.textContent.includes(update.content));
    await render(page);
    assert.equal(reads.length, 1);
    assert.deepEqual(reads[0][0].authors, [publisher]);
    assert.deepEqual(reads[0][0]["#h"], [channel]);
    assert.match(document.body.textContent, /Needs an owner · 1/);
    await act(() => present(button()).click());
    assert.equal(routes[0].threadRootId, id);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

test("a batch of new messages for the alerts channel refreshes the queue without waiting for the poll", async () => {
  const dom = new JSDOM("<main></main>");
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const reads: (readonly Filter[])[] = [],
    listeners: ((batch: Batch) => void)[] = [],
    subscribe = () => () => {};
  let unsubscribed = false;
  const list = { channels: [{ id: channel, name: "alerts", visibility: "private", members: [viewer, publisher] }] };
  const c = {
    status: "ready",
    scope: origin + ":" + viewer,
    generation: 1,
    session: {
      viewer,
      channels: { list: () => list, subscribeList: subscribe },
      messages: { reply: () => {} },
      profiles: { subscribe, snapshot: () => new Map(), ensure: () => {} },
      read: async (filters: readonly Filter[]) => {
        reads.push(filters);
        return [event];
      },
      // Buzz calls an incoming listener with a batch (an array) of messages.
      subscribeIncoming: (listener: (batch: Batch) => void) => {
        listeners.push(listener);
        return () => (unsubscribed = true);
      },
    },
  };
  let page: Rendered | undefined;
  apply(host({
    react: React,
    relay: { subscribe, snapshot: () => c },
    conversation: { ui: { Workspace: () => null }, registerMessage: () => {} },
    pages: { register: (x: Rendered) => (page = x) },
    navigation: { open: () => {} },
  }));
  const root = createRoot(present(document.querySelector("main")));
  const settle = async () => {
    for (let i = 0; i < 5; i++) await act(() => new Promise((r) => setTimeout(r, 10)));
  };
  try {
    await act(() => root.render(React.createElement(present(page).component)));
    await settle();
    assert.equal(reads.length, 1);
    assert.equal(listeners.length, 1);
    await act(() => listeners[0]([{ channelId: "other-channel", messageId: "4".repeat(64) }]));
    await settle();
    assert.equal(reads.length, 1, "a batch for another channel does not refresh");
    await act(() =>
      listeners[0]([
        { channelId: "other-channel", messageId: "4".repeat(64) },
        { channelId: channel, messageId: "5".repeat(64) },
      ]),
    );
    await settle();
    assert.equal(reads.length, 2, "a batch with a message for the alerts channel refreshes at once");
    assert.deepEqual(reads[1], reads[0]);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
  assert.equal(unsubscribed, true);
});
