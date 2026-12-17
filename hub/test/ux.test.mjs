// EL Hub page layout: stable row action column, one toolbar placement, Set me up notice that clears
// itself, and honest "last checked".
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, CHECK_RESULT_KEY, CHECK_RESULT_MS, LATEST_VERSIONS, UPDATER_VERDICT_KEY_PREFIX, VERSION, lastCheckedAt, rowChip } from "../plugin.js";
import { fakeReact, find, mount, render, statefulReact, text } from "./test-helpers.mjs";

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
const NOW = Date.now();
const [A, B] = CATALOG.filter((c) => c.required && c.id !== "enrichlayer.hub"); // Set me up and the count cover required plugins
const allInstalled = () => Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));

function host({ statuses, snapshot = { status: "fresh", checkedAt: NOW, candidates: [], errors: [] }, source = "git", install = async () => "cancelled", refresh } = {}) {
  const subs = new Map();
  const installer = {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: (id, fn) => { subs.set(id, [...(subs.get(id) ?? []), fn]); return () => {}; },
    getInstallationSource: (id) => (typeof source === "function" ? source(id) : source),
    requestInstall: install,
    updates: { getSnapshot: () => (typeof snapshot === "function" ? snapshot() : snapshot), subscribe: () => () => {}, refresh: refresh ?? (async () => {}) },
  };
  return { installer, notify: (id) => (subs.get(id) ?? []).forEach((fn) => fn()) };
}

function page({ react, ...opts } = {}) {
  const h = host(opts);
  const sr = react ? statefulReact() : null;
  const m = mount({ statuses: opts.statuses, services: { pluginInstaller: h.installer }, session: opts.session ?? {}, ...(sr ? { react: sr.react } : {}) });
  const main = m.pages.find((p) => p.id === "main");
  const view = () => (sr ? sr.render(fakeReact.createElement(main.component, {})) : renderOnce(main));
  return { ...h, m, view, stop: () => { sr?.stop(); m.stop(); } };
}
const renderOnce = (main) => render(fakeReact.createElement(main.component, {}));

const rowOf = (tree, id) => find(tree, (n) => n.type === "li" && n.props?.["data-plugin"] === id)[0];
/**
 * The action column of a plugin row: always the same three slots (status chip, primary action, more).
 * Returns { chip, kind, label, props } where kind/label/props describe the primary button, or the chip
 * when the primary slot is empty; more is the label of the third slot's control ("" when empty).
 */
function actionShape(li) {
  const cols = li.children.filter((c) => c && typeof c === "object");
  const col = cols.at(-1);
  assert.equal(col.props["data-el-row-action"], "plugin", "the last child is the fixed action column");
  const slots = col.children.filter((c) => c && typeof c === "object");
  assert.deepEqual(slots.map((c) => c.props["data-el-slot"]), ["status", "primary", "more"], "the same three slots in every state");
  const one = (slot) => { const kids = slot.children.filter((c) => c && typeof c === "object"); assert.ok(kids.length <= 1); return kids[0]; };
  const chip = one(slots[0]);
  assert.ok(chip.props["data-el-badge"] !== undefined, "the status slot holds the chip");
  const primary = one(slots[1]);
  const more = one(slots[2]);
  const k = primary ?? chip;
  return { chip: text(chip), kind: primary ? "button" : "chip", label: text(k), props: k.props, more: more ? text(more) : "" };
}

test("pure: rowChip short labels, distinct unknown, lastCheckedAt prefers the newest known check", () => {
  assert.deepEqual(rowChip("installed", "current"), { tone: "success", label: "Up to date" });
  assert.equal(rowChip("installed", "unknown").tone, "unknown");
  assert.equal(rowChip("installed", "unknown").label, "Not checked");
  assert.match(rowChip("installed", undefined).title, /hasn't checked this one/);
  assert.equal(rowChip("installed", "unknown", true).label, "Checking…", "the first updater run is still to finish");
  assert.equal(rowChip("installed", "unknown", true).tone, "unknown", "quiet, like Not checked");
  assert.equal(rowChip("installed", "current", true).label, "Up to date", "a verdict wins over checking");
  assert.equal(rowChip("installed", "pinned").label, "Old version");
  assert.equal(rowChip("absent").label, "Not installed");
  assert.equal(lastCheckedAt({ checkedAt: null }, { a: { checkedAt: 5 }, b: { checkedAt: 9 }, c: {} }), 9, "snapshot reset after an install: the verdict time still stands");
  assert.equal(lastCheckedAt({ checkedAt: 20 }, { a: { checkedAt: 9 } }), 20);
  assert.equal(lastCheckedAt(null, {}), null);
});

test("plugin row: the action column keeps the same three slots (chip, primary, more) in every state", () => {
  const shapes = [];
  // Off macOS without an updater verdict, nothing says "Up to date"; a saved updater verdict does.
  const saved = (update) => globalThis.localStorage.setItem(UPDATER_VERDICT_KEY_PREFIX + A.id, JSON.stringify({ update, policySha: null, version: LATEST_VERSIONS[A.id] }));
  const states = [
    ["not installed", { [A.id]: "absent" }, {}],
    ["no updater verdict", {}, {}],
    ["up to date", {}, { saved: "current" }],
    ["folder install, latest version", {}, { source: "folder" }],
    ["update available", {}, { snapshot: { status: "fresh", checkedAt: NOW, errors: [], candidates: [{ token: "t", id: A.id, installedRevision: "1".repeat(64), candidateRevision: "2".repeat(64) }] } }],
  ];
  for (const [name, override, { saved: verdict, ...opts }] of states) {
    if (verdict) saved(verdict);
    const p = page({ statuses: { ...allInstalled(), ...override }, ...opts });
    const shape = actionShape(rowOf(p.view(), A.id));
    shapes.push([name, shape.chip, shape.kind, shape.label, shape.more]);
    p.stop();
    globalThis.localStorage.removeItem(UPDATER_VERDICT_KEY_PREFIX + A.id);
  }
  // EL Hub lists itself first and, being open, is never "Not installed" whatever the installer says.
  const self = page({ statuses: { ...allInstalled(), "enrichlayer.hub": "absent" } });
  const tree = self.view();
  assert.equal(find(tree, (n) => n.type === "li" && n.props?.["data-plugin"])[0].props["data-plugin"], "enrichlayer.hub");
  assert.deepEqual([actionShape(rowOf(tree, "enrichlayer.hub")).kind, actionShape(rowOf(tree, "enrichlayer.hub")).label], ["chip", "Not checked"]);
  assert.match(text(tree), new RegExp(`${CATALOG.filter((c) => c.required).length} of ${CATALOG.filter((c) => c.required).length} installed`));
  self.stop();
  assert.deepEqual(shapes, [
    ["not installed", "Not installed", "button", "Install", ""],
    ["no updater verdict", "Not checked", "chip", "Not checked", "Uninstall"],
    ["up to date", "Up to date", "chip", "Up to date", "Uninstall"],
    ["folder install, latest version", "Not checked", "chip", "Not checked", "Uninstall"],
    ["update available", "Update available", "button", "Update", "Uninstall"],
  ]);
});

test("plugin row: Install stays the same button in the same column while busy", async () => {
  let finish;
  const statuses = { ...allInstalled(), [A.id]: "absent" };
  const p = page({ react: true, statuses, install: () => new Promise((r) => { finish = r; }) });
  let shape = actionShape(rowOf(p.view(), A.id));
  shape.props.onClick();
  shape = actionShape(rowOf(p.view(), A.id));
  assert.deepEqual([shape.kind, shape.label, shape.props.disabled, shape.props["data-el-action"]], ["button", "Opening…", true, "install"]);
  statuses[A.id] = "installed";
  finish("installed");
  await settle();
  shape = actionShape(rowOf(p.view(), A.id));
  assert.deepEqual([shape.kind, shape.label], ["chip", "Not checked"], "installed; only the updater says Up to date");
  p.stop();
});

test("toolbar: one placement, stable Check for updates label, 'Checking…' shown once while EL Hub checks, never Buzz's checker", async () => {
  // A Mac whose policy download is held open: the check stays running until released.
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }, configurable: true, writable: true });
  let release;
  let refreshed = 0;
  const hostService = { runCommand: async () => null, spawn: async () => ({}), request: () => new Promise((r) => { release = () => r({ status: 404, headers: {}, body: "" }); }) };
  const h = host({ statuses: allInstalled(), refresh: async () => { refreshed++; } });
  const m = mount({ statuses: allInstalled(), services: { pluginInstaller: h.installer, host: hostService } });
  const main = m.pages.find((p) => p.id === "main");
  try {
    let tree = renderOnce(main);
    const toolbar = () => find(tree, (n) => n.props?.["data-el-toolbar"] === "plugins")[0];
    assert.ok(toolbar(), "the plugin toolbar sits outside the page header");
    assert.equal(find(tree, (n) => n.props?.["data-el-page-header"] !== undefined && find(n, (c) => c.props?.["data-el-action"] === "check-updates").length).length, 0);
    const check = () => find(toolbar(), (n) => n.props?.["data-el-action"] === "check-updates")[0];
    const last = () => text(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0]);
    assert.equal(text(check()), "Check for updates");
    assert.equal(last(), "Not checked yet", "EL Hub's own check time, not Buzz's");
    check().props.onClick();
    await settle();
    tree = renderOnce(main);
    assert.equal(text(check()), "Check for updates", "the button label does not change");
    assert.equal(check().props.disabled, true);
    assert.equal(text(toolbar()).split("Checking…").length - 1, 1, "Checking… appears once in the toolbar");
    assert.match(text(rowOf(tree, A.id)), /Checking…/, "a row without a verdict is checking too, not Not checked");
    assert.equal(last(), "Checking…");
    release();
    await settle();
    tree = renderOnce(main);
    assert.equal(check().props.disabled, false);
    assert.equal(last(), "Last check failed just now: could not reach GitHub", "a failed check says when and why, not 'Not checked yet'");
    assert.equal(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0].props.role, "status", "screen readers hear the result");
    const record = JSON.parse(globalThis.localStorage.getItem(CHECK_RESULT_KEY));
    assert.equal(record.version, VERSION);
    assert.equal(record.result.outcome, "failed");
    assert.ok(record.endedAt >= record.at);
    assert.equal(refreshed, 0, "Buzz's checker is never asked");
  } finally {
    m.stop();
    globalThis.localStorage.removeItem(CHECK_RESULT_KEY);
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  }
});

test("toolbar: the last run's result from CHECK_RESULT_KEY, also from the EL Hub this one replaced, then 'Checked <age>'", () => {
  const lastLine = (p) => text(find(p.view(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0]);
  const show = (record) => {
    globalThis.localStorage.setItem(CHECK_RESULT_KEY, JSON.stringify(record));
    const p = page({ statuses: allInstalled() });
    try { return lastLine(p); } finally { p.stop(); }
  };
  const now = Date.now();
  try {
    assert.equal(show({ at: now - 5_000, version: VERSION, endedAt: now - 1_000, result: { outcome: "applied", output: "enrichlayer.linear installed, current\n" } }),
      "Everything is up to date · checked just now");
    assert.match(show({ at: now - 5_000, version: VERSION, endedAt: now - 1_000, result: { outcome: "applied", output: "Updated Linear (enrichlayer.linear) at abc\n" } }),
      /^Updated Linear( to \d+\.\d+\.\d+)?$/);
    assert.equal(show({ at: now - 5_000, version: "0.0.1" }), `EL Hub updated to ${VERSION}`, "Buzz loaded this EL Hub in place of the one that ran the check");
    assert.equal(show({ at: now - CHECK_RESULT_MS - 5_000, version: VERSION, endedAt: now - CHECK_RESULT_MS - 1, result: { outcome: "unchanged" } }), "Not checked yet", "a minute later: back to the last check time");
  } finally {
    globalThis.localStorage.removeItem(CHECK_RESULT_KEY);
  }
});

test("Set me up: the stopped notice clears once statuses change, and can be dismissed", async () => {
  const statuses = { ...allInstalled(), [A.id]: "absent", [B.id]: "absent" };
  const p = page({ statuses, install: async () => "cancelled" });
  const go = () => find(p.view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0];
  assert.equal(go().props["data-el-button"], "primary", "Set me up is the one primary action");
  assert.ok(find(p.view(), (n) => n.props?.["data-el-toolbar-actions"] !== undefined && find(n, (c) => c.props?.["data-el-action"] === "set-me-up").length).length, "in the toolbar action group");
  go().props.onClick();
  await settle();
  assert.match(text(p.view()), /Stopped at 1 of 2: Install/);
  const notice = find(p.view(), (n) => n.props?.["data-el-section"] === "set-me-up")[0];
  assert.equal(notice.props["data-el-notice"], "", "shares the notice style");
  // The person installs the plugin some other way: the result is stale and goes away.
  statuses[A.id] = "installed";
  p.notify(A.id);
  assert.doesNotMatch(text(p.view()), /Stopped at/);
  // Stopped again, then dismissed.
  go().props.onClick();
  await settle();
  assert.match(text(p.view()), /Stopped at 1 of 1/);
  find(p.view(), (n) => n.props?.["data-el-action"] === "dismiss-setup")[0].props.onClick();
  assert.doesNotMatch(text(p.view()), /Stopped at/);
  // Everything installed: no button and no notice.
  statuses[B.id] = "installed";
  p.notify(B.id);
  const tree = p.view();
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0);
  assert.equal(find(tree, (n) => n.props?.["data-el-section"] === "set-me-up").length, 0);
  assert.equal(find(tree, (n) => n.props?.["data-el-button"] === "primary").length, 0, "no primary action when there is no work");
  p.stop();
});
