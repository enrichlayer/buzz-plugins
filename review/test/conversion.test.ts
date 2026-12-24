// Characterisation test for the TypeScript conversion: it records what apply() registers and what the Reviews page
// draws in its main states, against the hand-written plugin.js, so the built plugin.js can be held to the same output.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import { host, matches, present, type FakeEvent, type Filter } from "./fakes.ts";
import * as plugin from "./plugin.ts";

/** What the fixture recorded (fixtures/conversion.json). */
type Expected = Readonly<{
  STYLE_LENGTH: number; STYLE_SHA: string; CONNECTING_HTML: string; EMPTY_HTML: string; ITEMS_HTML: string;
  WORKSPACE_HTML: string; HOSTED_HTML: string; ERROR_HTML: string; READS: unknown; FEED_SNAPSHOT: unknown;
}>;
/** What apply registers, as the tests read it. */
type Page = Readonly<{ icon: string; route: Readonly<{ version: number; validate(params: unknown): boolean }>; component: ComponentType<{ navigation?: object }> }>;
type FeedSnapshot = { status: string; items: { observedAt?: unknown }[] };
type Panel = Readonly<{ id: string; matches(target: unknown): boolean; component: ComponentType<{ scope?: string; onSnapshot?(value: FeedSnapshot): void }> }>;
type Renderer = Readonly<{ matches(message: object): boolean; component: ComponentType<{ message?: object }> }>;
/** What the plugin passes to host.spawn, as this fake reads it. */
type SpawnOptions = Readonly<{ onStdout(text: string): void }>;
/** A signed event as the fake relay holds it. */
type SignedFake = FakeEvent & Readonly<{ sig: string }>;

// A registered entry's field, read as the shape the test checks it has (apply's entries are the plugin's own types).
const untyped = <T,>(value: unknown): T => value as T;

const VIEWER = "a".repeat(64);
const OWNER = "b".repeat(64);
const AUTHOR = "c".repeat(64);
const CHANNEL = "design";
const SCOPE = "https://example.invalid:" + VIEWER;
const ROOT_ID = "1".repeat(64);
const COMMIT = "d".repeat(40);
const BASE = "e".repeat(40);
// Recorded from the hand-written plugin.js (1.0.0, commit e5699b6): markup, relay reads and the feed snapshot.
// a fixture recorded from the hand-written plugin.js: an Expected
const expected = JSON.parse(readFileSync(new URL("./fixtures/conversion.json", import.meta.url), "utf8")) as Expected;
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const reviewRoot: SignedFake = {
  id: ROOT_ID, pubkey: AUTHOR, kind: 1618, created_at: 100, content: "Fix the parser", sig: "",
  tags: [["a", `30617:${OWNER}:repository`], ["c", COMMIT], ["merge-base", BASE], ["subject", "Fix the parser"],
    ["branch-name", "feature/parser"], ["p", VIEWER], ["h", CHANNEL]],
};

// A jsdom window as the page's globals: document, localStorage and the browser timers the page reads.
function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://example.invalid/" });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  return dom;
}

// The desktop helpers a hosted review uses: the provider bridge answers with the diff, git patch-id with its identity.
const DIFF = "diff --git a/src/parse.js b/src/parse.js\nindex 1111111..2222222 100644\n--- a/src/parse.js\n+++ b/src/parse.js\n" +
  "@@ -1,3 +1,3 @@\n export function parse(text) {\n-  return text.split(\",\");\n+  return text ? text.split(\",\") : [];\n }\n";
const fakeHost = {
  resolveDirectory: async (path: string) => path,
  spawn: async (id: string, options: SpawnOptions) => ({
    exited: Promise.resolve(0),
    kill: async () => {},
    write: async () => {},
    end: async (input: string) => {
      // The plugin's request to the desktop helper, as JSON text.
      if (id === "review-provider") options.onStdout(JSON.stringify({ commit: (JSON.parse(input) as Readonly<Record<string, unknown>>).commit, diff: DIFF }));
      else options.onStdout("9".repeat(40) + " " + "0".repeat(40) + "\n");
    },
  }),
};

function fakeContext({ connection }: { connection: object }) {
  const registered: { pages: Page[]; panels: Panel[]; messages: Renderer[]; accessories: object[]; opened: unknown[]; requested: unknown[] } =
    { pages: [], panels: [], messages: [], accessories: [], opened: [], requested: [] };
  const listeners = new Set<() => void>();
  const ctx = {
    react: React,
    relay: { subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); }, snapshot: () => connection },
    host: fakeHost,
    pages: { register: (page: Page) => { registered.pages.push(page); return () => {}; } },
    panels: { register: (panel: Panel) => { registered.panels.push(panel); return () => {}; }, requestOpen: (target: unknown) => registered.requested.push(target) },
    navigation: { open: (target: unknown) => { registered.opened.push(target); return { status: "opened" }; } },
    conversation: {
      registerMessage: (message: Renderer) => { registered.messages.push(message); return () => {}; },
      registerAccessory: (accessory: object) => { registered.accessories.push(accessory); return () => {}; },
    },
  };
  return { ctx, registered };
}

function fakeSession({ events = [], failure = null, channels = [{ id: CHANNEL, name: CHANNEL }] }:
  { events?: SignedFake[]; failure?: string | null; channels?: { id: string; name: string }[] } = {}) {
  const reads: (readonly Filter[])[] = [];
  const list = { status: "ready", channels };
  return {
    reads,
    viewer: VIEWER,
    scope: SCOPE,
    channels: {
      list: () => list,
      subscribeList: () => () => {},
      ensureList: () => {},
    },
    outbox: { supports: () => true, send: async () => "f".repeat(64) },
    readRemote: async (filters: readonly Filter[]) => {
      reads.push(filters);
      if (failure) throw new Error(failure);
      return events.filter((event) => matches(filters, event));
    },
  };
}

const settle = async () => { for (let i = 0; i < 8; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 5))); };

async function renderPage(connection: object, desktop = false, controls?: object) {
  const dom = installDom();
  const { ctx, registered } = fakeContext({ connection });
  if (desktop) Object.assign(ctx.conversation, { ui: { Workspace: () => null } });
  if (controls) Object.assign(ctx, { reflect: { get: (name: string) => name === "ui" ? controls : undefined } });
  plugin.apply(host(ctx));
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(registered.pages[0].component, { navigation: {} })));
  await settle();
  return { dom, root, registered, html: () => present(document.querySelector("main")).innerHTML };
}

test("the module exports the same names", () => {
  assert.deepEqual(Object.keys(plugin).sort(), [
    "CHANGE_STATUS_TYPE", "GITLAB_ACCESS_STORAGE", "GITLAB_TOKEN_STORAGE", "REVIEW_OPEN_LABEL", "REVIEW_PROTOCOL", "SERVICE_CONFIG_STORAGE", "SERVICE_CONFIG_TYPE",
    "SERVICE_KEYS", "SERVICE_KEY_CHANNEL", "SERVICE_ROOT_KEYS", "VERSION", "apply", "bundleVerdict", "bundleVerdictInput",
    "canResolveThread", "cardAction", "changeRoute", "checkProviderTarget", "computeDiffIdentity", "currentChangeVerdict", "diffHunkEpochs", "discoverReviewPage", "discoverReviews", "forgeLink",
    "gitlabReasonText", "glabTransport", "hasOpaqueBinaryChange", "inject", "isChangeRecord", "isChangeSummary", "loadLocalDiff", "loadReviewDiff", "markFileViewed", "mergeRequestInput", "messageLinks",
    "parseBundle", "parseChangeStatus", "parseDiff", "parseReviewOpen", "pastedChange", "readConfirmedReviews", "readGitLabReview", "readReviewById",
    "readReviewDecisionFeed", "readerKind", "resolveReviewThread", "reviewActors", "reviewEventInput", "reviewFindings", "reviewModel",
    "reviewOpenCommand", "reviewOpenInput", "reviewOpenSatisfied", "reviewRequestInput", "reviewRoute",
    "reviewThreadInput", "reviewsInThread", "searchDiff", "serviceKeyConfig", "serviceKeyOverride", "sha256",
    "splitDiffRows", "statusForReview", "teamServiceTrust", "tokenTransport", "verifyReviewConversation", "viewedFiles",
  ]);
  assert.deepEqual(plugin.inject, ["react", "pages", "relay", "host", "panels", "navigation", "conversation"]);
  assert.deepEqual([plugin.SERVICE_ROOT_KEYS, plugin.SERVICE_KEY_CHANNEL, plugin.SERVICE_KEYS], [[], null, []]);
});

test("apply registers the same page, panels, message renderer and accessories", async () => {
  const { registered, dom } = await renderPage({ status: "connecting", generation: 0 });
  const shape = (entry: object) => Object.fromEntries(Object.entries(entry).map(([key, value]) =>
    [key, typeof value === "function" ? "function" : key === "route" ? { version: untyped<Page["route"]>(value).version, validate: typeof untyped<Page["route"]>(value).validate } : value]));
  assert.deepEqual(registered.pages.map(shape), [{
    id: "reviews", title: "Reviews", primary: true, component: "function",
    icon: registered.pages[0].icon, route: { version: 1, validate: "function" },
  }]);
  assert.equal(sha(registered.pages[0].icon), "6e804e61bb69d0318f0e2569ac7f18610bd960899f4a14e7490b6eb2b8835174");
  const validate = registered.pages[0].route.validate;
  assert.deepEqual([
    validate({ channel: CHANNEL, review: ROOT_ID }), validate({ channel: CHANNEL, review: ROOT_ID, view: "visual" }),
    validate({ channel: "", review: ROOT_ID }), validate({ channel: CHANNEL, review: "x" }), validate(null), validate([]),
  ], [true, true, false, false, false, false]);
  assert.deepEqual(registered.panels.map(shape), [
    { id: "provider-review", title: "Provider review", matches: "function", component: "function" },
    { id: "thread-review", title: "Review details", matches: "function", addressable: true, keepOpen: true, component: "function" },
    { id: "decision-feed", title: "Requested reviews", matches: "function", component: "function" },
    { id: "github-repository", title: "GitHub repository", order: -10, matches: "function", component: "function" },
  ]);
  const targets = ["enrichlayer.review:provider:https://gitlab.com/a/b/-/merge_requests/1", `enrichlayer.review:thread/${ROOT_ID}`,
    `enrichlayer.review:thread/${ROOT_ID}/visual`, `enrichlayer.review:thread/${ROOT_ID}/other`, "enrichlayer.review:decision-feed", 7, null];
  assert.deepEqual(registered.panels.map((panel) => targets.map((target) => panel.matches(target))), [
    [true, false, false, false, false, false, false],
    [false, true, true, false, false, false, false],
    [false, false, false, false, true, false, false],
    [false, false, false, false, false, false, false],
  ]);
  assert.deepEqual(registered.messages.map(shape), [{ id: "visual-feedback", title: "Visual feedback", matches: "function", component: "function" }]);
  assert.deepEqual(registered.accessories.map(shape), [
    { id: "thread-activity", title: "Review activity", placement: "message", component: "function" },
    { id: "thread-review", title: "Review in this thread", placement: "composer", component: "function" },
  ]);
  // The page's stylesheet: the plugin's own CSS, Visual review's, the shared component styles, then the declarations
  // Linear's page rules gave the plugin (page-rules.test.ts), in that order.
  const style = present(present(document.head.querySelector("style")).textContent);
  assert.equal(style.length, expected.STYLE_LENGTH);
  assert.equal(sha(style), expected.STYLE_SHA);
  assert.equal(present(document.querySelector("main")).innerHTML, expected.CONNECTING_HTML);
  dom.window.close();
});

test("the visual feedback message renderer draws only its own records", async () => {
  const { registered, dom } = await renderPage({ status: "connecting", generation: 0 });
  const [renderer] = registered.messages;
  const body = JSON.stringify({ version: 1, kind: "enrichlayer.visual-feedback", summary: "Two pins", pins: [1, 2], findingResponses: [1] });
  assert.equal(renderer.matches({ content: body }), true);
  assert.equal(renderer.matches({ sourceContent: body, content: "x" }), true);
  assert.equal(renderer.matches({ content: "{\"version\":1}" }), false);
  assert.equal(renderer.matches({ content: body.replace('"pins":[1,2]', '"pins":3') }), false);
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(renderer.component, { message: { content: body } })));
  assert.equal(present(document.querySelector("main")).innerHTML,
    "<div><strong>Visual feedback</strong><p>Two pins</p><span>1 finding responses · 2 pins</span></div>");
  dom.window.close();
});

test("the Reviews page with no reviews in the channel", async () => {
  const session = fakeSession();
  const { html, dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session });
  assert.equal(html(), expected.EMPTY_HTML);
  dom.window.close();
});

test("the Reviews page picks its channel with Buzz's Select where the host has it, and can send focus to it", async () => {
  type Drawn = { label: string; value: string; onValueChange(value: string): void; groups: { options: { value: string; label: string; disabled?: boolean }[] }[] };
  let drawn: Drawn | undefined;
  function Select(props: Drawn) {
    drawn = props;
    return React.createElement("button", { type: "button", role: "combobox", "aria-label": props.label }, props.value);
  }
  const session = fakeSession({ channels: [{ id: CHANNEL, name: CHANNEL }, { id: "general", name: "general" }] });
  const { dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session }, false, { Select });
  assert.equal(document.querySelector("select"), null, "no native select beside Buzz's");
  assert.equal(present(drawn).label, "Review channel");
  assert.deepEqual(present(drawn).groups.flatMap((group) => group.options.map((option) => option.value)).filter(Boolean), [CHANNEL, "general"]);
  await act(async () => present(drawn).onValueChange("general"));
  await settle();
  assert.equal(present(drawn).value, "general");
  const another = present([...document.querySelectorAll("button")].find((node) => node.textContent === "Choose another channel"));
  await act(async () => another.click());
  assert.equal(document.activeElement, document.querySelector('[role="combobox"]'), "the picker takes focus");
  dom.window.close();
});

test("the Reviews page lists a requested review and opens its workspace", async () => {
  const session = fakeSession({ events: [reviewRoot] });
  const { html, dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session });
  assert.equal(html(), expected.ITEMS_HTML);
  await act(() => present(document.querySelector<HTMLElement>(`[data-review-id="${ROOT_ID}"]`)).click());
  await settle();
  assert.equal(html(), expected.WORKSPACE_HTML);
  assert.deepEqual(session.reads, expected.READS);
  dom.window.close();
});

test("a hosted review opens with its diff and a finding", async () => {
  const clone = "https://" + "a".repeat(32) + ".artifacts.cloudflare.net/git/source-mirror/tools.git";
  const root = { ...reviewRoot, tags: [...reviewRoot.tags, ["clone", clone]] };
  const input = plugin.reviewEventInput(plugin.reviewModel(root), VIEWER, { content: "[Blocking] Check the empty case" });
  const finding: SignedFake = { id: "2".repeat(64), pubkey: VIEWER, kind: input.kind, created_at: 200, content: input.content, tags: input.tags, sig: "" };
  const session = fakeSession({ events: [root, finding] });
  const { html, dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session });
  await act(() => present(document.querySelector<HTMLElement>(`[data-review-id="${ROOT_ID}"]`)).click());
  await settle();
  assert.ok(html().includes("Artifacts · " + COMMIT.slice(0, 12)));
  assert.equal(html(), expected.HOSTED_HTML);
  dom.window.close();
});

test("a linked Artifacts review opens its files even when Buzz mounts an empty conversation workspace", async () => {
  const clone = "https://" + "a".repeat(32) + ".artifacts.cloudflare.net/git/source-mirror/tools.git";
  const root = { ...reviewRoot, tags: [...reviewRoot.tags, ["clone", clone]] };
  const input = plugin.reviewThreadInput({ ...plugin.reviewModel(root), channelId: CHANNEL }, AUTHOR);
  const anchor = { ...input, id: "3".repeat(64), pubkey: AUTHOR, created_at: 150, sig: "" };
  const session = fakeSession({ events: [root, anchor] });
  const { dom, registered } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session }, true);
  await act(() => present(document.querySelector<HTMLElement>(`[data-review-id="${ROOT_ID}"]`)).click());
  await settle();
  assert.ok(document.querySelector('[aria-label="Diff for src/parse.js"]'));
  const thread = present(document.querySelector<HTMLAnchorElement>(".el-review-thread-link"));
  await act(() => thread.click());
  assert.deepEqual(registered.opened[0], {
    version: 1, kind: "conversation", scope: { communityOrigin: "https://example.invalid", viewer: VIEWER },
    channelId: CHANNEL, threadRootId: anchor.id, messageId: anchor.id, messageLink: true,
  });
  const click = async (selector: string) => act(() => present(document.querySelector<HTMLElement>(selector)).click());
  await click('[aria-label="Comment on new line 2"]');
  const note = present(document.querySelector<HTMLTextAreaElement>(".el-review-line textarea"));
  await act(() => {
    note.value = "Check the empty case";
    note.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await click('[aria-label="Diff layout"] button:last-child');
  assert.equal(document.querySelector<HTMLTextAreaElement>(".el-review-line textarea")?.value, note.value);
  dom.window.close();
});

test("Back to thread closes the docked review only after Buzz reopens the original discussion", async () => {
  const input = plugin.reviewThreadInput({ ...plugin.reviewModel(reviewRoot), channelId: CHANNEL }, AUTHOR);
  const anchor = { ...input, id: "3".repeat(64), pubkey: AUTHOR, created_at: 150, sig: "" };
  const session = fakeSession({ events: [reviewRoot, anchor] });
  const { ctx, registered } = fakeContext({ connection: { status: "ready", scope: SCOPE, session } });
  const open = ctx.navigation.open;
  let allowNavigation = false;
  ctx.navigation.open = target => allowNavigation ? open(target) : { status: "unavailable" };
  let closes = 0;
  const dom = installDom();
  const root = createRoot(present(document.querySelector("main")));
  plugin.apply(host(ctx));
  const props = { target: "enrichlayer.review:thread/" + ROOT_ID, context: { channelId: CHANNEL, rootId: anchor.id },
    close: () => { closes++; } };
  const panel = untyped<ComponentType<typeof props>>(present(registered.panels.find(p => p.id === "thread-review")).component);
  try {
    await act(() => root.render(React.createElement(panel, props)));
    await settle();
    const back = present([...document.querySelectorAll("button")].find(b => b.textContent === "Back to thread"));
    await act(async () => { back.click(); });
    assert.equal(closes, 0);
    assert.match(present(document.querySelector('[role="alert"]')).textContent ?? "", /could not reopen/);
    allowNavigation = true;
    await act(async () => { back.click(); });
    assert.equal(closes, 1);
    assert.deepEqual(registered.opened, [{
      version: 1, kind: "conversation", scope: { communityOrigin: "https://example.invalid", viewer: VIEWER },
      channelId: CHANNEL, threadRootId: anchor.id, messageId: anchor.id, messageLink: true,
    }]);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

test("the Reviews page shows a relay failure", async () => {
  const session = fakeSession({ failure: "The relay refused the read." });
  const { html, dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session });
  assert.equal(html(), expected.ERROR_HTML);
  dom.window.close();
});

test("the requested-reviews panel reports the viewer's pending review", async () => {
  const session = fakeSession({ events: [reviewRoot] });
  const { registered, dom } = await renderPage({ status: "ready", generation: 1, scope: SCOPE, session });
  const feed = present(registered.panels.find((panel) => panel.id === "decision-feed"));
  const snapshots: FeedSnapshot[] = [];
  const root = createRoot(present(document.querySelector("main")));
  await act(() => root.render(React.createElement(feed.component, { scope: SCOPE, onSnapshot: (value: FeedSnapshot) => snapshots.push(value) })));
  await settle();
  const last = present(snapshots.at(-1));
  assert.equal(typeof last.items[0]?.observedAt, "number");
  for (const item of last.items) delete item.observedAt;
  assert.deepEqual(snapshots.slice(0, -1).map((value) => value.status), ["loading"]);
  assert.deepEqual(last, expected.FEED_SNAPSHOT);
  dom.window.close();
});
