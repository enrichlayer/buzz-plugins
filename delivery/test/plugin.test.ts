// Delivery: the built plugin.js registers one page, reads through its one helper command and keeps the last answer
// when a read fails.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach, beforeEach } from "node:test";
import type { Context } from "@buzz/author";
import { JSDOM } from "jsdom";
import plugin from "./plugin.ts";

const { age, createSummaryStore, dayLabel, deployReport, duration, issueAddress, pageAddress, readChanges, returnReason } = plugin;

type Registered = Readonly<{ id: string; title: string; primary?: boolean; route: { validate(params: unknown): boolean } }>;
const host = (services: object): Context => services as Context;

beforeEach(() => { globalThis.document = new JSDOM("").window.document; });
afterEach(() => { Reflect.deleteProperty(globalThis, "document"); });

test("registers one page and accepts only links it can open", () => {
  assert.deepEqual(plugin.inject, ["react", "pages", "host"]);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
  const pages: Registered[] = [];
  let sheets = () => {};
  plugin.apply(host({ effect: (run: () => () => void) => { sheets = run(); }, react: { createElement: () => null }, host: { runCommand: async () => null }, pages: { register: (page: Registered) => pages.push(page) } }));
  assert.deepEqual(pages.map((page) => [page.id, page.title, page.primary]), [["main", "Delivery", true]]);
  assert.equal(document.head.querySelectorAll("style").length, 1);
  sheets();
  assert.equal(document.head.querySelectorAll("style").length, 0, "leaves nothing behind when it unloads");
  const { validate } = pages[0].route;
  assert.deepEqual([{ view: "queue" }, { change: "abc" }, { view: "land" }, { change: "" }, null].map(validate), [true, true, false, false, false]);
});

test("sends the last position, keeps data on no news and on failure, and recovers", async () => {
  const replies = [{ ok: true, data: { version: 1, cursor: "a" } }, { ok: true, notModified: true }, { ok: false, error: "signin" }, { ok: true, data: { version: 1, cursor: "b" } }];
  const sent: unknown[] = [];
  let clock = 0;
  const store = createSummaryStore({ runCommand: async (id, input) => { sent.push([id, JSON.parse(input ?? "")]); return JSON.stringify(replies.shift()); } }, () => ++clock);
  await store.refresh();
  await store.refresh();
  assert.equal(store.snapshot().checkedAt, 2);
  await store.refresh();
  assert.match(store.snapshot().error ?? "", /sign-in has expired/);
  assert.equal(store.snapshot().data?.cursor, "a");
  assert.equal(store.snapshot().checkedAt, 2, "a failed read is not a check");
  await store.refresh();
  assert.deepEqual([store.snapshot().error, store.snapshot().data?.cursor], [null, "b"]);
  const asks = [{ op: "summary" }, { op: "summary", cursor: "a" }, { op: "summary", cursor: "a" }, { op: "summary" }];
  assert.deepEqual(sent, asks.map((ask) => ["delivery", ask]), "asks for everything after a failure, in case the position was refused");
});

test("no answer and an unreadable answer say what is wrong", async () => {
  // Buzz answers null for a program that is missing, fails or runs too long.
  await assert.rejects(readChanges({ runCommand: async () => null }, {}), /helper didn't answer/);
  await assert.rejects(readChanges({ runCommand: () => Promise.reject(new Error("closed")) }, {}), /helper didn't answer/);
  await assert.rejects(readChanges({ runCommand: async () => "<html>" }, {}), /couldn't read the delivery data/);
});

test("Buzz passes the helper its request only when the manifest allows input", () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as { host: { commands: { id: string; maxInputBytes?: number }[] } };
  assert.deepEqual(manifest.host.commands.map((command) => [command.id, command.maxInputBytes]), [["delivery", 8192]]);
});

test("asks again every ten seconds, one read at a time, only while someone can see the page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let asked = 0, hidden = false, answer = () => {};
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => hidden ? "hidden" : "visible" });
  const store = createSummaryStore({ runCommand: () => { asked += 1; return new Promise((done) => { answer = () => done(JSON.stringify({ ok: true, notModified: true })); }); } });
  const flush = async () => { answer(); for (let i = 0; i < 5; i += 1) await Promise.resolve(); };
  const seen = (value: boolean) => { hidden = !value; document.dispatchEvent(new (document.defaultView as Window & typeof globalThis).Event("visibilitychange")); };
  const stop = store.subscribe(() => {});
  assert.equal(asked, 1);
  void store.refresh();
  assert.equal(asked, 1, "one at a time");
  await flush();
  t.mock.timers.tick(10_000);
  assert.equal(asked, 2);
  await flush();
  seen(false);
  t.mock.timers.tick(60_000);
  assert.equal(asked, 2, "hidden: no reads");
  seen(true);
  assert.equal(asked, 3, "visible again: reads at once");
  await flush();
  stop();
  t.mock.timers.tick(60_000);
  seen(true);
  assert.equal(asked, 3, "nobody is looking: no timer or listener is left");
});

test("times and return reasons read plainly", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  assert.deepEqual(["2026-12-25T11:59:40Z", "2026-12-25T11:15:00Z", "2026-12-24T12:00:00Z", null, "nope"].map((at) => age(at, now)), ["now", "45m", "1d", "unknown", "unknown"]);
  assert.equal(duration("2026-12-25T12:00:00Z", "2026-12-25T13:05:00Z"), "1h 5m");
  assert.equal(dayLabel(new Date(now).toISOString(), now), "Today");
  const prefix = "released by the publisher for the next run: ";
  assert.deepEqual(returnReason(`${prefix}the full checks failed on the batch: test shard 37: failing: x`), { summary: "Checks failed on the batch", detail: "test shard 37: failing: x" });
  assert.equal(returnReason(`${prefix}main moved to abc before the push`).summary, "Main moved before the push");
  const author = "returned to its author by the publisher: ";
  assert.equal(returnReason(`${author}its issue already landed as change a at b`).summary, "Its issue already landed in another change");
  assert.equal(returnReason(`${author}it conflicts with main at abc: it does not apply`).summary, "Conflicts with main");
  assert.equal(returnReason("Held by the owner").summary, "Held by the owner");
  assert.equal(returnReason("").summary, "No reason recorded");
});

test("a view and a change have addresses the page's own route accepts", () => {
  const route = (address: string) => Object.fromEntries([...new URL(address).searchParams].filter(([key]) => key.startsWith("route.")).map(([key, value]) => [key.slice(6), value]));
  assert.match(pageAddress({ view: "queue" }), /^buzz:\/\/plugin\?id=enrichlayer\.delivery&page=main&/);
  assert.deepEqual([route(pageAddress({ view: "queue" })), route(pageAddress({ change: "kk ab" }))], [{ view: "queue" }, { change: "kk ab" }]);
  assert.equal(issueAddress("DEV-1"), "https://linear.app/verticalint/issue/DEV-1/");
});

test("a failed deploy leads with the parts that failed, and says how each release bundle went", () => {
  const head = "changes since 5ec7a40d68ef: 511 path(s)\nworker qa-inbox-worker: deployed", bundles = "managed-cli-release-bundle darwin-arm64: published\nmanaged-cli-release-bundle linux-x64: failed (exit 1)";
  const worker = (name: string) => `temporal-worker ${name}: failed (missing-credentials) missing VAULT_TOKEN`;
  assert.deepEqual(deployReport([head, bundles, worker("a"), worker("b"), worker("c")].join("\n")), {
    reason: "4 parts failed: release bundle linux-x64, a, b and 1 more",
    bundles: "Release bundles: darwin-arm64 published, linux-x64 failed (exit 1)",
  });
  assert.deepEqual(deployReport(`${head}\n${worker("a")}`), { reason: worker("a"), bundles: null });
  assert.equal(deployReport("the runner did not report within the claim lifetime").reason, "the runner did not report within the claim lifetime");
  assert.equal(deployReport(`${head}\nmanaged-cli-release-bundle: not planned for this landing`).bundles, null);
});
