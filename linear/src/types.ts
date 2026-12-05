// Linear's data as this plugin's GraphQL queries select it (queries.ts), and the plugin's own shapes.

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
  endCursor?: string | null;
}

/** A GraphQL connection: one page of nodes. */
export interface Connection<T> {
  nodes: T[];
  pageInfo?: PageInfo;
}

/** An issue as ISSUE_FIELDS selects it; archivedAt and trashed only in the sync's changed issues. */
export interface Issue {
  id: string;
  identifier: string;
  title: string;
  url: string;
  priorityLabel?: string;
  updatedAt: string;
  sortOrder: number;
  state: WorkflowState;
  team?: TeamSummary | null;
  project?: { name: string } | null;
  assignee?: { id?: string; displayName: string } | null;
  labels?: { nodes: ({ name: string } | null)[] };
  archivedAt?: string | null;
  trashed?: boolean | null;
}

export interface IssueComment {
  id: string;
  body: string;
  createdAt: string;
  user?: { displayName: string } | null;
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
  actor?: { displayName: string } | null;
  fromState?: HistoryState | null;
  toState?: HistoryState | null;
  fromAssignee?: { displayName: string } | null;
  toAssignee?: { displayName: string } | null;
}

/** One issue in full (the Issue query). */
export interface IssueDetail extends Issue {
  description?: string | null;
  comments?: Connection<IssueComment>;
  parent?: IssueLink | null;
  projectMilestone?: { id: string; name: string; targetDate?: string | null } | null;
  cycle?: { id: string; number: number; name?: string | null; startsAt?: string | null; endsAt?: string | null } | null;
  relations?: { nodes: { type: string; relatedIssue?: IssueLink | null }[] };
  inverseRelations?: { nodes: { type: string; issue?: IssueLink | null }[] };
  createdAt: string;
  teamStates?: { states?: { nodes: WorkflowState[] } } | null;
  history?: { nodes: (HistoryEntry | null)[] };
}

/** An issue in a link preview (the IssuePreview query). */
export interface IssuePreviewData {
  identifier?: string;
  title?: string;
  url?: string;
  state?: { name: string; type: string } | null;
  assignee?: { displayName: string } | null;
}

/** An issue as the agent tools read it before asking the person (the IssueTarget query). */
export interface IssueTarget {
  id: string;
  identifier: string;
  title: string;
  state?: { id: string; name: string } | null;
  team?: { id: string; key: string; name: string; states?: { nodes: { id: string; name: string }[] } } | null;
}

export interface LinearUser {
  id: string;
  displayName: string;
  active: boolean;
}

/** The organisation and viewer the browse reads also return. */
export interface Organization {
  name: string;
}

/** A row of the board's issue-placement readback (the BoardPlacement query). */
export interface PlacementRow {
  id: string;
  sortOrder: number;
  state: WorkflowState;
}

/** Each query's `data`. */
export interface QueryData {
  preview: { issue: IssuePreviewData | null };
  viewer: { viewer: { id: string } };
  assigned: { organization?: Organization; viewer: { id?: string; displayName?: string; assignedIssues: Connection<Issue> } };
  workflowStates: { viewer?: { teams?: { nodes?: { id: string }[] } }; teams: { nodes: Team[] } };
  teamIssues: { organization?: Organization; viewer?: { id?: string; displayName?: string }; issues: Connection<Issue> };
  search: { organization?: Organization; viewer?: { id?: string; displayName?: string }; searchIssues: Connection<Issue> };
  syncChanges: { viewer?: { id?: string }; issues: Connection<Issue> };
  boardPlacement: { issues: { nodes: PlacementRow[] } };
  issueComments: { issue: { id: string; comments: Connection<IssueComment> } | null };
  issue: { issue: IssueDetail | null };
  moveCard: { issueUpdate?: { success: boolean; issue?: Issue | null } | null };
  updateState: { issueUpdate?: { success: boolean; issue?: Issue | null } | null };
  createIssue: { issueCreate?: { success: boolean; issue?: Issue | null } | null };
  addComment: { commentCreate?: { success: boolean; comment?: { id: string; body: string; url: string; createdAt: string } | null } | null };
  issueTarget: { issue: IssueTarget | null };
  user: { user: LinearUser | null };
}

/** A browse read's data: the viewer's assigned issues, one team's issues or a search. */
export type BrowseData = QueryData["assigned"] | QueryData["teamIssues"] | QueryData["search"];
export type BrowseQuery = "assigned" | "teamIssues" | "search";

/** A plain object read from JSON (storage, the network, a native helper): its fields still unknown. */
export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}
