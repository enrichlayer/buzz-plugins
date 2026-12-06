// ---------------------------------------------------------------------------------------------------------------
// What Buzz lends the plugin's views: its own controls, its panel workspace, and where a person or company opens.

import type { Context, Panel } from "@buzz/author";
import type { ComponentProps } from "react";
import type { HostNavigation, HostPanels, PluginUi } from "./host-ui";
import { isPluginUi } from "./host-ui";
import { personPanelTarget } from "./identifiers";

/** Where a message link opens what it names: beside its conversation (and thread), else the accessory's own open. */
export type Place = { channelId?: string; threadRootId?: string; open?: (target: string) => boolean };
/** A panel's context: the conversation it was opened from, and how to open another target in its place. */
export type PanelContext = ComponentProps<Panel["component"]>["context"];

export type HostView = ReturnType<typeof createHostView>;

export function createHostView(ctx: Context) {
  const panels: HostPanels | undefined = ctx.panels;
  const navigation: HostNavigation | undefined = ctx.navigation;
  const panelUi = (() => { try { return panels?.ui; } catch { return undefined; } })();
  /** Buzz's panel workspace beside the page, when the host has both its Workspace and its resizable split. */
  const workspace = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function" ? panelUi : null;
  // Buzz's own controls (docs/plugin-authoring-guide.md "UI"; src/features/plugin-ui/contract.ts, the same at v1.0.11
  // and v1.0.12-preview.5): an optional service, so a host without it gets the plugin's own markup.
  const hostUi = ((): PluginUi | null => {
    try { const ui: unknown = ctx.reflect?.get?.("ui"); return isPluginUi(ui) ? ui : null; } catch { return null; }
  })();
  const HostMenu = typeof hostUi?.Menu === "function" ? hostUi.Menu : null;
  /** Names the panel's tab (Buzz's useTabTitle), on hosts that have it. */
  const useTabTitle = (() => { try { return typeof panels?.useTabTitle === "function" ? panels.useTabTitle : null; } catch { return null; } })();

  /** The conversation Buzz shows now (its navigation's current place), or undefined: a link in a message has no channel. */
  function shownChannelId() {
    try {
      const target = ctx.navigation?.snapshot?.()?.entry?.target;
      return target?.kind === "conversation" && typeof target.channelId === "string" ? target.channelId : undefined;
    } catch { return undefined; }
  }
  /**
   * Opens one person beside the conversation (the message's, else the one shown now), else on the Enrich Layer page
   * with that person selected. Never throws.
   */
  function openPerson(key: string, { channelId = shownChannelId(), threadRootId, open }: Place = {}) {
    const target = personPanelTarget(key);
    try { if (channelId && ctx.panels?.requestOpen?.({ target, channelId, ...(threadRootId ? { rootId: threadRootId } : {}) })) return; } catch {}
    try { if (open?.(target)) return; } catch {}
    try {
      Promise.resolve(navigation?.open?.({ version: 1, kind: "plugin", pluginId: "enrichlayer.enrich", pageId: "enrich", params: { person: key } })).catch(() => {});
    } catch {}
  }
  /** Opens a person or company in this panel's place, else beside its conversation or on the page. */
  function openInPanel(context: PanelContext | undefined, key: string) {
    const target = personPanelTarget(key);
    try { if (context?.push?.(target) || context?.open?.(target)) return; } catch {}
    openPerson(key, { channelId: context?.channelId, threadRootId: context?.rootId });
  }

  return { workspace, hostUi, HostMenu, useTabTitle, openPerson, openInPanel };
}
