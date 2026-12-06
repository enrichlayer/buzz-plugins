// The issue list: rows grouped by workflow state (or flat for a search) with fixed-width extra columns, and the View
// menu's Hidden lanes group, which the list shares with the board.
import { addToGroup } from "./collections";
import type { Controls, SearchMore } from "./controls";
import { closeMenuOf, moreStatusText } from "./controls";
import { formatSpan } from "./journey";
import type { LinearRuntime } from "./runtime";
import { arrivedRecently } from "./saved-sync";
import { styles } from "./styles";
import type { Issue } from "./types";

/** The issue list's props: grouped by state (with the board's hidden lanes) or flat, highlighting a search. */
type IssueListProps = { issues: Issue[]; onOpen: (issue: Issue, element: HTMLElement) => void; groupByState?: boolean; hidden?: string[]; highlight?: string; more?: SearchMore | null };

/** The View menu shows this many hidden lanes; more collapse behind a "Show N more" row. */
const HIDDEN_LANES_SHOWN = 4;

/** Short relative time for list rows: "5 min", "3 h", "2 d". */
function updatedLabel(value: string | null | undefined) {
  const at = Date.parse(value ?? "");
  return Number.isFinite(at) ? `${formatSpan(Date.now() - at)} ago` : "";
}

export function createIssueList(rt: LinearRuntime, { State, marked }: Controls) {
  const { React, h } = rt;
  const { useState } = React;

  /**
   * The View menu's "Hidden lanes" group: the lanes hidden in this scope, each with Show, and Show all;
   * nothing when no lane is hidden. More than HIDDEN_LANES_SHOWN lanes collapse behind a "Show N more" row,
   * so the rest of the menu stays in sight.
   */
  function HiddenLanesMenu({ hidden, types, onShow }: { hidden: string[]; types: Map<string, string>; onShow: (names: string[]) => void }) {
    const [expanded, setExpanded] = useState(false);
    if (!hidden.length) return null;
    const collapsed = !expanded && hidden.length > HIDDEN_LANES_SHOWN;
    const listed = collapsed ? hidden.slice(0, HIDDEN_LANES_SHOWN) : hidden;
    return h("div", { className: "el-hidden-lanes", role: "group", "aria-label": "Hidden lanes" },
      h("div", { className: "el-menu-separator", role: "separator" }),
      h("div", { className: "el-menu-group-label", "aria-hidden": true }, "Hidden lanes"),
      listed.map((name) => h("button", { key: name, type: "button", className: "el-menu-item", "aria-label": `Show ${name}`, onClick: (event) => {
        // Showing the last hidden lane removes this group; focus returns to the View button.
        if (hidden.length === 1) closeMenuOf(event.currentTarget);
        onShow([name]);
      } }, h(State, { state: { name, type: types.get(name) } }), h("span", { className: "el-menu-hint" }, "Show"))),
      collapsed ? h("button", { type: "button", className: "el-menu-item", "aria-expanded": false, onClick: () => setExpanded(true) },
        `Show ${hidden.length - HIDDEN_LANES_SHOWN} more`) : null,
      h("button", { type: "button", className: "el-menu-item el-menu-all", onClick: (event) => { closeMenuOf(event.currentTarget); onShow(hidden); } }, "Show all"));
  }

  /**
   * Issue rows. Narrow containers show Issue · Title (· Status); from 48rem the extra columns
   * (priority, assignee in search results, project, updated) have fixed widths so rows never shift.
   */
  function IssueList({ issues, onOpen, groupByState = false, hidden = [], highlight = "", more = null }: IssueListProps) {
    const groupId = React.useId();
    const extra = (issue: Issue) => [
      h("span", { key: "priority", className: "el-col-extra el-col-priority" }, issue.priorityLabel && issue.priorityLabel !== "No priority" ? issue.priorityLabel : "—"),
      !groupByState && h("span", { key: "assignee", className: "el-col-extra el-col-assignee" }, issue.assignee?.displayName ?? "Unassigned"),
      h("span", { key: "project", className: "el-col-extra el-col-project" }, issue.project?.name ?? "—"),
      h("span", { key: "updated", className: "el-col-extra el-col-updated" }, updatedLabel(issue.updatedAt)),
    ];
    function renderRows(items: Issue[], statusLabel?: string) {
      return h("ul", { style: styles.list }, items.map((issue) => h("li", { key: issue.id },
        h("button", { type: "button", className: "el-issue-row", "data-open-issue": issue.id, "aria-describedby": statusLabel,
          "data-arrived": arrivedRecently(rt, issue.id) || undefined,
          onClick: (event) => onOpen(issue, event.currentTarget) },
          h("span", { className: "el-issue-id" }, marked(issue.identifier, highlight)),
          h("span", { className: "el-issue-title" }, marked(issue.title, highlight)),
          !groupByState && h(State, { state: issue.state }),
          ...extra(issue)))));
    }
    const moreStatus = moreStatusText(more);
    // A search's Linear-only results: one more group in this list, after the instant matches.
    const moreGroup = more && (more.issues.length || moreStatus)
      ? h("section", { className: "el-assignment-group el-more-from-linear", "aria-label": "More from Linear" },
          h("h3", { className: "el-group-head" }, h("span", null, "More from Linear"),
            more.issues.length ? h("span", { className: "el-group-count" }, more.issues.length) : null),
          moreStatus ? h("p", { role: "status", className: "el-search-status" }, moreStatus) : null,
          more.issues.length ? renderRows(more.issues) : null)
      : null;
    if (!groupByState) return h("div", { className: "el-issue-list", "data-columns": "flat" },
      h("div", { className: "el-list-head", "aria-hidden": true },
        h("span", null, "Issue"), h("span", null, "Title"), h("span", null, "Status"),
        h("span", { className: "el-col-extra" }, "Priority"), h("span", { className: "el-col-extra" }, "Assignee"),
        h("span", { className: "el-col-extra" }, "Project"), h("span", { className: "el-col-extra" }, "Updated")),
      renderRows(issues), moreGroup);
    const groups = new Map<string, Issue[]>();
    for (const issue of issues) {
      // The board's hidden lanes are hidden groups here too, so one choice holds in both views.
      if (hidden.includes(issue.state?.name)) continue;
      addToGroup(groups, JSON.stringify([issue.state?.name, issue.state?.type]), issue);
    }
    return h("div", { className: "el-assignment-groups el-issue-list", "data-columns": "grouped" }, [...groups].map(([key, items], index) => {
      const statusLabel = `${groupId}-${index}`;
      // Primary content stays open: each state is a plain section with a heading row, not a dropdown.
      return h("section", { key, className: "el-assignment-group", "aria-label": `${items[0].state?.name ?? "No status"} · ${items.length} ${items.length === 1 ? "issue" : "issues"}` },
        h("h3", { className: "el-group-head" },
          h(State, { state: items[0].state, id: statusLabel }),
          h("span", { className: "el-group-count" }, items.length)),
        renderRows(items, statusLabel));
    }));
  }

  return { IssueList, HiddenLanesMenu };
}
