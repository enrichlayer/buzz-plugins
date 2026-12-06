// The Work view: review decisions and permission requests for the viewer, the team's blockers, and the work to
// continue (reviews opened before and recent work threads), remembered per relay session.
import type { RelaySnapshot } from "@buzz/author";
import type { ComponentType, ReactElement } from "react";
import type { HostTarget, PluginTarget, RelaySession } from "./host";
import { conversationNavigationTarget, issueNavigationTarget } from "./navigation";
import { ISSUE_ID, OPERATION_ID } from "./operations";
import type { DeckRuntime } from "./runtime";
import { noSnapshot, noSubscribe } from "./runtime";
import { readTopicSnapshot } from "./snapshots";
import { relativeTime } from "./time";
import type { DispatchSnapshot, WorkflowsSnapshot } from "./types";
import { list } from "./values";
import type { DecisionFeedProps, FeedSnapshot, PermissionItem, ReviewItem, TeamBlockerRow, WorkRow, WorkSaved } from "./view-types";
import type { WorkConversation } from "./work";
import { workConversations } from "./work";
import type { WorkThreads } from "./work-threads";

/** Focuses an element the Work view returns to (key names it), restoring the scroll. */
type RestoreFocus = (el: HTMLElement | null, key: string) => void;
/** The Work view's team blockers from the workflows or dispatch topic, refreshed with the decisions. */
type TeamBlockersProps = { topic: string; refresh: number; onSource: (topic: string, id: string | undefined) => void; saved: WorkSaved };
/** The permission requests for the viewer, from enrichlayer.coding's decision feed. */
type PermissionDecisionsProps = { connection: RelaySnapshot; refresh: number; visit: (target: HostTarget | null, originKey?: string) => void; restore: RestoreFocus };
/** The Work view in one relay session: its saved place, and the views it opens. */
type WorkQueueProps = { connection: RelaySnapshot; saved: WorkSaved; onThreads: () => void; onSource: (topic: string, id: string | undefined) => void };

/** The Work view. */
export function createWorkHome(rt: DeckRuntime, threads: WorkThreads) {
  const { ctx, controller, React, h } = rt;
  const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;
  const { WorkThreadTitle } = threads;
  // Keep navigation per signed-in relay session. A new session cannot inherit another
  // viewer's review titles, history or selection. Review eligibility always comes from Reviews.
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
        // The workflows or dispatch topic's observation, read as that topic's rows as it always was.
        const rows = workflow ? (result.data as WorkflowsSnapshot).runs : (result.data as DispatchSnapshot).tasks;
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

  function PermissionDecisions({ connection, refresh, visit, restore }: PermissionDecisionsProps): ReactElement {
    // enrichlayer.coding's decision feed: registered as a panel, its component takes DecisionFeedProps, not PanelProps.
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => (ctx.panels?.resolve?.("enrichlayer.coding:decision-feed")?.component ?? null) as ComponentType<DecisionFeedProps<PermissionItem>> | null);
    const [response, setResponse] = useState<{ feed: ComponentType<DecisionFeedProps<PermissionItem>> | null; data: FeedSnapshot<PermissionItem> } | null>(null);
    const receive = useCallback((data: FeedSnapshot<PermissionItem>) => setResponse({ feed: Feed, data }), [Feed]);
    const snapshot = Feed && response?.feed === Feed ? response.data : null;
    const permissions = list(snapshot?.items);
    return h(React.Fragment, null,
      Feed && h(Feed, { scope: connection.scope, refresh, onSnapshot: receive }),
      permissions.length > 0 && h("ul", { "aria-label": "Permission requests for you", className: "el-deck-panel-sessions el-work-queue" },
        permissions.map(row => h("li", { key: JSON.stringify([row.channelId, row.messageId]) },
          h("button", { type: "button", className: "el-deck-quiet", ref: (el: HTMLButtonElement | null) => restore(el, "permission:" + row.messageId), onClick: () => visit(conversationNavigationTarget(
            { channelId: row.channelId, threadId: row.threadId, messageId: row.messageId }, connection), "permission:" + row.messageId) }, row.title),
          h("div", { className: "el-deck-meta" }, "Permission requested from you · Observed ", relativeTime(row.observedAt))))),
      h("p", { className: "el-deck-meta", role: "status" }, !Feed ? "Enable Coding controls to check permission requests." :
        !snapshot || snapshot.status === "loading" ? "Checking permission requests…" :
        snapshot.status === "error" ? "Could not verify permission requests." :
        snapshot.limited ? "Permission requests cover the loaded history." :
        !permissions.length ? "No open permission requests for you in the loaded history." : null));
  }

  function WorkHome({ onThreads, onSource }: { onThreads: () => void; onSource: (topic: string, id: string | undefined) => void }): ReactElement {
    const connection = useSyncExternalStore(ctx.relay?.subscribe ?? noSubscribe, ctx.relay?.snapshot ?? noSnapshot, noSnapshot);
    if (connection?.status !== "ready" || !connection.session?.viewer ||
      !connection.scope?.endsWith(":" + connection.session.viewer)) return h("p", { role: "status" }, "Connect to Buzz to open your work.");
    let saved = workLocations.get(connection.session);
    if (saved?.scope !== connection.scope || saved.generation !== connection.generation) {
      saved = { scope: connection.scope, generation: connection.generation, filter: "mine", selected: null, recent: [], focus: null, scroll: 0 };
      workLocations.set(connection.session, saved);
    }
    return h(WorkQueue, { key: JSON.stringify([connection.scope, connection.generation]), connection, saved, onThreads, onSource });
  }

  function WorkQueue({ connection, saved, onThreads, onSource }: WorkQueueProps): ReactElement {
    // enrichlayer.review's decision feed: registered as a panel, its component takes DecisionFeedProps, not PanelProps.
    const Feed = useSyncExternalStore(ctx.panels?.subscribe ?? noSubscribe,
      () => (ctx.panels?.resolve?.("enrichlayer.review:decision-feed")?.component ?? null) as ComponentType<DecisionFeedProps<ReviewItem>> | null);
    const [snapshot, setSnapshot] = useState<{ feed: ComponentType<DecisionFeedProps<ReviewItem>> | null; audience: string; value: FeedSnapshot<ReviewItem> } | null>(null);
    const [version, refresh] = useState(0);
    const [filter, setFilter] = useState(saved.filter);
    const [selected, setSelected] = useState(saved.selected);
    const [error, setError] = useState("");
    const surface = useRef<HTMLElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const rows = useRef(new Map<string, HTMLElement>());
    const returnTo = useRef<string | null>(saved.focus);
    const receive = useCallback((value: FeedSnapshot<ReviewItem>) => setSnapshot({ feed: Feed, audience: filter, value }), [Feed, filter]);
    const source = Feed && snapshot?.feed === Feed && snapshot.audience === filter ? snapshot.value : null;
    const items = Array.isArray(source?.items) ? source.items : [];
    const keyOf = (item: { channelId: string; reviewId: string }) => JSON.stringify([item.channelId, item.reviewId]);
    const rowsForView = filter === "team" ? items : items.filter(item => item.canDecide && item.requested);
    const item = items.find(row => keyOf(row) === selected);
    const lastOpened = saved.recent.find(row => keyOf(row) === selected);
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
    function remember(row: WorkRow) {
      saved.teamFocus = null;
      const key = keyOf(row);
      saved.scroll = scrollContainer()?.scrollTop ?? 0;
      saved.recent = [{ channelId: row.channelId, reviewId: row.reviewId, title: row.title, openedAt: Date.now() },
        ...saved.recent.filter(previous => keyOf(previous) !== key)].slice(0, 8);
      saved.selected = key;
      returnTo.current = "detail";
      setSelected(key);
      setError("");
    }
    function back() {
      returnTo.current = selected;
      saved.selected = null;
      saved.focus = selected;
      setSelected(null);
      setError("");
    }
    useEffect(() => {
      if (!returnTo.current) return;
      if (selected && heading.current) {
        heading.current.focus();
        returnTo.current = null;
      } else if (!selected && source?.status === "ready" && !/^(permission|thread):/.test(returnTo.current)) {
        const row = rows.current.get(returnTo.current);
        if (row) {
          const container = scrollContainer();
          if (container) container.scrollTop = saved.scroll;
          row.focus({ preventScroll: true });
        } else heading.current?.focus();
        returnTo.current = null;
      }
    }, [selected, source?.status, saved]);
    async function visit(target: HostTarget | null, originKey = "detail") {
      const current = ctx.relay?.snapshot?.();
      if (!target || !ctx.navigation?.open || current?.session !== connection.session ||
        current?.generation !== connection.generation || current?.scope !== connection.scope) return;
      saved.focus = originKey;
      if (originKey !== "detail") saved.scroll = scrollContainer()?.scrollTop ?? 0;
      try {
        if ((await ctx.navigation.open(target))?.status === "opened") return;
      } catch { /* Keep the user on the selected item and provide a retry. */ }
      setError("Buzz could not open this destination. Check your access and try again.");
    }
    const recent = saved.recent;
    function itemList(list: readonly WorkRow[], section: string): ReactElement {
      return h("ul", { className: "el-deck-panel-sessions el-work-queue" }, list.map(row => {
        const key = keyOf(row);
        return h("li", { key }, h("button", { type: "button", className: "el-deck-quiet", onClick: () => remember(row),
          ref: (el: HTMLButtonElement | null) => { if (section === "queue" || !rowsForView.some(entry => keyOf(entry) === key)) {
            if (el) rows.current.set(key, el); else rows.current.delete(key);
          } } }, row.title),
          section === "recent" ? h("div", { className: "el-deck-meta" }, "Opened ", relativeTime(row.openedAt)) :
          h("div", { className: "el-deck-meta" }, row.requested ? "Requested from you" : row.canDecide ? "You can review as repository owner" : "Team review",
            row.issue ? " · " + row.issue : "", row.repo ? " · " + row.repo : "", " · ", row.head?.slice(0, 8),
            " · Observed ", relativeTime(row.observedAt)));
      }));
    }
    const retry = h("button", { type: "button", onClick: () => refresh(v => v + 1), disabled: source?.status === "loading" }, "Refresh decisions");
    const notices = !Feed ? h("p", { role: "status" }, "Enable Reviews to load review decisions.") :
      !source || source.status === "loading" ? h("p", { role: "status" }, "Checking review decisions…") :
      source.status === "error" ? h("p", { role: "alert" }, "Could not verify review decisions. Refresh to retry.") :
      source.limited ? h("p", { role: "status" }, "Showing decisions from the loaded review history.") : null;
    const destinationScope = { communityOrigin: (connection.scope ?? "").slice(0, -((connection.session.viewer ?? "").length + 1)), viewer: connection.session.viewer ?? "" };
    const reviewTarget = (view?: string): PluginTarget => ({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
      params: { channel: (item ?? lastOpened)?.channelId ?? "", review: (item ?? lastOpened)?.reviewId ?? "", ...(view === "visual" ? { view } : {}) }, scope: destinationScope });
    return h("section", { ref: surface, className: "el-work-home", "aria-label": "Work queue" },
      Feed && h(Feed, { scope: connection.scope, audience: filter, onSnapshot: receive, refresh: version }),
      selected ? h(React.Fragment, null,
        h("button", { type: "button", className: "el-deck-quiet", onClick: back }, "Back to work"),
        h("h2", { ref: heading, tabIndex: -1 }, item?.title ?? lastOpened?.title ?? "Review decision"),
        notices,
        item ? h(React.Fragment, null,
          h("p", null, item.requested ? "Your review was requested for this revision." : item.canDecide ? "You can review this revision as repository owner." : "This revision is awaiting a team reviewer."),
          h("p", { className: "el-deck-meta" }, item.repo && item.repo + " · ", "Head ", h("code", null, item.head.slice(0, 12)), " · Observed ", relativeTime(item.observedAt)),
          h("div", { className: "el-deck-row-actions" },
            h("button", { type: "button", className: "el-deck-strong", onClick: () => visit(reviewTarget()) }, item.canDecide ? "Review this revision" : "View review"),
            item.hasVisual && h("button", { type: "button", onClick: () => visit(reviewTarget("visual")) }, "Open visual evidence"),
            item.issue && ISSUE_ID.test(item.issue) && h("button", { type: "button", onClick: () => visit(issueNavigationTarget(item.issue, connection)) }, "Open " + item.issue),
            item.threadId && item.threadChannelId && h("button", { type: "button", onClick: () => visit(conversationNavigationTarget(
              { channelId: item.threadChannelId, threadId: item.threadId }, connection)) }, "Open originating thread")),
          h("details", null, h("summary", null, "Review identifiers"), h("p", { className: "el-deck-meta" }, "Channel ", item.channelId, " · Review ", item.reviewId, " · Head ", item.head)))
          : source?.status === "ready" && h("p", { role: "status" }, "This review is no longer in the loaded decision queue."),
        !item && lastOpened && h("button", { type: "button", onClick: () => visit(reviewTarget()) }, "Open current review"),
        error && h("p", { role: "alert" }, error), retry)
        : h(React.Fragment, null,
          h("div", { className: "el-deck-toolbar" }, h("div", { className: "el-deck-tabs", role: "group", "aria-label": "Decision scope", "data-el-segmented-control": "" },
            [["mine", "My work"], ["team", "Team work"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": id === filter,
              onClick: () => { saved.filter = id; setFilter(id); } }, label))), retry),
          h("section", { className: "el-deck-section" }, h("h2", { ref: heading, tabIndex: -1, "data-el-section-title": "" }, filter === "mine" ? "Needs your decision" : "Team decisions"),
            notices,
            rowsForView.length ? itemList(rowsForView, "queue") : source?.status === "ready" && h("p", null, source.limited ? "No pending review decisions could be verified in this partial result." : filter === "mine" ?
              "No review decisions assigned to you in the loaded history." : "No pending review decisions in the loaded history."),
            filter === "mine" && h(PermissionDecisions, { connection, refresh: version, visit, restore: restoreOrigin })),
          filter === "team" && ["workflows", "dispatch"].map(topic => h(TeamBlockers, { key: topic, topic, refresh: version,
            saved, onSource: (sourceTopic, id) => {
              saved.teamFocus = JSON.stringify([sourceTopic, id]); saved.focus = null;
              onSource(sourceTopic, id);
            } })),
          h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Continue work"),
            recent.length ? itemList(recent, "recent") : h("p", null, "Reviews you open here will appear in this list."),
            h(RecentWorkThreads, { session: connection.session, restore: restoreOrigin, onVisit: row => visit(conversationNavigationTarget(
              { channelId: row.channelId, threadId: row.threadId }, connection), "thread:" + row.key) }),
            error && h("p", { role: "alert" }, error),
            h("button", { type: "button", onClick: onThreads }, "Browse work threads"))));
  }

  return WorkHome;
}
/** The Work view (createWorkHome). */
export type WorkHomeView = ReturnType<typeof createWorkHome>;
