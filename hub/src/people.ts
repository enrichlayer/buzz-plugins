import type { Fields, RelayEvent } from "./types";
import { newer } from "./buzz-entry";
import { STATUS_KIND, isHex } from "./status-report";
import { isFields } from "./types";

/** One identity in the relay-signed member list (parseRoster). */
export interface RosterMember {
  pubkey: string;
  role: string;
}

/** An admin's hidden-agents list content (buildNotPeoplePayload). */
export interface NotPeoplePayload {
  v: 1;
  pubkeys: string[];
  shown?: string[];
}

/** A valid hidden-agents list event (parseNotPeopleEvent); createdAt in seconds. */
export interface NotPeopleList {
  pubkey: string;
  id: string;
  createdAt: number;
  pubkeys: string[];
  shown: string[];
}

/** What a kind 0 profile says of an identity (parseProfiles). */
export interface ProfileInfo {
  name?: string;
  picture?: string;
  isAgent?: true;
  bot?: true;
}

/** The joined hidden-agents lists (resolveNotPeople): who is hidden, each counted author's list, and whether any applied. */
export interface NotPeople {
  hidden: Set<string>;
  lists: Map<string, NotPeopleList>;
  applied: boolean;
}

/** Buzz's own profile projection for an identity, as detectBots reads it. */
export type ProfileProjection = Readonly<{ isAgent?: unknown; bot?: unknown }> | null | undefined;

// ---- Hidden agents: identities an admin hid from Team status ----
//
// Some agents run outside Buzz and carry no bot marker at all (no profile flag, no NIP-OA tag, no agent
// records), so detectBots cannot see them. Owners and admins can hide those by hand. Each admin's Hub
// publishes its own list as kind 30315 (the same kind and send path as the status report, see above)
// with d = NOT_PEOPLE_D and content { v: 1, pubkeys: [...], shown?: [...] }. Only lists by a current
// owner/admin in the relay-signed member list (kind 13534) or by the relay key count, so a regular
// member cannot hide anyone. With no member list, no list is applied and everyone stays visible.
// Lists are joined per identity: the newest counted list that names it decides. `pubkeys` hides,
// `shown` is an admin's Undo, so one admin can reverse another's mistake. With no Undo involved this
// is the plain union of every admin's list.
export const NOT_PEOPLE_D = "enrichlayer.hub/not-people";
const NOT_PEOPLE_MAX = 500;
const ADMIN_ROLES = new Set(["owner", "admin"]);

const hexSet = (list: unknown) => [...new Set((Array.isArray(list) ? list : []).filter(isHex))];

/** The list content: { v: 1, pubkeys, shown? }, sorted, deduplicated, an identity in one of the two only. */
export function buildNotPeoplePayload({ pubkeys = [], shown = [] }: Readonly<{ pubkeys?: unknown; shown?: unknown }> = {}): NotPeoplePayload {
  const hide = hexSet(pubkeys).sort().slice(0, NOT_PEOPLE_MAX);
  const held = new Set(hide);
  const back = hexSet(shown).filter((pk) => !held.has(pk)).sort().slice(0, NOT_PEOPLE_MAX);
  return { v: 1, pubkeys: hide, ...(back.length ? { shown: back } : {}) };
}

/** The event input for the outbox. */
export function notPeopleEventInput(payload: Readonly<{ pubkeys?: unknown; shown?: unknown }>) {
  return { kind: STATUS_KIND, content: JSON.stringify(buildNotPeoplePayload(payload)), tags: [["d", NOT_PEOPLE_D]] };
}

/** { pubkey, id, createdAt (seconds), pubkeys, shown } or null when the event is not a valid list. */
export function parseNotPeopleEvent(event: RelayEvent | null | undefined): NotPeopleList | null {
  if (!event || typeof event !== "object" || event.kind !== STATUS_KIND || !isHex(event.pubkey) || !Number.isInteger(event.created_at) || !Array.isArray(event.tags)) return null;
  const d = event.tags.filter((t) => Array.isArray(t) && t[0] === "d");
  if (d.length !== 1 || d[0][1] !== NOT_PEOPLE_D) return null;
  if (typeof event.content !== "string" || event.content.length > 65536) return null;
  let body: unknown;
  try { body = JSON.parse(event.content); } catch { return null; }
  if (!isFields(body) || body.v !== 1 || !Array.isArray(body.pubkeys)) return null;
  const { pubkeys, shown = [] } = buildNotPeoplePayload(body);
  return { pubkey: event.pubkey, id: typeof event.id === "string" ? event.id : "", createdAt: event.created_at, pubkeys, shown };
}

/** Owners and admins in the member list (roster from parseRoster). */
export function rosterAdmins(roster: readonly RosterMember[] | null | undefined) {
  return hexSet((roster ?? []).filter((m) => typeof m?.role === "string" && ADMIN_ROLES.has(m.role.toLowerCase())).map((m) => m.pubkey));
}

/**
 * Joins the counted lists. roster null: nothing applies (applied false). Returns { hidden: Set, lists: Map
 * author -> parsed list, applied }. Lists by anyone but a roster owner/admin or an authority are ignored.
 */
export function resolveNotPeople(events: readonly RelayEvent[], { roster = null, authorities = [] }: { roster?: readonly RosterMember[] | null; authorities?: readonly string[] } = {}): NotPeople {
  if (!roster) return { hidden: new Set(), lists: new Map(), applied: false };
  const trusted = new Set([...rosterAdmins(roster), ...hexSet(authorities)]);
  const latest = new Map<string, { event: RelayEvent; list: NotPeopleList }>();
  for (const e of Array.isArray(events) ? events : []) {
    if (!trusted.has(e?.pubkey)) continue;
    const list = parseNotPeopleEvent(e);
    if (list && newer(e, latest.get(e.pubkey)?.event)) latest.set(e.pubkey, { event: e, list });
  }
  const decided = new Map<string, { event: RelayEvent; hide: boolean }>();
  for (const { event, list } of latest.values()) {
    const decisions: [string[], boolean][] = [[list.pubkeys, true], [list.shown, false]];
    for (const [pks, hide] of decisions) {
      for (const pk of pks) {
        const held = decided.get(pk);
        if (!held || newer(event, held.event)) decided.set(pk, { event, hide });
      }
    }
  }
  const hidden = new Set([...decided].filter(([, v]) => v.hide).map(([pk]) => pk));
  return { hidden, lists: new Map([...latest].map(([pk, v]) => [pk, v.list])), applied: true };
}

/**
 * The viewer's next list after hiding `hide` and undoing `show`. own: the viewer's current list (or
 * undefined); hidden: the joined result. Entries another admin has since overruled are dropped, so
 * republishing never brings back a decision someone else reversed.
 */
export function nextNotPeopleList({ own, hidden = new Set(), hide = [], show = [] }: { own?: Readonly<{ pubkeys?: readonly string[]; shown?: readonly string[] }> | null; hidden?: ReadonlySet<string>; hide?: readonly string[]; show?: readonly string[] }) {
  const add = new Set(hexSet(hide));
  const back = new Set(hexSet(show));
  const pubkeys = [...(own?.pubkeys ?? []).filter((pk) => hidden.has(pk) && !back.has(pk)), ...add];
  const shown = [...(own?.shown ?? []).filter((pk) => !hidden.has(pk) && !add.has(pk)), ...[...back].filter((pk) => !add.has(pk))];
  return buildNotPeoplePayload({ pubkeys, shown });
}

// ---- Bots: only people need the plugins ----
//
// An identity is a bot when any of these signals says so (checked against upstream block/buzz and
// block/buzz-app; see README "Team report from the command line" for file references):
// - "profile-flag": kind 0 content is_agent / isAgent true (buzz-app features/relay/profiles.ts) or
//   the NIP-24 bot flag true; also Buzz's own profile projection isAgent.
// - "owner-attestation": a NIP-OA ["auth", owner, conditions, sig] tag on any event the identity signed
//   (profiles.ts marks such a kind 0 as an agent; buzz-app features/agents/owner-attestation.ts).
// - "agent-profile": the identity published a kind 10100 agent profile (buzz-core kind.rs
//   KIND_AGENT_PROFILE: "Agent metadata + owner reference (agent-authored)").
// - "managed-agent": a community member published a kind 30177 managed-agent record whose d tag is
//   this identity (buzz-core kind.rs KIND_MANAGED_AGENT, keyed by agent pubkey).
// - "member-role": the relay-signed roles. NIP-43 relay roles are owner/admin/member only (buzz
//   schema/tables/public/relay_members.sql), so the agent role lives on the relay-signed channel member
//   lists, kind 39002 ["p", pubkey, relay, "bot"] (buzz-core channel.rs MemberRole::Bot). A "bot" or
//   "agent" NIP-43 role is honoured too.
export const PROFILE_KIND = 0;
export const AGENT_PROFILE_KIND = 10100;
export const MANAGED_AGENT_KIND = 30177;
export const CHANNEL_MEMBERS_KIND = 39002;
export const BOT_ROLES = new Set(["bot", "agent"]);

/** What detectBots reads (see there). */
export interface DetectBotsInput {
  pubkeys?: readonly string[];
  roster?: readonly RosterMember[] | null;
  events?: readonly RelayEvent[];
  authorities?: readonly string[];
  profile?: (pubkey: string) => ProfileProjection;
}
const SIG128 = /^[0-9a-f]{128}$/;

/** True when the event carries a NIP-OA owner attestation tag (same shape test as Buzz's profiles.ts). */
export function hasOwnerAttestation(event: RelayEvent | null | undefined) {
  return Array.isArray(event?.tags) && event.tags.some((t) => Array.isArray(t) && t.length === 4 && t[0] === "auth" &&
    isHex(t[1]) && t[1] !== event.pubkey && typeof t[2] === "string" && SIG128.test(t[3] ?? ""));
}

function cleanName(value: unknown) {
  if (typeof value !== "string") return undefined;
  const name = value.trim();
  return name && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}\ufff9-\ufffb]/u.test(name) ? name.slice(0, 80) : undefined;
}

/** Latest kind 0 per author: Map pubkey -> { name?, picture?, isAgent?, bot? }. display_name wins, as in Buzz. */
export function parseProfiles(events: readonly RelayEvent[]) {
  const latest = new Map<string, RelayEvent>();
  for (const e of Array.isArray(events) ? events : []) {
    if (e?.kind !== PROFILE_KIND || !isHex(e.pubkey) || !Number.isInteger(e.created_at) || !Array.isArray(e.tags)) continue;
    if (newer(e, latest.get(e.pubkey))) latest.set(e.pubkey, e);
  }
  const out = new Map<string, ProfileInfo>();
  for (const [pubkey, e] of latest) {
    let body: Fields = {};
    try { const b = JSON.parse(e.content); if (isFields(b) && !Array.isArray(b)) body = b; } catch {}
    const name = cleanName(body.display_name) ?? cleanName(body.name);
    const picture = typeof body.picture === "string" && /^https:\/\//.test(body.picture) ? body.picture : undefined;
    const flagged = body.is_agent === true || body.isAgent === true;
    out.set(pubkey, { ...(name ? { name } : {}), ...(picture ? { picture } : {}), ...(flagged ? { isAgent: true } : {}), ...(body.bot === true ? { bot: true } : {}) });
  }
  return out;
}

/**
 * Bot signals per identity: Map pubkey -> sorted signal names (only identities with at least one).
 * roster: [{ pubkey, role }] or null; events: every raw event read (profiles, agent profiles, managed
 * agents, channel member lists, status reports); authorities: relay keys trusted for kind 39002;
 * profile(pk): Buzz's profile projection, if any.
 */
export function detectBots({ pubkeys = [], roster = null, events = [], authorities = [], profile = () => undefined }: DetectBotsInput) {
  const wanted = new Set(pubkeys.filter(isHex));
  const members = new Set((roster ?? []).map((m) => m.pubkey).filter(isHex));
  const trusted = new Set(authorities.filter(isHex));
  const signals = new Map<string, Set<string>>();
  const add = (pk: string, signal: string) => {
    if (!wanted.has(pk)) return;
    if (!signals.has(pk)) signals.set(pk, new Set());
    signals.get(pk)?.add(signal);
  };
  for (const m of roster ?? []) if (typeof m.role === "string" && BOT_ROLES.has(m.role.toLowerCase())) add(m.pubkey, "member-role");
  const list = Array.isArray(events) ? events : [];
  for (const [pk, p] of parseProfiles(list)) if (p.isAgent || p.bot) add(pk, "profile-flag");
  for (const e of list) {
    if (!e || !Array.isArray(e.tags)) continue;
    if (isHex(e.pubkey) && hasOwnerAttestation(e)) add(e.pubkey, "owner-attestation");
    if (e.kind === AGENT_PROFILE_KIND && isHex(e.pubkey)) add(e.pubkey, "agent-profile");
    if (e.kind === MANAGED_AGENT_KIND && members.has(e.pubkey)) {
      const d = e.tags.find((t) => Array.isArray(t) && t[0] === "d")?.[1];
      if (isHex(d) && d !== e.pubkey) add(d, "managed-agent");
    }
    if (e.kind === CHANNEL_MEMBERS_KIND && trusted.has(e.pubkey)) {
      for (const t of e.tags) if (Array.isArray(t) && t[0] === "p" && isHex(t[1]) && typeof t[3] === "string" && BOT_ROLES.has(t[3].toLowerCase())) add(t[1], "member-role");
    }
  }
  for (const pk of wanted) {
    let p: ProfileProjection;
    try { p = profile(pk); } catch {}
    if (p?.isAgent || p?.bot === true) add(pk, "profile-flag");
  }
  return new Map([...signals].map(([pk, s]) => [pk, [...s].sort()]));
}
