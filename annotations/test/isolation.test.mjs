// Annotations without el-buzz-theme. The theme replaces Buzz's <pre> with its own code element, marked
// `code[data-el-buzz-syntax]`; Annotations reads a selection in either as code. These tests prove the same anchor with
// the theme on and off, and that a marker in a shape Annotations does not expect (or one that throws), or the theme
// going away while a code block is on screen, leaves Annotations working on Buzz's own markup and throwing nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import React from "react";
import { apply } from "../plugin.js";

const CHANNEL = "fixture-channel";
const CODE_ID = "b".repeat(64);
const CONTENT = "Here:\n\n```ts\nlet x = 1;\nx++;\n```\n";
const LINES = "<span data-line>let x = 1;</span><span data-line>x++;</span>";
/** Buzz's own code block, as it draws one with el-buzz-theme off. */
const BUZZ_BLOCK = `<pre><code id="c" class="language-ts">${LINES}</code></pre>`;
/** el-buzz-theme's code element, which replaces Buzz's <pre> while the theme is on. */
const THEME_BLOCK = `<code id="c" data-el-buzz-syntax="ts">${LINES}</code>`;
const CODE_HEADING = "Selection · ts lines 1–2\n\n```\nx = 1;\nx++\n```\n\nNote\n\n<!-- enrichlayer.annotation.v1 ";
const PROSE_HEADING = "Selection · “x = 1;”\n\nNote\n\n<!-- enrichlayer.annotation.v1 ";
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Runs `run` with Annotations' observer on one message holding `block`, with no other plugin present. */
async function withMessage(block, run) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error));
  const dom = new JSDOM(
    `<!doctype html><html><head></head><body><div data-channel-timeline="${CHANNEL}"><div data-message-id="${CODE_ID}"><div data-message-action-anchor id="body">${block}</div></div></div></body></html>`,
    { pretendToBeVisual: true, virtualConsole },
  );
  const { window } = dom;
  window.Range.prototype.getBoundingClientRect = () => ({ left: 100, top: 200, bottom: 220, right: 300, width: 200, height: 20 });
  const saved = {};
  for (const [key, value] of Object.entries({ window, document: window.document, navigator: window.navigator })) {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const replies = [];
  let effect;
  apply({
    react: React,
    relay: {
      snapshot: () => ({
        status: "ready",
        session: {
          read: async () => [{ id: CODE_ID, kind: 9, content: CONTENT, tags: [] }],
          messages: { reply: (...args) => void replies.push(args) },
        },
      }),
    },
    conversation: { registerMessage() {} },
    effect: (fn) => {
      effect = fn;
    },
  });
  const dispose = effect();
  const document = window.document;
  const editor = document.querySelector('[data-el-annotation="editor"]');
  const view = {
    window,
    replies,
    launcher: document.querySelector('[data-el-annotation="launcher"]'),
    editor,
    input: editor.querySelector("textarea"),
    submit: editor.querySelector("[data-primary]"),
    /** Selects from line `startLine` at `startOffset` to line `endLine` at `endOffset` of the block's #c. */
    async select(startLine, startOffset, endLine, endOffset) {
      const code = document.getElementById("c");
      const range = document.createRange();
      range.setStart(code.children[startLine].firstChild, startOffset);
      range.setEnd(code.children[endLine].firstChild, endOffset);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new window.Event("pointerup"));
      await flush();
    },
    /** Opens the editor from the launcher, writes "Note" and sends; returns the reply's content. */
    async send() {
      view.launcher.click();
      view.input.value = "Note";
      view.input.dispatchEvent(new window.Event("input"));
      view.submit.click();
      for (let i = 0; i < 5; i += 1) await flush();
      return replies.at(-1)?.[2];
    },
  };
  try {
    await run(view);
    assert.deepEqual(errors, [], "nothing thrown in Buzz's page");
  } finally {
    dispose();
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    window.close();
  }
}

/** The reply sent for a selection of lines 1–2 from "x" to "x++", in a message holding `block`. */
async function codeReply(block) {
  let reply;
  await withMessage(block, async (view) => {
    await view.select(0, 4, 1, 3);
    assert.equal(view.launcher.hidden, false);
    reply = await view.send();
  });
  return reply;
}

test("with el-buzz-theme on or off, a selection in a code block gives the same code annotation", async () => {
  const off = await codeReply(BUZZ_BLOCK);
  const on = await codeReply(THEME_BLOCK);
  assert.ok(off.startsWith(CODE_HEADING), off);
  assert.equal(on, off);
});

test("a theme marker in a shape Annotations does not read, or that throws, leaves the selection read as prose", async () => {
  const shapes = {
    // A className that is not a string, as an SVG element's is.
    "className not a string": (code) => Object.defineProperty(code, "className", { get: () => ({ baseVal: "language-ts" }) }),
    // The theme's element throwing when Annotations reads it.
    "className throws": (code) =>
      Object.defineProperty(code, "className", {
        get() {
          throw new Error("el-buzz-theme failed");
        },
      }),
    "querySelectorAll throws": (code) =>
      Object.defineProperty(code, "querySelectorAll", {
        value() {
          throw new Error("el-buzz-theme failed");
        },
      }),
  };
  for (const [shape, alter] of Object.entries(shapes)) {
    await withMessage(THEME_BLOCK, async (view) => {
      alter(view.window.document.getElementById("c"));
      await view.select(0, 4, 0, 10);
      assert.equal(view.launcher.hidden, false, shape);
      const reply = await view.send();
      assert.ok(reply?.startsWith(PROSE_HEADING), `${shape}: ${reply}`);
    });
  }
});

test("a theme marker on a code element inside Buzz's <pre> that throws falls back to the <pre>'s own text", async () => {
  // The marker is on an inner element this time: the first read throws, and Buzz's <pre> is read instead.
  const block = `<pre><code id="c" class="language-ts">${LINES}</code><code data-el-buzz-syntax="ts" id="t"></code></pre>`;
  await withMessage(block, async (view) => {
    const document = view.window.document;
    // A selection whose start is inside the marked element makes Annotations read it first.
    const marked = document.getElementById("t");
    marked.append(document.createTextNode("extra"));
    Object.defineProperty(marked, "querySelectorAll", {
      value() {
        throw new Error("el-buzz-theme failed");
      },
    });
    const range = document.createRange();
    range.setStart(marked.firstChild, 0);
    range.setEnd(marked.firstChild, 5);
    const selection = view.window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new view.window.Event("pointerup"));
    await flush();
    // The <pre> is read, from its first <code>: the selection is not in it, so it is read as prose, without throwing.
    assert.equal(view.launcher.hidden, false);
  });
});

test("el-buzz-theme turned off while a code block is on screen: the open editor still sends, and Buzz's block is read", async () => {
  const expected = await codeReply(BUZZ_BLOCK);
  await withMessage(THEME_BLOCK, async (view) => {
    const body = view.window.document.getElementById("body");
    await view.select(0, 4, 1, 3);
    view.launcher.click();
    assert.equal(view.editor.hidden, false);
    // The theme is disabled: its element goes and Buzz draws its own <pre> in its place.
    body.lastElementChild.replaceWith(view.window.document.createRange().createContextualFragment(BUZZ_BLOCK));
    view.input.value = "Note";
    view.input.dispatchEvent(new view.window.Event("input"));
    view.submit.click();
    for (let i = 0; i < 5; i += 1) await flush();
    assert.equal(view.replies.length, 1);
    assert.equal(view.replies[0][2], expected);
    // A new selection reads Buzz's own block.
    await view.select(0, 4, 1, 3);
    assert.equal(view.launcher.hidden, false);
    assert.equal(await view.send(), expected);
  });
});

test("el-buzz-theme's element removed with a selection in it hides the launcher and throws nothing", async () => {
  await withMessage(THEME_BLOCK, async (view) => {
    await view.select(0, 4, 1, 3);
    assert.equal(view.launcher.hidden, false);
    view.window.document.getElementById("c").remove();
    view.window.document.dispatchEvent(new view.window.Event("pointerup"));
    await flush();
    assert.equal(view.launcher.hidden, true);
    view.window.document.dispatchEvent(
      new view.window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "m", ctrlKey: true, shiftKey: true }),
    );
    assert.equal(view.editor.hidden, true);
  });
});
