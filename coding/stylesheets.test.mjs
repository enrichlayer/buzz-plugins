// Coding controls adds its three stylesheets to the document's head once, when it is applied, in the order
// [questionCardStyles, CHOICE_CSS, BUZZ_COMPONENT_CSS] (src/styles.ts, installStylesheets), and removes them on dispose;
// no view draws a <style>. fixtures/conversion-snapshots-per-view-styles.json holds the conversion snapshots of 1.0.2,
// where each view drew its own <style>; fixtures/conversion-snapshots.json was re-recorded once for this change, and the
// first test proves it differs from them by those <style> elements only.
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
/** The stylesheets views drew in 1.0.2: CHOICE_CSS alone, CHOICE_CSS + BUZZ_COMPONENT_CSS, and the question card's. */
const CHOICE = "427ad36e9df62acb";
const CHOICE_AND_COMPONENTS = "c5cc778f7af6c48f";
const QUESTION_CARD = "7a237c9fc7a6f297";

const ME = "a".repeat(64);
const AGENT = "b".repeat(64);
const CH = "chan-1";
const SCOPE = `https://community.example:${ME}`;
const T0 = 1_767_225_600;
const SIG = "0".repeat(128);
const id = (n) => n.toString(16).padStart(64, "0");
const THREAD = id(0x100);
const noop = () => {};

function note({ id: eventId, pubkey = AGENT, at = T0, content, root, parent }) {
  return { id: eventId, pubkey, created_at: at, kind: 9, content, sig: SIG,
    tags: [["h", CH], ...(root ? [["e", root, "", "root"]] : []), ...(parent ? [["e", parent, "", "reply"]] : [])] };
}
function rowOf(event) {
  const parent = event.tags.find((t) => t[0] === "e" && t[3] === "reply")?.[1];
  const root = event.tags.find((t) => t[0] === "e" && t[3] === "root")?.[1] ?? parent;
  return { id: event.id, channelId: CH, authorId: event.pubkey, createdAt: event.created_at, content: event.content, mentions: [],
    attachments: [], reactions: [], replyCount: 0, participants: [], ...(root ? { threadRootId: root } : {}), ...(parent ? { replyParentId: parent } : {}) };
}
function artifact({ id: eventId, d, root, type = "buzz.agent_prompt", title = "Question", content }) {
  return { id: eventId, pubkey: AGENT, created_at: T0, kind: 45010, sig: SIG, content: JSON.stringify(content),
    tags: [["ar", "1"], ["d", d], ["h", CH], ["type", type], ["op", "create"], ["title", title], ["root", root]] };
}
function readEvents(events, filters) {
  const matches = (event, filter) => (!filter.kinds || filter.kinds.includes(event.kind)) && (!filter.ids || filter.ids.includes(event.id)) &&
    (!filter.authors || filter.authors.includes(event.pubkey)) &&
    Object.entries(filter).every(([key, values]) => !key.startsWith("#") || !values || event.tags.some((tag) => tag[0] === key.slice(1) && values.includes(tag[1])));
  return [...new Set(filters.flatMap((filter) => events.filter((event) => matches(event, filter))))];
}
/** A relay session over a list of events, with what the views drawn here read. */
function fakeSession(events = []) {
  const view = (snapshot) => ({ snapshot: () => snapshot, subscribe: () => noop, refresh: async () => {}, loadMore: async () => {}, dispose: noop });
  const session = {
    viewer: ME,
    observe: (filters) => view({ status: "ready", events: readEvents(events, filters) }),
    read: async (filters) => readEvents(events, filters),
    artifacts: { sync: (filter) => view({ status: "live", events: readEvents(events, [filter]) }), follow: () => noop },
    thread: (channelId, messageId, options = {}) => view(options.exact
      ? { status: "loading", targetStatus: "loading", root: undefined, replies: [], canLoadMore: false, limited: false }
      : { status: "loading", root: undefined, replies: [], canLoadMore: false, limited: false }),
    channels: { window: () => ({ rows: [] }), subscribeWindow: () => noop, ensure: noop },
    media: () => null,
    messages: { reply: () => id(0xfeed) },
  };
  return session;
}

/** apply() with fakes of the services it injects and an effect that keeps the cleanups to run on dispose. */
function applyPlugin(session = fakeSession()) {
  const registered = { messages: {}, accessories: {}, panels: {} };
  const cleanups = [];
  const snapshot = { status: "ready", generation: 1, scope: SCOPE, session, viewer: ME };
  plugin.apply({
    react: React,
    relay: { snapshot: () => snapshot, subscribe: () => noop },
    conversation: {
      registerMessage: (value) => { registered.messages[value.id] = value; },
      registerAccessory: (value) => { registered.accessories[value.id] = value; },
      registerTool: noop,
    },
    panels: { register: (value) => { registered.panels[value.id] = value; } },
    agents: { addTool: noop, addInstructions: noop },
    effect: (execute) => { cleanups.push(execute()); },
  });
  return { registered, session, dispose: () => { for (const cleanup of cleanups.splice(0)) cleanup(); } };
}
/** The stylesheets in the document, in order, as their texts. */
const documentSheets = () => [...document.querySelectorAll("style")].map((sheet) => {
  assert.equal(sheet.parentNode, document.head);
  return sheet.textContent;
});

/**
 * An element's computed style as a browser cascades the page: every stylesheet in tree order. jsdom applies sheets in
 * the order they were inserted, so the head and the body are copied into a new document, parsed in tree order, and the
 * first element of `view` matching `selector` is read there.
 */
function styleInTreeOrder(view, selector) {
  const marked = view.container.querySelector(selector);
  marked.setAttribute("data-test-read", "");
  try {
    const copy = new JSDOM(`<!doctype html><html><head>${document.head.innerHTML}</head><body>${document.body.innerHTML}</body></html>`);
    return copy.window.getComputedStyle(copy.window.document.querySelector("[data-test-read]"));
  } finally { marked.removeAttribute("data-test-read"); }
}

async function settle() {
  for (let i = 0; i < 6; i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}
async function mount(element) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  await settle();
  return { container, async unmount() { await act(async () => root.unmount()); container.remove(); } };
}

const plan = (text) => rowOf(note({ id: id(0x200), parent: THREAD,
  content: plugin.codingPlanContent([{ text, status: "in_progress" }], { now: new Date(T0 * 1000) }) }));
const suggestions = (n) => rowOf(note({ id: id(0x300 + n), parent: THREAD,
  content: "Done.\n\n```suggested-prompts\n" + JSON.stringify({ version: 1, suggestions: [{ label: "Tests", prompt: "Run the tests" }] }) + "\n```" }));

test("the re-recorded snapshots are the 1.0.2 snapshots without their <style> elements", () => {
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

test("apply adds the three stylesheets to the head once, in order, with the CSS text the views drew", () => {
  const { dispose } = applyPlugin();
  try {
    const [card, own, components, ...rest] = documentSheets();
    assert.deepEqual(rest, []);
    assert.equal(digest(card + own), CHOICE, "the card's rules, then the plugin's own: 1.0.2's CHOICE_CSS");
    assert.equal(digest(card + own + components), CHOICE_AND_COMPONENTS);
    assert.equal(digest(card + components), QUESTION_CARD);
  } finally { dispose(); }
  assert.deepEqual(documentSheets(), [], "disposing the plugin removes them");
});

test("no view draws a <style>; messages, accessories and panels are styled by the head's sheets", async () => {
  const anchor = note({ id: id(0x400), parent: THREAD, content: "Question for you" });
  const prompt = { version: 1, kind: "question", state: "open", questions: [
    { id: "db", header: "Database", question: "Which database?", options: [{ label: "Postgres" }, { label: "SQLite" }] }] };
  const { registered, session, dispose } = applyPlugin(fakeSession([anchor,
    artifact({ id: id(0x401), d: "00000000-0000-4000-8000-000000000012", root: anchor.id, content: prompt })]));
  const views = [];
  try {
    views.push(await mount(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session })));
    views.push(await mount(h(registered.messages["work-plan"].component, { message: plan("Write tests") })));
    views.push(await mount(h(registered.messages["agent-prompt-suggestions"].component, { message: suggestions(1) })));
    views.push(await mount(h(registered.panels["work-details"].component, {
      target: "enrichlayer.coding:work-details", scope: SCOPE, close: noop, context: { channelId: CH, rootId: THREAD } })));
    assert.ok(views[0].container.querySelector("[data-question-option]"), "the card is drawn");
    for (const view of views) assert.equal(view.container.querySelectorAll("style").length, 0);
    assert.equal(documentSheets().length, 3, "one copy of each sheet however many views are mounted");
    // .el-work-plan { max-width:100% } and .el-work-details[data-el-choice] { max-width:none } (CHOICE_CSS) win over
    // [data-el-choice] { max-width: 640px } (the card's rules); the question card keeps 640px.
    assert.deepEqual([[views[0], "[data-el-choice]"], [views[1], ".el-work-plan"], [views[3], ".el-work-details"]]
      .map(([view, selector]) => styleInTreeOrder(view, selector).maxWidth), ["640px", "100%", "none"]);
  } finally {
    dispose();
    for (const view of views) await view.unmount();
  }
});

test("a work plan before a question card keeps its own rules (the look it has with the card before it)", async () => {
  const anchor = note({ id: id(0x600), parent: THREAD, content: "Question for you" });
  const prompt = { version: 1, kind: "question", state: "open", questions: [
    { id: "db", header: "Database", question: "Which database?", options: [{ label: "Postgres" }, { label: "SQLite" }] }] };
  const { registered, session, dispose } = applyPlugin(fakeSession([anchor,
    artifact({ id: id(0x601), d: "00000000-0000-4000-8000-000000000016", root: anchor.id, content: prompt })]));
  const views = [];
  try {
    views.push(await mount(h(registered.messages["work-plan"].component, { message: plan("Write tests") })));
    views.push(await mount(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session })));
    const planStyle = styleInTreeOrder(views[0], ".el-work-plan");
    const summary = styleInTreeOrder(views[0], ".el-work-plan > summary");
    // 1.0.2, with the card's <style> after the plan's: max-width 640px and summary padding 4px 0. (Its line-height 1.6,
    // now inherited through `font: inherit`, is checked in a browser: jsdom does not expand the font shorthand.)
    assert.deepEqual([planStyle.maxWidth, summary.padding], ["100%", "6px 2px"]);
  } finally {
    dispose();
    for (const view of views) await view.unmount();
  }
});

test("a view that drew CHOICE_CSS alone gets the shared stylesheet's container rule", async () => {
  const { registered, dispose } = applyPlugin();
  let view;
  try {
    view = await mount(h(registered.messages["work-plan"].component, { message: plan("Write tests") }));
    // :root:root:root :is(…[data-el-choice]…) { font-family: var(--el-font-ui) } (BUZZ_COMPONENT_CSS); 1.0.2 drew the
    // plan with CHOICE_CSS alone, which has no font-family for it.
    assert.equal(styleInTreeOrder(view, ".el-work-plan").fontFamily, "var(--el-font-ui)");
  } finally {
    dispose();
    await view?.unmount();
  }
});

test("a coding question whose recorded answer cannot be read is styled like the other cards", async () => {
  const prompt = { id: "00000000-0000-4000-8000-000000000077", kind: "question", title: "Which colour?", multiple: false, allowOther: false,
    options: [{ id: "option1", label: "Red" }, { id: "option2", label: "Blue" }] };
  const question = note({ id: id(0x501), parent: THREAD, content: plugin.choiceContent(prompt) });
  const receipt = artifact({ id: id(0x502), d: prompt.id, root: question.id, type: "enrichlayer.coding_answer", title: "Coding answer",
    content: { version: 1, answerEvent: id(0x5ff) } });
  const { registered, dispose } = applyPlugin(fakeSession([note({ id: THREAD, pubkey: ME, content: "Thread" }), question, receipt]));
  let view;
  try {
    view = await mount(h(registered.messages["remote-coding-choice"].component, { message: rowOf(question) }));
    assert.equal(view.container.innerHTML,
      '<article data-el-choice=""><p>Which colour?</p><p role="alert">The recorded answer could not be verified.</p></article>');
    // 1.0.2 drew this card with no stylesheet: no max-width and the browser's paragraph margins.
    assert.equal(styleInTreeOrder(view, "article").maxWidth, "640px");
    assert.equal(styleInTreeOrder(view, "article p").marginTop, "12px");
  } finally {
    dispose();
    await view?.unmount();
  }
});

test("applying the plugin twice keeps one copy; only the last dispose removes it", () => {
  const first = applyPlugin();
  const sheets = documentSheets();
  const second = applyPlugin();
  assert.equal(sheets.length, 3);
  assert.deepEqual(documentSheets(), sheets);
  first.dispose();
  assert.deepEqual(documentSheets(), sheets);
  second.dispose();
  assert.deepEqual(documentSheets(), []);
  const again = applyPlugin();
  assert.equal(documentSheets().length, 3);
  again.dispose();
  assert.deepEqual(documentSheets(), []);
});
