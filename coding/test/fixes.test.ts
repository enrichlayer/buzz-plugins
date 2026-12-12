// Bugs fixed after Coding controls 1.0.2, each pinned by a test that fails on the 1.0.2 build: Ctrl/⌘+Enter during IME
// composition, ID checks that read non-strings as text, the issue link's raw failure code, and (a check, not a fix) a
// shared answer on a session without an outbox.
process.env.TZ = "UTC";

import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { AGENT, CH, ME, SCOPE, T0, THREAD, applyPlugin, artifact, dom, fakeSession, h, id, mount, note, plugin, rowOf, settle, present, hostPart } from "./test-dom.ts";
import type { ChoicePrompt } from "../src/choice.ts";

const HEX = id(0x77);
const UUID_D = "00000000-0000-4000-8000-000000000031";
/** A choice prompt's message: its visible text with the !choose fallback, then the marker. */
const choiceMessage = (prompt: object, fallback: string) =>
  `Pick one\n\n${fallback}\n<!-- enrichlayer.choice.v1 ${encodeURIComponent(JSON.stringify(prompt))} -->`;

test("Ctrl/⌘+Enter does not submit a shared answer while an input method is composing", async () => {
  const anchor = note({ id: id(0x700), parent: THREAD, content: "Question for you" });
  const prompt = { version: 1, kind: "question", state: "open", questions: [
    { id: "db", header: "Database", question: "Which database?", options: [{ label: "Postgres" }, { label: "SQLite" }] }] };
  const events = [anchor, artifact({ id: id(0x701), d: UUID_D, root: anchor.id, content: prompt })];
  const sent: { event: Readonly<Record<string, unknown>>; delivery: string }[] = [];
  const subs = new Set<() => void>();
  const outbox = {
    supports: () => true,
    send(input: object) {
      const eventId = id(0x710 + sent.length);
      sent.push({ event: { id: eventId, ...input }, delivery: "accepted" });
      queueMicrotask(() => { for (const fn of subs) fn(); });
      return eventId;
    },
    snapshot: () => sent,
    subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: () => () => {},
  };
  const session = fakeSession(events, { outbox });
  const { registered, dispose } = applyPlugin(session);
  const card = await mount(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
  const key = async (init: KeyboardEventInit) => {
    const target = present(card.container.querySelector("[data-question-option]"));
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

test("choice prompts: an option ID and the prompt ID must be strings", () => {
  const options = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
  const prompt = { id: "q-1", kind: "question", title: "Pick one", options, multiple: false, allowOther: false };
  assert.ok(plugin.parseChoice(choiceMessage(prompt, "!choose q-1 a")), "a well-formed prompt parses");
  // 1.0.2 read ["a"] as "a", and a missing ID as "undefined".
  assert.equal(plugin.parseChoice(choiceMessage({ ...prompt, options: [{ id: ["a"], label: "A" }, options[1]] }, "!choose q-1 b")), null);
  const { id: _id, ...withoutId } = prompt;
  assert.equal(plugin.parseChoice(choiceMessage(withoutId, "!choose undefined a")), null);
});

test("coding answers: a receipt's answerEvent and the tool's answerEvent must be strings", async () => {
  const prompt: ChoicePrompt = { id: "00000000-0000-4000-8000-000000000077", kind: "question", title: "Which colour?", multiple: false, allowOther: false,
    options: [{ id: "option1", label: "Red" }, { id: "option2", label: "Blue" }] };
  const anchor = note({ id: id(0x801), parent: THREAD, content: plugin.choiceContent(prompt) });
  const receipt = (answerEvent: unknown) => artifact({ id: id(0x802), d: prompt.id, root: anchor.id, type: "enrichlayer.coding_answer",
    title: "Coding answer", content: { version: 1, answerEvent } });
  assert.equal(plugin.acceptedCodingAnswerId(receipt(HEX), anchor), HEX);
  assert.equal(plugin.acceptedCodingAnswerId(receipt([HEX]), anchor), null, "1.0.2 returned the array");

  /** An agent tool as registerCodingAgentTools adds it. */
  type AgentTool = Parameters<NonNullable<Parameters<typeof plugin.registerCodingAgentTools>[0]>["addTool"] & object>[0];
  const tools: Record<string, AgentTool> = {};
  plugin.registerCodingAgentTools({ addTool: (tool) => { tools[tool.name] = tool; } });
  const ask = (answerEvent: unknown) => present(tools.coding_ask_question).call(hostPart({ pubkey: AGENT, key: "k", query: async () => [] }), {},
    { key: "colour", question: "Which colour?", options: ["Red", "Blue"], answerEvent });
  // The arguments are checked before the thread: a valid call fails only for want of a thread here.
  await assert.rejects(ask(HEX), /Use a coding session bound to one Buzz thread/);
  await assert.rejects(ask([HEX]), /Give the question a unique key and distinct, nonempty option labels/);
});

test("shared questions: pubkeys, round entries, an Operator round and a typed reply's IDs must be strings", () => {
  const permission = { version: 1, ownerPubkey: ME, agentPubkey: AGENT, cwd: "/work/repo", command: "npm test",
    toolCall: { tool: "bash", input: { command: "npm test" } } };
  assert.ok(plugin.parsePermissionRequest(permission));
  assert.equal(plugin.parsePermissionRequest({ ...permission, ownerPubkey: [ME] }), null);
  assert.equal(plugin.parsePermissionRequest({ ...permission, agentPubkey: [AGENT] }), null);

  const round = (entries: unknown) => `Questions\n<!-- enrichlayer.operator.round.v1 ${encodeURIComponent(JSON.stringify(entries))} -->`;
  assert.ok(plugin.parseOperatorRound(round([{ d: UUID_D, title: "Deploy today?" }])));
  assert.equal(plugin.parseOperatorRound(round([{ d: [UUID_D], title: "Deploy today?" }])), null);

  const question = { id: "deploy", header: "Deploy", question: "Should we deploy today?", multiSelect: false, allowOther: true,
    options: [{ label: "A. Yes, today" }, { label: "B. Wait until Monday" }] };
  const asked = (round: unknown) => ({ version: 1, kind: "question", state: "open", operator: { blocking: true, round }, questions: [question] });
  const creation = { id: id(0x901), d: UUID_D, root: id(0x900), h: CH, type: "buzz.agent_prompt", pubkey: AGENT };
  const update = (content: unknown, pubkey: string): Parameters<typeof plugin.resolvedOperatorUpdate>[2] => ({ op: "update", prev: creation.id, d: creation.d, root: creation.root, h: creation.h,
    type: creation.type, pubkey, content: JSON.stringify(content) });
  const answered = (round: unknown, extra = {}, answeredBy = ME) => ({ ...asked(round), state: "answered", answer: { deploy: ["A. Yes, today"] }, answeredBy, ...extra });
  const resolve = (round: unknown, revision: Parameters<typeof plugin.resolvedOperatorUpdate>[2]) => plugin.resolvedOperatorUpdate(plugin.parseAgentPrompt(JSON.stringify(asked(round)), AGENT), creation, revision);
  const ROUND = id(0x902);
  assert.ok(resolve(ROUND, update(answered(ROUND), ME)));
  assert.equal(resolve([ROUND], update(answered([ROUND]), ME)), null, "an Operator round named by a list");
  const typed = (typedReply: unknown) => update(answered(ROUND, { source: "typed", typedReply }, AGENT), AGENT);
  assert.ok(resolve(ROUND, typed({ id: id(0x903), pubkey: ME })));
  assert.equal(resolve(ROUND, typed({ id: [id(0x903)], pubkey: ME })), null);
  assert.equal(resolve(ROUND, typed({ id: id(0x903), pubkey: [ME] })), null);
});

test("work plans: a step's status must be a string", () => {
  const now = new Date(T0 * 1000);
  assert.match(plugin.codingPlanContent([{ text: "x", status: "pending" }], { now }), /- \[ \] x/);
  assert.throws(() => plugin.codingPlanContent([{ text: "x", status: ["pending"] }], { now }),
    /Give one to 32 single-line tasks, each with text and a pending, in_progress, blocked, skipped or done status\./);
});

test("a plan step's issue link that Buzz cannot open says so in the plugin's words, not Buzz's reason code", async () => {
  const opened: { scope: { communityOrigin: string } }[] = [];
  const navigation = { open: async (target: { scope: { communityOrigin: string } }) => { opened.push(target); return { status: "failed", reason: "unavailable" }; } };
  const { registered, dispose } = applyPlugin(fakeSession(), { navigation });
  const content = plugin.codingPlanContent([{ text: "Deploy", status: "blocked", blocker: { what: "Release freeze", issue: "OPS-1" } }],
    { now: new Date(T0 * 1000) });
  const view = await mount(h(registered.messages["work-plan"].component, { message: rowOf(note({ id: id(0xa01), parent: THREAD, content })) }));
  try {
    const link = present(view.container.querySelector('[aria-label="Open issue OPS-1"]'));
    await act(async () => { link.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })); });
    await settle();
    assert.equal(opened.length, 1);
    assert.equal(opened[0].scope.communityOrigin, SCOPE.slice(0, -(ME.length + 1)));
    assert.equal(view.container.querySelector('[role="alert"]')?.textContent, " Buzz could not open the issue.");
  } finally {
    dispose();
    await view.unmount();
  }
});

test("answering a shared question on a session without an outbox shows the plugin's own sentence (no change: fixed in 1.0.0)", async () => {
  const create = plugin.parseArtifactRevision(artifact({ id: id(0xb01), d: UUID_D, root: id(0xb00), content: { version: 1, kind: "question", state: "open",
    questions: [{ id: "db", header: "Database", question: "Which database?", options: [{ label: "Postgres" }, { label: "SQLite" }] }] } }));
  await assert.rejects(plugin.publishPromptArtifact(hostPart(fakeSession()), create, "{}"),
    { name: "Error", message: "This relay does not accept shared prompt artifacts." });
});

test("CaptureReplyAccessory right-aligns inside a viewer bubble in default density and left-aligns in compact density", async () => {
  const session = fakeSession();
  const { registered, dispose } = applyPlugin(session);
  const Accessory = registered.accessories["capture-reply"].component;
  const reply = {
    ...rowOf(note({ id: id(0xc02), parent: THREAD, content: "[0:12] Looks good" })),
    replyParentId: id(0xc01),
    mediaTargetUrl: "https://media.example/capture.png",
  };
  const view = await mount(h("div", { "data-viewer-message": "" },
    h(Accessory, { message: reply, session: hostPart(session), channelId: CH, threadRootId: THREAD, open: () => true })));
  try {
    const btn = present(view.container.querySelector<HTMLButtonElement>("button"));
    assert.equal(btn.style.alignSelf, "flex-end");
    assert.equal(btn.style.marginInlineStart, "auto");
    await act(async () => {
      dom.window.document.documentElement.setAttribute("data-message-density", "compact");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    assert.equal(btn.style.alignSelf, "");
    assert.equal(btn.style.marginInlineStart, "");
  } finally {
    dom.window.document.documentElement.removeAttribute("data-message-density");
    dispose();
    await view.unmount();
  }
});
