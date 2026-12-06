// The host's color tokens and how much of them the Enrich Layer palette covers (Settings, Compatibility details).
import { SAGE, themeTokens } from "./palette";
import type { Coverage, Tokens } from "./types";

const COLOR_TOKEN = /^--(?:neutral|accent|surface|text|border|affordance|bg-|icon-|status-|bubble|scrollbar|primary|on-primary|selected|on-selected|action|on-action|danger|warning|success|workspace|overlay|shell-edge|toggle|link|focus|chart-|art-|gradient-|brand-|media-|glass-|popover-|shadow|elevation|destructive|red-|green-|amber-|blue-|purple-|cyan-|orange-|citrus-|magenta-|iris-|cobalt-|bee-|mono-|color-|file-|rim-|image-|shade-|tint-|backdrop-|selection-)/;
// Buzz/Tailwind also use these prefixes for geometry and typography. Those
// declarations must not be reported as uncovered colors.
const NON_COLOR_NAME = /(?:^--border-radius(?:-|$)|^--text-(?:body(?:-lg|-sm)?|caption|display|heading|label(?:-sm)?|message|mono(?:-lg|-sm)?|title)$|--(?:font-weight|font-size|line-height|letter-spacing)$|-(?:radius|width|height|size|spacing|duration|weight|easing)$)/;
const DIMENSION_VALUE = /^[+-]?(?:\d*\.)?\d+(?:px|r?em|ex|ch|lh|rlh|vw|vh|vi|vb|vmin|vmax|dvw|dvh|svw|svh|lvw|lvh|pt|pc|cm|mm|in|%|ms|s)?$/i;
function isColorToken(name: string, value: unknown): boolean {
  return COLOR_TOKEN.test(name) && !NON_COLOR_NAME.test(name) &&
    !DIMENSION_VALUE.test(String(value).trim());
}

const INTENTIONAL_STOCK = /^--(?:chart-|art-|gradient-|brand-|media-|glass-|shadow|elevation|red-|green-|amber-|blue-|purple-|cyan-|orange-|citrus-|magenta-|iris-|cobalt-|bee-|mono-|file-|rim-|image-|shade-|tint-|backdrop-)|(?:categorical|onboarding)/;

/**
 * The parts of a CSSOM rule the inventory reads, by shape: a style rule's selector and declarations (CSSStyleRule),
 * a grouping rule's children (CSSGroupingRule, as @media). Every CSSRule is one: the extra members are optional.
 */
type InventoryRule = CSSRule & Partial<Pick<CSSStyleRule, "selectorText" | "style">> & Partial<Pick<CSSGroupingRule, "cssRules">>;

/** What the inventory reads of a document: its style sheets' rules (a Document is one). */
export type StyleSheetSource = {
  readonly styleSheets?: Iterable<{ readonly cssRules: Iterable<InventoryRule> }> | null;
};

/** Read the host inventory before our stylesheet is inserted; dark rules win. */
export function hostColorTokens(document: StyleSheetSource): Tokens {
  const base: Tokens = {};
  const dark: Tokens = {};
  function visit(rules: Iterable<InventoryRule> | null | undefined, isDark = false): void {
    for (const rule of rules ?? []) {
      const selector = rule.selectorText ?? "";
      const scoped = isDark || selector.includes('data-color-mode="dark"') || selector.split(",").some((part) => part.trim() === ".dark");
      if (rule.style) {
        const target = scoped ? dark : base;
        for (let index = 0; index < rule.style.length; index += 1) {
          const name = typeof rule.style.item === "function" ? rule.style.item(index) : rule.style[index];
          const value = rule.style.getPropertyValue(name).trim();
          if (name.startsWith("--") && isColorToken(name, value)) target[name] = value;
        }
      }
      if (rule.cssRules) visit(rule.cssRules, scoped);
    }
  }
  for (const sheet of document.styleSheets ?? []) {
    try { visit(sheet.cssRules); } catch { /* Cross-origin styles are simply unavailable. */ }
  }
  return { ...base, ...dark };
}

/** Coverage of the Enrich Layer palette (sage by default) against the host's tokens. */
export function auditThemeTokenCoverage(host: Readonly<Record<string, string>>, accent: string | null = SAGE): Coverage {
  const directTokens = themeTokens(accent);
  const names = Object.keys(host).filter((name) => isColorToken(name, host[name])).sort();
  const result: Coverage = { direct: [], inherited: [], intentional: [], unclassified: [], unavailable: names.length === 0 };
  for (const name of names) {
    if (Object.hasOwn(directTokens, name)) { result.direct.push(name); continue; }
    if (INTENTIONAL_STOCK.test(name)) { result.intentional.push(name); continue; }
    const seen = new Set<string>();
    let classification: "inherited" | "intentional" | null = null;
    function walk(current: string): void {
      if (classification || seen.has(current)) return;
      seen.add(current);
      if (Object.hasOwn(directTokens, current)) { classification = "inherited"; return; }
      if (INTENTIONAL_STOCK.test(current)) { classification = "intentional"; return; }
      const value = host[current];
      if (typeof value !== "string") return;
      for (const match of value.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) walk(match[1]);
    }
    walk(name);
    result[classification ?? "unclassified"].push(name);
  }
  return result;
}
