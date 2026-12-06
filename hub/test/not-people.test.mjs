// Hidden agents: admin-published hidden-identity lists, applied in Team status, the agent tool and the CLI.
// Fake pubkeys only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPublicKey } from "nostr-tools/pure";
import { bytesToHex } from "nostr-tools/utils";

import {
  CATALOG, NOT_PEOPLE_D, PROFILE_KIND, ROSTER_KIND, STATUS_D, STATUS_KIND, buildNotPeoplePayload, buildTeamRows, groupTeam,
  loadTeam, nextNotPeopleList, notPeopleChange, notPeopleEventInput, parseNotPeopleEvent, registerHubAgentTools,
  hideAgentsChange, resolveNotPeople, rosterAdmins, teamStatusModel, teamSummary,
} from "../plugin.js";
import { main } from "../report.mjs";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const pk = (n) => n.toString(16).padStart(64, "0");
const RELAY = "f".repeat(64);
const current = { state: "installed", revision: "ab".repeat(6), update: "current" };
const fullCurrent = Object.fromEntries(CATALOG.map((c) => [c.id, current]));
let seq = 0;
const ev = (pubkey, kind, { tags = [], content = "", at = NOW - H } = {}) =>
  ({ id: (++seq).toString(16).padStart(64, "0"), pubkey, kind, created_at: Math.floor(at / 1000), tags, content, sig: "0".repeat(128) });
const listEv = (author, body, at = NOW - H) => ev(author, STATUS_KIND, { tags: [["d", NOT_PEOPLE_D]], content: JSON.stringify(body), at });
const rosterEv = (members) => ev(RELAY, ROSTER_KIND, { tags: [["-"], ...members.map(([k, role = "member"]) => ["member", k, role])] });
const profileEv = (pubkey, body) => ev(pubkey, PROFILE_KIND, { content: JSON.stringify(body) });
const report = (pubkey) => ev(pubkey, STATUS_KIND, { tags: [["d", STATUS_D]], content: JSON.stringify({ v: 2, plugins: fullCurrent, catalog: Object.keys(fullCurrent) }) });

function match(events, filters) {
  return events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) && (!f.authors || f.authors.includes(e.pubkey)) &&
    (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1])))));
}
function fakeSession(events, { fail = () => false } = {}) {
  const asked = [];
  return { asked, relayAuthor: RELAY, async readRemote(filters) { asked.push(filters); if (fail(filters)) throw new Error("restricted"); return match(events, filters); } };
}

// A community: owner Olga, admin Adam, member Mia, person Pat, and an external agent "agent-one" with no bot marker.
const [OLGA, ADAM, MIA, PAT, AGENT1, AGENT2] = [pk(1), pk(2), pk(3), pk(4), pk(5), pk(6)];
const base = () => [
  rosterEv([[OLGA, "owner"], [ADAM, "admin"], [MIA], [PAT], [AGENT1], [AGENT2]]),
  profileEv(OLGA, { name: "Olga" }), profileEv(ADAM, { name: "Adam" }), profileEv(MIA, { name: "Mia" }), profileEv(PAT, { name: "Pat" }),
  profileEv(AGENT1, { display_name: "agent-one", about: "Agent harness" }), profileEv(AGENT2, { name: "agent-two" }),
  report(OLGA), report(ADAM),
];

test("list payload: build and parse round trip, cleaned and bounded", () => {
  const payload = buildNotPeoplePayload({ pubkeys: [AGENT1, AGENT2, AGENT1, "not-hex", "AB".repeat(32)], shown: [PAT, AGENT1] });
  assert.deepEqual(payload, { v: 1, pubkeys: [AGENT1, AGENT2].sort(), shown: [PAT] }, "deduplicated, hex only, an identity is hidden or shown, not both");
  assert.deepEqual(buildNotPeoplePayload({ pubkeys: [] }), { v: 1, pubkeys: [] });
  const input = notPeopleEventInput({ pubkeys: [AGENT1] });
  assert.deepEqual(input, { kind: STATUS_KIND, content: JSON.stringify({ v: 1, pubkeys: [AGENT1] }), tags: [["d", NOT_PEOPLE_D]] });
  const parsed = parseNotPeopleEvent({ ...ev(ADAM, STATUS_KIND), ...input });
  assert.deepEqual([parsed.pubkey, parsed.pubkeys, parsed.shown], [ADAM, [AGENT1], []]);
  // Not a list: another d tag (the status report), two d tags, bad JSON, another version, another kind.
  assert.equal(parseNotPeopleEvent(report(ADAM)), null);
  assert.equal(parseNotPeopleEvent(ev(ADAM, STATUS_KIND, { tags: [["d", NOT_PEOPLE_D], ["d", "x"]], content: '{"v":1,"pubkeys":[]}' })), null);
  assert.equal(parseNotPeopleEvent(ev(ADAM, STATUS_KIND, { tags: [["d", NOT_PEOPLE_D]], content: "{" })), null);
  assert.equal(parseNotPeopleEvent(listEv(ADAM, { v: 2, pubkeys: [AGENT1] })), null);
  assert.equal(parseNotPeopleEvent({ ...listEv(ADAM, { v: 1, pubkeys: [AGENT1] }), kind: 30078 }), null);
  const big = buildNotPeoplePayload({ pubkeys: Array.from({ length: 700 }, (_, i) => pk(1000 + i)) });
  assert.equal(big.pubkeys.length, 500);
});

test("only owner/admin (and relay) lists count; a member's list is ignored", () => {
  const roster = [{ pubkey: OLGA, role: "owner" }, { pubkey: ADAM, role: "Admin" }, { pubkey: MIA, role: "member" }];
  assert.deepEqual(rosterAdmins(roster).sort(), [OLGA, ADAM].sort());
  const events = [listEv(MIA, { v: 1, pubkeys: [PAT] }), listEv(ADAM, { v: 1, pubkeys: [AGENT1] }), listEv(pk(99), { v: 1, pubkeys: [AGENT2] })];
  const r = resolveNotPeople(events, { roster, authorities: [RELAY] });
  assert.deepEqual([...r.hidden], [AGENT1]);
  assert.deepEqual([...r.lists.keys()], [ADAM]);
  assert.deepEqual([...resolveNotPeople([listEv(RELAY, { v: 1, pubkeys: [AGENT2] })], { roster, authorities: [RELAY] }).hidden], [AGENT2], "the relay key counts");
  const none = resolveNotPeople(events, { roster: null, authorities: [RELAY] });
  assert.equal(none.applied, false);
  assert.equal(none.hidden.size, 0, "no member list: nothing is hidden");
});

test("union across admins; the newest list per admin wins", () => {
  const roster = [{ pubkey: OLGA, role: "owner" }, { pubkey: ADAM, role: "admin" }];
  const r = resolveNotPeople([
    listEv(OLGA, { v: 1, pubkeys: [AGENT1] }, NOW - 3 * H),
    listEv(OLGA, { v: 1, pubkeys: [AGENT1, PAT] }, NOW - 5 * H), // older replaceable version, ignored
    listEv(ADAM, { v: 1, pubkeys: [AGENT2] }, NOW - 2 * H),
  ], { roster });
  assert.deepEqual([...r.hidden].sort(), [AGENT1, AGENT2].sort());
});

test("undo: an admin's Undo reverses another admin's entry, and republishing keeps it reversed", () => {
  const roster = [{ pubkey: OLGA, role: "owner" }, { pubkey: ADAM, role: "admin" }];
  // Olga hid agent-one and Pat (Pat by mistake).
  const olga1 = listEv(OLGA, nextNotPeopleList({ own: undefined, hide: [AGENT1, PAT] }), NOW - 3 * H);
  let r = resolveNotPeople([olga1], { roster });
  assert.deepEqual([...r.hidden].sort(), [AGENT1, PAT].sort());
  // Adam undoes Pat.
  const adamNext = nextNotPeopleList({ own: r.lists.get(ADAM), hidden: r.hidden, show: [PAT] });
  assert.deepEqual(adamNext, { v: 1, pubkeys: [], shown: [PAT] });
  const adam1 = listEv(ADAM, adamNext, NOW - 2 * H);
  r = resolveNotPeople([olga1, adam1], { roster });
  assert.deepEqual([...r.hidden], [AGENT1]);
  // Olga later hides agent-two; her Hub drops Pat, which Adam reversed.
  const olgaNext = nextNotPeopleList({ own: r.lists.get(OLGA), hidden: r.hidden, hide: [AGENT2] });
  assert.deepEqual(olgaNext, { v: 1, pubkeys: [AGENT1, AGENT2].sort() });
  const olga2 = listEv(OLGA, olgaNext, NOW - H);
  r = resolveNotPeople([olga1, olga2, adam1], { roster });
  assert.deepEqual([...r.hidden].sort(), [AGENT1, AGENT2].sort());
  // Own undo: Olga restores agent-one; hiding again later works.
  const olga3 = listEv(OLGA, nextNotPeopleList({ own: r.lists.get(OLGA), hidden: r.hidden, show: [AGENT1] }), NOW - H / 2);
  r = resolveNotPeople([olga2, olga3, adam1], { roster });
  assert.deepEqual([...r.hidden], [AGENT2]);
  const again = nextNotPeopleList({ own: r.lists.get(OLGA), hidden: r.hidden, hide: [AGENT1] });
  assert.deepEqual(again, { v: 1, pubkeys: [AGENT1, AGENT2].sort() });
});

test("buildTeamRows: hidden identities leave rows and counts, like bots", () => {
  const roster = [{ pubkey: OLGA, role: "owner" }, { pubkey: AGENT1, role: "member" }, { pubkey: PAT, role: "member" }];
  const team = buildTeamRows({ roster, reports: new Map(), catalog: [], hidden: new Set([AGENT1]), now: NOW, profile: (k) => ({ name: k === OLGA ? "Olga" : k === PAT ? "Pat" : "agent-one" }) });
  assert.deepEqual(team.rows.map((r) => r.name), ["Olga", "Pat"]);
  assert.equal(team.counts.hidden, 1);
  assert.equal(team.counts.noReport, 2);
  assert.match(teamSummary(team.counts), /1 agent excluded/);
  assert.doesNotMatch(teamSummary({ ...team.counts, hidden: 0 }), /agent/);
});

test("UI (loadTeam + teamStatusModel): hidden rows leave the list; admins can manage the list, members only see the count", async () => {
  const events = [...base(), listEv(ADAM, { v: 1, pubkeys: [AGENT1] }), listEv(MIA, { v: 1, pubkeys: [PAT] })];
  const session = fakeSession(events);
  const team = await loadTeam(session, CATALOG, NOW);
  assert.ok(session.asked.flat().some((f) => f["#d"]?.includes(NOT_PEOPLE_D) && f.authors.sort().join() === [OLGA, ADAM, RELAY].sort().join()), "reads lists from owners, admins and the relay key only");
  assert.deepEqual(team.rows.map((r) => r.name).sort(), ["Adam", "Mia", "Olga", "Pat", "agent-two"], "Mia's list does not hide Pat");
  assert.equal(team.counts.hidden, 1);
  assert.equal(team.counts.noReport, 3);
  assert.deepEqual(team.hiddenPeople, [{ pubkey: AGENT1, name: "agent-one" }]);
  assert.deepEqual(team.admins.sort(), [OLGA, ADAM].sort());

  const admin = teamStatusModel(team, OLGA);
  assert.equal(admin.canManage, true);
  assert.equal(admin.summary, "2 up to date · 0 partially · 0 not up to date · 3 not installed");
  assert.equal(admin.agentsLine, "Showing people only. 1 agent hidden.");
  assert.deepEqual(admin.candidates.map((r) => r.name).sort(), ["Adam", "Mia", "Pat", "agent-two"], "every visible member but yourself");
  assert.deepEqual(admin.hidden.map((p) => p.name), ["agent-one"]);
  assert.ok(admin.rows.every((r) => !("canHide" in r)), "no per-row control");
  const member = teamStatusModel(team, MIA);
  assert.equal(member.canManage, false);
  assert.equal(member.agentsLine, "Showing people only. 1 agent hidden.");
  assert.deepEqual(member.candidates, []);
  assert.deepEqual(hideAgentsChange([AGENT1], [AGENT2]), { hide: [AGENT2], show: [AGENT1] });

  // Olga hides agent-two: her own list starts from scratch and keeps Adam's entry to Adam.
  const hide = notPeopleChange(team, OLGA, { hide: [AGENT2] });
  assert.deepEqual(hide, notPeopleEventInput({ pubkeys: [AGENT2] }));
  const after = await loadTeam(fakeSession([...events, { ...ev(OLGA, STATUS_KIND), ...hide }]), CATALOG, NOW);
  assert.equal(after.counts.hidden, 2);
  assert.ok(!after.rows.some((r) => r.pubkey === AGENT2));
  // Olga undoes Adam's agent-one entry.
  const undo = notPeopleChange(after, OLGA, { show: [AGENT1] });
  assert.deepEqual(JSON.parse(undo.content), { v: 1, pubkeys: [AGENT2], shown: [AGENT1] });
  const undone = await loadTeam(fakeSession([...events, { ...ev(OLGA, STATUS_KIND, { at: NOW }), ...undo }]), CATALOG, NOW);
  assert.ok(undone.rows.some((r) => r.pubkey === AGENT1), "agent-one is listed again");
  assert.deepEqual(undone.hiddenPeople.map((p) => p.name), ["agent-two"]);
});

test("roster unreadable: lists ignored, people stay visible, noted; a failed list read blocks changes", async () => {
  const events = [...base(), listEv(ADAM, { v: 1, pubkeys: [AGENT1] })];
  const noRoster = await loadTeam(fakeSession(events, { fail: (f) => f[0].kinds.includes(ROSTER_KIND) }), CATALOG, NOW);
  assert.equal(noRoster.rosterAvailable, false);
  assert.equal(noRoster.counts.hidden, 0);
  assert.match(noRoster.notPeopleNote, /not applied because the member list could not be read/);
  assert.ok(groupTeam(noRoster, { now: NOW }).notes.some((n) => /hidden-agent lists were not applied/.test(n)));
  const listFail = await loadTeam(fakeSession(events, { fail: (f) => f[0]["#d"]?.includes(NOT_PEOPLE_D) }), CATALOG, NOW);
  assert.ok(listFail.rows.some((r) => r.pubkey === AGENT1), "kept visible");
  assert.match(listFail.notPeopleNote, /could not be read \(restricted\)/);
  assert.equal(teamStatusModel(listFail, OLGA).canManage, false, "no publish from an unread list");
});

test("agent tool: hidden identities are excluded from groups and counts", async () => {
  let tool;
  registerHubAgentTools({ addTool: (t) => { tool = t; } });
  const session = fakeSession([...base(), listEv(ADAM, { v: 1, pubkeys: [AGENT1, AGENT2] })]);
  const out = JSON.parse(await tool.call({ relayAuthor: RELAY, query: (f) => session.readRemote(f) }, {}, { filter: "all" }));
  const everyone = Object.values(out.groups).flat().map((p) => p.pubkey);
  assert.ok(!everyone.includes(AGENT1) && !everyone.includes(AGENT2));
  assert.equal(out.counts.people, 4);
  assert.equal(out.counts.noReport, 2);
  assert.equal(out.counts.agentsExcluded, 2);
  assert.match(out.summary, /2 agents excluded/);
});

test("CLI (hub/report.mjs): hidden identities are excluded from text and JSON", async () => {
  const secret = new Uint8Array(32).fill(9); // throwaway test key
  const me = getPublicKey(secret);
  const events = [...base(), rosterEv([[OLGA, "owner"], [ADAM, "admin"], [MIA], [PAT], [AGENT1], [AGENT2], [me]]), listEv(OLGA, { v: 1, pubkeys: [AGENT1] })];
  // The newest roster wins: make the one with `me` newer.
  events[events.length - 2].created_at += 10;
  const fetchImpl = async (url, init = {}) => {
    if (url === "https://relay.example.test/") return new Response(JSON.stringify({ self: RELAY }), { status: 200 });
    return new Response(JSON.stringify(match(events, JSON.parse(init.body))), { status: 200 });
  };
  const run = async (argv) => {
    let out = "";
    const code = await main(argv, { BUZZ_RELAY_URL: "wss://relay.example.test", BUZZ_PRIVATE_KEY: bytesToHex(secret) }, { fetchImpl, stdout: { write: (s) => { out += s; } }, stderr: { write: () => {} }, now: () => NOW });
    return { code, out };
  };
  const text = await run([]);
  assert.equal(text.code, 0);
  assert.doesNotMatch(text.out, /agent-one/);
  assert.match(text.out, /agent-two/);
  assert.match(text.out, /1 agent excluded/);
  const json = JSON.parse((await run(["--json"])).out);
  assert.equal(json.counts.agentsExcluded, 1);
  assert.ok(!Object.values(json.groups).flat().some((p) => p.pubkey === AGENT1));
});
