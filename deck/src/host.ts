// The Buzz host as the deck reads it, built from the vendored SDK (@buzz/author) and the standard's host types
// (./standard/host, Buzz at v1.0.12-preview.5): the views only the deck reads, the members it checks for because older
// hosts lack them, and its own route data.
import type { Context, RelaySnapshot } from "@buzz/author";
import type { HostNavigation as BuzzNavigation, HostProfiles, LocalWork, ActivityTurn, PageVisit, RelaySession as BuzzRelaySession } from "./standard/host";

/** What the navigation helpers read of a relay snapshot: its status, its `origin:viewer` scope and the viewer. */
export type RelayScope = Readonly<{
  status: RelaySnapshot["status"];
  scope?: string | undefined;
  session: Readonly<{ viewer?: string | undefined }>;
}>;
/** Buzz's relay session, as ctx.relay.snapshot() gives it, with its profiles' generation (HostProfiles). */
export type RelaySession = Omit<BuzzRelaySession, "profiles"> & Readonly<{ profiles: HostProfiles }>;
/** The viewer's channel directory (session.channels.list()). */
export type ChannelDirectory = ReturnType<RelaySession["channels"]["list"]>;
/** The agent activity snapshot (session.agentActivity.snapshot()), as far as the deck reads it. */
export type ActivitySnapshot = Readonly<{ status: string; turns: readonly ActivityTurn[]; local?: readonly LocalWork[] }>;
/** Route data as the deck's pages read it: Buzz hands any JSON value, whose fields the page checks one by one (a value
 * that is not an object has none of them). */
export type RouteParams = Readonly<{
  topic?: string;
  finding?: string;
  dashboard?: string;
  sessionId?: string;
  channelId?: string;
  threadId?: string;
  messageId?: string;
  communityOrigin?: string;
}>;

/** ctx.navigation, whose open the deck checks for before using it, as older hosts lack it. */
export type HostNavigation = Omit<BuzzNavigation, "open"> & Partial<Pick<BuzzNavigation, "open">>;
/** ctx.pages, whose registry (snapshot, subscribe) the deck checks for before reading it, as older hosts lack it. */
export type HostPages = Omit<Context["pages"], "snapshot" | "subscribe"> & Partial<Pick<Context["pages"], "snapshot" | "subscribe">>;
/** The plugin Context with that navigation and those pages. */
export type HostContext = Omit<Context, "navigation" | "pages"> & Readonly<{ navigation: HostNavigation; pages: HostPages }>;
/** What the deck's pages read of their props (PageProps): the visit that opened them. */
export type DeckPageProps = { navigation?: PageVisit | undefined };
/** A Workbench session bound to a thread: the community, channel and thread, as saved on this device and in links. */
export type WorkbenchBinding = { communityOrigin: string; channelId: string; threadId: string };
