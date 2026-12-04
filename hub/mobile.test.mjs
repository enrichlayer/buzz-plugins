import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  CATALOG, MOBILE_LEASE_KIND, REPORT_REFRESH_MS, STATUS_D, STATUS_KIND,
  apply, buildStatusPayload, buildTeamRows, collectDiagnostics, formatTeamReport, groupTeam, mobileDiagnostics, mobileLeaseSummary,
  nextMobileSeen, parseMobileEntry, parseStatusEvent, personDetails, readMobileSeen, reportKey, teamStatusModel, writeMobileSeen,
} from "./plugin.js";
import { announced } from "./test-helpers.mjs";

const H = 60 * 60 * 1000;
const D = 24 * H;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const NOW_S = NOW / 1000;
const pk = (n) => n.toString(16).padStart(64, "0");
const catalog = [{ id: "enrichlayer.linear", name: "Linear" }];
const statuses = { "enrichlayer.linear": "installed" };
const details = { "enrichlayer.linear": { update: "current" } };

const reportEvent = (pubkey, payload, at = NOW - H) => ({
  id: "a".repeat(64), pubkey, kind: STATUS_KIND, created_at: Math.floor(at / 1000), tags: [["d", STATUS_D]], content: JSON.stringify(payload),
});
const lease = (createdAt, { pubkey = pk(1), expiration } = {}) => ({
  id: createdAt.toString(16).padStart(64, "0"), pubkey, kind: MOBILE_LEASE_KIND, created_at: createdAt,
  tags: [["d", `install-${createdAt}`], ...(expiration ? [["expiration", String(expiration)]] : []), ["alt", "push lease"]], content: "encrypted",
});

test("mobile: payload round trip with and without the field; a bad entry is left out", () => {
  const without = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details);
  assert.equal("mobile" in without, false);
  const seenAt = NOW_S - 2 * 86400;
  const withMobile = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt });
  assert.deepEqual(withMobile.mobile, { seenAt });
  assert.equal(withMobile.v, 2, "the report version stays 2");
  assert.deepEqual({ ...withMobile, mobile: undefined }, { ...without, mobile: undefined }, "nothing else changes");

  const parsedWith = parseStatusEvent(reportEvent(pk(1), withMobile));
  assert.deepEqual(parsedWith.mobile, { seenAt });
  const parsedWithout = parseStatusEvent(reportEvent(pk(1), without));
  assert.equal("mobile" in parsedWithout, false);
  assert.deepEqual({ ...parsedWith, mobile: undefined }, { ...parsedWithout, mobile: undefined });

  for (const bad of [{ seenAt: "1700000000" }, { seenAt: 1.5 }, { seenAt: -1 }, { seenAt: 1e12 }, [1], "yes", true]) {
    assert.equal(parseMobileEntry(bad), null);
    assert.equal("mobile" in buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, bad), false);
    assert.equal("mobile" in parseStatusEvent(reportEvent(pk(1), { ...without, mobile: bad })), false);
  }
});

test("mobile: the report key is unchanged without the field and moves at most once a day with it", () => {
  const without = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details);
  // The exact key older EL Hubs stored, so an update alone never republishes.
  assert.equal(reportKey(without), JSON.stringify([["enrichlayer.linear"], [["enrichlayer.linear", ["installed", null, "current", null]]]]));
  const at = (seenAt) => reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt }));
  const dayStart = Math.floor(NOW_S / 86400) * 86400;
  assert.notEqual(at(dayStart + 10), reportKey(without), "first seen: one republish");
  assert.equal(at(dayStart + 10), at(dayStart + 80000), "a newer lease the same day does not republish");
  assert.notEqual(at(dayStart + 10), at(dayStart + 86400 + 10), "the next day does");
  const buzz = { version: "1.0.12", silent: "ok" };
  assert.notEqual(
    reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], buzz, { seenAt: dayStart })),
    reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt: dayStart })),
  );
});

test("mobile: a lease read counts own 30350 events, takes the newest (never later than now) and sees unexpired ones", () => {
  const viewer = pk(1);
  assert.deepEqual(mobileLeaseSummary([], viewer, NOW), { count: 0, newest: null, active: false });
  assert.deepEqual(mobileLeaseSummary(undefined, viewer, NOW), { count: 0, newest: null, active: false });
  const events = [
    lease(NOW_S - 5 * 86400, { expiration: NOW_S - 86400 }),
    lease(NOW_S - 2 * 86400, { expiration: NOW_S + 86400 }),
    lease(NOW_S - 86400, { pubkey: pk(2), expiration: NOW_S + 86400 }), // someone else's: ignored
    { ...lease(NOW_S - 3600), kind: STATUS_KIND }, // another kind: ignored
  ];
  assert.deepEqual(mobileLeaseSummary(events, viewer, NOW), { count: 2, newest: NOW_S - 2 * 86400, active: true });
  assert.deepEqual(mobileLeaseSummary([lease(NOW_S - 86400, { expiration: NOW_S - 1 })], viewer, NOW), { count: 1, newest: NOW_S - 86400, active: false });
  assert.deepEqual(mobileLeaseSummary([lease(NOW_S - 86400)], viewer, NOW), { count: 1, newest: NOW_S - 86400, active: false }, "no expiration tag: not counted as unexpired");
  assert.equal(mobileLeaseSummary([lease(NOW_S + 3600)], viewer, NOW).newest, NOW_S, "a lease from the future reads as now");
});

test("mobile: the kept time never goes down; an empty or failed read keeps it", () => {
  const t = NOW_S - 86400;
  assert.equal(nextMobileSeen(null, { ok: true, newest: t }), t);
  assert.equal(nextMobileSeen(t, { ok: true, newest: t + 60 }), t + 60);
  assert.equal(nextMobileSeen(t, { ok: true, newest: t - 60 }), t, "an older newest lease does not lower it");
  assert.equal(nextMobileSeen(t, { ok: true, count: 0, newest: null }), t, "an empty read keeps it");
  assert.equal(nextMobileSeen(t, { ok: false, error: "offline" }), t, "a failed read keeps it");
  assert.equal(nextMobileSeen(null, { ok: false, error: "offline" }), null, "a failed read with nothing kept is unknown");
  assert.equal(nextMobileSeen(null, { ok: true, count: 0, newest: null }), null);

  const a = "f".repeat(64) + ":" + pk(1);
  const b = "e".repeat(64) + ":" + pk(1);
  let raw = writeMobileSeen(null, a, t);
  raw = writeMobileSeen(raw, b, t + 5);
  assert.equal(readMobileSeen(raw, a), t);
  assert.equal(readMobileSeen(raw, b), t + 5);
  assert.equal(readMobileSeen(raw, "other"), null);
  assert.equal(readMobileSeen("not json", a), null);
  assert.equal(readMobileSeen(JSON.stringify({ [a]: { seenAt: "x" } }), a), null);
  for (let i = 0; i < 10; i++) raw = writeMobileSeen(raw, `scope${i}`, t + 100 + i);
  assert.equal(Object.keys(JSON.parse(raw)).length, 8, "keeps the 8 latest scopes");
});

const teamOf = (reports, now = NOW) => buildTeamRows({ roster: [...reports.keys()].map((pubkey) => ({ pubkey, role: "member" })), reports, catalog, now });
const parsed = (n, mobile, payloadExtra = {}) => {
  const payload = { ...buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, mobile), ...payloadExtra };
  return [pk(n), parseStatusEvent(reportEvent(pk(n), payload))];
};

test("mobile: Team status Details, the agent tool JSON and the CLI show one line when the report says so, nothing otherwise", () => {
  const reports = new Map([
    parsed(1, { seenAt: NOW_S - 2 * 86400 }),
    parsed(2, { seenAt: NOW_S - 90 * 86400 }),
    parsed(3, { seenAt: NOW_S - 300 }),
    parsed(4, null), // an EL Hub that read nothing (or failed) and kept nothing: unknown
  ]);
  const team = teamOf(reports);
  const row = (n) => team.rows.find((r) => r.pubkey === pk(n));
  const lines = (n) => personDetails(row(n), team.columns, NOW);
  assert.deepEqual(lines(1), [{ text: "All plugins installed and up to date." }, { text: "Mobile: connected, last seen 2 days ago", quiet: true }]);
  assert.deepEqual(lines(2).at(-1), { text: "Mobile: connected, last seen 90 days ago", quiet: true });
  assert.deepEqual(lines(3).at(-1), { text: "Mobile: connected, last seen 5 min ago", quiet: true });
  assert.deepEqual(lines(4), [{ text: "All plugins installed and up to date." }], "unknown: no Mobile line");
  assert.equal("mobileSeenAt" in row(4), false);

  // Status chips and counts do not change.
  const model = teamStatusModel(team, pk(9), NOW);
  assert.deepEqual(new Set(model.rows.map((r) => r.chip.label)), new Set(["Up to date"]));
  assert.equal(model.counts.upToDate, 4);
  assert.equal(model.rows.find((r) => r.pubkey === pk(1)).details.at(-1).text, "Mobile: connected, last seen 2 days ago");

  const report = groupTeam(team, { now: NOW, filter: "all" });
  const person = (n) => report.groups.allSet.find((p) => p.pubkey === pk(n));
  assert.equal(person(1).mobileSeenAt, new Date((NOW_S - 2 * 86400) * 1000).toISOString());
  assert.ok(person(1).details.includes("Mobile: connected, last seen 2 days ago"));
  assert.equal("mobileSeenAt" in person(4), false);
  assert.ok(!person(4).details.some((l) => l.startsWith("Mobile")));
  const text = formatTeamReport(report);
  assert.match(text, /All plugins installed and up to date\. · Mobile: connected, last seen 2 days ago · reported 1 h ago/);
});

test("mobile: old reports (no field, v1, an old EL Hub) read as before and show no Mobile line", () => {
  const v1 = reportEvent(pk(5), { v: 1, plugins: { "enrichlayer.linear": "installed" }, catalog: ["enrichlayer.linear"], updatedAt: "x" });
  const reports = new Map([parsed(1, null), [pk(5), parseStatusEvent(v1)]]);
  const team = teamOf(reports);
  for (const r of team.rows) {
    assert.equal("mobileSeenAt" in r, false);
    assert.ok(!personDetails(r, team.columns, NOW).some((l) => l.text.startsWith("Mobile")));
  }
  // No report at all: the no-report line only.
  const none = buildTeamRows({ roster: [{ pubkey: pk(6), role: "member" }], reports: new Map(), catalog, now: NOW });
  assert.deepEqual(personDetails(none.rows[0], none.columns, NOW), [{ text: "EL Hub is not installed or has never been opened." }]);
  // A report with fields this EL Hub does not know (a later version) still parses.
  const [, future] = parsed(7, { seenAt: NOW_S }, { mobile: { seenAt: NOW_S, platform: "x" }, other: 1 });
  assert.deepEqual(future.mobile, { seenAt: NOW_S });
});

test("mobile: Diagnostics says what the read returned in each state", () => {
  const at = NOW;
  assert.equal(mobileDiagnostics(null), "not read yet");
  assert.equal(mobileDiagnostics({ ok: true, count: 2, newest: NOW_S - 172800, active: true, at, seenAt: NOW_S - 172800 }),
    "2 events at 2026-12-03T12:00:00.000Z, newest created_at 1796126400 (2026-12-01T12:00:00.000Z), unexpired: yes; reported as last seen 2026-12-01T12:00:00.000Z");
  assert.equal(mobileDiagnostics({ ok: true, count: 1, newest: NOW_S - 7776000, active: false, at, seenAt: NOW_S - 7776000 }),
    "1 event at 2026-12-03T12:00:00.000Z, newest created_at 1788523200 (2026-09-04T12:00:00.000Z), unexpired: no; reported as last seen 2026-09-04T12:00:00.000Z");
  assert.equal(mobileDiagnostics({ ok: true, count: 0, newest: null, active: false, at, seenAt: null }),
    "0 events at 2026-12-03T12:00:00.000Z (no lease, or this Buzz's read does not pass kind 30350 through); nothing reported");
  assert.equal(mobileDiagnostics({ ok: false, error: "relay error 400: blocked kind", at, seenAt: null }),
    "read failed at 2026-12-03T12:00:00.000Z (relay error 400: blocked kind); unknown, the kept value stands; nothing reported");
  assert.equal(mobileDiagnostics({ ok: false, error: "timed out", at, seenAt: NOW_S - 86400 }),
    "read failed at 2026-12-03T12:00:00.000Z (timed out); unknown, the kept value stands; reported as last seen 2026-12-02T12:00:00.000Z");
  const diag = collectDiagnostics({ mobile: { ok: false, error: "offline", at, seenAt: null } });
  assert.ok(diag.includes("mobile push leases (own kind 30350): read failed at 2026-12-03T12:00:00.000Z (offline); unknown, the kept value stands; nothing reported"));
});

// Reporter, through apply with a fake relay session whose readRemote answers the lease read.
function fakeOutbox() {
  const sent = [];
  const subs = new Set();
  let items = [];
  return {
    sent,
    supports: (k) => k === STATUS_KIND,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    snapshot: () => items,
    send(input) {
      const id = (sent.length + 1).toString(16).padStart(64, "0");
      sent.push({ id, ...input });
      items = [{ event: { id }, delivery: "pending" }];
      queueMicrotask(() => { items = [{ event: { id }, delivery: "accepted" }]; for (const fn of subs) fn(); });
      return id;
    },
  };
}
function harness({ outbox, readLeases, store = announced() }) {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const reads = [];
  const session = {
    viewer: pk(1), relayAuthor: "f".repeat(64), outbox,
    async readRemote(filters) { reads.push(filters); return readLeases(filters); },
  };
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  return { store, reads, stop: () => cleanups.forEach((c) => c?.()) };
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const sentMobile = (outbox, i) => JSON.parse(outbox.sent[i].content).mobile;

test("mobile: the reporter reads its own leases, reports the newest, keeps it when leases are gone and treats a failed read as unknown", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  let leases = [lease(NOW_S - 2 * 86400, { expiration: NOW_S + 86400 }), lease(NOW_S - 9 * 86400)];
  const a = harness({ outbox, readLeases: () => leases });
  mock.timers.tick(3000);
  await settle();
  assert.deepEqual(a.reads[0], [{ kinds: [MOBILE_LEASE_KIND], authors: [pk(1)], limit: 20 }]);
  assert.equal(outbox.sent.length, 1);
  assert.deepEqual(sentMobile(outbox, 0), { seenAt: NOW_S - 2 * 86400 });
  a.stop();

  // Later the leases expired and the relay dropped them: the kept time is still reported, nothing is republished early.
  leases = [];
  const b = harness({ outbox, readLeases: () => leases, store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1, "same content: no republish");
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 2, "the daily refresh");
  assert.deepEqual(sentMobile(outbox, 1), { seenAt: NOW_S - 2 * 86400 }, "never downgraded by an empty read");
  b.stop();

  // A failed read with something kept: the kept value stands.
  const c = harness({ outbox, readLeases: () => { throw new Error("relay error 400: blocked"); }, store: a.store });
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 3);
  assert.deepEqual(sentMobile(outbox, 2), { seenAt: NOW_S - 2 * 86400 });
  c.stop();
});

test("mobile: a failed read on a fresh install reports nothing about mobile (unknown, not no)", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  const a = harness({ outbox, readLeases: () => { throw new Error("offline"); } });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1, "the report still goes out");
  assert.equal(sentMobile(outbox, 0), undefined);
  a.stop();
  // A newer lease seen the same day after the first sighting does not republish; the first sighting does.
  const b = harness({ outbox, readLeases: () => [lease(NOW_S - 3600)], store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 2, "first sighting: one republish");
  assert.deepEqual(sentMobile(outbox, 1), { seenAt: NOW_S - 3600 });
  b.stop();
  const c = harness({ outbox, readLeases: () => [lease(NOW_S - 60)], store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 2, "a newer lease the same day waits for the daily refresh");
  assert.equal(JSON.parse(a.store.get("enrichlayer.hub:mobileSeen"))[`${"f".repeat(64)}:${pk(1)}`].seenAt, NOW_S - 60, "but is kept");
  c.stop();
});

test("mobile: the report still goes out, without mobile, when the lease read times out", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  const a = harness({ outbox, readLeases: () => new Promise(() => {}) });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 0, "waiting for the read");
  mock.timers.tick(15000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  const body = JSON.parse(outbox.sent[0].content);
  assert.equal(body.mobile, undefined);
  assert.deepEqual(body.catalog, CATALOG.map((c) => c.id));
  a.stop();
});
