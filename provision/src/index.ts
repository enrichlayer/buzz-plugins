// Enrich Layer provisioning for stock Buzz 1.0 (plugin API v1, no build step).
//
// Why this reaches native: Buzz 1.0 has no author-facing create-agent API. The
// plugin `.agents` service routes sessions and executes turns, and the manifest
// accepts agent type keys, but neither mints an identity. `app_agent_create` is
// the only persistence path (src-tauri/src/app_agents.rs): it generates the key,
// has the signed-in owner attest it, and saves the key, attestation and record
// together, or nothing. Installed plugins load as blob ESM in the app realm
// (src/plugins/modules.ts), so the global Tauri invoke is reachable.
//
// This is deliberately not a documented author surface. Re-verify after every
// Buzz upgrade: the command name, its four arguments and this invoke path.

export { TEAM_SPEC, resolveAgentType, normalizeName, planProvisioning, targetFromSnapshot } from "./team";
export { nativeInvoke, provisionTeam, repairType } from "./native";
export { apply } from "./apply";

export const inject = ["react", "pages", "navigation"];
