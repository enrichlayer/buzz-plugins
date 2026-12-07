// ---------------------------------------------------------------------------------------------------------------
// A company's panel: its free summary from the search, then its full profile, with the people you know there.

import type { ReactNode } from "react";
import type { Company, CompanyEntry, CompanyPending, CompanySearch, PersonProfile, ProfileSection, TeamCompanyLookup } from "./types";
import type { CompanyLookups } from "./company-lookups";
import type { Controls } from "./controls";
import type { HostView } from "./host-view";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { companyDomain, companyErrorState, companyHasDomain, companyNameKey, companySize } from "./api";
import { companyEnriched, companyEntryKey } from "./company-history";
import { companyEntryFor, sharedCompanyEntry } from "./company-lookups";
import { companyProfileSections, companyProfileSummary } from "./company-profile";
import { NEW_TAB, TRIMMED_POSTS_NOTE, keyTitle } from "./controls";
import { registrableDomain, websiteDomain } from "./identifiers";
import { isFiniteNumber } from "./standard/json";
import { creditText, durationText, formatDay, join, profileSummary, timeAgo } from "./profile";

/** A company a panel shows before the company history has it: the free search's match, without a profile. */
type FoundCompany = { key: string; company: Company; durationMs: number; searchCreditCost?: number; profile?: undefined; sections?: undefined };
/** Someone in your history or your team's list who works at a company (usePeopleAt). */
type PersonAt = { key: string; name: string; headline: string; avatar: string };
/** One job in a profile's experience. */
type Job = NonNullable<NonNullable<PersonProfile["experience"]>[number]>;
/** A job still held, at a known company. */
type CurrentJob = Job & { company: NonNullable<Job["company"]> };

export function createCompanyDetail(rt: Runtime, view: HostView, sync: TeamSync, companies: CompanyLookups, controls: Controls) {
  const { companyHistory, companyPending, companyUpgradeTried, companyWanted, companyWithoutPage, h, pendingChanges, React, teamCompanies } = rt;
  const { useEffect, useRef, useState } = React;
  const { Avatar, Button, CopyButton, EmptyDetail, EnrichingLoader, RefreshButton, RetryButton, Section, failureNotice, detailHead, privateNotice, sharedNote, staleRefreshNotice } = controls;

  /**
   * One company's summary from the search: logo (initials when it does not load), name, website, industry, size and
   * location, and what the search cost. Never "No more company data": that ends a full profile only.
   */
  function CompanyCard({ company, durationMs, creditCost, onOpenPerson, children = null }: { company: Company; durationMs?: number; creditCost?: number; onOpenPerson?: (key: string) => void; children?: ReactNode }) {
    const domain = companyDomain(company);
    const others = company.domain.alternatives.length ? [...new Set([company.domain.original, ...company.domain.alternatives].filter((item) => item && item !== domain))] : [];
    const people = usePeopleAt(company);
    return h("div", { className: "el-enrich-fade", "data-company": domain || company.name },
      detailHead(company.name, company.logoUrl, [company.industry ? h("p", null, company.industry) : null,
        company.location ? h("p", { "data-company-location": "" }, company.location) : null]),
      h("p", { className: "el-enrich-links" },
        domain ? h("a", { href: `https://${domain}`, ...NEW_TAB }, domain) : null,
        companySize(company) ? h("span", null, companySize(company)) : null,
        isFiniteNumber(creditCost) && creditCost > 0 ? h("span", { "data-credits": "" }, creditText(creditCost)) : h("span", null, "Company search · no credits used"),
        isFiniteNumber(durationMs) ? h("span", { "data-duration": "" }, durationText(durationMs)) : null),
      children,
      h(CompanyCopy, { company }),
      h(CompanyPeople, { company, people, onOpenPerson }),
      others.length ? h(Section, { section: { title: "Other websites", chips: others } }) : null);
  }
  /** Copy website and Copy name. */
  function CompanyCopy({ company }: { company: Company }) {
    const domain = companyDomain(company);
    return h("div", { className: "el-enrich-row-actions", "data-company-copy": "" },
      domain ? h(CopyButton, { text: domain, what: "website" }) : null,
      h(CopyButton, { text: company.name, what: "name" }));
  }
  /** People at <company>: usePeopleAt's, each opening their own lookup. */
  function CompanyPeople({ company, people, onOpenPerson }: { company: Company; people: readonly PersonAt[]; onOpenPerson?: (key: string) => void }) {
    return people.length ? h("section", { className: "el-enrich-section", "data-section": "People", "data-company-people": "" },
      h("h2", null, `People at ${company.name}`),
      h("ul", { className: "el-enrich-people" }, people.map((person) => h("li", { key: person.key },
        h("button", { type: "button", className: "el-enrich-person", "data-person": person.key, title: `Open ${person.name} in Enrich Layer`, onClick: () => onOpenPerson?.(person.key) },
          h(Avatar, { name: person.name, src: person.avatar, size: "sm" }),
          h("span", { className: "el-enrich-person-text" }, h("span", { className: "el-enrich-name" }, person.name),
            person.headline ? h("span", { className: "el-enrich-headline" }, person.headline) : null)))))) : null;
  }
  /**
   * People in the Personal history or the team's list whose current company is this one: by the website of their
   * current job when their profile has it, else by the company's name (legal suffixes ignored). Yours first.
   */
  function usePeopleAt(company: Company): PersonAt[] {
    const entries = rt.useHistory();
    const teamNow = rt.useTeam();
    const nameKey = companyNameKey(company.name);
    const found = new Map<string, PersonAt>();
    for (const entry of entries) {
      if (!entry.profile || found.has(entry.key)) continue;
      const summary = profileSummary(entry.profile, entry);
      const current = (Array.isArray(entry.profile.experience) ? entry.profile.experience : []).filter((item): item is CurrentJob => Boolean(item && !item.endDate && item.company));
      const sites = current.map((item) => websiteDomain(String(item.company.websiteUrl ?? ""))).filter(Boolean);
      const matches = sites.length
        ? sites.some((site) => companyHasDomain(company, site) || companyHasDomain(company, registrableDomain(site)))
        : Boolean(nameKey) && [summary.company, ...summary.currentCompanies].some((name) => companyNameKey(name) === nameKey);
      if (matches) found.set(entry.key, { key: entry.key, name: summary.name, headline: summary.headline, avatar: summary.avatar });
    }
    if (teamNow.state === "ready" && nameKey) {
      for (const row of teamNow.rows) {
        if (found.has(row.key) || companyNameKey(row.company) !== nameKey) continue;
        found.set(row.key, { key: row.key, name: row.name, headline: row.headline, avatar: row.avatar });
      }
    }
    return [...found.values()];
  }
  /**
   * A company's full profile: the header (logo, name, tagline, industry, location, website, size, Refresh), where it
   * came from with its credits and time, then the sections it has (companyProfileSections).
   */
  function CompanyProfileCard({ entry, shared, lookup, apiKey, onRefresh, onOpenCompany, onOpenPerson }: {
    entry: CompanyEntry; shared: TeamCompanyLookup | null; lookup: CompanyPending | undefined; apiKey: string;
    onRefresh: () => void; onOpenCompany: (key: string) => void; onOpenPerson?: (key: string) => void;
  }) {
    const s = companyProfileSummary(entry.profile, entry.company);
    const sections = companyProfileSections(entry.profile);
    const others = [...new Set([entry.company.domain.original, ...entry.company.domain.alternatives].filter((item) => item && item !== s.domain))];
    const people = usePeopleAt(entry.company);
    // People at the company come after the companies around it, before its posts and followers.
    const split = sections.findIndex((section) => section.title === "Posts" || section.title === "Followers");
    const before = split < 0 ? sections : sections.slice(0, split);
    const after = split < 0 ? [] : sections.slice(split);
    const section = (item: ProfileSection) => h(Section, { key: item.title, section: item, onOpen: onOpenCompany, note: item.title === "Posts" ? trimmedNote : "" });
    const trimmedNote = entry.activitiesTrimmed && !shared ? TRIMMED_POSTS_NOTE : "";
    return h("div", { className: "el-enrich-fade", "data-company": s.domain || s.name, "data-company-profile": "" },
      detailHead(s.name, s.logo, [s.tagline ? h("p", { "data-tagline": "" }, s.tagline) : null,
        s.industry || s.location ? h("p", null, join(s.industry, s.location)) : null],
      h(RefreshButton, { apiKey, disabled: !apiKey || lookup?.state === "loading" || !entry.company.pageUrl, title: "Ask Enrich Layer for a fresh profile of this company", onRefresh })),
      h("p", { className: "el-enrich-links" },
        s.website ? h("a", { href: s.website, ...NEW_TAB, "data-website": "" }, s.website.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, "")) : null,
        s.size ? h("span", { "data-size": "" }, s.size) : null,
        s.links.map((link) => h("a", { key: link.label, href: link.url, ...NEW_TAB }, link.label)),
        h("span", { "data-source": shared ? "team" : "history" }, shared ? sync.sourceNote({ source: "team", by: shared }) : `Enriched ${timeAgo(entry.profileAt ?? entry.at)}`),
        !shared && isFiniteNumber(entry.creditCost) ? h("span", { "data-credits": "" }, creditText(entry.creditCost + (entry.searchCreditCost ?? 0))) : null,
        isFiniteNumber(entry.profileDurationMs) ? h("span", { "data-duration": "" }, durationText(entry.profileDurationMs)) : null,
        lookup?.state === "loading" ? h("span", { role: "status" }, "Refreshing…") : null),
      shared ? sharedNote("The company's emails, phone numbers and posts are only on the original lookup; Refresh to fetch them.") : null,
      entry.private && !shared ? privateNotice(() => { companies.shareCompany(entry.key); }) : null,
      h(CompanyCopy, { company: entry.company }),
      before.map(section),
      h(CompanyPeople, { company: entry.company, people, onOpenPerson }),
      after.map(section),
      others.length ? h(Section, { section: { title: "Other websites", chips: others } }) : null,
      !sections.length && !people.length && !others.length ? h(EmptyDetail, { text: "No more company data" }) : null,
      formatDay(s.updatedAt) ? h("p", { className: "el-enrich-note el-enrich-footer", "data-updated": "" }, `Data from ${formatDay(s.updatedAt)}`) : null);
  }
  /**
   * A company in a panel: from the company history, else searched for each time the panel opens (a website: the
   * Company Lookup for its root domain, 2 credits; its company is kept in the company history). Nothing found and a
   * failed search are told apart: a failure says why and offers Retry, never "No company found". A name's search uses
   * no credits.
   * A summary without the full profile (companyEnriched) then gets it, once a session unless opened to be enriched
   * (companyWanted) (lookupCompany: the history, the team's, else the Company API; a summary saved without its company
   * page URL searches for it again first), the summary shown meanwhile with Enriching under it; then the profile,
   * with Refresh. A failure says why with Retry and keeps the free summary, as does a company without a company page.
   */
  function CompanyDetail({ entryKey, onOpenPerson, onOpenCompany }: { entryKey: string; onOpenPerson?: (key: string) => void; onOpenCompany?: (key: string) => void }) {
    const companyEntries = rt.useCompanies();
    rt.usePending();
    const apiKey = rt.useKey();
    const stored = companyEntryFor(companyEntries, entryKey);
    const search = rt.useCompanySearch(entryKey);
    // Searched each time the panel opens (or Retry, or a key added) unless the history has it; until then an earlier
    // outcome is not shown. A company removed from the history while shown stays shown and is not searched again.
    const [searched, setSearched] = useState(Boolean(stored));
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (companyEntryFor(companyHistory.list(), entryKey)) return;
      companies.searchCompanyKey(entryKey);
      setSearched(true);
    }, [entryKey, attempt, apiKey]);
    const state: CompanySearch = (searched && search) || { state: "loading" };
    // The company found is shown even when the history keeps it under another of its domains (or the key is a name).
    const shownBefore = useRef<CompanyEntry | FoundCompany | null>(null);
    const entry: CompanyEntry | FoundCompany | undefined = stored ?? (state.company ? { key: companyEntryKey(state.company), company: state.company, durationMs: state.durationMs,
      ...(state.creditCost !== undefined ? { searchCreditCost: state.creditCost } : {}) } : shownBefore.current ?? undefined);
    shownBefore.current = entry ?? null;
    const profileKey = entry?.key ?? entryKey;
    const enriched = companyEnriched(entry);
    const shared = entry && !enriched ? teamCompanies.get(profileKey) ?? null : null;
    const profileEntry: CompanyEntry | null = enriched ? entry : shared && entry ? sharedCompanyEntry(profileKey, entry.company, shared) : null;
    const lookup = companyPending.get(profileKey);
    const wanted = companyWanted.get(entryKey) ?? companyWanted.get(profileKey);
    const enrichNow = (options: { private?: boolean } = {}) => {
      companyWanted.delete(entryKey);
      companyWanted.delete(profileKey);
      pendingChanges.notify();
      // Only offered (Retry, Enrich, the effect below) while a company is shown.
      if (entry) companies.lookupCompany(entry.company, options).catch(() => {}); // the panel shows a failure from companyPending
    };
    // A summary only: the full profile once the company is found (the history's or the team's first), once a session
    // unless opened to be enriched.
    const noPage = !!entry && !entry.company.pageUrl && companyWithoutPage.has(profileKey);
    useEffect(() => {
      if (!entry || profileEntry || !apiKey || lookup?.state === "loading") return;
      if (!wanted && companyUpgradeTried.has(profileKey)) return;
      companyUpgradeTried.add(profileKey);
      enrichNow({ private: wanted ? wanted.private === true : rt.privateMode });
    }, [profileKey, Boolean(entry), Boolean(profileEntry), Boolean(wanted), apiKey]);
    // Only offered (Refresh) with a full profile shown.
    const refresh = () => { if (entry) companies.enrichCompany(entry.company, { fresh: true }).catch(() => {}); };
    const openCompany = onOpenCompany ?? ((key: string) => view.openPerson(key));
    const openSimilar = (key: string) => { companyWanted.set(key, { private: false }); pendingChanges.notify(); openCompany(key); };
    const domain = entryKey.replace(/^company:/, "");
    const failure = lookup?.state === "error" ? lookup.error : null;
    const staleRefresh = profileEntry && failure && lookup?.refresh && failure.kind === "stale";
    const notice = staleRefresh ? staleRefreshNotice()
      : failure ? failureNotice(failure, companyErrorState(failure.kind), { "data-company-profile-error": "" },
        profileEntry ? null : h("div", { className: "el-enrich-row-actions" }, h(RetryButton, { what: entry?.company.name ?? domain, apiKey, onRetry: () => enrichNow() }))) : null;
    // Before a full profile: Enriching under the summary while it is (or is about to be) asked for, else Enrich
    // (1 credit), or why there is none.
    const fetching = lookup?.state === "loading" || (apiKey && (wanted || (!failure && !noPage && !companyUpgradeTried.has(profileKey))));
    const offer = entry && !profileEntry ? fetching
      ? h(EnrichingLoader, { label: entry.company.name, inline: true, hook: { "data-company-enriching": "" } })
      : noPage ? h("p", { className: "el-enrich-note", "data-no-company-page": "" }, "Enrich Layer has no company page for this company, so only this free summary is available.")
        : failure ? null
          : h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-enrich-company": "" }, disabled: !apiKey, label: `Enrich ${entry.company.name}`,
            title: keyTitle(apiKey, "Get the full company profile from Enrich Layer", "enrich"), onClick: () => enrichNow({ private: rt.privateMode }) }, "Enrich")) : null;
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": (!entry && state.state === "loading") || lookup?.state === "loading" ? "true" : undefined },
      entry ? notice : null,
      profileEntry ? h(CompanyProfileCard, { entry: profileEntry, shared, lookup, apiKey, onRefresh: refresh, onOpenCompany: openSimilar, onOpenPerson })
        : entry ? h(CompanyCard, { company: entry.company, durationMs: entry.durationMs, creditCost: entry.searchCreditCost, onOpenPerson }, offer)
        : state.state === "missing" ? h("div", { className: "el-enrich-state", role: "status" }, h("strong", null, "No company found"), h("p", null, state.message))
        : state.state === "failed" ? h("div", { className: "el-enrich-state", role: "alert", "data-company-error": "" }, h("strong", null, state.title), h("p", null, state.message),
          h("div", null, h(RetryButton, { what: domain, apiKey, title: "Search Enrich Layer again", onRetry: () => setAttempt((count) => count + 1) })))
        : h(EnrichingLoader, { label: domain }));
  }

  return { CompanyDetail };
}
