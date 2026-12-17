// Retired plugins: detection and the Remove row.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, RETIRED, countStatuses, installedRetired, removeSteps, summary, validateCatalog } from "../plugin.js";
import { fakeReact, find, mount, render, text } from "./test-helpers.mjs";

test("RETIRED lists Setup, the old EL Hub id, Linear (web) and the Enrich Layer theme, none of them still offered", () => {
  assert.deepEqual(RETIRED.map((r) => r.id), ["enrichlayer.setup", "el.hub", "enrichlayer.linear-web", "enrichlayer.el-buzz-theme"]);
  for (const r of RETIRED) assert.ok(!CATALOG.some((c) => c.id === r.id));
});

test("installed retired plugins count as needing action", () => {
  assert.deepEqual(installedRetired({ "enrichlayer.setup": "installed", "el.hub": "absent" }), ["enrichlayer.setup"]);
  assert.deepEqual(installedRetired({ "enrichlayer.setup": "unknown" }), [], "unknown is not installed");
  assert.deepEqual(installedRetired(undefined), []);
  const rows = validateCatalog(CATALOG);
  const all = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const c = countStatuses(rows, all, {}, ["enrichlayer.setup", "el.hub"]);
  assert.equal(c.remove, 2);
  assert.equal(summary(c), "2 to remove");
  assert.equal(summary({ missing: 1, unknown: 0, remove: 1 }), "1 to install, 1 to remove");
});

test("remove steps follow Buzz's Manage plugins menu", () => {
  assert.equal(removeSteps("Vertical Int Setup"), "In Settings → Plugins → Manage plugins, open Vertical Int Setup, choose ⋯ (More actions) → Delete, then Delete plugin.");
});

test("Hub shows a Remove row that opens the plugin in Manage plugins", async () => {
  const opened = [];
  const statuses = { ...Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), "enrichlayer.setup": "installed" };
  const m = mount({ statuses, services: { navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  assert.match(text(tree), /Vertical Int Setup.*No longer used: remove it/);
  assert.match(text(tree), /1 to remove|Remove the plugins we no longer use/);
  const [remove] = find(tree, (n) => n.props?.["data-el-action"] === "remove");
  assert.equal(remove.props["aria-label"], "Remove Vertical Int Setup");
  await remove.props.onClick();
  assert.deepEqual(opened, [{ version: 1, kind: "settings", section: "plugins", pluginId: "enrichlayer.setup" }]);
  assert.ok(!/EL Hub \(old version\)/.test(text(tree)), "not installed, not shown");
  m.stop();
});
