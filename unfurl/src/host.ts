// What unfurl reads of Buzz beyond the vendored @buzz/author: narrowed views of the standard's host types
// (src/standard/host.ts, Buzz v1.0.12-preview.5), each holding only the members unfurl calls.
import type { Context, Conversation, Host, Navigation, RelayData, SettingsCard } from "@buzz/author";
import type { HostServices, LinkPreviewProps, LinkPreviewRenderer, LinkProps, PluginButtonProps, PluginSwitchProps } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { ComponentType, ReactNode } from "react";

/** Asks X: Buzz's host.request. */
export type Requester = Pick<Host, "request">;

/** host.readPage (Buzz 1.0.11 and later, `host.publicPages`): one GET for a public HTTPS page, no redirects followed. */
export type PageReader = Readonly<{ readPage: NonNullable<HostServices["readPage"]> }>;

/** host.requestBytes (`host.publicImages`): one GET for raw bytes, no redirects followed. */
export type ByteReader = Readonly<{ requestBytes: NonNullable<HostServices["requestBytes"]> }>;

/** Buzz's host as unfurl reads it: request always, readPage and requestBytes where this Buzz has them. */
export type UnfurlHost = Host & Partial<PageReader> & Partial<ByteReader>;

/** Whether this host can read pages. */
export function readsPages(host: UnfurlHost): host is UnfurlHost & PageReader {
  return typeof host.readPage === "function";
}

/** Whether this host can read image bytes. */
export function readsBytes(host: UnfurlHost): host is UnfurlHost & ByteReader {
  return typeof host.requestBytes === "function";
}

/**
 * A card's props: the standard's LinkPreviewProps and Buzz's `dismiss` (contracts.ts:175-191, v1.0.12-preview.5;
 * absent at v1.0.11), present only when the viewer may edit the message: one edit that rewrites the card's link as
 * <url>, rejecting with an Error when the message changed so the link is no longer there as drawn.
 */
export type PreviewProps = LinkPreviewProps & Readonly<{
  dismiss?: (() => Promise<void>) | undefined;
  /** The slot Buzz draws a rail card in (contracts.ts LinkPreviewProps.size, Buzz 1.0.16 and later); absent before. */
  size?: "small" | "large" | undefined;
  /** Tells Buzz what a rail card has to show (contracts.ts LinkPreviewProps.report): `empty` takes its slot away. */
  report?: ((content: "loading" | "found" | "empty") => void) | undefined;
}>;

/** What a rail card can draw (contracts.ts CardSizes): Buzz's small card, or large at a shape (width over height). */
export type CardSizes = Readonly<{ small?: true; large?: Readonly<{ aspect: number }>; prefer?: "small" | "large" }>;

/** ctx.conversation's registerLinkPreview, called as it is: a host without it throws, as calling it did. */
type LinkPreviews = Readonly<{
  registerLinkPreview(renderer: Omit<LinkPreviewRenderer, "component"> & Readonly<{
    component: ComponentType<PreviewProps>;
    drafts?: true;
    /** Buzz 1.0.16 and later (contracts.ts LinkPreviewRenderer.rail, .sizes): a fixed slot in the message's preview rail. Ignored before. */
    rail?: true;
    sizes?: (url: string) => CardSizes | undefined;
  }>): void;
}>;

/** ctx.conversation with registerLinkPreview, read when called, as `ctx.conversation.registerLinkPreview` was. */
export function linkPreviews(ctx: Context): Conversation & LinkPreviews {
  // Untyped boundary: Buzz's conversation service has registerLinkPreview (service.tsx), the vendored SDK's type does not.
  return ctx.conversation as Conversation & LinkPreviews;
}

/** ctx.conversation's registerLink (Buzz 1.0.11 and later): draws a link's text inside Buzz's own anchor. */
export type LinkRenderers = Readonly<{
  registerLink(renderer: Readonly<{
    id: string;
    title: string;
    matches(url: string): boolean;
    /** Buzz's MatchOrder: a number, or one per URL (both at v1.0.11 and v1.0.12-preview.5). */
    order?: number | ((url: string) => number);
    className?: string;
    component: ComponentType<Partial<LinkProps> & Readonly<{ url: string }>>;
  }>): void;
}>;

/** Whether ctx.conversation can register link renderers (absent on Buzz before 1.0.11). */
export function hasLinkRenderers(conversation: unknown): conversation is LinkRenderers {
  return typeof fieldOf(conversation, "registerLink") === "function";
}

/** Buzz's ui registry entry (ctx.reflect.get("ui")), an optional service, or undefined on a Buzz without it. */
function uiService(ctx: Context): unknown {
  try {
    const service: unknown = ctx.reflect?.get?.("ui");
    return service;
  } catch {
    return undefined;
  }
}

/** A service unfurl injects, read as unknown until checked: a test (or a host that lost it) may lack it. */
function injected(read: () => unknown): unknown {
  try {
    return read();
  } catch {
    return undefined;
  }
}

/** Buzz's navigation as unfurl reads it: the place this window shows, and when it changes. */
export type NavigationView = Pick<Navigation, "snapshot" | "subscribe">;
/** Buzz's relay as unfurl reads it: the community's session, its channels, and when they change. */
export type RelayView = Pick<RelayData, "snapshot" | "subscribe">;
/** Buzz's Settings cards (ctx.settingsCards), as unfurl adds one. */
export type SettingsCardsView = Readonly<{ register(card: SettingsCard): void }>;
/** Buzz's switch (ctx.reflect.get("ui").Switch), the one control the settings card uses. */
export type SwitchUi = Readonly<{ Switch: ComponentType<PluginSwitchProps> }>;

/** Whether a registry value has snapshot() and subscribe(): their shapes are Buzz's, unchecked beyond that. */
function isWatched(value: unknown): value is NavigationView & RelayView {
  return typeof fieldOf(value, "snapshot") === "function" && typeof fieldOf(value, "subscribe") === "function";
}

/** ctx.navigation, when present. */
export function navigationService(ctx: Context): NavigationView | null {
  const service = injected(() => ctx.navigation);
  return isWatched(service) ? service : null;
}

/** ctx.relay, when present. */
export function relayService(ctx: Context): RelayView | null {
  const service = injected(() => ctx.relay);
  return isWatched(service) ? service : null;
}

/** Whether a registry value is Buzz's Settings cards: register is checked, its contract is Buzz's. */
function isSettingsCards(value: unknown): value is SettingsCardsView {
  return typeof fieldOf(value, "register") === "function";
}

/** ctx.settingsCards, when present. */
export function settingsCardsService(ctx: Context): SettingsCardsView | null {
  const service = injected(() => ctx.settingsCards);
  return isSettingsCards(service) ? service : null;
}

/** Whether a registry value has Buzz's Switch: its props are Buzz's, unchecked. */
function hasSwitch(value: unknown): value is SwitchUi {
  return typeof fieldOf(value, "Switch") === "function";
}

/** ctx.reflect.get("ui"), Buzz's own controls, when this Buzz has its Switch. */
export function switchUi(ctx: Context): SwitchUi | null {
  const service = uiService(ctx);
  return hasSwitch(service) ? service : null;
}

/** Buzz's button (ctx.reflect.get("ui").Button), which a card's X is drawn with. */
export type ButtonUi = Readonly<{ Button: ComponentType<PluginButtonProps> }>;

/** Buzz's small rail card (ctx.conversation.ui.SmallCard, Buzz 1.0.16 and later; features/messages/SmallCard.tsx). */
export type SmallCardProps = Readonly<{
  url: string;
  open(): boolean;
  title: ReactNode;
  caption?: ReactNode;
  image?: string | undefined;
  icon?: ReactNode;
  loading?: boolean | undefined;
  dismiss?: (() => Promise<void>) | undefined;
}>;
export type SmallCardUi = ComponentType<SmallCardProps>;

/** Buzz's SmallCard, or null on a Buzz without it (before 1.0.16). */
export function smallCardUi(ctx: Context): SmallCardUi | null {
  const ui = fieldOf(ctx.conversation, "ui");
  const card = fieldOf(ui, "SmallCard");
  return typeof card === "function" ? card as SmallCardUi : null;
}

/** Whether a registry value has Buzz's Button: its props are Buzz's, unchecked. */
function hasButton(value: unknown): value is ButtonUi {
  return typeof fieldOf(value, "Button") === "function";
}

/** ctx.reflect.get("ui"), Buzz's own controls, when this Buzz has its Button. */
export function buttonUi(ctx: Context): ButtonUi | null {
  const service = uiService(ctx);
  return hasButton(service) ? service : null;
}

/** The active bundled web renderer from Buzz's conversation.linkPreviews contribution
 * reader (Buzz 1.0.21). Its own matcher knows which links the user enabled cards for. */
export type WebRenderer = {
  matches(url: string): boolean;
  component: ComponentType<PreviewProps>;
};

export function webRenderer(ctx: Context): WebRenderer | null {
  const reader = fieldOf(ctx.conversation, "linkPreviews");
  const snapshot = fieldOf(reader, "snapshot");
  if (typeof snapshot !== "function") return null;
  const entries: unknown = snapshot.call(reader);
  if (!Array.isArray(entries)) return null;
  const entry: unknown = entries.find(item => fieldOf(item, "key") === "buzz.web-previews/web");
  return typeof fieldOf(entry, "matches") === "function" && typeof fieldOf(entry, "component") === "function"
    ? entry as WebRenderer : null;
}
