import type { ApiRecord } from "./types";
import { API_URL, COMPANY_LOGO_URL, COMPANY_OPTIONAL_SECTIONS, COMPANY_SEARCH_URL, COMPANY_URL, FRESH_MAX_AGE_SECONDS, LOOKUP_TIMEOUT_MS, MAX_AGE_SECONDS, OPTIONAL_SECTIONS, REQUEST_TIMEOUT_MS } from "./constants";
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

/** Credits Enrich Layer charged for one response (its X-EnrichLayer-Credit-Cost header), or undefined when absent. */
export function creditCostOf(headers: unknown): number | undefined {
  if (!headers || typeof headers !== "object") return undefined;
  const name = Object.keys(headers).find((key) => key.toLowerCase() === "x-enrichlayer-credit-cost");
  const fields = headers as Record<string, unknown>;
  const value = name === undefined ? NaN : Number(String(fields[name]).trim());
  return Number.isFinite(value) && value >= 0 && String(fields[name!]).trim() !== "" ? value : undefined;
}

/** The page's title and advice for each failure kind (Enrich Layer v3's documented error responses). */
export const ERROR_STATES = {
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

/** 403 kinds: the key's account cannot make lookups; the page and the agent show Enrich Layer's own reason. */
export const ACCOUNT_PROBLEMS = ["credits", "top-up-limit", "suspended", "deleted", "refused"];

/** A company profile's titles where they differ from a person's (companyErrorState). */
export const COMPANY_ERROR_STATES = {
  "bad-input": { title: "Enrich Layer could not read that company", advice: "Its company page could not be used for a profile. The free summary below is kept." },
  "not-found": { title: "No company profile found", advice: "Enrich Layer has no profile for this company. The free summary below is kept." },
  stale: { title: "No company profile available", advice: "Enrich Layer could not return a profile for this company just now. Try again later." },
};
/** The title and advice for a failed company profile. */
export const companyErrorState = (kind) => COMPANY_ERROR_STATES[kind] ?? ERROR_STATES[kind] ?? ERROR_STATES.service;

/** The EnrichError for a non-2xx response; `subject` names what a 404 did not find. */
function errorFor(status, payload, subject = "Person") {
  const description = payload?.description;
  const said = typeof description === "string" && description.trim() ? description.trim().slice(0, 300) : "";
  const make = (kind: string, fallback: string, details?: { retryAt?: number; creditCost?: number }) => new EnrichError(kind, said || fallback, status, details);
  if (status === 400) return make("bad-input", "Enrich Layer could not read that identifier.");
  if (status === 401) return make("invalid-key", "Invalid API key.");
  // 403: the key's account cannot make lookups; its documented reasons get their own titles, the text is Enrich Layer's.
  if (status === 403 && /insufficient credits/i.test(said)) return make("credits", "Insufficient credits.");
  if (status === 403 && /auto top.?up/i.test(said)) return make("top-up-limit", "Auto top-up limit reached.");
  if (status === 403 && /suspended/i.test(said)) return make("suspended", "Account has been suspended.");
  if (status === 403 && /deleted/i.test(said)) return make("deleted", "This account has been deleted.");
  if (status === 403) return make("refused", "No reason given.");
  if (status === 404) return make("not-found", `${subject} not found.`);
  if (status === 409) return make("stale", "A fresh profile could not be fetched.");
  if (status === 429) return make("rate-limit", "Rate limit exceeded.");
  if (status === 500) return make("service", "Failed to fetch data.");
  if (status === 503) return make("service", "Billing service unavailable.");
  return make("service", `Enrich Layer returned HTTP ${status}.`);
}

/**
 * The request for one identifier: one identifier parameter, every optional section, and MAX_AGE_SECONDS (any cached
 * age) or, for a Refresh, FRESH_MAX_AGE_SECONDS.
 */
export function personRequest(apiKey, identifier, { fresh = false } = {}) {
  const url = new URL(API_URL);
  url.searchParams.set(identifier.kind, identifier.value);
  for (const section of OPTIONAL_SECTIONS) url.searchParams.set(section, "include");
  url.searchParams.set("maxAgeSeconds", String(fresh ? FRESH_MAX_AGE_SECONDS : MAX_AGE_SECONDS));
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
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

function waitText(ms) {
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

export async function lookupPerson(host, apiKey, identifier, { backoff, fresh = false, now = () => Date.now() }: LookupOptions = {}) {
  return requestProfile(host, apiKey, () => personRequest(apiKey, identifier, { fresh }), { backoff, now, subject: "Person" });
}

/**
 * The Company API request for one company page URL: every optional section, and MAX_AGE_SECONDS (any cached age) or,
 * for a Refresh, FRESH_MAX_AGE_SECONDS.
 */
export function companyProfileRequest(apiKey, pageUrl, { fresh = false } = {}) {
  const url = new URL(COMPANY_URL);
  url.searchParams.set("url", pageUrl);
  for (const section of COMPANY_OPTIONAL_SECTIONS) url.searchParams.set(section, "include");
  url.searchParams.set("maxAgeSeconds", String(fresh ? FRESH_MAX_AGE_SECONDS : MAX_AGE_SECONDS));
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}

/** One Company API lookup through Buzz's host, as lookupPerson: { profile, creditCost?, durationMs } or an EnrichError. */
export async function lookupCompanyProfile(host, apiKey, pageUrl, { backoff, fresh = false, now = () => Date.now() }: LookupOptions = {}) {
  return requestProfile(host, apiKey, () => companyProfileRequest(apiKey, pageUrl, { fresh }), { backoff, now, subject: "Company" });
}

async function requestProfile(host, apiKey, makeRequest, { backoff, now, subject }: { backoff?: Backoff; now: () => number; subject: string }) {
  if (!apiKey) throw new EnrichError("no-key", "Add your Enrich Layer API key first.");
  if (typeof host?.request !== "function") throw new EnrichError("network", "This Buzz cannot make network requests for plugins.");
  const wait = backoff?.waitMs(now()) ?? 0;
  if (wait > 0) throw new EnrichError("rate-limit", `Enrich Layer is rate limiting this key. Try again in ${waitText(wait)}.`, 429, { retryAt: now() + wait });
  const started = now();
  let response;
  try {
    response = await within(host.request(makeRequest()), LOOKUP_TIMEOUT_MS, () => { throw new EnrichError("timeout", "Enrich Layer did not answer in time."); });
  } catch (error) {
    if ((error as EnrichError | undefined)?.kind === "timeout") throw error;
    throw new EnrichError("network", "Could not reach Enrich Layer.");
  }
  let payload: ApiRecord | null = null;
  try { payload = JSON.parse(response?.body ?? ""); } catch {}
  const status = Number(response?.status);
  const creditCost = creditCostOf(response?.headers);
  if (status >= 200 && status < 300) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status, { creditCost });
    backoff?.succeeded();
    const durationMs = Math.max(0, now() - started);
    return creditCost === undefined ? { profile: payload, durationMs } : { profile: payload, creditCost, durationMs };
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
export function companyLogoRequest(apiKey, domain) {
  const url = new URL(COMPANY_LOGO_URL);
  url.searchParams.set("q", domain);
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}

/** The Company Search request for one name. */
export function companySearchRequest(apiKey, name) {
  const url = new URL(COMPANY_SEARCH_URL);
  url.searchParams.set("q", name);
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}

const lowerHost = (value) => (typeof value === "string" ? value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/:?#].*$/, "") : "");

/** A company page URL (https://<host>/company/<slug>), or "". */
export const COMPANY_PAGE = /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}\/company\/[^/?#\s]+\/?$/i;
/**
 * The company page URL among a search result's top-level values, found by its shape (the response keeps it under a
 * network key of its own), or "". The Company API takes it to return the full profile.
 */
export function companyPageUrl(item) {
  if (!item || typeof item !== "object") return "";
  return Object.values(item).map((value) => (typeof value === "string" ? value.trim() : "")).find((value) => COMPANY_PAGE.test(value)) ?? "";
}

/**
 * One company result as the plugin keeps it: name, logo (https only), domain { resolved, original, alternatives },
 * industry, employeeCount, location and pageUrl (companyPageUrl; for the Company API, never shown). Nothing else in
 * the response is read.
 */
export function pickCompany(item) {
  const text = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : "");
  const domain = item?.domain && typeof item.domain === "object" ? item.domain : {};
  const resolved = lowerHost(domain.resolved);
  const original = lowerHost(domain.original);
  return {
    name: text(item?.companyName),
    logoUrl: /^https:\/\//i.test(text(item?.logoUrl)) ? text(item.logoUrl) : "",
    domain: { resolved, original, alternatives: (Array.isArray(domain.alternatives) ? domain.alternatives : []).map(lowerHost).filter(Boolean).slice(0, 20) },
    industry: text(item?.industry),
    employeeCount: Number.isFinite(item?.employeeCount) ? item.employeeCount : null,
    location: companyLocation(item?.location),
    pageUrl: companyPageUrl(item),
  };
}
/**
 * A company's location as text: Enrich Layer sends { city, state, country } ("San Francisco, California, US", missing
 * parts skipped); a location kept as text by an earlier version stays as it is.
 */
export function companyLocation(location) {
  if (typeof location === "string") return location.trim().slice(0, 300);
  if (!location || typeof location !== "object") return "";
  return [location.city, location.state, location.country].filter((part) => typeof part === "string" && part.trim()).map((part) => part.trim()).join(", ").slice(0, 300);
}
/** A company name compared across sources: lower case, letters and digits only, legal suffixes (Inc, LLC, Ltd…) dropped. */
export function companyNameKey(name) {
  const words = String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
  while (words.length > 1 && /^(inc|incorporated|llc|ltd|limited|corp|corporation|co|company|gmbh|ag|sa|plc|bv|pty|srl|sas)$/.test(words.at(-1)!)) words.pop();
  return words.join("");
}
/** A company's website domain: the resolved one, else the original. */
export const companyDomain = (company) => company?.domain?.resolved || company?.domain?.original || "";
/** Whether a company's resolved, original or alternative domains include `domain`. */
export function companyHasDomain(company, domain) {
  const d = company?.domain ?? {};
  return [d.resolved, d.original, ...(d.alternatives ?? [])].some((item) => item === domain);
}
/** "1,200 employees" for a company's size; "" when unknown. */
export function companySize(company) {
  return Number.isFinite(company?.employeeCount) ? `${company.employeeCount.toLocaleString("en-US")} employee${company.employeeCount === 1 ? "" : "s"}` : "";
}

/**
 * One company search through Buzz's host for a parseCompanyQuery result. Resolves to
 * { companies, creditCost?, durationMs, closestByName? }. A name asks Company Search and keeps every company found
 * (picked). A website first asks the company logo endpoint, which resolves domains, and keeps the companies with that
 * domain (the resolved match first); with none, it asks Company Search for the site's main name and keeps those with the
 * domain; with still none, it returns Company Search's companies as closestByName. creditCost adds up what Enrich Layer
 * reported; durationMs is how long the requests took. Throws an EnrichError as lookupPerson does.
 */
export async function searchCompanies(host, apiKey, query, { now = () => Date.now() } = {}) {
  if (!apiKey) throw new EnrichError("no-key", "Add your Enrich Layer API key first.");
  if (typeof host?.request !== "function") throw new EnrichError("network", "This Buzz cannot make network requests for plugins.");
  const started = now();
  const costs: number[] = [];
  async function ask(request) {
    let response;
    try {
      response = await within(host.request(request), LOOKUP_TIMEOUT_MS, () => { throw new EnrichError("timeout", "Enrich Layer did not answer in time."); });
    } catch (error) {
      if ((error as EnrichError | undefined)?.kind === "timeout") throw error;
      throw new EnrichError("network", "Could not reach Enrich Layer.");
    }
    let payload: ApiRecord | null = null;
    try { payload = JSON.parse(response?.body ?? ""); } catch {}
    const status = Number(response?.status);
    const cost = creditCostOf(response?.headers);
    if (cost !== undefined) costs.push(cost);
    if (status === 404) return [];
    if (!(status >= 200 && status < 300)) throw errorFor(status, payload);
    if (!Array.isArray(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status);
    return payload.filter((item) => item && typeof item === "object").map(pickCompany).filter((company) => company.name);
  }
  // A subdomain (app.acme.com) is also tried as its registrable domain (acme.com).
  const domains = [query.domain, ...(query.registrable ? [query.registrable] : [])];
  const withDomain = (companies) => companies.filter((company) => domains.some((domain) => companyHasDomain(company, domain)))
    .sort((a, b) => Number(domains.includes(b.domain.resolved)) - Number(domains.includes(a.domain.resolved)));
  const done = (companies, extra = {}) => ({ companies, ...(costs.length ? { creditCost: costs.reduce((sum, cost) => sum + cost, 0) } : {}),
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
