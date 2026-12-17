// What every part of EL Hub's apply shares: the context and React, the catalog rows, Buzz's services, listener sets,
// and what the updater's last run decided (written by the silent updater, read by the page state).
import type { Context } from "@buzz/author";
import type { BuzzServices } from "./buzz-services";
import type { HubInstaller, HubNotification, HubUi } from "./host-types";
import type { OutboxWatch } from "./outbox-watch";
import type { PageStore } from "./page-state";
import type { SilentUpdates } from "./silent-run";
import type { StatusReporter } from "./status-reporter";
import type { UpdateRequests } from "./update-requests";
import type { UpdaterVerdicts } from "./silent-updates";
import type { PluginTarget } from "./standard/host";
import type { CatalogRow, InstallSource, UpdateTrack, ValidRow } from "./types";
import { isMac } from "./approve";
import { CATALOG, PAGE_ID, PLUGIN_ID, TEAM_REPOSITORY } from "./catalog";
import { branchOf, policyTagOf, readUpdateTrack } from "./silent-constants";
import { fieldOf, hasFields } from "./standard/json";
import { localStorageOrUndefined } from "./standard/storage";
import { optionalRows, requiredRows } from "./status";
import { validateCatalog } from "./validation";

/** The services EL Hub reads that the SDK types (service), and the two it does not (untypedService). */
type ServiceName = "relay" | "host" | "navigation" | "notifications" | "agents";
type UntypedServiceName = "pluginInstaller" | "ui";

/** Buzz's registry entry for a service (ctx.reflect.get), when it has one that is set; unknown until checked. */
function registered(ctx: Context, name: ServiceName | UntypedServiceName): unknown {
  try {
    const s: unknown = ctx.reflect?.get?.(name);
    if (s) return s;
  } catch {}
  return undefined;
}

/** Optional or core service without listing it in inject, so a host lacking it cannot block activation. */
export function service<K extends ServiceName>(ctx: Context, name: K): Context[K] | undefined {
  // Buzz's service registry is untyped (reflect.get returns any): each of these services has the SDK's type.
  const s = registered(ctx, name) as Context[K] | undefined;
  if (s) return s;
  try { return ctx[name] ?? undefined; } catch { return undefined; }
}

/**
 * A service the SDK does not type (Buzz's plugin installer, its ui registry), read as service() reads one and kept
 * when it is an object or a function: every member EL Hub uses is optional and checked before use.
 */
export function untypedService(ctx: Context, name: "pluginInstaller"): HubInstaller | undefined;
export function untypedService(ctx: Context, name: "ui"): HubUi | undefined;
export function untypedService(ctx: Context, name: UntypedServiceName): HubInstaller | HubUi | undefined {
  let s = registered(ctx, name);
  if (!s) { try { s = fieldOf(ctx, name) ?? undefined; } catch { s = undefined; } }
  return hasFields(s) ? s : undefined;
}

/** A set of listeners: subscribe returns its unsubscribe; notify calls every listener, ignoring their errors. */
export interface Signal {
  subscribe: (fn: () => void) => () => boolean;
  notify: () => void;
  clear: () => void;
}

export function createSignal(): Signal {
  const listeners = new Set<() => void>();
  return {
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    notify: () => { for (const fn of [...listeners]) { try { fn(); } catch {} } },
    clear: () => listeners.clear(),
  };
}

/** Calls every stop function, ignoring their errors. */
export function stopAll(stops: readonly (() => void)[]) {
  for (const stop of stops) { try { stop(); } catch {} }
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The state and services apply's parts share. */
export interface HubRuntime {
  readonly ctx: Context;
  readonly React: Context["react"];
  readonly h: Context["react"]["createElement"];
  /** The catalog, checked (validateCatalog); validRows are its usable rows, teamRows the required ones. */
  readonly rows: readonly CatalogRow[];
  readonly validRows: readonly ValidRow[];
  readonly teamRows: readonly CatalogRow[];
  readonly extraRows: readonly CatalogRow[];
  readonly teamIds: readonly string[];
  readonly teamNames: Readonly<Record<string, string>>;
  /** EL Hub's own page, where its notifications lead. */
  readonly target: PluginTarget;
  readonly getInstaller: () => HubInstaller | undefined;
  /**
   * updaterVerdicts of the last applied updater run of this EL Hub (set by the silent updater), null before one;
   * until then a saved verdict (readSavedVerdict) stands, for the policy the last run read (updaterPolicySha) if any.
   */
  updaterRun: UpdaterVerdicts | null;
  updaterPolicySha: string | null;
  /** This Buzz cannot run the updater (off macOS until a run says so; unsupported per the last run): pluginUpdateState. */
  updaterless: boolean;
  /** Submits an OS notification (reminders.ts registers it), undefined where Buzz has no notifications. */
  submit: ((input: HubNotification) => Promise<boolean>) | undefined;
  /** Release role: Stable (main, always default for everyone) or Bleeding edge (development). */
  track: UpdateTrack;
  readonly trackChanged: Signal;
  readonly useTrack: () => UpdateTrack;
  readonly trackBranch: () => string;
  readonly trackPolicyTag: () => string;
  readonly trackSource: (source: InstallSource) => InstallSource;
  readonly installHint: (path: string | undefined) => string;
}

export function createRuntime(ctx: Context): HubRuntime {
  const React = ctx.react;
  const rows = validateCatalog(CATALOG);
  const validRows = rows.filter((r) => r.ok);
  const trackChanged = createSignal();
  const runtime: HubRuntime = {
    ctx,
    React,
    h: React.createElement,
    rows,
    validRows,
    teamRows: requiredRows(rows),
    extraRows: optionalRows(rows),
    teamIds: validRows.map((r) => r.id),
    teamNames: Object.fromEntries(validRows.map((r): [string, string] => [r.id, r.name])),
    target: { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID },
    getInstaller: () => untypedService(ctx, "pluginInstaller"),
    updaterRun: null,
    updaterPolicySha: null,
    updaterless: !isMac(),
    submit: undefined,
    track: readUpdateTrack(localStorageOrUndefined()),
    trackChanged,
    useTrack: () => React.useSyncExternalStore(trackChanged.subscribe, () => runtime.track, () => runtime.track),
    trackBranch: () => branchOf(runtime.track),
    trackPolicyTag: () => policyTagOf(runtime.track),
    trackSource: (source) => ({ ...source, reference: branchOf(runtime.track) }),
    installHint: (path) => `In Settings → Plugins → Manage plugins → Add, use ${TEAM_REPOSITORY} on ${branchOf(runtime.track)} and select folder ${path ?? ""}.`,
  };
  return runtime;
}

/** Everything the views read: the runtime and the parts apply starts (see apply.ts). */
export interface HubApp {
  readonly hub: HubRuntime;
  readonly store: PageStore;
  readonly silent: SilentUpdates;
  readonly updates: UpdateRequests;
  readonly reporter: StatusReporter;
  readonly buzz: BuzzServices;
  readonly outbox: OutboxWatch;
}
