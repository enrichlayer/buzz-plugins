// The desktop app's native agent store: list, create and retype agents through Tauri's invoke.
import { planProvisioning } from "./team";
import type { AgentSummary, NativeInvoke, ProvisionResult, ProvisionRow, TeamRole } from "./types";

const SET_TYPE = "app_agent_set_type";
const CREATE = "app_agent_create";
const LIST = "app_agent_list";

/** The main window's Tauri invoke, or undefined outside the desktop app. */
export function nativeInvoke(): NativeInvoke | undefined {
  const internals = globalThis.window?.__TAURI_INTERNALS__;
  return typeof internals?.invoke === "function" ? internals.invoke.bind(internals) : undefined;
}

/**
 * Create the missing roles, one native call each.
 *
 * Roles are independent: a refusal on one is reported and the rest still run,
 * because a half-provisioned team is easier to finish than one that stopped.
 */
export async function provisionTeam({
  spec,
  invoke,
  owner,
  relay,
  agentType,
  create = CREATE,
  list = LIST,
  inspectOnly = false,
  approvedRoles,
}: {
  spec: readonly TeamRole[];
  invoke?: NativeInvoke;
  owner?: string;
  relay?: string;
  agentType?: string | null;
  create?: string;
  list?: string;
  inspectOnly?: boolean;
  approvedRoles?: ReadonlySet<string>;
}): Promise<ProvisionResult> {
  if (!invoke) {
    return {
      status: "unavailable",
      error:
        "This plugin needs the Buzz desktop app. The browser build has no native agent store, so nothing can be minted here.",
      rows: [],
    };
  }
  if (!agentType && !inspectOnly) {
    return {
      status: "blocked",
      error:
        "The app registered no agent type for this harness, so a new agent could not run. Enable the plugin that provides it in Settings, then press again.",
      rows: [],
    };
  }
  // Native boundary: app_agent_list returns Vec<AppAgentSummary> (Buzz src-tauri/src/app_agents.rs), used unchecked as before.
  const existing = (await invoke(list)) as readonly AgentSummary[] | null | undefined;
  const { ready, create: missing } = planProvisioning({ spec, existing, owner, relay, agentType });
  const rows = ready.map(({ role, agent, mismatch }): ProvisionRow => ({
    role: role.role,
    name: agent.name,
    pubkey: agent.pubkey,
    type: agent.type,
    state: "present",
    mismatch,
  }));
  if (inspectOnly) {
    return { status: "checked", rows: [...rows, ...missing.map((role): ProvisionRow => ({ ...role, state: "missing" }))] };
  }
  for (const role of missing) {
    if (approvedRoles && !approvedRoles.has(role.role)) {
      rows.push({ ...role, state: "missing" });
      continue;
    }
    try {
      // Native boundary: app_agent_create returns one AppAgentSummary (Buzz src-tauri/src/app_agents.rs), used unchecked as before.
      const agent = (await invoke(create, {
        destination: relay,
        owner,
        agentType,
        name: role.name,
      })) as AgentSummary | null | undefined;
      rows.push({ role: role.role, name: agent?.name ?? role.name, pubkey: agent?.pubkey, type: agent?.type ?? agentType, state: "created" });
    } catch (error) {
      rows.push({ role: role.role, name: role.name, state: "failed", error: String(error) });
    }
  }
  const failed = rows.filter((row) => row.state === "failed");
  return {
    status: failed.length ? "partial" : "ok",
    rows,
    error: failed.length ? `${failed.length} of ${spec.length} roles were refused: ${failed[0].error}` : undefined,
  };
}

/** Repairs one existing agent whose stored type key does not resolve. */
export async function repairType({
  invoke,
  pubkey,
  agentType,
  setType = SET_TYPE,
}: {
  invoke?: NativeInvoke;
  pubkey: string | undefined;
  agentType: string | null | undefined;
  setType?: string;
}): Promise<{ pubkey: string | undefined; agentType: string }> {
  if (!invoke) throw new Error("This plugin needs the Buzz desktop app.");
  if (!agentType) throw new Error("No agent type was resolved, so nothing was changed.");
  if (!/^[0-9a-f]{64}$/i.test(String(pubkey ?? "")))
    throw new Error("Enter the agent's full public key: 64 hex characters.");
  await invoke(setType, { pubkey, agentType });
  return { pubkey, agentType };
}
