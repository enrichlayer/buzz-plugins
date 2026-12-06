import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import {
  apply, KEY_STORAGE, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, TEAM_DEFAULTS_STORAGE, TEAM_DEFAULTS_EVENT, SKIP_SITES_STORAGE, SKIP_SITES_MAX, SKIP_SITE_DEFAULTS,
  siteMatches, parseSiteInput, readSkipChoice, skipSiteList, isSkippedSite, offeredLinkKey, choiceWithSite, choiceWithoutSite, choiceWithSiteOn, readTeamDefaults,
} from "./plugin.ts";
import { detailsElement, host, htmlElement, parsed, present } from "./support.ts";
import type { PersonProfile } from "../src/types.ts";
import type { HostRequest } from "@buzz/author";
import type { KeyValueStorage } from "../src/standard/storage.ts";
import type { SkipChoice } from "../src/skip-sites.ts";
import type { Accessory, LinkRenderer, RegisteredPage, RegisteredPanel } from "./support.ts";
{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
Reflect.deleteProperty(globalThis, "window");
Reflect.deleteProperty(globalThis, "document");
const h = React.createElement;
// a fixture recorded from the API: a person's profile
// a fixture recorded from the API: a PersonProfile
const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8")) as PersonProfile;
const ME = "a".repeat(64);
/** How a test sets up the fake Buzz: link renderers or not, the place Buzz shows, how the host answers, the viewer's email. */
type FakeOptions = Readonly<{ registerLink?: boolean; shown?: Readonly<{ kind: string; channelId?: string }>; respond?: (req: HostRequest) => unknown; ownEmail?: string }>;
type Filter = Readonly<{ kinds?: readonly number[] }>;
function fakeBuzz({ registerLink = true, shown = { kind: "conversation", channelId: "chan-9" }, respond = () => ({ status: 200, body: JSON.stringify(fixture) }), ownEmail = "me@mine.example" }: FakeOptions = {}) {
  const registered: { panels: RegisteredPanel[]; accessories: Accessory[]; links: LinkRenderer[] } = { panels: [], accessories: [], links: [] };
  const requests: HostRequest[] = [];
  const opened: object[] = [];
  const navigated: object[] = [];
  const profile = { kind: 0, pubkey: ME, created_at: 1, content: JSON.stringify({ email: ownEmail }) };
  const read = async (filters: readonly Filter[]) => (filters.some((filter) => filter.kinds?.includes(0)) ? [profile] : []);
  const session = { viewer: ME, outbox: { supports: () => false, send: async () => "ok" }, read, readRemote: read };
  const connection = { status: "ready", scope: "community:me", session };
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req: HostRequest) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: () => {}, addInstructions: () => {} },
    pages: { register: () => {} },
    panels: { register: (panel: RegisteredPanel) => registered.panels.push(panel), requestOpen: (request: object) => { opened.push(request); return true; }, useTabTitle: () => {} },
    conversation: {
      registerAccessory: (accessory: Accessory) => registered.accessories.push(accessory),
      ...(registerLink ? { registerLink: (renderer: LinkRenderer) => registered.links.push(renderer) } : {}),
    },
    navigation: {
      snapshot: () => ({ entry: { id: "e1", target: { version: 1, ...shown } } }),
      open: async (target: object) => { navigated.push(target); return { status: "opened" }; },
    },
  };
  apply(host(ctx));
  return { ctx, registered, requests, opened, navigated };
}

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div><div id=panel></div></body></html>", { url: "https://buzz.test/" });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "off");
  return { dom, restore() { for (const k of names) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

/** Draws one link as Buzz's MessageLink does: Buzz's anchor (href, the renderer's className, its own click) around the renderer's component. */
type Buzz = ReturnType<typeof fakeBuzz>;
async function renderLink(buzz: Buzz, dom: JSDOM, url: string, { interactive = true, written = "bare" } = {}) {
  const renderer = present(buzz.registered.links[0]);
  const hostClicks: string[] = [];
  const root = createRoot(present(dom.window.document.getElementById("root")));
  const Content = renderer.component;
  await act(async () => root.render(interactive
    ? h("a", { href: url, className: renderer.className, title: url, onClick: (event: Event) => hostClicks.push(event.type) }, h(Content, { url, written, messageId: "m1", interactive }))
    : h("span", { className: renderer.className }, h(Content, { url, written, messageId: "m1", interactive }))));
  return { root, doc: dom.window.document };
}
/** A plain storage for the pure functions. */
function memoryStorage(initial: Readonly<Record<string, string>> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => (data.has(k) ? data.get(k) ?? null : null), setItem: (k: string, v: unknown) => data.set(k, String(v)), removeItem: (k: string) => data.delete(k) };
}
const team = (enrich: object) => ({ [TEAM_DEFAULTS_STORAGE]: JSON.stringify({ enrich }) });
const BUILT_IN: string[] = [...SKIP_SITE_DEFAULTS];

test("skip sites: a site matches itself and its subdomains, never a longer name that ends with it", () => {
  assert.equal(siteMatches("youtube.com", "youtube.com"), true);
  assert.equal(siteMatches("music.youtube.com", "youtube.com"), true);
  assert.equal(siteMatches("grafana.acme.example", "acme.example"), true);
  assert.equal(siteMatches("notyoutube.com", "youtube.com"), false);
  assert.equal(siteMatches("youtube.com.evil.example", "youtube.com"), false);
  assert.equal(siteMatches("acme.example", "grafana.acme.example"), false, "a listed subdomain does not cover its parent");
  const sites = skipSiteList(memoryStorage());
  assert.equal(isSkippedSite("notyoutube.com", sites), false);
  assert.equal(isSkippedSite("m.youtube.com", sites), true);
  assert.equal(isSkippedSite(null, sites), false);
});

test("skip sites: what people paste is kept as its bare lower-case domain; anything else is refused in plain words", () => {
  for (const [input, domain] of [["https://www.Example.com/pricing?x=1", "example.com"], ["www.example.com", "example.com"], ["Example.com/", "example.com"],
    [" grafana.Acme.example ", "grafana.acme.example"], ["http://sub.example.co.uk", "sub.example.co.uk"]]) {
    assert.deepEqual(parseSiteInput(input), { domain }, input);
  }
  assert.deepEqual(parseSiteInput(""), { error: "Type a site, such as example.com." });
  for (const input of ["example", "two words.com", "jane@example.com", "ftp://example.com", "https://exa_mple.com", 42]) {
    assert.ok(parseSiteInput(input).error, String(input));
  }
  assert.equal(parseSiteInput("nonsense").error, "nonsense is not a website. Type a domain, such as example.com.");
});

test("skip sites: built-in sites apply with nothing set, Enrich Layer's own site among them; other companies are offered", () => {
  const sites = skipSiteList(memoryStorage());
  assert.deepEqual(sites.map((site) => site.domain), BUILT_IN);
  assert.ok(sites.every((site) => site.source === "built-in" && site.on));
  for (const site of ["enrichlayer.com", "youtube.com", "youtu.be", "x.com", "twitter.com", "t.co", "facebook.com", "fb.com", "instagram.com", "threads.net", "meta.com", "whatsapp.com"]) {
    assert.ok(BUILT_IN.includes(site), site);
  }
  assert.equal(offeredLinkKey("https://grafana.enrichlayer.com/d/abc", sites), null);
  assert.equal(offeredLinkKey("https://about.meta.com/", sites), null);
  assert.equal(offeredLinkKey("https://www.paradigm.xyz/", sites), "company:paradigm.xyz");
  assert.equal(offeredLinkKey("https://notyoutube.com/", sites), "company:notyoutube.com");
  assert.equal(offeredLinkKey("https://www.example.com/in/dana-whitfield-demo/", sites), "profile:dana-whitfield-demo", "profile links are not affected");
  assert.equal(offeredLinkKey("mailto:jane@acme.example", sites), null);
});

test("skip sites: the organization's sites (enrichlayer.team-defaults.v1 enrich.skipSites) are added; anything malformed is ignored", () => {
  const storage = memoryStorage(team({ share: true, skipSites: ["Acme.example", "https://www.beta.example/x", 3, null, "not a site", "acme.example", "youtube.com"] }));
  assert.deepEqual(readTeamDefaults(storage), { share: true, skipSites: ["Acme.example", "https://www.beta.example/x", "not a site", "acme.example", "youtube.com"] });
  const sites = skipSiteList(storage);
  assert.deepEqual(sites.slice(0, 3), [
    { domain: "acme.example", source: "organization", on: true },
    { domain: "beta.example", source: "organization", on: true },
    { domain: "youtube.com", source: "organization", on: true },
  ]);
  assert.equal(sites.filter((site) => site.domain === "youtube.com").length, 1, "each domain once");
  assert.equal(offeredLinkKey("https://grafana.acme.example/d/1", sites), null);
  for (const value of ["acme.example", { a: 1 }, 7, null]) {
    const malformed = memoryStorage(team({ askAgent: false, skipSites: value }));
    assert.deepEqual(readTeamDefaults(malformed), { askAgent: false }, JSON.stringify(value));
    assert.deepEqual(skipSiteList(malformed).map((site) => site.domain), BUILT_IN);
  }
  assert.deepEqual(skipSiteList(memoryStorage({ [TEAM_DEFAULTS_STORAGE]: "{" })).map((site) => site.domain), BUILT_IN);
  const many = Array.from({ length: SKIP_SITES_MAX + 5 }, (_, i) => `s${i}.example`);
  assert.equal(skipSiteList(memoryStorage(team({ skipSites: many }))).filter((site) => site.source === "organization").length, SKIP_SITES_MAX);
});

test("skip sites: a person adds and removes sites, and switches a built-in or organization site off (YouTube links then offer [Enrich])", () => {
  const storage = memoryStorage(team({ skipSites: ["acme.example"] }));
  const save = (choice: SkipChoice) => storage.setItem(SKIP_SITES_STORAGE, JSON.stringify(choice));
  let sites = skipSiteList(storage);
  let next = choiceWithSite(readSkipChoice(storage), sites, "https://www.Mine.example/");
  assert.deepEqual(next, { choice: { added: ["mine.example"], off: [] } });
  save(next.choice);
  sites = skipSiteList(storage);
  assert.deepEqual(sites[0], { domain: "mine.example", source: "you", on: true });
  assert.equal(offeredLinkKey("https://app.mine.example/", sites), null);
  assert.deepEqual(choiceWithSite(readSkipChoice(storage), sites, "mine.example"), { error: "mine.example is already on the list." });
  assert.deepEqual(choiceWithSite(readSkipChoice(storage), sites, "youtube.com"), { error: "youtube.com is already on the list." });
  assert.ok(choiceWithSite(readSkipChoice(storage), sites, "nope").error);
  // Switched off: the built-in YouTube and the organization's site are offered again.
  save(choiceWithSiteOn(choiceWithSiteOn(readSkipChoice(storage), "youtube.com", false), "acme.example", false));
  sites = skipSiteList(storage);
  assert.deepEqual(sites.filter((site) => !site.on).map((site) => [site.domain, site.source]), [["acme.example", "organization"], ["youtube.com", "built-in"]]);
  assert.equal(offeredLinkKey("https://www.youtube.com/watch?v=1", sites), "company:youtube.com", "a platform the person switched off is offered as a company");
  assert.equal(offeredLinkKey("https://grafana.acme.example/", sites), "company:grafana.acme.example");
  assert.equal(offeredLinkKey("https://youtu.be/1", sites), null, "youtu.be stays on");
  // Adding a switched-off site switches it back on; removing your own leaves the rest.
  next = choiceWithSite(readSkipChoice(storage), sites, "YouTube.com");
  assert.deepEqual(present(next.choice).off, ["acme.example"]);
  save(choiceWithoutSite(present(next.choice), "mine.example"));
  sites = skipSiteList(storage);
  assert.deepEqual(readSkipChoice(storage), { added: [], off: ["acme.example"] });
  assert.equal(offeredLinkKey("https://app.mine.example/", sites), "company:app.mine.example");
  assert.equal(offeredLinkKey("https://www.youtube.com/", sites), null);
  // A full list refuses another; stored junk is ignored.
  const full = { added: Array.from({ length: SKIP_SITES_MAX }, (_, i) => `s${i}.example`), off: [] };
  assert.equal(choiceWithSite(full, [], "one-more.example").error, `The list is full (${SKIP_SITES_MAX} sites). Remove one first.`);
  assert.deepEqual(readSkipChoice(memoryStorage({ [SKIP_SITES_STORAGE]: JSON.stringify({ added: ["ok.example", 5, "bad"], off: "youtube.com" }) })), { added: ["ok.example"], off: [] });
  assert.deepEqual(readSkipChoice(memoryStorage({ [SKIP_SITES_STORAGE]: "[" })), { added: [], off: [] });
});

test("skip sites: a link to a listed site gets no [Enrich] and no Enrich profile link-menu item; a profile link only when its own host is listed", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz();
    const [renderer] = buzz.registered.links;
    const panel = present(buzz.registered.panels[0]);
    assert.equal(present(panel.linkMenu).label, "Enrich profile");
    const offered = (url: string) => [renderer.matches(url), panel.matches(url)];
    assert.deepEqual(offered("https://grafana.enrichlayer.com/d/abc"), [false, false]);
    assert.deepEqual(offered("https://www.youtube.com/watch?v=1"), [false, false]);
    assert.deepEqual(offered("https://www.paradigm.xyz/"), [true, true]);
    assert.deepEqual(offered("https://www.example.com/in/dana-whitfield-demo/"), [true, true], "a profile link is offered");
    // The organization lists its own domain: applied at once, with no reload.
    dom.window.localStorage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { skipSites: ["paradigm.xyz"] } }));
    dom.window.dispatchEvent(new dom.window.Event(TEAM_DEFAULTS_EVENT));
    assert.deepEqual(offered("https://app.paradigm.xyz/x"), [false, false]);
    // A profile link is skipped only when its own host is listed.
    dom.window.localStorage.setItem(SKIP_SITES_STORAGE, JSON.stringify({ added: ["example.com"], off: [] }));
    assert.deepEqual(offered("https://www.example.com/in/dana-whitfield-demo/"), [false, false]);
    // A link already drawn loses its bracket when its site is added, and gets it back when switched off.
    dom.window.localStorage.setItem(SKIP_SITES_STORAGE, JSON.stringify({ added: [], off: ["paradigm.xyz"] }));
    const { root, doc } = await renderLink(buzz, dom, "https://www.paradigm.xyz/");
    assert.ok(doc.querySelector("#root .el-enrich-link-action"), "offered while switched off");
    await act(async () => {
      dom.window.localStorage.setItem(SKIP_SITES_STORAGE, JSON.stringify({ added: [], off: [] }));
      dom.window.dispatchEvent(Object.assign(new dom.window.Event("storage"), { key: SKIP_SITES_STORAGE }));
    });
    assert.equal(doc.querySelector("#root .el-enrich-link-action"), null, "skipped at once");
    assert.match(present(doc.querySelector("#root")).textContent, /paradigm\.xyz/, "the link itself stays");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("skip sites: Settings lists the sites; a person adds one (pasted as a URL), removes it, and switches a built-in site off", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
    const pages: RegisteredPage[] = [];
    apply(host({ react: React, effect: () => {}, host: { request: async () => ({ status: 500, body: "{}" }) }, relay: { subscribe: () => () => {}, snapshot: () => null },
      agents: { addTool: () => {}, addInstructions: () => {} }, pages: { register: (page: RegisteredPage) => pages.push(page) }, panels: { register: () => {} }, conversation: { registerAccessory: () => {} } }));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(present(pages[0]).component, {})));
    const doc = dom.window.document;
    const menu = detailsElement(doc.querySelector("details.el-enrich-menu"));
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    assert.equal(doc.querySelector("[data-skip-sites]"), null, "folded until asked for");
    await act(async () => htmlElement(doc.querySelector("button[data-show-skip-sites]")).click());
    const rows = () => [...doc.querySelectorAll("[data-skip-site]")].map((row) => `${htmlElement(row).dataset.skipSite}:${htmlElement(row).dataset.source}:${row.querySelector("input")?.checked ?? "-"}`);
    assert.deepEqual(rows(), BUILT_IN.map((site) => `${site}:built-in:true`));
    const input = present(doc.querySelector('[data-skip-sites] input[aria-label="Site to skip"]'));
    const type = (value: string) => act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    const submit = () => act(async () => present(doc.querySelector("[data-skip-sites] form")).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await type("not a site");
    await submit();
    assert.equal(present(doc.querySelector('[data-skip-sites] [role="alert"]')).textContent, "not a site is not a website. Type a domain, such as example.com.");
    await type("https://Grafana.Mine.example/d/1");
    await submit();
    assert.equal(doc.querySelector('[data-skip-sites] [role="alert"]'), null);
    assert.equal(rows()[0], "grafana.mine.example:you:-");
    assert.deepEqual(parsed<unknown>(dom.window.localStorage.getItem(SKIP_SITES_STORAGE)), { added: ["grafana.mine.example"], off: [] });
    await act(async () => htmlElement(doc.querySelector('[data-skip-site="grafana.mine.example"] button')).click());
    assert.equal(doc.querySelector('[data-skip-site="grafana.mine.example"]'), null);
    await act(async () => htmlElement(doc.querySelector('[data-skip-site="youtube.com"] input')).click());
    assert.ok(rows().includes("youtube.com:built-in:false"));
    assert.deepEqual(parsed<unknown>(dom.window.localStorage.getItem(SKIP_SITES_STORAGE)), { added: [], off: ["youtube.com"] });
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});
