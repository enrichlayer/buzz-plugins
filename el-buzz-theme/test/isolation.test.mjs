// The theme restyles Buzz on purpose, and other plugins may read what it sets on the page, so its side must be safe:
// turning it off, or updating it, removes everything it added and nothing else. It depends on no other plugin.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const SIDEBAR_HTML =
  '<nav aria-label="Pages"><button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">Deck</span></button>' +
  '<button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">Linear</span></button></nav>';
const SAVED = {
  "enrichlayer.el-buzz-theme.accent.v1": "#869978",
  "enrichlayer.el-buzz-theme.appearance.v1": JSON.stringify({ colors: { focus: "#00ff00" }, entries: { Deck: "#ff0000" } }),
};

// React and react-dom read `window` when first loaded: give them a document before importing them.
function installDom({ htmlAttributes = ' data-color-mode="dark"', head = "" } = {}) {
  const dom = new JSDOM(`<!doctype html><html${htmlAttributes}><head>${head}</head><body>${SIDEBAR_HTML}</body></html>`, {
    url: "https://buzz.invalid/",
  });
  const { window } = dom;
  for (const [key, value] of Object.entries(SAVED)) window.localStorage.setItem(key, value);
  Object.assign(globalThis, {
    window,
    document: window.document,
    MutationObserver: window.MutationObserver,
    localStorage: window.localStorage,
    getComputedStyle: window.getComputedStyle.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  return window;
}
installDom();
const React = (await import("react")).default;
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const current = await import("../plugin.js");
// The same plugin.js loaded again, as Buzz loads an update: a module of its own, sharing only the page.
const update = await import("../plugin.js?update");

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = () => act(async () => { await tick(); await tick(); });

function fakeCtx() {
  const log = { cards: [], disposers: [] };
  const ctx = {
    react: React,
    relay: {},
    conversation: { registerCodeBlock() {} },
    settingsCards: { register: (card) => log.cards.push(card) },
    pages: { register() {} },
    navigation: { open: async () => ({ status: "opened" }) },
    effect(body) { log.disposers.push(body()); },
  };
  return { ctx, log };
}

/** What the theme may change on Buzz's page: <html>'s attributes, <head> and the sidebar. */
function page() {
  const root = document.documentElement;
  return {
    html: [...root.attributes].map(({ name, value }) => `${name}=${value}`),
    head: document.head.innerHTML,
    sidebar: document.querySelector("nav").outerHTML,
  };
}

test("turning the theme off leaves Buzz's page as it was: no attribute, mark or style left behind", async () => {
  installDom();
  const before = page();
  const { ctx, log } = fakeCtx();
  current.apply(ctx);
  await settle();
  assert.notDeepEqual(page(), before, "the theme marks the page while it runs");
  assert.equal(document.documentElement.getAttribute("data-el-buzz-theme-status"), "active");
  log.disposers[0]();
  await settle();
  assert.deepEqual(page(), before);
});

test("a Settings card still on screen after the theme is off changes nothing on the page", async () => {
  installDom();
  const before = page();
  const { ctx, log } = fakeCtx();
  current.apply(ctx);
  await settle();
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(React.createElement(log.cards[0].component, { active: () => true })));
  log.disposers[0]();
  const buzzDefault = [...container.querySelectorAll("button")].find((button) => button.textContent.includes("Buzz default"));
  act(() => buzzDefault.click());
  await settle();
  assert.deepEqual(page(), before);
  act(() => root.unmount());
});

test("an update that starts before the old theme stops: the new one keeps the page, and stopping it restores the original", async () => {
  installDom({ htmlAttributes: ' data-color-mode="dark" data-el-buzz-theme-status="earlier"' });
  const before = page();
  const old = fakeCtx();
  current.apply(old.ctx);
  await settle();
  const running = page();
  const next = fakeCtx();
  update.apply(next.ctx);
  await settle();
  assert.deepEqual(page(), running, "the new theme draws the same page");
  old.log.disposers[0]();
  await settle();
  assert.deepEqual(page(), running, "stopping the old theme leaves the new one's stylesheet, marks and attributes");
  document.documentElement.setAttribute("data-color-mode", "light");
  await settle();
  assert.equal(document.documentElement.getAttribute("data-el-buzz-theme-status"), "inactive", "the new theme still follows Buzz");
  document.documentElement.setAttribute("data-color-mode", "dark");
  await settle();
  next.log.disposers[0]();
  assert.deepEqual(page(), before, "the original status is back, nothing else is left");
});

test("an update after the old theme stopped starts from the original page and restores it", async () => {
  installDom({ htmlAttributes: ' data-color-mode="dark" data-el-buzz-theme-status="earlier"' });
  const before = page();
  const old = fakeCtx();
  current.apply(old.ctx);
  await settle();
  old.log.disposers[0]();
  assert.deepEqual(page(), before);
  const next = fakeCtx();
  update.apply(next.ctx);
  await settle();
  next.log.disposers[0]();
  assert.deepEqual(page(), before);
});

test("replacing a theme from before 1.0.3, which keeps no originals, leaves none of its attributes behind", async () => {
  installDom({
    htmlAttributes: ' data-color-mode="dark" data-el-buzz-theme="" data-el-buzz-theme-status="active" data-el-buzz-theme-unclassified="0"',
    head: '<style id="enrichlayer-el-buzz-theme">/* 1.0.2 */</style>',
  });
  const { ctx, log } = fakeCtx();
  current.apply(ctx);
  await settle();
  log.disposers[0]();
  const root = document.documentElement;
  assert.deepEqual([...root.attributes].map(({ name }) => name), ["data-color-mode"]);
  assert.equal(document.head.innerHTML, "");
});

test("the theme depends on no other plugin: it reads only its own storage and works with no other plugin present", async () => {
  const code = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
  const keys = [...new Set(code.match(/["'`]enrichlayer\.[\w.:-]+/g))].map((key) => key.slice(1)).sort();
  assert.deepEqual(keys, [
    "enrichlayer.el-buzz-theme.accent.v1",
    "enrichlayer.el-buzz-theme.appearance.v1",
    "enrichlayer.plugin-version:enrichlayer.el-buzz-theme",
  ]);
  assert.doesNotMatch(code, /addEventListener\(|dispatchEvent\(|window\.__|globalThis\.__/);
  // Every other plugin's storage throwing does not reach the theme: it reads none of it.
  installDom();
  const getItem = window.Storage.prototype.getItem;
  window.Storage.prototype.getItem = function (key) {
    if (!String(key).startsWith("enrichlayer.el-buzz-theme.")) throw new Error(`read another plugin's ${key}`);
    return getItem.call(this, key);
  };
  try {
    const { ctx, log } = fakeCtx();
    current.apply(ctx);
    await settle();
    assert.equal(document.documentElement.getAttribute("data-el-buzz-theme-status"), "active");
    log.disposers[0]();
  } finally {
    window.Storage.prototype.getItem = getItem;
  }
});
