// Reviews on its own (AGENTS.md, One repository, independent plugins): its panels as Buzz opens them, with only the
// props of Buzz's panel contract and no other plugin present; the requested-reviews feed when the page embedding it
// (Deck) throws from its callback; and a thread link Buzz cannot open.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { host, matches, present, type FakeEvent, type Filter } from "./fakes.ts";
import { apply } from "./plugin.ts";

/** What apply registers, as these tests draw it. */
type Page = Readonly<{ component: ComponentType<{ navigation?: object }> }>;
type Panel = Readonly<{ id: string; component: ComponentType<Readonly<Record<string, unknown>>> }>;

const VIEWER = "a".repeat(64);
const CHANNEL = "reviews-channel";
const RELAY = "https://example.invalid";
const SCOPE = RELAY + ":" + VIEWER;
const ROOT_ID = "1".repeat(64);
const LINK = "https://gitlab.com/acme/tools/-/merge_requests/7";
const linkMessage: FakeEvent = { id: "2".repeat(64), pubkey: VIEWER, kind: 9, created_at: 100, content: LINK, tags: [["h", CHANNEL]] };

/** Reviews with a fake Buzz: the given relay connection and navigation, no other plugin. */
function setUp(connection: object, open: (target: unknown) => Promise<object> = async () => ({ status: "opened" })) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: RELAY + "/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const pages: Page[] = [];
  const panels: Panel[] = [];
  const previews: { matches(url: string): boolean; component: ComponentType<Readonly<Record<string, unknown>>> }[] = [];
  apply(host({
    react: React,
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    host: {},
    pages: { register: (page: Page) => pages.push(page) },
    panels: { register: (panel: Panel) => panels.push(panel), requestOpen: () => false },
    navigation: { open },
    conversation: { registerLinkPreview: (entry: typeof previews[number]) => previews.push(entry), registerMessage: () => {}, registerAccessory: () => {} },
  }));
  const root = createRoot(present(document.querySelector("main")));
  const settle = async () => { for (let i = 0; i < 8; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5))); };
  const panel = (id: string) => present(panels.find((entry) => entry.id === id)).component;
  const text = () => present(document.querySelector("main")).textContent;
  return { dom, root, pages, panel, previews, settle, text };
}

function readySession(events: readonly FakeEvent[]) {
  const list = { status: "ready", channels: [{ id: CHANNEL, name: "reviews" }] };
  const session = {
    viewer: VIEWER,
    scope: SCOPE,
    channels: { list: () => list, subscribeList: () => () => {}, ensureList: () => {} },
    outbox: { supports: () => true, send: async () => "f".repeat(64) },
    readRemote: async (filters: readonly Filter[]) => events.filter((event) => matches(filters, event)),
  };
  return { status: "ready", generation: 1, scope: SCOPE, session };
}

/** Buzz's panel contract: the target, close, and where the panel was opened from. Nothing else. */
const contractProps = (target: string, rootId?: string) => ({
  target,
  close: () => {},
  context: { channelId: CHANNEL, ...(rootId ? { rootId } : {}), canOpen: () => true, open: () => true },
});

for (const [state, connection] of [
  ["connecting", { status: "connecting", generation: 0 }],
  ["ready", readySession([linkMessage])],
] satisfies [string, object][]) {
  test(`every panel draws with only Buzz's panel props while ${state}, with no other plugin present`, async () => {
    const { dom, root, panel, settle, text } = setUp(connection);
    const cases: [string, Readonly<Record<string, unknown>>, RegExp][] = [
      ["thread-review", contractProps(`enrichlayer.review:thread/${ROOT_ID}`, linkMessage.id),
        state === "ready" ? /^Review not found or not accessible\.$/ : /^Open the review from its discussion thread\.$/],
      ["thread-review", { target: `enrichlayer.review:thread/${ROOT_ID}`, close: () => {} }, /Open the review from its discussion thread\./],
      ["provider-review", contractProps("enrichlayer.review:provider:" + LINK, linkMessage.id),
        state === "ready" ? /^Back to threadRefreshOpen in GitLabReviews reads GitLab only in Buzz desktop\./ : /^Back to threadConnecting to Buzz…$/],
      // Without a channel there is no message to check the link in, and the panel says where to open it from.
      ["provider-review", { target: "enrichlayer.review:provider:" + LINK, close: () => {} },
        /^Back to conversationOpen this review from its conversation or discussion thread\.$/],
      // Only Deck draws the feed: opened by Buzz, with none of Deck's props, it draws nothing and reads nothing.
      ["decision-feed", contractProps("enrichlayer.review:decision-feed"), /^$/],
    ];
    try {
      for (const [id, props, expected] of cases) {
        await act(() => root.render(React.createElement(panel(id), props)));
        await settle();
        assert.match(present(text()), expected, id);
      }
    } finally {
      await act(() => root.unmount());
      dom.window.close();
    }
  });
}

test("the requested-reviews feed keeps the embedding page alive when the page's callback throws", async () => {
  const { dom, root, panel, settle } = setUp(readySession([]));
  const calls: string[] = [];
  const onSnapshot = (snapshot: Readonly<{ status: string }>) => { calls.push(snapshot.status); throw new Error("the embedding page failed"); };
  try {
    await act(() => root.render(React.createElement(React.Fragment, null,
      React.createElement("p", null, "Work home"), React.createElement(panel("decision-feed"), { scope: SCOPE, refresh: 0, onSnapshot }))));
    await settle();
    assert.deepEqual(calls, ["loading", "ready"]);
    assert.equal(present(document.querySelector("main")).innerHTML, "<p>Work home</p>");
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

test("a thread link Buzz cannot open says so in a sentence, never Buzz's reason code", async () => {
  const opened: unknown[] = [];
  const { dom, root, pages, settle } = setUp(readySession([linkMessage]),
    async (target) => { opened.push(target); return { status: "failed", reason: "plugin-unavailable" }; });
  try {
    await act(() => root.render(React.createElement(present(pages[0]).component, { navigation: {} })));
    await settle();
    const link = present([...document.querySelectorAll("a")].find((a) => a.textContent === "GitLab · acme/tools · 7"));
    await act(() => link.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })));
    await settle();
    assert.equal(opened.length, 1);
    const alert = present(present(link.parentElement).querySelector("[role=alert]")).textContent;
    assert.equal(alert, "Buzz could not open this thread in the current community.");
    assert.doesNotMatch(present(document.querySelector("main")).textContent ?? "", /plugin-unavailable/);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

test("channel cards open only the provider link verified in the original message", async () => {
  const github = "https://github.com/enrichlayer/mcp-server/pull/6";
  const { dom, root, previews, panel, settle, text } = setUp(readySession([linkMessage]));
  const [preview] = previews;
  let target = "";
  const opener = { canOpen: () => true, open: (value: string) => { target = value; return true; } };
  try {
    assert.ok(preview.matches(LINK) && preview.matches(github));
    assert.equal(preview.matches(github.replace("/pull/", "/issues/")), false);
    for (const url of [LINK, github]) {
      await act(() => root.render(React.createElement(preview.component, { url, messageId: linkMessage.id, opener })));
      await settle();
      // A Buzz that runs no processes or requests (this host has neither) has no reader for GitLab or GitHub: the card
      // is the link alone. The panel still checks a target reached some other way.
      assert.equal(document.querySelector("button"), null);
      target = "enrichlayer.review:provider:" + linkMessage.id + ":" + url;
      assert.ok(target.endsWith(url));
      await act(() => root.render(React.createElement(panel("provider-review"), contractProps(target))));
      await settle();
      assert.match(present(text()), url === LINK ? /only in Buzz desktop/ : /^Back to conversationThis message does not link to enrichlayer\/mcp-server#6, so Reviews will not open it\./);
    }
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

test("a stalled review check releases the panel and can be retried without reopening it", async t => {
  const connection = readySession([linkMessage]);
  let signal: AbortSignal | undefined;
  const read = connection.session.readRemote;
  const session = { ...connection.session, readRemote(filters: readonly Filter[], options: {signal: AbortSignal}) {
    if (signal) return read(filters);
    signal = options.signal;
    return new Promise<never>(() => {});
  }};
  const {dom, root, panel} = setUp({...connection, session});
  t.mock.timers.enable({apis:["setTimeout"]});
  try {
    await act(() => root.render(React.createElement(panel("provider-review"),
      contractProps("enrichlayer.review:provider:" + LINK, linkMessage.id))));
    assert.equal(present(document.querySelector('[role="status"]')).closest("section")?.className, "el-provider");
    await act(() => { t.mock.timers.tick(15000); });
    assert.equal(signal?.aborted, true);
    assert.ok(document.querySelector('[role="alert"]'));
    await act(() => present([...document.querySelectorAll("button")].find(b => b.textContent === "Try again")).click());
    assert.ok(document.querySelector('section[aria-label="GitLab review"]'));
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});
