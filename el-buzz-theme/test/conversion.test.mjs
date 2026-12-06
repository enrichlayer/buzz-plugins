// Characterisation of el-buzz-theme, written against the hand-written plugin.js before its TypeScript conversion and
// kept unchanged after it, so the built plugin.js is proven to behave the same: every name it exports, everything
// apply() registers with Buzz (code block, settings card, page, their ids, titles and options), the exact stylesheet it
// inserts in light and dark mode for each palette and saved color, the attributes it sets on <html> and the sidebar,
// what its Settings card and Appearance page render and do, its clean-up, and its pure helpers on fixed input tables.
//
// The expected values are fixtures/conversion.json, recorded from the original plugin.js (commit e5699b6's file):
//   CONVERSION_SNAPSHOT=write node --test el-buzz-theme/test/conversion.test.mjs
// Never re-record it to make a changed plugin.js pass: a difference is a behaviour change.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const SNAPSHOT_URL = new URL("./fixtures/conversion.json", import.meta.url);
const WRITE = process.env.CONVERSION_SNAPSHOT === "write";
// The theme's own copy of the shared component styles, scoped to its Settings controls (src/standard.json).
const SHARED_CSS = readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8");
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

// React and react-dom read `window` when first loaded: give them a document before importing them.
function installDom({ dark = false, hostCss = "", body = "", storage = {} } = {}) {
  const dom = new JSDOM(
    `<!doctype html><html${dark ? ' data-color-mode="dark"' : ""}><head>${hostCss ? `<style>${hostCss}</style>` : ""}</head><body>${body}</body></html>`,
    { url: "https://buzz.invalid/" },
  );
  const { window } = dom;
  for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, value);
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
const plugin = await import("../plugin.js");

const ACCENT_KEY = "enrichlayer.el-buzz-theme.accent.v1";
const APPEARANCE_KEY = "enrichlayer.el-buzz-theme.appearance.v1";
const SAGE = "#869978";

// A Buzz host stylesheet: light and dark tokens, aliases, non-color tokens and stock palettes the audit classifies.
const HOST_CSS = [
  ":root { --neutral-3: #fafafa; --accent-9: #3366ff; --text-standard: var(--neutral-12); --border-radius-md: 8px; --text-body-sm: 13px; --chart-1: #123456; --surface-onboarding: #eee; --link: var(--accent-link); --space-3: 12px; --shadow-sm: 0 1px 2px #0003; }",
  ':root[data-color-mode="dark"] { --neutral-3: #101010; --surface-raised: var(--neutral-raised); --affordance-mystery: #abcdef; --bg-panel: var(--surface-raised); }',
  ".dark { --status-busy: #ff00ff; --overlay-strong: var(--unknown-token); }",
  "@media (prefers-contrast: more) { :root { --border-strong: #000000; } }",
].join("\n");

const SIDEBAR_HTML =
  '<nav aria-label="Pages"><button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">  Enrich   Layer </span></button>' +
  '<button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">Deck</span></button>' +
  '<button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label">Deck</span></button>' +
  '<button class="navigation-item"><span class="shell-page-icon">i</span><span class="navigation-item-label"></span></button>' +
  '<button class="navigation-item" data-el-entry-color="#000000"><span class="shell-page-icon">i</span><span class="navigation-item-label">Linear</span></button></nav>';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
async function settle() {
  await act(async () => {
    await tick();
    await tick();
  });
}

function fakeCtx({ pageRejects = 0, navigation } = {}) {
  const log = { codeBlocks: [], cards: [], pageAttempts: [], pages: [], disposers: [], opens: [] };
  const ctx = {
    react: React,
    relay: {},
    conversation: { registerCodeBlock: (renderer) => log.codeBlocks.push(renderer) },
    settingsCards: { register: (card) => log.cards.push(card) },
    pages: {
      register(page) {
        log.pageAttempts.push(page);
        if (log.pageAttempts.length <= pageRejects) throw new Error(`rejected attempt ${log.pageAttempts.length}`);
        log.pages.push(page);
      },
    },
    effect(body) {
      log.disposers.push(body());
    },
  };
  if (navigation) ctx.navigation = { open: (target) => (log.opens.push(target), navigation(target)) };
  return { ctx, log };
}

// What the theme writes on <html> and the sidebar rows.
function rootState() {
  const root = document.documentElement;
  const read = (name) => root.getAttribute(name);
  return {
    mark: read("data-el-buzz-theme"),
    status: read("data-el-buzz-theme-status"),
    unclassified: read("data-el-buzz-theme-unclassified"),
    styles: [...document.querySelectorAll("style#enrichlayer-el-buzz-theme")].length,
    rows: [...document.querySelectorAll('nav[aria-label="Pages"] .navigation-item')].map((row) => row.getAttribute("data-el-entry-color")),
  };
}

// The inserted stylesheet is the theme's tokens and sidebar rules, then a fixed tail (syntax, settings, geometry, font,
// shared component styles). The variable head is recorded verbatim; the tail is checked once (`tail` test).
function stylesheet() {
  const text = document.getElementById("enrichlayer-el-buzz-theme")?.textContent ?? null;
  if (text === null) return null;
  const index = text.indexOf("\n[data-el-buzz-syntax]");
  const head = text.slice(0, index);
  heads.set(sha256(head), head);
  return { headSha256: sha256(head), tailSha256: sha256(text.slice(index)), length: text.length };
}
// Every distinct head seen, recorded verbatim once (last test).
const heads = new Map();

function describeRegistrations(log) {
  return {
    codeBlocks: log.codeBlocks.map(({ id, title, component, matches, ...rest }) => ({
      id, title, component: typeof component, other: Object.keys(rest),
      matches: ["ts", "TSX", "Javascript", "jsx", "rust", "rs", "bash", "sh", "zsh", "json", "diff", "patch", "python", "", "typescript", "hasOwnProperty"]
        .map((language) => [language, matches(language)]),
    })),
    cards: log.cards.map(({ component, icon, ...rest }) => ({ ...rest, component: typeof component, icon: typeof icon })),
    pageAttempts: log.pageAttempts.map(({ component, ...rest }) => ({ ...rest, component: typeof component })),
    pages: log.pages.length,
    disposers: log.disposers.map((disposer) => typeof disposer),
  };
}

function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root, html: () => container.innerHTML };
}

function byText(container, selector, text) {
  return [...container.querySelectorAll(selector)].find((node) => node.textContent.includes(text));
}

function setColor(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

const observed = {};
const expected = WRITE ? null : JSON.parse(readFileSync(SNAPSHOT_URL, "utf8"));
function record(key, value) {
  const plain = JSON.parse(JSON.stringify(value));
  observed[key] = plain;
  if (!WRITE) assert.deepEqual(plain, expected[key], `${key} differs from the recorded original`);
}

test("exports: the same names and constant values", () => {
  record("exportNames", Object.keys(plugin).sort());
  assert.deepEqual(Object.keys(plugin).sort(), [
    "ACCENT_CHOICES", "APPEARANCE_PAGE_ID", "BUZZ_PALETTE", "GEOMETRY_CSS", "MAX_SIDEBAR_ENTRIES", "SIDEBAR_MARKUP",
    "THEME_COLOR_OPTIONS", "VERSION", "apply", "auditThemeTokenCoverage", "entryLabel", "hostColorTokens", "inject",
    "markSidebarEntries", "parseAccent", "parseAppearance", "sidebarEntryCss", "syntaxTokens", "themeColorTokens",
    "themeCss", "themeTokens",
  ]);
  const constants = {};
  for (const name of ["ACCENT_CHOICES", "APPEARANCE_PAGE_ID", "BUZZ_PALETTE", "GEOMETRY_CSS", "MAX_SIDEBAR_ENTRIES", "SIDEBAR_MARKUP", "THEME_COLOR_OPTIONS", "inject"])
    constants[name] = plugin[name];
  record("constants", constants);
  assert.equal(plugin.inject.join(), "react,settingsCards,pages,conversation,relay,navigation");
  for (const name of ["ACCENT_CHOICES", "SIDEBAR_MARKUP", "THEME_COLOR_OPTIONS"]) assert.ok(Object.isFrozen(plugin[name]), name);
  for (const option of [...plugin.ACCENT_CHOICES, ...plugin.THEME_COLOR_OPTIONS]) assert.ok(Object.isFrozen(option));
  assert.equal(typeof plugin.VERSION, "string");
});

const ACCENTS = [undefined, SAGE, "buzz", null, "", "#ffffff", "#000000", "#3366ff"];
const COLOR_SETS = [
  undefined,
  {},
  { focus: "#00ff00" },
  { success: "#123456" },
  { warning: "#fedcba" },
  { danger: "#ff0000" },
  { focus: "#111111", success: "#eeeeee", warning: "#222222", danger: "#dddddd" },
];

test("palettes: token values and CSS text for every accent and saved color", () => {
  // Token entries (in order) verbatim for each accent with no saved colors and for each saved color set on Enrich
  // Layer's palette; CSS text verbatim for the default and for every color on Buzz's palette (the stylesheet heads
  // below hold more); the whole accent × colors matrix by digest.
  const verbatim = [];
  for (const accent of ACCENTS) verbatim.push([String(accent), "default", Object.entries(plugin.themeTokens(accent))]);
  for (const colors of COLOR_SETS.slice(2)) verbatim.push([SAGE, colors, Object.entries(plugin.themeTokens(SAGE, colors))]);
  record("themeTokens", verbatim);
  const allColors = COLOR_SETS.at(-1);
  record("themeCss", [plugin.themeCss(), plugin.themeCss("buzz", allColors), plugin.themeCss(null, allColors)]);
  const matrix = [];
  for (const accent of ACCENTS)
    for (const colors of COLOR_SETS)
      matrix.push([String(accent), colors ?? "default", sha256(JSON.stringify(Object.entries(plugin.themeTokens(accent, colors)))), sha256(plugin.themeCss(accent, colors))]);
  record("themeMatrix", matrix);
  record("themeColorTokens", COLOR_SETS.map((colors) => Object.entries(plugin.themeColorTokens(colors))));
  // A few values pinned by hand as well, so the fixture is not the only witness.
  const sage = plugin.themeTokens();
  assert.equal(sage["--accent-9"], SAGE);
  assert.equal(sage["--neutral-3"], "#282828");
  assert.equal(sage["--border-focus"], "#fa4b9a");
  assert.equal(sage["--accent-contrast"], "#111827");
  assert.equal(plugin.themeTokens("#000000")["--accent-contrast"], "#ffffff");
  assert.equal(plugin.themeCss("buzz"), "");
  assert.deepEqual(plugin.themeTokens("buzz", { focus: "#00ff00" }), { "--border-focus": "#00ff00" });
  assert.ok(plugin.themeCss().startsWith(':root[data-color-mode="dark"][data-el-buzz-theme],\n:root[data-color-mode="dark"][data-el-buzz-theme] .dark {\n  --neutral-1: #232323;\n'));
});

test("helpers: parseAccent, entryLabel, parseAppearance, sidebarEntryCss", () => {
  const accents = [undefined, null, 1, {}, "", "buzz", " BUZZ ", SAGE, " #869978 ", "#869979", "stock", "#FA4B9A", "custom"];
  record("parseAccent", accents.map((value) => [String(value), plugin.parseAccent(value)]));
  assert.equal(plugin.parseAccent(" BUZZ "), "buzz");
  assert.equal(plugin.parseAccent("#fa4b9a"), SAGE);

  const labels = [undefined, null, "", "  ", "Deck", "  Enrich \n\t Layer  ", 42, "x".repeat(100), " a".repeat(60)];
  record("entryLabel", labels.map((value) => [String(value), plugin.entryLabel(value)]));
  assert.equal(plugin.entryLabel("x".repeat(100)).length, 80);

  const manyEntries = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`Entry ${i}`, "#00aa00"]));
  const appearances = [
    undefined, null, "", "not json", "null", "[]", "42", '"text"', 7, [],
    { colors: { focus: "#ABCDEF", success: " #00ff00 ", warning: "red", danger: "#12345", extra: "#ffffff" } },
    { colors: null, entries: null },
    { entries: { "  Deck  ": "#FF0000", "": "#00ff00", Linear: "blue", "Enrich   Layer": "#00FF00" } },
    JSON.stringify({ colors: { danger: "#ff0000" }, entries: { Deck: "#0000ff" } }),
    { entries: manyEntries },
    { entries: { [" ".repeat(3)]: "#ffffff", ["y".repeat(90)]: "#ffffff" } },
  ];
  record("parseAppearance", appearances.map((value) => [typeof value === "string" ? value : JSON.stringify(value) ?? "undefined", plugin.parseAppearance(value)]));
  assert.equal(Object.keys(plugin.parseAppearance({ entries: manyEntries }).entries).length, plugin.MAX_SIDEBAR_ENTRIES);

  const entrySets = [{}, { Deck: "#ff0000" }, { Deck: "#ff0000", Linear: "#FF0000", Hub: "#00ff00", Bad: "red", Empty: "" }];
  record("sidebarEntryCss", entrySets.map((entries) => plugin.sidebarEntryCss(entries)));
});

const CODE = [
  ["const ready = true; // done\nlet n = 0x1F + 2.5;", "ts"],
  ["function f(a) { return `t${a}` + 'x' + \"y\"; } /* block\ncomment */", "JavaScript"],
  ["fn main() { let mut x = 5; println!(\"{}\", x); } // c", "rust"],
  ["#!/bin/sh\necho \"$HOME\" ${PATH} 'raw' # note\nexport A=1 && done", "bash"],
  ['{"a": [1, -2.5e3, true, null], "b": "x\\"y"}', "json"],
  ["@@ -1,2 +1,2 @@\n-old\n+new\n same\nlast", "diff"],
  ["diff without newline", "patch"],
  ["", "diff"],
  ["print('hi')", "python"],
  ["const x = 1;", "hasOwnProperty"],
  ["x".repeat(50_001), "ts"],
  ["const a = 'unterminated\nb = 2", "tsx"],
];

test("helpers: syntaxTokens on each grammar", () => {
  const results = CODE.map(([code, language]) => {
    const tokens = plugin.syntaxTokens(code, language);
    assert.equal(tokens.map((token) => token.text).join(""), code, `${language} keeps every character`);
    return [language, code.length > 1000 ? sha256(code) : code, code.length > 1000 ? tokens.length : tokens];
  });
  record("syntaxTokens", results);
  assert.deepEqual(plugin.syntaxTokens("const a", "ts"), [{ text: "const", kind: "keyword" }, { text: " ", kind: "plain" }, { text: "a", kind: "plain" }]);
});

test("helpers: hostColorTokens, auditThemeTokenCoverage, markSidebarEntries", () => {
  const window = installDom({ hostCss: HOST_CSS, body: SIDEBAR_HTML });
  const host = plugin.hostColorTokens(window.document);
  record("hostColorTokens", Object.entries(host).sort());
  assert.equal(host["--neutral-3"], "#101010", "dark rules win");
  assert.equal(host["--border-radius-md"], undefined, "geometry is not a color");
  record("hostColorTokensEmpty", plugin.hostColorTokens({}));
  record("hostColorTokensCrossOrigin", plugin.hostColorTokens({ styleSheets: [{ get cssRules() { throw new Error("cross-origin"); } }] }));
  record("hostColorTokensFallbackItem", plugin.hostColorTokens({ styleSheets: [{ cssRules: [{ selectorText: ".x", style: Object.assign(["--accent-2", "--width"], { getPropertyValue: (name) => (name === "--accent-2" ? " #010203 " : "4px") }) }] }] }));
  const audits = [];
  for (const accent of [undefined, SAGE, "buzz", null]) audits.push([String(accent), plugin.auditThemeTokenCoverage(host, accent)]);
  audits.push(["empty", plugin.auditThemeTokenCoverage({})]);
  audits.push(["cycle", plugin.auditThemeTokenCoverage({ "--surface-a": "var(--surface-b)", "--surface-b": "var(--surface-a)", "--text-x": "var(--neutral-3)", "--bubble-y": "var(--chart-2)" })]);
  record("auditThemeTokenCoverage", audits);

  const marks = [];
  marks.push(plugin.markSidebarEntries(window.document, { "Enrich Layer": "#ff0000", Deck: "#00ff00" }));
  marks.push([...window.document.querySelectorAll(".navigation-item")].map((row) => row.getAttribute("data-el-entry-color")));
  marks.push(plugin.markSidebarEntries(window.document, { Deck: "#0000ff", constructor: "#ffffff" }));
  marks.push([...window.document.querySelectorAll(".navigation-item")].map((row) => row.getAttribute("data-el-entry-color")));
  marks.push(plugin.markSidebarEntries(window.document, {}));
  marks.push([...window.document.querySelectorAll(".navigation-item")].map((row) => row.getAttribute("data-el-entry-color")));
  record("markSidebarEntries", marks);
});

test("apply: registrations, the inserted stylesheet in light and dark, and clean-up", async () => {
  installDom({ hostCss: HOST_CSS, body: SIDEBAR_HTML });
  document.documentElement.setAttribute("data-el-buzz-theme-status", "previous");
  const { ctx, log } = fakeCtx();
  const states = [];
  plugin.apply(ctx);
  states.push(["light", rootState(), stylesheet()]);
  await settle();
  states.push(["light settled", rootState(), stylesheet()]);
  document.documentElement.setAttribute("data-color-mode", "dark");
  await settle();
  states.push(["dark", rootState(), stylesheet()]);
  document.documentElement.setAttribute("data-accent", "blue");
  await settle();
  states.push(["dark accent attribute", rootState(), stylesheet()]);
  record("applyRegistrations", describeRegistrations(log));
  assert.deepEqual(JSON.parse(localStorage.getItem("enrichlayer.plugin-version:enrichlayer.el-buzz-theme")).semver, plugin.VERSION);
  log.disposers[0]();
  states.push(["disposed", rootState(), stylesheet()]);
  record("applyStates", states);
  assert.equal(document.documentElement.getAttribute("data-el-buzz-theme-status"), "previous");
});

test("apply: saved palette and colors, dark from the start, re-apply replaces the stylesheet", async () => {
  const scenarios = [];
  const cases = [
    ["buzz palette", { [ACCENT_KEY]: "buzz" }],
    ["buzz palette with colors", { [ACCENT_KEY]: " Buzz ", [APPEARANCE_KEY]: JSON.stringify({ colors: { focus: "#00ff00", danger: "#ff0000" }, entries: { Deck: "#0000ff" } }) }],
    ["sage with colors and entries", { [ACCENT_KEY]: SAGE, [APPEARANCE_KEY]: JSON.stringify({ colors: { success: "#123456", warning: "#fedcba" }, entries: { "Enrich Layer": "#ff0000", Deck: "#00ff00", Gone: "#00ff00" } }) }],
    ["unknown accent and broken appearance", { [ACCENT_KEY]: "#ff00ff", [APPEARANCE_KEY]: "{broken" }],
  ];
  for (const [name, storage] of cases)
    for (const dark of [false, true]) {
      installDom({ dark, hostCss: HOST_CSS, body: SIDEBAR_HTML, storage });
      document.documentElement.setAttribute("data-el-buzz-theme", "earlier");
      const { ctx, log } = fakeCtx();
      plugin.apply(ctx);
      await settle();
      const first = [rootState(), stylesheet()];
      plugin.apply(fakeCtx().ctx);
      await settle();
      const again = [rootState(), stylesheet()];
      log.disposers[0]();
      scenarios.push([name, dark, first, again, rootState()]);
    }
  record("applyScenarios", scenarios);
});

test("stylesheet tail: syntax, settings, geometry, the embedded Inter font and the shared component styles", () => {
  installDom({ dark: true });
  const { ctx, log } = fakeCtx();
  plugin.apply(ctx);
  const text = document.getElementById("enrichlayer-el-buzz-theme").textContent;
  const start = text.indexOf("\n[data-el-buzz-syntax]");
  const tail = text.slice(start);
  assert.equal(text.slice(0, start), plugin.themeCss() + plugin.sidebarEntryCss({}), "tokens first, then the tail");
  assert.ok(tail.endsWith(SHARED_CSS), "the shared stylesheet comes last, unchanged");
  const withoutShared = tail.slice(0, tail.length - SHARED_CSS.length);
  const fontAt = withoutShared.indexOf('@font-face { font-family:"EL Buzz Inter"');
  assert.ok(fontAt > 0);
  const beforeFont = withoutShared.slice(0, fontAt);
  assert.ok(beforeFont.includes(plugin.GEOMETRY_CSS), "geometry precedes the font");
  const font = withoutShared.slice(fontAt);
  const data = /base64,([A-Za-z0-9+/=]+)"/.exec(font)[1];
  record("tail", {
    beforeFont,
    fontCss: font.replace(data, "<data>"),
    fontDataSha256: sha256(data),
    fontDataLength: data.length,
    sharedSha256: sha256(SHARED_CSS),
    tailSha256: sha256(tail),
  });
  log.disposers[0]();
});

test("Settings card, Appearance page, theme icon and code block render and behave the same", async () => {
  installDom({ dark: true, hostCss: HOST_CSS, body: SIDEBAR_HTML });
  const opened = [];
  let answer = { status: "opened" };
  const { ctx, log } = fakeCtx({ navigation: () => answer });
  plugin.apply(ctx);
  await settle();
  const h = React.createElement;
  const steps = [];
  const snap = (name, view) => steps.push([name, view.html(), localStorage.getItem(ACCENT_KEY), localStorage.getItem(APPEARANCE_KEY), rootState(), stylesheet()]);

  const card = render(h(log.cards[0].component, { active: () => true }));
  await settle();
  snap("card", card);
  act(() => byText(card.container, "button", "Buzz default").click());
  await settle();
  snap("chose buzz", card);
  setColor(card.container.querySelector('input[aria-label="Keyboard focus ring color"]'), "#00FF00");
  await settle();
  snap("focus color", card);
  act(() => byText(card.container, "button", "Enrich Layer").click());
  await settle();
  snap("chose enrich layer", card);
  setColor(card.container.querySelector('input[aria-label="Deck color"]'), "#123456");
  await settle();
  snap("deck color", card);
  act(() => card.container.querySelector('button[aria-label="Reset Keyboard focus ring color"]').click());
  await settle();
  snap("reset focus", card);
  act(() => card.container.querySelector('button[aria-label="Reset Deck color"]').click());
  await settle();
  snap("reset deck", card);
  act(() => byText(card.container, "button", "Settings → Plugins").click());
  await settle();
  snap("open settings ok", card);
  answer = { status: "failed", reason: "unavailable" };
  act(() => byText(card.container, "button", "Settings → Plugins").click());
  await settle();
  snap("open settings failed", card);
  answer = Promise.reject(new Error("no"));
  act(() => byText(card.container, "button", "Settings → Plugins").click());
  await settle();
  snap("open settings rejected", card);
  opened.push(...log.opens);
  // Storage that refuses writes: the choice applies and the card says it was not saved.
  const setItem = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = () => { throw new Error("quota"); };
  act(() => byText(card.container, "button", "Buzz default").click());
  await settle();
  snap("unsaved choice", card);
  window.Storage.prototype.setItem = setItem;

  const inactive = render(h(log.cards[0].component, { active: () => false }));
  act(() => byText(inactive.container, "button", "Enrich Layer").click());
  await settle();
  snap("inactive card click", inactive);

  const page = render(h(log.pages[0].component, {}));
  await settle();
  snap("page", page);
  const inactivePage = render(h(log.pages[0].component, { active: () => false }));
  act(() => byText(inactivePage.container, "button", "Enrich Layer").click());
  await settle();
  snap("inactive page click", inactivePage);

  document.documentElement.removeAttribute("data-color-mode");
  await settle();
  snap("light page", page);

  const icons = [render(h(log.cards[0].icon, {})), render(h(log.cards[0].icon, { size: 16, strokeWidth: 1.5, className: "x", "data-x": "y" }))];
  const code = CODE.slice(0, 6).map(([source, language]) => render(h(log.codeBlocks[0].component, { code: source, language })).html());
  record("ui", { steps, opened, icons: icons.map((icon) => icon.html()), code });
  log.disposers[0]();
  record("uiDisposed", { cards: card.html().length > 0, root: rootState() });
});

test("page registration falls back without the icon, and rethrows when Buzz refuses both", () => {
  installDom();
  const once = fakeCtx({ pageRejects: 1 });
  plugin.apply(once.ctx);
  const twice = fakeCtx({ pageRejects: 2 });
  let error = null;
  try { plugin.apply(twice.ctx); } catch (caught) { error = caught.message; }
  record("pageFallback", { once: describeRegistrations(once.log), twice: describeRegistrations(twice.log), error });
  assert.equal(error, "rejected attempt 2");
  assert.equal(once.log.pageAttempts[0].icon.startsWith("data:image/svg+xml,"), true);
  assert.equal("icon" in once.log.pageAttempts[1], false);
});

test("every stylesheet head seen above, verbatim", () => {
  record("stylesheetHeads", Object.fromEntries([...heads].sort(([a], [b]) => a.localeCompare(b))));
});

test.after(() => {
  if (WRITE) writeFileSync(SNAPSHOT_URL, `${JSON.stringify(observed, null, 1)}\n`);
});
