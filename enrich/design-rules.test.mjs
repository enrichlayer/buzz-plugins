// Buzz's plugin design rules for Enrich Layer's stylesheet (block/buzz-app docs/plugin-authoring-guide.md "UI"): no
// colours of our own, only Buzz's core tokens, and no global styles.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENRICH_CSS } from "./plugin.js";

const CORE = JSON.parse(readFileSync(new URL("./fixtures/buzz-core-tokens.json", import.meta.url), "utf8"));
const CORE_TOKENS = new Set([...CORE.colour, ...CORE.type, ...CORE.space, ...CORE.radius, ...CORE.motion, ...CORE.elevation]);
const SOURCE = readFileSync(new URL("./plugin.js", import.meta.url), "utf8");
const ROOT = ":root:root:root:root";
/**
 * The only rules that may name a colour: Enrich Layer's brand green on the pressed Don't share button, the logotype's
 * wordmark, and the logomark's cream faces (dark green on light backgrounds, cream in dark mode).
 */
const COLOUR_ALLOWED = [`${ROOT} .el-enrich-mark-face`, `${ROOT}[data-color-mode="dark"] .el-enrich-mark-face, ${ROOT}.dark .el-enrich-mark-face`, `${ROOT} [data-el-enrich] button.el-enrich-incognito[aria-pressed=true]`, `${ROOT} [data-el-enrich] .el-enrich-wordmark`, `${ROOT}[data-color-mode="dark"] [data-el-enrich] .el-enrich-wordmark, ${ROOT}.dark [data-el-enrich] .el-enrich-wordmark`];
const COLOUR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
/** A selector inside the plugin: under its root attribute ([data-el-enrich], [data-el-enrich-message]) or one of its own classes. */
const SCOPED = /^:root:root:root:root(?:\.dark|\[data-color-mode="dark"\])? (?:\[data-el-enrich(?:-message)?\]|\.el-enrich-[\w-]+)/;

/** Every rule in a stylesheet: { at, prelude, body }, at-rule blocks (@media, @container) opened up. */
function rules(css, at = "") {
  const found = [];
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
function selectors(prelude) {
  const parts = [];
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

test("design rules: no colour of our own outside the brand green and the logotype", () => {
  const offending = ALL.filter((rule) => COLOUR.test(rule.body) && !rule.prelude.startsWith("@font-face") && !COLOUR_ALLOWED.includes(rule.prelude))
    .map((rule) => `${rule.prelude} { ${rule.body.match(COLOUR)[0]} }`);
  assert.deepEqual(offending, []);
  assert.deepEqual(ALL.filter((rule) => COLOUR_ALLOWED.includes(rule.prelude)).length, COLOUR_ALLOWED.length, "each allowlisted rule still exists");
  // Inline styles in the markup name no colour either.
  assert.deepEqual([...SOURCE.matchAll(/style: \{[^}]*\}/g)].map((m) => m[0]).filter((style) => COLOUR.test(style)), []);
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
