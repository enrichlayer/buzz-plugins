// The Today panel: who has posted a standup today, in Buzz's panel beside the standups channel, opened by the
// composer's Today action. It draws the same roster as the Standups page (roster.ts) in two groups, Checked in and
// Not yet, as Buzz's member list draws its groups; a checked-in row reveals that person's standup in the channel and
// keeps the panel beside it. Where Buzz cannot open the panel, the action opens the Standups page as before.
import type { MouseEvent, ReactNode } from "react";
import type { Roster, RosterRow } from "./roster";
import { rosterNotice, rosterTime } from "./roster";
import type { HostPanel } from "./standard/host";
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
      return [
        h("span", { key: "avatar", className: "el-today-avatar", "aria-hidden": true }, initial(row.name)),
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
        h("p", null, checkedIn.length + " of " + rows.length + " checked in", partial && " · Partial coverage")),
      openError && h("p", { role: "alert", className: "el-today-status" }, openError),
      !rows.length && h("p", { role: "status", className: "el-today-status" }, "No one required today"),
      group("Checked in", checkedIn),
      group("Not yet", notYet));
  }

  // keepOpen and addressable, as coding's work panel: the panel stays beside the channel when a row reveals a message.
  const todayPanel: HostPanel = { id: "today", title: "Standups", matches: (target) => target === TODAY_TARGET,
    keepOpen: true, addressable: true, component: TodayPanel };
  panels.register(todayPanel);
}
