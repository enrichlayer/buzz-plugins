// Linear's data as this plugin's GraphQL queries select it (queries.ts), with the nullability of Linear's schema, and
// the plugin's own shapes.

/** A team workflow state (WorkflowState). */
export interface WorkflowState {
  id: string;
  name: string;
  type: string;
  position: number;
}

export interface TeamSummary {
  id: string;
  key: string;
  name: string;
}

/** A team with its workflow states (the WorkflowStates query). */
export interface Team extends TeamSummary {
  states: { nodes: WorkflowState[] };
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

/** A GraphQL connection: one page of nodes. */
export interface Connection<T> {
  nodes: T[];
  pageInfo: PageInfo;
}

/** An issue as ISSUE_FIELDS selects it; archivedAt and trashed only in the sync's changed issues. */
export interface Issue {
  id: string;
  identifier: string;
  title: string;
  url: string;
  priorityLabel: string;
  updatedAt: string;
  sortOrder: number;
  state: WorkflowState;
  team: TeamSummary;
  project: { name: string } | null;
  assignee: { id?: string; displayName: string } | null;
  labels: { nodes: { name: string }[] };
  archivedAt?: string | null;
  trashed?: boolean | null;
}

export interface IssueComment {
  id: string;
  body: string;
  createdAt: string;
  user: { displayName: string } | null;
}

/** A linked issue: a parent or either end of a relation. */
export interface IssueLink {
  id: string;
  identifier: string;
  url: string;
  title: string;
}

/** A state a history entry names (fromState, toState). */
export interface HistoryState {
  id: string;
  name: string;
  type: string;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  actor: { displayName: string } | null;
  fromState: HistoryState | null;
  toState: HistoryState | null;
  fromAssignee: { displayName: string } | null;
  toAssignee: { displayName: string } | null;
}

/** One issue in full (the Issue query). */
export interface IssueDetailData extends Issue {
  description: string | null;
  comments: Connection<IssueComment>;
  parent: IssueLink | null;
  projectMilestone: { id: string; name: string; targetDate: string | null } | null;
  cycle: { id: string; number: number; name: string | null; startsAt: string; endsAt: string | null } | null;
  relations: { nodes: { type: string; relatedIssue: IssueLink }[] };
  inverseRelations: { nodes: { type: string; issue: IssueLink }[] };
  createdAt: string;
  teamStates: { states: { nodes: WorkflowState[] } };
  history: { nodes: HistoryEntry[] };
}

/** An issue in a link preview (the IssuePreview query). */
export interface IssuePreviewData {
  identifier: string;
  title: string;
  url: string;
  state: { name: string; type: string };
  assignee: { displayName: string } | null;
}

/** An issue as the agent tools read it before asking the person (the IssueTarget query). */
export interface IssueTarget {
  id: string;
  identifier: string;
  title: string;
  state: { id: string; name: string };
  team: { id: string; key: string; name: string; states: { nodes: { id: string; name: string }[] } };
}

export interface LinearUser {
  id: string;
  displayName: string;
  active: boolean;
}

/** A label as linear_list_labels reads it: a group label holds other labels and cannot be set on an issue. */
export interface TeamLabel {
  id: string;
  name: string;
  isGroup: boolean;
  parent: { name: string } | null;
}
/** One page of a list the agent tools read, and whether Linear has more past it. */
export interface CappedList<T> {
  nodes: T[];
  pageInfo: { hasNextPage: boolean };
}

/** A row of the board's issue-placement readback (the BoardPlacement query). */
export interface PlacementRow {
  id: string;
  sortOrder: number;
  state: WorkflowState;
}

/** The written issue a mutation returns. */
export interface IssuePayload {
  success: boolean;
  issue: Issue | null;
}

/** The viewer of a query that selects only its name: its id is not there (code that reads it from any browse read gets undefined). */
export interface UnselectedViewer {
  id?: undefined;
  displayName: string;
}

/** A sprint issue (SprintWeek): its sections in `description`, and the issues blocking it (`blocks` inverse relations). */
export interface SprintIssue {
  id: string;
  identifier: string;
  title: string;
  url: string;
  description: string | null;
  assignee: { id: string; name: string; displayName: string } | null;
  inverseRelations: { nodes: { id: string; type: string; issue: { id: string; identifier: string } }[] };
}

/** A track team's week (SprintWeek): its cycle now, its members, and its sprint issues of this week and last. */
export interface SprintWeekData {
  team: (TeamSummary & {
    activeCycle: { id: string; startsAt: string; endsAt: string } | null;
    members: { nodes: { id: string; name: string; displayName: string; active: boolean }[] };
  }) | null;
  issues: { nodes: SprintIssue[] };
}

/** Each query's `data`, by its name in QUERIES, MUTATIONS, SPRINT_QUERIES and AGENT_QUERIES. */
export interface QueryData {
  projectPreview: { project: {
    name: string; slugId: string; url: string; progress: number; status: { name: string };
    health: string | null; lead: { displayName: string } | null; targetDate: string | null;
  } | null };
  preview: { issue: IssuePreviewData | null };
  viewer: { viewer: { id: string } };
  assigned: { organization: { name: string }; viewer: { id: string; displayName: string; assignedIssues: Connection<Issue> } };
  workflowStates: { viewer: { teams: { nodes: { id: string }[] } }; teams: { nodes: Team[] } };
  teamIssues: { organization: { name: string }; viewer: UnselectedViewer; issues: Connection<Issue> };
  search: { organization: { name: string }; viewer: UnselectedViewer; searchIssues: Connection<Issue> };
  syncChanges: { viewer: { id: string }; issues: Connection<Issue> };
  boardPlacement: { issues: { nodes: PlacementRow[] } };
  issueComments: { issue: { id: string; comments: Connection<IssueComment> } | null };
  issue: { issue: IssueDetailData | null };
  moveCard: { issueUpdate: IssuePayload };
  updateState: { issueUpdate: IssuePayload };
  createIssue: { issueCreate: IssuePayload };
  addComment: { commentCreate: { success: boolean; comment: { id: string; body: string; url: string; createdAt: string } } };
  issueTarget: { issue: IssueTarget | null };
  user: { user: LinearUser | null };
  teamLabels: { team: { id: string; name: string; labels: CappedList<TeamLabel> } | null; issueLabels: CappedList<TeamLabel> };
  teamProjects: { team: { id: string; name: string; projects: CappedList<{ id: string; name: string; state: string }> } | null };
  activeUsers: { users: CappedList<{ id: string; name: string; displayName: string }> };
  teamKeys: { organization: { urlKey: string }; teams: { nodes: { key: string }[] } };
  sprintViewer: { viewer: { id: string; name: string; displayName: string; teamMemberships: { nodes: { team: TeamSummary | null }[] } } };
  sprintWeek: SprintWeekData;
  sprintBlocker: { issue: { id: string; identifier: string } | null };
  updateSprint: { issueUpdate: { success: boolean; issue: SprintIssue | null } };
  createSprint: { issueCreate: { success: boolean; issue: SprintIssue | null } };
  addBlocker: { issueRelationCreate: { success: boolean } };
  removeBlocker: { issueRelationDelete: { success: boolean } };
}

/** A browse read: the viewer's assigned issues, one team's issues or a search (QUERIES' names). */
export type BrowseQuery = "assigned" | "teamIssues" | "search";
/** A browse read's data, any of the three. */
export type BrowseData = QueryData[BrowseQuery];
