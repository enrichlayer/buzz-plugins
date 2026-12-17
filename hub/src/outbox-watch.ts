// Outbox watch: one safety net on every machine for what our plugins leave in Buzz's outbox. Buzz keeps each send it
// could not deliver until someone retries or dismisses it, and refuses every new send, the person's own messages
// included, once BUZZ_MAX_PENDING are outstanding ("Too many outstanding operations"). Three layers:
// - sweep: dismisses our plugins' settled background sends (hiddenSendPlugin) and the status messages EL Hub 2.2.0
//   and 2.2.1 posted in #el-hub-status (oldStatusMessage), at start, on every outbox change (debounced) and every
//   OUTBOX_SWEEP_MS; a person's own message, anything in flight and anything not ours stay;
// - record: keeps the latest FAILED_SENDS_MAX failed sends of our plugins per community and identity, each marked
//   refused (refusedSend) or failed, for Diagnostics ("Sends Buzz refused"), with the outbox's totals;
// - warn: at OUTBOX_WARN_AT outstanding, a notice on EL Hub's page and a notification at most once a day; on the
//   Bleeding edge role only, a notification for a new refusal (not another failure), at most once a day per plugin.
import type { BuzzServices } from "./buzz-services";
import type { HubRuntime } from "./runtime";
import type { RelaySession } from "./types";
import { runningBuzzVersion } from "./buzz-versions";
import { createSignal } from "./runtime";
import { parseScopeMap, scopeMapText } from "./scope-map";
import { notifiedWithinADay } from "./silent-updates";
import { isHex } from "./validation";
import { isPlainObject, list } from "./standard/json";
import { readStored, writeStored } from "./standard/storage";

declare const VERSION: string;

/** The relay outbox Buzz gives a session (its Outbox). */
export type Outbox = NonNullable<RelaySession["outbox"]>;
/** One entry of Buzz's outbox (its OutgoingEvent), and the event it carries. */
export type OutboxItem = ReturnType<Outbox["snapshot"]>[number];
type OutboxEvent = OutboxItem["event"];

/**
 * Buzz refuses every send at this many outstanding entries: block/buzz-app src/features/relay/outbox.ts:324 at v1.0.19
 * (:220 at desktop-v1.0.12, :336 at v1.0.20-preview.10), MAX_PENDING; 256 in every one of them.
 */
export const BUZZ_MAX_PENDING = 256;
/** Outstanding entries at which EL Hub warns: half of Buzz's limit. */
export const OUTBOX_WARN_AT = BUZZ_MAX_PENDING / 2;
/** The kind our plugins write for themselves (NIP-38 user status, which Buzz 1.0.16 and later refuse unless d is `general`). */
export const HIDDEN_SEND_KIND = 30315;
/** The d-tag prefix of every event our plugins write for themselves (EL Hub's old reports and hidden-agents lists, Enrich Layer's shares). */
export const OUR_D_PREFIX = "enrichlayer.";
/** A channel message (NIP-29 kind 9). */
const MESSAGE_KIND = 9;
/** The first words of the status messages EL Hub 2.2.0 and 2.2.1 posted, and the channel they went to. */
export const OLD_STATUS_HEADER = "EL Hub status:";
export const OLD_STATUS_CHANNEL = "el-hub-status";
/** The failed sends kept per community and identity: { [relayAuthor:viewer]: { at, refusals } } (the key predates failures that are not refusals). */
export const FAILED_SENDS_KEY = "enrichlayer.hub:outboxRefusals";
export const FAILED_SENDS_MAX = 50;
/** When the half-full notification last went out (epoch ms). */
export const OUTBOX_WARNED_KEY = "enrichlayer.hub:outboxWarned";
/** When each plugin's refusal notification last went out (plugin id → epoch ms), Bleeding edge only. */
export const REFUSAL_NOTIFIED_KEY = "enrichlayer.hub:refusalNotified";
/** The most dismissals one sweep asks for; the next sweep, OUTBOX_SWEEP_DEBOUNCE_MS later, continues. */
export const OUTBOX_DISMISS_PER_SWEEP = 32;
/** The wait after an outbox change before a sweep, and the slow sweep that runs without one. */
export const OUTBOX_SWEEP_DEBOUNCE_MS = 2000;
export const OUTBOX_SWEEP_MS = 15 * 60 * 1000;
/** Refusal lines Diagnostics shows. */
const DIAGNOSTIC_REFUSALS = 5;

// Every Buzz from 1.0.12 to 1.0.20-preview.10 gives plugins the same outbox (src/features/relay/outbox.ts: Outbox with
// snapshot, subscribe and dismiss; OutgoingEvent with event, delivery, error and refused), at session.outbox, which is
// undefined without a signed-in community. The watch still trusts none of it: a member that is missing or shaped
// otherwise is skipped, an entry it cannot classify is counted but never dismissed, and nothing here throws.

/** Buzz's delivery states (outbox.ts Delivery). An entry with any other value is counted as "other" and never dismissed. */
const DELIVERIES: ReadonlySet<unknown> = new Set(["sending", "accepted", "unknown", "failed", "seen"]);

/** Whether `value` is an outbox entry the watch can classify: an event with a non-empty string id and a numeric kind, and a known delivery. */
function readableItem(value: unknown): value is OutboxItem {
  if (!isPlainObject(value) || !DELIVERIES.has(value.delivery)) return false;
  const event = value.event;
  return isPlainObject(event) && typeof event.id === "string" && event.id !== "" && typeof event.kind === "number";
}

/** A tag's first value, or undefined; tags that are not arrays count as none. */
const tagValue = (event: OutboxEvent, name: string): unknown => list(event?.tags).map(list).find((tag) => tag[0] === name)?.[1];

/**
 * The plugin (the d tag's part before "/", such as enrichlayer.enrich) that wrote `event` for itself, where nobody sees
 * it: kind HIDDEN_SEND_KIND with a d tag under OUR_D_PREFIX. null for anything else, a person's `general` status included.
 */
export function hiddenSendPlugin(event: OutboxEvent | null | undefined): string | null {
  const d = event?.kind === HIDDEN_SEND_KIND ? tagValue(event, "d") : undefined;
  return typeof d === "string" && d.startsWith(OUR_D_PREFIX) ? d.split("/")[0] : null;
}

/** The one-line json block of an old status message, and its largest json (status-channel.ts STATUS_JSON_MAX in 2.2.x). */
const OLD_STATUS_JSON = /^```json\n([^\n]+)\n```$/m;
const OLD_STATUS_JSON_MAX = 16384;

/**
 * Whether `event` is a status message EL Hub 2.2.0 or 2.2.1 posted, exactly as they wrote it (statusMessageContent and
 * isOwnStatusMessage in status-channel.ts at 6b9edb2): kind 9, exactly one `h` tag, naming one of `channelIds` (the
 * channels named OLD_STATUS_CHANNEL, oldStatusChannelIds), no `e` tag, content starting with OLD_STATUS_HEADER and
 * holding a one-line json block whose json is an object with a numeric `v` (the report's version). The one kind 9 the
 * watch dismisses: EL Hub no longer posts them, and one that failed has no other way out of Buzz's outbox. A person's
 * message, even one starting with the header, a report pasted in another channel or a thread, stay.
 */
export function oldStatusMessage(event: OutboxEvent | null | undefined, channelIds: readonly string[]): boolean {
  if (event?.kind !== MESSAGE_KIND || typeof event.content !== "string" || !event.content.startsWith(OLD_STATUS_HEADER)) return false;
  if (event.content.length > OLD_STATUS_JSON_MAX + 512) return false;
  const tags = list(event.tags).map(list);
  const h = tags.filter((tag) => tag[0] === "h");
  if (h.length !== 1 || typeof h[0][1] !== "string" || !channelIds.includes(h[0][1]) || tags.some((tag) => tag[0] === "e")) return false;
  const json = OLD_STATUS_JSON.exec(event.content)?.[1];
  if (!json || json.length > OLD_STATUS_JSON_MAX) return false;
  try {
    const report: unknown = JSON.parse(json);
    return isPlainObject(report) && typeof report.v === "number";
  } catch { return false; }
}

/** The ids of the channels named OLD_STATUS_CHANNEL in the session's channel list; none when it cannot be read. Never throws. */
export function oldStatusChannelIds(session: RelaySession | undefined): string[] {
  try {
    return list(session?.channels?.list?.()?.channels)
      .filter((c) => isPlainObject(c) && c.name === OLD_STATUS_CHANNEL && typeof c.id === "string" && c.id !== "")
      .map((c) => String(c.id));
  } catch { return []; }
}

/**
 * The plugin that sent `event`, when it is identifiably ours: a hidden send (hiddenSendPlugin), an old EL Hub status
 * message (kind 9 starting with its header) or a Reviews message (kind 9 with an `e` tag marked "review",
 * review/src/model.ts).
 */
export function ourSendPlugin(event: OutboxEvent | null | undefined): string | null {
  const hidden = hiddenSendPlugin(event);
  if (hidden || event?.kind !== MESSAGE_KIND) return hidden;
  if (typeof event.content === "string" && event.content.startsWith(OLD_STATUS_HEADER) && OLD_STATUS_JSON.test(event.content)) return "enrichlayer.hub";
  return list(event.tags).map(list).some((tag) => tag[0] === "e" && tag[3] === "review") ? "enrichlayer.review" : null;
}

/** Whether an outbox entry has settled without delivery: "failed" (refused or not) or "unconfirmed" ("unknown"). A send in flight, or any other state, has not. */
export const settledFailure = (item: OutboxItem) => item.delivery === "failed" || item.delivery === "unknown";
/** Whether an outbox entry failed for good ("failed", or refused), not merely left unconfirmed: what the record keeps. */
const failedItem = (item: OutboxItem) => item.delivery === "failed" || item.refused === true;
/**
 * Whether Buzz refused the send, which a retry cannot change: the relay's own flag (`refused`), or Buzz's signer turning
 * it down before it left ("Status rejected", "Message rejected"). A timeout or a send that never left is a failure, not
 * a refusal. The same test as Enrich Layer's refusedSend (enrich/src/team-sync.ts); a test checks the two agree.
 */
export const refusedSend = (item: OutboxItem) => item.refused === true || /(Status|Message) rejected/.test(typeof item.error === "string" ? item.error : "");

/** The outbox's entries as Buzz lists them, every one of them counting toward its limit; null when there is no outbox, no snapshot, or it throws or is not a list. */
export function outboxEntries(outbox: Outbox | undefined): readonly unknown[] | null {
  try {
    const entries: unknown = typeof outbox?.snapshot === "function" ? outbox.snapshot() : null;
    return Array.isArray(entries) ? entries : null;
  } catch { return null; }
}

/** The entries the watch can classify (readableItem); none without a readable outbox. */
export function outboxItems(outbox: Outbox | undefined, entries = outboxEntries(outbox)): readonly OutboxItem[] {
  return (entries ?? []).filter(readableItem);
}

/** How many dismissals dismissSettled asked for, and how many it left for a later sweep (over its limit). */
export interface DismissPass { asked: number; left: number }

/**
 * Dismisses the entries among `items` that settled without delivery (settledFailure) and match `ours`, at most once per
 * event id in `tried` (the ids asked for already; a dismissal Buzz refuses is not asked again) and at most `limit` of
 * them. Nothing without a `dismiss` function. Never throws.
 */
export function dismissSettled(outbox: Outbox | undefined, ours: (event: OutboxEvent) => boolean, items = outboxItems(outbox), tried = new Set<string>(), limit = Infinity): DismissPass {
  let dismiss: unknown;
  try { dismiss = outbox?.dismiss; } catch { return { asked: 0, left: 0 }; }
  if (typeof dismiss !== "function") return { asked: 0, left: 0 };
  let asked = 0;
  let left = 0;
  for (const item of items) {
    if (tried.has(item.event.id) || !settledFailure(item) || !ours(item.event)) continue;
    if (asked >= limit) { left++; continue; }
    tried.add(item.event.id);
    asked++;
    try { void Promise.resolve(dismiss.call(outbox, item.event.id)).catch(() => {}); } catch {}
  }
  return { asked, left };
}

/**
 * Dismisses what our plugins left stranded in Buzz's outbox (dismissSettled): settled background sends
 * (hiddenSendPlugin), which have no message row anyone could dismiss, and old EL Hub status messages in `channelIds`
 * (oldStatusMessage). Never another chat message, anything without our d tag, or a send in flight. Never throws.
 */
export function clearStrandedSends(outbox: Outbox | undefined, channelIds: readonly string[] = [], items = outboxItems(outbox), tried?: Set<string>, limit?: number): DismissPass {
  return dismissSettled(outbox, (event) => hiddenSendPlugin(event) !== null || oldStatusMessage(event, channelIds), items, tried, limit);
}

/** The outbox's outstanding entries, by state: every entry counts, one the watch cannot classify as "other". */
export function outboxTotals(entries: readonly unknown[]) {
  const byState: Record<string, number> = {};
  for (const entry of entries) {
    const state = readableItem(entry) ? (entry.refused === true ? "refused" : entry.delivery) : "other";
    byState[state] = (byState[state] ?? 0) + 1;
  }
  return { outstanding: entries.length, byState };
}
export type OutboxTotals = ReturnType<typeof outboxTotals>;

/** One failed send of our plugins, as kept: `delivery` is "refused" (refusedSend) or "failed". */
export interface FailedSend {
  id: string;
  at: number;
  plugin: string;
  kind: number;
  /** The d tag up to its first ":" (a lookup's key stays out), or for a message `h <channel id>`; never the content. */
  ref: string;
  delivery: string;
  error: string;
  buzz: string | null;
  hub: string;
}

/** A kept refusal when `value` is one, else null. */
function parseFailedSend(value: unknown): FailedSend | null {
  if (!isPlainObject(value)) return null;
  const { id, at, plugin, kind, ref, delivery, error, buzz, hub } = value;
  if (typeof id !== "string" || typeof at !== "number" || typeof plugin !== "string" || typeof kind !== "number" || typeof ref !== "string"
    || typeof delivery !== "string" || typeof error !== "string" || (buzz !== null && typeof buzz !== "string") || typeof hub !== "string") return null;
  return { id, at, plugin, kind, ref, delivery, error, buzz, hub };
}

/** The refusals kept for `scope`, newest first. */
export function readFailedSends(raw: string | null, scope: string): FailedSend[] {
  const entry = parseScopeMap(raw)[scope];
  return isPlainObject(entry) ? list(entry.refusals).map(parseFailedSend).filter((r): r is FailedSend => r !== null) : [];
}

/**
 * The failed sends among `items` from our plugins (ourSendPlugin), as they would be kept: "refused" when Buzz refused
 * them (refusedSend), else "failed". Buzz's error text never keeps the full d tag (it can hold a looked-up person's
 * key): each occurrence becomes `ref`.
 */
export function failedSendsIn(items: readonly OutboxItem[], now: number, buzz: string | null): FailedSend[] {
  const out: FailedSend[] = [];
  for (const item of items) {
    const plugin = ourSendPlugin(item.event);
    if (!plugin || !failedItem(item)) continue;
    const d = tagValue(item.event, "d");
    const h = tagValue(item.event, "h");
    const ref = typeof d === "string" ? d.split(":")[0] : typeof h === "string" ? `h ${h}` : "";
    let error = typeof item.error === "string" ? item.error : "";
    if (typeof d === "string" && d !== "") error = error.split(d).join(ref);
    out.push({ id: item.event.id, at: now, plugin, kind: item.event.kind, ref, delivery: refusedSend(item) ? "refused" : "failed", error: error.slice(0, 200), buzz, hub: VERSION });
  }
  return out;
}

/**
 * Adds `found` to the failed sends kept for `scope` (newest first, FAILED_SENDS_MAX at most), leaving out the event ids
 * already kept. Returns the storage text and the refusals that were new.
 */
export function recordFailedSends(raw: string | null, scope: string, found: readonly FailedSend[], now: number) {
  const kept = readFailedSends(raw, scope);
  const known = new Set(kept.map((r) => r.id));
  const added: FailedSend[] = [];
  for (const refusal of found) {
    if (known.has(refusal.id)) continue;
    known.add(refusal.id);
    added.push(refusal);
  }
  const all = parseScopeMap(raw);
  all[scope] = { at: now, refusals: [...added.slice().reverse(), ...kept].slice(0, FAILED_SENDS_MAX) };
  const isEntry = (v: unknown): v is { at: number } => isPlainObject(v) && typeof v.at === "number";
  return { text: scopeMapText(all, isEntry, (v) => v.at), added };
}

/**
 * Diagnostics' lines: the failed sends kept here (refused and other failures counted apart, then the latest few) and
 * the outbox's totals, all from one snapshot.
 */
export function outboxWatchLines(failed: readonly FailedSend[], totals: OutboxTotals | null) {
  const states = totals ? Object.entries(totals.byState).map(([state, n]) => `${state} ${n}`).join(", ") : "";
  const refused = failed.filter((f) => f.delivery === "refused").length;
  return [
    `Sends Buzz refused: ${refused}; failed without a refusal (timed out or never sent): ${failed.length - refused}${failed.length ? ` (latest ${Math.min(failed.length, DIAGNOSTIC_REFUSALS)} below)` : ""}`,
    ...failed.slice(0, DIAGNOSTIC_REFUSALS).map((r) =>
      `  ${new Date(r.at).toISOString()} ${r.plugin} kind ${r.kind}${r.ref ? ` ${r.ref}` : ""}: ${r.delivery}${r.error ? `, ${r.error}` : ""} (Buzz ${r.buzz ?? "?"}, EL Hub ${r.hub})`),
    totals ? `Buzz outbox: ${totals.outstanding} of ${BUZZ_MAX_PENDING} outstanding${states ? ` (${states})` : ""}` : "Buzz outbox: not available",
    "From Buzz 1.0.19, Buzz's own count also includes items other Buzz windows left, so it can be higher than this.",
  ];
}

/** The page notice and notification when the outbox is half full. */
export const outboxFullText = (outstanding: number) =>
  `Buzz's outbox holds ${outstanding} items. At ${BUZZ_MAX_PENDING} Buzz stops sending anything, your messages included. ` +
  "A failed chat message shows Retry in its chat, where you can also remove it. EL Hub removes the background updates of EL Hub and Enrich Layer that Buzz could not send.";

/** The Bleeding edge notification for a new refusal of `name`'s send. */
export const refusalText = (name: string, error: string) =>
  `Buzz refused a send from ${name}${error ? `: ${error}` : ""}. You see this on Bleeding edge so it can be fixed before Stable.`;

/** The outbox watch's state for the page and Diagnostics (startOutboxWatch). */
export interface OutboxWatch {
  /** The outbox's totals at the last sweep, all from its snapshot, null without a readable outbox. */
  readonly totals: OutboxTotals | null;
  /** Of those, the ones not about to be dismissed (asked for in that sweep, or left for the next): what warns. */
  readonly remaining: number;
  /** The failed sends kept for this community and identity, newest first. */
  readonly failedSends: () => FailedSend[];
  /** Re-renders a view after each sweep. */
  readonly useWatch: () => number;
}

/** The session's outbox when it is an object, else undefined (a getter that throws included). */
function outboxOf(session: RelaySession | undefined): Outbox | undefined {
  try {
    const outbox = session?.outbox;
    return isPlainObject(outbox) ? outbox : undefined;
  } catch { return undefined; }
}

/** The scope the record is kept under: community key and identity; null without either. */
function recordScope(session: RelaySession | undefined) {
  try {
    return session && isHex(session.relayAuthor) && isHex(session.viewer) ? `${session.relayAuthor}:${session.viewer}` : null;
  } catch { return null; }
}

/** A watch that does nothing: what the page reads when the outbox watch could not start (apply.ts). */
export const INERT_OUTBOX_WATCH: OutboxWatch = { totals: null, remaining: 0, failedSends: () => [], useWatch: () => 0 };

export function startOutboxWatch(hub: HubRuntime, buzz: BuzzServices): OutboxWatch {
  const { ctx, React } = hub;
  const changed = createSignal();
  let revision = 0;
  let totals: OutboxTotals | null = null;
  let remaining = 0;
  let scope: string | null = null;
  let buzzVersion: string | null = null;
  let stopped = true;
  // The event ids asked to be dismissed (dismissSettled), pruned to what the outbox still lists, so a dismissal Buzz
  // refuses is never asked again in this window.
  const tried = new Set<string>();
  // The failed sends recorded in this window, pruned to what the outbox still lists: each is recorded and notified once,
  // even when more stay than the record keeps (FAILED_SENDS_MAX).
  const recorded = new Set<string>();
  // When each notification was last tried, kept in memory too: storage that refuses writes cannot repeat one.
  const triedAt = new Map<string, number>();

  /** One pass: record our plugins' refusals, dismiss our settled background sends, warn when half full. Never throws. */
  function sweep() {
    if (stopped) return;
    try {
      const session = buzz.getSession();
      const outbox = outboxOf(session);
      const entries = outboxEntries(outbox);
      const items = outboxItems(outbox, entries);
      const now = Date.now();
      const listed = new Set(items.map((item) => item.event.id));
      for (const id of tried) if (!listed.has(id)) tried.delete(id);
      for (const id of recorded) if (!listed.has(id)) recorded.delete(id);
      scope = recordScope(session);
      if (scope) {
        const found = failedSendsIn(items, now, buzzVersion).filter((f) => !recorded.has(f.id));
        for (const f of found) recorded.add(f.id);
        const raw = found.length ? readStored(FAILED_SENDS_KEY) : null;
        const { text, added } = found.length ? recordFailedSends(raw, scope, found, now) : { text: null, added: [] };
        if (added.length && text !== null) writeStored(FAILED_SENDS_KEY, text);
        // Refusals only, and only on an explicit Bleeding edge role: Stable, and any role EL Hub cannot read, notify nothing.
        if (hub.track === "bleeding-edge") void notifyRefusals(added.filter((f) => f.delivery === "refused"), now);
      }
      const pass = clearStrandedSends(outbox, oldStatusChannelIds(session), items, tried, OUTBOX_DISMISS_PER_SWEEP);
      // More to dismiss: the next sweep continues, even if Buzz reports no change. Each id is asked once, so this ends.
      if (pass.left) schedule();
      // Every entry counts toward Buzz's limit, ours or not, as the snapshot lists them.
      totals = entries ? outboxTotals(entries) : null;
      // It warns on what stays: the snapshot less what is being dismissed now or next (a dismissal asked earlier that
      // left the entry listed counts, since Buzz kept it).
      remaining = totals ? Math.max(0, totals.outstanding - pass.asked - pass.left) : 0;
      if (totals && remaining >= OUTBOX_WARN_AT) void warnFull(remaining, now);
    } catch {}
    revision++;
    changed.notify();
  }
  /**
   * Submits one notification under `key` at most once a day: `stored` is its last time as kept, `record` keeps a new one.
   * The time is kept before the try, so a notification Buzz refuses or that throws is not tried again that day. Never throws.
   */
  async function notifyOnce(key: string, stored: unknown, record: (now: number) => void, body: string, now: number) {
    const submit = hub.submit;
    if (typeof submit !== "function" || notifiedWithinADay(triedAt.get(key), now) || notifiedWithinADay(stored, now)) return;
    triedAt.set(key, now);
    record(now);
    try { await submit({ sourceKey: `${key}:${now}`, target: hub.target, title: "EL Hub", body }); } catch {}
  }
  function warnFull(outstanding: number, now: number) {
    return notifyOnce("outbox-full", readStored(OUTBOX_WARNED_KEY), (at) => writeStored(OUTBOX_WARNED_KEY, String(at)), outboxFullText(outstanding), now);
  }
  async function notifyRefusals(refused: readonly FailedSend[], now: number) {
    const named = new Set<string>();
    for (const refusal of refused) {
      if (named.has(refusal.plugin)) continue;
      named.add(refusal.plugin);
      const record = (at: number) => writeStored(REFUSAL_NOTIFIED_KEY, JSON.stringify({ ...parseScopeMap(readStored(REFUSAL_NOTIFIED_KEY)), [refusal.plugin]: at }));
      const name = hub.teamNames[refusal.plugin] ?? refusal.plugin;
      await notifyOnce(`refused:${refusal.plugin}`, parseScopeMap(readStored(REFUSAL_NOTIFIED_KEY))[refusal.plugin], record, refusalText(name, refusal.error), now);
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => { if (stopped) return; clearTimeout(timer); timer = setTimeout(sweep, OUTBOX_SWEEP_DEBOUNCE_MS); };
  // The outbox watched: the current session's; a new community or sign-in brings another, swept after the same wait.
  let watched: Outbox | undefined;
  let unwatch: (() => void) | undefined;
  function watch(first = false) {
    if (stopped) return;
    const outbox = outboxOf(buzz.getSession());
    if (outbox === watched && !first) return;
    if (outbox !== watched) {
      try { unwatch?.(); } catch {}
      unwatch = undefined;
      watched = outbox;
      try {
        const stop: unknown = typeof outbox?.subscribe === "function" ? outbox.subscribe(schedule) : undefined;
        if (typeof stop === "function") unwatch = () => { stop(); };
      } catch {}
    }
    if (first) sweep(); else schedule();
  }
  ctx.effect(() => {
    stopped = false;
    // The first sweep waits for Buzz's version, which the record keeps, at most OUTBOX_SWEEP_DEBOUNCE_MS.
    let started = false;
    const begin = () => { if (!started) { started = true; watch(true); } };
    const first = setTimeout(begin, OUTBOX_SWEEP_DEBOUNCE_MS);
    void runningBuzzVersion().then((v) => { buzzVersion = v; clearTimeout(first); begin(); }, () => {});
    let stopRelay: (() => void) | undefined;
    try {
      const stop: unknown = buzz.getRelay()?.subscribe?.(() => { if (started) watch(); });
      if (typeof stop === "function") stopRelay = () => { stop(); };
    } catch {}
    const slow = setInterval(sweep, OUTBOX_SWEEP_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearTimeout(timer);
      clearInterval(slow);
      try { stopRelay?.(); } catch {}
      try { unwatch?.(); } catch {}
      unwatch = undefined;
      watched = undefined;
    };
  });
  return {
    get totals() { return totals; },
    get remaining() { return remaining; },
    failedSends: () => (scope ? readFailedSends(readStored(FAILED_SENDS_KEY), scope) : []),
    useWatch: () => React.useSyncExternalStore(changed.subscribe, () => revision, () => revision),
  };
}
