import type { Agents } from "@buzz/author";
import type { LoadedTeam, OptionalLists, PluginMarkKey, TeamCounts, TeamPlugin, TeamRow } from "./team-status";
import type { RelayEvent, RelaySession } from "./types";
import { latestReports, parseArchived, parseRoster } from "./buzz-entry";
import { CATALOG } from "./catalog";
import { errText } from "./diagnostics";
import { ageText } from "./format";
import { utcDate } from "./linear";
import { AGENT_PROFILE_KIND, CHANNEL_MEMBERS_KIND, MANAGED_AGENT_KIND, NOT_PEOPLE_D, PROFILE_KIND, detectBots, parseProfiles, resolveNotPeople, rosterAdmins } from "./people";
import { STATUS_CHANNEL_NAME, STATUS_MESSAGE_KIND, isOwnStatusMessage, isStatusMessage, statusChannels } from "./status-channel";
import type { StatusChannelQueries } from "./status-channel";
import { ARCHIVED_KIND, REPORT_CONFIRM_MS, ROSTER_KIND, STATUS_D, STATUS_KIND, isHex } from "./status-report";
import { NO_PROFILE_LABEL, OLD_HUB_HINT, buildTeamRows, personDetails, profileIdentity, statusCounts } from "./team-status";
import { validateCatalog } from "./validation";
import { isObject, isOneOf, list } from "./standard/json";

/** The relay outbox Buzz gives a session (its Outbox), and the event input it sends. */
export type Outbox = NonNullable<RelaySession["outbox"]>;
export type EventInput = Parameters<Outbox["send"]>[0];

/**
 * The parts of a relay session loadTeam reads: Buzz's own session, or the agent tool's stand-in over the agent's
 * client (teamStatusTool). Every member is checked before it is used.
 */
export interface TeamReader {
  relayAuthor?: unknown;
  workflowAuthority?: unknown;
  // Methods: Buzz's own reads type their filters with a limit, which they do not need (RelayFilter).
  readRemote?(filters: readonly RelayFilter[], options?: { fresh?: boolean }): Promise<readonly RelayEvent[]>;
  read?(filters: readonly RelayFilter[], options?: { fresh?: boolean }): Promise<readonly RelayEvent[]>;
  profiles?: Partial<Pick<RelaySession["profiles"], "ensure" | "snapshot">>;
  /** Buzz's channel list, where the status channel is found (statusChannelIds); readers without one look it up on the relay. */
  channels?: StatusChannelQueries;
}

/** A filter for a finite relay read (Buzz's ReadFilter). */
export type ReadFilter = Parameters<RelaySession["read"]>[0][number];
/** A relay read filter as EL Hub sends it: Buzz's ReadFilter, where Team status's live reads leave the limit out. */
export type RelayFilter = Omit<ReadFilter, "limit"> & { limit?: number };

/** One person in a groupTeam group. */
export interface GroupPerson {
  name: string;
  pubkey: string;
  shortPubkey: string;
  role?: string;
  noProfile?: true;
  note?: string;
  plugins: string[];
  reportedAt: string | null;
  reportAge: string | null;
  stale?: true;
  optional?: Record<string, string[]> | null;
  status?: string;
  pluginStatus?: Record<string, PluginMarkKey | undefined>;
  details: string[];
  mobile: true | "unknown";
  linear: string;
  linearCheckedOn?: string;
}

/** The hidden-agent lists' read in loadTeam: the events, or why it failed. */
type ListRead = { ok: true; v: readonly RelayEvent[] } | { ok: false; e: unknown };

/** A loaded team, or why it could not be loaded (loadTeam). */
export type TeamLoad = LoadedTeam | { rows?: undefined; error: "Not connected to a community yet. Open a channel, then Refresh." | `Could not read status reports: ${string}` };

/** The agent client hub_get_team_status reads through (Buzz's BuzzClient, as far as EL Hub uses it; older hosts differ). */
export interface TeamToolClient {
  query(filters: readonly RelayFilter[], options?: { signal: AbortSignal }): Promise<readonly RelayEvent[]>;
  relayAuthor?: unknown;
  signingAuthority?: unknown;
  relayAuthorLookup?: () => Promise<unknown>;
  signal?: AbortSignal;
}

// ---- Grouped report: the CLI (hub/report.mjs), its --json and the hub_get_team_status agent tool ----

export const REPORT_GROUPS: [string, string][] = [
  ["noReport", "No report (EL Hub not installed or never opened)"],
  ["oldHub", "Old EL Hub (add the current one from main)"],
  ["missing", "Missing"],
  ["outOfDate", "Out of date"],
  ["remove", "No longer used: remove"],
  ["couldNotCheck", "Could not check / update unknown"],
  ["allSet", "All set"],
];

/**
 * loadTeam/buildTeamRows output as people grouped by what they need. One person can be in both
 * missing and outOfDate. filter "needs-action" leaves the allSet list empty (its count stays).
 */
export function groupTeam(team: LoadedTeam | null | undefined, { now = Date.now(), filter = "all" } = {}) {
  const groups = Object.fromEntries(REPORT_GROUPS.map(([k]): [string, GroupPerson[]] => [k, []]));
  // Optional plugins never put a person in a group; each entry carries its own optional states.
  const optionalOf = (row: TeamRow) => {
    const o = row.optional;
    if (!o) return null;
    const out = Object.fromEntries(([["installed", o.installed], ["missing", o.missing], ["outOfDate", o.outdated], ["couldNotCheck", o.unclear]] satisfies [string, string[]][]).filter(([, v]) => v?.length));
    return Object.keys(out).length ? out : null;
  };
  const person = (row: TeamRow, plugins: string[], extra: { note?: string } = {}): GroupPerson => ({
    name: row.name, pubkey: row.pubkey, shortPubkey: `${row.pubkey.slice(0, 8)}…${row.pubkey.slice(-4)}`,
    ...(row.role && row.role !== "member" ? { role: row.role } : {}),
    ...(row.noProfile ? { noProfile: true, note: NO_PROFILE_LABEL } : {}),
    plugins,
    reportedAt: row.reportedAt ? new Date(row.reportedAt).toISOString() : null,
    reportAge: row.reportedAt ? ageText(row.reportedAt, now) : null,
    ...(row.stale ? { stale: true } : {}),
    ...(optionalOf(row) ? { optional: optionalOf(row) } : {}),
    ...(row.status ? { status: row.status } : {}),
    ...(row.marks ? { pluginStatus: Object.fromEntries((team?.columns ?? []).map((c): [string, PluginMarkKey | undefined] => [c.name, row.marks?.[c.id]])) } : {}),
    details: personDetails(row, team?.columns ?? [], now).map((l) => l.text),
    mobile: row.mobileUsed ? true : "unknown",
    linear: row.linear?.state ?? "unknown",
    ...(row.linear ? { linearCheckedOn: utcDate(row.linear.checkedAt) } : {}),
    ...extra,
  });
  for (const row of team?.rows ?? []) {
    if (row.state === "no-report") groups.noReport.push(person(row, []));
    if (row.state === "old-hub") { groups.oldHub.push(person(row, [], { note: OLD_HUB_HINT })); continue; }
    if (row.missing?.length) groups.missing.push(person(row, row.missing));
    if (row.outdated?.length || row.pinned?.length) groups.outOfDate.push(person(row, [...row.outdated, ...row.pinned.map((n) => `${n} (old version)`)]));
    if (row.remove?.length) groups.remove.push(person(row, row.remove));
    if (row.state === "unclear" || row.state === "unchecked") {
      groups.couldNotCheck.push(person(row, [...row.unclear, ...row.unchecked], row.version === 1 ? { note: "older EL Hub: update status not reported" } : row.unclear.length ? {} : { note: "update status unknown" }));
    }
    if (row.state === "all-set") groups.allSet.push(person(row, []));
  }
  const c: Partial<TeamCounts> = team?.counts ?? {};
  const counts = {
    people: team?.rows?.length ?? 0,
    allSet: groups.allSet.length,
    needsAction: (team?.rows ?? []).filter((r) => r.state !== "all-set").length,
    noReport: groups.noReport.length,
    oldHub: groups.oldHub.length,
    missing: groups.missing.length,
    outOfDate: groups.outOfDate.length,
    remove: groups.remove.length,
    couldNotCheck: groups.couldNotCheck.length,
    botsExcluded: c.bots ?? 0,
    agentsExcluded: c.hidden ?? 0,
    archivedExcluded: c.archived ?? 0,
    noProfile: c.noProfile ?? 0,
  };
  if (filter === "needs-action") groups.allSet = [];
  // Per optional plugin, over the people with a report: { name, installed, notInstalled, outOfDate, couldNotCheck }.
  const optional = (team?.optionalPlugins ?? []).map((name) => {
    const reported = (team?.rows ?? []).filter((r) => r.optional);
    const has = (key: keyof OptionalLists) => reported.filter((r) => isOneOf(r.optional?.[key] ?? [], name)).length;
    return { name, installed: has("installed"), notInstalled: has("missing"), outOfDate: has("outdated"), couldNotCheck: has("unclear") };
  });
  const notes: string[] = [];
  if (!team?.rosterAvailable) notes.push(`The member list could not be read${team?.rosterNote ? ` (${team.rosterNote})` : ""}: only people whose EL Hub has reported are listed, so "No report" is incomplete.`);
  if (team?.botNote) notes.push(team.botNote);
  if (team?.notPeopleNote) notes.push(team.notPeopleNote);
  if (team?.statusChannelNote) notes.push(team.statusChannelNote);
  const summary = `${counts.needsAction} of ${counts.people} people need action: ${counts.noReport} no report, ${counts.oldHub ? `${counts.oldHub} old EL Hub, ` : ""}${counts.missing} missing, ${counts.outOfDate} out of date, ${counts.remove ? `${counts.remove} remove old plugins, ` : ""}${counts.couldNotCheck} could not check; ${counts.allSet} all set. ${counts.botsExcluded} bot${counts.botsExcluded === 1 ? "" : "s"} excluded.${counts.agentsExcluded ? ` ${counts.agentsExcluded} agent${counts.agentsExcluded === 1 ? "" : "s"} excluded (hidden as agents by an admin).` : ""}`;
  return { summary, generatedAt: new Date(now).toISOString(), filter, rosterAvailable: !!team?.rosterAvailable, counts, statusCounts: statusCounts(team?.rows), groups, optional, notes };
}

/** Plain text for people: header counts, then one block per non-empty group. */
export function formatTeamReport(report: ReturnType<typeof groupTeam>) {
  const lines = ["EL Hub team status", report.summary];
  for (const note of report.notes ?? []) lines.push(`Note: ${note}`);
  const counted: Readonly<Record<string, keyof ReturnType<typeof groupTeam>["counts"]>> = { noReport: "noReport", oldHub: "oldHub", missing: "missing", outOfDate: "outOfDate", remove: "remove", couldNotCheck: "couldNotCheck", allSet: "allSet" };
  for (const [key, title] of REPORT_GROUPS) {
    const people = report.groups[key] ?? [];
    if (!people.length) continue;
    lines.push("", `${title} (${report.counts[counted[key]]})`);
    for (const p of people) {
      const bits = [`  - ${p.name} (${p.shortPubkey})`];
      if (p.role) bits.push(p.role);
      if (p.noProfile) bits.push(NO_PROFILE_LABEL);
      // The same Details lines as EL Hub's Team status (personDetails).
      for (const line of p.details ?? []) bits.push(line);
      bits.push(p.reportAge ? `reported ${p.reportAge}${p.stale ? " (old report)" : ""}` : "never reported");
      lines.push(bits.join(" · "));
    }
  }
  if (report.optional?.length) {
    lines.push("", "Optional plugins (not counted above; people with a report)");
    for (const o of report.optional) {
      lines.push(`  - ${o.name}: ${o.installed} installed, ${o.notInstalled} not installed${o.outOfDate ? `, ${o.outOfDate} out of date` : ""}${o.couldNotCheck ? `, ${o.couldNotCheck} could not check` : ""}`);
    }
  }
  return lines.join("\n");
}

/** Fresh relay read, the same way coding/plugin.js does it: confirmed events only. */
export async function readConfirmed(session: TeamReader, filters: readonly RelayFilter[]): Promise<readonly RelayEvent[]> {
  if (typeof session.readRemote === "function") return session.readRemote(filters, { fresh: true });
  const events = await session.read?.(filters, { fresh: true });
  return (events ?? []).filter((e) => e && (!e.delivery || e.delivery === "accepted" || e.delivery === "seen"));
}

/**
 * Sends through the outbox and resolves with the event id once the relay accepted it
 * (outbox delivery "accepted"/"seen" or a send receipt); rejects on failure or timeout.
 * send: the event input for outbox.send, or a call that queues it in the same outbox and returns its id (a status
 * message goes through session.messages.send). Same pattern as waitForOutboxDelivery in coding/plugin.js.
 */
export function confirmSend(outbox: Outbox, send: EventInput | (() => string), timeoutMs = REPORT_CONFIRM_MS) {
  return new Promise<string | undefined>((resolve, reject) => {
    let done = false;
    let id: string | undefined;
    const receipts = new Set<string>();
    const cleanups: (() => void)[] = [];
    let refused = false;
    let delivery: string | undefined;
    const finish = (error?: unknown) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      for (const stop of cleanups.splice(0)) { try { stop(); } catch {} }
      // refused: the relay turned the event down (the outbox's own flag), which a retry cannot change. delivery: the
      // outbox's settled state ("failed" or "unknown"); absent after a timeout or a send that threw.
      if (error) reject(Object.assign(error instanceof Error ? error : new Error(String(error)), { eventId: id, ...(refused ? { refused: true } : {}), ...(delivery ? { delivery } : {}) }));
      else resolve(id);
    };
    let pending = false;
    const check = () => {
      if (!id || done) return;
      if (receipts.has(id)) return finish();
      let item: ReturnType<Outbox["snapshot"]>[number] | undefined;
      try { item = outbox.snapshot?.().find((entry) => entry?.event?.id === id); } catch {}
      // The outbox lists outstanding sends only; one it held that is gone without a failure was confirmed.
      if (!item) { if (pending) finish(); return; }
      pending = true;
      if (item.delivery === "accepted" || item.delivery === "seen") finish();
      else if (item.delivery === "failed" || item.delivery === "unknown" || item.refused) { refused = item.refused === true; delivery = item.delivery; finish(new Error(item.error || "The relay did not accept the status report")); }
    };
    const timer = setTimeout(() => finish(new Error("Timed out waiting for the relay")), timeoutMs);
    try {
      if (typeof outbox.observeSend === "function") cleanups.push(outbox.observeSend((event) => () => { receipts.add(event.id); check(); }));
      if (typeof outbox.subscribe === "function") cleanups.push(outbox.subscribe(check));
      id = typeof send === "function" ? send() : outbox.send(send);
      check();
    } catch (error) {
      finish(error);
    }
  });
}

/**
 * Removes this person's team status reports that the relay refused or never confirmed from Buzz's outbox, and returns
 * how many. Buzz keeps a failed send until someone retries or dismisses it, and refuses every new send, the person's
 * own messages included, once 256 are outstanding (outbox.ts MAX_PENDING; "Too many outstanding operations"). A
 * report has no message row anyone could dismiss, so the reporter does. Only reports (STATUS_KIND with the
 * STATUS_D tag) that have settled as failed, unconfirmed or refused; a send in flight stays. Never throws.
 */
export function clearStaleReports(outbox: Outbox | undefined, kind: number, d: string): number {
  return dismissSettled(outbox, (event) => event.kind === kind && Array.isArray(event.tags) && event.tags.some((tag) => tag?.[0] === "d" && tag[1] === d));
}

/**
 * The same for this person's status messages (status-channel.ts): a refused or unconfirmed report would otherwise stay
 * in Buzz's outbox and show in the channel as a failed message. Only EL Hub's own reports (isOwnStatusMessage: kind 9,
 * one `h` tag naming one of channelIds, the status channels, no `e` tag, content starting with the report's header); a
 * chat message the person wrote stays, a report they pasted elsewhere too. Never throws.
 */
export function clearStaleStatusMessages(outbox: Outbox | undefined, channelIds: readonly string[]): number {
  if (!channelIds.length) return 0;
  return dismissSettled(outbox, (event) => isOwnStatusMessage(event, channelIds));
}

function dismissSettled(outbox: Outbox | undefined, ours: (event: ReturnType<Outbox["snapshot"]>[number]["event"]) => boolean): number {
  let items: ReturnType<Outbox["snapshot"]> = [];
  try { items = outbox?.snapshot?.() ?? []; } catch { return 0; }
  const dismiss = (outbox as { dismiss?: (id: string) => Promise<void> } | undefined)?.dismiss;
  if (typeof dismiss !== "function") return 0;
  let cleared = 0;
  for (const item of items) {
    const event = item?.event;
    if (!event || !ours(event) || !(item.delivery === "failed" || item.delivery === "unknown" || item.refused)) continue;
    try { void dismiss.call(outbox, event.id).catch(() => {}); cleared++; } catch {}
  }
  return cleared;
}

/**
 * After confirmSend rejected: whether the event it sent landed anyway (a send whose confirmation was lost), looked up
 * once by the id confirmSend attaches to its error (eventId). Never throws.
 */
export async function landedAnyway(session: RelaySession, viewer: string, error: unknown, content: string, kind = STATUS_KIND) {
  const eventId = isObject(error) ? error.eventId : undefined;
  if (!isHex(eventId)) return false;
  try {
    const found = await readConfirmed(session, [{ ids: [eventId], kinds: [kind], authors: [viewer], limit: 1 }]);
    return (found ?? []).some((e) => e?.id === eventId && e.pubkey === viewer && e.content === content);
  } catch {
    return false;
  }
}

/** Publishes a hidden-agents list through the same kind 30315 + confirmSend path as the status report. Resolves "" or an error sentence. */
export async function publishNotPeople(session: RelaySession | undefined, input: EventInput) {
  const outbox = session?.outbox;
  const viewer = session?.viewer;
  if (!session || typeof outbox?.send !== "function" || !isHex(viewer)) return "Not signed in to this community.";
  let supported = false;
  try { supported = outbox.supports?.(STATUS_KIND) === true; } catch {}
  if (!supported) return `This Buzz does not let plugins publish kind ${STATUS_KIND}.`;
  try {
    await confirmSend(outbox, input);
    return "";
  } catch (error) {
    if (await landedAnyway(session, viewer, error, input.content)) return "";
    // The failed list must not stay in Buzz's outbox (clearStaleReports).
    clearStaleReports(outbox, STATUS_KIND, NOT_PEOPLE_D);
    return `The relay did not take the change: ${errText(error)}`;
  }
}

/** NIP-29 channel metadata, signed by the relay: ["d", channel id] and ["name", name] tags. */
export const CHANNEL_METADATA_KIND = 39000;
/** How many status messages and channel metadata events loadTeam reads. */
export const STATUS_MESSAGE_READ_LIMIT = 500;

/**
 * The ids of the status channels (STATUS_CHANNEL_NAME): from Buzz's channel list when the reader has one, else from
 * the relay-signed channel metadata (the agent tool and hub/report.mjs). Rejects when the metadata read fails.
 */
export async function statusChannelIds(session: TeamReader, authorities: readonly string[]): Promise<string[]> {
  const queries = session.channels;
  if (typeof queries?.list === "function") {
    try { queries.ensureList?.(); } catch {}
    return statusChannels(list(queries.list()?.channels)).map((c) => c.id);
  }
  if (!authorities.length) return [];
  const events = await readConfirmed(session, [{ kinds: [CHANNEL_METADATA_KIND], authors: [...authorities], limit: STATUS_MESSAGE_READ_LIMIT }]);
  const ids = new Set<string>();
  for (const e of list(events)) {
    if (e?.kind !== CHANNEL_METADATA_KIND || !authorities.includes(e.pubkey) || !Array.isArray(e.tags)) continue;
    const tag = (name: string) => e.tags.find((t) => Array.isArray(t) && t[0] === name)?.[1];
    const id = tag("d");
    if (tag("name") === STATUS_CHANNEL_NAME && typeof id === "string" && id) ids.add(id);
  }
  return [...ids];
}

/** The status messages in the status channels, and why none could be read (statusChannelNote). Never rejects. */
async function readStatusMessages(session: TeamReader, authorities: readonly string[]): Promise<{ events: readonly RelayEvent[]; note: string }> {
  let ids: string[];
  try { ids = await statusChannelIds(session, authorities); } catch (e) {
    return { events: [], note: `The #${STATUS_CHANNEL_NAME} channel could not be found (${errText(e)}): only reports from older EL Hubs are shown.` };
  }
  if (!ids.length) return { events: [], note: `No #${STATUS_CHANNEL_NAME} channel was found: only reports from older EL Hubs are shown. Ask an admin to create it, and everyone to join it.` };
  try {
    const events = await readConfirmed(session, [{ kinds: [STATUS_MESSAGE_KIND], "#h": ids, limit: STATUS_MESSAGE_READ_LIMIT }]);
    const channels = new Set(ids);
    return { events: list(events).filter((e) => isStatusMessage(e) && e.tags.some((t) => t[0] === "h" && channels.has(t[1] ?? ""))), note: "" };
  } catch (e) {
    return { events: [], note: `The #${STATUS_CHANNEL_NAME} channel could not be read (${errText(e)}): only reports from older EL Hubs are shown.` };
  }
}

/**
 * Reads reports (the status channel's messages and older EL Hubs' kind 30315 reports; the newer per person wins), the
 * member list, bot signals and profiles; returns buildTeamRows output plus notes. Rejects only on a programming error.
 */
export async function loadTeam(session: TeamReader | undefined, catalog: readonly TeamPlugin[], now = Date.now()): Promise<TeamLoad> {
  if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) {
    return { error: "Not connected to a community yet. Open a channel, then Refresh." };
  }
  const authorities = [...new Set([session.workflowAuthority, session.relayAuthor].filter(isHex))];
  const [reportRead, rosterRead, messageRead] = await Promise.allSettled([
    readConfirmed(session, [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 }]),
    authorities.length
      ? readConfirmed(session, authorities.flatMap((a) => [{ kinds: [ROSTER_KIND], authors: [a], limit: 1 }, { kinds: [ARCHIVED_KIND], authors: [a], limit: 1 }]))
      : Promise.reject(new Error("This relay does not name its signing key")),
    readStatusMessages(session, authorities),
  ]);
  if (reportRead.status === "rejected") return { error: `Could not read status reports: ${errText(reportRead.reason)}` };
  const messages = messageRead.status === "fulfilled" ? messageRead.value : { events: [], note: errText(messageRead.reason) };
  const reportEvents = [...reportRead.value, ...messages.events];
  const reports = latestReports(reportEvents);
  const roster = rosterRead.status === "fulfilled" ? parseRoster(rosterRead.value, authorities) : null;
  const archived = rosterRead.status === "fulfilled" ? parseArchived(rosterRead.value, authorities) : new Set<string>();
  const rosterNote = roster ? "" : rosterRead.status === "rejected" ? errText(rosterRead.reason) : "The relay returned no member list";
  const pubkeys = [...new Set([...(roster ?? []).map((m) => m.pubkey), ...reports.keys()])];
  // Bot signals: profiles, agent profiles, managed-agent records and relay-signed channel member lists.
  const signalReads: Promise<readonly RelayEvent[]>[] = [];
  for (let i = 0; i < pubkeys.length; i += 100) {
    const batch = pubkeys.slice(i, i + 100);
    signalReads.push(readConfirmed(session, [
      { kinds: [PROFILE_KIND], authors: batch, limit: batch.length * 2 },
      { kinds: [AGENT_PROFILE_KIND], authors: batch, limit: batch.length * 2 },
      { kinds: [MANAGED_AGENT_KIND], "#d": batch, limit: 500 },
    ]));
  }
  if (authorities.length) signalReads.push(readConfirmed(session, [{ kinds: [CHANNEL_MEMBERS_KIND], authors: authorities, limit: 500 }]));
  // Hidden-agent lists: only from current owners/admins and the relay key, and only with a member list.
  const listAuthors = roster ? [...new Set([...rosterAdmins(roster), ...authorities])] : [];
  const listRead = listAuthors.length
    ? readConfirmed(session, [{ kinds: [STATUS_KIND], "#d": [NOT_PEOPLE_D], authors: listAuthors, limit: listAuthors.length * 2 }]).then((v): ListRead => ({ ok: true, v }), (e: unknown): ListRead => ({ ok: false, e }))
    : Promise.resolve<ListRead>({ ok: true, v: [] });
  const [signalResults, listResult] = await Promise.all([Promise.allSettled(signalReads), listRead]);
  const signalEvents = signalResults.flatMap((r): readonly RelayEvent[] => (r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []));
  const failed = signalResults.find((r) => r.status === "rejected");
  const botNote = failed ? `Some bot checks could not be read (${errText(failed.reason)}); a bot may be listed as a person.` : "";
  const profiles = session.profiles;
  if (typeof profiles?.ensure === "function") {
    for (let i = 0; i < pubkeys.length; i += 100) {
      try { await profiles.ensure(pubkeys.slice(i, i + 100), "background"); } catch {}
    }
  }
  let snap: ReturnType<RelaySession["profiles"]["snapshot"]> | undefined;
  try { snap = profiles?.snapshot?.(); } catch {}
  const parsed = parseProfiles(signalEvents);
  const buzzProfile = (pk: string) => { try { return typeof snap?.get === "function" ? snap.get(pk) : undefined; } catch { return undefined; } };
  const profile = (pk: string) => {
    const own = parsed.get(pk);
    const buzz = buzzProfile(pk);
    if (!own && !buzz) return undefined;
    return { ...(own ?? {}), ...(buzz ?? {}), ...(buzz?.nameIsFallback && own?.name ? { name: own.name, nameIsFallback: undefined } : {}) };
  };
  const bots = detectBots({ pubkeys, roster, events: [...signalEvents, ...reportEvents], authorities, profile: buzzProfile });
  const notPeople = resolveNotPeople(listResult.ok ? listResult.v : [], { roster, authorities });
  const notPeopleNote = !roster
    ? "Admins' hidden-agent lists were not applied because the member list could not be read, so everyone stays listed."
    : !listResult.ok ? `The hidden-agent lists could not be read (${errText(listResult.e)}); agents an admin hid may be listed as people.` : "";
  const team = buildTeamRows({ roster, reports, catalog, profile, archived, bots, hidden: notPeople.hidden, now });
  const hiddenPeople = [...notPeople.hidden].map((pubkey) => {
    let p: ReturnType<typeof profile>;
    try { p = profile(pubkey); } catch {}
    const { name, picture } = profileIdentity(pubkey, p);
    return { pubkey, name, ...(picture ? { picture } : {}) };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return {
    ...team, memberKeys: pubkeys, rosterNote, ...(botNote ? { botNote } : {}), ...(notPeopleNote ? { notPeopleNote } : {}), ...(messages.note ? { statusChannelNote: messages.note } : {}), botSignals: Object.fromEntries(bots),
    admins: rosterAdmins(roster), hiddenPeople, notPeopleLists: Object.fromEntries(notPeople.lists), loadedAt: now,
  };
}

// ---- Agent tool: hub_get_team_status ----
// Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
// tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".

export const TEAM_TOOL_NAME = "hub_get_team_status";
export const TEAM_TOOL = {
  name: TEAM_TOOL_NAME,
  description:
    "Use to answer who in this community has not installed EL Hub or the team Buzz plugins, who is missing plugins, " +
    "whose plugins are out of date or pinned to an old version, who is on an old EL Hub, who still has a plugin we no longer use " +
    "installed (Remove: X), and who is all set (for example \"who hasn't installed the EL Hub plugins?\" or \"who is out of date?\"). " +
    "Inputs: filter, \"needs-action\" (default; omits the all-set list) or \"all\". " +
    "Returns JSON: summary (one line to quote), counts, statusCounts, groups noReport, oldHub, missing, outOfDate, remove, " +
    "couldNotCheck, allSet, and optional. Each person has status (up-to-date | updating | partial | not-up-to-date | not-installed | old-hub, " +
    "from required plugins; updating: their EL Hub is up to date and updates the out-of-date plugins by itself), pluginStatus (plugin name -> up-to-date | update-available | pinned | unknown | not-installed | no-data), " +
    "details (the plain-text lines EL Hub's Team status shows, such as \"Out of date: Linear\"; quote these), reportedAt/reportAge " +
    "(the last update) and mobile: true when their report says they have used the Buzz mobile app with notifications on in this community " +
    "at least once (when is not shared), else \"unknown\", which is not \"no mobile\"), and linear: connected | failing | no-key " +
    "(their Linear API key worked at their last Linear check | is saved but Linear refused it or could not be reached | is not saved; " +
    "linearCheckedOn is that check's UTC day), else \"unknown\", which is not \"no key\". Groups cover the required team plugins (EL Hub itself included; its pluginStatus is no-data for a report from an " +
    "EL Hub that did not list itself, which never counts against anyone); all published plugins count toward team setup. " +
    "People only: bots and agents are excluded, including agents an owner/admin hid " +
    "in Team status. Read-only.",
  inputSchema: {
    type: "object", additionalProperties: false,
    properties: { filter: { type: "string", enum: ["needs-action", "all"], description: "needs-action (default) omits the all-set list; all includes it." } },
  },
};

/** "EL Hub: <sentence>." for an error from the tool; a cancellation reason passes through unchanged. */
export function hubToolError(error: unknown, client: TeamToolClient | null | undefined) {
  if (client?.signal?.aborted && error === client.signal.reason) return error;
  const fields = isObject(error) ? error : undefined;
  if (fields?.name === "AbortError") return error;
  let message = String(fields?.message ?? error).trim().replace(/^EL Hub:\s*/, "");
  if (!/[.!?]$/.test(message)) message += ".";
  return new Error(`EL Hub: ${message}`, { cause: error });
}

/** The tool body: the same grouped JSON as `node hub/report.mjs --json`, read through the agent's client. */
export async function teamStatusTool(client: TeamToolClient | null | undefined, args: Readonly<Record<string, unknown>> | null = {}, catalog: unknown = CATALOG, now = Date.now()) {
  try {
    const filter = args?.filter ?? "needs-action";
    if (filter !== "needs-action" && filter !== "all") throw new Error('filter must be "needs-action" or "all"');
    if (typeof client?.query !== "function") throw new Error("This agent cannot read the community.");
    let relayAuthor: unknown = [client.relayAuthor, client.signingAuthority].find(isHex);
    let lookupNote = "";
    if (!relayAuthor && typeof client.relayAuthorLookup === "function") {
      try { relayAuthor = await client.relayAuthorLookup(); } catch (e) { lookupNote = errText(e); }
    }
    const signal = client.signal;
    const session: TeamReader = { relayAuthor, readRemote: (filters) => client.query(filters, signal ? { signal } : undefined) };
    const team = await loadTeam(session, validateCatalog(catalog).filter((r) => r.ok), now);
    if (team.error) throw new Error(team.error);
    if (!team.rosterAvailable && lookupNote) team.rosterNote = `${team.rosterNote}; relay key: ${lookupNote}`;
    return JSON.stringify(groupTeam(team, { now, filter }));
  } catch (error) {
    throw hubToolError(error, client);
  }
}

/** Adds hub_get_team_status when the host offers agent tools; quiet on hosts without them. */
export function registerHubAgentTools(agents: Partial<Pick<Agents, "addTool">> | undefined) {
  if (!agents?.addTool) return false;
  agents.addTool({ ...TEAM_TOOL, call: (client, _context, args) => teamStatusTool(client, args) });
  return true;
}
