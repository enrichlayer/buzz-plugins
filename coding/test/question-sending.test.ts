// One press answers one question, and one answer is on its way at a time: what the cards do with double clicks and held
// keys, with an answer Buzz is still sending, and with what was typed when a card goes away.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { present, settle, type Event } from "./test-dom.ts";
import { APPROVAL, ASKER, OWNER, STRANGER, answerOf, answered, ask, contentOf, currentIs, fakeSign, formBody, linkBody, recordRelay, revise, slowTimers, withCard, type DrawnCard } from "./record-harness.ts";

const text = { id: "note", label: "Note", required: true, type: "text" };
const choice = (name: string, labels: string[]) => ({ id: name, label: `Question ${name}`, required: true, type: "choice", multiple: false, allowOther: false,
  options: labels.map((label, index) => ({ value: name + index, label })) });
const THREE = formBody(choice("a", ["Yes, do it", "No"]), choice("b", ["Delete everything", "Keep"]), choice("c", ["One", "Two"]));
const plain = (...ids: string[]) => ({ version: 1, kind: "question", state: "open", questions: ids.map((name) => ({ id: name, header: name, question: `Which ${name}?`, options: [{ label: "Red" }, { label: "Blue" }] })) });
const options = (card: DrawnCard) => card.all("[data-question-option]");
const tabs = (card: DrawnCard) => card.all("[role=tab]").map((tab) => tab.getAttribute("aria-label"));
const sendButton = (card: DrawnCard) => present(card.buttons().find((name) => ["Send answer", "Agree", "Send decision", "Submit answer"].includes(name)));

test("a double click or a held key answers one question, on both cards", async () => {
  for (const [body, first, rest] of [[THREE, "Question a, answered", ["Question b", "Question c"]], [plain("a", "b", "c"), "a, answered", ["b", "c"]]] as const) {
    const clicked = ask(body);
    await withCard(clicked.relay, clicked.anchor, async (card) => {
      await card.clickAgain(options(card)[0], 1);
      await card.clickAgain(options(card)[0], 2);
      await card.clickAgain(options(card)[0], 3);
      assert.deepEqual(tabs(card), [first, ...rest]);
      await card.clickAgain(options(card)[1], 1);
      assert.equal(tabs(card).filter((tab) => tab?.endsWith(", answered")).length, 2, "the next click counts again");
    });
    for (const key of ["1", "Enter", " "]) {
      const held = ask(body);
      await withCard(held.relay, held.anchor, async (card) => {
        options(card)[0].focus();
        // A browser turns Enter and Space on a button into a click, unless the card takes the key.
        const press = async (repeat: boolean) => { if (!await card.key(key, { repeat }) && key !== "1") await card.clickAgain(present(card.focused()), 0); };
        await press(false);
        await press(true);
        await press(true);
        assert.deepEqual(tabs(card), [first, ...rest], JSON.stringify(key));
      });
    }
  }
});

test("the second click of a double click reaches no button that moved under it, and opens a link once", async () => {
  const link = ask(linkBody("https://example.invalid/a", "example.invalid"));
  await withCard(link.relay, link.anchor, async (card) => {
    for (const name of ["Decline", "Agree"]) await card.clickAgain(card.button(name), 2);
    assert.equal(link.relay.sent.length, 0);
    let opened = 0;
    const follow = (event: { preventDefault(): void }) => { opened++; event.preventDefault(); };
    document.addEventListener("click", follow);
    try { for (const detail of [1, 2]) await card.clickAgain(card.all("a")[0], detail); } finally { document.removeEventListener("click", follow); }
    assert.equal(opened, 1);
    card.all("a")[0].focus();
    assert.equal(await card.key("Enter", { repeat: true }), true, "a held Enter does not open it again");
  });
  const form = ask(formBody(text));
  await withCard(form.relay, form.anchor, async (card) => {
    card.field("Note").focus();
    assert.equal(await card.key("Enter", { repeat: true }), false, "a held Enter still writes lines");
    assert.equal(await card.key("a", { repeat: true }), false);
  });
});

test("two presses on Send, Decline, Agree or a decision send once", async () => {
  for (const [body, name] of [[formBody(text), "Send answer"], [formBody(text), "Decline"], [linkBody("https://example.invalid/a", "example.invalid"), "Agree"], [APPROVAL, "Send decision"]] as const) {
    const { anchor, relay } = ask(body);
    await withCard(relay, anchor, async (card) => {
      if (body !== APPROVAL && "questions" in body) await card.type("Note", "v");
      if (body === APPROVAL) await card.click("Deny");
      const button = card.button(name);
      await act(async () => { button.click(); button.click(); });
      await settle();
    });
    assert.equal(relay.sent.length, 1, name);
  }
});

/** One question for each card, its first answer and the control that would replace it. */
const CASES: readonly [string, object, string, unknown, string][] = [
  ["form", formBody(choice("a", ["Allow", "Refuse"])), "Allow", { a: "a0" }, "Refuse"], ["approval", APPROVAL, "Allow once", { permission: ["Allow once"] }, "Deny"],
  ["version 1 question", plain("a"), "Red", { a: ["Red"] }, "Blue"],
];
/** Sends the first answer to an outbox that keeps it, and waits until the card stops waiting. */
async function sendAndWait(card: DrawnCard, timers: ReturnType<typeof slowTimers>, first: string) {
  await card.click(first);
  await card.click(sendButton(card));
  await timers.pass(12_300);
}

test("while an answer may still arrive no other can be sent, and a late one shows", async () => {
  for (const [kind, body, first, answer, other] of CASES) {
    const timers = slowTimers();
    try {
      const { anchor, relay } = ask(body);
      relay.hold();
      await withCard(relay, anchor, async (card) => {
        await sendAndWait(card, timers, first);
        const isOff = async (state: string, says: RegExp, when: string) => {
          assert.equal(card.outgoing(), state, `${kind}: ${when}`);
          assert.match(card.text(), says, `${kind}: ${when}`);
          assert.equal(card.alert(), "", `${kind}: ${when}`);
          assert.deepEqual(card.enabled(), [], `${kind}: ${when}`);
          card.button(other).click();
          card.button(sendButton(card)).click();
          await settle();
          assert.equal(relay.sent.length, 1, `${kind}: ${when}`);
        };
        await isOff("sending", /still being sent and may arrive/, "after the wait");
        await card.redraw();
        await isOff("sending", /still being sent and may arrive/, "drawn again");
        await relay.outcome(0, "unknown", "Delivery timed out");
        await isOff("unconfirmed", /cannot tell whether your answer arrived.*Reply in the thread/, "Buzz cannot tell");
        await relay.outcome(0, "accepted");
        assert.deepEqual(answerOf(relay), answer, kind);
        await timers.pass(2000);
        assert.match(card.text(), /Answered by you/, `${kind}: it arrived`);
      });
      assert.equal(relay.sent.length, 1, kind);
    } finally { timers.restore(); }
  }
});

test("the asker cannot cancel a question while its own answer may still arrive", async () => {
  const timers = slowTimers();
  try {
    const { anchor, relay } = ask(plain("a"), { viewer: ASKER });
    relay.hold();
    await withCard(relay, anchor, async (card) => {
      assert.ok(card.enabled().includes("Cancel question"));
      await sendAndWait(card, timers, "Red");
      assert.deepEqual(card.enabled(), []);
      card.button("Cancel question").click();
      await settle();
    });
    assert.equal(relay.sent.length, 1);
  } finally { timers.restore(); }
});

test("controls come back once the answer is known to have failed, or was dismissed, and not when it is just gone", async () => {
  for (const [kind, body, first, answer, other] of CASES) for (const outcome of ["failed", "dismissed", "gone"]) {
    const timers = slowTimers();
    try {
      const { anchor, relay } = ask(body);
      relay.hold();
      await withCard(relay, anchor, async (card) => {
        await sendAndWait(card, timers, first);
        const [{ event }] = relay.items;
        if (outcome === "failed") await relay.outcome(0, "failed", "The relay is closed.");
        if (outcome === "gone") await relay.outcome(0, "gone");
        if (outcome === "dismissed") {
          await act(async () => { await relay.session.outbox.dismiss(event.id); });
          await settle();
        }
        if (outcome === "gone") {
          assert.equal(card.outgoing(), "unconfirmed", kind);
          assert.deepEqual(card.enabled(), [], kind);
          return;
        }
        assert.equal(card.outgoing(), null, `${kind}: ${outcome}`);
        if (outcome === "failed") assert.equal(card.alert(), "Your answer did not arrive: The relay is closed. What you entered is still here: send it again.", kind);
        assert.deepEqual(relay.dismissed, [event.id], "a failed send does not stay in the outbox");
        assert.equal(card.button(first).getAttribute("aria-checked"), "true", `${kind}: what was picked is still there`);
        await card.click(other);
        await card.click(sendButton(card));
        assert.equal(relay.sent.length, 2, kind);
        assert.notDeepEqual(answerOf(relay), answer, kind);
      });
    } finally { timers.restore(); }
  }
});

test("an answer left in Buzz's outbox by an earlier start, or carried over a reconnection, still counts as on its way", async () => {
  const timers = slowTimers();
  try {
    const { anchor, relay } = ask(APPROVAL);
    relay.hold();
    await withCard(relay, anchor, async (card) => sendAndWait(card, timers, "Allow once"));
    await withCard(relay, anchor, async (card) => {
      assert.equal(card.outgoing(), "sending", "the plugin starts with no memory of it");
      assert.deepEqual(card.enabled(), []);
      await relay.outcome(0, "failed", "no");
      assert.equal(card.outgoing(), null);
      assert.equal(relay.dismissed.length, 1);
      assert.deepEqual(card.enabled().slice(0, 2), ["Allow once", "Deny"]);
    });
    const again = ask(APPROVAL);
    again.relay.hold();
    await withCard(again.relay, again.anchor, async (card) => {
      await sendAndWait(card, timers, "Allow once");
      // The new session has its own outbox, which holds the same send.
      const next = recordRelay(again.relay.events);
      next.items.push(...again.relay.items);
      await card.redraw(next.session);
      assert.equal(card.outgoing(), "sending");
      next.items[0] = { ...next.items[0], delivery: "failed", error: "no" };
      await act(async () => { next.session.outbox.send({ kind: 9, content: "x", tags: [] }); });
      await settle();
      assert.equal(card.outgoing(), null, "its outcome comes from the new outbox");
      assert.match(card.alert(), /did not arrive/);
    });
  } finally { timers.restore(); }
});

test("a send that failed is dismissed from the outbox, and tried again while Buzz is still ending it", async () => {
  const timers = slowTimers();
  try {
    const { anchor, creation, relay } = ask(formBody(text));
    relay.ignoreDismissals(1);
    await withCard(relay, anchor, async (card) => {
      await card.type("Note", "mine");
      relay.raceWith(() => relay.events.push(revise(creation, STRANGER, "noise")));
      await card.click("Send answer");
      assert.match(card.alert(), /send it again/);
      assert.equal(relay.dismissed.length, 0, "Buzz did nothing yet");
      await timers.pass(1000);
      assert.equal(relay.dismissed.length, 1);
      assert.equal(relay.items.length, 0);
    });
    // Another question's failed send, and anything that is not a question's, is not this card's to dismiss.
    const other = ask(formBody(text));
    const foreign = fakeSign({ kind: 45010, content: "x", tags: [["h", "example-channel"], ["d", "other"], ["type", "buzz.agent_prompt"], ["op", "update"]] }, OWNER);
    const note = fakeSign({ kind: 9, content: "x", tags: [["h", "example-channel"]] }, OWNER);
    other.relay.items.push({ event: foreign, delivery: "failed" }, { event: note, delivery: "failed" });
    await withCard(other.relay, other.anchor, async () => { await timers.pass(6000); });
    assert.equal(other.relay.dismissed.length, 0);
  } finally { timers.restore(); }
});

test("an answer the relay took says so until the question shows it, and cannot be sent twice", async () => {
  for (const [kind, body, first] of CASES) {
    const timers = slowTimers();
    try {
      const { anchor, creation, relay } = ask(body);
      currentIs(relay, creation);
      const { read } = relay.session;
      let behind = true;
      relay.session.read = async (input) => (await read(input)).filter((event) => !behind || event.pubkey !== OWNER);
      await withCard(relay, anchor, async (card) => {
        await card.click(first);
        await card.click(sendButton(card));
        assert.equal(card.outgoing(), "sent", kind);
        assert.match(card.text(), /Your answer was sent and is waiting to be shown/, kind);
        assert.deepEqual(card.enabled(), [], kind);
        await timers.pass(2000);
        assert.equal(card.outgoing(), "sent", kind);
        // Once the relay's own copy came back, the send leaves Buzz's outbox.
        relay.items.splice(0);
        await card.redraw();
        assert.equal(card.outgoing(), "sent", kind);
        behind = false;
        await timers.pass(4000);
        assert.match(card.text(), /Answered by you/, kind);
      });
      assert.equal(relay.sent.length, 1, kind);
    } finally { timers.restore(); }
  }
});

test("a read that fails after the relay took the answer is tried again", async () => {
  const timers = slowTimers();
  try {
    const { anchor, creation, relay } = ask(formBody(text));
    currentIs(relay, creation);
    const { read } = relay.session;
    await withCard(relay, anchor, async (card) => {
      await card.type("Note", "mine");
      relay.session.read = async () => { throw new Error("relay down"); };
      await card.click("Send answer");
      assert.equal(card.outgoing(), "sent");
      assert.equal(card.alert(), "");
      relay.session.read = read;
      await timers.pass(2000);
      assert.equal(card.state(), "answered");
    });
  } finally { timers.restore(); }
});

test("what was typed survives a failed channel subscription, and goes when the question ends", async () => {
  for (const [kind, body] of [["form", formBody(text)], ["version 1 question", plain("a")]] as const) for (const status of ["error", "loading"]) {
    const { anchor, creation, relay } = ask(body);
    const { sync } = relay.session.artifacts;
    const watchers = new Set<() => void>();
    let live = true;
    let extra: Event[] = [];
    relay.session.artifacts.sync = (filter) => {
      const view = sync(filter);
      return { ...view, snapshot: () => live ? view.snapshot() : { status, events: [] }, subscribe: (watch) => { watchers.add(watch); return () => watchers.delete(watch); } };
    };
    const tell = async () => { await act(async () => { for (const watch of watchers) watch(); }); await settle(); };
    await withCard(relay, anchor, async (card) => {
      const label = kind === "form" ? "Note" : "Other answer for a";
      if (kind !== "form") await card.click("Other…");
      await card.type(label, "a long draft");
      live = false;
      await tell();
      assert.equal(card.all("textarea").length, 0, `${kind}, ${status}: the card is away`);
      live = true;
      await tell();
      assert.equal(card.field(label).value, "a long draft", `${kind}, ${status}`);
      // The question ends, and the relay then forgets the ending: nothing typed comes back.
      const [read] = [relay.session.read];
      extra = [revise(creation, OWNER, answered(creation, kind === "form" ? { note: "x" } : { a: ["Red"] }))];
      await relay.add(...extra);
      await tell();
      assert.match(card.text(), /Answered by you/);
      relay.events.pop();
      relay.session.read = read;
      await card.redraw();
      assert.equal(card.all("textarea").some((field) => (field as HTMLTextAreaElement).value === "a long draft"), false, `${kind}: dropped`);
    });
  }
});

test("a version 1 question that changed starts empty again, as before", async () => {
  const { anchor, creation, relay } = ask(plain("a", "b"));
  await withCard(relay, anchor, async (card) => {
    await card.click("Red");
    assert.deepEqual(tabs(card), ["a, answered", "b"]);
    await relay.add(revise(creation, STRANGER, contentOf(creation)));
    assert.deepEqual(tabs(card), ["a", "b"]);
  });
});
