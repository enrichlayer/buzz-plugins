// Smoke render of the EL Hub pages, so a typo or a missing name in a view fails here.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG } from "./plugin.js";
import { fakeReact, mount, render, text } from "./test-helpers.mjs";

test("Hub renders Plugins, Readiness, Team status, setup report and Diagnostics", () => {
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  statuses["enrichlayer.linear"] = "absent";
  const m = mount({ statuses });
  const main = m.pages.find((p) => p.id === "main");
  const tree = render(fakeReact.createElement(main.component, {}));
  const all = text(tree);
  assert.match(all, /EL Hub/);
  assert.match(all, /Readiness · /);
  assert.match(all, /Team status/);
  assert.match(all, /Share a setup report/);
  assert.match(all, /Diagnostics/);
  assert.match(all, /Manage plugins/);
  assert.ok(!/Vertical Int Setup|Setup · Readiness/.test(all));
  m.stop();
});

test("Browse channels page renders without a channel directory", () => {
  const m = mount();
  const page = m.pages.find((p) => p.id === "channels");
  assert.ok(page, "registered");
  assert.match(text(render(fakeReact.createElement(page.component, {}))), /does not let plugins list channels/);
  m.stop();
});
