import type { Host } from "@buzz/author";
import type { CompanyResponse, PersonResponse } from "./api-types";

/** A JSON object (from the API, localStorage or a relay event) whose fields are not checked yet. */
export type JsonRecord = { [key: string]: unknown };

/**
 * A value of type T as stored JSON may hold it: at every depth any field may be missing or null (a lookup saved by an
 * earlier version, a section Enrich Layer did not return), and lists may hold nulls. Read with guards (str, arr, finite).
 */
export type Loose<T> = T extends readonly (infer Item)[] ? Loose<Item>[] | null | undefined
  : T extends object ? LooseObject<T> | null | undefined
    : T | null | undefined;
/** An object of type T as stored JSON may hold it: every field optional and Loose. */
export type LooseObject<T> = { [K in keyof T]?: Loose<T[K]> };

/** A person's profile: the Person API's response (src/api-types.ts), as kept and shared. */
export type PersonProfile = LooseObject<PersonResponse>;
/** A company's full profile: the Company API's response (src/api-types.ts), as kept and shared. */
export type CompanyProfile = LooseObject<CompanyResponse>;

/** The Web Storage calls the plugin makes: localStorage in Buzz, a Map-backed stand-in in tests; it may be missing. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type MaybeStorage = KeyValueStorage | null | undefined;

/** Where a store announces its changes (the window in Buzz, where other copies of the plugin listen); absent in tests. */
export type StoreEvents = (EventTarget & { CustomEvent?: typeof CustomEvent }) | null | undefined;
export type Listener = () => void;

/** An SVG element as [tag, attributes], drawn by the page and inlined into data: URLs. */
export type SvgShape = readonly [string, Readonly<Record<string, string | number>>];

/** One person to look up (parseIdentifier): value is what the API is sent, key the history's key, label what shows. */
export interface Identifier {
  kind: "email" | "profile";
  value: string;
  key: string;
  label: string;
  error?: undefined;
}
/** Why a text is not a person or a company to look up (parseIdentifier, parseCompanyQuery). */
/** A sentence for the person, never empty (it ends in a full stop), so `if (result.error) return` narrows a result. */
export type ErrorMessage = `${string}.`;
export interface InputError {
  error: ErrorMessage;
  kind?: undefined;
  key?: undefined;
  domain?: undefined;
}
export type ParsedIdentifier = Identifier | InputError;

/** One company to search for (parseCompanyQuery): by its main name, kept to `domain` when it came from a website. */
export interface CompanyQuery {
  name: string;
  domain: string | null;
  registrable?: string;
  key: string;
  label: string;
  error?: undefined;
}
export type ParsedCompanyQuery = CompanyQuery | InputError;

/** A company website a message names (messageWebsites). */
export interface MessageWebsite {
  key: string;
  domain: string;
  label: string;
}

/** What a store keeps about one lookup besides its result: credits charged, time taken, and whether it stays private. */
export interface LookupFacts {
  creditCost?: number;
  durationMs?: number;
  private?: boolean;
}

/** Buzz's host, through which every Enrich Layer request goes; missing in a Buzz without network access for plugins. */
export type RequestHost = Partial<Pick<Host, "request">> | null | undefined;

/** The page's title and advice for one failure kind (ERROR_STATES). */
export interface ErrorState {
  readonly title: string;
  readonly advice: string;
}
/** Every failure kind's ErrorState, by kind; `service` is the fallback for a kind without one. */
export type ErrorStates = Readonly<Record<string, ErrorState | undefined>> & Readonly<{ service: ErrorState }>;

/** Why a lookup failed, as the page keeps it: an EnrichError's kind and message, and what Enrich Layer reported. */
export interface LookupError {
  kind: string;
  message: string;
  status?: number;
  retryAt?: number;
  creditCost?: number;
}

/** A person to look up again, as a lookup and the history name one (an Identifier, or an entry's own fields). */
export type IdentifierFields = Pick<Identifier, "key" | "kind" | "value" | "label">;

/**
 * One lookup in the Personal history (createHistory): Enrich Layer's profile, `sections` ALL_SECTIONS for one made
 * with every optional section, what it cost and took, `private` for one kept off the team and `activitiesTrimmed`
 * for one whose posts were cut to fit (fitHistory).
 */
export interface PersonEntry extends IdentifierFields {
  at: number;
  profile: PersonProfile;
  sections?: string;
  creditCost?: number;
  durationMs?: number;
  private?: boolean;
  activitiesTrimmed?: boolean;
  error?: undefined;
}
/** A lookup that failed while no profile is kept for the person: recorded so it outlives a reload, never shared. */
export interface FailedEntry extends IdentifierFields {
  at: number;
  error: { kind: string; message: string };
  private?: boolean;
  profile?: undefined;
  sections?: undefined;
  creditCost?: undefined;
  durationMs?: undefined;
  activitiesTrimmed?: undefined;
}
export type HistoryEntry = PersonEntry | FailedEntry;

/** One company as the plugin keeps it (pickCompany): the free search's summary, every field present. */
export interface Company {
  name: string;
  logoUrl: string;
  domain: { resolved: string; original: string; alternatives: string[] };
  industry: string;
  employeeCount: number | null;
  location: string;
  /** The company page URL the Company API takes; never shown. */
  pageUrl: string;
}

/**
 * One company in the company history (createCompanyHistory): the free summary and, once enriched, the Company API's
 * full profile (`sections` ALL_SECTIONS, enriched at `profileAt`, with its credits and time).
 */
export interface CompanyEntry {
  key: string;
  at: number;
  company: Company;
  /** How long the search that found it took. */
  durationMs?: number;
  profile?: CompanyProfile;
  sections?: string;
  profileAt?: number;
  creditCost?: number;
  profileDurationMs?: number;
  private?: boolean;
  activitiesTrimmed?: boolean;
  profileTrimmed?: boolean;
}

/**
 * A relay event as Enrich reads it: from Buzz's relay reads, or an outbox input with its author added. Each field may
 * be missing; the parsers check each one, and read `content` as JSON of unknown shape.
 */
export interface RelayEventLike {
  readonly kind?: number;
  readonly pubkey?: string;
  readonly content?: string;
  readonly tags?: readonly (readonly string[])[];
  readonly created_at?: number;
}

/** One event Enrich asks Buzz's outbox to publish (Outbox.send's input). */
export interface OutboxInput {
  kind: number;
  tags: string[][];
  content: string;
}

/** Where a lookup was asked for: the page (a panel, a message link) or the agent's tool. */
export type LookupVia = "page" | "agent";

/** Who a person is in one line (profileSummary's): what a summary-only shared lookup and the Team list show. */
export type PersonSummaryFields = {
  name: string;
  headline: string;
  company: string;
  avatar: string;
};

/** One teammate's shared lookup (parseLookupEvent): the profile, or null for one shared as a summary only. */
export interface TeamLookup extends IdentifierFields {
  at: number;
  via: LookupVia;
  sections?: string;
  durationMs?: number;
  profile: PersonProfile | null;
  /** summaryFields, overlaid with a summary-only event's own summary as sent (unchecked JSON). */
  summary: JsonRecord;
  pubkey: string;
}

/** One teammate's shared company profile (parseCompanyLookupEvent); `summarized` when shared without its long sections. */
export interface TeamCompanyLookup {
  key: string;
  at: number;
  via: LookupVia;
  company: Company;
  profile: CompanyProfile;
  summarized: boolean;
  durationMs?: number;
  pubkey: string;
}

/** A Buzz identity's name and picture (kind 0). */
export interface TeamPerson {
  name: string;
  picture: string;
}
/** Who looked a person up, and when (ms). */
export interface Looker {
  pubkey: string;
  at: number;
}
/** One row of the Team list (teamRows): the person looked up, with every teammate who did, newest first. */
export interface TeamRow extends IdentifierFields {
  at: number;
  name: string;
  headline: string;
  company: string;
  avatar: string;
  lookers: Looker[];
}

/** One line of a panel section: a title, with optional detail; url is https, mailto: or tel:, open a company key. */
export interface SectionItem {
  title: string;
  subtitle?: string;
  meta?: string;
  extra?: string;
  body?: string;
  url?: string;
  open?: string;
  /** A repeated Details label's values (NAICS codes), shown in place of subtitle. */
  lines?: string[];
}
/** One point of a dated series (seriesPoints). */
export interface SeriesPoint {
  date: string;
  value: number;
}
/**
 * One panel section (profileSections, companyProfileSections): text, items, chips or a series; `limit` items show before
 * Show all, `collapsed` shows none, `compact` draws the items tighter.
 */
export interface ProfileSection {
  title: string;
  text?: string;
  items?: readonly SectionItem[];
  chips?: readonly string[];
  limit?: number;
  compact?: boolean;
  collapsed?: boolean;
  series?: readonly SeriesPoint[];
}

/**
 * A person's lookup in flight or failed this session (apply's `pending`): `refresh` for a Refresh, `upgrade` for the
 * background ask for every section of a profile already shown.
 */
export type PendingLookup =
  | { identifier: IdentifierFields; state: "loading"; refresh?: boolean; upgrade?: true; error?: undefined }
  | { identifier: IdentifierFields; state: "error"; refresh?: boolean; upgrade?: true; error: LookupError };

/** A teammate's shared lookup opened this session: its entry, who shared it and when. */
export interface TeamHeld {
  entry: PersonEntry;
  pubkey: string;
  at: number;
}
/** Who shared a lookup, and when: what a "From Dana's lookup" note names. */
export type SharedBy = Readonly<{ pubkey: string; at: number }>;
/** Where a lookup's result came from: this computer's history, a teammate's shared copy, or a new request. */
export type Sourced<E> = { entry: E; source: "history" | "api"; by?: undefined } | { entry: E; source: "team"; by: SharedBy };
/** What a person's lookup resolves to (lookup, earlierLookup). */
export type LookupResult = Sourced<PersonEntry>;
/** What a company's lookup resolves to (lookupCompany). */
export type CompanyLookupResult = Sourced<CompanyEntry>;

/**
 * One company search this session (apply's `companySearches`): running, failed, or for a link's or a panel's search,
 * its company or why there is none (`closest`: the companies named alike).
 */
export type CompanySearch =
  | { state: "loading"; company?: undefined }
  | { state: "failed"; title: string; message: string; company?: undefined }
  | { state: "ready"; company: Company; durationMs: number }
  | { state: "missing"; message: string; closest?: string[]; company?: undefined };

/** A company's full profile in flight or failed this session (apply's `companyPending`). */
export type CompanyPending =
  | { state: "loading"; refresh?: boolean; error?: undefined }
  | { state: "error"; refresh?: boolean; error: LookupError };

/** The Team list (apply's `team`): "off" while team sharing is turned off. */
export interface TeamState {
  state: "idle" | "loading" | "ready" | "unavailable" | "off";
  rows: TeamRow[];
  indexes: readonly RelayEventLike[];
  people: Map<string, TeamPerson>;
}

/** A bracket's lookup ([Enrich] under or after a message): running, then failed (Retry) or answered (View). */
export type BracketRun = "running" | "failed" | "answered";
