// Vertical Int's team-daily while Control Panel's roster cannot be read: who the channel-members fallback leaves out,
// and which keys it counts as one person. A copy of Control Panel's people registry as of 2026-12-09 (people marked
// standup_exempt, and the confirmed Buzz links in identity_mappings); Control Panel's own roster, whenever it answers,
// is the source and replaces the fallback. Matched by Buzz public key only, never by a display name, since names repeat.
import type { HostProfile, RosterPerson } from "./types";

/** Buzz keys of the people Control Panel marks exempt from standups (management): never required in the fallback. */
export const TEAM_DAILY_EXEMPT: ReadonlySet<string> = new Set([
  "299a9fb70e8971bc3dacc9c7eca750522331ac307c9f01df80773fc09ad39b36",
  "2426e90807d1652f60febea5042bc2ba18899e12fbc439d8a7e5429354e6287c",
  "a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431",
  "08bb1ba6354bf8333312ce13ccbf845cd7e9e6c36abeb85e147559a32bee521a",
  "0df541cf280bdfc410b869c926a506b4cad0f6765763a827068402a138ca56ea",
]);

/** An unused duplicate Buzz key, with the key its owner uses: the duplicate's posts count in the owner's row, and the
 * duplicate is never listed as a person of its own. */
export const TEAM_DAILY_SAME_AS: ReadonlyMap<string, string> = new Map([
  ["fc083ceeb69f4eba4870a9ff262bba626dadbadc23c2c82fbd88eac459a6da96", "15ddc3379dcf9aaff50de64f4a777f40336b4db3d76e06c4b904184d5cf888eb"],
]);

const NONE: ReadonlySet<string> = new Set();
const NO_ALIASES: ReadonlyMap<string, string> = new Map();

/**
 * The channel's members as roster people: agents left out, each with their profile name (or the start of their key).
 * In team-daily, also without Control Panel's exempt people, and with a duplicate key folded into its owner's row
 * (owner's key first), so a post from either key is that person's: an owner's row carries its duplicates whether or
 * not they are still members, and a duplicate that is a member without its owner stands in for the owner's row.
 */
export function memberPeople(members: readonly string[], profiles: ReadonlyMap<string, HostProfile>, teamDaily: boolean): RosterPerson[] {
  const exempt = teamDaily ? TEAM_DAILY_EXEMPT : NONE;
  const sameAs = teamDaily ? TEAM_DAILY_SAME_AS : NO_ALIASES;
  const people = new Map<string, string[]>();
  for (const id of members) {
    if (profiles.get(id)?.isAgent || exempt.has(id)) continue;
    const owner = sameAs.get(id) ?? id;
    if (people.has(owner)) continue;
    people.set(owner, [owner, ...[...sameAs].filter(([, of]) => of === owner).map(([duplicate]) => duplicate)]);
  }
  return [...people].map(([id, keys]) => ({
    id, keys, name: keys.map(k => profiles.get(k)?.name).find(Boolean) ?? id.slice(0, 12),
  }));
}
