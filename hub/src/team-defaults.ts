// ---- Team defaults: settings the team chose for other plugins ----

/**
 * Written on every start, rewritten only when different, then announced with a window event of the same name
 * (detail: the defaults). Each plugin applies its entry only while the person has not changed those settings
 * themselves. Enrich Layer: the team shares its lookup list (lookups only, no prompts or chats), and the team's
 * agent lookups need no confirmation, and links to the company's own sites get no [Enrich]. el-unfurl: no link preview cards in the channels named here (the standups
 * channel), unless the person turns them back on there. Linear: no issue preview cards under messages in the channels
 * named here.
 */
export const TEAM_DEFAULTS_KEY = "enrichlayer.team-defaults.v1";
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
export const TEAM_DEFAULTS = Object.freeze({
  enrich: Object.freeze({ share: true, askAgent: false, skipSites: Object.freeze(["verticalint.co"]) }),
  unfurl: Object.freeze({ quietChannels: Object.freeze(["team-daily"]) }),
  linear: Object.freeze({ quietChannels: Object.freeze(["team-daily"]) }),
});

/** Stores TEAM_DEFAULTS (when the stored value differs) and dispatches TEAM_DEFAULTS_EVENT. Returns whether it wrote. Never throws. */
export function publishTeamDefaults(storage = globalThis.localStorage, target = globalThis) {
  const value = JSON.stringify(TEAM_DEFAULTS);
  let wrote = false;
  try {
    if (storage && storage.getItem(TEAM_DEFAULTS_KEY) !== value) {
      storage.setItem(TEAM_DEFAULTS_KEY, value);
      wrote = true;
    }
  } catch {}
  try {
    if (typeof CustomEvent === "function") target?.dispatchEvent?.(new CustomEvent(TEAM_DEFAULTS_EVENT, { detail: JSON.parse(value) }));
  } catch {}
  return wrote;
}
