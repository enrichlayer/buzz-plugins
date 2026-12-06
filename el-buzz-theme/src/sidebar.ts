// ---------------------------------------------------------------------------
// FRAGILE SURFACE: stock Buzz sidebar markup. Everything that depends on it is
// in this module. Buzz has no API for styling another plugin's sidebar entry.
//
// Verified against block/buzz-app desktop-v1.0.5 and main (2026-12-02):
// src/app/shell/AppShell.tsx renders sidebar pages in
// <nav aria-label="Pages" class="shell-pages">, one NavigationItem button
// (.navigation-item) per page with .shell-page-icon and .navigation-item-label
// (src/app/shell/PageNavigation.tsx, src/shared/design-system/ui/NavigationItem.tsx).
// This is not a versioned API. If the markup changes, no row matches, nothing
// is marked and no color is applied; the Settings card says the sidebar was not
// found. Only a data attribute is set on host rows, never style or content.
// ---------------------------------------------------------------------------
import { MARK } from "./constants";
import { entryLabel, parseColor } from "./preferences";

export const SIDEBAR_MARKUP = Object.freeze({
  row: 'nav[aria-label="Pages"] .navigation-item',
  label: ".navigation-item-label",
  icon: ".shell-page-icon",
});
const ENTRY_ATTRIBUTE = "data-el-entry-color";

/** Mark each sidebar row with its saved color; returns the labels found, in order. */
export function markSidebarEntries(document: ParentNode, entries: Readonly<Record<string, string>>): string[] {
  const found: string[] = [];
  for (const row of document.querySelectorAll(SIDEBAR_MARKUP.row)) {
    const label = entryLabel(row.querySelector(SIDEBAR_MARKUP.label)?.textContent);
    if (!label) continue;
    if (!found.includes(label)) found.push(label);
    const color = Object.hasOwn(entries, label) ? entries[label] : undefined;
    if (color) {
      if (row.getAttribute(ENTRY_ATTRIBUTE) !== color) row.setAttribute(ENTRY_ATTRIBUTE, color);
    } else if (row.hasAttribute(ENTRY_ATTRIBUTE)) {
      row.removeAttribute(ENTRY_ATTRIBUTE);
    }
  }
  return found;
}

export function unmarkSidebarEntries(document: ParentNode): void {
  for (const row of document.querySelectorAll(`[${ENTRY_ATTRIBUTE}]`)) row.removeAttribute(ENTRY_ATTRIBUTE);
}

/** One icon rule per distinct saved color; colors are validated #rrggbb only. */
export function sidebarEntryCss(entries: Readonly<Record<string, unknown>>): string {
  const colors = [...new Set(Object.values(entries).map(parseColor).filter((color): color is string => Boolean(color)))];
  return colors.map((color) =>
    `:root[${MARK}] ${SIDEBAR_MARKUP.row}[${ENTRY_ATTRIBUTE}="${color}"] ${SIDEBAR_MARKUP.icon} { color: ${color}; }\n`).join("");
}
