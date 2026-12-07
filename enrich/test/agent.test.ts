// The enrich_contact agent tool and the Enrich page, against fakes of Buzz's APIs (host, notices, panels).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, ASK_AGENT_STORAGE, COMPANY_HISTORY_STORAGE, COMPANY_RESOLVE_URL, ENRICH_CSS, HISTORY_STORAGE, KEY_STORAGE, PRIVACY_URL, TEAM_SHARING_STORAGE, TERMS_URL, VIEW_STORAGE } from "./plugin.ts";
import { anchorElement, detailsElement, formControl, host, htmlElement, inputElement, parsed, present } from "./support.ts";
import type { PanelWorkspaceProps } from "../src/standard/host.ts";
import type { PersonProfile } from "../src/types.ts";
import type { HostRequest } from "@buzz/author";
import type { AgentInstructions, NoticeContent } from "../src/standard/host.ts";
import type { Registered, RegisteredPage, Saved, Tool } from "./support.ts";
// This suite covers team sharing on and the agent without confirmation; defaults.test.ts covers the defaults.

// react-dom decides at load time whether a DOM exists (and how to listen for input), so it loads with one present.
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
// a fixture recorded from the API: a PersonProfile
const companyFixture = JSON.parse(readFileSync(new URL("./fixtures/company-full.json", import.meta.url), "utf8")) as object;
const fullFixture = JSON.parse(readFileSync(new URL("./fixtures/person-full.json", import.meta.url), "utf8")) as PersonProfile;
const h = React.createElement;
const RELAY = { status: "ready", scope: "community:me" };

function memoryStorage() {
  const data = new Map([[ASK_AGENT_STORAGE, "off"], [TEAM_SHARING_STORAGE, "on"]]);
  return { getItem: (k: string) => (data.has(k) ? data.get(k) ?? null : null), setItem: (k: string, v: unknown) => data.set(k, String(v)), removeItem: (k: string) => data.delete(k), clear: () => data.clear(), data };
}

/** Buzz as Enrich sees it: one registered page, tools and instructions, a host that answers with `respond`, and notices that record anything shown (Enrich shows none). */
/** How a test sets up the fake Buzz: how the host answers, and Buzz's panels when the page has them. */
type FakeOptions = Readonly<{ respond?: (req: HostRequest) => unknown; panels?: object }>;
/** What enrich_contact answers, as far as these tests read it. */
type ContactAnswer = Readonly<{
  name: string; source: string; postsOmitted?: number;
  profile: Readonly<{
    contactInformation: Readonly<{ emails: readonly Readonly<{ email: string }>[]; phoneNumbers: readonly string[] }>;
    experience: readonly Readonly<{ description: string }>[];
    activities: Readonly<{ posts: readonly Readonly<{ title: string }>[] }>;
  }>;
}>;
function fakeBuzz({ respond = () => ({ status: 200, body: JSON.stringify(fixture) }), panels }: FakeOptions = {}) {
  const registered: Pick<Registered, "tools" | "instructions" | "pages"> = { tools: {}, instructions: [], pages: [] };
  const requests: HostRequest[] = [];
  const shown: NoticeContent[] = [];
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req: HostRequest) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => RELAY },
    agents: { addTool: (tool: Tool) => { registered.tools[tool.name] = tool; }, addInstructions: (item: AgentInstructions) => registered.instructions.push(item) },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page) },
    panels,
    reflect: { get: (name: string) => (name === "notices" ? { show: async (content: NoticeContent) => { shown.push(content); return "allow"; } } : undefined) },
  };
  return { ctx, registered, requests, shown };
}

function withStorage(fn: (storage: ReturnType<typeof memoryStorage>) => Promise<void> | void) {
  return async () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const storage = memoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
    try { await fn(storage); } finally {
      if (previous) Object.defineProperty(globalThis, "localStorage", previous); else Reflect.deleteProperty(globalThis, "localStorage");
    }
  };
}

test("agent tool: with asking turned off, looks up directly (no confirmation), saves to the history and returns the profile", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz();
  apply(host(buzz.ctx));
  const tool = buzz.registered.tools.enrich_contact;
  assert.ok(tool, "enrich_contact is registered");
  assert.deepEqual(tool.inputSchema.required, ["identifier"]);
  assert.match(buzz.registered.instructions[0].text, /enrich this contact/);
  const out = parsed<ContactAnswer>(await tool.call({ signal: new AbortController().signal }, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/?trk=x" }));
  assert.equal(buzz.shown.length, 0, "with Ask before my agent looks someone up turned off, nothing asks first");
  assert.match(tool.description, /needs-confirmation/);
  assert.match(buzz.registered.instructions[0].text, /needs-confirmation/);
  assert.equal(buzz.requests.length, 1);
  assert.match(buzz.requests[0].url, /^https:\/\/api\.enrichlayer\.com\/v3\/person\?profile=https%3A%2F%2Fwww\.example\.com%2Fin%2Fdana-whitfield-demo%2F%3Ftrk%3Dx&socialLink=include&phoneNumber=include&personalEmail=include&workEmail=include&careerInsight=include&developerProfile=include&activities=include&maxAgeSeconds=315360000$/,
    "every optional section, any cached age");
  assert.equal(out.name, "Dana Whitfield");
  assert.doesNotMatch(JSON.stringify(out), /credit/i);
  assert.equal("creditCost" in parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE))[0], false);
  const stored = parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE));
  assert.deepEqual(stored.map((e) => e.key), ["profile:dana-whitfield-demo"]);
  assert.equal(stored[0].profile.fullName, "Dana Whitfield");
  assert.equal(stored[0].sections, "all");
}));

test("agent tool: returns the full profile (contact details, every section, the newest 20 posts) and asks for a full summary", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz({ respond: () => ({ status: 200, body: JSON.stringify(fullFixture) }) });
  apply(host(buzz.ctx));
  const tool = buzz.registered.tools.enrich_contact;
  const text = await tool.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/" });
  const out = parsed<ContactAnswer>(text);
  assert.doesNotMatch(text, /\n/, "compact JSON");
  assert.equal(out.profile.contactInformation.emails[0].email, "dana@northwind.example.com");
  assert.deepEqual(out.profile.contactInformation.phoneNumbers, ["+1 512 555 0142"]);
  assert.equal(out.profile.experience.length, 3);
  assert.equal(out.profile.experience[2].description, "Advises on data sharing standards.");
  for (const field of ["education", "certifications", "accomplishments", "languages", "interests", "groups", "recommendations", "developerProfile", "careerInsight",
    "similarNames", "relatedProfiles", "volunteering", "socialPresence", "headlineOverTime", "meta"]) assert.ok(field in out.profile, field);
  assert.equal(out.profile.activities.posts.length, 20, "the newest 20 posts");
  assert.equal(out.profile.activities.posts[0].title, "Post 1: notes on data partnerships", "newest first");
  assert.equal(out.postsOmitted, 5);
  assert.doesNotMatch(text, /media\.example\.com|logoUrl|coordinates/, "no images or coordinates");
  assert.doesNotMatch(text, /:null|\[\]/, "no empty fields");
  const instructions = buzz.registered.instructions[0].text;
  assert.match(instructions, /full summary/);
  assert.match(instructions, /career history with companies, titles and dates; education; skills/);
  assert.match(instructions, /contact details/);
  assert.match(instructions, /follow-up questions .* without calling enrich_contact again/);
}));

test("agent tool: bad input and a missing key fail without a request", withStorage(async (storage) => {
  const buzz = fakeBuzz();
  apply(host(buzz.ctx));
  const call = (identifier: string) => buzz.registered.tools.enrich_contact.call({}, {}, { identifier });
  await assert.rejects(call("not an identifier"), /Enrich Layer: Enter a work email or a profile URL/);
  await assert.rejects(call("a@b.co"), /not added an Enrich Layer API key/);
  storage.setItem(KEY_STORAGE, "sk_test");
  await assert.rejects(call("https://www.example.com/company/acme/"), /Enter a work email or a profile URL/);
  assert.equal(buzz.shown.length, 0);
  assert.equal(buzz.requests.length, 0);
}));

test("agent tool: an API error is reported with its state and recorded as a failed lookup (no profile); a refused key gives its plain title and Enrich Layer's reason", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz({ respond: () => ({ status: 404, body: JSON.stringify({ code: 404, name: "Not Found", description: "Person not found" }) }) });
  apply(host(buzz.ctx));
  await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "nobody@example.com" }), /Enrich Layer: No profile found\. Person not found/);
  assert.equal(buzz.requests.length, 1);
  const [failed] = parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE));
  assert.deepEqual({ key: failed.key, error: failed.error, profile: failed.profile }, { key: "email:nobody@example.com", error: { kind: "not-found", message: "Person not found" }, profile: undefined });
  const refused = fakeBuzz({ respond: () => ({ status: 403, body: JSON.stringify({ code: 403, name: "Forbidden", description: "Account has been suspended. Please email support@enrichlayer.com for more information." }) }) });
  apply(host(refused.ctx));
  await assert.rejects(refused.registered.tools.enrich_contact.call({}, {}, { identifier: "a@b.co" }),
    { message: "Enrich Layer: Account suspended: Account has been suspended. Please email support@enrichlayer.com for more information." });
}));

// ---- The page, rendered with jsdom ----

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const keys = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
  return { dom, restore() { for (const k of keys) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}

/** Buzz's panel workspace as a plain tab list: enough to see which profile the panel shows. */
const fakePanels = { ui: {
  useSplit: () => ({ ref: null, handle: null }),
  Workspace: ({ items, value }: PanelWorkspaceProps) => h("div", { "data-workspace": "" }, items.map((item) => h("span", { key: item.id, role: "tab", "aria-selected": item.id === value }, item.label)), items.find((item) => item.id === value)?.content),
} };

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("page: search adds to the top of the history and opens the profile in the panel; errors show their state", async () => {
  const { dom, restore } = installDom();
  try {
    let status = 200;
    const buzz = fakeBuzz({ panels: fakePanels, respond: () => (status === 200 ? { status, headers: { "x-enrichlayer-credit-cost": "1" }, body: JSON.stringify(fixture) } : { status, body: JSON.stringify({ code: status, description: "Rate limit exceeded. See https://enrichlayer.com/docs/guides/rate-limits" }) }) });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: Date.now() - 3_600_000, sections: "all", profile: { fullName: "Old Lookup", headline: "Earlier" } }]));
    apply(host(buzz.ctx));
    const page = buzz.registered.pages[0];
    assert.equal(page.title, "Enrich Layer");
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(page.component, {})));
    const doc = dom.window.document;
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Old Lookup"]);
    // Page layout: header, one toolbar row (search field with its icon inside, Look up, Settings), caption, list.
    const page$ = present(doc.querySelector("[data-el-enrich] > .el-enrich-page"));
    assert.deepEqual([...page$.children].map((n) => n.className || n.tagName), ["el-enrich-head", "el-enrich-toolbar", "SECTION"]);
    assert.equal(present(page$.querySelector(".el-enrich-head h1 svg")).getAttribute("aria-label"), "Enrich Layer");
    const toolbar = present(page$.querySelector(".el-enrich-toolbar"));
    assert.ok(toolbar.querySelector('form[role="search"] label.el-enrich-search > svg + input[type="search"]'), "the icon sits inside the field");
    assert.equal(present(toolbar.querySelector('form[role="search"] button[type="submit"]')).textContent, "Look up");
    const summary = present(toolbar.querySelector(".el-enrich-tools details.el-enrich-menu > summary"));
    assert.deepEqual([summary.getAttribute("aria-label"), summary.getAttribute("title"), summary.textContent], ["Settings", "Settings", ""], "Settings is a gear icon button");
    assert.deepEqual([...toolbar.querySelectorAll(".el-enrich-tools .el-enrich-segmented button")].map((b) => [b.getAttribute("aria-label"), htmlElement(b).title, b.textContent]),
      [[null, "Your lookups and your team's", "All"], [null, "Your lookups", "Mine"], [null, "Team lookups", "Team"]], "All | Mine | Team are spelled out, with tooltips");
    assert.equal(doc.querySelector(".el-enrich-caption h2"), null, "no History heading");
    assert.deepEqual([...present(doc.querySelector("section > .el-enrich-caption")).children].map((n) => n.className || n.tagName), ["el-enrich-segmented", "el-enrich-hint"], "the kind filter, then the status");
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-list-head span")].map((n) => n.textContent), ["", "Name", "Type", "Title", "Looked up by", "Date"]);
    assert.deepEqual([...present(doc.querySelector(".el-enrich-item")).children].map((n) => n.className.split(" ")[0]),
      ["el-enrich-avatar", "el-enrich-name", "el-enrich-type", "el-enrich-headline", "el-enrich-by", "el-enrich-time"]);
    assert.equal(present(doc.querySelector(".el-enrich-item .el-enrich-by")).textContent, "You", "your own lookup, in All");
    const input = present(doc.querySelector('input[type="search"]'));
    const type = async (value: string) => act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await type("example.com/in/dana-whitfield-demo/");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "Profile · dana-whitfield-demo");
    assert.ok(doc.querySelector(".el-enrich-search button.el-enrich-clear"), "× clears a typed value");
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(buzz.shown.length, 0, "no confirmation");
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000", "the page accepts any cached age");
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Dana Whitfield", "Old Lookup"]);
    assert.equal(doc.querySelector(".el-enrich-search button.el-enrich-clear"), null, "the field empties after a lookup");
    const panel = present(doc.querySelector("[data-workspace]"));
    assert.ok(panel, "the panel opened");
    assert.equal(present(panel.querySelector('[role="tab"]')).textContent, "Dana Whitfield");
    assert.deepEqual([...panel.querySelectorAll("h2")].map((n) => n.textContent).slice(0, 4), ["About", "Contact", "Experience", "Education"]);
    assert.equal(panel.querySelector('a[href*="/in/"]'), null, "the panel never links a profile URL");
    assert.equal(present(panel.querySelector("[data-updated]")).textContent, "Data from Nov 28, 2026 · last change noticed Nov 20, 2026");
    assert.ok([...panel.querySelectorAll(".el-enrich-links span")].some((n) => n.textContent === "Used 1 credit"), "the reported cost shows quietly");
    assert.equal(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].creditCost, 1);
    assert.match(present(panel.querySelector(".el-enrich-links [data-duration]")).textContent, /^Took \d+(\.\d)? s$/, "how long Enrich Layer took");
    assert.ok(Number.isFinite(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].durationMs), "kept with the lookup");
    // A failed lookup shows its state in the panel and in its row, and is kept in the history without a profile.
    status = 429;
    await type("nobody@example.com");
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(present(doc.querySelector("[data-workspace] [data-error]")).getAttribute("data-error"), "rate-limit");
    assert.match(present(doc.querySelector("[data-workspace] [role=alert] strong")).textContent, /Too many lookups/);
    assert.equal(present(doc.querySelector('.el-enrich-item[data-state="error"] .el-enrich-headline')).textContent, "Too many lookups");
    // The caption counts every row shown, the failed one included, and says how many failed.
    assert.equal(doc.querySelectorAll(".el-enrich-item").length, 3);
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "1 failed");
    assert.deepEqual(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE)).map((e) => [e.key, Boolean(e.profile), e.error?.kind]),
      [["email:nobody@example.com", false, "rate-limit"], ["profile:dana-whitfield-demo", true, undefined], ["email:old@example.com", true, undefined]]);
    // Clicking an older row opens it beside the others.
    await act(async () => htmlElement([...doc.querySelectorAll(".el-enrich-item")].find((b) => present(b.textContent).includes("Old Lookup"))).click());
    assert.deepEqual([...doc.querySelectorAll('[role="tab"]')].map((t) => t.textContent), ["Dana Whitfield", "nobody@example.com", "Old Lookup"]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: without a key the settings card asks for one; saving it enables search", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz({ panels: fakePanels });
    apply(host(buzz.ctx));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    assert.equal(formControl(doc.querySelector('input[type="search"]')).disabled, true);
    const key = inputElement(doc.querySelector('input[type="password"]'));
    // The key card says that adding a key accepts Enrich Layer's terms, with both documents opening in the browser.
    const termsLinks = (scope: ParentNode) => [...scope.querySelectorAll("[data-terms] a")].map(anchorElement).map((a) => [a.textContent, a.getAttribute("href"), a.target, a.rel]);
    const browserLinks = [["Terms of Use", TERMS_URL, "_blank", "noopener noreferrer"], ["Privacy Policy", PRIVACY_URL, "_blank", "noopener noreferrer"]];
    const cardTerms = present(doc.querySelector(".el-enrich-card [data-terms]"));
    assert.equal(cardTerms.textContent, "By adding a key you agree to the Enrich Layer Terms of Use and Privacy Policy.");
    assert.ok(cardTerms.classList.contains("el-enrich-note"));
    assert.deepEqual(termsLinks(present(doc.querySelector(".el-enrich-card"))), browserLinks);
    await act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(key, "sk_test_1");
      key.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => present(key.form).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    assert.equal(globalThis.localStorage.getItem(KEY_STORAGE), "sk_test_1");
    assert.equal(formControl(doc.querySelector('input[type="search"]')).disabled, false);
    assert.equal(doc.querySelector('input[type="password"]'), null, "the card closes once the key is saved");
    // The key and Clear history live in the Settings menu beside the search, drawn while it is open.
    const menu = detailsElement(doc.querySelector(".el-enrich-toolbar details.el-enrich-menu"));
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    assert.deepEqual([...menu.querySelectorAll(".el-enrich-menu-popup button.el-enrich-menu-item")].map((b) => b.textContent), ["Remove key", "Clear history"]);
    // The same two links close the Settings menu.
    const popup = present(menu.querySelector(".el-enrich-menu-popup"));
    assert.equal(present(popup.lastElementChild).textContent, "Enrich Layer Terms of Use and Privacy Policy.");
    assert.deepEqual(termsLinks(popup), browserLinks);
    assert.ok(menu.querySelector('.el-enrich-menu-popup input[type="password"]'));
    await act(async () => menu.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    assert.equal(menu.open, false, "Escape closes the menu");
    assert.equal(menu.querySelector(".el-enrich-menu-popup"), null);
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    await act(async () => present([...menu.querySelectorAll("button")].find((b) => b.textContent === "Remove key")).click());
    assert.equal(globalThis.localStorage.getItem(KEY_STORAGE), null);
    assert.ok(doc.querySelector(".el-enrich-card input[type=password]"), "without a key the page asks for one again");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page and agent: a 409 shows a plain message, no cached-profile button and no retry", async () => {
  const { dom, restore } = installDom();
  try {
    const conflict = { code: 409, name: "Conflict", description: "A fresh profile could not be fetched; a cached profile exists but is older than the requested maxAgeSeconds. Retry the request, or raise maxAgeSeconds to accept the cached profile.", cachedProfileAgeSeconds: 5184000 };
    const buzz = fakeBuzz({ panels: fakePanels, respond: () => ({ status: 409, body: JSON.stringify(conflict) }) });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    apply(host(buzz.ctx));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    const input = present(doc.querySelector('input[type="search"]'));
    await act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, "https://www.example.com/in/dana-whitfield-demo/");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    const notice = present(doc.querySelector("[data-workspace] [data-error]"));
    assert.equal(notice.getAttribute("data-error"), "stale");
    assert.equal(present(notice.querySelector("strong")).textContent, "No profile available");
    assert.equal(notice.querySelectorAll("button").length, 0, "no Use the cached profile button");
    assert.doesNotMatch(notice.textContent, /cached|maxAgeSeconds/i);
    assert.equal(buzz.requests.length, 1, "no retry");
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000");
    await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/" }),
      { message: "Enrich Layer: No profile available. Enrich Layer could not return a profile for this person just now. Try again later." });
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("maxAgeSeconds"), "315360000");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: the kind filter is All (people and companies by time, each marked), People or Companies, and is remembered with whose lookups", async () => {
  const { dom, restore } = installDom();
  try {
    const now = Date.now();
    const person = (value: string, name: string, at: number) => ({ key: `email:${value}`, kind: "email", value, label: value, at, sections: "all", profile: { fullName: name } });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([person("new@example.com", "Newest Person", now - 60_000), person("old@example.com", "Oldest Person", now - 3 * 60_000)]));
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example", at: now - 2 * 60_000, company: { name: "Northwind", domain: "northwind.example" } }]));
    const render = async () => {
      const buzz = fakeBuzz();
      apply(host(buzz.ctx));
      const root = createRoot(present(dom.window.document.getElementById("root")));
      await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
      return root;
    };
    const doc = dom.window.document;
    const filter = () => [...doc.querySelectorAll("[data-kind-filter] button")].map((b) => `${b.textContent}:${b.getAttribute("aria-pressed")}`);
    const rows = () => [...doc.querySelectorAll(".el-enrich-list .el-enrich-item")].map((n) => `${present(n.querySelector(".el-enrich-type")).textContent} ${present(n.querySelector(".el-enrich-name")).textContent}`);
    const choose = (kind: string) => act(async () => htmlElement(doc.querySelector(`[data-kind-filter] button[data-kind="${kind}"]`)).click());
    let root = await render();
    assert.deepEqual(filter(), ["All:true", "People:false", "Companies:false"]);
    assert.equal(doc.querySelector(".el-enrich-caption h2"), null, "no History heading");
    assert.deepEqual(rows(), ["Person Newest Person", "Company Northwind", "Person Oldest Person"], "one list, newest first, each row marked");
    assert.match(ENRICH_CSS, /\.el-enrich-kind \{ display: inline-block; padding: 0 var\(--space-1h, \.375rem\); border-radius: var\(--radius-pill, 9999px\); background: var\(--affordance-subtle\)/);
    await choose("people");
    assert.deepEqual(filter(), ["All:false", "People:true", "Companies:false"]);
    assert.deepEqual(rows(), ["Person Newest Person", "Person Oldest Person"]);
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "all", kind: "people" });
    await choose("companies");
    assert.deepEqual(rows(), ["Company Northwind"]);
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "all", kind: "companies" });
    await act(async () => htmlElement(doc.querySelector('.el-enrich-segmented button[data-view="team"]')).click());
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "team", kind: "companies" });
    assert.deepEqual(filter(), ["All:false", "People:false", "Companies:true"], "the kind filter stays on top of Team");
    assert.equal(present(doc.querySelector("[data-team-companies]")).textContent, "Companies aren't shared with your team. Yours are under Mine.");
    await act(async () => htmlElement(doc.querySelector('.el-enrich-segmented button[data-view="mine"]')).click());
    await act(async () => root.unmount());
    // A new page opens on the filter last chosen.
    root = await render();
    assert.deepEqual(filter(), ["All:false", "People:false", "Companies:true"]);
    await choose("all");
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "mine", kind: "all" });
    await act(async () => root.unmount());
    // What earlier versions stored opens the same list: "personal" is Mine, "team" is Team, alone or as the view;
    // anything unreadable is All, All.
    const migrations = [["team", "team", "all"], ["personal", "mine", "all"], [JSON.stringify({ view: "personal", kind: "people" }), "mine", "people"],
      [JSON.stringify({ view: "team", kind: "companies" }), "team", "companies"], ["{not json", "all", "all"], [JSON.stringify({ view: "nowhere", kind: "everything" }), "all", "all"]];
    for (const [stored, view, kind] of migrations) {
      globalThis.localStorage.setItem(VIEW_STORAGE, stored);
      root = await render();
      assert.deepEqual([...doc.querySelectorAll(".el-enrich-segmented button[data-view]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => htmlElement(b).dataset.view), [view], stored);
      assert.equal(htmlElement(doc.querySelector("[data-kind-filter] button[aria-pressed=true]")).dataset.kind, kind, stored);
      await act(async () => root.unmount());
    }
  } finally {
    restore();
  }
});

test("styles: the page is full width and the search field has one focus ring", () => {
  const rule = (selector: string) => ENRICH_CSS.split("\n").find((line) => line.includes(selector)) ?? "";
  assert.match(rule(".el-enrich-page {"), /width: 100%/);
  assert.doesNotMatch(rule(".el-enrich-page {"), /max-width/);
  assert.doesNotMatch(ENRICH_CSS, /el-enrich-page[^\n]*max-width/);
  // The pill's border is the ring; the input inside it never draws its own outline, even when focus-visible.
  assert.match(rule(".el-enrich-search:focus-within"), /border-color: var\(--border-focus/);
  assert.match(rule(".el-enrich-search input:focus-visible"), /outline: none !important/);
  assert.match(rule(":focus-visible { outline: 2px"), /:is\(button:not\(\.el-enrich-host-button button, \.el-enrich-host-menu button\), a, summary, \[role=button\]\)/);
  assert.doesNotMatch(rule(":focus-visible { outline: 2px"), /input/);
});

test("page: a company name or website searches companies (no credits), lists them, opens one in the panel and keeps it under Companies", async () => {
  const { dom, restore } = installDom();
  try {
    const companies = [
      { companyName: "Northwind", logoUrl: "https://logos.example.com/n.png", domain: { resolved: "northwind.example", original: "northwind.example", alternatives: [] }, industry: "Software", employeeCount: 1200, location: "Austin, Texas" },
      { companyName: "Northwind Labs", logoUrl: null, domain: { resolved: "labs.example", original: null, alternatives: ["northwind.example"] }, industry: null, employeeCount: null, location: "Berlin" },
      { companyName: "Other Northwind", logoUrl: null, domain: { resolved: "other.example", original: null, alternatives: [] }, industry: null, employeeCount: 5, location: null },
    ];
    const buzz = fakeBuzz({ panels: fakePanels, respond: (req) => (new URL(req.url).pathname === "/v3/company"
      ? { status: 200, headers: { "x-enrichlayer-credit-cost": "1" }, body: JSON.stringify(companyFixture) }
      : new URL(req.url).pathname.endsWith("/company/resolve")
      ? { status: 200, headers: { "x-enrichlayer-credit-cost": "2" }, body: JSON.stringify(new URL(req.url).searchParams.get("company_domain") === "northwind.example" ? { url: "https://network.example/company/northwind" } : { url: null }) }
      : { status: 200, headers: { "x-enrichlayer-credit-cost": "0" }, body: JSON.stringify(companies) }) });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    apply(host(buzz.ctx));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    assert.equal(present(doc.querySelector('input[type="search"]')).getAttribute("placeholder"), "Email, profile URL, company or website");
    const input = present(doc.querySelector('input[type="search"]'));
    const search = async (value: string) => {
      await act(async () => {
        present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, value);
        input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      });
      const hint = present([...doc.querySelectorAll(".el-enrich-hint")].at(-1)).textContent;
      await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      return hint;
    };
    assert.equal(await search("Northwind"), "Company · Northwind · no credits");
    assert.equal(present(buzz.requests.at(-1)).url, "https://api.enrichlayer.com/v3/company/search?q=Northwind");
    const results = () => [...doc.querySelectorAll("[data-company-results] [data-company-row]")].map((n) => n.getAttribute("data-company-row"));
    assert.deepEqual(results(), ["northwind.example", "labs.example", "other.example"]);
    assert.deepEqual([...doc.querySelectorAll("[data-kind-filter] button")].map((b) => `${b.textContent}:${b.getAttribute("aria-pressed")}`), ["All:false", "People:false", "Companies:true"]);
    // A website: the Company Lookup resolves it (2 credits), the one company found is opened at once.
    const requestsBefore = buzz.requests.length;
    assert.equal(await search("https://www.northwind.example/about"), "Website · northwind.example · 2 credits");
    assert.deepEqual(buzz.requests.slice(requestsBefore).map((r) => new URL(r.url).pathname), ["/api/v2/company/resolve", "/v3/company"], "one Company Lookup, then the opened company's full profile");
    assert.equal(present(buzz.requests[requestsBefore]).url, `${COMPANY_RESOLVE_URL}?company_domain=northwind.example`);
    assert.deepEqual(results(), ["northwind.example"]);
    const panel = present(doc.querySelector("[data-workspace]"));
    assert.equal(present(panel.querySelector("[data-company] h1")).textContent, "Brightline Robotics", "named after its full profile once it arrives");
    assert.equal(present(panel.querySelector('[data-company] a[href="https://brightline.example/"]')).textContent, "brightline.example");
    assert.match(panel.textContent, /140 employees/);
    assert.equal(present(panel.querySelector("[data-company] [data-credits]")).textContent, "Used 3 credits", "the profile's credit plus the Company Lookup's two");
    assert.match(present(panel.querySelector("[data-company] [data-duration]")).textContent, /^Took \d+(\.\d)? s$/, "how long the search took");
    assert.deepEqual([...doc.querySelectorAll('section[aria-label="Companies"] > .el-enrich-table [data-company-row]')].map((n) => n.getAttribute("data-company-row")), ["northwind.example"]);
    const tabs = () => doc.querySelectorAll('[data-workspace] [role="tab"]').length;
    const tabsBefore = tabs();
    await search("nowhere.example");
    assert.match(present(doc.querySelector("[data-company-results]")).textContent, /No company with the website nowhere\.example was found/);
    assert.match(present(doc.querySelector("[data-company-results]")).textContent, /Used 2 credits/);
    assert.doesNotMatch(present(doc.querySelector("[data-company-results]")).textContent, /Closest matches/, "no closest matches by name");
    assert.deepEqual(results(), []);
    assert.equal(tabs(), tabsBefore, "no company is opened for a website nobody owns");
    assert.ok(buzz.requests.every((req) => !/\/company\/(logo|search)\?q=nowhere/.test(req.url)), "no logo or name search for the website");
    assert.equal(globalThis.localStorage.getItem("enrichlayer.enrich.history.v1"), null, "companies stay out of the people history (and the team)");
    await act(async () => root.unmount());
    } finally {
    restore();
  }
});
