// Buzz's agents service (`ctx.agents`): list the selected community's agents, create missing ones, change an agent's type.
import type { Agents } from "@buzz/author";
import { planProvisioning } from "./team";
import type { ListedAgent, NewAgentInCommunity, ProvisionResult, ProvisionRow, TeamRole } from "./types";

/** Shown when the host offers no agents service at all, so nothing can be read or changed. */
export const NO_AGENTS_SERVICE = "Buzz's agents service is not available, so Provision cannot check or create agents.";

/** Refuses a create after the selected community or the signed-in owner changed since the check. */
export const COMMUNITY_CHANGED = "The selected community changed. Check again to create agents there.";

/**
 * Create the missing roles, one `agents.create` each, in the selected community.
 *
 * Roles are independent: a refusal on one is reported and the rest still run,
 * because a half-provisioned team is easier to finish than one that stopped.
 * `stillSelected` is asked before each create, so a community switched mid-run
 * never receives the rest of the team.
 */
export async function provisionTeam({
  spec,
  agents,
  owner,
  relay,
  agentType,
  inspectOnly = false,
  approvedRoles,
  stillSelected = () => true,
}: {
  spec: readonly TeamRole[];
  agents?: Agents;
  owner?: string;
  relay?: string;
  agentType?: string | null;
  inspectOnly?: boolean;
  approvedRoles?: ReadonlySet<string>;
  stillSelected?: () => boolean;
}): Promise<ProvisionResult> {
  if (!agents) return { status: "unavailable", error: NO_AGENTS_SERVICE, rows: [] };
  const snapshot = agents.snapshot();
  if (snapshot.status === "unavailable") {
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
  if (snapshot.status === "loading") throw new Error("Buzz is still loading its agents. Check again in a moment.");
  if (snapshot.status === "error") throw new Error(snapshot.error || "Buzz could not read its agent list.");
  const { ready, create: missing } = planProvisioning({ spec, existing: snapshot.agents, owner, relay, agentType });
  const rows = ready.map(({ role, agent, mismatch }): ProvisionRow => ({
    role: role.role,
    name: agent.name,
    pubkey: agent.pubkey,
    type: agent.type,
    state: "present",
    mismatch,
  }));
  if (inspectOnly || !agentType) {
    return { status: "checked", rows: [...rows, ...missing.map((role): ProvisionRow => ({ ...role, state: "missing" }))] };
  }
  for (const role of missing) {
    if (approvedRoles && !approvedRoles.has(role.role)) {
      rows.push({ ...role, state: "missing" });
      continue;
    }
    if (!stillSelected()) {
      rows.push({ role: role.role, name: role.name, state: "failed", error: COMMUNITY_CHANGED });
      continue;
    }
    try {
      const input: NewAgentInCommunity = { type: agentType, name: role.name, community: relay };
      const agent: ListedAgent = await agents.create(input);
      rows.push({ role: role.role, name: agent.name, pubkey: agent.pubkey, type: agent.type, state: "created" });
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

/**
 * Makes one existing agent an agent of `agentType` through `agents.retype`.
 *
 * The agent is named by its membership in the selected community when it is
 * there, else by its home membership, whose key is its public key. Resolves
 * with what of its old settings did not carry over to the new type.
 */
export async function repairType({
  agents,
  pubkey,
  agentType,
}: {
  agents?: Agents;
  pubkey: string | undefined;
  agentType: string | null | undefined;
}): Promise<{ pubkey: string; agentType: string; dropped: readonly string[] }> {
  if (!agents) throw new Error(NO_AGENTS_SERVICE);
  if (!agentType) throw new Error("No agent type was resolved, so nothing was changed.");
  if (pubkey === undefined || !/^[0-9a-f]{64}$/i.test(pubkey))
    throw new Error("Enter the agent's full public key: 64 hex characters.");
  const key = agents.find(pubkey)?.key ?? pubkey;
  const dropped = await agents.retype(key, agentType);
  return { pubkey, agentType, dropped };
}
