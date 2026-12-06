// EL Hub's row for an installed plugin: the version is the one the plugin itself announces (the code actually running),
// the baked LATEST_VERSIONS only when it announces none, and teammates' reports never; "Up to date" / "Update available"
// come only from the updater's verdict under the signed policy (or the last one saved), never from versions. Regression:
// EL Hub 1.7.1 showed Enrich Layer "v1.10.2 · Up to date" with 1.11.0 installed and announced, 1.10.0 baked, and a
// teammate reporting 1.10.2; earlier one showed "v1.5.1 · Update available" with 1.8.0 installed.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCEMENT_POLL_MS, CATALOG, LATEST_VERSIONS, LEGACY_VERSIONS, UPDATER_VERDICT_KEY_PREFIX, VERSION_KEY_PREFIX,
  noteSeenVersion, pluginUpdateState, readSavedVerdict, saveUpdaterVerdicts,
} from "../plugin.js";
import { announced, fakeReact, find, mapStorage, mount, render, text } from "./test-helpers.mjs";

const ID = "enrichlayer.enrich";
const BAKED = LATEST_VERSIONS[ID];
const REV = "a".repeat(64);
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
const [major, minor] = BAKED.split(".").map(Number);
const NEWER = `${major}.${minor + 1}.0`; // released after this EL Hub: what the plugin announces
const BETWEEN = `${major}.${minor}.9`; // a teammate's report, newer than the baked list, older than the announcement
const state = (extra) => pluginUpdateState({ id: ID, status: "installed", source: "git", origin: "unknown", revision: REV, snapshot: null, now: 1, ...extra });

const announce = (store, id, semver) => store.set(VERSION_KEY_PREFIX + id, JSON.stringify({ v: LEGACY_VERSIONS[id] ?? 1, semver, at: 1 }));
const saveVerdict = (store, id, update, version, policySha = null) => store.set(UPDATER_VERDICT_KEY_PREFIX + id, JSON.stringify({ update, policySha, version }));

/** EL Hub mounted over `store`; mac: a Mac whose first updater run has not finished. */
function open(store, { mac = false } = {}) {
  const saved = { storage: globalThis.localStorage, nav: Object.getOwnPropertyDescriptor(globalThis, "navigator") };
  globalThis.localStorage = mapStorage(announced(store));
  if (mac) Object.defineProperty(globalThis, "navigator", { value: MAC, configurable: true, writable: true });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const m = mount({ statuses, services: { pluginInstaller: {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: () => () => {},
    getInstallationSource: () => "git",
    getInstallationArtifactHash: () => ({ status: "available", sha256: REV }),
  } } });
  const row = () => text(find(render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {})), (n) => n.props?.["data-plugin"] === ID)[0]);
  const close = () => {
    m.stop();
    globalThis.localStorage = saved.storage;
    if (saved.nav) Object.defineProperty(globalThis, "navigator", saved.nav); else delete globalThis.navigator;
  };
  return { row, close };
}

test("(a) baked 1.10.0, announced 1.11.0, updater current: v1.11.0, Up to date (a teammate's 1.10.2 never shows)", () => {
  assert.deepEqual(state({ version: "1.11.0", latestVersion: "1.10.0", updater: "current" }),
    { revision: REV, version: "1.11.0", latestVersion: "1.10.0", update: "current" });
  // Through the page: announced newer than the baked list, a teammate's report in between, the saved updater verdict.
  noteSeenVersion(ID, BETWEEN);
  const store = new Map();
  announce(store, ID, NEWER);
  saveVerdict(store, ID, "current", NEWER);
  const t = open(store);
  try {
    assert.match(t.row(), new RegExp(`v${NEWER.replaceAll(".", "\\.")}`));
    assert.match(t.row(), /Up to date/);
    assert.doesNotMatch(t.row(), new RegExp(`v${BETWEEN.replaceAll(".", "\\.")}|v${BAKED.replaceAll(".", "\\.")}\\b`));
  } finally { t.close(); }
});

test("(b) an announcement that changes after EL Hub rendered updates the row: on `storage` and on the visible-page poll", (t) => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_800_000_000_000 });
  const listeners = new Map();
  const had = { add: globalThis.addEventListener, remove: globalThis.removeEventListener };
  globalThis.addEventListener = (type, fn) => listeners.set(type, fn);
  globalThis.removeEventListener = (type) => listeners.delete(type);
  t.after(() => { mock.timers.reset(); globalThis.addEventListener = had.add; globalThis.removeEventListener = had.remove; });
  const store = new Map();
  announce(store, ID, BAKED);
  const page = open(store);
  try {
    assert.match(page.row(), new RegExp(`v${BAKED.replaceAll(".", "\\.")}`));
    // Another window: the storage event.
    announce(store, ID, NEWER);
    listeners.get("storage")?.({ key: VERSION_KEY_PREFIX + ID });
    assert.match(page.row(), new RegExp(`v${NEWER.replaceAll(".", "\\.")}`), "storage event");
    // The same window (no storage event): the poll while the page is visible.
    const later = `${major}.${minor + 2}.0`;
    announce(store, ID, later);
    mock.timers.tick(ANNOUNCEMENT_POLL_MS);
    assert.match(page.row(), new RegExp(`v${later.replaceAll(".", "\\.")}`), "30 s poll");
    assert.doesNotMatch(page.row(), /Update available/);
  } finally { page.close(); }
});

test("(c) baked newer than the announcement, updater says outdated: Update available at the announced version", () => {
  assert.deepEqual(state({ version: "1.10.0", latestVersion: "1.11.0", updater: "available" }),
    { revision: REV, version: "1.10.0", latestVersion: "1.11.0", update: "available" });
  const older = `${major}.${minor - 1 >= 0 ? minor - 1 : 0}.0`;
  const store = new Map();
  announce(store, ID, older);
  saveVerdict(store, ID, "available", older);
  const t = open(store, { mac: true });
  try {
    assert.match(t.row(), new RegExp(`v${older.replaceAll(".", "\\.")}`));
    assert.match(t.row(), /Update available/);
  } finally { t.close(); }
});

test("(d) no updater result: no Up to date or Update available, whatever the baked list or teammates say", () => {
  noteSeenVersion(ID, `${major + 1}.0.0`);
  for (const version of ["1.0.0", BAKED, NEWER]) assert.equal(state({ version, latestVersion: BAKED }).update, "unknown", version);
  const store = new Map();
  announce(store, ID, "1.0.0");
  const mac = open(store, { mac: true });
  try {
    assert.match(mac.row(), /Checking…/, "a Mac before its first updater run");
    assert.doesNotMatch(mac.row(), /Up to date|Update available/);
  } finally { mac.close(); }
  announce(store, ID, BAKED);
  const off = open(store);
  try {
    assert.match(off.row(), /Not checked/, "off macOS, where the updater cannot run");
    assert.doesNotMatch(off.row(), /Up to date|Update available/);
  } finally { off.close(); }
});

test("(e) v1.5.1 announced, 1.8.0 installed: never Update available from versions; v1.8.0 Up to date once it announces", (t) => {
  assert.equal(state({ version: "1.5.1", latestVersion: "1.8.0" }).update, "unknown", "a Mac: the versions decide nothing");
  assert.deepEqual(state({ version: "1.8.0", latestVersion: "1.8.0", updater: "current" }),
    { revision: REV, version: "1.8.0", latestVersion: "1.8.0", update: "current" });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_800_000_000_000 });
  t.after(() => mock.timers.reset());
  const store = new Map();
  announce(store, ID, "1.5.1");
  saveVerdict(store, ID, "current", BAKED); // the last run's verdict, for the version now installed
  const page = open(store, { mac: true });
  try {
    assert.match(page.row(), /v1\.5\.1/);
    assert.doesNotMatch(page.row(), /Update available|Up to date/, "the saved verdict was for another version");
    announce(store, ID, BAKED); // Buzz reloads the updated plugin, which announces itself
    mock.timers.tick(ANNOUNCEMENT_POLL_MS);
    assert.match(page.row(), new RegExp(`v${BAKED.replaceAll(".", "\\.")}`));
    assert.match(page.row(), /Up to date/);
  } finally { page.close(); }
});

test("saved verdicts: per plugin, for the announced version and policy they were made for", () => {
  const store = new Map();
  const storage = mapStorage(store);
  const verdicts = { current: { [ID]: REV }, behind: { "enrichlayer.linear": REV } };
  const ids = [ID, "enrichlayer.linear", "enrichlayer.deck"];
  store.set(UPDATER_VERDICT_KEY_PREFIX + "enrichlayer.deck", "{}");
  saveUpdaterVerdicts({ verdicts, ids, revisions: { [ID]: REV, "enrichlayer.linear": REV, "enrichlayer.deck": REV }, policySha: "p1", versionOf: (id) => (id === ID ? NEWER : 3), storage });
  assert.equal(store.has(UPDATER_VERDICT_KEY_PREFIX + "enrichlayer.deck"), false, "no verdict: the old one is removed");
  assert.equal(readSavedVerdict(ID, { version: NEWER, policySha: null }, storage), "current");
  assert.equal(readSavedVerdict(ID, { version: NEWER, policySha: "p1" }, storage), "current");
  assert.equal(readSavedVerdict(ID, { version: NEWER, policySha: "p2" }, storage), undefined, "another policy");
  assert.equal(readSavedVerdict(ID, { version: BAKED, policySha: null }, storage), undefined, "another announced version");
  assert.equal(readSavedVerdict("enrichlayer.linear", { version: 3, policySha: "p1" }, storage), "available");
  assert.equal(readSavedVerdict("enrichlayer.deck", { version: 3 }, storage), undefined);
  assert.equal(readSavedVerdict(ID, { version: NEWER }, { getItem: () => { throw new Error("x"); } }), undefined, "never throws");
});
