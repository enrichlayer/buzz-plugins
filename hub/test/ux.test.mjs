// EL Hub page layout: stable row action column, one toolbar placement, Set me up notice that clears
// itself, honest "last checked", and Team status as an always-visible table. Fake pubkeys only.
import assert from "node:assert/strict";
import { test } from "node:test";

import { CATALOG, CHECK_RESULT_KEY, CHECK_RESULT_MS, LATEST_VERSIONS, PROFILE_KIND, ROSTER_KIND, STATUS_D, STATUS_KIND, UPDATER_VERDICT_KEY_PREFIX, VERSION, lastCheckedAt, rowChip } from "../plugin.js";
import { fakeReact, find, mount, render, statefulReact, text } from "./test-helpers.mjs";

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); };
const NOW = Date.now();
const [A, B] = CATALOG.filter((c) => c.required && c.id !== "enrichlayer.hub"); // Set me up and the count cover required plugins
const allInstalled = () => Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));

function host({ statuses, snapshot = { status: "fresh", checkedAt: NOW, candidates: [], errors: [] }, source = "git", install = async () => "cancelled", refresh } = {}) {
  const subs = new Map();
  const installer = {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: (id, fn) => { subs.set(id, [...(subs.get(id) ?? []), fn]); return () => {}; },
    getInstallationSource: (id) => (typeof source === "function" ? source(id) : source),
    requestInstall: install,
    updates: { getSnapshot: () => (typeof snapshot === "function" ? snapshot() : snapshot), subscribe: () => () => {}, refresh: refresh ?? (async () => {}) },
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
/**
 * The action column of a plugin row: always the same three slots (status chip, primary action, more).
 * Returns { chip, kind, label, props } where kind/label/props describe the primary button, or the chip
 * when the primary slot is empty; more is the label of the third slot's control ("" when empty).
 */
function actionShape(li) {
  const cols = li.children.filter((c) => c && typeof c === "object");
  const col = cols.at(-1);
  assert.equal(col.props["data-el-row-action"], "plugin", "the last child is the fixed action column");
  const slots = col.children.filter((c) => c && typeof c === "object");
  assert.deepEqual(slots.map((c) => c.props["data-el-slot"]), ["status", "primary", "more"], "the same three slots in every state");
  const one = (slot) => { const kids = slot.children.filter((c) => c && typeof c === "object"); assert.ok(kids.length <= 1); return kids[0]; };
  const chip = one(slots[0]);
  assert.ok(chip.props["data-el-badge"] !== undefined, "the status slot holds the chip");
  const primary = one(slots[1]);
  const more = one(slots[2]);
  const k = primary ?? chip;
  return { chip: text(chip), kind: primary ? "button" : "chip", label: text(k), props: k.props, more: more ? text(more) : "" };
}

test("pure: rowChip short labels, distinct unknown, lastCheckedAt prefers the newest known check", () => {
  assert.deepEqual(rowChip("installed", "current"), { tone: "success", label: "Up to date" });
  assert.equal(rowChip("installed", "unknown").tone, "unknown");
  assert.equal(rowChip("installed", "unknown").label, "Not checked");
  assert.match(rowChip("installed", undefined).title, /hasn't checked this one/);
  assert.equal(rowChip("installed", "unknown", true).label, "Checking…", "the first updater run is still to finish");
  assert.equal(rowChip("installed", "unknown", true).tone, "unknown", "quiet, like Not checked");
  assert.equal(rowChip("installed", "current", true).label, "Up to date", "a verdict wins over checking");
  assert.equal(rowChip("installed", "pinned").label, "Old version");
  assert.equal(rowChip("absent").label, "Not installed");
  assert.equal(lastCheckedAt({ checkedAt: null }, { a: { checkedAt: 5 }, b: { checkedAt: 9 }, c: {} }), 9, "snapshot reset after an install: the verdict time still stands");
  assert.equal(lastCheckedAt({ checkedAt: 20 }, { a: { checkedAt: 9 } }), 20);
  assert.equal(lastCheckedAt(null, {}), null);
});

test("plugin row: the action column keeps the same three slots (chip, primary, more) in every state", () => {
  const shapes = [];
  // Off macOS without an updater verdict, nothing says "Up to date"; a saved updater verdict does.
  const saved = (update) => globalThis.localStorage.setItem(UPDATER_VERDICT_KEY_PREFIX + A.id, JSON.stringify({ update, policySha: null, version: LATEST_VERSIONS[A.id] }));
  const states = [
    ["not installed", { [A.id]: "absent" }, {}],
    ["no updater verdict", {}, {}],
    ["up to date", {}, { saved: "current" }],
    ["folder install, latest version", {}, { source: "folder" }],
    ["update available", {}, { snapshot: { status: "fresh", checkedAt: NOW, errors: [], candidates: [{ token: "t", id: A.id, installedRevision: "1".repeat(64), candidateRevision: "2".repeat(64) }] } }],
  ];
  for (const [name, override, { saved: verdict, ...opts }] of states) {
    if (verdict) saved(verdict);
    const p = page({ statuses: { ...allInstalled(), ...override }, ...opts });
    const shape = actionShape(rowOf(p.view(), A.id));
    shapes.push([name, shape.chip, shape.kind, shape.label, shape.more]);
    p.stop();
    globalThis.localStorage.removeItem(UPDATER_VERDICT_KEY_PREFIX + A.id);
  }
  // EL Hub lists itself first and, being open, is never "Not installed" whatever the installer says.
  const self = page({ statuses: { ...allInstalled(), "enrichlayer.hub": "absent" } });
  const tree = self.view();
  assert.equal(find(tree, (n) => n.type === "li" && n.props?.["data-plugin"])[0].props["data-plugin"], "enrichlayer.hub");
  assert.deepEqual([actionShape(rowOf(tree, "enrichlayer.hub")).kind, actionShape(rowOf(tree, "enrichlayer.hub")).label], ["chip", "Not checked"]);
  assert.match(text(tree), new RegExp(`${CATALOG.filter((c) => c.required).length} of ${CATALOG.filter((c) => c.required).length} installed`));
  self.stop();
  assert.deepEqual(shapes, [
    ["not installed", "Not installed", "button", "Install", ""],
    ["no updater verdict", "Not checked", "chip", "Not checked", "Uninstall"],
    ["up to date", "Up to date", "chip", "Up to date", "Uninstall"],
    ["folder install, latest version", "Not checked", "chip", "Not checked", "Uninstall"],
    ["update available", "Update available", "button", "Update", "Uninstall"],
  ]);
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
  assert.deepEqual([shape.kind, shape.label], ["chip", "Not checked"], "installed; only the updater says Up to date");
  p.stop();
});

test("toolbar: one placement, stable Check for updates label, 'Checking…' shown once while EL Hub checks, never Buzz's checker", async () => {
  // A Mac whose policy download is held open: the check stays running until released.
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }, configurable: true, writable: true });
  let release;
  let refreshed = 0;
  const hostService = { runCommand: async () => null, spawn: async () => ({}), request: () => new Promise((r) => { release = () => r({ status: 404, headers: {}, body: "" }); }) };
  const h = host({ statuses: allInstalled(), refresh: async () => { refreshed++; } });
  const m = mount({ statuses: allInstalled(), services: { pluginInstaller: h.installer, host: hostService } });
  const main = m.pages.find((p) => p.id === "main");
  try {
    let tree = renderOnce(main);
    const toolbar = () => find(tree, (n) => n.props?.["data-el-toolbar"] === "plugins")[0];
    assert.ok(toolbar(), "the plugin toolbar sits outside the page header");
    assert.equal(find(tree, (n) => n.props?.["data-el-page-header"] !== undefined && find(n, (c) => c.props?.["data-el-action"] === "check-updates").length).length, 0);
    const check = () => find(toolbar(), (n) => n.props?.["data-el-action"] === "check-updates")[0];
    const last = () => text(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0]);
    assert.equal(text(check()), "Check for updates");
    assert.equal(last(), "Not checked yet", "EL Hub's own check time, not Buzz's");
    check().props.onClick();
    await settle();
    tree = renderOnce(main);
    assert.equal(text(check()), "Check for updates", "the button label does not change");
    assert.equal(check().props.disabled, true);
    assert.equal(text(toolbar()).split("Checking…").length - 1, 1, "Checking… appears once in the toolbar");
    assert.match(text(rowOf(tree, A.id)), /Checking…/, "a row without a verdict is checking too, not Not checked");
    assert.equal(last(), "Checking…");
    release();
    await settle();
    tree = renderOnce(main);
    assert.equal(check().props.disabled, false);
    assert.equal(last(), "Last check failed just now: could not reach GitHub", "a failed check says when and why, not 'Not checked yet'");
    assert.equal(find(toolbar(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0].props.role, "status", "screen readers hear the result");
    const record = JSON.parse(globalThis.localStorage.getItem(CHECK_RESULT_KEY));
    assert.equal(record.version, VERSION);
    assert.equal(record.result.outcome, "failed");
    assert.ok(record.endedAt >= record.at);
    assert.equal(refreshed, 0, "Buzz's checker is never asked");
  } finally {
    m.stop();
    globalThis.localStorage.removeItem(CHECK_RESULT_KEY);
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  }
});

test("toolbar: the last run's result from CHECK_RESULT_KEY, also from the EL Hub this one replaced, then 'Checked <age>'", () => {
  const lastLine = (p) => text(find(p.view(), (n) => n.props?.["data-el-last-checked"] !== undefined)[0]);
  const show = (record) => {
    globalThis.localStorage.setItem(CHECK_RESULT_KEY, JSON.stringify(record));
    const p = page({ statuses: allInstalled() });
    try { return lastLine(p); } finally { p.stop(); }
  };
  const now = Date.now();
  try {
    assert.equal(show({ at: now - 5_000, version: VERSION, endedAt: now - 1_000, result: { outcome: "applied", output: "enrichlayer.linear installed, current\n" } }),
      "Everything is up to date · checked just now");
    assert.match(show({ at: now - 5_000, version: VERSION, endedAt: now - 1_000, result: { outcome: "applied", output: "Updated Linear (enrichlayer.linear) at abc\n" } }),
      /^Updated Linear( to \d+\.\d+\.\d+)?$/);
    assert.equal(show({ at: now - 5_000, version: "0.0.1" }), `EL Hub updated to ${VERSION}`, "Buzz loaded this EL Hub in place of the one that ran the check");
    assert.equal(show({ at: now - CHECK_RESULT_MS - 5_000, version: VERSION, endedAt: now - CHECK_RESULT_MS - 1, result: { outcome: "unchanged" } }), "Not checked yet", "a minute later: back to the last check time");
  } finally {
    globalThis.localStorage.removeItem(CHECK_RESULT_KEY);
  }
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
    // Olga: her mobile app registered for notifications 12 UTC days ago.
    ev(viewer, STATUS_KIND, [["d", STATUS_D]], JSON.stringify({ v: 2, plugins: Object.fromEntries(CATALOG.map((c) => [c.id, current])), catalog: CATALOG.map((c) => c.id),
      mobile: { seenAt: Math.floor(NOW / 1000) - 12 * 86400 } })),
    // Ben: partly set up, with an update waiting, an unchecked plugin, optional extras and a retired plugin.
    ev(pk(2), STATUS_KIND, [["d", STATUS_D]], JSON.stringify({ v: 2, catalog: CATALOG.map((c) => c.id), retired: ["enrichlayer.setup"], plugins: {
      "enrichlayer.el-buzz-theme": current, "enrichlayer.linear": { ...current, update: "available" }, "enrichlayer.annotations": { state: "not-installed" },
      "enrichlayer.coding": current, "enrichlayer.review": { state: "installed", update: "unknown" },
      "enrichlayer.deck": { ...current, update: "pinned" }, "enrichlayer.provision": { state: "not-installed" },
    } })),
    ev(RELAY, STATUS_KIND, [["d", "enrichlayer.hub/not-people"]], JSON.stringify({ v: 1, pubkeys: [pk(3)] })),
  ];
  return {
    viewer, relayAuthor: RELAY, events,
    async readRemote(filters) {
      return events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) && (!f.authors || f.authors.includes(e.pubkey)) &&
        (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1])))));
    },
  };
}

/** The name in a row, without the avatar initial. */
const nameOf = (r) => text(find(r, (n) => n.props?.["data-el-person"] !== undefined)[0].children[1]);

/** A session whose outbox accepts sends and adds them to the relay, so a saved list is read back. */
function publishingSession(viewerRole) {
  const s = teamSession(viewerRole);
  const sent = [];
  return Object.assign(s, {
    sent,
    outbox: {
      supports: () => true,
      send(input) {
        const e = { ...ev(s.viewer, input.kind, input.tags, input.content), created_at: Math.floor(NOW / 1000) + sent.length };
        sent.push(e);
        s.events.push(e);
        return e.id;
      },
      snapshot: () => sent.map((e) => ({ event: { id: e.id }, delivery: "accepted" })),
    },
  });
}

test("Team status: an always-visible Name / Status / Details table in plain text, people only", async () => {
  const p = page({ react: true, statuses: allInstalled(), session: teamSession("owner") });
  let tree = p.view();
  const section = () => find(tree, (n) => n.props?.["data-el-section"] === "team-status")[0];
  assert.equal(section().type, "section", "not a <details> dropdown");
  assert.match(text(section()), /Loading/);
  await settle();
  tree = p.view();
  const table = find(section(), (n) => n.type === "table")[0];
  assert.ok(table, "a real table");
  assert.deepEqual(find(find(table, (n) => n.type === "thead")[0], (n) => n.type === "th").map(text), ["Name", "Status", "Mobile", "Linear", "Details", "Last update"]);
  assert.deepEqual(find(table, (n) => n.type === "col").map((c) => c.props["data-el-col"]), ["name", "status", "mobile", "linear", "details", "updated"], "six fixed columns, no per-plugin columns");
  // Rows: Not installed first, then Partially, then Up to date.
  const rows = find(table, (n) => n.type === "tr" && n.props["data-status"]);
  assert.deepEqual(rows.map((r) => [nameOf(r), r.props["data-status"]]), [["Cat", "not-installed"], ["Ben", "partial"], ["Olga", "up-to-date"]]);
  for (const r of rows) assert.equal(find(r, (n) => n.type === "td" || n.type === "th").length, 6);
  // Every cell names its column for the narrow (card) layout; Mobile and Linear are their own cells, a quiet — when unknown.
  for (const r of rows) assert.deepEqual(find(r, (n) => n.type === "td" || n.type === "th").map((c) => c.props["data-label"]), ["Name", "Status", "Mobile", "Linear", "Details", "Last update"]);
  const linear = (r) => find(find(r, (n) => n.props?.["data-label"] === "Linear")[0], (n) => n.props?.["data-el-linear-state"])[0];
  for (const r of rows) {
    assert.equal(text(linear(r)), "—", "these reports say nothing about Linear: unknown");
    assert.equal(linear(r).props["data-el-quiet"], "");
    assert.match(linear(r).props.title, /^Nothing reported about Linear\. This is not a no/);
  }
  const mobile = (r) => find(find(r, (n) => n.props?.["data-label"] === "Mobile")[0], (n) => n.props?.["data-el-mobile"])[0];
  for (const r of rows.slice(0, 2)) {
    assert.equal(text(mobile(r)), "—", "no report, or a report without a mobile day: unknown");
    assert.equal(mobile(r).props["data-el-quiet"], "");
    assert.match(mobile(r).props.title, /^No mobile registration seen\. This is not a no/);
  }
  assert.equal(text(mobile(rows[2])), "Yes", "12 days ago reads only Yes: never when");
  assert.equal(mobile(rows[2]).props["data-el-quiet"], undefined);
  assert.equal(mobile(rows[2]).props.title, "This person has used the Buzz mobile app with notifications on at least once.");
  for (const r of rows) assert.doesNotMatch(text(mobile(r)) + " " + mobile(r).props.title, /\d{4}-\d\d-\d\d|today|yesterday|ago|UTC/);
  // Narrow layout: cards, with the Mobile cell labelled from its data-label; the five columns leave Details its room.
  const css = text(find(tree, (n) => n.type === "style")[0]);
  const narrow = css.slice(css.indexOf("@container (max-width: 59.99rem)"));
  assert.match(narrow, /^@container \(max-width: 59\.99rem\) \{[^@]*\[data-el-team-table\] :is\(tbody,tr,th,td\) \{ display: block; \}[^@]*td:is\(\[data-label="Mobile"\],\[data-label="Linear"\]\)::before \{ content: attr\(data-label\) ": "/);
  assert.match(css, /col\[data-el-col="mobile"\] \{ width: 6\.5rem; \}/);
  assert.match(css, /col\[data-el-col="linear"\] \{ width: 8rem; \}/);
  assert.match(text(section()), /Mobile shows who has ever used the Buzz mobile app with notifications on; — means unknown, not no\./);
  assert.match(text(section()), /Linear shows whether each person's Linear API key worked at their last Linear check; — means unknown, not no\./);
  const updated = (r) => find(find(r, (n) => n.props?.["data-label"] === "Last update")[0], (n) => n.type === "span")[0];
  assert.equal(text(updated(rows[0])), "Never", "no report");
  assert.match(text(updated(rows[2])), /ago$/);
  assert.ok(updated(rows[2]).props.title, "the exact time is in the title");
  const chip = (r) => find(r, (n) => n.props?.["data-el-status"])[0];
  assert.deepEqual(rows.map((r) => text(chip(r))), ["Not installed", "Partially up to date", "Up to date"]);
  assert.equal(chip(rows[1]).props.title, "Missing: Annotations, Provision · Update available: Linear · Pinned to an old version: Operator · Not reported: Standups, el-unfurl");
  const details = (r) => find(find(r, (n) => n.props?.["data-label"] === "Details")[0], (n) => n.type === "p").map((n) => [text(n), n.props["data-el-quiet"] !== undefined]);
  assert.deepEqual(details(rows[0]), [["EL Hub is not installed or has never been opened.", false]]);
  assert.deepEqual(details(rows[1]), [
    ["Out of date: Linear, Operator (pinned to an old version)", false], ["Not installed: Annotations, Provision", false], ["Installed: Enrich Layer theme, Coding controls", false],
    ["Not checked for updates: Reviews", false], ["Not reported: Standups, el-unfurl", false], ["Remove: Vertical Int Setup", false],
  ]);
  assert.deepEqual(details(rows[2]), [["All plugins installed and up to date.", false], ["Optional: Grafana Alerts, Enrich Layer installed", true]]);
  // No dots, marks, legend or sideways scroll.
  for (const attr of ["data-el-mark", "data-el-dot", "data-el-legend", "data-el-matrix-scroll"]) assert.equal(find(section(), (n) => n.props?.[attr] !== undefined).length, 0, attr);
  const teamBar = find(tree, (n) => n.props?.["data-el-toolbar"] === "team")[0];
  assert.equal(text(find(teamBar, (n) => n.props?.["data-el-toolbar-summary"] !== undefined)[0]), "1 up to date · 1 partially · 0 not up to date · 1 not installed");
  const all = text(section());
  assert.doesNotMatch(all, /agent-one/);
  assert.match(all, /Showing people only\. 1 agent hidden\./);
  const seq = find(section(), (n) => n.type === "table" || n.props?.["data-el-action"] === "hide-agents").map((n) => n.type === "table" ? "table" : "hide-agents");
  assert.deepEqual(seq, ["table", "hide-agents"], "Hide agents stays under the table");
  for (const r of rows) assert.deepEqual(find(r, (n) => n.type === "button").map((b) => b.props["data-el-team-toggle"]), [""], "one control per row: the narrow layout's toggle");
  p.stop();
});

test("Team status: one compact line per person that expands (narrow list and wide table); Expand all / Collapse all", async () => {
  const session = teamSession("owner");
  // Ben's Linear key was refused at his last check: a warning glyph.
  const ben = session.events.find((e) => e.pubkey === pk(2) && e.kind === STATUS_KIND);
  ben.content = JSON.stringify({ ...JSON.parse(ben.content), linear: { state: "failing", checkedAt: Math.floor(NOW / 1000) - 86400 } });
  const p = page({ react: true, statuses: allInstalled(), session });
  p.view();
  await settle();
  let tree = p.view();
  const rows = () => find(tree, (n) => n.type === "tr" && n.props["data-status"]);
  const toggleOf = (r) => find(r, (n) => n.props?.["data-el-team-toggle"] !== undefined)[0];
  const expandedNames = () => rows().filter((r) => r.props["data-el-expanded"] !== undefined).map(nameOf);

  // Collapsed by default: the toggle is a native button (Enter and Space click it) in the Name cell, not expanded.
  assert.deepEqual(expandedNames(), []);
  for (const r of rows()) {
    const t = toggleOf(r);
    assert.equal(t.type, "button");
    assert.equal(t.props.type, "button");
    assert.equal(t.props["aria-expanded"], "false");
    assert.equal(t.props.disabled, undefined);
    assert.equal(find(r, (n) => n.props?.["data-label"] === "Name")[0].children.includes(t), true, "the toggle sits in the Name cell");
  }
  // The collapsed row: avatar and name, the status chip (with its tooltip), the Mobile and Linear glyphs, the last update, a chevron.
  const summary = (r) => {
    const t = toggleOf(r);
    const glyphs = find(t, (n) => n.props?.["data-el-indicator"]);
    return {
      name: text(find(t, (n) => n.props?.["data-el-person"] !== undefined)[0].children[1]),
      chip: text(find(t, (n) => n.props?.["data-el-badge"])[0]),
      glyphs: glyphs.map((g) => [g.props["data-el-indicator"], g.props.role, g.props["aria-label"], g.props["data-el-indicator-tone"]]),
      updated: text(find(t, (n) => n.props?.["data-el-team-updated"] !== undefined)[0]),
      chevron: find(t, (n) => n.props?.["data-el-chevron"] !== undefined)[0]?.props["aria-hidden"],
    };
  };
  const [cat, benRow, olga] = rows();
  assert.deepEqual(summary(cat), { name: "Cat", chip: "Not installed", updated: "Never", chevron: "true",
    glyphs: [["mobile", "img", "Mobile: unknown", "unknown"], ["linear", "img", "Linear: unknown", "unknown"]] });
  assert.deepEqual(summary(benRow).glyphs, [["mobile", "img", "Mobile: unknown", "unknown"], ["linear", "img", "Linear: Check failing", "warning"]]);
  assert.equal(summary(benRow).chip, "Partially up to date", "a row that needs attention shows its status");
  assert.deepEqual(summary(olga).glyphs, [["mobile", "img", "Mobile: Yes", "on"], ["linear", "img", "Linear: unknown", "unknown"]]);
  assert.match(summary(olga).updated, /ago$/);
  const glyph = (r, kind) => find(toggleOf(r), (n) => n.props?.["data-el-indicator"] === kind)[0];
  assert.match(glyph(olga, "mobile").props.title, /^Mobile: Yes\. This person has used the Buzz mobile app/);
  assert.match(glyph(benRow, "linear").props.title, /^Linear: Check failing\. A Linear API key is saved, but the last live check failed/);
  assert.equal(find(toggleOf(benRow), (n) => n.props?.["data-el-badge"])[0].props.title, find(benRow, (n) => n.props?.["data-el-status"])[0].props.title, "the chip keeps its tooltip");

  // Click (or Enter / Space on the button) expands that person only; again collapses.
  toggleOf(benRow).props.onClick();
  tree = p.view();
  assert.deepEqual(expandedNames(), ["Ben"]);
  assert.deepEqual(rows().map((r) => toggleOf(r).props["aria-expanded"]), ["false", "true", "false"]);
  toggleOf(rows()[1]).props.onClick();
  tree = p.view();
  assert.deepEqual(expandedNames(), []);

  // Expand all / Collapse all, next to the table's note.
  const expandAll = () => find(tree, (n) => n.props?.["data-el-team-expand-all"])[0];
  const note = find(tree, (n) => n.props?.["data-el-team-note"] !== undefined)[0];
  assert.match(text(note), /^Status counts the team plugins only/);
  assert.ok(note.children.includes(expandAll()), "in the note's row");
  assert.equal(text(expandAll()), "Expand all");
  toggleOf(rows()[2]).props.onClick();
  tree = p.view();
  assert.equal(text(expandAll()), "Expand all", "one open is not all open");
  expandAll().props.onClick();
  tree = p.view();
  assert.deepEqual(expandedNames(), ["Cat", "Ben", "Olga"]);
  assert.equal(text(expandAll()), "Collapse all");
  expandAll().props.onClick();
  tree = p.view();
  assert.deepEqual(expandedNames(), []);
  assert.equal(text(expandAll()), "Expand all");

  // Both layouts are a tight list: one line per person, no cards. The wide table keeps every cell on one line,
  // Details joined and cut with an ellipsis (whole text in the cell's tooltip, whole once expanded); the narrow
  // list shows the toggle's row, a divider between people, and Mobile, Linear and Details under an expanded row.
  assert.equal(find(cat, (n) => n.props?.["data-label"] === "Details")[0].props.title, "EL Hub is not installed or has never been opened.");
  assert.equal(find(benRow, (n) => n.props?.["data-label"] === "Details")[0].props.title.split("\n").length, 6, "every Details line in the tooltip");
  assert.equal(find(toggleOf(cat), (n) => n.props?.["aria-hidden"] === "true" && n.props.style)[0].props.style.width, 24, "a small avatar");
  const css = text(find(tree, (n) => n.type === "style")[0]);
  const N = ":root:root:root:root [data-el-hub]";
  const block = (q) => { const i = css.lastIndexOf(`${q} {`); assert.ok(i >= 0, q); return css.slice(i, css.indexOf("\n    }", i)); };
  const wide = block("@container (min-width: 60rem)");
  const narrow = block("@container (max-width: 59.99rem)");
  assert.ok(css.includes(`${N} [data-el-team-table] :is(th, td) { padding: var(--space-2, .5rem) var(--space-4, 1rem);`), "compact rows");
  assert.ok(wide.includes(`${N} [data-el-team-table] tbody td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`));
  assert.ok(wide.includes(`${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] { white-space: normal; }`));
  assert.doesNotMatch(wide, /tr > td \{ display: none/, "the wide table shows every cell");
  assert.doesNotMatch(css, /\[data-el-team-table\] tr \{[^}]*margin-bottom/, "no cards");
  assert.ok(narrow.includes(`${N} [data-el-team-table] tr + tr { border-top: 1px solid var(--border-standard, #e8e8e8); }`));
  assert.ok(narrow.includes("min-height: 2.75rem;"), "Buzz's row height");
  assert.ok(narrow.includes(`${N} [data-el-team-table] tr > td { display: none; }`));
  assert.ok(narrow.includes(`${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] { display: block;`));
  assert.doesNotMatch(narrow, /td\[data-label="(Status|Last update)"\] \{ display: block/, "status and last update stay in the row");
  const phone = block("@container (max-width: 29rem)");
  assert.ok(phone.includes(`${N} [data-el-team-updated] { display: none; }`), "at phone width the last update leaves the row...");
  assert.ok(phone.includes(`${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Last update"] { display: block;`), "...and shows once expanded");
  assert.doesNotMatch(css, /\[data-el-team-expand-all\][^{]*\{ display: none/, "Expand all in both layouts");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\[data-el-team-table\] :is\(td, td p\) \{ animation: none !important; \}/);
  p.stop();
});

test("Team status: an admin opens Hide agents, picks agents and saves the list once; Manage restores one", async () => {
  const session = publishingSession("owner");
  const p = page({ react: true, statuses: allInstalled(), session });
  p.view();
  await settle();
  let tree = p.view();
  const act = (name) => find(tree, (n) => n.props?.["data-el-action"] === name);
  const panel = () => find(tree, (n) => n.props?.["data-el-section"] === "hide-agents")[0];
  assert.match(text(tree), /Agents showing up here\?Hide agents/);
  assert.match(text(tree), /1 agent hidden\.·Manage/);
  assert.equal(panel(), undefined, "closed until asked");
  act("hide-agents")[0].props.onClick();
  tree = p.view();
  assert.match(text(panel()), /Which of these are agents\?/);
  const boxes = () => find(panel(), (n) => n.type === "input" && n.props.type === "checkbox");
  const names = () => find(panel(), (n) => n.type === "label").map((l) => [text(l), find(l, (n) => n.type === "input")[0].props.checked]);
  assert.deepEqual(names(), [["Aagent-one", true], ["BBen", false], ["CCat", false]], "the hidden one checked, then visible members (not yourself), with avatars");
  assert.equal(act("hide-agents").length, 0);
  // Cancel closes without publishing.
  act("cancel-agents")[0].props.onClick();
  tree = p.view();
  assert.equal(panel(), undefined);
  assert.equal(session.sent.length, 0);
  // Mark Cat, save: one list with both.
  act("hide-agents")[0].props.onClick();
  tree = p.view();
  boxes().find((b) => b.props["data-el-agent-choice"] === pk(4)).props.onChange();
  tree = p.view();
  act("save-agents")[0].props.onClick();
  await settle();
  tree = p.view();
  assert.equal(session.sent.length, 1, "published once");
  assert.deepEqual(JSON.parse(session.sent[0].content), { v: 1, pubkeys: [pk(4)] }, "your own list; the relay's entry stays the relay's");
  assert.equal(panel(), undefined, "closes after saving");
  await settle();
  tree = p.view();
  assert.deepEqual(find(tree, (n) => n.type === "tr" && n.props["data-status"]).map(nameOf), ["Ben", "Olga"]);
  assert.match(text(tree), /Showing people only\. 2 agents hidden\./);
  // Manage: uncheck agent-one to restore it.
  act("manage-agents")[0].props.onClick();
  tree = p.view();
  assert.deepEqual(boxes().filter((b) => b.props.checked).map((b) => b.props["data-el-agent-choice"]), [pk(3), pk(4)]);
  boxes().find((b) => b.props["data-el-agent-choice"] === pk(3)).props.onChange();
  tree = p.view();
  act("save-agents")[0].props.onClick();
  await settle();
  tree = p.view();
  await settle();
  tree = p.view();
  assert.equal(session.sent.length, 2);
  assert.deepEqual(JSON.parse(session.sent[1].content), { v: 1, pubkeys: [pk(4)], shown: [pk(3)] });
  assert.ok(find(tree, (n) => n.type === "tr" && n.props["data-status"]).some((r) => /agent-one/.test(text(r))), "restored");
  p.stop();
});

test("Team status: a member sees only the hidden-agents count, with no controls", async () => {
  const p = page({ react: true, statuses: allInstalled(), session: teamSession("member") });
  p.view();
  await settle();
  const tree = p.view();
  const table = find(tree, (n) => n.type === "table")[0];
  assert.deepEqual(find(table, (n) => n.type === "th" && n.props.scope === "col").map(text), ["Name", "Status", "Mobile", "Linear", "Details", "Last update"]);
  const section = text(find(tree, (n) => n.props?.["data-el-section"] === "team-status")[0]);
  assert.match(section, /Showing people only\. 1 agent hidden\./);
  assert.doesNotMatch(section, /Manage|Hide agents|Agents showing up here/);
  for (const a of ["hide-agents", "manage-agents", "save-agents"]) assert.equal(find(tree, (n) => n.props?.["data-el-action"] === a).length, 0);
  p.stop();
});

test("a new member's delayed bot profile removes only that key from the open team table", async () => {
  const session = teamSession("owner");
  let deliver;
  session.observe = (filters) => {
    let latest;
    return {
      snapshot: () => ({ events: [latest] }),
      subscribe(listener) {
        deliver = (event) => {
          assert.ok(filters.some((f) => f.kinds.includes(event.kind) && f.authors?.includes(event.pubkey)));
          latest = { ...event, created_at: Math.floor(Date.now() / 1000) };
          session.events.push(latest);
          listener();
        };
        return () => {};
      },
    };
  };
  const p = page({ react: true, statuses: allInstalled(), session });
  const names = async () => {
    p.view();
    await settle();
    return find(p.view(), (n) => n.type === "tr" && n.props["data-status"]).map(nameOf);
  };
  try {
    const initial = await names();
    session.events.push(ev(pk(5), PROFILE_KIND, [], JSON.stringify({ name: "Cat" })));
    deliver(ev(RELAY, ROSTER_KIND, [...session.events[0].tags, ["member", pk(5), "member"]]));
    assert.equal((await names()).filter((name) => name === "Cat").length, 2);
    deliver(ev(pk(5), PROFILE_KIND, [], JSON.stringify({ name: "Cat", bot: true })));
    assert.deepEqual(await names(), initial);
  } finally {
    p.stop();
  }
});
