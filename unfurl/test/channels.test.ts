// Quiet channels (src/quiet.ts, src/settings-card.ts): no link preview cards while the conversation a window shows is
// a channel the person made quiet, or, where they have not chosen, one EL Hub's team default names. The fake Buzz below
// gives what Buzz 1.0.11 and 1.0.12-preview.5 give: ctx.navigation (snapshot().entry.target, kind "conversation" with
// channelId and scope { communityOrigin, viewer }), ctx.relay (snapshot() with scope `origin:viewer` and the session's
// channel list), ctx.settingsCards and Buzz's Switch through ctx.reflect.get("ui").
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  apply, MAX_QUIET_CHOICES, MAX_QUIET_COMMUNITIES, QUIET_STORE_KEY, readQuietChoices, readTeamQuietChannels,
  TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_KEY,
} from "./plugin.ts";
import { host, present, type Renderer } from "./fakes.ts";

/** The Settings card el-unfurl registers, as the test reads it. */
type SettingsCard = { id: string; title: string; group?: string; component: React.ComponentType<{ active: () => boolean }> };

const h = React.createElement;
const SCOPE = { communityOrigin: "wss://community.test", viewer: "npub1viewer" };
const PARTITION = "wss://community.test:npub1viewer";
const NEWS = "https://news.example.org/2026/12/05/story";
const POST = "https://x.com/jack/status/20";
const CHANNELS = [
  { id: "c-general", name: "general" },
  { id: "c-daily", name: "team-daily" },
  { id: "c-random", name: "random" },
  { id: "c-dm", name: "dm", channelType: "dm" },
  { id: "c-left", name: "left", viewerMembership: { pubkey: "npub1viewer", joined: false } },
];

/** Buzz's Switch as the fake ui gives it: a button with role switch, as Buzz's own is for assistive technology. */
function Switch({ id, checked, onCheckedChange, "aria-label": label }: { id?: string; checked?: boolean; onCheckedChange?: (checked: boolean) => void; "aria-label"?: string }) {
  return h("button", { type: "button", role: "switch", id, "aria-label": label, "aria-checked": String(Boolean(checked)),
    onClick: () => onCheckedChange?.(!checked) });
}

/** Activates el-unfurl on a fake Buzz showing `channelId`; `defaults` is EL Hub's stored value, `choices` the person's. */
function harness(t: TestContext, { channelId = "c-general", defaults, choices, relayScope = PARTITION, settings = true, unreadable }: { channelId?: string; defaults?: unknown; choices?: unknown[]; relayScope?: string; settings?: boolean; unreadable?: string } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  // `unreadable`: a key whose read throws, as storage another plugin wrote may.
  const storage = unreadable === undefined ? window.localStorage : {
    getItem: (key: string) => { if (key === unreadable) throw new Error("unreadable"); return window.localStorage.getItem(key); },
    setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
    removeItem: (key: string) => window.localStorage.removeItem(key),
  };
  Object.assign(globalThis, { window, document: window.document, localStorage: storage, IS_REACT_ACT_ENVIRONMENT: true });
  if (defaults !== undefined) localStorage.setItem(TEAM_DEFAULTS_KEY, typeof defaults === "string" ? defaults : JSON.stringify(defaults));
  if (choices) localStorage.setItem(QUIET_STORE_KEY, JSON.stringify({ v: 1, scopes: [[PARTITION, choices]] }));
  const reads: string[] = [];
  const requests: string[] = [];
  const listeners = { navigation: new Set<() => void>(), relay: new Set<() => void>(), list: new Set<() => void>() };
  let target: object = { version: 1, kind: "conversation", scope: SCOPE, channelId };
  const session = { channels: {
    list: () => ({ status: "ready", channels: CHANNELS }),
    subscribeList: (listener: () => void) => { listeners.list.add(listener); return () => listeners.list.delete(listener); },
    ensureList() {},
  } };
  const renderers: Record<string, Renderer> = {};
  const cards: SettingsCard[] = [];
  const ctx = {
    react: React,
    host: {
      async request(input: { url: string }) { requests.push(input.url); return { status: 404, body: "" }; },
      async readPage(url: string) { reads.push(url); return { status: 200, preview: { title: "Council approves a tram line" } }; },
    },
    conversation: { registerLinkPreview(value: Renderer) { renderers[value.id] = value; } },
    navigation: {
      snapshot: () => ({ entry: { id: "e1", target } }),
      subscribe: (listener: () => void) => { listeners.navigation.add(listener); return () => listeners.navigation.delete(listener); },
    },
    relay: {
      snapshot: () => ({ status: "ready", scope: relayScope, origin: SCOPE.communityOrigin, viewer: SCOPE.viewer, session }),
      subscribe: (listener: () => void) => { listeners.relay.add(listener); return () => listeners.relay.delete(listener); },
    },
    ...(settings ? { settingsCards: { register: (card: SettingsCard) => { cards.push(card); } } } : {}),
    reflect: { get: (name: string) => (name === "ui" && settings ? { Switch } : undefined) },
  };
  apply(host(ctx));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const render = (element: React.ReactNode) => React.act(async () => root.render(element));
  const settle = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  /** Shows another place in this window, as Buzz's navigation does, and tells its listeners. */
  const show = (next: object) => React.act(async () => {
    target = next;
    for (const listener of [...listeners.navigation]) listener();
  });
  const page = (url = NEWS) => h(renderers.pages.component, { url, open: () => false });
  const post = (url = POST) => h(renderers.twitter.component, { url, open: () => false });
  return { reads, requests, render, settle, show, page, post, cards, listeners, window };
}

const channel = (channelId: string) => ({ version: 1, kind: "conversation", scope: SCOPE, channelId });
const card = () => document.querySelector<HTMLElement>("a.el-unfurl-card");

test("nothing changes until someone chooses: no choice and no team default, cards show and read as before", async (t) => {
  const { render, settle, page, reads } = harness(t);
  await render(page());
  await settle();
  assert.ok(card());
  assert.deepEqual(reads, [NEWS]);
});

test("a channel the person made quiet has no cards from the first frame, and nothing is fetched for them", async (t) => {
  const { render, settle, page, post, reads, requests } = harness(t, { choices: [["c-general", true]] });
  await render(h("div", null, page(), post()));
  assert.equal(present(document.querySelector<HTMLElement>("main")).innerHTML, "<div></div>", "no card, not even a placeholder, in the first frame");
  await settle();
  assert.equal(card(), null);
  assert.deepEqual([reads, requests], [[], []]);
});

test("moving to another channel shows its cards at once, and back to the quiet one hides them", async (t) => {
  const { render, settle, show, page, reads } = harness(t, { choices: [["c-general", true]] });
  await render(page());
  assert.equal(card(), null);
  await show(channel("c-random"));
  await settle();
  assert.ok(card());
  await show(channel("c-general"));
  assert.equal(card(), null);
  await show({ version: 1, kind: "plugin", pluginId: "enrichlayer.standups" });
  assert.ok(card(), "a plugin's page is not a channel: cards show there");
  assert.deepEqual(reads, [NEWS]);
});

test("the team default makes team-daily quiet where the person has not chosen", async (t) => {
  const { render, show, page, settle } = harness(t, { channelId: "c-daily", defaults: { enrich: { share: true }, unfurl: { quietChannels: ["team-daily"] } } });
  await render(page());
  await settle();
  assert.equal(card(), null);
  await show(channel("c-general"));
  await settle();
  assert.ok(card());
});

test("the person's choice wins over the team default both ways", async (t) => {
  const defaults = { unfurl: { quietChannels: ["team-daily"] } };
  await t.test("previews back on in team-daily", async (t) => {
    const { render, settle, page } = harness(t, { channelId: "c-daily", defaults, choices: [["c-daily", false]] });
    await render(page());
    await settle();
    assert.ok(card());
  });
  await t.test("quiet in a channel the default does not name", async (t) => {
    const { render, settle, page } = harness(t, { channelId: "c-random", defaults, choices: [["c-random", true]] });
    await render(page());
    await settle();
    assert.equal(card(), null);
  });
});

test("malformed team defaults are ignored: cards show", async (t) => {
  const malformed = ["not json", "null", "[]", JSON.stringify({ unfurl: null }), JSON.stringify({ unfurl: ["team-daily"] }),
    JSON.stringify({ unfurl: { quietChannels: "team-daily" } }), JSON.stringify({ unfurl: { quietChannels: [7, null, {}] } })];
  for (const defaults of malformed) {
    await t.test(defaults, async (t) => {
      const { render, settle, page } = harness(t, { channelId: "c-daily", defaults });
      assert.deepEqual(readTeamQuietChannels(localStorage), []);
      await render(page());
      await settle();
      assert.ok(card());
    });
  }
});

test("a change to the team default or to a choice in another window applies without a reload", async (t) => {
  const { render, settle, page, window } = harness(t, { channelId: "c-daily" });
  await render(page());
  await settle();
  assert.ok(card());
  // EL Hub in this window: it writes the key, then dispatches its event.
  await React.act(async () => {
    localStorage.setItem(TEAM_DEFAULTS_KEY, JSON.stringify({ unfurl: { quietChannels: ["team-daily"] } }));
    window.dispatchEvent(new window.CustomEvent(TEAM_DEFAULTS_EVENT));
  });
  assert.equal(card(), null);
  // Another window turns previews back on: this one hears it through `storage`.
  await React.act(async () => {
    localStorage.setItem(QUIET_STORE_KEY, JSON.stringify({ v: 1, scopes: [[PARTITION, [["c-daily", false]]]] }));
    window.dispatchEvent(new window.StorageEvent("storage", { key: QUIET_STORE_KEY }));
  });
  await settle();
  assert.ok(card());
});

test("the team default needs the channel's name from the relay of the same community", async (t) => {
  const { render, settle, page } = harness(t, { channelId: "c-daily", defaults: { unfurl: { quietChannels: ["team-daily"] } },
    relayScope: "wss://other.test:npub1viewer" });
  await render(page());
  await settle();
  assert.ok(card());
});

test("Settings lists the person's channels with Buzz's switch; switching applies at once and is stored", async (t) => {
  const { render, settle, cards } = harness(t, { channelId: "c-daily", defaults: { unfurl: { quietChannels: ["team-daily"] } } });
  assert.deepEqual(cards.map((entry) => [entry.id, entry.title, entry.group]), [["quiet-channels", "el-unfurl link previews", undefined]]);
  const Settings = cards[0].component;
  await render(h("div", null, h(Settings, { active: () => true }), h("section", { id: "cards" })));
  const rows = () => [...document.querySelectorAll(".el-unfurl-settings-row")].map((row) => [
    present(row.querySelector<HTMLElement>(".el-unfurl-settings-name")).textContent,
    row.querySelector(".el-unfurl-settings-hint")?.textContent ?? null,
    present(row.querySelector<HTMLElement>("[role=switch]")).getAttribute("aria-checked"),
  ]);
  // Channels and forums the person is in, by name; not DMs or channels they left.
  assert.deepEqual(rows(), [["general", null, "false"], ["random", null, "false"], ["team-daily", "Quiet by team default", "true"]]);
  assert.match(present(document.querySelector<HTMLElement>(".el-unfurl-settings-intro")).textContent, /channel you have open/);
  const name = present(document.querySelector<HTMLLabelElement>("label.el-unfurl-settings-name"));
  assert.equal(present(document.getElementById(name.htmlFor)).getAttribute("role"), "switch", "the name labels its switch");
  await React.act(async () => present(document.querySelector<HTMLElement>("[aria-label='No link previews in team-daily']")).click());
  await React.act(async () => present(document.querySelector<HTMLElement>("[aria-label='No link previews in general']")).click());
  assert.deepEqual(rows(), [["general", null, "true"], ["random", null, "false"], ["team-daily", "Team default: no previews", "false"]]);
  assert.deepEqual(JSON.parse(present(localStorage.getItem(QUIET_STORE_KEY))), { v: 1, scopes: [[PARTITION, [["c-daily", false], ["c-general", true]]]] });
  await settle();
});

test("a Buzz without Settings cards or Buzz's switch registers no card; the team default still applies", async (t) => {
  const { cards, render, settle, page } = harness(t, { settings: false, channelId: "c-daily", defaults: { unfurl: { quietChannels: ["team-daily"] } } });
  assert.deepEqual(cards, []);
  await render(page());
  await settle();
  assert.equal(card(), null);
});

test("stored choices are checked and capped: at most 200 channels per community and 20 communities", () => {
  const storage = new Map<string, string>();
  const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) };
  const many = Array.from({ length: MAX_QUIET_CHOICES + 50 }, (_, i) => ["c" + i, i % 2 === 0]);
  const communities = Array.from({ length: MAX_QUIET_COMMUNITIES + 5 }, (_, i) => ["wss://c" + i + ".test:npub1", [["x", true]]]);
  storage.set(QUIET_STORE_KEY, JSON.stringify({ v: 1, scopes: [...communities, [PARTITION, [...many, ["bad", "yes"], [7, true], "junk"]]] }));
  const choices = readQuietChoices(local);
  assert.equal(choices.size, MAX_QUIET_COMMUNITIES);
  assert.equal(present(choices.get(PARTITION)).size, MAX_QUIET_CHOICES);
  assert.equal(present(choices.get(PARTITION)).get("c249"), false);
  assert.equal(present(choices.get(PARTITION)).has("bad"), false);
  for (const value of ["", "{", JSON.stringify({ v: 2, scopes: [] }), JSON.stringify([1])]) {
    storage.set(QUIET_STORE_KEY, value);
    assert.equal(readQuietChoices(local).size, 0, value);
  }
});

test("without EL Hub (no team defaults), team-daily has its cards; everything else works as before", async (t) => {
  const { render, settle, page, cards } = harness(t, { channelId: "c-daily" });
  await render(h("div", null, page(), h(present(cards[0]).component, { active: () => true })));
  await settle();
  assert.ok(card(), "no default: the card shows");
  assert.equal(document.querySelector(".el-unfurl-settings-hint"), null, "no channel is quiet by team default");
  await React.act(async () => present(document.querySelector<HTMLElement>("[aria-label='No link previews in team-daily']")).click());
  assert.equal(card(), null, "the person's own choice still works");
});

test("EL Hub's value unreadable or its event odd: no default, no error, cards show", async (t) => {
  const { render, settle, page, window } = harness(t, { channelId: "c-daily", defaults: { unfurl: { quietChannels: ["team-daily"] } },
    unreadable: TEAM_DEFAULTS_KEY });
  await render(page());
  await settle();
  assert.ok(card());
  await React.act(async () => { window.dispatchEvent(new window.CustomEvent(TEAM_DEFAULTS_EVENT, { detail: "junk" })); });
  assert.ok(card());
});
