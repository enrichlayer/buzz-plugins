// The enrich_contact agent tool and the Enrich page, against fakes of Buzz's APIs (host, notices, panels).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import { apply, confirmLookup, lookupNotice, parseIdentifier, HISTORY_STORAGE, KEY_STORAGE, CONFIRM_TIMEOUT_MS } from "./plugin.js";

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
const h = React.createElement;
const RELAY = { status: "ready", scope: "community:me" };

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), clear: () => data.clear(), data };
}

/** Buzz as Enrich sees it: one registered page, tools and instructions, a host that answers with `respond`, notices that answer `answer`. */
function fakeBuzz({ answer = "allow", respond = () => ({ status: 200, body: JSON.stringify(fixture) }), panels } = {}) {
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
    reflect: { get: (name) => (name === "notices" ? { show: async (content) => { shown.push(content); return typeof answer === "function" ? answer(content) : answer; } } : undefined) },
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

test("agent tool: asks first, looks up once on Allow, saves to the history and returns a compact profile", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz();
  apply(buzz.ctx);
  const tool = buzz.registered.tools.enrich_contact;
  assert.ok(tool, "enrich_contact is registered");
  assert.deepEqual(tool.inputSchema.required, ["identifier"]);
  assert.match(buzz.registered.instructions[0].text, /enrich this contact/);
  const out = JSON.parse(await tool.call({ signal: new AbortController().signal }, {}, { identifier: "https://www.linkedin.com/in/dana-whitfield-demo/?trk=x" }));
  assert.equal(buzz.shown.length, 1);
  assert.equal(buzz.shown[0].title, "Look up linkedin.com/in/dana-whitfield-demo with Enrich Layer?");
  assert.equal(buzz.shown[0].description, "Uses Enrich Layer credits");
  assert.deepEqual(buzz.shown[0].actions.map((a) => a.label), ["Cancel", "Allow"]);
  assert.equal(buzz.requests.length, 1);
  assert.match(buzz.requests[0].url, /^https:\/\/api\.enrichlayer\.com\/v3\/person\?profile=dana-whitfield-demo&maxAgeSeconds=2592000$/);
  assert.equal(out.name, "Dana Whitfield");
  assert.equal(out.linkedin, "https://www.linkedin.com/in/dana-whitfield-demo/");
  const stored = JSON.parse(storage.getItem(HISTORY_STORAGE));
  assert.deepEqual(stored.map((e) => e.key), ["profile:dana-whitfield-demo"]);
  assert.equal(stored[0].profile.fullName, "Dana Whitfield");
}));

test("agent tool: Cancel or dismissing does nothing: no request, no credit, no history", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  for (const choice of ["cancel", undefined, null]) {
    const buzz = fakeBuzz({ answer: () => choice });
    apply(buzz.ctx);
    await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "dana@northwind.example.com" }), /did not allow this lookup.*no credits were used/);
    assert.equal(buzz.shown.length, 1);
    assert.equal(buzz.requests.length, 0, String(choice));
    assert.equal(storage.getItem(HISTORY_STORAGE), null);
  }
}));

test("agent tool: bad input and a missing key fail before asking", withStorage(async (storage) => {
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

test("agent tool: an API error after Allow is reported with its state and saves nothing", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const buzz = fakeBuzz({ respond: () => ({ status: 404, body: JSON.stringify({ code: 404, name: "Not Found", description: "Person not found" }) }) });
  apply(buzz.ctx);
  await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "nobody@example.com" }), /Enrich: No profile found\. Person not found/);
  assert.equal(buzz.requests.length, 1);
  assert.equal(storage.getItem(HISTORY_STORAGE), null);
}));

test("confirmation: no notices service, a timeout or a cancelled call all refuse", async () => {
  const id = parseIdentifier("a@b.co");
  await assert.rejects(confirmLookup(undefined, id), /cannot ask the owner/);
  await assert.rejects(confirmLookup({ show: () => new Promise(() => {}) }, id, { timeoutMs: 5 }), /did not answer within two minutes/);
  const call = new AbortController();
  const pending = confirmLookup({ show: () => new Promise(() => {}) }, id, { signal: call.signal });
  call.abort();
  await assert.rejects(pending);
  let dismissed = false;
  await confirmLookup({ show: (_content, { signal }) => { signal.addEventListener("abort", () => { dismissed = true; }); return "allow"; } }, id);
  assert.equal(dismissed, true, "the notice is closed once answered");
  assert.equal(CONFIRM_TIMEOUT_MS, 120_000);
  assert.equal(lookupNotice(id).title, "Look up a@b.co with Enrich Layer?");
});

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
    const buzz = fakeBuzz({ panels: fakePanels, respond: () => (status === 200 ? { status, body: JSON.stringify(fixture) } : { status, body: JSON.stringify({ code: status, description: "Rate limit exceeded. See https://enrichlayer.com/docs/guides/rate-limits" }) }) });
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: Date.now() - 3_600_000, profile: { fullName: "Old Lookup", headline: "Earlier" } }]));
    apply(buzz.ctx);
    const page = buzz.registered.pages[0];
    assert.equal(page.title, "Enrich");
    const root = createRoot(dom.window.document.getElementById("root"));
    await act(async () => root.render(h(page.component, {})));
    const doc = dom.window.document;
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Old Lookup"]);
    const input = doc.querySelector('input[type="search"]');
    const type = async (value) => act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await type("linkedin.com/in/dana-whitfield-demo/");
    assert.equal(doc.querySelector(".el-enrich-hint").textContent, "LinkedIn profile · linkedin.com/in/dana-whitfield-demo");
    await act(async () => doc.querySelector('form[role="search"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(buzz.shown.length, 0, "the person's own lookups need no confirmation");
    assert.deepEqual([...doc.querySelectorAll(".el-enrich-name")].map((n) => n.textContent), ["Dana Whitfield", "Old Lookup"]);
    const panel = doc.querySelector("[data-workspace]");
    assert.ok(panel, "the panel opened");
    assert.equal(panel.querySelector('[role="tab"]').textContent, "Dana Whitfield");
    assert.deepEqual([...panel.querySelectorAll("h2")].map((n) => n.textContent).slice(0, 3), ["About", "Experience", "Education"]);
    assert.equal(panel.querySelector('a[href="https://www.linkedin.com/in/dana-whitfield-demo/"]').textContent, "Open LinkedIn profile");
    assert.ok([...panel.querySelectorAll(".el-enrich-links span")].some((n) => n.textContent === "Data from Nov 28, 2026"));
    // A failed lookup shows its state in the panel and in its row, and is not stored.
    status = 429;
    await type("nobody@example.com");
    await act(async () => doc.querySelector('form[role="search"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(doc.querySelector("[data-workspace] [data-error]").getAttribute("data-error"), "rate-limit");
    assert.match(doc.querySelector("[data-workspace] [role=alert] strong").textContent, /Too many lookups/);
    assert.equal(doc.querySelector('.el-enrich-item[data-state="error"] .el-enrich-meta').textContent, "Too many lookups");
    assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(HISTORY_STORAGE)).map((e) => e.key), ["profile:dana-whitfield-demo", "email:old@example.com"]);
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
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: a 409 offers Use the cached profile, which retries once with a larger maxAgeSeconds", async () => {
  const { dom, restore } = installDom();
  try {
    const conflict = { code: 409, name: "Conflict", description: "A fresh profile could not be fetched; a cached profile exists but is older than the requested maxAgeSeconds. Retry the request, or raise maxAgeSeconds to accept the cached profile.", cachedProfileAgeSeconds: 5184000 };
    const buzz = fakeBuzz({ panels: fakePanels, respond: (req) => (new URL(req.url).searchParams.get("maxAgeSeconds") === "2592000" ? { status: 409, body: JSON.stringify(conflict) } : { status: 200, body: JSON.stringify(fixture) }) });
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
    assert.equal(doc.querySelector("[data-workspace] [data-error]").getAttribute("data-error"), "stale");
    const use = [...doc.querySelectorAll("[data-workspace] button")].find((b) => b.textContent === "Use the cached profile");
    assert.ok(use, "the cached profile is offered");
    assert.match(doc.querySelector("[data-workspace] [data-error]").textContent, /60 days old/);
    assert.equal(buzz.requests.length, 1, "no automatic retry");
    await act(async () => use.click());
    await flush();
    assert.equal(buzz.requests.length, 2);
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("maxAgeSeconds"), "5187600");
    assert.equal(doc.querySelector("[data-workspace] [data-error]"), null);
    assert.equal(doc.querySelector("[data-workspace] h1").textContent, "Dana Whitfield");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});
