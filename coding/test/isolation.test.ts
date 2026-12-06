// Coding controls on its own (AGENTS.md, One repository, independent plugins): a plan step's issue link when Linear's
// page cannot be opened (Linear disabled or missing, or Buzz failing to open it), and the two panels Deck 1.0.3 draws
// with its own props when Buzz opens them with only its panel contract (Deck missing).
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act } from "react";
import { T0, THREAD, CH, SCOPE, applyPlugin, dom, fakeSession, h, id, mount, note, plugin, present, rowOf, settle, styleInTreeOrder } from "./test-dom.ts";

/** A work plan whose blocked step names a Linear issue by its key (the only form a plan step carries). */
function blockedPlan() {
  const content = plugin.codingPlanContent([{ text: "Deploy", status: "blocked", blocker: { what: "Release freeze", issue: "OPS-1" } }],
    { now: new Date(T0 * 1000) });
  return rowOf(note({ id: id(0xc01), parent: THREAD, content }));
}

/** Clicks the step's issue link with Buzz's navigation answering `open`, and returns the alert shown and the targets opened. */
async function openIssue(open: (target: unknown) => Promise<unknown>) {
  const opened: unknown[] = [];
  const navigation = { open: (target: unknown) => { opened.push(target); return open(target); } };
  const { registered, dispose } = applyPlugin(fakeSession(), { navigation });
  const view = await mount(h(present(registered.messages["work-plan"]).component, { message: blockedPlan() }));
  try {
    const link = present(view.container.querySelector('[aria-label="Open issue OPS-1"]'));
    await act(async () => { link.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })); });
    await settle();
    return { opened, alert: view.container.querySelector('[role="alert"]')?.textContent };
  } finally {
    dispose();
    await view.unmount();
  }
}

test("a plan step names its Linear issue by key: the link asks Buzz to open Linear's page, as the only way to reach it", async () => {
  const { opened, alert } = await openIssue(async () => ({ status: "opened" }));
  assert.deepEqual(opened, [{ version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { issue: "OPS-1" },
    scope: { communityOrigin: SCOPE.slice(0, SCOPE.lastIndexOf(":")), viewer: SCOPE.slice(SCOPE.lastIndexOf(":") + 1) } }]);
  assert.equal(alert, undefined);
  // The agent tool takes only a key (ABC-123); a web address is refused, so a plan never carries one to link to.
  assert.throws(() => plugin.codingPlanContent([{ text: "x", status: "pending", issue: "https://linear.app/team/issue/OPS-1" }]),
    /Name an issue by its key, such as ABC-123\./);
});

test("with Linear disabled or missing, or Buzz failing to open its page, the issue link says so in a plain sentence", async () => {
  for (const reason of ["not-found", "unavailable", "denied", "invalid-target", "timeout", "host-error"]) {
    const { alert } = await openIssue(async () => ({ status: "failed", reason }));
    assert.equal(alert, " Buzz could not open the issue.", reason);
  }
  assert.equal((await openIssue(async () => undefined)).alert, " Buzz could not open the issue.", "a host that answers nothing");
  assert.equal((await openIssue(async () => { throw new Error("navigation failed"); })).alert, " Buzz could not open the issue.", "open throws");
});

test("the panels Deck draws with its own props draw nothing and throw nothing when Buzz opens them with its panel contract", async () => {
  const { registered, dispose } = applyPlugin();
  const views = [];
  try {
    for (const [panelId, target] of [["decision-feed", "enrichlayer.coding:decision-feed"], ["question-shortcut", "enrichlayer.coding:question-shortcut"]]) {
      const panel = present(registered.panels[panelId]);
      assert.equal(panel.matches?.(target), true);
      // Buzz's panel props: the target, where it was opened and close; none of Deck's (scope, refresh, onSnapshot, session,
      // agent, openQuestion).
      const view = await mount(h(panel.component, { target, context: { channelId: CH, rootId: THREAD }, close: () => {} }));
      views.push(view);
      assert.equal(view.container.innerHTML, "", panelId);
    }
  } finally {
    dispose();
    for (const view of views) await view.unmount();
  }
});

test("coding's copy of the shared component styles styles only coding's own elements, not another plugin's", async () => {
  const { registered, dispose } = applyPlugin();
  const view = await mount(h(present(registered.messages["work-plan"]).component, { message: blockedPlan() }));
  const others = document.createElement("div");
  others.innerHTML = '<div data-el-review><button type="button">Review</button></div><div data-el-deck><span>Deck</span></div>';
  document.body.append(others);
  try {
    // :root:root:root :is(…[data-el-review]…[data-el-deck]…[data-el-choice]…) { font-family: var(--el-font-ui) }, scoped to
    // coding's root: an element of coding's keeps it, Review's and Deck's do not (their own copies style them).
    assert.equal(styleInTreeOrder(view, ".el-work-plan").fontFamily, "var(--el-font-ui)");
    const copy = new JSDOM(`<!doctype html><html><head>${document.head.innerHTML}</head><body>${others.innerHTML}</body></html>`);
    for (const selector of ["[data-el-review]", "[data-el-deck]"]) {
      assert.equal(copy.window.getComputedStyle(present(copy.window.document.querySelector(selector))).fontFamily, "", selector);
    }
  } finally {
    others.remove();
    dispose();
    await view.unmount();
  }
});
