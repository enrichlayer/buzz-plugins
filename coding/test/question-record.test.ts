// Version 2 questions (forms and links), approvals that belong to an owner, and what a hostile channel member can do to
// them: nobody but the owner answers, declines or hides one, and no link opens by itself.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { dom, present, type Event } from "./test-dom.ts";
import { APPROVAL, ASKER, OWNER, STRANGER, anchorBy, answerOf, answered, ask, bodyOf, cancelled, creationOn, currentIs, example, examples, formBody, linkBody, recordRelay, revise, tagOf, withCard } from "./record-harness.ts";

const HOSTS = [{ ui: false }, { ui: true }];
const text = { id: "note", label: "Note", required: true, type: "text" };
const colour = { id: "colour", label: "Colour", required: true, type: "choice", multiple: false, allowOther: true,
  options: [{ value: "r", label: "Red" }, { value: "b", label: "Blue", description: "Like the sky" }] };
const DECISIONS = ["Send answer", "Agree", "Decline", "Send decision", "Cancel question"];
/** One of each question an owner decides. */
const OWNED: readonly [string, unknown, unknown][] = [
  ["form", formBody(text), { note: "yes" }], ["link", linkBody("https://example.invalid/a", "example.invalid"), {}], ["approval", APPROVAL, { permission: ["Allow once"] }],
];

test("each example record draws in its own state", async () => {
  assert.equal(examples.length, 13);
  const shown: Record<string, string> = { "form-open": "Send answer", "link-open": "Agree", "approval-open": "Send decision", "form-values": "Answered by you", "form-choices-date": "Answered by you",
    "form-typed": "Answered by you, by typing", "form-stopped": "The agent stopped before it was answered.", "link-agreed": "Agreed by you", "link-declined": "Declined by you",
    "approval-allow": "Answered by you", "approval-deny": "Answered by you", "approval-expired": "Question closed: expired", "approval-typed": "replied (Allow once by typing)" };
  for (const { name, saved, history, expected } of examples) {
    await withCard(recordRelay([saved.anchor, ...history.revisions]), saved.anchor, (card) => {
      assert.ok(card.text().includes(present(shown[name])), `${name}: ${card.text()}`);
      if (expected.closure) assert.ok(!card.text().includes(`(${expected.closure})`), `${name}: the reason is in words only`);
      if (!name.startsWith("approval")) assert.equal(card.state(), expected.state, name);
      assert.equal(card.buttons().some((label) => DECISIONS.includes(label)), expected.state === "open", `${name}: only an open question has buttons`);
    });
  }
  await withCard(recordRelay([example("form-choices-date").saved.anchor, ...example("form-choices-date").history.revisions]), example("form-choices-date").saved.anchor, (card) =>
    assert.deepEqual(card.all("dd").map((item) => [...item.children].map((part) => part.textContent)), [["Portable document"], ["Summary", "Summary", "Charts"], ["2026-12-23"], ["Left empty"]]));
});

for (const { ui } of HOSTS) {
  const where = ui ? "with Buzz's controls" : "without Buzz's controls";
  test(`a form filled in with the mouse writes the example record's exact content, ${where}`, async () => {
    const { saved, history } = example("form-values");
    const relay = recordRelay([saved.anchor, saved.creation]);
    await withCard(relay, saved.anchor, async (card) => {
      assert.equal(card.all("[data-host-input]").length, ui ? 1 : 0);
      assert.equal(card.button("Send answer").disabled, true);
      await card.type("Note", " unchanged ");
      await card.click("Ratio");
      await card.type("Ratio", "0.5");
      await card.click("Count");
      await card.type("Count", "3");
      await card.click("Enabled");
      assert.equal(card.button("Send answer").disabled, true, "an untouched yes/no question is not answered No");
      await card.click("No");
      await card.click("Send answer");
      assert.equal(card.state(), "answered");
      assert.match(card.text(), /Answered by you/);
    }, { ui });
    assert.equal(relay.sent.length, 1);
    assert.equal(relay.sent[0].kind, 45010);
    assert.equal(relay.sent[0].content, history.head.content);
    assert.deepEqual(Object.fromEntries(relay.sent[0].tags.map(([name, value]) => [name, value])), Object.fromEntries(history.head.tags.map(([name, value]) => [name, value])));
  });

  test(`the same form filled in with the keyboard writes the same content, ${where}`, async () => {
    const { saved, history } = example("form-values");
    const relay = recordRelay([saved.anchor, saved.creation]);
    await withCard(relay, saved.anchor, async (card) => {
      card.field("Note").focus();
      await card.type("Note", " unchanged ");
      await card.key("Tab");
      assert.equal(card.focused(), card.field("Ratio"), "Tab goes to the next question");
      await card.type("Ratio", "0.5");
      await card.key("Tab", { shiftKey: true });
      assert.equal(card.focused(), card.field("Note"), "and back");
      assert.equal(card.field("Note").value, " unchanged ");
      await card.key("Tab");
      await card.key("Tab");
      await card.type("Count", "3");
      await card.key("Tab");
      await card.key("2");
      assert.equal(card.button("No").getAttribute("aria-checked"), "true");
      await card.key("Enter", { ctrlKey: true, isComposing: true });
      assert.equal(relay.sent.length, 0, "the Enter that ends a composition does not send");
      await card.key("Enter", { ctrlKey: true });
    }, { ui });
    assert.deepEqual(relay.sent.map((input) => input.content), [history.head.content]);
  });

  test(`Agree and Decline write the example record's exact content, ${where}`, async () => {
    for (const [name, button] of [["link-agreed", "Agree"], ["link-declined", "Decline"]]) {
      const { saved, history } = example(name);
      const relay = recordRelay([saved.anchor, saved.creation]);
      await withCard(relay, saved.anchor, (card) => card.click(button), { ui });
      assert.deepEqual(relay.sent.map((input) => input.content), [history.head.content], name);
    }
    const { saved } = example("form-open");
    const relay = recordRelay([saved.anchor, saved.creation]);
    await withCard(relay, saved.anchor, async (card) => { await card.click("Decline"); assert.match(card.text(), /Declined by you/); }, { ui });
    assert.equal(relay.sent[0].content, JSON.stringify({ ...bodyOf(saved.creation), state: "declined", answeredBy: OWNER }));
  });
}

test("choices: one or several, a written answer, none of them, and values apart from their labels", async () => {
  const twins = [{ value: "one", label: "Same" }, { value: "two", label: "Same" }];
  const parts = { id: "parts", label: "Parts", required: true, type: "choice", multiple: true, allowOther: true, options: twins };
  const { anchor, relay } = ask(formBody(colour, parts));
  await withCard(relay, anchor, async (card) => {
    card.all("[data-question-option]")[0].focus();
    await card.key("ArrowDown");
    assert.equal(card.focused()?.textContent, "Blue");
    await card.click("Blue");
    assert.deepEqual(card.all("[data-question-option]").map((row) => row.textContent), ['Same ("one")', 'Same ("two")', "None of these", "Other…"], "picking one answer goes on to the next question");
    await card.key("3");
    await card.key("2");
    assert.deepEqual(card.all("[aria-checked=true]").map((row) => row.textContent), ['Same ("two")'], "None of these goes away with a real choice");
    await card.click("Other…");
    assert.equal(card.button("Send answer").disabled, true, "an empty written answer is not sent");
    await card.type("Other answer for Parts", " mine ");
    await card.click("Send answer");
    assert.deepEqual(card.all("dd span").map((part) => part.textContent), ["Blue", 'Same ("two")', "Other:  mine "]);
  });
  assert.deepEqual(answerOf(relay), { colour: "b", parts: ["two", " mine "] });
  const none = ask(formBody({ ...parts, allowOther: false }));
  await withCard(none.relay, none.anchor, async (card) => {
    assert.equal(card.button("Send answer").disabled, true, "nothing picked is not an answer");
    await card.click("None of these");
    await card.click("Send answer");
  });
  assert.deepEqual(answerOf(none.relay), { parts: [] });
});

test("an empty date says so, optional fields are marked and left out when empty", async () => {
  const day = { id: "day", label: "Day", required: false, type: "date" };
  const many = { id: "many", label: "Many", required: false, type: "choice", multiple: true, allowOther: false, options: [{ value: "x", label: "X" }] };
  const { anchor, relay } = ask(formBody(day, { ...text, required: false }, many, { id: "sure", label: "Sure", required: false, type: "boolean" }));
  await withCard(relay, anchor, async (card) => {
    const dateState = () => present(card.all("[data-el-date-state]")[0]);
    assert.equal(dateState().textContent, "No date chosen");
    assert.match(card.text(), /DayOptional/);
    await card.type("Day (optional)", "2026-02-28");
    assert.equal(dateState().textContent, "Date: 2026-02-28");
    await card.click("Clear date");
    assert.equal(dateState().textContent, "No date chosen");
    await card.click("Many");
    assert.ok(!card.buttons().includes("None of these"), "an optional choice is left out by picking nothing");
    await card.click("Send answer");
    assert.equal(card.all("dd").filter((item) => item.textContent === "Left empty").length, 4);
  });
  assert.deepEqual(answerOf(relay), {});
  const required = ask(formBody({ ...day, required: true }));
  await withCard(required.relay, required.anchor, async (card) => {
    assert.equal(card.button("Send answer").disabled, true);
    await card.type("Day", "2026-02-28");
    await card.click("Send answer");
  });
  assert.deepEqual(answerOf(required.relay), { day: "2026-02-28" });
});

test("a value that does not fit is not sent, and the card says why", async () => {
  const cases: readonly [object, string, RegExp][] = [
    [{ type: "integer" }, "1.5", /whole number/], [{ type: "integer" }, "9007199254740993", /too many digits/], [{ type: "integer", minimum: 3 }, "2", /At least 3/], [{ type: "number", maximum: 1 }, "1.01", /At most 1/],
    [{ type: "number" }, "1,5", /point for decimals/], [{ type: "number" }, "0x10", /Write a number/], [{ type: "number" }, "1e999", /without an exponent/], [{ type: "text", minLength: 3 }, "😀😀", /At least 3 characters/],
    [{ type: "text", format: "email" }, "a@b", /email address/], [{ type: "text", format: "uri" }, "example", /full address/], [{ type: "text", format: "date-time" }, "2026-02-30T10:00:00Z", /date and time/],
  ];
  for (const [shape, entered, problem] of cases) {
    const { anchor, relay } = ask(formBody({ id: "f", label: "F", required: true, ...shape }));
    await withCard(relay, anchor, async (card) => {
      await card.type("F", entered);
      assert.match(present(card.all("[role=alert]")[0]).textContent ?? "", problem, entered);
      assert.equal(card.button("Send answer").disabled, true, entered);
    });
  }
});

test("a suggested answer is only shown until the owner uses it", async () => {
  const { anchor, relay } = ask(formBody({ ...text, default: "ready" }));
  await withCard(relay, anchor, async (card) => {
    assert.equal(card.field("Note").value, "");
    assert.equal(card.button("Send answer").disabled, true);
    assert.match(card.text(), /Suggested: ready/);
    await card.click("Use suggestion");
    assert.equal(card.focused(), card.field("Note"));
    await card.click("Send answer");
  });
  assert.deepEqual(answerOf(relay), { note: "ready" });
});

test("only the owner can answer, decline or close a form, a link and an approval", async () => {
  for (const [kind, body] of OWNED) for (const viewer of [STRANGER, undefined]) {
    const { anchor, relay } = ask(body, { viewer });
    // The relay takes the default for undefined, so a session without a viewer is made here.
    const session = { ...relay.session, viewer };
    await withCard({ ...relay, session: session as typeof relay.session }, anchor, async (card) => {
      assert.match(card.text(), /Waiting for the agent's owner/, kind);
      assert.equal(card.all("a").length, 0, kind);
      for (const button of card.all("button")) assert.equal((button as HTMLButtonElement).disabled, true, `${kind}: ${button.textContent}`);
      if (kind !== "approval") assert.deepEqual(card.buttons(), [], kind);
      card.all("button").forEach((button) => button.click());
    });
    assert.equal(relay.sent.length, 0, kind);
  }
});

test("a revision by anyone else never changes, answers or hides a form, a link or an approval", async () => {
  for (const [kind, body, answer] of OWNED) {
    const { anchor, creation, relay } = ask(body);
    const asOwner = answered(creation, answer);
    await withCard(relay, anchor, async (card) => {
      const before = card.container.innerHTML;
      let head = creation;
      const attacks: readonly [string, unknown, Record<string, string>?][] = [
        [STRANGER, "not json"], [STRANGER, asOwner], [STRANGER, { ...asOwner, answeredBy: STRANGER }], [STRANGER, cancelled(creation)], [STRANGER, { ...bodyOf(creation), state: "cancelled" }],
        [STRANGER, { ...bodyOf(creation), state: "declined", answeredBy: OWNER }], [STRANGER, bodyOf(creation), { title: "Another title" }], [STRANGER, { version: 1, kind: "question", state: "open", questions: [] }],
        [ASKER, asOwner], [OWNER, { ...asOwner, extra: 1 }], [ASKER, { ...bodyOf(creation), state: "open", message: "Changed" }],
      ];
      for (const [pubkey, content, tags] of attacks) {
        head = revise(head, pubkey, content, tags);
        await relay.add(head);
        assert.equal(card.container.innerHTML, before, `${kind}: ${typeof content === "string" ? content : JSON.stringify(content).slice(0, 80)}`);
      }
      // The owner still answers, under the question's own title and after the stranger's last revision.
      if (kind === "form") { await card.type("Note", "yes"); await card.click("Send answer"); }
      if (kind === "link") await card.click("Agree");
      if (kind === "approval") { await card.click("Allow once"); await card.click("Send decision"); }
      assert.equal(tagOf(relay.sent[0], "title"), "Agent question", kind);
      assert.equal(tagOf(relay.sent[0], "prev"), head.id, kind);
      assert.deepEqual(answerOf(relay), answer, kind);
      assert.match(card.text(), /(Answered|Agreed) by you/, kind);
    });
  }
});

test("a form, a link or an approval attached to someone else's message draws nothing", async () => {
  for (const [kind, body] of OWNED) {
    const foreign = anchorBy(STRANGER);
    await withCard(recordRelay([foreign, creationOn(foreign, body)]), foreign, (card) => assert.equal(card.container.innerHTML, "", kind));
    // A stranger's own record that names the agent, on the agent's message.
    const anchor = anchorBy(ASKER);
    await withCard(recordRelay([anchor, creationOn(anchor, body, { pubkey: STRANGER })]), anchor, (card) => assert.equal(card.container.innerHTML, "", kind));
    // Buzz shows a relayed message under another author; what counts is who signed it.
    await withCard(recordRelay([anchor, creationOn(anchor, body)]), anchor, (card) => assert.equal(card.container.innerHTML, "", kind), { row: { signerId: STRANGER } });
  }
});

test("a link never opens or answers without a click, and opening it is not an answer", async () => {
  const { anchor, relay } = ask(linkBody("https://example.invalid:8443/path?full=yes#section", "example.invalid:8443"));
  const followed: string[] = [];
  const opened: unknown[] = [];
  const follow = (event: InstanceType<typeof dom.window.Event>) => {
    const link = (event.target as Element).closest("a");
    if (link) { followed.push(link.href); event.preventDefault(); }
  };
  dom.window.document.addEventListener("click", follow);
  dom.window.open = (...args: unknown[]) => { opened.push(args); return null; };
  try {
    await withCard(relay, anchor, async (card) => {
      assert.equal(present(card.all("[data-el-link-address]")[0]).textContent, "https://example.invalid:8443/path?full=yes#section");
      assert.equal(present(card.all("[data-el-link-host]")[0]).textContent, "example.invalid:8443");
      assert.deepEqual([followed, opened, relay.sent], [[], [], []], "nothing happens when it is drawn");
      const link = present(card.all("a")[0]) as HTMLAnchorElement;
      assert.deepEqual([link.getAttribute("href"), link.target, link.rel], ["https://example.invalid:8443/path?full=yes#section", "_blank", "noopener noreferrer"]);
      await card.click("Open link");
      assert.deepEqual(followed, ["https://example.invalid:8443/path?full=yes#section"]);
      assert.equal(relay.sent.length, 0, "opening does not answer");
      assert.equal(card.state(), "open");
      await card.click("Agree");
      assert.equal(followed.length, 1, "agreeing does not open");
    });
  } finally { dom.window.document.removeEventListener("click", follow); }
  assert.deepEqual(opened, []);
});

test("unsafe addresses are refused, and a lookalike is shown in full with its true host", async () => {
  const refused: readonly [string, string][] = [["http://example.invalid/", "example.invalid"], ["javascript:alert(1)", ""], ["https://user@example.invalid/", "example.invalid"], ["https://bank.invalid@example.invalid/", "example.invalid"],
    ["https:///example.invalid/", "example.invalid"], ["https:example.invalid/", "example.invalid"], ["https://example.invalid\\@other.invalid/", "example.invalid"], ["https://example.invalid/\u{202E}gpj", "example.invalid"],
    ["https://example.invalid/a b", "example.invalid"], ["HTTPS://example.invalid/", "example.invalid"], ["https://example.invalid/", "bank.invalid"], ["https://", ""]];
  for (const [url, name] of refused) {
    const { anchor, relay } = ask(linkBody(url, name));
    await withCard(relay, anchor, (card) => {
      assert.equal(card.state(), "unavailable", url);
      assert.deepEqual([card.all("button").length, card.all("a").length], [0, 0], url);
    });
  }
  const shown: readonly [string, string, boolean][] = [["https://b\u{430}nk.invalid/login", "xn--bnk-6cd.invalid", true], ["https://2130706433/", "127.0.0.1", true], ["https://bank.invalid.example.invalid/", "bank.invalid.example.invalid", false],
    ["https://example.invalid/@bank.invalid", "example.invalid", false], ["https://Example.invalid:443/", "example.invalid", false]];
  for (const [url, name, warned] of shown) {
    const { anchor, relay } = ask(linkBody(url, name));
    await withCard(relay, anchor, (card) => {
      assert.equal(present(card.all("[data-el-link-address]")[0]).textContent, url);
      assert.equal(present(card.all("[data-el-link-host]")[0]).textContent, name);
      assert.equal(card.all("[role=note]").length, warned ? 1 : 0, url);
    });
  }
});

test("a record that breaks the format never has a button", async () => {
  const form = formBody(text);
  const link = linkBody("https://example.invalid/", "example.invalid");
  const field = (more: object) => formBody({ id: "f", label: "F", required: true, ...more });
  const option = { value: "a", label: "A" };
  const choice = { type: "choice", multiple: false, allowOther: false, options: [option] };
  const broken: unknown[] = [
    { ...form, extra: 1 }, { ...form, version: 3 }, { ...form, kind: "form" }, { ...form, state: "answered" }, { ...form, closure: "expired" }, { ...form, message: " " }, { ...form, message: "x".repeat(2001) }, { ...form, ownerPubkey: ASKER },
    { ...form, ownerPubkey: OWNER.toUpperCase() }, { ...form, link: link.link }, { ...form, questions: [] }, { ...form, questions: undefined }, formBody(text, text), formBody(...["a", "b", "c", "d", "e"].map((name) => ({ ...text, id: name }))),
    field({ type: "secret" }), field({ type: "text", pattern: "x" }), field({ type: "text", description: null }), field({ type: "text", format: "date" }), field({ type: "text", minLength: 3, maxLength: 2 }), field({ type: "text", minLength: -1 }),
    field({ type: "text", minLength: 1.5 }), field({ type: "text", minimum: 1 }), field({ type: "text", minLength: 2, default: "x" }), field({ type: "date", format: "email" }), field({ type: "date", default: "2026-02-30" }), field({ type: "integer", default: 1.5 }),
    field({ type: "number", minimum: "1" }), field({ type: "boolean", default: "true" }), field({ type: "text", id: "__proto__" }), field({ type: "text", id: "constructor" }), field({ type: "text", label: "x".repeat(201) }), field({ type: "text", required: "yes" }),
    field({ ...choice, options: [] }), field({ ...choice, options: [option, option] }), field({ ...choice, options: Array.from({ length: 9 }, (_, n) => ({ value: String(n), label: "x" })) }), field({ ...choice, options: [{ ...option, preview: "" }] }), field({ ...choice, minItems: 1 }),
    field({ ...choice, multiple: true, minLength: 1 }), field({ ...choice, default: "b" }), field({ ...choice, multiple: true, allowOther: true, default: ["x", "y"] }), field({ ...choice, allowOther: undefined }),
    { ...link, link: { ...link.link, label: "x" } }, { ...link, permission: {} }, { ...APPROVAL, permission: { ...(APPROVAL.permission as object), version: 2 } }, { ...APPROVAL, permission: null }, '{"version":2}',
  ];
  for (const body of broken) {
    const { anchor, relay } = ask(body);
    await withCard(relay, anchor, (card) => assert.deepEqual([card.all("button, input, textarea").length, card.all("a").length], [0, 0], JSON.stringify(body)));
  }
  // A creation over the record size limit.
  const huge = ask(formBody({ ...text, description: "x".repeat(66_000) }));
  await withCard(huge.relay, huge.anchor, (card) => assert.equal(card.state(), "unavailable"));
});

test("an answer too large for Buzz is not sent, stays in the field and can be shortened", async () => {
  const { anchor, relay } = ask(formBody(text));
  await withCard(relay, anchor, async (card) => {
    const long = "é".repeat(17_000);
    await card.type("Note", long);
    await card.click("Send answer");
    assert.equal(relay.sent.length, 0);
    assert.match(present(card.all("[role=alert]")[0]).textContent ?? "", /too large for Buzz to send.*still here.*replying in the thread/);
    assert.equal(card.field("Note").value, long);
    // The largest event Buzz takes is 32 KiB, counted over kind, content and tags.
    const event = (note: string) => Buffer.byteLength(JSON.stringify({ kind: 45010, content: JSON.stringify(answered(relay.events[1], { note })), tags: relay.events[1].tags }));
    const room = 32 * 1024 - event("") - Buffer.byteLength(JSON.stringify(["prev", relay.events[1].id])) - 1;
    await card.type("Note", "x".repeat(room + 1));
    await card.click("Send answer");
    assert.equal(relay.sent.length, 0, "one byte over");
    await card.type("Note", "x".repeat(room));
    await card.click("Send answer");
    assert.equal(relay.sent.length, 1);
    assert.equal(Buffer.byteLength(JSON.stringify(relay.sent[0])), 32 * 1024);
    assert.equal(card.state(), "answered");
  });
});

test("an approval or a version 1 question whose answer is too large for Buzz says so and keeps the answer", async () => {
  const long = "x".repeat(33_000);
  const plain = { version: 1, kind: "question", state: "open", questions: [{ id: "q", header: "Pick", question: "Which one?", options: ["Red", "Blue", "Green", "Grey"].map((label) => ({ label, preview: long.slice(0, 9000) })) }] };
  const approval = { ...APPROVAL, permission: { ...(APPROVAL.permission as object), command: long } };
  for (const [body, pick, send] of [[plain, "Red", "Send answer"], [approval, "Allow once", "Send decision"]] as const) {
    const { anchor, relay } = ask(body);
    await withCard(relay, anchor, async (card) => {
      const row = () => present(card.all("[data-question-option]").find((option) => option.textContent?.startsWith(pick)));
      row().focus();
      await card.key("1");
      await card.click(present(card.buttons().find((label) => label.startsWith(send) || label.startsWith("Submit"))));
      assert.match(present(card.all("[role=alert]")[0]).textContent ?? "", /too large for Buzz to send.*replying in the thread/, pick);
      assert.equal(row().getAttribute("aria-checked"), "true", pick);
    });
    assert.equal(relay.sent.length, 0, pick);
  }
});

test("the first valid settlement in the chain wins, in any order of arrival and whatever its times say", async () => {
  const shuffles: ((events: Event[]) => Event[])[] = [(events) => events, (events) => [...events].reverse(), (events) => [...events].sort((a, b) => a.content.length - b.content.length)];
  const { anchor, creation } = ask(formBody(text));
  const typed = { source: "typed", typedReply: { id: "d".repeat(64), pubkey: OWNER } };
  const chain = (...steps: [string, unknown, Record<string, string>?][]) => {
    const events = [creation];
    for (const [index, [pubkey, body, tags]] of steps.entries()) events.push({ ...revise(present(events.at(-1)), pubkey, body, tags), created_at: 900 - index });
    return events;
  };
  const decline = { ...bodyOf(creation), state: "declined", answeredBy: OWNER };
  const cases: readonly [string, Event[], string, RegExp][] = [
    ["answer, then a cancellation", chain([OWNER, answered(creation, { note: "first" })], [ASKER, cancelled(creation)]), "answered", /first/],
    ["two answers", chain([OWNER, answered(creation, { note: "first" })], [OWNER, answered(creation, { note: "second" })]), "answered", /first/],
    ["a skipped answer, then a decline", chain([STRANGER, answered(creation, { note: "first" })], [OWNER, decline], [OWNER, answered(creation, { note: "second" })]), "declined", /Declined by you/],
    ["a cancellation, then an answer", chain([ASKER, cancelled(creation, "withdrawn")], [OWNER, answered(creation, { note: "late" })]), "cancelled", /The agent withdrew it/],
    ["typed", chain([ASKER, answered(creation, { note: "said" }, typed)]), "answered", /Answered by you, by typing.*said/],
    ["typed, but signed by someone else", chain([STRANGER, answered(creation, { note: "said" }, typed)]), "open", /Please choose/],
    ["an answer under a changed title", chain([STRANGER, "x", { title: "Other" }], [OWNER, answered(creation, { note: "x" }), { title: "Other" }], [ASKER, cancelled(creation)]), "unavailable", /answered after its title was changed/],
    ["a decline under a changed title", chain([OWNER, decline, { title: "Other" }]), "declined", /Declined by you/],
    ["an answer that does not fit", chain([OWNER, answered(creation, {})]), "open", /Please choose/],
    ["moved after its answer", chain([OWNER, answered(creation, { note: "first" })], [STRANGER, "x", { op: "move" }]), "unavailable", /its state is not known/],
    ["an unknown tag", chain([STRANGER, "x", { extra: "1" }]), "unavailable", /its state is not known/],
  ];
  for (const [name, events, state, shown] of cases) for (const order of shuffles) {
    await withCard(recordRelay([anchor, ...events], { order }), anchor, (card) => {
      assert.equal(card.state(), state, name);
      assert.match(card.text(), shown, name);
    });
  }
});

test("an answer that lost a race shows the one that won; a stranger's change only asks to send again", async () => {
  const lost = ask(formBody(text));
  await withCard(lost.relay, lost.anchor, async (card) => {
    await card.type("Note", "mine");
    lost.relay.raceWith(() => lost.relay.events.push(revise(lost.creation, OWNER, answered(lost.creation, { note: "from my phone" }))));
    await card.click("Send answer");
    assert.equal(card.state(), "answered");
    assert.match(card.text(), /Already answered by you.*Your answer was not accepted; this answer won the race\..*from my phone/);
  });
  const again = ask(formBody(text));
  await withCard(again.relay, again.anchor, async (card) => {
    await card.type("Note", "mine");
    again.relay.raceWith(() => again.relay.events.push(revise(again.creation, STRANGER, "noise")));
    await card.click("Send answer");
    assert.match(present(card.all("[role=alert]")[0]).textContent ?? "", /send it again/);
    assert.equal(card.field("Note").value, "mine");
    await card.click("Send answer");
    assert.equal(card.state(), "answered");
  });
});

test("an approval: the title rule, the first settlement and its history", async () => {
  const { anchor, creation } = ask(APPROVAL);
  const allow = answered(creation, { permission: ["Allow once"] });
  const retitled = { title: "Other" };
  const noise = revise(creation, STRANGER, "x", retitled);
  const blocked = revise(noise, OWNER, allow);
  const cases: readonly [string, Event[], RegExp][] = [
    ["Allow under a changed title", [creation, noise, blocked, revise(blocked, ASKER, { ...bodyOf(creation), state: "cancelled" })], /unavailable: it was allowed after its title was changed/],
    ["Deny under a changed title", [creation, noise, revise(noise, OWNER, answered(creation, { permission: ["Deny"] }))], /Answered by you.*Deny$/s],
    ["a missing revision", [creation, blocked], /unavailable: its full history could not be read/],
    ["a stranger's title on a cancelled one", (() => { const end = revise(creation, ASKER, { ...bodyOf(creation), state: "cancelled" }, { title: "Question closed: expired" }); return [creation, end, revise(end, STRANGER, "x", retitled)]; })(), /Permission cancelledQuestion closed: expired$/],
  ];
  for (const [name, events, shown] of cases) {
    await withCard(recordRelay([anchor, ...events]), anchor, (card) => {
      assert.match(card.text(), shown, name);
      assert.equal(card.all("button").length, 0, name);
    });
  }
});

test("an approval's command details show hidden and direction-changing characters, and an escaped record as it is stored", async () => {
  const raw = { ...APPROVAL, permission: { ...(APPROVAL.permission as object), cwd: "/srv/\u{202E}x", command: "echo a\u{200B}b\\n\n\tls" } };
  const { anchor, relay } = ask(raw);
  await withCard(relay, anchor, (card) => {
    assert.equal(present(card.all("details p")[0]).textContent, "/srv/\\u{202E}x");
    assert.equal(present(card.all("details pre")[0]).textContent, "echo a\\u{200B}b\\n\n\tls");
  });
  const stored = ask(APPROVAL);
  await withCard(stored.relay, stored.anchor, (card) => assert.equal(present(card.all("details pre")[0]).textContent, (APPROVAL.permission as { command: string }).command));
});

test("a full history is read; one that is longer or has a gap is unavailable, never open", async () => {
  const { anchor, creation } = ask(formBody(text));
  const events = [creation];
  while (events.length < 64) events.push(revise(present(events.at(-1)), STRANGER, "x"));
  const almost = recordRelay([anchor, ...events]);
  await withCard(almost, anchor, async (card) => {
    await card.type("Note", "the last one");
    await card.click("Send answer");
    assert.equal(card.state(), "answered", "64 revisions after the creation are read");
  });
  assert.ok(almost.filters.some((filter) => filter.artifact === "history" && filter.limit === 65));
  const full = [...events, revise(present(events.at(-1)), STRANGER, "x")];
  await withCard(recordRelay([anchor, ...full]), anchor, (card) => {
    assert.match(card.text(), /too many changes/);
    assert.equal(card.all("button").length, 0);
  });
  await withCard(recordRelay([anchor, ...full, revise(present(full.at(-1)), STRANGER, bodyOf(creation))]), anchor, (card) => assert.equal(card.state(), "unavailable", "the creation is no longer read"));
  // Nothing in what was read says that the question is this message's agent's.
  await withCard(recordRelay([anchor, ...full, revise(present(full.at(-1)), STRANGER, "x")]), anchor, (card) => assert.equal(card.container.innerHTML, ""));
  await withCard(recordRelay([anchor, creation, events[2]]), anchor, (card) => assert.equal(card.state(), "unavailable", "a gap"));
  await withCard(recordRelay([creation]), anchor, (card) => assert.equal(card.state(), "unavailable", "the message cannot be read"));
});

test("the channel's current revision decides between branches and completes a read that lags behind it", async () => {
  const { anchor, creation } = ask(formBody(text));
  const answer = revise(creation, OWNER, answered(creation, { note: "mine" }));
  // The channel knows the answer; the history read does not have it yet.
  const lagging = recordRelay([anchor, creation, answer], { order: (events) => events });
  const read = lagging.session.read;
  lagging.session.read = async (input) => (await read(input)).filter((event) => event.id !== answer.id);
  await withCard(lagging, anchor, (card) => assert.equal(card.state(), "answered"));
  // Two revisions follow the creation, and the channel does not say which one is current.
  const branch = revise(creation, STRANGER, "x");
  const forked = recordRelay([anchor, creation, answer, branch]);
  currentIs(forked, creation);
  await withCard(forked, anchor, (card) => assert.equal(card.state(), "unavailable"));
  currentIs(forked, answer);
  await withCard(forked, anchor, (card) => assert.equal(card.state(), "answered"));
});
