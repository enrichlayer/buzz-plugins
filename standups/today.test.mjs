// The composer's Today action and the Today panel (src/today-panel.ts), driven through the built plugin.js with a fake
// Buzz host: the action opens the panel beside the standups channel or falls back to the Standups page, and the panel
// draws the page's roster (src/roster.ts) as Checked in and Not yet, each checked-in row revealing that standup.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

// One fixed clock (2026-12-05 15:30 UTC) for every "now" the roster reads; posts are within the hour before it, so
// they fall on the same day in UTC, America/Los_Angeles and Asia/Bangkok.
const RealDate = Date;
const FIXED = RealDate.UTC(2026, 11, 5, 15, 30, 0);
const NOW = FIXED / 1000;
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [FIXED])); }
  static now() { return FIXED; }
};

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.js");

const DAILY = "chan-daily";
const TARGET = "enrichlayer.standups:today";
const VIEWER = "a".repeat(64);
const ORIGIN = "https://community.test";
const SCOPE = ORIGIN + ":" + VIEWER;
const MANAGED_ORIGIN = "https://verticalint.communities.buzz.xyz";
const PAGE = { version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" };
const nothing = () => () => {};
const mounted = new Set();
const disposers = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

/** A standup post (or any post) by pubkey, minutes before now. */
const post = (id, pubkey, content, minutesAgo) => ({ id, pubkey, kind: 9, created_at: NOW - minutesAgo * 60, content, tags: [["h", DAILY]] });
const standup = (blockers = "None") => "**Today**\nShip the roster\n\n**Blockers**\n" + blockers;

/** A ready session in a community, with one standups channel (team-daily) and these members, profiles and posts. */
function makeSession({ members = [VIEWER, "pk-bo", "pk-cy"], names = { [VIEWER]: "Ana Ruiz", "pk-bo": "Bo Lind", "pk-cy": "Cy Moss" }, read = async () => [], viewer = VIEWER } = {}) {
  const profiles = new Map(Object.entries(names).map(([key, name]) => [key, { name }]));
  const channels = { channels: [{ id: DAILY, name: "team-daily", members, viewerMembership: { joined: true } }] };
  return {
    viewer,
    channels: { list: () => channels, subscribeList: nothing, ensureList() {} },
    profiles: { subscribe: nothing, snapshot: () => profiles, ensure: () => Promise.resolve() },
    read,
  };
}

/** Activates the plugin; returns its registrations and what it asked of navigation and panels. */
function activate({ connection, panels = "default", host = {}, navigation } = {}) {
  const cleanups = [];
  const contributions = {};
  const pages = {};
  const registered = {};
  const opened = [];
  const requests = [];
  const register = (c) => { contributions[c.id] = c; };
  const ctx = {
    react: React,
    effect: (fn) => cleanups.push(fn()),
    conversation: { registerMessage: register, registerAccessory: register, ui: { Workspace: () => null } },
    pages: { register: (p) => { pages[p.id] = p; } },
    relay: connection && { subscribe: nothing, snapshot: () => connection },
    navigation: navigation ?? { open: async (target) => { opened.push(target); return { status: "opened" }; } },
    host,
  };
  if (panels === "default") ctx.panels = { register: (p) => { registered[p.id] = p; }, requestOpen: (request) => { requests.push(request); return true; } };
  else if (panels) ctx.panels = { ...panels, register: panels.register ?? ((p) => { registered[p.id] = p; }) };
  plugin.apply(ctx);
  disposers.push(() => cleanups.reverse().forEach((fn) => fn?.()));
  return { contributions, pages, registered, opened, requests, ctx };
}

async function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
const click = (el, init = {}) => act(async () => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init })));

/** The panel drawn for a connection, once its reads settle. */
async function panel(connection, options = {}) {
  const run = activate({ connection, ...options });
  const view = await render(h(run.registered.today.component, { target: TARGET, close() {}, context: { channelId: DAILY } }));
  await flush();
  return { ...run, view };
}
const text = (root, selector) => [...root.querySelectorAll(selector)].map((el) => el.textContent);
/** Each group's heading and its rows' names. */
const groups = (root) => [...root.querySelectorAll("section")].map((section) =>
  [section.querySelector("h3").textContent, ...text(section, ".el-today-name")]);

const MIXED = [
  post("e-bo", "pk-bo", standup("Waiting on review"), 50),
  post("e-ana", VIEWER, standup(), 20),
  post("e-ana-out", VIEWER, "**Checked out**", 5),
];

test("inject declares panels, which Buzz provides from 1.0.11 on (src/app/services.ts:133 constructs PanelsService)", () => {
  assert.deepEqual(plugin.inject, ["react", "conversation", "pages", "relay", "navigation", "host", "panels"]);
});

test("Today action: opens the Today panel beside the standups channel", async () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession() };
  const run = activate({ connection });
  const view = await render(h(run.contributions["daily-form"].component, { session: connection.session, scope: SCOPE, channelId: DAILY }));
  const today = [...view.container.querySelectorAll(".el-daily-tools > button")].at(-1);
  assert.equal(today.querySelector("strong").textContent, "Today");
  assert.equal(today.querySelector("small").textContent, "See who has checked in");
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
    await click([...view.container.querySelectorAll(".el-daily-tools > button")].at(-1));
    assert.deepEqual(run.opened, [PAGE], name);
    await view.unmount();
  }
});

test("Today panel: registered once as a kept, addressable panel for its own target, only where Buzz has panels and a relay", () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession() };
  const { registered } = activate({ connection });
  const today = registered.today;
  assert.deepEqual(Object.keys(today).sort(), ["addressable", "component", "id", "keepOpen", "matches", "title"]);
  assert.deepEqual([today.id, today.title, today.keepOpen, today.addressable], ["today", "Standups", true, true]);
  assert.equal(today.matches(TARGET), true);
  assert.equal(today.matches("enrichlayer.standups:other"), false);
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
  assert.equal(loading.view.container.querySelector("[role=status]").textContent, "Loading posts…");
  const failed = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => { throw new Error("offline"); } }) });
  assert.equal(failed.view.container.querySelector("[role=status]").textContent, "Roster unavailable");
  for (const run of [disconnected, noScope, none, loading, failed]) await run.view.unmount();
});

test("Today panel: a mixed member roster, checked in by time and not yet by name, with check-out, blocker and you", async () => {
  const { view } = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) });
  const root = view.container;
  assert.equal(root.querySelector("h2").textContent, new RealDate(FIXED).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }));
  assert.equal(root.querySelector(".el-today-head p").textContent, "2 of 3 checked in");
  assert.deepEqual(groups(root), [["Checked in · 2", "Bo Lind", "Ana Ruiz (you)"], ["Not yet · 1", "Cy Moss"]]);
  const [bo, ana] = root.querySelectorAll("a.el-today-row");
  assert.deepEqual([...bo.querySelectorAll("time")].map((t) => t.dateTime), [new RealDate((NOW - 50 * 60) * 1000).toISOString()]);
  assert.deepEqual([...ana.querySelectorAll("time")].map((t) => t.dateTime),
    [new RealDate((NOW - 20 * 60) * 1000).toISOString(), new RealDate((NOW - 5 * 60) * 1000).toISOString()]);
  assert.match(ana.querySelector(".el-today-time").textContent, / · Out /);
  const marker = bo.querySelector(".el-today-blocker");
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
  assert.equal(everyone.view.container.querySelector(".el-today-head p").textContent, "3 of 3 checked in");
  assert.deepEqual(groups(everyone.view.container).map((g) => g[0]), ["Checked in · 3"]);
  const nobody = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => [] }) });
  assert.equal(nobody.view.container.querySelector(".el-today-head p").textContent, "0 of 3 checked in");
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
  assert.equal(loading.view.container.querySelector("[role=status]").textContent, "Loading Control Panel…");
  const failed = await panel({ status: "ready", scope, session: makeSession() }, { host: { runCommand: async () => { throw new Error("no access"); } } });
  assert.equal(failed.view.container.querySelector("[role=status]").textContent, "Control Panel requirements unavailable. Posting is still enabled.");
  const { view } = await panel({ status: "ready", scope, session: makeSession({ read: async () => [post("e-ana", VIEWER, standup(), 40)] }) },
    { host: { runCommand: async () => JSON.stringify(roster) } });
  const root = view.container;
  assert.equal(root.querySelector("h2").textContent, "Saturday, December 5 (UTC)");
  assert.deepEqual(groups(root), [["Checked in · 2", "Bo Lind", "Ana Ruiz (you)"], ["Not yet · 1", "Cy Moss"]]);
  const [bo, ana] = root.querySelectorAll("section[aria-label=\"Checked in\"] li > *");
  assert.equal(bo.tagName, "DIV", "a check-in with no standup in the channel opens nothing");
  assert.equal(bo.querySelector(".el-today-blocker").getAttribute("aria-label"), "Blocker: Needs access");
  assert.equal(ana.tagName, "A");
  assert.equal(ana.getAttribute("href"), "buzz://message/?channel=chan-daily&id=e-ana");
  for (const run of [loading, failed]) await run.view.unmount();
  await view.unmount();
});

test("Today panel: a checked-in row reveals that standup in the channel and keeps the panel beside it", async () => {
  const run = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) });
  const [bo] = run.view.container.querySelectorAll("a.el-today-row");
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

test("Today panel: a failed open says so in the panel", async () => {
  const failures = {
    "Buzz reports failure": async () => ({ status: "failed", reason: "not-found" }),
    "navigation throws": async () => { throw new Error("gone"); },
  };
  for (const [name, open] of Object.entries(failures)) {
    const run = await panel({ status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) }, { navigation: { open } });
    await click(run.view.container.querySelector("a.el-today-row"));
    await flush();
    assert.equal(run.view.container.querySelector("[role=alert]").textContent, "Couldn’t open Bo Lind’s standup. Find it in the channel.", name);
    await run.view.unmount();
  }
  // The session the panel drew is no longer the connected one.
  const connection = { status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) };
  const run = await panel(connection);
  connection.session = makeSession();
  await click(run.view.container.querySelector("a.el-today-row"));
  await flush();
  assert.match(run.view.container.querySelector("[role=alert]").textContent, /^Couldn’t open Bo Lind’s standup/);
  assert.deepEqual(run.opened, []);
  await run.view.unmount();
});

test("the Standups page and the Today panel show the same people from the same data", async () => {
  const connection = { status: "ready", scope: SCOPE, session: makeSession({ read: async () => MIXED }) };
  const run = activate({ connection });
  const page = await render(h(run.pages.daily.component));
  await flush();
  await click([...page.container.querySelectorAll(".el-summary button")].at(-1));
  const pageRows = [...page.container.querySelectorAll(".el-roster article")].map((row) =>
    [row.querySelector("strong").textContent, row.dataset.elState === "missing" ? "not yet" : "in"]);
  const side = await render(h(run.registered.today.component, { target: TARGET, close() {}, context: { channelId: DAILY } }));
  await flush();
  const panelRows = [...side.container.querySelectorAll("section")].flatMap((section) =>
    text(section, ".el-today-name").map((name) => [name, section.getAttribute("aria-label") === "Not yet" ? "not yet" : "in"]));
  assert.deepEqual(panelRows.sort(), pageRows.sort());
  assert.equal(pageRows.length, 3);
  assert.match(page.container.querySelector(".el-summary strong").textContent, /^2 \/ 3 checked in$/);
  assert.equal(side.container.querySelector(".el-today-head p").textContent, "2 of 3 checked in");
  await page.unmount();
  await side.unmount();
});
