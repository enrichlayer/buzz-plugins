// Buzz services EL Hub reads that @buzz/author does not type: the plugin installer and its update checker
// (upstream block/buzz-app src/plugins/installer.ts and updates.ts). EL Hub runs on several Buzz versions, so every
// member is optional (EL Hub checks each before calling it) and an answer that differs between versions is typed as
// loosely as EL Hub reads it; EL Hub still checks every field it uses.
import type { NavigationScope, NotificationInput, OpenTarget } from "@buzz/author";
import type { ComponentType } from "react";
import type { InstallSource } from "./types";

/** An update candidate in Buzz's update snapshot (PluginUpdateSnapshot["candidates"]). */
export interface UpdateCandidate {
  readonly token?: string;
  readonly id: string;
  readonly name?: string;
  readonly installedRevision: string;
  readonly candidateRevision: string;
}

/** updates.getSnapshot(): Buzz's own update check, an aggregate status plus candidates and errors. */
export interface UpdateSnapshot {
  readonly status?: string;
  readonly checkedAt?: number | null;
  readonly candidates?: readonly (UpdateCandidate | null | undefined)[];
  readonly errors?: readonly ({ readonly id?: string; readonly message?: string } | null | undefined)[];
}

/** An update queue Buzz reviews (PluginUpdateQueueSnapshot): queueUpdates() and getQueue(). */
export interface UpdateQueue {
  readonly id: string;
  readonly status?: string;
  readonly items?: readonly ({ readonly id?: string; readonly status?: string; readonly error?: string } | null | undefined)[];
}

/** pluginInstaller.updates: Buzz's update checker for plugins (PluginUpdateCapability). */
export interface UpdateChecker {
  getSnapshot?(): UpdateSnapshot | null | undefined;
  subscribe?(listener: () => void): () => void;
  refresh?(): Promise<unknown>;
  queueUpdates?(tokens: readonly string[]): UpdateQueue | null | undefined;
  getQueue?(id: string): UpdateQueue | null | undefined;
  subscribeQueue?(id: string, listener: () => void): () => void;
  cancelQueue?(id: string): unknown;
}

/** A saved git source, which some hosts return from getInstallationSource instead of the kind. */
export interface GitSourceAnswer {
  readonly repository: string;
  readonly reference?: unknown;
  readonly path?: unknown;
  readonly commit?: unknown;
}

/** getInstallationSource(id): the source kind ("git", "url", "folder", ...), or the saved git source, or { kind }. */
export type InstallationSourceAnswer = string | GitSourceAnswer | { readonly kind: string; readonly repository?: undefined } | null | undefined;

/** Buzz's plugin installer (ctx.reflect.get("pluginInstaller"), PluginInstaller). */
export interface PluginInstaller {
  readonly sources?: readonly string[];
  requestInstall?(source: InstallSource): Promise<unknown>;
  getInstallationStatus?(id: string): string;
  getInstallationArtifactHash?(id: string): { readonly status?: string; readonly sha256?: string } | null | undefined;
  getInstallationSource?(id: string): InstallationSourceAnswer;
  subscribeInstallationStatus?(id: string, listener: () => void): () => void;
  readonly updates?: UpdateChecker | null;
}

/** One item of Buzz's action menu (upstream src/features/plugin-ui/contract.ts PluginMenuItem). */
export interface HostMenuItem {
  label: string;
  onSelect: () => void;
  tone?: "default" | "destructive";
  disabled?: boolean;
}

/** Buzz's ui registry as EL Hub uses it (ctx.reflect.get("ui")): its action menu, on newer hosts (PluginMenuProps). */
export interface HostUi {
  Menu?: ComponentType<{ items: readonly HostMenuItem[]; "aria-label": string; align?: "start" | "end" }>;
}

// The two services EL Hub reads that @buzz/author does not declare; upstream Buzz declares pluginInstaller the same way.
declare module "@deepseek-ai/cordis" {
  interface Context {
    pluginInstaller?: PluginInstaller;
    ui?: HostUi;
  }
}

/** Buzz's target for a plugin's page (upstream src/features/navigation/targets.ts at v1.0.12-preview.5), newer than the vendored @buzz/author. */
export type PluginTarget = Readonly<{ version: 1; kind: "plugin"; pluginId: string; pageId?: string; params?: Readonly<Record<string, string>>; scope?: NavigationScope | null }>;

/** A notification as EL Hub submits it: Buzz's NotificationInput, opening EL Hub's page (a PluginTarget). */
export type HubNotification = Omit<NotificationInput, "target"> & Readonly<{ target: OpenTarget | PluginTarget }>;
