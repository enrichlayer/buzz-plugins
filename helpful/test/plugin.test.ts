// Answer ratings: the built plugin.js (npm run build) under real React and a fake Buzz, whose helper program is a
// function. What the helper itself does is tested in helpers/answer-ratings/test/.
import assert from "node:assert/strict";
import test from "node:test";
import type { Context } from "@buzz/author";
import type { ChangeEvent, ComponentType } from "react";
import { JSDOM } from "jsdom";
import { LinearMarkdown } from "../../shared/standard/markdown-parser.js";
import type { PluginButtonProps, PluginInputProps } from "../src/standard/host.ts";

const dom = new JSDOM("<!doctype html><body></body>", { url: "https://buzz.example/" });
for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}
const React = await import("react");
const { createRoot } = await import("react-dom/client");
const plugin = await import("./plugin.ts");

const COMMUNITY = "wss://community.example";
const VIEWER = "a".repeat(64);
const AGENT = "b".repeat(64);
const SCOPE = `${COMMUNITY}:${VIEWER}`;
const KEY = "enrichlayer.helpful.ratings.v1";
const BODY = { prompt_version: "p.1", model: "vendor/model-1", tools_called: ["search", "docs:read"] };
const line = (body: unknown) => `[//]: # (agent-answer:v1 ${JSON.stringify(body)})`;
const MARKER = line(BODY);
const ANSWER = `The answer.\n\n${MARKER}`;

type Request = Readonly<{ action: string; community: string; rating?: Readonly<Record<string, unknown>> }>;
type Component = ComponentType<Readonly<{ message: object; scope: string }>>;
const isRequest = (value: unknown): value is Request => typeof value === "object" && value !== null && "action" in value;

/** A Buzz with this plugin, whose helper gives these replies to ratings (the last one repeats). */
function buzz({ configured = true, replies = ['{"ok":true}'], ui }: { configured?: boolean | null; replies?: (string | null)[]; ui?: object } = {}) {
  const requests: Request[] = [];
  const registered: Readonly<{ placement?: string; component: Component }>[] = [];
  const services = {
    react: React,
    reflect: { get: (name: string) => (name === "ui" ? ui : undefined) },
    effect: () => {},
    relay: { snapshot: () => ({ origin: COMMUNITY, viewer: VIEWER, scope: SCOPE }) },
    conversation: { registerAccessory: (entry: (typeof registered)[number]) => registered.push(entry) },
    host: {
      runCommand: (id: string, input: string) => {
        assert.equal(id, "answer-ratings");
        const request: unknown = JSON.parse(input);
        assert.ok(isRequest(request));
        requests.push(request);
        if (request.action === "status") return Promise.resolve(configured === null ? null : JSON.stringify({ ok: true, configured }));
        return Promise.resolve((replies.length > 1 ? replies.shift() : replies[0]) ?? null);
      },
    },
  };
  // The fake has only the services the plugin reads; Buzz's Context type is the whole host.
  plugin.apply(services as unknown as Context);
  const accessory = registered[0];
  assert.ok(accessory);
  assert.equal(accessory.placement, "message");
  const { component } = accessory;
  const ratings = () => requests.flatMap((request) => (request.rating ? [request.rating] : []));
  async function show(message: object = {}, scope = SCOPE) {
    const root = document.body.appendChild(document.createElement("div"));
    const shown = { id: "m1", channelId: "c1", authorId: AGENT, content: ANSWER, ...message };
    await React.act(async () => createRoot(root).render(React.createElement(component, { message: shown, scope })));
    const find = (name: string) => [...root.querySelectorAll("button")].find((button) => (button.getAttribute("aria-label") ?? button.textContent) === name);
    const press = (name: string) => React.act(async () => {
      const button = find(name);
      assert.ok(button, `${name} in: ${root.textContent}`);
      button.click();
    });
    const type = (text: string) => React.act(async () => {
      const input = root.querySelector("input");
      assert.ok(input);
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")?.set?.call(input, text);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    return { root, find, press, type };
  }
  return { requests, ratings, show };
}
test.beforeEach(() => localStorage.clear());

test("plugin.js exports inject, apply and VERSION", () => {
  assert.deepEqual(plugin.inject, ["react", "conversation", "relay", "host"]);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
});

test("a marker in exactly the agreed form is read", () => {
  const read = { promptVersion: "p.1", model: "vendor/model-1", tools: ["search", "docs:read"] };
  assert.deepEqual(plugin.answerMarker(ANSWER), read);
  assert.deepEqual(plugin.answerMarker(`${ANSWER}\n \n`), read, "blank lines after it");
  assert.deepEqual(plugin.answerMarker(ANSWER.replaceAll("\n", "\r\n")), read);
  assert.deepEqual(plugin.answerMarker(`Hi\n\n${line({ ...BODY, tools_called: [] })}`)?.tools, []);
});

test("anything else is not a marker", () => {
  const cases: Record<string, string> = {
    "no marker": "The answer.",
    "only a marker": MARKER,
    "no blank line before it": `The answer.\n${MARKER}`,
    "text after it": `${ANSWER}\nMore.`,
    "another version": ANSWER.replace("v1", "v2"),
    "indented": `The answer.\n\n ${MARKER}`,
    "not JSON": "Hi\n\n[//]: # (agent-answer:v1 {prompt})",
    "a list": "Hi\n\n[//]: # (agent-answer:v1 [1])",
  };
  const bodies: Record<string, unknown> = {
    "a missing field": { prompt_version: "p", model: "m" },
    "another field": { ...BODY, extra: "x" },
    "an empty value": { ...BODY, model: "" },
    "a space in a value": { ...BODY, model: "a b" },
    "markup in a value": { ...BODY, model: "<b>" },
    "a long value": { ...BODY, model: "m".repeat(129) },
    "a number for a value": { ...BODY, prompt_version: 1 },
    "tools as text": { ...BODY, tools_called: "search" },
    "a tool that is no text": { ...BODY, tools_called: [null] },
    "too many tools": { ...BODY, tools_called: Array.from({ length: 65 }, () => "t") },
    "a long line": { ...BODY, tools_called: Array.from({ length: 64 }, () => "t".repeat(100)) },
  };
  for (const [name, body] of Object.entries(bodies)) cases[name] = `Hi\n\n${line(body)}`;
  for (const [name, content] of Object.entries(cases)) assert.equal(plugin.answerMarker(content), null, name);
});

test("Markdown draws nothing for the marker, and shows it only without the blank line", () => {
  assert.deepEqual(LinearMarkdown.fromMarkdown(ANSWER).children.map((node) => node.type), ["paragraph", "definition"]);
  assert.deepEqual(LinearMarkdown.fromMarkdown(`The answer.\n${MARKER}`).children.map((node) => node.type), ["paragraph"]);
});

test("a star sends the whole rating to the community on screen, and shows it", async () => {
  const app = buzz();
  const { root, find, press } = await app.show({ threadRootId: "t1" });
  assert.match(root.textContent ?? "", /Was this answer helpful\?/);
  assert.equal(find("Add a note"), undefined);
  await press("4 out of 5 stars");
  const [sent] = app.ratings();
  assert.ok(sent);
  const { created_at: at, ...rest } = sent;
  assert.deepEqual(rest, { message_id: "m1", channel_id: "c1", thread_id: "t1", agent_id: AGENT, ...BODY, rating: 4, rater_pubkey: VIEWER, note: null });
  assert.equal(new Date(String(at)).toISOString(), at);
  assert.equal(app.requests.at(-1)?.community, COMMUNITY);
  assert.ok(find("4 out of 5 stars, your rating"));
  assert.equal(root.querySelectorAll("[data-filled]").length, 4);
  assert.equal(root.querySelector("[role=status]")?.textContent, "Rating sent");
});

test("stars are named buttons in a named group", async () => {
  const { root } = await buzz().show();
  const group = root.querySelector("[role=group]");
  assert.equal(document.getElementById(group?.getAttribute("aria-labelledby") ?? "")?.textContent, "Was this answer helpful?");
  assert.deepEqual([...(group?.querySelectorAll("button") ?? [])].map((star) => star.getAttribute("aria-label")), [1, 2, 3, 4, 5].map((n) => `${n} out of 5 stars`));
});

test("an answer outside a thread has a null thread_id", async () => {
  const app = buzz();
  await (await app.show()).press("1 out of 5 stars");
  assert.equal(app.ratings()[0]?.thread_id, null);
});

test("rating again replaces: the note stays with new stars, also after a restart, and can be cleared", async () => {
  const app = buzz();
  const { press, type } = await app.show();
  await press("2 out of 5 stars");
  await press("Add a note");
  await type("  Missed the price.  ");
  await press("Send note");
  await press("5 out of 5 stars");
  assert.deepEqual(app.ratings().map(({ rating, note }) => [rating, note]), [[2, null], [2, "Missed the price."], [5, "Missed the price."]]);
  assert.equal(localStorage.getItem(KEY), JSON.stringify([[VIEWER, "m1", 5, "Missed the price."]]));

  const restarted = buzz();
  const again = await restarted.show();
  assert.ok(again.find("5 out of 5 stars, your rating"));
  await again.press("3 out of 5 stars");
  await again.press("Edit note");
  await again.type("");
  await again.press("Send note");
  assert.deepEqual(restarted.ratings().map(({ rating, note }) => [rating, note]), [[3, "Missed the price."], [3, null]]);
});

test("a failure is shown with its reason, keeps nothing, and Retry sends the same rating", async () => {
  const app = buzz({ replies: ['{"ok":false,"error":"the rating service could not be reached."}', null, "not json", '{"ok":true}'] });
  const { root, find, press } = await app.show();
  const alert = () => root.querySelector("[role=alert]")?.textContent;
  await press("3 out of 5 stars");
  assert.equal(alert(), "Rating not sent: the rating service could not be reached.");
  assert.equal(localStorage.getItem(KEY), null);
  for (let i = 0; i < 2; i++) {
    await press("Retry");
    assert.equal(alert(), "Rating not sent: the rating helper did not answer.");
  }
  await press("Retry");
  assert.equal(alert(), undefined);
  assert.equal(find("Retry"), undefined);
  assert.deepEqual(app.ratings().map(({ rating }) => rating), [3, 3, 3, 3]);
});

test("without a rating service, or without the helper, nothing is drawn or sent", async () => {
  for (const configured of [false, null]) {
    const app = buzz({ configured });
    const { root } = await app.show();
    await app.show({ id: "m2" });
    assert.equal(root.innerHTML, "");
    assert.deepEqual(app.requests, [{ action: "status", community: COMMUNITY }], "asked once, not for every message");
  }
});

test("messages that cannot be rated never reach the helper", async () => {
  const app = buzz();
  for (const message of [{ content: "The answer." }, { authorId: VIEWER }, { audience: "agents" }, { pluginRequest: { id: "r" } }, { diff: { truncated: false } }]) {
    assert.equal((await app.show(message)).root.innerHTML, "", JSON.stringify(message));
  }
  assert.equal((await app.show({}, `wss://other.example:${VIEWER}`)).root.innerHTML, "", "another community's message");
  assert.deepEqual(app.requests, []);
});

test("unreadable kept ratings are ignored, and only the last 200 are kept", async () => {
  localStorage.setItem(KEY, JSON.stringify([...Array.from({ length: 200 }, (_, i) => [VIEWER, `old${i}`, 1, null]), [VIEWER, "m1", 9, null], "x"]));
  const { find, press } = await buzz().show();
  assert.ok(find("5 out of 5 stars"));
  await press("5 out of 5 stars");
  const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "");
  assert.ok(Array.isArray(kept));
  assert.equal(kept.length, 200);
  assert.deepEqual([kept[0], kept[199]], [[VIEWER, "old1", 1, null], [VIEWER, "m1", 5, null]]);
});

test("Buzz's own button and text field draw the controls when Buzz has them", async () => {
  const Button = ({ variant: _variant, size: _size, ...props }: PluginButtonProps) => React.createElement("button", { ...props, "data-ui": "" });
  const Input = ({ onValueChange, ...props }: PluginInputProps) =>
    React.createElement("input", { ...props, "data-ui": "", onChange: (event: ChangeEvent<HTMLInputElement>) => onValueChange?.(event.target.value) });
  const app = buzz({ ui: { Button, Input } });
  const { root, press, type } = await app.show();
  await press("4 out of 5 stars");
  await press("Add a note");
  await type("Clear.");
  await press("Send note");
  assert.deepEqual(app.ratings().map(({ rating, note }) => [rating, note]), [[4, null], [4, "Clear."]]);
  assert.equal(root.querySelectorAll("button:not([data-ui]), input:not([data-ui])").length, 0);
});
