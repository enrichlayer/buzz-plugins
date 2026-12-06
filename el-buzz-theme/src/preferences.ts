// The person's saved choices, per device: the palette (its own key) and the appearance (theme and sidebar colors).
import { ACCENT_PREFERENCE, APPEARANCE_PREFERENCE, MAX_ENTRY_LABEL, MAX_SIDEBAR_ENTRIES } from "./constants";
import { HEX_COLOR, THEME_COLOR_OPTIONS, parseAccent } from "./palette";
import { hasFields, isObject } from "./standard/json";
import { readStored } from "./standard/storage";
import type { Appearance } from "./types";

/** The saved palette; Enrich Layer when none is saved or storage cannot be read (parseAccent(null)). */
export function readAccent(): string {
  return parseAccent(readStored(ACCENT_PREFERENCE));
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
  if (!isObject(value)) return { colors, entries };
  const savedColors = value.colors;
  for (const option of THEME_COLOR_OPTIONS) {
    const color = parseColor(hasFields(savedColors) ? savedColors[option.id] : undefined);
    if (color) colors[option.id] = color;
  }
  const saved = isObject(value.entries) ? Object.entries(value.entries) : [];
  for (const [name, colorValue] of saved) {
    if (Object.keys(entries).length >= MAX_SIDEBAR_ENTRIES) break;
    const label = entryLabel(name);
    const color = parseColor(colorValue);
    if (label && color) entries[label] = color;
  }
  return { colors, entries };
}

/** The saved appearance; none saved, or storage that cannot be read, is parseAppearance(null). */
export function readAppearance(): Appearance {
  return parseAppearance(readStored(APPEARANCE_PREFERENCE));
}
