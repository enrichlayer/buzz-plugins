// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const { API_URL, COMPANY_RESOLVE_URL, COMPANY_URL, COMPANY_OPTIONAL_SECTIONS, TERMS_URL,
  PRIVACY_URL, KEY_STORAGE, HISTORY_STORAGE, HISTORY_EVENT, HISTORY_MAX, HISTORY_MAX_CHARS, MAX_AGE_SECONDS,
  FRESH_MAX_AGE_SECONDS, OPTIONAL_SECTIONS, ALL_SECTIONS, HISTORY_TRIMMED_ACTIVITIES, AGENT_MAX_POSTS,
  AGENT_MAX_SERIES, VIEW_STORAGE, CONFIRM_TIMEOUT_MS, LOOKUP_TIMEOUT_MS, PAGE_ICON, unwrapInput, parseIdentifier,
  MESSAGE_MAX_IDENTIFIERS, messageIdentifiers, NOT_COMPANY_SITES, websiteDomain, registrableDomain, isCompanySite,
  parseCompanyQuery, messageWebsites, ownEmailsFrom, withHandleLabel, PERSON_PANEL_PREFIX, personPanelTarget,
  personKey, webLinkKey, companyKey, ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, TEAM_DEFAULTS_STORAGE,
  TEAM_DEFAULTS_EVENT, readTeamDefaults, readAskAgent, readTeamSharing, followsTeamDefault, readKey, saveKey,
  removeKey, fitHistory, createHistory, EnrichError, creditCostOf, ERROR_STATES, ACCOUNT_PROBLEMS,
  COMPANY_ERROR_STATES, companyErrorState, personRequest, createBackoff, lookupPerson, companyProfileRequest,
  lookupCompanyProfile, companyResolveRequest, resolveCompanyPage, companyAt, companyPageUrl, pickCompany, companyLocation,
  companyNameKey, companyDomain, companyHasDomain, companySize, COMPANY_HISTORY_STORAGE,
  COMPANY_HISTORY_MAX, COMPANY_HISTORY_EVENT, COMPANY_HISTORY_MAX_CHARS, companyEntryKey, companyEnriched,
  fitCompanyHistory, createCompanyHistory, creditText, durationText, formatDate, formatDay, dateRange, locationText,
  profileImage, profileSummary, postsNewestFirst, profileSections, agentProfile, timeAgo, dayOf,
  companyEmployeeCount, seriesPoints, companyProfileSummary, companyProfileSections, agentCompany, TEAM_KIND,
  TEAM_LOOKUP_D, TEAM_INDEX_D, TEAM_D_PREFIX, TEAM_SHARE_REFUSED_STORAGE, isTeamEvent, TEAM_EVENT_MAX_BYTES, teamProfile, lookupEvent, indexEvent, parseLookupEvent,
  teamRows, teamCompanyProfile, companySummaryProfile, companyLookupEvent, parseCompanyLookupEvent, peopleFrom,
  SKIP_SITES_STORAGE, SKIP_SITES_MAX, SKIP_SITE_DEFAULTS, siteMatches, parseSiteInput, readSkipChoice, skipSiteList,
  isSkippedSite, offeredLinkKey, choiceWithSite, choiceWithoutSite, choiceWithSiteOn, ENRICH_CSS, apply, inject,
  VERSION } = plugin;
