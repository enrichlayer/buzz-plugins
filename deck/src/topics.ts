// The Operator page's views, in one table: each view's id and title, how it reads its data, what the page does
// around it, the type of its data and how it draws it.
import type { ReactNode } from "react";
import type {
  AgentGraphSnapshot, CatalogSnapshot, ChecksSnapshot, ConvergenceSnapshot, DispatchSnapshot, FactoryDurabilitySnapshot, FleetSnapshot,
  HygieneSnapshot, MergeRequestsSnapshot, NotificationsSnapshot, Observation, PipelinesSnapshot, PresenceSnapshot,
  SetupHealthSnapshot, SyncSnapshot, UsageSnapshot, VisualEvidenceSnapshot, WizardFlow, WorkbenchSnapshot, WorkflowsSnapshot,
} from "./types";
import type { ViewPage } from "./view-types";
import type { JsonObject } from "./standard/json";

/** A view of the Operator page: a static view, a daemon topic, a project's snapshot or a polled read; what the page
 * does around it; and how it draws its data. */
export type TopicDefinition = Readonly<{
  id: string;
  title: string;
  /** Drawn without a read. */
  static?: boolean;
  /** The daemon topic it shows. */
  topic?: string;
  /** Refreshed while open. */
  live?: boolean;
  /** The Operator read for the saved GitLab project. */
  projectAction?: string;
  /** The Operator read it polls. */
  readAction?: string;
  pollMs?: number;
  /** Drawn in the page's narrow content column. */
  narrow?: boolean;
  /** Offers the readiness link to EL Hub (where Buzz can open pages). */
  readiness?: boolean;
  /** The operations it shows beside the controls that ran them (patterns may end in *); others show above it. */
  actions?: readonly string[];
  /** A line about the view, above its data. */
  note?: string;
  /** Drawn while its data is absent too. */
  drawnWithoutData?: boolean;
  /** Draws the view from its data (absent only for a view drawn without data) with what the page hands it. */
  render?(data: Observation | null | undefined, page: ViewPage): ReactNode;
}>;

/** The data each view draws, by view id: the observation of its topic (or read) as that view reads it. */
export type ViewData = {
  usage: UsageSnapshot;
  fleet: FleetSnapshot;
  "factory-workspaces": JsonObject;
  dispatch: DispatchSnapshot;
  mrs: MergeRequestsSnapshot;
  "setup-health": SetupHealthSnapshot;
  hygiene: HygieneSnapshot;
  "factory-durability": FactoryDurabilitySnapshot;
  "agent-graph": AgentGraphSnapshot;
  "convergence-graph": ConvergenceSnapshot;
  sync: SyncSnapshot;
  pipelines: PipelinesSnapshot;
  checks: ChecksSnapshot;
  notifications: NotificationsSnapshot;
  workflows: WorkflowsSnapshot;
  presence: PresenceSnapshot;
  "visual-evidence": VisualEvidenceSnapshot;
  workbench: WorkbenchSnapshot;
  catalog: CatalogSnapshot;
  "setup-wizard": WizardFlow;
  utilities: JsonObject;
};
/** A view's observation as that view's data: the one place el-deck's JSON is read as a view's type, which each view
 * checks field by field where it reads it, as it always did. */
export function viewData<Id extends keyof ViewData>(id: Id, data: Observation): ViewData[Id];
export function viewData<Id extends keyof ViewData>(id: Id, data: Observation | null | undefined): ViewData[Id] | null | undefined;
export function viewData<Id extends keyof ViewData>(_id: Id, data: Observation | null | undefined): ViewData[Id] | null | undefined {
  return data as ViewData[Id] | null | undefined;
}
/** A view that draws its data: its definition, and its renderer of ViewData[id]. */
function dataView<Id extends keyof ViewData>(id: Id, view: Omit<TopicDefinition, "id" | "render"> & Readonly<{ render(data: ViewData[Id], page: ViewPage): ReactNode }>): TopicDefinition {
  const { render, ...definition } = view;
  return { id, ...definition, render: (data, page) => data ? render(viewData(id, data), page) : null };
}

export const TOPICS: readonly TopicDefinition[] = [
  { id: "work", static: true, title: "Work" },
  { id: "work-threads", static: true, title: "Work threads" },
  { id: "task-dashboards", static: true, title: "Task dashboards" },
  { id: "decision-inbox", static: true, title: "Decision inbox" },
  dataView("usage", { topic: "usage", live: true, title: "Usage & limits", actions: ["*"],
    render: (data, page) => page.h(page.views.Usage, { data, operation: page.operation, feedback: page.feedback, onConnect: page.connect,
      onSignIn: () => page.sidecar("capacity-login", "Sign in to Control Panel", "capacity.login") }) }),
  dataView("fleet", { topic: "fleet", live: true, title: "Fleet", actions: ["fleet:*"],
    render: (data, page) => page.h(page.views.Fleet, { data, operation: page.operation, feedback: page.feedback, viewState: page.viewState,
      onOpen: (kind, session) => page.sidecar(`fleet:${kind}:${session.sessionId}`, "Open Fleet destination", "openFleet", { kind, session }) }) }),
  dataView("factory-workspaces", { static: true, title: "Factory workspaces",
    render: (_data, page) => page.h(page.views.FactoryWorkspaces, null) }),
  dataView("dispatch", { topic: "dispatch", title: "Dispatch", actions: ["*"],
    render: (data, page) => page.h(page.views.Dispatch, { data: { ...data, breaker: page.viewState === "current" ? data.breaker : "unknown" },
      operation: page.operation, feedback: page.feedback, onAccept: page.accept, onBreaker: page.breaker, exactIssue: page.workId }) }),
  dataView("mrs", { live: true, projectAction: "mrs.snapshot", title: "Merge requests",
    render: (data, page) => page.h(page.views.Mrs, { data, viewState: page.viewState }) }),
  dataView("setup-health", { topic: "setupHealth", live: true, title: "Setup health", readiness: true, actions: ["heal-setup"],
    render: (data, page) => page.h(page.views.SetupHealth, { key: page.healthFilter, data, initialFilter: page.healthFilter, operation: page.operation,
      feedback: page.feedback, onHeal: () => page.sidecar("heal-setup", "Repair setup", "healSetup") }) }),
  dataView("hygiene", { topic: "hygiene", live: true, title: "Hygiene", narrow: true, actions: ["read-auto-clean", "toggle-auto-clean", "hygiene-*"],
    render: (data, page) => page.h(page.views.Hygiene, { data, operation: page.operation, feedback: page.feedback,
      onReadAutoClean: () => page.sidecar("read-auto-clean", "Read automatic cleanup setting", "readAutoClean", {}, false), onToggle: async () => {
        const result = await page.sidecar("toggle-auto-clean", "Toggle automatic worktree cleanup", "toggleAutoClean");
        if (typeof result?.data?.enabled === "boolean") page.finishOperation("toggle-auto-clean", `Automatic cleanup ${result.data.enabled ? "enabled" : "disabled"}.`);
        return result;
      }, onCli: page.cli }) }),
  dataView("factory-durability", { topic: "factoryDurability", live: true, title: "Factory durability",
    render: (data, page) => page.h(page.views.FactoryDurability, { data }) }),
  dataView("agent-graph", { topic: "agentGraph", live: true, title: "Agent graph",
    render: (data, page) => page.h(page.views.AgentGraph, { data, viewState: page.viewState }) }),
  dataView("convergence-graph", { topic: "convergenceGraph", live: true, title: "Convergence", actions: ["graph-*"],
    render: (data, page) => page.h(page.views.ConvergenceGraph, { data, operation: page.operation, feedback: page.feedback, onCli: page.cli }) }),
  dataView("sync", { topic: "sync", live: true, title: "Sync", narrow: true,
    render: (data, page) => page.h(page.views.Sync, { data, bookmark: page.streamed?.sync, viewState: page.viewState }) }),
  dataView("pipelines", { live: true, projectAction: "pipelines.snapshot", title: "Pipelines",
    render: (data, page) => page.h(page.views.Pipelines, { data, viewState: page.viewState }) }),
  dataView("checks", { live: true, readAction: "ci.snapshot", pollMs: 20_000, title: "Checks",
    render: (data, page) => page.h(page.views.Checks, { data }) }),
  dataView("notifications", { topic: "notifications", live: true, title: "Notifications", narrow: true,
    render: (data, page) => page.h(page.views.Notifications, { data, viewState: page.viewState, onNavigate: page.chooseTopic }) }),
  dataView("workflows", { topic: "workflows", live: true, title: "Workflows", actions: ["workflow-definitions", "run:*", "approve:*", "reject:*"],
    render: (data, page) => page.h(page.views.Workflows, { data, operation: page.operation, feedback: page.feedback, onCli: page.cli, exactRun: page.workId }) }),
  dataView("presence", { topic: "presence", live: true, title: "Team agents",
    render: (data, page) => page.h(page.views.Presence, { data }) }),
  dataView("visual-evidence", { topic: "visualEvidence", live: true, title: "Visual evidence", narrow: true, actions: ["visual:*"],
    render: (data, page) => page.h(page.views.VisualEvidence, { data, viewState: page.viewState, operation: page.operation, feedback: page.feedback,
      onAction: (action, label, payload) => page.sidecar(`visual:${action}`, label, action, payload) }) }),
  { id: "workbench", topic: "workbench", live: true, title: "Local evidence sessions", actions: ["workbench-*", "inspect:*", "exec:*", "finalize:*"],
    note: "Local sessions store evidence on this machine. Use Work threads for Buzz conversations.", drawnWithoutData: true,
    render: (data, page) => page.h(page.views.Workbench, { data: viewData("workbench", data), viewState: page.viewState,
      inventoryNoticeShown: page.current.status === "error" || Boolean(page.current.warning), operation: page.operation, feedback: page.feedback, onCli: page.cli }) },
  dataView("catalog", { topic: "catalog", live: true, title: "Catalog", actions: ["catalog:*"],
    render: (data, page) => page.h(page.views.Catalog, { data, initialKind: page.catalogKind, operation: page.operation, feedback: page.feedback,
      onDetail: (id, label, action, payload) => page.sidecar(id, label, action, payload, false) }) }),
  dataView("setup-wizard", { live: true, title: "Setup wizard", narrow: true, readiness: true, actions: ["heal-setup", "wizard:*"],
    render: (data, page) => page.h(page.views.SetupWizard, { data, operation: page.operation, feedback: page.feedback, initialStep: page.tourReturn,
      catalog: viewData("catalog", page.streamed?.catalog), health: viewData("setup-health", page.streamed?.setupHealth),
      onNavigate: (id, step, kind) => { page.setTourReturn(step); if (kind) page.setCatalogKind(kind); page.chooseTopic(id, null, true); },
      onAction: (action, label, payload) => page.sidecar(`wizard:${action}`, label, action, payload,
        action === "runCredentialCeremony" || (action === "onboardingRun" && payload.apply === true)) }) }),
  dataView("utilities", { static: true, title: "Utilities", narrow: true, actions: ["analytics", "research-health", "bot-*", "statusline-*"],
    render: (_data, page) => page.h(page.views.Utilities, { operation: page.operation, feedback: page.feedback, onCli: page.cli }) }),
];
export const TOPIC_GROUPS = [
  { title: "Operations", ids: ["work", "work-threads", "decision-inbox", "task-dashboards", "dispatch", "fleet", "factory-workspaces", "usage", "presence", "workbench"] },
  { title: "Delivery", ids: ["mrs", "pipelines", "checks", "workflows", "visual-evidence"] },
  { title: "Diagnostics", ids: ["notifications", "agent-graph", "convergence-graph", "factory-durability", "sync"] },
  { title: "Setup & maintenance", ids: ["setup-health", "setup-wizard", "hygiene", "catalog", "utilities"] },
];
export function usesDaemonTopic(definition: TopicDefinition): boolean {
  return Boolean(definition.topic) && definition.topic !== "usage" && definition.topic !== "sync";
}
