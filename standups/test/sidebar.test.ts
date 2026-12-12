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

test("sidebar card: small Check in and Check out controls post and update standups from anywhere in Buzz", async () => {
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
