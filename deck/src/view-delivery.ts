// The Delivery views: Merge requests and Pipelines of the chosen GitLab project, Checks (the default branch's commits
// and their pipelines), Workflows (runs, decisions and definitions) and Visual evidence.
import type { ReactElement, ReactNode } from "react";
import { CHECK_KINDS, checkKind, checksSummary, commitHasFailure, downstreamFailed, downstreamOf } from "./checks";
import type { ActionPayload, SidecarFrame } from "./controller";
import type { FieldChangeEvent } from "./elements";
import { OPERATION_ID, workflowArgs } from "./operations";
import type { DeckParts } from "./parts";
import { distributionByState, matches, stateLabel } from "./parts";
import type { DeckRuntime } from "./runtime";
import { formatDuration, formatSeconds, formatTime } from "./time";
import type { ChecksSnapshot, Commit, DownstreamPipeline, MergeRequestsSnapshot, Pipeline, PipelineJob, PipelinesSnapshot, VisualEvidenceSnapshot, WorkflowDefinition, WorkflowRun, WorkflowsSnapshot } from "./types";
import { formatNumber, isOneOf, list, number, text, truthy } from "./values";
import type { Feedback, Operation, RunCli, ViewState } from "./view-types";

const httpsUrl = (value: string | null | undefined) => /^https:\/\//.test(value ?? "") ? value : null;
/** A commit's row of the Checks view: open or closed, filtered to failures or not. */
type CheckCommitProps = { commit: Commit; open: boolean; onToggle: () => void; failedOnly: boolean; regionId: string; missingPipelineLabel: string };

/** The Visual evidence view's props: the visualEvidence topic and its review actions (legacy sidecar actions). */
type VisualEvidenceProps = {
  data: VisualEvidenceSnapshot;
  operation: Operation | null;
  onAction: (action: string, label: string, payload: ActionPayload) => Promise<SidecarFrame | null>;
  viewState: ViewState;
  feedback: Feedback;
};
/** The Workflows view's props: the workflows topic, el-deck workflow commands, and the run a work item asked for. */
type WorkflowsProps = { data: WorkflowsSnapshot; operation: Operation | null; onCli: RunCli; feedback: Feedback; exactRun: string | undefined };

/** The Delivery views, drawn with the runtime's React and the shared parts. */
export function createDeliveryViews(rt: DeckRuntime, ui: DeckParts) {
  const { React, h } = rt;
  const { Distribution } = rt.charts;
  const { useRef, useState } = React;
  const { Status, Notice, Table, Filter, Time } = ui;

  function Mrs({ data, viewState }: { data: MergeRequestsSnapshot; viewState: ViewState }): ReactElement | null {
    const [query, setQuery] = useState("");
    const loaded = list(data.mrs);
    const mrs = loaded.filter((mr) => matches(mr, query));
    const showReview = mrs.some((mr) => mr.draft || text(mr.reviewState, 100));
    const repo = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    if (!repo && !unavailable && !loaded.length) return null;
    return h("section", { className: "el-deck-section", "aria-label": "Project merge requests" },
      repo ? h("p", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, repo)) : null,
      unavailable ? h(Notice, { title: "Merge requests unavailable", tone: "danger" }, error) : null,
      showReview && mrs.length > 1 && h(Distribution, { title: query.trim() ? "Matching review states" : "Loaded review states",
        entries: distributionByState(mrs, mr => mr.draft ? "draft" : mr.reviewState) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter open merge requests", placeholder: "Search this project’s loaded rows…" }),
        h("p", { className: "el-deck-meta" }, `${formatNumber(loaded.length)} open`)) : null,
      mrs.length && !showReview ? h("p", { className: "el-deck-meta" }, "No review state reported for these merge requests.") : null,
      mrs.length ? h(Table, { responsiveRows: true, label: "Open merge requests", className: "el-deck-project-list", columns: showReview ? ["Merge request", "Review", "Updated"] : ["Merge request", "Updated"] },
        mrs.map((mr, index) => {
          const id = mr.iid == null ? null : `!${mr.iid}`;
          const title = [text(mr.title, 500) ?? "Untitled merge request", id].filter(Boolean).join(" · ");
          return h("tr", { key: mr.iid ?? index },
            h("td", null,
              /^https:\/\//.test(mr.webUrl ?? "") ? h("a", { className: "el-deck-strong", href: mr.webUrl, target: "_blank", rel: "noreferrer" }, title) : h("span", { className: "el-deck-strong" }, title),
              mr.author || mr.sourceBranch ? h("details", null, h("summary", null, "Author and source branch"),
                mr.author ? h("div", null, text(mr.author, 200)) : null, mr.sourceBranch ? h("code", null, text(mr.sourceBranch, 300)) : null) : null),
            showReview ? h("td", null, mr.draft ? h(Status, { label: "Draft" }) : text(mr.reviewState, 100) ?? "Not reported") : null,
            h("td", null, h(Time, { value: mr.updatedAt })));
        })) : loaded.length ? h("p", { role: "status" }, "No merge requests match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no open merge requests.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "This project has no open merge requests.") : null);
  }

  function Pipelines({ data, viewState }: { data: PipelinesSnapshot; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    const loaded = list(data.pipelines);
    const rows = loaded.filter((pipeline) => matches(pipeline, query));
    const showDuration = rows.some((row) => row.stuck || number(row.durationMs) !== null);
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const unavailable = data.available === false || Boolean(error);
    return h(React.Fragment, null,
      h("div", { className: "el-deck-section" },
        project ? h("div", { className: "el-deck-meta" }, "GitLab project ", h("strong", null, project)) : null,
        unavailable ? h(Notice, { title: "Pipelines unavailable", tone: "danger" }, error)
          : h("p", { className: "el-deck-meta" }, "Recent pipelines across branches and tags.")),
      rows.length > 0 && h(Distribution, { title: query.trim() ? "Matching pipeline results" : "Loaded pipeline results",
        entries: distributionByState(rows, pipeline => pipeline.status) }),
      loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter loaded pipelines" })) : null,
      rows.length ? h(Table, { responsiveRows: true, label: "Pipelines", className: "el-deck-project-list", columns: showDuration ? ["Pipeline", "Status", "Source", "Duration"] : ["Pipeline", "Status", "Source"] },
        rows.map((pipeline, index) => {
          const id = number(pipeline.id) ?? text(pipeline.id, 100);
          const label = id == null ? "Open pipeline" : `#${id}`;
          const ref = text(pipeline.ref, 500);
          const mr = /^refs\/merge-requests\/(\d+)\/(?:head|merge)$/.exec(ref ?? "");
          const tone = isOneOf(["failed", "canceled"], pipeline.status) ? "danger" : pipeline.status === "success" ? "positive" : "neutral";
          return h("tr", { key: pipeline.id ?? index },
            h("td", { className: "el-deck-id" }, /^https:\/\//.test(pipeline.webUrl ?? "") ? h("a", { href: pipeline.webUrl, target: "_blank", rel: "noreferrer" }, label) : id == null ? "—" : label),
            h("td", null, h(Status, { label: text(pipeline.status, 100) ?? "Unknown", tone }), text(pipeline.failedJob ?? pipeline.runningJob, 300) ? h("div", null, text(pipeline.failedJob ?? pipeline.runningJob, 300)) : null),
            h("td", null, mr ? h(React.Fragment, null, `Merge request !${mr[1]}`, h("details", { className: "el-deck-ref" }, h("summary", null, "Raw ref"), h("code", null, ref))) : ref ?? "—"),
            showDuration ? h("td", null, pipeline.stuck ? `Stuck · ${formatDuration(pipeline.stuckMs)}` : number(pipeline.durationMs) !== null ? formatDuration(pipeline.durationMs) : "—") : null);
        })) : loaded.length ? h("p", { role: "status" }, "No pipelines match this filter.")
        : viewState === "stale" ? h("p", { role: "status" }, "The last observation contained no pipelines.")
        : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, "No pipelines were reported for this project.") : null);
  }
  // Each status has its own outline as well as its own colour.
  const checkShapes: Readonly<Record<string, () => ReactElement[]>> = {
    success: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5 8.3l2.1 2.1L11 6" })],
    failed: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" })],
    running: () => [h("path", { key: "arc", d: "M8 1.5a6.5 6.5 0 1 1-6.5 6.5" }), h("circle", { key: "dot", cx: 8, cy: 8, r: 2.2, fill: "currentColor", stroke: "none" })],
    pending: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5, strokeDasharray: "2 2.4" })],
    canceled: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M3.5 12.5l9-9" })],
    manual: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("path", { key: "mark", d: "M6.6 5.3v5.4L11 8z", fill: "currentColor" })],
    skipped: () => [h("path", { key: "mark", d: "M3 4l4 4-4 4M9 4l4 4-4 4" })],
    unknown: () => [h("circle", { key: "ring", cx: 8, cy: 8, r: 6.5 }), h("circle", { key: "dot", cx: 8, cy: 8, r: 1, fill: "currentColor" })],
  };
  function CheckIcon({ status, label }: { status: unknown; label?: string | undefined }): ReactElement {
    const kind = checkKind(status);
    const name = label ?? CHECK_KINDS[kind][0];
    return h("svg", { className: "el-checks-icon", "data-check": kind, role: "img", "aria-label": name, width: 16, height: 16, viewBox: "0 0 16 16",
      fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, h("title", null, name), checkShapes[kind]());
  }
  function CheckJob({ job }: { job: PipelineJob }): ReactElement {
    const name = text(job.name, 300) ?? "Unnamed job";
    const failed = job.status === "failed";
    const reason = failed ? text(job.failureReason, 200) : null;
    const duration = formatSeconds(job.duration);
    const url = httpsUrl(job.webUrl);
    return h("li", { className: "el-checks-job" },
      h(CheckIcon, { status: job.status }),
      h("span", { className: "el-checks-name" }, name),
      reason ? h("code", { className: "el-checks-reason" }, reason) : null,
      failed && job.allowFailure ? h("span", { className: "el-deck-meta" }, "allowed to fail") : null,
      duration ? h("span", { className: "el-deck-meta" }, duration) : null,
      url ? h("a", { href: url, target: "_blank", rel: "noreferrer", "aria-label": `Log for ${name}` }, "Log") : null);
  }
  function CheckStages({ stages, downstream = [], failedOnly, heading = "h3" }: { stages: Pipeline["stages"]; downstream?: DownstreamPipeline[]; failedOnly: boolean; heading?: string }): ReactNode[] {
    const placed = new Set(list(stages).map((stage) => stage?.name));
    // A downstream pipeline whose stage was not reported still has to appear.
    const groups = [...list(stages), ...[...new Set(downstream.map((entry) => entry.stage))].filter((name) => !placed.has(name)).map((name) => ({ name, jobs: [] }))];
    return groups.map((stage, index) => {
      const jobs = list(stage?.jobs).filter((job) => job && (!failedOnly || job.status === "failed"));
      const triggered = downstream.filter((entry) => entry.stage === stage?.name && (!failedOnly || downstreamFailed(entry)));
      if (!jobs.length && !triggered.length) return null;
      return h("section", { key: `${stage.name}:${index}`, className: "el-checks-stage" },
        h(heading, null, text(stage.name, 200) ?? "Stage"),
        jobs.length ? h("ul", { className: "el-checks-jobs" }, jobs.map((job, jobIndex) => h(CheckJob, { key: job.id ?? jobIndex, job }))) : null,
        triggered.map((entry, entryIndex) => h(CheckDownstream, { key: `${entry.name}:${entryIndex}`, entry, failedOnly })));
    });
  }
  function CheckDownstream({ entry, failedOnly }: { entry: DownstreamPipeline; failedOnly: boolean }): ReactElement {
    const name = text(entry.name, 300) ?? "Downstream pipeline";
    const target = entry.pipeline;
    const url = httpsUrl(target?.webUrl);
    const reason = entry.status === "failed" ? text(entry.failureReason, 200) : null;
    const error = text(entry.error, 500);
    return h("div", { className: "el-checks-downstream", role: "group", "aria-label": `Downstream pipeline ${name}` },
      h("div", { className: "el-checks-job" },
        h(CheckIcon, { status: target?.status ?? entry.status }),
        h("strong", { className: "el-checks-name" }, name),
        target ? url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${target.id}`) : h("span", { className: "el-deck-meta" }, `Pipeline #${target.id}`)
          : h("span", { className: "el-deck-meta" }, "No downstream pipeline was started"),
        reason ? h("code", { className: "el-checks-reason" }, reason) : null),
      error ? h("p", { className: "el-checks-error", role: "status" }, `This pipeline’s jobs could not be read: ${error}`) : null,
      target?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
      target ? h(CheckStages, { stages: target.stages, failedOnly, heading: "h4" }) : null);
  }
  function CheckCommit({ commit, open, onToggle, failedOnly, regionId, missingPipelineLabel }: CheckCommitProps): ReactElement {
    const pipeline = commit.pipeline;
    const title = text(commit.title, 300) ?? "Untitled commit";
    const author = text(pipeline?.user, 200) ?? text(commit.authorName, 200);
    const when = commit.committedAt ?? pipeline?.createdAt;
    const duration = formatSeconds(pipeline?.duration);
    const summary = pipeline ? checksSummary(pipeline) : "";
    const error = text(pipeline?.error, 1000);
    const partial = Boolean(error) || downstreamOf(pipeline).some((entry) => entry?.error);
    const url = httpsUrl(pipeline?.webUrl);
    const downstream = downstreamOf(pipeline).filter(truthy);
    return h("li", { className: "el-checks-commit" },
      h("button", { type: "button", className: "el-checks-toggle", "aria-expanded": open, "aria-controls": regionId, onClick: onToggle },
        h("svg", { className: "el-checks-chevron", viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true }, h("path", { d: "M4.5 2.5L8 6l-3.5 3.5" })),
        h(CheckIcon, { status: pipeline?.status ?? "unknown", label: pipeline ? undefined : missingPipelineLabel }),
        h("span", null,
          h("span", { className: "el-checks-title" }, title),
          h("span", { className: "el-checks-facts el-deck-meta" },
            h("code", null, text(commit.shortSha, 40) ?? commit.sha.slice(0, 8)),
            author ? h("span", null, author) : null,
            when ? h(Time, { value: when }) : null,
            duration ? h("span", null, `Ran ${duration}`) : null,
            partial ? h(Status, { label: "Partial", tone: "warning" }) : null),
          h("span", { className: "el-checks-facts el-deck-meta" }, pipeline ? summary || "No jobs reported" : missingPipelineLabel))),
      open ? h("div", { id: regionId, className: "el-checks-body", role: "region", "aria-label": `Checks for ${title}` },
        pipeline ? h("p", { className: "el-deck-meta" },
          url ? h("a", { href: url, target: "_blank", rel: "noreferrer" }, `Pipeline #${pipeline.id}`) : `Pipeline #${pipeline.id}`,
          ` · ${CHECK_KINDS[checkKind(pipeline.status)][0]}`) : null,
        error ? h("p", { className: "el-checks-error", role: "status" }, `Some of this pipeline could not be read: ${error}`) : null,
        pipeline?.truncated ? h("p", { className: "el-deck-meta" }, "Only the first jobs of this pipeline are shown.") : null,
        pipeline ? h(CheckStages, { stages: pipeline.stages, downstream, failedOnly }) : null,
        pipeline && failedOnly && !commitHasFailure(commit) ? h("p", { className: "el-deck-meta" }, "No failed jobs.") : null) : null);
  }
  function Checks({ data }: { data: ChecksSnapshot }): ReactElement {
    const [failedOnly, setFailedOnly] = useState(false);
    const [open, setOpen] = useState(() => new Set<string>());
    const baseId = React.useId();
    const commits = list(data.commits).filter((commit) => text(commit?.sha));
    const shown = failedOnly ? commits.filter(commitHasFailure) : commits;
    const project = text(data.repo, 300);
    const error = text(data.error, 1000)?.trim();
    const missingPipelineLabel = error || data.available === false ? "Pipeline status unavailable" : "No pipeline reported";
    const updated = number(data.generatedAt);
    const toggle = (sha: string) => setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(sha)) next.add(sha);
      return next;
    });
    return h(React.Fragment, null,
      h("div", { className: "el-checks-head" },
        h("p", { className: "el-deck-meta" }, "Commits on ", h("strong", null, text(data.ref, 100) ?? "main"), project ? " of " : null, project ? h("strong", null, project) : null,
          updated !== null ? h(React.Fragment, null, " · Last updated ", h("time", { dateTime: new Date(updated).toISOString(), title: formatTime(updated) }, new Date(updated).toLocaleTimeString())) : null),
        commits.length ? h("label", { className: "el-checks-filter" },
          h("input", { type: "checkbox", checked: failedOnly, onChange: (event: FieldChangeEvent<HTMLInputElement>) => setFailedOnly(event.target.checked) }), "Failed only") : null),
      !commits.length && (data.available === false || error) ? h(Notice, { title: "Checks unavailable", tone: "danger" }, error ?? "GitLab did not return the commits on main.")
        : error ? h(Notice, { title: "Some CI data could not be read", tone: "warning" }, error) : null,
      shown.length ? h("ul", { className: "el-checks-list", "aria-label": "Commits and their checks" }, shown.map((commit) =>
        h(CheckCommit, { key: commit.sha, commit, failedOnly, missingPipelineLabel, open: open.has(commit.sha), regionId: `${baseId}-${commit.sha}`, onToggle: () => toggle(commit.sha) })))
        : commits.length ? h("p", { role: "status" }, "No failures among the reported checks.")
        : data.available !== false && !error ? h("p", { role: "status" }, "No commits were reported for main.") : null);
  }
  function VisualEvidence({ data, operation, onAction, viewState, feedback }: VisualEvidenceProps): ReactElement {
    const review = data.review;
    const upload = data.uploadProgress;
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);
    const uploading = upload && !upload.done;
    const total = number(upload?.total);
    const uploaded = number(upload?.uploaded);
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Visual evidence source unavailable", tone: "warning" },
        text(data.error, 1000) ?? "Refresh to check the capture and review queue.") : null,
      review ? h("section", { className: "el-deck-section", "aria-label": "Visual review" },
        h("div", { className: "el-deck-account-head el-operator-review-head" },
          h("div", null,
            h("h2", null, text(review.title, 500) ?? "Visual evidence review"),
            h("p", { className: "el-deck-meta" }, [
              text(review.repo ?? review.project, 250),
              review.mrIid ? `Merge request !${review.mrIid}` : null,
              number(review.shotCount) === null ? "Capture count unknown" : `${formatNumber(review.shotCount)} captures`,
              number(review.replyCount) === null ? null : `${formatNumber(review.replyCount)} replies`,
            ].filter(Boolean).join(" · "))),
          h(Status, { label: text(review.status, 100)?.replaceAll("_", " ") ?? "Review state unknown", tone: "neutral" })),
        retained ? h("p", { className: "el-deck-meta" }, "This review comes from the last observation. Refresh for the latest reply count.") : null,
        h("div", { className: "el-deck-toolbar" },
          h("button", { type: "button", className: "el-deck-strong", disabled: operation?.busy, onClick: () => onAction("openVisualEvidence", "Open visual review", { review }) }, "Open review"),
          (number(review.replyCount) ?? 0) > 0 ? h("button", { type: "button", disabled: operation?.busy, onClick: () => onAction("ingestVisualEvidence", "Ingest visual replies", { review }) }, "Import review replies") : null)) : null,
      feedback?.("visual:*"),
      uploading ? h("section", { className: "el-deck-section", "aria-label": "Capture upload" },
        h("h2", null, retained ? "Last reported capture upload" : "Capture upload"),
        h("div", { role: "status", className: "el-deck-toolbar el-operator-upload" },
          (total ?? 0) > 0 ? h("progress", { max: total, value: uploaded ?? undefined, "aria-label": "Capture upload progress" }) : null,
          h("div", null, (total ?? 0) > 0 && uploaded !== null ? `${formatNumber(uploaded)} of ${formatNumber(total)} captures uploaded` : "Upload progress is not yet known.",
            upload.component ? h("div", { className: "el-deck-meta" }, text(upload.component, 200)) : null))) : null,
      !review && !uploading && !unavailable ? h(Notice, { title: retained ? "No reviews in the last observation" : "No captures waiting for review", tone: retained ? "warning" : "neutral" },
        retained ? "Refresh to check for new captures." : "This machine’s el-visual-evidence capture queue is empty. Start a capture from the working tree. Buzz thread attachments stay with their conversations.") : null);
  }

  function Workflows({ data, operation, onCli, feedback, exactRun }: WorkflowsProps): ReactElement {
    const [view, setView] = useState("runs");
    const [query, setQuery] = useState("");
    const loaded = list(data.runs);
    const lastUpdate = (run: WorkflowRun) => new Date(run.updatedAt ?? "").getTime() || 0;
    const runs = loaded.filter((run) => (!exactRun || run.workflowId === exactRun) && matches(run, query)).sort((a, b) => lastUpdate(b) - lastUpdate(a));
    const gates = runs.filter((run) => run.status === "paused");
    const failures = runs.filter((run) => run.status === "failed");
    const other = runs.filter((run) => !isOneOf(["paused", "failed"], run.status));
    const unavailable = data.available === false;
    const [definitions, setDefinitions] = useState<WorkflowDefinition[] | null>(null);
    const [selected, setSelected] = useState("");
    const [decision, setDecision] = useState<string | null>(null);
    const decisionListId = React.useId();
    const failedHeading = useRef<HTMLHeadingElement>(null);
    const otherHeading = useRef<HTMLHeadingElement>(null);
    const chosen = definitions?.find((workflow) => workflow.id === selected);
    const [definitionsError, setDefinitionsError] = useState("");
    async function loadDefinitions() {
      setDefinitionsError("");
      const output = await onCli("workflow-definitions", "Load workflow definitions", ["workflow", "list", "--json"]);
      if (typeof output !== "string") return;
      try {
        // el-deck workflow list --json: a list of definitions, checked below as it always was.
        const parsed = JSON.parse(output) as (WorkflowDefinition | null)[] | null;
        if (!Array.isArray(parsed)) throw new Error("Missing definitions list");
        const values = parsed.filter((workflow): workflow is WorkflowDefinition => typeof workflow?.id === "string" && OPERATION_ID.test(workflow.id));
        setDefinitions(values);
        setSelected((current) => values.some((workflow) => workflow.id === current) ? current : "");
      } catch { setDefinitionsError("The runtime returned an unreadable definitions list. Reload definitions to retry."); }
    }
    function runTable(label: string, rows: WorkflowRun[], approve = false): ReactElement {
      const columns = approve ? ["Workflow", "Step and progress", "Updated", "Decision"] : ["Workflow", "Status", "Step and progress", "Updated"];
      return h(Table, { label, columns, responsiveRows: !approve, className: approve ? "el-deck-gates" : undefined }, rows.map((run, index) => {
        const id = text(run.workflowId, 200);
        const stepName = text(run.stepName, 500)?.trim();
        const detail = text(run.detail, 2000)?.trim();
        const step = number(run.stepIndex);
        const completed = number(run.okSteps);
        const progress = [
          completed == null ? null : `${formatNumber(completed)} complete`,
          step == null ? null : `Step ${formatNumber(step)}`,
        ].filter(Boolean).join(" · ");
        const tone = approve ? "warning" : run.status === "failed" ? "danger" : "neutral";
        const title = text(run.title, 500) ?? id ?? "Unnamed workflow";
        const showId = id && title !== id;
        const showDetail = detail && detail !== stepName;
        const actionable = approve && OPERATION_ID.test(run.workflowId ?? "");
        const expanded = actionable && decision === id;
        const detailId = `${decisionListId}-decision-${index}`;
        const receipt = actionable ? feedback?.(`approve:${id}`, `reject:${id}`) : null;
        return h(React.Fragment, { key: `${id ?? ""}:${run.updatedAt ?? ""}:${index}` }, h("tr", { "data-selected": expanded || undefined },
          h("td", null, h("strong", null, title)),
          approve ? null : h("td", null, h(Status, { label: stateLabel(run.status), tone })),
          h("td", null,
            stepName ? h("div", { className: "el-deck-strong" }, stepName) : null,
            progress ? h("div", { className: "el-deck-meta" }, progress) : null,
            showDetail || showId ? h("details", null, h("summary", null, "Run details"),
              showDetail ? h("p", null, detail) : null, showId ? h("code", null, id) : null) : null,
            !stepName && !detail && !progress && !showId ? "—" : null),
          h("td", null, h("span", { className: "el-deck-update-label", "aria-hidden": true }, "Updated "), h(Time, { value: run.updatedAt })),
          approve ? h("td", null, actionable ? h("button", { type: "button", "aria-expanded": expanded,
            "aria-controls": expanded ? detailId : undefined, disabled: operation?.busy,
            onClick: () => setDecision(expanded ? null : id) }, "Review decision") : "Workflow ID unavailable") : null),
          expanded || receipt ? h("tr", null, h("td", { id: detailId, colSpan: columns.length, className: "el-deck-decision-detail" },
            expanded ? h(React.Fragment, null,
              h("p", null, "Approving continues ", h("strong", null, title), " beyond this gate. Rejecting marks this step failed."),
              h("p", { className: "el-deck-meta" }, h("code", null, id)),
              h("div", { className: "el-deck-table-actions" },
                h("button", { type: "button", className: "el-deck-positive", disabled: operation?.busy, onClick: () => onCli(`approve:${id}`, `Approve ${id}`, workflowArgs("resume", id ?? "", "approve")) }, "Approve and resume"),
                h("button", { type: "button", className: "el-deck-danger", disabled: operation?.busy, onClick: () => onCli(`reject:${id}`, `Reject ${id}`, workflowArgs("resume", id ?? "", "reject")) }, "Reject this step"))) : null,
            receipt)) : null);
      }));
    }
    return h(React.Fragment, null,
      h("div", { className: "el-deck-tabs", "data-el-segmented-control": "", role: "group", "aria-label": "Workflow views" },
        [["runs", "Runs"], ["definitions", "Definitions"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": view === id, onClick: () => {
          setView(id);
          if (id === "definitions" && definitions === null && !operation?.busy) void loadDefinitions();
        } }, label))),
      view === "definitions" ? h("section", { className: "el-deck-section", "aria-label": "Workflow definitions" },
        h("div", { className: "el-deck-toolbar el-deck-definitions" },
          definitions?.length ? h("select", { "aria-label": "Workflow to run", value: selected, onChange: (event: FieldChangeEvent<HTMLSelectElement>) => setSelected(event.target.value) }, h("option", { value: "" }, "Choose a definition"), definitions.map((workflow) => h("option", { key: workflow.id, value: workflow.id }, text(workflow.name, 500) ?? workflow.id))) : null,
          definitions?.length ? h("button", { type: "button", disabled: operation?.busy || !selected, onClick: () => onCli(`run:${selected}`, `Run ${selected}`, workflowArgs("run", selected)) }, chosen ? `Run ${text(chosen.name, 500) ?? chosen.id}` : "Run workflow") : null,
          h("button", { type: "button", className: definitions?.length ? "el-deck-quiet" : undefined, disabled: operation?.busy, onClick: loadDefinitions }, definitions ? "Reload definitions" : "Load definitions")),
        chosen ? h("p", { className: "el-deck-meta" }, text(chosen.description, 800) ?? "Starts a new workflow run.", number(chosen.steps) !== null ? ` · ${chosen.steps} steps` : null, " · ", h("code", null, chosen.id)) : null,
        definitions === null || operation?.busy || operation?.error ? feedback?.("workflow-definitions") : null,
        chosen ? feedback?.(`run:${chosen.id}`) : null,
        definitionsError ? h("p", { role: "alert" }, definitionsError) : definitions?.length === 0 ? h("p", { role: "status" }, "No workflow definitions are available.") : null)
        : h(React.Fragment, null,
          unavailable ? h(Notice, { title: "Workflow runs unavailable", tone: "danger" }, text(data.error, 1000)) : null,
          runs.length > 0 && h(Distribution, { title: query.trim() ? "Matching runs" : "Loaded workflow runs", entries: [
            { label: "Need a decision", value: gates.length, tone: "warning" }, { label: "Failed", value: failures.length, tone: "danger" },
            { label: "Other runs", value: other.length, tone: "primary" },
          ] }),
          loaded.length ? h("div", { className: "el-deck-toolbar" }, h(Filter, { value: query, onChange: setQuery, label: "Filter workflow runs", placeholder: "Workflow, step, or status…" })) : null,
          gates.length && (failures.length || other.length) ? h("div", { className: "el-deck-toolbar" },
            failures.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => failedHeading.current?.focus() }, `Failed runs (${failures.length})`) : null,
            other.length ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => otherHeading.current?.focus() }, `Other runs (${other.length})`) : null) : null,
          operation && /^(approve|reject):/.test(operation.id) && !gates.some((run) => operation.id.endsWith(`:${run.workflowId}`)) ? feedback?.(operation.id) : null,
          gates.length ? h("section", { className: "el-deck-section" }, h("h2", { "aria-label": `Needs a decision, ${formatNumber(gates.length)} ${gates.length === 1 ? "run" : "runs"}` },
          "Needs a decision", h("span", { className: "el-deck-count" }, formatNumber(gates.length))), runTable("Workflow runs awaiting a decision", gates, true)) : null,
          failures.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: failedHeading, tabIndex: -1 }, "Failed runs"), runTable("Failed workflow runs", failures)) : null,
          other.length ? h("section", { className: "el-deck-section" }, h("h3", { ref: otherHeading, tabIndex: -1 }, "Other runs"), runTable("Other workflow runs", other)) : null,
          !runs.length && (!unavailable || loaded.length) ? h("p", { role: "status" }, loaded.length ? "No workflow runs match this filter." : "No workflow runs are reported.") : null));
  }

  return { Mrs, Pipelines, Checks, Workflows, VisualEvidence };
}
