// The person's saved choices, per device: the palette (its own key) and the appearance (theme and sidebar colors).
import { ACCENT_PREFERENCE, APPEARANCE_PREFERENCE, MAX_ENTRY_LABEL, MAX_SIDEBAR_ENTRIES } from "./constants";
import { HEX_COLOR, SAGE, THEME_COLOR_OPTIONS, parseAccent } from "./palette";
import type { Appearance } from "./types";

/** Any object, read field by field as unknown (saved JSON, a caller's value). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** A value whose fields `value?.[key]` reads: an object or a function (a primitive has none of the color ids). */
function hasFields(value: unknown): value is Readonly<Record<string, unknown>> {
  return isRecord(value) || typeof value === "function";
}

export function readAccent(): string {
  try {
    const saved = localStorage.getItem(ACCENT_PREFERENCE);
    return parseAccent(saved);
  } catch {
    return SAGE;
  }
}

export function parseColor(value: unknown): string | null {
  const color = typeof value === "string" ? value.trim().toLowerCase() : "";
  return HEX_COLOR.test(color) ? color : null;
}

/** A sidebar label as Buzz shows it, bounded; empty when unusable. */
export function entryLabel(text: unknown): string {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_ENTRY_LABEL);
}

/** Saved appearance as `{ colors, entries }`; anything invalid is dropped, never thrown. */
export function parseAppearance(raw: unknown): Appearance {
  let value = raw;
  if (typeof raw === "string") {
    try { value = JSON.parse(raw); } catch { value = null; }
  }
  const colors: Appearance["colors"] = {};
  const entries: Appearance["entries"] = {};
  if (!isRecord(value)) return { colors, entries };
  const savedColors = value.colors;
  for (const option of THEME_COLOR_OPTIONS) {
    const color = parseColor(hasFields(savedColors) ? savedColors[option.id] : undefined);
    if (color) colors[option.id] = color;
  }
  const saved = isRecord(value.entries) ? Object.entries(value.entries) : [];
  for (const [name, colorValue] of saved) {
    if (Object.keys(entries).length >= MAX_SIDEBAR_ENTRIES) break;
    const label = entryLabel(name);
    const color = parseColor(colorValue);
    if (label && color) entries[label] = color;
  }
  return { colors, entries };
}

export function readAppearance(): Appearance {
  try {
    return parseAppearance(localStorage.getItem(APPEARANCE_PREFERENCE));
  } catch {
    return parseAppearance(null);
  }
}
