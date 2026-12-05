// The Enrich Layer palette as Buzz tokens: neutrals, an accent ramp, status roles and the focus ring, scoped to
// Buzz's dark mode, and the colors a person can change in Settings.
import { MARK } from "./constants";
import type { ThemeColorId, ThemeColors, Tokens } from "./types";

/** "Buzz default": Buzz's own scheme in Light and Dark, with nothing overridden. */
export const BUZZ_PALETTE = "buzz";

// Canonical Enrich Layer values (same source as the 0.X el-buzz.json theme).
export const SAGE = "#869978";
export const PINK = "#fa4b9a";
export const PAGE = "#282828";
const INK = "#111827";

const SCOPE = [
  `:root[data-color-mode="dark"][${MARK}]`,
  `:root[data-color-mode="dark"][${MARK}] .dark`,
].join(",\n");

/** The only two choices, in picker order; the first is the default. */
export const ACCENT_CHOICES: readonly Readonly<{ label: string; value: string }>[] = Object.freeze([
  Object.freeze({ label: "Enrich Layer", value: SAGE }),
  Object.freeze({ label: "Buzz default", value: BUZZ_PALETTE }),
]);

export const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** A saved preference as one of the two choices. Anything else, including an
 * earlier preset, custom color or "stock", is the default: Enrich Layer. */
export function parseAccent(value: unknown): string {
  const choice = typeof value === "string" ? value.trim().toLowerCase() : "";
  return ACCENT_CHOICES.some((option) => option.value === choice) ? choice : SAGE;
}

// Text on a filled accent stays readable: dark ink on light accents, white on dark ones.
function contrastInk(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(color.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.18 ? INK : "#ffffff";
}

const NEUTRAL_TOKENS: Tokens = {
  "--neutral-1": "#232323",
  "--neutral-2": "#262626",
  "--neutral-3": PAGE,
  "--neutral-4": "#2d2d2d",
  "--neutral-5": "#4d4d4d",
  "--neutral-6": "#595959",
  "--neutral-7": "#6b6b6b",
  "--neutral-8": "#808080",
  "--neutral-9": "#8c8c8c",
  "--neutral-10": "#a1a1aa",
  "--neutral-11": "#c7c7c7",
  "--neutral-12": "#ffffff",
  "--neutral-raised": "#313131",
  "--neutral-navigation-quiet": "#2a2a2a",
  "--neutral-quiet-hover": "#343633",
  "--bubble-received": "#313131",
  "--bubble-neutral": "#343633",
  "--neutral-standard-text": "#ffffff",
  "--neutral-navigation-text": "#c7c7c7",
  "--neutral-navigation-unread": "#ffffff",
  "--neutral-inset-subtle": "#262626",
  "--neutral-action-pressed": "#c7c7c7",
  "--neutral-status-ink": INK,
  "--neutral-avatar-on-white": INK,
  "--text-avatar-fallback": "var(--neutral-12)",
  "--link-hover": "var(--accent-link-hover)",
  "--popover-glass-fill": "rgb(42 42 42 / 90%)",
  "--bg-scrim": "#00000060",
};

// One accent ramp from one color, mixed toward the page and toward white.
function accentTokens(color: string): Tokens {
  const on = (percent: number) => `color-mix(in srgb, ${color} ${percent}%, ${PAGE})`;
  const lift = (percent: number) => `color-mix(in srgb, ${color}, white ${percent}%)`;
  const ink = contrastInk(color);
  return {
    "--accent-1": on(6),
    "--accent-2": on(10),
    "--accent-3": on(18),
    "--accent-4": on(26),
    "--accent-5": on(34),
    "--accent-6": on(44),
    "--accent-7": on(56),
    "--accent-8": on(72),
    "--accent-9": color,
    "--accent-10": lift(12),
    "--accent-11": lift(35),
    "--accent-12": lift(80),
    "--accent-contrast": ink,
    "--accent-ink": ink,
    "--accent-pressed": on(84),
    "--accent-link": lift(35),
    "--accent-link-hover": lift(55),
    "--accent-overlay": `color-mix(in srgb, ${color} 24%, transparent)`,
    "--accent-overlay-hover": `color-mix(in srgb, ${color} 32%, transparent)`,
    "--accent-overlay-soft": `color-mix(in srgb, ${color} 16%, transparent)`,
    "--accent-overlay-quiet": `color-mix(in srgb, ${color} 10%, transparent)`,
    "--accent-overlay-highlight": `color-mix(in srgb, ${PINK} 22%, transparent)`,
  };
}

// Enrich Layer's muted semantic status colors. Raw categorical/chart palettes
// stay distinct; these roles cover actual success/warning/danger UI.
const STATUS_TOKENS: Tokens = {
  "--text-danger": "#f0a0a0",
  "--text-call-leave": "#f0a0a0",
  "--border-danger": "#e88a8a",
  "--affordance-danger": "rgb(232 138 138 / 16%)",
  "--affordance-danger-hover": "rgb(232 138 138 / 24%)",
  "--affordance-danger-pressed": "rgb(232 138 138 / 32%)",
  "--surface-status-danger": "#4a1419",
  "--affordance-call-decline": "#e88a8a",
  "--affordance-call-decline-hover": "#f0a0a0",
  "--text-warning": "#d4b76a",
  "--warning-bg": "var(--affordance-warning)",
  "--warning-text": "var(--text-warning)",
  "--border-warning": "#d4b76a",
  "--affordance-warning": "rgb(212 183 106 / 20%)",
  "--icon-status-progress": "#d4b76a",
  "--status-away": "#d4b76a",
  "--surface-find-match": "#d4b76a",
  "--surface-find-match-active": "#ffb86c",
  "--surface-search-match": "#d4b76a",
  "--text-search-match": INK,
  "--text-on-find-match": INK,
  "--text-success": "#8fc9a3",
  "--success-bg": "var(--affordance-success)",
  "--success-border": "var(--border-success-subtle)",
  "--success-text": "var(--text-success)",
  "--icon-status-complete": "#8fc9a3",
  "--icon-success": "#8fc9a3",
  "--status-online": "#8fc9a3",
  "--status-availability-online": "#8fc9a3",
  "--status-avatar-online": "#8fc9a3",
  "--status-avatar-online-border": "#8fc9a3",
  "--status-offline": "#a1a1aa",
  "--border-success-subtle": "#6b9b7a",
  "--affordance-success": "rgb(107 155 122 / 20%)",
  "--affordance-success-hover": "rgb(107 155 122 / 28%)",
  "--affordance-success-pressed": "rgb(107 155 122 / 36%)",
  "--surface-status-success": "#6b9b7a",
  "--text-on-status-success": INK,
  "--text-on-status": "#ffffff",
  "--affordance-call-join": "#6b9b7a",
  "--affordance-call-join-hover": "#8fc9a3",
  "--destructive": "#dc2626",
};

const FOCUS_TOKENS: Tokens = { "--border-focus": PINK };

/** Theme colors a person can change in Settings; each default is the shipped value. */
export const THEME_COLOR_OPTIONS: readonly Readonly<{ id: ThemeColorId; label: string; color: string }>[] = Object.freeze([
  Object.freeze({ id: "focus", label: "Keyboard focus ring", color: PINK }),
  Object.freeze({ id: "success", label: "Success", color: "#8fc9a3" }),
  Object.freeze({ id: "warning", label: "Warning", color: "#d4b76a" }),
  Object.freeze({ id: "danger", label: "Danger", color: "#e88a8a" }),
]);

// A chosen theme color reassigns only tokens the shipped theme already declares,
// so the declaration count and the coverage audit are unchanged.
export function themeColorTokens(colors: ThemeColors = {}): Tokens {
  const tokens: Tokens = {};
  const mix = (color: string, percent: number, base = "transparent") => `color-mix(in srgb, ${color} ${percent}%, ${base})`;
  const lift = (color: string, percent: number) => `color-mix(in srgb, ${color}, white ${percent}%)`;
  if (colors.focus) tokens["--border-focus"] = colors.focus;
  const success = colors.success;
  if (success) Object.assign(tokens, {
    "--text-success": lift(success, 15),
    "--icon-status-complete": success, "--icon-success": success,
    "--status-online": success, "--status-availability-online": success,
    "--status-avatar-online": success, "--status-avatar-online-border": success,
    "--border-success-subtle": success,
    "--affordance-success": mix(success, 20), "--affordance-success-hover": mix(success, 28),
    "--affordance-success-pressed": mix(success, 36),
    "--surface-status-success": success, "--text-on-status-success": contrastInk(success),
    "--affordance-call-join": success, "--affordance-call-join-hover": lift(success, 15),
  });
  const warning = colors.warning;
  if (warning) Object.assign(tokens, {
    "--text-warning": warning, "--border-warning": warning,
    "--affordance-warning": mix(warning, 20),
    "--icon-status-progress": warning, "--status-away": warning,
    "--surface-find-match": warning, "--surface-search-match": warning,
    "--text-search-match": contrastInk(warning), "--text-on-find-match": contrastInk(warning),
  });
  const danger = colors.danger;
  if (danger) Object.assign(tokens, {
    "--text-danger": lift(danger, 15), "--text-call-leave": lift(danger, 15),
    "--border-danger": danger,
    "--affordance-danger": mix(danger, 16), "--affordance-danger-hover": mix(danger, 24),
    "--affordance-danger-pressed": mix(danger, 32),
    "--surface-status-danger": mix(danger, 30, PAGE),
    "--affordance-call-decline": danger, "--affordance-call-decline-hover": lift(danger, 15),
  });
  return tokens;
}

/** `accent` is BUZZ_PALETTE (only the person's own color picks), a #rrggbb color,
 * or null to keep Buzz's Appearance accent on the Enrich Layer palette. */
export function themeTokens(accent: string | null = SAGE, colors: ThemeColors = {}): Tokens {
  if (accent === BUZZ_PALETTE) return themeColorTokens(colors);
  return {
    ...NEUTRAL_TOKENS,
    ...(accent ? accentTokens(accent) : {}),
    ...STATUS_TOKENS,
    ...FOCUS_TOKENS,
    ...themeColorTokens(colors),
  };
}
export const TOKEN_COUNT = Object.keys(themeTokens(SAGE)).length;

export function themeCss(accent: string | null = SAGE, colors: ThemeColors = {}): string {
  const tokens = themeTokens(accent, colors);
  if (Object.keys(tokens).length === 0) return "";
  const body = Object.entries(tokens)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  return `${SCOPE} {\n${body}\n}\n`;
}
