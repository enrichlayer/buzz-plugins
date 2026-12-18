// What Reviews uses of Buzz beyond the vendored @buzz/author. Buzz's own types are the standard's
// (src/standard/host.ts, each naming where Buzz declares it); this file keeps Reviews' narrowed views of them: what a
// Buzz before preview.5 may lack is optional here and checked before use, and Deck's props for the feed panel are
// Deck's, not Buzz's.
import type { Context, Conversation, Panels } from "@buzz/author";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import type { DecisionFeedSnapshot } from "./discovery";
import type { HostConversation, HostConversationUi, HostNavigation, HostPanel, HostServices, LinkPreviewRenderer } from "./standard/host";
import { fieldOf } from "./standard/json";

export type { ConversationTarget, HostChannel as ReviewChannel } from "./standard/host";

/** Buzz's host as Reviews reads it: resolveDirectory takes `create` (false: a missing directory rejects). */
export type ReviewHost = HostServices;
/** A running host process (host.spawn). */
export type HostProcess = Awaited<ReturnType<NonNullable<ReviewHost["spawn"]>>>;
/** A host that runs processes: the desktop app. */
export type SpawningHost = ReviewHost & Required<Pick<ReviewHost, "spawn">>;
/** Whether this host runs processes. */
export const spawns = (host: ReviewHost | null | undefined): host is SpawningHost => typeof host?.spawn === "function";

/** ctx.navigation as Reviews calls it: open, checked before use for Buzz versions without it. */
export type ReviewNavigation = Partial<Pick<HostNavigation, "open">>;

/** ctx.navigation, read when called, as `ctx.navigation` was. */
export function navigation(ctx: Context): ReviewNavigation | undefined {
  // Untyped boundary: Buzz's navigation opens plugin and channel-context targets (targets.ts); the vendored SDK's does not.
  return ctx.navigation as ReviewNavigation | undefined;
}

/** ctx.conversation with its ui as Reviews reads it; a Buzz before message renderers and accessories lacks them. */
export type ReviewConversation = Omit<HostConversation, "ui" | "registerMessage" | "registerAccessory" | "registerLinkPreview"> &
  Partial<Pick<HostConversation, "registerMessage" | "registerAccessory">> & {
    ui?: HostConversationUi;
    /**
     * `rail` (contracts.ts LinkPreviewRenderer.rail) gives the card the preview rail's small slot in Buzz 1.0.16 to
     * 1.0.19; the 1.0.20 previews give every card that slot, and a Buzz before the rail ignores it.
     */
    registerLinkPreview?: ((renderer: LinkPreviewRenderer & Readonly<{ rail?: true }>) => void) | undefined;
  };

/** ctx.conversation, read when called, as `ctx.conversation` was. */
export function conversation(ctx: Context): ReviewConversation | undefined {
  // Untyped boundary: Buzz's conversation ui has Workspace (service.tsx), the vendored SDK's type does not; Reviews
  // renders ui.Thread without the channelName Buzz's type asks for (it always has), and checks registerMessage and
  // registerAccessory before calling them, for Buzz versions without them.
  return ctx.conversation as ReviewConversation | undefined;
}

/**
 * Buzz's small rail card as Reviews draws it (ctx.conversation.ui.SmallCard, Buzz 1.0.16 and later;
 * features/messages/SmallCard.tsx): a tile, a title line, a caption line, one control at its end and Buzz's remove X.
 */
export type SmallCardProps = Readonly<{
  url: string;
  open(): boolean;
  title: ReactNode;
  caption?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  dismiss?: (() => Promise<void>) | undefined;
}>;

/** Buzz's SmallCard, or null on a Buzz without it (before 1.0.16). */
export function smallCardUi(ctx: Context): ComponentType<SmallCardProps> | null {
  // Untyped boundary: Buzz's conversation ui has SmallCard (service.tsx), the vendored SDK's type does not.
  const card = fieldOf(fieldOf(ctx.conversation, "ui"), "SmallCard");
  return typeof card === "function" ? card as ComponentType<SmallCardProps> : null;
}

/** What Deck renders the requested-reviews panel with (deck/plugin.js resolves it), not Buzz's PanelProps. */
export type DecisionFeedProps = Readonly<{
  scope?: string;
  onSnapshot?: (snapshot: DecisionFeedSnapshot) => void;
  refresh?: unknown;
  audience?: string;
}>;

/** What Buzz renders a composer or message accessory with. */
export type AccessoryProps = ComponentProps<Parameters<Conversation["registerAccessory"]>[0]["component"]>;

/** What Buzz renders a panel with. */
export type PanelProps = ComponentProps<Parameters<Panels["register"]>[0]["component"]>;

/** Deck's requested-reviews feed panel: a Buzz panel whose component Deck renders with its own props. */
export type FeedPanel = Omit<HostPanel, "component"> & Readonly<{ component: ComponentType<DecisionFeedProps> }>;

/** ctx.panels as Reviews registers and opens with it; requestOpen is checked before use, for Buzz versions without it. */
export type ReviewPanels = Omit<Panels, "register" | "requestOpen"> & Partial<Pick<Panels, "requestOpen">> &
  { register(panel: HostPanel | FeedPanel): void };

/** ctx.panels, read when called, as `ctx.panels` was. */
export function panels(ctx: Context): ReviewPanels | undefined {
  // Untyped boundary: Buzz's Panel has `addressable` (panels/service.ts) and Deck renders the feed panel's component
  // with its own props; the vendored SDK's Panel has neither.
  return ctx.panels as ReviewPanels | undefined;
}
