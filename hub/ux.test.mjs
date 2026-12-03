// EL Hub page layout: stable row action column, one toolbar placement, Set me up notice that clears
// itself, honest "last checked", and Team status as an always-visible table. Fake pubkeys only.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, PROFILE_KIND, ROSTER_KIND, STATUS_D, STATUS_KIND, lastCheckedAt, rowChip, teamRowCells } from "./plugin.js";
import { fakeReact, find, mount, render, statefulReact, text } from "./test-helpers.mjs";

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
const NOW = Date.now();
const [A, B] = [CATALOG[0], CATALOG[1]];
const allInstalled = () => Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));

function host({ statuses, snapshot = { status: "fresh", checkedAt: NOW, candidates: [], errors: [] }, source = "git", install = async () => "cancelled", refresh } = {}) {
  const subs = new Map();
  const installer = {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: (id, fn) => { subs.set(id, [...(subs.get(id) ?? []), fn]); return () => {}; },
    getInstallationSource: (id) => (typeof source === "function" ? source(id) : source),
    requestInstall: install,
    updates: { getSnapshot: () => (typeof snapshot === "function" ? snapshot() : snapshot), subscribe: () => () => {}, refresh: refresh ?? (async () => {}), queueUpdates: () => ({ id: "q", status: "reviewing", items: [] }) },
  };
  return { installer, notify: (id) => (subs.get(id) ?? []).forEach((fn) => fn()) };
}

function page({ react, ...opts } = {}) {
  const h = host(opts);
  const sr = react ? statefulReact() : null;
  const m = mount({ statuses: opts.statuses, services: { pluginInstaller: h.installer }, session: opts.session ?? {}, ...(sr ? { react: sr.react } : {}) });
  const main = m.pages.find((p) => p.id === "main");
  const view = () => (sr ? sr.render(fakeReact.createElement(main.component, {})) : renderOnce(main));
  return { ...h, m, view, stop: () => { sr?.stop(); m.stop(); } };
}
const renderOnce = (main) => render(fakeReact.createElement(main.component, {}));

const rowOf = (tree, id) => find(tree, (n) => n.type === "li" && n.props?.["data-plugin"] === id)[0];
/** The action column of a plugin row: [tag of the column, tag and kind of its only child]. */
function actionShape(li) {
  const cols = li.children.filter((c) => c && typeof c === "object");
  const col = cols.at(-1);
  assert.equal(col.props["data-el-row-action"], "", "the last child is the fixed action column");
  const kids = col.children.filter((c) => c && typeof c === "object");
  assert.equal(kids.length, 1, "exactly one control in the column");
  const k = kids[0];
  return { kind: k.type === "button" ? "button" : k.props["data-el-badge"] !== undefined ? "chip" : "other", label: text(k), props: k.props };
}

test("pure: rowChip short labels, distinct unknown, lastCheckedAt prefers the newest known check", () => {
  assert.deepEqual(rowChip("installed", "current"), { tone: "success", label: "Up to date" });
  assert.equal(rowChip("installed", "unknown").tone, "unknown");
  assert.match(rowChip("installed", undefined).title, /hasn't checked this one/);
  assert.equal(rowChip("installed", "pinned").label, "Pinned");
  assert.equal(rowChip("absent").label, "Not installed");
  assert.equal(lastCheckedAt({ checkedAt: null }, { a: { checkedAt: 5 }, b: { checkedAt: 9 }, c: {} }), 9, "snapshot reset after an install: the verdict time still stands");
  assert.equal(lastCheckedAt({ checkedAt: 20 }, { a: { checkedAt: 9 } }), 20);
  assert.equal(lastCheckedAt(null, {}), null);
});

test("pure: teamRowCells status chip, plugins needing action, last report", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const base = { missing: [], outdated: [], pinned: [], unclear: [], unchecked: [], remove: [] };
  assert.deepEqual(teamRowCells({ ...base, state: "all-set", reportedAt: now - 2 * 3600000 }, now), { tone: "success", status: "All set", plugins: "—", lastReport: "2 h ago", old: false });
  assert.deepEqual(teamRowCells({ ...base, state: "missing", missing: ["Linear"], outdated: ["Deck"], pinned: ["Review"], reportedAt: now, stale: true }, now),
    { tone: "warning", status: "Missing", plugins: "Linear, Deck, Review (pinned)", lastReport: "just now", old: true });
  assert.equal(teamRowCells({ ...base, state: "no-report", reportedAt: null }, now).lastReport, "Never");
  assert.equal(teamRowCells({ ...base, state: "unchecked", unchecked: ["Linear"] }, now).plugins, "Linear");
  assert.equal(teamRowCells({ ...base, state: "remove", remove: ["Setup"] }, now).status, "Remove");
});

test("plugin row: the action column keeps one control of one kind of slot in every state", () => {
  const shapes = [];
  const states = [
    ["not installed", { [A.id]: "absent" }, {}],
    ["up to date", {}, {}],
    ["update unknown", {}, { source: "folder" }],
    ["update available", {}, { snapshot: { status: "fresh", checkedAt: NOW, errors: [], candidates: [{ token: "t", id: A.id, installedRevision: "1".repeat(64), candidateRevision: "2".repeat(64) }] } }],
  ];
  for (const [name, override, opts] of states) {
    const p = page({ statuses: { ...allInstalled(), ...override }, ...opts });
    const shape = actionShape(rowOf(p.view(), A.id));
    shapes.push([name, shape.kind, shape.label]);
    if (name === "update unknown") {
      assert.equal(shape.props["data-el-badge"], "unknown");
      assert.match(shape.props.title, /hasn't checked this one/);
    }
    p.stop();
  }
  assert.deepEqual(shapes, [["not installed", "button", "Install"], ["up to date", "chip", "Up to date"], ["update unknown", "chip", "Installed"], ["update available", "button", "Update"]]);
});

test("plugin row: Install stays the same button in the same column while busy", async () => {
  let finish;
  const statuses = { ...allInstalled(), [A.id]: "absent" };
  const p = page({ react: true, statuses, install: () => new Promise((r) => { finish = r; }) });
  let shape = actionShape(rowOf(p.view(), A.id));
  shape.props.onClick();
  shape = actionShape(rowOf(p.view(), A.id));
  assert.deepEqual([shape.kind, shape.label, shape.props.disabled, shape.props["data-el-action"]], ["button", "Opening…", true, "install"]);
  statuses[A.id] = "installed";
  finish("installed");
  await settle();
  shape = actionShape(rowOf(p.view(), A.id));
  assert.deepEqual([shape.kind, shape.label], ["chip", "Up to date"]);
  p.stop();
});

test("toolbar: one placement, stable Check for updates label, 'Checking…' shown once, honest last checked", async () => {
  let done;
  const snap = { status: "stale", checkedAt: null, candidates: [], errors: [] };
  const p = page({ statuses: allInstalled(), snapshot: () => snap, refresh: () => new Promise((r) => { done = r; }) });
  let tree = p.view();
  const toolbar = () => find(tree, (n) => n.props?.["data-el-toolbar"] === "plugins")[0];
  assert.ok(toolbar(), "the plugin toolbar sits outside the page header");
  assert.equal(find(tree, (n) => n.props?.["data-el-page-header"] !== undefined && find(n, (c) => c.props?.["data-el-action"] === "check-updates").length).length, 0);
  const check = () => find(toolbar(), (n) => n.props?.["data-el-action"] === "check-updates")[0];
  assert.equal(text(check()), "Check for updates");
  check().props.onClick();
  await settle();
  tree = p.view();
  assert.equal(text(check()), "Check for updates", "the button label does not change");
  assert.equal(check().props.disabled, true);
  assert.equal(text(tree).split("Checking…").length - 1, 1, "Checking… appears once");
  assert.ok(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined && text(n) === "Checking…").length);
  snap.status = "fresh";
  snap.checkedAt = Date.now();
  done();
  await settle();
  tree = p.view();
  assert.equal(text(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0]), "Checked just now");
  p.stop();
});

test("Set me up: the stopped notice clears once statuses change, and can be dismissed", async () => {
  const statuses = { ...allInstalled(), [A.id]: "absent", [B.id]: "absent" };
  const p = page({ statuses, install: async () => "cancelled" });
  const go = () => find(p.view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0];
  assert.equal(go().props["data-el-button"], "primary", "Set me up is the one primary action");
  assert.ok(find(p.view(), (n) => n.props?.["data-el-toolbar-actions"] !== undefined && find(n, (c) => c.props?.["data-el-action"] === "set-me-up").length).length, "in the toolbar action group");
  go().props.onClick();
  await settle();
  assert.match(text(p.view()), /Stopped at 1 of 2: Install/);
  const notice = find(p.view(), (n) => n.props?.["data-el-section"] === "set-me-up")[0];
  assert.equal(notice.props["data-el-notice"], "", "shares the notice style");
  // The person installs the plugin some other way: the result is stale and goes away.
  statuses[A.id] = "installed";
  p.notify(A.id);
  assert.doesNotMatch(text(p.view()), /Stopped at/);
  // Stopped again, then dismissed.
  go().props.onClick();
  await settle();
  assert.match(text(p.view()), /Stopped at 1 of 1/);
  find(p.view(), (n) => n.props?.["data-el-action"] === "dismiss-setup")[0].props.onClick();
  assert.doesNotMatch(text(p.view()), /Stopped at/);
  // Everything installed: no button and no notice.
  statuses[B.id] = "installed";
  p.notify(B.id);
  const tree = p.view();
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "set-me-up").length, 0);
  assert.equal(find(tree, (n) => n.props?.["data-el-section"] === "set-me-up").length, 0);
  assert.equal(find(tree, (n) => n.props?.["data-el-button"] === "primary").length, 0, "no primary action when there is no work");
  p.stop();
});

// ---- Team status ----
const pk = (n) => n.toString(16).padStart(64, "0");
const RELAY = "f".repeat(64);
let seq = 0;
const ev = (pubkey, kind, tags, content = "") => ({ id: (++seq).toString(16).padStart(64, "0"), pubkey, kind, created_at: Math.floor(NOW / 1000) - 3600, tags, content });
const current = { state: "installed", revision: "ab".repeat(6), update: "current" };
function teamSession(viewerRole) {
  const viewer = pk(1);
  const events = [
    ev(RELAY, ROSTER_KIND, [["member", viewer, viewerRole], ["member", pk(2), "member"], ["member", pk(3), "member"], ["member", pk(4), "member"]]),
    ev(viewer, PROFILE_KIND, [], JSON.stringify({ name: "Olga" })), ev(pk(2), PROFILE_KIND, [], JSON.stringify({ name: "Ben" })),
    ev(pk(3), PROFILE_KIND, [], JSON.stringify({ name: "agent-one" })), ev(pk(4), PROFILE_KIND, [], JSON.stringify({ name: "Cat" })),
    ev(viewer, STATUS_KIND, [["d", STATUS_D]], JSON.stringify({ v: 2, plugins: Object.fromEntries(CATALOG.map((c) => [c.id, current])), catalog: CATALOG.map((c) => c.id) })),
    ev(viewer, STATUS_KIND, [["d", "enrichlayer.hub/not-people"]], JSON.stringify({ v: 1, pubkeys: [pk(3)] })),
  ];
  return {
    viewer, relayAuthor: RELAY,
    async readRemote(filters) {
      return events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) && (!f.authors || f.authors.includes(e.pubkey)) &&
        (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1])))));
    },
  };
}

test("Team status: an always-visible section that loads by itself into a table", async () => {
  const p = page({ react: true, statuses: allInstalled(), session: teamSession("owner") });
  let tree = p.view();
  const section = () => find(tree, (n) => n.props?.["data-el-section"] === "team-status")[0];
  assert.equal(section().type, "section", "not a <details> dropdown");
  assert.match(text(section()), /Loading/);
  await settle();
  tree = p.view();
  const table = find(section(), (n) => n.type === "table")[0];
  assert.ok(table, "a real table");
  assert.deepEqual(find(table, (n) => n.type === "th").map(text), ["Person", "Status", "Plugins needing action", "Last report", ""]);
  const rows = find(table, (n) => n.type === "tr" && n.props["data-state"]);
  const person = (r) => find(r, (n) => n.props?.["data-label"] === "Person")[0];
  assert.deepEqual(rows.map((r) => /Ben|Cat|Olga/.exec(text(person(r)))[0]), ["Ben", "Cat", "Olga"]);
  assert.equal(text(find(person(rows[2]), (n) => n.props?.["data-el-role"] !== undefined)[0]), "owner", "role tag for admins");
  assert.deepEqual(rows.map((r) => r.props["data-state"]), ["no-report", "no-report", "all-set"], "needs action first, then all set");
  for (const r of rows) assert.ok(find(r, (n) => n.type === "td").every((td) => "data-label" in td.props), "cells carry labels for the stacked card layout");
  const status = find(rows[2], (n) => n.props?.["data-label"] === "Status")[0];
  assert.equal(text(status), "All set");
  assert.match(text(section()), /1 agent excluded/);
  assert.ok(find(section(), (n) => n.props?.["data-el-action"] === "refresh" && find(tree, (t) => t.props?.["data-el-toolbar"] === "team").length).length, "Refresh in the section toolbar");
  // Admin: Not a person in the last column (not on your own row), Undo under the table.
  const actions = rows.map((r) => find(r, (n) => n.props?.["data-el-action"] === "not-a-person").length);
  assert.deepEqual(actions, [1, 1, 0]);
  const hidden = find(section(), (n) => n.props?.["data-el-section"] === "hidden-people")[0];
  assert.match(text(hidden), /Hidden as not people \(1\)/);
  assert.match(text(hidden), /agent-one/);
  assert.equal(find(hidden, (n) => n.props?.["data-el-action"] === "undo-not-a-person").length, 1);
  // Confirm first: the action asks before it publishes.
  find(rows[0], (n) => n.props?.["data-el-action"] === "not-a-person")[0].props.onClick();
  tree = p.view();
  assert.match(text(section()), /Hide Ben for everyone\?/);
  assert.equal(find(section(), (n) => n.props?.["data-el-action"] === "confirm-not-a-person").length, 1);
  p.stop();
});

test("Team status: a member sees no admin column and no Undo", async () => {
  const p = page({ react: true, statuses: allInstalled(), session: teamSession("member") });
  p.view();
  await settle();
  const tree = p.view();
  const table = find(tree, (n) => n.type === "table")[0];
  assert.deepEqual(find(table, (n) => n.type === "th").map(text), ["Person", "Status", "Plugins needing action", "Last report"]);
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "not-a-person").length, 0);
  assert.equal(find(tree, (n) => n.props?.["data-el-action"] === "undo-not-a-person").length, 0);
  p.stop();
});
