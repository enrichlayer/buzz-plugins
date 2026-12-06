// ---------------------------------------------------------------------------------------------------------------
// Team lookups over Buzz's relay: the Team list, teammates' shared profiles, sharing this person's own lookups.

import type { CompanyEntry, IdentifierFields, LookupVia, PersonEntry, PersonProfile, RelayEventLike, SharedBy, TeamCompanyLookup, TeamHeld, TeamLookup, TeamPerson } from "./types";
import type { RelayFilters, RelaySession, Runtime } from "./runtime";
import { dayOf } from "./profile";
import { readTeamSharing } from "./settings";
import { TEAM_INDEX_D, TEAM_KIND, TEAM_LOOKUP_D, TEAM_READ_TIMEOUT_MS, companyLookupEvent, hex64, indexEvent, lookupEvent, parseCompanyLookupEvent, parseLookupEvent, peopleFrom, teamRows } from "./team";
import { within } from "./timing";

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
  /** The outbox a lookup is shared through, or null while sharing is off, the lookup is `withheld` or the relay takes no team events. */
  function sharingOutbox(outbox: RelaySession["outbox"] | undefined, withheld: boolean | undefined) {
    return !readTeamSharing(storage) || withheld || typeof outbox?.send !== "function" || outbox.supports?.(TEAM_KIND) !== true ? null : outbox;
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
    try {
      const outbox = sharingOutbox(relayOutbox, entry.private);
      if (!outbox) return false;
      await outbox.send(lookupEvent(entry, via));
      const index = indexEvent(history.list().filter((item): item is PersonEntry => Boolean(item.profile) && !item.private));
      await outbox.send(index);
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
    try {
      const outbox = sharingOutbox(relayOutbox, entry.private || !entry.profile);
      if (!outbox) return false;
      const input = companyLookupEvent(entry, via);
      if (!input) return false;
      await outbox.send(input);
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

  return { readPeople, personName, personPicture, readTeam, findTeamLookup, findTeamCompany, publishLookup, publishCompany, sourceNote };
}
