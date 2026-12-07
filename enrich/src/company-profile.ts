import type { Company, CompanyProfile, JsonRecord, ProfileSection, SectionItem, SeriesPoint } from "./types";
import { companyDomain, companySize } from "./api";
import { AGENT_MAX_POSTS, AGENT_MAX_SERIES } from "./constants";
import { parseCompanyQuery } from "./identifiers";
import { isFiniteNumber, isObject, list } from "./standard/json";
import { AGENT_NOISE, agentSafeRecord, arr, capital, count, formatDate, join, locationText, postsNewestFirst, prune, str, truthy, withText, withUrl, words } from "./profile";

// ---------------------------------------------------------------------------------------------------------------
// Company profiles (the Company API's response) to view

/** An https link a company panel may show: never a profile or company page (/in/, /company/, /school/, /showcase/). */
const companyLinkUrl = (url: unknown) => (withUrl(url) && !/^https:\/\/[^/]+\/(?:company|school|showcase)\//i.test(str(url)) ? withUrl(url) : "");
/** The social links a company panel shows, from contactInformation.socialLinks (only these; others are left out). */
export const COMPANY_SOCIAL_LINKS: ReadonlyArray<readonly [string, "twitterUrl" | "facebookUrl" | "crunchbaseUrl"]> = [["X", "twitterUrl"], ["Facebook", "facebookUrl"], ["Crunchbase", "crunchbaseUrl"]];
/** A full profile's companySize, as kept. */
type CompanySize = CompanyProfile["companySize"];
/** The employee count in companySize, read by its key's shape (employeeCount…, not a series), or null. */
export function companyEmployeeCount(size: unknown): number | null {
  if (!isObject(size)) return null;
  const found = Object.entries(size).find((field): field is [string, number] => /^employeeCount/i.test(field[0]) && !/OverTime$/i.test(field[0]) && isFiniteNumber(field[1]));
  return found ? found[1] : null;
}
/** "11–50 employees", "10,001+ employees" from companySize.range; "" when absent. */
function sizeRangeText(size: CompanySize) {
  const [low, high] = arr(size?.range);
  if (!isFiniteNumber(low)) return "";
  return isFiniteNumber(high) ? `${low.toLocaleString("en-US")}–${high.toLocaleString("en-US")} employees` : `${low.toLocaleString("en-US")}+ employees`;
}
/** A dated series ({ date, value }), oldest first, numbers only. */
export function seriesPoints(items: unknown): SeriesPoint[] {
  return list(items).map((x) => { const point: JsonRecord = isObject(x) ? x : {}; return { date: str(point.date), value: typeof point.value === "string" ? Number(point.value) : point.value }; })
    .filter((x): x is SeriesPoint => Boolean(x.date) && isFiniteNumber(x.value)).sort((a, b) => a.date.localeCompare(b.date));
}
const percent = (rate: unknown) => (isFiniteNumber(rate) ? `${rate > 0 ? "+" : ""}${(Math.abs(rate) <= 1 ? rate * 100 : rate).toFixed(1).replace(/\.0$/, "")}%` : "");
const usd = (n: unknown) => (isFiniteNumber(n) ? `$${n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(/\.0$/, "")}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : Math.round(n).toLocaleString("en-US")}` : "");
const money = (n: unknown, currency: unknown) => (!isFiniteNumber(n) ? "" : !str(currency) || /^usd$/i.test(str(currency)) ? usd(n) : `${Math.round(n).toLocaleString("en-US")} ${str(currency)}`);
/** "SERIES_B" → "Series B", "SEED" → "Seed". */
const roundName = (type: unknown) => capital(str(type).replace(/_/g, " ").toLowerCase().replace(/\b([a-z])\b/g, (letter) => letter.toUpperCase()));
/** An industry as a company or a related company lists it. */
type Industry = Readonly<{ value?: unknown; primary?: unknown }>;
const primaryIndustry = (industries: readonly (Industry | null | undefined)[] | null | undefined) => {
  const named = arr(industries).filter(withText("value")); return str((named.find((i) => i.primary === true) ?? named[0])?.value);
};

/**
 * A company's summary once its full profile is known: the profile's name, industry, location, size and logo, the
 * summary's own where the profile has none. Its domains and company page URL stay, so its key does.
 */
export function companyWithProfile(company: Company, profile: CompanyProfile): Company {
  const s = companyProfileSummary(profile, company);
  return { ...company, name: s.name, logoUrl: s.logo, industry: s.industry, location: s.location, employeeCount: companyEmployeeCount(profile.companySize) ?? company.employeeCount };
}
/** What the company panel's header shows for a full profile, the free summary filling any gap. */
export function companyProfileSummary(profile: CompanyProfile | null | undefined, company: Partial<Company> = {}) {
  const p: CompanyProfile = profile ?? {};
  const images = p.profileImageUrl && typeof p.profileImageUrl === "object" ? Object.values(p.profileImageUrl) : [p.profileImageUrl];
  const employees = companyEmployeeCount(p.companySize);
  const website = companyLinkUrl(p.websiteUrl) || companyLinkUrl(p.contactInformation?.socialLinks?.websiteUrl);
  const domain = str(p.domain?.resolved) || str(p.domain?.original) || companyDomain(company);
  return {
    name: str(p.name) || company.name || "Unknown company",
    tagline: str(p.tagline),
    industry: primaryIndustry(p.industries) || company.industry || "",
    location: locationText(p.location) || company.location || "",
    website: website || (domain ? `https://${domain}` : ""),
    domain,
    size: Number.isFinite(employees) ? count(employees, "employee") : sizeRangeText(p.companySize) || companySize(company),
    logo: [...images, company.logoUrl].map(withUrl).find(Boolean) ?? "",
    links: COMPANY_SOCIAL_LINKS.map(([label, key]) => ({ label, url: companyLinkUrl(p.contactInformation?.socialLinks?.[key]) })).filter((link) => link.url),
    updatedAt: str(p.meta?.updatedAt),
  };
}

/**
 * The company panel's sections for a full profile, in reading order, as profileSections' (title, text, items, chips,
 * limit), plus `series` ({ date, value } oldest first, drawn as a line), `collapsed` (items behind Show) and, on an
 * item, `open` (a company key to look up) or `lines` (a repeated Details label's values, in place of subtitle). Empty
 * sections are left out.
 */
export function companyProfileSections(profile: CompanyProfile | null | undefined): ProfileSection[] {
  const p: CompanyProfile = profile ?? {};
  const sections: ProfileSection[] = [];
  const add = (title: string, items: readonly (SectionItem | null)[], options: Pick<ProfileSection, "limit" | "compact" | "collapsed"> = {}) => {
    const kept = items.filter((item): item is SectionItem => Boolean(item?.title)); if (kept.length) sections.push({ title, items: kept, ...options });
  };
  if (str(p.description)) sections.push({ title: "About", text: str(p.description) });

  const details = [
    isFiniteNumber(p.foundedYear) || str(p.foundedYear) ? { title: "Founded", subtitle: String(p.foundedYear).trim() } : null,
    str(p.companyType) ? { title: "Type", subtitle: capital(words([p.companyType]).join("").toLowerCase()) } : null,
    p.stock && str(p.stock.tickerSymbol) ? { title: "Stock", subtitle: join(str(p.stock.exchange) ? `${str(p.stock.exchange)}: ${str(p.stock.tickerSymbol)}` : str(p.stock.tickerSymbol), formatDate(p.stock.ipoDate) ? `IPO ${formatDate(p.stock.ipoDate)}` : "") } : null,
    ...arr(p.naicsCodes).filter(truthy).filter((x) => str(x.code) || str(x.title)).map((x) => ({ title: "NAICS", subtitle: join(str(x.code), str(x.title)) })),
  ].filter(truthy).reduce<SectionItem[]>((grouped, item) => {
    // One label for a field with several values (NAICS codes): its values listed under it, as `lines`.
    const same = grouped.find((other) => other.title === item.title);
    if (!same) return [...grouped, item];
    // Every Details row has a subtitle until it is given lines, so `?? ""` never applies.
    same.lines = [...(same.lines ?? [same.subtitle ?? ""]), item.subtitle];
    delete same.subtitle;
    return grouped;
  }, []);
  const specialties = words(p.specialties);
  if (details.length || specialties.length) sections.push({ title: "Details", ...(details.length ? { items: details } : {}), ...(specialties.length ? { chips: specialties } : {}) });

  const employees = companyEmployeeCount(p.companySize);
  const headcount = seriesPoints(p.companySize?.employeeCountOverTime);
  const growth: NonNullable<CompanyProfile["headcountGrowthMetrics"]> = p.headcountGrowthMetrics ?? {};
  const headline = join(isFiniteNumber(employees) ? count(employees, "employee") : sizeRangeText(p.companySize),
    percent(growth.annualGrowthRate) ? `${percent(growth.annualGrowthRate)} in a year` : "", percent(growth.quarterlyGrowthRate) ? `${percent(growth.quarterlyGrowthRate)} in a quarter` : "",
    capital(str(growth.trend).replace(/_/g, " ").toLowerCase()));
  if (headline || headcount.length > 1) sections.push({ title: "Headcount", ...(headline ? { text: headline } : {}), ...(headcount.length > 1 ? { series: headcount } : {}) });

  add("Offices", arr(p.locations).map((l) => ({ title: locationText(l) || str(l?.line1), subtitle: join(str(l?.line1) && locationText(l) ? str(l?.line1) : "", capital(str(l?.type).replace(/_/g, " ").toLowerCase())) })), { limit: 5 });

  const summary: NonNullable<NonNullable<CompanyProfile["funding"]>["summary"]> = p.funding?.summary ?? {};
  const fundingLine = join(usd(summary.totalFundingAmountUsd) ? `${usd(summary.totalFundingAmountUsd)} raised` : "", count(summary.roundsCount, "round"), count(summary.investorsCount, "investor"),
    str(summary.lastRoundType) ? `last round ${roundName(summary.lastRoundType)}${formatDate(summary.lastRoundDate) ? ` in ${formatDate(summary.lastRoundDate)}` : ""}` : "");
  const rounds = arr(p.funding?.rounds).filter(truthy).map((r) => ({ title: roundName(r.fundingType) || "Round",
    subtitle: join(money(r.moneyRaised, r.currency), count(r.investorsCount, "investor")), meta: formatDate(r.announcedDate),
    extra: arr(r.investors).map((i) => str(i?.name) && `${str(i?.name)}${i?.isLead === true ? " (lead)" : ""}`).filter(Boolean).join(", ") }));
  if (fundingLine || rounds.length) sections.push({ title: "Funding", ...(fundingLine ? { text: fundingLine } : {}), ...(rounds.length ? { items: rounds, limit: 5 } : {}) });

  type Deal = Readonly<{ company?: Readonly<{ name?: unknown }> | null; announcedDate?: unknown; priceUsd?: unknown; price?: unknown; currency?: unknown }>;
  const deal = (d: Deal | null | undefined, verb: string): SectionItem | null => (d && str(d.company?.name) ? { title: str(d.company?.name), subtitle: verb, meta: join(formatDate(d.announcedDate), money(d.priceUsd ?? d.price, isFiniteNumber(d.priceUsd) ? "USD" : d.currency)) } : null);
  add("Acquisitions", [deal(p.acquisitions?.acquiredBy, "Acquired this company"), ...arr(p.acquisitions?.acquired).map((d) => deal(d, "Acquired"))], { limit: 5 });
  add("Exits", arr(p.exits).map((x) => ({ title: str(x?.company?.name) })), { limit: 5 });

  type Related = Readonly<{ name?: unknown; industries?: readonly (Industry | null | undefined)[] | null; industry?: unknown; location?: unknown }>;
  const company = (c: Related | null | undefined, extra = ""): SectionItem => {
    const query = parseCompanyQuery(str(c?.name));
    return { title: str(c?.name), subtitle: join(primaryIndustry(c?.industries) || str(c?.industry), locationText(c?.location)), meta: extra, ...(query.error ? {} : { open: query.key }) };
  };
  add("Similar companies", arr(p.similarCompanies).map((c) => company(c)), { limit: 5, compact: true });
  add("Affiliated companies", arr(p.affiliatedCompanies).map((c) => company(c, capital(str(c?.relationship).replace(/_/g, " ").toLowerCase()))), { limit: 5, compact: true });

  add("Posts", postsNewestFirst(p.activities?.posts).map((x) => ({ title: str(x.title), meta: join(formatDate(x.publishedDate), count(x.likes, "like"), count(x.comments, "comment")) })), { collapsed: true });

  const followers: NonNullable<NonNullable<CompanyProfile["socialPresence"]>["followers"]> = p.socialPresence?.followers ?? {};
  const followerTotal = isFiniteNumber(followers.total) ? followers.total : Object.values(followers).find(isFiniteNumber);
  const followerSeries = seriesPoints(p.socialPresence?.followerCountOverTime);
  if (isFiniteNumber(followerTotal) || followerSeries.length > 1) {
    sections.push({ title: "Followers", ...(isFiniteNumber(followerTotal) ? { text: count(followerTotal, "follower") } : {}), ...(followerSeries.length > 1 ? { series: followerSeries } : {}) });
  }
  return sections;
}

/** A dated series cut to its newest `keep` points. */
const newestPoints = (items: unknown, keep: number) => seriesPoints(items).slice(-keep);
/** The profile's network-named fields (keys such as employeeCountOn…, …Code in companySize) are renamed or dropped. */
function agentCompanySize(size: CompanySize) {
  if (!size || typeof size !== "object") return undefined;
  return { range: size.range, employeeCount: companyEmployeeCount(size) ?? undefined, employeeCountOverTime: newestPoints(size.employeeCountOverTime, AGENT_MAX_SERIES) };
}
/**
 * What the agent gets back for a company profile: compact (no empty fields, images or coordinates, no profile or
 * company page links, only the allowlisted networks), posts cut to the newest AGENT_MAX_POSTS and series to the newest
 * AGENT_MAX_SERIES points, led by the header's name, website, industry, location and size.
 */
export function agentCompany(profile: CompanyProfile | null | undefined, company: Partial<Company> = {}) {
  const s = companyProfileSummary(profile, company);
  const dropPages = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(dropPages);
    if (isObject(value)) return dropPagesIn(value);
    return typeof value === "string" && /^(?:https?:\/\/)?[^/\s]+\/(?:in|company|school|showcase)\//i.test(value.trim()) ? undefined : value;
  };
  const dropPagesIn = (record: JsonRecord): JsonRecord => Object.fromEntries(Object.entries(record).map(([key, child]) => [key, dropPages(child)]));
  const p = dropPagesIn(agentSafeRecord(profile ?? {}));
  const activities = p.activities;
  const posts = postsNewestFirst(isObject(activities) ? activities.posts : undefined);
  if (activities) p.activities = { ...activities, posts: posts.slice(0, AGENT_MAX_POSTS) };
  // p has a companySize only when the profile has one.
  if (p.companySize) p.companySize = agentCompanySize(profile?.companySize);
  if (p.socialPresence) {
    const presence: JsonRecord = isObject(p.socialPresence) ? p.socialPresence : {};
    p.socialPresence = { followers: presence.followers, followerCountOverTime: newestPoints(presence.followerCountOverTime, AGENT_MAX_SERIES) };
  }
  return prune({ name: s.name, website: s.website, industry: s.industry, location: s.location, size: s.size, profile: p,
    postsOmitted: posts.length > AGENT_MAX_POSTS ? posts.length - AGENT_MAX_POSTS : undefined }, AGENT_NOISE);
}
