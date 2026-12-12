// What EL Hub reads from Buzz's relay (the session, its scope, the readiness observations kept for it) and the
// places it opens with Buzz's navigation (settings, pages, conversations, Manage plugins to uninstall).
import type { OpenTarget } from "@buzz/author";
import type { ReadinessTarget } from "./readiness";
import type { HubRuntime } from "./runtime";
import type { PluginTarget } from "./standard/host";
import { errText } from "./diagnostics";
import { READINESS_KEY, parseObservation } from "./readiness";
import { service, untypedService } from "./runtime";
import { removeSteps } from "./status";
import { isHex } from "./status-report";

/** A Buzz destination EL Hub opens (openTarget adds version: 1): Buzz's targets and its plugin target. */
export type HubOpenTarget = WithoutVersion<OpenTarget | PluginTarget> | (WithoutVersion<Extract<OpenTarget, { kind: "settings" }>> & { pluginId?: string });
/** Each member of a union of targets without its version. */
type WithoutVersion<T> = T extends unknown ? Omit<T, "version"> : never;

export function createBuzzServices({ ctx }: HubRuntime) {
  const getNavigation = () => service(ctx, "navigation");
  const getRelay = () => service(ctx, "relay");
  /** The relay session when there is one (an object), else undefined. */
  const getSession = () => {
    try {
      const s = getRelay()?.snapshot?.()?.session;
      return s && typeof s === "object" ? s : undefined;
    } catch {
      return undefined;
    }
  };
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
  /** What Operator, Provision and Linear last observed in this window (sessionStorage), for this relay scope. */
  const readObservations = (scope: string | undefined, now: number) => {
    const read = (id: string) => {
      if (!scope) return null;
      try { return parseObservation(globalThis.sessionStorage?.getItem(`${READINESS_KEY}:${id}:${scope}`), now); } catch { return null; }
    };
    return { machine: read("machine"), roles: read("roles"), linear: read("linear") };
  };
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
  const hostMenu = () => { try { const m = untypedService(ctx, "ui")?.Menu; return typeof m === "function" ? m : null; } catch { return null; } };
  /** Buzz's own button (ui.Button), or null. */
  const hostButton = () => { try { const b = untypedService(ctx, "ui")?.Button; return typeof b === "function" ? b : null; } catch { return null; } };
  return { getNavigation, getRelay, getSession, openTarget, relayScope, checkDestination, readObservations, openUninstall, hostMenu, hostButton };
}

/** Buzz's relay, navigation and ui as EL Hub uses them (createBuzzServices). */
export type BuzzServices = ReturnType<typeof createBuzzServices>;
