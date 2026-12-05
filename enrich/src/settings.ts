import { KEY_STORAGE } from "./constants";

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
/** { share?, askAgent? }: only the organization defaults that are booleans; {} when unset, unreadable or malformed. */
export function readTeamDefaults(storage) {
  try {
    const enrich = JSON.parse(storage?.getItem(TEAM_DEFAULTS_STORAGE) ?? "null")?.enrich;
    if (!enrich || typeof enrich !== "object") return {};
    const defaults = {};
    if (typeof enrich.share === "boolean") defaults.share = enrich.share;
    if (typeof enrich.askAgent === "boolean") defaults.askAgent = enrich.askAgent;
    return defaults;
  } catch { return {}; }
}
/** "on" or "off" once the person chose, else null (the setting follows the organization default, if any). */
function readExplicitSetting(storage, key) {
  try { const value = storage?.getItem(key); return value === null || value === undefined ? null : value; } catch { return null; }
}
export function readAskAgent(storage) {
  const explicit = readExplicitSetting(storage, ASK_AGENT_STORAGE);
  return explicit !== null ? explicit !== "off" : readTeamDefaults(storage).askAgent ?? true;
}
export function readTeamSharing(storage) {
  const explicit = readExplicitSetting(storage, TEAM_SHARING_STORAGE);
  return explicit !== null ? explicit === "on" : readTeamDefaults(storage).share ?? true;
}
/** Whether a setting currently follows an organization default: the person never changed it and a default is set. */
export function followsTeamDefault(storage, key) {
  const field = key === ASK_AGENT_STORAGE ? "askAgent" : key === TEAM_SHARING_STORAGE ? "share" : null;
  return field !== null && readExplicitSetting(storage, key) === null && typeof readTeamDefaults(storage)[field] === "boolean";
}

export function readKey(storage) {
  try { return storage?.getItem(KEY_STORAGE)?.trim() || ""; } catch { return ""; }
}
export function saveKey(storage, key) {
  const value = String(key ?? "").trim();
  if (!value) throw new Error("Paste your Enrich Layer API key first.");
  storage.setItem(KEY_STORAGE, value);
}
export function removeKey(storage) {
  try { storage?.removeItem(KEY_STORAGE); } catch {}
}
