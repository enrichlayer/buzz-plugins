// The Decision inbox (src/view-inbox.ts), driven through the built plugin's Operator page with a fake task-dashboard
// helper: which requests it sends for each click and key, and what it shows for each reply.
import test from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { Context } from "@buzz/author";
import React from "react";
import type { ComponentType } from "react";
import * as deck from "./plugin.ts";
import * as F from "./conversion-fixtures.ts";

type Request = Readonly<{ op: string; viewer?: string; action?: string; keys?: readonly string[]; option?: string; text?: string; to?: string; reason?: string }>;
type Reply = object | Error;
type Page = Readonly<{ id: string; component: ComponentType<object>; badge?: ComponentType<object>; route?: Readonly<{ validate: (params: object) => boolean }> }>;

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const row = (itemKey: string, extra: object = {}) => ({
  itemKey, kind: "question", state: "needs-you", title: `Question ${itemKey}`, context: null,
  options: [{ letter: "A", label: "Keep it", detail: "Nothing changes" }, { letter: "B", label: "Remove it", detail: null }], recommended: "A",
  unblocks: ["DEV-1"], issue: "DEV-1", project: null, groupKey: null, sourceTab: "abc123", owner: "Yury", closeCondition: "An option is chosen",
  askedAt: ago(180), updatedAt: ago(180), answer: null, answeredAt: null, deliveredAt: null, deliveryDetail: null, ...extra,
});
const ROWS = [
  row("q1", { unblocks: ["DEV-1", "DEV-2"], askedAt: ago(3000) }),
  row("loose-1", { kind: "open-item", title: "Stale branch one", options: [], recommended: null, groupKey: "stale-branch", unblocks: [], issue: null }),
  row("loose-2", { kind: "open-item", title: "Stale branch two", options: [], recommended: null, groupKey: "stale-branch", unblocks: [], issue: null, state: "provisional" }),
  row("done-1", { state: "answered", title: "Settled question", answer: "B", answeredAt: ago(20), deliveredAt: ago(19) }),
];
const SNAPSHOT = { ok: true, rows: ROWS, counts: { "needs-you": 2, provisional: 1, answered: 1 },
  since: { seenAt: ago(600), events: [{ itemKey: "done-1", event: "answered", actor: "Nico", at: ago(20), title: "Settled question" }] } };
const changed = (itemKey: string, extra: object = {}) => ({ itemKey, outcome: "changed", state: "answered", reason: null, delivery: "delivered", deliveryDetail: null, ...extra });
const queue = (act: (request: Request) => Reply = request => ({ ok: true, results: (request.keys ?? []).map(key => changed(key)) }), read: Reply = SNAPSHOT) =>
  (request: Request): Reply => request.op === "owner-queue-list" ? read : request.op === "owner-queue-act" ? act(request) : { rows: [], unreadable: 0 };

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

/** Opens the Operator page on the Decision inbox, its helper answering from `reply`. */
async function open(t: TestContext, reply: (request: Request) => Reply) {
  const dom = new JSDOM("<!doctype html><main></main><aside></aside>", { url: "https://buzz.test/" });
  Object.assign(globals, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, HTMLElement: dom.window.HTMLElement,
    CSS: { escape: String }, IS_REACT_ACT_ENVIRONMENT: true });
  const requests: Request[] = [], pages: Page[] = [], effects: (() => void)[] = [];
  const relay = { status: "ready", generation: 1, scope: F.SCOPE, session: { viewer: F.VIEWER } };
  const services = {
    react: React, relay: { snapshot: () => relay, subscribe: () => () => {} },
    reflect: { get: () => undefined },
    effect: (run: () => () => void) => { effects.push(run()); },
    pages: { register: (page: Page) => { pages.push(page); } },
    panels: { register() {}, subscribe: () => () => {}, resolve: () => undefined },
    navigation: { open: async () => ({ status: "opened" }) },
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
  const aside = dom.window.document.querySelector("aside");
  const page = pages.find(entry => entry.id === "operator");
  assert.ok(main && aside && page?.badge);
  const root = createRoot(main), badgeRoot = createRoot(aside);
  t.after(async () => {
    await React.act(async () => { root.unmount(); badgeRoot.unmount(); });
    for (const cleanup of effects) cleanup();
    dom.window.close();
    for (const name of ["window", "document", "localStorage", "HTMLElement", "CSS", "IS_REACT_ACT_ENVIRONMENT"]) delete globals[name];
  });
  const props: object = { navigation: { target: { route: { params: { topic: "decision-inbox" } } }, entryId: "e1" } };
  await React.act(async () => { root.render(React.createElement(page.component, props));
    badgeRoot.render(React.createElement(page.badge as ComponentType<object>)); });
  await settle();
  const view = () => { const found = main.querySelector(".el-inbox"); assert.ok(found); return found; };
  const press = async (label: string, within: ParentNode = main) => {
    const button = [...within.querySelectorAll("button")].find(element => element.textContent?.trim().startsWith(label));
    assert.ok(button, `a button that starts with ${label}`);
    await React.act(async () => { button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })); });
    await settle();
  };
  const card = (itemKey: string) => { const found = main.querySelector<HTMLElement>(`[data-inbox-row="${itemKey}"]`); assert.ok(found, `the row ${itemKey}`); return found; };
  const key = async (itemKey: string, name: string) => {
    const target = card(itemKey);
    await React.act(async () => { target.focus(); target.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })); });
    await settle();
  };
  const fill = async (input: Element | null, value: string) => {
    assert.ok(input);
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")?.set?.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
  };
  const acts = () => requests.filter(request => request.op === "owner-queue-act").map(({ op: _op, ...rest }) => rest);
  return { requests, acts, view, press, key, card, fill, badge: () => aside.textContent ?? "", validate: page.route?.validate, document: dom.window.document };
}

test("open rows come in the helper's order with what each unblocks, how long it has waited and the page's count", async t => {
  const { view, requests, badge, validate } = await open(t, queue());
  assert.deepEqual(requests, [{ op: "owner-queue-list", viewer: F.VIEWER }]);
  assert.deepEqual(texts(view(), "[data-inbox-row] h3"), ["Question q1", "Stale branch one", "Stale branch two"]);
  assert.equal(texts(view(), "[role=status]")[0], "2 decisions waiting on you · 1 going ahead provisionally · oldest waiting 2d");
  assert.equal(texts(view(), "[data-inbox-row='q1'] .el-inbox-title .el-inbox-facts")[0], "unblocks 2 things · waiting 2d · DEV-1 · with Yury · from tab abc123");
  assert.match(view().querySelector("[data-inbox-row='q1']")?.textContent ?? "", /Closed when: An option is chosen/);
  assert.equal(badge(), "2", "the Operator page shows how many rows need a person");
  assert.equal(validate?.({ topic: "decision-inbox" }), true, "a link can open the inbox");
});

test("Enter accepts the recommendation, a letter picks that option, and the answer's delivery is reported", async t => {
  const { key, acts, view, requests } = await open(t, queue());
  await key("q1", "Enter");
  assert.deepEqual(acts(), [{ viewer: F.VIEWER, action: "accept", keys: ["q1"] }]);
  assert.match(view().textContent ?? "", /Answered “Question q1” with A\. It reached the tab that asked\./);
  assert.equal(requests.at(-1)?.op, "owner-queue-list", "the queue is read again after an answer");
  await key("q1", "b");
  assert.deepEqual(acts().at(-1), { viewer: F.VIEWER, action: "answer", keys: ["q1"], option: "B" });
  await key("loose-1", "Enter");
  assert.equal(acts().length, 2, "a row without a recommendation takes no Enter");
});

test("a provisional row shows its answer, Enter confirms it, and a letter sends that exact option", async t => {
  const rows = [row("p1", { state: "provisional", answer: "B: Remove it" })];
  const { key, acts, view, card } = await open(t, queue(undefined, { ...SNAPSHOT, rows, counts: { "needs-you": 0, provisional: 1 } }));
  assert.match(card("p1").textContent ?? "", /Provisional answer: B: Remove it/);
  await key("p1", "Enter");
  assert.deepEqual(acts(), [{ viewer: F.VIEWER, action: "accept", keys: ["p1"] }]);
  assert.match(view().textContent ?? "", /Confirmed “Question p1”: B: Remove it/);
  await key("p1", "a");
  assert.deepEqual(acts().at(-1), { viewer: F.VIEWER, action: "answer", keys: ["p1"], option: "A" }, "the recommended letter is sent as itself, never as a bare accept");
});

test("an answer that could not reach its tab says so, and a refusal shows its reason", async t => {
  const replies: Reply[] = [
    { ok: true, results: [changed("q1", { delivery: "refused", deliveryDetail: "the tab has text in its input box" })] },
    { ok: true, results: [{ itemKey: "q1", outcome: "refused", state: "answered", reason: "it was already answered by Nico", delivery: "none", deliveryDetail: null }] },
  ];
  const { view, press, card } = await open(t, queue(() => replies.shift() ?? new Error("no reply left")));
  await press("A Keep it", card("q1"));
  assert.match(view().textContent ?? "", /It is saved, and has not reached its tab yet: the tab has text in its input box\./);
  await press("B Remove it", card("q1"));
  assert.match(texts(view(), "[role=alert]").join(" "), /That was refused: it was already answered by Nico\./);
});

test("a row is answered in words, handed over or dropped from its own buttons", async t => {
  const { press, fill, card, acts } = await open(t, queue());
  await press("Answer in your own words", card("q1"));
  await fill(card("q1").querySelector("input"), "Keep it until March");
  await press("Send answer", card("q1"));
  await press("Hand over", card("q1"));
  await fill(card("q1").querySelector("input"), "Nico");
  await press("Hand over", card("q1"));
  await press("Drop", card("q1"));
  await fill(card("q1").querySelector("input"), "Superseded by DEV-9");
  await press("Drop it", card("q1"));
  assert.deepEqual(acts().map(({ viewer: _viewer, ...rest }) => rest), [
    { action: "answer", keys: ["q1"], text: "Keep it until March" }, { action: "delegate", keys: ["q1"], to: "Nico" }, { action: "drop", keys: ["q1"], reason: "Superseded by DEV-9" }]);
});

test("rows alike are selected together and closed in one request", async t => {
  const { press, key, card, acts, view } = await open(t, queue());
  await key("loose-1", "ArrowDown");
  await key("loose-1", " ");
  assert.equal(card("loose-1").hasAttribute("data-selected"), true, "Space selects the focused row");
  await press("Select 2 alike", card("loose-1"));
  assert.match(texts(view(), ".el-inbox-batch").join(" "), /2 rows selected/);
  await press("Close 2 selected");
  assert.deepEqual(acts(), [{ viewer: F.VIEWER, action: "close", keys: ["loose-1", "loose-2"], reason: "Close condition met (closed in Buzz)" }]);
  assert.equal(view().querySelector(".el-inbox-batch"), null, "the selection is cleared after closing");
});

test("what changed since the last visit is listed until it is marked as seen, and settled rows have their own filter", async t => {
  const { view, press, acts } = await open(t, queue());
  assert.match(texts(view(), ".el-inbox-since").join(" "), /Since you last looked 10h ago.*Settled question was answered by Nico · 20m ago/);
  await press("Recently settled");
  assert.deepEqual(texts(view(), "[data-inbox-row] h3"), ["Settled question"]);
  assert.match(view().querySelector("[data-inbox-row='done-1']")?.textContent ?? "", /Answer: B · reached its tab 19m ago/);
  await press("Mark all as seen");
  assert.deepEqual(acts(), [{ viewer: F.VIEWER, action: "seen", keys: [] }]);
});

test("a queue this machine cannot read shows the helper's reason and no count", async t => {
  const { view, badge } = await open(t, queue(undefined, { ok: false, unreadable: true, reason: "Sign in to Vault to read the decision queue." }));
  assert.match(view().textContent ?? "", /could not be read from this machine.*Sign in to Vault to read the decision queue\./);
  assert.equal(badge(), "");
});

test("a helper from before the queue asks for managed Tools to be updated", async t => {
  const { view } = await open(t, queue(undefined, new Error("dashboard: Open this dashboard from a verified Buzz thread.")));
  assert.match(view().textContent ?? "", /Managed Tools needs updating/);
});

test("an empty queue says nothing is waiting", async t => {
  const { view } = await open(t, queue(undefined, { ok: true, rows: [], counts: {}, since: { seenAt: null, events: [] } }));
  assert.match(view().textContent ?? "", /Nothing is waiting on you/);
});
