// What a card draws and accepts, input by input: agent text with characters that cannot be seen, numbers that JSON cannot
// hold, whose question it is, and each check a revision must pass before it settles a question.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { present, type Event } from "./test-dom.ts";
import { APPROVAL, ASKER, OWNER, STRANGER, anchorBy, answerOf, answered, ask, bodyOf, cancelled, contentOf, creationOn, currentIs, fakeSign, formBody, linkBody, recordRelay, revise, withCard, type DrawnCard } from "./record-harness.ts";

const text = { id: "note", label: "Note", required: true, type: "text" };
/** Characters that cannot be seen or that turn text around, but for the line breaks and tabs a card keeps. */
const HIDDEN = /[^\P{C}\n\t]|\p{Default_Ignorable_Code_Point}/u;
const names = (card: DrawnCard) => card.all("[data-question-option]").map((row) => row.textContent);
/** Everything a person or a screen reader gets from the card. */
const drawn = (card: DrawnCard) => [card.text(), ...card.all("[aria-label]").map((element) => element.getAttribute("aria-label") ?? "")].join("|");

test("agent text shows its hidden characters, and options that look the same show their values", async () => {
  const body = { ...formBody(
    { id: "a", label: "Pick\u{202E}one", description: "de\u{200B}tail", required: true, type: "choice", multiple: false, allowOther: true, default: "Ke\u{200B}ep it",
      options: [{ value: "k1", label: "Keep" }, { value: "k2", label: "Keep\u{200B}" }, { value: "x\u{202E}", label: "Sp aced", description: "o\u{2066}k" }, { value: "k4", label: " Sp  aced " }, { value: "k5", label: "Other…" }] },
    { id: "b", label: "\u{200B}", required: true, type: "text", default: "ok\u{200B}\u{202E}txt" }), message: "Please\u{202E} choose." };
  for (const viewer of [OWNER, STRANGER]) {
    const { anchor, relay } = ask(body, { viewer });
    await withCard(relay, anchor, async (card) => {
      assert.doesNotMatch(drawn(card), HIDDEN);
      assert.match(card.text(), /Please\\u\{202E\} choose\./);
      if (viewer !== OWNER) {
        assert.match(card.text(), /Pick\\u\{202E\}one: Keep, Keep\\u\{200B\}, Sp aced \("x\\u\{202E\}"\)/);
        return;
      }
      assert.deepEqual(names(card), ["Keep", "Keep\\u{200B}", 'Sp aced ("x\\u{202E}")', ' Sp  aced  ("k4")', 'Other… ("k5")', "Other…"]);
      assert.match(card.text(), /de\\u\{200B\}tail.*o\\u\{2066\}k/s);
      assert.match(card.text(), /Suggested: Other: Ke\\u\{200B\}ep it/);
      assert.deepEqual(card.all("[role=tab]").map((tab) => tab.getAttribute("aria-label")), ["Pick\\u{202E}one", "\\u{200B}"]);
      await card.click("Keep\\u{200B}");
      assert.match(card.text(), /Suggested: ok\\u\{200B\}\\u\{202E\}txt/);
      await card.click("Use suggestion");
      assert.equal(card.field("\\u{200B}").value, "ok\u{200B}\u{202E}txt");
      assert.match(card.text(), /Suggested: ok\\u\{200B\}\\u\{202E\}txt/, "what the field cannot show stays readable");
      await card.click("Send answer");
      assert.deepEqual(answerOf(relay), { a: "k2", b: "ok\u{200B}\u{202E}txt" }, "what is sent is exact");
      assert.deepEqual(card.all("dt").map((item) => item.textContent), ["Pick\\u{202E}one", "\\u{200B}"]);
      assert.deepEqual(card.all("dd").map((item) => item.textContent), ["Keep\\u{200B}", "ok\\u{200B}\\u{202E}txt"]);
      assert.doesNotMatch(drawn(card), HIDDEN);
    });
  }
  // A long message is drawn under the question's title.
  const long = ask({ ...formBody(text), message: `${"x".repeat(170)}\u{200B}` }, { title: "Ti\u{202E}tle" });
  await withCard(long.relay, long.anchor, (card) => {
    assert.match(card.text(), /Ti\\u\{202E\}tle/);
    assert.doesNotMatch(drawn(card), HIDDEN);
  });
});

test("an approval shows the hidden characters of its question and options", async () => {
  const [question] = APPROVAL.questions as Record<string, unknown>[];
  const options = question.options as Record<string, unknown>[];
  const permission = APPROVAL.permission as Record<string, unknown>;
  const command = `${String(permission.command)}\u{202E}`;
  const hidden = { ...APPROVAL, permission: { ...permission, command }, questions: [{ ...question, question: String(question.question).replace(String(permission.command), command), options: options.map((option) => ({ ...option, description: "de\u{200B}tail", preview: "pre\u{2066}view" })) }] };
  const { anchor, creation, relay } = ask(hidden);
  await withCard(relay, anchor, async (card) => {
    assert.ok(names(card).length > 0);
    assert.doesNotMatch(drawn(card), HIDDEN);
    await relay.add(revise(creation, OWNER, answered(creation, { permission: ["Allow once"] })));
    assert.match(card.text(), /Answered by you/);
    assert.doesNotMatch(drawn(card), HIDDEN);
  });
  const ended = ask(hidden);
  await ended.relay.add(revise(ended.creation, ASKER, { ...bodyOf(ended.creation), state: "cancelled" }, { title: "Clo\u{202E}sed" }));
  await withCard(ended.relay, ended.anchor, (card) => assert.match(card.text(), /Permission cancelledClo\\u\{202E\}sed/));
});

test("a number is sent only when the value sent is the number written", async () => {
  const exact = /too many digits to send exactly: it would be sent as/;
  const refused: readonly [string, string, RegExp][] = [
    ["number", "0.1234567890123456789", exact], ["number", "9007199254740993.0", exact], ["integer", "9007199254740993.0", exact], ["integer", "9007199254740993", exact], ["number", "-9007199254740993", exact], ["number", `0.${"0".repeat(399)}1`, exact],
    ["integer", "9007199254740993e0", /without an exponent/], ["number", "1e-400", /without an exponent/], ["integer", "1e3", /without an exponent/], ["number", "1E21", /without an exponent/], ["number", "9".repeat(400), /too large/],
  ];
  for (const [type, entered, problem] of refused) {
    const { anchor, relay } = ask(formBody({ id: "n", label: "N", required: true, type }));
    await withCard(relay, anchor, async (card) => {
      await card.type("N", entered);
      assert.match(card.alert(), problem, entered);
      assert.equal(card.button("Send answer").disabled, true, entered);
    });
  }
  const sent: readonly [string, string, string][] = [
    ["number", "-0", "0"], ["number", "-0.0", "0"], ["number", "+007.50", "7.5"], ["number", ".5", "0.5"], ["integer", "5.", "5"], ["integer", " 1000 ", "1000"], ["integer", "9007199254740992", "9007199254740992"],
    ["number", `1${"0".repeat(21)}`, "1e+21"], ["number", "-0.0000001", "-1e-7"],
  ];
  for (const [type, entered, value] of sent) {
    const { anchor, relay } = ask(formBody({ id: "n", label: "N", required: true, type }));
    await withCard(relay, anchor, async (card) => {
      await card.type("N", entered);
      await card.click("Send answer");
      assert.ok(present(relay.sent[0]).content.endsWith(`"answer":{"n":${value}}}`), entered);
      if (value.includes("e")) assert.equal(card.all("dd")[0].textContent, entered, "shown with every digit");
    });
  }
  const { anchor, relay } = ask(formBody({ id: "n", label: "N", required: true, type: "number", minimum: 1e-7, maximum: 1e21, default: 1.5e-7 }));
  await withCard(relay, anchor, async (card) => {
    assert.match(card.text(), /0\.0000001 to 1000000000000000000000/);
    await card.click("Use suggestion");
    assert.equal(card.field("N").value, "0.00000015");
    await card.click("Send answer");
  });
  assert.deepEqual(answerOf(relay), { n: 1.5e-7 });
});

test("a suggestion with a line break gets a field that shows it", async () => {
  for (const suggested of ["keep\ndelete", "a\r\nb"]) {
    const { anchor, relay } = ask(formBody({ ...text, maxLength: 100, default: suggested }));
    await withCard(relay, anchor, async (card) => {
      assert.equal(card.field("Note").tagName, "TEXTAREA");
      await card.click("Use suggestion");
      assert.equal(card.field("Note").value, suggested.replace("\r", ""));
      await card.click("Send answer");
    });
    assert.deepEqual(answerOf(relay), { note: suggested });
  }
  const short = ask(formBody({ ...text, maxLength: 100, default: "keep" }));
  await withCard(short.relay, short.anchor, (card) => assert.equal(card.field("Note").tagName, "INPUT"));
});

test("a stranger's record draws nothing on anyone's message, however many revisions push its creation out of the read", async () => {
  for (const signer of [ASKER, OWNER]) for (const updates of [0, 1, 64, 65, 70]) {
    const anchor = anchorBy(signer);
    const events = [creationOn(anchor, formBody(text), { pubkey: STRANGER })];
    while (events.length <= updates) events.push(revise(present(events.at(-1)), STRANGER, "x"));
    await withCard(recordRelay([anchor, ...events]), anchor, (card) => assert.equal(card.container.innerHTML, "", `${updates}`));
  }
  // The agent's own question comes back once a revision names the agent again.
  const { anchor, creation } = ask(formBody(text));
  const events = [creation];
  while (events.length <= 65) events.push(revise(present(events.at(-1)), STRANGER, "x"));
  const relay = recordRelay([anchor, ...events]);
  await withCard(relay, anchor, async (card) => {
    assert.equal(card.container.innerHTML, "");
    await relay.add(revise(present(events.at(-1)), ASKER, cancelled(creation)));
    assert.equal(card.state(), "unavailable");
  });
});

/** The revisions that follow a creation, each on the one before. */
function chain(creation: Event, ...steps: readonly (readonly [string, unknown, Record<string, string>?])[]): Event[] {
  const events = [creation];
  for (const [pubkey, body, tags] of steps) events.push(revise(present(events.at(-1)), pubkey, body, tags));
  return events.slice(1);
}

test("a settlement counts only when every part of it is right", async () => {
  const { anchor, creation } = ask(formBody(text));
  const answer = answered(creation, { note: "x" });
  const typed = { source: "typed", typedReply: { id: "d".repeat(64), pubkey: OWNER } };
  const padded = (body: object) => JSON.stringify(body) + " ".repeat(66_000);
  const invalid: readonly [string, string, unknown][] = [
    ["a changed request", OWNER, { ...answer, message: "Something else." }], ["a changed field", OWNER, { ...answer, questions: [{ ...text, label: "Other" }] }],
    ["a reply typed by someone else", ASKER, { ...answer, ...typed, typedReply: { ...typed.typedReply, pubkey: STRANGER } }], ["over the size of a record", OWNER, padded(answer)],
    ["a decline with an answer", OWNER, { ...answer, state: "declined" }], ["an answer with a closure", OWNER, { ...answer, closure: "expired" }], ["a cancellation with an answer", ASKER, { ...cancelled(creation), answer: null }],
  ];
  for (const [name, pubkey, body] of invalid) {
    await withCard(recordRelay([anchor, creation, ...chain(creation, [pubkey, body])]), anchor, (card) => assert.equal(card.state(), "open", name));
  }
  await withCard(recordRelay([anchor, creation, ...chain(creation, [ASKER, { ...answer, ...typed }])]), anchor, (card) => assert.equal(card.state(), "answered", "the same reply by the owner"));
  const moved = chain(creation, [STRANGER, "x", { root: "e".repeat(64) }], [OWNER, answer, { root: anchor.id }]);
  await withCard(recordRelay([anchor, creation, ...moved]), anchor, (card) => assert.equal(card.state(), "unavailable", "attached elsewhere in between"));
});

test("a form is answered only on its agent's own kind 9 message", async () => {
  const foreign = anchorBy(STRANGER);
  await withCard(recordRelay([foreign, creationOn(foreign, formBody(text))]), foreign, (card) => assert.equal(card.state(), "unavailable", "the message read is not the agent's"), { row: { authorId: ASKER } });
  const other = fakeSign({ kind: 40002, content: "x", tags: [["h", "example-channel"]] }, ASKER);
  const relay = recordRelay([other, creationOn(other, formBody(text))]);
  // Also when the relay answers with a kind that was not asked for.
  const { read } = relay.session;
  relay.session.read = async (input) => read(input.map(({ kinds, ...filter }) => filter.ids ? filter : { kinds, ...filter }));
  await withCard(relay, other, (card) => assert.equal(card.state(), "unavailable", "another kind of message"));
});

test("an approval takes the same care with its history", async () => {
  const { anchor, creation } = ask(APPROVAL);
  const allow = answered(creation, { permission: ["Allow once"] });
  const cancel = { ...bodyOf(creation), state: "cancelled" };
  const cases: readonly [string, Event[], RegExp, string[]][] = [
    ["the agent's cancellation, with the answer it never got", chain(creation, [ASKER, { ...cancel, answer: null }]), /Permission cancelled/, []],
    ["with no one who answered", chain(creation, [ASKER, { ...cancel, answer: null, answeredBy: null }]), /Permission cancelled/, []],
    ["a cancellation that carries an answer", chain(creation, [ASKER, { ...cancel, answer: { permission: ["Allow once"] } }]), /May the agent/, ["Allow once", "Deny"]],
    ["a cancellation that names who answered", chain(creation, [ASKER, { ...cancel, answeredBy: OWNER }]), /May the agent/, ["Allow once", "Deny"]],
    ["an Allow over the size of a record", chain(creation, [OWNER, JSON.stringify(allow) + " ".repeat(66_000)]), /May the agent/, ["Allow once", "Deny"]],
    ["63 changes", chain(creation, ...Array.from({ length: 63 }, () => [STRANGER, "x"] as const)), /May the agent/, ["Allow once", "Deny"]],
    ["64 changes", chain(creation, ...Array.from({ length: 64 }, () => [STRANGER, "x"] as const)), /too many changes to take an answer here/, []],
  ];
  for (const [name, events, shown, enabled] of cases) {
    await withCard(recordRelay([anchor, creation, ...events]), anchor, (card) => {
      assert.match(card.text(), shown, name);
      assert.deepEqual(card.enabled(), enabled, name);
    });
  }
  // Two revisions follow the creation and the channel names neither as the current one.
  const forked = recordRelay([anchor, creation, revise(creation, OWNER, allow), revise(creation, STRANGER, "x")]);
  currentIs(forked, creation);
  await withCard(forked, anchor, (card) => {
    assert.match(card.text(), /unavailable: its full history could not be read/);
    assert.deepEqual(card.enabled(), []);
  });
  const huge = creationOn(anchor, JSON.stringify(APPROVAL) + " ".repeat(66_000));
  await withCard(recordRelay([anchor, huge]), anchor, (card) => assert.deepEqual([/unavailable/.test(card.text()), card.enabled()], [true, []], "a creation over the size of a record"));
});

test("with two creations for one record, the current revision's own creation is the question", async () => {
  const { anchor, creation } = ask(APPROVAL);
  const other = creationOn(anchor, { version: 1, kind: "question", state: "open", questions: [{ id: "q", header: "Pick", question: "Which one?", options: [{ label: "Red" }, { label: "Blue" }] }] });
  for (const events of [[other, creation], [creation, other]]) {
    const next = revise(creation, STRANGER, "x");
    const relay = recordRelay([anchor, ...events, next]);
    currentIs(relay, next);
    await withCard(relay, anchor, (card) => {
      assert.match(card.text(), /May the agent run this command/);
      assert.deepEqual(card.enabled(), ["Allow once", "Deny"]);
    });
  }
});

test("a link's address is isolated from the text around it", async () => {
  const { anchor, relay } = ask(linkBody("https://example.invalid/\u{5D0}\u{5D1}/1", "example.invalid"));
  await withCard(relay, anchor, (card) => {
    const address = present(card.all("[data-el-link-address]")[0]);
    assert.deepEqual([address.tagName, address.getAttribute("dir")], ["BDO", "ltr"]);
  });
});

test("a read the card starts is completed with the newest revision the channel has by then", async () => {
  const { anchor, creation, relay } = ask(formBody(text));
  const answer = revise(creation, OWNER, answered(creation, { note: "from my phone" }));
  const { read } = relay.session;
  relay.session.read = async (input) => (await read(input)).filter((event) => event.id !== answer.id);
  await withCard(relay, anchor, async (card) => {
    assert.equal(card.state(), "open");
    await relay.add(answer);
    assert.equal(card.state(), "answered");
  });
});

test("an answer the relay took, but behind another one, says which one counts", async () => {
  const { anchor, creation, relay } = ask(formBody(text));
  relay.hold();
  await withCard(relay, anchor, async (card) => {
    await card.type("Note", "mine");
    await card.click("Send answer");
    // The answer from another device is the current one; the relay then takes this one too, on another branch.
    const phone = revise(creation, OWNER, answered(creation, { note: "from my phone" }));
    currentIs(relay, phone);
    await relay.add(phone);
    await relay.outcome(0, "accepted");
    assert.equal(contentOf(relay.sent[0]).state, "answered");
    assert.match(card.text(), /Already answered by you.*Your answer was not accepted; this answer won the race\..*from my phone/);
  });
});
