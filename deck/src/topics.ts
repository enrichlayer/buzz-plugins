// The Operator page's views: their ids, titles and how each reads its data.

/** A view of the Operator page: a static view, a daemon topic, a project's snapshot or a polled read. */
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
}>;

export const TOPICS: readonly TopicDefinition[] = [
  { id: "work", static: true, title: "Work" },
  { id: "work-threads", static: true, title: "Work threads" },
  { id: "usage", topic: "usage", live: true, title: "Usage & limits" },
  { id: "fleet", topic: "fleet", live: true, title: "Fleet" },
  { id: "dispatch", topic: "dispatch", title: "Dispatch" },
  { id: "mrs", live: true, projectAction: "mrs.snapshot", title: "Merge requests" },
  { id: "setup-health", topic: "setupHealth", live: true, title: "Setup health" },
  { id: "hygiene", topic: "hygiene", live: true, title: "Hygiene" },
  { id: "factory-durability", topic: "factoryDurability", live: true, title: "Factory durability" },
  { id: "agent-graph", topic: "agentGraph", live: true, title: "Agent graph" },
  { id: "convergence-graph", topic: "convergenceGraph", live: true, title: "Convergence" },
  { id: "sync", topic: "sync", live: true, title: "Sync" },
  { id: "pipelines", live: true, projectAction: "pipelines.snapshot", title: "Pipelines" },
  { id: "checks", live: true, readAction: "ci.snapshot", pollMs: 20_000, title: "Checks" },
  { id: "notifications", topic: "notifications", live: true, title: "Notifications" },
  { id: "workflows", topic: "workflows", live: true, title: "Workflows" },
  { id: "presence", topic: "presence", live: true, title: "Team agents" },
  { id: "visual-evidence", topic: "visualEvidence", live: true, title: "Visual evidence" },
  { id: "workbench", topic: "workbench", live: true, title: "Local evidence sessions" },
  { id: "catalog", topic: "catalog", live: true, title: "Catalog" },
  { id: "setup-wizard", live: true, title: "Setup wizard" },
  { id: "utilities", static: true, title: "Utilities" },
];
export const TOPIC_GROUPS = [
  { title: "Operations", ids: ["work", "work-threads", "dispatch", "fleet", "usage", "presence", "workbench"] },
  { title: "Delivery", ids: ["mrs", "pipelines", "checks", "workflows", "visual-evidence"] },
  { title: "Diagnostics", ids: ["notifications", "agent-graph", "convergence-graph", "factory-durability", "sync"] },
  { title: "Setup & maintenance", ids: ["setup-health", "setup-wizard", "hygiene", "catalog", "utilities"] },
];
export function usesDaemonTopic(definition: TopicDefinition): boolean {
  return Boolean(definition.topic) && definition.topic !== "usage" && definition.topic !== "sync";
}
