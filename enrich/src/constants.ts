export const API_URL = "https://api.enrichlayer.com/v3/person";
export const COMPANY_SEARCH_URL = "https://api.enrichlayer.com/v3/company/search";
/** The v2 Company Lookup: the company page URL of the company a website belongs to (2 credits, also when it finds none). */
export const COMPANY_RESOLVE_URL = "https://enrichlayer.com/api/v2/company/resolve";
/** The v3 Company API: a company's full profile from its company page URL (1 credit). */
export const COMPANY_URL = "https://api.enrichlayer.com/v3/company";
/** The v3 Company API's optional sections (all default "exclude"); every company profile asks for each with "include". */
export const COMPANY_OPTIONAL_SECTIONS = ["fundingData", "exitData", "acquisitions", "extra", "activities"];
/** Using a key calls the Enrich Layer API, which these cover; the key card and the Settings menu link to both. */
export const TERMS_URL = "https://enrichlayer.com/terms-of-use";
export const PRIVACY_URL = "https://enrichlayer.com/privacy-policy";
export const SEARCH_PLACEHOLDER = "Email, profile URL, company or website";
export const SEARCH_LABEL = "Work email, profile URL, company name or website";
export const KEY_STORAGE = "enrichlayer.enrich.api-key.v1";
export const HISTORY_STORAGE = "enrichlayer.enrich.history.v1";
/** The window event every write to the history sends, so other copies of the plugin in this window re-read it. */
export const HISTORY_EVENT = "enrichlayer.enrich.history";
/** Most lookups the history keeps; the least recently used go first. */
export const HISTORY_MAX = 200;
/** Most characters the stored history may take (localStorage holds about 5 MB per origin, shared with every plugin). */
export const HISTORY_MAX_CHARS = 600_000;
/**
 * Freshness asked of Enrich Layer: any age, so it answers from its cache instead of trying a live fetch (a live
 * fetch that fails answers 409). The v3 OpenAPI sets no maximum and no "any age" value (integer, minimum 0,
 * default 30 days), so this is 10 years of 365 days, well inside a 32-bit integer.
 */
export const MAX_AGE_SECONDS = 315_360_000;
/** Freshness asked by the panel's Refresh: 0, the OpenAPI's minimum, so Enrich Layer fetches a fresh profile or answers 409. */
export const FRESH_MAX_AGE_SECONDS = 0;
/** The v3 Person API's optional sections (all default "exclude"); every lookup asks for each with "include". */
export const OPTIONAL_SECTIONS = ["socialLink", "phoneNumber", "personalEmail", "workEmail", "careerInsight", "developerProfile", "activities"];
/**
 * Marks a lookup made with every optional section (an entry's and a shared lookup's `sections`). A profile without it
 * was looked up before Enrich asked for them, so reusing it asks Enrich Layer once more (any cached age).
 */
export const ALL_SECTIONS = "all";
/** Posts and articles an older lookup keeps when the history is over HISTORY_MAX_CHARS (see fitHistory). */
export const HISTORY_TRIMMED_ACTIVITIES = 5;
/** Posts the agent tool returns, newest first. */
export const AGENT_MAX_POSTS = 20;
/** Points of a company's headcount or follower series the agent gets (the newest). */
export const AGENT_MAX_SERIES = 12;
/**
 * Whose lookups the page shows, "all" (the default: yours and your team's), "mine" or "team", and the kind filter on
 * top of it (All, the default, People or Companies), remembered on this computer as JSON { view, kind }.
 */
export const VIEW_STORAGE = "enrichlayer.enrich.view.v1";
/** The kind filter: [kind, label], All first (the default). */
export const HISTORY_KINDS = [["all", "All"], ["people", "People"], ["companies", "Companies"]] as const;
/** Whose lookups the page shows: [view, label, tooltip], All first (the default). */
export const WHOSE_VIEWS = [["all", "All", "Your lookups and your team's"], ["mine", "Mine", "Your lookups"], ["team", "Team", "Team lookups"]] as const;
export const REQUEST_TIMEOUT_MS = 30_000;
/** How long the agent's lookup waits for the person to answer "Look up" before it counts as refused. */
export const CONFIRM_TIMEOUT_MS = 120_000;
/** Longest a lookup waits for Buzz's host to answer before it fails ("timeout"), whatever the host does with timeoutMs. */
export const LOOKUP_TIMEOUT_MS = 60_000;
