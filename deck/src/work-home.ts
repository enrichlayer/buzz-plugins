// The Work view: where the viewer's review decisions and permission requests are (Reviews' page, and threads with Coding
// controls beside them: Deck draws no other plugin's components), the team's blockers, and the recent work threads,
// remembered per relay session.
import type { RelaySnapshot } from "@buzz/author";
import type { ReactElement } from "react";
import type { RelaySession } from "./host";
import type { HostTarget } from "./standard/host";
import { conversationNavigationTarget } from "./navigation";
import { ISSUE_ID, OPERATION_ID } from "./operations";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { noSnapshot, noSubscribe } from "./runtime";
import { readTopicSnapshot } from "./snapshots";
import { relativeTime } from "./time";
import { viewData } from "./topics";
import { list } from "./standard/json";
import type { TeamBlockerRow, WorkSaved } from "./view-types";
import type { WorkConversation } from "./work";
import { WORK_DETAILS_TARGET, workConversations } from "./work";
import type { WorkThreads } from "./work-threads";

/** Focuses an element the Work view returns to (key names it), restoring the scroll. */
type RestoreFocus = (el: HTMLElement | null, key: string) => void;
/** The Work view's team blockers from the workflows or dispatch topic, refreshed with the decisions. */
type TeamBlockersProps = { topic: string; refresh: number; onSource: (topic: string, id: string | undefined) => void; saved: WorkSaved };
/** The Work view in one relay session: its saved place, and the views it opens. */
type WorkQueueProps = { connection: RelaySnapshot; saved: WorkSaved; onThreads: () => void; onSource: (topic: string, id: string | undefined) => void };

/** The Work view. */
export function createWorkHome(rt: DeckRuntime, ui: DeckParts, threads: WorkThreads) {
  const { ctx, controller, React, h } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;
  const { WorkThreadTitle } = threads;
  const { PluginPageLink } = ui;
  // Keep the Work view's place per signed-in relay session: a new session cannot inherit another viewer's filter or focus.
  const workLocations = new WeakMap<RelaySession, WorkSaved>();
  function RecentWorkThreads({ session, onVisit, restore }: { session: RelaySession; onVisit: (row: WorkConversation) => void; restore: RestoreFocus }): ReactElement {
    const activity = session.agentActivity;
    const feed = useSyncExternalStore(activity?.subscribe ?? noSubscribe, activity?.snapshot ?? noSnapshot, noSnapshot);
    const directory = useSyncExternalStore(session.channels?.subscribeList ?? noSubscribe, session.channels?.list ?? noSnapshot, noSnapshot);
    useEffect(() => activity?.activate?.(), [activity]);
    useEffect(() => { session.channels?.ensureList?.(); }, [session]);
    const channels = new Map(list(directory?.channels).filter(channel => !channel.cached && !channel.metadataPending && !channel.hidden)
      .map(channel => [channel.id, channel]));
    const rows = workConversations(feed).filter(row => channels.has(row.channelId));
    const seen = new Set<string>(), latest: WorkConversation[] = [];
    for (const row of rows) {
      const thread = JSON.stringify([row.channelId, row.threadId]);
      if (seen.has(thread)) continue;
      seen.add(thread);
      latest.push(row);
      if (latest.length === 5) break;
    }
    return h("section", { "aria-label": "Recent thread activity" }, h("h3", null, "Recent thread activity"),
      latest.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, latest.map(row =>
        h("li", { key: row.key }, h("button", { type: "button", className: "el-deck-quiet", ref: (el: HTMLButtonElement | null) => restore(el, "thread:" + row.key), onClick: () => onVisit(row) },
          h(WorkThreadTitle, { session, row, fallback: "Thread " + row.threadId.slice(0, 8) })),
          h("div", { className: "el-deck-meta" }, channels.get(row.channelId)?.name, " · ", row.state, " · ", relativeTime(row.at)))))
        : h("p", { role: "status" }, feed?.status === "listening" && directory?.channels ? "No recent activity in loaded work threads." :
          feed?.status === "connecting" || directory?.status === "loading" ? "Loading recent threads…" : "Recent thread activity is unavailable."));
  }
  function TeamBlockers({ topic, refresh, onSource, saved }: TeamBlockersProps): ReactElement {
    const [state, setState] = useState<{ status: string; rows?: TeamBlockerRow[]; generatedAt?: string | number | null }>({ status: "loading" });
    const group = useRef<HTMLElement>(null);
    const workflow = topic === "workflows";
    const title = workflow ? "Paused workflows" : "Dispatch blockers";
    useEffect(() => {
      let active = true;
      setState(previous => ({ ...previous, status: "loading" }));
      readTopicSnapshot(controller, topic, () => active).then(result => {
        if (!active || !result) return;
        const rows = workflow ? viewData("workflows", result.data).runs : viewData("dispatch", result.data).tasks;
        const valid = result.data.available !== false && Array.isArray(rows);
        setState({ status: valid && !result.warning ? "ready" : "unconfirmed", rows: Array.isArray(rows) ? rows : [],
          generatedAt: result.data.generatedAt });
      }).catch(() => { if (active) setState(previous => ({ ...previous, status: "error" })); });
      return () => { active = false; };
    }, [topic, refresh, workflow]);
    const rows = list(state.rows).filter(row => workflow ? row.status === "paused" && OPERATION_ID.test(row.workflowId ?? "") :
      row.status === "blocked" && ISSUE_ID.test(row.issue ?? ""));
    useEffect(() => {
      if (!saved.teamFocus || state.status === "loading") return;
      const match = Array.from(group.current?.querySelectorAll("button") ?? []).find(b => b.dataset.workKey === saved.teamFocus);
      if (match) { match.focus(); saved.teamFocus = null; }
    }, [saved, state]);
    return h("section", { ref: group, "aria-label": title, className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, title),
      state.generatedAt && h("p", { className: "el-deck-meta" }, "Local Operator · observed ", relativeTime(state.generatedAt)),
      state.status !== "ready" && h("p", { role: "status" }, state.status === "loading" ? "Checking the local source…" :
        state.status === "unconfirmed" ? "The source could not confirm this observation." : "Could not refresh this source."),
      rows.length ? h("ul", { className: "el-deck-panel-sessions el-work-queue" }, rows.map((row, index) => {
        const id = workflow ? row.workflowId : row.issue, key = JSON.stringify([topic, id]);
        return h("li", { key: key + index }, h("button", { type: "button", className: "el-deck-quiet", "data-work-key": key,
          onClick: () => onSource(topic, id) }, row.title || id),
          h("div", { className: "el-deck-meta" }, id, " · ", workflow ? row.stepName || "Workflow paused for a decision" : row.blockedReason || "Dispatch blocked",
            typeof row.who === "string" && row.who ? " · " + row.who : ""));
      })) : state.status === "ready" ? h("p", null, "None in this observation.") : null);
  }

  /** Where the viewer answers permission requests: in their threads, through Coding controls' Work panel beside them. */
  function PermissionRequestsNote(): ReactElement {
    const coding = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe, () => Boolean(ctx.panels?.resolve?.(WORK_DETAILS_TARGET)));
    return h("p", { className: "el-deck-meta", role: "status" }, coding
      ? "Coding controls shows permission requests in their threads. Open a work thread below to answer them."
      : "Turn on Coding controls to see and answer permission requests in their threads.");
  }

  function WorkHome({ onThreads, onSource }: { onThreads: () => void; onSource: (topic: string, id: string | undefined) => void }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    if (connection?.status !== "ready" || !connection.session?.viewer ||
      !connection.scope?.endsWith(":" + connection.session.viewer)) return h("p", { role: "status" }, "Connect to Buzz to open your work.");
    let saved = workLocations.get(connection.session);
    if (saved?.scope !== connection.scope || saved.generation !== connection.generation) {
      saved = { scope: connection.scope, generation: connection.generation, filter: "mine", focus: null, scroll: 0 };
      workLocations.set(connection.session, saved);
    }
    return h(WorkQueue, { key: JSON.stringify([connection.scope, connection.generation]), connection, saved, onThreads, onSource });
  }

  function WorkQueue({ connection, saved, onThreads, onSource }: WorkQueueProps): ReactElement {
    const [version, refresh] = useState(0);
    const [filter, setFilter] = useState(saved.filter);
    const [error, setError] = useState("");
    const surface = useRef<HTMLElement>(null);
    const returnTo = useRef<string | null>(saved.focus);
    function scrollContainer() {
      for (let el = surface.current?.parentElement; el; el = el.parentElement) {
        if (/auto|scroll/.test(window.getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) return el;
      }
      return document.scrollingElement;
    }
    function restoreOrigin(el: HTMLElement | null, key: string) {
      if (!el || returnTo.current !== key) return;
      const container = scrollContainer();
      if (container) container.scrollTop = saved.scroll;
      el.focus({ preventScroll: true });
      returnTo.current = null;
    }
    async function visit(target: HostTarget | null, originKey: string) {
      const current = ctx.relay?.snapshot?.();
      if (!target || !ctx.navigation?.open || current?.session !== connection.session ||
        current?.generation !== connection.generation || current?.scope !== connection.scope) return;
      saved.focus = originKey;
      saved.scroll = scrollContainer()?.scrollTop ?? 0;
      try {
        if ((await ctx.navigation.open(target))?.status === "opened") return;
      } catch { /* Keep the user here and provide a retry. */ }
      setError("Buzz could not open this destination. Check your access and try again.");
    }
    return h("section", { ref: surface, className: "el-work-home", "aria-label": "Work queue" },
      h("div", { className: "el-deck-toolbar" }, h("div", { className: "el-deck-tabs", role: "group", "aria-label": "Decision scope", "data-el-segmented-control": "" },
        [["mine", "My work"], ["team", "Team work"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": id === filter,
          onClick: () => { saved.filter = id; setFilter(id); } }, label))),
        filter === "team" && h("button", { type: "button", onClick: () => refresh(v => v + 1) }, "Refresh blockers")),
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, filter === "mine" ? "Needs your decision" : "Team decisions"),
        h(PluginPageLink, { pluginId: "enrichlayer.review", pageId: "reviews", label: "Open Reviews",
          note: filter === "mine" ? "Review decisions waiting for you are in Reviews." : "The team's review decisions are in Reviews.",
          missing: "Reviews is not turned on in Buzz, so review decisions are not shown here.",
          failed: "Buzz could not open Reviews. Open it from the dock." }),
        filter === "mine" && h(PermissionRequestsNote)),
      filter === "team" && ["workflows", "dispatch"].map(topic => h(TeamBlockers, { key: topic, topic, refresh: version,
        saved, onSource: (sourceTopic, id) => {
          saved.teamFocus = JSON.stringify([sourceTopic, id]); saved.focus = null;
          onSource(sourceTopic, id);
        } })),
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Continue work"),
        h(RecentWorkThreads, { session: connection.session, restore: restoreOrigin, onVisit: row => visit(conversationNavigationTarget(
          { channelId: row.channelId, threadId: row.threadId }, connection), "thread:" + row.key) }),
        error && h("p", { role: "alert" }, error),
        h("button", { type: "button", onClick: onThreads }, "Browse work threads")));
  }
  return WorkHome;
}
/** The Work view (createWorkHome). */
export type WorkHomeView = ReturnType<typeof createWorkHome>;
