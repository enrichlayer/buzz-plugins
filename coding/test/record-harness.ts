// What the tests of version 2 questions and approvals share: example records of the format, a relay that keeps one chain
// of revisions per record (it refuses a revision that does not follow the current one), and the card drawn over it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import React, { act } from "react";
import type { ReactNode } from "react";
import { dom, h, host, hostPart, id, mount, noop, plugin, present, settle, type Event, type Filter, type Registered } from "./test-dom.ts";

export type Template = Readonly<{ kind: number; content: string; tags: readonly (readonly string[])[] }>;
export type Sign = (template: Template, pubkey: string) => Event;
/** One example record: what its creation asks, its history and what that comes to. */
export type Example = Readonly<{ name: string; saved: Readonly<{ creation: Event; anchor: Event }>;
  history: Readonly<{ head: Event; revisions: readonly Event[] }>; expected: Readonly<{ state: string; source?: string; closure?: string }> }>;

const EXAMPLES = new URL("./fixtures/question-records/", import.meta.url);
export const examples: readonly Example[] = readdirSync(EXAMPLES).sort().map((name) => JSON.parse(readFileSync(new URL(name, EXAMPLES), "utf8")) as Example);
export const example = (name: string): Example => present(examples.find((item) => item.name === name));

export const OWNER = "1b84c5567b126440995d3ed5aaba0565d71e1834604819ff9c17f5e9d5dd078f";
export const ASKER = "4d4b6cd1361032ca9bd2aeb9d900aa4d45d9ead80ac9423374c451a7254d0766";
export const STRANGER = "c".repeat(64);
const D = "12345678-1234-4234-8234-123456789abc";
const CHANNEL = "example-channel";

let made = 0x5000;
/** A stand-in for signing: the fakes trust an event's pubkey, as the plugin trusts what Buzz's relay session verified. */
export const fakeSign: Sign = (template, pubkey) => ({ ...template, id: id(++made), pubkey, created_at: 1000 + made, sig: "0".repeat(128) });
export const tagOf = (event: Pick<Event, "tags">, name: string) => event.tags.find((tag) => tag[0] === name)?.[1];
export const anchorBy = (pubkey: string, sign = fakeSign) => sign({ kind: 9, content: "Please answer the attached question.", tags: [["h", CHANNEL]] }, pubkey);
export const creationOn = (anchor: Event, body: unknown, { title = "Agent question", pubkey = ASKER, sign = fakeSign, d = D, tags = [] as string[][] } = {}) =>
  sign({ kind: 45010, content: typeof body === "string" ? body : JSON.stringify(body),
    tags: [["ar", "1"], ["d", d], ["h", CHANNEL], ["type", "buzz.agent_prompt"], ["title", title], ["op", "create"], ["root", anchor.id], ...tags] }, pubkey);
/** The next revision after head, signed by anyone: body as an object or as raw text, with any of head's tags replaced. */
export function revise(head: Event, pubkey: string, body: unknown, tags: Readonly<Record<string, string>> = {}, sign = fakeSign): Event {
  const kept = head.tags.filter(([name]) => !["op", "prev", ...Object.keys(tags)].includes(name));
  return sign({ kind: 45010, content: typeof body === "string" ? body : JSON.stringify(body),
    tags: [...kept, ...Object.entries({ op: "update", prev: head.id, ...tags })] }, pubkey);
}
export const bodyOf = (event: Event): Record<string, unknown> => JSON.parse(event.content) as Record<string, unknown>;

const question = { version: 2, kind: "question", state: "open", ownerPubkey: OWNER, agentPubkey: ASKER, message: "Please choose." };
export const formBody = (...questions: object[]) => ({ ...question, questions });
export const linkBody = (url: string, hostName: string) => ({ ...question, link: { url, host: hostName } });

/** A relay session over events as one viewer sees it; outbox sends are signed as that viewer and follow the relay's rules. */
export function recordRelay(initial: readonly Event[], { viewer = OWNER, sign = fakeSign, order = (events) => events }: {
  viewer?: string | undefined; sign?: Sign; order?: (events: Event[]) => Event[];
} = {}) {
  const events = [...initial];
  const sent: Template[] = [];
  const filters: Filter[] = [];
  const items: OutboxItem[] = [];
  const observers = new Set<SendObserver>();
  const dismissals = new Set<(item: OutboxItem) => void>();
  /** Work Buzz runs once the relay has an event, and the signed events the relay has not answered for. */
  const onArrival = new Map<string, (() => void)[]>();
  const held = new Map<string, Event>();
  const dismissed: string[] = [];
  const mode = { hold: false, busy: 0 };
  const watchers = new Set<() => void>();
  const outboxWatchers = new Set<() => void>();
  let beforeSend = noop;
  const superseded = () => new Set(events.map((event) => tagOf(event, "prev")));
  const heads = () => events.filter((event) => event.kind === 45010 && !superseded().has(event.id));
  const read = (filter: Filter): Event[] => {
    filters.push(filter);
    const found = (filter.artifact === "current" ? heads() : events).filter((event) => (!filter.kinds || filter.kinds.includes(event.kind)) &&
      (!filter.ids || filter.ids.includes(event.id)) && Object.entries(filter).every(([key, values]) => !key.startsWith("#") ||
        Array.isArray(values) && event.tags.some((tag) => tag[0] === key.slice(1) && values.includes(tag[1]))));
    return order(found.reverse().slice(0, typeof filter.limit === "number" ? filter.limit : undefined));
  };
  const notify = () => { for (const watch of outboxWatchers) watch(); };
  const remove = (itemId: string) => items.splice(0, items.length, ...items.filter((item) => item.event.id !== itemId));
  const settleItem = (event: Event, delivery: string, error?: string) => {
    items[items.findIndex((item) => item.event.id === event.id)] = { event, delivery, ...error ? { error } : {} };
    if (delivery === "accepted") {
      events.push(event);
      for (const run of onArrival.get(event.id) ?? []) run();
    }
  };
  const outbox = {
    supports: () => true,
    send(input: Template) {
      if (Buffer.byteLength(JSON.stringify(input)) > 32 * 1024) throw new Error("Message is empty or too large");
      beforeSend();
      sent.push(input);
      const event = sign(input, present(viewer));
      const stale = !heads().some((head) => head.id === tagOf(input, "prev"));
      items.push({ event, delivery: "sending" });
      onArrival.set(event.id, [...observers].flatMap((observe) => observe(event) ?? []));
      if (mode.hold) held.set(event.id, event);
      else settleItem(event, stale ? "failed" : "accepted", stale ? "conflict: the record changed" : undefined);
      queueMicrotask(notify);
      return event.id;
    },
    /** As Buzz's: it does nothing while the failed attempt is still ending. */
    async dismiss(itemId: string) {
      if (mode.busy-- > 0) return;
      const item = items.find((candidate) => candidate.event.id === itemId);
      if (!item) return;
      dismissed.push(itemId);
      remove(itemId);
      notify();
      for (const observe of dismissals) observe(item);
    },
    observeDismiss: (observe: (item: OutboxItem) => void) => { dismissals.add(observe); return () => dismissals.delete(observe); },
    snapshot: () => [...items],
    subscribe: (watch: () => void) => { outboxWatchers.add(watch); return () => outboxWatchers.delete(watch); },
    observeSend: (observe: SendObserver) => { observers.add(observe); return () => observers.delete(observe); },
  };
  const session = {
    viewer, outbox,
    read: async (input: readonly Filter[]) => input.flatMap(read),
    observe: () => ({ snapshot: () => ({ status: "ready", events: [] }), subscribe: () => noop, refresh: async () => {}, dispose: noop }),
    artifacts: { sync: (filter: Filter) => ({ snapshot: () => ({ status: "live", events: read({ ...filter, limit: 500 }) }),
      subscribe: (watch: () => void) => { watchers.add(watch); return () => watchers.delete(watch); }, dispose: noop }) },
  };
  return { events, sent, filters, session, items, dismissed,
    /** From now on, sends stay in the outbox until outcome says what became of them. */
    hold() { mode.hold = true; },
    /** Buzz ignores the next dismissals, as while an attempt is still ending. */
    ignoreDismissals(count: number) { mode.busy = count; },
    /** What became of the nth send held in the outbox: its new delivery, or gone from the outbox without a word. */
    async outcome(n: number, delivery: string, error?: string) {
      const event = present([...held.values()][n]);
      await act(async () => {
        if (delivery === "gone") remove(event.id);
        else settleItem(event, delivery, error);
        notify();
      });
      await settle();
    },
    /** Adds events to the relay and tells the channel's subscription. */
    async add(...added: Event[]) {
      events.push(...added);
      await act(async () => { for (const watch of watchers) watch(); });
      await settle();
    },
    /** Runs once, after the person sends and before the relay takes it. */
    raceWith(race: () => void) { beforeSend = () => { beforeSend = noop; race(); }; } };
}
type OutboxItem = { event: Event; delivery: string; error?: string };
type SendObserver = (event: Event) => (() => void) | undefined;
export type RecordRelay = ReturnType<typeof recordRelay>;

/** Buzz's Button and Input as the plugin is given them: they take the documented props and nothing else. */
export const hostUi = {
  Button: ({ children, variant, disabled, onClick }: { children?: ReactNode; variant?: string; disabled?: boolean; onClick?: () => void }) =>
    h("button", { type: "button", "data-host-button": variant, disabled, onClick: () => onClick?.() }, children),
  Input: ({ value, disabled, onValueChange, "aria-label": label }: { value?: string; disabled?: boolean; onValueChange?: (value: string) => void; "aria-label"?: string }) =>
    h("input", { type: "text", "data-host-input": "", "aria-label": label, value, disabled, onChange: (event) => onValueChange?.(event.currentTarget.value) }),
};

/** The message row the anchor is drawn as. */
export const rowFor = (anchor: Event, more: object = {}) => ({ id: anchor.id, channelId: tagOf(anchor, "h"), authorId: anchor.pubkey, createdAt: anchor.created_at,
  content: anchor.content, mentions: [], attachments: [], reactions: [], replyCount: 0, participants: [], ...more });

/** The accessory below a message, drawn over a relay, and what a person does with it; copies draws it more than once, each in a section. */
export async function drawCard(relay: RecordRelay, anchor: Event, { ui = false, row = {}, copies = 1 }: { ui?: boolean; row?: object; copies?: number } = {}) {
  const accessories: Record<string, Registered> = {};
  const cleanups: (() => void)[] = [];
  const snapshot = { status: "ready", generation: 1, scope: "https://community.example:x", session: relay.session, viewer: relay.session.viewer };
  plugin.apply(host({
    react: React, relay: { snapshot: () => snapshot, subscribe: () => noop }, panels: { register: noop }, agents: { addTool: noop, addInstructions: noop },
    conversation: { registerMessage: noop, registerTool: noop, registerAccessory: (value: Registered) => { accessories[value.id] = value; } },
    effect: (execute: () => () => void) => { cleanups.push(execute()); },
    ...ui ? { reflect: { get: (name: string) => name === "ui" ? hostUi : undefined } } : {},
  }));
  let frame: (session: object, on?: Event) => void = noop;
  let drawn = 0;
  function Frame() {
    const [{ session, on }, setShown] = React.useState<{ session: object; on: Event }>({ session: relay.session, on: anchor });
    frame = (next, nextOn = on) => { drawn++; setShown({ session: { ...next }, on: nextOn }); };
    const card = (key: number) => h(accessories["native-agent-prompt"].component, { key, message: rowFor(on, row), session: hostPart(session) });
    return copies === 1 ? card(drawn) : h(React.Fragment, null, Array.from({ length: copies }, (_, copy) => h("section", { key: copy }, card(drawn))));
  }
  const view = await mount(h(Frame));
  const { container } = view;
  const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)];
  const named = (selector: string, name: string) => present(all(selector).find((element) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim() === name));
  const fire = async (element: Element, event: InstanceType<typeof dom.window.Event>) => {
    await act(async () => { element.dispatchEvent(event); });
    await settle();
  };
  return {
    container, all,
    text: () => container.textContent ?? "",
    state: () => container.querySelector("[data-el-question-record]")?.getAttribute("data-el-question-record") ?? null,
    buttons: () => all("button").map((button) => (button.textContent ?? "").trim()),
    button: (name: string) => named("button", name) as HTMLButtonElement,
    async click(name: string) { await fire(named("button, a", name), new dom.window.MouseEvent("click", { bubbles: true, cancelable: true })); },
    field: (label: string) => named("input, textarea", label) as HTMLInputElement,
    async type(label: string, value: string) {
      const input = named("input, textarea", label);
      const prototype = input.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
      present(Object.getOwnPropertyDescriptor(prototype, "value")?.set).call(input, value);
      await fire(input, new dom.window.Event("input", { bubbles: true }));
    },
    focused: () => container.contains(document.activeElement) ? document.activeElement as HTMLElement : null,
    /** A key where the focus is; false when the card left it to the browser. */
    async key(key: string, init: KeyboardEventInit = {}) {
      const event = new dom.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
      const target = present(document.activeElement);
      assert.ok(container.contains(target), `the focus is in the card for ${key}`);
      await fire(target, event);
      return event.defaultPrevented;
    },
    /** The message goes out of view and comes back, in the same page; with a session, after a reconnection. */
    async redraw(session: object = relay.session) {
      await act(async () => { frame(session); });
      await settle();
    },
    /** The same plugin draws another message, or this one for another person, instead. */
    async show(session: object, on: Event) {
      await act(async () => { frame(session, on); });
      await settle();
    },
    /** The nth click of a run of quick clicks in one place (2 for the second of a double click). */
    async clickAgain(element: Element, detail: number) { await fire(element, new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, detail })); },
    alert: () => container.querySelector("[role=alert]")?.textContent ?? "",
    /** What the card says about an answer on its way. */
    outgoing: () => container.querySelector("[data-el-outgoing]")?.getAttribute("data-el-outgoing") ?? null,
    /** The names of the buttons and fields that can be used. */
    enabled: () => [...container.querySelectorAll<HTMLButtonElement>("button, input, textarea")].filter((control) => !control.disabled).map((control) => (control.textContent ?? "").trim()),
    async close() { await view.unmount(); for (const cleanup of cleanups) cleanup(); },
  };
}
export type DrawnCard = Awaited<ReturnType<typeof drawCard>>;

/** A question on its agent's own message, over a relay the viewer reads. */
export function ask(body: unknown, options: Parameters<typeof recordRelay>[1] & { title?: string } = {}) {
  const anchor = anchorBy(ASKER);
  const creation = creationOn(anchor, body, { title: options.title });
  return { anchor, creation, relay: recordRelay([anchor, creation], options) };
}
export const contentOf = (input: Pick<Event, "content"> | Template | undefined) => JSON.parse(present(input).content) as Record<string, unknown>;
export const answerOf = (relay: RecordRelay) => contentOf(relay.sent.at(-1)).answer;
export const answered = (creation: Event, answer: unknown, more: object = {}) => ({ ...bodyOf(creation), state: "answered", answeredBy: OWNER, answer, ...more });
export const cancelled = (creation: Event, closure = "expired") => ({ ...bodyOf(creation), state: "cancelled", closure });
export const APPROVAL = bodyOf(example("approval-open").saved.creation);
/** The channel's subscription, saying which revisions are current whatever the relay's leaves are. */
export function currentIs(relay: RecordRelay, ...current: Event[]) {
  const { sync } = relay.session.artifacts;
  relay.session.artifacts.sync = (filter) => ({ ...sync(filter), snapshot: () => ({ status: "live", events: current }) });
}

/** Takes over timers of half a second and more, which pass only when the test says so. */
export function slowTimers() {
  const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
  const waiting = new Map<number, { at: number; run: () => void }>();
  let now = 0;
  let last = 1e9;
  // The plugin uses only setTimeout(function, milliseconds) and clearTimeout.
  globalThis.setTimeout = ((run: () => void, ms = 0) => {
    if (ms < 500) return real.set(run, ms);
    waiting.set(++last, { at: now + ms, run });
    return last;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((timer: number) => { if (!waiting.delete(timer)) real.clear(timer); }) as typeof clearTimeout;
  return {
    async pass(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = [...waiting].filter(([, timer]) => timer.at <= end).sort(([, a], [, b]) => a.at - b.at)[0];
        if (!next) break;
        waiting.delete(next[0]);
        now = next[1].at;
        await act(async () => { next[1].run(); });
        await settle();
      }
      now = end;
    },
    restore() { globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; },
  };
}

/** Draws a card, runs a test on it and takes it away again. */
export async function withCard(relay: RecordRelay, anchor: Event, use: (card: DrawnCard) => Promise<void> | void, options: { ui?: boolean; row?: object; copies?: number } = {}) {
  const card = await drawCard(relay, anchor, options);
  try { await use(card); } finally { await card.close(); }
}
