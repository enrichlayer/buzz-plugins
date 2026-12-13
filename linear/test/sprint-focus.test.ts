// Linear's Sprint Focus bridge for Standups (src/sprint-focus.ts), driven through the built plugin.js with a fake Buzz
// host and a fake Linear: the slot holds only two functions and never the key, it follows the key (direct or the
// Keychain helper's) and is emptied on deactivation; the context matches the person's one open Sprint Focus issue per
// cycle (a canceled duplicate left out, two open ones ambiguous); a submission attaches and comments the post's link
// once, moves the issue forward only, closes the previous sprint's issue on request, and refuses anything that is not
// the person's own Sprint Focus issue or a Buzz message link.
import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import { graphqlRequest, host, present } from "./helpers.ts";
import type { Plugin } from "./plugin.ts";

// The built plugin, with the bridge's helpers that src/index.ts exports (test/plugin.ts lists only the older names).
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

const SLOT = Symbol.for("enrichlayer.linear.sprint-focus.v1");
const CHANGED = "enrichlayer.standups.integration.v1";
const KEY = "lin_api_secret_test_key";
const URL_A = "buzz://message/?channel=chan-daily&id=msg-1";

type State = Readonly<{ id: string; name: string; type: string; position: number }>;
const STATES: Readonly<Record<string, State>> = {
  todo: { id: "st-todo", name: "Todo", type: "unstarted", position: 1 },
  progress: { id: "st-progress", name: "In Progress", type: "started", position: 2 },
  review: { id: "st-review", name: "In Review", type: "started", position: 3 },
  done: { id: "st-done", name: "Done", type: "completed", position: 4 },
  canceled: { id: "st-canceled", name: "Canceled", type: "canceled", position: 5 },
  duplicate: { id: "st-duplicate", name: "Duplicate", type: "duplicate", position: 6 },
};
type FakeIssue = {
  id: string; identifier: string; title: string; url: string; description: string; state: State; cycle: string;
  mine: boolean; team: string; attachments: string[]; comments: string[];
};
const issue = (id: string, number: number, cycle: string, state: State, extra: Partial<FakeIssue> = {}): FakeIssue => ({
  id, identifier: "ALL-" + number, title: "Sprint focus: Ana Ruiz", url: "https://linear.app/acme/issue/ALL-" + number, description: "",
  state, cycle, mine: true, team: "ALL", attachments: [], comments: [], ...extra,
});
const CYCLES = [
  { id: "cy-5", number: 5, startsAt: "2026-12-08T23:00:00.000Z", endsAt: "2026-12-22T23:00:00.000Z" },
  { id: "cy-6", number: 6, startsAt: "2026-12-22T23:00:00.000Z", endsAt: "2027-01-05T23:00:00.000Z" },
  { id: "cy-7", number: 7, startsAt: "2027-01-05T23:00:00.000Z", endsAt: "2027-01-19T23:00:00.000Z" },
];

/** A fake Linear: issues by id, and every request and mutation it saw, by operation name. */
function fakeLinear(issues: FakeIssue[], { refuse = [] as string[] } = {}) {
  const byId = new Map(issues.map((item) => [item.id, item]));
  const seen: { name: string; variables: Record<string, unknown>; authorization?: string }[] = [];
  function answer(body: string, authorization?: string): unknown {
    const { query, variables } = graphqlRequest(body);
    const name = /(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? "";
    seen.push({ name, variables: variables as Record<string, unknown>, authorization });
    const vars = variables as Record<string, unknown>;
    switch (name) {
      case "SprintFocusContext":
        return { viewer: { id: "u-ana", displayName: "Ana Ruiz" }, teams: { nodes: [{ id: "t-all", key: "ALL", cycles: { nodes: CYCLES } }] },
          issues: { nodes: issues.filter((item) => item.mine && item.team === "ALL").map((item) => ({ id: item.id, identifier: item.identifier, title: item.title,
            url: item.url, description: item.description, state: { name: item.state.name, type: item.state.type }, cycle: { id: item.cycle } })) } };
      case "SprintFocusIssue": {
        const found = byId.get(String(vars.id));
        return { issue: found ? { id: found.id, identifier: found.identifier, title: found.title, state: found.state, assignee: { isMe: found.mine },
          team: { key: found.team, states: { nodes: Object.values(STATES) } }, cycle: CYCLES.find((c) => c.id === found.cycle) ?? null, attachments: { nodes: found.attachments.map((url) => ({ url })) },
          comments: { nodes: found.comments.map((text) => ({ body: text })) } } : null };
      }
      case "SprintFocusAttach": {
        const input = vars.input as { issueId: string; url: string };
        present(byId.get(input.issueId)).attachments.push(input.url);
        return { attachmentCreate: { success: true } };
      }
      case "AddComment":
        if (refuse.includes(name)) return { commentCreate: { success: false, comment: null } };
        present(byId.get(String(vars.issueId))).comments.push(String(vars.body));
        return { commentCreate: { success: true, comment: { id: "c", body: vars.body, url: "", createdAt: "" } } };
      case "UpdateIssueState": {
        if (refuse.includes(name)) return { issueUpdate: { success: false, issue: null } };
        const found = present(byId.get(String(vars.id)));
        found.state = present(Object.values(STATES).find((s) => s.id === vars.stateId));
        return { issueUpdate: { success: true, issue: null } };
      }
      default:
        return {};
    }
  }
  return { byId, seen, answer, writes: () => seen.filter((s) => ["SprintFocusAttach", "AddComment", "UpdateIssueState"].includes(s.name)) };
}

/** Activates Linear on a fake Buzz whose host answers Linear's API; with a direct key unless `key` is "", and with a
 * Keychain helper process when `helper` is given. */
function harness(t: TestContext, linear: ReturnType<typeof fakeLinear>, { key = KEY, helper, gate }: { key?: string; helper?: { configured: boolean }; gate?: Promise<void> } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  let changes = 0;
  window.addEventListener(CHANGED, () => { changes++; });
  const disposers: (() => void)[] = [];
  const spawned: string[] = [];
  const services: Record<string, unknown> = {
    request: async (input: { body: string; headers: { Authorization: string } }) => {
      const data = linear.answer(input.body, input.headers.Authorization);
      await gate;
      return { status: 200, body: JSON.stringify({ data }) };
    },
  };
  if (helper) services.spawn = async (_id: string, { onStdout }: { onStdout(chunk: string): void }) => ({
    write(line: string) {
      const message = JSON.parse(line) as { id: string; op: string; query?: string; variables?: unknown };
      spawned.push(message.op);
      const result = message.op === "status" ? { configured: helper.configured }
        : { status: 200, body: JSON.stringify({ data: linear.answer(JSON.stringify({ query: message.query, variables: message.variables }), "keychain") }) };
      queueMicrotask(() => onStdout(JSON.stringify({ id: message.id, ok: true, result }) + "\n"));
    },
    kill: async () => {},
    exited: new Promise(() => {}),
  });
  plugin.apply(host({
    react: React, pages: { register() {} }, panels: { register() {} }, host: services,
    agents: { addTool() {}, addInstructions() {} }, conversation: { registerAccessory() {} },
    navigation: { open: async () => ({ status: "opened" }) }, reflect: { get: () => undefined },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  }));
  t.after(() => {
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  return {
    window, spawned,
    changes: () => changes,
    bridge: () => Reflect.get(window, SLOT) as Readonly<{ getMySprintFocusContext(): Promise<unknown>; submitSprintFocusLink(args: object): Promise<Record<string, unknown>> }> | undefined,
    dispose: () => { for (const dispose of disposers.splice(0).reverse()) dispose(); },
  };
}
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };

test("the slot holds two functions and never the key; it empties on deactivation and says so", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo)]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  assert.deepEqual(Object.keys(bridge).sort(), ["getMySprintFocusContext", "submitSprintFocusLink"]);
  assert.ok(Object.isFrozen(bridge));
  const context = await bridge.getMySprintFocusContext();
  const result = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  for (const value of [context, result]) assert.doesNotMatch(JSON.stringify(value), new RegExp(KEY), "no answer carries the Linear key");
  assert.ok(!Object.values(bridge).some((fn) => String(fn).includes(KEY)));
  const before = run.changes();
  run.dispose();
  assert.equal(run.bridge(), undefined);
  assert.ok(run.changes() > before, "Standups is told the slot emptied");
});

test("without a Linear key there is no slot", (t) => {
  const none = harness(t, fakeLinear([]), { key: "" });
  assert.equal(none.bridge(), undefined);
});

test("the Keychain helper's key fills the slot and its reads go through the helper", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo)]);
  const run = harness(t, linear, { key: "", helper: { configured: true } });
  await settle();
  const bridge = present(run.bridge());
  const context = await bridge.getMySprintFocusContext() as { cycles: { issue: { identifier: string } | null }[] };
  assert.equal(context.cycles[1]?.issue?.identifier, "ALL-1825");
  assert.ok(run.spawned.includes("graphql"), "the context read went through the Keychain helper");
  assert.ok(linear.seen.every((s) => s.authorization === "keychain"), "no direct key was used");
});

test("the context matches the one open Sprint Focus issue per cycle: a canceled duplicate is left out, two open ones match none", async (t) => {
  const linear = fakeLinear([
    issue("i-5a", 1700, "cy-5", STATES.progress), issue("i-5b", 1701, "cy-5", STATES.review),
    issue("i-6", 1825, "cy-6", STATES.todo, { description: "## Plan\nShip it\n\n## Reviewer outcome\nNarrow the scope to the API.\n" }),
    issue("i-6dup", 1826, "cy-6", STATES.canceled),
    issue("i-6dup2", 1827, "cy-6", STATES.duplicate),
  ]);
  const run = harness(t, linear);
  const context = await present(run.bridge()).getMySprintFocusContext() as { teamKey: string; cycles: { number: number; issue: { identifier: string; stateName: string; reviewerOutcome: boolean } | null; ambiguousCount: number }[] };
  assert.equal(context.teamKey, "ALL");
  assert.deepEqual(context.cycles.map((c) => [c.number, c.issue?.identifier ?? null, c.ambiguousCount]), [[5, null, 2], [6, "ALL-1825", 0], [7, null, 0]]);
  assert.equal(context.cycles[1]?.issue?.reviewerOutcome, true);
  const request = present(linear.seen.find((s) => s.name === "SprintFocusContext"));
  assert.deepEqual([request.variables.teamKey, request.variables.title], ["ALL", "Sprint focus"]);
  assert.deepEqual(linear.writes(), [], "reading writes nothing");
});

test("a submission attaches and comments the link once, moves the issue to In Review, and an edit adds nothing again", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo, { description: "Keep this description" })]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  const first = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.deepEqual(first, { ok: true, issueIdentifier: "ALL-1825", linked: true, alreadyLinked: false, movedTo: "In Review", closedPrevious: undefined });
  const issue6 = present(linear.byId.get("i-6"));
  assert.deepEqual(issue6.attachments, [URL_A]);
  assert.deepEqual(issue6.comments, ["Sprint focus post in #team-daily: " + URL_A]);
  assert.equal(issue6.description, "Keep this description", "the description is never touched");
  const again = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.equal(again.alreadyLinked, true);
  assert.equal(again.movedTo, undefined, "already In Review");
  assert.equal(issue6.attachments.length, 1);
  assert.equal(issue6.comments.length, 1, "no second comment for an edited post");
  assert.ok(!linear.seen.some((s) => /issueCreate|CreateIssue/.test(s.name)), "never creates an issue");
});

test("kickoff moves In Review to In Progress and closes the previous sprint's open issue on request; never moves back", async (t) => {
  const linear = fakeLinear([issue("i-5", 1700, "cy-5", STATES.progress), issue("i-6", 1825, "cy-6", STATES.review)]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  const result = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Progress", closePreviousIssueId: "i-5" });
  assert.deepEqual([result.ok, result.movedTo, result.closedPrevious], [true, "In Progress", "ALL-1700"]);
  assert.equal(present(linear.byId.get("i-5")).state.name, "Done");
  // A proposal edited after kickoff never moves the issue back to In Review.
  const late = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: "buzz://message/?channel=chan-daily&id=msg-2", targetStateName: "In Review" });
  assert.equal(late.movedTo, undefined);
  assert.equal(present(linear.byId.get("i-6")).state.name, "In Progress");
});

test("anything but the person's own Sprint Focus issue and a Buzz message link is refused without a write", async (t) => {
  const linear = fakeLinear([
    issue("i-6", 1825, "cy-6", STATES.todo),
    issue("i-other", 1900, "cy-6", STATES.todo, { mine: false }),
    issue("i-bug", 1901, "cy-6", STATES.todo, { title: "Fix the login bug" }),
    issue("i-team", 1902, "cy-6", STATES.todo, { team: "GRO" }),
  ]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  for (const args of [
    { issueId: "i-other", buzzMessageUrl: URL_A, targetStateName: "In Review" },
    { issueId: "i-bug", buzzMessageUrl: URL_A, targetStateName: "In Review" },
    { issueId: "i-team", buzzMessageUrl: URL_A, targetStateName: "In Review" },
    { issueId: "i-6", buzzMessageUrl: "https://example.com/phish", targetStateName: "In Review" },
    { issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "Done" },
    { issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Progress", closePreviousIssueId: "i-6" },
  ]) {
    const result = await bridge.submitSprintFocusLink(args);
    assert.equal(result.ok, false, JSON.stringify(args));
  }
  assert.deepEqual(linear.writes(), []);
  // A previous issue that is not the person's own refuses the whole request before any write.
  const result = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Progress", closePreviousIssueId: "i-other" });
  assert.deepEqual([result.ok, result.closedPrevious], [false, undefined]);
  assert.equal(present(linear.byId.get("i-other")).state.name, "Todo");
  assert.deepEqual(linear.writes(), []);
});

test("a Linear failure answers ok: false with a readable error, never throws", async (t) => {
  const run = harness(t, fakeLinear([]));
  const result = await present(run.bridge()).submitSprintFocusLink({ issueId: "i-missing", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, "string");
});

test("hasReviewerOutcome: a written section counts; an empty or placeholder one does not", () => {
  assert.equal(plugin.hasReviewerOutcome("## Reviewer outcome\nAgreed, go."), true);
  assert.equal(plugin.hasReviewerOutcome("**Reviewer outcome:** Narrow it"), true);
  assert.equal(plugin.hasReviewerOutcome("## Reviewer outcome\n\n## Next\nx"), false);
  assert.equal(plugin.hasReviewerOutcome("## Reviewer outcome\n- \nTBD\n<!-- reviewer writes here -->"), false);
  assert.equal(plugin.hasReviewerOutcome(null), false);
  assert.equal(plugin.hasReviewerOutcome("Nothing about it"), false);
});

test("a bridge kept past deactivation, and work still in flight, write nothing", async (t) => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo)]);
  const run = harness(t, linear, { gate });
  const kept = present(run.bridge());
  const inFlight = kept.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  for (let i = 0; i < 10 && !linear.seen.some((s) => s.name === "SprintFocusIssue"); i++) await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(linear.seen.some((s) => s.name === "SprintFocusIssue"), "the first read is on its way");
  run.dispose();
  release();
  assert.equal((await inFlight).ok, false);
  const later = await kept.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.deepEqual([later.ok, later.error], [false, "Linear was turned off or its key changed. Open the form again."]);
  await assert.rejects(kept.getMySprintFocusContext(), /turned off or its key changed/);
  assert.deepEqual(linear.writes(), [], "no attachment, comment or state change after deactivation");
});

test("closing the previous issue: only at kickoff, and only the issue of the cycle immediately before", async (t) => {
  const linear = fakeLinear([
    issue("i-5", 1700, "cy-5", STATES.progress), issue("i-6", 1825, "cy-6", STATES.review), issue("i-7", 1900, "cy-7", STATES.todo),
  ]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  // A proposal never closes anything, whatever it names.
  const proposal = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review", closePreviousIssueId: "i-5" });
  assert.equal(proposal.ok, false);
  // A kickoff for cycle 5 cannot close cycle 6's (later) issue, nor a kickoff for cycle 7 close cycle 5's.
  const future = await bridge.submitSprintFocusLink({ issueId: "i-5", buzzMessageUrl: URL_A, targetStateName: "In Progress", closePreviousIssueId: "i-6" });
  const skipped = await bridge.submitSprintFocusLink({ issueId: "i-7", buzzMessageUrl: URL_A, targetStateName: "In Progress", closePreviousIssueId: "i-5" });
  assert.deepEqual([future.ok, skipped.ok], [false, false]);
  assert.deepEqual(linear.writes(), [], "refused before any write");
  assert.deepEqual(["i-5", "i-6", "i-7"].map((id) => present(linear.byId.get(id)).state.name), ["In Progress", "In Review", "Todo"]);
  assert.equal(plugin.immediatelyBefore(CYCLES[0], CYCLES[1]), true);
  assert.equal(plugin.immediatelyBefore(CYCLES[1], CYCLES[0]), false);
  assert.equal(plugin.immediatelyBefore(CYCLES[0], CYCLES[2]), false);
  assert.equal(plugin.immediatelyBefore(null, CYCLES[1]), false);
});

test("a Duplicate-state issue is closed: never matched, never written to", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.duplicate)]);
  const run = harness(t, linear);
  const bridge = present(run.bridge());
  const context = await bridge.getMySprintFocusContext() as { cycles: { issue: unknown }[] };
  assert.ok(context.cycles.every((c) => c.issue === null));
  const result = await bridge.submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.equal(result.ok, false);
  assert.deepEqual(linear.writes(), []);
});

test("a comment Linear answers with success: false is not reported as linked", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo)], { refuse: ["AddComment"] });
  const run = harness(t, linear);
  const result = await present(run.bridge()).submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.deepEqual([result.ok, result.linked, result.movedTo], [false, false, undefined]);
});

test("a state move Linear answers with success: false: linked, but not reported as moved", async (t) => {
  const linear = fakeLinear([issue("i-6", 1825, "cy-6", STATES.todo)], { refuse: ["UpdateIssueState"] });
  const run = harness(t, linear);
  const result = await present(run.bridge()).submitSprintFocusLink({ issueId: "i-6", buzzMessageUrl: URL_A, targetStateName: "In Review" });
  assert.deepEqual([result.ok, result.linked, result.movedTo], [false, true, undefined]);
  assert.match(String(result.error), /did not move ALL-1825/);
});
