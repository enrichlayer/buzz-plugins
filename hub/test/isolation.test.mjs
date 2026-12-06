// EL Hub on its own: the other team plugins missing, disabled, announcing junk or throwing where EL Hub reads what
// they leave behind (their version announcements in localStorage, their readiness records in sessionStorage, the
// theme's status attribute on <html>). Each read is guarded: a bad value reads as nothing recorded, never a broken page.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, READINESS_KEY, VERSION_KEY_PREFIX } from "../plugin.js";
import { fakeReact, find, mapStorage, mount, statefulReact, text } from "./test-helpers.mjs";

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
