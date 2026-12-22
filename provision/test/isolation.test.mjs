// Provision on its own (AGENTS.md, One repository, independent plugins): it reads nothing another plugin writes, and
// its one handoff, the readiness record for EL Hub (sessionStorage `el.readiness.v1:roles:*` and the
// `el-readiness-changed` event), is optional: the page works the same with EL Hub missing, with EL Hub's listener
// throwing, and with the record refused.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import React, { act } from "react";

// A listener that throws is reported to the window's console, as a browser does; collect it instead of printing it.
const reported = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on("jsdomError", (error) => reported.push(error));
const dom = new JSDOM("<!doctype html><main></main>", { url: "https://buzz.example.invalid/", virtualConsole });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true });
const { createRoot } = await import("react-dom/client");
const { apply } = await import("../plugin.js");

const VIEWER = "a".repeat(64);
const RELAY = "https://community.example.invalid";
const TYPE = "buzz.claude-code/claude-code";
const READINESS_KEY = `el.readiness.v1:roles:${RELAY}:${VIEWER}`;

/** Buzz's services only: no other plugin is installed, so nothing but Buzz answers. */
function buzzOnly() {
  const pages = [];
  const ctx = {
    react: React,
    pages: { register: (page) => pages.push(page) },
    navigation: { open: async () => ({ status: "opened" }) },
    agents: { types: () => [{ key: TYPE }] },
    reflect: {
      get: (name) =>
        name === "communityReader"
          ? { snapshot: () => ({ viewer: VIEWER, selected: RELAY, memberships: [{ id: RELAY }] }) }
          : undefined,
    },
  };
  apply(ctx);
  return pages;
}

/** The desktop app's agent store: lists none, creates each role it is asked for. */
function useStore() {
  const calls = [];
  let n = 0;
  window.__TAURI_INTERNALS__ = {
    invoke: async (command, args) => {
      calls.push(command);
      if (command === "app_agent_list") return [];
      n += 1;
      return { pubkey: String(n).repeat(64), name: args.name, type: args.agentType };
    },
  };
  return calls;
}

/** Every read of localStorage and sessionStorage while fn runs: only Provision’s public role bindings may be read. */
async function storageReads(fn) {
  const reads = [];
  const Storage = window.Storage.prototype;
  const original = { getItem: Storage.getItem, key: Storage.key };
  Storage.getItem = function (name) {
    reads.push(name);
    return original.getItem.call(this, name);
  };
  Storage.key = function (index) {
    reads.push(index);
    return original.key.call(this, index);
  };
  try {
    await fn();
  } finally {
    Object.assign(Storage, original);
  }
  return reads;
}

async function checkAndCreate() {
  const [page] = buzzOnly();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(React.createElement(page.component, {})));
  const settle = async () => {
    for (let i = 0; i < 5; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  };
  const press = async (id) => {
    await act(async () => container.querySelector(`[data-testid="${id}"]`).click());
    await settle();
  };
  await press("provision-check");
  const checked = container.querySelector("h2[role=status]").textContent;
  await press("provision-run");
  const created = container.querySelector("h2[role=status]").textContent;
  const states = [...container.querySelectorAll("tbody tr")].map((tr) => tr.children[2].textContent);
  const alerts = [...container.querySelectorAll("[role=alert]")].map((node) => node.textContent);
  await act(async () => root.unmount());
  container.remove();
  return { checked, created, states, alerts };
}

const WORKS = {
  checked: "0 present · 4 to create",
  created: "4 agents created",
  states: ["created", "created", "created", "created"],
  alerts: [],
};

test("with no other plugin installed and EL Hub missing, Provision checks and creates, and reads only its owner-scoped role keys", async () => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  const calls = useStore();
  let result;
  const reads = await storageReads(async () => {
    result = await checkAndCreate();
  });
  assert.deepEqual(result, WORKS);
  assert.deepEqual(calls, ["app_agent_list", "app_agent_list", "app_agent_create", "app_agent_create", "app_agent_create", "app_agent_create"]);
  const ownKeys = ["orchestrator", "engineering", "marketing", "sales"].map(role =>
    `enrichlayer.provision:role:v1:wss://community.example.invalid:${VIEWER}:${role}`);
  assert.deepEqual(reads, [...ownKeys, ...ownKeys], "preview and apply read only their own four role bindings");
  // The record is still written for EL Hub to find when it is installed later in the session; nothing waits for it.
  assert.equal(JSON.parse(window.sessionStorage.getItem(READINESS_KEY)).summary, "All 4 roles checked");
});

test("EL Hub throwing from its readiness listener changes nothing on Provision's page", async () => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  reported.length = 0;
  useStore();
  const thrower = () => {
    throw new Error("EL Hub broke");
  };
  window.addEventListener("el-readiness-changed", thrower);
  try {
    assert.deepEqual(await checkAndCreate(), WORKS);
  } finally {
    window.removeEventListener("el-readiness-changed", thrower);
  }
  assert.deepEqual(reported.map((error) => error.detail?.message), ["EL Hub broke", "EL Hub broke"], "reported, not thrown into Provision");
});

test("the page's stylesheet styles only Provision's page, never another plugin's elements beside it", async () => {
  const [page] = buzzOnly();
  const own = document.createElement("div");
  // Another plugin's page, drawn with the same shared component attributes Provision's copy of the styles names.
  const other = document.createElement("div");
  other.innerHTML = '<section data-el-page-stack><header data-el-page-header><h1 data-el-page-title>Other</h1><p data-el-page-description>D</p></header><button data-el-button data-el-action>b</button><table><tr><td>x</td></tr></table><details><summary>s</summary></details><input></section>';
  document.body.append(own, other);
  const root = createRoot(own);
  await act(async () => root.render(React.createElement(page.component, {})));
  const section = own.querySelector("section[data-el-provision]");
  const sheet = section.querySelector("style").sheet;
  const selectors = (rules) => [...rules].flatMap((rule) => (rule.cssRules && !rule.selectorText ? selectors(rule.cssRules) : rule.selectorText ? [rule.selectorText] : []));
  const all = selectors(sheet.cssRules);
  assert.ok(all.length > 100, `the page's rules (${all.length})`);
  let inside = 0;
  for (const selector of all) {
    // Pseudo-elements and states never match a query: drop them to see which elements a rule reaches.
    const reached = [...document.querySelectorAll(selector.replace(/::?(?:before|after|placeholder|selection)\b/g, ""))];
    assert.deepEqual(reached.filter((element) => !section.contains(element)), [], selector);
    inside += reached.length;
  }
  assert.ok(inside > 100, `the rules reach the page's own elements (${inside})`);
  await act(async () => root.unmount());
  own.remove();
  other.remove();
});

test("a refused readiness record (sessionStorage throwing) changes nothing on Provision's page and sends no event", async () => {
  window.localStorage.clear();
  useStore();
  const Storage = window.Storage.prototype;
  const setItem = Storage.setItem;
  Storage.setItem = function (key, value) {
    if (this === window.sessionStorage) throw new Error("storage refused");
    return setItem.call(this, key, value);
  };
  const events = [];
  const listener = (event) => events.push(event.type);
  window.addEventListener("el-readiness-changed", listener);
  try {
    assert.deepEqual(await checkAndCreate(), WORKS);
  } finally {
    Storage.setItem = setItem;
    window.removeEventListener("el-readiness-changed", listener);
  }
  assert.deepEqual(events, []);
});

test("if device bindings cannot be saved, creation stops before the first mint", async t => {
  window.localStorage.clear();
  const calls = useStore();
  const proto = window.Storage.prototype;
  const set = proto.setItem;
  t.mock.method(proto, "setItem", function (key, value) {
    if (this === window.localStorage) throw new Error("storage refused");
    return set.call(this, key, value);
  });
  const result = await checkAndCreate();
  assert.deepEqual(calls, ["app_agent_list"]);
  assert.match(result.alerts.join(" "), /Enable local storage/);
});
