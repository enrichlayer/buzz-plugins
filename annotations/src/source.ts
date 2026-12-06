// Checks of a selection against the signed Markdown of its message, made again just before an annotation is sent.
import { MAX_LANGUAGE } from "./constants";
import { isInteger } from "./standard/json";
import type { Anchor, CodeAnchor, CodeBlock } from "./types";

const FENCE = /^\s{0,3}(`{3,}|~{3,})(.*)$/;

export function isCode(anchor: Anchor | undefined): anchor is CodeAnchor {
  return anchor?.kind === "code";
}

export function newlines(text: string): number {
  return (String(text).match(/\n/g) ?? []).length;
}

function normalizedCode(value: string | undefined): string {
  return String(value ?? "").replace(/[ \t]+$/gm, "").replace(/\n+$/, "");
}

/** A value as text with each run of whitespace made one space, trimmed: how a selection and its source compare. */
function collapsedText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

// Fenced blocks as the renderer sees them, so an anchor can be re-resolved from
// the signed Markdown instead of from whatever the DOM happened to show.
export function codeBlocks(content: unknown): CodeBlock[] {
  if (typeof content !== "string") return [];
  const blocks: CodeBlock[] = [];
  let open: { fence: string; language: string; body: string[] } | null = null;
  for (const line of content.split("\n")) {
    if (open) {
      const close = FENCE.exec(line);
      if (close && close[1][0] === open.fence[0] && close[1].length >= open.fence.length && !close[2].trim()) {
        blocks.push({ language: open.language, body: open.body.join("\n") });
        open = null;
        continue;
      }
      open.body.push(line);
      continue;
    }
    const match = FENCE.exec(line);
    if (!match) continue;
    open = { fence: match[1], language: (match[2].trim().split(/\s+/)[0] ?? "").slice(0, MAX_LANGUAGE), body: [] };
  }
  return blocks;
}

export function codeSelectionMatches(content: unknown, anchor: CodeAnchor | undefined): boolean {
  const source = normalizedCode(anchor?.code);
  const selected = collapsedText(anchor?.selected);
  const start = anchor?.startLine;
  const end = anchor?.endLine;
  if (!source || !selected || !isInteger(start) || !isInteger(end)) return false;
  // Exactly one block may match: an identical snippet in two places is
  // ambiguous evidence, and guessing is worse than refusing.
  const matching = codeBlocks(content).filter((block) =>
    source ? normalizedCode(block.body) === source : block.body.length === anchor?.codeLength,
  );
  if (matching.length !== 1) return false;
  const lines = matching[0].body.split("\n");
  if (start < 1 || end < start || end > lines.length) return false;
  return collapsedText(lines.slice(start - 1, end).join("\n")).includes(selected);
}

export function annotationSourceMatches(content: unknown, anchor: Anchor | undefined): boolean {
  if (isCode(anchor)) return codeSelectionMatches(content, anchor);
  const source = collapsedText(content);
  const selected = collapsedText(anchor?.selected);
  if (!source || !selected) return false;
  const prefix = collapsedText(anchor?.before);
  const suffix = collapsedText(anchor?.after);
  let index = source.indexOf(selected);
  let matches = 0;
  while (index !== -1) {
    const before = source.slice(0, index);
    const after = source.slice(index + selected.length);
    if ((!prefix || before.trimEnd().endsWith(prefix)) && (!suffix || after.trimStart().startsWith(suffix))) matches += 1;
    index = source.indexOf(selected, index + 1);
  }
  return matches === 1;
}
