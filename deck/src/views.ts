// The Operator page's views that draw data (topics.ts has each view's id, title, data and renderer), created once per
// activation.
import { createAgentWork } from "./agent-work";
import { createAgentControls } from "./agent-work-controls";
import { createFleetSessions } from "./fleet-sessions";
import type { DeckMarkdown } from "./markdown";
import type { DeckParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { createDeliveryViews } from "./view-delivery";
import { createDiagnosticsViews } from "./view-diagnostics";
import { createOperationsViews } from "./view-operations";
import { createSetupViews } from "./view-setup";
import { createUsageView } from "./view-usage";
import { createWorkspacesView } from "./view-workspaces";
import type { WorkThreads } from "./work-threads";

/** Every view component, by name. */
export function createOperatorViews(rt: DeckRuntime, ui: DeckParts, markdown: DeckMarkdown, threads: WorkThreads) {
  const work = createAgentWork(rt), controls = createAgentControls(rt);
  return {
    ...createUsageView(rt, ui),
    ...createOperationsViews(rt, ui, createFleetSessions(rt, ui, work, threads, controls), controls),
    ...createWorkspacesView(rt, ui, work, controls),
    ...createDeliveryViews(rt, ui),
    ...createDiagnosticsViews(rt, ui, markdown),
    ...createSetupViews(rt, ui, markdown),
  };
}
/** The view components (createOperatorViews). */
export type OperatorViews = ReturnType<typeof createOperatorViews>;
