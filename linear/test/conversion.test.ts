// Characterisation of linear/plugin.js for its move to TypeScript: everything apply() registers with Buzz, and the
// Linear page, a board, an issue panel, the link and message previews and the For you card drawn in fixed states,
// against fixtures/conversion-snapshot.json, recorded from the hand-written plugin.js before the conversion.
// UPDATE_CONVERSION_SNAPSHOT=1 node --test linear/test/conversion.test.mjs rewrites the snapshot (only ever from the
// plugin.js the conversion must match).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { errorMessage, graphqlRequest, host, present } from "./helpers.ts";
import * as plugin from "./plugin.ts";

/** What the test reads of a registration: its component (drawn with the props each test passes) and matchers. */
type Props = Readonly<Record<string, unknown>>;
type Registration = Readonly<{ component: ComponentType<Props> }>;
type Page = Registration & Readonly<{ route: Readonly<{ validate(params: unknown): boolean }> }>;
type Matching = Registration & Readonly<{ matches(url: string): boolean }>;
type Tool = Readonly<{ name: string; call(client: object, context: object, args: object): Promise<string> }>;
type Registered = {
  pages: Page[]; panels: Matching[]; linkPreviews: Matching[]; accessories: Registration[]; tools: Tool[]; instructions: unknown[];
  cards: Registration[]; sections: unknown[]; reflected: string[];
};
/** A tab of the fake panel workspace. */
type WorkspaceItem = Readonly<{ id: string; label: string; content?: ReactNode }>;

process.env.TZ = "UTC";
const h = React.createElement;
const SNAPSHOT = new URL("./fixtures/conversion-snapshot.json", import.meta.url);
const updating = process.env.UPDATE_CONVERSION_SNAPSHOT === "1";
// The snapshot recorded from the plugin: each check's value by its name.
const recorded = (updating ? {} : JSON.parse(readFileSync(SNAPSHOT, "utf8"))) as Record<string, unknown>;
const actual: Record<string, unknown> = {};
function matches(name: string, value: unknown) {
  actual[name] = value;
  if (!updating) assert.deepEqual(value, recorded[name], `${name} differs from the recorded behaviour`);
}
test.after(() => { if (updating) writeFileSync(SNAPSHOT, `${JSON.stringify(actual, null, 2)}\n`); });

// A fixed clock, so every age and date in the markup is the same on every run.
const NOW = Date.parse("2026-12-05T12:00:00.000Z");
const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args: [] | [value: number | string | Date]) { if (args.length) super(args[0]); else super(NOW); }
  static now() { return NOW; }
}
const minute = 60_000;
const at = (ago: number) => new RealDate(NOW - ago).toISOString();

const GROWTH = { id: "11111111-1111-4111-8111-111111111111", key: "GRO", name: "Growth" };
const DESIGN = { id: "66666666-6666-4666-8666-666666666666", key: "DES", name: "Design" };
const states = {
  triage: { id: "s-triage", name: "Triage", type: "triage", position: 0 },
  backlog: { id: "s-backlog", name: "Backlog", type: "backlog", position: 1 },
  todo: { id: "s-todo", name: "Todo", type: "unstarted", position: 2 },
  started: { id: "s-started", name: "In Progress", type: "started", position: 3 },
  review: { id: "s-review", name: "In Review", type: "started", position: 4 },
  done: { id: "s-done", name: "Done", type: "completed", position: 5 },
  canceled: { id: "s-canceled", name: "Canceled", type: "canceled", position: 6 },
};
const teamStates = Object.values(states);
const issue = (n: number, title: string, state: Readonly<{ id: string; name: string; type: string; position: number }>, ago: number, extra = {}) => ({
  id: `id-${n}`, identifier: `GRO-${n}`, title, url: `https://linear.app/el/issue/GRO-${n}/slug`, priorityLabel: n % 2 ? "High" : "No priority",
  updatedAt: at(ago), sortOrder: n * 10, state, team: GROWTH, project: n % 3 ? { name: "Lander" } : null,
  assignee: { id: "me", displayName: "Me" }, labels: { nodes: n % 2 ? [{ name: "Bug" }] : [] }, ...extra,
});
const mine = [
  issue(1, "Confirm the company page sitemap split", states.started, 58 * minute),
  issue(2, "Add the pricing comparison table", states.backlog, 64 * minute),
  issue(3, "Investigate duplicate Slack mentions", states.triage, 2 * 60 * minute),
  issue(4, "Profile page schema", states.review, 3 * 60 * minute),
  issue(5, "Write the coverage post", states.todo, 4 * 60 * minute),
  issue(6, "Fix the signature logo", states.todo, 5 * 60 * minute),
];
const detail = {
  ...mine[0],
  description: "Split the sitemap by **company** and person.\n\nSee GRO-2 and https://linear.app/el/issue/GRO-4/profile.",
  createdAt: at(3 * 24 * 60 * minute),
  comments: { nodes: [{ id: "c1", body: "Looks good, ship it with `code`.", createdAt: "2026-12-04T09:30:00.000Z", user: { displayName: "Sam" } }],
    pageInfo: { hasNextPage: false, endCursor: null } },
  parent: { id: "id-9", identifier: "GRO-9", url: "https://linear.app/el/issue/GRO-9", title: "Company pages" },
  projectMilestone: { id: "m1", name: "Beta", targetDate: "2026-12-20" },
  cycle: { id: "cy1", number: 12, name: null, startsAt: "2026-12-01T00:00:00.000Z", endsAt: "2026-12-14T00:00:00.000Z" },
  relations: { nodes: [{ type: "blocks", relatedIssue: { id: "id-2", identifier: "GRO-2", url: "https://linear.app/el/issue/GRO-2", title: "Add the pricing comparison table" } }] },
  inverseRelations: { nodes: [{ type: "related", issue: { id: "id-5", identifier: "GRO-5", url: "https://linear.app/el/issue/GRO-5", title: "Write the coverage post" } }] },
  teamStates: { states: { nodes: teamStates } },
  history: { nodes: [
    { id: "h1", createdAt: at(2 * 24 * 60 * minute), actor: { displayName: "Sam" }, fromState: { id: "s-backlog", name: "Backlog", type: "backlog" },
      toState: { id: "s-todo", name: "Todo", type: "unstarted" }, fromAssignee: null, toAssignee: { displayName: "Me" } },
    { id: "h2", createdAt: at(26 * 60 * minute), actor: null, fromState: { id: "s-todo", name: "Todo", type: "unstarted" },
      toState: { id: "s-started", name: "In Progress", type: "started" }, fromAssignee: null, toAssignee: null },
  ] },
};

/** A fake Linear answering each operation the plugin sends, by its name. */
function fakeLinear() {
  const requests: Readonly<{ url: string; method: string; headers: unknown; name: string; variables: unknown }>[] = [];
  const reply = (data: unknown) => ({ status: 200, body: JSON.stringify({ data }) });
  const page = (nodes: readonly unknown[]) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });
  async function request({ url, method, headers, body }: { url: string; method: string; headers: unknown; body: string }) {
    const { query, variables } = graphqlRequest(body);
    const name = present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1];
    requests.push({ url, method, headers, name, variables });
    switch (name) {
      case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: GROWTH.id }] } },
        teams: { nodes: [{ ...GROWTH, states: { nodes: teamStates } }, { ...DESIGN, states: { nodes: [states.todo, states.done] } }] } });
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { id: "me", displayName: "Me", assignedIssues: page(mine) } });
      case "TeamIssues": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, issues: page(mine) });
      case "Search": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, searchIssues: page(mine.slice(0, 2)) });
      case "SyncChanges": return reply({ viewer: { id: "me" }, issues: page([]) });
      case "Issue": return reply({ issue: { ...detail, id: variables.id === "GRO-1" ? detail.id : variables.id } });
      case "IssuePreview": return reply({ issue: { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`,
        state: { name: "In Progress", type: "started" }, assignee: { displayName: "Sam" } } });
      default: return reply({});
    }
  }
  return { request, requests };
}

/** Plain data for a registration: functions and React elements by kind, everything else as it is. */
function describe(value: unknown, depth = 0): unknown {
  if (typeof value === "function") return `[function${value.length ? `/${value.length}` : ""}]`;
  if (React.isValidElement(value)) return { element: typeof value.type === "string" ? value.type : "[component]", props: describe(value.props, depth + 1) };
  if (Array.isArray(value)) return value.map((item) => describe(item, depth + 1));
  if (value && typeof value === "object") {
    if (depth > 12) return "[deep]";
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, describe(item, depth + 1)]));
  }
  return value === undefined ? "[undefined]" : value;
}

const agent = { pubkey: "agent-1", name: "Coop", owner: "me" };
function harness(t: TestContext, { key = "lin_api_test", panelUi = false } = {}) {
  Object.assign(globalThis, { Date: FixedDate });
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(window.HTMLElement.prototype, { attachEvent() {}, detachEvent() {} });
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  localStorage.setItem("enrichlayer.linear.last-seen.v1", at(6 * 60 * minute));
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: at(6 * 60 * minute), states: { "id-1": "Todo", "id-2": "Backlog", "id-4": "Todo" } }));
  const api = fakeLinear();
  const registered: Registered = { pages: [], panels: [], linkPreviews: [], accessories: [], tools: [], instructions: [], cards: [], sections: [], reflected: [] };
  const disposers: (() => void)[] = [];
  const channels = {
    list: () => ({ status: "ready", channels: [{ id: "ch-1", name: "general", channelType: "stream" }, { id: "dm-1", channelType: "dm", participants: ["agent-1"] }] }),
    ensureList() {},
    subscribeList: () => () => {},
  };
  const connection = { status: "ready", scope: "https://relay.test:me", session: { viewer: "me", channels, read: async () => [] } };
  function Workspace({ value, select, items, label }: { value: string; select(id: string): void; items: readonly WorkspaceItem[]; label: string }) {
    const current = items.find((item) => item.id === value) ?? items.at(-1);
    return h("div", { "data-workspace": label },
      items.map((item) => h("button", { key: item.id, role: "tab", "aria-selected": item === current, onClick: () => select(item.id) }, item.label)),
      current?.content);
  }
  const ctx = {
    react: React,
    pages: { register: (value: Page) => { registered.pages.push(value); } },
    panels: { register: (value: Matching) => { registered.panels.push(value); }, ...(panelUi ? { ui: { Workspace, useSplit: () => ({ ref: undefined, handle: null }) } } : {}) },
    host: { request: api.request },
    relay: { snapshot: () => connection, subscribe: () => () => {} },
    agents: {
      addTool: (tool: Tool) => { registered.tools.push(tool); },
      addInstructions: (value: unknown) => { registered.instructions.push(value); },
      snapshot: (() => { const value = { agents: [agent], running: [{ pubkey: "agent-1" }] }; return () => value; })(),
      subscribe: () => () => {},
    },
    conversation: {
      ui: {},
      registerLinkPreview: (value: Matching) => { registered.linkPreviews.push(value); },
      registerAccessory: (value: Registration) => { registered.accessories.push(value); },
      publish: async () => "root-1",
    },
    navigation: { open: async () => ({ status: "opened" }) },
    reflect: {
      get: (name: string) => {
        registered.reflected.push(name);
        if (name === "sidebarSections") return { registerCard: (value: Registration) => { registered.cards.push(value); }, register: (value: unknown) => { registered.sections.push(value); } };
        if (name === "notices") return { show: async () => "cancel" };
        return undefined;
      },
    },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  };
  plugin.apply(host(ctx));
  let root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
    Object.assign(globalThis, { Date: RealDate });
  });
  return {
    api, ctx, registered, disposers,
    async render(element: ReactElement) { await React.act(async () => root.render(element)); },
    async fresh() { await React.act(() => root.unmount()); root = createRoot(present(document.querySelector("main"))); },
  };
}

const flush = async () => React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
async function settle(condition: () => unknown, label: string, tries = 60) {
  for (let i = 0; i < tries && !condition(); i += 1) await flush();
  assert.ok(condition(), `${label}: ${document.querySelector("main")?.textContent?.slice(0, 400)}`);
  for (let i = 0; i < 10; i += 1) await flush();
}
const markup = () => present(document.querySelector("main")).innerHTML;
const click = (element: Element) => React.act(async () => { element.dispatchEvent(new window.MouseEvent("click", { bubbles: true })); });
const button = (text: string) => [...document.querySelectorAll("button")].find((item) => item.textContent === text || item.getAttribute("aria-label") === text);

test("plugin.js exports the same names", () => {
  matches("exports", Object.keys(plugin).sort());
  matches("inject", plugin.inject);
});

test("apply registers the same pages, panels, previews, accessories, agent tools, instructions and sidebar card", async (t) => {
  const { registered, disposers, api } = harness(t);
  matches("registrations", describe({ ...registered, tools: registered.tools }));
  matches("effects", disposers.length);
  matches("stylesheet", [...document.head.querySelectorAll("style")].map((style) => style.textContent));
  matches("announced", (JSON.parse(present(localStorage.getItem("enrichlayer.plugin-version:enrichlayer.linear"))) as { semver: string }).semver === plugin.VERSION);
  // What the registrations answer for their inputs.
  const [page] = registered.pages;
  const [panel] = registered.panels;
  const [preview] = registered.linkPreviews;
  matches("matchers", {
    route: ["GRO-1", "gro-12", "GRO", "GRO-1 ", "A1-2"].map((issueId) => page.route.validate({ issue: issueId })).concat(
      page.route.validate({ issue: "GRO-1", in: "panel" }), page.route.validate({ issue: "GRO-1", in: "page" }), page.route.validate({ issue: "GRO-1", other: 1 }), page.route.validate(null)),
    panel: ["https://linear.app/el/issue/GRO-1", "https://linear.app/el/issue/gro-1/slug?x=1", "https://linear.app/el/project/x", "http://linear.app/el/issue/GRO-1"].map(panel.matches),
    preview: ["https://linear.app/el/issue/GRO-1", "https://linear.app/el/issue/GRO-1/x y", "https://linear.app/e.l/issue/GRO-1", "https://example.com/el/issue/GRO-1"].map(preview.matches),
  });
  matches("requests at activation", api.requests.map(({ name }) => name));
});

test("agent tools answer the same without a write", async (t) => {
  const { registered } = harness(t);
  const tools = Object.fromEntries(registered.tools.map((tool) => [tool.name, tool]));
  const run = async (name: string, args: object, context = {}) => {
    try { return { result: await present(tools[name]).call({ signal: new AbortController().signal }, context, args) }; } catch (error) { return { error: errorMessage(error) }; }
  };
  matches("tool results", {
    get: await run("linear_get_issue", { id: "https://linear.app/el/issue/GRO-1/slug" }),
    getBad: await run("linear_get_issue", { id: "not an id" }),
    search: await run("linear_search_issues", { query: " sitemap " }),
    searchEmpty: await run("linear_search_issues", { query: "  " }),
    states: await run("linear_list_workflow_states", {}),
    move: await run("linear_set_issue_state", { id: "x", stateId: "y" }),
    view: await run("linear_current_view", {}),
    teams: await run("linear_list_teams", {}),
    create: await run("linear_create_issue", { teamId: GROWTH.id, title: "New" }),
    comment: await run("linear_add_comment", { issueId: "GRO-1", body: "Hi" }),
  });
});

test("the Linear page without a key: the key form", async (t) => {
  const { registered, render } = harness(t, { key: "" });
  await render(h(registered.pages[0].component, {}));
  await settle(() => document.querySelector("#enrichlayer-linear-key"), "key form");
  matches("page without a key", markup());
});

test("the Linear page with a key: the list of my issues, then the board, then a search", async (t) => {
  const { registered, render, api } = harness(t);
  await render(h(registered.pages[0].component, {}));
  await settle(() => document.querySelectorAll(".el-issue-row").length === mine.length, "list");
  matches("page list", markup());
  await click(present(button("Board")));
  await settle(() => document.querySelector("[aria-label='Linear kanban board']"), "board");
  matches("page board", markup());
  // The board's lanes after hiding one from its lane menu, if the board offers one.
  const hide = [...document.querySelectorAll("button")].find((item) => /^Hide /.test(String(item.textContent)) || /^Hide /.test(item.getAttribute("aria-label") ?? ""));
  if (hide) { await click(hide); await settle(() => true, "hidden lane"); }
  matches("page board with a hidden lane", markup());
  matches("board prefs", localStorage.getItem("enrichlayer.linear.board-prefs.v1"));
  matches("requests on the page", api.requests.map(({ name, variables }) => [name, variables]));
});

test("the Linear page opened on an issue route, with Buzz's panel workspace", async (t) => {
  const { registered, render } = harness(t, { panelUi: true });
  await render(h(registered.pages[0].component, { navigation: { target: { route: { params: { issue: "GRO-1", in: "panel" } } } } }));
  await settle(() => document.querySelector("[data-workspace]") && document.querySelectorAll(".el-issue-row").length && /Split the sitemap/.test(String(document.body.textContent)), "panel");
  matches("page with the issue panel", markup());
  await click(present(button("Ask Coop")));
  await settle(() => true, "agent");
  matches("page with the agent tab", markup());
});

test("the issue panel, the link preview, the message accessory and the For you card", async (t) => {
  const { registered, render, fresh } = harness(t);
  await render(h(registered.panels[0].component, { target: "https://linear.app/el/issue/GRO-1/slug" }));
  await settle(() => /Split the sitemap/.test(String(document.body.textContent)), "issue panel");
  matches("issue panel", markup());
  await fresh();
  await render(h(registered.panels[0].component, { target: "https://example.com/" }));
  matches("issue panel for another link", markup());
  await fresh();
  await render(h(registered.linkPreviews[0].component, { url: "https://linear.app/el/issue/GRO-7/x", open: () => true }));
  await settle(() => document.querySelector("a[data-el-linear-preview]"), "link preview");
  matches("link preview", markup());
  await fresh();
  const message = { id: "m1", content: "Working on GRO-11, GRO-12 and GRO-13, see GRO-14 and `GRO-15` plus https://linear.app/el/issue/GRO-16/x", tags: [] };
  await render(h(registered.accessories[0].component, { message, open: () => true }));
  await settle(() => document.querySelectorAll("a[data-el-linear-preview]").length >= 3, "message previews");
  matches("message accessory", markup());
  await fresh();
  const rows: unknown[] = [];
  const Row = (props: { label: string; icon?: ReactNode; trailing?: string }) => { rows.push(describe(props)); return h("div", { "data-row": props.label }, props.icon, props.label, props.trailing); };
  await render(h(registered.cards[0].component, { Row }));
  await settle(() => document.querySelectorAll("[data-row]").length > 1, "for you");
  matches("for you card", markup());
  matches("for you rows", rows.slice(-6));
});
