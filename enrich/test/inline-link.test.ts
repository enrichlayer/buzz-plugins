// [Enrich] inline after a profile or company website link in a message (Buzz's conversation.registerLink): the link
// drawn as Buzz draws a bare web link, the bracket's states, a bracket click that never opens the website, the line
// under a message kept for emails only, the fallback for a Buzz without registerLink, and an email's company offered
// in the person's panel. Against fakes of Buzz's APIs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, HISTORY_STORAGE, KEY_STORAGE, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, COMPANY_HISTORY_STORAGE, personPanelTarget, ENRICH_CSS } from "./plugin.ts";
import type { HostRequest } from "@buzz/author";
import { host, htmlElement, present } from "./support.ts";
import type { PersonProfile } from "../src/types.ts";
import type { Accessory, LinkRenderer, RegisteredPanel } from "./support.ts";

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
Reflect.deleteProperty(globalThis, "window");
Reflect.deleteProperty(globalThis, "document");

// a fixture recorded from the API: a PersonProfile
const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8")) as PersonProfile;
const h = React.createElement;
const ME = "a".repeat(64);
const DEC_3 = Date.UTC(2026, 11, 3, 12);
const PARADIGM = "https://www.paradigm.xyz/";
const PROFILE = "https://www.example.com/in/dana-whitfield-demo/";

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
  await flush();
  const doc = dom.window.document;
  const bracket = () => doc.querySelector("#root .el-enrich-link-action");
  const click = async (target: Element | null = bracket()) => {
    const event = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true });
    await act(async () => present(target).dispatchEvent(event));
    await flush();
    return event;
  };
  const key = async (name: string, target: Element | null = bracket()) => {
    const event = new dom.window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
    await act(async () => present(target).dispatchEvent(event));
    await flush();
    return event;
  };
  return { root, doc, bracket, click, key, hostClicks };
}
async function renderMessage(buzz: Buzz, dom: JSDOM, content: string) {
  const accessory = present(buzz.registered.accessories.find((item) => item.placement === "message"));
  const root = createRoot(present(dom.window.document.getElementById("root")));
  await act(async () => root.render(h(accessory.component, { channelId: "chan-1", message: { id: "m1", content }, canOpen: () => true, open: () => false })));
  await flush();
  await flush();
  return { root, buttons: () => [...dom.window.document.querySelectorAll("[data-el-enrich-message] button")].map(htmlElement), line: () => dom.window.document.querySelector("[data-el-enrich-message]") };
}

test("registerLink: profile-path and company website links, at an order between Buzz's dedicated renderers and its catch-all web link", () => {
  const buzz = fakeBuzz();
  const renderer = present(buzz.registered.links[0]);
  assert.equal(buzz.registered.links.length, 1);
  assert.deepEqual([renderer.id, renderer.title, renderer.order, renderer.className], ["enrich-links", "Enrich Layer", 50, "el-enrich-link"]);
  assert.ok(renderer.order > 0 && renderer.order < 100, "wins over the globe catch-all (100), never over a dedicated renderer (0 or lower)");
  for (const url of [PARADIGM, PROFILE, "http://www.paradigm.xyz", "https://northwind.example/pricing", "https://uk.example.com/in/kim_s"]) assert.equal(renderer.matches(url), true, url);
  for (const url of ["https://youtube.com/watch?v=1", "https://bit.ly/x", "https://github.com/a/b", "mailto:jane@acme.com", "buzz://channel/x", "https://docs.google.com/document/d/1", "not a url"]) {
    assert.equal(renderer.matches(url), false, url);
  }
});

test("inline link: drawn as Buzz draws a bare web link (globe, the URL, shortened past 45 characters), with no bracket before a key is saved", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz();
    const { root, doc, bracket } = await renderLink(buzz, dom, PARADIGM);
    const url = htmlElement(doc.querySelector("#root a .el-enrich-link-url"));
    assert.equal(url.textContent, PARADIGM);
    assert.equal(url.dataset.linkKind, "web");
    const lead = present(url.querySelector(".el-enrich-link-lead"));
    assert.equal(lead.textContent, "h", "the icon stays with the first character");
    assert.equal(present(lead.querySelector("svg.el-enrich-link-icon")).getAttribute("aria-hidden"), "true");
    assert.equal(lead.querySelectorAll("svg path").length, 5, "Buzz's globe");
    assert.equal(bracket(), null, "no key: the link only, as Buzz draws it");
    assert.equal(present(doc.querySelector("#root a")).textContent, PARADIGM);
    await act(async () => root.unmount());

    const long = "https://northwind.example/a/very/long/path/that/keeps/going/on/and/on";
    const second = await renderLink(buzz, dom, long);
    assert.equal(present(second.doc.querySelector("#root .el-enrich-link-url")).textContent, `${long.slice(0, 34)}…${long.slice(-10)}`, "Buzz's shortening: first 34, …, last 10");
    await act(async () => second.root.unmount());
  } finally {
    restore();
  }
});

test("inline link: the stylesheet copies Buzz's link (text-link, underline, hover fill on the URL) and a smaller subtle bracket", () => {
  assert.match(ENRICH_CSS, /\.el-enrich-link \{ color: var\(--text-link\); text-decoration: none;/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-url \{[^}]*text-decoration: underline;/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-url:hover \{ background: var\(--affordance-link-hover\); \}/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-action \{ font-size: var\(--text-caption, \.75rem\); color: var\(--text-subtle\); text-decoration: none;/);
  assert.match(ENRICH_CSS, /\.el-enrich-link-action:hover \{ color: var\(--text-standard\); text-decoration: underline;/);
});

test("inline link: a company website gets [Enrich] after a non-breaking space; a click enriches it where it is, never opening the website or a panel", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ respond: (request: HostRequest) => (request.url.includes("/company/resolve")
      ? { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: "https://www.example.com/company/paradigm" }) }
      : { status: 200, body: JSON.stringify({ name: "Paradigm" }) }) });
    const { root, doc, bracket, click, hostClicks } = await renderLink(buzz, dom, PARADIGM);
    const anchor = present(doc.querySelector("#root a"));
    assert.equal(anchor.textContent, `${PARADIGM} [Enrich]`);
    assert.deepEqual([present(bracket()).getAttribute("role"), htmlElement(bracket()).tabIndex, htmlElement(bracket()).title, present(bracket()).getAttribute("aria-label"), htmlElement(bracket()).dataset.state],
      ["button", 0, "Enrich paradigm.xyz with Enrich Layer", "Enrich paradigm.xyz with Enrich Layer", "idle"]);
    const event = await click();
    assert.equal(event.defaultPrevented, true, "the browser does not follow the link");
    assert.deepEqual(hostClicks, [], "Buzz's anchor never sees the click");
    assert.deepEqual(buzz.opened, [], "no panel opens: the bracket shows the lookup");
    assert.equal(buzz.requests[0].url, "https://enrichlayer.com/api/v2/company/resolve?company_domain=paradigm.xyz", "the click resolves the root domain first (2 credits)");
    assert.equal(new URL(present(buzz.requests[1]).url).pathname, "/v3/company", "then asks for the full profile of the page it found");
    // The URL part is still Buzz's link.
    await click(doc.querySelector("#root .el-enrich-link-url"));
    assert.deepEqual(hostClicks, ["click"]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("inline link: a company with its full profile kept reads [View], tooltip View <company> in Enrich Layer; its free summary alone reads [Enrich]", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:paradigm.xyz", at: DEC_3, company: { name: "Paradigm" } }]));
    const buzz = fakeBuzz();
    const summary = await renderLink(buzz, dom, PARADIGM);
    assert.deepEqual([present(summary.bracket()).textContent, htmlElement(summary.bracket()).title, htmlElement(summary.bracket()).dataset.state], ["[Enrich]", "Enrich paradigm.xyz with Enrich Layer", "idle"]);
    await act(async () => summary.root.unmount());
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:paradigm.xyz", at: DEC_3, company: { name: "Paradigm" }, profile: { name: "Paradigm" } }]));
    const { root, bracket } = await renderLink(fakeBuzz(), dom, PARADIGM);
    assert.deepEqual([present(bracket()).textContent, htmlElement(bracket()).title, htmlElement(bracket()).dataset.state], ["[View]", "View Paradigm in Enrich Layer", "done"]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("inline link: a profile link's bracket goes [Enrich] → [Enriching…] → [View]; Enter and Space work, and [View] with no conversation shown opens the Enrich Layer page", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let answer: (() => void) | undefined;
    const buzz = fakeBuzz({ shown: { kind: "home" }, respond: () => new Promise((resolve) => { answer = () => resolve({ status: 200, body: JSON.stringify(fixture) }); }) });
    const { root, bracket, key, hostClicks } = await renderLink(buzz, dom, PROFILE);
    assert.deepEqual([present(bracket()).textContent, htmlElement(bracket()).title], ["[Enrich]", "Enrich dana-whitfield-demo with Enrich Layer"]);
    const enter = await key("Enter");
    assert.equal(enter.defaultPrevented, true);
    assert.deepEqual([present(bracket()).textContent, htmlElement(bracket()).dataset.state, present(bracket()).getAttribute("aria-busy")], ["[Enriching…]", "looking", "true"]);
    assert.equal(buzz.requests.length, 1, "one lookup");
    assert.deepEqual([buzz.opened, buzz.navigated], [[], []], "[Enrich] opens nothing");
    await act(async () => present(answer)());
    await flush();
    assert.deepEqual([present(bracket()).textContent, htmlElement(bracket()).title], ["[View]", "View Dana Whitfield in Enrich Layer"]);
    const space = await key(" ");
    assert.equal(space.defaultPrevented, true, "Space does not scroll");
    assert.equal(buzz.requests.length, 1, "already looked up: only opens");
    assert.deepEqual(buzz.opened, [], "no conversation shown: nothing to open beside");
    assert.deepEqual(buzz.navigated, [{ version: 1, kind: "plugin", pluginId: "enrichlayer.enrich", pageId: "enrich", params: { person: "profile:dana-whitfield-demo" } }]);
    assert.deepEqual(hostClicks, []);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("inline link: a failed lookup reads [Retry] in the danger tone", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ respond: () => ({ status: 500, body: "{}" }) });
    const { root, bracket, click } = await renderLink(buzz, dom, PROFILE);
    await click();
    await flush();
    assert.deepEqual([present(bracket()).textContent, htmlElement(bracket()).dataset.state, htmlElement(bracket()).title], ["[Retry]", "failed", "Retry dana-whitfield-demo"]);
    assert.match(ENRICH_CSS, /\.el-enrich-link-action\[data-state=failed\] \{ color: var\(--text-danger\); \}/);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("inline link: a composer or preview (interactive false) draws the link only; angle-bracket and labeled links keep the bracket and show the URL", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz();
    const preview = await renderLink(buzz, dom, PARADIGM, { interactive: false });
    assert.equal(preview.bracket(), null);
    assert.equal(present(preview.doc.querySelector("#root")).textContent, PARADIGM);
    await act(async () => preview.root.unmount());
    for (const written of ["angle", "labeled"]) {
      const shown = await renderLink(buzz, dom, PARADIGM, { written });
      assert.equal(present(shown.doc.querySelector("#root a")).textContent, `${PARADIGM} [Enrich]`, written);
      await act(async () => shown.root.unmount());
    }
  } finally {
    restore();
  }
});

test("accessory with registerLink: nothing under a message with only links; an email keeps one line with one [Enrich] and no company", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz();
    const links = await renderMessage(buzz, dom, `See ${PARADIGM} and ${PROFILE}`);
    assert.equal(links.line(), null, "no line under a message with only links");
    await act(async () => links.root.unmount());
    const none = await renderMessage(buzz, dom, "Nothing to look up here");
    assert.equal(none.line(), null);
    await act(async () => none.root.unmount());
    const email = await renderMessage(buzz, dom, `Ask jane@acme.com, see ${PARADIGM}`);
    assert.deepEqual(email.buttons().map((b) => [b.textContent, b.title]), [["[Enrich]", "Enrich jane@acme.com with Enrich Layer"]]);
    await act(async () => email.root.unmount());
  } finally {
    restore();
  }
});

test("accessory without registerLink (older Buzz): links keep their line under the message", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ registerLink: false });
    assert.equal(buzz.registered.links.length, 0);
    const { root, buttons } = await renderMessage(buzz, dom, `See ${PARADIGM} and ${PROFILE}, or ask jane@acme.com`);
    assert.deepEqual(buttons().map((b) => b.getAttribute("aria-label")),
      ["Enrich dana-whitfield-demo with Enrich Layer", "Enrich jane@acme.com with Enrich Layer", "Enrich paradigm.xyz with Enrich Layer"], "the email's company acme.com is not offered under the message");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("panel: a person found by email offers Look up <domain> for their company, opened in the panel's place; not for free mail or the viewer's own domain", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const entries = ["jane@acme.com", "joe@gmail.com", "pat@mine.example"].map((email) => ({ key: `email:${email}`, kind: "email", value: email, label: email, at: DEC_3, sections: "all", profile: fixture }));
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify(entries));
    const buzz = fakeBuzz();
    const panel = present(buzz.registered.panels.find((item) => item.id === "person"));
    const pushed: string[] = [];
    const draw = async (email: string) => {
      const root = createRoot(present(dom.window.document.getElementById("panel")));
      await act(async () => root.render(h(panel.component, { target: personPanelTarget(`email:${email}`), close: () => {}, context: { channelId: "chan-1", canOpen: () => true, open: () => false, push: (target: string) => { pushed.push(target); return true; } } })));
      await flush();
      await flush();
      return root;
    };
    let root = await draw("jane@acme.com");
    const offer = htmlElement(dom.window.document.querySelector("#panel [data-email-company]"));
    assert.ok(offer, "offered");
    assert.equal(offer.dataset.emailCompany, "acme.com");
    assert.equal(present(offer.querySelector("button")).textContent, "Look up acme.com");
    await act(async () => present(offer.querySelector("button")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    assert.deepEqual(pushed, [personPanelTarget("company:acme.com")]);
    await act(async () => root.unmount());
    for (const email of ["joe@gmail.com", "pat@mine.example"]) {
      root = await draw(email);
      assert.ok(dom.window.document.querySelector("#panel .el-enrich-detail-head"), `${email}: the person is shown`);
      assert.equal(dom.window.document.querySelector("#panel [data-email-company]"), null, email);
      await act(async () => root.unmount());
    }
  } finally {
    restore();
  }
});
