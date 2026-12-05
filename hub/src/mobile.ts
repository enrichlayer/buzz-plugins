import { yn } from "./format";
import { isFields } from "./types";

// ---- Mobile: whether this person's Buzz mobile app ever registered for notifications here ----
//
// The mobile app registers push with NIP-PL leases: kind 30350 events by the user, one `d` per
// installation, plus `expiration`; everything else (platform, active or revoked) is encrypted. The relay
// serves them only to their author, so each person's EL Hub reads its own and reports the UTC day of the
// newest created_at as `mobile.seenAt` (never the time of day: teammates can read it). Turning notifications
// off also publishes a lease, so this says only that the app registered, not that notifications are on.
// The exact time is kept in localStorage per community and identity (never shared between them) and never
// goes down: an empty or failed read keeps it, and with nothing kept the report leaves `mobile` out.
// Times more than MOBILE_CLOCK_SKEW_SECONDS ahead (a lease, the kept value, a report's seenAt) are ignored.
export const MOBILE_LEASE_KIND = 30350;
export const MOBILE_KEY = "enrichlayer.hub:mobileSeen";
export const MOBILE_READ_LIMIT = 20;
export const MOBILE_READ_TIMEOUT_MS = 15000;
/** Between reads the kept value is reported; a report run reads again after this long. */
export const MOBILE_READ_GAP_MS = 10 * 60 * 1000;
export const MOBILE_CLOCK_SKEW_SECONDS = 10 * 60;
const DAY_SECONDS = 86400;

/** One read of the viewer's own push leases (mobileLeaseSummary). */
export interface MobileLeaseSummary {
  count: number;
  newest: number | null;
  active: boolean;
  ahead: number;
}

/** A read of the leases: its summary, or why it failed. */
export type MobileRead = ({ ok: true } & MobileLeaseSummary) | { ok: false; error: string };

/** The last read, kept for Diagnostics (mobileDiagnostics): a read or why none ran, for which scope and when. */
export type MobileReadRecord =
  | (MobileRead & { skipped?: undefined; scope: string; at: number; seenAt: number | null })
  | { skipped: "no community key"; ok?: undefined; scope?: undefined; at: number; seenAt: null };

/** Unix seconds rounded down to the start of their UTC day: the only precision a report carries. */
export const mobileDay = (seconds: number) => Math.floor(seconds / DAY_SECONDS) * DAY_SECONDS;

/** A report's `mobile` entry as { seenAt } (unix seconds), or null. */
export function parseMobileEntry(value: unknown): { seenAt: number } | null {
  if (!isFields(value) || Array.isArray(value)) return null;
  const s = value.seenAt;
  return typeof s === "number" && Number.isInteger(s) && s > 0 && s < 1e11 ? { seenAt: s } : null;
}

/**
 * One read of the viewer's own push leases as { count, newest, active, ahead }: newest is the latest created_at
 * (unix seconds, never later than now), null with none; active is true when a lease's expiration is in the future.
 * A lease dated more than MOBILE_CLOCK_SKEW_SECONDS ahead (a phone clock running fast) is dropped and counted in ahead.
 */
export function mobileLeaseSummary(events: unknown, viewer: string, now: number): MobileLeaseSummary {
  const nowSeconds = Math.floor(now / 1000);
  let count = 0;
  let newest: number | null = null;
  let active = false;
  let ahead = 0;
  for (const e of Array.isArray(events) ? events : []) {
    if (!isFields(e) || e.kind !== MOBILE_LEASE_KIND || e.pubkey !== viewer || typeof e.created_at !== "number" || !Number.isInteger(e.created_at) || e.created_at <= 0) continue;
    if (e.created_at > nowSeconds + MOBILE_CLOCK_SKEW_SECONDS) { ahead++; continue; }
    count++;
    const at = Math.min(e.created_at, nowSeconds);
    if (newest === null || at > newest) newest = at;
    const expiration = Array.isArray(e.tags) ? e.tags.find((t): t is unknown[] => Array.isArray(t) && t[0] === "expiration") : undefined;
    if (Number(expiration?.[1]) > nowSeconds) active = true;
  }
  return { count, newest, active, ahead };
}

/** The kept time after a read: the later of both; a failed or empty read keeps what was kept (null: none). */
export function nextMobileSeen(kept: number | null, read: MobileRead | null | undefined) {
  const k = parseMobileEntry({ seenAt: kept })?.seenAt ?? null;
  const n = read?.ok ? parseMobileEntry({ seenAt: read.newest })?.seenAt ?? null : null;
  return n !== null && (k === null || n > k) ? n : k;
}

/**
 * The kept mobile time (unix seconds) for one community and identity, or null. A value more than
 * MOBILE_CLOCK_SKEW_SECONDS after now (kept while the desktop clock ran ahead) counts as absent.
 */
export function readMobileSeen(raw: string | null, scope: string, now: number) {
  try {
    const all = JSON.parse(raw ?? "null");
    const entry = isFields(all) && !Array.isArray(all) ? all[scope] : null;
    const seenAt = parseMobileEntry(entry)?.seenAt ?? null;
    return seenAt !== null && seenAt <= Math.floor(now / 1000) + MOBILE_CLOCK_SKEW_SECONDS ? seenAt : null;
  } catch {
    return null;
  }
}

/**
 * The stored map with this scope's mobile time set (seenAt null: removed) and its last use (at, ms) set to now;
 * keeps the 8 most recently used scopes.
 */
export function writeMobileSeen(raw: string | null, scope: string, seenAt: number | null, now: number) {
  let all: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (isFields(parsed) && !Array.isArray(parsed)) all = parsed;
  } catch {}
  if (seenAt === null) delete all[scope];
  else all[scope] = { seenAt, at: now };
  const lastUse = (v: unknown) => (isFields(v) && typeof v.at === "number" && Number.isFinite(v.at) ? v.at : 0);
  const kept = Object.entries(all).filter(([, v]) => parseMobileEntry(v)).sort(([, a], [, b]) => lastUse(b) - lastUse(a)).slice(0, 8);
  return JSON.stringify(Object.fromEntries(kept));
}

// Teammates see only whether someone has ever used the mobile app, never when: the report still carries
// the UTC day (older EL Hubs read it), but no table, tooltip, agent tool or CLI shows a date or an age.

/** Text-only Details line (hub_get_team_status, the CLI) for a person whose report says their mobile app registered. */
export const MOBILE_DETAIL = "Mobile: yes (has used the Buzz mobile app with notifications on)";

export const MOBILE_YES_TITLE = "This person has used the Buzz mobile app with notifications on at least once.";
export const MOBILE_UNKNOWN_TITLE = "No mobile registration seen. This is not a no: the person may use mobile with notifications never turned on, or their EL Hub is not installed or is older than v31.";
export const MOBILE_COLUMN_NOTE = "Mobile shows who has ever used the Buzz mobile app with notifications on; — means unknown, not no.";
/** Team status Mobile cell: { text, title, known }. "Yes" when the report says so; "—" (unknown, not a no) otherwise. */
export function mobileCell(used: boolean | undefined) {
  return used ? { text: "Yes", title: MOBILE_YES_TITLE, known: true } : { text: "—", title: MOBILE_UNKNOWN_TITLE, known: false };
}

/** Diagnostics (this person's own, so exact times): what the last read of their push leases returned, and the time kept. */
export function mobileDiagnostics(read: MobileReadRecord | null) {
  if (!read) return "not read yet";
  const iso = (s: number) => new Date(s * 1000).toISOString();
  const at = new Date(read.at).toISOString();
  const kept = read.seenAt ? `; kept as ${iso(read.seenAt)}` : "; nothing kept";
  if (read.skipped) return `not read at ${at} (${read.skipped})${kept}`;
  if (!read.ok) return `read failed at ${at} (${read.error}); unknown, the kept value stands${kept}`;
  const ahead = read.ahead ? `; ${read.ahead} dated more than 10 min ahead, ignored` : "";
  if (!read.count) return `0 events at ${at} (no lease, or this Buzz's read does not pass kind ${MOBILE_LEASE_KIND} through)${ahead}${kept}`;
  // count > 0, so newest is set (null * 1000 was 0 too).
  return `${read.count} event${read.count === 1 ? "" : "s"} at ${at}, newest created_at ${read.newest} (${iso(read.newest ?? 0)}), unexpired: ${yn(read.active)}${ahead}${kept}`;
}
