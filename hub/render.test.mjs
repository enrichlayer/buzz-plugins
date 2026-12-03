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

test("Hub page order: header, toolbar, Team plugins, Optional, Team status, then the collapsibles, footer last", () => {
  const m = mount({ statuses: Object.fromEntries(CATALOG.map((c) => [c.id, "installed"])) });
  const main = m.pages.find((p) => p.id === "main");
  const hub = render(fakeReact.createElement(main.component, {}));
  const label = (n) => {
    const p = n.props ?? {};
    if (n.type === "style") return null;
    if (n.type === "header") return "header";
    if (p["data-el-toolbar"] === "plugins") return "toolbar";
    if (p["data-el-plugin-group"]) return `plugins:${p["data-el-plugin-group"]}`;
    if (p["data-el-section"]) return p["data-el-section"];
    if (n.type === "details" && /^Diagnostics/.test(text(n.children.find((c) => c?.type === "summary")))) return "diagnostics";
    if (n.type === "footer" || p["data-el-hub-footer"] !== undefined) return "footer";
    return `other:${n.type}`;
  };
  const order = hub.children.filter((c) => c && typeof c === "object").map(label).filter(Boolean);
  assert.deepEqual(order, ["header", "toolbar", "plugins:team", "plugins:optional", "team-status", "old-source", "readiness", "report", "diagnostics", "footer"]);
  m.stop();
});

test("Browse channels page renders without a channel directory", () => {
  const m = mount();
  const page = m.pages.find((p) => p.id === "channels");
  assert.ok(page, "registered");
  assert.match(text(render(fakeReact.createElement(page.component, {}))), /does not let plugins list channels/);
  m.stop();
});
