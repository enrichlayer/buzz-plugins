// Provision's own types: the team spec, the agents Buzz's agents service lists, and what the page shows.
import type { Agents, RelaySnapshot } from "@buzz/author";

/** One role of the team: its display name and the harness family its agent runs (TEAM_SPEC). */
export type TeamRole = Readonly<{
  role: string;
  name: string;
  harness?: string;
  /** Set when the role's agent is already known: it is then matched by key, never by name. */
  pubkey?: string;
}>;

/**
 * The fields Provision reads from an agent that Buzz's agents service lists (`Agents.snapshot().agents`, the
 * service's `Agent`). Provision reads each one as possibly absent.
 */
export type AgentSummary = Readonly<{
  pubkey?: string;
  relay?: string;
  owner?: string;
  type?: string;
  name?: string;
  deleted?: boolean;
}>;

/** One of the viewer's agents as the agents service lists and creates it (`Agents["create"]` resolves with one). */
export type ListedAgent = Awaited<ReturnType<Agents["create"]>>;

/**
 * What `Agents.create` takes, with the selected community it was checked for. Buzz 1.0.12 (preview.5,
 * src/features/agents/service.ts:1792-1805) refuses the create with `CommunityChanged` when another community is
 * selected by then; Buzz 1.0.11 ignores the field.
 */
export type NewAgentInCommunity = Parameters<Agents["create"]>[0] & Readonly<{ community?: string }>;

/** An entry of the app's agent type registry (`ctx.agents.types()`): a registered type, or a bare key. */
export type AgentTypeEntry = string | Readonly<{ key?: unknown }> | null | undefined;

/** A role that already has an identity: the agent found for it, and whether its stored type differs from the resolved one. */
export type ReadyRole = Readonly<{ role: TeamRole; agent: AgentSummary; mismatch: boolean }>;

/** What `planProvisioning` reports: roles with an identity, and roles still to create. */
export type ProvisioningPlan = { ready: ReadyRole[]; create: TeamRole[] };

/** The part of Buzz's relay snapshot (`ctx.relay.snapshot()`) that names the owner and the selected community. */
export type CommunitySnapshot = Partial<Pick<RelaySnapshot, "status" | "viewer" | "origin">>;

/** The owner and community a new agent belongs to, or why there is none (`targetFromSnapshot`). */
export type Target = Readonly<{ owner?: string; relay?: string; error?: string }>;

/** A role's state in a report. */
export type RowState = "present" | "missing" | "created" | "failed";

/** One role in a provisioning report. */
export type ProvisionRow = Readonly<{
  role: string;
  name?: string;
  harness?: string;
  pubkey?: string;
  type?: string | null;
  state: RowState;
  mismatch?: boolean;
  error?: string;
}>;

/** What `provisionTeam` reports. */
export type ProvisionResult = Readonly<{
  status: "unavailable" | "blocked" | "checked" | "partial" | "ok";
  rows: ProvisionRow[];
  error?: string;
}>;
