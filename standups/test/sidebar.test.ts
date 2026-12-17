// Compact Standups sidebar card tests: Check in and Check out from any conversation via sidebarSections.registerCard.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ComponentType, ReactElement, ReactNode } from "react";
import type { Root } from "react-dom/client";
import { host, present } from "./helpers.ts";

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

const DAILY = "chan-daily";
const subscribe = () => () => {};
const mounted = new Set<Root>();
const disposers: (() => void)[] = [];

after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

async function mount(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return {
    container,
    unmount: async () => {
      mounted.delete(root);
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

const flush = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const click = (el: Element | null | undefined) =>
  act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));

function setValue(element: HTMLTextAreaElement | null | undefined, value: string) {
  const target = present(element);
  present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")).set).call(target, value);
  target.dispatchEvent(new window.Event("input", { bubbles: true }));
}

type RegisteredCard = Readonly<{
  id: string;
  title: string;
  icon?: ReactNode;
  actions?: readonly Readonly<{ id: string; label: string; onSelect: () => void | Promise<void> }>[];
  component: ComponentType<{ Row: ComponentType<Record<string, unknown>> }>;
}>;

test("sidebar card: small Check in and Check out controls post and update standups from anywhere in Buzz", async (t) => {
  localStorage.setItem("enrichlayer.standups.reminders", JSON.stringify({ enabled: false }));
  t.after(() => localStorage.clear());
  const sent: string[][] = [];
  const edited: string[][] = [];
  const opened: unknown[] = [];
  let events: Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>[] = [];
  const channels = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-coop"] }] };
  const session = {
    viewer: "pk-coop",
    channels: { list: () => channels, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => new Map() },
    read: async () => events,
    messages: {
      send: (channelId: string, content: string) => {
        const id = `msg-${sent.length + 1}`;
        sent.push([channelId, content, id]);
        events = [...events, { id, pubkey: "pk-coop", kind: 9, created_at: Math.floor(Date.now() / 1000), content, tags: [["h", channelId]] }];
        return id;
      },
      edit: (id: string, content: string) => {
        edited.push([id, content]);
        events = events.map((e) => (e.id === id ? { ...e, content } : e));
        return id;
      },
    },
    subscribeIncoming: () => () => {},
  };
  const cards: RegisteredCard[] = [];
  const cleanups: unknown[] = [];
  const Button = (props: Readonly<{ children?: ReactNode; variant?: string; size?: string; disabled?: boolean; title?: string; onClick?: () => void }>) =>
    h("button", {
      type: "button",
      "data-ui-btn": "",
      "data-variant": props.variant,
      "data-size": props.size,
      disabled: props.disabled,
      title: props.title,
      onClick: props.onClick,
    }, props.children);

  const connection = { status: "ready", scope: "wss://relay.test:pk-coop", session };
  plugin.apply(host({
    react: React,
    effect: (fn: () => unknown) => cleanups.push(fn()),
    reflect: {
      get: (name: string) => {
        if (name === "sidebarSections") return { registerCard: (card: RegisteredCard) => cards.push(card) };
        if (name === "ui") return { Button };
        return undefined;
      },
    },
    conversation: { registerMessage() {}, registerAccessory() {}, ui: { Workspace: () => null } },
    pages: { register() {} },
    panels: {},
    relay: { subscribe, snapshot: () => connection },
    navigation: { open: (target: unknown) => { opened.push(target); return Promise.resolve({ status: "opened" }); } },
    host: {},
  }));
  disposers.push(() => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }));

  assert.equal(cards.length, 1);
  const card = present(cards[0]);
  assert.equal(card.id, "daily");
  assert.equal(card.title, "Standups");
  assert.equal(card.actions?.[0]?.id, "today");

  const view = await mount(h(card.component, { Row: () => null }));
  await flush();

  const buttons = () => [...view.container.querySelectorAll("button[data-ui-btn]")];
  assert.deepEqual(buttons().map((b) => [b.textContent, b.getAttribute("data-variant"), b.getAttribute("data-size")]), [
    ["Check in", "prominent", "sm"],
    ["Check out", "subtle", "sm"],
  ]);

  // 1. Click Check in -> opens dialog, post check-in
  await click(buttons()[0]);
  const dialog = present(view.container.querySelector("dialog.el-checkin"));
  assert.equal(dialog.hasAttribute("open"), true);
  const areas = [...dialog.querySelectorAll("textarea")];
  await act(async () => setValue(areas[0], "Ship Standups sidebar card"));
  await click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "No blockers"));
  await click([...dialog.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Post to ")));
  await flush();

  assert.equal(dialog.hasAttribute("open"), false);
  assert.equal(sent.length, 1);
  assert.match(present(sent[0]?.[1]), /\*\*Today\*\*\nShip Standups sidebar card/);
  assert.deepEqual(buttons().map((b) => [b.textContent, b.getAttribute("data-variant")]), [
    ["Check in ✓", "subtle"],
    ["Check out", "prominent"],
  ]);

  // 2. Click Check in ✓ again -> pre-fills and edits today's standup instead of posting a duplicate
  await click(buttons()[0]);
  await flush();
  assert.equal(present(dialog.querySelectorAll("textarea")[0]).value, "Ship Standups sidebar card");
  await act(async () => setValue(dialog.querySelectorAll("textarea")[0], "Ship Standups sidebar card + tests"));
  await click([...dialog.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Post to ")));
  await flush();
  assert.equal(sent.length, 1, "no duplicate post");
  assert.equal(edited.length, 1, "edited today's check-in");

  // 3. Click Check out -> posts Checked out and marks Check out ✓
  await click(buttons()[1]);
  await flush();
  await act(async () => setValue(dialog.querySelectorAll("textarea")[0], "Shipped Standups sidebar to Bleeding edge"));
  await click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "No blockers"));
  await click([...dialog.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Post to ")));
  await flush();

  assert.equal(sent.length, 2);
  assert.match(present(sent[1]?.[1]), /^\*\*Checked out\*\*/);
  assert.deepEqual(buttons().map((b) => [b.textContent, b.getAttribute("data-variant")]), [
    ["Check in ✓", "subtle"],
    ["Check out ✓", "subtle"],
  ]);

  // 4. Header action opens Standups / Today
  await card.actions?.[0]?.onSelect();
  assert.equal(opened.length, 1);

  await view.unmount();
});

test("reminders, status & Settings sidebar toggle: 10am orange -> 12pm red, 5pm orange -> 7pm red, and live sidebar show/hide", async (t) => {
  localStorage.clear();
  const { Context, Service } = await import("@deepseek-ai/cordis");

  class FakeSidebarSections extends Service {
    cards: RegisteredCard[] = [];
    constructor(root: InstanceType<typeof Context>) {
      super(root, "sidebarSections");
    }
    registerCard(card: RegisteredCard) {
      this.ctx.effect(() => {
        this.cards = [...this.cards, card];
        return () => {
          this.cards = this.cards.filter((c) => c !== card);
        };
      });
    }
  }

  // Start on Monday 2026-12-14 at 09:15 AM local
  let currentNow = new Date(2026, 11, 14, 9, 15, 0);
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(currentNow.getTime());
      else super(...(args as [number]));
    }
    static override now() {
      return currentNow.getTime();
    }
  }
  globalThis.Date = MockDate as DateConstructor;
  t.after(() => { globalThis.Date = RealDate; localStorage.clear(); });

  const channels = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-coop"] }] };
  let events: Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>[] = [];
  const session = {
    viewer: "pk-coop",
    channels: { list: () => channels, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => new Map() },
    read: async () => events,
    messages: {
      send: (channelId: string, content: string) => {
        const id = `msg-${events.length + 1}`;
        events = [...events, { id, pubkey: "pk-coop", kind: 9, created_at: Math.floor(Date.now() / 1000), content, tags: [["h", channelId]] }];
        return id;
      },
    },
    subscribeIncoming: () => () => {},
  };
  const connection = { status: "ready", scope: "wss://relay.test:pk-coop", session };

  const Switch = (props: Readonly<{ label: string; checked: boolean; onCheckedChange: (checked: boolean) => void }>) =>
    h("button", {
      type: "button",
      role: "switch",
      "aria-label": props.label,
      "aria-checked": String(props.checked),
      onClick: () => props.onCheckedChange(!props.checked),
    }, props.label);
  const Field = (props: Readonly<{ label: string; children?: ReactNode }>) =>
    h("label", { "data-field": props.label }, props.label, props.children);
  const Input = (props: Readonly<{ value: string; disabled?: boolean; onValueChange: (v: string) => void }>) =>
    h("input", { value: props.value, disabled: props.disabled, onChange: (e: { target: { value: string } }) => props.onValueChange(e.target.value) });
  const Button = (props: Readonly<{ children?: ReactNode; variant?: string; size?: string; disabled?: boolean; onClick?: () => void }>) =>
    h("button", { type: "button", "data-ui-btn": "", "data-variant": props.variant, disabled: props.disabled, onClick: props.onClick }, props.children);

  let settingsCard: Readonly<{ id: string; title: string; component: ComponentType }> | undefined;
  let accessoryComponent: ComponentType<{ channelId: string; scope: string; session: unknown }> | undefined;

  const root = new Context();
  const sidebar = new FakeSidebarSections(root);
  root.provide("ui", true);
  root.set("ui", { Switch, Field, Input, Button });
  root.provide("react", true);
  root.set("react", React);
  root.provide("conversation", true);
  root.set("conversation", {
    registerMessage() {},
    registerAccessory(acc: { component: ComponentType<{ channelId: string; scope: string; session: unknown }> }) {
      accessoryComponent = acc.component;
    },
    ui: { Workspace: () => null },
  });
  root.provide("pages", true);
  root.set("pages", { register() {} });
  root.provide("panels", true);
  root.set("panels", {});
  root.provide("relay", true);
  root.set("relay", { subscribe, snapshot: () => connection });
  root.provide("navigation", true);
  root.set("navigation", { open: () => Promise.resolve({ status: "opened" }) });
  root.provide("host", true);
  root.set("host", {});
  root.provide("settingsCards", true);
  root.set("settingsCards", { register(card: { id: string; title: string; component: ComponentType }) { settingsCard = card; } });

  const pluginFiber = root.plugin((ctx) => {
    plugin.apply(ctx as unknown as Parameters<typeof plugin.apply>[0]);
  });
  await (pluginFiber as unknown as { await?: () => Promise<void> }).await?.();
  await flush();
  t.after(async () => { await pluginFiber.dispose(); });

  assert.equal(sidebar.cards.length, 1);
  assert.ok(settingsCard);
  assert.ok(accessoryComponent);

  // Mount both sidebar card and #team-daily composer accessory
  const cardView = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  const formView = await mount(h(present(accessoryComponent), { channelId: DAILY, scope: connection.scope, session }));
  await flush();

  // Sidebar card has NO status/Overdue text row — only the 2-button row + closed dialog ("let the colors do the talking")
  assert.equal(cardView.container.querySelector("[data-el-standups-sidebar-status]"), null);
  assert.deepEqual([...present(cardView.container.querySelector("[data-el-standups-sidebar]")).children].map((c) => c.tagName.toLowerCase()), ["div", "dialog"]);
  assert.equal(cardView.container.querySelector("[data-el-standups-sidebar-row]")?.textContent, "Check inCheck out");

  // Monday 09:15 AM local: before 10:00 AM -> neither due class applied
  assert.equal(cardView.container.querySelector("[data-el-due]"), null);
  assert.equal(formView.container.querySelector(".el-my-status")?.textContent, "Not checked in");
  assert.equal(formView.container.querySelector("button[data-el-due]"), null);

  // Saturday 13:30 PM local: weekend -> Monday-Friday default suppresses orange/red reminders
  currentNow = new Date(2026, 11, 12, 13, 30, 0);
  await cardView.unmount();
  await formView.unmount();
  const cardSat = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  const formSat = await mount(h(present(accessoryComponent), { channelId: DAILY, scope: connection.scope, session }));
  await flush();
  assert.equal(cardSat.container.querySelector("[data-el-due]"), null);
  assert.equal(formSat.container.querySelector("button[data-el-due]"), null);
  await cardSat.unmount();
  await formSat.unmount();

  // Monday 10:30 AM local -> Check in turns Orange ("orange"), no Due/Overdue words added
  currentNow = new Date(2026, 11, 14, 10, 30, 0);
  const card1030 = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  const form1030 = await mount(h(present(accessoryComponent), { channelId: DAILY, scope: connection.scope, session }));
  await flush();
  assert.equal(card1030.container.querySelector("[data-el-standups-sidebar-row]")?.textContent, "Check inCheck out");
  assert.equal(card1030.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[0]?.getAttribute("data-el-due"), "orange");
  assert.equal(card1030.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[0]?.classList.contains("el-standups-due-orange"), true);
  assert.equal(form1030.container.querySelector(".el-my-status")?.textContent, "Not checked in");
  assert.equal(form1030.container.querySelectorAll(".el-daily-tools > button")[0]?.getAttribute("data-el-due"), "orange");

  // Monday 12:15 PM local -> Check in turns Red ("red"), no Due/Overdue words added
  currentNow = new Date(2026, 11, 14, 12, 15, 0);
  await card1030.unmount();
  await form1030.unmount();
  const card1215 = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  const form1215 = await mount(h(present(accessoryComponent), { channelId: DAILY, scope: connection.scope, session }));
  await flush();
  assert.equal(card1215.container.querySelector("[data-el-standups-sidebar-row]")?.textContent, "Check inCheck out");
  assert.equal(card1215.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[0]?.classList.contains("el-standups-due-red"), true);
  assert.equal(form1215.container.querySelector(".el-my-status")?.textContent, "Not checked in");
  assert.equal(form1215.container.querySelectorAll(".el-daily-tools > button")[0]?.classList.contains("el-standups-due-red"), true);

  // Check in on Monday at 12:15 PM -> advance to Monday 17:15 (5:15 PM) -> Check out turns Orange, then 19:15 (7:15 PM) -> Red
  events = [{
    id: "in-1",
    pubkey: "pk-coop",
    kind: 9,
    created_at: Math.floor(currentNow.getTime() / 1000),
    content: "**Today**\nBuild Standups reminders\n\n**Blockers**\nNone",
    tags: [["h", DAILY]],
  }];
  currentNow = new Date(2026, 11, 14, 17, 15, 0);
  await card1215.unmount();
  await form1215.unmount();
  const card1715 = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  const form1715 = await mount(h(present(accessoryComponent), { channelId: DAILY, scope: connection.scope, session }));
  await flush();
  assert.equal(card1715.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[0]?.getAttribute("data-el-due"), null);
  assert.equal(card1715.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[1]?.getAttribute("data-el-due"), "orange");
  assert.match(present(form1715.container.querySelector(".el-my-status")?.textContent), /^Checked in · \d/);
  assert.doesNotMatch(present(form1715.container.querySelector(".el-my-status")?.textContent), /due|overdue/i);

  currentNow = new Date(2026, 11, 14, 19, 15, 0);
  await card1715.unmount();
  await form1715.unmount();
  const card1915 = await mount(h(present(sidebar.cards[0]).component, { Row: () => null }));
  await flush();
  assert.equal(card1915.container.querySelectorAll("[data-el-standups-sidebar-row] > div")[1]?.classList.contains("el-standups-due-red"), true);
  await card1915.unmount();

  // Mount StandupSettingsCard and toggle "Show Standups widget in left sidebar" OFF -> removes sidebar card live; ON -> restores it
  const settingsView = await mount(h(present(settingsCard).component));
  const sidebarSwitch = () => present(settingsView.container.querySelector('button[role="switch"][aria-label="Show Standups widget in left sidebar"]'));
  assert.equal(sidebarSwitch().getAttribute("aria-checked"), "true");
  assert.equal(sidebar.cards.length, 1);

  await click(sidebarSwitch());
  await flush();
  assert.equal(sidebarSwitch().getAttribute("aria-checked"), "false");
  assert.equal(sidebar.cards.length, 0);

  await click(sidebarSwitch());
  await flush();
  assert.equal(sidebarSwitch().getAttribute("aria-checked"), "true");
  assert.equal(sidebar.cards.length, 1);

  await settingsView.unmount();
});

test("Plugins -> Standups review page (id: 'review', primary: true): read-only This week / Last week / Week before lookup with zero inputs, keeping id: 'daily' untouched", async (t) => {
  localStorage.clear();
  let currentNow = new Date(2026, 11, 14, 15, 0, 0); // Monday Dec 14, 2026
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(currentNow.getTime());
      else super(...(args as [number]));
    }
    static override now() {
      return currentNow.getTime();
    }
  }
  globalThis.Date = MockDate as DateConstructor;
  t.after(() => { globalThis.Date = RealDate; localStorage.clear(); });

  const ts = (y: number, m: number, d: number, hNum: number, min: number) =>
    Math.floor(new RealDate(y, m, d, hNum, min, 0).getTime() / 1000);

  const events = [
    // Week before (Mon Nov 30 - Fri Dec 4, 2026)
    {
      id: "w2-in",
      pubkey: "pk-coop",
      kind: 9,
      created_at: ts(2026, 11, 2, 9, 30),
      content: "**Today**\nDesign Hub tracks\n\n**Blockers**\nNone",
      tags: [["h", DAILY]],
    },
    // Last week (Mon Dec 7 - Fri Dec 11, 2026)
    {
      id: "w1-in",
      pubkey: "pk-coop",
      kind: 9,
      created_at: ts(2026, 11, 10, 9, 15),
      content: "**Today**\nBuild EL Hub 2.0\n\n**Blockers**\nNone",
      tags: [["h", DAILY]],
    },
    {
      id: "w1-out",
      pubkey: "pk-coop",
      kind: 9,
      created_at: ts(2026, 11, 10, 17, 45),
      content: "**Checked out**\n\n**Today**\nShipped EL Hub 2.0\n\n**Blockers**\nNone",
      tags: [["h", DAILY]],
    },
    { id: "sun-in", pubkey: "pk-coop", kind: 9, created_at: ts(2026, 11, 13, 10, 0),
      content: "**Today**\nSunday deployment", tags: [["h", DAILY]] },
    // This week (Mon Dec 14, 2026)
    {
      id: "w0-in",
      pubkey: "pk-coop",
      kind: 9,
      created_at: ts(2026, 11, 14, 9, 5),
      content: "**Today**\nAdd Standups review page\n\n**Blockers**\nNone",
      tags: [["h", DAILY]],
    },
  ];

  const channels = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-coop"] }] };
  const session = {
    viewer: "pk-coop",
    channels: { list: () => channels, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => new Map() },
    read: async () => events,
    subscribeIncoming: () => () => {},
  };
  const connection = { status: "ready", scope: "wss://relay.test:pk-coop", session };
  const registeredPages = new Map<string, Readonly<{ id: string; title: string; primary?: boolean; layout?: string; icon?: string; component: ComponentType }>>();

  plugin.apply(host({
    react: React,
    effect: (fn: () => unknown) => { const c = fn(); if (typeof c === "function") t.after(c as () => void); },
    reflect: { get: () => undefined },
    conversation: { registerMessage() {}, registerAccessory() {}, ui: { Workspace: () => null } },
    pages: { register(page: { id: string; title: string; primary?: boolean; layout?: string; icon?: string; component: ComponentType }) { registeredPages.set(page.id, page); } },
    panels: {},
    relay: { subscribe, snapshot: () => connection },
    navigation: { open: () => Promise.resolve({ status: "opened" }) },
    host: {},
  }));

  // Both pages exist: id "daily" (Team daily workspace, unchanged) and id "review" (Plugins -> Standups read-only review)
  assert.equal(registeredPages.get("daily")?.layout, "workspace");
  assert.equal(registeredPages.get("daily")?.primary, undefined);
  const reviewPage = present(registeredPages.get("review"));
  assert.equal(reviewPage.title, "Standups");
  assert.equal(reviewPage.primary, true);
  assert.equal(reviewPage.layout, "document");
  assert.match(present(reviewPage.icon), /^data:image\/svg\+xml,/);

  const view = await mount(h(reviewPage.component));
  await flush();

  // Zero input or action controls ("Standup plugin is no input just review")
  assert.equal(view.container.querySelectorAll("input, textarea, select, button").length, 0);

  // Three ruled sections in order: This week, Last week, Week before
  const weekHeadings = [...view.container.querySelectorAll("[data-el-standups-review-week-bar] h2")].map((el) => el.textContent);
  assert.deepEqual(weekHeadings, ["This week", "Last week", "Week before"]);

  const text = view.container.textContent ?? "";
  assert.match(text, /Add Standups review page/);
  assert.match(text, /Build EL Hub 2\.0/);
  assert.match(text, /Shipped EL Hub 2\.0/);
  assert.match(text, /Design Hub tracks/);
  assert.match(text, /Dec 7 to 13/);
  assert.match(text, /Sunday deployment/);

  await view.unmount();
});

test("a check-out after midnight closes yesterday's check-in: today stays not checked in, on this device's clock", async (t) => {
  localStorage.clear();
  // Tuesday 2026-12-15, 00:40 on this device: checked in on Monday morning, checked out at 00:30.
  let currentNow = new Date(2026, 11, 15, 0, 40, 0);
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(currentNow.getTime());
      else super(...(args as [number]));
    }
    static override now() { return currentNow.getTime(); }
  }
  globalThis.Date = MockDate as DateConstructor;
  t.after(() => { globalThis.Date = RealDate; localStorage.clear(); });

  const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
  const OUT = "**Checked out**\n\n**Today**\nDone\n\n**Blockers**\nNone";
  const IN = "**Today**\nShip\n\n**Blockers**\nNone";
  const sent: string[] = [];
  const edited: string[] = [];
  let events: Readonly<{ id: string; pubkey: string; kind: number; created_at: number; content: string; tags: readonly (readonly string[])[] }>[] = [
    { id: "mon-in", pubkey: "pk-coop", kind: 9, created_at: seconds(new RealDate(2026, 11, 14, 9, 0)), content: IN, tags: [["h", DAILY]] },
    { id: "tue-0030-out", pubkey: "pk-coop", kind: 9, created_at: seconds(new RealDate(2026, 11, 15, 0, 30)), content: OUT, tags: [["h", DAILY]] },
  ];
  const channels = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-coop"] }] };
  const session = {
    viewer: "pk-coop",
    channels: { list: () => channels, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => new Map() },
    read: async () => events,
    messages: {
      send: (channelId: string, content: string) => {
        const id = `new-${sent.length + 1}`;
        sent.push(content);
        events = [...events, { id, pubkey: "pk-coop", kind: 9, created_at: Math.floor(Date.now() / 1000), content, tags: [["h", channelId]] }];
        return id;
      },
      edit: (id: string) => { edited.push(id); return id; },
    },
    subscribeIncoming: () => () => {},
  };
  const cards: RegisteredCard[] = [];
  const cleanups: unknown[] = [];
  const Button = (props: Readonly<{ children?: ReactNode; variant?: string; disabled?: boolean; onClick?: () => void }>) =>
    h("button", { type: "button", "data-ui-btn": "", "data-variant": props.variant, disabled: props.disabled, onClick: props.onClick }, props.children);
  const connection = { status: "ready", scope: "wss://relay.test:pk-coop", session };
  plugin.apply(host({
    react: React,
    effect: (fn: () => unknown) => cleanups.push(fn()),
    reflect: { get: (name: string) => name === "sidebarSections" ? { registerCard: (card: RegisteredCard) => cards.push(card) } : name === "ui" ? { Button } : undefined },
    conversation: { registerMessage() {}, registerAccessory() {}, ui: { Workspace: () => null } },
    pages: { register() {} },
    panels: {},
    relay: { subscribe, snapshot: () => connection },
    navigation: { open: () => Promise.resolve({ status: "opened" }) },
    host: {},
  }));
  disposers.push(() => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }));
  const card = present(cards[0]);
  const labels = (container: HTMLElement) => [...container.querySelectorAll("button[data-ui-btn]")].map((b) => b.textContent);
  const due = (container: HTMLElement) => [...container.querySelectorAll("[data-el-standups-sidebar-row] > div")].map((d) => d.getAttribute("data-el-due"));

  // 00:40: the 00:30 check-out is Monday's. Tuesday is not checked in and not checked out.
  const night = await mount(h(card.component, { Row: () => null }));
  await flush();
  assert.deepEqual(labels(night.container), ["Check in", "Check out"]);
  await night.unmount();

  // 10:30 on this device: the check-in reminder still fires (a counted check-out would have silenced it all day).
  currentNow = new Date(2026, 11, 15, 10, 30, 0);
  const morning = await mount(h(card.component, { Row: () => null }));
  await flush();
  assert.deepEqual(labels(morning.container), ["Check in", "Check out"]);
  assert.deepEqual(due(morning.container), ["orange", null]);

  // Checking in, then out: the evening's check-out is a new message beside today's check-in, not an edit of 00:30's.
  const post = async (button: number, today: string) => {
    await click(morning.container.querySelectorAll("button[data-ui-btn]")[button]);
    const dialog = present(morning.container.querySelector("dialog.el-checkin"));
    await act(async () => setValue(dialog.querySelectorAll("textarea")[0], today));
    await click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "No blockers"));
    await click([...dialog.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Post to ")));
    await flush();
  };
  await post(0, "Tuesday's plan");
  assert.deepEqual(labels(morning.container), ["Check in ✓", "Check out"]);
  currentNow = new Date(2026, 11, 15, 18, 0, 0);
  await post(1, "Tuesday's work");
  assert.deepEqual(labels(morning.container), ["Check in ✓", "Check out ✓"]);
  assert.equal(sent.length, 2);
  assert.match(present(sent[1]), /^\*\*Checked out\*\*/);
  assert.deepEqual(edited, []);
  await morning.unmount();
});
