// Enrich buttons under messages: finding people in a message, and a click opening them in Enrich's panel beside the
// conversation, from the Personal history, the team's shared lookups or a new lookup, against fakes of Buzz's APIs
// (conversation accessories, panels, navigation, host, relay session).
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import {
  apply, messageIdentifiers, ownEmailsFrom, personKey, personPanelTarget, MESSAGE_MAX_IDENTIFIERS,
  HISTORY_STORAGE, HISTORY_EVENT, KEY_STORAGE, TEAM_KIND, TEAM_LOOKUP_D, TEAM_INDEX_D, LOOKUP_TIMEOUT_MS, createHistory, lookupEvent,
  ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, webLinkKey, COMPANY_HISTORY_STORAGE, ENRICH_CSS,
} from "./plugin.ts";
import { host, htmlElement, listed, parsed, present } from "./support.ts";
import type { HostRequest } from "@buzz/author";
import type { IdentifierFields, OutboxInput, PersonProfile } from "../src/types.ts";
import type { Accessory, FakeEvent, LinkRenderer, ReadFilters, Registered, RegisteredPage, RegisteredPanel, Saved, SavedCompany, StoredEvent } from "./support.ts";
// This suite covers team sharing on and the agent without confirmation; defaults.test.ts covers the defaults.

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
Reflect.deleteProperty(globalThis, "window");
Reflect.deleteProperty(globalThis, "document");

// a fixture recorded from the API: a PersonProfile
const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8")) as PersonProfile;
const h = React.createElement;
const ME = "a".repeat(64);
const ALICE = "b".repeat(64);
const DANA: IdentifierFields = { key: "profile:dana-whitfield-demo", kind: "profile", value: "https://www.example.com/in/dana-whitfield-demo/", label: "dana-whitfield-demo" };
const DEC_3 = Date.UTC(2026, 11, 3, 12);
const keys = (list: readonly Readonly<{ key: string }>[]) => list.map((identifier) => identifier.key);
const dOf = (event: FakeEvent) => present(event.tags).find((tag) => tag[0] === "d")?.[1];

test("messageIdentifiers: emails and profile links (any host, path /in/<handle>) in text order, deduped, at most 3", () => {
  const text = "Meet Jane@Acme.com (https://uk.example.com/in/Dana-Whitfield-Demo/?trk=x), also www.example.com/in/dana-whitfield-demo, "
    + "<mailto:sam@example.org>, [Lee](http://people.example.net/in/lee-park). And jane@acme.com again; zed@example.com.";
  assert.deepEqual(keys(messageIdentifiers(text)), ["email:jane@acme.com", DANA.key, "email:sam@example.org"]);
  assert.equal(MESSAGE_MAX_IDENTIFIERS, 3);
  assert.deepEqual(keys(messageIdentifiers("[Lee](https://www.example.net/in/lee-park) example.com/in/kim_s. ok")), ["profile:lee-park", "profile:kim_s"]);
  assert.equal(messageIdentifiers("see https://www.example.net/in/lee-park")[0].value, "https://www.example.net/in/lee-park", "sent as pasted");
  assert.deepEqual(messageIdentifiers("lee@x.io")[0], { kind: "email", value: "lee@x.io", key: "email:lee@x.io", label: "lee@x.io" });
});

test("messageIdentifiers: code, other pages, addresses inside links and the viewer's own email are skipped", () => {
  const text = "`ana@code.io` and\n```\nbob@block.io example.com/in/in-code\n```\n~~~\ncy@tilde.io\n~~~\n"
    + "https://www.example.com/company/acme https://example.com/in/dana-whitfield-demo/details/experience/ example.com/posts/x "
    + "https://example.com/?u=dan@link.io me@acme.com plain@ok.io";
  assert.deepEqual(keys(messageIdentifiers(text, { ownEmails: new Set(["me@acme.com"]) })), ["email:plain@ok.io"]);
  assert.deepEqual(messageIdentifiers("```\nan unclosed block mentions eve@x.io"), []);
  for (const nothing of ["", null, undefined, 42, "no people here", "@channel please", "just-a-handle"]) assert.deepEqual(messageIdentifiers(nothing), []);
});

test("ownEmailsFrom, personKey and the panel target", () => {
  const profile = (created_at: number, content: object) => ({ kind: 0, pubkey: ME, created_at, tags: [], content: JSON.stringify(content) });
  assert.deepEqual([...ownEmailsFrom([profile(1, { email: "old@acme.com" }), profile(2, { email: "Me@Acme.com", nip05: "me@buzz.example" })], ME)], ["me@acme.com", "me@buzz.example"]);
  assert.deepEqual([...ownEmailsFrom([profile(1, { nip05: "_@acme.com" }), { kind: 0, pubkey: ALICE, created_at: 5, content: "{\"email\":\"a@b.co\"}" }], ME)], []);
  assert.equal(personPanelTarget(DANA.key), "enrichlayer.enrich:person:profile:dana-whitfield-demo");
  assert.equal(personKey(personPanelTarget(DANA.key)), DANA.key);
  assert.equal(personKey("email:jane@acme.com"), "email:jane@acme.com");
  for (const bad of ["email:not-an-email", "profile:a/b", "enrichlayer.enrich:person:", "other:x", "email:JANE@acme.com", undefined]) assert.equal(personKey(bad), null, String(bad));
});

// ---- The accessory and the panel against fake Buzz APIs ----

function fakeRelay(events: readonly FakeEvent[] = []) {
  let clock = 1_800_000_000;
  let next = 0;
  const store: StoredEvent[] = events.map((event) => ({ id: `seed-${next++}`, ...event }));
  const sent: OutboxInput[] = [];
  const reads: ReadFilters[] = [];
  const matches = (filter: ReadFilters[number], event: FakeEvent) => (!filter.kinds || listed(filter.kinds, event.kind)) && (!filter.authors || listed(filter.authors, event.pubkey))
    && (!filter["#d"] || listed(filter["#d"], dOf(event)));
  const read = async (filters: ReadFilters) => { reads.push(filters); return store.filter((event) => filters.some((filter) => matches(filter, event))); };
  const session = {
    viewer: ME,
    outbox: {
      supports: (kind: number) => kind === TEAM_KIND,
      send: async (input: OutboxInput) => {
        sent.push(input);
        store.push({ ...input, id: `sent-${next++}`, pubkey: ME, created_at: ++clock });
        return "ok";
      },
    },
    read,
    readRemote: read,
  };
  return { session, sent, reads };
}

/** How a test sets up the fake Buzz: its relay, how the host answers, whether a panel opens beside the conversation, its navigation. */
type FakeOptions = Readonly<{ relay?: ReturnType<typeof fakeRelay>; respond?: (req: HostRequest) => unknown; requestOpen?: ((request: OpenRequest) => boolean) | null; navigation?: object }>;
/** A request to open a panel beside a conversation, as the fake records it. */
type OpenRequest = Readonly<{ target: string; channelId?: string; rootId?: string }>;
/** The fake panels and conversation services, whose register calls a test may replace or remove. */
type FakePanels = { register?: (panel: RegisteredPanel) => unknown; requestOpen?: (request: OpenRequest) => boolean; useTabTitle: () => void };
type FakeConversation = { registerAccessory: (accessory: Accessory) => unknown; registerLink?: (renderer: LinkRenderer) => unknown };
function fakeBuzz({ relay = fakeRelay(), respond = () => ({ status: 200, body: JSON.stringify(fixture) }), requestOpen = () => true, navigation }: FakeOptions = {}) {
  const registered: Pick<Registered, "pages" | "panels" | "accessories"> = { pages: [], panels: [], accessories: [] };
  const requests: HostRequest[] = [];
  const opened: OpenRequest[] = [];
  const navigated: Readonly<{ params?: Readonly<Record<string, string>> }>[] = [];
  const connection = { status: "ready", scope: "community:me", session: relay.session };
  const panels: FakePanels = {
    register: (panel: RegisteredPanel) => registered.panels.push(panel),
    ...(requestOpen ? { requestOpen: (request: OpenRequest) => { opened.push(request); return requestOpen(request); } } : {}),
    useTabTitle: () => {},
  };
  const conversation: FakeConversation = { registerAccessory: (accessory: Accessory) => registered.accessories.push(accessory) };
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req: HostRequest) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: () => {}, addInstructions: () => {} },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page) },
    panels,
    conversation,
    navigation: navigation ?? { open: async (target: Readonly<{ params?: Readonly<Record<string, string>> }>) => { navigated.push(target); return { ok: true }; } },
  };
  return { ctx, registered, requests, opened, navigated, relay };
}

function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div><div id=panel></div></body></html>", { url: "https://buzz.test/" });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
  return { dom, restore() { for (const k of names) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

/** Applies the plugin and draws its message accessory under one message. */
type Buzz = ReturnType<typeof fakeBuzz>;
async function renderMessage(buzz: Buzz, dom: JSDOM, content: string, props: object = {}) {
  apply(host(buzz.ctx));
  const accessory = buzz.registered.accessories.find((item) => item.placement === "message");
  assert.ok(accessory, "a message accessory is registered");
  const root = createRoot(present(dom.window.document.getElementById("root")));
  await act(async () => root.render(h(accessory.component, { channelId: "chan-1", message: { id: "m1", content }, canOpen: () => true, open: () => false, ...props })));
  await flush();
  const doc = dom.window.document;
  const buttons = () => [...doc.querySelectorAll("[data-el-enrich-message] button")].map(htmlElement);
  const click = async (button: Element) => { await act(async () => button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }))); await flush(); };
  return { root, doc, buttons, click };
}
async function renderPanel(buzz: Buzz, dom: JSDOM, target: string) {
  const panel = buzz.registered.panels.find((item) => item.matches(target));
  assert.ok(panel, `a panel handles ${target}`);
  const root = createRoot(present(dom.window.document.getElementById("panel")));
  await act(async () => root.render(h(panel.component, { target, close: () => {} })));
  await flush();
  return { root, panel: present(dom.window.document.getElementById("panel")) };
}

test("accessory: no buttons without a saved Enrich Layer key, and nothing is read or requested", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz();
    const { root, buttons } = await renderMessage(buzz, dom, "Ping jane@acme.com and example.com/in/dana-whitfield-demo");
    assert.equal(buttons().length, 0);
    assert.equal(dom.window.document.querySelector("[data-el-enrich-message]"), null);
    assert.deepEqual([buzz.requests.length, buzz.relay.reads.length], [0, 0]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("accessory without registerLink: up to 3 people (no email's company), each [Enrich <identifier>], and nothing runs until a click", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz();
    const { root, buttons } = await renderMessage(buzz, dom, "a@x.io b@x.io example.com/in/dana-whitfield-demo d@x.io `code@x.io`");
    assert.deepEqual(buttons().map((b) => b.getAttribute("aria-label")), ["Enrich a@x.io with Enrich Layer", "Enrich b@x.io with Enrich Layer", "Enrich dana-whitfield-demo with Enrich Layer"], "an email's company is not under the message");
    assert.deepEqual(buttons().map((b) => b.dataset.state), ["idle", "idle", "idle"]);
    assert.deepEqual(buttons().map((b) => [b.textContent, b.querySelectorAll("svg").length]), [["[Enrich a@x.io]", 1], ["[Enrich b@x.io]", 1], ["[Enrich dana-whitfield-demo]", 1]], "bracketed text naming each, the logomark before the word");
    assert.equal(buttons()[2].title, "Enrich dana-whitfield-demo with Enrich Layer");
    await flush();
    assert.equal(buzz.requests.length, 0, "no Enrich Layer request");
    assert.deepEqual(buzz.relay.reads, [[{ kinds: [0], authors: [ME], limit: 1 }]], "only the viewer's own Buzz profile, for their own email");
    assert.equal(buzz.opened.length + buzz.navigated.length, 0, "no panel or page opened");
    assert.equal(globalThis.localStorage.getItem(HISTORY_STORAGE), null);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("accessory: company website links get an [Enrich] button (platforms and profile links do not); a click looks the company up where it is and opens nothing", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ respond: () => ({ status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: null }) }) });
    const { root, buttons } = await renderMessage(buzz, dom, "Pricing at https://northwind.example/pricing, demo on https://youtube.com/watch?v=1, https://bit.ly/x");
    assert.deepEqual(buttons().map((b) => b.getAttribute("aria-label")), ["Enrich northwind.example with Enrich Layer"]);
    assert.deepEqual(buttons().map((b) => [b.textContent, b.querySelectorAll("svg").length]), [["[Enrich]", 1]], "one link alone: just [Enrich]");
    await act(async () => buttons()[0].dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.equal(buzz.requests[0].url, "https://enrichlayer.com/api/v2/company/resolve?company_domain=northwind.example", "the click resolves the root domain (2 credits)");
    assert.equal(buzz.requests.length, 1, "one request: nothing found, so no full profile");
    assert.equal(buzz.opened.length + buzz.navigated.length, 0, "nothing opens: the bracket shows the lookup");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("accessory: a company with its full profile kept gets [View], tooltip View <company> in Enrich Layer", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example", at: DEC_3, company: { name: "Northwind Traders" }, profile: { name: "Northwind Traders" } }]));
    const buzz = fakeBuzz();
    const { root, buttons, click } = await renderMessage(buzz, dom, "Pricing at https://northwind.example/pricing");
    assert.deepEqual(buttons().map((b) => [htmlElement(b).dataset.state, b.textContent, htmlElement(b).title, b.getAttribute("aria-label"), b.querySelectorAll("svg").length]),
      [["done", "[View]", "View Northwind Traders in Enrich Layer", "View Northwind Traders in Enrich Layer", 1]]);
    await click(buttons()[0]);
    assert.equal(buzz.requests.length, 0);
    assert.match(JSON.stringify([...buzz.opened, ...buzz.navigated]), /company:northwind\.example/);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("accessory: with several people or companies each link names its identifier, [View <identifier>] once looked up", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_3, sections: "all", profile: { fullName: "Old Lookup" } }]));
    const buzz = fakeBuzz();
    const { root, buttons } = await renderMessage(buzz, dom, "Ask old@example.com or new@example.com, both at https://northwind.example");
    assert.deepEqual(buttons().map((b) => [b.textContent, b.title]), [
      ["[View old@example.com]", "View Old Lookup in Enrich Layer"],
      ["[Enrich new@example.com]", "Enrich new@example.com with Enrich Layer"],
      ["[Enrich northwind.example]", "Enrich northwind.example with Enrich Layer"],
    ]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

/** Enrich Layer answering company lookups: the resolve endpoint (2 credits) answers the page of paradigm.xyz and none for other websites; the Company API (1 credit) gives the full profile. */
const PARADIGM_PAGE = "https://www.example.com/company/paradigm";
const companyApi = (req: HostRequest) => {
  const url = new URL(req.url);
  if (url.pathname.endsWith("/company/resolve")) return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: url.searchParams.get("company_domain") === "paradigm.xyz" ? PARADIGM_PAGE : null }) };
  const body = url.pathname === "/v3/company" ? { name: "Paradigm", tagline: "Research-driven crypto investment" }
    : [{ companyName: "Paradigm", domain: { resolved: "paradigm.com", original: "paradigm.com", alternatives: [] }, industry: "Software" }];
  return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "1" }, body: JSON.stringify(body) };
};

test("company: [Enrich] under a message finds the company through the resolve endpoint and gets its full profile where it is; [View] then opens its panel", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ respond: companyApi });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Meet the team at https://paradigm.xyz");
    assert.deepEqual(buttons().map((b) => [b.textContent, b.title]), [["[Enrich]", "Enrich paradigm.xyz with Enrich Layer"]]);
    await click(buttons()[0]);
    await flush();
    assert.equal(buzz.opened.length, 0, "the click opens nothing");
    assert.deepEqual(buzz.requests.map((r) => new URL(r.url).pathname), ["/api/v2/company/resolve", "/v3/company"], "the company lookup, then the full profile");
    const saved = parsed<readonly SavedCompany[]>(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE) ?? "[]");
    assert.deepEqual(saved.map((entry) => entry.key), ["company:paradigm.xyz"]);
    assert.deepEqual([buttons()[0].textContent, buttons()[0].title], ["[View]", "View Paradigm in Enrich Layer"]);
    await click(buttons()[0]);
    assert.equal(buzz.opened.length, 1, "[View] opens the company beside the conversation");
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, buzz.opened[0].target);
    assert.match(panel.textContent, /Paradigm/);
    assert.doesNotMatch(panel.textContent, /No company found/);
    assert.match(panel.textContent, /Used 3 credits/, "the profile's credit plus the lookup's");
    assert.equal(buzz.requests.length, 2, "the panel asks nothing more");
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("company: a failed search says why and offers Retry (never No company found); Retry finds it and saves it", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let down = true;
    const buzz = fakeBuzz({ respond: (req) => { if (down) throw new Error("offline"); return companyApi(req); } });
    apply(host(buzz.ctx));
    const { root, panel } = await renderPanel(buzz, dom, personPanelTarget("company:paradigm.xyz"));
    await flush();
    assert.equal(panel.querySelector("[data-company-error] strong")?.textContent, "Could not reach Enrich Layer");
    assert.doesNotMatch(panel.textContent, /No company found/);
    assert.equal(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE), null);
    down = false;
    const retry = present(panel.querySelector("[data-retry] button, button[data-retry]"));
    assert.ok(retry, "Retry");
    await act(async () => retry.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.match(panel.textContent, /Paradigm/);
    assert.deepEqual(parsed<readonly SavedCompany[]>(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE)).map((entry) => entry.key), ["company:paradigm.xyz"]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("company: a not found from an earlier session does not stick; opening the panel again searches again", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const empty = () => ({ status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: null }) });
    const earlier = fakeBuzz({ respond: empty });
    apply(host(earlier.ctx));
    const first = await renderPanel(earlier, dom, personPanelTarget("company:paradigm.xyz"));
    await flush();
    assert.match(first.panel.textContent, /No company found/);
    assert.match(first.panel.textContent, /No company with the website paradigm\.xyz was found\./);
    await act(async () => first.root.unmount());
    const later = fakeBuzz({ respond: companyApi });
    apply(host(later.ctx));
    const again = await renderPanel(later, dom, personPanelTarget("company:paradigm.xyz"));
    await flush();
    assert.match(again.panel.textContent, /Paradigm/);
    assert.doesNotMatch(again.panel.textContent, /No company found/);
    assert.deepEqual(parsed<readonly SavedCompany[]>(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE)).map((entry) => entry.key), ["company:paradigm.xyz"]);
    await act(async () => again.root.unmount());
  } finally {
    restore();
  }
});

test("company: a company whose full profile is in the history is [View] from a link to any of its domains or a subdomain, and its panel shows it without a search", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:paradigm.xyz", at: DEC_3,
      company: { name: "Paradigm", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: ["paradigm.co"] } }, profile: { name: "Paradigm" } }]));
    const buzz = fakeBuzz({ respond: companyApi });
    const { root, buttons } = await renderMessage(buzz, dom, "Login at https://app.paradigm.xyz/login or https://www.paradigm.co");
    assert.deepEqual(buttons().map((b) => [b.textContent, b.title]), [
      ["[View app.paradigm.xyz]", "View Paradigm in Enrich Layer"], ["[View paradigm.co]", "View Paradigm in Enrich Layer"]]);
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, personPanelTarget("company:app.paradigm.xyz"));
    assert.match(panel.textContent, /Paradigm/);
    assert.equal(buzz.requests.length, 0, "no search");
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("accessory style: one line of bracketed caption text in Buzz's subtle colour, no chip or border; danger tone on failure", () => {
  const rule = (selector: string) => ENRICH_CSS.split("\n").find((line) => line.includes(`[data-el-enrich-message]${selector ? ` ${selector}` : ""} {`)) ?? "";
  assert.match(rule(""), /font-size: var\(--text-caption, \.75rem\); line-height: 1\.25;/);
  assert.match(rule(""), /margin: var\(--space-half, \.125rem\) 0 0;/, "as little height as it can");
  assert.match(rule("button"), /padding: 0; border: 0;[^}]*background: none; color: var\(--text-subtle\)/);
  assert.match(rule("button:hover"), /text-decoration: underline/);
  assert.match(rule("button[data-state=failed]"), /color: var\(--text-danger\)/);
  assert.doesNotMatch(ENRICH_CSS, /\[data-el-enrich-message\][^{]*svg/, "no icon but the bracket's logomark");
});

test("accessory: the viewer's own email (from their Buzz profile) gets no button; messages Buzz does not show as prose get none", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const relay = fakeRelay([{ kind: 0, pubkey: ME, created_at: 1, tags: [], content: JSON.stringify({ display_name: "Me", email: "me@acme.com" }) }]);
    const buzz = fakeBuzz({ relay });
    const first = await renderMessage(buzz, dom, "Mail me@acme.com or jane@acme.com");
    assert.deepEqual(first.buttons().map((b) => b.getAttribute("aria-label")), ["Enrich jane@acme.com with Enrich Layer"]);
    await act(async () => first.root.unmount());
    const accessory = buzz.registered.accessories[0].component;
    const root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(accessory, { channelId: "chan-1", message: { id: "m2", content: "jane@acme.com", diff: {} }, open: () => false })));
    assert.equal(dom.window.document.querySelector("[data-el-enrich-message]"), null);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("click: a person in the Personal history opens beside the conversation at once, with no Enrich Layer request", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_3, sections: "all", profile: { fullName: "Old Lookup" } }]));
    const buzz = fakeBuzz();
    const { root, buttons, click } = await renderMessage(buzz, dom, "Ask old@example.com", { threadRootId: "root-1" });
    assert.deepEqual([buttons()[0].textContent, buttons()[0].dataset.state, buttons()[0].title, buttons()[0].getAttribute("aria-label")],
      ["[View]", "done", "View Old Lookup in Enrich Layer", "View Old Lookup in Enrich Layer"], "already [View] before a click");
    await click(buttons()[0]);
    assert.equal(buzz.requests.length, 0);
    assert.deepEqual(buzz.opened, [{ target: "enrichlayer.enrich:person:email:old@example.com", channelId: "chan-1", rootId: "root-1" }]);
    assert.equal(buttons()[0].textContent, "[View]");
    assert.equal(buttons()[0].dataset.state, "done");
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, buzz.opened[0].target);
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Old Lookup");
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("click: a person the team looked up opens from their shared lookup, with no Enrich Layer request and nothing added to Personal", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const shared = { ...lookupEvent({ ...DANA, at: DEC_3, profile: fixture, sections: "all" }), pubkey: ALICE, created_at: Math.floor(DEC_3 / 1000) };
    const buzz = fakeBuzz({ relay: fakeRelay([shared]) });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Her profile: https://www.example.com/in/dana-whitfield-demo/");
    await click(buttons()[0]);
    await flush();
    assert.equal(buzz.requests.length, 0);
    assert.deepEqual([buttons()[0].textContent, buttons()[0].title], ["[View]", "View Dana Whitfield in Enrich Layer"]);
    assert.equal(buzz.opened.length, 0, "[Enrich] opens nothing");
    await click(buttons()[0]);
    assert.equal(buzz.opened[0].target, personPanelTarget(DANA.key));
    assert.equal(buzz.relay.sent.length, 0, "nothing republished");
    assert.equal(globalThis.localStorage.getItem(HISTORY_STORAGE), null);
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, buzz.opened[0].target);
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Whitfield");
    assert.ok(panel.querySelector('[data-source="team"]'));
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("click: someone nobody looked up is requested once, enriching then [View], saved to Personal and shared", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let answer: (() => void) | undefined;
    const buzz = fakeBuzz({ respond: () => new Promise((resolve) => { answer = () => resolve({ status: 200, body: JSON.stringify(fixture) }); }) });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Try jane@acme.com");
    await click(buttons()[0]);
    assert.deepEqual([buttons()[0].textContent, buttons()[0].dataset.state, buttons()[0].getAttribute("aria-label")], ["[Enriching…]", "looking", "Enriching jane@acme.com"]);
    assert.equal(buttons()[0].getAttribute("aria-busy"), "true");
    assert.equal(buzz.opened.length, 0, "the panel does not open: the bracket shows the lookup");
    await click(buttons()[0]); // a second click while it runs does nothing
    assert.equal(buzz.opened.length, 0);
    assert.equal(buzz.requests.length, 1);
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("email"), "jane@acme.com");
    await act(async () => present(answer)());
    await flush();
    assert.deepEqual([buttons()[0].textContent, buttons()[0].title], ["[View]", "View Dana Whitfield in Enrich Layer"]);
    const stored = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.deepEqual(stored.map((entry) => [entry.key, entry.private ?? false]), [["email:jane@acme.com", false]]);
    assert.deepEqual(buzz.relay.sent.map(dOf), [TEAM_LOOKUP_D + "email:jane@acme.com", TEAM_INDEX_D], "shared with the team");
    await click(buttons()[0]);
    assert.deepEqual(buzz.opened.map((item) => item.target), [personPanelTarget("email:jane@acme.com")], "[View] opens the person beside the conversation");
    assert.equal(buzz.requests.length, 1, "opening it asks nothing");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("link menu: profile and company website links offer Enrich profile; social, platform and non-web links do not", () => {
  assert.equal(webLinkKey("https://www.example.com/in/dana-whitfield-demo/"), "profile:dana-whitfield-demo");
  assert.equal(webLinkKey("https://www.acme.com/about"), "company:acme.com");
  for (const none of ["https://github.com/acme", "https://x.com/acme", "https://docs.google.com/x", "mailto:jane@acme.com", "acme.com", "", null]) {
    assert.equal(webLinkKey(none), null, String(none));
  }
  const buzz = fakeBuzz();
  apply(host(buzz.ctx));
  const panel = present(buzz.registered.panels.find((item) => item.id === "person"));
  assert.equal(present(panel.linkMenu).label, "Enrich profile");
  assert.equal(typeof present(panel.linkMenu).icon, "function");
  assert.ok(panel.matches("https://www.example.com/in/dana-whitfield-demo/"));
  assert.ok(panel.matches("https://acme.com/pricing"));
  assert.ok(panel.matches(personPanelTarget("email:jane@acme.com")), "its own targets still");
  assert.equal(panel.matches("https://github.com/acme"), false);
  assert.equal(panel.matches(personPanelTarget("nonsense")), false);
  // A Buzz that refuses linkMenu still gets the panel.
  const older = fakeBuzz();
  const register = present(older.ctx.panels.register);
  older.ctx.panels.register = (item: RegisteredPanel) => { if ("linkMenu" in item) throw new Error("unknown field"); register(item); };
  apply(host(older.ctx));
  assert.ok(present(older.registered.panels.find((item) => item.id === "person")).matches("https://acme.com"));
});

test("registrations: a register call Buzz rejects fails activation (shown in Settings and plugin_status); only the link menu field is retried without", () => {
  const refusal = new Error("A panel needs an id, title, matcher, and component");
  const panels = fakeBuzz();
  panels.ctx.panels.register = () => { throw refusal; };
  assert.throws(() => apply(host(panels.ctx)), refusal, "a panel refused with and without its link menu");
  const links = fakeBuzz();
  links.ctx.conversation.registerLink = () => { throw new Error("A link renderer needs an id"); };
  assert.throws(() => apply(host(links.ctx)), /A link renderer needs an id/);
  const accessories = fakeBuzz();
  accessories.ctx.conversation.registerAccessory = () => { throw new Error("An accessory needs a placement"); };
  assert.throws(() => apply(host(accessories.ctx)), /An accessory needs a placement/);
  // A Buzz without link renderers or panels is not an error: Enrich Layer works from its page there.
  const bare = fakeBuzz();
  Reflect.deleteProperty(bare.ctx.panels, "register");
  assert.doesNotThrow(() => apply(host(bare.ctx)));
  assert.equal(bare.registered.pages.length, 1);
});

test("link menu: a profile link opens the panel and runs the message button's lookup (once), looking from the first frame", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let answer: (() => void) | undefined;
    const buzz = fakeBuzz({ respond: () => new Promise((resolve) => { answer = () => resolve({ status: 200, body: JSON.stringify(fixture) }); }) });
    apply(host(buzz.ctx));
    const url = "https://www.example.com/in/dana-whitfield-demo/";
    const { root, panel } = await renderPanel(buzz, dom, url);
    assert.ok(panel.querySelector('.el-enrich-loader[role=status][aria-label="Enriching dana-whitfield-demo"]'), "shown enriching");
    assert.equal(buzz.requests.length, 1);
    assert.match(present(new URL(buzz.requests[0].url).searchParams.get("profile")), /dana-whitfield-demo/);
    await act(async () => present(answer)());
    await flush();
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Whitfield");
    assert.deepEqual(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE)).map((entry) => entry.key), ["profile:dana-whitfield-demo"]);
    await act(async () => root.unmount());
    // Opened again: from the history, nothing asked.
    const again = await renderPanel(buzz, dom, url);
    assert.equal(buzz.requests.length, 1);
    await act(async () => again.root.unmount());
  } finally {
    restore();
  }
});

test("click: a failed lookup shows [Retry] in the danger tone; Retry asks again where it is", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let status = 500;
    const buzz = fakeBuzz({ respond: () => ({ status, body: status === 200 ? JSON.stringify(fixture) : "{}" }) });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Try jane@acme.com");
    await click(buttons()[0]);
    await flush();
    assert.equal(buttons()[0].textContent, "[Retry]", "one email alone: no company follows it");
    assert.equal(buttons()[0].dataset.state, "failed");
    assert.equal(buttons()[0].getAttribute("aria-label"), "Retry jane@acme.com");
    assert.equal(buttons()[0].title, "Retry jane@acme.com");
    status = 200;
    await click(buttons()[0]);
    await flush();
    assert.equal(buzz.requests.length, 2);
    assert.equal(buttons()[0].textContent, "[View]");
    assert.equal(buzz.opened.length + buzz.navigated.length, 0, "neither [Enrich] nor [Retry] opens anything");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("click: without a panel beside the conversation, the Enrich page opens with that person selected", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_3, sections: "all", profile: { fullName: "Old Lookup" } }]));
    const buzz = fakeBuzz({ requestOpen: null });
    const opens: string[] = [];
    const { root, buttons, click } = await renderMessage(buzz, dom, "Ask old@example.com", { open: (target: string) => { opens.push(target); return false; } });
    await click(buttons()[0]);
    assert.deepEqual(opens, [personPanelTarget("email:old@example.com")], "the accessory's own open is tried first");
    assert.deepEqual(buzz.navigated, [{ version: 1, kind: "plugin", pluginId: "enrichlayer.enrich", pageId: "enrich", params: { person: "email:old@example.com" } }]);
    const page = buzz.registered.pages[0];
    assert.equal(present(page.route).validate({ person: "email:old@example.com" }), true);
    assert.equal(present(page.route).validate({ person: "nope" }), false);
    await act(async () => root.unmount());
    const pageRoot = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => pageRoot.render(h(page.component, { navigation: { target: { route: { params: buzz.navigated[0].params } } } })));
    await flush();
    assert.equal(dom.window.document.querySelector(".el-enrich-detail-head h1")?.textContent, "Old Lookup");
    await act(async () => pageRoot.unmount());
  } finally {
    restore();
  }
});

// ---- More than one copy of the plugin, reads and requests that never answer, and people already looked up ----

/** Lets React and pending promises settle without setTimeout (mocked in the timeout tests). */
const settle = () => act(async () => { for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setImmediate(resolve)); });
const press = async (dom: JSDOM, button: Element) => { await act(async () => button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }))); await settle(); };

test("createHistory with events: a write in one store re-reads the others (HISTORY_EVENT), as does a storage event; dispose stops it", () => {
  const { dom, restore } = installDom();
  try {
    const one = createHistory(globalThis.localStorage, { events: dom.window });
    const other = createHistory(globalThis.localStorage, { events: dom.window });
    assert.deepEqual(other.list(), [], "read (and cached) before the write");
    let heard = 0;
    other.subscribe(() => { heard += 1; });
    let seen = 0;
    dom.window.addEventListener(HISTORY_EVENT, () => { seen += 1; });
    one.put(DANA, { fullName: "Dana Whitfield" }, DEC_3);
    assert.deepEqual([heard, seen, present(other.get(DANA.key)?.profile).fullName], [1, 1, "Dana Whitfield"]);
    globalThis.localStorage.setItem(HISTORY_STORAGE, "[]"); // as another window writing it
    dom.window.dispatchEvent(new dom.window.StorageEvent("storage", { key: HISTORY_STORAGE }));
    assert.deepEqual([heard, other.list()], [2, []]);
    other.dispose();
    one.put(DANA, { fullName: "Dana Whitfield" }, DEC_3);
    assert.equal(heard, 2, "a disposed store hears nothing");
  } finally {
    restore();
  }
});

test("two copies of the plugin in one window: a lookup from one's button shows in the other's panel", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let answer: (() => void) | undefined;
    const older = fakeBuzz({ respond: () => new Promise((resolve) => { answer = () => resolve({ status: 200, body: JSON.stringify(fixture) }); }) });
    const { root, buttons, click } = await renderMessage(older, dom, "Her profile: example.com/in/dana-whitfield-demo");
    const newer = fakeBuzz();
    apply(host(newer.ctx)); // Buzz applied an update while the older copy's buttons were still drawn
    await click(buttons()[0]);
    const { root: panelRoot, panel } = await renderPanel(newer, dom, personPanelTarget("profile:dana-whitfield-demo"));
    assert.equal(panel.querySelector(".el-enrich-detail-head h1"), null);
    await act(async () => present(answer)());
    await flush();
    assert.equal(panel.querySelector(".el-enrich-detail-head h1")?.textContent, "Dana Whitfield", "the other copy re-read the history");
    assert.equal(buttons()[0].textContent, "[View]");
    assert.equal(older.requests.length + newer.requests.length, 1);
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("timeouts: a teammate's lookup whose people read never answers opens after the relay read times out (8 s)", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const shared = { ...lookupEvent({ ...DANA, at: DEC_3, profile: fixture, sections: "all" }), pubkey: ALICE, created_at: Math.floor(DEC_3 / 1000) };
    const relay = fakeRelay([shared]);
    const read = relay.session.read;
    relay.session.read = relay.session.readRemote = (filters: ReadFilters) => (present(filters[0].kinds).includes(0) ? new Promise(() => {}) : read(filters));
    const buzz = fakeBuzz({ relay });
    const { root, buttons } = await renderMessage(buzz, dom, "Her profile: example.com/in/dana-whitfield-demo");
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      await press(dom, buttons()[0]);
      assert.equal(buttons()[0].dataset.state, "looking");
      mock.timers.tick(8_000);
      await settle();
      assert.deepEqual([buttons()[0].dataset.state, buttons()[0].textContent, buttons()[0].title], ["done", "[View]", "View Dana Whitfield in Enrich Layer"]);
      assert.equal(buzz.requests.length, 0);
    } finally {
      mock.timers.reset();
    }
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("timeouts: an Enrich Layer request that never answers fails after LOOKUP_TIMEOUT_MS, with Retry on the button and the reason in the panel", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const buzz = fakeBuzz({ respond: () => new Promise(() => {}) });
    const { root, buttons } = await renderMessage(buzz, dom, "Her profile: example.com/in/dana-whitfield-demo");
    assert.equal(LOOKUP_TIMEOUT_MS, 60_000);
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      await press(dom, buttons()[0]);
      assert.equal(buzz.requests.length, 1);
      const { root: panelRoot, panel } = await (async () => {
        const target = personPanelTarget("profile:dana-whitfield-demo");
        const item = present(buzz.registered.panels.find((candidate) => candidate.matches(target)));
        const panelRoot = createRoot(present(dom.window.document.getElementById("panel")));
        await act(async () => panelRoot.render(h(item.component, { target, close: () => {} })));
        await settle();
        return { root: panelRoot, panel: present(dom.window.document.getElementById("panel")) };
      })();
      assert.ok(panel.querySelector('[role=status][aria-label="Enriching dana-whitfield-demo"]'));
      mock.timers.tick(LOOKUP_TIMEOUT_MS - 1);
      await settle();
      assert.equal(buttons()[0].dataset.state, "looking");
      mock.timers.tick(1);
      await settle();
      assert.deepEqual([buttons()[0].dataset.state, buttons()[0].title], ["failed", "Retry dana-whitfield-demo"]);
      assert.equal(panel.querySelector('[role=alert][data-error="timeout"] strong')?.textContent, "Enrich Layer took too long");
      assert.equal(panel.querySelector(".el-enrich-loader"), null, "no loading left");
      await act(async () => panelRoot.unmount());
    } finally {
      mock.timers.reset();
    }
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("click: someone already in Personal from before every section was asked for opens at once ([View]) and is asked again behind it", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_3, profile: { ...fixture, fullName: "Dana Old" } }]));
    let answer: (() => void) | undefined;
    const buzz = fakeBuzz({ respond: () => new Promise((resolve) => { answer = () => resolve({ status: 200, body: JSON.stringify(fixture) }); }) });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Her profile: example.com/in/dana-whitfield-demo");
    assert.deepEqual([buttons()[0].dataset.state, buttons()[0].textContent, buttons()[0].title], ["done", "[View]", "View Dana Old in Enrich Layer"], "before any click");
    await click(buttons()[0]);
    assert.equal(buzz.opened.length, 1, "opened at once");
    assert.equal(buzz.requests.length, 1, "every section asked for once, in the background");
    assert.deepEqual([buttons()[0].dataset.state, buttons()[0].getAttribute("aria-busy")], ["done", null], "never shown as looking up");
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, buzz.opened[0].target);
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Old");
    assert.equal(panel.querySelector(".el-enrich-skeleton"), null, "no loading skeleton");
    assert.equal(panel.querySelector(".el-enrich-links [role=status]")?.textContent, "Updating…");
    assert.equal(buzz.requests.length, 1, "the panel does not ask again");
    await act(async () => present(answer)());
    await flush();
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Whitfield", "swapped in");
    assert.equal(panel.querySelector(".el-enrich-links [role=status]"), null);
    assert.equal(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].sections, "all");
    assert.equal(buttons()[0].title, "View Dana Whitfield in Enrich Layer");
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("click: a failed ask for every section keeps the older profile, quietly", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_3, profile: { ...fixture, fullName: "Dana Old" } }]));
    const buzz = fakeBuzz({ respond: () => ({ status: 500, body: "{}" }) });
    const { root, buttons, click } = await renderMessage(buzz, dom, "Her profile: example.com/in/dana-whitfield-demo");
    await click(buttons()[0]);
    const { root: panelRoot, panel } = await renderPanel(buzz, dom, buzz.opened[0].target);
    assert.equal(buzz.requests.length, 1);
    assert.equal(buttons()[0].dataset.state, "done");
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Old");
    assert.equal(panel.querySelector("[role=alert]"), null);
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});
