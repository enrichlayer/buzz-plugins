// ---------------------------------------------------------------------------------------------------------------
// Skip these sites: links to them (and their subdomains) get no [Enrich] and no Enrich profile link-menu item.
// Built-in sites, the organization's (TEAM_DEFAULTS_STORAGE .enrich.skipSites) and the person's own; the person can
// switch any built-in or organization site off. Search, the page and the agent tool are not affected.

import type { MaybeStorage } from "./standard/storage";
import { fieldOf, list } from "./standard/json";
import { readStored, readStoredJson } from "./standard/storage";
import { webLinkKey, websiteDomain } from "./identifiers";
import { TEAM_DEFAULTS_STORAGE, readTeamDefaults, storageOrNone } from "./settings";

/** The person's own choices on this computer: JSON { added: [domain], off: [domain] }. */
export const SKIP_SITES_STORAGE = "enrichlayer.enrich.skip-sites.v1";
/** Most sites a list (the person's own, those switched off, the organization's) keeps. */
export const SKIP_SITES_MAX = 200;
/**
 * Sites skipped unless the person switches them off: Enrich Layer's own site, social and video platforms, link
 * shorteners, and the work tools whose links in chat are documents, issues, files or meetings, not their company.
 */
export const SKIP_SITE_DEFAULTS = [
  "enrichlayer.com", "youtube.com", "youtu.be", "x.com", "twitter.com", "t.co", "facebook.com", "fb.com", "instagram.com", "threads.net", "meta.com",
  "whatsapp.com", "docs.google.com", "drive.google.com", "github.com", "gitlab.com", "slack.com", "notion.so", "notion.site", "figma.com", "linear.app",
  "app.intercom.com", "zoom.us", "loom.com",
] as const;

/** Whether a domain is a site or one of its subdomains (grafana.acme.com is acme.com; notacme.com is not). */
export const siteMatches = (domain: string, site: string) => domain === site || domain.endsWith(`.${site}`);

/** A site as people paste it (a URL, "www.example.com", "Example.com/"): the bare lower-case domain, or why not. */
export function parseSiteInput(input: unknown): { domain: string; error?: undefined } | { error: string; domain?: undefined } {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text) return { error: "Type a site, such as example.com." };
  const domain = websiteDomain(text);
  return domain ? { domain } : { error: `${text.slice(0, 60)} is not a website. Type a domain, such as example.com.` };
}

/** Valid, distinct domains from a stored list, at most SKIP_SITES_MAX. */
export function siteList(value: unknown): string[] {
  const domains: string[] = [];
  for (const item of list(value)) {
    const parsed = parseSiteInput(item);
    if (parsed.domain && !domains.includes(parsed.domain)) domains.push(parsed.domain);
    if (domains.length === SKIP_SITES_MAX) break;
  }
  return domains;
}

/** The person's own choices: sites added, and built-in or organization sites switched off. */
export type SkipChoice = Readonly<{ added: readonly string[]; off: readonly string[] }>;
export function readSkipChoice(storage: MaybeStorage): SkipChoice {
  const stored = readStoredJson(SKIP_SITES_STORAGE, storageOrNone(storage));
  return { added: siteList(fieldOf(stored, "added")), off: siteList(fieldOf(stored, "off")) };
}

/** One site on the list, where it comes from, and whether its links are skipped. */
export type SkipSite = Readonly<{ domain: string; source: "you" | "organization" | "built-in"; on: boolean }>;
let cached: { raw: string; sites: readonly SkipSite[] } | null = null;
/** The whole list, the person's own first, then the organization's, then the built-in sites; each domain once. */
export function skipSiteList(storage: MaybeStorage): readonly SkipSite[] {
  const raw = `${readStored(TEAM_DEFAULTS_STORAGE, storageOrNone(storage))}\n${readStored(SKIP_SITES_STORAGE, storageOrNone(storage))}`;
  if (cached?.raw === raw) return cached.sites;
  const { added, off } = readSkipChoice(storage);
  const sites: SkipSite[] = [];
  const push = (domain: string, source: SkipSite["source"]) => {
    if (!sites.some((site) => site.domain === domain)) sites.push({ domain, source, on: source === "you" || !off.includes(domain) });
  };
  for (const domain of added) push(domain, "you");
  for (const domain of siteList(readTeamDefaults(storage).skipSites)) push(domain, "organization");
  for (const domain of SKIP_SITE_DEFAULTS) push(domain, "built-in");
  cached = { raw, sites };
  return sites;
}
/** Whether links to this domain are skipped. */
export const isSkippedSite = (domain: string | null | undefined, sites: readonly SkipSite[]) =>
  Boolean(domain) && sites.some((site) => site.on && typeof domain === "string" && siteMatches(domain, site.domain));

/**
 * What a web link in a message offers [Enrich] for (webLinkKey's person or company key), or null on a skipped site. A
 * built-in or organization site the person switched off is offered as a company even where webLinkKey sees a platform.
 */
export function offeredLinkKey(url: unknown, sites: readonly SkipSite[]): string | null {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url.trim())) return null;
  const domain = websiteDomain(url);
  if (isSkippedSite(domain, sites)) return null;
  const key = webLinkKey(url);
  if (key || !domain) return key;
  return sites.some((site) => !site.on && siteMatches(domain, site.domain)) ? `company:${domain}` : null;
}

/** The choices after adding a site: added, or switched back on when it is on the list already; else why not. */
export function choiceWithSite(choice: SkipChoice, sites: readonly SkipSite[], input: unknown): { choice: SkipChoice; error?: undefined } | { error: string; choice?: undefined } {
  const parsed = parseSiteInput(input);
  if (parsed.error !== undefined) return { error: parsed.error };
  const { domain } = parsed;
  const listed = sites.find((site) => site.domain === domain);
  if (listed?.on) return { error: `${domain} is already on the list.` };
  if (listed) return { choice: { added: choice.added, off: choice.off.filter((site) => site !== domain) } };
  if (choice.added.length >= SKIP_SITES_MAX) return { error: `The list is full (${SKIP_SITES_MAX} sites). Remove one first.` };
  return { choice: { added: [domain, ...choice.added], off: choice.off } };
}
/** The choices after removing one of the person's own sites. */
export const choiceWithoutSite = (choice: SkipChoice, domain: string): SkipChoice => ({ added: choice.added.filter((site) => site !== domain), off: choice.off });
/** The choices after switching a built-in or organization site on (skipped) or off. */
export function choiceWithSiteOn(choice: SkipChoice, domain: string, on: boolean): SkipChoice {
  const off = choice.off.filter((site) => site !== domain);
  return { added: choice.added, off: on ? off : [...off, domain] };
}
