// Characterisation of Annotations, written against the hand-written plugin.js (before the TypeScript conversion) and
// kept unchanged afterwards: what apply() registers, how the message card and the selection editor render in each
// state, what is sent to the relay, and the exported helpers, table-driven.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import * as plugin from "../plugin.js";

const {
  VERSION,
  inject,
  apply,
  codeBlocks,
  codeSelectionMatches,
  annotationContent,
  annotationSourceMatches,
  parseAnnotation,
} = plugin;

const PROSE_ID = "a".repeat(64);
const CODE_ID = "b".repeat(64);
const ROOT_ID = "c".repeat(64);
const OTHER_ID = "d".repeat(64);
const REVISION = "e".repeat(64);
const CHANNEL = "fixture-channel";
const PROSE = "Before text. The quick brown fox jumps over the lazy dog. After text.";
const CODE_MESSAGE = "Here:\n\n```js\nconst a = 1;\nconst b = 2;\nreturn a + b;\n```\n";
// The plugin's own copy of the shared component styles, scoped to its root (src/standard.json, buzzComponentsRoot).
const SHARED_CSS = readFileSync(new URL("../src/standard/buzz-components.css", import.meta.url), "utf8");
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const marker = (value) => `<!-- enrichlayer.annotation.v1 ${encodeURIComponent(JSON.stringify(value))} -->`;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
/** Lets an in-flight send finish: relay read, digest, reply. */
async function settle() {
  for (let i = 0; i < 5; i += 1) await flush();
}

// ---------------------------------------------------------------------------------------------------------------------
// Exports and registrations

test("exports exactly the names plugin.js exported before the conversion", () => {
  assert.deepEqual(Object.keys(plugin).sort(), [
    "VERSION",
    "annotationContent",
    "annotationSourceMatches",
    "apply",
    "codeBlocks",
    "codeSelectionMatches",
    "inject",
    "parseAnnotation",
  ]);
  assert.deepEqual(inject, ["react", "relay", "conversation"]);
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

/** A Buzz ctx that records every service and method apply() touches, so any registration shows up. */
function fakeHost(snapshot = () => ({ status: "disconnected" })) {
  const calls = [];
  const effects = [];
  const service = (name, own = {}) =>
    new Proxy(own, {
      get(target, key) {
        if (typeof key !== "string") return undefined;
        return (...args) => {
          calls.push({ service: name, method: key, args });
          return key in target ? target[key](...args) : undefined;
        };
      },
    });
  const known = {
    react: React,
    relay: service("relay", { snapshot: () => snapshot() }),
    conversation: service("conversation"),
    effect: (fn) => {
      calls.push({ service: "ctx", method: "effect", args: [fn] });
      effects.push(fn);
    },
  };
  const ctx = new Proxy(known, {
    get(target, key) {
      if (typeof key !== "string") return undefined;
      if (key in target) return target[key];
      calls.push({ service: "ctx", method: `get ${key}`, args: [] });
      return service(key);
    },
  });
  return { ctx, calls, effects };
}

function withStorage(run) {
  const store = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { setItem: (key, value) => store.set(key, String(value)), getItem: (key) => store.get(key) ?? null },
  });
  try {
    return run(store);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
}

test("apply announces its version, then registers one message renderer and one effect, nothing else", () => {
  withStorage((store) => {
    const host = fakeHost();
    const before = Date.now();
    apply(host.ctx);
    const announced = JSON.parse(store.get("enrichlayer.plugin-version:enrichlayer.annotations"));
    assert.deepEqual(Object.keys(announced), ["v", "semver", "at"]);
    assert.equal(announced.v, 3);
    assert.equal(announced.semver, VERSION);
    assert.ok(announced.at >= before && announced.at <= Date.now());
    assert.deepEqual(
      host.calls.map((call) => `${call.service}.${call.method}`),
      ["conversation.registerMessage", "ctx.effect"],
    );
    const renderer = host.calls[0].args[0];
    assert.deepEqual(Object.keys(renderer), ["id", "title", "matches", "component"]);
    assert.equal(renderer.id, "selection-annotation");
    assert.equal(renderer.title, "Selection annotation");
    assert.equal(typeof renderer.component, "function");
    assert.equal(renderer.component.name, "SelectionAnnotation");
    assert.equal(host.effects.length, 1);
  });
});

test("apply still registers when storage throws", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("denied");
    },
  });
  try {
    const host = fakeHost();
    apply(host.ctx);
    assert.equal(host.calls.length, 2);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// The message card

function renderer() {
  const host = fakeHost();
  withStorage(() => apply(host.ctx));
  return host.calls[0].args[0];
}

const proseAnnotation = {
  messageId: PROSE_ID,
  kind: "prose",
  selected: "quick brown fox",
  before: "Before text. The ",
  after: " jumps over the lazy dog.",
  comment: "Why a fox?",
};
const codeAnnotation = {
  messageId: CODE_ID,
  kind: "code",
  selected: "b = 2;\nreturn",
  language: "js",
  code: "const a = 1;\nconst b = 2;\nreturn a + b;",
  codeLength: 39,
  startLine: 2,
  endLine: 3,
  comment: "Inline this?",
};

test("message renderer matches only well-formed annotations", () => {
  const { matches } = renderer();
  const cases = [
    [`Selection · “x”\n\nhi\n\n${marker(proseAnnotation)}`, true],
    [`body\n\n${marker(codeAnnotation)}`, true],
    [marker(proseAnnotation), true],
    ["Just a message", false],
    [`${marker(proseAnnotation)} trailing`, false],
    [`body\n\n${marker({ ...proseAnnotation, messageId: "nope" })}`, false],
    ["", false],
  ];
  for (const [content, expected] of cases) {
    assert.equal(matches({ id: OTHER_ID, channelId: CHANNEL, content }), expected, content);
  }
});

test("message card markup: prose, prose without context, code over lines, one code line, unnamed language, invalid", () => {
  const { component } = renderer();
  const render = (content) =>
    renderToStaticMarkup(
      React.createElement(component, {
        message: { id: OTHER_ID, channelId: CHANNEL, content },
        open: () => true,
        canOpen: () => true,
      }),
    );
  const cases = [
    [
      `Selection · “quick brown fox”\n\nWhy a fox?\n\n${marker(proseAnnotation)}`,
      '<article data-el-annotation="card" aria-label="Selection annotation"><blockquote><span class="el-annotation-context">Before text. The </span><strong>quick brown fox</strong><span class="el-annotation-context"> jumps over the lazy dog.</span></blockquote><p>Why a fox?</p><button type="button">Open source message</button></article>',
    ],
    [
      marker({ ...proseAnnotation, before: "x".repeat(100), after: "y".repeat(100), comment: "Long <context> & more" }),
      `<article data-el-annotation="card" aria-label="Selection annotation"><blockquote><span class="el-annotation-context">${"x".repeat(40)}</span><strong>quick brown fox</strong><span class="el-annotation-context">${"y".repeat(40)}</span></blockquote><p>Long &lt;context&gt; &amp; more</p><button type="button">Open source message</button></article>`,
    ],
    [
      marker({ ...proseAnnotation, before: "", after: "" }),
      '<article data-el-annotation="card" aria-label="Selection annotation"><blockquote><strong>quick brown fox</strong></blockquote><p>Why a fox?</p><button type="button">Open source message</button></article>',
    ],
    [
      marker(codeAnnotation),
      '<article data-el-annotation="card" aria-label="Selection annotation"><small>js · lines 2–3</small><blockquote><code>b = 2;\nreturn</code></blockquote><p>Inline this?</p><button type="button">Open source message</button></article>',
    ],
    [
      marker({ ...codeAnnotation, language: "", startLine: 4, endLine: 4 }),
      '<article data-el-annotation="card" aria-label="Selection annotation"><small>Code · line 4</small><blockquote><code>b = 2;\nreturn</code></blockquote><p>Inline this?</p><button type="button">Open source message</button></article>',
    ],
    [
      marker({ ...codeAnnotation, language: undefined, startLine: 1, endLine: 9 }),
      '<article data-el-annotation="card" aria-label="Selection annotation"><small>Code · lines 1–9</small><blockquote><code>b = 2;\nreturn</code></blockquote><p>Inline this?</p><button type="button">Open source message</button></article>',
    ],
    [
      marker({ ...codeAnnotation, language: null, startLine: 3, endLine: 3 }),
      '<article data-el-annotation="card" aria-label="Selection annotation"><small>Code · line 3</small><blockquote><code>b = 2;\nreturn</code></blockquote><p>Inline this?</p><button type="button">Open source message</button></article>',
    ],
    ["Not an annotation", ""],
    [marker({ ...proseAnnotation, comment: "  " }), ""],
  ];
  for (const [content, expected] of cases) assert.equal(render(content), expected, content);
});

function withDom(html, run) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`, { pretendToBeVisual: true });
  const saved = {};
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const restore = () => {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    dom.window.close();
  };
  return Promise.resolve()
    .then(() => run(dom.window))
    .finally(restore);
}

test("the card's button opens the source message through the host opener", async () => {
  const { component } = renderer();
  // An id written as ["<id>"] passes parseAnnotation and reads back as its string form in the link.
  for (const messageId of [PROSE_ID, [PROSE_ID]]) {
    await withDom("<div id=root></div>", async (window) => {
      const opened = [];
      const root = createRoot(window.document.getElementById("root"));
      await act(async () => {
        root.render(
          React.createElement(component, {
            message: { id: OTHER_ID, channelId: "chan 1/é", content: marker({ ...proseAnnotation, messageId }) },
            open: (target) => {
              opened.push(target);
              return true;
            },
            canOpen: () => true,
          }),
        );
      });
      const button = window.document.querySelector("button");
      await act(async () => button.click());
      assert.deepEqual(opened, [`buzz://message?channel=chan%201%2F%C3%A9&id=${PROSE_ID}`]);
      await act(async () => root.unmount());
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// The selection observer (ctx.effect)

const TIMELINE = `
<div data-channel-timeline="${CHANNEL}">
  <div data-message-id="${PROSE_ID}" id="prose-row"><span id="author">Alice</span><div data-message-action-anchor><p id="prose">${PROSE}</p></div><span id="actions">Reply</span></div>
  <div data-message-id="${CODE_ID}" id="code-row"><div data-message-action-anchor><p id="intro">Here:</p><pre><code id="code" class="language-js"><span data-line>const a = 1;</span><span data-line>const b = 2;</span><span data-line>return a + b;</span></code></pre></div></div>
  <div data-message-id="not-hex" id="bad-row"><div data-message-action-anchor><p id="bad">Not a real message id here</p></div></div>
  <div data-message-id="${OTHER_ID}" id="edit-row"><div data-message-action-anchor><textarea id="draft">draft text in a textarea</textarea><div contenteditable="true" id="editable">editable words</div></div></div>
</div>
<div data-message-id="${OTHER_ID}" id="loose-row"><p id="loose">Outside any timeline</p></div>
<button id="elsewhere">Elsewhere</button>`;

const EXPECTED_LAUNCHER =
  '<button type="button" aria-label="Annotate selection" title="Annotate selection (Ctrl+Shift+M)" data-el-annotation="launcher" hidden="" style="position: fixed; z-index: 70;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="vertical-align: -.15em; margin-inline-end: 8px;"><path d="M4 4h12v5M4 4v14h5m4-1 6-6 3 3-6 6-4 1 1-4Z"></path></svg>Annotate selection</button>';
// jsdom serialises the editor width `min(24rem, calc(100vw - 24px))` as written below.
const EXPECTED_EDITOR =
  '<section role="dialog" aria-label="Annotate selected text" data-el-annotation="editor" hidden="" style="position: fixed; z-index: 71; display: none; gap: 12px; width: min(24rem * , * calc(100vw - 24px)); box-sizing: border-box; padding: 16px; border: 1px solid var(--border, var(--neutral-6)); border-radius: 12px; background: var(--neutral-raised); color: var(--neutral-12);"><h2>Annotate selection</h2><blockquote style="max-height: 7rem; overflow: auto;"></blockquote><label for="el-annotation-comment">Comment</label><textarea rows="5" maxlength="4000" id="el-annotation-comment" aria-label="Annotation comment" placeholder="Ask a question or describe the change…" aria-describedby="el-annotation-help el-annotation-status"></textarea><small id="el-annotation-help">Posts a reply in this thread. Ctrl+Enter to send · Esc to cancel.</small><p id="el-annotation-status" role="status" style="margin: 0px; font-size: 12px;"></p><div style="display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 0.5rem;"><button type="button" data-secondary="">Cancel</button><button type="button" disabled="" data-primary="">Send annotation</button></div></section>';
// sha256 of the plugin's own stylesheet text (everything before the shared component styles): CSS stays byte-equal.
const ANNOTATION_CSS_SHA256 = "4eac89235281a59467d9798c3939c72447c23e33bcdcdbbf8216c95a19c6ed26";

/** Mounts the observer on the fixture timeline; `events` answers the relay read. */
async function observe(window, { events = [], status = "ready", read, rect } = {}) {
  const box = { left: 100, top: 200, bottom: 220, right: 300, width: 200, height: 20, ...rect };
  window.Range.prototype.getBoundingClientRect = function () {
    return box;
  };
  const reads = [];
  const replies = [];
  const snapshot = () => ({
    status,
    session: {
      read:
        read ??
        (async (filters, options) => {
          reads.push({ filters, signal: options.signal instanceof window.AbortSignal || options.signal instanceof AbortSignal });
          return events;
        }),
      messages: {
        reply: (...args) => {
          replies.push(args);
          return "reply-id";
        },
      },
    },
  });
  const host = fakeHost(snapshot);
  withStorage(() => apply(host.ctx));
  const dispose = host.effects[0]();
  const document = window.document;
  const launcher = document.querySelector('[data-el-annotation="launcher"]');
  const editor = document.querySelector('[data-el-annotation="editor"]');
  const nodes = {
    launcher,
    editor,
    quote: editor.querySelector("blockquote"),
    input: editor.querySelector("textarea"),
    status: editor.querySelector("#el-annotation-status"),
    cancel: editor.querySelector("[data-secondary]"),
    submit: editor.querySelector("[data-primary]"),
  };
  return { host, dispose, reads, replies, box, ...nodes };
}

function select(window, start, startOffset, end = start, endOffset = startOffset) {
  const range = window.document.createRange();
  range.setStart(start, startOffset);
  range.setEnd(end, endOffset);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

const text = (window, id) => window.document.getElementById(id).firstChild;

async function pointerUp(window) {
  window.document.dispatchEvent(new window.Event("pointerup"));
  await flush();
}

function key(window, init) {
  const event = new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  window.document.dispatchEvent(event);
  return event;
}

function type(window, input, value) {
  input.value = value;
  input.dispatchEvent(new window.Event("input"));
}

test("observer mounts a hidden launcher, a hidden editor and one stylesheet, and removes them on dispose", async () => {
  await withDom(TIMELINE, async (window) => {
    const document = window.document;
    const { dispose, launcher, editor } = await observe(window);
    assert.equal(launcher.outerHTML, EXPECTED_LAUNCHER);
    assert.equal(editor.outerHTML, EXPECTED_EDITOR);
    assert.equal(document.body.lastElementChild, editor);
    assert.equal(editor.previousElementSibling, launcher);
    const styles = document.head.querySelectorAll("style");
    assert.equal(styles.length, 1);
    const css = styles[0].textContent;
    assert.ok(css.endsWith(SHARED_CSS), "the shared component styles come last, unchanged");
    const own = css.slice(0, css.length - SHARED_CSS.length);
    assert.ok(own.startsWith("\n[data-el-annotation] { box-sizing: border-box;"));
    assert.equal(sha256(own), ANNOTATION_CSS_SHA256);

    dispose();
    assert.equal(document.querySelector("[data-el-annotation]"), null);
    assert.equal(document.head.querySelector("style"), null);
    // Listeners are gone: a later selection and shortcut do nothing and throw nothing.
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    await pointerUp(window);
    assert.equal(key(window, { key: "m", ctrlKey: true, shiftKey: true }).defaultPrevented, false);
    assert.equal(document.querySelector("[data-el-annotation]"), null);
  });
});

test("the shortcut label says Cmd on Apple platforms", async () => {
  await withDom(TIMELINE, async (window) => {
    Object.defineProperty(window.navigator, "platform", { configurable: true, value: "MacIntel" });
    const { launcher, editor, dispose } = await observe(window);
    assert.equal(launcher.title, "Annotate selection (Cmd+Shift+M)");
    assert.equal(editor.querySelector("small").textContent, "Posts a reply in this thread. Cmd+Enter to send · Esc to cancel.");
    dispose();
  });
});

test("which selections show the launcher", async () => {
  await withDom(TIMELINE, async (window) => {
    const { launcher, dispose } = await observe(window);
    const document = window.document;
    // [name, arrange, shown]. The author name and the row's action text are inside the message row but outside its
    // body; the plugin falls back to the row as the body when the selection is not inside the body, so those show.
    const cases = [
      ["collapsed", () => select(window, text(window, "prose"), 5, text(window, "prose"), 5), false],
      ["only whitespace", () => {
        document.getElementById("prose").firstChild.data = `   ${PROSE}`;
        select(window, text(window, "prose"), 0, text(window, "prose"), 3);
      }, false],
      ["inside a textarea", () => select(window, document.getElementById("draft"), 0, document.getElementById("draft"), 1), false],
      ["inside contenteditable", () => select(window, text(window, "editable"), 0, text(window, "editable"), 8), false],
      ["not a hex message id", () => select(window, text(window, "bad"), 0, text(window, "bad"), 8), false],
      ["outside a channel timeline", () => select(window, text(window, "loose"), 0, text(window, "loose"), 7), false],
      ["across two messages", () => select(window, text(window, "prose"), 0, text(window, "intro"), 4), false],
      ["over 2,000 characters", () => {
        document.getElementById("prose").firstChild.data = "x".repeat(2_001);
        select(window, text(window, "prose"), 0, text(window, "prose"), 2_001);
      }, false],
      ["exactly 2,000 characters", () => {
        document.getElementById("prose").firstChild.data = "x".repeat(2_001);
        select(window, text(window, "prose"), 0, text(window, "prose"), 2_000);
      }, true],
      ["the author name", () => select(window, text(window, "author"), 0, text(window, "author"), 5), true],
      ["from the author into the body", () => select(window, text(window, "author"), 0, text(window, "prose"), 10), true],
      ["the body into the actions", () => select(window, text(window, "prose"), 0, text(window, "actions"), 3), true],
      ["the code block intro", () => select(window, text(window, "intro"), 0, text(window, "intro"), 4), true],
    ];
    for (const [name, arrange, shown] of cases) {
      document.getElementById("prose").firstChild.data = PROSE;
      // Start from the opposite state, so each case proves the change.
      if (shown) {
        window.getSelection().removeAllRanges();
      } else {
        select(window, text(window, "prose"), 17, text(window, "prose"), 32);
      }
      await pointerUp(window);
      assert.equal(launcher.hidden, shown, `${name}: starting state`);
      arrange();
      await pointerUp(window);
      assert.equal(launcher.hidden, !shown, name);
    }
    window.getSelection().removeAllRanges();
    await pointerUp(window);
    assert.equal(launcher.hidden, true, "no selection");
    dispose();
  });
});

test("a prose selection: launcher placement, editor, validation, send, focus return", async () => {
  await withDom(TIMELINE, async (window) => {
    const document = window.document;
    const events = [{ id: PROSE_ID, kind: 9, content: PROSE, tags: [["h", CHANNEL], ["e", ROOT_ID, "", "root"]] }];
    const view = await observe(window, { events });
    const { launcher, editor, quote, input, status, submit, cancel, reads, replies } = view;

    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    document.dispatchEvent(new window.Event("keyup"));
    await flush();
    assert.equal(launcher.hidden, false);
    assert.equal(launcher.style.left, "100px");
    assert.equal(launcher.style.top, "144px");

    const before = document.getElementById("elsewhere");
    before.focus();
    launcher.click();
    assert.equal(launcher.hidden, true);
    assert.equal(editor.hidden, false);
    assert.equal(editor.style.display, "grid");
    assert.equal(editor.style.left, "100px");
    assert.equal(editor.style.top, "228px");
    assert.equal(quote.innerHTML, "quick brown fox");
    assert.equal(document.activeElement, input);
    assert.equal(submit.disabled, true);

    // While the editor is open, selection changes are ignored.
    select(window, text(window, "intro"), 0, text(window, "intro"), 4);
    await pointerUp(window);
    assert.equal(launcher.hidden, true);
    assert.equal(quote.innerHTML, "quick brown fox");

    type(window, input, "   ");
    assert.equal(submit.disabled, true);
    key(window, { key: "Enter", ctrlKey: true });
    await flush();
    assert.equal(status.getAttribute("role"), "alert");
    assert.equal(status.textContent, "Write a comment before sending.");
    assert.equal(document.activeElement, input);
    assert.equal(reads.length, 0);

    type(window, input, "  Why a fox?  ");
    assert.equal(submit.disabled, false);
    submit.click();
    assert.equal(status.getAttribute("role"), "status");
    assert.equal(status.textContent, "Sending annotation…");
    assert.equal(submit.disabled, true);
    assert.equal(cancel.disabled, true);
    assert.equal(input.disabled, true);
    // A second send while one is in flight does nothing.
    submit.click();
    await settle();

    assert.equal(reads.length, 1);
    assert.deepEqual(reads[0].filters, [{ ids: [PROSE_ID], kinds: [9, 40002], "#h": [CHANNEL], limit: 1 }]);
    assert.equal(reads[0].signal, true);
    assert.deepEqual(replies, [[
      CHANNEL,
      ROOT_ID,
      `Selection · “quick brown fox”\n\nWhy a fox?\n\n${marker({
        messageId: PROSE_ID,
        kind: "prose",
        selected: "quick brown fox",
        before: "Before text. The ",
        after: " jumps over the lazy dog. After text.",
        comment: "Why a fox?",
      })}`,
    ]]);
    assert.equal(editor.hidden, true);
    assert.equal(editor.style.display, "none");
    assert.equal(input.value, "");
    assert.equal(input.disabled, false);
    assert.equal(submit.disabled, false);
    assert.equal(cancel.disabled, false);
    assert.equal(status.textContent, "");
    assert.equal(status.hasAttribute("role"), false);
    assert.equal(document.activeElement, before, "focus returns to where it was");
    view.dispose();
  });
});

test("the reply goes to the thread root: root tag, else first e tag, else the message itself", async () => {
  const cases = [
    [[["h", CHANNEL], ["e", OTHER_ID], ["e", ROOT_ID, "", "root"]], ROOT_ID],
    [[["h", CHANNEL], ["e", OTHER_ID, "", "reply"]], OTHER_ID],
    [[["e", "not-hex", "", "root"], ["e", "short"]], PROSE_ID],
    [[], PROSE_ID],
    [undefined, PROSE_ID],
  ];
  for (const [tags, expected] of cases) {
    await withDom(TIMELINE, async (window) => {
      const view = await observe(window, { events: [{ id: PROSE_ID, kind: 9, content: PROSE, tags }] });
      select(window, text(window, "prose"), 17, text(window, "prose"), 32);
      await pointerUp(window);
      view.launcher.click();
      type(window, view.input, "Root?");
      view.submit.click();
      await settle();
      assert.equal(view.replies.length, 1, JSON.stringify(tags));
      assert.equal(view.replies[0][1], expected, JSON.stringify(tags));
      view.dispose();
    });
  }
});

test("a code selection anchors to the fence body with line numbers and the signed revision", async () => {
  await withDom(TIMELINE, async (window) => {
    const document = window.document;
    const events = [{ id: CODE_ID, kind: 9, content: CODE_MESSAGE, tags: [["h", CHANNEL]] }];
    const view = await observe(window, { events, rect: { left: 990, top: 740, bottom: 760 } });
    const lines = document.querySelectorAll("#code > [data-line]");
    select(window, lines[1].firstChild, 6, lines[2].firstChild, 6);
    // The keyboard shortcut opens the editor directly.
    const shortcut = key(window, { key: "M", ctrlKey: true, shiftKey: true });
    assert.equal(shortcut.defaultPrevented, true);
    assert.equal(view.editor.hidden, false);
    assert.equal(view.quote.innerHTML, "<code>b = 2;\nreturn</code>");
    assert.equal(view.editor.style.left, "692px");
    assert.equal(view.editor.style.top, "684px");
    type(window, view.input, "Inline this?");
    const send = key(window, { key: "Enter", metaKey: true });
    assert.equal(send.defaultPrevented, true);
    await settle();
    assert.deepEqual(view.replies, [[
      CHANNEL,
      CODE_ID,
      `Selection · js lines 2–3\n\n\`\`\`\nb = 2;\nreturn\n\`\`\`\n\nInline this?\n\n${marker({
        messageId: CODE_ID,
        kind: "code",
        selected: "b = 2;\nreturn",
        language: "js",
        code: "const a = 1;\nconst b = 2;\nreturn a + b;",
        codeLength: 39,
        startLine: 2,
        endLine: 3,
        revision: sha256(CODE_MESSAGE),
        comment: "Inline this?",
      })}`,
    ]]);
    view.dispose();
  });
});

test("code blocks without line spans, theme code elements and data-language blocks", async () => {
  const cases = [
    [
      '<pre><code id="c">one\ntwo\nthree</code></pre>',
      "```\none\ntwo\nthree\n```",
      (c) => [c.firstChild, 4, c.firstChild, 7],
      "Selection · code lines 2–2\n\n```\ntwo\n```",
    ],
    [
      '<code id="c" data-el-buzz-syntax="ts"><span data-line>let x = 1;</span><span data-line>x++;</span></code>',
      "```ts\nlet x = 1;\nx++;\n```",
      (c) => [c.children[0].firstChild, 4, c.children[1].firstChild, 3],
      "Selection · ts lines 1–2\n\n```\nx = 1;\nx++\n```",
    ],
    [
      '<pre data-language="py"><code id="c">print(1)</code></pre>',
      "```py\nprint(1)\n```",
      (c) => [c.firstChild, 0, c.firstChild, 5],
      "Selection · py lines 1–1\n\n```\nprint\n```",
    ],
    [
      '<pre id="c">a = `x`\nb</pre>',
      "~~~sh\na = `x`\nb\n~~~",
      (c) => [c.firstChild, 0, c.firstChild, 7],
      "Selection · code lines 1–1\n\n```\na = `x`\n```",
    ],
  ];
  for (const [html, content, range, heading] of cases) {
    await withDom(
      `<div data-channel-timeline="${CHANNEL}"><div data-message-id="${CODE_ID}"><div data-message-action-anchor>${html}</div></div></div>`,
      async (window) => {
        const view = await observe(window, { events: [{ id: CODE_ID, kind: 9, content, tags: [] }] });
        const [start, startOffset, end, endOffset] = range(window.document.getElementById("c"));
        select(window, start, startOffset, end, endOffset);
        await pointerUp(window);
        assert.equal(view.launcher.hidden, false, html);
        view.launcher.click();
        type(window, view.input, "Note");
        view.submit.click();
        await settle();
        assert.equal(view.replies.length, 1, html);
        assert.ok(view.replies[0][2].startsWith(`${heading}\n\nNote\n\n<!-- enrichlayer.annotation.v1 `), view.replies[0][2]);
        view.dispose();
      },
    );
  }
});

test("send errors are shown as alerts and leave the editor usable", async () => {
  const thrown = (value) => async () => {
    throw value;
  };
  const cases = [
    [{ status: "connecting" }, "Buzz is not connected."],
    [{ events: [] }, "Buzz could not verify the selected message."],
    [{ events: [{ id: OTHER_ID, content: PROSE }] }, "Buzz could not verify the selected message."],
    [
      { events: [{ id: PROSE_ID, content: "The quick brown fox was edited away." }] },
      "The source message changed or no longer contains this exact selection. Reselect the text before sending.",
    ],
    [
      { events: [{ id: PROSE_ID, content: `${PROSE} ${PROSE}` }] },
      "The source message changed or no longer contains this exact selection. Reselect the text before sending.",
    ],
    [{ read: thrown(new Error("Relay timed out")) }, "Relay timed out"],
    [{ read: thrown("plain string") }, "The annotation could not be sent."],
  ];
  for (const [options, message] of cases) {
    await withDom(TIMELINE, async (window) => {
      const view = await observe(window, options);
      select(window, text(window, "prose"), 17, text(window, "prose"), 32);
      await pointerUp(window);
      view.launcher.click();
      type(window, view.input, "Why?");
      view.submit.click();
      await settle();
      assert.equal(view.status.getAttribute("role"), "alert", message);
      assert.equal(view.status.textContent, message);
      assert.equal(view.editor.hidden, false);
      assert.equal(view.submit.disabled, false);
      assert.equal(view.cancel.disabled, false);
      assert.equal(view.input.disabled, false);
      assert.equal(view.input.value, "Why?");
      assert.equal(view.replies.length, 0);
      // Escape closes it again once nothing is in flight.
      assert.equal(key(window, { key: "Escape" }).defaultPrevented, true);
      assert.equal(view.editor.hidden, true);
      view.dispose();
    });
  }
});

test("Cancel and Escape close the editor; focus falls back to the message row", async () => {
  await withDom(TIMELINE, async (window) => {
    const document = window.document;
    const view = await observe(window);
    const row = document.getElementById("prose-row");
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    await pointerUp(window);
    view.launcher.focus();
    view.launcher.click();
    view.cancel.click();
    assert.equal(view.editor.hidden, true);
    // The launcher was hidden when the editor opened, so focus goes to the message row instead.
    assert.equal(document.activeElement, row);
    assert.equal(row.getAttribute("tabindex"), "-1");

    // Escape with the editor closed is not handled.
    assert.equal(key(window, { key: "Escape" }).defaultPrevented, false);
    // The shortcut without a usable selection is not handled either.
    window.getSelection().removeAllRanges();
    assert.equal(key(window, { key: "m", metaKey: true, shiftKey: true }).defaultPrevented, false);
    assert.equal(view.editor.hidden, true);
    // Plain Enter does nothing.
    assert.equal(key(window, { key: "Enter" }).defaultPrevented, false);

    row.setAttribute("tabindex", "0");
    document.body.focus();
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    assert.equal(key(window, { key: "m", ctrlKey: true, shiftKey: true }).defaultPrevented, true);
    assert.equal(view.editor.hidden, false);
    assert.equal(key(window, { key: "Escape" }).defaultPrevented, true);
    assert.equal(view.editor.hidden, true);
    assert.equal(document.activeElement, row);
    assert.equal(row.getAttribute("tabindex"), "0", "an existing tabindex is kept");
    view.dispose();
  });
});

test("Escape is ignored while sending; disposing mid-send drops the result", async () => {
  await withDom(TIMELINE, async (window) => {
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    const view = await observe(window, { read: () => pending });
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    await pointerUp(window);
    view.launcher.click();
    type(window, view.input, "Later");
    view.submit.click();
    await flush();
    assert.equal(key(window, { key: "Escape" }).defaultPrevented, false);
    assert.equal(view.editor.hidden, false);
    // Typing while sending keeps Send disabled.
    type(window, view.input, "Later still");
    assert.equal(view.submit.disabled, true);
    view.dispose();
    release([{ id: PROSE_ID, content: PROSE, tags: [] }]);
    await settle();
    assert.equal(view.replies.length, 0);
  });
});

test("window resize re-places the launcher and the editor at the selection", async () => {
  await withDom(TIMELINE, async (window) => {
    const view = await observe(window, { rect: { left: 40, top: 20, bottom: 40 } });
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(view.launcher.style.left, "", "nothing selected yet");
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    await pointerUp(window);
    // Not enough room above: the launcher goes below.
    assert.equal(view.launcher.style.top, "48px");
    assert.equal(view.launcher.style.left, "40px");
    view.box.left = 2_000;
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(view.launcher.style.left, "692px");
    view.launcher.click();
    view.box.left = 5;
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(view.editor.style.left, "12px");
    assert.equal(view.editor.style.top, "48px");
    view.dispose();
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Exported helpers

test("codeBlocks: fenced blocks as the renderer sees them", () => {
  const cases = [
    [undefined, []],
    [42, []],
    ["", []],
    ["no fences here", []],
    ["```js\nconst a = 1;\n```", [{ language: "js", body: "const a = 1;" }]],
    ["```\n\n```", [{ language: "", body: "" }]],
    ["~~~ python extra words\nprint(1)\n~~~", [{ language: "python", body: "print(1)" }]],
    ["   ```ts\nx\n   ```", [{ language: "ts", body: "x" }]],
    ["    ```ts\nx\n```", []],
    ["```ts\nnever closed", []],
    ["````md\n```\ninner\n```\n````", [{ language: "md", body: "```\ninner\n```" }]],
    ["```a\nx\n~~~\n```", [{ language: "a", body: "x\n~~~" }]],
    ["```a\nx\n``` not a close\n```", [{ language: "a", body: "x\n``` not a close" }]],
    ["```a\n1\n```\ntext\n~~~b\n2\n~~~", [{ language: "a", body: "1" }, { language: "b", body: "2" }]],
    [`\`\`\`${"l".repeat(40)}\nx\n\`\`\``, [{ language: "l".repeat(32), body: "x" }]],
    ["``\nx\n``", []],
  ];
  for (const [content, expected] of cases) assert.deepEqual(codeBlocks(content), expected, JSON.stringify(content));
});

test("codeSelectionMatches: exactly one block, lines in range, selection inside them", () => {
  const anchor = { code: "const a = 1;\nconst b = 2;\nreturn a + b;", selected: "b = 2;\nreturn", startLine: 2, endLine: 3 };
  const cases = [
    [CODE_MESSAGE, anchor, true],
    [CODE_MESSAGE, { ...anchor, code: "const a = 1;   \nconst b = 2;\t\nreturn a + b;\n\n" }, true],
    [CODE_MESSAGE, { ...anchor, selected: "  b   =  2; return " }, true],
    [CODE_MESSAGE, { ...anchor, startLine: 1, endLine: 3 }, true],
    [CODE_MESSAGE, { ...anchor, startLine: 3, endLine: 3 }, false],
    [CODE_MESSAGE, { ...anchor, startLine: 0 }, false],
    [CODE_MESSAGE, { ...anchor, endLine: 1 }, false],
    [CODE_MESSAGE, { ...anchor, endLine: 4 }, false],
    [CODE_MESSAGE, { ...anchor, startLine: 2.5 }, false],
    [CODE_MESSAGE, { ...anchor, endLine: "3" }, false],
    [CODE_MESSAGE, { ...anchor, selected: "" }, false],
    [CODE_MESSAGE, { ...anchor, code: "" }, false],
    [CODE_MESSAGE, { ...anchor, code: undefined, codeLength: 39 }, false],
    [CODE_MESSAGE, { ...anchor, code: "something else" }, false],
    [`${CODE_MESSAGE}\n${CODE_MESSAGE}`, anchor, false],
    ["no code", anchor, false],
    [undefined, anchor, false],
    [CODE_MESSAGE, undefined, false],
  ];
  for (const [content, value, expected] of cases) {
    assert.equal(codeSelectionMatches(content, value), expected, JSON.stringify(value));
  }
});

test("annotationSourceMatches: prose needs one occurrence that fits its context; code defers to the fence", () => {
  const anchor = { kind: "prose", selected: "quick brown fox", before: "Before text. The ", after: " jumps over" };
  const twice = "The quick brown fox jumps. Then a quick brown fox sleeps.";
  const cases = [
    [PROSE, anchor, true],
    [PROSE.replace(/ /g, "\n  "), anchor, true],
    [PROSE, { ...anchor, before: "", after: "" }, true],
    [PROSE, { ...anchor, before: "Other ", after: "" }, false],
    [PROSE, { ...anchor, before: "", after: " sleeps" }, false],
    [twice, { ...anchor, before: "", after: "" }, false],
    [twice, { ...anchor, before: "Then a ", after: "" }, true],
    [twice, { ...anchor, before: "", after: " jumps." }, true],
    [twice, { ...anchor, before: "The ", after: "" }, true],
    ["", anchor, false],
    [PROSE, { ...anchor, selected: "   " }, false],
    [PROSE, { ...anchor, selected: "missing" }, false],
    [undefined, anchor, false],
    [PROSE, undefined, false],
    ["aaaa", { kind: "prose", selected: "aa", before: "", after: "" }, false],
    [CODE_MESSAGE, { ...codeAnnotation }, true],
    [CODE_MESSAGE, { ...codeAnnotation, startLine: 1, endLine: 1 }, false],
  ];
  for (const [content, value, expected] of cases) {
    assert.equal(annotationSourceMatches(content, value), expected, `${JSON.stringify(content)} ${JSON.stringify(value)}`);
  }
});

test("annotationContent: visible body plus the marker, for prose and code", () => {
  const cases = [
    [
      { messageId: PROSE_ID, selected: "  quick brown fox \n", before: "The ", after: " jumps", extra: "dropped" },
      "  Why?  ",
      `Selection · “quick brown fox”\n\nWhy?\n\n${marker({ messageId: PROSE_ID, kind: "prose", selected: "quick brown fox", before: "The ", after: " jumps", comment: "Why?" })}`,
    ],
    [
      { messageId: PROSE_ID, kind: "prose", selected: "x" },
      "c",
      `Selection · “x”\n\nc\n\n${marker({ messageId: PROSE_ID, kind: "prose", selected: "x", comment: "c" })}`,
    ],
    [
      { ...codeAnnotation, revision: REVISION },
      "Inline this?",
      `Selection · js lines 2–3\n\n\`\`\`\nb = 2;\nreturn\n\`\`\`\n\nInline this?\n\n${marker({
        messageId: CODE_ID,
        kind: "code",
        selected: "b = 2;\nreturn",
        language: "js",
        code: "const a = 1;\nconst b = 2;\nreturn a + b;",
        codeLength: 39,
        startLine: 2,
        endLine: 3,
        revision: REVISION,
        comment: "Inline this?",
      })}`,
    ],
    [
      { messageId: CODE_ID, kind: "code", selected: "use `x` or ````y````", startLine: 1, endLine: 1 },
      "Ticks",
      `Selection · code lines 1–1\n\n\`\`\`\`\`\nuse \`x\` or \`\`\`\`y\`\`\`\`\n\`\`\`\`\`\n\nTicks\n\n${marker({ messageId: CODE_ID, kind: "code", selected: "use `x` or ````y````", language: "", code: "", codeLength: 0, startLine: 1, endLine: 1, comment: "Ticks" })}`,
    ],
    [
      { messageId: CODE_ID, kind: "code", selected: "s", code: "", codeLength: 9001, language: "go", startLine: 7, endLine: 8, revision: "" },
      "Big",
      `Selection · go lines 7–8\n\n\`\`\`\ns\n\`\`\`\n\nBig\n\n${marker({ messageId: CODE_ID, kind: "code", selected: "s", language: "go", code: "", codeLength: 9001, startLine: 7, endLine: 8, comment: "Big" })}`,
    ],
  ];
  for (const [anchor, comment, expected] of cases) assert.equal(annotationContent(anchor, comment), expected);
});

test("parseAnnotation: accepts what annotationContent writes and refuses everything malformed", () => {
  const prose = annotationContent({ ...proseAnnotation }, "Why a fox?");
  const code = annotationContent({ ...codeAnnotation, revision: REVISION }, "Inline this?");
  const raw = (value) => `body\n\n${marker(value)}`;
  const accepted = [
    [prose, { ...proseAnnotation, body: "Selection · “quick brown fox”\n\nWhy a fox?" }],
    [code, { ...codeAnnotation, revision: REVISION, body: "Selection · js lines 2–3\n\n```\nb = 2;\nreturn\n```\n\nInline this?" }],
    [`${prose}\n  \n`, { ...proseAnnotation, body: "Selection · “quick brown fox”\n\nWhy a fox?" }],
    [marker(proseAnnotation), { ...proseAnnotation, body: "" }],
    [raw({ ...proseAnnotation, kind: undefined }), { ...proseAnnotation, body: "body" }],
    [raw({ ...proseAnnotation, extra: 1 }), { ...proseAnnotation, extra: 1, body: "body" }],
    [raw({ ...codeAnnotation, code: undefined, codeLength: 12 }), { ...codeAnnotation, code: undefined, codeLength: 12, body: "body" }],
    [raw({ ...codeAnnotation, codeLength: undefined }), { ...codeAnnotation, codeLength: undefined, body: "body" }],
    [raw({ ...codeAnnotation, language: undefined }), { ...codeAnnotation, language: undefined, body: "body" }],
    [raw({ ...codeAnnotation, selected: "s".repeat(2_000), comment: "c".repeat(4_000) }), { ...codeAnnotation, selected: "s".repeat(2_000), comment: "c".repeat(4_000), body: "body" }],
    [raw({ ...proseAnnotation, before: "b".repeat(120), after: "" }), { ...proseAnnotation, before: "b".repeat(120), after: "", body: "body" }],
    [raw({ ...codeAnnotation, code: "", codeLength: 80_000_000, endLine: 200_000 }), { ...codeAnnotation, code: "", codeLength: 80_000_000, endLine: 200_000, body: "body" }],
    // Odd values the checks have always let through, kept as written: an id (or revision) whose string form is hex,
    // a null kind (read as prose), null code, codeLength and language (read as absent), and a written body.
    [raw({ ...proseAnnotation, messageId: [PROSE_ID] }), { ...proseAnnotation, messageId: [PROSE_ID], body: "body" }],
    [raw({ ...proseAnnotation, messageId: [[PROSE_ID]] }), { ...proseAnnotation, messageId: [[PROSE_ID]], body: "body" }],
    [raw({ ...proseAnnotation, kind: null }), { ...proseAnnotation, kind: "prose", body: "body" }],
    [raw({ ...proseAnnotation, body: "written" }), { ...proseAnnotation, body: "body" }],
    [raw({ ...codeAnnotation, code: null, codeLength: 12 }), { ...codeAnnotation, code: null, codeLength: 12, body: "body" }],
    [raw({ ...codeAnnotation, codeLength: null }), { ...codeAnnotation, codeLength: null, body: "body" }],
    [raw({ ...codeAnnotation, language: null }), { ...codeAnnotation, language: null, body: "body" }],
    [raw({ ...codeAnnotation, revision: [REVISION] }), { ...codeAnnotation, revision: [REVISION], body: "body" }],
  ];
  // Expected values go through JSON, as the marker does: a key set to undefined is absent.
  for (const [content, expected] of accepted) {
    assert.deepEqual(parseAnnotation(content), JSON.parse(JSON.stringify(expected)), content);
  }

  const refused = [
    undefined,
    null,
    7,
    "",
    "plain",
    `${prose} trailing`,
    `body <!-- enrichlayer.annotation.v1 ${encodeURIComponent(JSON.stringify(proseAnnotation))} -->`,
    "x\n<!-- enrichlayer.annotation.v1 %E0%A4%A -->",
    "x\n<!-- enrichlayer.annotation.v1 not-json -->",
    raw(null),
    raw("string"),
    raw(5),
    raw({ ...proseAnnotation, kind: "other" }),
    raw({ ...proseAnnotation, messageId: "A".repeat(64) }),
    raw({ ...proseAnnotation, messageId: undefined }),
    raw({ ...proseAnnotation, selected: "" }),
    raw({ ...proseAnnotation, selected: 5 }),
    raw({ ...proseAnnotation, selected: "s".repeat(2_001) }),
    raw({ ...proseAnnotation, comment: " \n " }),
    raw({ ...proseAnnotation, comment: undefined }),
    raw({ ...proseAnnotation, comment: "c".repeat(4_001) }),
    raw({ ...proseAnnotation, before: undefined }),
    raw({ ...proseAnnotation, after: 3 }),
    raw({ ...proseAnnotation, before: "b".repeat(121) }),
    raw({ ...proseAnnotation, after: "a".repeat(121) }),
    raw({ ...codeAnnotation, code: 5 }),
    raw({ ...codeAnnotation, code: "c".repeat(8_001), codeLength: 8_001 }),
    raw({ ...codeAnnotation, codeLength: 38 }),
    raw({ ...codeAnnotation, code: "", codeLength: 0 }),
    raw({ ...codeAnnotation, code: undefined, codeLength: undefined }),
    raw({ ...codeAnnotation, code: "", codeLength: 1.5 }),
    raw({ ...codeAnnotation, code: "", codeLength: 80_000_001 }),
    raw({ ...codeAnnotation, language: 5 }),
    raw({ ...codeAnnotation, language: "l".repeat(33) }),
    raw({ ...codeAnnotation, startLine: 0 }),
    raw({ ...codeAnnotation, startLine: "2" }),
    raw({ ...codeAnnotation, endLine: 1 }),
    raw({ ...codeAnnotation, endLine: 2.5 }),
    raw({ ...codeAnnotation, endLine: 200_001 }),
    raw({ ...codeAnnotation, revision: "nope" }),
    raw({ ...codeAnnotation, revision: null }),
    raw([PROSE_ID]),
    raw({ ...proseAnnotation, kind: "" }),
    raw({ ...proseAnnotation, messageId: [PROSE_ID, PROSE_ID] }),
    raw({ ...proseAnnotation, messageId: 1 }),
    raw({ ...proseAnnotation, messageId: { id: PROSE_ID } }),
    raw({ ...proseAnnotation, comment: ["c"] }),
    raw({ ...codeAnnotation, code: ["const a = 1;"] }),
    raw({ ...codeAnnotation, code: true }),
    raw({ ...codeAnnotation, code: null, codeLength: null }),
    raw({ ...codeAnnotation, codeLength: "39" }),
    raw({ ...codeAnnotation, language: ["js"] }),
    raw({ ...codeAnnotation, startLine: null }),
    raw({ ...codeAnnotation, revision: 5 }),
    raw({ ...codeAnnotation, revision: [REVISION, REVISION] }),
  ];
  for (const content of refused) assert.equal(parseAnnotation(content), null, String(content));
});

test("parseAnnotation keeps the marker's keys in their written order, then kind and body", () => {
  const cases = [
    [
      { comment: "c", z: 1, selected: "s", messageId: PROSE_ID, after: "", before: "" },
      ["comment", "z", "selected", "messageId", "after", "before", "kind", "body"],
    ],
    [
      { body: "x", kind: "prose", comment: "c", selected: "s", messageId: PROSE_ID, after: "", before: "" },
      ["body", "kind", "comment", "selected", "messageId", "after", "before"],
    ],
    [
      { endLine: 2, revision: REVISION, startLine: 1, kind: "code", comment: "c", codeLength: 5, selected: "s", messageId: CODE_ID },
      ["endLine", "revision", "startLine", "kind", "comment", "codeLength", "selected", "messageId", "body"],
    ],
    [
      { language: null, code: null, codeLength: 3, startLine: 1, endLine: 1, kind: "code", comment: "c", selected: "s", messageId: CODE_ID },
      ["language", "code", "codeLength", "startLine", "endLine", "kind", "comment", "selected", "messageId", "body"],
    ],
  ];
  for (const [value, keys] of cases) assert.deepEqual(Object.keys(parseAnnotation(`b\n${marker(value)}`)), keys);
});

/** Selects in a one-message timeline whose body is `html`, opens the editor, sends `comment`; returns the view. */
async function sendIn(window, content, range, options = {}) {
  const view = await observe(window, { events: [{ id: CODE_ID, kind: 9, content, tags: [] }], ...options });
  const [start, startOffset, end, endOffset] = range(window.document);
  select(window, start, startOffset, end, endOffset);
  await pointerUp(window);
  const shown = !view.launcher.hidden;
  if (shown) {
    view.launcher.click();
    type(window, view.input, "Note");
    view.submit.click();
    await settle();
  }
  return { ...view, shown };
}

const oneMessage = (html) =>
  `<div data-channel-timeline="${CHANNEL}"><div data-message-id="${CODE_ID}"><div data-message-action-anchor>${html}</div></div></div>`;

test("code selections at element boundaries, over the size and line limits, and in inline code", async () => {
  const lines401 = Array.from({ length: 401 }, (_, i) => `l${i}`).join("\n");
  const cases = [
    {
      name: "element containers on the line spans",
      html: '<pre><code id="c"><span data-line>const a = 1;</span><span data-line>const b = 2;</span><span data-line>return a + b;</span></code></pre>',
      content: CODE_MESSAGE,
      range: (d) => [d.getElementById("c"), 1, d.getElementById("c"), 3],
      reply: "Selection · code lines 2–3\n\n```\nconst b = 2;\nreturn a + b;\n```\n\nNote\n\n",
      anchor: { kind: "code", language: "", code: "const a = 1;\nconst b = 2;\nreturn a + b;", codeLength: 39, startLine: 2, endLine: 3, selected: "const b = 2;\nreturn a + b;" },
    },
    {
      name: "a trailing newline in the selection is not a line",
      html: '<pre><code id="c">one\ntwo\nthree</code></pre>',
      content: "```\none\ntwo\nthree\n```",
      range: (d) => [d.getElementById("c").firstChild, 0, d.getElementById("c").firstChild, 4],
      reply: "Selection · code lines 1–1\n\n```\none\n```\n\nNote\n\n",
      anchor: { kind: "code", language: "", code: "one\ntwo\nthree", codeLength: 13, startLine: 1, endLine: 1, selected: "one" },
    },
    {
      name: "a block over 8,000 characters keeps only its length, which the source check then refuses",
      html: `<pre><code id="c">${"x".repeat(8_001)}</code></pre>`,
      content: `\`\`\`\n${"x".repeat(8_001)}\n\`\`\``,
      range: (d) => [d.getElementById("c").firstChild, 0, d.getElementById("c").firstChild, 5],
      error: "The source message changed or no longer contains this exact selection. Reselect the text before sending.",
    },
    {
      name: "over 400 lines falls back to a prose anchor",
      html: `<pre><code id="c">${lines401}</code></pre>`,
      content: `\`\`\`\n${lines401}\n\`\`\``,
      range: (d) => [d.getElementById("c").firstChild, 0, d.getElementById("c").firstChild, lines401.length],
      anchor: { kind: "prose", selected: lines401, before: "", after: "" },
    },
    {
      name: "inline code is prose",
      html: '<p id="p">Run <code id="c">npm ci</code> first.</p>',
      content: "Run npm ci first.",
      range: (d) => [d.getElementById("c").firstChild, 0, d.getElementById("c").firstChild, 6],
      reply: "Selection · “npm ci”\n\nNote\n\n",
      anchor: { kind: "prose", selected: "npm ci", before: "Run ", after: " first." },
    },
    {
      // Prose context is the rendered text, checked against the Markdown: the backticks around it fail the check.
      name: "inline code whose Markdown has backticks is refused at send",
      html: '<p id="p">Run <code id="c">npm ci</code> first.</p>',
      content: "Run `npm ci` first.",
      range: (d) => [d.getElementById("c").firstChild, 0, d.getElementById("c").firstChild, 6],
      error: "The source message changed or no longer contains this exact selection. Reselect the text before sending.",
    },
  ];
  for (const { name, html, content, range, reply, anchor, error } of cases) {
    await withDom(oneMessage(html), async (window) => {
      const view = await sendIn(window, content, range);
      assert.equal(view.shown, true, name);
      if (error) {
        assert.equal(view.status.textContent, error, name);
        assert.equal(view.replies.length, 0, name);
      } else {
        assert.equal(view.replies.length, 1, name);
        const sent = view.replies[0][2];
        if (reply) assert.ok(sent.startsWith(reply), `${name}: ${sent.slice(0, 120)}`);
        const parsed = parseAnnotation(sent);
        const { body, messageId, comment, revision, ...rest } = parsed;
        assert.equal(messageId, CODE_ID, name);
        assert.equal(comment, "Note", name);
        assert.equal(revision, anchor.kind === "code" ? sha256(content) : undefined, name);
        assert.deepEqual(rest, anchor, name);
      }
      view.dispose();
    });
  }
});

test("without Web Crypto a code annotation is sent without a revision", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: {} });
  try {
    await withDom(TIMELINE, async (window) => {
      const events = [{ id: CODE_ID, kind: 9, content: CODE_MESSAGE, tags: [] }];
      const view = await observe(window, { events });
      const lines = window.document.querySelectorAll("#code > [data-line]");
      select(window, lines[0].firstChild, 0, lines[0].firstChild, 5);
      await pointerUp(window);
      view.launcher.click();
      type(window, view.input, "No digest");
      view.submit.click();
      await settle();
      assert.equal(view.replies.length, 1);
      const parsed = parseAnnotation(view.replies[0][2]);
      assert.equal(parsed.kind, "code");
      assert.equal("revision" in parsed, false);
      view.dispose();
    });
  } finally {
    if (previous) Object.defineProperty(globalThis, "crypto", previous);
    else delete globalThis.crypto;
  }
});

test("focus returns to the message row when the element focused before is hidden or gone", async () => {
  for (const loseFocus of [(button) => { button.hidden = true; }, (button) => button.remove()]) {
    await withDom(TIMELINE, async (window) => {
      const document = window.document;
      const view = await observe(window);
      const row = document.getElementById("prose-row");
      const before = document.getElementById("elsewhere");
      before.focus();
      select(window, text(window, "prose"), 17, text(window, "prose"), 32);
      assert.equal(key(window, { key: "m", ctrlKey: true, shiftKey: true }).defaultPrevented, true);
      loseFocus(before);
      view.cancel.click();
      assert.equal(document.activeElement, row);
      view.dispose();
    });
  }
});

test("an editor closed by a sent annotation leaves focus where it was when the row was removed meanwhile", async () => {
  await withDom(TIMELINE, async (window) => {
    const document = window.document;
    const events = [{ id: PROSE_ID, kind: 9, content: PROSE, tags: [] }];
    const view = await observe(window, { events });
    document.body.focus();
    select(window, text(window, "prose"), 17, text(window, "prose"), 32);
    await pointerUp(window);
    view.launcher.click();
    type(window, view.input, "Gone?");
    document.getElementById("prose-row").remove();
    view.submit.click();
    await settle();
    assert.equal(view.replies.length, 1);
    assert.equal(view.editor.hidden, true);
    // Neither the body (focused before) nor the removed row can take focus back: it stays on the hidden comment field.
    assert.equal(document.activeElement, view.input);
    view.dispose();
  });
});
