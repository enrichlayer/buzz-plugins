// Team status reporter: publishes this person's install states to the relay (see "Team status" in index.ts), with
// the UTC day their mobile app last registered for notifications (see "Mobile") and their last Linear check (see "Linear").
import type { BuzzServices } from "./buzz-services";
import type { ReportOutcome } from "./diagnostics";
import type { MobileRead, MobileReadRecord } from "./mobile";
import type { PageStore } from "./page-state";
import type { HubRuntime } from "./runtime";
import type { SilentUpdates } from "./silent-run";
import type { RelaySession } from "./types";
import { publishDue, readLastReport, reportKey, writeLastReport } from "./buzz-entry";
import { REMINDER_CHECK_MS } from "./catalog";
import { errText } from "./diagnostics";
import { LINEAR_KEY, nextLinearSeen, readLinearSeen, writeLinearSeen } from "./linear";
import { MOBILE_KEY, MOBILE_LEASE_KIND, MOBILE_READ_GAP_MS, MOBILE_READ_LIMIT, MOBILE_READ_TIMEOUT_MS, mobileLeaseSummary, nextMobileSeen, readMobileSeen, writeMobileSeen } from "./mobile";
import { buildStatusPayload } from "./payload";
import { confirmSend, readConfirmed } from "./report";
import { readStored, service, writeStored } from "./runtime";
import { REPORT_DEBOUNCE_MS, REPORT_KEY, STATUS_D, STATUS_KIND, isHex } from "./status-report";
import { isFields } from "./types";

/** The reporter's last outcome and mobile read, for Diagnostics. */
export interface StatusReporter {
  readonly report: ReportOutcome;
  /** The last read of this person's push leases (readMobile), null before one. */
  readonly mobileRead: MobileReadRecord | null;
}

export function startStatusReporter(hub: HubRuntime, store: PageStore, silent: SilentUpdates, buzz: BuzzServices): StatusReporter {
  const { ctx, validRows } = hub;
  const { refresh, getState } = store;
  const { getSession, relayScope, readObservations } = buzz;
  let report: ReportOutcome = { status: "waiting" };
  const setReport = (status: string, at?: number, detail?: string) => { report = { status, ...(at ? { at } : {}), ...(detail ? { detail } : {}) }; };

  async function reportOnce() {
    const session = getSession();
    const outbox = session?.outbox;
    const viewer = session?.viewer;
    if (!session || typeof outbox?.send !== "function" || !isHex(viewer)) return setReport("no relay session");
    let supported = false;
    try { supported = outbox.supports?.(STATUS_KIND) === true; } catch {}
    if (!supported) return setReport("unsupported", 0, `outbox does not accept kind ${STATUS_KIND}`);
    const scope = `${isHex(session.relayAuthor) ? session.relayAuthor : "relay"}:${viewer}`;
    const mobileSeen = await readMobile(session, viewer);
    const now = Date.now();
    refresh();
    const linearSeen = readLinear(now);
    const state = getState();
    const payload = buildStatusPayload(state.statuses, validRows.map((r) => r.id), now, state.details, state.retired, silent.reportBuzz, mobileSeen ? { seenAt: mobileSeen } : null,
      linearSeen ? { state: linearSeen.state, checkedAt: Math.floor(linearSeen.checkedAt / 1000) } : null);
    const key = reportKey(payload);
    const raw = readStored(REPORT_KEY);
    const last = readLastReport(raw, scope);
    if (!publishDue(last, key, now)) return setReport("up to date", last?.at);
    const input = { kind: STATUS_KIND, content: JSON.stringify(payload), tags: [["d", STATUS_D]] };
    try {
      await confirmSend(outbox, input);
    } catch (error) {
      // As coding/plugin.js does: a send whose confirmation was lost may still have landed. Look it up once.
      let landed = false;
      // confirmSend rejects with the sent event's id attached (eventId).
      const eventId = isFields(error) ? error.eventId : undefined;
      if (isHex(eventId)) {
        try {
          const found = await readConfirmed(session, [{ ids: [eventId], kinds: [STATUS_KIND], authors: [viewer], limit: 1 }]);
          landed = (found ?? []).some((e) => e?.id === eventId && e.pubkey === viewer && e.content === input.content);
        } catch {}
      }
      if (!landed) return setReport("failed", now, errText(error));
    }
    writeStored(REPORT_KEY, () => writeLastReport(raw, scope, key, now));
    setReport("sent", now);
  }
  // Mobile (see "Mobile"): reads this person's own push leases at most every MOBILE_READ_GAP_MS and returns
  // the kept time (unix seconds) or null. mobileRead is the last read, for Diagnostics. Never throws.
  // Kept per community key and identity only: without a community key nothing is read or kept, so two
  // communities can never share a value.
  // Linear (see "Linear"): the later of the kept result and this window's readiness observation, kept per relay
  // scope (`origin:viewer`, the one the Linear plugin records under). Never throws.
  function readLinear(now: number) {
    const scope = relayScope()?.scope;
    if (!scope) return null;
    const raw = readStored(LINEAR_KEY);
    const kept = readLinearSeen(raw, scope, now);
    const seen = nextLinearSeen(kept, readObservations(scope, now).linear);
    if (seen && seen !== kept) writeStored(LINEAR_KEY, () => writeLinearSeen(raw, scope, seen));
    return seen;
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
    writeStored(MOBILE_KEY, () => writeMobileSeen(raw, scope, seenAt, Date.now()));
    mobileRead = { ...read, scope, at: started, seenAt };
    return seenAt;
  }
  let reportTimer: ReturnType<typeof setTimeout> | undefined;
  let reporting = false;
  let reportAgain = false;
  let reportStopped = true;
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
    // A Linear check finished (see "Linear"); the report goes out only when its state changed.
    const readinessChanged = () => scheduleReport();
    try { globalThis.addEventListener?.("el-readiness-changed", readinessChanged); } catch {}
    return () => {
      reportStopped = true;
      store.onReportChange = () => {};
      clearTimeout(reportTimer);
      clearInterval(t);
      try { globalThis.removeEventListener?.("el-readiness-changed", readinessChanged); } catch {}
      try { if (typeof stopRelay === "function") stopRelay(); } catch {}
    };
  });
  return {
    get report() { return report; },
    get mobileRead() { return mobileRead; },
  };
}
