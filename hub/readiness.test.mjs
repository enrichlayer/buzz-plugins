// What EL Hub took over from the retired Setup plugin: Readiness, the setup report and Browse channels.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CATALOG, communityHost, directoryRows, joinedChannelIds, observationAge, parseObservation, readinessChecks,
  readinessSummary, setupReportText, validateCatalog,
} from "./plugin.js";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const viewer = "a".repeat(64);

test("the catalog no longer offers the Setup plugin", () => {
  assert.ok(!CATALOG.some((c) => c.id === "enrichlayer.setup" || c.source.path === "setup"));
});

test("observation age labels and staleness", () => {
  assert.deepEqual(observationAge(NOW - 30_000, NOW), { label: "just now", changesAt: NOW - 30_000 + 60_000, stale: false });
  assert.equal(observationAge(NOW - 3 * H, NOW).label, "3 hours ago");
  assert.equal(observationAge(NOW - 25 * H, NOW).label, "1 day ago");
  assert.equal(observationAge(NOW - 25 * H, NOW).stale, true);
});

test("parseObservation accepts only well-formed past results", () => {
  const ok = parseObservation(JSON.stringify({ state: "attention", summary: "Token expired", checkedAt: NOW - H, checkId: "gh-auth" }), NOW);
  assert.equal(ok.state, "attention");
  assert.equal(ok.checkId, "gh-auth");
  assert.equal(parseObservation(JSON.stringify({ state: "ready", summary: "x", checkedAt: NOW + H }), NOW), null, "future");
  assert.equal(parseObservation(JSON.stringify({ state: "great", summary: "x", checkedAt: NOW }), NOW), null);
  assert.equal(parseObservation("not json", NOW), null);
  assert.equal(parseObservation(null, NOW), null);
  assert.equal(parseObservation(JSON.stringify({ state: "ready", summary: "x", checkedAt: NOW - H, checkId: "bad id!" }), NOW).checkId, null);
});

test("readiness checks follow installed plugins and recorded results", () => {
  const installed = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const machine = parseObservation(JSON.stringify({ state: "attention", summary: "gh not signed in", checkedAt: NOW - H, checkId: "gh" }), NOW);
  const roles = parseObservation(JSON.stringify({ state: "ready", summary: "All roles", checkedAt: NOW - 30 * H }), NOW);
  const checks = readinessChecks({ statuses: installed, observations: { machine, roles }, themeStatus: "active" });
  assert.deepEqual(checks.map((c) => [c.id, c.state]), [["deck", "attention"], ["linear", "unknown"], ["provision", "stale"], ["theme", "ready"]]);
  assert.deepEqual(checks[0].target, { pluginId: "enrichlayer.deck", pageId: "operator", params: { topic: "setup-health", finding: "gh" } });
  assert.deepEqual(checks[3].target, { settings: "enrichlayer.el-buzz-theme/el-buzz-theme" });
  assert.equal(readinessSummary(checks), "2 need attention");

  const none = readinessChecks({ statuses: { "enrichlayer.deck": "absent", "enrichlayer.linear": "absent", "enrichlayer.provision": "absent", "enrichlayer.el-buzz-theme": "absent" } });
  assert.deepEqual(none, []);
  assert.equal(readinessSummary(none), "Nothing to check");
  const unknown = readinessChecks({ statuses: { ...installed, "enrichlayer.deck": "absent", "enrichlayer.provision": "absent" } });
  assert.equal(readinessSummary(unknown), "2 to check");
  assert.equal(readinessChecks({ statuses: installed, themeStatus: "check" }).find((c) => c.id === "theme").state, "attention");
});

test("community host comes from the scope only", () => {
  assert.equal(communityHost({ scope: `wss://relay.example.test:${viewer}` }), "relay.example.test");
  assert.equal(communityHost({ session: { scope: "https://relay.example.test" } }), "relay.example.test");
  assert.equal(communityHost({}), "");
  assert.equal(communityHost({ scope: "not a url" }), "");
});

test("setup report: names, states and short revisions, no tokens", () => {
  const rows = validateCatalog(CATALOG);
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.deck"] = "absent";
  const details = { "enrichlayer.linear": { update: "available", token: "secret-token", revision: "e".repeat(64) } };
  const text = setupReportText({ host: "relay.example.test", viewer, rows, statuses, details, checker: { status: "fresh", checkedAt: NOW }, generatedAt: "now", extra: ["Remove: Old plugin"] });
  assert.match(text, /^\*\*EL Hub setup report\*\*/);
  // The count covers required plugins only: Operator (optional) missing does not count as "to install".
  const required = CATALOG.filter((c) => c.required).length;
  assert.match(text, new RegExp(`Team plugins: ${required} of ${required} installed · 0 to install · 1 to update`));
  assert.match(setupReportText({ rows, statuses: { ...statuses, "enrichlayer.linear": "absent" } }), new RegExp(`Team plugins: ${required - 1} of ${required} installed · 1 to install`));
  assert.match(text, /Identity: aaaaaaaa…/);
  assert.match(text, /- Linear \(enrichlayer.linear\): Update available · eeeeeeeeeeee/);
  assert.match(text, /- Operator \(enrichlayer.deck\) · optional: Not installed/);
  assert.match(text, /Remove: Old plugin/);
  assert.match(text, /Update check: fresh · 2026-12-03T12:00:00.000Z/);
  assert.ok(!text.includes("secret-token"));
  assert.match(setupReportText({ rows, statuses: {}, viewer: "nope" }), /Identity: not connected[\s\S]*Update check: unavailable/);
  assert.ok(setupReportText({ rows, statuses, extra: Array(400).fill("x".repeat(20)) }).length <= 4000);
});

test("browse channels: open streams and forums, unjoined first, filtered", () => {
  const directory = [
    { id: "b", name: "build", description: "CI talk", channelType: "stream" },
    { id: "a", name: "announcements", channelType: "forum" },
    { id: "a", name: "dup" },
    { id: "d", name: "secret-dm", channelType: "dm" },
    { id: "x", name: "old", archived: true },
    { id: "c", name: "", description: "" },
  ];
  const joined = joinedChannelIds({ channels: [{ id: "b" }, { id: "c", viewerMembership: { joined: false } }] });
  assert.deepEqual([...joined], ["b"]);
  const rows = directoryRows(directory, joined, new Map([["a", 4]]));
  assert.deepEqual(rows.map((r) => [r.id, r.joined, r.members]), [["a", false, 4], ["c", false, undefined], ["b", true, undefined]]);
  assert.deepEqual(directoryRows(directory, joined, null, "ci").map((r) => r.id), ["b"]);
});
