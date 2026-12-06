// Full company profiles (the v3 Company API): the company page URL from the free search, the request, credits and
// errors, the company history's size cap, sharing with the team (trimmed to fit), the panel's sections, reuse,
// Refresh and Retry, and the enrich_company agent tool, against fakes of Buzz's APIs. Synthetic company only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import React from "react";
import { act } from "react";
import {
  agentCompany, apply, ASK_AGENT_STORAGE, COMPANY_HISTORY_STORAGE, COMPANY_URL, companyLookupEvent, companyPageUrl, companyProfileRequest, companyProfileSections,
  companyProfileSummary, createCompanyHistory, fitCompanyHistory, KEY_STORAGE, lookupCompanyProfile, MAX_AGE_SECONDS, parseCompanyLookupEvent, pickCompany,
  HISTORY_STORAGE, TEAM_EVENT_MAX_BYTES, TEAM_KIND, TEAM_LOOKUP_D, TEAM_SHARING_STORAGE, createBackoff,
} from "../plugin.js";

{
  const boot = new JSDOM("<!doctype html><html><body></body></html>");
  globalThis.window = boot.window;
  globalThis.document = boot.window.document;
  globalThis.navigator ??= boot.window.navigator;
}
const { createRoot } = await import("react-dom/client");
delete globalThis.window;
delete globalThis.document;

const h = React.createElement;
const PROFILE = JSON.parse(readFileSync(new URL("./fixtures/company-full.json", import.meta.url), "utf8"));
const PAGE = "https://www.example.com/company/brightline-robotics";
const ME = "a".repeat(64);
const ALICE = "b".repeat(64);
/** A logo endpoint result: the company page URL under a key of the response's own (any key; found by its shape). */
const RESULT = { companyName: "Brightline Robotics", logoUrl: "https://logos.example.com/brightline.png", domain: { resolved: "brightline.example", original: "brightline.example", alternatives: [] },
  industry: "Robotics", employeeCount: 140, location: "Pittsburgh", networkPageUrl: PAGE };
const COMPANY = pickCompany(RESULT);
const dOf = (event) => event.tags.find((tag) => tag[0] === "d")?.[1];

function memoryStorage() {
  const data = new Map();
  return { getItem: (key) => (data.has(key) ? data.get(key) : null), setItem: (key, value) => { data.set(key, String(value)); }, removeItem: (key) => { data.delete(key); } };
}
const fakeHost = (respond) => {
  const requests = [];
  return { requests, request: async (req) => { requests.push(req); return respond(req); } };
};
/** The logo endpoint finds the company; the Company API answers `company` (a status and body) with 1 credit. */
const api = (company = () => ({ status: 200, body: JSON.stringify(PROFILE) })) => (req) => {
  const url = new URL(req.url);
  if (url.pathname === "/v3/company/logo") return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "0" }, body: JSON.stringify(url.searchParams.get("q") === "brightline.example" ? [RESULT] : []) };
  if (url.pathname === "/v3/company/search") return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "0" }, body: "[]" };
  if (url.pathname === "/v3/company") return { headers: { "X-EnrichLayer-Credit-Cost": "1" }, ...company(req) };
  return { status: 404, body: "{}" };
};

test("companyPageUrl: a search result's company page URL, found by its shape under any key; pickCompany keeps it", () => {
  assert.equal(companyPageUrl(RESULT), PAGE);
  assert.equal(companyPageUrl({ anyKey: "https://social.example/company/acme/", website: "https://acme.example/company" }), "https://social.example/company/acme/");
  assert.equal(companyPageUrl({ a: "https://acme.example/about", b: "http://social.example/company/acme", c: 3 }), "", "https only, path /company/<slug>");
  assert.equal(COMPANY.pageUrl, PAGE);
  assert.equal(createCompanyHistory(memoryStorage()).put(COMPANY, 1).company.pageUrl, PAGE);
});

test("request: GET /v3/company?url=<page> with every optional section, any cached age, 0 for Refresh", () => {
  const request = companyProfileRequest("sk_test", PAGE);
  const url = new URL(request.url);
  assert.equal(`${url.origin}${url.pathname}`, COMPANY_URL);
  assert.equal(url.searchParams.get("url"), PAGE);
  for (const section of ["fundingData", "exitData", "acquisitions", "extra", "activities"]) assert.equal(url.searchParams.get(section), "include", section);
  assert.equal(url.searchParams.get("maxAgeSeconds"), String(MAX_AGE_SECONDS));
  assert.equal(new URL(companyProfileRequest("sk_test", PAGE, { fresh: true }).url).searchParams.get("maxAgeSeconds"), "0");
  assert.equal(request.headers.Authorization, "Bearer sk_test");
});

test("lookupCompanyProfile: the profile with its credits and time; 400, 404, 409 and 429 as for a person", async () => {
  let t = 1_000;
  const now = () => (t += 900);
  const found = await lookupCompanyProfile(fakeHost(api()), "sk_test", PAGE, { now });
  assert.equal(found.profile.name, "Brightline Robotics");
  assert.equal(found.creditCost, 1);
  assert.equal(found.durationMs, 900);
  const fail = (status, description) => lookupCompanyProfile(fakeHost(api(() => ({ status, body: JSON.stringify({ description }) }))), "sk_test", PAGE);
  await assert.rejects(fail(400, "Must be company or showcase URL"), (error) => error.kind === "bad-input" && /Must be company/.test(error.message));
  await assert.rejects(fail(404), (error) => error.kind === "not-found" && error.message === "Company not found." && error.creditCost === 1);
  await assert.rejects(fail(409), (error) => error.kind === "stale");
  await assert.rejects(fail(403, "Insufficient credits"), (error) => error.kind === "credits");
  const backoff = createBackoff();
  await assert.rejects(lookupCompanyProfile(fakeHost(api(() => ({ status: 429, body: "{}" }))), "sk_test", PAGE, { backoff }), (error) => error.kind === "rate-limit" && Number.isFinite(error.retryAt));
  const host = fakeHost(api());
  await assert.rejects(lookupCompanyProfile(host, "sk_test", PAGE, { backoff }), (error) => error.kind === "rate-limit");
  assert.equal(host.requests.length, 0, "nothing goes out during the backoff");
  await assert.rejects(lookupCompanyProfile(host, "", PAGE), (error) => error.kind === "no-key");
});

test("company history: a full profile is kept with its credits and time; a later search keeps it; over the cap older profiles give way first", () => {
  const storage = memoryStorage();
  const companies = createCompanyHistory(storage);
  companies.put(COMPANY, 1, { durationMs: 300 });
  const entry = companies.putProfile(COMPANY, PROFILE, 2, { creditCost: 1, durationMs: 1_100 });
  assert.deepEqual([entry.profileAt, entry.creditCost, entry.profileDurationMs, entry.durationMs], [2, 1, 1_100, 300]);
  companies.put(COMPANY, 3);
  const reread = createCompanyHistory(storage).get("company:brightline.example");
  assert.equal(reread.profile.name, "Brightline Robotics", "a search after the profile keeps it");
  assert.equal(reread.creditCost, 1);

  const other = (i) => ({ key: `company:c${i}.example`, at: 10 - i, company: { ...COMPANY, name: `C${i}`, domain: { resolved: `c${i}.example`, original: "", alternatives: [] } }, profile: PROFILE, profileAt: 10 - i });
  const entries = [other(0), other(1), other(2)];
  const size = JSON.stringify(entries).length;
  const trimmed = fitCompanyHistory(entries, size - 3_000);
  assert.equal(trimmed.length, 3);
  assert.ok(trimmed[0].profile.activities, "the newest keeps its posts");
  assert.equal(trimmed[2].activitiesTrimmed, true, "the oldest gives up its posts first");
  const tight = fitCompanyHistory(entries, JSON.stringify(other(0)).length + 1_000);
  assert.equal(tight[0].profile.name, "Brightline Robotics");
  assert.ok(tight.slice(1).every((item) => !item.profile && item.profileTrimmed), "older ones keep only the free summary");
  assert.deepEqual(fitCompanyHistory([other(0)], 100), []);
});

test("sharing: the team copy has no emails, phone numbers or posts; too big for the relay, only the summary fields", () => {
  const entry = { key: "company:brightline.example", at: 5, company: COMPANY, profile: PROFILE, profileAt: 5, profileDurationMs: 900 };
  const input = companyLookupEvent(entry, "page");
  assert.equal(input.kind, TEAM_KIND);
  assert.equal(dOf(input), `${TEAM_LOOKUP_D}company:brightline.example`);
  const body = JSON.parse(input.content);
  assert.equal(body.kind, "company");
  assert.equal(body.profile.activities, undefined);
  assert.equal(body.profile.contactInformation.emails, undefined);
  assert.equal(body.profile.contactInformation.phoneNumbers, undefined);
  assert.equal(body.profile.funding.rounds.length, 2);
  const parsed = parseCompanyLookupEvent({ ...input, pubkey: ALICE, created_at: 1 });
  assert.deepEqual([parsed.key, parsed.company.name, parsed.summarized, parsed.durationMs, parsed.pubkey], ["company:brightline.example", "Brightline Robotics", false, 900, ALICE]);

  const huge = { ...PROFILE, similarCompanies: Array.from({ length: 400 }, (_, i) => ({ name: `Similar ${i}`, industries: [{ value: "Robotics", primary: true }], location: { city: "Somewhere far away" } })) };
  const trimmed = companyLookupEvent({ ...entry, profile: huge }, "page");
  assert.ok(new TextEncoder().encode(JSON.stringify(trimmed)).byteLength <= TEAM_EVENT_MAX_BYTES);
  const short = JSON.parse(trimmed.content);
  assert.equal(short.summarized, true);
  assert.equal(short.profile.similarCompanies, undefined);
  assert.deepEqual([short.profile.name, short.profile.description, short.profile.companySize.employeeCount, short.profile.funding.summary.roundsCount], ["Brightline Robotics", PROFILE.description, 140, 3]);
  assert.equal(parseCompanyLookupEvent({ ...trimmed, pubkey: ALICE }).summarized, true);
  assert.equal(parseCompanyLookupEvent({ ...input, pubkey: "nope" }), null);
});

test("panel content: header and sections in order; empty sections hidden; never the network's links", () => {
  const s = companyProfileSummary(PROFILE, COMPANY);
  assert.deepEqual([s.name, s.tagline, s.industry, s.location, s.website, s.size], ["Brightline Robotics", "Warehouse robots that tidy themselves", "Automation Machinery Manufacturing",
    "Pittsburgh, Pennsylvania, United States", "https://brightline.example/", "140 employees"]);
  assert.deepEqual(s.links.map((link) => link.label), ["X", "Facebook", "Crunchbase"]);
  const sections = companyProfileSections(PROFILE);
  assert.deepEqual(sections.map((section) => section.title), ["About", "Details", "Headcount", "Offices", "Funding", "Acquisitions", "Exits", "Similar companies", "Affiliated companies", "Posts", "Followers"]);
  const by = Object.fromEntries(sections.map((section) => [section.title, section]));
  assert.match(by.Headcount.text, /140 employees · \+21% in a year/);
  assert.equal(by.Headcount.series.length, 24);
  assert.equal(by.Posts.collapsed, true);
  assert.equal(by.Followers.text, "5,400 followers");
  assert.deepEqual(by["Similar companies"].items.map((item) => item.open), ["company:shelfwise", "company:gridpick"]);
  assert.doesNotMatch(JSON.stringify([s, sections]), /\/company\/|examplenet/i);
  assert.deepEqual(companyProfileSections({ name: "Bare" }), [], "nothing beyond the header: no sections");
  assert.deepEqual(companyProfileSections({ name: "Thin", description: "Makes things.", funding: { rounds: [] }, locations: [] }).map((section) => section.title), ["About"]);
});

test("agentCompany: compact, posts and series cut, no images, page links or network-named fields", () => {
  const out = agentCompany(PROFILE, COMPANY);
  assert.deepEqual([out.name, out.website, out.size], ["Brightline Robotics", "https://brightline.example/", "140 employees"]);
  assert.equal(out.profile.activities.posts.length, 20);
  assert.equal(out.postsOmitted, 10);
  assert.equal(out.profile.companySize.employeeCountOverTime.length, 12);
  assert.equal(out.profile.companySize.employeeCount, 140);
  assert.equal(out.profile.socialPresence.followerCountOverTime.length, 12);
  const text = JSON.stringify(out);
  assert.doesNotMatch(text, /examplenet|\/company\/|profileImageUrl|backgroundImageUrl|coordinates/i);
});

// ---- The plugin, against fakes of Buzz's APIs ----

function fakeRelay(events = []) {
  let clock = 1_800_000_000;
  const store = events.slice();
  const sent = [];
  const read = async (filters) => store.filter((event) => filters.some((filter) => (!filter.kinds || filter.kinds.includes(event.kind)) && (!filter.authors || filter.authors.includes(event.pubkey))
    && (!filter["#d"] || filter["#d"].includes(dOf(event)))));
  return { sent, session: { viewer: ME, read, readRemote: read,
    outbox: { supports: (kind) => kind === TEAM_KIND, send: async (input) => { sent.push(input); store.push({ ...input, pubkey: ME, created_at: ++clock }); return "ok"; } } } };
}
function fakeBuzz({ relay = fakeRelay(), respond = api(), notice = async () => "lookup" } = {}) {
  const registered = { panels: [], accessories: [], tools: {} };
  const requests = [];
  const opened = [];
  const notices = [];
  const navigated = [];
  const ctx = {
    react: React,
    effect: () => {},
    host: { request: async (req) => { requests.push(req); return respond(req); } },
    relay: { subscribe: () => () => {}, snapshot: () => ({ status: "ready", scope: "community:me", session: relay.session }) },
    agents: { addTool: (tool) => { registered.tools[tool.name] = tool; }, addInstructions: () => {} },
    pages: { register: () => {} },
    panels: { register: (panel) => registered.panels.push(panel), requestOpen: (request) => { opened.push(request); return true; }, useTabTitle: () => {} },
    conversation: { registerAccessory: (accessory) => registered.accessories.push(accessory) },
    navigation: { open: async (target) => { navigated.push(target); return { ok: true }; } },
    reflect: { get: (name) => (name === "notices" ? { show: async (content) => { notices.push(content); return notice(content); } } : undefined) },
  };
  return { ctx, registered, requests, opened, relay, notices, navigated };
}
function installDom() {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id=root></div><div id=panel></div></body></html>", { url: "https://buzz.test/" });
  const names = ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "localStorage"];
  const previous = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const k of names) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "off");
  dom.window.localStorage.setItem(TEAM_SHARING_STORAGE, "on");
  dom.window.localStorage.setItem(KEY_STORAGE, "sk_test");
  return { dom, restore() { for (const k of names) { if (previous[k]) Object.defineProperty(globalThis, k, previous[k]); else delete globalThis[k]; } dom.window.close(); } };
}
const flush = () => act(async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); });
const paths = (requests) => requests.map((r) => new URL(r.url).pathname);
async function openPanel(buzz, dom, key) {
  const panel = buzz.registered.panels.find((item) => item.matches(`enrichlayer.enrich.person:${key}`)) ?? buzz.registered.panels[0];
  const root = createRoot(dom.window.document.getElementById("panel"));
  await act(async () => root.render(h(panel.component, { target: buzz.opened.at(-1)?.target ?? key, close: () => {} })));
  await flush();
  const el = dom.window.document.getElementById("panel");
  const click = async (selector) => { await act(async () => el.querySelector(selector).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }))); await flush(); };
  return { root, el, click };
}
/** Clicks [Enrich] after the company's link in a message (the inline link renderer, else the line under it). */
async function clickEnrich(buzz, dom) {
  apply(buzz.ctx);
  const accessory = buzz.registered.accessories.find((item) => item.placement === "message");
  const root = createRoot(dom.window.document.getElementById("root"));
  await act(async () => root.render(h(accessory.component, { channelId: "chan-1", message: { id: "m1", content: "See https://brightline.example" }, canOpen: () => true, open: () => false })));
  await flush();
  const button = dom.window.document.querySelector("[data-el-enrich-message] [data-company-button], [data-el-enrich-message] button");
  await act(async () => button.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
  await flush();
  return root;
}

test("flow: [Enrich] on a company link searches free, then gets the full profile (1 credit), saves and shares it, opening nothing; its panel shows it; reopening asks nothing", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz();
    const root = await clickEnrich(buzz, dom);
    assert.equal(buzz.opened.length, 0, "the bracket shows the lookup; no panel opens");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo", "/v3/company"]);
    const { root: panelRoot, el, click } = await openPanel(buzz, dom, "company:brightline.example");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo", "/v3/company"], "the panel asks nothing more");
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("url"), PAGE);
    assert.ok(el.querySelector("[data-company-profile]"), "the full profile is shown");
    assert.equal(el.querySelector("h1").textContent, "Brightline Robotics");
    assert.equal(el.querySelector("[data-credits]").textContent, "Used 1 credit");
    assert.match(el.querySelector("[data-duration]").textContent, /^Took \d/);
    assert.deepEqual([...el.querySelectorAll("[data-section]")].map((s) => s.dataset.section),
      ["About", "Details", "Headcount", "Offices", "Funding", "Acquisitions", "Exits", "Similar companies", "Affiliated companies", "Posts", "Followers"]);
    assert.equal(el.querySelector("[data-section=Posts] .el-enrich-entry"), null, "posts start collapsed");
    assert.ok(el.querySelector("[data-section=Headcount] svg[data-series='24']"), "the headcount line");
    assert.equal([...el.querySelectorAll("a")].some((a) => /\/company\//.test(a.href)), false, "never a company page link");
    const saved = JSON.parse(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE));
    assert.equal(saved[0].profile.name, "Brightline Robotics");
    assert.equal(saved[0].creditCost, 1);
    assert.equal(buzz.relay.sent.length, 1, "shared with the team");
    assert.equal(dOf(buzz.relay.sent[0]), `${TEAM_LOOKUP_D}company:brightline.example`);

    // Refresh: a freshly fetched profile (maxAgeSeconds=0).
    await click("[data-refresh]");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo", "/v3/company", "/v3/company"]);
    assert.equal(new URL(buzz.requests[2].url).searchParams.get("maxAgeSeconds"), "0");
    // A similar company opens its own lookup.
    await click("[data-open-company='company:shelfwise']");
    assert.deepEqual(buzz.navigated.map((target) => target.params?.person), ["company:shelfwise"], "outside a conversation, on the Enrich Layer page");
    await act(async () => { panelRoot.unmount(); root.unmount(); });

    // Reopened: from the history, with no new request.
    const before = buzz.requests.length;
    const again = await openPanel(buzz, dom, "company:brightline.example");
    assert.ok(again.el.querySelector("[data-company-profile]"));
    assert.equal(buzz.requests.length, before);
    await act(async () => again.root.unmount());
  } finally {
    restore();
  }
});

test("errors: a failed profile says why with Retry and keeps the free summary; Retry gets it; without a company page, says so", async () => {
  const { dom, restore } = installDom();
  try {
    let status = 404;
    const buzz = fakeBuzz({ respond: api(() => (status === 200 ? { status: 200, body: JSON.stringify(PROFILE) } : { status, body: "{}" })) });
    const root = await clickEnrich(buzz, dom);
    const { root: panelRoot, el, click } = await openPanel(buzz, dom, "company:brightline.example");
    assert.equal(el.querySelector("[data-company-profile-error] strong").textContent, "No company profile found");
    assert.ok(el.querySelector("[data-company]"), "the free summary stays");
    status = 200;
    await click("[data-retry]");
    assert.ok(el.querySelector("[data-company-profile]"));
    assert.equal(el.querySelector("[data-company-profile-error]"), null);
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
  const second = installDom();
  try {
    const { [Object.keys(RESULT).at(-1)]: _page, ...withoutPage } = RESULT;
    const buzz = fakeBuzz({ respond: (req) => (new URL(req.url).pathname === "/v3/company/logo" ? { status: 200, body: JSON.stringify([withoutPage]) } : { status: 500, body: "{}" }) });
    const root = await clickEnrich(buzz, second.dom);
    const { root: panelRoot, el } = await openPanel(buzz, second.dom, "company:brightline.example");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo"]);
    assert.ok(el.querySelector("[data-no-company-page]"));
    assert.match(el.textContent, /Brightline Robotics/);
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    second.restore();
  }
});

test("panel content: a repeated Details label (NAICS) is shown once, its values listed under it", async () => {
  const naics = { foundedYear: 1990, naicsCodes: [{ code: "322120", title: "Paper Mills" }, { code: "322121", title: "Paper (except Newsprint) Mills" }, { code: "322130" }] };
  assert.deepEqual(companyProfileSections(naics), [{ title: "Details", items: [{ title: "Founded", subtitle: "1990" },
    { title: "NAICS", lines: ["322120 · Paper Mills", "322121 · Paper (except Newsprint) Mills", "322130"] }] }]);
  assert.deepEqual(companyProfileSections({ naicsCodes: [{ code: "322120", title: "Paper Mills" }] })[0].items, [{ title: "NAICS", subtitle: "322120 · Paper Mills" }], "one code: as before");
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "company:brightline.example", at: Date.UTC(2026, 11, 1), company: { ...COMPANY, pageUrl: PAGE },
      profile: { ...PROFILE, ...naics }, profileAt: Date.UTC(2026, 11, 1), sections: "all" }]));
    const buzz = fakeBuzz();
    apply(buzz.ctx);
    const { root, el } = await openPanel(buzz, dom, "company:brightline.example");
    const entries = [...el.querySelectorAll("[data-section=Details] .el-enrich-entry")];
    assert.deepEqual(entries.map((entry) => entry.querySelector(".el-enrich-entry-title").textContent), ["Founded", "Type", "NAICS"], "one NAICS label");
    assert.deepEqual([...entries[2].querySelectorAll(".el-enrich-entry-subtitle")].map((line) => line.textContent),
      ["322120 · Paper Mills", "322121 · Paper (except Newsprint) Mills", "322130"]);
    assert.equal(buzz.requests.length, 0);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

/** A company summary as Enrich Layer before 1.17.0 saved it: the free search's fields, no company page URL, no profile. */
const OLD_SUMMARY = { key: "company:brightline.example", at: Date.UTC(2026, 10, 20), durationMs: 900,
  company: { name: "Brightline Robotics", logoUrl: "", domain: { resolved: "brightline.example", original: "brightline.example", alternatives: [] },
    industry: "Robotics", employeeCount: 140, location: { city: "Pittsburgh", state: "Pennsylvania", country: "US" } } };
/** The message line under "See https://brightline.example", drawn without clicking: its [Enrich] / [View] button. */
async function companyLink(buzz, dom) {
  const accessory = buzz.registered.accessories.find((item) => item.placement === "message");
  const root = createRoot(dom.window.document.getElementById("root"));
  await act(async () => root.render(h(accessory.component, { channelId: "chan-1", message: { id: "m1", content: "See https://brightline.example" }, canOpen: () => true, open: () => false })));
  await flush();
  return { root, button: () => dom.window.document.querySelector("[data-el-enrich-message] [data-company-button]") };
}

test("upgrade: a summary saved before 1.17.0 reads [Enrich]; its panel finds its company page (free), gets the full profile once with Enriching under the summary, replaces the entry and reads [View]", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([OLD_SUMMARY]));
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    const answer = api();
    const buzz = fakeBuzz({ respond: async (req) => { if (new URL(req.url).pathname === "/v3/company") await held; return answer(req); } });
    apply(buzz.ctx);
    const link = await companyLink(buzz, dom);
    assert.deepEqual([link.button().textContent, link.button().dataset.state], ["[Enrich]", "idle"], "a summary alone is not enriched");

    // Opened from the history row (no [Enrich] click): the summary at once, its location formatted, the profile loading.
    const { root, el } = await openPanel(buzz, dom, "company:brightline.example");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo", "/v3/company"], "the free search for its company page, then the Company API");
    assert.equal(new URL(buzz.requests[1].url).searchParams.get("url"), PAGE);
    assert.deepEqual([el.querySelector("[data-company-enriching]").getAttribute("role"), el.querySelector("[data-company-enriching]").getAttribute("aria-label")],
      ["status", "Enriching Brightline Robotics"], "the brand loader under the summary");
    assert.equal(el.querySelector("[data-company-location]").textContent, "Pittsburgh, Pennsylvania, US");
    assert.equal(el.querySelector("[data-empty-detail]"), null, "never No more company data while the full profile loads");
    assert.equal(link.button().textContent, "[Enriching…]");

    release();
    await flush();
    assert.ok(el.querySelector("[data-company-profile]"), "the full profile replaces the summary");
    assert.deepEqual([...el.querySelectorAll("[data-section]")].map((s) => s.dataset.section).slice(0, 4), ["About", "Details", "Headcount", "Offices"]);
    const saved = JSON.parse(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE));
    assert.deepEqual([saved.length, saved[0].key, saved[0].sections, saved[0].profile.name, saved[0].company.pageUrl], [1, "company:brightline.example", "all", "Brightline Robotics", PAGE]);
    assert.equal(link.button().textContent, "[View]");
    await act(async () => root.unmount());

    // The full entry is reused: reopening asks nothing.
    const before = buzz.requests.length;
    const again = await openPanel(buzz, dom, "company:brightline.example");
    assert.ok(again.el.querySelector("[data-company-profile]"));
    assert.equal(buzz.requests.length, before, "no new request for a full profile");
    await act(async () => { again.root.unmount(); link.root.unmount(); });
  } finally {
    restore();
  }
});

test("upgrade: a saved summary with its company page asks the Company API alone; a failure keeps the summary with Retry, is not asked again on reopening, and Retry gets it", async () => {
  const { dom, restore } = installDom();
  try {
    dom.window.localStorage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ ...OLD_SUMMARY, company: { ...OLD_SUMMARY.company, pageUrl: PAGE } }]));
    let status = 500;
    const buzz = fakeBuzz({ respond: api(() => (status === 200 ? { status: 200, body: JSON.stringify(PROFILE) } : { status, body: "{}" })) });
    apply(buzz.ctx);
    let shown = await openPanel(buzz, dom, "company:brightline.example");
    assert.deepEqual(paths(buzz.requests), ["/v3/company"], "the page URL kept with the summary: no search");
    assert.ok(shown.el.querySelector("[data-company-profile-error]"), "says why");
    assert.ok(shown.el.querySelector("[data-company]"), "the free summary stays");
    assert.ok(shown.el.querySelector("[data-retry]"), "Retry");
    assert.equal(shown.el.querySelector("[data-company-enriching]"), null);
    assert.equal(shown.el.querySelector("[data-empty-detail]"), null, "never No more company data while the full profile can still be fetched");
    await act(async () => shown.root.unmount());

    shown = await openPanel(buzz, dom, "company:brightline.example");
    assert.equal(buzz.requests.length, 1, "asked once a session; reopening waits for Retry");
    status = 200;
    await shown.click("[data-retry]");
    assert.ok(shown.el.querySelector("[data-company-profile]"));
    assert.equal(JSON.parse(globalThis.localStorage.getItem(COMPANY_HISTORY_STORAGE))[0].sections, "all");
    await act(async () => shown.root.unmount());
  } finally {
    restore();
  }
});

test("reuse: a teammate's shared company profile opens with no Company API request; Private keeps a new one off the team", async () => {
  const { dom, restore } = installDom();
  try {
    const shared = companyLookupEvent({ key: "company:brightline.example", at: Date.UTC(2026, 11, 1), company: COMPANY, profile: PROFILE, profileAt: Date.UTC(2026, 11, 1) });
    const buzz = fakeBuzz({ relay: fakeRelay([{ ...shared, pubkey: ALICE, created_at: 1 }]) });
    const root = await clickEnrich(buzz, dom);
    const { root: panelRoot, el } = await openPanel(buzz, dom, "company:brightline.example");
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo"]);
    assert.equal(el.querySelector("[data-source]").dataset.source, "team");
    assert.ok(el.querySelector("[data-shared-note]"));
    assert.equal(buzz.relay.sent.length, 0);
    await act(async () => { panelRoot.unmount(); root.unmount(); });
  } finally {
    restore();
  }
});

test("agent tool enrich_company: full profile for one exact website match (1 credit), reused after, refresh and private; never asks first", async () => {
  const { dom, restore } = installDom();
  try {
    const buzz = fakeBuzz();
    apply(buzz.ctx);
    const tool = buzz.registered.tools.enrich_company;
    assert.ok(tool.inputSchema.properties.full && tool.inputSchema.properties.refresh && tool.inputSchema.properties.private);
    const first = JSON.parse(await tool.call({}, {}, { query: "brightline.example" }));
    assert.equal(first.profile.name, "Brightline Robotics");
    assert.match(first.source, /a new lookup; saved to the owner's history and shared/);
    assert.equal("pageUrl" in first.companies[0], false);
    assert.doesNotMatch(JSON.stringify(first), /\/company\/|examplenet/i);
    assert.deepEqual(paths(buzz.requests), ["/v3/company/logo", "/v3/company"]);
    const second = JSON.parse(await tool.call({}, {}, { query: "brightline.example" }));
    assert.match(second.source, /history/);
    assert.equal(paths(buzz.requests).filter((p) => p === "/v3/company").length, 1, "reused, no second credit");
    const free = JSON.parse(await tool.call({}, {}, { query: "brightline.example", full: false }));
    assert.equal(free.profile, undefined);
    const fresh = JSON.parse(await tool.call({}, {}, { query: "brightline.example", refresh: true, private: true }));
    assert.match(fresh.source, /freshly fetched.*private/);
    assert.equal(new URL(buzz.requests.at(-1).url).searchParams.get("maxAgeSeconds"), "0");
    assert.equal(buzz.relay.sent.length, 1, "the private refresh is not shared");
  } finally {
    restore();
  }
  const second = installDom();
  try {
    second.dom.window.localStorage.setItem(ASK_AGENT_STORAGE, "on");
    const buzz = fakeBuzz({ notice: async () => "cancel" });
    apply(buzz.ctx);
    const out = JSON.parse(await buzz.registered.tools.enrich_company.call({}, {}, { query: "brightline.example" }));
    assert.equal(out.profile.name, "Brightline Robotics");
    assert.equal(buzz.notices.length, 0, "company profiles never ask first, even with Ask before my agent looks someone up on");
  } finally {
    second.restore();
  }
});

test("panel: People at the company sit after the companies around it, before posts; Copy and Other websites stay", async () => {
  const { dom, restore } = installDom();
  try {
    const storage = dom.window.localStorage;
    createCompanyHistory(storage).putProfile({ ...COMPANY, domain: { ...COMPANY.domain, alternatives: ["brightline-robots.example"] } }, PROFILE, Date.now(), { creditCost: 1, durationMs: 800 });
    storage.setItem(HISTORY_STORAGE, JSON.stringify([{ key: "email:sam@brightline.example", kind: "email", value: "sam@brightline.example", label: "sam@brightline.example", at: Date.now(),
      sections: "all", profile: { fullName: "Sam Rivera", currentCompanies: ["Brightline Robotics"], experience: [{ title: "Engineer", company: { name: "Brightline Robotics", websiteUrl: "https://brightline.example" } }] } }]));
    const buzz = fakeBuzz();
    apply(buzz.ctx);
    const { root, el } = await openPanel(buzz, dom, "company:brightline.example");
    assert.deepEqual(buzz.requests, [], "from the history: nothing asked");
    const order = [...el.querySelectorAll("[data-section]")].map((s) => s.dataset.section);
    assert.deepEqual(order.slice(order.indexOf("Affiliated companies")), ["Affiliated companies", "People", "Posts", "Followers", "Other websites"]);
    assert.match(el.querySelector("[data-company-people]").textContent, /People at Brightline Robotics.*Sam Rivera/);
    assert.ok(el.querySelector("[data-company-copy]"));
    assert.equal(el.querySelector("[data-empty-detail]"), null);
    await act(async () => root.unmount());
  } finally {
    restore();
  }
});

test("funding: investor counts come from investorsCount, the field the v3 Company API returns (summary and each round)", () => {
  const funding = companyProfileSections(PROFILE).find((section) => section.title === "Funding");
  assert.match(funding.text, /\b7 investors\b/);
  assert.deepEqual(funding.items.map((item) => /\b(\d+) investors?\b/.exec(item.subtitle)?.[1]), ["4", "3"]);
  // The older name the plugin used to read is not in the API: a profile carrying only it shows no investor count.
  const old = JSON.parse(JSON.stringify(PROFILE).replaceAll('"investorsCount"', '"numberOfInvestors"'));
  assert.doesNotMatch(companyProfileSections(old).find((section) => section.title === "Funding").text, /investor/);
});
