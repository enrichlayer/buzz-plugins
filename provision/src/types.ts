// Provision's own types: the team spec, the native agent store's records and calls, and what the page shows.

/** One role of the team: its display name and the harness family its agent runs (TEAM_SPEC). */
export type TeamRole = Readonly<{
  role: string;
  name: string;
  harness?: string;
  /** Set when the role's agent is already known: it is then matched by key, never by name. */
  pubkey?: string;
}>;

/**
 * An agent as Buzz's `app_agent_list` and `app_agent_create` return it (src-tauri/src/app_agents.rs,
 * AppAgentSummary), with the fields Provision reads. Buzz always sends them; Provision reads each one as possibly absent.
 */
export type AgentSummary = Readonly<{
  pubkey?: string;
  relay?: string;
  owner?: string;
  type?: string;
  name?: string;
  deleted?: boolean;
}>;

/** An entry of the app's agent type registry (`ctx.agents.types()`): a registered type, or a bare key. */
export type AgentTypeEntry = string | Readonly<{ key?: unknown }> | null | undefined;

/**
 * Tauri's invoke on the desktop app's `window.__TAURI_INTERNALS__`: resolves with the command's result, rejects with
 * its error. Results are untyped JSON.
 */
export type NativeInvoke = (command: string, args?: Readonly<Record<string, unknown>>) => Promise<unknown>;

declare global {
  interface Window {
    /** The desktop app's Tauri bridge; absent in the browser build. */
    __TAURI_INTERNALS__?: Readonly<{ invoke?: NativeInvoke }>;
  }
}

/** A role that already has an identity: the agent found for it, and whether its stored type differs from the resolved one. */
export type ReadyRole = Readonly<{ role: TeamRole; agent: AgentSummary; mismatch: boolean }>;

/** What `planProvisioning` reports: roles with an identity, and roles still to create. */
export type ProvisioningPlan = { ready: ReadyRole[]; create: TeamRole[] };

/** The part of Buzz's community snapshot (CommunityReader.snapshot()) that names the owner and the relay. */
export type CommunitySnapshot = Readonly<{
  viewer?: unknown;
  selected?: unknown;
  memberships?: readonly Readonly<{ id?: unknown }>[];
}>;

/** The owner and relay a new agent belongs to, or why there is none (`targetFromSnapshot`). */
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
