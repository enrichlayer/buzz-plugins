import type { Company, CompanyEntry, CompanyProfile, JsonRecord, Listener, LookupFacts, MaybeStorage, StoreEvents } from "./types";
import { COMPANY_PAGE, companyDomain, pickCompany } from "./api";
import { ALL_SECTIONS } from "./constants";
import { companyProfileOf, eventDetailSource, finite, isPlainRecord, isRecord, list, storageEventKey } from "./json";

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
  const listeners = new Set<Listener>();
  let cache: CompanyEntry[] | null = null;
  const source = {};
  const notify = () => { for (const listener of [...listeners]) listener(); };
  const reread = () => { cache = null; notify(); };
  const onHistoryEvent = (event: Event) => { if (eventDetailSource(event) !== source) reread(); };
  const onStorage = (event: Event) => { const key = storageEventKey(event); if (key === COMPANY_HISTORY_STORAGE || key === null) reread(); };
  const listen = typeof events?.addEventListener === "function";
  if (listen) {
    events.addEventListener(COMPANY_HISTORY_EVENT, onHistoryEvent);
    events.addEventListener("storage", onStorage);
  }
  function announce() {
    if (!listen) return;
    try {
      const Custom = events.CustomEvent ?? globalThis.CustomEvent;
      events.dispatchEvent(new Custom(COMPANY_HISTORY_EVENT, { detail: { source } }));
    } catch {}
  }
  /** Stored JSON with what a company entry needs: its key, its time and a company with a name. */
  type StoredEntry = JsonRecord & { key: string; at: number; company: JsonRecord & { name: string } };
  const valid = (entry: unknown): entry is StoredEntry => isRecord(entry) && typeof entry.key === "string" && /^company:./.test(entry.key) && finite(entry.at)
    && isRecord(entry.company) && typeof entry.company.name === "string" && Boolean(entry.company.name);
  const isProfile = isPlainRecord;
  function read() {
    if (cache) return cache;
    let parsed: unknown;
    try { parsed = JSON.parse(storage?.getItem(COMPANY_HISTORY_STORAGE) ?? "[]"); } catch { parsed = []; }
    const seen = new Set<string>();
    cache = list(parsed).filter((entry): entry is StoredEntry => valid(entry) && !seen.has(entry.key) && Boolean(seen.add(entry.key)))
      .map((entry): CompanyEntry => ({ key: entry.key, at: entry.at, company: pickCompany({ ...entry.company, companyName: entry.company.name }),
        ...(finite(entry.durationMs) ? { durationMs: entry.durationMs } : {}),
        // Only the full Company API lookup has ever saved a profile here, so one saved before the marker is full too.
        ...(isProfile(entry.profile) ? { profile: companyProfileOf(entry.profile), sections: ALL_SECTIONS, profileAt: finite(entry.profileAt) ? entry.profileAt : entry.at,
          ...(finite(entry.creditCost) ? { creditCost: entry.creditCost } : {}), ...(finite(entry.profileDurationMs) ? { profileDurationMs: entry.profileDurationMs } : {}),
          ...(entry.private === true ? { private: true } : {}), ...(entry.activitiesTrimmed === true ? { activitiesTrimmed: true } : {}) } : {}),
        ...(entry.profileTrimmed === true && !isProfile(entry.profile) ? { profileTrimmed: true } : {}) }))
      .sort((a, b) => b.at - a.at).slice(0, max);
    return cache;
  }
  function write(entries: readonly CompanyEntry[]) {
    let next = fitCompanyHistory(entries.slice(0, max), maxChars);
    for (;;) {
      try { storage?.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify(next)); break; } catch { if (!next.length) break; next = next.slice(0, -1); }
    }
    cache = next;
    notify();
    announce();
  }
  const profileOf = (entry: CompanyEntry | undefined): ProfileFields => {
    const out: ProfileFields = {};
    const copy = <K extends keyof ProfileFields>(field: K, from: CompanyEntry) => { out[field] = from[field]; };
    for (const field of PROFILE_FIELDS) if (entry?.[field] !== undefined) copy(field, entry);
    return out;
  };
  return {
    list: () => read(),
    get: (key: string) => read().find((entry) => entry.key === key) ?? null,
    /** Adds or refreshes one company and moves it to the top, keeping a full profile already kept for it; returns the entry. */
    put(company: Company, at = Date.now(), { durationMs }: LookupFacts = {}): CompanyEntry {
      const key = companyEntryKey(company);
      const kept = read().find((item) => item.key === key);
      const entry: CompanyEntry = { key, at, company: { ...company, pageUrl: company.pageUrl || kept?.company.pageUrl || "" }, ...(Number.isFinite(durationMs) ? { durationMs } : {}), ...profileOf(kept) };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return read().find((item) => item.key === key) ?? entry;
    },
    /** Saves a company's full profile (the Company API's response) and moves it to the top; returns the entry. */
    putProfile(company: Company, profile: CompanyProfile, at = Date.now(), { creditCost, durationMs, private: isPrivate = false }: LookupFacts = {}): CompanyEntry {
      const key = companyEntryKey(company);
      const kept = read().find((item) => item.key === key);
      const entry: CompanyEntry = { key, at, company, ...(Number.isFinite(kept?.durationMs) ? { durationMs: kept?.durationMs } : {}), profile, sections: ALL_SECTIONS, profileAt: at,
        ...(Number.isFinite(creditCost) ? { creditCost } : {}), ...(Number.isFinite(durationMs) ? { profileDurationMs: durationMs } : {}), ...(isPrivate ? { private: true } : {}) };
      write([entry, ...read().filter((item) => item.key !== key)]);
      return read().find((item) => item.key === key) ?? entry;
    },
    /** Keeps the company page URL found for a summary saved without one, in place; returns the entry or null. */
    setPageUrl(key: string, pageUrl: string): CompanyEntry | null {
      const entries = read();
      const found = entries.find((item) => item.key === key);
      if (!found || !COMPANY_PAGE.test(pageUrl ?? "")) return null;
      const entry = { ...found, company: { ...found.company, pageUrl } };
      write(entries.map((item) => (item.key === key ? entry : item)));
      return entry;
    },
    /** Marks one company profile shared (no longer private), in place; returns the entry or null. */
    share(key: string): CompanyEntry | null {
      const entries = read();
      const found = entries.find((item) => item.key === key);
      if (!found?.profile) return null;
      const { private: _private, ...entry } = found;
      write(entries.map((item) => (item.key === key ? entry : item)));
      return entry;
    },
    clear() {
      try { storage?.removeItem(COMPANY_HISTORY_STORAGE); } catch {}
      cache = [];
      notify();
      announce();
    },
    subscribe(listener: Listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() {
      if (!listen) return;
      events.removeEventListener(COMPANY_HISTORY_EVENT, onHistoryEvent);
      events.removeEventListener("storage", onStorage);
    },
  };
}
