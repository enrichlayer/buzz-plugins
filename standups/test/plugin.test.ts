// Standups' fixes after 1.1.3, each driven through the built plugin.js with a fake Buzz host: the card reads no
// message `tags` (Buzz gives a renderer none), the check-in dialog waits for the outbox's answer before it closes or
// says it couldn't confirm delivery, and a ready relay snapshot without a scope shows the page's "connect" state.
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import type { Root } from "react-dom/client";
import { anchor, host, html, present } from "./helpers.ts";
import type { Props, Registered } from "./helpers.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
// jsdom has no modal dialogs: model the two calls the check-in dialog makes.
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("./plugin.ts");

const DAILY = "chan-daily";
const subscribe = () => () => {};
/** One channel list object, as Buzz returns the same snapshot until it changes (useSyncExternalStore needs that). */
const PROFILES = new Map<string, unknown>();
const CHANNELS = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-ana"] }] };
const mounted = new Set<Root>();
const disposers: (() => void)[] = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

function activate({ relay, conversation = { ui: { Workspace: () => null } } }: { relay: object; conversation?: object }) {
  const cleanups: unknown[] = [];
  const contributions: Record<string, Registered> = {};
  const pages: Record<string, Registered> = {};
  const register = (c: Registered) => { contributions[c.id] = c; };
  plugin.apply(host({
    react: React,
    effect: (fn: () => unknown) => cleanups.push(fn()),
    conversation: { registerMessage: register, registerAccessory: register, ...conversation },
    pages: { register: (p: Registered) => { pages[p.id] = p; } },
    panels: {}, agents: {}, settingsCards: {}, relay, navigation: { open() {} }, host: {},
  }));
  disposers.push(() => cleanups.reverse().forEach((fn) => { if (typeof fn === "function") fn(); }));
  return { contributions, pages };
}

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
const click = (el: Element | null | undefined) => act(async () => present(el).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));
function setValue(element: HTMLTextAreaElement | undefined, value: string) {
  present(present(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")).set).call(element, value);
  present(element).dispatchEvent(new window.Event("input", { bubbles: true }));
}
const byText = (root: Element, selector: string, text: string) => [...root.querySelectorAll(selector)].find((el) => present(el.textContent).includes(text));

/** Buzz's outbox as far as Standups follows it (src/features/relay/outbox.ts): send queues a "sending" item at once and
 * captures it for observeSend; the test then moves the item through the relay's answers. */
/** An outbox item, a send observer and the work it returns, as the fake outbox keeps them. */
type Item = Readonly<{ event: Readonly<{ id: string; kind: number }>; delivery: string; error?: string }>;
type Work = (pending: unknown[]) => void;
type Observer = (event: Item["event"], signal: AbortSignal) => Work | undefined;
function makeOutbox() {
  let items: Item[] = [];
  const listeners = new Set<() => void>();
  const observers = new Set<Observer>();
  const receipts = new Map<string, Work[]>();
  const notify = () => { for (const listener of [...listeners]) listener(); };
  return {
    snapshot: () => items,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
    observeSend: (listener: Observer) => { observers.add(listener); return () => observers.delete(listener); },
    queue(id: string) {
      const event = { id, kind: 9 };
      receipts.set(id, [...observers].map((observe) => observe(event, new AbortController().signal)).filter((work): work is Work => Boolean(work)));
      items = [...items, { event, delivery: "sending" }];
      notify();
    },
    answer(id: string, delivery: string, error?: string) {
      items = items.map((item) => item.event.id === id ? { ...item, delivery, ...(error ? { error } : {}) } : item);
      notify();
    },
    /** The relay's echo: observeSend's work runs, then the item leaves the outbox. */
    echo(id: string) {
      for (const run of receipts.get(id) ?? []) run([]);
      this.remove(id);
    },
    remove(id: string) {
      items = items.filter((item) => item.event.id !== id);
      notify();
    },
    /** How many listeners Standups still has on the outbox. */
    following: () => listeners.size + observers.size,
  };
}

type Outbox = ReturnType<typeof makeOutbox>;
function formHost(outbox: (Partial<Outbox> & Pick<Outbox, "queue">) | undefined, read?: () => Promise<object[]>) {
  const sent: string[][] = [];
  const edited: string[][] = [];
  const session = {
    viewer: "pk-ana", outbox,
    channels: { list: () => CHANNELS, subscribeList: subscribe },
    // As Buzz's session.messages.send and edit: queue the message (or edit) and return its event id at once.
    messages: {
      send: (channelId: string, content: string) => { const id = "event-" + (sent.length + 1); sent.push([channelId, content]); outbox?.queue(id); return id; },
      edit: (messageId: string, content: string, attachmentSourceId: string) => { const id = "edit-" + (edited.length + 1); edited.push([messageId, content, attachmentSourceId]); outbox?.queue(id); return id; },
    },
    ...(read ? { read } : {}),
  };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  return { session, sent, edited, Form: present(run.contributions["daily-form"]).component };
}

/** Opens the check-in dialog, fills Today and Blockers, and presses Post. */
async function checkIn(Form: Registered["component"], session: object) {
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  await click(view.container.querySelector(".el-daily-tools > button"));
  const [today, , blockers] = view.container.querySelectorAll("textarea");
  await act(async () => setValue(today, "Ship the roster"));
  await act(async () => setValue(blockers, "None"));
  await click(byText(view.container, "footer button", "Post to"));
  await flush();
  return view;
}
type View = Awaited<ReturnType<typeof render>>;
const dialogOpen = (view: View) => present(view.container.querySelector("dialog")).hasAttribute("open");
const alertText = (view: View) => view.container.querySelector("[role=alert]")?.textContent;
const postLabel = (view: View) => present(view.container.querySelector("footer .el-primary")).textContent;
const UNCONFIRMED = "Couldn’t confirm delivery. Check the channel before retrying.";

test("check-in: waits for the outbox and says it couldn't confirm delivery when the relay failed or never answered", async () => {
  for (const delivery of ["failed", "unknown"]) {
    const outbox = makeOutbox();
    const { session, sent, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    assert.equal(sent.length, 1);
    assert.equal(dialogOpen(view), true, "still open while the message is sending");
    assert.equal(postLabel(view), "Posting…");
    await act(async () => outbox.answer("event-1", delivery, "relay said no"));
    await flush();
    assert.equal(alertText(view), UNCONFIRMED, delivery);
    assert.equal(dialogOpen(view), true);
    assert.equal(present(view.container.querySelector("textarea")).value, "Ship the roster", "the answers stay for a retry");
    assert.equal(outbox.following(), 0, "no listener left");
    await view.unmount();
  }
});

test("check-in: a message that leaves the outbox without the relay's answer is unconfirmed", async () => {
  const outbox = makeOutbox();
  const { session, Form } = formHost(outbox);
  const view = await checkIn(Form, session);
  await act(async () => outbox.remove("event-1"));
  await flush();
  assert.equal(alertText(view), UNCONFIRMED);
  assert.equal(dialogOpen(view), true);
  assert.equal(outbox.following(), 0);
  await view.unmount();
});

test("check-in: closes once the relay accepted the message or echoed it", async () => {
  for (const answer of [(outbox: Outbox) => outbox.answer("event-1", "accepted"), (outbox: Outbox) => outbox.answer("event-1", "seen"), (outbox: Outbox) => outbox.echo("event-1")]) {
    const outbox = makeOutbox();
    const { session, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    assert.equal(dialogOpen(view), true);
    await act(async () => answer(outbox));
    await flush();
    assert.equal(alertText(view), undefined);
    assert.equal(dialogOpen(view), false);
    // The answers stay: Update standup reopens with what was posted.
    assert.deepEqual([...view.container.querySelectorAll("textarea")].map((t) => t.value), ["Ship the roster", "", "None"]);
    assert.equal(outbox.following(), 0);
    await view.unmount();
  }
});

test("check-in: an answer that never comes settles as couldn't confirm 12 seconds after sending, the answers kept", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const outbox = makeOutbox();
    const { session, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    await act(async () => mock.timers.tick(11_999));
    await flush();
    assert.equal(dialogOpen(view), true);
    assert.equal(postLabel(view), "Posting…");
    assert.equal(outbox.following(), 2);
    await act(async () => mock.timers.tick(1));
    await flush();
    assert.equal(alertText(view), UNCONFIRMED);
    assert.equal(dialogOpen(view), true);
    assert.equal(present(view.container.querySelector("textarea")).value, "Ship the roster");
    assert.equal(outbox.following(), 0);
    // A late answer changes nothing once the wait has settled.
    await act(async () => outbox.answer("event-1", "accepted"));
    assert.equal(alertText(view), UNCONFIRMED);
    await view.unmount();
  } finally {
    mock.timers.reset();
  }
});

test("check-in: closing the form while it waits stops following the outbox", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const outbox = makeOutbox();
    const { session, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    assert.equal(outbox.following(), 2);
    await view.unmount();
    await flush();
    assert.equal(outbox.following(), 0);
  } finally {
    mock.timers.reset();
  }
});

test("check-in: an outbox without observeSend, subscribe or snapshot is not followed: it sends and closes as before", async () => {
  for (const missing of ["observeSend", "subscribe", "snapshot"] as const) {
    const outbox: Partial<Outbox> & Pick<Outbox, "queue" | "following"> = makeOutbox();
    delete outbox[missing];
    const { session, sent, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    assert.equal(sent.length, 1, missing);
    assert.equal(dialogOpen(view), false, missing);
    assert.equal(alertText(view), undefined, missing);
    assert.equal(outbox.following(), 0, missing);
    await view.unmount();
  }
});

test("check-in: an outbox that refuses a listener is not followed: it sends and closes as before", async () => {
  const outbox = makeOutbox();
  const observeSend = outbox.observeSend;
  outbox.observeSend = (listener) => observeSend(listener);
  outbox.subscribe = () => { throw new Error("closed"); };
  const { session, sent, Form } = formHost(outbox);
  const view = await checkIn(Form, session);
  assert.equal(sent.length, 1);
  assert.equal(dialogOpen(view), false);
  assert.equal(outbox.following(), 0, "the listener it did add is removed");
  await view.unmount();
});

test("check-in: without an outbox it closes as soon as send returns, as before", async () => {
  const { session, sent, Form } = formHost(undefined);
  const view = await checkIn(Form, session);
  assert.equal(sent.length, 1);
  assert.equal(dialogOpen(view), false);
  assert.equal(alertText(view), undefined);
  await view.unmount();
});

/** Opens Update standup (the composer's first button), sets Today and presses Post. */
async function updateToday(view: View, text: string) {
  await click(view.container.querySelector(".el-daily-tools > button"));
  await flush();
  await act(async () => setValue(present(view.container.querySelector("textarea")), text));
  await click(byText(view.container, "footer button", "Post to"));
  await flush();
}

test("update standup: edits the check-in this device posted today instead of posting another", async () => {
  const { session, sent, edited, Form } = formHost(undefined);
  const view = await checkIn(Form, session);
  assert.equal(sent.length, 1);
  await updateToday(view, "Ship the roster and the week");
  assert.equal(sent.length, 1, "no second message");
  assert.deepEqual(edited, [["event-1", "**Today**\nShip the roster and the week\n\n**Blockers**\nNone", "event-1"]]);
  assert.equal(dialogOpen(view), false);
  // A second update edits the same message again.
  await updateToday(view, "Ship it all");
  assert.equal(sent.length, 1);
  assert.deepEqual(edited.map(([id]) => id), ["event-1", "event-1"]);
  await view.unmount();
});

test("update standup: edits today's check-in read from the channel (posted on another device)", async () => {
  const now = Math.floor(Date.now() / 1000);
  const posted = { id: "root-1", kind: 9, pubkey: "pk-ana", created_at: now - 60, tags: [["h", DAILY]],
    content: "**Today**\nShip the roster\n\n**Blockers**\nNone" };
  const { session, sent, edited, Form } = formHost(undefined, async () => [posted]);
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  await updateToday(view, "Ship the roster and the week");
  assert.equal(sent.length, 0, "no new message");
  assert.deepEqual(edited, [["root-1", "**Today**\nShip the roster and the week\n\n**Blockers**\nNone", "root-1"]]);
  await view.unmount();
});

test("check out: posts a new message beside today's check-in, then edits that check-out", async () => {
  const { session, sent, edited, Form } = formHost(undefined);
  const view = await checkIn(Form, session);
  const checkOut = async (text: string) => {
    await click(byText(view.container, ".el-daily-tools > button", "Check out"));
    await flush();
    const [today, , blockers] = view.container.querySelectorAll("textarea");
    await act(async () => setValue(today, text));
    await act(async () => setValue(blockers, "None"));
    await click(byText(view.container, "footer button", "Post to"));
    await flush();
  };
  await checkOut("Shipped the roster");
  assert.equal(sent.length, 2, "the check-out is its own message");
  assert.equal(edited.length, 0);
  await checkOut("Shipped the roster and the week");
  assert.equal(sent.length, 2);
  assert.deepEqual(edited.map(([id]) => id), ["event-2"]);
  await view.unmount();
});

test("card: a message's `tags` field is not read (Buzz gives a renderer none); its Linear links are listed", async () => {
  const session = { channels: { list: () => CHANNELS, subscribeList: subscribe }, viewer: "pk-ana" };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  const Card = run.contributions["daily-card"].component;
  const content = "**Today**\nShip https://linear.app/acme/issue/DEV-1/ship-it\n\n**Blockers**\nNone";
  const plain = await render(h(Card, { message: { channelId: DAILY, content } }));
  const tagged = await render(h(Card, { message: { channelId: DAILY, content, tags: [["link-preview", "none"]] } }));
  assert.equal(tagged.container.innerHTML, plain.container.innerHTML);
  assert.equal(anchor(tagged.container.querySelector("aside a")).href, "https://linear.app/acme/issue/DEV-1");
  await plain.unmount();
  await tagged.unmount();
});

test("isolation: Linear's preview slot throwing, holding junk, or empty never breaks the card; it keeps its key links", async () => {
  const session = { channels: { list: () => CHANNELS, subscribeList: subscribe }, viewer: "pk-ana" };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  const Card = run.contributions["daily-card"].component;
  const content = "**Today**\nShip https://linear.app/acme/issue/DEV-1/ship-it\n\n**Blockers**\nNone";
  const PREVIEW = Symbol.for("enrichlayer.linear.preview.v1");
  const changed = () => act(async () => window.dispatchEvent(new window.Event("enrichlayer.standups.integration.v1")));
  const keyLinks = (root: Element) => [...root.querySelectorAll("aside .el-ticket a[data-el-standups-issue]")].map((a) => [a.textContent, a.getAttribute("href")]);
  // Linear disabled: no slot. The card lists the key link on its own.
  Reflect.deleteProperty(window, PREVIEW);
  const alone = await render(h(Card, { message: { channelId: DAILY, content } }));
  assert.deepEqual(keyLinks(alone.container), [["DEV-1", "https://linear.app/acme/issue/DEV-1"]]);
  const drawn = alone.container.innerHTML;
  // A working preview is drawn as before.
  Reflect.set(window, PREVIEW, ({ id }: { id: string }) => h("span", { "data-preview": id }, "preview " + id));
  await changed();
  assert.equal(present(alone.container.querySelector("[data-preview]")).textContent, "preview DEV-1");
  // A preview that throws: the card stays, with its key link; a second card beside it renders too.
  const errors: Event[] = [];
  const onError = (event: Event) => { errors.push(event); event.preventDefault(); };
  window.addEventListener("error", onError);
  Reflect.set(window, PREVIEW, () => { throw new Error("Linear's preview broke"); });
  await changed();
  const other = await render(h(Card, { message: { channelId: DAILY, content } }));
  window.removeEventListener("error", onError);
  for (const view of [alone, other]) assert.deepEqual(keyLinks(view.container), [["DEV-1", "https://linear.app/acme/issue/DEV-1"]]);
  // Junk in the slot is no component: the card draws exactly what it draws alone.
  for (const junk of ["div", 42, { not: "a component" }, null]) {
    Reflect.set(window, PREVIEW, junk);
    await changed();
    assert.equal(alone.container.innerHTML, drawn, String(junk));
  }
  Reflect.deleteProperty(window, PREVIEW);
  await changed();
  assert.equal(alone.container.innerHTML, drawn);
  // The claim Linear reads never throws back into Linear.
  // Standups' claim, as Linear reads it from the window: a function of a message.
  const claims: unknown = Reflect.get(window, Symbol.for("enrichlayer.standups.claims.v1"));
  assert.ok(typeof claims === "function");
  assert.equal(claims(undefined), false);
  assert.equal(claims({ channelId: DAILY, get content() { throw new Error("odd message"); } }), false);
  await alone.unmount();
  await other.unmount();
});

test("page: a ready snapshot without a scope shows the connect state and never draws the workspace", async () => {
  const drawn: unknown[] = [];
  const Workspace = (props: Props) => { drawn.push(props.scope); return null; };
  const session = {
    viewer: "pk-ana",
    channels: { list: () => CHANNELS, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => PROFILES, ensure: () => Promise.resolve() },
    read: async () => [],
  };
  let connection: Readonly<{ status: string; scope?: string; session: object }> = { status: "ready", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection }, conversation: { ui: { Workspace } } });
  const Page = run.pages.daily.component;
  const missing = await render(h(Page));
  assert.equal(missing.container.innerHTML, '<p class="el-standups-empty">Connect to your Buzz community to view Standups.</p>');
  assert.deepEqual(drawn, []);
  await missing.unmount();
  connection = { status: "ready", scope: "scope-a", session };
  const ready = await render(h(Page));
  assert.deepEqual(drawn, ["scope-a"]);
  await ready.unmount();
});
