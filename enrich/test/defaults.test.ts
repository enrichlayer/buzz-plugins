// Enrich Layer: the defaults a new install starts with (the agent asks before a lookup, team sharing is on) and the
// Enrich Layer name and logo wherever a person sees them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import {
  apply, ASK_AGENT_STORAGE, CONFIRM_TIMEOUT_MS, HISTORY_STORAGE, KEY_STORAGE, PAGE_ICON, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_STORAGE, TEAM_KIND,
  TEAM_SHARING_STORAGE, VIEW_STORAGE, followsTeamDefault, readAskAgent, readTeamDefaults, readTeamSharing,
} from "./plugin.ts";
import { detailsElement, host, htmlElement, inputElement, parsed, present } from "./support.ts";
import type { KeyValueStorage } from "../src/standard/storage.ts";
import type { HostRequest } from "@buzz/author";
import type { OutboxInput, PersonProfile } from "../src/types.ts";
import type { AgentInstructions, NoticeContent } from "../src/standard/host.ts";
import type { Accessory, Answer, ReadFilters, Registered, RegisteredPage, RegisteredPanel, Tool } from "./support.ts";

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");

// a fixture recorded from the API: a PersonProfile
const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8")) as PersonProfile;
/** The manifest fields these tests read. */
type Manifest = Readonly<{ id: string; name: string; description: string; host?: object }>;
// the plugin's own manifest.json, read as JSON: Manifest
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as Manifest;
const h = React.createElement;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function memoryStorage(): KeyValueStorage & Readonly<{ clear: () => void; data: Map<string, string> }> {
  const data = new Map([[KEY_STORAGE, "sk_test"]]);
  return { getItem: (k: string) => (data.has(k) ? data.get(k) ?? null : null), setItem: (k: string, v: unknown) => data.set(k, String(v)), removeItem: (k: string) => data.delete(k), clear: () => data.clear(), data };
}

/** Buzz as Enrich Layer sees it, with a relay whose outbox records what is published and notices that answer `choice`. */
function fakeBuzz({ choice = "lookup", notices = true } = {}) {
  const registered: Registered = { tools: {}, instructions: [], pages: [], panels: [], accessories: [] };
  const requests: HostRequest[] = [];
  const shown: NoticeContent[] = [];
  const sent: OutboxInput[] = [];
  const reads: ReadFilters[] = [];
  const session = {
    viewer: "a".repeat(64),
    outbox: { supports: (kind: number) => kind === TEAM_KIND, send: async (event: OutboxInput) => { sent.push(event); return "id"; } },
    readRemote: async (filters: ReadFilters) => { reads.push(filters); return []; },
  };
  const connection = { status: "ready", scope: "community:me", session };
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req: HostRequest) => { requests.push(req); return { status: 200, headers: { "x-enrichlayer-credit-cost": "1" }, body: JSON.stringify(fixture) }; } },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: (tool: Tool) => { registered.tools[tool.name] = tool; }, addInstructions: (item: AgentInstructions) => registered.instructions.push(item) },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page) },
    panels: { register: (panel: RegisteredPanel) => registered.panels.push(panel) },
    conversation: { registerAccessory: (accessory: Accessory) => registered.accessories.push(accessory) },
    reflect: { get: (name: string) => (name === "notices" && notices ? { show: async (content: NoticeContent) => { shown.push(content); return choice; } } : undefined) },
  };
  return { ctx, registered, requests, shown, sent, reads };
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

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const keys = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
  return { dom, restore() { for (const k of keys) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}

type Buzz = ReturnType<typeof fakeBuzz>;
const call = (buzz: Buzz, args: object) => present(buzz.registered.tools.enrich_contact).call({ signal: new AbortController().signal }, {}, args).then((text) => parsed<Answer>(text));

test("defaults: a new install asks before the agent looks someone up and shares lookups with the community", withStorage(async (storage) => {
  assert.equal(readAskAgent(storage), true);
  assert.equal(readTeamSharing(storage), true);
  storage.setItem(ASK_AGENT_STORAGE, "off");
  storage.setItem(TEAM_SHARING_STORAGE, "off");
  assert.equal(readAskAgent(storage), false);
  assert.equal(readTeamSharing(storage), false);
  storage.setItem(TEAM_SHARING_STORAGE, "on");
  assert.equal(readTeamSharing(storage), true);
  assert.equal(CONFIRM_TIMEOUT_MS, 120_000);
}));

test("ask before my agent looks someone up: the agent's new lookup waits for Look up in a Buzz notice, then runs", withStorage(async () => {
  const buzz = fakeBuzz({ choice: "lookup" });
  apply(host(buzz.ctx));
  const out = await call(buzz, { identifier: "jane@acme.com" });
  assert.equal(buzz.shown.length, 1);
  assert.equal(buzz.shown[0].title, "Look up jane@acme.com with Enrich Layer?");
  assert.match(present(present(buzz.shown[0]).description), /credits from your Enrich Layer account/);
  assert.deepEqual(buzz.shown[0].actions, [{ id: "cancel", label: "Cancel" }, { id: "lookup", label: "Look up", prominent: true }]);
  assert.equal(buzz.requests.length, 1);
  assert.equal(out.name, "Dana Whitfield");
  assert.match(present(out.source), /saved to the owner's history and shared with their Buzz community/);
}));

test("ask before my agent looks someone up: Cancel returns needs-confirmation and looks nothing up", withStorage(async (storage) => {
  const buzz = fakeBuzz({ choice: "cancel" });
  apply(host(buzz.ctx));
  const out = await call(buzz, { identifier: "jane@acme.com" });
  assert.equal(out.status, "needs-confirmation");
  assert.equal(out.identifier, "jane@acme.com");
  assert.match(present(out.message), /did not allow this lookup/);
  assert.equal(buzz.requests.length, 0);
  assert.equal(storage.getItem(HISTORY_STORAGE), null);
}));

test("ask before my agent looks someone up: a Buzz without notices returns needs-confirmation and says how to skip asking", withStorage(async () => {
  const buzz = fakeBuzz({ notices: false });
  apply(host(buzz.ctx));
  const out = await call(buzz, { identifier: "jane@acme.com" });
  assert.equal(out.status, "needs-confirmation");
  assert.match(present(out.message), /Ask before my agent looks someone up/);
  assert.equal(buzz.requests.length, 0);
}));

test("ask before my agent looks someone up: a person already in the history is answered without asking or a request", withStorage(async (storage) => {
  storage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:jane@acme.com", kind: "email", value: "jane@acme.com", label: "jane@acme.com", at: Date.now() - 60_000, profile: fixture }]));
  const buzz = fakeBuzz({ choice: "cancel" });
  apply(host(buzz.ctx));
  const out = await call(buzz, { identifier: "jane@acme.com" });
  assert.equal(buzz.shown.length, 0);
  assert.equal(buzz.requests.length, 0);
  assert.equal(out.name, "Dana Whitfield");
  assert.match(present(out.source), /^From the owner's Enrich Layer history/);
  // refresh: true always asks: it would use credits.
  const refreshed = await call(buzz, { identifier: "jane@acme.com", refresh: true });
  assert.equal(refreshed.status, "needs-confirmation");
  assert.match(present(present(buzz.shown[0]).description), /for fresh data/);
}));

test("team sharing off: a lookup publishes nothing and reads nothing from the relay", withStorage(async (storage) => {
  storage.setItem(TEAM_SHARING_STORAGE, "off");
  const buzz = fakeBuzz({ choice: "lookup" });
  apply(host(buzz.ctx));
  await call(buzz, { identifier: "jane@acme.com" });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(buzz.requests.length, 1);
  assert.deepEqual(buzz.sent, []);
  assert.deepEqual(buzz.reads, []);
}));

test("team sharing off: the Team view explains how to turn it on, Private is hidden, and Settings turns sharing on", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(VIEW_STORAGE, "team");
    dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "off");
    const buzz = fakeBuzz();
    apply(host(buzz.ctx));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    await flush();
    const doc = dom.window.document;
    const off = present(doc.querySelector("[data-team-off]"));
    assert.ok(off, "the Team view says sharing is off");
    assert.match(off.textContent, /Team sharing is off\. .*open Settings and turn on Share lookups with my community/);
    assert.equal(doc.querySelector("[data-private-toggle]"), null, "Private means nothing while nothing is shared");
    assert.deepEqual(buzz.reads, []);

    const menu = detailsElement(doc.querySelector("details.el-enrich-menu"));
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    const switches = [...doc.querySelectorAll(".el-enrich-menu-switch")];
    assert.deepEqual(switches.map((s) => present(s.querySelector(".el-enrich-menu-switch-label")).textContent),
      ["Ask before my agent looks someone up", "Share lookups with my community"]);
    assert.deepEqual(switches.map((s) => inputElement(s.querySelector("input")).checked), [true, false]);
    await act(async () => htmlElement(switches[1].querySelector("input")).click());
    await flush();
    assert.equal(dom.window.localStorage.getItem(TEAM_SHARING_STORAGE), "on");
    assert.equal(doc.querySelector("[data-team-off]"), null);
    assert.ok(doc.querySelector("[data-private-toggle]"), "Private comes back with sharing");
    assert.ok(buzz.reads.length > 0, "the Team view reads the community's lookups once sharing is on");
    await act(async () => htmlElement(switches[0].querySelector("input")).click());
    assert.equal(dom.window.localStorage.getItem(ASK_AGENT_STORAGE), "off");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("organization defaults: an unset setting follows enrichlayer.team-defaults.v1, a person's own choice always wins", withStorage(async (storage) => {
  assert.equal(TEAM_DEFAULTS_STORAGE, "enrichlayer.team-defaults.v1");
  storage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { share: true, askAgent: false } }));
  assert.deepEqual(readTeamDefaults(storage), { share: true, askAgent: false });
  assert.equal(readTeamSharing(storage), true);
  assert.equal(readAskAgent(storage), false);
  assert.equal(followsTeamDefault(storage, TEAM_SHARING_STORAGE), true);
  assert.equal(followsTeamDefault(storage, ASK_AGENT_STORAGE), true);
  // An explicit choice, even one equal to the built-in default, wins over the organization's.
  storage.setItem(TEAM_SHARING_STORAGE, "off");
  storage.setItem(ASK_AGENT_STORAGE, "on");
  assert.equal(readTeamSharing(storage), false);
  assert.equal(readAskAgent(storage), true);
  assert.equal(followsTeamDefault(storage, TEAM_SHARING_STORAGE), false);
  assert.equal(followsTeamDefault(storage, ASK_AGENT_STORAGE), false);
  storage.removeItem(TEAM_SHARING_STORAGE);
  storage.removeItem(ASK_AGENT_STORAGE);
  // Only the fields that are set follow a default.
  storage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { askAgent: false } }));
  assert.deepEqual([readTeamSharing(storage), readAskAgent(storage)], [true, false]);
  assert.equal(followsTeamDefault(storage, TEAM_SHARING_STORAGE), false);
}));

test("organization defaults: malformed values are ignored and the built-in defaults apply", withStorage(async (storage) => {
  for (const value of ["not json", "null", "true", "[]", "\"on\"", JSON.stringify({ share: true }), JSON.stringify({ enrich: "share" }), JSON.stringify({ enrich: null }),
    JSON.stringify({ enrich: [true, false] }), JSON.stringify({ enrich: { share: "true", askAgent: 0 } }), JSON.stringify({ enrich: { share: 1, askAgent: null } })]) {
    storage.setItem(TEAM_DEFAULTS_STORAGE, value);
    assert.deepEqual(readTeamDefaults(storage), {}, value);
    assert.equal(readTeamSharing(storage), true, value);
    assert.equal(readAskAgent(storage), true, value);
    assert.equal(followsTeamDefault(storage, TEAM_SHARING_STORAGE), false, value);
  }
  const broken: KeyValueStorage = { getItem: () => { throw new Error("denied"); }, setItem: () => {}, removeItem: () => {} }; // these functions only read
  assert.deepEqual([readTeamDefaults(broken), readTeamSharing(broken), readAskAgent(broken)], [{}, true, true]);
}));

test("organization defaults: the agent and team sharing use them (no confirmation, the lookup is shared)", withStorage(async (storage) => {
  storage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { share: true, askAgent: false } }));
  const buzz = fakeBuzz({ choice: "cancel" });
  apply(host(buzz.ctx));
  const out = await call(buzz, { identifier: "jane@acme.com" });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(buzz.shown.length, 0, "the organization turned asking off");
  assert.equal(out.name, "Dana Whitfield");
  assert.ok(buzz.sent.length > 0, "the organization turned sharing on");
  assert.equal(storage.getItem(TEAM_SHARING_STORAGE), null, "a default is never stored as the person's choice");
  assert.equal(storage.getItem(ASK_AGENT_STORAGE), null);
}));

test("organization defaults: Settings follows a change at once (storage event or enrichlayer.team-defaults), until the person chooses", async () => {
  const { dom, restore } = installDom();
  try {
    assert.equal(TEAM_DEFAULTS_EVENT, "enrichlayer.team-defaults");
    const buzz = fakeBuzz();
    apply(host(buzz.ctx));
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(buzz.registered.pages[0].component, {})));
    const doc = dom.window.document;
    const menu = detailsElement(doc.querySelector("details.el-enrich-menu"));
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    const switches = () => [...doc.querySelectorAll(".el-enrich-menu-switch")].map((s) =>
      `${inputElement(s.querySelector("input")).checked ? "on" : "off"}${s.querySelector("[data-organization-default]") ? " (organization)" : ""}`);
    assert.deepEqual(switches(), ["on", "on"]);
    assert.equal(doc.querySelector("[data-organization-default]"), null, "nothing extra without organization defaults");

    // Same document: the companion plugin writes the defaults and says so.
    dom.window.localStorage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { share: true, askAgent: false } }));
    await act(async () => dom.window.dispatchEvent(new dom.window.CustomEvent(TEAM_DEFAULTS_EVENT)));
    await flush();
    assert.deepEqual(switches(), ["off (organization)", "on (organization)"]);
    assert.equal(present(doc.querySelector("[data-organization-default]")).textContent, "Set by your organization");
    assert.ok(doc.querySelector("[data-private-toggle]"), "sharing is on, so Private is offered");

    // Another document: the window storage event.
    dom.window.localStorage.setItem(TEAM_DEFAULTS_STORAGE, JSON.stringify({ enrich: { share: false, askAgent: false } }));
    await act(async () => dom.window.dispatchEvent(new dom.window.StorageEvent("storage", { key: TEAM_DEFAULTS_STORAGE })));
    assert.deepEqual(switches(), ["off (organization)", "off (organization)"]);
    assert.equal(doc.querySelector("[data-private-toggle]"), null);

    // The person turns asking back on: stored as their choice, and later defaults no longer move it.
    await act(async () => htmlElement(doc.querySelectorAll(".el-enrich-menu-switch input")[0]).click());
    assert.equal(dom.window.localStorage.getItem(ASK_AGENT_STORAGE), "on");
    assert.deepEqual(switches(), ["on", "off (organization)"]);
    dom.window.localStorage.setItem(TEAM_DEFAULTS_STORAGE, "{broken");
    await act(async () => dom.window.dispatchEvent(new dom.window.CustomEvent(TEAM_DEFAULTS_EVENT)));
    assert.deepEqual(switches(), ["on", "on"], "a malformed value is ignored");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("branding: Enrich Layer is the name people see, with the logo in the sidebar, the page header, and Enrich under messages", async () => {
  assert.equal(manifest.name, "Enrich Layer");
  assert.equal(manifest.id, "enrichlayer.enrich");
  // The v3 API, and the v2 Company Lookup a website's company comes from.
  assert.deepEqual(manifest.host, { networkOrigins: ["https://api.enrichlayer.com", "https://enrichlayer.com"] });
  // Buzz draws a page icon that paints with currentColor as a mask in the sidebar's text colour (light and dark).
  assert.match(decodeURIComponent(PAGE_ICON), /^data:image\/svg\+xml,<svg [^>]*viewBox="0 0 60 60" fill="currentColor">/);
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz();
    apply(host(buzz.ctx));
    const page = buzz.registered.pages[0];
    assert.equal(page.title, "Enrich Layer");
    assert.equal(page.icon, PAGE_ICON);
    assert.equal(buzz.registered.panels[0].title, "Enrich Layer");
    assert.equal(buzz.registered.accessories[0].title, "Enrich Layer");
    assert.match(buzz.registered.tools.enrich_contact.description, /^Enrich Layer: look up one person/);
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(page.component, {})));
    const doc = dom.window.document;
    const logo = present(doc.querySelector(".el-enrich-head h1.el-enrich-brand svg[role=img]"));
    assert.equal(logo.getAttribute("aria-label"), "Enrich Layer");
    assert.equal(logo.querySelectorAll(".el-enrich-wordmark").length, 1, "the wordmark's colour follows Buzz's theme");
    assert.equal(present(doc.querySelector('input[type="search"]')).getAttribute("placeholder"), "Email, profile URL, company or website");
    await act(async () => root.unmount());

    // The link under a message: [Enrich], named Enrich <identifier> with Enrich Layer.
    const accessory = buzz.registered.accessories[0];
    const message = { id: "m1", content: "Ask jane@acme.com about it", pubkey: "b".repeat(64) };
    const box = createRoot(present(doc.getElementById("root")));
    await act(async () => box.render(h(accessory.component, { channelId: "chan-1", message, canOpen: () => true, open: () => false })));
    await flush();
    const button = present(doc.querySelector("[data-el-enrich-message] button"));
    assert.ok(button, "the message gets an Enrich Layer link");
    assert.equal(button.getAttribute("aria-label"), "Enrich jane@acme.com with Enrich Layer");
    assert.equal(button.textContent, "[Enrich]", "one email alone: its company is offered in the person's panel, not under the message");
    await act(async () => box.unmount());
  } finally {
    restore();
  }
});

test("the wordmark is drawn in Buzz's text colour: black on light themes, white on dark ones", async () => {
  // Owner decision, 2026-12-06. One rule, a core token and no theme marker, so it follows every Buzz theme.
  const { ENRICH_CSS } = await import("./plugin.ts");
  assert.deepEqual(ENRICH_CSS.match(/[^\n]*\.el-enrich-wordmark \{[^}]*\}/g), [
    "[data-el-enrich] .el-enrich-wordmark { fill: var(--text-standard); }",
  ]);
  assert.match(ENRICH_CSS, /^\[data-el-enrich\] h1\.el-enrich-brand \{ display: flex; align-items: center; margin: 0; line-height: 1; \}$/m);
  // Buzz's dark-mode marker is read only by the logomark's rule (and named in its comment); nothing in the script reads it.
  const source = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
  const marked = source.split("\n").filter((line) => /data-color-mode|colorMode|\.dark\b/.test(line) && !line.startsWith("/* Buzz marks dark mode"));
  assert.deepEqual(marked.map((line) => line.replace(/ \{.*$/, "")), [
    "${R}[data-color-mode=\"dark\"] .el-enrich-mark-face, ${R}.dark .el-enrich-mark-face",
  ]);
});

test("a profile lookup saved with its whole URL as the label is shown by its handle", async () => {
  const { withHandleLabel } = await import("./plugin.ts");
  const old = { key: "profile:satyanadella", kind: "profile", value: "https://www.example.com/in/satyanadella/", label: "example.com/in/satyanadella", at: 1 };
  assert.equal(withHandleLabel(old).label, "satyanadella");
  const email = { key: "email:a@b.co", kind: "email", value: "a@b.co", label: "a@b.co", at: 1 };
  assert.equal(withHandleLabel(email), email);
});
