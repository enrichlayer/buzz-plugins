// Company search: the query parser, the website filter, the Company Search request, the company history, message
// website buttons' detection and the enrich_company agent tool, against a fake of Buzz's host.
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {
  apply, COMPANY_HISTORY_STORAGE, COMPANY_RESOLVE_URL, COMPANY_SEARCH_URL, companyKey, companyResolveRequest, companySearchRequest, companySize, createCompanyHistory, isCompanySite, KEY_STORAGE,
  messageWebsites, NOT_COMPANY_SITES, parseCompanyQuery, parseIdentifier, personKey, personPanelTarget, pickCompany, searchCompanies, websiteDomain,
} from "./plugin.ts";
import type { HostRequest } from "@buzz/author";
import type { CompanyProfile } from "../src/types.ts";
import { host as supportHost, parsed, present, requestHost, valid } from "./support.ts";
import type { Reply, Tool } from "./support.ts";

/** What enrich_company answers, as far as these tests read it. */
type CompanyAnswer = Readonly<{ companies: readonly Readonly<{ name: string }>[]; message?: string; profile?: Readonly<{ name: string }>; source?: string }>;

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key) ?? null : null),
    setItem: (key: string, value: unknown) => { data.set(key, String(value)); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

/** Company Search results shaped like the v3 OpenAPI, synthetic companies only. */
const RESULTS = [
  { companyName: "Northwind", logoUrl: "https://logos.example.com/northwind.png", domain: { resolved: "northwind.example", original: "northwind.example", alternatives: [] },
    industry: "Software", employeeCount: 1200, location: "Austin, Texas" },
  { companyName: "Northwind Analytics", logoUrl: "http://logos.example.com/plain.png", domain: { resolved: "northwind-analytics.example", original: "nwa.example", alternatives: ["www.northwind.example"] },
    industry: "Data", employeeCount: 1, location: null },
  { companyName: "Northwind Labs", logoUrl: null, domain: { resolved: "labs.example", original: null, alternatives: [] }, industry: null, employeeCount: null, location: "Berlin" },
];
type Respond = (req: HostRequest) => Reply;
const fakeHost = (respond: Respond) => {
  const requests: HostRequest[] = [];
  return { requests, request: async (req: HostRequest) => { requests.push(req); return respond(req); } };
};
const ok = (body: unknown) => (): Reply => ({ status: 200, headers: { "X-EnrichLayer-Credit-Cost": "0" }, body: JSON.stringify(body) });
const PARADIGMS = [
  { companyName: "Paradigm", domain: { resolved: "paradigm.com", original: "paradigm.com", alternatives: [] }, industry: "Software" },
  { companyName: "Paradigm Health", domain: { resolved: "paradigmhealth.example", original: null, alternatives: [] }, industry: "Health" },
];
/** The company page URLs the Company Lookup answers with, by root domain (synthetic). */
const PAGES: Readonly<Record<string, string>> = { "paradigm.xyz": "https://network.example/company/paradigm", "northwind.example": "https://network.example/company/northwind" };
/** The Company Lookup answering a root domain with its company page URL (or none), 2 credits either way; Company Search by name answers `search`. */
const byEndpoint = (search: readonly object[]) => (req: HostRequest): Reply => {
  const url = new URL(req.url);
  if (url.pathname === "/api/v2/company/resolve") {
    return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: PAGES[String(url.searchParams.get("company_domain"))] ?? null }) };
  }
  if (url.pathname === "/v3/company") return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "1" }, body: JSON.stringify(COMPANY_FIXTURE) };
  return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "0" }, body: JSON.stringify(search) };
};
const COMPANY_FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/company-full.json", import.meta.url), "utf8")) as CompanyProfile;

test("parseCompanyQuery: a website searches by its main name and keeps its domain; anything else is a name", () => {
  assert.deepEqual(parseCompanyQuery("stripe.com"), { name: "stripe", domain: "stripe.com", key: "company:stripe.com", label: "stripe.com" });
  assert.deepEqual(parseCompanyQuery("https://www.Acme.co.uk/about?x=1"), { name: "acme", domain: "acme.co.uk", key: "company:acme.co.uk", label: "acme.co.uk" });
  assert.equal(valid(parseCompanyQuery("app.northwind.example")).name, "northwind");
  assert.deepEqual(parseCompanyQuery("  Stripe   Inc "), { name: "Stripe Inc", domain: null, key: "company:stripe inc", label: "Stripe Inc" });
  for (const input of ["", "  ", null, "a@b.co", "https://example.com/in/dana-whitfield-demo", "x".repeat(201)]) assert.ok(parseCompanyQuery(input).error, String(input));
  // A person's identifier is never a company, and a bare handle is no longer a person.
  assert.ok(parseIdentifier("stripe.com").error);
  assert.ok(parseIdentifier("dana-whitfield-demo").error);
});

test("websiteDomain and isCompanySite: hosts lower case without www.; platforms, shorteners, chat and free email are not companies", () => {
  assert.equal(websiteDomain("https://WWW.Northwind.Example/pricing"), "northwind.example");
  assert.equal(websiteDomain("northwind.example"), "northwind.example");
  assert.equal(websiteDomain("not a site"), null);
  assert.equal(websiteDomain("a@b.co"), null);
  assert.equal(isCompanySite("northwind.example"), true);
  for (const site of ["youtube.com", "m.youtube.com", "github.com", "bit.ly", "zoom.us", "gmail.com", "medium.com", "x.com"]) assert.equal(isCompanySite(site), false, site);
  assert.ok(NOT_COMPANY_SITES.length > 30);
});

test("messageWebsites: company links in text order, deduped, at most 3; profile links, platforms and code are skipped", () => {
  const text = "See https://northwind.example/pricing and https://www.northwind.example/ (again), `https://code.example/x`, "
    + "https://youtube.com/watch?v=1 https://example.com/in/dana-whitfield-demo https://labs.example. https://one.example https://two.example";
  assert.deepEqual(messageWebsites(text).map((w) => w.key), ["company:northwind.example", "company:labs.example", "company:one.example"]);
  assert.deepEqual(messageWebsites("https://labs.example")[0], { key: "company:labs.example", domain: "labs.example", label: "labs.example" });
  for (const nothing of ["", null, 42, "acme.com without a scheme", "mail me at a@gmail.com"]) assert.deepEqual(messageWebsites(nothing), []);
  assert.deepEqual(messageWebsites("mail me at a@b.co").map((w) => w.key), ["company:b.co"], "an email's company");
});

test("companyKey: company panel targets and routes; person keys stay person keys", () => {
  assert.equal(companyKey(personPanelTarget("company:stripe.com")), "company:stripe.com");
  assert.equal(companyKey("company:stripe inc"), "company:stripe inc");
  assert.equal(companyKey("company:"), null);
  assert.equal(companyKey("profile:dana-whitfield-demo"), null);
  assert.equal(personKey("company:stripe.com"), null);
  assert.equal(personKey("profile:dana-whitfield-demo"), "profile:dana-whitfield-demo");
});

test("request: GET COMPANY_RESOLVE_URL?company_domain=<domain> with the Bearer key", () => {
  const req = companyResolveRequest("sk_test", "paradigm.xyz");
  assert.equal(req.method, "GET");
  assert.equal(req.url, `${COMPANY_RESOLVE_URL}?company_domain=paradigm.xyz`);
  assert.equal(req.url, "https://enrichlayer.com/api/v2/company/resolve?company_domain=paradigm.xyz");
  assert.equal(present(req.headers).Authorization, "Bearer sk_test");
});

test("request: GET /v3/company/search?q=<name> with the Bearer key", () => {
  const req = companySearchRequest("sk_test", "stripe");
  assert.equal(req.method, "GET");
  assert.equal(req.url, `${COMPANY_SEARCH_URL}?q=stripe`);
  assert.equal(present(req.headers).Authorization, "Bearer sk_test");
});

test("pickCompany: only the shown fields, https logos only, domains lower case", () => {
  const picked = pickCompany({ ...RESULTS[1], extraUrl: "https://elsewhere.example/c/1" });
  assert.deepEqual(picked, { name: "Northwind Analytics", logoUrl: "", domain: { resolved: "northwind-analytics.example", original: "nwa.example", alternatives: ["northwind.example"] },
    industry: "Data", employeeCount: 1, location: "", pageUrl: "" });
  assert.equal(companySize(picked), "1 employee");
  assert.equal(companySize(pickCompany(RESULTS[0])), "1,200 employees");
  assert.equal(companySize(pickCompany(RESULTS[2])), "");
});

test("searchCompanies: a name returns every result from Company Search, free", async () => {
  const host = fakeHost(ok(RESULTS));
  const byName = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("Northwind")));
  assert.deepEqual(byName.companies.map((c) => c.name), ["Northwind", "Northwind Analytics", "Northwind Labs"]);
  assert.equal(byName.creditCost, 0);
  assert.equal(host.requests.length, 1);
  assert.equal(new URL(host.requests[0].url).searchParams.get("q"), "Northwind");
  const missing = await searchCompanies(requestHost(fakeHost(() => ({ status: 404, body: "{}" }))), "sk_test", valid(parseCompanyQuery("Nowhere Inc")));
  assert.deepEqual(missing.companies, [], "a 404 is no company found");
  await assert.rejects(searchCompanies(requestHost(fakeHost(() => ({ status: 401, body: "{}" }))), "sk_test", valid(parseCompanyQuery("Northwind"))), { kind: "invalid-key" });
  await assert.rejects(searchCompanies(requestHost(fakeHost(ok({ not: "a list" }))), "sk_test", valid(parseCompanyQuery("Northwind"))), { kind: "service" });
  await assert.rejects(searchCompanies(requestHost(host), "", valid(parseCompanyQuery("Northwind"))), { kind: "no-key" });
});

test("searchCompanies: a website makes one Company Lookup request (2 credits) and returns the one company named after it", async () => {
  const host = fakeHost(byEndpoint(PARADIGMS));
  let clock = 0;
  host.request = ((request: (req: HostRequest) => Promise<Reply>) => async (req: HostRequest) => { clock += 400; return request(req); })(host.request);
  const found = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("paradigm.xyz")), { now: () => clock });
  assert.deepEqual(host.requests.map((r) => r.url), [`${COMPANY_RESOLVE_URL}?company_domain=paradigm.xyz`], "exactly one request");
  assert.deepEqual(found.companies, [{ name: "paradigm.xyz", logoUrl: "", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] }, industry: "", employeeCount: null, location: "",
    pageUrl: "https://network.example/company/paradigm" }]);
  assert.equal(found.creditCost, 2);
  assert.equal(found.durationMs, 400, "how long the request took");
  assert.equal("closestByName" in found, false);
});

test("searchCompanies: a website nobody owns ({ url: null } or a 404) finds no company; errors and unreadable answers throw", async () => {
  const none = await searchCompanies(requestHost(fakeHost(byEndpoint(PARADIGMS))), "sk_test", valid(parseCompanyQuery("nowhere.example")));
  assert.deepEqual(none.companies, []);
  assert.equal(none.creditCost, 2, "the lookup still cost its credits");
  const notFound = fakeHost(() => ({ status: 404, body: "{}" }));
  assert.deepEqual((await searchCompanies(requestHost(notFound), "sk_test", valid(parseCompanyQuery("nowhere.example")))).companies, []);
  assert.equal(notFound.requests.length, 1, "no name search to fall back on");
  for (const [status, kind] of [[401, "invalid-key"], [403, "refused"], [429, "rate-limit"], [500, "service"]] as const) {
    await assert.rejects(searchCompanies(requestHost(fakeHost(() => ({ status, body: "{}" }))), "sk_test", valid(parseCompanyQuery("paradigm.xyz"))), { kind }, String(status));
  }
  for (const body of [JSON.stringify("text"), JSON.stringify(42), "not json"]) {
    await assert.rejects(searchCompanies(requestHost(fakeHost(() => ({ status: 200, body }))), "sk_test", valid(parseCompanyQuery("paradigm.xyz"))), { kind: "service", message: /unreadable response/ }, body);
  }
});

test("searchCompanies: a subdomain asks only for its root domain; a website never asks the logo or name search", async () => {
  const host = fakeHost(byEndpoint(PARADIGMS));
  const found = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("https://app.paradigm.xyz/login")));
  assert.deepEqual(host.requests.map((r) => r.url), [`${COMPANY_RESOLVE_URL}?company_domain=paradigm.xyz`]);
  assert.deepEqual(found.companies.map((c) => [c.name, c.domain.resolved]), [["paradigm.xyz", "paradigm.xyz"]]);
  for (const site of ["paradigm.xyz", "nowhere.example"]) {
    const sites = fakeHost(byEndpoint(PARADIGMS));
    await searchCompanies(requestHost(sites), "sk_test", valid(parseCompanyQuery(site)));
    assert.ok(sites.requests.every((r) => !/\/v3\/company\/(logo|search)/.test(new URL(r.url).pathname)), site);
  }
});

test("company history: newest first, deduped by domain, corrupt data dropped, stored in its own key", () => {
  const storage = memoryStorage();
  const companies = createCompanyHistory(storage);
  companies.put(pickCompany(RESULTS[0]), 1);
  companies.put(pickCompany(RESULTS[2]), 2);
  companies.put(pickCompany(RESULTS[0]), 3);
  assert.deepEqual(companies.list().map((e) => [e.key, e.at]), [["company:northwind.example", 3], ["company:labs.example", 2]]);
  assert.ok(storage.getItem(COMPANY_HISTORY_STORAGE));
  companies.put(pickCompany(RESULTS[2]), 4, { durationMs: 1_234 });
  assert.equal(present(createCompanyHistory(storage).get("company:labs.example")).durationMs, 1_234, "how long its search took is kept");
  assert.equal("durationMs" in present(createCompanyHistory(storage).get("company:northwind.example")), false);
  storage.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify([{ key: "nope" }, { key: "company:a.example", at: 1, company: { name: "A" } }]));
  assert.deepEqual(createCompanyHistory(storage).list().map((e) => e.key), ["company:a.example"]);
  storage.setItem(COMPANY_HISTORY_STORAGE, "{broken");
  assert.deepEqual(createCompanyHistory(storage).list(), []);
});

test("company history put: a website's kept full profile stays for the same company page and goes for a different one; the search's credits are recorded", async () => {
  const lookup = async (domain: string) => present((await searchCompanies(requestHost(fakeHost(byEndpoint([]))), "sk_test", valid(parseCompanyQuery(domain)))).companies[0]);
  const company = await lookup("paradigm.xyz");
  const storage = memoryStorage();
  const companies = createCompanyHistory(storage);
  const put = companies.put(company, 1, { creditCost: 2 });
  assert.equal(put.searchCreditCost, 2, "put records what the search cost");
  assert.equal(present(createCompanyHistory(storage).get("company:paradigm.xyz")).searchCreditCost, 2);
  companies.putProfile({ ...company, name: "Paradigm Capital" }, COMPANY_FIXTURE, 2, { creditCost: 1 });
  // The same company page again: the profile and its summary stay.
  const same = companies.put(company, 3, { creditCost: 2 });
  assert.equal(same.profile?.name, COMPANY_FIXTURE.name, "the full profile stays");
  assert.equal(same.company.name, "Paradigm Capital", "with its summary");
  assert.equal(same.searchCreditCost, 2);
  // Another company page for the same website: it replaces the entry and drops the profile.
  const other = companies.put({ ...company, pageUrl: "https://network.example/company/paradigm-other" }, 4, { creditCost: 2 });
  assert.equal(other.profile, undefined, "the old company's profile is dropped");
  assert.equal(other.sections, undefined);
  assert.equal(other.company.name, "paradigm.xyz");
  assert.equal(other.company.pageUrl, "https://network.example/company/paradigm-other");
  assert.equal(present(createCompanyHistory(storage).get("company:paradigm.xyz")).profile, undefined);
  assert.equal(createCompanyHistory(storage).list().length, 1);
});

test("agent tool enrich_company: a name searches for free; a website in the history answers without a request, a new one resolves (2 credits) and returns its full profile; none found says so", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = memoryStorage();
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  try {
    const host = fakeHost(byEndpoint(RESULTS));
    const tools: Record<string, Tool> = {};
    const shown: object[] = [];
    apply(supportHost({ react: React, effect: () => {}, host, agents: { addTool: (tool: Tool) => { tools[tool.name] = tool; }, addInstructions: () => {} }, pages: { register: () => {} },
      reflect: { get: (name: string) => (name === "notices" ? { show: async (content: object) => { shown.push(content); return "allow"; } } : undefined) } }));
    const tool = tools.enrich_company;
    assert.ok(tool, "enrich_company is registered");
    assert.deepEqual(tool.inputSchema.required, ["query"]);
    await assert.rejects(tool.call({}, {}, { query: "northwind.example" }), /not added an Enrich Layer API key/);
    storage.setItem(KEY_STORAGE, "sk_test");
    const paths = () => host.requests.map((r) => new URL(r.url).pathname);
    const byName = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "Northwind" }));
    assert.equal(shown.length, 0, "no confirmation: company searches by name cost nothing");
    assert.deepEqual(paths(), ["/v3/company/search"]);
    assert.deepEqual(byName.companies.map((c) => c.name), ["Northwind", "Northwind Analytics", "Northwind Labs"], "a name search is unchanged");
    assert.equal(byName.profile, undefined, "a name's profile is only fetched when asked for");
    const first = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "northwind.example" }));
    assert.deepEqual(paths().slice(1), ["/api/v2/company/resolve", "/v3/company"], "a new website resolves once (2 credits), then its full profile is the default");
    assert.deepEqual(first.companies.map((c) => c.name), ["northwind.example"]);
    assert.equal(present(first.profile).name, COMPANY_FIXTURE.name);
    assert.equal("logoUrl" in first.companies[0], false);
    assert.equal("closestByName" in first, false);
    const saved = parsed<readonly Readonly<{ key: string; searchCreditCost?: number }>[]>(storage.getItem(COMPANY_HISTORY_STORAGE));
    assert.equal(present(saved[0]).key, "company:northwind.example");
    assert.equal(present(saved[0]).searchCreditCost, 2, "what the lookup cost is kept with the company");
    const requestsBefore = host.requests.length;
    const again = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "https://www.northwind.example/about" }));
    assert.equal(host.requests.length, requestsBefore, "a website already in the history answers with no request");
    assert.equal(again.companies.length, 1);
    assert.equal(present(again.profile).name, present(first.profile).name);
    const none = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "nowhere.example" }));
    assert.deepEqual(none.companies, []);
    assert.match(present(none.message), /No company with the website nowhere\.example/);
    assert.equal("closestByName" in none, false);
    assert.equal(paths().slice(requestsBefore).join(), "/api/v2/company/resolve", "one request, no name search");
    assert.equal(parsed<readonly unknown[]>(storage.getItem(COMPANY_HISTORY_STORAGE)).length, 1, "no company is saved for a website nobody owns");
    await assert.rejects(tool.call({}, {}, { query: "a@b.co" }), /That is a person/);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
