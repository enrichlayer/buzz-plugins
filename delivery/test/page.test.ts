// The Delivery page drawn by the built plugin.js in a jsdom document, with a fake helper.
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import type { Context } from "@buzz/author";
import { JSDOM } from "jsdom";
import type { ComponentType } from "react";
import type { ChangeDetail, ChangeRow, DeliverySummary, JourneyEvent, Lander } from "../src/contract.ts";
import plugin from "./plugin.ts";

const dom = new JSDOM("<!doctype html><body></body>", { url: "https://buzz.example/app", pretendToBeVisual: true });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, requestAnimationFrame: dom.window.requestAnimationFrame, IS_REACT_ACT_ENVIRONMENT: true });
const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { act } = React;

const AT = new Date().toISOString();
const row = (n: number, more: Partial<ChangeRow> = {}): ChangeRow => ({ changeId: `change${n}`, issueId: `DEV-${n}`, state: "approved", headSha: "a".repeat(40), title: `Title ${n}`, reviewer: null, approvedAt: AT, batchId: null,
  mergeSha: null, mergedAt: null, createdAt: AT, updatedAt: AT, returns: 0, lastReturn: null, url: null, ...more });
const lander = (more: Partial<Lander>): Lander => ({ id: "landing-queue", state: "idle", phase: null, startedAt: null, heartbeatAt: null, landedThisTurn: null, detail: null, ...more });
const ok = { status: "ok", observedAt: AT } as const;
const summary = (cursor: string, queue: Partial<DeliverySummary["queue"]> = {}): DeliverySummary => ({ version: 1, repo: "r", generatedAt: AT, cursor, sources: { ledger: ok, queueControl: ok, lander: ok, deploys: ok }, commits: [], deploys: [],
  counts: { working: 0, review: 0, changes: 0, approved: 0, batched: 0, landed: 0 },
  queue: { paused: false, pauseReason: null, pausedBy: null, controlUpdatedAt: null, lock: null, landers: [], batches: [], waiting: [], waitingTotal: 0, ...queue } });

type Request = Readonly<{ op: string; id?: string; before?: string; state?: string }>;
let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => { await cleanup?.(); cleanup = undefined; });

const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 40)); });
async function open(params: object, answer: (request: Request) => unknown) {
  let page: ComponentType<{ navigation: object }> | undefined;
  const requests: Request[] = [];
  const host = { runCommand: async (_: string, input: string) => { const request = JSON.parse(input) as Request; requests.push(request); return JSON.stringify({ ok: true, data: await answer(request) }); } };
  const services: object = { react: React, host, effect: (run: () => () => void) => run(), pages: { register: (made: { component: ComponentType<{ navigation: object }> }) => { page = made.component; } } };
  plugin.apply(services as Context);
  assert.ok(page);
  const container = document.body.appendChild(document.createElement("div")), root = createRoot(container), Page = page;
  const draw = (target: object) => act(async () => { root.render(React.createElement(Page, { navigation: { target: { kind: "plugin", route: { params: target } } } })); });
  await draw(params);
  await settle();
  cleanup = async () => { await act(async () => root.unmount()); container.remove(); };
  const button = (name: RegExp) => [...container.querySelectorAll<HTMLElement>("button, a")].find((each) => name.test(each.textContent ?? ""));
  const press = async (name: RegExp) => { const found = button(name); assert.ok(found, String(name)); found.focus(); await act(async () => found.click()); await settle(); };
  return { container, requests, draw, button, press, text: () => container.textContent ?? "" };
}

test("paging stays complete and current when changes move between reads", async () => {
  let all = Array.from({ length: 70 }, (_, i) => row(i + 1)), cursor = "a";
  const page = await open({ view: "changes" }, (request) => {
    if (request.op === "summary") return summary(cursor);
    const from = request.before ? all.findIndex((each) => each.changeId === request.before) + 1 : 0, changes = all.slice(from, from + 50);
    return { version: 1, repo: "r", changes, nextBefore: from + 50 < all.length ? changes[49].changeId : null };
  });
  const titles = () => [...page.container.querySelectorAll(".el-delivery-open")].map((each) => each.textContent);
  assert.equal(titles().length, 50);
  await page.press(/^Load more/);
  assert.equal(titles().length, 70);
  assert.equal(document.activeElement?.textContent, "Title 51", "the button is gone, so the first new row has focus");
  all = [row(99), ...all.filter((each) => each.changeId !== "change5")];
  cursor = "b";
  await page.press(/^Refresh/);
  assert.deepEqual(titles(), all.map((each) => each.title), "one arrived, one left, none lost or repeated");
});

test("a landed change claims an approval and a batch only from their records", async () => {
  const landed = row(1, { state: "landed", approvedAt: null, mergedAt: AT, mergeSha: "b".repeat(40) });
  const event = (sequence: number, kind: JourneyEvent["kind"], verdict: string | null = null): JourneyEvent => ({ sequence, at: AT, kind, verdict, actor: "a", headSha: null, reviewer: null, batchId: kind === "batched" || kind === "ejected" ? "b1" : null, mergeSha: null, reason: null, url: null });
  const detail = (change: ChangeRow, events: JourneyEvent[]): ChangeDetail => ({ version: 1, repo: "r", change, events, siblings: [], deploy: null });
  const stages = async (change: ChangeRow, events: JourneyEvent[] = []) => {
    const page = await open({ change: change.changeId }, (request) => request.op === "summary" ? summary("a") : detail(change, events));
    const text = [...page.container.querySelectorAll("ol[aria-label=Stages] li")].map((each) => each.textContent).join(" | ");
    await cleanup?.();
    cleanup = undefined;
    return text;
  };
  assert.match(await stages(landed), /No approval recorded.*No batch recorded.*On main.*No deploy recorded/);
  const undone = [event(1, "created"), event(2, "reviewed", "approve"), event(3, "batched"), event(4, "ejected"), event(5, "amended"), event(6, "reviewed", "request_changes"), event(7, "merged")];
  assert.match(await stages(landed, undone), /No approval recorded.*No batch recorded/, "what was undone proves nothing");
  assert.match(await stages(landed, [event(1, "created"), event(2, "reviewed", "approve"), event(3, "restacked"), event(4, "batched"), event(5, "merged")]), /ReviewedApproved.*BatchedDone/);
  assert.match(await stages({ ...landed, approvedAt: AT, batchId: "b1" }), /ReviewedApproved.*BatchedDone.*On main/);
});

test("the queue says how old a running lander's word is, and why the last turn refused", async () => {
  const beat = new Date(Date.now() - 6 * 3_600_000).toISOString();
  const page = await open({ view: "queue" }, () => summary("a", { landers: [lander({ state: "running", heartbeatAt: beat, detail: "refused: main is red" })] }));
  assert.match(page.text(), /Landing is running, last heard from 6h ago/);
  assert.match(page.text(), /Last finished turn: refused: main is red/);
});

test("every headline about a running turn carries its age", async () => {
  const running = lander({ state: "running", heartbeatAt: new Date(Date.now() - 6 * 3_600_000).toISOString() });
  let page = await open({ view: "queue" }, () => summary("a", { paused: true, landers: [running] }));
  assert.match(page.text(), /Landing is paused, and a turn that had started is still running, last heard from 6h ago/);
  await cleanup?.();
  page = await open({ view: "queue" }, () => summary("a", { landers: [running, lander({ id: "second", state: "failed" })] }));
  assert.match(page.text(), /Landing is running, last heard from 6h ago, but one lander failed/);
});

test("the queue's link to every waiting change opens them, whatever filter was used before", async () => {
  const page = await open({ view: "changes" }, (request) => request.op === "summary" ? summary("a", { waiting: [row(1)], waitingTotal: 60 }) : { version: 1, repo: "r", changes: [row(1)], nextBefore: null });
  await page.press(/^Landed/);
  await page.press(/^Queue/);
  await page.press(/^See all in Changes/);
  assert.equal(page.requests.filter((request) => request.op === "changes").at(-1)?.state, "approved");
});

test("a change takes focus when it opens, and Back returns it to the row or, after a link, to the view", async () => {
  const answer = (request: Request) => request.op === "summary" ? summary("a", { waiting: [row(1)], waitingTotal: 1 }) : { version: 1, repo: "r", change: row(1), events: [], siblings: [], deploy: null };
  const page = await open({ view: "queue" }, answer);
  await page.press(/^Title 1/);
  assert.equal(document.activeElement?.tagName, "H2");
  await page.press(/^Back/);
  assert.equal(document.activeElement?.textContent, "Title 1");
  await page.draw({ change: "change1" });
  await settle();
  await page.press(/^Back/);
  assert.equal(document.activeElement?.getAttribute("aria-current"), "page");
});
