import type { ApiRecord } from "./types";
import { companyDomain, companySize } from "./api";
import { AGENT_MAX_POSTS, AGENT_MAX_SERIES } from "./constants";
import { parseCompanyQuery } from "./identifiers";
import { AGENT_NOISE, agentProfile, agentSafe, arr, capital, count, formatDate, join, locationText, postsNewestFirst, prune, str, withUrl, words } from "./profile";

// ---------------------------------------------------------------------------------------------------------------
// Company profiles (the Company API's response) to view

/** An https link a company panel may show: never a profile or company page (/in/, /company/, /school/, /showcase/). */
const companyLinkUrl = (url) => (withUrl(url) && !/^https:\/\/[^/]+\/(?:company|school|showcase)\//i.test(str(url)) ? withUrl(url) : "");
/** The social links a company panel shows, from contactInformation.socialLinks (only these; others are left out). */
export const COMPANY_SOCIAL_LINKS = [["X", "twitterUrl"], ["Facebook", "facebookUrl"], ["Crunchbase", "crunchbaseUrl"]];
/** The employee count in companySize, read by its key's shape (employeeCount…, not a series), or null. */
export function companyEmployeeCount(size) {
  if (!size || typeof size !== "object") return null;
  const found = Object.entries(size).find(([key, value]) => /^employeeCount/i.test(key) && !/OverTime$/i.test(key) && Number.isFinite(value));
  return found ? found[1] : null;
}
/** "11–50 employees", "10,001+ employees" from companySize.range; "" when absent. */
function sizeRangeText(size) {
  const [low, high] = arr(size?.range);
  if (!Number.isFinite(low)) return "";
  return Number.isFinite(high) ? `${low.toLocaleString("en-US")}–${high.toLocaleString("en-US")} employees` : `${low.toLocaleString("en-US")}+ employees`;
}
/** A dated series ({ date, value }), oldest first, numbers only. */
export function seriesPoints(list) {
  return arr(list).map((x) => ({ date: str(x?.date), value: typeof x?.value === "string" ? Number(x.value) : x?.value }))
    .filter((x) => x.date && Number.isFinite(x.value)).sort((a, b) => a.date.localeCompare(b.date));
}
const percent = (rate) => (Number.isFinite(rate) ? `${rate > 0 ? "+" : ""}${(Math.abs(rate) <= 1 ? rate * 100 : rate).toFixed(1).replace(/\.0$/, "")}%` : "");
const usd = (n) => (Number.isFinite(n) ? `$${n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(/\.0$/, "")}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : Math.round(n).toLocaleString("en-US")}` : "");
const money = (n, currency) => (!Number.isFinite(n) ? "" : !str(currency) || /^usd$/i.test(str(currency)) ? usd(n) : `${Math.round(n).toLocaleString("en-US")} ${str(currency)}`);
/** "SERIES_B" → "Series B", "SEED" → "Seed". */
const roundName = (type) => capital(str(type).replace(/_/g, " ").toLowerCase().replace(/\b([a-z])\b/g, (letter) => letter.toUpperCase()));
const primaryIndustry = (industries) => { const list = arr(industries).filter((i) => str(i?.value)); return str((list.find((i) => i.primary === true) ?? list[0])?.value); };

/** What the company panel's header shows for a full profile, the free summary filling any gap. */
export function companyProfileSummary(profile, company: ApiRecord = {}) {
  const p: ApiRecord = profile ?? {};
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
export function companyProfileSections(profile) {
  const p: ApiRecord = profile ?? {};
  const sections: ApiRecord[] = [];
  const add = (title, items, options = {}) => { const kept = items.filter((item) => item?.title); if (kept.length) sections.push({ title, items: kept, ...options }); };
  if (str(p.description)) sections.push({ title: "About", text: str(p.description) });

  const details = [
    Number.isFinite(p.foundedYear) || str(p.foundedYear) ? { title: "Founded", subtitle: String(p.foundedYear).trim() } : null,
    str(p.companyType) ? { title: "Type", subtitle: capital(words([p.companyType]).join("").toLowerCase()) } : null,
    str(p.stock?.tickerSymbol) ? { title: "Stock", subtitle: join(str(p.stock.exchange) ? `${str(p.stock.exchange)}: ${str(p.stock.tickerSymbol)}` : str(p.stock.tickerSymbol), formatDate(p.stock.ipoDate) ? `IPO ${formatDate(p.stock.ipoDate)}` : "") } : null,
    ...arr(p.naicsCodes).filter((x) => str(x?.code) || str(x?.title)).map((x) => ({ title: "NAICS", subtitle: join(str(x.code), str(x.title)) })),
  ].filter(Boolean).reduce((grouped, item) => {
    // One label for a field with several values (NAICS codes): its values listed under it, as `lines`.
    const same = grouped.find((other) => other.title === item.title);
    if (!same) return [...grouped, item];
    same.lines = [...(same.lines ?? [same.subtitle]), item.subtitle];
    delete same.subtitle;
    return grouped;
  }, []);
  const specialties = words(p.specialties);
  if (details.length || specialties.length) sections.push({ title: "Details", ...(details.length ? { items: details } : {}), ...(specialties.length ? { chips: specialties } : {}) });

  const employees = companyEmployeeCount(p.companySize);
  const headcount = seriesPoints(p.companySize?.employeeCountOverTime);
  const growth = p.headcountGrowthMetrics ?? {};
  const headline = join(Number.isFinite(employees) ? count(employees, "employee") : sizeRangeText(p.companySize),
    percent(growth.annualGrowthRate) ? `${percent(growth.annualGrowthRate)} in a year` : "", percent(growth.quarterlyGrowthRate) ? `${percent(growth.quarterlyGrowthRate)} in a quarter` : "",
    capital(str(growth.trend).replace(/_/g, " ").toLowerCase()));
  if (headline || headcount.length > 1) sections.push({ title: "Headcount", ...(headline ? { text: headline } : {}), ...(headcount.length > 1 ? { series: headcount } : {}) });

  add("Offices", arr(p.locations).map((l) => ({ title: locationText(l) || str(l?.line1), subtitle: join(str(l?.line1) && locationText(l) ? str(l.line1) : "", capital(str(l?.type).replace(/_/g, " ").toLowerCase())) })), { limit: 5 });

  const summary = p.funding?.summary ?? {};
  const fundingLine = join(usd(summary.totalFundingAmountUsd) ? `${usd(summary.totalFundingAmountUsd)} raised` : "", count(summary.roundsCount, "round"), count(summary.numberOfInvestors, "investor"),
    str(summary.lastRoundType) ? `last round ${roundName(summary.lastRoundType)}${formatDate(summary.lastRoundDate) ? ` in ${formatDate(summary.lastRoundDate)}` : ""}` : "");
  const rounds = arr(p.funding?.rounds).filter(Boolean).map((r) => ({ title: roundName(r.fundingType) || "Round",
    subtitle: join(money(r.moneyRaised, r.currency), count(r.numberOfInvestors, "investor")), meta: formatDate(r.announcedDate),
    extra: arr(r.investors).map((i) => str(i?.name) && `${str(i.name)}${i.isLead === true ? " (lead)" : ""}`).filter(Boolean).join(", ") }));
  if (fundingLine || rounds.length) sections.push({ title: "Funding", ...(fundingLine ? { text: fundingLine } : {}), ...(rounds.length ? { items: rounds, limit: 5 } : {}) });

  const deal = (d, verb) => (str(d?.company?.name) ? { title: str(d.company.name), subtitle: verb, meta: join(formatDate(d.announcedDate), money(d.priceUsd ?? d.price, Number.isFinite(d.priceUsd) ? "USD" : d.currency)) } : null);
  add("Acquisitions", [deal(p.acquisitions?.acquiredBy, "Acquired this company"), ...arr(p.acquisitions?.acquired).map((d) => deal(d, "Acquired"))], { limit: 5 });
  add("Exits", arr(p.exits).map((x) => ({ title: str(x?.company?.name) })), { limit: 5 });

  const company = (c, extra = "") => {
    const query = parseCompanyQuery(str(c?.name));
    return { title: str(c?.name), subtitle: join(primaryIndustry(c?.industries) || str(c?.industry), locationText(c?.location)), meta: extra, ...(query.error ? {} : { open: query.key }) };
  };
  add("Similar companies", arr(p.similarCompanies).map((c) => company(c)), { limit: 5, compact: true });
  add("Affiliated companies", arr(p.affiliatedCompanies).map((c) => company(c, capital(str(c?.relationship).replace(/_/g, " ").toLowerCase()))), { limit: 5, compact: true });

  add("Posts", postsNewestFirst(p.activities?.posts).map((x) => ({ title: str(x.title), meta: join(formatDate(x.publishedDate), count(x.likes, "like"), count(x.comments, "comment")) })), { collapsed: true });

  const followers = p.socialPresence?.followers ?? {};
  const followerTotal = Number.isFinite(followers.total) ? followers.total : Object.values(followers).find(Number.isFinite);
  const followerSeries = seriesPoints(p.socialPresence?.followerCountOverTime);
  if (Number.isFinite(followerTotal) || followerSeries.length > 1) {
    sections.push({ title: "Followers", ...(Number.isFinite(followerTotal) ? { text: count(followerTotal, "follower") } : {}), ...(followerSeries.length > 1 ? { series: followerSeries } : {}) });
  }
  return sections;
}

/** A dated series cut to its newest `keep` points. */
const newestPoints = (list, keep) => seriesPoints(list).slice(-keep);
/** The profile's network-named fields (keys such as employeeCountOn…, …Code in companySize) are renamed or dropped. */
function agentCompanySize(size) {
  if (!size || typeof size !== "object") return undefined;
  return { range: size.range, employeeCount: companyEmployeeCount(size) ?? undefined, employeeCountOverTime: newestPoints(size.employeeCountOverTime, AGENT_MAX_SERIES) };
}
/**
 * What the agent gets back for a company profile: compact (no empty fields, images or coordinates, no profile or
 * company page links, only the allowlisted networks), posts cut to the newest AGENT_MAX_POSTS and series to the newest
 * AGENT_MAX_SERIES points, led by the header's name, website, industry, location and size.
 */
export function agentCompany(profile, company = {}) {
  const s = companyProfileSummary(profile, company);
  const dropPages = (value) => {
    if (Array.isArray(value)) return value.map(dropPages);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, dropPages(child)]));
    return typeof value === "string" && /^(?:https?:\/\/)?[^/\s]+\/(?:in|company|school|showcase)\//i.test(value.trim()) ? undefined : value;
  };
  const p = dropPages(agentSafe(profile ?? {}));
  const posts = postsNewestFirst(p.activities?.posts);
  if (p.activities) p.activities = { ...p.activities, posts: posts.slice(0, AGENT_MAX_POSTS) };
  if (p.companySize) p.companySize = agentCompanySize(profile.companySize);
  if (p.socialPresence) p.socialPresence = { followers: p.socialPresence.followers, followerCountOverTime: newestPoints(p.socialPresence.followerCountOverTime, AGENT_MAX_SERIES) };
  return prune({ name: s.name, website: s.website, industry: s.industry, location: s.location, size: s.size, profile: p,
    postsOmitted: posts.length > AGENT_MAX_POSTS ? posts.length - AGENT_MAX_POSTS : undefined }, AGENT_NOISE);
}
