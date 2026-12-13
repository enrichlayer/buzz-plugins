// Characterisation test for Standups: pins what plugin.js does today, so its conversion to TypeScript (src/ built
// into plugin.js) can be checked for identical behaviour. It loads ./plugin.js with a fake Buzz ctx, records every
// host surface apply() touches and everything it registers, renders each view in several states and compares the
// markup with fixtures/conversion-snapshots.json, and runs the exported helpers over tables of cases.
// The snapshots were written from the hand-written plugin.js (UPDATE_CONVERSION_SNAPSHOTS=1 node --test ...) and
// must not be regenerated to make a converted build pass.
process.env.TZ = "UTC";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import type { Root } from "react-dom/client";
import { button, host, html, invoke, present } from "./helpers.ts";
import type { Props, Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
// jsdom has no modal dialogs: model the two calls the check-in dialog makes.
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

// One fixed clock (2026-12-05 15:30 UTC) for every "now" the roster reads.
const RealDate = Date;
const FIXED = RealDate.UTC(2026, 11, 5, 15, 30, 0);
const NOW = FIXED / 1000;
// The fixed clock: Date with no arguments is FIXED; with any, the real Date.
class FixedDate extends RealDate {
  constructor();
  constructor(value: number | string | Date);
  constructor(year: number, monthIndex: number, date?: number, hours?: number, minutes?: number, seconds?: number, ms?: number);
  constructor(...args: [] | [number | string | Date] | [number, number, number?, number?, number?, number?, number?]) {
    if (args.length === 0) super(FIXED);
    else if (args.length === 1) super(args[0]);
    else super(...args);
  }
  static override now() { return FIXED; }
}
Object.assign(globalThis, { Date: FixedDate });

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

// ---- snapshots -------------------------------------------------------------------------------------------------
const SNAPSHOTS = new URL("./fixtures/conversion-snapshots.json", import.meta.url);
const UPDATE = process.env.UPDATE_CONVERSION_SNAPSHOTS === "1";
const LOCALE = new Intl.DateTimeFormat().resolvedOptions().locale;
/** The stored snapshots: the locale they were recorded in, and each named snapshot's markup or text. */
type Snapshots = { locale: string; entries: Record<string, string> };
// a fixture recorded from the plugin (UPDATE_CONVERSION_SNAPSHOTS=1): Snapshots
const stored: Snapshots = existsSync(SNAPSHOTS) ? JSON.parse(readFileSync(SNAPSHOTS, "utf8")) as Snapshots : { locale: LOCALE, entries: {} };
const recorded: Record<string, unknown> = {};
const compared = new Set<string>();
/** Compares value with the stored snapshot `name`. Clock-formatted markup is compared only in the recorded locale. */
function snapshot(name: string, value: unknown, { clock = false } = {}) {
  assert.equal(typeof value, "string");
  if (UPDATE) { recorded[name] = value; return; }
  compared.add(name);
  if (clock && LOCALE !== stored.locale) return;
  assert.ok(name in stored.entries, `no stored snapshot ${name}`);
  assert.equal(value, stored.entries[name], `snapshot ${name}`);
}
after(() => {
  // A failed test leaves its views mounted: unmount them so their timers do not keep the run alive.
  for (const root of mounted) root.unmount();
  if (UPDATE) {
    writeFileSync(SNAPSHOTS, JSON.stringify({ locale: LOCALE, entries: recorded }, null, 2) + "\n");
    return;
  }
  assert.deepEqual([...compared].sort(), Object.keys(stored.entries).sort(), "every stored snapshot is checked");
});

// ---- fake host -------------------------------------------------------------------------------------------------
const CLAIMS = Symbol.for("enrichlayer.standups.claims.v1");
const PREVIEW = Symbol.for("enrichlayer.linear.preview.v1");
const CHANGED = "enrichlayer.standups.integration.v1";
let changes = 0;
window.addEventListener(CHANGED, () => changes++);

/** obj, recording into `keys` the name of every property read on it. */
function watched<T extends object>(obj: T, keys: Set<string>): T {
  return new Proxy(obj, { get(target, key) { if (typeof key === "string") keys.add(key); return Reflect.get(target, key); } });
}

/**
 * Activates the plugin with a fake ctx. Returns the registrations, the ctx and conversation keys read (at activation
 * and by any view rendered since), every registration call in order, and dispose() running the effects' cleanups.
 */
/** What a test hands activate: the services it fakes, and Buzz's Workspace and Markdown to draw with. */
type Services = { conversation?: object | null; Workspace?: unknown; Markdown?: unknown; relay?: object; navigation?: object | null; host?: object };
function activate(services: Services = {}) {
  const cleanups: unknown[] = [];
  const keys = new Set<string>();
  const conversationKeys = new Set<string>();
  const calls: string[][] = [];
  const contributions: Record<string, Registered> = {};
  const pages: Record<string, Registered> = {};
  const conversation = "conversation" in services ? services.conversation : {
    ui: { Workspace: services.Workspace ?? (() => null), ...(services.Markdown ? { Markdown: services.Markdown } : {}) },
  };
  const register = (kind: string) => (c: Registered) => { calls.push([kind, c.id]); contributions[c.id] = c; };
  const base = {
    react: React,
    effect: (fn: () => unknown) => { calls.push(["effect"]); cleanups.push(fn()); },
    conversation: conversation && watched({
      registerMessage: register("conversation.registerMessage"),
      registerAccessory: register("conversation.registerAccessory"),
      ...conversation,
    }, conversationKeys),
    pages: { register: (p: Registered) => { calls.push(["pages.register", p.id]); pages[p.id] = p; } },
    panels: {}, agents: {}, settingsCards: {},
    relay: services.relay, navigation: services.navigation, host: services.host,
  };
  plugin.apply(host(watched(base, keys)));
  return {
    contributions, pages, keys, conversationKeys, calls,
    dispose: () => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }),
  };
}

const mounted = new Set<Root>();
async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return {
    container,
    html: () => container.innerHTML,
    rerender: (next: ReactElement) => act(async () => root.render(next)),
    unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); },
  };
}

const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });

function setValue(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null | undefined, value: string) {
  const proto = Object.getPrototypeOf(element);
  present(present(Object.getOwnPropertyDescriptor(proto, "value")).set).call(element, value);
  present(element).dispatchEvent(new window.Event(present(element).tagName === "SELECT" ? "change" : "input", { bubbles: true }));
}
const byText = (root: ParentNode, selector: string, text: string) => [...root.querySelectorAll(selector)].find((el) => present(el.textContent).includes(text));
const click = (el: Element | null | undefined) => act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));

const DAILY = "chan-daily";
const subscribe = () => () => {};
/** A relay event as the fake reads answer them, and a channel as the fake lists them. */
type Event = Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>;
type Channel = Readonly<Record<string, unknown>>;
type Listener = (messages: readonly Readonly<{ channelId: string }>[]) => void;
/** A session as the tests build one: its fields the plugin reads, and what the tests record on it. */
type Session = {
  viewer: string; scope?: string | undefined; ensured?: number; ensuredProfiles?: unknown; unsubscribed?: boolean; fail?: boolean;
  channels: { list: () => object; subscribeList: () => () => void; ensureList: () => void }; profiles: object; read: (filters: unknown, options: unknown) => Promise<readonly Event[]>; messages: { send: (...args: string[]) => unknown };
  subscribeIncoming: (listener: Listener) => () => void;
  sent: string[][]; reads: unknown[][]; listeners: Listener[];
};
function makeSession({ channels, profiles = new Map<string, unknown>(), read = async (): Promise<readonly Event[]> => [], viewer = "pk-ana", scope }:
  { channels: readonly Channel[]; profiles?: ReadonlyMap<string, unknown>; read?: (filters: unknown, options: unknown) => Promise<readonly Event[]>; viewer?: string; scope?: string }) {
  const sent: string[][] = [];
  const reads: unknown[][] = [];
  const listeners: Listener[] = [];
  const list = { channels };
  const session: Session = {
    viewer, scope,
    channels: { list: () => list, subscribeList: subscribe, ensureList: () => { session.ensured = (session.ensured ?? 0) + 1; } },
    profiles: { subscribe, snapshot: () => profiles, ensure: (ids: unknown) => { session.ensuredProfiles = ids; return Promise.resolve(); } },
    read: async (filters: unknown, options: unknown) => { reads.push([filters, options]); return read(filters, options); },
    messages: { send: async (...[channelId, content]: string[]) => { sent.push([channelId, content]); if (session.fail) throw new Error("offline"); return "id"; } },
    subscribeIncoming: (listener: Listener) => { listeners.push(listener); return () => { session.unsubscribed = true; }; },
    sent, reads, listeners,
  };
  return session;
}
const relayFor = (connection: object) => ({ subscribe, snapshot: () => connection });

// ---- module surface --------------------------------------------------------------------------------------------
test("exports: the same names, inject list and a VERSION matching shared/versions.json", () => {
  assert.deepEqual(Object.keys(plugin).sort(),
    ["VERSION", "apply", "inject", "issueIdFromUrl", "linearIssueReferenceFromUrl", "linearMessageReferences"]);
  assert.deepEqual(plugin.inject, ["react", "conversation", "pages", "relay", "navigation", "host", "panels", "settingsCards"]);
  // the repository's version list (shared/versions.json): each plugin's version
  const versions = JSON.parse(readFileSync(new URL("../../shared/versions.json", import.meta.url), "utf8")) as { plugins: Record<string, { version: string }> };
  assert.equal(plugin.VERSION, present(versions.plugins["enrichlayer.standups"]).version);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
});

test("apply: registrations, host surface, version announcement, stylesheet and ownership predicate", () => {
  localStorage.clear();
  const before = changes;
  const headBefore = document.head.children.length;
  const connection = { status: "ready", scope: "s", session: makeSession({ channels: [] }) };
  const run = activate({ relay: relayFor(connection), navigation: { open() {} }, host: { runCommand: async () => "" } });

  // Registrations: two message renderers (the standup card and the Sprint Focus card), one composer accessory, the
  // pages; no agent tools or settings, and no panel here, where ctx.panels has no register (the Today panel's own tests
  // are in plugin.test.mjs, the Sprint panel's in sprint.test.ts).
  assert.deepEqual(run.calls, [
    ["effect"],
    ["conversation.registerMessage", "daily-card"],
    ["conversation.registerMessage", "sprint-card"],
    ["conversation.registerAccessory", "daily-form"],
    ["pages.register", "daily"],
    ["pages.register", "review"],
    ["effect"],
  ]);
  const card = run.contributions["daily-card"];
  assert.deepEqual(Object.keys(card).sort(), ["component", "id", "matches", "title"]);
  assert.equal(card.title, "Daily standup");
  const form = run.contributions["daily-form"];
  assert.deepEqual(Object.keys(form).sort(), ["component", "id", "placement", "title"]);
  assert.deepEqual([form.title, form.placement], ["Post standup", "composer"]);
  const page = run.pages.daily;
  assert.deepEqual(Object.keys(page).sort(), ["component", "id", "layout", "title"]);
  assert.deepEqual([page.title, page.layout], ["Standups", "workspace"]);
  // Host surface read at activation.
  assert.deepEqual([...run.keys].sort(), ["conversation", "effect", "pages", "panels", "react", "reflect", "relay", "settingsCards"]);
  assert.deepEqual([...run.conversationKeys].sort(), ["registerAccessory", "registerMessage", "ui"]);

  // Version announcement (VERSIONING.md).
  // what the plugin wrote to localStorage: its version announcement (VERSIONING.md)
  const announced = JSON.parse(present(localStorage.getItem("enrichlayer.plugin-version:enrichlayer.standups"))) as Record<string, unknown>;
  assert.deepEqual(Object.keys(announced).sort(), ["at", "semver", "v"]);
  assert.deepEqual([announced.v, announced.semver, announced.at], [6, plugin.VERSION, FIXED]);

  // One stylesheet: Standups' copy of the rules that styled it through Linear's attributes, its base CSS, the pinned
  // shared export (which reaches Standups through its data-el-plugin root), its native layer, then the Today panel's.
  assert.equal(document.head.children.length, headBefore + 1);
  const sheet = present(document.head.lastElementChild);
  assert.equal(sheet.tagName, "STYLE");
  // Standups' copy of the shared component styles, scoped to its root (src/standard.json, buzzComponentsRoot).
  const shared = readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8");
  const at = sheet.textContent.indexOf(shared);
  const base = sheet.textContent.indexOf("\n.el-roster {");
  const native = sheet.textContent.indexOf("\n:root:root:root:root:root :is(.el-roster,");
  const today = sheet.textContent.indexOf("\n/* Today panel:");
  assert.ok(base > 0 && at > base, "the shared stylesheet is embedded verbatim after the base CSS");
  assert.ok(native >= at + shared.length && today > native, "the native layer, then the Today panel's, come last");
  snapshot("stylesheet", sheet.textContent.slice(base, at + shared.length) + sheet.textContent.slice(native, today));
  const copied = sheet.textContent.slice(0, base);
  assert.doesNotMatch(copied, /data-el-linear/, "Standups' own attributes only");
  snapshot("stylesheet: rules copied from Linear", copied);

  // The ownership predicate Linear reads, published with a change event.
  assert.equal(typeof Reflect.get(window, CLAIMS), "function");
  assert.equal(changes, before + 1);
  run.dispose();
  assert.equal(Reflect.get(window, CLAIMS), undefined);
  assert.equal(changes, before + 2);
  assert.equal(document.head.children.length, headBefore, "the stylesheet leaves with the plugin");
});

test("apply: partial hosts register only what they can draw", () => {
  const without = activate({ conversation: null });
  assert.deepEqual(without.calls, [["effect"], ["effect"]]);
  // With no conversation service the published predicate answers false: it never throws into Linear.
  assert.equal(invoke(Reflect.get(window, CLAIMS), { channelId: "x", content: "Today\nx" }), false);
  without.dispose();
  const noUi = activate({ conversation: {}, relay: relayFor({ status: "ready" }) });
  assert.deepEqual(noUi.calls.map((c) => c[0]), ["effect", "conversation.registerMessage", "conversation.registerMessage", "conversation.registerAccessory", "effect"]);
  noUi.dispose();
  const noRelay = activate({});
  assert.deepEqual(noRelay.calls.map((c) => c[0]), ["effect", "conversation.registerMessage", "conversation.registerMessage", "conversation.registerAccessory", "effect"]);
  noRelay.dispose();
  // A ctx without effect() still activates.
  assert.doesNotThrow(() => plugin.apply(host({ react: React, pages: { register() {} } })));
  present(document.head.lastElementChild).remove();
  Reflect.deleteProperty(window, CLAIMS);
});

// ---- pure helpers ----------------------------------------------------------------------------------------------
test("issueIdFromUrl", () => {
  const cases = [
    ["https://linear.app/acme/issue/DEV-12", "DEV-12"],
    ["https://linear.app/acme/issue/dev-12/fix-the-relay", "DEV-12"],
    ["https://linear.app/acme/issue/Ab1-7?x=1", "AB1-7"],
    ["https://linear.app/acme/issue/DEV-12#c", "DEV-12"],
    ["https://linear.app/acme/issue/DEV-12x", null],
    ["https://linear.app/acme/issue/1DEV-12", null],
    ["http://linear.app/acme/issue/DEV-12", null],
    ["https://linear.app/acme/project/DEV-12", null],
    ["https://linear.app//issue/DEV-12", null],
    ["", null],
    [null, null],
    [undefined, null],
    [{ toString: () => "https://linear.app/a/issue/X-1" }, "X-1"],
  ];
  for (const [input, expected] of cases) assert.equal(plugin.issueIdFromUrl(input), expected, String(input));
});

test("linearIssueReferenceFromUrl", () => {
  const cases = [
    ["https://linear.app/Acme/issue/dev-3", { id: "DEV-3", workspace: "acme" }],
    ["https://LINEAR.app/acme/issue/DEV-3", { id: "DEV-3", workspace: "acme" }],
    ["https://linear.app/acme/issue/DEV-3/title-slug", { id: "DEV-3", workspace: "acme" }],
    ["https://linear.app/ac.me/issue/DEV-3", null],
    ["https://linear.app/acme/issue/DEV-3 trailing", null],
    ["https://linear.app/acme\\issue/DEV-3", null],
    ["https://example.com/acme/issue/DEV-3", null],
    ["https://linear.app/acme", null],
    [42, null],
    [null, null],
  ];
  for (const [input, expected] of cases) assert.deepEqual(plugin.linearIssueReferenceFromUrl(input), expected, String(input));
});

test("linearMessageReferences", () => {
  const ref = (id: string, workspace: string | null = null) => ({ id, workspace });
  const cases = [
    ["", []],
    [42, []],
    ["no issue here", []],
    ["x".repeat(100_001) + " DEV-1", []],
    ["Fix DEV-1 and dev-2", [ref("DEV-1"), ref("DEV-2")]],
    ["DEV-1 DEV-1 dev-1", [ref("DEV-1")]],
    ["add-oauth-2 is a slug but OAUTH-2 is not", [ref("OAUTH-2")]],
    ["https://linear.app/acme/issue/DEV-7/fix-api-9", [ref("DEV-7", "acme")]],
    ["See <https://linear.app/acme/issue/DEV-7>.", []],
    ["[the bug](https://linear.app/acme/issue/DEV-8) and DEV-9", [ref("DEV-8", "acme"), ref("DEV-9")]],
    ["[label DEV-4](https://example.com/x)", []],
    ["[ref][1]\n\n[1]: https://linear.app/acme/issue/DEV-5", [ref("DEV-5", "acme")]],
    ["`DEV-6` in code", []],
    ["```\nDEV-6\n```\nDEV-10", [ref("DEV-10")]],
    ["||DEV-11|| visible DEV-12", [ref("DEV-12")]],
    ["a || DEV-13 [x](https://linear.app/acme/issue/DEV-14) || DEV-15", [ref("DEV-15")]],
    ["odd || DEV-16", [ref("DEV-16")]],
    ["\\|\\| DEV-17", [ref("DEV-17")]],
    ["https://example.com/DEV-18 www.example.com/DEV-19 //host/DEV-20 DEV-21", [ref("DEV-21")]],
    ["https://linear.app/acme/issue/DEV-22). Then DEV-23", [ref("DEV-22", "acme"), ref("DEV-23")]],
    ["**Today**\n- DEV-24 https://linear.app/acme/issue/DEV-24", [ref("DEV-24"), ref("DEV-24", "acme")]],
    ["> quoted DEV-25\n\n# Heading DEV-26", [ref("DEV-25"), ref("DEV-26")]],
    ["![DEV-27](https://linear.app/acme/issue/DEV-28)", []],
  ];
  for (const [input, expected] of cases)
    // Robustness cases call the helper with values outside its type, as a caller without types can.
    assert.deepEqual(Reflect.apply(plugin.linearMessageReferences, undefined, [input]), expected, String(input).slice(0, 60));
});

// ---- message renderer ------------------------------------------------------------------------------------------
const STANDUP = "**Today**\nShip DEV-1 https://linear.app/acme/issue/DEV-1/ship-it\n• Pair on DEV-2\n\n" +
  "**Since last update**\nMerged https://linear.app/acme/issue/DEV-3\n\n**Blockers**\nWaiting on review";

function cardHost(extra = {}) {
  const session = makeSession({ channels: [{ id: DAILY, name: "team-daily", members: ["pk-ana"] }] });
  const connection = { status: "ready", scope: "scope-a", session };
  return { session, connection, run: activate({ relay: relayFor(connection), ...extra }) };
}

test("daily-card matches only root standups in the standups channel", () => {
  const { run } = cardHost();
  const matches = present(present(run.contributions["daily-card"]).matches);
  const message = { channelId: DAILY, content: STANDUP };
  assert.equal(matches(message), true);
  const cases: [object, boolean][] = [
    [{}, true],
    [{ content: "Today\nx" }, true],
    [{ content: "## Today:\nx" }, true],
    [{ content: "_*Today*_\nx" }, true],
    [{ content: "Yesterday\nx\nToday\ny" }, true],
    [{ content: "**Today**\n\n**Blockers**\nNone" }, false],
    [{ content: "Hello" }, false],
    [{ content: "" }, false],
    [{ content: "Today\n" + "x".repeat(100_000) }, false],
    [{ channelId: "other" }, false],
    [{ threadRootId: "r" }, false],
    [{ replyParentId: "r" }, false],
    [{ forward: {} }, false],
    [{ diff: {} }, false],
    [{ agentEnvelope: true }, false],
    [{ pluginRequest: {} }, false],
    [{ audience: "agents" }, false],
  ];
  for (const [override, expected] of cases) assert.equal(matches({ ...message, ...override }), expected, JSON.stringify(override).slice(0, 80));
  assert.equal(invoke(Reflect.get(window, CLAIMS), { ...message }), true);
  assert.equal(invoke(Reflect.get(window, CLAIMS), { ...message, channelId: "other" }), false);
  run.dispose();
});

test("daily-card views: plain text, host Markdown, Linear previews, hidden previews and non-standups", async () => {
  const opened: string[] = [];
  const Markdown = ({ content, openLink }: { content: string; openLink?: (url: string) => boolean }) => h("div", { "data-md": "", onClick: () => openLink?.("x") }, content);
  const { run } = cardHost();
  const Card = run.contributions["daily-card"].component;
  const open = (url: string) => { opened.push(url); return true; };

  const plain = await render(h(Card, { message: { channelId: DAILY, content: STANDUP }, open }));
  snapshot("card: plain text", plain.html());
  assert.equal(plain.container.querySelectorAll(".el-ticket").length, 2, "linked issues only, without Linear");
  assert.equal(present(plain.container.querySelector(".el-blocked strong")).textContent, "Blockers");
  const toggle = present(plain.container.querySelector("aside button"));
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  await click(toggle);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  snapshot("card: plain text, expanded", plain.html());
  const anchor = present(plain.container.querySelector(".el-ticket a"));
  const event = new window.MouseEvent("click", { bubbles: true, cancelable: true });
  await act(async () => anchor.dispatchEvent(event));
  assert.deepEqual(opened, ["https://linear.app/acme/issue/DEV-1"]);
  assert.equal(event.defaultPrevented, true);
  const meta = new window.MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
  await act(async () => anchor.dispatchEvent(meta));
  assert.equal(meta.defaultPrevented, false);
  await plain.unmount();
  run.dispose();

  const md = cardHost({ Markdown });
  const MdCard = md.run.contributions["daily-card"].component;
  const marked = await render(h(MdCard, { message: { channelId: DAILY, content: STANDUP }, open }));
  snapshot("card: host Markdown", marked.html());
  assert.match(present(marked.container.querySelector("[data-md]")).textContent, /\[DEV-1\]\(https:\/\/linear\.app\/acme\/issue\/DEV-1\/ship-it\)/);
  assert.match(present(marked.container.querySelector("[data-md]")).textContent, /^Ship DEV-1 .*\n- Pair on DEV-2$/);

  // Linear installed: its preview component also draws bare keys.
  const IssuePreview = ({ id, workspaces }: { id: string; workspaces: unknown }) => h("span", { "data-preview": id }, id + " in " + JSON.stringify(workspaces));
  await act(async () => { Reflect.set(window, PREVIEW, IssuePreview); window.dispatchEvent(new window.Event(CHANGED)); });
  snapshot("card: with Linear preview", marked.html());
  assert.deepEqual([...marked.container.querySelectorAll("[data-preview]")].map(html).map((el) => el.dataset.preview), ["DEV-1", "DEV-2", "DEV-3"]);
  await act(async () => { Reflect.deleteProperty(window, PREVIEW); window.dispatchEvent(new window.Event(CHANGED)); });
  assert.equal(marked.container.querySelectorAll("[data-preview]").length, 0);
  await marked.unmount();

  // Buzz's own "no preview": a link written <url> (what removing a link's preview writes) lists no issue.
  const ANGLED = "**Today**\nShip <https://linear.app/acme/issue/DEV-1/ship-it>\n\n**Blockers**\nWaiting on review";
  const hidden = await render(h(MdCard, { message: { channelId: DAILY, content: ANGLED }, open }));
  snapshot("card: angle link, no preview", hidden.html());
  assert.equal(hidden.container.querySelector("aside"), null);
  await hidden.unmount();

  const noBlockers = await render(h(MdCard, { message: { channelId: DAILY, content: "Today\nWrite\n\nBlockers\nNo blockers." }, open }));
  snapshot("card: no blockers", noBlockers.html());
  assert.equal(noBlockers.container.querySelector(".el-blocked"), null);
  await noBlockers.unmount();

  const other = await render(h(MdCard, { message: { channelId: "other", content: STANDUP }, open }));
  assert.equal(other.html(), STANDUP.replaceAll("&", "&amp;"));
  await other.unmount();
  md.run.dispose();
});

// ---- composer accessory ----------------------------------------------------------------------------------------
/** Buzz's navigation as the composer tests fake it: open records its target. */
type Navigation = { open(target: unknown): void; opened?: unknown };
function formHost({ navigation = { open(target: unknown) { present(navigation).opened = target; } }, Workspace, read }:
  { navigation?: Navigation | null; Workspace?: unknown; read?: (filters: unknown, options: unknown) => Promise<readonly Event[]> } = {}) {
  const session = makeSession({ channels: [{ id: DAILY, name: "team-daily", members: ["pk-ana"] }, { id: "c2", name: "random", members: ["pk-ana"] }], read });
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: relayFor(connection), navigation, Workspace });
  const Form = run.contributions["daily-form"].component;
  return { session, connection, run, Form, navigation };
}

test("daily-form: only in the standups channel's composer", async () => {
  const { session, run, Form } = formHost();
  assert.equal(Form({ session, scope: "scope-a", channelId: "c2" }), null);
  assert.equal(Form({ session, scope: "scope-a", channelId: DAILY, threadRootId: "root" }), null);
  assert.equal(Form({ session, scope: "scope-a", channelId: "" }), null);
  const el = present(Form({ session, scope: "scope-a", channelId: DAILY }));
  assert.equal(el.key, "scope-a" + DAILY);
  run.dispose();
});

test("daily-form: Check in, Check out, Today and Sprint focus buttons; the check-in form posts a standup", async () => {
  const { session, run, Form, navigation } = formHost();
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  snapshot("form: buttons", view.html());
  const buttons = [...view.container.querySelectorAll(".el-daily-tools > button")].map(button);
  assert.deepEqual(buttons.map((b) => present(b.querySelector("strong")).textContent), ["Check in", "Check out", "Today", "Sprint focus"]);
  assert.deepEqual(buttons.map((b) => b.className), ["el-action el-primary", "el-action", "el-action", "el-action"]);
  // The fixed clock (Saturday 2026-12-05) is in the hand-in window of the sprint starting Wednesday 2026-12-09.
  assert.deepEqual(buttons.map((b) => b.title), ["Share your plan and blockers", "Mark your day complete", "See who has checked in", "Hand in your proposal"]);

  await click(buttons[2]);
  assert.deepEqual(present(navigation).opened, { version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" });

  await click(buttons[0]);
  const dialog = present(view.container.querySelector("dialog"));
  assert.equal(dialog.hasAttribute("open"), true);
  snapshot("form: check-in dialog", view.html());
  const post = button(byText(view.container, "footer button", "Post to"));
  assert.equal(post.disabled, true);
  const [today, since, blockers] = [...view.container.querySelectorAll("textarea")];
  await act(async () => setValue(today, "  Ship the roster\n## Today"));
  await act(async () => setValue(blockers, "x"));
  await click(post);
  assert.equal(present(view.container.querySelector("[role=alert]")).textContent, "Remove repeated section headings from your answers.");
  snapshot("form: heading error", view.html());
  await act(async () => setValue(today, "  Ship the roster  "));
  assert.equal(view.container.querySelector("[role=alert]"), null, "typing clears the error");
  await act(async () => setValue(blockers, ""));
  const none = button(byText(view.container, "dialog button", "No blockers"));
  await click(none);
  assert.equal(blockers.value, "None");
  assert.equal(none.disabled, true);
  await act(async () => setValue(since, "Merged DEV-3"));
  await click(post);
  await flush();
  assert.deepEqual(session.sent, [[DAILY, "**Today**\nShip the roster\n\n**Since last update**\nMerged DEV-3\n\n**Blockers**\nNone"]]);
  assert.equal(dialog.hasAttribute("open"), false);

  // Update standup reopens the form with what was posted; optional section left out; a failed send keeps the answers
  // and says so.
  await click(buttons[0]);
  assert.deepEqual([...view.container.querySelectorAll("textarea")].map((t) => t.value), ["Ship the roster", "Merged DEV-3", "None"]);
  await act(async () => setValue(since, ""));
  await act(async () => setValue(today, "Plan"));
  await act(async () => setValue(blockers, "None"));
  session.fail = true;
  await click(post);
  await flush();
  assert.deepEqual(session.sent.at(-1), [DAILY, "**Today**\nPlan\n\n**Blockers**\nNone"]);
  assert.equal(present(view.container.querySelector("[role=alert]")).textContent, "Couldn’t confirm delivery. Check the channel before retrying.");
  snapshot("form: delivery error", view.html());
  assert.equal(dialog.hasAttribute("open"), true);
  session.fail = false;
  await click(byText(view.container, "footer button", "Cancel"));
  assert.equal(dialog.hasAttribute("open"), false);

  // Check out: the same form, asking what was done. While it posts, the dialog shows Posting…, refuses Escape, and
  // keeps its keys from the page.
  await click(buttons[1]);
  snapshot("form: check-out dialog", view.html());
  assert.equal(present(view.container.querySelector("h2")).textContent, "Check out");
  assert.equal(today.placeholder, "What did you do today?");
  assert.equal(button(byText(view.container, "footer button", "Post to")).disabled, true);
  await act(async () => setValue(today, "Shipped the roster"));
  await act(async () => setValue(blockers, "None"));
  const send = session.messages.send;
  let delivered: () => void = () => {};
  session.messages.send = (...args: string[]) => new Promise((resolve) => { delivered = () => resolve(send(...args)); });
  await click(byText(view.container, "footer button", "Post to"));
  snapshot("form: posting", view.html());
  assert.equal(button(byText(view.container, "footer button", "Posting…")).disabled, true);
  // Every composer action, Sprint focus included, waits while a check-in is posting.
  assert.deepEqual(buttons.map((b) => b.disabled), [true, true, true, true]);
  const cancel = new window.Event("cancel", { cancelable: true });
  await act(async () => dialog.dispatchEvent(cancel));
  assert.equal(cancel.defaultPrevented, true);
  let keys = 0;
  const countKey = () => keys++;
  document.addEventListener("keydown", countKey);
  await act(async () => dialog.dispatchEvent(new window.KeyboardEvent("keydown", { key: "x", bubbles: true })));
  document.removeEventListener("keydown", countKey);
  assert.equal(keys, 0);
  delivered();
  await flush();
  assert.deepEqual(session.sent.at(-1), [DAILY, "**Checked out**\n\n**Today**\nShipped the roster\n\n**Blockers**\nNone"]);
  assert.equal(dialog.hasAttribute("open"), false);
  const idle = new window.Event("cancel", { cancelable: true });
  await act(async () => dialog.dispatchEvent(idle));
  assert.equal(idle.defaultPrevented, false);
  assert.ok(run.keys.has("navigation"));
  await view.unmount();
  run.dispose();
});

test("daily-form: refuses to post after the channel changes, and hides Today without navigation", async () => {
  const { session, connection, run, Form } = formHost({ navigation: null });
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  assert.deepEqual([...view.container.querySelectorAll(".el-daily-tools > button strong")].map((s) => s.textContent), ["Check in", "Check out", "Sprint focus"]);
  await click(view.container.querySelectorAll(".el-daily-tools > button")[1]);
  const [today, , blockers] = [...view.container.querySelectorAll("textarea")];
  await act(async () => setValue(today, "Shipped the roster"));
  await act(async () => setValue(blockers, "None"));
  connection.session = makeSession({ channels: [] });
  const empty = { channels: [] };
  session.channels.list = () => empty;
  await click(byText(view.container, "footer button", "Post to"));
  await flush();
  assert.deepEqual(session.sent, []);
  assert.equal(present(view.container.querySelector("[role=alert]")).textContent, "Couldn’t confirm delivery. Check the channel before retrying.");
  await view.unmount();
  run.dispose();
});

// ---- page --------------------------------------------------------------------------------------------------------
const at = (minutesAgo: number) => NOW - minutesAgo * 60;
const ev = (id: string, pubkey: string, content: string, created_at: number, { kind = 9, tags = [], channel = DAILY }: { kind?: number; tags?: readonly (readonly string[])[]; channel?: string } = {}) =>
  ({ id, pubkey, content, kind, created_at, tags: [["h", channel], ...tags] });
const TEAM_EVENTS = [
  ev("e1", "pk-ana", "**Today**\nShip the roster\n\n**Blockers**\nNone", at(180)),
  ev("e2", "pk-ben", "**Today**\nReview MRs\n\n**Blockers**\nWaiting on staging access", at(120)),
  ev("e3", "pk-ben", "**Checked out**", at(10)),
  // Read after the later check-out: the roster keeps the latest check-out.
  ev("e15", "pk-ben", "**Checked out**", at(90)),
  ev("e4", "pk-cleo", "Today\nDraft\n\nBlockers\nStuck", at(60)),
  ev("e5", "pk-cleo", "", at(55), { kind: 5, tags: [["e", "e4"]] }),
  ev("e6", "pk-dev", "**Today**\nOld plan", at(30)),
  ev("e7", "pk-dev", "**Today**\nNew plan\n\n**Blockers**\nNeed design sign-off", at(20), { kind: 40003, tags: [["e", "e6"]] }),
  // Read after the edited standup: an older post is the earliest check-in but does not replace the newer blocker.
  ev("e17", "pk-dev", "**Today**\nEarly plan\n\n**Blockers**\nNone", at(90)),
  ev("e8", "pk-ana", "Today\nA reply", at(15), { tags: [["e", "e1", "", "root"]] }),
  ev("e9", "pk-ana", "Today\nElsewhere", at(15), { channel: "other" }),
  ev("e10", "pk-cleo", "Today\nFrom the future", NOW + 600),
  ev("e11", "pk-ben", "Sounds good", at(5)),
  ev("e12", "pk-cleo", "Lunch?", at(40)),
  ev("e13", "pk-ana", "**Today**\nHijack", at(35), { kind: 40003, tags: [["e", "e12"]] }),
  ev("e14", "pk-ana", "**Today**\nYesterday's plan", NOW - 26 * 3600),
];
const MEMBERS = ["pk-ana", "pk-ben", "pk-cleo", "pk-dev", "pk-bot"];
const PROFILES = new Map([
  ["pk-ana", { name: "Ana Reyes", tz: "America/New_York" }],
  ["pk-ben", { name: "Ben Okafor", tz: "Europe/London" }],
  ["pk-cleo", { name: "Cleo" }],
  ["pk-dev", { name: "Dev Patel", tz: "Asia/Kolkata" }],
  ["pk-bot", { name: "Standup Bot", isAgent: true }],
]);

function pageHost({ channels, read, connection: overrides = {}, runCommand, Workspace }:
  { channels?: readonly Channel[]; read?: (filters: unknown, options: unknown) => Promise<readonly Event[]>; connection?: object; runCommand?: (id: string) => unknown; Workspace?: unknown } = {}) {
  const session = makeSession({ channels: channels ?? [{ id: DAILY, name: "team-daily", members: MEMBERS }], profiles: PROFILES, read });
  const connection = { status: "ready", scope: "wss://relay.example:pk-ana", session, ...overrides };
  const host: { runCommand: (id: string) => Promise<unknown>; ran?: string } = { runCommand: async (id: string) => { host.ran = id; return runCommand ? runCommand(id) : null; } };
  const run = activate({ relay: relayFor(connection), navigation: { open() {} }, host, Workspace });
  return { session, connection, run, Page: run.pages.daily.component, host };
}

test("page: disconnected, and choosing a channel", async () => {
  localStorage.clear();
  const off = pageHost({ connection: { status: "connecting" } });
  const offline = await render(h(off.Page));
  snapshot("page: disconnected", offline.html());
  await offline.unmount();
  off.run.dispose();

  const channels = [
    { id: "c-design", name: "design", members: ["pk-ana"] },
    { id: "c-dm", name: "Private", members: ["pk-ana"], channelType: "dm" },
    { id: "c-hidden", name: "hidden", members: ["pk-ana"], hidden: true },
    { id: "c-cached", name: "cached", members: ["pk-ana"], cached: true },
    { id: "c-pending", name: "pending", members: ["pk-ana"], metadataPending: true },
    { id: "c-left", name: "left", viewerMembership: { joined: false }, members: ["pk-ana"] },
    { id: "c-joined", name: "joined", viewerMembership: { joined: true } },
    { id: "c-stream", name: "updates", channelType: "stream", members: ["pk-ana"] },
    { id: "c-outside", name: "outside", members: ["pk-zed"] },
  ];
  const before = changes;
  const host = pageHost({ channels, Workspace: (props: Props) => h("div", { "data-workspace": JSON.stringify({ ...props, session: undefined }) }) });
  const view = await render(h(host.Page));
  snapshot("page: channel picker", view.html());
  assert.deepEqual([...view.container.querySelectorAll("option")].map((o) => o.value), ["", "c-design", "c-joined", "c-stream"]);
  assert.equal(host.session.ensured, 1);
  const message = { channelId: "c-design", content: "Today\nx" };
  assert.equal(present(present(host.run.contributions["daily-card"]).matches)(message), false);
  await act(async () => setValue(view.container.querySelector("select"), "c-design"));
  await flush();
  assert.equal(localStorage.getItem("enrichlayer.standups.channel:wss://relay.example:pk-ana"), "c-design");
  assert.equal(changes, before + 2);
  assert.equal(present(present(host.run.contributions["daily-card"]).matches)(message), true);
  snapshot("page: chosen channel", view.html());
  assert.equal(present(view.container.querySelector(".el-summary strong")).textContent, "0 / 1 checked in");
  await act(async () => setValue(view.container.querySelector("select"), "c-joined"));
  await flush();
  snapshot("page: chosen channel, members unknown", view.html());
  assert.equal(present(view.container.querySelector("[role=status]")).textContent, "Roster unavailable");
  await view.unmount();
  host.run.dispose();
  localStorage.clear();
});

test("page: team status loading, with posts, filtered and unavailable", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const workspaces: Props[] = [];
  let Form: Registered["component"] | undefined;
  const Workspace = (props: Props & { session?: unknown; scope?: unknown; target: { channelId: string } }) => { workspaces.push(props); return Form ? h(Form, { session: props.session, scope: props.scope, channelId: props.target.channelId }) : null; };
  const host = pageHost({ read: async () => { await gate; return TEAM_EVENTS; }, Workspace });
  Form = present(host.run.contributions["daily-form"]).component;
  const view = await render(h(host.Page));
  snapshot("page: loading posts", view.html());
  assert.equal(present(view.container.querySelector("[role=status]")).textContent, "Loading posts…");
  assert.deepEqual(host.session.ensuredProfiles, MEMBERS);
  assert.deepEqual(host.session.reads[0], [[{ kinds: [9, 40002, 40003, 5], "#h": [DAILY], since: NOW - 27 * 3600, limit: 200 }], { fresh: true }]);
  release();
  await flush();
  snapshot("page: team status", view.html(), { clock: true });
  assert.equal(present(view.container.querySelector(".el-summary strong")).textContent, "3 / 4 checked in");
  assert.deepEqual([...view.container.querySelectorAll(".el-summary span")].map((s) => s.textContent), ["1 checked out", "2 reported blockers"]);
  assert.deepEqual([...view.container.querySelectorAll(".el-alert")].map((a) => a.textContent),
    ["Ben Okafor · Waiting on staging access", "Dev Patel · Need design sign-off"]);
  assert.equal(present(view.container.querySelector(".el-roster > small")).textContent, "Channel members · Local day · Buzz only");
  // The viewer has checked in: the composer offers an update and no Today button; Sprint focus is always there.
  assert.deepEqual([...view.container.querySelectorAll(".el-daily-tools > button strong")].map((s) => s.textContent), ["Update standup", "Check out", "Sprint focus"]);
  assert.deepEqual(present(workspaces.at(-1)).target, { channelId: DAILY });
  assert.equal(present(workspaces.at(-1)).id, "el-standups-" + DAILY);
  assert.equal(present(workspaces.at(-1)).label, "team-daily");

  await click(byText(view.container, ".el-summary button", "View team"));
  snapshot("page: team status expanded", view.html(), { clock: true });
  const rows = [...view.container.querySelectorAll(".el-roster article")].map(html);
  assert.deepEqual(rows.map((r) => [r.dataset.elState, present(r.querySelector("strong")).textContent]),
    [["blocked", "Ben Okafor"], ["blocked", "Dev Patel"], ["in", "Ana Reyes (you)"], ["missing", "Cleo"]]);
  assert.deepEqual(rows.map((r) => present(r.querySelector(".el-avatar")).textContent), ["BO", "DP", "AR", "C"]);
  assert.deepEqual(rows.map((r) => present(r.querySelector("small")).textContent), ["Europe/London", "Asia/Kolkata", "America/New York", "Zone unknown"]);
  assert.deepEqual(rows.map((r) => r.querySelectorAll("time").length), [2, 1, 1, 0]);
  assert.equal(present(rows[0].querySelector("time")).getAttribute("datetime"), new Date((at(120)) * 1000).toISOString());

  await act(async () => setValue(view.container.querySelector("input[type=search]"), "  DEV "));
  assert.deepEqual([...view.container.querySelectorAll(".el-roster article strong")].map((s) => s.textContent), ["Dev Patel"]);
  await act(async () => setValue(view.container.querySelector("input[type=search]"), "nobody"));
  snapshot("page: no matching names", view.html(), { clock: true });
  await click(byText(view.container, ".el-summary button", "Hide team"));
  assert.equal(view.container.querySelector("input[type=search]"), null);

  // New posts in the channel refresh the roster at once, without waiting for the minute timer; other channels do
  // not. Buzz calls the listener with a batch (an array) of messages.
  const reads = host.session.reads.length;
  await act(async () => host.session.listeners[0]([{ channelId: "other" }]));
  await flush();
  assert.equal(host.session.reads.length, reads);
  await act(async () => host.session.listeners[0]([{ channelId: "other" }, { channelId: DAILY }]));
  await flush();
  assert.equal(host.session.reads.length, reads + 1);
  assert.deepEqual(host.session.reads.at(-1), host.session.reads[0]);
  await view.unmount();
  assert.equal(host.session.unsubscribed, true);
  host.run.dispose();

  const broken = pageHost({ read: async () => { throw new Error("relay down"); } });
  const failed = await render(h(broken.Page));
  await flush();
  snapshot("page: roster unavailable", failed.html());
  assert.equal(present(failed.container.querySelector("[role=status]")).textContent, "Roster unavailable");
  await failed.unmount();
  broken.run.dispose();

  const full = pageHost({ read: async () => Array.from({ length: 200 }, (_, i) => ev("p" + i, "pk-zed", "hi", at(1))) });
  const partial = await render(h(full.Page));
  await flush();
  assert.equal(present(partial.container.querySelector(".el-roster > small")).textContent, "Channel members · Local day · Buzz only · Partial coverage");
  await click(byText(partial.container, ".el-summary button", "View team"));
  snapshot("page: partial coverage expanded", partial.html());
  await partial.unmount();
  full.run.dispose();
});

const MANAGED_SCOPE = "https://verticalint.communities.buzz.xyz:" + "a".repeat(64);
const PANEL = {
  channel: DAILY,
  date: "2026-12-05",
  partial: true,
  rows: [
    { id: "u1", keys: ["pk-ana"], name: "Ana Reyes", tz: "America/New_York", first: at(200) },
    { id: "u2", keys: ["pk-ben", "slack-ben"], name: "Ben Okafor", first: at(100), last: at(5), blocker: "Waiting on staging", blockerTs: at(100) },
    { id: "u3", keys: ["pk-zed"], name: "Zed Quinn", tz: null, first: null, last: null, blocker: null, blockerTs: null },
  ],
};

test("page: Control Panel roster for the managed community", async () => {
  const events = [
    ev("m1", "pk-zed", "**Today**\nLate start\n\n**Blockers**\nLaptop died", at(30)),
    ev("m2", "pk-ben", "**Today**\nMore\n\n**Blockers**\nNone", at(150)),
    ev("m3", "pk-zed", "**Checked out**", at(2)),
  ];
  let answer: string | null = JSON.stringify(PANEL);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const host = pageHost({ connection: { scope: MANAGED_SCOPE }, read: async () => events, runCommand: async () => { await gate; return answer; } });
  const view = await render(h(host.Page));
  snapshot("managed: loading", view.html());
  assert.equal(present(view.container.querySelector("[role=status]")).textContent, "Loading Control Panel…");
  assert.equal(host.host.ran, "standup-roster");
  assert.ok(host.run.keys.has("host"));
  release();
  await flush();
  snapshot("managed: roster", view.html(), { clock: true });
  // The Control Panel's rows decide check-in and check-out; Buzz posts only add a newer blocker.
  assert.equal(present(view.container.querySelector(".el-summary strong")).textContent, "2 / 3 checked in");
  assert.deepEqual([...view.container.querySelectorAll(".el-summary span")].map((s) => s.textContent), ["1 checked out", "2 reported blockers"]);
  assert.equal(present(view.container.querySelector(".el-roster > small")).textContent, "Control Panel · Required team · 2026-12-05 UTC · Buzz + Slack · Partial coverage");
  await click(byText(view.container, ".el-summary button", "View team"));
  snapshot("managed: roster expanded", view.html(), { clock: true });
  await view.unmount();
  host.run.dispose();

  const failures: [string, string | null][] = [
    ["wrong channel", JSON.stringify({ ...PANEL, channel: "other" })],
    ["stale date", JSON.stringify({ ...PANEL, date: "2026-12-04" })],
    ["no rows", JSON.stringify({ ...PANEL, rows: null })],
    ["not JSON", "oops"],
    ["no output", null],
  ];
  for (const [name, reply] of failures) {
    answer = reply;
    const failing = pageHost({ connection: { scope: MANAGED_SCOPE }, read: async () => [], runCommand: () => answer });
    const failed = await render(h(failing.Page));
    await flush();
    // Control Panel unavailable: the channel's members stand in, and the caption says so.
    assert.equal(failed.container.querySelector("[role=status]"), null, name);
    assert.equal(present(failed.container.querySelector(".el-roster > small")).textContent,
      "Channel members. The required roster from Control Panel is unavailable.", name);
    if (name === "not JSON") snapshot("managed: unavailable", failed.html());
    await failed.unmount();
    failing.run.dispose();
  }

  answer = JSON.stringify({ ...PANEL, partial: false, rows: [] });
  const empty = pageHost({ connection: { scope: MANAGED_SCOPE }, read: async () => [], runCommand: () => answer });
  const nobody = await render(h(empty.Page));
  await flush();
  await click(byText(nobody.container, ".el-summary button", "View team"));
  snapshot("managed: nobody required", nobody.html());
  assert.match(nobody.container.textContent, /No one required today/);
  await nobody.unmount();
  empty.run.dispose();

  // Another channel name in the managed community is an ordinary roster.
  const ordinary = pageHost({ channels: [{ id: DAILY, name: "standups", members: ["pk-ana"] }], connection: { scope: MANAGED_SCOPE }, read: async () => [] });
  localStorage.setItem("enrichlayer.standups.channel:" + MANAGED_SCOPE, DAILY);
  const plain = await render(h(ordinary.Page));
  await flush();
  assert.equal(ordinary.host.ran, undefined);
  assert.equal(present(plain.container.querySelector(".el-roster > small")).textContent, "Channel members · Local day · Buzz only");
  await plain.unmount();
  ordinary.run.dispose();
  localStorage.clear();
});

// ---- prefill and check-out answers ---------------------------------------------------------------------------------
test("daily-form: Update standup and Check out open with today's latest post, read from the channel", async () => {
  const events = [
    ev("old", "pk-ana", "**Today**\nYesterday's plan\n\n**Blockers**\nNone", at(24 * 60)),
    ev("in1", "pk-ana", "**Today**\nFirst plan\n\n**Blockers**\nNone", at(300)),
    ev("in2", "pk-ana", "**Today**\nShip the roster\n\n**Since last update**\nMerged DEV-3\n\n**Blockers**\nWaiting on review", at(120)),
    ev("edit", "pk-ana", "**Today**\nShip the roster today\n\n**Since last update**\nMerged DEV-3\n\n**Blockers**\nWaiting on review", at(110), { kind: 40003, tags: [["e", "in2"]] }),
    ev("other", "pk-ben", "**Today**\nSomeone else's plan\n\n**Blockers**\nNone", at(60)),
    ev("out", "pk-ana", "**Checked out**\n\n**Today**\nShipped the roster\n\n**Blockers**\nNone", at(30)),
  ];
  const { session, run, Form } = formHost({ read: async () => events });
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  const buttons = [...view.container.querySelectorAll(".el-daily-tools > button")].map(button);
  const values = () => [...view.container.querySelectorAll("textarea")].map((t) => t.value);
  await click(buttons[0]);
  await flush();
  assert.deepEqual(values(), ["Ship the roster today", "Merged DEV-3", "Waiting on review"]);
  const [filters] = present(session.reads.at(-1)) as [readonly { authors?: readonly string[]; "#h"?: readonly string[] }[]];
  assert.deepEqual([present(filters[0]).authors, present(filters[0])["#h"]], [["pk-ana"], [DAILY]]);
  await click(byText(view.container, "footer button", "Cancel"));
  await click(buttons[1]);
  await flush();
  assert.deepEqual(values(), ["Shipped the roster", "", "None"]);
  assert.equal(present(view.container.querySelector("h2")).textContent, "Check out");
  await view.unmount();
  run.dispose();
});

test("daily-form: with nothing posted today the form opens empty; typing before the read answers wins", async () => {
  let answer: (events: readonly Event[]) => void = () => {};
  const { session, run, Form } = formHost({ read: () => new Promise((resolve) => { answer = resolve; }) });
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  const values = () => [...view.container.querySelectorAll("textarea")].map((t) => t.value);
  await click(view.container.querySelectorAll(".el-daily-tools > button")[0]);
  assert.deepEqual(values(), ["", "", ""]);
  const [today] = [...view.container.querySelectorAll("textarea")];
  await act(async () => setValue(today, "My own words"));
  await act(async () => answer([ev("in1", "pk-ana", "**Today**\nFirst plan\n\n**Blockers**\nNone", at(60))]));
  await flush();
  assert.deepEqual(values(), ["My own words", "", ""]);
  await click(byText(view.container, "footer button", "Cancel"));
  await click(view.container.querySelectorAll(".el-daily-tools > button")[1]);
  await act(async () => answer([]));
  await flush();
  assert.deepEqual(values(), ["", "", ""]);
  await view.unmount();
  run.dispose();
});

test("page: a check-out with answers counts as the check-out, and its blocker as the latest", async () => {
  const host = pageHost({ read: async () => [
    ev("in", "pk-ana", "**Today**\nShip the roster\n\n**Blockers**\nNone", at(180)),
    ev("out", "pk-ana", "**Checked out**\n\n**Today**\nShipped half\n\n**Blockers**\nWaiting on review", at(20)),
  ] });
  const view = await render(h(host.Page));
  await flush();
  assert.deepEqual([...view.container.querySelectorAll(".el-summary span")].map((s) => s.textContent), ["1 checked out", "1 reported blockers"]);
  assert.match(present(view.container.querySelector(".el-alert")).textContent ?? "", /Waiting on review/);
  await view.unmount();
  host.run.dispose();
});
