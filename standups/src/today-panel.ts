// The Today panel: who has posted a standup today, in Buzz's panel beside the standups channel, opened by the
// composer's Today action. It draws the same roster as the Standups page (roster.ts) in two groups, Checked in and
// Not yet, as Buzz's member list draws its groups; a checked-in row reveals that person's standup in the channel and
// keeps the panel beside it. Where Buzz cannot open the panel, the action opens the Standups page as before. On the
// standups channel only, Buzz's channel header also gets the panel's button (channelLauncher), pressed while it is open.
import type { ChannelLauncherProps } from "@buzz/author";
import type { ComponentType, MouseEvent, ReactNode } from "react";
import type { Roster, RosterRow } from "./roster";
import { FALLBACK_NOTE, rosterNotice, rosterTime } from "./roster";
import type { HostPanel, PluginButtonProps } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { HostChannel, HostContext, RelaySession } from "./types";

/** The Today panel's target: what the composer action and a row's message link open beside the channel. */
export const TODAY_TARGET = "enrichlayer.standups:today";

/** Opens the Today panel beside the standups channel; where Buzz cannot (no panels, or no page showing that channel
 * now), opens the Standups page as the action always did. */
export function openToday(ctx: HostContext, channelId: string) {
  try {
    if (ctx.panels?.requestOpen?.({ target: TODAY_TARGET, channelId })) return;
  } catch {}
  return ctx.navigation.open({ version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" });
}

/** A primary-button click with no modifier key; any other click keeps the link's own behaviour. */
const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  !(event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
/** The fallback href of a link to a message in a channel (Buzz's buzz://message link). */
const messageHref = (channelId: string, messageId: string) =>
  "buzz://message/?" + new URLSearchParams({ channel: channelId, id: messageId });
/** A checked-in row's time of day first, ties by name; Not yet by name. */
const byTime = (a: RosterRow, b: RosterRow) => (a.first ? +a.first : 0) - (b.first ? +b.first : 0) || a.name.localeCompare(b.name);
const byName = (a: RosterRow, b: RosterRow) => a.name.localeCompare(b.name);
/** A person's initial, as Buzz's avatar shows a person without a picture. */
const initial = (name: string) => Array.from(name.trim())[0]?.toUpperCase() || "?";
/**
 * Where to load a profile picture from: Buzz's own address for it (session.media, as Enrich Layer's personPicture
 * reads a teammate's: Buzz's proxy for relay media, the URL itself for an https image), or none when Buzz says it
 * cannot load it. Without session.media, only an https URL, as Buzz's mediaUrl accepts (src/features/relay/transport.ts:285).
 */
function pictureSource(session: RelaySession, picture: string | undefined): string | undefined {
  if (!picture) return;
  try {
    if (typeof session.media === "function") {
      const source = session.media(picture, "small");
      return typeof source === "string" && source ? source : undefined;
    }
  } catch {
    return;
  }
  return /^https:\/\//.test(picture) ? picture : undefined;
}
/** The people icon of the Today action and the header button. */
export const peoplePath = "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2 M13 7a4 4 0 11-8 0 4 4 0 018 0z M22 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75";
/** Buzz's ui.Button, when ctx.reflect.get("ui") has one (its props are Buzz's PluginButtonProps, unchecked). */
const hasButton = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> => typeof fieldOf(ui, "Button") === "function";
/** The day a roster covers, as a heading: the viewer's day, or Control Panel's UTC day. */
function dayHeading({ managed, panel, now }: Roster) {
  const options: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric" };
  // panel?.date: a managed roster is drawn only once its panel has loaded (rosterNotice).
  return managed && panel?.date ? new Date(panel.date + "T12:00:00Z").toLocaleDateString([], { ...options, timeZone: "UTC" }) + " (UTC)"
    : now.toLocaleDateString([], options);
}

type TodayPanelParts = Readonly<{
  ctx: HostContext;
  /** The standups channel the viewer chose (or their one team-daily) in a session, if any. */
  dailyChannel: (session: RelaySession) => HostChannel | null;
  /** The standups page's integration event: the chosen channel changed. */
  subscribe: (listener: () => void) => () => void;
  useRoster: (session: RelaySession, channel: HostChannel, scope: string) => Roster;
}>;

/** Registers the Today panel where Buzz has panels and a relay. */
export function registerTodayPanel({ ctx, dailyChannel, subscribe, useRoster }: TodayPanelParts) {
  const panels = ctx.panels;
  if (!ctx.relay || typeof panels?.register !== "function") return;
  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;

  const frame = (...children: ReactNode[]) => h("div", { className: "el-today" }, ...children);

  /** A person's 32px round picture, or their initial until it loads, and instead when there is none or it fails. */
  function Avatar({ name, src }: { name: string; src: string | undefined }) {
    const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
    return h("span", { className: "el-today-avatar", "aria-hidden": true },
      state === "loaded" ? null : initial(name),
      src && state !== "failed" ? h("img", { src, alt: "", referrerPolicy: "no-referrer", draggable: false,
        className: state === "loaded" ? "el-today-picture el-today-loaded" : "el-today-picture",
        onLoad: () => setState("loaded"), onError: () => setState("failed") }) : null);
  }

  /** The panel's button in Buzz's channel header, on the standups channel only: pressed while the panel is open. */
  function TodayLauncher({ context, pressed, toggle }: ChannelLauncherProps) {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    const session = connection.session;
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const dailyId = React.useSyncExternalStore(subscribe, () => dailyChannel(session)?.id);
    if (connection.status !== "ready" || connection.scope !== context.scope || !dailyId || context.channelId !== dailyId) return null;
    const label = pressed ? "Hide who has checked in" : "See who has checked in";
    const icon = h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 1.8,
      strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: peoplePath }));
    const onClick = () => toggle(TODAY_TARGET);
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }
    // Buzz's Button has no aria-expanded, so its label says what pressing it does; the plain fallback has both.
    return hasButton(ui) ? h(ui.Button, { variant: pressed ? "subtle" : "ghost", size: "sm", title: label, "aria-label": label, onClick }, icon)
      : h("button", { type: "button", className: "el-today-launcher", title: label, "aria-label": label, "aria-expanded": pressed, onClick }, icon);
  }
  const status = (text: string) => frame(h("p", { role: "status", className: "el-today-status" }, text));

  function TodayPanel() {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    const { scope } = connection;
    return connection.status === "ready" && scope !== undefined ? h(TodaySession, { key: scope, session: connection.session, scope })
      : status("Connect to your Buzz community to view Standups.");
  }

  function TodaySession({ session, scope }: { session: RelaySession; scope: string }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    React.useSyncExternalStore(subscribe, () => dailyChannel(session)?.id);
    useEffect(() => { session.channels.ensureList?.(); }, [session]);
    const channel = dailyChannel(session);
    return channel ? h(TodayRoster, { key: channel.id, session, channel, scope })
      : status("Choose a standups channel on the Standups page.");
  }

  function TodayRoster({ session, channel, scope }: { session: RelaySession; channel: HostChannel; scope: string }) {
    const roster = useRoster(session, channel, scope);
    const [openError, setOpenError] = useState("");
    const notice = rosterNotice(roster);
    if (notice !== undefined) return status(notice);
    const { rows, now, mine, partial } = roster;
    const checkedIn = rows.filter((row) => row.first).sort(byTime);
    const notYet = rows.filter((row) => !row.first).sort(byName);

    /** Reveals a checked-in person's standup in the channel, keeping this panel beside it. */
    async function open(event: MouseEvent<HTMLAnchorElement>, row: RosterRow, messageId: string) {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      setOpenError("");
      try {
        const viewer = session.viewer;
        const current = ctx.relay.snapshot();
        // A scope is the community's origin and the viewer (origin:viewer), as coding's message links read it.
        if (current.status !== "ready" || current.session !== session || current.scope !== scope || !viewer ||
            !scope.endsWith(":" + viewer)) throw new Error("Not connected");
        const result = await ctx.navigation.open({ version: 1, kind: "conversation",
          scope: { communityOrigin: scope.slice(0, -(viewer.length + 1)), viewer },
          channelId: channel.id, messageId, detail: { target: TODAY_TARGET } });
        if (result.status === "failed") throw new Error("Buzz could not open the message");
      } catch {
        setOpenError("Couldn’t open " + row.name + "’s standup. Find it in the channel.");
      }
    }

    function person(row: RosterRow): ReactNode[] {
      const first = row.first, last = row.last;
      const picture = pictureSource(session, row.picture);
      return [
        h(Avatar, { key: "avatar:" + (picture ?? ""), name: row.name, src: picture }),
        h("span", { key: "name", className: "el-today-name" }, row.name, row === mine && " (you)"),
        row.blocker ? h("span", { key: "blocker", className: "el-today-blocker", role: "img", "aria-label": "Blocker: " + row.blocker, title: row.blocker },
          h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("path", { d: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01" }))) : null,
        first ? h("span", { key: "time", className: "el-today-time" },
          h("time", { dateTime: first.toISOString() }, rosterTime(first, now)),
          last ? h(React.Fragment, null, " · Out ", h("time", { dateTime: last.toISOString() }, rosterTime(last, now))) : null) : null,
      ];
    }
    function row(r: RosterRow) {
      const messageId = r.first ? r.checkInId : undefined;
      return h("li", { key: r.id }, messageId
        ? h("a", { className: "el-today-row", href: messageHref(channel.id, messageId),
          onClick: (event: MouseEvent<HTMLAnchorElement>) => { void open(event, r, messageId); } }, ...person(r))
        : h("div", { className: "el-today-row" }, ...person(r)));
    }
    const group = (title: string, people: RosterRow[]) => people.length > 0 &&
      h("section", { className: "el-today-group", "aria-label": title }, h("h3", null, title + " · " + people.length), h("ul", null, people.map(row)));

    return frame(
      h("header", { className: "el-today-head" }, h("h2", null, dayHeading(roster)),
        h("p", null, checkedIn.length + " of " + rows.length + " checked in", partial && " · Partial coverage"),
        roster.fallback ? h("p", null, FALLBACK_NOTE) : null),
      openError && h("p", { role: "alert", className: "el-today-status" }, openError),
      !rows.length && h("p", { role: "status", className: "el-today-status" }, "No one required today"),
      group("Checked in", checkedIn),
      group("Not yet", notYet));
  }

  // keepOpen and addressable, as coding's work panel: the panel stays beside the channel when a row reveals a message.
  const todayPanel: HostPanel = { id: "today", title: "Standups", matches: (target) => target === TODAY_TARGET,
    keepOpen: true, addressable: true, component: TodayPanel };
  // The header button opens the panel as a tab in the channel's side pane, as Buzz's Pinned panel does
  // (channelPlacement "tab"), where the Today action's request opens it too. A Buzz that refuses the launcher still
  // gets the panel.
  const withLauncher: HostPanel = { ...todayPanel, channelLauncher: TodayLauncher, channelPlacement: "tab" };
  try { panels.register(withLauncher); } catch { panels.register(todayPanel); }
}
