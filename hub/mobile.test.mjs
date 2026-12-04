import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  CATALOG, MOBILE_LEASE_KIND, REPORT_REFRESH_MS, STATUS_D, STATUS_KIND,
  apply, buildStatusPayload, buildTeamRows, collectDiagnostics, formatTeamReport, groupTeam, mobileAge, mobileDiagnostics, mobileLeaseSummary,
  nextMobileSeen, parseMobileEntry, parseStatusEvent, personDetails, readMobileSeen, reportKey, teamStatusModel, writeMobileSeen,
  MOBILE_UNKNOWN_TITLE, mobileCell,
} from "./plugin.js";
import { announced } from "./test-helpers.mjs";

const H = 60 * 60 * 1000;
const D = 24 * H;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const NOW_S = NOW / 1000;
// The start of NOW's UTC day: reports carry only this precision.
const DAY0 = Date.parse("2026-12-03T00:00:00Z") / 1000;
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

test("mobile: payload round trip with and without the field, published as the UTC day only; a bad entry is left out", () => {
  const without = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details);
  assert.equal("mobile" in without, false);
  const withMobile = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt: NOW_S - 2 * 86400 + 3600 });
  assert.deepEqual(withMobile.mobile, { seenAt: DAY0 - 2 * 86400 }, "rounded down to the UTC day, never the time of day");
  assert.equal(withMobile.v, 2, "the report version stays 2");
  assert.deepEqual({ ...withMobile, mobile: undefined }, { ...without, mobile: undefined }, "nothing else changes");

  const parsedWith = parseStatusEvent(reportEvent(pk(1), withMobile));
  assert.deepEqual(parsedWith.mobile, { seenAt: DAY0 - 2 * 86400 });
  const parsedWithout = parseStatusEvent(reportEvent(pk(1), without));
  assert.equal("mobile" in parsedWithout, false);
  assert.deepEqual({ ...parsedWith, mobile: undefined }, { ...parsedWithout, mobile: undefined });

  for (const bad of [{ seenAt: "1700000000" }, { seenAt: 1.5 }, { seenAt: -1 }, { seenAt: 1e12 }, [1], "yes", true]) {
    assert.equal(parseMobileEntry(bad), null);
    assert.equal("mobile" in buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, bad), false);
    assert.equal("mobile" in parseStatusEvent(reportEvent(pk(1), { ...without, mobile: bad })), false);
  }
});

test("mobile: a reader drops a seenAt later than the report itself (beyond 10 min) and sees only the UTC day of the rest", () => {
  const without = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details);
  const createdS = (NOW - H) / 1000;
  const read = (seenAt) => parseStatusEvent(reportEvent(pk(1), { ...without, mobile: { seenAt } }));
  for (const far of [99999999999, NOW_S + 3 * 86400, createdS + 601]) {
    const report = read(far);
    assert.ok(report, "the report itself still reads");
    assert.equal("mobile" in report, false, `seenAt ${far} is dropped`);
  }
  assert.deepEqual(read(createdS + 600).mobile, { seenAt: DAY0 }, "within 10 min of the report's time: kept");
  assert.deepEqual(read(NOW_S - 2 * 86400 - 1234).mobile, { seenAt: DAY0 - 2 * 86400 }, "a time of day from another writer is rounded down");

  const reports = new Map([[pk(1), read(NOW_S + 3 * 86400)]]);
  const team = buildTeamRows({ roster: [{ pubkey: pk(1), role: "member" }], reports, catalog, now: NOW });
  assert.equal("mobileSeenAt" in team.rows[0], false);
  assert.ok(!personDetails(team.rows[0], team.columns, NOW).some((l) => l.text.startsWith("Mobile")));
  const person = groupTeam(team, { now: NOW, filter: "all" }).groups.allSet[0];
  assert.equal("mobileSeenAt" in person, false, "the agent tool shows nothing for it either");
});

test("mobile: the report key is unchanged without the field and moves at most once a day with it", () => {
  const without = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details);
  // The exact key older EL Hubs stored, so an update alone never republishes.
  assert.equal(reportKey(without), JSON.stringify([["enrichlayer.linear"], [["enrichlayer.linear", ["installed", null, "current", null]]]]));
  const at = (seenAt) => reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt }));
  assert.equal(at(DAY0 + 10), JSON.stringify([["enrichlayer.linear"], [["enrichlayer.linear", ["installed", null, "current", null]]], [], null, ["mobile", DAY0]]));
  assert.notEqual(at(DAY0 + 10), reportKey(without), "first seen: one republish");
  assert.equal(at(DAY0 + 10), at(DAY0 + 80000), "a newer lease the same day does not republish");
  assert.notEqual(at(DAY0 + 10), at(DAY0 + 86400 + 10), "the next day does");
  const buzz = { version: "1.0.12", silent: "ok" };
  assert.notEqual(
    reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], buzz, { seenAt: DAY0 })),
    reportKey(buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt: DAY0 })),
  );
});

test("mobile: a lease read counts own 30350 events, takes the newest and drops one dated more than 10 min ahead", () => {
  const viewer = pk(1);
  assert.deepEqual(mobileLeaseSummary([], viewer, NOW), { count: 0, newest: null, active: false, ahead: 0 });
  assert.deepEqual(mobileLeaseSummary(undefined, viewer, NOW), { count: 0, newest: null, active: false, ahead: 0 });
  const events = [
    lease(NOW_S - 5 * 86400, { expiration: NOW_S - 86400 }),
    lease(NOW_S - 2 * 86400, { expiration: NOW_S + 86400 }),
    lease(NOW_S - 86400, { pubkey: pk(2), expiration: NOW_S + 86400 }), // someone else's: ignored
    { ...lease(NOW_S - 3600), kind: STATUS_KIND }, // another kind: ignored
  ];
  assert.deepEqual(mobileLeaseSummary(events, viewer, NOW), { count: 2, newest: NOW_S - 2 * 86400, active: true, ahead: 0 });
  assert.deepEqual(mobileLeaseSummary([lease(NOW_S - 86400, { expiration: NOW_S - 1 })], viewer, NOW), { count: 1, newest: NOW_S - 86400, active: false, ahead: 0 });
  assert.deepEqual(mobileLeaseSummary([lease(NOW_S - 86400)], viewer, NOW), { count: 1, newest: NOW_S - 86400, active: false, ahead: 0 }, "no expiration tag: not counted as unexpired");
  assert.equal(mobileLeaseSummary([lease(NOW_S + 300)], viewer, NOW).newest, NOW_S, "a lease a few minutes ahead reads as now");
  assert.deepEqual(mobileLeaseSummary([lease(NOW_S - 9 * 86400), lease(NOW_S + 601, { expiration: NOW_S + 86400 })], viewer, NOW),
    { count: 1, newest: NOW_S - 9 * 86400, active: false, ahead: 1 }, "a lease more than 10 min ahead is dropped, not clamped");
});

test("mobile: the kept time never goes down; an empty or failed read keeps it; one far in the future counts as absent", () => {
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
  let raw = writeMobileSeen(null, a, t, NOW);
  raw = writeMobileSeen(raw, b, t + 5, NOW);
  assert.equal(readMobileSeen(raw, a, NOW), t);
  assert.equal(readMobileSeen(raw, b, NOW), t + 5);
  assert.equal(readMobileSeen(raw, "other", NOW), null);
  assert.equal(readMobileSeen("not json", a, NOW), null);
  assert.equal(readMobileSeen(JSON.stringify({ [a]: { seenAt: "x" } }), a, NOW), null);
  assert.equal(readMobileSeen(writeMobileSeen(null, a, NOW_S + 600, NOW), a, NOW), NOW_S + 600, "up to 10 min ahead: kept");
  assert.equal(readMobileSeen(writeMobileSeen(null, a, NOW_S + 601, NOW), a, NOW), null, "more than 10 min ahead: absent");
  assert.equal(readMobileSeen(writeMobileSeen(raw, a, null, NOW), a, NOW), null, "null removes the scope");
  assert.equal(readMobileSeen(writeMobileSeen(raw, a, null, NOW), b, NOW), t + 5, "and only that scope");
});

test("mobile: the store keeps the 8 most recently used scopes, so the current one is never dropped", () => {
  let raw = null;
  for (let i = 0; i < 10; i++) raw = writeMobileSeen(raw, `scope${i}`, NOW_S - 3600 + i, NOW - 1000 + i);
  // The current scope has the oldest sighting but the latest use.
  raw = writeMobileSeen(raw, "current", NOW_S - 300 * 86400, NOW);
  const kept = Object.keys(JSON.parse(raw));
  assert.equal(kept.length, 8);
  assert.ok(kept.includes("current"));
  assert.equal(readMobileSeen(raw, "current", NOW), NOW_S - 300 * 86400);
  for (const dropped of ["scope0", "scope1", "scope2"]) assert.ok(!kept.includes(dropped), `${dropped}, the least recently used, is dropped`);
});

test("mobile: ages are today, yesterday or N days ago, counted in UTC days", () => {
  assert.equal(mobileAge(DAY0 * 1000, NOW), "today");
  assert.equal(mobileAge(DAY0 * 1000, DAY0 * 1000 + D - 1), "today");
  assert.equal(mobileAge(DAY0 * 1000, DAY0 * 1000 + D), "yesterday");
  assert.equal(mobileAge((DAY0 - 2 * 86400) * 1000, NOW), "2 days ago");
  assert.equal(mobileAge((DAY0 - 40 * 86400) * 1000, NOW), "40 days ago");
  assert.equal(mobileAge((DAY0 + 86400) * 1000, NOW), "today", "never in the future");
});

const teamOf = (reports, now = NOW) => buildTeamRows({ roster: [...reports.keys()].map((pubkey) => ({ pubkey, role: "member" })), reports, catalog, now });
const parsed = (n, mobile, payloadExtra = {}) => {
  const payload = { ...buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, mobile), ...payloadExtra };
  return [pk(n), parseStatusEvent(reportEvent(pk(n), payload))];
};

test("mobile: Team status has its own Mobile cell (Yes · age, or — for unknown), with the exact UTC day and meaning in its title", () => {
  const yes = (text, day) => ({ text, age: text.slice("Yes · ".length), known: true,
    title: `The Buzz mobile app registered for notifications on ${day} (UTC). EL Hub cannot tell whether the app is still installed.` });
  assert.deepEqual(mobileCell(DAY0 * 1000, NOW), yes("Yes · today", "2026-12-03"));
  assert.deepEqual(mobileCell((DAY0 - 86400) * 1000, NOW), yes("Yes · yesterday", "2026-12-02"));
  assert.deepEqual(mobileCell((DAY0 - 12 * 86400) * 1000, NOW), yes("Yes · 12 days ago", "2026-11-21"));
  const unknown = { text: "—", age: null, known: false, title: MOBILE_UNKNOWN_TITLE };
  assert.deepEqual(mobileCell(undefined, NOW), unknown);
  assert.equal(MOBILE_UNKNOWN_TITLE, "No mobile registration seen. This is not a no: the person may use mobile with notifications never turned on, or their EL Hub is not installed or is older than v31.");

  const team = teamOf(new Map([parsed(1, { seenAt: NOW_S - 7200 }), parsed(2, { seenAt: NOW_S - 12 * 86400 }), parsed(3, null)]));
  const model = teamStatusModel(team, pk(9), NOW);
  const row = (n) => model.rows.find((r) => r.pubkey === pk(n));
  assert.equal(row(1).mobile.text, "Yes · today");
  assert.equal(row(2).mobile.text, "Yes · 12 days ago");
  assert.deepEqual(row(3).mobile, unknown);
  for (const n of [1, 2, 3]) assert.ok(!row(n).details.some((l) => l.text.startsWith("Mobile")), "the table shows it once, in its own column");
  // No report at all: unknown too.
  const none = teamStatusModel(buildTeamRows({ roster: [{ pubkey: pk(6), role: "member" }], reports: new Map(), catalog, now: NOW }), pk(9), NOW);
  assert.deepEqual(none.rows[0].mobile, unknown);
});

test("mobile: the agent tool JSON and the CLI (no columns) show one Details line when the report says so, nothing otherwise", () => {
  const reports = new Map([
    parsed(1, { seenAt: NOW_S - 2 * 86400 }),
    parsed(2, { seenAt: NOW_S - 40 * 86400 }),
    parsed(3, { seenAt: NOW_S - 7200 }),
    parsed(4, null), // an EL Hub that read nothing (or failed) and kept nothing: unknown
    parsed(5, { seenAt: DAY0 - 3600 }),
  ]);
  const team = teamOf(reports);
  const row = (n) => team.rows.find((r) => r.pubkey === pk(n));
  const lines = (n) => personDetails(row(n), team.columns, NOW);
  assert.deepEqual(lines(1), [{ text: "All plugins installed and up to date." }, { text: "Mobile: yes (notifications last registered 2 days ago)", quiet: true }]);
  assert.deepEqual(lines(2).at(-1), { text: "Mobile: yes (notifications last registered 40 days ago)", quiet: true });
  assert.deepEqual(lines(3).at(-1), { text: "Mobile: yes (notifications last registered today)", quiet: true });
  assert.deepEqual(lines(5).at(-1), { text: "Mobile: yes (notifications last registered yesterday)", quiet: true });
  assert.deepEqual(lines(4), [{ text: "All plugins installed and up to date." }], "unknown: no Mobile line");
  assert.equal("mobileSeenAt" in row(4), false);
  assert.equal(row(3).mobileSeenAt, DAY0 * 1000, "the row holds the UTC day only");

  // Status chips and counts do not change.
  const model = teamStatusModel(team, pk(9), NOW);
  assert.deepEqual(new Set(model.rows.map((r) => r.chip.label)), new Set(["Up to date"]));
  assert.equal(model.counts.upToDate, 5);
  assert.equal(model.rows.find((r) => r.pubkey === pk(1)).mobile.text, "Yes · 2 days ago");
  assert.deepEqual(model.rows.find((r) => r.pubkey === pk(1)).details, [{ text: "All plugins installed and up to date." }], "not twice in the table");

  const report = groupTeam(team, { now: NOW, filter: "all" });
  const person = (n) => report.groups.allSet.find((p) => p.pubkey === pk(n));
  assert.equal(person(1).mobileSeenAt, "2026-12-01", "the agent tool gets the UTC day, never the time");
  assert.equal(person(2).mobileSeenAt, "2026-10-24");
  assert.equal(person(3).mobileSeenAt, "2026-12-03");
  assert.ok(person(1).details.includes("Mobile: yes (notifications last registered 2 days ago)"));
  assert.equal("mobileSeenAt" in person(4), false);
  assert.ok(!person(4).details.some((l) => l.startsWith("Mobile")));
  const text = formatTeamReport(report);
  assert.match(text, /All plugins installed and up to date\. · Mobile: yes \(notifications last registered 2 days ago\) · reported 1 h ago/);
});

test("mobile: an open table's Mobile age moves on when the UTC day changes; other rows keep their cached object", () => {
  const team = teamOf(new Map([parsed(1, { seenAt: NOW_S - 3600 }), parsed(2, null)]));
  const mobileText = (model) => model.rows.find((r) => r.pubkey === pk(1)).mobile.text;
  const first = teamStatusModel(team, pk(9), NOW);
  assert.equal(mobileText(first), "Yes · today");
  const sameDay = teamStatusModel(team, pk(9), NOW + 11 * H);
  assert.deepEqual(sameDay.rows.map((r) => r.pubkey), first.rows.map((r) => r.pubkey));
  sameDay.rows.forEach((r, i) => assert.equal(r, first.rows[i], "same UTC day: the same row objects, so nothing re-renders"));
  const nextDay = teamStatusModel(team, pk(9), NOW + 13 * H);
  assert.equal(mobileText(nextDay), "Yes · yesterday");
  assert.equal(nextDay.rows.find((r) => r.pubkey === pk(2)), first.rows.find((r) => r.pubkey === pk(2)), "a row without a Mobile line stays cached");
  assert.equal(mobileText(teamStatusModel(team, pk(9), NOW + 3 * D)), "Yes · 3 days ago");
  assert.equal(nextDay.rows.find((r) => r.pubkey === pk(2)).mobile.text, "—");
});

test("mobile: old reports (no field, v1, an old EL Hub) read as before and show no Mobile line", () => {
  const v1 = reportEvent(pk(5), { v: 1, plugins: { "enrichlayer.linear": "installed" }, catalog: ["enrichlayer.linear"], updatedAt: "x" });
  const reports = new Map([parsed(1, null), [pk(5), parseStatusEvent(v1)]]);
  const team = teamOf(reports);
  for (const r of team.rows) {
    assert.equal("mobileSeenAt" in r, false);
    assert.ok(!personDetails(r, team.columns, NOW).some((l) => l.text.startsWith("Mobile")));
  }
  for (const r of teamStatusModel(team, pk(9), NOW).rows) assert.equal(r.mobile.text, "—", "old reports: unknown in the Mobile column");
  // No report at all: the no-report line only.
  const none = buildTeamRows({ roster: [{ pubkey: pk(6), role: "member" }], reports: new Map(), catalog, now: NOW });
  assert.deepEqual(personDetails(none.rows[0], none.columns, NOW), [{ text: "EL Hub is not installed or has never been opened." }]);
  // A report with fields this EL Hub does not know (a later version) still parses.
  const [, future] = parsed(7, null, { mobile: { seenAt: DAY0, platform: "x" }, other: 1 });
  assert.deepEqual(future.mobile, { seenAt: DAY0 });
});

test("mobile: Diagnostics says what the read returned in each state, with the exact time kept", () => {
  const at = NOW;
  assert.equal(mobileDiagnostics(null), "not read yet");
  assert.equal(mobileDiagnostics({ ok: true, count: 1, newest: NOW_S - 3600, active: true, ahead: 0, at, seenAt: NOW_S - 3600 }),
    "1 event at 2026-12-03T12:00:00.000Z, newest created_at 1796295600 (2026-12-03T11:00:00.000Z), unexpired: yes; kept as 2026-12-03T11:00:00.000Z");
  assert.equal(mobileDiagnostics({ ok: true, count: 1, newest: NOW_S - 40 * 86400, active: false, ahead: 0, at, seenAt: NOW_S - 40 * 86400 }),
    "1 event at 2026-12-03T12:00:00.000Z, newest created_at 1792843200 (2026-10-24T12:00:00.000Z), unexpired: no; kept as 2026-10-24T12:00:00.000Z");
  assert.equal(mobileDiagnostics({ ok: true, count: 2, newest: NOW_S - 172800, active: true, ahead: 1, at, seenAt: NOW_S - 172800 }),
    "2 events at 2026-12-03T12:00:00.000Z, newest created_at 1796126400 (2026-12-01T12:00:00.000Z), unexpired: yes; 1 dated more than 10 min ahead, ignored; kept as 2026-12-01T12:00:00.000Z");
  assert.equal(mobileDiagnostics({ ok: true, count: 0, newest: null, active: false, ahead: 0, at, seenAt: null }),
    "0 events at 2026-12-03T12:00:00.000Z (no lease, or this Buzz's read does not pass kind 30350 through); nothing kept");
  assert.equal(mobileDiagnostics({ ok: false, error: "relay error 400: blocked kind", at, seenAt: null }),
    "read failed at 2026-12-03T12:00:00.000Z (relay error 400: blocked kind); unknown, the kept value stands; nothing kept");
  assert.equal(mobileDiagnostics({ ok: false, error: "timed out", at, seenAt: NOW_S - 86400 }),
    "read failed at 2026-12-03T12:00:00.000Z (timed out); unknown, the kept value stands; kept as 2026-12-02T12:00:00.000Z");
  assert.equal(mobileDiagnostics({ skipped: "no community key", at, seenAt: null }), "not read at 2026-12-03T12:00:00.000Z (no community key); nothing kept");
  const diag = collectDiagnostics({ mobile: { ok: false, error: "offline", at, seenAt: null } });
  assert.ok(diag.includes("mobile push leases (own kind 30350): read failed at 2026-12-03T12:00:00.000Z (offline); unknown, the kept value stands; nothing kept"));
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
const COMMUNITY = "f".repeat(64);
const MOBILE_KEY = "enrichlayer.hub:mobileSeen";
/** apply with a fake relay; use(patch) switches to a new session (another community or identity) and tells EL Hub. */
function harness({ outbox, readLeases, store = announced(), session: patch = {} }) {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const reads = [];
  const relaySubs = new Set();
  const sessionOf = (p) => ({
    viewer: pk(1), relayAuthor: COMMUNITY, outbox, ...p,
    async readRemote(filters) { reads.push(filters); return readLeases(filters, p); },
  });
  let session = sessionOf(patch);
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: (fn) => { relaySubs.add(fn); return () => relaySubs.delete(fn); } },
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  const leaseReads = () => reads.filter((f) => f[0]?.kinds?.includes(MOBILE_LEASE_KIND)).length;
  const use = (p) => { session = sessionOf(p); for (const fn of relaySubs) fn(); };
  return { store, reads, leaseReads, use, stop: () => cleanups.forEach((c) => c?.()) };
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const sentMobile = (outbox, i) => JSON.parse(outbox.sent[i].content).mobile;
const keptFor = (store, scope) => JSON.parse(store.get(MOBILE_KEY) ?? "{}")[scope];

test("mobile: the reporter reads its own leases, reports the newest day, keeps it when leases are gone and treats a failed read as unknown", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  let leases = [lease(NOW_S - 2 * 86400, { expiration: NOW_S + 86400 }), lease(NOW_S - 9 * 86400)];
  const a = harness({ outbox, readLeases: () => leases });
  mock.timers.tick(3000);
  await settle();
  assert.deepEqual(a.reads[0], [{ kinds: [MOBILE_LEASE_KIND], authors: [pk(1)], limit: 20 }]);
  assert.equal(outbox.sent.length, 1);
  assert.deepEqual(sentMobile(outbox, 0), { seenAt: DAY0 - 2 * 86400 });
  assert.equal(keptFor(a.store, `${COMMUNITY}:${pk(1)}`).seenAt, NOW_S - 2 * 86400, "the exact time stays local");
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
  assert.deepEqual(sentMobile(outbox, 1), { seenAt: DAY0 - 2 * 86400 }, "never downgraded by an empty read");
  b.stop();

  // A failed read with something kept: the kept value stands.
  const c = harness({ outbox, readLeases: () => { throw new Error("relay error 400: blocked"); }, store: a.store });
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 3);
  assert.deepEqual(sentMobile(outbox, 2), { seenAt: DAY0 - 2 * 86400 });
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
  assert.deepEqual(sentMobile(outbox, 1), { seenAt: DAY0 });
  b.stop();
  const c = harness({ outbox, readLeases: () => [lease(NOW_S - 60)], store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 2, "a newer lease the same day changes nothing published");
  assert.equal(keptFor(a.store, `${COMMUNITY}:${pk(1)}`).seenAt, NOW_S - 60, "but is kept");
  c.stop();
});

test("mobile: a lease dated days ahead never makes the reporter say today, over repeated reads", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  const leases = [lease(NOW_S - 5 * 86400), lease(NOW_S + 3 * 86400, { expiration: NOW_S + 30 * 86400 })];
  const a = harness({ outbox, readLeases: () => leases });
  mock.timers.tick(3000);
  await settle();
  assert.deepEqual(sentMobile(outbox, 0), { seenAt: DAY0 - 5 * 86400 });
  for (let day = 1; day <= 2; day++) {
    mock.timers.tick(REPORT_REFRESH_MS);
    await settle();
    assert.equal(a.leaseReads(), day + 1, "read again");
    assert.deepEqual(sentMobile(outbox, day), { seenAt: DAY0 - 5 * 86400 }, `day ${day}: still the real lease's day`);
  }
  assert.equal(keptFor(a.store, `${COMMUNITY}:${pk(1)}`).seenAt, NOW_S - 5 * 86400, "the kept value was never raised");
  a.stop();
});

test("mobile: a kept value from a desktop clock that ran ahead counts as absent and is dropped", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const scope = `${COMMUNITY}:${pk(1)}`;
  // Kept while the clock was 3 days ahead; the clock is now right.
  const store = announced();
  store.set(MOBILE_KEY, JSON.stringify({ [scope]: { seenAt: NOW_S + 3 * 86400, at: NOW + 3 * D } }));
  const outbox = fakeOutbox();
  const a = harness({ outbox, readLeases: () => [], store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(sentMobile(outbox, 0), undefined, "not reported as today");
  assert.equal(keptFor(store, scope), undefined, "dropped from the store");
  a.stop();

  store.set(MOBILE_KEY, JSON.stringify({ [scope]: { seenAt: NOW_S + 3 * 86400, at: NOW + 3 * D } }));
  const b = harness({ outbox, readLeases: () => [lease(NOW_S - 86400)], store });
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.deepEqual(sentMobile(outbox, outbox.sent.length - 1), { seenAt: DAY0 - 86400 }, "a real lease replaces it");
  assert.equal(keptFor(store, scope).seenAt, NOW_S - 86400);
  b.stop();
});

test("mobile: kept values are never shared between communities or identities, and nothing is kept without a community key", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  const other = "e".repeat(64);
  // Leases exist only in the first community, for the first identity.
  const a = harness({ outbox, readLeases: (_f, p) => ("relayAuthor" in p || "viewer" in p ? [] : [lease(NOW_S - 86400)]) });
  mock.timers.tick(3000);
  await settle();
  assert.deepEqual(sentMobile(outbox, 0), { seenAt: DAY0 - 86400 });

  // Another community, within 10 min of the last read: read there too, and nothing carried over.
  a.use({ relayAuthor: other });
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 2);
  assert.equal(outbox.sent.length, 2);
  assert.equal(sentMobile(outbox, 1), undefined, "community B does not get community A's time");

  // Another identity in the first community.
  a.use({ viewer: pk(2) });
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 3);
  assert.equal(sentMobile(outbox, outbox.sent.length - 1), undefined, "identity 2 does not get identity 1's time");

  // No community key: no lease read, nothing kept, nothing reported, even with a value under the old shared key.
  a.store.set(MOBILE_KEY, JSON.stringify({ ...JSON.parse(a.store.get(MOBILE_KEY)), [`relay:${pk(1)}`]: { seenAt: NOW_S - 3600, at: NOW } }));
  const before = a.store.get(MOBILE_KEY);
  const sentBefore = outbox.sent.length;
  a.use({ relayAuthor: undefined });
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 3, "no lease read");
  assert.equal(a.store.get(MOBILE_KEY), before, "nothing written");
  assert.equal(outbox.sent.length, sentBefore + 1, "the report still goes out");
  assert.equal(sentMobile(outbox, sentBefore), undefined);
  a.stop();
});

test("mobile: within 10 min of a read the kept value is reported without reading again", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  let leases = [lease(NOW_S - 86400)];
  const a = harness({ outbox, readLeases: () => leases });
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 1);
  leases = [lease(NOW_S - 60)];
  a.use({});
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 1, "no read inside the gap");
  assert.equal(outbox.sent.length, 1, "the kept value, unchanged: nothing to publish");
  mock.timers.tick(10 * 60 * 1000);
  a.use({});
  mock.timers.tick(3000);
  await settle();
  assert.equal(a.leaseReads(), 2, "read again after 10 min");
  assert.equal(outbox.sent.length, 2);
  assert.deepEqual(sentMobile(outbox, 1), { seenAt: DAY0 });
  a.stop();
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
