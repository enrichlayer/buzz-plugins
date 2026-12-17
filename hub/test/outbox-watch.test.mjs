// Outbox watch (outbox-watch.ts): the sweep, the record of refusals and the warnings, against the built plugin.js
// with a fake outbox and mock timers.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  BUZZ_MAX_PENDING, CATALOG, OUTBOX_REFUSALS_KEY, OUTBOX_REFUSALS_MAX, OUTBOX_SWEEP_DEBOUNCE_MS, OUTBOX_SWEEP_MS, OUTBOX_WARN_AT, HIDDEN_SEND_KIND as STATUS_KIND, OLD_STATUS_HEADER,
  TRACK_KEY, apply, clearStrandedSends, oldStatusChannelIds, outboxFullText, outboxTotals, outboxWatchLines, readRefusals, recordRefusals, refusalsIn,
} from "../plugin.js";
import { announced, fakeReact, find, mount, render, statefulReact, text } from "./test-helpers.mjs";

/** The d tag of the kind 30315 reports EL Hub 2.1 and earlier sent, which Buzz 1.0.16 and later refuse. */
const STATUS_D = "enrichlayer.hub/status";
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

/**
 * apply() with this outbox, mock timers, a Map storage and Buzz's notifications; `track` sets the release role. Options
 * replace a piece: `session` (the whole relay session, undefined for none), `submit`, `storage`, `navigator`.
 */
function start(t, outbox, { track, store = announced(), session = { viewer, relayAuthor, outbox, read: async () => [] }, submit, storage, navigator: nav, services: extra = {} } = {}) {
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  if (track) store.set(TRACK_KEY, track);
  globalThis.localStorage = storage ?? { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const savedNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  if (nav) Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true, writable: true });
  const notes = [];
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: () => "installed", subscribeInstallationStatus: () => () => {} },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
    notifications: { register: () => ({ submit: submit ?? (async (n) => { notes.push(n); return true; }) }) },
    ...extra,
  };
  const pages = [];
  apply({ react: fakeReact, reflect: { get: (n) => services[n] }, pages: { register: (p) => pages.push(p) }, effect: (fn) => { cleanups.push(fn()); } });
  t.after(() => {
    cleanups.forEach((c) => c?.());
    mock.timers.reset();
    delete globalThis.localStorage;
    if (nav && savedNav) Object.defineProperty(globalThis, "navigator", savedNav);
  });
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
    // Entries the watch cannot classify are never dismissed: a delivery state Buzz may add later, a refused flag
    // without a settled state, tags that are not a list, an event without an id or kind, no event, not an object.
    status("j", STATUS_D, "parked", { error: "x" }),
    status("k", STATUS_D, "sending", { refused: true }),
    { event: { id: "l", kind: STATUS_KIND, tags: "d=enrichlayer.hub/status" }, delivery: "failed" },
    { event: { id: "m", kind: STATUS_KIND, tags: [{ 0: "d", 1: STATUS_D }] }, delivery: "failed" },
    { event: { kind: STATUS_KIND, tags: [["d", STATUS_D]] }, delivery: "failed" },
    { event: { id: "", kind: STATUS_KIND, tags: [["d", STATUS_D]] }, delivery: "failed" },
    { event: { id: "n", kind: "30315", tags: [["d", STATUS_D]] }, delivery: "failed" },
    { delivery: "failed" },
    null, "x", 7,
    status("o", STATUS_D, undefined),
  ];
  const outbox = fakeOutbox(items);
  assert.equal(clearStrandedSends(outbox), 3);
  assert.deepEqual(outbox.dismissed, ["a", "b", "c"]);
  assert.equal(clearStrandedSends({ snapshot: () => { throw new Error("x"); }, dismiss: async () => {} }), 0, "a snapshot that throws");
  assert.equal(clearStrandedSends({ snapshot: () => items }), 0, "a Buzz without dismiss");
  assert.equal(clearStrandedSends(undefined), 0, "no outbox");
  assert.equal(clearStrandedSends({ dismiss: () => { throw new Error("x"); }, snapshot: () => items }), 0, "a dismiss that throws");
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

// ---- Machines we cannot see: every Buzz shape, every missing piece, Ubuntu ----

/** Collects unhandled rejections during a test: a dismissal or notification that rejects must be caught. */
function rejections(t) {
  const seen = [];
  const on = (reason) => seen.push(reason);
  process.on("unhandledRejection", on);
  t.after(() => process.off("unhandledRejection", on));
  return seen;
}

/**
 * An outbox entry as Buzz builds it (outbox.ts OutgoingEvent, frozen). From 1.0.12 to 1.0.19-preview.1: event, signed,
 * recovery, acknowledged, guarded, held, delivery, error, refused. From 1.0.19-preview.2 (to 1.0.20-preview.10): the
 * same and `waits`.
 */
const BUZZ_SHAPES = {
  "1.0.12 to 1.0.19-preview.1": (event, delivery, extra = {}) => Object.freeze({ event: Object.freeze({ pubkey: viewer, created_at: NOW / 1000, content: "{}", ...event }), signed: undefined, recovery: undefined, guarded: false, delivery, error: undefined, refused: undefined, ...extra }),
  "1.0.19-preview.2 to 1.0.20-preview.10": (event, delivery, extra = {}) => Object.freeze({ event: Object.freeze({ pubkey: viewer, created_at: NOW / 1000, content: "{}", ...event }), signed: undefined, recovery: undefined, guarded: false, waits: undefined, delivery, error: undefined, refused: undefined, ...extra }),
};

for (const [range, entry] of Object.entries(BUZZ_SHAPES)) {
  test(`Buzz ${range}: the watch dismisses only our settled sends and records the refusal`, async (t) => {
    const seen = rejections(t);
    const outbox = fakeOutbox([
      entry({ id: "a", kind: STATUS_KIND, tags: [["d", STATUS_D]] }, "failed", { error: "Status rejected", refused: true }),
      entry({ id: "b", kind: STATUS_KIND, tags: [["d", "enrichlayer.enrich/lookup:x"]] }, "unknown"),
      entry({ id: "c", kind: STATUS_KIND, tags: [["d", STATUS_D]] }, "sending"),
      entry({ id: "d", kind: 9, tags: [["h", "c".repeat(64)]], content: "hi" }, "failed", { error: "Message rejected" }),
      entry({ id: "e", kind: STATUS_KIND, tags: [["d", "general"]] }, "failed"),
    ]);
    const { store, notes } = start(t, outbox);
    await settle();
    assert.deepEqual(outbox.dismissed, ["a", "b"]);
    assert.deepEqual(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).map((r) => [r.id, r.delivery, r.error]), [["a", "refused", "Status rejected"]]);
    assert.deepEqual(notes, []);
    assert.deepEqual(seen, []);
  });
}

test("no outbox, no session, a relay that throws, a snapshot that is not a list: quiet and harmless", async (t) => {
  const seen = rejections(t);
  const cases = [
    { session: undefined },
    { session: { viewer, relayAuthor } },
    { session: { viewer, relayAuthor, get outbox() { throw new Error("gone"); } } },
    { session: { viewer, relayAuthor, outbox: "outbox" } },
    { services: { relay: { snapshot: () => { throw new Error("no relay"); }, subscribe: () => { throw new Error("no"); } } } },
    { services: { relay: undefined } },
    ...[null, undefined, {}, "x", 3, { length: 2, 0: {}, 1: {} }].map((value) => ({ outbox: { snapshot: () => value, subscribe: () => undefined, dismiss: async () => { throw new Error("must not be asked"); } } })),
    { outbox: { snapshot: "not a function", subscribe: "nor this", dismiss: "nor this" } },
  ];
  for (const [i, c] of cases.entries()) {
    await t.test(`case ${i}`, async (st) => {
      const notes = [];
      const { pages } = start(st, c.outbox, { ...("session" in c ? { session: c.session } : {}), services: c.services ?? {}, submit: async (n) => { notes.push(n); return true; } });
      await settle();
      for (let j = 0; j < 3; j++) { mock.timers.tick(OUTBOX_SWEEP_MS); await settle(); }
      assert.deepEqual(notes, [], "no notification");
      // The page itself reads the relay elsewhere (the setup report); with a working relay the notice stays away.
      if (c.services) return;
      const main = pages.find((p) => p.id === "main");
      assert.equal(find(render(fakeReact.createElement(main.component, {})), (n) => n.props?.["data-el-section"] === "outbox").length, 0, "no notice");
    });
  }
  assert.deepEqual(seen, []);
});

test("an outbox without dismiss, or whose dismiss rejects, throws or returns no promise: nothing breaks and nothing is asked twice", async (t) => {
  const seen = rejections(t);
  const ours = () => [status("a", STATUS_D, "failed", { error: "Status rejected" }), status("b", "enrichlayer.enrich/lookups", "unknown")];
  // Without dismiss: the record still keeps the refusal, nothing is removed.
  await t.test("without dismiss", async (st) => {
    const bare = { items: ours(), snapshot() { return this.items; }, subscribe: () => () => {} };
    const { store } = start(st, bare);
    await settle();
    assert.equal(bare.items.length, 2);
    assert.equal(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).length, 1, "the refusal is still recorded");
  });
  const dismissals = { rejects: async () => { throw new Error("refused"); }, throws: () => { throw new Error("sync"); }, "returns nothing": () => undefined, "returns a number": () => 42 };
  for (const [name, dismiss] of Object.entries(dismissals)) {
    await t.test(`dismiss ${name}`, async (st) => {
      const calls = [];
      let listener;
      const outbox = { items: ours(), snapshot() { return this.items; }, subscribe: (fn) => { listener = fn; }, dismiss: (id) => { calls.push(id); return dismiss(id); } };
      start(st, outbox);
      await settle();
      // Buzz notifies a change for every refused dismissal; the watch neither loops nor asks again.
      for (let i = 0; i < 5; i++) { listener?.(); mock.timers.tick(OUTBOX_SWEEP_DEBOUNCE_MS); await settle(); }
      mock.timers.tick(OUTBOX_SWEEP_MS);
      await settle();
      assert.deepEqual(calls, ["a", "b"], "each entry asked once in this window");
    });
  }
  assert.deepEqual(seen, []);
});

test("notifications that are missing, refused or throwing, and storage that refuses writes: still at most once a day", async (t) => {
  const seen = rejections(t);
  const many = () => Array.from({ length: OUTBOX_WARN_AT }, (_, i) => chat(`m${i}`, "failed"));
  await t.test("no notifications service: the page notice still shows", async (st) => {
    const { pages } = start(st, fakeOutbox(many()), { services: { notifications: undefined } });
    await settle();
    const main = pages.find((p) => p.id === "main");
    assert.equal(find(render(fakeReact.createElement(main.component, {})), (n) => n.props?.["data-el-section"] === "outbox").length, 1);
  });
  const submits = { "refused": async () => false, "rejecting": async () => { throw new Error("no"); }, "throwing": () => { throw new Error("sync"); } };
  for (const [name, submit] of Object.entries(submits)) {
    await t.test(`a ${name} notification with storage that refuses everything`, async (st) => {
      let calls = 0;
      const outbox = fakeOutbox(many());
      const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => {} };
      start(st, outbox, { submit: (n) => { calls++; return submit(n); }, storage: blocked });
      await settle();
      for (let i = 0; i < 8; i++) { outbox.change([...outbox.items]); mock.timers.tick(OUTBOX_SWEEP_MS); await settle(); }
      assert.equal(calls, 1, "tried once that day, whatever came back");
    });
  }
  assert.deepEqual(seen, []);
});

test("Ubuntu, no updater and no release role chosen: the same sweep, record and warning, and no Bleeding edge notification", async (t) => {
  const seen = rejections(t);
  const ubuntu = { userAgent: "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101", platform: "Linux x86_64" };
  for (const track of [undefined, "nightly"]) {
    await t.test(`track ${track}`, async (st) => {
      const foreign = Array.from({ length: OUTBOX_WARN_AT }, (_, i) => chat(`m${i}`, "failed"));
      const outbox = fakeOutbox([...foreign, status("a", "enrichlayer.enrich/lookups", "failed", { error: "Status rejected" })]);
      const { notes, store } = start(st, outbox, { navigator: ubuntu, track, services: { host: undefined } });
      await settle();
      assert.deepEqual(outbox.dismissed, ["a"]);
      assert.equal(readRefusals(store.get(OUTBOX_REFUSALS_KEY), SCOPE).length, 1);
      assert.deepEqual(notes.map((n) => n.body), [outboxFullText(OUTBOX_WARN_AT)], "the half-full warning only, no refusal notification");
    });
  }
  assert.deepEqual(seen, []);
});

test("half full counts every outstanding entry, not only ours, and dismisses only ours", async (t) => {
  const foreign = Array.from({ length: 130 }, (_, i) => (i % 2 ? chat(`m${i}`, "failed") : { event: { id: `x${i}`, kind: 1, tags: [] }, delivery: "sending" }));
  const ours = [status("a", STATUS_D, "failed"), status("b", "enrichlayer.enrich/lookups", "unknown")];
  const outbox = fakeOutbox([...foreign, ...ours]);
  const { notes, pages } = start(t, outbox);
  await settle();
  assert.deepEqual(outbox.dismissed, ["a", "b"]);
  assert.equal(outbox.items.length, 130);
  assert.deepEqual(notes.map((n) => n.body), [outboxFullText(130)]);
  const main = pages.find((p) => p.id === "main");
  assert.match(text(find(render(fakeReact.createElement(main.component, {})), (n) => n.props?.["data-el-section"] === "outbox")), /Buzz is holding 130 unsent items/);
  assert.deepEqual(outboxTotals(outbox.items), { outstanding: 130, byState: { sending: 65, failed: 65 } });
});

test("old EL Hub status messages: dismissed once settled, only in #el-hub-status and replying to nothing; anything else stays", async (t) => {
  const STATUS_CHANNEL = "5".repeat(64);
  const OTHER = "6".repeat(64);
  const report = `${OLD_STATUS_HEADER} up to date · EL Hub 2.2.1\n\n\`\`\`json\n{}\n\`\`\``;
  const outbox = fakeOutbox([
    chat("a", "failed", [["h", STATUS_CHANNEL]], report),
    chat("b", "unknown", [["h", STATUS_CHANNEL]], report),
    chat("c", "sending", [["h", STATUS_CHANNEL]], report),
    chat("d", "failed", [["h", OTHER]], report),
    chat("e", "failed", [["h", STATUS_CHANNEL], ["e", "9".repeat(64), "", "reply"]], report),
    chat("f", "failed", [["h", STATUS_CHANNEL]], "my own words in the status channel"),
    chat("g", "parked", [["h", STATUS_CHANNEL]], report),
  ]);
  const channels = { list: () => ({ status: "ready", channels: [{ id: STATUS_CHANNEL, name: "el-hub-status" }, { id: OTHER, name: "general" }, null, "x"] }) };
  start(t, outbox, { session: { viewer, relayAuthor, outbox, channels, read: async () => [] } });
  await settle();
  assert.deepEqual(outbox.dismissed, ["a", "b"]);
  // Without a readable channel list no message is dismissed.
  for (const broken of [undefined, { list: () => { throw new Error("no"); } }, { list: () => ({ channels: "x" }) }]) {
    const other = fakeOutbox([chat("a", "failed", [["h", STATUS_CHANNEL]], report)]);
    assert.equal(clearStrandedSends(other, oldStatusChannelIds({ channels: broken })), 0);
  }
});
