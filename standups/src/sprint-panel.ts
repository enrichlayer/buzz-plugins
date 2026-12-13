// The Sprint panel: who has posted a Sprint Focus for the current or upcoming sprint, beside the standups channel, as
// the Today panel (today-panel.ts) shows today's check-ins. The roster is the same (roster.ts: Control Panel's required
// team in team-daily, else the channel's members; exempt people out, duplicate keys merged), the posts are the channel's
// own over the last three weeks, plugin-posted and hand-typed alike (sprint.ts). Submitted lists people by when they
// first posted for the sprint, On time (by Monday 23:59 on their clock) or Late, with the issue key their post names and,
// for the viewer's own row, that issue's Linear state when Linear's bridge answers; a row reveals the post in the
// channel and keeps the panel open. Not yet lists the rest by name. During the hand-in window it opens on the upcoming
// sprint, otherwise on the current one.
import type { ComponentType, MouseEvent, ReactNode } from "react";
import type { Roster } from "./roster";
import { clock, FALLBACK_NOTE, rootPosts, rosterNotice } from "./roster";
import type { FoundSprintPost, Sprint } from "./sprint";
import { cycleSprints, focusSnippet, onTime, proposalDeadline, sprintName, sprintPhase, sprintPostsBy } from "./sprint";
import type { SprintFocus } from "./sprint-ui";
import { cycleFor, SPRINT_TARGET, viewerZone } from "./sprint-ui";
import type { HostPanel, PluginButtonProps } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { SprintFocusContext } from "./standard/shared-slots";
import { initial, isPlainClick, messageHref, pictureSource, revealMessage } from "./today-panel";
import type { HostChannel, HostContext, RelaySession, VisibleEvent } from "./types";

/** How far back the panel reads the channel: the current sprint's hand-in window (up to 19 days ago) and a day's margin. */
const SPRINT_READ_DAYS = 21;
/** The most posts one read asks for (Buzz's read limit). */
const SPRINT_READ_LIMIT = 500;

const hasButton = (ui: unknown): ui is Readonly<{ Button: ComponentType<PluginButtonProps> }> => typeof fieldOf(ui, "Button") === "function";

/** One person's line in the panel: their roster row and their posts for the sprint, oldest first. */
type Entry = Readonly<{ row: Roster["rows"][number]; posts: readonly FoundSprintPost[] }>;

type SprintPanelParts = Readonly<{
  ctx: HostContext;
  dailyChannel: (session: RelaySession) => HostChannel | null;
  subscribe: (listener: () => void) => () => void;
  useRoster: (session: RelaySession, channel: HostChannel, scope: string) => Roster;
  sprint: SprintFocus;
}>;

/** A post's time as the panel lists it: "Mon, Dec 21 9:15 AM" on this device's clock. */
const postedAt = (at: Date) => at.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + " " + clock(at);

/** Registers the Sprint panel where Buzz has panels and a relay. */
export function registerSprintPanel({ ctx, dailyChannel, subscribe, useRoster, sprint }: SprintPanelParts) {
  const panels = ctx.panels;
  if (!ctx.relay || typeof panels?.register !== "function") return;
  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;
  const frame = (...children: ReactNode[]) => h("div", { className: "el-today el-sprint-panel" }, ...children);
  const status = (text: string) => frame(h("p", { role: "status", className: "el-today-status" }, text));

  function Avatar({ name, src }: { name: string; src: string | undefined }) {
    const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
    return h("span", { className: "el-today-avatar", "aria-hidden": true },
      state === "loaded" ? null : initial(name),
      src && state !== "failed" ? h("img", { src, alt: "", referrerPolicy: "no-referrer", draggable: false,
        className: state === "loaded" ? "el-today-picture el-today-loaded" : "el-today-picture",
        onLoad: () => setState("loaded"), onError: () => setState("failed") }) : null);
  }

  /** The channel's posts of the last three weeks (one read on open, then every minute and on a new message). */
  function useSprintRead(session: RelaySession, dailyId: string) {
    const [read, setRead] = useState<Readonly<{ events: readonly VisibleEvent[]; partial: boolean }> | "unavailable" | null>(null);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        try {
          const since = Math.floor(Date.now() / 1000) - SPRINT_READ_DAYS * 86400 - 26 * 3600;
          const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId], since, limit: SPRINT_READ_LIMIT }], { fresh: true });
          if (!stopped) setRead({ events, partial: events.length >= SPRINT_READ_LIMIT });
        } catch {
          if (!stopped) setRead("unavailable");
        } finally { reading = false; }
      }
      void refresh();
      const timer = setInterval(() => { void refresh(); }, 60000);
      const unsubscribe = session.subscribeIncoming?.((messages) => {
        if (messages.some((message) => message.channelId === dailyId)) void refresh();
      });
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); };
    }, [session, dailyId]);
    return read;
  }

  /** Linear's context through its bridge, when it is there (read again when the bridge comes or goes). */
  function useSprintContext(): SprintFocusContext | undefined {
    const [context, setContext] = useState<SprintFocusContext | undefined>(undefined);
    useEffect(() => {
      let stopped = false;
      const load = () => { sprint.loadContext().then((value) => { if (!stopped) setContext(value); }, () => { if (!stopped) setContext(undefined); }); };
      load();
      const off = subscribe(load);
      return () => { stopped = true; off(); };
    }, []);
    return context;
  }

  /** The Current / Upcoming switch: Buzz's buttons, or plain ones that say which is pressed. */
  function sprintChoice(ui: unknown, value: "current" | "upcoming", chosen: boolean, label: string, choose: () => void): ReactNode {
    const title = (value === "current" ? "Current sprint, " : "Upcoming sprint, ") + label;
    return hasButton(ui) ? h(ui.Button, { key: value, size: "sm", variant: chosen ? "subtle" : "ghost", title, "aria-label": title, onClick: choose },
      value === "current" ? "Current" : "Upcoming")
      : h("button", { key: value, type: "button", title, "aria-pressed": chosen, onClick: choose }, value === "current" ? "Current" : "Upcoming");
  }

  function SprintPanel() {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    const { scope } = connection;
    return connection.status === "ready" && scope !== undefined ? h(SprintSession, { key: scope, session: connection.session, scope })
      : status("Connect to your Buzz community to view Standups.");
  }
  function SprintSession({ session, scope }: { session: RelaySession; scope: string }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    React.useSyncExternalStore(subscribe, () => dailyChannel(session)?.id);
    useEffect(() => { session.channels.ensureList?.(); }, [session]);
    const channel = dailyChannel(session);
    return channel ? h(SprintRoster, { key: channel.id, session, channel, scope })
      : status("Choose a standups channel on the Standups page.");
  }

  function SprintRoster({ session, channel, scope }: { session: RelaySession; channel: HostChannel; scope: string }) {
    const roster = useRoster(session, channel, scope);
    const read = useSprintRead(session, channel.id);
    const context = useSprintContext();
    const [chosen, choose] = useState<"current" | "upcoming" | null>(null);
    const [openError, setOpenError] = useState("");
    const notice = rosterNotice(roster);
    if (notice !== undefined) return status(notice);
    if (read === null) return status("Loading sprint focus posts…");
    if (read === "unavailable") return status("Sprint focus posts are unavailable.");
    const { rows, now, mine } = roster;
    const sprints = context ? cycleSprints(context.cycles) : sprint.known();
    const phase = sprintPhase(now, viewerZone(session), sprints);
    const choice = chosen ?? (phase.window === "proposal" ? "upcoming" : "current");
    const target: Sprint = choice === "upcoming" ? phase.upcoming : phase.current;
    const roots = rootPosts(read.events, channel.id, now);
    const entries: Entry[] = rows.map((row) => ({ row, posts: sprintPostsBy(roots, row.keys, target, row.tz, sprints) }));
    const submitted = entries.filter((e) => e.posts.length).sort((a, b) => +a.posts[0].at - +b.posts[0].at || a.row.name.localeCompare(b.row.name));
    const notYet = entries.filter((e) => !e.posts.length).sort((a, b) => a.row.name.localeCompare(b.row.name));
    const late = submitted.filter((e) => !onTime(e.posts[0].at, target, e.row.tz)).length;
    const ownIssue = cycleFor(context, target)?.issue;
    let ui: unknown;
    try { ui = ctx.reflect?.get?.("ui"); } catch { ui = undefined; }

    async function open(event: MouseEvent<HTMLAnchorElement>, entry: Entry, messageId: string) {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      setOpenError("");
      if (!await revealMessage(ctx, session, scope, channel.id, messageId, SPRINT_TARGET))
        setOpenError("Couldn’t open " + entry.row.name + "’s sprint focus. Find it in the channel.");
    }
    function person(entry: Entry): ReactNode {
      const { row, posts } = entry;
      const first = posts[0], latest = posts[posts.length - 1];
      const picture = pictureSource(session, row.picture);
      const name = [h(Avatar, { key: "avatar:" + (picture ?? ""), name: row.name, src: picture }),
        h("span", { key: "who", className: "el-sprint-who" },
          h("span", { className: "el-today-name" }, row.name, row === mine && " (you)"),
          latest ? h("span", { className: "el-sprint-preview" }, focusSnippet(latest.post.values, 120) || "No focus written") : null)];
      if (!first || !latest) return h("li", { key: row.id }, h("div", { className: "el-today-row" }, ...name));
      const timely = onTime(first.at, target, row.tz);
      const key = latest.post.issueKey || first.post.issueKey;
      const state = row === mine && ownIssue && (!key || ownIssue.identifier === key) ? ownIssue.stateName : "";
      return h("li", { key: row.id }, h("a", { className: "el-today-row el-sprint-row", href: messageHref(channel.id, latest.event.id),
        onClick: (event: MouseEvent<HTMLAnchorElement>) => { void open(event, entry, latest.event.id); } }, ...name,
        h("span", { className: "el-sprint-meta" },
          h("span", { className: "el-sprint-badge", "data-el-sprint-time": timely ? "on" : "late" }, timely ? "On time" : "Late"),
          key ? h("span", { className: "el-sprint-badge" }, key + (state ? " · " + state : "")) : null,
          h("time", { className: "el-today-time", dateTime: first.at.toISOString() }, postedAt(first.at)))));
    }
    const group = (title: string, list: Entry[]) => list.length > 0 &&
      h("section", { className: "el-today-group", "aria-label": title }, h("h3", null, title + " · " + list.length), h("ul", null, list.map(person)));
    return frame(
      h("header", { className: "el-today-head" },
        h("h2", null, "Sprint " + sprintName(target) + (target.number ? " · Cycle " + target.number : "")),
        h("p", null, submitted.length + " of " + rows.length + " submitted", late > 0 && " · " + late + " late",
          " · Due Mon " + proposalDeadline(target).slice(5).replace("-", "/") + ", 23:59 local", read.partial && " · Partial coverage"),
        roster.fallback ? h("p", null, FALLBACK_NOTE) : null,
        h("div", { className: "el-sprint-choice", role: "group", "aria-label": "Sprint" },
          sprintChoice(ui, "current", choice === "current", sprintName(phase.current), () => choose("current")),
          sprintChoice(ui, "upcoming", choice === "upcoming", sprintName(phase.upcoming), () => choose("upcoming")))),
      openError && h("p", { role: "alert", className: "el-today-status" }, openError),
      !rows.length && h("p", { role: "status", className: "el-today-status" }, "No one required"),
      group("Submitted", submitted),
      group("Not yet", notYet),
      h("p", { className: "el-today-status" }, "Holiday extensions are granted by your reviewer; the Monday deadline here does not know them."));
  }

  const sprintPanel: HostPanel = { id: "sprint", title: "Sprint focus", matches: (target) => target === SPRINT_TARGET,
    keepOpen: true, addressable: true, component: SprintPanel };
  panels.register(sprintPanel);
}
