// Ask agent on the Linear page and the agent's Linear tools, against fakes of Buzz's APIs.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, commentInput, createIssueInput, localAgents, viewLabel, AGENT_STORAGE } from "./plugin.js";

const h = React.createElement;
const GROWTH = "11111111-1111-4111-8111-111111111111";
const BACKLOG = "22222222-2222-4222-8222-222222222222";
const REVIEW = "33333333-3333-4333-8333-333333333333";
const ISSUE = "44444444-4444-4444-8444-444444444444";
const PERSON = "55555555-5555-4555-8555-555555555555";

function linearApi() {
  const issue = { id: ISSUE, identifier: "GRO-1449", title: "Fix pricing page", url: "https://linear.app/el/issue/GRO-1449", updatedAt: new Date().toISOString(),
    sortOrder: 1, priorityLabel: "No priority", state: { id: BACKLOG, name: "Backlog", type: "backlog", position: 0 }, team: { id: GROWTH, key: "GRO", name: "Growth" } };
  const team = { id: GROWTH, name: "Growth", key: "GRO", states: { nodes: [{ id: BACKLOG, name: "Backlog", type: "backlog", position: 0 }, { id: REVIEW, name: "In Review", type: "started", position: 1 }] } };
  const requests = [];
  const reply = (data) => ({ status: 200, body: JSON.stringify({ data }) });
  async function request({ body }) {
    const { query, variables } = JSON.parse(body);
    const name = /^\s*(?:query|mutation) (\w+)/.exec(query)[1];
    requests.push({ name, variables });
    switch (name) {
      case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: GROWTH }] } }, teams: { nodes: [team] } });
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: { nodes: [issue], pageInfo: { hasNextPage: false } } } });
      case "IssueTarget": return reply({ issue: { id: ISSUE, identifier: "GRO-1449", title: issue.title, state: issue.state, team: { id: GROWTH, key: "GRO", name: "Growth", states: team.states } } });
      case "AssigneeName": return reply({ user: { id: PERSON, displayName: "Sam", active: true } });
      case "CreateIssue": return reply({ issueCreate: { success: true, issue: { ...issue, id: "new-id", identifier: "GRO-1490", title: variables.input.title } } });
      case "AddComment": return reply({ commentCreate: { success: true, comment: { id: "c1", body: variables.body, url: "https://linear.app/c1", createdAt: "now" } } });
      case "UpdateIssueState": return reply({ issueUpdate: { success: true, issue: { ...issue, state: { id: REVIEW, name: "In Review" } } } });
      case "Issue": return reply({ issue: { ...issue, id: variables.id, state: { id: REVIEW, name: "In Review" } } });
      default: return reply({});
    }
  }
  return { request, requests, names: () => requests.map((item) => item.name) };
}

/** Buzz's relay session as Linear sees it: channels, and directMessages.open that creates the DM. */
function fakeSession({ dm = false } = {}) {
  const listeners = new Set();
  let value = { channels: dm ? [{ id: "dm-1", channelType: "dm", participants: ["agent-1"] }] : [] };
  const opened = [];
  return {
    opened,
    session: {
      viewer: "me",
      channels: { list: () => value, subscribeList: (listener) => { listeners.add(listener); return () => listeners.delete(listener); } },
      directMessages: {
        async open([pubkey]) {
          opened.push(pubkey);
          value = { channels: [...value.channels, { id: "dm-1", channelType: "dm", participants: [pubkey] }] };
          for (const listener of listeners) listener();
          return "dm-1";
        },
      },
    },
  };
}

const coop = { pubkey: "agent-1", name: "Coop's Local Agent", owner: "me" };
function page(t, { agents = [coop, { pubkey: "agent-2", name: "Second", owner: "me" }, { pubkey: "hosted", name: "Hosted", owner: "me" }],
  running = ["agent-1", "agent-2"], thread = true, notice = "allow", dm = false, notices = true } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  const api = linearApi();
  const fake = fakeSession({ dm });
  const connection = { status: "ready", scope: "https://relay.test:me", session: fake.session };
  const tools = {};
  const shown = [];
  const published = [];
  const navigated = [];
  const threads = [];
  function Workspace({ value, select, items }) {
    const current = items.find((item) => item.id === value) ?? items.at(-1);
    return h("div", { "data-workspace": "" },
      items.map((item) => h("button", { key: item.id, role: "tab", "aria-selected": item === current, onClick: () => select(item.id) }, item.label)),
      current?.content);
  }
  function Thread(props) {
    threads.push(props);
    return h("div", { "data-thread": props.messageId }, "thread");
  }
  const ctx = {
    react: React,
    pages: { register: (value) => { ctx.page = value; } },
    panels: { register() {}, ui: { Workspace, useSplit: () => ({ ref: undefined, handle: null }) } },
    host: { request: api.request },
    relay: { snapshot: () => connection, subscribe: () => () => {} },
    agents: {
      addTool: (tool) => { tools[tool.name] = tool; }, addInstructions() {},
      snapshot: (() => { const value = { agents, running: running.map((pubkey) => ({ pubkey })) }; return () => value; })(),
      subscribe: () => () => {},
    },
    reflect: { get: (name) => (name === "notices" && notices ? { show: async (content, options) => { shown.push({ content, options }); return notice ?? undefined; } } : undefined) },
    conversation: { ui: thread ? { Thread } : {}, publish: async (session, message) => { published.push(message); return "root-1"; } },
    navigation: { open: async (target) => { navigated.push(target); return { status: "opened" }; } },
  };
  apply(ctx);
  let root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globalThis[name];
  });
  return {
    api, fake, tools, shown, published, navigated, threads,
    async open() { await React.act(async () => root.render(h(ctx.page.component, {}))); await settle(() => document.querySelector(".el-agent-button"), "page"); },
    async close() { await React.act(() => root.unmount()); root = createRoot(document.querySelector("main")); },
  };
}

async function settle(condition, label, tries = 30) {
  for (let i = 0; i < tries && !condition(); i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.ok(condition(), `${label}: ${document.querySelector("main")?.textContent.slice(0, 400)}`);
}
const click = (element) => React.act(async () => { element.dispatchEvent(new window.MouseEvent("click", { bubbles: true })); });
const button = (text) => [...document.querySelectorAll("button")].find((item) => item.textContent === text || item.getAttribute("aria-label") === text);
// React was loaded before this jsdom window existed, so it notices typed text through its keyup polyfill.
async function type(element, value) {
  await React.act(async () => {
    element.focus();
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(element, value);
    element.dispatchEvent(new window.Event("input", { bubbles: true }));
    element.dispatchEvent(new window.Event("keyup", { bubbles: true }));
  });
}
const run = (tool, args) => tool.call({ signal: new AbortController().signal }, {}, args);

test("Ask agent: the pill sits after View, opens the agent as a tab and closes it again", async (t) => {
  const p = page(t);
  await p.open();
  const pill = document.querySelector(".el-agent-button");
  assert.equal(pill.closest(".el-agent-toggle").previousElementSibling.classList.contains("el-view-menu"), true);
  assert.equal(pill.textContent, "CAsk agent");
  assert.equal(pill.getAttribute("aria-pressed"), "false");
  assert.equal(document.querySelector("[data-workspace]"), null);
  await click(pill);
  assert.equal(pill.getAttribute("aria-pressed"), "true");
  const tab = document.querySelector("[role=tab][aria-selected=true]");
  assert.equal(tab.textContent, "Coop's Local Agent");
  assert.match(document.querySelector(".el-agent-head").textContent, /^Linear · thread in your DM/);
  // Only agents this Buzz runs are offered, the owner's own first.
  assert.deepEqual([...document.querySelectorAll(".el-agent-picker option")].map((option) => option.textContent), ["Coop's Local Agent", "Second"]);
  await click(pill);
  assert.equal(pill.getAttribute("aria-pressed"), "false");
  assert.equal(document.querySelector("[data-workspace]"), null);
});

test("Ask agent: the DM is created only by the first send, which starts the Linear thread", async (t) => {
  const p = page(t);
  await p.open();
  await click(document.querySelector(".el-agent-button"));
  assert.deepEqual(p.fake.opened, [], "opening the panel creates no DM");
  assert.equal(button("Open in DM"), undefined);
  await click(button("Create an issue"));
  const field = document.querySelector(".el-agent-composer textarea");
  assert.equal(field.value, "Create an issue: ");
  await type(field, "Create an issue: Add UTM tracking to the pricing page");
  await click(button("Send"));
  await settle(() => document.querySelector("[data-thread]"), "thread");
  assert.deepEqual(p.fake.opened, ["agent-1"]);
  assert.deepEqual(p.published, [{ channelId: "dm-1", text: "Create an issue: Add UTM tracking to the pricing page", recipients: ["agent-1"], references: [], attachments: [], picks: {} }]);
  assert.deepEqual({ ...p.threads.at(-1), session: undefined }, { session: undefined, scope: "https://relay.test:me", channelId: "dm-1", channelName: "Coop's Local Agent", messageId: "root-1" });
  assert.deepEqual(JSON.parse(localStorage.getItem(AGENT_STORAGE)).threads, { "https://relay.test:me agent-1": { channelId: "dm-1", rootId: "root-1" } });
  await click(button("Open in DM"));
  assert.deepEqual(p.navigated, [{ version: 1, kind: "conversation", scope: { communityOrigin: "https://relay.test", viewer: "me" }, channelId: "dm-1", messageId: "root-1", threadRootId: "root-1" }]);
});

test("Ask agent: an existing DM is reused for the first message, without opening it again", async (t) => {
  const p = page(t, { dm: true });
  await p.open();
  await click(document.querySelector(".el-agent-button"));
  await click(button("What’s blocked?"));
  await click(button("Send"));
  await settle(() => document.querySelector("[data-thread]"), "thread");
  assert.deepEqual(p.fake.opened, []);
  assert.equal(p.published[0].channelId, "dm-1");
});

test("Ask agent: with no agent running in this Buzz the tab says so", async (t) => {
  const p = page(t, { running: [] });
  await p.open();
  await click(document.querySelector(".el-agent-button"));
  assert.match(document.querySelector(".el-agent-panel").textContent, /No agent is running in this Buzz/);
  assert.equal(document.querySelector(".el-agent-composer"), null);
});

test("Ask agent on older Buzz: without the embedded thread the pill opens the DM, never a panel", async (t) => {
  const p = page(t, { thread: false, dm: true });
  await p.open();
  const pill = document.querySelector(".el-agent-button");
  assert.equal(pill.hasAttribute("aria-pressed"), false);
  await click(pill);
  assert.equal(document.querySelector("[data-workspace]"), null);
  assert.deepEqual(p.navigated, [{ version: 1, kind: "conversation", scope: { communityOrigin: "https://relay.test", viewer: "me" }, channelId: "dm-1" }]);
});

test("Ask agent on older Buzz without a DM yet: a note instead of creating one", async (t) => {
  const p = page(t, { thread: false });
  await p.open();
  await click(document.querySelector(".el-agent-button"));
  assert.equal(p.navigated.length, 0);
  assert.equal(p.fake.opened.length, 0);
  assert.match(document.querySelector(".el-agent-note").textContent, /Message Coop's Local Agent once in Buzz/);
});

test("linear_current_view: scope, view and selection while the page is open; × stops sharing", async (t) => {
  const p = page(t);
  const view = async () => JSON.parse(await run(p.tools.linear_current_view, {}));
  assert.deepEqual(await view(), { shared: false, reason: "The Linear page is not open." });
  await p.open();
  assert.deepEqual(await view(), { shared: true, scope: { type: "my_issues" }, view: "list", search: null, selectedIssue: null });
  await click(button("Board"));
  assert.equal((await view()).view, "board");
  await click(document.querySelector(".el-agent-button"));
  assert.equal(document.querySelector("[data-context]").textContent, "Viewing My issues board×");
  await click(button("Stop sharing what you are viewing"));
  assert.deepEqual(await view(), { shared: false, reason: "The owner stopped sharing their Linear view." });
  await click(button("Share what you are viewing"));
  assert.equal((await view()).shared, true);
  await p.close();
  assert.equal((await view()).shared, false);
});

test("viewLabel: an open issue first, then a search, then the board or list", () => {
  assert.equal(viewLabel({ team: { name: "Growth" }, view: "board", search: "", selectedIssue: null }), "Viewing Growth board");
  assert.equal(viewLabel({ team: null, view: "list", search: "utm", selectedIssue: null }), "Viewing search “utm”");
  assert.equal(viewLabel({ team: null, view: "list", search: "", selectedIssue: { identifier: "GRO-1449" } }), "Viewing GRO-1449");
});

test("localAgents: only running agents, the viewer's own first; hosts without running keep the viewer's own", () => {
  const agents = [{ pubkey: "a", owner: "them" }, { pubkey: "b", owner: "me" }, { pubkey: "c", owner: "me", deleting: true }];
  assert.deepEqual(localAgents({ agents, running: [{ pubkey: "a" }, { pubkey: "b" }, { pubkey: "c" }] }, "me").map((agent) => agent.pubkey), ["b", "a"]);
  assert.deepEqual(localAgents({ agents }, "me").map((agent) => agent.pubkey), ["b"]);
  assert.deepEqual(localAgents(null, "me"), []);
});

test("linear_create_issue: asks first with the issue's team, state and priority, then creates and refreshes the board", async (t) => {
  const p = page(t);
  await p.open();
  const before = p.api.names().filter((name) => name === "Assigned").length;
  const result = JSON.parse(await run(p.tools.linear_create_issue, { teamId: GROWTH, title: " Add UTM tracking to the pricing page ", stateId: BACKLOG, priority: 2 }));
  assert.deepEqual(p.shown[0].content, {
    title: "Create GRO issue “Add UTM tracking to the pricing page” in Growth?",
    description: "Backlog · High priority · no assignee",
    actions: [{ id: "cancel", label: "Cancel" }, { id: "allow", label: "Allow", prominent: true }],
  });
  assert.ok(p.shown[0].options.signal instanceof AbortSignal);
  assert.deepEqual(p.api.requests.find((item) => item.name === "CreateIssue").variables.input,
    { teamId: GROWTH, title: "Add UTM tracking to the pricing page", stateId: BACKLOG, priority: 2 });
  assert.equal(result.id, "new-id");
  await settle(() => p.api.names().filter((name) => name === "Assigned").length > before, "the list reads again after the write");
});

for (const [name, answer] of [["Cancel", "cancel"], ["dismissing the notice", null]]) {
  test(`Every write does nothing on ${name}`, async (t) => {
    const p = page(t, { notice: answer });
    const refused = /did not allow this change/;
    await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", assigneeId: PERSON }), refused);
    assert.equal(p.shown[0].content.description, "Team’s default state · No priority · Sam");
    await assert.rejects(run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Looks good" }), refused);
    assert.deepEqual(p.shown[1].content, { title: "Comment on GRO-1449?", description: "“Looks good”", actions: p.shown[1].content.actions });
    await assert.rejects(run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: REVIEW }), refused);
    assert.deepEqual(p.shown[2].content.title, "Move GRO-1449 to In Review?");
    assert.equal(p.api.names().some((item) => ["CreateIssue", "AddComment", "UpdateIssueState"].includes(item)), false);
  });
}

test("Writes refuse when Buzz cannot ask the owner (no notices)", async (t) => {
  const p = page(t, { notices: false });
  await assert.rejects(run(p.tools.linear_add_comment, { issueId: ISSUE, body: "Hi" }), /cannot ask the owner/);
  assert.equal(p.api.names().includes("AddComment"), false);
});

test("linear_add_comment and linear_set_issue_state write after Allow", async (t) => {
  const p = page(t);
  const comment = JSON.parse(await run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: " Shipped. " }));
  assert.deepEqual(p.api.requests.find((item) => item.name === "AddComment").variables, { issueId: ISSUE, body: "Shipped." });
  assert.equal(comment.issue, "GRO-1449");
  const moved = JSON.parse(await run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: REVIEW }));
  assert.equal(moved.state.id, REVIEW);
  await assert.rejects(run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: GROWTH }), /not a workflow state of Growth/);
});

test("linear_list_teams: ids, keys, membership and states", async (t) => {
  const p = page(t);
  assert.deepEqual(JSON.parse(await run(p.tools.linear_list_teams, {})), [{ id: GROWTH, key: "GRO", name: "Growth", member: true,
    states: [{ id: BACKLOG, name: "Backlog", type: "backlog" }, { id: REVIEW, name: "In Review", type: "started" }] }]);
});

test("Create and comment inputs are validated before anything is read or asked", () => {
  assert.throws(() => createIssueInput({ teamId: "GRO", title: "x" }), /teamId must be a team UUID/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "  " }), /title must contain 1-255/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x".repeat(256) }), /title must contain 1-255/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", priority: 5 }), /priority must be 0/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", stateId: "Backlog" }), /stateId must be/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", assigneeId: "sam" }), /assigneeId must be/);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", description: 3 }), /description must be text/);
  assert.deepEqual(createIssueInput({ teamId: GROWTH, title: " x ", description: "  " }), { teamId: GROWTH, title: "x" });
  assert.throws(() => commentInput({ issueId: "not an id", body: "x" }), /issueId must be/);
  assert.throws(() => commentInput({ issueId: "GRO-1", body: " " }), /body must contain/);
  assert.deepEqual(commentInput({ issueId: " GRO-1 ", body: " hi " }), { issueId: "GRO-1", body: "hi" });
});
