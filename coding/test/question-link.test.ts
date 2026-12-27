// A link for the agent's owner: one press opens the page and then answers, the page opens once whatever becomes of the
// answer, and nothing opens or answers without a press.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { dom, id, present, settle, type Event } from "./test-dom.ts";
import { ASKER, OWNER, STRANGER, answerOf, answered, ask, cancelled, example, linkBody, recordRelay, revise, slowTimers, withCard, type DrawnCard } from "./record-harness.ts";

const URL_ = "https://example.invalid:8443/path?full=yes#section";
const askLink = (options: Parameters<typeof ask>[1] = {}) => ask(linkBody(URL_, "example.invalid:8443"), options);
const NOT_OPENED = /Buzz does not say whether the page opened\. If it did not, use Open link\./;
const openings = (log: readonly string[]) => log.filter((entry) => entry.startsWith("opened")).length;

/**
 * What happens, in order. As in Buzz's desktop app, a listener on the window hands an unhandled click on a link that asks
 * for a new page to the system browser, and tells the page nothing.
 */
async function withBrowser(use: (log: string[]) => Promise<void>) {
  const log: string[] = [];
  const follow = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey) return;
    const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof dom.window.HTMLAnchorElement);
    if (link?.target !== "_blank") return;
    event.preventDefault();
    log.push(`opened ${link.href}`);
  };
  const { open } = dom.window;
  dom.window.open = () => { log.push("window.open"); return null; };
  dom.window.addEventListener("click", follow);
  try { await use(log); } finally {
    dom.window.removeEventListener("click", follow);
    dom.window.open = open;
  }
}
/** Notes in log each answer as it is handed to the relay. */
function logSends(relay: ReturnType<typeof askLink>["relay"], log: string[]) {
  const { send } = relay.session.outbox;
  relay.session.outbox.send = (input) => { log.push("sent"); return send(input); };
}
const refuseSends = (relay: ReturnType<typeof askLink>["relay"]) => {
  const { send } = relay.session.outbox;
  relay.session.outbox.send = () => { throw new Error("The relay is closed."); };
  return () => { relay.session.outbox.send = send; };
};
const openLink = (card: DrawnCard) => present(card.all("a:not([hidden]), button").find((control) => control.textContent === "Open link"));

for (const ui of [false, true]) {
  const where = ui ? "with Buzz's controls" : "without Buzz's controls";
  test(`one press on Open link opens the page and then answers, ${where}`, () => withBrowser(async (log) => {
    const { saved, history } = example("link-agreed");
    const relay = recordRelay([saved.anchor, saved.creation]);
    logSends(relay, log);
    await withCard(relay, saved.anchor, async (card) => {
      assert.deepEqual(card.buttons(), ["Decline", "Open link"]);
      await card.click("Open link");
      assert.deepEqual(log.map((entry) => entry.split(" ")[0]), ["opened", "sent"]);
      assert.equal(relay.sent[0].content, history.head.content, "the record says what it always said");
      assert.equal(card.state(), "answered");
    }, { ui });
  }));
}

test("the card never says that the page opened, since Buzz reports nothing", () => withBrowser(async () => {
  const { anchor, relay } = askLink();
  await withCard(relay, anchor, async (card) => {
    await card.click("Open link");
    assert.match(card.text(), NOT_OPENED);
  });
  const held = askLink();
  held.relay.hold();
  await withCard(held.relay, held.anchor, async (card) => {
    await card.click("Open link");
    assert.match(card.text(), NOT_OPENED, "also while the answer is on its way");
  });
}));

test("a link answered elsewhere says nothing about a page this card never opened", async () => {
  const { anchor, creation, relay } = askLink();
  await relay.add(revise(creation, OWNER, answered(creation, {})));
  await withCard(relay, anchor, (card) => {
    assert.equal(card.state(), "answered");
    assert.ok(openLink(card));
    assert.doesNotMatch(card.text(), NOT_OPENED);
  });
});

/** The names of the buttons of the nth card when a question is drawn more than once, and a press on one. */
const buttonsOf = (card: DrawnCard, copy: number) => [...card.all("section")[copy].querySelectorAll("button")];
const namesOf = (card: DrawnCard, copy: number) => buttonsOf(card, copy).map((button) => button.textContent);
const buttonOf = (card: DrawnCard, copy: number, name: string) => present(buttonsOf(card, copy).find((button) => button.textContent === name));

test("a question drawn twice follows one press: the other card says what failed and sends without opening again", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  const restore = refuseSends(relay);
  await withCard(relay, anchor, async (card) => {
    await card.clickAgain(buttonOf(card, 0, "Open link"), 1);
    for (const copy of [0, 1]) {
      assert.deepEqual(namesOf(card, copy), ["Decline", "Open link", "Send answer"], `card ${copy + 1}`);
      const says = card.all("section")[copy].textContent ?? "";
      assert.match(says, /The relay is closed\./, `card ${copy + 1}`);
      assert.match(says, /Your answer was not saved\./, `card ${copy + 1}`);
    }
    restore();
    await card.clickAgain(buttonOf(card, 1, "Send answer"), 1);
    // The relay tells the channel's subscription, which the other card follows.
    await relay.add();
    assert.deepEqual(card.all("section article").map((copy) => copy.getAttribute("data-el-question-record")), ["answered", "answered"]);
  }, { copies: 2 });
  assert.deepEqual([openings(log), relay.sent.length], [1, 1]);
}));

test("a question drawn twice and pressed on both cards at once opens once and answers once", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  relay.hold();
  await withCard(relay, anchor, async (card) => {
    const buttons = [0, 1].map((copy) => buttonOf(card, copy, "Open link"));
    await act(async () => { for (const button of buttons) button.click(); });
    await settle();
    assert.deepEqual([openings(log), relay.sent.length], [1, 1]);
    assert.doesNotMatch(card.text(), /Your answer was not saved/, "while it is on its way, neither card says it failed");
    await card.clickAgain(buttonOf(card, 1, "Open link"), 1);
    assert.deepEqual([openings(log), relay.sent.length], [2, 1], "the next press opens the page again and does not answer");
    await relay.outcome(0, "accepted");
    // The relay tells the channel's subscription, which the other card follows.
    await relay.add();
    assert.deepEqual(card.all("section article").map((copy) => copy.getAttribute("data-el-question-record")), ["answered", "answered"]);
  }, { copies: 2 });
}));

test("a press is remembered for one question and one person only", () => withBrowser(async (log) => {
  const first = askLink();
  const other = askLink();
  refuseSends(first.relay);
  await withCard(first.relay, first.anchor, async (card) => {
    await card.click("Open link");
    assert.deepEqual(card.buttons(), ["Decline", "Open link", "Send answer"]);
    await card.show(other.relay.session, other.anchor);
    assert.deepEqual(card.buttons(), ["Decline", "Open link"], "another question");
    await card.show(recordRelay(first.relay.events, { viewer: STRANGER }).session, first.anchor);
    assert.deepEqual([card.state(), card.buttons()], ["waiting", []], "another person");
    await card.show(first.relay.session, first.anchor);
    assert.deepEqual(card.buttons(), ["Decline", "Open link", "Send answer"], "back to the first");
    assert.equal(openings(log), 1);
  });
}));

test("the link the button presses is out of sight, and Open link stops being the main button once Send answer is there", async () => {
  const { anchor, relay } = askLink();
  refuseSends(relay);
  await withCard(relay, anchor, async (card) => {
    assert.deepEqual(card.all("a").map((link) => [link.hidden, link.tabIndex]), [[true, -1]]);
    const main = () => card.all("[data-host-button=prominent]").map((button) => button.textContent);
    assert.deepEqual(main(), ["Open link"]);
    await card.click("Open link");
    assert.deepEqual(main(), ["Send answer"]);
  }, { ui: true });
});

test("an answer that was not saved is said and sent again without opening the page twice", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  const restore = refuseSends(relay);
  await withCard(relay, anchor, async (card) => {
    await card.click("Open link");
    assert.equal(openings(log), 1);
    assert.equal(card.alert(), "The relay is closed.");
    assert.match(card.text(), /Your answer was not saved\. Send answer sends it without opening the page again\./);
    await card.redraw();
    assert.deepEqual(card.buttons(), ["Decline", "Open link", "Send answer"], "also when the card went away and came back");
    restore();
    await card.click("Send answer");
    assert.equal(card.state(), "answered");
  });
  assert.deepEqual(answerOf(relay), {});
  assert.deepEqual([openings(log), relay.sent.length], [1, 1]);
  const again = askLink();
  const restoreAgain = refuseSends(again.relay);
  await withCard(again.relay, again.anchor, async (card) => {
    await card.click("Open link");
    restoreAgain();
    await card.click("Open link");
    assert.deepEqual([openings(log), again.relay.sent.length], [3, 0], "pressed again after the failure, Open link only opens the page");
  });
}));

test("an answer that fails after its card stopped waiting, or went away, is sent again without opening the page twice", () => withBrowser(async (log) => {
  const timers = slowTimers();
  try {
    const { anchor, relay } = askLink();
    relay.hold();
    await withCard(relay, anchor, async (card) => {
      const button = card.button("Open link");
      // The card goes away right after the press.
      await act(async () => { button.click(); });
      await card.redraw();
      await timers.pass(12_300);
      assert.equal(card.outgoing(), "sending");
      assert.deepEqual(card.enabled(), ["Open link"]);
      await relay.outcome(0, "failed", "The relay is closed.");
      assert.match(card.alert(), /did not arrive: The relay is closed/);
      await card.click("Send answer");
    });
    assert.deepEqual([openings(log), relay.sent.length], [1, 2]);
  } finally { timers.restore(); }
}));

test("the full address shows before the press, and nothing opens or answers by itself", () => withBrowser(async (log) => {
  const { anchor, creation, relay } = askLink();
  await withCard(relay, anchor, async (card) => {
    assert.equal(present(card.all("[data-el-link-address]")[0]).textContent, URL_);
    assert.equal(present(card.all("[data-el-link-host]")[0]).textContent, "example.invalid:8443");
    await card.redraw();
    await relay.add(revise(creation, STRANGER, "noise"));
    assert.deepEqual([log, relay.sent], [[], []]);
    await card.click("Open link");
    assert.deepEqual(log, [`opened ${URL_}`]);
  });
}));

test("while the answer is on its way and after it, Open link only opens the page", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  relay.hold();
  await withCard(relay, anchor, async (card) => {
    await card.click("Open link");
    assert.deepEqual(card.buttons(), ["Decline", "Open link", "Sending…"]);
    assert.deepEqual(card.enabled(), ["Open link"]);
    await card.click("Open link");
    assert.deepEqual([openings(log), relay.sent.length], [2, 1], "while sending");
    await relay.outcome(0, "accepted");
    assert.equal(card.state(), "answered");
    const link = openLink(card) as HTMLAnchorElement;
    assert.deepEqual([link.getAttribute("href"), link.target, link.rel], [URL_, "_blank", "noopener noreferrer"]);
    await card.click("Open link");
    assert.deepEqual([openings(log), relay.sent.length], [3, 1], "once answered");
  });
}));

test("while a decline is on its way, Open link does not agree", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  relay.hold();
  await withCard(relay, anchor, async (card) => {
    await card.click("Decline");
    await card.click("Open link");
    await relay.outcome(0, "accepted");
    assert.equal(card.state(), "declined");
  });
  assert.deepEqual([openings(log), relay.sent.length], [1, 1]);
  const failing = askLink();
  failing.relay.hold();
  await withCard(failing.relay, failing.anchor, async (card) => {
    await card.click("Decline");
    await card.click("Open link");
    await failing.relay.outcome(0, "failed", "The relay is closed.");
    assert.deepEqual(card.buttons(), ["Decline", "Open link"]);
    assert.doesNotMatch(card.text(), /Your answer was not saved/, "it was the decline that failed");
  });
}));

test("only the owner gets Open link", () => withBrowser(async (log) => {
  for (const viewer of [ASKER, STRANGER]) {
    const { anchor, creation, relay } = askLink({ viewer });
    await withCard(relay, anchor, async (card) => {
      assert.equal(card.state(), "waiting");
      assert.equal(card.all("a, button").length, 0);
      await relay.add(revise(creation, OWNER, answered(creation, {})));
      assert.equal(card.state(), "answered");
      assert.equal(card.all("a, button").length, 0);
    });
  }
  assert.deepEqual(log, []);
}));

test("the card says what Open link does, and no longer that opening does not answer", async () => {
  const { anchor, relay } = askLink();
  await withCard(relay, anchor, (card) => {
    assert.doesNotMatch(card.text(), /does not answer|Agree/);
    assert.match(card.text(), /Open link opens the page in your browser and tells the agent that you agree to open it/);
  });
});

test("a double click or a held Enter opens the page once and answers once", () => withBrowser(async (log) => {
  const { anchor, relay } = askLink();
  await withCard(relay, anchor, async (card) => {
    await card.clickAgain(openLink(card), 1);
    assert.equal(card.state(), "answered");
    // The answered card's Open link may be under the pointer by the second click.
    await card.clickAgain(openLink(card), 2);
    openLink(card).focus();
    assert.equal(await card.key("Enter", { repeat: true }), true);
  });
  assert.deepEqual([openings(log), relay.sent.length], [1, 1]);
  const held = askLink();
  held.relay.hold();
  await withCard(held.relay, held.anchor, async (card) => {
    openLink(card).focus();
    // A browser turns Enter on a button into a click, unless the card takes the key.
    for (const repeat of [false, true, true]) if (!await card.key("Enter", { repeat })) await card.clickAgain(present(card.focused()), 0);
    assert.equal(card.focused(), card.button("Open link"), "the focus stays on the button");
  });
  assert.deepEqual([openings(log), held.relay.sent.length], [2, 1]);
}));

test("a middle click on Open link does nothing, and one with a modifier key still opens the page and answers", () => withBrowser(async (log) => {
  const middle = askLink();
  await withCard(middle.relay, middle.anchor, async (card) => {
    const button = card.button("Open link");
    await act(async () => { button.dispatchEvent(new dom.window.MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 })); });
    await settle();
    assert.equal(card.state(), "open");
  });
  assert.deepEqual([log, middle.relay.sent], [[], []]);
  for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"]) {
    const { anchor, relay } = askLink();
    await withCard(relay, anchor, async (card) => {
      const button = card.button("Open link");
      await act(async () => { button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, [key]: true })); });
      await settle();
    });
    assert.deepEqual([openings(log.splice(0)), relay.sent.length], [1, 1], key);
  }
}));

test("an answer that arrived from elsewhere between opening and saving is the one that counts", () => withBrowser(async (log) => {
  const byAnyone: readonly [string, string, (creation: Event) => object, string][] = [
    ["typed in the thread", ASKER, (creation) => ({ ...answered(creation, {}), source: "typed", typedReply: { id: id(0x77), pubkey: OWNER } }), "answered"],
    ["another device", OWNER, (creation) => answered(creation, {}), "answered"], ["closed", ASKER, cancelled, "cancelled"],
  ];
  for (const [who, pubkey, body, state] of byAnyone) {
    const { anchor, creation, relay } = askLink();
    await withCard(relay, anchor, async (card) => {
      relay.raceWith(() => { relay.events.push(revise(creation, pubkey, body(creation))); });
      await card.click("Open link");
      assert.equal(card.state(), state, who);
      assert.match(card.text(), /Your answer was not accepted/, who);
      assert.ok(!card.buttons().includes("Send answer"), who);
    });
    assert.deepEqual([openings(log.splice(0)), relay.sent.length], [1, 1], who);
  }
}));
