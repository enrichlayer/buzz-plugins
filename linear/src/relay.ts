// What the plugin reads of Buzz's relay connection and local agents: snapshots read safely, the ready session and
// scope, and the navigation scope a scope names.
import type { RelaySnapshot } from "@buzz/author";
import type { HostContext } from "./host-ui";
import type { LinearRuntime } from "./runtime";

export const relaySnapshot = (ctx: HostContext) => { try { return ctx.relay?.snapshot?.() ?? null; } catch { return null; } };
export const agentsSnapshot = (ctx: HostContext) => { try { return ctx.agents?.snapshot?.() ?? null; } catch { return null; } };

/** The relay's session while it is ready. */
export const readySession = (connection: RelaySnapshot | null) => (connection?.status === "ready" ? connection.session : null);
/** The relay's scope while it is ready (a ready relay has its scope: ?? "" only tells TypeScript so). */
export const readyScope = (connection: RelaySnapshot | null) => (connection?.status === "ready" ? connection.scope ?? "" : "");

/** The navigation scope of a relay scope (`origin:viewer`). */
export const navigationScope = (scope: string) => {
  const at = scope.lastIndexOf(":");
  return { communityOrigin: scope.slice(0, at), viewer: scope.slice(at + 1) };
};

/** The person Ask agent is turned on for: the ready relay's viewer, else the viewer its scope names. */
export const agentBetaPerson = (connection: RelaySnapshot | null) => {
  if (connection?.status !== "ready") return undefined;
  const scope = typeof connection.scope === "string" ? connection.scope : "";
  return connection.session?.viewer ?? (scope.includes(":") ? scope.slice(scope.lastIndexOf(":") + 1) : undefined);
};

/** The relay connection, kept in step with Buzz. */
export function useRelayConnection(rt: LinearRuntime): RelaySnapshot | null {
  const { ctx } = rt;
  return rt.React.useSyncExternalStore(
    ctx.relay?.subscribe ?? (() => () => {}),
    ctx.relay?.snapshot ?? (() => null),
    ctx.relay?.snapshot ?? (() => null),
  );
}
