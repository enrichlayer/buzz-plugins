// Grafana Alerts stands alone: everything it draws sits under its own root, [data-el-alerts], and its stylesheet (its
// copy of the shared component styles, scoped by npm run sync, and its own rules) reaches nothing outside that root,
// not even the same markup another plugin would draw with the same data-el-* markers and classes.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Context } from "@buzz/author";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import type { Plugin } from "./plugin.ts";

/** What the test reads of what apply registers: a message card's or the page's component. */
type Rendered = Readonly<{ component: ComponentType<{ message?: object }> }>;

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
const host = (services: object): Context => services as Context;

/** value, failing the test when it is missing (where the test expects it present). */
function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

const viewer = "1".repeat(64),
  publisher = "2".repeat(64),
  id = "3".repeat(64);
const origin = "https://example.invalid",
  channel = "fixture-channel";
function content(status = "Needs an owner", version = 1, count = 3) {
  return [
    "Grafana · warning · " + status,
    "Test service",
    count + " of 3 firing",
    version > 1 ? "Test · Owner " + viewer.slice(0, 12) : "Test",
    "Reply ack in this thread to claim.",
    "Incident abcdef9876543210 · update " + version,
  ].join("\n");
}
const message = { channelId: channel, authorId: publisher, id, content: content() };
const update = { ...message, id: "4".repeat(64), threadRootId: id, content: "docs-01 recovered · 2 of 3 firing" };
const event = { kind: 9, pubkey: publisher, id, tags: [["h", channel]], content: content(), created_at: 1 };

// The shipped plugin with a fictitious pin, as in plugin.test.ts. Keep real channel data out of fixtures.
const source = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
const pin = createHash("sha256").update(JSON.stringify([origin, channel, publisher])).digest("hex");
const { apply }: Plugin = await import(
  "data:text/javascript;base64," +
    Buffer.from(source.replace(/const BINDING = "[a-f0-9]{64}"/, 'const BINDING = "' + pin + '"')).toString("base64")
);

/** { sheet, states }: the stylesheet apply inserts and the markup of each state Alerts draws. */
async function drawn() {
  const dom = new JSDOM("<main></main>");
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const subscribe = () => () => {},
    profiles = new Map<string, unknown>();
  const list = { channels: [{ id: channel, name: "alerts", visibility: "private", members: [viewer, publisher] }] };
  const c = {
    status: "ready",
    scope: origin + ":" + viewer,
    generation: 1,
    session: {
      viewer,
      channels: { list: () => list, subscribeList: subscribe },
      messages: { reply: () => {} },
      profiles: { subscribe, snapshot: () => profiles, ensure: () => {} },
      read: async () => [event, { ...event, id: "5".repeat(64), content: content("Recovered", 3, 0).replace("abcdef9876543210", "bcdef98765432101") }],
    },
  };
  let card: Rendered | undefined, page: Rendered | undefined;
  apply(host({
    react: React,
    relay: { subscribe, snapshot: () => c },
    conversation: { ui: { Workspace: () => null }, registerMessage: (x: Rendered) => (card = x) },
    pages: { register: (x: Rendered) => (page = x) },
    navigation: { open: async () => ({}) },
  }));
  const sheet = [...document.head.querySelectorAll("style")].map((style) => style.textContent).join("\n");
  const main = present(document.querySelector("main"));
  const root = createRoot(main);
  const states: string[] = [];
  const render = async (entry: Rendered | undefined, m?: object) => {
    await act(() => root.render(React.createElement(present(entry).component, { message: m })));
    // Drain the effect and the asynchronous digest before reading the DOM.
    for (let i = 0; i < 5; i++) await act(() => new Promise((r) => setTimeout(r, 10)));
    states.push(main.innerHTML);
  };
  try {
    await render(card, { ...message, authorId: viewer });
    await render(card, message);
    await act(() => present(document.querySelector("button")).click());
    states.push(main.innerHTML);
    await render(card, { ...message, sourceContent: content("In progress", 2, 2) });
    await render(card, update);
    await render(page);
    c.scope = "https://other.invalid:" + viewer;
    await render(page);
    c.status = "connecting";
    await render(page);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
  return { sheet, states };
}

test("everything Alerts draws sits under its own root, [data-el-alerts]", async () => {
  const { states } = await drawn();
  assert.equal(states.length, 8);
  for (const html of states) {
    const { document } = new JSDOM(`<main>${html}</main>`).window;
    const top = [...present(document.querySelector("main")).children];
    assert.ok(top.length > 0, html);
    for (const element of top) assert.ok(element.hasAttribute("data-el-alerts"), element.outerHTML.slice(0, 120));
  }
});

test("Alerts' stylesheet reaches only elements under [data-el-alerts], never the same markup outside it", async () => {
  const { sheet, states } = await drawn();
  const markup = states.join("");
  // The same markup outside Alerts' root: as another plugin drawing the same markers and classes would.
  const other = markup.replaceAll(' data-el-alerts=""', "");
  assert.notEqual(other, markup);
  const dom = new JSDOM(`<!doctype html><style>${sheet}</style><main id="alerts">${markup}</main><main id="other">${other}</main>`);
  const { document } = dom.window;
  const selectors: string[] = [];
  // jsdom exposes no class for some grouping rules (@container): a rule with rules of its own is one.
  const grouping = (rule: CSSRule): rule is CSSGroupingRule => "cssRules" in rule;
  const flat = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof dom.window.CSSStyleRule) selectors.push(rule.selectorText);
      else if (grouping(rule)) flat(rule.cssRules);
    }
  };
  flat(present(document.styleSheets[0]).cssRules);
  // Pseudo-elements never match in a query: drop them to see which elements a rule reaches.
  const reaches = (element: Element) =>
    selectors.filter((s) => element.matches(s.replace(/::?(?:before|after|placeholder|selection|marker|-webkit-[\w-]+)\b/g, ""))).length;
  const inside = [...document.querySelectorAll("#alerts *")].reduce((sum, element) => sum + reaches(element), 0);
  assert.ok(selectors.length > 100 && inside > 80, `the states exercise the stylesheet (${selectors.length} rules, ${inside} matches)`);
  for (const element of document.querySelectorAll("#other *")) assert.equal(reaches(element), 0, element.outerHTML.slice(0, 120));
  dom.window.close();
});
