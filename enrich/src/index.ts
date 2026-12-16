// Enrich Layer for Buzz (plugin API v1): this TypeScript source is built into plugin.js, the one file Buzz loads.
//
// Looks up a person with the Enrich Layer v3 Person API (GET https://api.enrichlayer.com/v3/person), and a company
// by its website only: the website's root domain with the v2 Company Lookup (GET
// https://enrichlayer.com/api/v2/company/resolve), then that company's full profile with the v3 Company API (GET
// https://api.enrichlayer.com/v3/company), using the person's own API key, from the Enrich Layer page, the button under a message, or the enrich_contact and enrich_company
// agent tools.
// Requests go through Buzz's host (ctx.host.request, the origin declared in manifest.json), so the WebView's CORS
// rules do not apply. The key, the settings and the Personal history stay in this computer's Buzz WebView
// localStorage. Every lookup asks for every optional section (contact details, career insight, developer profile,
// recent posts).
//
// Two settings, both off for a new install's riskier side:
// - "Ask before my agent looks someone up" (on by default): the agent tool asks the person with a Buzz notice before
//   it spends credits; a profile already in the history is returned without asking.
// - "Share lookups with my community" (on by default): when on, each lookup is also published to the Buzz
//   community's relay (see "Team lookups"), so a teammate's search reuses it instead of asking Enrich Layer again.
//   Contact details and posts are never published. When off, nothing is published and the Team view says so.
//
// Page and panel follow Buzz's own look (block/buzz-app v1.0.12-preview.4): full width, one toolbar row (Buzz's
// search-field.css pill, Look up, a Settings menu), a quiet caption, then full-width history rows with columns; the
// detail opens in Buzz's panel workspace (ctx.panels.ui.Workspace with useSplit). Buttons, fields, switches, dialogs
// and the Settings menu are Buzz's own ui controls when the host has them (ctx.reflect.get("ui")). The stylesheet uses
// only Buzz's core tokens (design-rules.test.mjs), every rule under the plugin's root.

export { API_URL, COMPANY_RESOLVE_URL, COMPANY_URL, COMPANY_OPTIONAL_SECTIONS, TERMS_URL, PRIVACY_URL, KEY_STORAGE, HISTORY_STORAGE, HISTORY_EVENT, HISTORY_MAX, HISTORY_MAX_CHARS, MAX_AGE_SECONDS, FRESH_MAX_AGE_SECONDS, OPTIONAL_SECTIONS, ALL_SECTIONS, HISTORY_TRIMMED_ACTIVITIES, AGENT_MAX_POSTS, AGENT_MAX_SERIES, VIEW_STORAGE, CONFIRM_TIMEOUT_MS, LOOKUP_TIMEOUT_MS } from "./constants";
export { PAGE_ICON } from "./icons";
export { unwrapInput, parseIdentifier, MESSAGE_MAX_IDENTIFIERS, messageIdentifiers, NOT_COMPANY_SITES, websiteDomain, registrableDomain, isCompanySite, parseCompanyQuery, messageWebsites, ownEmailsFrom, withHandleLabel, PERSON_PANEL_PREFIX, personPanelTarget, personKey, webLinkKey, companyKey } from "./identifiers";
export { ASK_AGENT_STORAGE, TEAM_SHARING_STORAGE, TEAM_DEFAULTS_STORAGE, TEAM_DEFAULTS_EVENT, readTeamDefaults, readAskAgent, readTeamSharing, followsTeamDefault, readKey, saveKey, removeKey } from "./settings";
export { fitHistory, createHistory } from "./history";
export { EnrichError, creditCostOf, ERROR_STATES, ACCOUNT_PROBLEMS, COMPANY_ERROR_STATES, companyErrorState, personRequest, createBackoff, lookupPerson, companyProfileRequest, lookupCompanyProfile, companyResolveRequest, resolveCompanyPage, companyAt, companyPageUrl, pickCompany, companyLocation, companyNameKey, companyDomain, companyHasDomain, companySize } from "./api";
export { COMPANY_HISTORY_STORAGE, COMPANY_HISTORY_MAX, COMPANY_HISTORY_EVENT, COMPANY_HISTORY_MAX_CHARS, companyEntryKey, companyEnriched, fitCompanyHistory, createCompanyHistory } from "./company-history";
export { creditText, durationText, formatDate, formatDay, dateRange, locationText, profileImage, profileSummary, postsNewestFirst, profileSections, agentProfile, timeAgo, dayOf } from "./profile";
export { companyEmployeeCount, seriesPoints, companyProfileSummary, companyProfileSections, agentCompany } from "./company-profile";
export { TEAM_KIND, TEAM_LOOKUP_D, TEAM_INDEX_D, TEAM_D_PREFIX, TEAM_EVENT_MAX_BYTES, isTeamEvent, teamProfile, lookupEvent, indexEvent, parseLookupEvent, teamRows, teamCompanyProfile, companySummaryProfile, companyLookupEvent, parseCompanyLookupEvent, peopleFrom } from "./team";
export { SKIP_SITES_STORAGE, SKIP_SITES_MAX, SKIP_SITE_DEFAULTS, siteMatches, parseSiteInput, readSkipChoice, skipSiteList, isSkippedSite, offeredLinkKey, choiceWithSite, choiceWithoutSite, choiceWithSiteOn } from "./skip-sites";
export { ENRICH_CSS } from "./styles";
export { TEAM_SHARE_REFUSED_STORAGE } from "./team-sync";
export { apply } from "./apply";

export const inject = ["react", "pages", "panels", "host", "relay", "agents", "conversation", "navigation"];
