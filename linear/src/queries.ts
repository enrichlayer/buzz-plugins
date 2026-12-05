// Linear's GraphQL endpoint, the credential storage keys and every query and mutation the plugin sends.
import type { QueryData } from "./types";

/** Never present at runtime: types a query's text with its `data`. */
declare const queryData: unique symbol;
/** A GraphQL document whose `data` is T: the text Linear receives, typed for linearQuery. */
export type Query<T> = string & { readonly [queryData]?: T };
/** The text unchanged, typed with its `data` (QueryData). */
function query<T>(text: string): Query<T> {
  return text;
}

export const API = "https://api.linear.app/graphql";
export const KEY_STORAGE = "enrichlayer.linear.api-key.v1";
export const KEYCHAIN_CREDENTIAL = "macos-keychain:v1";
export const ISSUE_URL = /^https:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)(?:[/?#]|$)/;

export const ISSUE_FIELDS =
  "id identifier title url priorityLabel updatedAt sortOrder state { id name type position } team { id key name } project { name } assignee { id displayName } labels(first: 5) { nodes { name } }";

export const QUERIES = {
  preview: query<QueryData["preview"]>(`query IssuePreview($id: String!) {
    issue(id: $id) { identifier title url state { name type } assignee { displayName } }
  }`),
  viewer: query<QueryData["viewer"]>(`query MirrorViewer { viewer { id } }`),
  assigned: query<QueryData["assigned"]>(`query Assigned($filter: IssueFilter, $after: String) {
    organization { name }
    viewer {
      id
      displayName
      assignedIssues(first: 100, after: $after, orderBy: updatedAt, filter: $filter) {
        nodes { ${ISSUE_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`),
  // The viewer's own teams come first in the board switch (User.teams: the teams the user is a member of).
  workflowStates: query<QueryData["workflowStates"]>(`query WorkflowStates {
    viewer { teams(first: 100) { nodes { id } } }
    teams(first: 50) {
      nodes {
        id
        name
        key
        states(first: 50) { nodes { id name type position } }
      }
    }
  }`),
  /** One team's issues for its board: the assigned query's fields, page size and order. */
  teamIssues: query<QueryData["teamIssues"]>(`query TeamIssues($filter: IssueFilter, $after: String) {
    organization { name }
    viewer { displayName }
    issues(first: 100, after: $after, orderBy: updatedAt, filter: $filter) {
      nodes { ${ISSUE_FIELDS} }
      pageInfo { hasNextPage endCursor }
    }
  }`),
  search: query<QueryData["search"]>(`query Search($term: String!, $filter: IssueFilter, $after: String) {
    organization { name }
    viewer { displayName }
    searchIssues(term: $term, filter: $filter, first: 25, after: $after) {
      nodes { ${ISSUE_FIELDS} }
      pageInfo { hasNextPage endCursor }
    }
  }`),
  /**
   * Every issue in the workspace changed since the last sync, archived ones included, so a saved view
   * can drop what was closed, moved to another team, unassigned or archived (see issueInView).
   */
  syncChanges: query<QueryData["syncChanges"]>(`query SyncChanges($since: DateTimeOrDuration!, $after: String) {
    viewer { id }
    issues(first: 25, after: $after, orderBy: updatedAt, includeArchived: true, filter: { updatedAt: { gt: $since } }) {
      nodes { ${ISSUE_FIELDS} archivedAt trashed }
      pageInfo { hasNextPage endCursor }
    }
  }`),
  boardPlacement: query<QueryData["boardPlacement"]>(`query BoardPlacement($ids: [ID!]!) {
    issues(first: 3, filter: { id: { in: $ids } }) { nodes { id sortOrder state { id name type position } } }
  }`),
  issueComments: query<QueryData["issueComments"]>(`query IssueComments($id: String!, $after: String) {
    issue(id: $id) {
      id
      comments(first: 20, after: $after) {
        nodes { id body createdAt user { displayName } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`),
  issue: query<QueryData["issue"]>(`query Issue($id: String!) {
    issue(id: $id) {
      ${ISSUE_FIELDS}
      description
      assignee { displayName }
      comments(first: 20) {
        nodes { id body createdAt user { displayName } }
        pageInfo { hasNextPage endCursor }
      }
      parent { id identifier url title }
      projectMilestone { id name targetDate }
      cycle { id number name startsAt endsAt }
      relations { nodes { type relatedIssue { id identifier url title } } }
      inverseRelations { nodes { type issue { id identifier url title } } }
      createdAt
      teamStates: team { states(first: 50) { nodes { id name type position } } }
      history(first: 50) { # HISTORY_LIMIT
        nodes {
          id createdAt
          actor { displayName }
          fromState { id name type } toState { id name type }
          fromAssignee { displayName } toAssignee { displayName }
        }
      }
    }
  }`),
};

export const MUTATIONS = {
  moveCard: query<QueryData["moveCard"]>(`mutation MoveBoardCard($id: String!, $input: IssueUpdateInput!) {
    issueUpdate(id: $id, input: $input) { success issue { ${ISSUE_FIELDS} } }
  }`),
  updateState: query<QueryData["updateState"]>(`mutation UpdateIssueState($id: String!, $stateId: String!) {
    issueUpdate(id: $id, input: { stateId: $stateId }) {
      success
      issue { ${ISSUE_FIELDS} }
    }
  }`),
  createIssue: query<QueryData["createIssue"]>(`mutation CreateIssue($input: IssueCreateInput!) {
    issueCreate(input: $input) { success issue { ${ISSUE_FIELDS} } }
  }`),
  addComment: query<QueryData["addComment"]>(`mutation AddComment($issueId: String!, $body: String!) {
    commentCreate(input: { issueId: $issueId, body: $body }) { success comment { id body url createdAt } }
  }`),
};

/** What the agent tools read before asking the person: an issue's team states, or one user's name. */
export const AGENT_QUERIES = {
  issueTarget: query<QueryData["issueTarget"]>(`query IssueTarget($id: String!) {
    issue(id: $id) { id identifier title state { id name } team { id key name states(first: 50) { nodes { id name } } } }
  }`),
  user: query<QueryData["user"]>(`query AssigneeName($id: String!) { user(id: $id) { id displayName active } }`),
};
