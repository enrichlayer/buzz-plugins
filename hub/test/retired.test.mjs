// Retired plugins: detection, the Remove row, and "Remove: X" in the report, Team status, tool and CLI.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CATALOG, RETIRED, STATUS_D, STATUS_KIND, buildStatusPayload, buildTeamRows, countStatuses, formatTeamReport, groupTeam,
  installedRetired, parseStatusEvent, removeSteps, reportKey, reportRowState, summary, teamStatusLine, teamSummary, validateCatalog,
} from "../plugin.js";
import { fakeReact, find, mount, render, text } from "./test-helpers.mjs";

const NOW = Date.parse("2026-12-03T12:00:00Z");
const pk = (n) => n.toString(16).padStart(64, "0");
const catalog = [{ id: "enrichlayer.linear", name: "Linear" }];
const ids = catalog.map((c) => c.id);
const current = { state: "installed", update: "current" };
const event = (pubkey, body) => ({ id: "a".repeat(64), pubkey, kind: STATUS_KIND, created_at: Math.floor((NOW - 3600_000) / 1000), tags: [["d", STATUS_D]], content: JSON.stringify(body) });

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

test("payload: retired is added only when something is installed, never duplicates the catalog", () => {
  const statuses = { "enrichlayer.linear": "installed" };
  const plain = buildStatusPayload(statuses, ids, NOW, {});
  assert.ok(!("retired" in plain), "unchanged shape for people with nothing to remove");
  const withOld = buildStatusPayload(statuses, ids, NOW, {}, ["el.hub", "enrichlayer.setup", "el.hub", "Bad Id", "enrichlayer.linear"]);
  assert.deepEqual(withOld.retired, ["el.hub", "enrichlayer.setup"]);
  assert.equal(withOld.v, 2);
  assert.notEqual(reportKey(plain), reportKey(withOld), "removing a retired plugin re-publishes");
  assert.equal(reportKey(plain), reportKey(buildStatusPayload(statuses, ids, NOW + 1, {}, [])));
});

test("parse, row state, line and groups show Remove: X", () => {
  const report = parseStatusEvent(event(pk(1), { v: 2, plugins: { "enrichlayer.linear": current }, catalog: ids, retired: ["enrichlayer.setup", "nope!", "el.unknown"] }));
  assert.deepEqual(report.retired, ["enrichlayer.setup", "el.unknown"]);
  const row = reportRowState(report, ids, new Map([["enrichlayer.linear", "Linear"]]));
  assert.deepEqual([row.state, row.remove], ["remove", ["Vertical Int Setup", "el.unknown"]]);
  assert.equal(teamStatusLine(row), "Remove: Vertical Int Setup, el.unknown");
  // An older report without the field has nothing to remove.
  assert.deepEqual(parseStatusEvent(event(pk(2), { v: 2, plugins: { "enrichlayer.linear": current }, catalog: ids })).retired, []);

  const missingToo = reportRowState({ plugins: { "enrichlayer.linear": { state: "not-installed" } }, retired: ["el.hub"] }, ids);
  assert.equal(missingToo.state, "missing");
  assert.equal(teamStatusLine({ ...missingToo }), "Missing: enrichlayer.linear · Remove: EL Hub (old version)");

  const reports = new Map([[pk(1), report], [pk(2), parseStatusEvent(event(pk(2), { v: 2, plugins: { "enrichlayer.linear": current }, catalog: ids }))]]);
  const roster = [{ pubkey: pk(1), role: "member" }, { pubkey: pk(2), role: "member" }];
  const profile = (p) => ({ name: p === pk(1) ? "Ana" : "Ben" });
  const team = buildTeamRows({ roster, reports, catalog, profile, now: NOW });
  assert.equal(team.counts.remove, 1);
  assert.equal(team.counts.upToDate, 1);
  assert.match(teamSummary(team.counts), /1 to remove old plugins/);
  const g = groupTeam(team, { now: NOW });
  assert.deepEqual(g.groups.remove.map((p) => [p.name, p.plugins]), [["Ana", ["Vertical Int Setup", "el.unknown"]]]);
  assert.equal(g.counts.remove, 1);
  assert.equal(g.counts.needsAction, 1);
  assert.match(g.summary, /1 remove old plugins/);
  assert.match(formatTeamReport(g), /No longer used: remove \(1\)\n {2}- Ana \(.*\) · .*Remove: Vertical Int Setup, el.unknown/);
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
