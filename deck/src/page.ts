// The Operator page: its views' navigation, header and freshness, the runtime health notice, the operations it runs
// for its views, and the one path that reads and draws the chosen view.
import type { MouseEvent, ReactElement, ReactNode, RefObject, ToggleEvent } from "react";
import { breakerState, downstreamOf } from "./checks";
import type { ActionPayload, SidecarFrame } from "./controller";
import { runDeckProcess } from "./controller";
import type { FieldInputEvent } from "./elements";
import type { DeckPageProps, RouteParams } from "./host";
import { changeDispatchBreaker, GITLAB_PROJECT_STORAGE_KEY, validatedGitLabProject } from "./operations";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import type { RuntimeStatus } from "./snapshots";
import { BLOCKED_UPDATES, LAST_DAEMON_READ_KEY, readRuntimeStatus, readTopicSnapshot, runtimeProblemOf, UPDATE_PHASES } from "./snapshots";
import { formatTime, relativeTime } from "./time";
import type { TopicDefinition } from "./topics";
import { TOPIC_GROUPS, TOPICS, usesDaemonTopic, viewData } from "./topics";
import type { Observation, SyncSnapshot } from "./types";
import type { UsageAccount } from "./usage";
import { capacityProjection } from "./usage";
import { errorText } from "./standard/errors";
import { readStored, writeStored } from "./standard/storage";
import { list } from "./standard/json";
import { text } from "./values";
import { convergenceCoverage } from "./view-diagnostics";
import type { Operation, ViewObservation } from "./view-types";
import type { OperatorViews } from "./views";
import { operatorRoute, rememberMachineReadiness } from "./work";
import type { WorkHomeView } from "./work-home";
import type { WorkThreads } from "./work-threads";

/** How fresh a view's read is: its state (a key of sourceStatuses), its source, the source's observation time, whether
 * that is stale, and whether the data can be used. */
function viewFreshness(definition: TopicDefinition, current: ViewObservation, now: number, project: string) {
  const { id } = definition;
  const { data } = current;
  const canonical = id === "usage" && data && Object.prototype.hasOwnProperty.call(data, "capacity");
  const capacity = canonical && data.capacityAccess?.mode !== "unavailable" ? capacityProjection(data.capacity) : null;
  const source = canonical ? "Control Panel" : definition.projectAction || definition.readAction ? "GitLab" : id === "sync" ? "Artifacts source mirror" : "Operator runtime";
  const observation = canonical ? capacity?.generatedAt : data?.generatedAt;
  const sourceTime = observation == null ? NaN : new Date(observation).getTime();
  const timestamp = Number.isFinite(sourceTime) && sourceTime <= now + 5 * 60_000 ? observation : null;
  const stale = timestamp !== null && now - sourceTime > 5 * 60_000;
  const coverage = id === "convergence-graph" ? convergenceCoverage(data) : null;
  const partial = (id === "usage" && !canonical && data?.available === false && list(data.accounts).length > 0) ||
    (id === "setup-health" && data?.available === false && list(data.findings).length > 0) ||
    (id === "checks" && list(data?.commits).length > 0 && (data?.available === false || Boolean(data?.error) ||
      data?.commits?.some((commit) => commit?.pipeline?.error || downstreamOf(commit?.pipeline).some((entry) => entry?.error)))) ||
    coverage === "partial";
  const unavailable = !data || coverage === "unavailable" || (id === "workbench" && !Array.isArray(data.sessions)) ||
    (canonical ? !capacity || capacity.rolloutPending : data.available === false && !partial) ||
    (definition.projectAction && Boolean(data?.error));
  const state = definition.projectAction && !project ? "choose" :
    current.status === "loading" ? "refreshing" :
    unavailable ? "unavailable" :
    current.status === "error" || current.warning ? "unconfirmed" :
    partial ? "partial" :
    stale ? "stale" :
    timestamp === null ? (id === "catalog" || id === "setup-wizard" ? "loaded" : "unknown") : "current";
  return { state, source, timestamp, stale, usable: !unavailable };
}

/** Each freshness state's label and tone. */
const sourceStatuses: Readonly<Record<string, [label: string, tone: string]>> = {
  choose: ["Choose a project", "neutral"],
  refreshing: ["Refreshing", "neutral"],
  unavailable: ["Unavailable", "danger"],
  unconfirmed: ["Refresh unconfirmed", "warning"],
  partial: ["Partial data", "warning"],
  stale: ["Stale", "warning"],
  unknown: ["Source time unknown", "neutral"],
  loaded: ["Loaded", "neutral"],
  current: ["Current", "positive"],
};

/** How fresh a view is, from viewFreshness. */
type Freshness = ReturnType<typeof viewFreshness>;
/** A view's title, source, freshness and Refresh button. */
type ViewHeaderProps = {
  definition: TopicDefinition;
  freshness: Freshness;
  current: ViewObservation;
  now: number;
  onRefresh: () => void;
  titleId: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
};

/** Whether an operation id matches an action pattern (a trailing * matches the rest). */
const matchesAction = (id: string, pattern: string) => pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : id === pattern;

/** The runtime health notice: which read attempt, whether Setup health is open, the read's runtime problem, and when the
 * daemon last answered. */
type RuntimeHealthProps = { attempt: number; setup: boolean; problem: string | null | undefined; lastReadAt: number | null };

/** The Operator page. */
export function createDeckPage(rt: DeckRuntime, ui: DeckParts, views: OperatorViews, WorkHome: WorkHomeView, threads: WorkThreads, TaskDashboards: (props: { linked: string | null; entry: string | undefined }) => ReactElement, DecisionInbox: () => ReactElement) {
  const { ctx, host, controller, React, h } = rt;
  const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;
  const { PluginPageLink, Status, Notice, Output } = ui;
  const { WorkThreadIndex } = threads;
  // The view opened last in this activation: the next visit to the page starts there.
  let lastTopic = ctx.relay ? "work" : "usage";

  function OperationPanel({ operation, onCancel, onDismiss }: { operation: Operation | null; onCancel: () => void; onDismiss: () => void }): ReactElement | null {
    if (!operation) return null;
    return h("section", { className: "el-deck-operation", "aria-label": "Operator action" },
      h("strong", null, operation.label),
      operation.lines.length ? h("pre", { "aria-label": "Operator action progress" }, operation.lines.join("\n")) : null,
      operation.message ? h("p", { role: operation.error ? "alert" : "status" }, operation.message) : h("p", { role: "status" }, "Action running…"),
      operation.command ? h(Output, { value: operation.command, label: operation.kind === "accept" ? "Launch command" : "Command result",
        expanded: operation.kind === "accept" }) : null,
      h("div", { className: "el-deck-row-actions" }, operation.busy
        ? h("button", { type: "button", onClick: onCancel }, "Cancel action")
        : h("button", { type: "button", onClick: onDismiss }, "Dismiss")));
  }
  function ViewHeader({ definition, freshness, current, now, onRefresh, titleId, titleRef }: ViewHeaderProps): ReactElement {
    const { state, source, timestamp, stale, usable } = freshness;
    const canRefresh = !definition.static && state !== "choose";
    const observation = canRefresh && h("details", { className: "el-deck-source" },
      h("summary", { "data-stale": stale || undefined }, source,
        usable && timestamp !== null ? ` · ${stale || state !== "current" ? "Last observed" : "Observed"} ${relativeTime(timestamp, now)}` : ""),
      h("dl", { className: "el-deck-meta el-deck-facts" },
        h("dt", null, usable ? "Source observation" : "Source response"),
        h("dd", null, timestamp !== null ? formatTime(timestamp) : "Time unavailable"),
        h("dt", null, "Last check"),
        h("dd", null, current.checkedAt != null ? formatTime(current.checkedAt) : "Pending")));
    return h("header", { className: "el-deck-view-head", "data-el-page-header": "" },
      h("div", null,
        h("h1", { "data-el-page-title": "", id: titleId, ref: titleRef, tabIndex: -1 }, definition.title),
        !definition.static && h("div", { className: "el-deck-page-meta", "data-el-page-description": "" },
          h("span", { role: "status", "aria-live": "polite" },
            h(Status, { label: sourceStatuses[state][0], tone: sourceStatuses[state][1] })),
          observation)),
      canRefresh && h("div", { "data-el-page-actions": "" },
        h("button", { type: "button", onClick: onRefresh, disabled: current.status === "loading", "aria-label": "Refresh current view" },
          h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2,
            strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("path", { d: "M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5" })),
          "Refresh")));
  }

  let mirrorRead: Promise<SyncSnapshot & { generatedAt: number }> | null = null;
  function readMirrorHead(): Promise<SyncSnapshot & { generatedAt: number }> {
    if (!mirrorRead) {
      mirrorRead = runDeckProcess(host, [], { processId: "tools-mirror-head", timeoutMs: 90_000, maxOutputLength: 8192 })
        .then((output) => {
          // tools-mirror-head's { data: { ref, commitSha } }, checked below as it always was.
          const record = (JSON.parse(output) as { data?: { ref?: string; commitSha?: string } | null } | null)?.data;
          if (record?.ref !== "refs/remotes/mirror/main" || !/^[a-f0-9]{40}$/.test(record.commitSha ?? "")) {
            throw new Error("Invalid Tools mirror response");
          }
          return { commitSha: record.commitSha ?? "", generatedAt: Date.now() };
        }).catch(() => {
          throw new Error("Couldn’t read the Tools mirror. Check the Operator mirror helper and your Artifacts connection, then refresh.");
        }).finally(() => { mirrorRead = null; });
    }
    return mirrorRead;
  }
  function RuntimeHealth({ attempt, setup, problem, lastReadAt }: RuntimeHealthProps): ReactElement | null {
    const [report, setReport] = useState<RuntimeStatus | null | undefined>(undefined);
    useEffect(() => {
      let active = true;
      setReport(undefined);
      void readRuntimeStatus(host).then(result => { if (active) setReport(result); });
      return () => { active = false; };
    }, [attempt, setup, problem]);
    const phase = report?.phase;
    const service = report?.service;
    const updateBlocked = typeof phase === "string" && BLOCKED_UPDATES.has(phase);
    if (!setup && !problem && !updateBlocked && (!service || service === "ready")) return null;
    const serviceLabels: Readonly<Record<string, string>> = { ready: "Responding", stopped: "Stopped", unready: "Running, readiness unconfirmed", "handshake-timeout": "Handshake timed out" };
    const bridgeIssues: Readonly<Record<string, string>> = {
      "handshake-timeout": "Daemon handshake timed out",
      "bridge-missing": "Runtime missing from the Buzz executable path",
      disconnected: "Could not connect to the daemon",
    };
    const facts: [string, ReactNode][] = [
      ["Daemon status", serviceLabels[String(service)] ?? (report === undefined ? "Checking…" : "Status check unavailable")],
      ["Operator bridge", service === "handshake-timeout" && problem === "handshake-timeout" ? null : bridgeIssues[String(problem)]],
      ["Last successful daemon read", lastReadAt ? formatTime(lastReadAt) : "None recorded on this device"],
      ["Managed Tools update", phase && h(Status, { label: UPDATE_PHASES[phase], tone: updateBlocked ? "warning" : "neutral" })],
      ["Installed revision", report?.installed && h("code", null, report.installed)],
      ["Reported target", report?.target && h("code", null, report.target)],
    ];
    let recovery: string | undefined;
    if (problem === "bridge-missing") recovery = "Run the team Tools setup to install buzz-operator-agent, then reopen Buzz.";
    else if (service === "stopped") recovery = "Check el-deckd supervisor status --json. Run el-deckd supervisor install to restore the managed service, then refresh.";
    else if (service === "handshake-timeout" || problem === "handshake-timeout") recovery = "Refresh to retry. If the timeout recurs, run el-deckd status --json to inspect the live error.";
    else if (report === null || service === "unready") recovery = "Run el-deckd status --json in a terminal to inspect daemon readiness. If the command is missing, run the team Tools setup.";
    else if (problem === "disconnected") recovery = "Refresh to reconnect the Operator bridge.";
    return h("section", { className: "el-deck-section", "aria-label": "Operator runtime health" },
      h("h2", { "data-el-section-title": "" }, "Operator runtime"),
      h("dl", { className: "el-deck-meta el-deck-facts" }, facts.map(([label, value]) => value &&
        h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value)))),
      recovery && h("p", null, recovery),
      updateBlocked && h("p", null, phase === "remote-unverified"
        ? "Check Tools distribution access and the managed update log, then run el-sync up to verify the target."
        : "Inspect the latest el-sync update log, resolve the reported failure, then run el-sync up."));
  }

  // EL Hub's readiness page, when EL Hub is there: without it the page shows no link, and readiness is still recorded.
  function ReadinessLink(): ReactElement {
    return h(PluginPageLink, { pluginId: "enrichlayer.hub", pageId: "main", label: "Open readiness",
      failed: "Open EL Hub from the dock to check readiness." });
  }

  function DeckPage({ navigation }: DeckPageProps = {}): ReactElement {
    // Buzz's route data (any JSON value): operatorRoute checks its fields one by one.
    const params = navigation?.target?.route?.params as RouteParams | null | undefined;
    const routeTopic = operatorRoute(params) ? params.topic : null;
    const routeFinding = routeTopic ? params?.finding ?? "" : "";
    const routeDashboard = routeTopic ? params?.dashboard ?? null : null;
    const [topic, setTopic] = useState(routeTopic ?? lastTopic);
    const [catalogKind, setCatalogKind] = useState("cli");
    const [workSource, setWorkSource] = useState<{ topic: string; id: string } | null>(null);
    const [tourReturn, setTourReturn] = useState<string | null>(null);
    const [healthFilter, setHealthFilter] = useState(routeFinding);
    useEffect(() => {
      if (routeTopic) {
        setTopic(routeTopic);
        setHealthFilter(routeFinding);
      }
    }, [routeTopic, routeFinding, navigation?.entryId]);
    const page = useRef<HTMLElement>(null);
    const navSummary = useRef<HTMLElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const focusSelectedTitle = useRef(false);
    useEffect(() => {
      if (focusSelectedTitle.current) {
        focusSelectedTitle.current = false;
        titleRef.current?.focus();
      }
    }, [topic]);
    const titleId = React.useId();
    const activeTopic = useRef(topic);
    activeTopic.current = topic;
    const [lastReadAt, setLastReadAt] = useState<number | null>(() => {
      const at = Number(readStored(LAST_DAEMON_READ_KEY));
      return at > 0 && at <= Date.now() ? at : null;
    });
    const [clock, setClock] = useState(Date.now);
    useEffect(() => {
      const timer = setInterval(() => setClock(Date.now()), 30_000);
      return () => clearInterval(timer);
    }, []);
    const now = Math.max(clock, Date.now());
    const [gitLabProject, setGitLabProject] = useState(() => {
      return validatedGitLabProject(readStored(GITLAB_PROJECT_STORAGE_KEY) ?? "");
    });
    const [gitLabProjectInput, setGitLabProjectInput] = useState(gitLabProject);
    const [gitLabProjectError, setGitLabProjectError] = useState("");
    const [wide, setWide] = useState(() => window.innerWidth > 720);
    const [navOpen, setNavOpen] = useState(false);
    useEffect(() => {
      const resize = () => setWide((page.current?.getBoundingClientRect().width || window.innerWidth) > 720);
      resize();
      if (typeof window.ResizeObserver === "function" && page.current) {
        const observer = new window.ResizeObserver(resize);
        observer.observe(page.current);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }, []);
    const [operation, setOperation] = useState<Operation | null>(null);
    const cliAbort = useRef<AbortController | null>(null);
    useEffect(() => () => cliAbort.current?.abort(), []);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<ViewObservation>({ status: "loading", topic });
    const generation = useRef(0);
    const retainedViews = useRef(new Map<string, ViewObservation>());
    const liveSnapshot = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
    const definition = TOPICS.find((item) => item.id === topic);
    // Every topic the page opens is one of TOPICS; another fails here, as reading its definition always has.
    if (!definition) throw new TypeError(`Cannot read the Operator view ${topic}`);
    const load = useCallback(async (selected: string, { quiet = false }: { quiet?: boolean } = {}): Promise<Observation | null> => {
      if (activeTopic.current !== selected) return null;
      const selectedDefinition = TOPICS.find((item) => item.id === selected);
      if (!selectedDefinition) throw new TypeError(`Cannot read the Operator view ${selected}`);
      const { projectAction } = selectedDefinition;
      if (selectedDefinition.static || (projectAction && !gitLabProject)) return null;
      const scope = { topic: selected, project: projectAction ? gitLabProject : null };
      const connection = ctx.relay?.snapshot?.();
      const cacheKey = JSON.stringify([scope.topic, scope.project]);
      const retain = (previous: ViewObservation) => previous.topic === scope.topic && previous.project === scope.project
        ? previous : retainedViews.current.get(cacheKey) ?? scope;
      const current = ++generation.current;
      const isCurrent = () => generation.current === current && activeTopic.current === selected;
      // A background poll keeps the current view on screen instead of marking it as refreshing.
      if (!quiet) setState((previous) => ({ ...retain(previous), status: "loading", message: null }));
      try {
        let data: Observation | null | undefined;
        let warning: string | null = null;
        if (projectAction) {
          const result = await controller.read(projectAction, { project: scope.project }, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.[selected]) || (data.available === true && data.repo !== scope.project)) {
            const label = selected === "mrs" ? "merge-request" : "pipeline";
            throw new Error(`The Operator runtime returned an invalid ${label} snapshot for this project.`);
          }
          if (data.available !== true || data.error) data = { ...data, available: false, repo: scope.project, [selected]: [] };
        } else if (selectedDefinition.readAction) {
          const result = await controller.read(selectedDefinition.readAction, {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!Array.isArray(data?.commits)) throw new Error("The Operator runtime returned an invalid CI snapshot.");
        } else if (selected === "sync") {
          data = await readMirrorHead();
        } else if (selected === "setup-wizard") {
          const result = await controller.read("wizardFlow", {}, isCurrent);
          if (!result) return null;
          data = result.data;
          if (!data) throw new Error("The Operator runtime returned no setup wizard.");
        } else {
          const result = await readTopicSnapshot(controller, selectedDefinition.topic ?? "", isCurrent);
          if (!result) return null;
          ({ data, warning } = result);
        }
        if (selected === "dispatch" && !warning && isCurrent()) {
          let status = null;
          try {
            const result = await controller.read("dispatch.status", {}, isCurrent);
            status = list(result?.data?.lines).join("\n");
          } catch { /* The dispatch rows remain useful when breaker status is unavailable. */ }
          data = { ...data, breaker: breakerState(status) };
        }
        if (isCurrent()) {
          const checkedAt = Date.now();
          if (selected === "setup-health" && !warning && connection?.status === "ready" &&
            ctx.relay?.snapshot?.()?.scope === connection.scope) rememberMachineReadiness(viewData("setup-health", data), connection.scope);
          if (usesDaemonTopic(selectedDefinition) && !warning) {
            setLastReadAt(checkedAt);
            writeStored(LAST_DAEMON_READ_KEY, String(checkedAt)); // Without storage, the timestamp lasts this session.
          }
          const observation = { ...scope, status: "ready", data, warning, checkedAt };
          // Bound project-specific retained views for the life of this page.
          retainedViews.current.delete(cacheKey);
          retainedViews.current.set(cacheKey, observation);
          if (retainedViews.current.size > 40) {
            const oldest = retainedViews.current.keys().next().value;
            if (oldest !== undefined) retainedViews.current.delete(oldest);
          }
          setState(observation);
        }
        return warning ? null : data;
      } catch (error) {
        const detail = errorText(error);
        const message = projectAction && detail.includes(`Unsupported Operator action: ${projectAction}`)
          ? selected === "mrs"
            ? "Update the managed CLI to load this project, then refresh. Project-scoped merge requests require the release containing DEV-16280."
            : "Update the managed CLI to a release with project-scoped pipeline support, then refresh."
          : selectedDefinition.readAction && detail.includes(`Unsupported Operator action: ${selectedDefinition.readAction}`)
          ? "Update the managed CLI to a release that reads CI for main (DEV-16668), then refresh."
          : detail;
        const missingBridge = /^Could not start buzz-operator-agent:.*(?:no such file|os error 2\b|cannot find the file)/i.test(detail);
        const runtimeProblem = missingBridge ? "bridge-missing" : runtimeProblemOf(error);
        if (isCurrent()) setState((previous) => ({ ...retain(previous), status: "error", message, runtimeProblem, warning: null, checkedAt: Date.now() }));
        return null;
      }
    }, [gitLabProject]);
    function startOperation(kind: string, id: string, label: string) {
      if (operation?.busy) return false;
      setOperation({ kind, id, label, topic, busy: true, lines: [], message: "", error: false, command: "" });
      return true;
    }
    function finishOperation(id: string, message: string, error = false, command = "") {
      setOperation((previous) => previous?.id === id ? { ...previous, busy: false, message, error, command } : previous);
    }
    function failOperation(id: string, error: unknown) {
      finishOperation(id, errorText(error), true);
    }
    /** An operation's progress listener: each line it reports, keeping the last 12. */
    const progressLines = (id: string) => (line: string) => {
      if (!line) return;
      setOperation((previous) => previous?.id === id ? { ...previous, lines: [...previous.lines, line].slice(-12) } : previous);
    };
    async function connect(account: UsageAccount) {
      if (!startOperation("connect", account.id, `Connect ${account.label}`)) return;
      try {
        const result = await controller.connect(account.id, progressLines(account.id));
        finishOperation(account.id, result.message ?? "The provider login finished; refreshing account state.");
        await load("usage");
      } catch (error) {
        failOperation(account.id, error);
      }
    }
    async function accept(issue: string) {
      if (!startOperation("accept", issue, `Claim ${issue}`)) return;
      try {
        const result = await controller.accept(issue);
        if (!result.data?.accepted) throw new Error(`${issue} is already taken or unavailable.`);
        const snapshot = await load("dispatch");
        const row = list(viewData("dispatch", snapshot)?.tasks).find((task) => task.issue === issue);
        const confirmation = row?.status && row.status !== "queued"
          ? `Claimed. Dispatch now reports ${row.status}.`
          : "The claim was accepted. The queue hasn’t confirmed the new state yet. Check Dispatch before starting work.";
        finishOperation(issue, `${confirmation} Run the task in your supervised terminal:`, false, text(result.data.command, 4000) ?? "");
      } catch (error) {
        failOperation(issue, error);
      }
    }
    async function sidecar(id: string, label: string, action: string, payload: ActionPayload = {}, refresh = true): Promise<SidecarFrame | null> {
      if (!startOperation(action, id, label)) return null;
      try {
        const result = await controller.request(action, payload, progressLines(id));
        if ((action === "catalogDetail" && result.data?.name === payload.name && result.data?.kind === payload.kind) ||
            (action === "readAutoClean" && typeof result.data?.enabled === "boolean")) {
          setOperation((previous) => previous?.id === id ? null : previous);
        } else {
          finishOperation(id, result.message ?? `${label} completed.`);
        }
        if (refresh) await load(topic);
        return result;
      } catch (error) {
        failOperation(id, error);
        return null;
      }
    }
    async function cli(id: string, label: string, args: string[], input = "", processId = "deck-cli"): Promise<string | null> {
      if (!startOperation("cli", id, label)) return null;
      const abort = new AbortController();
      cliAbort.current = abort;
      try {
        const output = await runDeckProcess(host, args, { input, timeoutMs: 15 * 60_000, processId, signal: abort.signal });
        finishOperation(id, `${label} completed.`, false, text(output, 12_000) ?? "");
        await load(topic);
        return output;
      } catch (error) {
        failOperation(id, error);
        return null;
      } finally {
        if (cliAbort.current === abort) cliAbort.current = null;
      }
    }
    async function breaker(action: string) {
      const id = `dispatch-${action}`;
      if (!startOperation("breaker", id, action === "abort" ? "Pause all dispatch claims" : "Resume dispatch")) return;
      try {
        await changeDispatchBreaker(controller, action);
        await load("dispatch");
        finishOperation(id, action === "abort" ? "Dispatch halt confirmed by status readback." : "Dispatch resume confirmed by status readback.");
      } catch (error) {
        failOperation(id, error);
      }
    }
    useEffect(() => {
      if (definition.static) return;
      if (definition.pollMs) {
        // One read at a time: a poll that started a new read would discard the one still running.
        let reading = true;
        const done = () => { reading = false; };
        void load(topic).then(done, done);
        const timer = setInterval(() => {
          if (reading || document.visibilityState === "hidden") return;
          reading = true;
          void load(topic, { quiet: true }).then(done, done);
        }, definition.pollMs);
        return () => { clearInterval(timer); generation.current += 1; };
      }
      void load(topic);
      if (definition.live) return () => { generation.current += 1; };
      const timer = setInterval(() => void load(topic), 60_000);
      return () => { clearInterval(timer); generation.current += 1; };
    }, [topic, attempt, load, definition?.live, definition?.static, definition?.pollMs]);
    const streamed = topic !== "sync" && definition.live && definition.topic ? liveSnapshot.aggregate?.topics?.[definition.topic] : undefined;
    const selectedState = state.topic === topic && (!definition.projectAction || state.project === gitLabProject) ? state : { status: "loading" };
    const current = definition.static ? { status: "ready", data: {} } :
      streamed !== undefined ? { ...selectedState, data: streamed } : selectedState;
    const freshness = viewFreshness(definition, current, now, gitLabProject);
    const viewState = freshness.state;
    const connectionProblem = liveSnapshot.daemonStartupFailed
      ? (liveSnapshot.daemonHandshakeTimedOut ? "handshake-timeout" : "disconnected") : null;
    const runtimeProblem = current.status === "error"
      ? current.runtimeProblem || connectionProblem || (usesDaemonTopic(definition) ? "topic-read-failed" : null)
      : connectionProblem;
    const operationPanel = operation ? h(OperationPanel, { operation,
      onCancel: () => cliAbort.current ? cliAbort.current.abort() : controller.cancel(),
      onDismiss: () => setOperation(null) }) : null;
    const feedback = (...actions: string[]) => operation?.topic === topic && actions.some((action) => matchesAction(operation.id, action)) ? operationPanel : null;
    const actionInView = operation?.topic === topic;
    const placedInView = (current.data || definition.drawnWithoutData) && actionInView &&
      definition.actions?.some((action) => matchesAction(operation.id, action));
    const fallbackPanel = !placedInView && (actionInView || operation?.busy) ? operationPanel : null;
    function chooseTopic(id: string, event?: { detail: number } | null, fromTour = false, finding = "", workId: string | null = null) {
      setWorkSource(workId ? { topic: id, id: workId } : null);
      setHealthFilter(finding);
      if (!fromTour) setTourReturn(null);
      lastTopic = id;
      setTopic(id);
      setNavOpen(false);
      if (!wide) navSummary.current?.focus();
      else if (!event || event.detail === 0) {
        if (id === topic) titleRef.current?.focus();
        else focusSelectedTitle.current = true;
      }
    }
    return h("section", { ref: page, "data-el-deck": "", "aria-label": "Operator" },
      h("div", { className: "el-deck-layout", "data-work-home": topic === "work" ? "" : undefined },
      h("details", { className: "el-deck-nav-disclosure", open: (wide && topic !== "work") || navOpen,
        onToggle: (event: ToggleEvent<HTMLDetailsElement>) => { if (!wide || topic === "work") setNavOpen(event.currentTarget.open); } },
      h("summary", { ref: navSummary }, `Operator views · ${definition.title}`),
      h("nav", { className: "el-deck-nav", "aria-label": "Operator topics" }, TOPIC_GROUPS.map((group) =>
        h("section", { key: group.title }, h("h2", { className: "el-deck-nav-label" }, group.title), group.ids.map((id) => {
          const item = TOPICS.find((entry) => entry.id === id);
          return h("button", { key: id, type: "button", "aria-current": topic === id ? "page" : undefined, onClick: (event: MouseEvent) => chooseTopic(id, event) }, item?.title);
        }))))),
      h("div", { className: "el-deck-content", "data-operator-view": topic, role: "region", "aria-labelledby": titleId,
        "data-narrow-content": definition.narrow ? "" : undefined },
      h(ViewHeader, { definition, freshness, current, now, titleId, titleRef, onRefresh: () => setAttempt((value) => value + 1) }),
      h(RuntimeHealth, { attempt, setup: topic === "setup-health", problem: runtimeProblem, lastReadAt }),
      fallbackPanel,
      definition.readiness && ctx.navigation?.open ? h(ReadinessLink) : null,
      topic === "work" ? h(WorkHome, { onThreads: () => chooseTopic("work-threads"), onSource: (id, workId) => chooseTopic(id, null, false, "", workId) }) : null,
      workSource?.topic === topic && h("div", { className: "el-deck-toolbar" },
        h("button", { type: "button", onClick: () => chooseTopic("work") }, "Back to work"),
        h("span", null, workSource.id), h("button", { type: "button", onClick: () => setWorkSource(null) }, topic === "workflows" ? "Show all runs" : "Show all tasks")),
      topic === "work-threads" ? h("section", { className: "el-deck-work-threads", "aria-label": "Work threads" }, h(WorkThreadIndex, null)) : null,
      topic === "task-dashboards" ? h(TaskDashboards, { linked: routeDashboard, entry: navigation?.entryId }) : null,
      topic === "decision-inbox" ? h(DecisionInbox, null) : null,
      tourReturn && topic !== "setup-wizard" ? h("button", { type: "button", onClick: () => chooseTopic("setup-wizard", null, true) }, "Return to setup tour") : null,
      definition.projectAction ? h("form", { className: "el-deck-toolbar", onSubmit: (event) => {
        event.preventDefault();
        const project = validatedGitLabProject(gitLabProjectInput);
        if (!project) {
          setGitLabProjectError("Enter a GitLab namespace/project, such as vertical-int/tools."); return;
        }
        setGitLabProjectError("");
        if (project === gitLabProject) return;
        writeStored(GITLAB_PROJECT_STORAGE_KEY, project); // Without storage, the read remains usable for this session.
        generation.current += 1;
        setState({ status: "loading", topic, project });
        setGitLabProject(project);
      } },
        h("input", { "aria-label": "GitLab project", value: gitLabProjectInput, placeholder: "namespace/project", "aria-invalid": Boolean(gitLabProjectError), onInput: (event: FieldInputEvent<HTMLInputElement>) => {
          setGitLabProjectInput(event.target.value);
          setGitLabProjectError("");
        } }),
        h("button", { type: "submit", disabled: gitLabProjectInput.trim() === gitLabProject }, "Load project"),
        gitLabProjectError ? h("p", { role: "alert" }, gitLabProjectError) : null,
        !gitLabProject ? h("p", { className: "el-deck-meta" }, "Choose a project to load merge requests and pipelines.") : null) : null,
      definition.note ? h("p", { className: "el-deck-meta" }, definition.note) : null,
      current.status === "loading" && !current.data && viewState !== "choose" ? h("p", { className: "el-deck-meta" }, "Waiting for the source to respond.") : null,
      current.status === "error" ? h(Notice, { title: `Couldn’t refresh ${definition.title.toLowerCase()}`, tone: "danger" },
        !current.runtimeProblem && h("p", null, current.message),
        current.data && freshness.usable ? h("p", null, "Showing the last successful snapshot. Use Refresh to retry.") : null) : null,
      current.warning ? h(Notice, { title: "Refresh could not be confirmed", tone: "warning" }, h("p", null, current.warning)) : null,
      !current.data && current.status === "ready" && !definition.drawnWithoutData ? h(Notice, { title: "Observation unavailable", tone: "warning" },
        "The Operator runtime cleared this observation. Refresh to check again.") : null,
      // The chosen view, drawn from its data (topics.ts) once there is data, or at once when it draws without data.
      definition.render && (current.data || definition.drawnWithoutData) ? definition.render(current.data, {
        h, views, current, viewState, operation, feedback, workId: workSource?.id, healthFilter, catalogKind, tourReturn,
        streamed: liveSnapshot.aggregate?.topics, cli, sidecar, connect, accept, breaker, finishOperation, chooseTopic, setTourReturn, setCatalogKind,
      }) : null)));
  }

  return DeckPage;
}
