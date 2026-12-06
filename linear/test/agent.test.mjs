// Ask agent on the Linear page and the agent's Linear tools, against fakes of Buzz's APIs.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, commentInput, createIssueInput, localAgents, noticeText, viewLabel, AGENT_BETA_STORAGE, AGENT_STORAGE, CONFIRM_TIMEOUT_MS } from "../plugin.js";

const h = React.createElement;
const GROWTH = "11111111-1111-4111-8111-111111111111";
const BACKLOG = "22222222-2222-4222-8222-222222222222";
const REVIEW = "33333333-3333-4333-8333-333333333333";
const ISSUE = "44444444-4444-4444-8444-444444444444";
const PERSON = "55555555-5555-4555-8555-555555555555";
// Labels and projects for the label, project and user tools: the team's own label, a workspace label, a group and its
// label, another team's label, and the team's project and another team's.
const LABEL_TEAM = "66666666-6666-4666-8666-666666666661";
const LABEL_WORKSPACE = "66666666-6666-4666-8666-666666666662";
const LABEL_GROUP = "66666666-6666-4666-8666-666666666663";
const LABEL_CHILD = "66666666-6666-4666-8666-666666666664";
const LABEL_OTHER_TEAM = "66666666-6666-4666-8666-666666666665";
const PROJECT = "77777777-7777-4777-8777-777777777771";
const PROJECT_OTHER_TEAM = "77777777-7777-4777-8777-777777777772";
const GROWTH_LABELS = [
  { id: LABEL_TEAM, name: "Checkout", isGroup: false, parent: null },
  { id: LABEL_GROUP, name: "Surface", isGroup: true, parent: null },
  { id: LABEL_CHILD, name: "Web", isGroup: false, parent: { name: "Surface" } },
];
const WORKSPACE_LABELS = [{ id: LABEL_WORKSPACE, name: "Customer request", isGroup: false, parent: null }];

function linearApi() {
  const issue = { id: ISSUE, identifier: "GRO-1449", title: "Fix pricing page", url: "https://linear.app/el/issue/GRO-1449", updatedAt: new Date().toISOString(),
    sortOrder: 1, priorityLabel: "No priority", state: { id: BACKLOG, name: "Backlog", type: "backlog", position: 0 }, team: { id: GROWTH, key: "GRO", name: "Growth" } };
  const team = { id: GROWTH, name: "Growth", key: "GRO", states: { nodes: [{ id: BACKLOG, name: "Backlog", type: "backlog", position: 0 }, { id: REVIEW, name: "In Review", type: "started", position: 1 }] } };
  const requests = [];
  // What the last CreateIssue asked for, so its readback shows the project and labels Linear set (`readbackDrops` labels it leaves out).
  const store = { created: null, readbackDrops: [] };
  const allLabels = [...GROWTH_LABELS, ...WORKSPACE_LABELS, { id: LABEL_OTHER_TEAM, name: "Other team's", isGroup: false, parent: null }];
  const listPage = (nodes) => ({ nodes, pageInfo: { hasNextPage: false } });
  const reply = (data) => ({ status: 200, body: JSON.stringify({ data }) });
  async function request({ body }) {
    const { query, variables } = JSON.parse(body);
    const name = /^\s*(?:query|mutation) (\w+)/.exec(query)[1];
    requests.push({ name, variables, query });
    switch (name) {
      case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: GROWTH }] } }, teams: { nodes: [team] } });
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: { nodes: [issue], pageInfo: { hasNextPage: false } } } });
      case "IssueTarget": return reply({ issue: { id: ISSUE, identifier: "GRO-1449", title: issue.title, state: issue.state, team: { id: GROWTH, key: "GRO", name: "Growth", states: team.states } } });
      case "AssigneeName": return reply({ user: { id: PERSON, displayName: "Sam", active: true } });
      case "CreateIssue": store.created = variables.input;
        return reply({ issueCreate: { success: true, issue: { ...issue, id: "new-id", identifier: "GRO-1490", title: variables.input.title } } });
      case "TeamLabels": return reply({ team: variables.teamId === GROWTH ? { id: GROWTH, name: "Growth", labels: listPage(GROWTH_LABELS) } : null,
        issueLabels: listPage(WORKSPACE_LABELS) });
      case "TeamProjects": return reply({ team: variables.teamId === GROWTH
        ? { id: GROWTH, name: "Growth", projects: { nodes: [{ id: PROJECT, name: "Website refresh", state: "started" }], pageInfo: { hasNextPage: true } } } : null });
      // Linear's users carry more than the tool asks for: none of it reaches the agent.
      case "ActiveUsers": return reply({ users: listPage([{ id: PERSON, name: "Sam Example", displayName: "Sam", email: "sam@example.com" }]) });
      case "AddComment": return reply({ commentCreate: { success: true, comment: { id: "c1", body: variables.body, url: "https://linear.app/c1", createdAt: "now" } } });
      case "UpdateIssueState": return reply({ issueUpdate: { success: true, issue: { ...issue, state: { id: REVIEW, name: "In Review" } } } });
      case "Issue": {
        const created = variables.id === "new-id" ? store.created : null;
        return reply({ issue: { ...issue, id: variables.id, state: { id: REVIEW, name: "In Review" },
          project: created?.projectId === PROJECT ? { name: "Website refresh" } : null,
          labels: { nodes: (created?.labelIds ?? []).filter((id) => !store.readbackDrops.includes(id)).map((id) => ({ name: allLabels.find((label) => label.id === id).name })) } } });
      }
      default: return reply({});
    }
  }
  return { request, requests, store, names: () => requests.map((item) => item.name) };
}

/**
 * Buzz's relay session as Linear sees it: channels, and directMessages.open that creates the DM. The channel methods
 * use `this`, so a detached call fails as it could in Buzz; `calls` counts what Linear asked of the channel list.
 */
function fakeSession({ dm = false, loading = false } = {}) {
  const listeners = new Set();
  const calls = { list: 0, subscribeList: 0, ensureList: 0 };
  const opened = [];
  const channels = {
    value: { status: loading ? "loading" : "ready", channels: dm ? [{ id: "dm-1", channelType: "dm", participants: ["agent-1"] }] : [] },
    listeners,
    list() { calls.list += 1; return this.value; },
    ensureList() { calls.ensureList += 1; },
    subscribeList(listener) { calls.subscribeList += 1; this.listeners.add(listener); return () => this.listeners.delete(listener); },
    finishLoading(extra) {
      this.value = { status: "ready", channels: [...this.value.channels, ...extra] };
      for (const listener of [...this.listeners]) listener();
    },
  };
  return {
    opened, calls, channels,
    session: {
      viewer: "me",
      channels,
      directMessages: {
        async open([pubkey]) {
          opened.push(pubkey);
          channels.value = { status: "ready", channels: [...channels.value.channels, { id: "dm-1", channelType: "dm", participants: [pubkey] }] };
          for (const listener of listeners) listener();
          return "dm-1";
        },
      },
    },
  };
}

const coop = { pubkey: "agent-1", name: "Coop's Local Agent", owner: "me" };
function page(t, { agents = [coop, { pubkey: "agent-2", name: "Second", owner: "me" }, { pubkey: "hosted", name: "Hosted", owner: "me" }],
  running = ["agent-1", "agent-2"], thread = true, notice = "allow", dm = false, loading = false, notices = true, beta = true } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  if (beta) localStorage.setItem(AGENT_BETA_STORAGE, JSON.stringify({ me: true }));
  const api = linearApi();
  const fake = fakeSession({ dm, loading });
  const disposers = [];
  const connection = { status: "ready", scope: "https://relay.test:me", session: fake.session };
  const tools = {};
  const instructions = [];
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
      addTool: (tool) => { tools[tool.name] = tool; }, addInstructions: (value) => { instructions.push(value); },
      snapshot: (() => { const value = { agents, running: running.map((pubkey) => ({ pubkey })) }; return () => value; })(),
      subscribe: () => () => {},
    },
    effect: (setup) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
    // `notice` is the answer, or a function (content, options) => Promise for notices that take their time.
    reflect: { get: (name) => (name === "notices" && notices ? { show: async (content, options) => {
      shown.push({ content, options });
      return typeof notice === "function" ? notice(content, options) : notice ?? undefined;
    } } : undefined) },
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
    api, fake, tools, instructions, shown, published, navigated, threads,
    deactivate() { for (const dispose of disposers.splice(0).reverse()) dispose(); },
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
const run = (tool, args, context = {}) => tool.call({ signal: new AbortController().signal }, context, args);
const thenSettled = () => new Promise((resolve) => setImmediate(resolve));
async function until(condition, label) {
  for (let i = 0; i < 50 && !condition(); i += 1) await thenSettled();
  assert.ok(condition(), label);
}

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

test("Ask agent: no button when no agent of yours runs in this Buzz", async (t) => {
  const p = page(t, { running: [], beta: false });
  await p.open().catch(() => {});
  await settle(() => document.querySelector(".el-view-menu"), "view menu");
  assert.equal(document.querySelector(".el-agent-button"), null);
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

test("linear_current_view: shares only with the owner's Linear thread while the Ask agent tab is open; × stops sharing", async (t) => {
  const p = page(t);
  const fromThread = { channel: "dm-1", root: "root-1" };
  const view = async (context = fromThread) => JSON.parse(await run(p.tools.linear_current_view, {}, context));
  assert.deepEqual(await view(), { shared: false, reason: "The Linear page is not open." });
  await p.open();
  assert.deepEqual(await view(), { shared: false, reason: "The owner's Ask agent tab in Linear is not open." }, "nothing is shared by default");
  await click(button("Board"));
  await click(document.querySelector(".el-agent-button"));
  assert.equal((await view()).shared, false, "no Linear thread yet");
  await click(button("What’s blocked?"));
  await click(button("Send"));
  await settle(() => document.querySelector("[data-thread]"), "thread");
  assert.deepEqual(await view(), { shared: true, scope: { type: "my_issues" }, view: "board", search: null, selectedIssue: null });
  assert.equal((await view({ channel: "dm-1", root: "elsewhere" })).shared, false);
  assert.deepEqual(await view({ channel: "general", root: "root-1" }), { shared: false,
    reason: "The view is shared only with the owner's Linear thread in their DM with this agent, and this request came from elsewhere." });
  assert.equal(document.querySelector("[data-context]").textContent, "Viewing My issues board×");
  await click(button("Stop sharing what you are viewing"));
  assert.deepEqual(await view(), { shared: false, reason: "The owner stopped sharing their Linear view." });
  await click(button("Share what you are viewing"));
  assert.equal((await view()).shared, true);
  await click(document.querySelector(".el-agent-button"));
  assert.deepEqual(await view(), { shared: false, reason: "The owner's Ask agent tab in Linear is not open." });
  await p.close();
  assert.equal((await view()).shared, false);
});

test("Ask agent is off until the person's first click on its button; View → Turn off Ask agent turns it off again", async (t) => {
  const p = page(t, { beta: false, dm: true });
  await p.open();
  // The button shows without any opt-in, after View, and no View item mentions a beta.
  const pill = document.querySelector(".el-agent-button");
  assert.equal(pill.closest(".el-agent-toggle").previousElementSibling.classList.contains("el-view-menu"), true);
  assert.equal(pill.getAttribute("aria-pressed"), "false");
  assert.doesNotMatch(document.querySelector(".el-view-menu").textContent, /Try Ask agent|beta|Turn off Ask agent/);
  assert.equal(document.querySelector("[data-workspace]"), null);
  assert.deepEqual(p.fake.calls, { list: 0, subscribeList: 0, ensureList: 0 }, "no channel subscription before the first click");
  const off = { message: "Linear: Ask agent is off for this person; nothing was changed. They can turn it on with the Ask agent button on the Linear page." };
  const offShared = "Ask agent is off for this person; nothing was shared. They can turn it on with the Ask agent button on the Linear page.";
  const refusesAll = async () => {
    await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New" }), off);
    await assert.rejects(run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Hi" }), off);
    await assert.rejects(run(p.tools.linear_list_teams, {}), { message: `Linear: ${offShared}` });
    for (const name of ["linear_list_labels", "linear_list_projects", "linear_list_users"]) {
      await assert.rejects(run(p.tools[name], { teamId: GROWTH }), { message: `Linear: ${offShared}` });
    }
    assert.deepEqual(JSON.parse(await run(p.tools.linear_current_view, {}, { channel: "dm-1", root: "root-1" })), { shared: false, reason: offShared });
  };
  await refusesAll();
  assert.equal(p.shown.length, 0);
  assert.deepEqual(p.api.names().filter((name) => name !== "Assigned" && name !== "WorkflowStates"), []);
  // The existing move tool still works, and asks first.
  await run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: REVIEW });
  assert.equal(p.shown.length, 1);

  // The first click turns Ask agent on for this person, remembered, and opens the panel; the tools work.
  await click(pill);
  assert.deepEqual(JSON.parse(localStorage.getItem(AGENT_BETA_STORAGE)), { me: true });
  assert.ok(document.querySelector("[data-workspace]"));
  assert.equal(document.querySelector(".el-agent-button").getAttribute("aria-pressed"), "true");
  assert.ok(JSON.parse(await run(p.tools.linear_list_teams, {})).length);

  // Turn off is View's first item while on: it closes the panel, forgets the choice and the tools refuse again.
  const turnOff = document.querySelector(".el-view-menu .el-menu-item");
  assert.equal(turnOff.textContent, "Turn off Ask agent");
  await click(turnOff);
  assert.equal(document.querySelector("[data-workspace]"), null);
  assert.deepEqual(JSON.parse(localStorage.getItem(AGENT_BETA_STORAGE)), {});
  assert.equal(button("Turn off Ask agent"), undefined);
  assert.equal(document.querySelector(".el-agent-button").getAttribute("aria-pressed"), "false", "the button stays, ready to turn it on again");
  await refusesAll();
});

test("Ask agent: the first send waits for Buzz's channel list, so an existing DM is reused, not opened again", async (t) => {
  const p = page(t, { loading: true });
  await p.open();
  await click(document.querySelector(".el-agent-button"));
  await click(button("What’s blocked?"));
  await click(button("Send"));
  assert.equal(p.published.length, 0, "nothing is sent while the list loads");
  await React.act(async () => p.fake.channels.finishLoading([{ id: "dm-old", channelType: "dm", participants: ["agent-1"] }]));
  await settle(() => document.querySelector("[data-thread]"), "thread");
  assert.deepEqual(p.fake.opened, []);
  assert.equal(p.published[0].channelId, "dm-old");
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

const ACTIONS = [{ id: "cancel", label: "Cancel" }, { id: "allow", label: "Allow", prominent: true }];

test("linear_create_issue: asks first with the team key first, where it was asked, and the description; then creates and refreshes", async (t) => {
  const p = page(t, { dm: true });
  await p.open();
  const before = p.api.names().filter((name) => name === "Assigned").length;
  const result = JSON.parse(await run(p.tools.linear_create_issue, { teamId: GROWTH, title: " Add UTM tracking to the pricing page ", stateId: BACKLOG, priority: 2,
    description: "Tag every pricing link\n\nwith utm_source." }, { channel: "dm-1", root: "root-1" }));
  assert.deepEqual(p.shown[0].content, {
    title: "GRO · Create issue “Add UTM tracking to the pricing page”?",
    description: "Asked in DM with Coop's Local Agent · Growth · Backlog · High priority · no assignee · Description: “Tag every pricing link with utm_source.”",
    actions: ACTIONS,
  });
  assert.ok(p.shown[0].options.signal instanceof AbortSignal);
  assert.deepEqual(p.api.requests.find((item) => item.name === "CreateIssue").variables.input,
    { teamId: GROWTH, title: "Add UTM tracking to the pricing page", description: "Tag every pricing link\n\nwith utm_source.", stateId: BACKLOG, priority: 2 });
  assert.equal(result.id, "new-id");
  await settle(() => p.api.names().filter((name) => name === "Assigned").length > before, "the list reads again after the write");
});

test("Notices quote the first 300 characters of a description or comment and say how many more there are", async (t) => {
  const p = page(t, { notice: "cancel" });
  const long = `${"a".repeat(299)} ${"b".repeat(400)}`;
  await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", description: long }, { channel: "general" }), /did not allow/);
  assert.equal(p.shown[0].content.description,
    `Asked in a conversation this Buzz cannot name · Growth · Team’s default state · No priority · no assignee · Description: “${"a".repeat(299)}” … 400 more characters not shown`);
  await assert.rejects(run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "c".repeat(1_500) }), /did not allow/);
  assert.equal(p.shown[1].content.description, `Asked outside a Buzz conversation · Comment: “${"c".repeat(300)}” … 1,200 more characters not shown`);
  await assert.rejects(run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "c".repeat(2_001) }), /at most 2,000 characters .*shorten it/);
  await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", description: "d".repeat(2_001) }), /at most 2,000 characters .*shorten it/);
  assert.equal(p.shown.length, 2, "a refused body never reaches a notice");
});

for (const [name, answer] of [["Cancel", "cancel"], ["dismissing the notice", null]]) {
  test(`Every write does nothing on ${name}`, async (t) => {
    const p = page(t, { notice: answer });
    const refused = /did not allow this change/;
    await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", assigneeId: PERSON }), refused);
    assert.equal(p.shown[0].content.description, "Asked outside a Buzz conversation · Growth · Team’s default state · No priority · Sam · No description");
    await assert.rejects(run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Looks good" }), refused);
    assert.deepEqual(p.shown[1].content, { title: "GRO-1449 · Comment on “Fix pricing page”?",
      description: "Asked outside a Buzz conversation · Comment: “Looks good”", actions: ACTIONS });
    await assert.rejects(run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: REVIEW }), refused);
    assert.deepEqual(p.shown[2].content, { title: "GRO-1449 · Move to In Review?",
      description: "Asked outside a Buzz conversation · “Fix pricing page” · now Backlog", actions: ACTIONS });
    assert.equal(p.api.names().some((item) => ["CreateIssue", "AddComment", "UpdateIssueState"].includes(item)), false);
  });
}

test("A notice that is never answered is refused after two minutes even if Buzz ignores the signal; a late Allow does nothing", async (t) => {
  let answer;
  const p = page(t, { notice: () => new Promise((resolve) => { answer = resolve; }) });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const call = run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Late" });
  await until(() => p.shown.length === 1, "notice shown");
  t.mock.timers.tick(CONFIRM_TIMEOUT_MS);
  await assert.rejects(call, /did not answer within two minutes.*Nothing was changed/);
  assert.equal(p.shown[0].options.signal.aborted, true, "Buzz is told to close the notice");
  answer("allow");
  await thenSettled();
  assert.equal(p.api.names().includes("AddComment"), false);
});

test("Turning Linear off or updating it while a notice is open refuses the write and closes the notice", async (t) => {
  let answer;
  const p = page(t, { notice: () => new Promise((resolve) => { answer = resolve; }) });
  const call = run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Bye" });
  await until(() => p.shown.length === 1, "notice shown");
  p.deactivate();
  await assert.rejects(call, /turned off or updated before the owner answered.*Nothing was changed/);
  assert.equal(p.shown[0].options.signal.aborted, true);
  answer("allow");
  await thenSettled();
  assert.equal(p.api.names().includes("AddComment"), false);
  await assert.rejects(run(p.tools.linear_set_issue_state, { id: ISSUE, stateId: REVIEW }), /turned off or updated/);
  assert.equal(p.shown.length, 1);
});

test("Cancelling the agent's call while the notice is open refuses it", async (t) => {
  const p = page(t, { notice: () => new Promise(() => {}) });
  const controller = new AbortController();
  const call = p.tools.linear_add_comment.call({ signal: controller.signal }, {}, { issueId: "GRO-1449", body: "Stop" });
  await until(() => p.shown.length === 1, "notice shown");
  controller.abort(new Error("stopped by the agent"));
  await assert.rejects(call, /stopped by the agent/);
  assert.equal(p.shown[0].options.signal.aborted, true);
  assert.equal(p.api.names().includes("AddComment"), false);
});

test("Two writes waiting at once: each Allow approves only its own write", async (t) => {
  const answers = [];
  const p = page(t, { notice: () => new Promise((resolve) => { answers.push(resolve); }) });
  const first = run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "First" });
  const second = run(p.tools.linear_add_comment, { issueId: "GRO-1449", body: "Second" });
  await until(() => answers.length === 2, "two notices");
  assert.deepEqual(p.shown.map((item) => item.content.description), ["Asked outside a Buzz conversation · Comment: “First”", "Asked outside a Buzz conversation · Comment: “Second”"]);
  answers[1]("cancel");
  await assert.rejects(second, /did not allow/);
  answers[0]("allow");
  await first;
  assert.deepEqual(p.api.requests.filter((item) => item.name === "AddComment").map((item) => item.variables.body), ["First"]);
});

test("Notice text is cleaned: control, zero-width and bidi characters go, whitespace collapses, untrusted text is shortened", () => {
  assert.equal(noticeText("Fix\u202e gnp.exe\u200b\n\n  now\u00a0\u00a0ok\u0007"), "Fix gnp.exe now ok");
  assert.equal(noticeText("x".repeat(200), 80), `${"x".repeat(79)}…`);
  assert.equal(noticeText("😀".repeat(100), 80).length, 79 * 2 + 1, "never splits a character");
});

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
  for (const title of ["Fix\u202etxt.exe", "Fix\u200btypo", "Two\nlines", "Bell\u0007", "Isolate\u2066x\u2069"]) {
    assert.throws(() => createIssueInput({ teamId: GROWTH, title }), /title must not contain line breaks, control, invisible or text-direction characters/, JSON.stringify(title));
  }
  assert.throws(() => commentInput({ issueId: "GRO-1", body: "x".repeat(2_001) }), /at most 2,000 characters/);
  assert.equal(commentInput({ issueId: "GRO-1", body: "x".repeat(2_000) }).body.length, 2_000);
  assert.deepEqual(createIssueInput({ teamId: GROWTH, title: " x ", description: "  " }), { teamId: GROWTH, title: "x" });
  assert.throws(() => commentInput({ issueId: "not an id", body: "x" }), /issueId must be/);
  assert.throws(() => commentInput({ issueId: "GRO-1", body: " " }), /body must contain/);
  assert.deepEqual(commentInput({ issueId: " GRO-1 ", body: " hi " }), { issueId: "GRO-1", body: "hi" });
});

test("Instructions: the team's skills by name, then the rules that hold without them, within Buzz's 4 KB limit", (t) => {
  const p = page(t);
  assert.equal(p.instructions.length, 1);
  const [{ id, text }] = p.instructions;
  assert.equal(id, "linear-tools");
  // Buzz refuses instructions over 4 KB, which would fail activation (agents/service.ts INSTRUCTIONS_TEXT_LIMIT).
  assert.ok(new TextEncoder().encode(text).length < 4096);
  for (const part of ["linear-operations skill", "internal-research skill", "never work from a remembered or copied version",
    "If you cannot load it, say so", "which sources you searched and which you did not", "linking them is left to the owner",
    "linear_search_issues", "linear_get_issue", "set only labels the skill allows", "never guessing a person", "leave that to the owner"]) {
    assert.ok(text.includes(part), part);
  }
});

test("Tool descriptions point at the rule each serves", (t) => {
  const p = page(t);
  assert.match(p.tools.linear_search_issues.description, /before proposing a new issue to find duplicates and related issues/);
  assert.match(p.tools.linear_get_issue.description, /quote what an issue says from this/);
  assert.match(p.tools.linear_create_issue.description, /only after a duplicate check with linear_search_issues; write it intent-first/);
  assert.match(p.tools.linear_list_users.description, /never pick a person from a similar name/);
  assert.match(p.tools.linear_list_projects.description, /never guess one/);
});

test("linear_list_labels: the team's labels and the workspace's, with groups marked; a team UUID only", async (t) => {
  const p = page(t);
  assert.deepEqual(JSON.parse(await run(p.tools.linear_list_labels, { teamId: GROWTH })), {
    team: { id: GROWTH, name: "Growth" }, more: false,
    labels: [
      { id: LABEL_TEAM, name: "Checkout", group: null, isGroup: false },
      { id: LABEL_GROUP, name: "Surface", group: null, isGroup: true },
      { id: LABEL_CHILD, name: "Web", group: "Surface", isGroup: false },
      { id: LABEL_WORKSPACE, name: "Customer request", group: null, isGroup: false },
    ],
  });
  await assert.rejects(run(p.tools.linear_list_labels, { teamId: "GRO" }), { message: "Linear: teamId must be a team UUID from linear_list_teams." });
  await assert.rejects(run(p.tools.linear_list_labels, { teamId: ISSUE }), { message: "Linear: teamId is not a team this Linear key can read." });
});

test("linear_list_projects and linear_list_users: ids and names only, and whether Linear has more", async (t) => {
  const p = page(t);
  assert.deepEqual(JSON.parse(await run(p.tools.linear_list_projects, { teamId: GROWTH })),
    { team: { id: GROWTH, name: "Growth" }, more: true, projects: [{ id: PROJECT, name: "Website refresh", state: "started" }] });
  // Active users only (the query's filter), and no email address reaches the agent.
  assert.deepEqual(JSON.parse(await run(p.tools.linear_list_users, {})), { more: false, users: [{ id: PERSON, name: "Sam Example", displayName: "Sam" }] });
  assert.match(p.api.requests.find((item) => item.name === "ActiveUsers").query, /active: \{ eq: true \}/);
  assert.doesNotMatch(p.api.requests.find((item) => item.name === "ActiveUsers").query, /email/);
});

test("linear_create_issue with a project and labels: the Allow notice names them, Linear gets their ids, the readback shows them", async (t) => {
  const p = page(t);
  const result = JSON.parse(await run(p.tools.linear_create_issue, { teamId: GROWTH, title: "Show the plan picker on checkout",
    projectId: PROJECT, labelIds: [LABEL_TEAM, LABEL_CHILD, LABEL_WORKSPACE] }));
  assert.equal(p.shown[0].content.description,
    "Asked outside a Buzz conversation · Growth · Team’s default state · No priority · no assignee · Project: Website refresh · Labels: Checkout, Surface/Web, Customer request · No description");
  assert.deepEqual(p.api.requests.find((item) => item.name === "CreateIssue").variables.input,
    { teamId: GROWTH, title: "Show the plan picker on checkout", projectId: PROJECT, labelIds: [LABEL_TEAM, LABEL_CHILD, LABEL_WORKSPACE] });
  assert.deepEqual(result.project, { name: "Website refresh" });
  assert.deepEqual(result.labels.nodes.map((label) => label.name), ["Checkout", "Web", "Customer request"]);
});

test("linear_create_issue refuses a label or project the team cannot use, before asking the owner", async (t) => {
  const p = page(t);
  const refused = async (args, message) => {
    await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", ...args }), { message: `Linear: ${message}` });
  };
  await refused({ labelIds: [ISSUE] }, `labelIds has ${ISSUE}, which is not a label Growth's issues may carry; read them with linear_list_labels.`);
  await refused({ labelIds: [LABEL_TEAM, LABEL_OTHER_TEAM] },
    `labelIds has ${LABEL_OTHER_TEAM}, which is not a label Growth's issues may carry; read them with linear_list_labels.`);
  await refused({ labelIds: [LABEL_GROUP] }, "labelIds has the group Surface, which cannot be set on an issue; pick one of its labels.");
  await refused({ projectId: PROJECT_OTHER_TEAM }, "projectId is not a project of Growth; read them with linear_list_projects.");
  assert.equal(p.shown.length, 0);
  assert.equal(p.api.names().includes("CreateIssue"), false);
});

test("linear_create_issue says so when the readback does not show a label the owner allowed", async (t) => {
  const p = page(t);
  p.api.store.readbackDrops = [LABEL_WORKSPACE];
  await assert.rejects(run(p.tools.linear_create_issue, { teamId: GROWTH, title: "New", labelIds: [LABEL_TEAM, LABEL_WORKSPACE] }),
    { message: "Linear: GRO-1490 was created, but its readback does not show label Customer request." });
});

test("createIssueInput: projectId and labelIds are UUIDs, at most five labels, none repeated", () => {
  assert.deepEqual(createIssueInput({ teamId: GROWTH, title: "x", projectId: PROJECT, labelIds: [LABEL_TEAM] }),
    { teamId: GROWTH, title: "x", projectId: PROJECT, labelIds: [LABEL_TEAM] });
  assert.deepEqual(createIssueInput({ teamId: GROWTH, title: "x", labelIds: [] }), { teamId: GROWTH, title: "x" });
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", projectId: "Website refresh" }), /projectId must be a project UUID from linear_list_projects/);
  const list = /labelIds must be a list of at most 5 label UUIDs from linear_list_labels/;
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", labelIds: LABEL_TEAM }), list);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", labelIds: ["Checkout"] }), list);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", labelIds: Array.from({ length: 6 }, (_, i) => `66666666-6666-4666-8666-66666666667${i}`) }), list);
  assert.throws(() => createIssueInput({ teamId: GROWTH, title: "x", labelIds: [LABEL_TEAM, LABEL_TEAM] }), /labelIds must not repeat a label/);
});
