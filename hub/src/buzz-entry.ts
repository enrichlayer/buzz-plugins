import { parseLinearEntry } from "./linear";
import { MOBILE_CLOCK_SKEW_SECONDS, mobileDay, parseMobileEntry } from "./mobile";
import { ARCHIVED_KIND, REPORT_REFRESH_MS, REPORT_STATES, ROSTER_KIND, STATUS_D, STATUS_KIND, isHex } from "./status-report";
import { UPDATE_STATES, shortRevision } from "./update-state";
import { isValidPluginId } from "./validation";
import { noteSeenVersion, validSemver, validVersion } from "./versions";

/** A report's `buzz` entry as { version, silent }, or null. */
export function parseBuzzEntry(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const version = typeof value.version === "string" && value.version.length <= 40 && /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(value.version) ? value.version : null;
  if (!version || (value.silent !== "ok" && value.silent !== "unsupported")) return null;
  return { version, silent: value.silent };
}

/** The Team status `buzz` entry a silent run tells about: its Buzz version and whether silent updates work there. */
export function silentBuzz(result) {
  if (result?.unsupported?.version) return parseBuzzEntry({ version: result.unsupported.version, silent: "unsupported" });
  if (result?.outcome === "applied" && result.buzzVersion) return parseBuzzEntry({ version: result.buzzVersion, silent: "ok" });
  return null;
}

/** Order-independent identity of a payload's meaning; updatedAt is left out on purpose. */
export function reportKey(payload) {
  const plugins = Object.entries(payload?.plugins ?? {})
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, p]) => [id, p && typeof p === "object" ? [p.state, p.revision ?? null, p.update ?? null, p.latest ?? null, ...(p.version ? [p.version] : [])] : p]);
  const retired = [...(payload?.retired ?? [])].sort();
  const buzz = parseBuzzEntry(payload?.buzz);
  // The published mobile time is a UTC day, so a newer lease changes the key at most once a day.
  const mobile = parseMobileEntry(payload?.mobile);
  // Only the Linear state counts: a newer check with the same result never republishes.
  const linear = parseLinearEntry(payload?.linear);
  const tail = linear ? [retired, buzz ? [buzz.version, buzz.silent] : null, mobile ? ["mobile", mobile.seenAt] : null, ["linear", linear.state]]
    : mobile ? [retired, buzz ? [buzz.version, buzz.silent] : null, ["mobile", mobile.seenAt]]
    : [...(retired.length || buzz ? [retired] : []), ...(buzz ? [[buzz.version, buzz.silent]] : [])];
  return JSON.stringify([[...(payload?.catalog ?? [])].sort(), plugins, ...tail]);
}

/** True when there is no usable last publish, the content changed, or the last one is 24h old (or in the future). */
export function publishDue(last, key, now) {
  if (!last || typeof last !== "object" || last.key !== key) return true;
  const at = Number(last.at);
  if (!Number.isFinite(at) || at <= 0 || at > now) return true;
  return now - at >= REPORT_REFRESH_MS;
}

/** Last publish for one community and identity, from the stored map; null when absent or unreadable. */
export function readLastReport(raw, scope) {
  try {
    const all = JSON.parse(raw);
    const entry = all && typeof all === "object" && !Array.isArray(all) ? all[scope] : null;
    return entry && typeof entry === "object" && typeof entry.key === "string" ? { key: entry.key, at: Number(entry.at) } : null;
  } catch {
    return null;
  }
}

/** The stored map with this scope's last publish set; keeps the 8 most recent scopes. */
export function writeLastReport(raw, scope, key, at) {
  let all = {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) all = parsed;
  } catch {}
  all[scope] = { key, at };
  const kept = Object.entries(all).filter(([, v]) => v && typeof v === "object").sort(([, a], [, b]) => Number(b.at) - Number(a.at)).slice(0, 8);
  return JSON.stringify(Object.fromEntries(kept));
}

/** One reported plugin entry (v1 string or v2 object) as { state, revision?, update?, latest? }, or null. */
export function parsePluginEntry(value, version) {
  if (version === 1) return REPORT_STATES.has(value) ? { state: value, ...(value === "installed" ? { update: "unknown" } : {}) } : null;
  if (!value || typeof value !== "object" || Array.isArray(value) || !REPORT_STATES.has(value.state)) return null;
  const entry = { state: value.state };
  if (value.state !== "installed") return entry;
  const revision = shortRevision(value.revision);
  if (revision) entry.revision = revision;
  entry.update = UPDATE_STATES.has(value.update) ? value.update : "unknown";
  const latest = entry.update === "available" ? shortRevision(value.latest) : undefined;
  if (latest) entry.latest = latest;
  const v = validVersion(value.version);
  if (v) entry.version = v;
  const semver = validSemver(value.semver);
  if (semver) entry.semver = semver;
  return entry;
}

/**
 * A valid status report event as { pubkey, id, createdAt (ms), version, plugins, catalog }, or null.
 * plugins: { id: { state, revision?, update?, latest? } }. v1 reports (states only) read as update unknown.
 */
export function parseStatusEvent(event) {
  if (!event || typeof event !== "object" || event.kind !== STATUS_KIND || !isHex(event.pubkey)) return null;
  if (!Number.isInteger(event.created_at) || event.created_at <= 0 || !Array.isArray(event.tags)) return null;
  const d = event.tags.filter((t) => Array.isArray(t) && t[0] === "d");
  if (d.length !== 1 || d[0][1] !== STATUS_D) return null;
  if (typeof event.content !== "string" || event.content.length > 16384) return null;
  let body;
  try { body = JSON.parse(event.content); } catch { return null; }
  if (!body || (body.v !== 1 && body.v !== 2) || !body.plugins || typeof body.plugins !== "object" || Array.isArray(body.plugins)) return null;
  const plugins = {};
  for (const [id, value] of Object.entries(body.plugins)) {
    const entry = isValidPluginId(id) ? parsePluginEntry(value, body.v) : null;
    if (entry) plugins[id] = entry;
  }
  for (const [id, entry] of Object.entries(plugins)) if (entry.semver) noteSeenVersion(id, entry.semver);
  const catalog = Array.isArray(body.catalog) ? body.catalog.filter(isValidPluginId) : Object.keys(plugins);
  const retired = Array.isArray(body.retired) ? [...new Set(body.retired.filter(isValidPluginId))].slice(0, 32) : [];
  const buzz = parseBuzzEntry(body.buzz);
  // A mobile time later than the report itself (beyond clock skew) is not believable; readers see only its UTC day.
  const reported = parseMobileEntry(body.mobile);
  const mobile = reported && reported.seenAt <= event.created_at + MOBILE_CLOCK_SKEW_SECONDS ? { seenAt: mobileDay(reported.seenAt) } : null;
  const checked = parseLinearEntry(body.linear);
  const linear = checked && checked.checkedAt <= event.created_at + MOBILE_CLOCK_SKEW_SECONDS ? { state: checked.state, checkedAt: mobileDay(checked.checkedAt) } : null;
  return { pubkey: event.pubkey, id: typeof event.id === "string" ? event.id : "", createdAt: event.created_at * 1000, version: body.v, plugins, catalog, retired,
    ...(buzz ? { buzz } : {}), ...(mobile ? { mobile } : {}), ...(linear ? { linear } : {}) };
}

/** NIP-01 replaceable order: newer created_at wins, then the lower id. */
export function newer(a, b) {
  if (!b) return true;
  if (a.created_at !== b.created_at) return a.created_at > b.created_at;
  return String(a.id) < String(b.id);
}

/** Latest valid report per author: Map pubkey -> report. */
export function latestReports(events) {
  const best = new Map();
  for (const event of Array.isArray(events) ? events : []) {
    const report = parseStatusEvent(event);
    if (!report) continue;
    const held = best.get(report.pubkey);
    if (!held || newer(event, held.event)) best.set(report.pubkey, { event, report });
  }
  return new Map([...best].map(([k, v]) => [k, v.report]));
}

function newestFrom(events, kind, authorities) {
  let found;
  for (const e of Array.isArray(events) ? events : []) {
    if (e?.kind === kind && authorities.includes(e.pubkey) && Array.isArray(e.tags) && Number.isInteger(e.created_at) && newer(e, found)) found = e;
  }
  return found;
}

/** Members from the newest relay-signed 13534 list: [{ pubkey, role }], or null when there is none. */
export function parseRoster(events, authorities) {
  const list = newestFrom(events, ROSTER_KIND, (authorities ?? []).filter(isHex));
  if (!list) return null;
  const seen = new Map();
  for (const t of list.tags) {
    if (Array.isArray(t) && t[0] === "member" && isHex(t[1]) && !seen.has(t[1])) seen.set(t[1], typeof t[2] === "string" ? t[2] : "member");
  }
  return [...seen].map(([pubkey, role]) => ({ pubkey, role }));
}

/** Archived identities from the newest relay-signed 13535 list (empty when there is none). */
export function parseArchived(events, authorities) {
  const list = newestFrom(events, ARCHIVED_KIND, (authorities ?? []).filter(isHex));
  return new Set((list?.tags ?? []).filter((t) => Array.isArray(t) && t[0] === "p" && isHex(t[1])).map((t) => t[1]));
}
