// Set me up: the queue order, progress text and the one-at-a-time runner (stops on cancel).
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, OLD_SOURCE_HINT, UPDATE_IN_SETTINGS, progressText, setupQueue, stepLabel, validateCatalog } from "./plugin.js";
import { fakeReact, find, mount, render, text } from "./test-helpers.mjs";

const rows = validateCatalog(CATALOG);
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

test("queue: required installs in catalog order, then removals; never updates or optional plugins", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.review"] = "absent";
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.coding"] = "unknown";
  statuses["enrichlayer.provision"] = "absent"; // optional: never a Set me up step
  const details = { "enrichlayer.annotations": { update: "available" }, "enrichlayer.deck": { update: "available" } };
  const steps = setupQueue({ rows, statuses, details, retired: ["el.hub", "enrichlayer.setup", "not.retired"] });
  assert.deepEqual(steps.map((s) => [s.kind, s.id]), [
    ["install", "enrichlayer.linear"], ["install", "enrichlayer.review"],
    ["remove", "el.hub"], ["remove", "enrichlayer.setup"],
  ]);
  assert.equal(steps[0].source.path, "linear");
  assert.deepEqual(setupQueue({ rows, statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])), details }), [], "updates are not steps");
  assert.deepEqual(setupQueue(), []);
});

test("labels and progress", () => {
  assert.equal(stepLabel({ kind: "install", name: "Linear" }), "Install Linear");
  assert.equal(stepLabel({ kind: "remove", name: "Vertical Int Setup" }), "Remove Vertical Int Setup");
  assert.equal(progressText(1, 5), "2 of 5");
  assert.equal(progressText(9, 5), "5 of 5");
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
      queueUpdates(tokens) { calls.push(["update", tokens]); return undefined; },
    },
  };
  const opened = [];
  const m = mount({ statuses, services: { pluginInstaller: installer, navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  return { m, view, calls, opened, notify };
}

test("Set me up walks install and remove one at a time, reports progress and never queues an update", async () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  statuses["enrichlayer.setup"] = "installed";
  const { m, view, calls, opened, notify } = setup({ statuses });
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
  const { m, view, calls } = setup({ statuses, installOutcomes: ["installed", "cancelled"] });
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

test("out-of-date plugins: an Update available chip and one line pointing to Buzz's updater, no Update buttons", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const { m, view, calls } = setup({ statuses });
  const tree = view();
  assert.equal(find(tree, (n) => ["update", "update-all"].includes(n.props?.["data-el-action"])).length, 0);
  const row = find(tree, (n) => n.props?.["data-plugin"] === "enrichlayer.annotations")[0];
  assert.match(text(row), /Update available/);
  assert.equal(text(tree).split(UPDATE_IN_SETTINGS).length - 1, 1, "the line appears once");
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0, "an update alone is not a Set me up step");
  assert.deepEqual(calls, []);
  m.stop();
});

test("old-repo hint shows while Buzz hides the install source", () => {
  const m = mount({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])) });
  const tree = render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  assert.match(text(tree), /Installed from the old repo or the v1.0.0 tag\? Reinstall from main/);
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0, "nothing to do: no button");
  m.stop();
});
