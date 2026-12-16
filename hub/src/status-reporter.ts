// Team status reporter: posts this person's install states in the team status channel (see status-channel.ts), with
// the UTC day their mobile app last registered for notifications (mobile.ts) and their last Linear check (linear.ts).
import type { BuzzServices } from "./buzz-services";
import type { ReportOutcome } from "./diagnostics";
import type { MobileRead, MobileReadRecord } from "./mobile";
import type { PageStore } from "./page-state";
import type { HubRuntime } from "./runtime";
import type { SilentUpdates } from "./silent-run";
import type { LastReport, RelaySession } from "./types";
import { publishDue, readLastReport, reportKey, restoreLastReport, writeLastReport } from "./buzz-entry";
import { REMINDER_CHECK_MS } from "./catalog";
import { isMac } from "./approve";
import { errText } from "./diagnostics";
import { LINEAR_KEY, nextLinearSeen, readLinearSeen, writeLinearSeen } from "./linear";
import { MOBILE_KEY, MOBILE_LEASE_KIND, MOBILE_READ_GAP_MS, MOBILE_READ_LIMIT, MOBILE_READ_TIMEOUT_MS, mobileLeaseSummary, nextMobileSeen, readMobileSeen, writeMobileSeen } from "./mobile";
import { buildStatusPayload } from "./payload";
import { NOT_PEOPLE_D } from "./people";
import { clearStaleReports, clearStaleStatusMessages, confirmSend, landedAnyway, readConfirmed } from "./report";
import { service } from "./runtime";
import { readStored, writeStored } from "./standard/storage";
import { STATUS_MESSAGE_KIND, findStatusChannel, statusChannels, statusMessageContent, statusChannelReporting } from "./status-channel";
import { REPORT_DEBOUNCE_MS, REPORT_KEY, REPORT_REFRESH_MS, REPORT_REFUSED_KEY, STATUS_D, STATUS_KIND, isHex, FIRST_REPORT_RETRY_MS, FIRST_REPORT_WAIT_MS } from "./status-report";

declare const VERSION: string;

/** The reporter's last outcome and mobile read, for Diagnostics. */
export interface StatusReporter {
  readonly report: ReportOutcome;
  /** The last read of this person's push leases (readMobile), null before one. */
  readonly mobileRead: MobileReadRecord | null;
}

/** Whether a send failed because it was refused (Buzz's outbox: refused, or the signer's "Message rejected" / "Status rejected"). */
const refusedError = (error: unknown) =>
  (typeof error === "object" && error !== null && "refused" in error && error.refused === true) || /^(Message|Status) rejected/.test(errText(error));

/**
 * Whether a failed send certainly never reached the channel: refused, settled as "failed" in Buzz's outbox, or thrown
 * before Buzz queued it (no event id). A timeout or an "unknown" delivery may still have landed.
 */
const certainlyNotSent = (error: unknown) => refusedError(error) || (typeof error === "object" && error !== null &&
  (("delivery" in error && error.delivery === "failed") || !("eventId" in error) || !error.eventId));

/** Reporter statuses that wait for the person or the channel list, not for a change in their plugins (watchChannels). */
const CHANNEL_WAITS: ReadonlySet<string> = new Set(["no channel", "waiting for channels"]);

/**
 * The wait after `count` status sends in a row failed without a refusal: 1 h, 2 h, 4 h ... up to 24 h. A minute is
 * left off, since the hourly check runs a few seconds short of an hour after the run that failed.
 */
const sendBackoffMs = (count: number) => Math.min(REMINDER_CHECK_MS * 2 ** Math.max(0, count - 1), REPORT_REFRESH_MS) - 60_000;

/** The newer of two last-publish records (stored and in memory). */
const newerReport = (a: LastReport | null | undefined, b: LastReport | null | undefined) =>
  !a ? b ?? null : !b ? a : (Number(b.at) > Number(a.at) ? b : a);

/** The ids of the status channels in a session's channel list; none when the list cannot be read. */
function statusChannelIdsOf(session: RelaySession) {
  try {
    const channels = session.channels?.list?.()?.channels;
    return Array.isArray(channels) ? statusChannels(channels).map((c) => c.id) : [];
  } catch { return []; }
}

export function startStatusReporter(hub: HubRuntime, store: PageStore, silent: SilentUpdates, buzz: BuzzServices): StatusReporter {
  const { ctx, validRows } = hub;
  const { refresh, getState } = store;
  const { getSession, relayScope, readObservations } = buzz;
  let report: ReportOutcome = { status: "waiting" };
  const setReport = (status: string, at?: number, detail?: string) => { report = { status, ...(at ? { at } : {}), ...(detail ? { detail } : {}) }; };
  // Per scope, in this window: the last report sent (or being sent), beside the stored REPORT_KEY record, of which the
  // newer counts; the EL Hub version a channel refused, beside REPORT_REFUSED_KEY; and the sends that failed in a row
  // without a refusal (sendBackoffMs). Storage that is full or blocked therefore cannot make every check send again.
  const sentInMemory = new Map<string, LastReport>();
  const refusedInMemory = new Map<string, string>();
  const failures = new Map<string, { count: number; at: number; detail: string }>();

  async function reportOnce() {
    const session = getSession();
    const outbox = session?.outbox;
    const viewer = session?.viewer;
    if (!session || typeof outbox?.send !== "function" || !isHex(viewer)) return setReport("no relay session");
    // Before anything is sent: earlier reports that were refused must not fill Buzz's outbox (clearStaleReports), the
    // kind 30315 ones older EL Hubs sent as well as this EL Hub's status messages.
    clearStaleReports(outbox, STATUS_KIND, STATUS_D);
    // A hidden-agents list an earlier save could not publish (report.ts publishNotPeople) is cleared here too.
    clearStaleReports(outbox, STATUS_KIND, NOT_PEOPLE_D);
    clearStaleStatusMessages(outbox, statusChannelIdsOf(session));
    if (!statusChannelReporting()) return setReport("off", 0, "status reports are switched off in this version");
    // The first report waits for the first silent update run (FIRST_REPORT_WAIT_MS): one message per start, not two.
    if (isMac() && !silent.settled && Date.now() - startedAt < FIRST_REPORT_WAIT_MS) {
      setReport("waiting", 0, "for the first update check");
      scheduleReport(FIRST_REPORT_RETRY_MS);
      return;
    }
    const messages = session.messages;
    let supported = false;
    try { supported = typeof messages?.send === "function" && outbox.supports?.(STATUS_MESSAGE_KIND) === true; } catch {}
    if (!supported) return setReport("unsupported", 0, "this Buzz cannot send channel messages");
    watchChannels(session);
    const found = findStatusChannel(session.channels, viewer);
    if ("waiting" in found) {
      try { session.channels?.ensureList?.(); } catch {}
      return setReport("waiting for channels");
    }
    if ("note" in found) return setReport("no channel", 0, found.note);
    const channelId = found.channel.id;
    // Kept apart from the kind 30315 reports' records: a person whose last 30315 report was sent (or refused) reports
    // in the channel at once, and a channel that refuses this EL Hub's report gets none again until EL Hub updates.
    const scope = `channel:${channelId}:${isHex(session.relayAuthor) ? session.relayAuthor : "relay"}:${viewer}`;
    const refusedBy = refusedInMemory.get(scope) ?? readRefused(scope);
    if (refusedBy === VERSION) return setReport("refused", 0, `#${found.channel.name} refuses EL Hub's status messages; none is sent until EL Hub updates`);
    const failure = failures.get(scope);
    if (failure && Date.now() - failure.at < sendBackoffMs(failure.count)) return setReport("failed", failure.at, failure.detail);
    const mobileSeen = await readMobile(session, viewer);
    const now = Date.now();
    refresh();
    const linearSeen = readLinear(now);
    const state = getState();
    const payload = buildStatusPayload(state.statuses, validRows.map((r) => r.id), now, state.details, state.retired, silent.reportBuzz, mobileSeen ? { seenAt: mobileSeen } : null,
      linearSeen ? { state: linearSeen.state, checkedAt: Math.floor(linearSeen.checkedAt / 1000) } : null);
    const key = reportKey(payload);
    const content = statusMessageContent(payload, validRows.filter((r) => r.required).map((r) => r.id));
    // Read and recorded with nothing awaited in between, before the send: another window, or this EL Hub reloaded,
    // then sends nothing for the same report, and a send whose outcome stays unknown is not repeated. The record is
    // taken back only when the send certainly did not reach the channel.
    const raw = readStored(REPORT_KEY);
    const storedLast = readLastReport(raw, scope);
    const memoryLast = sentInMemory.get(scope);
    const last = newerReport(storedLast, memoryLast);
    if (!publishDue(last, key, now)) return setReport("up to date", last?.at);
    sentInMemory.set(scope, { key, at: now });
    writeStored(REPORT_KEY, writeLastReport(raw, scope, key, now));
    try {
      await confirmSend(outbox, () => messages.send(channelId, content));
    } catch (error) {
      // As coding/plugin.js does: a send whose confirmation was lost may still have landed. Look it up once.
      if (!(await landedAnyway(session, viewer, error, content, STATUS_MESSAGE_KIND))) {
        // The failed send is removed at once, and a refusal stops reporting (see above).
        clearStaleStatusMessages(outbox, [channelId, ...statusChannelIdsOf(session)]);
        const refused = refusedError(error);
        if (refused) { refusedInMemory.set(scope, VERSION); writeRefused(scope, VERSION); }
        else failures.set(scope, { count: (failure?.count ?? 0) + 1, at: now, detail: errText(error) });
        if (certainlyNotSent(error)) {
          if (memoryLast) sentInMemory.set(scope, memoryLast); else sentInMemory.delete(scope);
          const current = readStored(REPORT_KEY);
          const recorded = readLastReport(current, scope);
          if (recorded?.key === key && recorded.at === now) writeStored(REPORT_KEY, restoreLastReport(current, scope, storedLast));
        }
        return setReport(refused ? "refused" : "failed", now, errText(error));
      }
    }
    failures.delete(scope);
    setReport("sent", now);
  }
  // Mobile (mobile.ts): reads this person's own push leases at most every MOBILE_READ_GAP_MS and returns
  // the kept time (unix seconds) or null. mobileRead is the last read, for Diagnostics. Never throws.
  // Kept per community key and identity only: without a community key nothing is read or kept, so two
  // communities can never share a value.
  // Linear (linear.ts): the later of the kept result and this window's readiness observation, kept per relay
  // scope (`origin:viewer`, the one the Linear plugin records under). Never throws.
  function readLinear(now: number) {
    const scope = relayScope()?.scope;
    if (!scope) return null;
    const raw = readStored(LINEAR_KEY);
    const kept = readLinearSeen(raw, scope, now);
    const seen = nextLinearSeen(kept, readObservations(scope, now).linear);
    if (seen && seen !== kept) writeStored(LINEAR_KEY, writeLinearSeen(raw, scope, seen));
    return seen;
  }
  /** The EL Hub version whose report the relay refused in this community and identity, or null. */
  function readRefused(scope: string): string | null {
    try {
      const map: unknown = JSON.parse(readStored(REPORT_REFUSED_KEY) ?? "{}");
      const value = map && typeof map === "object" ? (map as Record<string, unknown>)[scope] : null;
      return typeof value === "string" ? value : null;
    } catch { return null; }
  }
  function writeRefused(scope: string, version: string) {
    let map: Record<string, unknown> = {};
    try { const read: unknown = JSON.parse(readStored(REPORT_REFUSED_KEY) ?? "{}"); if (read && typeof read === "object") map = { ...read }; } catch {}
    map[scope] = version;
    writeStored(REPORT_REFUSED_KEY, JSON.stringify(map));
  }
  // The channel list of the session last reported from: while the reporter waits for the person to join the status
  // channel (or for the list to load), a change in the list reports again, so joining takes effect without a restart.
  let watched: RelaySession | undefined;
  let stopWatching: (() => void) | undefined;
  function watchChannels(session: RelaySession) {
    if (watched === session) return;
    unwatchChannels();
    watched = session;
    try { stopWatching = session.channels?.subscribeList?.(() => { if (CHANNEL_WAITS.has(report.status)) scheduleReport(); }); } catch {}
  }
  function unwatchChannels() {
    try { stopWatching?.(); } catch {}
    stopWatching = undefined;
    watched = undefined;
  }
  let mobileRead: MobileReadRecord | null = null;
  async function readMobile(session: RelaySession, viewer: string) {
    const started = Date.now();
    if (!isHex(session.relayAuthor)) {
      mobileRead = { skipped: "no community key", at: started, seenAt: null };
      return null;
    }
    const scope = `${session.relayAuthor}:${viewer}`;
    const raw = readStored(MOBILE_KEY);
    const kept = readMobileSeen(raw, scope, started);
    if (mobileRead?.scope === scope && started - mobileRead.at < MOBILE_READ_GAP_MS) return kept;
    let read: MobileRead;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const events = await Promise.race([
        readConfirmed(session, [{ kinds: [MOBILE_LEASE_KIND], authors: [viewer], limit: MOBILE_READ_LIMIT }]),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timed out")), MOBILE_READ_TIMEOUT_MS); }),
      ]);
      read = { ok: true, ...mobileLeaseSummary(events, viewer, Date.now()) };
    } catch (e) {
      read = { ok: false, error: errText(e) };
    } finally {
      clearTimeout(timer);
    }
    const seenAt = nextMobileSeen(kept, read);
    // Always written: it records this scope's last use, and drops a kept value that was in the future.
    writeStored(MOBILE_KEY, writeMobileSeen(raw, scope, seenAt, Date.now()));
    mobileRead = { ...read, scope, at: started, seenAt };
    return seenAt;
  }
  let reportTimer: ReturnType<typeof setTimeout> | undefined;
  let reporting = false;
  let reportAgain = false;
  let reportStopped = true;
  /** When this EL Hub started reporting (the effect below), for the first report's wait. */
  let startedAt = Date.now();
  async function runReport() {
    if (reportStopped) return;
    if (reporting) { reportAgain = true; return; }
    reporting = true;
    try { await reportOnce(); } catch (e) { setReport("failed", Date.now(), errText(e)); } finally {
      reporting = false;
      if (reportAgain) { reportAgain = false; scheduleReport(); }
    }
  }
  function scheduleReport(delay = REPORT_DEBOUNCE_MS) {
    if (reportStopped) return;
    clearTimeout(reportTimer);
    reportTimer = setTimeout(() => void runReport(), delay);
  }
  ctx.effect(() => {
    reportStopped = false;
    startedAt = Date.now();
    store.onReportChange = () => scheduleReport();
    scheduleReport();
    // A new community or sign-in changes the session; report there too.
    let lastSession = getSession();
    let stopRelay: (() => void) | undefined;
    try {
      stopRelay = service(ctx, "relay")?.subscribe?.(() => {
        const s = getSession();
        if (s !== lastSession) { lastSession = s; scheduleReport(); }
      });
    } catch {}
    const t = setInterval(() => scheduleReport(0), REMINDER_CHECK_MS); // re-send once the 24h mark passes
    // A Linear check finished (linear.ts); the report goes out only when its state changed.
    const readinessChanged = () => scheduleReport();
    try { globalThis.addEventListener?.("el-readiness-changed", readinessChanged); } catch {}
    return () => {
      reportStopped = true;
      store.onReportChange = () => {};
      clearTimeout(reportTimer);
      clearInterval(t);
      try { globalThis.removeEventListener?.("el-readiness-changed", readinessChanged); } catch {}
      try { if (typeof stopRelay === "function") stopRelay(); } catch {}
      unwatchChannels();
    };
  });
  return {
    get report() { return report; },
    get mobileRead() { return mobileRead; },
  };
}
