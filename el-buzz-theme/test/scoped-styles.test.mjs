// The theme's copy of the shared component styles is scoped to its Settings controls ([data-el-theme-settings],
// src/standard.json), so it styles no other plugin's elements. Its own controls look the same: in every state they are
// drawn in, each element is matched by the same rules, in the same order, as under the unscoped stylesheet.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const ROOT = "[data-el-theme-settings]";
const UNSCOPED = readFileSync(new URL("../../shared/buzz-components.css", import.meta.url), "utf8");
const SCOPED = readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8");
const SIDEBAR_HTML =
  '<nav aria-label="Pages"><button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">Deck</span></button></nav>';

// React and react-dom read `window` when first loaded: give them a document before importing them.
function installDom(dark) {
  const dom = new JSDOM(`<!doctype html><html${dark ? ' data-color-mode="dark"' : ""}><head></head><body>${SIDEBAR_HTML}</body></html>`, {
    url: "https://buzz.invalid/",
  });
  const { window } = dom;
  window.localStorage.setItem("enrichlayer.el-buzz-theme.appearance.v1", JSON.stringify({ colors: { focus: "#00ff00" }, entries: { Deck: "#ff0000", Gone: "#0000ff" } }));
  Object.assign(globalThis, {
    window,
    document: window.document,
    MutationObserver: window.MutationObserver,
    localStorage: window.localStorage,
    getComputedStyle: window.getComputedStyle.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  });
}
installDom(true);
const React = (await import("react")).default;
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const plugin = await import("../plugin.js");

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = () => act(async () => { await tick(); await tick(); });

/** The markup of the Settings card and the Appearance page in each state a person can see them in. */
async function drawnStates() {
  const states = [];
  for (const dark of [true, false]) {
    installDom(dark);
    const log = { cards: [], pages: [], disposers: [] };
    plugin.apply({
      react: React,
      relay: {},
      conversation: { registerCodeBlock() {} },
      settingsCards: { register: (card) => log.cards.push(card) },
      pages: { register: (page) => log.pages.push(page) },
      navigation: { open: async () => ({ status: "failed" }) },
      effect(body) { log.disposers.push(body()); },
    });
    await settle();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const draw = async (element) => { act(() => root.render(element)); await settle(); states.push(container.innerHTML); };
    await draw(React.createElement(log.cards[0].component, { active: () => true }));
    await draw(React.createElement(log.pages[0].component, {}));
    const button = (text) => [...container.querySelectorAll("button")].find((node) => node.textContent.includes(text));
    act(() => button("Settings → Plugins").click());
    await settle();
    states.push(container.innerHTML);
    for (const details of container.querySelectorAll("details")) details.open = true;
    states.push(container.innerHTML);
    act(() => button("Buzz default").click());
    await settle();
    states.push(container.innerHTML);
    act(() => button("Enrich Layer").click());
    await settle();
    act(() => root.unmount());
    log.disposers[0]();
  }
  return states;
}

test("the theme's Settings card and Appearance page are matched by the same shared rules, scoped and unscoped", async () => {
  const states = await drawnStates();
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${states.map((html) => `<div data-state>${html}</div>`).join("")}</body></html>`);
  const { document } = dom.window;
  const rules = (sheet) => [...sheet.cssRules].flatMap((rule) => rule.cssRules && !rule.selectorText ? rules(rule) : rule.selectorText ? [rule.selectorText] : []);
  const sheet = (css) => { const style = document.createElement("style"); style.textContent = css; document.head.append(style); return style.sheet; };
  const before = rules(sheet(UNSCOPED)), after = rules(sheet(SCOPED));
  assert.equal(after.length, before.length);
  // Pseudo-elements and hover-like states never match in a query: drop them to compare the elements a rule reaches.
  const query = (selector) => [...document.querySelectorAll(selector.replace(/::?(?:before|after|placeholder|selection)\b/g, ""))];
  const drawn = (element) => element.closest("[data-state]") !== null;
  let matched = 0;
  for (const [i, selector] of after.entries()) {
    const was = query(before[i]).filter(drawn);
    assert.ok(was.every((element) => element.closest(ROOT)), `${before[i]} reached the theme's controls outside ${ROOT}`);
    assert.deepEqual(query(selector).filter(drawn), was, selector);
    matched += was.length;
  }
  assert.ok(matched > 20, `the drawn states exercise the shared rules (${matched} matches)`);
  assert.equal(document.querySelectorAll(`[data-state] ${ROOT}`).length, states.length, "every state draws its controls under one root");
  dom.window.close();
});
