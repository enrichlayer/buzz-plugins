// Status reports are off by default (status-channel.ts statusChannelReporting). EL Hub posts nothing in
// #el-hub-status and tells nobody to join it; it still clears its own refused reports from Buzz's outbox. This file
// never turns reporting on (the other reporter tests do, to keep covering that code).
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { CATALOG, STATUS_D, STATUS_KIND, apply, statusChannelReporting } from "../plugin.js";
import { announced, fakeReact, find, mount, statefulReact, text, withStatusChannel } from "./test-helpers.mjs";

const pk = (n) => n.toString(16).padStart(64, "0");
const NOW = Date.parse("2026-12-17T03:00:00Z");

test("reporting is off unless something turns it on", () => {
  assert.equal(statusChannelReporting(), false);
});

test("a member of #el-hub-status posts nothing, at start, on a change or hours later; refused reports are still cleared", async (t) => {
  t.after(() => { mock.timers.reset(); delete globalThis.localStorage; });
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: NOW });
  const store = announced();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const sent = [];
  const dismissed = [];
  let items = [
    { event: { id: "a", kind: STATUS_KIND, tags: [["d", STATUS_D]] }, delivery: "failed", error: "Status rejected" },
    { event: { id: "b", kind: STATUS_KIND, tags: [["d", "enrichlayer.hub/not-people"]] }, delivery: "failed", error: "Status rejected" },
    { event: { id: "c", kind: 9, tags: [["h", "x"]], content: "hello" }, delivery: "failed" },
  ];
  const outbox = {
    supports: () => true, subscribe: () => () => {}, snapshot: () => items,
    send(input) { sent.push(input); return pk(sent.length); },
    async dismiss(id) { dismissed.push(id); items = items.filter((item) => item.event.id !== id); },
  };
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const session = withStatusChannel({ viewer: pk(1), relayAuthor: "f".repeat(64), outbox, read: async () => [] });
  const subs = [];
  const cleanups = [];
  const services = {
    pluginInstaller: { getInstallationStatus: (id) => statuses[id] ?? "absent", subscribeInstallationStatus: (_id, fn) => { subs.push(fn); return () => {}; } },
    relay: { snapshot: () => ({ status: "ready", session }), subscribe: () => () => {} },
  };
  const React = { createElement: () => null, useState: (v) => [v, () => {}], useEffect: () => {}, useSyncExternalStore: (_s, g) => g() };
  apply({ react: React, reflect: { get: (n) => services[n] }, pages: { register: () => {} }, effect: (fn) => { cleanups.push(fn()); } });
  const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  mock.timers.tick(3000);
  await settle();
  statuses["enrichlayer.deck"] = "absent";
  for (const fn of subs) fn();
  for (let i = 0; i < 30; i++) { mock.timers.tick(60 * 60 * 1000); await settle(); }
  assert.deepEqual(sent, [], "nothing is posted");
  assert.deepEqual(dismissed.slice(0, 2).sort(), ["a", "b"], "EL Hub's own refused reports leave the outbox");
  assert.ok(!dismissed.includes("c"), "a person's own failed message stays");
  cleanups.forEach((c) => c?.());
});

test("Team status tells nobody to join the channel", async () => {
  const sr = statefulReact();
  const m = mount({
    statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), react: sr.react,
    session: { readRemote: async () => [], channels: { list: () => ({ status: "ready", channels: [] }), subscribeList: () => () => {} } },
  });
  const main = m.pages.find((p) => p.id === "main");
  const view = () => sr.render(fakeReact.createElement(main.component, {}));
  try {
    view();
    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(find(view(), (n) => n.props?.["data-el-status-channel"] !== undefined).map(text), []);
  } finally {
    sr.stop();
    m.stop();
  }
});
