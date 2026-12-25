// apply(ctx): everything the plugin adds to Buzz for one activation: the stylesheet (once), the runtime its modules
// share (the Operator controller, the host's React and services), the Operator page with its views, the work-thread
// page, the task dashboard and Workbench panels with the channel launcher, and the Factory message renderer.
import type { JsonValue } from "@buzz/author";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { AGENT_WORK_CSS } from "./agent-work-styles";
import { createDeckController } from "./controller";
import { DASHBOARDS_CSS } from "./dashboard-styles";
import { INBOX_CSS } from "./inbox-styles";
import { createFactoryNotice } from "./factory-notices";
import { inFactoryCommunity, parseFactoryNotice } from "./factory";
import type { HostContext, RouteParams } from "./host";
import { PAGE_ICON } from "./icon";
import { createMarkdown } from "./markdown";
import { WORKBENCH_PANEL_TARGET } from "./navigation";
import { createOperatorCharts } from "./operator-charts.js";
import { createDeckPage } from "./page";
import { createPanels } from "./panels";
import { createParts } from "./parts";
import type { DeckRuntime } from "./runtime";
import { embeddedBoundary, labelledCreateElement } from "./runtime";
import { DECK_CSS, PAGE_RULES_CSS } from "./styles";
import { createTaskDashboards } from "./view-dashboards";
import { createDecisionInbox } from "./view-inbox";
import { createOperatorViews } from "./views";
import { operatorRoute, unboundWorkbenchId, workbenchRoute } from "./work";
import { createWorkHome } from "./work-home";
import { createWorkThreads } from "./work-threads";

/** The generated version block (VERSIONING.md) defines it; apply calls it first. */
declare function announceVersion(): void;

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const charts = createOperatorCharts(ctx.react);
  const React = ctx.react;
  const h = labelledCreateElement(React);
  // One stylesheet for the plugin, removed with it: the Operator's styles, then the shared component styles.
  const sheet = document.createElement("style");
  sheet.textContent = DECK_CSS + BUZZ_COMPONENT_CSS + PAGE_RULES_CSS + DASHBOARDS_CSS + INBOX_CSS + AGENT_WORK_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const host = ctx.host;
  const controller = createDeckController(host);
  ctx.effect?.(() => () => controller.close());
  const rt: DeckRuntime = { ctx, host, controller, React, h, charts, Embedded: embeddedBoundary(React) };
  const ui = createParts(rt);
  const threads = createWorkThreads(rt, ui);
  const panels = createPanels(rt, ui, threads);
  const { DecisionInbox, InboxBadge } = createDecisionInbox(rt, ui);
  const DeckPage = createDeckPage(rt, ui, createOperatorViews(rt, ui, createMarkdown(rt), threads), createWorkHome(rt, threads), threads, createTaskDashboards(rt, ui, threads, panels), DecisionInbox);
  const { TaskDashboardPanel, WorkbenchPanel, WorkbenchLauncher } = panels;
  const { WorkThreadLinkPage } = threads;
  const FactoryNotice = createFactoryNotice(rt);

  ctx.conversation?.registerMessage?.({ id: "factory-activity", title: "Factory activity",
    matches: message => inFactoryCommunity(ctx.relay?.snapshot?.()) && Boolean(parseFactoryNotice(message)), component: FactoryNotice });
  // Buzz hands route data as any JSON value; operatorRoute, workbenchRoute and unboundWorkbenchId check its fields.
  ctx.pages.register({ id: "operator", title: "Operator", icon: PAGE_ICON, primary: true, badge: InboxBadge, route: { version: 1, validate: operatorRoute as (params: JsonValue) => boolean }, component: DeckPage });
  // Not primary, so it has no navigation slot; Buzz page search can still list it, where it shows the
  // work-thread index. It exists so posted session links still open their thread.
  ctx.pages.register({ id: "workbench", title: "Work thread", icon: PAGE_ICON,
    route: { version: 1, validate: (params) => Boolean(workbenchRoute(params as RouteParams) || unboundWorkbenchId(params as RouteParams)) }, component: WorkThreadLinkPage });
  // Older hosts have no panel service; the Operator page still works there.
  ctx.panels?.register({ id: "task-dashboard", title: "Task dashboard", matches: target => target === "enrichlayer.deck:task-dashboard", component: TaskDashboardPanel });
  ctx.panels?.register({ id: "workbench", title: "Workbench", matches: (target) => target === WORKBENCH_PANEL_TARGET,
    component: WorkbenchPanel, channelLauncher: WorkbenchLauncher, channelPlacement: "side" });
}
