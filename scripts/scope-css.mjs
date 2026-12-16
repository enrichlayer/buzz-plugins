// Scopes a stylesheet to one plugin's elements, for a plugin whose src/standard.json names its root
// ("buzzComponentsRoot"; docs/adopting-the-standard.md): `npm run sync` writes its copy of shared/buzz-components.css
// through scopeCss, so the shared component rules style only that plugin's root and what is inside it.
//
// Each selector S of a style rule becomes `S:where(R, R *)<pseudo-element>`: the condition is added to S's own last
// compound, so S keeps its `:root:root:root` boost and its specificity (:where adds none), and a trailing pseudo-element
// stays after it. It is not written `:is(S):where(R, R *)`: WebKit, which Buzz runs in, finds the rules to try on an
// element by an id, class, attribute or tag in a selector's last compound, and one with only pseudo-classes there is
// tried on every element in the app each time styles are worked out (ten plugins' copies made that 3.5 times slower).
// A bare `:root` rule (custom properties) is set on R instead. Group rules
// (@media, @container, @supports, @layer) are scoped inside; @keyframes get a name of their own, `<name>--<hash of R>`,
// and the animations in the sheet use it; @font-face and other at-rules are kept as they are, as are comments. Rules
// nested inside a style rule are relative to it, so they are scoped with it.
import { createHash } from "node:crypto";

/** Problems with a root selector a plugin names: one selector, no list, block or rule syntax. */
export function rootProblems(root) {
  if (typeof root !== "string" || !root.trim()) return ["must be a CSS selector such as [data-el-plugin=\"notes\"]"];
  if (/[,{};]|\/\*/.test(root)) return [`"${root}" must be one selector, without a comma, braces, semicolon or comment`];
  return [];
}

/** The index just past the comment or string starting at i in text, or i when none starts there. */
function skipOpaque(text, i) {
  if (text.startsWith("/*", i)) {
    const end = text.indexOf("*/", i + 2);
    return end < 0 ? text.length : end + 2;
  }
  const quote = text[i];
  if (quote !== '"' && quote !== "'") return i;
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] === "\\") j++;
    else if (text[j] === quote) return j + 1;
  }
  return text.length;
}

/** The index of the next `{`, `;` or `}` at depth 0 of brackets and parentheses, from i (text.length when none). */
function nextDelimiter(text, i) {
  let depth = 0;
  while (i < text.length) {
    const skipped = skipOpaque(text, i);
    if (skipped !== i) { i = skipped; continue; }
    const c = text[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && (c === "{" || c === ";" || c === "}")) return i;
    i++;
  }
  return i;
}

/** The index just past the block whose `{` is at open. */
function blockEnd(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; ) {
    const skipped = skipOpaque(text, i);
    if (skipped !== i) { i = skipped; continue; }
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i + 1;
    i++;
  }
  throw new Error("scopeCss: a block is not closed");
}

/** A selector list split at its top-level commas, each part as written (with its spaces). */
function splitList(selectors) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < selectors.length; ) {
    const skipped = skipOpaque(selectors, i);
    if (skipped !== i) { i = skipped; continue; }
    const c = selectors[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { parts.push(selectors.slice(start, i)); start = i + 1; }
    i++;
  }
  parts.push(selectors.slice(start));
  return parts;
}

/** [base, pseudo-element]: a selector with its trailing pseudo-element (`::x`, or legacy `:before` …) split off. */
function splitPseudoElement(selector) {
  let depth = 0, at = -1;
  for (let i = 0; i < selector.length; ) {
    const skipped = skipOpaque(selector, i);
    if (skipped !== i) { i = skipped; continue; }
    const c = selector[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && c === ":" && at < 0) {
      const rest = selector.slice(i);
      if (rest.startsWith("::") || /^:(?:before|after|first-line|first-letter)(?![\w-])/i.test(rest)) at = i;
    }
    i++;
  }
  return at < 0 ? [selector, ""] : [selector.slice(0, at), selector.slice(at)];
}

/** One complex selector scoped to root. */
function scopeSelector(selector, root) {
  const text = selector.trim();
  if (/^:root$/i.test(text)) return root;
  const boost = /^((?::root)+)(\s+|$)/i.exec(text);
  const prefix = boost ? `${boost[1]} ` : "";
  const [base, pseudo] = splitPseudoElement(boost ? text.slice(boost[0].length) : text);
  const within = `:where(${root}, ${root} *)`;
  const subject = base.trim();
  // A comment is no part of a compound: after a space it would leave `within` a descendant of the subject.
  return `${prefix}${subject.endsWith("*/") ? `:is(${subject})` : subject}${within}${pseudo}`;
}

/** A selector list scoped to root, keeping the line breaks and indentation between its selectors. */
function scopeSelectorList(selectors, root) {
  return splitList(selectors).map((part) => `${/^\s*/.exec(part)[0]}${scopeSelector(part, root)}${/\s*$/.exec(part)[0]}`).join(",");
}

/** The keyframes names a stylesheet defines. */
const keyframesNames = (css) => [...css.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/g)].map((m) => m[1]);

/** Rules (a sheet or a group rule's body) scoped to root, keyframes renamed by names. */
function scopeRules(css, root, names) {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const lead = /^(?:\s|\/\*[\s\S]*?\*\/)*/.exec(css.slice(i))[0];
    out += lead;
    i += lead.length;
    if (i >= css.length) break;
    const at = nextDelimiter(css, i);
    const prelude = css.slice(i, at);
    if (at >= css.length || css[at] !== "{") { out += css.slice(i, at + 1); i = at + 1; continue; }
    const end = blockEnd(css, at);
    const body = css.slice(at + 1, end - 1);
    const keyword = /^@([\w-]+)/.exec(prelude.trim())?.[1]?.toLowerCase();
    if (keyword && ["media", "container", "supports", "layer", "document"].includes(keyword)) out += `${prelude}{${scopeRules(body, root, names)}}`;
    else if (keyword && /^(?:-webkit-)?keyframes$/.test(keyword)) out += `${prelude.replace(/([\w-]+)(\s*)$/, (m, name, space) => `${names.get(name) ?? name}${space}`)}{${body}}`;
    else if (keyword) out += `${prelude}{${body}}`;
    else out += `${scopeSelectorList(prelude, root)}{${renameAnimations(body, names)}}`;
    i = end;
  }
  return out;
}

/** Declarations with each animation and animation-name naming a renamed keyframes by its new name. */
function renameAnimations(body, names) {
  if (!names.size) return body;
  return body.replace(/(\banimation(?:-name)?\s*:)([^;}]*)/g, (m, property, value) =>
    property + value.replace(/(?<![\w-])[\w-]+(?![\w-])/g, (word) => names.get(word) ?? word));
}

/** css with every rule scoped to the elements at or under root (a selector such as [data-el-plugin="notes"]). */
export function scopeCss(css, root) {
  const problems = rootProblems(root);
  if (problems.length) throw new Error(`scopeCss: root ${problems[0]}`);
  const hash = createHash("sha256").update(root).digest("hex").slice(0, 8);
  const names = new Map(keyframesNames(css).map((name) => [name, `${name}--${hash}`]));
  return scopeRules(css, root, names);
}
