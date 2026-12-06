// What the tests share: the casts at their untyped boundaries (the fake host, a fake part of it, a relay filter
// matched by nostr-tools), and present().
import assert from "node:assert/strict";
import type { Context } from "@buzz/author";
import { matchFilters } from "nostr-tools";

/** A relay event as the fakes hold it. */
export type FakeEvent = { id: string; pubkey: string; kind: number; content: string; created_at: number; tags: string[][] };
/** A relay filter as the plugin passes it to a read. */
export type Filter = Readonly<Record<string, unknown>>;

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
export const host = (services: object): Context => services as Context;
// A fake of part of the host (a relay session, a host with spawn) handed straight to a plugin function: it has what
// the function reads, and the function's parameter type is Buzz's whole service.
export const hostPart = <T,>(fake: object): T => fake as T;

/** nostr-tools' matchFilters over the fakes' events: it reads the filter's fields and the event's, never `sig`. */
export const matches = (filters: readonly Filter[], event: FakeEvent): boolean =>
  // nostr-tools types its Event with the `sig` the fakes leave out and its Filter by field; it reads neither difference.
  matchFilters(hostPart<Parameters<typeof matchFilters>[0]>(filters), hostPart<Parameters<typeof matchFilters>[1]>(event));

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}
