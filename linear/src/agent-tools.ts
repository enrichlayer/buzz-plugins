// The Ask agent tools: Linear reads for any local agent, and writes (move, create, comment) that ask the owner with
// Buzz's notice first. Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to
// use the tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".
import type { Agents } from "@buzz/author";
import type { AskedChannel, Question, ToolArguments } from "./agent-input";
import { askedInText, commentInput, commentQuestion, CONFIRM_TIMEOUT_MS, createIssueInput, createIssueQuestion, MAX_ISSUE_LABELS, moveQuestion, UUID } from "./agent-input";
import { readAgentBeta, readAgentConfirm } from "./agent-prefs";
import { linearQuery } from "./client";
import { issueIdFromUrl } from "./standard/linear-links";
import { AGENT_QUERIES, MUTATIONS, QUERIES } from "./queries";
import { patchCachedIssue } from "./reads";
import { agentBetaPerson, agentsSnapshot, relaySnapshot } from "./relay";
import type { LinearRuntime } from "./runtime";
import { failureText, readLinear } from "./runtime";
import type { LinearUser } from "./types";
import type { ToolClient, ToolContext, ToolReply } from "./standard/host";
import { isNotices } from "./standard/host";
import { fieldOf } from "./standard/json";

/** An agent tool as Buzz takes it (ctx.agents.addTool). */
type AddedTool = Parameters<Agents["addTool"]>[0];
/** An agent tool's body, which toolCall wraps. */
type ToolHandler = (client: ToolClient, context: ToolContext, args: ToolArguments) => Promise<ToolReply>;
/** A tool as this plugin declares it: Buzz's, with the body toolCall wraps. */
type AgentTool = Omit<AddedTool, "call"> & { call: ToolHandler };
/** How a write's question ended: our timer, the call's cancellation or this activation ending; the action picked; or the notice failing. */
type WriteOutcome = { ended?: "timeout" | "cancelled" | "stopped"; choice?: string; error?: unknown };

const AGENT_BETA_OFF = "Ask agent is off for this person";
const AGENT_BETA_HINT = "They can turn it on with the Ask agent button on the Linear page.";
/** The end of every description of a tool that needs Ask agent turned on. */
const ASK_AGENT_ONLY = " Works only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).";

/** A tool's input schema: an object of these properties, the required ones, and nothing else. */
const objectInputs = (properties: Readonly<Record<string, object>>, required?: string[]) => (required
  ? { type: "object", properties, required, additionalProperties: false }
  : { type: "object", properties, additionalProperties: false });

// A cancellation (the client's abort reason or an AbortError) passes through unchanged.
const toolCall = (call: ToolHandler) => async (client: ToolClient, context: ToolContext, args: ToolArguments) => {
  try {
    return await call(client, context, args);
  } catch (error) {
    if ((client?.signal?.aborted && error === client.signal.reason) || fieldOf(error, "name") === "AbortError") throw error;
    let message = failureText(error).trim().replace(/^Linear:\s*/, "").replace(/^Linear request failed/, "Request failed");
    if (!/[.!?]$/.test(message)) message += ".";
    throw new Error(`Linear: ${message}`, { cause: error });
  }
};

export function registerAgentTools(rt: LinearRuntime): void {
  const { ctx } = rt;
  ctx.agents?.addInstructions({
    id: "linear-tools",
    text: "Use Linear tools only with exact issue UUIDs/identifiers and canonical linear.app URLs. Do not infer Buzz work from titles. " +
      "Change Linear (move, create, comment) only when the owner explicitly asked for that exact change, and only through linear_set_issue_state, " +
      "linear_create_issue and linear_add_comment. With Ask agent on they run directly unless the owner turned on \"Ask before my agent changes Linear\", " +
      "when each asks the owner to Allow it first; if a tool reports the owner did not allow it, say nothing was changed and do not retry unless asked. Check cancellation before writing and report the independent readback. " +
      "When the owner says \"this\" or \"here\" about Linear, read linear_current_view for the board, team or issue they are looking at. " +
      "linear_create_issue, linear_add_comment, linear_current_view, linear_list_teams, linear_list_labels, linear_list_projects and linear_list_users " +
      "work only when the owner turned on Ask agent in Linear (their first click on its Ask agent button).\n\n" +
      "The team's skills: for any Linear work, load and follow the team's linear-operations skill, the version installed now, read in this " +
      "session; never work from a remembered or copied version. If you cannot load it, say so in your answer and follow the rules here. " +
      "For research questions (how something was done, history, what is known about a customer or system), load and follow the team's " +
      "internal-research skill, and say which sources you searched and which you did not.\n" +
      "Rules that hold with or without the skills: before proposing a new issue, search for duplicates and related issues with " +
      "linear_search_issues and tell the owner what you found, naming related issues by identifier; linking them is left to the owner. " +
      "Write issues intent-first, in the form the skill gives: the outcome in the title, why it is needed and what done looks like in the " +
      "description. Quote what an issue says from linear_get_issue, not a summary. Never invent a team, state, project, label or assignee: " +
      "read them with the list tools, set only labels the skill allows when creating, and ask the owner when unsure, never guessing a person " +
      "from a similar name. Where the skill would change Linear another way, these tools still decide how: say what it asks for that they " +
      "cannot do, and leave that to the owner.",
  });
  // Aborted when this activation ends (the plugin is turned off or updated): open notices close and count as refused.
  const activation = new AbortController();
  ctx.effect?.(() => () => activation.abort());
  // Ask agent on or off for this person, read at call time so the button's first click and View's Turn off take effect at once.
  const agentBetaOn = () => readAgentBeta(globalThis.localStorage, agentBetaPerson(relaySnapshot(ctx)));
  // "Ask before my agent changes Linear" for this person, read at call time like Ask agent.
  const agentConfirmOn = () => readAgentConfirm(globalThis.localStorage, agentBetaPerson(relaySnapshot(ctx)));
  function requireAgentBeta(outcome: string) {
    if (!agentBetaOn()) throw new Error(`${AGENT_BETA_OFF}; ${outcome}. ${AGENT_BETA_HINT}`);
  }
  /** "Asked in …" for a write's notice, from the conversation Buzz passes in the tool context. */
  function askedIn(context: ToolContext) {
    if (!context?.channel) return "Asked outside a Buzz conversation";
    let channel: AskedChannel | undefined;
    try { channel = relaySnapshot(ctx)?.session?.channels?.list?.()?.channels?.find((item) => item?.id === context.channel); } catch { channel = undefined; }
    return askedInText(channel, agentsSnapshot(ctx)?.agents);
  }
  // With Ask agent on, a write runs directly unless the person turned on "Ask before my agent changes Linear"; then,
  // and with Ask agent off, it asks first with Buzz's notice. Allow is the only yes; Cancel, dismissing it, our own
  // ten-minute timer, the call being cancelled or this activation ending refuses it, whichever comes first, even if
  // Buzz ignores the signal: a late Allow does nothing.
  async function confirmWrite(client: ToolClient, context: ToolContext, question: Question) {
    client?.signal?.throwIfAborted();
    if (activation.signal.aborted) throw new Error("Linear was turned off or updated. Nothing was changed.");
    if (agentBetaOn() && !agentConfirmOn()) return;
    let notices: unknown;
    try { notices = ctx.reflect?.get?.("notices"); } catch { notices = undefined; }
    if (!isNotices(notices)) throw new Error("This Buzz cannot ask the owner to allow changes, so nothing was changed.");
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
    if (outcome.ended === "timeout") throw new Error("The owner did not answer within ten minutes, so this change was not allowed. Nothing was changed.");
    if (outcome.error) throw outcome.error;
    if (outcome.choice !== "allow") throw new Error("The owner did not allow this change (Cancel or dismissed). Nothing was changed.");
  }
  /** After the owner allowed a write: it goes ahead only with the credential the call started with, and only while the call runs. */
  function checkBeforeWrite(client: ToolClient, credential: string) {
    if (credential !== rt.auth.key) throw new Error("The credentials changed before the write.");
    client?.signal?.throwIfAborted();
  }
  /** A tool's teamId argument, which must be a team UUID. */
  const teamIdArgument = (args: ToolArguments) => {
    const teamId = args?.teamId;
    if (!(typeof teamId === "string" && UUID.test(teamId))) throw new Error("teamId must be a team UUID from linear_list_teams.");
    return teamId;
  };
  /** The labels a team's issues may carry: its own and the workspace's; more when either list has another page. */
  async function teamLabels(teamId: string) {
    const { team, issueLabels } = await readLinear(rt, AGENT_QUERIES.teamLabels, { teamId });
    if (!team) throw new Error("teamId is not a team this Linear key can read.");
    return { team, labels: [...team.labels.nodes, ...issueLabels.nodes], more: team.labels.pageInfo.hasNextPage || issueLabels.pageInfo.hasNextPage };
  }
  /** A team's projects; more when Linear has another page. */
  async function teamProjects(teamId: string) {
    const { team } = await readLinear(rt, AGENT_QUERIES.teamProjects, { teamId });
    if (!team) throw new Error("teamId is not a team this Linear key can read.");
    return { team, projects: team.projects.nodes.map(({ id, name, state }) => ({ id, name, state })), more: team.projects.pageInfo.hasNextPage };
  }
  // The Linear page listens for writes so the board shows them; the agent panel publishes what the page shows.
  const announceWrite = () => { for (const listener of [...rt.writeListeners]) listener(); };

  const tools: AgentTool[] = [{
    name: "linear_get_issue",
    description: "Use to read one Linear issue in full, with its description and latest bounded comments; quote what an issue says " +
      "from this, not from a search result or a summary. " +
      "Inputs: id, an exact identifier such as TEAM-123, an issue UUID or a canonical linear.app issue URL. Read-only.",
    inputSchema: objectInputs({ id: { type: "string", description: "TEAM-123, issue UUID, or canonical Linear issue URL" } }, ["id"]),
    call: async (_client, _context, args) => {
      const input = args?.id;
      if (typeof input !== "string" || input.length > 2_048) throw new Error("id must be an exact Linear identifier, UUID or URL.");
      const id = issueIdFromUrl(input) ?? input.trim();
      if (!/^(?:[A-Za-z][A-Za-z0-9]*-\d+|[0-9a-f-]{36})$/i.test(id)) throw new Error("id is not a valid Linear issue identifier or UUID.");
      const data = await readLinear(rt, QUERIES.issue, { id });
      if (!data.issue) throw new Error(`Issue ${id} was not found or is not readable.`);
      return JSON.stringify(data.issue, null, 2);
    },
  }, {
    name: "linear_search_issues",
    description: "Use to find Linear issues by text, and before proposing a new issue to find duplicates and related issues (it " +
      "searches open and closed issues; try the proposal's key terms). Inputs: query, 1-200 characters. Returns a bounded result set from Linear only; " +
      "it does not infer Buzz conversation or review associations. Read-only.",
    inputSchema: objectInputs({ query: { type: "string", description: "Linear search text, 1-200 characters" } }, ["query"]),
    call: async (_client, _context, args) => {
      const raw = args?.query;
      // As args?.query?.trim() read it: text is trimmed and a missing query is none; any other value (arguments are JSON,
      // so it has no trim) fails as calling its missing trim did, with the same error for the agent.
      if (raw !== undefined && raw !== null && typeof raw !== "string") throw new TypeError("args?.query?.trim is not a function");
      const query = raw?.trim();
      if (!query || query.length > 200) throw new Error("query must contain 1-200 characters.");
      const data = await readLinear(rt, QUERIES.search, { term: query });
      return JSON.stringify(data.searchIssues.nodes, null, 2);
    },
  }, {
    name: "linear_list_workflow_states",
    description: "Use before linear_set_issue_state to get exact workflow-state UUIDs instead of guessing a state ID. " +
      "No inputs. Returns Linear teams and their workflow states. Read-only.",
    inputSchema: objectInputs({}),
    call: async () => {
      const data = await readLinear(rt, QUERIES.workflowStates, {});
      return JSON.stringify(data.teams.nodes, null, 2);
    },
  }, {
    name: "linear_set_issue_state",
    description: "Use only when the owner explicitly requested moving an issue to a specific workflow state. " +
      "Inputs: id, the issue UUID (not its identifier), and stateId, a UUID from linear_list_workflow_states. " +
      "With Ask agent off, or with \"Ask before my agent changes Linear\" on, the owner is asked to Allow it first. The change is read back independently. Writes: the issue's workflow state in Linear.",
    inputSchema: objectInputs({
      id: { type: "string", description: "Linear issue UUID" },
      stateId: { type: "string", description: "Workflow-state UUID from linear_list_workflow_states" },
    }, ["id", "stateId"]),
    call: async (client, context, args) => {
      const { id, stateId }: ToolArguments = args ?? {};
      // As text the way RegExp's test reads it (see createIssueInput).
      if (!UUID.test(`${id ?? ""}`) || !UUID.test(`${stateId ?? ""}`)) throw new Error("id and stateId must be Linear UUIDs.");
      const credential = rt.auth.key;
      const { issue: target } = await readLinear(rt, AGENT_QUERIES.issueTarget, { id });
      if (!target) throw new Error(`Issue ${id} was not found or is not readable.`);
      const state = target.team?.states?.nodes?.find((item) => item.id === stateId);
      if (!state) throw new Error(`stateId is not a workflow state of ${target.team?.name ?? "this issue's team"}.`);
      await confirmWrite(client, context, moveQuestion(target, state.name));
      checkBeforeWrite(client, credential);
      const result = await linearQuery(rt.queryHost, credential, MUTATIONS.updateState, { id, stateId });
      if (credential !== rt.auth.key) throw new Error("The credentials changed before the write could be verified.");
      if (!result.issueUpdate?.success || !result.issueUpdate.issue) throw new Error("The workflow-state change was not confirmed.");
      client?.signal?.throwIfAborted();
      const readback = await readLinear(rt, QUERIES.issue, { id });
      if (readback.issue?.state?.id !== stateId) throw new Error("The readback did not show the requested workflow state.");
      if (credential === rt.auth.key) patchCachedIssue(rt, readback.issue);
      announceWrite();
      return JSON.stringify(readback.issue, null, 2);
    },
  }, {
    name: "linear_current_view",
    description: "Use to learn what the owner is looking at on Buzz's Linear page: the scope (one team or My issues), list or board, " +
      "search text and the selected issue. No inputs. Shared only with the owner's Linear thread in their DM with this agent while their Ask agent " +
      "tab is open; otherwise returns shared: false with the reason. Read-only." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({}),
    call: async (_client, context) => {
      const notShared = (reason: string) => JSON.stringify({ shared: false, reason }, null, 2);
      if (!agentBetaOn()) return notShared(`${AGENT_BETA_OFF}; nothing was shared. ${AGENT_BETA_HINT}`);
      const liveView = rt.liveView;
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
    },
  }, {
    name: "linear_list_teams",
    description: "Use before linear_create_issue to get exact team and workflow-state UUIDs. No inputs. " +
      "Returns each team's id, key, name, whether the owner is a member, and its workflow states. Read-only." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({}),
    call: async () => {
      requireAgentBeta("nothing was shared");
      const data = await readLinear(rt, QUERIES.workflowStates, {});
      const mine = new Set((data.viewer?.teams?.nodes ?? []).map((team) => team.id));
      return JSON.stringify(data.teams.nodes.map((team) => ({ id: team.id, key: team.key, name: team.name, member: mine.has(team.id),
        states: team.states.nodes.map(({ id, name, type }) => ({ id, name, type })) })), null, 2);
    },
  }, {
    name: "linear_list_labels",
    description: "Use before linear_create_issue to get exact label UUIDs instead of guessing a label. Inputs: teamId (UUID from linear_list_teams). " +
      "Returns the labels that team's issues may carry (its own and the workspace's): id, name, the group it belongs to, and whether it is a " +
      "group (a group cannot be set on an issue); more: true when Linear has more than one page. Read-only." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({ teamId: { type: "string", description: "Team UUID from linear_list_teams" } }, ["teamId"]),
    call: async (_client, _context, args) => {
      requireAgentBeta("nothing was shared");
      const { team, labels, more } = await teamLabels(teamIdArgument(args));
      return JSON.stringify({ team: { id: team.id, name: team.name }, more,
        labels: labels.map((label) => ({ id: label.id, name: label.name, group: label.parent?.name ?? null, isGroup: label.isGroup })) }, null, 2);
    },
  }, {
    name: "linear_list_projects",
    description: "Use before linear_create_issue to get an exact project UUID; ask the owner which project when unsure, never guess one. " +
      "Inputs: teamId (UUID from linear_list_teams). Returns that team's projects: id, name and state; more: true when Linear has more than " +
      "one page. Read-only." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({ teamId: { type: "string", description: "Team UUID from linear_list_teams" } }, ["teamId"]),
    call: async (_client, _context, args) => {
      requireAgentBeta("nothing was shared");
      const { team, projects, more } = await teamProjects(teamIdArgument(args));
      return JSON.stringify({ team: { id: team.id, name: team.name }, more, projects }, null, 2);
    },
  }, {
    name: "linear_list_users",
    description: "Use before linear_create_issue to get an exact assignee UUID; when the assignee is unclear ask the owner, and never pick a " +
      "person from a similar name. No inputs. Returns active users: id, name and display name; more: true when Linear has more than one page. " +
      "Read-only." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({}),
    call: async () => {
      requireAgentBeta("nothing was shared");
      const { users } = await readLinear(rt, AGENT_QUERIES.activeUsers, {});
      return JSON.stringify({ more: users.pageInfo.hasNextPage,
        users: users.nodes.map(({ id, name, displayName }) => ({ id, name, displayName })) }, null, 2);
    },
  }, {
    name: "linear_create_issue",
    description: "Use only when the owner explicitly asked to create a Linear issue, and only after a duplicate check with " +
      "linear_search_issues; write it intent-first as the team's linear-operations skill gives (the outcome in the title; why it is needed " +
      "and what done looks like in the description). Inputs: teamId (UUID from linear_list_teams), title (1-255 characters), " +
      "optional description (Markdown, at most 2,000 characters), stateId (that team's workflow-state UUID), priority (0 none, 1 urgent, 2 high, 3 medium, 4 low), " +
      "assigneeId (user UUID from linear_list_users), projectId (that team's project UUID from linear_list_projects) " +
      "and labelIds (up to 5 of that team's label UUIDs from linear_list_labels, not groups). " +
      "With \"Ask before my agent changes Linear\" on, the owner is asked to Allow it first, with the project and labels by name; the new issue is read back. Writes: a new issue in Linear." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({
      teamId: { type: "string", description: "Team UUID from linear_list_teams" },
      title: { type: "string", description: "Issue title, 1-255 characters" },
      description: { type: "string", description: "Optional Markdown description, at most 2,000 characters" },
      stateId: { type: "string", description: "Optional workflow-state UUID of that team" },
      priority: { type: "integer", minimum: 0, maximum: 4, description: "Optional: 0 none, 1 urgent, 2 high, 3 medium, 4 low" },
      assigneeId: { type: "string", description: "Optional Linear user UUID from linear_list_users" },
      projectId: { type: "string", description: "Optional project UUID of that team, from linear_list_projects" },
      labelIds: { type: "array", items: { type: "string" }, maxItems: MAX_ISSUE_LABELS, uniqueItems: true,
        description: "Optional label UUIDs of that team, from linear_list_labels; not group labels" },
    }, ["teamId", "title"]),
    call: async (client, context, args) => {
      requireAgentBeta("nothing was changed");
      const input = createIssueInput(args);
      const credential = rt.auth.key;
      const teams = await readLinear(rt, QUERIES.workflowStates, {});
      const team = teams.teams.nodes.find((item) => item.id === input.teamId);
      if (!team) throw new Error("teamId is not a team this Linear key can read.");
      const state = input.stateId ? team.states.nodes.find((item) => item.id === input.stateId) : null;
      if (input.stateId && !state) throw new Error(`stateId is not a workflow state of ${team.name}.`);
      let assignee: LinearUser | null = null;
      if (input.assigneeId) {
        assignee = (await readLinear(rt, AGENT_QUERIES.user, { id: input.assigneeId })).user;
        if (!assignee) throw new Error("assigneeId is not a Linear user this key can read.");
      }
      let project: { name: string } | undefined;
      if (input.projectId) {
        project = (await teamProjects(team.id)).projects.find((item) => item.id === input.projectId);
        if (!project) throw new Error(`projectId is not a project of ${team.name}; read them with linear_list_projects.`);
      }
      const labelNames: string[] = [];
      const labelPlainNames: string[] = [];
      if (input.labelIds) {
        const { labels } = await teamLabels(team.id);
        for (const id of input.labelIds) {
          const label = labels.find((item) => item.id === id);
          if (!label) throw new Error(`labelIds has ${id}, which is not a label ${team.name}'s issues may carry; read them with linear_list_labels.`);
          if (label.isGroup) throw new Error(`labelIds has the group ${label.name}, which cannot be set on an issue; pick one of its labels.`);
          labelNames.push(label.parent ? `${label.parent.name}/${label.name}` : label.name);
          labelPlainNames.push(label.name);
        }
      }
      await confirmWrite(client, context, createIssueQuestion(team, input, state?.name, assignee?.displayName, project?.name, labelNames));
      checkBeforeWrite(client, credential);
      const result = await linearQuery(rt.queryHost, credential, MUTATIONS.createIssue, { input });
      const created = result.issueCreate?.success ? result.issueCreate.issue : null;
      if (!created?.id) throw new Error("Linear did not confirm the new issue.");
      announceWrite();
      const readback = await readLinear(rt, QUERIES.issue, { id: created.id });
      if (!readback.issue) throw new Error(`The new issue ${created.identifier} could not be read back.`);
      // The project and labels the owner allowed, by name, as the readback must show them.
      const shown = readback.issue;
      const missing = [...(project && shown.project?.name !== project.name ? [`project ${project.name}`] : []),
        ...labelPlainNames.filter((name) => !shown.labels?.nodes?.some((label) => label.name === name)).map((name) => `label ${name}`)];
      if (missing.length) throw new Error(`${created.identifier} was created, but its readback does not show ${missing.join(", ")}.`);
      return JSON.stringify(readback.issue, null, 2);
    },
  }, {
    name: "linear_add_comment",
    description: "Use only when the owner explicitly asked to comment on a Linear issue. Inputs: issueId (UUID or identifier such as TEAM-123) " +
      "and body (Markdown, 1-2,000 characters). With \"Ask before my agent changes Linear\" on, the owner is asked to Allow it first. Writes: a comment on the issue in Linear." + ASK_AGENT_ONLY,
    inputSchema: objectInputs({
      issueId: { type: "string", description: "Issue UUID or identifier such as TEAM-123" },
      body: { type: "string", description: "Comment Markdown, 1-2,000 characters" },
    }, ["issueId", "body"]),
    call: async (client, context, args) => {
      requireAgentBeta("nothing was changed");
      const input = commentInput(args);
      const credential = rt.auth.key;
      const { issue } = await readLinear(rt, AGENT_QUERIES.issueTarget, { id: input.issueId });
      if (!issue) throw new Error(`Issue ${input.issueId} was not found or is not readable.`);
      await confirmWrite(client, context, commentQuestion(issue, input.body));
      checkBeforeWrite(client, credential);
      const result = await linearQuery(rt.queryHost, credential, MUTATIONS.addComment, { issueId: issue.id, body: input.body });
      if (!result.commentCreate?.success || !result.commentCreate.comment) throw new Error("Linear did not confirm the comment.");
      announceWrite();
      return JSON.stringify({ issue: issue.identifier, comment: result.commentCreate.comment }, null, 2);
    },
  }];
  for (const tool of tools) ctx.agents?.addTool({ ...tool, call: toolCall(tool.call) });
}
