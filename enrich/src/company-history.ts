import type { Company, CompanyEntry, CompanyProfile, JsonRecord, LookupFacts, StoreEvents } from "./types";
import type { MaybeStorage } from "./standard/storage";
import { COMPANY_PAGE, companyDomain, pickCompany } from "./api";
import { ALL_SECTIONS } from "./constants";
import { companyProfileOf } from "./json";
import { isFiniteNumber, isObject, isPlainObject } from "./standard/json";
import { createStoredList } from "./stored-list";

/** The company history's localStorage key: companies opened, newest first, with their full profiles once enriched. */
export const COMPANY_HISTORY_STORAGE = "enrichlayer.enrich.company-history.v1";
/** Most companies the company history keeps. */
export const COMPANY_HISTORY_MAX = 200;
/** Announced on window when the company history changes, so every Enrich Layer instance in this document re-reads it. */
export const COMPANY_HISTORY_EVENT = "enrichlayer.enrich.company-history";
/** Most characters the stored company history may take (beside the person history's HISTORY_MAX_CHARS). */
export const COMPANY_HISTORY_MAX_CHARS = 600_000;
/** The key a company is kept under: company:<its domain>, or company:<its name> without one. */
export const companyEntryKey = (company: Pick<Company, "domain" | "name">) => `company:${companyDomain(company) || company.name.toLowerCase()}`;

/** Whether two company page URLs are one page (case and a trailing slash aside). */
const samePage = (a: string, b: string) => a.toLowerCase().replace(/\/$/, "") === b.toLowerCase().replace(/\/$/, "");

const PROFILE_FIELDS = ["profile", "sections", "profileAt", "creditCost", "profileDurationMs", "private", "activitiesTrimmed"] as const satisfies readonly (keyof CompanyEntry)[];
/** The fields a company entry keeps about its full profile. */
type ProfileFields = Pick<CompanyEntry, (typeof PROFILE_FIELDS)[number]>;
/**
 * Whether a company entry holds the full Company API profile (marked sections: ALL_SECTIONS, as a person's lookup).
 * An entry with only the free search summary (any saved before 1.17.0, or from a search alone) is not enriched.
 */
export const companyEnriched = <E extends Pick<CompanyEntry, "profile" | "sections">>(entry: E | null | undefined): entry is E & { profile: CompanyProfile } =>
  Boolean(entry?.profile) && entry?.sections === ALL_SECTIONS;
/** An entry without its full profile (the free summary stays), marked profileTrimmed. */
function withoutProfile(entry: CompanyEntry): CompanyEntry {
  const out: CompanyEntry = { ...entry, profileTrimmed: true };
  for (const field of PROFILE_FIELDS) delete out[field];
  return out;
}

/**
 * The company entries that fit in maxChars of JSON. Over the cap, oldest first, older entries give up their posts
 * (activitiesTrimmed), then their full profiles (the free summary stays; profileTrimmed); then the oldest entries are
 * dropped. The newest keeps its profile unless it alone is over the cap.
 */
export function fitCompanyHistory(entries: readonly CompanyEntry[], maxChars: number): CompanyEntry[] {
  const next = entries.slice();
  const sizes = next.map((entry) => JSON.stringify(entry).length);
  const total = () => sizes.reduce((sum, size) => sum + size, 0) + Math.max(0, next.length - 1) + 2;
  const shrink = (from: number, to: number) => {
    for (const step of [(entry: CompanyEntry): CompanyEntry | null => (entry.profile?.activities ? { ...entry, profile: { ...entry.profile, activities: undefined }, activitiesTrimmed: true } : null),
      (entry: CompanyEntry) => (entry.profile ? withoutProfile(entry) : null)]) {
      for (let i = from; i >= to && total() > maxChars; i -= 1) {
        const smaller = step(next[i]);
        if (!smaller) continue;
        next[i] = smaller;
        sizes[i] = JSON.stringify(smaller).length;
      }
    }
  };
  shrink(next.length - 1, 1);
  while (next.length > 1 && total() > maxChars) { next.pop(); sizes.pop(); }
  if (next.length) shrink(0, 0);
  return total() > maxChars ? [] : next;
}

/**
 * Companies opened on this computer, newest first, deduped by key: { key, at, company, durationMs?, profile?, sections?,
 * profileAt?, creditCost?, profileDurationMs?, private?, activitiesTrimmed?, profileTrimmed? }. company is pickCompany's
 * and durationMs how long the search that found it took; profile is the Company API's full response, marked sections:
 * ALL_SECTIONS (companyEnriched; enriched at profileAt,
 * creditCost and profileDurationMs as reported), private keeps it off the team. Storage errors and corrupt data never
 * throw; over COMPANY_HISTORY_MAX_CHARS older profiles give way (fitCompanyHistory).
 */
export function createCompanyHistory(storage: MaybeStorage, { max = COMPANY_HISTORY_MAX, maxChars = COMPANY_HISTORY_MAX_CHARS, events }: { max?: number; maxChars?: number; events?: StoreEvents } = {}) {
  /** Stored JSON with what a company entry needs: its key, its time and a company with a name. */
  type StoredEntry = JsonRecord & { key: string; at: number; company: JsonRecord & { name: string } };
  const valid = (entry: unknown): entry is StoredEntry => isObject(entry) && typeof entry.key === "string" && /^company:./.test(entry.key) && isFiniteNumber(entry.at)
    && isObject(entry.company) && typeof entry.company.name === "string" && Boolean(entry.company.name);
  const isProfile = isPlainObject;
  const store = createStoredList(storage, { storageKey: COMPANY_HISTORY_STORAGE, eventName: COMPANY_HISTORY_EVENT, events, max, valid,
    toEntry: (entry: StoredEntry): CompanyEntry => ({ key: entry.key, at: entry.at, company: pickCompany({ ...entry.company, companyName: entry.company.name }),
      ...(isFiniteNumber(entry.durationMs) ? { durationMs: entry.durationMs } : {}),
      ...(isFiniteNumber(entry.searchCreditCost) ? { searchCreditCost: entry.searchCreditCost } : {}),
      // Only the full Company API lookup has ever saved a profile here, so one saved before the marker is full too.
      ...(isProfile(entry.profile) ? { profile: companyProfileOf(entry.profile), sections: ALL_SECTIONS, profileAt: isFiniteNumber(entry.profileAt) ? entry.profileAt : entry.at,
        ...(isFiniteNumber(entry.creditCost) ? { creditCost: entry.creditCost } : {}), ...(isFiniteNumber(entry.profileDurationMs) ? { profileDurationMs: entry.profileDurationMs } : {}),
        ...(entry.private === true ? { private: true } : {}), ...(entry.activitiesTrimmed === true ? { activitiesTrimmed: true } : {}) } : {}),
      ...(entry.profileTrimmed === true && !isProfile(entry.profile) ? { profileTrimmed: true } : {}) }),
    fit: (entries: readonly CompanyEntry[]) => fitCompanyHistory(entries, maxChars) });
  const read = store.list;
  const profileOf = (entry: CompanyEntry | undefined): ProfileFields => {
    const out: ProfileFields = {};
    const copy = <K extends keyof ProfileFields>(field: K, from: CompanyEntry) => { out[field] = from[field]; };
    for (const field of PROFILE_FIELDS) if (entry?.[field] !== undefined) copy(field, entry);
    return out;
  };
  return {
    list: store.list,
    get: store.get,
    /**
     * Adds or refreshes one company and moves it to the top; returns the entry. A full profile already kept under its
     * key stays, with that profile's summary, unless it is another company's (a different company page): then the
     * company found now replaces it. creditCost is what the search that found it cost.
     */
    put(company: Company, at = Date.now(), { durationMs, creditCost }: LookupFacts = {}): CompanyEntry {
      const key = companyEntryKey(company);
      const found = read().find((item) => item.key === key);
      const kept = found && company.pageUrl && found.company.pageUrl && !samePage(company.pageUrl, found.company.pageUrl) ? undefined : found;
      const summary = kept?.profile ? kept.company : company;
      const entry: CompanyEntry = { key, at, company: { ...summary, pageUrl: summary.pageUrl || company.pageUrl || kept?.company.pageUrl || "" }, ...(Number.isFinite(durationMs) ? { durationMs } : {}),
        ...(Number.isFinite(creditCost) ? { searchCreditCost: creditCost } : {}), ...profileOf(kept) };
      store.putFirst(entry);
      return read().find((item) => item.key === key) ?? entry;
    },
    /** Saves a company's full profile (the Company API's response) and moves it to the top; returns the entry. */
    putProfile(company: Company, profile: CompanyProfile, at = Date.now(), { creditCost, durationMs, private: isPrivate = false }: LookupFacts = {}): CompanyEntry {
      const key = companyEntryKey(company);
      const kept = read().find((item) => item.key === key);
      const entry: CompanyEntry = { key, at, company, ...(Number.isFinite(kept?.durationMs) ? { durationMs: kept?.durationMs } : {}),
        ...(Number.isFinite(kept?.searchCreditCost) ? { searchCreditCost: kept?.searchCreditCost } : {}), profile, sections: ALL_SECTIONS, profileAt: at,
        ...(Number.isFinite(creditCost) ? { creditCost } : {}), ...(Number.isFinite(durationMs) ? { profileDurationMs: durationMs } : {}), ...(isPrivate ? { private: true } : {}) };
      store.putFirst(entry);
      return read().find((item) => item.key === key) ?? entry;
    },
    /** Keeps the company page URL found for a summary saved without one, in place; returns the entry or null. */
    setPageUrl(key: string, pageUrl: string): CompanyEntry | null {
      return store.update(key, (found) => (COMPANY_PAGE.test(pageUrl ?? "") ? { ...found, company: { ...found.company, pageUrl } } : null));
    },
    /** Marks one company profile shared (no longer private), in place; returns the entry or null. */
    share(key: string): CompanyEntry | null {
      return store.update(key, (found) => {
        if (!found.profile) return null;
        const { private: _private, ...entry } = found;
        return entry;
      });
    },
    clear: store.clear,
    subscribe: store.subscribe,
    dispose: store.dispose,
  };
}
