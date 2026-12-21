// The desktop app's native agent store: list, create and retype agents through Tauri's invoke.
import { fieldOf, hasFields } from "./standard/json";
import { normalizeName, planProvisioning, relayKey, reservedName } from "./team";
import type { AgentSummary, NativeInvoke, ProvisionResult, ProvisionRow, TeamRole } from "./types";

const SET_TYPE = "app_agent_set_type";
const CREATE = "app_agent_create";
const LIST = "app_agent_list";

/** The main window's Tauri invoke (`window.__TAURI_INTERNALS__.invoke`), or undefined outside the desktop app. */
export function nativeInvoke(): NativeInvoke | undefined {
  const internals = fieldOf(globalThis.window, "__TAURI_INTERNALS__");
  if (!hasFields(internals) || typeof internals.invoke !== "function") return undefined;
  // Tauri's bridge is untyped: its invoke takes a command and its arguments and resolves with the command's result.
  return internals.invoke.bind(internals) as NativeInvoke;
}

/** A role reported as still to create. */
function missingRow(role: TeamRole): ProvisionRow {
  return { ...role, state: "missing" };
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
  remember,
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
  remember?: (role: string, pubkey: string) => void;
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
  const { ready, create: absent } = planProvisioning({ spec, existing, owner, relay, agentType });
  const rows = ready.map(({ role, agent, mismatch }): ProvisionRow => ({
    role: role.role,
    name: agent.name,
    pubkey: agent.pubkey,
    type: agent.type,
    state: "present",
    mismatch,
  }));
  const missing = absent.filter(role => !role.pubkey);
  for (const role of absent.filter(role => role.pubkey)) {
    rows.push({ ...role, state: "unavailable", error: "Linked identity unavailable. Check its archive status in Agents." });
  }
  if (inspectOnly) {
    return { status: "checked", rows: [...rows, ...missing.map(missingRow)] };
  }
  const requested = missing.filter(role => !approvedRoles || approvedRoles.has(role.role));
  const desired = (role: TeamRole) => role.nickname?.trim() || role.name;
  const pendingNames = requested.map(role => normalizeName(desired(role)));
  // Re-check the canonical role independently of the proposed nickname. An
  // unrelated personal agent with that nickname must never become a role.
  const occupied = new Set((existing ?? []).filter(agent => !agent.deleted &&
    (!agent.owner || agent.owner === owner) &&
    (!agent.relay || relayKey(agent.relay) === relayKey(relay))).map(agent => normalizeName(agent.name)));
  const collision = requested.some(role => {
    const value = normalizeName(desired(role));
    return !value || reservedName(value) || occupied.has(value) ||
      spec.some(other => other.role !== role.role &&
        normalizeName(other.name) === value);
  });
  if (collision || new Set(pendingNames).size !== requested.length) {
    return { status: "blocked", error: "Choose distinct personal names. Factory and Orchestrator are reserved for automation.",
      rows: [...rows, ...missing.map(missingRow)] };
  }
  for (const role of missing) {
    if (approvedRoles && !approvedRoles.has(role.role)) {
      rows.push(missingRow(role));
      continue;
    }
    try {
      // Native boundary: app_agent_create returns one AppAgentSummary (Buzz src-tauri/src/app_agents.rs), used unchecked as before.
      const agent = (await invoke(create, {
        destination: relay,
        owner,
        agentType,
        name: desired(role),
      })) as AgentSummary | null | undefined;
      if (remember) {
        if (!agent?.pubkey || !/^[a-f0-9]{64}$/.test(agent.pubkey)) throw new Error("Check the new identity in Agents. Buzz returned no public key.");
        remember(role.role, agent.pubkey);
      }
      rows.push({ role: role.role, name: agent?.name ?? desired(role), pubkey: agent?.pubkey, type: agent?.type ?? agentType, state: "created" });
    } catch (error) {
      rows.push({ role: role.role, name: role.name, state: "failed", error: String(error) });
    }
  }
  const failed = rows.filter((row) => row.state === "failed" || row.state === "unavailable");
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
