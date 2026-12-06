// Standups' fixes after 1.1.3, each driven through the built plugin.js with a fake Buzz host: the card reads no
// message `tags` (Buzz gives a renderer none), the check-in dialog waits for the outbox's answer before it closes or
// says it couldn't confirm delivery, and a ready relay snapshot without a scope shows the page's "connect" state.
import assert from "node:assert/strict";
import { after, mock, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://app.test/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no modal dialogs: model the two calls the check-in dialog makes.
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = React;
const h = React.createElement;
const plugin = await import("../plugin.js");

const DAILY = "chan-daily";
const subscribe = () => () => {};
/** One channel list object, as Buzz returns the same snapshot until it changes (useSyncExternalStore needs that). */
const PROFILES = new Map();
const CHANNELS = { channels: [{ id: DAILY, name: "team-daily", members: ["pk-ana"] }] };
const mounted = new Set();
const disposers = [];
after(async () => {
  for (const root of mounted) await act(async () => root.unmount());
  for (const dispose of disposers) dispose();
});

function activate({ relay, conversation = { ui: { Workspace: () => null } } }) {
  const cleanups = [];
  const contributions = {};
  const pages = {};
  const register = (c) => { contributions[c.id] = c; };
  plugin.apply({
    react: React,
    effect: (fn) => cleanups.push(fn()),
    conversation: { registerMessage: register, registerAccessory: register, ...conversation },
    pages: { register: (p) => { pages[p.id] = p; } },
    panels: {}, agents: {}, settingsCards: {}, relay, navigation: { open() {} }, host: {},
  });
  disposers.push(() => cleanups.reverse().forEach((fn) => fn?.()));
  return { contributions, pages };
}

async function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.add(root);
  await act(async () => root.render(element));
  return { container, unmount: async () => { mounted.delete(root); await act(async () => root.unmount()); container.remove(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
const click = (el) => act(async () => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })));
function setValue(element, value) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value").set.call(element, value);
  element.dispatchEvent(new window.Event("input", { bubbles: true }));
}
const byText = (root, selector, text) => [...root.querySelectorAll(selector)].find((el) => el.textContent.includes(text));

/** Buzz's outbox as far as Standups follows it (src/features/relay/outbox.ts): send queues a "sending" item at once and
 * captures it for observeSend; the test then moves the item through the relay's answers. */
function makeOutbox() {
  let items = [];
  const listeners = new Set();
  const observers = new Set();
  const receipts = new Map();
  const notify = () => { for (const listener of [...listeners]) listener(); };
  return {
    snapshot: () => items,
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    observeSend: (listener) => { observers.add(listener); return () => observers.delete(listener); },
    queue(id) {
      const event = { id, kind: 9 };
      receipts.set(id, [...observers].map((observe) => observe(event, new AbortController().signal)).filter(Boolean));
      items = [...items, { event, delivery: "sending" }];
      notify();
    },
    answer(id, delivery, error) {
      items = items.map((item) => item.event.id === id ? { ...item, delivery, ...(error ? { error } : {}) } : item);
      notify();
    },
    /** The relay's echo: observeSend's work runs, then the item leaves the outbox. */
    echo(id) {
      for (const run of receipts.get(id) ?? []) run([]);
      this.remove(id);
    },
    remove(id) {
      items = items.filter((item) => item.event.id !== id);
      notify();
    },
    /** How many listeners Standups still has on the outbox. */
    following: () => listeners.size + observers.size,
  };
}

function formHost(outbox) {
  const sent = [];
  const session = {
    viewer: "pk-ana", outbox,
    channels: { list: () => CHANNELS, subscribeList: subscribe },
    // As Buzz's session.messages.send: queues the message and returns its id at once.
    messages: { send: (channelId, content) => { const id = "event-" + (sent.length + 1); sent.push([channelId, content]); outbox?.queue(id); return id; } },
  };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  return { session, sent, Form: run.contributions["daily-form"].component };
}

/** Opens the check-in dialog, fills Today and Blockers, and presses Post. */
async function checkIn(Form, session) {
  const view = await render(h(Form, { session, scope: "scope-a", channelId: DAILY }));
  await click(view.container.querySelector(".el-daily-tools > button"));
  const [today, , blockers] = view.container.querySelectorAll("textarea");
  await act(async () => setValue(today, "Ship the roster"));
  await act(async () => setValue(blockers, "None"));
  await click(byText(view.container, "footer button", "Post to"));
  await flush();
  return view;
}
const dialogOpen = (view) => view.container.querySelector("dialog").hasAttribute("open");
const alertText = (view) => view.container.querySelector("[role=alert]")?.textContent;
const postLabel = (view) => view.container.querySelector("footer .el-primary").textContent;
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
    assert.equal(view.container.querySelector("textarea").value, "Ship the roster", "the answers stay for a retry");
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
  for (const answer of [(outbox) => outbox.answer("event-1", "accepted"), (outbox) => outbox.answer("event-1", "seen"), (outbox) => outbox.echo("event-1")]) {
    const outbox = makeOutbox();
    const { session, Form } = formHost(outbox);
    const view = await checkIn(Form, session);
    assert.equal(dialogOpen(view), true);
    await act(async () => answer(outbox));
    await flush();
    assert.equal(alertText(view), undefined);
    assert.equal(dialogOpen(view), false);
    assert.deepEqual([...view.container.querySelectorAll("textarea")].map((t) => t.value), ["", "", ""]);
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
    assert.equal(view.container.querySelector("textarea").value, "Ship the roster");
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
  for (const missing of ["observeSend", "subscribe", "snapshot"]) {
    const outbox = makeOutbox();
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

test("card: a message's `tags` field is not read (Buzz gives a renderer none); its Linear links are listed", async () => {
  const session = { channels: { list: () => CHANNELS, subscribeList: subscribe }, viewer: "pk-ana" };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  const Card = run.contributions["daily-card"].component;
  const content = "**Today**\nShip https://linear.app/acme/issue/DEV-1/ship-it\n\n**Blockers**\nNone";
  const plain = await render(h(Card, { message: { channelId: DAILY, content } }));
  const tagged = await render(h(Card, { message: { channelId: DAILY, content, tags: [["link-preview", "none"]] } }));
  assert.equal(tagged.container.innerHTML, plain.container.innerHTML);
  assert.equal(tagged.container.querySelector("aside a").href, "https://linear.app/acme/issue/DEV-1");
  await plain.unmount();
  await tagged.unmount();
});

test("isolation: the card lists its own Linear key links without Linear, and a broken component in Linear's old slot changes nothing", async () => {
  const session = { channels: { list: () => CHANNELS, subscribeList: subscribe }, viewer: "pk-ana" };
  const connection = { status: "ready", scope: "scope-a", session };
  const run = activate({ relay: { subscribe, snapshot: () => connection } });
  const Card = run.contributions["daily-card"].component;
  // A linked issue (listed as its key, linking to linear.app) and a bare key (no address: not listed).
  const content = "**Today**\nShip https://linear.app/acme/issue/DEV-1/ship-it and DEV-2\n\n**Blockers**\nNone";
  const alone = await render(h(Card, { message: { channelId: DAILY, content } }));
  const listed = () => [...alone.container.querySelectorAll("aside .el-ticket a")].map((a) => [a.textContent, a.getAttribute("href"), a.hasAttribute("data-el-standups-issue")]);
  assert.deepEqual(listed(), [["DEV-1", "https://linear.app/acme/issue/DEV-1", true]]);
  const drawn = alone.container.innerHTML;
  // Linear (any version) filling its old preview slot with a component that throws, and announcing it.
  const PREVIEW = Symbol.for("enrichlayer.linear.preview.v1");
  window[PREVIEW] = () => { throw new Error("Linear's preview broke"); };
  await act(async () => window.dispatchEvent(new window.Event("enrichlayer.standups.integration.v1")));
  const beside = await render(h(Card, { message: { channelId: DAILY, content } }));
  assert.equal(beside.container.innerHTML, drawn);
  assert.equal(alone.container.innerHTML, drawn);
  delete window[PREVIEW];
  // Nothing published for Linear to read.
  assert.equal(window[Symbol.for("enrichlayer.standups.claims.v1")], undefined);
  assert.equal(alone.container.querySelector("[data-el-linear], [data-el-linear-preview]"), null, "no Linear attributes");
  await alone.unmount();
  await beside.unmount();
});

test("page: a ready snapshot without a scope shows the connect state and never draws the workspace", async () => {
  const drawn = [];
  const Workspace = (props) => { drawn.push(props.scope); return null; };
  const session = {
    viewer: "pk-ana",
    channels: { list: () => CHANNELS, subscribeList: subscribe, ensureList() {} },
    profiles: { subscribe, snapshot: () => PROFILES, ensure: () => Promise.resolve() },
    read: async () => [],
  };
  let connection = { status: "ready", session };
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
