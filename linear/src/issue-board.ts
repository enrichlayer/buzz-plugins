// The board: a lane per workflow state with its cards, drag and drop or the card's Move menu to reorder or change
// state, lane menus to hide a lane, Jump to lane, and a search's "More from Linear" lane.
import type { DetailsHTMLAttributes, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { boardColumns } from "./board";
import { addToGroup } from "./collections";
import type { Controls, SearchMore } from "./controls";
import { closeMenuOnEscape, moreStatusText } from "./controls";
import type { LinearRuntime } from "./runtime";
import { arrivedRecently } from "./saved-sync";
import { createChoiceList } from "./standard/choice-list";
import { boardSelectStyle, styles } from "./styles";
import type { Issue, Team, WorkflowState } from "./types";

/** A pointer press on a board card, a drag once it moves past the threshold. */
type Gesture = { issue: Issue; pointerId: number; x: number; y: number; element: Element; clientX: number; clientY: number; active?: boolean; frame?: number };
/** Where a dragged card would land: a lane, before a card or at its end. */
type DropTarget = { name: string; before: string | null };
/** The board's props: the issues and teams, moves in flight and their errors, and the same search extras as the list. */
type IssueBoardProps = {
  issues: Issue[];
  teams: readonly Team[];
  moving: Readonly<Record<string, boolean>>;
  moveErrors: Readonly<Record<string, string>>;
  onMove: (issue: Issue, state: WorkflowState | undefined, name: string, cards: Issue[], index: number) => void;
  onOpen: (issue: Issue, element: HTMLElement) => void;
  caption?: ReactNode;
  hidden?: string[];
  onHideLane?: (name: string) => void;
  highlight?: string;
  more?: SearchMore | null;
};

export function createIssueBoard(rt: LinearRuntime, { State, MenuButton, marked, moreGlyph }: Controls) {
  const { React, h } = rt;
  const ChoiceList = createChoiceList(rt.ctx);
  const { useEffect, useRef, useState } = React;

  /**
   * Board scroll model: the board fills the height left under the page header, and nothing scrolls
   * the page while it fits. The board scrolls sideways across lanes; each lane scrolls its own cards
   * (overscroll contained, lane header fixed above them). A pointer press is not captured until it
   * moves past the drag threshold, so wheel and trackpad scrolling over a card always reach the lane.
   */
  function IssueBoard({ issues, teams, moving, moveErrors, onMove, onOpen, caption = null,
    hidden = [], onHideLane = () => {}, highlight = "", more = null }: IssueBoardProps) {
    const board = useRef<HTMLDivElement>(null);
    const moveFocus = useRef<{ id: string; selector: string } | null>(null);
    const preview = useRef<HTMLDivElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const suppressClick = useRef(false);
    const [dragging, setDragging] = useState<Issue | null>(null);
    const [target, setTarget] = useState<DropTarget | null>(null);
    const teamStates = new Map(teams.map((team) => [team.id, team.states?.nodes ?? []]));
    const columns = boardColumns(teams.filter((team) => issues.some((issue) => issue.team?.id === team.id)));
    const groups = new Map(columns.map((column): [string, Issue[]] => [column.name, []]));
    for (const issue of issues) {
      if (!issue.state?.name) continue;
      if (!groups.has(issue.state.name)) columns.push(issue.state);
      addToGroup(groups, issue.state.name, issue);
    }
    for (const cards of groups.values()) {
      cards.sort((a, b) => a.sortOrder - b.sortOrder || a.identifier.localeCompare(b.identifier));
    }
    // Hidden lanes are left out of the board and Jump to lane; their issues stay in Linear as they are.
    const lanes = columns.filter((column) => !hidden.includes(column.name));
    const hideFocus = useRef(false);
    React.useLayoutEffect(() => {
      if (!hideFocus.current) return;
      hideFocus.current = false;
      board.current?.parentElement?.querySelector<HTMLElement>(".el-view-menu > summary")?.focus();
    }, [hidden]);
    function hideLane(name: string) {
      hideFocus.current = true;
      onHideLane(name);
    }

    function move(issue: Issue, name: string, index: number) {
      const focused = document.activeElement;
      if (focused?.closest<HTMLElement>("[data-linear-card]")?.dataset.linearCard === issue.id) {
        moveFocus.current = { id: issue.id, selector: focused.closest("details") ? "summary" : ".el-card-title" };
      }
      const state = teamStates.get(issue.team?.id)?.find((item) => item.name === name);
      onMove(issue, state, name, groups.get(name) ?? [], index);
    }

    React.useLayoutEffect(() => {
      const pending = moveFocus.current;
      if (!pending) return;
      // Crossing lanes remounts the card. Restore keyboard focus after both the move and a rollback.
      const focused = document.activeElement;
      if (focused === document.body) {
        // The board is mounted while its layout effect runs: ?. only tells TypeScript so.
        const card = [...board.current?.querySelectorAll<HTMLElement>("[data-linear-card]") ?? []].find((node) => node.dataset.linearCard === pending.id);
        card?.querySelector<HTMLElement>(pending.selector)?.focus();
      } else if (focused?.closest<HTMLElement>("[data-linear-card]")?.dataset.linearCard !== pending.id) {
        moveFocus.current = null;
      }
      if (!moving[pending.id]) moveFocus.current = null;
    }, [issues, moving]);

    function jumpToLane(name: string) {
      // A lane's data-linear-state, read as an attribute (as dataset reads it) since children are typed as any Element.
      const lane = [...board.current?.children ?? []].find((node) => node.getAttribute("data-linear-state") === name);
      if (!lane) return;
      lane.querySelector("h3")?.focus({ preventScroll: true });
      lane.scrollIntoView?.({ block: "nearest", inline: "start" });
    }

    function hitTarget(event: { clientX: number; clientY: number }, id: string): DropTarget | null {
      const column = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-linear-state]");
      if (!column || !board.current?.contains(column)) return null;
      const cards = [...column.querySelectorAll<HTMLElement>("[data-linear-card]")].filter((node) => node.dataset.linearCard !== id);
      const before = cards.find((node) => {
        const box = node.getBoundingClientRect();
        return event.clientY < box.top + box.height / 2;
      });
      // The column matched [data-linear-state], so it has the attribute: ?? "" only tells TypeScript so.
      return { name: column.dataset.linearState ?? "", before: before?.dataset.linearCard ?? null };
    }

    function clearDrag() {
      const drag = gesture.current;
      if (drag?.frame != null) window.cancelAnimationFrame(drag.frame);
      gesture.current = null;
      setDragging(null);
      setTarget(null);
    }
    useEffect(() => {
      const escape = (event: KeyboardEvent) => {
        if (event.key === "Escape" && gesture.current) clearDrag();
      };
      window.addEventListener("keydown", escape);
      return () => {
        window.removeEventListener("keydown", escape);
        if (gesture.current?.frame != null) window.cancelAnimationFrame(gesture.current.frame);
      };
    }, []);

    function drawDrag() {
      const drag = gesture.current;
      if (!drag?.active || !board.current) return;
      const { clientX, clientY } = drag;
      if (preview.current) {
        preview.current.style.left = `${clientX + 12}px`;
        preview.current.style.top = `${clientY + 12}px`;
      }
      const rect = board.current.getBoundingClientRect();
      const speed = (point: number, start: number, end: number) => point < start + 36 ? -14 : point > end - 36 ? 14 : 0;
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        board.current.scrollLeft += speed(clientX, rect.left, rect.right);
        // Vertical scrolling belongs to the lane under the pointer.
        const lane = document.elementFromPoint(clientX, clientY)?.closest(".el-lane-cards");
        if (lane && board.current.contains(lane)) {
          const box = lane.getBoundingClientRect();
          lane.scrollTop += speed(clientY, box.top, box.bottom);
        }
      }
      const next = hitTarget(drag, drag.issue.id);
      setTarget((current) => current?.name === next?.name && current?.before === next?.before ? current : next);
      drag.frame = window.requestAnimationFrame?.(drawDrag);
    }

    function startPointer(event: ReactPointerEvent<HTMLElement>, issue: Issue) {
      // A pointer event on a card targets an element in it (the DOM types any event's target as EventTarget).
      const element = event.target as Element;
      // Buzz's list opens in a portal: React brings its presses here, but they are not on the card.
      if (!event.currentTarget.contains(element)) return;
      if (event.button !== 0 || gesture.current || moving[issue.id] || element.closest(".el-card-actions")) return;
      suppressClick.current = false;
      // No capture yet: a press that does not move stays a click, and wheel scrolling is untouched. clientX and
      // clientY start at the press (movePointer sets them before anything reads them).
      gesture.current = { issue, pointerId: event.pointerId, x: event.clientX, y: event.clientY, element, clientX: event.clientX, clientY: event.clientY };
    }
    function movePointer(event: ReactPointerEvent<HTMLDivElement>) {
      const drag = gesture.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.clientX = event.clientX;
      drag.clientY = event.clientY;
      if (drag.active || Math.hypot(drag.clientX - drag.x, drag.clientY - drag.y) < 6) return;
      drag.active = true;
      // Past the threshold: capture so the drag keeps its pointer outside the card.
      try { drag.element?.setPointerCapture?.(drag.pointerId); } catch { /* the pointer is already gone */ }
      suppressClick.current = true;
      setDragging(drag.issue);
      drawDrag();
    }
    function endPointer(event: ReactPointerEvent<HTMLDivElement>) {
      const drag = gesture.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const destination = drag.active && hitTarget(event, drag.issue.id);
      clearDrag();
      if (!destination) return;
      const rest = (groups.get(destination.name) ?? []).filter((card) => card.id !== drag.issue.id);
      const index = destination.before ? rest.findIndex((card) => card.id === destination.before) : rest.length;
      if (index >= 0) move(drag.issue, destination.name, index);
    }

    /** A card's title button: its identifier and title, with the search's matches marked; it opens the issue. */
    const cardTitle = (issue: Issue) => h("button", { type: "button", style: styles.cardButton, className: "el-card-title", "data-open-issue": issue.id,
      onClick: (event) => onOpen(issue, event.currentTarget) },
      h("span", { className: "el-issue-id" }, marked(issue.identifier, highlight)),
      h("span", { style: styles.cardTitle }, marked(issue.title, highlight)));
    /** A lane's heading: what it holds, then its count. */
    const laneTitle = (...children: ReactNode[]) => h("h3", { style: { ...styles.columnTitle, margin: 0 }, tabIndex: -1 }, ...children);

    return h(React.Fragment, null,
      // One quiet line above the lanes: the result caption, then Jump to lane at its end.
      h("div", { className: "el-board-nav" },
        caption,
        h(MenuButton, { className: "el-jump", label: "Jump to lane", button: "Jump to lane" },
          lanes.map((column) => h("button", { key: column.name, type: "button", className: "el-menu-item", value: column.name,
            "aria-label": `${column.name}, ${groups.get(column.name)?.length}`,
            onClick: (event) => { const menu = event.currentTarget.closest("details"); if (menu) menu.open = false; jumpToLane(column.name); } },
          h(State, { state: column }), h("span", { className: "el-menu-hint" }, groups.get(column.name)?.length))))),
      h("div", {
      ref: board, style: styles.board, "aria-label": "Linear kanban board",
      onPointerMove: movePointer, onPointerUp: endPointer,
      onPointerCancel: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onLostPointerCapture: (event) => { if (gesture.current?.pointerId === event.pointerId) clearDrag(); },
      onClickCapture: (event) => {
        if (suppressClick.current && event.detail > 0) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
      lanes.map((column) => {
        const cards = groups.get(column.name) ?? []; // every lane has its group: ?? [] only tells TypeScript so
        const isTarget = target?.name === column.name;
        return h("section", {
          key: column.name, "data-linear-state": column.name, className: "el-column", style: styles.column,
          "data-drop": isTarget || undefined, "aria-label": `${column.name} column`,
        },
          h("div", { className: "el-lane-head", title: column.name },
            laneTitle(h(State, { state: column }), h("span", { className: "el-count" }, cards.length)),
            h("details", { className: "el-lane-actions", onKeyDown: closeMenuOnEscape },
              h("summary", { "aria-label": `${column.name} lane options`, title: "Lane options" }, moreGlyph()),
              h("div", { className: "el-move-menu" },
                h("button", { type: "button", onClick: () => hideLane(column.name) }, "Hide lane")))),
          h("div", { className: "el-lane-cards" },
          !cards.length && h("p", { className: "el-column-empty" }, "No issues"),
          cards.map((issue, index) => {
            const states = [...(teamStates.get(issue.team?.id) ?? [])].sort((a, b) => a.position - b.position);
            const busy = Boolean(moving[issue.id]);
            return h("article", {
              key: issue.id, className: "el-board-card", style: styles.card,
              "data-linear-card": issue.id, "data-arrived": arrivedRecently(rt, issue.id) || undefined, "data-lifted": dragging?.id === issue.id || undefined,
              "data-insert": isTarget && target.before === issue.id || undefined,
              onPointerDown: (event) => startPointer(event, issue),
              onDragStart: (event) => event.preventDefault(),
              onKeyDown: (event) => {
                if (busy || !event.altKey || !event.shiftKey || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                event.preventDefault();
                move(issue, column.name, event.key === "ArrowUp" ? 0 : cards.length - 1);
              },
            },
              cardTitle(issue),
              h("div", { className: "el-card-meta" },
                issue.priorityLabel && h("span", null, issue.priorityLabel),
                issue.project?.name && h("span", null, issue.project.name)),
              h<DetailsHTMLAttributes<HTMLDetailsElement>, HTMLDetailsElement>("details", { className: "el-card-actions", onKeyDown: closeMenuOnEscape },
                h("summary", { "aria-label": `Move ${issue.identifier}`, title: "Move issue" }, moreGlyph()),
                h("div", { className: "el-move-menu" },
                  h("button", { type: "button", disabled: busy || index === 0, onClick: () => move(issue, column.name, index - 1) }, "Move up"),
                  h("button", { type: "button", disabled: busy || index === cards.length - 1, onClick: () => move(issue, column.name, index + 1) }, "Move down"),
                  h("label", { style: styles.meta }, "Workflow state", h(ChoiceList, { label: `Move ${issue.identifier} to workflow state`, value: issue.state.id,
                    disabled: busy || !states.length, style: boardSelectStyle,
                    onValueChange: (next) => {
                      const state = states.find((item) => item.id === next);
                      if (!state) return;
                      // Focus is in the list's popup, not on the card, when a choice is made: say where it returns.
                      moveFocus.current = { id: issue.id, selector: "summary" };
                      move(issue, state.name, 0);
                    }, options: states.map((state) => ({ value: state.id, label: state.name })) })))),
              busy && h("span", { role: "status", style: styles.meta }, "Saving to Linear…"),
              moveErrors[issue.id] && h("span", { role: "alert", style: styles.meta }, moveErrors[issue.id]));
          }),
          h("div", { className: "el-board-end", "data-insert": isTarget && !target.before || undefined })));
      }),
      // A search's Linear-only results: one more lane at the board's end (open only; move them once in their own view).
      more && (more.issues.length || moreStatusText(more)) ? h("section", { key: "more-from-linear", className: "el-column el-more-from-linear",
        style: styles.column, "aria-label": "More from Linear" },
        h("div", { className: "el-lane-head" },
          laneTitle("More from Linear", more.issues.length ? h("span", { className: "el-count" }, more.issues.length) : null)),
        h("div", { className: "el-lane-cards" },
          moreStatusText(more) ? h("p", { role: "status", className: "el-search-status" }, moreStatusText(more)) : null,
          more.issues.map((issue) => h("article", { key: issue.id, className: "el-board-card", style: styles.card, "data-linear-card": issue.id },
            cardTitle(issue),
            h("div", { className: "el-card-meta" }, h(State, { state: issue.state }),
              issue.project?.name && h("span", null, issue.project.name)))))) : null,
      dragging && h("div", { ref: preview, className: "el-drag-preview", "aria-hidden": true },
        `${dragging.identifier} · ${dragging.title}`)));
  }

  return { IssueBoard };
}
