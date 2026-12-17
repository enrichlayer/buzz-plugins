// Outbox watch: one safety net on every machine for what our plugins leave in Buzz's outbox. Buzz keeps each send it
// could not deliver until someone retries or dismisses it, and refuses every new send, the person's own messages
// included, once BUZZ_MAX_PENDING are outstanding ("Too many outstanding operations"). Three layers:
// - sweep: dismisses our plugins' settled background sends (hiddenSendPlugin), at start, on every outbox change
//   (debounced) and every OUTBOX_SWEEP_MS; a person's own message, anything in flight and anything not ours stay;
// - record: keeps the latest OUTBOX_REFUSALS_MAX refusals of our plugins' sends per community and identity, for
//   Diagnostics ("Sends Buzz refused"), with the outbox's totals;
// - warn: at OUTBOX_WARN_AT outstanding, a notice on EL Hub's page and a notification at most once a day; on the
//   Bleeding edge role only, a notification for a new refusal, at most once a day per plugin.
import type { BuzzServices } from "./buzz-services";
import type { Outbox } from "./report";
import type { HubRuntime } from "./runtime";
import type { RelaySession } from "./types";
import { runningBuzzVersion } from "./buzz-versions";
import { createSignal } from "./runtime";
import { parseScopeMap, scopeMapText } from "./scope-map";
import { notifiedWithinADay } from "./silent-updates";
import { STATUS_MESSAGE_HEADER, STATUS_MESSAGE_KIND } from "./status-channel";
import { STATUS_KIND, isHex } from "./status-report";
import { isPlainObject, list } from "./standard/json";
import { readStored, writeStored } from "./standard/storage";

declare const VERSION: string;

/** One entry of Buzz's outbox (its OutgoingEvent), and the event it carries. */
export type OutboxItem = ReturnType<Outbox["snapshot"]>[number];
type OutboxEvent = OutboxItem["event"];

/** Buzz refuses every send at this many outstanding entries: block/buzz-app src/features/relay/outbox.ts:324 at v1.0.19 (:336 at v1.0.20-preview.10), MAX_PENDING. */
export const BUZZ_MAX_PENDING = 256;
/** Outstanding entries at which EL Hub warns: half of Buzz's limit. */
export const OUTBOX_WARN_AT = BUZZ_MAX_PENDING / 2;
/** The d-tag prefix of every event our plugins write for themselves (EL Hub's reports, Enrich Layer's shares). */
export const OUR_D_PREFIX = "enrichlayer.";
/** The refusals kept per community and identity: { [relayAuthor:viewer]: { at, refusals } }. */
export const OUTBOX_REFUSALS_KEY = "enrichlayer.hub:outboxRefusals";
export const OUTBOX_REFUSALS_MAX = 50;
/** When the half-full notification last went out (epoch ms). */
export const OUTBOX_WARNED_KEY = "enrichlayer.hub:outboxWarned";
/** When each plugin's refusal notification last went out (plugin id → epoch ms), Bleeding edge only. */
export const REFUSAL_NOTIFIED_KEY = "enrichlayer.hub:refusalNotified";
/** The wait after an outbox change before a sweep, and the slow sweep that runs without one. */
export const OUTBOX_SWEEP_DEBOUNCE_MS = 2000;
export const OUTBOX_SWEEP_MS = 15 * 60 * 1000;
/** Refusal lines Diagnostics shows. */
const DIAGNOSTIC_REFUSALS = 5;

/** A tag's first value, or undefined. */
const tagValue = (event: OutboxEvent, name: string): unknown => list(event?.tags).map(list).find((tag) => tag[0] === name)?.[1];

/**
 * The plugin (the d tag's part before "/", such as enrichlayer.enrich) that wrote `event` for itself, where nobody sees
 * it: kind STATUS_KIND with a d tag under OUR_D_PREFIX. null for anything else, a person's `general` status included.
 */
export function hiddenSendPlugin(event: OutboxEvent | null | undefined): string | null {
  const d = event?.kind === STATUS_KIND ? tagValue(event, "d") : undefined;
  return typeof d === "string" && d.startsWith(OUR_D_PREFIX) ? d.split("/")[0] : null;
}

/**
 * The plugin that sent `event`, when it is identifiably ours: a hidden send (hiddenSendPlugin), EL Hub's status message
 * (kind 9 starting with its header) or a Reviews message (kind 9 with an `e` tag marked "review", review/src/model.ts).
 */
export function ourSendPlugin(event: OutboxEvent | null | undefined): string | null {
  const hidden = hiddenSendPlugin(event);
  if (hidden || event?.kind !== STATUS_MESSAGE_KIND) return hidden;
  if (typeof event.content === "string" && event.content.startsWith(STATUS_MESSAGE_HEADER)) return "enrichlayer.hub";
  return list(event.tags).map(list).some((tag) => tag[0] === "e" && tag[3] === "review") ? "enrichlayer.review" : null;
}

/** Whether an outbox entry has settled without delivery: failed, unconfirmed ("unknown") or refused. A send in flight has not. */
export const settledFailure = (item: OutboxItem) => item.delivery === "failed" || item.delivery === "unknown" || item.refused === true;
/** Whether an outbox entry was turned down (failed or refused), not merely left unconfirmed: what the record keeps. */
const refusedItem = (item: OutboxItem) => item.delivery === "failed" || item.refused === true;

/** The outbox's entries; none when there is no outbox or its snapshot throws. */
export function outboxItems(outbox: Outbox | undefined): readonly OutboxItem[] {
  try { return list(outbox?.snapshot?.()).filter((item): item is OutboxItem => !!item?.event); } catch { return []; }
}

/** Dismisses the entries among `items` that settled without delivery (settledFailure) and match `ours`; returns how many. Never throws. */
export function dismissSettled(outbox: Outbox | undefined, ours: (event: OutboxEvent) => boolean, items = outboxItems(outbox)): number {
  if (typeof outbox?.dismiss !== "function") return 0;
  let cleared = 0;
  for (const item of items) {
    if (!ours(item.event) || !settledFailure(item)) continue;
    try { void Promise.resolve(outbox.dismiss(item.event.id)).catch(() => {}); cleared++; } catch {}
  }
  return cleared;
}

/**
 * Dismisses our plugins' settled background sends (hiddenSendPlugin) from Buzz's outbox and returns how many: they have
 * no message row anyone could dismiss. Never a chat message, anything without our d tag, or a send in flight. Never throws.
 */
export function clearHiddenSends(outbox: Outbox | undefined, items = outboxItems(outbox)): number {
  return dismissSettled(outbox, (event) => hiddenSendPlugin(event) !== null, items);
}

/** The outbox's outstanding entries, by state (an entry the relay refused counts as "refused"). */
export function outboxTotals(items: readonly OutboxItem[]) {
  const byState: Record<string, number> = {};
  for (const item of items) {
    const state = item.refused ? "refused" : String(item.delivery ?? "unknown");
    byState[state] = (byState[state] ?? 0) + 1;
  }
  return { outstanding: items.length, byState };
}
export type OutboxTotals = ReturnType<typeof outboxTotals>;

/** One refusal of our plugins' sends, as kept. */
export interface OutboxRefusal {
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
function parseRefusal(value: unknown): OutboxRefusal | null {
  if (!isPlainObject(value)) return null;
  const { id, at, plugin, kind, ref, delivery, error, buzz, hub } = value;
  if (typeof id !== "string" || typeof at !== "number" || typeof plugin !== "string" || typeof kind !== "number" || typeof ref !== "string"
    || typeof delivery !== "string" || typeof error !== "string" || (buzz !== null && typeof buzz !== "string") || typeof hub !== "string") return null;
  return { id, at, plugin, kind, ref, delivery, error, buzz, hub };
}

/** The refusals kept for `scope`, newest first. */
export function readRefusals(raw: string | null, scope: string): OutboxRefusal[] {
  const entry = parseScopeMap(raw)[scope];
  return isPlainObject(entry) ? list(entry.refusals).map(parseRefusal).filter((r): r is OutboxRefusal => r !== null) : [];
}

/** The refusals among `items` from our plugins (ourSendPlugin), as they would be kept. */
export function refusalsIn(items: readonly OutboxItem[], now: number, buzz: string | null): OutboxRefusal[] {
  const out: OutboxRefusal[] = [];
  for (const item of items) {
    const plugin = ourSendPlugin(item.event);
    if (!plugin || !refusedItem(item)) continue;
    const d = tagValue(item.event, "d");
    const h = tagValue(item.event, "h");
    const ref = typeof d === "string" ? d.split(":")[0] : typeof h === "string" ? `h ${h}` : "";
    out.push({ id: item.event.id, at: now, plugin, kind: item.event.kind, ref, delivery: item.refused ? "refused" : String(item.delivery), error: String(item.error ?? "").slice(0, 200), buzz, hub: VERSION });
  }
  return out;
}

/**
 * Adds `found` to the refusals kept for `scope` (newest first, OUTBOX_REFUSALS_MAX at most), leaving out the event ids
 * already kept. Returns the storage text and the refusals that were new.
 */
export function recordRefusals(raw: string | null, scope: string, found: readonly OutboxRefusal[], now: number) {
  const kept = readRefusals(raw, scope);
  const known = new Set(kept.map((r) => r.id));
  const added: OutboxRefusal[] = [];
  for (const refusal of found) {
    if (known.has(refusal.id)) continue;
    known.add(refusal.id);
    added.push(refusal);
  }
  const all = parseScopeMap(raw);
  all[scope] = { at: now, refusals: [...added.slice().reverse(), ...kept].slice(0, OUTBOX_REFUSALS_MAX) };
  const isEntry = (v: unknown): v is { at: number } => isPlainObject(v) && typeof v.at === "number";
  return { text: scopeMapText(all, isEntry, (v) => v.at), added };
}

/** Diagnostics' lines: the refusals kept here (count, then the latest few) and the outbox's totals. */
export function outboxWatchLines(refusals: readonly OutboxRefusal[], totals: OutboxTotals | null) {
  const states = totals ? Object.entries(totals.byState).map(([state, n]) => `${state} ${n}`).join(", ") : "";
  return [
    `Sends Buzz refused: ${refusals.length}${refusals.length ? ` (latest ${Math.min(refusals.length, DIAGNOSTIC_REFUSALS)} below)` : ""}`,
    ...refusals.slice(0, DIAGNOSTIC_REFUSALS).map((r) =>
      `  ${new Date(r.at).toISOString()} ${r.plugin} kind ${r.kind}${r.ref ? ` ${r.ref}` : ""}: ${r.delivery}${r.error ? `, ${r.error}` : ""} (Buzz ${r.buzz ?? "?"}, EL Hub ${r.hub})`),
    totals ? `Buzz outbox: ${totals.outstanding} of ${BUZZ_MAX_PENDING} outstanding${states ? ` (${states})` : ""}` : "Buzz outbox: not available",
  ];
}

/** The page notice and notification when the outbox is half full. */
export const outboxFullText = (outstanding: number) =>
  `Buzz is holding ${outstanding} unsent items. At ${BUZZ_MAX_PENDING} it stops sending anything, your messages included. ` +
  "Failed chat messages show Retry in their chat, where you can also remove them. EL Hub clears the ones team plugins sent in the background.";

/** The Bleeding edge notification for a new refusal of `name`'s send. */
export const refusalText = (name: string, error: string) =>
  `Buzz refused a send from ${name}${error ? `: ${error}` : ""}. You see this on Bleeding edge so it can be fixed before Stable.`;

/** The outbox watch's state for the page and Diagnostics (startOutboxWatch). */
export interface OutboxWatch {
  /** The outbox's totals at the last sweep, null without an outbox. */
  readonly totals: OutboxTotals | null;
  /** The refusals kept for this community and identity, newest first. */
  readonly refusals: () => OutboxRefusal[];
  /** Re-renders a view after each sweep. */
  readonly useWatch: () => number;
}

/** The scope the record is kept under: community key and identity, as the mobile record (mobile.ts); null without either. */
const recordScope = (session: RelaySession | undefined) =>
  session && isHex(session.relayAuthor) && isHex(session.viewer) ? `${session.relayAuthor}:${session.viewer}` : null;

export function startOutboxWatch(hub: HubRuntime, buzz: BuzzServices): OutboxWatch {
  const { ctx, React } = hub;
  const changed = createSignal();
  let revision = 0;
  let totals: OutboxTotals | null = null;
  let scope: string | null = null;
  let buzzVersion: string | null = null;
  let stopped = true;

  /** One pass: record our plugins' refusals, dismiss our settled background sends, warn when half full. Never throws. */
  function sweep() {
    if (stopped) return;
    const session = buzz.getSession();
    const outbox = session?.outbox;
    const items = outboxItems(outbox);
    const now = Date.now();
    scope = recordScope(session);
    if (scope) {
      const raw = readStored(OUTBOX_REFUSALS_KEY);
      const found = refusalsIn(items, now, buzzVersion);
      const { text, added } = found.length ? recordRefusals(raw, scope, found, now) : { text: raw, added: [] };
      if (added.length && text !== null) writeStored(OUTBOX_REFUSALS_KEY, text);
      if (hub.track === "bleeding-edge") void notifyRefusals(added, now);
    }
    const cleared = clearHiddenSends(outbox, items);
    totals = outbox ? outboxTotals(items) : null;
    // What Buzz still holds once the dismissals above land.
    if (totals) totals = { ...totals, outstanding: Math.max(0, totals.outstanding - cleared) };
    if (totals && totals.outstanding >= OUTBOX_WARN_AT) void warnFull(totals.outstanding, now);
    revision++;
    changed.notify();
  }
  let warning = false;
  async function warnFull(outstanding: number, now: number) {
    const submit = hub.submit;
    if (warning || typeof submit !== "function" || notifiedWithinADay(readStored(OUTBOX_WARNED_KEY), now)) return;
    warning = true;
    try {
      if (await submit({ sourceKey: `outbox-full:${now}`, target: hub.target, title: "EL Hub", body: outboxFullText(outstanding) })) writeStored(OUTBOX_WARNED_KEY, String(now));
    } catch {} finally { warning = false; }
  }
  async function notifyRefusals(added: readonly OutboxRefusal[], now: number) {
    const submit = hub.submit;
    if (!added.length || typeof submit !== "function") return;
    const sent = new Set<string>();
    for (const refusal of added) {
      if (sent.has(refusal.plugin)) continue;
      sent.add(refusal.plugin);
      const kept = parseScopeMap(readStored(REFUSAL_NOTIFIED_KEY));
      if (notifiedWithinADay(kept[refusal.plugin], now)) continue;
      const name = hub.teamNames[refusal.plugin] ?? refusal.plugin;
      try {
        if (!(await submit({ sourceKey: `refused:${refusal.plugin}:${now}`, target: hub.target, title: "EL Hub", body: refusalText(name, refusal.error) }))) continue;
        writeStored(REFUSAL_NOTIFIED_KEY, JSON.stringify({ ...parseScopeMap(readStored(REFUSAL_NOTIFIED_KEY)), [refusal.plugin]: now }));
      } catch {}
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(sweep, OUTBOX_SWEEP_DEBOUNCE_MS); };
  // The outbox watched: the current session's; a new community or sign-in brings another.
  let watched: Outbox | undefined;
  let unwatch: (() => void) | undefined;
  function watch() {
    const outbox = buzz.getSession()?.outbox;
    if (outbox === watched) return;
    try { unwatch?.(); } catch {}
    unwatch = undefined;
    watched = outbox;
    try { const stop = outbox?.subscribe?.(schedule); if (typeof stop === "function") unwatch = stop; } catch {}
    sweep();
  }
  ctx.effect(() => {
    stopped = false;
    // The first sweep waits for Buzz's version, which the record keeps, at most OUTBOX_SWEEP_DEBOUNCE_MS.
    const first = setTimeout(watch, OUTBOX_SWEEP_DEBOUNCE_MS);
    void runningBuzzVersion().then((v) => { buzzVersion = v; clearTimeout(first); if (!stopped) watch(); });
    let stopRelay: (() => void) | undefined;
    try { const stop = buzz.getRelay()?.subscribe?.(watch); if (typeof stop === "function") stopRelay = stop; } catch {}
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
    refusals: () => (scope ? readRefusals(readStored(OUTBOX_REFUSALS_KEY), scope) : []),
    useWatch: () => React.useSyncExternalStore(changed.subscribe, () => revision, () => revision),
  };
}
