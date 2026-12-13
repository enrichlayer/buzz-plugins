// Sprint Focus in Buzz (src/sprint-ui.ts, src/sprint-panel.ts), driven through the built plugin.js with a fake Buzz
// host and a fake Linear bridge in its window slot: the composer's Sprint focus form posts Buzz-only with a Copy link
// fallback, links the post through the bridge only after the relay confirmed it (never on a failed delivery, never with
// no single match), edits its own post in place, offers the kickoff's close-previous choice and reviewer note; the card,
// the claim Linear reads, the check-out reminder, the Sprint panel and the sidebar's window-only button.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import type { Root } from "react-dom/client";
import { host, present } from "./helpers.ts";
import type { Props, Registered } from "./helpers.ts";

process.env.TZ = "UTC";
const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

// A settable clock: Date with no arguments is clockMs; with any, the real Date.
const RealDate = Date;
let clockMs = RealDate.UTC(2026, 11, 19, 12, 0, 0);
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
const setClock = (iso: string) => { clockMs = RealDate.parse(iso); };

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily";
const VIEWER = "a".repeat(64);
const SCOPE = "https://community.test:" + VIEWER;
const SLOT = Symbol.for("enrichlayer.linear.sprint-focus.v1");
const TEAM_KEYS = Symbol.for("enrichlayer.linear.team-keys.v1");
const CLAIMS = Symbol.for("enrichlayer.standups.claims.v1");
const CHANGED = "enrichlayer.standups.integration.v1";
const nothing = () => () => {};
const mounted = new Set<Root>();
const disposers: (() => void)[] = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

type Post = Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>;
const post = (id: string, pubkey: string, iso: string, content: string): Post =>
  ({ id, pubkey, kind: 9, created_at: RealDate.parse(iso) / 1000, content, tags: [["h", DAILY]] });
type Item = { event: { id: string }; delivery: string; error?: string };

/**
 * A session with one standups channel; send and edit record and add to what reads answer. Its outbox is the one given,
 * else (confirm) one that reports the relay accepted every message, else none (Buzz's compatibility fallback). `read`
 * replaces the relay read; `tz` is the viewer's profile time zone.
 */
function makeSession({ posts = [] as Post[], members = [VIEWER, "pk-bo", "pk-cy"], outbox, confirm = true, tz, read }:
  { posts?: Post[]; members?: string[]; outbox?: object; confirm?: boolean; tz?: string; read?: () => Promise<readonly Post[]> } = {}) {
  const sent: string[][] = [], edited: string[][] = [];
  let events = [...posts];
  const accepted: Item[] = [];
  const confirming = { snapshot: () => accepted, subscribe: () => () => {}, observeSend: () => () => {} };
  const given = outbox ?? (confirm ? confirming : undefined);
  const names: Record<string, string> = { [VIEWER]: "Ana Ruiz", "pk-bo": "Bo Lind", "pk-cy": "Cy Moss" };
  const profiles = new Map(Object.entries(names).map(([key, name]) => [key, key === VIEWER && tz ? { name, tz } : { name }]));
  const channels = { channels: [{ id: DAILY, name: "team-daily", members, viewerMembership: { joined: true } }] };
  return {
    sent, edited,
    session: {
      viewer: VIEWER,
      channels: { list: () => channels, subscribeList: nothing, ensureList() {} },
      profiles: { subscribe: nothing, snapshot: () => profiles, ensure: () => Promise.resolve() },
      read: read ?? (async () => events),
      subscribeIncoming: nothing,
      ...(given ? { outbox: given } : {}),
      messages: {
        send: (channelId: string, content: string) => {
          const id = "msg-" + (sent.length + 1);
          sent.push([channelId, content]);
          events = [...events, { id, pubkey: VIEWER, kind: 9, created_at: Math.floor(clockMs / 1000), content, tags: [["h", channelId]] }];
          accepted.push({ event: { id }, delivery: "accepted" });
          return id;
        },
        edit: (id: string, content: string) => {
          edited.push([id, content]);
          events = [...events, { id: "edit-" + edited.length, pubkey: VIEWER, kind: 40003, created_at: Math.floor(clockMs / 1000), content, tags: [["h", DAILY], ["e", id]] }];
          accepted.push({ event: { id: "edit-" + edited.length }, delivery: "accepted" });
          return "edit-" + edited.length;
        },
      },
    },
  };
}
type Session = ReturnType<typeof makeSession>["session"];

/** Activates the plugin; returns its registrations, panel requests and what it copied. */
function activate(session: Session, { ui, sidebar }: { ui?: object; sidebar?: (card: Registered) => void } = {}) {
  const cleanups: unknown[] = [];
  const contributions: Record<string, Registered> = {};
  const panels: Record<string, Registered> = {};
  const copied: string[] = [];
  const requests: unknown[] = [];
  const connection = { status: "ready", scope: SCOPE, session };
  plugin.apply(host({
    react: React,
    effect: (fn: () => unknown) => cleanups.push(fn()),
    conversation: { registerMessage: (c: Registered) => { contributions[c.id] = c; }, registerAccessory: (c: Registered) => { contributions[c.id] = c; }, ui: { Workspace: () => null } },
    pages: { register() {} },
    panels: { register: (p: Registered) => { panels[p.id] = p; }, requestOpen: (request: unknown) => { requests.push(request); return true; } },
    relay: { subscribe: nothing, snapshot: () => connection },
    navigation: { open: async () => ({ status: "opened" }) },
    host: { writeClipboardText: async (value: string) => { copied.push(value); } },
    reflect: { get: (name: string) => name === "ui" ? ui : name === "sidebarSections" && sidebar ? { registerCard: sidebar } : undefined },
  }));
  disposers.push(() => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }));
  return { contributions, panels, copied, requests };
}

/** A fake Linear bridge: its context and every submission. */
type Submitted = Readonly<{ issueId: string; buzzMessageUrl: string; targetStateName: string; closePreviousIssueId?: string }>;
function bridge(cycles: object[]) {
  const submitted: Submitted[] = [];
  const slot = {
    getMySprintFocusContext: async () => ({ viewerName: "Ana Ruiz", teamKey: "ALL", cycles }),
    submitSprintFocusLink: async (args: Submitted) => {
      submitted.push(args);
      return { ok: true, issueIdentifier: "ALL-1825", linked: true, alreadyLinked: submitted.length > 1, movedTo: submitted.length > 1 ? undefined : args.targetStateName };
    },
  };
  Reflect.set(window, SLOT, slot);
  window.dispatchEvent(new window.Event(CHANGED));
  return { submitted, remove: () => { Reflect.deleteProperty(window, SLOT); window.dispatchEvent(new window.Event(CHANGED)); } };
}
const issue = (id: string, identifier: string, stateName: string, stateType: string, reviewerOutcome = false) =>
  ({ id, identifier, title: "Sprint focus: Ana Ruiz", url: "https://linear.app/acme/issue/" + identifier, stateName, stateType, reviewerOutcome });
const CYCLE5 = { id: "cy-5", number: 5, startsAt: "2026-12-09T00:00:00.000Z", endsAt: "2026-12-23T00:00:00.000Z" };
const CYCLE6 = { id: "cy-6", number: 6, startsAt: "2026-12-23T00:00:00.000Z", endsAt: "2027-01-06T00:00:00.000Z" };

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0)); });
const click = (el: Element | null | undefined) => act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));
function setValue(element: Element | null, value: string) {
  const area = present(element) as HTMLTextAreaElement;
  present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(area), "value")).set?.call(area, value);
  area.dispatchEvent(new window.Event("input", { bubbles: true }));
}
const byText = (root: ParentNode, selector: string, text: string) => [...root.querySelectorAll(selector)].find((el) => el.textContent?.includes(text));
const sprintDialog = (root: ParentNode) => present(root.querySelector("dialog.el-sprint-dialog"));
async function openForm(session: Session, options: Parameters<typeof activate>[1] = {}) {
  const run = activate(session, options);
  const view = await render(h(present(run.contributions["daily-form"]).component, { session, scope: SCOPE, channelId: DAILY } satisfies Props));
  assert.equal(view.container.querySelector("dialog.el-sprint-dialog"), null, "nothing is drawn until the form opens");
  await click(byText(view.container, ".el-daily-tools > button", "Sprint focus"));
  await flush();
  return { ...run, view, dialog: () => sprintDialog(view.container) };
}
async function fill(dialog: Element, values: Readonly<Record<string, string>>) {
  for (const [field, value] of Object.entries(values)) await act(async () => setValue(dialog.querySelector(`textarea[data-el-sprint-field="${field}"]`), value));
}
const ANSWERS = { "Sprint focus": "Billing retries", Why: "Churn from failed payments", Connections: "GRO-12, support", "Done looks like": "Retries live" };
/** A proposal's answers: Last sprint too, which a proposal requires unless First sprint is ticked. */
const PROPOSAL = { "Last sprint": "Shipped the importer", ...ANSWERS };
const footerButton = (dialog: Element, text: string) => present(byText(dialog, "footer button", text)) as HTMLButtonElement;

test("Buzz only: a proposal posts to the channel, and the person gets the post's link to copy into Linear by hand", async () => {
  setClock("2026-12-19T12:00:00Z");
  const { session, sent } = makeSession();
  const { dialog, copied, view } = await openForm(session);
  assert.equal(present(dialog().querySelector("h2")).textContent, "Sprint focus proposal");
  assert.match(present(dialog().querySelector(".el-sprint-banner")).textContent ?? "", /^Sprint Dec 23 – Jan 5 · Cycle 6 · Proposal due Monday, Dec 21, 23:59 your time$/);
  assert.match(present(dialog().querySelector(".el-sprint-linear")).textContent ?? "", /Linear isn’t connected here/);
  assert.deepEqual([...dialog().querySelectorAll("textarea")].map((t) => t.getAttribute("data-el-sprint-field")),
    ["Last sprint", "Sprint focus", "Why", "Connections", "Done looks like"]);
  const postButton = () => footerButton(dialog(), "Post to team-daily");
  assert.equal(postButton().disabled, true, "the required answers first");
  await fill(dialog(), { ...ANSWERS, Why: "" });
  assert.equal(postButton().disabled, true);
  await fill(dialog(), { Why: ANSWERS.Why });
  assert.equal(postButton().disabled, true, "Last sprint is required in a proposal unless First sprint is ticked");
  await fill(dialog(), { "Last sprint": "Shipped the importer", Why: "Why: twice" });
  await click(postButton());
  assert.equal(present(dialog().querySelector("[role=alert]")).textContent, "Remove repeated section headings from your answers.");
  await fill(dialog(), { Why: ANSWERS.Why });
  await click(postButton());
  await flush();
  assert.deepEqual(sent, [[DAILY, "**Sprint focus (Dec 23 – Jan 5)**\n\n**Last sprint:**\nShipped the importer\n\n**Sprint focus:**\nBilling retries\n\n" +
    "**Why:**\nChurn from failed payments\n\n**Connections:**\nGRO-12, support\n\n**Done looks like:**\nRetries live"]]);
  assert.equal(present(dialog().querySelector("h2")).textContent, "Sprint focus posted");
  assert.equal(present(dialog().querySelector("[data-el-sprint-outcome]")).getAttribute("data-el-sprint-outcome"), "absent");
  assert.equal(present(dialog().querySelector(".el-sprint-url")).textContent, "buzz://message/?channel=chan-daily&id=msg-1");
  await click(footerButton(dialog(), "Copy Buzz post link"));
  assert.deepEqual(copied, ["buzz://message/?channel=chan-daily&id=msg-1"]);
  await click(footerButton(dialog(), "Done"));
  assert.equal(view.container.querySelector("dialog.el-sprint-dialog"), null);
  await view.unmount();
});

test("First sprint: skipping the look-back leaves Last sprint out of the post", async () => {
  setClock("2026-12-19T12:00:00Z");
  const { session, sent } = makeSession();
  const { dialog, view } = await openForm(session);
  await click(byText(dialog(), "label", "First sprint — skip look-back")?.querySelector("input"));
  assert.equal(dialog().querySelector('textarea[data-el-sprint-field="Last sprint"]'), null);
  await fill(dialog(), ANSWERS);
  await click(footerButton(dialog(), "Post to team-daily"));
  await flush();
  assert.doesNotMatch(present(sent[0]?.[1]), /Last sprint/);
  await view.unmount();
});

test("with Linear: the post goes out first, then its link to the one matched issue; editing it adds nothing to Linear", async () => {
  setClock("2026-12-19T12:00:00Z");
  const linear = bridge([CYCLE5, { ...CYCLE6, issue: issue("i-6", "ALL-1825", "Todo", "unstarted"), ambiguousCount: 0 }]);
  try {
    const { session, sent, edited } = makeSession();
    const { dialog, view } = await openForm(session);
    assert.equal(present(dialog().querySelector(".el-sprint-linear")).textContent, "ALL-1825 · Todo → will move to In Review");
    await fill(dialog(), PROPOSAL);
    await click(footerButton(dialog(), "Post to team-daily"));
    await flush();
    assert.match(present(sent[0]?.[1]), /^\*\*Sprint focus \(Dec 23 – Jan 5\)\*\* · ALL-1825\n/);
    assert.deepEqual(linear.submitted, [{ issueId: "i-6", buzzMessageUrl: "buzz://message/?channel=chan-daily&id=msg-1", targetStateName: "In Review", closePreviousIssueId: undefined }]);
    assert.equal(present(dialog().querySelector("[data-el-sprint-outcome]")).textContent, "Linked to ALL-1825. Moved it to In Review.");
    await click(footerButton(dialog(), "Done"));
    // Reopened in the same window: the form has the post, and posting edits it in place.
    await click(byText(view.container, ".el-daily-tools > button", "Sprint focus"));
    await flush();
    assert.equal((present(dialog().querySelector('textarea[data-el-sprint-field="Sprint focus"]')) as HTMLTextAreaElement).value, "Billing retries");
    await fill(dialog(), { "Sprint focus": "Billing retries and dunning emails" });
    await click(footerButton(dialog(), "Update in team-daily"));
    await flush();
    assert.equal(sent.length, 1, "no second post");
    assert.deepEqual(edited.map(([id]) => id), ["msg-1"]);
    assert.equal(linear.submitted.length, 2);
    assert.equal(linear.submitted[1]?.buzzMessageUrl, linear.submitted[0]?.buzzMessageUrl, "the same link, which the bridge skips");
    assert.equal(present(dialog().querySelector("h2")).textContent, "Sprint focus updated");
    assert.match(present(dialog().querySelector("[data-el-sprint-outcome]")).textContent ?? "", /already has this post’s link/);
    await view.unmount();
  } finally { linear.remove(); }
});

test("a delivery the relay does not confirm writes nothing to Linear", async () => {
  setClock("2026-12-19T12:00:00Z");
  const linear = bridge([CYCLE5, { ...CYCLE6, issue: issue("i-6", "ALL-1825", "Todo", "unstarted"), ambiguousCount: 0 }]);
  try {
    let items: Item[] = [];
    const listeners = new Set<() => void>();
    const outbox = {
      snapshot: () => items,
      subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
      observeSend: () => () => {},
    };
    const { session, sent } = makeSession({ outbox });
    // The default confirming outbox is replaced by this one, which the test answers by hand.
    const send = session.messages.send;
    session.messages.send = (channelId: string, content: string) => { const id = send(channelId, content); items = [{ event: { id }, delivery: "sending" }]; return id; };
    const { dialog, view } = await openForm(session);
    await fill(dialog(), PROPOSAL);
    await click(footerButton(dialog(), "Post to team-daily"));
    await act(async () => { items = [{ event: { id: "msg-1" }, delivery: "failed", error: "rejected" }]; for (const listener of [...listeners]) listener(); });
    await flush();
    assert.equal(sent.length, 1);
    assert.deepEqual(linear.submitted, [], "zero Linear writes");
    assert.match(present(dialog().querySelector("[role=alert]")).textContent ?? "", /Couldn’t confirm delivery.*Linear was not changed/);
    await view.unmount();
  } finally { linear.remove(); }
});

test("two open Sprint Focus issues (or none) in Linear: the post stands, nothing is written, the form says so", async () => {
  setClock("2026-12-19T12:00:00Z");
  const linear = bridge([CYCLE5, { ...CYCLE6, issue: null, ambiguousCount: 2 }]);
  try {
    const { session, sent } = makeSession();
    const { dialog, view } = await openForm(session);
    assert.match(present(dialog().querySelector(".el-sprint-linear")).textContent ?? "", /Found 2 open Sprint Focus issues for this sprint in Linear, so none will be updated/);
    await fill(dialog(), PROPOSAL);
    await click(footerButton(dialog(), "Post to team-daily"));
    await flush();
    assert.equal(sent.length, 1);
    assert.doesNotMatch(present(sent[0]?.[1]), /ALL-/);
    assert.deepEqual(linear.submitted, []);
    assert.equal(present(dialog().querySelector("[data-el-sprint-outcome]")).getAttribute("data-el-sprint-outcome"), "unmatched");
    assert.ok(byText(dialog(), "footer button", "Copy Buzz post link"));
    await view.unmount();
  } finally { linear.remove(); }
});

test("kickoff: no look-back, the reviewer's note, and closing the previous sprint's issue checked by default", async () => {
  setClock("2026-12-23T10:00:00Z");
  const linear = bridge([
    { ...CYCLE5, issue: issue("i-5", "ALL-1700", "In Progress", "started"), ambiguousCount: 0 },
    { ...CYCLE6, issue: issue("i-6", "ALL-1825", "In Review", "started", true), ambiguousCount: 0 },
  ]);
  try {
    const proposal = post("p-1", VIEWER, "2026-12-19T09:00:00Z", "**Sprint focus (Dec 23 – Jan 5)** · ALL-1825\n\n**Sprint focus:**\nDraft focus\n\n**Why:**\nW\n\n**Connections:**\nC\n\n**Done looks like:**\nD");
    const { session, sent, edited } = makeSession({ posts: [proposal] });
    const { dialog, view } = await openForm(session);
    assert.equal(present(dialog().querySelector("h2")).textContent, "Sprint focus");
    assert.match(present(dialog().querySelector(".el-sprint-banner")).textContent ?? "", /Active focus$/);
    assert.equal(present(dialog().querySelector(".el-sprint-note")).textContent, "Reviewer adjusted your focus — review ALL-1825 before posting.");
    assert.equal(present(dialog().querySelector(".el-sprint-linear")).textContent, "ALL-1825 · In Review → will move to In Progress");
    assert.equal(dialog().querySelector('textarea[data-el-sprint-field="Last sprint"]'), null);
    // The kickoff starts from the person's own proposal, and posts a new message rather than editing the proposal.
    assert.equal((present(dialog().querySelector('textarea[data-el-sprint-field="Sprint focus"]')) as HTMLTextAreaElement).value, "Draft focus");
    const close = present(byText(dialog(), "label", "Also close previous sprint’s Linear issue (ALL-1700)")?.querySelector("input")) as HTMLInputElement;
    assert.equal(close.checked, true);
    await fill(dialog(), { "Sprint focus": "Final focus" });
    await click(footerButton(dialog(), "Post to team-daily"));
    await flush();
    assert.deepEqual([sent.length, edited.length], [1, 0]);
    assert.deepEqual(linear.submitted, [{ issueId: "i-6", buzzMessageUrl: "buzz://message/?channel=chan-daily&id=msg-1", targetStateName: "In Progress", closePreviousIssueId: "i-5" }]);
    await view.unmount();
  } finally { linear.remove(); }
});

test("check-out: the active sprint focus is a quiet reminder above the answers, and is never posted", async () => {
  setClock("2026-12-11T16:00:00Z");
  const focus = post("k-1", VIEWER, "2026-12-09T09:00:00Z", "**Sprint focus (Dec 9 – Dec 22)**\n\n**Sprint focus:**\n- Billing retries\n- Dunning emails\n\n**Why:**\nW\n\n**Connections:**\nC\n\n**Done looks like:**\nD");
  const { session, sent } = makeSession({ posts: [focus] });
  const run = activate(session);
  const view = await render(h(present(run.contributions["daily-form"]).component, { session, scope: SCOPE, channelId: DAILY }));
  await click(byText(view.container, ".el-daily-tools > button", "Check in"));
  await flush();
  assert.equal(view.container.querySelector(".el-sprint-reminder"), null, "not in the check-in");
  await click(byText(view.container, "footer button", "Cancel"));
  await click(byText(view.container, ".el-daily-tools > button", "Check out"));
  await flush();
  assert.equal(present(view.container.querySelector(".el-sprint-reminder")).textContent, "Sprint focus: Billing retries · Dunning emails");
  const [today, , blockers] = [...view.container.querySelectorAll("dialog.el-checkin:not(.el-sprint-dialog) textarea")];
  await act(async () => { setValue(present(today), "Shipped retries"); setValue(present(blockers), "None"); });
  await click(byText(view.container, "footer button", "Post to"));
  await flush();
  assert.deepEqual(sent, [[DAILY, "**Checked out**\n\n**Today**\nShipped retries\n\n**Blockers**\nNone"]]);
  await view.unmount();
});

test("the card: a Sprint Focus post draws its sprint, mode and issue; Standups claims it; a standup is not one", async () => {
  setClock("2026-12-19T12:00:00Z");
  const { session } = makeSession();
  const run = activate(session);
  const card = present(run.contributions["sprint-card"]);
  const content = "**Sprint focus (Dec 23 – Jan 5)** · ALL-1825\n\n**Sprint focus:**\nBilling retries GRO-12\n\n**Why:**\nChurn";
  const message = { channelId: DAILY, content, createdAt: RealDate.parse("2026-12-19T09:00:00Z") / 1000 };
  assert.equal(present(card.matches)(message), true);
  assert.equal(present(card.matches)({ ...message, threadRootId: "root" }), false);
  assert.equal(present(card.matches)({ ...message, channelId: "elsewhere" }), false);
  assert.equal(present(run.contributions["daily-card"].matches)(message), false, "not drawn as a standup");
  assert.equal((Reflect.get(window, CLAIMS) as (m: object) => boolean)(message), true, "Linear adds no previews under it");
  Reflect.set(window, TEAM_KEYS, Object.freeze({ workspace: "acme", keys: Object.freeze(["ALL", "GRO"]) }));
  window.dispatchEvent(new window.Event(CHANGED));
  try {
    const view = await render(h(card.component, { message }));
    assert.deepEqual([...view.container.querySelectorAll(".el-sprint-head > *")].map((el) => el.textContent), ["Sprint focus", "Dec 23 – Jan 5", "Proposal", "ALL-1825"]);
    assert.equal(present(view.container.querySelector("a.el-sprint-issue")).getAttribute("href"), "https://linear.app/acme/issue/ALL-1825");
    assert.deepEqual([...view.container.querySelectorAll("section .el-caption")].map((el) => el.textContent), ["Sprint focus", "Why"]);
    await view.unmount();
    const active = await render(h(card.component, { message: { ...message, createdAt: RealDate.parse("2026-12-23T09:00:00Z") / 1000 } }));
    assert.equal(present(active.container.querySelector(".el-sprint-badge")).textContent, "Active focus");
    await active.unmount();
  } finally {
    Reflect.deleteProperty(window, TEAM_KEYS);
  }
});

test("the Sprint panel: Upcoming during the hand-in window, submitted by time with On time or Late, Not yet by name", async () => {
  setClock("2026-12-22T12:00:00Z");
  const posts = [
    post("s-ana", VIEWER, "2026-12-19T09:00:00Z", "**Sprint focus (Dec 23 – Jan 5)** · ALL-1825\n\n**Sprint focus:**\nBilling retries"),
    post("s-bo", "pk-bo", "2026-12-22T08:00:00Z", "**Sprint focus**\n\n**Sprint focus:** Onboarding emails\n**Why:** activation"),
    post("c-cy", "pk-cy", "2026-12-22T09:00:00Z", "**Today**\nRoster work\n\n**Blockers**\nNone"),
    post("s-cy-old", "pk-cy", "2026-12-09T09:00:00Z", "**Sprint focus (Dec 9 – Dec 22)**\n\n**Sprint focus:**\nSearch relevance"),
  ];
  const { session } = makeSession({ posts });
  const run = activate(session);
  assert.deepEqual(Object.keys(run.panels).sort(), ["person", "sprint", "today"]);
  const sprintPanel = present(run.panels.sprint);
  assert.equal(present(sprintPanel.matches)("enrichlayer.standups:sprint"), true);
  assert.equal(sprintPanel.keepOpen, true);
  const view = await render(h(sprintPanel.component, { target: "enrichlayer.standups:sprint" }));
  await flush();
  const groups = () => [...view.container.querySelectorAll("section")].map((section) =>
    [present(section.querySelector("h3")).textContent, ...[...section.querySelectorAll(".el-today-name")].map((el) => el.textContent)]);
  assert.match(present(view.container.querySelector("h2")).textContent ?? "", /^Sprint Dec 23 – Jan 5/);
  assert.match(present(view.container.querySelector(".el-today-head p")).textContent ?? "", /^2 of 3 submitted · 1 late/);
  assert.deepEqual(groups(), [["Submitted · 2", "Ana Ruiz (you)", "Bo Lind"], ["Not yet · 1", "Cy Moss"]]);
  assert.deepEqual([...view.container.querySelectorAll("[data-el-sprint-time]")].map((el) => el.textContent), ["On time", "Late"]);
  assert.deepEqual([...view.container.querySelectorAll(".el-sprint-preview")].map((el) => el.textContent), ["Billing retries", "Onboarding emails"]);
  assert.equal(present(view.container.querySelector("a.el-sprint-row")).getAttribute("href"), "buzz://message/?channel=chan-daily&id=s-ana");
  // The current sprint: Cy's hand-typed focus from its first day counts there; a check-in never does.
  await click(byText(view.container, ".el-sprint-choice button", "Current"));
  assert.deepEqual(groups(), [["Submitted · 1", "Cy Moss"], ["Not yet · 2", "Ana Ruiz (you)", "Bo Lind"]]);
  await view.unmount();
  // The Today panel counts Cy's check-in, and not Ana's or Bo's sprint focus posts, as check-ins.
  const today = await render(h(present(run.panels.today).component, { target: "enrichlayer.standups:today" }));
  await flush();
  assert.deepEqual([...today.container.querySelectorAll("section")].map((section) => present(section.querySelector("h3")).textContent), ["Checked in · 1", "Not yet · 2"]);
  await today.unmount();
});

test("the sidebar shows its Sprint focus button only in the hand-in window and at kickoff", async () => {
  const Button = (props: Readonly<{ children?: unknown; variant?: string; disabled?: boolean; onClick?: () => void }>) =>
    h("button", { type: "button", "data-ui-btn": "", "data-variant": props.variant, disabled: props.disabled, onClick: props.onClick }, props.children as string);
  const cards: Registered[] = [];
  localStorage.setItem("enrichlayer.standups.reminders", JSON.stringify({ enabled: false }));
  const { session } = makeSession();
  activate(session, { ui: { Button }, sidebar: (card) => cards.push(card) });
  const card = present(cards[0]);
  const labels = async (iso: string) => {
    setClock(iso);
    const view = await render(h(card.component, { Row: () => null }));
    await flush();
    const shown = [...view.container.querySelectorAll("button[data-ui-btn]")].map((b) => [b.textContent, b.getAttribute("data-variant")]);
    await view.unmount();
    return shown;
  };
  assert.deepEqual(await labels("2026-12-16T10:00:00Z"), [["Check in", "prominent"], ["Check out", "subtle"]]);
  assert.deepEqual(await labels("2026-12-21T10:00:00Z"), [["Check in", "prominent"], ["Check out", "subtle"], ["Sprint focus", "prominent"]]);
  assert.deepEqual(await labels("2026-12-23T10:00:00Z"), [["Check in", "prominent"], ["Check out", "subtle"], ["Sprint focus", "subtle"]]);
  assert.equal(present((card as Registered & { actions?: readonly { id: string }[] }).actions?.[1]).id, "sprint");
  localStorage.clear();
});

test("a Buzz whose outbox cannot be followed sent the post, but nothing confirmed it: Linear is not written", async () => {
  setClock("2026-12-19T12:00:00Z");
  const linear = bridge([CYCLE5, { ...CYCLE6, issue: issue("i-6", "ALL-1825", "Todo", "unstarted"), ambiguousCount: 0 }]);
  try {
    const { session, sent } = makeSession({ confirm: false });
    const { dialog, view } = await openForm(session);
    await fill(dialog(), PROPOSAL);
    await click(footerButton(dialog(), "Post to team-daily"));
    await flush();
    assert.equal(sent.length, 1, "the post stands");
    assert.deepEqual(linear.submitted, [], "no Linear write without the relay's acceptance or echo");
    const outcome = present(dialog().querySelector("[data-el-sprint-outcome]"));
    assert.equal(outcome.getAttribute("data-el-sprint-outcome"), "unconfirmed");
    assert.match(outcome.textContent ?? "", /couldn’t confirm that the relay received the post/);
    assert.ok(byText(dialog(), "footer button", "Copy Buzz post link"));
    await view.unmount();
  } finally { linear.remove(); }
});

test("the viewer's profile time zone decides the phase: Wednesday in Bangkok is kickoff on a UTC device", async () => {
  setClock("2026-12-22T20:00:00Z");
  const linear = bridge([CYCLE5, { ...CYCLE6, issue: issue("i-6", "ALL-1825", "In Review", "started"), ambiguousCount: 0 }]);
  try {
    const bangkok = makeSession({ tz: "Asia/Bangkok" });
    const run = await openForm(bangkok.session);
    assert.equal(present(run.dialog().querySelector("h2")).textContent, "Sprint focus");
    assert.equal(present(run.dialog().querySelector(".el-sprint-linear")).textContent, "ALL-1825 · In Review → will move to In Progress");
    await run.view.unmount();
    // Without a profile time zone, the device's (UTC: still Tuesday) is the clock.
    const device = makeSession();
    const plain = await openForm(device.session);
    assert.equal(present(plain.dialog().querySelector("h2")).textContent, "Sprint focus proposal");
    await plain.view.unmount();
    // A profile time zone this device does not know falls back too.
    const unknown = makeSession({ tz: "Mars/Olympus_Mons" });
    const odd = await openForm(unknown.session);
    assert.equal(present(odd.dialog().querySelector("h2")).textContent, "Sprint focus proposal");
    await odd.view.unmount();
  } finally { linear.remove(); }
});

test("Post waits for the read of earlier posts, so an existing proposal is edited, never duplicated", async () => {
  setClock("2026-12-19T12:00:00Z");
  const existing = post("p-1", VIEWER, "2026-12-18T09:00:00Z", "**Sprint focus (Dec 23 – Jan 5)**\n\n**Last sprint:**\nL\n\n**Sprint focus:**\nOld focus\n\n**Why:**\nW\n\n**Connections:**\nC\n\n**Done looks like:**\nD");
  let answer: (posts: readonly Post[]) => void = () => {};
  const { session, sent, edited } = makeSession({ read: () => new Promise((resolve) => { answer = resolve; }) });
  const run = activate(session);
  const view = await render(h(present(run.contributions["daily-form"]).component, { session, scope: SCOPE, channelId: DAILY }));
  await click(byText(view.container, ".el-daily-tools > button", "Sprint focus"));
  const dialog = () => sprintDialog(view.container);
  await fill(dialog(), PROPOSAL);
  const waiting = footerButton(dialog(), "Checking your earlier posts…");
  assert.equal(waiting.disabled, true);
  await click(waiting);
  assert.equal(sent.length, 0, "nothing is sent while the read is out");
  await act(async () => answer([existing]));
  await flush();
  await click(footerButton(dialog(), "Update in team-daily"));
  await flush();
  assert.deepEqual([sent.length, edited.map(([id]) => id)], [0, ["p-1"]]);
  await view.unmount();
});

test("when earlier posts cannot be read, Post needs the person's word that there is no earlier post", async () => {
  setClock("2026-12-19T12:00:00Z");
  const { session, sent } = makeSession({ read: async () => { throw new Error("relay down"); } });
  const { dialog, view } = await openForm(session);
  assert.match(present(dialog().querySelector(".el-sprint-note[role=alert]")).textContent ?? "", /Couldn’t read your earlier posts/);
  await fill(dialog(), PROPOSAL);
  assert.equal(footerButton(dialog(), "Post to team-daily").disabled, true);
  await click(byText(dialog(), "label", "Post anyway")?.querySelector("input"));
  await click(footerButton(dialog(), "Post to team-daily"));
  await flush();
  assert.equal(sent.length, 1);
  await view.unmount();
});
