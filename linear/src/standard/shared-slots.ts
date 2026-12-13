// Copied from shared/standard/shared-slots.ts by `npm run sync`: edit it there, then run `npm run sync`.
// The window slots Linear and Standups share (both run in Buzz's one window; docs/cross-plugin-contract.md): Linear's
// issue preview renderer, which Standups draws Linear links with, Linear's workspace and team keys, which Standups
// links the issue keys typed in a card with, Standups' claim on a message, which Linear then leaves alone, and Linear's
// narrow Sprint Focus bridge, which Standups links a posted sprint focus to its Linear issue through.
// Symbol.for keys, so each plugin finds the other's slot without importing it. Only the React renderer, the
// workspace's name and team keys, the ownership predicate and the bridge's two functions are shared, never a
// credential: the bridge runs inside Linear with Linear's own client, and answers only issue keys, titles, states and
// cycle dates.
import type { ComponentType } from "react";

/** Linear's IssuePreview component, for Standups. */
export const PREVIEW_KEY: unique symbol = Symbol.for("enrichlayer.linear.preview.v1");
/** Linear's workspace and its team keys, for Standups: present once Linear has read them with the person's key. */
export const TEAM_KEYS_KEY: unique symbol = Symbol.for("enrichlayer.linear.team-keys.v1");
/** Whether Standups shows a message itself (Linear then adds no previews to it). */
export const CLAIMS_KEY: unique symbol = Symbol.for("enrichlayer.standups.claims.v1");
/** Linear's Sprint Focus bridge, for Standups: present while Linear has a key (helper or direct). */
export const SPRINT_FOCUS_KEY: unique symbol = Symbol.for("enrichlayer.linear.sprint-focus.v1");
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

/** The signed-in person's Sprint Focus issue in one cycle, as the bridge answers it (no description, no comments). */
export type SprintFocusIssue = Readonly<{
  id: string;
  identifier: string;
  title: string;
  url: string;
  stateName: string;
  stateType: string;
  /** Whether the issue's description has a non-empty "Reviewer outcome" section. */
  reviewerOutcome: boolean;
}>;
/** One cycle of the sprint team, with the person's one open Sprint Focus issue in it, if exactly one matched. */
export type SprintFocusCycle = Readonly<{
  id: string;
  number: number;
  startsAt: string;
  endsAt: string;
  issue: SprintFocusIssue | null;
  /** How many open Sprint Focus issues matched when more than one did (0 otherwise): none is picked then. */
  ambiguousCount: number;
}>;
/** What getMySprintFocusContext answers. */
export type SprintFocusContext = Readonly<{
  viewerName: string;
  teamKey: string;
  cycles: readonly SprintFocusCycle[];
}>;
/** What submitSprintFocusLink takes: the issue, the delivered Buzz post's link and the state to move it to. */
export type SprintFocusSubmit = Readonly<{
  issueId: string;
  buzzMessageUrl: string;
  targetStateName: "In Review" | "In Progress";
  closePreviousIssueId?: string | undefined;
}>;
/** What submitSprintFocusLink answers; it never throws for a Linear failure, it answers ok: false with error. */
export type SprintFocusSubmitResult = Readonly<{
  ok: boolean;
  issueIdentifier?: string | undefined;
  /** Whether the post's link is on the issue now (attached or commented, by this call or before it). */
  linked: boolean;
  /** Whether the link was already there, so nothing was added. */
  alreadyLinked?: boolean | undefined;
  movedTo?: string | undefined;
  closedPrevious?: string | undefined;
  error?: string | undefined;
}>;
/** Linear's Sprint Focus bridge: reads the person's own Sprint Focus issues and links a delivered post to one. */
export interface LinearSprintFocusBridge {
  getMySprintFocusContext(): Promise<SprintFocusContext>;
  submitSprintFocusLink(args: SprintFocusSubmit): Promise<SprintFocusSubmitResult>;
}

declare global {
  interface Window {
    [PREVIEW_KEY]?: ComponentType<IssuePreviewProps>;
    [TEAM_KEYS_KEY]?: SharedTeamKeys;
    [CLAIMS_KEY]?: (message: ClaimedMessage) => boolean;
    [SPRINT_FOCUS_KEY]?: LinearSprintFocusBridge;
  }
}
