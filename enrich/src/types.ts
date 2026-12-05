/**
 * The one untyped edge: JSON from api.enrichlayer.com (Person, Company, Company Search), from relay events and from
 * this plugin's stored history. No SDK types it, and the code reads it field by field with runtime guards (str, arr,
 * Number.isFinite, typeof), so it stays `any` here instead of a schema the API does not promise.
 */
// biome-ignore lint/suspicious/noExplicitAny: documented edge above.
export type ApiRecord = Record<string, any>;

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
