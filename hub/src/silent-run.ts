// Silent updates (macOS, see silent-constants.ts). Buzz's own update checker is off by default for team
// plugins (manifest updates.defaultEnabled false; a person can turn it back on per plugin), so Buzz rarely offers
// these updates; EL Hub does, through its own notifications. A full run 15 s after EL Hub starts and on Check for
// updates, Update and Update all; every 5 minutes a policy check that runs buzzodz only when the policy or an
// installed revision changed.
import type { PageStore } from "./page-state";
import type { HubRuntime, Signal } from "./runtime";
import type { PinRevisions, SilentCache, SilentRetry } from "./silent-updates";
import type { BuzzEntry, SilentResult, SilentRun, UpdateTrack } from "./types";
import { UPDATER_APPLIED_KEY, parseApplyOutput, readApproveSettled, settledIds, updateOffer } from "./approve";
import { silentBuzz } from "./buzz-entry";
import { createSignal, service, sleep } from "./runtime";
import { localStorageOrUndefined, writeStored } from "./standard/storage";
import { DEFAULT_TRACK, OTHER_COPY_MIN_MS, SILENT_FIRST_MS, SILENT_POLL_MS, isUpdateTrack, trackLabel, writeUpdateTrack } from "./silent-constants";
import { NEEDS_OK_KEY, runSilentUpdate, saveUpdaterVerdicts, silentRetry, silentUnchanged, silentUpdater, updateNotifications, updaterCannotRun, updaterVerdicts } from "./silent-updates";
import { readRevision, readSource, sameRevision } from "./update-state";
import { readAnnouncedVersion } from "./versions";
import { isObject } from "./standard/json";

/** After an applied silent run: what it left, for the next 5-minute check (silentUnchanged) and the copy check. */
interface SilentApplied {
  policySha: string | undefined;
  revisions: PinRevisions;
  result: SilentRun | null;
  retry: SilentRetry;
  copyCheck: { at: number; printed: Record<string, string>; result: SilentRun | null } | null;
}

/** updateOffer's answer: whether Buzz's review can update the plugins, and what to tell the person. */
export type UpdateOffer = ReturnType<typeof updateOffer>;

/** The silent updater's runs and what the page asks of them. */
export interface SilentUpdates {
  /**
   * Whether the first run since EL Hub started has finished and everything a status report reads from it is set
   * (`last` is set two seconds earlier, before the verdicts and the Buzz entry).
   */
  readonly settled: boolean;
  /** The last run (after an unchanged check, the last applied one again), null before one. */
  readonly last: SilentRun | null;
  /** When a run last read the policy (applied or unchanged). */
  readonly checkedAt: number;
  /** True after this EL Hub's first applied run. */
  readonly applied: boolean;
  /** { version, silent } for Team status, from the last run that read the Buzz version. */
  readonly reportBuzz: BuzzEntry | null;
  /** Runs, and check records (update-requests.ts recordedRun), tell these listeners. */
  readonly changed: Signal;
  useLast: () => SilentRun | null;
  /** Ids Buzz's review left as they were under the last run's policy. */
  settledNow: (ids: readonly string[]) => string[];
  /** updateOffer for ids from the last silent run and what this page knows (one place for rows, header, Update all and Set me up). */
  offerFor: (ids: readonly string[], options?: { candidate?: boolean }) => UpdateOffer;
  /** Rows with an Update button: behind (unless Buzz's review already left it as it was under this policy), or an old copy Update can move. */
  updatable: (id: string) => boolean;
  /** Team plugins Buzz lists an update for, as last read. */
  outdatedIds: () => string[];
  /** Starts (or joins) a silent run; resolves with its result. poll: only the 5-minute policy check. */
  update: (trigger: string, options?: { poll?: boolean }) => Promise<SilentResult>;
  /** Switches EL Hub between Stable (main, default) and Bleeding edge (development) and runs the updater now. */
  setTrack: (track: UpdateTrack) => void;
}

export function createSilentUpdates(hub: HubRuntime, store: PageStore): SilentUpdates {
  const { ctx, React, teamIds, teamNames, getInstaller } = hub;
  const { refresh, getState } = store;
  let silentLast: SilentRun | null = null;
  let firstRunSettled = false; // the first run since EL Hub started has finished and left its results (settled)
  let reportBuzz: BuzzEntry | null = null; // { version, silent } for Team status, from the last run that read the Buzz version
  let silentTrigger: string | null = null; // what asked for the next run, for Diagnostics
  let silentForce = false; // the next run applies even when nothing changed
  let silentApplied: SilentApplied | null = null; // { policySha, revisions, result, retry } after the last applied run (result: its silentLast; retry: silentRetry's)
  let silentCheckedAt = 0; // when a run last read the policy (applied or unchanged)
  const silentCache: SilentCache = {}; // see runSilentUpdate: verified hashes, kept while EL Hub runs
  const changed = createSignal();
  const folderInstalls = (ids: readonly string[]) => ids.filter((id) => readSource(getInstaller(), id) === "folder");
  const teamRevisions = () => Object.fromEntries(teamIds.map((id): [string, string | null] => [id, readRevision(getInstaller(), id) ?? null]));
  const settledNow = (ids: readonly string[]) => {
    let settled: Record<string, unknown> = {};
    try { settled = readApproveSettled(globalThis.localStorage); } catch {}
    return settledIds(ids, silentLast?.policySha, settled);
  };
  const offerFor = (ids: readonly string[], { candidate = false } = {}) => updateOffer({ silent: silentLast, ids, names: ids.map((id) => teamNames[id] ?? id), candidate,
    pinned: ids.every((id) => getState().details[id]?.update === "pinned"), folders: folderInstalls(ids), settled: settledNow(ids) });
  const updatable = (id: string) => {
    const state = getState();
    const u = state.statuses[id] === "installed" ? state.details[id]?.update : undefined;
    if (u === "available") return true;
    return u === "pinned" && offerFor([id], { candidate: !!state.details[id]?.latest }).approve;
  };
  const outdatedIds = () => teamIds.filter((id) => getState().details[id]?.update === "available");
  const runSilent = silentUpdater(async () => {
    const trigger = silentTrigger;
    const force = silentForce;
    silentTrigger = null;
    silentForce = false;
    const log: string[] = [];
    const started = Date.now();
    const before = teamRevisions();
    // The previous applied run printed a new revision this Buzz had not loaded; still not loaded at this next poll
    // (at least OTHER_COPY_MIN_MS later): the updater wrote to the main Buzz app's folder, not this copy's.
    const pending = silentApplied?.copyCheck;
    if (pending && silentApplied && started - pending.at >= OTHER_COPY_MIN_MS) {
      const notReached = Object.keys(pending.printed).filter((id) => !sameRevision(before[id], pending.printed[id]));
      // result is that applied run's silentLast, never null.
      silentApplied = { ...silentApplied, copyCheck: null, result: notReached.length && silentApplied.result ? { ...silentApplied.result, notReached } : silentApplied.result };
      if (silentLast === pending.result) silentLast = silentApplied.result;
    }
    const result = await runSilentUpdate({
      host: service(ctx, "host"), policyTag: hub.trackPolicyTag(), cache: silentCache, log: (l) => log.push(String(l).slice(0, 300)),
      unchanged: ({ policySha }) => !force && silentUnchanged({ last: silentApplied, policySha, revisions: teamRevisions() }),
    });
    if (result.outcome === "applied" || result.outcome === "unchanged") silentCheckedAt = Date.now();
    if (result.policySha) hub.updaterPolicySha = result.policySha;
    if (updaterCannotRun(result)) hub.updaterless = true;
    else if (result.outcome === "applied") hub.updaterless = false;
    if (result.outcome !== "unchanged") silentLast = { ...result, at: Date.now(), ms: Date.now() - started, trigger, log };
    // Unchanged: the last applied run's state stands again (a failure in between, e.g. offline, is over).
    else if (silentApplied?.result) silentLast = silentApplied.result;
    if (result.outcome === "applied") {
      writeStored(UPDATER_APPLIED_KEY, "1");
      // Candidates for "another Buzz copy": the updater printed a revision that differs from the one installed
      // before the run (a new pin with the same files prints the same one). Decided at the next run (above).
      await sleep(2000); // Buzz re-reads its plugin list about once a second
      const { revisions: printedAll } = parseApplyOutput(result.output, teamIds);
      const printed = Object.fromEntries(Object.entries(printedAll).filter(([id, rev]) => before[id] && !sameRevision(before[id], rev)));
      const revisions = teamRevisions();
      // A plugin left behind for a reason that can heal keeps the 5-minute check running the updater (silentRetry).
      const retry = silentRetry({ prev: silentApplied?.retry, result, ids: teamIds, revisions, at: started });
      silentApplied = { policySha: result.policySha, revisions, result: silentLast, retry,
        copyCheck: Object.keys(printed).length ? { at: Date.now(), printed, result: silentLast } : null };
      hub.updaterRun = updaterVerdicts(result, teamIds, revisions);
      saveUpdaterVerdicts({ verdicts: hub.updaterRun, ids: teamIds, revisions, policySha: result.policySha, versionOf: readAnnouncedVersion, storage: localStorageOrUndefined() });
    }
    // Saved verdicts for another policy no longer stand; an updater that cannot run leaves the versions to say who is behind.
    if (result.outcome === "applied" || result.policySha || updaterCannotRun(result)) refresh();
    changed.notify();
    const buzz = silentBuzz(result);
    if (buzz && JSON.stringify(buzz) !== JSON.stringify(reportBuzz)) { reportBuzz = buzz; store.onReportChange(); }
    // Only now is everything a report reads from a run in place (the verdicts, then the Buzz entry just above).
    firstRunSettled = true;
    void notifyUpdates(result);
    return result;
  });
  const update = (trigger: string, { poll = false } = {}) => {
    silentTrigger ??= trigger;
    if (!poll) silentForce = true;
    return runSilent({ again: !poll });
  };
  async function notifyUpdates(result: SilentResult) {
    const submit = hub.submit;
    if (typeof submit !== "function") return;
    const local = localStorageOrUndefined();
    let lastNeedsOk: Readonly<Record<string, unknown>> = {};
    // EL Hub's own record (id → time); anything but an object reads as none.
    try { const kept = JSON.parse(local?.getItem(NEEDS_OK_KEY) ?? "{}"); lastNeedsOk = isObject(kept) ? kept : {}; } catch {}
    const now = Date.now();
    const quiet = settledIds(teamIds, result?.policySha, readApproveSettled(local));
    const silentOutdated = () => { refresh(); return outdatedIds(); };
    const { notes, lastNeedsOk: next } = updateNotifications({ result, names: teamNames, outdated: result?.outcome === "failed" || result?.outcome === "applied" ? silentOutdated() : [], lastNeedsOk, now, quiet });
    for (const note of notes) {
      try { await submit({ sourceKey: `${note.kind}:${note.ids.join(",")}:${now}`, target: hub.target, title: "EL Hub", body: note.body }); } catch {}
    }
    try { if (JSON.stringify(next) !== JSON.stringify(lastNeedsOk)) local?.setItem(NEEDS_OK_KEY, JSON.stringify(next)); } catch {}
  }
  ctx.effect(() => {
    const first = setTimeout(() => void update("EL Hub started"), SILENT_FIRST_MS);
    const poll = setInterval(() => void update("5-minute check", { poll: true }), SILENT_POLL_MS);
    return () => { clearTimeout(first); clearInterval(poll); };
  });
  const setTrack = (input: UpdateTrack) => {
    const next: UpdateTrack = isUpdateTrack(input) ? input : DEFAULT_TRACK;
    if (next === hub.track) return;
    hub.track = next;
    writeUpdateTrack(next, localStorageOrUndefined());
    silentApplied = null;
    hub.updaterRun = null;
    hub.updaterPolicySha = null;
    hub.trackChanged.notify();
    refresh();
    changed.notify();
    void update(`role: ${trackLabel(next)}`);
  };
  const getLast = () => silentLast;
  return {
    get last() { return silentLast; },
    get settled() { return firstRunSettled; },
    get checkedAt() { return silentCheckedAt; },
    get applied() { return !!silentApplied; },
    get reportBuzz() { return reportBuzz; },
    changed,
    useLast: () => React.useSyncExternalStore(changed.subscribe, getLast, getLast),
    settledNow,
    offerFor,
    updatable,
    outdatedIds,
    update,
    setTrack,
  };
}
