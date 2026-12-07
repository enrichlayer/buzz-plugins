// ---------------------------------------------------------------------------------------------------------------
// Companies: a name's search (Company Search, no credits), a website's company (the Company Lookup, 2 credits) and
// the full profile (the Company API, 1 credit each).

import type { BracketRun, Company, CompanyEntry, CompanyLookupResult, CompanyQuery, CompanySearch, LookupVia, TeamCompanyLookup } from "./types";
import type { CompanySearchResult } from "./api";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { EnrichError, asEnrichError, companyDomain, companyHasDomain, companyNameKey, errorKind, errorState, lookupCompanyProfile, lookupError, searchCompanies } from "./api";
import { companyEnriched, companyEntryKey } from "./company-history";
import { companyWithProfile } from "./company-profile";
import { parseCompanyQuery, registrableDomain, websiteDomain } from "./identifiers";
import { readKey } from "./settings";

/** What a search that found nothing says: no company with that website, or by that name. */
export const noCompanyFound = (query: Pick<CompanyQuery, "domain" | "name">) =>
  (query.domain ? `No company with the website ${query.domain} was found.` : `No company named ${query.name} was found.`);
/** A teammate's shared profile as a company entry, around `company` (the summary it is shown for). */
export const sharedCompanyEntry = (key: string, company: Company, held: TeamCompanyLookup): CompanyEntry => ({ key, at: held.at, company, profile: held.profile, profileAt: held.at,
  ...(held.durationMs !== undefined ? { profileDurationMs: held.durationMs } : {}) });
/**
 * A company key's entry in the company history: by its key, else a company with that domain among its domains (the
 * history keeps a company under its resolved domain), else one with its registrable domain (app.acme.com → acme.com).
 */
export function companyEntryFor(companies: readonly CompanyEntry[], key: string): CompanyEntry | undefined {
  const exact = companies.find((item) => item.key === key);
  const domain = exact || typeof key !== "string" || !key.startsWith("company:") ? null : websiteDomain(key.slice("company:".length));
  if (!domain) return exact;
  const registrable = registrableDomain(domain);
  return companies.find((item) => companyHasDomain(item.company, domain))
    ?? (registrable !== domain ? companies.find((item) => companyHasDomain(item.company, registrable)) : undefined);
}
const noCompanyPage = () => new EnrichError("not-found", "Enrich Layer has no company page for this company, so only the free summary is available.");

export type CompanyLookups = ReturnType<typeof createCompanyLookups>;

export function createCompanyLookups(rt: Runtime, sync: TeamSync) {
  const { ctx, bracketRuns, companyHistory, companySearches, companyUpgradeTried, companyWithoutPage, pendingChanges, setCompanyPending, setCompanySearch, storage, teamCompanies } = rt;
  // Each company key's latest search from searchCompanyKey, so a second caller waits for the one running.
  const companySearchRuns = new Map<string, Promise<CompanySearch | undefined>>();

  /**
   * One company search (a website: its one company); saves the first result to the company history when `save`.
   * Shown as searching wherever its company is shown; `settle` gives the state kept once it is done (none by default).
   */
  async function findCompanies(query: CompanyQuery, { save = false, settle }: { save?: boolean; settle?: (result: CompanySearchResult) => CompanySearch } = {}): Promise<CompanySearchResult> {
    const searching: CompanySearch = { state: "loading" };
    const current = () => companySearches.get(query.key) === searching;
    setCompanySearch(query.key, searching);
    try {
      const result = await searchCompanies(ctx.host, readKey(storage), query);
      for (const company of result.companies) if (!company.pageUrl) companyWithoutPage.add(companyEntryKey(company));
      if (save && result.companies[0]) companyHistory.put(result.companies[0], Date.now(), { durationMs: result.durationMs, creditCost: result.creditCost });
      if (current()) setCompanySearch(query.key, settle ? settle(result) : null);
      return result;
    } catch (error) {
      const known = errorState(errorKind(error));
      if (current()) setCompanySearch(query.key, { state: "failed", title: known.title, message: known.advice });
      throw error;
    }
  }
  /**
   * A link's or a panel's search for one company key (a website: the Company Lookup for its root domain), unless one
   * is running: its match is kept in the company history; nothing found is told apart from a failed search. Resolves,
   * never rejects, to the search's outcome (companySearches') once it ends.
   */
  function searchCompanyKey(key: string): Promise<CompanySearch | undefined> {
    const running = companySearchRuns.get(key);
    if (running && companySearches.get(key)?.state === "loading") return running;
    const query = parseCompanyQuery(key.replace(/^company:/, ""));
    if (query.error) { setCompanySearch(key, { state: "missing", message: query.error }); return Promise.resolve(companySearches.get(key)); }
    const run = findCompanies(query, { settle: ({ companies: found, durationMs, creditCost }) => {
      const match = query.domain ? found[0] : found.find((company) => company.name.toLowerCase() === query.name.toLowerCase()) ?? found[0];
      if (match) {
        companyHistory.put(match, Date.now(), { durationMs, creditCost });
        return { state: "ready", company: match, durationMs, ...(creditCost !== undefined ? { creditCost } : {}) };
      }
      return { state: "missing", message: noCompanyFound(query) };
    } }).catch(() => {}).then(() => companySearches.get(key)); // a failure is kept in companySearches
    companySearchRuns.set(key, run);
    return run;
  }

  /**
   * Asks the Company API for one company's full profile (its page URL from the search): saved in the company
   * history under the profile's own name, industry, size and location (companyWithProfile) and shared unless private. A failure is shown from companyPending; a failed Refresh keeps the profile.
   */
  async function enrichCompany(company: Company, { fresh = false, via = "page", private: isPrivate = false }: { fresh?: boolean; via?: LookupVia; private?: boolean } = {}): Promise<CompanyEntry> {
    const key = companyEntryKey(company);
    if (!company.pageUrl) throw noCompanyPage();
    setCompanyPending(key, { state: "loading", refresh: fresh });
    try {
      const { profile, creditCost, durationMs } = await lookupCompanyProfile(ctx.host, readKey(storage), company.pageUrl, { backoff: rt.backoff, fresh });
      const keepPrivate = isPrivate || companyHistory.get(key)?.private === true;
      const entry = companyHistory.putProfile(companyWithProfile(company, profile), profile, Date.now(), { creditCost, durationMs, private: keepPrivate });
      teamCompanies.delete(key);
      setCompanyPending(key, null);
      sync.publishCompany(entry, via);
      return entry;
    } catch (error) {
      const failure = asEnrichError(error);
      setCompanyPending(key, { state: "error", refresh: fresh, error: lookupError(failure) });
      throw failure;
    }
  }
  /**
   * Find before asking, as for a person: this computer's company history, then the team's shared profile, then the
   * Company API. Resolves to { entry, source: "history" | "team" | "api", by? } (by: the teammate's { pubkey, at }).
   */
  async function lookupCompany(company: Company, { via = "page", private: isPrivate = false }: { via?: LookupVia; private?: boolean } = {}): Promise<CompanyLookupResult> {
    const key = companyEntryKey(company);
    const own = companyHistory.get(key);
    if (companyEnriched(own)) return { entry: own, source: "history" };
    const held = teamCompanies.get(key) ?? await sync.findTeamCompany(key);
    if (held) {
      teamCompanies.set(key, held);
      pendingChanges.notify();
      return { entry: sharedCompanyEntry(key, { ...held.company, pageUrl: company.pageUrl || held.company.pageUrl }, held), source: "team", by: held };
    }
    return { entry: await enrichCompany(company.pageUrl ? company : await findCompanyPage(company), { via, private: isPrivate }), source: "api" };
  }
  /**
   * The company page URL of a summary saved without one (before 1.17.0): the search again, for its website (else
   * its name), kept in the company history; shown as loading its full profile. With none found, the company joins
   * companyWithoutPage and this throws not-found; a failed search is shown from companyPending, with Retry.
   */
  async function findCompanyPage(company: Company): Promise<Company> {
    const key = companyEntryKey(company);
    if (companyWithoutPage.has(key)) throw noCompanyPage();
    setCompanyPending(key, { state: "loading" });
    let match: Company | null | undefined = null;
    try {
      const query = parseCompanyQuery(companyDomain(company) || company.name);
      const { companies }: Pick<CompanySearchResult, "companies"> = query.error ? { companies: [] } : await searchCompanies(ctx.host, readKey(storage), query);
      match = companies.find((item) => companyEntryKey(item) === key)
        ?? (query.domain ? companies[0] : companies.find((item) => companyNameKey(item.name) === companyNameKey(company.name)));
    } catch (error) {
      const failure = asEnrichError(error);
      setCompanyPending(key, { state: "error", error: lookupError(failure) });
      throw failure;
    }
    if (!match?.pageUrl) {
      companyWithoutPage.add(key);
      setCompanyPending(key, null);
      throw noCompanyPage();
    }
    companyHistory.setPageUrl(key, match.pageUrl);
    return { ...company, pageUrl: match.pageUrl };
  }

  /** Runs one bracket's lookup (`work` resolves to "answered" or nothing, or throws), unless one is running. */
  function runFromBracket(key: string, work: () => Promise<unknown>) {
    if (bracketRuns.get(key) === "running") return;
    bracketRuns.set(key, "running");
    pendingChanges.notify();
    const settle = (outcome: BracketRun | null) => { if (outcome) bracketRuns.set(key, outcome); else bracketRuns.delete(key); pendingChanges.notify(); };
    Promise.resolve().then(work).then((outcome) => settle(outcome === "answered" ? "answered" : null), () => settle("failed"));
  }
  /**
   * A company link's lookup, start to finish: the search unless the company history has it, then the full
   * profile (lookupCompany: the history, the team's, else the Company API), never shared as private. Resolves to
   * "answered" when there is no full profile to get (nothing found, no company page); a failure throws.
   */
  async function enrichCompanyKey(key: string): Promise<"answered" | undefined> {
    let entry: Pick<CompanyEntry, "key" | "company" | "profile" | "sections"> | undefined = companyEntryFor(companyHistory.list(), key);
    if (!entry) {
      const found = await searchCompanyKey(key);
      if (found?.state === "failed") throw new EnrichError("service", found.message ?? "The company search failed.");
      if (found?.state !== "ready") return "answered";
      entry = companyEntryFor(companyHistory.list(), key) ?? { key: companyEntryKey(found.company), company: found.company };
    }
    if (companyEnriched(entry) || teamCompanies.has(entry.key)) return undefined;
    // A panel opened meanwhile (the link menu) does not ask again.
    companyUpgradeTried.add(entry.key);
    try {
      await lookupCompany(entry.company, { via: "page" });
    } catch (error) {
      if (errorKind(error) === "not-found") return "answered";
      throw error;
    }
    return undefined;
  }
  /** Shares a private company profile with the team on request. */
  async function shareCompany(key: string) {
    const entry = companyHistory.share(key);
    return entry ? sync.publishCompany(entry, "page") : false;
  }

  return { findCompanies, searchCompanyKey, enrichCompany, lookupCompany, runFromBracket, enrichCompanyKey, shareCompany };
}
