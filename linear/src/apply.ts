// apply(ctx): everything the plugin adds to Buzz, in one closure over the activation's state (the credential, the
// read caches, the saved views, the For you store): the Ask agent tools and their confirmation notices, the link
// previews and message accessory, the issue panel, the Linear page with its list, board and search, and the For you
// sidebar card.
import type { RelaySnapshot } from "@buzz/author";
import type { CSSProperties, DetailsHTMLAttributes, FormEvent, HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactElement, ReactNode, SelectHTMLAttributes, SVGProps, TextareaHTMLAttributes } from "react";
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import type { AskedChannel, Question, ToolArguments } from "./agent-input";
import { askedInText, commentInput, commentQuestion, CONFIRM_TIMEOUT_MS, createIssueInput, createIssueQuestion, moveQuestion, UUID } from "./agent-input";
import type { AgentPrefs, AgentThread, LocalAgent, PageView } from "./agent-prefs";
import { AGENT_TAB, directMessageWith, localAgents, readAgentBeta, readAgentPrefs, viewLabel, writeAgentBeta, writeAgentPrefs } from "./agent-prefs";
import type { BoardPrefs, Placement } from "./board";
import { boardColumns, boardPlacement, boardScopeKey, readBoardPrefs, teamChoices, teamLabel, withLaneHidden, writeBoardPrefs } from "./board";
import type { LinearRequest } from "./client";
import { createKeychainClient, linearQuery, readKey, writeKey } from "./client";
import { PAGE_ICON } from "./constants";
import type { CaughtUpStates, ForYouChange } from "./for-you";
import { CAUGHT_UP_STATES_STORAGE, caughtUpStates, changedSince, FOR_YOU_LIMIT, FOR_YOU_REFRESH_MS, forYouAge, forYouChange, forYouChangeText, forYouSummary, isCaughtUpStates, LAST_SEEN_STORAGE, PAGE_ID, PLUGIN_ID } from "./for-you";
import type { AccessoryProps, HostContext, HostMessage, HostTarget, LinkPreviewProps, PluginTarget, SidebarCardBodyProps, SidebarSectionRow, ToolClient, ToolContext, ToolReply } from "./host-ui";
import { hasRegister, hasRegisterCard, isNotices } from "./host-ui";
import type { ChannelList, IssueMessage, IssueReview } from "./issue-work";
import { readIssueWork, readyChannelList } from "./issue-work";
import type { JourneyStage } from "./journey";
import { formatSpan, HISTORY_LIMIT, issueEvents, issueHandoffs, issueJourney } from "./journey";
import { issueIdFromUrl, linearIssueReferenceFromUrl, linearIssueRoute, linearMessageReferences } from "./links";
import type { Query } from "./queries";
import { AGENT_QUERIES, KEYCHAIN_CREDENTIAL, MUTATIONS, QUERIES } from "./queries";
import type { SavedViews } from "./saved-views";
import { applyIssueChanges, ARRIVAL_HIGHLIGHT_MS, clearSavedViews, FULL_REFRESH_MS, readSavedViews, savedViewName, SYNC_CHANGES_MAX, SYNC_INTERVAL_MS, syncedLabel, VISIBLE_SYNC_MS, writeSavedViews } from "./saved-views";
import { BROWSE_ISSUE_LIMIT, browseConnection, browseRequest, highlightParts, instantSearch, moreFromLinear, parseTeamToken, SEARCH_CACHE_MS, SEARCH_DEBOUNCE_MS } from "./search";
import type { IssuePreviewProps } from "./shared-slots";
import { CLAIMS_KEY, PREVIEW_KEY } from "./shared-slots";
import { AGENT_CSS, boardSelectStyle, LINEAR_CSS, LINEAR_NATIVE_CSS, pageStyle, relayMinWidth, styles } from "./styles";
import type { BrowseData, Connection, Issue, IssueComment, IssueDetailData, IssuePreviewData, JsonObject, LinearUser, PageInfo, PlacementRow, QueryData, Team, TeamSummary, WorkflowState } from "./types";
import { fieldOf, isObject } from "./types";

/** Whether the native credential helper is there. */
type HelperStatus = "unknown" | "available" | "unavailable";
/** An agent tool's body, which toolCall wraps. */
type ToolHandler = (client: ToolClient, context: ToolContext, args: ToolArguments) => Promise<ToolReply>;
/** How a write's question ended: our timer, the call's cancellation or this activation ending; the action picked; or the notice failing. */
type WriteOutcome = { ended?: "timeout" | "cancelled" | "stopped"; choice?: string; error?: unknown };
/** A link preview's read of one issue, shared by every preview of it: how many show it, until when it is fresh. */
type PreviewEntry = { users: number; until: number; result?: Promise<IssuePreviewData | null> };
/** A cached read: its data once read, when, and the read in flight. */
type ReadEntry<T> = { data?: T; at: number; inflight?: Promise<T> };
/** A useLinear read for a view: idle (no key or not asked), loading, ready (refreshing in the background or failing to), or failed. */
type LinearState<T> =
  | { status: "idle" | "loading"; request?: string; data?: undefined; refreshing?: undefined; refreshError?: undefined; message?: undefined }
  | { status: "ready"; data: T; request: string; refreshing?: boolean; refreshError?: string; message?: undefined }
  | { status: "error"; message: string; request: string; data?: undefined; refreshing?: undefined; refreshError?: undefined };
/** Linear's own search for what the person types: its results, whether it runs, whether it failed. */
type ServerSearch = { request: string; nodes: Issue[]; searching: boolean; failed: boolean };
/** What the Buzz work section found: the reviews and messages, and how far it searched. */
type WorkState = { status: "idle" | "loading" | "ready" | "error"; reviews: IssueReview[]; messages: IssueMessage[]; message?: string; channelsSearched?: number; truncated?: boolean };
/** The issue panel's comments after its first page. */
type CommentPages = { nodes: IssueComment[]; pageInfo: PageInfo | null; loading: boolean; error: string };
/** A search's "More from Linear": Linear's results the instant ones do not show, and whether that search runs or failed. */
type SearchMore = { issues: Issue[]; searching: boolean; failed: boolean };
/** The issue list's props: grouped by state (with the board's hidden lanes) or flat, highlighting a search. */
type IssueListProps = { issues: Issue[]; onOpen: (issue: Issue, element: HTMLElement) => void; groupByState?: boolean; hidden?: string[]; highlight?: string; more?: SearchMore | null };
/** A pointer press on a board card, a drag once it moves past the threshold. */
type Gesture = { issue: Issue; pointerId: number; x: number; y: number; element: Element; clientX: number; clientY: number; active?: boolean; frame?: number };
/** Where a dragged card would land: a lane, before a card or at its end. */
type DropTarget = { name: string; before: string | null };
/** The board's props: the issues and teams, moves in flight and their errors, and the same search extras as the list. */
type IssueBoardProps = {
  issues: Issue[];
  teams: readonly Team[];
  moving: Readonly<Record<string, boolean>>;
  moveErrors: Readonly<Record<string, string>>;
  onMove: (issue: Issue, state: WorkflowState | undefined, name: string, cards: Issue[], index: number) => void;
  onOpen: (issue: Issue, element: HTMLElement) => void;
  caption?: ReactNode;
  hidden?: string[];
  onHideLane?: (name: string) => void;
  highlight?: string;
  more?: SearchMore | null;
};
/** The For you store, shared by the sidebar card and the page: the assigned issues (null until read), when the person
 * last caught up and the states then, the last read's error, and a version for useSyncExternalStore. */
type ForYouStore = { issues: Issue[] | null; lastSeen: string; baseline: CaughtUpStates | null; error: string; version: number };
/** A row of the For you section on hosts without sidebar cards: an issue's, or the "N more in Linear" row. */
type ForYouRow = SidebarSectionRow & { issue?: Issue };
/** The Ask agent tab's props: the agents, the chosen one, the relay, what the page shows and whether it is shared, and the
 * agent's Linear thread. */
type AgentPanelProps = {
  agents: LocalAgent[];
  agent: LocalAgent | null;
  choose: (pubkey: string) => void;
  connection: RelaySnapshot | null;
  view: PageView | null;
  shared: boolean;
  setShared: (shared: boolean) => void;
  thread: AgentThread | null | undefined;
  saveThread: (pubkey: string, thread: AgentThread) => void;
};
/** What the Linear page reads of its props: the route of the visit that opened it (PageProps.navigation). */
type LinearPageProps = { navigation?: { target?: { kind?: string; route?: { params?: unknown } } } };
/** A message accessory's props, its message with the fields Buzz sends that the SDK does not list. */
type MessagePreviewProps = Omit<AccessoryProps, "message"> & { message?: HostMessage };
/** A board move in flight or done, per issue; a neighbour's is read again before trusting its readback. */
type MoveOperation = { pending: boolean };
/** The later pages of a browse view: for which view, the issues, and whether they are loading, refreshing, done (capped at
 * BROWSE_ISSUE_LIMIT or not) or failed. */
type PagingState = { scope: string; nodes: Issue[]; status: "loading" | "refreshing" | "done" | "error"; capped: boolean; error: string };
/** Where an issue was opened from, so Back restores the scroll and focus. */
type ReturnOrigin = { scope: symbol; id: string; lane: string | undefined; top: number; boardTop: number | undefined; boardLeft: number | undefined };
/** A written issue's new fields, merged into every cached copy of it: the whole issue, or a board readback's row. */
type IssuePatch = Pick<Issue, "id"> & Partial<Issue>;
/** A team the board switch offers: a Linear team, or the saved scope (its key may be empty). */
type ScopeTeam = { id: string; name: string; key?: string };
/** A timer handle: a number in a browser, an object with unref in Node (the tests). */
type Interval = ReturnType<typeof setInterval> & { unref?(): void };
/** What the open Linear page shares with linear_current_view. */
type LiveView = PageView & { shared: boolean; agentOpen: boolean; thread: AgentThread | null };

/** The generated version block (VERSIONING.md) defines it; apply calls it first. */
declare function announceVersion(): void;

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const sheet = document.createElement("style");
  sheet.textContent = LINEAR_CSS + BUZZ_COMPONENT_CSS + LINEAR_NATIVE_CSS + AGENT_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const React = ctx.react;
  const h = React.createElement;
  const { useEffect, useRef, useState } = React;
  const host = ctx.host;
  const keychain = createKeychainClient(host);
  const queryHost = {
    request(input: LinearRequest) {
      if (input.headers?.Authorization === KEYCHAIN_CREDENTIAL) {
        // linearQuery's own body ({ query, variables }), parsed back for the helper.
        return keychain.graphql(JSON.parse(input.body) as object);
      }
      return host.request(input);
    },
  };
  ctx.effect?.(() => () => { keychain.close(); });

  // Credentials and helper discovery are shared by the page and every panel.
  const keyListeners = new Set<(key: string) => void>();
  const helperListeners = new Set<(status: HelperStatus) => void>();
  let currentKey = readKey();
  let credentialRevision = 0;
  let helperStatus: HelperStatus = "unknown";

  const toolRead = <T>(query: Query<T>, variables: object) => linearQuery(queryHost, currentKey, query, variables);
  // Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
  // tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".
  // A cancellation (the client's abort reason or an AbortError) passes through unchanged.
  const toolCall = (call: ToolHandler) => async (client: ToolClient, context: ToolContext, args: ToolArguments) => {
    try {
      return await call(client, context, args);
    } catch (error) {
      if ((client?.signal?.aborted && error === client.signal.reason) || fieldOf(error, "name") === "AbortError") throw error;
      let message = String(fieldOf(error, "message") ?? error).trim().replace(/^Linear:\s*/, "").replace(/^Linear request failed/, "Request failed");
      if (!/[.!?]$/.test(message)) message += ".";
      throw new Error(`Linear: ${message}`, { cause: error });
    }
  };
  ctx.agents?.addInstructions({
    id: "linear-tools",
    text: "Use Linear tools only with exact issue UUIDs/identifiers and canonical linear.app URLs. Do not infer Buzz work from titles. " +
      "Change Linear (move, create, comment) only when the owner explicitly asked for that exact change, and only through linear_set_issue_state, " +
      "linear_create_issue and linear_add_comment. Each of these asks the owner to Allow it first; if a tool reports the owner did not allow it, " +
      "say nothing was changed and do not retry unless asked. Check cancellation before writing and report the independent readback. " +
      "When the owner says \"this\" or \"here\" about Linear, read linear_current_view for the board, team or issue they are looking at. " +
      "linear_create_issue, linear_add_comment, linear_current_view and linear_list_teams work only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).",
  });
  // Aborted when this activation ends (the plugin is turned off or updated): open notices close and count as refused.
  const activation = new AbortController();
  ctx.effect?.(() => () => activation.abort());
  // Ask agent on or off for this person, read at call time so the button's first click and View's Turn off take effect at once.
  const agentBetaPerson = (connection: RelaySnapshot | null) => {
    if (connection?.status !== "ready") return undefined;
    const scope = typeof connection.scope === "string" ? connection.scope : "";
    return connection.session?.viewer ?? (scope.includes(":") ? scope.slice(scope.lastIndexOf(":") + 1) : undefined);
  };
  const relaySnapshot = () => { try { return ctx.relay?.snapshot?.() ?? null; } catch { return null; } };
  const agentBetaOn = () => readAgentBeta(globalThis.localStorage, agentBetaPerson(relaySnapshot()));
  const AGENT_BETA_OFF = "Ask agent is off for this person";
  const AGENT_BETA_HINT = "They can turn it on with the Ask agent button on the Linear page.";
  function requireAgentBeta(outcome: string) {
    if (!agentBetaOn()) throw new Error(`${AGENT_BETA_OFF}; ${outcome}. ${AGENT_BETA_HINT}`);
  }
  /** "Asked in …" for a write's notice, from the conversation Buzz passes in the tool context. */
  function askedIn(context: ToolContext) {
    if (!context?.channel) return "Asked outside a Buzz conversation";
    let channel: AskedChannel | undefined;
    try { channel = relaySnapshot()?.session?.channels?.list?.()?.channels?.find((item) => item?.id === context.channel); } catch { channel = undefined; }
    return askedInText(channel, agentsSnapshot()?.agents);
  }
  // Every write asks the person first with Buzz's notice. Allow is the only yes; Cancel, dismissing it, our own
  // two-minute timer, the call being cancelled or this activation ending refuses it, whichever comes first, even if
  // Buzz ignores the signal: a late Allow does nothing.
  async function confirmWrite(client: ToolClient, context: ToolContext, question: Question) {
    let notices: unknown;
    try { notices = ctx.reflect?.get?.("notices"); } catch { notices = undefined; }
    if (!isNotices(notices)) throw new Error("This Buzz cannot ask the owner to allow changes, so nothing was changed.");
    client?.signal?.throwIfAborted();
    if (activation.signal.aborted) throw new Error("Linear was turned off or updated. Nothing was changed.");
    const content = { title: question.title, description: [askedIn(context), question.description].join(" · "),
      actions: [{ id: "cancel", label: "Cancel" }, { id: "allow", label: "Allow", prominent: true }] };
    const dismiss = new AbortController();
    let decide: (outcome: WriteOutcome) => void;
    const decided = new Promise<WriteOutcome>((resolve) => { decide = resolve; });
    const timer = setTimeout(() => decide({ ended: "timeout" }), CONFIRM_TIMEOUT_MS);
    const cancelled = () => decide({ ended: "cancelled" });
    const stopped = () => decide({ ended: "stopped" });
    client?.signal?.addEventListener?.("abort", cancelled, { once: true });
    activation.signal.addEventListener("abort", stopped, { once: true });
    Promise.resolve().then(() => notices.show(content, { signal: dismiss.signal })).then((choice) => decide({ choice }), (error: unknown) => decide({ error }));
    let outcome: WriteOutcome;
    try {
      outcome = await decided;
    } finally {
      clearTimeout(timer);
      client?.signal?.removeEventListener?.("abort", cancelled);
      activation.signal.removeEventListener("abort", stopped);
      dismiss.abort(); // closes the notice if it is still open
    }
    client?.signal?.throwIfAborted();
    if (outcome.ended === "stopped") throw new Error("Linear was turned off or updated before the owner answered. Nothing was changed.");
    if (outcome.ended === "timeout") throw new Error("The owner did not answer within two minutes, so this change was not allowed. Nothing was changed.");
    if (outcome.error) throw outcome.error;
    if (outcome.choice !== "allow") throw new Error("The owner did not allow this change (Cancel or dismissed). Nothing was changed.");
  }
  // The Linear page listens for writes so the board shows them; the agent panel publishes what the page shows.
  const writeListeners = new Set<() => void>();
  const announceWrite = () => { for (const listener of [...writeListeners]) listener(); };
  let liveView: LiveView | null = null;
  ctx.agents?.addTool({
    name: "linear_get_issue",
    description: "Use to read one Linear issue in full, with its description and latest bounded comments. " +
      "Inputs: id, an exact identifier such as TEAM-123, an issue UUID or a canonical linear.app issue URL. Read-only.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "TEAM-123, issue UUID, or canonical Linear issue URL" } },
      required: ["id"], additionalProperties: false,
    },
    call: toolCall(async (_client, _context, args) => {
      const input = args?.id;
      if (typeof input !== "string" || input.length > 2_048) throw new Error("id must be an exact Linear identifier, UUID or URL.");
      const id = issueIdFromUrl(input) ?? input.trim();
      if (!/^(?:[A-Za-z][A-Za-z0-9]*-\d+|[0-9a-f-]{36})$/i.test(id)) throw new Error("id is not a valid Linear issue identifier or UUID.");
      const data = await toolRead(QUERIES.issue, { id });
      if (!data.issue) throw new Error(`Issue ${id} was not found or is not readable.`);
      return JSON.stringify(data.issue, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_search_issues",
    description: "Use to find Linear issues by text. Inputs: query, 1-200 characters. Returns a bounded result set from Linear only; " +
      "it does not infer Buzz conversation or review associations. Read-only.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "Linear search text, 1-200 characters" } },
      required: ["query"], additionalProperties: false,
    },
    call: toolCall(async (_client, _context, args) => {
      const raw = args?.query;
      // As args?.query?.trim() read it: text is trimmed and a missing query is none; any other value (arguments are JSON,
      // so it has no trim) fails as calling its missing trim did, with the same error for the agent.
      if (raw !== undefined && raw !== null && typeof raw !== "string") throw new TypeError("args?.query?.trim is not a function");
      const query = raw?.trim();
      if (!query || query.length > 200) throw new Error("query must contain 1-200 characters.");
      const data = await toolRead(QUERIES.search, { term: query });
      return JSON.stringify(data.searchIssues.nodes, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_list_workflow_states",
    description: "Use before linear_set_issue_state to get exact workflow-state UUIDs instead of guessing a state ID. " +
      "No inputs. Returns Linear teams and their workflow states. Read-only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    call: toolCall(async () => {
      const data = await toolRead(QUERIES.workflowStates, {});
      return JSON.stringify(data.teams.nodes, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_set_issue_state",
    description: "Use only when the owner explicitly requested moving an issue to a specific workflow state. " +
      "Inputs: id, the issue UUID (not its identifier), and stateId, a UUID from linear_list_workflow_states. " +
      "The change is read back independently. Writes: the issue's workflow state in Linear.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Linear issue UUID" },
        stateId: { type: "string", description: "Workflow-state UUID from linear_list_workflow_states" },
      },
      required: ["id", "stateId"], additionalProperties: false,
    },
    call: toolCall(async (client, context, args) => {
      const { id, stateId }: ToolArguments = args ?? {};
      // As text the way RegExp's test reads it (see createIssueInput).
      if (!UUID.test(`${id ?? ""}`) || !UUID.test(`${stateId ?? ""}`)) throw new Error("id and stateId must be Linear UUIDs.");
      const credential = currentKey;
      const { issue: target } = await toolRead(AGENT_QUERIES.issueTarget, { id });
      if (!target) throw new Error(`Issue ${id} was not found or is not readable.`);
      const state = target.team?.states?.nodes?.find((item) => item.id === stateId);
      if (!state) throw new Error(`stateId is not a workflow state of ${target.team?.name ?? "this issue's team"}.`);
      await confirmWrite(client, context, moveQuestion(target, state.name));
      if (credential !== currentKey) throw new Error("The credentials changed before the write.");
      client?.signal?.throwIfAborted();
      const result = await linearQuery(queryHost, credential, MUTATIONS.updateState, { id, stateId });
      if (credential !== currentKey) throw new Error("The credentials changed before the write could be verified.");
      if (!result.issueUpdate?.success || !result.issueUpdate.issue) throw new Error("The workflow-state change was not confirmed.");
      client?.signal?.throwIfAborted();
      const readback = await toolRead(QUERIES.issue, { id });
      if (readback.issue?.state?.id !== stateId) throw new Error("The readback did not show the requested workflow state.");
      if (credential === currentKey) patchCachedIssue(readback.issue);
      announceWrite();
      return JSON.stringify(readback.issue, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_current_view",
    description: "Use to learn what the owner is looking at on Buzz's Linear page: the scope (one team or My issues), list or board, " +
      "search text and the selected issue. No inputs. Shared only with the owner's Linear thread in their DM with this agent while their Ask agent " +
      "tab is open; otherwise returns shared: false with the reason. Read-only." + " Works only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    call: toolCall(async (_client, context) => {
      const notShared = (reason: string) => JSON.stringify({ shared: false, reason }, null, 2);
      if (!agentBetaOn()) return notShared(`${AGENT_BETA_OFF}; nothing was shared. ${AGENT_BETA_HINT}`);
      if (!liveView) return notShared("The Linear page is not open.");
      if (!liveView.agentOpen || !liveView.thread) return notShared("The owner's Ask agent tab in Linear is not open.");
      const fromThread = context?.channel === liveView.thread.channelId && [context.root, context.sourceRoot].includes(liveView.thread.rootId);
      if (!fromThread) return notShared("The view is shared only with the owner's Linear thread in their DM with this agent, and this request came from elsewhere.");
      if (!liveView.shared) return notShared("The owner stopped sharing their Linear view.");
      const { team, view, search, selectedIssue } = liveView;
      return JSON.stringify({
        shared: true,
        scope: team ? { type: "team", id: team.id, key: team.key, name: team.name } : { type: "my_issues" },
        view, search: search || null, selectedIssue: selectedIssue ?? null,
      }, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_list_teams",
    description: "Use before linear_create_issue to get exact team and workflow-state UUIDs. No inputs. " +
      "Returns each team's id, key, name, whether the owner is a member, and its workflow states. Read-only." + " Works only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    call: toolCall(async () => {
      requireAgentBeta("nothing was shared");
      const data = await toolRead(QUERIES.workflowStates, {});
      const mine = new Set((data.viewer?.teams?.nodes ?? []).map((team) => team.id));
      return JSON.stringify(data.teams.nodes.map((team) => ({ id: team.id, key: team.key, name: team.name, member: mine.has(team.id),
        states: team.states.nodes.map(({ id, name, type }) => ({ id, name, type })) })), null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_create_issue",
    description: "Use only when the owner explicitly asked to create a Linear issue. Inputs: teamId (UUID from linear_list_teams), title (1-255 characters), " +
      "optional description (Markdown, at most 2,000 characters), stateId (that team's workflow-state UUID), priority (0 none, 1 urgent, 2 high, 3 medium, 4 low) " +
      "and assigneeId (user UUID). The owner is asked to Allow it first; the new issue is read back. Writes: a new issue in Linear." + " Works only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).",
    inputSchema: {
      type: "object",
      properties: {
        teamId: { type: "string", description: "Team UUID from linear_list_teams" },
        title: { type: "string", description: "Issue title, 1-255 characters" },
        description: { type: "string", description: "Optional Markdown description, at most 2,000 characters" },
        stateId: { type: "string", description: "Optional workflow-state UUID of that team" },
        priority: { type: "integer", minimum: 0, maximum: 4, description: "Optional: 0 none, 1 urgent, 2 high, 3 medium, 4 low" },
        assigneeId: { type: "string", description: "Optional Linear user UUID" },
      },
      required: ["teamId", "title"], additionalProperties: false,
    },
    call: toolCall(async (client, context, args) => {
      requireAgentBeta("nothing was changed");
      const input = createIssueInput(args);
      const credential = currentKey;
      const teams = await toolRead(QUERIES.workflowStates, {});
      const team = teams.teams.nodes.find((item) => item.id === input.teamId);
      if (!team) throw new Error("teamId is not a team this Linear key can read.");
      const state = input.stateId ? team.states.nodes.find((item) => item.id === input.stateId) : null;
      if (input.stateId && !state) throw new Error(`stateId is not a workflow state of ${team.name}.`);
      let assignee: LinearUser | null = null;
      if (input.assigneeId) {
        assignee = (await toolRead(AGENT_QUERIES.user, { id: input.assigneeId })).user;
        if (!assignee) throw new Error("assigneeId is not a Linear user this key can read.");
      }
      await confirmWrite(client, context, createIssueQuestion(team, input, state?.name, assignee?.displayName));
      if (credential !== currentKey) throw new Error("The credentials changed before the write.");
      client?.signal?.throwIfAborted();
      const result = await linearQuery(queryHost, credential, MUTATIONS.createIssue, { input });
      const created = result.issueCreate?.success ? result.issueCreate.issue : null;
      if (!created?.id) throw new Error("Linear did not confirm the new issue.");
      announceWrite();
      const readback = await toolRead(QUERIES.issue, { id: created.id });
      if (!readback.issue) throw new Error(`The new issue ${created.identifier} could not be read back.`);
      return JSON.stringify(readback.issue, null, 2);
    }),
  });
  ctx.agents?.addTool({
    name: "linear_add_comment",
    description: "Use only when the owner explicitly asked to comment on a Linear issue. Inputs: issueId (UUID or identifier such as TEAM-123) " +
      "and body (Markdown, 1-2,000 characters). The owner is asked to Allow it first. Writes: a comment on the issue in Linear." + " Works only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).",
    inputSchema: {
      type: "object",
      properties: {
        issueId: { type: "string", description: "Issue UUID or identifier such as TEAM-123" },
        body: { type: "string", description: "Comment Markdown, 1-2,000 characters" },
      },
      required: ["issueId", "body"], additionalProperties: false,
    },
    call: toolCall(async (client, context, args) => {
      requireAgentBeta("nothing was changed");
      const input = commentInput(args);
      const credential = currentKey;
      const { issue } = await toolRead(AGENT_QUERIES.issueTarget, { id: input.issueId });
      if (!issue) throw new Error(`Issue ${input.issueId} was not found or is not readable.`);
      await confirmWrite(client, context, commentQuestion(issue, input.body));
      if (credential !== currentKey) throw new Error("The credentials changed before the write.");
      client?.signal?.throwIfAborted();
      const result = await linearQuery(queryHost, credential, MUTATIONS.addComment, { issueId: issue.id, body: input.body });
      if (!result.commentCreate?.success || !result.commentCreate.comment) throw new Error("Linear did not confirm the comment.");
      announceWrite();
      return JSON.stringify({ issue: issue.identifier, comment: result.commentCreate.comment }, null, 2);
    }),
  });

  // Visible messages often repeat one issue. Keep these reads local to this plugin
  // activation and credential, and avoid flooding Linear when a channel opens.
  const previewCache = new Map<string, PreviewEntry>();
  const previewSlots: (() => void)[] = [];
  let activePreviews = 0;
  function acquirePreview(id: string, revision: number) {
    let entry = previewCache.get(id);
    if (!entry || entry.until <= Date.now()) {
      // A const for the closures below, which TypeScript cannot narrow `entry` in; entry is never reassigned after.
      const created: PreviewEntry = { users: 0, until: Infinity };
      entry = created;
      previewCache.set(id, created);
      created.result = (async () => {
        if (activePreviews >= 4) await new Promise<void>(resolve => previewSlots.push(resolve));
        else activePreviews++;
        try {
          // Let React attach consumers before checking a queued read.
          await Promise.resolve();
          if (!created.users || revision !== credentialRevision) return null;
          const { issue } = await toolRead(QUERIES.preview, { id });
          return issue ?? null;
        } catch {
          return null;
        } finally {
          const next = previewSlots.shift();
          if (next) next();
          else activePreviews--;
        }
      })().then(issue => {
        created.until = Date.now() + (issue ? 300_000 : 30_000);
        if (!created.users && !issue && previewCache.get(id) === created) previewCache.delete(id);
        for (const [key, cached] of previewCache) {
          if (previewCache.size <= 128) break;
          if (cached.until !== Infinity) previewCache.delete(key);
        }
        return issue;
      });
    }
    entry.users++;
    return entry;
  }

  // Stale-while-revalidate cache for useLinear reads, kept in memory only (no issue content at rest).
  // Keyed by the read's request string (credential, query, variables, revision), bounded LRU, and
  // cleared with the credential so nothing crosses accounts. A cached read renders at once and is
  // refreshed in the background unless it is under READ_FRESH_MS old; identical reads share one fetch.
  const READ_CACHE_MAX = 64;
  const READ_FRESH_MS = 30_000;
  const readCache = new Map<string, ReadEntry<unknown>>(); // request -> { data?, at, inflight? }
  const readListeners = new Set<(request: string) => void>(); // (request) => void, told when an entry changes outside a fetch
  let readGeneration = 0;
  /** Whether a cached read has its data, which it then keeps (a later read or patch replaces it, never with undefined). */
  const hasData = <T>(entry: ReadEntry<T> | undefined): entry is ReadEntry<T> & { data: T } => entry?.data !== undefined;
  // A browse view's issues after its first page (key + view -> nodes), so a return shows them at once.
  const MORE_PAGES_CACHE_MAX = 16;
  const morePagesCache = new Map<string, Issue[]>();
  function rememberMorePages(name: string, nodes: Issue[]) {
    morePagesCache.delete(name);
    morePagesCache.set(name, nodes);
    for (const old of morePagesCache.keys()) {
      if (morePagesCache.size <= MORE_PAGES_CACHE_MAX) break;
      morePagesCache.delete(old);
    }
  }
  function cachedRead<T>(request: string, key: string, query: Query<T>, variables: unknown): Promise<T> {
    // The entry for a request (which holds the query's text) holds that query's data: readCache's one type.
    let entry = readCache.get(request) as ReadEntry<T> | undefined;
    if (entry?.inflight) return entry.inflight;
    if (!entry) { entry = { at: 0 }; readCache.set(request, entry); }
    const generation = readGeneration;
    const inflight: Promise<T> = linearQuery(queryHost, key, query, variables).then((data) => {
      if (generation !== readGeneration || readCache.get(request) !== entry) return data;
      // Keep the old object when nothing changed, so consumers can skip a re-render.
      if (entry.data === undefined || JSON.stringify(entry.data) !== JSON.stringify(data)) entry.data = data;
      entry.at = Date.now();
      return entry.data;
    }).finally(() => { if (entry.inflight === inflight) delete entry.inflight; });
    entry.inflight = inflight;
    // LRU: most recently used last; drop the oldest settled entries over the bound.
    readCache.delete(request);
    readCache.set(request, entry);
    for (const [name, old] of readCache) {
      if (readCache.size <= READ_CACHE_MAX) break;
      if (!old.inflight) readCache.delete(name);
    }
    return inflight;
  }
  /**
   * After a confirmed write: merge the issue's new fields into every cached read that holds it and
   * mark those reads stale, so no view shows the pre-write state and the next view revalidates.
   */
  function patchCachedIssue(issue: IssuePatch | null | undefined) {
    if (!issue?.id) return;
    const patch = (value: unknown): unknown => {
      if (Array.isArray(value)) { let changed = false; const out = value.map((v) => { const n = patch(v); changed ||= n !== v; return n; }); return changed ? out : value; }
      if (!isObject(value)) return value;
      let changed = false;
      const out: JsonObject = {};
      for (const [name, v] of Object.entries(value)) { const n = patch(v); changed ||= n !== v; out[name] = n; }
      if (value.id === issue.id) return { ...out, ...issue, ...(issue.state && isObject(out.state) ? { state: { ...out.state, ...issue.state } } : {}) };
      return changed ? out : value;
    };
    for (const [request, entry] of readCache) {
      if (entry.data === undefined) continue;
      const next = patch(entry.data);
      if (next === entry.data) continue;
      entry.data = next;
      entry.at = 0;
      for (const listener of readListeners) listener(request);
    }
    // patch keeps a value's shape (it only merges the issue's fields into the objects with its id): issues stay issues.
    for (const [name, nodes] of morePagesCache) morePagesCache.set(name, patch(nodes) as Issue[]);
    const saved = loadSaved();
    if (Object.values(saved.views).some((view) => view.issues.some((item) => item.id === issue.id))) {
      storeSaved({ ...saved, views: Object.fromEntries(Object.entries(saved.views).map(([name, view]) => [name, { ...view, issues: patch(view.issues) as Issue[] }])) });
    }
  }

  // Saved views (SAVED_VIEWS_STORAGE): the page paints a view's saved copy first, and saves it again
  // after each full read. syncSavedViews reads what changed in Linear since the last sync (one small
  // request) and applies it to every saved view: every VISIBLE_SYNC_MS while the Linear page is visible,
  // at once when it regains focus or visibility and on each server search, else every SYNC_INTERVAL_MS
  // while Buzz runs. A view is read in full once its last full read is FULL_REFRESH_MS old (deleted issues
  // only drop out then). One request at a time; none while offline, without a key or backing off from
  // Linear's rate limit.
  let savedMemo: { key: string; value: SavedViews } | null = null;
  // Issues the recent syncs brought in (id -> time), marked for ARRIVAL_HIGHLIGHT_MS; and the latest
  // changed issues workspace-wide, so a search finds an issue created seconds ago before Linear's search does.
  const recentArrivals = new Map<string, number>();
  let recentChanges: Issue[] = [];
  const RECENT_CHANGES_MAX = 200;
  const arrivedRecently = (id: string) => Date.now() - (recentArrivals.get(id) ?? -Infinity) < ARRIVAL_HIGHLIGHT_MS;
  const savedListeners = new Set<() => void>();
  const syncState = { running: false, backoffMs: 0, until: 0, stopped: false };
  function loadSaved() {
    if (savedMemo?.key !== currentKey) savedMemo = { key: currentKey, value: readSavedViews(globalThis.localStorage, currentKey) };
    return savedMemo.value;
  }
  function notifySaved() { for (const listener of savedListeners) listener(); }
  function storeSaved(saved: SavedViews) {
    savedMemo = { key: currentKey, value: writeSavedViews(globalThis.localStorage, currentKey, saved) };
    notifySaved();
    return savedMemo.value;
  }
  function useSavedViews() {
    const [, setRevision] = useState(0);
    useEffect(() => {
      const listener = () => setRevision((n) => n + 1);
      savedListeners.add(listener);
      return () => { savedListeners.delete(listener); };
    }, []);
    return loadSaved();
  }
  /** A saved view's issues read in full, the way the page reads them (up to BROWSE_ISSUE_LIMIT). */
  async function readViewInFull(key: string, name: string) {
    const [scope, id, closed] = name.split(":");
    const read = browseRequest({ includeClosed: (scope === "team" ? closed : id) === "closed", team: scope === "team" ? { id } : null });
    const nodes: Issue[] = [];
    let cursor: string | null = null;
    let viewerId = "";
    do {
      const data: BrowseData = await linearQuery<BrowseData>(queryHost, key, QUERIES[read.query], cursor ? { ...read.variables, after: cursor } : read.variables);
      const page: Connection<Issue> = browseConnection(read.query, data);
      viewerId ||= data.viewer?.id ?? "";
      nodes.push(...page.nodes);
      cursor = page.pageInfo?.hasNextPage ? page.pageInfo.endCursor ?? null : null;
    } while (cursor && nodes.length < BROWSE_ISSUE_LIMIT);
    return { nodes: nodes.slice(0, BROWSE_ISSUE_LIMIT), viewerId };
  }
  async function syncSavedViews() {
    const key = currentKey;
    const started = Date.now();
    if (syncState.running || syncState.stopped || !key || globalThis.navigator?.onLine === false || started < syncState.until) return;
    const names = Object.keys(loadSaved().views);
    if (!names.length) return;
    const revision = credentialRevision;
    const current = () => !syncState.stopped && revision === credentialRevision;
    syncState.running = true;
    notifySaved();
    try {
      let saved = loadSaved();
      const full = names.filter((name) => started - saved.views[name].fullAt >= FULL_REFRESH_MS);
      const changes = names.filter((name) => !full.includes(name));
      if (changes.length) {
        // A minute of overlap: re-applying a change is harmless, missing one is not.
        const since = new Date(Math.min(...changes.map((name) => saved.views[name].syncedAt)) - 60_000).toISOString();
        const changed: Issue[] = [];
        let viewerId = saved.viewerId;
        let cursor: string | null = null;
        do {
          const data: QueryData["syncChanges"] = await linearQuery(queryHost, key, QUERIES.syncChanges, cursor ? { since, after: cursor } : { since });
          if (!current()) return;
          viewerId = data.viewer?.id || viewerId;
          changed.push(...(data.issues?.nodes ?? []));
          cursor = data.issues?.pageInfo?.hasNextPage ? data.issues.pageInfo.endCursor ?? null : null;
        } while (cursor && changed.length < SYNC_CHANGES_MAX);
        if (cursor) full.push(...changes);
        else {
          saved = loadSaved();
          const views = { ...saved.views };
          const arrived = Date.now();
          for (const name of changes) {
            if (!views[name]) continue;
            const before = new Set(views[name].issues.map((item) => item.id));
            views[name] = { ...views[name], issues: applyIssueChanges(views[name].issues, changed, name, viewerId), syncedAt: started };
            for (const item of views[name].issues) if (!before.has(item.id)) recentArrivals.set(item.id, arrived);
          }
          for (const [id, at] of recentArrivals) if (arrived - at >= ARRIVAL_HIGHLIGHT_MS) recentArrivals.delete(id);
          const fresh = new Set(changed.map((item) => item.id));
          recentChanges = [...changed, ...recentChanges.filter((item) => !fresh.has(item.id))].slice(0, RECENT_CHANGES_MAX);
          storeSaved({ ...saved, viewerId, views });
        }
      }
      for (const name of full) {
        const { nodes, viewerId } = await readViewInFull(key, name);
        if (!current()) return;
        const saved = loadSaved();
        if (!saved.views[name]) continue;
        storeSaved({ ...saved, viewerId: viewerId || saved.viewerId,
          views: { ...saved.views, [name]: { ...saved.views[name], issues: nodes, syncedAt: started, fullAt: started } } });
      }
      syncState.backoffMs = 0;
    } catch (error) {
      // Rate limited: wait one interval, then twice as long each time, up to FULL_REFRESH_MS.
      if (fieldOf(error, "rateLimited")) {
        syncState.backoffMs = Math.min(Math.max(syncState.backoffMs * 2, SYNC_INTERVAL_MS), FULL_REFRESH_MS);
        syncState.until = Date.now() + syncState.backoffMs;
      }
    } finally {
      syncState.running = false;
      notifySaved();
    }
  }
  ctx.effect?.(() => {
    syncState.stopped = false;
    const timer: Interval = setInterval(() => void syncSavedViews(), SYNC_INTERVAL_MS);
    timer?.unref?.(); // Outside a browser (tests), the sync never keeps the process alive.
    return () => { syncState.stopped = true; clearInterval(timer); };
  });

  function setKey(value: string) {
    // A removed or replaced key takes this device's saved issues with it.
    if (!value || currentKey) {
      clearSavedViews(globalThis.localStorage);
      savedMemo = null;
      recentArrivals.clear();
      recentChanges = [];
    }
    previewCache.clear();
    searchCache.clear();
    readCache.clear();
    morePagesCache.clear();
    readGeneration++;
    if (value === KEYCHAIN_CREDENTIAL) writeKey("");
    else writeKey(value);
    currentKey = value;
    credentialRevision++;
    for (const listener of keyListeners) listener(value);
  }
  function setHelperStatus(value: HelperStatus) {
    helperStatus = value;
    for (const listener of helperListeners) listener(value);
  }
  function useKey() {
    const [key, setLocal] = useState(currentKey);
    useEffect(() => {
      keyListeners.add(setLocal);
      setLocal(currentKey);
      return () => { keyListeners.delete(setLocal); };
    }, []);
    return key;
  }
  function useHelperStatus() {
    const [status, setLocal] = useState(helperStatus);
    useEffect(() => {
      helperListeners.add(setLocal);
      setLocal(helperStatus);
      return () => { helperListeners.delete(setLocal); };
    }, []);
    return status;
  }
  void keychain.status().then(
    (status) => {
      setHelperStatus("available");
      if (!currentKey && status.configured) setKey(KEYCHAIN_CREDENTIAL);
    },
    () => setHelperStatus("unavailable"),
  );

  /**
   * Runs a query for `deps`; a newer run or unmount discards the older result. Reads go through
   * readCache: with a cached result the state is { status: "ready", data, refreshing } at once and
   * the read refreshes in the background (skipped while under READ_FRESH_MS old, unless retried);
   * a failed background refresh keeps the data and sets refreshError. "loading" only without a cache.
   */
  function useLinear<T>(key: string, query: Query<T>, variables: object, enabled: boolean, revision = ""): [LinearState<T>, () => void] {
    const serialized = JSON.stringify(variables ?? {});
    // A result belongs to the request that produced it. Until the effect for a
    // changed request settles, the previous result must not be read as this one.
    const request = `${key}\n${query}\n${serialized}\n${revision}`;
    const cachedState = (): LinearState<T> | null => {
      // The entry for this request holds this query's data (see cachedRead).
      const entry = enabled && key ? readCache.get(request) as ReadEntry<T> | undefined : undefined;
      return entry?.data !== undefined ? { status: "ready", data: entry.data, request, refreshing: Date.now() - entry.at >= READ_FRESH_MS } : null;
    };
    const [state, setState] = useState<LinearState<T>>(() => cachedState() ?? { status: "idle" });
    const [attempt, setAttempt] = useState(0);
    const [changed, setChanged] = useState(0);
    const force = useRef(false);
    useEffect(() => {
      const listener = (name: string) => { if (name === request) setChanged((n) => n + 1); };
      readListeners.add(listener);
      return () => { readListeners.delete(listener); };
    }, [request]);
    useEffect(() => {
      let current = true;
      const startedWithCredential = credentialRevision;
      function reportConnection(state: string, summary: string) {
        // Only the issue list supplies the active Buzz relay scope. A late response
        // from another viewer or credential must never become this window's health.
        const connection = ctx.relay?.snapshot?.();
        if (!enabled || !current || !revision || connection?.scope !== revision ||
            connection.status !== "ready" || currentKey !== key || credentialRevision !== startedWithCredential) return;
        try {
          window.sessionStorage.setItem(`el.readiness.v1:linear:${revision}`, JSON.stringify({ state, summary, checkedAt: Date.now() }));
          window.dispatchEvent(new window.Event("el-readiness-changed"));
        } catch { /* Linear still works when window storage is unavailable. */ }
      }
      if (!enabled || !key) {
        if (!key) reportConnection("attention", "Connect your Linear account.");
        setState({ status: "idle", request });
        return undefined;
      }
      const forced = force.current;
      force.current = false;
      const entry = readCache.get(request) as ReadEntry<T> | undefined; // this query's data (see cachedRead)
      const cached = hasData(entry);
      if (cached && !forced && !entry.inflight && Date.now() - entry.at < READ_FRESH_MS) {
        setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === entry.data && !prev.refreshing && !prev.refreshError
          ? prev : { status: "ready", data: entry.data, request }));
        return undefined;
      }
      setState((prev) => (cached
        ? { status: "ready", data: entry.data, request, refreshing: true }
        : prev.request === request && prev.status === "loading" ? prev : { status: "loading", request }));
      cachedRead(request, key, query, JSON.parse(serialized)).then(
        (data) => {
          if (!current) return;
          reportConnection("ready", "Live Linear issue query succeeded.");
          setState((prev) => (prev.request === request && prev.status === "ready" && prev.data === data && !prev.refreshing && !prev.refreshError
            ? prev : { status: "ready", data, request }));
        },
        (error: Error) => {
          if (!current) return;
          reportConnection("attention", "Live Linear issue query failed. Open Linear for details.");
          setState((prev) => (prev.request === request && prev.status === "ready"
            ? { status: "ready", data: prev.data, request, refreshError: error.message }
            : { status: "error", message: error.message, request }));
        },
      );
      return () => {
        current = false;
      };
    }, [request, enabled, attempt, changed]);
    const visible = state.request === request ? state : cachedState() ?? { status: key && enabled ? "loading" : "idle" };
    return [visible, () => { force.current = true; setAttempt((n) => n + 1); }];
  }

  // Linear's server results per (credential, scope, term) for SEARCH_CACHE_MS, so a repeated search shows at once.
  const SEARCH_CACHE_MAX = 32;
  const searchCache = new Map<string, { nodes: Issue[]; at: number }>(); // request -> { nodes, at }
  /**
   * Linear's own search for what the person types: SEARCH_DEBOUNCE_MS after typing stops (at once when
   * `now` changes, on Enter), scoped like browseRequest. Each keystroke drops the request before it, whose
   * late answer is ignored. A cached answer shows while the search runs again.
   * Returns { nodes, searching, failed }.
   */
  function useServerSearch(key: string, term: string, team: { id: string } | null, now: number): ServerSearch {
    const variables = term ? browseRequest({ term, team }).variables : null;
    const request = key && variables ? `${key}\n${JSON.stringify(variables)}` : "";
    const cachedNodes = () => {
      const entry = searchCache.get(request);
      return entry && Date.now() - entry.at < SEARCH_CACHE_MS ? entry.nodes : [];
    };
    const [result, setResult] = useState<ServerSearch>({ request: "", nodes: [], searching: false, failed: false });
    const nowSeen = useRef(now);
    useEffect(() => {
      if (!request) return undefined;
      let current = true;
      setResult({ request, nodes: cachedNodes(), searching: true, failed: false });
      const immediate = nowSeen.current !== now;
      nowSeen.current = now;
      const timer = setTimeout(() => {
        // In parallel: what changed in Linear just now, so an issue created seconds ago is found even
        // before Linear's search index has it (the instant results include recent changes).
        void syncSavedViews();
        linearQuery(queryHost, key, QUERIES.search, variables).then((data) => {
          if (!current) return;
          const nodes = data.searchIssues?.nodes ?? [];
          searchCache.delete(request);
          searchCache.set(request, { nodes, at: Date.now() });
          for (const name of searchCache.keys()) { if (searchCache.size <= SEARCH_CACHE_MAX) break; searchCache.delete(name); }
          setResult({ request, nodes, searching: false, failed: false });
        }, () => {
          if (current) setResult((prev) => ({ request, nodes: prev.request === request ? prev.nodes : [], searching: false, failed: true }));
        });
      }, immediate ? 0 : SEARCH_DEBOUNCE_MS);
      return () => { current = false; clearTimeout(timer); };
    }, [request, now]);
    return result.request === request ? result : { request, nodes: request ? cachedNodes() : [], searching: Boolean(request), failed: false };
  }

  /**
   * The one place a view says it is refreshing cached data, or that a background refresh failed.
   * A fixed-width slot, so the text never moves the layout. `loading`: a view's later pages are still arriving.
   */
  function RefreshNote({ states, retry, loading = false }: { states: readonly (LinearState<unknown> | null)[]; retry: () => void; loading?: boolean }) {
    const failed = states.find((s) => s?.status === "ready" && s.refreshError);
    const busy = states.some((s) => s?.status === "ready" && s.refreshing);
    return h("span", { className: "el-refresh", role: "status", "aria-live": "polite" },
      failed
        ? h(React.Fragment, null, h("span", { title: failed.refreshError }, "Could not refresh"), " · ",
            h("button", { type: "button", className: "el-link-button", onClick: retry }, "Retry"))
        : busy ? "Updating…" : loading ? "Loading…" : null);
  }

  function Status({ state, retry, empty, loading = "Loading from Linear…" }: { state: LinearState<unknown>; retry: () => void; empty?: string; loading?: string }) {
    if (state.status === "loading") {
      return h("p", { role: "status", className: "el-notice", style: styles.subtle }, loading);
    }
    if (state.status === "error") {
      return h(
        "div",
        { role: "alert", className: "el-notice", style: styles.row },
        h("span", null, state.message),
        h("button", { type: "button", style: styles.button, onClick: retry }, "Try again"),
      );
    }
    if (empty) return h("p", { role: "status", className: "el-notice", style: styles.subtle }, empty);
    return null;
  }

  const icon = (path: string, props: SVGProps<SVGSVGElement> = {}) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true, ...props }, h("path", {d:path,stroke:"currentColor",strokeWidth:1.5,strokeLinecap:"round",strokeLinejoin:"round"}));
  /** Linear's workflow-state glyph: dashed for triage and backlog, half-filled when started, and so on. */
  const stateGlyph = (type: string | undefined, props: SVGProps<SVGSVGElement>) =>
    h("svg", {viewBox:"0 0 16 16",fill:"none","aria-hidden":true,...props},
      h("circle",{cx:8,cy:8,r:6,stroke:"currentColor",strokeWidth:1.5,strokeDasharray:type === "backlog" || type === "triage" ? "2 2" : undefined}),
      type === "completed" ? h("path",{d:"M4.5 8l2.5 2.5 4.5-5",stroke:"currentColor",strokeWidth:1.5}) : type === "started" ? h("path",{d:"M8 2a6 6 0 010 12z",fill:"currentColor"}) : type === "canceled" ? h("path",{d:"M4 4l8 8",stroke:"currentColor",strokeWidth:1.5}) : null);
  function State({ state, id }: { state: { name: string; type?: string } | null | undefined; id?: string }) {
    const type=state?.type;
    return h("span", {id, className:"el-state", "data-state-type":type},
      stateGlyph(type, {className:"el-state-icon"}),
      h("span", {className:"el-state-name"}, state?.name ?? "No status"));
  }

  const nativeStore = /Linux/i.test(navigator.platform || navigator.userAgent) ? "Secret Service" : "Keychain";
  const nativeStoreSystem = nativeStore === "Keychain" ? "macOS Keychain" : "Linux Secret Service";
  /** Removing the saved key and moving it to the native store, shared by the View menu and the connection notice. */
  function useKeyActions() {
    const key = useKey();
    const helper = useHelperStatus();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function forget() {
      if (busy) return false;
      setBusy(true);
      setError("");
      try {
        if (key === KEYCHAIN_CREDENTIAL) await keychain.remove();
        setKey("");
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not remove the key.");
        return false;
      } finally {
        setBusy(false);
      }
    }
    async function migrate() {
      if (busy || !key || key === KEYCHAIN_CREDENTIAL) return false;
      setBusy(true);
      setError("");
      try {
        await keychain.save(key);
        setKey(KEYCHAIN_CREDENTIAL);
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : `Could not move the key to ${nativeStore}.`);
        return false;
      } finally {
        setBusy(false);
      }
    }
    return { key, helper, error, busy, forget, migrate };
  }
  /** After the key is removed the key form replaces the page; focus its field. */
  const focusKeyField = () => setTimeout(() => document.getElementById("enrichlayer-linear-key")?.focus(), 0);

  /**
   * The View menu's "Linear key" group, last in the menu: where the key is stored, Move to Keychain when
   * the native helper is there and the key is not in it, and Remove key.
   */
  function KeyMenuSection({ organization, account }: { organization?: string; account?: string }) {
    const { key, helper, error, busy, forget, migrate } = useKeyActions();
    if (!key) return null;
    const label = ["Linear key", organization, account].filter(Boolean).join(" · ");
    return h("div", { className: "el-key-menu", role: "group", "aria-label": label },
      h("div", { className: "el-menu-separator", role: "separator" }),
      h("div", { className: "el-menu-group-label", "aria-hidden": true }, label),
      h("p", { className: "el-menu-note" }, key === KEYCHAIN_CREDENTIAL
        ? `Saved in ${nativeStoreSystem}. Requests use the native helper.`
        : "Saved in WebView storage on this device."),
      key !== KEYCHAIN_CREDENTIAL && helper === "available"
        ? h("button", { type: "button", className: "el-menu-item", disabled: busy, onClick: async (event) => {
            const item = event.currentTarget;
            const menu = item.closest("details");
            if (await migrate() && menu) { menu.open = false; menu.querySelector("summary")?.focus(); }
          } }, `Move to ${nativeStore}`)
        : null,
      h("button", { type: "button", className: "el-menu-item el-menu-danger", disabled: busy, onClick: async () => {
        if (await forget()) focusKeyField();
      } }, "Remove key"),
      error ? h("p", { role: "alert", className: "el-menu-note el-menu-danger" }, error) : null);
  }

  /**
   * The page's one connection notice: shown only when the issue list's live check (the read that reports
   * Linear's readiness to EL Hub) fails, saying what is wrong and offering the fix.
   */
  function ConnectionNotice({ message, retry }: { message: string; retry: () => void }) {
    const { busy, error, forget } = useKeyActions();
    const refused = /refused this API key|authenticat/i.test(message);
    const unreachable = /Could not reach Linear/i.test(message);
    const text = refused
      ? "Linear did not accept your saved API key. It may have been revoked or mistyped."
      : unreachable
        ? "Linear cannot be reached. Check your internet connection."
        : `Linear could not load your issues. ${message.replace(/^Linear:\s*/, "")}`;
    return h("div", { role: "alert", className: "el-notice el-connection-notice", style: styles.row },
      h("span", null, text),
      refused
        ? h("button", { type: "button", className: "el-primary", style: styles.button, disabled: busy, onClick: async () => {
            if (await forget()) focusKeyField();
          } }, "Enter a new key")
        : null,
      h("button", { type: "button", style: styles.button, disabled: busy, onClick: retry }, "Try again"),
      error ? h("span", null, error) : null);
  }

  /** The key form, shown while no Linear key is saved. */
  function KeyForm() {
    const key = useKey();
    const helper = useHelperStatus();
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function save(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const value = draft.trim();
      if (!value || busy || helper === "unknown") return;
      setBusy(true);
      setError("");
      try {
        if (helper === "available") {
          await keychain.save(value);
          setKey(KEYCHAIN_CREDENTIAL);
        } else {
          setKey(value);
        }
        setDraft("");
      } catch (cause) {
        setError(
          cause instanceof Error && helper === "available"
            ? cause.message
            : "Could not save the key on this device.",
        );
      } finally {
        setBusy(false);
      }
    }
    if (key) return null;
    return h(
      "form",
      { onSubmit: save, className:"el-connect", style: { display: "grid", gap: "var(--space-2, 8px)" } },
      h(
        "label",
        { htmlFor: "enrichlayer-linear-key" },
        "Linear API key",
      ),
      h(
        "div",
        { style: styles.row },
        h("input", {
          id: "enrichlayer-linear-key",
          type: "password",
          autoComplete: "off",
          spellCheck: false,
          "aria-invalid": error ? true : undefined,
          value: draft,
          placeholder: "lin_api_…",
          disabled: busy,
          style: styles.input,
          onChange: (event) => setDraft(event.target.value),
        }),
        h(
          "button",
          { type: "submit", disabled: busy || helper === "unknown" || !draft.trim(), className:"el-primary", style: styles.button },
          busy ? "Saving…" : "Save key",
        ),
      ),
      h(
        "p",
        { style: styles.meta },
        helper === "available"
          ? `The native helper stores this key in ${nativeStoreSystem} and sends Linear requests on your behalf.`
          : helper === "unavailable"
            ? "The native credential helper is unavailable. The direct fallback stores this key unencrypted in this device's app storage."
            : "Checking for the native credential helper…",
      ),
      error ? h("p", { role: "alert" }, error) : null,
    );
  }

  // Render common Linear Markdown as React nodes: never inject HTML or load remote images.
  function RichText({ text }: { text: string }) {
    function inline(value: string) {
      return value.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^\s)]+\))/g).map((part, key) => {
        if (part.startsWith("`") && part.endsWith("`")) return h("code", { key }, part.slice(1, -1));
        if (part.startsWith("**") && part.endsWith("**")) return h("strong", { key }, part.slice(2, -2));
        const link = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part);
        if (link && /^https?:\/\//i.test(link[2])) return h("a", { key, href: link[2], target: "_blank", rel: "noopener noreferrer" }, link[1]);
        return part;
      });
    }
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    const blocks: ReactElement[] = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^```/.test(line)) {
        const code: string[] = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        blocks.push(h("pre", { key: blocks.length }, h("code", null, code.join("\n")))); continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) { blocks.push(h(`h${Math.min(heading[1].length + 1, 6)}`, { key: blocks.length }, inline(heading[2]))); i++; continue; }
      const item = /^(?:[-*+] |\d+\. )/.exec(line);
      if (item) {
        const ordered = /^\d/.test(line), items: ReactElement[] = [];
        const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
        while (i < lines.length && pattern.test(lines[i])) items.push(h("li", { key: items.length }, inline(lines[i++].replace(pattern, "$1"))));
        blocks.push(h(ordered ? "ol" : "ul", { key: blocks.length }, items)); continue;
      }
      const paragraph = [line]; i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,6} |```|[-*+] |\d+\. )/.test(lines[i])) paragraph.push(lines[i++]);
      blocks.push(h("p", { key: blocks.length }, inline(paragraph.join("\n"))));
    }
    return h("div", { className: "el-rich-text" }, blocks);
  }

  function IssueWork({ issue, connection, sectionId }: { issue: IssueDetailData; connection: RelaySnapshot | null; sectionId: string }) {
    const session = connection?.status === "ready" ? connection.session : null;
    const [state, setState] = useState<WorkState>({ status: "idle", reviews: [], messages: [] });
    const [navigationError, setNavigationError] = useState("");
    useEffect(() => {
      if (!session) {
        setState({ status: "idle", reviews: [], messages: [] });
        return;
      }
      let live = true;
      setState({ status: "loading", reviews: [], messages: [] });
      readIssueWork(session, issue).then(
        (result) => live && setState({ status: "ready", ...result }),
        (error: Error) => live && setState({ status: "error", message: error.message, reviews: [], messages: [] }),
      );
      return () => { live = false; };
    }, [session, issue.id, issue.identifier, issue.url, connection?.scope, connection?.generation]);

    async function open(item: { id: string; channelId: string; threadRootId?: string | null }, kind: "review" | "conversation") {
      setNavigationError("");
      // Offered only while the relay is ready, which has a scope; without one nothing opens.
      if (!connection?.scope) return;
      const at = connection.scope.lastIndexOf(":");
      const scope = { communityOrigin: connection.scope.slice(0, at), viewer: connection.scope.slice(at + 1) };
      const target: HostTarget = kind === "review"
        ? { version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
            params: { channel: item.channelId, review: item.id }, scope }
        : { version: 1, kind: "conversation", scope, channelId: item.channelId,
            messageId: item.threadRootId ?? item.id,
            ...(item.threadRootId ? { threadRootId: item.threadRootId } : {}) };
      const result = await ctx.navigation?.open(target);
      if (result && result.status !== "opened") setNavigationError(result.reason ?? `Buzz could not open this ${kind}.`);
    }

    if (!session) return null;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-buzz-work", "aria-label": "Buzz work" },
      h("h2", null, "Buzz work"),
      state.status === "loading" ? h("p", { role: "status", style: styles.subtle }, "Finding exact Buzz associations…") : null,
      state.status === "error" ? h("p", { role: "alert" }, state.message) : null,
      state.status === "ready" && !state.reviews.length && !state.messages.length
        ? h("p", { role: "status", style: styles.subtle }, "No matches found in the channels searched.") : null,
      state.reviews.length ? h("div", null,
        h("h3", null, "Reviews"),
        state.reviews.map((review) => h("article", { key: review.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(review, "review") }, review.title),
          h("p", { style: styles.meta }, `${review.channelId} · ${review.id.slice(0, 12)}`)))) : null,
      state.messages.length ? h("div", null,
        h("h3", null, "Conversations"),
        state.messages.map((message) => h("article", { key: message.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(message, "conversation") },
            message.threadRootId ? "Open thread" : "Open message"),
          h("p", null, message.content)))) : null,
      state.status === "ready" ? h("details", null,
        h("summary", null, `Search scope · ${state.channelsSearched} ${state.channelsSearched === 1 ? "channel" : "channels"} searched`),
        h("p", { style: styles.meta }, "Search includes up to 20 indexed matches and 50 recent messages per channel. Older unindexed links may be missing."),
        state.truncated ? h("p", { style: styles.meta }, "Only the first 25 loaded readable channels are eligible. The channel list or search coverage is incomplete.") : null) : null,
      navigationError ? h("p", { role: "alert" }, navigationError) : null);
  }

  // Adapter for shared UI HandoffRelay; same states and list semantics.
  function Relay({ stages, label }: { stages: JourneyStage[]; label: string }) {
    return h("ol", { className: "el-relay", "aria-label": label, "data-relay-min": relayMinWidth(stages) },
      stages.map((stage) => h("li", { key: stage.id, "data-status": stage.status, "aria-current": stage.current ? "step" : undefined },
        h("span", { className: "el-relay-node", "aria-hidden": true }),
        h("span", { className: "el-relay-label" }, stage.label),
        h("span", { className: "el-visually-hidden" }, stage.status === "done" ? ", done" : stage.status === "current" ? ", current" : stage.status === "stopped" ? ", stopped here" : ", not reached"),
        stage.spent != null ? h("span", { className: "el-relay-note" }, stage.current && stage.status === "current" ? `${formatSpan(stage.spent)} so far` : formatSpan(stage.spent)) : null)));
  }

  function IssueJourney({ issue, sectionId }: { issue: IssueDetailData; sectionId: string }) {
    const stages = issueJourney(issue);
    const handoffs = issueHandoffs(issue);
    const events = issueEvents(issue);
    const recorded = issue.history?.nodes?.length ?? 0;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-journey", "aria-label": "Journey" },
      h("h2", null, "Journey"),
      stages.length ? h(Relay, { stages, label: `${issue.identifier} workflow` }) : h("p", { style: styles.subtle }, "Linear returned no workflow for this team."),
      h("div", { className: "el-journey-columns" },
        h("div", null,
          h("h3", null, "Handoffs"),
          handoffs.length ? h("ul", { className: "el-handoffs" }, handoffs.map((handoff) => h("li", { key: handoff.id },
            h("span", null, handoff.from, " ", h("span", { className: "el-handoff-arrow" }, h("span", { "aria-hidden": "true" }, "→"), h("span", { className: "el-visually-hidden" }, " to ")), " ", handoff.to),
            h("time", { dateTime: handoff.at, title: new Date(handoff.at).toLocaleString() }, `${formatSpan(Date.now() - Date.parse(handoff.at))} ago`))))
            : h("p", { style: styles.subtle }, issue.assignee ? `Assigned to ${issue.assignee.displayName}; no handoffs recorded.` : "Unassigned; no handoffs recorded.")),
        h("div", null,
          h("h3", null, "What happened"),
          events.length ? h("ul", { className: "el-events" }, events.slice(0, 8).map((event) => h("li", { key: event.id },
            h("span", null, event.text),
            h("time", { dateTime: event.at, title: new Date(event.at).toLocaleString() }, `${formatSpan(Date.now() - Date.parse(event.at))} ago`))))
            : h("p", { style: styles.subtle }, "No state or assignee changes recorded yet."),
          recorded >= HISTORY_LIMIT ? h("p", { style: styles.meta }, "Only 50 recorded changes are shown, so some may be missing.") : null)));
  }

  function IssueDetail({ id, onBack, onOpen, panel = false }: { id: string; onBack?: () => void; onOpen?: (id: string) => void; panel?: boolean }) {
    const key = useKey();
    const sectionPrefix = React.useId();
    const relayConnection = React.useSyncExternalStore(
      ctx.relay?.subscribe ?? (() => () => {}),
      ctx.relay?.snapshot ?? (() => null),
      ctx.relay?.snapshot ?? (() => null),
    );
    const [state, retry] = useLinear(key, QUERIES.issue, { id }, true);
    const [copied, setCopied] = useState(false);
    const [commentPages, setCommentPages] = useState<CommentPages>({ nodes: [], pageInfo: null, loading: false, error: "" });
    const commentGeneration = useRef(0);
    const issue = state.status === "ready" ? state.data.issue : null;
    const issueId = issue?.id;
    // The parent as a const, so its button's click handler keeps it narrowed (the issue object never changes).
    const parent = issue?.parent;
    const comments = [...(issue?.comments?.nodes ?? []), ...commentPages.nodes]
      .filter((comment, index, all) => all.findIndex((other) => other.id === comment.id) === index);
    const commentPageInfo = commentPages.pageInfo ?? issue?.comments?.pageInfo;
    const commentLabel = `Comments (${comments.length}${commentPageInfo?.hasNextPage ? "+" : ""})`;
    const hasWorkSection = relayConnection?.status === "ready" && relayConnection.session;
    function jumpLink(section: string, label: string) {
      const identity = sectionPrefix + section;
      return h("a", { href: "#" + identity, onClick(event) {
        const target = document.getElementById(identity);
        if (!target) return;
        // Buzz owns the window hash. Keep this navigation inside this issue instance.
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: "start" });
      } }, label);
    }
    useEffect(() => {
      commentGeneration.current += 1;
      setCommentPages({ nodes: [], pageInfo: null, loading: false, error: "" });
    }, [issueId, key, state.data]);
    async function loadMoreComments() {
      if (!issue || commentPages.loading) return;
      const pageInfo = commentPages.pageInfo ?? issue.comments.pageInfo;
      if (!pageInfo?.hasNextPage || !pageInfo.endCursor) return;
      const generation = commentGeneration.current;
      const expectedIssue = issue.id;
      setCommentPages((previous) => ({ ...previous, loading: true, error: "" }));
      try {
        const data = await linearQuery(queryHost, key, QUERIES.issueComments, { id: issue.id, after: pageInfo.endCursor });
        if (generation !== commentGeneration.current || data.issue?.id !== expectedIssue) return;
        // The page read, which the updater below takes (TypeScript narrows data.issue here, not inside it).
        const page = data.issue.comments;
        setCommentPages((previous) => ({
          nodes: [...previous.nodes, ...(page.nodes ?? [])],
          pageInfo: page.pageInfo,
          loading: false,
          error: "",
        }));
      } catch (error) {
        if (generation === commentGeneration.current) {
          setCommentPages((previous) => ({ ...previous, loading: false, error: error instanceof Error ? error.message : String(error) }));
        }
      }
    }
    async function copyLink() {
      try {
        // Offered only with an issue shown; without one the copy fails, as it did.
        if (!issue) throw new Error("No Linear issue to copy.");
        await navigator.clipboard.writeText(issue.url);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }
    return h(
      "section",
      { "data-el-linear": "", "data-linear-view": "detail", "data-linear-panel": panel || undefined, style: styles.page, "aria-label": `Linear issue ${id}` },
      onBack
        ? h(
            "div",
            null,
            h("button", { type: "button", className: "el-back", onClick: onBack }, icon("M10 3L5 8l5 5M5 8h9"), "Back to issues"),
          )
        : null,
      key ? null : h(KeyForm),
      h(Status, {
        state,
        retry,
        empty: state.status === "ready" && !issue ? `Linear has no issue ${id} you can see.` : "",
      }),
      issue
        ? h(
            React.Fragment,
            null,
            h("header", { className: "el-detail-heading", "data-el-page-header": "" }, h("div", null,
              h("p", { className: "el-issue-id", style: { margin: "0 0 6px" } }, issue.identifier, h(RefreshNote, { states: [state], retry })),
              h("h1", { "data-el-page-title": "", style: { maxWidth: "42ch" } }, issue.title))),
            // Wide panes: a readable main column and a sticky sidebar with the properties, links,
            // journey, planning and Buzz work. One column below 60rem. The page is the only scroller.
            h("div", { className: "el-detail-layout" },
              h("div", { className: "el-detail-main" },
            h("nav", { className: "el-issue-nav", "aria-label": "Issue sections" },
              jumpLink("journey", "Journey"),
              issue.description ? jumpLink("description", "Description") : null,
              hasWorkSection ? jumpLink("work", "Buzz work") : null,
              comments.length ? jumpLink("comments", commentLabel) : null),
            h("section", {id:sectionPrefix+"description",tabIndex:-1,className:"el-description", "aria-label":"Description"}, h("h2", {style:{margin:"8px 0 0"}}, "Description"), issue.description
              ? h(RichText, { text: issue.description })
              : h("p", { style: styles.subtle }, "No description.")),
            h("section", { id: sectionPrefix+"comments", tabIndex:-1, "aria-label": "Comments", className:"el-comments" },
                h("h2", { style: { fontSize: "1rem" } }, "Comments"),
                comments.length ? comments.map((comment) => h("article", { key: comment.id, style: styles.comment },
                  h("p", { style: styles.meta }, `${comment.user?.displayName ?? "Integration"} · ${new Date(comment.createdAt).toLocaleString()}`),
                  h(RichText, { text: comment.body })))
                  : h("p", { style:styles.subtle }, "No comments yet."),
                commentPages.error ? h("p", { role: "alert" }, commentPages.error) : null,
                commentPageInfo?.hasNextPage ? h("button", { type: "button", style: styles.button, disabled: commentPages.loading, "aria-busy": commentPages.loading || undefined, onClick: loadMoreComments }, "Load more comments") : null,
                issue.comments.pageInfo ? h("p", { style: styles.meta }, `${comments.length} comments loaded`) : null)),
              h("aside", { className: "el-detail-side", "aria-label": "Issue properties" },
            h("dl", {className:"el-properties"},
              ([["Status",h(State,{state:issue.state})],["Priority",issue.priorityLabel ?? "No priority"],["Assignee",issue.assignee?.displayName ?? "Unassigned"],["Project",issue.project?.name ?? "No project"]] satisfies [string, ReactNode][]).map(([label,value])=>h("div",{key:label},h("dt",null,label),h("dd",null,value)))),
            h(
              "div",
              { style: styles.row, className: "el-detail-links" },
              issueIdFromUrl(issue.url) === issue.identifier?.toUpperCase()
                ? h("a", { href: issue.url, target: "_blank", rel: "noopener noreferrer", className: "el-direct-link" }, "Open in Linear") : null,
              h("button", { type: "button", className: "el-copy-link", style: {...styles.button,...styles.row}, onClick: copyLink }, icon("M6 10l4-4M5 11H4a3 3 0 010-6h3M9 5h3a3 3 0 010 6h-1"), "Copy Linear link"),
              h("span", { role: "status", style: styles.meta }, copied ? "Link copied." : ""),
            ),
            h(IssueJourney, { issue, sectionId: sectionPrefix + "journey" }),
            (issue.parent || issue.projectMilestone || issue.cycle || issue.relations?.nodes?.length || issue.inverseRelations?.nodes?.length) ? h("section", { className: "el-planning", "aria-label": "Planning and relationships" },
              h("h2", null, "Planning and relationships"),
              parent ? h("p", null, "Parent: ", onOpen ? h("button", { type: "button", style: styles.button, onClick: () => onOpen(parent.identifier) }, `${parent.identifier} · ${parent.title}`) : h("a", { href: parent.url }, `${parent.identifier} · ${parent.title}`)) : null,
              issue.projectMilestone ? h("p", null, `Milestone: ${issue.projectMilestone.name}${issue.projectMilestone.targetDate ? ` · due ${issue.projectMilestone.targetDate}` : ""}`) : null,
              issue.cycle ? h("p", null, `Cycle: ${issue.cycle.name ?? `#${issue.cycle.number}`}${issue.cycle.startsAt ? ` · ${issue.cycle.startsAt}–${issue.cycle.endsAt ?? "open"}` : ""}`) : null,
              [...(issue.relations?.nodes ?? []).map((relation) => ({ type: relation.type, issue: relation.relatedIssue })),
                ...(issue.inverseRelations?.nodes ?? []).map((relation) => ({ type: `${relation.type} (inverse)`, issue: relation.issue }))]
                .filter((relation) => relation.issue?.id && relation.issue.identifier && relation.issue.url).map((relation) =>
                h("p", { key: `${relation.type}:${relation.issue.id}` }, `${relation.type}: `,
                  onOpen ? h("button", { type: "button", style: styles.button, onClick: () => onOpen(relation.issue.identifier) }, `${relation.issue.identifier} · ${relation.issue.title}`) : h("a", { href: relation.issue.url }, `${relation.issue.identifier} · ${relation.issue.title}`)))) : null,
            h(IssueWork, { issue, connection: relayConnection, sectionId: sectionPrefix+"work" }))),
          )
        : null,
    );
  }

  /** Short relative time for list rows: "5 min", "3 h", "2 d". */
  function updatedLabel(value: string | null | undefined) {
    const at = Date.parse(value ?? "");
    return Number.isFinite(at) ? `${formatSpan(Date.now() - at)} ago` : "";
  }
  /**
   * Issue rows. Narrow containers show Issue · Title (· Status); from 48rem the extra columns
   * (priority, assignee in search results, project, updated) have fixed widths so rows never shift.
   */
  /** Closes a `details` menu on Escape and returns focus to its summary, as the card's Move menu does. */
  function closeMenuOnEscape(event: ReactKeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")?.focus();
  }
  const moreGlyph = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": true },
    [3, 8, 13].map((x) => h("circle", { key: x, cx: x, cy: 8, r: 1.1 })));

  const chevronGlyph = () => h("svg", { width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "el-menu-chevron" }, h("path", { d: "M4 6l4 4 4-4" }));
  const checkGlyph = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: "M3.5 8.5l3 3 6-7" }));
  const boardHelp = "Drag a card, or open its Move menu to reorder it or change its workflow state.";

  /**
   * A Buzz menu button and its popup (.buzz-menu-popup), drawn with details/summary like the card's Move
   * menu: Escape returns focus to the button, and a click outside closes it.
   */
  function MenuButton({ className, label, button, children }: { className: string; label: string; button: ReactNode; children?: ReactNode }) {
    const menu = useRef<HTMLDetailsElement>(null);
    useEffect(() => {
      // A pointer event's target is a node (the DOM types any event's target as EventTarget).
      const closeOutside = (event: PointerEvent) => { if (menu.current?.open && !menu.current.contains(event.target as Node | null)) menu.current.open = false; };
      document.addEventListener("pointerdown", closeOutside);
      return () => document.removeEventListener("pointerdown", closeOutside);
    }, []);
    return h("details", { ref: menu, className: `el-menu ${className}`, onKeyDown: closeMenuOnEscape },
      h("summary", { "aria-label": label, title: label }, button, chevronGlyph()),
      h("div", { className: "el-move-menu el-menu-popup" }, children));
  }
  /** Closes the menu an item sits in and returns focus to its button, as picking from a Buzz menu does. */
  function closeMenuOf(element: Element) {
    const menu = element.closest("details");
    if (!menu) return;
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
  /** A checkbox row in a menu (.buzz-menu-item with a check indicator); it stays open to set several. */
  function MenuCheck({ label, description = label, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
    return h("label", { className: "el-menu-item el-menu-check", title: description !== label ? description : undefined },
      h("input", { type: "checkbox", "aria-label": description, checked, onChange: (event) => onChange(event.target.checked) }),
      h("span", null, label));
  }

  /**
   * The View menu's "Hidden lanes" group: the lanes hidden in this scope, each with Show, and Show all;
   * nothing when no lane is hidden. More than HIDDEN_LANES_SHOWN lanes collapse behind a "Show N more" row,
   * so the rest of the menu stays in sight.
   */
  const HIDDEN_LANES_SHOWN = 4;
  function HiddenLanesMenu({ hidden, types, onShow }: { hidden: string[]; types: Map<string, string>; onShow: (names: string[]) => void }) {
    const [expanded, setExpanded] = useState(false);
    if (!hidden.length) return null;
    const collapsed = !expanded && hidden.length > HIDDEN_LANES_SHOWN;
    const listed = collapsed ? hidden.slice(0, HIDDEN_LANES_SHOWN) : hidden;
    return h("div", { className: "el-hidden-lanes", role: "group", "aria-label": "Hidden lanes" },
      h("div", { className: "el-menu-separator", role: "separator" }),
      h("div", { className: "el-menu-group-label", "aria-hidden": true }, "Hidden lanes"),
      listed.map((name) => h("button", { key: name, type: "button", className: "el-menu-item", "aria-label": `Show ${name}`, onClick: (event) => {
        // Showing the last hidden lane removes this group; focus returns to the View button.
        if (hidden.length === 1) closeMenuOf(event.currentTarget);
        onShow([name]);
      } }, h(State, { state: { name, type: types.get(name) } }), h("span", { className: "el-menu-hint" }, "Show"))),
      collapsed ? h("button", { type: "button", className: "el-menu-item", "aria-expanded": false, onClick: () => setExpanded(true) },
        `Show ${hidden.length - HIDDEN_LANES_SHOWN} more`) : null,
      h("button", { type: "button", className: "el-menu-item el-menu-all", onClick: (event) => { closeMenuOf(event.currentTarget); onShow(hidden); } }, "Show all"));
  }

  /** Text with the search's matches marked (text nodes only; the matched text in a <mark>). */
  const marked = (text: string, term: string) => (term
    ? highlightParts(text, term).map((part, index) => (part.match ? h("mark", { key: index, className: "el-match" }, part.text) : part.text))
    : text);

  /** A search's “More from Linear”: Linear's results not already shown, and a quiet line while it runs or when it failed. */
  const moreStatusText = (more: SearchMore | null) => (more?.searching ? "Searching Linear…" : more?.failed ? "Couldn't reach Linear; showing saved issues" : "");

  function IssueList({ issues, onOpen, groupByState = false, hidden = [], highlight = "", more = null }: IssueListProps) {
    const groupId = React.useId();
    const extra = (issue: Issue) => [
      h("span", { key: "priority", className: "el-col-extra el-col-priority" }, issue.priorityLabel && issue.priorityLabel !== "No priority" ? issue.priorityLabel : "—"),
      !groupByState && h("span", { key: "assignee", className: "el-col-extra el-col-assignee" }, issue.assignee?.displayName ?? "Unassigned"),
      h("span", { key: "project", className: "el-col-extra el-col-project" }, issue.project?.name ?? "—"),
      h("span", { key: "updated", className: "el-col-extra el-col-updated" }, updatedLabel(issue.updatedAt)),
    ];
    function renderRows(items: Issue[], statusLabel?: string) {
      return h("ul", { style: styles.list }, items.map((issue) => h("li", { key: issue.id },
        h("button", { type: "button", className: "el-issue-row", "data-open-issue": issue.id, "aria-describedby": statusLabel,
          "data-arrived": arrivedRecently(issue.id) || undefined,
          onClick: (event) => onOpen(issue, event.currentTarget) },
          h("span", { className: "el-issue-id" }, marked(issue.identifier, highlight)),
          h("span", { className: "el-issue-title" }, marked(issue.title, highlight)),
          !groupByState && h(State, { state: issue.state }),
          ...extra(issue)))));
    }
    const moreStatus = moreStatusText(more);
    // A search's Linear-only results: one more group in this list, after the instant matches.
    const moreGroup = more && (more.issues.length || moreStatus)
      ? h("section", { className: "el-assignment-group el-more-from-linear", "aria-label": "More from Linear" },
          h("h3", { className: "el-group-head" }, h("span", null, "More from Linear"),
            more.issues.length ? h("span", { className: "el-group-count" }, more.issues.length) : null),
          moreStatus ? h("p", { role: "status", className: "el-search-status" }, moreStatus) : null,
          more.issues.length ? renderRows(more.issues) : null)
      : null;
    if (!groupByState) return h("div", { className: "el-issue-list", "data-columns": "flat" },
      h("div", { className: "el-list-head", "aria-hidden": true },
        h("span", null, "Issue"), h("span", null, "Title"), h("span", null, "Status"),
        h("span", { className: "el-col-extra" }, "Priority"), h("span", { className: "el-col-extra" }, "Assignee"),
        h("span", { className: "el-col-extra" }, "Project"), h("span", { className: "el-col-extra" }, "Updated")),
      renderRows(issues), moreGroup);
    const groups = new Map<string, Issue[]>();
    for (const issue of issues) {
      // The board's hidden lanes are hidden groups here too, so one choice holds in both views.
      if (hidden.includes(issue.state?.name)) continue;
      const key = JSON.stringify([issue.state?.name, issue.state?.type]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)?.push(issue); // set just above: ?. only tells TypeScript so
    }
    return h("div", { className: "el-assignment-groups el-issue-list", "data-columns": "grouped" }, [...groups].map(([key, items], index) => {
      const statusLabel = `${groupId}-${index}`;
      // Primary content stays open: each state is a plain section with a heading row, not a dropdown.
      return h("section", { key, className: "el-assignment-group", "aria-label": `${items[0].state?.name ?? "No status"} · ${items.length} ${items.length === 1 ? "issue" : "issues"}` },
        h("h3", { className: "el-group-head" },
          h(State, { state: items[0].state, id: statusLabel }),
          h("span", { className: "el-group-count" }, items.length)),
        renderRows(items, statusLabel));
    }));
  }

  /**
   * Board scroll model: the board fills the height left under the page header, and nothing scrolls
   * the page while it fits. The board scrolls sideways across lanes; each lane scrolls its own cards
   * (overscroll contained, lane header fixed above them). A pointer press is not captured until it
   * moves past the drag threshold, so wheel and trackpad scrolling over a card always reach the lane.
   */
  function IssueBoard({ issues, teams, moving, moveErrors, onMove, onOpen, caption = null,
    hidden = [], onHideLane = () => {}, highlight = "", more = null }: IssueBoardProps) {
    const board = useRef<HTMLDivElement>(null);
    const moveFocus = useRef<{ id: string; selector: string } | null>(null);
    const preview = useRef<HTMLDivElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const suppressClick = useRef(false);
    const [dragging, setDragging] = useState<Issue | null>(null);
    const [target, setTarget] = useState<DropTarget | null>(null);
    const teamStates = new Map(teams.map((team) => [team.id, team.states?.nodes ?? []]));
    const columns = boardColumns(teams.filter((team) => issues.some((issue) => issue.team?.id === team.id)));
    const groups = new Map(columns.map((column): [string, Issue[]] => [column.name, []]));
    for (const issue of issues) {
      if (!issue.state?.name) continue;
      if (!groups.has(issue.state.name)) {
        columns.push(issue.state);
        groups.set(issue.state.name, []);
      }
      groups.get(issue.state.name)?.push(issue); // set just above: ?. only tells TypeScript so
    }
    for (const cards of groups.values()) {
      cards.sort((a, b) => a.sortOrder - b.sortOrder || a.identifier.localeCompare(b.identifier));
    }
    // Hidden lanes are left out of the board and Jump to lane; their issues stay in Linear as they are.
    const lanes = columns.filter((column) => !hidden.includes(column.name));
    const hideFocus = useRef(false);
    React.useLayoutEffect(() => {
      if (!hideFocus.current) return;
      hideFocus.current = false;
      board.current?.parentElement?.querySelector<HTMLElement>(".el-view-menu > summary")?.focus();
    }, [hidden]);
    function hideLane(name: string) {
      hideFocus.current = true;
      onHideLane(name);
    }

    function move(issue: Issue, name: string, index: number) {
      const focused = document.activeElement;
      if (focused?.closest<HTMLElement>("[data-linear-card]")?.dataset.linearCard === issue.id) {
        moveFocus.current = { id: issue.id, selector: focused.closest("details") ? "summary" : ".el-card-title" };
      }
      const state = teamStates.get(issue.team?.id)?.find((item) => item.name === name);
      onMove(issue, state, name, groups.get(name) ?? [], index);
    }

    React.useLayoutEffect(() => {
      const pending = moveFocus.current;
      if (!pending) return;
      // Crossing lanes remounts the card. Restore keyboard focus after both the move and a rollback.
      const focused = document.activeElement;
      if (focused === document.body) {
        // The board is mounted while its layout effect runs: ?. only tells TypeScript so.
        const card = [...board.current?.querySelectorAll<HTMLElement>("[data-linear-card]") ?? []].find((node) => node.dataset.linearCard === pending.id);
        card?.querySelector<HTMLElement>(pending.selector)?.focus();
      } else if (focused?.closest<HTMLElement>("[data-linear-card]")?.dataset.linearCard !== pending.id) {
        moveFocus.current = null;
      }
      if (!moving[pending.id]) moveFocus.current = null;
    }, [issues, moving]);

    function jumpToLane(name: string) {
      // A lane's data-linear-state, read as an attribute (as dataset reads it) since children are typed as any Element.
      const lane = [...board.current?.children ?? []].find((node) => node.getAttribute("data-linear-state") === name);
      if (!lane) return;
      lane.querySelector("h3")?.focus({ preventScroll: true });
      lane.scrollIntoView?.({ block: "nearest", inline: "start" });
    }

    function hitTarget(event: { clientX: number; clientY: number }, id: string): DropTarget | null {
      const column = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-linear-state]");
      if (!column || !board.current?.contains(column)) return null;
      const cards = [...column.querySelectorAll<HTMLElement>("[data-linear-card]")].filter((node) => node.dataset.linearCard !== id);
      const before = cards.find((node) => {
        const box = node.getBoundingClientRect();
        return event.clientY < box.top + box.height / 2;
      });
      // The column matched [data-linear-state], so it has the attribute: ?? "" only tells TypeScript so.
      return { name: column.dataset.linearState ?? "", before: before?.dataset.linearCard ?? null };
    }

    function clearDrag() {
      const drag = gesture.current;
      if (drag?.frame != null) window.cancelAnimationFrame(drag.frame);
      gesture.current = null;
      setDragging(null);
      setTarget(null);
    }
    useEffect(() => {
      const escape = (event: KeyboardEvent) => {
        if (event.key === "Escape" && gesture.current) clearDrag();
      };
      window.addEventListener("keydown", escape);
      return () => {
        window.removeEventListener("keydown", escape);
        if (gesture.current?.frame != null) window.cancelAnimationFrame(gesture.current.frame);
      };
    }, []);

    function drawDrag() {
      const drag = gesture.current;
      if (!drag?.active || !board.current) return;
      const { clientX, clientY } = drag;
      if (preview.current) {
        preview.current.style.left = `${clientX + 12}px`;
        preview.current.style.top = `${clientY + 12}px`;
      }
      const rect = board.current.getBoundingClientRect();
      const speed = (point: number, start: number, end: number) => point < start + 36 ? -14 : point > end - 36 ? 14 : 0;
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        board.current.scrollLeft += speed(clientX, rect.left, rect.right);
        // Vertical scrolling belongs to the lane under the pointer.
        const lane = document.elementFromPoint(clientX, clientY)?.closest(".el-lane-cards");
        if (lane && board.current.contains(lane)) {
          const box = lane.getBoundingClientRect();
          lane.scrollTop += speed(clientY, box.top, box.bottom);
        }
      }
      const next = hitTarget(drag, drag.issue.id);
      setTarget((current) => current?.name === next?.name && current?.before === next?.before ? current : next);
      drag.frame = window.requestAnimationFrame?.(drawDrag);
    }

    function startPointer(event: ReactPointerEvent<HTMLElement>, issue: Issue) {
      // A pointer event on a card targets an element in it (the DOM types any event's target as EventTarget).
      const element = event.target as Element;
      if (event.button !== 0 || gesture.current || moving[issue.id] || element.closest(".el-card-actions")) return;
      suppressClick.current = false;
      // No capture yet: a press that does not move stays a click, and wheel scrolling is untouched. clientX and
      // clientY start at the press (movePointer sets them before anything reads them).
      gesture.current = { issue, pointerId: event.pointerId, x: event.clientX, y: event.clientY, element, clientX: event.clientX, clientY: event.clientY };
    }
    function movePointer(event: ReactPointerEvent<HTMLDivElement>) {
      const drag = gesture.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.clientX = event.clientX;
      drag.clientY = event.clientY;
      if (drag.active || Math.hypot(drag.clientX - drag.x, drag.clientY - drag.y) < 6) return;
      drag.active = true;
      // Past the threshold: capture so the drag keeps its pointer outside the card.
      try { drag.element?.setPointerCapture?.(drag.pointerId); } catch { /* the pointer is already gone */ }
      suppressClick.current = true;
      setDragging(drag.issue);
      drawDrag();
    }
    function endPointer(event: ReactPointerEvent<HTMLDivElement>) {
      const drag = gesture.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const destination = drag.active && hitTarget(event, drag.issue.id);
      clearDrag();
      if (!destination) return;
      const rest = (groups.get(destination.name) ?? []).filter((card) => card.id !== drag.issue.id);
      const index = destination.before ? rest.findIndex((card) => card.id === destination.before) : rest.length;
      if (index >= 0) move(drag.issue, destination.name, index);
    }

    return h(React.Fragment, null,
      // One quiet line above the lanes: the result caption, then Jump to lane at its end.
      h("div", { className: "el-board-nav" },
        caption,
        h(MenuButton, { className: "el-jump", label: "Jump to lane", button: "Jump to lane" },
          lanes.map((column) => h("button", { key: column.name, type: "button", className: "el-menu-item", value: column.name,
            "aria-label": `${column.name}, ${groups.get(column.name)?.length}`,
            onClick: (event) => { const menu = event.currentTarget.closest("details"); if (menu) menu.open = false; jumpToLane(column.name); } },
          h(State, { state: column }), h("span", { className: "el-menu-hint" }, groups.get(column.name)?.length))))),
      h("div", {
      ref: board, style: styles.board, "aria-label": "Linear kanban board",
      onPointerMove: movePointer, onPointerUp: endPointer,
      onPointerCancel: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onLostPointerCapture: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onClickCapture: (event) => {
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
      lanes.map((column) => {
        const cards = groups.get(column.name) ?? []; // every lane has its group: ?? [] only tells TypeScript so
        const isTarget = target?.name === column.name;
        return h("section", {
          key: column.name, "data-linear-state": column.name, className: "el-column", style: styles.column,
          "data-drop": isTarget || undefined, "aria-label": `${column.name} column`,
        },
          h("div", { className: "el-lane-head", title: column.name },
            h("h3", { style: { ...styles.columnTitle, margin: 0 }, tabIndex: -1 }, h(State, { state: column }), h("span", { className: "el-count" }, cards.length)),
            h("details", { className: "el-lane-actions", onKeyDown: closeMenuOnEscape },
              h("summary", { "aria-label": `${column.name} lane options`, title: "Lane options" }, moreGlyph()),
              h("div", { className: "el-move-menu" },
                h("button", { type: "button", onClick: () => hideLane(column.name) }, "Hide lane")))),
          h("div", { className: "el-lane-cards" },
          !cards.length && h("p", { className: "el-column-empty" }, "No issues"),
          cards.map((issue, index) => {
            const states = [...(teamStates.get(issue.team?.id) ?? [])].sort((a, b) => a.position - b.position);
            const busy = Boolean(moving[issue.id]);
            return h("article", {
              key: issue.id, className: "el-board-card", style: styles.card,
              "data-linear-card": issue.id, "data-arrived": arrivedRecently(issue.id) || undefined, "data-lifted": dragging?.id === issue.id || undefined,
              "data-insert": isTarget && target.before === issue.id || undefined,
              onPointerDown: (event) => startPointer(event, issue),
              onDragStart: (event) => event.preventDefault(),
              onKeyDown: (event) => {
                if (busy || !event.altKey || !event.shiftKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                event.preventDefault();
                move(issue, column.name, event.key === "ArrowUp" ? 0 : cards.length - 1);
              },
            },
              h("button", { type: "button", style: styles.cardButton, className: "el-card-title", "data-open-issue": issue.id,
                onClick: (event) => onOpen(issue, event.currentTarget) },
                h("span", { className: "el-issue-id" }, marked(issue.identifier, highlight)),
                h("span", { style: styles.cardTitle }, marked(issue.title, highlight))),
              h("div", { className: "el-card-meta" },
                issue.priorityLabel && h("span", null, issue.priorityLabel),
                issue.project?.name && h("span", null, issue.project.name)),
              h<DetailsHTMLAttributes<HTMLDetailsElement>, HTMLDetailsElement>("details", { className: "el-card-actions", onKeyDown(event) {
                if (event.key !== "Escape" || !event.currentTarget.open) return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              } },
                h("summary", { "aria-label": `Move ${issue.identifier}`, title: "Move issue" },
                  h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": true },
                    [3, 8, 13].map((x) => h("circle", { key: x, cx: x, cy: 8, r: 1.1 })))),
                h("div", { className: "el-move-menu" },
                  h("button", { type: "button", disabled: busy || index === 0, onClick: () => move(issue, column.name, index - 1) }, "Move up"),
                  h("button", { type: "button", disabled: busy || index === cards.length - 1, onClick: () => move(issue, column.name, index + 1) }, "Move down"),
                  h("label", { style: styles.meta }, "Workflow state", h<SelectHTMLAttributes<HTMLSelectElement>, HTMLSelectElement>("select", { "aria-label": `Move ${issue.identifier} to workflow state`, value: issue.state.id,
                    disabled: busy || !states.length, style: boardSelectStyle,
                    onChange: (event) => {
                      const state = states.find((item) => item.id === event.target.value);
                      if (state) move(issue, state.name, 0);
                    } }, states.map((state) => h("option", { key: state.id, value: state.id }, state.name)))))),
              busy && h("span", { role: "status", style: styles.meta }, "Saving to Linear…"),
              moveErrors[issue.id] && h("span", { role: "alert", style: styles.meta }, moveErrors[issue.id]));
          }),
          h("div", { className: "el-board-end", "data-insert": isTarget && !target.before || undefined })));
      }),
      // A search's Linear-only results: one more lane at the board's end (open only; move them once in their own view).
      more && (more.issues.length || moreStatusText(more)) ? h("section", { key: "more-from-linear", className: "el-column el-more-from-linear",
        style: styles.column, "aria-label": "More from Linear" },
        h("div", { className: "el-lane-head" },
          h("h3", { style: { ...styles.columnTitle, margin: 0 }, tabIndex: -1 }, "More from Linear",
            more.issues.length ? h("span", { className: "el-count" }, more.issues.length) : null)),
        h("div", { className: "el-lane-cards" },
          moreStatusText(more) ? h("p", { role: "status", className: "el-search-status" }, moreStatusText(more)) : null,
          more.issues.map((issue) => h("article", { key: issue.id, className: "el-board-card", style: styles.card, "data-linear-card": issue.id },
            h("button", { type: "button", style: styles.cardButton, className: "el-card-title", "data-open-issue": issue.id,
              onClick: (event) => onOpen(issue, event.currentTarget) },
              h("span", { className: "el-issue-id" }, marked(issue.identifier, highlight)),
              h("span", { style: styles.cardTitle }, marked(issue.title, highlight))),
            h("div", { className: "el-card-meta" }, h(State, { state: issue.state }),
              issue.project?.name && h("span", null, issue.project.name)))))) : null,
      dragging && h("div", { ref: preview, className: "el-drag-preview", "aria-hidden": true },
        `${dragging.identifier} · ${dragging.title}`)));
  }

  // "" when none is stored: its one caller replaces any empty value at once, as it replaced null.
  function readLastSeen(): string {
    try { return localStorage.getItem(LAST_SEEN_STORAGE) ?? ""; } catch { return ""; }
  }
  function writeLastSeen(value: string) {
    try { localStorage.setItem(LAST_SEEN_STORAGE, value); } catch { /* The summary works for this visit without storage. */ }
  }
  function readCaughtUpStates() {
    try {
      const value = JSON.parse(localStorage.getItem(CAUGHT_UP_STATES_STORAGE) ?? "null");
      return isCaughtUpStates(value) ? value : null;
    } catch { return null; }
  }
  function writeCaughtUpStates(value: CaughtUpStates) {
    try { localStorage.setItem(CAUGHT_UP_STATES_STORAGE, JSON.stringify(value)); } catch { /* Changes then read "updated". */ }
  }

  // ---- "For you": the viewer's assigned issues that changed since they last caught up ----
  // One store for Buzz's sidebar card and the in-page fallback. The Linear page feeds it the assigned
  // issues it loads; the card loads them itself when the page is not open (every 5 minutes while shown).
  // `baseline` is every assigned issue's status when the person caught up (caughtUpStates), so a row
  // can say whether its issue is new, moved or otherwise updated.
  const forYou: ForYouStore = { issues: null, lastSeen: readLastSeen(), baseline: readCaughtUpStates(), error: "", version: 0 };
  // The first visit records a baseline; changes show from the next visit on. Its statuses are the
  // first issues loaded.
  let forYouFirstVisit = false;
  if (!forYou.lastSeen) { forYou.lastSeen = new Date().toISOString(); writeLastSeen(forYou.lastSeen); forYouFirstVisit = true; }
  const forYouListeners = new Set<() => void>();
  const subscribeForYou = (listener: () => void) => { forYouListeners.add(listener); return () => forYouListeners.delete(listener); };
  const forYouVersion = () => forYou.version;
  const setForYou = (patch: Partial<ForYouStore>) => {
    Object.assign(forYou, patch);
    if (forYouFirstVisit && patch.issues) {
      forYouFirstVisit = false;
      forYou.baseline = caughtUpStates(patch.issues, forYou.lastSeen);
      writeCaughtUpStates(forYou.baseline);
    }
    forYou.version += 1;
    for (const listener of [...forYouListeners]) { try { listener(); } catch { /* one listener must not stop the rest */ } }
  };
  const forYouChanged = () => changedSince(forYou.issues ?? [], forYou.lastSeen);
  let forYouLoading: Promise<void> | null = null;
  function loadForYou() {
    if (!currentKey || forYouLoading) return forYouLoading;
    forYouLoading = linearQuery(queryHost, currentKey, QUERIES.assigned, { filter: { state: { type: { nin: ["completed", "canceled"] } } }, after: null })
      .then((data) => setForYou({ issues: data.viewer.assignedIssues.nodes ?? [], error: "" }))
      .catch((error: unknown) => setForYou({ error: error instanceof Error ? error.message : String(error) }))
      .finally(() => { forYouLoading = null; });
    return forYouLoading;
  }
  function caughtUp() {
    const now = new Date().toISOString();
    writeLastSeen(now);
    // Without loaded issues there is nothing to compare against: changes then read "updated".
    const baseline = forYou.issues ? caughtUpStates(forYou.issues, now) : null;
    if (baseline) writeCaughtUpStates(baseline);
    forYouFirstVisit = false;
    setForYou({ lastSeen: now, baseline });
  }
  /** The changed issues, newest first, each with what changed (forYouChange). */
  const forYouChanges = () => forYouChanged().map((issue) => ({ issue, change: forYouChange(issue, forYou.baseline, forYou.lastSeen) }));
  const forYouAgo = (issue: { updatedAt: string }) => { const age = forYouAge(issue.updatedAt); return age === "now" ? "just now" : `${age} ago`; };
  /** The full story of a row, for its tooltip: "GRO-1449 Confirm … / Moved Backlog → In Progress · 58m ago". */
  const forYouTooltip = (issue: Issue, change: ForYouChange) => `${issue.identifier} ${issue.title}\n${forYouChangeText(issue, change)} · ${forYouAgo(issue)}`;
  /** Opens the issue in the side panel beside the Linear page (see LinearPage). */
  const forYouDestination = (issue: Issue): PluginTarget => ({ version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID, params: { issue: issue.identifier, in: "panel" } });
  /** The Linear page itself: the key form, and every assigned issue. */
  const linearPageDestination: PluginTarget = { version: 1, kind: "plugin", pluginId: PLUGIN_ID, pageId: PAGE_ID };

  // Buzz's own panel workspace and split for a plugin page (ctx.panels.ui, upstream
  // src/features/panels/service.ts and usePanelSplit.tsx). ctx.panels.requestOpen opens a panel only
  // beside a conversation page, so a plugin page hosts the workspace itself. Older hosts: full-page detail.
  const panelUi = (() => { try { return ctx.panels?.ui; } catch { return undefined; } })();
  const canPanel = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function";

  // ---- The "Linear · For you" sidebar card ----
  // Buzz (upstream src/features/channel-navigation/SidebarCard.tsx) draws the frame: title, icon,
  // collapse and header actions, and hands the body its own sidebar Row ({ label, icon?, trailing?,
  // destination }). A Row's label is one ellipsised line and its trailing text wraps once the card is
  // narrow (Channels.module.css .contributionMetadata), so a row keeps its trailing text to the age,
  // shows the status as its icon and leaves the title the rest of the line; the identifier and what
  // changed are in its tooltip and the summary line.

  /** Text colour of a workflow state's glyph, by Linear state type, from Buzz's own tokens. */
  const STATE_TONE: Record<string, string> = {
    triage: "var(--orange-11, var(--text-metadata))",
    started: "var(--amber-11, #efc078)",
    completed: "var(--accent-11, var(--text-metadata))",
    canceled: "var(--neutral-10, var(--text-metadata))",
  };
  /** A Row's leading icon slot, the size of Buzz's own sidebar icons (.sidebarIcon, 1.125rem). */
  const rowIconSlot = (children: ReactNode, props: HTMLAttributes<HTMLSpanElement> = {}) => h("span", {
    ...props,
    style: { display: "inline-grid", placeItems: "center", width: "1.125rem", height: "1.125rem", flex: "0 0 1.125rem", ...props.style },
  }, children);
  /** The issue's status as Linear draws it, named for assistive technology. */
  const forYouStateIcon = (issue: Issue) => rowIconSlot(
    stateGlyph(issue.state?.type, { width: "0.875rem", height: "0.875rem" }),
    { role: "img", "aria-label": issue.state?.name || "No status", style: { color: STATE_TONE[issue.state?.type] ?? "var(--icon-subtle, var(--text-metadata))" } },
  );
  /**
   * Quiet card text, set like Buzz's own card notices (.contributionFeedback: body-sm) in the metadata
   * colour, and inset to start where a Row's icon starts (SidebarFrame.module.css row padding).
   */
  const quietStyle: CSSProperties = {
    margin: 0,
    padding: "var(--space-1, 4px) var(--sidebar-row-inset, var(--space-3, 12px)) var(--space-1, 4px) calc(var(--space-2, 8px) + var(--space-half, 2px) - var(--channel-row-fill-start, 0px))",
    marginInlineStart: "var(--channel-row-fill-start, 0px)",
    color: "var(--text-metadata)",
    fontSize: "var(--text-body-sm, 0.8125rem)",
    lineHeight: "var(--text-body-sm--line-height, 1.25rem)",
    letterSpacing: "var(--text-body-sm--letter-spacing, normal)",
  };
  /** The summary above the rows is metadata, set in Buzz's caption size so it stays one quiet line. */
  const summaryStyle: CSSProperties = {
    ...quietStyle,
    fontSize: "var(--text-caption, 0.75rem)",
    lineHeight: "var(--text-caption--line-height, 1rem)",
    letterSpacing: "var(--text-caption--letter-spacing, normal)",
  };
  /** Linear's mark, 1em: the card's title icon and the icon of a row that opens the Linear page. */
  const linearMark = () => h("svg", { viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
    h("circle", { cx: 12, cy: 12, r: 9 }), h("path", { d: "m6 15 9-9M8 18 10-10M5 11l6-6" }));

  /** The body of the "Linear · For you" card in Buzz's sidebar; Buzz draws the title, collapse and Mark all as seen. */
  function ForYouCard({ Row }: SidebarCardBodyProps) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const key = useKey();
    useEffect(() => {
      if (!key) return undefined;
      if (forYou.issues === null) void loadForYou();
      const timer = setInterval(() => void loadForYou(), FOR_YOU_REFRESH_MS);
      return () => clearInterval(timer);
    }, [key]);
    const quiet = (text: string, role?: string) => h("p", { role, style: quietStyle }, text);
    // A row that opens the Linear page: its mark when it is the card's action, an empty icon slot when
    // it continues the issue rows, so its label lines up with their titles.
    const openLinear = (label: string, icon: ReactNode = linearMark()) =>
      h(Row, { key: "open-linear", label, icon: rowIconSlot(icon, { "aria-hidden": "true" }), destination: linearPageDestination });
    if (!key) {
      return h(React.Fragment, null,
        quiet("Connect Linear to see what changes on your issues."),
        openLinear("Add your Linear key"));
    }
    if (forYou.issues === null) {
      if (!forYou.error) return quiet("Loading your issues…", "status");
      return h(React.Fragment, null, quiet(forYou.error, "alert"), openLinear("Open Linear"));
    }
    const changes = forYouChanges();
    if (!changes.length) return quiet("You’re all caught up.", "status");
    const shown = changes.slice(0, FOR_YOU_LIMIT);
    const hidden = changes.length - shown.length;
    return h(React.Fragment, null,
      h("p", { style: summaryStyle, title: `Since you last caught up, ${forYouAgo({ updatedAt: forYou.lastSeen })}` },
        forYouSummary(changes.map(({ change }) => change))),
      shown.map(({ issue, change }) => h("div", { key: issue.id, title: forYouTooltip(issue, change) },
        h(Row, { label: issue.title || issue.identifier, icon: forYouStateIcon(issue), trailing: forYouAge(issue.updatedAt), destination: forYouDestination(issue) }))),
      hidden > 0 && openLinear(`${hidden} more in Linear`, null));
  }

  // "Linear · For you" in Buzz's sidebar (optional sidebarSections service). registerCard gives the body
  // Buzz's own Row; older hosts get the rows shorthand. Buzz draws the title, icon, collapse and the
  // Mark all as seen header action. Without the service, sidebarCards stays false and the Linear page
  // shows the fallback section on top of the list.
  let sidebarCards = false;
  const checkIcon = () => h("svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
    h("path", { d: "M3 8.5l3 3 7-7" }));
  /**
   * The card's title icon, marked up like Buzz's own section icons (SidebarGroupIcon: a 1rem
   * span[data-sidebar-group-icon]): Buzz's header rule for that attribute gives it the same slot and
   * gap before the title as every other card. A bare image has neither.
   */
  const forYouHeaderIcon = () => h("span", {
    "data-sidebar-group-icon": "", "aria-hidden": "true",
    style: { position: "relative", display: "inline-grid", height: "1rem", flex: "0 0 auto", placeItems: "center", lineHeight: 1 },
  }, linearMark());
  function registerForYouCard() {
    let sections: unknown;
    try { sections = ctx.reflect?.get?.("sidebarSections"); } catch { sections = undefined; }
    const title = "Linear · For you";
    const icon = forYouHeaderIcon();
    const actions = [{ id: "got-it", label: "Mark all as seen", icon: checkIcon(), onSelect: caughtUp }];
    try {
      if (hasRegisterCard(sections)) {
        sections.registerCard({ id: "linear-for-you", title, icon, actions, component: ForYouCard });
        sidebarCards = true;
      } else if (hasRegister<ForYouRow>(sections)) {
        let rows: ForYouRow[] = [];
        let rowsVersion = -1;
        sections.register({
          version: 1, id: "linear-for-you", title, icon, actions,
          rows: {
            snapshot() {
              if (rowsVersion !== forYou.version) {
                rowsVersion = forYou.version;
                const changes = forYouChanges();
                rows = changes.slice(0, FOR_YOU_LIMIT).map(({ issue }) => ({
                  id: issue.id, label: issue.title || issue.identifier, icon: forYouStateIcon(issue), status: forYouAge(issue.updatedAt), issue,
                }));
                if (changes.length > FOR_YOU_LIMIT) rows.push({ id: "more", label: `${changes.length - FOR_YOU_LIMIT} more in Linear`, icon: rowIconSlot(null, { "aria-hidden": "true" }) });
              }
              return rows;
            },
            subscribe(listener: () => void) {
              if (forYou.issues === null) void loadForYou();
              const timer = setInterval(() => void loadForYou(), FOR_YOU_REFRESH_MS);
              const off = subscribeForYou(listener);
              return () => { clearInterval(timer); off(); };
            },
          },
          select: (row: ForYouRow) => (row.issue ? forYouDestination(row.issue) : linearPageDestination),
        });
        sidebarCards = true;
      }
    } catch (error) {
      console.warn("[enrichlayer.linear] Buzz refused the For you sidebar card; showing it on the Linear page instead.", error);
    }
  }

  /**
   * Fallback for hosts without sidebar cards: one simple section on top of the list, with every changed
   * issue and Mark all as seen, or one quiet line when nothing changed.
   */
  function SinceLastLooked({ onOpen }: { onOpen: (issue: Issue, element: HTMLElement) => void }) {
    React.useSyncExternalStore(subscribeForYou, forYouVersion, forYouVersion);
    const changes = forYouChanges();
    if (!changes.length) return h("p", { className: "el-since el-since-quiet", style: styles.meta }, "You’re all caught up.");
    return h("section", { className: "el-since", "aria-label": "Since you last caught up" },
      h("div", { className: "el-since-head" },
        h("h2", null, "Since you last caught up", " ", h("span", { className: "el-count" }, changes.length)),
        h("span", { style: styles.meta }, `${formatSpan(Date.now() - Date.parse(forYou.lastSeen))} ago · ${forYouSummary(changes.map(({ change }) => change))}`),
        h("button", { type: "button", style: styles.button, onClick: caughtUp }, "Mark all as seen")),
      h("ul", null, changes.map(({ issue, change }) => h("li", { key: issue.id },
        h("span", { className: "el-issue-id" }, issue.identifier),
        h("span", { className: "el-since-title" }, issue.title, h("span", { style: styles.subtle }, ` · ${forYouChangeText(issue, change)} · ${forYouAgo(issue)}`)),
        h("button", { type: "button", style: styles.button, "aria-label": `Open ${issue.identifier}`, onClick: (event) => onOpen(issue, event.currentTarget) }, "Open")))));
  }

  // Ask agent: a chat with the person's own local agent in a Linear thread of their DM, as a tab beside issue tabs.
  // Every Buzz API here is feature-detected; without the embedded thread the button opens the DM instead.
  const conversationUi = (() => { try { return ctx.conversation?.ui; } catch { return undefined; } })();
  const agentThreadUi = (() => { try { return conversationUi?.Thread; } catch { return undefined; } })();
  const canAgentChat = typeof ctx.agents?.snapshot === "function";
  const canAgentPanel = canPanel && typeof agentThreadUi === "function" && typeof ctx.conversation?.publish === "function";
  const subscribeAgents = (listener: () => void) => {
    try { return ctx.agents?.subscribe?.(listener) ?? (() => {}); } catch { return () => {}; }
  };
  const agentsSnapshot = () => { try { return ctx.agents?.snapshot?.() ?? null; } catch { return null; } };
  const navigationScope = (scope: string) => {
    const at = scope.lastIndexOf(":");
    return { communityOrigin: scope.slice(0, at), viewer: scope.slice(at + 1) };
  };
  const subscribeNothing = () => () => {};
  const noAgents = () => null;

  function AgentAvatar({ agent }: { agent: LocalAgent | null }) {
    const [failed, setFailed] = useState(false);
    const picture = typeof agent?.picture === "string" && /^(?:https:|data:image\/)/.test(agent.picture) && !failed ? agent.picture : "";
    return h("span", { className: "el-agent-avatar", "aria-hidden": true },
      picture ? h("img", { src: picture, alt: "", onError: () => setFailed(true) }) : (agent?.name ?? "A").trim().charAt(0).toUpperCase() || "A");
  }

  /** Catches a failing embedded Buzz thread so the Linear page keeps working; offers the DM instead. */
  class AgentThreadBoundary extends React.Component<{ openDm: () => void; children?: ReactNode }, { failed: boolean }> {
    constructor(props: { openDm: () => void; children?: ReactNode }) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() {}
    render() {
      if (!this.state.failed) return this.props.children;
      return h("p", { className: "el-agent-empty", role: "status" }, "Buzz could not show this thread here. ",
        h("button", { type: "button", className: "el-agent-link", onClick: this.props.openDm }, "Open in DM"));
    }
  }

  function AgentPanel({ agents, agent, choose, connection, view, shared, setShared, thread, saveThread }: AgentPanelProps) {
    const session = connection?.status === "ready" ? connection.session : null;
    // A ready relay has its scope: ?? "" only tells TypeScript so.
    const scope = connection?.status === "ready" ? connection.scope ?? "" : "";
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [navigationError, setNavigationError] = useState("");
    const pending = useRef<AbortController | null>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    useEffect(() => () => pending.current?.abort(), []);
    useEffect(() => { setError(""); setDraft(""); }, [agent?.pubkey]);
    async function openDm() {
      if (!thread || !scope) return;
      setNavigationError("");
      const result = await ctx.navigation?.open?.({ version: 1, kind: "conversation", scope: navigationScope(scope), channelId: thread.channelId,
        messageId: thread.rootId, threadRootId: thread.rootId });
      if (!result || result.status !== "opened") setNavigationError(result?.reason ?? "Buzz could not open the DM.");
    }
    async function send(event: { preventDefault(): void }) {
      event.preventDefault();
      const text = draft.trim();
      if (!text || sending || !agent || !session) return;
      const controller = new AbortController();
      pending.current = controller;
      setSending(true);
      setError("");
      try {
        // Only a send creates a DM (Buzz's rule): the first message opens it, then starts the Linear thread.
        // Wait for Buzz's channel list, so an existing DM is found and never opened twice.
        const channelList = await readyChannelList(session.channels);
        if (controller.signal.aborted) return;
        const existing = directMessageWith(channelList.channels, agent.pubkey);
        if (!existing && typeof session.directMessages?.open !== "function") throw new Error(`this Buzz cannot start a DM from here; message ${agent.name} once in Buzz first`);
        const channelId = existing ? existing.id : await session.directMessages.open([agent.pubkey], controller.signal);
        if (controller.signal.aborted) return;
        const rootId = await ctx.conversation.publish(session, { channelId, text, recipients: [agent.pubkey], references: [], attachments: [], picks: {} });
        if (controller.signal.aborted) return;
        saveThread(agent.pubkey, { channelId, rootId });
        setDraft("");
      } catch (failure) {
        if (!controller.signal.aborted) setError(`Could not send: ${String(fieldOf(failure, "message") ?? failure).replace(/\.?$/, ".")}`);
      } finally {
        if (pending.current === controller) { pending.current = null; setSending(false); }
      }
    }
    const header = h("div", { className: "el-agent-head" },
      h("span", { className: "el-agent-where" }, "Linear · thread in your DM"),
      thread ? h("button", { type: "button", className: "el-agent-link", onClick: openDm }, "Open in DM") : null,
      agents.length > 1 ? h("label", { className: "el-agent-picker" }, h("span", { className: "el-visually-hidden" }, "Agent"),
        h<SelectHTMLAttributes<HTMLSelectElement>, HTMLSelectElement>("select", { value: agent?.pubkey ?? "", onChange: (event) => choose(event.target.value) },
          agents.map((item) => h("option", { key: item.pubkey, value: item.pubkey }, item.name || "Agent")))) : null);
    const label = viewLabel(view);
    const contextChip = label
      ? shared
        ? h("span", { className: "el-agent-chip", "data-context": "" }, h("span", null, label),
            h("button", { type: "button", "aria-label": "Stop sharing what you are viewing", title: "Stop sharing", onClick: () => setShared(false) }, "×"))
        : h("button", { type: "button", className: "el-agent-chip", "data-context-off": "", onClick: () => setShared(true) }, "Share what you are viewing")
      : null;
    let body: ReactElement;
    // agent is the chosen agent or the first, so it is there whenever agents are: the second test only tells TypeScript so.
    if (!agents.length || !agent) {
      body = h("div", { className: "el-agent-empty", role: "status" },
        h("strong", null, "No agent is running in this Buzz"),
        h("p", null, "Linear’s tools reach only agents that run here. Start one of your agents in Buzz, then ask it about Linear from this tab."));
    } else if (!session) {
      body = h("p", { className: "el-agent-empty", role: "status" }, "Connecting to Buzz…");
    } else if (thread && agentThreadUi) { // this tab exists only where Buzz has its Thread (canAgentPanel)
      body = h(React.Fragment, null,
        h("div", { className: "el-agent-context" }, contextChip),
        h("div", { className: "el-agent-thread" },
          h(AgentThreadBoundary, { key: `${thread.channelId} ${thread.rootId}`, openDm },
            h(agentThreadUi, { session, scope, channelId: thread.channelId, channelName: agent.name, messageId: thread.rootId }))));
    } else {
      const suggestions: [string, string][] = [["Create an issue", "Create an issue: "], ["Move an issue", "Move an issue to "], ["What’s blocked?", "What’s blocked?"]];
      body = h(React.Fragment, null,
        h("div", { className: "el-agent-empty el-agent-start" },
          h(AgentAvatar, { agent }),
          h("strong", null, `Ask ${agent.name || "your agent"} about Linear`),
          h("p", null, "Your first message starts a Linear thread in your DM. Changes to Linear always ask you to Allow them first.")),
        h("form", { className: "el-agent-composer", onSubmit: send },
          h("div", { className: "el-agent-context" }, contextChip,
            suggestions.map(([name, text]) => h("button", { key: name, type: "button", className: "el-agent-chip", "data-suggestion": "",
              onClick: () => { setDraft(text); field.current?.focus(); } }, name))),
          h<TextareaHTMLAttributes<HTMLTextAreaElement>, HTMLTextAreaElement>("textarea", { ref: field, rows: 2, value: draft, "aria-label": `Message ${agent.name || "agent"}`,
            placeholder: `Ask ${agent.name || "your agent"} about Linear…`, disabled: sending,
            onChange: (event) => setDraft(event.target.value),
            // React's keyboard event has no isComposing (the native event has), so this reads undefined, as it always has.
            onKeyDown: (event) => { if (event.key === "Enter" && !event.shiftKey && !fieldOf(event, "isComposing")) send(event); } }),
          h("div", { className: "el-agent-actions" },
            error ? h("span", { role: "alert" }, error) : null,
            h("button", { type: "submit", disabled: sending || !draft.trim() }, sending ? "Sending…" : "Send"))));
    }
    return h("section", { className: "el-agent-panel", "aria-label": `Ask ${agent?.name ?? "agent"}` },
      header, navigationError ? h("p", { role: "alert", className: "el-agent-error" }, navigationError) : null, body);
  }

  function LinearPage({ navigation }: LinearPageProps = {}) {
    const relayConnection = React.useSyncExternalStore(
      ctx.relay?.subscribe ?? (() => () => {}), ctx.relay?.snapshot ?? (() => null), ctx.relay?.snapshot ?? (() => null),
    );
    const route = linearIssueRoute(navigation?.target?.route?.params);
    // A direct link opens the full-page detail; the For you card asks for the side panel instead.
    const routePanel = Boolean(route?.panel && canPanel);
    const routeIssue = route && !routePanel ? route.issue : null;
    const key = useKey();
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
    // Ask agent: the chosen local agent, its Linear thread, and whether the page shares what it shows.
    // The Ask agent button shows wherever this Buzz has agents and one runs here; the person's first click turns
    // Ask agent on (and with it the agent's new Linear tools). Until then there is no panel and no channel subscription.
    const betaPerson = agentBetaPerson(relayConnection);
    const [agentBetaRevision, setAgentBetaRevision] = useState(0);
    const agentBeta = React.useMemo(() => canAgentChat && readAgentBeta(globalThis.localStorage, betaPerson), [betaPerson, agentBetaRevision]);
    const agentsState = React.useSyncExternalStore(canAgentChat ? subscribeAgents : subscribeNothing, canAgentChat ? agentsSnapshot : noAgents,
      canAgentChat ? agentsSnapshot : noAgents);
    const viewer = relayConnection?.status === "ready" ? relayConnection.session?.viewer : undefined;
    const agentScope = relayConnection?.status === "ready" ? relayConnection.scope ?? "" : ""; // see AgentPanel's scope
    const agents = React.useMemo(() => localAgents(agentsState, viewer), [agentsState, viewer]);
    const [agentPrefs, setAgentPrefs] = useState(() => readAgentPrefs(globalThis.localStorage));
    const updateAgentPrefs = (change: (prefs: AgentPrefs) => AgentPrefs) => setAgentPrefs((current) => {
      const next = change(current);
      writeAgentPrefs(globalThis.localStorage, next);
      return next;
    });
    const agent = agents.find((item) => item.pubkey === agentPrefs.choice[agentScope]) ?? agents[0] ?? null;
    const storedThread = agent ? agentPrefs.threads[`${agentScope} ${agent.pubkey}`] ?? null : null;
    const [agentOpen, setAgentOpen] = useState(false);
    const agentOpenRef = useRef(agentOpen);
    agentOpenRef.current = agentOpen;
    const showAgent = canAgentPanel && agentBeta && agentOpen;
    // Only while the agent tab is open: watch whether the stored thread's DM still exists. The methods are called on
    // the channels object (never detached) and the snapshot is a plain string, so it is stable between renders.
    const watchedChannels = showAgent && relayConnection?.status === "ready" ? relayConnection.session?.channels ?? null : null;
    const storedChannelId = storedThread?.channelId ?? "";
    const subscribeThreadChannel = React.useCallback((listener: () => void) => {
      try { return watchedChannels?.subscribeList?.(listener) ?? (() => {}); } catch { return () => {}; }
    }, [watchedChannels]);
    const threadChannelSnapshot = React.useCallback(() => {
      if (!watchedChannels || !storedChannelId) return "unknown";
      let list: ChannelList | undefined;
      try { list = watchedChannels.list?.(); } catch { return "unknown"; }
      if (!Array.isArray(list?.channels) || (list.status && list.status !== "ready")) return "unknown";
      return list.channels.some((channel) => channel.id === storedChannelId && !channel.archived) ? "open" : "gone";
    }, [watchedChannels, storedChannelId]);
    const threadChannel = React.useSyncExternalStore(subscribeThreadChannel, threadChannelSnapshot, threadChannelSnapshot);
    // A thread whose DM is gone (archived or left) starts over; while the list is unknown the stored thread stands.
    const agentThread = storedThread && threadChannel !== "gone" ? storedThread : null;
    const [shareView, setShareView] = useState(true);
    const [agentNote, setAgentNote] = useState("");
    function setAgentBeta(on: boolean) {
      writeAgentBeta(globalThis.localStorage, betaPerson, on);
      setAgentBetaRevision((revision) => revision + 1);
      if (!on) {
        setAgentOpen(false);
        setAgentNote("");
        setTab((selected) => (selected === AGENT_TAB ? tabs.at(-1) ?? null : selected));
      }
    }
    async function toggleAgent() {
      setAgentNote("");
      if (!agentBeta) setAgentBeta(true);
      if (canAgentPanel) {
        if (agentOpen) {
          setAgentOpen(false);
          setTab((selected) => (selected === AGENT_TAB ? tabs.at(-1) ?? null : selected));
        } else {
          setAgentOpen(true);
          setTab(AGENT_TAB);
        }
        return;
      }
      // Older Buzz without the embedded thread: open the DM itself, never a broken panel.
      if (!agent) return setAgentNote("No agent is running in this Buzz.");
      const session = relayConnection?.status === "ready" ? relayConnection.session : null;
      let channels: ChannelList["channels"] | null;
      try {
        channels = session?.channels ? (await readyChannelList(session.channels)).channels : null;
      } catch (failure) {
        return setAgentNote(String(fieldOf(failure, "message") ?? failure));
      }
      const storedOpen = storedThread && channels?.some((channel) => channel.id === storedThread.channelId && !channel.archived);
      const dm: { channelId: string; rootId?: string } | null = storedOpen ? storedThread : (() => {
        const found = directMessageWith(channels, agent.pubkey);
        return found ? { channelId: found.id } : null;
      })();
      if (!dm || !agentScope) return setAgentNote(`Message ${agent.name} once in Buzz, then Ask agent opens that DM.`);
      const result = await ctx.navigation?.open?.({ version: 1, kind: "conversation", scope: navigationScope(agentScope), channelId: dm.channelId,
        ...(dm.rootId ? { messageId: dm.rootId, threadRootId: dm.rootId } : {}) });
      if (!result || result.status !== "opened") setAgentNote(result?.reason ?? "Buzz could not open the DM.");
    }
    const agentButton = canAgentChat && (agents.length || showAgent)
      ? h("span", { className: "el-agent-toggle" },
          h("button", { type: "button", className: "el-agent-button", "aria-pressed": canAgentPanel ? agentOpen : undefined,
            "aria-label": agent ? `Ask ${agent.name}` : "Ask agent", title: agent ? `Ask ${agent.name} about Linear` : "Ask agent", onClick: toggleAgent },
          h(AgentAvatar, { agent }), h("span", { className: "el-agent-label" }, "Ask agent")),
          agentNote ? h("span", { role: "status", className: "el-agent-note" }, agentNote) : null)
      : null;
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
      key,
      QUERIES[browseRead.query],
      baseVariables,
      true,
      relayConnection?.status === "ready" ? relayConnection.scope : "",
    );
    // The teams feed the board's lanes and the board switch, so they load in both views.
    const [workflowState, retryWorkflow] = useLinear(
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
        morePagesCache.delete(pagingScope);
        setPaging({ scope: pagingScope, nodes: [], status: "done", capped: false, error: "" });
        return undefined;
      }
      let cancelled = false;
      const room = BROWSE_ISSUE_LIMIT - currentIssues.length;
      const shown = pagingRef.current.scope === pagingScope ? pagingRef.current.nodes : morePagesCache.get(pagingScope) ?? [];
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
            const data: BrowseData = await linearQuery<BrowseData>(queryHost, key, QUERIES[browseRead.query], { ...baseVariables, after: cursor });
            if (cancelled) return;
            const page: Connection<Issue> = browseConnection(browseRead.query, data);
            nodes.push(...page.nodes);
            cursor = page.pageInfo?.hasNextPage ? page.pageInfo.endCursor ?? null : null;
            if (cursor && nodes.length < room) publish(nodes.slice(0, room), { status });
          }
          const loaded = nodes.slice(0, Math.max(room, 0));
          rememberMorePages(pagingScope, loaded);
          setPaging({ scope: pagingScope, nodes: loaded, status: "done", capped: Boolean(cursor) || nodes.length > room, error: "" });
        } catch (error) {
          // Every error here is an Error (linearQuery's or the code's), so this is its message, as before.
          if (!cancelled) publish(nodes.slice(0, room), { status: "error", error: error instanceof Error ? error.message : String(error) });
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

    async function moveIssue(issue: Issue, targetState: WorkflowState | undefined, targetName: string, cards: Issue[], index: number) {
      if (!targetState) {
        setMoveErrors((current) => ({
          ...current,
          [issue.id]: `${issue.team?.name ?? "This team"} has no “${targetName}” workflow state.`,
        }));
        return;
      }
      if (operations.current.get(issue.id)?.pending) return;
      let placement: Placement | null;
      try {
        placement = boardPlacement(cards, issue, index, issue.state?.id === targetState.id);
      } catch (error) {
        // boardPlacement throws Errors only, so this is its message, as before.
        const message = error instanceof Error ? error.message : String(error);
        setMoveErrors((current) => ({ ...current, [issue.id]: message }));
        return;
      }
      if (!placement) return;
      // Keep completed generations so a delayed read cannot restore a neighbor moved since it started.
      const neighbors = new Map([placement.previous, placement.next].filter(Boolean)
        .map((id): [string | undefined, MoveOperation | undefined] => [id, operations.current.get(id)]));
      function unchangedNeighbor(id: string | undefined) {
        const generation = neighbors.get(id);
        return neighbors.has(id) && !generation?.pending && operations.current.get(id) === generation;
      }
      const token = { pending: true };
      operations.current.set(issue.id, token);
      setMoving((current) => ({ ...current, [issue.id]: true }));
      setMoveErrors((current) => ({ ...current, [issue.id]: "" }));
      const active = () => scopeRef.current === operationScope;
      const input: { sortOrder: number; stateId?: string } = { sortOrder: placement.sortOrder };
      if (targetState.id !== issue.state.id) input.stateId = targetState.id;
      setOverrides((current) => new Map(current).set(issue.id, { ...issue, state: targetState, sortOrder: input.sortOrder }));
      let confirmed: Issue | undefined;
      try {
        const data = await linearQuery(queryHost, key, MUTATIONS.moveCard, { id: issue.id, input });
        if (!data.issueUpdate?.success || data.issueUpdate.issue?.id !== issue.id) {
          throw new Error("Linear did not confirm the move.");
        }
        confirmed = data.issueUpdate.issue;
        if (!active()) return;
        const ids = [issue.id, placement.previous, placement.next].filter(Boolean);
        const readback = await linearQuery(queryHost, key, QUERIES.boardPlacement, { ids });
        if (!active()) return;
        const rows = new Map(readback.issues.nodes.map((row): [string | undefined, PlacementRow] => [row.id, row]));
        const actual = rows.get(issue.id);
        if (!actual) throw new Error("The moved issue was unavailable on readback.");
        confirmed = { ...confirmed, ...actual };
        const placed = confirmed; // for the updater below, which TypeScript cannot narrow confirmed in; it is not reassigned
        const previous = rows.get(placement.previous);
        const next = rows.get(placement.next);
        setOverrides((current) => {
          const updated = new Map(current);
          for (const card of cards) {
            const row = rows.get(card.id);
            if (row && unchangedNeighbor(card.id)) {
              updated.set(card.id, { ...card, ...updated.get(card.id), ...row });
            }
          }
          return updated.set(issue.id, placed);
        });
        // Cached reads (this list, other scopes, the issue panel) must not show the pre-move state.
        patchCachedIssue(confirmed);
        for (const id of [placement.previous, placement.next]) if (id && rows.get(id) && unchangedNeighbor(id)) patchCachedIssue(rows.get(id));
        if (actual.state?.id !== targetState.id || !Number.isFinite(actual.sortOrder) ||
            (unchangedNeighbor(placement.previous) && (previous?.state.name !== targetName || !(previous.sortOrder < actual.sortOrder))) ||
            (unchangedNeighbor(placement.next) && (next?.state.name !== targetName || !(actual.sortOrder < next.sortOrder)))) {
          throw new Error("Linear returned a different board position.");
        }
      } catch (error) {
        if (active()) {
          setOverrides((current) => new Map(current).set(issue.id, confirmed ?? issue));
          const correction = confirmed ? "Showing the position returned by Linear." : `The card was restored to ${issue.state.name} at its previous position.`;
          // Every error here is an Error (linearQuery's or this function's), so this is its message, as before.
          const message = error instanceof Error ? error.message : String(error);
          setMoveErrors((current) => ({ ...current, [issue.id]: `${message} ${correction}` }));
        }
      } finally {
        if (operations.current.get(issue.id) === token) {
          operations.current.set(issue.id, { pending: false });
          if (active()) {
            setMoving((current) => ({ ...current, [issue.id]: false }));
          }
        }
      }
    }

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
      liveView = { ...liveViewState, shared: shareView, agentOpen: showAgent, thread: showAgent ? agentThread : null };
    }, [liveViewState, shareView, showAgent, agentThread?.channelId, agentThread?.rootId]);
    useEffect(() => () => { liveView = null; }, []);
    // After an agent's write, re-read the list or board so the change shows.
    const retryIssuesRef = useRef<(() => void) | null>(null);
    retryIssuesRef.current = retryIssues;
    useEffect(() => {
      const listener = () => retryIssuesRef.current?.();
      writeListeners.add(listener);
      return () => { writeListeners.delete(listener); };
    }, []);
    const viewPaging = paging.scope === pagingScope ? paging
      : { nodes: firstCursor ? morePagesCache.get(pagingScope) ?? [] : [], status: firstCursor ? "loading" : "done", capped: false, error: "" };
    const seen = new Set();
    const liveIssues = [...currentIssues, ...(state.status === "ready" ? viewPaging.nodes : [])]
      .filter((issue) => !seen.has(issue.id) && seen.add(issue.id));
    // The saved copy of this view paints first; a finished full read replaces it, and syncs keep it current.
    const savedViews = useSavedViews();
    const viewName = savedViewName(team, includeClosed);
    const savedView = key ? savedViews.views[viewName] : undefined;
    const liveComplete = state.status === "ready" && !state.refreshing && viewPaging.status === "done";
    useEffect(() => {
      if (!liveComplete || !key) return;
      const saved = loadSaved();
      const now = Date.now();
      storeSaved({ ...saved, viewerId: state.data?.viewer?.id || saved.viewerId,
        views: { ...saved.views, [viewName]: { issues: liveIssues.slice(0, BROWSE_ISSUE_LIMIT), syncedAt: now, fullAt: now, usedAt: now } } });
    }, [liveComplete, key, viewName, state.data, viewPaging.nodes.length]);
    // The board's lanes come from the teams' workflow states; a saved copy lets the board paint before they load.
    useEffect(() => {
      if (workflowState.status === "ready" && !workflowState.refreshing && key) storeSaved({ ...loadSaved(), teams: workflowState.data });
    }, [workflowState.status, workflowState.data, key]);
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
      const timer = setInterval(() => setClock(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, []);
    const searchScope = team ?? searchTeam;
    const server = useServerSearch(key, term, searchScope, searchNow);
    // While this page is visible: sync every VISIBLE_SYNC_MS, and at once when the window regains focus or visibility.
    useEffect(() => {
      if (!key) return undefined;
      const visible = () => globalThis.document?.visibilityState !== "hidden";
      const sync = () => { if (visible()) void syncSavedViews(); };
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
        ...recentChanges.filter((issue) => !issue.archivedAt && !issue.trashed)]
        .filter((issue) => (!searchScope || issue.team?.id === searchScope.id) && !pooled.has(issue.id) && pooled.add(issue.id));
    })() : [];
    const issues = searching ? instantSearch(searchPool, term) : viewIssues;
    const moreIssues = searching ? moreFromLinear(issues, server.nodes).map((issue) => overrides.get(issue.id) ?? issue) : [];
    // Linear's own results that the instant results do not already show: a group in the same list or board.
    const searchMore = searching && (moreIssues.length || server.searching || server.failed)
      ? { issues: moreIssues, searching: server.searching, failed: !server.searching && server.failed } : null;
    const pagesArriving = state.status === "ready" && viewPaging.status === "loading";
    const syncing = syncState.running || state.status === "loading" || (state.status === "ready" && state.refreshing) || pagesArriving;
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
      agentBeta && h(React.Fragment, { key: "agent-off" },
        h("button", { type: "button", className: "el-menu-item", onClick: (event) => { closeMenuOf(event.currentTarget); setAgentBeta(false); } },
          "Turn off Ask agent"),
        h("div", { className: "el-menu-separator", role: "separator" })),
      !searching && h(MenuCheck, { key: "closed", label: "Include closed", description: "Include closed issues (completed and canceled)",
        checked: includeClosed, onChange: setIncludeClosed }),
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
    const browse = h(
      "section",
      { ref: browsePage, tabIndex: -1, "data-el-linear": "", "data-linear-view": view, "data-el-page-stack": "", style: pageStyle, "aria-label": "Linear" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("div", { className: "el-title-row" }, h("h1", { "data-el-page-title": "" }, "Linear"), key && scopeSwitch)),
      ),
      !key && h(KeyForm),
      key && connectionFailure ? h(ConnectionNotice, { message: connectionFailure, retry: retryIssues }) : null,
      key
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
                h(
                  "div",
                  { role: "group", "aria-label": "Linear view", className: "el-segments" },
                  h("button", { type: "button", style: styles.button, "aria-pressed": view === "list", onClick: () => setView("list") }, "List"),
                  h("button", { type: "button", style: styles.button, "aria-pressed": view === "board", onClick: () => setView("board") }, "Board"),
                ),
                viewMenu, agentButton)),
            // "For you" is a card in Buzz's sidebar; only hosts without sidebar cards show it here, on top of the list.
            view === "list" && !sidebarCards && !searching && state.status === "ready" ? h(SinceLastLooked, { onOpen: openFromResults }) : null,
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
              ? h("p", { role: "status", className: "el-notice", style: styles.subtle },
                  `Every loaded issue is in a hidden lane. Show lanes again from View.`)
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
    const agentItem = showAgent ? [{
      id: AGENT_TAB,
      label: agent?.name || "Ask agent",
      icon: h(AgentAvatar, { agent }),
      content: h(AgentPanel, { key: agent?.pubkey ?? "none", agents, agent, connection: relayConnection, view: liveViewState, shared: shareView, setShared: setShareView,
        choose: (pubkey) => updateAgentPrefs((prefs) => ({ ...prefs, choice: { ...prefs.choice, [agentScope]: pubkey } })),
        thread: agentThread,
        saveThread: (pubkey, thread) => updateAgentPrefs((prefs) => ({ ...prefs, threads: { ...prefs.threads, [`${agentScope} ${pubkey}`]: thread } })) }),
      close: () => { setAgentOpen(false); setTab((selected) => (selected === AGENT_TAB ? tabs.at(-1) ?? null : selected)); },
    }] : [];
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
          items: [...agentItem, ...tabs.map((identifier) => ({
            id: identifier,
            label: identifier,
            content: h(IssueDetail, { key: identifier, id: identifier, panel: true, onOpen: openInPanel }),
            close: () => closeTab(identifier),
          }))],
        })));
  }

  function LinearPanel({ target }: { target: string }) {
    const id = issueIdFromUrl(target);
    if (!id) return h("p", { role: "alert", style: styles.page }, "This is not a Linear issue link.");
    return h(IssueDetail, { id });
  }

  const subscribePreviewKey = (listener: () => void) => {
    keyListeners.add(listener);
    return () => keyListeners.delete(listener);
  };
  function IssuePreview({ id, workspaces, open }: IssuePreviewProps) {
    const revision = React.useSyncExternalStore(subscribePreviewKey, () => credentialRevision);
    const [result, setResult] = useState<{ id: string; revision: number; issue: IssuePreviewData | null } | null>(null);
    useEffect(() => {
      if (!currentKey) return;
      let mounted = true;
      const entry = acquirePreview(id, revision);
      entry.result?.then(issue => { if (mounted) setResult({ id, revision, issue }); }); // acquirePreview sets result: ?. only tells TypeScript so
      return () => { mounted = false; entry.users--; };
    }, [id, revision]);
    const issue = result?.id === id && result.revision === revision ? result.issue : null;
    const target = linearIssueReferenceFromUrl(issue?.url);
    // No issue has no target (its url is undefined): !issue only tells TypeScript so.
    if (!target || !issue || target.id !== id || issue.identifier?.toUpperCase() !== id || !issue.title ||
        !(workspaces.includes(null) || workspaces.includes(target.workspace))) return null;
    return h("a", {
      href: issue.url, target: "_blank", rel: "noopener noreferrer", "data-el-linear-preview": "",
      onClick: event => {
        event.stopPropagation();
        if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && open?.(issue.url)) event.preventDefault();
      },
    },
    h("span", { className: "el-preview-heading" }, h("small", null, id),
      issue.state?.name && h("span", { "data-el-badge": issue.state.type === "completed" ? "success" : "outline" }, issue.state.name)),
    h("strong", null, issue.title),
    issue.assignee?.displayName && h("small", null, issue.assignee.displayName));
  }

  const conversation = ctx.conversation;

  // Share only the React renderer and ownership predicate, never a credential (shared-slots.ts: PREVIEW_KEY, CLAIMS_KEY).
  const changed = "enrichlayer.standups.integration.v1";
  const notify = () => window.dispatchEvent(new window.Event(changed));
  const subscribe = (listener: () => void) => {
    window.addEventListener(changed, listener);
    return () => window.removeEventListener(changed, listener);
  };

  ctx.effect?.(() => {
    window[PREVIEW_KEY] = IssuePreview;
    notify();
    return () => {
      if (window[PREVIEW_KEY] === IssuePreview) delete window[PREVIEW_KEY];
      notify();
    };
  });
  function LinearLinkPreview({ url, open }: LinkPreviewProps) {
    const reference = linearIssueReferenceFromUrl(url);
    return reference && h(IssuePreview, { id: reference.id, workspaces: [reference.workspace], open: () => open?.() });
  }
  function LinearMessagePreview({ message, open }: MessagePreviewProps) {
    const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
    React.useSyncExternalStore(subscribePreviewKey, () => credentialRevision);
    const owned = React.useSyncExternalStore(subscribe, () => !!(message && window[CLAIMS_KEY]?.(message)));
    if (owned || !currentKey || !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest ||
        message.tags?.some(tag => tag.length === 2 && tag[0] === "link-preview" && tag[1] === "none")) return null;
    const refs = linearMessageReferences(message.forward?.note ?? message.content);
    const groups = new Map<string, (string | null)[]>();
    for (const { id, workspace } of refs) {
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)?.push(workspace); // set just above: ?. only tells TypeScript so
    }
    const previews: ReactElement[] = [];
    for (const [id, workspaces] of groups) {
      // An explicit link disambiguates the workspace, even if its key is repeated
      // in prose. Current Buzz owns the URL card, including its fold and opt-outs.
      const explicit = workspaces.filter(Boolean);
      if (conversation.registerLinkPreview && explicit.length) continue;
      previews.push(h(IssuePreview, { key: id, id, workspaces: explicit.length ? explicit : [null], open }));
    }
    if (!previews.length) return null;
    const identity = message.id ?? message.content;
    const expanded = expandedMessage === identity;
    const hidden = previews.length - 3;
    return h(React.Fragment, null, ...(expanded ? previews : previews.slice(0, 3)),
      hidden > 0 && h("button", { key: "toggle", type: "button", "data-el-button": "", "aria-expanded": expanded,
        onClick: () => setExpandedMessage(expanded ? null : identity) },
        expanded ? "Show fewer issues" : `Show ${hidden} more ${hidden === 1 ? "issue" : "issues"}`));
  }
  conversation?.registerLinkPreview?.({
    id: "linear-issue", title: "Linear issue", matches: url => Boolean(linearIssueReferenceFromUrl(url)),
    component: LinearLinkPreview,
  });
  conversation?.registerAccessory?.({
    id: "linear-mentions", title: "Linear issues", placement: "message", component: LinearMessagePreview,
  });

  ctx.pages.register({
    id: "issues",
    title: "Linear",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => linearIssueRoute(params) !== null },
    component: LinearPage,
  });
  ctx.panels.register({
    id: "issue",
    title: "Linear issue",
    matches: (url) => issueIdFromUrl(url) !== null,
    component: LinearPanel,
  });
  registerForYouCard();
}
