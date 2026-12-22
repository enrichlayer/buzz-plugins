// The team Provision mints, and the pure rules that decide which roles still need an identity and where.
import type {
  AgentSummary,
  AgentTypeEntry,
  CommunitySnapshot,
  ProvisioningPlan,
  ReadyRole,
  Target,
  TeamRole,
} from "./types";

/**
 * Display names match agent-runtime/buzz/profiles.json in the Tools repo.
 *
 * `harness` names the family of agent type each role wants, not a type key and
 * not a model. The real key must be resolved from the app at run time: Buzz
 * registers plugin-contributed types namespaced by their plugin owner, so the
 * Claude Code harness is `buzz.claude-code/claude-code`, and an agent stored
 * under the bare string `claude-code` renders as "Type unavailable" and cannot
 * start. `app_agent_create` only rejects an empty or overlong key, so passing a
 * plausible-but-wrong key mints a dead agent instead of failing.
 */
export const TEAM_SPEC: readonly TeamRole[] = [
  { role: "orchestrator", name: "Tools Assistant", harness: "claude-code" },
  { role: "engineering", name: "Tools Engineering", harness: "claude-code" },
  { role: "marketing", name: "Tools Marketing", harness: "claude-code" },
  { role: "sales", name: "Tools Sales", harness: "claude-code" },
];

/**
 * The registered type key for a harness family, from the app's own registry.
 *
 * `ctx.agents.types()` is the authority: `/agents` resolves a card with an
 * exact key match, so anything else leaves the agent unrunnable. Preference
 * order is the namespaced key Buzz's own Claude plugin registers, then any key
 * ending in the family name, then a bare family key, then a looser match.
 */
export function resolveAgentType(
  types: readonly AgentTypeEntry[] | null | undefined,
  harness = "claude-code",
): string | null {
  const keys = (types ?? [])
    .map((type) => (typeof type === "string" ? type : type?.key))
    .filter((key): key is string => typeof key === "string" && key.length > 0);
  return (
    keys.find((key) => key === `buzz.${harness}/${harness}`) ??
    keys.find((key) => key.endsWith(`/${harness}`)) ??
    keys.find((key) => key === harness) ??
    keys.find((key) => key.split("/").includes(harness)) ??
    null
  );
}

// Reserve official prefixes for managed identities. Normalize
// compatibility characters, leading decoration and invisible format controls.
export function reservedName(name: string): boolean {
  const value = String(name).normalize("NFKC").replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    .replace(/^[^\p{L}\p{N}]+/u, "");
  return /^(?:factory|orchestrator)(?![\p{L}\p{N}])/iu.test(value) || /^tools\s+orchestrator$/iu.test(value.trim());
}

/** Agent names are compared without case or surrounding space. */
export function normalizeName(name: unknown): string {
  return String(name ?? "")
    .trim()
    .toLowerCase();
}

// Buzz stores secure community origins as WebSocket relay URLs.
export function relayKey(value: string): string;
export function relayKey(value: string | undefined): string | undefined;
export function relayKey(value: string | undefined): string | undefined {
  try {
    // new URL converts its argument to a string itself; String() spells that out for an absent relay.
    const url = new URL(String(value));
    if (
      !["https:", "wss:"].includes(url.protocol) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash
    ) {
      return value;
    }
    return `wss://${url.hostname.replace(/\.$/, "")}${url.port ? `:${url.port}` : ""}`;
  } catch {
    return value;
  }
}

/**
 * Which roles still need an identity.
 *
 * A role is ready when the spec already carries its pubkey, or when a live
 * agent on that relay has the same owner and name. Deleted agents never count,
 * so a deleted role is created again rather than reported present.
 */
export function planProvisioning({
  spec,
  existing,
  owner,
  relay,
  agentType,
}: {
  spec: readonly TeamRole[] | null | undefined;
  existing: readonly AgentSummary[] | null | undefined;
  owner?: string;
  relay?: string;
  agentType?: string | null;
}): ProvisioningPlan {
  const targetRelay = relayKey(relay);
  const live = (existing ?? []).filter(
    (agent) =>
      !agent?.deleted &&
      (!owner || !agent.owner || agent.owner === owner) &&
      (!relay || !agent.relay || relayKey(agent.relay) === targetRelay),
  );
  const linked = new Set((spec ?? []).map(role => role.pubkey).filter(Boolean));
  const byName = new Map(live.filter(agent => !agent.pubkey || !linked.has(agent.pubkey))
    .map(agent => [normalizeName(agent.name), agent]));
  const ready: ReadyRole[] = [];
  const create: TeamRole[] = [];
  for (const role of spec ?? []) {
    const found = role.pubkey
      ? live.find((agent) => agent.pubkey === role.pubkey)
      : byName.get(normalizeName(role.name)) ??
        (role.role === "orchestrator" ? byName.get("tools orchestrator") : undefined);
    if (found) {
      // A row whose stored type does not resolve renders as "Type unavailable"
      // and offers no Start, so the page reports it and can repair the key.
      const mismatch = typeof agentType === "string" && agentType.length > 0 && found.type !== agentType;
      ready.push({ role, agent: found, mismatch });
    } else create.push(role);
  }
  return { ready, create };
}

/**
 * The owner pubkey and relay a new agent belongs to.
 *
 * `communityReader.snapshot()` reports the viewer and the selected membership;
 * membership ids can be device-local aliases, so only a URL is accepted as a
 * relay (pass `relayOverride` when the id is an alias).
 */
export function targetFromSnapshot(snapshot: CommunitySnapshot | null | undefined, relayOverride?: string): Target {
  const viewer = snapshot?.viewer;
  if (typeof viewer !== "string" || !/^[0-9a-f]{64}$/.test(viewer)) {
    return { error: "Sign in to Buzz first: provisioning mints an agent for the signed-in owner." };
  }
  const selected = snapshot?.selected ?? snapshot?.memberships?.[0]?.id;
  const relay = isUrl(relayOverride) ? relayOverride : isUrl(selected) ? selected : undefined;
  if (!relay) {
    return {
      owner: viewer,
      error: "Choose a community whose address is a relay URL, or type the relay address.",
    };
  }
  return { owner: viewer, relay };
}

function isUrl(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\/[^\s]+$/i.test(value);
}
