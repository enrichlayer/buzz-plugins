// A company's panel: its location from Enrich Layer's { city, state, country }, the people at the company from the
// Personal history and the team's list, Other websites, Copy buttons that show their own result, and the calm empty
// state (also a person's with no optional sections). Against fakes of Buzz and of the Enrich Layer API.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, companyLocation, pickCompany, companyNameKey, KEY_STORAGE, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, HISTORY_STORAGE, COMPANY_HISTORY_STORAGE, TEAM_KIND, lookupEvent, indexEvent, personPanelTarget } from "./plugin.ts";
import { host, htmlElement, htmlOrNull, present } from "./support.ts";
import type { Root } from "react-dom/client";
import type { PersonEntry, PersonProfile } from "../src/types.ts";
import type { HostRequest } from "@buzz/author";
import type { FakeEvent, LinkRenderer, ReadFilters, RegisteredPage, RegisteredPanel, Reply, Tool } from "./support.ts";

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
const MATE = "b".repeat(64);
const PARADIGM = "https://www.paradigm.xyz/";
const PROFILE = "https://www.example.com/in/dana-whitfield-demo/";
const PROFILE_KEY = "profile:dana-whitfield-demo";
const PARADIGM_CO = { companyName: "Paradigm", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] }, industry: "Venture Capital" };
const ok = (body: unknown): Reply => ({ status: 200, body: JSON.stringify(body) });
/** The website lookup answers with a company page URL for each company found (2 credits), or none; the Company API fails, so the saved summary stays. */
const companyApi = (found: readonly object[] = [PARADIGM_CO]) => (request: HostRequest): Reply => {
  const path = new URL(request.url).pathname;
  if (path === "/api/v2/company/resolve") return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: found.length ? "https://www.example.com/company/paradigm" : null }) };
  return path === "/v3/company" ? { status: 500, body: "{}" } : ok([]);
};
/** Saves a company's summary in the company history, as an earlier lookup left it (no profile yet). */
const saveSummary = (dom: JSDOM, company: object) => {
  const summary = pickCompany(company);
  dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: `company:${summary.domain.resolved}`, at: Date.UTC(2026, 11, 3), company: { ...summary, pageUrl: "https://www.example.com/company/paradigm" } }]));
};
const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=a></div><div id=b></div><div id=panel></div><div id=page></div></body></html>", { url: "https://buzz.test/" });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "CustomEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "off");
  dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
  return { dom, restore() { for (const k of names) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}

/** One Enrich Layer instance against a fake Buzz whose panels are drawn in #panel when opened. */
/** How a test sets up the fake Buzz: how the host answers, the team's shared events, and Buzz's own copy. */
type FakeOptions = Readonly<{ respond: (request: HostRequest) => unknown; teamEvents?: readonly FakeEvent[]; writeClipboardText?: (text: string) => Promise<void> }>;
function fakeBuzz({ respond, teamEvents = [], writeClipboardText }: FakeOptions) {
  const registered: { panels: RegisteredPanel[]; links: LinkRenderer[]; tools: Tool[]; pages: RegisteredPage[] } = { panels: [], links: [], tools: [], pages: [] };
  const requests: HostRequest[] = [];
  const opened: object[] = [];
  const read = async (filters: ReadFilters) => (filters.some((filter) => filter.kinds?.includes(TEAM_KIND))
    ? teamEvents.filter((event) => filters.some((filter) => !filter["#d"] || filter["#d"].includes(present(present(event.tags).find((tag) => tag[0] === "d"))[1] ?? ""))) : []);
  const session = { viewer: ME, outbox: { supports: () => true, send: async () => "ok" }, read, readRemote: read };
  const connection = { status: "ready", scope: "community:me", session };
  let panelRoot: Root | null = null;
  const showPanel = (target: string) => {
    const panel = present(registered.panels.find((item) => item.id === "person"));
    panelRoot ??= createRoot(present(globalThis.document.getElementById("panel")));
    act(() => present(panelRoot).render(h(panel.component, { key: target, target, close: () => {}, context: { channelId: "chan-9" } })));
  };
  apply(host({
    react: React,
    effect: () => {},
    host: { request: async (request: HostRequest) => { requests.push(request); return respond(request); }, ...(writeClipboardText ? { writeClipboardText } : {}) },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: (tool: Tool) => registered.tools.push(tool), addInstructions: () => {} },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page) },
    panels: { register: (panel: RegisteredPanel) => registered.panels.push(panel), requestOpen: (request: Readonly<{ target: string }>) => { opened.push(request); queueMicrotask(() => showPanel(request.target)); return true; }, useTabTitle: () => {} },
    conversation: { registerAccessory: () => {}, registerLink: (renderer: LinkRenderer) => registered.links.push(renderer) },
    navigation: { snapshot: () => ({ entry: { id: "e1", target: { version: 1, kind: "conversation", channelId: "chan-9" } } }), open: async () => ({ status: "opened" }) },
  }));
  return { registered, requests, opened, tool: (name: string) => registered.tools.find((tool) => tool.name === name) };
}

/** Draws one link in message `where` as Buzz's MessageLink does: Buzz's anchor around the renderer's component. */
type Buzz = ReturnType<typeof fakeBuzz>;
async function drawLink(buzz: Buzz, dom: JSDOM, url: string, where = "a") {
  const renderer = present(buzz.registered.links[0]);
  const root = createRoot(present(dom.window.document.getElementById(where)));
  await act(async () => root.render(h("a", { href: url, className: renderer.className }, h(renderer.component, { url, written: "bare", messageId: where, interactive: true }))));
  await flush();
  const bracket = () => dom.window.document.querySelector(`#${where} .el-enrich-link-action`);
  return {
    root,
    text: () => bracket()?.textContent ?? null,
    state: () => htmlOrNull(bracket())?.dataset.state ?? null,
    async click() {
      await act(async () => present(bracket()).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })));
      await flush();
      await flush();
    },
  };
}
function deferred<T = void>() {
  let resolve: ((value: T) => void) | undefined;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve: present(resolve) };
}


const NORTHWIND = { companyName: "Northwind Analytics", domain: { resolved: "northwind.example.com", original: "northwind.example.com", alternatives: [] },
  industry: "Software", location: { city: "Austin", state: "Texas", country: "US" } };
async function openCompanyPanel(buzz: Buzz, dom: JSDOM, key: string) {
  const panel = present(buzz.registered.panels.find((item) => item.id === "person"));
  const pushed: string[] = [];
  const root = createRoot(present(dom.window.document.getElementById("panel")));
  await act(async () => root.render(h(panel.component, { target: personPanelTarget(key), close: () => {}, context: { channelId: "chan-9", push: (target: string) => { pushed.push(target); return true; } } })));
  await flush();
  await flush();
  return { root, pushed, panel: () => present(dom.window.document.getElementById("panel")) };
}

test("company location: Enrich Layer's { city, state, country } reads San Francisco, California, US, missing parts skipped; text stays text", () => {
  assert.equal(companyLocation({ city: "San Francisco", state: "California", country: "US" }), "San Francisco, California, US");
  assert.equal(companyLocation({ city: null, state: "", country: "US" }), "US");
  assert.equal(companyLocation({}), "");
  assert.equal(companyLocation("Austin, Texas"), "Austin, Texas");
  assert.equal(companyLocation(null), "");
  assert.equal(pickCompany({ companyName: "Paradigm", location: { city: "San Francisco", state: "California", country: "US" } }).location, "San Francisco, California, US");
});

test("company panel: the location from the saved summary shows under the name", async () => {
  const { dom, restore } = installDom();
  try {
    const paradigm = { companyName: "Paradigm", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] }, location: { city: "San Francisco", state: "California", country: "US" } };
    saveSummary(dom, paradigm);
    const buzz = fakeBuzz({ respond: companyApi([paradigm]) });
    const { panel } = await openCompanyPanel(buzz, dom, "company:paradigm.xyz");
    assert.equal(present(panel().querySelector("[data-company-location]")).textContent, "San Francisco, California, US");
  } finally {
    restore();
  }
});

test("company panel: People at <Company> lists people from the history (by their current job's website, else the company name) and the team's list (by name); a row opens the person in the panel's place", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
    const at = Date.UTC(2026, 11, 3);
    // Dana works at Northwind Analytics (website northwind.example.com); Sam's profile names the company only; Lee works elsewhere.
    const sam = { fullName: "Sam Ortiz", headline: "Engineer", currentCompanies: ["Northwind Analytics, Inc."] };
    const lee = { fullName: "Lee Park", experience: [{ endDate: null, company: { name: "Northwind Analytics", websiteUrl: "https://other.example" } }] };
    const entry = (handle: string, profile: object) => ({ key: `profile:${handle}`, kind: "profile", value: handle, label: handle, at, profile, sections: "all" });
    dom.window.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([entry("dana-whitfield-demo", fixture), entry("sam-ortiz", sam), entry("lee-park", lee)]));
    const mate: PersonEntry = { key: "profile:kim-lee", kind: "profile", value: "kim-lee", label: "kim-lee", at, profile: { fullName: "Kim Lee", headline: "Sales", currentCompanies: ["northwind analytics"] }, sections: "all" };
    const teamEvents = [{ ...indexEvent([mate]), pubkey: MATE, created_at: at / 1000 }];
    saveSummary(dom, NORTHWIND);
    const buzz = fakeBuzz({ respond: companyApi([NORTHWIND]), teamEvents });
    // The team's list as the page reads it.
    const page = createRoot(present(dom.window.document.getElementById("page")));
    await act(async () => page.render(h(buzz.registered.pages[0].component, {})));
    await flush();
    const { pushed, panel } = await openCompanyPanel(buzz, dom, "company:northwind.example.com");
    const section = present(panel().querySelector("[data-company-people]"));
    assert.equal(present(section.querySelector("h2")).textContent, "People at Northwind Analytics");
    assert.deepEqual([...section.querySelectorAll("[data-person]")].map((row) => htmlElement(row).dataset.person), ["profile:dana-whitfield-demo", "profile:sam-ortiz", "profile:kim-lee"]);
    assert.equal(htmlElement(section.querySelector("[data-person]")).title, "Open Dana Whitfield in Enrich Layer");
    await act(async () => present(section.querySelector("[data-person]")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    assert.deepEqual(pushed, [personPanelTarget("profile:dana-whitfield-demo")]);
    assert.equal(present(panel()).querySelector("[data-empty-detail]"), null, "no empty state with people to show");
    assert.equal(companyNameKey("Northwind Analytics, Inc."), companyNameKey("northwind analytics"));
  } finally {
    restore();
  }
});

test("company panel: Other websites only when the company has alternatives; a free summary never says No more company data; a full profile with nothing beyond the header ends with the logomark and No more company data", async () => {
  const { dom, restore } = installDom();
  try {
    const withAlternatives = { ...NORTHWIND, domain: { resolved: "northwind.example.com", original: "northwind.example.com", alternatives: ["northwind.io"] } };
    saveSummary(dom, withAlternatives);
    const buzz = fakeBuzz({ respond: companyApi([withAlternatives]) });
    let shown = await openCompanyPanel(buzz, dom, "company:northwind.example.com");
    const other = present(shown.panel().querySelector('[data-section="Other websites"]'));
    assert.deepEqual([...other.querySelectorAll("li")].map((li) => li.textContent), ["northwind.io"]);
    assert.equal(shown.panel().querySelector("[data-empty-detail]"), null);
    await act(async () => shown.root.unmount());

    // a summary saved before company pages were kept, for a website the lookup now finds no company page for
    const plain = fakeBuzz({ respond: companyApi([]) });
    dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example.com", at: Date.UTC(2026, 11, 3), company: { ...pickCompany(NORTHWIND), pageUrl: "" } }]));
    shown = await openCompanyPanel(plain, dom, "company:northwind.example.com");
    assert.equal(shown.panel().querySelector('[data-section="Other websites"]'), null);
    assert.equal(shown.panel().querySelector("[data-empty-detail]"), null, "a free summary is not the end of the company's data");
    assert.ok(shown.panel().querySelector("[data-no-company-page]"), "without a company page, it says only the summary is available");
    await act(async () => shown.root.unmount());

    dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example.com", at: Date.UTC(2026, 11, 3),
      company: { name: "Northwind Analytics", domain: { resolved: "northwind.example.com", original: "northwind.example.com", alternatives: [] } }, profile: { name: "Northwind Analytics" } }]));
    shown = await openCompanyPanel(fakeBuzz({ respond: companyApi([]) }), dom, "company:northwind.example.com");
    const empty = present(shown.panel().querySelector("[data-empty-detail]"));
    assert.equal(empty.textContent, "No more company data");
    assert.equal(present(empty.querySelector("svg.el-enrich-detail-empty-mark")).getAttribute("aria-hidden"), "true");
    assert.equal(empty.querySelectorAll("svg polygon").length, 12, "the full-colour logomark");
  } finally {
    restore();
  }
});

test("company panel: Copy website and Copy name each show their own result (Copied, or Couldn't copy) for a moment", async () => {
  const { dom, restore } = installDom();
  try {
    const copied: string[] = [];
    let fail = false;
    Object.defineProperty(dom.window.navigator, "clipboard", { value: { writeText: async (text: string) => { if (fail) throw new Error("denied"); copied.push(text); } }, configurable: true });
    globalThis.navigator = dom.window.navigator;
    saveSummary(dom, NORTHWIND);
    const buzz = fakeBuzz({ respond: companyApi([NORTHWIND]) });
    const { panel } = await openCompanyPanel(buzz, dom, "company:northwind.example.com");
    const button = (what: string) => present(panel()).querySelector(`[data-copy="${what}"] button`) ?? present(panel()).querySelector(`button[data-copy="${what}"]`) ?? present(panel()).querySelector(`[data-copy="${what}"]`);
    assert.deepEqual(["website", "name"].map((what) => present(button(what)).textContent), ["Copy website", "Copy name"]);
    await act(async () => present(button("website")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.deepEqual(copied, ["northwind.example.com"]);
    assert.deepEqual(["website", "name"].map((what) => present(button(what)).textContent), ["Copied", "Copy name"], "only the button used shows a result");
    fail = true;
    await act(async () => present(button("name")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.equal(present(button("name")).textContent, "Couldn't copy");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1600)); });
    assert.deepEqual(["website", "name"].map((what) => present(button(what)).textContent), ["Copy website", "Copy name"], "back after a moment");
  } finally {
    restore();
  }
});

test("company panel: Copy goes through Buzz's own clipboard (ctx.host.writeClipboardText) where the host has it, not the browser's", async () => {
  const { dom, restore } = installDom();
  try {
    const viaBrowser: string[] = [];
    Object.defineProperty(dom.window.navigator, "clipboard", { value: { writeText: async (text: string) => { viaBrowser.push(text); } }, configurable: true });
    globalThis.navigator = dom.window.navigator;
    const viaBuzz: string[] = [];
    let fail = false;
    saveSummary(dom, NORTHWIND);
    const buzz = fakeBuzz({ respond: companyApi([NORTHWIND]), writeClipboardText: async (text) => { if (fail) throw new Error("denied"); viaBuzz.push(text); } });
    const { panel } = await openCompanyPanel(buzz, dom, "company:northwind.example.com");
    const button = (what: string) => present(panel()).querySelector(`[data-copy="${what}"] button`) ?? present(panel()).querySelector(`button[data-copy="${what}"]`) ?? present(panel()).querySelector(`[data-copy="${what}"]`);
    await act(async () => present(button("website")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.deepEqual([viaBuzz, viaBrowser], [["northwind.example.com"], []]);
    assert.equal(present(button("website")).textContent, "Copied");
    fail = true;
    await act(async () => present(button("name")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.equal(present(button("name")).textContent, "Couldn't copy", "Buzz's refusal is shown, with no second try in the browser");
    assert.deepEqual(viaBrowser, []);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1600)); });
  } finally {
    restore();
  }
});

test("person panel: a profile with no optional sections ends with the logomark and No more profile data", async () => {
  const { dom, restore } = installDom();
  try {
    const at = Date.UTC(2026, 11, 3);
    dom.window.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "profile:sam-ortiz", kind: "profile", value: "sam-ortiz", label: "sam-ortiz", at, profile: { fullName: "Sam Ortiz" }, sections: "all" }]));
    const buzz = fakeBuzz({ respond: () => ok(fixture) });
    const { panel } = await openCompanyPanel(buzz, dom, "profile:sam-ortiz");
    assert.equal(present(panel().querySelector("[data-empty-detail]")).textContent, "No more profile data");
    dom.window.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "profile:dana-whitfield-demo", kind: "profile", value: "dana-whitfield-demo", label: "dana-whitfield-demo", at, profile: fixture, sections: "all" }]));
    const full = await openCompanyPanel(fakeBuzz({ respond: () => ok(fixture) }), dom, "profile:dana-whitfield-demo");
    assert.equal(full.panel().querySelector("[data-empty-detail]"), null, "a profile with sections has none");
  } finally {
    restore();
  }
});
