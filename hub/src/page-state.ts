// What the page shows for every catalog plugin, read from Buzz: install states and update verdicts, re-read live.
import type { HubRuntime } from "./runtime";
import type { CheckerSummary, Details, KeptVerdict, PluginDetail, Statuses } from "./types";
import { RETIRED, SELF_ID, TEAM_REPOSITORY } from "./catalog";
import { createSignal, stopAll } from "./runtime";
import { readSavedVerdict, updaterVerdictOf } from "./silent-updates";
import { countStatuses, installedRetired, readStatus } from "./status";
import { classifyInstallSource, readRevision, readSourceInfo, readUpdateSnapshot } from "./update-state";
import { ANNOUNCEMENT_POLL_MS, VERSION_KEY_PREFIX, bakedVersionOf, hubVersionListeners, pluginUpdateState, readAnnouncedVersion, trackVersionSince } from "./versions";

/** What the page shows for every catalog plugin, read from Buzz (readAll). */
export interface PageState {
  statuses: Statuses;
  details: Details;
  sourceDetails: boolean;
  retiredStatuses: Statuses;
  retired: string[];
  checker: CheckerSummary | null;
}

/** The page state, its listeners and what else runs when it changes. */
export interface PageStore {
  getState: () => PageState;
  subscribe: (fn: () => void) => () => boolean;
  /** Re-reads Buzz; when anything changed, tells the listeners, then onChange, onReportChange and onStatusesChanged. */
  refresh: () => void;
  useStore: () => PageState;
  /** The installed count, header, badge and reminders cover required plugins only. */
  counts: () => ReturnType<typeof countStatuses>;
  /** Reminders: re-check when a status arrives. */
  onChange: () => void;
  /** Team status reporter: send the report again. */
  onReportChange: () => void;
  /** Set me up: its result no longer describes the statuses. */
  onStatusesChanged: () => void;
}

/** True when Buzz lists a newer version (available) or an old copy the team's pin moved past (pinned). */
export const isBehind = (detail: PluginDetail | undefined) => detail?.update === "available" || detail?.update === "pinned";

export function createPageStore(hub: HubRuntime): PageStore {
  const { React, ctx, validRows, teamRows, getInstaller } = hub;
  // Store: installation status and update verdict per catalog id; listeners notified on change.
  // verdicts keeps each plugin's last "current" verdict ({ revision, update, at }) for this run only.
  const verdicts = new Map<string, KeptVerdict>();
  const updaterVerdictFor = (id: string, revision: string | undefined) => (hub.updaterRun
    ? updaterVerdictOf(hub.updaterRun, id, revision)
    : readSavedVerdict(id, { version: readAnnouncedVersion(id), policySha: hub.updaterPolicySha }));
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
        id: r.id, status, source: source.kind, origin: classifyInstallSource(source.details, TEAM_REPOSITORY, hub.track), revision,
        snapshot, previous: verdicts.get(r.id), now,
        version: readAnnouncedVersion(r.id), latestVersion: bakedVersionOf(r.id), updater: updaterVerdictFor(r.id, revision), updaterless: hub.updaterless,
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
  const stateKey = (s: PageState) => JSON.stringify([hub.track, validRows.map((r) => [s.statuses[r.id], s.details[r.id]]), s.retiredStatuses, s.checker]);
  let state = readAll();
  const changed = createSignal();
  const getState = () => state;
  const store: PageStore = {
    getState,
    subscribe: changed.subscribe,
    refresh: () => {
      const next = readAll();
      if (stateKey(next) === stateKey(state)) return;
      state = next;
      changed.notify();
      store.onChange();
      store.onReportChange();
      store.onStatusesChanged();
    },
    useStore: () => React.useSyncExternalStore(changed.subscribe, getState, getState),
    counts: () => countStatuses(teamRows, state.statuses, state.details, state.retired),
    onChange: () => {},
    onReportChange: () => {},
    onStatusesChanged: () => {},
  };
  const { refresh } = store;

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
    return () => { stopAll(stops); changed.clear(); };
  });
  return store;
}
