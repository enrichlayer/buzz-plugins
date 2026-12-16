import type { CompanyEntry, CompanyProfile, IdentifierFields, JsonRecord, LookupVia, OutboxInput, PersonEntry, PersonProfile, PersonSummaryFields, RelayEventLike, TeamCompanyLookup, TeamLookup, TeamPerson, TeamRow } from "./types";
import { companyDomain, pickCompany } from "./api";
import { COMPANY_SOCIAL_LINKS, companyEmployeeCount } from "./company-profile";
import { ALL_SECTIONS } from "./constants";
import { withHandleLabel } from "./identifiers";
import { companyProfileOf, personProfileOf } from "./json";
import { isFiniteNumber, isObject, isPlainObject, list, parseJson } from "./standard/json";
import { profileSummary, str } from "./profile";

// ---------------------------------------------------------------------------------------------------------------
// Team lookups
//
// Shared through the community relay as kind 30315 (user status, NIP-33 addressable: the newest event per
// author and d tag replaces the older one), as other Buzz plugins use for small shared records. Buzz's relay keeps it
// community-wide (global-only, no channel), and Buzz's own status display reads only d "general", so these never
// show as a status. Two events per person:
// - one lookup event per identifier (d TEAM_LOOKUP_D + identifier key): who, when and the profile, so a
//   teammate's search for the same person opens it without an Enrich Layer request;
// - one index event (d TEAM_INDEX_D): a one-line summary of that person's recent lookups, for the Team list.
// The shared profile is everything Enrich Layer returned except contact details (emails and phone numbers) and
// recent posts (teamProfile): those stay in the Personal history of whoever looked the person up.
// Buzz's outbox refuses a plugin event over 32 KiB of JSON (OUTBOX_INPUT_MAX_BYTES, block/buzz-app
// src/features/relay/budget.ts), so a profile still too big is shared without its long lists (similar names, people
// also viewed, recommendations, groups, headline and follower history) and, if still too big, as a summary only;
// opening that one asks Enrich Layer for its cached copy.

export const TEAM_KIND = 30315;
export const TEAM_LOOKUP_D = "enrichlayer.enrich/lookup:";
export const TEAM_INDEX_D = "enrichlayer.enrich/lookups";
/** What every d tag Enrich shares under starts with (TEAM_LOOKUP_D, TEAM_INDEX_D), which tells its own team events from other kind TEAM_KIND events, such as a person's `general` status. */
export const TEAM_D_PREFIX = "enrichlayer.enrich/";
/** Largest event Enrich sends: under Buzz's 32 KiB outbox limit, with room for the event's other fields. */
export const TEAM_EVENT_MAX_BYTES = 30_000;
/** Longest a search waits for the team's shared copy before asking Enrich Layer. */
export const TEAM_READ_TIMEOUT_MS = 8_000;
/** Left out of a shared profile only when it is over TEAM_EVENT_MAX_BYTES with them. */
const TEAM_LONG_LISTS = ["similarNames", "relatedProfiles", "recommendations", "groups", "headlineOverTime"] as const satisfies readonly (keyof PersonProfile)[];
export const HEX64 = /^[0-9a-f]{64}$/;
/** HEX64.test as a type guard: a relay event's pubkey, when it is one. */
export const hex64 = (value: string | undefined): value is string => HEX64.test(value ?? "");

const byteSize = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

/**
 * The profile as shared with the team: Enrich Layer's whole response except what stays personal, the contact
 * details (contactInformation.emails and .phoneNumbers; the social links are shared) and recent posts (activities).
 */
export function teamProfile(profile: PersonProfile | null | undefined): PersonProfile;
export function teamProfile(profile: CompanyProfile | null | undefined): CompanyProfile;
// Both profiles' fields are all optional (LooseObject), so either one without some of them is still one of its kind.
export function teamProfile(profile: JsonRecord | null | undefined): JsonRecord {
  const { activities: _activities, contactInformation, ...out } = profile ?? {};
  if (isObject(contactInformation)) {
    const { emails: _emails, phoneNumbers: _phoneNumbers, ...rest } = contactInformation;
    if (Object.keys(rest).length) out.contactInformation = rest;
  }
  return out;
}
/** A shared profile without its long lists, for one over TEAM_EVENT_MAX_BYTES. */
function shortTeamProfile(profile: PersonProfile): PersonProfile {
  const out: PersonProfile = { ...profile };
  for (const field of TEAM_LONG_LISTS) delete out[field];
  if (out.socialPresence) out.socialPresence = { ...out.socialPresence, followerCountOverTime: [] };
  return out;
}

function summaryFields(profile: PersonProfile | null | undefined, identifier: Readonly<{ label?: string }>): PersonSummaryFields {
  const s = profileSummary(profile, identifier);
  return { name: s.name, headline: s.headline, company: s.company, avatar: s.avatar };
}

/**
 * The outbox input sharing one lookup: teamProfile, or without its long lists when that is too big, or only a summary.
 * sections says it was looked up with every optional section (ALL_SECTIONS), so teammates reuse it as it is.
 */
export function lookupEvent(entry: PersonEntry, via: LookupVia = "page"): OutboxInput {
  const base = { v: 1, key: entry.key, kind: entry.kind, value: entry.value, label: entry.label, at: entry.at, via,
    ...(entry.sections === ALL_SECTIONS ? { sections: ALL_SECTIONS } : {}), ...(Number.isFinite(entry.durationMs) ? { durationMs: entry.durationMs } : {}) };
  const tags = [["d", TEAM_LOOKUP_D + entry.key]];
  const shared = teamProfile(entry.profile);
  for (const profile of [shared, shortTeamProfile(shared)]) {
    const input = { kind: TEAM_KIND, tags, content: JSON.stringify({ ...base, profile }) };
    if (byteSize(input) <= TEAM_EVENT_MAX_BYTES) return input;
  }
  return { kind: TEAM_KIND, tags, content: JSON.stringify({ ...base, summary: summaryFields(entry.profile, entry) }) };
}

/** The outbox input listing this person's own lookups, newest first, as many as fit. */
export function indexEvent(entries: readonly PersonEntry[]): OutboxInput {
  let items = entries.map((entry) => ({ key: entry.key, kind: entry.kind, value: entry.value, label: entry.label, at: entry.at, ...summaryFields(entry.profile, entry) }));
  const make = () => ({ kind: TEAM_KIND, tags: [["d", TEAM_INDEX_D]], content: JSON.stringify({ v: 1, lookups: items }) });
  let input = make();
  while (items.length && byteSize(input) > TEAM_EVENT_MAX_BYTES) {
    items = items.slice(0, Math.max(0, Math.floor(items.length * 0.9)));
    input = make();
  }
  return input;
}

/** An event's d tag value (its first ["d", value] tag), or undefined. */
const dTag = (event: RelayEventLike | null | undefined): unknown => list(event?.tags).map(list).find((tag) => tag[0] === "d")?.[1];
/** Whether an event is one of Enrich's own team events: kind TEAM_KIND with a d tag under TEAM_D_PREFIX. */
export function isTeamEvent(event: RelayEventLike | null | undefined) {
  const d = dTag(event);
  return event?.kind === TEAM_KIND && typeof d === "string" && d.startsWith(TEAM_D_PREFIX);
}
/** A shared lookup as an event's JSON holds it: a person's identifier fields and when, checked one by one. */
type SharedItem = JsonRecord & IdentifierFields & { at: number };
const validItem = (item: unknown): item is SharedItem => isObject(item) && typeof item.key === "string" && /^(profile|email):./.test(item.key)
  && (item.kind === "profile" || item.kind === "email") && typeof item.value === "string" && typeof item.label === "string" && isFiniteNumber(item.at);

/** One shared lookup from a relay event, or null: { key, kind, value, label, at, via, profile | null, summary, pubkey }. */
export function parseLookupEvent(event: RelayEventLike | null | undefined): TeamLookup | null {
  if (event?.kind !== TEAM_KIND || !hex64(event.pubkey)) return null;
  let body: unknown;
  try { body = parseJson(event.content); } catch { return null; }
  if (!validItem(body) || dTag(event) !== TEAM_LOOKUP_D + body.key) return null;
  const profile = isPlainObject(body.profile) ? personProfileOf(body.profile) : null;
  return { key: body.key, kind: body.kind, value: body.value, label: withHandleLabel(body).label, at: body.at, via: body.via === "agent" ? "agent" : "page",
    ...(body.sections === ALL_SECTIONS ? { sections: ALL_SECTIONS } : {}), ...(isFiniteNumber(body.durationMs) && body.durationMs >= 0 ? { durationMs: body.durationMs } : {}),
    profile, summary: profile ? summaryFields(profile, body) : { ...summaryFields(null, body), ...(isObject(body.summary) ? body.summary : {}) },
    pubkey: event.pubkey };
}

/**
 * The Team list from everyone's index events: one row per identifier, newest lookup first, each with its
 * `lookers` ({ pubkey, at }, newest first). Only each author's newest index counts.
 */
export function teamRows(events: readonly (RelayEventLike | null | undefined)[] | null | undefined): TeamRow[] {
  const newest = new Map<string, RelayEventLike>();
  for (const event of events ?? []) {
    if (event?.kind !== TEAM_KIND || dTag(event) !== TEAM_INDEX_D || !hex64(event.pubkey) || !isFiniteNumber(event.created_at)) continue;
    if ((newest.get(event.pubkey)?.created_at ?? -1) < event.created_at) newest.set(event.pubkey, event);
  }
  const rows = new Map<string, TeamRow>();
  for (const [pubkey, event] of newest) {
    let body: unknown;
    try { body = parseJson(event.content); } catch { continue; }
    for (const item of list(isObject(body) ? body.lookups : undefined)) {
      if (!validItem(item)) continue;
      const row = rows.get(item.key);
      const looker = { pubkey, at: item.at };
      if (!row) { rows.set(item.key, { ...pick(item), lookers: [looker] }); continue; }
      if (row.lookers.some((l) => l.pubkey === pubkey)) continue;
      row.lookers.push(looker);
      if (item.at > row.at) Object.assign(row, pick(item));
    }
  }
  return [...rows.values()].map((row) => ({ ...row, lookers: row.lookers.sort((a, b) => b.at - a.at) })).sort((a, b) => b.at - a.at);
}
function pick(item: SharedItem): Omit<TeamRow, "lookers"> {
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 300) : "");
  return { key: item.key, kind: item.kind, value: item.value, label: withHandleLabel(item).label, at: item.at,
    name: text(item.name) || item.label, headline: text(item.headline), company: text(item.company), avatar: /^https:\/\//.test(text(item.avatar)) ? text(item.avatar) : "" };
}

// A company profile is shared as a lookup event of its own (d TEAM_LOOKUP_D + its company: key), so a teammate's
// Enrich of the same company opens it without an Enrich Layer request. It leaves out what a person's leaves out (the
// company's emails, phone numbers and posts) and, over TEAM_EVENT_MAX_BYTES, keeps only its summary fields.

/** The company profile as shared with the team: the Company API's response without emails, phone numbers and posts. */
export function teamCompanyProfile(profile: CompanyProfile | null | undefined): CompanyProfile {
  return teamProfile(profile);
}
/** The fields a company profile too big to share keeps: the panel's header, About, Details, Headcount and Funding's summary. */
const COMPANY_SUMMARY_FIELDS = ["name", "tagline", "description", "websiteUrl", "foundedYear", "companyType", "specialties", "industries", "naicsCodes",
  "location", "domain", "headcountGrowthMetrics", "stock", "meta"] as const satisfies readonly (keyof CompanyProfile)[];
export function companySummaryProfile(profile: CompanyProfile | null | undefined): CompanyProfile {
  const p: CompanyProfile = profile ?? {};
  const out: CompanyProfile = {};
  const copy = <K extends (typeof COMPANY_SUMMARY_FIELDS)[number]>(field: K) => { out[field] = p[field]; };
  for (const field of COMPANY_SUMMARY_FIELDS) if (p[field] !== undefined) copy(field);
  if (p.companySize && typeof p.companySize === "object") out.companySize = { range: p.companySize.range, employeeCount: companyEmployeeCount(p.companySize) ?? undefined };
  if (p.funding?.summary) out.funding = { summary: p.funding.summary };
  const links = p.contactInformation?.socialLinks;
  if (links && typeof links === "object") out.contactInformation = { socialLinks: Object.fromEntries(COMPANY_SOCIAL_LINKS.map(([, key]) => [key, links[key]]).filter(([, url]) => url)) };
  return out;
}
/** The outbox input sharing one company profile: teamCompanyProfile, or companySummaryProfile (summarized: true) when that is too big. */
export function companyLookupEvent(entry: CompanyEntry, via: LookupVia = "page"): OutboxInput | null {
  const base = { v: 1, key: entry.key, kind: "company", value: companyDomain(entry.company) || entry.company.name, label: entry.company.name, at: entry.profileAt ?? entry.at, via,
    company: entry.company, ...(Number.isFinite(entry.profileDurationMs) ? { durationMs: entry.profileDurationMs } : {}) };
  const tags = [["d", TEAM_LOOKUP_D + entry.key]];
  const shared = teamCompanyProfile(entry.profile);
  const variants: [CompanyProfile, { summarized?: true }][] = [[shared, {}], [companySummaryProfile(shared), { summarized: true }]];
  for (const [profile, extra] of variants) {
    const input = { kind: TEAM_KIND, tags, content: JSON.stringify({ ...base, profile, ...extra }) };
    if (byteSize(input) <= TEAM_EVENT_MAX_BYTES) return input;
  }
  return null;
}
/** One shared company profile from a relay event, or null: { key, at, via, company, profile, summarized, durationMs?, pubkey }. */
export function parseCompanyLookupEvent(event: RelayEventLike | null | undefined): TeamCompanyLookup | null {
  if (event?.kind !== TEAM_KIND || !hex64(event.pubkey)) return null;
  let body: unknown;
  try { body = parseJson(event.content); } catch { return null; }
  if (!isObject(body) || body.kind !== "company" || typeof body.key !== "string" || !/^company:./.test(body.key) || dTag(event) !== TEAM_LOOKUP_D + body.key || !isFiniteNumber(body.at)) return null;
  if (!isObject(body.company) || !str(body.company.name)) return null;
  if (!isPlainObject(body.profile)) return null;
  return { key: body.key, at: body.at, via: body.via === "agent" ? "agent" : "page", company: pickCompany({ ...body.company, companyName: body.company.name }),
    profile: companyProfileOf(body.profile), summarized: body.summarized === true, ...(isFiniteNumber(body.durationMs) && body.durationMs >= 0 ? { durationMs: body.durationMs } : {}), pubkey: event.pubkey };
}


/** Buzz names and pictures from kind 0 events, display_name first as Buzz shows them: Map pubkey -> { name, picture }. */
export function peopleFrom(events: readonly (RelayEventLike | null | undefined)[] | null | undefined): Map<string, TeamPerson> {
  const latest = new Map<string, RelayEventLike>();
  for (const event of events ?? []) {
    if (event?.kind !== 0 || !hex64(event.pubkey)) continue;
    if ((latest.get(event.pubkey)?.created_at ?? -1) >= (event.created_at ?? 0)) continue;
    latest.set(event.pubkey, event);
  }
  const people = new Map<string, TeamPerson>();
  for (const [pubkey, event] of latest) {
    let body: unknown;
    try { body = parseJson(event.content); } catch { continue; }
    const fields: JsonRecord = isObject(body) ? body : {};
    const name = [fields.display_name, fields.name].find((value): value is string => typeof value === "string" && Boolean(value.trim()))?.trim().slice(0, 80);
    const picture = typeof fields.picture === "string" && /^https:\/\//.test(fields.picture) ? fields.picture : "";
    people.set(pubkey, { name: name ?? "", picture });
  }
  return people;
}
