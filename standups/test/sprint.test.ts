// Sprint Focus's model (src/sprint.ts), through the built plugin.js: the two-week Wednesday-to-Tuesday sprints from the
// fallback cadence and from Linear's cycles, the hand-in window and kickoff, the Monday 23:59 deadline on each poster's
// own clock, the post's text and parser for plugin-posted and hand-typed posts, and the rule that a Sprint Focus post
// is never a check-in or a check-out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { present } from "./helpers.ts";
import type { Plugin } from "./plugin.ts";

// The built plugin with the sprint helpers src/index.ts exports (test/plugin.ts lists only the older names).
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);
const DAILY = "chan-daily";
const at = (iso: string) => new Date(iso);
const VALUES = {
  "Last sprint": "Shipped the importer; the docs slipped.",
  "Sprint focus": "- Billing retries for every plan\n- Retry emails",
  Why: "Failed payments are our largest churn source.",
  Connections: "GRO-12, support, https://linear.app/acme/issue/GRO-13/retries",
  "Done looks like": "Retries live for all plans, emails sent.",
};

test("the fallback cadence: two-week sprints from Wednesday 2026-12-09 (Cycle 5), Wednesday to Tuesday", () => {
  assert.deepEqual(plugin.cadenceSprintAt("2026-12-09"), { start: "2026-12-09", end: "2026-12-22", number: 5 });
  assert.deepEqual(plugin.cadenceSprintAt("2026-12-22"), { start: "2026-12-09", end: "2026-12-22", number: 5 });
  assert.deepEqual(plugin.cadenceSprintAt("2026-12-23"), { start: "2026-12-23", end: "2027-01-05", number: 6 });
  assert.deepEqual(plugin.cadenceSprintAt("2026-11-25"), { start: "2026-11-25", end: "2026-12-08", number: 4 });
  assert.equal(plugin.sprintName(plugin.cadenceSprintAt("2026-12-30")), "Dec 23 – Jan 5");
  assert.equal(plugin.proposalDeadline(plugin.cadenceSprintAt("2026-12-23")), "2026-12-21");
});

test("Linear's cycles name their days by the nearest midnight, whatever the team's clock", () => {
  const berlin = plugin.cycleSprints([{ id: "c5", number: 5, startsAt: "2026-12-08T23:00:00.000Z", endsAt: "2026-12-22T23:00:00.000Z" }]);
  assert.deepEqual(berlin, [{ start: "2026-12-09", end: "2026-12-22", number: 5, cycleId: "c5" }]);
  const utc = plugin.cycleSprints([{ id: "c6", number: 6, startsAt: "2026-12-23T00:00:00.000Z", endsAt: "2027-01-05T23:59:59.999Z" }]);
  assert.deepEqual(utc, [{ start: "2026-12-23", end: "2027-01-05", number: 6, cycleId: "c6" }]);
  assert.deepEqual(plugin.cycleSprints([{ id: "x", number: 1, startsAt: "nonsense", endsAt: "2026-12-23T00:00:00.000Z" }]), []);
  // A known (Linear) sprint wins over the cadence; past it the cadence goes on.
  const holiday = plugin.cycleSprints([{ id: "c7", number: 7, startsAt: "2027-01-06T00:00:00.000Z", endsAt: "2027-01-27T00:00:00.000Z" }]);
  assert.deepEqual(plugin.sprintAt("2027-01-20", holiday), present(holiday[0]));
});

test("the phase: proposals Friday to Tuesday before a sprint, kickoff on its Wednesday and Thursday, otherwise the active focus", () => {
  const phase = (iso: string, tz = "UTC") => { const p = plugin.sprintPhase(at(iso), tz); return [p.window, p.mode, p.target.start]; };
  assert.deepEqual(phase("2026-12-17T12:00:00Z"), ["none", "kickoff", "2026-12-09"]);
  assert.deepEqual(phase("2026-12-18T12:00:00Z"), ["proposal", "proposal", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-19T12:00:00Z"), ["proposal", "proposal", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-21T12:00:00Z"), ["proposal", "proposal", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-22T12:00:00Z"), ["proposal", "proposal", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-23T12:00:00Z"), ["kickoff", "kickoff", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-24T12:00:00Z"), ["kickoff", "kickoff", "2026-12-23"]);
  assert.deepEqual(phase("2026-12-25T12:00:00Z"), ["none", "kickoff", "2026-12-23"]);
  // The same instant is Thursday evening in Berlin and Friday morning in Bangkok.
  assert.deepEqual(phase("2026-12-17T20:00:00Z", "Europe/Berlin"), ["none", "kickoff", "2026-12-09"]);
  assert.deepEqual(phase("2026-12-17T20:00:00Z", "Asia/Bangkok"), ["proposal", "proposal", "2026-12-23"]);
});

test("the Monday 23:59 deadline is each poster's own clock: Berlin, Bangkok, Jakarta, India, Brazil and the US", () => {
  const sprint = plugin.cadenceSprintAt("2026-12-23");
  const late = at("2026-12-21T20:30:00Z");
  const cases: [string, boolean][] = [
    ["Europe/Berlin", true], ["Asia/Bangkok", false], ["Asia/Jakarta", false], ["Asia/Kolkata", false],
    ["America/Sao_Paulo", true], ["America/New_York", true], ["America/Los_Angeles", true],
  ];
  assert.deepEqual(cases.map(([tz]) => [tz, plugin.onTime(late, sprint, tz)]), cases);
  assert.equal(plugin.onTime(at("2026-12-21T16:00:00Z"), sprint, "Asia/Jakarta"), true, "23:00 Monday in Jakarta");
  assert.equal(plugin.onTime(at("2026-12-19T09:00:00Z"), sprint, "UTC"), true, "a weekend hand-in");
  assert.equal(plugin.modeAt(at("2026-12-22T23:30:00Z"), sprint, "Europe/Berlin"), "kickoff", "00:30 Wednesday in Berlin");
  assert.equal(plugin.modeAt(at("2026-12-22T23:30:00Z"), sprint, "America/New_York"), "proposal");
});

test("the posted text: the title with dates and issue key, then each answer; Last sprint only in a proposal", () => {
  const sprint = plugin.cadenceSprintAt("2026-12-23");
  const proposal = plugin.sprintFocusText(VALUES, "proposal", sprint, "ALL-1825");
  assert.equal(proposal, "**Sprint focus (Dec 23 – Jan 5)** · ALL-1825\n\n**Last sprint:**\nShipped the importer; the docs slipped.\n\n" +
    "**Sprint focus:**\n- Billing retries for every plan\n- Retry emails\n\n**Why:**\nFailed payments are our largest churn source.\n\n" +
    "**Connections:**\nGRO-12, support, https://linear.app/acme/issue/GRO-13/retries\n\n**Done looks like:**\nRetries live for all plans, emails sent.");
  assert.deepEqual(plugin.sprintFocusPost(proposal), { dates: "Dec 23 – Jan 5", issueKey: "ALL-1825", values: VALUES });
  const kickoff = plugin.sprintFocusText(VALUES, "kickoff", sprint);
  assert.doesNotMatch(kickoff, /Last sprint/);
  assert.deepEqual(present(plugin.sprintFocusPost(kickoff)).values, { ...VALUES, "Last sprint": "" });
});

test("hand-typed posts: bold, inline answers, a section heading first, Markdown headings, and the tag", () => {
  const inline = plugin.sprintFocusPost("**Sprint focus (Dec 9 – Dec 22)**\n\n**Last sprint:** Shipped the importer.\n\n**Sprint focus:**\n- Billing retries\n- Docs\n\n" +
    "**Why:** Customers churn on failed payments.\n**Connections:** GRO-12, support\n**Done looks like:** Retries live for all plans");
  assert.deepEqual(inline, { dates: "Dec 9 – Dec 22", issueKey: "", values: {
    "Last sprint": "Shipped the importer.", "Sprint focus": "- Billing retries\n- Docs", Why: "Customers churn on failed payments.",
    Connections: "GRO-12, support", "Done looks like": "Retries live for all plans" } });
  const sectionFirst = present(plugin.sprintFocusPost("Sprint focus:\nOnboarding emails\nWhy: activation\nConnections: marketing\nDone looks like: sequence live"));
  assert.deepEqual([sectionFirst.dates, sectionFirst.values["Sprint focus"], sectionFirst.values["Done looks like"]], ["", "Onboarding emails", "sequence live"]);
  const markdown = present(plugin.sprintFocusPost("## Sprint focus\nThe new pricing page\n\n### Why\nConversion\n\n### Connections\nDesign\n\n### Done looks like\nLive"));
  assert.deepEqual([markdown.values["Sprint focus"], markdown.values.Why], ["The new pricing page", "Conversion"]);
  const titled = present(plugin.sprintFocusPost("**Sprint focus**\n\n**Sprint focus:** API v3 person endpoint\n**Why:** Customers asked"));
  assert.deepEqual([titled.values["Sprint focus"], titled.values.Why], ["API v3 person endpoint", "Customers asked"]);
  // "Why we chose…" is prose, not the Why heading.
  assert.equal(present(plugin.sprintFocusPost("**Sprint focus:**\nCaching\nWhy we chose it is below")).values["Sprint focus"], "Caching\nWhy we chose it is below");
  const tagged = present(plugin.sprintFocusPost("Ship the exporter", { tags: [["h", DAILY], ["el-kind", "sprint-focus"], ["el-sprint", "2026-12-23"]] }));
  assert.equal(tagged.values["Sprint focus"], "Ship the exporter");
  assert.equal(plugin.sprintFocusPost("**Today**\nWrote the sprint focus doc\n\n**Blockers**\nNone"), undefined);
  assert.equal(plugin.repeatsSprintHeading("ok\nWhy: because"), true);
  assert.equal(plugin.repeatsSprintHeading("Why we chose it"), false);
});

test("a Sprint Focus post is never a check-in or check-out, even with a Today heading in an answer", () => {
  const posts = [
    plugin.sprintFocusText(VALUES, "proposal", plugin.cadenceSprintAt("2026-12-23"), "ALL-1825"),
    "**Sprint focus (Dec 9 – Dec 22)**\n\n**Sprint focus:**\nRetries\n\n**Today**\nnot a standup\n\n**Blockers**\nNone",
    "Sprint focus:\n**Today**\nThe roster\n**Blockers**\nNone",
    "## Sprint focus\n### Today\nthe roster",
  ];
  for (const content of posts) {
    assert.equal(plugin.isSprintFocusContent(content), true);
    assert.equal(plugin.standupSections({ channelId: DAILY, content }, DAILY), undefined, content);
    assert.equal(plugin.standupPost(content, DAILY), undefined, content);
  }
  // A check-in and a check-out still read as before.
  assert.ok(plugin.standupPost("**Today**\nShip the roster\n\n**Blockers**\nNone", DAILY));
  assert.deepEqual(plugin.standupPost("**Checked out**\n\n**Today**\nShipped\n\n**Blockers**\nNone", DAILY)?.checkOut, true);
  assert.equal(plugin.isSprintFocusContent("**Today**\nI worked on my sprint focus"), false);
});

test("which sprint a post is for: its title's start date when that is a sprint's first day, else from the Friday before on", () => {
  const post = (dates: string) => ({ dates, issueKey: "", values: VALUES });
  assert.equal(plugin.titleStart("Dec 23 – Jan 5", at("2026-12-17T10:00:00Z")), "2026-12-23");
  assert.equal(plugin.titleStart("Dec 30 – Jan 12", at("2027-01-02T10:00:00Z")), "2026-12-30", "the year nearest the post");
  assert.equal(plugin.titleStart("next sprint", at("2027-01-02T10:00:00Z")), undefined);
  // A proposal posted early (Thursday) names its sprint.
  assert.equal(plugin.sprintOfPost(post("Dec 23 – Jan 5"), at("2026-12-17T10:00:00Z"), "UTC").start, "2026-12-23");
  assert.equal(plugin.sprintOfPost(post(""), at("2026-12-17T10:00:00Z"), "UTC").start, "2026-12-09");
  assert.equal(plugin.sprintOfPost(post(""), at("2026-12-18T10:00:00Z"), "UTC").start, "2026-12-23");
  assert.equal(plugin.sprintOfPost(post(""), at("2026-12-23T10:00:00Z"), "UTC").start, "2026-12-23");
  // A date that is no sprint's first day falls back to the time.
  assert.equal(plugin.sprintOfPost(post("Dec 24 – Jan 6"), at("2026-12-17T10:00:00Z"), "UTC").start, "2026-12-09");
});

test("a person's posts for a sprint, the latest per mode, and a short snippet", () => {
  const sprint = plugin.cadenceSprintAt("2026-12-23");
  const event = (id: string, pubkey: string, iso: string, content: string): [string, { id: string; pubkey: string; kind: number; created_at: number; content: string; tags: string[][] }] =>
    [id, { id, pubkey, kind: 9, created_at: Date.parse(iso) / 1000, content, tags: [["h", DAILY]] }];
  const roots = new Map([
    event("p1", "pk-ana", "2026-12-19T09:00:00Z", plugin.sprintFocusText(VALUES, "proposal", sprint)),
    event("p2", "pk-ana", "2026-12-23T09:00:00Z", plugin.sprintFocusText({ ...VALUES, "Sprint focus": "Final: billing retries" }, "kickoff", sprint)),
    event("c1", "pk-ana", "2026-12-21T09:00:00Z", "**Today**\nx\n\n**Blockers**\nNone"),
    event("o1", "pk-bo", "2026-12-19T09:00:00Z", plugin.sprintFocusText(VALUES, "proposal", sprint)),
  ]);
  const mine = plugin.sprintPostsBy(roots, ["pk-ana"], sprint, "UTC");
  assert.deepEqual(mine.map((found) => found.event.id), ["p1", "p2"]);
  assert.equal(plugin.latestSprintPost(mine, "proposal", "UTC")?.event.id, "p1");
  assert.equal(plugin.latestSprintPost(mine, "kickoff", "UTC")?.event.id, "p2");
  assert.equal(plugin.focusSnippet(VALUES), "Billing retries for every plan · Retry emails");
  assert.equal(plugin.focusSnippet({ ...VALUES, "Sprint focus": "x".repeat(300) }, 20).length, 20);
  assert.equal(plugin.messageLink(DAILY, "msg-1"), "buzz://message/?channel=chan-daily&id=msg-1");
});

test("Linear's answers are read field by field: junk is refused, a single match is the only issue", () => {
  assert.equal(plugin.sprintContextFrom(null), undefined);
  assert.equal(plugin.sprintContextFrom({ cycles: "no" }), undefined);
  const context = present(plugin.sprintContextFrom({ viewerName: "Ana", teamKey: "ALL", cycles: [
    { id: "c6", number: 6, startsAt: "2026-12-23T00:00:00Z", endsAt: "2027-01-06T00:00:00Z", issue: { id: "i", identifier: "ALL-1", stateName: "Todo", stateType: "unstarted", reviewerOutcome: "yes" }, ambiguousCount: 0 },
    { id: "c7", startsAt: "2027-01-06T00:00:00Z", endsAt: "2027-01-20T00:00:00Z", issue: { identifier: "ALL-2" }, ambiguousCount: 3 },
    { id: "broken" },
  ] }));
  assert.equal(context.cycles.length, 2);
  assert.deepEqual(context.cycles[0]?.issue?.reviewerOutcome, false, "only true is true");
  assert.deepEqual([context.cycles[1]?.issue, context.cycles[1]?.ambiguousCount], [null, 3]);
  assert.deepEqual(plugin.submitResultFrom("x"), { ok: false, linked: false, alreadyLinked: false, issueIdentifier: undefined, movedTo: undefined, closedPrevious: undefined, error: undefined });
  assert.match(plugin.outcomeText({ kind: "unmatched", count: 2 }), /Found 2 open Sprint Focus issues.*Copy the link manually/);
  assert.match(plugin.outcomeText({ kind: "unmatched", count: 0 }), /Couldn’t match a single open Sprint Focus issue/);
  assert.equal(plugin.outcomeText({ kind: "linked", issue: "ALL-1", already: false, movedTo: "In Review" }), "Linked to ALL-1. Moved it to In Review.");
});
