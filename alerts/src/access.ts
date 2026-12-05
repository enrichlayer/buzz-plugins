// Who may see and claim incidents: the connected community, its private #alerts channels, and the pinned publisher.
import type { RelaySnapshot } from "@buzz/author";
import { hex } from "./incident";
import type { Binding, Candidate, ChannelSummary, Connection, RelaySession } from "./types";

/** The community origin of a ready snapshot whose scope is `origin:viewer`; undefined otherwise. */
export function connected(c: RelaySnapshot): string | undefined {
  const viewer = c?.session?.viewer;
  if (c?.status !== "ready" || typeof viewer !== "string" || !hex.test(viewer) || !c.scope?.endsWith(":" + viewer))
    return;
  return c.scope.slice(0, -(viewer.length + 1));
}

/** `connected` as a check: a non-empty origin means a scope and a viewer. */
export function isConnected(c: RelaySnapshot): c is Connection {
  return !!connected(c);
}

/** Buzz's viewer-scoped membership evidence on a channel (newer than the vendored SDK's ChannelSummary). */
function joined(c: ChannelSummary): unknown {
  const membership: unknown = "viewerMembership" in c ? c.viewerMembership : undefined;
  return typeof membership === "object" && membership !== null && "joined" in membership
    ? membership.joined
    : undefined;
}

export function privateChannels(session: RelaySession): ChannelSummary[] {
  return (session.channels.list().channels ?? []).filter(
    (c) =>
      c.name === "alerts" &&
      c.visibility === "private" &&
      !c.cached &&
      !c.metadataPending &&
      !c.archived &&
      (joined(c) ?? c.members?.some((m) => m === session.viewer)) === true,
  );
}

/** Whether a binding still holds in this snapshot: same community, session, scope and generation, and the channel is
 * still one of the viewer's private #alerts channels with the publisher among its members (or its roster unknown). */
export function allowedIn(c: RelaySnapshot, binding: Binding): boolean {
  if (
    connected(c) !== binding.origin ||
    c.session !== binding.session ||
    c.scope !== binding.scope ||
    c.generation !== binding.generation
  )
    return false;
  return privateChannels(c.session).some(
    (ch) => ch.id === binding.channel && (!ch.members || ch.members.includes(binding.publisher)),
  );
}

/** The candidate as a binding when its community, channel and publisher hash to the pin. */
export async function verified(candidate: Candidate): Promise<Binding | undefined> {
  // The pin. It stays a function-scoped `const BINDING = "<hex>"` in the built plugin.js: the bundler turns top-level
  // consts into `var`, and plugin.test.mjs swaps this exact text for a fictitious pin.
  /** SHA-256 of the UTF-8 JSON array [community origin, channel ID, publisher key]. */
  const BINDING = "a6df76ba7dbc7844b17c3ce5a9b633dbc80b4001ceb453a33d7340ab2bff4960";
  const { origin, channel, publisher } = candidate;
  if (!hex.test(publisher) || !channel || !origin) return;
  const tuple = new TextEncoder().encode(JSON.stringify([origin, channel, publisher]));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", tuple));
  if (Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") === BINDING) return { ...candidate, origin };
}
