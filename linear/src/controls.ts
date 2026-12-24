// The small pieces every view draws with: status lines, workflow-state glyphs, icons, Buzz-style menus and search
// highlights.
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode, SVGProps } from "react";
import type { LinearState } from "./reads";
import type { LinearRuntime } from "./runtime";
import { highlightParts } from "./search";
import { styles } from "./styles";
import type { Issue } from "./types";

/** A search's "More from Linear": Linear's results the instant ones do not show, and whether that search runs or failed. */
export type SearchMore = { issues: Issue[]; searching: boolean; failed: boolean };

/** Closes a `details` menu on Escape and returns focus to its summary, as the card's Move menu does. */
export function closeMenuOnEscape(event: ReactKeyboardEvent<HTMLDetailsElement>): void {
  if (event.key !== "Escape" || !event.currentTarget.open) return;
  // A list opened from inside the menu draws in a portal: React bubbles its keys here, and its Escape is its own.
  if (!event.currentTarget.contains(event.target as Node)) return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.open = false;
  event.currentTarget.querySelector("summary")?.focus();
}
/** Closes the menu an item sits in and returns focus to its button, as picking from a Buzz menu does. */
export function closeMenuOf(element: Element): void {
  const menu = element.closest("details");
  if (!menu) return;
  menu.open = false;
  menu.querySelector("summary")?.focus();
}
/** A search's “More from Linear”: Linear's results not already shown, and a quiet line while it runs or when it failed. */
export const moreStatusText = (more: SearchMore | null) => (more?.searching ? "Searching Linear…" : more?.failed ? "Couldn't reach Linear; showing saved issues" : "");

export function createControls(rt: LinearRuntime) {
  const { React, h } = rt;
  const { useEffect, useRef } = React;

  /**
   * The one place a view says it is refreshing cached data, or that a background refresh failed.
   * A fixed-width slot, so the text never moves the layout. `loading`: a view's later pages are still arriving.
   */
  function RefreshNote({ states, retry, loading = false }: { states: readonly (LinearState<unknown> | null)[]; retry: () => void; loading?: boolean }) {
    const failed = states.find((s) => s?.status === "ready" && s.refreshError);
    const busy = states.some((s) => s?.status === "ready" && s.refreshing);
    return h("span", { className: "el-refresh", role: "status", "aria-live": "polite" },
      failed
        ? h(React.Fragment, null, h("span", { title: failed.refreshError }, "Could not refresh"), " · ",
            h("button", { type: "button", className: "el-link-button", onClick: retry }, "Retry"))
        : busy ? "Updating…" : loading ? "Loading…" : null);
  }

  /** A quiet status line (a read in progress, or nothing to show). */
  const notice = (text: string) => h("p", { role: "status", className: "el-notice", style: styles.subtle }, text);

  function Status({ state, retry, empty, loading = "Loading from Linear…" }: { state: LinearState<unknown>; retry: () => void; empty?: string; loading?: string }) {
    if (state.status === "loading") {
      return notice(loading);
    }
    if (state.status === "error") {
      return h(
        "div",
        { role: "alert", className: "el-notice", style: styles.row },
        h("span", null, state.message),
        h("button", { type: "button", style: styles.button, onClick: retry }, "Try again"),
      );
    }
    if (empty) return notice(empty);
    return null;
  }

  const icon = (path: string, props: SVGProps<SVGSVGElement> = {}) => h("svg", { width:16, height:16, viewBox:"0 0 16 16", fill:"none", "aria-hidden":true, ...props }, h("path", {d:path,stroke:"currentColor",strokeWidth:1.5,strokeLinecap:"round",strokeLinejoin:"round"}));
  /** Linear's workflow-state glyph: dashed for triage and backlog, half-filled when started, and so on. */
  const stateGlyph = (type: string | undefined, props: SVGProps<SVGSVGElement>) =>
    h("svg", {viewBox:"0 0 16 16",fill:"none","aria-hidden":true,...props},
      h("circle",{cx:8,cy:8,r:6,stroke:"currentColor",strokeWidth:1.5,strokeDasharray:type === "backlog" || type === "triage" ? "2 2" : undefined}),
      type === "completed" ? h("path",{d:"M4.5 8l2.5 2.5 4.5-5",stroke:"currentColor",strokeWidth:1.5}) : type === "started" ? h("path",{d:"M8 2a6 6 0 010 12z",fill:"currentColor"}) : type === "canceled" ? h("path",{d:"M4 4l8 8",stroke:"currentColor",strokeWidth:1.5}) : null);
  function State({ state, id }: { state: { name: string; type?: string } | null | undefined; id?: string }) {
    const type=state?.type;
    return h("span", {id, className:"el-state", "data-state-type":type},
      stateGlyph(type, {className:"el-state-icon"}),
      h("span", {className:"el-state-name"}, state?.name ?? "No status"));
  }

  const moreGlyph = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": true },
    [3, 8, 13].map((x) => h("circle", { key: x, cx: x, cy: 8, r: 1.1 })));
  const chevronGlyph = () => h("svg", { width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "el-menu-chevron" }, h("path", { d: "M4 6l4 4 4-4" }));
  const checkGlyph = () => h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: "M3.5 8.5l3 3 6-7" }));

  /**
   * A Buzz menu button and its popup (.buzz-menu-popup), drawn with details/summary like the card's Move
   * menu: Escape returns focus to the button, and a click outside closes it.
   */
  function MenuButton({ className, label, button, children }: { className: string; label: string; button: ReactNode; children?: ReactNode }) {
    const menu = useRef<HTMLDetailsElement>(null);
    useEffect(() => {
      // A pointer event's target is a node (the DOM types any event's target as EventTarget).
      const closeOutside = (event: PointerEvent) => { if (menu.current?.open && !menu.current.contains(event.target as Node | null)) menu.current.open = false; };
      document.addEventListener("pointerdown", closeOutside);
      return () => document.removeEventListener("pointerdown", closeOutside);
    }, []);
    return h("details", { ref: menu, className: `el-menu ${className}`, onKeyDown: closeMenuOnEscape },
      h("summary", { "aria-label": label, title: label }, button, chevronGlyph()),
      h("div", { className: "el-move-menu el-menu-popup" }, children));
  }
  /** A checkbox row in a menu (.buzz-menu-item with a check indicator); it stays open to set several. */
  function MenuCheck({ label, description = label, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
    return h("label", { className: "el-menu-item el-menu-check", title: description !== label ? description : undefined },
      h("input", { type: "checkbox", "aria-label": description, checked, onChange: (event) => onChange(event.target.checked) }),
      h("span", null, label));
  }

  /** Text with the search's matches marked (text nodes only; the matched text in a <mark>). */
  const marked = (text: string, term: string) => (term
    ? highlightParts(text, term).map((part, index) => (part.match ? h("mark", { key: index, className: "el-match" }, part.text) : part.text))
    : text);

  return { RefreshNote, notice, Status, icon, stateGlyph, State, moreGlyph, checkGlyph, MenuButton, MenuCheck, marked };
}
export type Controls = ReturnType<typeof createControls>;
