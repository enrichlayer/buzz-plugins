// ---------------------------------------------------------------------------------------------------------------
// Companies, looked up one way only: a website, as its root domain, with the Company Lookup (2 credits), then that
// company's full profile with the Company API (1 credit).

import type { BracketRun, Company, CompanyEntry, CompanyLookupResult, CompanyQuery, CompanySearch, LookupVia, TeamCompanyLookup } from "./types";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { EnrichError, asEnrichError, companyAt, companyDomain, companyHasDomain, errorKind, errorState, lookupCompanyProfile, lookupError, resolveCompanyPage } from "./api";
import { companyEnriched, companyEntryKey, sameCompanyPage } from "./company-history";
import { companyWithProfile } from "./company-profile";
import { parseCompanyQuery, registrableDomain, websiteDomain } from "./identifiers";
import { readKey } from "./settings";

/** What a lookup that found nothing says. */
export const noCompanyFound = (query: Pick<CompanyQuery, "domain">) => `No company with the website ${query.domain} was found.`;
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
   * A website's company, start to finish: the Company Lookup for its root domain (app.acme.com → acme.com), then that
   * company's full profile (lookupCompany: the history's or the team's when it is that company's, else the Company
   * API), kept in the company history under the profile's own name. The root domain is all that is taken from the
   * website: no name is read from it and nothing else is tried. Shown as searching wherever the website is shown,
   * until the profile is there. Resolves to the lookup, or null when Enrich Layer names no company for the website
   * (told apart from a failure, which throws).
   */
  async function lookupWebsite(query: CompanyQuery, { via = "page", private: isPrivate = false }: { via?: LookupVia; private?: boolean } = {}): Promise<CompanyLookupResult | null> {
    const searching: CompanySearch = { state: "loading" };
    const current = () => companySearches.get(query.key) === searching;
    setCompanySearch(query.key, searching);
    const domain = query.registrable ?? query.domain;
    try {
      const { pageUrl, creditCost } = await resolveCompanyPage(ctx.host, readKey(storage), domain);
      if (!pageUrl) {
        if (current()) setCompanySearch(query.key, { state: "missing", message: noCompanyFound(query) });
        return null;
      }
      const looked = await lookupCompany(companyAt(domain, pageUrl), { via, private: isPrivate, searchCost: creditCost });
      // A teammate's copy is shown around a summary in the history, here the teammate's own (never the website's name).
      if (looked.source === "team") companyHistory.put(looked.entry.company);
      if (current()) setCompanySearch(query.key, null);
      return looked;
    } catch (error) {
      // With no company to show, the failure is the website's (companySearches), with Retry.
      setCompanyPending(`company:${domain}`, null);
      const known = errorState(errorKind(error));
      if (current()) setCompanySearch(query.key, { state: "failed", title: known.title, message: known.advice });
      throw error;
    }
  }
  /**
   * A link's, a panel's or the page's lookup of one company key (company:<website>), unless one is running:
   * lookupWebsite. Nothing found is told apart from a failure. Resolves, never rejects, to the outcome
   * (companySearches') once it ends: none when the company is now in the history.
   */
  function searchCompanyKey(key: string, { private: isPrivate = false }: { private?: boolean } = {}): Promise<CompanySearch | undefined> {
    const running = companySearchRuns.get(key);
    if (running && companySearches.get(key)?.state === "loading") return running;
    const query = parseCompanyQuery(key.replace(/^company:/, ""));
    if (query.error) { setCompanySearch(key, { state: "missing", message: query.error }); return Promise.resolve(companySearches.get(key)); }
    const run = lookupWebsite(query, { private: isPrivate }).catch(() => {}).then(() => companySearches.get(key)); // a failure is kept in companySearches
    companySearchRuns.set(key, run);
    return run;
  }

  /**
   * Asks the Company API for one company's full profile (its page URL from the search): saved in the company
   * history under the profile's own name, industry, size and location (companyWithProfile) and shared unless private. A failure is shown from companyPending; a failed Refresh keeps the profile.
   */
  async function enrichCompany(company: Company, { fresh = false, via = "page", private: isPrivate = false, searchCost }: { fresh?: boolean; via?: LookupVia; private?: boolean; searchCost?: number } = {}): Promise<CompanyEntry> {
    const key = companyEntryKey(company);
    if (!company.pageUrl) throw noCompanyPage();
    setCompanyPending(key, { state: "loading", refresh: fresh });
    try {
      const { profile, creditCost, durationMs } = await lookupCompanyProfile(ctx.host, readKey(storage), company.pageUrl, { backoff: rt.backoff, fresh });
      const keepPrivate = isPrivate || companyHistory.get(key)?.private === true;
      // What the lookup cost: the profile's credits and, for a website, its Company Lookup's.
      const cost = searchCost === undefined ? creditCost : (creditCost ?? 0) + searchCost;
      const entry = companyHistory.putProfile(companyWithProfile(company, profile), profile, Date.now(), { creditCost: cost, durationMs, private: keepPrivate });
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
   * Company API. A kept or shared profile counts only when it is this company's: kept under the same key for another
   * company page, it is passed over. Resolves to { entry, source: "history" | "team" | "api", by? } (by: the
   * teammate's { pubkey, at }). `searchCost`: what finding the company cost, added to a new profile's credits.
   */
  async function lookupCompany(company: Company, { via = "page", private: isPrivate = false, searchCost }: { via?: LookupVia; private?: boolean; searchCost?: number } = {}): Promise<CompanyLookupResult> {
    const key = companyEntryKey(company);
    const own = companyHistory.get(key);
    if (companyEnriched(own) && sameCompanyPage(own.company.pageUrl, company.pageUrl)) return { entry: own, source: "history" };
    const held = teamCompanies.get(key) ?? await sync.findTeamCompany(key);
    if (held && sameCompanyPage(held.company.pageUrl, company.pageUrl)) {
      teamCompanies.set(key, held);
      pendingChanges.notify();
      return { entry: sharedCompanyEntry(key, { ...held.company, pageUrl: company.pageUrl || held.company.pageUrl }, held), source: "team", by: held };
    }
    if (held && teamCompanies.delete(key)) pendingChanges.notify();
    return { entry: await enrichCompany(company.pageUrl ? company : await findCompanyPage(company), { via, private: isPrivate, searchCost }), source: "api" };
  }
  /**
   * The company page URL of a summary saved without one (before 1.17.0): the Company Lookup for its website, kept in
   * the company history; shown as loading its full profile. With none found (or no website), the company joins
   * companyWithoutPage and this throws not-found; a failed lookup is shown from companyPending, with Retry.
   */
  async function findCompanyPage(company: Company): Promise<Company> {
    const key = companyEntryKey(company);
    if (companyWithoutPage.has(key)) throw noCompanyPage();
    setCompanyPending(key, { state: "loading" });
    let pageUrl = "";
    try {
      const query = parseCompanyQuery(companyDomain(company));
      if (!query.error) pageUrl = (await resolveCompanyPage(ctx.host, readKey(storage), query.registrable ?? query.domain)).pageUrl;
    } catch (error) {
      const failure = asEnrichError(error);
      setCompanyPending(key, { state: "error", error: lookupError(failure) });
      throw failure;
    }
    if (!pageUrl) {
      companyWithoutPage.add(key);
      setCompanyPending(key, null);
      throw noCompanyPage();
    }
    companyHistory.setPageUrl(key, pageUrl);
    return { ...company, pageUrl };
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
   * A company link's lookup, start to finish: its website's company unless the company history has it
   * (searchCompanyKey), then the full profile of a summary kept without one (lookupCompany), never shared as private.
   * Resolves to "answered" when there is no full profile to get (nothing found, no company page); a failure throws.
   */
  async function enrichCompanyKey(key: string): Promise<"answered" | undefined> {
    let entry = companyEntryFor(companyHistory.list(), key);
    if (!entry) {
      const found = await searchCompanyKey(key);
      if (found?.state === "failed") throw new EnrichError("service", found.message ?? "The company lookup failed.");
      entry = companyEntryFor(companyHistory.list(), key);
      if (!entry) return "answered";
    }
    if (companyEnriched(entry) || teamCompanies.has(entry.key)) return undefined;
    // A panel opened meanwhile does not ask again.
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

  return { lookupWebsite, searchCompanyKey, enrichCompany, lookupCompany, runFromBracket, enrichCompanyKey, shareCompany };
}
