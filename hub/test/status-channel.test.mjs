// The team status channel (status-channel.ts): EL Hub posts each person's report as a message in #el-hub-status,
// reads the channel's reports beside older EL Hubs' kind 30315 ones, and says what to do when it cannot post.
// Fake pubkeys only; not the Buzz host: a live check in a community is still needed.
import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  CATALOG, REPORT_REFRESH_MS, ROSTER_KIND, STATUS_CHANNEL_NAME, STATUS_D, STATUS_JOIN_NOTE, STATUS_KIND, STATUS_MISSING_NOTE, STATUS_UNCHECKED_NOTE, VERSION, apply, buildStatusPayload,
  buildTeamRows, clearStaleStatusMessages, findStatusChannel, groupTeam, latestReports, loadTeam, parseStatusEvent, rowLagText,
  statusCounts, statusLine, statusMessageContent, teamStatusModel, teamStatusTool,
} from "../plugin.js";
import { setStatusChannelReporting } from "../plugin.js";
// These tests cover the reporting code, which is off by default (status-channel.ts).
setStatusChannelReporting(true);
import { STATUS_CHANNEL_ID, announced, fakeReact, find, mount, statefulReact, text, withStatusChannel } from "./test-helpers.mjs";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-16T12:00:00Z");
const RELAY = "f".repeat(64);
const pk = (n) => n.toString(16).padStart(64, "0");
const current = { state: "installed", revision: "ab".repeat(6), update: "current" };
const payload = (plugins, at) => ({ v: 2, plugins, catalog: Object.keys(plugins), updatedAt: new Date(at).toISOString() });
let seq = 0;
const nextId = () => (++seq).toString(16).padStart(64, "0");
const message = (pubkey, plugins, { at = NOW - H, channel = STATUS_CHANNEL_ID, content } = {}) => ({
  id: nextId(), pubkey, kind: 9, created_at: Math.floor(at / 1000), tags: [["h", channel]],
  content: content ?? statusMessageContent(payload(plugins, at), Object.keys(plugins)),
});
const legacy = (pubkey, plugins, { at = NOW - H, extra = {} } = {}) => ({
  id: nextId(), pubkey, kind: STATUS_KIND, created_at: Math.floor(at / 1000), tags: [["d", STATUS_D]], content: JSON.stringify({ ...payload(plugins, at), ...extra }),
});
/** A report's Buzz entry from a Mac whose silent updates run. */
const silentOk = { buzz: { version: "1.0.19", silent: "ok" } };
const statusChannel = (extra = {}) => ({ id: STATUS_CHANNEL_ID, name: STATUS_CHANNEL_NAME, channelType: "stream", viewerMembership: { pubkey: pk(1), joined: true }, ...extra });

test("the report message: a readable first line, then the payload in a json block that parses back", () => {
  const plugins = { "enrichlayer.hub": current, "enrichlayer.linear": { ...current, update: "available" }, "enrichlayer.deck": { state: "not-installed" }, "enrichlayer.alerts": { state: "not-installed" } };
  const content = statusMessageContent(payload(plugins, NOW), ["enrichlayer.hub", "enrichlayer.linear", "enrichlayer.deck"]);
  assert.equal(content.split("\n")[0], `EL Hub status: 1 plugin out of date, 1 plugin not installed · EL Hub ${VERSION}`, "an optional plugin left out is not counted");
  assert.equal(statusMessageContent(payload({ "enrichlayer.hub": current }, NOW), ["enrichlayer.hub"]).split("\n")[0], `EL Hub status: up to date · EL Hub ${VERSION}`);
  const report = parseStatusEvent({ id: pk(9), pubkey: pk(2), kind: 9, created_at: Math.floor(NOW / 1000), tags: [["h", STATUS_CHANNEL_ID]], content });
  assert.equal(report.pubkey, pk(2));
  assert.deepEqual(report.plugins["enrichlayer.linear"], { state: "installed", revision: "abababababab", update: "available" });
  // A message from EL Hub 2.2.0 before the version suffix, without it, still parses.
  const unversioned = content.replace(` · EL Hub ${VERSION}\n`, "\n");
  assert.ok(unversioned.startsWith("EL Hub status: 1 plugin out of date, 1 plugin not installed\n\n"));
  assert.deepEqual(parseStatusEvent({ id: pk(9), pubkey: pk(2), kind: 9, created_at: Math.floor(NOW / 1000), tags: [["h", STATUS_CHANNEL_ID]], content: unversioned }).plugins, report.plugins);
  // Only a report: a chat message, a second h tag or a broken json block is not one.
  const base = { id: pk(9), pubkey: pk(2), kind: 9, created_at: 1 };
  assert.equal(parseStatusEvent({ ...base, tags: [["h", "c"]], content: "hello ```json\n{}\n```" }), null);
  assert.equal(parseStatusEvent({ ...base, tags: [["h", "c"], ["h", "d"]], content }), null);
  assert.equal(parseStatusEvent({ ...base, tags: [["h", "c"]], content: "EL Hub status: up to date\n\n```json\n{nope\n```" }), null);
  assert.equal(parseStatusEvent({ ...base, kind: 1, tags: [["h", "c"]], content }), null);
});

test("findStatusChannel: the joined #el-hub-status, waiting while the list loads, else what to do", () => {
  const queries = (channels, status = "ready") => ({ list: () => ({ status, channels }) });
  assert.deepEqual(findStatusChannel(queries([statusChannel(), { id: "x", name: "general" }]), pk(1)), { channel: { id: STATUS_CHANNEL_ID, name: STATUS_CHANNEL_NAME } });
  assert.deepEqual(findStatusChannel(queries([statusChannel({ viewerMembership: undefined, members: [pk(1)] })]), pk(1)).channel?.id, STATUS_CHANNEL_ID, "membership from the member list");
  assert.deepEqual(findStatusChannel(queries([statusChannel({ viewerMembership: { pubkey: pk(1), joined: false } })]), pk(1)), { note: STATUS_JOIN_NOTE });
  assert.deepEqual(findStatusChannel(queries([statusChannel({ readOnly: true })]), pk(1)), { note: STATUS_JOIN_NOTE }, "a guest cannot post");
  assert.deepEqual(findStatusChannel(queries([{ id: "x", name: "general" }]), pk(1)), { note: STATUS_MISSING_NOTE });
  assert.deepEqual(findStatusChannel(queries([], "loading"), pk(1)), { waiting: true });
  assert.deepEqual(findStatusChannel(queries([statusChannel({ channelType: "dm" })]), pk(1)), { note: STATUS_MISSING_NOTE }, "only a stream");
  assert.deepEqual(findStatusChannel(undefined, pk(1)), { note: STATUS_MISSING_NOTE });
  // The list failed, or is only a cached copy: whether the person is in the channel is not known, so no "Join".
  assert.deepEqual(findStatusChannel(queries([statusChannel({ cached: true })], "error"), pk(1)), { note: STATUS_UNCHECKED_NOTE }, "list error with the joined channel cached");
  assert.deepEqual(findStatusChannel(queries([statusChannel({ cached: true })]), pk(1)), { note: STATUS_UNCHECKED_NOTE }, "cached copy");
  assert.deepEqual(findStatusChannel(queries([statusChannel({ metadataPending: true })]), pk(1)), { note: STATUS_UNCHECKED_NOTE }, "metadata pending");
  assert.deepEqual(findStatusChannel(queries([], "unavailable"), pk(1)), { note: STATUS_UNCHECKED_NOTE });
  assert.deepEqual(findStatusChannel(queries([statusChannel()], "error"), pk(1)).channel?.id, STATUS_CHANNEL_ID, "a joined channel still counts");
  assert.equal(STATUS_UNCHECKED_NOTE, "Could not check the channel list yet.");
  assert.equal(STATUS_JOIN_NOTE, "Join #el-hub-status so the team can see your plugin status.");
  assert.match(STATUS_MISSING_NOTE, /^Join #el-hub-status so the team can see your plugin status\. If there is no such channel, ask an admin to create it\.$/);
});

test("clearStaleStatusMessages dismisses only settled status messages, never the person's own chat", () => {
  const report = statusMessageContent(payload({ "enrichlayer.hub": current }, NOW), []);
  const h = [["h", STATUS_CHANNEL_ID]];
  const items = [
    { event: { id: "a", kind: 9, tags: h, content: report }, delivery: "failed", refused: true, error: "Message rejected" },
    { event: { id: "b", kind: 9, tags: h, content: report }, delivery: "unknown" },
    { event: { id: "c", kind: 9, tags: h, content: report }, delivery: "sending" },
    { event: { id: "d", kind: 9, tags: h, content: "see you at standup" }, delivery: "failed" },
    // Buzz adds its own tags to a message it sends.
    { event: { id: "e", kind: 9, tags: [...h, ["client-id", "u"], ["ms", "12"]], content: report }, delivery: "failed", refused: true },
    // A report the person pasted into another channel, or at the start of a thread reply in a DM, and whose send failed.
    { event: { id: "pasted-elsewhere", kind: 9, tags: [["h", "some-other-channel"]], content: report }, delivery: "failed" },
    { event: { id: "pasted-dm-thread", kind: 9, tags: [["h", "dm-channel"], ["e", pk(7), "", "reply"]], content: `${report}\n\nwhat does this mean?` }, delivery: "failed" },
    // A reply in a thread of the status channel itself.
    { event: { id: "thread-reply", kind: 9, tags: [...h, ["e", pk(7), "", "reply"]], content: report }, delivery: "failed" },
  ];
  const dismissed = [];
  const outbox = { snapshot: () => items, dismiss: async (id) => { dismissed.push(id); } };
  assert.equal(clearStaleStatusMessages(outbox, [STATUS_CHANNEL_ID]), 3);
  assert.deepEqual(dismissed, ["a", "b", "e"], "only EL Hub's own reports in the status channel");
  assert.equal(clearStaleStatusMessages(outbox, []), 0, "no status channel known: nothing is dismissed");
});

// Reporter, through apply with a fake relay service, as in team-status.test.mjs.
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
      items = [{ event: { id }, delivery: "sending" }];
      queueMicrotask(() => { items = [{ event: { id }, delivery: "accepted" }]; for (const fn of subs) fn(); });
      return id;
    },
  };
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

test("reporter: no status channel, or not a member, sends nothing; joining sends the report without a restart", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const store = announced();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const outbox = fakeOutbox();
  let channels = [{ id: "x", name: "general", channelType: "stream", viewerMembership: { pubkey: pk(1), joined: true } }];
  const listeners = new Set();
  const session = withStatusChannel({ viewer: pk(1), relayAuthor: RELAY, outbox, read: async () => [] });
  session.channels = { list: () => ({ status: "ready", channels }), subscribeList: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, ensureList: () => {} };
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
  };
  apply({ react: fakeReact, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 0, "no #el-hub-status: nothing is sent");
  channels = [...channels, statusChannel({ viewerMembership: { pubkey: pk(1), joined: false } })];
  for (const fn of listeners) fn();
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 0, "not a member: nothing is sent");
  channels = [channels[0], statusChannel()];
  for (const fn of listeners) fn();
  mock.timers.tick(3000);
  await settle();
  assert.equal(outbox.sent.length, 1, "joined: the report goes out");
  assert.deepEqual(outbox.sent[0].tags, [["h", STATUS_CHANNEL_ID]]);
  cleanups.forEach((c) => c?.());
});

// Buzz's outbox: a send is "sending", then leaves the outbox once accepted, or settles "failed" (refused: true when the
// relay turned it down) or "unknown" (no answer in time) and stays until dismissed (outbox.ts).
function buzzOutbox({ settleAs = "accepted", refused = false, error = "relay error", base = 0 } = {}) {
  const subs = new Set();
  const o = {
    sent: [], sentAt: [], dismissed: [], items: [],
    supports: (k) => k === 9,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    snapshot: () => o.items,
    send(input) {
      const id = (o.sent.length + 1 + base).toString(16).padStart(64, "0");
      o.sent.push({ id, ...input });
      o.sentAt.push(Date.now());
      o.items = [...o.items, { event: { id, kind: input.kind, tags: input.tags, content: input.content }, delivery: "sending" }];
      queueMicrotask(() => {
        o.items = settleAs === "accepted" ? o.items.filter((i) => i.event.id !== id)
          : o.items.map((i) => i.event.id === id ? { ...i, delivery: settleAs, error, ...(refused ? { refused: true } : {}) } : i);
        for (const fn of subs) fn();
      });
      return id;
    },
    async dismiss(id) { o.dismissed.push(id); o.items = o.items.filter((i) => i.event.id !== id); },
  };
  return o;
}
/** EL Hub with its reporter on a fake relay session; storage: a localStorage stand-in (default: over an announced store). */
function startReporter(outbox, storage) {
  const store = announced();
  globalThis.localStorage = storage ?? { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const session = withStatusChannel({ viewer: pk(1), relayAuthor: RELAY, outbox, read: async () => [], readRemote: async () => [] });
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
  };
  apply({ react: fakeReact, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  return () => cleanups.forEach((c) => c?.());
}
const hours = async (n) => { for (let i = 0; i < n; i++) { mock.timers.tick(H); await settle(); } };

test("reporter: storage that refuses every write still posts the report once, not every hour", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const store = announced();
  const outbox = buzzOutbox();
  const stop = startReporter(outbox, { getItem: (k) => store.get(k) ?? null, setItem: () => { throw new Error("QuotaExceededError"); } });
  mock.timers.tick(3000);
  await settle();
  await hours(6);
  assert.equal(outbox.sent.length, 1);
  stop();
});

test("reporter: a send whose delivery stays unknown is not posted again; it leaves the outbox", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = buzzOutbox({ settleAs: "unknown", error: "Delivery timed out; check or retry this message" });
  const stop = startReporter(outbox);
  mock.timers.tick(3000);
  await settle();
  await hours(6);
  assert.equal(outbox.sent.length, 1, "it may have landed: the same report is not sent again");
  assert.deepEqual(outbox.dismissed, [outbox.sent[0].id]);
  assert.equal(outbox.items.length, 0);
  stop();
});

test("reporter: two EL Hubs on one storage, started together, post one report", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const store = announced();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const first = buzzOutbox();
  const second = buzzOutbox({ base: 100 });
  const stopFirst = startReporter(first, storage);
  const stopSecond = startReporter(second, storage);
  mock.timers.tick(3000);
  await settle();
  await hours(2);
  assert.equal(first.sent.length + second.sent.length, 1);
  stopFirst();
  stopSecond();
});

test("reporter: a send that keeps failing without a refusal is tried after 1 h, 2 h, 4 h ... up to 24 h", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const outbox = buzzOutbox({ settleAs: "failed", error: "relay closed the connection" });
  const stop = startReporter(outbox);
  mock.timers.tick(3000);
  await settle();
  await hours(80);
  const gaps = outbox.sentAt.slice(1).map((at, i) => Math.round((at - outbox.sentAt[i]) / H));
  assert.deepEqual(gaps, [1, 2, 4, 8, 16, 24, 24]);
  assert.deepEqual(outbox.dismissed, outbox.sent.map((e) => e.id), "each failed send leaves the outbox");
  stop();
});

function teamPage(session) {
  const sr = statefulReact();
  const m = mount({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), session, react: sr.react });
  const main = m.pages.find((p) => p.id === "main");
  return { view: () => sr.render(fakeReact.createElement(main.component, {})), stop: () => { sr.stop(); m.stop(); } };
}
const settleTimers = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
const noteOf = (tree) => find(tree, (n) => n.props?.["data-el-status-channel"] !== undefined).map(text);

test("Team status says to join #el-hub-status when this person cannot post there", async () => {
  const read = async () => [];
  const missing = teamPage({ readRemote: read, channels: { list: () => ({ status: "ready", channels: [] }), subscribeList: () => () => {} } });
  missing.view();
  await settleTimers();
  assert.deepEqual(noteOf(missing.view()), [STATUS_MISSING_NOTE]);
  missing.stop();
  const notJoined = teamPage({ readRemote: read, channels: { list: () => ({ status: "ready", channels: [statusChannel({ viewerMembership: { pubkey: pk(1), joined: false } })] }), subscribeList: () => () => {} } });
  notJoined.view();
  await settleTimers();
  assert.deepEqual(noteOf(notJoined.view()), [STATUS_JOIN_NOTE]);
  notJoined.stop();
});

/** A relay session answering kind, author, #d and #h filters; channels: Buzz's list (omit for an agent client). */
function readerSession(events, { channels } = {}) {
  const asked = [];
  return {
    asked, relayAuthor: RELAY,
    ...(channels ? { channels: { list: () => ({ status: "ready", channels }) } } : {}),
    async readRemote(filters) {
      asked.push(filters);
      return events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) && (!f.authors || f.authors.includes(e.pubkey)) &&
        (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1]))) &&
        (!f["#h"] || e.tags.some((t) => t[0] === "h" && f["#h"].includes(t[1])))));
    },
  };
}
const roster = (keys) => ({ id: nextId(), pubkey: RELAY, kind: ROSTER_KIND, created_at: 10, content: "", tags: [["-"], ...keys.map((k) => ["member", k, "member"])] });
const cat = [{ id: "enrichlayer.setup", name: "Setup" }, { id: "enrichlayer.linear", name: "Linear" }];
const allCurrent = { "enrichlayer.setup": current, "enrichlayer.linear": current };
const linearBehind = { "enrichlayer.setup": current, "enrichlayer.linear": { ...current, update: "available" } };

test("loadTeam reads the status channel and older 30315 reports; the newer report per person wins", async () => {
  const events = [
    roster([pk(1), pk(2), pk(3)]),
    // pk(1): an old 30315 report, then a newer channel message.
    legacy(pk(1), linearBehind, { at: NOW - 5 * H }), message(pk(1), allCurrent, { at: NOW - H }),
    // pk(2): still on an EL Hub that sends 30315, newer than their last channel message.
    message(pk(2), allCurrent, { at: NOW - 5 * H }), legacy(pk(2), linearBehind, { at: NOW - H }),
    // pk(3): a chat message in the channel, a report in another channel, and one real report.
    message(pk(3), {}, { content: "hi all" }), message(pk(3), linearBehind, { channel: "elsewhere" }), message(pk(3), allCurrent, { at: NOW - 2 * H }),
  ];
  const session = readerSession(events, { channels: [statusChannel(), { id: "elsewhere", name: "general" }] });
  const team = await loadTeam(session, cat, NOW);
  const byKey = new Map(team.rows.map((r) => [r.pubkey, r]));
  assert.equal(byKey.get(pk(1)).state, "all-set", "the newer channel message wins");
  assert.equal(byKey.get(pk(2)).state, "outdated", "the newer 30315 report wins");
  assert.equal(byKey.get(pk(3)).state, "all-set");
  assert.equal(byKey.get(pk(3)).reportedAt, NOW - 2 * H, "only the report in #el-hub-status counts");
  assert.ok(session.asked.some((f) => f.some((x) => x.kinds?.[0] === 9 && x["#h"]?.[0] === STATUS_CHANNEL_ID)));
  assert.equal(team.statusChannelNote, undefined);

  // No status channel: the 30315 reports still read, with a note.
  const none = await loadTeam(readerSession(events, { channels: [] }), cat, NOW);
  assert.equal(new Map(none.rows.map((r) => [r.pubkey, r])).get(pk(1)).state, "outdated");
  assert.match(none.statusChannelNote, /^No #el-hub-status channel was found/);
  assert.ok(groupTeam(none, { now: NOW }).notes.includes(none.statusChannelNote));
});

test("the agent tool finds #el-hub-status from the relay-signed channel metadata", async () => {
  const events = [
    roster([pk(1)]), legacy(pk(1), linearBehind, { at: NOW - 5 * H }), message(pk(1), allCurrent, { at: NOW - H }),
    { id: nextId(), pubkey: RELAY, kind: 39000, created_at: 5, content: "", tags: [["d", STATUS_CHANNEL_ID], ["name", STATUS_CHANNEL_NAME]] },
  ];
  const session = readerSession(events);
  const json = JSON.parse(await teamStatusTool({ relayAuthor: RELAY, query: (filters) => session.readRemote(filters) }, { filter: "all" }, cat, NOW));
  assert.deepEqual(json.groups.allSet.map((p) => p.pubkey), [pk(1)]);
  assert.ok(session.asked.some((f) => f.some((x) => x.kinds?.[0] === 39000 && x.authors?.[0] === RELAY)));
});

test("rows: a collapsed row says what is out of date; an up-to-date EL Hub updating the rest counts as fine", () => {
  const columns = [{ id: "enrichlayer.hub", name: "EL Hub", required: true }, { id: "enrichlayer.linear", name: "Linear", required: true },
    { id: "enrichlayer.standups", name: "Standups", required: true }, { id: "enrichlayer.alerts", name: "Grafana Alerts", required: false }];
  const catalog = columns.map(({ id, name, required }) => ({ id, name, required }));
  const behind = { "enrichlayer.hub": current, "enrichlayer.linear": { ...current, update: "available" }, "enrichlayer.standups": { ...current, update: "available" },
    "enrichlayer.alerts": { ...current, update: "available" } };
  const hubBehind = { ...behind, "enrichlayer.hub": { ...current, update: "available" } };
  const missing = { ...behind, "enrichlayer.standups": { state: "not-installed" } };
  const reports = latestReports([
    { ...legacy(pk(1), behind, { extra: silentOk }) }, { ...legacy(pk(2), hubBehind, { extra: silentOk }) }, { ...legacy(pk(3), missing, { extra: silentOk }) },
    { ...legacy(pk(4), { "enrichlayer.hub": current, "enrichlayer.linear": current, "enrichlayer.standups": current }) },
  ]);
  const names = { [pk(1)]: "Ana", [pk(2)]: "Ben", [pk(3)]: "Cy", [pk(4)]: "Di" };
  const team = buildTeamRows({ roster: Object.keys(names).map((pubkey) => ({ pubkey })), reports, catalog, profile: (k) => ({ name: names[k] }), now: NOW });
  const model = teamStatusModel(team, pk(1), NOW);
  const row = (name) => model.rows.find((r) => r.name === name);
  assert.equal(row("Ana").status, "updating");
  assert.equal(row("Ana").chip.label, "Updating");
  assert.equal(row("Ana").chip.tone, "success");
  assert.equal(row("Ana").chip.title, "EL Hub is up to date and updates these by itself: Linear, Standups");
  assert.equal(row("Ana").lag, "Out of date: Linear, Standups", "an optional plugin behind is not named");
  assert.equal(row("Ben").status, "not-up-to-date", "EL Hub itself behind: not updating by itself");
  assert.equal(row("Ben").lag, "Out of date: EL Hub, Linear, Standups");
  assert.equal(row("Cy").status, "partial", "a missing plugin is not installed by EL Hub");
  assert.equal(row("Cy").lag, "Out of date: Linear · Not installed: Standups");
  assert.equal(row("Di").lag, "");
  assert.deepEqual(model.rows.map((r) => r.name), ["Ben", "Cy", "Ana", "Di"], "updating sorts with the fine ones");
  assert.deepEqual(statusCounts(model.rows), { upToDate: 2, updating: 1, partial: 1, notUpToDate: 1, notInstalled: 0, oldHub: 0, unsupportedBuzz: 0 });
  assert.equal(model.summary, "2 up to date (1 updating) · 1 partially · 1 not up to date · 0 not installed");
  assert.equal(statusLine(statusCounts([])), "0 up to date · 0 partially · 0 not up to date · 0 not installed");
  assert.equal(rowLagText({ status: "old-hub", marks: { "enrichlayer.linear": "update-available" } }, columns), "");
});

test("Updating needs a fresh report from a Buzz whose silent updates run; otherwise the status is as before", () => {
  const catalog = [{ id: "enrichlayer.hub", name: "EL Hub", required: true }, { id: "enrichlayer.linear", name: "Linear", required: true }];
  const plugins = { "enrichlayer.hub": current, "enrichlayer.linear": { ...current, update: "available" } };
  const reports = latestReports([
    // Linux or Windows: the silent run is skipped there and the report has no Buzz entry.
    message(pk(1), plugins, { at: NOW - H }),
    // A Mac whose updater cannot run.
    message(pk(2), plugins, { at: NOW - H, content: statusMessageContent({ ...payload(plugins, NOW - H), buzz: { version: "1.0.19", silent: "unsupported" } }, Object.keys(plugins)) }),
    // Silent updates ran, but the report is older than a day and an hour (the laptop has been closed), or 30 days old.
    message(pk(3), plugins, { at: NOW - REPORT_REFRESH_MS - 2 * H, content: statusMessageContent({ ...payload(plugins, NOW - REPORT_REFRESH_MS - 2 * H), ...silentOk }, Object.keys(plugins)) }),
    message(pk(4), plugins, { at: NOW - 30 * 24 * H, content: statusMessageContent({ ...payload(plugins, NOW - 30 * 24 * H), ...silentOk }, Object.keys(plugins)) }),
    // Fresh, and silent updates ran: Updating.
    message(pk(5), plugins, { at: NOW - 25 * H + 2 * 60 * 1000, content: statusMessageContent({ ...payload(plugins, NOW - 25 * H + 2 * 60 * 1000), ...silentOk }, Object.keys(plugins)) }),
  ]);
  const team = buildTeamRows({ roster: [1, 2, 3, 4, 5].map((n) => ({ pubkey: pk(n) })), reports, catalog, profile: () => ({ name: "x" }), now: NOW });
  const model = teamStatusModel(team, pk(9), NOW);
  const status = (n) => model.rows.find((r) => r.pubkey === pk(n)).status;
  assert.equal(status(1), "partial", "no Buzz entry: not shown as updating by itself");
  assert.equal(status(2), "partial", "silent updates not running");
  assert.equal(status(3), "partial", "a report older than REPORT_REFRESH_MS and the hourly check");
  assert.equal(status(4), "partial", "a 30-day-old report");
  assert.equal(model.rows.find((r) => r.pubkey === pk(4)).stale, true);
  assert.equal(status(5), "updating");
  assert.equal(model.summary, "1 up to date (1 updating) · 4 partially · 0 not up to date · 0 not installed");
});

test("the collapsed row shows its lag text after the status chip", async () => {
  const events = [
    roster([pk(1)]),
    message(pk(1), Object.fromEntries(CATALOG.map((c) => [c.id, c.id === "enrichlayer.linear" ? { ...current, update: "available" } : current])), { at: Date.now() - H }),
  ];
  const session = { viewer: pk(1), ...readerSession(events, { channels: [statusChannel()] }) };
  session.channels.subscribeList = () => () => {};
  const p = teamPage(session);
  p.view();
  await settleTimers();
  const summary = find(p.view(), (n) => n.props?.["data-el-team-summary"] !== undefined)[0];
  const lag = find(summary, (n) => n.props?.["data-el-team-lag"] !== undefined)[0];
  assert.equal(text(lag), "Out of date: Linear");
  assert.equal(lag.props.title, "Out of date: Linear");
  p.stop();
});

test("the open Team status reloads for an attested status message, not for other attested messages in the channel", async (t) => {
  const events = [roster([pk(1)]), message(pk(1), allCurrent, { at: Date.now() - H })];
  const session = { viewer: pk(1), ...readerSession(events, { channels: [statusChannel()] }) };
  session.channels.subscribeList = () => () => {};
  let deliver;
  session.observe = () => {
    let latest = [];
    return { snapshot: () => ({ events: latest }), subscribe(listener) { deliver = (e) => { latest = [e]; listener(); }; return () => {}; } };
  };
  const p = teamPage(session);
  t.after(() => p.stop());
  p.view();
  await settleTimers();
  p.view();
  await settleTimers();
  assert.ok(deliver, "the view listens for live events");
  // An agent's message: signed for its owner (an `auth` tag), as a bot's message in the channel would be.
  const attested = (e) => ({ ...e, created_at: Math.floor(Date.now() / 1000), tags: [...e.tags, ["auth", pk(8), "", "a".repeat(128)]] });
  const reads = () => session.asked.length;
  const before = reads();
  deliver(attested(message(pk(2), {}, { content: "deploy finished" })));
  p.view();
  await settleTimers();
  assert.equal(reads(), before, "a chat message from an agent: no reload");
  deliver(attested(message(pk(2), allCurrent)));
  p.view();
  await settleTimers();
  assert.ok(reads() > before, "an agent's status message: reload, so it is sorted out of the people");
});

test("buildStatusPayload stays the v2 shape the message carries", () => {
  const body = buildStatusPayload({ "enrichlayer.linear": "installed" }, ["enrichlayer.linear"], NOW, {});
  assert.equal(body.v, 2);
  const content = statusMessageContent(body, ["enrichlayer.linear"]);
  assert.deepEqual(JSON.parse(content.split("```json\n")[1].split("\n```")[0]), body);
});
