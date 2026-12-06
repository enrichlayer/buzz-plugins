// Enrich Layer on its own: installed by someone with no other plugin and no organization tools, it activates with
// empty storage and draws its page; a failing or malformed organization-defaults value leaves its own defaults; it
// reads and announces only its own keys and events; its stylesheet matches only its own elements and leaves with it.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { apply, ENRICH_CSS, readAskAgent, readTeamSharing, TEAM_DEFAULTS_STORAGE } from "./plugin.ts";
import { host, present } from "./support.ts";
import type { Accessory, LinkRenderer, Registered } from "./support.ts";

/** A storage that records every key read and written, and can make reading one key throw. */
function recordingStorage(failing?: string) {
  const data = new Map<string, string>();
  const read: string[] = [];
  const written: string[] = [];
  return {
    data, read, written,
    getItem: (key: string) => { read.push(key); if (key === failing) throw new Error("denied"); return data.get(key) ?? null; },
    setItem: (key: string, value: string) => { written.push(key); data.set(key, String(value)); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

/** A window whose listeners are recorded: the events the plugin listens to, by type. */
function installDom(storage: ReturnType<typeof recordingStorage>) {
  const dom = new JSDOM("<!doctype html><html><head><style id=host-style></style></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const listening: string[] = [];
  const add = dom.window.addEventListener.bind(dom.window);
  const remove = dom.window.removeEventListener.bind(dom.window);
  Object.assign(dom.window, {
    addEventListener: (type: string, listener: EventListener) => { listening.push(type); add(type, listener); },
    removeEventListener: (type: string, listener: EventListener) => { listening.splice(listening.indexOf(type), 1); remove(type, listener); },
  });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle"] as const;
  const previous = Object.fromEntries([...names, "localStorage"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const restore = () => {
    for (const k of [...names, "localStorage"]) { const descriptor = previous[k]; if (descriptor) Object.defineProperty(globalThis, k, descriptor); else Reflect.deleteProperty(globalThis, k); }
    dom.window.close();
  };
  return { dom, listening, restore };
}

/** Activates the plugin in a fake Buzz with every service it injects and nothing else: no other plugin's services. */
function activate() {
  const registered: Registered & { links: LinkRenderer[] } = { tools: {}, instructions: [], pages: [], panels: [], accessories: [], links: [] };
  const cleanups: (() => void)[] = [];
  apply(host({
    react: React,
    effect: (setup: () => () => void) => { cleanups.push(setup()); },
    host: { request: async () => ({ status: 500, headers: {}, body: "{}" }) },
    relay: { subscribe: () => () => {}, snapshot: () => null },
    agents: { addTool: (tool: Registered["tools"][string]) => { registered.tools[tool.name] = tool; }, addInstructions: (item: Registered["instructions"][number]) => { registered.instructions.push(item); } },
    pages: { register: (page: Registered["pages"][number]) => { registered.pages.push(page); } },
    panels: { register: (panel: Registered["panels"][number]) => { registered.panels.push(panel); } },
    conversation: { registerAccessory: (accessory: Accessory) => { registered.accessories.push(accessory); }, registerLink: (renderer: LinkRenderer) => { registered.links.push(renderer); } },
    navigation: { open: async () => ({ status: "opened" }) },
  }));
  return { registered, dispose: () => { for (const cleanup of cleanups.splice(0)) cleanup(); } };
}

/** Whether a key is Enrich Layer's own, the organization defaults it reads, or the version every plugin announces. */
const ownKey = (key: string) => key.startsWith("enrichlayer.enrich.") || key === TEAM_DEFAULTS_STORAGE || key === "enrichlayer.plugin-version:enrichlayer.enrich";

test("alone: with empty storage and no other plugin, Enrich Layer activates, registers everything and draws its page", async () => {
  const storage = recordingStorage();
  const { dom, listening, restore } = installDom(storage);
  try {
    const { registered, dispose } = activate();
    assert.deepEqual(Object.keys(registered.tools).sort(), ["enrich_company", "enrich_contact"]);
    assert.deepEqual([registered.instructions.length, registered.pages.length, registered.panels.length, registered.accessories.length, registered.links.length], [1, 1, 1, 1, 1]);
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(React.createElement(present(registered.pages[0]).component, {})));
    assert.ok(dom.window.document.querySelector("[data-el-enrich] .el-enrich-page"), "the page draws");
    assert.ok(dom.window.document.querySelector('[aria-label="Enrich Layer API key"]'), "it asks for its own key");
    // Its own defaults with nothing set: ask before the agent looks someone up, share with the community.
    assert.deepEqual([readAskAgent(storage), readTeamSharing(storage)], [true, true]);
    // Only its own keys, the organization defaults and its version are read or written; only its own events and storage are heard.
    assert.deepEqual([...new Set([...storage.read, ...storage.written])].filter((key) => !ownKey(key)), []);
    assert.deepEqual([...new Set(listening)].sort(), ["enrichlayer.enrich.company-history", "enrichlayer.enrich.history", "enrichlayer.team-defaults", "storage"]);
    await act(async () => root.unmount());
    dispose();
    assert.deepEqual(listening, [], "turned off, it stops listening");
  } finally {
    restore();
  }
});

test("alone: an organization-defaults value that cannot be read, or is malformed, leaves Enrich Layer's own defaults", async () => {
  for (const value of [undefined, "{", "[]", JSON.stringify({ enrich: "nope" }), JSON.stringify({ enrich: { share: "yes", askAgent: 1, skipSites: "a.example" } })]) {
    const storage = recordingStorage(value === undefined ? TEAM_DEFAULTS_STORAGE : undefined);
    if (value !== undefined) storage.data.set(TEAM_DEFAULTS_STORAGE, value);
    const { dom, restore } = installDom(storage);
    try {
      const { registered, dispose } = activate();
      const root = createRoot(present(dom.window.document.getElementById("root")));
      await act(async () => root.render(React.createElement(present(registered.pages[0]).component, {})));
      assert.ok(dom.window.document.querySelector("[data-el-enrich] .el-enrich-page"), String(value));
      assert.deepEqual([readAskAgent(storage), readTeamSharing(storage)], [true, true], String(value));
      assert.equal(present(registered.links[0]).matches("https://www.paradigm.xyz/"), true, "links are offered with only the built-in sites skipped");
      await act(async () => root.unmount());
      dispose();
    } finally {
      restore();
    }
  }
});

/** Every selector in the stylesheet, at-rule blocks opened up, split at top-level commas. */
function selectors(css: string): string[] {
  const found: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    let depth = 0;
    let close = open;
    for (; close < text.length; close++) {
      if (text[close] === "{") depth++;
      else if (text[close] === "}" && --depth === 0) break;
    }
    if (/^@(media|container|supports)\b/.test(prelude)) found.push(...selectors(text.slice(open + 1, close)));
    else if (!prelude.startsWith("@")) {
      let level = 0;
      let start = 0;
      for (let j = 0; j < prelude.length; j++) {
        if (prelude[j] === "(") level++;
        else if (prelude[j] === ")") level--;
        else if (prelude[j] === "," && level === 0) { found.push(prelude.slice(start, j).trim()); start = j + 1; }
      }
      found.push(prelude.slice(start).trim());
    }
    i = close + 1;
  }
  return found;
}

test("stylesheet: every rule matches only Enrich Layer's own elements; turned off, it removes its stylesheet and nothing else", () => {
  const all = selectors(ENRICH_CSS);
  assert.ok(all.length > 200, "the stylesheet parses into its selectors");
  // The element each selector styles (its last compound) is under Enrich Layer's root, or carries one of its classes.
  const subject = (selector: string) => present(selector.split(/\s+(?![^(]*\))|\s*>\s*(?![^(]*\))/).at(-1));
  const foreign = all.filter((selector) => !/\[data-el-enrich(?:-message)?\]/.test(selector) && !/\.el-enrich-/.test(subject(selector)));
  assert.deepEqual(foreign, []);
  // Buzz's own dark-mode marker is read only by the logomark's faces (the approved exception, design-rules.test.ts).
  const marked = all.filter((selector) => /data-color-mode|\.dark\b/.test(selector));
  assert.ok(marked.length > 0 && marked.every((selector) => subject(selector) === ".el-enrich-mark-face"), marked.join("; "));

  const { dom, restore } = installDom(recordingStorage());
  try {
    const head = dom.window.document.head;
    const before = [...head.children];
    const { dispose } = activate();
    const added = [...head.children].filter((node) => !before.includes(node));
    assert.deepEqual(added.map((node) => node.tagName), ["STYLE"]);
    assert.equal(present(added[0]).textContent, ENRICH_CSS);
    dispose();
    assert.deepEqual([...head.children], before, "only its own stylesheet leaves; the host's stays");
  } finally {
    restore();
  }
});
