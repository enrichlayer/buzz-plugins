// The Operations views: Fleet (this machine's agent sessions), Dispatch (the task queue and its breaker), Team agents
// (the team's sessions and their conflicts) and Local evidence sessions (Workbench).
import type { FormEvent, ReactElement, ToggleEvent } from "react";
import type { AgentControls } from "./agent-work-controls";
import type { FleetSessions } from "./fleet-sessions";
import type { FieldChangeEvent, FieldInputEvent, TableGroup } from "./elements";
import { ISSUE_ID, OPERATION_ID, workbenchArgs } from "./operations";
import type { DeckParts } from "./parts";
import { matches, stateLabel } from "./parts";
import type { DeckRuntime } from "./runtime";
import type { DispatchSnapshot, DispatchTask, FleetSession, FleetSnapshot, PresenceSession, PresenceSnapshot, WorkbenchSession, WorkbenchSnapshot } from "./types";
import { createChoiceList } from "./standard/choice-list";
import { isFiniteNumber, isOneOf, list } from "./standard/json";
import { formatNumber, number, text, truthy } from "./values";
import type { Feedback, Operation, RunCli, ViewState } from "./view-types";
import { completeWorkbenchList } from "./work";

/** The Dispatch view's props: the dispatch topic with the breaker's state, claims and the breaker, and the task a work
 * item asked for. */
type DispatchProps = {
  data: DispatchSnapshot;
  operation: Operation | null;
  onAccept: (issue: string) => void;
  onBreaker: (action: string) => void;
  feedback: Feedback;
  exactIssue: string | undefined;
};

/** Team sessions grouped by issue (or teammate) and activity, with their conflicts. */
type PresenceGroup = {
  key: string;
  issue: string | undefined;
  who: string | undefined;
  rows: { session: PresenceSession; flags: string[] }[];
  hasConflict: boolean;
  sharedConflict?: string;
};
/** The local evidence sessions view: the workbench topic (absent while it loads) and el-deck workbench commands. */
type WorkbenchProps = {
  data: WorkbenchSnapshot | null | undefined;
  viewState: ViewState;
  inventoryNoticeShown: boolean;
  operation: Operation | null;
  onCli: RunCli;
  feedback: Feedback;
};

/** The Operations views, drawn with the runtime's React and the shared parts. */
export function createOperationsViews(rt: DeckRuntime, ui: DeckParts, { useFleetSessions, FleetSessionLinks, FleetSessionTools }: FleetSessions, { Button }: AgentControls) {
  const { React, h } = rt;
  const ChoiceList = createChoiceList(rt.ctx);
  const { Distribution } = rt.charts;
  const { useEffect, useRef, useState } = React;
  const { IssueLink, Status, Notice, Table, Filter, Time, unavailableNotice, emptyListStatus } = ui;

  function Fleet({ data, operation, onOpen, feedback, viewState }: { data: FleetSnapshot; operation: Operation | null; onOpen: (kind: string, session: FleetSession) => void; feedback: Feedback; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    // Only sessions in Enrich Layer repositories (DEV-16638).
    const { shown: loaded, held } = useFleetSessions(data);
    const sessions = loaded.filter((session) => matches(session, query));
    const active = sessions.filter((session) => session.active);
    const idle = sessions.filter((session) => !session.active);
    const groupUnnamed = (rows: FleetSession[]) => [...rows.filter((row) => row.title || row.linearIssue || row.branch), ...rows.filter((row) => !row.title && !row.linearIssue && !row.branch)
      .sort((a, b) => String(a.cwd || "").localeCompare(String(b.cwd || "")) || String(a.kind || "").localeCompare(String(b.kind || "")))];
    const activeCount = number(data.active) ?? loaded.filter((session) => session.active).length;
    const total = number(data.sessionWindow?.total) ?? number(data.total) ?? loaded.length;
    const windowCount = number(data.sessionWindow?.count) ?? loaded.length;
    const unavailable = data.available === false;
    function sessionRows(rows: FleetSession[]): ReactElement[] {
      return rows.map((session, index) => {
          const title = text(session.title, 500)?.trim();
          const issue = text(session.linearIssue, 100)?.trim();
          const branch = text(session.branch, 300)?.trim();
          const id = typeof session.sessionId === "string" ? session.sessionId : null;
          const harness = text(session.kind, 50);
          const cwd = text(session.cwd, 1000);
          const identity = id ? `#${id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id}` : null;
          const folder = cwd?.split("/").filter(Boolean).pop();
          const name = title || issue || branch || harness || "Unnamed session";
          const metadata = [harness !== name ? harness : null, branch !== name ? branch : null, title && issue && issue !== name ? h(IssueLink, { issue }) : null].filter(Boolean);
          return h("tr", { key: session.sessionId ?? index },
            h("td", null,
              h("span", { className: "el-deck-strong" }, !title && issue ? h(IssueLink, { issue }) : name),
              metadata.length ? h("div", { className: "el-deck-meta" }, metadata.map((item, index) => h(React.Fragment, { key: index },
                index ? " · " : null, item))) : null,
              id ? h("details", null, h("summary", null, "ID ", h("code", null, identity)), h("code", null, id)) : null),
            h("td", { title: cwd ?? "" }, folder ?? "—"),
            h("td", null, h(Time, { value: session.lastActivity })),
            h("td", null, h("div", { className: "el-deck-table-actions" },
              h(FleetSessionLinks, { sessionId: id, name }),
              h(Button, { disabled: operation?.busy, "aria-label": `Open folder for ${id ?? name}`, onClick: () => onOpen("open-cwd", session) }, "Open folder"),
              h(Button, { disabled: operation?.busy, "aria-label": `Reveal transcript for ${id ?? name}`, onClick: () => onOpen("reveal-transcript", session) }, "Transcript"))));
        });
    }
    const groups: TableGroup[] = [
      { id: "active", label: `Active sessions (${formatNumber(active.length)})`, rows: active.length ? sessionRows(groupUnnamed(active)) :
        h("tr", null, h("td", { colSpan: 4, className: "el-deck-meta" }, query.trim() ? "No active sessions match." : "No active sessions were reported.")) },
    ];
    if (idle.length) groups.push({ id: "idle", label: `Idle sessions (${formatNumber(idle.length)})`, rows: sessionRows(groupUnnamed(idle)) });
    return h(React.Fragment, null,
      unavailable ? unavailableNotice("Fleet snapshot unavailable", data.error) : null,
      loaded.length > 0 && h(Distribution, { title: "Activity in loaded sessions", entries: [
        { label: "Active", value: loaded.filter(s => s.active === true).length, tone: "primary" },
        { label: "Idle", value: loaded.filter(s => s.active === false).length, tone: "neutral" },
        ...loaded.some(s => typeof s.active !== "boolean") ? [{ label: "Unreported", value: loaded.filter(s => typeof s.active !== "boolean").length, tone: "warning" }] : [],
      ] }),
      !unavailable || loaded.length ? h("div", { className: "el-deck-toolbar" },
        loaded.length ? h(Filter, { value: query, onChange: setQuery, label: "Filter sessions", placeholder: "Session, issue, branch, or folder…" }) : null,
        h("p", { className: "el-deck-meta" },
          data.sessionWindow?.truncated
            ? `${formatNumber(activeCount)} active · ${formatNumber(windowCount)} of ${formatNumber(total)} sessions loaded. Search covers the loaded sessions.`
            : `${formatNumber(activeCount)} active · ${formatNumber(total)} sessions`,
          viewState !== "current" && data.generatedAt ? h(React.Fragment, null, " · Last observed ", h(Time, { value: data.generatedAt })) : null)) : null,
      h(FleetSessionTools, { held }),
      feedback?.("fleet:*"),
      held && !loaded.length ? null : emptyListStatus(sessions.length, loaded.length, unavailable, "No sessions match this filter.", "No agent sessions are reported."),
      sessions.length ? h(Table, { label: "Fleet sessions", className: "el-deck-fleet", columns: ["Session", "Working folder", "Last activity", "Actions"], groups }) : null);
  }

  function Dispatch({ data, operation, onAccept, onBreaker, feedback, exactIssue }: DispatchProps): ReactElement {
    const [query, setQuery] = useState("");
    const [outcome, setOutcome] = useState("");
    const [historyLimit, setHistoryLimit] = useState(10);
    const loaded = list(data.tasks);
    const tasks = loaded.filter((task) => (!exactIssue || task.issue === exactIssue) && matches(task, query));
    const ready: DispatchTask[] = [], blocked: DispatchTask[] = [], current: DispatchTask[] = [], history: DispatchTask[] = [];
    for (const task of tasks) {
      if (task.status === "queued" && ISSUE_ID.test(task.issue ?? "")) ready.push(task);
      else if (isOneOf(["blocked", "queued"], task.status)) blocked.push(task);
      else if (isOneOf(["done", "completed", "cancelled", "failed"], task.status)) history.push(task);
      else current.push(task);
    }
    const historyRows = history.filter((task) => !outcome || task.status === outcome);
    const running = data.breaker === "running";
    const paused = data.breaker === "paused";
    const unavailable = data.available === false;
    const displayEmpty = !unavailable || loaded.length > 0;
    const columns = ["Issue", "Status", "Harness", "Action"];
    function taskRows(rows: DispatchTask[], claim = false, showAction = true): ReactElement[] {
      return rows.map((task, index) => h("tr", { key: task.id ?? index },
        h("th", { scope: "row" }, h(IssueLink, { issue: task.issue }),
          task.title ? h("div", null, text(task.title, 500)) : null,
          task.repo ? h("div", { className: "el-deck-meta" }, text(task.repo, 300)) : null),
        h("td", null, h(Status, {
          label: task.status === "queued" && !claim ? "Issue ID required" : stateLabel(task.status),
          tone: task.status === "failed" ? "danger" : isOneOf(["blocked", "needs-feedback"], task.status) || !claim && task.status === "queued" ? "warning" : "neutral",
        }), task.status === "blocked" ? h("div", { className: "el-deck-meta" }, text(task.blockedReason ?? task.reason ?? task.detail, 600) || (ISSUE_ID.test(task.issue ?? "") ? null : "No reason reported.")) : null),
        h("td", null, text(task.harness, 50) ?? "—",
          task.who ? h("div", { className: "el-deck-meta" }, text(task.who, 200)) : null),
        showAction ? h("td", null, claim ? h("button", {
          type: "button", disabled: operation?.busy || !running, "aria-label": `Claim task ${task.issue}`, onClick: () => onAccept(task.issue),
        }, operation?.busy && operation.id === task.issue ? "Claiming…" : "Claim task") : null) : null));
    }
    function queueGroup(label: string, rows: DispatchTask[], emptyMessage?: string, claim = false, hint?: string | null): TableGroup {
      return { id: label, label: rows.length ? h(React.Fragment, null, label, " ",
        h("span", { className: "el-deck-count" }, formatNumber(rows.length)),
        hint ? h("span", { className: "el-deck-meta" }, hint) : null) : label,
        rows: rows.length ? taskRows(rows, claim) :
          h("tr", null, h("td", { colSpan: columns.length, className: "el-deck-meta" }, emptyMessage)) };
    }
    const groups = [
      queueGroup("Ready to claim", ready, query.trim() ? "No claimable tasks match this filter." : "No tasks are ready to claim.", true),
      queueGroup("Blocked", blocked, query.trim() ? "No blocked tasks match this filter." : "No tasks are blocked.", false,
        blocked.some((task) => task.status === "blocked" && ISSUE_ID.test(task.issue ?? "") && !text(task.blockedReason ?? task.reason ?? task.detail, 600)) ? "Open the issue when no blocker detail is shown." : null),
    ];
    if (current.length) groups.push(queueGroup("Other current tasks", current));
    return h(React.Fragment, null,
      unavailable ? unavailableNotice("Dispatch queue unavailable", data.error) : null,
      tasks.length > 0 && h(Distribution, { title: query.trim() ? "Matching tasks" : "Loaded dispatch tasks", entries: [
        { label: "Ready", value: ready.length, tone: "primary" }, { label: "Blocked", value: blocked.length, tone: "warning" },
        { label: "Other current", value: current.length, tone: "info" }, { label: "History", value: history.length, tone: "neutral" },
      ] }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter dispatch tasks", placeholder: "Issue, repository, or harness…" }),
        h(Status, { label: running ? "Queue running" : paused ? "Queue paused" : "Queue status unknown", tone: running ? "positive" : "warning" })) : null,
      ready.length && !running ? h("p", { className: "el-deck-meta" }, paused
        ? "Global dispatch is paused. Resume it in Global dispatch controls to claim tasks."
        : "Refresh to verify dispatch before claiming tasks.") : null,
      operation?.kind === "accept" ? feedback?.(operation.id) : null,
      displayEmpty ? h(Table, { responsiveRows: true, label: "Dispatch queue", columns, groups, className: "el-deck-dispatch" }) : null,
      h("section", { className: "el-deck-section" },
        h("h2", { "data-el-section-title": "" }, "Global dispatch controls"),
        h("p", { className: "el-deck-meta" }, "Pausing prevents new claims across the entire queue."),
        h("div", { className: "el-deck-row-actions" },
          !loaded.length ? h(Status, { label: running ? "Running" : paused ? "Paused" : "Queue status unknown", tone: running ? "positive" : "warning" }) : null,
          running || paused ? h("button", {
            type: "button", className: running ? "el-deck-danger" : "el-deck-positive", disabled: operation?.busy,
            onClick: () => onBreaker(running ? "abort" : "resume"),
          }, running ? "Pause all dispatch claims" : "Resume dispatch claims") : h("span", { className: "el-deck-meta" }, "Refresh to verify dispatch before changing it.")),
        feedback?.("dispatch-abort", "dispatch-resume")),
      history.length ? h("details", { open: query.trim() ? true : undefined },
        h("summary", null, `Task history (${formatNumber(history.length)})`),
        h("div", { className: "el-deck-toolbar" },
          h("label", null, "Outcome ", h(ChoiceList, { label: "Outcome", captioned: true, value: outcome, onValueChange: (next) => { setOutcome(next); setHistoryLimit(10); },
            options: [{ value: "", label: "All outcomes" }, ...[...new Set(history.flatMap((row) => row.status ? [row.status] : []))].sort().map((status) => ({ value: status, label: stateLabel(status) }))] })),
          h("span", { className: "el-deck-meta" }, `${Math.min(historyRows.length, historyLimit)} of ${historyRows.length} matching tasks`)),
        h(Table, { label: "Task history", columns: columns.slice(0, -1), className: "el-deck-dispatch el-deck-dispatch-history" }, taskRows(historyRows.slice(0, historyLimit), false, false)),
        historyRows.length > historyLimit ? h("button", { type: "button", onClick: () => setHistoryLimit((n) => n + 10) }, "Show more history") : null) : null);
  }
  function Presence({ data }: { data: PresenceSnapshot }): ReactElement {
    const [query, setQuery] = useState("");
    const loaded = list(data.sessions);
    const sessions = loaded.filter((session) => matches(session, query));
    const identityCollisions = list(data.collisions).length;
    const issueOverlaps = list(data.issueOverlaps).length;
    const worktreeCollisions = loaded.filter((session) => session.worktreeCollision).length;
    const hasConflicts = identityCollisions || issueOverlaps || worktreeCollisions || loaded.some((session) => session.collision || session.issueOverlap);
    const unavailable = data.available === false;
    const groups = new Map<string, PresenceGroup>();
    const idle = (session: PresenceSession) => session.status?.toLowerCase() === "idle";
    const activeTeammates = new Set(loaded.filter((row) => !idle(row) && row.who).map((row) => row.who)).size;
    const checked = Array.isArray(data.collisions) && Array.isArray(data.issueOverlaps) || loaded.some((row) => typeof row.collision === "boolean");
    function flags(session: PresenceSession) {
      return [
        session.collision ? "Identity collision" : null,
        session.issueOverlap ? "Issue overlap" : null,
        session.worktreeCollision ? "Worktree collision" : null,
      ].filter(truthy);
    }
    for (const session of sessions) {
      const issue = text(session.linearIssue, 100)?.trim();
      const who = text(session.who, 200)?.trim();
      const key = `${issue ? `issue:${issue}` : `teammate:${who ?? ""}`}:${idle(session) ? "idle" : "active"}`;
      if (!groups.has(key)) groups.set(key, { key, issue, who, rows: [], hasConflict: false });
      const group = groups.get(key);
      if (!group) continue;
      const sessionFlags = flags(session);
      group.rows.push({ session, flags: sessionFlags });
      group.hasConflict ||= sessionFlags.length > 0;
    }
    const grouped = [...groups.values()];
    for (const group of grouped) {
      const flags = group.rows[0].flags.join(" · ");
      if (flags && group.rows.length > 1 && group.rows.every((row) => row.flags.join(" · ") === flags)) group.sharedConflict = flags;
    }
    function sessionTable(label: string, tableGroups: PresenceGroup[]): ReactElement {
      const showConflicts = tableGroups.some((group) => group.hasConflict && !group.sharedConflict);
      return h(Table, { label, responsiveRows: true, columns: showConflicts ? ["Session", "Branch", "State", "Conflicts"] : ["Session", "Branch", "State"],
        groups: tableGroups.map((group) => ({
          id: group.key,
          label: h(React.Fragment, null, group.issue ? h(IssueLink, { issue: group.issue }) : group.who || "Unknown teammate", " ",
            h("span", { className: "el-deck-count" }, formatNumber(group.rows.length)),
            group.sharedConflict ? h("div", null, h(Status, { label: group.sharedConflict, tone: "warning" })) : null),
          rows: group.rows.sort((a, b) => b.flags.length - a.flags.length).map(({ session, flags: sessionFlags }, index) => {
            const harness = text(session.harness, 50) ?? "Unknown harness";
            const id = text(session.sessionId, 200);
            return h("tr", { key: id ?? index },
              h("th", { scope: "row", title: id ?? undefined },
                group.issue ? text(session.who, 200) ?? "Unknown teammate" : harness,
                group.issue ? h("div", { className: "el-deck-meta" }, harness) :
                  id ? h("div", { className: "el-deck-meta" }, id.length > 14 ? id.slice(0, 8) + "…" + id.slice(-4) : id) : null),
              h("td", null, text(session.branch, 300) ?? "—"),
              h("td", null, stateLabel(session.status)),
              showConflicts ? h("td", null, group.sharedConflict ? null : sessionFlags.length ? h(Status, { label: sessionFlags.join(" · "), tone: "warning" }) : "—") : null);
          }),
        })),
      });
    }
    const conflicts = grouped.filter((group) => group.hasConflict);
    const other = grouped.filter((group) => !group.hasConflict && !idle(group.rows[0].session));
    const idleGroups = grouped.filter((group) => !group.hasConflict && idle(group.rows[0].session));
    const conflictSummary = [
      identityCollisions ? `${formatNumber(identityCollisions)} identity ${identityCollisions === 1 ? "collision" : "collisions"}` : null,
      issueOverlaps ? `${formatNumber(issueOverlaps)} issue ${issueOverlaps === 1 ? "overlap" : "overlaps"}` : null,
      worktreeCollisions ? `${formatNumber(worktreeCollisions)} ${worktreeCollisions === 1 ? "session" : "sessions"} with worktree collisions` : null,
    ].filter(Boolean).join(" · ");
    return h(React.Fragment, null,
      unavailable ? unavailableNotice("Team presence unavailable", data.error) : null,
      grouped.length > 0 && h(Distribution, { title: query.trim() ? "Matching team sessions" : "Loaded team sessions", entries: [
        { label: "Need coordination", value: conflicts.reduce((sum, group) => sum + group.rows.length, 0), tone: "warning" },
        { label: "Active", value: other.reduce((sum, group) => sum + group.rows.length, 0), tone: "primary" },
        { label: "Idle", value: idleGroups.reduce((sum, group) => sum + group.rows.length, 0), tone: "neutral" },
      ] }),
      hasConflicts ? h(Status, { label: conflictSummary || "Conflicts reported", tone: "warning" })
        : !unavailable && loaded.length ? h("p", { className: "el-deck-meta" }, checked ? "No conflicts reported." : "Conflict coverage unknown.") : null,
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter team agents", placeholder: "Teammate, issue, or branch…" }),
        h("p", { className: "el-deck-meta" }, `${activeTeammates} active ${activeTeammates === 1 ? "teammate" : "teammates"} · ${formatNumber(loaded.length)} loaded ${loaded.length === 1 ? "session" : "sessions"}`)) : null,
      conflicts.length ? h("section", { className: "el-deck-section" }, h("h2", null, "Needs coordination"), sessionTable("Team sessions needing coordination", conflicts)) : null,
      other.length ? h("section", { className: "el-deck-section" }, h("h2", null, conflicts.length ? "Other active sessions" : "Active sessions"),
        sessionTable("Active team sessions", other)) : null,
      idleGroups.length ? h("details", { open: query.trim() ? true : undefined }, h("summary", null, `Idle sessions (${idleGroups.reduce((total, group) => total + group.rows.length, 0)})`),
        sessionTable("Idle team sessions", idleGroups)) : null,
      emptyListStatus(sessions.length, loaded.length, unavailable, "No sessions match this filter.", "No active team sessions."));
  }
  function Workbench({ data, viewState, inventoryNoticeShown, operation, onCli, feedback }: WorkbenchProps): ReactElement {
    const available = data?.available !== false && Array.isArray(data?.sessions);
    const sessions = available ? data.sessions.filter((row): row is WorkbenchSession => typeof row?.id === "string" && OPERATION_ID.test(row.id)) : [];
    const isActive = (row: WorkbenchSession) => row.state === "live";
    const active = sessions.filter(isActive);
    const [filter, setFilter] = useState("active");
    const [issue, setIssue] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [lastState, setLastState] = useState<string | null>(null);
    const [command, setCommand] = useState("");
    const [submissionIssue, setSubmissionIssue] = useState("");
    const [summary, setSummary] = useState("");
    const [conclusion, setConclusion] = useState("");
    const [artifacts, setArtifacts] = useState("");
    const [postLinear, setPostLinear] = useState(false);
    const [exactId, setExactId] = useState("");
    const [showFinalize, setShowFinalize] = useState(false);
    const actionsTitle = useRef<HTMLHeadingElement>(null);
    useEffect(() => { if (sessionId) actionsTitle.current?.focus(); }, [sessionId]);
    const selected = sessions.find((row) => row.id === sessionId);
    useEffect(() => { if (selected?.state) setLastState(selected.state); }, [selected?.state]);
    const sessionState = selected?.state ?? lastState;
    const expired = sessionState === "expired";
    const complete = available && completeWorkbenchList(data, sessions.length);
    const current = viewState === "current";
    const empty = complete && sessions.length === 0;
    const metrics = available && sessions.length && sessions.every((row) => row.inventoryAvailable !== false) ? [
      number(data.bytes) !== null && number(data.maxBytes) !== null ? `${storage(data.bytes)} of ${storage(data.maxBytes)} used` : null,
      (number(data.quotaPressured) ?? 0) > 0 ? `${formatNumber(data.quotaPressured)} near quota` : null,
      number(data.artifacts) !== null ? `${formatNumber(data.artifacts)} artifacts` : null,
      number(data.promotedArtifacts) !== null ? `${formatNumber(data.promotedArtifacts)} promoted` : null,
    ].filter(Boolean).join(" · ") : "";
    const rows = filter === "active" ? active : [...active, ...sessions.filter((row) => !isActive(row))];
    const shortId = (id: string) => id.length > 16 ? id.slice(0, 11) + "…" + id.slice(-4) : id;
    function storage(value: unknown) {
      if (!isFiniteNumber(value)) return "—";
      const unit: [string, number] = value >= 1_048_576 ? ["MiB", 1_048_576] : value >= 1024 ? ["KiB", 1024] : ["B", 1];
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value / unit[1]) + " " + unit[0];
    }
    function select(id: string, relatedIssue?: string) {
      if (id === sessionId) return;
      setSessionId(id);
      setLastState(sessions.find((row) => row.id === id)?.state ?? null);
      setCommand("");
      setSubmissionIssue(ISSUE_ID.test(relatedIssue ?? "") ? relatedIssue ?? "" : "");
      setSummary("");
      setConclusion("");
      setArtifacts("");
      setPostLinear(false);
      setShowFinalize(false);
    }
    function finalize(event: FormEvent) {
      event.preventDefault();
      if (!sessionId || expired || sessionState === "locked" || !ISSUE_ID.test(submissionIssue) || !summary.trim() || !conclusion.trim()) return;
      const submission = { summary: summary.trim(), conclusion: conclusion.trim(), issue: submissionIssue,
        artifactIds: artifacts.split(/[\s,]+/).filter(Boolean) };
      void onCli(`finalize:${sessionId}`, `Finalize ${sessionId}`, workbenchArgs("finalize", { session: sessionId, submission, postLinear }), JSON.stringify(submission));
    }
    return h(React.Fragment, null,
      !available && !inventoryNoticeShown && viewState !== "refreshing" ? h(Notice, { title: "Workbench inventory is unavailable", tone: "danger" },
        h("p", null, "Refresh to retry the session list. You can still create a session or enter its exact ID.")) : null,
      available && !empty ? h("div", { className: "el-deck-toolbar" },
        h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workbench sessions" },
          ([["active", "Active sessions", data.live], ["all", "All sessions", data.total]] satisfies [string, string, unknown][]).map(([id, label, count]) =>
            h("button", { type: "button", key: id, "aria-pressed": filter === id, onClick: () => setFilter(id) },
              number(count) !== null ? `${label} (${formatNumber(count)})` : label))),
        metrics ? h("details", null, h("summary", null, "Storage and promotion totals"), h("span", { className: "el-deck-meta" }, metrics)) : null) : null,
      rows.length ? h("div", { className: "el-deck-session-list" }, h(Table, { label: "Workbench session inventory", columns: ["Issue / session", "State", { label: "Storage", numeric: true }, { label: "Artifacts promoted", numeric: true }, "Action"] },
        rows.map((row) => h("tr", { key: row.id, "data-selected": sessionId === row.id },
          h("td", null, row.issue ? h(IssueLink, { issue: row.issue }) : row.inventoryAvailable === false ? "Issue unknown" : "Unlinked session",
            h("div", { className: "el-deck-meta el-deck-id", title: row.id }, shortId(row.id))),
          h("td", null, h(Status, { label: text(row.state, 50) ?? "Unknown", tone: isActive(row) && current ? "positive" : "neutral" })),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Storage "), row.inventoryAvailable === false ? "Unknown" : `${storage(row.bytes)} / ${storage(row.maxBytes)}`),
          h("td", null, h("span", { className: "el-deck-session-cell-label", "aria-hidden": true }, "Artifacts promoted "), row.inventoryAvailable === false ? "Unknown" : `${formatNumber(row.promotedArtifactCount)} of ${formatNumber(row.artifactCount)}`),
          h("td", null, h("button", { type: "button", disabled: operation?.busy, "aria-pressed": sessionId === row.id,
            "aria-label": `View session ${row.id}`, onClick: () => select(row.id, row.issue) }, sessionId === row.id ? "Selected" : "View session"))))))
        : available && !complete ? h("p", { role: "status" }, "The session list is incomplete. Refresh to check the inventory.")
        : available && !empty ? h("p", { role: "status" },
          current ? "No active sessions. " : "No active sessions in the last observation. ",
          h("button", { type: "button", className: "el-deck-quiet", onClick: () => setFilter("all") }, `View ${sessions.length} earlier ${sessions.length === 1 ? "session" : "sessions"}`)) : null,
      sessionId ? h("section", { className: "el-deck-section" },
        h("h2", { ref: actionsTitle, tabIndex: -1, "data-el-section-title": "" }, "Session actions"),
        h("p", null, selected?.issue ? h(IssueLink, { issue: selected.issue }) : "Selected session"),
        h("p", { className: "el-deck-meta" }, h("code", null, sessionId)),
        !selected ? h("p", { className: "el-deck-meta" }, "This ID is outside the visible inventory. Inspect the session to check its details.") :
          !current ? h("p", { className: "el-deck-meta" }, "The session state comes from the last observation. Inspect it for current details.") : null,
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: operation?.busy,
            onClick: () => onCli(`inspect:${sessionId}`, `Inspect ${sessionId}`, workbenchArgs("inspect", { session: sessionId })) }, "Inspect session"),
          h("button", { type: "button", className: "el-deck-quiet", disabled: operation?.busy, onClick: () => select("") }, "Clear selection")),
        expired ? h("p", { className: "el-deck-meta" }, "This session has expired. Inspect its saved evidence.") :
        sessionState === "locked" ? h("p", { className: "el-deck-meta" }, "This session was locked at the last check. Refresh after the current operation finishes.") : h(React.Fragment, null,
          h("textarea", { "aria-label": "Workbench command", rows: 3, value: command, onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => setCommand(event.target.value), placeholder: "Enter a command for this session" }),
          h("p", { className: "el-deck-meta" }, "Workbench commands use a constrained shell. Direct network, Python, and JavaScript evaluation are disabled."),
          h("button", { type: "button", disabled: operation?.busy || !command.trim(),
            onClick: () => onCli(`exec:${sessionId}`, `Execute in ${sessionId}`, workbenchArgs("exec", { session: sessionId, command })) }, "Run command"),
          h("details", { open: showFinalize, onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setShowFinalize(event.currentTarget.open) },
            h("summary", null, "Finalize evidence"),
            h("form", { onSubmit: finalize },
              h("input", { "aria-label": "Finalization issue", required: true, "aria-invalid": Boolean(submissionIssue && !ISSUE_ID.test(submissionIssue)), placeholder: "DEV-123", value: submissionIssue, onInput: (event: FieldInputEvent<HTMLInputElement>) => setSubmissionIssue(event.target.value) }),
              submissionIssue && !ISSUE_ID.test(submissionIssue) ? h("p", { role: "status" }, "Enter an issue ID such as DEV-123.") : null,
              h("input", { "aria-label": "Workbench summary", required: true, value: summary, onInput: (event: FieldInputEvent<HTMLInputElement>) => setSummary(event.target.value) }),
              h("textarea", { "aria-label": "Workbench conclusion", required: true, rows: 4, value: conclusion, onInput: (event: FieldInputEvent<HTMLTextAreaElement>) => setConclusion(event.target.value) }),
              h("input", { "aria-label": "Workbench artifact IDs", placeholder: "Comma-separated IDs", value: artifacts, onInput: (event: FieldInputEvent<HTMLInputElement>) => setArtifacts(event.target.value) }),
              h("label", null, h("input", { type: "checkbox", checked: postLinear, onChange: (event: FieldChangeEvent<HTMLInputElement>) => setPostLinear(event.target.checked) }), " Post the validated conclusion to Linear"),
              h("div", { className: "el-deck-row-actions" }, h("button", { type: "submit",
                disabled: operation?.busy || !summary.trim() || !conclusion.trim() || !ISSUE_ID.test(submissionIssue) }, "Finalize evidence")))))) : null,
      feedback?.("inspect:*", "exec:*", "finalize:*"),
      h("section", { className: "el-deck-section" },
        h("h2", null, empty ? (current ? "No workbench sessions yet" : "No sessions in the last observation") : "Create a workbench session"),
        h("p", { className: "el-deck-meta" }, "Run commands and save evidence in a local session. Add a Linear issue to link it to the work."),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const value = issue.trim();
          if (!value || ISSUE_ID.test(value)) void onCli("workbench-create", "Create workbench", workbenchArgs("create", { issue: value || undefined }));
        } },
          h("input", { "aria-label": "Linear issue (optional)", placeholder: "DEV-123", value: issue, onInput: (event: FieldInputEvent<HTMLInputElement>) => setIssue(event.target.value) }),
          h("button", { type: "submit", className: "el-deck-strong", disabled: operation?.busy || Boolean(issue.trim() && !ISSUE_ID.test(issue.trim())) }, "Create local session")),
        feedback?.("workbench-create")),
      h("details", null, h("summary", null, "Find by exact session ID"),
        h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
          event.preventDefault();
          const id = exactId.trim();
          if (OPERATION_ID.test(id)) select(id, sessions.find((row) => row.id === id)?.issue);
        } },
          h("input", { "aria-label": "Workbench session ID", value: exactId, onInput: (event: FieldInputEvent<HTMLInputElement>) => setExactId(event.target.value) }),
          h("button", { type: "submit", disabled: operation?.busy || !OPERATION_ID.test(exactId.trim()) }, "Select exact session"))),
      h("details", null, h("summary", null, "Session maintenance"),
        h("p", { className: "el-deck-meta" }, "Collect sessions that have expired according to Workbench retention."),
        h("button", { type: "button", disabled: operation?.busy, onClick: () => onCli("workbench-gc", "Collect expired workbenches", workbenchArgs("gc")) }, "Collect expired sessions")),
      feedback?.("workbench-gc"));
  }

  return { Fleet, Dispatch, Presence, Workbench };
}
