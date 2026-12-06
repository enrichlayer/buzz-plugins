// What several of Linear's tests share: the fake host's type, `present`, and the GraphQL request a fake Linear
// receives.
import assert from "node:assert/strict";
import type { Plugin } from "./plugin.ts";

/** What apply receives: Linear's view of Buzz's plugin context. */
export type Ctx = Parameters<Plugin["apply"]>[0];

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
export const host = (services: object): Ctx => services as Ctx;

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

/** A thrown value's message, as the tests report it (every error the plugin throws is an Error). */
export const errorMessage = (error: unknown): unknown => (error instanceof Error ? error.message : error);

/** The variables the fake Linear reads of a request: each query's own, all optional. */
export type Variables = Readonly<{
  id?: string;
  ids?: string[];
  teamId?: string;
  term?: string;
  after?: string | null;
  since?: string;
  issueId?: string;
  body?: string;
  stateId?: string;
  filter?: unknown;
  input?: Readonly<{ title: string; teamId?: string; stateId?: string; sortOrder?: number; projectId?: string; labelIds?: string[] }>;
}>;
/** A GraphQL request as linearQuery sends it. */
export type GraphQLRequest = Readonly<{ query: string; variables: Variables }>;
// The body linearQuery writes: { query, variables }.
export const graphqlRequest = (body: string): GraphQLRequest => JSON.parse(body) as GraphQLRequest;
