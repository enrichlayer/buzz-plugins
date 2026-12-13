// apply(ctx): registers the code block, inserts and keeps the stylesheet current, marks sidebar rows, reports the
// theme's status on <html>, registers the Settings card and the Appearance page, and undoes it all on unload.
import type { Context, Navigation, Page, SettingsCard } from "@buzz/author";
import type { ChangeEvent, ComponentProps, ComponentPropsWithoutRef, ReactNode } from "react";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { ACCENT_PREFERENCE, APPEARANCE_ICON, APPEARANCE_PAGE_ID, APPEARANCE_PREFERENCE, MARK, MAX_SIDEBAR_ENTRIES, STATUS, STYLE_ID, UNCLASSIFIED } from "./constants";
import { auditThemeTokenCoverage, hostColorTokens } from "./coverage";
import { THEME_FONT_CSS } from "./font";
import { ACCENT_CHOICES, BUZZ_PALETTE, PAGE, THEME_COLOR_OPTIONS, TOKEN_COUNT, themeCss, themeTokens } from "./palette";
import { parseAppearance, parseColor, readAccent, readAppearance } from "./preferences";
import { markSidebarEntries, sidebarEntryCss, unmarkSidebarEntries } from "./sidebar";
import { fieldOf } from "./standard/json";
import { writeStored } from "./standard/storage";
import { GEOMETRY_CSS, SETTINGS_CSS, SYNTAX_CSS } from "./styles";
import { LANGUAGES, syntaxTokens } from "./syntax";
import type { Appearance, Coverage, ThemeColorId, ThemeSnapshot, ThemeStatus } from "./types";

/** Defined by the build: the generated version block (VERSIONING.md). */
declare function announceVersion(): void;

/** A fenced code block, as Buzz's code-block contribution passes it. */
type SyntaxCodeProps = { code: string; language: string };

/** The Settings card's props; the Appearance page passes `active` only when Buzz gave it one. */
type AppearanceControlsProps = { active?: (() => boolean) | undefined };

/** Buzz's page props, and an `active` check if a host passes one: the SDK does not type it, so it is read as unknown. */
type AppearancePageProps = ComponentProps<Page["component"]> & { active?: unknown };

/** The Settings card's icon: an svg's props, plus Buzz's icon size. */
type ThemeIconProps = ComponentPropsWithoutRef<"svg"> & { size?: number | string };

/** ctx.navigation as a host may give it: the SDK types it as always there, but a host without plugin navigation
 * has no `open`, and the controls then name Settings → Plugins instead of linking to it. */
type OptionalNavigation = Readonly<{ open?: Navigation["open"] }> | undefined;

/** The attributes the theme writes on <html>, restored to what they were when the plugin unloads. */
const ROOT_ATTRIBUTES = [MARK, STATUS, UNCLASSIFIED];

/** One <html> attribute and its value before the theme ran (null: absent). */
type RootAttribute = [string, string | null];

// An update can start the new theme before Buzz stops the old one. The <html> attributes as they were before either
// ran are kept on the theme's <style> (a property, not markup), so the instance that takes over restores those, not
// the old instance's own, when it stops.
const ORIGINAL_ATTRIBUTES = "elBuzzThemeOriginalAttributes";

function isRootAttribute(value: unknown): value is RootAttribute {
  return Array.isArray(value) && value.length === 2 && typeof value[0] === "string" &&
    (value[1] === null || typeof value[1] === "string");
}

/** The originals an earlier theme's <style> carries; null for each when it carries none (a theme from before 1.0.3:
 * the attributes on <html> are then its own, which nothing else sets). */
function inheritedAttributes(earlier: HTMLElement): RootAttribute[] {
  const saved = fieldOf(earlier, ORIGINAL_ATTRIBUTES);
  if (Array.isArray(saved) && saved.every(isRootAttribute)) return saved;
  return ROOT_ATTRIBUTES.map((name): RootAttribute => [name, null]);
}

const SAVE_FAILED = "The choice applies now but could not be saved for the next launch.";
const SETTINGS_FAILED = "Buzz could not open Settings → Plugins. Open it from Settings.";

/** Compatibility details' coverage list: one line per group of host tokens, in this order. */
const COVERAGE_COUNTS: readonly (readonly ["direct" | "inherited" | "intentional", string])[] = [
  ["direct", "direct host tokens"],
  ["inherited", "inherited roles"],
  ["intentional", "intentional stock artwork/status palettes"],
];

/** A copy of a color map with key set to color, or without key when color is null. */
function withColor<Key extends string>(colors: Readonly<Partial<Record<Key, string>>>, key: Key, color: string | null): Partial<Record<Key, string>> {
  const next: Partial<Record<Key, string>> = { ...colors };
  if (color) next[key] = color; else delete next[key];
  return next;
}

/** Boundary: a host-supplied page prop `active`, untyped by the SDK; the page uses it only when it is a function and
 * the controls call it with no arguments for a truthy answer, as they always have. */
function isActiveCheck(value: unknown): value is () => boolean {
  return typeof value === "function";
}

export function apply(ctx: Context): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  function SyntaxCode({ code, language }: SyntaxCodeProps) {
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
  }
  ctx.conversation.registerCodeBlock({
    id: "syntax",
    title: "Syntax highlighting",
    matches: (language) => Object.hasOwn(LANGUAGES, language.toLowerCase()),
    component: SyntaxCode,
  });
  const root = document.documentElement;
  const listeners = new Set<(snapshot: ThemeSnapshot) => void>();
  const earlier = document.getElementById(STYLE_ID);
  const previousAttributes = earlier
    ? inheritedAttributes(earlier)
    : ROOT_ATTRIBUTES.map((name): RootAttribute => [name, root.getAttribute(name)]);
  let accent = readAccent();
  let appearance = readAppearance();
  let sidebarEntries: string[] = [];
  let preferenceError = "";
  let status: ThemeStatus = "inactive";
  let diagnostics: Coverage | undefined;
  let missing: string[] = [];
  earlier?.remove();
  const hostTokens = hostColorTokens(document);

  const style = document.createElement("style");
  style.id = STYLE_ID;
  Object.defineProperty(style, ORIGINAL_ATTRIBUTES, { value: previousAttributes });
  const stylesheet = () => themeCss(accent, appearance.colors) + sidebarEntryCss(appearance.entries) +
    SYNTAX_CSS + SETTINGS_CSS + GEOMETRY_CSS + THEME_FONT_CSS + BUZZ_COMPONENT_CSS;
  style.textContent = stylesheet();
  document.head.appendChild(style);
  root.setAttribute(MARK, "");

  function snapshot(): ThemeSnapshot {
    return { accent, appearance, sidebarEntries, preferenceError, status, diagnostics, missing };
  }
  function emit(): void {
    const current = snapshot();
    for (const listener of listeners) listener(current);
  }
  function audit(): void {
    const dark = root.getAttribute("data-color-mode") === "dark";
    if (accent === BUZZ_PALETTE) {
      // No palette is applied, so there is no coverage to claim or check.
      status = "stock";
      diagnostics = undefined;
      missing = [];
    } else if (!dark) {
      status = "inactive";
    } else {
      const computed = globalThis.getComputedStyle?.(root);
      const neutral = computed?.getPropertyValue("--neutral-3").trim();
      const computedAccent = computed?.getPropertyValue("--accent-9").trim().toLowerCase();
      missing = Object.keys(themeTokens(accent, appearance.colors)).filter((name) => !computed?.getPropertyValue(name).trim());
      diagnostics = auditThemeTokenCoverage(hostTokens, accent);
      status =
        neutral === PAGE && (!accent || computedAccent === accent) && missing.length === 0
          ? "active"
          : "check";
    }
    root.setAttribute(STATUS, status);
    root.setAttribute(UNCLASSIFIED, String(diagnostics?.unclassified.length ?? 0));
  }
  // Sidebar rows remount as Buzz navigates; re-mark them after DOM changes,
  // coalesced to one scan per task. Only attributes are written, and attribute
  // changes are not observed, so marking cannot trigger itself.
  let markPending = false;
  let disposed = false;
  /** Whether a newer theme (an update) has replaced this one's stylesheet: it owns <html> and the sidebar now. */
  function superseded(): boolean {
    const current = document.getElementById(STYLE_ID);
    return current !== null && current !== style;
  }
  /** Whether this instance may write to the page: it is running and no newer theme has taken over. */
  function owns(): boolean {
    return !disposed && !superseded();
  }
  function markSidebar(): void {
    markPending = false;
    if (!owns()) return;
    let found: string[] = [];
    try { found = markSidebarEntries(document, appearance.entries); } catch { found = []; }
    // Remember entries seen this session so Settings lists them even when the
    // sidebar is collapsed; bounded like saved overrides.
    const known = [...new Set([...sidebarEntries, ...found])].slice(0, MAX_SIDEBAR_ENTRIES);
    if (known.length !== sidebarEntries.length) {
      sidebarEntries = known;
      emit();
    }
  }
  function scheduleMark(): void {
    if (markPending) return;
    markPending = true;
    setTimeout(markSidebar, 0);
  }
  const sidebarObserver = new MutationObserver(scheduleMark);
  if (document.body) sidebarObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  function update(): void {
    // A Settings card still on screen after unload, or an old instance during an update, writes nothing.
    if (!owns()) return;
    style.textContent = stylesheet();
    audit();
    markSidebar();
    emit();
  }
  const observer = new MutationObserver(update);
  observer.observe(root, {
    attributes: true,
    attributeFilter: ["data-color-mode", "data-accent"],
  });
  update();
  ctx.effect(() => () => {
    observer.disconnect();
    disposed = true;
    sidebarObserver.disconnect();
    // A newer theme that replaced this one keeps its stylesheet, marks and attributes, and restores the originals
    // when it stops.
    if (!superseded()) {
      unmarkSidebarEntries(document);
      style.remove();
      for (const [name, previous] of previousAttributes) {
        if (previous === null) root.removeAttribute(name);
        else root.setAttribute(name, previous);
      }
    }
    listeners.clear();
  });

  function sectionTitle(text: string): ReactNode {
    return h("h3", { "data-el-section-title": "" }, text);
  }
  // One implementation for both the Settings card and the Appearance page.
  function AppearanceControls({ active = () => true }: AppearanceControlsProps) {
    const [current, setCurrent] = React.useState(snapshot);
    React.useEffect(() => {
      listeners.add(setCurrent);
      setCurrent(snapshot());
      // React's effect clean-up type takes no return value; Set#delete's boolean was never read.
      return () => { listeners.delete(setCurrent); };
    }, []);
    // The choice applies at once; saving it for the next launch may fail (storage full or blocked).
    function save(key: string, text: string): void {
      preferenceError = writeStored(key, text) ? "" : SAVE_FAILED;
      update();
    }
    function choose(next: string): void {
      if (!active()) return;
      accent = next;
      save(ACCENT_PREFERENCE, next);
    }
    function saveAppearance(next: Appearance): void {
      if (!active()) return;
      appearance = next;
      save(APPEARANCE_PREFERENCE, JSON.stringify(next));
    }
    function setThemeColor(id: ThemeColorId, color: string | null): void {
      saveAppearance({ ...appearance, colors: withColor(appearance.colors, id, color) });
    }
    function setEntryColor(label: string, color: string | null): void {
      saveAppearance(parseAppearance({ ...appearance, entries: withColor(appearance.entries, label, color) }));
    }
    // A null fallback means Buzz supplies the color: show an empty swatch, not ours.
    function colorRow(key: string, label: string, value: string | undefined, fallback: string | null,
      onChange: (color: string | null) => void, note?: string): ReactNode {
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
          if (result?.status !== "opened") settingsFailed();
        }, settingsFailed);
    }
    function settingsFailed(): void {
      preferenceError = SETTINGS_FAILED;
      emit();
    }
    const entryLabels = [...new Set([...current.sidebarEntries, ...Object.keys(current.appearance.entries)])];
    function accentChoice(label: string, value: string, swatch: string): ReactNode {
      const selected = current.accent === value;
      return h("button", { key: label, type: "button", "aria-pressed": selected, onClick: () => choose(value) },
        h("span", { "aria-hidden": true, className: "el-theme-swatch", style: { background: swatch } }),
        label, selected ? h("span", { "aria-hidden": true }, " ✓") : null);
    }
    const navigation: OptionalNavigation = ctx.navigation;
    const lightMode = current.status === "inactive";
    const stock = current.accent === BUZZ_PALETTE;
    return h(
      "section",
      { "data-el-theme-settings": "", style: { display: "grid", gap: "12px", color: "var(--neutral-12)" } },
      sectionTitle("Palette"),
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
      sectionTitle(lightMode ? "Theme colors when Dark mode is on" : "Theme colors in Dark mode"),
      stock ? h("p", { style: { margin: 0 } }, "Defaults come from Buzz. A color you pick here overrides it in Dark mode.") : null,
      h("ul", { className: "el-theme-color-list", "aria-label": "Theme colors" },
        THEME_COLOR_OPTIONS.map((option) => colorRow(option.id, option.label,
          current.appearance.colors[option.id], stock ? null : option.color, (color) => setThemeColor(option.id, color)))),
      sectionTitle("Sidebar entries"),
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
            current.sidebarEntries.includes(label) ? undefined : "Not in the sidebar now")))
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
            ...COVERAGE_COUNTS.map(([group, text]) => h("li", null, `${current.diagnostics?.[group].length ?? 0} ${text}`))),
        current.missing.length ? h("p", { role: "alert" }, `Missing computed tokens: ${current.missing.join(", ")}`) : null,
        h("p", { className: "el-theme-advisory" }, "Status roles use Enrich Layer's muted colors. Categorical, chart, media and decorative palettes intentionally stay distinct. Host token names are not a versioned theme API, and the stock palette can still flash before plugins load. Disable the plugin to restore stock tokens."),
      ),
    );
  }

  function ThemeIcon({ size = 20, strokeWidth = 2, ...props }: ThemeIconProps) {
    return h("svg", { ...props, viewBox: "0 0 24 24", width: size, height: size,
      fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": true, focusable: false },
      h("path", { d: "M4 4v6m0 4v6m8-16v2m0 4v10m8-16v10m0 4v2M1 10h6m2-4h6m2 8h6" }));
  }

  // The card id stays: EL Hub Readiness "Open theme settings" link targets it.
  ctx.settingsCards.register({
    id: "el-buzz-theme",
    title: "Enrich Layer theme",
    // Boundary: the SDK types a card icon as Buzz's branded DefinedIcon (a unique symbol only Buzz's defineIcon mints);
    // Buzz only renders it as a component (src/app/settings-sections.ts, `card.icon ?? icon`).
    icon: ThemeIcon as unknown as SettingsCard["icon"],
    group: "Plugins",
    component: AppearanceControls,
  });

  function AppearancePage(props: AppearancePageProps = {}) {
    const active = isActiveCheck(props.active) ? props.active : undefined;
    return h("section", { className: "ui-card", "data-el-appearance-page": "",
      style: { padding: "var(--space-panel-inset, 24px)", width: "100%", maxWidth: 720, boxSizing: "border-box" } },
      h("h1", { style: { marginTop: 0 } }, "Enrich Layer theme"),
      h(AppearanceControls, { active }));
  }
  const page: Page = { id: APPEARANCE_PAGE_ID, title: "Enrich Layer theme", primary: true, component: AppearancePage };
  // Fall back for a host that rejects the icon field, as hub/ does for its fields.
  const attempts: Page[] = [{ ...page, icon: APPEARANCE_ICON }, page];
  for (let i = 0; i < attempts.length; i++) {
    try { ctx.pages.register(attempts[i]); break; } catch (error) { if (i === attempts.length - 1) throw error; }
  }
}
