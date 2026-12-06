// Enrich Layer provisioning for Buzz 1.0 (plugin API v1).
//
// Checks that the Tools team's agents exist in the community selected in Buzz,
// creates the missing ones and repairs an agent's stored type, all through
// Buzz's agents service (`ctx.agents`: `snapshot`, `create`, `find`, `retype`).
// The owner and the community come from the relay snapshot (`ctx.relay`).

export { TEAM_SPEC, resolveAgentType, normalizeName, planProvisioning, targetFromSnapshot } from "./team";
export { provisionTeam, repairType } from "./agents";
export { apply } from "./apply";

export const inject = ["react", "pages", "navigation", "agents", "relay"];
