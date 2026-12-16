// scopeCss: a plugin's copy of shared/buzz-components.css scoped to its root (src/standard.json "buzzComponentsRoot").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";
import { rootProblems, scopeCss } from "../scope-css.mjs";

const root = '[data-el-plugin="notes"]';
const within = `:where(${root}, ${root} *)`;
const shared = readFileSync(new URL("../../shared/buzz-components.css", import.meta.url), "utf8");

test("each selector keeps its :root boost and specificity, and matches only at or under the root", () => {
  const css = `/* a { b } "c" */\n:root:root:root [data-el-page-header] > h1,\n:root:root:root :is(a,button)[data-el-action] { color: red; }\n[data-el-badge] { content: "}{"; }\n`;
  assert.equal(scopeCss(css, root), `/* a { b } "c" */\n:root:root:root [data-el-page-header] > h1${within},\n:root:root:root :is(a,button)[data-el-action]${within} { color: red; }\n[data-el-badge]${within} { content: "}{"; }\n`);
});

test("a pseudo-element stays last, after the condition on its element", () => {
  assert.equal(scopeCss("[data-el-action]:disabled::before { x: 1; }\na:after { y: 2; }\n::selection { z: 3; }", root),
    `[data-el-action]:disabled${within}::before { x: 1; }\na${within}:after { y: 2; }\n${within}::selection { z: 3; }`);
});

// WebKit files a rule under an id, class, attribute or tag of its selector's last compound, and tries one with none
// on every element of the app whenever it works out styles. `:is(S):where(R, R *)` hid S's from it.
test("the condition joins the selector's own last compound, so a browser can still file the rule by it", () => {
  const dom = new JSDOM("<main></main>");
  const { document } = dom.window;
  const rules = (sheet) => [...sheet.cssRules].flatMap((rule) => rule.cssRules && !rule.selectorText ? rules(rule) : rule.selectorText ? [rule.selectorText] : []);
  /** text cut at each character of `at` that is outside brackets and parentheses. */
  const cut = (text, at) => {
    const parts = [""];
    let depth = 0;
    for (const c of text) {
      if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      if (depth === 0 && at.includes(c)) parts.push(""); else parts[parts.length - 1] += c;
    }
    return parts;
  };
  const selectors = (css) => { const style = document.createElement("style"); style.textContent = css; document.head.append(style); return rules(style.sheet).flatMap((list) => cut(list, ",")); };
  /** Whether the last compound starts with a tag, id, class or attribute. */
  const filed = (selector) => /^(?:[a-z#.]|\[)/i.test(cut(selector.trim(), " >+~").at(-1));
  const before = selectors(shared), after = selectors(scopeCss(shared, root));
  assert.equal(after.length, before.length);
  assert.ok(before.filter(filed).length > 50, "the shared sheet has selectors to file");
  for (const [i, selector] of before.entries()) if (filed(selector)) assert.ok(filed(after[i]), `${after[i].trim()} lost its key`);
  assert.equal(scopeCss("a /* note */ { x: 1; }", root), `:is(a /* note */)${within} { x: 1; }`, "a trailing comment is no part of the compound");
  dom.window.close();
});

test("group rules are scoped inside, keyframes get the root's own name, and @font-face and :root tokens stay correct", () => {
  const css = `:root { --el-gap: 4px; }\n@font-face { font-family: X; src: url("x{.woff"); }\n@media (hover:hover) { @supports (display:grid) { [data-el-card]:hover { a: b; } } }\n@keyframes spin { to { transform: rotate(1turn); } }\n[data-el-action]::before { animation: spin 1s linear infinite; animation-name: spin; }\n`;
  const out = scopeCss(css, root);
  const name = /@keyframes (spin--[0-9a-f]{8}) /.exec(out)?.[1];
  assert.ok(name, out);
  assert.equal(out, `${root} { --el-gap: 4px; }\n@font-face { font-family: X; src: url("x{.woff"); }\n@media (hover:hover) { @supports (display:grid) { [data-el-card]:hover${within} { a: b; } } }\n@keyframes ${name} { to { transform: rotate(1turn); } }\n[data-el-action]${within}::before { animation: ${name} 1s linear infinite; animation-name: ${name}; }\n`);
  assert.notEqual(name, /@keyframes (spin--[0-9a-f]{8}) /.exec(scopeCss(css, '[data-el-plugin="other"]'))?.[1], "each root its own keyframes");
});

test("a root is one selector", () => {
  assert.deepEqual(rootProblems(root), []);
  for (const bad of ["", "a, b", "a { }", "a;", 3]) assert.equal(rootProblems(bad).length, 1, String(bad));
  assert.throws(() => scopeCss("a {}", "a, b"), /one selector/);
});

test("the shared stylesheet scoped: every rule matches what it matched before inside the root, and nothing outside it", () => {
  const scoped = scopeCss(shared, root);
  const attributes = [...new Set(shared.match(/data-el-[\w-]+/g))];
  const markup = `<section data-el-page-stack><header data-el-page-header><h1 data-el-page-title>T</h1><p data-el-page-description>D</p><div data-el-page-actions><button data-el-button data-el-action aria-busy="true"><svg aria-hidden="true"></svg></button><a data-el-action href="#">A</a></div></header>${attributes.map((name) => `<div ${name}><span ${name}="editor"><button ${name}>b</button><input ${name}></span></div>`).join("")}</section>`;
  const dom = new JSDOM(`<main><div data-el-plugin="notes" data-el-review>${markup}</div><div data-el-plugin="other" data-el-review>${markup}</div></main>`);
  const { document } = dom.window;
  const notes = document.querySelector(root);
  const inNotes = (element) => element === notes || notes.contains(element);
  const rules = (sheet) => [...sheet.cssRules].flatMap((rule) => rule.cssRules && !rule.selectorText ? rules(rule) : rule.selectorText ? [rule.selectorText] : []);
  const sheet = (css) => { const style = document.createElement("style"); style.textContent = css; document.head.append(style); return style.sheet; };
  const before = rules(sheet(shared)), after = rules(sheet(scoped));
  assert.equal(after.length, before.length);
  // Pseudo-elements and hover-like states never match in a query: drop them to compare the elements a rule reaches.
  const query = (selector) => [...document.querySelectorAll(selector.replace(/::?(?:before|after|placeholder|selection)\b/g, ""))];
  let matched = 0;
  for (const [i, selector] of after.entries()) {
    const now = query(selector);
    assert.ok(now.every(inNotes), `${selector} reaches outside the root`);
    assert.deepEqual(now, query(before[i]).filter(inNotes), selector);
    matched += now.length;
  }
  assert.ok(matched > 50, `the markup exercises the rules (${matched} matches)`);
  dom.window.close();
});
