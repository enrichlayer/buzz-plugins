import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AGENT_PROFILE_KIND, ARCHIVED_KIND, CATALOG, CHANNEL_MEMBERS_KIND, MANAGED_AGENT_KIND, PROFILE_KIND, ROSTER_KIND,
  STATUS_D, STATUS_KIND, TEAM_TOOL_NAME, apply, buildStatusPayload, buildTeamRows, classifyInstallSource, sameRepository, detectBots,
  formatTeamReport, groupTeam, hasOwnerAttestation, latestReports, loadTeam, parsePluginEntry, parseProfiles,
  parseStatusEvent, pluginUpdateState, registerHubAgentTools, reportRowState, repositoryKey, teamStatusLine,
  REPORT_VERSION, OLD_HUB_HINT, VERSION, LATEST_VERSIONS, LEGACY_VERSIONS, compareVersions, latestVersionOf, noteHubVersion, isOldHub, teamStatusModel, personDetails, pluginMark, personStatus, statusTitle, statusCounts, statusLine, PLUGIN_MARKS, ALL_SET_DETAIL,
} from "../plugin.js";

const H = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-03T12:00:00Z");
const pk = (n) => n.toString(16).padStart(64, "0");
const RELAY = "f".repeat(64);
const SIG = "ab".repeat(64);
const catalog = [{ id: "enrichlayer.setup", name: "Setup" }, { id: "enrichlayer.linear", name: "Linear" }];
const current = { state: "installed", revision: "ab".repeat(6), update: "current" };
const allCurrent = { "enrichlayer.setup": current, "enrichlayer.linear": current };
let seq = 0;
const ev = (pubkey, kind, { tags = [], content = "", at = NOW - H } = {}) =>
  ({ id: (++seq).toString(16).padStart(64, "0"), pubkey, kind, created_at: Math.floor(at / 1000), tags, content });
const report = (pubkey, plugins = allCurrent, opts = {}) =>
  ev(pubkey, STATUS_KIND, { ...opts, tags: [["d", STATUS_D], ...(opts.tags ?? [])], content: JSON.stringify({ v: 2, plugins, catalog: Object.keys(plugins), updatedAt: "x" }) });
const profileEv = (pubkey, body, tags = []) => ev(pubkey, PROFILE_KIND, { content: JSON.stringify(body), tags });
const rosterEv = (members) => ev(RELAY, ROSTER_KIND, { tags: [["-"], ...members.map(([k, role = "member"]) => ["member", k, role])] });

/** A fake relay session: answers each filter by kind, records the filters it was asked. */
function fakeSession(events, { relayAuthor = RELAY, fail = () => false } = {}) {
  const asked = [];
  return {
    asked,
    relayAuthor,
    async readRemote(filters) {
      asked.push(filters);
      if (fail(filters)) throw new Error("restricted");
      return events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) &&
        (!f.authors || f.authors.includes(e.pubkey)) &&
        (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1])))));
    },
  };
}

// One person (Ana) plus the identity under test. Ana always stays; the bot is dropped from rows and counts.
async function expectBot(botEvents, { role = "member", extra = [] } = {}) {
  const [ana, bot] = [pk(1), pk(2)];
  const events = [rosterEv([[ana], [bot, role], ...extra]), profileEv(ana, { name: "Ana" }), report(ana), ...botEvents];
  const team = await loadTeam(fakeSession(events), catalog, NOW);
  assert.deepEqual(team.rows.map((r) => r.pubkey), [ana], "only the person is listed");
  assert.equal(team.counts.bots, 1);
  assert.equal(team.counts.noReport, 0, "a bot without a report is not counted as no report");
  const g = groupTeam(team, { now: NOW });
  assert.equal(g.counts.people, 1);
  assert.match(g.summary, /1 bot excluded/);
  return team;
}

test("bot signal: profile flags is_agent, isAgent and NIP-24 bot", async () => {
  for (const body of [{ name: "B", is_agent: true }, { name: "B", isAgent: true }, { name: "B", bot: true }]) {
    const team = await expectBot([profileEv(pk(2), body)]);
    assert.deepEqual(team.botSignals[pk(2)], ["profile-flag"]);
  }
  // is_agent false or a string is not a flag.
  const p = parseProfiles([profileEv(pk(3), { name: "C", is_agent: "true", bot: false })]);
  assert.deepEqual(p.get(pk(3)), { name: "C" });
});

test("bot signal: Buzz's own profile projection isAgent", async () => {
  const [ana, bot] = [pk(1), pk(2)];
  const session = fakeSession([rosterEv([[ana], [bot]]), report(ana)]);
  session.profiles = { snapshot: () => new Map([[ana, { name: "Ana" }], [bot, { name: "Bot", isAgent: true }]]) };
  const team = await loadTeam(session, catalog, NOW);
  assert.deepEqual(team.rows.map((r) => r.name), ["Ana"]);
  assert.equal(team.counts.bots, 1);
});

test("bot signal: NIP-OA owner attestation on a profile or on a status report", async () => {
  const auth = ["auth", pk(9), "kind=1", SIG];
  let team = await expectBot([profileEv(pk(2), { name: "B" }, [auth])]);
  assert.ok(team.botSignals[pk(2)].includes("owner-attestation"));
  team = await expectBot([report(pk(2), allCurrent, { tags: [auth] })]);
  assert.deepEqual(team.botSignals[pk(2)], ["owner-attestation"]);
  // Malformed tags are not attestations: wrong length, bad sig, owner is the signer, owner not hex.
  for (const bad of [["auth", pk(9), SIG], ["auth", pk(9), "", "zz"], ["auth", pk(2), "", SIG], ["auth", "x", "", SIG]]) {
    assert.equal(hasOwnerAttestation({ pubkey: pk(2), tags: [bad] }), false, JSON.stringify(bad));
  }
  assert.equal(hasOwnerAttestation({ pubkey: pk(2), tags: [auth] }), true);
});

test("bot signal: kind 10100 agent profile authored by the identity", async () => {
  const team = await expectBot([ev(pk(2), AGENT_PROFILE_KIND, { content: "{}" })]);
  assert.deepEqual(team.botSignals[pk(2)], ["agent-profile"]);
});

test("bot signal: kind 30177 managed-agent record by a member; ignored from a non-member", async () => {
  const team = await expectBot([ev(pk(1), MANAGED_AGENT_KIND, { tags: [["d", pk(2)]], content: "{}" })]);
  assert.deepEqual(team.botSignals[pk(2)], ["managed-agent"]);
  const bots = detectBots({ pubkeys: [pk(2)], roster: [{ pubkey: pk(2) }], events: [ev(pk(7), MANAGED_AGENT_KIND, { tags: [["d", pk(2)]] })] });
  assert.equal(bots.size, 0, "an outsider cannot hide a person");
  const self = detectBots({ pubkeys: [pk(2)], roster: [{ pubkey: pk(2) }], events: [ev(pk(2), MANAGED_AGENT_KIND, { tags: [["d", pk(2)]] })] });
  assert.equal(self.size, 0, "a record about oneself is not a managed agent");
});

test("bot signal: relay-signed channel member role bot (39002) and NIP-43 roster role", async () => {
  let team = await expectBot([ev(RELAY, CHANNEL_MEMBERS_KIND, { tags: [["d", "chan"], ["p", pk(1), "", "member"], ["p", pk(2), "", "bot"]] })]);
  assert.deepEqual(team.botSignals[pk(2)], ["member-role"]);
  const forged = detectBots({ pubkeys: [pk(2)], authorities: [RELAY], events: [ev(pk(7), CHANNEL_MEMBERS_KIND, { tags: [["p", pk(2), "", "bot"]] })] });
  assert.equal(forged.size, 0, "a list not signed by the relay is ignored");
  team = await expectBot([], { role: "bot" });
  assert.deepEqual(team.botSignals[pk(2)], ["member-role"]);
});

test("loadTeam reads every bot signal with kind-named filters and tolerates a failed signal read", async () => {
  const [ana, ben] = [pk(1), pk(2)];
  const session = fakeSession([rosterEv([[ana], [ben]]), profileEv(ana, { name: "Ana" }), report(ana)]);
  await loadTeam(session, catalog, NOW);
  const flat = session.asked.flat();
  assert.ok(flat.every((f) => Array.isArray(f.kinds) && f.kinds.length), "every filter names its kinds");
  for (const kind of [STATUS_KIND, ROSTER_KIND, ARCHIVED_KIND, PROFILE_KIND, AGENT_PROFILE_KIND, MANAGED_AGENT_KIND, CHANNEL_MEMBERS_KIND]) {
    assert.ok(flat.some((f) => f.kinds.includes(kind)), `reads kind ${kind}`);
  }
  assert.deepEqual(flat.find((f) => f.kinds.includes(MANAGED_AGENT_KIND))["#d"].sort(), [ana, ben]);
  assert.deepEqual(flat.find((f) => f.kinds.includes(CHANNEL_MEMBERS_KIND)).authors, [RELAY]);
  const partial = await loadTeam(fakeSession([rosterEv([[ana]]), report(ana)], { fail: (f) => f[0].kinds.includes(PROFILE_KIND) }), catalog, NOW);
  assert.match(partial.botNote, /bot checks could not be read/);
  assert.match(groupTeam(partial, { now: NOW }).notes.join(" "), /bot checks/);
});

test("no profile at all: kept and labelled; a profile without a name is not 'no profile'", async () => {
  const [ana, ghost, nameless] = [pk(1), pk(2), pk(3)];
  const team = await loadTeam(fakeSession([rosterEv([[ana], [ghost], [nameless]]), profileEv(ana, { name: "Ana" }), profileEv(nameless, { about: "x" }), report(ana)]), catalog, NOW);
  const by = Object.fromEntries(team.rows.map((r) => [r.pubkey, r]));
  assert.equal(by[ghost].noProfile, true);
  assert.equal(by[ghost].name, `${ghost.slice(0, 8)}…`);
  assert.equal(by[nameless].noProfile, undefined);
  assert.equal(team.counts.noProfile, 1);
  const g = groupTeam(team, { now: NOW });
  const person = g.groups.noReport.find((p) => p.pubkey === ghost);
  assert.equal(person.noProfile, true);
  assert.match(person.note, /no profile/);
  assert.match(formatTeamReport(g), /no profile: check this is a person/);
});

test("install source shapes: main, repository default, tag, branch, other repository, kind only", () => {
  const repo = "https://github.com/enrichlayer/buzz-plugins.git";
  assert.equal(classifyInstallSource({ repository: repo, reference: "main", path: "setup" }), "main");
  assert.equal(classifyInstallSource({ repository: "https://github.com/enrichlayer/buzz-plugins", reference: "", path: "hub", commit: "8516a8f".padEnd(40, "0") }), "main",
    "empty reference follows the repository default branch; the commit is the installed revision");
  assert.equal(classifyInstallSource({ repository: "https://github.com/enrichlayer/buzz-plugins", reference: "v1.0.0", commit: "b1440c9".padEnd(40, "0") }), "pinned");
  assert.equal(classifyInstallSource({ repository: repo, reference: "some-branch" }), "pinned");
  assert.equal(classifyInstallSource({ repository: "https://github.com/someone/fork.git", reference: "main" }), "pinned");
  // Buzz's same_repository (managed.rs): another scheme, user or path case is another source the policy never moves.
  assert.equal(classifyInstallSource({ repository: "git@github.com:enrichlayer/buzz-plugins.git", reference: "main" }), "pinned");
  assert.equal(classifyInstallSource({ repository: "ssh://git@github.com/enrichlayer/buzz-plugins/", reference: "refs/heads/main" }), "pinned");
  assert.equal(classifyInstallSource({ repository: "https://github.com/EnrichLayer/buzz-plugins", reference: "main" }), "pinned", "the path is case-sensitive");
  assert.equal(classifyInstallSource({ repository: "https://GitHub.com/enrichlayer/buzz-plugins.git/", reference: "main" }), "main", "host case, trailing / and .git do not count");
  assert.ok(sameRepository("ssh://git@GitHub.com/a/b.git", "ssh://git@github.com/a/b/"));
  assert.ok(!sameRepository("ssh://git@github.com/a/b", "ssh://github.com/a/b"), "the user counts");
  assert.ok(!sameRepository("https://github.com:8443/a/b", "https://github.com/a/b"), "the port counts");
  assert.ok(sameRepository("https://github.com:443/a/b", "https://github.com/a/b"), "a default port is no port");
  assert.ok(sameRepository("git@github.com:a/b", "git@github.com:a/b") && !sameRepository("git@github.com:a/b", "git@github.com:a/b.git"), "not a URL: only itself");
  for (const s of ["git", undefined, null, {}, { repository: "not a url", reference: "main" }]) assert.equal(classifyInstallSource(s), "unknown", JSON.stringify(s));
  assert.equal(repositoryKey("https://www.github.com/enrichlayer/buzz-plugins.git/"), "github.com/enrichlayer/buzz-plugins");
});

test("update verdict uses the source: pinned never current; unknown source (host hides the reference) can be current", () => {
  const id = "enrichlayer.setup";
  const rev = "1".repeat(64);
  const fresh = { status: "fresh", checkedAt: NOW - 60_000, candidates: [], errors: [] };
  const base = { id, status: "installed", source: "git", revision: rev, snapshot: fresh, now: NOW };
  assert.deepEqual(pluginUpdateState({ ...base, origin: "pinned" }), { revision: rev, update: "pinned" });
  assert.deepEqual(pluginUpdateState({ ...base, origin: "unknown" }), { revision: rev, update: "current", checkedAt: NOW - 60_000 });
  assert.equal(pluginUpdateState({ ...base }).update, "current", "origin defaults to unknown");
  assert.equal(pluginUpdateState({ ...base, origin: "main" }).update, "current");
  const cand = { token: "t", id, installedRevision: rev, candidateRevision: "2".repeat(64) };
  assert.equal(pluginUpdateState({ ...base, origin: "pinned", snapshot: { ...fresh, candidates: [cand] } }).update, "available", "a known update wins");
  const previous = { revision: rev, update: "current", at: NOW - H };
  assert.equal(pluginUpdateState({ ...base, origin: "unknown", snapshot: { ...fresh, status: "stale" }, previous }).update, "current", "a recent current verdict holds");
  assert.equal(pluginUpdateState({ ...base, origin: "pinned", snapshot: { ...fresh, status: "stale" }, previous }).update, "pinned");
});

test("pinned travels through the report: payload, parse, row state, groups", () => {
  const payload = buildStatusPayload({ "enrichlayer.setup": "installed" }, ["enrichlayer.setup"], NOW, { "enrichlayer.setup": { update: "pinned", revision: "c".repeat(64) } });
  assert.deepEqual(payload.plugins["enrichlayer.setup"], { state: "installed", revision: "cccccccccccc", update: "pinned" });
  assert.deepEqual(parsePluginEntry({ state: "installed", update: "pinned" }, 2), { state: "installed", update: "pinned" });
  const parsed = parseStatusEvent(report(pk(1), { "enrichlayer.setup": { state: "installed", update: "pinned" }, "enrichlayer.linear": current }));
  assert.equal(parsed.plugins["enrichlayer.setup"].update, "pinned");
  const row = reportRowState(parsed, catalog.map((c) => c.id), new Map(catalog.map((c) => [c.id, c.name])));
  assert.deepEqual([row.state, row.pinned], ["outdated", ["Setup"]]);
  const team = buildTeamRows({ roster: [{ pubkey: pk(1) }], reports: new Map([[pk(1), parsed]]), catalog, profile: () => ({ name: "Ana" }), now: NOW });
  assert.equal(team.counts.outdated, 1);
  assert.match(teamStatusLine(team.rows[0]), /Pinned to an old version: Setup/);
  const g = groupTeam(team, { now: NOW });
  assert.deepEqual(g.groups.outOfDate[0].plugins, ["Setup (old version)"]);
  assert.equal(g.counts.needsAction, 1);
});

function mixedTeam() {
  const [ana, ben, cat, dan, eve] = [1, 2, 3, 4, 5].map(pk);
  const outdated = { state: "installed", revision: "cd".repeat(6), update: "available" };
  const reports = latestReports([
    report(ana, allCurrent, { at: NOW - 2 * H }),
    report(ben, { "enrichlayer.setup": { state: "not-installed" }, "enrichlayer.linear": outdated }),
    report(cat, { "enrichlayer.setup": { state: "installed", update: "unknown" }, "enrichlayer.linear": current }),
    report(eve, allCurrent, { at: NOW - 9 * 24 * H }),
  ]);
  const names = { [ana]: "Ana", [ben]: "Ben", [cat]: "Cat", [dan]: "Dan", [eve]: "Eve" };
  return buildTeamRows({ roster: [ana, ben, cat, dan, eve].map((pubkey) => ({ pubkey, role: pubkey === ana ? "owner" : "member" })), reports, catalog, profile: (k) => ({ name: names[k] }), now: NOW });
}

test("groupTeam: grouped people, one person in two groups, needs-action filter, summary", () => {
  const g = groupTeam(mixedTeam(), { now: NOW });
  const names = (k) => g.groups[k].map((p) => p.name);
  assert.deepEqual(names("noReport"), ["Dan"]);
  assert.deepEqual(names("missing"), ["Ben"]);
  assert.deepEqual(names("outOfDate"), ["Ben"], "missing and out of date at once");
  assert.deepEqual(names("couldNotCheck"), ["Cat"]);
  assert.deepEqual(names("allSet"), ["Ana", "Eve"]);
  assert.deepEqual(g.counts, { people: 5, allSet: 2, needsAction: 3, noReport: 1, oldHub: 0, missing: 1, outOfDate: 1, remove: 0, couldNotCheck: 1, botsExcluded: 0, agentsExcluded: 0, archivedExcluded: 0, noProfile: 0 });
  assert.equal(g.summary, "3 of 5 people need action: 1 no report, 1 missing, 1 out of date, 1 could not check; 2 all set. 0 bots excluded.");
  const ana = g.groups.allSet[0];
  assert.deepEqual([ana.role, ana.reportAge, ana.shortPubkey], ["owner", "2 h ago", `${pk(1).slice(0, 8)}…${pk(1).slice(-4)}`]);
  assert.equal(g.groups.allSet[1].stale, true);
  assert.equal(g.groups.noReport[0].reportedAt, null);
  const n = groupTeam(mixedTeam(), { now: NOW, filter: "needs-action" });
  assert.deepEqual(n.groups.allSet, []);
  assert.equal(n.counts.allSet, 2);
  const text = formatTeamReport(g);
  for (const title of ["No report (EL Hub not installed or never opened) (1)", "Missing (1)", "Out of date (1)", "Could not check / update unknown (1)", "All set (2)"]) assert.ok(text.includes(title), title);
  assert.match(text, /Ben \(00000000…0002\) · Out of date: Linear · Not installed: Setup · reported 1 h ago/);
  assert.match(text, /Dan .* never reported/);
  const noRoster = groupTeam({ ...mixedTeam(), rosterAvailable: false, rosterNote: "restricted" }, { now: NOW });
  assert.match(noRoster.notes[0], /member list could not be read \(restricted\)/);
});

// ---- Agent tool (uses the real catalog) ----
const fullCurrent = Object.fromEntries(CATALOG.map((c) => [c.id, current]));

function toolClient(events, extra = {}) {
  const session = fakeSession(events);
  const calls = [];
  return { calls, client: { relayAuthor: RELAY, query: async (filters, opts) => { calls.push(opts); return session.readRemote(filters); }, ...extra } };
}
function registeredTool() {
  let tool;
  assert.equal(registerHubAgentTools({ addTool: (t) => { tool = t; } }), true);
  return tool;
}

test("hub_get_team_status registers with a Buzz-valid name, description and schema", () => {
  const tool = registeredTool();
  assert.equal(tool.name, TEAM_TOOL_NAME);
  assert.match(tool.name, /^[a-z][a-z0-9_]{0,63}$/);
  assert.match(tool.description, /installed/);
  assert.match(tool.description, /out of date/);
  assert.match(tool.description, /bots and agents are excluded/);
  assert.equal(tool.inputSchema.type, "object");
  assert.deepEqual(tool.inputSchema.properties.filter.enum, ["needs-action", "all"]);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(tool.inputSchema)));
  assert.equal(registerHubAgentTools(undefined), false);
  assert.equal(registerHubAgentTools({}), false);
});

test("hub_get_team_status returns the CLI's grouped JSON; reads only; people only", async () => {
  const [ana, ben, bot] = [pk(1), pk(2), pk(3)];
  const events = [rosterEv([[ana], [ben], [bot]]), profileEv(ana, { name: "Ana" }), profileEv(ben, { name: "Ben" }), profileEv(bot, { name: "Bot", is_agent: true }), report(ana, fullCurrent)];
  const { client, calls } = toolClient(events, { signal: AbortSignal.timeout(5000) });
  const tool = registeredTool();
  const out = JSON.parse(await tool.call(client, {}, {}));
  assert.equal(out.filter, "needs-action");
  assert.deepEqual(out.groups.noReport.map((p) => p.name), ["Ben"]);
  assert.deepEqual(out.groups.allSet, []);
  assert.equal(out.counts.allSet, 1);
  assert.equal(out.counts.botsExcluded, 1);
  assert.match(out.summary, /^1 of 2 people need action/);
  assert.ok(calls.every((o) => o?.signal), "the agent's cancellation signal is passed to reads");
  assert.deepEqual(Object.keys(client).sort(), ["query", "relayAuthor", "signal"], "nothing to publish with");
  const all = JSON.parse(await tool.call(client, {}, { filter: "all" }));
  assert.deepEqual(all.groups.allSet.map((p) => p.name), ["Ana"]);
  await assert.rejects(tool.call(client, {}, { filter: "everyone" }), /EL Hub: filter must be "needs-action" or "all"\./);
});

test("hub_get_team_status degrades with clear errors", async () => {
  const tool = registeredTool();
  const ana = pk(1);
  // Reports unreadable: a tool error naming the cause.
  await assert.rejects(tool.call({ relayAuthor: RELAY, query: async () => { throw new Error("offline"); } }, {}, {}), /EL Hub: Could not read status reports: offline/);
  await assert.rejects(tool.call({}, {}, {}), /EL Hub: This agent cannot read the community\./);
  // Roster unreadable: reporters only, with a note.
  const { client } = toolClient([report(ana, fullCurrent), profileEv(ana, { name: "Ana" })]);
  const failing = { ...client, query: (f, o) => (f[0].kinds.includes(ROSTER_KIND) ? Promise.reject(new Error("restricted")) : client.query(f, o)) };
  const out = JSON.parse(await tool.call(failing, {}, { filter: "all" }));
  assert.equal(out.rosterAvailable, false);
  assert.match(out.notes[0], /restricted/);
  // The relay key from signingAuthority, or from relayAuthorLookup.
  for (const extra of [{ relayAuthor: undefined, signingAuthority: RELAY }, { relayAuthor: undefined, relayAuthorLookup: async () => RELAY }]) {
    const { client: c } = toolClient([rosterEv([[ana]]), report(ana, fullCurrent), profileEv(ana, { name: "Ana" })], extra);
    const res = JSON.parse(await tool.call(c, {}, { filter: "all" }));
    assert.equal(res.rosterAvailable, true);
    assert.equal(res.counts.allSet, 1);
  }
  const { client: lost } = toolClient([report(ana, fullCurrent)], { relayAuthor: undefined, relayAuthorLookup: async () => { throw new Error("no key"); } });
  const res = JSON.parse(await tool.call(lost, {}, {}));
  assert.match(res.notes[0], /no key/);
});

test("apply registers hub_get_team_status when Buzz offers agent tools, and starts without them", () => {
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  const run = (services) => {
    const cleanups = [];
    apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
    cleanups.forEach((c) => c?.());
  };
  const added = [];
  run({ agents: { addTool: (t) => added.push(t.name) } });
  assert.deepEqual(added, [TEAM_TOOL_NAME]);
  assert.doesNotThrow(() => run({}));
  assert.doesNotThrow(() => run({ agents: { addTool: () => { throw new Error("Another plugin adds agent tool hub_get_team_status"); } } }));
  assert.ok(CATALOG.length > 0);
});

test("required vs optional: only required plugins decide Installed, missing and the groups; optional is reported apart", () => {
  const cat = [
    { id: "enrichlayer.linear", name: "Linear", required: true },
    { id: "enrichlayer.deck", name: "Operator", required: false },
    { id: "enrichlayer.provision", name: "Provision", required: false },
  ];
  const off = { state: "not-installed" };
  const reports = latestReports([
    report(pk(1), { "enrichlayer.linear": current, "enrichlayer.deck": off, "enrichlayer.provision": off }),
    report(pk(2), { "enrichlayer.linear": off, "enrichlayer.deck": current, "enrichlayer.provision": { ...current, update: "available" } }),
  ]);
  const team = buildTeamRows({ roster: [{ pubkey: pk(1) }, { pubkey: pk(2) }, { pubkey: pk(3) }], reports, catalog: cat, now: NOW });
  const byKey = Object.fromEntries(team.rows.map((r) => [r.pubkey, r]));
  assert.equal(byKey[pk(1)].state, "all-set", "optional plugins missing still all set");
  assert.deepEqual(byKey[pk(1)].optional.missing, ["Operator", "Provision"]);
  assert.deepEqual(byKey[pk(2)].missing, ["Linear"]);
  assert.deepEqual(byKey[pk(2)].optional, { installed: ["Operator", "Provision"], missing: [], outdated: ["Provision"], unclear: [] });
  assert.deepEqual(team.optionalPlugins, ["Operator", "Provision"]);
  const grouped = groupTeam(team, { now: NOW });
  assert.deepEqual(grouped.groups.allSet.map((p) => p.pubkey), [pk(1)]);
  assert.deepEqual(grouped.groups.allSet[0].optional, { missing: ["Operator", "Provision"] });
  assert.deepEqual(grouped.groups.missing.map((p) => [p.pubkey, p.plugins]), [[pk(2), ["Linear"]]]);
  assert.deepEqual(grouped.optional, [
    { name: "Operator", installed: 1, notInstalled: 1, outOfDate: 0, couldNotCheck: 0 },
    { name: "Provision", installed: 1, notInstalled: 1, outOfDate: 1, couldNotCheck: 0 },
  ]);
  assert.match(formatTeamReport(grouped), /Optional plugins \(not counted above; people with a report\)\n {2}- Operator: 1 installed, 1 not installed\n {2}- Provision: 1 installed, 1 not installed, 1 out of date/);
  // Entries without a required flag stay required (older callers).
  assert.deepEqual(reportRowState({ plugins: { a: off } }, ["a"]).missing, ["a"]);
});

test("only Grafana Alerts and Enrich Layer are optional", () => {
  // A report from an EL Hub that did not list itself: EL Hub counts as not reported and lowers nothing.
  const { "enrichlayer.hub": _, ...withoutHub } = fullCurrent;
  const older = buildTeamRows({ roster: [{ pubkey: pk(1) }], reports: latestReports([report(pk(1), withoutHub)]), catalog: CATALOG, now: NOW });
  assert.equal(older.rows[0].status, "up-to-date");
  assert.equal(older.rows[0].state, "all-set");
  assert.equal(older.rows[0].marks["enrichlayer.hub"], "no-data");
  assert.equal(personDetails(older.rows[0], older.columns)[0].text, ALL_SET_DETAIL);
  // A report that lists EL Hub with an update waiting shows it like any team plugin.
  const newer = buildTeamRows({ roster: [{ pubkey: pk(1) }], reports: latestReports([report(pk(1), { ...fullCurrent, "enrichlayer.hub": { state: "installed", update: "available" } })]), catalog: CATALOG, now: NOW });
  assert.equal(newer.rows[0].status, "partial");
  assert.deepEqual(newer.rows[0].outdated, ["EL Hub"]);
  assert.deepEqual(CATALOG.filter((c) => !c.required).map((c) => c.name), ["Grafana Alerts", "Enrich Layer"]);
  // The published status payload still lists every catalog plugin, required or not.
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  assert.deepEqual(Object.keys(buildStatusPayload(statuses, CATALOG.map((c) => c.id), NOW).plugins).sort(), CATALOG.map((c) => c.id).sort());
});

// ---- Old EL Hub: a report older than REPORT_VERSION means the person is not set up ----
const v1report = (pubkey, plugins) => ev(pubkey, STATUS_KIND, { tags: [["d", STATUS_D]], content: JSON.stringify({ v: 1, plugins, catalog: Object.keys(plugins) }) });
const v1all = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));

test("old EL Hub: a v1 report is classified old-hub, keeps what it lists, and is not installed", () => {
  assert.equal(REPORT_VERSION, 2);
  assert.equal(buildStatusPayload({}, [], NOW).v, REPORT_VERSION);
  const parsed = parseStatusEvent(v1report(pk(1), v1all));
  assert.equal(isOldHub(parsed), true);
  assert.equal(isOldHub(parseStatusEvent(report(pk(2), fullCurrent))), false);
  assert.equal(isOldHub(undefined), false);
  const team = buildTeamRows({ roster: [{ pubkey: pk(1) }, { pubkey: pk(2) }, { pubkey: pk(3) }], reports: latestReports([v1report(pk(1), v1all), report(pk(2), fullCurrent)]), catalog: CATALOG, now: NOW });
  const old = team.rows.find((r) => r.pubkey === pk(1));
  assert.equal(old.state, "old-hub");
  assert.equal(old.missing.length, 0, "the v1 lists still fill the row");
  assert.equal(team.counts.oldHub, 1);
  assert.equal(team.counts.upToDate, 1);
  assert.deepEqual(team.rows.map((r) => r.state), ["old-hub", "no-report", "all-set"], "old EL Hub sorts first");
  assert.equal(old.status, "old-hub");
  assert.equal(OLD_HUB_HINT, "On an old EL Hub. Add the current one from https://github.com/enrichlayer/buzz-plugins.git (main, folder hub); delete the old one first only if Buzz says EL Hub is already installed.");
  assert.match(teamStatusLine(old), /^Old EL Hub: On an old EL Hub\. Add the current one/);
});

test("old EL Hub on all three surfaces: in-app Team status, hub_get_team_status JSON and the CLI text", async () => {
  const [ana, ben] = [pk(1), pk(2)];
  const events = [rosterEv([[ana], [ben]]), profileEv(ana, { name: "Ana" }), profileEv(ben, { name: "Ben" }), report(ana, fullCurrent), v1report(ben, v1all)];
  // In-app: Ben is "Old EL Hub" (not installed), sorted with the Not installed group, and not counted.
  const team = await loadTeam(fakeSession(events), CATALOG, NOW);
  const model = teamStatusModel(team, ana);
  assert.equal(model.summary, "1 up to date · 0 partially · 0 not up to date · 0 not installed · 1 old EL Hub");
  assert.deepEqual(model.rows.map((r) => [r.name, r.chip.label, r.chip.tone]), [["Ben", "Old EL Hub", "danger"], ["Ana", "Up to date", "success"]]);
  assert.equal(model.rows[0].chip.title, OLD_HUB_HINT);
  assert.ok(Object.values(model.rows[0].marks).every((m) => m === "unknown"), "cells still show what the v1 report has");
  // Agent tool: a separate oldHub group, counted as needing action.
  const { client } = toolClient(events);
  const out = JSON.parse(await registeredTool().call(client, {}, {}));
  assert.deepEqual(out.groups.oldHub.map((p) => [p.name, p.note]), [["Ben", OLD_HUB_HINT]]);
  assert.deepEqual(out.groups.couldNotCheck, [], "not also listed as update status unknown");
  assert.equal(out.counts.oldHub, 1);
  assert.equal(out.counts.needsAction, 1);
  assert.match(out.summary, /^1 of 2 people need action: 0 no report, 1 old EL Hub, /);
  // CLI text (hub/report.mjs prints formatTeamReport(groupTeam(...))).
  assert.match(formatTeamReport(groupTeam(team, { now: NOW })), /\nOld EL Hub \(add the current one from main\) \(1\)\n {2}- Ben \(00000000…0002\) · On an old EL Hub\. To fix: in Settings → Plugins → Manage plugins → Add, use https:\/\/github\.com\/enrichlayer\/buzz-plugins\.git on main, folder hub, and approve Buzz's review\. Only if Buzz says EL Hub is already installed: Settings → Plugins → EL Hub → ⋯ → Delete, then add it again the same way\. · Installed: /);
});

// ---- Team status: per-plugin states, the overall status and the Details lines, shared by all three surfaces ----
const M = [
  { id: "r.a", name: "A", required: true }, { id: "r.b", name: "B", required: true },
  { id: "o.x", name: "X", required: false },
];
const st = (plugins, v = 2) => personStatus({ version: v, plugins }, M);
const cur = { state: "installed", update: "current" };
const unk = { state: "installed", update: "unknown" };
const upd = { state: "installed", update: "available" };
const pin = { state: "installed", update: "pinned" };
const off = { state: "not-installed" };

test("status: the per-plugin state from a report", () => {
  assert.equal(pluginMark(cur), "up-to-date");
  assert.equal(pluginMark(upd), "update-available");
  assert.equal(pluginMark(pin), "pinned");
  assert.equal(pluginMark(unk), "unknown");
  assert.equal(pluginMark({ state: "installed" }), "unknown", "no update field (v1) is unknown");
  assert.equal(pluginMark(off), "not-installed");
  assert.equal(pluginMark(undefined), "no-data", "not in the report");
  assert.equal(pluginMark({ state: "unknown" }), "no-data");
  assert.equal(pluginMark(cur, false), "no-data", "never reported");
  assert.deepEqual(Object.keys(PLUGIN_MARKS), ["up-to-date", "update-available", "pinned", "unknown", "not-installed", "no-data"]);
});

test("status: the overall status from required plugins only", () => {
  assert.equal(st({ "r.a": cur, "r.b": cur, "o.x": off }).status, "up-to-date", "optional missing does not matter");
  assert.equal(st({ "r.a": cur, "r.b": unk, "o.x": upd }).status, "up-to-date", "unknown does not downgrade; optional update does not matter");
  const partial = st({ "r.a": cur, "r.b": upd });
  assert.equal(partial.status, "partial");
  assert.deepEqual(partial.issues, { missing: [], outOfDate: ["B"], pinned: [], couldNotCheck: [] });
  assert.equal(statusTitle("partial", partial.issues), "Update available: B");
  assert.equal(st({ "r.a": unk, "r.b": off }).status, "partial");
  assert.equal(st({ "r.a": cur }).status, "partial", "a required plugin missing from the report");
  assert.equal(statusTitle("partial", st({ "r.a": cur }).issues), "Not reported: B");
  assert.equal(st({ "r.a": pin, "r.b": off, "o.x": cur }).status, "not-up-to-date", "nothing required installed and current");
  assert.equal(statusTitle("not-up-to-date", st({ "r.a": pin, "r.b": off }).issues), "Missing: B · Pinned to an old version: A");
  assert.equal(personStatus(undefined, M).status, "not-installed");
  assert.deepEqual(personStatus(undefined, M).marks, { "r.a": "no-data", "r.b": "no-data", "o.x": "no-data" });
  const v1 = st({ "r.a": { state: "installed" }, "r.b": { state: "installed" } }, 1);
  assert.equal(v1.status, "old-hub", "a v1 report is an old EL Hub, even with everything installed");
  assert.deepEqual(v1.marks, { "r.a": "unknown", "r.b": "unknown", "o.x": "no-data" }, "cells show what the v1 report has");
  assert.equal(statusTitle("old-hub"), OLD_HUB_HINT);
  assert.match(statusTitle("not-installed"), /No report/);
});

test("status: sort order, header line and the same status and details in the agent/CLI JSON", () => {
  const people = { [pk(1)]: "Zed", [pk(2)]: "Amy", [pk(3)]: "Bo", [pk(4)]: "Cy", [pk(5)]: "Di", [pk(6)]: "Ed" };
  const cat = M.map((c) => ({ ...c, id: c.id === "r.a" ? "enrichlayer.setup" : c.id === "r.b" ? "enrichlayer.linear" : "enrichlayer.deck" }));
  const p = (a, b, x = off) => ({ "enrichlayer.setup": a, "enrichlayer.linear": b, "enrichlayer.deck": x });
  const reports = latestReports([
    report(pk(1), p(cur, cur)), report(pk(2), p(cur, cur, cur)), report(pk(3), p(cur, off)), report(pk(4), p(off, off)),
    ev(pk(5), STATUS_KIND, { tags: [["d", STATUS_D]], content: JSON.stringify({ v: 1, plugins: { "enrichlayer.setup": "installed" } }) }),
  ]);
  const team = buildTeamRows({ roster: Object.keys(people).map((pubkey) => ({ pubkey })), reports, catalog: cat, profile: (k) => ({ name: people[k] }), now: NOW });
  const model = teamStatusModel(team, pk(1));
  assert.deepEqual(model.rows.map((r) => [r.name, r.status]), [
    ["Ed", "not-installed"], ["Di", "old-hub"], ["Cy", "not-up-to-date"], ["Bo", "partial"], ["Amy", "up-to-date"], ["Zed", "up-to-date"],
  ]);
  assert.deepEqual(team.columns.map((c) => [c.name, c.required]), [["A", true], ["B", true], ["X", false]], "required first, then optional");
  assert.deepEqual(statusCounts(model.rows), { upToDate: 2, updating: 0, partial: 1, notUpToDate: 1, notInstalled: 1, oldHub: 1, unsupportedBuzz: 0 });
  assert.equal(model.summary, "2 up to date · 1 partially · 1 not up to date · 1 not installed · 1 old EL Hub");
  assert.equal(statusLine({ upToDate: 1, partial: 0, notUpToDate: 0, notInstalled: 2, oldHub: 0 }), "1 up to date · 0 partially · 0 not up to date · 2 not installed");
  const grouped = groupTeam(team, { now: NOW });
  assert.deepEqual(grouped.statusCounts, statusCounts(model.rows));
  const bo = grouped.groups.missing.find((x) => x.name === "Bo");
  assert.equal(bo.status, "partial");
  assert.deepEqual(bo.pluginStatus, { A: "up-to-date", B: "not-installed", X: "not-installed" });
  assert.equal(grouped.groups.noReport[0].status, "not-installed");
  assert.deepEqual(grouped.groups.noReport[0].pluginStatus, { A: "no-data", B: "no-data", X: "no-data" });
  assert.equal(grouped.groups.oldHub[0].status, "old-hub");
});

test("details: plain-text lines per case, accounting for every required plugin", () => {
  const cols = [{ id: "r.a", name: "A", required: true }, { id: "r.b", name: "B", required: true }, { id: "r.c", name: "C", required: true },
    { id: "o.x", name: "X", required: false }, { id: "o.y", name: "Y", required: false }];
  const row = (plugins, extra = {}) => ({ ...personStatus({ version: 2, plugins }, cols), remove: [], ...extra });
  const text = (r) => personDetails(r, cols).map((l) => (l.quiet ? `(${l.text})` : l.text));
  assert.deepEqual(text(row({ "r.a": cur, "r.b": cur, "r.c": cur })), ["All plugins installed and up to date."]);
  assert.deepEqual(text(row({ "r.a": cur, "r.b": cur, "r.c": cur, "o.x": cur, "o.y": off })),
    ["All plugins installed and up to date.", "(Optional: X installed · Y not installed)"]);
  assert.deepEqual(text(row({ "r.a": upd, "r.b": off, "r.c": cur })), ["Out of date: A", "Not installed: B", "Installed: C"]);
  assert.deepEqual(text(row({ "r.a": pin, "r.b": cur, "r.c": cur })), ["Out of date: A (pinned to an old version)", "Installed: B, C"]);
  assert.deepEqual(text(row({ "r.a": unk, "r.b": cur, "r.c": cur })), ["Installed: B, C", "Not checked for updates: A"]);
  assert.deepEqual(text(row({ "r.a": cur, "r.b": cur })), ["Installed: A, B", "Not reported: C"]);
  assert.deepEqual(text(row({ "r.a": cur, "r.b": cur, "r.c": cur }, { remove: ["Old plugin"] })), ["All plugins installed and up to date.", "Remove: Old plugin"]);
  const old = { ...personStatus({ version: 1, plugins: { "r.a": { state: "installed" }, "r.b": off, "o.x": { state: "installed" } } }, cols), remove: [] };
  assert.deepEqual(text(old), [
    "On an old EL Hub. To fix: in Settings → Plugins → Manage plugins → Add, use https://github.com/enrichlayer/buzz-plugins.git on main, folder hub, and approve Buzz's review. Only if Buzz says EL Hub is already installed: Settings → Plugins → EL Hub → ⋯ → Delete, then add it again the same way.",
    "Installed: A", "Not installed: B", "(Optional: X installed)",
  ]);
  assert.deepEqual(text({ ...personStatus(undefined, cols), remove: [] }), ["EL Hub is not installed or has never been opened."]);
  // The JSON carries the same lines.
  const team = { rows: [{ ...row({ "r.a": upd, "r.b": off, "r.c": cur }), pubkey: pk(1), name: "Ana", reportedAt: NOW, state: "missing", missing: ["B"], outdated: ["A"], pinned: [], unclear: [], unchecked: [], remove: [] }], columns: cols, counts: {} };
  assert.deepEqual(groupTeam(team, { now: NOW }).groups.missing[0].details, ["Out of date: A", "Not installed: B", "Installed: C"]);
});

test("versions: semantic versions compare by number; any old integer is older than every 1.x", () => {
  assert.ok(compareVersions("1.0.10", "1.0.9") > 0);
  assert.ok(compareVersions("1.2.0", "1.10.0") < 0);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
  for (const old of [1, 13, 50, 51, 999]) assert.ok(compareVersions(old, "1.0.0") < 0 && compareVersions("1.0.0", old) > 0, `v${old} older than 1.0.0`);
  assert.ok(compareVersions(13, 50) < 0);
  // Locally, where the updater cannot run: a plugin still announcing only an integer runs pre-reset code, so it is
  // behind the 1.0.0 catalog; the same or a newer version is not behind, but versions never say "current".
  const state = (version) => pluginUpdateState({ id: "enrichlayer.linear", status: "installed", source: "git", origin: "main", snapshot: null, now: 1, version, latestVersion: "1.0.0", updaterless: true }).update;
  assert.equal(state(13), "available");
  assert.equal(state(51), "available");
  assert.equal(state("1.0.0"), "unknown");
  assert.equal(state("1.0.1"), "unknown");
  assert.equal(state(undefined), "pinned");
});

test("a mixed fleet: old reports (integers up to 51) give no version verdict, new reports at the latest versions are up to date", () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  const catalog = CATALOG.filter((c) => c.required);
  const ids = catalog.map((c) => c.id);
  const event = (plugins, n) => ({ kind: STATUS_KIND, pubkey: "c".repeat(63) + n, created_at: 1_800_000_000, tags: [["d", STATUS_D]], id: "e".repeat(63) + n,
    content: JSON.stringify({ v: 2, plugins, catalog: ids, updatedAt: "2027-01-01T00:00:00Z" }) });
  // An EL Hub v50 reporting old plugins (EL Hub v50, others v10) and one reporting new plugins through their frozen integers.
  const oldHub = Object.fromEntries(ids.map((id) => [id, { state: "installed", update: "current", version: id === "enrichlayer.hub" ? 50 : 10 }]));
  const oldHubNewPlugins = Object.fromEntries(ids.map((id) => [id, { state: "installed", update: "current", version: LEGACY_VERSIONS[id] }]));
  const newHub = buildStatusPayload(Object.fromEntries(ids.map((id) => [id, "installed"])), ids, Date.now(), Object.fromEntries(ids.map((id) => [id, { update: "current", version: latestVersionOf(id) }]))).plugins;
  assert.deepEqual(newHub["enrichlayer.linear"], { state: "installed", update: "current", version: 11, semver: LATEST_VERSIONS["enrichlayer.linear"] }, "old readers get Linear's frozen integer");
  for (const [n, plugins] of [[1, oldHub], [2, oldHubNewPlugins], [3, newHub]]) {
    const report = parseStatusEvent(event(plugins, n));
    const st = personStatus(report, catalog);
    assert.deepEqual(st.issues.outOfDate, [], `report ${n}: no false Update available`);
    for (const id of ids) assert.equal(st.marks[id], "up-to-date", `report ${n}: ${id}`);
  }
  // Integers in reports, even 50 or 51 for EL Hub, never mean a newer EL Hub exists.
  assert.equal(latestVersionOf("enrichlayer.hub"), VERSION);
  assert.equal(latestVersionOf("enrichlayer.linear"), LATEST_VERSIONS["enrichlayer.linear"]);
});

// Last in this file: noteHubVersion raises the highest EL Hub version seen for the rest of the process.
test("versions in reports: parsed, published, and a teammate behind the latest known is out of date", () => {
  assert.equal(parsePluginEntry({ state: "installed", update: "current", version: 4 }, 2).version, 4);
  assert.equal(parsePluginEntry({ state: "installed", update: "current", version: "4" }, 2).version, undefined, "integers only");
  assert.deepEqual(parsePluginEntry({ state: "installed", update: "current", version: 51, semver: "1.2.3" }, 2), { state: "installed", update: "current", version: 51, semver: "1.2.3" });
  assert.equal(parsePluginEntry({ state: "installed", update: "current", semver: "1.2" }, 2).semver, undefined, "x.y.z only");
  assert.equal(buildStatusPayload({ "enrichlayer.linear": "installed" }, ["enrichlayer.linear"], Date.now(), { "enrichlayer.linear": { update: "current", version: 3 } }).plugins["enrichlayer.linear"].version, 3, "a pre-reset plugin's integer passes through");
  noteHubVersion(50);
  assert.equal(latestVersionOf("enrichlayer.hub"), VERSION, "an integer never raises EL Hub's latest");
  // A newer EL Hub in someone's report raises what "latest" means for EL Hub here.
  const ahead = VERSION.replace(/^(\d+)\..*/, (_, major) => `${Number(major) + 1}.0.0`); // always newer than this EL Hub
  noteHubVersion(ahead);
  noteHubVersion("1.2.9");
  assert.equal(latestVersionOf("enrichlayer.hub"), ahead);
  assert.equal(latestVersionOf("enrichlayer.linear"), LATEST_VERSIONS["enrichlayer.linear"]);
  const catalog = CATALOG.filter((c) => c.required);
  const plugins = Object.fromEntries(catalog.map((c) => [c.id, { state: "installed", update: "current", version: LEGACY_VERSIONS[c.id], semver: latestVersionOf(c.id) }]));
  plugins["enrichlayer.hub"] = { state: "installed", update: "current", version: LEGACY_VERSIONS["enrichlayer.hub"], semver: VERSION };
  const report = { version: REPORT_VERSION, plugins, catalog: catalog.map((c) => c.id), retired: [] };
  const st = personStatus(report, catalog);
  assert.equal(st.marks["enrichlayer.hub"], "update-available");
  assert.deepEqual(st.issues.outOfDate, [`EL Hub (v${VERSION}, latest v${ahead})`]);
  assert.match(statusTitle(st.status, st.issues), new RegExp(`EL Hub \\(v${VERSION.replaceAll(".", "\\.")}, latest v${ahead.replaceAll(".", "\\.")}\\)`));
});
