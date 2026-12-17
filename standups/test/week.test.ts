// The week card of the Today panel (src/week.ts, src/today-panel.ts): each person's Monday to Friday from the
// channel's posts since Monday, by the roster's day rule, shown on hover or focus and described to screen readers.
// Times are UTC on this device; people's own time zones come from their profiles.
process.env.TZ = "UTC";
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import type { Root } from "react-dom/client";
import { host, html, present } from "./helpers.ts";
import type { Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
const RealDate = Date;
let clockMs = RealDate.UTC(2026, 11, 9, 15, 0); // Wednesday, December 9
// The fixed clock: Date with no arguments is clockMs; with any, the real Date.
class FixedDate extends RealDate {
  constructor();
  constructor(value: number | string | Date);
  constructor(year: number, monthIndex: number, date?: number, hours?: number, minutes?: number, seconds?: number, ms?: number);
  constructor(...args: [] | [number | string | Date] | [number, number, number?, number?, number?, number?, number?]) {
    if (args.length === 0) super(clockMs);
    else if (args.length === 1) super(args[0]);
    else super(...args);
  }
  static override now() { return clockMs; }
}
Object.assign(globalThis, { Date: FixedDate });

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily";
const VIEWER = "a".repeat(64);
const SCOPE = "https://community.test:" + VIEWER;
const nothing = () => () => {};
const mounted = new Set<Root>();
after(async () => { for (const root of mounted) await act(async () => root.unmount()); });

const at = (day: number, hour: number, minute = 0) => RealDate.UTC(2026, 11, day, hour, minute) / 1000;
const post = (id: string, pubkey: string, created_at: number, content = "**Today**\nShip\n\n**Blockers**\nNone") => ({ id, pubkey, kind: 9, created_at, content, tags: [["h", DAILY]] });
/** A profile as the tests give one: a name, and a time zone. */
type Profile = Readonly<{ name: string; tz?: string }>;
/** A post as a relay read answers it. */
type Post = ReturnType<typeof post>;
/** A navigation target and a panel request, as the fakes capture them. */
type Target = Readonly<{ kind: string; messageId: string; detail: Readonly<{ target: string }> }>;
type Request = Readonly<{ target: string; channelId: string }>;
const people: Readonly<Record<string, Profile>> = { [VIEWER]: { name: "Ana Ruiz" }, "pk-bo": { name: "Bo Lind" }, "pk-cy": { name: "Cy Moss" } };

/** The Today panel for a session whose reads answer `posts` (both the roster's and the week's), once settled. */
async function panel(posts: readonly Post[], { profiles = people, scope = SCOPE, host: services = {}, tabs = true, component = "today", target = "enrichlayer.standups:today" }:
  { profiles?: Readonly<Record<string, Profile>>; scope?: string; host?: object; tabs?: boolean; component?: string; target?: string } = {}) {
  const reads: Readonly<Record<string, unknown>>[] = [], requests: Request[] = [], opened: Target[] = [];
  const profileMap = new Map(Object.entries(profiles));
  const channels = { channels: [{ id: DAILY, name: "team-daily", members: Object.keys(profiles), viewerMembership: { joined: true } }] };
  const session = { viewer: VIEWER, channels: { list: () => channels, subscribeList: nothing, ensureList() {} },
    profiles: { subscribe: nothing, snapshot: () => profileMap, ensure: () => Promise.resolve() },
    read: async (filters: Readonly<Record<string, unknown>>[]) => { reads.push(present(filters[0])); return posts; } };
  const connection = { status: "ready", scope, session };
  const registered: Record<string, Registered> = {};
  plugin.apply(host({ react: React, effect: () => {}, host: services, relay: { subscribe: nothing, snapshot: () => connection },
    conversation: { registerMessage() {}, registerAccessory() {}, ui: { Workspace: () => null } }, pages: { register() {} },
    panels: { register: (p: Registered) => { registered[p.id] = p; }, ...(tabs ? { requestOpen: (request: Request) => { requests.push(request); return true; } } : {}) },
    navigation: { open: async (t: Target) => { opened.push(t); return { status: "opened" }; } } }));
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(h(present(registered[component]).component, { target, close() {} })));
  await act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
  return { container, reads, requests, opened, registered, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
/** Each person's week as screen readers hear it (the row's aria-describedby). */
const described = (container: HTMLElement) => Object.fromEntries([...container.querySelectorAll(".el-today-row")].map((row) =>
  [present(row.querySelector(".el-today-name")).textContent, container.querySelector("#" + CSS.escape(row.getAttribute("aria-describedby")))?.textContent]));
const CSS = { escape: (id: string | null) => present(id).replace(/([^\w-])/g, "\\$1") };

test("the week's read: the channel's posts since Monday (less 26 hours for people ahead), at most 500", async () => {
  const view = await panel([]);
  const week = view.reads.find((filter) => filter.limit === 500);
  assert.deepEqual(week, { kinds: [9, 40002, 40003, 5], "#h": [DAILY], since: at(7, 0) - 26 * 3600, limit: 500 });
  await view.unmount();
});

test("a Wednesday: checked in, missed, today open and days to come, with a blocker's red mark", async () => {
  const view = await panel([
    post("1", "pk-bo", at(7, 9)), post("2", "pk-bo", at(9, 9), "**Today**\nShip\n\n**Blockers**\nWaiting on review"),
    post("3", VIEWER, at(8, 9)),
  ]);
  assert.deepEqual(described(view.container), {
    "Bo Lind": "This week, Dec 7 to 11: 2 of 3 days. Mon checked in 9:00 AM, not checked out; Tue did not check in; Wed checked in 9:00 AM, not checked out, reported a blocker; Thu still to come; Fri still to come.",
    "Ana Ruiz (you)": "This week, Dec 7 to 11: 1 of 3 days. Mon did not check in; Tue checked in 9:00 AM, not checked out; Wed today, not checked in yet; Thu still to come; Fri still to come.",
    "Cy Moss": "This week, Dec 7 to 11: 0 of 3 days. Mon did not check in; Tue did not check in; Wed today, not checked in yet; Thu still to come; Fri still to come.",
  });
  await view.unmount();
});

test("a Monday morning: a post from a person's Sunday evening, in their time zone, is not Monday's", async () => {
  clockMs = RealDate.UTC(2026, 11, 7, 9, 0);
  try {
    const profiles = { [VIEWER]: { name: "Ana Ruiz" }, "pk-bo": { name: "Bo Lind", tz: "America/Los_Angeles" } };
    // 07:00 UTC on Monday is 23:00 on Sunday in Los Angeles.
    const view = await panel([post("1", "pk-bo", at(7, 7)), post("2", VIEWER, at(7, 8))], { profiles });
    assert.deepEqual(described(view.container), {
      "Ana Ruiz (you)": "This week, Dec 7 to 11: 1 of 1 days. Mon checked in 8:00 AM, not checked out; Tue still to come; Wed still to come; Thu still to come; Fri still to come.",
      "Bo Lind": "This week, Dec 7 to 11: 0 of 1 days. Mon today, not checked in yet; Tue still to come; Wed still to come; Thu still to come; Fri still to come.",
    });
    await view.unmount();
  } finally { clockMs = RealDate.UTC(2026, 11, 9, 15, 0); }
});

test("a Friday night: where it is already Saturday, Friday is missed, not open", async () => {
  clockMs = RealDate.UTC(2026, 11, 11, 23, 30);
  try {
    const profiles = { [VIEWER]: { name: "Ana Ruiz" }, "pk-bo": { name: "Bo Lind", tz: "Pacific/Kiritimati" } };
    const view = await panel([], { profiles });
    const words = described(view.container);
    assert.match(present(words["Ana Ruiz (you)"]), /0 of 5 days\. .*; Fri today, not checked in yet\.$/);
    assert.match(present(words["Bo Lind"]), /0 of 5 days\. .*; Fri did not check in\.$/);
    await view.unmount();
  } finally { clockMs = RealDate.UTC(2026, 11, 9, 15, 0); }
});

test("a weekend check-in extends only that person’s week and empty weekends do not count", async () => {
  clockMs = RealDate.UTC(2026, 11, 13, 12, 0);
  try {
    const view = await panel([post("1", "pk-bo", at(7, 9)), post("2", "pk-bo", at(9, 9)), post("3", "pk-bo", at(12, 9)),
      post("4", "pk-bo", at(13, 0, 30), OUT)]);
    assert.equal(described(view.container)["Bo Lind"],
      "This week, Dec 7 to 12: 3 of 6 days. Mon checked in 9:00 AM, not checked out; Tue did not check in; Wed checked in 9:00 AM, not checked out; Thu did not check in; Fri did not check in; Sat checked in 9:00 AM, checked out 12:30 AM.");
    assert.match(described(view.container)["Cy Moss"] ?? "", /Dec 7 to 11: 0 of 5 days/);
    await view.unmount();
  } finally { clockMs = RealDate.UTC(2026, 11, 9, 15, 0); }
});

test("a week past the read limit: days before its oldest post are unknown, not missed", async () => {
  // 500 posts by someone else from Tuesday noon on: Monday and Tuesday cannot be known for the others.
  const busy = Array.from({ length: 500 }, (_, i) => post("x" + i, "pk-cy", at(8, 12) + i * 60, "chat"));
  const view = await panel([...busy, post("1", "pk-bo", at(9, 9))]);
  assert.equal(described(view.container)["Bo Lind"],
    "This week, Dec 7 to 11: 1 of 1 days. Mon unknown; Tue unknown; Wed checked in 9:00 AM, not checked out; Thu still to come; Fri still to come. Earlier days unknown.");
  await view.unmount();
});

test("the card shows after Buzz's rest on hover, at once on focus, and goes on leaving, blur and Escape, for both groups", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const view = await panel([post("1", "pk-bo", at(9, 9), "**Today**\nShip\n\n**Blockers**\nWaiting on review")]);
    const [bo, ana] = [...view.container.querySelectorAll(".el-today-row")].map(html);
    assert.equal(bo.tagName, "A");
    assert.equal(ana.tagName, "DIV");
    assert.equal(ana.getAttribute("tabindex"), "0", "a Not yet row takes focus for its week");
    const card = () => view.container.querySelector(".el-today-week");
    await act(async () => bo.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body })));
    assert.equal(card(), null);
    await act(async () => mock.timers.tick(300));
    assert.equal(present(card()).getAttribute("role"), "group");
    assert.equal(present(present(card()).querySelector(".el-today-week-head")).textContent, "Dec 7 to 11 · 1 of 3 days");
    assert.deepEqual([...present(card()).querySelectorAll("li:not(.el-today-days-legend)")].map(html).map((d) => [d.textContent, d.dataset.elState, !!d.querySelector(".el-today-day-blocker")]),
      [["Mon", "missed", false], ["Tue", "missed", false], ["Wed", "in", true], ["Thu", "future", false], ["Fri", "future", false]]);
    await act(async () => bo.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })));
    await act(async () => mock.timers.tick(75));
    assert.equal(card(), null);
    await act(async () => ana.focus());
    assert.equal(present(present(card()).querySelector(".el-today-week-head")).textContent, "Dec 7 to 11 · 0 of 3 days");
    await act(async () => ana.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    assert.equal(card(), null);
    await act(async () => bo.focus());
    assert.notEqual(card(), null);
    await act(async () => bo.blur());
    assert.equal(card(), null);
    await view.unmount();
  } finally {
    mock.timers.reset();
  }
});

test("in Vertical Int's roster, the card says check-ins outside Buzz are not counted, only when someone checked in that way", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const scope = "https://verticalint.communities.buzz.xyz:" + VIEWER;
    const roster = (rows: readonly object[]) => ({ runCommand: async () => JSON.stringify({ channel: DAILY, date: "2026-12-09", rows }) });
    const slack = await panel([], { scope, host: roster([{ id: "bo", keys: ["pk-bo"], name: "Bo Lind", first: at(9, 8) }]) });
    await act(async () => html(slack.container.querySelector(".el-today-row")).focus());
    assert.equal(present(slack.container.querySelector(".el-today-week p:last-child")).textContent, "Check-ins made outside Buzz are not counted.");
    await slack.unmount();
    const buzz = await panel([post("1", "pk-bo", at(9, 8))], { scope, host: roster([{ id: "bo", keys: ["pk-bo"], name: "Bo Lind", first: at(9, 8) }]) });
    await act(async () => html(buzz.container.querySelector(".el-today-row")).focus());
    assert.doesNotMatch(present(buzz.container.querySelector(".el-today-week")).textContent, /outside Buzz/);
    await buzz.unmount();
  } finally {
    mock.timers.reset();
  }
});

// ---- A person's tab beside Today ----------------------------------------------------------------------------------
const WEEK = [post("1", "pk-bo", at(7, 9)), post("2", "pk-bo", at(9, 9), "**Today**\nShip the export\n\n**Blockers**\nWaiting on review"),
  post("3", "pk-bo", at(9, 14), "**Checked out**")];
const click = (el: Element | null | undefined, init = {}) => act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init })));

test("a row's click opens the person's tab beside Today (both groups), and the same person again asks for the same tab", async () => {
  const view = await panel(WEEK);
  const [bo, ana] = [...view.container.querySelectorAll(".el-today-row")].map(html);
  await click(bo);
  await click(bo);
  assert.equal(ana.getAttribute("role"), "button");
  await click(ana);
  await act(async () => ana.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  const bo1 = { target: "enrichlayer.standups:person:pk-bo", channelId: DAILY };
  const ana1 = { target: "enrichlayer.standups:person:" + VIEWER, channelId: DAILY };
  assert.deepEqual(view.requests, [bo1, bo1, ana1, ana1]);
  assert.deepEqual(view.opened, [], "no standup is revealed");
  assert.notEqual(view.container.querySelector(".el-today-group"), null, "Today stays as it was");
  const person = present(view.registered.person);
  assert.deepEqual([person.id, person.keepOpen, person.addressable, present(person.matches)(bo1.target), present(person.matches)("enrichlayer.standups:person:")],
    ["person", true, true, true, false]);
  await view.unmount();
});

test("where Buzz cannot open a person's tab, a Not yet row is no button and a checked-in row reveals its standup", async () => {
  const view = await panel(WEEK, { tabs: false });
  const [bo, ana] = [...view.container.querySelectorAll(".el-today-row")].map(html);
  assert.equal(ana.getAttribute("role"), null);
  await click(bo);
  await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  assert.deepEqual(view.opened.map((t) => [t.messageId, t.detail.target]), [["2", "enrichlayer.standups:today"]]);
  await view.unmount();
});

test("a person's tab: name, the week's count, each day newest first with its standup, and Show in channel", async () => {
  const view = await panel(WEEK, { component: "person", target: "enrichlayer.standups:person:pk-bo" });
  const root = view.container;
  assert.equal(present(root.querySelector("h2")).textContent, "Bo Lind");
  assert.equal(present(root.querySelector(".el-today-person p")).textContent, "Dec 7 to 11 · 2 of 3 days");
  const days = [...root.querySelectorAll(".el-today-person-days > li")].map(html);
  assert.deepEqual(days.map((d) => [present(d.querySelector("h3")).textContent, d.dataset.elState]),
    [["Wednesday, Dec 9", "in"], ["Tuesday, Dec 8", "missed"], ["Monday, Dec 7", "in"]], "Thursday and Friday are not listed yet");
  assert.match(present(days[0].querySelector("p")).textContent, /^Checked in at .+ · Out .+$/);
  assert.match(present(days[0].querySelector(".el-daily")).textContent, /Ship the export.*Waiting on review/s, "drawn with the channel's card");
  assert.equal(present(days[1].querySelector("p")).textContent, "No standup.");
  await click(days[0].querySelector("a.el-today-show"));
  await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  assert.deepEqual(view.opened.map((t) => [t.kind, t.messageId, t.detail.target]), [["conversation", "2", "enrichlayer.standups:person:pk-bo"]]);
  await view.unmount();
  const ana = await panel(WEEK, { component: "person", target: "enrichlayer.standups:person:" + VIEWER });
  assert.deepEqual([...ana.container.querySelectorAll(".el-today-person-days > li p:first-of-type")].map((p) => p.textContent)[0], "Not checked in yet today.");
  await ana.unmount();
  const busy = Array.from({ length: 500 }, (_, i) => post("x" + i, "pk-cy", at(8, 12) + i * 60, "chat"));
  const partial = await panel([...busy, post("1", "pk-bo", at(9, 9))], { component: "person", target: "enrichlayer.standups:person:pk-bo" });
  assert.deepEqual([...partial.container.querySelectorAll(".el-today-person-days > li")].map(html).map((d) => d.dataset.elState), ["in", "unknown", "unknown"]);
  await partial.unmount();
});

// ---- Both halves of a day, and the card's links -------------------------------------------------------------------
const HALVES = [post("in1", "pk-bo", at(7, 9)), post("out1", "pk-bo", at(7, 18), "**Checked out**"), post("in3", "pk-bo", at(9, 9, 10))];

test("each day shows its check-in and its check-out, in marks and in words", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const view = await panel(HALVES);
    const bo = html(view.container.querySelector(".el-today-row"));
    await act(async () => bo.focus());
    const days = [...view.container.querySelectorAll(".el-today-week li:not(.el-today-days-legend)")].map(html);
    assert.deepEqual(days.map((d) => [d.dataset.elState, d.dataset.elOut, d.getAttribute("aria-label")]), [
      ["in", "yes", "Mon checked in 9:00 AM, checked out 6:00 PM"],
      ["missed", "no", "Tue did not check in"],
      ["in", "no", "Wed checked in 9:10 AM, not checked out"],
      ["future", "no", "Thu still to come"],
      ["future", "no", "Fri still to come"],
    ]);
    // Only a day's posts are links; a day without that post has a plain mark.
    assert.deepEqual(days.map((d) => [...d.querySelectorAll("a")].map((a) => a.getAttribute("aria-label"))),
      [["Mon check-in, 9:00 AM", "Mon check-out, 6:00 PM"], [], ["Wed check-in, 9:10 AM"], [], []]);
    assert.deepEqual([...view.container.querySelectorAll(".el-today-week-head + ol .el-today-days-legend span")].map((s) => s.textContent), [" ", "In", "Out"]);
    await view.unmount();
  } finally { mock.timers.reset(); }
});

test("a day's check-in and check-out reveal their messages in the channel, keeping the Today panel", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const view = await panel(HALVES);
    await act(async () => html(view.container.querySelector(".el-today-row")).focus());
    const [checkIn, checkOut] = [...view.container.querySelectorAll(".el-today-week a.el-today-day-link")].map(html);
    await click(checkIn);
    await click(checkOut);
    await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
    assert.deepEqual(view.opened.map((t) => [t.kind, t.messageId, t.detail.target]),
      [["conversation", "in1", "enrichlayer.standups:today"], ["conversation", "out1", "enrichlayer.standups:today"]]);
    assert.equal(checkOut.getAttribute("href"), "buzz://message/?channel=chan-daily&id=out1");
    await view.unmount();
  } finally { mock.timers.reset(); }
});

test("the card stays while the pointer moves from the row into it, and goes when the pointer leaves it", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const view = await panel(HALVES);
    const bo = html(view.container.querySelector(".el-today-row"));
    const card = () => view.container.querySelector(".el-today-week");
    await act(async () => bo.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body })));
    await act(async () => mock.timers.tick(300));
    const shown = present(card());
    await act(async () => bo.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: shown })));
    await act(async () => shown.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true, relatedTarget: bo })));
    await act(async () => mock.timers.tick(200));
    assert.equal(card(), shown, "still open over the card");
    await act(async () => shown.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })));
    await act(async () => mock.timers.tick(75));
    assert.equal(card(), null);
    await view.unmount();
  } finally { mock.timers.reset(); }
});

test("keyboard: Tab from the row into the card's links keeps it open; Escape closes it and returns to the row", async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  try {
    const view = await panel(HALVES);
    const bo = html(view.container.querySelector(".el-today-row"));
    await act(async () => bo.focus());
    const [checkIn] = [...view.container.querySelectorAll(".el-today-week a.el-today-day-link")].map(html);
    assert.equal(bo.compareDocumentPosition(checkIn) & window.Node.DOCUMENT_POSITION_FOLLOWING, window.Node.DOCUMENT_POSITION_FOLLOWING, "next in tab order");
    await act(async () => checkIn.focus());
    assert.notEqual(view.container.querySelector(".el-today-week"), null);
    assert.equal(document.activeElement, checkIn);
    await act(async () => checkIn.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    assert.equal(view.container.querySelector(".el-today-week"), null);
    assert.equal(document.activeElement, bo);
    await view.unmount();
  } finally { mock.timers.reset(); }
});

test("a person's tab shows a day's check-out with Show check-out in channel", async () => {
  const view = await panel(HALVES, { component: "person", target: "enrichlayer.standups:person:pk-bo" });
  const days = [...view.container.querySelectorAll(".el-today-person-days > li")].map(html);
  const monday = present(days.at(-1));
  assert.match(present(monday.querySelector("p")).textContent, /^Checked in at 9:00 AM · Out 6:00 PM$/);
  assert.deepEqual([...monday.querySelectorAll("a.el-today-show")].map((a) => a.textContent), ["Show in channel", "Show check-out in channel"]);
  assert.deepEqual([...present(days[0]).querySelectorAll("a.el-today-show")].map((a) => a.textContent), ["Show in channel"], "Wednesday has no check-out");
  await click(monday.querySelectorAll("a.el-today-show")[1]);
  await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  assert.deepEqual(view.opened.map((t) => [t.messageId, t.detail.target]), [["out1", "enrichlayer.standups:person:pk-bo"]]);
  await view.unmount();
});

// ---- A check-out stays paired with the check-in it closes (pairing.ts) ---------------------------------------------
const OUT = "**Checked out**\n\n**Today**\nDone\n\n**Blockers**\nNone";

test("a check-out after midnight is the day before's, where its check-in is: the new day has no check-out of its own", async () => {
  const view = await panel([
    // Bo checked in on Monday and out at 00:30 on Tuesday, then missed Tuesday.
    post("in1", "pk-bo", at(7, 9)), post("out1", "pk-bo", at(8, 0, 30), OUT),
    // Cy checked out on Tuesday evening without ever checking in: it closes nothing, so it counts on no day.
    post("out2", "pk-cy", at(8, 18), OUT),
  ]);
  const week = described(view.container);
  assert.equal(week["Bo Lind"], "This week, Dec 7 to 11: 1 of 3 days. Mon checked in 9:00 AM, checked out 12:30 AM; Tue did not check in; Wed today, not checked in yet; Thu still to come; Fri still to come.");
  assert.equal(week["Cy Moss"], "This week, Dec 7 to 11: 0 of 3 days. Mon did not check in; Tue did not check in; Wed today, not checked in yet; Thu still to come; Fri still to come.");
  await view.unmount();
});

test("today's roster does not count a check-out made after midnight, before the day's check-in", async () => {
  clockMs = RealDate.UTC(2026, 11, 9, 1, 0); // Wednesday 01:00
  try {
    const late = [post("in1", "pk-bo", at(8, 9)), post("out1", "pk-bo", at(9, 0, 30), OUT)];
    const before = await panel(late);
    assert.match(before.container.textContent ?? "", /0 of 3 checked in/);
    assert.doesNotMatch(before.container.textContent ?? "", /\d checked out/);
    await before.unmount();
    // Once Bo checks in and out on Wednesday, the pair counts.
    clockMs = RealDate.UTC(2026, 11, 9, 19, 0);
    const done = await panel([...late, post("in2", "pk-bo", at(9, 9)), post("out2", "pk-bo", at(9, 18), OUT)]);
    assert.match(done.container.textContent ?? "", /1 of 3 checked in · 1 checked out/);
    await done.unmount();
  } finally { clockMs = RealDate.UTC(2026, 11, 9, 15, 0); }
});
