// The Factory workspaces view (DEV-18839) and Fleet's session links (DEV-18840), in the built plugin.js with a fake
// agent-work helper that answers as helpers/agent-work/agent-work.mjs does.
import test from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { Context } from "@buzz/author";
import React from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import * as deck from "./plugin.ts";

type Request = Readonly<{ op: string; [field: string]: unknown }>;
/** How the fake helper ends: a result, or a refusal's exact text. */
type Answer = Readonly<{ result?: object; refusal?: string; progress?: string }>;
type Helper = (request: Request) => Answer | Promise<Answer>;
type SpawnOptions = Readonly<{ args?: readonly string[]; onStdout: (chunk: string) => void; onStderr: (chunk: string) => void }>;

const VIEWER = "a".repeat(64);
const THREAD = "b".repeat(64);
const SCOPE = `https://buzz.test:${VIEWER}`;
const SESSION = "0123456789abcdef";
const TAB = "block:01a2a974-e15e-7505-a5d6-45e092b88a3f";
const id = (digit: string) => digit.repeat(64);
const now = () => new Date().toISOString();
const MINE = { id: id("1"), alias: "aaaa", issue: "DEV-101", branch: "codex/DEV-101-fix", owner: "person:26", state: "active", live: true, repository: "vertical-int/tools", updatedAt: now() };
const THEIRS = { ...MINE, id: id("2"), alias: "bbbb", issue: "DEV-202", branch: "codex/DEV-202-other", owner: "person:7" };
const OLD = { ...MINE, id: id("3"), alias: "cccc", issue: "DEV-303", state: "stale", live: false };
const listed = (rows: readonly object[], extra: object = {}) => ({ checkout: "tools", everyone: false, observedAt: now(), total: rows.length, live: 1, rows, ...extra });
const OBSERVATION = { generatedAt: now(), sessions: [
  { sessionId: SESSION, title: "Fix the pipeline", kind: "claude", cwd: "/home/x/code/tools", lastActivity: now(), active: true },
  { sessionId: "fedcba9876543210", title: "Second", kind: "claude", cwd: "/home/x/code/lander", lastActivity: now(), active: true },
  { sessionId: "personal-session", title: "Holiday plans", kind: "claude", cwd: "/home/x/personal", lastActivity: now(), active: true },
  { sessionId: "no-folder-session", title: "Folderless", kind: "claude", lastActivity: now(), active: true },
] };
const reading = { observedAt: now(), tabs: [{ sessionId: SESSION, tab: TAB, harness: "claude" }],
  folders: { "/home/x/code/tools": true, "/home/x/code/lander": true, "/home/x/personal": false }, repositories: ["tools", "el-lander"], profiles: ["claudetoo"] };

function present<T>(value: T | null | undefined, what = "a value"): T {
  assert.ok(value !== null && value !== undefined, `expected ${what}`);
  return value;
}
async function settle(rounds = 12): Promise<void> {
  for (let i = 0; i < rounds; i += 1) await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 1)); });
}
const globals: { [name: string]: unknown } = globalThis;

/** Opens the Operator on a view, with a helper that answers as given. */
async function open(t: TestContext, view: string, helper: Helper | null, storage: Readonly<Record<string, string>> = {}) {
  const { window: win } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/", pretendToBeVisual: true });
  Object.assign(globalThis, { window: win, document: win.document, localStorage: win.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  for (const [key, value] of Object.entries(storage)) win.localStorage.setItem(key, value);
  const requests: Request[] = [], args: (readonly string[])[] = [], opened: object[] = [];
  const cleanups: (() => void)[] = [];
  let page: ComponentType<object> | null = null;
  const host = {
    runCommand: async () => JSON.stringify({ running: true, live: { ready: true } }),
    async spawn(program: string, options: SpawnOptions) {
      if (program === "agent-work" && !helper) throw new Error("Could not start enrichlayer-agent-work");
      let exit: (code: number | null) => void = () => {};
      const exited = new Promise<number | null>((resolve) => { exit = resolve; });
      const send = (frame: object) => setTimeout(() => options.onStdout(`${JSON.stringify(frame)}\n`), 0);
      return {
        async write(data: string) {
          for (const line of data.split("\n").filter(Boolean)) {
            const { id: request, topic } = JSON.parse(line) as Readonly<{ id: string; topic?: string }>;
            if (topic !== "fleet") { send({ t: "result", id: request, ok: false, error: "not in this test" }); continue; }
            send({ t: "state", data: { aggregate: { connected: true, topics: { fleet: OBSERVATION } } } });
            send({ t: "result", id: request, ok: true, data: OBSERVATION });
          }
        },
        async end(input = "") {
          if (program !== "agent-work") return exit(1);
          const request = JSON.parse(input) as Request;
          requests.push(request);
          args.push(options.args ?? []);
          const { result, refusal, progress } = await present(helper)(request);
          if (progress) options.onStdout(`${JSON.stringify({ progress })}\n`);
          if (result) options.onStdout(`${JSON.stringify({ result })}\n`);
          if (refusal) options.onStderr(refusal);
          exit(refusal ? 1 : 0);
        },
        async kill() { exit(null); },
        exited,
      };
    },
  };
  const profiles = { get: () => undefined }, directory = { status: "ready", channels: [] };
  const session = { viewer: VIEWER, agentActivity: { subscribe: () => () => {}, snapshot: () => null, activate: () => () => {} },
    channels: { list: () => directory, subscribeList: () => () => {}, ensureList() {}, window: () => ({ rows: [] }), get: () => ({ id: "c1" }), resolve: async () => {} },
    profiles: { subscribe: () => () => {}, snapshot: () => profiles, generation: () => 1, ensure: async () => {} } };
  const connection = { status: "ready", generation: 1, scope: SCOPE, session };
  // Only the services the plugin reads; Buzz's Context type is the whole host.
  deck.apply({
    react: React, host, relay: { snapshot: () => connection, subscribe: () => () => {} },
    effect: (fn: () => () => void) => { cleanups.push(fn()); },
    pages: { register: (entry: Readonly<{ id: string; component: ComponentType<object> }>) => { if (entry.id === "operator") page = entry.component; } },
    panels: { register() {}, subscribe: () => () => {}, resolve: () => undefined, requestOpen: () => true },
    conversation: { registerMessage() {} },
    navigation: { open: async (target: object) => { opened.push(target); return { status: "opened" }; } },
  } as unknown as Context);
  const main = present(win.document.querySelector("main"));
  const root = createRoot(main);
  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const cleanup of cleanups) cleanup();
    win.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) delete globals[name];
  });
  await React.act(async () => root.render(React.createElement(present<ComponentType<object>>(page))));
  await settle();
  const button = (label: string): HTMLButtonElement => present([...main.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim() === label), `button "${label}"`);
  const click = async (label: string) => { await React.act(async () => { button(label).click(); }); await settle(); };
  const fill = async (label: string, value: string) => {
    const field = present(main.querySelector(`input[aria-label="${label}"], textarea[aria-label="${label}"]`), `field "${label}"`);
    const set = present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set);
    await React.act(async () => { set.call(field, value); field.dispatchEvent(new win.Event("input", { bubbles: true })); });
  };
  const content = () => present(main.querySelector(".el-deck-content")).textContent ?? "";
  const row = (text: string) => present([...main.querySelectorAll("tbody tr")].find((element) => element.textContent?.includes(text)), `row "${text}"`);
  await click(view);
  return { main, win, requests, args, opened, button, click, fill, content, row };
}
const only = (requests: readonly Request[], op: string) => requests.filter((request) => request.op === op);
/** The helper of these tests: lists and readings, and what each test adds. */
const helper = (answers: Readonly<Record<string, Helper>> = {}): Helper => (request) => answers[request.op]?.(request) ?? (
  request.op === "workspaces" ? { result: request.everyone ? listed([THEIRS, MINE], { everyone: true }) : listed([MINE, OLD], { you: "person:26" }) }
    : request.op === "sessions" ? { result: reading } : { refusal: `unexpected ${request.op}` });

test("Factory workspaces: lists yours in the background, then everyone's, whose workspaces have no controls", async (t) => {
  const page = await open(t, "Factory workspaces", helper());
  assert.deepEqual(page.requests, [{ op: "workspaces", checkout: "tools", everyone: false }]);
  assert.deepEqual(page.args, [[]], "nothing is passed on the command line");
  assert.match(page.content(), /1 live of 2 · Read/);
  assert.match(page.row("DEV-101").textContent ?? "", /You/);
  assert.equal(page.button("Attach to DEV-303, cccc").disabled, true, "a workspace that is not live cannot be attached to");
  await page.click("Everyone’s");
  const theirs = page.row("DEV-202");
  assert.match(theirs.textContent ?? "", /person:7/);
  assert.equal(theirs.querySelectorAll("button").length, 0);
  assert.equal(page.row("DEV-101").querySelectorAll("button").length, 2);
});

test("Factory workspaces: shows the last list at once while a new one is read, and keeps it when that fails", async (t) => {
  let finish: (answer: Answer) => void = () => {};
  const saved = { ...listed([MINE], { you: "person:26" }), observedAt: new Date(Date.now() - 3_600_000).toISOString() };
  const page = await open(t, "Factory workspaces", helper({ workspaces: () => new Promise((resolve) => { finish = resolve; }) }), { "enrichlayer.deck.workspaces.v1.tools": JSON.stringify(saved) });
  assert.match(page.content(), /DEV-101/);
  assert.match(page.content(), /Reading again/);
  await React.act(async () => finish({ refusal: "el-git: the workspace service did not answer." }));
  await settle();
  assert.match(page.content(), /DEV-101/);
  assert.match(page.content(), /el-git: the workspace service did not answer\./);
});

test("Factory workspaces: without the helper the view says so and offers no list", async (t) => {
  const page = await open(t, "Factory workspaces", null);
  assert.match(page.content(), /Could not start enrichlayer-agent-work\. Install the helper with helpers\/agent-work\/install\.sh/);
  assert.equal(page.main.querySelector(".el-agent-workspaces"), null);
});

test("Factory workspaces: a preview opens once el-git verified it, or its reason is shown with Start", async (t) => {
  let ready = false;
  const url = "https://preview.enrichlayer.test/dev-101";
  const page = await open(t, "Factory workspaces", helper({ preview: () => ({ result: ready ? { ready, url } : { ready, reason: "the dev server did not answer" } }), serve: () => ({ result: { ready: true, url } }) }));
  await page.click("Open preview of DEV-101, aaaa");
  assert.match(page.content(), /No preview: the dev server did not answer/);
  assert.equal(page.main.querySelector(`a[href="${url}"]`), null);
  assert.equal(only(page.requests, "serve").length, 0, "nothing starts before it is asked for");
  await page.click("Start the preview of DEV-101");
  assert.deepEqual(only(page.requests, "serve"), [{ op: "serve", checkout: "tools", workspace: MINE.id }]);
  assert.ok(page.main.querySelector(`a[href="${url}"][target="_blank"]`));
  ready = true;
  await page.click("Open preview of DEV-101, aaaa");
  assert.ok(page.main.querySelector(`a[href="${url}"]`));
});

test("Factory workspaces: a repository with several apps asks which, and a preview with a problem is offered but not opened", async (t) => {
  const url = "https://preview.enrichlayer.test/dev-101";
  const page = await open(t, "Factory workspaces", helper({
    preview: () => ({ result: { ready: false, reason: "the dev server did not answer" } }),
    serve: (request) => ({ result: request.app ? { ready: false, url, reason: "/ shows 2 runtime error(s)" } : { ready: false, reason: "Choose the one to preview.", apps: ["marketing", "control-panel"] } }),
  }));
  await page.click("Open preview of DEV-101, aaaa");
  await page.click("Start the preview of DEV-101");
  assert.match(page.content(), /Choose the one to preview/);
  assert.doesNotMatch(page.content(), /No preview: Choose/);
  await page.click("Preview marketing of DEV-101");
  assert.deepEqual(only(page.requests, "serve").at(-1), { op: "serve", checkout: "tools", workspace: MINE.id, app: "marketing" });
  assert.match(page.content(), /The preview is running, but el-git found a problem: \/ shows 2 runtime error/);
  assert.ok(page.main.querySelector(`a[href="${url}"]`));
  await page.click("Open preview of DEV-101, aaaa");
  assert.deepEqual(only(page.requests, "preview").at(-1), { op: "preview", checkout: "tools", workspace: MINE.id, app: "marketing" }, "the check asks about the app that was started");
});

test("Factory workspaces: attach names the workspace and shows a refusal word for word", async (t) => {
  const refusal = "This workspace is held by person:7. It was left as it is.";
  const page = await open(t, "Factory workspaces", helper({ attach: () => ({ refusal }) }));
  await page.click("Attach to DEV-101, aaaa");
  assert.deepEqual(only(page.requests, "attach"), [{ op: "attach", checkout: "tools", workspace: MINE.id, agent: "claude" }]);
  assert.equal(page.main.querySelector(".el-agent-result [role=alert]")?.textContent, refusal);
  await page.click("Dismiss the result for DEV-101");
  assert.equal(page.main.querySelector(".el-agent-result"), null);
});

test("Factory workspaces: start takes an issue, names its target, shows progress, and reads the list again", async (t) => {
  let finish: (answer: Answer) => void = () => {};
  const page = await open(t, "Factory workspaces", helper({ start: () => new Promise((resolve) => { finish = resolve; }) }));
  await page.fill("Start a workspace for an issue", "not an issue");
  assert.equal(page.button("Start workspace").disabled, true);
  await page.fill("Start a workspace for an issue", "dev-404");
  await page.click("Start DEV-404 in tools");
  assert.deepEqual(only(page.requests, "start"), [{ op: "start", checkout: "tools", issue: "DEV-404" }]);
  assert.equal(page.button("Starting…").disabled, true);
  await React.act(async () => finish({ refusal: "No capacity: 40 of 40 workspaces are in use." }));
  await settle();
  assert.match(page.content(), /The workspace was not started.*No capacity: 40 of 40 workspaces are in use\./);
  await page.click("Start DEV-404 in tools");
  await React.act(async () => finish({ progress: "Preparing", result: { issue: "DEV-404", workspace: id("4"), detail: "" } }));
  await settle();
  assert.match(page.content(), /The workspace for DEV-404 is ready\./);
  assert.equal(only(page.requests, "workspaces").length, 2);
});

test("Fleet: only sessions in Enrich Layer repositories appear, and none before that is known", async (t) => {
  let finish: (answer: Answer) => void = () => {};
  const page = await open(t, "Fleet", helper({ sessions: () => new Promise((resolve) => { finish = resolve; }) }));
  assert.match(page.content(), /Checking which sessions belong to Enrich Layer repositories/);
  for (const title of ["Fix the pipeline", "Holiday plans", "Folderless"]) assert.ok(!page.content().includes(title), title);
  await React.act(async () => finish({ result: reading }));
  await settle();
  assert.match(page.content(), /Fix the pipeline/);
  assert.match(page.content(), /2 not shown/);
  for (const title of ["Holiday plans", "Folderless", "/home/x/personal"]) assert.ok(!page.main.innerHTML.includes(title), title);
  assert.deepEqual(JSON.parse(present(page.win.localStorage.getItem("enrichlayer.deck.fleet-folders.v1"))), ["/home/x/code/tools", "/home/x/code/lander"], "folders outside are not kept");
});

test("Fleet: when the check fails, the sessions stay hidden until asked for, and the reason is shown", async (t) => {
  const page = await open(t, "Fleet", null);
  assert.match(page.content(), /4 sessions are not shown: their repositories could not be checked/);
  assert.match(page.content(), /Could not start enrichlayer-agent-work\. Install the helper with helpers\/agent-work\/install\.sh/);
  assert.ok(!page.content().includes("Fix the pipeline"));
  assert.ok(!page.content().includes("No agent sessions are reported"));
  await page.click("Show them anyway");
  for (const title of ["Fix the pipeline", "Folderless"]) assert.ok(page.content().includes(title), title);
  assert.match(page.content(), /Install the helper/, "the reason stays");
  await page.click("Hide unchecked sessions");
  assert.ok(!page.content().includes("Fix the pipeline"));
});

test("Fleet: go to a session's tab, say when it has none, and open its thread", async (t) => {
  let refuse = true;
  const binding = { communityOrigin: "https://buzz.test", channelId: "c1", threadId: THREAD };
  const page = await open(t, "Fleet", helper({ focus: () => refuse ? { refusal: "This session has no open Rex tab." } : { result: { focused: true } } }),
    { [`enrichlayer.deck.workbench.v1.${VIEWER}.${SESSION}`]: JSON.stringify(binding),
      [`enrichlayer.deck.workbench.v1.${VIEWER}.fedcba9876543210`]: JSON.stringify({ ...binding, communityOrigin: "https://other.test" }) });
  assert.match(page.row("Second").textContent ?? "", /No open Rex tab/);
  assert.ok(!page.row("Second").textContent?.includes("Open thread"), "a thread of another community is not offered");
  await page.click(`Go to session ${SESSION}`);
  assert.deepEqual(only(page.requests, "focus"), [{ op: "focus", tab: TAB }]);
  assert.match(page.row("Fix the pipeline").textContent ?? "", /This session has no open Rex tab\./);
  refuse = false;
  await page.click(`Go to session ${SESSION}`);
  assert.ok(!page.row("Fix the pipeline").textContent?.includes("no open Rex tab"));
  await page.click(`Open thread for ${SESSION}`);
  assert.equal(page.opened.length, 1);
  assert.ok(JSON.stringify(page.opened[0]).includes(THREAD));
});

test("Fleet: a session starts only when its name, folder and brief are given and its button is pressed", async (t) => {
  let answer: Answer = { refusal: "el-claude: a tab named dev-5-fix is already open." };
  const page = await open(t, "Fleet", helper({ open: () => answer }));
  await page.click("Start session");
  assert.equal(page.button("Open session").disabled, true);
  await page.fill("Session name", "bad name");
  assert.match(page.content(), /Use letters, digits/);
  await page.fill("Session name", "dev-5-fix");
  await page.fill("Brief", "Fix DEV-5; keep $(this) as text");
  assert.equal(only(page.requests, "open").length, 0);
  await page.click("Open dev-5-fix in tools");
  assert.match(page.content(), /The session was not opened.*a tab named dev-5-fix is already open\./);
  answer = { result: { label: "dev-5-fix", profile: "claudetoo", tab: TAB, started: false } };
  await page.click("Open dev-5-fix in tools");
  assert.deepEqual(only(page.requests, "open")[1], { op: "open", repository: "tools", label: "dev-5-fix", profile: null, brief: "Fix DEV-5; keep $(this) as text" });
  assert.match(page.content(), /Opened dev-5-fix with profile claudetoo\. It has not started yet: answer what it asks in its tab\./);
  await page.click("Go to session");
  assert.deepEqual(only(page.requests, "focus"), [{ op: "focus", tab: TAB }]);
});
