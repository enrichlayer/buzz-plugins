// The composer's Today action and the Today panel (src/today-panel.ts), driven through the built plugin.js with a fake
// Buzz host: the action opens the panel beside the standups channel or falls back to the Standups page, and the panel
// draws the page's roster (src/roster.ts) as Checked in and Not yet, each checked-in row revealing that standup.
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement, ReactNode } from "react";
import type { Root } from "react-dom/client";
import { host, html, present } from "./helpers.ts";
import type { Props, Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

// One fixed clock (2026-12-05 15:30 UTC) for every "now" the roster reads; posts are within the hour before it, so
// they fall on the same day in UTC, America/Los_Angeles and Asia/Bangkok.
const RealDate = Date;
const FIXED = RealDate.UTC(2026, 11, 5, 15, 30, 0);
const NOW = FIXED / 1000;
let clockMs = FIXED;
// The fixed clock: Date with no arguments is clockMs; with any, the real Date.
class FixedDate extends RealDate {
  constructor();
  constructor(value: number | string | Date);
  constructor(year: number, monthIndex: number, date?: number, hours?: number, minutes?: number, seconds?: number, ms?: number);
  constructor(...args: [] | [number | string | Date] | [number, number, number?, number?, number?, number?, number?]) {
    if (args.length === 0) super(clockMs);
    else if (args.length === 1) super(args[0]);
    else super(...args);
  }
  static override now() { return clockMs; }
}
Object.assign(globalThis, { Date: FixedDate });

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily";
const TARGET = "enrichlayer.standups:today";
const VIEWER = "a".repeat(64);
const ORIGIN = "https://community.test";
const SCOPE = ORIGIN + ":" + VIEWER;
const MANAGED_ORIGIN = "https://verticalint.communities.buzz.xyz";
const PAGE = { version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" };
const nothing = () => () => {};
const mounted = new Set<Root>();
const disposers: (() => void)[] = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

/** A standup post (or any post) by pubkey, minutes before now. */
const post = (id: string, pubkey: string, content: string, minutesAgo: number) => ({ id, pubkey, kind: 9, created_at: NOW - minutesAgo * 60, content, tags: [["h", DAILY]] });
const standup = (blockers = "None") => "**Today**\nShip the roster\n\n**Blockers**\n" + blockers;

/** A post as a relay read answers it, and a session as the tests build one (its fields the plugin reads, loosely). */
type Post = ReturnType<typeof post>;
type Session = {
  viewer: string;
  channels: { list: () => object; subscribeList: () => () => void; ensureList(): void };
  profiles: { subscribe: () => () => void; snapshot: () => ReadonlyMap<string, object>; ensure: () => Promise<void> };
  read: () => Promise<readonly Post[]>;
  media?: (url: string, size?: string) => string | undefined;
  messages?: object;
};
/** A connection as the tests give one: its status, scope and session. */
type Connection = { status: string; scope?: string; session: Session };
/** A navigation target and a panel request, as the fakes capture them. */
type Target = Readonly<{ version?: number; kind: string; messageId?: string; scope?: object; channelId?: string; detail?: Readonly<{ target: string }> }>;
type Request = Readonly<{ target: string; channelId: string }>;

/** A ready session in a community, with one standups channel (team-daily) and these members, profiles and posts. */
function makeSession({ members = [VIEWER, "pk-bo", "pk-cy"], names = { [VIEWER]: "Ana Ruiz", "pk-bo": "Bo Lind", "pk-cy": "Cy Moss" }, read = async () => [], viewer = VIEWER, pictures = {}, media }:
  { members?: string[]; names?: Readonly<Record<string, string>>; read?: () => Promise<readonly Post[]>; viewer?: string; pictures?: Readonly<Record<string, string>>;
    media?: (url: string, size?: string) => string | undefined } = {}): Session {
  const profiles = new Map(Object.entries(names).map(([key, name]) => [key, pictures[key] ? { name, picture: pictures[key] } : { name }]));
  const channels = { channels: [{ id: DAILY, name: "team-daily", members, viewerMembership: { joined: true } }] };
  return {
    viewer,
    channels: { list: () => channels, subscribeList: nothing, ensureList() {} },
    profiles: { subscribe: nothing, snapshot: () => profiles, ensure: () => Promise.resolve() },
    read,
    ...(media ? { media } : {}),
  };
}

/** Activates the plugin; returns its registrations and what it asked of navigation and panels. */
/** The panels service a test gives: the default (registering, and opening every request), none, or its own. */
type Panels = "default" | null | Readonly<{ register?: (p: Registered) => void; requestOpen?: (request: Request) => unknown }>;
type ActivateOptions = { connection?: Connection | undefined; panels?: Panels; host?: object; navigation?: object; ui?: object };
function activate({ connection, panels = "default", host: services = {}, navigation, ui }: ActivateOptions = {}) {
  const cleanups: unknown[] = [];
  const contributions: Record<string, Registered> = {};
  const pages: Record<string, Registered> = {};
  const registered: Record<string, Registered> = {};
  const opened: Target[] = [];
  const requests: Request[] = [];
  const register = (c: Registered) => { contributions[c.id] = c; };
  const ctx: Record<string, unknown> = {
    react: React,
    effect: (fn: () => unknown) => cleanups.push(fn()),
    conversation: { registerMessage: register, registerAccessory: register, ui: { Workspace: () => null } },
    pages: { register: (p: Registered) => { pages[p.id] = p; } },
    relay: connection && { subscribe: nothing, snapshot: () => connection },
    navigation: navigation ?? { open: async (target: Target) => { opened.push(target); return { status: "opened" }; } },
    host: services,
  };
  if (ui) ctx.reflect = { get: (name: string) => (name === "ui" ? ui : undefined) };
  if (panels === "default") ctx.panels = { register: (p: Registered) => { registered[p.id] = p; }, requestOpen: (request: Request) => { requests.push(request); return true; } };
  else if (panels) ctx.panels = { ...panels, register: panels.register ?? ((p: Registered) => { registered[p.id] = p; }) };
  plugin.apply(host(ctx));
  disposers.push(() => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }));
  return { contributions, pages, registered, opened, requests, ctx };
}

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
const click = (el: Element | null | undefined, init = {}) => act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init })));

/** The panel drawn for a connection, once its reads settle. */
async function panel(connection: Connection, options: ActivateOptions = {}) {
  const run = activate({ connection, ...options });
  const view = await render(h(present(run.registered.today).component, { target: TARGET, close() {}, context: { channelId: DAILY } }));
  await flush();
  return { ...run, view };
}
const text = (root: ParentNode, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent);
/** Each group's heading and its rows' names. */
const groups = (root: ParentNode) => [...root.querySelectorAll("section")].map((section) =>
  [present(section.querySelector("h3")).textContent, ...text(section, ".el-today-name")]);

const MIXED = [
  post("e-bo", "pk-bo", standup("Waiting on review"), 50),
  post("e-ana", VIEWER, standup(), 20),
  post("e-ana-out", VIEWER, "**Checked out**", 5),
];

test("inject declares panels and settingsCards, which Buzz provides from 1.0.11 on (src/app/services.ts:133 constructs PanelsService)", () => {
  assert.deepEqual(plugin.inject, ["react", "conversation", "pages", "relay", "navigation", "host", "panels", "settingsCards"]);
});

test("Today action: opens the Today panel beside the standups channel", async () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession() };
  const run = activate({ connection });
  const view = await render(h(present(run.contributions["daily-form"]).component, { session: connection.session, scope: SCOPE, channelId: DAILY }));
  const today = present([...view.container.querySelectorAll(".el-daily-tools > button")].find((b) => b.querySelector("strong")?.textContent === "Today"));
  assert.equal(present(today.querySelector("strong")).textContent, "Today");
  assert.equal(present(today.querySelector("small")).textContent, "See who has checked in");
  await click(today);
  assert.deepEqual(run.requests, [{ target: TARGET, channelId: DAILY }]);
  assert.deepEqual(run.opened, [], "the page is not opened");
  await view.unmount();
});

test("Today action: falls back to the Standups page where Buzz cannot open the panel", async () => {
  const hosts = {
    "requestOpen answers false (no page shows the channel)": { requestOpen: () => false },
    "requestOpen throws": { requestOpen: () => { throw new Error("no"); } },
    "panels without requestOpen": {},
    "no panels service": null,
  };
  for (const [name, panels] of Object.entries(hosts)) {
    const connection = { status: "ready", scope: SCOPE, session: makeSession() };
    const run = activate({ connection, panels });
    const view = await render(h(run.contributions["daily-form"].component, { session: connection.session, scope: SCOPE, channelId: DAILY }));
    await click([...view.container.querySelectorAll(".el-daily-tools > button")].find((b) => b.querySelector("strong")?.textContent === "Today"));
    assert.deepEqual(run.opened, [PAGE], name);
    await view.unmount();
  }
});

test("Today panel: registered once as a kept, addressable panel for its own target, only where Buzz has panels and a relay", () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession() };
  const { registered } = activate({ connection });
  const today = registered.today;
  assert.deepEqual(Object.keys(today).sort(), ["addressable", "channelLauncher", "channelPlacement", "component", "id", "keepOpen", "matches", "title"]);
  assert.deepEqual([today.id, today.title, today.keepOpen, today.addressable, today.channelPlacement], ["today", "Standups", true, true, "tab"]);
  assert.equal(present(today.matches)(TARGET), true);
  assert.equal(present(today.matches)("enrichlayer.standups:other"), false);
  assert.deepEqual(Object.keys(activate({ connection: undefined }).registered), [], "no relay: no panel");
  assert.doesNotThrow(() => activate({ connection, panels: null }), "no panels service: the plugin still activates");
});

test("Today panel: connect, channel, loading and unavailable states", async () => {
  const disconnected = await panel({ status: "connecting", session: makeSession() });
  assert.equal(disconnected.view.container.textContent, "Connect to your Buzz community to view Standups.");
  const noScope = await panel({ status: "ready", session: makeSession() });
  assert.equal(noScope.view.container.textContent, "Connect to your Buzz community to view Standups.");
  const noChannel = makeSession();
  const empty = { channels: [] };
  noChannel.channels.list = () => empty;
  const none = await panel({ status: "ready", scope: SCOPE, session: noChannel });
  assert.equal(none.view.container.textContent, "Choose a standups channel on the Standups page.");
  const loading = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: () => new Promise(() => {}) }) });
  assert.equal(present(loading.view.container.querySelector("[role=status]")).textContent, "Loading posts…");
  const failed = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => { throw new Error("offline"); } }) });
  assert.equal(present(failed.view.container.querySelector("[role=status]")).textContent, "Roster unavailable");
  for (const run of [disconnected, noScope, none, loading, failed]) await run.view.unmount();
});

test("Today panel: a mixed member roster, checked in by time and not yet by name, with check-out, blocker and you", async () => {
  const { view } = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) });
  const root = view.container;
  assert.equal(present(root.querySelector("h2")).textContent, new RealDate(FIXED).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }));
  assert.equal(present(root.querySelector(".el-today-head p")).textContent, "2 of 3 checked in · 1 checked out");
  assert.deepEqual(groups(root), [["Checked in · 1", "Bo Lind"], ["Checked out · 1", "Ana Ruiz (you)"], ["Not yet · 1", "Cy Moss"]]);
  const [bo, ana] = [...root.querySelectorAll("a.el-today-row")].map(html);
  assert.deepEqual([...bo.querySelectorAll("time")].map((t) => t.dateTime), [new RealDate((NOW - 50 * 60) * 1000).toISOString()]);
  assert.deepEqual([...ana.querySelectorAll("time")].map((t) => t.dateTime),
    [new RealDate((NOW - 20 * 60) * 1000).toISOString(), new RealDate((NOW - 5 * 60) * 1000).toISOString()]);
  assert.match(present(ana.querySelector(".el-today-time")).textContent, / · Out /);
  const marker = present(bo.querySelector(".el-today-blocker"));
  assert.deepEqual([marker.getAttribute("role"), marker.getAttribute("aria-label")], ["img", "Blocker: Waiting on review"]);
  assert.equal(ana.querySelector(".el-today-blocker"), null, "None is no blocker");
  assert.equal(root.querySelector("section:last-child a"), null, "Not yet rows are not interactive");
  assert.equal(root.querySelector("section:last-child .el-today-time"), null);
  assert.deepEqual(text(root, ".el-today-avatar"), ["B", "A", "C"]);
  await view.unmount();
});

test("Today panel: everyone in, and nobody in", async () => {
  const all = [post("1", VIEWER, standup(), 30), post("2", "pk-bo", standup(), 20), post("3", "pk-cy", standup(), 10)];
  const everyone = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => all }) });
  assert.equal(present(everyone.view.container.querySelector(".el-today-head p")).textContent, "3 of 3 checked in");
  assert.deepEqual(groups(everyone.view.container).map((g) => g[0]), ["Checked in · 3"]);
  const nobody = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => [] }) });
  assert.equal(present(nobody.view.container.querySelector(".el-today-head p")).textContent, "0 of 3 checked in");
  assert.deepEqual(groups(nobody.view.container), [["Not yet · 3", "Ana Ruiz (you)", "Bo Lind", "Cy Moss"]]);
  assert.equal(nobody.view.container.querySelector("a"), null);
  await everyone.view.unmount();
  await nobody.view.unmount();
});

test("Today panel: Vertical Int's managed roster from Control Panel, including a check-in made outside Buzz", async () => {
  const scope = MANAGED_ORIGIN + ":" + VIEWER;
  const roster = { channel: DAILY, date: "2026-12-05", rows: [
    { id: "ana", keys: [VIEWER], name: "Ana Ruiz", first: NOW - 40 * 60 },
    { id: "bo", keys: ["pk-bo"], name: "Bo Lind", first: NOW - 60 * 60, blocker: "Needs access" },
    { id: "cy", keys: ["pk-cy"], name: "Cy Moss" },
  ] };
  const loading = await panel({ status: "ready", scope, session: makeSession({ read: async () => [post("e-ana", VIEWER, standup(), 40)] }) },
    { host: { runCommand: () => new Promise(() => {}) } });
  assert.equal(present(loading.view.container.querySelector("[role=status]")).textContent, "Loading Control Panel…");
  const failed = await panel({ status: "ready", scope, session: makeSession() }, { host: { runCommand: async () => { throw new Error("no access"); } } });
  // Control Panel unavailable: the channel's members, with a note (the fallback tests are in this file's end).
  assert.equal(failed.view.container.querySelector("[role=status]"), null);
  assert.equal(present(failed.view.container.querySelector(".el-today-head p + p")).textContent, "Channel members. The required roster from Control Panel is unavailable.");
  const { view } = await panel({ status: "ready", scope, session: makeSession({ read: async () => [post("e-ana", VIEWER, standup(), 40)] }) },
    { host: { runCommand: async () => JSON.stringify(roster) } });
  const root = view.container;
  assert.equal(present(root.querySelector("h2")).textContent, "Saturday, December 5 (UTC)");
  assert.deepEqual(groups(root), [["Checked in · 2", "Bo Lind", "Ana Ruiz (you)"], ["Not yet · 1", "Cy Moss"]]);
  const [bo, ana] = [...root.querySelectorAll("section[aria-label=\"Checked in\"] li > .el-today-row")].map(html);
  assert.equal(bo.tagName, "DIV", "a check-in with no standup in the channel opens nothing");
  assert.equal(present(bo.querySelector(".el-today-blocker")).getAttribute("aria-label"), "Blocker: Needs access");
  assert.equal(ana.tagName, "A");
  assert.equal(ana.getAttribute("href"), "buzz://message/?channel=chan-daily&id=e-ana");
  for (const run of [loading, failed]) await run.view.unmount();
  await view.unmount();
});

test("Today panel: where Buzz cannot open a person's tab, a checked-in row reveals that standup and keeps the panel beside it", async () => {
  const run = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) }, { panels: NO_TABS });
  const [bo] = [...run.view.container.querySelectorAll("a.el-today-row")].map(html);
  assert.equal(bo.getAttribute("href"), "buzz://message/?channel=chan-daily&id=e-bo");
  const event = new window.MouseEvent("click", { bubbles: true, cancelable: true });
  await act(async () => bo.dispatchEvent(event));
  await flush();
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(run.opened, [{ version: 1, kind: "conversation", scope: { communityOrigin: ORIGIN, viewer: VIEWER },
    channelId: DAILY, messageId: "e-bo", detail: { target: TARGET } }]);
  assert.equal(run.view.container.querySelector("[role=alert]"), null);
  // A modified click keeps the link's own behaviour.
  const meta = new window.MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
  await act(async () => bo.dispatchEvent(meta));
  assert.equal(meta.defaultPrevented, false);
  assert.equal(run.opened.length, 1);
  await run.view.unmount();
});

/** A Buzz whose page shows no channel to open a person's tab beside. */
const NO_TABS = { requestOpen: () => false };

test("Today panel: a failed open says so in the panel", async () => {
  const failures = {
    "Buzz reports failure": async () => ({ status: "failed", reason: "not-found" }),
    "navigation throws": async () => { throw new Error("gone"); },
  };
  for (const [name, open] of Object.entries(failures)) {
    const run = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) }, { navigation: { open }, panels: NO_TABS });
    await click(run.view.container.querySelector("a.el-today-row"));
    await flush();
    assert.equal(present(run.view.container.querySelector("[role=alert]")).textContent, "Couldn’t open Bo Lind’s standup. Find it in the channel.", name);
    await run.view.unmount();
  }
  // The session the panel drew is no longer the connected one.
  const connection = { status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) };
  const run = await panel(connection, { panels: NO_TABS });
  connection.session = makeSession();
  await click(run.view.container.querySelector("a.el-today-row"));
  await flush();
  assert.match(present(run.view.container.querySelector("[role=alert]")).textContent, /^Couldn’t open Bo Lind’s standup/);
  assert.deepEqual(run.opened, []);
  await run.view.unmount();
});

test("the Standups page and the Today panel show the same people from the same data", async () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) };
  const run = activate({ connection });
  const page = await render(h(run.pages.daily.component));
  await flush();
  await click([...page.container.querySelectorAll(".el-summary button")].at(-1));
  const pageRows = [...page.container.querySelectorAll(".el-roster article")].map(html).map((row) =>
    [present(row.querySelector("strong")).textContent, row.dataset.elState === "missing" ? "not yet" : "in"]);
  const side = await render(h(run.registered.today.component, { target: TARGET, close() {}, context: { channelId: DAILY } }));
  await flush();
  const panelRows = [...side.container.querySelectorAll("section")].flatMap((section) =>
    text(section, ".el-today-name").map((name) => [name, section.getAttribute("aria-label") === "Not yet" ? "not yet" : "in"]));
  assert.deepEqual(panelRows.sort(), pageRows.sort());
  assert.equal(pageRows.length, 3);
  assert.match(present(page.container.querySelector(".el-summary strong")).textContent, /^2 \/ 3 checked in$/);
  assert.equal(present(side.container.querySelector(".el-today-head p")).textContent, "2 of 3 checked in · 1 checked out");
  await page.unmount();
  await side.unmount();
});

/** The avatars of a panel's rows: each one's initial (while shown) and its picture's source and state. */
const avatars = (root: ParentNode) => [...root.querySelectorAll(".el-today-avatar")].map((avatar) => {
  const img = avatar.querySelector("img");
  return [avatar.textContent, img ? img.getAttribute("src") : null, img ? img.className : null];
});
const NOBODY_PICTURES = { [VIEWER]: "https://pics.test/ana.png", "pk-bo": "http://pics.test/bo.png" };

test("Today panel: profile pictures from Buzz's media address, with the initial until they load", async () => {
  const media = (url: string, size?: string) => (url.startsWith("https://") && size === "small" ? url + "?small" : undefined);
  const run = await panel({ status: "ready", scope: SCOPE, session: makeSession({ pictures: NOBODY_PICTURES, media }) });
  const root = run.view.container;
  // Ana's https picture through session.media; Bo's http picture is one Buzz cannot load; Cy has none.
  assert.deepEqual(avatars(root), [["A", "https://pics.test/ana.png?small", "el-today-picture"], ["B", null, null], ["C", null, null]]);
  const img = present(root.querySelector("img"));
  assert.deepEqual([img.getAttribute("alt"), img.getAttribute("referrerpolicy"), img.closest("[aria-hidden]") !== null], ["", "no-referrer", true]);
  await act(async () => img.dispatchEvent(new window.Event("load")));
  assert.deepEqual(avatars(root)[0], ["", "https://pics.test/ana.png?small", "el-today-picture el-today-loaded"]);
  await run.view.unmount();
});

test("Today panel: the initial stays where a picture fails to load, Buzz refuses it, or there is no session.media and it is not https", async () => {
  const failing = await panel({ status: "ready", scope: SCOPE, session: makeSession({ pictures: NOBODY_PICTURES, media: (url) => url }) });
  await act(async () => present(failing.view.container.querySelector("img")).dispatchEvent(new window.Event("error")));
  assert.deepEqual(avatars(failing.view.container)[0], ["A", null, null]);
  await failing.view.unmount();
  const throwing = await panel({ status: "ready", scope: SCOPE, session: makeSession({ pictures: NOBODY_PICTURES, media: () => { throw new Error("closed"); } }) });
  assert.deepEqual(avatars(throwing.view.container).map((a) => a[1]), [null, null, null]);
  await throwing.view.unmount();
  const older = await panel({ status: "ready", scope: SCOPE, session: makeSession({ pictures: NOBODY_PICTURES }) });
  assert.deepEqual(avatars(older.view.container).map((a) => a[1]), ["https://pics.test/ana.png", null, null]);
  await older.view.unmount();
});

test("Today panel: a managed row with no Buzz profile keeps its initial", async () => {
  const scope = MANAGED_ORIGIN + ":" + VIEWER;
  const roster = { channel: DAILY, date: "2026-12-05", rows: [
    { id: "ana", keys: [VIEWER], name: "Ana Ruiz" },
    { id: "zed", keys: ["pk-zed"], name: "Zed Quinn", picture: "https://pics.test/not-from-a-profile.png" },
  ] };
  const run = await panel({ status: "ready", scope, session: makeSession({ pictures: NOBODY_PICTURES, media: (url) => url }) },
    { host: { runCommand: async () => JSON.stringify(roster) } });
  assert.deepEqual(avatars(run.view.container), [["A", "https://pics.test/ana.png", "el-today-picture"], ["Z", null, null]]);
  await run.view.unmount();
});

/** The header button drawn for a channel. */
async function launcher(run: ReturnType<typeof activate>, { channelId = DAILY, scope = SCOPE, pressed = false } = {}) {
  const toggled: string[] = [];
  const context = { scope, channelId, channelName: "team-daily", viewer: VIEWER, relayUrl: "wss://community.test" };
  const view = await render(h(present(present(run.registered.today).channelLauncher), { context, pressed, toggle: (target: string) => toggled.push(target),
    available: () => true, canOpen: () => true, open: () => true }));
  return { view, toggled };
}

test("header button: on the standups channel only, pressed while the panel is open, toggling the panel", async () => {
  const run = activate({ connection: { status: "ready", scope: SCOPE, session: makeSession() } });
  const closed = await launcher(run);
  const button = present(closed.view.container.querySelector("button"));
  assert.deepEqual([button.getAttribute("aria-label"), button.getAttribute("aria-expanded"), button.title], ["See who has checked in", "false", "See who has checked in"]);
  assert.equal(button.className, "el-today-launcher");
  await click(button);
  assert.deepEqual(closed.toggled, [TARGET]);
  const open = await launcher(run, { pressed: true });
  const pressedButton = present(open.view.container.querySelector("button"));
  assert.deepEqual([pressedButton.getAttribute("aria-label"), pressedButton.getAttribute("aria-expanded")], ["Hide who has checked in", "true"]);
  const other = await launcher(run, { channelId: "chan-random" });
  assert.equal(other.view.container.innerHTML, "", "no button on another channel");
  const elsewhere = await launcher(run, { scope: "https://other.test:" + VIEWER });
  assert.equal(elsewhere.view.container.innerHTML, "", "no button for another community's header");
  for (const shown of [closed, open, other, elsewhere]) await shown.view.unmount();
});

test("header button: Buzz's ui.Button where the host has one, ghost when closed and subtle when pressed", async () => {
  const props: Props[] = [];
  const Button = (p: Props & { onClick?: () => void; children?: ReactNode }) => { props.push(p); return h("button", { type: "button", "data-ui": "", onClick: p.onClick }, p.children); };
  const run = activate({ connection: { status: "ready", scope: SCOPE, session: makeSession() }, ui: { Button } });
  const closed = await launcher(run);
  const open = await launcher(run, { pressed: true });
  assert.deepEqual(props.map((p) => [p.variant, p.size, p["aria-label"], p.title]), [
    ["ghost", "sm", "See who has checked in", "See who has checked in"],
    ["subtle", "sm", "Hide who has checked in", "Hide who has checked in"]]);
  await click(closed.view.container.querySelector("[data-ui]"));
  assert.deepEqual(closed.toggled, [TARGET]);
  await closed.view.unmount();
  await open.view.unmount();
});

test("header button: a Buzz that refuses or lacks channel launchers still gets the panel, and Today still opens it", async () => {
  const registered: Record<string, Registered> = {};
  const requests: Request[] = [];
  const panels = {
    register: (p: Registered) => { if (p.channelLauncher) throw new Error("unknown field"); registered[p.id] = p; },
    requestOpen: (request: Request) => { requests.push(request); return true; },
  };
  const connection = { status: "ready", scope: SCOPE, session: makeSession() };
  const run = activate({ connection, panels });
  assert.deepEqual(Object.keys(present(registered.today)).sort(), ["addressable", "component", "id", "keepOpen", "matches", "title"]);
  const view = await render(h(run.contributions["daily-form"].component, { session: connection.session, scope: SCOPE, channelId: DAILY }));
  await click([...view.container.querySelectorAll(".el-daily-tools > button")].find((b) => b.querySelector("strong")?.textContent === "Today"));
  assert.deepEqual(requests, [{ target: TARGET, channelId: DAILY }]);
  await view.unmount();
});

// ---- Control Panel unavailable: the channel's members stand in, on the panel and on the page -------------------
const MANAGED_SCOPE = MANAGED_ORIGIN + ":" + VIEWER;
const NOTE = "Channel members. The required roster from Control Panel is unavailable.";
const CONTROL_PANEL = { channel: DAILY, date: "2026-12-05", rows: [
  { id: "ana", keys: [VIEWER], name: "Ana Ruiz", first: NOW - 40 * 60 },
  { id: "dee", keys: ["pk-dee"], name: "Dee Park" },
] };
/** A Control Panel command that counts its runs and answers as told. */
function command(answer: () => unknown) {
  const run: { count: number; answer: () => unknown; runCommand?: (id: string) => unknown } = { count: 0, answer };
  run.runCommand = (id: string) => { assert.equal(id, "standup-roster"); run.count++; return run.answer(); };
  return run;
}
const managedSession = () => makeSession({ read: async () => MIXED });
/** The page's summary, its caption and its status, once its reads settle. */
async function page(options: ActivateOptions) {
  const run = activate({ connection: { status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, ...options });
  const view = await render(h(run.pages.daily.component));
  await flush();
  const read = () => ({
    summary: view.container.querySelector(".el-summary strong")?.textContent,
    caption: view.container.querySelector(".el-roster > small")?.textContent,
    status: view.container.querySelector(".el-roster [role=status]")?.textContent,
  });
  return { view, read };
}
const FALLBACKS = {
  "the helper is missing (Buzz answers null)": async () => null,
  "the command fails": async () => { throw new Error("exit 1"); },
  "the answer is not JSON": async () => "oops",
  "the answer is another channel's roster": async () => JSON.stringify({ ...CONTROL_PANEL, channel: "other" }),
  "the answer has no rows": async () => JSON.stringify({ ...CONTROL_PANEL, rows: null }),
};

test("Control Panel unavailable: the panel shows the channel's members, with a note under the count", async () => {
  for (const [name, answer] of Object.entries(FALLBACKS)) {
    const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, { host: command(answer) });
    const root = view.container;
    assert.equal(root.querySelector("[role=status]"), null, name);
    assert.deepEqual(text(root, ".el-today-head p"), ["2 of 3 checked in · 1 checked out", NOTE], name);
    assert.deepEqual(groups(root), [["Checked in · 1", "Bo Lind"], ["Checked out · 1", "Ana Ruiz (you)"], ["Not yet · 1", "Cy Moss"]], name);
    assert.equal(present(root.querySelector("a.el-today-row")).getAttribute("href"), "buzz://message/?channel=chan-daily&id=e-bo", name);
    assert.equal(present(root.querySelector("h2")).textContent, new RealDate(FIXED).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }), name);
    await view.unmount();
  }
});

test("Control Panel unavailable: the page shows its member roster with the same note in place of its caption", async () => {
  for (const [name, answer] of Object.entries(FALLBACKS)) {
    const { view, read } = await page({ host: command(answer) });
    assert.deepEqual(read(), { summary: "2 / 3 checked in", caption: NOTE, status: undefined }, name);
    await view.unmount();
  }
});

// Control Panel's standup-exempt people and duplicate keys, as standups/src/team-daily.ts copies them (Buzz keys).
const MO = "299a9fb70e8971bc3dacc9c7eca750522331ac307c9f01df80773fc09ad39b36";
const EXEMPT = [
  MO,
  "2426e90807d1652f60febea5042bc2ba18899e12fbc439d8a7e5429354e6287c",
  "a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431",
  "08bb1ba6354bf8333312ce13ccbf845cd7e9e6c36abeb85e147559a32bee521a",
  "0df541cf280bdfc410b869c926a506b4cad0f6765763a827068402a138ca56ea",
];
const OWNER = "15ddc3379dcf9aaff50de64f4a777f40336b4db3d76e06c4b904184d5cf888eb";
const DUPLICATE = "fc083ceeb69f4eba4870a9ff262bba626dadbadc23c2c82fbd88eac459a6da96";
/** A channel like team-daily's: required people (one whose name is the duplicate's), the exempt and the duplicate. */
const TEAM = {
  [VIEWER]: "Ana Ruiz", "pk-bo": "Bo Lind", "pk-lee": "Lee", "pk-lee-park": "Lee Park", [OWNER]: "Lee P", [DUPLICATE]: "Lee Park",
  ...Object.fromEntries(EXEMPT.map((key, i) => [key, i === 3 ? "Mo" : "Mo " + i])),
};
/** Bo and the duplicate check in; one exempt person checks in too, though not required to. */
const TEAM_POSTS = [
  post("e-bo", "pk-bo", standup(), 50),
  post("e-dup", DUPLICATE, standup(), 30),
  post("e-mo", MO, standup(), 20),
];
const teamSession = (viewer = VIEWER) => makeSession({ members: Object.keys(TEAM), names: TEAM, read: async () => TEAM_POSTS, viewer });

test("Control Panel unavailable in team-daily: the exempt people and duplicate keys are left out, by key not name", async () => {
  const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session: teamSession() }, { host: command(async () => null) });
  const root = view.container;
  // Required: Ana, Bo, Lee, Lee Park and Lee P (whose row the duplicate's check-in counts for); the exempt five are not
  // listed, even the one who checked in, and another member named like the duplicate stays.
  assert.deepEqual(text(root, ".el-today-head p"), ["2 of 5 checked in", NOTE]);
  assert.deepEqual(groups(root), [["Checked in · 2", "Bo Lind", "Lee P"], ["Not yet · 3", "Ana Ruiz (you)", "Lee", "Lee Park"]]);
  const rows = [...root.querySelectorAll("section[aria-label=\"Checked in\"] a.el-today-row")].map((a) => a.getAttribute("href"));
  assert.deepEqual(rows, ["buzz://message/?channel=chan-daily&id=e-bo", "buzz://message/?channel=chan-daily&id=e-dup"]);
  await view.unmount();
});

test("Control Panel unavailable in team-daily: the duplicate's posts count for its owner when only one of the two is a member", async () => {
  for (const [left, gone] of [["the duplicate left", DUPLICATE], ["the owner left", OWNER]] as const) {
    const session = makeSession({ members: Object.keys(TEAM).filter((key) => key !== gone), names: TEAM, read: async () => TEAM_POSTS });
    const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session }, { host: command(async () => null) });
    assert.deepEqual(groups(view.container), [["Checked in · 2", "Bo Lind", "Lee P"], ["Not yet · 3", "Ana Ruiz (you)", "Lee", "Lee Park"]], left);
    await view.unmount();
  }
});

test("Control Panel unavailable in team-daily: an exempt viewer sees the required team, without a row of their own", async () => {
  const { view } = await panel({ status: "ready", scope: MANAGED_ORIGIN + ":" + MO, session: teamSession(MO) },
    { host: command(async () => null) });
  assert.deepEqual(groups(view.container), [["Checked in · 2", "Bo Lind", "Lee P"], ["Not yet · 3", "Ana Ruiz", "Lee", "Lee Park"]]);
  await view.unmount();
});

test("Control Panel unavailable in team-daily: the page counts the same required team", async () => {
  const run = activate({ connection: { status: "ready", scope: MANAGED_SCOPE, session: teamSession() }, host: command(async () => null) });
  const view = await render(h(run.pages.daily.component));
  await flush();
  assert.equal(view.container.querySelector(".el-summary strong")?.textContent, "2 / 5 checked in");
  await view.unmount();
});

test("outside Vertical Int's team-daily every member is required: the team-daily exemptions apply nowhere else", async () => {
  const { view } = await panel({ status: "ready", scope: SCOPE, session: teamSession() });
  assert.equal(present(view.container.querySelector(".el-today-head p")).textContent, "3 of 11 checked in");
  await view.unmount();
});

test("Control Panel slow: loading while the first answer is on its way, then its roster; past 10 s the members stand in", async () => {
  let answer: (value: string) => void = () => {};
  const slow = command(() => new Promise<string>((resolve) => { answer = resolve; }));
  const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, { host: slow });
  assert.equal(present(view.container.querySelector("[role=status]")).textContent, "Loading Control Panel…");
  await act(async () => answer(JSON.stringify(CONTROL_PANEL)));
  await flush();
  assert.deepEqual(groups(view.container), [["Checked in · 1", "Ana Ruiz (you)"], ["Not yet · 1", "Dee Park"]]);
  await view.unmount();
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const hanging = command(() => new Promise(() => {}));
    const stuck = await panel({ status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, { host: hanging });
    await act(async () => mock.timers.tick(9999));
    await flush();
    assert.equal(present(stuck.view.container.querySelector("[role=status]")).textContent, "Loading Control Panel…");
    await act(async () => mock.timers.tick(1));
    await flush();
    assert.deepEqual(text(stuck.view.container, ".el-today-head p"), ["2 of 3 checked in · 1 checked out", NOTE]);
    // A command still running a minute later is not started again.
    await act(async () => mock.timers.tick(60000 * 3));
    assert.equal(hanging.count, 1);
    await stuck.view.unmount();
  } finally {
    mock.timers.reset();
  }
});

test("Control Panel recovers: its roster replaces the members at the next minute, with no loading in between", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const flaky = command(async () => null);
    const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, { host: flaky });
    assert.deepEqual(text(view.container, ".el-today-head p"), ["2 of 3 checked in · 1 checked out", NOTE]);
    flaky.answer = async () => JSON.stringify(CONTROL_PANEL);
    const seen: string[] = [];
    const observer = new window.MutationObserver(() => { if (view.container.querySelector("[role=status]")) seen.push("loading"); });
    observer.observe(view.container, { childList: true, subtree: true });
    await act(async () => mock.timers.tick(60000));
    await flush();
    observer.disconnect();
    assert.deepEqual(seen, [], "no loading state between the members and Control Panel's roster");
    assert.deepEqual(text(view.container, ".el-today-head p"), ["1 of 2 checked in"]);
    assert.deepEqual(groups(view.container), [["Checked in · 1", "Ana Ruiz (you)"], ["Not yet · 1", "Dee Park"]]);
    assert.equal(flaky.count, 2);
    await view.unmount();
  } finally {
    mock.timers.reset();
  }
});

test("Control Panel failing: the command runs once at first and once a minute, as before", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const failing = command(async () => { throw new Error("exit 1"); });
    const { view } = await panel({ status: "ready", scope: MANAGED_SCOPE, session: managedSession() }, { host: failing });
    assert.equal(failing.count, 1);
    for (let minute = 1; minute <= 3; minute++) {
      await act(async () => mock.timers.tick(60000));
      await flush();
      assert.equal(failing.count, 1 + minute);
    }
    await view.unmount();
    await act(async () => mock.timers.tick(60000 * 2));
    assert.equal(failing.count, 4, "none after the panel closes");
  } finally {
    mock.timers.reset();
  }
});

test("Control Panel unavailable and the members unavailable too: Roster unavailable", async () => {
  const unread = makeSession({ read: async () => { throw new Error("offline"); } });
  const failedRead = await panel({ status: "ready", scope: MANAGED_SCOPE, session: unread }, { host: command(async () => null) });
  assert.equal(present(failedRead.view.container.querySelector("[role=status]")).textContent, "Roster unavailable");
  assert.equal(failedRead.view.container.querySelector(".el-today-head"), null);
  await failedRead.view.unmount();
  const noMembers = makeSession({ read: async () => MIXED });
  const listed = { channels: [{ id: DAILY, name: "team-daily", viewerMembership: { joined: true } }] };
  noMembers.channels.list = () => listed;
  const empty = await panel({ status: "ready", scope: MANAGED_SCOPE, session: noMembers }, { host: command(async () => null) });
  assert.equal(present(empty.view.container.querySelector("[role=status]")).textContent, "Roster unavailable");
  await empty.view.unmount();
  const run = activate({ connection: { status: "ready", scope: MANAGED_SCOPE, session: makeSession({ read: async () => { throw new Error("offline"); } }) }, host: command(async () => null) });
  const view = await render(h(run.pages.daily.component));
  await flush();
  assert.equal(present(view.container.querySelector(".el-roster [role=status]")).textContent, "Roster unavailable");
  await view.unmount();
});

test("Today panel styles: a red blocker mark (Buzz's danger text), and at the pane's narrowest the name truncates before the times", () => {
  activate({ connection: { status: "ready", scope: SCOPE, session: makeSession() } });
  const css = [...document.head.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  const rule = (selector: string) => present(css.split("\n").find((line) => line.startsWith(selector + " {")));
  assert.match(rule(".el-today-blocker"), /color: var\(--text-danger, #a9252c\)/);
  assert.match(rule(".el-today-name"), /min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;/);
  assert.match(rule(".el-today-time"), /flex: none; max-width: 60%;/);
  assert.match(rule(".el-today-time time"), /white-space: nowrap;/);
});

// ---- One "checked in today" for the composer, the panel and the page (src/own-posts.ts) -------------------------
/** The channel's composer and the Today panel of one activation, the session's posts failing or answering with ids. */
async function composerAndPanel({ fail = false, read = async (): Promise<readonly Post[]> => [] } = {}) {
  localStorage.setItem("enrichlayer.standups.reminders", JSON.stringify({ enabled: false }));
  const session = makeSession({ read });
  let sends = 0;
  session.messages = { send: () => { if (fail) throw new Error("offline"); return "e-sent-" + ++sends; } };
  const run = activate({ connection: { status: "ready", scope: SCOPE, session } });
  const form = await render(h(present(run.contributions["daily-form"]).component, { session, scope: SCOPE, channelId: DAILY }));
  const side = await render(h(present(run.registered.today).component, { target: TARGET, close() {}, context: { channelId: DAILY } }));
  await flush();
  const actions = () => [...form.container.querySelectorAll(".el-daily-tools > button")].map((b) => [present(b.querySelector("strong")).textContent, b.className]);
  async function post(checkout: boolean) {
    await click(form.container.querySelectorAll(".el-daily-tools > button")[checkout ? 1 : 0]);
    const [today, , blockers] = [...form.container.querySelectorAll("textarea")];
    const setValue = (element: HTMLTextAreaElement | undefined, value: string) => {
      present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")).set).call(element, value);
      present(element).dispatchEvent(new window.Event("input", { bubbles: true }));
    };
    await act(async () => setValue(today, checkout ? "Shipped the roster" : "Ship the roster"));
    await act(async () => setValue(blockers, "None"));
    await click([...form.container.querySelectorAll("footer button")].at(-1));
    await flush();
  }
  return { run, session, form, side, actions, post, unmount: async () => { await form.unmount(); await side.unmount(); } };
}
const CHECK_IN = ["Check in", "el-action el-primary"], CHECK_OUT = ["Check out", "el-action"];
const UPDATE = ["Update standup", "el-action"], CHECK_OUT_NOW = ["Check out", "el-action el-primary"];

test("a delivered check-in shows at once in the channel's composer and the Today panel, before the roster reads it", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const views = await composerAndPanel();
    assert.deepEqual(views.actions().slice(0, 2), [CHECK_IN, CHECK_OUT]);
    await views.post(false);
    assert.deepEqual(views.actions().slice(0, 2), [UPDATE, CHECK_OUT_NOW]);
    assert.deepEqual(groups(views.side.container)[0], ["Checked in · 1", "Ana Ruiz (you)"]);
    assert.equal(present(views.side.container.querySelector("a.el-today-row")).getAttribute("href"), "buzz://message/?channel=chan-daily&id=e-sent-1");
    // The next minute's read is still behind (no posts yet): nothing flips back.
    await act(async () => mock.timers.tick(60000));
    await flush();
    assert.deepEqual(views.actions().slice(0, 2), [UPDATE, CHECK_OUT_NOW]);
    assert.deepEqual(groups(views.side.container)[0], ["Checked in · 1", "Ana Ruiz (you)"]);
    // A delivered check-out shows its time in the panel at once.
    await views.post(true);
    assert.match(present(views.side.container.querySelector("a.el-today-row .el-today-time")).textContent, / · Out /);
    await views.unmount();
  } finally {
    mock.timers.reset();
  }
});

test("a failed post changes nothing, and a check-in from yesterday is not today's", async () => {
  const failing = await composerAndPanel({ fail: true });
  await failing.post(false);
  assert.equal(present(failing.form.container.querySelector("[role=alert]")).textContent, "Couldn’t confirm delivery. Check the channel before retrying.");
  assert.deepEqual(failing.actions().slice(0, 2), [CHECK_IN, CHECK_OUT]);
  assert.deepEqual(groups(failing.side.container).map((g) => g[0]), ["Not yet · 3"]);
  await failing.unmount();
  const views = await composerAndPanel();
  await views.post(false);
  assert.deepEqual(views.actions().slice(0, 2), [UPDATE, CHECK_OUT_NOW]);
  await views.unmount();
  // The next day, the same composer's check-in is yesterday's.
  clockMs = FIXED + 24 * 3600 * 1000;
  try {
    const fresh = await render(h(views.run.contributions["daily-form"].component, { session: views.session, scope: SCOPE, channelId: DAILY }));
    assert.equal(present(fresh.container.querySelector(".el-daily-tools > button strong")).textContent, "Check in");
    await fresh.unmount();
  } finally {
    clockMs = FIXED;
  }
});

test("the composer reads the roster's word: a check-in the panel's read found shows as Update standup", async () => {
  const views = await composerAndPanel({ read: async () => [post("e-ana", VIEWER, standup(), 20)] });
  assert.deepEqual(views.actions().slice(0, 2), [UPDATE, CHECK_OUT_NOW]);
  await views.unmount();
});

test("Today panel: people who checked out move from Checked in to their own group, by check-out time", async () => {
  const events = [
    post("e-ana", VIEWER, standup(), 120),
    post("e-bo", "pk-bo", standup(), 100),
    post("e-cy", "pk-cy", standup(), 90),
    post("e-cy-out", "pk-cy", "**Checked out**\n\n**Today**\nWrote the docs\n\n**Blockers**\nNone", 20),
    post("e-ana-out", VIEWER, "**Checked out**", 10),
  ];
  const { view } = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => events }) });
  assert.equal(present(view.container.querySelector(".el-today-head p")).textContent, "3 of 3 checked in · 2 checked out");
  assert.deepEqual(groups(view.container), [["Checked in · 1", "Bo Lind"], ["Checked out · 2", "Cy Moss", "Ana Ruiz (you)"]]);
  await view.unmount();
});
