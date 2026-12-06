// The theme's own types.

/** CSS custom properties by name: `--accent-9` → `#869978`. */
export type Tokens = Record<string, string>;

/** The theme colors a person can change in Settings (THEME_COLOR_OPTIONS). */
export type ThemeColorId = "focus" | "success" | "warning" | "danger";

/** Saved theme colors, each a validated #rrggbb; an absent one keeps the shipped value. */
export type ThemeColors = Partial<Record<ThemeColorId, string>>;

/** Saved appearance: theme colors and sidebar entry colors (label → #rrggbb). */
export type Appearance = {
  colors: ThemeColors;
  entries: Record<string, string>;
};

/** How the host's color tokens relate to the Enrich Layer palette (auditThemeTokenCoverage). */
export type Coverage = {
  direct: string[];
  inherited: string[];
  intentional: string[];
  unclassified: string[];
  unavailable: boolean;
};

/**
 * What the theme reports on <html data-el-buzz-theme-status>: "stock" on Buzz's palette, "inactive" in light mode,
 * "active" when dark mode shows the palette, "check" when a computed token differs.
 */
export type ThemeStatus = "inactive" | "stock" | "active" | "check";

/** The state the Settings card and the Appearance page draw. */
export type ThemeSnapshot = {
  accent: string;
  appearance: Appearance;
  sidebarEntries: string[];
  preferenceError: string;
  status: ThemeStatus;
  diagnostics: Coverage | undefined;
  missing: string[];
};

/** A run of code text and how it is colored; "plain" is drawn as text. */
export type SyntaxToken = {
  text: string;
  kind: "plain" | "comment" | "string" | "value" | "keyword" | "added" | "removed";
};
