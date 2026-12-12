// Quiet channels (src/quiet-channels.ts): in the channels EL Hub's team default names (`linear.quietChannels` in
// enrichlayer.team-defaults.v1), Linear draws no issue preview cards: not the message accessory's (the message's own
// channel decides) and not Buzz's link preview cards (the conversation the window shows decides). A change applies
// without a reload; anything absent or malformed quiets nothing; issue key links are unaffected.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { TestContext } from "node:test";
import React from "react";
import type { ComponentType, ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import * as plugin from "./plugin.ts";

const h = React.createElement;
const TEAM_DEFAULTS = "enrichlayer.team-defaults.v1";
const SCOPE = { communityOrigin: "https://relay.test", viewer: "me" };

/** The conversation the fake navigation shows. */
type Target = Readonly<{ kind: string; scope: Readonly<{ communityOrigin: string; viewer: string }>; channelId: string }>;
/** What the test registers and draws: the message accessory, the link preview card and the inline renderer. */
type Registered = {
  accessories: Readonly<{ component: ComponentType<{ message: Readonly<{ id: string; channelId: string; content: string }>; open(): boolean }> }>[];
  linkPreviews: Readonly<{ component: ComponentType<{ url: string; messageId: string; open(): boolean }> }>[];
  inline: Readonly<{ matches(content: Readonly<{ text: string; message: Readonly<{ id: string; channelId: string; content: string }> }>): readonly unknown[] }>[];
  settingsCards: Readonly<{ id: string; component: ComponentType<Record<string, never>> }>[];
};

function harness(t: TestContext, { defaults }: { defaults?: string } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  if (defaults !== undefined) localStorage.setItem(TEAM_DEFAULTS, defaults);
  const registered: Registered = { accessories: [], linkPreviews: [], inline: [], settingsCards: [] };
  const disposers: (() => void)[] = [];
  const navListeners = new Set<() => void>();
  let navTarget: Target = { kind: "conversation", scope: SCOPE, channelId: "ch-daily" };
  const channels = { list: () => ({ status: "ready", channels: [{ id: "ch-daily", name: "team-daily" }, { id: "ch-general", name: "general" }] }), subscribeList: () => () => {} };
  const relaySnapshot = { status: "ready", scope: "https://relay.test:me", session: { viewer: "me", channels } };
  const Switch = (props: Readonly<{ id?: string; label?: string; "aria-label"?: string; checked: boolean; onCheckedChange(next: boolean): void }>) =>
    h("button", {
      type: "button",
      id: props.id,
      role: "switch",
      "aria-label": props["aria-label"] ?? props.label,
      "aria-checked": props.checked,
      onClick: () => props.onCheckedChange(!props.checked),
    }, props.label ?? "");
  plugin.apply(host({
    react: React,
    pages: { register() {} },
    panels: { register() {} },
    settingsCards: { register: (card: Registered["settingsCards"][number]) => registered.settingsCards.push(card) },
    host: { request: async (input: { body: string }) => {
      const { query, variables } = graphqlRequest(input.body);
      const data = /query IssuePreview/.test(query)
        ? { issue: { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`, state: { name: "Todo", type: "unstarted" } } }
        : { organization: { urlKey: "el" }, teams: { nodes: [{ key: "GRO" }] } };
      return { status: 200, body: JSON.stringify({ data }) };
    } },
    relay: { snapshot: () => relaySnapshot, subscribe: () => () => {} },
    navigation: { snapshot: () => ({ entry: { target: navTarget } }), subscribe: (listener: () => void) => { navListeners.add(listener); return () => navListeners.delete(listener); },
      open: async () => ({ status: "opened" }) },
    agents: { addTool() {}, addInstructions() {} },
    conversation: { registerAccessory: (value: Registered["accessories"][number]) => registered.accessories.push(value),
      registerLinkPreview: (value: Registered["linkPreviews"][number]) => registered.linkPreviews.push(value),
      registerInline: (value: Registered["inline"][number]) => registered.inline.push(value) },
    reflect: { get: (name: string) => name === "ui" ? { Switch } : undefined },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const settle = () => React.act(async () => { for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0)); });
  return {
    registered, settle,
    navigate: (target: Target) => React.act(async () => { navTarget = target; for (const listener of [...navListeners]) listener(); }),
    render: async (element: ReactElement) => { await React.act(async () => root.render(element)); await settle(); },
  };
}

/** The accessory under a message in each channel, and the link preview card, side by side. */
function Previews({ registered }: { registered: Registered }) {
  const Accessory = registered.accessories[0].component;
  const Card = registered.linkPreviews[0].component;
  return h(React.Fragment, null,
    h("div", { id: "daily" }, h(Accessory, { message: { id: "m1", channelId: "ch-daily", content: "Working on GRO-11" }, open: () => true })),
    h("div", { id: "general" }, h(Accessory, { message: { id: "m2", channelId: "ch-general", content: "Working on GRO-12" }, open: () => true })),
    h("div", { id: "card" }, h(Card, { url: "https://linear.app/el/issue/GRO-13/x", messageId: "m3", open: () => true })));
}
const shown = () => ["daily", "general", "card"].map((id) => document.querySelectorAll(`#${id} a[data-el-linear-preview]`).length);

test("the team default quiets its channels: no previews under their messages, nor link cards while one is shown", async (t) => {
  const p = harness(t, { defaults: JSON.stringify({ unfurl: { quietChannels: ["general"] }, linear: { quietChannels: ["team-daily"] } }) });
  await p.render(h(Previews, { registered: p.registered }));
  assert.deepEqual(shown(), [0, 1, 0], "#team-daily and the card shown there are quiet; #general (quiet for el-unfurl only) is not");
  await p.navigate({ kind: "conversation", scope: SCOPE, channelId: "ch-general" });
  await p.settle();
  assert.deepEqual(shown(), [0, 1, 1], "a card in another channel shows");
  await p.navigate({ kind: "conversation", scope: { communityOrigin: "https://other.test", viewer: "me" }, channelId: "ch-daily" });
  await p.settle();
  assert.deepEqual(shown(), [0, 1, 1], "a channel of another community is not this community's #team-daily");
});

test("a change of the team default applies without a reload, from EL Hub here or from another window", async (t) => {
  const p = harness(t);
  await p.render(h(Previews, { registered: p.registered }));
  assert.deepEqual(shown(), [1, 1, 1]);
  localStorage.setItem(TEAM_DEFAULTS, JSON.stringify({ linear: { quietChannels: ["team-daily"] } }));
  await React.act(async () => { window.dispatchEvent(new window.Event("enrichlayer.team-defaults")); });
  await p.settle();
  assert.deepEqual(shown(), [0, 1, 0]);
  localStorage.setItem(TEAM_DEFAULTS, JSON.stringify({ linear: { quietChannels: [] } }));
  await React.act(async () => { window.dispatchEvent(new window.StorageEvent("storage", { key: TEAM_DEFAULTS })); });
  await p.settle();
  assert.deepEqual(shown(), [1, 1, 1]);
});

for (const [name, defaults] of [["not JSON", "{"], ["no linear field", JSON.stringify({ unfurl: { quietChannels: ["team-daily"] } })],
  ["a list that is not a list", JSON.stringify({ linear: { quietChannels: "team-daily" } })],
  ["names that are not text, empty or too long", JSON.stringify({ linear: { quietChannels: [7, null, "", "x".repeat(201), "Team-Daily"] } })]]) {
  test(`a team default with ${name} quiets nothing`, async (t) => {
    const p = harness(t, { defaults });
    await p.render(h(Previews, { registered: p.registered }));
    assert.deepEqual(shown(), [1, 1, 1]);
  });
}

test("issue key links stay in a quiet channel", async (t) => {
  const p = harness(t, { defaults: JSON.stringify({ linear: { quietChannels: ["team-daily"] } }) });
  await p.settle();
  const [renderer] = p.registered.inline;
  assert.deepEqual(renderer.matches({ text: "GRO-9", message: { id: "m1", channelId: "ch-daily", content: "GRO-9" } }), [{ start: 0, end: 5 }]);
});

test("Settings -> Plugins -> Linear lets a person mute any channel or override a team-default quiet channel", async (t) => {
  const p = harness(t, { defaults: JSON.stringify({ linear: { quietChannels: ["team-daily"] } }) });
  const Settings = present(p.registered.settingsCards.find((c) => c.id === "linear")).component;
  await p.render(h(React.Fragment, null, h(Settings), h(Previews, { registered: p.registered })));
  assert.deepEqual(shown(), [0, 1, 0]);
  const generalToggle = present(document.querySelector<HTMLElement>('[aria-label="No issue previews in general"]'));
  const dailyToggle = present(document.querySelector<HTMLElement>('[aria-label="No issue previews in team-daily"]'));
  assert.equal(generalToggle.getAttribute("aria-checked"), "false");
  assert.equal(dailyToggle.getAttribute("aria-checked"), "true");
  // Mute #general personally.
  await React.act(async () => { generalToggle.click(); });
  await p.settle();
  assert.deepEqual(shown(), [0, 0, 0]);
  assert.match(localStorage.getItem("enrichlayer.linear.quiet-channels.v1") ?? "", /ch-general/);
  // Unmute #team-daily personally despite team default.
  await React.act(async () => { dailyToggle.click(); });
  await p.settle();
  assert.deepEqual(shown(), [1, 0, 1]);
});
