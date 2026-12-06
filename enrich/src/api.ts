import type { Host, HostRequest, HostResponse } from "@buzz/author";
import type { Company, CompanyProfile, CompanyQuery, ErrorState, ErrorStates, Identifier, JsonRecord, LookupError, PersonProfile, RequestHost } from "./types";
import { API_URL, COMPANY_LOGO_URL, COMPANY_OPTIONAL_SECTIONS, COMPANY_SEARCH_URL, COMPANY_URL, FRESH_MAX_AGE_SECONDS, LOOKUP_TIMEOUT_MS, MAX_AGE_SECONDS, OPTIONAL_SECTIONS, REQUEST_TIMEOUT_MS } from "./constants";
import { companyProfileOf, personProfileOf } from "./json";
import { fieldOf, isFiniteNumber, isObject, isPlainObject, list } from "./standard/json";
import { within } from "./timing";

// ---------------------------------------------------------------------------------------------------------------
// The API

/** Why a lookup failed: kind picks the page's state, message is the person-readable reason. */
export class EnrichError extends Error {
  // declare: assigned in the constructor only when known, so an error without retryAt or creditCost has no such field.
  declare kind: string;
  declare status: number | undefined;
  declare retryAt?: number;
  declare creditCost?: number;
  constructor(kind: string, message: string, status?: number, details: { retryAt?: number; creditCost?: number } = {}) {
    super(message);
    this.name = "EnrichError";
    this.kind = kind;
    this.status = status;
    // Rate limit: when the next lookup may go out (ms since epoch).
    if (Number.isFinite(details.retryAt)) this.retryAt = details.retryAt;
    if (Number.isFinite(details.creditCost)) this.creditCost = details.creditCost;
  }
}

/** Any error as an EnrichError: itself, else a service failure with its message (or the error itself) as text. */
export const asEnrichError = (error: unknown): EnrichError =>
  error instanceof EnrichError ? error : new EnrichError("service", String(fieldOf(error, "message") ?? error));
/** Why a lookup failed, as the page keeps it (pending, companyPending). */
export const lookupError = (failure: EnrichError): LookupError =>
  ({ kind: failure.kind, message: failure.message, status: failure.status, retryAt: failure.retryAt, creditCost: failure.creditCost });
/** An error's kind (an EnrichError's), or "" for an error without one. */
export function errorKind(error: unknown): string {
  const kind = fieldOf(error, "kind");
  return typeof kind === "string" ? kind : "";
}

/** Credits Enrich Layer charged for one response (its X-EnrichLayer-Credit-Cost header), or undefined when absent. */
export function creditCostOf(headers: unknown): number | undefined {
  if (!isObject(headers)) return undefined;
  const name = Object.keys(headers).find((key) => key.toLowerCase() === "x-enrichlayer-credit-cost");
  const value = name === undefined ? NaN : Number(String(headers[name]).trim());
  return name !== undefined && Number.isFinite(value) && value >= 0 && String(headers[name]).trim() !== "" ? value : undefined;
}

/** The page's title and advice for each failure kind (Enrich Layer v3's documented error responses). */
export const ERROR_STATES: ErrorStates = {
  "no-key": { title: "Add your API key", advice: "Add your Enrich Layer API key on the Enrich Layer page first." },
  "bad-input": { title: "Enrich Layer could not read that identifier", advice: "Check the profile URL or email and try again." },
  "not-found": { title: "No profile found", advice: "Enrich Layer has no person for this identifier. Check the spelling or try their profile URL." },
  "invalid-key": { title: "Enrich Layer refused this API key", advice: "Check the key in your Enrich Layer dashboard and save it again." },
  credits: { title: "Out of Enrich Layer credits", advice: "Top up the account in your Enrich Layer dashboard, then try again." },
  "top-up-limit": { title: "Auto top-up limit reached", advice: "Raise the limit or top up in your Enrich Layer dashboard, then try again." },
  suspended: { title: "Account suspended", advice: "Contact support@enrichlayer.com." },
  deleted: { title: "Account deleted", advice: "Contact support@enrichlayer.com." },
  refused: { title: "Enrich Layer refused this key", advice: "Check the key's account in your Enrich Layer dashboard." },
  "rate-limit": { title: "Too many lookups", advice: "Enrich Layer is rate limiting this key (trial accounts: 2 lookups a minute). Wait and try again." },
  stale: { title: "No profile available", advice: "Enrich Layer could not return a profile for this person just now. Try again later." },
  service: { title: "Enrich Layer is unavailable", advice: "Enrich Layer could not answer just now. Try again in a few minutes." },
  network: { title: "Could not reach Enrich Layer", advice: "Check your connection and try again." },
  timeout: { title: "Enrich Layer took too long", advice: "It did not answer within a minute. Try again." },
};

/** The title and advice for a failure kind, the service's for a kind without its own. */
export const errorState = (kind: string): ErrorState => ERROR_STATES[kind] ?? ERROR_STATES.service;

/** 403 kinds: the key's account cannot make lookups; the page and the agent show Enrich Layer's own reason. */
export const ACCOUNT_PROBLEMS: readonly string[] = ["credits", "top-up-limit", "suspended", "deleted", "refused"];

/** A company profile's titles where they differ from a person's (companyErrorState). */
export const COMPANY_ERROR_STATES: Readonly<Record<string, ErrorState | undefined>> = {
  "bad-input": { title: "Enrich Layer could not read that company", advice: "Its company page could not be used for a profile. The free summary below is kept." },
  "not-found": { title: "No company profile found", advice: "Enrich Layer has no profile for this company. The free summary below is kept." },
  stale: { title: "No company profile available", advice: "Enrich Layer could not return a profile for this company just now. Try again later." },
};
/** The title and advice for a failed company profile. */
export const companyErrorState = (kind: string): ErrorState => COMPANY_ERROR_STATES[kind] ?? ERROR_STATES[kind] ?? ERROR_STATES.service;

/**
 * The failure kind and fallback text of each refused status Enrich Layer v3 documents, the first match winning: a 403
 * means the key's account cannot make lookups, and its documented reasons get their own kinds (the text is Enrich
 * Layer's); a 404's text names its `subject`.
 */
const STATUS_ERRORS: ReadonlyArray<Readonly<{ status: number; said?: RegExp; kind: string; fallback: string | ((subject: string) => string) }>> = [
  { status: 400, kind: "bad-input", fallback: "Enrich Layer could not read that identifier." },
  { status: 401, kind: "invalid-key", fallback: "Invalid API key." },
  { status: 403, said: /insufficient credits/i, kind: "credits", fallback: "Insufficient credits." },
  { status: 403, said: /auto top.?up/i, kind: "top-up-limit", fallback: "Auto top-up limit reached." },
  { status: 403, said: /suspended/i, kind: "suspended", fallback: "Account has been suspended." },
  { status: 403, said: /deleted/i, kind: "deleted", fallback: "This account has been deleted." },
  { status: 403, kind: "refused", fallback: "No reason given." },
  { status: 404, kind: "not-found", fallback: (subject) => `${subject} not found.` },
  { status: 409, kind: "stale", fallback: "A fresh profile could not be fetched." },
  { status: 429, kind: "rate-limit", fallback: "Rate limit exceeded." },
  { status: 500, kind: "service", fallback: "Failed to fetch data." },
  { status: 503, kind: "service", fallback: "Billing service unavailable." },
];
/** The EnrichError for a non-2xx response (STATUS_ERRORS, else a service failure); `subject` names what a 404 did not find. */
function errorFor(status: number, payload: unknown, subject = "Person") {
  const description = isObject(payload) ? payload.description : undefined;
  const said = typeof description === "string" && description.trim() ? description.trim().slice(0, 300) : "";
  const known = STATUS_ERRORS.find((item) => item.status === status && (!item.said || item.said.test(said)));
  if (!known) return new EnrichError("service", said || `Enrich Layer returned HTTP ${status}.`, status);
  return new EnrichError(known.kind, said || (typeof known.fallback === "string" ? known.fallback : known.fallback(subject)), status);
}

/** A GET request to Enrich Layer with the key, for JSON: `base` with these query parameters, set in order. */
function getRequest(apiKey: string, base: string, params: Iterable<readonly [string, string]>): HostRequest {
  const url = new URL(base);
  for (const [name, value] of params) url.searchParams.set(name, value);
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}
/** What a profile request asks for after its subject: every optional section, and MAX_AGE_SECONDS or, `fresh`, FRESH_MAX_AGE_SECONDS. */
function* profileParams(sections: readonly string[], fresh: boolean): Generator<readonly [string, string]> {
  for (const section of sections) yield [section, "include"];
  yield ["maxAgeSeconds", String(fresh ? FRESH_MAX_AGE_SECONDS : MAX_AGE_SECONDS)];
}

/**
 * The request for one identifier: one identifier parameter, every optional section, and MAX_AGE_SECONDS (any cached
 * age) or, for a Refresh, FRESH_MAX_AGE_SECONDS.
 */
export function personRequest(apiKey: string, identifier: Pick<Identifier, "kind" | "value">, { fresh = false }: { fresh?: boolean } = {}): HostRequest {
  return getRequest(apiKey, API_URL, [[identifier.kind, identifier.value], ...profileParams(OPTIONAL_SECTIONS, fresh)]);
}

/**
 * Exponential backoff after HTTP 429: no lookup goes out until the wait is over, which doubles with each
 * consecutive 429 (1, 2, 4 ... up to 16 minutes; trial keys allow 2 lookups a minute) and resets on success.
 */
export function createBackoff({ baseMs = 60_000, maxMs = 960_000 }: { baseMs?: number; maxMs?: number } = {}) {
  let strikes = 0;
  let until = 0;
  return {
    waitMs: (now = Date.now()) => Math.max(0, until - now),
    limited(now = Date.now()) {
      strikes += 1;
      until = now + Math.min(maxMs, baseMs * 2 ** (strikes - 1));
      return until;
    },
    succeeded() { strikes = 0; until = 0; },
  };
}

/** Whether Buzz's host can make network requests for this plugin. */
const canRequest = (host: RequestHost): host is Pick<Host, "request"> => typeof host?.request === "function";

function waitText(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 90 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

/**
 * One Person API lookup through Buzz's host. Resolves to { profile, creditCost, durationMs } (creditCost only when
 * Enrich Layer reported one; durationMs is how long the request took), or throws an EnrichError. With a backoff, a
 * lookup during the wait after a 429 throws without sending anything.
 */
export type Backoff = ReturnType<typeof createBackoff>;
/** How a lookup goes out: the key's rate-limit backoff, fresh (max age 0) or any cached age, and the clock. */
export interface LookupOptions { backoff?: Backoff; fresh?: boolean; now?: () => number }

/** What a profile lookup resolves to: the profile, the credits Enrich Layer reported (when it did) and the time taken. */
export interface ProfileResult<P> { profile: P; creditCost?: number; durationMs: number }

export async function lookupPerson(host: RequestHost, apiKey: string, identifier: Pick<Identifier, "kind" | "value">, { backoff, fresh = false, now = () => Date.now() }: LookupOptions = {}): Promise<ProfileResult<PersonProfile>> {
  return requestProfile(host, apiKey, () => personRequest(apiKey, identifier, { fresh }), personProfileOf, { backoff, now, subject: "Person" });
}

/**
 * The Company API request for one company page URL: every optional section, and MAX_AGE_SECONDS (any cached age) or,
 * for a Refresh, FRESH_MAX_AGE_SECONDS.
 */
export function companyProfileRequest(apiKey: string, pageUrl: string, { fresh = false }: { fresh?: boolean } = {}): HostRequest {
  return getRequest(apiKey, COMPANY_URL, [["url", pageUrl], ...profileParams(COMPANY_OPTIONAL_SECTIONS, fresh)]);
}

/** One Company API lookup through Buzz's host, as lookupPerson: { profile, creditCost?, durationMs } or an EnrichError. */
export async function lookupCompanyProfile(host: RequestHost, apiKey: string, pageUrl: string, { backoff, fresh = false, now = () => Date.now() }: LookupOptions = {}): Promise<ProfileResult<CompanyProfile>> {
  return requestProfile(host, apiKey, () => companyProfileRequest(apiKey, pageUrl, { fresh }), companyProfileOf, { backoff, now, subject: "Company" });
}

/** Throws before a request without a key, or on a Buzz whose host cannot make requests for plugins. */
function checkCanRequest(host: RequestHost, apiKey: string): asserts host is Pick<Host, "request"> {
  if (!apiKey) throw new EnrichError("no-key", "Add your Enrich Layer API key first.");
  if (!canRequest(host)) throw new EnrichError("network", "This Buzz cannot make network requests for plugins.");
}
/**
 * One request through Buzz's host (`makeRequest` builds it), within LOOKUP_TIMEOUT_MS: its status, its body as JSON
 * (null when unreadable) and the credits it cost. A timeout or a request that fails throws an EnrichError.
 */
async function send(host: Pick<Host, "request">, makeRequest: () => HostRequest) {
  let response: HostResponse;
  try {
    response = await within(host.request(makeRequest()), LOOKUP_TIMEOUT_MS, () => { throw new EnrichError("timeout", "Enrich Layer did not answer in time."); });
  } catch (error) {
    if (isObject(error) && error.kind === "timeout") throw error;
    throw new EnrichError("network", "Could not reach Enrich Layer.");
  }
  let payload: unknown = null;
  try { payload = JSON.parse(response?.body ?? ""); } catch {}
  return { payload, status: Number(response?.status), creditCost: creditCostOf(response?.headers) };
}

/** One profile request (`read` gives the response's object its type), as lookupPerson describes. */
async function requestProfile<P>(host: RequestHost, apiKey: string, makeRequest: () => HostRequest, read: (record: JsonRecord) => P,
  { backoff, now, subject }: { backoff?: Backoff; now: () => number; subject: string }): Promise<ProfileResult<P>> {
  checkCanRequest(host, apiKey);
  const wait = backoff?.waitMs(now()) ?? 0;
  if (wait > 0) throw new EnrichError("rate-limit", `Enrich Layer is rate limiting this key. Try again in ${waitText(wait)}.`, 429, { retryAt: now() + wait });
  const started = now();
  const { payload, status, creditCost } = await send(host, makeRequest);
  if (status >= 200 && status < 300) {
    if (!isPlainObject(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status, { creditCost });
    backoff?.succeeded();
    const durationMs = Math.max(0, now() - started);
    return creditCost === undefined ? { profile: read(payload), durationMs } : { profile: read(payload), creditCost, durationMs };
  }
  const error = errorFor(status, payload, subject);
  if (creditCost !== undefined) error.creditCost = creditCost;
  if (status === 429 && backoff) {
    const retryAt = backoff.limited(now());
    error.retryAt = retryAt;
    error.message = `${error.message} Try again in ${waitText(retryAt - now())}.`;
  }
  throw error;
}

/** The company logo request for one website domain: the same company records, matched by domain. */
export function companyLogoRequest(apiKey: string, domain: string): HostRequest {
  return getRequest(apiKey, COMPANY_LOGO_URL, [["q", domain]]);
}

/** The Company Search request for one name. */
export function companySearchRequest(apiKey: string, name: string): HostRequest {
  return getRequest(apiKey, COMPANY_SEARCH_URL, [["q", name]]);
}

const lowerHost = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/:?#].*$/, "") : "");

/** A company page URL (https://<host>/company/<slug>), or "". */
export const COMPANY_PAGE = /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}\/company\/[^/?#\s]+\/?$/i;
/**
 * The company page URL among a search result's top-level values, found by its shape (the response keeps it under a
 * network key of its own), or "". The Company API takes it to return the full profile.
 */
export function companyPageUrl(item: unknown): string {
  if (!isObject(item)) return "";
  return Object.values(item).map((value) => (typeof value === "string" ? value.trim() : "")).find((value) => COMPANY_PAGE.test(value)) ?? "";
}

/**
 * One company result as the plugin keeps it: name, logo (https only), domain { resolved, original, alternatives },
 * industry, employeeCount, location and pageUrl (companyPageUrl; for the Company API, never shown). Nothing else in
 * the response is read.
 */
export function pickCompany(item: unknown): Company {
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : "");
  const fields: JsonRecord = isObject(item) ? item : {};
  const domain: JsonRecord = isObject(fields.domain) ? fields.domain : {};
  const resolved = lowerHost(domain.resolved);
  const original = lowerHost(domain.original);
  return {
    name: text(fields.companyName),
    logoUrl: /^https:\/\//i.test(text(fields.logoUrl)) ? text(fields.logoUrl) : "",
    domain: { resolved, original, alternatives: list(domain.alternatives).map(lowerHost).filter(Boolean).slice(0, 20) },
    industry: text(fields.industry),
    employeeCount: isFiniteNumber(fields.employeeCount) ? fields.employeeCount : null,
    location: companyLocation(fields.location),
    pageUrl: companyPageUrl(item),
  };
}
/**
 * A company's location as text: Enrich Layer sends { city, state, country } ("San Francisco, California, US", missing
 * parts skipped); a location kept as text by an earlier version stays as it is.
 */
export function companyLocation(location: unknown): string {
  if (typeof location === "string") return location.trim().slice(0, 300);
  if (!isObject(location)) return "";
  return [location.city, location.state, location.country].filter((part): part is string => typeof part === "string" && Boolean(part.trim())).map((part) => part.trim()).join(", ").slice(0, 300);
}
/** A company name compared across sources: lower case, letters and digits only, legal suffixes (Inc, LLC, Ltd…) dropped. */
export function companyNameKey(name: unknown): string {
  const words = String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
  while (words.length > 1 && /^(inc|incorporated|llc|ltd|limited|corp|corporation|co|company|gmbh|ag|sa|plc|bv|pty|srl|sas)$/.test(words.at(-1) ?? "")) words.pop();
  return words.join("");
}
/** A company's website domain: the resolved one, else the original. */
export const companyDomain = (company: Partial<Pick<Company, "domain">> | null | undefined): string => company?.domain?.resolved || company?.domain?.original || "";
/** Whether a company's resolved, original or alternative domains include `domain`. */
export function companyHasDomain(company: Partial<Pick<Company, "domain">> | null | undefined, domain: string | null | undefined): boolean {
  const d: Partial<Company["domain"]> = company?.domain ?? {};
  return [d.resolved, d.original, ...(d.alternatives ?? [])].some((item) => item === domain);
}
/** "1,200 employees" for a company's size; "" when unknown. */
export function companySize(company: Partial<Pick<Company, "employeeCount">> | null | undefined): string {
  const employees = company?.employeeCount;
  return isFiniteNumber(employees) ? `${employees.toLocaleString("en-US")} employee${employees === 1 ? "" : "s"}` : "";
}

/**
 * One company search through Buzz's host for a parseCompanyQuery result. Resolves to
 * { companies, creditCost?, durationMs, closestByName? }. A name asks Company Search and keeps every company found
 * (picked). A website first asks the company logo endpoint, which resolves domains, and keeps the companies with that
 * domain (the resolved match first); with none, it asks Company Search for the site's main name and keeps those with the
 * domain; with still none, it returns Company Search's companies as closestByName. creditCost adds up what Enrich Layer
 * reported; durationMs is how long the requests took. Throws an EnrichError as lookupPerson does.
 */
/** What searchCompanies resolves to. */
export interface CompanySearchResult { companies: Company[]; creditCost?: number; durationMs: number; closestByName?: boolean }

export async function searchCompanies(host: RequestHost, apiKey: string, query: CompanyQuery, { now = () => Date.now() }: { now?: () => number } = {}): Promise<CompanySearchResult> {
  checkCanRequest(host, apiKey);
  const started = now();
  const costs: number[] = [];
  const buzz = host;
  async function ask(request: HostRequest): Promise<Company[]> {
    const { payload, status, creditCost: cost } = await send(buzz, () => request);
    if (cost !== undefined) costs.push(cost);
    if (status === 404) return [];
    if (!(status >= 200 && status < 300)) throw errorFor(status, payload);
    if (!Array.isArray(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status);
    return payload.filter(isObject).map(pickCompany).filter((company) => company.name);
  }
  // A subdomain (app.acme.com) is also tried as its registrable domain (acme.com).
  const domains = [query.domain, ...(query.registrable ? [query.registrable] : [])];
  const withDomain = (companies: Company[]) => companies.filter((company) => domains.some((domain) => companyHasDomain(company, domain)))
    .sort((a, b) => Number(domains.includes(b.domain.resolved)) - Number(domains.includes(a.domain.resolved)));
  const done = (companies: Company[], extra: { closestByName?: boolean } = {}): CompanySearchResult => ({ companies, ...(costs.length ? { creditCost: costs.reduce((sum, cost) => sum + cost, 0) } : {}),
    durationMs: Math.max(0, now() - started), ...extra });
  if (!query.domain) return done(await ask(companySearchRequest(apiKey, query.name)));
  const resolved = withDomain(await ask(companyLogoRequest(apiKey, query.domain)));
  if (resolved.length) return done(resolved);
  if (query.registrable) {
    const parent = withDomain(await ask(companyLogoRequest(apiKey, query.registrable)));
    if (parent.length) return done(parent);
  }
  const byName = await ask(companySearchRequest(apiKey, query.name));
  const matched = withDomain(byName);
  return matched.length ? done(matched) : done(byName, byName.length ? { closestByName: true } : {});
}
