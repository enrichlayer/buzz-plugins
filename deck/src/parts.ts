// The parts every Operator view is drawn with: issue links, statuses, notices, tables, filters, times and command
// output, and how a view reads a list it cannot show.
import type { ReactElement, ReactNode } from "react";
import type { CellProps, FieldInputEvent, TableProps } from "./elements";
import { issueNavigationTarget } from "./navigation";
import { ISSUE_ID } from "./operations";
import type { DistributionEntry } from "./operator-charts.js";
import type { DeckRuntime } from "./runtime";
import { formatTime, relativeTime } from "./time";
import { text } from "./values";
import type { ViewState } from "./view-types";

export const matches = (value: unknown, query: string): boolean => JSON.stringify(value).toLowerCase().includes(query.trim().toLowerCase());

export function stateLabel(value: unknown): string {
  const label = text(value, 100)?.trim().replace(/[-_]+/g, " ");
  return label ? label[0].toUpperCase() + label.slice(1) : "Unknown";
}
export function distributionByState<Row>(rows: readonly Row[], pick: (row: Row) => unknown): DistributionEntry[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = stateLabel(pick(row));
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const tones: Readonly<Record<string, string>> = { Success: "success", Passed: "success", Completed: "success", Running: "info",
    Failed: "danger", Blocked: "warning", Waiting: "warning", "Safety hold": "warning", Pending: "warning" };
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value, tone: tones[label] ?? "neutral" }));
}
/** Whether a view shows an earlier observation (stale, unconfirmed, partial, refreshing, or of unknown time) rather
 * than a current one. */
export const showsRetained = (viewState: ViewState): boolean => ["stale", "unconfirmed", "partial", "refreshing", "unknown"].includes(viewState);

/** The shared parts, drawn with the runtime's React. */
export function createParts(rt: DeckRuntime) {
  const { ctx, React, h } = rt;
  const { useState } = React;

  function IssueLink({ issue }: { issue: string | null | undefined }): ReactNode {
    const [fallback, setFallback] = useState(false);
    if (typeof issue !== "string" || !ISSUE_ID.test(issue)) return issue ?? "—";
    const href = `https://linear.app/verticalint/issue/${issue}`;
    return h("a", { href, target: "_blank", rel: "noreferrer", "data-issue": "", title: fallback ? "Open in Linear website" : "Open issue in Linear", onClick: async (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || fallback) return;
      const target = issueNavigationTarget(issue, ctx.relay?.snapshot?.());
      if (!target || !ctx.navigation?.open) return;
      event.preventDefault();
      try { const result = await ctx.navigation.open(target); if (result?.status !== "opened") setFallback(true); }
      catch { setFallback(true); }
    } }, issue, fallback ? " · open website" : "");
  }

  function Status({ label, tone = "neutral" }: { label: ReactNode; tone?: string }): ReactElement {
    return h("span", { className: "el-deck-status", "data-tone": tone }, label);
  }

  function Notice({ title, children, tone = "neutral" }: { title: ReactNode; children?: ReactNode; tone?: string }): ReactElement {
    return h("div", { className: "el-deck-notice", "data-tone": tone, role: tone === "danger" ? "alert" : "status" },
      h("strong", null, title), children ? h("div", { className: "el-deck-notice-body" }, children) : null);
  }

  function Table({ label, columns, children, groups, className = "", responsiveRows = false }: TableProps): ReactElement {
    const alignRow = (row: ReactNode): ReactNode => {
      if (!React.isValidElement<CellProps>(row)) return row;
      if (row.type === React.Fragment) return React.cloneElement(row, {}, React.Children.map(row.props.children, alignRow));
      if (row.type !== "tr") return row;
      return React.cloneElement(row, {}, React.Children.toArray(row.props.children).map((cell, index) => {
        if (!React.isValidElement<CellProps>(cell)) return cell;
        const column = columns[index];
        const caption = typeof column === "string" ? column : column?.label;
        const labelled = responsiveRows && index > 0 && cell.props.children != null && !cell.props.colSpan && caption;
        return React.cloneElement(cell, { "data-numeric": typeof column !== "string" && column?.numeric ? "" : undefined },
          labelled && h("span", { className: "el-cell-caption", "aria-hidden": true, "data-label": caption }), cell.props.children);
      }));
    };
    return h("div", { className: `el-deck-table-wrap ${className}`.trimEnd(), "data-record-rows": responsiveRows ? "" : undefined, role: "region", "aria-label": label, tabIndex: 0 },
      h("table", { className: "el-deck-table", "data-el-data-table": "", "aria-label": label },
        h("thead", null, h("tr", null, columns.map((column) => {
          const name = typeof column === "string" ? column : column.label;
          return h("th", { key: name, scope: "col", "data-numeric": typeof column !== "string" && column.numeric ? "" : undefined }, name);
        }))),
        groups ? groups.map((group) => h("tbody", { key: group.id },
          h("tr", null, h("th", { className: "el-deck-group-label", scope: "rowgroup", colSpan: columns.length }, group.label)),
          React.Children.map(group.rows, alignRow)))
          : h("tbody", null, React.Children.map(children, alignRow))));
  }

  function Filter({ value, onChange, label, placeholder = "Search loaded results…" }: { value: string; onChange: (value: string) => void; label: string; placeholder?: string }): ReactElement {
    return h("input", { type: "search", "aria-label": label, placeholder, value, onInput: (event: FieldInputEvent<HTMLInputElement>) => onChange(event.target.value) });
  }
  function Time({ value }: { value: string | number | null | undefined }): ReactElement { return h("time", { title: formatTime(value) }, relativeTime(value)); }
  function Output({ value, label = "Result", expanded = true }: { value: unknown; label?: string; expanded?: boolean }): ReactElement {
    let formatted = String(value ?? "");
    try { formatted = JSON.stringify(JSON.parse(formatted), null, 2); } catch { /* Text output keeps original line structure. */ }
    return h("details", { open: expanded }, h("summary", null, label), h("pre", null, h("code", null, formatted)));
  }

  /** A source's unavailable notice: its title, and the source's error (its first 1,000 characters), or the fallback
   * without one. */
  const unavailableNotice = (title: string, error: unknown, tone = "danger", fallback: string | null = null): ReactElement =>
    h(Notice, { title, tone }, text(error, 1000) ?? fallback);
  /** The status line of a filtered list that shows no rows: none match the filter, or none were reported (no line while
   * its source is unavailable and it loaded none). */
  const emptyListStatus = (shown: number, loaded: number, unavailable: boolean, noMatch: string, none: string): ReactElement | null =>
    !shown && (!unavailable || loaded) ? h("p", { role: "status" }, loaded ? noMatch : none) : null;
  /** The status line of a project's list that shows no rows: none match the filter, the last observation had none (when
   * stale), or the project has none (when current, or of unknown time). */
  const projectListStatus = (loaded: number, viewState: ViewState, noMatch: string, staleNone: string, none: string): ReactElement | null =>
    loaded ? h("p", { role: "status" }, noMatch)
    : viewState === "stale" ? h("p", { role: "status" }, staleNone)
    : ["current", "unknown"].includes(viewState) ? h("p", { role: "status" }, none) : null;
  return { IssueLink, Status, Notice, Table, Filter, Time, Output, unavailableNotice, emptyListStatus, projectListStatus };
}
/** The shared parts (createParts). */
export type DeckParts = ReturnType<typeof createParts>;
