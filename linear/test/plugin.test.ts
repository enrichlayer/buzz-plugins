import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import type { Variables } from "./helpers.ts";
import { apply, boardScopeKey, browseRequest, caughtUpStates, forYouAge, forYouChange, forYouChangeText, forYouSummary, FOR_YOU_LIMIT, BROWSE_ISSUE_LIMIT, readBoardPrefs, teamChoices, teamLabel, withLaneHidden } from "./plugin.ts";

const minute = 60_000;
const at = (ago: number) => new Date(Date.now() - ago).toISOString();
/** What changed on an issue since the person caught up (the plugin's ForYouChange). */
type Change = Parameters<typeof forYouChangeText>[1];
const issue = (n: number, title: string, [name, type]: readonly string[], ago: number) => ({
  id: `id-${n}`, identifier: `GRO-${n}`, title, url: `https://linear.app/el/issue/GRO-${n}`, updatedAt: at(ago),
  state: { id: name, name, type, position: 0 }, team: { id: "t", key: "GRO", name: "Growth" },
});
// A change as the test writes it: the fields forYouSummary and forYouChangeText read.
const change = (value: object): Change => value as Change;
const started = ["In Progress", "started"];
const todo = ["Todo", "unstarted"];
const backlog = ["Backlog", "backlog"];

test("For you: what changed since the person caught up", () => {
  const baseline = caughtUpStates([issue(1, "a", todo, 0), issue(2, "b", todo, 0)], "T");
  assert.deepEqual(baseline, { at: "T", states: { "id-1": "Todo", "id-2": "Todo" } });
  const moved = issue(1, "a", started, 0);
  assert.deepEqual(forYouChange(moved, baseline, "T"), { kind: "moved", from: "Todo", to: "In Progress" });
  assert.deepEqual(forYouChange(issue(2, "b", todo, 0), baseline, "T"), { kind: "updated" });
  assert.deepEqual(forYouChange(issue(3, "c", todo, 0), baseline, "T"), { kind: "new" });
  // States from another catch-up, or none, cannot say what changed.
  assert.deepEqual(forYouChange(moved, baseline, "later"), { kind: "updated" });
  assert.deepEqual(forYouChange(moved, null, "T"), { kind: "updated" });
  assert.equal(forYouSummary([{ kind: "moved" }, { kind: "new" }, { kind: "updated" }, { kind: "moved" }]), "1 new · 2 moved · 1 updated");
  assert.equal(forYouSummary([{ kind: "updated" }]), "1 updated");
  assert.equal(forYouChangeText(moved, change({ kind: "moved", from: "Todo" })), "Moved Todo → In Progress");
  assert.equal(forYouChangeText(moved, { kind: "new" }), "Newly assigned · In Progress");
  // A row's trailing text stays a few characters: it never wraps in a narrow card.
  const now = Date.now();
  assert.equal(forYouAge(new Date(now - 20_000).toISOString(), now), "now");
  assert.equal(forYouAge(new Date(now - 58 * minute).toISOString(), now), "58m");
  assert.equal(forYouAge(new Date(now - 26 * 60 * minute).toISOString(), now), "26h");
  assert.equal(forYouAge(new Date(now - 72 * 60 * minute).toISOString(), now), "3d");
});

/** What the test registers and draws: the page, the sidebar card and the older sections shorthand. */
type Drawn = Readonly<{ component: ComponentType<Readonly<Record<string, unknown>>> }>;
/** A title icon, as React's element: its type and props, with the one child the test reads. */
type Icon = Readonly<{ type: unknown; props: Readonly<Record<string, unknown>> & Readonly<{ children: Readonly<{ type: unknown }> }> }>;
type Action = Readonly<{ id: string; label: string; onSelect(): void }>;
type Card = Drawn & Readonly<{ id: string; title: string; icon: Icon; actions: readonly Action[] }>;
/** A row of the older sections shorthand. */
type SectionRow = Readonly<{ id: string; label: string; status?: string; icon?: Icon }>;
type Section = Readonly<{
  version: number;
  id: string;
  title: string;
  icon: Icon;
  actions: readonly Action[];
  rows: Readonly<{ snapshot(): readonly SectionRow[]; subscribe(listener: () => void): () => void }>;
  select(row: SectionRow | undefined): Readonly<{ params: Readonly<Record<string, string>> }>;
}>;
type Registered = { page?: Drawn; card?: Card; section?: Section };
/** A response the fake host answers every request with. */
type Response = Readonly<{ status: number; body: string }>;
function harness(t: TestContext, { key = "lin_api_test", response, relay, legacy = false }: { key?: string | null; response?: Response | null; relay?: object; legacy?: boolean } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const lastSeen = at(6 * 60 * minute);
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  localStorage.setItem("enrichlayer.linear.last-seen.v1", lastSeen);
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: lastSeen, states: { "id-1": "Todo", "id-2": "Backlog", "id-4": "Todo", "id-5": "Todo", "id-6": "Todo", "id-7": "Todo", "id-9": "Backlog" } }));
  const registered: Registered = {};
  const sections = legacy ? { register: (value: Section) => { registered.section = value; } } : { registerCard: (value: Card) => { registered.card = value; } };
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  apply(host({
    react: React,
    reflect: { get: (name: string) => (name === "sidebarSections" ? sections : undefined) },
    relay,
    pages: { register(value: Drawn) { registered.page = value; } },
    panels: { register() {} },
    host: { request: async () => response ?? new Promise<Response>(() => {}) },
  }));
  return { root, registered };
}

/** Buzz's Row, recorded: the card must give it a one-line label and short trailing text. */
/** A Row's props, as the card gives them. */
type RowProps = Readonly<{ label: string; icon?: ReactNode; trailing?: string; destination: Readonly<Record<string, unknown>> }>;
function recordingRow(rows: RowProps[]) {
  return function Row(props: RowProps) {
    rows.push(props);
    return React.createElement("div", { "data-row": props.label }, props.icon, props.label, props.trailing);
  };
}

const assigned = (nodes: readonly unknown[]) => ({ status: 200, body: JSON.stringify({ data: { organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: { nodes, pageInfo: { hasNextPage: false } } } } }) });
const changedIssues = [
  issue(1, "Confirm the company page sitemap split with Rae", started, 58 * minute),
  issue(2, "Add the pricing comparison table to the lander", backlog, 64 * minute),
  issue(3, "Investigate duplicate Slack mentions", ["Triage", "triage"], 2 * 60 * minute),
  issue(4, "Profile page mainEntity schema", ["In Review", "started"], 3 * 60 * minute),
  issue(5, "Write the coverage post", todo, 4 * 60 * minute),
  issue(6, "Fix the signature logo", todo, 5 * 60 * minute),
  issue(7, "Rotate the bot token", todo, 5.5 * 60 * minute),
  issue(9, "Untouched", backlog, 30 * 60 * minute),
];

test("For you card: status icon, title, short age, tooltip, a capped list and Mark all as seen", async (t) => {
  const { root, registered } = harness(t, { response: assigned(changedIssues) });
  const card = present(registered.card);
  assert.equal(card.id, "linear-for-you");
  assert.equal(card.title, "Linear · For you");
  // The title icon is marked up like Buzz's own section icons, so Buzz's header gives it its slot and gap.
  assert.equal(card.icon.type, "span");
  assert.equal(card.icon.props["data-sidebar-group-icon"], "");
  assert.equal(card.icon.props.children.type, "svg");
  assert.deepEqual(card.actions.map((action) => action.label), ["Mark all as seen"]);

  let rows: RowProps[] = [];
  await React.act(async () => root.render(React.createElement(card.component, { Row: recordingRow(rows) })));
  await React.act(async () => {});
  rows = [];
  await React.act(async () => root.render(React.createElement(card.component, { Row: recordingRow(rows), key: "again" })));
  const issueRows = rows.filter((row) => row.destination.params);
  assert.equal(issueRows.length, FOR_YOU_LIMIT);
  assert.deepEqual(issueRows.map((row) => row.label), changedIssues.slice(0, FOR_YOU_LIMIT).map((item) => item.title));
  assert.deepEqual(issueRows.map((row) => row.trailing), ["58m", "1h", "2h", "3h", "4h"]);
  assert.deepEqual(issueRows[0].destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue: "GRO-1", in: "panel" } });
  const more = present(rows.at(-1));
  assert.equal(more.label, "2 more in Linear");
  assert.deepEqual(more.destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });

  const main = present(document.querySelector("main"));
  assert.equal(present(main.querySelector("p")).textContent, "1 new · 2 moved · 4 updated");
  const icon = present(main.querySelector('[data-row="Confirm the company page sitemap split with Rae"] [role="img"]'));
  assert.equal(icon.getAttribute("aria-label"), "In Progress");
  assert.equal(present(icon.querySelector("svg")).getAttribute("aria-hidden"), "true");
  const tooltips = [...main.querySelectorAll<HTMLElement>("[title]")].map((element) => element.title);
  assert.ok(tooltips.includes("GRO-1 Confirm the company page sitemap split with Rae\nMoved Todo → In Progress · 58m ago"), tooltips.join("|"));
  assert.ok(tooltips.includes("GRO-3 Investigate duplicate Slack mentions\nNewly assigned · Triage · 2h ago"));
  assert.ok(tooltips.includes("GRO-2 Add the pricing comparison table to the lander\nUpdated · Backlog · 1h ago"));

  await React.act(async () => present(card.actions[0]).onSelect());
  assert.equal(main.textContent, "You’re all caught up.");
  assert.equal(present(main.querySelector("p")).getAttribute("role"), "status");
  // The stored states: JSON, read for the fields checked below.
  const saved = JSON.parse(present(localStorage.getItem("enrichlayer.linear.caught-up-states.v1"))) as Readonly<{ at: string; states: Readonly<Record<string, string>> }>;
  assert.equal(saved.at, localStorage.getItem("enrichlayer.linear.last-seen.v1"));
  assert.equal(saved.states["id-1"], "In Progress");
  assert.equal(saved.states["id-3"], "Triage");
});

test("For you card: without a key it offers to add one on the Linear page", async (t) => {
  const { root, registered } = harness(t, { key: "" });
  const rows: RowProps[] = [];
  await React.act(async () => root.render(React.createElement(present(registered.card).component, { Row: recordingRow(rows) })));
  assert.match(present(document.querySelector("main p")).textContent, /^Connect Linear/);
  assert.equal(present(rows.at(-1)).label, "Add your Linear key");
  assert.deepEqual(present(rows.at(-1)).destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });
});

test("For you card: a failed load says why and opens Linear", async (t) => {
  const failed = harness(t, { response: { status: 401, body: "" } });
  const rows: RowProps[] = [];
  await React.act(async () => failed.root.render(React.createElement(present(failed.registered.card).component, { Row: recordingRow(rows) })));
  assert.equal(present(document.querySelector("main p")).textContent, "Linear refused this API key. Check it and save it again.");
  assert.equal(present(document.querySelector("main p")).getAttribute("role"), "alert");
  assert.equal(present(rows.at(-1)).label, "Open Linear");
});

test("For you card: loading is a status line", async (t) => {
  const { root, registered } = harness(t);
  await React.act(async () => root.render(React.createElement(present(registered.card).component, { Row: recordingRow([]) })));
  assert.equal(present(document.querySelector("main p")).textContent, "Loading your issues…");
  assert.equal(present(document.querySelector("main p")).getAttribute("role"), "status");
});

test("For you on older hosts: rows shorthand with the same labels, ages and cap", async (t) => {
  const { registered } = harness(t, { legacy: true, response: assigned(changedIssues) });
  const section = present(registered.section);
  assert.equal(section.version, 1);
  assert.equal(section.icon.props["data-sidebar-group-icon"], "");
  const off = section.rows.subscribe(() => {});
  await new Promise((resolve) => setTimeout(resolve, 0));
  const rows = section.rows.snapshot();
  off();
  assert.equal(rows.length, FOR_YOU_LIMIT + 1);
  assert.deepEqual(rows.map((row) => row.status), ["58m", "1h", "2h", "3h", "4h", undefined]);
  assert.equal(rows[0].label, changedIssues[0].title);
  assert.equal(present(rows.at(-1)).label, "2 more in Linear");
  assert.deepEqual(section.select(rows.at(-1)), { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });
  assert.equal(section.select(rows[0]).params.issue, "GRO-1");
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
});

test("For you without sidebar cards: the Linear page shows what changed on top of the list", async (t) => {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const lastSeen = at(6 * 60 * minute);
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  localStorage.setItem("enrichlayer.linear.last-seen.v1", lastSeen);
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: lastSeen, states: { "id-1": "Todo", "id-2": "Backlog" } }));
  let page: Drawn | undefined;
  apply(host({
    react: React,
    pages: { register: (value: Drawn) => { page = value; } },
    panels: { register() {} },
    host: { request: async () => assigned(changedIssues.slice(0, 2)) },
  }));
  await React.act(async () => root.render(React.createElement(present(page).component, {})));
  for (let i = 0; i < 5 && !document.querySelector(".el-since"); i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const since = document.querySelector(".el-since");
  assert.ok(since, present(document.querySelector("main")).textContent.slice(0, 300));
  assert.match(since.textContent, /1 moved · 1 updated/);
  assert.match(since.textContent, /Moved Todo → In Progress · 58m ago/);
  const markSeen = [...since.querySelectorAll("button")].find((button) => button.textContent === "Mark all as seen");
  await React.act(async () => present(markSeen).click());
  assert.equal(present(document.querySelector(".el-since")).textContent, "You’re all caught up.");
});

/** Each readiness case: its name, the stored key, Linear's answer and the state EL Hub is told. */
const readinessCases: readonly (readonly [string, string, Response | null, string])[] = [
  ["authenticated read", "fixture", assigned([]), "ready"],
  ["rejected credential", "fixture", { status: 401, body: "" }, "attention"],
  ["missing credential", "", null, "attention"],
];
for (const [label, key, response, expected] of readinessCases) {
  test(`Linear page reports ${label} to EL Hub in the active window`, async (t) => {
    const connection = { status: "ready", scope: "community:viewer" };
    const relay = { snapshot: () => connection, subscribe: () => () => {} };
    const { root, registered } = harness(t, { key, response, relay });
    let notified = false;
    window.addEventListener("el-readiness-changed", () => { notified = true; });
    await React.act(async () => root.render(React.createElement(present(registered.page).component)));
    // What EL Hub reads: JSON, read for the fields checked below.
    const result = JSON.parse(present(window.sessionStorage.getItem("el.readiness.v1:linear:community:viewer"))) as Readonly<{ state: string; checkedAt: number }>;
    assert.equal(result.state, expected);
    assert.ok(result.checkedAt > 0);
    assert.deepEqual(Object.keys(result).sort(), ["checkedAt", "state", "summary"]);
    assert.ok(notified);
  });
}

/** Specificity [ids, classes, types] of one selector, enough for the selectors in these sheets. */
function specificity(selector: string): number[] {
  const total = [0, 0, 0];
  const add = (s: number[]) => s.forEach((n, k) => { total[k] += n; });
  const identEnd = (i: number) => { while (i < selector.length && /[\w-]/.test(selector[i])) i++; return i; };
  const closeParen = (i: number) => { for (let depth = 0; ; i++) { if (selector[i] === "(") depth++; else if (selector[i] === ")" && --depth === 0) return i; } };
  for (let i = 0; i < selector.length;) {
    const ch = selector[i];
    if (ch === "#") { total[0]++; i = identEnd(i + 1); }
    else if (ch === ".") { total[1]++; i = identEnd(i + 1); }
    else if (ch === "[") { total[1]++; i = selector.indexOf("]", i) + 1; }
    else if (ch === ":") {
      const end = identEnd(i + 1), name = selector.slice(i + 1, end);
      i = end;
      if (selector[i] !== "(") { total[1]++; continue; }
      const close = closeParen(i), args = selector.slice(i + 1, close);
      i = close + 1;
      if (name === "where") continue;
      if (["is", "not", "has"].includes(name)) add(selectorList(args).map(specificity).reduce((a, b) => (compareSpecificity(a, b) >= 0 ? a : b)));
      else total[1]++;
    } else if (/[a-z]/i.test(ch)) { total[2]++; i = identEnd(i); }
    else i++;
  }
  return total;
}
const compareSpecificity = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
function selectorList(text: string) {
  const parts: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if ("([".includes(text[i])) depth++;
    else if (")]".includes(text[i])) depth--;
    else if (text[i] === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  return [...parts, text.slice(start)].map((part) => part.trim());
}
/** The display a browser gives `element`: the matching declaration with the highest specificity, later winning ties. */
function cascadedDisplay(element: Element) {
  let winner: { weight: number[]; display: string; selector: string } | null = null;
  for (const sheet of element.ownerDocument.styleSheets) {
    for (const cssRule of sheet.cssRules) {
      // A style rule has a style and a selector; any other rule has neither.
      const rule: Readonly<{ cssText: string; style?: CSSStyleDeclaration; selectorText?: string }> = cssRule;
      const display = rule.style?.getPropertyValue("display");
      if (!display) continue;
      for (const selector of selectorList(present(rule.selectorText))) {
        if (selector.includes("::") || !element.matches(selector)) continue;
        const weight = specificity(selector);
        if (!winner || compareSpecificity(weight, winner.weight) >= 0) winner = { weight, display, selector };
      }
    }
  }
  return winner;
}

test("Preview styles: a plugin's hide rule keeps a reused preview link hidden (Standups' bare-ID fallback)", (t) => {
  harness(t, { key: null });
  // Standups draws Linear's preview and, after it, a bare-ID link with the same hook that it hides.
  // Its sheet goes first here, so only specificity, not source order, can keep the link hidden.
  const host = document.createElement("style");
  host.textContent = ".el-daily a[data-el-linear-preview] { display:grid; }\n.el-daily .el-ticket > a + a[data-el-linear-preview] { display:none; }";
  document.head.prepend(host);
  present(document.querySelector("main")).innerHTML = `<div class="el-daily"><div class="el-ticket">
    <a data-el-linear-preview href="https://linear.app/el/issue/GRO-1442"><span class="el-preview-heading"><small>GRO-1442</small></span><strong>Title</strong></a>
    <a data-el-linear-preview href="https://linear.app/el/issue/GRO-1442">GRO-1442</a></div></div>
    <p><a data-el-linear-preview href="https://linear.app/el/issue/GRO-7">card</a></p>`;
  const [preview, bareId, elsewhere] = document.querySelectorAll("a");
  assert.equal(present(cascadedDisplay(bareId)).display, "none");
  assert.equal(present(cascadedDisplay(preview)).display, "grid");
  // Without a host rule, Linear's own card layout applies.
  assert.equal(present(cascadedDisplay(elsewhere)).display, "flex");
  assert.equal(present(cascadedDisplay(present(preview.querySelector(".el-preview-heading")))).display, "flex");
});

test("Board scope: My issues and a team build the right read and filter", () => {
  const open = { state: { type: { nin: ["completed", "canceled"] } } };
  const growth = { id: "team-g", name: "Growth" };
  assert.deepEqual(browseRequest({}), { query: "assigned", variables: { filter: open } });
  assert.deepEqual(browseRequest({ includeClosed: true }), { query: "assigned", variables: { filter: {} } });
  assert.deepEqual(browseRequest({ team: growth }), { query: "teamIssues", variables: { filter: { team: { id: { eq: "team-g" } }, ...open } } });
  assert.deepEqual(browseRequest({ team: growth, includeClosed: true }), { query: "teamIssues", variables: { filter: { team: { id: { eq: "team-g" } } } } });
  assert.deepEqual(browseRequest({ term: "pricing" }), { query: "search", variables: { term: "pricing" } });
  assert.deepEqual(browseRequest({ term: "pricing", team: growth }), { query: "search", variables: { term: "pricing", filter: { team: { id: { eq: "team-g" } } } } });
});

test("Board switch: teams read as name and key, the viewer's own teams first", () => {
  const teams = [{ id: "f", name: "Frontend", key: "FE" }, { id: "a", name: "All", key: "ALL" }, { id: "g", name: "Growth", key: "GRO" }];
  assert.equal(teamLabel(teams[2]), "Growth · GRO");
  const remembered = { id: "x", name: "Remembered" };
  assert.equal(teamLabel(remembered), "Remembered");
  const { yours, others } = teamChoices(teams, ["g", "f"]);
  assert.deepEqual(yours.map(teamLabel), ["Frontend · FE", "Growth · GRO"]);
  assert.deepEqual(others.map(teamLabel), ["All · ALL"]);
  assert.deepEqual(teamChoices(teams, null).yours, []);
});

test("Hidden lanes: kept per scope, in hiding order, and unreadable storage falls back to none", () => {
  const growth = { id: "team-g", name: "Growth" };
  let prefs: Parameters<typeof withLaneHidden>[0] = { team: null, hidden: {} };
  prefs = withLaneHidden(prefs, null, "Draft", true);
  prefs = withLaneHidden(prefs, null, "Draft", true);
  prefs = withLaneHidden(prefs, growth, "Todo", true);
  assert.deepEqual(prefs.hidden, { mine: ["Draft"], "team:team-g": ["Todo"] });
  prefs = withLaneHidden(prefs, growth, "Todo", false);
  assert.deepEqual(prefs.hidden, { mine: ["Draft"] });
  assert.equal(boardScopeKey(growth), "team:team-g");
  // A storage that only reads: readBoardPrefs reads getItem alone.
  const storage = (value: unknown) => ({ getItem: () => value }) as unknown as Parameters<typeof readBoardPrefs>[0];
  assert.deepEqual(readBoardPrefs(storage("not json")), { team: null, hidden: {} });
  assert.deepEqual(readBoardPrefs(storage(JSON.stringify({ team: { id: "team-g", name: "Growth" }, hidden: { mine: ["Draft", 3], bad: "x" } }))),
    { team: { id: "team-g", name: "Growth", key: "" }, hidden: { mine: ["Draft"] } });
});

/** A Linear API stand-in: answers by operation name and records every request. */
function linearApi() {
  const teams = [
    { id: "team-g", name: "Growth", key: "GRO", states: { nodes: [
      { id: "g-triage", name: "Triage", type: "triage", position: 0 }, { id: "g-draft", name: "Draft", type: "backlog", position: 1 },
      { id: "g-todo", name: "Todo", type: "unstarted", position: 2 }, { id: "g-doing", name: "In Progress", type: "started", position: 3 }] } },
    { id: "team-e", name: "Engineering", key: "ENG", states: { nodes: [
      { id: "e-draft", name: "Draft", type: "backlog", position: 1 }, { id: "e-todo", name: "Todo", type: "unstarted", position: 2 }] } },
  ];
  const card = (n: number, team: string, stateId: string, sortOrder: number) => {
    const state = present(present(teams.find((item) => item.id === team)).states.nodes.find((item) => item.id === stateId));
    return { id: `id-${n}`, identifier: `${team === "team-g" ? "GRO" : "ENG"}-${n}`, title: `Issue ${n}`, url: `https://linear.app/el/issue/X-${n}`,
      updatedAt: at(n * minute), sortOrder, priorityLabel: "No priority", state, team: { id: team, key: "K", name: team === "team-g" ? "Growth" : "Engineering" } };
  };
  const mine = [card(1, "team-e", "e-draft", 1), card(2, "team-e", "e-todo", 1)];
  const growth = [card(3, "team-g", "g-draft", 1), card(4, "team-g", "g-todo", 1), card(5, "team-g", "g-todo", 2)];
  const requests: Readonly<{ name: string; variables: Variables }>[] = [];
  const reply = (data: unknown) => ({ status: 200, body: JSON.stringify({ data }) });
  async function request({ body }: { body: string }) {
    const { query, variables } = graphqlRequest(body);
    const name = present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1];
    requests.push({ name, variables });
    const page = (nodes: readonly unknown[]) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });
    switch (name) {
      case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: "team-e" }] } }, teams: { nodes: teams } });
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: page(mine) } });
      case "TeamIssues": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, issues: page(growth) });
      case "MoveBoardCard": {
        const moved = present(growth.find((item) => item.id === variables.id));
        const input = present(variables.input);
        const state = present(teams[0]).states.nodes.find((item) => item.id === (input.stateId ?? moved.state.id));
        Object.assign(moved, { state, sortOrder: input.sortOrder });
        return reply({ issueUpdate: { success: true, issue: moved } });
      }
      case "BoardPlacement": return reply({ issues: { nodes: growth.filter((item) => present(variables.ids).includes(item.id)).map(({ id, sortOrder, state }) => ({ id, sortOrder, state })) } });
      default: return reply({});
    }
  }
  return { request, requests };
}

async function settle(condition: () => unknown, label: string, tries = 20) {
  for (let i = 0; i < tries && !condition(); i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.ok(condition(), `${label}: ${present(document.querySelector("main")).textContent.slice(0, 400)}`);
}
const lanes = () => [...document.querySelectorAll<HTMLElement>("[data-linear-state]")].map((lane) => lane.dataset.linearState);
const jumpOptions = () => [...document.querySelectorAll<HTMLButtonElement>(".el-board-nav .el-jump .el-menu-item")].map((button) => button.value);
const viewButton = () => document.querySelector<HTMLElement>(".el-view-menu > summary");
const scopeItems = () => [...document.querySelectorAll<HTMLElement>(".el-scope .el-menu-item")];
const buttonNamed = (text: string, root: ParentNode = document) => [...root.querySelectorAll("button")].find((button) => button.textContent === text || button.getAttribute("aria-label") === text);
function choose(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new window.Event("change", { bubbles: true }));
}
// The stored board choices: JSON, read for the fields the tests check.
const savedPrefs = () => JSON.parse(present(localStorage.getItem("enrichlayer.linear.board-prefs.v1"))) as Readonly<{ team: unknown; hidden: Readonly<Record<string, readonly string[]>> }>;

function pageHarness(t: TestContext, api: Readonly<{ request(input: { body: string }): Promise<Response> }>, ui?: object) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  let root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  async function open() {
    let page: Drawn | undefined;
    apply(host({ react: React, pages: { register: (value: Drawn) => { page = value; } }, panels: { register() {} }, host: { request: api.request },
      ...ui ? { reflect: { get: (name: string) => name === "ui" ? ui : undefined } } : {} }));
    await React.act(async () => root.render(React.createElement(present(page).component, {})));
  }
  async function reopen() {
    await React.act(() => root.unmount());
    root = createRoot(present(document.querySelector("main")));
    await open();
  }
  return { open, reopen };
}

test("Board: hide a lane from its ⋯ menu, the View menu restores it, and the choice survives a reload", async (t) => {
  const api = linearApi();
  const { open, reopen } = pageHarness(t, api);
  await open();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().includes("Draft"), "board lanes");
  assert.deepEqual(lanes(), ["Draft", "Todo"]);
  assert.equal(document.querySelector(".el-hidden-lanes"), null);

  const draft = present(document.querySelector('[data-linear-state="Draft"]'));
  const options = present(draft.querySelector<HTMLElement>(".el-lane-actions summary"));
  assert.equal(options.getAttribute("aria-label"), "Draft lane options");
  await React.act(async () => options.click());
  await React.act(async () => present(buttonNamed("Hide lane", draft)).click());
  assert.deepEqual(lanes(), ["Todo"]);
  assert.deepEqual(jumpOptions(), ["Todo"]);
  // The View button counts hidden lanes and holds them; focus moves there after hiding.
  assert.equal(present(viewButton()).getAttribute("aria-label"), "View options, 1 hidden lane");
  assert.equal(present(present(viewButton()).querySelector(".el-count")).textContent, "1");
  assert.ok(document.querySelector(".el-view-menu .el-hidden-lanes"), "the View menu lists hidden lanes");
  assert.equal(document.activeElement, viewButton(), "focus moves to the View button");
  assert.deepEqual(savedPrefs().hidden, { mine: ["Draft"] });
  assert.ok(!api.requests.some((request) => /Move|Update/.test(request.name)), "hiding never writes to Linear");

  // List view hides the same lane's group and shows the same View menu.
  await React.act(async () => present(buttonNamed("List")).click());
  assert.deepEqual([...document.querySelectorAll(".el-assignment-group .el-group-head .el-state")].map((node) => node.textContent), ["Todo"]);
  assert.equal(present(viewButton()).getAttribute("aria-label"), "View options, 1 hidden lane");
  assert.ok(document.querySelector(".el-view-menu .el-hidden-lanes"));

  await reopen();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().length > 0, "board after reload");
  assert.deepEqual(lanes(), ["Todo"]);
  const menu = present(document.querySelector(".el-hidden-lanes"));
  assert.deepEqual([...menu.querySelectorAll("button")].map((button) => button.getAttribute("aria-label") ?? button.textContent), ["Show Draft", "Show all"]);
  await React.act(async () => present(buttonNamed("Show Draft", menu)).click());
  assert.deepEqual(lanes(), ["Draft", "Todo"]);
  assert.deepEqual(jumpOptions(), ["Draft", "Todo"]);
  assert.equal(document.querySelector(".el-hidden-lanes"), null);
  assert.equal(present(viewButton()).getAttribute("aria-label"), "View options");
  assert.equal(document.activeElement, viewButton(), "showing the last lane returns focus to the View button");
  assert.deepEqual(savedPrefs().hidden, {});
});

test("View menu: Include closed, then hidden lanes past four behind Show N more and Show all, then board help, then the Linear key", async (t) => {
  const api = linearApi();
  const { open } = pageHarness(t, api);
  const nine = ["Draft", "Todo", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];
  localStorage.setItem("enrichlayer.linear.board-prefs.v1", JSON.stringify({ team: null, hidden: { mine: nine } }));
  await open();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => document.querySelector(".el-hidden-lanes"), "hidden lanes");
  assert.equal(document.querySelector(".el-agent-button"), null, "no Ask agent button where Buzz has no agents");
  const popup = present(document.querySelector(".el-view-menu .el-menu-popup"));
  const parts = [...popup.querySelectorAll(".el-menu-check, .el-hidden-lanes, :scope > .el-menu-note, .el-key-menu")].map((node) =>
    node.classList.contains("el-menu-check") ? node.textContent : node.classList.contains("el-hidden-lanes") ? "hidden" : node.classList.contains("el-key-menu") ? "key" : "help");
  assert.deepEqual(parts, ["Include closed", "hidden", "help", "key"]);
  assert.doesNotMatch(popup.textContent, /Ask agent/);
  const menu = () => document.querySelector(".el-hidden-lanes");
  const items = () => [...present(menu()).querySelectorAll("button")].map((button) => button.getAttribute("aria-label") ?? button.textContent);
  assert.deepEqual(items(), ["Show Draft", "Show Todo", "Show One", "Show Two", "Show 5 more", "Show all"]);
  await React.act(async () => present(buttonNamed("Show 5 more", present(menu()))).click());
  assert.deepEqual(items(), [...nine.map((name) => `Show ${name}`), "Show all"]);
  assert.deepEqual(savedPrefs().hidden, { mine: nine }, "expanding the list shows no lane");
  await React.act(async () => present(buttonNamed("Show all", present(menu()))).click());
  assert.equal(document.querySelector(".el-hidden-lanes"), null);
});

test("Team board: the switch reads one team's issues, keeps its own hidden lanes and moves cards with the same mutation", async (t) => {
  const api = linearApi();
  const { open, reopen } = pageHarness(t, api);
  localStorage.setItem("enrichlayer.linear.board-prefs.v1", JSON.stringify({ team: null, hidden: { mine: ["Draft"] } }));
  await open();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().length > 0, "my board");
  const scope = present(document.querySelector<HTMLDetailsElement>("[data-el-page-header] .el-scope"));
  assert.equal(present(scope.querySelector("summary")).textContent, "My issues");
  // Teams by name and issue-ID prefix; the viewer's own teams first.
  assert.deepEqual(scopeItems().map((item) => item.textContent), ["My issues", "Engineering · ENG", "Growth · GRO"]);
  assert.deepEqual([...scope.querySelectorAll(".el-menu-group-label")].map((group) => group.textContent), ["Your teams", "Other teams"]);
  assert.deepEqual(scopeItems().map((item) => item.getAttribute("aria-current")), ["true", null, null]);

  await React.act(async () => present(scope.querySelector<HTMLElement>("summary")).click());
  await React.act(async () => present(buttonNamed("Growth · GRO", scope)).click());
  assert.equal(scope.open, false, "picking a scope closes the menu");
  assert.equal(present(document.querySelector(".el-scope summary")).textContent, "Growth · GRO");
  await settle(() => /Growth · 3 issues/.test(document.querySelector(".el-board-nav h2")?.textContent ?? ""), "team caption");
  const read = present(api.requests.find((request) => request.name === "TeamIssues"));
  assert.deepEqual(read.variables, { filter: { team: { id: { eq: "team-g" } }, state: { type: { nin: ["completed", "canceled"] } } } });
  // Growth's own lanes; My issues' hidden Draft lane is not hidden here.
  assert.deepEqual(lanes(), ["Triage", "Draft", "Todo", "In Progress"]);
  assert.equal(document.querySelector(".el-hidden-lanes"), null);
  assert.deepEqual(savedPrefs().team, { id: "team-g", name: "Growth", key: "GRO" });

  const triage = present(document.querySelector('[data-linear-state="Triage"]'));
  await React.act(async () => present(triage.querySelector<HTMLElement>(".el-lane-actions summary")).click());
  await React.act(async () => present(buttonNamed("Hide lane", triage)).click());
  assert.deepEqual(lanes(), ["Draft", "Todo", "In Progress"]);
  assert.deepEqual(savedPrefs().hidden, { mine: ["Draft"], "team:team-g": ["Triage"] });

  // Moving a card on the team board: the same issueUpdate mutation as My issues.
  const card = present(document.querySelector('[data-linear-card="id-3"]'));
  await React.act(async () => choose(present(card.querySelector("select")), "g-doing"));
  await settle(() => api.requests.some((request) => request.name === "BoardPlacement"), "move readback");
  const move = present(api.requests.find((request) => request.name === "MoveBoardCard"));
  assert.equal(move.variables.id, "id-3");
  assert.equal(present(move.variables.input).stateId, "g-doing");
  await settle(() => document.querySelector('[data-linear-state="In Progress"] [data-linear-card="id-3"]'), "card in its new lane");

  // The scope is remembered; switching back brings back My issues' own hidden lanes.
  await reopen();
  await settle(() => /Growth · 3 issues/.test(document.querySelector(".el-section-bar h2")?.textContent ?? ""), "remembered team scope");
  await React.act(async () => present(buttonNamed("My issues", present(document.querySelector(".el-scope")))).click());
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => /Assigned to me/.test(document.querySelector(".el-board-nav h2")?.textContent ?? "") && lanes().length > 0, "back to my issues");
  assert.deepEqual(lanes(), ["Todo"]);
  assert.equal(present(viewButton()).getAttribute("aria-label"), "View options, 1 hidden lane");
  assert.equal(savedPrefs().team, null);
});

test("Board: a card moves through Buzz's Select where the host has it, and Escape in its popup leaves the menu open", async (t) => {
  const api = linearApi();
  type Drawn = { label: string; value: string; variant: string; disabled: boolean; onValueChange(value: string): void; groups: { label: string; options: { value: string; label: string }[] }[] };
  const drawn = new Map<string, Drawn>();
  // As Buzz draws it: a trigger where the list stands, and the popup in a portal on the body.
  function Select(props: Drawn) {
    drawn.set(props.label, props);
    return React.createElement(React.Fragment, null, React.createElement("button", { type: "button", "aria-label": props.label }),
      createPortal(React.createElement("div", { "data-popup": props.label, tabIndex: -1 }), document.body));
  }
  const { open } = pageHarness(t, api, { Select });
  await open();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().length > 0, "my board");
  // The stand-in API moves the Growth team's cards.
  await React.act(async () => present(buttonNamed("Growth · GRO", present(document.querySelector(".el-scope")))).click());
  await settle(() => document.querySelector('[data-linear-card="id-3"]'), "team board");
  const name = present(document.querySelector('[data-linear-card="id-3"] .el-move-menu label button')?.getAttribute("aria-label"));
  const list = present(drawn.get(name));
  assert.equal(document.querySelector(".el-card-actions select"), null, "no native select beside Buzz's");
  assert.equal(list.variant, "compact");
  assert.equal(list.groups.length, 1);
  assert.ok(list.groups[0].options.some((option) => option.value === list.value), "the card's own state is among the choices");

  const menu = present(present(document.querySelector(`button[aria-label="${name}"]`)).closest("details"));
  menu.open = true;
  const escape = () => new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  await React.act(async () => { present(document.querySelector(`[data-popup="${name}"]`)).dispatchEvent(escape()); });
  assert.equal(menu.open, true, "Escape in the popup closes the popup alone");
  await React.act(async () => { present(menu.querySelector("button")).dispatchEvent(escape()); });
  assert.equal(menu.open, false, "Escape in the menu closes the menu");

  // A press in the popup that slips past the drag threshold is not a drag of the card.
  const popup = present(document.querySelector<HTMLElement>(`[data-popup="${name}"]`));
  const board = present(document.querySelector('[aria-label="Linear kanban board"]'));
  const lane = present(document.querySelector('[data-linear-state="In Progress"]'));
  const hit = document.elementFromPoint;
  document.elementFromPoint = () => lane;
  const point = (type: string, clientX: number) => new window.MouseEvent(type, { bubbles: true, button: 0, clientX, clientY: 5 });
  await React.act(async () => { popup.dispatchEvent(point("pointerdown", 5)); });
  await React.act(async () => { board.dispatchEvent(point("pointermove", 60)); });
  await React.act(async () => { board.dispatchEvent(point("pointerup", 60)); });
  document.elementFromPoint = hit;
  assert.equal(api.requests.some((request) => request.name === "MoveBoardCard"), false, "a press in the popup moves no card");

  const next = present(list.groups[0].options.find((option) => option.value === "g-doing"));
  popup.focus();
  await React.act(async () => list.onValueChange(next.value));
  await settle(() => api.requests.some((request) => request.name === "MoveBoardCard"), "move request");
  await settle(() => document.querySelector('[data-linear-state="In Progress"] [data-linear-card="id-3"]'), "card in its new lane");
  assert.equal(document.activeElement?.getAttribute("aria-label"), name.replace(" to workflow state", ""), "focus returns to the card's Move button");
  assert.equal(present(present(api.requests.find((request) => request.name === "MoveBoardCard")).variables.input).stateId, next.value);
});

test("Toolbar: the View menu holds Include closed and the drag help, and × clears a search", async (t) => {
  const api = linearApi();
  const { open } = pageHarness(t, api);
  await open();
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().length > 0, "board lanes");
  const check = (name: string) => document.querySelector<HTMLInputElement>(`.el-view-menu input[aria-label="${name}"]`);
  assert.equal(present(document.querySelector(".el-view-menu .el-menu-note")).textContent, "Drag a card, or open its Move menu to reorder it or change its workflow state.");
  // Compact empty lanes is gone: empty lanes keep their full width and say so.
  assert.equal(check("Compact empty lanes"), null);
  assert.equal(document.querySelector("[data-compact]"), null);
  assert.ok([...document.querySelectorAll(".el-column-empty")].every((note) => note.textContent === "No issues"));
  await React.act(async () => present(check("Include closed issues (completed and canceled)")).click());
  assert.equal(present(check("Include closed issues (completed and canceled)")).checked, true);

  // Search: Enter submits the field; × clears it and returns to My issues.
  const input = present(document.querySelector<HTMLInputElement>('input[aria-label="Search Linear issues"]'));
  assert.equal(document.querySelector(".el-search-clear"), null);
  assert.equal(buttonNamed("Search"), undefined, "no separate Search button");
  // React was loaded before this jsdom window existed, so it notices typed text through its keyup polyfill.
  const setValue = present(present(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")).set);
  await React.act(async () => { input.focus(); setValue.call(input, "drag"); input.dispatchEvent(new window.Event("input", { bubbles: true })); input.dispatchEvent(new window.Event("keyup", { bubbles: true })); });
  assert.ok(document.querySelector(".el-search-clear"), "× shows once the field has text");
  await React.act(async () => present(input.form).dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })));
  await settle(() => /Results for “drag”/.test(document.querySelector("[data-el-section-title]")?.textContent ?? ""), "search results");
  await React.act(async () => present(buttonNamed("Clear search and show my issues")).click());
  await settle(() => /Assigned to me/.test(document.querySelector("[data-el-section-title]")?.textContent ?? ""), "back to my issues");
  assert.equal(input.value, "");
  assert.equal(document.activeElement, input, "focus stays in the search field");
});

/** The Linear page with a saved key (or none) and a stand-in for Linear's API. */
async function openPage(t: TestContext, { key = "lin_api_test", request }: { key?: string; request(input: { body: string }): Promise<Response> }) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  let page: Drawn | undefined;
  apply(host({ react: React, pages: { register: (value: Drawn) => { page = value; } }, panels: { register() {} }, host: { request } }));
  await React.act(async () => root.render(React.createElement(present(page).component, {})));
}
const header = () => document.querySelector("[data-el-page-header]");
const notice = () => document.querySelector(".el-connection-notice");

test("Connection: once connected the header shows no connection line and the key controls sit last in the View menu", async (t) => {
  await openPage(t, { request: linearApi().request });
  await settle(() => /2 issues/.test(document.querySelector("[data-el-section-title]")?.textContent ?? ""), "issues");
  assert.equal(present(header()).querySelector("details:not(.el-scope)"), null, "no connection details under the title");
  assert.doesNotMatch(present(header()).textContent, /Connected|Linear key|Remove key/);
  assert.equal(notice(), null);
  const section = present(document.querySelector(".el-view-menu .el-menu-popup > :last-child"));
  assert.ok(section.matches(".el-key-menu"), "the key group is the View menu's last section");
  assert.equal(section.getAttribute("role"), "group");
  assert.equal(section.getAttribute("aria-label"), "Linear key · EL · Me");
  assert.equal(present(section.querySelector(".el-menu-group-label")).textContent, "Linear key · EL · Me");
  assert.equal(present(section.querySelector(".el-menu-note")).textContent, "Saved in WebView storage on this device.");
  // Without the native helper there is nothing to move the key to.
  assert.deepEqual([...section.querySelectorAll("button")].map((button) => button.textContent), ["Remove key"]);
  await React.act(async () => present(buttonNamed("Remove key", section)).click());
  await settle(() => document.getElementById("enrichlayer-linear-key"), "key form after removing the key");
  assert.equal(localStorage.getItem("enrichlayer.linear.api-key.v1"), null);
  assert.equal(document.querySelector(".el-view-menu"), null);
  await settle(() => document.activeElement === document.getElementById("enrichlayer-linear-key"), "focus on the key field");
});

test("Connection: a refused key shows a notice offering a new key, and the key form replaces it", async (t) => {
  await openPage(t, { request: async () => ({ status: 401, body: "" }) });
  await settle(() => notice(), "connection notice");
  assert.equal(present(notice()).getAttribute("role"), "alert");
  assert.match(present(notice()).textContent, /Linear did not accept your saved API key\. It may have been revoked or mistyped\./);
  assert.deepEqual([...present(notice()).querySelectorAll("button")].map((button) => button.textContent), ["Enter a new key", "Try again"]);
  assert.equal(document.querySelectorAll("[role=alert]").length, 1, "one notice, not a second error line");
  await React.act(async () => present(buttonNamed("Enter a new key", present(notice()))).click());
  await settle(() => document.getElementById("enrichlayer-linear-key"), "key form");
  assert.equal(notice(), null);
});

test("Connection: when Linear cannot be reached the notice says so and Try again reconnects", async (t) => {
  let online = false;
  const api = linearApi();
  await openPage(t, { request: async (input) => { if (!online) throw new Error("offline"); return api.request(input); } });
  await settle(() => notice(), "connection notice");
  assert.match(present(notice()).textContent, /Linear cannot be reached\. Check your internet connection\./);
  assert.deepEqual([...present(notice()).querySelectorAll("button")].map((button) => button.textContent), ["Try again"]);
  online = true;
  await React.act(async () => present(buttonNamed("Try again", present(notice()))).click());
  await settle(() => !notice() && /2 issues/.test(document.querySelector("[data-el-section-title]")?.textContent ?? ""), "reconnected");
});

test("Connection: without a key the page shows the key form and no notice", async (t) => {
  await openPage(t, { key: "", request: linearApi().request });
  assert.ok(document.querySelector("form.el-connect #enrichlayer-linear-key"));
  assert.equal(notice(), null);
  assert.equal(document.querySelector(".el-view-menu"), null);
});

/**
 * A Linear stand-in with many issues: My issues and Growth's issues in pages of 100, cursors being offsets.
 * `hold` keeps every later page waiting until `release()`; `fail(after)` makes that page unreachable.
 */
function pagedApi({ mine = 2, growth = 0 } = {}) {
  const todo = { id: "g-todo", name: "Todo", type: "unstarted", position: 2 };
  const draft = { id: "g-draft", name: "Draft", type: "backlog", position: 1 };
  const teams = [
    { id: "team-g", name: "Growth", key: "GRO", states: { nodes: [draft, todo] } },
    { id: "team-e", name: "Engineering", key: "ENG", states: { nodes: [draft, todo] } },
  ];
  const make = (key: string, teamId: string, name: string, count: number) => Array.from({ length: count }, (_, n) => ({
    id: `${key}-${n}`, identifier: `${key}-${n}`, title: `Issue ${key} ${n}`, url: `https://linear.app/el/issue/${key}-${n}`,
    updatedAt: at(n * minute), sortOrder: n, priorityLabel: "No priority", state: n % 3 === 0 ? draft : todo, team: { id: teamId, key, name } }));
  const issues: Record<string, ReturnType<typeof make>> = { Assigned: make("ENG", "team-e", "Engineering", mine), TeamIssues: make("GRO", "team-g", "Growth", growth) };
  const requests: Readonly<{ name: string; variables: Variables }>[] = [];
  const held: (() => void)[] = [];
  const failing = new Set<string | null | undefined>();
  let hold = false;
  let inflight = 0;
  let maxInflight = 0;
  const reply = (data: unknown) => ({ status: 200, body: JSON.stringify({ data }) });
  async function request({ body }: { body: string }) {
    const { query, variables } = graphqlRequest(body);
    const name = present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1];
    requests.push({ name, variables });
    // The sprint tracks read (sprint.ts) is not an issue page.
    if (name === "SprintViewer") return reply({});
    inflight += 1;
    maxInflight = Math.max(maxInflight, inflight);
    try {
      if (hold && variables.after) await new Promise<void>((resolve) => held.push(resolve));
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (failing.has(variables.after)) throw new Error("offline");
      const start = Number(variables.after ?? 0);
      const page = () => ({ nodes: issues[name].slice(start, start + 100),
        pageInfo: { hasNextPage: start + 100 < issues[name].length, endCursor: String(start + 100) } });
      switch (name) {
        case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: "team-e" }] } }, teams: { nodes: teams } });
        case "Assigned": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: page() } });
        case "TeamIssues": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, issues: page() });
        default: return reply({});
      }
    } finally {
      inflight -= 1;
    }
  }
  return {
    request, requests, maxInflight: () => maxInflight,
    pages: (name: string) => requests.filter((item) => item.name === name).map((item) => item.variables.after ?? null),
    hold: (value: boolean) => { hold = value; },
    release: () => { for (const resolve of held.splice(0)) resolve(); },
    fail: (after: string, value = true) => { if (value) failing.add(after); else failing.delete(after); },
  };
}
const caption = () => document.querySelector("[data-el-section-title]")?.textContent ?? "";
const refreshSlot = () => document.querySelector(".el-result-summary .el-refresh")?.textContent ?? "";
const growthPrefs = () => localStorage.setItem("enrichlayer.linear.board-prefs.v1",
  JSON.stringify({ team: { id: "team-g", name: "Growth", key: "GRO" }, hidden: {} }));

test("Paging: every page loads one after another without a Load more button, and the lanes count them all", async (t) => {
  const api = pagedApi({ growth: 213 });
  const { open } = pageHarness(t, api);
  growthPrefs();
  await open();
  await settle(() => /Growth · 213 issues/.test(caption()), "all pages loaded", 100);
  assert.deepEqual(api.pages("TeamIssues"), [null, "100", "200"], "pages in order, each after the one before");
  assert.equal(api.maxInflight(), 2, "one issue page at a time beside the teams read, never a burst");
  assert.equal(refreshSlot(), "", "no Loading… once every page is in");
  assert.equal(buttonNamed("Load more"), undefined);
  assert.equal(buttonNamed("Load more issues"), undefined);
  assert.equal(document.querySelector(".el-limit-note"), null);
  await React.act(async () => present(buttonNamed("Board")).click());
  await settle(() => lanes().length === 2, "board lanes");
  const laneCount = (name: string) => present(document.querySelector(`[data-linear-state="${name}"] h3 .el-count`)).textContent;
  assert.deepEqual([laneCount("Draft"), laneCount("Todo")], ["71", "142"]);
  assert.match(present(document.querySelector(".el-board-nav h2")).textContent, /Growth · 213 issues/);
});

test("Paging: a view stops at the limit and says so in the caption", async (t) => {
  const api = pagedApi({ growth: BROWSE_ISSUE_LIMIT + 150 });
  const { open } = pageHarness(t, api);
  growthPrefs();
  await open();
  await settle(() => /Growth · 1,000 issues/.test(caption()) && document.querySelector(".el-limit-note"), "capped view", 200);
  assert.equal(present(document.querySelector(".el-limit-note")).textContent, "First 1,000 issues; search to find others.");
  assert.equal(api.pages("TeamIssues").length, 10, "no page past the limit is read");
  assert.equal(refreshSlot(), "");
});

test("Paging: switching team stops the old paging and none of its late pages show", async (t) => {
  const api = pagedApi({ mine: 2, growth: 250 });
  const { open } = pageHarness(t, api);
  growthPrefs();
  api.hold(true);
  await open();
  await settle(() => /Growth · 100 issues/.test(caption()) && api.pages("TeamIssues").includes("100"), "first page, second waiting");
  assert.equal(refreshSlot(), "Loading…", "the caption says pages are still arriving");
  const scope = present(document.querySelector<HTMLDetailsElement>("[data-el-page-header] .el-scope"));
  await React.act(async () => present(scope.querySelector<HTMLElement>("summary")).click());
  await React.act(async () => present(buttonNamed("My issues", scope)).click());
  api.hold(false);
  api.release();
  await settle(() => /Assigned to me · 2 issues/.test(caption()), "my issues");
  for (let i = 0; i < 10; i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.deepEqual(api.pages("TeamIssues"), [null, "100"], "the Growth paging stopped at the page in flight");
  assert.match(caption(), /Assigned to me · 2 issues/);
  assert.equal(document.querySelector('[data-open-issue^="GRO-"], [data-open-issue="GRO-100"]'), null);
  assert.ok(!present(document.querySelector("main")).textContent.includes("Issue GRO"), "no Growth issue was applied late");
  assert.equal(refreshSlot(), "");
});

test("Paging: a failed page keeps what loaded, shows the connection notice, and Try again finishes the view", async (t) => {
  const api = pagedApi({ growth: 250 });
  const { open } = pageHarness(t, api);
  growthPrefs();
  api.fail("200");
  await open();
  await settle(() => notice(), "connection notice", 100);
  assert.match(caption(), /Growth · 200 issues/);
  assert.match(present(notice()).textContent, /Linear cannot be reached/);
  assert.equal(refreshSlot(), "");
  api.fail("200", false);
  await React.act(async () => present(buttonNamed("Try again", present(notice()))).click());
  await settle(() => !notice() && /Growth · 250 issues/.test(caption()), "after Try again", 100);
});

test("Settings card: toggling 'Linear · For you' off removes the sidebar card live and shows SinceLastLooked on the Linear page", async (t) => {
  const { Context, Service } = await import("@deepseek-ai/cordis");
  const { window } = new JSDOM("<div id='settings'></div><main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });

  const lastSeen = at(6 * 60 * minute);
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  localStorage.setItem("enrichlayer.linear.last-seen.v1", lastSeen);
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: lastSeen, states: { "id-1": "Todo" } }));

  class FakeSidebarSections extends Service {
    cards: Card[] = [];
    constructor(root: InstanceType<typeof Context>) {
      super(root, "sidebarSections");
    }
    registerCard(card: Card) {
      this.ctx.effect(() => {
        this.cards = [...this.cards, card];
        return () => {
          this.cards = this.cards.filter((c) => c !== card);
        };
      });
    }
  }

  const Switch = (props: Readonly<{ label: string; checked: boolean; onCheckedChange: (checked: boolean) => void }>) =>
    React.createElement("button", {
      type: "button",
      role: "switch",
      "aria-label": props.label,
      "aria-checked": String(props.checked),
      onClick: () => props.onCheckedChange(!props.checked),
    }, props.label);

  let settingsCard: Readonly<{ id: string; title: string; component: ComponentType }> | undefined;
  let linearPage: Drawn | undefined;

  const cordisRoot = new Context();
  const sidebar = new FakeSidebarSections(cordisRoot);
  cordisRoot.provide("ui", true);
  cordisRoot.set("ui", { Switch });
  cordisRoot.provide("react", true);
  cordisRoot.set("react", React);
  cordisRoot.provide("pages", true);
  cordisRoot.set("pages", { register(value: Drawn) { linearPage = value; } });
  cordisRoot.provide("panels", true);
  cordisRoot.set("panels", { register() {} });
  cordisRoot.provide("host", true);
  cordisRoot.set("host", {
    request: async () => ({
      status: 200,
      body: JSON.stringify({
        data: {
          organization: { name: "EL" },
          teams: { nodes: [] },
          viewer: {
            displayName: "Me",
            assignedIssues: {
              nodes: [issue(1, "Confirm the company page sitemap split", started, 58 * minute)],
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          },
        },
      }),
    }),
  });
  let relayNow: Readonly<Record<string, unknown>> = { status: "idle" };
  const emptyAgents = { agents: [], running: [] };
  cordisRoot.provide("relay", true);
  cordisRoot.set("relay", { snapshot: () => relayNow, subscribe: () => () => {} });
  cordisRoot.provide("agents", true);
  cordisRoot.set("agents", { addTool() {}, addInstructions() {}, snapshot: () => emptyAgents, subscribe: () => () => {} });
  cordisRoot.provide("navigation", true);
  cordisRoot.set("navigation", { open: async () => ({ status: "opened" }) });
  cordisRoot.provide("conversation", true);
  cordisRoot.set("conversation", { ui: {}, registerLinkPreview() {}, registerAccessory() {}, publish: async () => "m1" });
  cordisRoot.provide("settingsCards", true);
  cordisRoot.set("settingsCards", { register(card: { id: string; title: string; component: ComponentType }) { settingsCard = card; } });

  const pluginFiber = cordisRoot.plugin((ctx) => {
    apply(ctx as unknown as Parameters<typeof apply>[0]);
  });
  await (pluginFiber as unknown as { await?: () => Promise<void> }).await?.();

  const settingsRoot = createRoot(present(document.getElementById("settings")));
  const pageRoot = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(async () => { settingsRoot.unmount(); pageRoot.unmount(); });
    await pluginFiber.dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });

  assert.equal(sidebar.cards.length, 1);
  assert.equal(present(sidebar.cards[0]).id, "linear-for-you");
  assert.ok(settingsCard);
  assert.equal(settingsCard.id, "linear");

  await React.act(async () => {
    settingsRoot.render(React.createElement(present(settingsCard).component));
    pageRoot.render(React.createElement(present(linearPage).component));
  });
  await settle(() => /Assigned to me · 1 issue/.test(caption()), "linear page ready");
  assert.equal(document.querySelector(".el-since"), null, "SinceLastLooked hidden while sidebar card is shown");

  const toggle = () => present(document.querySelector<HTMLButtonElement>('button[role="switch"][aria-label="Show \'Linear · For you\' widget in left sidebar"]'));
  assert.equal(toggle().getAttribute("aria-checked"), "true");

  // Toggle OFF -> removes sidebar card live, writes storage, and shows SinceLastLooked on the Linear page
  await React.act(async () => { toggle().click(); });
  for (let i = 0; i < 6; i++) await React.act(async () => Promise.resolve());
  assert.equal(toggle().getAttribute("aria-checked"), "false");
  assert.equal(sidebar.cards.length, 0);
  assert.equal(localStorage.getItem("enrichlayer.linear.sidebar.v1"), "false");
  assert.ok(document.querySelector(".el-since"), "SinceLastLooked appears on Linear page when sidebar card is turned off");

  // Toggle ON -> re-registers sidebar card live and hides redundant SinceLastLooked on Linear page
  await React.act(async () => { toggle().click(); });
  for (let i = 0; i < 6; i++) await React.act(async () => Promise.resolve());
  assert.equal(toggle().getAttribute("aria-checked"), "true");
  assert.equal(sidebar.cards.length, 1);
  assert.equal(localStorage.getItem("enrichlayer.linear.sidebar.v1"), "true");
  assert.equal(document.querySelector(".el-since"), null);

  // Also available directly inside Linear's in-page View settings menu ("For you in sidebar")
  const inPageCheck = present(document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Show Linear · For you in Buzz\'s left sidebar"]'));
  assert.equal(inPageCheck.checked, true);
  await React.act(async () => { inPageCheck.click(); });
  for (let i = 0; i < 6; i++) await React.act(async () => Promise.resolve());
  assert.equal(sidebar.cards.length, 0);
  assert.equal(inPageCheck.checked, false);
  assert.equal(toggle().getAttribute("aria-checked"), "false");
  assert.ok(document.querySelector(".el-since"));

  // "Ask before my agent changes Linear": per person, so shown only once Buzz knows who is signed in; off by default.
  const confirm = () => document.querySelector<HTMLButtonElement>('button[role="switch"][aria-label="Ask before my agent changes Linear"]');
  assert.equal(confirm(), null);
  relayNow = { status: "ready", scope: "https://relay.test:me" };
  await React.act(async () => { settingsRoot.render(React.createElement(present(settingsCard).component)); });
  assert.equal(present(confirm()).getAttribute("aria-checked"), "false");
  await React.act(async () => { present(confirm()).click(); });
  assert.equal(present(confirm()).getAttribute("aria-checked"), "true");
  assert.deepEqual(JSON.parse(present(localStorage.getItem("enrichlayer.linear.agent-confirm.v1"))), { me: true });
  await React.act(async () => { present(confirm()).click(); });
  assert.equal(present(confirm()).getAttribute("aria-checked"), "false");
  assert.deepEqual(JSON.parse(present(localStorage.getItem("enrichlayer.linear.agent-confirm.v1"))), {});
});
