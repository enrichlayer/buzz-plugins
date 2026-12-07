// Company lookup by website: the query parser, the website filter, the Company Lookup request, the company history, message
// website buttons' detection and the enrich_company agent tool, against a fake of Buzz's host.
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {
  apply, COMPANY_HISTORY_STORAGE, COMPANY_RESOLVE_URL, companyAt, companyKey, companyResolveRequest, companySize, createCompanyHistory, isCompanySite, KEY_STORAGE,
  messageWebsites, NOT_COMPANY_SITES, parseCompanyQuery, parseIdentifier, personKey, personPanelTarget, pickCompany, resolveCompanyPage, websiteDomain,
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
/** The company page URLs the Company Lookup answers with, by root domain (synthetic). */
const PAGES: Readonly<Record<string, string>> = { "paradigm.xyz": "https://network.example/company/paradigm", "northwind.example": "https://network.example/company/northwind" };
/** The Company Lookup answering a root domain with its company page URL (or none), 2 credits either way; the Company API answers the profile fixture. */
const byEndpoint = (req: HostRequest): Reply => {
  const url = new URL(req.url);
  if (url.pathname === "/api/v2/company/resolve") {
    return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "2" }, body: JSON.stringify({ url: PAGES[String(url.searchParams.get("company_domain"))] ?? null }) };
  }
  if (url.pathname === "/v3/company") return { status: 200, headers: { "X-EnrichLayer-Credit-Cost": "1" }, body: JSON.stringify(COMPANY_FIXTURE) };
  return { status: 404, body: "{}" };
};
const COMPANY_FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/company-full.json", import.meta.url), "utf8")) as CompanyProfile;

test("parseCompanyQuery: a website gives its domain (no name); a subdomain carries its registrable domain; a company name is an error", () => {
  assert.deepEqual(parseCompanyQuery("stripe.com"), { domain: "stripe.com", key: "company:stripe.com", label: "stripe.com" });
  assert.deepEqual(parseCompanyQuery("https://www.Acme.co.uk/about?x=1"), { domain: "acme.co.uk", key: "company:acme.co.uk", label: "acme.co.uk" });
  assert.equal("name" in valid(parseCompanyQuery("https://www.Acme.co.uk/about?x=1")), false);
  const sub = valid(parseCompanyQuery("app.northwind.example"));
  assert.equal(sub.domain, "app.northwind.example");
  assert.equal(sub.registrable, "northwind.example");
  assert.equal(parseCompanyQuery("Stripe Inc").error, "A company is looked up by its website. Enter a company's website, such as acme.com.");
  assert.equal(parseCompanyQuery("Acme").error, "A company is looked up by its website. Enter a company's website, such as acme.com.");
  for (const input of ["", "  ", null]) assert.equal(parseCompanyQuery(input).error, "Enter a company's website, such as acme.com.", String(input));
  assert.equal(parseCompanyQuery("x".repeat(201)).error, "That is too long for a company's website.");
  for (const input of ["a@b.co", "https://example.com/in/dana-whitfield-demo"]) assert.equal(parseCompanyQuery(input).error, "That is a person, not a company.", input);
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
  assert.equal(companyKey("company:stripe inc"), null, "a company is keyed by its website, never a name");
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

test("pickCompany: only the shown fields, https logos only, domains lower case", () => {
  const picked = pickCompany({ ...RESULTS[1], extraUrl: "https://elsewhere.example/c/1" });
  assert.deepEqual(picked, { name: "Northwind Analytics", logoUrl: "", domain: { resolved: "northwind-analytics.example", original: "nwa.example", alternatives: ["northwind.example"] },
    industry: "Data", employeeCount: 1, location: "", pageUrl: "" });
  assert.equal(companySize(picked), "1 employee");
  assert.equal(companySize(pickCompany(RESULTS[0])), "1,200 employees");
  assert.equal(companySize(pickCompany(RESULTS[2])), "");
});

test("resolveCompanyPage: one request to the resolve endpoint gives the company page URL and its 2 credits", async () => {
  const host = fakeHost(byEndpoint);
  let clock = 0;
  host.request = ((request: (req: HostRequest) => Promise<Reply>) => async (req: HostRequest) => { clock += 400; return request(req); })(host.request);
  const found = await resolveCompanyPage(requestHost(host), "sk_test", "paradigm.xyz", { now: () => clock });
  assert.deepEqual(host.requests.map((r) => r.url), [`${COMPANY_RESOLVE_URL}?company_domain=paradigm.xyz`], "exactly one request");
  assert.equal(found.pageUrl, "https://network.example/company/paradigm");
  assert.equal(found.creditCost, 2);
  assert.equal(found.durationMs, 400, "how long the request took");
});

test("resolveCompanyPage: { url: null } and a 404 give no page; errors and unreadable answers throw", async () => {
  const none = await resolveCompanyPage(requestHost(fakeHost(byEndpoint)), "sk_test", "nowhere.example");
  assert.equal(none.pageUrl, "");
  assert.equal(none.creditCost, 2, "the lookup still cost its credits");
  const notFound = fakeHost(() => ({ status: 404, body: "{}" }));
  assert.equal((await resolveCompanyPage(requestHost(notFound), "sk_test", "nowhere.example")).pageUrl, "");
  assert.equal(notFound.requests.length, 1, "no other request to fall back on");
  for (const [status, kind] of [[401, "invalid-key"], [403, "refused"], [429, "rate-limit"], [500, "service"]] as const) {
    await assert.rejects(resolveCompanyPage(requestHost(fakeHost(() => ({ status, body: "{}" }))), "sk_test", "paradigm.xyz"), { kind }, String(status));
  }
  for (const body of [JSON.stringify("text"), JSON.stringify(42), "not json"]) {
    await assert.rejects(resolveCompanyPage(requestHost(fakeHost(() => ({ status: 200, body }))), "sk_test", "paradigm.xyz"), { kind: "service", message: /unreadable response/ }, body);
  }
  await assert.rejects(resolveCompanyPage(requestHost(fakeHost(byEndpoint)), "", "paradigm.xyz"), { kind: "no-key" });
});

test("companyAt: a company not yet named, with its root domain and page URL", () => {
  assert.deepEqual(companyAt("paradigm.xyz", PAGES["paradigm.xyz"]), { name: "", logoUrl: "", domain: { resolved: "paradigm.xyz", original: "paradigm.xyz", alternatives: [] }, industry: "",
    employeeCount: null, location: "", pageUrl: "https://network.example/company/paradigm" });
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

test("company history put: the same company page keeps its full profile and summary; a different company page under the same key replaces the entry and drops its profile", () => {
  const company = companyAt("paradigm.xyz", PAGES["paradigm.xyz"]);
  const storage = memoryStorage();
  const companies = createCompanyHistory(storage);
  companies.putProfile({ ...company, name: "Paradigm Capital" }, COMPANY_FIXTURE, 2, { creditCost: 3 });
  // The same company page again: the profile and its summary stay.
  const same = companies.put(company, 3);
  assert.equal(same.profile?.name, COMPANY_FIXTURE.name, "the full profile stays");
  assert.equal(same.company.name, "Paradigm Capital", "with its summary");
  assert.equal(same.creditCost, 3);
  // Another company page for the same website: it replaces the entry and drops the profile.
  const other = companies.put({ ...companyAt("paradigm.xyz", "https://network.example/company/paradigm-other"), name: "Paradigm Other" }, 4);
  assert.equal(other.profile, undefined, "the old company's profile is dropped");
  assert.equal(other.sections, undefined);
  assert.equal(other.company.name, "Paradigm Other");
  assert.equal(other.company.pageUrl, "https://network.example/company/paradigm-other");
  assert.equal(present(createCompanyHistory(storage).get("company:paradigm.xyz")).profile, undefined);
  assert.equal(createCompanyHistory(storage).list().length, 1);
});

test("agent tool enrich_company: a new website resolves (2 credits) then gets its profile and is named by it; a repeat answers from history; none found says so; a name is refused", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = memoryStorage();
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  try {
    const host = fakeHost(byEndpoint);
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
    await assert.rejects(tool.call({}, {}, { query: "Northwind" }), /Enrich Layer: A company is looked up by its website\. Enter a company's website, such as acme\.com\./);
    assert.deepEqual(paths(), [], "a name makes no request");
    const first = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "northwind.example" }));
    assert.deepEqual(paths(), ["/api/v2/company/resolve", "/v3/company"], "a new website resolves once (2 credits), then its full profile is the default");
    assert.deepEqual(first.companies.map((c) => c.name), [COMPANY_FIXTURE.name], "named by the profile, never by the domain");
    assert.notEqual(first.companies[0].name, "northwind.example");
    assert.equal(present(first.profile).name, COMPANY_FIXTURE.name);
    assert.equal("logoUrl" in first.companies[0], false);
    const saved = parsed<readonly Readonly<{ key: string; creditCost?: number; profile?: object; company: Readonly<{ name: string }> }>[]>(storage.getItem(COMPANY_HISTORY_STORAGE));
    assert.equal(present(saved[0]).key, "company:northwind.example");
    assert.equal(present(saved[0]).creditCost, 3, "the resolve's 2 credits and the profile's 1 are kept with the company");
    assert.equal(present(saved[0]).company.name, COMPANY_FIXTURE.name);
    assert.ok(present(saved[0]).profile, "saved with its profile");
    const requestsBefore = host.requests.length;
    const again = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "https://www.northwind.example/about" }));
    assert.equal(host.requests.length, requestsBefore, "a website already in the history answers with no request");
    assert.equal(again.companies.length, 1);
    assert.equal(present(again.profile).name, present(first.profile).name);
    const none = parsed<CompanyAnswer>(await tool.call({}, {}, { query: "nowhere.example" }));
    assert.deepEqual(none.companies, []);
    assert.match(present(none.message), /No company with the website nowhere\.example/);
    assert.equal(paths().slice(requestsBefore).join(), "/api/v2/company/resolve", "one request");
    assert.equal(parsed<readonly unknown[]>(storage.getItem(COMPANY_HISTORY_STORAGE)).length, 1, "no company is saved for a website nobody owns");
    await assert.rejects(tool.call({}, {}, { query: "a@b.co" }), /That is a person/);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
