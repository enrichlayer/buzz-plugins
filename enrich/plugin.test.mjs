// Enrich: identifier detection, the lookup history, the Person API request and its errors, and the view of a
// response, against a fixture shaped by Enrich Layer's v3 OpenAPI (fixtures/openapi-v3-person.json).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseIdentifier, createHistory, lookupPerson, personRequest, profileSummary, profileSections, compactProfile,
  creditCostOf, creditText, formatDate, formatDay, dateRange, createBackoff, readKey, saveKey, removeKey, EnrichError, ERROR_STATES,
  HISTORY_STORAGE, KEY_STORAGE, HISTORY_MAX, MAX_AGE_SECONDS,
} from "./plugin.js";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8"));
const openapi = JSON.parse(readFileSync(new URL("./fixtures/openapi-v3-person.json", import.meta.url), "utf8"));
const operation = openapi["GET /v3/person"];

export function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    data,
  };
}

test("identifiers: LinkedIn URLs in every common shape become one profile name", () => {
  for (const input of [
    "https://www.linkedin.com/in/dana-whitfield-demo/",
    "https://www.linkedin.com/in/dana-whitfield-demo",
    "http://linkedin.com/in/dana-whitfield-demo",
    "linkedin.com/in/dana-whitfield-demo/",
    "www.linkedin.com/in/dana-whitfield-demo?utm_source=share&utm_medium=member_desktop",
    "https://uk.linkedin.com/in/dana-whitfield-demo/#experience",
    "  https://www.linkedin.com/in/Dana-Whitfield-Demo/  ",
    "in/dana-whitfield-demo",
    "dana-whitfield-demo",
  ]) {
    const id = parseIdentifier(input);
    assert.equal(id.kind, "profile", input);
    assert.equal(id.key, "profile:dana-whitfield-demo", input);
    assert.equal(id.value.toLowerCase(), "dana-whitfield-demo", input);
  }
  assert.equal(parseIdentifier("https://www.linkedin.com/in/j%C3%BCrgen-m%C3%BCller/").value, "jürgen-müller");
  assert.equal(parseIdentifier("linkedin.com/in/x-y/").label, "linkedin.com/in/x-y");
});

test("identifiers: emails are lower-cased and keyed as emails", () => {
  const id = parseIdentifier(" Dana.Whitfield+work@Northwind.example.com ");
  assert.deepEqual(id, { kind: "email", value: "dana.whitfield+work@northwind.example.com", key: "email:dana.whitfield+work@northwind.example.com", label: "dana.whitfield+work@northwind.example.com" });
  assert.equal(parseIdentifier("mailto:a@b.co").value, "a@b.co");
});

test("identifiers: junk is refused with a reason", () => {
  for (const input of ["", "   ", null, 42, "a@b", "two words", "https://example.com/in/dana", "https://www.linkedin.com/company/northwind/",
    "https://www.linkedin.com/", "ab", "https://www.linkedin.com/in/", "dana@", "@", "x".repeat(400), "https://www.linkedin.com/in/%E0%A4%A/"]) {
    const id = parseIdentifier(input);
    assert.ok(id.error, `${JSON.stringify(input)} should be refused`);
    assert.equal(id.kind, undefined);
  }
});

test("history: add, dedupe by identifier, newest first, persisted across a new store", () => {
  const storage = memoryStorage();
  const history = createHistory(storage);
  const dana = parseIdentifier("https://www.linkedin.com/in/dana-whitfield-demo/");
  const sam = parseIdentifier("sam@example.com");
  history.put(dana, fixture, 1000);
  history.put(sam, { fullName: "Sam" }, 2000);
  assert.deepEqual(history.list().map((e) => e.key), [sam.key, dana.key]);
  // The same person typed differently moves to the top with the refreshed result.
  history.put(parseIdentifier("linkedin.com/in/Dana-Whitfield-Demo"), { ...fixture, headline: "New headline" }, 3000);
  assert.deepEqual(history.list().map((e) => e.key), [dana.key, sam.key]);
  assert.equal(history.list()[0].profile.headline, "New headline");
  // A restart reads the same history from storage.
  const again = createHistory(storage);
  assert.deepEqual(again.list().map((e) => [e.key, e.at]), [[dana.key, 3000], [sam.key, 2000]]);
  assert.equal(again.get(sam.key).profile.fullName, "Sam");
});

test("history: bounded by count and size, least recently used dropped first", () => {
  const storage = memoryStorage();
  const history = createHistory(storage, { max: 3 });
  for (let i = 0; i < 5; i += 1) history.put(parseIdentifier(`person-${i}`), { fullName: `P${i}` }, i);
  assert.deepEqual(history.list().map((e) => e.value), ["person-4", "person-3", "person-2"]);
  assert.equal(JSON.parse(storage.getItem(HISTORY_STORAGE)).length, 3);
  const small = createHistory(memoryStorage(), { maxChars: 600 });
  for (let i = 0; i < 5; i += 1) small.put(parseIdentifier(`person-${i}`), { fullName: `P${i}`, about: "x".repeat(150) }, i);
  assert.ok(small.list().length < 5 && small.list().length >= 1);
  assert.equal(small.list()[0].value, "person-4", "the newest lookup always stays");
  assert.equal(HISTORY_MAX, 200);
});

test("history: fail records a failed lookup (no profile) within the same caps, never over a kept profile; put replaces it", () => {
  const storage = memoryStorage();
  const history = createHistory(storage, { max: 3 });
  const dana = parseIdentifier("dana-whitfield-demo");
  const sam = parseIdentifier("sam@example.com");
  history.put(dana, fixture, 1000);
  assert.equal(history.fail(dana, { kind: "service", message: "down" }, 2000), null, "a failed Refresh keeps the profile");
  assert.ok(history.get(dana.key).profile);
  const failed = history.fail(sam, { kind: "not-found", message: "Person not found" }, 3000, { private: true });
  assert.deepEqual(failed, { key: sam.key, kind: sam.kind, value: sam.value, label: sam.label, at: 3000, error: { kind: "not-found", message: "Person not found" }, private: true });
  assert.deepEqual(createHistory(storage).list().map((e) => e.key), [sam.key, dana.key], "kept across a restart");
  assert.equal(history.share(sam.key), null, "a failure cannot be shared");
  history.put(sam, { fullName: "Sam" }, 4000);
  assert.deepEqual(history.get(sam.key).profile, { fullName: "Sam" });
  assert.equal("error" in history.get(sam.key), false);
  for (let i = 0; i < 3; i += 1) history.fail(parseIdentifier(`person-${i}`), { kind: "service", message: "" }, 5000 + i);
  assert.deepEqual(history.list().map((e) => e.value), ["person-2", "person-1", "person-0"], "failures count toward the cap");
  history.forgetFailure(parseIdentifier("person-1").key);
  assert.deepEqual(history.list().map((e) => e.value), ["person-2", "person-0"]);
  // A stored failure with a malformed error is dropped; an entry with a profile reads as a lookup with a profile.
  const bad = [{ ...failed, error: { kind: 1 } }, { ...failed, key: "email:c@d.co", profile: { fullName: "C" }, error: failed.error }];
  assert.deepEqual(createHistory(memoryStorage({ [HISTORY_STORAGE]: JSON.stringify(bad) })).list().map((e) => e.key), ["email:c@d.co"]);
});

test("history: a full storage drops the oldest until it fits", () => {
  const storage = memoryStorage();
  const set = storage.setItem;
  storage.setItem = (key, value) => { if (String(value).length > 300) throw new Error("QuotaExceededError"); set(key, value); };
  const history = createHistory(storage);
  for (let i = 0; i < 4; i += 1) history.put(parseIdentifier(`person-${i}`), { fullName: `P${i}`, about: "y".repeat(60) }, i);
  assert.ok(history.list().length >= 1 && history.list().length < 4);
  assert.equal(history.list()[0].value, "person-3");
});

test("history: corrupt or foreign data reads as empty or keeps only valid entries", () => {
  for (const raw of ["{not json", "null", "42", '{"a":1}', '"text"']) assert.deepEqual(createHistory(memoryStorage({ [HISTORY_STORAGE]: raw })).list(), [], raw);
  const good = { key: "email:a@b.co", kind: "email", value: "a@b.co", label: "a@b.co", at: 5, profile: { fullName: "A" } };
  const mixed = [null, 1, "x", { key: "email:x@y.co" }, { ...good, profile: [] }, { ...good, at: "soon" }, good, { ...good, at: 1 }];
  const history = createHistory(memoryStorage({ [HISTORY_STORAGE]: JSON.stringify(mixed) }));
  assert.deepEqual(history.list(), [good]);
  const throwing = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } };
  const safe = createHistory(throwing);
  assert.deepEqual(safe.list(), []);
  safe.put(parseIdentifier("a@b.co"), { fullName: "A" });
  safe.clear();
  assert.deepEqual(safe.list(), []);
});

test("history: Clear history empties it and notifies the page", () => {
  const storage = memoryStorage();
  const history = createHistory(storage);
  let calls = 0;
  history.subscribe(() => { calls += 1; });
  history.put(parseIdentifier("a@b.co"), { fullName: "A" });
  history.clear();
  assert.equal(calls, 2);
  assert.deepEqual(history.list(), []);
  assert.equal(storage.getItem(HISTORY_STORAGE), null);
});

test("API key: saved trimmed, read back, removed; never empty", () => {
  const storage = memoryStorage();
  assert.equal(readKey(storage), "");
  assert.throws(() => saveKey(storage, "  "), /API key/);
  saveKey(storage, "  sk_test_123  ");
  assert.equal(storage.getItem(KEY_STORAGE), "sk_test_123");
  assert.equal(readKey(storage), "sk_test_123");
  removeKey(storage);
  assert.equal(readKey(storage), "");
});

test("request: one identifier parameter, any cached age (MAX_AGE_SECONDS), no paid sections, Bearer key", () => {
  const params = operation.parameters.map((p) => p.name);
  for (const [input, name] of [["dana-whitfield-demo", "profile"], ["a@b.co", "email"]]) {
    const req = personRequest("sk_test", parseIdentifier(input));
    const url = new URL(req.url);
    assert.equal(`${url.origin}${url.pathname}`, `${openapi.servers[0].url}/v3/person`);
    assert.equal(req.method, "GET");
    assert.equal(req.headers.Authorization, "Bearer sk_test");
    assert.deepEqual([...url.searchParams.keys()], [name, "maxAgeSeconds"]);
    for (const key of url.searchParams.keys()) assert.ok(params.includes(key), key);
  }
  // The OpenAPI sets no maximum and no "any age" value, so the cache is always accepted with 10 years (365-day years).
  const maxAge = operation.parameters.find((p) => p.name === "maxAgeSeconds").schema;
  assert.deepEqual([maxAge.type, maxAge.minimum, "maximum" in maxAge], ["integer", 0, false]);
  assert.equal(MAX_AGE_SECONDS, 10 * 365 * 86_400);
  assert.ok(MAX_AGE_SECONDS <= 2 ** 31 - 1, "fits a 32-bit integer");
  assert.equal(new URL(personRequest("sk_test", parseIdentifier("a@b.co")).url).searchParams.get("maxAgeSeconds"), "315360000");
  // Every optional paid section defaults to excluded, so leaving them out keeps them excluded.
  for (const name of ["socialLink", "phoneNumber", "personalEmail", "workEmail", "careerInsight", "developerProfile", "activities"]) {
    assert.equal(operation.parameters.find((p) => p.name === name).schema.default, "exclude", name);
  }
  assert.equal(openapi.securitySchemes.BearerAuth.scheme, "bearer");
});

test("lookup: success returns the profile through host.request; a reported credit cost comes with it", async () => {
  const seen = [];
  let headers = {};
  const host = { request: async (req) => { seen.push(req); return { status: 200, headers, body: JSON.stringify(fixture) }; } };
  const id = parseIdentifier("https://www.linkedin.com/in/dana-whitfield-demo/");
  const result = await lookupPerson(host, "sk_test", id);
  assert.deepEqual(Object.keys(result), ["profile"], "no credit cost reported: nothing about credits");
  assert.equal(result.profile.fullName, "Dana Whitfield");
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /profile=dana-whitfield-demo/);
  headers = { "x-enrichlayer-credit-cost": "1", "x-request-id": "r1" };
  assert.equal((await lookupPerson(host, "sk_test", id)).creditCost, 1);
  // The header the v3 OpenAPI documents on every response.
  assert.ok(operation.responses["200"].headers["X-EnrichLayer-Credit-Cost"]);
  assert.equal(creditCostOf({ "X-EnrichLayer-Credit-Cost": "3" }), 3);
  for (const bad of [undefined, null, {}, { "x-enrichlayer-credit-cost": "" }, { "x-enrichlayer-credit-cost": "lots" }, { "x-enrichlayer-credit-cost": "-1" }]) assert.equal(creditCostOf(bad), undefined);
  assert.equal(creditText(1), "Used 1 credit");
  assert.equal(creditText(0), "Used 0 credits");
  // An error response's cost is kept too.
  const failing = { request: async () => ({ status: 404, headers: { "x-enrichlayer-credit-cost": "0" }, body: JSON.stringify({ code: 404, description: "Person not found" }) }) };
  await assert.rejects(lookupPerson(failing, "k", id), { kind: "not-found", creditCost: 0 });
});

test("history: a reported credit cost is stored with the lookup, and left out when there is none", () => {
  const history = createHistory(memoryStorage());
  assert.equal(history.put(parseIdentifier("a@b.co"), { fullName: "A" }, 1, { creditCost: 2 }).creditCost, 2);
  assert.equal("creditCost" in history.put(parseIdentifier("c@d.co"), { fullName: "C" }, 2), false);
});

test("lookup: each documented error response becomes its own state", async () => {
  const examples = (code) => {
    const content = operation.responses[code].content["application/json"];
    return content.examples ? Object.values(content.examples).map((e) => e.value) : [content.example];
  };
  const expect = { 400: "bad-input", 401: "invalid-key", 404: "not-found", 409: "stale", 429: "rate-limit", 500: "service", 503: "service" };
  assert.deepEqual(Object.keys(operation.responses).sort(), ["200", "400", "401", "403", "404", "409", "429", "500", "503"], "every documented status is mapped here");
  const id = parseIdentifier("a@b.co");
  for (const [code, kind] of Object.entries(expect)) {
    for (const body of examples(code)) {
      const host = { request: async () => ({ status: Number(code), body: JSON.stringify(body) }) };
      await assert.rejects(lookupPerson(host, "k", id), (error) => error instanceof EnrichError && error.kind === kind && error.message === body.description && error.status === Number(code), `${code} ${body.description}`);
    }
  }
  // 403: each documented reason gets its own plain title; the text is Enrich Layer's own. An unknown reason is "refused".
  const kinds = {};
  for (const [name, { value }] of Object.entries(operation.responses["403"].content["application/json"].examples)) {
    const host = { request: async () => ({ status: 403, body: JSON.stringify(value) }) };
    await lookupPerson(host, "k", id).catch((error) => { assert.equal(error.message, value.description); kinds[name] = [error.kind, ERROR_STATES[error.kind].title]; });
  }
  assert.deepEqual(kinds, {
    "Account has been suspended": ["suspended", "Account suspended"],
    "Account has been deleted": ["deleted", "Account deleted"],
    "Insufficient credits": ["credits", "Out of Enrich Layer credits"],
    "Auto top-up limit reached": ["top-up-limit", "Auto top-up limit reached"],
  });
  await assert.rejects(lookupPerson({ request: async () => ({ status: 403, body: JSON.stringify({ code: 403, description: "Something new" }) }) }, "k", id), { kind: "refused", message: "Something new" });
  assert.equal(ERROR_STATES.refused.title, "Enrich Layer refused this key");
  // 409 (should not happen with any cached age accepted) is a plain state: no cached-profile offer.
  const conflict = examples("409")[0];
  const stale = await lookupPerson({ request: async () => ({ status: 409, body: JSON.stringify(conflict) }) }, "k", id).catch((error) => error);
  assert.equal(stale.kind, "stale");
  assert.equal("cachedProfileAgeSeconds" in stale, false);
  assert.doesNotMatch(ERROR_STATES.stale.title + ERROR_STATES.stale.advice, /cached/i);
  // Undocumented statuses, an unreadable body, a failed connection, no key.
  await assert.rejects(lookupPerson({ request: async () => ({ status: 402, body: "" }) }, "k", id), { kind: "service" });
  await assert.rejects(lookupPerson({ request: async () => ({ status: 200, body: "<html>" }) }, "k", id), { kind: "service" });
  await assert.rejects(lookupPerson({ request: async () => { throw new Error("offline"); } }, "k", id), { kind: "network" });
  let called = false;
  await assert.rejects(lookupPerson({ request: async () => { called = true; } }, "", id), { kind: "no-key" });
  assert.equal(called, false, "no request without a key");
  for (const kind of ["no-key", "bad-input", "not-found", "invalid-key", "credits", "top-up-limit", "suspended", "deleted", "refused", "rate-limit", "stale", "service", "network"]) {
    assert.ok(ERROR_STATES[kind]?.title && ERROR_STATES[kind]?.advice, kind);
  }
});

/** Every key in value is a property the schema declares, recursively: the fixture is shaped like the real response. */
function undeclared(value, schema, path = "") {
  const pick = (s) => (s?.anyOf ?? s?.oneOf)?.find((alt) => alt.type !== "null") ?? s;
  const s = pick(schema);
  if (value === null || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap((item, i) => undeclared(item, s?.items, `${path}[${i}]`));
  if (!s?.properties) return [];
  return Object.entries(value).flatMap(([key, child]) => (key in s.properties ? undeclared(child, s.properties[key], `${path}.${key}`) : [`${path}.${key}`]));
}

test("fixture: every field is one the v3 OpenAPI declares for GET /v3/person", () => {
  const schema = operation.responses["200"].content["application/json"].schema;
  assert.deepEqual(undeclared(fixture, schema), []);
  for (const key of ["slug", "experience", "education", "location", "meta"]) assert.ok(key in schema.properties, key);
});

test("view: the history row and panel header from the fixture", () => {
  const id = parseIdentifier("https://www.linkedin.com/in/dana-whitfield-demo/");
  assert.deepEqual(profileSummary(fixture, id), {
    name: "Dana Whitfield",
    headline: "Head of Data Partnerships at Northwind Analytics",
    company: "Northwind Analytics",
    location: "Austin, Texas, United States",
    avatar: "https://media.example.com/dana-whitfield.jpg",
    linkedinUrl: "https://www.linkedin.com/in/dana-whitfield-demo/",
    updatedAt: "2026-11-28T09:15:00Z",
    experienceRestrictedOn: "",
  });
  // A sparse response still names someone.
  const email = parseIdentifier("x@y.co");
  assert.equal(profileSummary({}, email).name, "x@y.co");
  assert.equal(profileSummary({ firstName: "A", lastName: "B", jobTitle: "CTO", experience: [{ company: { name: "Acme" } }] }, email).headline, "CTO at Acme");
});

test("view: the panel's sections from the fixture, readable and in order", () => {
  const sections = profileSections(fixture);
  assert.deepEqual(sections.map((s) => s.title), ["About", "Experience", "Education", "Certifications", "Volunteering", "Projects", "Honors and awards",
    "Languages", "Industries", "Interests", "LinkedIn reach", "Website", "People also viewed"]);
  const experience = sections.find((s) => s.title === "Experience").items;
  assert.deepEqual(experience[0], { title: "Head of Data Partnerships", subtitle: "Northwind Analytics", meta: "Mar 2022 – Present · Austin, Texas",
    body: "Own the partner program and the data supply roadmap.", url: "https://www.linkedin.com/company/northwind-analytics/" });
  assert.equal(experience[1].meta, "Jun 2018 – Feb 2022 · Remote");
  assert.deepEqual(sections.find((s) => s.title === "Education").items[0], { title: "University of Texas at Austin", subtitle: "BSc, Statistics", meta: "2010 – 2014", body: "",
    url: "https://www.linkedin.com/school/university-of-texas-at-austin/" });
  assert.equal(sections.find((s) => s.title === "LinkedIn reach").text, "2,410 followers · 500+ connections");
  // Paid sections render when present (skills come from careerInsight).
  const paid = profileSections({ careerInsight: { skills: ["SQL", "Partnerships"] }, contactInformation: { emails: [{ email: "d@n.co", type: "work" }], phoneNumbers: ["+1 555"] } });
  assert.deepEqual(paid.map((s) => s.title), ["Skills", "Contact"]);
  assert.deepEqual(paid[0].chips, ["SQL", "Partnerships"]);
  assert.deepEqual(profileSections({}), []);
  assert.deepEqual(profileSections({ experience: [null, {}], education: "nope" }).map((s) => s.title), ["Experience"]);
});

test("view: dates", () => {
  assert.equal(formatDate("2022-03"), "Mar 2022");
  assert.equal(formatDate("2022-12-31"), "Dec 2022");
  assert.equal(formatDate("2019"), "2019");
  assert.equal(formatDate(null), "");
  assert.equal(dateRange("2020-01", null), "Jan 2020 – Present");
  assert.equal(dateRange(null, "2020"), "2020");
  assert.equal(dateRange(null, null), "");
});

test("agent view: compact, with the identifier, current role and LinkedIn link", () => {
  const id = parseIdentifier("https://www.linkedin.com/in/dana-whitfield-demo/");
  const compact = compactProfile(fixture, id);
  assert.deepEqual(compact, {
    identifier: "linkedin.com/in/dana-whitfield-demo",
    name: "Dana Whitfield",
    headline: "Head of Data Partnerships at Northwind Analytics",
    jobTitle: "Head of Data Partnerships",
    company: "Northwind Analytics",
    location: "Austin, Texas, United States",
    linkedin: "https://www.linkedin.com/in/dana-whitfield-demo/",
    experience: ["Head of Data Partnerships · Northwind Analytics · Mar 2022 – Present", "Integrations Lead · Contoso · Jun 2018 – Feb 2022"],
    education: ["University of Texas at Austin · BSc, Statistics"],
    updatedAt: "2026-11-28T09:15:00Z",
  });
  assert.ok(JSON.stringify(compact).length < 1000);
});

test("429: exponential backoff, and no request goes out while waiting", async () => {
  let clock = 1_000_000;
  const now = () => clock;
  const backoff = createBackoff();
  const id = parseIdentifier("a@b.co");
  let status = 429;
  let sent = 0;
  const host = { request: async () => { sent += 1; return status === 429 ? { status, body: JSON.stringify({ code: 429, description: "Rate limit exceeded. See https://enrichlayer.com/docs/guides/rate-limits" }) } : { status: 200, body: JSON.stringify(fixture) }; } };
  await assert.rejects(lookupPerson(host, "k", id, { backoff, now }), (e) => e.kind === "rate-limit" && e.retryAt === clock + 60_000 && /Try again in 60 s/.test(e.message));
  clock += 30_000;
  await assert.rejects(lookupPerson(host, "k", id, { backoff, now }), (e) => e.kind === "rate-limit" && /Try again in 30 s/.test(e.message));
  assert.equal(sent, 1, "nothing is sent during the wait");
  clock += 30_000;
  await assert.rejects(lookupPerson(host, "k", id, { backoff, now }), (e) => e.retryAt === clock + 120_000);
  clock += 120_000;
  await assert.rejects(lookupPerson(host, "k", id, { backoff, now }), (e) => e.retryAt === clock + 240_000 && /Try again in 4 min/.test(e.message));
  assert.equal(sent, 3);
  clock += 240_000;
  status = 200;
  await lookupPerson(host, "k", id, { backoff, now });
  assert.equal(backoff.waitMs(clock), 0, "a success resets the backoff");
  const capped = createBackoff();
  for (let i = 0; i < 20; i += 1) capped.limited(0);
  assert.equal(capped.waitMs(0), 960_000);
});

test("view: meta dates and the rest of the response", () => {
  assert.equal(formatDay("2026-11-28T09:15:00Z"), "Nov 28, 2026");
  assert.equal(formatDay(null), "");
  const meta = profileSummary({ meta: { updatedAt: "2026-11-28T09:15:00Z", activityAt: null, experienceRestrictedOn: "2026-01-05T00:00:00Z" } }, parseIdentifier("a@b.co"));
  assert.equal(meta.experienceRestrictedOn, "2026-01-05T00:00:00Z");
  const titles = profileSections({
    careerInsight: { estimatedSalary: { min: 120000, max: 150000 }, seniority: { totalExperienceYears: 12, currentTenureYears: 3 } },
    developerProfile: { github: { username: "dana", publicReposCount: 4, followersCount: 9, languages: ["Go"] } },
    recommendations: ["Dana is great."],
    activities: { posts: [{ title: "Hello", likes: 3, comments: 1, publishedDate: "2026-10" }], articles: [{ title: "On data", url: "https://x.example/a" }] },
    groups: [{ name: "Data people" }],
    similarNames: [{ name: "Dana W.", url: "https://www.linkedin.com/in/dana-w/" }],
  });
  assert.deepEqual(titles.map((s) => s.title), ["Career insight", "GitHub", "Recommendations", "Recent posts", "Articles", "Groups", "Similar names"]);
  assert.deepEqual(titles[0].items.map((i) => i.subtitle), ["$120,000 – $150,000", "12 years in total, 3 in the current role"]);
  assert.equal(titles[3].items[0].meta, "Oct 2026 · 3 likes · 1 comments");
});

test("fixture: every top-level field the docs list is declared by the OpenAPI", () => {
  const schema = operation.responses["200"].content["application/json"].schema;
  const documented = ["slug", "profileImageUrl", "backgroundImageUrl", "firstName", "lastName", "fullName", "middleName", "nickname", "suffix", "gender", "headline",
    "headlineOverTime", "jobTitle", "currentCompanies", "about", "websiteUrl", "location", "experience", "volunteering", "education", "certifications", "accomplishments",
    "industries", "contactInformation", "languages", "interests", "socialPresence", "relatedProfiles", "recommendations", "similarNames", "groups", "activities",
    "developerProfile", "careerInsight", "meta"];
  assert.deepEqual(Object.keys(schema.properties).sort(), [...documented].sort());
  assert.deepEqual(Object.keys(schema.properties.meta.properties).sort(), ["activityAt", "experienceRestrictedOn", "updatedAt"]);
});
