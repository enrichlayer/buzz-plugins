// ---------------------------------------------------------------------------------------------------------------
// The runtime: the state Enrich Layer's page, panels, message links and agent tools share, created once by apply.

import type { Context } from "@buzz/author";
import type { BracketRun, CompanyEntry, CompanyPending, CompanySearch, HistoryEntry, Listener, PendingLookup, RelayEventLike, TeamCompanyLookup, TeamHeld, TeamState } from "./types";
import type { Backoff } from "./api";
import { createBackoff } from "./api";
import { createCompanyHistory } from "./company-history";
import { createHistory } from "./history";
import { storageEventKey } from "./json";
import { writeStored } from "./standard/storage";
import { SKIP_SITES_STORAGE } from "./skip-sites";
import { TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_STORAGE, readAskAgent, readKey, readTeamSharing, storageOrNone } from "./settings";

/** A change counter and its listeners: what useSyncExternalStore reads for state kept outside React. */
export type Signal = Readonly<{
  version: () => number;
  /** Counts a change and calls every listener. */
  notify: () => void;
  subscribe: (listener: Listener) => () => boolean;
}>;
export function createSignal(): Signal {
  const listeners = new Set<Listener>();
  let version = 0;
  return {
    version: () => version,
    notify: () => { version += 1; for (const listener of [...listeners]) listener(); },
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

/** The relay session Buzz gives plugins while the community is connected. */
export type RelaySession = ReturnType<Context["relay"]["snapshot"]>["session"];
/** The filters one relay read takes. */
export type RelayFilters = Parameters<RelaySession["read"]>[0];
/** The two switches in Settings: ask before the agent looks someone up, and share lookups with the community. */
export type Settings = Readonly<{ askAgent: boolean; teamSharing: boolean }>;

export interface Runtime {
  ctx: Context;
  React: Context["react"];
  h: Context["react"]["createElement"];
  doc: Document | undefined;
  storage: Storage;
  /** The Personal history and the company history (createHistory, createCompanyHistory). */
  history: ReturnType<typeof createHistory>;
  companyHistory: ReturnType<typeof createCompanyHistory>;
  /** Aborted when Buzz turns the plugin off or reloads it: stops the agent's confirmation notices. */
  activation: AbortController;
  /** The key's rate-limit backoff, shared by every person and company lookup. */
  backoff: Backoff;
  /**
   * Lookups in flight or failed this session, by identifier key: { identifier, state: "loading" | "error", error,
   * refresh?, upgrade? }; upgrade marks the background ask for every section of a profile already shown.
   */
  pending: Map<string, PendingLookup>;
  /**
   * Profiles shared by teammates and opened here this session, by identifier key: { entry, pubkey, at }. Not in the
   * Personal history, which lists only this person's own lookups.
   */
  teamProfiles: Map<string, TeamHeld>;
  /**
   * Company searches this session, by company key, for every link, panel and page showing that company:
   * { state: "loading" } while one runs (from a link, a panel, the page or the agent), then { state: "failed", title,
   * message }, or, for a link's or a panel's search, { state: "ready", company, durationMs } or { state: "missing",
   * message, closest }. A company found is also kept in the company history.
   */
  companySearches: Map<string, CompanySearch>;
  /** Company profiles in flight or failed this session, by company key: { state: "loading" | "error", error?, refresh? }. */
  companyPending: Map<string, CompanyPending>;
  /** Company profiles shared by teammates and opened here this session, by company key: parseCompanyLookupEvent's. */
  teamCompanies: Map<string, TeamCompanyLookup>;
  /**
   * Companies opened to be enriched ([Enrich], a search result, a similar company): their panel gets the full profile
   * once the free search has found them, even when it asked once already this session. Any panel showing a summary
   * without the full profile asks for it once. Each maps to { private }: the page's Private switch when it was opened.
   */
  companyWanted: Map<string, { private: boolean }>;
  /**
   * Companies whose panel has asked for the full profile once this session (opened again, they ask only on Retry or
   * Enrich), and companies a free search this session found without a company page.
   */
  companyUpgradeTried: Set<string>;
  companyWithoutPage: Set<string>;
  /**
   * Lookups started from a bracket ([Enrich] after a link or on the line under a message), by key, which reads
   * [Enriching…] from the click until the whole lookup has ended (a company: its free search and its full profile).
   * Kept after it: "failed" (Retry), or "answered" (View: no company found, or no company page, told in its panel).
   */
  bracketRuns: Map<string, BracketRun>;
  /** Changes to pending, companyPending, teamProfiles, teamCompanies, companyWanted and bracketRuns. */
  pendingChanges: Signal;
  keyChanges: Signal;
  settingsChanges: Signal;
  companySearchChanges: Signal;
  /**
   * The Team list: { state: "idle" | "loading" | "ready" | "unavailable" | "off", rows, people }; "off" while team
   * sharing is turned off.
   */
  team: TeamState;
  setTeam: (next: Partial<TeamState>) => void;
  /** The page's Private switch: off by default, never stored; it covers the next page lookup only. */
  privateMode: boolean;
  /** Saves one setting and tells every component showing settings. */
  saveSetting: (key: string, value: string) => void;
  setCompanySearch: (key: string, value: CompanySearch | null) => void;
  setCompanyPending: (key: string, value: CompanyPending | null) => void;
  /** Clear history: people and companies, with this session's lookups and searches. */
  clearHistory: () => void;
  /** The relay session while the community is connected: viewer, outbox and reads; else null. */
  relaySession: () => RelaySession | null;
  /** One fresh read of the relay, from the relay itself where the session can. */
  readRelay: (session: RelaySession, filters: RelayFilters) => Promise<readonly RelayEventLike[]>;
  useHistory: () => HistoryEntry[];
  useCompanies: () => CompanyEntry[];
  /** Subscribes a component to `pendingChanges`. */
  usePending: () => void;
  /** This session's search for one company key (see companySearches), or undefined. */
  useCompanySearch: (key: string) => CompanySearch | undefined;
  useKey: () => string;
  /** { askAgent, teamSharing }, re-read whenever either changes. */
  useSettings: () => Settings;
  useTeam: () => TeamState;
}

export function createRuntime(ctx: Context): Runtime {
  const React = ctx.react;
  const { useSyncExternalStore } = React;
  const storage = globalThis.localStorage;
  const history = createHistory(storage, { events: globalThis.window });
  const companyHistory = createCompanyHistory(storage, { events: globalThis.window });
  ctx.effect?.(() => () => { history.dispose(); companyHistory.dispose(); });
  const pendingChanges = createSignal();
  const keyChanges = createSignal();
  const settingsChanges = createSignal();
  const companySearchChanges = createSignal();
  const teamChanges = createSignal();
  const activation = new AbortController();
  ctx.effect?.(() => () => activation.abort());
  // Organization defaults changed (another document, or this one): settings that follow them are re-read at once.
  const settingsEvents = globalThis.window;
  if (typeof settingsEvents?.addEventListener === "function") {
    const onTeamDefaults = () => settingsChanges.notify();
    const onStorage = (event: Event) => { const key = storageEventKey(event); if (key === TEAM_DEFAULTS_STORAGE || key === SKIP_SITES_STORAGE || key === null) settingsChanges.notify(); };
    settingsEvents.addEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
    settingsEvents.addEventListener("storage", onStorage);
    ctx.effect?.(() => () => {
      settingsEvents.removeEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
      settingsEvents.removeEventListener("storage", onStorage);
    });
  }
  const pending = new Map<string, PendingLookup>();
  const companySearches = new Map<string, CompanySearch>();
  const companyPending = new Map<string, CompanyPending>();
  const bracketRuns = new Map<string, BracketRun>();
  const subscribeHistory = (listener: Listener) => history.subscribe(listener);
  const subscribeCompanies = (listener: Listener) => companyHistory.subscribe(listener);
  const rt: Runtime = {
    ctx,
    React,
    h: React.createElement,
    doc: globalThis.document,
    storage,
    history,
    companyHistory,
    activation,
    backoff: createBackoff(),
    pending,
    teamProfiles: new Map(),
    companySearches,
    companyPending,
    teamCompanies: new Map(),
    companyWanted: new Map(),
    companyUpgradeTried: new Set(),
    companyWithoutPage: new Set(),
    bracketRuns,
    pendingChanges,
    keyChanges,
    settingsChanges,
    companySearchChanges,
    team: { state: "idle", rows: [], indexes: [], people: new Map() },
    setTeam: (next) => { rt.team = { ...rt.team, ...next }; teamChanges.notify(); },
    privateMode: false,
    saveSetting(key, value) {
      writeStored(key, value, storageOrNone(storage));
      settingsChanges.notify();
    },
    setCompanySearch(key, value) {
      if (value) companySearches.set(key, value); else companySearches.delete(key);
      companySearchChanges.notify();
    },
    setCompanyPending(key, value) { if (value) companyPending.set(key, value); else companyPending.delete(key); pendingChanges.notify(); },
    clearHistory() {
      history.clear();
      companyHistory.clear();
      pending.clear();
      companySearches.clear();
      bracketRuns.clear();
      pendingChanges.notify();
      companySearchChanges.notify();
    },
    relaySession() {
      try {
        const connection = ctx.relay?.snapshot?.();
        return connection?.status === "ready" && connection.session && typeof connection.session === "object" ? connection.session : null;
      } catch { return null; }
    },
    readRelay: (session, filters) => (typeof session.readRemote === "function" ? session.readRemote(filters, { fresh: true }) : session.read(filters, { fresh: true })),
    useHistory() {
      useSyncExternalStore(subscribeHistory, () => history.list());
      useSyncExternalStore(pendingChanges.subscribe, pendingChanges.version);
      return history.list();
    },
    useCompanies() {
      useSyncExternalStore(subscribeCompanies, () => companyHistory.list());
      return companyHistory.list();
    },
    usePending() { useSyncExternalStore(pendingChanges.subscribe, pendingChanges.version); },
    useCompanySearch(key) {
      useSyncExternalStore(companySearchChanges.subscribe, companySearchChanges.version);
      return companySearches.get(key);
    },
    useKey() {
      useSyncExternalStore(keyChanges.subscribe, keyChanges.version);
      return readKey(storage);
    },
    useSettings() {
      useSyncExternalStore(settingsChanges.subscribe, settingsChanges.version);
      return { askAgent: readAskAgent(storage), teamSharing: readTeamSharing(storage) };
    },
    useTeam: () => useSyncExternalStore(teamChanges.subscribe, () => rt.team),
  };
  return rt;
}
