// Company search: the query parser, the website filter, the Company Search request, the company history, message
// website buttons' detection and the enrich_company agent tool, against a fake of Buzz's host.
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {
  apply, COMPANY_HISTORY_STORAGE, COMPANY_LOGO_URL, COMPANY_SEARCH_URL, companyKey, companyLogoRequest, companySearchRequest, companySize, createCompanyHistory, isCompanySite, KEY_STORAGE,
  messageWebsites, NOT_COMPANY_SITES, parseCompanyQuery, parseIdentifier, personKey, personPanelTarget, pickCompany, searchCompanies, websiteDomain,
} from "./plugin.ts";
import type { HostRequest } from "@buzz/author";
import { host as supportHost, parsed, present, requestHost, valid } from "./support.ts";
import type { Reply, Tool } from "./support.ts";

/** What enrich_company answers, as far as these tests read it. */
type CompanyAnswer = Readonly<{ companies: readonly Readonly<{ name: string }>[]; closestByName?: readonly Readonly<{ name: string }>[]; message?: string }>;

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
/** The company logo endpoint resolving a domain (a fixture of its verified answer for one domain), Company Search by name. */
const LOGO: Readonly<Record<string, readonly object[]>> = { "paradigm.xyz": [{ companyName: "Paradigm", logoUrl: "https://logos.example.com/paradigm.png", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] },
  industry: "Venture Capital", employeeCount: 80, location: "San Francisco" }] };
const PARADIGMS = [
  { companyName: "Paradigm", domain: { resolved: "paradigm.com", original: "paradigm.com", alternatives: [] }, industry: "Software" },
  { companyName: "Paradigm Health", domain: { resolved: "paradigmhealth.example", original: null, alternatives: [] }, industry: "Health" },
];
const byEndpoint = (search: readonly object[]) => (req: HostRequest): Reply => {
  const url = new URL(req.url);
  const body = url.pathname.endsWith("/company/logo") ? LOGO[String(url.searchParams.get("q"))] ?? [] : search;
  return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "0" }, body: JSON.stringify(body) };
};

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

test("request: GET /v3/company/logo?q=<domain> with the Bearer key", () => {
  const req = companyLogoRequest("sk_test", "paradigm.xyz");
  assert.equal(req.method, "GET");
  assert.equal(req.url, `${COMPANY_LOGO_URL}?q=paradigm.xyz`);
  assert.equal(new URL(req.url).origin, "https://api.enrichlayer.com", "the host the manifest already allows");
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

test("searchCompanies: a name returns every result; a website keeps only its domain, the exact (resolved) match first", async () => {
  const host = fakeHost(ok(RESULTS));
  const byName = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("Northwind")));
  assert.deepEqual(byName.companies.map((c) => c.name), ["Northwind", "Northwind Analytics", "Northwind Labs"]);
  assert.equal(byName.creditCost, 0);
  assert.equal(new URL(host.requests[0].url).searchParams.get("q"), "Northwind");
  const byDomain = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("https://www.northwind.example")));
  assert.equal(host.requests[1].url, `${COMPANY_LOGO_URL}?q=northwind.example`, "a website asks the logo endpoint, which resolves domains, first");
  assert.equal(host.requests.length, 2, "a match there needs nothing else");
  assert.deepEqual(byDomain.companies.map((c) => c.name), ["Northwind", "Northwind Analytics"], "the resolved match first, then an alternative match");
  assert.equal(byDomain.closestByName, undefined);
  const none = await searchCompanies(requestHost(fakeHost(ok([]))), "sk_test", valid(parseCompanyQuery("nowhere.example")));
  assert.deepEqual(none.companies, []);
  assert.equal(none.closestByName, undefined, "nothing by name either: nothing to offer");
  const missing = await searchCompanies(requestHost(fakeHost(() => ({ status: 404, body: "{}" }))), "sk_test", valid(parseCompanyQuery("Nowhere Inc")));
  assert.deepEqual(missing.companies, [], "a 404 is no company found");
  await assert.rejects(searchCompanies(requestHost(fakeHost(() => ({ status: 401, body: "{}" }))), "sk_test", valid(parseCompanyQuery("Northwind"))), { kind: "invalid-key" });
  await assert.rejects(searchCompanies(requestHost(fakeHost(ok({ not: "a list" }))), "sk_test", valid(parseCompanyQuery("Northwind"))), { kind: "service" });
  await assert.rejects(searchCompanies(requestHost(host), "", valid(parseCompanyQuery("Northwind"))), { kind: "no-key" });
});

test("searchCompanies: a website only the logo endpoint resolves is found there; without it, the name search's domain matches, else its companies as closestByName", async () => {
  // paradigm.xyz: Company Search for "paradigm" only returns other Paradigms; the logo endpoint resolves the domain.
  const host = fakeHost(byEndpoint(PARADIGMS));
  let clock = 0;
  host.request = ((request: (req: HostRequest) => Promise<Reply>) => async (req: HostRequest) => { clock += 400; return request(req); })(host.request);
  const found = await searchCompanies(requestHost(host), "sk_test", valid(parseCompanyQuery("paradigm.xyz")), { now: () => clock });
  assert.deepEqual(found.companies.map((c) => [c.name, c.domain.resolved]), [["Paradigm", "paradigm.xyz"]]);
  assert.deepEqual(host.requests.map((r) => new URL(r.url).pathname), ["/v3/company/logo"]);
  assert.equal(found.creditCost, 0);
  assert.equal(found.durationMs, 400, "how long the requests took");
  // Not resolved by the logo endpoint, but a name match has the domain: that one.
  const fallback = fakeHost(byEndpoint([...PARADIGMS, { companyName: "Paradigm Ops", domain: { resolved: "paradigm-ops.example", alternatives: ["paradigmops.example"] } }]));
  const viaName = await searchCompanies(requestHost(fallback), "sk_test", valid(parseCompanyQuery("paradigmops.example")));
  assert.deepEqual(fallback.requests.map((r) => [new URL(r.url).pathname, new URL(r.url).searchParams.get("q")]),
    [["/v3/company/logo", "paradigmops.example"], ["/v3/company/search", "paradigmops"]]);
  assert.deepEqual(viaName.companies.map((c) => c.name), ["Paradigm Ops"]);
  assert.equal(viaName.closestByName, undefined);
  // Neither: the name search's companies, marked closestByName, instead of a dead end.
  const closest = await searchCompanies(requestHost(fakeHost(byEndpoint(PARADIGMS))), "sk_test", valid(parseCompanyQuery("paradigm.io")));
  assert.deepEqual(closest.companies.map((c) => c.name), ["Paradigm", "Paradigm Health"]);
  assert.equal(closest.closestByName, true);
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

test("agent tool enrich_company: searches without asking (no credits), filters a domain, keeps the exact match in the history", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = memoryStorage();
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  try {
    const host = fakeHost(ok(RESULTS));
    const tools: Record<string, Tool> = {};
    const shown: object[] = [];
    apply(supportHost({ react: React, effect: () => {}, host, agents: { addTool: (tool: Tool) => { tools[tool.name] = tool; }, addInstructions: () => {} }, pages: { register: () => {} },
      reflect: { get: (name: string) => (name === "notices" ? { show: async (content: object) => { shown.push(content); return "allow"; } } : undefined) } }));
    const tool = tools.enrich_company;
    assert.ok(tool, "enrich_company is registered");
    assert.deepEqual(tool.inputSchema.required, ["query"]);
    await assert.rejects(tool.call({}, {}, { query: "northwind.example" }), /not added an Enrich Layer API key/);
    storage.setItem(KEY_STORAGE, "sk_test");
    const out = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "northwind.example" }));
    assert.equal(shown.length, 0, "no confirmation: company searches cost nothing");
    assert.deepEqual(out.companies.map((c) => c.name), ["Northwind", "Northwind Analytics"]);
    assert.equal("logoUrl" in out.companies[0], false);
    assert.equal(present(parsed<readonly Readonly<{ key: string }>[]>(storage.getItem(COMPANY_HISTORY_STORAGE))[0]).key, "company:northwind.example");
    const none = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "nowhere.example" }));
    assert.deepEqual(none.companies, []);
    assert.match(present(none.message), /No company with the website nowhere\.example/);
    assert.deepEqual(present(none.closestByName).map((c) => c.name), ["Northwind", "Northwind Analytics", "Northwind Labs"], "the closest matches by name, not a dead end");
    assert.equal(parsed<readonly unknown[]>(storage.getItem(COMPANY_HISTORY_STORAGE)).length, 1, "a closest match is not saved as the website's company");
    await assert.rejects(tool.call({}, {}, { query: "a@b.co" }), /That is a person/);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
