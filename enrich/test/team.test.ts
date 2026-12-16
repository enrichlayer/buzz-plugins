// Team lookups: sharing each lookup through the community relay, the Team list, reuse before asking Enrich Layer,
// and the panel's Refresh, against fakes of Buzz's APIs (host, relay session with outbox and reads, panels).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import {
  apply, COMPANY_HISTORY_STORAGE, ENRICH_CSS, HISTORY_STORAGE, KEY_STORAGE, VIEW_STORAGE, TEAM_KIND, TEAM_LOOKUP_D, TEAM_INDEX_D, TEAM_EVENT_MAX_BYTES,
  lookupEvent, indexEvent, teamRows, parseLookupEvent, teamProfile, dayOf,
  ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, TEAM_SHARE_REFUSED_STORAGE, TEAM_D_PREFIX, isTeamEvent, VERSION,
} from "./plugin.ts";
import { anchorElement, detailsElement, host, htmlElement, listed, parsed, present } from "./support.ts";
import type { PanelWorkspaceProps } from "../src/standard/host.ts";
import type { HostRequest } from "@buzz/author";
import type { IdentifierFields, OutboxInput, PersonEntry, PersonProfile } from "../src/types.ts";
import type { AgentInstructions } from "../src/standard/host.ts";
import type { Answer, FakeEvent, ReadFilters, Registered, RegisteredPage, Saved, StoredEvent, Tool } from "./support.ts";

/** A shared lookup or a person's list as a relay event carries it (its content), as far as these tests read it. */
type TeamBody = Readonly<{
  key: string; via: string; sections?: string; durationMs?: number;
  profile: Readonly<Record<string, unknown>> & Readonly<{ fullName?: string; experience?: unknown; contactInformation?: object }>;
  summary: Readonly<{ name: string }>;
  lookups: readonly Readonly<{ key: string; name: string }>[];
}>;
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
// a fixture recorded from the API: a PersonProfile
const fullFixture = JSON.parse(readFileSync(new URL("./fixtures/person-full.json", import.meta.url), "utf8")) as PersonProfile;
const h = React.createElement;
const ME = "a".repeat(64);
const ALICE = "b".repeat(64);
const BOB = "c".repeat(64);
const DANA: IdentifierFields = { key: "profile:dana-whitfield-demo", kind: "profile", value: "https://www.example.com/in/dana-whitfield-demo/", label: "dana-whitfield-demo" };
const DEC_1 = Date.UTC(2026, 11, 1, 12);
const DEC_3 = Date.UTC(2026, 11, 3, 12);

const dOf = (event: FakeEvent) => present(event.tags).find((tag) => tag[0] === "d")?.[1];

/** A community relay as a plugin sees it: kind 30315 replaced per (author, d), reads by kinds, authors and #d. */
function fakeRelay(events: readonly FakeEvent[] = []) {
  let clock = 1_800_000_000;
  let next = 0;
  const store: StoredEvent[] = events.map((event) => ({ id: `seed-${next++}`, ...event }));
  const sent: OutboxInput[] = [];
  const reads: ReadFilters[] = [];
  const matches = (filter: ReadFilters[number], event: FakeEvent) => (!filter.kinds || listed(filter.kinds, event.kind)) && (!filter.authors || listed(filter.authors, event.pubkey))
    && (!filter["#d"] || listed(filter["#d"], dOf(event)));
  const session = {
    viewer: ME,
    relayAuthor: "d".repeat(64),
    outbox: {
      supports: (kind: number) => kind === TEAM_KIND || kind === 9,
      send: async (input: OutboxInput) => {
        sent.push(input);
        const event = { ...input, id: `sent-${next++}`, pubkey: ME, created_at: ++clock };
        const same = store.findIndex((old) => old.kind === event.kind && old.pubkey === ME && dOf(old) === dOf(event));
        if (same >= 0) store.splice(same, 1);
        store.push(event);
        return event.id;
      },
    },
    readRemote: async (filters: ReadFilters) => { reads.push(filters); return store.filter((event) => filters.some((filter) => matches(filter, event))); },
  };
  return { session, store, sent, reads };
}

function sharedLookup(pubkey: string, identifier: IdentifierFields, at: number, profile: PersonProfile) {
  return { ...lookupEvent({ ...identifier, at, profile, sections: "all" }), pubkey, created_at: Math.floor(at / 1000) };
}
function sharedIndex(pubkey: string, entries: readonly PersonEntry[], at: number) {
  return { ...indexEvent(entries), pubkey, created_at: Math.floor(at / 1000) };
}
const profileEvent = (pubkey: string, name: string, picture: string) => ({ kind: 0, pubkey, created_at: 1, tags: [], content: JSON.stringify({ display_name: name, picture }) });

/** How a test sets up the fake Buzz: its relay, how the host answers, and Buzz's panels when the page has them. */
type FakeOptions = Readonly<{ relay?: ReturnType<typeof fakeRelay>; respond?: (req: HostRequest) => unknown; panels?: object }>;
function fakeBuzz({ relay, respond = () => ({ status: 200, body: JSON.stringify(fixture) }), panels }: FakeOptions = {}) {
  const registered: Pick<Registered, "tools" | "pages"> = { tools: {}, pages: [] };
  const requests: HostRequest[] = [];
  const connection = { status: "ready", scope: "community:me", session: relay?.session }; // stable, as Buzz's snapshot is
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req: HostRequest) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => connection },
    agents: { addTool: (tool: Tool) => { registered.tools[tool.name] = tool; }, addInstructions: (_item: AgentInstructions) => {} },
    pages: { register: (page: RegisteredPage) => registered.pages.push(page) },
    panels,
  };
  return { ctx, registered, requests };
}

function memoryStorage() {
  const data = new Map([[ASK_AGENT_STORAGE, "off"], [TEAM_SHARING_STORAGE, "on"]]);
  return { getItem: (k: string) => (data.has(k) ? data.get(k) ?? null : null), setItem: (k: string, v: unknown) => data.set(k, String(v)), removeItem: (k: string) => data.delete(k), clear: () => data.clear() };
}
function withStorage(fn: (storage: Storage) => Promise<void> | void) {
  return async () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true, writable: true });
    try { await fn(globalThis.localStorage); } finally {
      if (previous) Object.defineProperty(globalThis, "localStorage", previous); else Reflect.deleteProperty(globalThis, "localStorage");
    }
  };
}
function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div></body></html>", { url: "https://buzz.test/" });
  const keys = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"] as const;
  const previous = Object.fromEntries(keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of keys) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
  return { dom, restore() { for (const k of keys) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else Reflect.deleteProperty(globalThis, k); } dom.window.close(); } };
}
const fakePanels = { ui: {
  useSplit: () => ({ ref: null, handle: null }),
  Workspace: ({ items, value }: PanelWorkspaceProps) => h("div", { "data-workspace": "" }, items.map((item) => h("span", { key: item.id, role: "tab", "aria-selected": item.id === value }, item.label)), items.find((item) => item.id === value)?.content),
} };
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

type Buzz = ReturnType<typeof fakeBuzz>;
async function renderPage(buzz: Buzz, dom: JSDOM) {
  apply(host(buzz.ctx));
  const root = createRoot(present(dom.window.document.getElementById("root")));
  await act(async () => root.render(h(present(buzz.registered.pages[0]).component, {})));
  await flush();
  const doc = dom.window.document;
  const search = async (value: string) => {
    const input = present(doc.querySelector('input[type="search"]'));
    await act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
  };
  return { root, doc, search };
}

test("team: a lookup is published as one replaceable event per identifier plus the person's list", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const relay = fakeRelay();
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const tool = buzz.registered.tools.enrich_contact;
  const out = parsed<Answer>(await tool.call({}, {}, { identifier: "example.com/in/dana-whitfield-demo" }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(out.source, "Enrich Layer, a new lookup; saved to the owner's history and shared with their Buzz community");
  assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000", "without refresh, any cached age");
  assert.equal(buzz.requests.length, 1);
  assert.deepEqual(relay.sent.map((input) => [input.kind, dOf(input)]), [[TEAM_KIND, TEAM_LOOKUP_D + DANA.key], [TEAM_KIND, TEAM_INDEX_D]]);
  const shared = parsed<TeamBody>(present(relay.sent[0]).content);
  assert.equal(shared.key, DANA.key);
  assert.equal(shared.via, "agent");
  assert.equal(shared.profile.fullName, "Dana Whitfield");
  assert.equal(shared.sections, "all", "looked up with every optional section");
  assert.equal("activities" in shared.profile, false);
  for (const field of ["relatedProfiles", "experience", "education", "languages"]) assert.deepEqual(Reflect.get(shared.profile, field), Reflect.get(fixture, field), field);
  assert.deepEqual(parsed<TeamBody>(present(relay.sent[1]).content).lookups.map((item) => [item.key, item.name]), [[DANA.key, "Dana Whitfield"]]);
}));

test("team: shared events stay under Buzz's 32 KiB outbox limit; a huge profile is shared as a summary", () => {
  const huge = { ...fixture, about: "x".repeat(60_000) };
  const input = lookupEvent({ ...DANA, at: DEC_1, profile: huge });
  assert.ok(new TextEncoder().encode(JSON.stringify(input)).byteLength <= TEAM_EVENT_MAX_BYTES);
  const body = parsed<TeamBody>(input.content);
  assert.equal(body.profile, undefined);
  assert.equal(body.summary.name, "Dana Whitfield");
  assert.equal(present(parseLookupEvent({ ...input, pubkey: ALICE, created_at: 1 })).profile, null, "a summary-only lookup is not reused; opening it asks Enrich Layer's cache");
  const many = Array.from({ length: 400 }, (_, i): PersonEntry => ({ key: `email:p${i}@example.com`, kind: "email", value: `p${i}@example.com`, label: `p${i}@example.com`, at: DEC_1 - i, profile: fixture }));
  const index = indexEvent(many);
  assert.ok(new TextEncoder().encode(JSON.stringify(index)).byteLength <= TEAM_EVENT_MAX_BYTES);
  const kept = parsed<TeamBody>(index.content).lookups;
  assert.ok(kept.length > 50 && kept.length < 400);
  assert.equal(kept[0].key, "email:p0@example.com", "the newest are kept");
});

test("team: the shared profile is everything except contact details (emails, phone numbers) and recent posts", () => {
  const shared = teamProfile(fullFixture);
  const { activities: _activities, contactInformation, ...rest } = fullFixture;
  assert.deepEqual(shared, { ...rest, contactInformation: { socialLinks: present(contactInformation).socialLinks } });
  assert.doesNotMatch(JSON.stringify(shared), /dana@northwind|dana\.w@mail|555 0142|Post 1:|notes on data partnerships|Why enrichment needs consent/);
  assert.deepEqual(teamProfile({ fullName: "A", contactInformation: { emails: [{ email: "a@b.co" }], phoneNumbers: ["1"] } }), { fullName: "A" }, "nothing personal is left behind");
  assert.deepEqual(teamProfile(fixture).relatedProfiles, fixture.relatedProfiles);
  // The event carries that profile and the all-sections marker; the Personal copy keeps everything.
  const event = lookupEvent({ ...DANA, at: DEC_1, sections: "all", profile: fullFixture });
  const body = parsed<TeamBody>(event.content);
  assert.deepEqual(body.profile, shared);
  assert.equal(body.sections, "all");
  assert.equal(present(parseLookupEvent({ ...event, pubkey: ALICE, created_at: 1 })).sections, "all");
  assert.equal(parsed<TeamBody>(lookupEvent({ ...DANA, at: DEC_1, profile: fixture }).content).sections, undefined, "a lookup from before every section was asked for");
  // How long Enrich Layer took travels with the shared lookup; one without it carries nothing.
  const timed = lookupEvent({ ...DANA, at: DEC_1, sections: "all", profile: fixture, durationMs: 8_800 });
  assert.equal(present(parseLookupEvent({ ...timed, pubkey: ALICE, created_at: 1 })).durationMs, 8_800);
  assert.equal("durationMs" in present(parseLookupEvent({ ...event, pubkey: ALICE, created_at: 1 })), false);
  // Over the limit: the long lists go before the whole profile does.
  const long = { ...fullFixture, recommendations: Array.from({ length: 40 }, (_, i) => `${i} ${"great colleague ".repeat(60)}`) };
  const trimmed = parsed<TeamBody>(lookupEvent({ ...DANA, at: DEC_1, sections: "all", profile: long }).content);
  assert.ok(trimmed.profile, "still a profile");
  for (const field of ["recommendations", "similarNames", "relatedProfiles", "groups", "headlineOverTime"]) assert.equal(field in trimmed.profile, false, field);
  assert.deepEqual(trimmed.profile.experience, fullFixture.experience);
  assert.equal("activities" in trimmed.profile || "emails" in (trimmed.profile.contactInformation ?? {}), false);
});

test("team rows: one row per identifier, newest first, with everyone who looked them up", () => {
  const other: IdentifierFields = { key: "email:sam@example.com", kind: "email", value: "sam@example.com", label: "sam@example.com" };
  const rows = teamRows([
    sharedIndex(ALICE, [{ ...DANA, at: DEC_1, profile: fixture }], DEC_1),
    sharedIndex(BOB, [{ ...other, at: DEC_1 - 5000, profile: { fullName: "Sam Lee" } }, { ...DANA, at: DEC_3, profile: fixture }], DEC_3),
    sharedIndex(BOB, [], DEC_1 - 99_000), // an older list of Bob's is replaced by his newest
    { kind: TEAM_KIND, pubkey: ALICE, created_at: 5, tags: [["d", "general"]], content: "Busy" }, // Buzz's own status is not a lookup
  ]);
  assert.deepEqual(rows.map((row) => [row.key, row.name, row.lookers.map((l) => l.pubkey)]), [
    [DANA.key, "Dana Whitfield", [BOB, ALICE]],
    [other.key, "Sam Lee", [BOB]],
  ]);
  assert.equal(rows[0].at, DEC_3);
});

test("page: All | Mine | Team, All the default: All merges yours and the team's (yours wins), the kind filter applies on top, and the choice is remembered", async () => {
  const { dom, restore } = installDom();
  try {
    const SAM: IdentifierFields = { key: "email:sam@example.com", kind: "email", value: "sam@example.com", label: "sam@example.com" };
    const MY: IdentifierFields = { key: "email:mo@example.com", kind: "email", value: "mo@example.com", label: "mo@example.com" };
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    // Your own Dana (older than Bob's copy), a newer person of your own, and a company.
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([
      { ...MY, at: DEC_3 + 3_600_000, sections: "all", profile: { fullName: "Mo Reyes", headline: "Mine only" } },
      { ...DANA, at: DEC_1 + 60_000, sections: "all", profile: fixture },
    ]));
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example", at: DEC_1 - 3_600_000, company: { name: "Northwind", domain: "northwind.example" } }]));
    // Saved by 1.10: "personal" opens Mine.
    globalThis.localStorage.setItem(VIEW_STORAGE, JSON.stringify({ view: "personal", kind: "all" }));
    const relay = fakeRelay([
      sharedIndex(ALICE, [{ ...DANA, at: DEC_1, profile: fixture }], DEC_1),
      sharedIndex(BOB, [{ ...DANA, at: DEC_3, profile: fixture }, { ...SAM, at: DEC_3 - 3_600_000, profile: { fullName: "Sam Lee", headline: "Buyer" } }], DEC_3),
      profileEvent(ALICE, "Alice Park", "https://example.com/alice.png"),
      profileEvent(BOB, "Bob Ruiz", ""),
      profileEvent(ME, "Mo Reyes", "https://example.com/mo.png"),
    ]);
    const buzz = fakeBuzz({ relay, panels: fakePanels });
    const { root, doc } = await renderPage(buzz, dom);
    const whose = () => [...doc.querySelectorAll(".el-enrich-segmented button[data-view]")].map((b) => `${b.textContent}:${b.getAttribute("aria-pressed")}`);
    const rows = () => [...doc.querySelectorAll(".el-enrich-list .el-enrich-item")].map((n) => `${present(n.querySelector(".el-enrich-type")).textContent} ${present(n.querySelector(".el-enrich-name")).textContent}`);
    const view = async (id: string) => {
      await act(async () => htmlElement(doc.querySelector(`.el-enrich-segmented button[data-view="${id}"]`)).click());
      await flush(); // the team's lookups,
      await flush(); // then who looked them up
    };
    const kind = (id: string) => act(async () => htmlElement(doc.querySelector(`[data-kind-filter] button[data-kind="${id}"]`)).click());
    const caption = () => [...present(doc.querySelector("section > .el-enrich-caption")).children].map((n) => n.className || n.tagName);
    const empty = () => doc.querySelector(".el-enrich-empty")?.textContent ?? null;

    // Mine: your own lookups only, read from nothing.
    assert.deepEqual(whose(), ["All:false", "Mine:true", "Team:false"]);
    assert.equal(relay.reads.length, 0, "Mine reads nothing from the relay");
    assert.deepEqual(rows(), ["Person Mo Reyes", "Person Dana Whitfield", "Company Northwind"]);
    assert.equal(doc.querySelector("h2"), null, "no History heading");
    assert.deepEqual(caption(), ["el-enrich-segmented", "el-enrich-hint"]);
    await kind("people");
    assert.deepEqual(rows(), ["Person Mo Reyes", "Person Dana Whitfield"]);
    // Mine: Team's table without the Looked up by column (every row is yours).
    const head = () => [...doc.querySelectorAll(".el-enrich-list-head span")].map((n) => n.textContent);
    assert.equal(present(doc.querySelector(".el-enrich-table")).getAttribute("data-view"), "mine");
    assert.deepEqual(head(), ["", "Name", "Type", "Title", "Date"]);
    assert.equal(doc.querySelector(".el-enrich-list .el-enrich-by"), null);
    assert.equal(doc.querySelector(".el-enrich-list .el-enrich-id"), null, "no identifier column");
    assert.deepEqual([...present(doc.querySelector(".el-enrich-list .el-enrich-item")).children].map((n) => n.className.split(" ")[0]),
      ["el-enrich-avatar", "el-enrich-name", "el-enrich-type", "el-enrich-headline", "el-enrich-time"]);

    // All: yours and the team's in one list, newest first; your Dana wins over Bob's newer copy.
    await view("all");
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "all", kind: "people" });
    assert.ok(relay.reads.length > 0, "All reads the team's lookups");
    assert.deepEqual(caption(), ["el-enrich-segmented", "el-enrich-hint"], "the same caption row in every view");
    assert.deepEqual(rows(), ["Person Mo Reyes", "Person Sam Lee", "Person Dana Whitfield"]);
    const item = (name: string) => [...doc.querySelectorAll(".el-enrich-list .el-enrich-item")].find((n) => present(n.querySelector(".el-enrich-name")).textContent === name);
    // All: Team's table, Looked up by included: You on your rows (with your Buzz picture), the teammate's name on theirs.
    assert.equal(present(doc.querySelector(".el-enrich-table")).getAttribute("data-view"), "all");
    assert.deepEqual(head(), ["", "Name", "Type", "Title", "Looked up by", "Date"]);
    for (const name of ["Dana Whitfield", "Mo Reyes"]) {
      const you = present(present(item(name)).querySelector(".el-enrich-by"));
      assert.ok(you.hasAttribute("data-you"), `${name}: your own copy, not the teammate's`);
      assert.equal(present(you.lastChild).textContent, "You");
      assert.equal(present(you.querySelector(".el-enrich-avatar img")).getAttribute("src"), "https://example.com/mo.png", "your Buzz picture");
      assert.equal(present(item(name)).querySelector(".el-enrich-id"), null, "no identifier column");
    }
    const by = htmlElement(present(item("Sam Lee")).querySelector(".el-enrich-by"));
    assert.equal(by.className, "el-enrich-by", "who looked it up, shown at every width as in Team");
    assert.equal(by.hasAttribute("data-you"), false);
    assert.equal(present(by.querySelector("span:not(.el-enrich-avatar):not(.el-enrich-more)")).textContent, "Bob Ruiz");
    assert.equal(by.title, `Looked up by\nBob Ruiz · ${dayOf(DEC_3 - 3_600_000)}`);
    for (const name of ["Sam Lee", "Dana Whitfield"]) {
      assert.deepEqual([...present(item(name)).children].map((n) => n.className.split(" ")[0]),
        ["el-enrich-avatar", "el-enrich-name", "el-enrich-type", "el-enrich-headline", "el-enrich-by", "el-enrich-time"], `${name}: Team's columns`);
    }
    // The same grid as Team at every width; Mine's only differs by the missing column (the narrow widths: the columns test).
    assert.match(ENRICH_CSS, /\.el-enrich-table:is\(\[data-view=all\], \[data-view=team\]\) :is\(\.el-enrich-list-head, \.el-enrich-item\) \{ grid-template-columns: 1\.5rem minmax\(0, 1\.2fr\) 5\.5rem minmax\(0, 1\.8fr\) minmax\(0, 1\.1fr\) 6\.5rem; \}/);
    assert.match(ENRICH_CSS, /\.el-enrich-table\[data-view=mine\] :is\(\.el-enrich-list-head, \.el-enrich-item\) \{ grid-template-columns: 1\.5rem minmax\(0, 1\.2fr\) 5\.5rem minmax\(0, 2fr\) 6\.5rem; \}/);
    assert.doesNotMatch(ENRICH_CSS, /el-enrich-by\.el-enrich-col-wide/);
    await kind("all");
    assert.deepEqual(rows(), ["Person Mo Reyes", "Person Sam Lee", "Person Dana Whitfield", "Company Northwind"]);
    assert.deepEqual(head(), ["", "Name", "Type", "Title", "Looked up by", "Date"]);
    assert.ok(present(item("Northwind")).querySelector(".el-enrich-by[data-you]"), "your company: You");
    assert.equal(present(item("Northwind")).querySelector(".el-enrich-id"), null);
    await kind("companies");
    assert.deepEqual(rows(), ["Company Northwind"]);

    // Team: the team's list with Looked up by; companies are yours alone.
    await view("team");
    assert.deepEqual(whose(), ["All:false", "Mine:false", "Team:true"]);
    assert.deepEqual(parsed<unknown>(globalThis.localStorage.getItem(VIEW_STORAGE)), { view: "team", kind: "companies" });
    assert.deepEqual(caption(), ["el-enrich-segmented", "el-enrich-hint"]);
    assert.equal(doc.querySelector(".el-enrich-list"), null);
    assert.equal(present(doc.querySelector("[data-team-companies]")).textContent, "Companies aren't shared with your team. Yours are under Mine.");
    await kind("people");
    assert.equal(doc.querySelector("h2"), null, "no Team heading");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "Lookups you make are shared with your Buzz community, except Private ones.");
    assert.deepEqual(head(), ["", "Name", "Type", "Title", "Looked up by", "Date"]);
    assert.equal(present(doc.querySelector(".el-enrich-table")).getAttribute("data-view"), "team");
    assert.deepEqual(rows(), ["Person Dana Whitfield", "Person Sam Lee"]);
    const teamBy = htmlElement(doc.querySelector(".el-enrich-item .el-enrich-by"));
    assert.equal(teamBy.className, "el-enrich-by");
    assert.equal(present(teamBy.querySelector("span:not(.el-enrich-avatar):not(.el-enrich-more)")).textContent, "Bob Ruiz", "the newest looker first");
    assert.equal(present(teamBy.querySelector(".el-enrich-more")).textContent, "+1");
    assert.equal(teamBy.title, `Looked up by\nBob Ruiz · ${dayOf(DEC_3)}\nAlice Park · ${dayOf(DEC_1)}`);
    await kind("all");
    assert.deepEqual(rows(), ["Person Dana Whitfield", "Person Sam Lee"], "All kinds in Team is its people");
    assert.equal(empty(), null);
    await act(async () => root.unmount());
    // A new page remembers Team.
    const second = await renderPage(fakeBuzz({ relay, panels: fakePanels }), dom);
    assert.deepEqual([...second.doc.querySelectorAll(".el-enrich-segmented button[data-view]")].map((b) => b.getAttribute("aria-pressed")), ["false", "false", "true"]);
    await act(async () => second.root.unmount());
  } finally {
    restore();
  }
});

test("page: All's You on your own rows is a plain chip when Buzz has no picture for you", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, sections: "all", profile: fixture }]));
    const relay = fakeRelay([sharedIndex(BOB, [{ ...DANA, at: DEC_3, profile: fixture }], DEC_3), profileEvent(BOB, "Bob Ruiz", "")]);
    const { root, doc } = await renderPage(fakeBuzz({ relay, panels: fakePanels }), dom);
    await flush();
    await flush();
    const you = present(doc.querySelector(".el-enrich-list .el-enrich-by"));
    assert.ok(you.hasAttribute("data-you"));
    assert.equal(you.querySelector(".el-enrich-avatar"), null, "no picture: no avatar");
    assert.equal(present(you.querySelector(".el-enrich-you")).textContent, "You");
    assert.match(ENRICH_CSS, /\.el-enrich-by > \.el-enrich-you \{[^}]*background: var\(--affordance-subtle\)/);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: All is the default and reads naturally when empty; with sharing off, All and Team keep what was read and Team explains when empty", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const relay = fakeRelay();
    const { root, doc } = await renderPage(fakeBuzz({ relay, panels: fakePanels }), dom);
    const empty = () => doc.querySelector(".el-enrich-empty")?.textContent ?? null;
    const view = async (id: string) => {
      await act(async () => htmlElement(doc.querySelector(`.el-enrich-segmented button[data-view="${id}"]`)).click());
      await flush(); // the team's lookups,
      await flush(); // then who looked them up
    };
    const kind = (id: string) => act(async () => htmlElement(doc.querySelector(`[data-kind-filter] button[data-kind="${id}"]`)).click());
    assert.equal(present(doc.querySelector('.el-enrich-segmented button[data-view="all"]')).getAttribute("aria-pressed"), "true", "All is the default");
    const messages = [];
    for (const whose of ["all", "mine", "team"]) {
      await view(whose);
      for (const which of ["all", "people", "companies"]) {
        await kind(which);
        messages.push(`${whose}/${which}: ${empty()}`);
      }
    }
    assert.deepEqual(messages, [
      "all/all: Lookups you and your team make, people and companies, appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.",
      "all/people: People you and your team look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.",
      "all/companies: Companies you open appear here, newest first. A company's full profile is shared with your team unless Private.",
      "mine/all: People and companies you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.",
      "mine/people: People you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.",
      "mine/companies: Companies you open appear here, newest first. A company's full profile is shared with your team unless Private.",
      "team/all: Nobody on your team has looked anyone up yet. Lookups appear here, newest first, with who looked them up.",
      "team/people: Nobody on your team has looked anyone up yet. Lookups appear here, newest first, with who looked them up.",
      "team/companies: Companies aren't shared with your team. Yours are under Mine.",
    ]);
    await act(async () => root.unmount());

    // Sharing off with nothing read: All lists your own, Team explains how to turn sharing on.
    globalThis.localStorage.setItem(TEAM_SHARING_STORAGE, "off");
    globalThis.localStorage.setItem(VIEW_STORAGE, JSON.stringify({ view: "all", kind: "all" }));
    const off = await renderPage(fakeBuzz({ relay, panels: fakePanels }), dom);
    assert.match(present(off.doc.querySelector(".el-enrich-empty")).textContent, /^People and companies you look up appear here/);
    await act(async () => htmlElement(off.doc.querySelector('.el-enrich-segmented button[data-view="team"]')).click());
    assert.match(present(off.doc.querySelector("[data-team-off]")).textContent, /^Team sharing is off\./);
    await act(async () => off.root.unmount());

    // Sharing turned off after the team's lookups were read: All and Team keep showing them.
    globalThis.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
    const shared = fakeRelay([sharedIndex(BOB, [{ ...DANA, at: DEC_3, profile: fixture }], DEC_3), profileEvent(BOB, "Bob Ruiz", "")]);
    const page = await renderPage(fakeBuzz({ relay: shared, panels: fakePanels }), dom);
    const names = () => [...page.doc.querySelectorAll(".el-enrich-list .el-enrich-name")].map((n) => n.textContent);
    assert.deepEqual(names(), ["Dana Whitfield"]);
    const menu = detailsElement(page.doc.querySelector("details.el-enrich-menu"));
    await act(async () => { menu.open = true; menu.dispatchEvent(new dom.window.Event("toggle")); });
    await act(async () => htmlElement(page.doc.querySelectorAll(".el-enrich-menu-switch input")[1]).click());
    await flush();
    assert.equal(globalThis.localStorage.getItem(TEAM_SHARING_STORAGE), "off");
    assert.deepEqual(names(), ["Dana Whitfield"], "All keeps what was read");
    await act(async () => htmlElement(page.doc.querySelector('.el-enrich-segmented button[data-view="team"]')).click());
    await flush();
    assert.deepEqual(names(), ["Dana Whitfield"], "so does Team");
    assert.equal(page.doc.querySelector("[data-team-off]"), null);
    await act(async () => page.root.unmount());
  } finally {
    restore();
  }
});

test("page: a search found in the Personal history or the team's lookups opens with no Enrich Layer request", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_1, sections: "all", profile: { fullName: "Old Lookup" } }]));
    const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fixture), profileEvent(ALICE, "Alice Park", "")]);
    const buzz = fakeBuzz({ relay, panels: fakePanels });
    const { root, doc, search } = await renderPage(buzz, dom);
    await search("old@example.com");
    assert.equal(buzz.requests.length, 0);
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "From your history");
    assert.equal(present(doc.querySelector('[role="tab"][aria-selected="true"]')).textContent, "Old Lookup");
    await search("https://www.example.com/in/dana-whitfield-demo/");
    assert.equal(buzz.requests.length, 0, "a teammate's lookup is reused");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, `From Alice Park's lookup · ${dayOf(DEC_3)}`);
    const panel = present(doc.querySelector("[data-workspace]"));
    assert.equal(present(panel.querySelector(".el-enrich-detail-head h1")).textContent, "Dana Whitfield");
    assert.equal(present(panel.querySelector('[data-source="team"]')).textContent, `From Alice Park's lookup · ${dayOf(DEC_3)} · dana-whitfield-demo`);
    assert.equal(panel.querySelector("[data-duration]"), null, "a reused lookup took no request");
    assert.deepEqual(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE)).map((e) => e.key), ["email:old@example.com"], "a teammate's lookup is not added to Personal");
    assert.equal(relay.sent.length, 0, "nothing is republished");
    // Someone nobody has looked up goes to Enrich Layer, once.
    await search("new@example.com");
    assert.equal(buzz.requests.length, 1);
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("email"), "new@example.com");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("panel: a teammate's copy says contact details and posts stay with the original lookup; Refresh fetches them into Personal, posts collapsed to 5", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fullFixture), profileEvent(ALICE, "Alice Park", "")]);
    const buzz = fakeBuzz({ relay, panels: fakePanels, respond: () => ({ status: 200, body: JSON.stringify(fullFixture) }) });
    const { root, doc, search } = await renderPage(buzz, dom);
    await search("https://www.example.com/in/dana-whitfield-demo/");
    assert.equal(buzz.requests.length, 0, "the teammate's copy is reused");
    const panel = () => present(doc.querySelector("[data-workspace]"));
    const titles = () => [...panel().querySelectorAll("section[data-section] > h2")].map((n) => n.textContent);
    assert.equal(present(panel().querySelector("[data-shared-note]")).textContent, "Contact details and recent posts are only on the original lookup; Refresh to fetch them.");
    assert.equal(panel().querySelector('a[href^="mailto:"], a[href^="tel:"]'), null, "no emails or phone numbers");
    assert.equal(titles().includes("Recent activity"), false);
    assert.ok(titles().includes("Contact"), "social links are shared");
    assert.ok(titles().includes("Similar names") && titles().includes("Recommendations"));
    await act(async () => present(panel().querySelector("[data-refresh]")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.equal(buzz.requests.length, 1);
    const sent = new URL(buzz.requests[0].url).searchParams;
    assert.deepEqual([sent.get("maxAgeSeconds"), sent.get("workEmail"), sent.get("activities")], ["0", "include", "include"]);
    const stored = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.deepEqual(stored.map((e) => e.key), [DANA.key], "the refreshed copy is this person's own");
    assert.equal(stored[0].profile.contactInformation.emails.length, 2);
    assert.equal(panel().querySelector("[data-shared-note]"), null);
    assert.deepEqual([...panel().querySelectorAll('a[href^="mailto:"], a[href^="tel:"]')].map((a) => [a.getAttribute("href"), a.getAttribute("target")]),
      [["mailto:dana@northwind.example.com", null], ["mailto:dana.w@mail.example.com", null], ["tel:+15125550142", null]]);
    const posts = () => panel().querySelectorAll('section[data-section="Recent activity"] .el-enrich-entry');
    assert.equal(posts().length, 5);
    assert.equal(present(posts()[0].querySelector(".el-enrich-entry-title")).textContent, "Post 1: notes on data partnerships");
    assert.equal(posts()[0].querySelector("a"), null, "posts are not linked");
    const showAll = present(panel().querySelector('section[data-section="Recent activity"] [data-show-all]'));
    assert.equal(showAll.textContent, "Show all 25");
    await act(async () => showAll.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    assert.equal(posts().length, 25);
    assert.equal(panel().querySelector('section[data-section="Recent activity"] [data-show-all]'), null);
    for (const a of panel().querySelectorAll('a[href^="https:"]')) assert.deepEqual([anchorElement(a).target, anchorElement(a).rel], ["_blank", "noopener noreferrer"]);
    // The team's copy is republished without contact details or posts.
    const republished = parsed<TeamBody>(present(relay.sent.find((input) => dOf(input) === TEAM_LOOKUP_D + DANA.key)).content);
    assert.doesNotMatch(JSON.stringify(republished), /dana@northwind|555 0142|Post 1:/);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: lookups from before every section was asked for (own or a teammate's) are asked again once, with any cached age", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const old = (value: string, name: string, at: number) => ({ key: `email:${value}`, kind: "email", value, label: value, at, profile: { fullName: name } });
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([old("old@example.com", "Old Lookup", DEC_3), old("other@example.com", "Other Lookup", DEC_1)]));
    const legacy = { ...lookupEvent({ ...DANA, at: DEC_3, profile: fixture }), pubkey: ALICE, created_at: Math.floor(DEC_3 / 1000) };
    const relay = fakeRelay([legacy, profileEvent(ALICE, "Alice Park", "")]);
    const buzz = fakeBuzz({ relay, panels: fakePanels, respond: () => ({ status: 200, body: JSON.stringify(fullFixture) }) });
    const { root, doc, search } = await renderPage(buzz, dom);
    await search("old@example.com");
    await search("https://www.example.com/in/dana-whitfield-demo/");
    const other = [...doc.querySelectorAll(".el-enrich-item")].find((row) => row.querySelector(".el-enrich-name")?.textContent === "Other Lookup");
    await act(async () => present(other).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    assert.deepEqual(buzz.requests.map((r) => { const q = new URL(r.url).searchParams; return [q.get("email") ?? q.get("profile"), q.get("maxAgeSeconds"), q.get("activities")]; }), [
      ["old@example.com", "315360000", "include"], ["https://www.example.com/in/dana-whitfield-demo/", "315360000", "include"], ["other@example.com", "315360000", "include"]]);
    const stored = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.deepEqual(stored.map((e) => [e.key, e.sections]).sort(), [["email:old@example.com", "all"], ["email:other@example.com", "all"], [DANA.key, "all"]]);
    // Once upgraded, they are reused with no request.
    await search("old@example.com");
    await search("https://www.example.com/in/dana-whitfield-demo/");
    assert.equal(buzz.requests.length, 3);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("agent: reuses the Personal history and the team's lookups, and says where the result came from", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  storage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_1, sections: "all", profile: { fullName: "Old Lookup" } }]));
  const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fixture), profileEvent(ALICE, "Alice Park", "")]);
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const call = async (identifier: string) => parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, { identifier }));
  const mine = await call("old@example.com");
  assert.equal(mine.name, "Old Lookup");
  assert.equal(mine.source, `From the owner's Enrich Layer history (looked up ${dayOf(DEC_1)}); no new Enrich Layer request`);
  const theirs = await call("https://www.example.com/in/dana-whitfield-demo/");
  assert.equal(theirs.name, "Dana Whitfield");
  assert.equal(theirs.source, `From Alice Park's lookup on ${dayOf(DEC_3)}, shared in their Buzz community; no new Enrich Layer request`);
  assert.equal(buzz.requests.length, 0);
  assert.equal(relay.sent.length, 0);
  assert.deepEqual(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE)).map((e) => e.key), ["email:old@example.com"], "a reused team lookup is not added to Personal");
}));

test("agent: refresh is optional (default false) and the instructions keep it for explicit requests for fresh data", withStorage(async () => {
  const buzz = fakeBuzz({ relay: fakeRelay() });
  const instructions: AgentInstructions[] = [];
  buzz.ctx.agents.addInstructions = (item: AgentInstructions) => { instructions.push(item); };
  apply(host(buzz.ctx));
  const schema = buzz.registered.tools.enrich_contact.inputSchema;
  assert.deepEqual(schema.required, ["identifier"]);
  assert.equal(schema.properties.refresh.type, "boolean");
  assert.equal(schema.properties.refresh.default, false);
  assert.match(present(present(schema.properties.refresh).description), /explicitly asks for fresh or updated data/);
  assert.match(instructions[0].text, /refresh: true only when the owner explicitly asks for fresh or updated data/);
  assert.match(buzz.registered.tools.enrich_contact.description, /history first, then the lookups their Buzz community shared/);
}));

test("agent: refresh: true asks Enrich Layer for fresh data (maxAgeSeconds=0), saves it and shares it, as the panel's Refresh", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  storage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, sections: "all", profile: { ...fixture, headline: "Old headline" } }]));
  const relay = fakeRelay();
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const out = parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/", refresh: true }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(buzz.requests.length, 1, "the history copy is not used");
  assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "0");
  assert.equal(out.profile.headline, fixture.headline);
  assert.match(present(out.source), /^Enrich Layer, freshly fetched just now; saved to the owner's history and shared/);
  const stored = parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE));
  assert.equal(stored[0].profile.headline, fixture.headline);
  assert.ok(stored[0].at > DEC_1);
  assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + DANA.key, TEAM_INDEX_D]);
  assert.equal(parsed<TeamBody>(present(relay.sent[0]).content).via, "agent");
  // refresh: false (the default) answers from the history again, with no request.
  await buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/", refresh: false });
  assert.equal(buzz.requests.length, 1);
}));

test("agent: refresh: true on a 409 answers with the copy already there and says no fresh copy is available", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const conflict = { code: 409, name: "Conflict", description: "A fresh profile could not be fetched; a cached profile exists but is older than the requested maxAgeSeconds." };
  const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fixture), profileEvent(ALICE, "Riley Park", "")]);
  const buzz = fakeBuzz({ relay, respond: () => ({ status: 409, body: JSON.stringify(conflict) }) });
  apply(host(buzz.ctx));
  const out = parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/", refresh: true }));
  assert.equal(buzz.requests.length, 1);
  assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "0");
  assert.equal(out.name, "Dana Whitfield");
  assert.equal(out.source, `No fresh copy available from Enrich Layer just now; this is from Riley Park's lookup on ${dayOf(DEC_3)}, shared in their Buzz community`);
  assert.equal(relay.sent.length, 0, "nothing is republished");
  assert.equal(storage.getItem(HISTORY_STORAGE), null);
  // With nothing to fall back on, the 409 is reported as before.
  await assert.rejects(buzz.registered.tools.enrich_contact.call({}, {}, { identifier: "nobody@example.com", refresh: true }),
    { message: "Enrich Layer: No profile available. Enrich Layer could not return a profile for this person just now. Try again later." });
}));

test("panel: Refresh asks Enrich Layer for a fresh profile (maxAgeSeconds=0), updates the history and republishes; a 409 keeps the profile", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, sections: "all", profile: { ...fixture, headline: "Old headline" } }]));
    let status = 200;
    const conflict = { code: 409, name: "Conflict", description: "A fresh profile could not be fetched; a cached profile exists but is older than the requested maxAgeSeconds." };
    const relay = fakeRelay();
    const buzz = fakeBuzz({ relay, panels: fakePanels, respond: () => (status === 200 ? { status, body: JSON.stringify(fixture) } : { status, body: JSON.stringify(conflict) }) });
    const { root, doc } = await renderPage(buzz, dom);
    await act(async () => htmlElement(doc.querySelector(".el-enrich-item")).click());
    assert.equal(buzz.requests.length, 0, "opening a Personal row asks nothing");
    const refresh = () => act(async () => htmlElement(doc.querySelector("[data-workspace] button[data-refresh]")).click());
    assert.equal(present(doc.querySelector("[data-workspace] .el-enrich-detail-head p")).textContent, "Old headline");
    await refresh();
    await flush();
    assert.equal(buzz.requests.length, 1);
    assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "0");
    const stored = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.equal(stored[0].profile.headline, fixture.headline);
    assert.ok(stored[0].at > DEC_1);
    assert.equal(present(doc.querySelector("[data-workspace] .el-enrich-detail-head p")).textContent, fixture.headline);
    assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + DANA.key, TEAM_INDEX_D], "the fresh profile is shared again");
    // A second Refresh replaces the shared events instead of adding to them.
    await refresh();
    await flush();
    assert.equal(relay.sent.length, 4);
    assert.equal(relay.store.filter((event) => dOf(event) === TEAM_LOOKUP_D + DANA.key).length, 1);
    assert.equal(relay.store.filter((event) => dOf(event) === TEAM_INDEX_D).length, 1);
    // 409: the profile stays, with a plain note; nothing is published.
    status = 409;
    await refresh();
    await flush();
    assert.equal(buzz.requests.length, 3);
    assert.equal(new URL(buzz.requests[2].url).searchParams.get("maxAgeSeconds"), "0");
    const notice = present(doc.querySelector('[data-workspace] [data-error="stale-refresh"]'));
    assert.equal(present(notice.querySelector("strong")).textContent, "No fresh copy available");
    assert.equal(present(doc.querySelector("[data-workspace] .el-enrich-detail-head h1")).textContent, "Dana Whitfield", "the profile is kept");
    assert.equal(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].profile.headline, fixture.headline);
    assert.equal(relay.sent.length, 4);
    assert.equal(buzz.requests.length, 3, "nothing refreshes on its own");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: Don't share this lookup (not pressed by default, next lookup only) saves a lookup to Personal only, marks it, keeps it private on Refresh, and Share with team publishes it once", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const relay = fakeRelay();
    const buzz = fakeBuzz({ relay, panels: fakePanels });
    apply(host(buzz.ctx));
    const component = buzz.registered.pages[0].component;
    let root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(component, {})));
    const doc = dom.window.document;
    const toggle = () => doc.querySelector('.el-enrich-toolbar .el-enrich-tools button[data-private-toggle]');
    assert.equal(present(toggle()).textContent, "", "an icon, no text label");
    assert.equal(present(toggle()).className, "el-enrich-incognito");
    assert.ok(present(toggle()).querySelector('svg[aria-hidden="true"]'), "the incognito glyph");
    assert.equal(present(toggle()).getAttribute("type"), "button", "toggling never submits the search");
    assert.equal(present(toggle()).hasAttribute("role"), false, "a plain toggle button");
    assert.equal(present(toggle()).getAttribute("aria-pressed"), "false", "not pressed by default");
    assert.equal(present(toggle()).getAttribute("aria-label"), "Don't share this lookup");
    assert.equal(present(toggle()).getAttribute("title"), "Don't share this lookup");
    await act(async () => htmlElement(toggle()).click());
    assert.equal(present(toggle()).getAttribute("aria-pressed"), "true");
    assert.equal(present(toggle()).getAttribute("aria-label"), "This lookup won't be shared");
    assert.equal(present(toggle()).getAttribute("title"), "This lookup won't be shared");
    await act(async () => htmlElement(toggle()).click());
    assert.equal(present(toggle()).getAttribute("aria-pressed"), "false", "a second press undoes it");
    await act(async () => htmlElement(toggle()).click());
    const input = present(doc.querySelector('input[type="search"]'));
    await act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, "https://www.example.com/in/dana-whitfield-demo/");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(present(toggle()).getAttribute("aria-pressed"), "false", "it goes back to not pressed once the lookup is submitted");
    assert.equal(present(toggle()).getAttribute("aria-label"), "Don't share this lookup");
    assert.equal(buzz.requests.length, 1);
    assert.equal(relay.sent.length, 0, "a private lookup publishes nothing");
    assert.equal(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].private, true);
    const marker = present(doc.querySelector(".el-enrich-item .el-enrich-name .el-enrich-private"));
    assert.ok(marker, "the row shows a private marker");
    assert.equal(marker.getAttribute("aria-label"), "Private");
    assert.equal(present(doc.querySelector("[data-workspace] [data-private] strong")).textContent, "Private lookup");
    // A normal Refresh stays private.
    await act(async () => htmlElement(doc.querySelector("[data-workspace] button[data-refresh]")).click());
    await flush();
    assert.equal(buzz.requests.length, 2);
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("maxAgeSeconds"), "0");
    assert.equal(relay.sent.length, 0);
    assert.equal(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0].private, true);
    // Share with team: published once, with this person in the list; the marker goes.
    await act(async () => htmlElement(doc.querySelector("[data-workspace] button[data-share]")).click());
    await flush();
    assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + DANA.key, TEAM_INDEX_D]);
    assert.deepEqual(parsed<TeamBody>(present(relay.sent[1]).content).lookups.map((item) => item.key), [DANA.key]);
    assert.equal(doc.querySelector(".el-enrich-item .el-enrich-private"), null);
    assert.equal(doc.querySelector("[data-workspace] button[data-share]"), null);
    assert.equal("private" in parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE))[0], false);
    // Switched on and not yet used, it is remembered while Buzz runs (a new page in the same session), never stored.
    await act(async () => htmlElement(toggle()).click());
    await act(async () => root.unmount());
    root = createRoot(present(doc.getElementById("root")));
    await act(async () => root.render(h(component, {})));
    assert.equal(present(toggle()).getAttribute("aria-pressed"), "true");
    const stored = Array.from({ length: dom.window.localStorage.length }, (_, i) => present(dom.window.localStorage.key(i)));
    assert.deepEqual(stored.filter((k) => !/history|api-key|ask-agent|team-sharing|plugin-version/.test(k)), [], "the toggle is not stored");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: Don't share this lookup goes back to not pressed once a lookup is submitted, whether it is answered from the history, the team, Enrich Layer, or fails", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:old@example.com", kind: "email", value: "old@example.com", label: "old@example.com", at: DEC_1, sections: "all", profile: { fullName: "Old Lookup" } }]));
    const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fixture), profileEvent(ALICE, "Alice Park", "")]);
    let status = 200;
    const buzz = fakeBuzz({ relay, panels: fakePanels, respond: () => (status === 200 ? { status, body: JSON.stringify(fixture) } : { status, body: "{}" }) });
    const { root, doc, search } = await renderPage(buzz, dom);
    const toggle = () => doc.querySelector('.el-enrich-toolbar .el-enrich-tools button[data-private-toggle]');
    const privateSearch = async (value: string) => {
      await act(async () => htmlElement(toggle()).click());
      assert.equal(present(toggle()).getAttribute("aria-pressed"), "true");
      await search(value);
      assert.equal(present(toggle()).getAttribute("aria-pressed"), "false", `off again after looking up ${value}`);
    };
    await privateSearch("old@example.com");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "From your history");
    await privateSearch("https://www.example.com/in/dana-whitfield-demo/");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, `From Alice Park's lookup · ${dayOf(DEC_3)}`);
    assert.equal(buzz.requests.length, 0);
    status = 503;
    await privateSearch("failed@example.com");
    assert.equal(buzz.requests.length, 1);
    status = 200;
    await privateSearch("new@example.com");
    assert.equal(buzz.requests.length, 2);
    const stored = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.equal(present(stored.find((entry) => entry.key === "email:failed@example.com")).private, true, "the failed lookup was private");
    assert.equal(present(stored.find((entry) => entry.key === "email:new@example.com")).private, true, "the successful lookup was private");
    assert.equal(relay.sent.length, 0);
    // The next lookup, with the switch left off, is shared.
    await search("next@example.com");
    assert.equal(buzz.requests.length, 3);
    assert.equal("private" in present(parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE)).find((entry) => entry.key === "email:next@example.com")), false);
    assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + "email:next@example.com", TEAM_INDEX_D]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: a failed lookup is kept in the Personal history across a reload, with Retry in its row and panel; it is never published, and a Retry that succeeds replaces it", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    let status = 503;
    const respond = () => (status === 200 ? { status, body: JSON.stringify(fixture) } : { status, body: JSON.stringify({ code: status, description: "Service unavailable" }) });
    const relay = fakeRelay();
    const first = fakeBuzz({ relay, panels: fakePanels, respond });
    apply(host(first.ctx));
    let root = createRoot(present(dom.window.document.getElementById("root")));
    await act(async () => root.render(h(first.registered.pages[0].component, {})));
    const doc = dom.window.document;
    const input = present(doc.querySelector('input[type="search"]'));
    await act(async () => {
      present(present(Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")).set).call(input, "https://www.example.com/in/dana-whitfield-demo/");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    await act(async () => present(doc.querySelector('form[role="search"]')).dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    assert.equal(first.requests.length, 1);
    assert.equal(relay.sent.length, 0, "a failure is never published");
    const [stored] = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.equal(stored.key, DANA.key);
    assert.equal(stored.label, DANA.label);
    assert.ok(Number.isFinite(stored.at));
    assert.equal(present(stored.error).kind, "service");
    assert.equal(typeof present(stored.error).message, "string");
    assert.equal("profile" in stored, false);
    await act(async () => root.unmount());

    // A reload (a new plugin instance, nothing in memory): the failed row is still there, with its error and Retry.
    const second = fakeBuzz({ relay, panels: fakePanels, respond });
    apply(host(second.ctx));
    root = createRoot(present(doc.getElementById("root")));
    await act(async () => root.render(h(second.registered.pages[0].component, {})));
    const row = () => present(doc.querySelector(".el-enrich-list > li"));
    assert.equal(doc.querySelectorAll(".el-enrich-list > li").length, 1);
    assert.equal(present(row().querySelector(".el-enrich-item")).getAttribute("data-state"), "error");
    assert.equal(present(row().querySelector(".el-enrich-name")).textContent, DANA.label);
    assert.equal(present(row().querySelector(".el-enrich-headline")).textContent, "Enrich Layer is unavailable");
    assert.equal(present(row()).querySelector(".el-enrich-item button"), null, "Retry sits beside the row's button, not inside it");
    assert.equal(present(row().querySelector("button[data-retry]")).textContent, "Retry");
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "1 failed");
    // Opening it shows the error and Retry in the panel.
    await act(async () => htmlElement(present(row()).querySelector(".el-enrich-item")).click());
    await flush();
    assert.equal(second.requests.length, 0, "opening a failed lookup asks nothing");
    assert.equal(present(doc.querySelector("[data-workspace] [data-error]")).getAttribute("data-error"), "service");
    assert.ok(doc.querySelector("[data-workspace] button[data-retry]"));
    // A Retry that fails again keeps one failed row, still unpublished.
    await act(async () => htmlElement(doc.querySelector("[data-workspace] button[data-retry]")).click());
    await flush();
    assert.equal(second.requests.length, 1);
    assert.equal(doc.querySelectorAll(".el-enrich-list > li").length, 1);
    assert.equal(relay.sent.length, 0);
    // A Retry that succeeds replaces the failed row with the profile, and shares it as any lookup.
    status = 200;
    await act(async () => htmlElement(present(row()).querySelector("button[data-retry]")).click());
    await flush();
    assert.equal(second.requests.length, 2);
    assert.equal(doc.querySelectorAll(".el-enrich-list > li").length, 1);
    assert.equal(present(row().querySelector(".el-enrich-name")).textContent, "Dana Whitfield");
    assert.equal(present(row()).querySelector("button[data-retry]"), null);
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "");
    assert.equal(doc.querySelector("[data-workspace] button[data-retry]"), null);
    const [entry] = parsed<readonly Saved[]>(globalThis.localStorage.getItem(HISTORY_STORAGE));
    assert.equal(entry.key, DANA.key);
    assert.ok(entry.profile);
    assert.equal("error" in entry, false);
    assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + DANA.key, TEAM_INDEX_D]);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("team: a failed lookup is left out of the shared list", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  let status = 503;
  const relay = fakeRelay();
  const buzz = fakeBuzz({ relay, respond: () => (status === 200 ? { status, body: JSON.stringify(fixture) } : { status, body: "{}" }) });
  apply(host(buzz.ctx));
  const call = (identifier: string) => present(buzz.registered.tools.enrich_contact).call({}, {}, { identifier });
  await assert.rejects(call("secret@example.com"));
  status = 200;
  await call("https://www.example.com/in/dana-whitfield-demo/");
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE)).map((e) => e.key), [DANA.key, "email:secret@example.com"]);
  assert.deepEqual(parsed<TeamBody>(present(relay.sent.at(-1)).content).lookups.map((item) => item.key), [DANA.key]);
}));

test("team: a private lookup is left out of the shared list, and a private search still reuses the team's lookups", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const relay = fakeRelay([sharedLookup(ALICE, DANA, DEC_3, fixture), profileEvent(ALICE, "Alice Park", "")]);
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const call = async (args: object) => parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, args));
  // Private still finds the team's copy first: no request, nothing published.
  const reused = await call({ identifier: "https://www.example.com/in/dana-whitfield-demo/", private: true });
  assert.match(present(reused.source), /^From Alice Park's lookup/);
  assert.equal(buzz.requests.length, 0);
  // A private lookup from Enrich Layer: saved, marked, not published.
  const secret = await call({ identifier: "secret@example.com", private: true });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(buzz.requests.length, 1);
  assert.equal(secret.source, "Enrich Layer, a new lookup; saved to the owner's history only, private (not shared with their Buzz community)");
  assert.equal(relay.sent.length, 0);
  assert.equal(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE))[0].private, true);
  // A later normal lookup of someone else is shared, and the private one stays out of the shared list.
  await call({ identifier: "open@example.com" });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(relay.sent.map(dOf), [TEAM_LOOKUP_D + "email:open@example.com", TEAM_INDEX_D]);
  assert.deepEqual(parsed<TeamBody>(present(relay.sent[1]).content).lookups.map((item) => item.key), ["email:open@example.com"]);
  // Asking again for the private person, without private, answers from the history and still shares nothing.
  await call({ identifier: "secret@example.com" });
  assert.equal(buzz.requests.length, 2);
  assert.equal(relay.sent.length, 2);
  // An agent refresh of a private person stays private.
  await call({ identifier: "secret@example.com", refresh: true });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(buzz.requests.length, 3);
  assert.equal(relay.sent.length, 2);
}));

test("agent: private is optional (default false) and the instructions keep it for requests to look someone up privately", withStorage(async () => {
  const buzz = fakeBuzz({ relay: fakeRelay() });
  const instructions: AgentInstructions[] = [];
  buzz.ctx.agents.addInstructions = (item: AgentInstructions) => { instructions.push(item); };
  apply(host(buzz.ctx));
  const tool = buzz.registered.tools.enrich_contact;
  assert.deepEqual(tool.inputSchema.required, ["identifier"]);
  assert.equal(tool.inputSchema.properties.private.type, "boolean");
  assert.equal(tool.inputSchema.properties.private.default, false);
  assert.match(instructions[0].text, /private: true when the owner asks to look someone up privately or without sharing/);
  assert.match(tool.description, /private: true a new lookup is saved to the owner's history only and not shared/);
}));

test("agent: an older lookup without every section is asked again; if Enrich Layer fails, the older copy answers; a teammate's copy says contact details stay with them", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  storage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, profile: fixture }]));
  let status = 503;
  const relay = fakeRelay([sharedLookup(ALICE, { key: "email:sam@example.com", kind: "email", value: "sam@example.com", label: "sam@example.com" }, DEC_3, fullFixture)]);
  const buzz = fakeBuzz({ relay, respond: () => (status === 200 ? { status, body: JSON.stringify(fullFixture) } : { status, body: "{}" }) });
  apply(host(buzz.ctx));
  const tool = buzz.registered.tools.enrich_contact;
  const kept = parsed<Answer>(await tool.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/" }));
  assert.equal(buzz.requests.length, 1, "asked again");
  assert.equal(new URL(buzz.requests[0].url).searchParams.get("maxAgeSeconds"), "315360000");
  assert.match(present(kept.source), /^From the owner's Enrich Layer history/);
  assert.equal(kept.profile.fullName, "Dana Whitfield");
  status = 200;
  const fresh = parsed<Answer>(await tool.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/" }));
  assert.equal(buzz.requests.length, 2);
  assert.equal(fresh.profile.contactInformation.emails.length, 2);
  assert.equal(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE))[0].sections, "all");
  await tool.call({}, {}, { identifier: "https://www.example.com/in/dana-whitfield-demo/" });
  assert.equal(buzz.requests.length, 2, "then reused");
  const shared = parsed<Answer>(await tool.call({}, {}, { identifier: "sam@example.com" }));
  assert.equal(buzz.requests.length, 2, "a teammate's full lookup is reused");
  assert.equal(shared.profile.contactInformation.emails, undefined);
  assert.equal(shared.profile.activities, undefined);
  assert.match(present(shared.note), /^Contact details and recent posts are only in the copy of whoever looked this person up/);
}));

test("panel: a lookup whose posts were trimmed to fit the history says so where the posts were", async () => {
  const { dom, restore } = installDom();
  try {
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    const { activities: _activities, ...withoutPosts } = fullFixture;
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, sections: "all", activitiesTrimmed: true, profile: withoutPosts }]));
    const buzz = fakeBuzz({ relay: fakeRelay(), panels: fakePanels });
    const { root, doc } = await renderPage(buzz, dom);
    await act(async () => present(doc.querySelector(".el-enrich-item")).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
    await flush();
    const section = present(doc.querySelector('[data-workspace] section[data-section="Recent activity"]'));
    assert.equal(present(section.querySelector(".el-enrich-note")).textContent, "Older posts were not kept on this computer to save space; Refresh to fetch them.");
    assert.equal(buzz.requests.length, 0, "opening it asks nothing");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("page: one column set in every view and filter (Icon | Name | Type | Title | Looked up by | Date, Looked up by left out of Mine), search results included; narrow lists hide Type, then Looked up by", async () => {
  const { dom, restore } = installDom();
  try {
    const SAM: IdentifierFields = { key: "email:sam@example.com", kind: "email", value: "sam@example.com", label: "sam@example.com" };
    globalThis.localStorage.setItem(KEY_STORAGE, "sk_test");
    globalThis.localStorage.setItem(HISTORY_STORAGE, JSON.stringify([{ ...DANA, at: DEC_1, sections: "all", profile: fixture }]));
    globalThis.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:northwind.example", at: DEC_1 - 3_600_000,
      company: { name: "Northwind", domain: { resolved: "northwind.example", original: "northwind.example", alternatives: [] }, industry: "Logistics", employeeCount: 230, location: "Seattle" } }]));
    globalThis.localStorage.setItem(VIEW_STORAGE, JSON.stringify({ view: "all", kind: "all" }));
    const relay = fakeRelay([
      sharedIndex(BOB, [{ ...SAM, at: DEC_3, profile: { fullName: "Sam Lee", headline: "Buyer" } }], DEC_3),
      profileEvent(BOB, "Bob Ruiz", ""),
    ]);
    const respond = () => ({ status: 200, body: JSON.stringify(fixture) });
    const { root, doc, search } = await renderPage(fakeBuzz({ relay, respond, panels: fakePanels }), dom);
    const choose = async (selector: string) => { await act(async () => htmlElement(doc.querySelector(selector)).click()); await flush(); await flush(); };
    const WITH_BY = ["", "Name", "Type", "Title", "Looked up by", "Date"];
    const MINE = ["", "Name", "Type", "Title", "Date"];
    // Every table on the page: its header and each row's cells (class, then text).
    const tables = () => [...doc.querySelectorAll(".el-enrich-table:not([role=status])")].map((table) => ({
      view: table.getAttribute("data-view"),
      head: [...table.querySelectorAll(".el-enrich-list-head > span")].map((n) => n.textContent),
      rows: [...table.querySelectorAll(".el-enrich-item")].map((item) => [...item.children].map((n) => `${n.className.split(" ")[0]}:${n.textContent}`)),
    }));
    const cells = (row: readonly string[]) => row.map((cell) => cell.split(":")[0]);
    const expectColumns = (label: string, head: readonly string[]) => {
      const found = tables();
      assert.ok(found.length > 0, `${label}: a table`);
      for (const table of found) {
        assert.deepEqual(table.head, head, `${label}: header`);
        for (const row of table.rows) {
          assert.deepEqual(cells(row), head === MINE
            ? ["el-enrich-avatar", "el-enrich-name", "el-enrich-type", "el-enrich-headline", "el-enrich-time"]
            : ["el-enrich-avatar", "el-enrich-name", "el-enrich-type", "el-enrich-headline", "el-enrich-by", "el-enrich-time"], `${label}: ${row.join(" | ")}`);
        }
      }
      // No company or size column, and no location, anywhere.
      assert.equal(doc.querySelector(".el-enrich-list :is(.el-enrich-company, .el-enrich-id, .el-enrich-col-wide)"), null, `${label}: no company or size cell`);
      assert.doesNotMatch(present(doc.querySelector(".el-enrich-page")).textContent, /employees|Seattle|Austin/, `${label}: size and location only in the panel`);
      return found;
    };
    const kinds = ["all", "people", "companies"];
    for (const [view, head] of [["all", WITH_BY], ["mine", MINE], ["team", WITH_BY]] satisfies [string, string[]][]) {
      await choose(`.el-enrich-segmented button[data-view="${view}"]`);
      for (const kind of kinds) {
        await choose(`[data-kind-filter] button[data-kind="${kind}"]`);
        if (view === "team" && kind === "companies") { assert.equal(tables().length, 0, "Team keeps companies under Mine"); continue; }
        const [table] = expectColumns(`${view}/${kind}`, head);
        assert.equal(table.view, view, `${view}/${kind}: the table says its view`);
      }
    }
    // The type is its own column, the name holds the name only.
    await choose('.el-enrich-segmented button[data-view="all"]');
    await choose('[data-kind-filter] button[data-kind="all"]');
    const [all] = expectColumns("all/all", WITH_BY);
    assert.deepEqual(all.rows.map((row) => [row[1], row[2], row[3]]), [
      ["el-enrich-name:Sam Lee", "el-enrich-type:Person", "el-enrich-headline:Buyer"],
      ["el-enrich-name:Dana Whitfield", "el-enrich-type:Person", `el-enrich-headline:${doc.querySelectorAll(".el-enrich-item .el-enrich-headline")[1].textContent}`],
      ["el-enrich-name:Northwind", "el-enrich-type:Company", "el-enrich-headline:northwind.example · Logistics"],
    ]);
    assert.deepEqual(all.rows.map((row) => row[4]), ["el-enrich-by:BRBob Ruiz", "el-enrich-by:You", "el-enrich-by:You"], "the initials, then the name");
    assert.ok([...doc.querySelectorAll(".el-enrich-item .el-enrich-type > .el-enrich-kind")].length === 3, "each type in its pill");
    assert.equal(doc.querySelector(".el-enrich-name[data-kind-marker]"), null, "no marker before the name");
    // Typing a website only shows its hint: no results list, the history keeps its one table with the same columns.
    await choose('[data-kind-filter] button[data-kind="companies"]');
    await search("acme.com");
    const [history] = expectColumns("all/companies with a website typed", WITH_BY);
    assert.equal(doc.querySelector("[data-company-results]"), null, "no results list");
    assert.deepEqual(history.rows[0].slice(1, 5), ["el-enrich-name:Northwind", "el-enrich-type:Company", "el-enrich-headline:northwind.example · Logistics", "el-enrich-by:You"]);
    await choose('.el-enrich-segmented button[data-view="mine"]');
    expectColumns("mine/companies with a website typed", MINE);
    // Narrow lists: Type hides under 40rem, then Looked up by under 30rem; Name, Title and Date always stay.
    const css = ENRICH_CSS;
    assert.match(css, /^\[data-el-enrich\] :is\(\.el-enrich-list-head, \.el-enrich-item\) \{ display: grid; grid-template-columns: 1\.5rem minmax\(0, 1\.2fr\) minmax\(0, 2fr\) 5\.5rem;/m, "narrowest: icon, name, title, date");
    assert.match(css, /^\[data-el-enrich\] :is\(\.el-enrich-list-head, \.el-enrich-item\) > :is\(\.el-enrich-type, \.el-enrich-by\) \{ display: none; \}$/m);
    const block = (width: string) => css.slice(css.indexOf(`@container el-enrich-list (min-width: ${width})`), css.indexOf("\n}\n", css.indexOf(`@container el-enrich-list (min-width: ${width})`)));
    assert.match(block("30rem"), /\[data-view=all\], \[data-view=team\]\) :is\(\.el-enrich-list-head, \.el-enrich-item\) \{ grid-template-columns: 1\.5rem minmax\(0, 1\.2fr\) minmax\(0, 1\.4fr\) minmax\(0, 1\.1fr\) 5\.5rem; \}/);
    assert.match(block("30rem"), /\.el-enrich-item > \.el-enrich-by \{ display: flex; \}/);
    assert.doesNotMatch(block("30rem"), /el-enrich-type/, "Type still hidden from 30 to 40rem");
    assert.doesNotMatch(block("30rem"), /data-view=mine/, "Mine: no Looked up by at any width");
    assert.match(block("40rem"), /> \.el-enrich-type \{ display: block; \}/);
    assert.match(block("40rem"), /\[data-view=mine\] :is\(\.el-enrich-list-head, \.el-enrich-item\) \{ grid-template-columns: 1\.5rem minmax\(0, 1\.2fr\) 5\.5rem minmax\(0, 2fr\) 6\.5rem; \}/);
    assert.doesNotMatch(css, /min-width: 48rem\) \{\n  \[data-el-enrich\] :is\(\.el-enrich-list-head/, "no wider breakpoint adds columns");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

// Buzz 1.0.16 and later sign kind 30315 only as a NIP-38 `general` status (src-tauri/src/relay/validation.rs,
// valid_status: "Status rejected"), and keep each failed send in their outbox, refusing every send at 256 outstanding
// (src/features/relay/outbox.ts, MAX_PENDING). These fakes do the same, as far as sharing reads them.
type OutboxItem = { event: OutboxInput & { id: string }; delivery: "sending" | "accepted" | "unknown" | "failed" | "seen"; error?: string; refused?: true };
const outboxItem = (id: string, kind: number, d: string, delivery: OutboxItem["delivery"], error?: string): OutboxItem =>
  ({ event: { id, kind, tags: [["d", d]], content: "{}" }, delivery, ...(error ? { error } : {}) });
/**
 * Buzz's outbox over fakeRelay: a send is listed as "sending", then the signer settles it on the next turn: failed with
 * "Status rejected" when `refuse` says so, else accepted (and gone). `held` is what it loaded from earlier runs, listed
 * once ready() resolves.
 */
function buzzOutbox(relay: ReturnType<typeof fakeRelay>, { refuse = (input: OutboxInput) => input.kind === TEAM_KIND && dOf(input) !== "general", error = "Status rejected", held = [] as OutboxItem[] } = {}) {
  const items: OutboxItem[] = [];
  const listeners = new Set<() => void>();
  const dismissed: string[] = [];
  const notify = () => { for (const listener of [...listeners]) listener(); };
  let next = 0;
  Object.assign(relay.session.outbox, {
    send(input: OutboxInput) {
      const id = `out-${next++}`;
      relay.sent.push(input);
      items.push({ event: { ...input, id }, delivery: "sending" });
      setTimeout(() => {
        const at = items.findIndex((item) => item.event.id === id);
        if (at < 0) return;
        if (refuse(input)) items[at] = { ...present(items[at]), delivery: "failed", error };
        else items.splice(at, 1);
        notify();
      }, 0);
      return id;
    },
    snapshot: () => [...items],
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async dismiss(id: string) {
      dismissed.push(id);
      const at = items.findIndex((item) => item.event.id === id);
      if (at >= 0) items.splice(at, 1);
      notify();
    },
    async ready() { await Promise.resolve(); items.unshift(...held); notify(); },
  });
  return { items, dismissed, listeners };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

test("team: a shared lookup Buzz refuses (\"Status rejected\") is dismissed from its outbox, and this version shares nothing more in that community; lookups go on", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  const relay = fakeRelay();
  const outbox = buzzOutbox(relay);
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const call = async (identifier: string) => parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, { identifier }));
  await call("example.com/in/dana-whitfield-demo");
  await settle();
  assert.deepEqual(relay.sent.map((input) => dOf(input)), [TEAM_LOOKUP_D + DANA.key, TEAM_INDEX_D]);
  assert.deepEqual(outbox.dismissed, ["out-0", "out-1"], "both refused shares are dismissed");
  assert.deepEqual(outbox.items, [], "nothing of Enrich's is left in Buzz's outbox");
  assert.equal(outbox.listeners.size, 0, "settled shares are no longer watched");
  assert.deepEqual(parsed<unknown>(storage.getItem(TEAM_SHARE_REFUSED_STORAGE)), { "community:me": VERSION });

  const next = await call("someone@example.com");
  await settle();
  assert.equal(buzz.requests.length, 2, "the next lookup still asks Enrich Layer");
  assert.equal(next.source, "Enrich Layer, a new lookup; saved to the owner's history only (their Buzz does not accept shared lookups)");
  assert.equal(relay.sent.length, 2, "nothing more is sent");
  assert.deepEqual(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE)).map((e) => e.key).sort(), ["email:someone@example.com", DANA.key].sort(), "both are kept in Personal");

  // Another window or a reload reads the record: still nothing is sent.
  const again = fakeBuzz({ relay });
  apply(host(again.ctx));
  await again.registered.tools.enrich_contact.call({}, {}, { identifier: "other@example.com", refresh: true });
  await settle();
  assert.equal(relay.sent.length, 2);
}));

test("team: at start, only Enrich's own shares that settled as failed, unconfirmed or refused are dismissed; a refusal among them stops sharing", withStorage(async (storage) => {
  const relay = fakeRelay();
  const held = [
    outboxItem("own-refused", TEAM_KIND, TEAM_LOOKUP_D + DANA.key, "failed", "Status rejected"),
    outboxItem("own-unknown", TEAM_KIND, TEAM_INDEX_D, "unknown", "Timed out"),
    outboxItem("own-sending", TEAM_KIND, TEAM_INDEX_D, "sending"),
    outboxItem("general", TEAM_KIND, "general", "failed", "Status rejected"),
    outboxItem("hub", TEAM_KIND, "enrichlayer.hub/status", "failed", "Status rejected"),
    outboxItem("chat", 9, "", "failed", "Message rejected"),
  ];
  const outbox = buzzOutbox(relay, { held });
  apply(host(fakeBuzz({ relay }).ctx));
  await settle();
  assert.deepEqual(outbox.dismissed, ["own-refused", "own-unknown"]);
  assert.deepEqual(outbox.items.map((item) => item.event.id), ["own-sending", "general", "hub", "chat"]);
  assert.deepEqual(parsed<unknown>(storage.getItem(TEAM_SHARE_REFUSED_STORAGE)), { "community:me": VERSION });
  assert.equal(isTeamEvent({ kind: TEAM_KIND, tags: [["d", TEAM_D_PREFIX + "anything"]] }), true);
  assert.equal(isTeamEvent({ kind: TEAM_KIND, tags: [["d", "general"]] }), false);
  assert.equal(isTeamEvent({ kind: 9, tags: [["d", TEAM_INDEX_D]] }), false);
}));

test("team: a share that fails without a refusal is dismissed and sharing goes on; an older version's refusal does not stop this one", withStorage(async (storage) => {
  storage.setItem(KEY_STORAGE, "sk_test");
  storage.setItem(TEAM_SHARE_REFUSED_STORAGE, JSON.stringify({ "community:me": "0.0.1", "community:other": VERSION }));
  const relay = fakeRelay();
  const outbox = buzzOutbox(relay, { error: "Relay unavailable" });
  const buzz = fakeBuzz({ relay });
  apply(host(buzz.ctx));
  const call = async (identifier: string) => parsed<Answer>(await buzz.registered.tools.enrich_contact.call({}, {}, { identifier }));
  await call("example.com/in/dana-whitfield-demo");
  await settle();
  assert.deepEqual(outbox.dismissed, ["out-0", "out-1"]);
  assert.deepEqual(parsed<unknown>(storage.getItem(TEAM_SHARE_REFUSED_STORAGE)), { "community:me": "0.0.1", "community:other": VERSION }, "no refusal recorded");
  const next = await call("someone@example.com");
  await settle();
  assert.equal(next.source, "Enrich Layer, a new lookup; saved to the owner's history and shared with their Buzz community");
  assert.equal(relay.sent.length, 4, "the next lookup is shared");
}));

test("page: Team says plainly that this Buzz does not accept shared lookups once it refused them", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(VIEW_STORAGE, JSON.stringify({ view: "team", kind: "people" }));
    dom.window.localStorage.setItem(TEAM_SHARE_REFUSED_STORAGE, JSON.stringify({ "community:me": VERSION }));
    const relay = fakeRelay();
    buzzOutbox(relay);
    const { root, doc } = await renderPage(fakeBuzz({ relay, panels: fakePanels }), dom);
    assert.equal(present(doc.querySelector(".el-enrich-hint")).textContent, "This version of Buzz does not accept shared lookups, so yours are not shared.");
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});
