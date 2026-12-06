// ---------------------------------------------------------------------------------------------------------------
// A person's lookup, shared by the page, its panels, the message links and the agent: find before asking.

import type { HistoryEntry, IdentifierFields, LookupResult, LookupVia, PendingLookup, PersonEntry, TeamHeld } from "./types";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { asEnrichError, lookupError, lookupPerson } from "./api";
import { ALL_SECTIONS } from "./constants";
import { profileSummary } from "./profile";
import { readKey } from "./settings";

/** How one lookup is made: from the page or the agent, and kept off the team when private. */
type LookupOptions = { via?: LookupVia; private?: boolean };

export type PersonLookups = ReturnType<typeof createPersonLookups>;

export function createPersonLookups(rt: Runtime, sync: TeamSync) {
  const { ctx, history, pending, pendingChanges, storage, teamProfiles } = rt;
  // Lookups from before every optional section was asked for, already asked again this session (once each).
  const upgraded = new Set<string>();

  /**
   * The one Enrich Layer lookup the page, the agent and Refresh share: the result goes to the Personal history and
   * to the team unless it is private. A failure is shown from `pending` and, when no profile is kept for the person, also
   * recorded in the history (never shared) so it outlives a reload; a failed Refresh keeps the profile already there.
   * A private lookup, and any later lookup or Refresh of a person kept private, is saved but never shared.
   */
  async function enrich(identifier: IdentifierFields, { fresh = false, via = "page", private: isPrivate = false, upgrade = false }: LookupOptions & { fresh?: boolean; upgrade?: boolean } = {}): Promise<PersonEntry> {
    pending.set(identifier.key, { identifier, state: "loading", refresh: fresh, ...(upgrade ? { upgrade: true } : {}) });
    pendingChanges.notify();
    try {
      const { profile, creditCost, durationMs } = await lookupPerson(ctx.host, readKey(storage), identifier, { backoff: rt.backoff, fresh });
      const keepPrivate = isPrivate || history.get(identifier.key)?.private === true;
      const entry = history.put(identifier, profile, Date.now(), { creditCost, durationMs, private: keepPrivate });
      teamProfiles.delete(identifier.key);
      pending.delete(identifier.key);
      pendingChanges.notify();
      sync.publishLookup(entry, via);
      return entry;
    } catch (error) {
      const failure = asEnrichError(error);
      pending.set(identifier.key, { identifier, state: "error", refresh: fresh, ...(upgrade ? { upgrade: true } : {}), error: lookupError(failure) });
      // A 409 (no fresh copy) answers a Refresh; it is not a lookup that failed.
      if (failure.kind !== "stale") history.fail(identifier, failure, Date.now(), { private: isPrivate || history.get(identifier.key)?.private === true });
      pendingChanges.notify();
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
  async function lookup(identifier: IdentifierFields, { via = "page", private: isPrivate = false, background = false }: LookupOptions & { background?: boolean } = {}): Promise<LookupResult> {
    const own = history.get(identifier.key);
    const held = own?.profile ? null : teamProfiles.get(identifier.key);
    let older: LookupResult | null = own?.profile ? { entry: own, source: "history" } : held ? { entry: held.entry, source: "team", by: held } : null;
    if (!older) {
      const searching: PendingLookup = { identifier, state: "loading" };
      pending.set(identifier.key, searching);
      pendingChanges.notify();
      try { older = await earlierLookup(identifier); } catch { older = null; }
      if (older && pending.get(identifier.key) === searching) {
        pending.delete(identifier.key);
        pendingChanges.notify();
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
  function upgradeInBackground(identifier: IdentifierFields, older: LookupResult, { via = "page", private: isPrivate = false }: LookupOptions = {}) {
    if (upgraded.has(identifier.key) || pending.get(identifier.key)?.state === "loading" || !readKey(storage)) return;
    upgraded.add(identifier.key);
    enrich(identifierOf(identifier), { via, private: isPrivate, upgrade: true }).catch(() => { if (older.source === "team") history.forgetFailure(identifier.key); });
  }
  /** Shares a private lookup with the team on request: marks it shared and publishes it once. */
  async function shareLookup(key: string) {
    const entry = history.share(key);
    return entry ? sync.publishLookup(entry, "page") : false;
  }

  /** A lookup already here or shared by the team, without asking Enrich Layer, or null. Never throws. */
  async function earlierLookup(identifier: IdentifierFields): Promise<LookupResult | null> {
    const own = history.get(identifier.key);
    if (own?.profile) return { entry: own, source: "history" };
    const held = teamProfiles.get(identifier.key);
    if (held) return { entry: held.entry, source: "team", by: held };
    let found: TeamHeld | null = null;
    try { found = await sync.findTeamLookup(identifier); } catch {}
    if (!found) return null;
    teamProfiles.set(identifier.key, found);
    // The team's copy stands in for a failure recorded earlier.
    history.forgetFailure(identifier.key);
    pendingChanges.notify();
    return { entry: found.entry, source: "team", by: found };
  }

  /** A lookup's state: in flight or failed this session, else a failure recorded in the history (kept across reloads). */
  function lookupState(key: string, stored: HistoryEntry | null | undefined): PendingLookup | undefined {
    return pending.get(key) ?? (stored && !stored.profile ? { identifier: stored, state: "error", error: stored.error } : undefined);
  }
  /** Asks Enrich Layer again for a failed lookup; success replaces the failure, a failure is shown where it was. */
  function retry(identifier: IdentifierFields) {
    enrich(identifierOf(identifier)).catch(() => {});
  }
  /** Asks Enrich Layer for a freshly fetched profile (Refresh); a 409 keeps the one shown. */
  function refresh(identifier: IdentifierFields) {
    return enrich(identifierOf(identifier), { fresh: true }).catch(() => {});
  }

  /** A person's name for a panel tab: the profile's name once there is one, else the identifier. */
  function personLabel(key: string, entries: readonly HistoryEntry[] = history.list()) {
    const entry = entries.find((item) => item.key === key) ?? teamProfiles.get(key)?.entry;
    return entry?.profile ? profileSummary(entry.profile, entry).name : entry?.label ?? pending.get(key)?.identifier.label ?? key.replace(/^\w+:/, "");
  }

  return { enrich, lookup, upgradeInBackground, shareLookup, earlierLookup, lookupState, retry, refresh, personLabel };
}

/** Only the identifier's own fields, as a lookup keeps them (an entry or a parsed identifier carries more). */
const identifierOf = (identifier: IdentifierFields): IdentifierFields => ({ key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label });
