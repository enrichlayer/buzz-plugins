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
import { h, plugin, ME, CH, SCOPE, id, THREAD, noop, note, rowOf, artifact, fakeSession, applyPlugin, documentSheets, styleInTreeOrder, mount, plan, suggestions, present } from "./test-dom.ts";
import type { Mounted } from "./test-dom.ts";
import type { ChoicePrompt } from "../src/choice.ts";

// a fixture recorded by the conversion test: each snapshot's name and its text
const read = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as Record<string, string>;
const perViewStyles = read("conversion-snapshots-per-view-styles.json");
const snapshots = read("conversion-snapshots.json");
/** A <style> element as the snapshots record it: its digest (escaped too, inside JSON), or its text (static markup). */
const STYLE_ELEMENT = /<style(?: sha256=\\?"([0-9a-f]{16})\\?"\/>|>([\s\S]*?)<\/style>)/g;
const digest = (css: string) => createHash("sha256").update(css).digest("hex").slice(0, 16);
/** The stylesheets views drew in 1.0.2: CHOICE_CSS alone, CHOICE_CSS + BUZZ_COMPONENT_CSS, and the question card's. */
const CHOICE = "427ad36e9df62acb";
const CHOICE_AND_COMPONENTS = "c5cc778f7af6c48f";
const QUESTION_CARD = "7a237c9fc7a6f297";
/** CHOICE_CSS as it is now: 1.0.2's without the coloured edge on the question shortcut, with Buzz's own list and corner radii. */
const CHOICE_NOW = "a5b0723bf7d5b086";

test("the re-recorded snapshots are the 1.0.2 snapshots without their <style> elements", () => {
  assert.deepEqual(Object.keys(snapshots), Object.keys(perViewStyles));
  let removed = 0;
  for (const [name, recorded] of Object.entries(perViewStyles)) {
    removed += [...recorded.matchAll(STYLE_ELEMENT)].length;
    if (name === "codingPlanContent.schema-breaks") continue; // changed by a bug fix: the next test
    assert.equal(snapshots[name], recorded.replace(STYLE_ELEMENT, ""), `snapshot ${name}`);
    assert.doesNotMatch(snapshots[name], /<style/, `snapshot ${name}`);
  }
  assert.equal(removed, 75);
  const digests = new Set<string>();
  for (const recorded of Object.values(perViewStyles)) {
    for (const [, recordedDigest, css] of recorded.matchAll(STYLE_ELEMENT)) digests.add(recordedDigest ?? digest(css));
  }
  assert.deepEqual([...digests].sort(), [CHOICE, CHOICE_AND_COMPONENTS, QUESTION_CARD].sort());
});

test("the one snapshot a bug fix changed: a plan step whose status is a list is refused, as other bad input is", () => {
  // a snapshot recorded by the conversion test: the outcome of each plan input, a JSON array
  const before = JSON.parse(present(perViewStyles["codingPlanContent.schema-breaks"])) as unknown[];
  // the same snapshot after the fix
  const after = JSON.parse(present(snapshots["codingPlanContent.schema-breaks"])) as unknown[];
  assert.equal(after.length, before.length);
  // Item 9 is [{ text: "x", status: ["pending"] }], which 1.0.2 wrote out as a pending step.
  assert.equal(before[9], "**Work plan**\n\n- [ ] x\n\n<!-- enrichlayer.work-plan.v1 -->");
  assert.deepEqual(after[9], { name: "Error", message: "Give one to 32 single-line tasks, each with text and a pending, in_progress, blocked, skipped or done status." });
  assert.deepEqual(after.filter((_, i) => i !== 9), before.filter((_, i) => i !== 9));
});

test("apply adds the three stylesheets to the head once, in order: the card's, its own, then its scoped copy of the shared one", () => {
  const { dispose } = applyPlugin();
  try {
    const [card, own, components, ...rest] = documentSheets();
    assert.deepEqual(rest, []);
    assert.equal(digest(card + own), CHOICE_NOW, "the card's rules, then the plugin's own");
    // The shared component styles, scoped to coding's root (src/standard.json, buzzComponentsRoot), as npm run sync wrote them,
    // then the declarations Linear's page rules gave coding's elements (src/styles.ts, PAGE_RULES_CSS; page-rules.test.ts).
    assert.equal(components, readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8") +
      "\n:root:root:root:root [data-el-button]:where([data-el-choice], [data-el-choice] *) { display: inline-flex; align-items: center; justify-content: center; padding: 0 var(--space-4, 1rem); border: 0; background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); line-height: inherit; }\n");
    assert.match(present(components), /:where\(\[data-el-choice\], \[data-el-choice\] \*\)/);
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
    assert.deepEqual(([[views[0], "[data-el-choice]"], [views[1], ".el-work-plan"], [views[3], ".el-work-details"]] satisfies [Mounted, string][])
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
  const prompt: ChoicePrompt = { id: "00000000-0000-4000-8000-000000000077", kind: "question", title: "Which colour?", multiple: false, allowOther: false,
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
