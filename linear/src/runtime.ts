// One activation's shared state: the host, the credential and its native helper, and the in-memory stores the
// modules share (read caches, saved views, previews, the page's view for the agent). apply creates it once and passes
// it to every module; nothing here outlives the activation.
import type { HostResponse } from "@buzz/author";
import type { AgentThread, PageView } from "./agent-prefs";
import type { LinearRequest } from "./client";
import { createKeychainClient, linearQuery, readKey } from "./client";
import type { HostContext } from "./host-ui";
import type { Query } from "./queries";
import { KEYCHAIN_CREDENTIAL } from "./queries";
import type { SavedViews } from "./saved-views";
import type { Issue, IssuePreviewData } from "./types";
import { fieldOf } from "./types";

/** Whether the native credential helper is there. */
export type HelperStatus = "unknown" | "available" | "unavailable";
/** A cached read: its data once read, when, and the read in flight. */
export type ReadEntry<T> = { data?: T; at: number; inflight?: Promise<T> };
/** A link preview's read of one issue, shared by every preview of it: how many show it, until when it is fresh. */
export type PreviewEntry = { users: number; until: number; result?: Promise<IssuePreviewData | null> };
/** What the open Linear page shares with linear_current_view. */
export type LiveView = PageView & { shared: boolean; agentOpen: boolean; thread: AgentThread | null };

export interface LinearRuntime {
  readonly ctx: HostContext;
  readonly React: HostContext["react"];
  readonly h: HostContext["react"]["createElement"];
  /** The native credential helper, and the host Linear reads go through (the helper's for its credential). */
  readonly keychain: ReturnType<typeof createKeychainClient>;
  readonly queryHost: { request(input: LinearRequest): Promise<HostResponse> };
  /** The saved credential (KEYCHAIN_CREDENTIAL when the helper holds it), bumped on each change, and the helper. */
  readonly auth: { key: string; revision: number; helper: HelperStatus };
  readonly keyListeners: Set<(key: string) => void>;
  readonly helperListeners: Set<(status: HelperStatus) => void>;
  /** useLinear's reads (reads.ts): request -> entry, told when an entry changes outside a fetch, and a generation
   * that a credential change bumps so late answers are dropped. */
  readonly reads: { cache: Map<string, ReadEntry<unknown>>; listeners: Set<(request: string) => void>; generation: number };
  /** A browse view's issues after its first page (key + view -> nodes), so a return shows them at once. */
  readonly morePages: Map<string, Issue[]>;
  /** Linear's server search results per (credential, scope, term). */
  readonly searches: Map<string, { nodes: Issue[]; at: number }>;
  /** Link previews' reads per issue, and the queue that keeps at most four in flight. */
  readonly previews: { cache: Map<string, PreviewEntry>; slots: (() => void)[]; active: number };
  /** Saved views (saved-sync.ts): the memo of this credential's copy, the issues the recent syncs brought in (id ->
   * time), the latest changed issues workspace-wide, listeners, and the sync's own state. */
  readonly saved: {
    memo: { key: string; value: SavedViews } | null;
    arrivals: Map<string, number>;
    recentChanges: Issue[];
    listeners: Set<() => void>;
    sync: { running: boolean; backoffMs: number; until: number; stopped: boolean };
  };
  /** The Linear page listens for the agent's writes so the board shows them. */
  readonly writeListeners: Set<() => void>;
  /** What the open Linear page shows, for linear_current_view; null while it is closed. */
  liveView: LiveView | null;
}

/** The runtime for `ctx`: the native helper (closed when the activation ends) and the saved credential. */
export function createRuntime(ctx: HostContext): LinearRuntime {
  const React = ctx.react;
  const host = ctx.host;
  const keychain = createKeychainClient(host);
  const queryHost = {
    request(input: LinearRequest) {
      if (input.headers?.Authorization === KEYCHAIN_CREDENTIAL) {
        // linearQuery's own body ({ query, variables }), parsed back for the helper.
        return keychain.graphql(JSON.parse(input.body) as object);
      }
      return host.request(input);
    },
  };
  ctx.effect?.(() => () => { keychain.close(); });
  return {
    ctx, React, h: React.createElement, keychain, queryHost,
    auth: { key: readKey(), revision: 0, helper: "unknown" },
    keyListeners: new Set(),
    helperListeners: new Set(),
    reads: { cache: new Map(), listeners: new Set(), generation: 0 },
    morePages: new Map(),
    searches: new Map(),
    previews: { cache: new Map(), slots: [], active: 0 },
    saved: { memo: null, arrivals: new Map(), recentChanges: [], listeners: new Set(), sync: { running: false, backoffMs: 0, until: 0, stopped: false } },
    writeListeners: new Set(),
    liveView: null,
  };
}

/** A read with the current credential, for the agent tools and the link previews. */
export const readLinear = <T>(rt: LinearRuntime, query: Query<T>, variables: object) => linearQuery(rt.queryHost, rt.auth.key, query, variables);

/** An error's message for a person: an Error's own, any other value as text. */
export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
/** A failure's message field, or the failure itself, as text (for values that may not be Errors). */
export const failureText = (failure: unknown) => String(fieldOf(failure, "message") ?? failure);
