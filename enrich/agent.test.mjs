// The enrich_contact agent tool and the Enrich page, against fakes of Buzz's APIs (host, notices, panels).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, ENRICH_CSS, HISTORY_STORAGE, KEY_STORAGE } from "./plugin.js";

// react-dom decides at load time whether a DOM exists (and how to listen for input), so it loads with one present.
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
const fullFixture = JSON.parse(readFileSync(new URL("./fixtures/person-full.json", import.meta.url), "utf8"));
const h = React.createElement;
const RELAY = { status: "ready", scope: "community:me" };

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), clear: () => data.clear(), data };
}

/** Buzz as Enrich sees it: one registered page, tools and instructions, a host that answers with `respond`, and notices that record anything shown (Enrich shows none). */
function fakeBuzz({ respond = () => ({ status: 200, body: JSON.stringify(fixture) }), panels } = {}) {
  const registered = { tools: {}, instructions: [], pages: [] };
  const requests = [];
  const shown = [];
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => RELAY },
    agents: { addTool: (tool) => { registered.tools[tool.name] = tool; }, addInstructions: (item) => registered.instructions.push(item) },
    pages: { register: (page) => registered.pages.push(page) },
    panels,
    reflect: { get: (name) => (name === "notices" ? { show: async (content) => { shown.push(content); return "allow"; } } : undefined) },
  };
  return { ctx, registered, requests, shown };
}

function withStorage(fn) {
  return async () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const storage = memoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
    try { await fn(storage); } finally {
      if (previous) Object.defineProperty(globalThis, "localStorage", previous); else delete globalThis.localStorage;
    }
  };
}

test("agent tool: looks up directly (no confirmation), saves to the history and returns the profile", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz();
  apply(buzz.ctx);
  const tool = buzz.registered.tools.enrich_contact;
  assert.ok(tool, "enrich_contact is registered");
  assert.deepEqual(tool.inputSchema.required, ["identifier"]);
  assert.match(buzz.registered.instructions[0].text, /enrich this contact/);
  const out = JSON.parse(await tool.call({ signal: new AbortController().signal }, {}, { identifier: "https://www.linkedin.com/in/dana-whitfield-demo/?trk=x" }));
  assert.equal(buzz.shown.length, 0, "lookups are free for the team: nothing to confirm");
  assert.doesNotMatch(buzz.registered.instructions[0].text + tool.description, /credit|Allow/i);
  assert.equal(buzz.requests.length, 1);
  assert.match(buzz.requests[0].url, /^https:\/\/api\.enrichlayer\.com\/v3\/person\?profile=dana-whitfield-demo&socialLink=include&phoneNumber=include&personalEmail=include&workEmail=include&careerInsight=include&developerProfile=include&activities=include&maxAgeSeconds=315360000$/,
    "every optional section, any cached age");
  assert.equal(out.name, "Dana Whitfield");
  assert.doesNotMatch(JSON.stringify(out), /credit/i);
  assert.equal("creditCost" in JSON.parse(storage.getItem(HISTORY_STORAGE))[0], false);
  assert.equal(out.linkedin, "https://www.linkedin.com/in/dana-whitfield-demo/");
  const stored = JSON.parse(storage.getItem(HISTORY_STORAGE));
  assert.deepEqual(stored.map((e) => e.key), ["profile:dana-whitfield-demo"]);
  assert.equal(stored[0].profile.fullName, "Dana Whitfield");
  assert.equal(stored[0].sections, "all");
}));

test("agent tool: returns the full profile (contact details, every section, the newest 20 posts) and asks for a full summary", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz({ respond: () => ({ status: 200, body: JSON.stringify(fullFixture) }) });
  apply(buzz.ctx);
  const tool = buzz.registered.tools.enrich_contact;
  const text = await tool.call({}, {}, { identifier: "dana-whitfield-demo" });
  const out = JSON.parse(text);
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
  apply(buzz.ctx);
  const call = (identifier) => buzz.registered.tools.enrich_contact.call({}, {}, { identifier });
  await assert.rejects(call("not an identifier"), /Enrich: Enter a LinkedIn profile URL/);
  await assert.rejects(call("a@b.co"), /not added an Enrich Layer API key/);
  storage.setItem(KEY_STORAGE, "sk_test");
  await assert.rejects(call("https://www.linkedin.com/company/acme/"), /not a person's profile/);
  assert.equal(buzz.shown.length, 0);
  assert.equal(buzz.requests.length, 0);
}));

test("agent tool: an API error is reported with its state and recorded as a failed lookup (no profile); a refused key gives its plain title and Enrich Layer's reason", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz({ respond: () => ({ status: 404, body: JSON.stringify({ code: 404, name: "Not Found", description: "Person not found" }) }) });
  apply(buzz.ctx);
  await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "nobody@example.com" }), /Enrich: No profile found\. Person not found/);
  assert.equal(buzz.requests.length, 1);
  const [failed] = JSON.parse(storage.getItem(HISTORY_STORAGE));
  assert.deepEqual({ key: failed.key, error: failed.error, profile: failed.profile }, { key: "email:nobody@example.com", error: { kind: "not-found", message: "Person not found" }, profile: undefined });
  const refused = fakeBuzz({ respond: () => ({ status: 403, body: JSON.stringify({ code: 403, name: "Forbidden", description: "Account has been suspended. Please email support@enrichlayer.com for more information." }) }) });
  apply(refused.ctx);
  await assert.rejects(refused.registered.tools.enrich_contact.call({}, {}, { identifier: "a@b.co" }),
    { message: "Enrich: Account suspended: Account has been suspended. Please email support@enrichlayer.com for more information." });
}));

// ---- The page, rendered with jsdom ----

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const keys = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"];
  const previous = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  return { dom, restore() { for (const k of keys) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else delete globalThis[k]; } dom.window.close(); } };
}

/** Buzz's panel workspace as a plain tab list: enough to see which profile the panel shows. */
const fakePanels = { ui: {
  useSplit: () => ({ ref: null, handle: null }),
  Workspace: ({ items, value }) => h("div", { "data-workspace": "" }, items.map((item) => h("span", { key: item.id, role: "tab", "aria-selected": item.id === value }, item.label)), items.find((item) => item.id === value)?.content),
} };

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("page: search adds to the top of the history and opens the profile in the panel; errors show their state", async () => {
  const { dom, restore } = installDom();
  try {
    let status = 200;
    const buzz = fakeBuzz({ panels: fakePanels, respond: () => (status === 200 ? { status, headers: { "x-enrichlayer-credit-cost": "1" }, body: JSON.stringify(fixture) } : { status, body: JSON.stringify({ code: status, description: "Rate limit exceeded. See https://enrichlayer.com/docs/guides/rate-limits" }) }) });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: Date.now() - 3_600_000, sections: "all", profile: { fullName: "Old Lookup", headline: "Earlier" } }]));
    apply(buzz.ctx);
    const page = buzz.registered.pages[0];
    assert.equal(page.title, "Enrich");
    const root = createRoot(dom.window.document.getElementById("root"));
    await act(async () => root.render(h(page.component, {})));
    const doc = dom.window.document;
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Old Lookup"]);
    // Linear's page layout: header, one toolbar row (search field with its icon inside, Look up, Settings), caption, list.
    const page$ = doc.querySelector("[data-el-enrich] > .el-enrich-page");
    assert.deepEqual([...page$.children].map((n) => n.className || n.tagName), ["el-enrich-head", "el-enrich-toolbar", "SECTION"]);
    assert.equal(page$.querySelector(".el-enrich-head h1").textContent, "Enrich");
    const toolbar = page$.querySelector(".el-enrich-toolbar");
    assert.ok(toolbar.querySelector('form[role="search"] label.el-enrich-search > svg + input[type="search"]'), "the icon sits inside the field");
    assert.equal(toolbar.querySelector('form[role="search"] button[type="submit"]').textContent, "Look up");
    assert.equal(toolbar.querySelector("details.el-enrich-menu > summary").textContent, "Settings");
    assert.equal(doc.querySelector(".el-enrich-caption h2").textContent, "History · 1");
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-list-head span")].map((n) => n.textContent), ["", "Name", "Title", "Company", "LinkedIn or email", "Looked up"]);
    assert.deepEqual([...doc.querySelector(".el-enrich-item").children].map((n) => n.className.split(" ")[0]),
      ["el-enrich-avatar", "el-enrich-name", "el-enrich-headline", "el-enrich-company", "el-enrich-id", "el-enrich-time"]);
    const input = doc.querySelector('input[type="search"]');
    const type = async (value) => act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await type("linkedin.com/in/dana-whitfield-demo/");
    assert.equal(doc.querySelector(".el-enrich-hint").textContent, "LinkedIn profile · linkedin.com/in/dana-whitfield-demo");
    assert.ok(doc.querySelector(".el-enrich-search button.el-enrich-clear"), "× clears a typed value");
    await act(async () => doc.querySelector('form[role="search"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(buzz.shown.length, 0, "no confirmation");
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000", "the page accepts any cached age");
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Dana Whitfield", "Old Lookup"]);
    assert.equal(doc.querySelector(".el-enrich-search button.el-enrich-clear"), null, "the field empties after a lookup");
    const panel = doc.querySelector("[data-workspace]");
    assert.ok(panel, "the panel opened");
    assert.equal(panel.querySelector('[role="tab"]').textContent, "Dana Whitfield");
    assert.deepEqual([...panel.querySelectorAll("h2")].map((n) => n.textContent).slice(0, 4), ["About", "Contact", "Experience", "Education"]);
    assert.equal(panel.querySelector('a[href="https://www.linkedin.com/in/dana-whitfield-demo/"]').textContent, "Open LinkedIn profile");
    assert.equal(panel.querySelector("[data-updated]").textContent, "Data from Nov 28, 2026 · last change noticed Nov 20, 2026");
    assert.ok([...panel.querySelectorAll(".el-enrich-links span")].some((n) => n.textContent === "Used 1 credit"), "the reported cost shows quietly");
    assert.equal(JSON.parse(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].creditCost, 1);
    // A failed lookup shows its state in the panel and in its row, and is kept in the history without a profile.
    status = 429;
    await type("nobody@example.com");
    await act(async () => doc.querySelector('form[role="search"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(doc.querySelector("[data-workspace] [data-error]").getAttribute("data-error"), "rate-limit");
    assert.match(doc.querySelector("[data-workspace] [role=alert] strong").textContent, /Too many lookups/);
    assert.equal(doc.querySelector('.el-enrich-item[data-state="error"] .el-enrich-headline').textContent, "Too many lookups");
    // The caption counts every row shown, the failed one included, and says how many failed.
    assert.equal(doc.querySelectorAll(".el-enrich-item").length, 3);
    assert.equal(doc.querySelector(".el-enrich-caption h2").textContent, "History · 3");
    assert.equal(doc.querySelector(".el-enrich-hint").textContent, "1 failed");
    assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(HISTORY_STORAGE)).map((e) => [e.key, Boolean(e.profile), e.error?.kind]),
      [["email:nobody@example.com", false, "rate-limit"], ["profile:dana-whitfield-demo", true, undefined], ["email:old@example.com", true, undefined]]);
    // Clicking an older row opens it beside the others.
    await act(async () => [...doc.querySelectorAll(".el-enrich-item")].find((b) => b.textContent.includes("Old Lookup")).click());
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
    apply(buzz.ctx);
    const root = createRoot(dom.window.document.getElementById("root"));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    assert.equal(doc.querySelector('input[type="search"]').disabled, true);
    const key = doc.querySelector('input[type="password"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(key, "sk_live_1");
      key.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => key.form.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    assert.equal(globalThis.localStorage.getItem(KEY_STORAGE), "sk_live_1");
    assert.equal(doc.querySelector('input[type="search"]').disabled, false);
    assert.equal(doc.querySelector('input[type="password"]'), null, "the card closes once the key is saved");
    // The key and Clear history live in the Settings menu beside the search, drawn while it is open.
    const menu = doc.querySelector(".el-enrich-toolbar details.el-enrich-menu");
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    assert.deepEqual([...menu.querySelectorAll(".el-enrich-menu-popup button.el-enrich-menu-item")].map((b) => b.textContent), ["Remove key", "Clear history"]);
    assert.ok(menu.querySelector('.el-enrich-menu-popup input[type="password"]'));
    await act(async () => menu.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    assert.equal(menu.open, false, "Escape closes the menu");
    assert.equal(menu.querySelector(".el-enrich-menu-popup"), null);
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    await act(async () => [...menu.querySelectorAll("button")].find((b) => b.textContent === "Remove key").click());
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
    apply(buzz.ctx);
    const root = createRoot(dom.window.document.getElementById("root"));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    const input = doc.querySelector('input[type="search"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, "dana-whitfield-demo");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => doc.querySelector('form[role="search"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    const notice = doc.querySelector("[data-workspace] [data-error]");
    assert.equal(notice.getAttribute("data-error"), "stale");
    assert.equal(notice.querySelector("strong").textContent, "No profile available");
    assert.equal(notice.querySelectorAll("button").length, 0, "no Use the cached profile button");
    assert.doesNotMatch(notice.textContent, /cached|maxAgeSeconds/i);
    assert.equal(buzz.requests.length, 1, "no retry");
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000");
    await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "dana-whitfield-demo" }),
      { message: "Enrich: No profile available. Enrich Layer could not return a profile for this person just now. Try again later." });
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("maxAgeSeconds"), "315360000");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("styles: the page is full width and the search field has one focus ring", () => {
  const rule = (selector) => ENRICH_CSS.split("\n").find((line) => line.includes(selector)) ?? "";
  assert.match(rule(".el-enrich-page {"), /width: 100%/);
  assert.doesNotMatch(rule(".el-enrich-page {"), /max-width/);
  assert.doesNotMatch(ENRICH_CSS, /el-enrich-page[^\n]*max-width/);
  // The pill's border is the ring; the input inside it never draws its own outline, even when focus-visible.
  assert.match(rule(".el-enrich-search:focus-within"), /border-color: var\(--border-focus/);
  assert.match(rule(".el-enrich-search input:focus-visible"), /outline: none !important/);
  assert.match(rule(":focus-visible { outline: 2px"), /:is\(button, a, summary, \[role=button\]\)/);
  assert.doesNotMatch(rule(":focus-visible { outline: 2px"), /input/);
});
