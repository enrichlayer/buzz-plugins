import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { apply, caughtUpStates, forYouAge, forYouChange, forYouChangeText, forYouSummary, FOR_YOU_LIMIT } from "./plugin.js";

const minute = 60_000;
const at = (ago) => new Date(Date.now() - ago).toISOString();
const issue = (n, title, [name, type], ago) => ({
  id: `id-${n}`, identifier: `GRO-${n}`, title, url: `https://linear.app/el/issue/GRO-${n}`, updatedAt: at(ago),
  state: { id: name, name, type, position: 0 }, team: { id: "t", key: "GRO", name: "Growth" },
});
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
  assert.equal(forYouChangeText(moved, { kind: "moved", from: "Todo" }), "Moved Todo → In Progress");
  assert.equal(forYouChangeText(moved, { kind: "new" }), "Newly assigned · In Progress");
  // A row's trailing text stays a few characters: it never wraps in a narrow card.
  const now = Date.now();
  assert.equal(forYouAge(new Date(now - 20_000).toISOString(), now), "now");
  assert.equal(forYouAge(new Date(now - 58 * minute).toISOString(), now), "58m");
  assert.equal(forYouAge(new Date(now - 26 * 60 * minute).toISOString(), now), "26h");
  assert.equal(forYouAge(new Date(now - 72 * 60 * minute).toISOString(), now), "3d");
});

function harness(t, { key = "lin_api_test", response, relay, legacy = false } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const lastSeen = at(6 * 60 * minute);
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  localStorage.setItem("enrichlayer.linear.last-seen.v1", lastSeen);
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: lastSeen, states: { "id-1": "Todo", "id-2": "Backlog", "id-4": "Todo", "id-5": "Todo", "id-6": "Todo", "id-7": "Todo", "id-9": "Backlog" } }));
  const registered = {};
  const sections = legacy ? { register: (value) => { registered.section = value; } } : { registerCard: (value) => { registered.card = value; } };
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globalThis[name];
  });
  apply({
    react: React,
    reflect: { get: (name) => (name === "sidebarSections" ? sections : undefined) },
    relay,
    pages: { register(value) { registered.page = value; } },
    panels: { register() {} },
    host: { request: async () => response ?? new Promise(() => {}) },
  });
  return { root, registered };
}

/** Buzz's Row, recorded: the card must give it a one-line label and short trailing text. */
function recordingRow(rows) {
  return function Row(props) {
    rows.push(props);
    return React.createElement("div", { "data-row": props.label }, props.icon, props.label, props.trailing);
  };
}

const assigned = (nodes) => ({ status: 200, body: JSON.stringify({ data: { organization: { name: "EL" }, viewer: { displayName: "Me", assignedIssues: { nodes, pageInfo: { hasNextPage: false } } } } }) });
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
  const { card } = registered;
  assert.equal(card.id, "linear-for-you");
  assert.equal(card.title, "Linear · For you");
  // The title icon is marked up like Buzz's own section icons, so Buzz's header gives it its slot and gap.
  assert.equal(card.icon.type, "span");
  assert.equal(card.icon.props["data-sidebar-group-icon"], "");
  assert.equal(card.icon.props.children.type, "svg");
  assert.deepEqual(card.actions.map((action) => action.label), ["Mark all as seen"]);

  let rows = [];
  await React.act(async () => root.render(React.createElement(card.component, { Row: recordingRow(rows) })));
  await React.act(async () => {});
  rows = [];
  await React.act(async () => root.render(React.createElement(card.component, { Row: recordingRow(rows), key: "again" })));
  const issueRows = rows.filter((row) => row.destination.params);
  assert.equal(issueRows.length, FOR_YOU_LIMIT);
  assert.deepEqual(issueRows.map((row) => row.label), changedIssues.slice(0, FOR_YOU_LIMIT).map((item) => item.title));
  assert.deepEqual(issueRows.map((row) => row.trailing), ["58m", "1h", "2h", "3h", "4h"]);
  assert.deepEqual(issueRows[0].destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue: "GRO-1", in: "panel" } });
  const more = rows.at(-1);
  assert.equal(more.label, "2 more in Linear");
  assert.deepEqual(more.destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });

  const main = document.querySelector("main");
  assert.equal(main.querySelector("p").textContent, "1 new · 2 moved · 4 updated");
  const icon = main.querySelector('[data-row="Confirm the company page sitemap split with Rae"] [role="img"]');
  assert.equal(icon.getAttribute("aria-label"), "In Progress");
  assert.equal(icon.querySelector("svg").getAttribute("aria-hidden"), "true");
  const tooltips = [...main.querySelectorAll("[title]")].map((element) => element.title);
  assert.ok(tooltips.includes("GRO-1 Confirm the company page sitemap split with Rae\nMoved Todo → In Progress · 58m ago"), tooltips.join("|"));
  assert.ok(tooltips.includes("GRO-3 Investigate duplicate Slack mentions\nNewly assigned · Triage · 2h ago"));
  assert.ok(tooltips.includes("GRO-2 Add the pricing comparison table to the lander\nUpdated · Backlog · 1h ago"));

  await React.act(async () => card.actions[0].onSelect());
  assert.equal(main.textContent, "You’re all caught up.");
  assert.equal(main.querySelector("p").getAttribute("role"), "status");
  const saved = JSON.parse(localStorage.getItem("enrichlayer.linear.caught-up-states.v1"));
  assert.equal(saved.at, localStorage.getItem("enrichlayer.linear.last-seen.v1"));
  assert.equal(saved.states["id-1"], "In Progress");
  assert.equal(saved.states["id-3"], "Triage");
});

test("For you card: without a key it offers to add one on the Linear page", async (t) => {
  const { root, registered } = harness(t, { key: "" });
  const rows = [];
  await React.act(async () => root.render(React.createElement(registered.card.component, { Row: recordingRow(rows) })));
  assert.match(document.querySelector("main p").textContent, /^Connect Linear/);
  assert.equal(rows.at(-1).label, "Add your Linear key");
  assert.deepEqual(rows.at(-1).destination, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });
});

test("For you card: a failed load says why and opens Linear", async (t) => {
  const failed = harness(t, { response: { status: 401, body: "" } });
  const rows = [];
  await React.act(async () => failed.root.render(React.createElement(failed.registered.card.component, { Row: recordingRow(rows) })));
  assert.equal(document.querySelector("main p").textContent, "Linear refused this API key. Check it and save it again.");
  assert.equal(document.querySelector("main p").getAttribute("role"), "alert");
  assert.equal(rows.at(-1).label, "Open Linear");
});

test("For you card: loading is a status line", async (t) => {
  const { root, registered } = harness(t);
  await React.act(async () => root.render(React.createElement(registered.card.component, { Row: recordingRow([]) })));
  assert.equal(document.querySelector("main p").textContent, "Loading your issues…");
  assert.equal(document.querySelector("main p").getAttribute("role"), "status");
});

test("For you on older hosts: rows shorthand with the same labels, ages and cap", async (t) => {
  const { registered } = harness(t, { legacy: true, response: assigned(changedIssues) });
  const { section } = registered;
  assert.equal(section.version, 1);
  assert.equal(section.icon.props["data-sidebar-group-icon"], "");
  const off = section.rows.subscribe(() => {});
  await new Promise((resolve) => setTimeout(resolve, 0));
  const rows = section.rows.snapshot();
  off();
  assert.equal(rows.length, FOR_YOU_LIMIT + 1);
  assert.deepEqual(rows.map((row) => row.status), ["58m", "1h", "2h", "3h", "4h", undefined]);
  assert.equal(rows[0].label, changedIssues[0].title);
  assert.equal(rows.at(-1).label, "2 more in Linear");
  assert.deepEqual(section.select(rows.at(-1)), { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues" });
  assert.equal(section.select(rows[0]).params.issue, "GRO-1");
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
});

test("For you without sidebar cards: the Linear page shows what changed on top of the list", async (t) => {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await React.act(() => root.unmount());
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globalThis[name];
  });
  const lastSeen = at(6 * 60 * minute);
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  localStorage.setItem("enrichlayer.linear.last-seen.v1", lastSeen);
  localStorage.setItem("enrichlayer.linear.caught-up-states.v1", JSON.stringify({ at: lastSeen, states: { "id-1": "Todo", "id-2": "Backlog" } }));
  let page;
  apply({
    react: React,
    pages: { register: (value) => { page = value; } },
    panels: { register() {} },
    host: { request: async () => assigned(changedIssues.slice(0, 2)) },
  });
  await React.act(async () => root.render(React.createElement(page.component, {})));
  for (let i = 0; i < 5 && !document.querySelector(".el-since"); i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const since = document.querySelector(".el-since");
  assert.ok(since, document.querySelector("main").textContent.slice(0, 300));
  assert.match(since.textContent, /1 moved · 1 updated/);
  assert.match(since.textContent, /Moved Todo → In Progress · 58m ago/);
  const markSeen = [...since.querySelectorAll("button")].find((button) => button.textContent === "Mark all as seen");
  await React.act(async () => markSeen.click());
  assert.equal(document.querySelector(".el-since").textContent, "You’re all caught up.");
});

for (const [label, key, response, expected] of [
  ["authenticated read", "fixture", assigned([]), "ready"],
  ["rejected credential", "fixture", { status: 401, body: "" }, "attention"],
  ["missing credential", "", null, "attention"],
]) {
  test(`Linear page reports ${label} to EL Hub in the active window`, async (t) => {
    const connection = { status: "ready", scope: "community:viewer" };
    const relay = { snapshot: () => connection, subscribe: () => () => {} };
    const { root, registered } = harness(t, { key, response, relay });
    let notified = false;
    window.addEventListener("el-readiness-changed", () => { notified = true; });
    await React.act(async () => root.render(React.createElement(registered.page.component)));
    const result = JSON.parse(window.sessionStorage.getItem("el.readiness.v1:linear:community:viewer"));
    assert.equal(result.state, expected);
    assert.ok(result.checkedAt > 0);
    assert.deepEqual(Object.keys(result).sort(), ["checkedAt", "state", "summary"]);
    assert.ok(notified);
  });
}

/** Specificity [ids, classes, types] of one selector, enough for the selectors in these sheets. */
function specificity(selector) {
  const total = [0, 0, 0];
  const add = (s) => s.forEach((n, k) => { total[k] += n; });
  const identEnd = (i) => { while (i < selector.length && /[\w-]/.test(selector[i])) i++; return i; };
  const closeParen = (i) => { for (let depth = 0; ; i++) { if (selector[i] === "(") depth++; else if (selector[i] === ")" && --depth === 0) return i; } };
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
const compareSpecificity = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
function selectorList(text) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if ("([".includes(text[i])) depth++;
    else if (")]".includes(text[i])) depth--;
    else if (text[i] === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  return [...parts, text.slice(start)].map((part) => part.trim());
}
/** The display a browser gives `element`: the matching declaration with the highest specificity, later winning ties. */
function cascadedDisplay(element) {
  let winner = null;
  for (const sheet of element.ownerDocument.styleSheets) {
    for (const rule of sheet.cssRules) {
      const display = rule.style?.getPropertyValue("display");
      if (!display) continue;
      for (const selector of selectorList(rule.selectorText)) {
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
  document.querySelector("main").innerHTML = `<div class="el-daily"><div class="el-ticket">
    <a data-el-linear-preview href="https://linear.app/el/issue/GRO-1442"><span class="el-preview-heading"><small>GRO-1442</small></span><strong>Title</strong></a>
    <a data-el-linear-preview href="https://linear.app/el/issue/GRO-1442">GRO-1442</a></div></div>
    <p><a data-el-linear-preview href="https://linear.app/el/issue/GRO-7">card</a></p>`;
  const [preview, bareId, elsewhere] = document.querySelectorAll("a");
  assert.equal(cascadedDisplay(bareId).display, "none");
  assert.equal(cascadedDisplay(preview).display, "grid");
  // Without a host rule, Linear's own card layout applies.
  assert.equal(cascadedDisplay(elsewhere).display, "flex");
  assert.equal(cascadedDisplay(preview.querySelector(".el-preview-heading")).display, "flex");
});
