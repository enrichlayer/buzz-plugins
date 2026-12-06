// What the tests of Coding controls' built plugin.js that render views share (stylesheets.test.ts, fixes.test.ts): a
// jsdom document, the built plugin, small fakes of Buzz's relay session and the services apply injects, and mounting.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType, ReactElement } from "react";
import type { Plugin } from "./plugin.ts";

export const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://buzz.example/app" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
globalThis.navigator ??= dom.window.navigator;
const { createRoot } = await import("react-dom/client");
import * as plugin from "./plugin.ts";
export { plugin };
export const h = React.createElement;

/** A relay event as the fakes hold it. */
export type Event = Readonly<{ id: string; pubkey: string; created_at: number; kind: number; content: string; sig: string;
  tags: readonly (readonly string[])[]; delivery?: string }>;
/** A relay filter as the fakes read it: its kinds, IDs and authors, and its tag filters (`#h`, `#e`, …). */
export type Filter = Readonly<Record<string, unknown>> & Readonly<{ kinds?: readonly number[]; ids?: readonly string[]; authors?: readonly string[] }>;
/** What apply registers, as the tests read it: an ID, a match and a component drawn with the props each test gives. */
export type Registered = Readonly<{ id: string; title?: string; matches?: (value: unknown) => boolean;
  component: ComponentType<Readonly<Record<string, unknown>>> }>;
/** A mounted view. */
export type Mounted = Readonly<{ container: HTMLDivElement; unmount(): Promise<void> }>;

// The fakes hand apply only the services the plugin reads; the plugin's Context type is the whole host.
export const host = (services: object): Parameters<Plugin["apply"]>[0] => services as Parameters<Plugin["apply"]>[0];
// A fake of part of the host (a relay session, an outbox, an agent tool's client or context) handed straight to a plugin
// function: it has what the function reads, and the function's parameter type is Buzz's whole service.
export const hostPart = <T>(fake: object): T => fake as T;

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

export const ME = "a".repeat(64);
export const AGENT = "b".repeat(64);
export const CH = "chan-1";
export const SCOPE = `https://community.example:${ME}`;
export const T0 = 1_767_225_600;
export const SIG = "0".repeat(128);
export const id = (n: number) => n.toString(16).padStart(64, "0");
export const THREAD = id(0x100);
export const noop = () => {};

export function note({ id: eventId, pubkey = AGENT, at = T0, content, root, parent }: { id: string; pubkey?: string; at?: number; content: string; root?: string; parent?: string }): Event {
  return { id: eventId, pubkey, created_at: at, kind: 9, content, sig: SIG,
    tags: [["h", CH], ...(root ? [["e", root, "", "root"]] : []), ...(parent ? [["e", parent, "", "reply"]] : [])] };
}
export function rowOf(event: Event) {
  const parent = event.tags.find((t) => t[0] === "e" && t[3] === "reply")?.[1];
  const root = event.tags.find((t) => t[0] === "e" && t[3] === "root")?.[1] ?? parent;
  return { id: event.id, channelId: CH, authorId: event.pubkey, createdAt: event.created_at, content: event.content, mentions: [],
    attachments: [], reactions: [], replyCount: 0, participants: [], ...(root ? { threadRootId: root } : {}), ...(parent ? { replyParentId: parent } : {}) };
}
export function artifact({ id: eventId, d, root, type = "buzz.agent_prompt", title = "Question", content }: { id: string; d: string; root: string; type?: string; title?: string; content: unknown }): Event {
  return { id: eventId, pubkey: AGENT, created_at: T0, kind: 45010, sig: SIG, content: JSON.stringify(content),
    tags: [["ar", "1"], ["d", d], ["h", CH], ["type", type], ["op", "create"], ["title", title], ["root", root]] };
}
export function readEvents(events: readonly Event[], filters: readonly Filter[]): Event[] {
  const matches = (event: Event, filter: Filter) => (!filter.kinds || filter.kinds.includes(event.kind)) && (!filter.ids || filter.ids.includes(event.id)) &&
    (!filter.authors || filter.authors.includes(event.pubkey)) &&
    Object.entries(filter).every(([key, values]) => !key.startsWith("#") || !values || event.tags.some((tag) => tag[0] === key.slice(1) && Array.isArray(values) && values.includes(tag[1])));
  return [...new Set(filters.flatMap((filter) => events.filter((event) => matches(event, filter))))];
}
/** A relay session over a list of events, with what the views drawn in these tests read, and an outbox if given. */
export function fakeSession(events: readonly Event[] = [], { outbox }: { outbox?: object } = {}) {
  const view = (snapshot: object) => ({ snapshot: () => snapshot, subscribe: () => noop, refresh: async () => {}, loadMore: async () => {}, dispose: noop });
  const session = {
    viewer: ME,
    observe: (filters: readonly Filter[]) => view({ status: "ready", events: readEvents(events, filters) }),
    read: async (filters: readonly Filter[]) => readEvents(events, filters),
    artifacts: { sync: (filter: Filter) => view({ status: "live", events: readEvents(events, [filter]) }), follow: () => noop },
    thread: (_channelId: string, _messageId: string, options: { exact?: boolean } = {}) => view(options.exact
      ? { status: "loading", targetStatus: "loading", root: undefined, replies: [], canLoadMore: false, limited: false }
      : { status: "loading", root: undefined, replies: [], canLoadMore: false, limited: false }),
    channels: { window: () => ({ rows: [] }), subscribeWindow: () => noop, ensure: noop },
    media: () => null,
    messages: { reply: () => id(0xfeed) },
    ...(outbox ? { outbox } : {}),
  };
  return session;
}

/** apply() with fakes of the services it injects and an effect that keeps the cleanups to run on dispose. */
export function applyPlugin(session: object = fakeSession(), { navigation }: { navigation?: object } = {}) {
  const registered: Readonly<Record<"messages" | "accessories" | "panels", Record<string, Registered>>> = { messages: {}, accessories: {}, panels: {} };
  const cleanups: (() => void)[] = [];
  const snapshot = { status: "ready", generation: 1, scope: SCOPE, session, viewer: ME };
  plugin.apply(host({
    react: React,
    relay: { snapshot: () => snapshot, subscribe: () => noop },
    conversation: {
      registerMessage: (value: Registered) => { registered.messages[value.id] = value; },
      registerAccessory: (value: Registered) => { registered.accessories[value.id] = value; },
      registerTool: noop,
    },
    panels: { register: (value: Registered) => { registered.panels[value.id] = value; } },
    agents: { addTool: noop, addInstructions: noop },
    ...(navigation ? { navigation } : {}),
    effect: (execute: () => () => void) => { cleanups.push(execute()); },
  }));
  return { registered, session, dispose: () => { for (const cleanup of cleanups.splice(0)) cleanup(); } };
}
/** The stylesheets in the document, in order, as their texts. */
export const documentSheets = () => [...document.querySelectorAll("style")].map((sheet) => {
  assert.equal(sheet.parentNode, document.head);
  return sheet.textContent;
});

/**
 * An element's computed style as a browser cascades the page: every stylesheet in tree order. jsdom applies sheets in
 * the order they were inserted, so the head and the body are copied into a new document, parsed in tree order, and the
 * first element of `view` matching `selector` is read there.
 */
export function styleInTreeOrder(view: Mounted, selector: string): CSSStyleDeclaration {
  const marked = present(view.container.querySelector(selector));
  marked.setAttribute("data-test-read", "");
  try {
    const copy = new JSDOM(`<!doctype html><html><head>${document.head.innerHTML}</head><body>${document.body.innerHTML}</body></html>`);
    return copy.window.getComputedStyle(present(copy.window.document.querySelector("[data-test-read]")));
  } finally { marked.removeAttribute("data-test-read"); }
}

export async function settle() {
  for (let i = 0; i < 6; i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}
export async function mount(element: ReactElement): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  await settle();
  return { container, async unmount() { await act(async () => root.unmount()); container.remove(); } };
}

export const plan = (text: string) => rowOf(note({ id: id(0x200), parent: THREAD,
  content: plugin.codingPlanContent([{ text, status: "in_progress" }], { now: new Date(T0 * 1000) }) }));
export const suggestions = (n: number) => rowOf(note({ id: id(0x300 + n), parent: THREAD,
  content: "Done.\n\n```suggested-prompts\n" + JSON.stringify({ version: 1, suggestions: [{ label: "Tests", prompt: "Run the tests" }] }) + "\n```" }));
