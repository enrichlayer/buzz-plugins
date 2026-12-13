// The Today panel: who has posted a standup today, in Buzz's panel beside the standups channel, opened by the
// composer's Today action. It draws the same roster as the Standups page (roster.ts) in three groups, Checked in,
// Checked out and Not yet, as Buzz's member list draws its groups; a checked-in row reveals that person's standup in the channel and
// keeps the panel beside it. Where Buzz cannot open the panel, the action opens the Standups page as before. On the
// standups channel only, Buzz's channel header also gets the panel's button (channelLauncher), pressed while it is open.
import type { ChannelLauncherProps } from "@buzz/author";
import type { ComponentType, FocusEvent, KeyboardEvent, MouseEvent, ReactNode } from "react";
import type { Roster, RosterRow } from "./roster";
import { clock, FALLBACK_NOTE, rootPosts, rosterNotice, rosterTime } from "./roster";
import type { DayState, WeekDay } from "./week";
import { personWeek, WEEK_READ_LIMIT, weekCount, weekDates, weekName, weekSince } from "./week";
import type { HostPanel, HostPanels, PluginButtonProps } from "./standard/host";
import type { ClaimedMessage } from "./standard/shared-slots";
import { fieldOf } from "./standard/json";
import type { HostChannel, HostContext, RelaySession, VisibleEvent } from "./types";

/** The Today panel's target: what the composer action and a row's message link open beside the channel. */
export const TODAY_TARGET = "enrichlayer.standups:today";
/** A person's tab beside Today: this prefix and their first key. */
const PERSON_PREFIX = "enrichlayer.standups:person:";

/** Opens the Today panel beside the standups channel; where Buzz cannot (no panels, or no page showing that channel
 * now), opens the Standups page as the action always did. */
export function openToday(ctx: HostContext, channelId: string) {
  try {
    if (ctx.panels?.requestOpen?.({ target: TODAY_TARGET, channelId })) return;
  } catch {}
  return ctx.navigation.open({ version: 1, kind: "page", pluginId: "enrichlayer.standups", pageId: "daily" });
}

/** Reveals a post in the channel, keeping a panel tab (keep) beside it; false when it could not. Shared with the Sprint
 * panel (sprint-panel.ts). */
export async function revealMessage(ctx: HostContext, session: RelaySession, scope: string, channelId: string, messageId: string, keep: string) {
  try {
    const viewer = session.viewer;
    const current = ctx.relay.snapshot();
    // A scope is the community's origin and the viewer (origin:viewer), as coding's message links read it.
    if (current.status !== "ready" || current.session !== session || current.scope !== scope || !viewer ||
        !scope.endsWith(":" + viewer)) return false;
    const result = await ctx.navigation.open({ version: 1, kind: "conversation",
      scope: { communityOrigin: scope.slice(0, -(viewer.length + 1)), viewer },
      channelId, messageId, detail: { target: keep } });
    return result.status !== "failed";
  } catch {
    return false;
  }
}

/** A primary-button click with no modifier key; any other click keeps the link's own behaviour. */
export const isPlainClick = (event: MouseEvent<HTMLElement>) =>
  !(event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
/** The fallback href of a link to a message in a channel (Buzz's buzz://message link). */
export const messageHref = (channelId: string, messageId: string) =>
  "buzz://message/?" + new URLSearchParams({ channel: channelId, id: messageId });
/** A checked-in row's time of day first, ties by name; Not yet by name. */
const byTime = (a: RosterRow, b: RosterRow) => (a.first ? +a.first : 0) - (b.first ? +b.first : 0) || a.name.localeCompare(b.name);
/** A checked-out row's check-out time first, ties by name. */
const byOut = (a: RosterRow, b: RosterRow) => (a.last ? +a.last : 0) - (b.last ? +b.last : 0) || a.name.localeCompare(b.name);
const byName = (a: RosterRow, b: RosterRow) => a.name.localeCompare(b.name);
/** A person's initial, as Buzz's avatar shows a person without a picture. */
export const initial = (name: string) => Array.from(name.trim())[0]?.toUpperCase() || "?";
/**
 * Where to load a profile picture from: Buzz's own address for it (session.media, as Enrich Layer's personPicture
 * reads a teammate's: Buzz's proxy for relay media, the URL itself for an https image), or none when Buzz says it
 * cannot load it. Without session.media, only an https URL, as Buzz's mediaUrl accepts (src/features/relay/transport.ts:285).
 */
export function pictureSource(session: RelaySession, picture: string | undefined): string | undefined {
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

/** Buzz's preview card timing (src/shared/design-system/ui/hoverIntent.ts:14, :23): shown after a 300 ms rest, hidden 75 ms after leaving. */
const CARD_DELAY_MS = 300, CARD_CLOSE_MS = 75;
/** Each day state's icon (24px paths) and words. */
const DAY_ICONS: Readonly<Record<DayState, string>> = {
  in: "M20 6 9 17l-5-5",
  missed: "M18 6 6 18 M6 6l12 12",
  open: "M12 7v5l3 2 M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  future: "M15 12a3 3 0 11-6 0 3 3 0 016 0z",
  unknown: "M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3 M12 17h.01",
};
const DAY_WORDS: Readonly<Record<DayState, string>> = {
  in: "checked in", missed: "did not check in", open: "today, not checked in yet", future: "still to come", unknown: "unknown",
};
const BLOCKER_PATH = "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z M12 9v4 M12 17h.01";
/** A weekday's short name (Mon) for a date (YYYY-MM-DD). */
const weekday = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: "short" }); };
/** A week as words, for screen readers: its name, the count, and each day. */
/** When a post was made, on its person's clock. */
const postTime = (post: VisibleEvent, tz: string | undefined) => clock(new Date(post.created_at * 1000), tz);
/** One day as words: the check-in (with its time) and the check-out, and a blocker. */
function dayWords(d: WeekDay, tz: string | undefined) {
  const checkIn = d.state === "in" && d.standup ? "checked in " + postTime(d.standup, tz) : DAY_WORDS[d.state];
  const checkOut = d.checkOut ? ", checked out " + postTime(d.checkOut, tz) : d.state === "in" ? ", not checked out" : "";
  return weekday(d.date) + " " + checkIn + checkOut + (d.blocker ? ", reported a blocker" : "");
}
function weekWords(dates: readonly string[], days: readonly WeekDay[], tz: string | undefined) {
  const { checked, of } = weekCount(days);
  return "This week, " + weekName(dates) + ": " + checked + " of " + of + " days. " +
    days.map((d) => dayWords(d, tz)).join("; ") + "." +
    (days.some((d) => d.state === "unknown") ? " Earlier days unknown." : "");
}
/** The check-out mark: an arrow out of a door; a short dash where there is none. */
const OUT_PATH = "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9", NO_OUT_PATH = "M8 12h8";

type TodayPanelParts = Readonly<{
  ctx: HostContext;
  /** The standups channel the viewer chose (or their one team-daily) in a session, if any. */
  dailyChannel: (session: RelaySession) => HostChannel | null;
  /** The standups page's integration event: the chosen channel changed. */
  subscribe: (listener: () => void) => () => void;
  useRoster: (session: RelaySession, channel: HostChannel, scope: string) => Roster;
  /** The channel's standup card, which a person's tab draws each standup with. */
  StandupCard: ComponentType<{ message: ClaimedMessage }>;
}>;

/** Registers the Today panel where Buzz has panels and a relay. */
export function registerTodayPanel({ ctx, dailyChannel, subscribe, useRoster, StandupCard }: TodayPanelParts) {
  const panels = ctx.panels;
  if (!ctx.relay || typeof panels?.register !== "function") return;
  const React = ctx.react;
  const { createElement: h, useEffect, useRef, useState } = React;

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

  /** The channel's posts this week (one read when the panel opens, again every minute and on a new message), or "unavailable". */
  function useWeekRead(session: RelaySession, dailyId: string) {
    const [read, setRead] = useState<Readonly<{ events: readonly VisibleEvent[]; readFrom?: Date | undefined }> | "unavailable" | null>(null);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        try {
          const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], since: weekSince(new Date()), limit: WEEK_READ_LIMIT }], { fresh: true });
          // A read that hit the limit has the newest posts: days before its oldest are not known.
          const oldest = events.reduce((min, e) => Math.min(min, e.created_at), Infinity);
          if (!stopped) setRead({ events, readFrom: events.length >= WEEK_READ_LIMIT ? new Date(oldest * 1000) : undefined });
        } catch {
          if (!stopped) setRead("unavailable");
        } finally { reading = false; }
      }
      refresh();
      const timer = setInterval(refresh, 60000);
      const unsubscribe = session.subscribeIncoming?.((messages) => {
        if (messages.some((message) => message.channelId === dailyId)) refresh();
      });
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); };
    }, [session, dailyId]);
    return read;
  }

  /** A person's week as the hover card draws it: the week's name and count, then Mon to Fri with icons. */
  const icon = (path: string, className: string) => h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2,
    strokeLinecap: "round", strokeLinejoin: "round", className, "aria-hidden": true }, h("path", { d: path }));
  type WeekCardProps = { dates: readonly string[]; days: readonly WeekDay[] | null; outsideNote: boolean; tz: string | undefined; channelId: string;
    place: Readonly<{ top: number; above: boolean }>; reveal: (messageId: string) => void; keep: () => void; release: () => void; leave: (event: FocusEvent<HTMLElement>) => void;
    close: (event: KeyboardEvent<HTMLElement>) => void };
  /**
   * A person's week as the hover card draws it: the week's name and count, then Mon to Fri, each with its check-in mark
   * and its check-out mark. A day's check-in and check-out are links that reveal that message in the channel.
   */
  function WeekCard({ dates, days, outsideNote, tz, channelId, place, reveal: show, keep, release, leave, close }: WeekCardProps) {
    const count = days && weekCount(days);
    const link = (post: VisibleEvent, label: string, mark: ReactNode) => h("a", { className: "el-today-day-link", href: messageHref(channelId, post.id),
      "aria-label": label, title: label, onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        show(post.id);
      } }, mark);
    return h("div", { className: "el-today-week" + (place.above ? " el-today-week-above" : ""), style: { top: place.top }, role: "group",
      "aria-label": "This week", onMouseEnter: keep, onMouseLeave: release, onBlur: leave, onKeyDown: close },
      h("p", { className: "el-today-week-head" }, h("strong", null, weekName(dates)), count ? " · " + count.checked + " of " + count.of + " days" : null),
      days ? h("ol", { className: "el-today-days" },
        h("li", { key: "legend", className: "el-today-days-legend", "aria-hidden": true }, h("span", null, "\u00a0"), h("span", null, "In"), h("span", null, "Out")),
        days.map((d) => {
          const name = weekday(d.date);
          const inMark = icon(DAY_ICONS[d.state], "el-today-day-icon");
          const outMark = icon(d.checkOut ? OUT_PATH : NO_OUT_PATH, "el-today-day-out");
          return h("li", { key: d.date, "data-el-state": d.state, "data-el-out": d.checkOut ? "yes" : "no", "aria-label": dayWords(d, tz) },
            h("span", { "aria-hidden": true }, name),
            d.state === "in" && d.standup ? link(d.standup, name + " check-in, " + postTime(d.standup, tz), inMark) : h("span", { className: "el-today-day-mark" }, inMark),
            d.checkOut ? link(d.checkOut, name + " check-out, " + postTime(d.checkOut, tz), outMark) : h("span", { className: "el-today-day-mark" }, outMark),
            d.blocker ? icon(BLOCKER_PATH, "el-today-day-blocker") : null);
        }))
        : h("p", null, "Loading this week…"),
      days?.some((d) => d.state === "unknown") ? h("p", null, "And earlier days unknown") : null,
      outsideNote ? h("p", null, "Check-ins made outside Buzz are not counted.") : null);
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

  const reveal = (session: RelaySession, scope: string, channelId: string, messageId: string, keep: string) =>
    revealMessage(ctx, session, scope, channelId, messageId, keep);
  /** Opens a person's tab beside Today (Buzz adds a tab, or selects theirs if open); false where it cannot. */
  function openPerson(channelId: string, row: RosterRow) {
    try {
      return !!ctx.panels?.requestOpen?.({ target: PERSON_PREFIX + row.keys[0], channelId });
    } catch {
      return false;
    }
  }

  // A person's tab: their week, newest day first, each standup drawn as the channel draws it.
  const hostPanels: HostPanels = panels;
  const useTabTitle = typeof hostPanels.useTabTitle === "function" ? hostPanels.useTabTitle : () => {};
  function PersonPanel({ target }: { target: string }) {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    const { scope } = connection;
    return connection.status === "ready" && scope !== undefined
      ? h(PersonSession, { key: scope, session: connection.session, scope, personKey: target.slice(PERSON_PREFIX.length) })
      : status("Connect to your Buzz community to view Standups.");
  }
  function PersonSession({ session, scope, personKey }: { session: RelaySession; scope: string; personKey: string }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    React.useSyncExternalStore(subscribe, () => dailyChannel(session)?.id);
    const channel = dailyChannel(session);
    return channel ? h(PersonWeek, { key: channel.id, session, channel, scope, personKey })
      : status("Choose a standups channel on the Standups page.");
  }
  function PersonWeek({ session, channel, scope, personKey }: { session: RelaySession; channel: HostChannel; scope: string; personKey: string }) {
    const roster = useRoster(session, channel, scope);
    const weekRead = useWeekRead(session, channel.id);
    const [openError, setOpenError] = useState("");
    const row = roster.rows.find((r) => r.keys.includes(personKey));
    useTabTitle(row?.name ?? "Standups");
    const notice = rosterNotice(roster);
    if (notice !== undefined) return status(notice);
    if (!row) return status("This person is not on today's roster.");
    if (weekRead === null) return status("Loading this week…");
    if (weekRead === "unavailable") return status("This week's posts are unavailable.");
    const { now } = roster;
    const dates = weekDates(now);
    const days = personWeek(rootPosts(weekRead.events, channel.id, now), row.keys, row.tz, dates, now, channel.id, weekRead.readFrom,
      !roster.managed && row === roster.mine && row.first ? row.first : undefined);
    const { checked, of } = weekCount(days);
    const picture = pictureSource(session, row.picture);
    const dayName = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }); };
    return frame(
      h("header", { className: "el-today-head el-today-person" },
        h(Avatar, { key: "avatar:" + (picture ?? ""), name: row.name, src: picture }),
        h("div", null, h("h2", null, row.name, row === roster.mine && " (you)"),
          h("p", null, weekName(dates) + " · " + checked + " of " + of + " days"))),
      openError && h("p", { role: "alert", className: "el-today-status" }, openError),
      h("ol", { className: "el-today-person-days" }, [...days].reverse().filter((d) => d.state !== "future").map((d) =>
        h("li", { key: d.date, "data-el-state": d.state },
          h("h3", null, dayName(d.date)),
          d.standup ? h(React.Fragment, null,
            h("p", null, "Checked in at " + clock(new Date(d.standup.created_at * 1000), row.tz),
              d.checkOut ? " · Out " + postTime(d.checkOut, row.tz) : null),
            h(StandupCard, { message: { channelId: channel.id, content: d.standup.content } }),
            h("a", { className: "el-today-show", href: messageHref(channel.id, d.standup.id),
              onClick: async (event: MouseEvent<HTMLAnchorElement>) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                setOpenError("");
                if (d.standup && !await reveal(session, scope, channel.id, d.standup.id, PERSON_PREFIX + personKey))
                  setOpenError("Couldn’t open this standup. Find it in the channel.");
              } }, "Show in channel"),
            d.checkOut ? h("a", { className: "el-today-show", href: messageHref(channel.id, d.checkOut.id),
              onClick: async (event: MouseEvent<HTMLAnchorElement>) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                setOpenError("");
                if (d.checkOut && !await reveal(session, scope, channel.id, d.checkOut.id, PERSON_PREFIX + personKey))
                  setOpenError("Couldn’t open this check-out. Find it in the channel.");
              } }, "Show check-out in channel") : null)
            : h("p", null, d.state === "open" ? "Not checked in yet today." : d.state === "unknown" ? "Unknown: earlier posts are past what one read gives."
              : "No standup.")))),
      h("p", { className: "el-today-status" }, "This week only, from the channel's posts" +
        (roster.managed ? "; a check-in made outside Buzz is not shown" : "") + "."));
  }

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
    const weekRead = useWeekRead(session, channel.id);
    // The hover card: the row it is for and where it sits in the panel.
    const [card, setCard] = useState<Readonly<{ id: string; top: number; above: boolean }> | null>(null);
    const cardTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // Focus returning to a row from its card (Escape) does not open the card again.
    const returning = useRef(false);
    const idPrefix = React.useId();
    useEffect(() => () => clearTimeout(cardTimer.current), []);
    const notice = rosterNotice(roster);
    if (notice !== undefined) return status(notice);
    const { rows, now, mine, partial } = roster;
    const checkedIn = rows.filter((row) => row.first).sort(byTime);
    const working = checkedIn.filter((row) => !row.last);
    const checkedOut = rows.filter((row) => row.last).sort(byOut);
    const notYet = rows.filter((row) => !row.first && !row.last).sort(byName);

    /** Reveals a checked-in person's standup in the channel, keeping this panel beside it. */
    /** A row's plain click: the person's tab beside Today, else (no second tab here) their standup in the channel. */
    async function open(event: MouseEvent<HTMLElement>, row: RosterRow, messageId: string | undefined) {
      if (event.currentTarget.tagName === "A" && !isPlainClick(event)) return;
      if (openPerson(channel.id, row)) { event.preventDefault(); return; }
      if (!messageId) return;
      event.preventDefault();
      setOpenError("");
      if (!await reveal(session, scope, channel.id, messageId, TODAY_TARGET)) setOpenError("Couldn’t open " + row.name + "’s standup. Find it in the channel.");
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
    const dates = weekDates(now);
    const roots = weekRead && weekRead !== "unavailable" ? rootPosts(weekRead.events, channel.id, now) : null;
    const readFrom = weekRead && weekRead !== "unavailable" ? weekRead.readFrom : undefined;
    // Control Panel's roster counts check-ins made outside Buzz, which the week (posts only) cannot see.
    const outsideNote = roster.managed && rows.some((r) => r.first && !r.checkInId);
    const weekOf = (r: RosterRow) => roots && personWeek(roots, r.keys, r.tz, dates, now, channel.id, readFrom,
      !roster.managed && r === mine && r.first ? r.first : undefined);

    /** Shows the card for a row, below it (above when the row is low in the panel), now or after Buzz's rest. */
    function showCard(element: HTMLElement, id: string, delay: number) {
      clearTimeout(cardTimer.current);
      const place = () => {
        const panel = element.closest(".el-today");
        if (!panel) return;
        const above = element.getBoundingClientRect().bottom - panel.getBoundingClientRect().top > panel.clientHeight * .6;
        setCard({ id, above, top: above ? element.offsetTop - 4 : element.offsetTop + element.offsetHeight + 4 });
      };
      if (delay) cardTimer.current = setTimeout(place, delay); else place();
    }
    /** Reveals a day's check-in or check-out from the card, keeping the Today panel beside it. */
    async function revealFromCard(row: RosterRow, messageId: string) {
      setOpenError("");
      if (!await reveal(session, scope, channel.id, messageId, TODAY_TARGET)) setOpenError("Couldn’t open " + row.name + "’s post. Find it in the channel.");
    }
    function hideCard(delay: number) {
      clearTimeout(cardTimer.current);
      if (delay) cardTimer.current = setTimeout(() => setCard(null), delay); else setCard(null);
    }
    function row(r: RosterRow, index: number) {
      const messageId = r.first ? r.checkInId : undefined;
      const week = weekOf(r);
      const describedBy = idPrefix + "week-" + index + "-" + (r.first ? "in" : "not");
      const hover = {
        "aria-describedby": week ? describedBy : undefined,
        onMouseEnter: (event: MouseEvent<HTMLElement>) => showCard(event.currentTarget, r.id, CARD_DELAY_MS),
        onMouseLeave: () => hideCard(CARD_CLOSE_MS),
        onFocus: (event: FocusEvent<HTMLElement>) => { if (!returning.current) showCard(event.currentTarget, r.id, 0); },
        // Tab from the row moves into its card's day links: the card stays while focus is in the row's item.
        onBlur: (event: FocusEvent<HTMLElement>) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) hideCard(0); },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => { if (event.key === "Escape" && card) { event.stopPropagation(); hideCard(0); } },
      };
      const tabs = typeof ctx.panels?.requestOpen === "function";
      return h("li", { key: r.id }, messageId
        ? h("a", { className: "el-today-row", href: messageHref(channel.id, messageId), ...hover,
          onClick: (event: MouseEvent<HTMLAnchorElement>) => { void open(event, r, messageId); } }, ...person(r))
        // A Not yet row opens the person's tab where Buzz has one, and takes focus for its week either way.
        : h("div", { className: "el-today-row", tabIndex: 0, ...hover, ...(tabs ? { role: "button",
          onClick: (event: MouseEvent<HTMLElement>) => { void open(event, r, undefined); },
          onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openPerson(channel.id, r); }
            else hover.onKeyDown(event);
          } } : {}) }, ...person(r)),
        week ? h("span", { id: describedBy, className: "el-today-sr" }, weekWords(dates, week, r.tz)) : null,
        card?.id === r.id ? h(WeekCard, { dates, days: week, outsideNote, tz: r.tz, channelId: channel.id, place: card,
          reveal: (id) => { void revealFromCard(r, id); },
          keep: () => clearTimeout(cardTimer.current),
          release: () => hideCard(CARD_CLOSE_MS),
          leave: (event) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) hideCard(0); },
          close: (event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            hideCard(0);
            returning.current = true;
            event.currentTarget.parentElement?.querySelector<HTMLElement>(".el-today-row")?.focus();
            returning.current = false;
          } }) : null);
    }
    const group = (title: string, people: RosterRow[]) => people.length > 0 &&
      h("section", { className: "el-today-group", "aria-label": title }, h("h3", null, title + " · " + people.length), h("ul", null, people.map(row)));

    return frame(
      h("header", { className: "el-today-head" }, h("h2", null, dayHeading(roster)),
        h("p", null, checkedIn.length + " of " + rows.length + " checked in",
          checkedOut.length > 0 && " · " + checkedOut.length + " checked out", partial && " · Partial coverage"),
        roster.fallback ? h("p", null, FALLBACK_NOTE) : null),
      openError && h("p", { role: "alert", className: "el-today-status" }, openError),
      !rows.length && h("p", { role: "status", className: "el-today-status" }, "No one required today"),
      group("Checked in", working),
      group("Checked out", checkedOut),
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
  const personPanel: HostPanel = { id: "person", title: "Standups", matches: (target) => target.startsWith(PERSON_PREFIX) && target.length > PERSON_PREFIX.length,
    keepOpen: true, addressable: true, component: PersonPanel };
  panels.register(personPanel);
}
