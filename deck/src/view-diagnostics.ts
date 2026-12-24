// The Diagnostics views: Factory durability, Agent graph, Convergence, Sync (the Tools mirror head) and Notifications.
import type { ReactElement } from "react";
import type { FieldInputEvent, TableColumn } from "./elements";
import type { DeckMarkdown } from "./markdown";
import type { DeckParts } from "./parts";
import { distributionByState, matches, showsRetained } from "./parts";
import type { DeckRuntime } from "./runtime";
import { parseTime } from "./time";
import type { AgentEdge, AgentGraphSnapshot, AgentNode, ConvergenceSnapshot, FactoryDurabilityDay, FactoryDurabilitySnapshot, NotificationsSnapshot, Observation, SyncSnapshot, TimingSample } from "./types";
import { createChoiceList } from "./standard/choice-list";
import { isFiniteNumber, isOneOf, list } from "./standard/json";
import { diagnosticSummary, formatNumber, number, text, truthy } from "./values";
import type { ChooseTopic, Feedback, Operation, RunCli, ViewState } from "./view-types";

/** A day's setup or first-command timings, checked: medians and 95th percentiles in ms, and the failure rate. */
type Timings = { p50Ms: number | null; p95Ms: number | null; failureRate: number | null };
/** A day of the Factory durability report with its timings checked. */
type DurabilityDay = Omit<FactoryDurabilityDay, "setup" | "createToFirstExec"> & { setup: Timings | null; createToFirstExec: Timings | null };

const healthyConvergenceInput = (state: unknown) => isOneOf(["available", "ready", "ok"], state);
/** What convergenceCoverage reads: the convergence topic, or any view's data on the page. */
type ConvergenceCoverage = { sources?: Readonly<Record<string, unknown>> | null; available?: unknown; lanes?: unknown; observations?: unknown };
export function convergenceCoverage(data: ConvergenceCoverage | null | undefined) {
  const inputs = data?.sources ?? {};
  const states = Object.values(inputs);
  if (data?.available !== false && healthyConvergenceInput(inputs.temporal) &&
      healthyConvergenceInput(inputs.observations) && states.every(healthyConvergenceInput)) return "complete";
  return states.some(healthyConvergenceInput) || list(data?.lanes).length || list(data?.observations).length
    ? "partial" : "unavailable";
}

/** The Diagnostics views, drawn with the runtime's React, the shared parts and Markdown. */
export function createDiagnosticsViews(rt: DeckRuntime, ui: DeckParts, markdown: DeckMarkdown) {
  const { React, h } = rt;
  const ChoiceList = createChoiceList(rt.ctx);
  const { Distribution, DailyBars } = rt.charts;
  const { useState } = React;
  const { IssueLink, Status, Notice, Table, Filter, Time, unavailableNotice } = ui;
  const { RichText } = markdown;
  function FactoryDurability({ data }: { data: FactoryDurabilitySnapshot }): ReactElement {
    const [selectedDate, setSelectedDate] = useState("");
    function timings(sample: TimingSample | null | undefined): Timings | null {
      if (!sample || sample.count === 0) return null;
      const duration = (value: unknown) => isFiniteNumber(value) && value >= 0 ? value : null;
      const rate = sample.failureRate;
      return { p50Ms: duration(sample.p50Ms), p95Ms: duration(sample.p95Ms),
        failureRate: isFiniteNumber(rate) && rate >= 0 && rate <= 1 ? rate : null };
    }
    const days = list(data.report?.days).map(day => ({ ...day, setup: timings(day.setup), createToFirstExec: timings(day.createToFirstExec) }))
      .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
    const formatMinutes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
    const minutes = (value: unknown) => {
      const ms = number(value);
      return ms === null ? "—" : ms > 0 && ms < 600 ? "<0.01" : formatMinutes.format(ms / 60_000);
    };
    const failureRate = (setup: Timings | null | undefined) => !isFiniteNumber(setup?.failureRate) ? "—" : `${Math.round(setup.failureRate * 100)}%`;
    const selected = days.find(day => day.date === selectedDate) ?? days[0];
    const metrics: [string, (day: DurabilityDay) => string][] = [
      ["Fences opened", day => formatNumber(number(day.fencesOpened))],
      ["Admission held (min)", day => formatNumber(number(day.fenceMinutes))],
      ["Setup failure rate", day => failureRate(day.setup)],
      ["Lease budget lapses", day => formatNumber(number(day.leaseBudgetLapses))],
      ["Setup median (min)", day => minutes(day.setup?.p50Ms)],
      ["Setup p95 (min)", day => minutes(day.setup?.p95Ms)],
      ["First command median (min)", day => minutes(day.createToFirstExec?.p50Ms)],
      ["First command p95 (min)", day => minutes(day.createToFirstExec?.p95Ms)],
    ];
    const latest = days.find((day) => [day.fenceMinutes, day.leaseBudgetLapses, day.setup?.failureRate, day.setup?.p95Ms, day.createToFirstExec?.p95Ms].some((value) => number(value) !== null));
    const previous = latest && days[days.indexOf(latest) + 1];
    const signals = latest ? [
      (number(latest.setup?.failureRate) ?? 0) > 0 ? ["Setup failures", `${failureRate(latest.setup)} of setup attempts failed`] : null,
      (number(latest.leaseBudgetLapses) ?? 0) > 0 ? ["Lease budget lapses", `${formatNumber(latest.leaseBudgetLapses)} lease budget lapses`] : null,
      (number(latest.fenceMinutes) ?? 0) > 0 ? ["Blocked admission", `${formatNumber(latest.fenceMinutes)} minutes of blocked author admission`] : null,
      isFiniteNumber(previous?.setup?.p95Ms) && (number(latest.setup?.p95Ms) ?? 0) > previous.setup.p95Ms
        ? ["Setup p95", `95th percentile setup time rose to ${minutes(latest.setup?.p95Ms)} min from ${minutes(previous.setup.p95Ms)} min`] : null,
      isFiniteNumber(previous?.createToFirstExec?.p95Ms) && (number(latest.createToFirstExec?.p95Ms) ?? 0) > previous.createToFirstExec.p95Ms
        ? ["First command p95", `95th percentile time to first successful command rose to ${minutes(latest.createToFirstExec?.p95Ms)} min from ${minutes(previous.createToFirstExec.p95Ms)} min`] : null,
    ].filter(truthy) : [];
    const dayDelta = latest && previous && parseTime(latest.date) - parseTime(previous.date) === 86_400_000
      ? ([
          ["Blocked admission", number(latest.fenceMinutes), number(previous.fenceMinutes), "min"],
          ["Lease budget lapses", number(latest.leaseBudgetLapses), number(previous.leaseBudgetLapses), "lapses"],
          ["Setup failures", number(latest.setup?.failureRate), number(previous.setup?.failureRate), "rate"],
          ["Setup p95", number(latest.setup?.p95Ms), number(previous.setup?.p95Ms), "ms"],
          ["First command p95", number(latest.createToFirstExec?.p95Ms), number(previous.createToFirstExec?.p95Ms), "ms"],
        ] satisfies [string, number | null, number | null, string][]).filter((delta): delta is [string, number, number, string] => {
          const [, value, before] = delta;
          return value !== null && before !== null && before > 0 && value !== before;
        })
          .sort((a, b) => Math.abs(b[1] - b[2]) / Math.abs(b[2]) - Math.abs(a[1] - a[2]) / Math.abs(a[2]))[0] : null;
    const quantity = (n: number, unit: string) => unit === "ms" ? `${minutes(n)} min` : unit === "rate" ? `${Math.round(n * 100)}%` : `${formatNumber(n)} ${unit}`;
    const numericColumns = (labels: string[]): TableColumn[] => ["Day (UTC)", ...labels.map((label) => ({ label, numeric: true }))];
    return h(React.Fragment, null,
      data.available === false ? unavailableNotice("Factory durability report unavailable", data.error, "warning", "Refresh to retry the Factory report.") : null,
      selected ? h("section", { className: "el-deck-section", "aria-label": "Daily measurements" },
        h("h2", { "data-el-section-title": "" }, "Daily measurements"),
        h("label", { className: "el-deck-filter" }, "Day (UTC)",
          h(ChoiceList, { label: "Day (UTC)", captioned: true, value: selected.date ?? "", onValueChange: setSelectedDate,
            options: days.map((day) => ({ value: day.date ?? "", label: text(day.date, 30) ?? "Unreported date" })) })),
        h("dl", { className: "el-deck-facts" }, metrics.map(([label, value]) =>
          h(React.Fragment, { key: label }, h("dt", null, label), h("dd", null, value(selected))))),
        h("details", null, h("summary", null, "Compare days"),
          h("p", { className: "el-deck-meta" }, "Fences pause workspace admission. First command measures the time from workspace creation to its first successful command. A dash means no measurement."),
          ([["Daily Factory reliability", metrics.slice(0, 4)], ["Daily Factory latency", metrics.slice(4)]] satisfies [string, typeof metrics][]).map(([label, columns]) =>
            h(Table, { key: label, label, className: "el-deck-daily", columns: numericColumns(columns.map(([name]) => name)) },
              days.map((day, index) => h("tr", { key: day.date ?? index, "data-selected": day === selected },
                h("th", { scope: "row" }, text(day.date, 30) ?? "—"),
                columns.map(([name, value]) => h("td", { key: name }, value(day)))))))))
        : data.available === false ? null : h("p", { role: "status" }, "The Factory report contains no daily measurements."),
      days.length > 1 && h("div", { className: "el-chart-pair" },
        h(DailyBars, { title: "Setup failure rate by day", unit: "%", maximum: 100,
          samples: [...days].reverse().filter((day): day is DurabilityDay & { date: string } => Boolean(day.date)).map(day => ({ day: day.date, value: !isFiniteNumber(day.setup?.failureRate) ? null : day.setup.failureRate * 100 })) }),
        h(DailyBars, { title: "First command p95 by day", unit: " min",
          samples: [...days].reverse().filter((day): day is DurabilityDay & { date: string } => Boolean(day.date)).map(day => ({ day: day.date, value: !isFiniteNumber(day.createToFirstExec?.p95Ms) ? null : day.createToFirstExec.p95Ms / 60_000 })) })),
      latest ? h(Notice, { title: `Latest measurements · ${latest.date}`, tone: signals.length ? "warning" : "neutral" },
        dayDelta ? h("p", null, h("strong", null, `${dayDelta[0]} · ${quantity(dayDelta[1], dayDelta[3])}`),
          ` on ${latest.date} UTC, compared with ${quantity(dayDelta[2], dayDelta[3])} on ${previous?.date}. Largest relative daily change.`) : null,
        signals.length ? h("ul", { className: "el-deck-compact-list" }, signals.filter(([name]) => name !== dayDelta?.[0]).map(([name, signal]) => h("li", { key: name }, signal)))
          : dayDelta ? null : "The tables below show the latest daily measurements and where the report has gaps.") : null);
  }

  function AgentGraph({ data, viewState }: { data: AgentGraphSnapshot; viewState: ViewState }): ReactElement {
    const [query, setQuery] = useState("");
    const [chosenParent, setChosenParent] = useState("");
    const [showAllChildren, setShowAllChildren] = useState(false);
    const nodes = list(data.nodes).filter(truthy);
    const edges = list(data.edges).filter((edge): edge is AgentEdge => typeof edge?.from === "string" && typeof edge?.to === "string");
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const connections = new Map<string, AgentEdge[]>();
    for (const edge of edges) {
      for (const id of [edge.from, edge.to]) {
        const related = connections.get(id) ?? [];
        related.push(edge);
        connections.set(id, related);
      }
    }
    const shortId = (id: unknown) => text(id, 200)?.slice(0, 12) ?? "Unknown entity";
    const entityLabel = (node: AgentNode | null | undefined, id = node?.id) => text(node?.title, 320) ?? text(node?.who, 200) ?? text(node?.subagentType, 100) ??
      text(node?.branch, 300) ?? text(node?.repo, 250) ??
      [text(node?.harness, 50), shortId(id)].filter(Boolean).join(" · ");
    const parents = [...new Set(edges.map(edge => edge.from))];
    const parent = parents.includes(chosenParent) ? chosenParent : parents[0];
    const children = parent ? edges.filter(edge => edge.from === parent) : [];
    function pickParent(id: string) { setChosenParent(id); setShowAllChildren(false); }
    const labelCounts = new Map<string, number>();
    for (const node of nodes) {
      const name = entityLabel(node);
      labelCounts.set(name, (labelCounts.get(name) ?? 0) + 1);
    }
    const visible = nodes.filter((node) => [entityLabel(node), node.id, node.kind, node.harness, node.repo, node.branch, node.linearIssue, node.collision ? "identity collision" : ""]
      .filter((value) => typeof value === "string").join(" ").toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => Number(Boolean(b.collision)) - Number(Boolean(a.collision)) || Number(Boolean(b.active)) - Number(Boolean(a.active)));
    const unavailable = data.available === false || !Array.isArray(data.nodes) || viewState === "unavailable";
    const unconfirmed = ["stale", "unconfirmed", "partial", "unknown"].includes(viewState);
    return h(React.Fragment, null,
      unavailable ? unavailableNotice("Agent graph unavailable", data.error, "warning", "Refresh to retry the Fleet and Team agents sources.") : null,
      nodes.length > 1 && h(Distribution, { title: "Loaded agent entities", entries: [
        { label: "With relationships", value: nodes.filter(node => node.id !== undefined && connections.has(node.id)).length, tone: "info" },
        { label: "Without a loaded relationship", value: nodes.filter(node => node.id === undefined || !connections.has(node.id)).length, tone: "neutral" },
      ] }),
      children.length > 0 && h("figure", { "aria-label": "Agent relationships", className: "el-operator-chart el-agent-family" },
        h("figcaption", { "data-el-section-title": "" }, "Agent relationships"),
        h("div", { className: "el-agent-family-body" },
          h("label", { className: "el-deck-field" }, h("span", null, "Parent agent"), h(ChoiceList, { label: "Parent agent", value: parent, onValueChange: pickParent,
            options: parents.map(id => ({ value: id, label: entityLabel(nodeById.get(id), id) })) })),
          h("div", null, h("p", { className: "el-deck-meta" }, "Spawned agents"),
            h("ul", null, (showAllChildren ? children : children.slice(0, 5)).map((edge, index) => h("li", { key: index },
              h("span", { "aria-hidden": true }, "→"),
              nodeById.has(edge.to)
                ? h("button", { type: "button", className: "el-deck-quiet", onClick: () => setQuery(edge.to),
                    title: "Filter the entity table to this agent" }, entityLabel(nodeById.get(edge.to), edge.to))
                : h("span", { title: edge.to }, entityLabel(null, edge.to)),
              (edge.state || edge.stale) && h("small", { className: "el-deck-meta" },
                [edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : text(edge.state, 80), edge.stale ? "Stale" : null].filter(Boolean).join(" · "))))),
            children.length > 5 && h("button", { type: "button", "aria-expanded": showAllChildren, onClick: () => setShowAllChildren(!showAllChildren) },
              showAllChildren ? "Show fewer agents" : `Show all ${children.length} connections`)))),
      nodes.length ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter agent nodes" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${nodes.length} loaded entities · ${edges.length} loaded relationships`)) : null,
      data.truncated ? h("p", { className: "el-deck-meta" }, "The source limits this view. Counts and relationships cover the loaded graph.") : null,
      visible.length ? h(Table, { label: "Agent graph entities", className: "el-deck-graph", columns: edges.length ? ["Entity", "Work", "State", "Relationships"] : ["Entity", "Work", "State"] },
        visible.map((node, index) => {
          const related = (node.id === undefined ? undefined : connections.get(node.id)) ?? [];
          const name = entityLabel(node);
          const branch = name === node.branch ? null : text(node.branch, 300);
          return h("tr", { key: node.id ?? index },
            h("th", { scope: "row", title: text(node.id, 200) ?? undefined },
              h("strong", null, name), h("div", { className: "el-deck-meta" }, text(node.kind, 50) ?? "Agent",
                node.id && (labelCounts.get(name) ?? 0) > 1 ? h(React.Fragment, null, " · ", h("code", null, shortId(node.id))) : null)),
            h("td", null,
              node.linearIssue ? h(IssueLink, { issue: node.linearIssue }) : text(node.repo, 200) ?? "—",
              branch || (node.linearIssue && node.repo) ? h("div", { className: "el-deck-meta" }, [text(node.linearIssue ? node.repo : null, 200), branch].filter(Boolean).join(" · ")) : null),
            h("td", null,
              h(Status, { label: node.collision ? "identity collision" : node.active ? "Active" : "Idle", tone: node.collision ? "danger" : node.active ? "positive" : "neutral" }),
              node.lastActivity !== null && node.lastActivity !== undefined ? h("div", { className: "el-deck-meta" }, h(Time, { value: node.lastActivity })) : null),
            edges.length ? h("td", null, related.length ? h("details", null,
              h("summary", null, `${related.length} ${related.length === 1 ? "relationship" : "relationships"}`),
              h("ul", { className: "el-deck-compact-list" }, related.map((edge, edgeIndex) => {
                const outgoing = edge.from === node.id;
                const otherId = outgoing ? edge.to : edge.from;
                const otherName = entityLabel(nodeById.get(otherId), otherId);
                return h("li", { key: edgeIndex, title: text(otherId, 200) },
                  h("span", null, `${outgoing ? "Spawned" : "Parent"} · ${otherName}`),
                  h("span", { className: "el-deck-meta" }, [edge.label !== otherName ? text(edge.label, 100) : null, edge.state === "live" ? "Running" : edge.state === "done" ? "Finished" : null, edge.stale ? "Stale" : null].filter(Boolean).join(" · ")));
              }))) : h("span", { className: "el-deck-meta", title: "No loaded relationships", role: "img", "aria-label": "No loaded relationships" }, "—")) : null);
        })) : nodes.length ? h("p", { role: "status" }, "No loaded entities match this search.")
        : unavailable ? null : h("p", { role: "status" }, unconfirmed ? "No entities appeared in the last observation. Refresh to check the current graph." : "No entities were reported in the agent graph."),
      edges.length ? h("details", null, h("summary", null, "Relationship data · JSON"),
        h("pre", null, h("code", null, JSON.stringify(edges.slice(0, 100).map((edge) => ({
          from: text(edge.from, 200), to: text(edge.to, 200), label: text(edge.label, 100), state: text(edge.state, 40),
          source: text(edge.source, 30), durationMs: number(edge.durationMs), stale: edge.stale === true,
        })), null, 2)))) : null);
  }
  function ConvergenceGraph({ data, operation, onCli, feedback }: { data: ConvergenceSnapshot; operation: Operation | null; onCli: RunCli; feedback: Feedback }): ReactElement {
    const [eventsPath, setEventsPath] = useState("");
    const [eventFile, setEventFile] = useState("");
    const [runId, setRunId] = useState("");
    const sources = data.sources && typeof data.sources === "object" ? Object.entries(data.sources) : [];
    const measured = convergenceCoverage(data) === "complete";
    const attention = new Set(["safety_hold", "failed", "blocked", "waiting"]);
    const observedLanes = list(data.lanes).slice().sort((a, b) => Number(typeof b.state === "string" && attention.has(b.state)) - Number(typeof a.state === "string" && attention.has(a.state)));
    const retainedRuns = observedLanes.length > 0 && data.sources?.temporal === "unavailable";
    const observedAt = number(data.temporalObservedAt);
    const errors = list(data.errors).map((error) => text(error, 1000)).filter(Boolean);
    const sourceNames: Readonly<Record<string, string>> = { temporal: "Temporal workflows", observations: "Observation store" };
    const sourceName = (name: string) => sourceNames[name] ?? name;
    const blocked = operation?.busy || !eventsPath.trim();
    return h(React.Fragment, null,
      !measured ? h(Notice, { title: "Convergence inventory is incomplete", tone: "warning" },
        retainedRuns ? h("p", null, "Temporal could not refresh. Showing the last observed runs",
          (observedAt ?? 0) > 0 ? h(React.Fragment, null, " from ", h(Time, { value: observedAt })) : null, ".")
          : h("p", null, observedLanes.length ? "The table contains the runs that were returned. Other runs or observations may be missing." : "Operator could not verify whether there are active convergence runs."),
        errors.length ? h("details", null, h("summary", null, "Coverage limits"), h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null)
        : errors.length ? h(Notice, { title: "Convergence diagnostics", tone: "warning" },
          h("ul", null, errors.map((error, index) => h("li", { key: index }, error)))) : null,
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Inputs"),
        sources.length ? h("ul", { className: "el-deck-compact-list el-deck-input-states" }, sources.map(([name, state]) => h("li", { key: name },
          h("strong", null, sourceName(name)), h(Status, { label: healthyConvergenceInput(state) ? "Available" : state === "not_configured" ? "Not configured" : state === "unavailable" ? "Unavailable" : "Unknown", tone: healthyConvergenceInput(state) ? "positive" : "warning" }))))
          : h("p", { className: "el-deck-meta" }, "The runtime did not report its input sources."),
        h("details", null, h("summary", null, "Source diagnostics"),
          h("p", { className: "el-deck-meta" }, sources.length ? sources.map(([name, state]) => `${name}: ${text(state, 200) ?? "unknown"}`).join(" · ") : "No source status was reported."))),
      h("section", { className: "el-deck-section" }, h("h2", { "data-el-section-title": "" }, "Runs and observations"),
        observedLanes.length > 0 && h(Distribution, { title: retainedRuns ? "Last observed run states" : "States of loaded runs", entries: distributionByState(observedLanes,
          lane => lane.status ?? lane.state ?? lane.temporalStatus) }),
        h("div", { className: "el-deck-summary" },
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded lanes"), h("strong", null, measured || observedLanes.length ? `${observedLanes.length} runs shown${measured ? "" : " · total unknown"}` : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Loaded observations"), h("strong", null, measured || list(data.observations).length ? list(data.observations).length : "Unknown")),
          h("div", { className: "el-deck-metric" }, h("span", null, "Malformed records in sample"), h("strong", null, (measured || observedLanes.length > 0 || list(data.observations).length > 0) && isFiniteNumber(data.malformedLanes) && isFiniteNumber(data.malformedObservations) ? data.malformedLanes + data.malformedObservations : "Unknown"))),
        data.generatedAt ? h("p", { className: "el-deck-meta" }, "Source checked ", h(Time, { value: data.generatedAt })) : null,
        observedLanes.length ? h(Table, { label: "Observed convergence runs", className: "el-deck-holds", columns: ["Run", "Repository", "Phase", "State"] },
          observedLanes.map((lane, index) => {
            const id = text(lane.runId ?? lane.workflowId ?? lane.id, 200);
            const state = text(lane.status ?? lane.state ?? lane.temporalStatus, 100) ?? "Unknown";
            const reason = state === "safety_hold" && typeof lane.reason === "string" ? lane.reason : "";
            const summary = diagnosticSummary(reason
              .replace(/^Factory MR repair parked after non-retryable author refusal in \S+:\s+/i, "")
              .replace(/^activity failure ceiling reached \(\d+ consecutive\):\s*/i, "")
              .replace(/^Factory workspace [a-f0-9]{20,} branch differs/i, "Workspace branch differs"));
            return h("tr", { key: lane.runId ?? lane.workflowId ?? lane.id ?? index },
              h("th", { scope: "row" }, lane.issue ? h(IssueLink, { issue: lane.issue }) : number(lane.iid) !== null ? `MR !${lane.iid}` : id ? h("span", { title: id }, id.length > 24 ? `${id.slice(0, 24)}…` : id) : "Unidentified run"),
              h("td", null, text(lane.repo, 300) ?? "—"),
              h("td", null, text(lane.phase, 100) ?? "—"),
              h("td", null, h(Status, { label: state.replaceAll("_", " "), tone: attention.has(state) ? "warning" : "neutral" }),
                summary && summary !== reason.trim() ? h("details", null, h("summary", null, summary), h("pre", null, reason))
                  : summary ? h("div", { className: "el-deck-meta" }, summary) : null));
          })) : measured ? h("p", { role: "status" }, "No convergence runs were reported.") : null),
      h("details", null, h("summary", null, "Advanced event-log operations"),
        h("p", { className: "el-deck-meta" }, "Choose the event log that these actions will read or modify."),
        h("input", { "aria-label": "Convergence event log", placeholder: "Absolute events.jsonl path", value: eventsPath, onInput: (event: FieldInputEvent<HTMLInputElement>) => setEventsPath(event.target.value) }),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-snapshot", "Project convergence graph", ["graph", "snapshot", eventsPath.trim()], "", "workbench-cli") }, "Project snapshot")),
        h("h3", null, "Update the selected event log"),
        h("div", { className: "el-deck-row-actions" },
          h("button", { type: "button", disabled: blocked, onClick: () => onCli("graph-reconcile", "Reconcile convergence dispatch", ["graph", "reconcile", eventsPath.trim()], "", "workbench-cli") }, "Reconcile dispatch")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence event JSON file", placeholder: "Path to the event JSON", value: eventFile, onInput: (event: FieldInputEvent<HTMLInputElement>) => setEventFile(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !eventFile.trim(), onClick: () => onCli("graph-append", "Append convergence event", ["graph", "append", eventsPath.trim(), "--event-file", eventFile.trim()], "", "workbench-cli") }, "Append event")),
        h("div", { className: "el-deck-toolbar" },
          h("input", { "aria-label": "Convergence run ID", placeholder: "Telemetry run ID", value: runId, onInput: (event: FieldInputEvent<HTMLInputElement>) => setRunId(event.target.value) }),
          h("button", { type: "button", disabled: blocked || !runId.trim(), onClick: () => onCli("graph-pull", "Pull convergence run", ["graph", "pull", eventsPath.trim(), "--run-id", runId.trim()], "", "workbench-cli") }, "Pull and reconcile"))),
      feedback?.("graph-*"));
  }

  function Sync({ data, bookmark, viewState }: { data: SyncSnapshot; bookmark: Observation | null | undefined; viewState: ViewState }): ReactElement {
    const commit = data.commitSha;
    const seen = bookmark?.lastSeenSha;
    return h("section", { className: "el-deck-section el-operator-revision", "aria-label": "Tools source mirror" },
      h("h2", { "data-el-section-title": "" }, "vertical-int/tools · main"),
      h("div", { className: "el-deck-metric" },
        h("span", null, viewState === "current" ? "Latest mirrored commit" : "Last verified mirror head"),
        h("code", { title: commit }, commit.slice(0, 12))),
      h("details", null, h("summary", null, "Commit details"),
        h("p", null, h("code", null, commit)),
        typeof seen === "string" && /^[a-f0-9]{40}$/i.test(seen) ? h("p", { className: "el-deck-meta" },
          "Last changelog entry seen · ", h("code", { title: seen }, seen.slice(0, 12))) : null));
  }

  function Notifications({ data, viewState, onNavigate }: { data: NotificationsSnapshot; viewState: ViewState; onNavigate: ChooseTopic }): ReactElement {
    const [query, setQuery] = useState("");
    const alerts = list(data.alerts).filter(truthy);
    const kinds: Readonly<Record<string, { title: string; next: string }>> = {
      "pipeline-failed": { title: "Pipeline failed", next: "Open the pipeline and check the first failed job." },
      "mr-stalled": { title: "Merge request needs a follow-up", next: "Open the merge request and check what is waiting." },
      "credential-unhealthy": { title: "Credential needs attention", next: "Check credential health in Setup health." },
      "disk-low": { title: "Disk space is low", next: "Open Hygiene to scan worktrees and preview what can be reclaimed." },
      "release-backlog": { title: "Managed releases need cleanup", next: "Inspect the release retention status before reclaiming disk space." },
      "agentgraph-replay-backlog": { title: "Agent graph replay is behind", next: "Check Agent graph before relying on its newest relationships." },
    };
    const routes = new Map([
      ["credential-unhealthy", ["setup-health", "Open Setup health"]], ["release-backlog", ["setup-health", "Inspect release retention", "cli-release-retention"]],
      ["disk-low", ["hygiene", "Open Hygiene"]], ["agentgraph-replay-backlog", ["agent-graph", "Open Agent graph"]],
    ]);
    const notices = alerts.map((alert, index) => {
      const kind = text(alert.kind, 100);
      const raw = text(alert.text, 4000)?.trim() ?? "";
      const commandMarker = /(?:\s+[—–]\s+|\n\s*)(?:run|inspect|repair|command)\s*:\s*/i.exec(raw);
      const command = commandMarker ? raw.slice(commandMarker.index + commandMarker[0].length).trim() : "";
      const impact = commandMarker ? raw.slice(0, commandMarker.index).trim() : raw;
      const releases = kind === "release-backlog" && /^managed-release estate backlogged: (\d+) release\(s\) on disk$/i.exec(impact);
      const copy = kind !== null && Object.hasOwn(kinds, kind) ? kinds[kind] : null;
      return {
        key: `${alert.webUrl ?? kind}:${index}`,
        title: copy?.title ?? (kind?.split(/[-_]/).filter(Boolean).map((part, i) => i === 0 ? part[0].toUpperCase() + part.slice(1) : part).join(" ") || "Notification"),
        kind, releaseSummary: Boolean(releases), impact: releases ? `${releases[1]} managed ${releases[1] === "1" ? "release" : "releases"} on disk` : impact, command, next: copy?.next ?? null,
        route: kind === null ? undefined : routes.get(kind),
        link: typeof alert.webUrl === "string" && /^https:\/\//.test(alert.webUrl) ? alert.webUrl : null,
      };
    });
    const visible = notices.filter((notice) => matches({ title: notice.title, impact: notice.impact }, query.trim()));
    const byAction = new Map<string, typeof visible>();
    for (const notice of visible) {
      if (!byAction.has(notice.title)) byAction.set(notice.title, []);
      byAction.get(notice.title)?.push(notice);
    }
    const unavailable = data.available === false || viewState === "unavailable";
    const retained = showsRetained(viewState);
    const total = number(data.count) ?? alerts.length;
    return h(React.Fragment, null,
      unavailable ? h(Notice, { title: "Notification source unavailable", tone: "warning" }, "Refresh to check for current alerts.") : null,
      alerts.length > 1 || query.trim() ? h("div", { className: "el-deck-toolbar" },
        h(Filter, { value: query, onChange: setQuery, label: "Filter notifications" }),
        h("span", { className: "el-deck-meta" }, `${visible.length} of ${total} alerts`)) : null,
      visible.length ? [...byAction].map(([title, items]) => h("section", { key: title, className: "el-deck-section el-operator-notification" },
        h("div", { className: "el-deck-head-title" }, h("h2", null, title),
          items.length === 1 && items[0].releaseSummary ? h("span", { className: "el-deck-meta" }, items[0].impact) : null),
        items.map((notice) => h("article", { key: notice.key, className: "el-deck-account" },
        notice.impact && (items.length > 1 || !notice.releaseSummary) ? h(RichText, { text: notice.impact }) : null,
        notice.next ? h("p", { className: "el-deck-meta" }, notice.next) : null,
        notice.link ? h("a", { href: notice.link, target: "_blank", rel: "noreferrer" }, notice.kind === "pipeline-failed" ? "Open affected pipeline" : notice.kind === "mr-stalled" ? "Open affected merge request" : "Open source") : null,
        Array.isArray(notice.route) ? h("button", { type: "button", onClick: () => onNavigate(notice.route?.[0] ?? "", null, false, notice.route?.[2]) }, notice.route[1]) : null,
        notice.command ? h("details", null, h("summary", null, "Show inspection command"),
          h("pre", null, h("code", null, notice.command))) : null))))
        : alerts.length ? h("p", { role: "status" }, "No loaded alerts match this search.")
        : unavailable ? null : total > 0 ? h(Notice, { title: "Alert details unavailable", tone: "warning" },
          `The last snapshot reported ${formatNumber(total)} alerts without details. Refresh to check the alert list.`)
          : h("p", { role: "status" }, retained ? "The last snapshot contained no alerts. Current alerts have not been verified." : "No notifications were reported."));
  }

  return { FactoryDurability, AgentGraph, ConvergenceGraph, Sync, Notifications };
}
