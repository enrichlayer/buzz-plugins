import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  ARCHIVED_KIND, CATALOG, REPORT_REFRESH_MS, REPORT_STALE_MS, ROSTER_KIND, STATUS_D, STATUS_KIND,
  ageText, apply, loadTeam, buildStatusPayload, buildTeamRows, confirmSend, latestReports, parseArchived, parseRoster,
  parseStatusEvent, publishDue, readLastReport, reportKey, reportState, teamStatusLine, teamSummary, writeLastReport,
} from "./plugin.js";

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

test("report payload carries install states only, keyed without updatedAt", () => {
  assert.equal(reportState("installed"), "installed");
  assert.equal(reportState("absent"), "not-installed");
  assert.equal(reportState("unknown"), "unknown");
  assert.equal(reportState(undefined), "unknown");
  const p = buildStatusPayload({ "enrichlayer.setup": "installed", "enrichlayer.linear": "absent" }, [...ids, "Bad Id", "enrichlayer.setup"], NOW);
  assert.deepEqual(p, {
    v: 1,
    plugins: { "enrichlayer.setup": "installed", "enrichlayer.linear": "not-installed", "enrichlayer.review": "unknown" },
    catalog: ids,
    updatedAt: "2026-12-03T12:00:00.000Z",
  });
  assert.deepEqual(Object.keys(p).sort(), ["catalog", "plugins", "updatedAt", "v"]);
  const later = buildStatusPayload({ "enrichlayer.linear": "absent", "enrichlayer.setup": "installed" }, [...ids].reverse(), NOW + 5 * H);
  assert.equal(reportKey(later), reportKey(p), "order and time do not change the key");
  const changed = buildStatusPayload({ "enrichlayer.setup": "installed", "enrichlayer.linear": "installed" }, ids, NOW);
  assert.notEqual(reportKey(changed), reportKey(p));
  assert.deepEqual(buildStatusPayload(null, null, NOW).plugins, {});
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
  assert.deepEqual(ok.plugins, allInstalled);
  assert.equal(ok.pubkey, alice);
  assert.equal(ok.createdAt, Math.floor((NOW - H) / 1000) * 1000);
  for (const bad of [
    statusEvent(alice, allInstalled, { d: "general" }),
    statusEvent(alice, allInstalled, { extraTags: [["d", STATUS_D]] }),
    statusEvent(alice, allInstalled, { content: "not json" }),
    statusEvent(alice, allInstalled, { content: JSON.stringify({ v: 2, plugins: {} }) }),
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
  assert.deepEqual(reports.get(alice).plugins, allInstalled);
  assert.deepEqual(reports.get(bob).plugins, allInstalled);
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
  const [owner, ana, ben, cat, agent, gone, outsider, dan] = [1, 2, 3, 4, 5, 6, 7, 8].map(pk);
  const roster = [
    { pubkey: owner, role: "owner" }, { pubkey: ana, role: "member" }, { pubkey: ben, role: "member" },
    { pubkey: cat, role: "admin" }, { pubkey: agent, role: "member" }, { pubkey: gone, role: "member" },
    { pubkey: dan, role: "member" }, { pubkey: ana, role: "member" },
  ];
  const reports = latestReports([
    statusEvent(owner, allInstalled, { at: NOW - 2 * H }),
    statusEvent(ana, { ...allInstalled, "enrichlayer.linear": "not-installed", "enrichlayer.review": "not-installed" }),
    // cat's Hub predates enrichlayer.review: that id counts as unclear, not missing.
    statusEvent(cat, { "enrichlayer.setup": "installed", "enrichlayer.linear": "installed" }),
    statusEvent(agent, { "enrichlayer.setup": "not-installed" }),
    statusEvent(outsider, allInstalled),
    statusEvent(dan, allInstalled, { at: NOW - REPORT_STALE_MS - H }),
  ]);
  const profiles = new Map([
    [owner, { name: "Owner" }], [ana, { name: "Ana", picture: "https://img.example/a.png" }],
    [ben, { name: "Ben", picture: "javascript:alert(1)" }], [cat, { name: "Cat" }],
    [agent, { name: "Bot", isAgent: true }], [dan, { name: "Dan" }],
  ]);
  const { rows, counts, rosterAvailable } = buildTeamRows({
    roster, reports, catalog, profile: (k) => profiles.get(k), archived: new Set([gone]), now: NOW,
  });
  assert.equal(rosterAvailable, true);
  assert.deepEqual(counts, { allSet: 2, missing: 1, noReport: 1, unclear: 1, agents: 1, archived: 1 });
  assert.deepEqual(rows.map((r) => [r.name, r.state]), [
    ["Ana", "missing"], ["Ben", "no-report"], ["Cat", "unclear"], ["Dan", "all-set"], ["Owner", "all-set"],
  ]);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(teamStatusLine(by.Ana), "Missing: Linear, Reviews");
  assert.equal(teamStatusLine(by.Ben), "No report (Hub not installed or never opened)");
  assert.equal(teamStatusLine(by.Cat), "Could not check: Reviews");
  assert.equal(teamStatusLine(by.Owner), "All set");
  assert.equal(by.Ana.picture, "https://img.example/a.png");
  assert.equal(by.Ben.picture, undefined, "only https pictures");
  assert.equal(by.Ben.reportedAt, null);
  assert.equal(by.Dan.stale, true);
  assert.equal(by.Owner.stale, false);
  assert.equal(by.Owner.reportedAt, Math.floor((NOW - 2 * H) / 1000) * 1000);
  assert.equal(by.Cat.role, "admin");
  assert.ok(!rows.some((r) => r.pubkey === outsider), "a reporter who is not a member is left out");
  assert.ok(!rows.some((r) => r.pubkey === agent || r.pubkey === gone));
  assert.equal(teamSummary(counts), "2 all set / 1 missing / 1 no report / 1 could not check");
  assert.equal(teamSummary({ allSet: 3, missing: 0, noReport: 2, unclear: 0 }), "3 all set / 0 missing / 2 no report");
});

test("team rows without a roster list the reporters only; unknown profiles get a short key", () => {
  const reports = latestReports([statusEvent(pk(1), allInstalled), statusEvent(pk(2), { "enrichlayer.setup": "not-installed" })]);
  const { rows, counts, rosterAvailable } = buildTeamRows({ roster: null, reports, catalog, now: NOW });
  assert.equal(rosterAvailable, false);
  assert.equal(counts.noReport, 0, "nobody without a report can be found without the roster");
  assert.deepEqual(rows.map((r) => r.state), ["missing", "all-set"]);
  assert.equal(rows[0].name, `${pk(2).slice(0, 8)}…`);
  const empty = buildTeamRows({ roster: [], reports: new Map(), catalog, now: NOW });
  assert.deepEqual(empty.rows, []);
  const throwing = buildTeamRows({ roster: [{ pubkey: pk(1) }], reports, catalog, profile: () => { throw new Error("x"); }, now: NOW });
  assert.equal(throwing.rows[0].state, "all-set");
});

test("age text", () => {
  assert.equal(ageText(NOW - 10_000, NOW), "just now");
  assert.equal(ageText(NOW - 12 * 60_000, NOW), "12 min ago");
  assert.equal(ageText(NOW - 5 * H, NOW), "5 h ago");
  assert.equal(ageText(NOW - 25 * H, NOW), "1 day ago");
  assert.equal(ageText(NOW - 75 * H, NOW), "3 days ago");
});

function fakeOutbox({ delivery = "accepted", kinds = [STATUS_KIND], receipt = false, vanish = false, throws } = {}) {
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
      items = [{ event: { id }, delivery: "pending" }];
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
  const silent = { send: () => pk(5), snapshot: () => [{ event: { id: pk(5) }, delivery: "pending" }] };
  await assert.rejects(confirmSend(silent, { kind: 1 }, 10), (e) => /Timed out/.test(e.message) && e.eventId === pk(5));
});

// Reporter, through apply with a fake relay service. Not the Buzz host: a live check is still needed.
function harness({ outbox, statuses, store = new Map(), relayAuthor = "f".repeat(64) }) {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const session = { viewer: pk(1), relayAuthor, outbox, read: async () => [] };
  const subs = [];
  const cleanups = [];
  const services = {
    pluginInstaller: {
      getInstallationStatus: (id) => statuses[id] ?? "absent",
      subscribeInstallationStatus: (_id, fn) => { subs.push(fn); return () => {}; },
    },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  return { store, subs, stop: () => cleanups.forEach((c) => c?.()) };
}
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

test("reporter publishes one 30315 report, skips unchanged, re-sends on change", async (t) => {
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
  assert.equal(ev.kind, STATUS_KIND);
  assert.deepEqual(ev.tags, [["d", STATUS_D]]);
  const body = JSON.parse(ev.content);
  assert.deepEqual(Object.keys(body).sort(), ["catalog", "plugins", "updatedAt", "v"]);
  assert.equal(body.plugins["enrichlayer.deck"], "not-installed");
  assert.equal(body.plugins["enrichlayer.linear"], "installed");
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
  assert.equal(JSON.parse(outbox.sent[1].content).plugins["enrichlayer.deck"], "installed");
  // The hourly check re-sends the same content once it is 24h old.
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 3);
  b.stop();
});

test("reporter degrades quietly: unsupported kind, refused send, no session", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const statuses = {};
  const unsupported = fakeOutbox({ kinds: [9] });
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
  assert.equal(store.has("enrichlayer.hub:lastReport"), false, "a refused report is not remembered as sent");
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
      if (f[0].kinds[0] === STATUS_KIND) return [statusEvent(pk(1), allInstalled), statusEvent(pk(5), allInstalled)];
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
  assert.deepEqual(view.rows.map((r) => [r.name, r.state]), [["Ana", "no-report"], ["Owner", "all-set"]]);
  assert.equal(view.counts.agents, 1);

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
