// Enrich Layer: identifier detection, the lookup history, the Person API request and its errors, and the view of a
// response, against a fixture shaped by Enrich Layer's v3 OpenAPI (fixtures/openapi-v3-person.json).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseIdentifier, createHistory, lookupPerson, personRequest, profileSummary, profileSections, agentProfile, postsNewestFirst, fitHistory,
  creditCostOf, creditText, durationText, profileImage, formatDate, formatDay, dateRange, createBackoff, readKey, saveKey, removeKey, EnrichError, ERROR_STATES,
  HISTORY_STORAGE, KEY_STORAGE, HISTORY_MAX, HISTORY_MAX_CHARS, HISTORY_TRIMMED_ACTIVITIES, MAX_AGE_SECONDS, OPTIONAL_SECTIONS, AGENT_MAX_POSTS,
} from "./plugin.ts";
import { answered, apiProfile, parsed, present, requestHost, valid } from "./support.ts";
import type { Saved } from "./support.ts";

/** Why a lookup failed, as the tests read an EnrichError. */
type Failure = Readonly<{ kind: string; message: string; status?: number; creditCost?: number; retryAt?: number }>;
/** What agentProfile gives the agent, as far as these tests read it. */
type AgentPerson = Readonly<{
  identifier: string; name: string; location: string; postsOmitted?: number;
  profile: Readonly<{
    experience: readonly Readonly<{ title: string }>[];
    activities: Readonly<{ posts: readonly Readonly<{ publishedDate: string }>[]; articles: readonly Readonly<{ title: string }>[] }>;
    contactInformation: Readonly<{ emails: readonly Readonly<{ email: string; type: string }>[] }>;
    careerInsight: Readonly<{ estimatedSalary: object }>;
    developerProfile: Readonly<{ github: Readonly<{ contributionsCount: number }> }>;
    accomplishments: Readonly<{ patents: readonly Readonly<{ patentNumber: string }>[] }>;
  }>;
}>;
import type { PersonEntry, PersonProfile } from "../src/types.ts";
import type { HostRequest } from "@buzz/author";

// a fixture recorded from the API: a PersonProfile
const fixture = JSON.parse(readFileSync(new URL("./fixtures/person.json", import.meta.url), "utf8")) as PersonProfile;
/** Every section the v3 OpenAPI declares, filled in (checked below), with 25 posts. */
// a fixture recorded from the API: a PersonProfile
const fullFixture = JSON.parse(readFileSync(new URL("./fixtures/person-full.json", import.meta.url), "utf8")) as PersonProfile;
/** A JSON Schema in the OpenAPI fixture, as far as these tests walk it. */
type Schema = Readonly<{
  type?: string; minimum?: number; default?: string; enum?: readonly string[];
  properties?: Readonly<Record<string, Schema>>; items?: Schema; anyOf?: readonly Schema[]; oneOf?: readonly Schema[];
}>;
/** A documented error response's body. */
type ErrorExample = Readonly<{ code?: number; description: string }>;
/** The parts of Enrich Layer's published v3 OpenAPI (the fixture) these tests read. */
type OpenApi = Readonly<{
  servers: readonly Readonly<{ url: string }>[];
  securitySchemes: Readonly<{ BearerAuth: Readonly<{ scheme: string }> }>;
  "GET /v3/person": Readonly<{
    parameters: readonly Readonly<{ name: string; schema: Schema }>[];
    responses: Readonly<Record<string, Readonly<{
      headers: Readonly<Record<string, object>>;
      content: Readonly<Record<string, Readonly<{ schema: Schema; example?: ErrorExample; examples?: Readonly<Record<string, Readonly<{ value: ErrorExample }>>> }>>>;
    }>>>;
  }>;
}>;
// a fixture copied from Enrich Layer's published v3 OpenAPI: OpenApi
const openapi = JSON.parse(readFileSync(new URL("./fixtures/openapi-v3-person.json", import.meta.url), "utf8")) as OpenApi;
const operation = openapi["GET /v3/person"];

export function memoryStorage(initial: Readonly<Record<string, string>> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key) ?? null : null),
    setItem: (key: string, value: unknown) => { data.set(key, String(value)); },
    removeItem: (key: string) => { data.delete(key); },
    data,
  };
}

test("identifiers: profile URLs (any host, path /in/<handle>) are sent as pasted and keyed by the handle", () => {
  for (const input of [
    "https://www.example.com/in/dana-whitfield-demo/",
    "https://www.example.com/in/dana-whitfield-demo",
    "http://example.com/in/dana-whitfield-demo",
    "example.com/in/dana-whitfield-demo/",
    "www.example.com/in/dana-whitfield-demo?utm_source=share&utm_medium=member_desktop",
    "https://uk.example.org/in/dana-whitfield-demo/#experience",
    "  https://www.example.com/in/Dana-Whitfield-Demo/  ",
  ]) {
    const id = valid(parseIdentifier(input));
    assert.equal(id.kind, "profile", input);
    assert.equal(id.key, "profile:dana-whitfield-demo", input);
    assert.equal(id.value, input.trim(), "the URL is sent as pasted, never rebuilt");
    assert.equal(id.label.toLowerCase(), "dana-whitfield-demo", input);
  }
  assert.equal(valid(parseIdentifier("https://www.example.com/in/j%C3%BCrgen-m%C3%BCller/")).label, "jürgen-müller");
  assert.equal(valid(parseIdentifier("example.com/in/x-y/")).label, "x-y");
});

test("identifiers: emails are lower-cased and keyed as emails", () => {
  const id = valid(parseIdentifier(" Dana.Whitfield+work@Northwind.example.com "));
  assert.deepEqual(id, { kind: "email", value: "dana.whitfield+work@northwind.example.com", key: "email:dana.whitfield+work@northwind.example.com", label: "dana.whitfield+work@northwind.example.com" });
  assert.equal(valid(parseIdentifier("mailto:a@b.co")).value, "a@b.co");
});

test("identifiers: junk is refused with a reason", () => {
  for (const input of ["", "   ", null, 42, "a@b", "two words", "https://example.com/in/da", "https://www.example.com/company/northwind/",
    "https://www.example.com/", "dana-whitfield-demo", "in/dana-whitfield-demo", "ab", "https://www.example.com/in/", "dana@", "@", "x".repeat(400), "https://www.example.com/in/%E0%A4%A/"]) {
    const id = parseIdentifier(input);
    assert.ok(id.error, `${JSON.stringify(input)} should be refused`);
    assert.equal(id.kind, undefined);
  }
});

test("history: add, dedupe by identifier, newest first, persisted across a new store", () => {
  const storage = memoryStorage();
  const history = createHistory(storage);
  const dana = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const sam = valid(parseIdentifier("sam@example.com"));
  history.put(dana, fixture, 1000);
  history.put(sam, { fullName: "Sam" }, 2000);
  assert.deepEqual(history.list().map((e) => e.key), [sam.key, dana.key]);
  // The same person typed differently moves to the top with the refreshed result.
  history.put(valid(parseIdentifier("example.com/in/Dana-Whitfield-Demo")), { ...fixture, headline: "New headline" }, 3000);
  assert.deepEqual(history.list().map((e) => e.key), [dana.key, sam.key]);
  assert.equal(present(history.list()[0].profile).headline, "New headline");
  // A restart reads the same history from storage.
  const again = createHistory(storage);
  assert.deepEqual(again.list().map((e) => [e.key, e.at]), [[dana.key, 3000], [sam.key, 2000]]);
  assert.equal(present(present(again.get(sam.key)).profile).fullName, "Sam");
});

test("history: bounded by count and size, least recently used dropped first", () => {
  const storage = memoryStorage();
  const history = createHistory(storage, { max: 3 });
  for (let i = 0; i < 5; i += 1) history.put(valid(parseIdentifier(`https://example.com/in/person-${i}`)), { fullName: `P${i}` }, i);
  assert.deepEqual(history.list().map((e) => e.label), ["person-4", "person-3", "person-2"]);
  assert.equal(parsed<readonly Saved[]>(storage.getItem(HISTORY_STORAGE)).length, 3);
  const small = createHistory(memoryStorage(), { maxChars: 600 });
  for (let i = 0; i < 5; i += 1) small.put(valid(parseIdentifier(`https://example.com/in/person-${i}`)), { fullName: `P${i}`, about: "x".repeat(150) }, i);
  assert.ok(small.list().length < 5 && small.list().length >= 1);
  assert.equal(small.list()[0].label, "person-4", "the newest lookup always stays");
  assert.equal(HISTORY_MAX, 200);
});

test("history: fail records a failed lookup (no profile) within the same caps, never over a kept profile; put replaces it", () => {
  const storage = memoryStorage();
  const history = createHistory(storage, { max: 3 });
  const dana = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const sam = valid(parseIdentifier("sam@example.com"));
  history.put(dana, fixture, 1000);
  assert.equal(history.fail(dana, { kind: "service", message: "down" }, 2000), null, "a failed Refresh keeps the profile");
  assert.ok(present(history.get(dana.key)).profile);
  const failed = history.fail(sam, { kind: "not-found", message: "Person not found" }, 3000, { private: true });
  assert.deepEqual(failed, { key: sam.key, kind: sam.kind, value: sam.value, label: sam.label, at: 3000, error: { kind: "not-found", message: "Person not found" }, private: true });
  assert.deepEqual(createHistory(storage).list().map((e) => e.key), [sam.key, dana.key], "kept across a restart");
  assert.equal(history.share(sam.key), null, "a failure cannot be shared");
  history.put(sam, { fullName: "Sam" }, 4000);
  assert.deepEqual(present(history.get(sam.key)).profile, { fullName: "Sam" });
  assert.equal("error" in present(history.get(sam.key)), false);
  for (let i = 0; i < 3; i += 1) history.fail(valid(parseIdentifier(`https://example.com/in/person-${i}`)), { kind: "service", message: "" }, 5000 + i);
  assert.deepEqual(history.list().map((e) => e.label), ["person-2", "person-1", "person-0"], "failures count toward the cap");
  history.forgetFailure(valid(parseIdentifier("https://example.com/in/person-1")).key);
  assert.deepEqual(history.list().map((e) => e.label), ["person-2", "person-0"]);
  // A stored failure with a malformed error is dropped; an entry with a profile reads as a lookup with a profile.
  const bad = [{ ...failed, error: { kind: 1 } }, { ...failed, key: "email:c@d.co", profile: { fullName: "C" }, error: failed.error }];
  assert.deepEqual(createHistory(memoryStorage({ [HISTORY_STORAGE]: JSON.stringify(bad) })).list().map((e) => e.key), ["email:c@d.co"]);
});

test("history: a full storage drops the oldest until it fits", () => {
  const storage = memoryStorage();
  const set = storage.setItem;
  storage.setItem = (key, value) => { if (String(value).length > 300) throw new Error("QuotaExceededError"); set(key, value); };
  const history = createHistory(storage);
  for (let i = 0; i < 4; i += 1) history.put(valid(parseIdentifier(`https://example.com/in/person-${i}`)), { fullName: `P${i}`, about: "y".repeat(60) }, i);
  assert.ok(history.list().length >= 1 && history.list().length < 4);
  assert.equal(history.list()[0].label, "person-3");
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
  safe.put(valid(parseIdentifier("a@b.co")), { fullName: "A" });
  safe.clear();
  assert.deepEqual(safe.list(), []);
});

test("history: Clear history empties it and notifies the page", () => {
  const storage = memoryStorage();
  const history = createHistory(storage);
  let calls = 0;
  history.subscribe(() => { calls += 1; });
  history.put(valid(parseIdentifier("a@b.co")), { fullName: "A" });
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

test("request: one identifier parameter, every optional section, any cached age (MAX_AGE_SECONDS), Bearer key", () => {
  const params: string[] = operation.parameters.map((p) => p.name);
  for (const [input, name] of [["https://www.example.com/in/dana-whitfield-demo/", "profile"], ["a@b.co", "email"]] satisfies [string, string][]) {
    const req = personRequest("sk_test", valid(parseIdentifier(input)));
    const url = new URL(req.url);
    assert.equal(`${url.origin}${url.pathname}`, `${openapi.servers[0].url}/v3/person`);
    assert.equal(req.method, "GET");
    assert.equal(present(req.headers).Authorization, "Bearer sk_test");
    assert.deepEqual([...url.searchParams.keys()], [name, ...OPTIONAL_SECTIONS, "maxAgeSeconds"]);
    for (const section of OPTIONAL_SECTIONS) assert.equal(url.searchParams.get(section), "include", section);
    for (const key of url.searchParams.keys()) assert.ok(params.includes(key), key);
    if (name === "profile") assert.equal(url.searchParams.get("profile"), input, "the profile URL as pasted");
  }
  // The OpenAPI sets no maximum and no "any age" value, so the cache is always accepted with 10 years (365-day years).
  const maxAge = present(operation.parameters.find((p) => p.name === "maxAgeSeconds")).schema;
  assert.deepEqual([maxAge.type, maxAge.minimum, "maximum" in maxAge], ["integer", 0, false]);
  assert.equal(MAX_AGE_SECONDS, 10 * 365 * 86_400);
  assert.ok(MAX_AGE_SECONDS <= 2 ** 31 - 1, "fits a 32-bit integer");
  assert.equal(new URL(personRequest("sk_test", valid(parseIdentifier("a@b.co"))).url).searchParams.get("maxAgeSeconds"), "315360000");
  // Every optional section the OpenAPI declares (an exclude/include enum, default exclude) is asked for with "include".
  const optional = operation.parameters.filter((p) => p.schema?.enum?.includes("include")).map((p) => p.name);
  assert.deepEqual([...OPTIONAL_SECTIONS].sort(), [...optional].sort());
  for (const name of OPTIONAL_SECTIONS) {
    const schema = present(operation.parameters.find((p) => p.name === name)).schema;
    assert.deepEqual([schema.default, schema.enum], ["exclude", ["exclude", "include"]], name);
  }
  assert.equal(new URL(personRequest("sk_test", valid(parseIdentifier("a@b.co")), { fresh: true }).url).searchParams.get("activities"), "include", "Refresh asks for every section too");
  assert.equal(openapi.securitySchemes.BearerAuth.scheme, "bearer");
});

test("lookup: success returns the profile through host.request; a reported credit cost comes with it", async () => {
  const seen: HostRequest[] = [];
  let headers: Readonly<Record<string, string>> = {};
  const host = { request: async (req: HostRequest) => { seen.push(req); return { status: 200, headers, body: JSON.stringify(fixture) }; } };
  const id = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const result = await lookupPerson(requestHost(host), "sk_test", id);
  assert.deepEqual(Object.keys(result), ["profile", "durationMs"], "no credit cost reported: nothing about credits");
  assert.equal(result.profile.fullName, "Dana Whitfield");
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /profile=https%3A%2F%2Fwww\.example\.com%2Fin%2Fdana-whitfield-demo%2F&/);
  headers = { "x-enrichlayer-credit-cost": "1", "x-request-id": "r1" };
  assert.equal((await lookupPerson(requestHost(host), "sk_test", id)).creditCost, 1);
  // The header the v3 OpenAPI documents on every response.
  assert.ok(operation.responses["200"].headers["X-EnrichLayer-Credit-Cost"]);
  assert.equal(creditCostOf({ "X-EnrichLayer-Credit-Cost": "3" }), 3);
  for (const bad of [undefined, null, {}, { "x-enrichlayer-credit-cost": "" }, { "x-enrichlayer-credit-cost": "lots" }, { "x-enrichlayer-credit-cost": "-1" }]) assert.equal(creditCostOf(bad), undefined);
  assert.equal(creditText(1), "Used 1 credit");
  assert.equal(creditText(0), "Used 0 credits");
  // An error response's cost is kept too.
  const failing = { request: async () => ({ status: 404, headers: { "x-enrichlayer-credit-cost": "0" }, body: JSON.stringify({ code: 404, description: "Person not found" }) }) };
  await assert.rejects(lookupPerson(requestHost(failing), "k", id), { kind: "not-found", creditCost: 0 });
});

test("history: a reported credit cost is stored with the lookup, and left out when there is none", () => {
  const history = createHistory(memoryStorage());
  assert.equal(history.put(valid(parseIdentifier("a@b.co")), { fullName: "A" }, 1, { creditCost: 2 }).creditCost, 2);
  assert.equal("creditCost" in history.put(valid(parseIdentifier("c@d.co")), { fullName: "C" }, 2), false);
});

test("lookup: each documented error response becomes its own state", async () => {
  const examples = (code: string) => {
    const content = present(present(operation.responses[code]).content["application/json"]);
    return content.examples ? Object.values(content.examples).map((e) => e.value) : [present(content.example)];
  };
  const expect: Readonly<Record<string, string>> = { 400: "bad-input", 401: "invalid-key", 404: "not-found", 409: "stale", 429: "rate-limit", 500: "service", 503: "service" };
  assert.deepEqual(Object.keys(operation.responses).sort(), ["200", "400", "401", "403", "404", "409", "429", "500", "503"], "every documented status is mapped here");
  const id = valid(parseIdentifier("a@b.co"));
  for (const [code, kind] of Object.entries(expect)) {
    for (const body of examples(code)) {
      const host = { request: async () => ({ status: Number(code), body: JSON.stringify(body) }) };
      await assert.rejects(lookupPerson(requestHost(host), "k", id), (error: unknown) => error instanceof EnrichError && error.kind === kind && error.message === body.description && error.status === Number(code), `${code} ${body.description}`);
    }
  }
  // 403: each documented reason gets its own plain title; the text is Enrich Layer's own. An unknown reason is "refused".
  const kinds: Record<string, [string, string]> = {};
  for (const [name, { value }] of Object.entries(present(present(present(operation.responses["403"]).content["application/json"]).examples))) {
    const host = { request: async () => ({ status: 403, body: JSON.stringify(value) }) };
    await lookupPerson(requestHost(host), "k", id).catch((error: Failure) => { assert.equal(error.message, value.description); kinds[name] = [error.kind, present(ERROR_STATES[error.kind]).title]; });
  }
  assert.deepEqual(kinds, {
    "Account has been suspended": ["suspended", "Account suspended"],
    "Account has been deleted": ["deleted", "Account deleted"],
    "Insufficient credits": ["credits", "Out of Enrich Layer credits"],
    "Auto top-up limit reached": ["top-up-limit", "Auto top-up limit reached"],
  });
  await assert.rejects(lookupPerson(requestHost({ request: async () => ({ status: 403, body: JSON.stringify({ code: 403, description: "Something new" }) }) }), "k", id), { kind: "refused", message: "Something new" });
  assert.equal(present(ERROR_STATES.refused).title, "Enrich Layer refused this key");
  // 409 (should not happen with any cached age accepted) is a plain state: no cached-profile offer.
  const conflict = examples("409")[0];
  const stale = await lookupPerson(requestHost({ request: async () => ({ status: 409, body: JSON.stringify(conflict) }) }), "k", id).then((): never => assert.fail("expected a 409 to fail"), (error: Failure) => error);
  assert.equal(stale.kind, "stale");
  assert.equal("cachedProfileAgeSeconds" in stale, false);
  assert.doesNotMatch(present(ERROR_STATES.stale).title + present(ERROR_STATES.stale).advice, /cached/i);
  // Undocumented statuses, an unreadable body, a failed connection, no key.
  await assert.rejects(lookupPerson(requestHost({ request: async () => ({ status: 402, body: "" }) }), "k", id), { kind: "service" });
  await assert.rejects(lookupPerson(requestHost({ request: async () => ({ status: 200, body: "<html>" }) }), "k", id), { kind: "service" });
  await assert.rejects(lookupPerson(requestHost({ request: async () => { throw new Error("offline"); } }), "k", id), { kind: "network" });
  let called = false;
  await assert.rejects(lookupPerson(requestHost({ request: async () => { called = true; } }), "", id), { kind: "no-key" });
  assert.equal(called, false, "no request without a key");
  for (const kind of ["no-key", "bad-input", "not-found", "invalid-key", "credits", "top-up-limit", "suspended", "deleted", "refused", "rate-limit", "stale", "service", "network"]) {
    assert.ok(ERROR_STATES[kind]?.title && ERROR_STATES[kind]?.advice, kind);
  }
});

/** Every key in value is a property the schema declares, recursively: the fixture is shaped like the real response. */
function undeclared(value: unknown, schema: Schema | undefined, path = ""): string[] {
  const pick = (s: Schema | undefined) => (s?.anyOf ?? s?.oneOf)?.find((alt) => alt.type !== "null") ?? s;
  const s = pick(schema);
  if (value === null || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap((item, i) => undeclared(item, s?.items, `${path}[${i}]`));
  if (!s?.properties) return [];
  return Object.entries(value).flatMap(([key, child]) => (key in present(s.properties) ? undeclared(child, present(s.properties)[key], `${path}.${key}`) : [`${path}.${key}`]));
}

test("fixture: every field is one the v3 OpenAPI declares for GET /v3/person", () => {
  const schema = present(present(operation.responses["200"]).content["application/json"]).schema;
  assert.deepEqual(undeclared(fixture, schema), []);
  for (const key of ["slug", "experience", "education", "location", "meta"]) assert.ok(key in present(schema.properties), key);
});

test("view: the avatar is profileImageUrl's twitter, then github, then any other https photo; stored lookups get it on read", () => {
  const photo = "https://media.example.com/dana.jpg";
  assert.equal(profileImage({ profileImageUrl: { network: photo } }), photo, "the main photo under a network key of its own");
  assert.equal(profileSummary({ ...fixture, profileImageUrl: { network: photo } }).avatar, photo);
  assert.equal(profileImage({ profileImageUrl: { network: photo, twitter: "https://pbs.example.com/t.jpg" } }), "https://pbs.example.com/t.jpg", "twitter first");
  assert.equal(profileImage({ profileImageUrl: { network: photo, github: "https://avatars.example.com/g.png" } }), "https://avatars.example.com/g.png", "then github");
  assert.equal(profileImage({ profileImageUrl: { twitter: "http://insecure.example.com/t.jpg", network: photo } }), photo, "only https");
  assert.equal(profileImage(apiProfile({ profileImageUrl: { network: 42 } })), "");
  assert.equal(profileImage({}), "");
  assert.equal(profileImage(null), "");
  // A lookup saved before this rule keeps Enrich Layer's whole response, so its row shows the photo now.
  const id = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const storage = memoryStorage({ [HISTORY_STORAGE]: JSON.stringify([{ ...id, at: 1, sections: "all", profile: { ...fixture, profileImageUrl: { network: photo } } }]) });
  const entry = present(createHistory(storage).get(id.key));
  assert.equal(profileSummary(entry.profile, entry).avatar, photo);
});

test("lookup: how long the request took comes back as durationMs, is kept with the lookup, and reads Took 0.9 s or Took 12 s", async () => {
  let clock = 1_000;
  const now = () => clock;
  const host = { request: async () => { clock += 8_800; return { status: 200, headers: { "x-enrichlayer-credit-cost": "2" }, body: JSON.stringify(fixture) }; } };
  const id = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const result = await lookupPerson(requestHost(host), "k", id, { now });
  assert.equal(result.durationMs, 8_800);
  const history = createHistory(memoryStorage());
  history.put(id, result.profile, 5, { creditCost: result.creditCost, durationMs: result.durationMs });
  assert.equal(present(history.get(id.key)).durationMs, 8_800);
  history.put(id, result.profile, 6, { creditCost: 1 });
  assert.equal("durationMs" in present(history.get(id.key)), false, "no duration, nothing kept");
  assert.equal(durationText(8_800), "Took 8.8 s");
  assert.equal(durationText(940), "Took 0.9 s");
  assert.equal(durationText(9_960), "Took 10 s");
  assert.equal(durationText(12_345), "Took 12 s");
});

test("view: the history row and panel header from the fixture", () => {
  const id = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  assert.deepEqual(profileSummary(fixture, id), {
    name: "Dana Whitfield",
    headline: "Head of Data Partnerships at Northwind Analytics",
    company: "Northwind Analytics",
    currentCompanies: ["Northwind Analytics"],
    location: "Austin, Texas, United States",
    avatar: "",
    links: [{ label: "Website", url: "https://dana.example.com" }],
    updatedAt: "2026-11-28T09:15:00Z",
    activityAt: "2026-11-20T00:00:00Z",
    experienceRestrictedOn: "",
  });
  assert.deepEqual(profileSummary(fullFixture, id).links.map((l) => l.label), ["Twitter", "Facebook", "GitHub", "Website"]);
  assert.deepEqual(profileSummary(fullFixture, id).currentCompanies, ["Northwind Analytics", "Open Data Guild"]);
  assert.equal(profileSummary({ profileImageUrl: { twitter: "https://img.example.com/t.jpg" } }, id).avatar, "https://img.example.com/t.jpg");
  // A sparse response still names someone.
  const email = valid(parseIdentifier("x@y.co"));
  assert.equal(profileSummary({}, email).name, "x@y.co");
  assert.equal(profileSummary({ firstName: "A", lastName: "B", jobTitle: "CTO", experience: [{ company: { name: "Acme" } }] }, email).headline, "CTO at Acme");
});

test("view: the panel's sections from the fixture, readable and in order", () => {
  const sections = profileSections(fixture);
  assert.deepEqual(sections.map((s) => s.title), ["About", "Contact", "Experience", "Education", "Certifications", "Projects", "Honors and awards",
    "Volunteering", "Languages", "Interests", "Industries", "People also viewed"]);
  const experience = present(present(sections.find((s) => s.title === "Experience")).items);
  assert.deepEqual(experience[0], { title: "Head of Data Partnerships", subtitle: "Northwind Analytics", meta: "Mar 2022 – Present · Austin, Texas",
    extra: "Full time · Head · Business development · Decision maker · Software Development",
    body: "Own the partner program and the data supply roadmap.", url: "https://northwind.example.com" });
  assert.equal(experience[1].meta, "Jun 2018 – Feb 2022 · Remote");
  assert.deepEqual(present(present(sections.find((s) => s.title === "Education")).items)[0], { title: "University of Texas at Austin", subtitle: "BSc, Statistics", meta: "2010 – 2014", body: "" });
  assert.equal(JSON.stringify(sections).includes("/in/"), false, "no profile-path URL is linked");
  // Optional sections render when present (skills come from careerInsight).
  const paid = profileSections({ careerInsight: { skills: ["SQL", "Partnerships"] }, contactInformation: { emails: [{ email: "d@n.co", type: "work" }], phoneNumbers: ["+1 555"] } });
  assert.deepEqual(paid.map((s) => s.title), ["Contact", "Skills and career"]);
  assert.deepEqual(paid[1].chips, ["SQL", "Partnerships"]);
  assert.deepEqual(paid[0].items, [{ title: "d@n.co", url: "mailto:d@n.co", subtitle: "Work email", meta: "" }, { title: "+1 555", subtitle: "Phone", url: "tel:+1555" }]);
  assert.deepEqual(profileSections({}), []);
  assert.deepEqual(profileSections(apiProfile({ experience: [null, {}], education: "nope" })).map((s) => s.title), ["Experience"]);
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

test("agent view: the whole profile, compact (no empties, images or coordinates), posts cut to the newest AGENT_MAX_POSTS", () => {
  const id = valid(parseIdentifier("https://www.example.com/in/dana-whitfield-demo/"));
  const small = answered<AgentPerson>(agentProfile(fixture, id));
  assert.deepEqual(Object.keys(small), ["identifier", "name", "location", "profile"]);
  assert.deepEqual([small.identifier, small.name, small.location], ["dana-whitfield-demo", "Dana Whitfield", "Austin, Texas, United States"]);
  assert.equal(JSON.stringify(small).includes("/in/"), false, "no profile-path URL reaches the agent");
  const maps = answered<AgentPerson>(agentProfile({ slug: { twitter: "dana", other: "x" }, socialPresence: { followers: { github: 3, other: 9 } }, relatedProfiles: [{ name: "Lee", url: "https://example.com/in/lee-park" }] }, id)).profile;
  assert.deepEqual(maps, { slug: { twitter: "dana" }, socialPresence: { followers: { github: 3 } }, relatedProfiles: [{ name: "Lee" }] });
  assert.equal(small.profile.experience[1].title, "Integrations Lead");
  assert.equal("activities" in small.profile, false, "empty posts and articles are left out");
  assert.equal("profileImageUrl" in small.profile, false);
  const full = answered<AgentPerson>(agentProfile(fullFixture, id));
  assert.equal(AGENT_MAX_POSTS, 20);
  assert.equal(full.profile.activities.posts.length, 20);
  assert.deepEqual(full.profile.activities.posts.slice(0, 2).map((p) => p.publishedDate), ["2026-11-28", "2026-11-27"], "newest first");
  assert.equal(full.postsOmitted, 5);
  assert.equal(full.profile.activities.articles[0].title, "Why enrichment needs consent");
  assert.deepEqual(full.profile.contactInformation.emails.map((e) => [e.email, e.type]), [["dana@northwind.example.com", "work"], ["dana.w@mail.example.com", "personal"]]);
  assert.deepEqual(full.profile.careerInsight.estimatedSalary, { min: 180000, max: 220000 });
  assert.equal(full.profile.developerProfile.github.contributionsCount, 412);
  assert.equal(full.profile.accomplishments.patents[0].patentNumber, "US 12,345,678");
  const text = JSON.stringify(full);
  assert.doesNotMatch(text, /media\.example\.com|"logoUrl"|"coordinates"|"avatarUrl"|"imageUrl"|null|\[\]|\{\}/);
  assert.ok(text.length < 16_000, `${text.length} characters`);
});

test("429: exponential backoff, and no request goes out while waiting", async () => {
  let clock = 1_000_000;
  const now = () => clock;
  const backoff = createBackoff();
  const id = valid(parseIdentifier("a@b.co"));
  let status = 429;
  let sent = 0;
  const host = { request: async () => { sent += 1; return status === 429 ? { status, body: JSON.stringify({ code: 429, description: "Rate limit exceeded. See https://enrichlayer.com/docs/guides/rate-limits" }) } : { status: 200, body: JSON.stringify(fixture) }; } };
  await assert.rejects(lookupPerson(requestHost(host), "k", id, { backoff, now }), (e: Failure) => e.kind === "rate-limit" && e.retryAt === clock + 60_000 && /Try again in 60 s/.test(e.message));
  clock += 30_000;
  await assert.rejects(lookupPerson(requestHost(host), "k", id, { backoff, now }), (e: Failure) => e.kind === "rate-limit" && /Try again in 30 s/.test(e.message));
  assert.equal(sent, 1, "nothing is sent during the wait");
  clock += 30_000;
  await assert.rejects(lookupPerson(requestHost(host), "k", id, { backoff, now }), (e: Failure) => e.retryAt === clock + 120_000);
  clock += 120_000;
  await assert.rejects(lookupPerson(requestHost(host), "k", id, { backoff, now }), (e: Failure) => e.retryAt === clock + 240_000 && /Try again in 4 min/.test(e.message));
  assert.equal(sent, 3);
  clock += 240_000;
  status = 200;
  await lookupPerson(requestHost(host), "k", id, { backoff, now });
  assert.equal(backoff.waitMs(clock), 0, "a success resets the backoff");
  const capped = createBackoff();
  for (let i = 0; i < 20; i += 1) capped.limited(0);
  assert.equal(capped.waitMs(0), 960_000);
});

test("view: meta dates and the rest of the response", () => {
  assert.equal(formatDay("2026-11-28T09:15:00Z"), "Nov 28, 2026");
  assert.equal(formatDay(null), "");
  const meta = profileSummary({ meta: { updatedAt: "2026-11-28T09:15:00Z", activityAt: null, experienceRestrictedOn: "2026-01-05T00:00:00Z" } }, valid(parseIdentifier("a@b.co")));
  assert.equal(meta.experienceRestrictedOn, "2026-01-05T00:00:00Z");
  const titles = profileSections({
    careerInsight: { estimatedSalary: { min: 120000, max: 150000 }, seniority: { totalExperienceYears: 12, currentTenureYears: 3 } },
    developerProfile: { github: { username: "dana", publicReposCount: 4, followersCount: 9, languages: ["Go"] } },
    recommendations: ["Dana is great."],
    activities: { posts: [{ title: "Hello", likes: 3, comments: 1, publishedDate: "2026-10" }], articles: [{ title: "On data", url: "https://x.example/a" }] },
    groups: [{ name: "Data people" }],
    similarNames: [{ name: "Dana W.", url: "https://www.example.com/in/dana-w/" }],
  });
  assert.deepEqual(titles.map((s) => s.title), ["Skills and career", "Groups", "Recommendations", "Developer profile", "Recent activity", "Articles", "Similar names"]);
  assert.deepEqual(present(titles[0].items).map((i) => i.subtitle), ["12 years in total · 3 years in the current role", "$120,000 – $150,000"]);
  assert.equal(present(titles[4].items)[0].meta, "Oct 2026 · 3 likes · 1 comment");
});

test("fixture: every top-level field the docs list is declared by the OpenAPI", () => {
  const schema = present(present(operation.responses["200"]).content["application/json"]).schema;
  const documented = ["slug", "profileImageUrl", "backgroundImageUrl", "firstName", "lastName", "fullName", "middleName", "nickname", "suffix", "gender", "headline",
    "headlineOverTime", "jobTitle", "currentCompanies", "about", "websiteUrl", "location", "experience", "volunteering", "education", "certifications", "accomplishments",
    "industries", "contactInformation", "languages", "interests", "socialPresence", "relatedProfiles", "recommendations", "similarNames", "groups", "activities",
    "developerProfile", "careerInsight", "meta"];
  assert.deepEqual(Object.keys(present(schema.properties)).sort(), [...documented].sort());
  assert.deepEqual(Object.keys(present(present(present(schema.properties).meta).properties)).sort(), ["activityAt", "experienceRestrictedOn", "updatedAt"]);
});

/** Every key `schema` declares that `value` lacks, recursively (every item of a list, which must not be empty). */
function missingFields(value: unknown, schema: Schema | undefined, path = ""): string[] {
  if (value === null || value === undefined) return [];
  const alts = schema?.anyOf ?? schema?.oneOf ?? [schema];
  const object = alts.find((alt) => alt?.properties);
  const list = alts.find((alt) => alt?.items);
  if (Array.isArray(value)) return !list ? [] : value.length ? [...new Set(value.flatMap((item) => missingFields(item, list.items, `${path}[]`)))] : [`${path}[] (empty)`];
  if (typeof value !== "object" || !object) return [];
  return Object.entries(present(object.properties)).flatMap(([key, child]) => (key in value ? missingFields(Reflect.get(value, key), child, `${path}.${key}`) : [`${path}.${key}`]));
}

test("full fixture: every field the v3 OpenAPI declares for GET /v3/person is present, and nothing else", () => {
  const schema = present(present(operation.responses["200"]).content["application/json"]).schema;
  assert.deepEqual(missingFields(fullFixture, schema), []);
  assert.deepEqual(undeclared(fullFixture, schema), []);
});

test("view: the full fixture renders every section in reading order; long lists collapse; links are https, mailto or tel", () => {
  const sections = profileSections(fullFixture);
  assert.deepEqual(sections.map((s) => s.title), ["About", "Contact", "Experience", "Education", "Skills and career", "Certifications", "Projects",
    "Honors and awards", "Publications", "Patents", "Organizations", "Courses", "Test scores", "Volunteering", "Languages", "Interests", "Industries", "Groups",
    "Recommendations", "Developer profile", "Recent activity", "Articles", "Reach", "Earlier headlines", "Details", "Similar names", "People also viewed"]);
  const by = (title: string) => present(sections.find((s) => s.title === title));
  assert.deepEqual(present(by("Contact").items).map((i) => [i.subtitle, i.title, i.url]), [
    ["Work email", "dana@northwind.example.com", "mailto:dana@northwind.example.com"],
    ["Personal email", "dana.w@mail.example.com", "mailto:dana.w@mail.example.com"],
    ["Phone", "+1 512 555 0142", "tel:+15125550142"],
    ["Twitter", "x.com/danawhit", "https://x.com/danawhit"],
    ["Facebook", "facebook.com/dana.whitfield", "https://www.facebook.com/dana.whitfield"],
    ["GitHub", "github.com/danaw", "https://github.com/danaw"],
    ["Website", "dana.example.com", "https://dana.example.com"],
  ]);
  assert.equal(present(by("Contact").items)[0].meta, "Valid · checked Nov 20, 2026");
  assert.equal(present(by("Experience").items).length, 3, "every role");
  assert.equal(by("Experience").limit, undefined, "experience is never collapsed");
  assert.deepEqual(present(by("Skills and career").items).map((i) => i.subtitle), ["12 years in total · 4 years in the current role · 3.5 years per role on average · Influencer", "$180,000 – $220,000"]);
  assert.deepEqual(by("Skills and career").chips, ["Partnerships", "SQL", "Data governance"]);
  assert.equal(present(by("Certifications").items)[0].extra, "License CDS-1234");
  assert.equal(present(by("Patents").items)[0].extra, "Patent US 12,345,678 · Application US17/123,456");
  assert.equal(present(by("Developer profile").items)[0].subtitle, "14 public repositories · 3 gists · 57 followers · 12 following · 412 contributions");
  const posts = by("Recent activity");
  assert.equal(posts.limit, 5);
  assert.equal(present(posts.items).length, 25);
  assert.deepEqual(present(posts.items).slice(0, 2).map((i) => i.title), ["Post 1: notes on data partnerships", "Post 2: notes on data partnerships"], "newest first");
  assert.equal(present(present(posts.items).at(-1)).title, "An undated post", "undated last");
  assert.deepEqual(present(by("Reach").items).map((i) => i.title), ["Twitter", "GitHub", "Followers over time"]);
  assert.deepEqual(present(by("Details").items).map((i) => `${i.title}: ${i.subtitle}`), ["Middle name: Rose", "Nickname: Dee", "Suffix: PhD", "Gender: Female"]);
  assert.deepEqual([by("Similar names").compact, by("People also viewed").limit, present(by("People also viewed").items).length], [true, 5, 7]);
  for (const section of sections) for (const item of section.items ?? []) {
    if (item.url) assert.match(item.url, /^(https:\/\/|mailto:|tel:)/, `${section.title}: ${item.url}`);
  }
  for (const section of sections) for (const item of section.items ?? []) {
    for (const [field, value] of Object.entries(item)) assert.equal(typeof value, "string", `${section.title}.${field}: nothing raw`);
    assert.ok(item.title, `${section.title} items have a title`);
  }
  // Hidden when empty: a section with nothing in it is left out.
  assert.deepEqual(profileSections({ ...fullFixture, contactInformation: { emails: [], phoneNumbers: null, socialLinks: null }, websiteUrl: null, slug: {}, activities: { posts: [], articles: [] }, careerInsight: null })
    .map((s) => s.title).filter((t) => ["Contact", "Recent activity", "Articles", "Skills and career"].includes(t)), []);
  assert.deepEqual(postsNewestFirst([{ title: "b", publishedDate: null }, { title: "a", publishedDate: "2026-01" }, { title: "" }]).map((p) => p.title), ["a", "b"]);
});

test("history: big profiles stay under the size cap; older lookups give up their posts first, then the oldest lookups go", () => {
  const big = (i: number) => ({ ...fullFixture, fullName: `P${i}`, about: "x".repeat(3_000) });
  const size = JSON.stringify({ key: "profile:person-0", kind: "profile", value: "person-0", label: "example.com/in/person-0", at: 0, profile: big(0), sections: "all" }).length;
  const storage = memoryStorage();
  // Room for about 3.5 full lookups: posts go from the oldest first, then the oldest lookups.
  const history = createHistory(storage, { maxChars: Math.round(size * 3.5) });
  for (let i = 0; i < 6; i += 1) history.put(valid(parseIdentifier(`https://example.com/in/person-${i}`)), big(i), i);
  const stored = storage.getItem(HISTORY_STORAGE);
  assert.ok(present(stored).length <= Math.round(size * 3.5));
  const list = history.list();
  assert.equal(list[0].label, "person-5");
  assert.equal(present(present(present(list[0].profile).activities).posts).length, 25, "the newest lookup keeps every post");
  assert.equal(list[0].activitiesTrimmed, undefined);
  assert.ok(list.length >= 3, `${list.length} lookups kept`);
  for (const entry of list.slice(1)) assert.equal(entry.activitiesTrimmed, true, entry.value);
  assert.deepEqual(list.map((e) => e.label), ["person-5", "person-4", "person-3", "person-2", "person-1", "person-0"].slice(0, list.length), "the oldest go");
  // fitHistory: trim to the newest 5, then drop posts, then drop lookups (oldest first); the newest survives alone.
  const entries = Array.from({ length: 4 }, (_, i): PersonEntry => ({ key: `profile:p${i}`, kind: "profile", value: `p${i}`, label: `p${i}`, at: 10 - i, profile: big(i) }));
  const one = JSON.stringify(entries[0]).length;
  const cut = fitHistory(entries, one * 4 - 1);
  assert.equal(cut.length, 4);
  assert.deepEqual(cut.map((e) => present(e.profile).activities?.posts?.length ?? 0), [25, 25, 25, 5]);
  assert.deepEqual(present(present(present(cut[3].profile).activities).posts).map((p) => present(p).publishedDate), ["2026-11-28", "2026-11-27", "2026-11-26", "2026-11-25", "2026-11-24"]);
  const tight = fitHistory(entries, one * 2);
  assert.ok(JSON.stringify(tight).length <= one * 2);
  assert.equal(present(present(present(tight[0].profile).activities).posts).length, 25);
  assert.ok(tight.length >= 2);
  assert.equal(fitHistory(entries, one + 10).length, 1, "the newest stays, alone");
  assert.deepEqual(fitHistory(entries, 100), []);
  assert.equal(HISTORY_MAX_CHARS, 600_000);
});
