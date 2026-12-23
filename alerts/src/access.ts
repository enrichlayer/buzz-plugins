// Private alert channels. A name selects which pin to check, never who to trust.
import type { RelaySnapshot } from "@buzz/author";
import { hex } from "./incident";
import { fieldOf } from "./standard/json";
import type { Binding, Candidate, ChannelSummary, ConnectedSession, Connection, Route } from "./types";

// SHA-256 of UTF-8 JSON [community origin, channel ID, publisher key], with the issue hostname
// appended for Sentry. The Grafana page prefers the dedicated channel over the original pilot.
const routes: readonly Route[] = [
  { name: "alerts-grafana", provider: "grafana", pin: "eebd28b905c2a25450e846835a9bda9449df2629a879f45c6000d93c2c99bea1" },
  { name: "alerts", provider: "grafana", pin: "a6df76ba7dbc7844b17c3ce5a9b633dbc80b4001ceb453a33d7340ab2bff4960" },
  { name: "alerts-sentry", provider: "sentry", pin: "a7232403e619f4f2f557c41e0f283bb862f472101acd7a76f09d3721f727f9cc" },
  { name: "alerts-endpoint-middleware", provider: "sentry", pin: "e5aea752ab5342a4da1f4fc16162a7a7b6c0e622814ad393a21ac08cbca2205d" },
];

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

// Viewer-scoped evidence takes precedence over a retained roster. Older hosts supply only the roster.
function joined(c: ChannelSummary, viewer: string): boolean {
  const membership = fieldOf(c, "viewerMembership");
  const key = fieldOf(membership, "pubkey");
  if (key != null && key !== viewer) return false;
  return (fieldOf(membership, "joined") ?? c.members?.includes(viewer)) === true;
}

export function privateChannels(session: ConnectedSession, provider: Route["provider"]) {
  const channels = session.channels.list().channels ?? [];
  return routes.filter((route) => route.provider === provider).flatMap((route) =>
    channels.filter((c) =>
      c.name === route.name &&
      c.visibility === "private" &&
      !c.cached &&
      !c.metadataPending &&
      !c.archived &&
      joined(c, session.viewer),
    ).map((ch) => ({ ch, route })),
  );
}

/** Whether a binding still holds in this snapshot: same community, session, scope and generation, and the channel is
 * still on the same private route with the publisher among its members (or its roster unknown). */
export function allowedIn(c: RelaySnapshot, binding: Binding, action: "read" | "claim" = "read"): boolean {
  if (
    connected(c) !== binding.origin ||
    c.session !== binding.session ||
    c.scope !== binding.scope ||
    c.generation !== binding.generation
  )
    return false;
  return privateChannels(binding.session, binding.route.provider).some(
    ({ ch, route }) =>
      route === binding.route &&
      ch.id === binding.channel &&
      (!ch.members || ch.members.includes(binding.publisher)) &&
      (action === "read" || (route.provider === "grafana" && !fieldOf(ch, "readOnly"))),
  );
}

/** The candidate as a binding only if it matches this specific route. */
export async function verified(candidate: Candidate): Promise<Binding | undefined> {
  const { origin, channel, publisher, route, sentryHost } = candidate;
  if (!hex.test(publisher) || !channel || !origin) return;
  if ((route.provider === "sentry") !== !!sentryHost) return;
  const fields = [origin, channel, publisher];
  if (sentryHost) fields.push(sentryHost);
  const tuple = new TextEncoder().encode(JSON.stringify(fields));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", tuple));
  if (Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") === route.pin) return { ...candidate, origin };
}
