// Buzz's services as EL Hub reads them, from the standard's host types (src/standard/host.ts): the plugin installer
// with the source EL Hub passes, the ui registry reduced to its action menu, and the notification EL Hub submits.
import type { NotificationInput, OpenTarget } from "@buzz/author";
import type { PluginInstaller, PluginTarget, PluginUi } from "./standard/host";
import type { InstallSource } from "./types";

/** Buzz's plugin installer (ctx.reflect.get("pluginInstaller")), installing the catalog's sources. */
export type HubInstaller = PluginInstaller<InstallSource>;

/** Buzz's ui registry as EL Hub uses it (ctx.reflect.get("ui")): its action menu and button, which older hosts lack. */
export type HubUi = Pick<PluginUi, "Menu" | "Button">;

/** A notification as EL Hub submits it: Buzz's NotificationInput, opening EL Hub's page (a PluginTarget). */
export type HubNotification = Omit<NotificationInput, "target"> & Readonly<{ target: OpenTarget | PluginTarget }>;
