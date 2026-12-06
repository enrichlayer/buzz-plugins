// What unfurl reads of Buzz beyond the vendored @buzz/author: narrowed views of the standard's host types
// (src/standard/host.ts, Buzz v1.0.12-preview.5), each holding only the members unfurl calls.
import type { Context, Conversation, Host, Navigation, RelayData, SettingsCard } from "@buzz/author";
import type { HostServices, LinkPreviewRenderer, LinkProps, PluginSwitchProps } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { ComponentType } from "react";

/** Asks X: Buzz's host.request. */
export type Requester = Pick<Host, "request">;

/** host.readPage (Buzz 1.0.11 and later, `host.publicPages`): one GET for a public HTTPS page, no redirects followed. */
export type PageReader = Readonly<{ readPage: NonNullable<HostServices["readPage"]> }>;

/** host.requestBytes (`host.publicImages`): one GET for raw bytes, no redirects followed. */
export type ByteReader = Readonly<{ requestBytes: NonNullable<HostServices["requestBytes"]> }>;

/** Buzz's host as unfurl reads it: request always, readPage and requestBytes where this Buzz has them. */
export type UnfurlHost = Host & Partial<PageReader> & Partial<ByteReader>;

/** Whether this host can read image bytes. */
export function readsBytes(host: UnfurlHost): host is UnfurlHost & ByteReader {
  return typeof host.requestBytes === "function";
}

/** Whether this host can read pages. */
export function readsPages(host: UnfurlHost): host is UnfurlHost & PageReader {
  return typeof host.readPage === "function";
}

/** ctx.conversation's registerLinkPreview, called as it is: a host without it throws, as calling it did. */
type LinkPreviews = Readonly<{ registerLinkPreview(renderer: LinkPreviewRenderer): void }>;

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
    component: ComponentType<Partial<LinkProps> & Readonly<{ url: string }>>;
  }>): void;
}>;

/** Whether ctx.conversation can register link renderers (absent on Buzz before 1.0.11). */
export function hasLinkRenderers(conversation: unknown): conversation is LinkRenderers {
  return typeof fieldOf(conversation, "registerLink") === "function";
}

/**
 * Buzz's service `name` from its registry (ctx.reflect.get), or undefined. An optional service: unfurl does not
 * inject it, so Buzz never waits for it before activating the plugin, and a build without it reads as none.
 */
export function optionalService(ctx: Context, name: string): unknown {
  try {
    const service: unknown = ctx.reflect?.get?.(name);
    return service;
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

/** ctx.reflect.get("navigation"), when this Buzz has it. */
export function navigationService(ctx: Context): NavigationView | null {
  const service = optionalService(ctx, "navigation");
  return isWatched(service) ? service : null;
}

/** ctx.reflect.get("relay"), when this Buzz has it. */
export function relayService(ctx: Context): RelayView | null {
  const service = optionalService(ctx, "relay");
  return isWatched(service) ? service : null;
}

/** Whether a registry value is Buzz's Settings cards: register is checked, its contract is Buzz's. */
function isSettingsCards(value: unknown): value is SettingsCardsView {
  return typeof fieldOf(value, "register") === "function";
}

/** ctx.reflect.get("settingsCards"), when this Buzz has it. */
export function settingsCardsService(ctx: Context): SettingsCardsView | null {
  const service = optionalService(ctx, "settingsCards");
  return isSettingsCards(service) ? service : null;
}

/** Whether a registry value has Buzz's Switch: its props are Buzz's, unchecked. */
function hasSwitch(value: unknown): value is SwitchUi {
  return typeof fieldOf(value, "Switch") === "function";
}

/** ctx.reflect.get("ui"), Buzz's own controls, when this Buzz has its Switch. */
export function switchUi(ctx: Context): SwitchUi | null {
  const service = optionalService(ctx, "ui");
  return hasSwitch(service) ? service : null;
}
