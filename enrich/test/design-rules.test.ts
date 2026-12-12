// Buzz's plugin design rules for Enrich Layer's stylesheet (block/buzz-app docs/plugin-authoring-guide.md "UI"): no
// colours of our own outside the logo and the pressed Don't share button, only Buzz's core tokens, and no global styles.
// Owner decision, 2026-12-06: Enrich Layer keeps its design; Block's rule on host markers and core-only colours is
// knowingly not followed here.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENRICH_CSS } from "./plugin.ts";
import { present } from "./support.ts";

/** The core token fixture's fields the tests read. */
type CoreTokens = Readonly<Record<"tag" | "commit", string> & Record<"colour" | "type" | "space" | "radius" | "motion" | "elevation", readonly string[]>>;
// a fixture written from Buzz's token registry (scripts/buzz-core-tokens.mjs): CoreTokens
const CORE = JSON.parse(readFileSync(new URL("./fixtures/buzz-core-tokens.json", import.meta.url), "utf8")) as CoreTokens;
const CORE_TOKENS = new Set([...CORE.colour, ...CORE.type, ...CORE.space, ...CORE.radius, ...CORE.motion, ...CORE.elevation]);
const SOURCE = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
const ROOT = ":root:root:root:root";
const COLOUR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
/**
 * The only places in plugin.js that may name a colour: Enrich Layer's logo artwork (the full-colour logomark, its loader
 * layers and the logotype), from LOGOMARK_COLOUR_PATHS to the end of LOGOTYPE_PATHS, and the stylesheet.
 */
const LOGO_ARTWORK = SOURCE.slice(SOURCE.indexOf("var LOGOMARK_COLOUR_PATHS = ["), SOURCE.indexOf("\n];\n", SOURCE.indexOf("var LOGOTYPE_PATHS = [")) + 4);
const STYLESHEET = SOURCE.slice(SOURCE.indexOf("var ENRICH_CSS = `"), SOURCE.indexOf("\n`;\n", SOURCE.indexOf("var ENRICH_CSS = `")) + 4);
/**
 * Owner decision, 2026-12-06: Enrich Layer keeps its design; Block's rule on host markers and core-only colours is
 * knowingly not followed here. The logomark's rule reads Buzz's dark-mode marker (data-color-mode="dark" on <html>,
 * .dark in its design viewer): its cream faces are the brand's dark green on light and cream in dark. The logotype's
 * wordmark needs no marker: it is drawn in Buzz's text colour, black on light themes and white on dark ones.
 */
const DARK_LOGO_RULES = [
  `${ROOT}[data-color-mode="dark"] .el-enrich-mark-face, ${ROOT}.dark .el-enrich-mark-face`,
];
/** The only rules that may name a colour: the logo rules, and the pressed Don't share button in Enrich Layer's green. */
const COLOUR_ALLOWED = [`${ROOT} .el-enrich-mark-face`, ...DARK_LOGO_RULES, "[data-el-enrich] button.el-enrich-incognito[aria-pressed=true]"];
/** Buzz's dark-mode marker on <html>, as the logo rules read it. */
const DARK_MARKER = /^:root:root:root:root(?:\.dark|\[data-color-mode="dark"\]) /;
/** A selector inside the plugin: under its root attribute ([data-el-enrich], [data-el-enrich-message]) or one of its own classes. */
const SCOPED = /^(?::root:root:root:root(?:\.dark|\[data-color-mode="dark"\]|:not\(\[data-message-density="compact"\]\))? )?(?:\[data-el-enrich(?:-message)?\]|\.el-enrich-[\w-]+)/;
/** What Enrich Layer draws inside a Buzz message, where Buzz's unlayered message styles must be outranked. */
const IN_MESSAGE = /^(?:\[data-el-enrich-message\]|\.el-enrich-(?:link|mark|dots)\b)/;
/** Buzz's own theme and accent markers, internal to Buzz (plugin-authoring-guide.md, UI). */
const HOST_MARKER = /data-color-mode|data-accent|data-palette|\.(?:dark|light)(?![\w-])|:root(?!:root|\s)|(?<![\w-])(?:html|body)(?![\w-])/;

/** Every rule in a stylesheet: { at, prelude, body }, at-rule blocks (@media, @container) opened up. */
/** One stylesheet rule: the at-rule it sits in, its selectors and its declarations. */
type Rule = Readonly<{ at: string; prelude: string; body: string }>;
function rules(css: string, at = ""): Rule[] {
  const found: Rule[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    let depth = 0;
    let close = open;
    for (; close < text.length; close++) {
      if (text[close] === "{") depth++;
      else if (text[close] === "}" && --depth === 0) break;
    }
    const body = text.slice(open + 1, close);
    if (/^@(media|container|supports)\b/.test(prelude)) found.push(...rules(body, prelude));
    else found.push({ at, prelude, body });
    i = close + 1;
  }
  return found;
}
/** A selector list split at its top-level commas (not those inside :is() or :not()). */
function selectors(prelude: string) {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < prelude.length; i++) {
    if (prelude[i] === "(") depth++;
    else if (prelude[i] === ")") depth--;
    else if (prelude[i] === "," && depth === 0) { parts.push(prelude.slice(start, i).trim()); start = i + 1; }
  }
  return [...parts, prelude.slice(start).trim()];
}
const ALL = rules(ENRICH_CSS);

test("design rules: the core token fixture comes from Buzz's registry at a named commit", () => {
  assert.equal(CORE.tag, "v1.0.12-preview.5");
  assert.match(CORE.commit, /^[0-9a-f]{40}$/);
  assert.ok(CORE.colour.includes("--text-standard") && CORE.colour.includes("--border-focus") && CORE.space.includes("--space-panel-inset"));
  assert.ok(ALL.length > 100, "the stylesheet parses into its rules");
});

test("design rules: no colour of our own: the stylesheet names them only in the logo rules and the pressed Don't share button, plugin.js only in the logo artwork", () => {
  const offending = ALL.filter((rule: Rule) => COLOUR.test(rule.body) && !rule.prelude.startsWith("@font-face") && !COLOUR_ALLOWED.includes(rule.prelude)).map((rule: Rule) => `${rule.prelude} { ${present(rule.body.match(COLOUR))[0]} }`);
  assert.deepEqual(offending, []);
  assert.deepEqual(COLOUR_ALLOWED.filter((prelude) => !ALL.some((rule: Rule) => rule.prelude === prelude)), [], "every allowed rule exists");
  assert.ok(LOGO_ARTWORK.length > 1000 && /#597358/.test(LOGO_ARTWORK), "the logo artwork is found, with its brand colours");
  assert.ok(STYLESHEET.length > 10000, "the stylesheet is found in plugin.js");
  const outside = SOURCE.replace(LOGO_ARTWORK, "").replace(STYLESHEET, "");
  assert.deepEqual(outside.match(new RegExp(COLOUR.source, "gi")), null, "no colour in plugin.js outside the logo artwork");
});

test("design rules: the pressed Don't share button is Enrich Layer's green with a white glyph, light and dark", () => {
  const pressed = ALL.filter((rule: Rule) => rule.prelude === "[data-el-enrich] button.el-enrich-incognito[aria-pressed=true]");
  assert.deepEqual(pressed.map((rule: Rule) => rule.body.trim()), ["background: #597358; color: #fff;"]);
});

test("design rules: only the logo rules read Buzz's dark-mode marker; nothing reads its other theme or accent markers", () => {
  const marked = ALL.filter((rule: Rule) => !rule.prelude.startsWith("@font-face")).flatMap((rule: Rule) => selectors(rule.prelude))
    .filter((selector: string) => HOST_MARKER.test(selector.replace(/^:root:root:root:root(?::not\(\[data-message-density="compact"\]\))? /, "")));
  assert.deepEqual(marked, DARK_LOGO_RULES.flatMap(selectors));
  assert.deepEqual(ALL.filter((rule: Rule) => DARK_LOGO_RULES.includes(rule.prelude)).map((rule: Rule) => rule.body.trim()), ["fill: #f3eee8;"]);
  assert.doesNotMatch(ENRICH_CSS.replace(/\/\*[\s\S]*?\*\//g, ""), /prefers-color-scheme/);
});

test("design rules: every var() is one of Buzz's core tokens", () => {
  const css = [...new Set([...ENRICH_CSS.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))].filter((name) => !CORE_TOKENS.has(name));
  assert.deepEqual(css, [], "stylesheet");
  const markup = [...new Set([...SOURCE.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))].filter((name) => !CORE_TOKENS.has(name));
  assert.deepEqual(markup, [], "plugin.js");
  assert.doesNotMatch(ENRICH_CSS.replace(/\/\*[\s\S]*?\*\//g, ""), /(^|[;{\s])--[\w-]+\s*:/, "no custom properties of our own");
});

test("design rules: every selector is scoped under Enrich Layer's root; the @font-face is the one global rule", () => {
  const global = [];
  let fontFaces = 0;
  for (const rule of ALL) {
    if (rule.prelude.startsWith("@font-face")) { fontFaces++; assert.match(rule.body, /font-family: "Enrich Layer Work Sans"/); continue; }
    if (rule.prelude.startsWith("@keyframes")) { assert.match(rule.prelude, /^@keyframes el-enrich-[\w-]+$/); continue; }
    for (const selector of selectors(rule.prelude)) if (!SCOPED.test(selector)) global.push(`${rule.at} ${selector}`.trim());
  }
  assert.deepEqual(global, []);
  assert.equal(fontFaces, 1);
});

test("design rules: only rules for what is drawn inside a Buzz message carry the :root specificity prefix", () => {
  const wrong = [];
  const rootPrefix = /^:root:root:root:root(?::not\(\[data-message-density="compact"\]\))? /;
  for (const rule of ALL) {
    if (rule.prelude.startsWith("@")) continue;
    for (const selector of selectors(rule.prelude)) {
      // The logo rules' dark-mode marker sits on <html> with the prefix; the test above pins them.
      if (DARK_MARKER.test(selector)) continue;
      const prefixed = rootPrefix.test(selector);
      if (prefixed !== IN_MESSAGE.test(selector.replace(rootPrefix, ""))) wrong.push(`${rule.at} ${selector}`.trim());
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(ALL.some((rule: Rule) => rule.prelude === `${ROOT} .el-enrich-link .el-enrich-link-action`), "the [Enrich] link keeps it");
  assert.ok(ALL.some((rule: Rule) => rule.prelude === "[data-el-enrich] .el-enrich-page"), "the page has none");
});
