// EL Hub on its own: the other team plugins missing, disabled, announcing junk or throwing where EL Hub reads what
// they leave behind (their version announcements in localStorage, their readiness records in sessionStorage, the
// theme's status attribute on <html>). Each read is guarded: a bad value reads as nothing recorded, never a broken page.
// And the other way: EL Hub's stylesheet reaches only EL Hub's own elements, and stopping it removes what it added.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

import { CATALOG, READINESS_KEY, VERSION_KEY_PREFIX } from "../plugin.js";
import { fakeReact, find, mapStorage, mount, render, statefulReact, text } from "./test-helpers.mjs";

const allInstalled = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));

/**
 * EL Hub's page with these window globals in place (restored after): each row's chip and version line, and each
 * Readiness check's chip.
 */
function view({ statuses, localStorage, sessionStorage, document, MutationObserver }) {
  const saved = Object.fromEntries(["localStorage", "sessionStorage", "document", "MutationObserver"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  Object.assign(globalThis, { localStorage, sessionStorage, document, MutationObserver });
  const s = statefulReact();
  const m = mount({ statuses, react: s.react });
  try {
    const page = s.render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
    const badge = (n) => text(find(n, (c) => c.props?.["data-el-badge"] !== undefined)[0]);
    const rows = find(page, (n) => n.props?.["data-el-plugin-row"] === "").map((r) => ({
      id: r.props["data-plugin"],
      chip: badge(r),
      version: text(find(r, (n) => n.props?.["data-el-plugin-version"] === "")[0]),
      install: find(r, (n) => n.props?.["data-el-action"] === "install").length > 0,
    }));
    const readiness = find(page, (n) => n.props?.["data-el-section"] === "readiness")[0];
    const checks = find(readiness, (n) => n.props?.["data-check"] !== undefined).map((li) => `${li.props["data-check"]}: ${badge(li)}`);
    return { rows, checks };
  } finally {
    s.stop();
    m.stop();
    for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  }
}

const quietDocument = (getAttribute) => ({ visibilityState: "visible", documentElement: { getAttribute }, addEventListener() {}, removeEventListener() {} });

test("with no other plugin installed and nothing recorded, every row offers Install and Readiness has nothing to check", () => {
  const { rows, checks } = view({ statuses: {}, localStorage: mapStorage(new Map()) });
  assert.equal(rows.length, CATALOG.length);
  for (const r of rows.filter((r) => r.id !== "enrichlayer.hub")) assert.ok(r.install, `${r.id} offers Install`);
  assert.deepEqual(checks, [], "a check is left out while its plugin is not installed");
});

test("junk version announcements, readiness records and theme status read as nothing recorded", () => {
  const nothing = view({ statuses: allInstalled, localStorage: mapStorage(new Map()), document: quietDocument(() => null) });
  const junkValues = ["not json", '{"semver":"x.y"}', '{"v":-1}', "[]", "null", '{"semver":42,"v":"9"}', '{"semver":"1.0.0-beta"}'];
  const junk = new Map(CATALOG.map((c, i) => [VERSION_KEY_PREFIX + c.id, junkValues[i % junkValues.length]]));
  const bad = view({
    statuses: allInstalled,
    localStorage: mapStorage(junk),
    sessionStorage: { getItem: (k) => (k.startsWith(`${READINESS_KEY}:`) ? '{"state":"great","checkedAt":"soon","summary":7}' : null) },
    document: quietDocument(() => "<junk>"),
  });
  assert.deepEqual(bad.rows, nothing.rows, "a junk announcement reads as no announcement");
  assert.deepEqual(bad.checks, ["deck: Not checked", "linear: Not checked", "provision: Not checked", "theme: Not checked"]);
  assert.deepEqual(bad.checks, nothing.checks);
});

test("reads that throw (storage blocked, the theme's attribute, MutationObserver) leave the page as with nothing recorded", () => {
  const nothing = view({ statuses: allInstalled, localStorage: mapStorage(new Map()), document: quietDocument(() => null) });
  const own = mapStorage(new Map());
  const boom = () => { throw new Error("boom"); };
  const thrown = view({
    statuses: allInstalled,
    localStorage: { ...own, getItem: (k) => (k.startsWith(VERSION_KEY_PREFIX) ? boom() : own.getItem(k)) },
    sessionStorage: { getItem: boom },
    document: quietDocument(boom),
    MutationObserver: class { constructor() { boom(); } },
  });
  assert.deepEqual(thrown.rows, nothing.rows);
  assert.deepEqual(thrown.checks, nothing.checks);
});

test("a disabled plugin (Buzz reports it absent) drops its Readiness check and offers Install, the rest unchanged", () => {
  const statuses = { ...allInstalled, "enrichlayer.deck": "absent", "enrichlayer.el-buzz-theme": "absent" };
  const { rows, checks } = view({ statuses, localStorage: mapStorage(new Map()), document: quietDocument(() => "active") });
  assert.deepEqual(checks, ["linear: Not checked", "provision: Not checked"]);
  assert.ok(rows.find((r) => r.id === "enrichlayer.deck").install);
  assert.ok(rows.find((r) => r.id === "enrichlayer.el-buzz-theme").install);
});

/** The rendered tree as HTML, without its <style> (attributes with a string, number or true value). */
function html(n) {
  if (n == null || n === false || n === true) return "";
  if (typeof n !== "object") return String(n).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  if (Array.isArray(n)) return n.map(html).join("");
  if (n.type === "style") return "";
  const kids = n.children.map(html).join("");
  if (typeof n.type !== "string") return kids;
  const attrs = Object.entries(n.props).filter(([k, v]) => k !== "key" && v != null && v !== false && typeof v !== "object" && typeof v !== "function")
    .map(([k, v]) => ` ${k === "className" ? "class" : k}${v === true ? "" : `="${String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`}`).join("");
  return `<${n.type}${attrs}>${kids}</${n.type}>`;
}

test("EL Hub's stylesheet (its copy of the shared component styles included) reaches only elements inside [data-el-hub]", () => {
  const m = mount({ statuses: { ...allInstalled, "enrichlayer.deck": "absent" } });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  m.stop();
  const css = text(find(tree, (n) => n.type === "style")[0]);
  const markup = html(tree);
  assert.match(markup, /^<section data-el-hub=""/);
  // The same markup again outside EL Hub's root: as another plugin drawing the same data-el-* attributes would.
  const other = markup.replace('<section data-el-hub=""', '<section data-el-other=""');
  const dom = new JSDOM(`<!doctype html><style>${css}</style><main id="hub">${markup}</main><main id="other">${other}</main>`);
  const { document } = dom.window;
  const selectors = [];
  const flat = (rules) => { for (const r of rules) { if (r.selectorText) selectors.push(r.selectorText); else if (r.cssRules) flat(r.cssRules); } };
  flat(document.styleSheets[0].cssRules);
  // Pseudo-elements never match in a query: drop them to see which elements a rule reaches.
  const reaches = (el) => selectors.filter((s) => el.matches(s.replace(/::?(?:before|after|placeholder|selection|marker|-webkit-[\w-]+)\b/g, ""))).length;
  const inside = [...document.querySelectorAll("#hub *")].reduce((sum, el) => sum + reaches(el), 0);
  assert.ok(selectors.length > 200 && inside > 500, `the page exercises the stylesheet (${selectors.length} rules, ${inside} matches)`);
  for (const el of document.querySelectorAll("#other *")) assert.equal(reaches(el), 0, el.outerHTML.slice(0, 120));
  dom.window.close();
});

test("stopping EL Hub removes the window listeners and timers it added, and only those", () => {
  const added = [], removed = [], timers = new Set();
  const keep = { addEventListener: globalThis.addEventListener, removeEventListener: globalThis.removeEventListener, setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval };
  const own = (type, fn) => ({ type, fn });
  Object.assign(globalThis, {
    addEventListener: (type, fn) => added.push(own(type, fn)),
    removeEventListener: (type, fn) => removed.push(own(type, fn)),
    setInterval: (fn, ms) => { const t = keep.setInterval(fn, ms); timers.add(t); return t; },
    clearInterval: (t) => { timers.delete(t); keep.clearInterval(t); },
  });
  try {
    const m = mount({ statuses: allInstalled });
    assert.ok(added.length > 0 && timers.size > 0, "EL Hub listens and polls while it runs");
    m.stop();
    assert.equal(timers.size, 0, "every interval cleared");
    assert.deepEqual(removed.map((r) => r.type).sort(), added.map((a) => a.type).sort());
    for (const a of added) assert.ok(removed.some((r) => r.type === a.type && r.fn === a.fn), `${a.type} listener removed`);
  } finally {
    Object.assign(globalThis, keep);
    if (keep.addEventListener === undefined) { delete globalThis.addEventListener; delete globalThis.removeEventListener; }
  }
});
