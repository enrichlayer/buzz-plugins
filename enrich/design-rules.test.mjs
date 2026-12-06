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
const COLOUR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
/**
 * The only place that may name a colour: Enrich Layer's logo artwork (the full-colour logomark, its loader layers and
 * the logotype), from LOGOMARK_COLOUR_PATHS to the end of LOGOTYPE_PATHS in plugin.js.
 */
const LOGO_ARTWORK = SOURCE.slice(SOURCE.indexOf("var LOGOMARK_COLOUR_PATHS = ["), SOURCE.indexOf("\n];\n", SOURCE.indexOf("var LOGOTYPE_PATHS = [")) + 4);
/** A selector inside the plugin: under its root attribute ([data-el-enrich], [data-el-enrich-message]) or one of its own classes. */
const SCOPED = /^(?::root:root:root:root )?(?:\[data-el-enrich(?:-message)?\]|\.el-enrich-[\w-]+)/;
/** What Enrich Layer draws inside a Buzz message, where Buzz's unlayered message styles must be outranked. */
const IN_MESSAGE = /^(?:\[data-el-enrich-message\]|\.el-enrich-(?:link|mark|dots)\b)/;
/** Buzz's own theme and accent markers, internal to Buzz (plugin-authoring-guide.md, UI). */
const HOST_MARKER = /data-color-mode|data-accent|data-palette|\.(?:dark|light)(?![\w-])|:root(?!:root|\s)|(?<![\w-])(?:html|body)(?![\w-])/;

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

test("design rules: no colour of our own: the stylesheet names none, and plugin.js names them only in the logo artwork", () => {
  const offending = ALL.filter((rule) => COLOUR.test(rule.body) && !rule.prelude.startsWith("@font-face")).map((rule) => `${rule.prelude} { ${rule.body.match(COLOUR)[0]} }`);
  assert.deepEqual(offending, []);
  assert.ok(LOGO_ARTWORK.length > 1000 && /#597358/.test(LOGO_ARTWORK), "the logo artwork is found, with its brand colours");
  const outside = SOURCE.replace(LOGO_ARTWORK, "");
  assert.deepEqual(outside.match(new RegExp(COLOUR.source, "gi")), null, "no colour in plugin.js outside the logo artwork");
});

test("design rules: the pressed Don't share button takes Buzz's matched core pair of accent fill and its contrast text", () => {
  const pressed = ALL.filter((rule) => rule.prelude === "[data-el-enrich] button.el-enrich-incognito[aria-pressed=true]");
  assert.deepEqual(pressed.map((rule) => rule.body.trim()), ["background: var(--surface-sidebar-selected); color: var(--text-sidebar-selected);"]);
  assert.ok(CORE.colour.includes("--surface-sidebar-selected") && CORE.colour.includes("--text-sidebar-selected"), "both are core roles");
});

test("design rules: nothing reads Buzz's theme or accent markers; tokens alone carry light and dark", () => {
  const css = ENRICH_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
  const marked = ALL.filter((rule) => !rule.prelude.startsWith("@font-face")).flatMap((rule) => selectors(rule.prelude))
    .filter((selector) => HOST_MARKER.test(selector.replace(/^:root:root:root:root /, "")));
  assert.deepEqual(marked, []);
  assert.doesNotMatch(css, /data-color-mode|\.dark\b|prefers-color-scheme/);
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
  for (const rule of ALL) {
    if (rule.prelude.startsWith("@")) continue;
    for (const selector of selectors(rule.prelude)) {
      const prefixed = selector.startsWith(`${ROOT} `);
      if (prefixed !== IN_MESSAGE.test(selector.replace(`${ROOT} `, ""))) wrong.push(`${rule.at} ${selector}`.trim());
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(ALL.some((rule) => rule.prelude === `${ROOT} .el-enrich-link .el-enrich-link-action`), "the [Enrich] link keeps it");
  assert.ok(ALL.some((rule) => rule.prelude === "[data-el-enrich] .el-enrich-page"), "the page has none");
});
