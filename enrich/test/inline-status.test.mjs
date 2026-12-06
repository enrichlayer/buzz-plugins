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
import { apply, KEY_STORAGE, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, HISTORY_STORAGE, COMPANY_HISTORY_STORAGE, COMPANY_URL, TEAM_KIND, lookupEvent, indexEvent, personPanelTarget } from "../plugin.js";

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

test("inline status: a company link reads [Enriching…] from the click through the free search and the full profile, opening nothing; then [View] opens it; a reload keeps it", async () => {
  const { dom, restore } = installDom();
  try {
    const search = deferred();
    const profile = deferred();
    const buzz = fakeBuzz({ respond: async (request) => { await (request.url.includes("/company/logo") ? search.promise : profile.promise); return companyApi()(request); } });
    const link = await drawLink(buzz, dom, PARADIGM);
    assert.equal(link.text(), "[Enrich]");
    await link.click();
    assert.deepEqual([link.text(), link.state()], ["[Enriching…]", "looking"]);
    assert.equal(buzz.requests.length, 1, "the free search first");
    assert.deepEqual(buzz.opened, [], "no panel opens");
    await link.click();
    assert.deepEqual([buzz.requests.length, buzz.opened.length], [1, 0], "a click while enriching does nothing");
    search.resolve();
    await flush();
    await flush();
    assert.deepEqual(buzz.requests.map((request) => new URL(request.url).pathname), ["/v3/company/logo", "/v3/company"], "then the full profile");
    assert.deepEqual([link.text(), link.state()], ["[Enriching…]", "looking"], "the company found (its summary saved) is still enriching, not [Enrich] or [View]");
    assert.ok(JSON.parse(dom.window.localStorage.getItem(COMPANY_HISTORY_STORAGE)).some((entry) => entry.key === "company:paradigm.xyz" && !entry.profile));
    profile.resolve();
    await flush();
    await flush();
    assert.deepEqual([link.text(), link.state()], ["[View]", "done"]);
    assert.ok(JSON.parse(dom.window.localStorage.getItem(COMPANY_HISTORY_STORAGE)).some((entry) => entry.key === "company:paradigm.xyz" && entry.profile), "the full profile saved");
    assert.deepEqual(buzz.opened, []);
    await link.click();
    assert.equal(buzz.requests.length, 2, "opened, not searched or enriched again");
    assert.deepEqual(buzz.opened, [{ target: personPanelTarget("company:paradigm.xyz"), channelId: "chan-9" }], "[View] opens the company beside the conversation");
    await flush();
    assert.match(dom.window.document.querySelector("#panel h1")?.textContent ?? "", /Paradigm/, "the panel shows the full profile");
    assert.equal(dom.window.document.querySelector("#panel .el-enrich-loader"), null);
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
    assert.deepEqual(buzz.opened, [], "no panel opens");
    answer = companyApi();
    await second.click();
    assert.equal(buzz.requests.length, 3, "the failed search, the search again, then the full profile");
    assert.deepEqual(buzz.opened, [], "Retry opens nothing either");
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
    await link.click(); // opens its panel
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
  const { ENRICH_CSS } = await import("../plugin.js");
  assert.match(ENRICH_CSS, /\.el-enrich-mark \{ display: inline-block; width: 1em; height: 1em; margin-inline: \.0625em \.25em; vertical-align: -\.15em; \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-action\[aria-busy=true\] > \.el-enrich-mark, [^{]+\{ animation: el-enrich-pulse/);
  assert.match(ENRICH_CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\S+ \.el-enrich-link-action\[aria-busy=true\] > \.el-enrich-mark, [^{]+\{ animation: none; \}/);
  // Owner decision, 2026-12-06: Enrich Layer keeps its design; Block's rule on host markers and core-only colours is
  // knowingly not followed here.
  assert.deepEqual(ENRICH_CSS.match(/[^\n]*\.el-enrich-mark-face \{[^}]*\}/g), [
    ":root:root:root:root .el-enrich-mark-face { fill: #597358; }",
    ":root:root:root:root[data-color-mode=\"dark\"] .el-enrich-mark-face, :root:root:root:root.dark .el-enrich-mark-face { fill: #f3eee8; }",
  ]);
  assert.match(ENRICH_CSS, /\.el-enrich-link \.el-enrich-link-action \{ margin-inline-start: var\(--space-half, \.125rem\); \}/, "a little more room after the link");
});

test("inline status: [Enriching…] keeps one width: three dots in a fixed slot, each always in place and appearing in turn (. .. ...); a static ellipsis with reduced motion", async () => {
  const { dom, restore } = installDom();
  try {
    const slow = deferred();
    const buzz = fakeBuzz({ respond: async () => { await slow.promise; return ok(fixture); } });
    const link = await drawLink(buzz, dom, PROFILE);
    const bracket = () => dom.window.document.querySelector("#a .el-enrich-link-action");
    assert.equal(bracket().querySelector(".el-enrich-dots"), null, "no dots before a lookup");
    await link.click();
    const dots = bracket().querySelector(".el-enrich-dots");
    assert.equal(dots.getAttribute("aria-hidden"), "true");
    assert.deepEqual([...dots.children].map((child) => [child.className, child.textContent]),
      [["el-enrich-dots-static", "…"], ["el-enrich-dot", ""], ["el-enrich-dot", ""], ["el-enrich-dot", ""]]);
    assert.equal(bracket().lastChild.textContent, "]", "the bracket closes after the slot");
    slow.resolve();
    await flush();
    assert.equal(bracket().querySelector(".el-enrich-dots"), null, "gone once done");
  } finally {
    restore();
  }
  const { ENRICH_CSS } = await import("../plugin.js");
  assert.match(ENRICH_CSS, /\.el-enrich-dots \{ display: inline-block; white-space: nowrap; text-align: start; \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-dots \.el-enrich-dot::before \{ content: "\."; \}/);
  // Only opacity moves: every dot keeps its place, so the slot, and the message line, never change width.
  assert.match(ENRICH_CSS, /\.el-enrich-dot:nth-child\(3\) \{ animation: el-enrich-dot-2 1\.2s steps\(1, end\) infinite; \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-dot:nth-child\(4\) \{ animation: el-enrich-dot-3 1\.2s steps\(1, end\) infinite; \}/);
  for (const name of ["el-enrich-dot-2", "el-enrich-dot-3"]) {
    const frames = ENRICH_CSS.match(new RegExp(`@keyframes ${name} \\{(.*)\\}`))[1];
    assert.deepEqual([...frames.matchAll(/(\w[\w-]*):/g)].map((m) => m[1]).filter((property) => property !== "opacity"), [], `${name} animates opacity only`);
  }
  assert.match(ENRICH_CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\S+ \.el-enrich-dots \.el-enrich-dots-static \{ display: inline; \}\s*\S+ \.el-enrich-dots \.el-enrich-dot \{ display: none; \}/);
});

test("panel loader: a panel with nothing to show yet has the full-colour logomark (three layers in turn) and Enriching with moving dots, role status, named Enriching <identifier>; static with reduced motion", async () => {
  const { dom, restore } = installDom();
  try {
    const slow = deferred();
    const buzz = fakeBuzz({ respond: async (request) => { await slow.promise; return request.url.includes("/company") ? companyApi()(request) : ok(fixture); } });
    const panel = buzz.registered.panels.find((item) => item.id === "person");
    const root = createRoot(dom.window.document.getElementById("panel"));
    const shown = async (target) => { await act(async () => root.render(h(panel.component, { key: target, target, close: () => {} }))); await flush(); return dom.window.document.querySelector("#panel"); };
    // Opened from a profile link's menu: the lookup runs, the loader shows.
    let el = await shown(PROFILE);
    let loader = el.querySelector(".el-enrich-loader");
    assert.deepEqual([loader.getAttribute("role"), loader.getAttribute("aria-label"), loader.hasAttribute("data-inline")], ["status", "Enriching dana-whitfield-demo", false]);
    const mark = loader.querySelector("svg.el-enrich-loader-mark");
    assert.equal(mark.getAttribute("aria-hidden"), "true");
    assert.deepEqual([...mark.querySelectorAll("g.el-enrich-loader-layer")].map((layer) => [layer.querySelectorAll("polygon").length, layer.querySelectorAll(".el-enrich-mark-face").length]),
      [[4, 1], [4, 1], [4, 1]], "three layers, each its slabs and its face");
    assert.ok(mark.querySelector("polygon[fill='#8eaa8c']"), "full colour");
    const words = loader.querySelector("p");
    assert.deepEqual([words.getAttribute("aria-hidden"), words.textContent, words.querySelectorAll(".el-enrich-loader-dots > span").length], ["true", "Enriching…", 4]);
    assert.doesNotMatch(el.textContent, /Looking up|Loading full profile/);
    assert.equal(el.querySelector(".el-enrich-skeleton"), null, "no skeleton");
    // A company website (its link menu): the loader until the free search answers.
    el = await shown(PARADIGM);
    assert.equal(el.querySelector(".el-enrich-loader")?.getAttribute("aria-label"), "Enriching paradigm.xyz");
    slow.resolve();
    await flush();
    await flush();
    await act(async () => root.unmount());
  } finally {
    restore();
  }
  const { ENRICH_CSS } = await import("../plugin.js");
  assert.match(ENRICH_CSS, /\.el-enrich-loader-mark \{ width: 3rem; height: 3rem;/);
  assert.match(ENRICH_CSS, /\.el-enrich-loader-layer \{ animation: el-enrich-layer 1\.5s/);
  assert.match(ENRICH_CSS, /\.el-enrich-loader-dots span \{ [^}]*background: var\(--text-subtle\); animation-duration: \.6s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier\(0, 1, 1, 0\); \}/);
  assert.match(ENRICH_CSS, /span:nth-child\(1\) \{ left: 2px; animation-name: el-enrich-dots-in; \}/);
  assert.match(ENRICH_CSS, /span:nth-child\(2\) \{ left: 2px; animation-name: el-enrich-dots-move; \}/);
  assert.match(ENRICH_CSS, /span:nth-child\(3\) \{ left: 9\.5px; animation-name: el-enrich-dots-move; \}/);
  assert.match(ENRICH_CSS, /span:nth-child\(4\) \{ left: 17px; animation-name: el-enrich-dots-out; \}/);
  assert.match(ENRICH_CSS, /@keyframes el-enrich-dots-in \{ from \{ transform: scale\(0\); \} to \{ transform: scale\(1\); \} \}/);
  assert.match(ENRICH_CSS, /@keyframes el-enrich-dots-move \{ from \{ transform: translate\(0, 0\); \} to \{ transform: translate\(7\.5px, 0\); \} \}/);
  assert.match(ENRICH_CSS, /@keyframes el-enrich-dots-out \{ from \{ transform: scale\(1\); \} to \{ transform: scale\(0\); \} \}/);
  // Reduced motion: every animation in a panel stops, the dots give way to a static ellipsis.
  assert.match(ENRICH_CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-el-enrich\] \.el-enrich-loader-dots \{ display: none; \}\s*\[data-el-enrich\] \.el-enrich-loader-static \{ display: inline; \}/);
  assert.match(ENRICH_CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-el-enrich\] \*, \[data-el-enrich\]\.el-enrich-fade \{ animation: none !important;/);
});
