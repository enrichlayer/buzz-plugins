// Coding controls adds its stylesheets to the document once, when it is applied (src/styles.ts, installStylesheets),
// instead of a <style> in every view it draws. fixtures/conversion-snapshots-per-view-styles.json holds the
// conversion snapshots as they were recorded while each view drew its own <style>; fixtures/conversion-snapshots.json
// was re-recorded once for this change, and the first test proves it differs from them by those <style> elements only.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import React, { act } from "react";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://buzz.example/app" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.navigator ??= dom.window.navigator;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const plugin = await import("./plugin.js");

const h = React.createElement;
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const perViewStyles = read("conversion-snapshots-per-view-styles.json");
const snapshots = read("conversion-snapshots.json");
/** A <style> element as the snapshots record it: its digest (escaped too, inside JSON), or its text (static markup). */
const STYLE_ELEMENT = /<style(?: sha256=\\?"([0-9a-f]{16})\\?"\/>|>([\s\S]*?)<\/style>)/g;
const digest = (css) => createHash("sha256").update(css).digest("hex").slice(0, 16);
/** The stylesheets each view drew before: CHOICE_CSS alone, CHOICE_CSS + BUZZ_COMPONENT_CSS, and the question card's. */
const CHOICE = "427ad36e9df62acb";
const CHOICE_AND_COMPONENTS = "c5cc778f7af6c48f";
const QUESTION_CARD = "7a237c9fc7a6f297";

const ME = "a".repeat(64);
const SCOPE = `https://community.example:${ME}`;
const noop = () => {};

/** apply() with fakes of the services it injects and an effect that keeps the cleanups to run on dispose. */
function applyPlugin(relay = { snapshot: () => ({ status: "connecting" }), subscribe: () => noop }) {
  const registered = { messages: {}, panels: {} };
  const cleanups = [];
  plugin.apply({
    react: React,
    relay,
    conversation: {
      registerMessage: (value) => { registered.messages[value.id] = value; },
      registerAccessory: noop,
      registerTool: noop,
    },
    panels: { register: (value) => { registered.panels[value.id] = value; } },
    agents: { addTool: noop, addInstructions: noop },
    effect: (execute) => { cleanups.push(execute()); },
  });
  return { registered, dispose: () => { for (const cleanup of cleanups.splice(0)) cleanup(); } };
}
const documentSheets = () => [...document.querySelectorAll("style")];

async function mount(element) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  return { container, async unmount() { await act(async () => root.unmount()); container.remove(); } };
}

test("the re-recorded snapshots are the per-view-style snapshots without their <style> elements", () => {
  assert.deepEqual(Object.keys(snapshots), Object.keys(perViewStyles));
  let removed = 0;
  for (const [name, recorded] of Object.entries(perViewStyles)) {
    removed += [...recorded.matchAll(STYLE_ELEMENT)].length;
    assert.equal(snapshots[name], recorded.replace(STYLE_ELEMENT, ""), `snapshot ${name}`);
    assert.doesNotMatch(snapshots[name], /<style/, `snapshot ${name}`);
  }
  assert.equal(removed, 75);
  const digests = new Set();
  for (const recorded of Object.values(perViewStyles)) {
    for (const [, recordedDigest, css] of recorded.matchAll(STYLE_ELEMENT)) digests.add(recordedDigest ?? digest(css));
  }
  assert.deepEqual([...digests].sort(), [CHOICE, CHOICE_AND_COMPONENTS, QUESTION_CARD].sort());
});

test("apply adds each stylesheet once, with the CSS text and order every view drew", () => {
  const { dispose } = applyPlugin();
  try {
    const sheets = documentSheets();
    assert.equal(sheets.length, 2);
    assert.ok(sheets.every((sheet) => sheet.parentNode === document.head));
    const [choice, components] = sheets.map((sheet) => sheet.textContent);
    assert.equal(digest(choice), CHOICE);
    assert.equal(digest(choice + components), CHOICE_AND_COMPONENTS);
    // The question card drew its own rules, which CHOICE_CSS starts with, then the same components.
    const lines = choice.split("\n");
    const card = lines.map((_, i) => lines.slice(0, i + 1).join("\n")).find((start) => digest(start + components) === QUESTION_CARD);
    assert.ok(card, "the question card's rules start CHOICE_CSS");
  } finally { dispose(); }
});

test("views drawn in messages and panels are styled by the document's stylesheets, one copy while they are mounted", async () => {
  const thread = { snapshot: () => ({ status: "loading", targetStatus: "loading", replies: [] }), subscribe: () => noop,
    refresh: async () => {}, loadMore: async () => {}, dispose: noop };
  const observed = { snapshot: () => ({ status: "loading", events: [] }), subscribe: () => noop, refresh: async () => {}, dispose: noop };
  const session = { viewer: ME, thread: () => thread, observe: () => observed, read: async () => [] };
  const snapshot = { status: "ready", generation: 1, scope: SCOPE, session, viewer: ME };
  const { registered, dispose } = applyPlugin({ snapshot: () => snapshot, subscribe: () => noop });
  const content = plugin.codingPlanContent([{ text: "Write tests", status: "in_progress" }], { now: new Date(Date.UTC(2026, 0, 1)) });
  const message = { id: "b".repeat(64), channelId: "chan-1", authorId: ME, createdAt: 1_767_225_600, content, attachments: [] };
  const card = await mount(h(registered.messages["work-plan"].component, { message }));
  const panel = await mount(h(registered.panels["work-details"].component, {
    target: "enrichlayer.coding:work-details", scope: SCOPE, close: noop, context: { channelId: "chan-1", rootId: "c".repeat(64) } }));
  try {
    const plan = card.container.querySelector(".el-work-plan[data-el-choice]");
    const details = panel.container.querySelector(".el-work-details[data-el-choice]");
    assert.ok(plan && details);
    assert.equal(documentSheets().length, 2);
    // .el-work-plan { max-width:100% } and .el-work-details[data-el-choice] { max-width:none } (CHOICE_CSS) win over
    // [data-el-choice] { max-width: 640px }; without the stylesheets neither element has a max-width.
    const styled = [plan, details].map((element) => window.getComputedStyle(element).maxWidth);
    assert.deepEqual(styled, ["100%", "none"]);
    dispose();
    assert.equal(documentSheets().length, 0);
    assert.deepEqual([plan, details].map((element) => window.getComputedStyle(element).maxWidth), ["", ""]);
  } finally {
    dispose();
    await card.unmount();
    await panel.unmount();
  }
});

test("disposing the plugin removes its stylesheets; applying it twice adds them once", () => {
  const first = applyPlugin();
  const sheets = documentSheets();
  const second = applyPlugin();
  assert.deepEqual(documentSheets(), sheets);
  first.dispose();
  assert.deepEqual(documentSheets(), sheets);
  second.dispose();
  assert.equal(documentSheets().length, 0);
  const again = applyPlugin();
  assert.equal(documentSheets().length, 2);
  again.dispose();
  assert.equal(documentSheets().length, 0);
});
