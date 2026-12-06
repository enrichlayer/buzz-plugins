import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import type { Variables } from "./helpers.ts";
import type { ComponentType } from "react";
import {
  apply, applyIssueChanges, BROWSE_ISSUE_LIMIT, highlightParts, instantSearch, moreFromLinear, parseTeamToken, readSavedViews,
  SAVED_VIEWS_MAX, SAVED_VIEWS_MAX_CHARS, SAVED_VIEWS_STORAGE, SEARCH_DEBOUNCE_MS, SYNC_INTERVAL_MS, FULL_REFRESH_MS, VISIBLE_SYNC_MS,
  syncedLabel, writeSavedViews,
} from "./plugin.ts";

const KEY = "lin_api_test";
const minute = 60_000;
const state = (name: string, type: string) => ({ id: name, name, type, position: 0 });
const todo = state("Todo", "unstarted");
const done = state("Done", "completed");
const growth = { id: "team-g", key: "GRO", name: "Growth" };
const other = { id: "team-o", key: "OPS", name: "Ops" };
/** An issue as Linear's queries select it (the plugin's Issue). */
type Issue = Parameters<typeof applyIssueChanges>[0][number];
// An issue as the test writes it: the fields the plugin reads; project and labels only where a test sets them.
const issue = (n: number, title: string, extra = {}): Issue => ({
  id: `id-${n}`, identifier: `GRO-${n}`, title, url: `https://linear.app/el/issue/GRO-${n}`,
  updatedAt: new Date(Date.now() - n * minute).toISOString(), sortOrder: n, priorityLabel: "No priority",
  state: todo, team: growth, assignee: { id: "me", displayName: "Me" }, ...extra,
}) as Issue;

const memoryStorage = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: unknown) => data.set(k, String(v)), removeItem: (k: string) => data.delete(k), data };
};

test("instantSearch: identifier exact > title prefix > word match > anywhere; accents and case ignored; labels, project, assignee", () => {
  const issues = [
    issue(1, "Ship the café menu"),
    issue(2, "Menu bar polish"),
    issue(1449, "Unrelated"),
    issue(3, "Rename", { labels: { nodes: [{ name: "Menus" }] } }),
    issue(4, "Mainmenu cleanup"),
    issue(5, "Other", { project: { name: "Onboarding" }, assignee: { id: "x", displayName: "Zoë Park" } }),
  ];
  assert.deepEqual(instantSearch(issues, "menu").map((item) => item.identifier), ["GRO-2", "GRO-1", "GRO-3", "GRO-4"]);
  assert.deepEqual(instantSearch(issues, "1449").map((item) => item.identifier), ["GRO-1449"]);
  assert.deepEqual(instantSearch(issues, "gro-1449").map((item) => item.identifier), ["GRO-1449"]);
  assert.deepEqual(instantSearch(issues, "CAFE").map((item) => item.identifier), ["GRO-1"]);
  assert.deepEqual(instantSearch(issues, "zoe onboard").map((item) => item.identifier), ["GRO-5"]);
  assert.deepEqual(instantSearch(issues, "  "), []);
});

test("highlightParts: marks every word, accent-insensitive, keeping the original text", () => {
  assert.deepEqual(highlightParts("Ship the Café menu", "cafe men"),
    [{ text: "Ship the ", match: false }, { text: "Café", match: true }, { text: " ", match: false }, { text: "men", match: true }, { text: "u", match: false }]);
  assert.deepEqual(highlightParts("Plain", ""), [{ text: "Plain", match: false }]);
});

test("moreFromLinear: only server results not already shown, deduplicated by id", () => {
  const shown = [issue(1, "a"), issue(2, "b")];
  assert.deepEqual(moreFromLinear(shown, [issue(2, "b"), issue(7, "c"), issue(7, "c"), issue(8, "d")]).map((item) => item.id), ["id-7", "id-8"]);
});

test("applyIssueChanges: updates in place, adds new ones on top, drops closed, moved, unassigned and archived", () => {
  const view = [issue(1, "one"), issue(2, "two"), issue(3, "three"), issue(4, "four"), issue(5, "five")];
  const changed = [
    issue(1, "one renamed"),
    issue(2, "two", { state: done }),
    issue(3, "three", { team: other }),
    issue(4, "four", { archivedAt: new Date().toISOString() }),
    issue(9, "brand new", { updatedAt: new Date().toISOString() }),
    issue(10, "elsewhere", { team: other }),
  ];
  const team = applyIssueChanges(view, changed, "team:team-g", "me");
  assert.deepEqual(team.map((item) => item.title), ["brand new", "one renamed", "five"]);
  assert.equal(team[2], view[4], "an unchanged issue keeps its object");
  assert.deepEqual(applyIssueChanges(view, [issue(2, "two", { state: done })], "team:team-g:closed", "me").map((item) => item.state.name),
    ["Todo", "Done", "Todo", "Todo", "Todo"]);
  const mine = applyIssueChanges(view, [issue(1, "one", { assignee: { id: "someone", displayName: "S" } })], "mine", "me");
  assert.deepEqual(mine.map((item) => item.id), ["id-2", "id-3", "id-4", "id-5"]);
});

test("Saved views: versioned, owned by the key, corrupt data reads empty, at most 5 views of 1,000 issues under a size cap", () => {
  const storage = memoryStorage();
  storage.setItem(SAVED_VIEWS_STORAGE, "{not json");
  assert.deepEqual(readSavedViews(storage, KEY).views, {});
  storage.setItem(SAVED_VIEWS_STORAGE, JSON.stringify({ v: 1, owner: "x", views: { mine: { issues: [] } } }));
  assert.deepEqual(readSavedViews(storage, KEY).views, {}, "another key's views are not read");
  const many = Array.from({ length: BROWSE_ISSUE_LIMIT + 5 }, (_, n) => issue(n, `Issue ${n}`));
  const views = Object.fromEntries(Array.from({ length: 7 }, (_, n) => [`team:t${n}`, { issues: n === 6 ? many : [issue(n, "x")], syncedAt: 1, fullAt: 1, usedAt: n }]));
  const kept = writeSavedViews(storage, KEY, { viewerId: "me", teams: null, views });
  assert.equal(Object.keys(kept.views).length, SAVED_VIEWS_MAX);
  assert.ok(!kept.views["team:t0"] && !kept.views["team:t1"], "least recently used go first");
  const read = readSavedViews(storage, KEY);
  assert.equal(read.views["team:t6"].issues.length, BROWSE_ISSUE_LIMIT);
  assert.equal(read.viewerId, "me");
  assert.ok(present(storage.getItem(SAVED_VIEWS_STORAGE)).length <= SAVED_VIEWS_MAX_CHARS);
  // Over the size cap, the least recently used views are dropped until it fits.
  const big = Array.from({ length: BROWSE_ISSUE_LIMIT }, (_, n) => issue(n, "x".repeat(900)));
  const heavy = writeSavedViews(storage, KEY, { viewerId: "me", teams: null,
    views: Object.fromEntries(Array.from({ length: 4 }, (_, n) => [`team:h${n}`, { issues: big, syncedAt: 1, fullAt: 1, usedAt: n }])) });
  assert.ok(Object.keys(heavy.views).length < 4 && heavy.views["team:h3"]);
  assert.ok(present(storage.getItem(SAVED_VIEWS_STORAGE)).length <= SAVED_VIEWS_MAX_CHARS);
  // A full storage drops views instead of throwing.
  const full = { ...memoryStorage(), setItem() { throw new Error("QuotaExceededError"); } };
  assert.doesNotThrow(() => writeSavedViews(full, KEY, { viewerId: "", teams: null, views: { mine: { issues: [issue(1, "a")], syncedAt: 1, fullAt: 1, usedAt: 1 } } }));
});

test("syncedLabel: just now, minutes, hours, days", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");
  assert.equal(syncedLabel(now - 20_000, now), "updated just now");
  assert.equal(syncedLabel(now - 2 * minute, now), "updated 2 min ago");
  assert.equal(syncedLabel(now - 3 * 60 * minute, now), "updated 3 h ago");
  assert.equal(syncedLabel(now - 2 * 24 * 60 * minute, now), "updated 2 d ago");
});

/** A response the fake hands back as it is (a rate limit, for example). */
type Response = Readonly<{ status: number; body: string }>;
/** What a test sets on the fake Linear: the assigned issues, the server search, the sync's changes, and holding every read. */
type FakeLinearOptions = {
  mine?: readonly Issue[];
  search?: (term: string | undefined) => readonly Issue[] | Error;
  changes?: (variables: Variables) => (readonly Issue[] & Readonly<{ status?: undefined }>) | Response;
  hold?: boolean;
};
// A fake Linear: the page's reads, the server search and the sync's changed-issues read.
function fakeLinear({ mine = [], search = () => [], changes = () => [], hold = false }: FakeLinearOptions = {}) {
  const requests: Readonly<{ name: string; variables: Variables }>[] = [];
  const reply = (data: unknown) => ({ status: 200, body: JSON.stringify({ data }) });
  const page = (nodes: unknown) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });
  async function request({ body }: { body: string }) {
    const { query, variables } = graphqlRequest(body);
    const name = present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1];
    requests.push({ name, variables });
    if (hold) return new Promise<Response>(() => {});
    switch (name) {
      case "WorkflowStates": return reply({ viewer: { teams: { nodes: [{ id: "team-g" }] } },
        teams: { nodes: [{ ...growth, states: { nodes: [todo, done] } }, { ...other, states: { nodes: [todo, done] } }] } });
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { id: "me", displayName: "Me", assignedIssues: page(mine) } });
      case "TeamIssues": return reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, issues: page(mine) });
      case "Search": {
        const result = search(variables.term);
        return result instanceof Error ? Promise.reject(result) : reply({ organization: { name: "EL" }, viewer: { displayName: "Me" }, searchIssues: page(result) });
      }
      case "SyncChanges": {
        const result = changes(variables);
        return result?.status ? result : reply({ viewer: { id: "me" }, issues: page(result) });
      }
      default: return reply({});
    }
  }
  return { request, requests, named: (name: string) => requests.filter((item) => item.name === name) };
}

function setup(t: TestContext, api: ReturnType<typeof fakeLinear>, { saved }: { saved?: Parameters<typeof writeSavedViews>[2] } = {}) {
  const { window } = new JSDOM("<main></main>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  // React's old-browser input polyfill (React loaded before this window) listens with attachEvent.
  Object.assign(window.HTMLElement.prototype, { attachEvent() {}, detachEvent() {} });
  localStorage.setItem("enrichlayer.linear.api-key.v1", KEY);
  if (saved) writeSavedViews(localStorage, KEY, saved);
  const disposers: (() => void)[] = [];
  let page: Readonly<{ component: ComponentType<Readonly<Record<string, unknown>>> }> | undefined;
  apply(host({ react: React, pages: { register: (value: typeof page) => { page = value; } }, panels: { register() {} }, host: { request: api.request },
    effect: (setupEffect: () => void | (() => void)) => { const dispose = setupEffect(); if (typeof dispose === "function") disposers.push(dispose); } }));
  let root: ReturnType<typeof createRoot> | null = null;
  const deactivate = () => { for (const dispose of disposers.splice(0)) dispose(); };
  t.after(async () => {
    if (root) { const mounted = root; await React.act(() => mounted.unmount()); }
    deactivate();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  return {
    deactivate,
    async open() {
      const mounted = createRoot(present(document.querySelector("main")));
      root = mounted;
      await React.act(async () => mounted.render(React.createElement(present(page).component, {})));
    },
  };
}

const flush = async (ms = 0) => React.act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
async function settle(condition: () => unknown, label: string, tries = 40) {
  for (let i = 0; i < tries && !condition(); i += 1) await flush();
  assert.ok(condition(), `${label}: ${present(document.querySelector("main")).textContent.slice(0, 400)}`);
}
function type(value: string) {
  const input = present(document.querySelector<HTMLInputElement>("input[type=search]"));
  // React was loaded before this jsdom window existed, so it notices typed text through its keyup polyfill.
  const setter = present(present(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")).set);
  input.focus();
  setter.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  input.dispatchEvent(new window.Event("keyup", { bubbles: true }));
}
const rowIds = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(".el-issue-row")].map((row) => row.dataset.openIssue);
const more = () => document.querySelector("[aria-label='More from Linear']");
const savedView = (name: string, issues: Issue[], at = Date.now()): Parameters<typeof writeSavedViews>[2] => ({ viewerId: "me", teams: null, views: { [name]: { issues, syncedAt: at, fullAt: at, usedAt: at } } });

test("Page: the saved copy paints in the first frame, before Linear answers, with its freshness", async (t) => {
  const api = fakeLinear({ hold: true });
  const { open } = setup(t, api, { saved: savedView("mine", [issue(1, "Saved one"), issue(2, "Saved two")], Date.now() - 2 * minute) });
  await open();
  assert.deepEqual(rowIds(), ["id-1", "id-2"]);
  assert.match(present(document.querySelector(".el-section-title")).textContent, /2 issues · Syncing…/);
  assert.ok(!/Loading from Linear/.test(present(document.querySelector("main")).textContent));
});

test("Page: typing filters saved issues at once with highlights; Linear is searched after a pause, the earlier keystroke dropped", async (t) => {
  const api = fakeLinear({ mine: [issue(1, "Fix billing"), issue(2, "Billing export"), issue(3, "Docs")],
    search: (term) => [issue(2, "Billing export"), issue(77, "Billing brand new", { team: other })] });
  const { open } = setup(t, api);
  await open();
  await settle(() => rowIds().length === 3, "loaded");
  await React.act(async () => type("bil"));
  await React.act(async () => type("billing"));
  assert.deepEqual(rowIds(), ["id-2", "id-1"], "instant, title prefix first");
  assert.deepEqual([...document.querySelectorAll("mark.el-match")].map((mark) => mark.textContent), ["Billing", "billing"]);
  assert.equal(api.named("Search").length, 0, "not before the pause");
  assert.match(present(document.querySelector("main")).textContent, /Searching Linear…/);
  await flush(SEARCH_DEBOUNCE_MS + 50);
  await settle(() => more(), "more from Linear");
  assert.deepEqual(api.named("Search").map((item) => item.variables.term), ["billing"], "the earlier keystroke never asked Linear");
  assert.deepEqual(rowIds(present(more())), ["id-77"], "only the issue not already shown, once");
  assert.deepEqual(rowIds().slice(0, 2), ["id-2", "id-1"], "the instant results stay");
  assert.ok(!/Searching Linear…/.test(present(document.querySelector("main")).textContent));
  assert.ok(present(more()).closest(".el-issue-list"), "a group in the same list, not a popup");
  assert.equal(document.querySelectorAll(".el-issue-list").length, 1);
  // The board shows the same results in its lanes, with More from Linear as one more lane.
  const board = [...document.querySelectorAll("button")].find((button) => button.textContent === "Board");
  await React.act(async () => present(board).click());
  await settle(() => document.querySelector("[aria-label='Linear kanban board'] [aria-label='More from Linear']"), "board lane");
  assert.deepEqual([...present(more()).querySelectorAll<HTMLElement>("[data-open-issue]")].map((button) => button.dataset.openIssue), ["id-77"]);
  assert.deepEqual([...document.querySelectorAll<HTMLElement>("[data-linear-state] [data-open-issue]")].map((button) => button.dataset.openIssue).sort(), ["id-1", "id-2"]);
});

test("Page: Enter searches Linear at once; a failure keeps the instant results with a quiet line", async (t) => {
  const api = fakeLinear({ mine: [issue(1, "Fix billing")], search: () => new Error("offline") });
  const { open } = setup(t, api);
  await open();
  await settle(() => rowIds().length === 1, "loaded");
  await React.act(async () => type("fix"));
  await React.act(async () => present(document.querySelector("form[role=search]")).dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })));
  await settle(() => /Couldn't reach Linear; showing saved issues/.test(present(document.querySelector("main")).textContent), "failure line", 10);
  assert.ok(api.named("Search").length >= 1);
  assert.deepEqual(rowIds(), ["id-1"]);
});

test("Page: a repeated search shows Linear's cached answer at once and checks again", async (t) => {
  const api = fakeLinear({ mine: [issue(1, "Fix billing")], search: () => [issue(50, "Billing elsewhere")] });
  const { open } = setup(t, api);
  await open();
  await settle(() => rowIds().length === 1, "loaded");
  await React.act(async () => type("billing"));
  await flush(SEARCH_DEBOUNCE_MS + 50);
  await settle(() => more(), "first answer");
  await React.act(async () => type(""));
  await React.act(async () => type("billing"));
  assert.deepEqual(rowIds(present(more())), ["id-50"], "cached at once");
  await flush(SEARCH_DEBOUNCE_MS + 50);
  await settle(() => api.named("Search").length === 2, "checked again");
});

async function syncSetup(t: TestContext, api: ReturnType<typeof fakeLinear>, saved: Parameters<typeof writeSavedViews>[2]) {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const harness = setup(t, api, { saved });
  const tick = async () => { t.mock.timers.tick(SYNC_INTERVAL_MS); for (let i = 0; i < 10; i++) await flush(); };
  return { ...harness, tick };
}
const stored = () => readSavedViews(localStorage, KEY);

test("Sync: every interval reads only what changed since the last sync and applies adds, updates and removals", async (t) => {
  const last = Date.now() - 4 * minute;
  const api = fakeLinear({ changes: () => [issue(1, "Renamed"), issue(2, "Two", { state: done }), issue(9, "New one", { updatedAt: new Date().toISOString() })] });
  const { tick } = await syncSetup(t, api, savedView("mine", [issue(1, "One"), issue(2, "Two"), issue(3, "Three")], last));
  await tick();
  const [read] = api.named("SyncChanges");
  assert.equal(read.variables.since, new Date(last - minute).toISOString(), "since the last sync, with a minute of overlap");
  assert.deepEqual(stored().views.mine.issues.map((item) => item.title), ["New one", "Renamed", "Three"]);
  assert.ok(stored().views.mine.syncedAt > last);
  assert.equal(api.named("Assigned").length, 0, "no full read");
});

test("Sync: a view last read in full over 30 minutes ago is read in full again (deleted issues drop out)", async (t) => {
  const api = fakeLinear({ mine: [issue(2, "Two")] });
  const { tick } = await syncSetup(t, api, savedView("mine", [issue(1, "Deleted"), issue(2, "Two")], Date.now() - FULL_REFRESH_MS - minute));
  await tick();
  assert.equal(api.named("Assigned").length, 1);
  assert.equal(api.named("SyncChanges").length, 0);
  assert.deepEqual(stored().views.mine.issues.map((item) => item.id), ["id-2"]);
});

test("Sync: Linear's rate limit backs off; unmount stops syncing", async (t) => {
  const api = fakeLinear({ changes: () => ({ status: 400, body: JSON.stringify({ errors: [{ message: "Rate limit", extensions: { code: "RATELIMITED" } }] }) }) });
  const { tick, deactivate } = await syncSetup(t, api, savedView("mine", [issue(1, "One")], Date.now() - minute));
  await tick();
  assert.equal(api.named("SyncChanges").length, 1);
  await tick();
  assert.equal(api.named("SyncChanges").length, 1, "backing off");
  deactivate();
  t.mock.timers.tick(10 * SYNC_INTERVAL_MS);
  await flush();
  assert.equal(api.named("SyncChanges").length, 1, "stopped");
});

test("Sync: nothing is read while offline", async (t) => {
  const api = fakeLinear({ changes: () => [] });
  const { tick } = await syncSetup(t, api, savedView("mine", [issue(1, "One")], Date.now() - minute));
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { ...globalThis.navigator, onLine: false }, configurable: true, writable: true });
  t.after(() => { if (original) Object.defineProperty(globalThis, "navigator", original); else Reflect.deleteProperty(globalThis, "navigator"); });
  await tick();
  assert.equal(api.named("SyncChanges").length, 0);
});

test("Removing the Linear key clears the saved issues", async (t) => {
  const api = fakeLinear({ mine: [issue(1, "One")] });
  const { open } = setup(t, api, { saved: savedView("mine", [issue(1, "One")]) });
  await open();
  await settle(() => [...document.querySelectorAll("button")].some((button) => button.textContent === "Remove key"), "key menu");
  assert.ok(localStorage.getItem(SAVED_VIEWS_STORAGE));
  const remove = [...document.querySelectorAll("button")].find((button) => button.textContent === "Remove key");
  await React.act(async () => present(remove).click());
  await settle(() => !localStorage.getItem(SAVED_VIEWS_STORAGE), "saved issues cleared");
  assert.equal(readSavedViews(localStorage, KEY).views.mine, undefined);
  await flush(50); // The key field takes focus after removal.
});

test("parseTeamToken: a known team key and a colon at the start, any case; anything else stays text", () => {
  const teams = [growth, other];
  assert.deepEqual(parseTeamToken("GRO:", teams), { team: growth, rest: "" });
  assert.deepEqual(parseTeamToken("ops: utm link", teams), { team: other, rest: "utm link" });
  assert.equal(parseTeamToken("XYZ: utm", teams), null, "unknown key");
  assert.equal(parseTeamToken("fix GRO: utm", teams), null, "not at the start");
  assert.equal(parseTeamToken("GRO-12", teams), null);
});

test("Page: on My issues, typing OPS: turns into a team tag; local and Linear search keep to that team; Backspace and × remove it; a team board keeps it text", async (t) => {
  const api = fakeLinear({ mine: [issue(1, "utm in growth"), issue(2, "utm in ops", { team: other })], search: () => [issue(30, "utm ops server", { team: other })] });
  const { open } = setup(t, api);
  await open();
  await settle(() => rowIds().length === 2 && document.querySelectorAll(".el-scope .el-menu-item").length === 3, "issues and teams loaded");
  const token = () => document.querySelector(".el-search-token");
  const input = () => present(document.querySelector<HTMLInputElement>("input[type=search]"));
  await React.act(async () => type("XYZ: utm"));
  assert.equal(token(), null, "an unknown key stays text");
  assert.equal(input().value, "XYZ: utm");
  await React.act(async () => type(""));
  await React.act(async () => type("ops:"));
  assert.equal(token()?.getAttribute("aria-label"), "Team filter: Ops");
  assert.equal(present(token()).textContent, "Ops · OPS");
  assert.equal(input().value, "");
  assert.equal(present(document.querySelector<HTMLLabelElement>(".el-search-field")).htmlFor, input().id, "the field still labels the input");
  await React.act(async () => type("utm"));
  assert.deepEqual(rowIds(), ["id-2"], "only Ops issues, though My issues is the board");
  assert.match(present(document.querySelector("[data-el-section-title]")).textContent, /Results for “utm” in Ops/);
  await flush(SEARCH_DEBOUNCE_MS + 50);
  await settle(() => more(), "Linear's answer");
  assert.deepEqual(present(api.named("Search").at(-1)).variables, { term: "utm", filter: { team: { id: { eq: "team-o" } } } });
  // Backspace at the start of the text removes the tag; elsewhere it edits the text.
  input().setSelectionRange(1, 1);
  await React.act(async () => input().dispatchEvent(new window.KeyboardEvent("keydown", { key: "Backspace", bubbles: true })));
  assert.ok(token(), "not at the start");
  input().setSelectionRange(0, 0);
  await React.act(async () => input().dispatchEvent(new window.KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true })));
  assert.equal(token(), null);
  assert.deepEqual(rowIds().slice(0, 2).sort(), ["id-1", "id-2"], "the whole workspace again");
  // The tag's × removes it too.
  await React.act(async () => type(""));
  await React.act(async () => type("GRO: utm"));
  assert.equal(token()?.getAttribute("aria-label"), "Team filter: Growth");
  assert.deepEqual(rowIds().filter((id) => id !== "id-30"), ["id-1"]);
  await React.act(async () => present(document.querySelector<HTMLElement>("[aria-label='Remove team filter Growth']")).click());
  assert.equal(token(), null);
  assert.equal(input().value, "utm");
  // A team board already searches only its team: a tag goes when the board changes, and "OPS:" stays text there.
  await React.act(async () => type(""));
  await React.act(async () => type("OPS:"));
  assert.ok(token());
  const growthBoard = [...document.querySelectorAll<HTMLElement>(".el-scope .el-menu-item")].find((button) => String(button.textContent).includes("Growth"));
  await React.act(async () => present(growthBoard).click());
  assert.equal(token(), null, "the tag goes on a team board");
  await React.act(async () => type("OPS: utm"));
  assert.equal(token(), null, "stays text on a team board");
  assert.equal(input().value, "OPS: utm");
  assert.match(present(document.querySelector("[data-el-section-title]")).textContent, /Results for “OPS: utm” in Growth/);
});

test("Visible page: syncs every 10 seconds and at once on focus or visibility; a new issue arrives in place, marked", async (t) => {
  const fresh = issue(90, "Created a second ago", { updatedAt: new Date().toISOString() });
  let changes: Issue[] = [];
  const api = fakeLinear({ mine: [issue(1, "One"), issue(2, "Two")], changes: () => changes });
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { open } = setup(t, api, { saved: savedView("mine", [issue(1, "One"), issue(2, "Two")]) });
  await open();
  await settle(() => api.named("Assigned").length === 1 && rowIds().length === 2, "loaded");
  const syncs = () => api.named("SyncChanges").length;
  changes = [fresh];
  t.mock.timers.tick(VISIBLE_SYNC_MS);
  await settle(() => rowIds().includes("id-90"), "the new issue");
  assert.equal(syncs(), 1);
  const row = present(document.querySelector<HTMLElement>("[data-open-issue='id-90']"));
  assert.equal(row.dataset.arrived, "true", "marked as new");
  assert.ok(row.closest("[aria-label^='Todo']"), "in its own group");
  assert.equal(present(document.querySelector<HTMLElement>("[data-open-issue='id-1']")).dataset.arrived, undefined);
  // Hidden: the 10-second sync waits.
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  t.mock.timers.tick(VISIBLE_SYNC_MS);
  await flush();
  assert.equal(syncs(), 1, "no sync while hidden");
  // Visible again, or focus: a sync at once.
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  await React.act(async () => document.dispatchEvent(new window.Event("visibilitychange")));
  await settle(() => syncs() === 2, "sync on visibility");
  await React.act(async () => window.dispatchEvent(new window.Event("focus")));
  await settle(() => syncs() === 3, "sync on focus");
});

test("Search: each Linear search also syncs, so an issue Linear's search does not know yet is found", async (t) => {
  const brandNew = issue(91, "Fresh campaign brief", { assignee: { id: "someone", displayName: "Sam" }, updatedAt: new Date().toISOString() });
  const api = fakeLinear({ mine: [issue(1, "One")], search: () => [], changes: () => [brandNew] });
  const { open } = setup(t, api, { saved: savedView("mine", [issue(1, "One")]) });
  await open();
  await settle(() => api.named("Assigned").length === 1, "loaded");
  await React.act(async () => type("fresh campaign"));
  assert.equal(api.named("SyncChanges").length, 0, "not before the pause");
  await flush(SEARCH_DEBOUNCE_MS + 50);
  await settle(() => rowIds().includes("id-91"), "found through the sync");
  assert.equal(api.named("SyncChanges").length, 1);
  assert.equal(api.named("Search").length, 1, "and Linear's search, in parallel");
  assert.deepEqual([...document.querySelectorAll("mark.el-match")].map((mark) => mark.textContent), ["Fresh", "campaign"]);
});

test("Hidden or closed page: syncs every 3 minutes, not every 10 seconds", async (t) => {
  const api = fakeLinear({ changes: () => [] });
  const { tick } = await syncSetup(t, api, savedView("mine", [issue(1, "One")], Date.now() - minute));
  t.mock.timers.tick(VISIBLE_SYNC_MS * 6);
  await flush();
  assert.equal(api.named("SyncChanges").length, 0);
  await tick();
  assert.equal(api.named("SyncChanges").length, 1);
});
