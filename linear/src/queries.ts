// Linear's GraphQL endpoint, the credential storage keys and every query and mutation the plugin sends, each typed
// with the `data` Linear answers it with (types.ts, QueryData).
import type { QueryData } from "./types";

/** Never present at runtime: carries a query's `data` type on its text. */
declare const queryData: unique symbol;
/** A GraphQL document whose `data` is T: the text Linear receives, typed for linearQuery. */
export type Query<T> = string & { readonly [queryData]?: T };
/** The documents of a set of QueryData's names. */
type Queries<Name extends keyof QueryData> = { [K in Name]: Query<QueryData[K]> };

export const API = "https://api.linear.app/graphql";
export const KEY_STORAGE = "enrichlayer.linear.api-key.v1";
export const KEYCHAIN_CREDENTIAL = "macos-keychain:v1";

export const ISSUE_FIELDS =
  "id identifier title url priorityLabel updatedAt sortOrder state { id name type position } team { id key name } project { name } assignee { id displayName } labels(first: 5) { nodes { name } }";

export const QUERIES: Queries<"projectPreview" | "preview" | "viewer" | "assigned" | "workflowStates" | "teamIssues" | "search" | "syncChanges" | "boardPlacement" | "issueComments" | "issue"> = {
  projectPreview: `query ProjectPreview($id: String!) {
    project(id: $id) { name slugId url progress status { name } health lead { displayName } targetDate }
  }`,
  preview: `query IssuePreview($id: String!) {
    issue(id: $id) { identifier title url state { name type } assignee { displayName } }
  }`,
  viewer: `query MirrorViewer { viewer { id } }`,
  assigned: `query Assigned($filter: IssueFilter, $after: String) {
    organization { name }
    viewer {
      id
      displayName
      assignedIssues(first: 100, after: $after, orderBy: updatedAt, filter: $filter) {
        nodes { ${ISSUE_FIELDS} }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`,
  // The viewer's own teams come first in the board switch (User.teams: the teams the user is a member of).
  workflowStates: `query WorkflowStates {
    viewer { teams(first: 100) { nodes { id } } }
    teams(first: 50) {
      nodes {
        id
        name
        key
        states(first: 50) { nodes { id name type position } }
      }
    }
  }`,
  /** One team's issues for its board: the assigned query's fields, page size and order. */
  teamIssues: `query TeamIssues($filter: IssueFilter, $after: String) {
    organization { name }
    viewer { displayName }
    issues(first: 100, after: $after, orderBy: updatedAt, filter: $filter) {
      nodes { ${ISSUE_FIELDS} }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  search: `query Search($term: String!, $filter: IssueFilter, $after: String) {
    organization { name }
    viewer { displayName }
    searchIssues(term: $term, filter: $filter, first: 25, after: $after) {
      nodes { ${ISSUE_FIELDS} }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  /**
   * Every issue in the workspace changed since the last sync, archived ones included, so a saved view
   * can drop what was closed, moved to another team, unassigned or archived (see issueInView).
   */
  syncChanges: `query SyncChanges($since: DateTimeOrDuration!, $after: String) {
    viewer { id }
    issues(first: 25, after: $after, orderBy: updatedAt, includeArchived: true, filter: { updatedAt: { gt: $since } }) {
      nodes { ${ISSUE_FIELDS} archivedAt trashed }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  boardPlacement: `query BoardPlacement($ids: [ID!]!) {
    issues(first: 3, filter: { id: { in: $ids } }) { nodes { id sortOrder state { id name type position } } }
  }`,
  issueComments: `query IssueComments($id: String!, $after: String) {
    issue(id: $id) {
      id
      comments(first: 20, after: $after) {
        nodes { id body createdAt user { displayName } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`,
  issue: `query Issue($id: String!) {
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
  }`,
};

export const MUTATIONS: Queries<"moveCard" | "updateState" | "createIssue" | "addComment"> = {
  moveCard: `mutation MoveBoardCard($id: String!, $input: IssueUpdateInput!) {
    issueUpdate(id: $id, input: $input) { success issue { ${ISSUE_FIELDS} } }
  }`,
  updateState: `mutation UpdateIssueState($id: String!, $stateId: String!) {
    issueUpdate(id: $id, input: { stateId: $stateId }) {
      success
      issue { ${ISSUE_FIELDS} }
    }
  }`,
  createIssue: `mutation CreateIssue($input: IssueCreateInput!) {
    issueCreate(input: $input) { success issue { ${ISSUE_FIELDS} } }
  }`,
  addComment: `mutation AddComment($issueId: String!, $body: String!) {
    commentCreate(input: { issueId: $issueId, body: $body }) { success comment { id body url createdAt } }
  }`,
};

/** The sprint issue's fields (sprint.ts): its text, assignee, and the issues that block it (Linear keeps "A blocked by B"
 * as B's `blocks` relation, so on the sprint issue they are its inverse relations). */
const SPRINT_ISSUE_FIELDS =
  "id identifier title url description assignee { id name displayName } inverseRelations(first: 100) { nodes { id type issue { id identifier } } }";

/** The weekly sprint tracks (sprint.ts): the viewer's teams, a track's week, and the writes of a sprint issue. */
export const SPRINT_QUERIES: Queries<"sprintViewer" | "sprintWeek" | "sprintBlocker" | "updateSprint" | "createSprint" | "addBlocker" | "removeBlocker"> = {
  sprintViewer: `query SprintViewer {
    viewer { id name displayName teamMemberships(first: 100) { nodes { team { id key name } } } }
  }`,
  sprintWeek: `query SprintWeek($teamId: String!, $filter: IssueFilter) {
    team(id: $teamId) {
      id key name
      activeCycle { id startsAt endsAt }
      members(first: 100) { nodes { id name displayName active } }
    }
    issues(first: 100, filter: $filter) { nodes { ${SPRINT_ISSUE_FIELDS} } }
  }`,
  sprintBlocker: `query SprintBlocker($id: String!) { issue(id: $id) { id identifier } }`,
  updateSprint: `mutation UpdateSprint($id: String!, $input: IssueUpdateInput!) {
    issueUpdate(id: $id, input: $input) { success issue { ${SPRINT_ISSUE_FIELDS} } }
  }`,
  createSprint: `mutation CreateSprint($input: IssueCreateInput!) {
    issueCreate(input: $input) { success issue { ${SPRINT_ISSUE_FIELDS} } }
  }`,
  addBlocker: `mutation AddBlocker($input: IssueRelationCreateInput!) {
    issueRelationCreate(input: $input) { success }
  }`,
  removeBlocker: `mutation RemoveBlocker($id: String!) { issueRelationDelete(id: $id) { success } }`,
};

/**
 * What the agent tools read before asking the person: an issue's team states, one user's name, a team's labels (its own
 * and the workspace's, which every team may use) and projects, and the active users. Lists stop at one page.
 */
/** The workspace's URL key and every team's key, which decide whether a bare key in a message is a Linear issue. */
export const TEAM_KEYS: Query<QueryData["teamKeys"]> = `query TeamKeys {
    organization { urlKey }
    teams(first: 250) { nodes { key } }
  }`;

export const AGENT_QUERIES: Queries<"issueTarget" | "user" | "teamLabels" | "teamProjects" | "activeUsers"> = {
  issueTarget: `query IssueTarget($id: String!) {
    issue(id: $id) { id identifier title state { id name } team { id key name states(first: 50) { nodes { id name } } } }
  }`,
  user: `query AssigneeName($id: String!) { user(id: $id) { id displayName active } }`,
  teamLabels: `query TeamLabels($teamId: String!) {
    team(id: $teamId) { id name labels(first: 250) { nodes { id name isGroup parent { name } } pageInfo { hasNextPage } } }
    issueLabels(first: 250, filter: { team: { null: true } }) { nodes { id name isGroup parent { name } } pageInfo { hasNextPage } }
  }`,
  teamProjects: `query TeamProjects($teamId: String!) {
    team(id: $teamId) { id name projects(first: 100) { nodes { id name state } pageInfo { hasNextPage } } }
  }`,
  activeUsers: `query ActiveUsers {
    users(first: 250, filter: { active: { eq: true } }) { nodes { id name displayName } pageInfo { hasNextPage } }
  }`,
};
