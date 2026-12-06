import type { PersonResponse } from "./api-types";
import type { JsonRecord, Loose, LooseObject, PersonProfile, ProfileSection, SectionItem } from "./types";
import { AGENT_MAX_POSTS } from "./constants";
import { isFiniteNumber, isObject, list } from "./standard/json";

/** "Used 1 credit", from what Enrich Layer reported for a lookup. */
export function creditText(cost: number) {
  return `Used ${cost} credit${cost === 1 ? "" : "s"}`;
}

/** "Took 0.9 s", "Took 12 s": how long an Enrich Layer request took (one decimal under 10 s). */
export function durationText(ms: number) {
  const tenths = Math.round(ms / 100) / 10;
  return `Took ${tenths < 10 ? tenths.toFixed(1) : Math.round(ms / 1000)} s`;
}

// ---------------------------------------------------------------------------------------------------------------
// Response to view

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const str = (value: unknown): string => (typeof value === "string" && value.trim() ? value.trim() : "");
/** The list, or an empty one for anything that is not an array. */
export function arr<T>(value: readonly T[] | null | undefined): readonly T[];
export function arr(value: unknown): readonly unknown[];
export function arr(value: unknown): readonly unknown[] {
  return list(value);
}
/** A filter keeping truthy items (as `filter(Boolean)`), typed as present. */
export const truthy = <T>(value: T): value is NonNullable<T> => Boolean(value);
/** A filter keeping the items whose `field` is non-blank text (str), typed as present. */
export const withText = <K extends string>(field: K) => <T extends { [P in K]?: unknown }>(item: T | null | undefined): item is T => Boolean(str(item?.[field]));

/** "2022-03" → "Mar 2022"; "2019" → "2019"; Enrich Layer dates are YYYY, YYYY-MM or YYYY-MM-DD. */
export function formatDate(value: unknown) {
  const match = /^(\d{4})(?:-(\d{2}))?/.exec(str(value));
  if (!match) return "";
  const month = match[2] ? MONTHS[Number(match[2]) - 1] : "";
  return month ? `${month} ${match[1]}` : match[1];
}
/** An ISO date and time as "Nov 28, 2026" (UTC, as Enrich Layer records it); "" when unreadable. */
export function formatDay(value: unknown) {
  const time = Date.parse(str(value));
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
}
export function dateRange(start: unknown, end: unknown, { open = "Present" }: { open?: string } = {}) {
  const from = formatDate(start);
  const to = formatDate(end);
  if (!from && !to) return "";
  if (!to) return from ? `${from} – ${open}` : "";
  return from ? `${from} – ${to}` : to;
}

export function locationText(location: unknown) {
  if (!isObject(location)) return "";
  return str(location.rawLocationString) || [location.city, location.stateFullName ?? location.state, location.countryFullName ?? location.country].map(str).filter(Boolean).join(", ");
}

/** An https URL to show as a link; "" for anything else, and for a profile-path URL (/in/<handle>, never linked). */
export const withUrl = (url: unknown) => (/^https:\/\//i.test(str(url)) && !/^https:\/\/[^/]+\/in\//i.test(str(url)) ? str(url) : "");
const SLUG_URLS = { twitter: (s: string) => `https://x.com/${s}`, facebook: (s: string) => `https://www.facebook.com/${s}`, github: (s: string) => `https://github.com/${s}` };
type SocialNetwork = keyof typeof SLUG_URLS;
/** A profile URL for one network: contactInformation.socialLinks first, else built from the slug. */
function socialUrl(p: PersonProfile, network: SocialNetwork) {
  const link = withUrl(p.contactInformation?.socialLinks?.[`${network}Url`]);
  const slug = str(p.slug?.[network]);
  return link || (slug && SLUG_URLS[network] ? SLUG_URLS[network](encodeURIComponent(slug)) : "");
}

/**
 * The profile's photo: profileImageUrl's twitter, then github, then its first other https URL (Enrich Layer keeps the
 * main photo there under a network key of its own).
 */
export function profileImage(p: PersonProfile | null | undefined) {
  const images: LooseObject<PersonResponse["profileImageUrl"]> = p?.profileImageUrl && typeof p.profileImageUrl === "object" ? p.profileImageUrl : {};
  return [images.twitter, images.github, ...Object.values(images)].map(withUrl).find(Boolean) ?? "";
}

/** What the history row and the panel header show for one profile. */
export function profileSummary(profile: PersonProfile | null | undefined, identifier?: Readonly<{ label?: string }> | null) {
  const p: PersonProfile = profile ?? {};
  const name = str(p.fullName) || [p.firstName, p.lastName].map(str).filter(Boolean).join(" ") || identifier?.label || "Unknown person";
  const current = arr(p.experience).find((item) => !str(item?.endDate) && str(item?.company?.name));
  const currentCompanies = arr(p.currentCompanies).map(str).filter(Boolean);
  const company = currentCompanies[0] || str(current?.company?.name);
  const links = [["Twitter", socialUrl(p, "twitter")], ["Facebook", socialUrl(p, "facebook")], ["GitHub", socialUrl(p, "github")], ["Website", withUrl(p.websiteUrl)]]
    .filter(([, url]) => url).map(([label, url]) => ({ label, url }));
  return {
    name,
    headline: str(p.headline) || [str(p.jobTitle), company].filter(Boolean).join(" at "),
    company,
    currentCompanies,
    location: locationText(p.location),
    avatar: profileImage(p),
    links,
    updatedAt: str(p.meta?.updatedAt),
    activityAt: str(p.meta?.activityAt),
    experienceRestrictedOn: str(p.meta?.experienceRestrictedOn),
  };
}

/** Posts newest first (by publishedDate, YYYY[-MM[-DD]]), undated posts last, as Enrich Layer documents them. */
export function postsNewestFirst<T extends { title?: unknown; publishedDate?: unknown }>(posts: readonly (T | null | undefined)[] | null | undefined): T[];
export function postsNewestFirst(posts: unknown): JsonRecord[];
export function postsNewestFirst(posts: unknown): JsonRecord[] {
  return list(posts).filter((post): post is JsonRecord => isObject(post) && Boolean(str(post.title)))
    .map((post, i) => ({ post, i, date: str(post.publishedDate) }))
    .sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) : a.date ? -1 : b.date ? 1 : 0) || a.i - b.i)
    .map(({ post }) => post);
}

export const words = (items: unknown) => arr(items).map((word) => str(word).replace(/_/g, " ")).filter(Boolean);
export const capital = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : "");
export const count = (n: unknown, one: string, many = `${one}s`) => (isFiniteNumber(n) ? `${n.toLocaleString("en-US")} ${n === 1 ? one : many}` : "");
export const join = (...parts: (string | readonly string[])[]) => parts.flat().filter(Boolean).join(" · ");
type Contact = LooseObject<NonNullable<PersonResponse["contactInformation"]>>;
type CareerInsight = LooseObject<NonNullable<PersonResponse["careerInsight"]>>;
type Seniority = LooseObject<NonNullable<NonNullable<PersonResponse["careerInsight"]>["seniority"]>>;
type Accomplishments = LooseObject<PersonResponse["accomplishments"]>;
/** One point of a dated series as the API sends it (headlineOverTime, followerCountOverTime). */
type DatedValue = PersonResponse["headlineOverTime"][number];
const DOMAIN_EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

/**
 * The panel's sections, in reading order, each { title, text?, items?, chips?, limit? } where an item is
 * { title, subtitle, meta, extra, body, url } (url is https, mailto: or tel:), chips a list of words, and limit how
 * many items show before "Show all". Empty sections, items without a title and empty fields are left out.
 */
export function profileSections(profile: PersonProfile | null | undefined): ProfileSection[] {
  const p: PersonProfile = profile ?? {};
  const sections: ProfileSection[] = [];
  const add = (title: string, items: readonly SectionItem[], options: Pick<ProfileSection, "limit" | "compact"> = {}) => { if (items.length) sections.push({ title, items, ...options }); };
  const chips = (title: string, items: unknown) => { const chipList = words(items); if (chipList.length) sections.push({ title, chips: chipList }); };
  if (str(p.about)) sections.push({ title: "About", text: str(p.about) });

  const contact: Contact = p.contactInformation ?? {};
  add("Contact", [
    ...arr(contact.emails).filter(withText("email")).map((e) => ({
      title: str(e.email),
      url: DOMAIN_EMAIL.test(str(e.email)) ? `mailto:${str(e.email)}` : "",
      subtitle: str(e.type) ? `${capital(str(e.type))} email` : "Email",
      meta: join(capital(str(e.validity)), formatDay(e.validatedAt) ? `checked ${formatDay(e.validatedAt)}` : ""),
    })),
    ...arr(contact.phoneNumbers).map(str).filter(Boolean).map((phone) => ({ title: phone, subtitle: "Phone", url: /\d/.test(phone) ? `tel:${phone.replace(/[^\d+]/g, "")}` : "" })),
    ...[["Twitter", socialUrl(p, "twitter")], ["Facebook", socialUrl(p, "facebook")], ["GitHub", socialUrl(p, "github")], ["Website", withUrl(p.websiteUrl)]]
      .filter(([, url]) => url).map(([network, url]) => ({ title: url.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, ""), subtitle: network, url })),
  ]);

  add("Experience", arr(p.experience).filter(truthy).map((e) => ({
    title: str(e.title) || str(e.company?.name) || "Role",
    subtitle: str(e.title) ? str(e.company?.name) : "",
    meta: join(dateRange(e.startDate, e.endDate), str(e.location)),
    extra: join(capital(words(e.employmentType).join(", ")), capital(words(e.seniority).join(", ")), capital(words(e.jobFunction).join(", ")),
      e.isDecisionMaker === true ? "Decision maker" : "", arr(e.company?.industries).map((i) => str(i?.value)).filter(Boolean).join(", ")),
    body: str(e.description),
    url: withUrl(e.company?.websiteUrl),
  })));
  add("Education", arr(p.education).filter(truthy).map((e) => ({
    title: str(e.school?.name) || "School",
    subtitle: [str(e.degreeName), str(e.fieldOfStudy)].filter(Boolean).join(", "),
    meta: join(dateRange(e.startDate, e.endDate, { open: "" }).replace(/ – $/, ""), str(e.grade)),
    body: [str(e.activities), str(e.description)].filter(Boolean).join("\n"),
  })));

  const insight: CareerInsight = p.careerInsight ?? {};
  const salary = insight.estimatedSalary;
  const seniority: Seniority = insight.seniority ?? {};
  const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
  const years = (n: unknown) => (isFiniteNumber(n) ? `${n} year${n === 1 ? "" : "s"}` : "");
  const careerItems = [
    Number.isFinite(seniority.totalExperienceYears) || Number.isFinite(seniority.currentTenureYears) || Number.isFinite(seniority.averageTenureYears) || seniority.isInfluencer === true
      ? { title: "Seniority", subtitle: join(years(seniority.totalExperienceYears) && `${years(seniority.totalExperienceYears)} in total`,
        years(seniority.currentTenureYears) && `${years(seniority.currentTenureYears)} in the current role`,
        years(seniority.averageTenureYears) && `${years(seniority.averageTenureYears)} per role on average`, seniority.isInfluencer === true ? "Influencer" : "") } : null,
    isFiniteNumber(salary?.min) || isFiniteNumber(salary?.max) ? { title: "Estimated salary", subtitle: [salary.min, salary.max].filter(isFiniteNumber).map(money).join(" – ") } : null,
  ].filter(truthy);
  const skills = words(insight.skills);
  if (careerItems.length || skills.length) sections.push({ title: "Skills and career", ...(careerItems.length ? { items: careerItems } : {}), ...(skills.length ? { chips: skills } : {}) });

  add("Certifications", arr(p.certifications).filter(truthy).map((c) => ({
    title: str(c.name) || "Certification",
    subtitle: str(c.organization?.name) || str(c.displaySource),
    meta: dateRange(c.startDate, c.endDate, { open: "" }).replace(/ – $/, ""),
    extra: str(c.licenseNumber) ? `License ${str(c.licenseNumber)}` : "",
    url: withUrl(c.url),
  })));
  const a: Accomplishments = p.accomplishments ?? {};
  add("Projects", arr(a.projects).filter(truthy).map((x) => ({ title: str(x.title), meta: dateRange(x.startDate, x.endDate), body: str(x.description), url: withUrl(x.url) })));
  add("Honors and awards", arr(a.honorsAwards).filter(truthy).map((x) => ({ title: str(x.title), subtitle: str(x.issuer), meta: formatDate(x.issuedDate), body: str(x.description) })));
  add("Publications", arr(a.publications).filter(truthy).map((x) => ({ title: str(x.title), subtitle: str(x.publisher), meta: formatDate(x.publishedDate), body: str(x.description), url: withUrl(x.url) })));
  add("Patents", arr(a.patents).filter(truthy).map((x) => ({ title: str(x.title), subtitle: str(x.issuer), meta: formatDate(x.issuedDate),
    extra: join(str(x.patentNumber) ? `Patent ${str(x.patentNumber)}` : "", str(x.applicationNumber) ? `Application ${str(x.applicationNumber)}` : ""), body: str(x.description), url: withUrl(x.url) })));
  add("Organizations", arr(a.organizations).filter(truthy).map((x) => ({ title: str(x.name), subtitle: str(x.position), meta: dateRange(x.startDate, x.endDate), body: str(x.description) })));
  add("Courses", arr(a.courses).filter(truthy).map((x) => ({ title: str(x.name), subtitle: str(x.number) })));
  add("Test scores", arr(a.testScores).filter(truthy).map((x) => ({ title: str(x.name), subtitle: str(x.score), meta: formatDate(x.date), body: str(x.description) })));
  add("Volunteering", arr(p.volunteering).filter(truthy).map((v) => ({
    title: str(v.title) || str(v.organization?.name) || "Volunteering",
    subtitle: str(v.title) ? str(v.organization?.name) : "",
    meta: join(dateRange(v.startDate, v.endDate), capital(str(v.cause).replace(/_/g, " "))),
    body: str(v.description),
  })));
  add("Languages", arr(p.languages).filter(withText("name")).map((l) => ({ title: str(l.name), subtitle: str(l.proficiency) })));
  chips("Interests", p.interests);
  chips("Industries", arr(p.industries).map((i) => i?.value));
  add("Groups", arr(p.groups).filter(withText("name")).map((g) => ({ title: str(g.name) })), { limit: 10 });
  add("Recommendations", arr(p.recommendations).map(str).filter(Boolean).map((text) => ({ title: "Recommendation", body: text })), { limit: 3 });

  const github = p.developerProfile?.github;
  if (github && str(github.username)) {
    add("Developer profile", [{ title: `GitHub · ${str(github.username)}`, url: `https://github.com/${encodeURIComponent(str(github.username))}`,
      subtitle: join(count(github.publicReposCount, "public repository", "public repositories"), count(github.publicGistsCount, "gist"),
        count(github.followersCount, "follower"), isFiniteNumber(github.followingCount) ? `${github.followingCount.toLocaleString("en-US")} following` : "",
        count(github.contributionsCount, "contribution")),
      meta: words(github.languages).join(", ") }]);
  }

  add("Recent activity", postsNewestFirst(p.activities?.posts).map((x) => ({ title: str(x.title),
    meta: join(formatDate(x.publishedDate), count(x.likes, "like"), count(x.comments, "comment")) })), { limit: 5 });
  add("Articles", arr(p.activities?.articles).filter(withText("title")).map((x) => ({ title: str(x.title), subtitle: str(x.author), meta: formatDate(x.publishedDate) })), { limit: 5 });

  const reach = [["twitter", "Twitter"], ["facebook", "Facebook"], ["github", "GitHub"]].map(([network, title]) => {
    const followers = p.socialPresence?.followers?.[network];
    const connections = p.socialPresence?.connections?.[network];
    const subtitle = join(count(followers, "follower"), isFiniteNumber(connections) ? `${connections.toLocaleString("en-US")} connections` : "");
    return subtitle ? { title, subtitle } : null;
  }).filter(truthy);
  const overTime = (items: Loose<DatedValue[]>) => arr(items).filter((x): x is LooseObject<DatedValue> => Boolean(str(x?.date) && (isFiniteNumber(x?.value) || str(x?.value))))
    .map((x) => `${formatDate(x.date)}: ${isFiniteNumber(x.value) ? x.value.toLocaleString("en-US") : str(x.value)}`);
  const followerHistory = overTime(p.socialPresence?.followerCountOverTime);
  add("Reach", [...reach, followerHistory.length ? { title: "Followers over time", subtitle: followerHistory.join(" · ") } : null].filter(truthy));
  add("Earlier headlines", arr(p.headlineOverTime).filter((x): x is LooseObject<DatedValue> => Boolean(str(x?.date) && str(String(x?.value ?? "")))).map((x) => ({ title: String(x.value).trim(), meta: formatDate(x.date) })), { limit: 5 });
  add("Details", [["Middle name", str(p.middleName)], ["Nickname", str(p.nickname)], ["Suffix", str(p.suffix)], ["Gender", capital(str(p.gender))]]
    .filter(([, value]) => value).map(([title, subtitle]) => ({ title, subtitle })));

  const person = (r: { name?: unknown; headline?: unknown; location?: unknown }) => ({ title: str(r.name), subtitle: join(str(r.headline), str(r.location)) });
  add("Similar names", arr(p.similarNames).filter(withText("name")).map(person), { limit: 5, compact: true });
  add("People also viewed", arr(p.relatedProfiles).filter(withText("name")).map(person), { limit: 5, compact: true });
  return sections.map((section) => (section.items ? { ...section, items: section.items.filter((item) => item.title) } : section))
    .filter((section) => !section.items || section.items.length || section.chips);
}

/** Drops nulls, empty strings, empty lists and objects, and the keys in `noise`, recursively. */
export function prune(value: unknown, noise: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) { const kept = value.map((item: unknown) => prune(item, noise)).filter((item) => item !== undefined); return kept.length ? kept : undefined; }
  if (isObject(value)) {
    const out: JsonRecord = {};
    for (const [key, child] of Object.entries(value)) {
      if (noise.has(key)) continue;
      const kept = prune(child, noise);
      if (kept !== undefined) out[key] = kept;
    }
    return Object.keys(out).length ? out : undefined;
  }
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return undefined;
  return value;
}
/** Image URLs, map coordinates and source ids: nothing an answer about a person uses. */
export const AGENT_NOISE = new Set(["profileImageUrl", "backgroundImageUrl", "logoUrl", "avatarUrl", "imageUrl", "coordinates", "schoolId", "organizationId"]);
/** The response's per-network maps, and the networks the agent may see in them (others are left out). */
const NETWORK_MAPS = new Set<string | undefined>(["slug", "socialLinks", "followers", "connections", "companyInfo"]);
const AGENT_NETWORKS = new Set(["twitter", "facebook", "github", "crunchbase", "total", "twitterUrl", "facebookUrl", "githubUrl", "websiteUrl"]);
/** The profile without per-network entries outside AGENT_NETWORKS, links or url fields to profile-path URLs (recursively). */
export function agentSafe(value: unknown, parent?: string): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => agentSafe(item));
  if (isObject(value)) return agentSafeRecord(value, parent);
  return value;
}
/** agentSafe for an object: its entries, each made agent-safe. */
export function agentSafeRecord(value: JsonRecord, parent?: string): JsonRecord {
  const out: JsonRecord = {};
  for (const [key, child] of Object.entries(value)) {
    if (NETWORK_MAPS.has(parent) && !AGENT_NETWORKS.has(key)) continue;
    if (typeof child === "string" && /^(?:https?:\/\/)?[^/\s]+\/in\//i.test(child.trim())) continue;
    out[key] = agentSafe(child, key);
  }
  return out;
}

/**
 * What the agent gets back: the whole profile, compact (no empty fields, images or coordinates), with its posts cut
 * to the newest AGENT_MAX_POSTS (postsOmitted says how many more there are), led by who the person is.
 */
export function agentProfile(profile: PersonProfile | null | undefined, identifier: Readonly<{ label: string }>) {
  const s = profileSummary(profile, identifier);
  const p = agentSafeRecord(profile ?? {});
  const activities = p.activities;
  const posts = postsNewestFirst(isObject(activities) ? activities.posts : undefined);
  if (activities) p.activities = { ...activities, posts: posts.slice(0, AGENT_MAX_POSTS) };
  const out = prune({
    identifier: identifier.label,
    name: s.name,
    location: s.location,
    profile: p,
    postsOmitted: posts.length > AGENT_MAX_POSTS ? posts.length - AGENT_MAX_POSTS : undefined,
  }, AGENT_NOISE);
  return out;
}


export function timeAgo(at: number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "Dec 3, 2026" for a time in ms. */
export function dayOf(at: number) {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function initials(name: string) {
  return name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]?.toUpperCase() ?? "").join("") || "?";
}
