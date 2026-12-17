// Outbox watch (outbox-watch.ts): the sweep, the record of refusals and the warnings, against the built plugin.js
// with a fake outbox and mock timers.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  BUZZ_MAX_PENDING, CATALOG, OUTBOX_REFUSALS_KEY, OUTBOX_REFUSALS_MAX, OUTBOX_SWEEP_DEBOUNCE_MS, OUTBOX_SWEEP_MS, OUTBOX_WARN_AT, STATUS_D, STATUS_KIND,
  TRACK_KEY, apply, clearHiddenSends, outboxWatchLines, readRefusals, recordRefusals, refusalsIn,
} from "../plugin.js";
import { announced, fakeReact, find, mount, render, statefulReact, text } from "./test-helpers.mjs";

const NOW = Date.parse("2026-12-17T03:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const viewer = "1".padStart(64, "0");
const relayAuthor = "f".repeat(64);
const SCOPE = `${relayAuthor}:${viewer}`;
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/** An outbox entry: a kind 30315 with d tag `d`, or any event. */
const status = (id, d, delivery, extra = {}) => ({ event: { id, kind: STATUS_KIND, tags: [["d", d]], content: "{}" }, delivery, ...extra });
const chat = (id, delivery, tags = [["h", "c".repeat(64)]], content = "hello") => ({ event: { id, kind: 9, tags, content }, delivery });

/** A fake Buzz outbox over `items`: dismiss removes an entry, subscribe's listeners run on change(). */
function fakeOutbox(items) {
  const o = {
    items, dismissed: [], listeners: new Set(),
    supports: () => true, send: () => "",
    snapshot: () => o.items,
    subscribe(fn) { o.listeners.add(fn); return () => o.listeners.delete(fn); },
    async dismiss(id) { o.dismissed.push(id); o.items = o.items.filter((item) => item.event.id !== id); },
    change(next) { o.items = next; for (const fn of o.listeners) fn(); },
  };
  return o;
}

/** apply() with this outbox, mock timers, a Map storage and Buzz's notifications; `track` sets the release role. */
function start(t, outbox, { track, store = announced() } = {}) {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  if (track) store.set(TRACK_KEY, track);
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const notes = [];
  const session = { viewer, relayAuthor, outbox, read: async () => [] };
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
    notifications: { register: () => ({ submit: async (n) => { notes.push(n); return true; } }) },
  };
  const pages = [];
  apply({ react: fakeReact, reflect: { get: (n) => services[n] }, pages: { register: (p) => pages.push(p) }, effect: (fn) => { cleanups.push(fn()); } });
  t.after(() => { cleanups.forEach((c) => c?.()); mock.timers.reset(); delete globalThis.localStorage; });
  return { notes, store, pages };
}

test("the sweep dismisses only our settled kind 30315 sends; a person's failed message, a send in flight and a foreign status stay", () => {
  const items = [
    status("a", STATUS_D, "failed", { refused: true, error: "Status rejected" }),
    status("b", "enrichlayer.enrich/lookups", "unknown"),
    status("c", "enrichlayer.hub/not-people", "failed", { error: "Status rejected" }),
    status("d", STATUS_D, "sending"),
    status("e", "general", "failed", { error: "x" }),
    chat("f", "failed"),
    chat("g", "failed", [["h", "c".repeat(64)], ["e", "9".repeat(64), "", "review"]]),
    { event: { id: "h", kind: 30078, tags: [["d", "enrichlayer.hub/other"]] }, delivery: "failed" },
    status("i", "elsewhere.enrichlayer.x", "failed"),
  ];
  const outbox = fakeOutbox(items);
  assert.equal(clearHiddenSends(outbox), 3);
  assert.deepEqual(outbox.dismissed, ["a", "b", "c"]);
  assert.equal(clearHiddenSends({ snapshot: () => { throw new Error("x"); }, dismiss: async () => {} }), 0, "a snapshot that throws");
  assert.equal(clearHiddenSends({ snapshot: () => items }), 0, "a Buzz without dismiss");
  assert.equal(clearHiddenSends(undefined), 0, "no outbox");
  assert.equal(clearHiddenSends({ dismiss: () => { throw new Error("x"); }, snapshot: () => items }), 0, "a dismiss that throws");
});

test("EL Hub sweeps at start and after an outbox change, and again on its slow interval", async (t) => {
  const outbox = fakeOutbox([status("a", STATUS_D, "failed", { error: "Status rejected" }), chat("f", "failed"), status("d", STATUS_D, "sending")]);
  start(t, outbox);
  await settle();
  assert.deepEqual(outbox.dismissed, ["a"], "at start, once Buzz's version is read");
  outbox.change([...outbox.items, status("b", "enrichlayer.enrich/lookups", "failed", { refused: true }), status("x", "general", "failed")]);
  assert.deepEqual(outbox.dismissed, ["a"], "debounced");
  mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS);
  await settle();
  assert.deepEqual(outbox.dismissed, ["a", "b"]);
  outbox.items = [...outbox.items.map((i) => (i.event.id === "d" ? { ...i, delivery: "unknown" } : i))];
  mock.timers.tick(OUTBOX_SWEEP_MS);
  await settle();
  assert.deepEqual(outbox.dismissed, ["a", "b", "d"], "the slow sweep, with no change reported");
  assert.deepEqual(outbox.items.map((i) => i.event.id).sort(), ["f", "x"], "the person's message and the foreign status stay");
});

test("the record keeps our refusals once each, newest first, at most OUTBOX_REFUSALS_MAX, never a message's content", () => {
  const items = [
    status("a", "enrichlayer.enrich/lookup:someone@example.com", "failed", { error: "Status rejected" }),
    status("b", STATUS_D, "unknown"),
    chat("c", "failed", [["h", "c".repeat(64)]], "EL Hub status: up to date · EL Hub 2.3.0"),
    chat("d", "failed", [["h", "c".repeat(64)]], "my own words"),
    status("e", "general", "failed"),
  ];
  const found = refusalsIn(items, NOW, "1.0.19");
  assert.deepEqual(found.map((r) => [r.id, r.plugin, r.ref, r.delivery]), [
    ["a", "enrichlayer.enrich", "enrichlayer.enrich/lookup", "failed"],
    ["c", "enrichlayer.hub", `h ${"c".repeat(64)}`, "failed"],
  ], "unconfirmed sends, a person's message and a foreign status are not ours to record");
  assert.ok(!JSON.stringify(found).includes("EL Hub status:") && !JSON.stringify(found).includes("someone@"), "no content, no lookup key");
  let { text, added } = recordRefusals(null, SCOPE, found, NOW);
  assert.equal(added.length, 2);
  ({ text, added } = recordRefusals(text, SCOPE, found, NOW + 1));
  assert.equal(added.length, 0, "deduplicated by event id");
  assert.equal(readRefusals(text, SCOPE).length, 2);
  assert.deepEqual(readRefusals(text, "other"), [], "kept per community and identity");
  const many = Array.from({ length: OUTBOX_REFUSALS_MAX + 10 }, (_, i) => ({ ...found[0], id: `m${i}` }));
  ({ text } = recordRefusals(text, SCOPE, many, NOW + 2));
  const kept = readRefusals(text, SCOPE);
  assert.equal(kept.length, OUTBOX_REFUSALS_MAX, "capped");
  assert.equal(kept[0].id, `m${OUTBOX_REFUSALS_MAX + 9}`, "newest first");
  const lines = outboxWatchLines(kept, { outstanding: 3, byState: { failed: 2, sending: 1 } });
  assert.equal(lines[0], `Sends Buzz refused: ${OUTBOX_REFUSALS_MAX} (latest 5 below)`);
  assert.equal(lines.length, 7);
  assert.match(lines[1], /enrichlayer\.enrich kind 30315 enrichlayer\.enrich\/lookup: failed, Status rejected \(Buzz 1\.0\.19, EL Hub /);
  assert.equal(lines.at(-1), `Buzz outbox: 3 of ${BUZZ_MAX_PENDING} outstanding (failed 2, sending 1)`);
});

test("the record fills from the running outbox, our failed messages stay, and Diagnostics shows it", async (t) => {
  const own = chat("c", "failed", [["h", "c".repeat(64)], ["e", "9".repeat(64), "", "review"]], "Review requested");
  const outbox = fakeOutbox([status("a", STATUS_D, "failed", { error: "Status rejected" }), own]);
  const { store } = start(t, outbox);
  await settle();
  assert.deepEqual(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).map((r) => [r.id, r.plugin]), [["c", "enrichlayer.review"], ["a", "enrichlayer.hub"]], "newest (last queued) first");
  assert.deepEqual(outbox.dismissed, ["a"], "Reviews' failed message stays for the person to retry");
  mock.timers.tick(OUTBOX_SWEEP_MS);
  assert.equal(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).length, 2, "not recorded twice");
  mock.timers.reset();
  const sr = statefulReact();
  const m = mount({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), react: sr.react, session: { outbox, read: async () => [] } });
  try {
    await settle();
    const main = m.pages.find((p) => p.id === "main");
    const pre = find(sr.render(fakeReact.createElement(main.component, {})), (n) => n.type === "pre").map(text).join("\n");
    assert.match(pre, /Sends Buzz refused: 2 \(latest 2 below\)/);
    assert.match(pre, /Buzz outbox: 1 of 256 outstanding \(failed 1\)/);
  } finally { sr.stop(); m.stop(); }
});

test("half full: a notice on the page and one notification a day", async (t) => {
  const many = Array.from({ length: OUTBOX_WARN_AT }, (_, i) => chat(`m${i}`, "failed"));
  const outbox = fakeOutbox(many);
  const { notes, pages } = start(t, outbox);
  await settle();
  assert.equal(notes.length, 1);
  assert.equal(notes[0].body, `Buzz is holding ${OUTBOX_WARN_AT} unsent items. At 256 it stops sending anything, your messages included. Failed chat messages show Retry in their chat, where you can also remove them. EL Hub clears the ones team plugins sent in the background.`);
  const main = pages.find((p) => p.id === "main");
  const notice = find(render(fakeReact.createElement(main.component, {})), (n) => n.props?.["data-el-section"] === "outbox");
  assert.equal(notice.length, 1, "the notice at the top of the page");
  for (let i = 0; i < 4; i++) { mock.timers.tick(OUTBOX_SWEEP_MS); await settle(); }
  outbox.change([...outbox.items, chat("n", "failed")]);
  mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS);
  await settle();
  assert.equal(notes.length, 1, "not again the same day");
  mock.timers.tick(DAY);
  await settle();
  assert.equal(notes.length, 2, "again a day later");
  outbox.change(many.slice(0, OUTBOX_WARN_AT - 1));
  mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS + DAY);
  await settle();
  assert.equal(notes.length, 2, "below half: no notification");
  assert.equal(find(render(fakeReact.createElement(main.component, {})), (n) => n.props?.["data-el-section"] === "outbox").length, 0, "nor a notice");
});

test("Bleeding edge: one notification per plugin per day for a new refusal, naming the plugin and Buzz's error", async (t) => {
  const outbox = fakeOutbox([status("a", "enrichlayer.enrich/lookups", "failed", { error: "Status rejected" })]);
  const { notes } = start(t, outbox, { track: "bleeding-edge" });
  await settle();
  assert.deepEqual(notes.map((n) => n.body), ["Buzz refused a send from Enrich Layer: Status rejected. You see this on Bleeding edge so it can be fixed before Stable."]);
  outbox.change([status("b", "enrichlayer.enrich/lookups", "failed", { error: "Status rejected" }), status("c", STATUS_D, "failed", { refused: true, error: "blocked" })]);
  mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS);
  await settle();
  assert.equal(notes.length, 2, "Enrich Layer not again today; EL Hub once");
  assert.match(notes[1].body, /^Buzz refused a send from EL Hub: blocked\./);
  mock.timers.tick(DAY);
  outbox.change([status("d", "enrichlayer.enrich/lookups", "failed", { error: "Status rejected" })]);
  mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS);
  await settle();
  assert.equal(notes.length, 3, "a new refusal a day later");
});

test("Stable: a refusal is recorded, never notified", async (t) => {
  const outbox = fakeOutbox([status("a", "enrichlayer.enrich/lookups", "failed", { error: "Status rejected" })]);
  const { notes, store } = start(t, outbox);
  await settle();
  assert.equal(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).length, 1);
  assert.deepEqual(notes, []);
});

test("nothing throws without an outbox or when its snapshot throws", async (t) => {
  start(t, undefined);
  await settle();
  mock.timers.tick(OUTBOX_SWEEP_MS);
  mock.timers.reset();
  const broken = { supports: () => true, send: () => "", subscribe: () => { throw new Error("no"); }, snapshot: () => { throw new Error("no"); }, dismiss: async () => {} };
  start(t, broken);
  await settle();
  mock.timers.tick(OUTBOX_SWEEP_MS);
  await settle();
});
