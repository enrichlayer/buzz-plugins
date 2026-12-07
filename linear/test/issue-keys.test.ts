// Bare issue keys in messages (src/issue-keys.ts): GRO-9399 becomes a link to its issue through Buzz's inline renderers,
// only for a team key of the person's own workspace. The host below offers text as Buzz's InlineText does (block/buzz-app
// v1.0.12-preview.5 src/features/conversation/InlineText.tsx): the renderer's ranges in one plain-text segment, drawn
// with the component and the conversation's opener; code, literal text and written links never reach it.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { TestContext } from "node:test";
import React from "react";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import * as plugin from "./plugin.ts";

const h = React.createElement;
const URL_OF = (key: string) => `https://linear.app/el/issue/${key}`;

/** What an inline renderer is offered: a text segment of a message, or a reaction's label. */
type InlineContent = Readonly<{ text: string; message: Readonly<{ id: string; content: string; channelId?: string }>; reaction?: Readonly<{ content: string }> }>;
/** An inline renderer as the test registers and draws it. */
type Inline = Readonly<{
  id: string;
  title: string;
  matches(content: InlineContent): readonly Readonly<{ start: number; end: number }>[];
  component: ComponentType<{ text: string; content: Readonly<{ text: string }>; media(url: string): string | undefined; canOpen(target: string): boolean; open(target: string): boolean }>;
}>;

/** Activates the plugin on a fake Buzz whose Linear workspace "el" has the teams GRO and DES. */
function harness(t: TestContext, { key = "lin_api_test", conversation }: { key?: string; conversation?: object } = {}) {
  const { window } = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  if (key) localStorage.setItem("enrichlayer.linear.api-key.v1", key);
  const inline: Inline[] = [];
  const requests: string[] = [];
  const disposers: (() => void)[] = [];
  plugin.apply(host({
    react: React,
    pages: { register() {} },
    panels: { register() {} },
    host: { request: async (input: { body: string }) => {
      const { query } = graphqlRequest(input.body);
      requests.push(present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1]);
      return { status: 200, body: JSON.stringify({ data: { organization: { urlKey: "el" }, teams: { nodes: [{ key: "GRO" }, { key: "DES" }] } } }) };
    } },
    agents: { addTool() {}, addInstructions() {} },
    conversation: conversation ?? { registerInline: (value: Inline) => inline.push(value), registerAccessory() {}, registerLinkPreview() {} },
    navigation: { open: async () => ({ status: "opened" }) },
    reflect: { get: () => undefined },
    effect: (setup: () => void | (() => void)) => { const dispose = setup(); if (typeof dispose === "function") disposers.push(dispose); },
  }));
  const root = createRoot(present(document.querySelector("main")));
  t.after(async () => {
    await React.act(() => root.unmount());
    for (const dispose of disposers.splice(0).reverse()) dispose();
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const settle = () => React.act(async () => { for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0)); });
  return { inline, requests, settle, dispose: () => { for (const dispose of disposers.splice(0).reverse()) dispose(); },
    render: (element: ReactElement) => React.act(async () => root.render(element)) };
}

/** The keys a message segment links, as Buzz would draw them. */
const linked = (renderer: Inline, text: string, message = text, extra: Partial<InlineContent> = {}) =>
  renderer.matches({ text, message: { id: "m1", content: message }, ...extra }).map(({ start, end }) => text.slice(start, end));

/** A segment as Buzz's InlineText draws it: text, and each matched range through the renderer's component. */
function Segment({ renderer, text, open }: { renderer: Inline; text: string; open(target: string): boolean }) {
  const nodes: ReactNode[] = [];
  let offset = 0;
  for (const { start, end } of renderer.matches({ text, message: { id: "m1", content: text } })) {
    nodes.push(text.slice(offset, start), h(renderer.component, { key: start, text: text.slice(start, end), content: { text }, media: () => undefined, canOpen: () => true, open }));
    offset = end;
  }
  nodes.push(text.slice(offset));
  return h("p", null, ...nodes);
}

test("registers once the workspace's team keys are read, with one read for the Linear key", async (t) => {
  const p = harness(t);
  assert.equal(p.inline.length, 0, "nothing is registered before the team keys are known");
  await p.settle();
  assert.deepEqual(p.inline.map(({ id, title }) => ({ id, title })), [{ id: "linear-issue-keys", title: "Linear issue keys" }]);
  assert.deepEqual(linked(p.inline[0], "GRO-1 and GRO-2 and DES-3"), ["GRO-1", "GRO-2", "DES-3"]);
  assert.deepEqual(p.requests, ["TeamKeys"], "nothing is read per issue key");
});

test("only a team key of the workspace, standing alone, is linked", async (t) => {
  const p = harness(t);
  await p.settle();
  const [renderer] = p.inline;
  assert.deepEqual(linked(renderer, "Fixed GRO-9399, see DES-12. Also (GRO-7) and GRO-8!"), ["GRO-9399", "DES-12", "GRO-7", "GRO-8"]);
  // Not a team key here, lower case, part of a longer word, a path or a number.
  assert.deepEqual(linked(renderer, "UTF-8, ISO-9001, ABC-12, gro-12, XGRO-12, GRO-12x, pre-GRO-12, a/GRO-12, GRO-12/b, GRO-12.5, #GRO-12, GRO-"), []);
});

test("a key the message already links by address, and a reaction label, are left alone", async (t) => {
  const p = harness(t);
  await p.settle();
  const [renderer] = p.inline;
  const message = "GRO-12 is https://linear.app/el/issue/GRO-12/fix-it, and GRO-13 is not linked yet";
  assert.deepEqual(linked(renderer, "GRO-12 is ", message), []);
  assert.deepEqual(linked(renderer, ", and GRO-13 is not linked yet", message), ["GRO-13"]);
  assert.deepEqual(linked(renderer, "GRO-12", "GRO-12", { reaction: { content: "GRO-12" } }), []);
});

test("the link: the full key, the issue's address as its target and title, opened beside the conversation", async (t) => {
  const p = harness(t);
  await p.settle();
  const opened: string[] = [];
  await p.render(h(Segment, { renderer: p.inline[0], text: "Picked up GRO-9399 today.", open: (target: string) => { opened.push(target); return true; } }));
  const anchor = present(document.querySelector("a"));
  assert.equal(present(document.querySelector("p")).textContent, "Picked up GRO-9399 today.");
  assert.deepEqual([anchor.textContent, anchor.getAttribute("href"), anchor.title, anchor.className], ["GRO-9399", URL_OF("GRO-9399"), URL_OF("GRO-9399"), "el-linear-key-link"]);
  // Linear's mark before the key, decorative, in the link's colour and kept with the key's first character.
  const mark = present(anchor.querySelector(".el-linear-key-lead > svg.el-linear-key-icon"));
  assert.deepEqual([mark.getAttribute("aria-hidden"), mark.getAttribute("focusable"), mark.getAttribute("fill"), mark.getAttribute("viewBox")], ["true", "false", "currentColor", "0 0 24 24"]);
  assert.equal(present(anchor.querySelector(".el-linear-key-lead")).textContent, "G");
  assert.match(present(present(mark.querySelector("path")).getAttribute("d")), /^M2\.886 4\.18A11\.982/);
  const click = (init: MouseEventInit, target: Element = anchor) => { const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init }); target.dispatchEvent(event); return event.defaultPrevented; };
  // A plain click (and Enter, which a link turns into a click) opens it through Buzz; a modified click is the browser's.
  assert.equal(click({}), true);
  assert.equal(click({ metaKey: true }), false);
  assert.equal(click({ button: 1 }), false);
  assert.deepEqual(opened, [URL_OF("GRO-9399")]);
  // A key whose issue does not exist opens the same way; the issue panel then says Linear has no such issue.
  await p.render(h(Segment, { renderer: p.inline[0], text: "GRO-999999", open: () => false }));
  assert.equal(present(document.querySelector("a")).getAttribute("href"), URL_OF("GRO-999999"));
  assert.equal(click({}, present(document.querySelector("a"))), false, "when Buzz cannot open it, the browser follows the link");
});

test("without a Linear key nothing is read or registered, and UTF-8 stays text", async (t) => {
  const p = harness(t, { key: "" });
  await p.settle();
  assert.deepEqual([p.inline.length, p.requests.length], [0, 0]);
});

test("Buzz without registerInline: nothing changes and activation does not throw", (t) => {
  const registered: string[] = [];
  assert.doesNotThrow(() => harness(t, { conversation: { registerAccessory: (value: { id: string }) => registered.push(value.id), registerLinkPreview: (value: { id: string }) => registered.push(value.id) } }));
  assert.deepEqual(registered, ["linear-issue", "linear-mentions"]);
});

const TEAM_SLOT = Symbol.for("enrichlayer.linear.team-keys.v1");

test("the workspace and its team keys go in Standups' slot once read, never the Linear key, and leave it when Linear is turned off", async (t) => {
  const p = harness(t);
  let told = 0;
  window.addEventListener("enrichlayer.standups.integration.v1", () => { told++; });
  assert.equal(Reflect.get(window, TEAM_SLOT), undefined, "empty until the team keys are read");
  await p.settle();
  const slot: unknown = Reflect.get(window, TEAM_SLOT);
  assert.deepEqual(slot, { workspace: "el", keys: ["DES", "GRO"] });
  assert.ok(Object.isFrozen(slot));
  assert.doesNotMatch(JSON.stringify(slot), /lin_api/);
  const filled = told;
  assert.ok(filled > 0, "Standups is told when the slot fills");
  p.dispose();
  assert.equal(Reflect.get(window, TEAM_SLOT), undefined);
  assert.ok(told > filled, "and when it empties");
});

test("the slot stays empty without a Linear key", async (t) => {
  const p = harness(t, { key: "" });
  await p.settle();
  assert.equal(Reflect.get(window, TEAM_SLOT), undefined);
});

test("the slot stays empty on a Buzz without registerInline, where nothing is read", async (t) => {
  const p = harness(t, { conversation: { registerAccessory() {}, registerLinkPreview() {} } });
  await p.settle();
  assert.equal(Reflect.get(window, TEAM_SLOT), undefined);
  assert.deepEqual(p.requests, []);
});
