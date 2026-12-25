// Characterisation of deck/plugin.js, written against the hand-written JavaScript (e5699b6) before its conversion to
// TypeScript and kept unchanged after it: the built plugin.js must register the same things, render the same markup
// and compute the same values. Rendered views are compared with deck/test/conversion-snapshots/*.html, recorded from the
// original file (UPDATE_DECK_SNAPSHOTS=1 node --test deck/test/conversion.test.mjs rewrites them; never do that to make a
// converted build pass).
import test, { mock } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import type { Context, Host } from "@buzz/author";
import React from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import * as deck from "./plugin.ts";
import * as F from "./conversion-fixtures.ts";

/** value, failing the test when it is missing (where the test expects it present). */
function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}
/** An Intl formatter's constructor as the test replaces it: called with new, with its prototype and supportedLocalesOf. */
type PinnedFormat = { new (locales?: Intl.LocalesArgument, options?: object): object; prototype: object; supportedLocalesOf: (locales: Intl.LocalesArgument) => string[] };

// One clock, time zone and locale for every run: rendered times and numbers must not depend on the machine.
process.env.TZ = "UTC";
mock.timers.enable({ apis: ["Date"], now: F.NOW });
const dateMethods: ("toLocaleString" | "toLocaleDateString" | "toLocaleTimeString")[] = ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"];
for (const name of dateMethods) {
  const original = Date.prototype[name];
  Date.prototype[name] = function (this: Date, locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) { return original.call(this, locales ?? "en-US", { timeZone: "UTC", ...options }); };
}
{
  const original = Number.prototype.toLocaleString;
  Number.prototype.toLocaleString = function (this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) { return original.call(this, locales ?? "en-US", options); };
  // Intl's constructors replaced by name: Intl declares no index, so the test reads and writes it as a record of them.
  const intl = Intl as unknown as Record<string, PinnedFormat>;
  const formats: [string, object][] = [["NumberFormat", {}], ["DateTimeFormat", { timeZone: "UTC" }]];
  for (const [name, defaults] of formats) {
    const Original = present(intl[name]);
    // A function called with new: TypeScript types a plain function as callable only, so it is read as a constructor.
    const pinned = function (locales?: Intl.LocalesArgument, options?: object) { return new Original(locales ?? "en-US", { ...defaults, ...options }); } as unknown as PinnedFormat;
    pinned.prototype = Original.prototype;
    pinned.supportedLocalesOf = Original.supportedLocalesOf.bind(Original);
    intl[name] = pinned;
  }
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const SNAPSHOTS = new URL("./conversion-snapshots/", import.meta.url);
function matchSnapshot(name: string, html: string) {
  const text = `${html.replace(/></g, ">\n<")}\n`;
  const file = new URL(`${name}.html`, SNAPSHOTS);
  if (process.env.UPDATE_DECK_SNAPSHOTS) {
    mkdirSync(SNAPSHOTS, { recursive: true });
    writeFileSync(file, text);
    return;
  }
  assert.ok(existsSync(file), `missing snapshot ${name}.html`);
  assert.equal(text, readFileSync(file, "utf8"), `${name}.html`);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function settle(rounds = 15) {
  for (let i = 0; i < rounds; i += 1) await React.act(async () => { await wait(1); });
}
async function click(element: Element | null | undefined) {
  assert.ok(element, "element to click");
  await React.act(async () => { element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); });
  await settle();
}
async function type(element: Element | null | undefined, value: string) {
  assert.ok(element, "field to fill");
  const setter = present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")?.set);
  await React.act(async () => {
    setter.call(element, value);
    element.dispatchEvent(new window.Event("input", { bubbles: true }));
    element.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  await settle(3);
}
const byText = (root: ParentNode, selector: string, text: string) => [...root.querySelectorAll(selector)].find((element) => element.textContent?.trim() === text);

/** Every host command and process the Buzz harness below was asked for, across all tests (checked by the last test). */
const hostIdsUsed = new Set<string>();

/** A relay event a test hands the fake session, which its read returns. */
type FakeEvent = Readonly<{ id: string; kind: number; created_at: number; tags: readonly (readonly string[])[]; content: string }>;
/** What the fake session is made of: its agent activity, channels and readable events. */
type SessionOptions = Readonly<{ feed?: object | null; channelRows?: readonly Readonly<{ id: string }>[]; events?: readonly FakeEvent[] }>;
/** A relay read's filter, as far as the fake session reads it. */
type Filter = Readonly<{ ids?: readonly string[] }>;
/** A request's payload as the tests read it: any field, and the fields of the nested objects they check. */
type Payload = Readonly<{ [field: string]: unknown; review?: Readonly<{ [field: string]: unknown }>; session?: Readonly<{ [field: string]: unknown }> }>;
/** A request line the plugin writes to a sidecar: refreshTopic, the one action whose payload the fake reads, has a topic. */
type Request = Payload & Readonly<{ t: string; id: string; action: string; topic: string }>;
/** A sidecar's reply to an action: its data or error, its message, and progress frames sent before it. */
type Reply = Readonly<{ data?: unknown; error?: string; message?: string; lines?: readonly object[] }>;
/** How a one-shot process ends: its exit code and output. */
type ProcessResult = Readonly<{ code?: number | null; stdout?: string; stderr?: string }>;
/** What host.spawn is given: arguments and the output listeners. */
type SpawnOptions = Readonly<{ args?: readonly string[]; onStdout?: (chunk: string) => void; onStderr?: (chunk: string) => void }>;
/** A call the fake Buzz recorded: runCommand, spawn, action, process or kill, the command or process id, and what came
 * with it (an input, arguments, an action and its payload). */
type Call = readonly [kind: string, id: string, detail?: unknown, payload?: Payload | string];
/** What a test hands the fake Buzz. */
type Scenario = Readonly<{
  storage?: Readonly<Record<string, string>>;
  topics?: Readonly<Record<string, unknown>>;
  actions?: Readonly<Record<string, (payload: Payload) => Reply>>;
  processes?: Readonly<Record<string, (args: readonly string[], input: string) => ProcessResult | Promise<ProcessResult>>>;
  daemonStatus?: string | null;
  readyFailure?: string;
  session?: ReturnType<typeof fakeSession>;
  sessionOptions?: SessionOptions;
  relaySnapshot?: object;
  relay?: false;
  panels?: Readonly<Record<string, ComponentType<never>>>;
  /** The pages Buzz lists (pages.snapshot); without it the fake has no page registry, as older Buzz. */
  pages?: readonly Readonly<{ pluginId: string; id: string }>[];
  navigationStatus?: string;
  /** Buzz's reason when navigation does not open a target. */
  navigationReason?: string;
}>;
/** What apply registers, as the tests read it. */
type RegisteredPage = Readonly<{ id: string; title: string; icon: string; primary?: boolean; route: Readonly<{ version: number; validate: (params: unknown) => boolean }>; component: ComponentType<object> }>;
type RegisteredPanel = Readonly<{ id: string; title: string; matches: (target: string) => boolean; component: ComponentType<object>; channelLauncher?: ComponentType<object>; channelPlacement?: string }>;
type RegisteredMessage = Readonly<{ id: string; title: string; matches: (message: object) => boolean; component: ComponentType<object> }>;
type Registered = { pages: RegisteredPage[]; panels: RegisteredPanel[]; messages: RegisteredMessage[]; effects: (() => void)[] };

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host. (Named asContext:
// the harness's fake host service is `host`.)
const asContext = (services: object): Context => services as Context;
/** A recorded request's payload, failing the test when it is not one (where the test reads its fields). */
function payload(value: Payload | string | undefined): Payload {
  assert.ok(typeof value === "object", "expected a request payload");
  return value;
}
/** The props a decision feed panel gets in these tests: where it hands its snapshot, and whose decisions. */
type FeedProps = Readonly<{ onSnapshot: (snapshot: object) => void; audience?: string }>;
// A fixture as a function receives it from outside (el-deck's JSON, Buzz's relay and messages): it may break the
// declared types on purpose, as such input can, and the function checks it itself.
const fromOutside = <T>(value: unknown): T => value as T;
/** A relay snapshot as these tests write one, valid or not. */
type Connection = Readonly<{ status?: string; scope?: string; session?: Readonly<{ viewer?: string }> }> | undefined;
// A fake Buzz host or Operator controller: only the members the plugin calls; Buzz's types describe the whole service.
const asHost = (fake: object): Host => fake as Host;
const asController = (fake: object): DeckController => fake as DeckController;
/** The plugin's Operator controller, as createDeckController returns it. */
type DeckController = ReturnType<typeof deck.createDeckController>;
/** A thrown Error, failing the test when it is something else (where the test reads its fields). */
function thrown(error: unknown): Error & Readonly<{ runtimeProblem?: unknown; frame?: Readonly<{ ok?: unknown }> }> {
  assert.ok(error instanceof Error, "expected an Error");
  return error;
}
/** A fake process's listeners, which a test's behaviour writes to. */
type ProcessListeners = Readonly<{ onStdout: (chunk: string) => void; onStderr: (chunk: string) => void }>;
// globalThis, whose jsdom globals each test sets and deletes by name.
const globals: { [name: string]: unknown } = globalThis;

/** A relay session with channels, agent activity, profiles, thread readers and event reads. */
function fakeSession({ feed = F.agentFeed, channelRows = F.channels, events = [] }: SessionOptions = {}) {
  const directory = { status: "ready", channels: channelRows };
  const profiles = { get: (id: string) => (id === F.AGENT ? { name: "Coder" } : undefined) };
  return {
    viewer: F.VIEWER,
    agentActivity: { subscribe: () => () => {}, snapshot: () => feed, activate: () => () => {} },
    channels: {
      list: () => directory, subscribeList: () => () => {}, ensureList: () => {},
      window: () => ({ rows: [{ id: F.THREAD, content: "\nCached thread title\nmore" }] }),
      get: (id: string) => directory.channels.find((row) => row.id === id), resolve: async () => {},
    },
    profiles: { subscribe: () => () => {}, snapshot: () => profiles, generation: () => 1, ensure: async () => {} },
    thread: (channelId: string, id: string) => ({
      snapshot: () => ({ targetStatus: "ready", target: { id, content: `Thread in ${channelId}: ${id.slice(0, 4)}` } }),
      subscribe: () => () => {}, refresh: async () => {}, dispose() {},
    }),
    read: async (filters: readonly Filter[]) => events.filter((event) => !filters[0].ids || filters[0].ids.includes(event.id)),
  };
}

/** The agent-work helper with every folder in an Enrich Layer repository and no tab open (its own cases:
 * sessions-workspaces.test.ts). */
function fakeAgentWork(_args: readonly string[], input: string): ProcessResult {
  const request = JSON.parse(input) as Readonly<{ op: string; folders?: readonly string[] }>;
  const folders = Object.fromEntries((request.folders ?? []).map((folder) => [folder, true]));
  return { stdout: `${JSON.stringify({ result: { observedAt: F.iso(0), tabs: [], folders, repositories: ["tools"], profiles: [] } })}\n` };
}

/**
 * Loads the plugin into a fresh window with a fake Buzz: the Operator sidecars answer from `topics` and `actions`,
 * one-shot processes from `processes`, `daemon-status` from `daemonStatus`. Every host call is recorded.
 */
function harness(t: TestContext, scenario: Scenario = {}) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  const { window: win } = dom;
  Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  for (const [key, value] of Object.entries(scenario.storage ?? {})) win.localStorage.setItem(key, value);
  const calls: Call[] = [];
  const registered: Registered = { pages: [], panels: [], messages: [], effects: [] };
  const topics = scenario.topics ?? {};
  const actions: Readonly<Record<string, (payload: Payload) => Reply>> = { "dispatch.status": () => ({ data: { lines: ["circuit-breaker: clear"] } }), ...scenario.actions };
  const processes: NonNullable<Scenario["processes"]> = { "agent-work": fakeAgentWork, ...scenario.processes };
  const host = {
    async runCommand(id: string, input?: string) {
      calls.push(["runCommand", id, input]);
      hostIdsUsed.add(`command ${id}`);
      return id === "daemon-status" ? scenario.daemonStatus ?? JSON.stringify({ running: true, live: { ready: true } }) : null;
    },
    async spawn(id: string, options: SpawnOptions = {}) {
      calls.push(["spawn", id, options.args ?? null]);
      hostIdsUsed.add(`process ${id}`);
      let exit: (code: number | null) => void;
      const exited = new Promise<number | null>((resolve) => { exit = resolve; });
      const emit = (frame: object) => setTimeout(() => present(options.onStdout)(`${JSON.stringify(frame)}\n`), 0);
      let first = true;
      return {
        async write(data: string) {
          for (const line of data.split("\n").filter(Boolean)) {
            // A request line the plugin wrote: its frame type, id and action, and the action's payload beside them.
            const request = JSON.parse(line) as Request;
            const { t: kind, id: requestId, action, ...payload } = request;
            calls.push(["action", id, action, payload]);
            if (first && scenario.readyFailure) emit({ t: "ready", ok: false, error: scenario.readyFailure });
            first = false;
            if (action === "refreshTopic" && Object.hasOwn(topics, payload.topic)) {
              const value = topics[payload.topic];
              if (value instanceof Error) emit({ t: "result", id: requestId, ok: false, error: value.message });
              else {
                emit({ t: "state", data: { aggregate: { connected: true, topics: { [payload.topic]: value } } } });
                emit({ t: "result", id: requestId, ok: true, data: value });
              }
            } else if (actions[action]) {
              const reply = actions[action](payload);
              for (const progress of reply.lines ?? []) emit(progress);
              emit(reply.error ? { t: "result", id: requestId, ok: false, error: reply.error } : { t: "result", id: requestId, ok: true, ...reply });
            } else emit({ t: "result", id: requestId, ok: false, error: `Unsupported Operator action: ${action}` });
          }
        },
        async end(input: string = "") {
          calls.push(["process", id, options.args ?? null, input]);
          const run = processes[id] ?? (() => ({ code: 1, stderr: `${id} is not installed` }));
          const result = await run(options.args ?? [], input);
          setTimeout(() => {
            if (result.stdout) present(options.onStdout)(result.stdout);
            if (result.stderr) present(options.onStderr)(result.stderr);
            exit(result.code ?? 0);
          }, 0);
        },
        async kill() { calls.push(["kill", id]); exit(null); },
        exited,
      };
    },
    async request() { throw new Error("no network in this test"); },
  };
  const session = scenario.session ?? fakeSession(scenario.sessionOptions);
  const relaySnapshot = scenario.relaySnapshot ?? { status: "ready", generation: 1, scope: F.SCOPE, session };
  const relay = { snapshot: () => relaySnapshot, subscribe: () => () => {} };
  const panelComponents = scenario.panels ?? {};
  const requestedPanels: object[] = [];
  const opened: Payload[] = [];
  const ctx: { [service: string | symbol]: unknown } = {
    react: React,
    host,
    relay: scenario.relay === false ? undefined : relay,
    effect: (fn: () => () => void) => { registered.effects.push(fn()); },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page),
      ...(scenario.pages ? { snapshot: () => scenario.pages, subscribe: () => () => {} } : {}) },
    panels: {
      register: (panel: RegisteredPanel) => registered.panels.push(panel),
      subscribe: () => () => {},
      resolve: (target: string) => (panelComponents[target] ? { component: panelComponents[target] } : undefined),
      requestOpen: (request: object) => { requestedPanels.push(request); return true; },
    },
    conversation: { registerMessage: (message: RegisteredMessage) => registered.messages.push(message) },
    navigation: { open: async (target: Payload) => { opened.push(target); return { status: scenario.navigationStatus ?? "opened", ...(scenario.navigationReason ? { reason: scenario.navigationReason } : {}) }; } },
  };
  const read = new Set<string | symbol>();
  deck.apply(asContext(new Proxy(ctx, { get(target, key) { read.add(key); return target[key]; } })));
  const root = createRoot(present(win.document.querySelector("main")));
  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const cleanup of registered.effects) cleanup?.();
    win.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globals[name];
  });
  async function render(component: ComponentType<object>, props: object = {}) {
    await React.act(async () => root.render(React.createElement(component, props)));
    await settle();
    return present(win.document.querySelector("main"));
  }
  const page = (id: string) => present(registered.pages.find((entry) => entry.id === id)).component;
  const panel = (id: string) => present(registered.panels.find((entry) => entry.id === id));
  return { calls, registered, read, render, page, panel, opened, requestedPanels, session, win };
}

const TITLES = Object.fromEntries(["Work", "Work threads", "Task dashboards", "Usage & limits", "Fleet", "Dispatch", "Merge requests", "Setup health",
  "Hygiene", "Factory durability", "Agent graph", "Convergence", "Sync", "Pipelines", "Checks", "Notifications", "Workflows",
  "Team agents", "Visual evidence", "Local evidence sessions", "Catalog", "Setup wizard", "Utilities"].map((title) => [title, title]));

/** Opens the Operator page on the view titled `title`. */
async function operator(t: TestContext, title: string | null, scenario: Scenario = {}, props: object = {}) {
  const h = harness(t, scenario);
  const main = await h.render(h.page("operator"), props);
  if (title && !main.querySelector("h1")?.textContent.includes(title)) await click(byText(main, "nav button", TITLES[title]));
  const content = () => present(main.querySelector(".el-deck-content"));
  return { ...h, main, content };
}

// ---------------------------------------------------------------- exports and registrations

const EXPORTS = ["TOPIC_GROUPS", "VERSION", "WORKBENCH_PANEL_TARGET", "apply", "breakerState", "calendarDays", "capacityProjection",
  "changeDispatchBreaker", "checkKind", "checksSummary", "commitHasFailure", "conversationNavigationTarget", "createDeckController",
  "inject", "issueNavigationTarget", "parseDeckEnvelope", "parseFactoryNotice", "readFleetSnapshot", "readTopicSnapshot",
  "relativeTime", "resetCountdown", "runDeckProcess", "usageAccounts", "workConversations", "workbenchArgs", "workflowArgs"];
const PAGE_ICON_SHA256 = "f7f65a43c87cff868adb0d02b61dccc711eb8ac5e1398903cd20678836a134f2";
// DECK_CSS and the shared component styles scoped to [data-el-deck] (src/standard.json, buzzComponentsRoot), then the
// Task dashboards, Decision inbox, Factory workspaces and Fleet session styles.
const STYLESHEET_SHA256 = "5f581c6818c4d3fd5a88db2caeac30e4008a7aa98664153ce13989c5838910c7";

test("plugin.js exports exactly the names it always has, with the same constants", () => {
  assert.deepEqual(Object.keys(deck).sort(), EXPORTS);
  assert.match(deck.VERSION, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(deck.inject, ["react", "pages", "panels", "host", "navigation", "relay", "conversation"]);
  assert.equal(deck.WORKBENCH_PANEL_TARGET, "enrichlayer.deck:workbench");
  assert.deepEqual(deck.TOPIC_GROUPS, [
    { title: "Operations", ids: ["work", "work-threads", "decision-inbox", "task-dashboards", "dispatch", "fleet", "factory-workspaces", "usage", "presence", "workbench"] },
    { title: "Delivery", ids: ["mrs", "pipelines", "checks", "workflows", "visual-evidence"] },
    { title: "Diagnostics", ids: ["notifications", "agent-graph", "convergence-graph", "factory-durability", "sync"] },
    { title: "Setup & maintenance", ids: ["setup-health", "setup-wizard", "hygiene", "catalog", "utilities"] },
  ]);
});

test("apply registers two pages, two panels, one message renderer and one stylesheet, and nothing else", (t) => {
  const h = harness(t);
  // The services apply itself reads; views read navigation later. reflect gives Buzz's own controls. No agent tools, settings or accessories.
  assert.deepEqual([...h.read].sort(), ["conversation", "effect", "host", "pages", "panels", "react", "reflect", "relay"]);
  assert.equal(h.calls.length, 0, "apply starts no process and runs no host command");
  assert.deepEqual(h.registered.pages.map((page) => Object.keys(page)), [
    ["id", "title", "icon", "primary", "badge", "route", "component"], ["id", "title", "icon", "route", "component"]]);
  const [operatorPage, workbenchPage] = h.registered.pages;
  assert.deepEqual([operatorPage.id, operatorPage.title, operatorPage.primary, operatorPage.route.version], ["operator", "Operator", true, 1]);
  assert.deepEqual([workbenchPage.id, workbenchPage.title, workbenchPage.route.version], ["workbench", "Work thread", 1]);
  assert.equal(operatorPage.icon, workbenchPage.icon);
  assert.ok(operatorPage.icon.startsWith("data:image/svg+xml,%3Csvg%20id%3D%22a%22"));
  assert.equal(sha256(operatorPage.icon), PAGE_ICON_SHA256);
  assert.deepEqual(h.registered.panels.map((panel) => Object.keys(panel)), [
    ["id", "title", "matches", "component"], ["id", "title", "matches", "component", "channelLauncher", "channelPlacement"]]);
  const [dashboard, workbench] = h.registered.panels;
  assert.deepEqual([dashboard.id, dashboard.title, workbench.id, workbench.title, workbench.channelPlacement],
    ["task-dashboard", "Task dashboard", "workbench", "Workbench", "side"]);
  for (const [target, expected] of [["enrichlayer.deck:task-dashboard", [true, false]], ["enrichlayer.deck:workbench", [false, true]],
    ["enrichlayer.deck:task-dashboard ", [false, false]], ["enrichlayer.coding:work-details", [false, false]]] satisfies [string, boolean[]][]) {
    assert.deepEqual([dashboard.matches(target), workbench.matches(target)], expected, target);
  }
  assert.deepEqual(h.registered.messages.map((message) => [Object.keys(message), message.id, message.title]),
    [[["id", "title", "matches", "component"], "factory-activity", "Factory activity"]]);
  // This build trusts no Factory channel, so no message is ever claimed.
  assert.equal(h.registered.messages[0].matches({ channelId: "c1", authorId: "x", content: "**Complete** — bot repair work finished for [DEV-1](https://linear.app/verticalint/issue/DEV-1)" }), false);
  const styles = [...document.head.querySelectorAll("style")];
  assert.equal(styles.length, 1);
  assert.ok(styles[0].textContent.startsWith("\n[data-factory-notice]{display:grid;"));
  assert.ok(styles[0].textContent.includes("/* Generated by el-lander scripts/export-buzz-components.mts. */"));
  assert.equal(sha256(styles[0].textContent), STYLESHEET_SHA256);
  assert.equal(h.registered.effects.length, 3);
  h.registered.effects[0]();
  assert.equal(document.head.querySelectorAll("style").length, 0, "the first effect removes the stylesheet");
});

test("page routes: the Operator page accepts the views a link can open; the work-thread page accepts thread and session links", (t) => {
  const h = harness(t);
  const operatorRoute = h.registered.pages[0].route.validate;
  const workbenchRoute = h.registered.pages[1].route.validate;
  const cases = [
    [null, false, false],
    [{}, false, false],
    [{ topic: "setup-health" }, true, false],
    [{ topic: "setup-wizard" }, true, false],
    [{ topic: "setup-health", finding: "gitlab-token" }, true, false],
    [{ topic: "setup-wizard", finding: "gitlab-token" }, false, false],
    [{ topic: "setup-health", finding: "bad finding!" }, false, false],
    [{ topic: "setup-health", other: 1 }, false, false],
    [{ topic: "fleet" }, true, false],
    [{ topic: "factory-workspaces" }, true, false],
    [{ topic: "task-dashboards" }, true, false],
    [{ topic: "task-dashboards", dashboard: "dev-16637-workbench" }, true, false],
    [{ topic: "task-dashboards", dashboard: "../secret" }, false, false],
    [{ topic: "fleet", dashboard: "dev-16637-workbench" }, false, false],
    [{ topic: "work" }, false, false],
    [{ channelId: "c1" }, false, true],
    [{ channelId: "c1", threadId: F.THREAD }, false, true],
    [{ channelId: "c1", threadId: F.THREAD, messageId: F.THREAD_2 }, false, true],
    [{ channelId: "c1", messageId: F.THREAD_2 }, false, false],
    [{ channelId: "c1", threadId: "short" }, false, false],
    [{ channelId: " " }, false, false],
    [{ channelId: "c1", threadId: F.THREAD, communityOrigin: F.ORIGIN }, false, true],
    [{ channelId: "c1", threadId: F.THREAD, communityOrigin: "http://community.test" }, false, false],
    [{ channelId: "c1", communityOrigin: F.ORIGIN }, false, false],
    [{ channelId: "c 1", threadId: F.THREAD, communityOrigin: F.ORIGIN }, false, false],
    [{ sessionId: "c".repeat(64) }, false, true],
    [{ sessionId: "12345678-1234-1234-1234-123456789abc" }, false, true],
    [{ sessionId: "nope" }, false, false],
    [{ sessionId: "c".repeat(64), channelId: "c1" }, false, false],
  ];
  for (const [params, operatorOk, workbenchOk] of cases) {
    assert.equal(operatorRoute(params), operatorOk, `operator ${JSON.stringify(params)}`);
    assert.equal(workbenchRoute(params), workbenchOk, `workbench ${JSON.stringify(params)}`);
  }
});

// ---------------------------------------------------------------- the Operator page

test("Operator page: opens on Work with every topic in the navigation", async (t) => {
  const { main } = await operator(t, null, { panels: {} });
  matchSnapshot("page-work-without-feeds", main.innerHTML);
});

test("Operator page without a relay opens on Usage", async (t) => {
  const { content, calls } = await operator(t, null, { relay: false, topics: { usage: F.legacyUsage } });
  assert.equal(present(content().querySelector("h1")).textContent, "Usage & limits");
  assert.deepEqual(calls.filter(([kind]) => kind === "action").map((call) => call.slice(1)), [["operator-agent", "refreshTopic", { topic: "usage" }]]);
  matchSnapshot("usage-legacy", content().innerHTML);
});

const reviewFeed = (items: readonly object[], extra: object = {}) => function ReviewFeed({ onSnapshot, audience }: FeedProps) {
  React.useEffect(() => { onSnapshot({ status: "ready", items, ...extra }); }, [audience]);
  return React.createElement("span", { "data-feed": "review" });
};
const codingFeed = (items: readonly object[]) => function CodingFeed({ onSnapshot }: FeedProps) {
  React.useEffect(() => { onSnapshot({ status: "ready", items }); }, []);
  return null;
};

test("Work: review decisions, permission requests and recent threads; team view and a decision's detail", async (t) => {
  const { content, main, opened } = await operator(t, "Work", {
    panels: { "enrichlayer.review:decision-feed": reviewFeed(F.reviewItems), "enrichlayer.coding:decision-feed": codingFeed(F.permissionItems) },
    topics: { workflows: F.workflows, dispatch: F.dispatch },
  });
  matchSnapshot("work-mine", content().innerHTML);
  await click(byText(main, "button", "Team work"));
  matchSnapshot("work-team", content().innerHTML);
  await click(byText(main, "button", "Review the lander hero"));
  matchSnapshot("work-detail", content().innerHTML);
  await click(byText(main, "button", "Open visual evidence"));
  assert.deepEqual(opened.at(-1), { version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
    params: { channel: "c1", review: "r1", view: "visual" }, scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER } });
  await click(byText(main, "button", "Back to work"));
  await click(byText(main, "button", "Team work"));
  await click(byText(main, "button", "Deploy gate"));
  assert.equal(present(content().querySelector("h1")).textContent, "Workflows");
  matchSnapshot("work-to-workflow", content().innerHTML);
});

test("Work: limited and failing review feeds", async (t) => {
  const { content } = await operator(t, "Work", { panels: { "enrichlayer.review:decision-feed": reviewFeed([], { limited: true }) } });
  matchSnapshot("work-limited", content().innerHTML);
});

test("Work threads: the work-thread index from agent activity", async (t) => {
  const { content, main, opened } = await operator(t, "Work threads", { panels: { "enrichlayer.coding:work-details": () => null } });
  matchSnapshot("work-threads", content().innerHTML);
  await click(main.querySelector("[data-open-thread]"));
  assert.deepEqual(opened.at(-1), { version: 1, kind: "conversation", scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER }, channelId: "c1",
    messageId: F.THREAD, threadRootId: F.THREAD, context: "channel", detail: { target: "enrichlayer.coding:work-details", rootId: F.THREAD } });
});

test("Usage: canonical capacity, its filters and calendar", async (t) => {
  const { content, main } = await operator(t, "Usage & limits", { topics: { usage: F.capacityUsage } });
  matchSnapshot("usage-capacity", content().innerHTML);
  await click(main.querySelector('button[data-capacity="limit"]'));
  matchSnapshot("usage-capacity-at-limit", present(content().querySelector(".el-cap-inventory")).innerHTML);
  await click(byText(main, "button", "Next week"));
  matchSnapshot("usage-capacity-next-week", present(content().querySelector(".el-capacity-calendar")).innerHTML);
});

test("Usage: capacity unavailable, and legacy connect with progress", async (t) => {
  const unavailable = await operator(t, "Usage & limits", { topics: { usage: { ...F.capacityUsage, capacityAccess: { mode: "unavailable", canSignIn: true } } } });
  matchSnapshot("usage-capacity-unavailable", unavailable.content().innerHTML);
});

test("Usage (legacy): connecting an account streams progress from the legacy sidecar", async (t) => {
  const { content, main, calls } = await operator(t, "Usage & limits", { topics: { usage: F.legacyUsage }, actions: {
    connectAccount: () => ({ lines: [{ t: "connect", message: "Opening the browser" }], message: "Signed in." }),
  } });
  await click(byText(main, "button", "Connect account"));
  assert.ok(calls.some((call) => call[0] === "action" && call[1] === "deck-agent" && call[2] === "connectAccount" && payload(call[3]).accountId === "codex-1"));
  matchSnapshot("usage-legacy-connected", content().innerHTML);
});

const views: [string, string, string, object, object][] = [
  ["fleet", "Fleet", "fleet", F.fleet, { sessions: [] }],
  ["dispatch", "Dispatch", "dispatch", F.dispatch, { tasks: [] }],
  ["setup-health", "Setup health", "setupHealth", F.setupHealth, { findings: [] }],
  ["hygiene", "Hygiene", "hygiene", F.hygiene, { available: true }],
  ["factory-durability", "Factory durability", "factoryDurability", F.factoryDurability, { report: { days: [] } }],
  ["agent-graph", "Agent graph", "agentGraph", F.agentGraph, { nodes: [], edges: [] }],
  ["convergence-graph", "Convergence", "convergenceGraph", F.convergence, { sources: {}, lanes: [] }],
  ["notifications", "Notifications", "notifications", F.notifications, { alerts: [], count: 0 }],
  ["workflows", "Workflows", "workflows", F.workflows, { runs: [] }],
  ["presence", "Team agents", "presence", F.presence, { sessions: [] }],
  ["visual-evidence", "Visual evidence", "visualEvidence", F.visualEvidence, {}],
  ["workbench", "Local evidence sessions", "workbench", F.workbench, { available: true, sessions: [], total: 0 }],
  ["catalog", "Catalog", "catalog", F.catalog, { entries: [] }],
];
for (const [id, title, topic, loaded, empty] of views) {
  test(`${title}: loaded, empty, unavailable and failed observations`, async (t) => {
    const states: [string, unknown][] = [
      ["loaded", loaded],
      ["empty", { generatedAt: F.iso(1), ...empty }],
      ["stale", { ...loaded, generatedAt: F.iso(30) }],
      ["unavailable", { generatedAt: F.iso(1), available: false, error: "The source is down" }],
      ["failed", new Error("Daemon exploded")],
    ];
    for (const [state, value] of states) {
      await t.test(state, async (st) => {
        const { content } = await operator(st, title, { topics: { [topic]: value } });
        matchSnapshot(`${id}-${state}`, content().innerHTML);
      });
    }
  });
}

test("Usage: unavailable and failed observations", async (t) => {
  for (const [state, value] of [["unavailable", { generatedAt: F.iso(1), available: false, accounts: [] }], ["failed", new Error("Daemon exploded")]] satisfies [string, unknown][]) {
    await t.test(state, async (st) => {
      const { content } = await operator(st, "Usage & limits", { topics: { usage: value } });
      matchSnapshot(`usage-${state}`, content().innerHTML);
    });
  }
});

test("A failed daemon handshake explains the runtime problem", async (t) => {
  const { content } = await operator(t, "Fleet", { topics: { fleet: new Error("not connected") }, readyFailure: "daemon handshake timed out",
    daemonStatus: JSON.stringify({ running: true, liveError: { name: "ConnectTimeoutError" }, live: { selfUpdate: { phase: "failed", installedSha: "1".repeat(40), targetSha: "2".repeat(40) } } }) });
  matchSnapshot("fleet-handshake-timeout", content().innerHTML);
});

test("Runtime health: a stopped daemon on Setup health", async (t) => {
  const { content, calls } = await operator(t, "Setup health", { topics: { setupHealth: F.setupHealth }, daemonStatus: JSON.stringify({ running: false }) });
  assert.ok(calls.some((call) => call[0] === "runCommand" && call[1] === "daemon-status"));
  matchSnapshot("setup-health-daemon-stopped", content().innerHTML);
});

test("Setup health opened from a readiness route filters to the finding and records machine readiness", async (t) => {
  const { content, win } = await operator(t, null, { topics: { setupHealth: F.setupHealth } },
    { navigation: { target: { route: { params: { topic: "setup-health", finding: "gitlab-token" } } }, entryId: "e1" } });
  assert.equal(present(content().querySelector("h1")).textContent, "Setup health");
  matchSnapshot("setup-health-route", content().innerHTML);
  assert.deepEqual(JSON.parse(present(win.sessionStorage.getItem(`el.readiness.v1:machine:${F.SCOPE}`))),
    { state: "attention", summary: "gitlab token · 4 setup checks need attention", checkedAt: F.NOW - 60_000, checkId: "gitlab-token" });
});

test("Dispatch: claiming a task and pausing dispatch read the result back", async (t) => {
  let tripped = false;
  const { content, main, calls } = await operator(t, "Dispatch", { topics: { dispatch: F.dispatch }, actions: {
    acceptDispatch: ({ issue }) => ({ data: { accepted: issue === "DEV-201", command: "el-dispatch run DEV-201" } }),
    "dispatch.abort": () => { tripped = true; return { data: {} }; },
    "dispatch.status": () => ({ data: { lines: [tripped ? "circuit-breaker: TRIPPED" : "circuit-breaker: clear"] } }),
  } });
  await click(main.querySelector('button[aria-label="Claim task DEV-201"]'));
  matchSnapshot("dispatch-claimed", content().innerHTML);
  await click(byText(main, "button", "Dismiss"));
  await click(byText(main, "button", "Pause all dispatch claims"));
  matchSnapshot("dispatch-paused", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "action").map((call) => call[2]),
    ["refreshTopic", "dispatch.status", "acceptDispatch", "refreshTopic", "dispatch.status", "dispatch.abort", "dispatch.status", "refreshTopic", "dispatch.status"]);
});

test("Hygiene: scan and preview through el-deck, then consent enables cleanup", async (t) => {
  const { content, main, calls } = await operator(t, "Hygiene", { topics: { hygiene: F.hygiene }, processes: {
    "deck-cli": (args) => ({ stdout: JSON.stringify(F.hygieneScan) + (args.includes("--dry-run") ? "" : "") }),
  }, actions: { readAutoClean: () => ({ data: { enabled: true } }) } });
  await click(byText(main, "button", "Scan worktrees"));
  matchSnapshot("hygiene-scanned", content().innerHTML);
  await click(byText(main, "button", "Preview cleanup"));
  await click(main.querySelector('input[type="checkbox"]'));
  await click(byText(main, "button", "Read current setting"));
  matchSnapshot("hygiene-previewed", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => call[2]),
    [["hygiene", "scan", "--json"], ["hygiene", "clean", "--dry-run", "--json"]]);
});

test("Convergence: a partial inventory keeps its last runs", async (t) => {
  const { content } = await operator(t, "Convergence", { topics: { convergenceGraph: F.convergencePartial } });
  matchSnapshot("convergence-graph-partial", content().innerHTML);
});

test("Notifications: a route button opens its view", async (t) => {
  const { content, main } = await operator(t, "Notifications", { topics: { notifications: F.notifications, hygiene: F.hygiene } });
  await click(byText(main, "button", "Open Hygiene"));
  assert.equal(present(content().querySelector("h1")).textContent, "Hygiene");
});

test("Workflows: a decision's detail and the definitions list", async (t) => {
  const { content, main, calls } = await operator(t, "Workflows", { topics: { workflows: F.workflows }, processes: {
    "deck-cli": (args) => (args[1] === "list" ? { stdout: JSON.stringify(F.workflowDefinitions) } : { stdout: "resumed" }),
  } });
  await click(byText(main, "button", "Review decision"));
  matchSnapshot("workflows-decision", content().innerHTML);
  await click(byText(main, "button", "Approve and resume"));
  matchSnapshot("workflows-approved", content().innerHTML);
  await click(byText(main, "button", "Definitions"));
  await type(main.querySelector('select[aria-label="Workflow to run"]'), "deploy");
  matchSnapshot("workflows-definitions", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => call[2]),
    [["workflow", "resume", "wf-gate-1", "--approve"], ["workflow", "list", "--json"]]);
});

test("Workbench: selecting a session, and creating one", async (t) => {
  const { content, main, calls } = await operator(t, "Local evidence sessions", { topics: { workbench: F.workbench }, processes: {
    "deck-cli": () => ({ stdout: '{"id":"wb-2"}' }),
  } });
  await click(byText(main, "button", "All sessions (3)"));
  await click(main.querySelector('button[aria-label="View session wb-1"]'));
  matchSnapshot("workbench-selected", content().innerHTML);
  await type(main.querySelector('input[aria-label="Linear issue (optional)"]'), "DEV-9");
  await click(byText(main, "button", "Create local session"));
  matchSnapshot("workbench-created", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => call[2]),
    [["workbench", "create", "--ttl-hours", "24", "--max-bytes", "67108864", "--max-artifacts", "200", "--issue", "DEV-9"]]);
});

test("Catalog: opening a manual renders its Markdown", async (t) => {
  const { content, main, calls } = await operator(t, "Catalog", { topics: { catalog: F.catalog }, actions: {
    catalogDetail: () => ({ data: F.catalogManual }),
  } });
  await click(main.querySelector('button[aria-label="Open manual for el-git"]'));
  matchSnapshot("catalog-manual", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[2] === "catalogDetail").map((call) => call.slice(1)), [["operator-agent", "catalogDetail", { kind: "cli", name: "el-git" }]]);
  await click(byText(main, "button", "Skills (1)"));
  matchSnapshot("catalog-skills", content().innerHTML);
});

test("Merge requests and Pipelines: choose a project, then its snapshot", async (t) => {
  const { content, main, win, calls } = await operator(t, "Merge requests", { actions: {
    "mrs.snapshot": ({ project }) => ({ data: { ...F.mrs, repo: project } }),
    "pipelines.snapshot": ({ project }) => ({ data: { ...F.pipelines, repo: project } }),
  } });
  matchSnapshot("mrs-choose", content().innerHTML);
  await type(main.querySelector('input[aria-label="GitLab project"]'), "not a project");
  await click(byText(main, "button", "Load project"));
  matchSnapshot("mrs-invalid-project", content().innerHTML);
  await type(main.querySelector('input[aria-label="GitLab project"]'), "group/project");
  await click(byText(main, "button", "Load project"));
  assert.equal(win.localStorage.getItem("enrichlayer.operator.mr-project"), "group/project");
  matchSnapshot("mrs-loaded", content().innerHTML);
  await click(byText(main, "nav button", "Pipelines"));
  matchSnapshot("pipelines-loaded", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "action").map((call) => call.slice(2)),
    [["mrs.snapshot", { project: "group/project" }], ["pipelines.snapshot", { project: "group/project" }]]);
});

test("Merge requests and Pipelines: empty, unavailable, invalid and unsupported snapshots", async (t) => {
  const storage = { "enrichlayer.operator.mr-project": "group/project" };
  const cases = [
    ["empty", { available: true, repo: "group/project", mrs: [], pipelines: [] }],
    ["unavailable", { available: false, repo: "group/project", mrs: [], pipelines: [], error: "GitLab is down" }],
    ["invalid", { available: true, repo: "other/project", mrs: [], pipelines: [] }],
    ["unsupported", null],
  ];
  for (const [state, data] of cases) {
    for (const [title, action, id] of [["Merge requests", "mrs.snapshot", "mrs"], ["Pipelines", "pipelines.snapshot", "pipelines"]]) {
      await t.test(`${id} ${state}`, async (st) => {
        const { content } = await operator(st, title, { storage, actions: data ? { [action]: () => ({ data }) } : {} });
        matchSnapshot(`${id}-${state}`, content().innerHTML);
      });
    }
  }
});

test("Checks: commits with their pipelines, expanded and filtered to failures", async (t) => {
  const { content, main } = await operator(t, "Checks", { actions: { "ci.snapshot": () => ({ data: F.checks }) } });
  matchSnapshot("checks-loaded", content().innerHTML);
  await click(main.querySelector(".el-checks-toggle"));
  matchSnapshot("checks-expanded", content().innerHTML);
  await click(main.querySelector(".el-checks-filter input"));
  matchSnapshot("checks-failed-only", content().innerHTML);
});

test("Checks: empty, unavailable and failed reads", async (t) => {
  for (const [state, reply] of [["empty", { data: { available: true, commits: [] } }], ["unavailable", { data: { available: false, commits: [], error: "GitLab 503" } }],
    ["invalid", { data: { available: true } }], ["unsupported", null]] satisfies [string, Reply | null][]) {
    await t.test(state, async (st) => {
      const { content } = await operator(st, "Checks", { actions: reply ? { "ci.snapshot": () => reply } : {} });
      matchSnapshot(`checks-${state}`, content().innerHTML);
    });
  }
});

test("Sync: the Tools mirror head from its helper, and a failed read", async (t) => {
  for (const [state, run] of [["loaded", () => ({ stdout: JSON.stringify({ data: { ref: "refs/remotes/mirror/main", commitSha: "c".repeat(40) } }) })],
    ["invalid", () => ({ stdout: JSON.stringify({ data: { ref: "refs/heads/main", commitSha: "c".repeat(40) } }) })], ["failed", () => ({ code: 2, stderr: "boom" })]] satisfies [string, () => ProcessResult][]) {
    await t.test(state, async (st) => {
      const { content, calls } = await operator(st, "Sync", { processes: { "tools-mirror-head": run } });
      assert.deepEqual(calls.filter((call) => call[0] === "spawn").map((call) => call[1]), ["tools-mirror-head"]);
      matchSnapshot(`sync-${state}`, content().innerHTML);
    });
  }
});

test("Setup wizard: steps, credentials and the primer", async (t) => {
  const { content, main, calls } = await operator(t, "Setup wizard", { topics: { catalog: F.catalog, setupHealth: F.setupHealth }, actions: {
    wizardFlow: () => ({ data: F.wizard }),
    runCredentialCeremony: () => ({ lines: [{ t: "ceremony", message: "Paste the token" }], message: "Saved." }),
  } });
  matchSnapshot("setup-wizard-check", content().innerHTML);
  await click(byText(main, "button", "Continue tour"));
  matchSnapshot("setup-wizard-credentials", content().innerHTML);
  await click(main.querySelector('button[aria-label="Set up credential: GitLab"]'));
  matchSnapshot("setup-wizard-ceremony", content().innerHTML);
  await click(byText(main, "button", "Dismiss"));
  await click(byText(main, "button", "Next step"));
  matchSnapshot("setup-wizard-primer", content().innerHTML);
  await click(byText(main, "button", "Next step"));
  matchSnapshot("setup-wizard-finish", content().innerHTML);
  assert.ok(calls.some((call) => call[2] === "runCredentialCeremony" && call[1] === "deck-agent" && payload(call[3]).key === "gitlab"));
});

test("Setup wizard: an empty flow and a failed read", async (t) => {
  for (const [state, reply] of [["empty", { data: { needsSetup: false, steps: [] } }], ["none", { data: null }], ["failed", { error: "wizard crashed" }]] satisfies [string, Reply][]) {
    await t.test(state, async (st) => {
      const { content } = await operator(st, "Setup wizard", { actions: { wizardFlow: () => reply } });
      matchSnapshot(`setup-wizard-${state}`, content().innerHTML);
    });
  }
});

test("Utilities: a command's output and a failed command", async (t) => {
  const { content, main } = await operator(t, "Utilities", { processes: {
    "deck-cli": (args) => (args[0] === "analytics" ? { stdout: '{"sessions":3}' } : { code: 3, stderr: "research tools missing" }),
  } });
  matchSnapshot("utilities", content().innerHTML);
  await click(byText(main, "button", "Compute harness usage"));
  await click(byText(main, "button", "Check research health"));
  matchSnapshot("utilities-run", content().innerHTML);
});

test("Visual evidence: opening the review runs the legacy sidecar action", async (t) => {
  const { content, main, calls } = await operator(t, "Visual evidence", { topics: { visualEvidence: F.visualEvidence }, actions: {
    openVisualEvidence: () => ({ message: "Opened in the browser." }),
  } });
  await click(byText(main, "button", "Open review"));
  assert.ok(calls.some((call) => call[1] === "deck-agent" && call[2] === "openVisualEvidence" && present(payload(call[3]).review).mrIid === 55));
  matchSnapshot("visual-evidence-opened", content().innerHTML);
});

// ---------------------------------------------------------------- the work-thread page, panels and messages

test("Work-thread page: the index, a forwarded thread link, an unbound Workbench and a foreign community", async (t) => {
  await t.test("index", async (st) => {
    const h = harness(st);
    const main = await h.render(h.page("workbench"), {});
    matchSnapshot("workbench-page-index", main.innerHTML);
  });
  await t.test("forward", async (st) => {
    const h = harness(st);
    const main = await h.render(h.page("workbench"), { navigation: { entryId: "e1", target: { route: { params: { channelId: "c1", threadId: F.THREAD } } }, passThrough: () => () => {} } });
    assert.deepEqual(h.opened, [{ version: 1, kind: "conversation", scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER }, channelId: "c1", messageId: F.THREAD, threadRootId: F.THREAD, context: "channel" }]);
    matchSnapshot("workbench-page-forward", main.innerHTML);
  });
  await t.test("forward failed", async (st) => {
    const h = harness(st, { navigationStatus: "denied" });
    const main = await h.render(h.page("workbench"), { navigation: { entryId: "e1", target: { route: { params: { channelId: "c1", threadId: F.THREAD } } } } });
    matchSnapshot("workbench-page-forward-failed", main.innerHTML);
  });
  await t.test("foreign", async (st) => {
    const h = harness(st);
    const main = await h.render(h.page("workbench"), { navigation: { target: { route: { params: { channelId: "c1", threadId: F.THREAD, communityOrigin: "https://other.test" } } } } });
    assert.deepEqual(h.opened, []);
    matchSnapshot("workbench-page-foreign", main.innerHTML);
  });
  await t.test("disconnected", async (st) => {
    const h = harness(st, { relaySnapshot: { status: "connecting", generation: 0 } });
    const main = await h.render(h.page("workbench"), {});
    matchSnapshot("workbench-page-disconnected", main.innerHTML);
  });
  await t.test("bind", async (st) => {
    const events = [{ id: F.THREAD, kind: 9, created_at: 100, tags: [["h", "c1"], ["subject", "Planning thread"]], content: "Hello" },
      { id: F.THREAD_2, kind: 9, created_at: 200, tags: [["h", "c1"]], content: "Second thread\nbody" },
      { id: "d".repeat(64), kind: 9, created_at: 300, tags: [["h", "c1"], ["e", "x", "", "root"]], content: "A reply" }];
    const h = harness(st, { sessionOptions: { events } });
    const sessionId = "c".repeat(64);
    const main = await h.render(h.page("workbench"), { navigation: { entryId: "e2", target: { route: { params: { sessionId } } } } });
    matchSnapshot("workbench-page-bind", main.innerHTML);
    await type(main.querySelector("select"), "c1");
    await settle();
    matchSnapshot("workbench-page-bind-threads", main.innerHTML);
    await click(byText(main, "button", "Planning thread"));
    assert.deepEqual(JSON.parse(present(h.win.localStorage.getItem(`enrichlayer.deck.workbench.v1.${F.VIEWER}.${sessionId}`))), { communityOrigin: F.ORIGIN, channelId: "c1", threadId: F.THREAD });
    assert.equal(present(h.opened.at(-1)).threadRootId, F.THREAD);
    matchSnapshot("workbench-page-bound", main.innerHTML);
  });
});

test("Task dashboard panel: needs a thread, then reads and renders the connected dashboard", async (t) => {
  await t.test("no thread", async (st) => {
    const h = harness(st);
    const main = await h.render(h.panel("task-dashboard").component, { target: "enrichlayer.deck:task-dashboard", close() {} });
    matchSnapshot("task-dashboard-no-thread", main.innerHTML);
  });
  await t.test("dashboard", async (st) => {
    const inputs: unknown[] = [];
    const h = harness(st, { processes: { "task-dashboard": (args, input) => { inputs.push(JSON.parse(input)); return { stdout: JSON.stringify(F.dashboardModel) }; } } });
    const main = await h.render(h.panel("task-dashboard").component, { target: "enrichlayer.deck:task-dashboard", close() {}, context: { channelId: "c1", rootId: F.THREAD, canOpen: () => true, open: () => true } });
    assert.deepEqual(inputs, [{ op: "read", scope: { viewer: F.VIEWER, origin: F.ORIGIN, channelId: "c1", threadId: F.THREAD }, optional: true }]);
    matchSnapshot("task-dashboard", main.innerHTML);
  });
  await t.test("error", async (st) => {
    const h = harness(st, { processes: { "task-dashboard": () => ({ stdout: JSON.stringify({ error: "No dashboard is connected" }) }) } });
    const main = await h.render(h.panel("task-dashboard").component, { target: "x", close() {}, channelContext: { channelId: "c1", threadId: F.THREAD } });
    matchSnapshot("task-dashboard-error", main.innerHTML);
  });
});

test("Workbench panel: work threads without a thread; the thread's workbench with one; the channel launcher", async (t) => {
  await t.test("no thread", async (st) => {
    const h = harness(st);
    const main = await h.render(h.panel("workbench").component, { target: deck.WORKBENCH_PANEL_TARGET, close() {}, channelContext: { channelId: "c1" } });
    matchSnapshot("workbench-panel-threads", main.innerHTML);
  });
  await t.test("thread", async (st) => {
    const h = harness(st, { panels: { "enrichlayer.coding:work-details": () => null } });
    const main = await h.render(h.panel("workbench").component, { target: deck.WORKBENCH_PANEL_TARGET, close() {}, channelContext: { channelId: "c1", threadId: F.THREAD } });
    matchSnapshot("workbench-panel-thread", main.innerHTML);
    await click(byText(main, "button", "Open task dashboard"));
    await click(byText(main, "button", "Open checklist and evidence"));
    assert.deepEqual(h.requestedPanels, [{ target: "enrichlayer.deck:task-dashboard", channelId: "c1", rootId: F.THREAD },
      { target: "enrichlayer.coding:work-details", channelId: "c1", rootId: F.THREAD }]);
    await click(byText(main, "button", "Copy session link"));
    matchSnapshot("workbench-panel-copy", main.innerHTML);
  });
  await t.test("launcher", async (st) => {
    const h = harness(st);
    const toggled: string[] = [];
    const main = await h.render(present(h.panel("workbench").channelLauncher), { pressed: true, toggle: (target: string) => toggled.push(target), available: () => true });
    matchSnapshot("workbench-launcher", main.innerHTML);
    await click(main.querySelector("button"));
    assert.deepEqual(toggled, ["enrichlayer.deck:workbench"]);
  });
});

test("Factory message renderer shows the message text in this build", async (t) => {
  const h = harness(t);
  const main = await h.render(h.registered.messages[0].component, { message: { id: "m1", channelId: "c1", content: "Plain **message**" } });
  assert.equal(main.innerHTML, "<span>Plain **message**</span>");
});

// ---------------------------------------------------------------- exported helpers

test("issueNavigationTarget and conversationNavigationTarget", () => {
  const ready = { status: "ready", scope: F.SCOPE, session: { viewer: F.VIEWER } };
  const cases: [unknown, Connection, unknown][] = [
    ["DEV-1", ready, { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue: "DEV-1" }, scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER } }],
    ["dev-1", ready, null],
    [7, ready, null],
    ["DEV-1", { ...ready, status: "connecting" }, null],
    ["DEV-1", { status: "ready", scope: `ftp://x:${F.VIEWER}` }, null],
    ["DEV-1", { status: "ready", scope: `${F.ORIGIN}:short` }, null],
    ["DEV-1", undefined, null],
  ];
  for (const [issue, connection, expected] of cases) assert.deepEqual(deck.issueNavigationTarget(issue, fromOutside(connection)), expected, JSON.stringify([issue, connection?.status]));
  const base = { version: 1, kind: "conversation", scope: { communityOrigin: F.ORIGIN, viewer: F.VIEWER }, channelId: "c1" };
  const conversations: [unknown, Connection, unknown][] = [
    [{ channelId: "c1" }, ready, base],
    [{ channelId: "c1", threadId: F.THREAD }, ready, { ...base, messageId: F.THREAD, threadRootId: F.THREAD, context: "channel" }],
    [{ channelId: "c1", threadId: F.THREAD, messageId: F.THREAD_2, detail: { target: "t", rootId: F.THREAD } }, ready,
      { ...base, messageId: F.THREAD_2, threadRootId: F.THREAD, context: "channel", detail: { target: "t", rootId: F.THREAD } }],
    [{ channelId: "c1", messageId: F.THREAD_2 }, ready, null],
    [{ channelId: "c1", threadId: "x" }, ready, null],
    [{ channelId: "" }, ready, null],
    [{ channelId: "c1" }, { ...ready, scope: `${F.ORIGIN}:other` }, null],
    [{ channelId: "c1" }, { ...ready, status: "error" }, null],
    [undefined, ready, null],
  ];
  for (const [args, connection, expected] of conversations) assert.deepEqual(deck.conversationNavigationTarget(fromOutside(args), fromOutside(connection)), expected, JSON.stringify(args));
});

test("parseFactoryNotice trusts no channel in this build", () => {
  for (const message of [undefined, null, {}, { channelId: null, signerId: null, content: "**Complete** — bot repair work finished for [DEV-1](https://linear.app/verticalint/issue/DEV-1)" },
    { channelId: "c", authorId: "a", content: "[jev] weekly calibration verdict: no Jev surface has any ledgered decision — see DEV-2" }]) {
    assert.equal(deck.parseFactoryNotice(fromOutside(message)), null);
  }
});

test("workConversations keeps the latest state per thread and agent", () => {
  assert.deepEqual(deck.workConversations(fromOutside(F.agentFeed)), [
    { key: JSON.stringify(["c1", F.THREAD, F.AGENT]), channelId: "c1", threadId: F.THREAD, agent: F.AGENT, state: "working", at: F.NOW - 120_000, tool: "bash" },
    { key: JSON.stringify(["c2", F.THREAD_2, F.AGENT]), channelId: "c2", threadId: F.THREAD_2, agent: F.AGENT, state: "done", at: F.NOW - 3_600_000, tool: null },
  ]);
  assert.deepEqual(deck.workConversations(fromOutside({ status: "connecting", turns: [{ channelId: "c3", agent: "x", state: "working", timestamp: 5, requests: [{ threadRootId: F.THREAD }] }] })),
    [{ key: JSON.stringify(["c3", F.THREAD, "x"]), channelId: "c3", threadId: F.THREAD, agent: "x", state: "unknown", at: 5, tool: null }]);
  assert.deepEqual(deck.workConversations(fromOutside({ local: [{ channelId: "c", agent: "x", thread: true, threadRootId: F.THREAD, state: "done", startedAt: 9 },
    { channelId: "c", agent: "x", thread: true, syntheticMessage: true, threadRootId: F.THREAD_2, state: "done", startedAt: 9 }] })),
  [{ key: JSON.stringify(["c", F.THREAD, "x"]), channelId: "c", threadId: F.THREAD, agent: "x", state: "done", at: 9, tool: null }]);
  assert.deepEqual(deck.workConversations(null), []);
});

test("relativeTime, resetCountdown and calendarDays", () => {
  const now = F.NOW;
  for (const [value, expected] of [[null, "Unknown"], ["", "Unknown"], ["garbage", "Unknown"], [now + 5000, "just now"], [now - 59_000, "just now"],
    [now - 60_000, "1m ago"], [F.iso(59), "59m ago"], [F.iso(60), "1h ago"], [F.iso(1439), "23h ago"], [F.iso(1440 * 3), "3d ago"]]) {
    assert.equal(deck.relativeTime(value, now), expected, String(value));
  }
  assert.equal(deck.relativeTime(F.iso(5)), "5m ago");
  for (const [value, expected] of [["x", "Reset time unknown"], [F.iso(0), "Reset time passed · awaiting reading"], [F.iso(-0.5), "Resets in 1m"],
    [F.iso(-59), "Resets in 59m"], [F.iso(-61), "Resets in 1h 1m"], [F.iso(-1440 * 2 - 90), "Resets in 2d 1h"]]) {
    assert.equal(deck.resetCountdown(value, now), expected, String(value));
  }
  const { month, week } = deck.calendarDays(new Date(F.NOW));
  assert.equal(month.length, 42);
  assert.equal(month[0].toISOString(), "2026-10-26T12:00:00.000Z");
  assert.equal(month[41].toISOString(), "2026-12-06T12:00:00.000Z");
  assert.deepEqual(week.map((day) => day.toISOString().slice(0, 10)), ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);
});

test("checkKind, checksSummary, commitHasFailure and breakerState", () => {
  for (const [status, kind] of [["success", "success"], ["failed", "failed"], ["running", "running"], ["canceling", "canceled"], ["created", "pending"],
    ["waiting_for_resource", "pending"], ["scheduled", "pending"], ["manual", "manual"], ["skipped", "skipped"], ["weird", "unknown"], [undefined, "unknown"], ["toString", "unknown"]]) {
    assert.equal(deck.checkKind(status), kind, String(status));
  }
  const pipeline = F.checks.commits[0].pipeline;
  assert.equal(deck.checksSummary(pipeline), "1 passed, 2 failed, 1 manual");
  assert.equal(deck.checksSummary({}), "");
  assert.equal(deck.checksSummary(null), "");
  assert.equal(deck.commitHasFailure(F.checks.commits[0]), true);
  assert.equal(deck.commitHasFailure(F.checks.commits[1]), false);
  assert.equal(deck.commitHasFailure(F.checks.commits[2]), false);
  assert.equal(deck.commitHasFailure(fromOutside({ pipeline: { status: "success", downstream: [{ status: "failed" }] } })), true);
  assert.equal(deck.commitHasFailure(fromOutside({ pipeline: { status: "success", downstream: [{ pipeline: { stages: [{ jobs: [{ status: "failed" }] }] } }] } })), true);
  assert.equal(deck.commitHasFailure(undefined), false);
  for (const [output, state] of [["circuit-breaker: TRIPPED", "paused"], ["x\ncircuit-breaker:   clear", "running"], ["", "unknown"], [null, "unknown"], [undefined, "unknown"]]) {
    assert.equal(deck.breakerState(output), state);
  }
});

test("parseDeckEnvelope", () => {
  assert.deepEqual(deck.parseDeckEnvelope('{"data":{"a":1}}'), { a: 1 });
  assert.equal(deck.parseDeckEnvelope('{"data":null}'), null);
  for (const [output, message] of [["", "el-deck is unavailable. No snapshot was returned. Check the connection and try Refresh."],
    [null, "el-deck is unavailable. No snapshot was returned. Check the connection and try Refresh."], ["{", "el-deck returned an unreadable snapshot."],
    ["[]", "el-deck returned an invalid snapshot envelope."], ["null", "el-deck returned an invalid snapshot envelope."],
    ['{"data":[]}', "el-deck returned an invalid snapshot envelope."], ['{"data":3}', "el-deck returned an invalid snapshot envelope."], ["{}", "el-deck returned an invalid snapshot envelope."]]) {
    assert.throws(() => deck.parseDeckEnvelope(output), { message }, String(output));
  }
});

test("usageAccounts whitelists the credential-free projection", () => {
  assert.deepEqual(deck.usageAccounts(F.legacyUsage), [
    { id: "claude-team", provider: "anthropic", label: "Claude team", plan: "Max", state: "available", source: null, detail: null, registrySource: null,
      windows: [{ id: "5h", label: "Five hours", usedPercent: 33.3, resetsAt: F.iso(-45) }, { id: "wk", label: "Weekly", usedPercent: 91, resetsAt: null }],
      creditBalances: [], resetCredits: null,
      ledger: { today: { calls: 12, ctx: 3400, output: 900 }, d7: { calls: 80, ctx: 20000, output: 5000 }, lastAt: F.iso(3), exhausted: { at: F.iso(120), trigger: "429" } } },
    { id: "codex-1", provider: "openai", label: "Codex", plan: null, state: "auth-expired", source: null, detail: "Sign in again", registrySource: null,
      windows: [], creditBalances: [{ currency: "USD", total: "5.00", granted: "5.00", purchased: null }],
      resetCredits: { available: 1, history: [{ id: "h1", usedAt: F.iso(100), summary: "Reset" }] }, ledger: null },
  ]);
  assert.deepEqual(deck.usageAccounts(fromOutside({ accounts: [{ id: "x".repeat(300), provider: "p".repeat(50), state: "stale", windows: [null, { id: 1 }, { id: "w" }],
    creditBalances: [{ currency: "USD" }], resetCredits: { available: "1" }, ledger: { today: null } }] })), [
    { id: "x".repeat(200), provider: "p".repeat(40), label: "x".repeat(200), plan: null, state: "stale", source: null, detail: null, registrySource: null,
      windows: [{ id: "w", label: "w", usedPercent: null, resetsAt: null }], creditBalances: [], resetCredits: null,
      ledger: { today: { calls: null, ctx: null, output: null }, d7: { calls: null, ctx: null, output: null }, lastAt: null, exhausted: null } },
  ]);
  assert.deepEqual(deck.usageAccounts(undefined), []);
});

test("capacityProjection displays only the canonical contract", () => {
  const projection = present(deck.capacityProjection(F.capacityUsage.capacity));
  assert.deepEqual(projection.accounts.map((row) => [row.id, row.label, row.email, row.provider, row.plan, row.status, row.stale]), [
    ["acc-1", "Team Claude", "team@example.test", "anthropic", "max", "reporting", false],
    ["acc-2", "Codex Pro", "", "openai", "pro", "rate-limited", false],
    ["acc-3", "Gemini", null, "google", null, "stale", true],
    ["acc-4", "Anthropic spare", "spare@example.test", "anthropic", null, "reporting", false],
  ]);
  assert.deepEqual(projection.accounts[1].creditBalances, [{ currency: "USD", total: "12.50", granted: "10.00", purchased: "2.50" }]);
  assert.deepEqual(projection.accounts[1].resetCredits, { available: 2, history: [{ id: "r1", summary: "Manual reset", usedAt: F.iso(1440) }] });
  assert.deepEqual(projection.accounts[0].windows[2], { id: "opus", label: "Weekly Opus", usedPercent: 12, resetsAt: F.iso(-3 * 1440), model: "opus", scope: "model" });
  assert.deepEqual(projection.averages, [{ id: "avg-1", provider: "anthropic", plan: "max", label: "Five hours", sampleSize: 4, remainingPercent: 55.25, validUntil: F.iso(-60) },
    { id: "avg-old", provider: "anthropic", plan: "max", label: "Weekly", sampleSize: 4, remainingPercent: 40, validUntil: F.iso(60) }]);
  assert.deepEqual(projection.resetEvents.map((event) => event.id), ["e2", "e1", "e3"]);
  assert.deepEqual(projection.resetEvents[0], { id: "e2", accountId: "acc-2", label: "Primary", resetsAt: F.iso(-30), period: null, model: "gpt-5", scope: "model", stale: false });
  assert.deepEqual([projection.generatedAt, projection.rolloutPending, projection.canRegister], [F.iso(2), false, true]);
  for (const value of [null, {}, { schemaVersion: 2, accounts: [], resetEvents: [] }, { schemaVersion: 1, accounts: {}, resetEvents: [] }, { schemaVersion: 1, accounts: [] }]) {
    assert.equal(deck.capacityProjection(fromOutside(value)), null);
  }
  assert.deepEqual(deck.capacityProjection(fromOutside({ schemaVersion: 1, accounts: [{ id: "a", provider: "p", windows: [{ id: "w", usedPercent: 101 }], creditBalances: [{ currency: "EUR", total: "" }],
    resetCredits: { available: -1, history: [{ summary: "no id" }, { id: "r" }] } }], resetEvents: [], averages: "x" })), {
    generatedAt: null, rolloutPending: false, canRegister: false, averages: [], resetEvents: [],
    accounts: [{ id: "a", label: "a", email: null, provider: "p", plan: null, status: "no-reading", stale: false, lastSuccessAt: null, lastAttemptAt: null,
      creditBalances: [{ currency: "EUR", total: null, granted: null, purchased: null }],
      resetCredits: { available: null, history: [{ id: "r", summary: "Reset credit event", usedAt: null }] },
      windows: [{ id: "w", label: "w", usedPercent: null, resetsAt: null, model: null, scope: null }] }],
  });
});

test("workflowArgs and workbenchArgs build reviewed argument lists", () => {
  assert.deepEqual(deck.workflowArgs("run", "deploy"), ["workflow", "run", "deploy"]);
  assert.deepEqual(deck.workflowArgs("resume", "wf-1"), ["workflow", "resume", "wf-1", "--approve"]);
  assert.deepEqual(deck.workflowArgs("resume", "wf-1", "reject"), ["workflow", "resume", "wf-1", "--reject"]);
  for (const [args, message] of [[["run", "bad id"], "Enter an exact workflow ID."], [["run", undefined], "Enter an exact workflow ID."],
    [["resume", "wf", "maybe"], "Choose approve or reject."], [["delete", "wf"], "Unknown workflow action."]]) {
    assert.throws(() => deck.workflowArgs(...fromOutside<Parameters<typeof deck.workflowArgs>>(args)), { message });
  }
  assert.deepEqual(deck.workbenchArgs("gc"), ["workbench", "gc"]);
  assert.deepEqual(deck.workbenchArgs("create"), ["workbench", "create", "--ttl-hours", "24", "--max-bytes", "67108864", "--max-artifacts", "200"]);
  assert.deepEqual(deck.workbenchArgs("create", { issue: "DEV-1", ttlHours: 168, maxBytes: 1_048_576, maxArtifacts: 1000 }),
    ["workbench", "create", "--ttl-hours", "168", "--max-bytes", "1048576", "--max-artifacts", "1000", "--issue", "DEV-1"]);
  assert.deepEqual(deck.workbenchArgs("inspect", { session: "s-1" }), ["workbench", "inspect", "s-1"]);
  assert.deepEqual(deck.workbenchArgs("exec", { session: "s-1", command: "  ls -la  " }), ["workbench", "exec", "s-1", "--command", "ls -la"]);
  assert.deepEqual(deck.workbenchArgs("finalize", { session: "s-1", submission: {} }), ["workbench", "finalize", "s-1", "--submission-file", "/dev/stdin"]);
  assert.deepEqual(deck.workbenchArgs("finalize", { session: "s-1", submission: { a: 1 }, postLinear: true }), ["workbench", "finalize", "s-1", "--submission-file", "/dev/stdin", "--post-linear"]);
  for (const [args, message] of [
    [["create", { issue: "dev-1" }], "Enter an exact Linear issue ID, such as DEV-123."],
    [["create", { ttlHours: 0 }], "Workbench quotas exceed the reviewed bounds."],
    [["create", { ttlHours: 1.5 }], "Workbench quotas exceed the reviewed bounds."],
    [["create", { maxBytes: 1 }], "Workbench quotas exceed the reviewed bounds."],
    [["create", { maxArtifacts: 1001 }], "Workbench quotas exceed the reviewed bounds."],
    [["inspect", {}], "Enter an exact workbench session ID."],
    [["inspect"], "Enter an exact workbench session ID."],
    [["exec", { session: "s", command: "   " }], "Enter a command for the constrained workbench."],
    [["exec", { session: "s", command: 5 }], "Enter a command for the constrained workbench."],
    [["finalize", { session: "s", submission: [] }], "A structured workbench submission is required."],
    [["finalize", { session: "s" }], "A structured workbench submission is required."],
    [["wipe", { session: "s" }], "Unknown workbench action."],
  ]) assert.throws(() => deck.workbenchArgs(...fromOutside<Parameters<typeof deck.workbenchArgs>>(args)), { message }, JSON.stringify(args));
});

test("changeDispatchBreaker confirms the change through an independent status read", async () => {
  const controller = (lines: string[]) => {
    const requests: string[] = [];
    return { requests, request: async (action: string) => { requests.push(action); return action === "dispatch.status" ? { data: { lines } } : {}; } };
  };
  const pausing = controller(["circuit-breaker: TRIPPED"]);
  assert.equal(await deck.changeDispatchBreaker(pausing, "abort"), "circuit-breaker: TRIPPED");
  assert.deepEqual(pausing.requests, ["dispatch.abort", "dispatch.status"]);
  assert.equal(await deck.changeDispatchBreaker(controller(["a", "circuit-breaker: clear"]), "resume"), "a\ncircuit-breaker: clear");
  await assert.rejects(deck.changeDispatchBreaker(controller(["circuit-breaker: clear"]), "abort"), { message: "Dispatch abort was not confirmed by the independent status readback." });
  await assert.rejects(deck.changeDispatchBreaker(controller([]), "resume"), { message: "Dispatch resume ran, but its state could not be read back." });
  await assert.rejects(deck.changeDispatchBreaker(controller([]), "toggle"), { message: "Unknown dispatch breaker action." });
});

/** A fake Operator controller: its state, listeners and read. */
type FakeFactory = { (state: object, read: () => Promise<object>): FakeController; current: FakeController };
type FakeController = { state: object; listeners: Set<() => void>; read: () => Promise<object>; snapshot: () => object; subscribe: (listener: () => void) => () => boolean };

test("readTopicSnapshot and readFleetSnapshot read the delivered observation", async () => {
  const fake: FakeFactory = (state: object, read: () => Promise<object>): FakeController => {
    const listeners = new Set<() => void>();
    return { state, listeners, read, snapshot: () => fake.current.state, subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); } };
  };
  const delivered = { aggregate: { connected: true, topics: { fleet: { generatedAt: F.iso(1), sessions: [] } } } };
  fake.current = fake(delivered, async () => ({ ok: true }));
  assert.deepEqual(await deck.readFleetSnapshot(asController(fake.current), () => true), { data: delivered.aggregate.topics.fleet, warning: null });
  assert.equal(await deck.readTopicSnapshot(asController(fake.current), "fleet", () => false), null);
  fake.current = fake(delivered, async () => { throw new Error("request refresh timed out after 30000ms"); });
  assert.deepEqual(await deck.readTopicSnapshot(asController(fake.current), "fleet"), { data: delivered.aggregate.topics.fleet,
    warning: "The refresh acknowledgement timed out. Showing the latest Fleet observation. Check the source time before acting." });
  fake.current = fake({ aggregate: { topics: { fleet: { generatedAt: F.iso(2) } } } }, async () => { throw new Error("request refresh timed out after 30000ms"); });
  await assert.rejects(deck.readTopicSnapshot(asController(fake.current), "fleet"), { message: "request refresh timed out after 30000ms" });
  fake.current = fake({}, async () => ({ ok: true }));
  await assert.rejects(deck.readTopicSnapshot(asController(fake.current), "hygiene"), { message: "The Operator runtime has no hygiene observation. Refresh to check again." });
  fake.current = fake({ daemonStartupFailed: true, daemonHandshakeTimedOut: true }, async () => { throw new Error("not connected"); });
  await assert.rejects(deck.readTopicSnapshot(asController(fake.current), "usage"), (error) => {
    assert.equal(thrown(error).message, "The Operator bridge timed out during the daemon handshake. Refresh to retry.");
    assert.equal(thrown(error).runtimeProblem, "handshake-timeout");
    return true;
  });
  // A cold bridge: the first read is refused until the daemon connects, then retried once.
  let reads = 0;
  fake.current = fake({ aggregate: { connected: false } }, async () => {
    reads += 1;
    if (reads === 1) {
      setTimeout(() => { fake.current.state = { aggregate: { connected: true, topics: { sync: { lastSeenSha: "x" } } } }; for (const listener of fake.current.listeners) listener(); }, 5);
      throw new Error("not connected");
    }
    return { ok: true };
  });
  assert.deepEqual(await deck.readTopicSnapshot(asController(fake.current), "sync"), { data: { lastSeenSha: "x" }, warning: null });
  assert.equal(reads, 2);
});

/** A host whose sidecars answer every action from `reply`. */
function controllerHost(reply: (id: string, request: Request) => object[]) {
  const calls: string[][] = [];
  return { calls, host: asHost({
    async spawn(id: string, options: ProcessListeners) {
      calls.push(["spawn", id]);
      let exit: (code: number | null) => void;
      const exited = new Promise<number | null>((resolve) => { exit = resolve; });
      return {
        async write(data: string) {
          // A request line the plugin wrote: its frame type, id and action, and the action's payload beside them.
          const request = JSON.parse(data) as Request;
          calls.push([id, request.action]);
          for (const frame of reply(id, request)) setTimeout(() => options.onStdout(`${JSON.stringify(frame)}\n`), 0);
        },
        async end() {}, async kill() { calls.push(["kill", id]); exit(null); }, exited,
      };
    },
  }) };
}

test("createDeckController routes standalone actions to the operator agent and the rest to the legacy sidecar", async () => {
  const { calls, host } = controllerHost((id, request) => [
    ...(request.action === "connectAccount" ? [{ t: "connect", message: "line one" }] : []),
    request.action === "catalogDetail" ? { t: "result", id: request.id, ok: true, data: "# Manual" }
      : request.action === "healSetup" ? { t: "result", id: request.id, ok: false, error: "heal failed" }
      : request.action === "refreshTopic" ? { t: "result", id: request.id, ok: true, data: { n: 1 } }
      : { t: "result", id: request.id, ok: true, data: { from: id } },
  ]);
  const controller = deck.createDeckController(host);
  assert.deepEqual(controller.snapshot(), { connected: false, topics: {}, summary: null, skew: null });
  assert.deepEqual(await controller.request("acceptDispatch", { issue: "DEV-1" }), { t: "result", id: "buzz-1", ok: true, data: { from: "operator-agent" } });
  const lines: string[] = [];
  assert.deepEqual(await controller.connect("acc", (line) => lines.push(line)), { t: "result", id: "buzz-1", ok: true, data: { from: "deck-agent" } });
  assert.deepEqual(lines, ["line one"]);
  assert.deepEqual(await controller.request("catalogDetail", { kind: "cli", name: "el-git" }), { t: "result", id: "buzz-2", ok: true, data: { kind: "cli", name: "el-git", body: "# Manual" } });
  await assert.rejects(controller.request("healSetup"), (error) => { assert.equal(thrown(error).message, "heal failed"); assert.equal(present(thrown(error).frame).ok, false); return true; });
  await assert.rejects(controller.request("rm -rf"), { message: "That Operator sidecar action is not allowed." });
  await assert.rejects(controller.read("healSetup"), { message: "That Operator action is not a view read." });
  assert.deepEqual(await controller.read("refreshTopic", { topic: "fleet" }), { t: "result", id: "buzz-3", ok: true, data: { n: 1 } });
  assert.deepEqual(controller.snapshot().aggregate, { topics: { fleet: { n: 1 } } });
  assert.equal(await controller.read("refreshTopic", { topic: "fleet" }, () => false), null);
  assert.deepEqual(calls.filter((call) => call[0] === "spawn"), [["spawn", "operator-agent"], ["spawn", "deck-agent"]]);
  controller.close();
  await assert.rejects(controller.request("refreshTopic", { topic: "fleet" }), { message: "The Operator controller is closed." });
});

test("createDeckController reports a missing spawn, a fatal frame and a sidecar exit", async () => {
  await assert.rejects(deck.createDeckController(asHost({})).request("refreshTopic", { topic: "x" }), { message: "This Buzz build cannot start the reviewed el-deck sidecar." });
  const fatal = deck.createDeckController(controllerHost(() => [{ t: "fatal", error: "disk full" }]).host);
  await assert.rejects(fatal.request("refreshAll"), { message: "disk full" });
  const unreadable = deck.createDeckController(asHost({ async spawn(id: string, options: ProcessListeners) {
    return { async write() { setTimeout(() => options.onStdout("not json\n"), 0); }, async kill() {}, exited: new Promise(() => {}) };
  } }));
  await assert.rejects(unreadable.request("refreshAll"), SyntaxError);
  const exiting = deck.createDeckController(asHost({ async spawn() {
    return { async write() {}, async kill() {}, exited: Promise.resolve(3) };
  } }));
  await assert.rejects(exiting.request("refreshAll"), { message: "The Operator sidecar exited (3)." });
});

test("runDeckProcess runs a bounded one-shot command", async () => {
  const host = (behaviour: (listeners: ProcessListeners, exit: (code: number | null) => void, input: string) => void) => asHost({ async spawn(id: string, options: ProcessListeners) {
    let exit: (code: number | null) => void = () => {};
    const exited = new Promise<number | null>((resolve) => { exit = resolve; });
    return { async end(input: string) { behaviour(options, exit, input); }, async kill() { exit(null); }, exited };
  } });
  assert.equal(await deck.runDeckProcess(host((o, exit, input) => { o.onStdout(`echo:${input}`); exit(0); }), ["a"], { input: "in" }), "echo:in");
  await assert.rejects(deck.runDeckProcess(host((o, exit) => { o.onStderr("  bad thing  "); exit(2); }), []), { message: "bad thing" });
  await assert.rejects(deck.runDeckProcess(host((o, exit) => exit(4)), []), { message: "el-deck exited with status 4." });
  await assert.rejects(deck.runDeckProcess(host((o, exit) => exit(null)), []), { message: "el-deck exited with status unknown." });
  await assert.rejects(deck.runDeckProcess(host((o, exit) => { o.onStdout("  only stdout "); exit(4); }), []), { message: "only stdout" });
  await assert.rejects(deck.runDeckProcess(host((o) => { o.onStdout("x".repeat(20)); }), [], { maxOutputLength: 10 }), { message: "The el-deck command exceeded its output bound." });
  await assert.rejects(deck.runDeckProcess(host(() => {}), [], { timeoutMs: 5 }), { message: "The el-deck command timed out; inspect current state before retrying." });
  const abort = new AbortController();
  const pending = deck.runDeckProcess(host(() => {}), [], { signal: abort.signal });
  abort.abort();
  await assert.rejects(pending, { message: "The el-deck command was cancelled; inspect current state before retrying." });
  await assert.rejects(deck.runDeckProcess(host(() => {}), [], { signal: AbortSignal.abort() }), { message: "The el-deck command was cancelled." });
  await assert.rejects(deck.runDeckProcess(asHost({}), []), { message: "This Buzz build cannot start the reviewed el-deck CLI process." });
});

// ---------------------------------------------------------------- the actions each view runs, and the host processes behind them

test("Fleet: opening a session's folder and transcript runs openFleet on the legacy sidecar", async (t) => {
  const { content, main, calls } = await operator(t, "Fleet", { topics: { fleet: F.fleet }, actions: {
    openFleet: ({ kind }) => ({ message: kind === "open-cwd" ? "Opened the folder." : "Revealed the transcript." }),
  } });
  await click(main.querySelector('button[aria-label="Open folder for 0123456789abcdef"]'));
  await click(byText(main, "button", "Dismiss"));
  await click(main.querySelector('button[aria-label="Reveal transcript for 0123456789abcdef"]'));
  matchSnapshot("fleet-open", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[2] === "openFleet").map((call) => [call[1], payload(call[3]).kind, present(payload(call[3]).session).sessionId]),
    [["deck-agent", "open-cwd", "0123456789abcdef"], ["deck-agent", "reveal-transcript", "0123456789abcdef"]]);
});

test("Setup health: Repair setup runs healSetup with its progress, then reads setup health again", async (t) => {
  const { content, main, calls } = await operator(t, "Setup health", { topics: { setupHealth: F.setupHealth }, actions: {
    healSetup: () => ({ lines: [{ t: "heal", message: "Renewing the GitLab token" }], message: "Setup repaired." }),
  } });
  await click(byText(main, "button", "Repair setup"));
  matchSnapshot("setup-health-repaired", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "action").map((call) => [call[1], call[2]]),
    [["operator-agent", "refreshTopic"], ["deck-agent", "healSetup"], ["operator-agent", "refreshTopic"]]);
});

test("Hygiene: applying the previewed cleanup, and turning automatic cleanup off", async (t) => {
  const { content, main, calls } = await operator(t, "Hygiene", { topics: { hygiene: F.hygiene }, processes: {
    "deck-cli": (args) => ({ stdout: JSON.stringify(args.includes("--apply")
      ? { summary: { safe: 2 }, removed: ["/w/a"], skippedPreRemove: [], skippedRemove: ["/w/b"] } : F.hygieneScan) }),
  }, actions: { readAutoClean: () => ({ data: { enabled: true } }), toggleAutoClean: () => ({ data: { enabled: false } }) } });
  await click(byText(main, "button", "Preview cleanup"));
  await click(main.querySelector('input[type="checkbox"]'));
  await click(byText(main, "button", "Apply cleanup"));
  await click(byText(main, "button", "Read current setting"));
  await click(byText(main, "button", "Disable automatic cleanup"));
  matchSnapshot("hygiene-applied", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => call[2]),
    [["hygiene", "clean", "--dry-run", "--json"], ["hygiene", "clean", "--apply", "--protect-live", "--json"]]);
  assert.deepEqual(calls.filter((call) => call[2] === "readAutoClean" || call[2] === "toggleAutoClean").map((call) => [call[1], call[2]]),
    [["deck-agent", "readAutoClean"], ["deck-agent", "toggleAutoClean"]]);
});

test("Convergence: the event-log operations run el-deck graph commands through workbench-cli", async (t) => {
  const { content, main, calls } = await operator(t, "Convergence", { topics: { convergenceGraph: F.convergence }, processes: {
    "workbench-cli": (args) => ({ stdout: JSON.stringify({ ok: true, command: args[1] }) }),
  } });
  await type(main.querySelector('input[aria-label="Convergence event log"]'), "/tmp/events.jsonl");
  await click(byText(main, "button", "Project snapshot"));
  await click(byText(main, "button", "Reconcile dispatch"));
  await type(main.querySelector('input[aria-label="Convergence event JSON file"]'), "/tmp/event.json");
  await click(byText(main, "button", "Append event"));
  await type(main.querySelector('input[aria-label="Convergence run ID"]'), "run-1");
  await click(byText(main, "button", "Pull and reconcile"));
  matchSnapshot("convergence-graph-operations", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => [call[1], call[2]]), [
    ["workbench-cli", ["graph", "snapshot", "/tmp/events.jsonl"]],
    ["workbench-cli", ["graph", "reconcile", "/tmp/events.jsonl"]],
    ["workbench-cli", ["graph", "append", "/tmp/events.jsonl", "--event-file", "/tmp/event.json"]],
    ["workbench-cli", ["graph", "pull", "/tmp/events.jsonl", "--run-id", "run-1"]],
  ]);
});

test("Workbench: inspecting a session, running a command, finalizing evidence and collecting expired sessions", async (t) => {
  const { content, main, calls } = await operator(t, "Local evidence sessions", { topics: { workbench: F.workbench }, processes: {
    "deck-cli": (args) => ({ stdout: JSON.stringify({ ok: true, action: args[1] }) }),
  } });
  await click(main.querySelector('button[aria-label="View session wb-1"]'));
  await click(byText(main, "button", "Inspect session"));
  await type(main.querySelector('textarea[aria-label="Workbench command"]'), "  ls -la  ");
  await click(byText(main, "button", "Run command"));
  await type(main.querySelector('input[aria-label="Workbench summary"]'), "Checked the hero");
  await type(main.querySelector('textarea[aria-label="Workbench conclusion"]'), "It renders");
  await type(main.querySelector('input[aria-label="Workbench artifact IDs"]'), "a1, a2");
  await click(main.querySelector('form input[type="checkbox"]'));
  await click(byText(main, "button", "Finalize evidence"));
  matchSnapshot("workbench-finalized", content().innerHTML);
  await click(byText(main, "button", "Collect expired sessions"));
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => [call[2], call[3]]), [
    [["workbench", "inspect", "wb-1"], ""],
    [["workbench", "exec", "wb-1", "--command", "ls -la"], ""],
    [["workbench", "finalize", "wb-1", "--submission-file", "/dev/stdin", "--post-linear"],
      JSON.stringify({ summary: "Checked the hero", conclusion: "It renders", issue: "DEV-77", artifactIds: ["a1", "a2"] })],
    [["workbench", "gc"], ""],
  ]);
});

test("Workflows: running a definition", async (t) => {
  const { content, main, calls } = await operator(t, "Workflows", { topics: { workflows: F.workflows }, processes: {
    "deck-cli": (args) => (args[1] === "list" ? { stdout: JSON.stringify(F.workflowDefinitions) } : { stdout: "started wf-9" }),
  } });
  await click(byText(main, "button", "Definitions"));
  await type(main.querySelector('select[aria-label="Workflow to run"]'), "deploy");
  await click(byText(main, "button", "Run Deploy"));
  matchSnapshot("workflows-run", content().innerHTML);
  assert.deepEqual(calls.filter((call) => call[0] === "process").map((call) => call[2]), [["workflow", "list", "--json"], ["workflow", "run", "deploy"]]);
});

test("Visual evidence: importing review replies runs ingestVisualEvidence", async (t) => {
  const { content, main, calls } = await operator(t, "Visual evidence", { topics: { visualEvidence: F.visualEvidence }, actions: {
    ingestVisualEvidence: () => ({ message: "Imported 2 replies." }),
  } });
  await click(byText(main, "button", "Import review replies"));
  assert.ok(calls.some((call) => call[1] === "deck-agent" && call[2] === "ingestVisualEvidence" && present(payload(call[3]).review).replyCount === 2));
  matchSnapshot("visual-evidence-ingested", content().innerHTML);
});

test("Task dashboard panel: answering questions, choosing a dashboard and saving an offline copy", async (t) => {
  const inputs: unknown[] = [];
  const choices = [{ id: "dash-2", source: "local", title: "Other dashboard", project: "tools", slug: "other" }];
  const h = harness(t, { processes: { "task-dashboard": (args, input) => {
    // The request line the plugin wrote to the task-dashboard helper.
    const request = JSON.parse(input) as Readonly<{ op: string; answers: readonly Readonly<{ questionId: string; answer: string }>[] }>;
    inputs.push(request.op);
    if (request.op === "list") return { stdout: JSON.stringify({ items: choices }) };
    if (request.op === "export") return { stdout: JSON.stringify({ ...F.dashboardModel, exportFile: "/tmp/dash-1.html" }) };
    if (request.op === "answer") return { stdout: JSON.stringify({ ...F.dashboardModel, pending: request.answers.map(({ questionId, answer }) => ({ questionId, answer })) }) };
    return { stdout: JSON.stringify(F.dashboardModel) };
  } } });
  const main = await h.render(h.panel("task-dashboard").component, { target: "enrichlayer.deck:task-dashboard", close() {}, context: { channelId: "c1", rootId: F.THREAD, canOpen: () => true, open: () => true } });
  await type(main.querySelector("label input"), "keep it");
  await click(byText(main, "button", "Send answers to dashboard agent"));
  matchSnapshot("task-dashboard-answered", main.innerHTML);
  await click(byText(main, "button", "Choose local dashboard"));
  await click(byText(main, "button", "Other dashboard · tools · other"));
  await click(byText(main, "button", "Save offline dashboard, state and resume brief"));
  matchSnapshot("task-dashboard-exported", main.innerHTML);
  assert.deepEqual(inputs, ["read", "answer", "list", "bind", "export"]);
});

// ---------------------------------------------------------------- fixes after 1.0.2 (after every snapshot, so their ids stay)

test("Utilities: a command that fails without output says how it exited", async (t) => {
  const { content, main } = await operator(t, "Utilities", { processes: { "deck-cli": () => ({ code: 3 }) } });
  await click(byText(main, "button", "Check research health"));
  const panel = present(content().querySelector(".el-deck-operation"));
  assert.equal(panel.querySelector('[role="alert"]')?.textContent, "el-deck exited with status 3.");
  assert.equal(byText(panel, "p", "Action running…"), undefined);
});

test("Catalog: a primer kind the catalog does not have opens Tools", async (t) => {
  const { content, main } = await operator(t, "Setup wizard", { topics: { catalog: F.catalog }, actions: {
    wizardFlow: () => ({ data: { needsSetup: false, steps: [{ id: "primer-other", kind: "primer", primerKind: "constructor", title: "Other" }] } }),
  } });
  await click(byText(main, "button", "Browse agent catalog"));
  assert.equal(main.querySelector("h1")?.textContent, "Catalog");
  assert.deepEqual([...content().querySelectorAll('[aria-label="Catalog types"] button')].map((button) => [button.textContent, button.getAttribute("aria-pressed")]),
    [["Tools (2)", "true"], ["Skills (1)", "false"], ["Agents (1)", "false"]]);
  assert.deepEqual([...content().querySelectorAll(".el-deck-catalog-list li button")].map((button) => button.textContent), ["el-git", "el-ask"]);
  await click(byText(content(), "button", "Skills (1)"));
  assert.deepEqual([...content().querySelectorAll(".el-deck-catalog-list li button")].map((button) => button.textContent), ["slack"]);
});

test("Workbench panel: a session link leaves out the community when the relay scope is not the viewer's", async (t) => {
  const h = harness(t, { relaySnapshot: { status: "ready", generation: 1, scope: `${F.ORIGIN}:${"b".repeat(64)}`, session: fakeSession() } });
  const main = await h.render(h.panel("workbench").component, { target: deck.WORKBENCH_PANEL_TARGET, close() {}, channelContext: { channelId: "c1", threadId: F.THREAD } });
  await click(byText(main, "button", "Copy session link"));
  const link = present(main.querySelector<HTMLInputElement>('input[aria-label="Workbench session link"]')).value;
  assert.equal(link, `buzz://plugin?id=enrichlayer.deck&page=workbench&route.channelId=c1&route.threadId=${F.THREAD}`);
  // The link opens the thread: the work-thread page accepts it.
  const params = Object.fromEntries([...new URL(link).searchParams].filter(([key]) => key.startsWith("route.")).map(([key, value]) => [key.slice(6), value]));
  assert.equal(present(h.registered.pages.find((page) => page.id === "workbench")).route.validate(params), true);
});

// ---------------------------------------------------------------- isolation: Deck works with every other plugin missing or failing

test("Isolation: another plugin's panel that throws is caught; the rest of the Work view and Work threads still render", async (t) => {
  const throwing = () => { throw new Error("another plugin failed"); };
  const panels = { "enrichlayer.review:decision-feed": throwing, "enrichlayer.coding:decision-feed": throwing, "enrichlayer.coding:question-shortcut": throwing };
  const { content, main } = await operator(t, "Work", { panels, topics: { workflows: F.workflows, dispatch: F.dispatch } });
  assert.ok(byText(content(), "h2", "Needs your decision"));
  assert.ok(byText(content(), "p", "Could not verify review decisions. Refresh to retry."));
  assert.ok(byText(content(), "p", "Could not verify permission requests."));
  assert.ok(byText(content(), "button", "Browse work threads"));
  await click(byText(main, "button", "Team work"));
  assert.ok(byText(content(), "h2", "Team decisions"));
  assert.ok(byText(content(), "button", "Deploy gate"));
  await click(byText(main, "nav button", "Work threads"));
  assert.ok(content().querySelector("[data-open-thread]"));
});

test("Isolation: a panel value that is not a component is left out, as when its plugin is off", async (t) => {
  const panels = fromOutside<Scenario["panels"]>({ "enrichlayer.review:decision-feed": "not a component", "enrichlayer.coding:decision-feed": { render: 1 },
    "enrichlayer.coding:question-shortcut": 7 });
  const { content, main } = await operator(t, "Work", { panels });
  assert.ok(byText(content(), "p", "Enable Reviews to load review decisions."));
  assert.ok(byText(content(), "p", "Enable Coding controls to check permission requests."));
  await click(byText(main, "nav button", "Work threads"));
  assert.ok(content().querySelector("[data-open-thread]"));
});

test("Isolation: a Reviews page that does not open leaves a plain sentence, not Buzz's reason", async (t) => {
  const { content, main } = await operator(t, "Work", { panels: { "enrichlayer.review:decision-feed": reviewFeed(F.reviewItems) },
    navigationStatus: "failed", navigationReason: "plugin-unavailable" });
  await click(byText(main, "button", "Review the lander hero"));
  await click(byText(main, "button", "Review this revision"));
  assert.ok(byText(content(), "p", "Buzz could not open this destination. Check your access and try again."));
  assert.ok(!content().innerHTML.includes("plugin-unavailable"));
});

test("Isolation: a Linear issue link that Buzz does not open falls back to the issue's web address, not Buzz's reason", async (t) => {
  const { content } = await operator(t, "Dispatch", { topics: { dispatch: F.dispatch }, navigationStatus: "failed", navigationReason: "plugin-unavailable" });
  const link = present(content().querySelector<HTMLAnchorElement>("a[data-issue]"));
  await click(link);
  assert.match(link.textContent ?? "", / · open website$/);
  assert.equal(link.title, "Open in Linear website");
  assert.match(link.href, /^https:\/\/linear\.app\/verticalint\/issue\//);
  assert.ok(!content().innerHTML.includes("plugin-unavailable"));
});

test("Isolation: without EL Hub, Setup health has no readiness link and still records readiness; when EL Hub does not open, a plain sentence", async (t) => {
  await t.test("EL Hub missing", async (st) => {
    const { content, win } = await operator(st, null, { topics: { setupHealth: F.setupHealth }, pages: [] },
      { navigation: { target: { route: { params: { topic: "setup-health" } } }, entryId: "e1" } });
    assert.equal(present(content().querySelector("h1")).textContent, "Setup health");
    assert.equal(byText(content(), "button", "Open readiness"), undefined);
    assert.ok(byText(content(), "button", "Repair setup"));
    assert.match(present(win.sessionStorage.getItem(`el.readiness.v1:machine:${F.SCOPE}`)), /^\{"state":"attention",/);
  });
  await t.test("EL Hub does not open", async (st) => {
    const { content } = await operator(st, null, { topics: { setupHealth: F.setupHealth }, pages: [{ pluginId: "enrichlayer.hub", id: "main" }],
      navigationStatus: "failed", navigationReason: "plugin-unavailable" },
      { navigation: { target: { route: { params: { topic: "setup-health" } } }, entryId: "e1" } });
    await click(byText(content(), "button", "Open readiness"));
    assert.ok(byText(content(), "span", "Open EL Hub from the dock to check readiness."));
    assert.ok(!content().innerHTML.includes("plugin-unavailable"));
  });
});

test("The host commands and processes the plugin uses are ones its manifest declares", () => {
  // The plugin's manifest.json: the host block's commands and processes.
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as Readonly<{ host: Readonly<{ commands: readonly Readonly<{ id: string }>[]; processes: readonly Readonly<{ id: string }>[] }> }>;
  const declared = new Set([...manifest.host.commands.map(({ id }) => `command ${id}`), ...manifest.host.processes.map(({ id }) => `process ${id}`)]);
  assert.deepEqual([...hostIdsUsed].sort(), ["command daemon-status", "process agent-work", "process deck-agent", "process deck-cli", "process operator-agent",
    "process task-dashboard", "process tools-mirror-head", "process workbench-cli"]);
  for (const id of hostIdsUsed) assert.ok(declared.has(id), id);
  // Declared but never asked for here: the topic commands the bridges replaced (no code path runs them), and the
  // Factory timeline, which only a trusted Factory channel reaches (none in this build).
  assert.deepEqual([...declared].filter((id) => !hostIdsUsed.has(id)).sort(), ["command agent-graph", "command convergence-graph", "command dispatch",
    "command factory-durability", "command fleet", "command hygiene", "command mrs", "command setup-health", "process factory-workspace-timeline"]);
});
