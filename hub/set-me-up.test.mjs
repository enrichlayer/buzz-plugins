// Set me up: the queue order, progress text and the one-at-a-time runner (stops on cancel).
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, OLD_SOURCE_HINT, progressText, queueOutcome, setupQueue, stepLabel, validateCatalog } from "./plugin.js";
import { fakeReact, find, mount, render, text } from "./test-helpers.mjs";

const rows = validateCatalog(CATALOG);
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

test("queue: required installs in catalog order, then updates Buzz can review, then removals", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.review"] = "absent";
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.provision"] = "absent"; // optional: never a Set me up step
  const details = {
    "enrichlayer.deck": { update: "available", token: "t-deck" },
    "enrichlayer.coding": { update: "available" }, // no token: Buzz cannot open a review for it
    "enrichlayer.el-buzz-theme": { update: "pinned" },
    "enrichlayer.annotations": { update: "available", token: "t-ann" },
  };
  const steps = setupQueue({ rows, statuses, details, retired: ["el.hub", "enrichlayer.setup", "not.retired"] });
  assert.deepEqual(steps.map((s) => [s.kind, s.id]), [
    ["install", "enrichlayer.linear"], ["install", "enrichlayer.review"],
    ["update", "enrichlayer.annotations"],
    ["remove", "el.hub"], ["remove", "enrichlayer.setup"],
  ]);
  assert.equal(steps[0].source.path, "linear");
  assert.equal(steps[2].token, "t-ann");
  // Operator (optional) has an update and Provision (optional) is missing: neither is a step.
  assert.ok(!steps.some((s) => s.id === "enrichlayer.deck" || s.id === "enrichlayer.provision"));
  assert.deepEqual(setupQueue({ rows, statuses, details, canUpdate: false }).map((s) => s.kind), ["install", "install"]);
  assert.deepEqual(setupQueue({ rows, statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])) }), []);
  assert.deepEqual(setupQueue(), []);
});

test("labels and progress", () => {
  assert.equal(stepLabel({ kind: "install", name: "Linear" }), "Install Linear");
  assert.equal(stepLabel({ kind: "remove", name: "Vertical Int Setup" }), "Remove Vertical Int Setup");
  assert.equal(progressText(1, 5), "2 of 5");
  assert.equal(progressText(9, 5), "5 of 5");
  assert.equal(queueOutcome({ status: "reviewing" }), null);
  assert.equal(queueOutcome({ status: "completed" }), "completed");
  assert.equal(queueOutcome(undefined), null);
  assert.match(OLD_SOURCE_HINT, /buzz-plugins\.git, branch main/);
});

function setup({ statuses, installOutcomes = [], queueEnd = "completed" }) {
  const subs = new Map();
  const notify = (id) => (subs.get(id) ?? []).forEach((fn) => fn(statuses[id]));
  const calls = [];
  const queueSubs = new Map();
  const queues = new Map();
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
      getSnapshot: () => ({ status: "fresh", checkedAt: Date.now(), errors: [], candidates: [{ token: "t-ann", id: "enrichlayer.annotations", installedRevision: "1".repeat(64), candidateRevision: "2".repeat(64) }] }),
      subscribe: () => () => {},
      queueUpdates(tokens) {
        calls.push(["update", tokens]);
        const q = { id: "q1", status: "reviewing", items: [] };
        queues.set(q.id, q);
        setTimeout(() => { q.status = queueEnd; (queueSubs.get(q.id) ?? []).forEach((fn) => fn()); }, 5);
        return q;
      },
      getQueue: (id) => queues.get(id),
      subscribeQueue: (id, fn) => { queueSubs.set(id, [...(queueSubs.get(id) ?? []), fn]); return () => {}; },
      cancelQueue: () => true,
    },
  };
  const opened = [];
  const m = mount({ statuses, services: { pluginInstaller: installer, navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  return { m, view, calls, opened, notify };
}

test("Set me up walks install, update and remove one at a time and reports progress", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.setup"] = "installed";
  const { m, view, calls, opened, notify } = setup({ statuses });
  const [go] = find(view(), (n) => n.props?.["data-el-action"] === "set-me-up");
  assert.equal(text(go), "Set me up (3 steps)");
  go.props.onClick();
  await settle();
  assert.deepEqual(calls, [["install", "linear"], ["update", ["t-ann"]]]);
  // The remove step waits on the person in Manage plugins.
  let tree = view();
  assert.match(text(tree), /Step 3 of 3: Remove Vertical Int Setup/);
  assert.deepEqual(opened.at(-1), { version: 1, kind: "settings", section: "plugins", pluginId: "enrichlayer.setup" });
  statuses["enrichlayer.setup"] = "absent";
  notify("enrichlayer.setup");
  await settle();
  tree = view();
  assert.match(text(tree), /Done: 3 steps finished/);
  m.stop();
});

test("Set me up stops cleanly when a review is cancelled", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.review"] = "absent";
  const { m, view, calls } = setup({ statuses, installOutcomes: ["installed", "cancelled"] });
  find(view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
  await settle();
  assert.deepEqual(calls, [["install", "linear"], ["install", "review"]]);
  assert.match(text(view()), /Stopped at 2 of 3: Install Reviews was not finished/);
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

test("Set me up and the installed count leave optional plugins out; their rows still offer Install", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, c.required ? "installed" : "absent"]));
  const m = mount({ statuses });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const required = CATALOG.filter((c) => c.required).length;
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0, "nothing required to do");
  assert.equal(text(find(tree, (n) => n.props?.["data-el-toolbar-summary"] !== undefined)[0]), `${required} of ${required} installed`);
  const optional = find(tree, (n) => n.props?.["data-el-plugin-group"] === "optional")[0];
  assert.match(text(optional), /Optional/);
  const installs = find(optional, (n) => n.props?.["data-el-action"] === "install").map((n) => n.props["aria-label"]);
  assert.deepEqual(installs, CATALOG.filter((c) => !c.required).map((c) => `Install ${c.name}`));
  const team = find(tree, (n) => n.props?.["data-el-plugin-group"] === "team")[0];
  assert.match(text(team), /Team plugins/);
  assert.equal(find(team, (n) => n.props?.["data-plugin"]).length, required);
  m.stop();
});

test("old-repo hint shows while Buzz hides the install source", () => {
  const m = mount({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])) });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  assert.match(text(tree), /Installed from the old repo or the v1.0.0 tag\? Reinstall from main/);
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0, "nothing to do: no button");
  m.stop();
});
