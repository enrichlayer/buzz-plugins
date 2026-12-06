import type { ComposerAccessoryProps, Context, Page, Panel } from "@buzz/author";
import type { ComponentProps, ComponentType, KeyboardEvent, ReactNode, SyntheticEvent } from "react";
import type { HostAgents, HostClipboard, HostMessage, HostNavigation, HostPanel, HostPanels, LinkProps, PluginButtonProps, PluginMenuItem, PluginMenuProps, PluginUi, ToolClient } from "./host-ui";
import { isNotices, isPluginUi } from "./host-ui";
import type { BracketRun, Company, CompanyEntry, CompanyLookupResult, CompanyPending, CompanyQuery, CompanySearch, ErrorState, HistoryEntry, IdentifierFields, Listener, LookupError, LookupResult, LookupVia, MessageWebsite, PendingLookup, PersonEntry, ProfileSection, RelayEventLike, SeriesPoint, SharedBy, TeamCompanyLookup, TeamHeld, TeamLookup, PersonProfile, TeamRow as TeamRowData, TeamState } from "./types";
import { ACCOUNT_PROBLEMS, ERROR_STATES, EnrichError, companyDomain, companyErrorState, companyHasDomain, companyNameKey, companySize, createBackoff, lookupCompanyProfile, lookupPerson, searchCompanies } from "./api";
import { companyEnriched, companyEntryKey, createCompanyHistory } from "./company-history";
import { agentCompany, companyProfileSections, companyProfileSummary } from "./company-profile";
import type { CompanySearchResult } from "./api";
import { ALL_SECTIONS, CONFIRM_TIMEOUT_MS, HISTORY_KINDS, PRIVACY_URL, SEARCH_LABEL, SEARCH_PLACEHOLDER, TERMS_URL, VIEW_STORAGE, WHOSE_VIEWS } from "./constants";
import { createHistory } from "./history";
import { GLOBE_PATHS, LOCK_PATHS, LOGOMARK_COLOUR_LAYERS, LOGOMARK_COLOUR_PATHS, LOGOMARK_PATHS, LOGOTYPE_PATHS, PAGE_ICON } from "./icons";
import { PERSON_PANEL_PREFIX, companyKey, isCompanySite, messageIdentifiers, messageWebsites, ownEmailsFrom, parseCompanyQuery, parseIdentifier, personKey, personPanelTarget, registrableDomain, webLinkKey, websiteDomain } from "./identifiers";
import { agentProfile, creditText, dayOf, durationText, formatDate, formatDay, initials, join, profileSections, profileSummary, timeAgo } from "./profile";
import { ASK_AGENT_STORAGE, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_STORAGE, TEAM_SHARING_STORAGE, followsTeamDefault, readAskAgent, readKey, readTeamSharing, removeKey, saveKey } from "./settings";
import { ENRICH_CSS } from "./styles";
import { fieldOf, finite, isRecord, storageEventKey } from "./json";
import { hex64, TEAM_INDEX_D, TEAM_KIND, TEAM_LOOKUP_D, TEAM_READ_TIMEOUT_MS, companyLookupEvent, indexEvent, lookupEvent, parseCompanyLookupEvent, parseLookupEvent, peopleFrom, teamRows } from "./team";
import { within } from "./timing";

// ---------------------------------------------------------------------------------------------------------------
// Plugin

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

/** A data-* attribute hook a test or a stylesheet finds an element by. */
type DataHook = Readonly<Record<`data-${string}`, string | undefined>>;
/** A form's submit event, or none when a form is saved another way. */
type Submitted = Readonly<{ preventDefault?: () => void }>;
/** Button's props: Buzz's Button's, with a label (its accessible name), our class and a data-* hook. */
type ButtonProps = Pick<PluginButtonProps, "variant" | "size" | "disabled" | "onClick" | "title" | "form" | "children"> & {
  type?: "button" | "submit";
  label?: string;
  className?: string;
  hook?: DataHook;
};
/** The message of an error thrown by saving a key (an Error's), or "". */
function errorMessage(error: unknown): string {
  const message = fieldOf(error, "message");
  return typeof message === "string" ? message : "";
}
/** A company a panel shows before the company history has it: the free search's match, without a profile. */
type FoundCompany = { key: string; company: Company; durationMs: number; profile?: undefined; sections?: undefined };
/** Whose lookups the page lists, and which kind: the page's remembered choices. */
type WhoseView = (typeof WHOSE_VIEWS)[number][0];
type HistoryKind = (typeof HISTORY_KINDS)[number][0];
type ViewChoice = { view: WhoseView; kind: HistoryKind };
const isWhoseView = (value: unknown): value is WhoseView => WHOSE_VIEWS.some(([id]) => id === value);
const isHistoryKind = (value: unknown): value is HistoryKind => HISTORY_KINDS.some(([id]) => id === value);
/** The page's company search: its results, or why there are none. */
type CompanyResults = { query: CompanyQuery; companies: Company[] } & (
  | { state: "loading"; durationMs?: undefined; closestByName?: undefined; error?: undefined }
  | { state: "ready"; durationMs: number; closestByName: boolean; error?: undefined }
  | { state: "error"; error: string; durationMs?: undefined; closestByName?: undefined });
/** Whether a history row is a company's: the company history keeps only company:<…> keys, the person history none. */
const isCompanyEntry = (entry: HistoryEntry | CompanyEntry): entry is CompanyEntry => entry.key.startsWith("company:");
/** Where a message link opens what it names: beside its conversation (and thread), else the accessory's own open. */
type Place = { channelId?: string; threadRootId?: string; open?: (target: string) => boolean };
/** A message link's state: [Enrich], [Enriching…], [Retry] or [View]. */
type Shown = "idle" | "looking" | "failed" | "done";
/** A message accessory's props, its message with the fields the vendored SDK does not list. */
type AccessoryProps = Omit<ComposerAccessoryProps, "message"> & { message?: HostMessage };
/** A panel's context: the conversation it was opened from, and how to open another target in its place. */
type PanelContext = ComponentProps<Panel["component"]>["context"];
/** Someone in your history or your team's list who works at a company (usePeopleAt). */
type PersonAt = { key: string; name: string; headline: string; avatar: string };
/** One job in a profile's experience. */
type Job = NonNullable<NonNullable<PersonProfile["experience"]>[number]>;
/** A job still held, at a known company. */
type CurrentJob = Job & { company: NonNullable<Job["company"]> };
/** An error's kind (an EnrichError's), or "" for an error without one. */
function errorKind(error: unknown): string {
  const kind = fieldOf(error, "kind");
  return typeof kind === "string" ? kind : "";
}
/** The relay session Buzz gives plugins while the community is connected. */
type RelaySession = ReturnType<Context["relay"]["snapshot"]>["session"];
/** The filters one relay read takes. */
type RelayFilters = Parameters<RelaySession["read"]>[0];
/** A teammate's shared lookup that carries its full profile. */
type TeamLookupWithProfile = TeamLookup & { profile: PersonProfile };
/** How the owner's confirmation of an agent lookup ended: a choice, a failure to show it, or none in time. */
type ConfirmOutcome =
  | { ended: "timeout" | "cancelled" | "stopped"; choice?: undefined; error?: undefined }
  | { choice: string | undefined; ended?: undefined; error?: undefined }
  | { error: unknown; ended?: undefined; choice?: undefined };

export function apply(ctx: Context) {
  announceVersion();
  const doc = globalThis.document;
  if (doc?.head) {
    const sheet = doc.createElement("style");
    sheet.textContent = ENRICH_CSS;
    doc.head.appendChild(sheet);
    ctx.effect?.(() => () => sheet.remove());
  }
  const React = ctx.react;
  const h = React.createElement;
  const { useState, useSyncExternalStore, useRef, useEffect } = React;
  const storage = globalThis.localStorage;
  const history = createHistory(storage, { events: globalThis.window });
  const companyHistory = createCompanyHistory(storage, { events: globalThis.window });
  ctx.effect?.(() => () => { history.dispose(); companyHistory.dispose(); });
  // Lookups in flight or failed this session, by identifier key: { identifier, state: "loading" | "error", error,
  // refresh?, upgrade? }; upgrade marks the background ask for every section of a profile already shown.
  const pending = new Map<string, PendingLookup>();
  const pendingListeners = new Set<Listener>();
  let pendingVersion = 0;
  const notifyPending = () => { pendingVersion += 1; for (const listener of [...pendingListeners]) listener(); };
  const keyListeners = new Set<Listener>();
  let keyVersion = 0;
  const notifyKey = () => { keyVersion += 1; for (const listener of [...keyListeners]) listener(); };
  const settingsListeners = new Set<Listener>();
  let settingsVersion = 0;
  const notifySettings = () => { settingsVersion += 1; for (const listener of [...settingsListeners]) listener(); };
  function saveSetting(key: string, value: string) {
    try { storage?.setItem(key, value); } catch {}
    notifySettings();
  }
  // Stops the agent's confirmation notices when Buzz turns the plugin off or reloads it.
  const activation = new AbortController();
  ctx.effect?.(() => () => activation.abort());
  // Organization defaults changed (another document, or this one): settings that follow them are re-read at once.
  const settingsEvents = globalThis.window;
  if (typeof settingsEvents?.addEventListener === "function") {
    const onTeamDefaults = () => notifySettings();
    const onStorage = (event: Event) => { const key = storageEventKey(event); if (key === TEAM_DEFAULTS_STORAGE || key === null) notifySettings(); };
    settingsEvents.addEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
    settingsEvents.addEventListener("storage", onStorage);
    ctx.effect?.(() => () => {
      settingsEvents.removeEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
      settingsEvents.removeEventListener("storage", onStorage);
    });
  }

  // ---- Team lookups (see "Team lookups" above) ----
  // The relay session while the community is connected: viewer, outbox and reads.
  const relaySession = (): RelaySession | null => {
    try {
      const connection = ctx.relay?.snapshot?.();
      return connection?.status === "ready" && connection.session && typeof connection.session === "object" ? connection.session : null;
    } catch { return null; }
  };
  const readRelay = (session: RelaySession, filters: RelayFilters): Promise<readonly RelayEventLike[]> => (typeof session.readRemote === "function" ? session.readRemote(filters, { fresh: true }) : session.read(filters, { fresh: true }));
  // Profiles shared by teammates and opened here this session, by identifier key: { entry, pubkey, at }. Not in
  // the Personal history, which lists only this person's own lookups.
  const teamProfiles = new Map<string, TeamHeld>();
  // The Team list: { state: "idle" | "loading" | "ready" | "unavailable" | "off", rows, people }; "off" while team
  // sharing is turned off.
  let team: TeamState = { state: "idle", rows: [], indexes: [], people: new Map() };
  const teamListeners = new Set<Listener>();
  const setTeam = (next: Partial<TeamState>) => { team = { ...team, ...next }; for (const listener of [...teamListeners]) listener(); };

  /** Buzz names and pictures for these authors, cached for the session. Never throws. */
  async function readPeople(session: RelaySession, pubkeys: readonly string[]) {
    const missing = [...new Set(pubkeys)].filter((pubkey) => !team.people.has(pubkey));
    if (!missing.length) return team.people;
    try {
      const found = peopleFrom(await within(readRelay(session, [{ kinds: [0], authors: missing, limit: missing.length * 2 }]), TEAM_READ_TIMEOUT_MS, () => { throw new Error("timeout"); }));
      const people = new Map(team.people);
      for (const pubkey of missing) people.set(pubkey, found.get(pubkey) ?? { name: "", picture: "" });
      setTeam({ people });
    } catch {}
    return team.people;
  }
  function personName(pubkey: string, viewer: string | undefined) {
    if (pubkey === viewer) return "You";
    return team.people.get(pubkey)?.name || "A teammate";
  }

  /** Reads everyone's lookup lists into the Team list. Never throws. */
  async function readTeam() {
    if (!readTeamSharing(storage)) { setTeam({ state: "off" }); return; }
    const session = relaySession();
    if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) { setTeam({ state: "unavailable" }); return; }
    setTeam({ state: team.rows.length ? "ready" : "loading" });
    try {
      const indexes = await within(readRelay(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_INDEX_D], limit: 500 }]), TEAM_READ_TIMEOUT_MS, () => { throw new Error("timeout"); }) ?? [];
      const rows = teamRows(indexes);
      // The viewer's own name and picture too, for the You in All's Looked up by column.
      const viewer = session.viewer;
      await readPeople(session, [...rows.flatMap((row) => row.lookers.map((l) => l.pubkey)), ...(hex64(viewer) ? [viewer] : [])]);
      setTeam({ state: "ready", rows, indexes });
    } catch {
      setTeam({ state: team.rows.length ? "ready" : "unavailable" });
    }
  }

  /** A teammate's (or this person's own, from another computer) shared lookup with its full profile, newest first, or null. */
  async function findTeamLookup(identifier: IdentifierFields): Promise<TeamHeld | null> {
    if (!readTeamSharing(storage)) return null;
    const session = relaySession();
    if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) return null;
    // A slow relay must not hold up a lookup: after TEAM_READ_TIMEOUT_MS it goes to Enrich Layer instead.
    const events = await within(readRelay(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_LOOKUP_D + identifier.key], limit: 50 }]), TEAM_READ_TIMEOUT_MS, () => []);
    const found = (events ?? []).map(parseLookupEvent).filter((item): item is TeamLookupWithProfile => Boolean(item?.profile) && item?.key === identifier.key).sort((a, b) => b.at - a.at)[0];
    if (!found) return null;
    await readPeople(session, [found.pubkey]);
    return { entry: { key: found.key, kind: found.kind, value: found.value, label: found.label, at: found.at, profile: found.profile, ...(found.sections ? { sections: found.sections } : {}),
      ...(found.durationMs !== undefined ? { durationMs: found.durationMs } : {}) },
      pubkey: found.pubkey, at: found.at };
  }

  /** Shares one of this person's lookups with the community, then their updated list (private ones left out). Resolves to whether both were sent; never throws. */
  async function publishLookup(entry: PersonEntry, via: LookupVia) {
    const session = relaySession();
    const outbox = session?.outbox;
    try {
      if (!readTeamSharing(storage) || entry.private || typeof outbox?.send !== "function" || outbox.supports?.(TEAM_KIND) !== true) return false;
      await outbox.send(lookupEvent(entry, via));
      const index = indexEvent(history.list().filter((item): item is PersonEntry => Boolean(item.profile) && !item.private));
      await outbox.send(index);
      // The Team list shows this lookup at once, without waiting for a new read.
      const viewer = session?.viewer;
      if (team.state === "ready" && hex64(viewer)) {
        const indexes = [...(team.indexes ?? []).filter((event) => event.pubkey !== viewer), { ...index, pubkey: viewer, created_at: Math.floor(Date.now() / 1000) }];
        setTeam({ rows: teamRows(indexes), indexes });
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The one Enrich Layer lookup the page, the agent and Refresh share: the result goes to the Personal history and
   * to the team unless it is private. A failure is shown from `pending` and, when no profile is kept for the person, also
   * recorded in the history (never shared) so it outlives a reload; a failed Refresh keeps the profile already there.
   * A private lookup, and any later lookup or Refresh of a person kept private, is saved but never shared.
   */
  const backoff = createBackoff();
  async function enrich(identifier: IdentifierFields, { fresh = false, via = "page", private: isPrivate = false, upgrade = false }: { fresh?: boolean; via?: LookupVia; private?: boolean; upgrade?: boolean } = {}): Promise<PersonEntry> {
    pending.set(identifier.key, { identifier, state: "loading", refresh: fresh, ...(upgrade ? { upgrade: true } : {}) });
    notifyPending();
    try {
      const { profile, creditCost, durationMs } = await lookupPerson(ctx.host, readKey(storage), identifier, { backoff, fresh });
      const keepPrivate = isPrivate || history.get(identifier.key)?.private === true;
      const entry = history.put(identifier, profile, Date.now(), { creditCost, durationMs, private: keepPrivate });
      teamProfiles.delete(identifier.key);
      pending.delete(identifier.key);
      notifyPending();
      publishLookup(entry, via);
      return entry;
    } catch (error) {
      const failure = error instanceof EnrichError ? error : new EnrichError("service", String(fieldOf(error, "message") ?? error));
      pending.set(identifier.key, { identifier, state: "error", refresh: fresh, ...(upgrade ? { upgrade: true } : {}),
        error: { kind: failure.kind, message: failure.message, status: failure.status, retryAt: failure.retryAt, creditCost: failure.creditCost } });
      // A 409 (no fresh copy) answers a Refresh; it is not a lookup that failed.
      if (failure.kind !== "stale") history.fail(identifier, failure, Date.now(), { private: isPrivate || history.get(identifier.key)?.private === true });
      notifyPending();
      throw failure;
    }
  }

  /**
   * Find before asking: the Personal history, then the team's shared lookups, then Enrich Layer (kept private when
   * `private`; reading what is already there shares nothing). A copy looked up before Enrich asked for every optional
   * section (no ALL_SECTIONS) is asked again (any cached age) and stands in only if that fails. Resolves to
   * { entry, source: "history" | "team" | "api", by? } where by is { pubkey, at } for a teammate's lookup.
   *
   * With `background` (a click), an older copy answers at once and is asked again behind it (upgradeInBackground);
   * the agent waits for the full profile instead. A failed ask again is never shown over the copy that stands in.
   */
  async function lookup(identifier: IdentifierFields, { via = "page", private: isPrivate = false, background = false }: { via?: LookupVia; private?: boolean; background?: boolean } = {}): Promise<LookupResult> {
    const own = history.get(identifier.key);
    const held = own?.profile ? null : teamProfiles.get(identifier.key);
    let older: LookupResult | null = own?.profile ? { entry: own, source: "history" } : held ? { entry: held.entry, source: "team", by: held } : null;
    if (!older) {
      const searching: PendingLookup = { identifier, state: "loading" };
      pending.set(identifier.key, searching);
      notifyPending();
      try { older = await earlierLookup(identifier); } catch { older = null; }
      if (older && pending.get(identifier.key) === searching) {
        pending.delete(identifier.key);
        notifyPending();
      }
    }
    if (older?.entry.sections === ALL_SECTIONS) return older;
    if (older && background) {
      upgradeInBackground(identifier, older, { via, private: isPrivate });
      return older;
    }
    upgraded.add(identifier.key);
    try {
      return { entry: await enrich(identifier, { via, private: isPrivate, upgrade: Boolean(older) }), source: "api" };
    } catch (error) {
      if (!older) throw error;
      // The older copy stands in; a failed ask again is not shown as a failed row.
      if (older.source === "team") history.forgetFailure(identifier.key);
      return older;
    }
  }
  /** Asks Enrich Layer once for every section of an older copy already shown, which is swapped in when it comes. */
  function upgradeInBackground(identifier: IdentifierFields, older: LookupResult, { via = "page", private: isPrivate = false }: { via?: LookupVia; private?: boolean } = {}) {
    if (upgraded.has(identifier.key) || pending.get(identifier.key)?.state === "loading" || !readKey(storage)) return;
    upgraded.add(identifier.key);
    const asked = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label };
    enrich(asked, { via, private: isPrivate, upgrade: true }).catch(() => { if (older.source === "team") history.forgetFailure(identifier.key); });
  }
  // Lookups from before every optional section was asked for, already asked again this session (once each).
  const upgraded = new Set<string>();
  /** Shares a private lookup with the team on request: marks it shared and publishes it once. */
  async function shareLookup(key: string) {
    const entry = history.share(key);
    return entry ? publishLookup(entry, "page") : false;
  }
  // The page's Private switch: off by default, never stored; it covers the next page lookup only.
  let privateMode = false;

  /** A lookup already here or shared by the team, without asking Enrich Layer, or null. Never throws. */
  async function earlierLookup(identifier: IdentifierFields): Promise<LookupResult | null> {
    const own = history.get(identifier.key);
    if (own?.profile) return { entry: own, source: "history" };
    const held = teamProfiles.get(identifier.key);
    if (held) return { entry: held.entry, source: "team", by: held };
    let found: TeamHeld | null = null;
    try { found = await findTeamLookup(identifier); } catch {}
    if (!found) return null;
    teamProfiles.set(identifier.key, found);
    // The team's copy stands in for a failure recorded earlier.
    history.forgetFailure(identifier.key);
    notifyPending();
    return { entry: found.entry, source: "team", by: found };
  }
  /** What the agent says about where a result came from: "From Dana's lookup on Dec 4, 2026; no new Enrich Layer request". */
  function agentSource(result: LookupResult) {
    const none = "; no new Enrich Layer request";
    if (result.source === "history") return `From the owner's Enrich Layer history (looked up ${dayOf(result.entry.at)})${none}`;
    if (result.source === "team") {
      const name = personName(result.by.pubkey, relaySession()?.viewer);
      return `From ${name === "You" ? "the owner's own" : `${name}'s`} lookup on ${dayOf(result.by.at)}, shared in their Buzz community${none}`;
    }
    return `Enrich Layer, a new lookup; ${savedText(result.entry)}`;
  }
  function savedText(entry: Readonly<{ private?: boolean }>) {
    if (!readTeamSharing(storage)) return "saved to the owner's history only (team sharing is off)";
    return entry.private ? "saved to the owner's history only, private (not shared with their Buzz community)" : "saved to the owner's history and shared with their Buzz community";
  }
  /** "From Dana's lookup · Dec 3, 2026" or "From your history". */
  function sourceNote(result: Readonly<{ source: "history" | "api"; by?: undefined } | { source: "team"; by: SharedBy }>) {
    if (result.source === "history") return "From your history";
    if (result.source !== "team") return "";
    const name = personName(result.by.pubkey, relaySession()?.viewer);
    return name === "You" ? `From your lookup · ${dayOf(result.by.at)}` : `From ${name}'s lookup · ${dayOf(result.by.at)}`;
  }

  /**
   * Asks the person with Buzz's notice before the agent spends credits. Resolves to true for "Look up"; otherwise to
   * the reason nothing was looked up, for the agent to pass on. "Look up" is the only yes: Cancel, dismissing it, a
   * two-minute wait, the call being cancelled or the plugin being turned off all refuse, and a late "Look up" does
   * nothing.
   */
  async function confirmAgentLookup(client: ToolClient | undefined, identifier: IdentifierFields, refresh: boolean): Promise<true | string> {
    const howToSkip = "The owner can look this person up on the Enrich Layer page, or turn off \"Ask before my agent looks someone up\" in Enrich Layer's Settings.";
    let notices: unknown;
    try { notices = ctx.reflect?.get?.("notices"); } catch { notices = undefined; }
    if (!isNotices(notices)) return `This Buzz cannot ask the owner to confirm a lookup, so nothing was looked up. ${howToSkip}`;
    client?.signal?.throwIfAborted?.();
    if (activation.signal.aborted) return "Enrich Layer was turned off or updated. Nothing was looked up.";
    const content = {
      title: `Look up ${identifier.label} with Enrich Layer?`,
      description: `Your agent asked${refresh ? " for fresh data" : ""}. This uses credits from your Enrich Layer account.`,
      actions: [{ id: "cancel", label: "Cancel" }, { id: "lookup", label: "Look up", prominent: true }],
    };
    const dismiss = new AbortController();
    let decide: (outcome: ConfirmOutcome) => void;
    const decided = new Promise<ConfirmOutcome>((resolve) => { decide = resolve; });
    const timer = setTimeout(() => decide({ ended: "timeout" }), CONFIRM_TIMEOUT_MS);
    const cancelled = () => decide({ ended: "cancelled" });
    const stopped = () => decide({ ended: "stopped" });
    client?.signal?.addEventListener?.("abort", cancelled, { once: true });
    activation.signal.addEventListener("abort", stopped, { once: true });
    Promise.resolve().then(() => notices.show(content, { signal: dismiss.signal })).then((choice) => decide({ choice }), (error) => decide({ error }));
    let outcome: ConfirmOutcome;
    try {
      outcome = await decided;
    } finally {
      clearTimeout(timer);
      client?.signal?.removeEventListener?.("abort", cancelled);
      activation.signal.removeEventListener("abort", stopped);
      dismiss.abort(); // closes the notice if it is still open
    }
    client?.signal?.throwIfAborted?.();
    if (outcome.ended === "stopped") return "Enrich Layer was turned off or updated before the owner answered. Nothing was looked up.";
    if (outcome.ended === "timeout") return `The owner did not answer within two minutes, so nothing was looked up. ${howToSkip}`;
    if (outcome.error || outcome.choice !== "lookup") return "The owner did not allow this lookup (Cancel or dismissed). Nothing was looked up. Do not ask again unless the owner asks.";
    return true;
  }

  const agents: HostAgents | undefined = ctx.agents;
  agents?.addInstructions?.({
    id: "enrich-tools",
    text: "When the owner asks to enrich or look up a contact by profile URL or email address " +
      "(for example \"enrich this contact jane@acme.com\"), call enrich_contact with that identifier exactly as given. " +
      "It answers from the owner's history or a teammate's earlier lookup when there is one; tell the owner where the result came from (its `source`). " +
      "If it returns status \"needs-confirmation\", nothing was looked up: tell the owner its `message` and do not call it again for that person unless the owner asks. " +
      "Pass refresh: true only when the owner explicitly asks for fresh or updated data about that person. " +
      "Pass private: true when the owner asks to look someone up privately or without sharing it with the team. " +
      "Do not look up people the owner did not name. " +
      "enrich_contact returns the person's full profile. Unless the owner asks for something narrower, answer with a full summary: " +
      "current role, company and location; career history with companies, titles and dates; education; skills and career insight; " +
      "contact details (emails with their type, phone numbers, social links) when present; and notable recent activity. " +
      "Answer follow-up questions about the same person from the profile already returned in this conversation, without calling enrich_contact again. " +
      "When the owner asks to enrich or look up a company by name or website, call enrich_company; pass full: true when they want its full profile " +
      "(a website with one matching company gets it by default) and summarize what it does, its size and growth, offices, funding and notable companies around it.",
  });
  ctx.agents?.addTool?.({
    name: "enrich_contact",
    description: "Enrich Layer: look up one person by profile URL or email address. " +
      "Returns the full profile (experience, education, skills and career insight, contact details, certifications, " +
      "accomplishments, languages, developer profile, the newest 20 posts and the rest), and `source`: where the result came from. It checks the owner's " +
      "history first, then the lookups their Buzz community shared, and answers from those with no Enrich Layer request; only " +
      "someone nobody has looked up is requested from Enrich Layer, saved to the owner's history and, unless the owner turned off team sharing, shared with the community. " +
      "Unless the owner turned off \"Ask before my agent looks someone up\", a new Enrich Layer request first asks the owner in Buzz; if they do not allow it the tool returns " +
      "{ status: \"needs-confirmation\", message } and nothing was looked up. " +
      "With refresh: true it always asks Enrich Layer for freshly fetched data (use only when the owner asks for fresh or updated data). " +
      "With private: true a new lookup is saved to the owner's history only and not shared with the community (use when the owner asks for a private lookup). " +
      "Contact details and posts are never shared with the community: a teammate's lookup comes without them (see `note`).",
    inputSchema: {
      type: "object",
      properties: {
        identifier: { type: "string", description: "A profile URL (one whose path is /in/<name>) or an email address" },
        refresh: { type: "boolean", default: false, description: "Ask Enrich Layer for freshly fetched data instead of an earlier lookup. Only when the owner explicitly asks for fresh or updated data." },
        private: { type: "boolean", default: false, description: "Keep a new lookup off the team: saved to the owner's history only, not shared with their Buzz community. When the owner asks to look someone up privately or without sharing." },
      },
      required: ["identifier"],
      additionalProperties: false,
    },
    async call(client, _context, args) {
      const identifier = parseIdentifier(args?.identifier);
      if (identifier.error) throw new Error(`Enrich Layer: ${identifier.error}`);
      if (!readKey(storage)) throw new Error("Enrich Layer: the owner has not added an Enrich Layer API key. They can add it on the Enrich Layer page. Nothing was looked up.");
      const isPrivate = args?.private === true;
      const answer = (result: Readonly<{ entry: PersonEntry; source?: LookupResult["source"] }>, source: string) => {
        const note = result.source === "team"
          ? "Contact details and recent posts are only in the copy of whoever looked this person up. If the owner wants them, call enrich_contact with refresh: true."
          : result.entry.activitiesTrimmed ? "Older posts were not kept in the owner's history. If the owner wants them, call enrich_contact with refresh: true." : undefined;
        const profile = agentProfile(result.entry.profile, identifier);
        return JSON.stringify({ ...(isRecord(profile) ? profile : {}), source, ...(note ? { note } : {}) });
      };
      try {
        // Ask before my agent looks someone up: a profile already in the history (or a complete one the team shared)
        // answers without asking and without a new request; anything that would use credits asks the person first.
        if (readAskAgent(storage)) {
          if (args?.refresh !== true) {
            const ready = await earlierLookup(identifier).catch(() => null);
            if (ready && (ready.source === "history" || ready.entry.sections === ALL_SECTIONS)) return answer(ready, agentSource(ready));
          }
          const allowed = await confirmAgentLookup(client, identifier, args?.refresh === true);
          if (allowed !== true) return JSON.stringify({ status: "needs-confirmation", identifier: identifier.label, message: allowed });
        }
        if (args?.refresh === true) {
          // As the panel's Refresh: a freshly fetched profile, saved and shared; a 409 answers with the copy already there.
          try {
            const entry = await enrich(identifier, { fresh: true, via: "agent", private: isPrivate });
            return answer({ entry }, `Enrich Layer, freshly fetched just now; ${savedText(entry)}`);
          } catch (error) {
            if (errorKind(error) !== "stale") throw error;
            const kept = await earlierLookup(identifier);
            if (!kept) throw error;
            return answer(kept, `No fresh copy available from Enrich Layer just now; this is ${agentSource(kept).replace(/^From /, "from ").replace(/; no new Enrich Layer request$/, "")}`);
          }
        }
        const result = await lookup(identifier, { via: "agent", private: isPrivate });
        return answer(result, agentSource(result));
      } catch (error) {
        const state = ERROR_STATES[errorKind(error)];
        const accountProblem = ACCOUNT_PROBLEMS.includes(errorKind(error));
        // A 409's own text suggests raising maxAgeSeconds, which the owner cannot do; our advice stands alone.
        // (Every account problem and stale have a state, so `state?.` only satisfies the types.)
        const reason = accountProblem ? `${state?.title}: ${fieldOf(error, "message")}`
          : errorKind(error) === "stale" ? `${state?.title}. ${state?.advice}`
            : `${state ? `${state.title}. ` : ""}${fieldOf(error, "message") ?? error}`;
        throw new Error(`Enrich Layer: ${reason}`, { cause: error });
      }
    },
  });

  // Company searches this session, by company key, for every link, panel and page showing that company:
  // { state: "loading" } while one runs (from a link, a panel, the page or the agent), then { state: "failed", title,
  // message }, or, for a link's or a panel's search, { state: "ready", company, durationMs } or { state: "missing",
  // message, closest }. A company found is also kept in the company history.
  const companySearches = new Map<string, CompanySearch>();
  const companySearchListeners = new Set<Listener>();
  let companySearchVersion = 0;
  const notifyCompanySearches = () => { companySearchVersion += 1; for (const listener of [...companySearchListeners]) listener(); };
  function setCompanySearch(key: string, value: CompanySearch | null) {
    if (value) companySearches.set(key, value); else companySearches.delete(key);
    notifyCompanySearches();
  }
  /**
   * One company search, the exact website match first; saves the first result to the company history when `save`.
   * Shown as searching wherever its company is shown; `settle` gives the state kept once it is done (none by default).
   */
  async function findCompanies(query: CompanyQuery, { save = false, settle }: { save?: boolean; settle?: (result: CompanySearchResult) => CompanySearch } = {}): Promise<CompanySearchResult> {
    const searching: CompanySearch = { state: "loading" };
    const current = () => companySearches.get(query.key) === searching;
    setCompanySearch(query.key, searching);
    try {
      const result = await searchCompanies(ctx.host, readKey(storage), query);
      for (const company of result.companies) if (!company.pageUrl) companyWithoutPage.add(companyEntryKey(company));
      if (save && result.companies[0] && !result.closestByName) companyHistory.put(result.companies[0], Date.now(), { durationMs: result.durationMs });
      if (current()) setCompanySearch(query.key, settle ? settle(result) : null);
      return result;
    } catch (error) {
      const known = ERROR_STATES[errorKind(error)] ?? ERROR_STATES.service;
      if (current()) setCompanySearch(query.key, { state: "failed", title: known.title, message: known.advice });
      throw error;
    }
  }
  // Each company key's latest search from searchCompanyKey, so a second caller waits for the one running.
  const companySearchRuns = new Map<string, Promise<CompanySearch | undefined>>();
  /**
   * A link's or a panel's search for one company key (a website: the logo endpoint, then Company Search), unless one
   * is running: its match is kept in the company history; nothing found is told apart from a failed search. Resolves,
   * never rejects, to the search's outcome (companySearches') once it ends.
   */
  function searchCompanyKey(key: string): Promise<CompanySearch | undefined> {
    const running = companySearchRuns.get(key);
    if (running && companySearches.get(key)?.state === "loading") return running;
    const query = parseCompanyQuery(key.replace(/^company:/, ""));
    if (query.error) { setCompanySearch(key, { state: "missing", message: query.error }); return Promise.resolve(companySearches.get(key)); }
    const run = findCompanies(query, { settle: ({ companies: found, durationMs, closestByName }) => {
      const match = closestByName ? null : query.domain ? found[0] : found.find((company) => company.name.toLowerCase() === query.name.toLowerCase()) ?? found[0];
      if (match) {
        companyHistory.put(match, Date.now(), { durationMs });
        return { state: "ready", company: match, durationMs };
      }
      return { state: "missing", message: query.domain ? `No company with the website ${query.domain} was found.` : `No company named ${query.name} was found.`,
        closest: closestByName ? found.slice(0, 5).map((company) => join(company.name, companyDomain(company))) : [] };
    } }).catch(() => {}).then(() => companySearches.get(key)); // a failure is kept in companySearches
    companySearchRuns.set(key, run);
    return run;
  }

  // ---- Company profiles (the Company API, 1 credit each) ----
  // Company profiles in flight or failed this session, by company key: { state: "loading" | "error", error?, refresh? }.
  const companyPending = new Map<string, CompanyPending>();
  // Company profiles shared by teammates and opened here this session, by company key: parseCompanyLookupEvent's.
  const teamCompanies = new Map<string, TeamCompanyLookup>();
  // Companies opened to be enriched ([Enrich], a search result, a similar company): their panel gets the full profile
  // once the free search has found them, even when it asked once already this session. Any panel showing a summary
  // without the full profile asks for it once. Each maps to { private }: the page's Private switch when it was opened.
  const companyWanted = new Map<string, { private: boolean }>();
  // Companies whose panel has asked for the full profile once this session (opened again, they ask only on Retry or
  // Enrich), and companies a free search this session found without a company page.
  const companyUpgradeTried = new Set<string>();
  const companyWithoutPage = new Set<string>();
  const setCompanyPending = (key: string, value: CompanyPending | null) => { if (value) companyPending.set(key, value); else companyPending.delete(key); notifyPending(); };

  /** A teammate's shared profile of this company, newest first, or null. Never throws. */
  async function findTeamCompany(key: string): Promise<TeamCompanyLookup | null> {
    if (!readTeamSharing(storage)) return null;
    const session = relaySession();
    if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) return null;
    try {
      const events = await within(readRelay(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_LOOKUP_D + key], limit: 50 }]), TEAM_READ_TIMEOUT_MS, () => []);
      const found = (events ?? []).map(parseCompanyLookupEvent).filter((item): item is TeamCompanyLookup => item?.key === key && !item.summarized).sort((a, b) => b.at - a.at)[0];
      if (!found) return null;
      await readPeople(session, [found.pubkey]);
      return found;
    } catch { return null; }
  }
  /** Shares one company profile with the community unless it is private or sharing is off. Never throws. */
  async function publishCompany(entry: CompanyEntry, via: LookupVia) {
    const outbox = relaySession()?.outbox;
    try {
      if (!readTeamSharing(storage) || entry.private || !entry.profile || typeof outbox?.send !== "function" || outbox.supports?.(TEAM_KIND) !== true) return false;
      const input = companyLookupEvent(entry, via);
      if (!input) return false;
      await outbox.send(input);
      return true;
    } catch { return false; }
  }
  /**
   * Asks the Company API for one company's full profile (its page URL from the free search): saved in the company
   * history and shared unless private. A failure is shown from companyPending; a failed Refresh keeps the profile.
   */
  async function enrichCompany(company: Company, { fresh = false, via = "page", private: isPrivate = false }: { fresh?: boolean; via?: LookupVia; private?: boolean } = {}): Promise<CompanyEntry> {
    const key = companyEntryKey(company);
    if (!company.pageUrl) throw new EnrichError("not-found", "Enrich Layer has no company page for this company, so only the free summary is available.");
    setCompanyPending(key, { state: "loading", refresh: fresh });
    try {
      const { profile, creditCost, durationMs } = await lookupCompanyProfile(ctx.host, readKey(storage), company.pageUrl, { backoff, fresh });
      const keepPrivate = isPrivate || companyHistory.get(key)?.private === true;
      const entry = companyHistory.putProfile(company, profile, Date.now(), { creditCost, durationMs, private: keepPrivate });
      teamCompanies.delete(key);
      setCompanyPending(key, null);
      publishCompany(entry, via);
      return entry;
    } catch (error) {
      const failure = error instanceof EnrichError ? error : new EnrichError("service", String(fieldOf(error, "message") ?? error));
      setCompanyPending(key, { state: "error", refresh: fresh, error: { kind: failure.kind, message: failure.message, status: failure.status, retryAt: failure.retryAt, creditCost: failure.creditCost } });
      throw failure;
    }
  }
  /**
   * Find before asking, as for a person: this computer's company history, then the team's shared profile, then the
   * Company API. Resolves to { entry, source: "history" | "team" | "api", by? } (by: the teammate's { pubkey, at }).
   */
  async function lookupCompany(company: Company, { via = "page", private: isPrivate = false }: { via?: LookupVia; private?: boolean } = {}): Promise<CompanyLookupResult> {
    const key = companyEntryKey(company);
    const own = companyHistory.get(key);
    if (companyEnriched(own)) return { entry: own, source: "history" };
    const held = teamCompanies.get(key) ?? await findTeamCompany(key);
    if (held) {
      teamCompanies.set(key, held);
      notifyPending();
      return { entry: { key, at: held.at, company: { ...held.company, pageUrl: company.pageUrl || held.company.pageUrl }, profile: held.profile, profileAt: held.at,
        ...(held.durationMs !== undefined ? { profileDurationMs: held.durationMs } : {}) }, source: "team", by: held };
    }
    return { entry: await enrichCompany(company.pageUrl ? company : await findCompanyPage(company), { via, private: isPrivate }), source: "api" };
  }
  /**
   * The company page URL of a summary saved without one (before 1.17.0): the free search again, for its website (else
   * its name), kept in the company history; shown as loading its full profile. With none found, the company joins
   * companyWithoutPage and this throws not-found; a failed search is shown from companyPending, with Retry.
   */
  async function findCompanyPage(company: Company): Promise<Company> {
    const key = companyEntryKey(company);
    const none = () => new EnrichError("not-found", "Enrich Layer has no company page for this company, so only the free summary is available.");
    if (companyWithoutPage.has(key)) throw none();
    setCompanyPending(key, { state: "loading" });
    let match: Company | null | undefined = null;
    try {
      const query = parseCompanyQuery(companyDomain(company) || company.name);
      const { companies, closestByName }: Pick<CompanySearchResult, "companies" | "closestByName"> = query.error ? { companies: [] } : await searchCompanies(ctx.host, readKey(storage), query);
      match = closestByName ? null : companies.find((item) => companyEntryKey(item) === key)
        ?? (query.domain ? companies[0] : companies.find((item) => companyNameKey(item.name) === companyNameKey(company.name)));
    } catch (error) {
      const failure = error instanceof EnrichError ? error : new EnrichError("service", String(fieldOf(error, "message") ?? error));
      setCompanyPending(key, { state: "error", error: { kind: failure.kind, message: failure.message, status: failure.status, retryAt: failure.retryAt, creditCost: failure.creditCost } });
      throw failure;
    }
    if (!match?.pageUrl) {
      companyWithoutPage.add(key);
      setCompanyPending(key, null);
      throw none();
    }
    companyHistory.setPageUrl(key, match.pageUrl);
    return { ...company, pageUrl: match.pageUrl };
  }
  // Lookups started from a bracket ([Enrich] after a link or on the line under a message), by key, which reads
  // [Enriching…] from the click until the whole lookup has ended (a company: its free search and its full profile).
  // Kept after it: "failed" (Retry), or "answered" (View: no company found, or no company page, told in its panel).
  const bracketRuns = new Map<string, BracketRun>();
  /** Runs one bracket's lookup (`work` resolves to "answered" or nothing, or throws), unless one is running. */
  function runFromBracket(key: string, work: () => Promise<unknown>) {
    if (bracketRuns.get(key) === "running") return;
    bracketRuns.set(key, "running");
    notifyPending();
    const settle = (outcome: BracketRun | null) => { if (outcome) bracketRuns.set(key, outcome); else bracketRuns.delete(key); notifyPending(); };
    Promise.resolve().then(work).then((outcome) => settle(outcome === "answered" ? "answered" : null), () => settle("failed"));
  }
  /**
   * A company link's lookup, start to finish: the free search unless the company history has it, then the full
   * profile (lookupCompany: the history, the team's, else the Company API), never shared as private. Resolves to
   * "answered" when there is no full profile to get (nothing found, no company page); a failure throws.
   */
  async function enrichCompanyKey(key: string): Promise<"answered" | undefined> {
    let entry: Pick<CompanyEntry, "key" | "company" | "profile" | "sections"> | undefined = companyEntryFor(companyHistory.list(), key);
    if (!entry) {
      const found = await searchCompanyKey(key);
      if (found?.state === "failed") throw new EnrichError("service", found.message ?? "The company search failed.");
      if (found?.state !== "ready") return "answered";
      entry = companyEntryFor(companyHistory.list(), key) ?? { key: companyEntryKey(found.company), company: found.company };
    }
    if (companyEnriched(entry) || teamCompanies.has(entry.key)) return undefined;
    // A panel opened meanwhile (the link menu) does not ask again.
    companyUpgradeTried.add(entry.key);
    try {
      await lookupCompany(entry.company, { via: "page" });
    } catch (error) {
      if (errorKind(error) === "not-found") return "answered";
      throw error;
    }
    return undefined;
  }
  /** Shares a private company profile with the team on request. */
  async function shareCompany(key: string) {
    const entry = companyHistory.share(key);
    return entry ? publishCompany(entry, "page") : false;
  }
  ctx.agents?.addTool?.({
    name: "enrich_company",
    description: "Enrich Layer: find a company by name or website domain and, with full: true, get its full profile. " +
      "The search is free (Company Search) and returns up to 10 matches with name, website domain (and other domains), industry, employee count and location. " +
      "For a domain, only companies with that domain are returned, the exact match first; when none has it, companies is empty and " +
      "closestByName lists the companies with the site's name instead. " +
      "full (default: true when a website has exactly one matching company, else false) also returns `profile`, the first match's full company profile " +
      "(description, details, headcount and growth, offices, funding, acquisitions and exits, similar companies, the newest 20 posts and the rest) and `source`. " +
      "A profile already in the owner's history or shared by their Buzz community answers with no new Enrich Layer request. " +
      "With refresh: true the profile is freshly fetched (only when the owner asks for fresh or updated data); with private: true a new profile is not shared with the community.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "A company name (\"Acme\") or its website domain (\"acme.com\")" },
        full: { type: "boolean", description: "Also get the first match's full company profile. Default: true for a website with exactly one matching company." },
        refresh: { type: "boolean", default: false, description: "Ask Enrich Layer for a freshly fetched company profile. Only when the owner explicitly asks for fresh or updated data." },
        private: { type: "boolean", default: false, description: "Keep a new company profile off the team: saved to the owner's history only. When the owner asks for a private lookup." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    async call(_client, _context, args) {
      const query = parseCompanyQuery(args?.query);
      if (query.error) throw new Error(`Enrich Layer: ${query.error}`);
      if (!readKey(storage)) throw new Error("Enrich Layer: the owner has not added an Enrich Layer API key. They can add it on the Enrich Layer page. Nothing was looked up.");
      let found;
      try {
        found = await findCompanies(query, { save: Boolean(query.domain) });
      } catch (error) {
        throw new Error(`Enrich Layer: ${fieldOf(error, "message") ?? error}`);
      }
      const { companies, closestByName } = found;
      const list = companies.slice(0, 10).map(({ logoUrl: _logo, pageUrl: _page, ...company }) => company);
      if (closestByName) {
        return JSON.stringify({ query: query.label, companies: [], closestByName: list,
          message: `No company with the website ${query.domain} was found. closestByName lists companies named ${query.name}; none has that website.` });
      }
      const result = { query: query.label, companies: list,
        ...(list.length ? {} : { message: query.domain ? `No company with the website ${query.domain} was found.` : `No company named ${query.name} was found.` }) };
      const full = typeof args?.full === "boolean" ? args.full : Boolean(query.domain) && companies.length === 1;
      if (!full || !companies[0]) return JSON.stringify(result);
      const company = companies[0];
      if (!company.pageUrl) return JSON.stringify({ ...result, profileMessage: `Enrich Layer has no company page for ${company.name}, so no full profile is available; companies has its free summary.` });
      const answer = (looked: CompanyLookupResult, source: string) => JSON.stringify({ ...result, profile: agentCompany(looked.entry.profile, looked.entry.company), source,
        ...(looked.source === "team" ? { note: "The company's emails, phone numbers and posts are only in the copy of whoever looked it up. Call enrich_company with refresh: true if the owner wants them." } : {}) });
      try {
        const key = companyEntryKey(company);
        const isPrivate = args?.private === true;
        if (args?.refresh === true) {
          try {
            const entry = await enrichCompany(company, { fresh: true, via: "agent", private: isPrivate });
            return answer({ entry, source: "api" }, `Enrich Layer, freshly fetched just now; ${savedText(entry)}`);
          } catch (error) {
            const kept = errorKind(error) === "stale" ? companyHistory.get(key) : null;
            if (!kept?.profile) throw error;
            return answer({ entry: kept, source: "history" }, `No fresh copy available from Enrich Layer just now; this is the owner's earlier lookup (${dayOf(kept.profileAt ?? kept.at)})`);
          }
        }
        const looked = await lookupCompany(company, { via: "agent", private: isPrivate });
        return answer(looked, companySource(looked));
      } catch (error) {
        const state = companyErrorState(errorKind(error));
        const reason = ACCOUNT_PROBLEMS.includes(errorKind(error)) ? `${state.title}: ${fieldOf(error, "message")}` : `${state.title}. ${errorKind(error) === "stale" ? state.advice : fieldOf(error, "message") ?? error}`;
        throw new Error(`Enrich Layer: ${reason}`, { cause: error });
      }
    },
  });
  /** Where a company profile came from, for the agent. */
  function companySource(result: CompanyLookupResult) {
    if (result.source === "history") return `From the owner's Enrich Layer history (looked up ${dayOf(result.entry.profileAt ?? result.entry.at)}); no new Enrich Layer request`;
    if (result.source === "team") {
      const name = personName(result.by.pubkey, relaySession()?.viewer);
      return `From ${name === "You" ? "the owner's own" : `${name}'s`} lookup on ${dayOf(result.by.at)}, shared in their Buzz community; no new Enrich Layer request`;
    }
    return `Enrich Layer, a new lookup; ${savedText(result.entry)}`;
  }

  const panels: HostPanels | undefined = ctx.panels;
  const navigation: HostNavigation | undefined = ctx.navigation;
  const panelUi = (() => { try { return panels?.ui; } catch { return undefined; } })();
  const canPanel = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function";
  const subscribeHistory = (listener: Listener) => history.subscribe(listener);
  const subscribePending = (listener: Listener) => { pendingListeners.add(listener); return () => pendingListeners.delete(listener); };
  const subscribeKey = (listener: Listener) => { keyListeners.add(listener); return () => keyListeners.delete(listener); };
  const subscribeCompanies = (listener: Listener) => companyHistory.subscribe(listener);
  /**
   * A company key's entry in the company history: by its key, else a company with that domain among its domains (the
   * history keeps a company under its resolved domain), else one with its registrable domain (app.acme.com → acme.com).
   */
  function companyEntryFor(companies: readonly CompanyEntry[], key: string): CompanyEntry | undefined {
    const exact = companies.find((item) => item.key === key);
    const domain = exact || typeof key !== "string" || !key.startsWith("company:") ? null : websiteDomain(key.slice("company:".length));
    if (!domain) return exact;
    const registrable = registrableDomain(domain);
    return companies.find((item) => companyHasDomain(item.company, domain))
      ?? (registrable !== domain ? companies.find((item) => companyHasDomain(item.company, registrable)) : undefined);
  }
  function useCompanies() {
    useSyncExternalStore(subscribeCompanies, () => companyHistory.list());
    return companyHistory.list();
  }
  const subscribeCompanySearches = (listener: Listener) => { companySearchListeners.add(listener); return () => companySearchListeners.delete(listener); };
  /** This session's search for one company key (see companySearches), or undefined. */
  function useCompanySearch(key: string) {
    useSyncExternalStore(subscribeCompanySearches, () => companySearchVersion);
    return companySearches.get(key);
  }
  /** Clear history: people and companies, with this session's lookups and searches. */
  function clearHistory() {
    history.clear();
    companyHistory.clear();
    pending.clear();
    companySearches.clear();
    bracketRuns.clear();
    notifyPending();
    notifyCompanySearches();
  }
  function useHistory() {
    useSyncExternalStore(subscribeHistory, () => history.list());
    useSyncExternalStore(subscribePending, () => pendingVersion);
    return history.list();
  }
  /** A lookup's state: in flight or failed this session, else a failure recorded in the history (kept across reloads). */
  function lookupState(key: string, stored: HistoryEntry | null | undefined): PendingLookup | undefined {
    return pending.get(key) ?? (stored && !stored.profile ? { identifier: stored, state: "error", error: stored.error } : undefined);
  }
  /** Asks Enrich Layer again for a failed lookup; success replaces the failure, a failure is shown where it was. */
  function retry(identifier: IdentifierFields) {
    enrich({ key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label }).catch(() => {});
  }
  // Buzz's own controls (docs/plugin-authoring-guide.md "UI"; src/features/plugin-ui/contract.ts, the same at v1.0.11
  // and v1.0.12-preview.5): an optional service, so a host without it gets the plugin's own markup below.
  const hostUi = ((): PluginUi | null => {
    try { const ui: unknown = ctx.reflect?.get?.("ui"); return isPluginUi(ui) ? ui : null; } catch { return null; }
  })();
  const HostMenu = typeof hostUi?.Menu === "function" ? hostUi.Menu : null;
  /**
   * A text button: Buzz's Button (variant prominent, subtle, ghost or destructive), wrapped in a span when it needs our
   * class or a data-* hook, which the host's Button does not take; else our own capsule.
   */
  function Button({ variant = "subtle", size = "sm", type = "button", disabled = false, onClick, title, label, form, className, hook, children }: ButtonProps) {
    if (hostUi) {
      const button = h(hostUi.Button, { variant, size, type, disabled, form, title, "aria-label": label, onClick: onClick && (() => onClick()) }, children);
      return className || hook ? h("span", { className: `el-enrich-host-button${className ? ` ${className}` : ""}`, ...hook }, button) : button;
    }
    return h("button", { type, form, disabled, title, "aria-label": label, onClick, className: `el-enrich-button${className ? ` ${className}` : ""}`,
      "data-variant": variant === "destructive" ? "danger" : variant === "subtle" ? undefined : variant, ...hook }, children);
  }
  /**
   * What a panel shows while it has nothing to show yet: the full-colour logomark, its layers working, and Enriching
   * with moving dots; `inline` under a company's free summary while its full profile is fetched. Its accessible name
   * is Enriching <identifier>.
   */
  function EnrichingLoader({ label, inline = false, hook }: { label: string; inline?: boolean; hook?: DataHook }) {
    return h("div", { className: "el-enrich-loader", role: "status", "aria-label": `Enriching ${label}`, "data-inline": inline ? "" : undefined, ...hook },
      h("svg", { className: "el-enrich-loader-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" },
        LOGOMARK_COLOUR_LAYERS.map((layer, i) => h("g", { key: i, className: "el-enrich-loader-layer" }, layer.map(([tag, attrs], j) => h(tag, { key: j, ...attrs }))))),
      h("p", { "aria-hidden": "true" }, "Enriching", h("span", { className: "el-enrich-loader-static" }, "…"),
        h("span", { className: "el-enrich-loader-dots" }, h("span"), h("span"), h("span"), h("span"))));
  }
  function RetryButton({ identifier, apiKey, className }: { identifier: IdentifierFields; apiKey: string; className?: string }) {
    return h(Button, { className, hook: { "data-retry": "" }, disabled: !apiKey, label: `Retry ${identifier.label}`,
      title: apiKey ? "Ask Enrich Layer again" : "Add your Enrich Layer API key to retry", onClick: () => retry(identifier) }, "Retry");
  }
  function useKey() {
    useSyncExternalStore(subscribeKey, () => keyVersion);
    return readKey(storage);
  }
  const subscribeSettings = (listener: Listener) => { settingsListeners.add(listener); return () => settingsListeners.delete(listener); };
  /** { askAgent, teamSharing }, re-read whenever either changes. */
  function useSettings() {
    useSyncExternalStore(subscribeSettings, () => settingsVersion);
    return { askAgent: readAskAgent(storage), teamSharing: readTeamSharing(storage) };
  }
  /** One on/off setting in the Settings menu: a switch with its label and a short note under it. */
  function SettingSwitch({ label, note, checked, onChange, organizationDefault = false }: { label: string; note: string; checked: boolean; onChange: (on: boolean) => void; organizationDefault?: boolean }) {
    if (hostUi) {
      return h("div", { className: "el-enrich-setting", "data-host-switch": "" },
        h(hostUi.Switch, { label, checked, onCheckedChange: onChange }),
        h("p", { className: "el-enrich-note" }, note),
        organizationDefault ? h("p", { className: "el-enrich-note", "data-organization-default": "" }, "Set by your organization") : null);
    }
    return h("label", { className: "el-enrich-menu-switch" },
      h("input", { type: "checkbox", role: "switch", checked, onChange: (event) => onChange(event.target.checked) }),
      h("span", null, h("span", { className: "el-enrich-menu-switch-label" }, label), h("span", { className: "el-enrich-menu-note" }, note),
        organizationDefault ? h("span", { className: "el-enrich-menu-note", "data-organization-default": "" }, "Set by your organization") : null));
  }
  const subscribeTeam = (listener: Listener) => { teamListeners.add(listener); return () => teamListeners.delete(listener); };
  function useTeam() {
    return useSyncExternalStore(subscribeTeam, () => team);
  }
  // The picture Buzz serves for a Buzz identity (its media proxy when it has one).
  function personPicture(picture: string | undefined) {
    if (!picture) return "";
    try { const media = relaySession()?.media?.(picture, "small"); return typeof media === "string" && media ? media : picture; } catch { return picture; }
  }

  function LockIcon() {
    return h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
      LOCK_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs })));
  }

  /** Incognito: a hat over a pair of glasses, in currentColor. */
  function IncognitoIcon() {
    return h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
      h("path", { d: "M4.6 2.4 3.7 6.2h8.6l-.9-3.8c-1 .5-2.3.6-3.4.1-1.1.5-2.4.4-3.4-.1Z", fill: "currentColor" }),
      h("path", { d: "M1.5 7.2h13" }),
      h("circle", { cx: 4.9, cy: 11.2, r: 2.1 }),
      h("circle", { cx: 11.1, cy: 11.2, r: 2.1 }),
      h("path", { d: "M7 11c.6-.5 1.4-.5 2 0" }));
  }
  const strokeIcon = (...paths: ReactNode[]) => h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, ...paths);
  /** Settings: a gear. */
  function GearIcon() {
    return strokeIcon(h("circle", { cx: 8, cy: 8, r: 2 }),
      h("path", { d: "M8 1.75v1.5M8 12.75v1.5M14.25 8h-1.5M3.25 8h-1.5M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06M12.42 12.42l-1.06-1.06M4.64 4.64 3.58 3.58" }),
      h("circle", { cx: 8, cy: 8, r: 4.5 }));
  }

  function Avatar({ name, src, size }: { name: string; src?: string; size: "xs" | "sm" | "lg" }) {
    const [state, setState] = useState("loading");
    return h("span", { className: "el-enrich-avatar", "data-size": size, "aria-hidden": "true" },
      state === "loaded" ? null : initials(name),
      src && state !== "failed" ? h("img", { src, alt: "", referrerPolicy: "no-referrer", loading: "lazy", "data-loaded": state === "loaded" ? "" : undefined,
        onLoad: () => setState("loaded"), onError: () => setState("failed") }) : null);
  }

  /** Paste and save a key; `replace` words it for replacing the saved one. */
  function KeyForm({ replace, onSaved }: { replace?: boolean; onSaved?: () => void }) {
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const save = (event?: Submitted) => {
      event?.preventDefault?.();
      try { saveKey(storage, draft); setDraft(""); setProblem(""); notifyKey(); onSaved?.(); } catch (error) { setProblem(errorMessage(error)); }
    };
    if (hostUi) {
      return h(React.Fragment, null,
        h("form", { className: "el-enrich-row-actions", onSubmit: save },
          h("span", { className: "el-enrich-host-field" }, h(hostUi.Input, { type: "password", placeholder: replace ? "Replace with a new key" : "Paste your API key",
            "aria-label": "Enrich Layer API key", value: draft, onValueChange: (value) => { setDraft(value); setProblem(""); } })),
          h(Button, { type: "submit", variant: "prominent", size: "md", disabled: !draft.trim() }, replace ? "Replace" : "Save key")),
        problem ? h("p", { role: "alert", className: "el-enrich-note" }, problem) : null);
    }
    return h(React.Fragment, null,
      h("form", { className: "el-enrich-row-actions", onSubmit: save },
        h("input", { className: "el-enrich-key", type: "password", autoComplete: "off", spellCheck: false, placeholder: replace ? "Replace with a new key" : "Paste your API key",
          "aria-label": "Enrich Layer API key", value: draft, onChange: (event) => setDraft(event.target.value) }),
        h("button", { type: "submit", className: "el-enrich-button", "data-variant": "prominent", disabled: !draft.trim() }, replace ? "Replace" : "Save key")),
      problem ? h("p", { role: "alert", className: "el-enrich-note" }, problem) : null);
  }

  /** The Terms of Use and Privacy Policy links, opened in the browser like profile links. */
  function TermsNote({ className, children }: { className: string; children?: ReactNode }) {
    return h("p", { className, "data-terms": "" }, children,
      h("a", linkProps(TERMS_URL), "Terms of Use"), " and ", h("a", linkProps(PRIVACY_URL), "Privacy Policy"), ".");
  }

  /** Without a key: the page asks for one before anything else. */
  function KeyCard({ onSaved }: { onSaved: () => void }) {
    return h("section", { className: "el-enrich-card", "aria-label": "Enrich Layer API key" },
      h("h3", { className: "el-enrich-card-title" }, "Enrich Layer API key"),
      h("p", null, "Add your key to look people up."),
      h(KeyForm, { onSaved }),
      h("p", { className: "el-enrich-note" }, "Stored only in Buzz's local storage on this computer, never shared or synced. Get a key at enrichlayer.com/dashboard."),
      h(TermsNote, { className: "el-enrich-note" }, "By adding a key you agree to the Enrich Layer "));
  }

  /**
   * The Settings menu beside the search: the key, the agent and team settings, and the history. A details/summary menu:
   * Escape and a click outside close it; its content is drawn only while it is open.
   */
  function SettingsMenu({ hasHistory }: { hasHistory: boolean }) {
    return hostUi && HostMenu ? h(HostSettingsMenu, { ui: hostUi, menu: HostMenu, hasHistory }) : h(OwnSettingsMenu, { hasHistory });
  }

  /** A Dialog body inside Buzz's portal: our root attribute, so the plugin's scoped notes and spacing apply there too. */
  const dialogBody = (...children: ReactNode[]) => h("div", { "data-el-enrich": "", className: "el-enrich-dialog-body" }, ...children);

  /** Asks before something that cannot be undone: Cancel, then the destructive action. */
  function ConfirmDialog({ ui, open, onOpenChange, title, description, confirm, onConfirm }: { ui: PluginUi; open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; confirm: string; onConfirm: () => void }) {
    return h(ui.Dialog, { open, onOpenChange, title, description, size: "compact",
      actions: h(React.Fragment, null,
        h(ui.Button, { onClick: () => onOpenChange(false) }, "Cancel"),
        h(ui.Button, { variant: "destructive", onClick: () => { onConfirm(); onOpenChange(false); } }, confirm)) });
  }

  /** Replaces the saved key: Buzz's Field and Input, Cancel then Replace key, and the terms the key is used under. */
  function KeyDialog({ ui, open, onOpenChange }: { ui: PluginUi; open: boolean; onOpenChange: (open: boolean) => void }) {
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const formId = "el-enrich-key-dialog";
    const change = (next: boolean) => { if (!next) { setDraft(""); setProblem(""); } onOpenChange(next); };
    const save = (event?: Submitted) => {
      event?.preventDefault?.();
      try { saveKey(storage, draft); notifyKey(); change(false); } catch (error) { setProblem(errorMessage(error)); }
    };
    return h(ui.Dialog, { open, onOpenChange: change, title: "Enrich Layer API key", size: "compact", dismissOnOutsideClick: !draft,
      description: "Saved only in Buzz's local storage on this computer, never shared or synced.",
      actions: h(React.Fragment, null,
        h(ui.Button, { onClick: () => change(false) }, "Cancel"),
        h(ui.Button, { variant: "prominent", type: "submit", form: formId, disabled: !draft.trim() }, "Replace key")) },
      dialogBody(
        h("form", { id: formId, onSubmit: save },
          h(ui.Field, { label: "New key", error: problem || undefined },
            h(ui.Input, { type: "password", placeholder: "Paste your API key", value: draft, onValueChange: (value) => { setDraft(value); setProblem(""); } }))),
        h(TermsNote, { className: "el-enrich-note" }, "Using a key means you agree to the Enrich Layer ")));
  }

  /**
   * Settings on Buzz's Menu (a gear icon button): the key, the agent and team switches (in a Dialog: a Menu holds only
   * actions), Clear history and Remove key, each confirmed in a Dialog.
   */
  function HostSettingsMenu({ ui, menu: Menu, hasHistory }: { ui: PluginUi; menu: ComponentType<PluginMenuProps>; hasHistory: boolean }) {
    const settings = useSettings();
    const [dialog, setDialog] = useState<"key" | "settings" | "clear" | "remove" | null>(null);
    const closeOn = (open: boolean) => { if (!open) setDialog(null); };
    const items: PluginMenuItem[] = [
      { label: "Replace API key…", onSelect: () => setDialog("key") },
      { label: "Agent and team…", onSelect: () => setDialog("settings") },
      { label: "Clear history…", tone: "destructive", disabled: !hasHistory, onSelect: () => setDialog("clear") },
      { label: "Remove API key…", tone: "destructive", onSelect: () => setDialog("remove") },
    ];
    return h(React.Fragment, null,
      h("span", { className: "el-enrich-host-menu", "data-settings-menu": "" }, h(Menu, { items, "aria-label": "Settings", icon: h(GearIcon), align: "end" })),
      h(KeyDialog, { ui, open: dialog === "key", onOpenChange: closeOn }),
      h(ui.Dialog, { open: dialog === "settings", onOpenChange: closeOn, title: "Agent and team",
        actions: h(ui.Button, { variant: "prominent", onClick: () => setDialog(null) }, "Done") },
        dialogBody(
          h(SettingSwitch, { label: "Ask before my agent looks someone up", note: "Your agent asks you in Buzz before it uses credits. People already in your history are answered without asking.",
            checked: settings.askAgent, organizationDefault: followsTeamDefault(storage, ASK_AGENT_STORAGE), onChange: (on) => saveSetting(ASK_AGENT_STORAGE, on ? "on" : "off") }),
          h(SettingSwitch, { label: "Share lookups with my community", note: "Your lookups are published to your Buzz community, without emails, phone numbers or posts, and you see theirs.",
            checked: settings.teamSharing, organizationDefault: followsTeamDefault(storage, TEAM_SHARING_STORAGE), onChange: (on) => { saveSetting(TEAM_SHARING_STORAGE, on ? "on" : "off"); readTeam(); } }))),
      h(ConfirmDialog, { ui, open: dialog === "clear", onOpenChange: closeOn, title: "Clear your history?", confirm: "Clear history",
        description: settings.teamSharing
          ? "Your history is kept on this computer; each lookup is also shared with your Buzz community unless it is Private. Clearing it here does not remove what was shared."
          : "Your history is kept on this computer and is not shared.",
        onConfirm: clearHistory }),
      h(ConfirmDialog, { ui, open: dialog === "remove", onOpenChange: closeOn, title: "Remove your API key?", confirm: "Remove key",
        description: "Lookups stop until you add a key again. Your history stays on this computer.",
        onConfirm: () => { removeKey(storage); notifyKey(); } }));
  }

  function OwnSettingsMenu({ hasHistory }: { hasHistory: boolean }) {
    const menu = useRef<HTMLDetailsElement>(null);
    const settings = useSettings();
    const [open, setOpen] = useState(false);
    useEffect(() => {
      // A DOM boundary: a pointerdown on the document targets a node (lib.dom types target as any EventTarget).
      const closeOutside = (event: Event) => { if (menu.current?.open && !menu.current.contains(event.target as Node | null)) menu.current.open = false; };
      doc?.addEventListener("pointerdown", closeOutside);
      return () => doc?.removeEventListener("pointerdown", closeOutside);
    }, []);
    const close = () => {
      if (!menu.current) return;
      menu.current.open = false;
      setOpen(false);
      menu.current.querySelector("summary")?.focus?.();
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    return h("details", { ref: menu, className: "el-enrich-menu", onToggle: (event) => setOpen(event.currentTarget.open), onKeyDown },
      h("summary", { "aria-label": "Settings", title: "Settings" }, h(GearIcon)),
      open ? h("div", { className: "el-enrich-menu-popup" },
        h("div", { className: "el-enrich-menu-label" }, "Enrich Layer API key"),
        h("p", { className: "el-enrich-menu-note" }, "Saved only in Buzz's local storage on this computer, never shared or synced."),
        h(KeyForm, { replace: true, onSaved: close }),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", onClick: () => { removeKey(storage); notifyKey(); } }, "Remove key"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "Agent and team"),
        h(SettingSwitch, { label: "Ask before my agent looks someone up", note: "Your agent asks you in Buzz before it uses credits. People already in your history are answered without asking.",
          checked: settings.askAgent, organizationDefault: followsTeamDefault(storage, ASK_AGENT_STORAGE), onChange: (on) => saveSetting(ASK_AGENT_STORAGE, on ? "on" : "off") }),
        h(SettingSwitch, { label: "Share lookups with my community", note: "Your lookups are published to your Buzz community, without emails, phone numbers or posts, and you see theirs.",
          checked: settings.teamSharing, organizationDefault: followsTeamDefault(storage, TEAM_SHARING_STORAGE), onChange: (on) => { saveSetting(TEAM_SHARING_STORAGE, on ? "on" : "off"); readTeam(); } }),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "History"),
        h("p", { className: "el-enrich-menu-note" }, settings.teamSharing
          ? "Your history is kept on this computer; each lookup is also shared with your Buzz community unless it is Private. Clearing it here does not remove what was shared."
          : "Your history is kept on this computer and is not shared."),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", disabled: !hasHistory, onClick: () => { clearHistory(); close(); } }, "Clear history"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h(TermsNote, { className: "el-enrich-menu-note" }, "Enrich Layer ")) : null);
  }

  // Enrich Layer's own text where it says more than our title (which identifier part is wrong; why the key was
  // refused); elsewhere our advice alone. A rate limit says when the next lookup can go.
  function errorDetail(error: LookupError, state: ErrorState) {
    if (error.kind === "rate-limit" && finite(error.retryAt)) {
      return `${state.advice.replace(/ Wait and try again\.$/, "")} Try again after ${new Date(error.retryAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
    }
    // Account problems: Enrich Layer's own reason says what to do (top up, contact support), so it stands alone.
    if (ACCOUNT_PROBLEMS.includes(error.kind) && error.message) return error.message;
    const own = ["bad-input", "network"].includes(error.kind) && error.message && error.message !== state.title;
    return own ? `${error.message} ${state.advice}` : state.advice;
  }
  function StateNotice({ error }: { error: LookupError }) {
    const state = ERROR_STATES[error.kind] ?? ERROR_STATES.service;
    return h("div", { className: "el-enrich-state el-enrich-fade", role: "alert", "data-error": error.kind },
      h("strong", null, state.title),
      h("p", null, errorDetail(error, state)),
      finite(error.creditCost) && error.creditCost > 0 ? h("p", { className: "el-enrich-note" }, creditText(error.creditCost)) : null);
  }

  // Links open outside Buzz: https in the browser (no opener, no referrer); mail and phone links in their own app.
  function linkProps(url: string): { href: string; target?: string; rel?: string } | null {
    if (/^https:\/\//i.test(url)) return { href: url, target: "_blank", rel: "noopener noreferrer" };
    return /^(mailto|tel):/i.test(url) ? { href: url } : null;
  }
  /** A dated series as one line (oldest left), its first and last points under it. */
  function SeriesLine({ points }: { points: readonly SeriesPoint[] }) {
    const values = points.map((point) => point.value);
    const low = Math.min(...values);
    const span = Math.max(...values) - low || 1;
    const line = points.map((point, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(22 - ((point.value - low) / span) * 20).toFixed(2)}`).join(" ");
    const first = points[0];
    const last = points[points.length - 1];
    const label = `${formatDate(first.date)}: ${first.value.toLocaleString("en-US")} to ${formatDate(last.date)}: ${last.value.toLocaleString("en-US")}`;
    return h(React.Fragment, null,
      h("svg", { className: "el-enrich-series", viewBox: "0 0 100 24", preserveAspectRatio: "none", role: "img", "aria-label": label, "data-series": points.length },
        h("polyline", { points: line, fill: "none", stroke: "currentColor", strokeWidth: 1.5, vectorEffect: "non-scaling-stroke", strokeLinejoin: "round" })),
      h("span", { className: "el-enrich-meta" }, label));
  }
  /**
   * One panel section; a long list shows its first `limit` items (none when `collapsed`), then Show all. An item with
   * `open` (a company key) opens that company's lookup with `onOpen`.
   */
  function Section({ section, note, onOpen }: { section: ProfileSection; note?: string; onOpen?: (key: string) => void }) {
    const [expanded, setExpanded] = useState(false);
    const items = section.items ?? [];
    const limit = section.collapsed ? 0 : section.limit;
    const shown = limit !== undefined && !expanded ? items.slice(0, limit) : items;
    return h("section", { className: "el-enrich-section", "data-section": section.title, "data-compact": section.compact ? "" : undefined },
      h("h2", null, section.title),
      section.text ? h("p", null, section.text) : null,
      section.series && section.series.length > 1 ? h(SeriesLine, { points: section.series }) : null,
      shown.map((item, i) => {
        const { open } = item;
        const link = item.url ? linkProps(item.url) : null;
        const title = link ? h("a", link, item.title)
          : open && onOpen ? h("button", { type: "button", className: "el-enrich-entry-open", "data-open-company": open, title: `Look up ${item.title}`, onClick: () => onOpen(open) }, item.title)
            : item.title;
        return h("div", { key: i, className: "el-enrich-entry" },
          h("span", { className: "el-enrich-entry-title" }, title),
          item.subtitle ? h("span", { className: "el-enrich-entry-subtitle" }, item.subtitle) : null,
          item.lines ? item.lines.map((line, j) => h("span", { key: `line-${j}`, className: "el-enrich-entry-subtitle" }, line)) : null,
          item.meta ? h("span", { className: "el-enrich-meta" }, item.meta) : null,
          item.extra ? h("span", { className: "el-enrich-meta" }, item.extra) : null,
          item.body ? h("span", { className: "el-enrich-entry-body" }, item.body) : null);
      }),
      section.chips ? h("ul", { className: "el-enrich-chips" }, section.chips.map((chip, i) => h("li", { key: i }, chip))) : null,
      shown.length < items.length ? h(Button, { variant: "ghost", className: "el-enrich-show-all", hook: { "data-show-all": "" }, onClick: () => setExpanded(true) },
        section.collapsed ? `Show ${items.length} ${section.title.toLowerCase()}` : `Show all ${items.length}`) : null,
      note ? h("p", { className: "el-enrich-note" }, note) : null);
  }

  function Detail({ entryKey, starting = null, companyOffer = null }: { entryKey: string; starting?: IdentifierFields | null; companyOffer?: ReactNode }) {
    const entries = useHistory();
    useTeam();
    const apiKey = useKey();
    const stored = entries.find((item) => item.key === entryKey);
    const shared = stored ? null : teamProfiles.get(entryKey) ?? null;
    const entry = (stored?.profile ? stored : null) ?? shared?.entry ?? null;
    // `starting`: the identifier of a lookup about to start (a link menu's), shown as looking until it has.
    const lookup: PendingLookup | undefined = lookupState(entryKey, stored) ?? (starting && !entry ? { identifier: starting, state: "loading" } : undefined);
    const identifier = entry ?? lookup?.identifier;
    // An own lookup from before every optional section was asked for: asked again once (any cached age) when opened,
    // behind the copy already shown.
    useEffect(() => {
      if (!stored?.profile || stored.sections === ALL_SECTIONS || !apiKey) return;
      upgradeInBackground(stored, { entry: stored, source: "history" });
    }, [entryKey, stored?.sections, Boolean(stored?.profile), apiKey]);
    if (!identifier) return h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This lookup is no longer in your history."));
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const sections = entry ? profileSections(entry.profile) : [];
    // Posts cut to fit the history's size cap (fitHistory) say so where they were.
    const trimmedNote = entry?.activitiesTrimmed && !shared ? "Older posts were not kept on this computer to save space; Refresh to fetch them." : "";
    // Manual only: asks Enrich Layer for a freshly fetched profile; a 409 keeps this one.
    const refresh = () => enrich({ key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label }, { fresh: true }).catch(() => {});
    const staleRefresh = entry && lookup?.state === "error" && lookup.refresh && lookup.error.kind === "stale";
    // A failed ask for every section of a profile already shown is not news: the profile stays, quietly.
    const quietFailure = entry && lookup?.state === "error" && lookup.upgrade;
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": lookup?.state === "loading" ? "true" : undefined },
      staleRefresh ? h("div", { className: "el-enrich-state el-enrich-fade", role: "status", "data-error": "stale-refresh" },
        h("strong", null, "No fresh copy available"),
        h("p", null, "Enrich Layer could not fetch a newer profile just now. The profile below is kept."))
        : lookup?.state === "error" && !quietFailure ? h(StateNotice, { error: lookup.error }) : null,
      lookup?.state === "loading" && !entry ? h(EnrichingLoader, { label: identifier.label }) : null,
      !entry && lookup?.state === "error" ? h("p", { className: "el-enrich-note" }, identifier.label) : null,
      !entry && lookup?.state === "error" ? h("div", { className: "el-enrich-row-actions" }, h(RetryButton, { identifier, apiKey })) : null,
      entry ? null : companyOffer,
      entry && summary ? h("div", { className: "el-enrich-fade" },
        h("header", { className: "el-enrich-detail-head" },
          h(Avatar, { name: summary.name, src: summary.avatar, size: "lg" }),
          h("div", { style: { minWidth: 0 } }, h("h1", null, summary.name), summary.headline ? h("p", null, summary.headline) : null,
            summary.currentCompanies.length ? h("p", { "data-current-companies": "" }, summary.currentCompanies.join(" · ")) : null,
            summary.location ? h("p", null, summary.location) : null),
          h(Button, { hook: { "data-refresh": "" }, disabled: !apiKey || lookup?.state === "loading",
            title: apiKey ? "Ask Enrich Layer for fresh data about this person" : "Add your Enrich Layer API key to refresh", onClick: refresh }, "Refresh")),
        h("p", { className: "el-enrich-links" },
          summary.links.map((link) => h("a", { key: link.label, href: link.url, target: "_blank", rel: "noopener noreferrer" }, link.label)),
          h("span", { "data-source": shared ? "team" : "history" }, shared ? `${sourceNote({ source: "team", by: shared })} · ${entry.label}` : `Looked up ${timeAgo(entry.at)} · ${entry.label}`),
          finite(entry.creditCost) ? h("span", null, creditText(entry.creditCost)) : null,
          finite(entry.durationMs) ? h("span", { "data-duration": "" }, durationText(entry.durationMs)) : null,
          lookup?.state === "loading" ? h("span", { role: "status" }, lookup.upgrade ? "Updating…" : "Refreshing…") : null),
        companyOffer,
        shared ? h("p", { className: "el-enrich-note", "data-shared-note": "", style: { margin: "0 0 var(--space-3, .75rem)" } },
          "Contact details and recent posts are only on the original lookup; Refresh to fetch them.") : null,
        entry.private && !shared ? h("div", { className: "el-enrich-state", "data-private": "" },
          h("strong", null, h("span", { className: "el-enrich-private", "aria-hidden": "true" }, h(LockIcon)), "Private lookup"),
          h("p", null, "Kept in your history only; your team cannot see it. Refreshing keeps it private."),
          readTeamSharing(storage) ? h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-share": "" }, onClick: () => { shareLookup(entry.key); } }, "Share with team")) : null) : null,
        formatDay(summary.experienceRestrictedOn) ? h("p", { className: "el-enrich-note", style: { margin: "0 0 var(--space-3, .75rem)" } }, `This person has hidden their work history (recorded since ${formatDay(summary.experienceRestrictedOn)}).`) : null,
        sections.map((section) => h(Section, { key: section.title, section, note: section.title === "Recent activity" ? trimmedNote : "" })),
        trimmedNote && !sections.some((section) => section.title === "Recent activity")
          ? h(Section, { key: "Recent activity", section: { title: "Recent activity", items: [] }, note: trimmedNote }) : null,
        !sections.length && !trimmedNote ? h(EmptyDetail, { text: "No more profile data" }) : null,
        formatDay(summary.updatedAt) || formatDay(summary.activityAt) ? h("p", { className: "el-enrich-note el-enrich-footer", "data-updated": "" },
          [formatDay(summary.updatedAt) ? `Data from ${formatDay(summary.updatedAt)}` : "", formatDay(summary.activityAt) ? `last change noticed ${formatDay(summary.activityAt)}` : ""].filter(Boolean).join(" · ")) : null) : null);
  }

  /**
   * One company's free summary: logo (initials when it does not load), name, website, industry, size and location.
   * Never "No more company data": that ends a full profile only.
   */
  function CompanyCard({ company, durationMs, onOpenPerson, children = null }: { company: Company; durationMs?: number; onOpenPerson?: (key: string) => void; children?: ReactNode }) {
    const domain = companyDomain(company);
    const others = company.domain.alternatives.length ? [...new Set([company.domain.original, ...company.domain.alternatives].filter((item) => item && item !== domain))] : [];
    const people = usePeopleAt(company);
    return h("div", { className: "el-enrich-fade", "data-company": domain || company.name },
      h("header", { className: "el-enrich-detail-head" },
        h(Avatar, { name: company.name, src: company.logoUrl, size: "lg" }),
        h("div", { style: { minWidth: 0 } }, h("h1", null, company.name),
          company.industry ? h("p", null, company.industry) : null,
          company.location ? h("p", { "data-company-location": "" }, company.location) : null)),
      h("p", { className: "el-enrich-links" },
        domain ? h("a", { href: `https://${domain}`, target: "_blank", rel: "noopener noreferrer" }, domain) : null,
        companySize(company) ? h("span", null, companySize(company)) : null,
        h("span", null, "Company search · no credits used"),
        finite(durationMs) ? h("span", { "data-duration": "" }, durationText(durationMs)) : null),
      children,
      h(CompanyCopy, { company }),
      h(CompanyPeople, { company, people, onOpenPerson }),
      others.length ? h(Section, { section: { title: "Other websites", chips: others } }) : null);
  }
  /** Copy website and Copy name. */
  function CompanyCopy({ company }: { company: Company }) {
    const domain = companyDomain(company);
    return h("div", { className: "el-enrich-row-actions", "data-company-copy": "" },
      domain ? h(CopyButton, { text: domain, what: "website" }) : null,
      h(CopyButton, { text: company.name, what: "name" }));
  }
  /** People at <company>: usePeopleAt's, each opening their own lookup. */
  function CompanyPeople({ company, people, onOpenPerson }: { company: Company; people: readonly PersonAt[]; onOpenPerson?: (key: string) => void }) {
    return people.length ? h("section", { className: "el-enrich-section", "data-section": "People", "data-company-people": "" },
      h("h2", null, `People at ${company.name}`),
      h("ul", { className: "el-enrich-people" }, people.map((person) => h("li", { key: person.key },
        h("button", { type: "button", className: "el-enrich-person", "data-person": person.key, title: `Open ${person.name} in Enrich Layer`, onClick: () => onOpenPerson?.(person.key) },
          h(Avatar, { name: person.name, src: person.avatar, size: "sm" }),
          h("span", { className: "el-enrich-person-text" }, h("span", { className: "el-enrich-name" }, person.name),
            person.headline ? h("span", { className: "el-enrich-headline" }, person.headline) : null)))))) : null;
  }
  /**
   * People in the Personal history or the team's list whose current company is this one: by the website of their
   * current job when their profile has it, else by the company's name (legal suffixes ignored). Yours first.
   */
  function usePeopleAt(company: Company): PersonAt[] {
    const entries = useHistory();
    const teamNow = useTeam();
    const nameKey = companyNameKey(company.name);
    const found = new Map<string, PersonAt>();
    for (const entry of entries) {
      if (!entry.profile || found.has(entry.key)) continue;
      const summary = profileSummary(entry.profile, entry);
      const current = (Array.isArray(entry.profile.experience) ? entry.profile.experience : []).filter((item): item is CurrentJob => Boolean(item && !item.endDate && item.company));
      const sites = current.map((item) => websiteDomain(String(item.company.websiteUrl ?? ""))).filter(Boolean);
      const matches = sites.length
        ? sites.some((site) => companyHasDomain(company, site) || companyHasDomain(company, registrableDomain(site)))
        : Boolean(nameKey) && [summary.company, ...summary.currentCompanies].some((name) => companyNameKey(name) === nameKey);
      if (matches) found.set(entry.key, { key: entry.key, name: summary.name, headline: summary.headline, avatar: summary.avatar });
    }
    if (teamNow.state === "ready" && nameKey) {
      for (const row of teamNow.rows) {
        if (found.has(row.key) || companyNameKey(row.company) !== nameKey) continue;
        found.set(row.key, { key: row.key, name: row.name, headline: row.headline, avatar: row.avatar });
      }
    }
    return [...found.values()];
  }
  /**
   * A small Copy button that shows its own result in place (Copied, or Couldn't copy) for a moment, as Buzz's copy
   * buttons do.
   */
  function CopyButton({ text, what }: { text: string; what: string }) {
    const [result, setResult] = useState("");
    useEffect(() => {
      if (!result) return undefined;
      const timer = setTimeout(() => setResult(""), 1500);
      return () => clearTimeout(timer);
    }, [result]);
    const copy = () => {
      // Buzz's own copy where the host has it (WebKit often refuses navigator.clipboard on macOS), else the browser's.
      const host: HostClipboard = ctx.host;
      Promise.resolve().then(() => (host.writeClipboardText ? host.writeClipboardText(text) : globalThis.navigator.clipboard.writeText(text)))
        .then(() => setResult("copied"), () => setResult("failed"));
    };
    return h(Button, { variant: "ghost", hook: { "data-copy": what, "data-copy-result": result || undefined }, title: `Copy ${what}: ${text}`, label: `Copy ${what}`, onClick: copy },
      result === "copied" ? "Copied" : result === "failed" ? "Couldn't copy" : `Copy ${what}`);
  }
  /** The calm end of a panel with nothing more to show: the Enrich Layer logomark, muted, and one line. */
  function EmptyDetail({ text }: { text: string }) {
    return h("div", { className: "el-enrich-detail-empty", "data-empty-detail": "" },
      h("svg", { className: "el-enrich-detail-empty-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" },
        LOGOMARK_COLOUR_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))),
      h("p", null, text));
  }
  /**
   * A company's full profile: the header (logo, name, tagline, industry, location, website, size, Refresh), where it
   * came from with its credits and time, then the sections it has (companyProfileSections).
   */
  function CompanyProfileCard({ entry, shared, lookup, apiKey, onRefresh, onOpenCompany, onOpenPerson }: {
    entry: CompanyEntry; shared: TeamCompanyLookup | null; lookup: CompanyPending | undefined; apiKey: string;
    onRefresh: () => void; onOpenCompany: (key: string) => void; onOpenPerson?: (key: string) => void;
  }) {
    const s = companyProfileSummary(entry.profile, entry.company);
    const sections = companyProfileSections(entry.profile);
    const others = [...new Set([entry.company.domain.original, ...entry.company.domain.alternatives].filter((item) => item && item !== s.domain))];
    const people = usePeopleAt(entry.company);
    // People at the company come after the companies around it, before its posts and followers.
    const split = sections.findIndex((section) => section.title === "Posts" || section.title === "Followers");
    const before = split < 0 ? sections : sections.slice(0, split);
    const after = split < 0 ? [] : sections.slice(split);
    const section = (item: ProfileSection) => h(Section, { key: item.title, section: item, onOpen: onOpenCompany, note: item.title === "Posts" ? trimmedNote : "" });
    const trimmedNote = entry.activitiesTrimmed && !shared ? "Older posts were not kept on this computer to save space; Refresh to fetch them." : "";
    return h("div", { className: "el-enrich-fade", "data-company": s.domain || s.name, "data-company-profile": "" },
      h("header", { className: "el-enrich-detail-head" },
        h(Avatar, { name: s.name, src: s.logo, size: "lg" }),
        h("div", { style: { minWidth: 0 } }, h("h1", null, s.name),
          s.tagline ? h("p", { "data-tagline": "" }, s.tagline) : null,
          s.industry || s.location ? h("p", null, join(s.industry, s.location)) : null),
        h(Button, { hook: { "data-refresh": "" }, disabled: !apiKey || lookup?.state === "loading" || !entry.company.pageUrl,
          title: apiKey ? "Ask Enrich Layer for a fresh profile of this company" : "Add your Enrich Layer API key to refresh", onClick: onRefresh }, "Refresh")),
      h("p", { className: "el-enrich-links" },
        s.website ? h("a", { href: s.website, target: "_blank", rel: "noopener noreferrer", "data-website": "" }, s.website.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, "")) : null,
        s.size ? h("span", { "data-size": "" }, s.size) : null,
        s.links.map((link) => h("a", { key: link.label, href: link.url, target: "_blank", rel: "noopener noreferrer" }, link.label)),
        h("span", { "data-source": shared ? "team" : "history" }, shared ? sourceNote({ source: "team", by: shared }) : `Enriched ${timeAgo(entry.profileAt ?? entry.at)}`),
        !shared && finite(entry.creditCost) ? h("span", { "data-credits": "" }, creditText(entry.creditCost)) : null,
        finite(entry.profileDurationMs) ? h("span", { "data-duration": "" }, durationText(entry.profileDurationMs)) : null,
        lookup?.state === "loading" ? h("span", { role: "status" }, "Refreshing…") : null),
      shared ? h("p", { className: "el-enrich-note", "data-shared-note": "", style: { margin: "0 0 var(--space-3, .75rem)" } },
        "The company's emails, phone numbers and posts are only on the original lookup; Refresh to fetch them.") : null,
      entry.private && !shared ? h("div", { className: "el-enrich-state", "data-private": "" },
        h("strong", null, h("span", { className: "el-enrich-private", "aria-hidden": "true" }, h(LockIcon)), "Private lookup"),
        h("p", null, "Kept in your history only; your team cannot see it. Refreshing keeps it private."),
        readTeamSharing(storage) ? h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-share": "" }, onClick: () => { shareCompany(entry.key); } }, "Share with team")) : null) : null,
      h(CompanyCopy, { company: entry.company }),
      before.map(section),
      h(CompanyPeople, { company: entry.company, people, onOpenPerson }),
      after.map(section),
      others.length ? h(Section, { section: { title: "Other websites", chips: others } }) : null,
      !sections.length && !people.length && !others.length ? h(EmptyDetail, { text: "No more company data" }) : null,
      formatDay(s.updatedAt) ? h("p", { className: "el-enrich-note el-enrich-footer", "data-updated": "" }, `Data from ${formatDay(s.updatedAt)}`) : null);
  }
  /**
   * A company in a panel: from the company history, else searched for each time the panel opens (a website: the logo
   * endpoint, then Company Search; its exact match is kept in the company history). Nothing found and a failed search
   * are told apart: a failure says why and offers Retry, never "No company found". Company searches use no credits.
   * A summary without the full profile (companyEnriched) then gets it, once a session unless opened to be enriched
   * (companyWanted) (lookupCompany: the history, the team's, else the Company API; a summary saved without its company
   * page URL searches for it again first), the summary shown meanwhile with Enriching under it; then the profile,
   * with Refresh. A failure says why with Retry and keeps the free summary, as does a company without a company page.
   */
  function CompanyDetail({ entryKey, onOpenPerson, onOpenCompany }: { entryKey: string; onOpenPerson?: (key: string) => void; onOpenCompany?: (key: string) => void }) {
    const companies = useCompanies();
    useSyncExternalStore(subscribePending, () => pendingVersion);
    const apiKey = useKey();
    const stored = companyEntryFor(companies, entryKey);
    const search = useCompanySearch(entryKey);
    // Searched each time the panel opens (or Retry, or a key added) unless the history has it; until then an earlier
    // outcome is not shown. A company removed from the history while shown stays shown and is not searched again.
    const [searched, setSearched] = useState(Boolean(stored));
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (companyEntryFor(companyHistory.list(), entryKey)) return;
      searchCompanyKey(entryKey);
      setSearched(true);
    }, [entryKey, attempt, apiKey]);
    const state: CompanySearch = (searched && search) || { state: "loading" };
    // The company found is shown even when the history keeps it under another of its domains (or the key is a name).
    const shownBefore = useRef<CompanyEntry | FoundCompany | null>(null);
    const entry: CompanyEntry | FoundCompany | undefined = stored ?? (state.company ? { key: companyEntryKey(state.company), company: state.company, durationMs: state.durationMs } : shownBefore.current ?? undefined);
    shownBefore.current = entry ?? null;
    const profileKey = entry?.key ?? entryKey;
    const enriched = companyEnriched(entry);
    const shared = entry && !enriched ? teamCompanies.get(profileKey) ?? null : null;
    const profileEntry: CompanyEntry | null = enriched ? entry : shared && entry ? { key: profileKey, at: shared.at, company: entry.company, profile: shared.profile, profileAt: shared.at,
      ...(shared.durationMs !== undefined ? { profileDurationMs: shared.durationMs } : {}) } : null;
    const lookup = companyPending.get(profileKey);
    const wanted = companyWanted.get(entryKey) ?? companyWanted.get(profileKey);
    const enrichNow = (options: { private?: boolean } = {}) => {
      companyWanted.delete(entryKey);
      companyWanted.delete(profileKey);
      notifyPending();
      // Only offered (Retry, Enrich, the effect below) while a company is shown.
      if (entry) lookupCompany(entry.company, options).catch(() => {}); // the panel shows a failure from companyPending
    };
    // A summary only: the full profile once the company is found (the history's or the team's first), once a session
    // unless opened to be enriched.
    const noPage = !!entry && !entry.company.pageUrl && companyWithoutPage.has(profileKey);
    useEffect(() => {
      if (!entry || profileEntry || !apiKey || lookup?.state === "loading") return;
      if (!wanted && companyUpgradeTried.has(profileKey)) return;
      companyUpgradeTried.add(profileKey);
      enrichNow({ private: wanted ? wanted.private === true : privateMode });
    }, [profileKey, Boolean(entry), Boolean(profileEntry), Boolean(wanted), apiKey]);
    // Only offered (Refresh) with a full profile shown.
    const refresh = () => { if (entry) enrichCompany(entry.company, { fresh: true }).catch(() => {}); };
    const openCompany = onOpenCompany ?? ((key: string) => openPerson(key));
    const openSimilar = (key: string) => { companyWanted.set(key, { private: false }); notifyPending(); openCompany(key); };
    const domain = entryKey.replace(/^company:/, "");
    const failure = lookup?.state === "error" ? lookup.error : null;
    const staleRefresh = profileEntry && failure && lookup?.refresh && failure.kind === "stale";
    const notice = staleRefresh ? h("div", { className: "el-enrich-state el-enrich-fade", role: "status", "data-error": "stale-refresh" },
      h("strong", null, "No fresh copy available"), h("p", null, "Enrich Layer could not fetch a newer profile just now. The profile below is kept."))
      : failure ? h("div", { className: "el-enrich-state el-enrich-fade", role: "alert", "data-error": failure.kind, "data-company-profile-error": "" },
        h("strong", null, companyErrorState(failure.kind).title),
        h("p", null, errorDetail(failure, companyErrorState(failure.kind))),
        finite(failure.creditCost) && failure.creditCost > 0 ? h("p", { className: "el-enrich-note" }, creditText(failure.creditCost)) : null,
        profileEntry ? null : h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-retry": "" }, disabled: !apiKey, label: `Retry ${entry?.company.name ?? domain}`,
          title: apiKey ? "Ask Enrich Layer again" : "Add your Enrich Layer API key to retry", onClick: () => enrichNow() }, "Retry"))) : null;
    // Before a full profile: Enriching under the summary while it is (or is about to be) asked for, else Enrich
    // (1 credit), or why there is none.
    const fetching = lookup?.state === "loading" || (apiKey && (wanted || (!failure && !noPage && !companyUpgradeTried.has(profileKey))));
    const offer = entry && !profileEntry ? fetching
      ? h(EnrichingLoader, { label: entry.company.name, inline: true, hook: { "data-company-enriching": "" } })
      : noPage ? h("p", { className: "el-enrich-note", "data-no-company-page": "" }, "Enrich Layer has no company page for this company, so only this free summary is available.")
        : failure ? null
          : h("div", { className: "el-enrich-row-actions" }, h(Button, { hook: { "data-enrich-company": "" }, disabled: !apiKey, label: `Enrich ${entry.company.name}`,
            title: apiKey ? "Get the full company profile from Enrich Layer" : "Add your Enrich Layer API key to enrich", onClick: () => enrichNow({ private: privateMode }) }, "Enrich")) : null;
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": (!entry && state.state === "loading") || lookup?.state === "loading" ? "true" : undefined },
      entry ? notice : null,
      profileEntry ? h(CompanyProfileCard, { entry: profileEntry, shared, lookup, apiKey, onRefresh: refresh, onOpenCompany: openSimilar, onOpenPerson })
        : entry ? h(CompanyCard, { company: entry.company, durationMs: entry.durationMs, onOpenPerson }, offer)
        : state.state === "missing" ? h("div", { className: "el-enrich-state", role: "status" }, h("strong", null, "No company found"), h("p", null, state.message),
          state.closest?.length ? h("p", { "data-closest": "" }, `Closest matches by name: ${state.closest.join("; ")}`) : null)
        : state.state === "failed" ? h("div", { className: "el-enrich-state", role: "alert", "data-company-error": "" }, h("strong", null, state.title), h("p", null, state.message),
          h("div", null, h(Button, { hook: { "data-retry": "" }, disabled: !apiKey, label: `Retry ${domain}`, title: apiKey ? "Search Enrich Layer again" : "Add your Enrich Layer API key to retry",
            onClick: () => setAttempt((count) => count + 1) }, "Retry")))
        : h(EnrichingLoader, { label: domain }));
  }
  /**
   * One company row: logo, name, website and industry, size, then the location in the company lists (results and the
   * Companies history) or, with `lookedUpBy` (a node, or null in Mine), the lookups table's Looked up by cell.
   */
  function CompanyRow({ company, at, current, onOpen, marked = false, lookedUpBy }: { company: Company; at?: number; current: boolean; onOpen: () => void; marked?: boolean; lookedUpBy?: ReactNode }) {
    const domain = companyDomain(company);
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "data-company-row": domain || company.name, "aria-current": current ? "true" : undefined, onClick: onOpen },
      h(Avatar, { name: company.name, src: company.logoUrl, size: "sm" }),
      h("span", { className: "el-enrich-name", title: company.name, "data-kind-marker": marked ? "Company" : undefined }, company.name),
      h("span", { className: "el-enrich-headline", title: company.industry || undefined }, join(domain, company.industry)),
      h("span", { className: "el-enrich-company el-enrich-col-wide" }, companySize(company)),
      lookedUpBy === undefined ? h("span", { className: "el-enrich-id el-enrich-col-wide", title: company.location || undefined }, company.location) : lookedUpBy,
      h("span", { className: "el-enrich-time" }, finite(at) ? timeAgo(at) : "")));
  }

  /**
   * One of your rows in the lookups table: avatar, name, title, company where the list is wide, `lookedUpBy` (All's
   * You; null in Mine) and the time. A failed lookup shows the error's title and, in place of the time, Retry.
   */
  function HistoryRow({ entry, lookup, identifier, current, open, apiKey, marked = false, lookedUpBy = null }: {
    entry: PersonEntry | null; lookup: PendingLookup | undefined; identifier: IdentifierFields; current: boolean; open: (key: string) => void; apiKey: string;
    marked?: boolean; lookedUpBy?: ReactNode;
  }) {
    const failed = lookup?.state === "error" && !entry;
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const name = summary?.name ?? identifier.label;
    const headline = lookup?.state === "loading" && !entry ? "Enriching…"
      : lookup?.state === "error" && !entry ? (ERROR_STATES[lookup.error.kind] ?? ERROR_STATES.service).title
      : summary?.headline; // a row has a lookup or an entry, so summary is there
    const company = summary?.company ?? "";
    return h("li", { "data-failed": failed ? "" : undefined }, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, "data-state": entry ? "done" : lookup?.state, onClick: () => open(identifier.key) },
      h(Avatar, { name: summary?.name ?? identifier.value, src: summary?.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: name, "data-kind-marker": marked ? "Person" : undefined },
        entry?.private ? h("span", { className: "el-enrich-private", role: "img", "aria-label": "Private", title: "Private: not shared with your team" }, h(LockIcon)) : null,
        name),
      h("span", { className: "el-enrich-headline", title: headline || undefined }, headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: company || undefined }, company),
      lookedUpBy,
      h("span", { className: "el-enrich-time" }, entry ? timeAgo(entry.at) : "")),
    failed ? h(RetryButton, { identifier, apiKey, className: "el-enrich-retry" }) : null);
  }

  /**
   * One teammate's row in the lookups table (Team and All): the person looked up, then who looked them up (the newest,
   * +N more; the tooltip lists everyone and when).
   */
  function TeamRow({ row, viewer, current, open, marked = false }: { row: TeamRowData; viewer: string | undefined; current: boolean; open: (row: TeamRowData) => void; marked?: boolean }) {
    const [first, ...others] = row.lookers;
    const firstName = personName(first.pubkey, viewer);
    const who = row.lookers.map((l) => `${personName(l.pubkey, viewer)} · ${dayOf(l.at)}`).join("\n");
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, onClick: () => open(row) },
      h(Avatar, { name: row.name, src: row.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: row.name, "data-kind-marker": marked ? "Person" : undefined }, row.name),
      h("span", { className: "el-enrich-headline", title: row.headline || undefined }, row.headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: row.company || undefined }, row.company),
      h("span", { className: "el-enrich-by", title: `Looked up by\n${who}` },
        h(Avatar, { name: firstName, src: personPicture(team.people.get(first.pubkey)?.picture), size: "xs" }),
        h("span", null, firstName),
        others.length ? h("span", { className: "el-enrich-more" }, `+${others.length}`) : null),
      h("span", { className: "el-enrich-time" }, timeAgo(row.at))));
  }

  /** All's Looked up by cell for your own rows: You, with your Buzz picture when there is one, else a plain You chip. */
  function YouCell({ viewer }: { viewer: string | undefined }) {
    const picture = viewer ? personPicture(team.people.get(viewer)?.picture) : "";
    return h("span", { className: "el-enrich-by", "data-you": "", title: "Looked up by you" },
      picture ? h(Avatar, { name: (viewer ? team.people.get(viewer)?.name : undefined) || "You", src: picture, size: "xs" }) : null,
      h("span", { className: picture ? undefined : "el-enrich-you" }, "You"));
  }

  /**
   * The page's remembered choices in VIEW_STORAGE: { view: "all" | "mine" | "team", kind: "all" | "people" | "companies" }.
   * Earlier versions stored "personal" (now Mine) or "team", alone or as the view; anything unreadable is All, All.
   */
  function readViewChoice(): ViewChoice {
    let raw: string | null = null;
    try { raw = storage?.getItem(VIEW_STORAGE) ?? null; } catch {}
    let stored: unknown = null;
    try { stored = raw === "team" || raw === "personal" ? { view: raw } : JSON.parse(raw ?? "null"); } catch {}
    const storedView = fieldOf(stored, "view");
    const view = storedView === "personal" ? "mine" : storedView;
    const kind = fieldOf(stored, "kind");
    return {
      view: isWhoseView(view) ? view : "all",
      kind: isHistoryKind(kind) ? kind : "all",
    };
  }
  function saveViewChoice(choice: Partial<ViewChoice>) {
    try { storage?.setItem(VIEW_STORAGE, JSON.stringify({ ...readViewChoice(), ...choice })); } catch {}
  }

  /** A person's name for a panel tab: the profile's name once there is one, else the identifier. */
  function personLabel(key: string, entries: readonly HistoryEntry[] = history.list()) {
    const entry = entries.find((item) => item.key === key) ?? teamProfiles.get(key)?.entry;
    return entry?.profile ? profileSummary(entry.profile, entry).name : entry?.label ?? pending.get(key)?.identifier.label ?? key.replace(/^\w+:/, "");
  }

  /** The page's panel for one key: a company's or a person's. */
  const detailFor = (key: string): ComponentType<{ entryKey: string; onOpenPerson: (key: string) => void; onOpenCompany: (key: string) => void }> =>
    (key.startsWith("company:") ? CompanyDetail : Detail);
  function EnrichPage({ navigation }: ComponentProps<Page["component"]> = {}) {
    // A message's Enrich button opens its person here when no panel beside the conversation can (see openPerson).
    const routed = fieldOf(fieldOf(fieldOf(navigation?.target, "route"), "params"), "person");
    const routeKey = personKey(routed) ?? companyKey(routed);
    const entries = useHistory();
    const companyEntries = useCompanies();
    const [kind, setKindState] = useState(() => readViewChoice().kind);
    const [found, setFound] = useState<CompanyResults | null>(null);
    const apiKey = useKey();
    const teamList = useTeam();
    const { teamSharing } = useSettings();
    const [view, setViewState] = useState(() => readViewChoice().view);
    const [isPrivate, setPrivateState] = useState(privateMode);
    const setPrivate = (next: boolean) => { privateMode = next; setPrivateState(next); };
    const [note, setNote] = useState("");
    const [query, setQuery] = useState("");
    const [problem, setProblem] = useState("");
    const [tabs, setTabs] = useState<string[]>([]);
    const [tab, setTab] = useState<string | null>(null);
    const [inline, setInline] = useState<string | null>(null);
    const relayConnection = useSyncExternalStore(ctx.relay?.subscribe ?? (() => () => {}), ctx.relay?.snapshot ?? (() => null), ctx.relay?.snapshot ?? (() => null));
    const split = canPanel ? panelUi.useSplit(relayConnection?.scope, "enrichlayer.enrich.person", 440, 316) : null;
    const inputRef = useRef<HTMLInputElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const focusSearch = () => (inputRef.current ?? formRef.current?.querySelector?.("input"))?.focus?.();
    function open(key: string) {
      if (!canPanel) { setInline(key); return; }
      setTabs((current) => (current.includes(key) ? current : [...current, key]));
      setTab(key);
    }
    function close(key: string) {
      setTabs((current) => {
        const next = current.filter((item) => item !== key);
        setTab((selected) => (selected === key ? next.at(-1) ?? null : selected));
        return next;
      });
    }
    function setView(next: WhoseView) {
      setViewState(next);
      saveViewChoice({ view: next });
    }
    function setKind(next: HistoryKind) {
      setKindState(next);
      saveViewChoice({ kind: next });
    }
    useEffect(() => { if (view !== "mine") readTeam(); }, [view, teamSharing]);
    useEffect(() => { if (routeKey) open(routeKey); }, [routeKey]);
    const person = query.trim() ? parseIdentifier(query) : null;
    const company = person?.error ? parseCompanyQuery(query) : null;
    const parsed = person && !person.error ? person : company && !company.error ? { ...company, kind: "company" } : person;
    // Finds before asking (history, then the team, then Enrich Layer) and says quietly where the profile came from.
    // Private applies to this lookup only: the switch goes back off as soon as it is submitted, whatever the outcome.
    function show(identifier: IdentifierFields) {
      setNote("");
      open(identifier.key);
      lookup(identifier, { private: isPrivate, background: true }).then((result) => setNote(sourceNote(result)), () => {}); // the panel and the row show a failure
      if (isPrivate) setPrivate(false);
    }
    function submit(event?: Submitted) {
      event?.preventDefault?.();
      const identifier = parseIdentifier(query);
      const companyQuery = identifier.error ? parseCompanyQuery(query) : null;
      // Something shaped like a person (an @ or a profile path) gets the person's hint, anything else the company's.
      if (identifier.error && companyQuery?.error) { setProblem(/@|\/in\//i.test(query) ? identifier.error : companyQuery.error); return; }
      setProblem("");
      setQuery("");
      if (!identifier.error) { show(identifier); return; }
      // Here the text is a company: companyQuery is parsed and valid.
      if (companyQuery && !companyQuery.error) searchCompany(companyQuery);
    }
    // Company search: the results list over the history; a website with one exact match opens it at once.
    function searchCompany(companyQuery: CompanyQuery) {
      setNote("");
      setKindState("companies"); // the results are listed under Companies; the remembered filter stays as chosen
      setFound({ query: companyQuery, state: "loading", companies: [] });
      findCompanies(companyQuery).then(({ companies, durationMs, closestByName = false }) => {
        setFound({ query: companyQuery, state: "ready", companies, durationMs, closestByName });
        if (companyQuery.domain && companies[0] && !closestByName) openCompany(companies[0], durationMs);
      }, (error: unknown) => setFound({ query: companyQuery, state: "error", companies: [], error: (ERROR_STATES[errorKind(error)] ?? ERROR_STATES.service).title }));
    }
    // Opening a result enriches it: its panel gets the full profile.
    function openCompany(item: Company, durationMs?: number) {
      const key = companyHistory.put(item, Date.now(), { durationMs }).key;
      companyWanted.set(key, { private: isPrivate });
      if (isPrivate) setPrivate(false);
      notifyPending();
      open(key);
    }
    const pendingRows = [...pending.values()].filter((lookup) => !entries.some((entry) => entry.key === lookup.identifier.key)).reverse();
    const selected = canPanel ? tab : inline;
    if (!canPanel && inline) {
      return h("div", { "data-el-enrich": "", style: { height: "100%", display: "grid", gridTemplateRows: "auto minmax(0,1fr)" } },
        h("div", { style: { padding: "var(--space-3, .75rem) var(--space-panel-inset, 1.5rem) 0" } }, h(Button, { variant: "ghost", onClick: () => setInline(null) }, "← Back to history")),
        h(detailFor(inline), { entryKey: inline, onOpenPerson: open, onOpenCompany: open }));
    }
    // What the field will look up, or why it cannot; a half-typed value stays quiet until it is a few characters long.
    const invalid = problem || (parsed?.error && query.trim().length > 3 ? parsed.error : "");
    const hint = invalid || (parsed && !parsed.error ? (parsed.kind === "email" ? `Email · ${parsed.label}` : parsed.kind === "company" ? `${parsed.domain ? "Website" : "Company"} · ${parsed.label} · no credits` : `Profile · ${parsed.label}`) : "");
    // The caption counts the rows shown (lookups in flight and failed ones included) and says how many failed.
    const shown = pendingRows.length + entries.length;
    // An ask for every section behind a profile already shown is neither looking up nor failed.
    const states = [...pendingRows, ...entries.map((entry) => lookupState(entry.key, entry))].map((lookup) => (lookup?.upgrade ? undefined : lookup?.state));
    const failed = states.filter((state) => state === "error").length;
    const looking = states.filter((state) => state === "loading").length;
    const status = hint || [looking ? "Enriching…" : "", failed ? `${failed} failed` : "", looking ? "" : note].filter(Boolean).join(" · ");
    const viewer = relaySession()?.viewer;
    const kindFilter = h("div", { className: "el-enrich-segmented", role: "group", "aria-label": "All, people or companies", "data-kind-filter": "" },
      HISTORY_KINDS.map(([id, label]) => h("button", { key: id, type: "button", "data-kind": id, "aria-pressed": kind === id ? "true" : "false", onClick: () => setKind(id) }, label)));
    // One caption row in every view: the kind filter, then the status, left-aligned.
    const caption = (text: string) => h("div", { className: "el-enrich-caption" }, kindFilter,
      h("p", { className: "el-enrich-hint", "data-invalid": invalid ? "" : undefined, "aria-live": "polite" }, text));
    const teamLoading = teamList.state === "loading" || teamList.state === "idle";
    const skeleton = (label: string) => h("div", { className: "el-enrich-table", role: "status", "aria-label": label },
      h("ul", { className: "el-enrich-list" }, [0, 1, 2].map((i) => h("li", { key: i }, h("div", { className: "el-enrich-item" },
        h("span", { className: "el-enrich-avatar", "data-size": "sm" }), h("span", { className: "el-enrich-skeleton", style: { width: "70%" } }), h("span", { className: "el-enrich-skeleton", style: { width: "50%" } }), h("span", null))))));
    const companyHead = h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
      h("span", null), h("span", null, "Name"), h("span", null, "Website · industry"),
      h("span", { className: "el-enrich-col-wide" }, "Size"), h("span", { className: "el-enrich-col-wide" }, "Location"), h("span", { className: "el-enrich-time" }, ""));
    // Company search results, above the list under Companies in every view.
    const companyResults = found ? h("div", { "data-company-results": "" },
      h("div", { className: "el-enrich-caption" },
        h("h2", null, found.closestByName ? "Closest matches by name" : `Results for ${found.query.label}`),
        h("p", { className: "el-enrich-hint", "aria-live": "polite" }, found.state === "loading" ? "Searching…" : found.state === "error" ? found.error
          : found.closestByName ? `No company with the website ${found.query.domain} was found; these are named ${found.query.name}. No credits used`
          : found.companies.length ? (found.query.domain ? "Exact website match first · no credits used" : "No credits used")
          : found.query.domain ? `No company with the website ${found.query.domain} was found.` : `No company named ${found.query.name} was found.`)),
      found.companies.length ? h("div", { className: "el-enrich-table" }, companyHead,
        h("ul", { className: "el-enrich-list" }, found.companies.map((item, i) => h(CompanyRow, { key: `${companyEntryKey(item)}:${i}`, company: item, current: selected === companyEntryKey(item), onOpen: () => openCompany(item, found.durationMs) })))) : null) : null;
    const teamSection = h("section", { "aria-label": "Team lookups" },
      kind === "companies" ? companyResults : null,
      caption(status || (teamSharing ? "Lookups you make are shared with your Buzz community, except Private ones." : "")),
      kind === "companies"
        ? h("p", { className: "el-enrich-empty", "data-team-companies": "" }, "Companies aren't shared with your team. Yours are under Mine.")
        : teamList.rows.length
        ? h("div", { className: "el-enrich-table", "data-view": "team" },
          h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
            h("span", null), h("span", null, "Name"), h("span", null, "Title"),
            h("span", { className: "el-enrich-col-wide" }, "Company"), h("span", null, "Looked up by"),
            h("span", { className: "el-enrich-time" }, "Looked up")),
          h("ul", { className: "el-enrich-list" },
            teamList.rows.map((row) => h(TeamRow, { key: row.key, row, viewer, current: selected === row.key, open: (item) => show(item) }))))
        : !teamSharing
        ? h("p", { className: "el-enrich-empty", "data-team-off": "" },
          "Team sharing is off. To share your lookups with your Buzz community and see theirs, open Settings and turn on Share lookups with my community. Emails, phone numbers and posts are never shared.")
        : teamLoading
          ? skeleton("Loading team lookups")
          : h("p", { className: "el-enrich-empty" }, teamList.state === "unavailable"
            ? "Team lookups appear here when Buzz is connected to your community."
            : "Nobody on your team has looked anyone up yet. Lookups appear here, newest first, with who looked them up."));
    const companySection = h("section", { "aria-label": "Companies" },
      companyResults,
      caption(hint),
      companyEntries.length
        ? h("div", { className: "el-enrich-table" }, companyHead,
          h("ul", { className: "el-enrich-list" }, companyEntries.map((entry) => h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key) }))))
        : h("p", { className: "el-enrich-empty" }, "Companies you open appear here, newest first. A company's full profile is shared with your team unless Private."));
    // Mine and All: kind All lists people and companies together, each with a kind marker. All adds the team's lookups
    // (people only), your own entry winning over a teammate's copy. Newest first; lookups in flight stay on top.
    const showAll = kind === "all";
    const ownKeys = new Set([...entries, ...pendingRows.map((lookup) => lookup.identifier)].map((item) => item.key));
    const teammateRows = view === "all" ? teamList.rows.filter((row) => !ownKeys.has(row.key)) : [];
    const historyRows = showAll || teammateRows.length
      ? [...entries, ...(showAll ? companyEntries : []), ...teammateRows].sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
      : entries;
    const historyCount = pendingRows.length + historyRows.length;
    const withTeam = view === "all" && teamSharing;
    // Team's table in every view: All keeps its Looked up by column (You on your rows), Mine drops it.
    const lookedUpBy = view === "all" ? h(YouCell, { viewer }) : null;
    const historySection = h("section", { "aria-label": "Lookup history" },
      caption(status),
      historyCount
        ? h("div", { className: "el-enrich-table", "data-view": view },
          h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
            h("span", null), h("span", null, "Name"), h("span", null, showAll ? "Title or website" : "Title"),
            h("span", { className: "el-enrich-col-wide" }, showAll ? "Company or size" : "Company"),
            view === "all" ? h("span", null, "Looked up by") : null,
            h("span", { className: "el-enrich-time" }, "Looked up")),
          h("ul", { className: "el-enrich-list" },
            pendingRows.map((lookup) => h(HistoryRow, { key: lookup.identifier.key, entry: teamProfiles.get(lookup.identifier.key)?.entry ?? null, lookup, identifier: lookup.identifier, current: selected === lookup.identifier.key, open, apiKey, marked: showAll, lookedUpBy })),
            historyRows.map((entry) => ("lookers" in entry
              ? h(TeamRow, { key: entry.key, row: entry, viewer, current: selected === entry.key, open: (item) => show(item), marked: showAll })
              : isCompanyEntry(entry)
              ? h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key), marked: true, lookedUpBy })
              : h(HistoryRow, { key: entry.key, entry: entry.profile ? entry : null, lookup: lookupState(entry.key, entry), identifier: entry, current: selected === entry.key, open, apiKey, marked: showAll, lookedUpBy })))))
        : withTeam && teamLoading
          ? skeleton("Loading lookups")
          : h("p", { className: "el-enrich-empty" }, withTeam
            ? (showAll ? "Lookups you and your team make, people and companies, appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too."
              : "People you and your team look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too.")
            : showAll
            ? "People and companies you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too."
            : "People you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too."));
    const browse = h("div", { "data-el-enrich": "" }, h("div", { className: "el-enrich-page" },
      h("header", { className: "el-enrich-head" }, h("h1", { className: "el-enrich-brand" },
        h("svg", { viewBox: "0 0 330 60", role: "img", "aria-label": "Enrich Layer" }, LOGOTYPE_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))))),
      apiKey ? null : h(KeyCard, { onSaved: focusSearch }),
      // One toolbar row: the search field (Enter looks up), Look up, then one tight cluster of icon controls: Don't share,
      // All | Mine | Team (whose lookups), Settings.
      h("div", { className: "el-enrich-toolbar" },
        h("form", { role: "search", onSubmit: submit, ref: formRef },
          // Buzz's SearchField, capsule variant (search-field.css .search-field), drawn here with core tokens because
          // the plugin ui exposes no SearchField: magnifier, a plain search input, Clear while there is text, and Look up
          // inside at the end, enabled once there is text (Enter submits too).
          h("label", { className: "el-enrich-search", "data-search-field": "" },
            h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
              h("circle", { cx: 11, cy: 11, r: 7 }), h("path", { d: "m20 20-3.5-3.5" })),
            h("input", { ref: inputRef, type: "search", value: query, disabled: !apiKey, enterKeyHint: "search", placeholder: SEARCH_PLACEHOLDER, "aria-label": SEARCH_LABEL,
              autoCorrect: "off", autoCapitalize: "none", spellCheck: false,
              "aria-invalid": invalid ? "true" : undefined, onChange: (event) => { setQuery(event.target.value); setProblem(""); } }),
            query ? h("button", { type: "button", className: "el-enrich-clear", "data-search-clear": "", "aria-label": "Clear search", title: "Clear",
              onClick: () => { setQuery(""); setProblem(""); inputRef.current?.focus?.(); } },
              h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", "aria-hidden": "true" }, h("path", { d: "M4.5 4.5l7 7M11.5 4.5l-7 7" }))) : null,
            h("button", { type: "submit", className: "el-enrich-search-submit", "data-search-submit": "", disabled: !apiKey || !query.trim() }, "Look up"))),

        h("div", { className: "el-enrich-tools" },
          // Don't share this lookup: the next lookup stays in the Personal history and is not shared; it then goes back off.
          teamSharing && h("button", { type: "button", className: "el-enrich-incognito", "data-private-toggle": "", "aria-pressed": isPrivate ? "true" : "false",
            "aria-label": isPrivate ? "This lookup won't be shared" : "Don't share this lookup", title: isPrivate ? "This lookup won't be shared" : "Don't share this lookup",
            onClick: () => setPrivate(!isPrivate) }, h(IncognitoIcon)),
          h("div", { className: "el-enrich-segmented", role: "group", "aria-label": "Whose lookups" },
            WHOSE_VIEWS.map(([id, text, tip]) => h("button", { key: id, type: "button", "data-view": id,
              "aria-pressed": view === id ? "true" : "false", title: tip, onClick: () => setView(id) }, text))),
          apiKey ? h(SettingsMenu, { hasHistory: shown > 0 || companyEntries.length > 0 }) : null)),
      view === "team" ? teamSection : kind === "companies" ? companySection : historySection));
    if (!canPanel || !panelUi || !split || !tabs.length) return h("div", { style: { height: "100%", overflow: "auto" } }, browse);
    // Buzz's own panel workspace beside the history: its tabs, Close and resize handle (the width is remembered
    // per community by useSplit). Narrow panes show the panel over the list.
    const labelFor = (key: string) => (key.startsWith("company:") ? companyHistory.get(key)?.company.name ?? key.slice(8) : personLabel(key, entries));
    return h("div", { ref: split.ref, className: "el-enrich-split", "data-panel-open": "" },
      browse,
      h("aside", { className: "el-enrich-panel", "aria-label": "Enrich Layer profile" },
        split.handle,
        h(panelUi.Workspace, {
          label: "Enrich Layer profiles",
          value: tab ?? tabs[tabs.length - 1],
          select: setTab,
          items: tabs.map((key) => ({ id: key, label: labelFor(key), content: h(detailFor(key), { key, entryKey: key, onOpenPerson: open, onOpenCompany: open }), close: () => close(key) })),
        })));
  }

  // ---- Enrich links under messages ----
  // Buzz's message accessory (conversation.registerAccessory, placement "message"; upstream
  // src/features/conversation/contracts.ts ComposerAccessory) draws them under the message, after its reactions. Nothing is looked up until a click; a click opens the person in Enrich Layer's panel beside the
  // conversation (ctx.panels.requestOpen, else the accessory's own open), else on the Enrich Layer page.

  // The viewer's own email addresses, from their Buzz profile, read once per session and only for a message with an email.
  let ownEmails: Set<string> | null = null;
  let ownEmailsRead: Promise<void> | null = null;
  let ownVersion = 0;
  const ownListeners = new Set<Listener>();
  const subscribeOwn = (listener: Listener) => { ownListeners.add(listener); return () => ownListeners.delete(listener); };
  function readOwnEmails() {
    if (ownEmails || ownEmailsRead) return;
    const settle = (emails: Set<string>) => { ownEmails = emails; ownVersion += 1; for (const listener of [...ownListeners]) listener(); };
    const session = relaySession();
    const viewer = session?.viewer;
    const read: ((filters: RelayFilters) => Promise<readonly RelayEventLike[]>) | undefined = typeof session?.read === "function" ? session.read : session?.readRemote;
    if (!hex64(viewer) || typeof read !== "function") { settle(new Set()); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    ownEmailsRead = Promise.race([
      Promise.resolve().then(() => read.call(session, [{ kinds: [0], authors: [viewer], limit: 1 }])).then((events) => ownEmailsFrom(events, viewer), () => new Set<string>()),
      new Promise<Set<string>>((resolve) => { timer = setTimeout(() => resolve(new Set()), 2_000); }),
    ]).then((emails) => { clearTimeout(timer); settle(emails); });
  }

  /** The conversation Buzz shows now (its navigation's current place), or undefined: a link in a message has no channel. */
  function shownChannelId() {
    try {
      const target = ctx.navigation?.snapshot?.()?.entry?.target;
      return target?.kind === "conversation" && typeof target.channelId === "string" ? target.channelId : undefined;
    } catch { return undefined; }
  }

  /**
   * Opens one person beside the conversation (the message's, else the one shown now), else on the Enrich Layer page
   * with that person selected. Never throws.
   */
  function openPerson(key: string, { channelId = shownChannelId(), threadRootId, open }: Place = {}) {
    const target = personPanelTarget(key);
    try { if (channelId && ctx.panels?.requestOpen?.({ target, channelId, ...(threadRootId ? { rootId: threadRootId } : {}) })) return; } catch {}
    try { if (open?.(target)) return; } catch {}
    try {
      Promise.resolve(navigation?.open?.({ version: 1, kind: "plugin", pluginId: "enrichlayer.enrich", pageId: "enrich", params: { person: key } })).catch(() => {});
    } catch {}
  }

  /**
   * One message's text link for one person: [Enrich] before a lookup, [Enriching…] while it runs, [Retry] after a
   * failure, and [View] once someone has looked them up (Personal history, or the team's copy opened this
   * session), from the first frame; an older copy is asked again behind it, never shown as enriching. [Enrich] and
   * [Retry] look the person up where they are (runFromBracket), without opening anything; [View] opens them beside the
   * conversation. With several people or companies in the message, each text names its identifier. Tooltip and
   * accessible name: Enrich <identifier> with Enrich Layer, or View <name> in Enrich Layer.
   */
  function MessageButton({ identifier, place, named, inline = false }: { identifier: IdentifierFields; place: Place; named?: boolean; inline?: boolean }) {
    const entries = useHistory();
    // The team's list once the page has read it: a teammate's shared lookup reads Open (nothing is read for a link).
    const teamNow = useTeam();
    const stored = entries.find((item) => item.key === identifier.key);
    const entry = (stored?.profile ? stored : null) ?? teamProfiles.get(identifier.key)?.entry ?? null;
    const shared = !entry && teamNow.state === "ready" ? teamNow.rows.find((row) => row.key === identifier.key) : null;
    // Wherever the lookup started (this link, another message, a panel, the page, the agent), from the shared state.
    const state = lookupState(identifier.key, stored)?.state;
    const run = bracketRuns.get(identifier.key);
    const shown = run === "running" ? "looking" : entry || shared ? "done" : state === "loading" ? "looking"
      : state === "error" || run === "failed" ? "failed" : "idle";
    const name = entry ? profileSummary(entry.profile, entry).name : shared ? shared.name || shared.label : "";
    const label = shown === "done" ? `View ${name} in Enrich Layer` : shown === "looking" ? `Enriching ${identifier.label}`
      : shown === "failed" ? `Retry ${identifier.label}` : `Enrich ${identifier.label} with Enrich Layer`;
    function activate() {
      if (shown === "looking") return;
      // A normal lookup: the Personal history, then the team's shared lookups, then Enrich Layer (saved and shared).
      if (shown !== "done") { runFromBracket(identifier.key, () => lookup(identifier, { via: "page", background: true })); return; }
      // An older copy is asked again behind the one opened.
      lookup(identifier, { via: "page", background: true }).catch(() => {});
      openPerson(identifier.key, place);
    }
    return h(BracketControl, { inline, state: shown, label, onActivate: activate }, messageLinkText(shown, named ? identifier.label : ""));
  }

  /**
   * One bracketed text link: a button under a message, or, inline after a link inside Buzz's anchor, a span with
   * role=button whose click, Enter or Space never reaches the anchor (the website does not open).
   */
  function BracketControl({ inline, state, label, onActivate, hook, children }: { inline: boolean; state: Shown; label: string; onActivate: () => void; hook?: DataHook; children?: ReactNode }) {
    const common = { "data-state": state, "aria-busy": state === "looking" ? "true" as const : undefined, "aria-label": label, title: label, ...hook };
    if (!inline) return h("button", { type: "button", ...common, onClick: (event: SyntheticEvent) => { event.stopPropagation(); onActivate(); } }, children);
    const activate = (event: SyntheticEvent) => { event.preventDefault(); event.stopPropagation(); onActivate(); };
    const ignore = (event: SyntheticEvent) => { event.preventDefault(); event.stopPropagation(); };
    return h("span", { role: "button", tabIndex: 0, className: "el-enrich-link-action", ...common, onClick: activate, onAuxClick: ignore,
      onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => { if (event.key === "Enter" || event.key === " ") activate(event); } }, children);
  }

  /**
   * The bracketed text of a message link, the Enrich Layer logomark before its word: [◧ Enrich], [◧ Enriching…],
   * [◧ Retry], [◧ View], with the identifier when named. The mark is hidden from assistive technology.
   */
  function messageLinkText(shown: Shown, identifier: string) {
    const words = { idle: "Enrich", looking: "Enriching", failed: "Retry", done: "View" }[shown];
    return h(React.Fragment, null, "[", h(BracketMark), `${words}${identifier ? ` ${identifier}` : ""}`, shown === "looking" ? h(EnrichingDots) : null, "]");
  }
  /**
   * The ellipsis after Enriching: three dots appearing one by one (. .. ...) in a slot of fixed width, so the line never
   * moves; the text is a static … (shown instead with reduced motion), the moving dots are drawn by the stylesheet.
   */
  function EnrichingDots() {
    return h("span", { className: "el-enrich-dots", "aria-hidden": "true" },
      h("span", { className: "el-enrich-dots-static" }, "…"), h("span", { className: "el-enrich-dot" }), h("span", { className: "el-enrich-dot" }), h("span", { className: "el-enrich-dot" }));
  }
  function BracketMark() {
    return h("svg", { className: "el-enrich-mark", viewBox: "0 0 60 60", "aria-hidden": "true", focusable: "false" },
      LOGOMARK_COLOUR_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs })));
  }

  /** The link menu's icon: the Enrich glyph at Buzz's 16px menu icon size. */
  function LinkMenuIcon() {
    return h("svg", { viewBox: "0 0 60 60", width: 16, height: 16, fill: "currentColor", "aria-hidden": "true" }, LOGOMARK_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs })));
  }

  /**
   * One message's text link for one company website, as a person's: [Enrich] (tooltip Enrich <domain> with Enrich
   * Layer), or [View] once its full profile has been looked up (View <company> in Enrich Layer); a free summary alone
   * reads [Enrich]. [Enrich] searches (no credits) and gets the full profile where it is (enrichCompanyKey), reading
   * [Enriching…] until both are done; [View] opens the company, as it does when there was no full profile to get.
   */
  function CompanyButton({ website, place, named, inline = false }: { website: MessageWebsite; place: Place; named?: boolean; inline?: boolean }) {
    const companies = useCompanies();
    useSyncExternalStore(subscribePending, () => pendingVersion);
    const search = useCompanySearch(website.key);
    const entry = companyEntryFor(companies, website.key);
    const profileKey = entry?.key ?? website.key;
    // The free summary alone is not enriched: [Enrich] until the full profile is kept (or a teammate's opened).
    const done = companyEnriched(entry) || teamCompanies.has(profileKey);
    const profile = companyPending.get(profileKey);
    const run = bracketRuns.get(website.key);
    const shown = run === "running" ? "looking" : done ? "done" : search?.state === "loading" || profile?.state === "loading" ? "looking"
      : search?.state === "failed" || profile?.state === "error" || run === "failed" ? "failed" : run === "answered" ? "done" : "idle";
    const name = entry?.company.name ?? teamCompanies.get(profileKey)?.company.name ?? website.label;
    const label = shown === "done" ? `View ${name} in Enrich Layer` : shown === "looking" ? `Enriching ${website.label}`
      : shown === "failed" ? `Retry ${website.label}` : `Enrich ${website.label} with Enrich Layer`;
    function activate() {
      if (shown === "looking") return;
      if (shown === "done") openPerson(website.key, place);
      else runFromBracket(website.key, () => enrichCompanyKey(website.key));
    }
    return h(BracketControl, { inline, state: shown, label, hook: { "data-company-button": website.domain }, onActivate: activate },
      messageLinkText(shown, named ? website.label : ""));
  }

  /** Buzz's globe link icon (Tabler's world outline, as Buzz's GlobeIcon), 1em. */
  function GlobeIcon() {
    return h("svg", { className: "el-enrich-link-icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
      GLOBE_PATHS.map((d) => h("path", { key: d, d })));
  }
  /**
   * A profile or company website link in a message, as Buzz draws a bare web link (LinkLabel): the globe and the URL,
   * shortened past 45 characters to its first 34 and last 10, the icon kept with the first character. Then, in a
   * message and with a key saved, a non-breaking space and [Enrich] / [Enriching…] / [Retry] / [View].
   * A labeled link shows its URL: Buzz gives renderers no label. A composer or preview (interactive false) draws the
   * link only.
   */
  function EnrichLink({ url, interactive }: LinkProps) {
    const apiKey = useKey();
    const key = webLinkKey(url);
    const characters = Array.from(url);
    const text = characters.length > 45 ? `${characters.slice(0, 34).join("")}…${characters.slice(-10).join("")}` : url;
    const link = h("span", { className: "el-enrich-link-url", "data-link-kind": "web" },
      h("span", { className: "el-enrich-link-lead" }, h(GlobeIcon), characters[0] ?? ""), text.slice((characters[0] ?? "").length));
    if (!interactive || !apiKey || !key) return link;
    // Any other key is a profile URL's (webLinkKey), so the URL parses as that person.
    const person = key.startsWith("company:") ? null : parseIdentifier(url);
    const bracket = key.startsWith("company:")
      ? h(CompanyButton, { website: { key, domain: key.slice("company:".length), label: key.slice("company:".length) }, place: {}, inline: true })
      : person && !person.error ? h(MessageButton, { identifier: person, place: {}, inline: true }) : null;
    return h(React.Fragment, null, link, " ", bracket);
  }

  /**
   * In a person's panel opened from an email: Look up <domain>, the company of the address (a company website, not
   * the viewer's own domain), opened in this panel's place.
   */
  function EmailCompanyOffer({ email, context }: { email: string; context?: PanelContext }) {
    useSyncExternalStore(subscribeOwn, () => ownVersion);
    useEffect(() => { readOwnEmails(); }, []);
    const domain = websiteDomain(email.split("@")[1] ?? "");
    if (!domain || !isCompanySite(domain) || !ownEmails || [...ownEmails].some((own) => own.split("@")[1] === domain)) return null;
    const key = `company:${domain}`;
    const open = () => {
      const target = personPanelTarget(key);
      try { if (context?.push?.(target) || context?.open?.(target)) return; } catch {}
      openPerson(key, { channelId: context?.channelId, threadRootId: context?.rootId });
    };
    return h("div", { className: "el-enrich-row-actions", "data-email-company": domain },
      h(Button, { title: `Look up ${domain} in Enrich Layer`, onClick: open }, `Look up ${domain}`));
  }

  function MessageButtons({ message, channelId, threadRootId, open }: AccessoryProps) {
    const apiKey = useKey();
    useSyncExternalStore(subscribeOwn, () => ownVersion);
    const skipped = !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest;
    const text = skipped ? "" : message.forward?.note ?? message.content;
    // Links carry their own [Enrich] where Buzz lets plugins draw links (registerLink); only emails, which Buzz draws
    // as text, keep a line under the message there. An email's company is offered in the person's panel.
    const identifiers = React.useMemo(() => (apiKey ? messageIdentifiers(text, { ownEmails }) : [])
      .filter((identifier) => !linksInline || identifier.kind === "email"), [apiKey, text, ownVersion]);
    const websites = React.useMemo(() => (apiKey && !linksInline ? messageWebsites(text, { ownEmails, emails: false }) : []), [apiKey, text, ownVersion]);
    const hasEmail = identifiers.some((identifier) => identifier.kind === "email");
    useEffect(() => { if (hasEmail) readOwnEmails(); }, [hasEmail]);
    // An email waits for the viewer's own addresses (once a session), so their own never flashes up.
    if ((!identifiers.length && !websites.length) || (hasEmail && !ownEmails)) return null;
    const place = { channelId, threadRootId, open };
    const named = identifiers.length + websites.length > 1;
    return h("div", { "data-el-enrich-message": "", role: "group", "aria-label": "Enrich Layer" },
      identifiers.map((identifier) => h(MessageButton, { key: identifier.key, identifier, place, named })),
      websites.map((website) => h(CompanyButton, { key: website.key, website, place, named })));
  }
  /** A failure while drawing the buttons leaves the message as Buzz drew it. */
  class MessageButtonsBoundary extends React.Component<AccessoryProps, { failed: boolean }> {
    constructor(props: AccessoryProps) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() {}
    render() { return this.state.failed ? null : h(MessageButtons, this.props); }
  }
  function EnrichMessageAccessory(props: AccessoryProps) {
    return h(MessageButtonsBoundary, props);
  }

  /** One person in Buzz's panel beside the conversation, named by their profile once it is there. */
  const useTabTitle = (() => { try { return typeof panels?.useTabTitle === "function" ? panels.useTabTitle : null; } catch { return null; } })();
  function PersonPanel({ target, context }: ComponentProps<Panel["component"]>) {
    const linked = String(target).startsWith(PERSON_PANEL_PREFIX) ? null : webLinkKey(target);
    const key = personKey(target) ?? (linked?.startsWith("company:") ? null : linked);
    const company = key ? null : companyKey(target) ?? linked;
    // Opened from a profile link's link menu: the same lookup as the message's button (history, the team, then Enrich
    // Layer); the panel shows it looking from the first frame.
    // key and linked are a profile URL's person (webLinkKey), so target parses as that person.
    const parsedLink = key && linked ? parseIdentifier(target) : null;
    const linkedPerson = parsedLink && !parsedLink.error ? parsedLink : null;
    useEffect(() => {
      if (!linkedPerson || !key || lookupState(key, history.get(key))?.state === "loading") return;
      lookup(linkedPerson, { via: "page", background: true }).catch(() => {});
    }, [target]);
    const entries = useHistory();
    const companies = useCompanies();
    useTeam();
    useTabTitle?.(key ? personLabel(key, entries) : company ? companies.find((item) => item.key === company)?.company.name ?? company.slice(8) : "Enrich Layer");
    if (company) {
      // A person at this company opens in this panel's place, else beside the conversation or on the page.
      const openPersonHere = (personKeyToOpen: string) => {
        const target = personPanelTarget(personKeyToOpen);
        try { if (context?.push?.(target) || context?.open?.(target)) return; } catch {}
        openPerson(personKeyToOpen, { channelId: context?.channelId, threadRootId: context?.rootId });
      };
      return h(CompanyDetail, { entryKey: company, onOpenPerson: openPersonHere });
    }
    const companyOffer = key?.startsWith("email:") ? h(EmailCompanyOffer, { email: key.slice("email:".length), context }) : null;
    return key ? h(Detail, { entryKey: key, starting: linkedPerson, companyOffer })
      : h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This link does not name a person."));
  }

  // Profile and company website links get [Enrich] inline, after the link inside Buzz's anchor. The order wins over
  // Buzz's catch-all web link (100) and leaves links another renderer claims at the default band (0) or lower to it.
  // A registration Buzz rejects fails activation, so the error shows in Settings and plugin_status; only the link menu
  // field, which an older Buzz may refuse, is retried without.
  let linksInline = false;
  if (typeof ctx.conversation?.registerLink === "function") {
    ctx.conversation.registerLink({ id: "enrich-links", title: "Enrich Layer", matches: (url) => webLinkKey(url) !== null, order: 50,
      className: "el-enrich-link", component: EnrichLink });
    linksInline = true;
  }
  ctx.conversation?.registerAccessory?.({ id: "enrich-people", title: "Enrich Layer", placement: "message", component: EnrichMessageAccessory });
  // Its own targets, and web links to a profile or a company website, whose link menu offers Enrich profile.
  const personPanel: Panel = { id: "person", title: "Enrich Layer", component: PersonPanel,
    matches: (target) => (String(target).startsWith(PERSON_PANEL_PREFIX) ? personKey(target) !== null || companyKey(target) !== null : webLinkKey(target) !== null) };
  const withLinkMenu: HostPanel = { ...personPanel, linkMenu: { label: "Enrich profile", icon: LinkMenuIcon } };
  if (typeof ctx.panels?.register === "function") {
    try { ctx.panels.register(withLinkMenu); } catch { ctx.panels.register(personPanel); }
  }

  ctx.pages.register({
    id: "enrich",
    title: "Enrich Layer",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => personKey(fieldOf(params, "person")) !== null || companyKey(fieldOf(params, "person")) !== null },
    component: EnrichPage,
  });
}
