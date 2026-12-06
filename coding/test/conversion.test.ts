// Characterisation of Coding controls, written against the hand-written plugin.js (commit e5699b6) before its move
// to TypeScript and kept unchanged after it: the built plugin.js must behave the same. It loads plugin.js with fakes
// of Buzz's APIs (conversation, panels, agents, relay session, navigation), records everything apply() registers,
// renders every message renderer, accessory, panel and composer tool in empty, loaded and error states, runs both
// agent tools against a fake agent client, and checks the exported helpers with table-driven cases.
//
// Rendered markup and tool output are compared with fixtures/conversion-snapshots.json, recorded from the original
// file (UPDATE_CONVERSION_SNAPSHOTS=1 node --test coding/test/conversion.test.mjs rewrites it; never do that to make a
// converted build pass).
process.env.TZ = "UTC";

import test, { after, mock } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import type { ComponentType, ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as plugin from "./plugin.ts";
import type { Plugin } from "./plugin.ts";
import type { ChoicePrompt } from "../src/choice.ts";

// The fakes hand apply only the services the plugin reads; the plugin's Context type is the whole host.
const host = (services: object): Parameters<Plugin["apply"]>[0] => services as Parameters<Plugin["apply"]>[0];
// A fake of part of the host (a relay session, an outbox, an agent tool's client or context) handed straight to a plugin
// function: it has what the function reads, and the function's parameter type is Buzz's whole service.
const hostPart = <T,>(fake: object): T => fake as T;

// An input from outside the plugin (an agent's tool arguments, a relay event's JSON, a stored value) that the plugin's
// functions check at run time: these tests hand them malformed ones on purpose.
const untyped = <T,>(value: unknown): T => value as T;

/** value, failing the test when it is missing (where the test expects it present). */
function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://buzz.example/app" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
globalThis.navigator ??= dom.window.navigator;
const { createRoot } = await import("react-dom/client");

const h = React.createElement;
const SNAPSHOTS = new URL("./fixtures/conversion-snapshots.json", import.meta.url);
const UPDATE = process.env.UPDATE_CONVERSION_SNAPSHOTS === "1";
// a fixture this test recorded: each snapshot's name and its text
const recorded = (!UPDATE && existsSync(SNAPSHOTS) ? JSON.parse(readFileSync(SNAPSHOTS, "utf8")) : {}) as Record<string, string>;
const seen: Record<string, string> = {};
/** Compares value (a string, or JSON-able) with the snapshot recorded from the original plugin.js. */
function snap(name: string, value: unknown) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 1);
  assert.ok(!Object.hasOwn(seen, name), `snapshot ${name} taken twice`);
  seen[name] = text;
  if (!UPDATE) assert.equal(text, recorded[name], `snapshot ${name}`);
}
after(() => {
  if (UPDATE) writeFileSync(SNAPSHOTS, JSON.stringify(seen, null, 1) + "\n");
});

// ---------------------------------------------------------------------------------------------------------------
// Fixed identities, times and builders
const ME = "a".repeat(64);
const AGENT = "b".repeat(64);
const OTHER = "c".repeat(64);
const CH = "chan-1";
const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const T0 = Math.floor(NOW / 1000) - 3600;
const SIG = "0".repeat(128);
const id = (n: number) => n.toString(16).padStart(64, "0");
const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const SCOPE = "https://community.example:" + ME;

/** A relay event as the fakes hold it; delivery marks this device's own intent not yet confirmed. */
type Event = { id: string; pubkey: string; created_at: number; kind: number; content: string; sig: string; tags: string[][];
  delivery?: string; error?: string };
/** A relay filter as the fakes read it. */
type Filter = Readonly<Record<string, unknown>> & Readonly<{ kinds?: readonly number[]; ids?: readonly string[];
  authors?: readonly string[]; since?: number; until?: number; artifact?: string; before_id?: string; offset?: number; limit?: number }>;
/** A message row as rowOf builds it. */
type Row = ReturnType<typeof rowOf>;
/** What apply registers, as the tests read it: its fields, a match and a component drawn with the props each test gives. */
type Registered = Readonly<{ id: string; title?: string; placement?: string; keepOpen?: boolean; addressable?: boolean;
  matches: (value: unknown) => boolean; component: ComponentType<Readonly<Record<string, unknown>>> }>;
/** An agent tool apply adds, as the tests call it. */
type AgentTool = Readonly<{ name: string; description: string; inputSchema: unknown; call(client: object, context: object, args: object): Promise<string> }>;
/** What an outbox fake sends: the event the plugin hands it to sign. */
type OutboxInput = Readonly<{ kind: number; content: string; tags: string[][] }>;
/** One entry of an outbox fake: the event and its delivery. */
type OutboxItem = { event: Readonly<{ id: string }> & Readonly<Record<string, unknown>>; delivery: string; refused?: boolean; error?: string };
/** A fake event view or thread reader: its snapshot, and update() to read it again after a test changes its events. */
type FakeView = { snapshot(): unknown; subscribe(fn: () => void): () => boolean; refresh(): Promise<void>; dispose(): void; disposed?: boolean;
  loadMore(): Promise<void>; retarget(): Promise<object>; update(): void };

function note({ id: eventId, pubkey = AGENT, at = T0, content, root, parent, channel = CH, extra = [], delivery }: {
  id: string; pubkey?: string; at?: number; content: string; root?: string; parent?: string; channel?: string; extra?: string[][]; delivery?: string;
}): Event {
  return {
    id: eventId, pubkey, created_at: at, kind: 9, content, sig: SIG,
    tags: [["h", channel], ...(root ? [["e", root, "", "root"]] : []), ...(parent ? [["e", parent, "", "reply"]] : []), ...extra],
    ...(delivery ? { delivery } : {}),
  };
}
function rowOf(event: Event, more: object = {}) {
  const root = event.tags.find((t) => t[0] === "e" && t[3] === "root")?.[1];
  const parent = event.tags.find((t) => t[0] === "e" && t[3] === "reply")?.[1];
  return {
    id: event.id, channelId: present(event.tags.find((t) => t[0] === "h"))[1], authorId: event.pubkey, createdAt: event.created_at,
    content: event.content, mentions: [], attachments: [], reactions: [], replyCount: 0, participants: [],
    ...(root ?? parent ? { threadRootId: root ?? parent } : {}), ...(parent ? { replyParentId: parent } : {}), ...more,
  };
}
function artifact({ id: eventId, pubkey = AGENT, at = T0, d, op = "create", prev, root, type = "buzz.agent_prompt", title = "Question", content, channel = CH }: {
  id: string; pubkey?: string; at?: number; d: string; op?: string; prev?: string; root?: string; type?: string; title?: string; content: unknown; channel?: string;
}): Event {
  return {
    id: eventId, pubkey, created_at: at, kind: 45010, sig: SIG, content: typeof content === "string" ? content : JSON.stringify(content),
    tags: [["ar", "1"], ["d", d], ["h", channel], ["type", type], ["op", op], ["title", title],
      ...(root ? [["root", root]] : []), ...(prev ? [["prev", prev]] : [])],
  };
}

function matchesFilter(event: Event, filter: Filter) {
  if (filter.kinds && !filter.kinds.includes(event.kind)) return false;
  if (filter.ids && !filter.ids.includes(event.id)) return false;
  if (filter.authors && !filter.authors.includes(event.pubkey)) return false;
  if (filter.since !== undefined && event.created_at < filter.since) return false;
  if (filter.until !== undefined && event.created_at > filter.until) return false;
  for (const [key, values] of Object.entries(filter)) {
    if (!key.startsWith("#") || !values) continue;
    if (!event.tags.some((tag) => tag[0] === key.slice(1) && Array.isArray(values) && values.includes(tag[1]))) return false;
  }
  return true;
}
/** A relay read over events: artifact "current" keeps heads only (no later revision names them as prev). */
function readEvents(events: readonly Event[], filters: readonly Filter[]) {
  const out: Event[] = [];
  for (const filter of filters) {
    let rows = events.filter((event) => matchesFilter(event, filter));
    if (filter.artifact === "current") {
      const superseded = new Set(events.flatMap((event) => event.tags.filter((t) => t[0] === "prev").map((t) => t[1])));
      rows = rows.filter((event) => !superseded.has(event.id));
    }
    rows.sort((a, b) => b.created_at - a.created_at || (a.id < b.id ? 1 : -1));
    if (filter.before_id) {
      const at = rows.findIndex((event) => event.id === filter.before_id);
      if (at >= 0) rows = rows.slice(at + 1);
    }
    rows = rows.slice(filter.offset ?? 0, (filter.offset ?? 0) + (filter.limit ?? rows.length));
    for (const row of rows) if (!out.includes(row)) out.push(row);
  }
  return out;
}

/**
 * A fake of Buzz's relay session with what Coding controls reads: event views, finite reads, artifact sync, thread
 * readers over message rows, the channel window and list, profiles, agent choices, media, messages and an outbox.
 */
function fakeSession({ events = [], rows = [], syncStatus = "live", syncError, profiles = new Map(), identities = [], outbox, channels = [CH], sync = true, threadStatus = "ready", failRead = false }: {
  events?: Event[]; rows?: Row[]; syncStatus?: string; syncError?: string; profiles?: Map<string, object>; identities?: object[];
  outbox?: Readonly<{ track?: (id: string) => void }>; channels?: string[]; sync?: boolean; threadStatus?: string; failRead?: boolean;
} = {}) {
  const sent: [string, string, string, ...unknown[]][] = [];
  const views: FakeView[] = [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const listeners = new Set<() => void>();
  const windows = new Map<string, object>();
  const view = (compute: () => object) => {
    let snapshot = compute();
    const subs = new Set<() => void>();
    const result: FakeView = { snapshot: () => snapshot, subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
      refresh: async () => {}, dispose() { result.disposed = true; }, loadMore: async () => {}, retarget: async () => ({}),
      update() { snapshot = compute(); for (const fn of subs) fn(); } };
    views.push(result);
    return result;
  };
  const session = {
    viewer: ME,
    observe: (filters: readonly Filter[]) => view(() => ({ status: "ready", events: readEvents(events, filters) })),
    read: async (filters: readonly Filter[]) => {
      if (failRead) throw new Error("relay read refused");
      return readEvents(events, filters).filter((e) => !e.delivery || e.delivery === "accepted" || e.delivery === "seen");
    },
    artifacts: {
      ...(sync ? { sync: (filter: Filter) => view(() => ({ status: syncStatus, error: syncError, events: syncStatus === "live" ? readEvents(events, [{ ...filter, limit: 500 }]) : [] })) } : {}),
      follow: () => () => {},
    },
    thread(_channelId: string, messageId: string, options: { exact?: boolean } = {}) {
      return view(() => {
        if (threadStatus !== "ready") return { status: threadStatus, root: undefined, replies: [], error: "thread failed", canLoadMore: false, limited: false, targetStatus: threadStatus === "error" ? "error" : "loading" };
        if (options.exact) {
          const target = byId.get(messageId);
          return { status: "ready", root: undefined, replies: [], error: undefined, canLoadMore: false, limited: false, target, targetStatus: target ? "ready" : "unavailable" };
        }
        const root = byId.get(messageId);
        const replies = rows.filter((row) => row.threadRootId === messageId);
        return { status: "ready", root, replies, error: undefined, canLoadMore: false, limited: false };
      });
    },
    channels: {
      window: (channelId: string) => {
        if (!windows.has(channelId)) windows.set(channelId, { channelId, status: "ready", rows: rows.filter((row) => row.channelId === channelId && !row.threadRootId), hasMore: false, loadingOlder: false, error: undefined });
        return windows.get(channelId);
      },
      subscribeWindow: () => () => {},
      ensure: () => {},
      ensureList: () => {},
      list: () => listSnapshot,
      subscribeList: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); },
    },
    profiles: { snapshot: () => profiles, subscribe: () => () => {} },
    agentChoices: { snapshot: () => agentSnapshot, subscribe: () => () => {} },
    media: (url: string) => `http://buzz-media.localhost/media?url=${encodeURIComponent(url)}`,
    messages: { reply: (...args: [string, string, string, ...unknown[]]) => { sent.push(args); const replyId = id(0xfeed00 + sent.length); outbox?.track?.(replyId); return replyId; } },
    ...(outbox ? { outbox } : {}),
  };
  const listSnapshot = { status: "ready", channels: channels.map((channel) => ({ id: channel })) };
  const agentSnapshot = { identities };
  return { session, sent, views };
}

function fakeRelay(session: object, status = "ready") {
  const snapshot = status === "ready" ? { status, generation: 1, scope: SCOPE, origin: "https://community.example", session, viewer: ME }
    : { status, generation: 1, session };
  return { snapshot: () => snapshot, subscribe: () => () => {}, retry() {}, disconnect() {}, clearCache: async () => {} };
}

/** apply() with fakes of every service it injects; returns what it registered, by kind and id. */
function setup(session: object, { relayStatus = "ready", navigation = true, navigate = (_target: unknown): unknown => ({ status: "opened" }) }: {
  relayStatus?: string; navigation?: boolean; navigate?: (target: unknown) => unknown;
} = {}) {
  const registered: { messages: Record<string, Registered>; accessories: Record<string, Registered>; tools: Record<string, Registered>;
    panels: Record<string, Registered>; agentTools: Record<string, AgentTool>; instructions: Readonly<{ id: string }>[]; order: string[][] } =
    { messages: {}, accessories: {}, tools: {}, panels: {}, agentTools: {}, instructions: [], order: [] };
  const opened: unknown[] = [];
  const ctx = {
    react: React,
    relay: fakeRelay(session, relayStatus),
    conversation: {
      registerMessage: (value: Registered) => { registered.order.push(["message", value.id]); registered.messages[value.id] = value; },
      registerAccessory: (value: Registered) => { registered.order.push(["accessory", value.id]); registered.accessories[value.id] = value; },
      registerTool: (value: Registered) => { registered.order.push(["tool", value.id]); registered.tools[value.id] = value; },
    },
    panels: { register: (value: Registered) => { registered.order.push(["panel", value.id]); registered.panels[value.id] = value; } },
    agents: {
      addTool: (value: AgentTool) => { registered.order.push(["agent-tool", value.name]); registered.agentTools[value.name] = value; },
      addInstructions: (value: Readonly<{ id: string }>) => { registered.order.push(["instructions", value.id]); registered.instructions.push(value); },
    },
    ...(navigation ? { navigation: { open: async (target: unknown) => { opened.push(target); return navigate(target); } } } : {}),
  };
  plugin.apply(host(ctx));
  return { registered, opened, ctx };
}

async function settle(rounds = 6) {
  for (let i = 0; i < rounds; i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}
async function mount(element: ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  await settle();
  return {
    container,
    // Each stylesheet as its digest: the CSS text and its concatenation order are part of the behaviour.
    html: () => container.innerHTML.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => `<style sha256="${createHash("sha256").update(css).digest("hex").slice(0, 16)}"/>`),
    async click(predicate: (element: Element) => boolean) {
      const target = [...container.querySelectorAll("button, a, summary")].find(predicate);
      assert.ok(target, `click target in ${container.innerHTML.replace(/<style>[\s\S]*?<\/style>/g, "")}`);
      await act(async () => { target.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })); });
      await settle();
    },
    async unmount() { await act(async () => root.unmount()); container.remove(); },
  };
}
const byText = (text: string) => (element: Element) => present(element.textContent).trim() === text;
const withDate = (t: TestContext) => t.mock.timers.enable({ apis: ["Date"], now: NOW });

// ---------------------------------------------------------------------------------------------------------------
// The module's surface
test("plugin.js exports the same names, inject list and version", () => {
  assert.deepEqual(Object.keys(plugin).sort(), [
    "VERSION", "acceptedCodingAnswerId", "apply", "askFinalState", "askStateLabel", "askStateLines", "buildAnsweredContent",
    "buildArtifactUpdateTags", "captureEvidenceMetadata", "choiceAckText", "choiceContent", "choiceQuestionText", "choiceResponse",
    "codingAnswerFromEvent", "codingPlanContent", "codingToolCall", "inject", "isArtifactConflict", "isValidQuestionAnswer",
    "latestPromptSuggestions", "letteredChoice", "navigationFailure", "parseAgentPrompt", "parseArtifactRevision", "parseAskRound",
    "parseAskState", "parseChoice", "parseChoiceResponse", "parseCodingPlan", "parseOperatorRound", "parsePermissionRequest",
    "parsePromptSuggestions", "publishPromptArtifact", "readPermissionDecisionFeed", "readPromptArtifact", "registerCodingAgentTools",
    "resolvePermissionRevision", "resolvedOperatorUpdate", "selectArtifactHead", "suggestionFooter", "waitForOutboxDelivery",
  ]);
  assert.deepEqual(plugin.inject, ["react", "relay", "conversation", "agents", "panels", "navigation"]);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
  for (const [name, value] of Object.entries(plugin)) {
    if (!["VERSION", "inject"].includes(name)) assert.equal(typeof value, "function", name);
  }
});

test("apply announces the version first and registers every renderer, accessory, tool, panel and agent tool", () => {
  const store = new Map<string, string>();
  Object.assign(globalThis, { localStorage: { setItem: (key: string, value: string) => store.set(key, value), getItem: (key: string) => store.get(key) ?? null } });
  try {
    const { session } = fakeSession();
    const { registered } = setup(session);
    // the value the plugin stored: its version announcement, a JSON object
    const announced = JSON.parse(present(store.get("enrichlayer.plugin-version:enrichlayer.coding"))) as Readonly<Record<string, unknown>>;
    assert.deepEqual(Object.keys(announced), ["v", "semver", "at"]);
    assert.equal(announced.v, 3);
    assert.equal(announced.semver, plugin.VERSION);
    assert.deepEqual(registered.order, [
      ["agent-tool", "coding_update_plan"], ["agent-tool", "coding_ask_question"], ["instructions", "coding-thread"],
      ["message", "remote-coding-choice"], ["accessory", "native-agent-prompt"], ["message", "agent-prompt-suggestions"],
      ["message", "work-plan"], ["message", "choice-reply"], ["message", "operator-question"], ["message", "operator-round"],
      ["message", "question-round"], ["accessory", "thread-work-plan"], ["accessory", "blocking-operator-question"],
      ["accessory", "capture-reply"], ["panel", "decision-feed"], ["panel", "discussed-capture"], ["panel", "question-shortcut"],
      ["panel", "work-details"], ["tool", "next-prompt-suggestions"],
    ]);
    const describe = (value: object) => Object.fromEntries(Object.entries(value).map(([key, entry]) =>
      [key, typeof entry === "function" ? `function:${key === "component" ? "component" : entry.length}` : entry]));
    snap("registrations", {
      messages: Object.values(registered.messages).map(describe),
      accessories: Object.values(registered.accessories).map(describe),
      tools: Object.values(registered.tools).map(describe),
      panels: Object.values(registered.panels).map(describe),
      agentTools: Object.values(registered.agentTools).map(describe),
      instructions: registered.instructions,
    });
    assert.deepEqual(Object.values(registered.panels).map((panel) => [panel.id, panel.title, panel.keepOpen, panel.addressable]), [
      ["decision-feed", "Permission requests", undefined, undefined], ["discussed-capture", "Evidence", undefined, undefined],
      ["question-shortcut", "Pending questions", undefined, undefined], ["work-details", "Work panel", true, true],
    ]);
    assert.deepEqual(Object.values(registered.accessories).map((a) => [a.id, a.title, a.placement]), [
      ["native-agent-prompt", "Agent question", "message"], ["thread-work-plan", "Work plan", "composer"],
      ["blocking-operator-question", "Blocking Operator questions", "composer"], ["capture-reply", "Referenced capture", "message"],
    ]);
  } finally { Reflect.deleteProperty(globalThis, "localStorage"); }
});

test("apply without agents, panels or navigation still registers the conversation contributions", () => {
  const registered: string[] = [];
  const ctx = {
    react: React, relay: fakeRelay(fakeSession().session),
    conversation: { registerMessage: (v: Registered) => registered.push(v.id), registerAccessory: (v: Registered) => registered.push(v.id), registerTool: (v: Registered) => registered.push(v.id) },
  };
  plugin.apply(host(ctx));
  assert.equal(registered.length, 12);
  plugin.registerCodingAgentTools(undefined);
  plugin.registerCodingAgentTools({});
});

test("renderer, accessory and panel matchers", () => {
  const { registered } = setup(fakeSession().session);
  const m = registered.messages;
  const prompt = plugin.choiceContent({ id: "q-1", kind: "question", title: "Pick", multiple: false, allowOther: false, options: [{ id: "a", label: "One" }, { id: "b", label: "Two" }] });
  const plan = plugin.codingPlanContent([{ text: "Write tests", status: "done" }], { now: new Date(NOW) });
  const suggestions = "Done.\n\n```suggested-prompts\n" + JSON.stringify({ version: 1, suggestions: [{ label: "Ship", prompt: "Ship it" }] }) + "\n```";
  const round = "Round of questions\n<!-- enrichlayer.ask.round 2 -->";
  const opRound = "Two questions\nQ1. First\n\n<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify([{ d: uuid(1), title: "First?" }])) + " -->";
  const opQuestion = "Question 1 · Deploy now?\nmore";
  const opMarker = "Deploy?\n<!-- enrichlayer.operator.question.v1 " + uuid(9) + " -->";
  const cases = [
    { content: prompt }, { content: plan }, { content: suggestions }, { content: round }, { content: round, threadRootId: id(1) },
    { content: opRound }, { content: opQuestion, id: id(2) }, { content: opMarker, id: id(3) }, { content: opQuestion, id: "nothex" },
    { content: "!choose q-1 a", threadRootId: id(1) }, { content: "!choose q-1 a" }, { content: "hello" },
    { content: "shown", sourceContent: prompt },
  ];
  const table = cases.map((message) => Object.fromEntries(Object.values(m).map((r) => [r.id, r.matches({ id: id(99), ...message })])));
  snap("matchers.messages", table);
  const p = registered.panels;
  const targets = ["enrichlayer.coding:decision-feed", "enrichlayer.coding:question-shortcut", "enrichlayer.coding:work-details",
    "enrichlayer.coding:capture/" + id(5), "enrichlayer.coding:capture/xyz", "enrichlayer.coding:other", 42];
  snap("matchers.panels", targets.map((target) => Object.fromEntries(Object.values(p).map((panel) => [panel.id, panel.matches(target)]))));
});

// ---------------------------------------------------------------------------------------------------------------
// Pure helpers, table-driven
const LETTERED: ChoicePrompt = { id: "q-1", kind: "question", title: "Which database?", multiple: false, allowOther: true,
  options: [{ id: "a", label: "Postgres", recommended: true }, { id: "b", label: "SQLite" }] };
const NUMBERED: ChoicePrompt = { id: "perm-1", kind: "permission", title: "Allow running npm test?", multiple: false, allowOther: false,
  options: [{ id: "allow", label: "Allow" }, { id: "deny", label: "Deny" }] };
const MULTIPLE: ChoicePrompt = { id: "plan-1", kind: "plan", title: "Which steps?", multiple: true, allowOther: true,
  options: [{ id: "lint", label: "Lint" }, { id: "test", label: "Test" }, { id: "ship", label: "Ship" }] };

test("navigationFailure", () => {
  assert.equal(plugin.navigationFailure("unavailable", "x"), "That conversation is not available in this community.");
  for (const reason of ["not-found", undefined, "", "cancelled"]) assert.equal(plugin.navigationFailure(reason, "fallback"), "fallback");
});

test("choiceContent and parseChoice round trip; invalid prompts are refused", () => {
  for (const [name, prompt] of [["lettered", LETTERED], ["numbered", NUMBERED], ["multiple", MULTIPLE]] satisfies [string, ChoicePrompt][]) {
    const content = plugin.choiceContent(prompt);
    snap(`choiceContent.${name}`, content);
    const parsed = present(plugin.parseChoice(content));
    const { body, ...rest } = parsed;
    assert.deepEqual(rest, prompt);
    assert.equal(body, content.slice(0, content.lastIndexOf("\n\n<!--")));
    snap(`choiceQuestionText.${name}`, String(plugin.choiceQuestionText(parsed)));
  }
  const withContext = plugin.parseChoice("Some context about the change.\n\n" + plugin.choiceContent(LETTERED));
  assert.equal(plugin.choiceQuestionText(withContext), "Some context about the change.");
  const bad = [
    { ...LETTERED, id: "-bad" }, { ...LETTERED, title: " " }, { ...LETTERED, kind: "poll" }, { ...LETTERED, options: [] },
    { ...LETTERED, options: [{ id: "a", label: "x" }, { id: "a", label: "y" }] }, { ...LETTERED, multiple: "no" },
    { ...LETTERED, options: [{ id: "A", label: "x" }] }, { ...MULTIPLE, options: [{ id: "lint", label: "Lint" }] },
    { ...LETTERED, options: [{ id: "a", label: "x".repeat(81) }] },
  ];
  for (const prompt of bad) assert.throws(() => plugin.choiceContent(untyped(prompt)), /Invalid coding choice prompt/);
  for (const content of [null, 42, "", "no marker", "x\n<!-- enrichlayer.choice.v1 %zz -->",
    "no command\n\n<!-- enrichlayer.choice.v1 " + encodeURIComponent(JSON.stringify(LETTERED)) + " -->"]) {
    assert.equal(plugin.parseChoice(content), null, String(content));
  }
});

test("letteredChoice, choiceQuestionText edge cases", () => {
  const table = [[LETTERED, true], [NUMBERED, false], [{ options: [] }, false], [null, false], [{ options: [{ id: "i" }] }, false],
    [{ options: [{ id: "h" }, { id: "a" }] }, true]];
  for (const [prompt, expected] of table) assert.equal(plugin.letteredChoice(untyped(prompt)), expected, JSON.stringify(prompt));
  assert.equal(plugin.choiceQuestionText(null), null);
  assert.equal(plugin.choiceQuestionText(untyped({ body: 5, title: "x", options: [] })), null);
  assert.equal(plugin.choiceQuestionText({ id: "q", body: "Title\n\nLong ".repeat(1) + "x".repeat(4001), title: "Title", options: [] }), null);
});

test("parseAskState, askStateLabel, askStateLines, askFinalState", () => {
  const Q = id(0x51);
  const cases = [
    "Answered: Postgres\n<!-- enrichlayer.ask.state " + Q + " answered -->",
    "Passed on to the session\n<!-- enrichlayer.ask.state " + Q + " passed-on -->",
    "<!-- enrichlayer.ask.state " + Q + " blocked -->",
    "Closed here\n<!-- enrichlayer.ask.closed " + Q + " -->",
    "Done\n<!-- enrichlayer.ask.state " + Q + " done -->\n<!-- enrichlayer.ask.closed " + Q + " -->",
    "x\n<!-- enrichlayer.ask.state " + Q + " unknown -->",
    "x\n<!-- enrichlayer.ask.state " + Q + " done -->\n<!-- enrichlayer.ask.state " + Q + " answered -->",
    "x\n<!-- enrichlayer.ask.state " + id(1) + " done -->\n<!-- enrichlayer.ask.closed " + Q + " -->",
    "x\n<!-- enrichlayer.ask.closed " + Q + " extra -->",
    "plain", 5,
  ];
  snap("parseAskState", cases.map((content) => plugin.parseAskState(content)));
  assert.deepEqual(untyped<string[]>(["answered", "withdrawn", "expired", "closed", "passed-on", "not-passed-on", "done", "blocked", "open", undefined]).map(plugin.askStateLabel),
    ["Answered", "Withdrawn", "Expired", "Closed", "Passed on", "Not passed on", "Done", "Blocked", "Needs an answer", "Needs an answer"]);
  const entries = untyped<Parameters<typeof plugin.askStateLines>[2]>([
    { id: id(3), author: AGENT, content: cases[1], at: 30 },
    { id: id(2), author: AGENT, content: cases[0], at: 20 },
    { id: id(4), author: OTHER, content: cases[0], at: 10 },
    { id: Q, author: AGENT, content: cases[0], at: 5 },
    null,
    { id: id(5), author: AGENT, content: cases[3], at: 20 },
  ]);
  const lines = plugin.askStateLines(Q, AGENT, entries);
  snap("askStateLines", lines);
  assert.equal(present(plugin.askFinalState(lines)).id, id(2));
  assert.equal(plugin.askFinalState(lines.filter((line) => !line.final)), null);
  assert.deepEqual(plugin.askStateLines("bad", AGENT, entries), []);
  assert.deepEqual(plugin.askStateLines(Q, "", entries), []);
  assert.deepEqual(plugin.askStateLines(Q, AGENT, undefined), []);
});

test("parseAskRound, choiceAckText, choiceResponse, parseChoiceResponse", (t) => {
  withDate(t);
  assert.deepEqual(plugin.parseAskRound("Three questions\n\n<!-- enrichlayer.ask.round 3 -->"), { total: 3, text: "Three questions" });
  for (const content of ["x\n<!-- enrichlayer.ask.round 0 -->", "x\n<!-- enrichlayer.ask.round 100 -->", null, "x"]) assert.equal(plugin.parseAskRound(content), null);
  const sentAt = NOW - 30_000;
  assert.deepEqual([
    plugin.choiceAckText(sentAt, NOW), plugin.choiceAckText(sentAt, NOW, "queued"),
    plugin.choiceAckText(sentAt, sentAt + 60_000), plugin.choiceAckText(sentAt, sentAt + 61_000, "queued"),
  ], [
    "Sent 11:59. Waiting for the asking session to pick it up", "Queued 11:59. Waiting for the asking session to pick it up",
    "No reply from the asking session after 1 minute. Your answer stays in this thread.",
    "Still queued after 1 minute. The answer is not confirmed in this thread yet.",
  ]);
  const responses = [
    [LETTERED, ["a"], ""], [LETTERED, ["other"], " my own "], [MULTIPLE, ["lint", "test", "lint"], ""], [MULTIPLE, ["ship", "other"], "and docs"],
  ] satisfies [ChoicePrompt, string[], string][];
  assert.deepEqual(responses.map(([p, s, o]) => plugin.choiceResponse(p, s, o)),
    ["!choose q-1 a", "!choose q-1 other:my own", "!choose plan-1 lint,test", "!choose plan-1 ship,other:and docs"]);
  const errors = [
    [LETTERED, [], "", /Choose at least one option/], [LETTERED, ["a", "b"], "", /Choose one option/],
    [LETTERED, ["other"], "  ", /Write an answer for Other/], [LETTERED, ["other"], "x".repeat(4001), /too long/],
    [LETTERED, ["z"], "", /Unknown choice option/], [NUMBERED, ["other"], "x", /Unknown choice option/],
  ] satisfies [ChoicePrompt, string[], string, RegExp][];
  for (const [p, s, o, message] of errors) assert.throws(() => plugin.choiceResponse(p, s, o), message);
  assert.deepEqual(plugin.parseChoiceResponse("  !choose q-1 a,b  "), { promptId: "q-1", answer: "a,b" });
  assert.deepEqual(plugin.parseChoiceResponse("!choose q-1 other:multi\nline"), { promptId: "q-1", answer: "other:multi\nline" });
  for (const content of ["!choose", "!choose -x a", "choose q a", 7, "!choose q " + "x".repeat(4201)]) assert.equal(plugin.parseChoiceResponse(content), null);
});

test("parsePromptSuggestions, latestPromptSuggestions, suggestionFooter", () => {
  const fence = (value: unknown) => "Body text\n\n```suggested-prompts\n" + JSON.stringify(value) + "\n```";
  const ok = fence({ version: 1, suggestions: [{ label: " Ship ", prompt: " Ship it " }, { label: "Docs", prompt: "Write\tthe docs\nplease" }] });
  assert.deepEqual(plugin.parsePromptSuggestions(ok), { body: "Body text", suggestions: [{ label: "Ship", prompt: "Ship it" }, { label: "Docs", prompt: "Write\tthe docs\nplease" }] });
  const refused = [
    { version: 2, suggestions: [] }, { version: 1, suggestions: [{ label: "a", prompt: "b" }, { label: "c", prompt: "d" }, { label: "e", prompt: "f" }, { label: "g", prompt: "h" }] },
    { version: 1, suggestions: [{ label: "@agent", prompt: "x" }] }, { version: 1, suggestions: [{ label: "x", prompt: "ask a@b" }] },
    { version: 1, suggestions: [{ label: "x​", prompt: "y" }] }, { version: 1, suggestions: [{ label: "x", prompt: "Same" }, { label: "y", prompt: " same" }] },
    { version: 1, suggestions: [{ label: "x".repeat(65), prompt: "y" }] }, { version: 1, suggestions: [{ label: "x", prompt: "```" }] },
    { version: 1, suggestions: [null] }, { version: 1, suggestions: [{ label: "x\u0085", prompt: "y" }] },
  ];
  const table = refused.map((value) => plugin.parsePromptSuggestions(fence(value)));
  assert.deepEqual(table.map((value, i) => [i, value === null ? null : value.suggestions.length]),
    refused.map((_, i) => [i, i === 3 ? 1 : null]));
  assert.equal(plugin.parsePromptSuggestions("no fence"), null);
  assert.equal(plugin.parsePromptSuggestions("```suggested-prompts\nnot json\n```"), null);
  const known = (pubkey: string | undefined) => pubkey === AGENT;
  const messages = [
    { id: id(1), createdAt: 1, authorId: AGENT, content: ok },
    { id: id(2), createdAt: 2, authorId: AGENT, content: ok, author: "Builder" },
  ];
  assert.deepEqual(plugin.latestPromptSuggestions(messages, known), { messageId: id(2), authorId: AGENT, author: "Builder", suggestions: present(plugin.parsePromptSuggestions(ok)).suggestions });
  assert.equal(plugin.latestPromptSuggestions([...messages, { id: id(3), createdAt: 3, authorId: ME, content: "hi" }], known), null);
  assert.equal(plugin.latestPromptSuggestions([{ ...messages[1], pending: true }], known), null);
  assert.equal(plugin.latestPromptSuggestions([{ ...messages[1], delivery: "sending" }], known), null);
  assert.equal(present(plugin.latestPromptSuggestions([{ ...messages[1], authorId: undefined, pubkey: AGENT }], known)).authorId, AGENT);
  assert.equal(plugin.latestPromptSuggestions([], known), null);
  assert.equal(plugin.suggestionFooter(ok, true), "Body text");
  assert.equal(plugin.suggestionFooter(ok, false), ok);
  assert.equal(plugin.suggestionFooter("plain", true), "plain");
});

test("parseCodingPlan and codingPlanContent: states, details, stamps and refusals", () => {
  const now = new Date(NOW);
  const items = [
    { text: "Write the migration", status: "done", criterion: "Migration applies cleanly", results: [{ title: "MR 12", url: "https://git.example/mr/12", note: "merged" }] },
    { text: "Run CI", status: "in_progress", waits: [{ what: "CI pipeline", until: "2026-12-05T13:00:00Z", note: "slow runner" }], issue: "DEV-12" },
    { text: "Deploy", status: "blocked", blocker: { what: "Release freeze", note: "until Monday", issue: "OPS-7" } },
    { text: "Write docs", status: "skipped", detail: "Covered by the README" },
    { text: "Announce", status: "pending", questionEvent: id(7), evidence: [{ messageId: id(8), kind: "image", url: "https://media.example/a.png", label: "Screenshot" }] },
  ];
  const content = plugin.codingPlanContent(items, { now });
  snap("codingPlanContent", content);
  const parsed = present(plugin.parseCodingPlan(content));
  snap("parseCodingPlan", parsed);
  const later = plugin.codingPlanContent(items, { previous: parsed, now: new Date(NOW + 3_600_000) });
  assert.equal(later, content, "blocker and wait start times stay while they stay on the step");
  const moved = plugin.codingPlanContent([{ ...items[2], blocker: { what: "Another freeze" } }], { previous: parsed, now: new Date(NOW + 60_000) });
  assert.equal(present(present(plugin.parseCodingPlan(moved))[0].blocker).since, new Date(NOW + 60_000).toISOString());
  assert.equal(plugin.codingPlanContent([{ text: "Only", status: "pending" }], { now }), "**Work plan**\n\n- [ ] Only\n\n<!-- enrichlayer.work-plan.v1 -->");
  const refusals: [unknown, RegExp][] = [
    [[], /Give one to 32 single-line tasks/], [[{ text: "x", status: "later" }], /Give one to 32/], [[{ text: " x", status: "done" }], /Give one to 32/],
    [[{ text: "x", status: "done", blocker: { what: "y" } }], /Only a blocked step names a blocker/],
    [[{ text: "x", status: "done", waits: [{ what: "y" }] }], /A finished or skipped step has nothing to wait on/],
    [[{ text: "x", status: "pending", issue: "dev-1" }], /Name an issue by its key/],
    [[{ text: "x", status: "pending", waits: [{ what: "y", until: "2026-02-30T10:00Z" }] }], /Give a wait's until/],
    [[{ text: "x", status: "pending", results: [{ title: "y", url: "http://x.example" }] }], /https URL/],
    [[{ text: "x", status: "pending", evidence: [{ messageId: "x", kind: "image", url: "u" }] }], /Evidence needs/],
    [[{ text: "x", status: "pending", questionEvent: "abc" }], /questionEvent|coding_ask_question/],
    [[{ text: "x", status: "pending", criterion: "a\nb" }], /completion criterion/],
    [[{ text: "**Blocked** — x", status: "pending" }], /Give one to 32/],
    [Array.from({ length: 33 }, (_, i) => ({ text: "t" + i, status: "pending" })), /Give one to 32/],
    ["nope", /Give one to 32/],
  ];
  for (const [input, message] of refusals) assert.throws(() => plugin.codingPlanContent(untyped(input), { now }), message, JSON.stringify(input).slice(0, 80));
  const legacy = "**Work plan**\n\n- [ ] **Blocked** — **In progress** — Old step\n- [x] Done step\n\n<!-- enrichlayer.work-plan.v1 -->";
  assert.deepEqual(plugin.parseCodingPlan(legacy), [{ text: "Old step", status: "blocked" }, { text: "Done step", status: "done" }]);
  const renamed = content.replace("Deploy", "Deploy now");
  snap("parseCodingPlan.renamed", plugin.parseCodingPlan(renamed));
  for (const text of [null, "plain", "**Work plan**\n\n* x\n\n<!-- enrichlayer.work-plan.v1 -->",
    content.replace("%22text%22", "%22txt%22").replace(" -->\n\n<!-- enrichlayer.work-plan.v1", " --\n\n<!-- enrichlayer.work-plan.v1")]) {
    assert.equal(plugin.parseCodingPlan(text), null);
  }
});

test("captureEvidenceMetadata: by URL, digest and unique name; ambiguity refused", () => {
  const sha = (c: string) => c.repeat(64);
  const raw = { data: {
    captured: [
      { viewport: "desktop-1440", component: "Home", state: "empty", r2Url: "https://media.example/media/" + sha("1") + ".png", sha256: sha("1") },
      { viewport: "mobile", title: "Checkout", relativePath: "shots/mobile/checkout.png" },
      { viewport: "tablet", title: "One", relativePath: "a/same.png" }, { viewport: "tablet", title: "Two", relativePath: "b/same.png" },
      { viewport: "ios-simulator", routePath: "/settings", localPath: "/tmp/settings.png", comparison: "before-after" },
    ],
    composites: [{ compositeKind: "responsive-overview", title: "Overview", r2Url: "https://media.example/overview.png" },
      { compositeKind: "workflow-storyboard", r2Url: "https://media.example/story.png", whatToWatch: "The flow" }],
    motion: [{ viewport: "desktop", title: "Walkthrough", gifPath: "motion/walk.gif", videoR2Url: "https://media.example/media/" + sha("2") + ".webm", sha256: sha("2") }],
  } };
  const attachments = [
    { url: "https://media.example/media/" + sha("1") + ".png", name: "home.png" },
    { url: "https://cdn.example/checkout.png", name: "checkout.png" },
    { url: "https://cdn.example/same.png", name: "same.png" },
    { url: "https://cdn.example/settings.png" },
    { url: "https://media.example/overview.png" }, { url: "https://media.example/story.png" },
    { url: "https://cdn.example/walk.gif", name: "walk.gif" }, { url: "https://media.example/media/" + sha("2") + ".webm" },
    { url: "https://cdn.example/unknown.png", name: "unknown.png" }, { url: 5 }, null,
  ];
  snap("captureEvidenceMetadata.raw", [...plugin.captureEvidenceMetadata(raw, attachments)]);
  const hosted = { captureRef: "run-1", shots: [{ viewport: "Desktop", title: "Hosted", imageUrl: "https://review.example/assets/" + sha("3") + ".png" }],
    motion: [{ title: "Hosted walk", gifUrl: "https://review.example/walk.gif" }] };
  snap("captureEvidenceMetadata.hosted", [...plugin.captureEvidenceMetadata(hosted, [{ url: "https://media.example/media/" + sha("3") + ".png" }, { url: "https://review.example/walk.gif" }])]);
  assert.equal(plugin.captureEvidenceMetadata(null, attachments).size, 0);
  assert.equal(plugin.captureEvidenceMetadata(raw, "x").size, 0);
  assert.equal(plugin.captureEvidenceMetadata({ data: {} }, attachments).size, 0);
});

// ---------------------------------------------------------------------------------------------------------------
// The shared-question protocol (the former shared/questions block)
const PROMPT_OPEN = { version: 1, kind: "question", state: "open", questions: [
  { id: "db", header: "Database", question: "Which database should the service use?", options: [{ label: "Postgres", description: "Managed, already in use." }, { label: "SQLite", preview: "file: ./data.db" }] }] };
const PROMPT_TWO = { version: 1, kind: "question", state: "open", questions: [
  PROMPT_OPEN.questions[0],
  { id: "region", header: "Region", question: "Which regions?", multiSelect: true, allowOther: false, options: [{ label: "EU" }, { label: "US", recommended: true }] }] };
const PERMISSION = { version: 1, ownerPubkey: ME, agentPubkey: AGENT, cwd: "/work/repo", command: "npm test", toolCall: { tool: "bash", input: { command: "npm test" } } };
const PROMPT_PERMISSION = { version: 1, kind: "question", state: "open", permission: PERMISSION, questions: [
  { id: "permission", header: "Permission", question: "Allow the agent to run npm test?", multiSelect: false, allowOther: false, options: [{ label: "Allow once" }, { label: "Deny" }] }] };
const ROUND = id(0x700);
const PROMPT_OPERATOR = { version: 1, kind: "question", state: "open", operator: { blocking: true, round: ROUND }, questions: [
  { id: "deploy", header: "Deploy", question: "Should we deploy the release today?", multiSelect: false, allowOther: true,
    options: [{ label: "A. Yes, today" }, { label: "B. Wait until Monday (recommended)" }] }] };

test("parseAgentPrompt, buildAnsweredContent, isValidQuestionAnswer, parsePermissionRequest", () => {
  const parsed = present(plugin.parseAgentPrompt(JSON.stringify(PROMPT_TWO), AGENT));
  snap("parseAgentPrompt.two", { ...parsed, raw: undefined });
  const answered = plugin.buildAnsweredContent(parsed, { db: ["Postgres"], region: ["EU", "US"] }, ME);
  assert.deepEqual(present(plugin.parseAgentPrompt(answered, ME)).answer, { db: ["Postgres"], region: ["EU", "US"] });
  assert.equal(plugin.parseAgentPrompt(answered, AGENT), null, "answeredBy must sign");
  assert.throws(() => plugin.buildAnsweredContent(parsed, { db: ["Postgres"] }, ME), /Answer every question before submitting\./);
  assert.throws(() => plugin.buildAnsweredContent(parsed, { db: ["Postgres"], region: ["Mars"] }, ME), /\(Region\)/);
  assert.throws(() => plugin.buildAnsweredContent(parsed, {}, "me"), /connected Buzz identity/);
  const question = parsed.questions[0];
  assert.deepEqual([[["Postgres"]], [["My own"]], [["Postgres", "SQLite"]], [[]], [["x".repeat(2001)]], ["x"]].map(([c]) => plugin.isValidQuestionAnswer(question, c)),
    [true, true, false, false, false, false]);
  assert.equal(present(plugin.parseAgentPrompt(JSON.stringify(PROMPT_PERMISSION), AGENT)).questions.length, 1);
  assert.equal(plugin.parseAgentPrompt(JSON.stringify(PROMPT_PERMISSION), ME), null, "the agent signs an open permission");
  for (const bad of ["{", JSON.stringify({ ...PROMPT_OPEN, version: 2 }), JSON.stringify({ ...PROMPT_OPEN, questions: [] }),
    JSON.stringify({ ...PROMPT_OPEN, questions: [PROMPT_OPEN.questions[0], PROMPT_OPEN.questions[0]] })]) {
    assert.equal(plugin.parseAgentPrompt(bad, AGENT), null);
  }
  assert.equal(plugin.parsePermissionRequest(PERMISSION), PERMISSION);
  for (const bad of [null, { ...PERMISSION, version: 2 }, { ...PERMISSION, cwd: "a\nb" }, { ...PERMISSION, command: 5 }, { ...PERMISSION, toolCall: [] }]) {
    assert.equal(plugin.parsePermissionRequest(bad), null);
  }
});

test("artifact revisions: parse, head, update tags, permission and operator resolution", () => {
  const D = uuid(1);
  const create = artifact({ id: id(0x10), d: D, root: id(0x1), content: PROMPT_PERMISSION, at: T0 });
  const answer = artifact({ id: id(0x11), pubkey: ME, d: D, op: "update", prev: create.id, root: id(0x1), at: T0 + 5,
    content: plugin.buildAnsweredContent(present(plugin.parseAgentPrompt(create.content, AGENT)), { permission: ["Allow once"] }, ME) });
  const stray = artifact({ id: id(0x12), pubkey: OTHER, d: D, op: "update", prev: answer.id, root: id(0x1), at: T0 + 9,
    content: JSON.stringify({ ...PROMPT_PERMISSION, state: "cancelled" }) });
  const revisions = [create, answer, stray].map(plugin.parseArtifactRevision).map(present);
  snap("parseArtifactRevision", revisions[0]);
  assert.equal(present(plugin.selectArtifactHead(revisions, D)).id, stray.id);
  assert.equal(present(plugin.resolvePermissionRevision(revisions[2], revisions)).id, answer.id, "only the owner's answer or the agent's cancel counts");
  assert.equal(present(plugin.resolvePermissionRevision(revisions[0], revisions)).id, create.id);
  snap("buildArtifactUpdateTags", plugin.buildArtifactUpdateTags({ ...revisions[1], tags: [...answer.tags, ["client-id", "x"], ["extra", "1", "2"]] }));
  for (const bad of [{ ...create, kind: 1 }, { ...create, id: "x" }, { ...create, tags: [...create.tags, ["d", D]] },
    { ...create, tags: create.tags.map((t) => t[0] === "op" ? ["op", "update"] : t) }, { ...create, tags: create.tags.map((t) => t[0] === "d" ? ["d", "00000000-0000-0000-0000-000000000000"] : t) }]) {
    assert.equal(plugin.parseArtifactRevision(bad), null);
  }
  assert.equal(plugin.isArtifactConflict(new Error("conflict: stale")), true);
  assert.equal(plugin.isArtifactConflict(new Error("blocked: conflict: x")), true);
  assert.equal(plugin.isArtifactConflict("conflict:"), false);
  // Operator answers: typed and terminal sources, expiry.
  const OD = uuid(2);
  const opCreate = present(plugin.parseArtifactRevision(artifact({ id: id(0x20), d: OD, root: id(0x2), content: PROMPT_OPERATOR })));
  const original = plugin.parseAgentPrompt(opCreate.content, AGENT);
  const update = (content: unknown, pubkey = AGENT, extra = {}) => plugin.parseArtifactRevision(artifact({ id: id(0x21), pubkey, d: OD, op: "update", prev: opCreate.id, root: id(0x2), content, ...extra }));
  const terminal = JSON.stringify({ ...PROMPT_OPERATOR, state: "answered", answer: { deploy: ["A. Yes, today"] }, answeredBy: AGENT, source: "terminal" });
  const typed = JSON.stringify({ ...PROMPT_OPERATOR, state: "answered", answer: { deploy: ["A. Yes, today"] }, answeredBy: AGENT, source: "typed", typedReply: { id: id(9), pubkey: ME } });
  const expired = JSON.stringify({ ...PROMPT_OPERATOR, state: "cancelled", closure: "expired" });
  assert.equal(present(plugin.resolvedOperatorUpdate(original, opCreate, update(terminal))).state, "answered");
  assert.equal(present(plugin.resolvedOperatorUpdate(original, opCreate, update(typed))).raw.source, "typed");
  assert.equal(present(plugin.resolvedOperatorUpdate(original, opCreate, update(expired))).state, "cancelled");
  assert.equal(plugin.resolvedOperatorUpdate(original, opCreate, update(expired, ME)), null);
  assert.equal(plugin.resolvedOperatorUpdate(original, opCreate, update(JSON.stringify({ ...PROMPT_OPERATOR, state: "answered", answer: { deploy: ["A. Yes, today"] }, answeredBy: AGENT, source: "typed" }))), null);
  assert.equal(plugin.resolvedOperatorUpdate(null, opCreate, update(terminal)), null);
  const opRound = "Q\n<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify([{ d: OD, title: "Deploy?", subject: "Deploy" }])) + " -->";
  assert.deepEqual(plugin.parseOperatorRound(opRound), [{ d: OD, title: "Deploy?", subject: "Deploy" }]);
  for (const bad of ["x", null, "Q\n<!-- enrichlayer.operator.round.v1 " + encodeURIComponent("[]") + " -->"]) assert.equal(plugin.parseOperatorRound(bad), null);
});

test("readPromptArtifact and publishPromptArtifact over a session and its outbox", async () => {
  const D = uuid(3);
  const ANCHOR = id(0x30);
  const create = artifact({ id: id(0x31), d: D, root: ANCHOR, content: PROMPT_OPEN });
  const { session } = fakeSession({ events: [create] });
  const read = await plugin.readPromptArtifact(hostPart(session), CH, ANCHOR);
  assert.equal(present(read.head).id, create.id);
  assert.equal(read.revisions.length, 1);
  assert.equal(read.subscribeProgress, undefined);
  assert.deepEqual(await plugin.readPromptArtifact(hostPart(session), CH, id(0x99)), { head: null, revisions: [] });
  const { session: twice } = fakeSession({ events: [create, artifact({ id: id(0x32), d: uuid(4), root: ANCHOR, content: PROMPT_OPEN })] });
  await assert.rejects(plugin.readPromptArtifact(hostPart(twice), CH, ANCHOR), /ambiguous prompt artifacts/);
  // The outbox: send, observe and accept.
  const items: OutboxItem[] = [];
  const subs = new Set<() => void>();
  const outbox = {
    supports: (kind: number) => kind === 45010,
    send(input: OutboxInput) { const eventId = id(0x40 + items.length); items.push({ event: { id: eventId, ...input }, delivery: "sending" }); queueMicrotask(() => { items[items.length - 1] = { ...present(items.at(-1)), delivery: "accepted" }; for (const fn of subs) fn(); }); return eventId; },
    snapshot: () => items,
    subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: () => () => {},
  };
  const published = await plugin.publishPromptArtifact(hostPart({ ...session, outbox }), plugin.parseArtifactRevision(create), "{}", 1000);
  assert.equal(published, id(0x40));
  snap("publishPromptArtifact.sent", items.map((item) => item.event));
  await assert.rejects(plugin.publishPromptArtifact(hostPart({ ...session, outbox: { ...outbox, supports: () => false } }), read.head, "{}"), /does not accept shared prompt artifacts/);
  await assert.rejects(plugin.publishPromptArtifact(hostPart({ ...session, viewer: undefined, outbox }), read.head, "{}"), /connected Buzz identity/);
  const refusing = { ...outbox, send() { items.push({ event: { id: id(0x50) }, delivery: "failed", refused: true, error: "relay said no" }); queueMicrotask(() => { for (const fn of subs) fn(); }); return id(0x50); } };
  await assert.rejects(plugin.waitForOutboxDelivery(hostPart(refusing), () => refusing.send()), (error: { message?: unknown; delivery?: unknown }) => error.message === "relay said no" && error.delivery === "failed");
  await assert.rejects(plugin.waitForOutboxDelivery(hostPart({ ...outbox, send: () => id(0x51) }), () => id(0x51), 20), /Timed out while saving the shared answer/);
});

test("readPermissionDecisionFeed lists the viewer's open permission requests", async (t) => {
  withDate(t);
  const D = uuid(5);
  const ANCHOR = id(0x60);
  const THREAD = id(0x61);
  const anchor = note({ id: ANCHOR, root: THREAD, parent: THREAD, content: "Permission needed" });
  const create = artifact({ id: id(0x62), d: D, root: ANCHOR, content: PROMPT_PERMISSION, title: "Run npm test" });
  const { session } = fakeSession({ events: [anchor, create] });
  snap("readPermissionDecisionFeed.open", await plugin.readPermissionDecisionFeed(hostPart(session), [CH, CH]));
  assert.deepEqual(await plugin.readPermissionDecisionFeed(hostPart(session), []), { status: "ready", items: [], limited: false });
  await assert.rejects(plugin.readPermissionDecisionFeed(hostPart({ ...session, viewer: undefined }), [CH]), /connected identity/);
  const answered = artifact({ id: id(0x63), pubkey: ME, d: D, op: "update", prev: create.id, root: ANCHOR, at: T0 + 1,
    content: plugin.buildAnsweredContent(present(plugin.parseAgentPrompt(create.content, AGENT)), { permission: ["Deny"] }, ME) });
  const { session: done } = fakeSession({ events: [anchor, create, answered] });
  assert.deepEqual(await plugin.readPermissionDecisionFeed(hostPart(done), [CH]), { status: "ready", items: [], limited: false });
  const { session: agentsOnly } = fakeSession({ events: [{ ...anchor, tags: [...anchor.tags, ["audience", "agents"]] }, create] });
  assert.deepEqual((await plugin.readPermissionDecisionFeed(hostPart(agentsOnly), [CH])).items, []);
});

test("codingAnswerFromEvent and acceptedCodingAnswerId", () => {
  const THREAD = id(0x80);
  const prompt: ChoicePrompt = { id: uuid(8), kind: "question", title: "Pick one", multiple: false, allowOther: true, options: [{ id: "option1", label: "Red" }, { id: "option2", label: "Blue" }] };
  const anchor = note({ id: id(0x81), parent: THREAD, content: plugin.choiceContent(prompt), extra: [["d", "coding-question:k"]] });
  const reply = (n: number, content: string, extra: { pubkey?: string; at?: number; channel?: string } = {}) => note({ id: id(n), pubkey: ME, at: T0 + 10, parent: anchor.id, root: THREAD, content, ...extra });
  const table = [
    reply(0x82, `!choose ${prompt.id} option2`), reply(0x83, `!choose ${prompt.id} other: something else `),
    reply(0x84, `!choose ${prompt.id} option9`), reply(0x85, "!choose other-id option1"),
    reply(0x86, `!choose ${prompt.id} option1`, { pubkey: AGENT }), reply(0x87, `!choose ${prompt.id} option1`, { at: T0 - 10 }),
    reply(0x88, `!choose ${prompt.id} option1`, { channel: "other-channel" }),
  ];
  snap("codingAnswerFromEvent", table.map((event) => plugin.codingAnswerFromEvent(event, anchor, plugin.parseChoice(anchor.content))));
  assert.equal(plugin.codingAnswerFromEvent(table[0], null, prompt), null);
  const receipt = artifact({ id: id(0x89), d: prompt.id, root: anchor.id, type: "enrichlayer.coding_answer", title: "Coding answer",
    content: { version: 1, answerEvent: table[0].id } });
  assert.equal(plugin.acceptedCodingAnswerId(receipt, anchor), table[0].id);
  assert.equal(plugin.acceptedCodingAnswerId({ ...receipt, pubkey: ME }, anchor), null);
  assert.equal(plugin.acceptedCodingAnswerId({ ...receipt, content: "{" }, anchor), null);
  assert.equal(plugin.acceptedCodingAnswerId(receipt, null), null);
});

// ---------------------------------------------------------------------------------------------------------------
// Agent tools against a fake agent client
function fakeClient({ events = [], signal, effectiveEdit = true, failPublish }: { events?: Event[]; signal?: AbortSignal; effectiveEdit?: boolean; failPublish?: unknown } = {}) {
  let clock = T0 + 100;
  let counter = 0x9000;
  const published: Event[] = [];
  const client = {
    pubkey: AGENT, key: "member-key",
    ...(signal ? { signal } : {}),
    query: async (filters: readonly Filter[]) => readEvents(events, filters),
    publish: async (template: OutboxInput) => {
      if (failPublish) throw failPublish;
      const event = { ...template, id: id(++counter), pubkey: AGENT, created_at: ++clock, sig: SIG };
      events.push(event);
      published.push(event);
      return event;
    },
    ...(effectiveEdit ? { effectiveEdit: async (original: string): Promise<Event | undefined> => {
      const edits = events.filter((e) => e.kind === 40003 && e.tags.some((t) => t[0] === "e" && t[1] === original));
      return edits.sort((a, b) => b.created_at - a.created_at)[0] ?? events.find((e) => e.id === original);
    } } : {}),
  };
  return { client, events, published };
}
const THREAD_CONTEXT = { channel: CH, root: id(0xa0) };
/** An outbox that signs as `pubkey`, adds the event to `events` (what the session reads) and accepts it. */
function acceptingOutbox(events: Event[], pubkey: string) {
  const items: OutboxItem[] = [];
  const subs = new Set<() => void>();
  let counter = 0xe000;
  return {
    items,
    supports: () => true,
    send(input: OutboxInput) {
      const event = { ...input, id: id(++counter), pubkey, created_at: T0 + 500 + counter - 0xe000, sig: SIG };
      items.push({ event, delivery: "sending" });
      setTimeout(() => {
        events.push(event);
        items[items.findIndex((item) => item.event === event)] = { event, delivery: "accepted" };
        for (const fn of subs) fn();
      }, 0);
      return event.id;
    },
    /** A message the session sent through this outbox (messages.reply): accepted on the next turn. */
    track(eventId: string) {
      const event = { id: eventId };
      items.push({ event, delivery: "sending" });
      setTimeout(() => {
        items[items.findIndex((item) => item.event === event)] = { event, delivery: "accepted" };
        for (const fn of subs) fn();
      }, 0);
    },
    snapshot: () => items,
    subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: () => () => {},
  };
}
const toolsOf = () => {
  const tools: Record<string, AgentTool> = {};
  plugin.registerCodingAgentTools(hostPart({ addTool: (tool: AgentTool) => { tools[tool.name] = tool; }, addInstructions: () => {} }));
  return tools;
};

test("coding_update_plan: create, read, update in place and refusals", async (t) => {
  withDate(t);
  const tools = toolsOf();
  const { client, published } = fakeClient();
  const call = (args: object, context: object = THREAD_CONTEXT) => present(tools.coding_update_plan).call(client, context, args);
  assert.equal(await call({}), JSON.stringify({ planEvent: null, revision: null, items: [] }));
  const items = [{ text: "Write tests", status: "in_progress", criterion: "Tests pass" }, { text: "Ship", status: "pending" }];
  // the tool's reply to the agent: a JSON object
  const created = JSON.parse(await call({ items })) as Readonly<Record<string, unknown>>;
  assert.equal(created.planEvent, published[0].id);
  snap("tool.plan.created", published[0]);
  // the tool's reply to the agent: a JSON object
  const read = JSON.parse(await call({})) as Readonly<Record<string, unknown>>;
  snap("tool.plan.read", read);
  assert.equal(await call({ items }), JSON.stringify({ planEvent: created.planEvent, revision: created.planEvent, items: read.items }));
  const next = [{ text: "Write tests", status: "done", criterion: "Tests pass" }, { text: "Ship", status: "blocked", blocker: { what: "Freeze" } }];
  await assert.rejects(call({ items: next, ifRevision: id(1) }), /Coding controls: The plan changed\. Read its latest revision before updating it\./);
  const updated = JSON.parse(await call({ items: next, ifRevision: created.planEvent }));
  snap("tool.plan.edit", published[1]);
  assert.deepEqual(updated, { planEvent: created.planEvent, revision: published[1].id });
  await assert.rejects(call({ items: [{ text: "x", status: "nope" }] }), /^Error: Coding controls: Give one to 32/);
  await assert.rejects(call({}, { channel: CH }), /Coding controls: Use a coding session bound to one Buzz thread\./);
  await assert.rejects(call({}, { ...THREAD_CONTEXT, wholeChannel: true }), /bound to one Buzz thread/);
  await assert.rejects(call({}, { ...THREAD_CONTEXT, session: { router: "r" } }), /incomplete coding-session binding/);
  assert.equal(await call({}, { ...THREAD_CONTEXT, session: { router: "r", sessionKey: "k" } }), JSON.stringify({ planEvent: null, revision: null, items: [] }));
  await assert.rejects(call({ ifRevision: id(3) }, { ...THREAD_CONTEXT, root: id(0xa1) }), /The expected plan is missing from this session\./);
  const { client: noEdit, events } = fakeClient();
  await tools.coding_update_plan.call(noEdit, THREAD_CONTEXT, { items });
  delete noEdit.effectiveEdit;
  await assert.rejects(tools.coding_update_plan.call(noEdit, THREAD_CONTEXT, {}), /cannot read the current revision/);
  events.push({ ...events[0], id: id(0xa9), kind: 40003, pubkey: OTHER, created_at: T0 + 999, tags: [["h", CH], ["e", events[0].id]] });
  noEdit.effectiveEdit = async () => events.at(-1);
  await assert.rejects(tools.coding_update_plan.call(noEdit, THREAD_CONTEXT, {}), /changed outside this agent's signed revision chain/);
});

test("coding_ask_question: posts once per key, reads a recorded or settled answer, reports pending", async (t) => {
  withDate(t);
  t.mock.method(globalThis.crypto, "randomUUID", () => uuid(0xabc));
  const tools = toolsOf();
  const { client, events, published } = fakeClient();
  const args = { key: "pick-colour", question: "Which colour?", options: ["Red", "Blue"], allowOther: true, answerEvent: id(0xdead) };
  const pending = JSON.parse(await tools.coding_ask_question.call(client, THREAD_CONTEXT, args));
  snap("tool.ask.pending", pending);
  snap("tool.ask.anchor", published[0]);
  await assert.rejects(tools.coding_ask_question.call(client, THREAD_CONTEXT, { ...args, options: ["Green", "Blue"] }),
    /Coding controls: This key belongs to a different question\. Give the new question its own key\./);
  events.push(note({ id: id(0xb1), pubkey: ME, at: T0 + 200, root: THREAD_CONTEXT.root, parent: published[0].id, content: `!choose ${uuid(0xabc)} option2` }));
  events.push(note({ id: id(0xb2), pubkey: OTHER, at: T0 + 300, root: THREAD_CONTEXT.root, parent: published[0].id, content: `!choose ${uuid(0xabc)} option1` }));
  const answer = JSON.parse(await tools.coding_ask_question.call(client, THREAD_CONTEXT, args));
  snap("tool.ask.answer", answer);
  snap("tool.ask.receipt", published[1]);
  assert.deepEqual(JSON.parse(await tools.coding_ask_question.call(client, THREAD_CONTEXT, args)), answer, "the recorded receipt answers again");
  assert.equal(published.length, 2);
  for (const bad of [{ ...args, key: "bad key" }, { ...args, options: [] }, { ...args, options: ["a", "a "] }, { ...args, allowOther: "yes" },
    { ...args, answerEvent: "x" }, { ...args, options: ["x".repeat(81)] }, { ...args, question: 4 }]) {
    await assert.rejects(tools.coding_ask_question.call(client, THREAD_CONTEXT, bad), /Coding controls: Give the question a unique key and distinct, nonempty option labels\./);
  }
});

test("codingToolCall passes cancellations through and words other errors", async () => {
  const controller = new AbortController();
  const reason = new Error("stop");
  controller.abort(reason);
  await assert.rejects(plugin.codingToolCall(() => { throw reason; })(hostPart({ signal: controller.signal }), {}, {}), (error) => error === reason);
  const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
  await assert.rejects(plugin.codingToolCall(() => { throw abort; })(hostPart({}), {}, {}), (error) => error === abort);
  const table = [[new Error("Coding controls: already prefixed"), "Coding controls: already prefixed."], [new Error("Ends with a question?"), "Coding controls: Ends with a question?"],
    ["plain string", "Coding controls: plain string."], [{ message: "  object  " }, "Coding controls: object."]];
  for (const [thrown, message] of table) {
    await assert.rejects(plugin.codingToolCall(async () => { throw thrown; })(hostPart({}), {}, {}), (error: { message?: unknown; cause?: unknown }) => error.message === message && error.cause === thrown);
  }
  assert.equal(await plugin.codingToolCall(async (c, x, a) => untyped<string>(a.v))(hostPart({}), {}, { v: "ok" }), "ok");
});

// ---------------------------------------------------------------------------------------------------------------
// Rendered views
const THREAD = id(0x1000);
function choiceThread() {
  const threadRoot = note({ id: THREAD, pubkey: ME, at: T0 - 50, content: "# Fix the **login** bug\n\nDetails follow." });
  const question = note({ id: id(0x1001), parent: THREAD, at: T0, content: plugin.choiceContent(LETTERED) });
  const state = note({ id: id(0x1002), root: THREAD, parent: question.id, at: T0 + 20,
    content: "Passed on to the session\n<!-- enrichlayer.ask.state " + question.id + " passed-on -->" });
  return { threadRoot, question, state };
}

test("legacy choice card: offline, checking, ready with state lines, restricted and error", async (t) => {
  withDate(t);
  const { threadRoot, question, state } = choiceThread();
  const message = rowOf(question);
  const connecting = setup(fakeSession().session, { relayStatus: "connecting" });
  const view = await mount(h(connecting.registered.messages["remote-coding-choice"].component, { message, canOpen: () => true, open: () => true }));
  snap("choice.offline", view.html());
  await view.unmount();
  snap("choice.static", renderToStaticMarkup(h(setup(fakeSession().session).registered.messages["remote-coding-choice"].component, { message })));
  for (const [name, options] of [["loading", { syncStatus: "loading" }], ["restricted", { syncStatus: "restricted" }], ["error", { syncStatus: "error", syncError: "relay offline" }],
    ["ready", { events: [threadRoot, question, state] }], ["fallback", { sync: false, events: [threadRoot, question] }]] satisfies [string, Parameters<typeof fakeSession>[0]][]) {
    const { session } = fakeSession(options);
    const { registered } = setup(session);
    const card = await mount(h(registered.messages["remote-coding-choice"].component, { message }));
    snap(`choice.${name}`, card.html());
    await card.unmount();
  }
  const compact = await mount(h(setup(fakeSession({ events: [threadRoot, question, state] }).session).registered.messages["remote-coding-choice"].component, { message, compact: true }));
  snap("choice.compact", compact.html());
  await compact.unmount();
});

test("legacy choice card: answering sends a !choose reply, Other asks for text, permission and multiple prompts", async (t) => {
  withDate(t);
  const { threadRoot, question } = choiceThread();
  const { session, sent } = fakeSession({ events: [threadRoot, question] });
  const { registered } = setup(session);
  const Choice = registered.messages["remote-coding-choice"].component;
  const card = await mount(h(Choice, { message: rowOf(question) }));
  await card.click((el) => el.textContent.includes("SQLite"));
  snap("choice.sent", sent);
  snap("choice.after-send", card.html());
  await card.unmount();
  const other = await mount(h(Choice, { message: rowOf(question) }));
  await other.click(byText("Other…"));
  snap("choice.other", other.html());
  await other.unmount();
  // With an outbox, the card waits for delivery and then says the answer left.
  const outboxEvents = [threadRoot, question];
  const outbox = acceptingOutbox(outboxEvents, ME);
  const { session: delivering } = fakeSession({ events: outboxEvents, outbox });
  const delivered = await mount(h(setup(delivering).registered.messages["remote-coding-choice"].component, { message: rowOf(question) }));
  await delivered.click((el) => el.textContent.includes("Postgres"));
  snap("choice.delivered", delivered.html());
  await delivered.unmount();
  for (const [name, prompt] of [["permission", NUMBERED], ["multiple", MULTIPLE]] satisfies [string, ChoicePrompt][]) {
    const event = note({ id: id(0x1010), parent: THREAD, at: T0, content: plugin.choiceContent(prompt) });
    const { session: s } = fakeSession({ events: [threadRoot, event] });
    const view = await mount(h(setup(s).registered.messages["remote-coding-choice"].component, { message: rowOf(event) }));
    if (name === "multiple") await view.click((el) => el.textContent === "Test");
    snap(`choice.${name}`, view.html());
    await view.unmount();
  }
});

test("coding question card: answered through a receipt, candidate answer, and the selected-answer reply", async (t) => {
  withDate(t);
  const prompt: ChoicePrompt = { id: uuid(0x77), kind: "question", title: "Which colour?", multiple: false, allowOther: true, options: [{ id: "option1", label: "Red" }, { id: "option2", label: "Blue" }] };
  const question = note({ id: id(0x1101), parent: THREAD, at: T0, content: plugin.choiceContent(prompt), extra: [["d", "coding-question:c"]] });
  const reply = note({ id: id(0x1102), pubkey: ME, root: THREAD, parent: question.id, at: T0 + 30, content: `!choose ${prompt.id} option2` });
  const receipt = artifact({ id: id(0x1103), d: prompt.id, root: question.id, type: "enrichlayer.coding_answer", title: "Coding answer", content: { version: 1, answerEvent: reply.id } });
  const threadRoot = note({ id: THREAD, pubkey: ME, at: T0 - 50, content: "Thread" });
  for (const [name, events] of [["receipt", [threadRoot, question, reply, receipt]], ["candidate", [threadRoot, question, reply]], ["unanswered", [threadRoot, question]]] satisfies [string, Event[]][]) {
    const { session } = fakeSession({ events });
    const { registered } = setup(session);
    const view = await mount(h(registered.messages["remote-coding-choice"].component, { message: rowOf(question) }));
    snap(`coding.${name}`, view.html());
    await view.unmount();
    const selected = await mount(h(registered.messages["choice-reply"].component, { message: rowOf(reply) }));
    snap(`choice-reply.${name}`, selected.html());
    await selected.unmount();
  }
  const { registered } = setup(fakeSession().session, { relayStatus: "connecting" });
  snap("choice-reply.plain", renderToStaticMarkup(h(registered.messages["choice-reply"].component, { message: rowOf(note({ id: id(5), content: "hello", parent: THREAD })) })));
});

test("shared prompt cards: open, multi-question tabs, permission, answered and cancelled, via the message accessory", async (t) => {
  withDate(t);
  const ANCHOR = id(0x1200);
  const anchor = note({ id: ANCHOR, parent: THREAD, content: "Question for you" });
  const create = (content: unknown, d = uuid(0x12), extra = {}) => artifact({ id: id(0x1201), d, root: ANCHOR, content, ...extra });
  const cases = {
    open: [create(PROMPT_OPEN)],
    tabs: [create(PROMPT_TWO)],
    permission: [create(PROMPT_PERMISSION, uuid(0x13), { title: "Run npm test" })],
    answered: [create(PROMPT_OPEN), artifact({ id: id(0x1202), pubkey: OTHER, d: uuid(0x12), op: "update", prev: id(0x1201), root: ANCHOR, at: T0 + 3,
      content: plugin.buildAnsweredContent(present(plugin.parseAgentPrompt(JSON.stringify(PROMPT_OPEN), AGENT)), { db: ["Use DuckDB"] }, OTHER) })],
    cancelled: [create(PROMPT_OPEN), artifact({ id: id(0x1203), d: uuid(0x12), op: "update", prev: id(0x1201), root: ANCHOR, at: T0 + 3,
      content: { ...PROMPT_OPEN, state: "cancelled" } })],
    unsafe: [create({ ...PROMPT_OPEN, version: 9 })],
  };
  for (const [name, artifacts] of Object.entries(cases)) {
    const { session } = fakeSession({ events: [anchor, ...artifacts] });
    const { registered } = setup(session);
    const view = await mount(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
    snap(`shared.${name}`, view.html());
    if (name === "open") {
      await view.click((el) => el.getAttribute("role") === "radio" && el.textContent === "Postgres");
      snap("shared.open.picked", view.html());
    }
    await view.unmount();
  }
  // Answering through the outbox: the revision is published, read back, and the card shows the answer.
  const events = [anchor, ...cases.tabs];
  const outbox = acceptingOutbox(events, ME);
  const { session: answering } = fakeSession({ events, outbox });
  const card = await mount(h(setup(answering).registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session: answering }));
  await card.click((el) => el.getAttribute("role") === "radio" && el.textContent === "SQLite");
  snap("shared.tabs.second", card.html());
  await card.click((el) => el.getAttribute("role") === "checkbox" && el.textContent === "US");
  await card.click(byText("Submit answer"));
  snap("shared.tabs.submitted", { html: card.html(), published: outbox.items.map((item) => item.event) });
  await card.unmount();
  const { session: failing } = fakeSession({ events: [anchor, ...cases.open], failRead: true });
  const failed = await mount(h(setup(failing).registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session: failing }));
  snap("shared.read-error", failed.html());
  await failed.unmount();
  const { registered } = setup(fakeSession().session);
  assert.equal(renderToStaticMarkup(h(registered.accessories["native-agent-prompt"].component, { message: rowOf(note({ id: id(4), content: plugin.choiceContent(LETTERED) })) })), "");
  assert.equal(renderToStaticMarkup(h(registered.accessories["native-agent-prompt"].component, { message: undefined })), "");
});

test("shared prompt card keyboard: number keys pick, Tab changes question, Ctrl+Enter submits", async (t) => {
  withDate(t);
  const ANCHOR = id(0x1250);
  const anchor = note({ id: ANCHOR, parent: THREAD, content: "Two questions" });
  const events = [anchor, artifact({ id: id(0x1251), d: uuid(0x15), root: ANCHOR, content: PROMPT_TWO })];
  const outbox = acceptingOutbox(events, ME);
  const { session } = fakeSession({ events, outbox });
  const card = await mount(h(setup(session).registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
  const key = async (init: KeyboardEventInit) => {
    const target = present(card.container.ownerDocument.activeElement?.closest("article") ? card.container.ownerDocument.activeElement : card.container.querySelector("[data-question-option]"));
    await act(async () => { target.dispatchEvent(new dom.window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })); });
    await settle();
  };
  await key({ key: "1" });
  snap("keyboard.first-picked", card.html());
  await key({ key: "2" });
  await key({ key: "Tab", shiftKey: true });
  snap("keyboard.back", card.html());
  await key({ key: "Tab" });
  await key({ key: "1" });
  await key({ key: "Enter", ctrlKey: true });
  snap("keyboard.submitted", card.html());
  await card.unmount();
});

test("Operator questions: marked and phone-format anchors, rounds, the channel shortcut and question rounds", async (t) => {
  withDate(t);
  const D = uuid(0x30);
  const QUESTION = id(0x1301);
  const roundMessage = note({ id: ROUND, at: T0 - 5, content: "Release questions\nQ1. Deploy\n\n<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify([{ d: D, title: PROMPT_OPERATOR.questions[0].question, subject: "Deploy" }])) + " -->" });
  const anchor = note({ id: QUESTION, root: ROUND, parent: ROUND, content: "Should we deploy?\n<!-- enrichlayer.operator.question.v1 " + D + " -->" });
  const create = artifact({ id: id(0x1302), d: D, root: QUESTION, content: PROMPT_OPERATOR, title: "Deploy" });
  const progress = note({ id: id(0x1303), root: ROUND, parent: QUESTION, at: T0 + 40, content: "Passed on to the release session\n<!-- enrichlayer.ask.state " + QUESTION + " passed-on -->" });
  const { session } = fakeSession({ events: [roundMessage, anchor, create, progress] });
  const { registered } = setup(session);
  const question = await mount(h(registered.messages["operator-question"].component, { message: rowOf(anchor) }));
  snap("operator.question", question.html());
  await question.click((el) => el.textContent.startsWith("A."));
  snap("operator.question.picked", question.html());
  await question.unmount();
  const round = await mount(h(registered.messages["operator-round"].component, { message: rowOf(roundMessage) }));
  snap("operator.round", round.html());
  await round.unmount();
  const shortcut = await mount(h(registered.accessories["blocking-operator-question"].component, { session, channelId: CH }));
  snap("operator.shortcut", shortcut.html());
  await shortcut.click((el) => el.textContent === "Answer in thread");
  await shortcut.unmount();
  const { opened } = { opened: [] };
  const phone = note({ id: id(0x1304), root: ROUND, parent: ROUND, content: "Question 2 · Pick a name\nA. One\nB. Two" });
  const phoneView = await mount(h(registered.messages["operator-question"].component, { message: rowOf(phone) }));
  snap("operator.phone-fallback", phoneView.html());
  await phoneView.unmount();
  const { session: empty } = fakeSession({ events: [roundMessage] });
  const emptyRound = await mount(h(setup(empty).registered.messages["operator-round"].component, { message: rowOf(roundMessage) }));
  snap("operator.round.unavailable", emptyRound.html());
  await emptyRound.unmount();
  assert.equal(opened.length, 0);
});

test("question round summary: waiting, answered and partial", async (t) => {
  withDate(t);
  const ROUND_ID = id(0x1400);
  const roundMessage = note({ id: ROUND_ID, at: T0 - 5, content: "Two questions about the release\n\n<!-- enrichlayer.ask.round 3 -->" });
  const q1 = note({ id: id(0x1401), parent: ROUND_ID, at: T0, content: plugin.choiceContent({ ...LETTERED, id: "round-q1" }) });
  const q2 = note({ id: id(0x1402), parent: ROUND_ID, at: T0 + 1, content: plugin.choiceContent({ ...NUMBERED, kind: "question", id: "round-q2" }) });
  const reply = note({ id: id(0x1403), pubkey: ME, root: ROUND_ID, parent: q1.id, at: T0 + 5, content: "!choose round-q1 b" });
  const { session } = fakeSession({ events: [roundMessage, q1, q2, reply] });
  const { registered, opened } = setup(session);
  const view = await mount(h(registered.messages["question-round"].component, { message: rowOf(roundMessage) }));
  snap("round.summary", view.html());
  await view.click((el) => el.textContent === "Answer in thread");
  snap("round.navigation", opened);
  await view.unmount();
  snap("round.offline", renderToStaticMarkup(h(setup(fakeSession().session, { relayStatus: "connecting" }).registered.messages["question-round"].component, { message: rowOf(roundMessage) })));
  snap("round.not-a-round", renderToStaticMarkup(h(registered.messages["question-round"].component, { message: rowOf(note({ id: id(9), content: "plain" })) })));
});

test("suggestion message and composer tool", async (t) => {
  withDate(t);
  const content = "All done.\n\n```suggested-prompts\n" + JSON.stringify({ version: 1, suggestions: [{ label: "Ship it", prompt: "Merge and deploy" }, { label: "Docs", prompt: "Write the docs" }] }) + "\n```";
  const latest = note({ id: id(0x1500), at: T0, content });
  const profiles = new Map([[AGENT, { name: "Builder", isAgent: true }]]);
  const { session } = fakeSession({ events: [latest], rows: [rowOf(latest)], profiles });
  const { registered } = setup(session);
  const known = await mount(h(registered.messages["agent-prompt-suggestions"].component, { message: rowOf(latest) }));
  snap("suggestions.message.known", known.html());
  await known.unmount();
  const { session: stranger } = fakeSession({ identities: [] });
  const unknown = await mount(h(setup(stranger).registered.messages["agent-prompt-suggestions"].component, { message: rowOf(latest) }));
  snap("suggestions.message.unknown", unknown.html());
  await unknown.unmount();
  const inserted: string[] = [];
  let focused = 0;
  const toolProps = { session, scope: SCOPE, channelId: CH, disabled: false, recipients: [], insertText: (text: string) => { inserted.push(text); return true; }, focus: () => { focused++; } };
  const tool = await mount(h(registered.tools["next-prompt-suggestions"].component, toolProps));
  snap("suggestions.tool.channel", tool.html());
  await tool.click(byText("Ship it"));
  assert.deepEqual(inserted, ["Merge and deploy"]);
  assert.equal(focused, 1);
  snap("suggestions.tool.after-insert", tool.html());
  await tool.unmount();
  const reply = note({ id: id(0x1501), parent: THREAD, at: T0 + 1, content });
  const { session: threaded } = fakeSession({ rows: [rowOf(note({ id: THREAD, pubkey: ME, content: "Root" })), rowOf(reply)], identities: [{ pubkey: AGENT }] });
  const threadTool = await mount(h(setup(threaded).registered.tools["next-prompt-suggestions"].component, { ...toolProps, session: threaded, threadRootId: THREAD }));
  snap("suggestions.tool.thread", threadTool.html());
  await threadTool.click(byText("Dismiss"));
  snap("suggestions.tool.dismissed", threadTool.html());
  await threadTool.unmount();
});

function workThread() {
  const threadRoot = note({ id: THREAD, pubkey: ME, at: T0 - 100, content: "## Ship the **billing** page\n\nPlease handle it." });
  const items = [
    { text: "Build the page", status: "done", criterion: "Page renders", results: [{ title: "MR 4", url: "https://git.example/mr/4" }] },
    { text: "Review copy", status: "in_progress", waits: [{ what: "Copy review", until: "2026-12-05T11:00:00Z" }], issue: "MAR-9", questionEvent: id(0x1602),
      evidence: [{ messageId: id(0x1601), kind: "image", url: "https://media.example/media/" + "1".repeat(64) + ".png", label: "Desktop shot" }] },
    { text: "Deploy", status: "blocked", blocker: { what: "Release freeze", issue: "OPS-1" } },
    { text: "Write docs", status: "skipped", detail: "Not needed" },
  ];
  const plan = note({ id: id(0x1600), parent: THREAD, at: T0, content: plugin.codingPlanContent(items, { now: new Date(NOW - 7_200_000) }), extra: [["t", "enrichlayer.work-plan.v1"], ["d", "enrichlayer.work-plan.v1"]] });
  const shot = note({ id: id(0x1601), parent: THREAD, at: T0 + 5, content: "Screenshots attached" });
  const question = note({ id: id(0x1602), parent: THREAD, at: T0 + 6, content: plugin.choiceContent({ ...LETTERED, id: "copy-tone" }) });
  const shotRow = rowOf(shot, { attachments: [
    { kind: "image", url: "https://media.example/media/" + "1".repeat(64) + ".png", name: "desktop-home.png" },
    { kind: "video", url: "https://media.example/walk.webm", name: "walk.webm" },
    { kind: "file", url: "https://media.example/capture.json", name: "capture.json" },
  ] });
  const captureReply = rowOf(note({ id: id(0x1603), pubkey: ME, root: THREAD, parent: shot.id, at: T0 + 8, content: "[0:05] The button jumps here" }),
    { mediaTargetUrl: "https://media.example/walk.webm" });
  const rows = [rowOf(threadRoot), rowOf(plan), shotRow, rowOf(question), captureReply];
  return { threadRoot, plan, shot, question, rows, events: [threadRoot, plan, shot, question], captureReply };
}
const CAPTURE_JSON = { data: { captured: [{ viewport: "desktop", title: "Home page", r2Url: "https://media.example/media/" + "1".repeat(64) + ".png" }],
  motion: [{ viewport: "mobile", title: "Checkout walkthrough", webmR2Url: "https://media.example/walk.webm" }] } };
function stubFetch(t: TestContext, body: unknown = CAPTURE_JSON) {
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
}

test("work plan: the chat card, the composer accessory and the work panel (checklist and evidence)", async (t) => {
  withDate(t);
  stubFetch(t);
  const { plan, rows, events, threadRoot } = workThread();
  const { session, sent } = fakeSession({ events, rows });
  const { registered, opened } = setup(session);
  snap("plan.message", renderToStaticMarkup(h(registered.messages["work-plan"].component, { message: rowOf(plan) })));
  assert.equal(renderToStaticMarkup(h(registered.messages["work-plan"].component, { message: rowOf(threadRoot) })), "");
  const accessory = await mount(h(registered.accessories["thread-work-plan"].component, { session, scope: SCOPE, channelId: CH, threadRootId: THREAD }));
  snap("plan.accessory", accessory.html());
  await accessory.unmount();
  assert.equal(renderToStaticMarkup(h(registered.accessories["thread-work-plan"].component, { session, channelId: CH })), "");
  const openMedia: unknown[][] = [];
  const context = { channelId: CH, rootId: THREAD, openMedia: (...args: unknown[]) => openMedia.push(args), canOpen: () => true, open: () => true };
  const panel = await mount(h(registered.panels["work-details"].component, { target: "enrichlayer.coding:work-details", context, close: () => {} }));
  snap("panel.work.checklist", panel.html());
  await panel.click((el) => el.tagName === "SUMMARY" && el.textContent.includes("Build the page"));
  snap("panel.work.done-step-open", panel.html());
  await panel.click(byText("Desktop shot"));
  snap("panel.work.step-evidence", panel.html());
  await panel.click(byText("Back to checklist"));
  await panel.click(byText("Evidence"));
  snap("panel.work.evidence", panel.html());
  await panel.click(byText("Mobile"));
  snap("panel.work.evidence.mobile", panel.html());
  await panel.click(byText("Open in viewer"));
  assert.equal(openMedia.length, 1);
  await panel.click(byText("Discuss this capture"));
  snap("panel.work.discuss", panel.html());
  await panel.click(byText("Cancel"));
  await panel.click(byText("Discuss this capture"));
  const field = present(panel.container.querySelector<HTMLTextAreaElement>("form textarea"));
  await act(async () => { field.value = "The video stutters here"; field.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
  await panel.click(byText("Send reply"));
  snap("panel.work.discuss.sent", { html: panel.html(), sent });
  await panel.click(byText("Checklist"));
  await panel.click((el) => el.getAttribute("aria-label") === "Open issue OPS-1");
  await panel.click((el) => el.textContent === "View question in chat");
  snap("panel.work.navigation", opened);
  await panel.unmount();
});

test("work panel: offline, no thread, no plan yet, thread errors and an empty evidence list", async (t) => {
  withDate(t);
  stubFetch(t);
  const close = () => {};
  const { registered: offline } = setup(fakeSession().session, { relayStatus: "connecting" });
  snap("panel.work.offline", renderToStaticMarkup(h(offline.panels["work-details"].component, { target: "x", context: { channelId: CH, rootId: THREAD }, close })));
  const { registered } = setup(fakeSession().session);
  snap("panel.work.no-thread", renderToStaticMarkup(h(registered.panels["work-details"].component, { target: "x", context: { channelId: CH }, close })));
  const threadRoot = note({ id: THREAD, pubkey: ME, at: T0, content: "Plain task" });
  const { session } = fakeSession({ events: [threadRoot], rows: [rowOf(threadRoot)] });
  const empty = await mount(h(setup(session).registered.panels["work-details"].component, { target: "x", context: { channelId: CH, rootId: THREAD }, close }));
  snap("panel.work.no-plan", empty.html());
  await empty.click(byText("Evidence"));
  snap("panel.work.no-evidence", empty.html());
  await empty.unmount();
  const { session: broken } = fakeSession({ events: [threadRoot], rows: [rowOf(threadRoot)], threadStatus: "error" });
  const failed = await mount(h(setup(broken).registered.panels["work-details"].component, { target: "x", context: { channelId: CH, rootId: THREAD }, close }));
  await failed.click(byText("Evidence"));
  snap("panel.work.thread-error", failed.html());
  await failed.unmount();
});

test("capture replies: the message accessory and the discussed-capture panel", async (t) => {
  withDate(t);
  stubFetch(t);
  const { rows, events, captureReply } = workThread();
  const { session } = fakeSession({ events, rows });
  const { registered } = setup(session);
  const targets: string[] = [];
  const accessory = await mount(h(registered.accessories["capture-reply"].component, { message: captureReply, session, open: (target: string) => { targets.push(target); return false; } }));
  snap("capture.accessory", accessory.html());
  await accessory.click((el) => el.textContent.startsWith("Open capture"));
  assert.deepEqual(targets, ["enrichlayer.coding:capture/" + captureReply.id]);
  snap("capture.accessory.failed", accessory.html());
  await accessory.unmount();
  assert.equal(renderToStaticMarkup(h(registered.accessories["capture-reply"].component, { message: rowOf(note({ id: id(1), content: "x", parent: THREAD })), open: () => true })), "");
  const target = "enrichlayer.coding:capture/" + captureReply.id;
  const panel = await mount(h(registered.panels["discussed-capture"].component, { target, context: { channelId: CH, rootId: THREAD, openMedia: () => {} }, close: () => {} }));
  snap("capture.panel", panel.html());
  await panel.unmount();
  snap("capture.panel.no-thread", renderToStaticMarkup(h(registered.panels["discussed-capture"].component, { target, context: { channelId: CH }, close: () => {} })));
  const missing = await mount(h(registered.panels["discussed-capture"].component, { target: "enrichlayer.coding:capture/" + id(0x77), context: { channelId: CH, rootId: THREAD }, close: () => {} }));
  snap("capture.panel.missing", missing.html());
  await missing.unmount();
});

test("pending-questions panel and the permission decision feed panel", async (t) => {
  withDate(t);
  const { rows, events, question } = workThread();
  const D = uuid(0x40);
  const sharedAnchor = note({ id: id(0x1700), parent: THREAD, at: T0 + 9, content: "Shared question" });
  const shared = artifact({ id: id(0x1701), d: D, root: sharedAnchor.id, content: PROMPT_TWO });
  const { session } = fakeSession({ events: [...events, sharedAnchor, shared], rows: [...rows, rowOf(sharedAnchor)] });
  const { registered } = setup(session);
  const openQuestion: string[] = [];
  const panel = await mount(h(registered.panels["question-shortcut"].component, { session, context: { channelId: CH, rootId: THREAD }, openQuestion: (target: string) => openQuestion.push(target), target: "x", close: () => {} }));
  snap("panel.questions.compact", panel.html());
  await panel.click((el) => el.hasAttribute("data-question-shortcut"));
  assert.deepEqual(openQuestion, [question.id]);
  await panel.unmount();
  snap("panel.questions.none", renderToStaticMarkup(h(registered.panels["question-shortcut"].component, { session, context: { channelId: CH }, target: "x", close: () => {} })));
  const full = await mount(h(registered.panels["work-details"].component, { target: "x", context: { channelId: CH, rootId: THREAD }, close: () => {} }));
  snap("panel.questions.full", full.html());
  await full.unmount();
  // The decision feed reports snapshots through onSnapshot and draws nothing.
  const anchor = note({ id: id(0x1800), root: THREAD, parent: THREAD, content: "Permission" });
  const permission = artifact({ id: id(0x1801), d: uuid(0x41), root: anchor.id, content: PROMPT_PERMISSION, title: "Run npm test" });
  const { session: feedSession } = fakeSession({ events: [anchor, permission] });
  const feed = setup(feedSession).registered.panels["decision-feed"].component;
  const snapshots: unknown[] = [];
  const onSnapshot = (value: unknown) => snapshots.push(value);
  const view = await mount(h(feed, { scope: SCOPE, onSnapshot, refresh: 0, target: "enrichlayer.coding:decision-feed", close: () => {} }));
  assert.equal(view.html(), "");
  snap("panel.decision-feed", snapshots);
  await view.unmount();
  const wrong: unknown[] = [];
  const other = await mount(h(feed, { scope: "https://elsewhere:" + ME, onSnapshot: (value: unknown) => wrong.push(value), target: "x", close: () => {} }));
  snap("panel.decision-feed.other-scope", wrong);
  await other.unmount();
  const silent = await mount(h(feed, { scope: SCOPE, target: "x", close: () => {} }));
  assert.equal(silent.html(), "");
  await silent.unmount();
});

// ---------------------------------------------------------------------------------------------------------------
// Answered, cancelled and failing paths (added while converting to TypeScript, recorded from the hand-written
// plugin.js like every snapshot above)
function operatorRoundFixture(D: string, QUESTION: string, CREATE: string, { detached = false } = {}) {
  const roundMessage = note({ id: ROUND, at: T0 - 5, content: "Release questions\nQ1. Deploy\n\n<!-- enrichlayer.operator.round.v1 " + encodeURIComponent(JSON.stringify([{ d: D, title: PROMPT_OPERATOR.questions[0].question, subject: "Deploy" }])) + " -->" });
  const anchor = note({ id: QUESTION, root: ROUND, ...(detached ? {} : { parent: ROUND }), content: "Should we deploy?\n<!-- enrichlayer.operator.question.v1 " + D + " -->" });
  const create = artifact({ id: CREATE, d: D, root: QUESTION, content: PROMPT_OPERATOR, title: "Deploy" });
  return { roundMessage, anchor, create };
}

test("Operator question cards once answered: terminal, typed, acknowledged, expired; a round with every answer in", async (t) => {
  withDate(t);
  const D = uuid(0x50);
  const QUESTION = id(0x1901);
  const { roundMessage, anchor, create } = operatorRoundFixture(D, QUESTION, id(0x1902));
  const update = (content: unknown) => artifact({ id: id(0x1903), d: D, op: "update", prev: create.id, root: QUESTION, at: T0 + 10, content, title: "Deploy" });
  const answered = (more: object) => ({ ...PROMPT_OPERATOR, state: "answered", answer: { deploy: ["B. Wait until Monday (recommended)"] }, answeredBy: AGENT, ...more });
  const receiptLine = note({ id: id(0x1904), root: ROUND, parent: QUESTION, at: T0 + 20,
    content: "Answer received\n<!-- enrichlayer.ask.state " + QUESTION + " answered -->", extra: [["operator-session-receipt", id(0x1903)]] });
  const cases = {
    terminal: [update(answered({ source: "terminal" }))],
    "typed-by-you": [update(answered({ source: "typed", typedReply: { id: id(0x1905), pubkey: ME } })), receiptLine],
    "typed-by-other": [update(answered({ source: "typed", typedReply: { id: id(0x1905), pubkey: OTHER } }))],
    expired: [update({ ...PROMPT_OPERATOR, state: "cancelled", closure: "expired" })],
  };
  for (const [name, more] of Object.entries(cases)) {
    const { session } = fakeSession({ events: [roundMessage, anchor, create, ...more] });
    const { registered } = setup(session);
    const view = await mount(h(registered.messages["operator-question"].component, { message: rowOf(anchor) }));
    snap(`operator.answered.${name}`, view.html());
    await view.unmount();
    if (name === "terminal") {
      const round = await mount(h(registered.messages["operator-round"].component, { message: rowOf(roundMessage) }));
      snap("operator.round.answered", round.html());
      await round.unmount();
    }
  }
});

test("question links: Buzz failing to open the question says so, and a detached anchor is tried as its own thread", async (t) => {
  withDate(t);
  for (const detached of [false, true]) {
    const D = uuid(0x51);
    const QUESTION = id(0x1911);
    const { anchor, create } = operatorRoundFixture(D, QUESTION, id(0x1912), { detached });
    const { session } = fakeSession({ events: [anchor, create] });
    const { registered, opened } = setup(session, { navigate: () => ({ status: "failed", reason: "not-found" }) });
    const shortcut = await mount(h(registered.accessories["blocking-operator-question"].component, { session, channelId: CH }));
    await shortcut.click((el) => el.textContent === "Answer in thread");
    snap(`operator.shortcut.failed${detached ? ".detached" : ""}`, { html: shortcut.html(), opened });
    await shortcut.unmount();
  }
});

test("shared prompt card: its creator cancels it", async (t) => {
  withDate(t);
  const ANCHOR = id(0x1a00);
  const anchor = note({ id: ANCHOR, pubkey: ME, parent: THREAD, content: "My question" });
  const events = [anchor, artifact({ id: id(0x1a01), pubkey: ME, d: uuid(0x1a), root: ANCHOR, content: PROMPT_OPEN })];
  const outbox = acceptingOutbox(events, ME);
  const { session } = fakeSession({ events, outbox });
  const card = await mount(h(setup(session).registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
  snap("shared.creator", card.html());
  await card.click(byText("Cancel question"));
  snap("shared.creator.cancelled", { html: card.html(), published: outbox.items.map((item) => item.event) });
  await card.unmount();
});

// The one deliberate change of the TypeScript conversion: a session that cannot sign (no outbox) gets the plugin's own
// sentence, where the hand-written plugin showed the engine's TypeError (the snapshot "shared.no-outbox" is the build's).
test("shared prompt card on a session without an outbox: answering says the relay does not accept it", async (t) => {
  withDate(t);
  const ANCHOR = id(0x1d00);
  const anchor = note({ id: ANCHOR, parent: THREAD, content: "Question for you" });
  const { session } = fakeSession({ events: [anchor, artifact({ id: id(0x1d01), d: uuid(0x1d), root: ANCHOR, content: PROMPT_OPEN })] });
  assert.equal(session.outbox, undefined);
  const card = await mount(h(setup(session).registered.accessories["native-agent-prompt"].component, { message: rowOf(anchor), session }));
  await card.click((el) => el.getAttribute("role") === "radio" && el.textContent === "Postgres");
  await card.click(byText("Submit answer"));
  assert.equal(card.container.querySelector("[role=alert]")?.textContent, "This relay does not accept shared prompt artifacts.");
  snap("shared.no-outbox", card.html());
  await card.unmount();
});

test("publishPromptArtifact without an outbox; plan input outside the tool's schema", async () => {
  const create = plugin.parseArtifactRevision(artifact({ id: id(0x1b01), d: uuid(0x1b), root: id(0x1b00), content: PROMPT_OPEN }));
  const { session } = fakeSession();
  // Recorded from the build: the hand-written plugin threw the engine's TypeError here (see "shared.no-outbox").
  snap("publishPromptArtifact.no-outbox", await plugin.publishPromptArtifact(hostPart(session), create, "{}")
    .then(() => null, (error) => ({ name: error.name, message: error.message })));
  const now = new Date(NOW);
  const outcome = (items: unknown) => {
    try { return plugin.codingPlanContent(items, { now }); } catch (error) { return { name: untyped<Error>(error).name, message: untyped<Error>(error).message }; }
  };
  snap("codingPlanContent.schema-breaks", [
    [{ text: "x", status: "pending", waits: "CI" }], [{ text: "x", status: "pending", waits: { what: "CI" } }],
    [{ text: "x", status: "pending", waits: null }], [{ text: "x", status: "blocked", blocker: "freeze" }],
    [{ text: "x", status: "blocked", blocker: ["freeze"] }], [{ text: "x", status: "done", waits: "CI" }],
    [{ text: "x", status: "pending", results: [{ title: "y", url: 5 }] }], [{ text: "x", status: "pending", waits: [{ what: "CI", until: 5 }] }],
    [{ text: "x", status: "pending", evidence: "none" }], [{ text: "x", status: ["pending"] }], [{ text: "x", status: "pending", waits: ["CI"] }],
  ].map(outcome));
});

test("legacy choice card: an unconfirmed delivery offers Check delivery, which finds the answer", async (t) => {
  withDate(t);
  const { threadRoot, question } = choiceThread();
  const events = [threadRoot, question];
  const items: OutboxItem[] = [];
  const subs = new Set<() => void>();
  const outbox = {
    supports: () => true,
    track(eventId: string) {
      items.push({ event: { id: eventId }, delivery: "sending" });
      setTimeout(() => { items[0] = { ...items[0], delivery: "unknown" }; for (const fn of subs) fn(); }, 0);
    },
    snapshot: () => items,
    subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
    observeSend: () => () => {},
  };
  const { session, sent } = fakeSession({ events, outbox });
  const card = await mount(h(setup(session).registered.messages["remote-coding-choice"].component, { message: rowOf(question) }));
  await card.click((el) => el.textContent.includes("SQLite"));
  snap("choice.unconfirmed", { html: card.html(), sent });
  // The relay has it after all: Check delivery reads it back.
  events.push(note({ id: id(0xfeed00 + sent.length), pubkey: ME, root: THREAD, parent: question.id, at: T0 + 30, content: sent[0][2] }));
  await card.click(byText("Check delivery"));
  snap("choice.unconfirmed.checked", card.html());
  await card.unmount();
});

test("work panel evidence: a plain file links to its message (a failed open says why), audio plays in place", async (t) => {
  withDate(t);
  const threadRoot = note({ id: THREAD, pubkey: ME, at: T0, content: "Collect the logs" });
  const files = note({ id: id(0x1c01), parent: THREAD, at: T0 + 5, content: "Logs and a voice note" });
  const rows = [rowOf(threadRoot), rowOf(files, { attachments: [
    { kind: "file", url: "https://media.example/server.log", name: "server.log" },
    { kind: "audio", url: "https://media.example/note.m4a", name: "note.m4a" },
  ] })];
  const { session } = fakeSession({ events: [threadRoot, files], rows });
  const { registered, opened } = setup(session, { navigate: () => ({ status: "failed", reason: "unavailable" }) });
  const panel = await mount(h(registered.panels["work-details"].component, { target: "enrichlayer.coding:work-details", context: { channelId: CH, rootId: THREAD }, close: () => {} }));
  await panel.click(byText("Evidence"));
  snap("panel.work.evidence.file", panel.html());
  await panel.click((el) => el.tagName === "A" && el.textContent === "View file in chat");
  snap("panel.work.evidence.file.failed-open", { html: panel.html(), opened });
  const picker = present(panel.container.querySelector<HTMLSelectElement>(".el-evidence-picker select"));
  await act(async () => {
    picker.value = picker.options[1].value;
    picker.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  await settle();
  snap("panel.work.evidence.audio", panel.html());
  await panel.unmount();
});

test("every snapshot recorded from the original file was compared", () => {
  if (UPDATE) return;
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(recorded).sort());
});
