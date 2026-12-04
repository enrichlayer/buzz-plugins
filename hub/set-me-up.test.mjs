// Set me up: the queue order, progress text and the one-at-a-time runner (stops on cancel).
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { CATALOG, VERSION_KEY_PREFIX, UPDATE_IN_SETTINGS, UPDATE_OPENED, progressText, setupQueue, stepLabel, updateStepOutcome, validateCatalog } from "./plugin.js";
import { announced, fakeReact, find, mapStorage, mount, render, text } from "./test-helpers.mjs";

const rows = validateCatalog(CATALOG);
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

test("queue: required installs in catalog order, then required updates, then removals; never optional plugins", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.review"] = "absent";
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.coding"] = "unknown";
  statuses["enrichlayer.provision"] = "absent"; // required even when its local helper is unavailable
  const details = { "enrichlayer.annotations": { update: "available" }, "enrichlayer.deck": { update: "available" } };
  const steps = setupQueue({ rows, statuses, details, retired: ["el.hub", "enrichlayer.setup", "not.retired"] });
  assert.deepEqual(steps.map((s) => [s.kind, s.id]), [
    ["install", "enrichlayer.linear"], ["install", "enrichlayer.review"],
    ["install", "enrichlayer.provision"], ["update", "enrichlayer.annotations"], ["update", "enrichlayer.deck"],
    ["remove", "el.hub"], ["remove", "enrichlayer.setup"],
  ]);
  assert.equal(steps[0].source.path, "linear");
  assert.deepEqual(setupQueue({ rows, statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), details }).map((s) => s.kind + " " + s.id), ["update enrichlayer.annotations", "update enrichlayer.deck"], "only required updates; no token kept in the step");
  assert.equal("token" in setupQueue({ rows, statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), details })[0], false);
  assert.deepEqual(setupQueue(), []);
});

test("labels and progress", () => {
  assert.equal(stepLabel({ kind: "install", name: "Linear" }), "Install Linear");
  assert.equal(stepLabel({ kind: "remove", name: "Vertical Int Setup" }), "Remove Vertical Int Setup");
  assert.equal(progressText(1, 5), "2 of 5");
  assert.equal(progressText(9, 5), "5 of 5");
});

const candidate = (id, token) => ({ token, id, installedRevision: "1".repeat(64), candidateRevision: "2".repeat(64) });

// A test that fails before m.stop() would leave EL Hub's 5-minute check running and the process would never exit.
const mounted = [];
afterEach(() => { for (const m of mounted.splice(0)) m.stop(); });

function setup({ statuses, installOutcomes = [], candidates = [candidate("enrichlayer.annotations", "t-ann")], queueUpdates = () => undefined, refresh, snapshotStatus = () => "fresh", subscribe = () => () => {} }) {
  const subs = new Map();
  const notify = (id) => (subs.get(id) ?? []).forEach((fn) => fn(statuses[id]));
  const calls = [];
  const queueSubs = new Map();
  const queues = new Map();
  let checkedAt = Date.now() - 5000;
  const installer = {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: (id, fn) => { subs.set(id, [...(subs.get(id) ?? []), fn]); return () => {}; },
    async requestInstall(source) {
      calls.push(["install", source.path]);
      const outcome = installOutcomes.shift() ?? "installed";
      if (outcome === "installed") { statuses[`enrichlayer.${source.path}`] = "installed"; notify(`enrichlayer.${source.path}`); }
      return outcome;
    },
    updates: {
      getSnapshot: () => ({ status: snapshotStatus(), checkedAt, errors: [], candidates }),
      subscribe,
      queueUpdates(tokens) { calls.push(["update", tokens]); return queueUpdates(tokens); },
      ...(refresh ? { refresh() { calls.push(["refresh"]); checkedAt += 1000; return refresh(); } } : {}),
      getQueue: (id) => queues.get(id),
      subscribeQueue: (id, fn) => { queueSubs.set(id, fn); return () => queueSubs.delete(id); },
    },
  };
  const opened = [];
  const m = mount({ statuses, services: { pluginInstaller: installer, navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  mounted.push(m);
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const endQueue = (id, status) => { queues.set(id, { ...queues.get(id), status }); queueSubs.get(id)?.(); };
  return { m, view, calls, opened, notify, queues, endQueue };
}

test("Set me up walks install and remove one at a time, reports progress and never queues an update", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.setup"] = "installed";
  const { m, view, calls, opened, notify } = setup({ statuses, candidates: [] });
  const [go] = find(view(), (n) => n.props?.["data-el-action"] === "set-me-up");
  assert.equal(text(go), "Set me up (2 steps)");
  go.props.onClick();
  await settle();
  assert.deepEqual(calls, [["install", "linear"]]);
  // The remove step waits on the person in Manage plugins.
  let tree = view();
  assert.match(text(tree), /Step 2 of 2: Remove Vertical Int Setup/);
  assert.deepEqual(opened.at(-1), { version: 1, kind: "settings", section: "plugins", pluginId: "enrichlayer.setup" });
  statuses["enrichlayer.setup"] = "absent";
  notify("enrichlayer.setup");
  await settle();
  tree = view();
  assert.match(text(tree), /Done: 2 steps finished/);
  assert.ok(!/could not open the update review/.test(text(tree)));
  m.stop();
});

test("Set me up stops cleanly when a review is cancelled", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.review"] = "absent";
  const { m, view, calls } = setup({ statuses, installOutcomes: ["installed", "cancelled"], candidates: [] });
  find(view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
  await settle();
  assert.deepEqual(calls, [["install", "linear"], ["install", "review"]]);
  assert.match(text(view()), /Stopped at 2 of 2: Install Reviews was not finished/);
  m.stop();
});

test("Set me up reports a host without plugin installs instead of looping", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  const { m, view } = setup({ statuses, installOutcomes: ["unavailable"] });
  find(view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
  await settle();
  assert.match(text(view()), /Install Linear: In Settings → Plugins → Manage plugins → Add/);
  m.stop();
});

test("Alerts is optional and does not block team setup", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, c.required ? "installed" : "absent"]));
  const m = mount({ statuses });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const required = CATALOG.filter((c) => c.required).length;
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0, "nothing required to do");
  assert.equal(text(find(tree, (n) => n.props?.["data-el-toolbar-summary"] !== undefined)[0]), `${required} of ${required} installed`);
  const optional = find(tree, (n) => n.props?.["data-el-plugin-group"] === "optional")[0];
  assert.match(text(optional), /Grafana Alerts/);
  const team = find(tree, (n) => n.props?.["data-el-plugin-group"] === "team")[0];
  assert.match(text(team), /Team plugins/);
  assert.equal(find(team, (n) => n.props?.["data-plugin"]).length, required);
  m.stop();
});

test("out-of-date plugins: an Update button in the row slot, Update all from two, and a Set me up step", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  let { m, view, calls } = setup({ statuses });
  let tree = view();
  const row = find(tree, (n) => n.props?.["data-plugin"] === "enrichlayer.annotations")[0];
  const [update] = find(row, (n) => n.props?.["data-el-action"] === "update");
  assert.equal(text(update), "Update");
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "update-all").length, 0, "one update: no Update all");
  // Buzz lists a candidate itself, so the header points at its review.
  assert.match(text(find(tree, (n) => n.props?.["data-el-page-description"] === "")[0]), /Buzz needs your OK for this update\. Open Settings → Plugins → Annotations → Review update and approve it once\./);
  const [go] = find(tree, (n) => n.props?.["data-el-action"] === "set-me-up");
  assert.equal(text(go), "Set me up (1 step)");
  assert.match(go.props.title, /Update Annotations/);
  assert.deepEqual(calls, [], "nothing is queued before a click");
  m.stop();
  ({ m, view } = setup({ statuses, candidates: [candidate("enrichlayer.annotations", "t-ann"), candidate("enrichlayer.review", "t-rev")] }));
  tree = view();
  assert.equal(text(find(tree, (n) => n.props?.["data-el-action"] === "update-all")[0]), "Update all (2)");
  m.stop();
});

test("Update: fresh tokens, one queueUpdates, Updating… while Buzz's review runs, then done", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, calls, queues, endQueue } = setup({ statuses, queueUpdates: (tokens) => { const q = { id: "q1", status: "reviewing", items: [] }; queues.set("q1", q); return q; } });
  find(view(), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
  await settle();
  assert.deepEqual(calls, [["update", ["t-ann"]]]);
  let row = find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.annotations")[0];
  const [busy] = find(row, (n) => n.props?.["data-el-action"] === "update");
  assert.equal(text(busy), "Updating…");
  assert.equal(busy.props.disabled, true);
  assert.match(text(row), new RegExp(UPDATE_OPENED));
  endQueue("q1", "completed");
  await settle();
  row = find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.annotations")[0];
  assert.equal(text(find(row, (n) => n.props?.["data-el-action"] === "update")[0]), "Update");
  assert.doesNotMatch(text(row), new RegExp(UPDATE_OPENED));
  m.stop();
});

test("Update refused twice: refresh in between, then Buzz's own plugin page in Settings, recorded in Diagnostics", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, calls, opened } = setup({ statuses, refresh: async () => ({}) });
  find(view(), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
  await settle();
  assert.deepEqual(calls, [["update", ["t-ann"]], ["refresh"], ["update", ["t-ann"]]]);
  assert.deepEqual(opened.at(-1), { version: 1, kind: "settings", section: "plugins", pluginId: "enrichlayer.annotations" });
  const tree = view();
  const row = find(tree, (n) => n.props?.["data-plugin"] === "enrichlayer.annotations")[0];
  assert.match(text(row), /Opened Settings → Plugins → Annotations\. Choose Review update and approve it once\./, "Buzz lists a candidate: its Review update is there");
  assert.equal(find(tree, (n) => n.props?.role === "alert" && /update/i.test(text(n))).length, 0, "no error banner");
  const diag = find(tree, (n) => n.type === "pre").map(text).find((t) => t.includes("last update request"));
  assert.match(diag, /ids: enrichlayer\.annotations/);
  assert.match(diag, /snapshot before try 1: fresh, checkedAt \d+ s before/);
  assert.match(diag, /candidates for try 1: enrichlayer\.annotations candidate with token/);
  assert.match(diag, /try 1: refused \(returned undefined for 1 token\)/);
  assert.match(diag, /refresh: ran a real check/);
  assert.match(diag, /try 2: refused/);
  assert.match(diag, /fallback: opened settings\/plugins with pluginId enrichlayer\.annotations/);
  assert.doesNotMatch(diag, /t-ann/, "no tokens in Diagnostics");
  m.stop();
});

test("Set me up's update step runs the same routine: fresh token, Buzz's review, done when it completes", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, calls, queues, endQueue } = setup({ statuses, queueUpdates: () => { const q = { id: "q2", status: "reviewing", items: [] }; queues.set("q2", q); return q; } });
  find(view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
  await settle();
  assert.deepEqual(calls, [["update", ["t-ann"]]]);
  assert.match(text(view()), /Step 1 of 1: Update Annotations/);
  endQueue("q2", "completed");
  await settle();
  assert.match(text(view()), /Done: 1 step finished/);
  m.stop();
});

test("Uninstall opens the plugin in Settings like Remove and the row flips to Install once it is gone", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, opened, notify } = setup({ statuses, candidates: [] });
  const row = () => find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.review")[0];
  find(row(), (n) => n.props?.["data-el-action"] === "uninstall")[0].props.onClick();
  await settle();
  assert.deepEqual(opened.at(-1), { version: 1, kind: "settings", section: "plugins", pluginId: "enrichlayer.review" });
  statuses["enrichlayer.review"] = "absent";
  notify("enrichlayer.review");
  await settle();
  assert.equal(text(find(row(), (n) => n.props?.["data-el-action"] === "install")[0]), "Install");
  assert.equal(find(row(), (n) => n.props?.["data-el-action"] === "uninstall").length, 0);
  m.stop();
});

test("versions decide: a plugin that announces no version is an old copy that EL Hub's silent run moves to main", () => {
  const saved = globalThis.localStorage;
  const store = announced();
  store.delete(VERSION_KEY_PREFIX + "enrichlayer.linear"); // an old copy announces nothing
  globalThis.localStorage = mapStorage(store);
  try {
    const { m, view } = setup({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), candidates: [] });
    try {
      const tree = view();
      const row = (id) => find(tree, (n) => n.props?.["data-plugin"] === id)[0];
      assert.match(text(row("enrichlayer.linear")), /Old version/);
      // The team policy ignores the installed reference (managed.rs state), so the silent run moves it; no reinstall.
      assert.match(text(row("enrichlayer.linear")), /EL Hub moves old copies to the current version by itself shortly after it starts; nothing to do\./);
      assert.doesNotMatch(text(tree), /reinstall|install it again|Delete/i);
      assert.match(text(row("enrichlayer.annotations")), /Up to date/);
      assert.doesNotMatch(text(tree), /Installed from the old repo or the v1\.0\.0 tag/, "the old caveat is gone");
    } finally { m.stop(); }
  } finally {
    globalThis.localStorage = saved;
  }
});

test("Update and Check for updates run the silent updater first; Check for updates never runs Buzz's checker", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, calls, queues } = setup({ statuses, refresh: async () => {}, queueUpdates: () => { const q = { id: "q1", status: "reviewing", items: [] }; queues.set("q1", q); return q; } });
  try {
    await settle(); // the run EL Hub starts because Buzz already lists Annotations
    find(view(), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
    await settle();
    assert.deepEqual(calls, [["update", ["t-ann"]]], "Buzz's review still opens");
    // Node is not macOS: the silent run is skipped and Diagnostics says so, before Buzz's own try.
    const diag = () => find(view(), (n) => n.type === "pre").map(text).find((t) => t.includes("last update request")) ?? "";
    assert.match(diag(), /silent update first: skipped \(not macOS\)[\s\S]*try 1: queue opened/);
    assert.match(diag(), /silent updates: skipped \(not macOS\).*\(Update enrichlayer\.annotations\)/);
    find(view(), (n) => n.props?.["data-el-action"] === "check-updates")[0].props.onClick();
    await settle();
    assert.ok(!calls.some((c) => c[0] === "refresh"), "Buzz's checker is not asked");
    assert.match(diag(), /silent updates: skipped \(not macOS\).*\(Check for updates\)/);
  } finally { m.stop(); }
});

test("with Buzz's checker off and no silent run possible, Update explains instead of opening Settings with nothing to offer", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const saved = globalThis.localStorage;
  globalThis.localStorage = mapStorage(announced(new Map([[`${VERSION_KEY_PREFIX}enrichlayer.linear`, JSON.stringify({ v: 1, at: 1 })]])));
  const { m, view, calls, opened } = setup({ statuses, candidates: [], refresh: async () => {} });
  try {
    let row = find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.linear")[0];
    assert.match(text(row), /Update available/, "EL Hub's own version check, no Buzz candidate");
    find(row, (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
    await settle();
    assert.deepEqual(calls, [], "no queueUpdates without a token and no Buzz refresh");
    assert.deepEqual(opened, [], "Settings is not opened: Buzz has no update to offer there");
    const diag = find(view(), (n) => n.type === "pre").map(text).find((t) => t.includes("last update request")) ?? "";
    assert.match(diag, /refresh: not tried \(no Buzz candidate/);
    assert.match(diag, /fallback: Settings not opened \(no update to offer there: silent run skipped, not macOS\)/);
    row = find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.linear")[0];
    assert.match(text(row), /EL Hub installs team plugin updates by itself on macOS only\. On this computer, open Settings → Plugins → Linear → ⋯ and turn on Check for updates automatically; Buzz then offers each update for your review\./);
    assert.doesNotMatch(text(row), /Choose Update there|Uninstall the plugin/);
    assert.doesNotMatch(text(find(view(), (n) => n.props?.["data-el-page-description"] === "")[0]), /Choose Update to review/, "the header states the same, not Update");
  } finally { m.stop(); globalThis.localStorage = saved; }
});

test("updateStepOutcome: a silent update finishes the step; an update that installs by itself waits instead of stopping", () => {
  assert.equal(updateStepOutcome({ note: "", result: "updated silently", waits: false }), "done", "not reported as a failure");
  assert.equal(updateStepOutcome({ note: "", result: "queue completed" }), "done");
  assert.equal(updateStepOutcome({ note: "", result: "queue gone" }), "done");
  assert.equal(updateStepOutcome({ note: "", result: "queue cancelled" }), "cancelled");
  assert.deepEqual(updateStepOutcome({ note: "EL Hub is already updating team plugins; nothing to do.", result: "", waits: true }), { waiting: "EL Hub is already updating team plugins; nothing to do." });
  assert.deepEqual(updateStepOutcome({ note: "Buzz needs your OK", result: "" }), { stopped: "Buzz needs your OK" });
  assert.deepEqual(updateStepOutcome({ note: "", result: "" }), { stopped: UPDATE_IN_SETTINGS });
  assert.match(updateStepOutcome(null).stopped, /Another update is running/);
});

test("Update waiting for Buzz's check: a subscription that fires at once leaves no 1-second poll running", async () => {
  let status = "checking";
  const live = new Set();
  const { setInterval: realSet, clearInterval: realClear } = globalThis;
  globalThis.setInterval = (fn, ms, ...rest) => { const t = realSet(fn, ms, ...rest); if (ms === 1000) live.add(t); return t; };
  globalThis.clearInterval = (t) => { live.delete(t); return realClear(t); };
  try {
    const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
    let armed = false; // EL Hub subscribes on mount too; only settleCheck's subscription finds the check over
    const { m, view, calls } = setup({ statuses, snapshotStatus: () => status, subscribe: (fn) => { if (armed) { status = "fresh"; fn(); } return () => {}; } });
    const update = find(view(), (n) => n.props?.["data-el-action"] === "update")[0];
    armed = true;
    update.props.onClick();
    await settle();
    assert.deepEqual(calls[0], ["update", ["t-ann"]], "the check settled at once and the update went ahead");
    assert.equal(live.size, 0, "settleCheck cleared its poll");
    m.stop();
  } finally {
    for (const t of live) realClear(t);
    globalThis.setInterval = realSet;
    globalThis.clearInterval = realClear;
  }
});
