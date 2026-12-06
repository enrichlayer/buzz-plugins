// The message accessory (src/previews.ts, "Linear issues"): the previews it draws under a message for the issues the
// message names.
import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import type { ComponentType, ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import * as plugin from "./plugin.ts";

const h = React.createElement;

/** A message accessory as the test registers and draws it. */
type Accessory = Readonly<{ component: ComponentType<{ message: Readonly<{ id: string; channelId: string; content: string }>; open(): boolean }> }>;

/** Activates the plugin with a Linear key on a fake Buzz whose conversation service is `conversation`. */
function harness(t: TestContext, { key, conversation }: { key: string; conversation: object }) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  const disposers: (() => void)[] = [];
  const ctx = {
    react: React,
    pages: { register() {} },
    panels: { register() {} },
    host: { request: async (input: { body: string }) => {
      // Linear answers an issue preview with the issue; anything else with nothing.
      const { query, variables } = graphqlRequest(input.body);
      const issue = /query IssuePreview/.test(query)
        ? { identifier: variables.id, title: `Preview of ${variables.id}`, url: `https://linear.app/el/issue/${variables.id}/x`, state: { name: "Todo", type: "unstarted" } } : null;
      return { status: 200, body: JSON.stringify({ data: { issue } }) };
    } },
    agents: { addTool() {}, addInstructions() {} },
    conversation,
    navigation: { open: async () => ({ status: "opened" }) },
    reflect: { get: () => undefined },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  };
  plugin.apply(host(ctx));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  return { render: (element: ReactElement) => React.act(async () => root.render(element)) };
}

test("the message accessory previews no issue linked as <url>, Buzz's opt-out from a preview", async (t) => {
  // Buzz hands an accessory no tags (block/buzz-app src/features/relay/contracts.ts ChannelMessage, v1.0.11 to
  // v1.0.12-preview.5), so <url> is the only opt-out; on a Buzz without its own link cards the accessory previews links.
  const accessories: Accessory[] = [];
  const { render } = harness(t, { key: "lin_api_test", conversation: { registerAccessory: (value: Accessory) => accessories.push(value) } });
  const Accessory = accessories[0].component;
  const issue = "https://linear.app/el/issue/GRO-16/x";
  await render(h(React.Fragment, null,
    h("div", { id: "angle" }, h(Accessory, { message: { id: "m1", channelId: "c", content: `see <${issue}>` }, open: () => true })),
    h("div", { id: "bare" }, h(Accessory, { message: { id: "m2", channelId: "c", content: `see ${issue}` }, open: () => true }))));
  for (let i = 0; i < 10; i++) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.equal(present(document.querySelector("#angle")).childElementCount, 0);
  assert.equal(document.querySelector("#bare a[data-el-linear-preview]")?.textContent, "GRO-16TodoPreview of GRO-16");
});
