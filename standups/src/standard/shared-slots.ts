// Copied from shared/standard/shared-slots.ts by `npm run sync`: edit it there, then run `npm run sync`.
// The window slots Linear and Standups share (both run in Buzz's one window; docs/cross-plugin-contract.md): Linear's
// issue preview renderer, which Standups draws Linear links with, Linear's workspace and team keys, which Standups
// links the issue keys typed in a card with, and Standups' claim on a message, which Linear then leaves alone.
// Symbol.for keys, so each plugin finds the other's slot without importing it. Only the React renderer, the
// workspace's name and team keys, and the ownership predicate are shared, never a credential.
import type { ComponentType } from "react";

/** Linear's IssuePreview component, for Standups. */
export const PREVIEW_KEY: unique symbol = Symbol.for("enrichlayer.linear.preview.v1");
/** Linear's workspace and its team keys, for Standups: present once Linear has read them with the person's key. */
export const TEAM_KEYS_KEY: unique symbol = Symbol.for("enrichlayer.linear.team-keys.v1");
/** Whether Standups shows a message itself (Linear then adds no previews to it). */
export const CLAIMS_KEY: unique symbol = Symbol.for("enrichlayer.standups.claims.v1");
/** The window event either plugin dispatches when it fills or empties its slot. */
export const INTEGRATION_CHANGED = "enrichlayer.standups.integration.v1";

/** An issue preview's props: the issue, the workspaces its references name (null: any), and how to open a link. */
export type IssuePreviewProps = Readonly<{
  id: string;
  workspaces: (string | null)[];
  open?: ((url: string) => boolean) | undefined;
}>;

/** A Linear workspace as its issue links name it (linear.app/<workspace>/issue/...), and its teams' keys (GRO). */
export type SharedTeamKeys = Readonly<{ workspace: string; keys: readonly string[] }>;

/** What Standups' claim reads of a message: a message Buzz hands a renderer, or a relay event's channel and content. */
export type ClaimedMessage = Readonly<{
  channelId: string;
  content: string;
  threadRootId?: string | undefined;
  replyParentId?: string | undefined;
  forward?: unknown;
  diff?: unknown;
  agentEnvelope?: unknown;
  pluginRequest?: unknown;
  audience?: string | undefined;
}>;

declare global {
  interface Window {
    [PREVIEW_KEY]?: ComponentType<IssuePreviewProps>;
    [TEAM_KEYS_KEY]?: SharedTeamKeys;
    [CLAIMS_KEY]?: (message: ClaimedMessage) => boolean;
  }
}
