// What the tests share to typecheck: the fake host, values a test expects present, and JSON read back from what the
// plugin wrote or answered. Each test file keeps its own fakes.
import assert from "node:assert/strict";
import type { Context } from "@buzz/author";
import type { ComponentType } from "react";
import type { CompanyQuery, Identifier, ParsedCompanyQuery, ParsedIdentifier, PersonProfile, RequestHost } from "../src/types.ts";
import type { AgentInstructions } from "../src/standard/host.ts";

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
export const host = (services: object): Context => services as Context;

/**
 * A fake of Buzz's host.request for the API functions that take one: each fake answers only the fields its test needs
 * (some leave out headers, which Buzz always sends), and the plugin reads every field of a response as possibly missing.
 */
export const requestHost = (fake: object): RequestHost => fake as RequestHost;
/** A response a fake host answers: Buzz's HostResponse, headers optional (see requestHost). */
export type Reply = Readonly<{ status: number; headers?: Readonly<Record<string, string>>; body: string }>;

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

/** A parse result the test expects valid (an identifier or a company query, not an InputError), failing the test otherwise. */
export function valid(parsed: ParsedCompanyQuery): CompanyQuery;
export function valid(parsed: ParsedIdentifier): Identifier;
export function valid(parsed: ParsedCompanyQuery | ParsedIdentifier): CompanyQuery | Identifier {
  if (parsed.error !== undefined) assert.fail(`expected a valid parse: ${parsed.error}`);
  return parsed;
}

/** An element the test expects present and drawn as HTML (to click, focus or read its dataset), failing the test otherwise. */
export function htmlElement(value: Element | null | undefined): HTMLElement {
  const found = present(value);
  assert.ok(found instanceof present(found.ownerDocument.defaultView).HTMLElement, "expected an HTML element");
  return found;
}
/** An element that may be missing, as HTML when it is there (failing the test when it is not HTML), else null. */
export const htmlOrNull = (value: Element | null | undefined): HTMLElement | null => (value ? htmlElement(value) : null);
/** A form field the test expects present (to read or set its value or checked state), failing the test otherwise. */
export function inputElement(value: Element | null | undefined): HTMLInputElement {
  const found = present(value);
  assert.ok(found instanceof present(found.ownerDocument.defaultView).HTMLInputElement, "expected an input");
  return found;
}

/** A button or form field the test expects present (to read whether it is disabled), failing the test otherwise. */
export function formControl(value: Element | null | undefined): HTMLButtonElement | HTMLInputElement {
  const found = present(value);
  const view = present(found.ownerDocument.defaultView);
  assert.ok(found instanceof view.HTMLButtonElement || found instanceof view.HTMLInputElement, "expected a button or an input");
  return found;
}

/** A link the test expects present (to read its href, target or rel), failing the test otherwise. */
export function anchorElement(value: Element | null | undefined): HTMLAnchorElement {
  const found = present(value);
  assert.ok(found instanceof present(found.ownerDocument.defaultView).HTMLAnchorElement, "expected a link");
  return found;
}
/** A details element the test expects present (to open or close it), failing the test otherwise. */
export function detailsElement(value: Element | null | undefined): HTMLDetailsElement {
  const found = present(value);
  assert.ok(found instanceof present(found.ownerDocument.defaultView).HTMLDetailsElement, "expected a details element");
  return found;
}

/**
 * JSON text the plugin wrote (its storage) or answered (an agent tool's reply, a relay event), parsed: an untyped
 * boundary, so the test names the shape it reads; JSON.parse itself returns unknown.
 */
export const parsed = <T>(text: string | null | undefined): T => JSON.parse(String(text)) as T;

/**
 * A value the plugin builds as untyped JSON for the agent (agentProfile, agentCompany: pruned, typed unknown): an
 * untyped boundary like parsed, so the test names the shape it reads.
 */
export const answered = <T>(value: unknown): T => value as T;

/**
 * A profile as Enrich Layer's API may send it, malformed fields included, for the tests that check the plugin reads
 * every field as possibly missing or of another type: the API's response is an untyped boundary.
 */
export const apiProfile = (value: object): PersonProfile => value as PersonProfile;

/** An agent tool as the fake host captures it: its name and its call, which answers JSON text. */
export type Tool = Readonly<{
  name: string;
  description: string;
  inputSchema: Readonly<{ required: readonly string[]; properties: Readonly<Record<string, Readonly<{ type: string; default?: unknown; description?: string }>>> }>;
  call: (client: object, context: object, args: object) => Promise<string>;
}>;

/** Props a test hands a component the plugin registered; each component reads the fields it knows. */
export type Props = Readonly<Record<string, unknown>>;
/** What apply registers, as the fakes capture it and the tests read it. */
export type LinkRenderer = Readonly<{ id: string; title: string; order: number; className: string; matches: (url: string) => boolean; component: ComponentType<Props> }>;
export type Accessory = Readonly<{ id: string; title: string; placement: string; component: ComponentType<Props> }>;
export type RegisteredPanel = Readonly<{
  id: string;
  title: string;
  matches: (target: string) => boolean;
  component: ComponentType<Props>;
  linkMenu?: Readonly<{ label: string; icon?: ComponentType<Props> }>;
}>;
export type RegisteredPage = Readonly<{
  id: string;
  title: string;
  layout?: string;
  icon?: string;
  primary?: boolean;
  route?: Readonly<{ version: number; validate: (params: unknown) => boolean }>;
  component: ComponentType<Props>;
}>;

/** A relay event a fake relay holds or reads back: the fields the fakes filter on, each possibly missing. */
export type FakeEvent = Readonly<{ kind?: number; pubkey?: string; created_at?: number; tags?: readonly (readonly string[])[]; content?: string }>;
/** One relay read's filters, as a fake relay receives them. */
export type ReadFilters = readonly Readonly<{ kinds?: readonly number[]; authors?: readonly string[]; "#d"?: readonly string[]; limit?: number }>[];
/** Everything apply registers with a fake Buzz, by kind. */
export type Registered = {
  tools: Record<string, Tool>;
  instructions: AgentInstructions[];
  pages: RegisteredPage[];
  panels: RegisteredPanel[];
  accessories: Accessory[];
};
/**
 * What an agent tool answers, as far as the tests read it: enrich_contact's profile summary, where it came from, or why
 * nothing was looked up; enrich_company's search and profile. Every field is the tool's own, read as possibly missing.
 */
export type Answer = Readonly<{
  status?: string; message?: string; identifier?: string; source: string; note?: string; name?: string;
  profile: Readonly<{ fullName: string; headline: string; activities?: object; contactInformation: Readonly<{ emails: readonly object[] }> }>;
}>;

/** A person in the history as the plugin stores it (JSON), as far as the tests read it. */
export type Saved = Readonly<{
  key: string; kind: string; value: string; label: string; at: number; sections?: string; creditCost?: number; durationMs?: number; private?: boolean;
  activitiesTrimmed?: boolean; error?: Readonly<{ kind: string; message: string }>;
  profile: Readonly<{
    fullName: string; headline?: string; activities?: Readonly<{ posts: readonly Readonly<{ title: string }>[]; articles?: readonly object[] }>;
    contactInformation: Readonly<{ emails: readonly object[] }>;
  }>;
}>;

/** items.includes(value) for a value of any type: whether a fake relay's filter lists it (as Buzz's relay decides). */
export const listed = (items: readonly unknown[], value: unknown) => items.includes(value);
/** A relay event in a fake relay's store: a seeded or sent event with its id. */
export type StoredEvent = FakeEvent & Readonly<{ id: string }>;

/** A company in the company history as the plugin stores it (JSON), as far as the tests read it. */
export type SavedCompany = Readonly<{
  key: string; at: number; durationMs?: number; sections?: string; profileAt?: number; creditCost?: number; profileDurationMs?: number; private?: boolean;
  activitiesTrimmed?: boolean; profileTrimmed?: boolean;
  company: Readonly<{ name: string; pageUrl?: string; logoUrl?: string; domain?: Readonly<{ resolved: string; original: string; alternatives: readonly string[] }> }>;
  profile?: Readonly<{ name?: string; tagline?: string; activities?: Readonly<{ posts?: readonly object[] }> }>;
}>;
