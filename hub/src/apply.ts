import type { Context, OpenTarget, Page } from "@buzz/author";
import type { ChangeEvent, ComponentType, FunctionComponent, ReactNode } from "react";
import type { ReadinessTarget } from "./readiness";
import type { ReadFilter, RelayFilter } from "./report";
import type { DirectoryChannel, DirectoryRow } from "./channels";
import type { DecoratedRow, LoadedTeam } from "./team-status";
import type { ReportOutcome } from "./diagnostics";
import type { HubNotification, PluginTarget, UpdateChecker, UpdateQueue, UpdateSnapshot } from "./host-types";
import type { CandidateToken } from "./status";
import type { MobileRead, MobileReadRecord } from "./mobile";
import type { RelaySnapshot } from "@buzz/author";
import type { BuzzEntry, CatalogRow, RelayEvent, SetupStep, ValidRow, CheckerSummary, Details, Fields, InstallStatus, PluginDetail, RelaySession, KeptVerdict, SilentResult, SilentRun, SnapshotSummary, Statuses, UpdateAttempt } from "./types";
import type { CheckRecord, PinRevisions, SilentCache, SilentRetry, UpdaterVerdicts } from "./silent-updates";
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import { APPROVE_SELF, UPDATER_APPLIED_KEY, approveInBuzz, fetchTeamPolicy, isMac, parseApplyOutput, readApproveSettled, settledIds, settledText, updateOffer } from "./approve";
import { publishDue, readLastReport, reportKey, silentBuzz, writeLastReport } from "./buzz-entry";
import { runningBuzzVersion, unsupportedBuzzText } from "./buzz-versions";
import { CATALOG, CHANNELS_PAGE_ID, DOCK_ICON, INSTALL_HINT, PAGE_ID, PLUGIN_ID, REMINDER_CHECK_MS, REMINDER_KEY, RETIRED, SELF_ID, UPDATE_FAILED, UPDATE_OPENED, UPDATE_SETTLE_MS, UPDATE_THROTTLE_MS } from "./catalog";
import { directoryRows, joinedChannelIds } from "./channels";
import { collectDiagnostics, errText } from "./diagnostics";
import { ageText } from "./format";
import { LINEAR_COLUMN_NOTE, LINEAR_KEY, linearCell, nextLinearSeen, readLinearSeen, writeLinearSeen } from "./linear";
import { MOBILE_COLUMN_NOTE, MOBILE_KEY, MOBILE_LEASE_KIND, MOBILE_READ_GAP_MS, MOBILE_READ_LIMIT, MOBILE_READ_TIMEOUT_MS, mobileLeaseSummary, nextMobileSeen, readMobileSeen, writeMobileSeen } from "./mobile";
import { buildStatusPayload } from "./payload";
import { AGENT_PROFILE_KIND, CHANNEL_MEMBERS_KIND, MANAGED_AGENT_KIND, NOT_PEOPLE_D, PROFILE_KIND, hasOwnerAttestation } from "./people";
import { READINESS_KEY, communityHost, parseObservation, readinessChecks, readinessSummary, setupReportText } from "./readiness";
import { confirmSend, loadTeam, publishNotPeople, readConfirmed, registerHubAgentTools } from "./report";
import { OTHER_COPY_MIN_MS, SILENT_FIRST_MS, SILENT_POLL_MS } from "./silent-constants";
import { CHECK_RESULT_KEY, NEEDS_OK_KEY, checkRecordResult, checkResultText, lastCheckText, readSavedVerdict, runSilentUpdate, saveUpdaterVerdicts, silentRetry, silentThenSettled, silentUnchanged, silentUpdateLines, silentUpdater, updateNotifications, updateStepOutcome, updaterCannotRun, updaterVerdictOf, updaterVerdicts } from "./silent-updates";
import { candidateTokens, countStatuses, installedRetired, optionalRows, progressText, queueOutcome, readStatus, reminderDue, reminderText, removeSteps, requiredRows, rowChip, secondsText, setupQueue, stepLabel, summary, updateRequestLines } from "./status";
import { ARCHIVED_KIND, REPORT_DEBOUNCE_MS, REPORT_KEY, ROSTER_KIND, STATUS_D, STATUS_KIND, isHex } from "./status-report";
import { publishTeamDefaults } from "./team-defaults";
import { applyStatusEvents, hideAgentsChange, lastUpdateCell, mergeTeamRows, notPeopleChange, teamStatusModel } from "./team-status";
import { REVISION_CHARS, classifyInstallSource, readRevision, readSource, readSourceInfo, readUpdateSnapshot, sameRevision } from "./update-state";
import { validateCatalog } from "./validation";
import { isFields } from "./types";
import { ANNOUNCEMENT_POLL_MS, VERSION_KEY_PREFIX, bakedVersionOf, hubVersionListeners, pluginUpdateState, readAnnouncedVersion, trackVersionSince, versionLabel } from "./versions";

// ---- Plugin ----

/** Writes this plugin's version announcement; defined by the version block the build puts first (scripts/plugin-build-config.mjs). */
declare function announceVersion(): void;

/** The services EL Hub reads through service(). */
type ServiceName = "pluginInstaller" | "ui" | "relay" | "host" | "navigation" | "notifications" | "agents";

/** What the page shows for every catalog plugin, read from Buzz (readAll). */
interface PageState {
  statuses: Statuses;
  details: Details;
  sourceDetails: boolean;
  retiredStatuses: Statuses;
  retired: string[];
  checker: CheckerSummary | null;
}

/** Update and Update all (requestUpdates): the plugins being updated, the scope ("all" or a plugin id) and the notes. */
interface UpdateState {
  busyIds: string[];
  scope: string | null;
  notes: Record<string, string>;
}

/** One Team status row's props (TeamRow). */
interface TeamRowProps {
  row: DecoratedRow;
  session: RelaySession | undefined;
  minute: number;
  expanded: boolean;
  onToggle: (pubkey: string) => void;
}

/** Team status's view: the loaded team (or why it failed), and whether a load is running. */
type TeamView = Partial<Omit<LoadedTeam, "error">> & { loading: boolean; error?: string; refreshError?: string };

/** A Buzz destination EL Hub opens (openTarget adds version: 1): Buzz's targets and its plugin target. */
type HubOpenTarget = WithoutVersion<OpenTarget | PluginTarget> | (WithoutVersion<Extract<OpenTarget, { kind: "settings" }>> & { pluginId?: string });
/** Each member of a union of targets without its version. */
type WithoutVersion<T> = T extends unknown ? Omit<T, "version"> : never;

/** The channel reads Browse channels uses: Buzz's session.channels, with the directory reads of newer hosts. */
interface ChannelQueries {
  list?(): ChannelList;
  subscribeList?(listener: () => void): () => void;
  browseDirectory?(): readonly DirectoryChannel[];
  openDirectory?(): readonly DirectoryChannel[];
  subscribeDirectory?(listener: () => void): () => void;
  readDirectory?(options: { signal: AbortSignal }): Promise<Readonly<{ partial?: boolean }> | undefined>;
  directoryComplete?(): boolean;
  readMemberCounts?(ids: readonly string[], options: { signal: AbortSignal }): Promise<Readonly<{ counts?: Iterable<readonly [string, unknown]> }> | undefined>;
  ensureList?(): void;
  refreshList?(): void;
}

/** The viewer's own channel list, as Browse channels reads it. */
type ChannelList = Readonly<{ status?: string; channels: readonly (DirectoryChannel | null | undefined)[] }>;

/** A short line under a form: a status or an alert. */
interface Notice {
  kind: "status" | "alert";
  text: string;
}

/** Set me up's run: its status, steps, the current step and its message. */
interface SetupRun {
  status: "idle" | "running" | "remove" | "done" | "stopped" | "failed";
  steps: SetupStep[];
  index: number;
  message: string;
}

/** How one Set me up step ended (runStep, updateStepOutcome). */
type StepOutcome = "done" | "cancelled" | Readonly<{ cancelled?: string; waiting?: string; stopped?: string; failed?: string }>;

/** After an applied silent run: what it left, for the next 5-minute check (silentUnchanged) and the copy check. */
interface SilentApplied {
  policySha: string | undefined;
  revisions: PinRevisions;
  result: SilentRun | null;
  retry: SilentRetry;
  copyCheck: { at: number; printed: Record<string, string>; result: SilentRun | null } | null;
}

/** Optional or core service without listing it in inject, so a host lacking it cannot block activation. */
function service<K extends ServiceName>(ctx: Context, name: K): Context[K] | undefined {
  try {
    // Buzz's service registry is untyped (reflect.get returns any): each service has the SDK's type, or host-types.ts's.
    const s = ctx.reflect?.get?.(name) as Context[K] | undefined;
    if (s) return s;
  } catch {}
  try { return ctx[name] ?? undefined; } catch { return undefined; }
}

export const inject = ["react", "pages", "host"];

export function apply(ctx: Context) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  publishTeamDefaults();
  const React = ctx.react;
  const h = React.createElement;
  const rows = validateCatalog(CATALOG);
  const validRows = rows.filter((r) => r.ok);
  const teamRows = requiredRows(rows);
  const extraRows = optionalRows(rows);
  const getInstaller = () => service(ctx, "pluginInstaller");
  const target: PluginTarget = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };

  // Store: installation status and update verdict per catalog id; listeners notified on change.
  // verdicts keeps each plugin's last "current" verdict ({ revision, update, at }) for this run only.
  const verdicts = new Map<string, KeptVerdict>();
  // updaterVerdicts of the last applied updater run of this EL Hub (set in runSilent below), null before one; until
  // then a saved verdict (readSavedVerdict) stands, for the policy the last run read (updaterPolicySha) if any.
  let updaterRun: UpdaterVerdicts | null = null;
  let updaterPolicySha: string | null = null;
  // This Buzz cannot run the updater (off macOS until a run says so; unsupported per the last run): pluginUpdateState.
  let updaterless = !isMac();
  const updaterVerdictFor = (id: string, revision: string | undefined) => (updaterRun
    ? updaterVerdictOf(updaterRun, id, revision)
    : readSavedVerdict(id, { version: readAnnouncedVersion(id), policySha: updaterPolicySha }));
  const readAll = (): PageState => {
    const installer = getInstaller();
    const snapshot = readUpdateSnapshot(installer);
    const now = Date.now();
    const statuses: Statuses = {};
    const details: Details = {};
    let sourceDetails = false;
    for (const r of validRows) {
      // EL Hub is running, so it is installed whatever the installer says; its update state is still Buzz's.
      const status = r.id === SELF_ID ? "installed" : readStatus(installer, r.id);
      statuses[r.id] = status;
      const source = readSourceInfo(installer, r.id);
      if (source.details) sourceDetails = true;
      const revision = readRevision(installer, r.id);
      const d = pluginUpdateState({
        id: r.id, status, source: source.kind, origin: classifyInstallSource(source.details), revision,
        snapshot, previous: verdicts.get(r.id), now,
        version: readAnnouncedVersion(r.id), latestVersion: bakedVersionOf(r.id), updater: updaterVerdictFor(r.id, revision), updaterless,
      });
      const seen = status === "installed" ? trackVersionSince(r.id, d.version ?? readAnnouncedVersion(r.id), now) : null;
      details[r.id] = seen ? { ...d, seen } : d;
      if (d.update === "current" && d.revision) verdicts.set(r.id, { revision: d.revision, update: "current", at: d.checkedAt });
      else if (d.update === "available" || d.update === "pinned" || status !== "installed") verdicts.delete(r.id);
    }
    const retiredStatuses: Statuses = {};
    for (const r of RETIRED) retiredStatuses[r.id] = readStatus(installer, r.id);
    return { statuses, details, sourceDetails, retiredStatuses, retired: installedRetired(retiredStatuses), checker: snapshot ? { status: snapshot.status, checkedAt: snapshot.checkedAt ?? null } : null };
  };
  const stateKey = (s: PageState) => JSON.stringify([validRows.map((r) => [s.statuses[r.id], s.details[r.id]]), s.retiredStatuses, s.checker]);
  let state = readAll();
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
  const getState = () => state;
  // The installed count, header, badge and reminders cover required plugins only.
  const counts = () => countStatuses(teamRows, state.statuses, state.details, state.retired);
  let onChange = () => {};
  const refresh = () => {
    const next = readAll();
    if (stateKey(next) === stateKey(state)) return;
    state = next;
    for (const fn of [...listeners]) { try { fn(); } catch {} }
    onChange();
    onReportChange();
    onStatusesChanged();
  };
  let onReportChange = () => {};
  let onStatusesChanged = () => {};
  const useStore = () => React.useSyncExternalStore(subscribe, getState, getState);

  // Live status: subscribe first, then read (the documented order).
  ctx.effect(() => {
    const installer = getInstaller();
    const stops: (() => void)[] = [];
    if (typeof installer?.subscribeInstallationStatus === "function") {
      for (const r of [...validRows, ...RETIRED]) {
        try { stops.push(installer.subscribeInstallationStatus(r.id, () => refresh())); } catch {}
      }
    }
    if (typeof installer?.updates?.subscribe === "function") {
      try { stops.push(installer.updates.subscribe(() => refresh())); } catch {}
    }
    // Versions: a newer EL Hub seen in a report, and plugins that activate after EL Hub and announce late.
    hubVersionListeners.add(refresh);
    stops.push(() => hubVersionListeners.delete(refresh));
    for (const delay of [2000, 10000]) { const t = setTimeout(refresh, delay); stops.push(() => clearTimeout(t)); }
    // A plugin updated after EL Hub rendered announces its new version: another window's write fires `storage`;
    // one in this window (plugins share it) does not, so re-read every ANNOUNCEMENT_POLL_MS while the page is visible.
    const announced = (e: StorageEvent) => { if (e?.key == null || String(e.key).startsWith(VERSION_KEY_PREFIX)) refresh(); };
    try { globalThis.addEventListener?.("storage", announced); stops.push(() => globalThis.removeEventListener?.("storage", announced)); } catch {}
    const poll = setInterval(() => { if (globalThis.document?.visibilityState !== "hidden") refresh(); }, ANNOUNCEMENT_POLL_MS);
    stops.push(() => clearInterval(poll));
    refresh();
    return () => { for (const stop of stops) { try { stop(); } catch {} } listeners.clear(); };
  });

  // Silent updates (macOS, see "Silent updates" above). Buzz's own update checker is off by default for team
  // plugins (manifest updates.defaultEnabled false; a person can turn it back on per plugin), so Buzz rarely offers these updates; EL Hub does, through its
  // own notifications. A full run 15 s after EL Hub starts and on Check for updates, Update and Update all;
  // every 5 minutes a policy check that runs buzzodz only when the policy or an installed revision changed.
  let silentLast: SilentRun | null = null;
  let reportBuzz: BuzzEntry | null = null; // { version, silent } for Team status, from the last run that read the Buzz version
  let silentTrigger: string | null = null; // what asked for the next run, for Diagnostics
  let silentForce = false; // the next run applies even when nothing changed
  let silentApplied: SilentApplied | null = null; // { policySha, revisions, result, retry } after the last applied run (result: its silentLast; retry: silentRetry's)
  let silentCheckedAt = 0; // when a run last read the policy (applied or unchanged)
  const silentCache: SilentCache = {}; // see runSilentUpdate: verified hashes, kept while EL Hub runs
  const silentListeners = new Set<() => void>();
  const subscribeSilent = (fn: () => void) => { silentListeners.add(fn); return () => silentListeners.delete(fn); };
  const teamIds = validRows.map((r) => r.id);
  const teamNames = Object.fromEntries(validRows.map((r): [string, string] => [r.id, r.name]));
  const folderInstalls = (ids: readonly string[]) => ids.filter((id) => readSource(getInstaller(), id) === "folder");
  const teamRevisions = () => Object.fromEntries(teamIds.map((id): [string, string | null] => [id, readRevision(getInstaller(), id) ?? null]));
  /** updateOffer for ids from the last silent run and what this page knows (one place for rows, header, Update all and Set me up). */
  const settledNow = (ids: readonly string[]) => {
    let settled: Record<string, unknown> = {};
    try { settled = readApproveSettled(globalThis.localStorage); } catch {}
    return settledIds(ids, silentLast?.policySha, settled);
  };
  const offerFor = (ids: readonly string[], { candidate = false } = {}) => updateOffer({ silent: silentLast, ids, names: ids.map((id) => teamNames[id] ?? id), candidate,
    pinned: ids.every((id) => state.details[id]?.update === "pinned"), folders: folderInstalls(ids), settled: settledNow(ids) });
  /** Rows with an Update button: behind (unless Buzz's review already left it as it was under this policy), or an old copy Update can move. */
  const updatable = (id: string) => {
    const u = state.statuses[id] === "installed" ? state.details[id]?.update : undefined;
    if (u === "available") return !settledNow([id]).length;
    return u === "pinned" && offerFor([id], { candidate: !!state.details[id]?.latest }).approve;
  };
  const silentOutdatedIds = () => teamIds.filter((id) => getState().details[id]?.update === "available");
  const silentOutdated = () => { refresh(); return silentOutdatedIds(); };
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
      host: service(ctx, "host"), cache: silentCache, log: (l) => log.push(String(l).slice(0, 300)),
      unchanged: ({ policySha }) => !force && silentUnchanged({ last: silentApplied, policySha, revisions: teamRevisions() }),
    });
    if (result.outcome === "applied" || result.outcome === "unchanged") silentCheckedAt = Date.now();
    if (result.policySha) updaterPolicySha = result.policySha;
    if (updaterCannotRun(result)) updaterless = true;
    else if (result.outcome === "applied") updaterless = false;
    if (result.outcome !== "unchanged") silentLast = { ...result, at: Date.now(), ms: Date.now() - started, trigger, log };
    // Unchanged: the last applied run's state stands again (a failure in between, e.g. offline, is over).
    else if (silentApplied?.result) silentLast = silentApplied.result;
    if (result.outcome === "applied") {
      try { storage()?.setItem(UPDATER_APPLIED_KEY, "1"); } catch {}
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
      updaterRun = updaterVerdicts(result, teamIds, revisions);
      saveUpdaterVerdicts({ verdicts: updaterRun, ids: teamIds, revisions, policySha: result.policySha, versionOf: readAnnouncedVersion, storage: storage() });
    }
    // Saved verdicts for another policy no longer stand; an updater that cannot run leaves the versions to say who is behind.
    if (result.outcome === "applied" || result.policySha || updaterCannotRun(result)) refresh();
    for (const fn of [...silentListeners]) { try { fn(); } catch {} }
    const buzz = silentBuzz(result);
    if (buzz && JSON.stringify(buzz) !== JSON.stringify(reportBuzz)) { reportBuzz = buzz; onReportChange(); }
    void notifyUpdates(result);
    return result;
  });
  /** Starts (or joins) a silent run; resolves with its result. poll: only the 5-minute policy check. */
  const silentUpdate = (trigger: string, { poll = false } = {}) => {
    silentTrigger ??= trigger;
    if (!poll) silentForce = true;
    return runSilent({ again: !poll });
  };
  async function notifyUpdates(result: SilentResult) {
    if (typeof submit !== "function") return;
    const store = storage();
    let lastNeedsOk: Readonly<Record<string, unknown>> = {};
    // EL Hub's own record (id → time); anything but an object reads as none.
    try { const kept = JSON.parse(store?.getItem(NEEDS_OK_KEY) ?? "{}"); lastNeedsOk = isFields(kept) ? kept : {}; } catch {}
    const now = Date.now();
    const quiet = settledIds(teamIds, result?.policySha, readApproveSettled(store));
    const { notes, lastNeedsOk: next } = updateNotifications({ result, names: teamNames, outdated: result?.outcome === "failed" || result?.outcome === "applied" ? silentOutdated() : [], lastNeedsOk, now, quiet });
    for (const note of notes) {
      try { await submit({ sourceKey: `${note.kind}:${note.ids.join(",")}:${now}`, target, title: "EL Hub", body: note.body }); } catch {}
    }
    try { if (JSON.stringify(next) !== JSON.stringify(lastNeedsOk)) store?.setItem(NEEDS_OK_KEY, JSON.stringify(next)); } catch {}
  }
  ctx.effect(() => {
    const first = setTimeout(() => void silentUpdate("EL Hub started"), SILENT_FIRST_MS);
    const poll = setInterval(() => void silentUpdate("5-minute check", { poll: true }), SILENT_POLL_MS);
    return () => { clearTimeout(first); clearInterval(poll); };
  });

  // Reminders: one OS notification at most every 20h while something is missing.
  let submit: ((input: HubNotification) => Promise<boolean>) | undefined;
  try {
    const n = service(ctx, "notifications");
    // Buzz takes EL Hub's plugin target (PluginTarget), which the vendored SDK's NotificationInput predates.
    if (typeof n?.register === "function") submit = n.register({ id: "reminders", label: "Plugin reminders" })?.submit as ((input: HubNotification) => Promise<boolean>) | undefined;
  } catch {}
  let sending = false;
  async function maybeRemind() {
    if (sending || typeof submit !== "function") return;
    const { missing } = counts();
    const now = Date.now();
    let last: string | null = null;
    try { last = globalThis.localStorage?.getItem(REMINDER_KEY) ?? null; } catch {}
    if (!reminderDue(missing, last, now)) return;
    sending = true;
    try {
      const accepted = await submit({ sourceKey: `missing:${now}`, target, title: "EL Hub", body: reminderText(missing) });
      if (!accepted) return;
      try { globalThis.localStorage?.setItem(REMINDER_KEY, String(now)); } catch {}
    } catch {} finally { sending = false; }
  }
  ctx.effect(() => {
    let stopped = false;
    const check = () => { if (!stopped) void maybeRemind(); };
    onChange = check; // the plugin list may not be ready at activation; re-check when a status arrives
    check();
    const t = setInterval(check, REMINDER_CHECK_MS);
    return () => { stopped = true; onChange = () => {}; clearInterval(t); };
  });

  const button = (primary = false) => ({
    type: "button", className: "buzz-button", "data-button-shape": "control",
    "data-variant": primary ? "prominent" : "outline",
    "data-el-button": primary ? "primary" : "outline",
  });

  // Team status reporter: publish this person's install states to the relay (see "Team status" above).
  const getSession = () => {
    try {
      const s = service(ctx, "relay")?.snapshot?.()?.session;
      return s && typeof s === "object" ? s : undefined;
    } catch {
      return undefined;
    }
  };
  let report: ReportOutcome = { status: "waiting" };
  const setReport = (status: string, at?: number, detail?: string) => { report = { status, ...(at ? { at } : {}), ...(detail ? { detail } : {}) }; };
  const storage = () => { try { return globalThis.localStorage ?? undefined; } catch { return undefined; } };
  const readCheckRecord = (): CheckRecord | null => {
    // localStorage: EL Hub's own record (writeCheckRecord, this or another version); checkResultText checks at and version.
    try { return JSON.parse(storage()?.getItem(CHECK_RESULT_KEY) ?? "null") as CheckRecord | null; } catch { return null; }
  };
  const writeCheckRecord = (record: Readonly<{ at: number; version: string; endedAt?: number; result?: object | null }>) => {
    try { storage()?.setItem(CHECK_RESULT_KEY, JSON.stringify(record)); } catch {}
    for (const fn of [...silentListeners]) { try { fn(); } catch {} }
  };
  // Ask Buzz's own checker to look again when its result is stale and nobody checked for 12h, so the
  // report can say "current". Buzz fetches; Hub itself makes no request. Waits at most 60s.
  let lastUpdateAttempt = 0;
  let updateCheck: Promise<unknown> | null = null;
  // "Checking…" for the Check for updates button; same store pattern as the install states.
  let checking = false;
  const checkingListeners = new Set<() => void>();
  const subscribeChecking = (fn: () => void) => { checkingListeners.add(fn); return () => checkingListeners.delete(fn); };
  const setChecking = (value: boolean) => { checking = value; for (const fn of [...checkingListeners]) { try { fn(); } catch {} } };
  /** Asks Buzz's checker to look now; re-reads the snapshot after (which re-sends the report if it changed). */
  function runUpdateCheck() {
    if (updateCheck) return updateCheck;
    const installer = getInstaller();
    if (typeof installer?.updates?.refresh !== "function") return null;
    lastUpdateAttempt = Date.now();
    setChecking(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    updateCheck = Promise.race([
      Promise.resolve().then(() => { noteRefreshCall(Date.now()); return installer.updates?.refresh?.(); }),
      new Promise((resolve) => { timer = setTimeout(resolve, 60000); }),
    ]).catch(() => {}).finally(() => { clearTimeout(timer); updateCheck = null; setChecking(false); refresh(); });
    return updateCheck;
  }
  // Buzz runs at most one real check per 60s for plugin callers (any plugin's call starts the 60s) and
  // otherwise returns the old snapshot. refreshAnchor mirrors that for Hub's own calls only.
  let refreshAnchor = 0;
  function noteRefreshCall(now: number) { if (now - refreshAnchor >= UPDATE_THROTTLE_MS) refreshAnchor = now; }

  // ---- Updates: one routine behind Update, Update all ----
  // updateState: { busyIds, scope ("all" or a plugin id) while running, notes: { [scope]: text } }.
  let updateState: UpdateState = { busyIds: [], scope: null, notes: {} };
  let lastUpdateRequest: UpdateAttempt | null = null; // Diagnostics: the last attempt (updateRequestLines); never holds tokens
  const updateListeners = new Set<() => void>();
  const subscribeUpdates = (fn: () => void) => { updateListeners.add(fn); return () => updateListeners.delete(fn); };
  const setUpdateState = (patch: Partial<UpdateState>) => {
    updateState = { ...updateState, ...patch };
    for (const fn of [...updateListeners]) { try { fn(); } catch {} }
  };
  const setUpdateNote = (scope: string, text: string) => setUpdateState({ notes: { ...updateState.notes, [scope]: text } });
  const useUpdates = () => React.useSyncExternalStore(subscribeUpdates, () => updateState, () => updateState);
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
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
    if (typeof updates?.getQueue !== "function") return Promise.resolve("not followed");
    return new Promise<string>((resolve) => {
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
  let activeQueue: { updates: UpdateChecker | null | undefined; id: string } | null = null; // { updates, id } while Buzz's review is open, so Set me up's Stop can cancel it
  async function followQueue(updates: UpdateChecker | null | undefined, queue: UpdateQueue, scope: string, attempt: UpdateAttempt) {
    setUpdateNote(scope, UPDATE_OPENED);
    activeQueue = { updates, id: queue.id };
    const outcome = await waitForQueue(updates, queue).finally(() => { activeQueue = null; });
    attempt.result = `queue ${outcome}`;
    if (outcome === "completed" || outcome === "gone") return "";
    if (outcome === "not followed") return UPDATE_OPENED;
    if (outcome === "cancelled") return "Update cancelled in Buzz.";
    return `Buzz could not finish the update (${outcome}). Choose Update to try again.`;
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
      outdated: () => { refresh(); return ids.filter((id) => getState().details[id]?.update === "available" || getState().details[id]?.update === "pinned"); },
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
    const result = await silentUpdate(trigger);
    writeCheckRecord({ ...record, endedAt: Date.now(), result: checkRecordResult(result) });
    return result;
  }

  async function runUpdateRequest(ids: readonly string[], scope: string, attempt: UpdateAttempt) {
    const installer = getInstaller();
    const updates = installer?.updates;
    let snap = readUpdateSnapshot(installer);
    attempt.before = snapshotSummary(snap);
    if (snap?.status === "checking") { attempt.waited = await settleCheck(updates); snap = readUpdateSnapshot(installer); }
    let found = candidateTokens(snap, ids);
    attempt.candidates = found.map(({ id, token }) => ({ id, token: !!token }));
    let tried = tryQueue(updates, found);
    attempt.try1 = tried.text;
    if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);

    // Buzz's checker is off for team plugins by default, so usually there is no Buzz candidate: skip the refresh
    // and let updateOffer decide whether Buzz's review at the team's pin is the way.
    if (!found.some((f) => f.token)) {
      attempt.refresh = "not tried (no Buzz candidate: Buzz's update checks are off for team plugins)";
    } else {
      if (typeof updates?.refresh === "function") {
        const before = Number(readUpdateSnapshot(installer)?.checkedAt) || 0;
        const calledAt = Date.now();
        await runUpdateCheck();
        if ((Number(readUpdateSnapshot(installer)?.checkedAt) || 0) > before) attempt.refresh = "ran a real check";
        else {
          // Throttled (or the check did not finish): wait until 60s after the call that started the
          // throttle. Another plugin may have started it, so at most 60s after this call.
          const anchor = refreshAnchor < calledAt ? refreshAnchor : calledAt;
          const wait = Math.max(0, anchor + UPDATE_THROTTLE_MS - Date.now()) + 500;
          await sleep(wait);
          await runUpdateCheck();
          const advanced = (Number(readUpdateSnapshot(installer)?.checkedAt) || 0) > before;
          attempt.refresh = `first refresh did not advance checkedAt; waited ${secondsText(wait)}, refreshed again: ${advanced ? "ran a real check" : "still no new check"}`;
        }
      } else {
        attempt.refresh = "not available (this Buzz has no updates.refresh)";
      }
      snap = readUpdateSnapshot(installer);
      if (snap?.status === "checking") { await settleCheck(updates); snap = readUpdateSnapshot(installer); }
      attempt.at2 = Date.now();
      attempt.before2 = snapshotSummary(snap);
      found = candidateTokens(snap, ids);
      attempt.candidates2 = found.map(({ id, token }) => ({ id, token: !!token }));
      tried = tryQueue(updates, found);
      attempt.try2 = tried.text;
      if (tried.queue) return followQueue(updates, tried.queue, scope, attempt);
    }

    // Still refused: Buzz's own review at the team's pin where only an approval is missing (updateOffer);
    // otherwise say why there is nothing to approve.
    // Decided per plugin (Update all may mix states): every plugin that can go through Buzz's review goes;
    // each other one is reported by name with its own sentence.
    const one = scope !== "all" && ids.length === 1;
    const nameOf = (id: string) => teamNames[id] ?? validRows.find((r) => r.id === id)?.name ?? id;
    const offers = ids.map((id) => ({ id, offer: offerFor([id], { candidate: found.some((f) => f.id === id && f.token) }) }));
    const toReview = offers.filter((o) => o.offer.approve).map((o) => o.id);
    const rest = offers.filter((o) => !o.offer.approve);
    const restText = rest.map((o) => (ids.length === 1 ? o.offer.text : `${nameOf(o.id)}: ${o.offer.text}`)).join(" ");
    if (!toReview.length) {
      attempt.fallback = `no review opened (${silentLast ? `silent run ${silentLast.outcome}${silentLast.reason ? `, ${silentLast.reason}` : ""}` : "no silent run"})`;
      attempt.waits = rest.every((o) => o.offer.waits);
      return restText;
    }
    // Buzz's own review at the team's current pin, fetched and verified now (never the local copy).
    const log: string[] = [];
    const policy = await fetchTeamPolicy({ host: service(ctx, "host") });
    // Held by the updater under the policy Buzz has now: Settings' Review update also works for them.
    const run = silentLast?.outcome === "applied" && silentLast.policyInstalled !== false ? parseApplyOutput(silentLast.output, toReview) : null;
    const held = run && policy.ok && silentLast?.policySha === policy.sha ? run.needsOk : [];
    const approved = await approveInBuzz({
      installer, policy, ids: toReview, names: Object.fromEntries(toReview.map((id): [string, string] => [id, nameOf(id)])),
      opened: (id, name) => setUpdateNote(scope, id === SELF_ID ? APPROVE_SELF : `Buzz opened its review for ${name}. Approve it there.`),
      revision: (id) => readRevision(getInstaller(), id), version: (id) => readAnnouncedVersion(id),
      sleep, log: (l) => log.push(l), updaterApplied: !!silentApplied, held, storage: storage(),
    });
    attempt.fallback = `Buzz review (requestInstall): policy ${policy.ok ? `verified ${policy.sha.slice(0, REVISION_CHARS)}` : `not used (${policy.reason})`}${log.length ? `; ${log.join("; ")}` : ""}${rest.length ? `; not sent: ${rest.map((o) => o.id).join(", ")}` : ""}`;
    attempt.result = approved.result;
    if (one && approved.moved.length) attempt.moved = approved.moved;
    return [approved.note, restText].filter(Boolean).join(" ");
  }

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
    const payload = buildStatusPayload(state.statuses, validRows.map((r) => r.id), now, state.details, state.retired, reportBuzz, mobileSeen ? { seenAt: mobileSeen } : null,
      linearSeen ? { state: linearSeen.state, checkedAt: Math.floor(linearSeen.checkedAt / 1000) } : null);
    const key = reportKey(payload);
    let raw: string | null = null;
    try { raw = storage()?.getItem(REPORT_KEY) ?? null; } catch {}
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
    try { storage()?.setItem(REPORT_KEY, writeLastReport(raw, scope, key, now)); } catch {}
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
    let raw: string | null = null;
    try { raw = storage()?.getItem(LINEAR_KEY) ?? null; } catch {}
    const kept = readLinearSeen(raw, scope, now);
    const seen = nextLinearSeen(kept, readObservations(scope, now).linear);
    if (seen && seen !== kept) { try { storage()?.setItem(LINEAR_KEY, writeLinearSeen(raw, scope, seen)); } catch {} }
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
    let raw: string | null = null;
    try { raw = storage()?.getItem(MOBILE_KEY) ?? null; } catch {}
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
    try { storage()?.setItem(MOBILE_KEY, writeMobileSeen(raw, scope, seenAt, Date.now())); } catch {}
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
    onReportChange = () => scheduleReport();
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
      onReportChange = () => {};
      clearTimeout(reportTimer);
      clearInterval(t);
      try { globalThis.removeEventListener?.("el-readiness-changed", readinessChanged); } catch {}
      try { if (typeof stopRelay === "function") stopRelay(); } catch {}
    };
  });

  const muted = { opacity: 0.65 };
  // Before this EL Hub's first updater run has a verdict (and it did not fail or skip): "Checking…", not "Not checked".
  const updaterChecking = (last: SilentRun | null) => isMac() && !updaterRun && last?.outcome !== "failed" && last?.outcome !== "skipped";

  function PluginRow({ row, status, detail, first }: { row: CatalogRow; status: InstallStatus | undefined; detail: PluginDetail | undefined; first: boolean }) {
    const [busy, setBusy] = React.useState(false);
    const [hint, setHint] = React.useState("");
    const u = useUpdates();
    const silent = React.useSyncExternalStore(subscribeSilent, () => silentLast, () => silentLast);
    if (!row.ok) return h("li", null, h("p", { role: "alert" }, row.label, " · ", row.error));
    const pinned = status === "installed" && detail?.update === "pinned";
    const outdated = status === "installed" && detail?.update === "available";
    const updating = u.busyIds.includes(row.id);
    const updateNote = updating && u.scope === "all" ? "" : u.notes[row.id];
    // Why a plugin (or an old copy) is still behind after the last silent run, and the one action that works
    // (where to approve it when Buzz holds it), or that it updates by itself.
    const updateHint = (outdated || pinned) && !updating && !updateNote
      ? offerFor([row.id], { candidate: !!detail?.latest }).hint : "";
    const install = async () => {
      setBusy(true);
      setHint("");
      let outcome: unknown = "unavailable";
      try {
        const installer = getInstaller();
        // Only the Install button calls this, and it shows only for a row with a source.
        if (typeof installer?.requestInstall === "function" && row.source) outcome = await installer.requestInstall(row.source);
      } catch {}
      if (outcome === "unavailable") setHint(INSTALL_HINT + row.source?.path + ".");
      else if (outcome === "installed" || outcome === "updated") refresh();
      setBusy(false);
    };
    const [removing, setRemoving] = React.useState(false);
    const [removeNote, setRemoveNote] = React.useState("");
    const uninstall = async () => {
      setRemoving(true);
      setRemoveNote(await openUninstall(row.id, row.name));
      setRemoving(false);
    };
    // The right-hand column has three fixed slots, so a row never reflows between states: the status
    // chip, the primary action (Install / Opening…, Update / Updating…, or reserved empty space) and,
    // for installed plugins, More (Buzz's ui.Menu with Uninstall) or a plain Uninstall button.
    const chip = rowChip(status, detail?.update, updaterChecking(silent));
    const primary = status === "absent" && row.source
      ? h("button", { ...button(first), onClick: install, disabled: busy, "data-el-action": "install", "aria-busy": busy || undefined,
          "aria-label": "Install " + row.name, "aria-describedby": row.id },
          busy ? "Opening…" : "Install")
      : updating || ((outdated || pinned) && updatable(row.id))
        ? h("button", { ...button(), onClick: () => { void requestUpdates([row.id], row.id); }, disabled: u.busyIds.length > 0,
            "data-el-action": "update", "aria-busy": updating || undefined, "aria-label": "Update " + row.name, "aria-describedby": row.id },
            updating ? "Updating…" : "Update")
        : null;
    const Menu = hostMenu();
    const more = status !== "installed" ? null
      : Menu
        ? h(Menu, { items: [{ label: "Uninstall", tone: "destructive", onSelect: () => { void uninstall(); }, disabled: removing || updating }],
            "aria-label": "More actions for " + row.name, align: "end" })
        : h("button", { ...button(), onClick: () => { void uninstall(); }, disabled: removing || updating, "data-el-action": "uninstall",
            "aria-busy": removing || undefined, "aria-label": "Uninstall " + row.name, "aria-describedby": row.id }, "Uninstall");
    return h("li", { "data-plugin": row.id, "data-el-plugin-row": "" },
      h("div", null,
        h("h2", null, row.name),
        h("p", { id: row.id }, row.description),
        status === "installed" && detail?.seen && h("p", { "data-el-plugin-version": "" }, versionLabel(detail.seen.version, detail.seen.since, Date.now())),
        hint && status === "absent" && h("p", { role: "status" }, hint),
        updateNote && (outdated || pinned || updating) && h("p", { role: "status", "data-el-update-note": "" }, updateNote),
        updateHint && h("p", { "data-el-update-hint": "" }, updateHint),
        removeNote && status === "installed" && h("p", { role: "status", "data-el-remove-note": "" }, removeNote)),
      h("div", { "data-el-row-action": "plugin", "data-el-more": Menu ? "menu" : "button" },
        h("span", { "data-el-slot": "status" }, h("span", { "data-el-badge": chip.tone, ...(chip.title ? { title: chip.title } : {}) }, chip.label)),
        h("span", { "data-el-slot": "primary" }, primary),
        h("span", { "data-el-slot": "more" }, more)));
  }

  const actionIcon = (path: string) => h("svg", {
    "aria-hidden": "true", focusable: "false", width: 16, height: 16, viewBox: "0 0 16 16",
    fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
  }, h("path", { d: path }));

  function UpdateCheck() {
    const busy = React.useSyncExternalStore(subscribeChecking, () => checking, () => checking);
    return h("button", { ...button(), "data-el-action": "check-updates", disabled: busy, "aria-busy": busy || undefined,
      "aria-describedby": "el-hub-update-check", onClick: () => { void checkForUpdates(); } },
      actionIcon("M2 7a6 6 0 0 1 10-3l2 2m0-4v4h-4M14 9a6 6 0 0 1-10 3l-2-2m0 4v-4h4"), "Check for updates");
  }

  function LastChecked() {
    const busy = React.useSyncExternalStore(subscribeChecking, () => checking, () => checking);
    const checkedAt = React.useSyncExternalStore(subscribeSilent, () => silentCheckedAt, () => silentCheckedAt);
    const silent = React.useSyncExternalStore(subscribeSilent, () => silentLast, () => silentLast);
    const [, tick] = React.useState(0);
    const now = Date.now();
    // A run's result (checkResultText) replaces "Checked <age>" for a minute; the record may come from the EL Hub
    // this one replaced, which writes it after Buzz loaded this one, so re-read it often while it applies.
    const result = busy ? null : checkResultText({ record: readCheckRecord(), now, names: teamNames, outdated: silentOutdatedIds(),
      versionOf: (id) => readAnnouncedVersion(id) ?? bakedVersionOf(id) });
    const recheck = result !== null;
    React.useEffect(() => { const t = setInterval(() => tick((n) => n + 1), recheck ? 5000 : 60000); return () => clearInterval(t); }, [recheck]);
    return h("small", { id: "el-hub-update-check", "data-el-last-checked": "", role: "status", "aria-live": "polite" },
      busy ? "Checking…" : result ?? lastCheckText(silent, checkedAt, now));
  }


  function Diagnostics({ pageProps }: { pageProps: Fields }) {
    const [version, setVersion] = React.useState("checking…");
    const [revision, retry] = React.useState(0);
    React.useEffect(() => {
      let active = true;
      runningBuzzVersion().then((v) => { if (active) setVersion(v ?? "unavailable"); });
      return () => { active = false; };
    }, [revision]);
    const [, tick] = React.useState(0);
    React.useEffect(() => {
      const relay = service(ctx, "relay");
      if (typeof relay?.subscribe !== "function") return undefined;
      try { return relay.subscribe(() => tick((n) => n + 1)); } catch { return undefined; }
    }, []);
    useStore();
    useUpdates();
    React.useSyncExternalStore((fn) => { silentListeners.add(fn); return () => silentListeners.delete(fn); }, () => silentLast);
    const lines = collectDiagnostics({
      installer: getInstaller(),
      relay: service(ctx, "relay"),
      pageProps,
      owner: (() => { try { return ctx.pluginOwner; } catch { return undefined; } })(),
      ids: [...validRows.map((r) => r.id), ...RETIRED.map((r) => `${r.id}`)],
      report,
      mobile: mobileRead,
      details: getState().details,
    }).concat("Running Buzz version: " + version, updateRequestLines(lastUpdateRequest), silentUpdateLines(silentLast));
    return h("details", null,
      h("summary", null, "Diagnostics"),
      h("p", null, "Technical details for troubleshooting. Review before sharing."),
      h("pre", null, lines.join("\n")),
      h("button", { ...button(), onClick: () => { refresh(); retry(n => n + 1); } }, "Refresh"));
  }

  /*
   * Buzz-native look for EL Hub, layered after the pinned export (which stays untouched for its action
   * icons, focus rings and data-el-* hooks). Modelled on block/buzz-app v1.0.12-preview.4:
   * plugin lists and Readiness are .buzz-settings-group[data-layout="rows"] with .buzz-preference-row
   * rows; chips are .buzz-badge; buttons are .buzz-button (control shape, outline); notices are Buzz's
   * inset callout surface. Colours come from Buzz's role tokens, which the Enrich Layer theme feeds
   * (--neutral-*, --accent-*, --text-success/-warning/-danger, --affordance-*, --border-focus), so a
   * person's theme still shows; each fallback is Buzz's light value. :root:root:root:root outranks the
   * export's :root:root:root !important rules, which other plugins also inject globally.
   */
  const N = ":root:root:root:root [data-el-hub]";
  // The disclosure chevron of Buzz's accordion, as a mask so it takes the text colour.
  const CHEVRON = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>')}")`;
  // Team status glyphs for the collapsed narrow row, masks like CHEVRON: a phone (Mobile) and a striped disc (Linear).
  const PHONE_GLYPH = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4.25" y="1.75" width="7.5" height="12.5" rx="1.75"/><path d="M7 11.75h2"/></svg>')}")`;
  const LINEAR_GLYPH = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.25"/><path d="M3.6 7.4l5 5M4.9 4.9l6.2 6.2M7.4 3.6l5 5"/></svg>')}")`;
  const HUB_NATIVE_CSS = `
    ${N} { color: var(--text-standard, #191919); font-size: var(--text-body-sm, .875rem); }
    ${N} [data-el-page-title] { color: var(--text-standard, #191919); }
    ${N} :is([data-el-page-description], [data-el-muted], [data-el-section-note], [data-el-last-checked], [data-el-plugin-version], [data-el-quiet], summary, [data-el-agents]) { color: var(--text-subtle, #525252); }
    /* Section captions: sentence case in the content face, as Buzz's navigation section headings. */
    ${N} [data-el-section-title] { font-family: inherit; text-transform: none; letter-spacing: normal; font-size: var(--text-caption, .75rem); line-height: 1rem; font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); padding-inline: var(--space-1, .25rem); }
    ${N} [data-el-plugin-group] { gap: var(--space-2, .5rem); }
    ${N} [data-el-section-note] { font-size: var(--text-caption, .75rem); padding-inline: var(--space-1, .25rem); }
    /* Lists: a rounded settings group; rows divided by Buzz's standard border. */
    ${N} > ul, ${N} :is(section, details) > ul { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: 0 var(--space-4, 1rem); background: transparent; }
    ${N} > ul > li, ${N} :is(section, details) > ul > li { padding: var(--space-3, .75rem) 0; border: 0; }
    ${N} > ul > li + li, ${N} :is(section, details) > ul > li + li { border-top: 1px solid var(--border-standard, #e8e8e8); }
    ${N} details > ul { border-width: 1px 0 0; border-radius: 0; padding: 0; margin-top: var(--space-3, .75rem); }
    ${N} li h2 { font-size: var(--text-body-sm, .875rem); line-height: 1.25rem; font-weight: var(--type-weight-semibold, 500); color: var(--text-standard, #191919); }
    ${N} :is(li, details) p { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: 1rem; margin-top: var(--space-half, .125rem); }
    ${N} li [role=status] { color: var(--text-standard, #191919); }
    /* Badges: Buzz's pill badge; status tones from the theme's status roles. */
    ${N} [data-el-badge] { min-height: var(--space-5, 1.25rem); padding: var(--space-half, .125rem) var(--space-2, .5rem); border: 0; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font: var(--type-weight-semibold, 500) var(--text-caption, .75rem)/1rem inherit; vertical-align: middle; }
    ${N} [data-el-badge="success"] { background: var(--affordance-success, #e6f6eb); color: var(--text-success, #1e7a3c); }
    ${N} [data-el-badge="warning"] { background: var(--affordance-warning, #fff4d6); color: var(--text-warning, #6b4b00); }
    ${N} [data-el-badge="danger"] { background: var(--affordance-danger, #fde8e8); color: var(--text-danger, #b42318); }
    ${N} [data-el-badge="unknown"] { background: transparent; box-shadow: inset 0 0 0 1px var(--border-standard, #e8e8e8); color: var(--text-subtle, #525252); }
    ${N} [data-el-row-action] [data-el-badge] { font-size: var(--text-caption, .75rem); }
    ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] { justify-content: flex-end; }
    ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] > [data-el-badge] { flex: 0 0 auto; width: auto; }
    /* Buttons: Buzz's control-shape button. Outline is a 1px ring on the panel; the primary keeps the
       theme's primary colour (the export's chain), in Buzz's shape. */
    ${N} [data-el-button] { min-height: var(--size-control-sm, 2rem) !important; padding: 0 var(--space-4, 1rem) !important; border-radius: var(--radius-control, 1.25rem) !important; font-size: var(--text-body-sm, .875rem) !important; font-weight: var(--type-weight-semibold, 500) !important; line-height: 1.25rem !important; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease), box-shadow var(--duration-state, 150ms) var(--easing-state, ease) !important; }
    ${N} :is([data-el-button="outline"], [data-variant="outline"]) { background: transparent !important; border: 1px solid var(--border-standard, #e8e8e8) !important; color: var(--text-standard, #191919) !important; }
    ${N} :is([data-el-button="outline"], [data-variant="outline"]):hover:not(:disabled) { background: var(--affordance-subtle, #f5f5f6) !important; border-color: var(--border-standard, #e8e8e8) !important; }
    ${N} [data-el-button="primary"] { border: 1px solid transparent !important; background: var(--component-button-primary-bg, var(--main, var(--accent-9, #000))) !important; color: var(--component-button-primary-fg, var(--accent-contrast, #fff)) !important; }
    ${N} [data-el-button="primary"]:hover:not(:disabled) { background: var(--component-button-primary-hover, var(--main-hover, var(--accent-10, var(--accent-9, #000)))) !important; }
    ${N} [data-el-size="sm"] { min-height: 1.75rem !important; padding-inline: var(--space-3, .75rem) !important; font-size: var(--text-caption, .75rem) !important; }
    ${N} :is([data-el-button], summary):focus-visible { outline-offset: 2px; }
    /* Notices: Buzz's inset callout surface, rounded, no rule. */
    ${N} [data-el-notice] { border: 0; border-radius: var(--radius-container, 1rem); background: var(--surface-inset, #f5f5f6); padding: var(--space-3, .75rem) var(--space-4, 1rem); }
    ${N} [data-el-notice="alert"] { background: var(--affordance-danger, #fde8e8); }
    ${N} [data-el-notice] > p:not([role=alert]) { font-size: var(--text-body-sm, .875rem); color: var(--text-standard, #191919); }
    /* Team status: a rounded list with Buzz's caption header, rows divided like a settings group. */
    ${N} [data-el-section="team-status"] { gap: var(--space-3, .75rem); }
    ${N} [data-el-team-table] { border-collapse: separate; border-spacing: 0; border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); overflow: clip; font-size: var(--text-body-sm, .875rem); }
    ${N} [data-el-team-table] :is(th, td) { padding: var(--space-2, .5rem) var(--space-4, 1rem); border-top: 1px solid var(--border-standard, #e8e8e8); vertical-align: middle; }
    ${N} [data-el-team-table] thead th { padding-block: var(--space-2, .5rem); border: 0; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
    ${N} [data-el-team-table] tbody th { font-weight: var(--type-weight-semibold, 500); }
    ${N} [data-el-team-table] tbody tr { transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} [data-el-team-table] tbody tr:hover { background: var(--affordance-row-hover, var(--affordance-subtle, #f5f5f6)); }
    ${N} [data-el-team-table] td[data-label="Details"] p { color: var(--text-standard, #191919); }
    ${N} [data-el-team-table] [data-el-quiet], ${N} [data-el-team-table] td[data-label="Details"] p[data-el-quiet] { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
    ${N} [data-el-person] { gap: var(--space-2, .5rem); }
    /* One line per person in both layouts; the Name cell's toggle shows the rest. Modelled on Buzz's
       .buzz-preference-row (row height, hover, focus ring) and its accordion chevron. */
    ${N} [data-el-team-note] { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2, .5rem); }
    ${N} [data-el-team-note] > p { margin: 0; }
    ${N} [data-el-team-table] [data-el-team-toggle] { display: grid; grid-template-columns: minmax(0, 1fr) 1rem; align-items: center; gap: var(--space-2, .5rem); width: 100%; min-width: 0; --el-control-min-height: 0; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: var(--radius-control, .5rem); background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
    ${N} [data-el-team-table] [data-el-team-toggle]:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
    ${N} [data-el-team-summary] { display: none; align-items: center; gap: var(--space-2, .5rem); min-width: 0; }
    ${N} [data-el-team-summary] > [data-el-badge] { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ${N} [data-el-team-updated] { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); white-space: nowrap; }
    ${N} [data-el-indicator] { flex: none; width: 1rem; height: 1rem; background: currentColor; }
    ${N} [data-el-indicator="mobile"] { -webkit-mask: ${PHONE_GLYPH} center / contain no-repeat; mask: ${PHONE_GLYPH} center / contain no-repeat; }
    ${N} [data-el-indicator="linear"] { -webkit-mask: ${LINEAR_GLYPH} center / contain no-repeat; mask: ${LINEAR_GLYPH} center / contain no-repeat; }
    ${N} [data-el-indicator-tone="on"] { color: var(--text-standard, #191919); }
    ${N} [data-el-indicator-tone="warning"] { color: var(--text-warning, #b45309); }
    ${N} [data-el-indicator-tone="unknown"] { color: var(--text-subtle, #525252); opacity: .4; }
    ${N} [data-el-chevron] { flex: none; width: 1rem; height: 1rem; background: var(--text-subtle, #525252); -webkit-mask: ${CHEVRON} center / contain no-repeat; mask: ${CHEVRON} center / contain no-repeat; transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} [aria-expanded="true"] > [data-el-chevron] { transform: rotate(180deg); }
    @keyframes el-hub-team-reveal { from { opacity: 0; transform: translateY(-.25rem); } }
    ${N} [data-el-section="hide-agents"] { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); }
    ${N} [data-el-section="hide-agents"] legend { float: left; width: 100%; padding: 0; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
    /* Readiness, setup report and Diagnostics: a rounded disclosure like Buzz's settings accordion. */
    ${N} > details { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); padding: 0 var(--space-4, 1rem); }
    ${N} > details > summary { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2, .5rem); min-height: 2.75rem; list-style: none; font-weight: var(--type-weight-semibold, 500); color: var(--text-standard, #191919); }
    ${N} > details > summary::-webkit-details-marker { display: none; }
    ${N} > details > summary::after { content: ""; flex: none; width: 1rem; height: 1rem; background: var(--text-subtle, #525252); -webkit-mask: ${CHEVRON} center / contain no-repeat; mask: ${CHEVRON} center / contain no-repeat; transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
    ${N} > details[open] > summary::after { transform: rotate(180deg); }
    ${N} > details[open] { padding-bottom: var(--space-4, 1rem); }
    ${N} > details > p { margin-top: 0; }
    ${N} pre { margin-bottom: var(--space-3, .75rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); border-radius: var(--space-3, .75rem); background: var(--surface-inset, #f5f5f6); color: var(--text-standard, #191919); font-size: var(--text-caption, .75rem); line-height: 1.125rem; }
    /* Fields (Browse channels filter, report channel): Buzz's rounded search field. */
    ${N} :is(input[type=search], select) { min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-4, 1rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999px) !important; background: var(--surface-panel, #fff); color: var(--text-standard, #191919); font: inherit; }
    ${N} :is(input[type=search], select):focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) {
      ${N} :is([data-el-button], [data-el-team-table] tbody tr, details > summary::after, [data-el-team-toggle], [data-el-chevron]) { transition: none !important; }
      ${N} [data-el-team-table] :is(td, td p) { animation: none !important; }
    }
    @container (max-width: 39.99rem) {
      ${N} [data-el-row-action="plugin"] > [data-el-slot="status"] { justify-content: flex-start; }
    }
    @container (min-width: 60rem) {
      /* Wide table: every cell on one line; Details joined with · and cut with an ellipsis (full text on hover), whole once expanded. */
      ${N} [data-el-team-table] tbody td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      ${N} [data-el-team-table] td[data-label="Details"] p { display: inline; }
      ${N} [data-el-team-table] td[data-label="Details"] p + p::before { content: " · "; color: var(--text-subtle, #525252); }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] { white-space: normal; }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] p { display: block; animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] td[data-label="Details"] p + p::before { content: none; }
    }
    @container (max-width: 59.99rem) {
      /* Narrow: a divided list, no cards. Each person is one row (the Name cell's toggle: name, status, Mobile and
         Linear glyphs, last update); Mobile, Linear and Details show in a compact block under it once expanded. */
      ${N} [data-el-team-table] tr + tr { border-top: 1px solid var(--border-standard, #e8e8e8); }
      ${N} [data-el-team-table] tr > * { border: 0; padding: 0; }
      ${N} [data-el-team-table] tbody tr:hover { background: none; }
      ${N} [data-el-team-table] td:is([data-label="Mobile"],[data-label="Linear"])::before { color: var(--text-subtle, #525252); }
      ${N} [data-el-team-table] [data-el-team-toggle] { grid-template-columns: minmax(4.5rem, 1fr) minmax(0, max-content) 1rem; gap: var(--space-3, .75rem); --el-control-min-height: 2.75rem; min-height: 2.75rem; padding: var(--space-2, .5rem) var(--space-4, 1rem); border-radius: 0; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
      ${N} [data-el-team-table] [data-el-team-toggle]:hover { background: var(--affordance-row-hover, var(--affordance-subtle, #f5f5f6)); }
      ${N} [data-el-team-table] [data-el-team-toggle]:focus-visible { outline-offset: -2px; }
      ${N} [data-el-team-summary] { display: flex; }
      ${N} [data-el-team-table] tr > td { display: none; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td:is([data-label="Mobile"],[data-label="Linear"],[data-label="Details"]) { margin: 0; font-size: var(--text-caption, .75rem); animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td:is([data-label="Mobile"],[data-label="Linear"]) { display: inline-block; margin-inline-end: var(--space-4, 1rem); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Mobile"] { margin-inline-start: calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] { display: block; padding: var(--space-1, .25rem) var(--space-4, 1rem) var(--space-2, .5rem) calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] p { font-size: var(--text-caption, .75rem); }
    }
    @container (max-width: 29rem) {
      /* Phone width: the row keeps name, status and glyphs; the last update moves into the expanded block. */
      ${N} [data-el-team-updated] { display: none; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Details"] { padding-bottom: var(--space-1, .25rem); }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Last update"] { display: block; margin: 0; padding: 0 var(--space-4, 1rem) var(--space-2, .5rem) calc(var(--space-4, 1rem) + 24px + var(--space-2, .5rem)); font-size: var(--text-caption, .75rem); animation: el-hub-team-reveal var(--duration-state, 150ms) var(--easing-state, ease) both; }
      ${N} [data-el-team-table] tr[data-el-expanded] > td[data-label="Last update"]::before { content: "Last update: "; color: var(--text-subtle, #525252); }
    }
  `;

  // Bind the same standalone Buzz adapter as Readiness to Hub's own root.
  const styles = BUZZ_COMPONENT_CSS
    .replaceAll("[data-el-review]", "[data-el-hub]")
    .replaceAll(".el-review-primary", '[data-el-button="primary"]') + `
    [data-el-hub] { max-width: 56rem; margin-inline: auto; container-type: inline-size; overflow-wrap: anywhere; }
    [data-el-hub] ul { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); }
    [data-el-hub] li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; }
    [data-el-hub] li + li { border-top: 1px solid var(--border); }
    [data-el-hub] h2 { font-size: 1rem; font-weight: 600; line-height: 1.35; margin: 0; }
    [data-el-hub] :is(li,details) p { margin: .25rem 0 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    [data-el-hub] li button { flex-shrink: 0; min-width: 6rem; }
    [data-el-hub] li > div:first-child { min-width: 0; flex: 1 1 auto; }
    [data-el-hub] details > :is(ul,pre,div) { margin-top: .75rem; }
    [data-el-hub] [role=alert] { color: var(--text-danger, inherit); }
    [data-el-hub] summary { cursor: pointer; color: var(--muted-foreground); }
    [data-el-hub] pre { white-space: pre-wrap; user-select: text; font-size: .875rem; }
    :root:root:root [data-el-hub] :is([data-el-button],summary):focus-visible { outline: 2px solid var(--border-focus, var(--ring, currentColor)); outline-offset: 3px; }
    [data-el-hub] [data-el-muted] { color: var(--muted-foreground); font-size: .875rem; margin: 0; }
    [data-el-hub] [data-el-plugin-version] { color: var(--muted-foreground); font-size: .75rem; line-height: 1rem; margin: .125rem 0 0; font-variant-numeric: tabular-nums; }
    :root:root:root [data-el-hub] > [data-el-page-header][data-el-hub-header] { display: block; }
    /* Older plugins inject a global icon mask, even for actions without a matching icon. */
    :root:root:root [data-el-hub] button[data-el-action]::before { content: none; }
    :root:root:root [data-el-hub] button[data-el-button] { box-shadow: none; font-family: inherit; }
    [data-el-hub] [data-el-toolbar-summary] [data-el-muted] { font-weight: 400; }
    [data-el-hub] [data-el-row-action] [data-el-badge] { font-size: .8125rem; }
    [data-el-hub] [data-el-badge="unknown"] { border-style: dashed; color: var(--neutral-11); cursor: help; }
    :root:root:root [data-el-hub] button[data-el-action="check-updates"] { border-color: transparent !important; }
    /* Toolbar: summary left, a fixed right-aligned action group. */
    [data-el-hub] [data-el-toolbar] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; min-width: 0; }
    [data-el-hub] [data-el-toolbar-summary]:not([data-el-badge]) { font-weight: 600; }
    [data-el-hub] [data-el-toolbar-actions] { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: .5rem; margin-inline-start: auto; }
    [data-el-hub] [data-el-action="update-all"] { min-width: 9.5rem; justify-content: center; }
    [data-el-hub] [data-el-last-checked] { display: block; margin-block-start: .25rem; color: var(--muted-foreground); font-size: .8125rem; }
    /* Plugin rows: the right-hand column is fixed, so a state change never reflows the row. */
    [data-el-hub] [data-el-row-action] { flex: 0 0 9.5rem; width: 9.5rem; display: flex; justify-content: stretch; }
    [data-el-hub] [data-el-row-action] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    [data-el-hub] li [data-el-row-action] button { min-width: 0; }
    /* Plugin rows: three fixed slots (status chip, Install/Update or empty, More or Uninstall). */
    [data-el-hub] [data-el-row-action="plugin"] { flex: 0 0 auto; width: auto; display: grid; grid-template-columns: 8rem 6.5rem 2.25rem; gap: .5rem; align-items: center; }
    [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: 8rem 6.5rem 6.5rem; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] { display: flex; min-width: 0; }
    [data-el-hub] [data-el-row-action="plugin"] > [data-el-slot] > * { flex: 1 1 auto; width: 100%; min-width: 0; justify-content: center; text-align: center; }
    /* Notices: one style for progress, results and hints; padding matches the plugin rows. */
    [data-el-hub] [data-el-notice] { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem; padding: 1rem; border: 1px solid var(--border); }
    [data-el-hub] [data-el-notice="alert"] { border-color: color-mix(in srgb, var(--text-danger, currentColor) 40%, var(--border)); }
    [data-el-hub] [data-el-notice] > p { margin: 0; flex: 1 1 20rem; min-width: 0; font-size: .875rem; line-height: 1.45; }
    [data-el-hub] details[data-el-notice] { display: block; }
    [data-el-hub] details[data-el-notice] > p { margin-top: .5rem; }
    [data-el-hub] [data-el-notice-actions] { display: flex; gap: .5rem; flex-wrap: wrap; }
    /* Plugin groups: Team plugins (required), then Optional, each a caption over its list. */
    [data-el-hub] [data-el-plugin-group] { display: grid; gap: .75rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-plugin-group] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section-note] { margin: 0; color: var(--muted-foreground); font-size: .875rem; line-height: 1.45; }
    /* Team status: a section, not a dropdown. */
    [data-el-hub] [data-el-section="team-status"] { display: grid; gap: 1rem; min-width: 0; }
    :root:root:root [data-el-hub] [data-el-section="team-status"] > [data-el-section-title] { margin: 0; }
    [data-el-hub] [data-el-section="team-status"] > p { margin: 0; font-size: .875rem; }
    /* Team status: Name and Status have fixed widths so nothing shifts; Details wraps. */
    [data-el-hub] [data-el-team-table] { width: 100%; table-layout: fixed; border-collapse: collapse; border: 1px solid var(--border); font-size: .875rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="name"] { width: 12rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="status"] { width: 11.5rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="mobile"] { width: 6.5rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="linear"] { width: 8rem; }
    [data-el-hub] [data-el-team-table] col[data-el-col="updated"] { width: 7.5rem; }
    [data-el-hub] [data-el-team-table] td[data-label="Last update"] { white-space: nowrap; }
    [data-el-hub] [data-el-team-table] :is(th,td) { padding: .75rem 1rem; vertical-align: top; text-align: start; border-top: 1px solid var(--border); }
    [data-el-hub] [data-el-team-table] thead th { font-weight: 500; color: var(--muted-foreground); padding-block: .625rem; border-top: 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
    [data-el-hub] [data-el-team-table] tbody th { font-weight: 600; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p { margin: 0; line-height: 1.45; overflow-wrap: anywhere; }
    [data-el-hub] [data-el-team-table] td[data-label="Details"] p + p { margin-top: .125rem; }
    [data-el-hub] [data-el-team-table] [data-el-quiet] { color: var(--muted-foreground); font-size: .8125rem; }
    [data-el-hub] [data-el-person] { display: inline-flex; align-items: center; gap: .75rem; min-width: 0; max-width: 100%; }
    [data-el-hub] [data-el-person] > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    [data-el-hub] [data-el-status] { white-space: nowrap; }
    [data-el-hub] [data-el-badge="danger"] { color: var(--text-danger, #dc2626); background: color-mix(in srgb, currentColor 10%, transparent); border-color: color-mix(in srgb, currentColor 20%, transparent); }
    [data-el-hub] [data-el-size="sm"] { --el-control-min-height: 28px; padding-inline: 8px !important; font-size: .8125rem !important; }
    [data-el-hub] [data-el-agents] { display: flex; flex-wrap: wrap; align-items: center; gap: .375rem; color: var(--muted-foreground); }
    [data-el-hub] [data-el-section="hide-agents"] { display: grid; gap: .75rem; margin: 0; padding: 1rem; border: 1px solid var(--border); min-width: 0; }
    [data-el-hub] [data-el-section="hide-agents"] legend { font-weight: 600; padding-inline: .25rem; }
    [data-el-hub] [data-el-section="hide-agents"] ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
    [data-el-hub] [data-el-section="hide-agents"] li { display: block; padding: 0; border: 0; }
    [data-el-hub] [data-el-section="hide-agents"] label { display: inline-flex; align-items: center; gap: .75rem; cursor: pointer; }
    [data-el-hub] [data-el-section="hide-agents"] li button { width: auto; }
    [data-el-hub] [data-el-hub-footer] { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    @container (max-width: 39.99rem) {
      [data-el-hub] [data-el-toolbar-actions] { flex-basis: 100%; justify-content: flex-start; margin-inline-start: 0; }
      [data-el-hub] [data-el-toolbar="plugins"] button { flex: 1 1 11rem; }
      [data-el-hub] li[data-el-plugin-row] { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action="plugin"] { width: 100%; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 2.25rem; }
      [data-el-hub] [data-el-row-action="plugin"][data-el-more="button"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @container (max-width: 59.99rem) {
      /* The table becomes a list (below the five fixed columns plus room for Details): one row per person,
         then Mobile and Linear (labelled) and the details once expanded. */
      [data-el-hub] [data-el-team-table] :is(colgroup,thead) { display: none; }
      [data-el-hub] [data-el-team-table] :is(tbody,tr,th,td) { display: block; }
      [data-el-hub] [data-el-team-table] tr > * { border: 0; padding: 0; }
      [data-el-hub] [data-el-team-table] td:is([data-label="Mobile"],[data-label="Linear"])::before { content: attr(data-label) ": "; color: var(--muted-foreground); }
    }
    @container (max-width: 29rem) {
      [data-el-hub] li { flex-direction: column; align-items: stretch; gap: .75rem; }
      [data-el-hub] [data-el-row-action] { flex-basis: auto; width: 100%; }
      [data-el-hub] li button { width: 100%; }
    }
  ` + HUB_NATIVE_CSS;

  const avatarStyle = { width: 32, height: 32, borderRadius: "50%", flex: "0 0 32px", objectFit: "cover", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "var(--affordance-subtle, #f5f5f6)", color: "var(--text-subtle, #525252)", fontSize: "var(--text-caption, .75rem)", fontWeight: 500 };

  const smallAvatarStyle = { ...avatarStyle, width: 24, height: 24, flex: "0 0 24px", fontSize: "var(--text-caption, .75rem)" };

  function Avatar({ row, session, small = false }: { row: Readonly<{ name: string; picture?: string }>; session: RelaySession | undefined; small?: boolean }) {
    const style = small ? smallAvatarStyle : avatarStyle;
    let src: string | undefined;
    if (row.picture) {
      try { const m = session?.media?.(row.picture, "small"); src = typeof m === "string" && m ? m : row.picture; } catch { src = row.picture; }
    }
    return src
      ? h("img", { src, alt: "", style, referrerPolicy: "no-referrer" })
      : h("span", { "aria-hidden": "true", style }, row.name.slice(0, 1).toUpperCase());
  }

  /**
   * A quiet glyph for the narrow layout's collapsed row: { kind: "mobile" | "linear", tone: "on" | "warning" | "unknown" }.
   * Its text alternative and tooltip say what the expanded cell says ("Mobile: Yes", "Linear: Check failing").
   */
  function TeamIndicator({ kind, cell, tone }: { kind: "mobile" | "linear"; cell: Readonly<{ known: boolean; text: string; title: string }>; tone: string }) {
    const label = `${kind === "mobile" ? "Mobile" : "Linear"}: ${cell.known ? cell.text : "unknown"}`;
    return h("span", { role: "img", "aria-label": label, title: `${label}. ${cell.title}`, "data-el-indicator": kind, "data-el-indicator-tone": tone });
  }
  const linearTone = (cell: ReturnType<typeof linearCell>) => (cell.state === "connected" ? "on" : cell.known ? "warning" : "unknown");

  /**
   * One Team status row. Memoized on the row object, the minute and whether it is expanded, so unchanged rows
   * are not re-rendered. One line per person in both layouts. The Name cell is a toggle: in the wide table it
   * shows Details whole; in the narrow list it is the row itself (avatar, name, status chip, Mobile and Linear
   * glyphs, last update) and shows Mobile, Linear and Details under it.
   */
  const memo: <P extends object>(component: FunctionComponent<P>, same: (a: Readonly<P>, b: Readonly<P>) => boolean) => ComponentType<P> =
    typeof React.memo === "function" ? React.memo : (component) => component;
  const TeamRow = memo(function TeamRow({ row, session, minute, expanded, onToggle }: TeamRowProps) {
    const updated = lastUpdateCell(row, minute * 60000);
    return h("tr", { "data-status": row.status, ...(expanded ? { "data-el-expanded": "" } : {}) },
      h("th", { scope: "row", "data-label": "Name" },
        h("button", { type: "button", "data-el-team-toggle": "", "aria-expanded": expanded ? "true" : "false", onClick: () => onToggle(row.pubkey) },
          h("span", { "data-el-person": "" }, h(Avatar, { row, session, small: true }), h("span", { title: row.name }, row.name)),
          h("span", { "data-el-team-summary": "" },
            h("span", { "data-el-badge": row.chip.tone, title: row.chip.title }, row.chip.label),
            h(TeamIndicator, { kind: "mobile", cell: row.mobile, tone: row.mobile.known ? "on" : "unknown" }),
            h(TeamIndicator, { kind: "linear", cell: row.linear, tone: linearTone(row.linear) }),
            h("span", { "data-el-team-updated": "", title: updated.title }, updated.text)),
          h("span", { "data-el-chevron": "", "aria-hidden": "true" }))),
      h("td", { "data-label": "Status" }, h("span", { "data-el-status": row.status, "data-el-badge": row.chip.tone, title: row.chip.title }, row.chip.label)),
      h("td", { "data-label": "Mobile" }, row.mobile.known
        ? h("span", { "data-el-mobile": "yes", title: row.mobile.title }, row.mobile.text)
        : h("span", { "data-el-mobile": "unknown", "data-el-quiet": "", title: row.mobile.title }, row.mobile.text)),
      h("td", { "data-label": "Linear" },
        h("span", { "data-el-linear-state": row.linear.state, ...(row.linear.known ? {} : { "data-el-quiet": "" }), title: row.linear.title }, row.linear.text)),
      h("td", { "data-label": "Details", title: row.details.map((line) => line.text).join("\n") }, row.details.map((line, i) => h("p", { key: i, ...(line.quiet ? { "data-el-quiet": "" } : {}) }, line.text))),
      h("td", { "data-label": "Last update" }, h("span", { title: updated.title, ...(updated.old ? { "data-el-quiet": "" } : {}) }, updated.text)));
  }, (a, b) => a.row === b.row && a.minute === b.minute && a.session === b.session && a.expanded === b.expanded && a.onToggle === b.onToggle);

  /**
   * Who on the team is set up: an always-visible section with a Name / Status / Details table. Details
   * name the plugins in plain text (personDetails, the same wording as hub_get_team_status and the CLI).
   * Reads the relay and writes nothing, except an admin's own hidden-agents list when they save the
   * "Which of these are agents?" panel.
   */
  // Pubkeys of the people expanded in the narrow layout, kept for this app session only.
  let teamExpandedPeople = new Set<string>();
  function TeamStatus({ pageProps }: { pageProps: Fields }) {
    const [expanded, setExpanded] = React.useState(() => teamExpandedPeople);
    const setExpandedPeople = (update: (cur: Set<string>) => Set<string>) => setExpanded((cur) => (teamExpandedPeople = update(cur)));
    const toggleRow = React.useCallback((pubkey: string) => setExpandedPeople((cur) => {
      const next = new Set(cur);
      if (!next.delete(pubkey)) next.add(pubkey);
      return next;
    }), []);
    const [view, setView] = React.useState<TeamView>({ loading: true });
    const [nonce, setNonce] = React.useState(0);
    const [picking, setPicking] = React.useState<string[] | null>(null);
    const [action, setAction] = React.useState({ busy: false, error: "" });
    const [mode, setMode] = React.useState(""); // "live" (relay subscription) | "polling" | ""
    const [now, setNow] = React.useState(() => Date.now());
    // Older Buzz passed the relay session as a page prop (untyped); every member used is checked first.
    const session = (pageProps?.session && typeof pageProps.session === "object" ? pageProps.session as RelaySession : undefined) ?? getSession();
    const viewer = session?.viewer;
    const viewRef = React.useRef(view);
    viewRef.current = view;
    // Full loads (first load, Refresh, a changed hidden-agents list). After the first load the table stays:
    // a reload shows "Updating…" in the status slot and keeps every unchanged row object.
    React.useEffect(() => {
      let live = true;
      setView((v) => ({ ...v, loading: true, refreshError: "" }));
      loadTeam(session, validRows).then(
        (result) => { if (live) setView((v) => (result.error && v.rows ? { ...v, loading: false, refreshError: result.error }
          : { loading: false, ...result, ...(result.rows && v.rows ? { rows: mergeTeamRows(v.rows, result.rows) } : {}) })); },
        (e: unknown) => { if (live) setView((v) => (v.rows ? { ...v, loading: false, refreshError: errText(e) } : { loading: false, error: errText(e) })); });
      return () => { live = false; };
    }, [nonce, session]);
    // Relative times tick once a minute, without refetching.
    React.useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 60000);
      return () => clearInterval(t);
    }, []);
    // Live updates after the first load: a relay subscription when the session offers one, else a
    // background poll every 60 s while the page is visible (only reports newer than the newest held).
    // Identity changes require a fresh join against the signed roster, including previously excluded keys.
    const loaded = Boolean(view.rows);
    React.useEffect(() => {
      if (!loaded || !session) return undefined;
      let stopped = false;
      const authorities = [...new Set([session.workflowAuthority, session.relayAuthor].filter(isHex))];
      const listAuthors = [...new Set([...(viewRef.current.admins ?? []), ...authorities])];
      const members = view.memberKeys ?? [];
      // Set by the first load (loaded), which this effect waits for.
      const since = Math.floor(Number(viewRef.current.loadedAt) / 1000) - 60;
      const filters: RelayFilter[] = [{ kinds: [STATUS_KIND], "#d": [STATUS_D], limit: 500 }];
      if (listAuthors.length) filters.push({ kinds: [STATUS_KIND], "#d": [NOT_PEOPLE_D], authors: listAuthors, since });
      if (authorities.length) filters.push({ kinds: [ROSTER_KIND, ARCHIVED_KIND, CHANNEL_MEMBERS_KIND], authors: authorities, since });
      for (let i = 0; i < members.length; i += 100) {
        const batch = members.slice(i, i + 100);
        filters.push({ kinds: [PROFILE_KIND, AGENT_PROFILE_KIND], authors: batch, since },
          { kinds: [MANAGED_AGENT_KIND], "#d": batch, since });
      }
      // Feed snapshots replay events. Overlap the initial read so a profile published in the
      // same second as enrollment is picked up, but reload only once per signed change.
      const seen = new Set<string>();
      const applyEvents = (events: readonly RelayEvent[]) => {
        if (stopped) return;
        let reload = false;
        for (const e of events) {
          if (!e?.id || seen.has(e.id) || e.created_at < since) continue;
          if (e.kind === STATUS_KIND && !hasOwnerAttestation(e) &&
              !e.tags?.some((t) => t[0] === "d" && t[1] === NOT_PEOPLE_D)) continue;
          seen.add(e.id);
          reload = true;
        }
        if (reload) { setNonce((n) => n + 1); return; }
        setView((v) => {
          const { team, changed } = applyStatusEvents(v, events, validRows, Date.now());
          return changed.length ? { ...v, ...team } : v;
        });
      };
      let feed: ReturnType<RelaySession["observe"]> | undefined;
      // Buzz reads these filters without a limit (RelayFilter), which the SDK's ReadFilter requires.
      try { feed = typeof session.observe === "function" ? session.observe(filters as ReadFilter[]) : undefined; } catch { feed = undefined; }
      if (feed && typeof feed.subscribe === "function" && typeof feed.snapshot === "function") {
        setMode("live");
        let off: (() => void) | undefined;
        const live = feed;
        try { off = live.subscribe(() => applyEvents(live.snapshot()?.events ?? [])); } catch {}
        try { void feed.refresh?.(); } catch {}
        return () => { stopped = true; try { off?.(); } catch {} try { live.dispose?.(); } catch {} };
      }
      setMode("polling");
      let pollSince = since;
      const poll = async () => {
        if (stopped || globalThis.document?.visibilityState === "hidden") return;
        const started = Math.floor(Date.now() / 1000);
        try {
          applyEvents(await readConfirmed(session, filters.map((f) => ({ ...f, since: pollSince }))));
          pollSince = started - 60;
        } catch { /* the next poll or Refresh retries */ }
      };
      const t = setInterval(() => { void poll(); }, 60000);
      return () => { stopped = true; clearInterval(t); };
    }, [session, loaded, view.memberKeys?.join(","), view.admins?.join(",")]);
    const model = view.rows && !view.error ? teamStatusModel(view, viewer) : null;
    const openPanel = () => { setAction({ busy: false, error: "" }); setPicking(model?.hidden.map((p) => p.pubkey) ?? null); };
    async function saveAgents() {
      const change = hideAgentsChange(model?.hidden.map((p) => p.pubkey) ?? [], picking ?? []);
      if (!change.hide.length && !change.show.length) { setPicking(null); return; }
      setAction({ busy: true, error: "" });
      const error = await publishNotPeople(session, notPeopleChange(view, viewer ?? "", change));
      setAction({ busy: false, error });
      if (!error) { setPicking(null); setNonce((n) => n + 1); }
    }
    const toolbar = h("div", { "data-el-toolbar": "team" },
      h("span", { role: "status", "aria-live": "polite", "data-el-toolbar-summary": "" },
        model ? model.summary : view.error ? "Could not load" : "Loading…"),
      h("div", { "data-el-toolbar-actions": "" },
        h("button", { ...button(), "data-el-action": "refresh", disabled: !!view.loading, "aria-busy": view.loading || undefined, onClick: () => setNonce((n) => n + 1) }, "Refresh"),
        h("small", { "data-el-last-checked": "", ...(view.refreshError ? { title: view.refreshError } : {}) },
          !view.rows ? "" : view.loading ? "Updating…" : view.refreshError ? "Could not refresh"
            : mode === "live" ? "Live" : view.loadedAt ? `Loaded ${ageText(view.loadedAt, now)}` : "")));
    let body: ReactNode = null;
    if (view.error) body = h("p", { role: "alert" }, view.error);
    else if (!model) body = h("p", { "data-el-muted": "" }, "Loading team status…");
    else {
      const small = { ...button(), "data-el-size": "sm", disabled: action.busy };
      const picked = new Set(picking ?? []);
      const toggle = (pk: string) => setPicking((cur) => (cur?.includes(pk) ? cur.filter((x) => x !== pk) : [...(cur ?? []), pk]));
      const choices = [...model.hidden, ...model.candidates];
      const panel = picking ? h("fieldset", { "data-el-section": "hide-agents" },
        h("legend", null, "Which of these are agents?"),
        h("p", { "data-el-muted": "" }, `Checked identities are hidden from Team status for everyone. Uncheck one to show it again.${view.counts?.bots ? " Agents Buzz already marks are hidden automatically and are not listed." : ""}`),
        choices.length
          ? h("ul", { "aria-label": "Team members" }, choices.map((p) => h("li", { key: p.pubkey },
              h("label", null,
                h("input", { type: "checkbox", "data-el-agent-choice": p.pubkey, checked: picked.has(p.pubkey), disabled: action.busy, onChange: () => toggle(p.pubkey) }),
                h(Avatar, { row: p, session }),
                h("span", null, p.name)))))
          : h("p", { "data-el-muted": "" }, "Nobody to choose from."),
        h("div", { "data-el-notice-actions": "" },
          h("button", { ...button(true), disabled: action.busy, "aria-busy": action.busy || undefined, "data-el-action": "save-agents", onClick: () => void saveAgents() }, "Save"),
          h("button", { ...button(), disabled: action.busy, "data-el-action": "cancel-agents", onClick: () => { setPicking(null); setAction({ busy: false, error: "" }); } }, "Cancel"))) : null;
      const allExpanded = model.rows.length > 0 && model.rows.every((row) => expanded.has(row.pubkey));
      body = h(React.Fragment, null,
        h("div", { "data-el-team-note": "" },
          view.rosterAvailable
            ? h("p", { "data-el-muted": "" }, "Status counts the team plugins only; optional plugins are shown for information.")
            : h("p", { role: "alert" }, `The member list could not be read (${view.rosterNote}), so this lists only people whose EL Hub has reported. Members without EL Hub are not shown.`),
          model.rows.length
            ? h("button", { ...button(), "data-el-size": "sm", "data-el-team-expand-all": allExpanded ? "collapse" : "expand",
                onClick: () => setExpandedPeople(() => new Set(allExpanded ? [] : model.rows.map((row) => row.pubkey))) }, allExpanded ? "Collapse all" : "Expand all")
            : null),
        view.botNote ? h("p", { role: "status" }, view.botNote) : null,
        view.notPeopleNote ? h("p", { role: "status" }, view.notPeopleNote) : null,
        model.rows.length
          ? h("table", { "data-el-team-table": "", "aria-label": "Team status" },
              h("colgroup", null, h("col", { "data-el-col": "name" }), h("col", { "data-el-col": "status" }), h("col", { "data-el-col": "mobile" }), h("col", { "data-el-col": "linear" }), h("col", { "data-el-col": "details" }), h("col", { "data-el-col": "updated" })),
              h("thead", null, h("tr", null, ["Name", "Status", "Mobile", "Linear", "Details", "Last update"].map((c) => h("th", { key: c, scope: "col" }, c)))),
              h("tbody", null, model.rows.map((row) => h(TeamRow, { key: row.pubkey, row, session, minute: Math.floor(now / 60000), expanded: expanded.has(row.pubkey), onToggle: toggleRow }))))
          : h("p", { "data-el-muted": "" }, "Nobody to show yet."),
        model.rows.length ? h("p", { "data-el-muted": "" }, MOBILE_COLUMN_NOTE) : null,
        model.rows.length ? h("p", { "data-el-muted": "" }, LINEAR_COLUMN_NOTE) : null,
        h("p", { "data-el-agents": "" },
          h("span", null, model.agentsLine),
          model.canManage && model.hidden.length && !picking ? h(React.Fragment, null, h("span", { "aria-hidden": "true" }, "·"),
            h("button", { ...small, "data-el-action": "manage-agents", onClick: openPanel }, "Manage")) : null),
        model.canManage && !picking ? h("p", { "data-el-agents": "" }, "Agents showing up here?",
          h("button", { ...small, "data-el-action": "hide-agents", onClick: openPanel }, "Hide agents")) : null,
        panel,
        action.error ? h("p", { role: "alert" }, action.error) : null);
    }
    return h("section", { "data-el-section": "team-status", "aria-labelledby": "el-hub-team-title" },
      h("h2", { id: "el-hub-team-title", "data-el-section-title": "" }, "Team status"),
      toolbar,
      body);
  }

  // ---- Navigation, Readiness, setup report (moved from Setup) ----
  const getNavigation = () => service(ctx, "navigation");
  const getRelay = () => service(ctx, "relay");
  /** Opens a Buzz destination; resolves to "" when it opened, else a sentence for the person. */
  async function openTarget(target: HubOpenTarget, label: string) {
    const nav = getNavigation();
    if (typeof nav?.open !== "function") return `Buzz could not open ${label} from here.`;
    try {
      // The vendored SDK's OpenTarget predates Buzz's "plugin" target (PluginTarget), which checkDestination may build.
      const result: Readonly<{ status: string; reason?: string }> = await nav.open({ version: 1, ...target } as OpenTarget);
      return result?.status === "opened" ? "" : result?.reason ? `Buzz could not open ${label}: ${result.reason}.` : `Buzz could not open ${label}.`;
    } catch (e) {
      return `Buzz could not open ${label}: ${errText(e)}`;
    }
  }
  /** The relay scope (`origin:viewer`) when it belongs to the signed-in viewer, else null. */
  const relayScope = () => {
    try {
      const snap = getRelay()?.snapshot?.();
      const viewer = snap?.session?.viewer;
      return typeof snap?.scope === "string" && isHex(viewer) && snap.scope.endsWith(":" + viewer) ? { scope: snap.scope, viewer } : null;
    } catch {
      return null;
    }
  };
  const checkDestination = (t: ReadinessTarget): HubOpenTarget => {
    if ("settings" in t) return { kind: "settings", section: t.settings };
    const s = relayScope();
    return t.params && s
      ? { kind: "plugin", pluginId: t.pluginId, pageId: t.pageId, params: t.params, scope: { communityOrigin: s.scope.slice(0, -(s.viewer.length + 1)), viewer: s.viewer } }
      : { kind: "page", pluginId: t.pluginId, pageId: t.pageId };
  };
  const readObservations = (scope: string | undefined, now: number) => {
    const read = (id: string) => {
      if (!scope) return null;
      try { return parseObservation(globalThis.sessionStorage?.getItem(`${READINESS_KEY}:${id}:${scope}`), now); } catch { return null; }
    };
    return { machine: read("machine"), roles: read("roles"), linear: read("linear") };
  };
  const CHECK_CHIP: Readonly<Partial<Record<string, readonly [string, string]>> & Record<"unknown", readonly [string, string]>> = { ready: ["success", "Ready"], attention: ["warning", "Needs attention"], unavailable: ["warning", "Unavailable"], stale: ["warning", "Check again"], unknown: ["outline", "Not checked"] };

  /** Credentials and local services, read from what Operator, Provision, Linear and the theme record. */
  function Readiness() {
    const { statuses } = useStore();
    const [, tick] = React.useState(0);
    const [notice, setNotice] = React.useState("");
    React.useEffect(() => {
      const changed = () => tick((n) => n + 1);
      const stops: (() => void)[] = [];
      try {
        globalThis.addEventListener?.("el-readiness-changed", changed);
        globalThis.document?.addEventListener?.("visibilitychange", changed);
        stops.push(() => { globalThis.removeEventListener?.("el-readiness-changed", changed); globalThis.document?.removeEventListener?.("visibilitychange", changed); });
        const Observer = globalThis.MutationObserver;
        if (Observer && globalThis.document?.documentElement) {
          const observer = new Observer(changed);
          observer.observe(globalThis.document.documentElement, { attributes: true, attributeFilter: ["data-el-buzz-theme-status"] });
          stops.push(() => observer.disconnect());
        }
        const off = getRelay()?.subscribe?.(changed);
        if (typeof off === "function") stops.push(off);
      } catch {}
      return () => { for (const stop of stops) { try { stop(); } catch {} } };
    }, []);
    const now = Date.now();
    let themeStatus: string | null = null;
    try { themeStatus = globalThis.document?.documentElement?.getAttribute?.("data-el-buzz-theme-status") ?? null; } catch {}
    const checks = readinessChecks({ statuses, observations: readObservations(relayScope()?.scope, now), themeStatus });
    const nextChange = Math.min(...checks.map((c) => c.age?.changesAt ?? Infinity));
    React.useEffect(() => {
      if (!Number.isFinite(nextChange)) return undefined;
      const t = setTimeout(() => tick((n) => n + 1), Math.max(1000, nextChange - Date.now()));
      return () => clearTimeout(t);
    }, [nextChange]);
    if (!checks.length) return null;
    const attention = checks.some((c) => c.state !== "ready" && c.state !== "unknown");
    return h("details", { "data-el-section": "readiness", open: attention || undefined },
      h("summary", null, `Readiness · ${readinessSummary(checks)}`),
      h("p", null, "Credentials and local services the plugins need. Each check runs in its own plugin."),
      h("ul", { "aria-label": "Readiness checks" }, checks.map((check) => {
        const [tone, label] = CHECK_CHIP[check.state] ?? CHECK_CHIP.unknown;
        return h("li", { key: check.id, "data-check": check.id },
          h("div", null,
            h("h2", null, check.title, " ", h("span", { "data-el-badge": tone }, label)),
            h("p", null, check.summary),
            h("p", null, check.owner, check.age ? ` · Last checked ${check.age.label}` : "")),
          h("button", { ...button(), onClick: async () => setNotice(await openTarget(checkDestination(check.target), check.action)) }, check.action));
      })),
      notice && h("p", { role: "alert" }, notice));
  }

  function SetupReport({ extraLines = () => [] }: { extraLines?: () => string[] }) {
    const { statuses, details, checker } = useStore();
    const [channel, setChannel] = React.useState("");
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const [busy, setBusy] = React.useState(false);
    const session = getSession();
    const list = (() => { try { return session?.channels?.list?.()?.channels ?? []; } catch { return []; } })();
    const text = setupReportText({ host: communityHost(getRelay()?.snapshot?.()), viewer: session?.viewer, rows: validRows, statuses, details, checker, generatedAt: new Date().toISOString(), extra: extraLines() });
    const copy = async () => {
      try { await globalThis.navigator.clipboard.writeText(text); setNotice({ kind: "status", text: "Setup report copied." }); } catch (e) { setNotice({ kind: "alert", text: `Could not copy: ${errText(e)}` }); }
    };
    const send = async () => {
      if (!channel) return setNotice({ kind: "alert", text: "Choose a channel first." });
      setBusy(true);
      // Send shows only when session.messages.send is a function.
      try { await session?.messages.send(channel, text); setNotice({ kind: "status", text: "Setup report sent to the channel." }); } catch (e) { setNotice({ kind: "alert", text: `Could not send: ${errText(e)}` }); } finally { setBusy(false); }
    };
    return h("details", { "data-el-section": "report" },
      h("summary", null, "Share a setup report"),
      h("p", null, "Plugin names, install and update states only. Nothing is sent until you choose Send."),
      h("pre", { "aria-label": "Setup report preview" }, text),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("button", { ...button(), onClick: copy }, "Copy report"),
        typeof session?.messages?.send === "function" && h(React.Fragment, null,
          h("select", { "aria-label": "Channel for the report", value: channel, onChange: (e: ChangeEvent<HTMLSelectElement>) => setChannel(e.target.value) },
            h("option", { value: "" }, "Choose a channel…"),
            list.filter((c) => c?.id && c.channelType !== "dm").map((c) => h("option", { key: c.id, value: c.id }, c.name || c.id))),
          h("button", { ...button(), disabled: busy, onClick: send }, busy ? "Sending…" : "Send report"))),
      notice && h("p", { role: notice.kind }, notice.text));
  }

  /**
   * Opens Buzz's Manage plugins at one plugin so the person can delete it. Buzz gives plugins no remove
   * call (upstream PluginInstaller has none); "" when it opened, else the failure sentence.
   */
  const openRemove = (id: string, name: string) => openTarget({ kind: "settings", section: "plugins", pluginId: id }, `${name} in Manage plugins`);
  /**
   * The one uninstall path (retired Remove, a row's Uninstall, Set me up's remove step): opens the plugin
   * in Settings → Plugins and returns the line to show. The row flips to Not installed by itself through
   * subscribeInstallationStatus once the person deletes it there.
   */
  async function openUninstall(id: string, name: string) {
    const failed = await openRemove(id, name);
    return failed ? `${failed} ${removeSteps(name)}` : `Opened ${name} in Settings. Choose ⋯ → Delete, then Delete plugin.`;
  }
  /** Buzz's own action menu (ui.Menu, newer hosts), or null. */
  const hostMenu = () => { try { const m = service(ctx, "ui")?.Menu; return typeof m === "function" ? m : null; } catch { return null; } };

  /** "No longer used: remove it" for every retired plugin still installed here. */
  function RetiredRows() {
    const { retired } = useStore();
    const [opened, setOpened] = React.useState<Record<string, string>>({});
    if (!retired.length) return null;
    return h("ul", { "aria-label": "Plugins no longer used", "data-el-section": "retired" }, retired.map((id) => {
      const r = RETIRED.find((x) => x.id === id);
      // Never: retired lists installed ids of RETIRED (installedRetired). Reading r.name would throw here too.
      if (!r) throw new TypeError(`${id} is not a retired plugin`);
      const note = opened[id];
      return h("li", { key: id, "data-plugin": id },
        h("div", null,
          h("h2", null, r.name, " ", h("span", { "data-el-badge": "warning" }, "No longer used: remove it")),
          h("p", { id: `retired-${id}` }, r.reason),
          h("p", { role: "status" }, note === undefined ? removeSteps(r.name) : note)),
        h("div", { "data-el-row-action": "" },
          h("button", { ...button(), "data-el-action": "remove", "aria-label": `Remove ${r.name}`, "aria-describedby": `retired-${id}`,
            onClick: async () => { const line = await openUninstall(id, r.name); setOpened((o) => ({ ...o, [id]: line })); } }, "Remove")));
    }));
  }

  // ---- Set me up runner: one step at a time, each through Buzz's own review; stops on cancel ----
  // run: { status: "idle" | "running" | "remove" | "done" | "stopped" | "failed", steps, index, message }
  let run: SetupRun = { status: "idle", steps: [], index: 0, message: "" };
  const runListeners = new Set<() => void>();
  const subscribeRun = (fn: () => void) => { runListeners.add(fn); return () => runListeners.delete(fn); };
  const setRun = (patch: Partial<SetupRun>) => { run = { ...run, ...patch }; for (const fn of [...runListeners]) { try { fn(); } catch {} } };
  let stopRequested = false;
  let removeChoice: ((value: "removed" | "next" | "stop") => void) | null = null; // resolves the wait on a remove step: "next" | "stop"
  // An update that installs by itself (updateOffer waits: a new preview's updater not published yet, a
  // version not in the team policy yet, a failure EL Hub retries) is no step: there is nothing to review.
  const updatesByItself = (id: string) => offerFor([id], { candidate: !!state.details[id]?.latest }).waits;
  const allSteps = () => setupQueue({ rows, statuses: state.statuses, details: state.details, retired: state.retired });
  const currentSteps = () => allSteps().filter((step) => step.kind !== "update" || !updatesByItself(step.id));

  /** Waits until a retired plugin is gone, or the person chooses Continue or Stop. */
  function waitForRemoval(id: string) {
    return new Promise<"removed" | "next" | "stop">((resolve) => {
      const stops: (() => void)[] = [];
      const done = (value: "removed" | "next" | "stop") => { for (const s of stops.splice(0)) { try { s(); } catch {} } removeChoice = null; resolve(value); };
      removeChoice = done;
      const check = () => { if (readStatus(getInstaller(), id) === "absent") done("removed"); };
      try { const off = getInstaller()?.subscribeInstallationStatus?.(id, check); if (typeof off === "function") stops.push(off); } catch {}
      check();
    });
  }

  async function runStep(step: SetupStep): Promise<StepOutcome> {
    const installer = getInstaller();
    if (step.kind === "install") {
      if (readStatus(installer, step.id) === "installed") return "done";
      let outcome: unknown = "unavailable";
      try { if (typeof installer?.requestInstall === "function") outcome = await installer.requestInstall(step.source); } catch {}
      if (outcome === "installed" || outcome === "updated") return "done";
      if (outcome === "cancelled") return "cancelled";
      return { failed: INSTALL_HINT + step.source.path + "." };
    }
    if (step.kind === "update") {
      if (state.details[step.id]?.update !== "available") return "done";
      const r = await requestUpdates([step.id], step.id);
      const outcome = updateStepOutcome(r);
      // The row's cancel note (which address the next press uses) belongs in Set me up's message too.
      return outcome === "cancelled" && r?.note ? { cancelled: r.note } : outcome;
    }
    if (readStatus(installer, step.id) !== "installed") return "done";
    const line = await openUninstall(step.id, step.name);
    setRun({ status: "remove", message: `${line} EL Hub continues when it is gone.` });
    const choice = await waitForRemoval(step.id);
    setRun({ status: "running", message: "" });
    return choice === "stop" ? "cancelled" : "done";
  }

  async function setMeUp() {
    if (run.status === "running" || run.status === "remove") return;
    refresh();
    const steps = currentSteps();
    stopRequested = false;
    if (!steps.length) {
      // The rest are updates that install by themselves, or ones Buzz's review left as they were (settled).
      const left = allSteps();
      const settled = left.filter((step) => settledNow([step.id]).length).map((step) => step.name);
      const byItself = left.length - settled.length;
      return setRun({ status: "done", steps, index: 0, message: !left.length ? "Nothing to do: every team plugin is installed and up to date."
        : !settled.length ? "Nothing to review now: the remaining updates install by themselves."
        : `Nothing to review now${byItself ? `: ${byItself === 1 ? "one update installs by itself" : `${byItself} updates install by themselves`}` : ""}. ${settledText(settled)}` });
    }
    setRun({ status: "running", steps, index: 0, message: "" });
    const waiting: string[] = [];
    for (let i = 0; i < steps.length; i++) {
      if (stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped before step ${progressText(i, steps.length)}.` });
      setRun({ status: "running", index: i, message: "" });
      let result: StepOutcome;
      try { result = await runStep(steps[i]); } catch (e) { result = { failed: errText(e) }; }
      const r = typeof result === "string" ? undefined : result;
      refresh();
      if (result === "cancelled" || r?.cancelled || stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped at ${progressText(i, steps.length)}: ${stepLabel(steps[i])} was not finished.${r?.cancelled ? ` ${r.cancelled}` : ""} Choose Set me up to continue.` });
      if (r?.waiting) { waiting.push(`${steps[i].name}: ${r.waiting}`); continue; }
      if (r?.stopped) return setRun({ status: "stopped", index: i, message: `${stepLabel(steps[i])}: ${r.stopped} Then choose Set me up to continue.` });
      if (r?.failed) return setRun({ status: "failed", index: i, message: `${stepLabel(steps[i])}: ${r.failed}` });
    }
    const finished = steps.length - waiting.length;
    setRun({ status: "done", index: steps.length, message: waiting.length
      ? `Done: ${finished} of ${steps.length} steps finished; the rest update by themselves. ${waiting.join(" ")}`
      : `Done: ${steps.length} step${steps.length === 1 ? "" : "s"} finished.` });
  }

  function stopSetup() {
    stopRequested = true;
    if (activeQueue) { try { activeQueue.updates?.cancelQueue?.(activeQueue.id); } catch {} }
    if (removeChoice) removeChoice("stop");
  }

  // A result (stopped, failed, done) describes the statuses it saw; any later change makes it stale.
  onStatusesChanged = () => {
    if (run.status !== "idle" && run.status !== "running" && run.status !== "remove") setRun({ status: "idle", steps: [], index: 0, message: "" });
  };
  const useRun = () => React.useSyncExternalStore(subscribeRun, () => run, () => run);

  /** The one primary action, in the toolbar's action group. Same place and size while it runs. */
  function SetMeUpButton() {
    useStore();
    React.useSyncExternalStore(subscribeSilent, () => silentLast, () => silentLast);
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    if (!busy && !pending.length) return null;
    const count = busy ? r.steps.length : pending.length;
    return h("button", { ...button(true), "data-el-action": "set-me-up", disabled: busy, "aria-busy": busy || undefined,
      title: `Installs, updates and removals one at a time. Each opens Buzz's review${pending.length ? `: ${pending.map(stepLabel).join(", ")}` : ""}.`,
      onClick: () => { void setMeUp(); } }, actionIcon("M1 4l2 2 3-4M8 4h6M1 11l2 2 3-4M8 11h6"), `Set me up (${count} step${count === 1 ? "" : "s"})`);
  }

  /** Set me up progress or its result, as a page notice. A stale result clears itself; Dismiss hides it. */
  function SetMeUpNotice() {
    useStore();
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    const step = r.steps[r.index];
    if (!busy && (r.status === "idle" || !r.message || (!pending.length && r.status !== "done"))) return null;
    const text = busy
      ? `Step ${progressText(r.index, r.steps.length)}: ${step ? stepLabel(step) : ""}. ${r.status === "remove" ? r.message : "Review it in Buzz."}`.trim()
      : r.message;
    return h("div", { "data-el-notice": r.status === "failed" ? "alert" : "", "data-el-section": "set-me-up", role: "group", "aria-label": "Set me up" },
      h("p", { role: r.status === "failed" ? "alert" : "status", "aria-live": "polite" }, text),
      h("div", { "data-el-notice-actions": "" },
        r.status === "remove" && h("button", { ...button(), "data-el-action": "removed-continue", onClick: () => removeChoice?.("next") }, "Continue"),
        busy
          ? h("button", { ...button(), "data-el-action": "stop-setup", onClick: stopSetup }, "Stop")
          : h("button", { ...button(), "data-el-action": "dismiss-setup", "aria-label": "Dismiss the Set me up result", onClick: () => setRun({ status: "idle", steps: [], index: 0, message: "" }) }, "Dismiss")));
  }

  /** Settings → Plugins → Manage plugins (where "Recommended by" sources show), and Browse channels. */
  function MoreLinks() {
    const [notice, setNotice] = React.useState("");
    if (typeof getNavigation()?.open !== "function") return h("p", { style: muted }, "Manage plugins: Settings → Plugins → Manage plugins.");
    return h("footer", { "data-el-hub-footer": "" },
      h("button", { ...button(), "data-el-action": "manage-plugins", onClick: async () => setNotice(await openTarget({ kind: "settings", section: "plugins" }, "Manage plugins")) }, "Manage plugins"),
      h("button", { ...button(), "data-el-action": "browse-channels", onClick: async () => setNotice(await openTarget({ kind: "page", pluginId: PLUGIN_ID, pageId: CHANNELS_PAGE_ID }, "Browse channels")) }, "Browse channels"),
      notice && h("p", { role: "alert" }, notice));
  }

  /** Catalog ids (team and optional) that Buzz lists with an update. */
  const outdatedIds = (statuses: Statuses, details: Details) =>
    validRows.filter((r) => statuses[r.id] === "installed" && (details[r.id]?.update === "available" || details[r.id]?.update === "pinned") && updatable(r.id)).map((r) => r.id);

  /** Update all (N): one requestUpdates for every out-of-date plugin. Hidden below two. */
  function UpdateAll() {
    const { statuses, details } = useStore();
    const u = useUpdates();
    const ids = outdatedIds(statuses, details);
    const running = u.scope === "all";
    if (!running && ids.length < 2) return null;
    // Secondary: Set me up is the one primary action. Same place and size while it runs.
    return h("button", { ...button(), "data-el-action": "update-all", disabled: u.busyIds.length > 0, "aria-busy": running || undefined,
      onClick: () => { void requestUpdates(ids, "all"); } }, running ? "Updating…" : `Update all (${ids.length})`);
  }

  /** No updater for this Buzz version: an informational line above the plugin list (Update still works). */
  function SilentNotice() {
    const silent = React.useSyncExternalStore(subscribeSilent, () => silentLast, () => silentLast);
    if (!silent?.unsupported) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "silent-updates", role: "group", "aria-label": "Automatic updates" },
      h("p", { role: "status" }, unsupportedBuzzText(silent.unsupported.version, silent.unsupported.stable, silent.unsupported.newest)));
  }

  /** Update all's status line, below the toolbar. Dismiss hides it. */
  function UpdateAllNotice() {
    const { statuses, details } = useStore();
    const u = useUpdates();
    const note = u.notes.all;
    if (!note || (u.scope !== "all" && !outdatedIds(statuses, details).length)) return null;
    return h("div", { "data-el-notice": "", "data-el-section": "updates", role: "group", "aria-label": "Update all" },
      h("p", { role: "status", "aria-live": "polite" }, note),
      u.scope !== "all" && h("div", { "data-el-notice-actions": "" },
        h("button", { ...button(), "data-el-action": "dismiss-updates", onClick: () => setUpdateNote("all", "") }, "Dismiss")));
  }

  function HubPage(props: Fields) {
    const { statuses, details } = useStore();
    const { installed, missing, unknown, outdated, pinned, remove } = counts();
    // Set me up is the prominent action; a row's own button is prominent only when Set me up has no step for it.
    const first = currentSteps().length ? undefined : teamRows.find(row => row.ok && row.source && statuses[row.id] === "absent");
    const required = teamRows.filter((r) => r.ok).length;
    const pluginList = (list: readonly CatalogRow[], label: string) => h("ul", { "aria-label": label },
      list.map((row, i) => h(PluginRow, { key: (row.ok ? row.id : undefined) ?? i, row, status: row.ok ? statuses[row.id] : undefined, detail: row.ok ? details[row.id] : undefined, first: row === first })));
    const silent = React.useSyncExternalStore(subscribeSilent, () => silentLast, () => silentLast);
    // One sentence for every row that is behind: what is really happening and the one action that works, or
    // that there is nothing to do (updateOffer, from the last silent run).
    // A plugin Buzz lists an update for itself: Update opens Buzz's own review for it.
    const behindRows = teamRows.filter((r): r is ValidRow => r.ok && statuses[r.id] === "installed" && (details[r.id]?.update === "available" || details[r.id]?.update === "pinned"));
    const buzzOffers = behindRows.some((r) => !!details[r.id]?.latest);
    const behind = behindRows.filter((r) => !details[r.id]?.latest);
    const behindOffer = behind.length ? offerFor(behind.map((r) => r.id)) : null;
    const updateHeader = [buzzOffers && "Choose Update to review the newer version in Buzz. ", behindOffer && `${behindOffer.text} `].filter(Boolean).join("");
    // Title and description on top; below, one toolbar: the summary on the left and a right-aligned
    // action group. Same placement in every state and width.
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, styles),
      h("header", { "data-el-page-header": "", "data-el-hub-header": "" },
        h("div", null,
          h("h1", { "data-el-page-title": "" }, "EL Hub"),
          h("p", { "data-el-page-description": "" },
            missing > 0 && "Choose Install, review access in Buzz, then return here for the next plugin. ",
            updateHeader,
            remove > 0 && "Remove the plugins we no longer use. ",
            unknown > 0 && "Check unknown entries in Settings → Plugins → Manage plugins.",
            installed === required && outdated === 0 && pinned === 0 && remove === 0 && "All team plugins are installed. Readiness below checks credentials and local services."))),
      h("div", { "data-el-toolbar": "plugins" },
        h("div", null,
          h("div", { role: "status", "data-el-toolbar-summary": "" },
            installed + " of " + required + " installed",
            h("span", { "data-el-muted": "" }, (outdated > 0 ? " · " + outdated + " to update" : "") + (pinned > 0 ? " · " + pinned + (pinned === 1 ? " old version" : " old versions") : ""))),
          h(LastChecked, null)),
        h("div", { "data-el-toolbar-actions": "" },
          h(SetMeUpButton, null),
          h(UpdateAll, null),
          unknown > 0 && h("button", { ...button(), "data-el-action": "check-again", onClick: refresh }, "Check again"),
          h(UpdateCheck, null))),
      h(SilentNotice, null),
      h(SetMeUpNotice, null),
      h(UpdateAllNotice, null),
      h("section", { "data-el-plugin-group": "team", "aria-labelledby": "el-hub-team-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-team-plugins" }, "Team plugins"),
        pluginList(teamRows, "Team plugins")),
      extraRows.length > 0 && h("section", { "data-el-plugin-group": "optional", "aria-labelledby": "el-hub-optional-plugins" },
        h("h2", { "data-el-section-title": "", id: "el-hub-optional-plugins" }, "Optional"),
        h("p", { "data-el-section-note": "" }, "Not everyone needs these. Not counted above and not part of Set me up."),
        pluginList(extraRows, "Optional plugins")),
      h(RetiredRows, null),
      // Team status right after the plugin list; every collapsible/secondary section below it.
      h(TeamStatus, { pageProps: props }),
      h(Readiness, null),
      h(SetupReport, { extraLines: () => state.retired.map((id) => `Remove: ${RETIRED.find((r) => r.id === id)?.name ?? id} (${id}), no longer used`) }),
      h(Diagnostics, { pageProps: props }),
      h(MoreLinks, null));
  }

  function Badge() {
    useStore();
    const c = counts();
    const n = c.missing + c.outdated + c.pinned + c.remove;
    return n > 0 ? h("span", { "aria-label": summary(c) }, String(n)) : null;
  }

  // Browse channels (moved from Setup): reads the relay's open-channel directory, the same read Search
  // uses, so a new member can see and join channels without guessing names.
  const noSubscribe = () => () => {};
  const EMPTY_CONNECTION: Readonly<{ status: "unavailable"; scope?: undefined }> = Object.freeze({ status: "unavailable" });
  const EMPTY_CHANNELS: ChannelList = Object.freeze({ channels: Object.freeze([]) });
  const EMPTY_DIRECTORY: readonly DirectoryChannel[] = Object.freeze([]);
  const emptyConnection = () => EMPTY_CONNECTION;
  const emptyChannels = () => EMPTY_CHANNELS;
  const emptyDirectory = () => EMPTY_DIRECTORY;
  function ChannelsPage() {
    const relay = getRelay();
    const connection = React.useSyncExternalStore<RelaySnapshot | typeof EMPTY_CONNECTION>(relay?.subscribe ?? noSubscribe, relay?.snapshot ?? emptyConnection, relay?.snapshot ?? emptyConnection);
    const session = connection?.status === "ready" ? connection.session : null;
    const queries: ChannelQueries | null = session?.channels ?? null;
    const list = React.useSyncExternalStore<ChannelList>(queries?.subscribeList ?? noSubscribe, queries?.list ?? emptyChannels, queries?.list ?? emptyChannels);
    const browse = queries?.browseDirectory ?? queries?.openDirectory ?? emptyDirectory;
    const subscribeDirectory = React.useMemo(() => {
      if (!queries) return noSubscribe;
      return (listener: () => void) => {
        const offList = queries.subscribeList?.(listener);
        const offDirectory = queries.subscribeDirectory?.(listener);
        return () => { offList?.(); offDirectory?.(); };
      };
    }, [queries]);
    const directory = React.useSyncExternalStore(subscribeDirectory, browse, browse);
    const [read, setRead] = React.useState({ loading: false, done: false, partial: false, error: "" });
    const [attempt, setAttempt] = React.useState(0);
    const [counts, setCounts] = React.useState<Map<string, unknown> | null>(null);
    const [query, setQuery] = React.useState("");
    const [busy, setBusy] = React.useState("");
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const listReady = !list?.status || list.status === "ready";
    const supported = Boolean(queries?.readDirectory);
    React.useEffect(() => { queries?.ensureList?.(); }, [queries]);
    React.useEffect(() => {
      if (!queries?.readDirectory || !listReady) return undefined;
      const controller = new AbortController();
      setRead({ loading: true, done: false, partial: false, error: "" });
      queries.readDirectory({ signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted) setRead({ loading: false, done: true, partial: Boolean(result?.partial), error: "" }); },
        (error: unknown) => { if (!controller.signal.aborted) setRead({ loading: false, done: false, partial: false, error: errText(error) }); });
      return () => controller.abort();
    }, [queries, listReady, attempt]);
    // An access change empties a finished read's directory without ending the session: read it again.
    const stale = read.done && !read.loading && queries?.directoryComplete?.() === false;
    React.useEffect(() => { if (stale) setAttempt((v) => v + 1); }, [stale]);
    const directoryIds = React.useMemo(() => (directory ?? []).filter((c): c is DirectoryChannel & { id: string } => !!c?.id && !c.archived).map((c) => c.id), [directory]);
    const directoryKey = directoryIds.join(",");
    React.useEffect(() => {
      if (!queries?.readMemberCounts || read.loading || directoryIds.length === 0) return undefined;
      const controller = new AbortController();
      queries.readMemberCounts(directoryIds, { signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted && result?.counts) setCounts(new Map(result.counts)); }, () => {});
      return () => controller.abort();
    }, [queries, directoryKey, read.loading]);
    const joined = React.useMemo(() => joinedChannelIds(list), [list]);
    const rowsShown = React.useMemo(() => directoryRows(directory, joined, counts, query), [directory, joined, counts, query]);
    const allRows = React.useMemo(() => directoryRows(directory, joined, null), [directory, joined]);
    const unjoined = allRows.filter((r) => !r.joined).length;
    const scope = () => {
      const s = connection?.scope ?? "";
      const at = s.lastIndexOf(":");
      return at > 0 ? { communityOrigin: s.slice(0, at), viewer: s.slice(at + 1) } : null;
    };
    async function open(row: DirectoryRow) {
      setNotice(null);
      const sc = scope();
      if (!sc) return setNotice({ kind: "alert", text: `Buzz could not open ${row.name} from here. Search for it by name instead.` });
      const failed = await openTarget({ kind: "conversation", scope: sc, channelId: row.id }, row.name);
      if (failed) setNotice({ kind: "alert", text: failed });
    }
    async function join(row: DirectoryRow) {
      setNotice(null);
      const lifecycle = session?.channelLifecycle;
      if (!lifecycle?.available || typeof lifecycle.run !== "function") return setNotice({ kind: "alert", text: `This Buzz can't join from here. Open ${row.name} and use its Join button.` });
      setBusy(row.id);
      try {
        await lifecycle.run("join", row.id);
        queries?.refreshList?.();
        queries?.ensureList?.();
        setNotice({ kind: "status", text: `Joined ${row.name}.` });
      } catch (error) {
        setNotice(isFields(error) && error.name === "ChannelLifecycleUnconfirmed"
          ? { kind: "status", text: `Buzz sent the request to join ${row.name} but has not confirmed it yet. Check the sidebar in a moment before trying again.` }
          : { kind: "alert", text: `Could not join ${row.name}: ${errText(error)}` });
      } finally {
        setBusy("");
      }
    }
    let body: ReactNode;
    if (!session) body = h("p", { role: "status" }, "Connecting to the community…");
    else if (!supported) body = h("p", { role: "status" }, "This version of Buzz does not let plugins list channels. Use Search and type part of a channel's name.");
    else if (!listReady && (list.status === "error" || list.status === "unavailable")) {
      body = h("div", { role: "alert" }, "Buzz could not load your channels yet. ",
        h("button", { ...button(), onClick: () => { queries?.refreshList?.(); queries?.ensureList?.(); } }, "Try again"));
    } else if (read.error && rowsShown.length === 0) {
      body = h("div", { role: "alert" }, `Could not read the channel list: ${read.error} `, h("button", { ...button(), onClick: () => setAttempt((v) => v + 1) }, "Try again"));
    } else if (rowsShown.length === 0) {
      body = h("p", { role: "status" }, !read.done || stale || !listReady ? "Reading the channel list…" : query.trim() ? `No channel matches “${query.trim()}”.` : "This community has no open channels.");
    } else {
      body = h("ul", { "aria-label": "Channels" }, rowsShown.map((row) => h("li", { key: row.id, "data-joined": String(row.joined), "data-channel": row.id },
        h("div", null,
          h("h2", null, "#", row.name, " ", row.joined ? h("span", { "data-el-badge": "success" }, "Joined") : null),
          h("p", null, row.description || "No description."),
          typeof row.members === "number" ? h("p", null, row.members === 1 ? "1 member" : `${row.members} members`) : null),
        row.joined
          ? h("button", { ...button(), onClick: () => open(row) }, "Open")
          : h("div", { style: { display: "flex", gap: ".5rem", flexWrap: "wrap" } },
              h("button", { ...button(), disabled: Boolean(busy), onClick: () => open(row) }, "Preview"),
              h("button", { ...button(true), disabled: Boolean(busy), onClick: () => join(row) }, busy === row.id ? "Joining…" : "Join")))));
    }
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, styles),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, "Browse channels"),
        h("p", { "data-el-page-description": "" }, "Preview an open channel or join it to add it to your sidebar."))),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("input", { type: "search", placeholder: "Filter by name or description", "aria-label": "Filter channels", value: query, style: { flex: "1 1 16rem", minWidth: 0 }, onChange: (e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value) }),
        h("small", { style: muted, "aria-live": "polite" }, supported && session && read.done && listReady && !stale ? `${allRows.length} channels · ${unjoined} not joined${read.partial ? " · list may be incomplete" : ""}` : ""),
        supported && session ? h("button", { ...button(), disabled: read.loading, onClick: () => setAttempt((v) => v + 1) }, read.loading ? "Reading…" : "Refresh") : null),
      body,
      notice ? h("p", { role: notice.kind === "alert" ? "alert" : "status" }, notice.text) : null);
  }

  // hub_get_team_status: lets any Buzz agent answer "who hasn't installed the EL Hub plugins?" from chat.
  try { registerHubAgentTools(service(ctx, "agents")); } catch {}

  const page = { id: PAGE_ID, title: "EL Hub", component: HubPage, primary: true };
  // Preferred: an icon in the dock (the icon rail). Fall back for hosts that reject a field.
  const attempts = [
    { ...page, placement: "dock", icon: DOCK_ICON, badge: Badge },
    { ...page, badge: Badge },
    page,
  ];
  for (let i = 0; i < attempts.length; i++) {
    // placement "dock" is newer than the vendored SDK's Page; a host that rejects a field throws and the next attempt runs.
    try { ctx.pages.register(attempts[i] as Page); break; } catch (e) { if (i === attempts.length - 1) throw e; }
  }
  // A second page; a host that rejects it still has the main page.
  try { ctx.pages.register({ id: CHANNELS_PAGE_ID, title: "Browse channels", component: ChannelsPage }); } catch {}
}
