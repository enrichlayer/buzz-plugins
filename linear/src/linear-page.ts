// The Linear page: the key form, then the person's issues or a team's as a list or a board, the search, the View
// menu, Ask agent, and Buzz's panel workspace with issue tabs beside them.
import type { MouseEvent } from "react";
import type { createAgentPanel } from "./agent-panel";
import { AGENT_TAB } from "./agent-prefs";
import type { BoardPrefs } from "./board";
import { boardScopeKey, readBoardPrefs, teamChoices, teamLabel, withLaneHidden, writeBoardPrefs } from "./board";
import type { MoveOperation } from "./board-moves";
import { moveBoardIssue } from "./board-moves";
import { linearQuery } from "./client";
import type { Controls } from "./controls";
import { closeMenuOf } from "./controls";
import { useKey } from "./credentials";
import type { createForYou } from "./for-you-card";
import type { HostContext } from "./host-ui";
import type { createIssueBoard } from "./issue-board";
import type { createIssueDetail } from "./issue-detail";
import type { createIssueList } from "./issue-list";
import type { createKeyForm } from "./key-form";
import { linearIssueRoute, linearSprintRoute } from "./links";
import { QUERIES } from "./queries";
import { rememberMorePages, useLinear, useServerSearch } from "./reads";
import { useRelayConnection } from "./relay";
import type { LinearRuntime } from "./runtime";
import type { createSprintUi } from "./sprint-ui";
import { loadSaved, storeSaved, syncSavedViews, useSavedViews } from "./saved-sync";
import { savedViewName, syncedLabel, VISIBLE_SYNC_MS } from "./saved-views";
import { BROWSE_ISSUE_LIMIT, browseConnection, browseRequest, instantSearch, moreFromLinear, parseTeamToken } from "./search";
import { pageStyle, styles } from "./styles";
import type { BrowseData, Connection, Issue, TeamSummary, WorkflowState } from "./types";
import { errorText } from "./standard/errors";

/** What the Linear page reads of its props: the route of the visit that opened it (PageProps.navigation). */
type LinearPageProps = { navigation?: { target?: { kind?: string; route?: { params?: unknown } } } };
/** The later pages of a browse view: for which view, the issues, and whether they are loading, refreshing, done (capped at
 * BROWSE_ISSUE_LIMIT or not) or failed. */
type PagingState = { scope: string; nodes: Issue[]; status: "loading" | "refreshing" | "done" | "error"; capped: boolean; error: string };
/** Where an issue was opened from, so Back restores the scroll and focus. */
type ReturnOrigin = { scope: symbol; id: string; lane: string | undefined; top: number; boardTop: number | undefined; boardLeft: number | undefined };
/** A team the board switch offers: a Linear team, or the saved scope (its key may be empty). */
type ScopeTeam = { id: string; name: string; key?: string };

const boardHelp = "Drag a card, or open its Move menu to reorder it or change its workflow state.";

// Buzz's own panel workspace and split for a plugin page (ctx.panels.ui, upstream
// src/features/panels/service.ts and usePanelSplit.tsx). ctx.panels.requestOpen opens a panel only
// beside a conversation page, so a plugin page hosts the workspace itself. Older hosts: full-page detail.
export function readPanelUi(ctx: HostContext) {
  const panelUi = (() => { try { return ctx.panels?.ui; } catch { return undefined; } })();
  const canPanel = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function";
  return { panelUi, canPanel };
}

/** The views the page is drawn with, each made for this activation. */
type PageParts = {
  controls: Controls;
  keyForm: ReturnType<typeof createKeyForm>;
  issueDetail: ReturnType<typeof createIssueDetail>;
  issueList: ReturnType<typeof createIssueList>;
  issueBoard: ReturnType<typeof createIssueBoard>;
  forYou: ReturnType<typeof createForYou>;
  askAgent: ReturnType<typeof createAgentPanel>;
  sprint: ReturnType<typeof createSprintUi>;
};

export function createLinearPage(rt: LinearRuntime, { panelUi, canPanel }: ReturnType<typeof readPanelUi>, parts: PageParts) {
  const { React, h } = rt;
  const { useEffect, useRef, useState } = React;
  const { RefreshNote, notice, Status, icon, MenuButton, MenuCheck, checkGlyph } = parts.controls;
  const { KeyForm, KeyMenuSection, ConnectionNotice } = parts.keyForm;
  const { IssueDetail } = parts.issueDetail;
  const { IssueList, HiddenLanesMenu } = parts.issueList;
  const { IssueBoard } = parts.issueBoard;
  const { setForYou, SinceLastLooked, useSidebarCards, canSidebarCards, useShowSidebarPref, setShowSidebar } = parts.forYou;
  const { useAskAgent } = parts.askAgent;
  const { SprintTab, useSprint } = parts.sprint;

  function LinearPage({ navigation }: LinearPageProps = {}) {
    const relayConnection = useRelayConnection(rt);
    const sidebarCardsShown = useSidebarCards();
    const showSidebarPref = useShowSidebarPref();
    const route = linearIssueRoute(navigation?.target?.route?.params);
    // A direct link opens the full-page detail; the For you card asks for the side panel instead.
    const routePanel = Boolean(route?.panel && canPanel);
    const routeIssue = route && !routePanel ? route.issue : null;
    const key = useKey(rt);
    // Issues opened from the list or board: tabs in Buzz's own panel workspace beside them (see canPanel).
    // routePanel implies route, and canPanel implies panelUi: the extra tests only tell TypeScript so.
    const [tabs, setTabs] = useState<string[]>(() => (route && routePanel ? [route.issue] : []));
    const [tab, setTab] = useState<string | null>(() => (route && routePanel ? route.issue : null));
    const split = canPanel && panelUi ? panelUi.useSplit(relayConnection?.scope, "enrichlayer.linear.issue", 440, 316) : null;
    function openInPanel(identifier: string) {
      setTabs((current) => (current.includes(identifier) ? current : [...current, identifier]));
      setTab(identifier);
    }
    function closeTab(identifier: string) {
      setTabs((current) => {
        const next = current.filter((id) => id !== identifier);
        setTab((selected) => (selected === identifier ? next.at(-1) ?? (agentOpenRef.current ? AGENT_TAB : null) : selected));
        return next;
      });
    }
    // Ask agent beside the issue tabs (agent-panel.ts).
    const { agentBeta, agentConfirm, setAgentConfirm, agentOpenRef, showAgent, agentThread, shareView, setAgentBeta, agentButton, agentTabs } = useAskAgent(relayConnection, tabs, setTab);
    useEffect(() => { if (route && routePanel) openInPanel(route.issue); }, [routePanel, route?.issue, navigation?.target]); // see tabs
    const operations = useRef(new Map<string | undefined, MoveOperation>());
    const [draft, setDraft] = useState("");
    // The search runs over saved and loaded issues as the person types; Enter asks Linear at once.
    const term = draft.trim();
    const [searchNow, setSearchNow] = useState(0);
    // A team filter tag in the search field (typed as "GRO:") on My issues: the workspace search keeps to that team.
    // A team board already searches only its team, so there "GRO:" stays text.
    const [pickedSearchTeam, setSearchTeam] = useState<TeamSummary | null>(null);
    const searchInputId = React.useId();
    const [openId, setOpenId] = useState<string | null>(routeIssue);
    const browsePage = useRef<HTMLElement>(null);
    const origin = useRef<ReturnOrigin | null>(null);
    const returning = useRef(false);
    useEffect(() => {
      origin.current = null;
      returning.current = false;
      setOpenId(routeIssue);
    }, [routeIssue]);
    // Which board (My issues or one team) and each board's hidden lanes, remembered on this device.
    const [boardPrefs, setBoardPrefs] = useState(() => readBoardPrefs(globalThis.localStorage));
    function updateBoardPrefs(next: BoardPrefs) {
      setBoardPrefs(next);
      writeBoardPrefs(globalThis.localStorage, next);
    }
    const team = boardPrefs.team;
    const searchTeam = team ? null : pickedSearchTeam;
    useEffect(() => { if (team) setSearchTeam(null); }, [team?.id]);
    const hiddenLanes = boardPrefs.hidden[boardScopeKey(team)] ?? [];
    const hideLane = (name: string) => updateBoardPrefs(withLaneHidden(boardPrefs, team, name, true));
    const showLanes = (names: string[]) => updateBoardPrefs(names.reduce((prefs, name) => withLaneHidden(prefs, team, name, false), boardPrefs));
    const [view, setView] = useState("list");
    // The Sprint tab is there only for someone on a sprint track (sprint.ts); the reminder's link opens it.
    const sprintState = useSprint();
    const onTrack = sprintState.tracks.length > 0;
    const sprintRoute = linearSprintRoute(navigation?.target?.route?.params);
    useEffect(() => { if (sprintRoute) setView("sprint"); }, [sprintRoute, navigation?.target]);
    // Someone on no track who follows a Sprint link gets the list once Linear has said so.
    const showSprint = view === "sprint" && (onTrack || sprintState.status === "loading" || sprintState.status === "idle");
    useEffect(() => { if (view === "sprint" && !showSprint) setView("list"); }, [view, showSprint]);
    const [includeClosed, setIncludeClosed] = useState(false);
    const resultHeading = useRef<HTMLHeadingElement>(null);
    const [overrides, setOverrides] = useState(new Map<string, Issue>());
    const [moving, setMoving] = useState<Record<string, boolean>>({});
    const [moveErrors, setMoveErrors] = useState<Record<string, string>>({});
    const searching = term.length > 0;
    const browseRead = browseRequest({ includeClosed, team });
    const baseVariables = browseRead.variables;
    const scope = JSON.stringify([browseRead.query, baseVariables]);
    // Returning to the same search starts a new view; its rows must not inherit a late move.
    const operationScope = React.useMemo(() => Symbol("Linear board view"), [key, scope]);
    const scopeRef = useRef(operationScope);
    scopeRef.current = operationScope;
    const [state, retry] = useLinear<BrowseData>(
      rt,
      key,
      QUERIES[browseRead.query],
      baseVariables,
      true,
      relayConnection?.status === "ready" ? relayConnection.scope : "",
    );
    // The teams feed the board's lanes and the board switch, so they load in both views.
    const [workflowState, retryWorkflow] = useLinear(
      rt,
      key,
      QUERIES.workflowStates,
      {},
      true,
    );
    // The first page shows at once; the later pages load one after another (Linear's rate limits) up to
    // BROWSE_ISSUE_LIMIT. A change of key or view, or leaving the page, stops the paging and drops its late results.
    const pagingScope = `${key}\n${scope}`;
    const connection = state.status === "ready" ? browseConnection(browseRead.query, state.data) : null;
    const currentIssues = connection?.nodes ?? [];
    const firstCursor = connection?.pageInfo?.hasNextPage ? connection.pageInfo.endCursor ?? null : null;
    // status: "loading" (rows still arriving), "refreshing" (re-reading pages already shown), "done" or "error".
    const [paging, setPaging] = useState<PagingState>({ scope: "", nodes: [], status: "done", capped: false, error: "" });
    const [pagingAttempt, setPagingAttempt] = useState(0);
    const pagingRef = useRef(paging);
    pagingRef.current = paging;
    useEffect(() => {
      if (state.status !== "ready") return undefined;
      if (!firstCursor) {
        rt.morePages.delete(pagingScope);
        setPaging({ scope: pagingScope, nodes: [], status: "done", capped: false, error: "" });
        return undefined;
      }
      let cancelled = false;
      const room = BROWSE_ISSUE_LIMIT - currentIssues.length;
      const shown = pagingRef.current.scope === pagingScope ? pagingRef.current.nodes : rt.morePages.get(pagingScope) ?? [];
      const status = shown.length ? "refreshing" : "loading";
      // Rows only ever appear: what is on screen stays until the new pages hold at least as many.
      const publish = (nodes: Issue[], next: Pick<PagingState, "status"> & Partial<PagingState>) => setPaging((prev) => {
        const kept = prev.scope === pagingScope && prev.nodes.length > nodes.length ? prev.nodes : nodes;
        return { scope: pagingScope, capped: false, error: "", ...next, nodes: kept };
      });
      setPaging({ scope: pagingScope, nodes: shown, status, capped: false, error: "" });
      (async () => {
        const nodes: Issue[] = [];
        let cursor: string | null = firstCursor;
        try {
          while (cursor && nodes.length < room) {
            const data: BrowseData = await linearQuery<BrowseData>(rt.queryHost, key, QUERIES[browseRead.query], { ...baseVariables, after: cursor });
            if (cancelled) return;
            const page: Connection<Issue> = browseConnection(browseRead.query, data);
            nodes.push(...page.nodes);
            cursor = page.pageInfo?.hasNextPage ? page.pageInfo.endCursor ?? null : null;
            if (cursor && nodes.length < room) publish(nodes.slice(0, room), { status });
          }
          const loaded = nodes.slice(0, Math.max(room, 0));
          rememberMorePages(rt, pagingScope, loaded);
          setPaging({ scope: pagingScope, nodes: loaded, status: "done", capped: Boolean(cursor) || nodes.length > room, error: "" });
        } catch (error) {
          // Every error here is an Error (linearQuery's or the code's), so this is its message, as before.
          if (!cancelled) publish(nodes.slice(0, room), { status: "error", error: errorText(error) });
        }
      })();
      return () => { cancelled = true; };
    }, [pagingScope, state.status === "ready", firstCursor, currentIssues.length, pagingAttempt]);
    useEffect(() => {
      setOverrides(new Map<string, Issue>());
      setMoving({});
      setMoveErrors({});
    }, [key, scope]);


    // The assigned list (not a search) also feeds "For you", so the sidebar card stays in step with the page.
    useEffect(() => {
      if (!team && !includeClosed && state.status === "ready") setForYou({ issues: browseConnection(browseRead.query, state.data).nodes ?? [], error: "" }); // the assigned read here (no team)
    }, [state.status, state.data, includeClosed, team]);

    function retryIssues() {
      setPagingAttempt((n) => n + 1);
      setOverrides(new Map<string, Issue>());
      setMoveErrors({});
      retry();
    }

    const moveIssue = (issue: Issue, targetState: WorkflowState | undefined, targetName: string, cards: Issue[], index: number) => moveBoardIssue(rt,
      { key, operations: operations.current, active: () => scopeRef.current === operationScope, setOverrides, setMoving, setMoveErrors },
      issue, targetState, targetName, cards, index);

    function openFromResults(issue: Issue, button: HTMLElement) {
      if (canPanel) return openInPanel(issue.identifier);
      const board = button.closest("[aria-label='Linear kanban board']");
      // The page is mounted while its rows are clicked: ?.  ?? 0 only tell TypeScript so.
      origin.current = { scope: operationScope, id: issue.id, lane: button.closest<HTMLElement>("[data-linear-state]")?.dataset.linearState,
        top: browsePage.current?.scrollTop ?? 0, boardTop: board?.scrollTop, boardLeft: board?.scrollLeft };
      setOpenId(issue.identifier);
    }
    React.useLayoutEffect(() => {
      if (openId || !returning.current || state.status === "loading" ||
          (view === "board" && workflowState.status === "loading")) return;
      returning.current = false;
      const page = browsePage.current;
      const saved = origin.current;
      origin.current = null;
      if (!page) return;
      if (!saved || saved.scope !== operationScope) {
        (resultHeading.current ?? page).focus({ preventScroll: true });
        return;
      }
      const button = [...page.querySelectorAll<HTMLElement>("[data-open-issue]")].find((node) => node.dataset.openIssue === saved.id);
      const lane = [...page.querySelectorAll<HTMLElement>("[data-linear-state]")].find((node) => node.dataset.linearState === saved.lane);
      const board = page.querySelector("[aria-label='Linear kanban board']");
      if (board) {
        board.scrollLeft = saved.boardLeft ?? 0;
        board.scrollTop = saved.boardTop ?? 0;
      }
      page.scrollTop = saved.top;
      const target = button ?? lane?.querySelector("h3") ?? resultHeading.current ?? page;
      target.focus({ preventScroll: true });
      if (!button || button.closest<HTMLElement>("[data-linear-state]")?.dataset.linearState !== saved.lane) {
        target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
    }, [openId, operationScope, view, state.status, workflowState.status]);
    // What linear_current_view reports while this page is open: scope, view, search and the selected issue.
    const selectedIdentifier = openId ?? (tab && tab !== AGENT_TAB ? tab : tabs.at(-1)) ?? null;
    const selectedNode = selectedIdentifier
      ? [...currentIssues, ...(paging.scope === pagingScope ? paging.nodes : [])].find((item) => item.identifier === selectedIdentifier) : null;
    const liveViewState = React.useMemo(() => ({
      team: team ? { id: team.id, key: team.key, name: team.name } : null, view, search: term,
      selectedIssue: selectedIdentifier ? { identifier: selectedIdentifier, id: selectedNode?.id ?? null } : null,
    }), [team?.id, team?.key, team?.name, view, term, selectedIdentifier, selectedNode?.id]);
    useEffect(() => {
      rt.liveView = { ...liveViewState, shared: shareView, agentOpen: showAgent, thread: showAgent ? agentThread : null };
    }, [liveViewState, shareView, showAgent, agentThread?.channelId, agentThread?.rootId]);
    useEffect(() => () => { rt.liveView = null; }, []);
    // After an agent's write, re-read the list or board so the change shows.
    const retryIssuesRef = useRef<(() => void) | null>(null);
    retryIssuesRef.current = retryIssues;
    useEffect(() => {
      const listener = () => retryIssuesRef.current?.();
      rt.writeListeners.add(listener);
      return () => { rt.writeListeners.delete(listener); };
    }, []);
    const viewPaging = paging.scope === pagingScope ? paging
      : { nodes: firstCursor ? rt.morePages.get(pagingScope) ?? [] : [], status: firstCursor ? "loading" : "done", capped: false, error: "" };
    const seen = new Set();
    const liveIssues = [...currentIssues, ...(state.status === "ready" ? viewPaging.nodes : [])]
      .filter((issue) => !seen.has(issue.id) && seen.add(issue.id));
    // The saved copy of this view paints first; a finished full read replaces it, and syncs keep it current.
    const savedViews = useSavedViews(rt);
    const viewName = savedViewName(team, includeClosed);
    const savedView = key ? savedViews.views[viewName] : undefined;
    const liveComplete = state.status === "ready" && !state.refreshing && viewPaging.status === "done";
    useEffect(() => {
      if (!liveComplete || !key) return;
      const saved = loadSaved(rt);
      const now = Date.now();
      storeSaved(rt, { ...saved, viewerId: state.data?.viewer?.id || saved.viewerId,
        views: { ...saved.views, [viewName]: { issues: liveIssues.slice(0, BROWSE_ISSUE_LIMIT), syncedAt: now, fullAt: now, usedAt: now } } });
    }, [liveComplete, key, viewName, state.data, viewPaging.nodes.length]);
    // The board's lanes come from the teams' workflow states; a saved copy lets the board paint before they load.
    useEffect(() => {
      if (workflowState.status === "ready" && !workflowState.refreshing && key) storeSaved(rt, { ...loadSaved(rt), teams: workflowState.data });
    }, [workflowState.status, workflowState.data, key]);
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
      const timer = setInterval(() => setClock(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, []);
    const searchScope = team ?? searchTeam;
    const server = useServerSearch(rt, key, term, searchScope, searchNow);
    // While this page is visible: sync every VISIBLE_SYNC_MS, and at once when the window regains focus or visibility.
    useEffect(() => {
      if (!key) return undefined;
      const visible = () => globalThis.document?.visibilityState !== "hidden";
      const sync = () => { if (visible()) void syncSavedViews(rt); };
      const timer = setInterval(sync, VISIBLE_SYNC_MS);
      document.addEventListener("visibilitychange", sync);
      window.addEventListener("focus", sync);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", sync);
        window.removeEventListener("focus", sync);
      };
    }, [key]);
    if (openId) return h(IssueDetail, { id: openId, onBack: () => { returning.current = true; setOpenId(null); }, onOpen: setOpenId,
    });
    const viewReady = state.status === "ready" || Boolean(savedView);
    const viewIssues = (savedView ? savedView.issues : liveIssues).map((issue) => overrides.get(issue.id) ?? issue);
    // Searching: the instant matches among this view and the other saved views in the same scope,
    // then Linear's own results that are not already shown, under "More from Linear".
    const searchPool = searching ? (() => {
      const pooled = new Set();
      return [...viewIssues, ...Object.entries(savedViews.views).filter(([name]) => name !== viewName).flatMap(([, view]) => view.issues),
        ...rt.saved.recentChanges.filter((issue) => !issue.archivedAt && !issue.trashed)]
        .filter((issue) => (!searchScope || issue.team?.id === searchScope.id) && !pooled.has(issue.id) && pooled.add(issue.id));
    })() : [];
    const issues = searching ? instantSearch(searchPool, term) : viewIssues;
    const moreIssues = searching ? moreFromLinear(issues, server.nodes).map((issue) => overrides.get(issue.id) ?? issue) : [];
    // Linear's own results that the instant results do not already show: a group in the same list or board.
    const searchMore = searching && (moreIssues.length || server.searching || server.failed)
      ? { issues: moreIssues, searching: server.searching, failed: !server.searching && server.failed } : null;
    const pagesArriving = state.status === "ready" && viewPaging.status === "loading";
    const syncing = rt.saved.sync.running || state.status === "loading" || (state.status === "ready" && state.refreshing) || pagesArriving;
    // The view's caption: "Growth · 213 issues · updated 2 min ago", and a quiet note when the view stops at BROWSE_ISSUE_LIMIT.
    const issueCount = viewReady
      ? h("span", { className: "el-count" }, ` · ${issues.length.toLocaleString("en-US")} ${issues.length === 1 ? "issue" : "issues"}`,
        !searching && savedView ? h("span", { className: "el-freshness" }, ` · ${syncing ? "Syncing…" : syncedLabel(savedView.syncedAt, clock)}`) : null)
      : null;
    const limitNote = state.status === "ready" && viewPaging.capped && !searching
      ? h("span", { className: "el-limit-note", style: styles.meta }, searching
        ? `First ${BROWSE_ISSUE_LIMIT.toLocaleString("en-US")} matches; refine the search to find others.`
        : `First ${BROWSE_ISSUE_LIMIT.toLocaleString("en-US")} issues; search to find others.`)
      : null;
    const savedTeams = workflowState.status !== "ready" && savedViews.teams ? savedViews.teams.teams.nodes : null;
    const teams = workflowState.status === "ready" ? workflowState.data.teams?.nodes ?? [] : savedTeams ?? [];
    const boardReady = workflowState.status === "ready" || Boolean(savedTeams);
    const scopeTitle = searching ? `Results for “${term}”${searchScope ? ` in ${searchScope.name}` : ""}` : team ? team.name : "Assigned to me";
    const scopeMeta = (closedText: string, openText: string) => searching ? searchScope ? `Search · ${searchScope.name} only` : "Workspace search · all assignees"
      : team ? includeClosed ? "All assignees · including completed and canceled." : "All assignees · open issues only."
      : includeClosed ? closedText : openText;
    // Lane types for the hidden-lanes menu's state glyphs.
    const laneTypes = new Map([...teams.flatMap((item) => item.states?.nodes ?? []), ...issues.map((issue) => issue.state).filter(Boolean)]
      .map((laneState) => [laneState.name, laneState.type]));
    // The grouped list and the board hide the same lanes; a search's flat list shows every match.
    const hidesLanes = view === "board" || !searching;
    const hiddenMenu = hidesLanes ? h(HiddenLanesMenu, { hidden: hiddenLanes, types: laneTypes, onShow: showLanes }) : null;
    const allHidden = hidesLanes && issues.length > 0 && issues.every((issue) => hiddenLanes.includes(issue.state?.name));
    const teamOptions = team && !teams.some((item) => item.id === team.id) ? [team, ...teams] : teams;
    const memberIds = workflowState.status === "ready" ? workflowState.data.viewer?.teams?.nodes?.map((item) => item.id) : null;
    const { yours, others } = teamChoices(teamOptions, memberIds);
    // The board's scope, a menu button beside the page title: My issues, then teams (yours first).
    const pickScope = (event: MouseEvent<HTMLElement>, picked: ScopeTeam | null) => {
      closeMenuOf(event.currentTarget);
      updateBoardPrefs({ ...boardPrefs, team: picked ? { id: picked.id, name: picked.name, key: picked.key ?? "" } : null });
    };
    const scopeItem = (item: ScopeTeam | null) => h("button", { key: item?.id ?? "mine", type: "button", className: "el-menu-item",
      "aria-current": (team?.id ?? "mine") === (item?.id ?? "mine") || undefined, onClick: (event) => pickScope(event, item) },
    h("span", { className: "el-menu-item-indicator" }, checkGlyph()), item ? teamLabel(item) : "My issues");
    const teamGroup = (label: string, items: ScopeTeam[]) => items.length
      ? [h("div", { key: `${label}-rule`, className: "el-menu-separator", role: "separator" }),
        h("div", { key: label, className: "el-menu-group-label" }, label), ...items.map(scopeItem)] : null;
    const scopeSwitch = h(MenuButton, { className: "el-scope", label: `Board: ${team ? teamLabel(team) : "My issues"}. Choose my issues or a team's issues`,
      button: h("span", { className: "el-menu-label" }, team ? teamLabel(team) : "My issues") },
    scopeItem(null),
    teamGroup(yours.length ? "Your teams" : "Teams", yours.length ? yours : others),
    yours.length ? teamGroup("Other teams", others) : null);
    // View: the options that change what the list or board shows, in one Buzz menu.
    const hiddenCount = hidesLanes ? hiddenLanes.length : 0;
    const viewItems = [
      agentBeta && h(MenuCheck, { key: "agent-confirm", label: "Ask before my agent changes Linear",
        description: "Ask you to Allow each Linear change from your agent first", checked: agentConfirm, onChange: setAgentConfirm }),
      agentBeta && h(React.Fragment, { key: "agent-off" },
        h("button", { type: "button", className: "el-menu-item", onClick: (event) => { closeMenuOf(event.currentTarget); setAgentBeta(false); } },
          "Turn off Ask agent"),
        h("div", { className: "el-menu-separator", role: "separator" })),
      !searching && h(MenuCheck, { key: "closed", label: "Include closed", description: "Include closed issues (completed and canceled)",
        checked: includeClosed, onChange: setIncludeClosed }),
      canSidebarCards() && h(MenuCheck, { key: "sidebar", label: "For you in sidebar", description: "Show Linear · For you in Buzz's left sidebar",
        checked: showSidebarPref, onChange: setShowSidebar }),
      h(React.Fragment, { key: "hidden" }, hiddenMenu),
      view === "board" && h("p", { key: "help", className: "el-menu-note" }, boardHelp),
      key && h(KeyMenuSection, { key: "linear-key", organization: state.data?.organization?.name, account: state.data?.viewer?.displayName }),
    ];
    // The live connection check's failure: a failed issue read, or a refresh of cached issues that Linear refused.
    // A later page that failed keeps the issues already loaded and shows the same notice.
    const connectionFailure = state.status === "error" ? state.message
      : state.status === "ready" && state.refreshError && /refused this API key|authenticat/i.test(state.refreshError) ? state.refreshError
        : state.status === "ready" && viewPaging.status === "error" ? viewPaging.error : "";
    const viewMenu = viewItems.some((item) => item && (item.key !== "hidden" || hiddenCount))
      ? h(MenuButton, { className: "el-view-menu",
        label: hiddenCount ? `View options, ${hiddenCount} hidden ${hiddenCount === 1 ? "lane" : "lanes"}` : "View options",
        button: [h("span", { key: "label", className: "el-menu-label" }, "View"), hiddenCount ? h("span", { key: "badge", className: "el-count", "aria-hidden": true }, hiddenCount) : null] },
      viewItems)
      : null;
    // The board's one-line caption: what is loaded, which scope, and the refresh slot.
    const resultCaption = h("div", { className: "el-result-summary el-result-inline" },
      h("h2", { "data-el-section-title": "", className: "el-section-title", tabIndex: -1, ref: view === "board" ? resultHeading : undefined },
        scopeTitle, issueCount),
      h("span", { style: styles.meta }, scopeMeta("Including completed and canceled.", "Open assignments only."),
        h(RefreshNote, { states: [state, workflowState], loading: pagesArriving, retry: () => { retry(); retryWorkflow(); } })),
      limitNote);
    // List, Board, and Sprint for someone on a sprint track.
    const viewSegments = h(
      "div",
      { role: "group", "aria-label": "Linear view", className: "el-segments" },
      ...([["list", "List"], ["board", "Board"], ...(onTrack ? [["sprint", "Sprint"]] : [])] as const).map(([value, label]) =>
        h("button", { key: value, type: "button", style: styles.button, "aria-pressed": view === value, onClick: () => setView(value) }, label)),
    );
    const browse = h(
      "section",
      { ref: browsePage, tabIndex: -1, "data-el-linear": "", "data-linear-view": view, "data-el-page-stack": "", style: pageStyle, "aria-label": "Linear" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("div", { className: "el-title-row" }, h("h1", { "data-el-page-title": "" }, "Linear"), key && scopeSwitch)),
      ),
      !key && h(KeyForm),
      key && connectionFailure ? h(ConnectionNotice, { message: connectionFailure, retry: retryIssues }) : null,
      key && showSprint
        ? h("div", { className: "el-browse-results" }, h("div", { className: "el-live-browse-controls" }, h("div", { className: "el-toolbar" }, viewSegments)), h(SprintTab))
        : key
        ? h(
            "div",
            { className: "el-browse-results" },
            // One toolbar row: the search field (search.css .search-field: icon inside, Enter searches, × clears),
            // then List / Board and the View menu.
            h("div", { className: "el-live-browse-controls" },
              h("form", {
                role: "search",
                className: "el-search",
                onSubmit: (event) => {
                  event.preventDefault();
                  if (term) setSearchNow((n) => n + 1);
                },
              },
              // htmlFor: the tag's × comes before the input, and a click on the field must still reach the input.
              h("label", { className: "el-search-field", htmlFor: searchInputId },
                icon("M11 11l3 3M12 7a5 5 0 11-10 0 5 5 0 0110 0", { className: "el-search-icon" }),
                searchTeam ? h("span", { className: "el-search-token", role: "group", "aria-label": `Team filter: ${searchTeam.name}` },
                  h("span", { "aria-hidden": true }, teamLabel(searchTeam)),
                  h("button", { type: "button", className: "el-search-token-remove", "aria-label": `Remove team filter ${searchTeam.name}`,
                    title: "Remove team filter", onClick: () => { setSearchTeam(null); document.getElementById(searchInputId)?.focus(); } },
                  icon("M4.5 4.5l7 7M11.5 4.5l-7 7"))) : null,
                h("input", {
                  id: searchInputId,
                  type: "search",
                  "aria-label": searchTeam ? `Search Linear issues in ${searchTeam.name}` : "Search Linear issues",
                  placeholder: searchTeam ? `Search ${searchTeam.name}` : "Search issues",
                  enterKeyHint: "search",
                  value: draft,
                  onChange: (event) => {
                    const token = searchTeam || team ? null : parseTeamToken(event.target.value, teams);
                    if (token) {
                      setSearchTeam({ id: token.team.id, name: token.team.name, key: token.team.key });
                      setDraft(token.rest);
                    } else setDraft(event.target.value);
                  },
                  onKeyDown: (event) => {
                    // Backspace at the start of the text removes the team tag.
                    if (event.key === "Backspace" && searchTeam && event.currentTarget.selectionStart === 0 && event.currentTarget.selectionEnd === 0) {
                      event.preventDefault();
                      setSearchTeam(null);
                    }
                  },
                }),
                draft || searching || searchTeam
                  ? h("button", {
                      type: "button",
                      className: "el-search-clear",
                      "aria-label": searching ? team ? `Clear search and show all of ${team.name}` : "Clear search and show my issues" : "Clear search",
                      title: "Clear search",
                      onClick: (event) => {
                        setDraft("");
                        setSearchTeam(null);
                        event.currentTarget.closest("label")?.querySelector("input")?.focus();
                      },
                    }, icon("M4.5 4.5l7 7M11.5 4.5l-7 7"))
                  : null)),
              h("div", { className: "el-toolbar" },
                viewSegments,
                viewMenu, agentButton)),
            // "For you" is a card in Buzz's sidebar; hosts without sidebar cards (or when hidden in Settings) show it here, on top of the list.
            view === "list" && !sidebarCardsShown && !searching && state.status === "ready" ? h(SinceLastLooked, { onOpen: openFromResults }) : null,
            view === "list" ? h("div", { className: "el-section-bar" },
              h("div", { className: "el-result-summary el-result-inline" }, h("h2", { "data-el-section-title": "", className: "el-section-title", tabIndex: -1, ref: resultHeading },
                scopeTitle, issueCount),
                h("span", { style: styles.meta }, scopeMeta("Assignments include completed and canceled issues.", "Open assignments only."),
                  // The list's caption: view is "list" here, so the board's workflow read is never part of it.
                  h(RefreshNote, { states: [state, null], loading: pagesArriving,
                    retry: () => { retry(); } })),
                limitNote)) : null,

            h(Status, {
              // A failed read is the connection notice above the toolbar; a saved copy shows while Linear loads.
              state: state.status === "error" || (savedView && state.status === "loading") ? { status: "idle" } : state,
              retry: retryIssues,
              empty:
                viewReady && issues.length === 0 && !(searching && (moreIssues.length || server.searching || server.failed))
                  ? searching
                    ? "No issues match."
                    : team
                      ? includeClosed ? `${team.name} has no issues.` : `${team.name} has no open issues.`
                      : includeClosed
                        ? "No issues are assigned to you."
                        : "No open issues are assigned to you."
                  : "",
            }),
            allHidden && (view === "list" || boardReady)
              ? notice(`Every loaded issue is in a hidden lane. Show lanes again from View.`)
              : null,
            view === "board"
              ? h(Status, {
                  state: savedTeams && workflowState.status === "loading" ? { status: "idle" } : workflowState,
                  retry: retryWorkflow,
                  empty:
                    workflowState.status === "ready" && teams.length === 0
                      ? "No Linear workflow states are available."
                      : "",
                })
              : null,
            view === "list" && (issues.length || searchMore)
              ? h(IssueList, { issues, onOpen: openFromResults, groupByState: !searching, hidden: hiddenLanes, highlight: term, more: searchMore })
              : null,
            view === "board" && boardReady
              ? h(IssueBoard, {
                  issues,
                  teams,
                  moving,
                  moveErrors,
                  onMove: moveIssue,
                  onOpen: openFromResults,
                  caption: resultCaption,
                  hidden: hiddenLanes,
                  onHideLane: hideLane,
                  highlight: term,
                  more: searchMore,
                })
              : null,
          )
        : null,
    );
    // split is there only where panelUi is (see split): the extra test only tells TypeScript so.
    if (!split || !panelUi || (!tabs.length && !showAgent)) return h("div", { ref: split?.ref, className: "el-linear-split" }, browse);
    // Buzz's own panel workspace beside the list or board: its tabs, Close and resize handle (the width
    // is remembered per community by useSplit). Narrow panes show the panel over the list.
    return h("div", { ref: split.ref, className: "el-linear-split", "data-panel-open": "" },
      browse,
      h("aside", { className: "el-issue-panel", "aria-label": "Linear issue" },
        split.handle,
        h(panelUi.Workspace, {
          label: "Linear issues",
          value: (tab === AGENT_TAB && !showAgent ? null : tab) ?? tabs.at(-1) ?? AGENT_TAB,
          select: setTab,
          items: [...agentTabs(liveViewState), ...tabs.map((identifier) => ({
            id: identifier,
            label: identifier,
            content: h(IssueDetail, { key: identifier, id: identifier, panel: true, onOpen: openInPanel }),
            close: () => closeTab(identifier),
          }))],
        })));
  }

  return LinearPage;
}
