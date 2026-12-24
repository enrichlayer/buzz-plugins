// The Task dashboards view (src/view-dashboards.ts), driven through the built plugin's Operator page with a fake
// task-dashboard helper: which requests it sends, and what it shows for each reply.
import test from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { Context } from "@buzz/author";
import React from "react";
import type { ComponentType, ReactNode } from "react";
import * as deck from "./plugin.ts";
import * as F from "./conversion-fixtures.ts";

type Request = Readonly<{ op: string; source: string; slug?: string; id?: string; scope?: unknown; answers?: readonly Readonly<{ questionId: string; answer: string }>[] }>;
type Reply = object | Error;
type Page = Readonly<{ id: string; component: ComponentType<object>; route?: Readonly<{ validate: (params: object) => boolean }> }>;

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const row = (slug: string, extra: object = {}) => ({
  id: slug, source: "local", slug, title: `Task ${slug}`, overall: "auto", startedAt: ago(200), updatedAt: ago(5), finishedAt: null,
  stepsDone: 1, stepsTotal: 3, stepsBlocked: 0, doingSince: [ago(10)], currentStep: "Build", openQuestions: 0, pendingAnswers: 0,
  openBlockers: 0, waitsUntil: [], ...extra,
});
const ROWS = [
  row("finished", { updatedAt: ago(1), finishedAt: ago(1), startedAt: ago(124), openQuestions: 1 }),
  row("stale", { updatedAt: ago(60), doingSince: [ago(90)], waitsUntil: [ago(5), ago(-5), null] }),
  row("fresh", { issue: "DEV-7", openQuestions: 2 }),
  row("blocked", { updatedAt: ago(9), openBlockers: 1, pendingAnswers: 1 }),
];
const OUTDATED = new Error("dashboard: Open this dashboard from a verified Buzz thread.");
const overviews = (local: Reply, hosted: Reply = { rows: [], unreadable: 0 }) => (request: Request): Reply => request.source === "local" ? local : hosted;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const settle = () => React.act(async () => { for (let i = 0; i < 12; i += 1) await wait(1); });
const texts = (root: ParentNode, selector: string) => [...root.querySelectorAll(selector)].map(element => element.textContent?.trim() ?? "");
// globalThis, whose jsdom globals each test sets and deletes by name.
const globals: { [name: string]: unknown } = globalThis;
// react-dom decides at import whether a page exists, and ignores typing (the input event) when none does.
const importDom = new JSDOM("<!doctype html>");
Object.assign(globals, { window: importDom.window, document: importDom.window.document });
const { createRoot } = await import("react-dom/client");
for (const name of ["window", "document"]) delete globals[name];

/** Opens the Operator page on Task dashboards, its helper answering from `reply`. */
async function open(t: TestContext, reply: (request: Request) => Reply, controls: object | undefined = undefined, params: object | null = null) {
  const dom = new JSDOM("<!doctype html><main></main>", { url: "https://buzz.test/" });
  Object.assign(globals, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, CSS: { escape: String }, IS_REACT_ACT_ENVIRONMENT: true });
  const requests: Request[] = [], opened: object[] = [], pages: Page[] = [], effects: (() => void)[] = [];
  const relay = { status: "ready", generation: 1, scope: F.SCOPE, session: { viewer: F.VIEWER } };
  const services = {
    react: React, relay: { snapshot: () => relay, subscribe: () => () => {} },
    reflect: { get: () => controls },
    effect: (run: () => () => void) => { effects.push(run()); },
    pages: { register: (page: Page) => { pages.push(page); } },
    panels: { register() {}, subscribe: () => () => {}, resolve: () => undefined },
    navigation: { open: async (target: object) => { opened.push(target); return { status: "opened" }; } },
    host: {
      runCommand: async () => null,
      async spawn(id: string, { onStdout, onStderr }: { onStdout: (chunk: string) => void; onStderr: (chunk: string) => void }) {
        let exit: (code: number) => void = () => {};
        const exited = new Promise<number>(resolve => { exit = resolve; });
        return {
          exited, async write() {}, async kill() { exit(1); },
          async end(input: string) {
            if (id !== "task-dashboard") { exit(1); return; }
            // The one JSON line the view writes to the helper.
            const request = JSON.parse(input) as Request;
            requests.push(request);
            const answer = reply(request);
            if (answer instanceof Error) onStderr(answer.message); else onStdout(JSON.stringify(answer));
            exit(answer instanceof Error ? 2 : 0);
          },
        };
      },
    },
  };
  // Only the services the plugin reads; Buzz's Context type is the whole host.
  deck.apply(services as object as Context);
  const main = dom.window.document.querySelector("main");
  const page = pages.find(entry => entry.id === "operator");
  assert.ok(main && page);
  const root = createRoot(main);
  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const cleanup of effects) cleanup();
    dom.window.close();
    for (const name of ["window", "document", "localStorage", "CSS", "IS_REACT_ACT_ENVIRONMENT"]) delete globals[name];
  });
  const visit = async (entryId: string) => {
    const props: object = params ? { navigation: { target: { route: { params } }, entryId } } : {};
    await React.act(async () => root.render(React.createElement(page.component, props)));
    await settle();
  };
  await visit("e1");
  const press = async (label: string) => {
    const button = [...main.querySelectorAll("button")].find(element => element.textContent?.trim().startsWith(label));
    assert.ok(button, `a button that starts with ${label}`);
    await React.act(async () => { button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })); });
    await settle();
  };
  const fill = async (input: Element | null, value: string) => {
    assert.ok(input);
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")?.set?.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
  };
  if (!params) await press("Task dashboards");
  const view = () => { const found = main.querySelector(".el-dashboards"); assert.ok(found); return found; };
  return { requests, opened, view, press, fill, visit, validate: page.route?.validate, document: dom.window.document };
}

test("running dashboards come first, then finished ones, with the hosted index's statuses and counts", async t => {
  const { view, requests } = await open(t, overviews({ rows: ROWS, unreadable: 2 }));
  assert.deepEqual(requests, [{ op: "overview", source: "local" }, { op: "overview", source: "hosted" }]);
  assert.deepEqual(texts(view(), "[data-dashboard]"), ["Task fresh", "Task blocked", "Task stale", "Task finished"]);
  assert.deepEqual(texts(view(), "h2"), ["Running 3", "Finished 1"]);
  assert.equal(texts(view(), "[role=status]")[0], "3 running · 3 questions waiting on you · 3 stuck");
  assert.deepEqual(texts(view(), ".el-dashboards-badges"), ["2 questionsOn track", "1 answer sent1 stuckBlocked", "2 stuckAt risk", "1 questionDone"]);
  assert.deepEqual(texts(view(), ".el-dashboards-row .el-deck-meta").slice(0, 1), ["DEV-7 · 1/3 steps · on: Build · updated 5m ago"]);
  assert.match(texts(view(), ".el-dashboards-row").at(-1) ?? "", /took 2h 3m/);
  assert.match(view().textContent ?? "", /2 dashboards could not be read and are not listed/);
});

test("a link opens its dashboard, again on another visit, and says when the dashboard is not listed", async t => {
  const reply = (request: Request): Reply => request.op === "overview" ? overviews({ rows: ROWS, unreadable: 0 })(request) : new Error("not in this test");
  const { view, requests, press, visit, validate } = await open(t, reply, undefined, { topic: "task-dashboards", dashboard: "stale" });
  const views = () => requests.filter(request => request.op === "view").map(request => request.slug);
  assert.deepEqual(views(), ["stale"]);
  await press("Back to all dashboards");
  assert.equal(view().querySelectorAll("[data-dashboard]").length, 4, "back in the list, it stays there");
  await visit("e2");
  assert.deepEqual(views(), ["stale", "stale"]);
  assert.ok(validate);
  for (const params of [{ topic: "fleet" }, { topic: "factory-workspaces" }, { topic: "task-dashboards" }, { topic: "setup-health", finding: "gitlab-token" }]) assert.equal(validate(params), true, JSON.stringify(params));
  for (const params of [{ topic: "fleet", dashboard: "stale" }, { topic: "task-dashboards", dashboard: "../x" }, { topic: "task-dashboards", finding: "x" }, { topic: "work" }, { topic: "task-dashboards", run: "1" }]) assert.equal(validate(params), false, JSON.stringify(params));
});

test("a link to a dashboard that is not listed says so until dismissed", async t => {
  const { view, press } = await open(t, overviews({ rows: ROWS, unreadable: 0 }), undefined, { topic: "task-dashboards", dashboard: "gone" });
  assert.match(view().textContent ?? "", /The dashboard gone is not in this list/);
  assert.equal(view().querySelectorAll("[data-dashboard]").length, 4);
  await press("Dismiss");
  assert.doesNotMatch(view().textContent ?? "", /is not in this list/);
});

test("filters and search narrow the list, and a long group shows 25 at a time", async t => {
  const many = Array.from({ length: 30 }, (_, i) => row(`many-${i}`, { updatedAt: ago(20 + i) }));
  const { view, press, fill } = await open(t, overviews({ rows: [...ROWS, ...many], unreadable: 0 }));
  assert.equal(view().querySelectorAll("[data-dashboard]").length, 26);
  await press("Show 8 more");
  assert.equal(view().querySelectorAll("[data-dashboard]").length, 34);
  await press("Waiting on you");
  assert.deepEqual(texts(view(), "[data-dashboard]"), ["Task fresh", "Task finished"]);
  await press("Stuck");
  assert.deepEqual(texts(view(), "[data-dashboard]"), ["Task blocked", "Task stale"]);
  await fill(view().querySelector("input"), "STALE build");
  assert.deepEqual(texts(view(), "[data-dashboard]"), ["Task stale"]);
  await fill(view().querySelector("input"), "nothing like it");
  assert.match(view().textContent ?? "", /No dashboards match/);
});

test("a dashboard opens by its identity, takes an answer, links to its thread and gives focus back", async t => {
  const state = { title: "Task fresh", overall: "auto", updatedAt: ago(5), steps: [], questions: [{ id: "q1", question: "Which release?", default: "Stable" }] };
  const thread = { origin: F.ORIGIN, channelId: "c1", threadId: F.THREAD };
  let pending: object[] = [];
  const { view, press, fill, requests, opened, document } = await open(t, request => {
    if (request.op === "overview") return { rows: request.source === "local" ? ROWS : [], unreadable: 0 };
    if (request.op === "answer") pending = [{ questionId: "q1", answer: "Preview" }];
    return { id: "fresh", source: "local", state, pending, thread };
  });
  await press("Task fresh");
  assert.deepEqual(requests.at(-1), { op: "view", source: "local", slug: "fresh", id: "fresh" });
  assert.equal(document.activeElement?.textContent, "Back to all dashboards");
  await fill(view().querySelector("input"), "Preview");
  await React.act(async () => { view().querySelector("form")?.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
  await settle();
  const answer = requests.find(request => request.op === "answer");
  assert.deepEqual(answer, { op: "answer", source: "local", slug: "fresh", id: "fresh",
    answers: [{ questionId: "q1", answer: "Preview", question: "Which release?", default: "Stable" }] });
  assert.match(view().textContent ?? "", /Waiting for agent pickup: Preview/);
  await press("Open its thread");
  assert.deepEqual(opened, [{ version: 1, kind: "conversation", scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER }, channelId: "c1",
    messageId: F.THREAD, threadRootId: F.THREAD, context: "channel" }]);
  await press("Back to all dashboards");
  assert.match(document.activeElement?.textContent ?? "", /^Task fresh/);
});

test("a thread in another community is named, not opened", async t => {
  const { view, press } = await open(t, request => request.op === "overview" ? { rows: request.source === "local" ? ROWS : [], unreadable: 0 }
    : { id: "fresh", state: { title: "Task fresh" }, thread: { origin: "https://other.test", channelId: "c1", threadId: F.THREAD } });
  await press("Task fresh");
  assert.match(view().textContent ?? "", /thread in other\.test/);
  assert.ok(!texts(view(), "button").includes("Open its thread"));
});

test("a source that cannot be read is named while the other one is listed", async t => {
  const { view } = await open(t, overviews({ rows: ROWS, unreadable: 0 }, new Error("dashboard: Vault is sealed.")));
  assert.match(texts(view(), ".el-deck-notice")[0], /^Hosted dashboards could not be read.*Vault is sealed\.$/);
  assert.equal(view().querySelectorAll("[data-dashboard]").length, 4);
});

test("an older helper asks for a managed Tools update, and nothing else is shown as failed", async t => {
  let reply: Reply = OUTDATED;
  const { view, press } = await open(t, () => reply);
  assert.match(view().textContent ?? "", /^Managed Tools needs updating/);
  assert.equal(view().querySelector("[role=alert]"), null);
  reply = { rows: [], unreadable: 0 };
  await press("Check again");
  assert.match(view().textContent ?? "", /No dashboards yet/);
});

test("the view draws with Buzz's own controls where the host has them", async t => {
  const used = new Set<string>();
  const control = (name: string) => (props: { title?: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; children?: ReactNode }) => {
    used.add(name);
    return React.createElement("div", { "data-control": name }, props.title, props.subtitle, props.trailing, props.children);
  };
  const names = ["Badge", "Button", "PreferenceRow", "SearchField", "SettingsGroup", "Tabs"];
  const { view } = await open(t, overviews({ rows: ROWS, unreadable: 0 }), Object.fromEntries(names.map(name => [name, control(name)])));
  assert.deepEqual([...used].sort(), names);
  assert.equal(view().querySelector("button, input"), null, "no control of the plugin's own");
});
