// Sprint tracks: the Sprint action, the Sprint section and the admins' Settings are drawn only for the people they are
// for; a sprint posts to the track's private channel (any private sprint-<track> channel, with the default format until
// an admin saves one in its canvas), edits that period's post when pressed again, starts a new post on the viewer's
// local Monday, and never posts in the standups channel.
// A zone west of UTC, so the local week and the UTC week part on Sunday evening and Monday is the viewer's own.
process.env.TZ = "America/Los_Angeles";
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement, ReactNode } from "react";
import type { Root } from "react-dom/client";
import { button, host, present } from "./helpers.ts";
import type { Props, Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily", GROWTH = "chan-growth", SCOPE = "wss://relay.test";
const COOP = "15ddc3379dcf9aaff50de64f4a777f40336b4db3d76e06c4b904184d5cf888eb";
const COOP_DUPLICATE = "fc083ceeb69f4eba4870a9ff262bba626dadbadc23c2c82fbd88eac459a6da96";
const NICO = "2426e90807d1652f60febea5042bc2ba18899e12fbc439d8a7e5429354e6287c";
const ANN = "a".repeat(64), BOB = "b".repeat(64), CARL = "c".repeat(64);
const noop = () => () => {};

const mounted = new Set<Root>();
after(async () => { for (const root of mounted) await act(async () => root.unmount()); });

async function mount(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return container;
}
const flush = () => act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
const click = (el: Element | null | undefined) =>
  act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));
function setValue(element: Element | null | undefined, value: string) {
  const target = present(element);
  present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")).set).call(target, value);
  target.dispatchEvent(new window.Event("input", { bubbles: true }));
}
const buttonNamed = (root: ParentNode, text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.includes(text));

/** Buzz's ui controls as the tests fake them: plain elements; the dialog draws its contents only while open. */
const ui = {
  Button: (props: Readonly<{ children?: ReactNode; disabled?: boolean; onClick?: () => void }>) =>
    h("button", { type: "button", "data-ui": "", disabled: props.disabled, onClick: props.onClick }, props.children),
  Input: (props: Readonly<{ value?: string; onValueChange?: (value: string) => void }>) =>
    h("input", { value: props.value, onChange: (e: { target: { value: string } }) => props.onValueChange?.(e.target.value) }),
  Field: (props: Readonly<{ label: ReactNode; children?: ReactNode }>) => h("label", null, props.label, props.children),
  Switch: () => null,
  Dialog: (props: Readonly<{ open: boolean; title: ReactNode; children?: ReactNode; actions?: ReactNode }>) =>
    props.open ? h("div", { role: "dialog", "data-ui-dialog": "" }, h("h2", null, props.title), props.children, props.actions) : null,
};

type Event = Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>;

/** A community where viewer is signed in: #team-daily (everyone) and Growth's private sprint channel (growth members),
 * made by hand in Buzz: no description, and a canvas with notes of its own but no format. */
function community(viewer: string, growth: readonly string[]) {
  const sent: string[][] = [], edited: string[][] = [], created: unknown[] = [], added: string[][] = [], changes: unknown[][] = [];
  const canvases = new Map<string, Readonly<{ id: string; content: string }>>([[GROWTH, { id: "cv-0", content: "# Growth\n\nOur notes." }]]);
  const saves: unknown[][] = [];
  let events: Event[] = [];
  const channels = { channels: [
    { id: DAILY, name: "team-daily", members: [...new Set([ANN, BOB, CARL, COOP, NICO, viewer])] },
    { id: GROWTH, name: "sprint-growth", visibility: "private", private: true, members: [...growth] },
  ] };
  const profiles = new Map([[ANN, { name: "Ann" }], [BOB, { name: "Bob" }], [CARL, { name: "Carl" }], [COOP, { name: "Coop" }], [NICO, { name: "Nico" }]]);
  const session = {
    viewer,
    channels: { list: () => channels, subscribeList: noop, ensureList() {} },
    profiles: { subscribe: noop, snapshot: () => profiles, ensure: async () => {} },
    read: async (filters: readonly Readonly<{ "#h"?: readonly string[] }>[]) =>
      events.filter((e) => filters.some((f) => f["#h"]?.includes(e.tags.find((t) => t[0] === "h")?.[1] ?? ""))),
    messages: {
      send: (channelId: string, content: string) => {
        const id = "msg-" + (sent.length + 1);
        sent.push([channelId, content]);
        events = [...events, { id, pubkey: viewer, kind: 9, created_at: Math.floor(Date.now() / 1000), content, tags: [["h", channelId]] }];
        return id;
      },
      edit: (id: string, content: string) => {
        edited.push([id, content]);
        events = events.map((e) => e.id === id ? { ...e, content } : e);
        return id;
      },
    },
    canvas: {
      available: true,
      read: async (id: string) => canvases.get(id),
      save: async (id: string, content: string, expected: string | undefined) => {
        saves.push([id, content, expected]);
        const head = { id: "cv-" + saves.length, content };
        canvases.set(id, head);
        return head;
      },
    },
    channelCreation: { available: true, create: async (input: unknown) => { created.push(input); return "new-channel"; } },
    memberAdditions: { add: async (id: string, key: string) => { added.push([id, key]); } },
    memberAdministration: {
      available: true,
      refresh: async () => {},
      snapshot: () => ({ status: "ready", authority: { roles: { [CARL]: "member", [COOP]: "owner" } } }),
      run: async (id: string, change: unknown) => { changes.push([id, change]); },
    },
    subscribeIncoming: noop,
  };
  const connection = { status: "ready", scope: SCOPE, session };
  const registered = new Map<string, Registered>();
  const register = (item: Registered) => { registered.set(item.id, item); };
  plugin.apply(host({
    react: React,
    effect: () => {},
    reflect: { get: (name: string) => name === "ui" ? ui : undefined },
    conversation: { registerMessage() {}, registerAccessory: register, ui: { Workspace: () => null } },
    pages: { register },
    panels: { register, requestOpen: () => true },
    relay: { subscribe: noop, snapshot: () => connection },
    navigation: { open: async () => ({ status: "opened" }) },
    host: {},
  }));
  const draw = (id: string, props: Props = {}) => mount(h(present(registered.get(id)).component, props));
  return {
    sent, edited, created, added, changes, saves, session,
    composer: () => draw("daily-form", { channelId: DAILY, session, scope: SCOPE }),
    page: () => draw("daily"),
    today: () => draw("today", { target: "enrichlayer.standups:today" }),
  };
}

async function postSprint(composer: HTMLElement, objectives: string) {
  await click(buttonNamed(composer, "Sprint"));
  const dialog = present(composer.querySelector("dialog[aria-label=Sprint]"));
  assert.ok(dialog.hasAttribute("open"));
  await flush();
  await act(async () => setValue(dialog.querySelector("textarea"), objectives));
  await click(buttonNamed(dialog, "Post to sprint-growth"));
  await flush();
  assert.ok(!dialog.hasAttribute("open"), "the dialog closes once the sprint is delivered");
  return dialog;
}

test("someone in no sprint track and no admin sees no Sprint action, no Sprint section and no Settings", async () => {
  const run = community(ANN, [BOB, CARL]);
  const composer = await run.composer();
  assert.ok(buttonNamed(composer, "Check in"), "the composer is drawn");
  assert.equal(buttonNamed(composer, "Sprint"), undefined);
  assert.equal(composer.querySelector("dialog[aria-label=Sprint]"), null);
  const page = await run.page();
  await flush();
  assert.equal(page.querySelector(".el-sprints"), null);
  assert.equal(buttonNamed(page, "Settings"), undefined);
  assert.doesNotMatch(page.textContent ?? "", /Sprint/);
  const today = await run.today();
  await flush();
  assert.ok(today.querySelector(".el-today"), "the Today panel is drawn");
  assert.equal(today.querySelector(".el-sprints"), null);
  assert.doesNotMatch(today.textContent ?? "", /Sprint/);
});

test("a member of a hand-made sprint-growth (no description, no saved format) posts the default format to it, and pressing again edits it", async () => {
  const run = community(BOB, [BOB, CARL]);
  const composer = await run.composer();
  assert.equal(present(buttonNamed(composer, "Sprint")).querySelector("strong")?.textContent, "Sprint");
  await postSprint(composer, "Launch the pricing page");
  assert.equal(run.sent.length, 1);
  const [channelId, content] = present(run.sent[0]);
  assert.equal(channelId, GROWTH);
  assert.match(present(content), /^\*\*Sprint · week of \d{4}-\d{2}-\d{2}\*\*\n\n\*\*Weekly objectives\*\*\nLaunch the pricing page$/);

  // Again the same week: the form opens with the posted sprint and edits it.
  await click(buttonNamed(composer, "Sprint"));
  await flush();
  const dialog = present(composer.querySelector("dialog[aria-label=Sprint]"));
  assert.match(dialog.querySelector("h2")?.textContent ?? "", /^Update sprint · Growth$/);
  assert.equal(dialog.querySelector("textarea")?.value, "Launch the pricing page");
  assert.deepEqual([...dialog.querySelectorAll("label")].map((l) => l.firstChild?.textContent),
    ["Weekly objectives", "Blockers / dependencies", "Notes"], "the default format");
  await act(async () => setValue(dialog.querySelectorAll("textarea")[1], "Design review on Wednesday"));
  await click(buttonNamed(dialog, "Post to sprint-growth"));
  await flush();
  assert.equal(run.sent.length, 1, "no second post");
  assert.equal(run.edited.length, 1);
  assert.equal(present(run.edited[0])[0], "msg-1");
  assert.match(present(present(run.edited[0])[1]), /\*\*Blockers \/ dependencies\*\*\nDesign review on Wednesday$/);
  assert.ok(run.sent.every(([id]) => id !== DAILY) && run.edited.every(([id]) => id !== DAILY), "nothing lands in #team-daily");

  // The team sees it in the Today panel and on the page; a teammate who has not posted reads "not posted yet".
  for (const view of [await run.today(), await run.page()]) {
    await flush();
    const section = present(view.querySelector(".el-sprints"));
    const rows = [...section.querySelectorAll("li")].map((li) => li.textContent);
    assert.deepEqual(rows.map((r) => r?.startsWith("Bob") ? "Bob" : r), ["Bob", "Carlnot posted yet"]);
    assert.match(section.textContent ?? "", /Launch the pricing page/);
  }
});

test("the sprint week starts on the viewer's local Monday: Sunday night's sprint is last week's, Monday's is new", async () => {
  // Sunday Dec 13, 2026, 11:30 PM in Los Angeles (already Monday 07:30 in UTC).
  const sunday = new Date(2026, 11, 13, 23, 30);
  assert.equal(sunday.toISOString(), "2026-12-14T07:30:00.000Z");
  mock.timers.enable({ apis: ["Date"], now: sunday });
  try {
    const run = community(CARL, [BOB, CARL]);
    const composer = await run.composer();
    await postSprint(composer, "Close the Q4 report");
    assert.match(present(present(run.sent[0])[1]), /^\*\*Sprint · week of 2026-12-07\*\*/);

    // 31 minutes later it is Monday here: a new week, so a new post, with last week's shown above the form.
    mock.timers.setTime(+new Date(2026, 11, 14, 0, 1));
    await click(buttonNamed(composer, "Sprint"));
    await flush();
    const dialog = present(composer.querySelector("dialog[aria-label=Sprint]"));
    assert.match(dialog.querySelector("h2")?.textContent ?? "", /^Sprint · Growth$/);
    assert.equal(dialog.querySelector("textarea")?.value, "");
    assert.match(present(dialog.querySelector(".el-sprint-reference")).textContent ?? "", /Last sprint.*Close the Q4 report/s);
    await act(async () => setValue(dialog.querySelector("textarea"), "Start the Q1 plan"));
    await click(buttonNamed(dialog, "Post to sprint-growth"));
    await flush();
    assert.equal(run.edited.length, 0, "last week's sprint is not edited");
    assert.equal(run.sent.length, 2);
    assert.match(present(present(run.sent[1])[1]), /^\*\*Sprint · week of 2026-12-14\*\*/);
    assert.ok(run.sent.every(([id]) => id === GROWTH));
  } finally { mock.timers.reset(); }
});

test("Settings is on the Standups page for the three admins only, matched by key", async () => {
  for (const [viewer, admin] of [[COOP, true], [COOP_DUPLICATE, true], [NICO, true], [BOB, false], [ANN, false]] as const) {
    const run = community(viewer, [BOB, CARL]);
    const page = await run.page();
    await flush();
    assert.equal(!!buttonNamed(page, "Settings"), admin, viewer.slice(0, 6) + (admin ? " is an admin" : " is not an admin"));
  }
});

async function openSettings(run: ReturnType<typeof community>) {
  const page = await run.page();
  await flush();
  await click(button(buttonNamed(page, "Settings")));
  await flush();
  return present(page.querySelector("[data-ui-dialog]"));
}
const choose = (select: Element | null | undefined, value: string) => act(async () => {
  const target = present(select);
  present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")).set).call(target, value);
  target.dispatchEvent(new window.Event("change", { bubbles: true }));
});

test("Settings lists everyone in #team-daily with their track (None by default), and each track's format and people", async () => {
  const run = community(COOP, [BOB, CARL, COOP]);
  const dialog = await openSettings(run);
  assert.match(present(dialog.querySelector("h2")).textContent ?? "", /^Sprint tracks$/);
  const people = [...dialog.querySelectorAll("section[aria-label=People] li")].map((li) => [...li.children].map((c) => c.textContent));
  assert.deepEqual(people, [["Ann", "None"], ["Bob", "Growth"], ["Carl", "Growth"], ["Coop", "Growth"], ["Nico", "None"]]);
  const growth = present(dialog.querySelector("section[aria-label=Growth]"));
  assert.equal(present(growth.querySelector<HTMLSelectElement>("select[aria-label=Cadence]")).value, "weekly", "the default format until one is saved");
  assert.equal(present(growth.querySelector("textarea")).value, "Weekly objectives\nBlockers / dependencies\nNotes");
  assert.deepEqual([...growth.querySelectorAll("li > span")].map((s) => s.textContent), ["Bob", "Carl", "Coop"]);
  assert.deepEqual([...present(growth.querySelector<HTMLSelectElement>("select[aria-label='Add people']")).options].map((o) => o.textContent),
    ["Choose someone", "Ann", "Nico"]);
  assert.doesNotMatch(dialog.textContent ?? "", /\bteams?\b(?!-)/i, "tracks, not teams");
});

test("an admin saves a track's format in its canvas (the rest kept), and the track's Sprint then uses it", async () => {
  const run = community(COOP, [BOB, CARL, COOP]);
  const dialog = await openSettings(run);
  const growth = present(dialog.querySelector("section[aria-label=Growth]"));
  await choose(growth.querySelector("select[aria-label=Cadence]"), "biweekly");
  await act(async () => setValue(growth.querySelector("textarea"), "Goals\nRisks"));
  await click(buttonNamed(growth, "Save format"));
  await flush();
  assert.equal(run.saves.length, 1);
  const [id, canvas, expected] = present(run.saves[0]);
  assert.deepEqual([id, expected], [GROWTH, "cv-0"]);
  assert.match(String(canvas), /^# Growth\n\nOur notes\.\n\n## Sprint format\nSet in Standups → Settings\.\n\n- Cadence: Every two weeks, from \d{4}-\d{2}-\d{2}\n- Sections: Goals; Risks$/);
  assert.match(growth.textContent ?? "", /Saved the format of #sprint-growth/);

  // A member's Sprint now has the track's sections and posts for its two weeks.
  const member = community(BOB, [BOB, CARL, COOP]);
  member.session.canvas.save(GROWTH, String(canvas), "cv-0");
  const composer = await member.composer();
  await flush();
  await click(buttonNamed(composer, "Sprint"));
  await flush();
  const sprint = present(composer.querySelector("dialog[aria-label=Sprint]"));
  assert.deepEqual([...sprint.querySelectorAll("label")].map((l) => l.firstChild?.textContent), ["Goals", "Risks"]);
  await act(async () => setValue(sprint.querySelector("textarea"), "Ship it"));
  await click(buttonNamed(sprint, "Post to sprint-growth"));
  await flush();
  assert.match(present(present(member.sent[0])[1]), /^\*\*Sprint · two weeks from \d{4}-\d{2}-\d{2}\*\*\n\n\*\*Goals\*\*\nShip it$/);
});

test("an admin adds and removes a track's people from Settings through Buzz's own membership calls", async () => {
  const run = community(COOP, [BOB, CARL, COOP]);
  const dialog = await openSettings(run);
  const growth = present(dialog.querySelector("section[aria-label=Growth]"));
  await choose(growth.querySelector("select[aria-label='Add people']"), ANN);
  await click(buttonNamed(growth, "Add"));
  await flush();
  assert.deepEqual(run.added, [[GROWTH, ANN]]);
  assert.match(growth.textContent ?? "", /Added Ann to #sprint-growth/);
  const carl = present([...growth.querySelectorAll("li")].find((li) => li.textContent?.startsWith("Carl")));
  await click(buttonNamed(carl, "Remove"));
  await flush();
  assert.deepEqual(run.changes, [[GROWTH, { pubkey: CARL, expectedRole: "member", role: "remove" }]]);
  assert.match(growth.textContent ?? "", /Removed Carl from #sprint-growth/);
});

test("an admin creates a track: just its private sprint-<track> channel, nothing stored elsewhere", async () => {
  const run = community(COOP, [BOB, CARL, COOP]);
  const dialog = await openSettings(run);
  const create = present(dialog.querySelector("section[aria-label='New sprint track']"));
  await act(async () => setValue(create.querySelector("input"), "Growth"));
  assert.ok(button(buttonNamed(create, "Create #sprint-growth")).disabled, "a taken name is refused");
  await act(async () => setValue(create.querySelector("input"), "Content Ops"));
  await click(buttonNamed(create, "Create #sprint-content-ops"));
  await flush();
  assert.deepEqual(run.created, [{ name: "sprint-content-ops", visibility: "private" }]);
  assert.equal(run.saves.length, 0, "no format is written: a new track has the default");
  assert.match(create.textContent ?? "", /Created #sprint-content-ops/);
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  assert.deepEqual(keys, ["enrichlayer.plugin-version:enrichlayer.standups"], "no store of its own");
});
