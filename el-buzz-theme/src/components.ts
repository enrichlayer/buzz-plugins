// What the theme draws: the highlighted code block, the Settings card's icon, and the Appearance controls shared by
// the Settings card and the Appearance page.
import type { Context, Navigation, Page } from "@buzz/author";
import type { ChangeEvent, ComponentProps, ComponentPropsWithoutRef, FC, ReactNode } from "react";
import { ACCENT_CHOICES, BUZZ_PALETTE, THEME_COLOR_OPTIONS, TOKEN_COUNT } from "./palette";
import { parseAppearance, parseColor } from "./preferences";
import { syntaxTokens } from "./syntax";
import type { Appearance, ThemeColorId, ThemeSnapshot } from "./types";

type ReactApi = Context["react"];
/** ctx.navigation as a host may give it: the SDK types it as always there, but a host without plugin navigation
 * has no `open`, and the controls then name Settings → Plugins instead of linking to it. */
type HostNavigation = Readonly<{ open?: Navigation["open"] }> | undefined;
/** Buzz's props for a page component (the SDK exports the page type, not its props type). */
type PageProps = ComponentProps<Page["component"]>;

/** A fenced code block, as Buzz's code-block contribution passes it. */
export type SyntaxCodeProps = { code: string; language: string };

export function createSyntaxCode(React: ReactApi): FC<SyntaxCodeProps> {
  const h = React.createElement;
  return function SyntaxCode({ code, language }) {
    return h("code", {
      "data-el-buzz-syntax": language,
      tabIndex: 0,
      style: {
        display: "block", overflowX: "auto", whiteSpace: "pre", overflowWrap: "normal",
        padding: "var(--space-3, 12px)",
        paddingInlineEnd: "calc(var(--size-control-sm, 28px) + var(--space-3, 12px))",
      },
    }, syntaxTokens(code, language).map((token, index) => token.kind === "plain"
      ? token.text : h("span", { key: index, "data-token": token.kind }, token.text)));
  };
}

/** The Settings card's icon: an svg's props, plus Buzz's icon size. */
export type ThemeIconProps = ComponentPropsWithoutRef<"svg"> & { size?: number | string };

export function createThemeIcon(React: ReactApi): FC<ThemeIconProps> {
  const h = React.createElement;
  return function ThemeIcon({ size = 20, strokeWidth = 2, ...props }) {
    return h("svg", { ...props, viewBox: "0 0 24 24", width: size, height: size,
      fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": true, focusable: false },
      h("path", { d: "M4 4v6m0 4v6m8-16v2m0 4v10m8-16v10m0 4v2M1 10h6m2-4h6m2 8h6" }));
  };
}

/** The theme's live state and its changes, as apply() keeps them; the controls read and change it through this. */
export type ThemeRuntime = {
  readonly ctx: Context;
  readonly SyntaxCode: FC<SyntaxCodeProps>;
  snapshot(): ThemeSnapshot;
  /** The current saved appearance (not a render's snapshot of it). */
  appearance(): Appearance;
  listen(listener: (snapshot: ThemeSnapshot) => void): void;
  unlisten(listener: (snapshot: ThemeSnapshot) => void): void;
  /** Applies and saves a palette choice. */
  chooseAccent(next: string): void;
  /** Applies and saves an appearance. */
  saveAppearance(next: Appearance): void;
  /** Shows a problem under the controls. */
  reportProblem(message: string): void;
};

/** The Settings card's props; the Appearance page passes `active` only when Buzz gave it one. */
export type AppearanceControlsProps = { active?: (() => boolean) | undefined };

// One implementation for both the Settings card and the Appearance page.
export function createAppearanceControls(React: ReactApi, runtime: ThemeRuntime): FC<AppearanceControlsProps> {
  const h = React.createElement;
  const { ctx, SyntaxCode } = runtime;
  return function AppearanceControls({ active = () => true }) {
    const [current, setCurrent] = React.useState(runtime.snapshot);
    React.useEffect(() => {
      runtime.listen(setCurrent);
      setCurrent(runtime.snapshot());
      return () => runtime.unlisten(setCurrent);
    }, []);
    function choose(next: string): void {
      if (!active()) return;
      runtime.chooseAccent(next);
    }
    function saveAppearance(next: Appearance): void {
      if (!active()) return;
      runtime.saveAppearance(next);
    }
    function setThemeColor(id: ThemeColorId, color: string | null): void {
      const appearance = runtime.appearance();
      const colors = { ...appearance.colors };
      if (color) colors[id] = color; else delete colors[id];
      saveAppearance({ ...appearance, colors });
    }
    function setEntryColor(label: string, color: string | null): void {
      const appearance = runtime.appearance();
      const entries = { ...appearance.entries };
      if (color) entries[label] = color; else delete entries[label];
      saveAppearance(parseAppearance({ ...appearance, entries }));
    }
    // A null fallback means Buzz supplies the color: show an empty swatch, not ours.
    function colorRow(key: string, label: string, value: string | undefined, fallback: string | null,
      onChange: (color: string | null) => void, note?: string | null): ReactNode {
      const unset = !value && fallback === null;
      return h("li", { key },
        h("input", { type: "color", "aria-label": `${label} color`, value: value ?? fallback ?? "#808080",
          "data-unset": unset ? "" : undefined,
          onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(parseColor(event.target.value)) }),
        h("span", null, label),
        h("span", { className: "el-theme-note" }, value ?? (unset ? "Buzz default" : "Default")),
        note ? h("span", { className: "el-theme-note" }, note) : null,
        value ? h("button", { type: "button", "aria-label": `Reset ${label} color`, onClick: () => onChange(null) }, "Reset") : null);
    }
    function openPluginSettings(): void {
      Promise.resolve(ctx.navigation.open({ version: 1, kind: "settings", section: "plugins" }))
        .then((result) => {
          if (result?.status === "opened") return;
          runtime.reportProblem("Buzz could not open Settings → Plugins. Open it from Settings.");
        }, () => {
          runtime.reportProblem("Buzz could not open Settings → Plugins. Open it from Settings.");
        });
    }
    const entryLabels = [...new Set([...current.sidebarEntries, ...Object.keys(current.appearance.entries)])];
    function accentChoice(label: string, value: string, swatch: string): ReactNode {
      const selected = current.accent === value;
      return h("button", { key: label, type: "button", "aria-pressed": selected, onClick: () => choose(value) },
        h("span", { "aria-hidden": true, className: "el-theme-swatch", style: { background: swatch ?? value } }),
        label, selected ? h("span", { "aria-hidden": true }, " ✓") : null);
    }
    const navigation: HostNavigation = ctx.navigation;
    const lightMode = current.status === "inactive";
    const stock = current.accent === BUZZ_PALETTE;
    return h(
      "section",
      { "data-el-theme-settings": "", style: { display: "grid", gap: "12px", color: "var(--neutral-12)" } },
      h("h3", { "data-el-section-title": "" }, "Palette"),
      h("div", { role: "group", "aria-label": "Theme accent", className: "el-theme-segments" },
        // Buzz's own accent is hidden while Enrich Layer is active, so its chip is an empty ring.
        ...ACCENT_CHOICES.map((option) => accentChoice(option.label, option.value,
          option.value === BUZZ_PALETTE ? "transparent" : option.value))),
      h("p", { role: "status", style: { margin: 0 } }, stock
        ? "Buzz default: Buzz's own colors are in use in Light and Dark mode. Choose Enrich Layer to apply the Enrich Layer palette in Dark mode."
        : lightMode
        ? "Light mode uses the stock palette. Your choice applies when you switch to Dark."
        : current.status === "check"
          ? "Some theme colors differ from this Buzz build. See compatibility details."
          : "Dark mode uses Enrich Layer neutrals and a pink keyboard focus ring."),
      h("pre", { "aria-label": "Syntax preview", style: { margin: 0, background: "var(--neutral-2)" } },
        h(SyntaxCode, { language: "ts", code: "const ready = true;" })),
      h("h3", { "data-el-section-title": "" }, lightMode ? "Theme colors when Dark mode is on" : "Theme colors in Dark mode"),
      stock ? h("p", { style: { margin: 0 } }, "Defaults come from Buzz. A color you pick here overrides it in Dark mode.") : null,
      h("ul", { className: "el-theme-color-list", "aria-label": "Theme colors" },
        THEME_COLOR_OPTIONS.map((option) => colorRow(option.id, option.label,
          current.appearance.colors[option.id], stock ? null : option.color, (color) => setThemeColor(option.id, color)))),
      h("h3", { "data-el-section-title": "" }, "Sidebar entries"),
      h("p", { style: { margin: 0 } },
        "Color an entry's icon in the sidebar's Plugins section, on this device, in Light and Dark mode. To turn a plugin and its entries on or off, use ",
        navigation?.open
          ? h("button", { type: "button", className: "el-theme-link", onClick: openPluginSettings }, "Settings → Plugins")
          : "Settings → Plugins",
        "."),
      entryLabels.length
        ? h("ul", { className: "el-theme-color-list", "aria-label": "Sidebar entry colors" },
          entryLabels.map((label) => colorRow(`entry:${label}`, label, current.appearance.entries[label], "#c7c7c7",
            (color) => setEntryColor(label, color),
            current.sidebarEntries.includes(label) ? null : "Not in the sidebar now")))
        : h("p", { role: "status", style: { margin: 0 } },
          "No sidebar entries were found. Buzz may have changed its sidebar, so entry colors are not applied."),
      current.preferenceError
        ? h("p", { role: "alert", style: { margin: 0 } }, current.preferenceError)
        : null,
      stock ? null : h(
        "details",
        { style: { fontSize: ".8125rem", color: "var(--neutral-11)" } },
        h("summary", { style: {cursor:"pointer", marginBottom:"8px"} }, "Compatibility details"),
        current.diagnostics?.unclassified.length ? h("details", null,
          h("summary", null, `${current.diagnostics.unclassified.length} host color${current.diagnostics.unclassified.length === 1 ? " is" : "s are"} unclassified. Buzz supplies the color.`),
          h("ul", { className: "el-theme-token-list", tabIndex: 0, "aria-label": "Unclassified host color tokens" },
            current.diagnostics.unclassified.map((name) => h("li", { key: name }, name)))) : null,
        current.status === "active" ? h("p", null, `Dark override verified · ${TOKEN_COUNT} direct declarations`) : null,
        current.diagnostics?.unavailable
          ? h("p", null, "Host token inventory is unavailable in this WebView; full coverage cannot be claimed.")
          : h("ul", { className: "el-theme-coverage", "aria-label": "Host token coverage" },
            h("li", null, `${current.diagnostics?.direct.length ?? 0} direct host tokens`),
            h("li", null, `${current.diagnostics?.inherited.length ?? 0} inherited roles`),
            h("li", null, `${current.diagnostics?.intentional.length ?? 0} intentional stock artwork/status palettes`)),
        current.missing.length ? h("p", { role: "alert" }, `Missing computed tokens: ${current.missing.join(", ")}`) : null,
        h("p", { className: "el-theme-advisory" }, "Status roles use Enrich Layer's muted colors. Categorical, chart, media and decorative palettes intentionally stay distinct. Host token names are not a versioned theme API, and the stock palette can still flash before plugins load. Disable the plugin to restore stock tokens."),
      ),
    );
  };
}

/** Buzz's page props, and an `active` check if a host passes one: the SDK does not type it, so it is read as unknown. */
export type AppearancePageProps = PageProps & { active?: unknown };

/** A host-supplied `active` the controls can call: the page uses it only when it is a function, as it always has. */
function isActiveCheck(value: unknown): value is () => boolean {
  return typeof value === "function";
}

export function createAppearancePage(React: ReactApi, AppearanceControls: FC<AppearanceControlsProps>): FC<AppearancePageProps> {
  const h = React.createElement;
  return function AppearancePage(props = {}) {
    const active = isActiveCheck(props.active) ? props.active : undefined;
    return h("section", { className: "ui-card", "data-el-appearance-page": "",
      style: { padding: "var(--space-panel-inset, 24px)", width: "100%", maxWidth: 720, boxSizing: "border-box" } },
      h("h1", { style: { marginTop: 0 } }, "Enrich Layer theme"),
      h(AppearanceControls, { active }));
  };
}
