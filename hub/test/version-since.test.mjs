// "v6 · updated today 2:17 PM" on each installed row: since-tracking and the label.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, VERSION_KEY_PREFIX, VERSION_SINCE_KEY_PREFIX, trackVersionSince, versionLabel } from "../plugin.js";
import { fakeReact, find, mapStorage, mount, render, text } from "./test-helpers.mjs";

const at = (y, m, d, hh, mm) => new Date(y, m - 1, d, hh, mm).getTime();

test("no history records the version without a date", () => {
  const s = mapStorage(new Map());
  assert.deepEqual(trackVersionSince("enrichlayer.standups", 6, 1000, s), { version: 6, since: null });
  assert.deepEqual(JSON.parse(s.getItem(VERSION_SINCE_KEY_PREFIX + "enrichlayer.standups")), { v: 6, since: null });
});

test("the same version keeps its date; a new version sets it to now", () => {
  const s = mapStorage(new Map());
  trackVersionSince("p", 6, 1000, s);
  assert.deepEqual(trackVersionSince("p", 6, 2000, s), { version: 6, since: null });
  assert.deepEqual(trackVersionSince("p", 7, 3000, s), { version: 7, since: 3000 });
  assert.deepEqual(trackVersionSince("p", 7, 9000, s), { version: 7, since: 3000 });
  assert.deepEqual(trackVersionSince("p", 8, 9500, s), { version: 8, since: 9500 });
});

test("no or invalid version tracks nothing; broken storage never throws", () => {
  const s = mapStorage(new Map());
  assert.equal(trackVersionSince("p", undefined, 1, s), null);
  assert.equal(s.store.size, 0);
  s.setItem(VERSION_SINCE_KEY_PREFIX + "p", "{not json");
  assert.deepEqual(trackVersionSince("p", 3, 5, s), { version: 3, since: null });
  const throwing = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };
  assert.deepEqual(trackVersionSince("p", 3, 5, throwing), { version: 3, since: null });
});

test("label: version only, today, yesterday, a date, another year", () => {
  const now = at(2026, 12, 4, 18, 0);
  assert.equal(versionLabel(6, null, now), "v6");
  assert.equal(versionLabel(undefined, at(2026, 12, 4, 14, 17), now), "");
  assert.equal(versionLabel(6, at(2026, 12, 4, 14, 17), now), "v6 · updated today 2:17 PM");
  assert.equal(versionLabel(6, at(2026, 12, 4, 0, 5), now), "v6 · updated today 12:05 AM");
  assert.equal(versionLabel(6, at(2026, 12, 3, 9, 5), now), "v6 · updated yesterday 9:05 AM");
  assert.equal(versionLabel(6, at(2026, 11, 28, 12, 30), now), "v6 · updated Nov 28");
  assert.equal(versionLabel(6, at(2025, 12, 30, 8, 0), at(2026, 1, 2, 8, 0)), "v6 · updated Dec 30, 2025");
});

test("installed rows show the version line; EL Hub's own row too; absent rows do not", () => {
  const prev = globalThis.localStorage;
  const s = mapStorage(new Map());
  globalThis.localStorage = s;
  let m;
  try {
    s.setItem(VERSION_KEY_PREFIX + "enrichlayer.standups", JSON.stringify({ v: 4, at: 1 }));
    s.setItem(VERSION_SINCE_KEY_PREFIX + "enrichlayer.standups", JSON.stringify({ v: 3, since: null }));
    const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
    statuses["enrichlayer.linear"] = "absent";
    s.setItem(VERSION_KEY_PREFIX + "enrichlayer.linear", JSON.stringify({ v: 2, at: 1 }));
    m = mount({ statuses });
    const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
    const row = (id) => find(tree, (n) => n.props?.["data-plugin"] === id)[0];
    const line = (id) => find(row(id), (n) => n.props?.["data-el-plugin-version"] !== undefined)[0];
    assert.match(text(line("enrichlayer.standups")), /^v4 · updated today \d{1,2}:\d{2} [AP]M$/);
    assert.match(text(line("enrichlayer.hub")), /^v\d+\.\d+\.\d+$/);
    assert.equal(line("enrichlayer.linear"), undefined);
  } finally {
    m?.stop();
    globalThis.localStorage = prev;
  }
});
