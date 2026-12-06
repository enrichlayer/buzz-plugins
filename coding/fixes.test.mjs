// Bugs fixed after Coding controls 1.0.2, each pinned by a test that fails on the 1.0.2 build: Ctrl/⌘+Enter during IME
// composition, ID checks that read non-strings as text, the issue link's raw failure code, and (a check, not a fix) a
// shared answer on a session without an outbox.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { THREAD, applyPlugin, artifact, dom, fakeSession, h, id, mount, note, rowOf, settle } from "./test-dom.mjs";

const UUID_D = "00000000-0000-4000-8000-000000000031";

test("Ctrl/⌘+Enter does not submit a shared answer while an input method is composing", async () => {
  const anchor = note({ id: id(0x700), parent: THREAD, content: "Question for you" });
  const prompt = { version: 1, kind: "question", state: "open", questions: [
    { id: "db", header: "Database", question: "Which database?", options: [{ label: "Postgres" }, { label: "SQLite" }] }] };
  const events = [anchor, artifact({ id: id(0x701), d: UUID_D, root: anchor.id, content: prompt })];
  const sent = [];
  const subs = new Set();
  const outbox = {
    supports: () => true,
    send(input) {
      const eventId = id(0x710 + sent.length);
      sent.push({ event: { id: eventId, ...input }, delivery: "accepted" });
      queueMicrotask(() => { for (const fn of subs) fn(); });
      return eventId;
    },
    snapshot: () => sent,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: () => () => {},
  };
  const session = fakeSession(events, { outbox });
  const { registered, dispose } = applyPlugin(session);
  const card = await mount(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
  const key = async (init) => {
    const target = card.container.querySelector("[data-question-option]");
    await act(async () => { target.dispatchEvent(new dom.window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })); });
    await settle();
  };
  try {
    await key({ key: "1" });
    assert.equal(card.container.querySelector("[data-question-option][aria-checked=true]")?.textContent, "Postgres");
    await key({ key: "Enter", ctrlKey: true, isComposing: true });
    await key({ key: "Enter", metaKey: true, isComposing: true });
    assert.equal(sent.length, 0, "the Enter that ends a composition is the input method's, not a submit");
    await key({ key: "Enter", ctrlKey: true });
    assert.equal(sent.length, 1, "without a composition Ctrl+Enter submits");
  } finally {
    dispose();
    await card.unmount();
  }
});
