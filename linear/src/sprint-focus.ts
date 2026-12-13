// The Sprint Focus bridge Standups links a posted sprint focus through (standard/shared-slots.ts: SPRINT_FOCUS_KEY,
// docs/cross-plugin-contract.md). It runs here, with Linear's own client (the Keychain helper's credential or the
// direct key, whichever this activation holds), so Standups never sees the Linear key and never calls Linear.
//
// It is deliberately narrow: it reads only the signed-in person's own "Sprint focus…" issues in the sprint team's
// cycles, and writes only to one of those issues: the delivered Buzz post's link (an attachment and one short comment,
// each skipped when the link is already there, so an edited post never adds them again), a forward state move, and,
// when asked, the previous sprint's open Sprint Focus issue moved to Done. It never creates an issue, never edits a
// description and never copies the post into Linear (SOP step 4: paste the link, without copying the post).
//
// The slot is filled while Linear has a key and emptied when the key goes or Linear is turned off; either way Standups
// is told with INTEGRATION_CHANGED, and without the slot it works as Buzz only.
import { linearQuery } from "./client";
import { MUTATIONS } from "./queries";
import type { Query } from "./queries";
import type { LinearRuntime } from "./runtime";
import { failureText } from "./runtime";
import { INTEGRATION_CHANGED, SPRINT_FOCUS_KEY } from "./standard/shared-slots";
import type {
  LinearSprintFocusBridge, SprintFocusContext, SprintFocusCycle, SprintFocusIssue, SprintFocusSubmit, SprintFocusSubmitResult,
} from "./standard/shared-slots";

/** The team whose cycles are the sprints, and the title every recurring Sprint Focus issue starts with (ALL-1776). */
export const SPRINT_TEAM_KEY = "ALL";
export const SPRINT_TITLE_PREFIX = "Sprint focus";
/** How far back cycles are read: the previous sprint (to close its issue at kickoff) and on. */
const CYCLES_BACK_MS = 16 * 24 * 3600 * 1000;
/** The words of the comment the link is posted with. */
const COMMENT_LEAD = "Sprint focus post in #team-daily: ";
/** A Buzz message link, as Standups builds it (buzz://message/?channel=…&id=…), and nothing else. */
const BUZZ_MESSAGE_URL = /^buzz:\/\/message\/?\?[A-Za-z0-9=&%._~-]{1,480}$/;
/** State types an open issue is not in. Linear's ALL team has a Duplicate state of its own type, "duplicate". */
const CLOSED_TYPES: ReadonlySet<string> = new Set(["completed", "canceled", "duplicate"]);
/** State types the bridge never writes a link to: an issue closed as canceled or as a duplicate. */
const DISCARDED_TYPES: ReadonlySet<string> = new Set(["canceled", "duplicate"]);

type ContextData = {
  viewer: { id: string; displayName: string };
  teams: { nodes: { id: string; key: string; cycles: { nodes: { id: string; number: number; startsAt: string; endsAt: string }[] } }[] };
  issues: { nodes: { id: string; identifier: string; title: string; url: string; description: string | null; state: { name: string; type: string }; cycle: { id: string } | null }[] };
};
type WorkflowState = { id: string; name: string; type: string; position: number };
/** A cycle as the issue read returns it. */
export type IssueCycle = { id: string; number: number; startsAt: string; endsAt: string };
type IssueData = {
  issue: {
    id: string;
    identifier: string;
    title: string;
    state: WorkflowState;
    assignee: { isMe: boolean } | null;
    team: { key: string; states: { nodes: WorkflowState[] } };
    cycle: IssueCycle | null;
    attachments: { nodes: { url: string }[] };
    comments: { nodes: { body: string }[] };
  } | null;
};

export const SPRINT_QUERIES: Readonly<{ context: Query<ContextData>; issue: Query<IssueData>; attach: Query<{ attachmentCreate: { success: boolean } }> }> = {
  context: `query SprintFocusContext($teamKey: String!, $since: DateTimeOrDuration!, $title: String!) {
    viewer { id displayName }
    teams(first: 1, filter: { key: { eq: $teamKey } }) {
      nodes { id key cycles(first: 8, filter: { endsAt: { gt: $since } }) { nodes { id number startsAt endsAt } } }
    }
    issues(first: 50, filter: {
      team: { key: { eq: $teamKey } }
      assignee: { isMe: { eq: true } }
      title: { startsWithIgnoreCase: $title }
      cycle: { endsAt: { gt: $since } }
    }) { nodes { id identifier title url description state { name type } cycle { id } } }
  }`,
  issue: `query SprintFocusIssue($id: String!) {
    issue(id: $id) {
      id identifier title
      state { id name type position }
      assignee { isMe }
      team { key states(first: 50) { nodes { id name type position } } }
      cycle { id number startsAt endsAt }
      attachments(first: 50) { nodes { url } }
      comments(first: 100) { nodes { body } }
    }
  }`,
  attach: `mutation SprintFocusAttach($input: AttachmentCreateInput!) { attachmentCreate(input: $input) { success } }`,
};

/** Whether a title is a Sprint Focus issue's ("Sprint focus: Name", any case). */
export const isSprintFocusTitle = (title: string) => title.trim().toLowerCase().startsWith(SPRINT_TITLE_PREFIX.toLowerCase());

/** A heading line in a Linear description: Markdown #, or a line that is only bold text. */
const HEADING_LINE = /^\s*(?:#{1,6}\s+\S|[*_]{2}[^*_]+[*_]{2}:?\s*$)/;
const OUTCOME_LINE = /^\s*(?:#{1,6}\s*)?[*_]{0,3}\s*reviewer outcome\s*[*_]{0,3}\s*:?\s*[*_]{0,3}\s*(.*)$/i;
/** Text that only holds the template's place (a dash, TBD, n/a, an HTML comment). */
const placeholder = (text: string) => /^(?:[-*_>•.\s]*|tbd|n\/a|none yet|todo|\(.*\))$/i.test(text.replace(/<!--[\s\S]*?-->/g, "").trim());

/** Whether a description has a "Reviewer outcome" section with something written in it. */
export function hasReviewerOutcome(description: string | null | undefined): boolean {
  if (!description) return false;
  const lines = description.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const match = OUTCOME_LINE.exec(lines[i]);
    if (!match) continue;
    if (!placeholder(match[1])) return true;
    for (let j = i + 1; j < lines.length && !HEADING_LINE.test(lines[j]); j++) if (!placeholder(lines[j])) return true;
  }
  return false;
}

/** The context answer from Linear's data: each cycle by start, with the one open Sprint Focus issue in it, if one. */
export function sprintFocusContext(data: ContextData): SprintFocusContext {
  const team = data.teams.nodes[0];
  const cycles = [...(team?.cycles.nodes ?? [])].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return {
    viewerName: data.viewer.displayName,
    teamKey: team?.key ?? SPRINT_TEAM_KEY,
    cycles: cycles.map((cycle): SprintFocusCycle => {
      // SOP step 4: a Sprint Focus issue canceled as a duplicate is left for the one still open.
      const open = data.issues.nodes.filter((issue) => issue.cycle?.id === cycle.id && isSprintFocusTitle(issue.title) &&
        !CLOSED_TYPES.has(issue.state.type));
      const only = open.length === 1 ? open[0] : undefined;
      const issue: SprintFocusIssue | null = only ? {
        id: only.id, identifier: only.identifier, title: only.title, url: only.url,
        stateName: only.state.name, stateType: only.state.type, reviewerOutcome: hasReviewerOutcome(only.description),
      } : null;
      return { id: cycle.id, number: cycle.number, startsAt: cycle.startsAt, endsAt: cycle.endsAt, issue, ambiguousCount: open.length > 1 ? open.length : 0 };
    }),
  };
}

/** Whether a Buzz message link is already on an issue: attached, or in any comment. */
export const linkedAlready = (issue: NonNullable<IssueData["issue"]>, url: string) =>
  issue.attachments.nodes.some((attachment) => attachment.url === url) || issue.comments.nodes.some((comment) => comment.body.includes(url));

/**
 * The team state named `name` (any case) to move the issue to, if the SOP's flow goes there from where it is: Todo (or
 * any state not yet started) → In Review for a proposal, then → In Progress at kickoff. An issue already started is
 * never moved back to In Review (an edited proposal after kickoff), and a closed issue is never reopened.
 */
export function forwardState(issue: NonNullable<IssueData["issue"]>, name: string): WorkflowState | undefined {
  const target = issue.team.states.nodes.find((state) => state.name.toLowerCase() === name.toLowerCase());
  if (!target || target.id === issue.state.id || CLOSED_TYPES.has(issue.state.type)) return;
  if (name.toLowerCase() === "in review" && issue.state.type === "started") return;
  return target;
}

/** The team's Done state: a completed state named Done, else its first completed state. */
const doneState = (issue: NonNullable<IssueData["issue"]>) => {
  const completed = issue.team.states.nodes.filter((state) => state.type === "completed").sort((a, b) => a.position - b.position);
  return completed.find((state) => state.name.toLowerCase() === "done") ?? completed[0];
};

/** Whether an issue read back is one the bridge may write to: the person's own open-or-not Sprint Focus issue in the team. */
const ownSprintIssue = (issue: IssueData["issue"]): issue is NonNullable<IssueData["issue"]> =>
  !!issue && issue.assignee?.isMe === true && issue.team.key === SPRINT_TEAM_KEY && isSprintFocusTitle(issue.title);

/** Whether a cycle is the one immediately before another: the team's previous cycle number, starting earlier. */
export function immediatelyBefore(previous: IssueCycle | null | undefined, target: IssueCycle | null | undefined): boolean {
  if (!previous || !target || previous.id === target.id) return false;
  return previous.number === target.number - 1 && Date.parse(previous.startsAt) < Date.parse(target.startsAt);
}

/** The error a call made through a bridge from an earlier activation or credential answers. */
const STALE = "Linear was turned off or its key changed. Open the form again.";
/** A mutation's success flag as Linear answers it. */
const succeeded = (payload: { success?: boolean } | null | undefined) => payload?.success === true;

export function registerSprintFocusBridge(rt: LinearRuntime): void {
  let shared: LinearSprintFocusBridge | undefined;
  /** One submission at a time, so two quick edits never both see the link missing. */
  let queue: Promise<unknown> = Promise.resolve();
  /**
   * The bridge's generation: moved on every key change and on deactivation. Each bridge object belongs to one
   * generation and one credential, and checks it before every request and after every answer, so a reference Standups
   * kept, or work still queued, does nothing once Linear is off or its key changed.
   */
  let generation = 0;
  let active = true;

  function makeBridge(own: number, credential: string): LinearSprintFocusBridge {
    const current = () => active && own === generation && rt.auth.key === credential;
    const check = () => { if (!current()) throw new Error(STALE); };
    const read = async <T>(query: Query<T>, variables: object): Promise<T> => {
      check();
      const data = await linearQuery(rt.queryHost, credential, query, variables);
      check();
      return data;
    };

    async function getMySprintFocusContext(): Promise<SprintFocusContext> {
      const data = await read(SPRINT_QUERIES.context, {
        teamKey: SPRINT_TEAM_KEY, title: SPRINT_TITLE_PREFIX, since: new Date(Date.now() - CYCLES_BACK_MS).toISOString(),
      });
      return sprintFocusContext(data);
    }

    async function submit(args: SprintFocusSubmit): Promise<SprintFocusSubmitResult> {
      const { issueId, buzzMessageUrl, targetStateName, closePreviousIssueId } = args;
      if (!current()) return { ok: false, linked: false, error: STALE };
      if (typeof issueId !== "string" || !issueId || typeof buzzMessageUrl !== "string" || !BUZZ_MESSAGE_URL.test(buzzMessageUrl) ||
          (targetStateName !== "In Review" && targetStateName !== "In Progress") ||
          (closePreviousIssueId !== undefined && (typeof closePreviousIssueId !== "string" || closePreviousIssueId === issueId ||
            targetStateName !== "In Progress"))) {
        // Closing the previous sprint's issue belongs to a kickoff only.
        return { ok: false, linked: false, error: "Not a Sprint Focus link request." };
      }
      let identifier: string | undefined;
      let linked = false;
      try {
        const { issue } = await read(SPRINT_QUERIES.issue, { id: issueId });
        if (!ownSprintIssue(issue)) return { ok: false, linked: false, error: "That issue is not your Sprint Focus issue." };
        identifier = issue.identifier;
        if (DISCARDED_TYPES.has(issue.state.type)) return { ok: false, issueIdentifier: identifier, linked: false, error: "That Sprint Focus issue is canceled or a duplicate." };
        // Everything is checked before the first write: the previous issue must be the person's own open Sprint Focus
        // issue in the cycle immediately before this one, never a later or unrelated one.
        let previous: NonNullable<IssueData["issue"]> | undefined;
        if (closePreviousIssueId) {
          const prior = (await read(SPRINT_QUERIES.issue, { id: closePreviousIssueId })).issue;
          if (!ownSprintIssue(prior) || prior.id === issue.id || !immediatelyBefore(prior.cycle, issue.cycle)) {
            return { ok: false, issueIdentifier: identifier, linked: false, error: "The previous issue is not your Sprint Focus issue of the sprint before." };
          }
          if (!CLOSED_TYPES.has(prior.state.type)) previous = prior;
        }
        const already = linkedAlready(issue, buzzMessageUrl);
        if (!already) {
          // The attachment is Linear's own link on the issue; a Linear that refuses this address still gets the comment.
          try {
            await read(SPRINT_QUERIES.attach, { input: { issueId: issue.id, url: buzzMessageUrl, title: "Sprint focus post in #team-daily" } });
          } catch (failure) {
            if (!current()) throw failure;
          }
          const comment = await read(MUTATIONS.addComment, { issueId: issue.id, body: COMMENT_LEAD + buzzMessageUrl });
          if (!succeeded(comment.commentCreate)) throw new Error("Linear did not save the comment with the post's link.");
        }
        linked = true;
        const target = forwardState(issue, targetStateName);
        let movedTo: string | undefined;
        if (target) {
          const moved = await read(MUTATIONS.updateState, { id: issue.id, stateId: target.id });
          if (!succeeded(moved.issueUpdate)) throw new Error("Linear did not move " + issue.identifier + " to " + target.name + ".");
          movedTo = target.name;
        }
        let closedPrevious: string | undefined;
        const done = previous && doneState(previous);
        if (previous && done) {
          const closed = await read(MUTATIONS.updateState, { id: previous.id, stateId: done.id });
          if (!succeeded(closed.issueUpdate)) throw new Error("Linear did not close " + previous.identifier + ".");
          closedPrevious = previous.identifier;
        }
        return { ok: true, issueIdentifier: identifier, linked, alreadyLinked: already, movedTo, closedPrevious };
      } catch (failure) {
        return { ok: false, issueIdentifier: identifier, linked, error: failureText(failure) };
      }
    }

    return Object.freeze({
      getMySprintFocusContext,
      submitSprintFocusLink(args: SprintFocusSubmit) {
        const run = () => submit(args);
        const result = queue.then(run, run);
        queue = result.catch(() => {});
        return result;
      },
    });
  }

  /** Empties the slot (if this activation filled it). */
  function empty() {
    if (!shared) return false;
    if (window[SPRINT_FOCUS_KEY] === shared) delete window[SPRINT_FOCUS_KEY];
    shared = undefined;
    return true;
  }
  /** On every key change: a new generation, so the old bridge goes dead; a new bridge while there is a key. */
  function sync() {
    generation++;
    const emptied = empty();
    if (active && rt.auth.key) window[SPRINT_FOCUS_KEY] = shared = makeBridge(generation, rt.auth.key);
    if (emptied || shared) window.dispatchEvent(new window.Event(INTEGRATION_CHANGED));
  }
  const onKey = () => sync();
  rt.keyListeners.add(onKey);
  rt.ctx.effect?.(() => () => {
    active = false;
    generation++;
    rt.keyListeners.delete(onKey);
    if (empty()) window.dispatchEvent(new window.Event(INTEGRATION_CHANGED));
  });
  sync();
}
