// The team status channel (status-channel.ts): EL Hub posts each person's report as a message in #el-hub-status,
// reads the channel's reports beside older EL Hubs' kind 30315 ones, and says what to do when it cannot post.
// Fake pubkeys only; not the Buzz host: a live check in a community is still needed.
import assert from "node:assert/strict";
import { mock, test } from "node:test";

import {
  CATALOG, ROSTER_KIND, STATUS_CHANNEL_NAME, STATUS_D, STATUS_JOIN_NOTE, STATUS_KIND, STATUS_MISSING_NOTE, apply, buildStatusPayload,
  buildTeamRows, clearStaleStatusMessages, findStatusChannel, groupTeam, latestReports, loadTeam, parseStatusEvent, rowLagText,
  statusCounts, statusLine, statusMessageContent, teamStatusModel, teamStatusTool,
} from "../plugin.js";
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
const legacy = (pubkey, plugins, { at = NOW - H } = {}) => ({
  id: nextId(), pubkey, kind: STATUS_KIND, created_at: Math.floor(at / 1000), tags: [["d", STATUS_D]], content: JSON.stringify(payload(plugins, at)),
});
const statusChannel = (extra = {}) => ({ id: STATUS_CHANNEL_ID, name: STATUS_CHANNEL_NAME, channelType: "stream", viewerMembership: { pubkey: pk(1), joined: true }, ...extra });

test("the report message: a readable first line, then the payload in a json block that parses back", () => {
  const plugins = { "enrichlayer.hub": current, "enrichlayer.linear": { ...current, update: "available" }, "enrichlayer.deck": { state: "not-installed" }, "enrichlayer.alerts": { state: "not-installed" } };
  const content = statusMessageContent(payload(plugins, NOW), ["enrichlayer.hub", "enrichlayer.linear", "enrichlayer.deck"]);
  assert.equal(content.split("\n")[0], "EL Hub status: 1 plugin out of date, 1 plugin not installed", "an optional plugin left out is not counted");
  assert.equal(statusMessageContent(payload({ "enrichlayer.hub": current }, NOW), ["enrichlayer.hub"]).split("\n")[0], "EL Hub status: up to date");
  const report = parseStatusEvent({ id: pk(9), pubkey: pk(2), kind: 9, created_at: Math.floor(NOW / 1000), tags: [["h", STATUS_CHANNEL_ID]], content });
  assert.equal(report.pubkey, pk(2));
  assert.deepEqual(report.plugins["enrichlayer.linear"], { state: "installed", revision: "abababababab", update: "available" });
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
  assert.equal(STATUS_JOIN_NOTE, "Join #el-hub-status so the team can see your plugin status.");
  assert.match(STATUS_MISSING_NOTE, /^Join #el-hub-status so the team can see your plugin status\. If there is no such channel, ask an admin to create it\.$/);
});

test("clearStaleStatusMessages dismisses only settled status messages, never the person's own chat", () => {
  const report = statusMessageContent(payload({ "enrichlayer.hub": current }, NOW), []);
  const h = [["h", STATUS_CHANNEL_ID]];
  const items = [
    { event: { id: "a", kind: 9, tags: h, content: report }, delivery: "failed", refused: true, error: "Message rejected" },
    { event: { id: "b", kind: 9, tags: h, content: report }, delivery: "unknown" },
    { event: { id: "c", kind: 9, tags: h, content: report }, delivery: "pending" },
    { event: { id: "d", kind: 9, tags: h, content: "see you at standup" }, delivery: "failed" },
  ];
  const dismissed = [];
  assert.equal(clearStaleStatusMessages({ snapshot: () => items, dismiss: async (id) => { dismissed.push(id); } }), 2);
  assert.deepEqual(dismissed, ["a", "b"]);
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
      items = [{ event: { id }, delivery: "pending" }];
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
    { ...legacy(pk(1), behind) }, { ...legacy(pk(2), hubBehind) }, { ...legacy(pk(3), missing) },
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

test("buildStatusPayload stays the v2 shape the message carries", () => {
  const body = buildStatusPayload({ "enrichlayer.linear": "installed" }, ["enrichlayer.linear"], NOW, {});
  assert.equal(body.v, 2);
  const content = statusMessageContent(body, ["enrichlayer.linear"]);
  assert.deepEqual(JSON.parse(content.split("```json\n")[1].split("\n```")[0]), body);
});
