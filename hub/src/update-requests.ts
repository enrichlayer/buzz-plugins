// Updates: one routine behind Update and Update all (requestUpdates), Check for updates, and the run record the
// toolbar reads. The silent updater goes first; Buzz's update queue and then Buzz's review at the team's pin follow.
import type { PageStore } from "./page-state";
import type { HubRuntime } from "./runtime";
import type { SilentUpdates } from "./silent-run";
import type { UpdateChecker, UpdateQueue, UpdateSnapshot } from "./standard/host";
import type { CheckRecord } from "./silent-updates";
import type { CandidateToken } from "./status";
import type { SnapshotSummary, UpdateAttempt } from "./types";
import { APPROVE_SELF, approveInBuzz, fetchTeamPolicy, parseApplyOutput } from "./approve";
import { SELF_ID, UPDATE_FAILED, UPDATE_OPENED, UPDATE_SETTLE_MS, UPDATE_THROTTLE_MS } from "./catalog";
import { errText } from "./diagnostics";
import { isBehind } from "./page-state";
import { createSignal, service, sleep } from "./runtime";
import { localStorageOrUndefined, readStored, writeStored } from "./standard/storage";
import { CHECK_RESULT_KEY, checkRecordResult, silentThenSettled } from "./silent-updates";
import { candidateTokens, queueOutcome, secondsText } from "./status";
import { REVISION_CHARS, readRevision, readUpdateSnapshot } from "./update-state";
import { readAnnouncedVersion } from "./versions";

/** This EL Hub's version, from the version block the build puts first in plugin.js (scripts/build-plugins.mjs bannerFor). */
declare const VERSION: string;

/** Update and Update all (requestUpdates): the plugins being updated, the scope ("all" or a plugin id) and the notes. */
export interface UpdateState {
  busyIds: string[];
  scope: string | null;
  notes: Record<string, string>;
}

/** How Buzz's update review ended (waitForQueue): queueOutcome's end, "gone" or "not followed". */
type QueueEnd = NonNullable<ReturnType<typeof queueOutcome>> | "gone" | "not followed";

/** The note under the row (or the toolbar) for each end of Buzz's review but a failure. */
const QUEUE_NOTES: Readonly<Partial<Record<QueueEnd, string>>> = {
  completed: "",
  gone: "",
  "not followed": UPDATE_OPENED,
  cancelled: "Update cancelled in Buzz.",
};

/** The two queueUpdates tries of runUpdateRequest, and the attempt fields each one records. */
const QUEUE_TRIES = [
  { candidates: "candidates", text: "try1" },
  { candidates: "candidates2", text: "try2" },
] as const;

/** Update and Update all, Check for updates, and what they show while they run. */
export interface UpdateRequests {
  readonly state: UpdateState;
  useUpdates: () => UpdateState;
  setUpdateNote: (scope: string, text: string) => void;
  /** "Checking…" for the Check for updates button. */
  useChecking: () => boolean;
  /** Diagnostics: the last attempt (updateRequestLines); never holds tokens. */
  readonly lastRequest: UpdateAttempt | null;
  /** The last recorded run (recordedRun), this or another EL Hub version's; checkResultText checks at and version. */
  readCheckRecord: () => CheckRecord | null;
  requestUpdates: (ids: readonly string[], scope: string) => Promise<{ note: string; result: string; waits: boolean } | null>;
  checkForUpdates: () => Promise<void>;
  /** Set me up's Stop: cancels Buzz's review while it is open. */
  cancelReview: () => void;
}

export function createUpdateRequests(hub: HubRuntime, store: PageStore, silent: SilentUpdates): UpdateRequests {
  const { ctx, React, validRows, teamNames, getInstaller } = hub;
  const { refresh, getState } = store;
  const readCheckRecord = (): CheckRecord | null => {
    // localStorage: EL Hub's own record (writeCheckRecord, this or another version); checkResultText checks at and version.
    try { return JSON.parse(readStored(CHECK_RESULT_KEY) ?? "null") as CheckRecord | null; } catch { return null; }
  };
  const writeCheckRecord = (record: Readonly<{ at: number; version: string; endedAt?: number; result?: object | null }>) => {
    writeStored(CHECK_RESULT_KEY, JSON.stringify(record));
    silent.changed.notify();
  };
  // Ask Buzz's own checker to look again when its result is stale and nobody checked for 12h, so the
  // report can say "current". Buzz fetches; Hub itself makes no request. Waits at most 60s.
  let updateCheck: Promise<unknown> | undefined;
  // "Checking…" for the Check for updates button; same store pattern as the install states.
  let checking = false;
  const checkingChanged = createSignal();
  const getChecking = () => checking;
  const setChecking = (value: boolean) => { checking = value; checkingChanged.notify(); };
  /** Asks Buzz's checker to look now; re-reads the snapshot after (which re-sends the report if it changed). */
  function runUpdateCheck() {
    if (updateCheck) return updateCheck;
    const installer = getInstaller();
    if (typeof installer?.updates?.refresh !== "function") return undefined;
    setChecking(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    updateCheck = Promise.race([
      Promise.resolve().then(() => { noteRefreshCall(Date.now()); return installer.updates?.refresh?.(); }),
      new Promise((resolve) => { timer = setTimeout(resolve, 60000); }),
    ]).catch(() => {}).finally(() => { clearTimeout(timer); updateCheck = undefined; setChecking(false); refresh(); });
    return updateCheck;
  }
  // Buzz runs at most one real check per 60s for plugin callers (any plugin's call starts the 60s) and
  // otherwise returns the old snapshot. refreshAnchor mirrors that for Hub's own calls only.
  let refreshAnchor = 0;
  function noteRefreshCall(now: number) { if (now - refreshAnchor >= UPDATE_THROTTLE_MS) refreshAnchor = now; }

  // updateState: { busyIds, scope ("all" or a plugin id) while running, notes: { [scope]: text } }.
  let updateState: UpdateState = { busyIds: [], scope: null, notes: {} };
  let lastUpdateRequest: UpdateAttempt | null = null; // Diagnostics: the last attempt (updateRequestLines); never holds tokens
  const updatesChanged = createSignal();
  const getUpdateState = () => updateState;
  const setUpdateState = (patch: Partial<UpdateState>) => {
    updateState = { ...updateState, ...patch };
    updatesChanged.notify();
  };
  const setUpdateNote = (scope: string, text: string) => setUpdateState({ notes: { ...updateState.notes, [scope]: text } });
  const snapshotSummary = (s: UpdateSnapshot | null | undefined): SnapshotSummary | null => (s ? { status: s.status, checkedAt: s.checkedAt ?? null } : null);

  /** Waits (max UPDATE_SETTLE_MS) while the snapshot says "checking"; resolves with the ms waited. */
  function settleCheck(updates: UpdateChecker | null | undefined) {
    const started = Date.now();
    return new Promise<number>((resolve) => {
      let off = () => {};
      let finished = false;
      // The timers start first: a subscription that calls check at once must still find them to clear.
      const timer = setTimeout(() => done(), UPDATE_SETTLE_MS);
      const poll = setInterval(() => check(), 1000); // in case a subscription never fires
      const done = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer); clearInterval(poll); try { off(); } catch {}
        resolve(Date.now() - started);
      };
      const check = () => { if (readUpdateSnapshot(getInstaller())?.status !== "checking") done(); };
      try { const stop = updates?.subscribe?.(check); if (typeof stop === "function") { if (finished) stop(); else off = stop; } } catch {}
      check();
    });
  }

  /** Calls queueUpdates once with every token found; { queue?, text } for Diagnostics. Never throws. */
  function tryQueue(updates: UpdateChecker | null | undefined, found: readonly CandidateToken[]): { queue?: UpdateQueue; text: string } {
    const tokens = found.filter((f): f is Required<CandidateToken> => !!f.token).map((f) => f.token);
    if (typeof updates?.queueUpdates !== "function") return { text: "not called (this Buzz has no queueUpdates)" };
    if (!tokens.length) return { text: "not called (no candidate tokens in the snapshot)" };
    try {
      const queue = updates.queueUpdates(tokens);
      return queue ? { queue, text: `queue opened (${tokens.length} token${tokens.length === 1 ? "" : "s"}, status ${queue.status ?? "?"})` }
        : { text: `refused (returned ${queue === null ? "null" : "undefined"} for ${tokens.length} token${tokens.length === 1 ? "" : "s"})` };
    } catch (e) {
      return { text: `error (${errText(e)})` };
    }
  }

  /** Follows Buzz's update review to its end; resolves with queueOutcome, "gone" or "not followed". */
  function waitForQueue(updates: UpdateChecker | null | undefined, queue: UpdateQueue) {
    if (typeof updates?.getQueue !== "function") return Promise.resolve<QueueEnd>("not followed");
    return new Promise<QueueEnd>((resolve) => {
      let stop = () => {};
      let finished = false;
      const check = () => {
        if (finished) return;
        let q: UpdateQueue | null | undefined;
        try { q = updates.getQueue?.(queue.id); } catch {}
        const outcome = q ? queueOutcome(q) : "gone";
        if (outcome) { finished = true; try { stop(); } catch {} resolve(outcome); }
      };
      try { const off = updates.subscribeQueue?.(queue.id, check); if (typeof off === "function") stop = off; } catch {}
      if (typeof updates.subscribeQueue !== "function") {
        const t = setInterval(check, 1000);
        stop = () => clearInterval(t);
      }
      check();
    });
  }

  /** Note under the row (or the toolbar) once Buzz's review is over. */
  let activeQueue: { updates: UpdateChecker | null | undefined; id: string } | undefined; // { updates, id } while Buzz's review is open, so Set me up's Stop can cancel it
  async function followQueue(updates: UpdateChecker | null | undefined, queue: UpdateQueue, scope: string, attempt: UpdateAttempt) {
    setUpdateNote(scope, UPDATE_OPENED);
    activeQueue = { updates, id: queue.id };
    const outcome = await waitForQueue(updates, queue).finally(() => { activeQueue = undefined; });
    attempt.result = `queue ${outcome}`;
    return QUEUE_NOTES[outcome] ?? `Buzz could not finish the update (${outcome}). Choose Update to try again.`;
  }

  /**
   * The one update routine behind Update and Update all. ids: catalog ids; scope: "all" or the row id.
   * 1. Fresh snapshot and tokens now; wait out a running check. 2. queueUpdates once with all tokens.
   * 3. If refused: refresh (wait out Buzz's 60s throttle if the snapshot did not advance), fresh tokens,
   * queueUpdates once more. 4. Still behind: Buzz's review at the freshly verified pin (approveInBuzz)
   * where updateOffer allows it, else say why. Records each step for Diagnostics. Never throws.
   */
  async function requestUpdates(ids: readonly string[], scope: string) {
    if (updateState.busyIds.length || !ids.length) return null;
    const attempt: UpdateAttempt = { at: Date.now(), ids: [...ids] };
    lastUpdateRequest = attempt;
    setUpdateState({ busyIds: [...ids], scope, notes: { ...updateState.notes, [scope]: "" } });
    let note = "";
    try {
      note = (await updatedSilently(ids, scope === "all" ? "Update all" : `Update ${ids[0]}`, attempt)) ? "" : await runUpdateRequest(ids, scope, attempt);
    } catch (e) {
      attempt.result = `error (${errText(e)})`;
      note = UPDATE_FAILED;
    }
    setUpdateState({ busyIds: [], scope: null, notes: { ...updateState.notes, [scope]: note } });
    refresh();
    return { note, result: attempt.result ?? "", waits: attempt.waits === true };
  }

  /** The silent path first (see silentThenSettled); true when Buzz's review is not needed. */
  async function updatedSilently(ids: readonly string[], trigger: string, attempt: UpdateAttempt) {
    const r = await silentThenSettled({
      run: () => recordedRun(trigger),
      outdated: () => { refresh(); return ids.filter((id) => isBehind(getState().details[id])); },
      sleep,
    });
    attempt.silent = r.text;
    if (r.done) attempt.result = "updated silently";
    return r.done;
  }

  /** Check for updates: runs the silent updater now (Buzz's own checker stays off for team plugins). */
  async function checkForUpdates() {
    if (checking) return;
    setChecking(true);
    try { await recordedRun("Check for updates"); } finally { setChecking(false); }
  }

  /**
   * A run a person asked for (Check for updates, Update, Update all): its result goes to CHECK_RESULT_KEY for the
   * toolbar (checkResultText). Recorded at the start too, so the EL Hub Buzz loads in place of this one when the
   * run replaces it knows the run did.
   */
  async function recordedRun(trigger: string) {
    const record = { at: Date.now(), version: VERSION };
    writeCheckRecord(record);
    const result = await silent.update(trigger);
    writeCheckRecord({ ...record, endedAt: Date.now(), result: checkRecordResult(result) });
    return result;
  }

  async function runUpdateRequest(ids: readonly string[], scope: string, attempt: UpdateAttempt) {
    const installer = getInstaller();
    const updates = installer?.updates;
    /** When Buzz's checker last finished a check, 0 when its snapshot does not say. */
    const checkedAt = () => Number(readUpdateSnapshot(installer)?.checkedAt) || 0;
    /** One queueUpdates try with the tokens of this snapshot (QUEUE_TRIES[index] names its attempt fields). */
    const queueTry = (index: 0 | 1, snap: UpdateSnapshot | null | undefined) => {
      const fields = QUEUE_TRIES[index];
      const found = candidateTokens(snap, ids);
      attempt[fields.candidates] = found.map(({ id, token }) => ({ id, token: !!token }));
      const tried = tryQueue(updates, found);
      attempt[fields.text] = tried.text;
      return { found, tried };
    };
    let snap = readUpdateSnapshot(installer);
    attempt.before = snapshotSummary(snap);
    if (snap?.status === "checking") { attempt.waited = await settleCheck(updates); snap = readUpdateSnapshot(installer); }
    let { found, tried } = queueTry(0, snap);
    if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);

    // Buzz's checker is off for team plugins by default, so usually there is no Buzz candidate: skip the refresh
    // and let updateOffer decide whether Buzz's review at the team's pin is the way.
    if (!found.some((f) => f.token)) {
      attempt.refresh = "not tried (no Buzz candidate: Buzz's update checks are off for team plugins)";
    } else {
      if (typeof updates?.refresh === "function") {
        const before = checkedAt();
        const calledAt = Date.now();
        await runUpdateCheck();
        if (checkedAt() > before) attempt.refresh = "ran a real check";
        else {
          // Throttled (or the check did not finish): wait until 60s after the call that started the
          // throttle. Another plugin may have started it, so at most 60s after this call.
          const anchor = refreshAnchor < calledAt ? refreshAnchor : calledAt;
          const wait = Math.max(0, anchor + UPDATE_THROTTLE_MS - Date.now()) + 500;
          await sleep(wait);
          await runUpdateCheck();
          const advanced = checkedAt() > before;
          attempt.refresh = `first refresh did not advance checkedAt; waited ${secondsText(wait)}, refreshed again: ${advanced ? "ran a real check" : "still no new check"}`;
        }
      } else {
        attempt.refresh = "not available (this Buzz has no updates.refresh)";
      }
      snap = readUpdateSnapshot(installer);
      if (snap?.status === "checking") { await settleCheck(updates); snap = readUpdateSnapshot(installer); }
      attempt.at2 = Date.now();
      attempt.before2 = snapshotSummary(snap);
      ({ found, tried } = queueTry(1, snap));
      if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);
    }

    // Still refused: Buzz's own review at the team's pin where only an approval is missing (updateOffer);
    // otherwise say why there is nothing to approve.
    // Decided per plugin (Update all may mix states): every plugin that can go through Buzz's review goes;
    // each other one is reported by name with its own sentence.
    const one = scope !== "all" && ids.length === 1;
    const nameOf = (id: string) => teamNames[id] ?? validRows.find((r) => r.id === id)?.name ?? id;
    const offers = ids.map((id) => ({ id, offer: silent.offerFor([id], { candidate: found.some((f) => f.id === id && f.token) }) }));
    const toReview = offers.filter((o) => o.offer.approve).map((o) => o.id);
    const rest = offers.filter((o) => !o.offer.approve);
    const restText = rest.map((o) => (ids.length === 1 ? o.offer.text : `${nameOf(o.id)}: ${o.offer.text}`)).join(" ");
    const silentLast = silent.last;
    if (!toReview.length) {
      attempt.fallback = `no review opened (${silentLast ? `silent run ${silentLast.outcome}${silentLast.reason ? `, ${silentLast.reason}` : ""}` : "no silent run"})`;
      attempt.waits = rest.every((o) => o.offer.waits);
      return restText;
    }
    // Buzz's own review at the team's current pin, fetched and verified now (never the local copy).
    const log: string[] = [];
    const policy = await fetchTeamPolicy({ host: service(ctx, "host"), policyTag: hub.trackPolicyTag() });
    // Held by the updater under the policy Buzz has now: Settings' Review update also works for them.
    const run = silent.last?.outcome === "applied" && silent.last.policyInstalled !== false ? parseApplyOutput(silent.last.output, toReview) : null;
    const held = run && policy.ok && silent.last?.policySha === policy.sha ? run.needsOk : [];
    const approved = await approveInBuzz({
      installer, policy, ids: toReview, names: Object.fromEntries(toReview.map((id): [string, string] => [id, nameOf(id)])),
      opened: (id, name) => setUpdateNote(scope, id === SELF_ID ? APPROVE_SELF : `Buzz opened its review for ${name}. Approve it there.`),
      revision: (id) => readRevision(getInstaller(), id), version: (id) => readAnnouncedVersion(id),
      sleep, log: (l) => log.push(l), updaterApplied: silent.applied, held, storage: localStorageOrUndefined(),
    });
    attempt.fallback = `Buzz review (requestInstall): policy ${policy.ok ? `verified ${policy.sha.slice(0, REVISION_CHARS)}` : `not used (${policy.reason})`}${log.length ? `; ${log.join("; ")}` : ""}${rest.length ? `; not sent: ${rest.map((o) => o.id).join(", ")}` : ""}`;
    attempt.result = approved.result;
    if (one && approved.moved.length) attempt.moved = approved.moved;
    return [approved.note, restText].filter(Boolean).join(" ");
  }

  return {
    get state() { return updateState; },
    useUpdates: () => React.useSyncExternalStore(updatesChanged.subscribe, getUpdateState, getUpdateState),
    setUpdateNote,
    useChecking: () => React.useSyncExternalStore(checkingChanged.subscribe, getChecking, getChecking),
    get lastRequest() { return lastUpdateRequest; },
    readCheckRecord,
    requestUpdates,
    checkForUpdates,
    cancelReview: () => { if (activeQueue) { try { activeQueue.updates?.cancelQueue?.(activeQueue.id); } catch {} } },
  };
}
