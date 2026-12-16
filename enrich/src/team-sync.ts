// ---------------------------------------------------------------------------------------------------------------
// Team lookups over Buzz's relay: the Team list, teammates' shared profiles, sharing this person's own lookups.

import type { CompanyEntry, IdentifierFields, LookupVia, PersonEntry, PersonProfile, RelayEventLike, SharedBy, TeamCompanyLookup, TeamHeld, TeamLookup, TeamPerson } from "./types";
import type { RelayFilters, RelaySession, Runtime } from "./runtime";
import { dayOf } from "./profile";
import { readTeamSharing, storageOrNone } from "./settings";
import { readStoredJson, writeStored } from "./standard/storage";
import { TEAM_INDEX_D, TEAM_KIND, TEAM_LOOKUP_D, TEAM_READ_TIMEOUT_MS, companyLookupEvent, hex64, indexEvent, isTeamEvent, lookupEvent, parseCompanyLookupEvent, parseLookupEvent, peopleFrom, teamRows } from "./team";
import { within } from "./timing";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare const VERSION: string;

/**
 * The Enrich Layer version whose shared lookups each community refused, by relay scope (`origin:viewer`), as JSON:
 * { [scope]: version }. Buzz 1.0.16 and later sign kind 30315 only as a `general` user status (validation.rs,
 * valid_status), so every shared lookup fails with "Status rejected" and stays in Buzz's outbox, which refuses every
 * send, the person's own messages too, at 256 outstanding (outbox.ts MAX_PENDING). Once refused, that version shares
 * nothing more there; lookups and reading teammates' shared lookups go on.
 */
export const TEAM_SHARE_REFUSED_STORAGE = "enrichlayer.enrich.share-refused.v1";

type Outbox = NonNullable<RelaySession["outbox"]>;
type OutboxItem = ReturnType<Outbox["snapshot"]>[number];
/** A send Buzz's outbox has given up on: failed, never confirmed, or refused by the relay. */
const settledFailure = (item: OutboxItem) => item.delivery === "failed" || item.delivery === "unknown" || item.refused === true;
/** A refusal a retry cannot change: the relay's (`refused`), or Buzz's signer turning the event down before it left. */
const refusedSend = (item: OutboxItem) => item.refused === true || /(Status|Message) rejected/.test(item.error ?? "");

/** A teammate's shared lookup that carries its full profile. */
type TeamLookupWithProfile = TeamLookup & { profile: PersonProfile };
/** What a "From Dana's lookup" note is about: this computer's history, a new request, or a teammate's shared copy. */
type NotedSource = Readonly<{ source: "history" | "api"; by?: undefined } | { source: "team"; by: SharedBy }>;

export type TeamSync = ReturnType<typeof createTeamSync>;

export function createTeamSync(rt: Runtime) {
  const { history, storage } = rt;
  /** A relay read that settles with `late()` (its value, or its throw) once TEAM_READ_TIMEOUT_MS has passed. */
  const readSoon = <U>(session: RelaySession, filters: RelayFilters, late: () => U) => within(rt.readRelay(session, filters), TEAM_READ_TIMEOUT_MS, late);
  const timedOut = (): never => { throw new Error("timeout"); };
  /** The relay session when it can read (readRemote or read), else null. */
  function readableSession() {
    const session = rt.relaySession();
    return !session || (typeof session.readRemote !== "function" && typeof session.read !== "function") ? null : session;
  }
  /**
   * The outbox a lookup is shared through, or null while sharing is off, the lookup is `withheld`, the relay takes no
   * team events or this community refused them (sharingRefused). Clears earlier failed shares first (clearFailedShares).
   */
  function sharingOutbox(outbox: RelaySession["outbox"] | undefined, withheld: boolean | undefined, scope: string) {
    if (!readTeamSharing(storage) || withheld || typeof outbox?.send !== "function" || outbox.supports?.(TEAM_KIND) !== true) return null;
    clearFailedShares(outbox, scope);
    return sharingRefused(scope) ? null : outbox;
  }

  /** The relay scope (`origin:viewer`) shares are kept under, or "" when Buzz names none. */
  function relayScope() {
    try { const scope = rt.ctx.relay?.snapshot?.()?.scope; return typeof scope === "string" ? scope : ""; } catch { return ""; }
  }
  // Scopes that refused this version's shares in this window, beside TEAM_SHARE_REFUSED_STORAGE, so storage that is
  // full or blocked cannot make every lookup send again.
  const refusedScopes = new Set<string>();
  /** Whether this community refused this version's shared lookups. */
  function sharingRefused(scope = relayScope()) {
    if (refusedScopes.has(scope)) return true;
    const stored = readStoredJson(TEAM_SHARE_REFUSED_STORAGE, storageOrNone(storage));
    return Boolean(scope) && typeof stored === "object" && stored !== null && Reflect.get(stored, scope) === VERSION;
  }
  function markSharingRefused(scope: string) {
    refusedScopes.add(scope);
    if (scope) {
      const stored = readStoredJson(TEAM_SHARE_REFUSED_STORAGE, storageOrNone(storage));
      writeStored(TEAM_SHARE_REFUSED_STORAGE, JSON.stringify({ ...(typeof stored === "object" && stored !== null ? stored : {}), [scope]: VERSION }), storageOrNone(storage));
    }
    if (!rt.team.shareRefused) rt.setTeam({ shareRefused: true });
  }
  /**
   * Dismisses Enrich's own team events (isTeamEvent) that settled as failed, unconfirmed or refused from Buzz's outbox,
   * and stops sharing in this scope when one was refused. Buzz keeps a failed send until someone dismisses it, and a
   * shared lookup has no message row anyone could dismiss. Never anything else: a `general` status, another plugin's
   * event or a chat message stays, and so does a send in flight. Returns how many; never throws.
   */
  function clearFailedShares(outbox: RelaySession["outbox"] | undefined, scope: string) {
    let items: readonly OutboxItem[] = [];
    try { items = outbox?.snapshot?.() ?? []; } catch { return 0; }
    let cleared = 0;
    for (const item of items) {
      if (!item?.event || !isTeamEvent(item.event) || !settledFailure(item)) continue;
      if (refusedSend(item)) markSharingRefused(scope);
      try { Promise.resolve(outbox?.dismiss?.(item.event.id)).catch(() => {}); cleared++; } catch {}
    }
    return cleared;
  }
  /** Clears the share `id` from the outbox once it settles as failed (clearFailedShares); stops watching once it settles. */
  function watchShare(outbox: Outbox, id: unknown, scope: string) {
    if (typeof id !== "string" || typeof outbox.subscribe !== "function") return;
    let stop = () => {};
    let held = false;
    const done = () => { stop(); rt.activation.signal.removeEventListener("abort", done); };
    const check = () => {
      let item: OutboxItem | undefined;
      try { item = outbox.snapshot?.().find((entry) => entry?.event?.id === id); } catch {}
      // The outbox lists outstanding sends only: one it held that is gone was confirmed or dismissed.
      if (!item) { if (held) done(); return; }
      held = true;
      if (item.delivery === "accepted" || item.delivery === "seen") done();
      else if (settledFailure(item)) { clearFailedShares(outbox, scope); done(); }
    };
    try { stop = outbox.subscribe(check); } catch { return; }
    rt.activation.signal.addEventListener("abort", done);
    check();
  }
  /** At start and whenever the community or sign-in changes: clears earlier failed shares and reads the refusal record. */
  function clearOnConnect() {
    const session = rt.relaySession();
    const scope = relayScope();
    if (session?.outbox) {
      clearFailedShares(session.outbox, scope);
      // Buzz loads its outbox from disk after connecting; what it held from earlier runs is listed once that is done.
      try { Promise.resolve(session.outbox.ready?.()).then(() => clearFailedShares(session.outbox, scope), () => {}); } catch {}
    }
    const refused = sharingRefused(scope);
    if (rt.team.shareRefused !== refused) rt.setTeam({ shareRefused: refused });
  }
  {
    let connected: RelaySession | null = null;
    const onRelay = () => {
      const session = rt.relaySession();
      if (session === connected) return;
      connected = session;
      clearOnConnect();
    };
    onRelay();
    try { const stop = rt.ctx.relay?.subscribe?.(onRelay); if (typeof stop === "function") rt.activation.signal.addEventListener("abort", () => stop()); } catch {}
  }

  /** Buzz names and pictures for these authors, cached for the session. Never throws. */
  async function readPeople(session: RelaySession, pubkeys: readonly string[]): Promise<Map<string, TeamPerson>> {
    const missing = [...new Set(pubkeys)].filter((pubkey) => !rt.team.people.has(pubkey));
    if (!missing.length) return rt.team.people;
    try {
      const found = peopleFrom(await readSoon(session, [{ kinds: [0], authors: missing, limit: missing.length * 2 }], timedOut));
      const people = new Map(rt.team.people);
      for (const pubkey of missing) people.set(pubkey, found.get(pubkey) ?? { name: "", picture: "" });
      rt.setTeam({ people });
    } catch {}
    return rt.team.people;
  }
  function personName(pubkey: string, viewer: string | undefined) {
    if (pubkey === viewer) return "You";
    return rt.team.people.get(pubkey)?.name || "A teammate";
  }
  /** The picture Buzz serves for a Buzz identity (its media proxy when it has one). */
  function personPicture(picture: string | undefined) {
    if (!picture) return "";
    try { const media = rt.relaySession()?.media?.(picture, "small"); return typeof media === "string" && media ? media : picture; } catch { return picture; }
  }

  /** Reads everyone's lookup lists into the Team list. Never throws. */
  async function readTeam() {
    if (!readTeamSharing(storage)) { rt.setTeam({ state: "off" }); return; }
    const session = readableSession();
    if (!session) { rt.setTeam({ state: "unavailable" }); return; }
    rt.setTeam({ state: rt.team.rows.length ? "ready" : "loading" });
    try {
      const indexes = await readSoon(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_INDEX_D], limit: 500 }], timedOut) ?? [];
      const rows = teamRows(indexes);
      // The viewer's own name and picture too, for the You in All's Looked up by column.
      const viewer = session.viewer;
      await readPeople(session, [...rows.flatMap((row) => row.lookers.map((l) => l.pubkey)), ...(hex64(viewer) ? [viewer] : [])]);
      rt.setTeam({ state: "ready", rows, indexes });
    } catch {
      rt.setTeam({ state: rt.team.rows.length ? "ready" : "unavailable" });
    }
  }

  /**
   * The newest shared lookup of one key that `parse` reads and `keep` accepts, its author's name read, or null.
   * A slow relay must not hold up a lookup: after TEAM_READ_TIMEOUT_MS it goes to Enrich Layer instead.
   */
  async function newestShared<P extends SharedBy, T extends P>(key: string, parse: (event: RelayEventLike) => P | null, keep: (item: P) => item is T): Promise<T | null> {
    if (!readTeamSharing(storage)) return null;
    const session = readableSession();
    if (!session) return null;
    const events = await readSoon(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_LOOKUP_D + key], limit: 50 }], () => []);
    const found = (events ?? []).map(parse).filter((item): item is T => item !== null && keep(item)).sort((a, b) => b.at - a.at)[0];
    if (!found) return null;
    await readPeople(session, [found.pubkey]);
    return found;
  }
  /** A teammate's (or this person's own, from another computer) shared lookup with its full profile, newest first, or null. */
  async function findTeamLookup(identifier: IdentifierFields): Promise<TeamHeld | null> {
    const found = await newestShared(identifier.key, parseLookupEvent, (item): item is TeamLookupWithProfile => Boolean(item.profile) && item.key === identifier.key);
    if (!found) return null;
    return { entry: { key: found.key, kind: found.kind, value: found.value, label: found.label, at: found.at, profile: found.profile, ...(found.sections ? { sections: found.sections } : {}),
      ...(found.durationMs !== undefined ? { durationMs: found.durationMs } : {}) },
      pubkey: found.pubkey, at: found.at };
  }
  /** A teammate's shared profile of this company, newest first, or null. Never throws. */
  async function findTeamCompany(key: string): Promise<TeamCompanyLookup | null> {
    try {
      return await newestShared(key, parseCompanyLookupEvent, (item): item is TeamCompanyLookup => item.key === key && !item.summarized);
    } catch { return null; }
  }

  /** Shares one of this person's lookups with the community, then their updated list (private ones left out). Resolves to whether both were sent; never throws. */
  async function publishLookup(entry: PersonEntry, via: LookupVia) {
    const session = rt.relaySession();
    const relayOutbox = session?.outbox;
    const scope = relayScope();
    try {
      const outbox = sharingOutbox(relayOutbox, entry.private, scope);
      if (!outbox) return false;
      watchShare(outbox, await outbox.send(lookupEvent(entry, via)), scope);
      const index = indexEvent(history.list().filter((item): item is PersonEntry => Boolean(item.profile) && !item.private));
      watchShare(outbox, await outbox.send(index), scope);
      // The Team list shows this lookup at once, without waiting for a new read.
      const viewer = session?.viewer;
      if (rt.team.state === "ready" && hex64(viewer)) {
        const indexes = [...(rt.team.indexes ?? []).filter((event) => event.pubkey !== viewer), { ...index, pubkey: viewer, created_at: Math.floor(Date.now() / 1000) }];
        rt.setTeam({ rows: teamRows(indexes), indexes });
      }
      return true;
    } catch {
      return false;
    }
  }
  /** Shares one company profile with the community unless it is private or sharing is off. Never throws. */
  async function publishCompany(entry: CompanyEntry, via: LookupVia) {
    const relayOutbox = rt.relaySession()?.outbox;
    const scope = relayScope();
    try {
      const outbox = sharingOutbox(relayOutbox, entry.private || !entry.profile, scope);
      if (!outbox) return false;
      const input = companyLookupEvent(entry, via);
      if (!input) return false;
      watchShare(outbox, await outbox.send(input), scope);
      return true;
    } catch { return false; }
  }

  /** "From Dana's lookup · Dec 3, 2026" or "From your history". */
  function sourceNote(result: NotedSource) {
    if (result.source === "history") return "From your history";
    if (result.source !== "team") return "";
    const name = personName(result.by.pubkey, rt.relaySession()?.viewer);
    return name === "You" ? `From your lookup · ${dayOf(result.by.at)}` : `From ${name}'s lookup · ${dayOf(result.by.at)}`;
  }

  return { readPeople, personName, personPicture, readTeam, findTeamLookup, findTeamCompany, publishLookup, publishCompany, sourceNote, sharingRefused };
}
