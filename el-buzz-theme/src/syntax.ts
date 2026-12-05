// Stock message fences are plain unless a code-block contribution claims them.
// This small lexical renderer deliberately handles only the advertised languages;
// it preserves every source character and lets the host own framing and copy.
import type { SyntaxToken } from "./types";

type Grammar = "script" | "rust" | "shell" | "json" | "diff";

const LANGUAGES: Readonly<Record<string, Grammar>> = {
  typescript: "script", ts: "script", tsx: "script",
  javascript: "script", js: "script", jsx: "script",
  rust: "rust", rs: "rust", bash: "shell", sh: "shell", zsh: "shell",
  json: "json", diff: "diff", patch: "diff",
};
const KEYWORDS = new Set((
  "as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of private protected public readonly return static super switch this throw true try type typeof undefined var void while yield " +
  "fn impl match mod move mut pub ref self Self struct trait use where loop crate dyn unsafe extern macro_rules println print " +
  "then fi elif done esac echo printf local readonly declare export source"
).split(" "));

/** Whether a fence's info-string language is one this renderer highlights (the code block's matcher). */
export function highlights(language: string): boolean {
  return Object.hasOwn(LANGUAGES, language.toLowerCase());
}

export function syntaxTokens(code: string, language: string): SyntaxToken[] {
  const normalized = String(language).toLowerCase();
  const grammar = Object.hasOwn(LANGUAGES, normalized) ? LANGUAGES[normalized] : null;
  // A long pasted/generated block remains readable without expensive token DOM.
  if (!grammar || code.length > 50_000) return [{ text: code, kind: "plain" }];
  if (grammar === "diff") return code.match(/[^\n]*\n|[^\n]+$/g)?.map((text): SyntaxToken => ({
    text, kind: text.startsWith("+") ? "added" : text.startsWith("-") ? "removed" : text.startsWith("@@") ? "keyword" : "plain",
  })) ?? [];
  const pattern = grammar === "shell"
    ? /#[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'[^']*'|\$\{[^}]*\}|\$[A-Za-z_][\w]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g
    : grammar === "json"
      ? /"(?:\\[\s\S]|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g
      : /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`|\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)\b|\b[A-Za-z_]\w*\b/g;
  const tokens: SyntaxToken[] = [];
  let cursor = 0;
  for (const match of code.matchAll(pattern)) {
    if (match.index > cursor) tokens.push({ text: code.slice(cursor, match.index), kind: "plain" });
    const text = match[0];
    const kind = /^(\/\/|\/\*|#)/.test(text) ? "comment"
      : /^["'`]/.test(text) ? "string"
      : /^\$/.test(text) ? "value"
      : /^-?\d/.test(text) ? "value"
      : KEYWORDS.has(text) ? "keyword" : "plain";
    tokens.push({ text, kind });
    cursor = match.index + text.length;
  }
  if (cursor < code.length) tokens.push({ text: code.slice(cursor), kind: "plain" });
  return tokens;
}
