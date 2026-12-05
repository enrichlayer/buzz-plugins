// Buzz services EL Hub reads that @buzz/author does not type: the plugin installer and its update checker
// (upstream block/buzz-app src/plugins/installer.ts and updates.ts). EL Hub runs on several Buzz versions, so every
// member is optional (EL Hub checks each before calling it) and an answer that differs between versions is typed as
// loosely as EL Hub reads it; EL Hub still checks every field it uses.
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
  subscribe?(listener: () => void): unknown;
  refresh?(): unknown;
  queueUpdates?(tokens: readonly string[]): UpdateQueue | null | undefined;
  getQueue?(id: string): UpdateQueue | null | undefined;
  subscribeQueue?(id: string, listener: () => void): unknown;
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
  subscribeInstallationStatus?(id: string, listener: () => void): unknown;
  readonly updates?: UpdateChecker | null;
}
