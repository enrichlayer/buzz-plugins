import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock, test } from "node:test";

import {
  LINEAR_COLUMN_NOTE, LINEAR_NO_KEY_SUMMARY, LINEAR_UNKNOWN_TITLE, READINESS_KEY, REPORT_REFRESH_MS, STATUS_D, STATUS_KIND,
  apply, buildStatusPayload, buildTeamRows, formatTeamReport, groupTeam, linearCell, linearDetail, linearStateOf, nextLinearSeen,
  parseLinearEntry, parseObservation, parseStatusEvent, personDetails, readLinearSeen, reportKey, teamStatusModel, writeLinearSeen,
} from "../plugin.js";
import { setStatusChannelReporting } from "../plugin.js";
// These tests cover the reporting code, which is off by default (status-channel.ts).
setStatusChannelReporting(true);
import { announced, sentReport, withStatusChannel } from "./test-helpers.mjs";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const NOW_S = NOW / 1000;
const DAY0 = Date.parse("2026-12-03T00:00:00Z") / 1000;
const pk = (n) => n.toString(16).padStart(64, "0");
const catalog = [{ id: "enrichlayer.linear", name: "Linear" }];
const statuses = { "enrichlayer.linear": "installed" };
const details = { "enrichlayer.linear": { update: "current" } };
const observation = (state, summary, checkedAt = NOW - H) => parseObservation(JSON.stringify({ state, summary, checkedAt }), NOW);
const reportEvent = (pubkey, payload, at = NOW - H) => ({
  id: "a".repeat(64), pubkey, kind: STATUS_KIND, created_at: Math.floor(at / 1000), tags: [["d", STATUS_D]], content: JSON.stringify(payload),
});
const payloadWith = (linear) => buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, null, linear);
const parsed = (n, linear) => [pk(n), parseStatusEvent(reportEvent(pk(n), payloadWith(linear)))];
const teamOf = (reports) => buildTeamRows({ roster: [...reports.keys()].map((pubkey) => ({ pubkey, role: "member" })), reports, catalog, now: NOW });

test("linear: each state comes from the Linear plugin's own readiness check", () => {
  assert.equal(linearStateOf(observation("ready", "Live Linear issue query succeeded.")), "connected");
  assert.equal(linearStateOf(observation("attention", LINEAR_NO_KEY_SUMMARY)), "no-key");
  assert.equal(linearStateOf(observation("attention", "Live Linear issue query failed. Open Linear for details.")), "failing");
  assert.equal(linearStateOf(observation("unavailable", "Linear is down")), "failing");
  assert.equal(linearStateOf(null), null, "never checked in this window: nothing to say");
  // The summaries are linear/plugin.js's own words; a change there must change LINEAR_NO_KEY_SUMMARY too.
  const linear = readFileSync(new URL("../../linear/plugin.js", import.meta.url), "utf8");
  assert.ok(linear.includes(`reportConnection("attention", ${JSON.stringify(LINEAR_NO_KEY_SUMMARY)})`));
  assert.ok(linear.includes("el.readiness.v1:linear:"));
  assert.equal(READINESS_KEY, "el.readiness.v1");
});

test("linear: the kept result is the latest check, per relay scope, and survives the window", () => {
  const connected = observation("ready", "ok", NOW - H);
  assert.deepEqual(nextLinearSeen(null, connected), { state: "connected", checkedAt: NOW - H });
  const kept = { state: "connected", checkedAt: NOW - H };
  assert.equal(nextLinearSeen(kept, null), kept, "an empty window keeps what was kept");
  assert.equal(nextLinearSeen(kept, observation("attention", "failed", NOW - 2 * H)), kept, "an older check never wins");
  assert.deepEqual(nextLinearSeen(kept, observation("attention", "failed", NOW - 60_000)), { state: "failing", checkedAt: NOW - 60_000 });
  const raw = writeLinearSeen(null, "wss://a:x", kept);
  assert.deepEqual(readLinearSeen(raw, "wss://a:x", NOW), kept);
  assert.equal(readLinearSeen(raw, "wss://b:x", NOW), null, "never shared between communities or identities");
  assert.equal(readLinearSeen(writeLinearSeen(null, "s", { state: "connected", checkedAt: NOW + H }), "s", NOW), null, "from the future: absent");
  assert.equal(readLinearSeen("not json", "s", NOW), null);
  let many = null;
  for (let i = 0; i < 10; i++) many = writeLinearSeen(many, `s${i}`, { state: "no-key", checkedAt: NOW - (10 - i) * H });
  assert.deepEqual(Object.keys(JSON.parse(many)).sort(), ["s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"]);
});

test("linear: report field round trip, the UTC day only, left out when Linear is not installed or never checked", () => {
  const without = payloadWith(null);
  assert.equal("linear" in without, false);
  for (const state of ["connected", "failing", "no-key"]) {
    const withLinear = payloadWith({ state, checkedAt: NOW_S - 3600 });
    assert.deepEqual(withLinear.linear, { state, checkedAt: DAY0 }, "no key material, no workspace, no time of day");
    assert.deepEqual({ ...withLinear, linear: undefined }, { ...without, linear: undefined }, "nothing else changes");
    assert.equal(withLinear.v, 2);
    assert.deepEqual(parseStatusEvent(reportEvent(pk(1), withLinear)).linear, { state, checkedAt: DAY0 });
  }
  assert.equal("linear" in parseStatusEvent(reportEvent(pk(1), without)), false);
  const absent = buildStatusPayload({ "enrichlayer.linear": "absent" }, ["enrichlayer.linear"], NOW, details, [], null, null, { state: "connected", checkedAt: NOW_S });
  assert.equal("linear" in absent, false, "Linear not installed: the Status column already says so");
  for (const bad of [{ state: "ok", checkedAt: NOW_S }, { state: "connected" }, { state: "connected", checkedAt: "1" }, [1], "connected", { state: "connected", checkedAt: 1e12 }]) {
    assert.equal(parseLinearEntry(bad), null);
    assert.equal("linear" in parseStatusEvent(reportEvent(pk(1), { ...without, linear: bad })), false);
  }
  // A check later than the report itself (beyond clock skew) is not believable.
  assert.equal("linear" in parseStatusEvent(reportEvent(pk(1), { ...without, linear: { state: "connected", checkedAt: NOW_S + 86400 } })), false);
});

test("linear: the report key moves with the state, not with each check, and is unchanged without the field", () => {
  const without = payloadWith(null);
  assert.equal(reportKey(without), JSON.stringify([["enrichlayer.linear"], [["enrichlayer.linear", ["installed", null, "current", null]]]]), "same key as before");
  const connected = reportKey(payloadWith({ state: "connected", checkedAt: NOW_S - 5 * 86400 }));
  assert.equal(reportKey(payloadWith({ state: "connected", checkedAt: NOW_S })), connected, "a newer check, same result: no republish");
  assert.notEqual(reportKey(payloadWith({ state: "failing", checkedAt: NOW_S })), connected);
  assert.notEqual(connected, reportKey(without));
  const mobile = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt: NOW_S });
  const both = buildStatusPayload(statuses, ["enrichlayer.linear"], NOW, details, [], null, { seenAt: NOW_S }, { state: "no-key", checkedAt: NOW_S });
  assert.notEqual(reportKey(both), reportKey(mobile));
  assert.ok(reportKey(mobile).endsWith(`["mobile",${DAY0}]]`), "a mobile-only key is as before");
});

test("linear: Team status has its own Linear cell with these words and tooltips; old reports show —", () => {
  assert.deepEqual(linearCell({ state: "connected", checkedAt: DAY0 }), {
    text: "Connected", state: "connected", known: true,
    title: "A Linear API key is saved and Linear's last live check succeeded. Last checked 2026-12-03 (UTC).",
  });
  assert.deepEqual(linearCell({ state: "failing", checkedAt: DAY0 }), {
    text: "Check failing", state: "failing", known: true,
    title: "A Linear API key is saved, but the last live check failed: Linear refused the key or could not be reached. Last checked 2026-12-03 (UTC).",
  });
  assert.deepEqual(linearCell({ state: "no-key", checkedAt: DAY0 }), {
    text: "No key", state: "no-key", known: true, title: "Linear is installed, but no Linear API key is saved. Last checked 2026-12-03 (UTC).",
  });
  assert.deepEqual(linearCell(undefined), { text: "—", state: "unknown", known: false, title: LINEAR_UNKNOWN_TITLE });
  assert.match(LINEAR_UNKNOWN_TITLE, /This is not a no/);
  assert.match(LINEAR_COLUMN_NOTE, /— means unknown, not no\./);

  const v1 = reportEvent(pk(5), { v: 1, plugins: { "enrichlayer.linear": "installed" }, catalog: ["enrichlayer.linear"], updatedAt: "x" });
  const reports = new Map([
    parsed(1, { state: "connected", checkedAt: NOW_S - 7200 }),
    parsed(2, { state: "failing", checkedAt: NOW_S - 7200 }),
    parsed(3, { state: "no-key", checkedAt: NOW_S - 7200 }),
    parsed(4, null),
    [pk(5), parseStatusEvent(v1)],
  ]);
  const team = teamOf(reports);
  const model = teamStatusModel(team, pk(9), NOW);
  const cell = (n) => model.rows.find((r) => r.pubkey === pk(n)).linear.text;
  assert.deepEqual([1, 2, 3, 4, 5].map(cell), ["Connected", "Check failing", "No key", "—", "—"]);
  // Status chips and counts do not change; the table does not repeat it in Details.
  assert.equal(model.counts.upToDate, 4);
  assert.deepEqual(model.rows.find((r) => r.pubkey === pk(1)).chip.label, "Up to date");
  assert.deepEqual(model.rows.find((r) => r.pubkey === pk(1)).details, [{ text: "All plugins installed and up to date." }]);
  assert.equal(teamStatusModel(team, pk(9), NOW + 3 * 86400_000).rows[0], model.rows[0], "decorated rows are reused across days");
});

test("linear: the agent tool JSON and the CLI say the same as text", () => {
  const reports = new Map([
    parsed(1, { state: "connected", checkedAt: NOW_S - 7200 }),
    parsed(2, { state: "failing", checkedAt: NOW_S - 7200 }),
    parsed(3, { state: "no-key", checkedAt: NOW_S - 7200 }),
    parsed(4, null),
  ]);
  const team = teamOf(reports);
  const row = (n) => team.rows.find((r) => r.pubkey === pk(n));
  assert.deepEqual(personDetails(row(1), team.columns, NOW).at(-1), { text: "Linear: connected, last checked 2026-12-03", quiet: true });
  assert.deepEqual(personDetails(row(2), team.columns, NOW).at(-1), { text: "Linear: check failing (key saved; Linear refused it or could not be reached), last checked 2026-12-03", quiet: true });
  assert.deepEqual(personDetails(row(3), team.columns, NOW).at(-1), { text: "Linear: no key (no Linear API key saved), last checked 2026-12-03", quiet: true });
  assert.deepEqual(personDetails(row(4), team.columns, NOW), [{ text: "All plugins installed and up to date." }], "unknown: no Linear line");
  assert.equal(linearDetail(undefined), "");

  const report = groupTeam(team, { now: NOW, filter: "all" });
  const person = (n) => report.groups.allSet.find((p) => p.pubkey === pk(n));
  assert.deepEqual([1, 2, 3, 4].map((n) => person(n).linear), ["connected", "failing", "no-key", "unknown"]);
  assert.equal(person(1).linearCheckedOn, "2026-12-03");
  assert.equal("linearCheckedOn" in person(4), false);
  const text = formatTeamReport(report);
  assert.match(text, /All plugins installed and up to date\. · Linear: connected, last checked 2026-12-03 · reported 1 h ago/);
  assert.match(text, /Linear: no key \(no Linear API key saved\)/);
});

// Reporter, through apply with a fake relay whose snapshot carries the relay scope the Linear plugin records under.
function fakeOutbox() {
  const sent = [];
  const subs = new Set();
  let items = [];
  return {
    sent,
    supports: (k) => k === 9,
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
const SCOPE = `wss://community.example:${pk(1)}`;
function harness({ outbox, store = announced(), session = new Map(), linearInstalled = true }) {
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  globalThis.sessionStorage = { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => session.set(k, String(v)) };
  const listeners = new Set();
  globalThis.addEventListener = (name, fn) => { if (name === "el-readiness-changed") listeners.add(fn); };
  globalThis.removeEventListener = (name, fn) => listeners.delete(fn);
  const relaySession = withStatusChannel({ viewer: pk(1), relayAuthor: "f".repeat(64), outbox, async readRemote() { return []; } });
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: (id) => (id === "enrichlayer.linear" && !linearInstalled ? "absent" : "installed"), subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", scope: SCOPE, session: relaySession }), subscribe: () => () => {} },
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  /** What the Linear plugin does after a live check: record it in this window and tell EL Hub. */
  const check = (state, summary) => {
    session.set(`el.readiness.v1:linear:${SCOPE}`, JSON.stringify({ state, summary, checkedAt: Date.now() }));
    for (const fn of listeners) fn();
  };
  return { store, session, check, stop: () => cleanups.forEach((c) => c?.()) };
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const sentLinear = (outbox, i) => sentReport(outbox.sent[i]).linear;

test("linear: the reporter publishes the state once, republishes only when it changes, and keeps it across windows", async (t) => {
  t.after(() => {
    mock.timers.reset();
    for (const k of ["localStorage", "sessionStorage", "addEventListener", "removeEventListener"]) delete globalThis[k];
  });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = fakeOutbox();
  const a = harness({ outbox });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1);
  assert.equal(sentLinear(outbox, 0), undefined, "never checked: nothing about Linear (unknown, not no)");

  a.check("ready", "Live Linear issue query succeeded.");
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 2);
  assert.deepEqual(sentLinear(outbox, 1), { state: "connected", checkedAt: DAY0 });
  assert.doesNotMatch(outbox.sent[1].content, /api-key|lin_api|Live Linear/, "no key material and no summary text");

  for (let i = 0; i < 5; i++) {
    mock.timers.tick(10 * 60_000);
    a.check("ready", "Live Linear issue query succeeded.");
    mock.timers.tick(3000);
    await settle();
  }
  assert.equal(outbox.sent.length, 2, "more checks with the same result: no republish");

  a.check("attention", "Live Linear issue query failed. Open Linear for details.");
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 3);
  assert.equal(sentLinear(outbox, 2).state, "failing");
  a.stop();

  // A new window: its sessionStorage is empty, the kept state is reported, and nothing is republished.
  const b = harness({ outbox, store: a.store });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 3, "same state as the last report: no republish");
  b.check("attention", LINEAR_NO_KEY_SUMMARY);
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 4);
  assert.equal(sentLinear(outbox, 3).state, "no-key");
  mock.timers.tick(REPORT_REFRESH_MS);
  await settle();
  assert.equal(outbox.sent.length, 5, "the daily refresh");
  assert.equal(sentLinear(outbox, 4).state, "no-key");
  b.stop();

  // Linear removed: the field is left out (the Status column says it is not installed).
  const c = harness({ outbox, store: a.store, linearInstalled: false });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 6);
  assert.equal(sentLinear(outbox, 5), undefined);
  c.stop();
});
