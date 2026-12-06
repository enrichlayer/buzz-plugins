import { KEY_STORAGE } from "./constants";
import { isObject } from "./standard/json";
import { readStored, readStoredJson, removeStored } from "./standard/storage";
import type { KeyValueStorage, MaybeStorage } from "./standard/storage";

// ---------------------------------------------------------------------------------------------------------------
// API key, settings and history (this computer only)

/** "off" once the person turns off "Ask before my agent looks someone up"; any other stored value means on. Unset
 * follows the organization default (TEAM_DEFAULTS_STORAGE), else on. */
export const ASK_AGENT_STORAGE = "enrichlayer.enrich.ask-agent.v1";
/** "off" once the person turns off "Share lookups with my community", "on" once they turn it back on; any other stored
 * value means off. Unset follows the organization default (TEAM_DEFAULTS_STORAGE), else on. */
export const TEAM_SHARING_STORAGE = "enrichlayer.enrich.team-sharing.v1";
/**
 * Organization defaults another plugin or the host app in the same Buzz may set, as JSON:
 * { "enrich": { "share": boolean, "askAgent": boolean } }. A setting follows its default only while the person has
 * never changed it (its own key is unset); values that are not booleans are ignored.
 */
export const TEAM_DEFAULTS_STORAGE = "enrichlayer.team-defaults.v1";
/** The same-document event that says TEAM_DEFAULTS_STORAGE changed (the window `storage` event covers other documents). */
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
/** The organization defaults Enrich reads (TEAM_DEFAULTS_STORAGE .enrich). */
export interface TeamDefaults { share?: boolean; askAgent?: boolean; skipSites?: string[] }
/** { share?, askAgent?, skipSites? }: only the organization defaults of the right type; {} when unset, unreadable or malformed. */
export function readTeamDefaults(storage: MaybeStorage): TeamDefaults {
  const stored = readStoredJson(TEAM_DEFAULTS_STORAGE, storageOrNone(storage));
  const enrich = isObject(stored) ? stored.enrich : undefined;
  if (!isObject(enrich)) return {};
  const defaults: TeamDefaults = {};
  if (typeof enrich.share === "boolean") defaults.share = enrich.share;
  if (typeof enrich.askAgent === "boolean") defaults.askAgent = enrich.askAgent;
  // Sites the organization skips (skip-sites.ts checks each is a domain); anything but text in the list is ignored.
  if (Array.isArray(enrich.skipSites)) defaults.skipSites = enrich.skipSites.filter((site): site is string => typeof site === "string");
  return defaults;
}
/**
 * This storage, or null for none: never undefined, which the standard's storage helpers take as "the window's
 * localStorage" (their default), so a store given no storage keeps reading and writing none.
 */
export const storageOrNone = (storage: MaybeStorage) => storage ?? null;
/** "on" or "off" once the person chose, else null (the setting follows the organization default, if any). */
function readExplicitSetting(storage: MaybeStorage, key: string) {
  return readStored(key, storageOrNone(storage)) ?? null;
}
export function readAskAgent(storage: MaybeStorage) {
  const explicit = readExplicitSetting(storage, ASK_AGENT_STORAGE);
  return explicit !== null ? explicit !== "off" : readTeamDefaults(storage).askAgent ?? true;
}
export function readTeamSharing(storage: MaybeStorage) {
  const explicit = readExplicitSetting(storage, TEAM_SHARING_STORAGE);
  return explicit !== null ? explicit === "on" : readTeamDefaults(storage).share ?? true;
}
/** Whether a setting currently follows an organization default: the person never changed it and a default is set. */
export function followsTeamDefault(storage: MaybeStorage, key: string) {
  const field = key === ASK_AGENT_STORAGE ? "askAgent" : key === TEAM_SHARING_STORAGE ? "share" : null;
  return field !== null && readExplicitSetting(storage, key) === null && typeof readTeamDefaults(storage)[field] === "boolean";
}

export function readKey(storage: MaybeStorage) {
  try { return storage?.getItem(KEY_STORAGE)?.trim() || ""; } catch { return ""; }
}
export function saveKey(storage: KeyValueStorage, key: unknown) {
  const value = String(key ?? "").trim();
  if (!value) throw new Error("Paste your Enrich Layer API key first.");
  storage.setItem(KEY_STORAGE, value);
}
export function removeKey(storage: MaybeStorage) {
  removeStored(KEY_STORAGE, storageOrNone(storage));
}
