import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  ARCHIVED_KIND, CATALOG, REPORT_REFRESH_MS, REPORT_STALE_MS, ROSTER_KIND, STATUS_D, STATUS_KIND,
  ageText, apply, loadTeam, buildStatusPayload, buildTeamRows, confirmSend, clearStaleReports, latestReports, parseArchived, parseRoster,
  parseStatusEvent, publishDue, readLastReport, reportKey, reportState, teamStatusLine, teamSummary, writeLastReport,
  UPDATE_REFRESH_MS, UPDATE_VERDICT_MS, countStatuses, parsePluginEntry, pluginUpdateState, reportRowState, statusChip, summary,
  updateRefreshDue, LATEST_VERSIONS, VERSION,
} from "../plugin.js";
import { setStatusChannelReporting } from "../plugin.js";
// These tests cover the reporting code, which is off by default (status-channel.ts).
setStatusChannelReporting(true);
import { STATUS_CHANNEL_ID, announced, sentReport, withStatusChannel } from "./test-helpers.mjs";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const pk = (n) => n.toString(16).padStart(64, "0");
const catalog = [
  { id: "enrichlayer.setup", name: "Setup" },
  { id: "enrichlayer.linear", name: "Linear" },
  { id: "enrichlayer.review", name: "Reviews" },
];
const ids = catalog.map((c) => c.id);

function statusEvent(pubkey, plugins, { at = NOW - H, id = "a".repeat(64), d = STATUS_D, extraTags = [], content } = {}) {
  return {
    id, pubkey, kind: STATUS_KIND, created_at: Math.floor(at / 1000),
    tags: [["d", d], ...extraTags],
    content: content ?? JSON.stringify({ v: 1, plugins, catalog: Object.keys(plugins), updatedAt: new Date(at).toISOString() }),
  };
}
const allInstalled = Object.fromEntries(ids.map((id) => [id, "installed"]));
const v2Event = (pubkey, plugins, opts = {}) =>
  statusEvent(pubkey, plugins, { ...opts, content: JSON.stringify({ v: 2, plugins, catalog: Object.keys(plugins), updatedAt: new Date(opts.at ?? NOW - H).toISOString() }) });
const current = (revision = "ab".repeat(6)) => ({ state: "installed", revision, update: "current" });
const allCurrent = Object.fromEntries(ids.map((id) => [id, current()]));

test("report payload v2 carries states, short revisions and update flags only, keyed without updatedAt", () => {
  assert.equal(reportState("installed"), "installed");
  assert.equal(reportState("absent"), "not-installed");
  assert.equal(reportState("unknown"), "unknown");
  assert.equal(reportState(undefined), "unknown");
  const full = "0123456789abcdef".repeat(4);
  const newer = "fedcba9876543210".repeat(4);
  const details = {
    "enrichlayer.setup": { revision: full, update: "available", latest: newer, token: "secret-token", checkedAt: NOW },
    "enrichlayer.linear": { revision: full, update: "current" },
    "enrichlayer.review": { update: "bogus", revision: "/home/me" },
  };
  const statuses = { "enrichlayer.setup": "installed", "enrichlayer.linear": "absent", "enrichlayer.review": "installed" };
  const p = buildStatusPayload(statuses, [...ids, "Bad Id", "enrichlayer.setup"], NOW, details);
  assert.deepEqual(p, {
    v: 2,
    plugins: {
      "enrichlayer.setup": { state: "installed", revision: "0123456789ab", update: "available", latest: "fedcba987654" },
      "enrichlayer.linear": { state: "not-installed" },
      "enrichlayer.review": { state: "installed", update: "unknown" },
    },
    catalog: ids,
    updatedAt: "2026-12-03T12:00:00.000Z",
  });
  assert.ok(!JSON.stringify(p).includes("secret-token"), "update tokens are never published");
  assert.ok(!JSON.stringify(p).includes("/home"));
  assert.deepEqual(Object.keys(p).sort(), ["catalog", "plugins", "updatedAt", "v"]);
  // Without details (older host): installed plugins report update unknown.
  assert.deepEqual(buildStatusPayload({ "enrichlayer.setup": "installed" }, ["enrichlayer.setup"], NOW).plugins, { "enrichlayer.setup": { state: "installed", update: "unknown" } });

  const later = buildStatusPayload({ ...statuses }, [...ids].reverse(), NOW + 5 * H, { ...details, "enrichlayer.setup": { ...details["enrichlayer.setup"], token: "other" } });
  assert.equal(reportKey(later), reportKey(p), "order, time and tokens do not change the key");
  const installedNow = buildStatusPayload({ ...statuses, "enrichlayer.linear": "installed" }, ids, NOW, details);
  assert.notEqual(reportKey(installedNow), reportKey(p));
  const updated = buildStatusPayload(statuses, ids, NOW, { ...details, "enrichlayer.setup": { revision: newer, update: "current" } });
  assert.notEqual(reportKey(updated), reportKey(p), "an update changes revision and flag");
  const verdictOnly = buildStatusPayload(statuses, ids, NOW, { ...details, "enrichlayer.review": { update: "current" } });
  assert.notEqual(reportKey(verdictOnly), reportKey(p), "a new verdict alone changes the key");
  assert.deepEqual(buildStatusPayload(null, null, NOW).plugins, {});
});

test("update verdict comes from Buzz's own checker and never infers current from a stale check", () => {
  const id = "enrichlayer.setup";
  const rev = "1".repeat(64);
  const cand = { token: "t1", id, name: "Setup", installedRevision: rev, candidateRevision: "2".repeat(64) };
  const fresh = { status: "fresh", checkedAt: NOW - 60_000, candidates: [], errors: [] };
  const base = { id, status: "installed", source: "git", origin: "main", revision: rev, now: NOW };
  assert.deepEqual(pluginUpdateState({ ...base, status: "absent", snapshot: fresh }), {});
  assert.deepEqual(pluginUpdateState({ ...base, snapshot: { ...fresh, candidates: [cand] } }),
    { revision: rev, update: "available", latest: "222222222222" });
  // A candidate still listed while it is stale is still a known update.
  assert.equal(pluginUpdateState({ ...base, snapshot: { ...fresh, status: "stale", candidates: [cand] } }).update, "available");
  // A candidate for a revision no longer installed (already updated) is not a verdict.
  assert.equal(pluginUpdateState({ ...base, revision: "3".repeat(64), snapshot: { ...fresh, candidates: [cand] } }).update, "unknown");
  // No digest API: the candidate's installed revision is used.
  assert.equal(pluginUpdateState({ ...base, revision: undefined, snapshot: { ...fresh, candidates: [cand] } }).revision, rev);
  assert.deepEqual(pluginUpdateState({ ...base, snapshot: fresh }), { revision: rev, update: "current", checkedAt: NOW - 60_000 });
  assert.equal(pluginUpdateState({ ...base, snapshot: { ...fresh, status: "error", errors: [{ id: "other", message: "x" }] } }).update, "current");
  assert.equal(pluginUpdateState({ ...base, snapshot: { ...fresh, status: "error", errors: [{ id, message: "x" }] } }).update, "unknown");
  for (const source of ["folder", "url", "bundled", "unavailable", undefined]) {
    assert.equal(pluginUpdateState({ ...base, source, snapshot: fresh }).update, "unknown", `${source} is not checked by Buzz`);
  }
  for (const status of ["stale", "checking", "disabled", "unavailable"]) {
    assert.equal(pluginUpdateState({ ...base, snapshot: { ...fresh, status } }).update, "unknown", status);
  }
  assert.deepEqual(pluginUpdateState({ ...base, revision: undefined, source: undefined, snapshot: null }), { update: "unknown" }, "no update API");
  // An earlier current verdict holds for 24h while the same revision stays installed.
  const previous = { revision: rev, update: "current", at: NOW - 3 * H };
  const stale = { ...fresh, status: "stale" };
  assert.equal(pluginUpdateState({ ...base, snapshot: stale, previous }).update, "current");
  assert.equal(pluginUpdateState({ ...base, snapshot: stale, previous: { ...previous, revision: "4".repeat(64) } }).update, "unknown");
  assert.equal(pluginUpdateState({ ...base, snapshot: stale, previous: { ...previous, at: NOW - UPDATE_VERDICT_MS } }).update, "unknown");

  assert.equal(updateRefreshDue(null, 0, NOW), false);
  assert.equal(updateRefreshDue({ status: "fresh", checkedAt: 0 }, 0, NOW), false);
  assert.equal(updateRefreshDue({ status: "disabled", checkedAt: null }, 0, NOW), false);
  assert.equal(updateRefreshDue({ status: "stale", checkedAt: null }, 0, NOW), true);
  assert.equal(updateRefreshDue({ status: "stale", checkedAt: NOW - H }, 0, NOW), false);
  assert.equal(updateRefreshDue({ status: "stale", checkedAt: NOW - UPDATE_REFRESH_MS }, NOW - H, NOW), false, "Hub tried an hour ago");
  assert.equal(updateRefreshDue({ status: "stale", checkedAt: NOW - UPDATE_REFRESH_MS }, NOW - UPDATE_REFRESH_MS, NOW), true);
  // A team plugin (in the baked list): only the updater's verdict decides; where the updater cannot run, a lower
  // announced version is behind and versions never say current. Buzz's candidate still wins for its token.
  const v = { ...base, snapshot: { ...fresh, status: "stale" }, latestVersion: 5 };
  assert.deepEqual(pluginUpdateState({ ...v, version: 3 }), { revision: rev, version: 3, latestVersion: 5, update: "unknown" }, "no updater verdict: no badge");
  assert.equal(pluginUpdateState({ ...v, snapshot: fresh, version: 5 }).update, "unknown", "Buzz's checker is off for team plugins: its silence is no verdict");
  assert.deepEqual(pluginUpdateState({ ...v, version: 3, updater: "current" }), { revision: rev, version: 3, latestVersion: 5, update: "current" });
  const off = { ...v, updaterless: true };
  assert.equal(pluginUpdateState({ ...off, version: 3 }).update, "available", "no updater: a lower announced version is out of date");
  assert.equal(pluginUpdateState({ ...off, version: 5 }).update, "unknown", "no updater: the baked version is not behind, but not Up to date either");
  assert.equal(pluginUpdateState({ ...off, version: 6 }).update, "unknown", "newer than this EL Hub's catalog");
  assert.equal(pluginUpdateState({ ...off, version: undefined }).update, "pinned", "nothing announced: code from before the version stamps");
  assert.equal(pluginUpdateState({ ...v, version: 5, snapshot: { ...fresh, candidates: [cand] } }).update, "available");
  assert.equal(pluginUpdateState({ ...v, version: 5, origin: "pinned" }).update, "pinned", "a tag install stays pinned");
});

test("own checklist counts and labels out-of-date plugins", () => {
  const rows = [{ ok: true, id: "a" }, { ok: true, id: "b" }, { ok: true, id: "c" }, { ok: false }];
  const c = countStatuses(rows, { a: "installed", b: "installed", c: "absent" }, { a: { update: "available" }, b: { update: "current" } });
  assert.deepEqual(c, { missing: 1, unknown: 0, installed: 2, outdated: 1, pinned: 0, remove: 0 });
  assert.equal(summary(c), "1 to install, 1 to update");
  const p = countStatuses(rows, { a: "installed", b: "installed", c: "installed" }, { a: { update: "pinned" }, b: { update: "current" } });
  assert.deepEqual(p, { missing: 0, unknown: 0, installed: 3, outdated: 0, pinned: 1, remove: 0 });
  assert.equal(summary(p), "1 on an old version");
  assert.equal(statusChip("installed", "pinned"), "Pinned to an old version");
  assert.equal(summary({ missing: 0, unknown: 0, outdated: 2 }), "2 to update");
  assert.equal(summary({ missing: 0, unknown: 0 }), "All installed");
  assert.equal(statusChip("installed", "available"), "Update available");
  assert.equal(statusChip("installed", "current"), "Up to date");
  assert.equal(statusChip("installed", "unknown"), "Installed");
  assert.equal(statusChip("installed"), "Installed");
  assert.equal(statusChip("absent", "available"), "Not installed");
});

test("publish only when changed or the last one is 24h old", () => {
  const key = "k1";
  assert.equal(publishDue(null, key, NOW), true);
  assert.equal(publishDue({ key, at: NOW - H }, key, NOW), false);
  assert.equal(publishDue({ key: "k0", at: NOW - H }, key, NOW), true);
  assert.equal(publishDue({ key, at: NOW - REPORT_REFRESH_MS + 1 }, key, NOW), false);
  assert.equal(publishDue({ key, at: NOW - REPORT_REFRESH_MS }, key, NOW), true);
  assert.equal(publishDue({ key, at: NOW + H }, key, NOW), true, "clock went backwards");
  assert.equal(publishDue({ key, at: "x" }, key, NOW), true);
  assert.equal(publishDue({ key, at: 0 }, key, NOW), true);
});

test("last-publish store is per community and identity and tolerates garbage", () => {
  assert.equal(readLastReport(null, "a"), null);
  assert.equal(readLastReport("{not json", "a"), null);
  assert.equal(readLastReport("[1]", "a"), null);
  let raw = writeLastReport("{broken", "a", "k1", 1);
  raw = writeLastReport(raw, "b", "k2", 2);
  assert.deepEqual(readLastReport(raw, "a"), { key: "k1", at: 1 });
  assert.deepEqual(readLastReport(raw, "b"), { key: "k2", at: 2 });
  assert.equal(readLastReport(raw, "c"), null);
  for (let i = 0; i < 20; i++) raw = writeLastReport(raw, `s${i}`, "k", 100 + i);
  assert.equal(Object.keys(JSON.parse(raw)).length, 8);
  assert.deepEqual(readLastReport(raw, "s19"), { key: "k", at: 119 });
});

test("status events parse strictly; latest per author wins", () => {
  const alice = pk(1);
  const ok = parseStatusEvent(statusEvent(alice, { ...allInstalled, "Bad Id": "installed", "enrichlayer.deck": "maybe" }));
  assert.deepEqual(ok.plugins, Object.fromEntries(ids.map((id) => [id, { state: "installed", update: "unknown" }])), "v1 reads as update unknown");
  assert.equal(ok.version, 1);
  assert.equal(ok.pubkey, alice);
  assert.equal(ok.createdAt, Math.floor((NOW - H) / 1000) * 1000);
  for (const bad of [
    statusEvent(alice, allInstalled, { d: "general" }),
    statusEvent(alice, allInstalled, { extraTags: [["d", STATUS_D]] }),
    statusEvent(alice, allInstalled, { content: "not json" }),
    statusEvent(alice, allInstalled, { content: JSON.stringify({ v: 3, plugins: {} }) }),
    statusEvent(alice, allInstalled, { content: JSON.stringify({ v: 1, plugins: [] }) }),
    { ...statusEvent(alice, allInstalled), kind: 30078 },
    { ...statusEvent(alice, allInstalled), pubkey: "ALICE" },
    { ...statusEvent(alice, allInstalled), created_at: "1" },
    null,
  ]) assert.equal(parseStatusEvent(bad), null);

  const bob = pk(2);
  const reports = latestReports([
    statusEvent(alice, { "enrichlayer.setup": "not-installed" }, { at: NOW - 3 * H, id: "1".repeat(64) }),
    statusEvent(alice, allInstalled, { at: NOW - H, id: "2".repeat(64) }),
    statusEvent(alice, { "enrichlayer.setup": "unknown" }, { at: NOW - 2 * H, id: "3".repeat(64) }),
    statusEvent(bob, { "enrichlayer.setup": "unknown" }, { at: NOW - H, id: "9".repeat(64) }),
    statusEvent(bob, allInstalled, { at: NOW - H, id: "0".repeat(64) }), // same second: lower id wins
    "junk",
  ]);
  assert.equal(reports.size, 2);
  assert.equal(reports.get(alice).plugins["enrichlayer.setup"].state, "installed");
  assert.equal(reports.get(bob).plugins["enrichlayer.setup"].state, "installed");
});

test("v2 status events parse strictly; v1 and v2 coexist", () => {
  const v2 = parseStatusEvent(v2Event(pk(1), {
    "enrichlayer.setup": { state: "installed", revision: "ABCDEF0123456789ff", update: "available", latest: "1234567890abcdef", email: "x@y.z" },
    "enrichlayer.linear": { state: "installed", update: "weird", revision: "../etc" },
    "enrichlayer.review": { state: "not-installed", update: "current" },
    "enrichlayer.deck": "installed",
    "enrichlayer.coding": { state: "maybe" },
  }));
  assert.equal(v2.version, 2);
  assert.deepEqual(v2.plugins, {
    "enrichlayer.setup": { state: "installed", revision: "abcdef012345", update: "available", latest: "1234567890ab" },
    "enrichlayer.linear": { state: "installed", update: "unknown" },
    "enrichlayer.review": { state: "not-installed" },
  });
  assert.deepEqual(parsePluginEntry("not-installed", 1), { state: "not-installed" });
  assert.equal(parsePluginEntry({ state: "installed" }, 1), null, "v1 entries are strings");
  assert.equal(parsePluginEntry("installed", 2), null, "v2 entries are objects");
  assert.deepEqual(parsePluginEntry({ state: "installed", update: "current", latest: "1234567" }, 2), { state: "installed", update: "current" }, "latest only with an update");
  // A v2 report replaces the same author's older v1 report.
  const reports = latestReports([statusEvent(pk(1), allInstalled, { at: NOW - 2 * H, id: "1".repeat(64) }), v2Event(pk(1), allCurrent, { at: NOW - H, id: "2".repeat(64) })]);
  assert.equal(reports.get(pk(1)).version, 2);
});

test("row state combines missing and out of date; v1 reports read as update unknown", () => {
  const names = new Map(catalog.map((c) => [c.id, c.name]));
  const outdated = { state: "installed", update: "available" };
  const both = reportRowState({ plugins: { "enrichlayer.setup": outdated, "enrichlayer.linear": { state: "not-installed" }, "enrichlayer.review": outdated } }, ids, names);
  assert.equal(both.state, "missing");
  assert.deepEqual([both.missing, both.outdated], [["Linear"], ["Setup", "Reviews"]]);
  assert.equal(teamStatusLine({ ...both }), "Missing: Linear · Out of date: Setup, Reviews");
  const only = reportRowState({ plugins: { ...allCurrent, "enrichlayer.review": outdated } }, ids, names);
  assert.equal(only.state, "outdated");
  assert.equal(teamStatusLine(only), "Out of date: Reviews");
  const fine = reportRowState({ plugins: allCurrent }, ids, names);
  assert.equal(fine.state, "all-set");
  assert.equal(teamStatusLine(fine), "All set & up to date");
  const someUnknown = reportRowState({ plugins: { ...allCurrent, "enrichlayer.linear": { state: "installed", update: "unknown" } } }, ids, names);
  assert.equal(someUnknown.state, "unchecked");
  assert.equal(teamStatusLine(someUnknown), "All installed · Update status unknown: Linear");
  const v1 = parseStatusEvent(statusEvent(pk(1), allInstalled));
  const v1Row = { ...reportRowState(v1, ids, names), version: 1 };
  assert.equal(v1Row.state, "unchecked");
  assert.equal(teamStatusLine(v1Row), "All installed · Update status not reported (older EL Hub)");
  const v1Missing = reportRowState(parseStatusEvent(statusEvent(pk(1), { ...allInstalled, "enrichlayer.setup": "not-installed" })), ids, names);
  assert.equal(teamStatusLine(v1Missing), "Missing: Setup");
  const unclear = reportRowState({ plugins: { ...allCurrent, "enrichlayer.review": { state: "unknown" } } }, ids, names);
  assert.equal(teamStatusLine(unclear), "Could not check: Reviews");
});

test("roster comes only from the relay-signed member list", () => {
  const relay = "f".repeat(64);
  const list = (pubkey, members, at, id = "e".repeat(64)) => ({
    id, pubkey, kind: ROSTER_KIND, created_at: at, content: "",
    tags: [["-"], ...members.map(([k, role]) => ["member", k, role])],
  });
  assert.equal(parseRoster([], [relay]), null);
  assert.equal(parseRoster([list(pk(9), [[pk(1), "owner"]], 10)], [relay]), null, "a list signed by someone else is ignored");
  const roster = parseRoster([
    list(relay, [[pk(1), "owner"]], 5),
    list(relay, [[pk(1), "owner"], [pk(2), "member"], [pk(2), "admin"], ["nothex", "member"]], 10),
    list(pk(9), [[pk(7), "owner"]], 99),
  ], [relay, "not hex"]);
  assert.deepEqual(roster, [{ pubkey: pk(1), role: "owner" }, { pubkey: pk(2), role: "member" }]);
  const archived = parseArchived([
    { id: "1", pubkey: relay, kind: ARCHIVED_KIND, created_at: 3, content: "", tags: [["-"], ["p", pk(3)], ["p", "x"]] },
    { id: "2", pubkey: pk(9), kind: ARCHIVED_KIND, created_at: 9, content: "", tags: [["p", pk(1)]] },
  ], [relay]);
  assert.deepEqual([...archived], [pk(3)]);
  assert.equal(parseArchived([], [relay]).size, 0);
});

test("team rows: roster x reports, agents and archived dropped, missing members found, stale flagged", () => {
  const [owner, ana, ben, cat, agent, gone, outsider, dan, eve, fay] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(pk);
  const roster = [
    { pubkey: owner, role: "owner" }, { pubkey: ana, role: "member" }, { pubkey: ben, role: "member" },
    { pubkey: cat, role: "admin" }, { pubkey: agent, role: "member" }, { pubkey: gone, role: "member" },
    { pubkey: dan, role: "member" }, { pubkey: ana, role: "member" }, { pubkey: eve, role: "member" }, { pubkey: fay, role: "member" },
  ];
  const outdated = { state: "installed", revision: "cd".repeat(6), update: "available" };
  const reports = latestReports([
    v2Event(owner, allCurrent, { at: NOW - 2 * H }),
    v2Event(ana, { ...allCurrent, "enrichlayer.linear": { state: "not-installed" }, "enrichlayer.review": { state: "not-installed" } }),
    v2Event(eve, { ...allCurrent, "enrichlayer.review": outdated }),
    v2Event(fay, { ...allCurrent, "enrichlayer.setup": { state: "not-installed" }, "enrichlayer.linear": outdated }),
    // cat's Hub predates enrichlayer.review: that id counts as unclear, not missing.
    v2Event(cat, { "enrichlayer.setup": current(), "enrichlayer.linear": current() }),
    v2Event(agent, { "enrichlayer.setup": { state: "not-installed" } }),
    v2Event(outsider, allCurrent),
    // v1 (an old EL Hub from the archived repository): not set up, whatever it lists.
    statusEvent(dan, allInstalled, { at: NOW - REPORT_STALE_MS - H }),
  ]);
  const profiles = new Map([
    [owner, { name: "Owner" }], [ana, { name: "Ana", picture: "https://img.example/a.png" }],
    [ben, { name: "Ben", picture: "javascript:alert(1)" }], [cat, { name: "Cat" }],
    [agent, { name: "Bot", isAgent: true }], [dan, { name: "Dan" }], [eve, { name: "Eve" }], [fay, { name: "Fay" }],
  ]);
  const { rows, counts, rosterAvailable } = buildTeamRows({
    roster, reports, catalog, profile: (k) => profiles.get(k), archived: new Set([gone]), now: NOW,
  });
  assert.equal(rosterAvailable, true);
  assert.deepEqual(counts, { upToDate: 1, oldHub: 1, missing: 2, outdated: 2, remove: 0, noReport: 1, unclear: 1, unchecked: 0, bots: 1, hidden: 0, archived: 1, noProfile: 0, unsupportedBuzz: 0 });
  assert.deepEqual(rows.map((r) => [r.name, r.state]), [
    ["Dan", "old-hub"], ["Ana", "missing"], ["Fay", "missing"], ["Eve", "outdated"], ["Ben", "no-report"], ["Cat", "unclear"], ["Owner", "all-set"],
  ]);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(teamStatusLine(by.Ana), "Missing: Linear, Reviews");
  assert.equal(teamStatusLine(by.Fay), "Missing: Setup · Out of date: Linear");
  assert.equal(teamStatusLine(by.Eve), "Out of date: Reviews");
  assert.equal(teamStatusLine(by.Ben), "No report (Hub not installed or never opened)");
  assert.equal(teamStatusLine(by.Cat), "Could not check: Reviews");
  assert.equal(teamStatusLine(by.Dan), "Old EL Hub: On an old EL Hub. Add the current one from https://github.com/enrichlayer/buzz-plugins.git (main, folder hub); delete the old one first only if Buzz says EL Hub is already installed.");
  assert.equal(teamStatusLine(by.Owner), "All set & up to date");
  assert.equal(by.Ana.picture, "https://img.example/a.png");
  assert.equal(by.Ben.picture, undefined, "only https pictures");
  assert.equal(by.Ben.reportedAt, null);
  assert.equal(by.Dan.stale, true);
  assert.equal(by.Owner.stale, false);
  assert.equal(by.Owner.reportedAt, Math.floor((NOW - 2 * H) / 1000) * 1000);
  assert.equal(by.Cat.role, "admin");
  assert.ok(!rows.some((r) => r.pubkey === outsider), "a reporter who is not a member is left out");
  assert.ok(!rows.some((r) => r.pubkey === agent || r.pubkey === gone));
  assert.equal(teamSummary(counts), "1 up to date / 1 old EL Hub / 2 missing / 2 out of date / 1 no report / 1 could not check / 1 bot excluded");
  assert.equal(teamSummary({ upToDate: 3, missing: 0, outdated: 1, noReport: 2, unclear: 0, unchecked: 0 }), "3 up to date / 0 missing / 1 out of date / 2 no report");
});

test("team rows without a roster list the reporters only; unknown profiles get a short key", () => {
  const unknown = Object.fromEntries(ids.map((id) => [id, { state: "installed", update: "unknown" }]));
  const reports = latestReports([v2Event(pk(1), unknown), v2Event(pk(2), { "enrichlayer.setup": { state: "not-installed" } })]);
  const { rows, counts, rosterAvailable } = buildTeamRows({ roster: null, reports, catalog, now: NOW });
  assert.equal(rosterAvailable, false);
  assert.equal(counts.noReport, 0, "nobody without a report can be found without the roster");
  assert.deepEqual(rows.map((r) => r.state), ["missing", "unchecked"], "update state unknown");
  assert.equal(rows[0].name, `${pk(2).slice(0, 8)}…`);
  const empty = buildTeamRows({ roster: [], reports: new Map(), catalog, now: NOW });
  assert.deepEqual(empty.rows, []);
  const throwing = buildTeamRows({ roster: [{ pubkey: pk(1) }], reports, catalog, profile: () => { throw new Error("x"); }, now: NOW });
  assert.equal(throwing.rows[0].state, "unchecked");
});

test("age text", () => {
  assert.equal(ageText(NOW - 10_000, NOW), "just now");
  assert.equal(ageText(NOW - 12 * 60_000, NOW), "12 min ago");
  assert.equal(ageText(NOW - 5 * H, NOW), "5 h ago");
  assert.equal(ageText(NOW - 25 * H, NOW), "1 day ago");
  assert.equal(ageText(NOW - 75 * H, NOW), "3 days ago");
});

// Buzz's outbox delivery states: "sending" while in flight, then "accepted"/"seen" (or gone), "failed" (refused: true when
// the relay turned it down) or "unknown" (no answer in time).
function fakeOutbox({ delivery = "accepted", kinds = [9], receipt = false, vanish = false, throws } = {}) {
  const sent = [];
  const subs = new Set();
  const observers = new Set();
  let items = [];
  const outbox = {
    sent,
    supports: (k) => kinds.includes(k),
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: (fn) => { observers.add(fn); return () => observers.delete(fn); },
    snapshot: () => items,
    send(input) {
      if (throws) throw new Error(throws);
      const id = (sent.length + 1).toString(16).padStart(64, "0");
      sent.push({ id, ...input });
      items = [{ event: { id }, delivery: "sending" }];
      queueMicrotask(() => {
        if (receipt) { for (const fn of observers) fn({ id })(); return; }
        items = vanish ? [] : [{ event: { id }, delivery, ...(delivery === "failed" ? { error: "blocked: kind" } : {}) }];
        for (const fn of subs) fn();
      });
      return id;
    },
  };
  return outbox;
}

test("confirmSend resolves only once the relay accepted the event", async () => {
  assert.equal(await confirmSend(fakeOutbox(), { kind: 1 }), pk(1));
  assert.equal(await confirmSend(fakeOutbox({ delivery: "seen" }), { kind: 1 }), pk(1));
  assert.equal(await confirmSend(fakeOutbox({ receipt: true }), { kind: 1 }), pk(1));
  assert.equal(await confirmSend(fakeOutbox({ vanish: true }), { kind: 1 }), pk(1));
  await assert.rejects(confirmSend(fakeOutbox({ delivery: "failed" }), { kind: 1 }), (e) => e.message === "blocked: kind" && e.eventId === pk(1));
  await assert.rejects(confirmSend(fakeOutbox({ throws: "closed" }), { kind: 1 }), /closed/);
  const silent = { send: () => pk(5), snapshot: () => [{ event: { id: pk(5) }, delivery: "sending" }] };
  await assert.rejects(confirmSend(silent, { kind: 1 }, 10), (e) => /Timed out/.test(e.message) && e.eventId === pk(5));
});

// Reporter, through apply with a fake relay service. Not the Buzz host: a live check is still needed.
function harness({ outbox, statuses, store = announced(), relayAuthor = "f".repeat(64), installerExtra = {}, channel = {}, services: extra = {} }) {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const session = withStatusChannel({ viewer: pk(1), relayAuthor, outbox, read: async () => [] }, channel);
  const subs = [];
  const cleanups = [];
  const services = {
    pluginInstaller: {
      getInstallationStatus: (id) => statuses[id] ?? "absent",
      subscribeInstallationStatus: (_id, fn) => { subs.push(fn); return () => {}; },
      ...installerExtra,
    },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
    ...extra,
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  return { store, subs, session, stop: () => cleanups.forEach((c) => c?.()) };
}
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

test("clearStaleReports dismisses only this reporter's settled failures: refused, failed or unconfirmed status reports", () => {
  const d = ["d", STATUS_D];
  const items = [
    { event: { id: "a", kind: STATUS_KIND, tags: [d] }, delivery: "failed", refused: true, error: "Status rejected" },
    { event: { id: "b", kind: STATUS_KIND, tags: [d] }, delivery: "unknown" },
    { event: { id: "c", kind: STATUS_KIND, tags: [d] }, delivery: "sending" },
    { event: { id: "d", kind: STATUS_KIND, tags: [["d", "general"]] }, delivery: "failed" },
    { event: { id: "e", kind: 9, tags: [] }, delivery: "failed" },
  ];
  const dismissed = [];
  const outbox = { snapshot: () => items, dismiss: async (id) => { dismissed.push(id); } };
  assert.equal(clearStaleReports(outbox, STATUS_KIND, STATUS_D), 2);
  assert.deepEqual(dismissed, ["a", "b"], "a send in flight, someone's own status and a chat message stay");
  assert.equal(clearStaleReports({ snapshot: () => { throw new Error("x"); } }, STATUS_KIND, STATUS_D), 0);
  assert.equal(clearStaleReports({ snapshot: () => items }, STATUS_KIND, STATUS_D), 0, "a Buzz without dismiss");
  assert.equal(clearStaleReports(undefined, STATUS_KIND, STATUS_D), 0);
});

test("a report the relay refuses is dismissed at once, and no report is sent again until EL Hub updates", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const dismissed = [];
  // As Buzz's outbox after the signer answers "Message rejected": the item settles refused and stays until dismissed.
  const subs = new Set();
  let items = [];
  const outbox = {
    sent: [],
    supports: (k) => k === 9,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    snapshot: () => items,
    send(input) {
      const id = (this.sent.length + 1).toString(16).padStart(64, "0");
      this.sent.push({ id, ...input });
      items = [...items, { event: { id, kind: input.kind, tags: input.tags, content: input.content }, delivery: "sending" }];
      queueMicrotask(() => {
        items = items.map((item) => item.event.id === id ? { ...item, delivery: "failed", refused: true, error: "Message rejected" } : item);
        for (const fn of subs) fn();
      });
      return id;
    },
    async dismiss(id) { dismissed.push(id); items = items.filter((item) => item.event.id !== id); },
  };
  const a = harness({ outbox, statuses });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  assert.deepEqual(dismissed, [outbox.sent[0].id], "the refused report leaves Buzz's outbox");
  assert.equal(items.length, 0);
  // A change, a restart and an hour later: nothing more is sent.
  statuses["enrichlayer.deck"] = "absent";
  for (const fn of a.subs) fn();
  mock.timers.tick(3000);
  await settle();
  a.stop();
  const b = harness({ outbox, statuses, store: a.store });
  mock.timers.tick(3000 + 3600000);
  await settle();
  assert.equal(outbox.sent.length, 1, "a relay that refused EL Hub's report gets no more from this version");
  b.stop();
});

test("reporter posts one report in #el-hub-status (one h tag, a readable line, the payload as json), skips unchanged, re-sends on change", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.deck"] = "absent";
  const outbox = fakeOutbox();
  const a = harness({ outbox, statuses });
  await settle();
  assert.equal(outbox.sent.length, 0, "debounced");
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  const [ev] = outbox.sent;
  assert.equal(ev.kind, 9);
  assert.deepEqual(ev.tags, [["h", STATUS_CHANNEL_ID]], "Buzz's message: exactly one h tag");
  assert.match(ev.content, /^EL Hub status: (up to date|\d+ plugins? (out of date|not installed)[^\n]*?) · EL Hub \d+\.\d+\.\d+\n\n```json\n\{.*\}\n```$/s);
  assert.ok(ev.content.split("\n")[0].endsWith(` · EL Hub ${VERSION}`), "the first line ends with the sending EL Hub's version");
  assert.ok(Buffer.byteLength(ev.content) <= 32 * 1024, "within Buzz's 32 KiB message limit");
  const body = sentReport(ev);
  assert.deepEqual(Object.keys(body).sort(), ["catalog", "plugins", "updatedAt", "v"]);
  assert.equal(body.v, 2);
  assert.deepEqual(body.plugins["enrichlayer.deck"], { state: "not-installed" });
  assert.deepEqual(body.plugins["enrichlayer.linear"], { state: "installed", update: "unknown", version: 11, semver: LATEST_VERSIONS["enrichlayer.linear"] },
    "host without update API or updater: the announced version is published, and no version says current");
  assert.deepEqual(body.catalog, CATALOG.map((c) => c.id));
  a.stop();

  // A restart with nothing changed publishes nothing until 24h have passed.
  const b = harness({ outbox, statuses, store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  // A status change publishes again (after the debounce).
  statuses["enrichlayer.deck"] = "installed";
  b.subs.forEach((fn) => fn("installed"));
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 2);
  assert.equal(sentReport(outbox.sent[1]).plugins["enrichlayer.deck"].state, "installed");
  // The hourly check re-sends the same content once it is 24h old.
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 3);
  b.stop();
});

test("on a Mac the first report waits for the first update check, so a start posts one message, not two", async (t) => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => {
    mock.timers.reset();
    delete globalThis.localStorage;
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel" }, configurable: true });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const outbox = fakeOutbox();
  const a = harness({ outbox, statuses });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 0, "before the first update check nothing is posted");
  // The check starts 15 s after EL Hub does and, with no process host here, ends at once (skipped): then one report.
  for (let i = 0; i < 6; i++) { mock.timers.tick(5000); await settle(); }
  assert.equal(outbox.sent.length, 1, "one report once the update check has run");
  for (let i = 0; i < 6; i++) { mock.timers.tick(5000); await settle(); }
  assert.equal(outbox.sent.length, 1);
  a.stop();
});

test("on a Mac a first update check that never ends holds the report back 90 seconds at most", async (t) => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => {
    mock.timers.reset();
    delete globalThis.localStorage;
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel" }, configurable: true });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const outbox = fakeOutbox();
  // A host whose first request never answers: the update check hangs.
  const a = harness({ outbox, statuses, services: { host: { request: () => new Promise(() => {}), runCommand: async () => "arm64", spawn: async () => ({ exited: new Promise(() => {}) }) } } });
  for (let i = 0; i < 17; i++) { mock.timers.tick(5000); await settle(); }
  assert.equal(outbox.sent.length, 0, "85 seconds in, still waiting");
  for (let i = 0; i < 3; i++) { mock.timers.tick(5000); await settle(); }
  assert.equal(outbox.sent.length, 1, "after 90 seconds the report goes out without it");
  a.stop();
});

test("reporter never asks Buzz's checker, publishes update flags, nothing changes while a check ages", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const rev = (id) => (id === "enrichlayer.deck" ? "d" : "e").repeat(64);
  // A person who turned Buzz's checks back on for Operator: Buzz lists a candidate on its own.
  let snapshot = { status: "fresh", checkedAt: NOW, errors: [], candidates: [
    { token: "tok-deck", id: "enrichlayer.deck", name: "Operator", installedRevision: rev("enrichlayer.deck"), candidateRevision: "9".repeat(64) },
  ] };
  const listeners = new Set();
  let refreshes = 0;
  const updates = {
    getSnapshot: () => snapshot,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    async refresh() {
      refreshes++;
      snapshot = { status: "fresh", checkedAt: Date.now(), errors: [], candidates: [
        { token: "tok-deck", id: "enrichlayer.deck", name: "Operator", installedRevision: rev("enrichlayer.deck"), candidateRevision: "9".repeat(64) },
      ] };
      for (const fn of listeners) fn();
      return snapshot;
    },
  };
  const outbox = fakeOutbox();
  const a = harness({ outbox, statuses, installerExtra: {
    updates,
    // A host that returns the saved git source (upstream Buzz returns the kind only).
    getInstallationSource: (id) => (id === "enrichlayer.coding" ? "folder"
      : id === "enrichlayer.unfurl" ? { repository: "https://github.com/enrichlayer/buzz-plugins", reference: "v1.0.0", path: "unfurl", commit: "b".repeat(40) }
      : id === "enrichlayer.annotations" ? "git"
      : { repository: "https://github.com/enrichlayer/buzz-plugins.git", reference: "main", path: id.slice(12) }),
    getInstallationArtifactHash: (id) => ({ status: "available", sha256: rev(id) }),
  } });
  mock.timers.tick(3000);
  await settle();
  assert.equal(refreshes, 0, "Buzz's checker is off for team plugins: EL Hub never starts it");
  assert.equal(outbox.sent.length, 1);
  const body = sentReport(outbox.sent[0]);
  const v = (id) => LATEST_VERSIONS[id];
  assert.deepEqual(body.plugins["enrichlayer.deck"], { state: "installed", revision: "dddddddddddd", update: "available", latest: "999999999999", version: 3, semver: v("enrichlayer.deck") },
    "Buzz's candidate still wins");
  assert.deepEqual(body.plugins["enrichlayer.linear"], { state: "installed", revision: "eeeeeeeeeeee", update: "unknown", version: 11, semver: v("enrichlayer.linear") },
    "no updater verdict: the versions never say current");
  assert.equal(body.plugins["enrichlayer.coding"].update, "unknown", "a folder install at the latest version: no updater verdict");
  assert.equal(body.plugins["enrichlayer.unfurl"].update, "pinned", "installed from the v1.0.0 tag");
  assert.equal(body.plugins["enrichlayer.annotations"].update, "unknown", "kind only: Buzz's checker is off for team plugins, so a clean fresh check is no verdict");
  assert.ok(!outbox.sent[0].content.includes("tok-deck"));

  // The check ages past Buzz's 1h freshness: nothing changes, so nothing is re-sent.
  snapshot = { ...snapshot, status: "stale" };
  for (const fn of listeners) fn();
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  assert.equal(refreshes, 0);
  a.stop();
});

test("reporter degrades quietly: unsupported kind, refused send, no session", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = {};
  const unsupported = fakeOutbox({ kinds: [STATUS_KIND] });
  const a = harness({ outbox: unsupported, statuses });
  mock.timers.tick(3000);
  await settle();
  assert.equal(unsupported.sent.length, 0);
  a.stop();

  const refused = fakeOutbox({ delivery: "failed" });
  const store = new Map();
  const b = harness({ outbox: refused, statuses, store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(refused.sent.length, 1);
  assert.deepEqual(JSON.parse(store.get("enrichlayer.hub:lastReport") ?? "{}"), {}, "a failed report is not remembered as sent");
  b.stop();

  const throwing = fakeOutbox({ throws: "closed" });
  const c = harness({ outbox: throwing, statuses });
  mock.timers.tick(3000);
  await settle();
  c.stop();
});

test("loadTeam reads reports by kind and d, the relay member list, and profiles", async () => {
  const relay = "f".repeat(64);
  const filters = [];
  const ensured = [];
  const roster = { id: "r", pubkey: relay, kind: ROSTER_KIND, created_at: 10, content: "", tags: [["-"], ["member", pk(1), "owner"], ["member", pk(2), "member"], ["member", pk(5), "member"]] };
  const session = {
    relayAuthor: relay,
    workflowAuthority: relay,
    async readRemote(f, opts) {
      filters.push({ f, opts });
      if (f[0].kinds[0] === STATUS_KIND) return [v2Event(pk(1), Object.fromEntries(ids.map((id) => [id, { state: "installed", update: "unknown" }]))), statusEvent(pk(5), allInstalled)];
      return [roster];
    },
    profiles: {
      ensure: async (keys) => { ensured.push(...keys); },
      snapshot: () => new Map([[pk(1), { name: "Owner" }], [pk(2), { name: "Ana" }], [pk(5), { name: "Bot", isAgent: true }]]),
    },
  };
  const view = await loadTeam(session, catalog, NOW);
  assert.deepEqual(filters[0].f, [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 }]);
  assert.equal(filters[0].opts.fresh, true);
  assert.deepEqual(filters[1].f, [{ kinds: [ROSTER_KIND], authors: [relay], limit: 1 }, { kinds: [ARCHIVED_KIND], authors: [relay], limit: 1 }]);
  assert.deepEqual(ensured.sort(), [pk(1), pk(2), pk(5)]);
  assert.equal(view.rosterAvailable, true);
  assert.deepEqual(view.rows.map((r) => [r.name, r.state]), [["Ana", "no-report"], ["Owner", "unchecked"]]);
  assert.equal(view.counts.bots, 1);

  // Roster read refused: reporters only, with the reason kept for the UI.
  const gap = await loadTeam({ ...session, async readRemote(f) { if (f[0].kinds[0] === ROSTER_KIND) throw new Error("restricted"); return [statusEvent(pk(1), allInstalled)]; } }, catalog, NOW);
  assert.equal(gap.rosterAvailable, false);
  assert.equal(gap.rosterNote, "restricted");
  assert.deepEqual(gap.rows.map((r) => r.name), ["Owner"]);
  // No relay key: same gap. read() fallback drops unconfirmed events.
  const local = await loadTeam({ read: async () => [statusEvent(pk(1), allInstalled), { ...statusEvent(pk(2), allInstalled), delivery: "pending" }] }, catalog, NOW);
  assert.equal(local.rosterAvailable, false);
  assert.equal(local.rows.length, 1);
  assert.match((await loadTeam({ readRemote: async () => { throw new Error("offline"); } }, catalog, NOW)).error, /offline/);
  assert.match((await loadTeam(undefined, catalog, NOW)).error, /Not connected/);
});
