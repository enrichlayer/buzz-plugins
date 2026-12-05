// The inline [Enrich] bracket's states for a profile link and a company website link, from shared state wherever a
// lookup starts: this link, the same link in another message, a panel, the page, the agent, another Enrich Layer
// instance or a teammate. Against fakes of Buzz (links drawn inside an anchor, panels drawn when opened) and of the
// Enrich Layer API.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, KEY_STORAGE, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, HISTORY_STORAGE, COMPANY_HISTORY_STORAGE, COMPANY_URL, TEAM_KIND, lookupEvent, indexEvent, personPanelTarget } from "./plugin.js";

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  globalThis.window = boot.window;
  globalThis.document = boot.window.document;
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
delete globalThis.window;
delete globalThis.document;

const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8"));
const h = React.createElement;
const ME = "a".repeat(64);
const MATE = "b".repeat(64);
const PARADIGM = "https://www.paradigm.xyz/";
const PROFILE = "https://www.example.com/in/dana-whitfield-demo/";
const PROFILE_KEY = "profile:dana-whitfield-demo";
const PARADIGM_PAGE = "https://www.example.com/company/paradigm";
const PARADIGM_CO = { companyName: "Paradigm", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] }, industry: "Venture Capital", pageUrl: PARADIGM_PAGE };
const ok = (body) => ({ status: 200, body: JSON.stringify(body) });
// The free search (the logo endpoint finds `found`), and the Company API's full profile for a company page.
const companyApi = (found = [PARADIGM_CO]) => (request) => (request.url.includes("/company/logo") ? ok(found)
  : request.url.startsWith(`${COMPANY_URL}?`) ? ok({ name: "Paradigm", tagline: "Research-driven crypto investment" }) : ok([]));
const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=a></div><div id=b></div><div id=panel></div><div id=page></div></body></html>", { url: "https://buzz.test/" });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent", "getComputedStyle", "localStorage"];
  const previous = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "off");
  dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
  return { dom, restore() { for (const k of names) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else delete globalThis[k]; } dom.window.close(); } };
}

/** One Enrich Layer instance against a fake Buzz whose panels are drawn in #panel when opened. */
function fakeBuzz({ respond, teamEvents = [] }) {
  const registered = { panels: [], links: [], tools: [], pages: [] };
  const requests = [];
  const opened = [];
  const read = async (filters) => (filters.some((filter) => filter.kinds?.includes(TEAM_KIND))
    ? teamEvents.filter((event) => filters.some((filter) => !filter["#d"] || filter["#d"].includes(event.tags.find((tag) => tag[0] === "d")[1]))) : []);
  const session = { viewer: ME, outbox: { supports: () => true, send: async () => "ok" }, read, readRemote: read };
  const connection = { status: "ready", scope: "community:me", session };
  let panelRoot = null;
  const showPanel = (target) => {
    const panel = registered.panels.find((item) => item.id === "person");
    panelRoot ??= createRoot(globalThis.document.getElementById("panel"));
    act(() => panelRoot.render(h(panel.component, { key: target, target, close: () => {}, context: { channelId: "chan-9" } })));
  };
  apply({
    react: React,
    effect: () => {},
    host: { request: async (request) => { requests.push(request); return respond(request); } },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: (tool) => registered.tools.push(tool), addInstructions: () => {} },
    pages: { register: (page) => registered.pages.push(page) },
    panels: { register: (panel) => registered.panels.push(panel), requestOpen: (request) => { opened.push(request); queueMicrotask(() => showPanel(request.target)); return true; }, useTabTitle: () => {} },
    conversation: { registerAccessory: () => {}, registerLink: (renderer) => registered.links.push(renderer) },
    navigation: { snapshot: () => ({ entry: { id: "e1", target: { version: 1, kind: "conversation", channelId: "chan-9" } } }), open: async () => ({ status: "opened" }) },
  });
  return { registered, requests, opened, tool: (name) => registered.tools.find((tool) => tool.name === name) };
}

/** Draws one link in message `where` as Buzz's MessageLink does: Buzz's anchor around the renderer's component. */
async function drawLink(buzz, dom, url, where = "a") {
  const renderer = buzz.registered.links[0];
  const root = createRoot(dom.window.document.getElementById(where));
  await act(async () => root.render(h("a", { href: url, className: renderer.className }, h(renderer.component, { url, written: "bare", messageId: where, interactive: true }))));
  await flush();
  const bracket = () => dom.window.document.querySelector(`#${where} .el-enrich-link-action`);
  return {
    root,
    text: () => bracket()?.textContent ?? null,
    state: () => bracket()?.dataset.state ?? null,
    async click() {
      await act(async () => bracket().dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })));
      await flush();
      await flush();
    },
  };
}
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test("inline status: a person's failure reads [Retry] on the same link in every message, and the next lookup there [Enriching…]", async () => {
  const { dom, restore } = installDom();
  try {
    let answer = () => ({ status: 500, body: "{}" });
    const buzz = fakeBuzz({ respond: (request) => answer(request) });
    const first = await drawLink(buzz, dom, PROFILE, "a");
    const second = await drawLink(buzz, dom, PROFILE, "b");
    await first.click();
    assert.deepEqual([first.text(), second.text()], ["[Retry]", "[Retry]"]);
    const slow = deferred();
    answer = async () => { await slow.promise; return ok(fixture); };
    await second.click();
    assert.deepEqual([first.text(), second.text()], ["[Enriching…]", "[Enriching…]"]);
    slow.resolve();
    await flush();
    assert.deepEqual([first.text(), second.text()], ["[View]", "[View]"]);
    assert.equal(buzz.requests.length, 2);
  } finally {
    restore();
  }
});

test("inline status: a lookup the agent starts reads [Enriching…] on the link, then [View]", async () => {
  const { dom, restore } = installDom();
  try {
    const slow = deferred();
    const buzz = fakeBuzz({ respond: async () => { await slow.promise; return ok(fixture); } });
    const link = await drawLink(buzz, dom, PROFILE);
    const done = buzz.tool("enrich_contact").call({}, {}, { identifier: PROFILE });
    await flush();
    assert.deepEqual([link.text(), link.state()], ["[Enriching…]", "looking"]);
    slow.resolve();
    await done;
    await flush();
    assert.equal(link.text(), "[View]");
  } finally {
    restore();
  }
});

test("inline status: a person removed from the history in another window, or Clear history, reads [Enrich] again (not [Enriching…])", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz({ respond: () => ok(fixture) });
    const link = await drawLink(buzz, dom, PROFILE);
    await link.click();
    assert.equal(link.text(), "[View]");
    dom.window.localStorage.setItem(HISTORY_STORAGE, "[]");
    await act(async () => dom.window.dispatchEvent(new dom.window.StorageEvent("storage", { key: HISTORY_STORAGE })));
    assert.equal(link.text(), "[Enrich]");
  } finally {
    restore();
  }
});

/** Clear history from the Enrich Layer page's own settings menu. */
async function clearHistoryOnPage(buzz, dom) {
  const root = createRoot(dom.window.document.getElementById("page"));
  await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
  await flush();
  const menu = dom.window.document.querySelector("#page details.el-enrich-menu");
  menu.open = true;
  await act(async () => menu.dispatchEvent(new dom.window.Event("toggle")));
  const clear = [...dom.window.document.querySelectorAll("#page button")].find((button) => button.textContent === "Clear history");
  assert.equal(clear.disabled, false, "Clear history is offered with only companies in the history");
  await act(async () => clear.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
  await flush();
  return root;
}

test("inline status: a company link reads [Enrich] → [Enriching…] → [View]; a click again opens without a new search; a reload keeps it", async () => {
  const { dom, restore } = installDom();
  try {
    const slow = deferred();
    const buzz = fakeBuzz({ respond: async (request) => { await slow.promise; return companyApi()(request); } });
    const link = await drawLink(buzz, dom, PARADIGM);
    assert.equal(link.text(), "[Enrich]");
    await link.click();
    assert.deepEqual([link.text(), link.state()], ["[Enriching…]", "looking"]);
    assert.equal(buzz.requests.length, 1, "one search, shared by the link and the panel it opened");
    assert.deepEqual(buzz.opened, [{ target: personPanelTarget("company:paradigm.xyz"), channelId: "chan-9" }]);
    assert.match(dom.window.document.querySelector("#panel").textContent, /Looking up paradigm\.xyz/);
    slow.resolve();
    await flush();
    assert.deepEqual([link.text(), link.state()], ["[View]", "done"]);
    assert.equal(buzz.requests.length, 2, "the search, then the full profile its panel asked for");
    await link.click();
    assert.equal(buzz.requests.length, 2, "opened, not searched or enriched again");
    assert.equal(buzz.opened.length, 2);
    const reloaded = fakeBuzz({ respond: companyApi() });
    const again = await drawLink(reloaded, dom, PARADIGM, "b");
    assert.equal(again.text(), "[View]");
  } finally {
    restore();
  }
});

test("inline status: a company search that fails reads [Retry] in every message, and Retry searches again", async () => {
  const { dom, restore } = installDom();
  try {
    let answer = () => ({ status: 403, body: "{}" });
    const buzz = fakeBuzz({ respond: (request) => answer(request) });
    const first = await drawLink(buzz, dom, PARADIGM, "a");
    const second = await drawLink(buzz, dom, PARADIGM, "b");
    await first.click();
    assert.deepEqual([first.text(), second.text(), first.state()], ["[Retry]", "[Retry]", "failed"]);
    assert.ok(dom.window.document.querySelector("#panel [data-company-error]"), "the panel says why");
    answer = companyApi();
    await second.click();
    assert.equal(buzz.requests.length, 3, "the failed search, the search again, then the full profile");
    assert.deepEqual([first.text(), second.text()], ["[View]", "[View]"]);
  } finally {
    restore();
  }
});

test("inline status: a company found under another of its domains, or by the page or the agent, reads [View]", async () => {
  const { dom, restore } = installDom();
  try {
    const alias = { companyName: "Paradigm", domain: { resolved: "paradigm.com", original: "paradigm.com", alternatives: ["paradigm.xyz"] }, pageUrl: PARADIGM_PAGE };
    const buzz = fakeBuzz({ respond: companyApi([alias]) });
    const link = await drawLink(buzz, dom, PARADIGM);
    await link.click();
    assert.equal(link.text(), "[View]");

    const slow = deferred();
    const agent = fakeBuzz({ respond: async (request) => { await slow.promise; return companyApi()(request); } });
    const other = await drawLink(agent, dom, "https://www.paradigm.xyz/team", "b");
    dom.window.localStorage.removeItem(COMPANY_HISTORY_STORAGE);
    await act(async () => dom.window.dispatchEvent(new dom.window.StorageEvent("storage", { key: COMPANY_HISTORY_STORAGE })));
    const done = agent.tool("enrich_company").call({}, {}, { query: "paradigm.xyz" });
    await flush();
    assert.equal(other.text(), "[Enriching…]", "the agent's search shows on the link");
    slow.resolve();
    await done;
    await flush();
    assert.equal(other.text(), "[View]");
  } finally {
    restore();
  }
});

test("inline status: a company another Enrich Layer instance looks up reads [View] here at once", async () => {
  const { dom, restore } = installDom();
  try {
    const here = fakeBuzz({ respond: companyApi() });
    const link = await drawLink(here, dom, PARADIGM, "a");
    const there = fakeBuzz({ respond: companyApi() });
    await (await drawLink(there, dom, PARADIGM, "b")).click();
    assert.equal(link.text(), "[View]");
  } finally {
    restore();
  }
});

test("inline status: Clear history clears companies too, links read [Enrich], and an open company panel keeps its company without searching again", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz({ respond: companyApi() });
    const link = await drawLink(buzz, dom, PARADIGM);
    await link.click();
    assert.equal(link.text(), "[View]");
    await clearHistoryOnPage(buzz, dom);
    assert.equal(dom.window.localStorage.getItem(COMPANY_HISTORY_STORAGE), null);
    assert.equal(link.text(), "[Enrich]");
    assert.equal(buzz.requests.length, 2, "the search and the full profile, not searched again");
    assert.match(dom.window.document.querySelector("#panel h1")?.textContent ?? "", /Paradigm/, "the panel still shows it");
  } finally {
    restore();
  }
});

test("inline status: a teammate's shared lookup reads [View] once the team list arrives, and opens with no Enrich Layer request", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
    const at = Date.UTC(2026, 11, 3);
    const entry = { key: PROFILE_KEY, kind: "profile", value: "dana-whitfield-demo", label: "dana-whitfield-demo", at, profile: fixture, sections: "all" };
    const teamEvents = [{ ...indexEvent([entry]), pubkey: MATE, created_at: at / 1000 }, { ...lookupEvent(entry, "page"), pubkey: MATE, created_at: at / 1000 }];
    const buzz = fakeBuzz({ respond: () => ok(fixture), teamEvents });
    const link = await drawLink(buzz, dom, PROFILE);
    assert.equal(link.text(), "[Enrich]", "nothing is read for a link");
    const root = createRoot(dom.window.document.getElementById("page"));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    await flush();
    await flush();
    assert.equal(link.text(), "[View]");
    await link.click();
    assert.equal(buzz.requests.length, 0);
    assert.equal(link.text(), "[View]");
  } finally {
    restore();
  }
});

test("inline status: the full-colour Enrich Layer logomark sits inside the bracket before the word, hidden from assistive technology, in all four states", async () => {
  const { dom, restore } = installDom();
  try {
    const slow = deferred();
    let answer = () => ({ status: 500, body: "{}" });
    const buzz = fakeBuzz({ respond: (request) => answer(request) });
    const link = await drawLink(buzz, dom, PROFILE);
    const bracket = () => dom.window.document.querySelector("#a .el-enrich-link-action");
    const mark = () => bracket().querySelector("svg.el-enrich-mark");
    const seen = [];
    const record = () => seen.push([bracket().textContent, bracket().firstChild.textContent, bracket().childNodes[1] === mark(), mark().getAttribute("aria-hidden"), mark().querySelectorAll("polygon, path").length]);
    record();
    await link.click();
    record();
    answer = async () => { await slow.promise; return ok(fixture); };
    await link.click();
    record();
    slow.resolve();
    await flush();
    record();
    assert.deepEqual(seen, [
      ["[Enrich]", "[", true, "true", 13],
      ["[Retry]", "[", true, "true", 13],
      ["[Enriching…]", "[", true, "true", 13],
      ["[View]", "[", true, "true", 13],
    ]);
    assert.equal(bracket().getAttribute("aria-label"), "View Dana Whitfield in Enrich Layer", "the accessible name stays the text");
    assert.ok(mark().querySelector("polygon[fill='#688466']"), "the brand's greens");
    assert.equal(mark().querySelector(".el-enrich-mark-face").getAttribute("fill"), "#f3eee8", "the cream faces");
    const anchor = dom.window.document.querySelector("#a a");
    assert.ok(anchor.textContent.endsWith("/\u00a0[View]"), "a non-breaking space keeps the bracket with the link");
  } finally {
    restore();
  }
});

test("inline status: the mark's stylesheet: 1em of the bracket's text, centred on its letters, a pulse only while enriching (none with reduced motion), cream faces dark green on light", async () => {
  const { ENRICH_CSS } = await import("./plugin.js");
  assert.match(ENRICH_CSS, /\.el-enrich-mark \{ display: inline-block; width: 1em; height: 1em; margin-inline: \.0625em \.25em; vertical-align: -\.15em; \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-action\[aria-busy=true\] > \.el-enrich-mark, [^{]+\{ animation: el-enrich-pulse/);
  assert.match(ENRICH_CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\S+ \.el-enrich-link-action\[aria-busy=true\] > \.el-enrich-mark, [^{]+\{ animation: none; \}/);
  assert.match(ENRICH_CSS, /\S+ \.el-enrich-mark-face \{ fill: #597358; \}/);
  assert.match(ENRICH_CSS, /\[data-color-mode="dark"\] \.el-enrich-mark-face, \S+\.dark \.el-enrich-mark-face \{ fill: #f3eee8; \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-link \.el-enrich-link-action \{ margin-inline-start: var\(--space-half, \.125rem\); \}/, "a little more room after the link");
});
