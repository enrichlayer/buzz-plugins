// Linear issue links and references: the identifier in an issue URL, the issues a message mentions, and the
// Linear page's route to one issue.
import { LinearMarkdown } from "./markdown-parser.js";
import type { MarkdownNode } from "./markdown-parser.js";
import { ISSUE_URL } from "./queries";
import { isObject } from "./types";

/** An issue a link or a message refers to: its identifier and, from a link, its workspace. */
export interface IssueReference {
  id: string;
  workspace: string | null;
}

/** The identifier in a linear.app issue link, or null. */
export function issueIdFromUrl(url: unknown): string | null {
  const match = ISSUE_URL.exec(String(url));
  return match ? match[1].toUpperCase() : null;
}

/** Strict single-URL matcher for Buzz's link preview registry. */
export function linearIssueReferenceFromUrl(value: unknown): IssueReference | null {
  if (typeof value !== "string" || !/^https:\/\/linear\.app\//i.test(value) || /[\s\\]/.test(value)) return null;
  const url = new URL(value);
  const id = issueIdFromUrl(url.href);
  const workspace = url.pathname.split("/")[1];
  if (!id || !/^[a-z0-9_-]+$/i.test(workspace)) return null;
  return { id, workspace: workspace.toLowerCase() };
}


/** References in visible prose. Use the host's Markdown grammar for links and code. */
export function linearMessageReferences(content: string): IssueReference[] {
  if (typeof content !== "string" || content.length > 100_000 || !/-\d/.test(content)) return [];
  const tree = LinearMarkdown.fromMarkdown(content);
  // Keyed by a definition's identifier; a link reference reads it, a plain link (identifier undefined) never does.
  const definitions = new Map<string | undefined, string>();
  const pending: MarkdownNode[] = [tree];
  while (pending.length) {
    const node = pending.pop();
    if (!node) break; // pending is not empty (the loop's test): only tells TypeScript so
    if (node.type === "definition" && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    if (node.children) for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]);
  }
  const references = new Map<string, IssueReference>();
  const add = (ref: IssueReference | null) => { if (ref) references.set(JSON.stringify([ref.id, ref.workspace]), ref); };
  function scanText(text: string) {
    // Consume entire URL tokens so a foreign URL or a Linear title slug cannot
    // contribute its own bare issue key.
    const tokens = /(?:\b[a-z][a-z\d+.-]{0,31}:\/\/|\/\/|\b[a-z\d-][a-z\d.-]{0,251}\.[a-z]{2,63}\/)[^\s<>`"\[\]|]+|\b[a-z][a-z\d]+-\d+\b/gi;
    for (const match of text.matchAll(tokens)) {
      const token = match[0];
      if (token.includes("/")) {
        add(linearIssueReferenceFromUrl(token.replace(/[).,;:!?]+$/, "")));
      } else {
        // el-linear excludes lowercase suffixes of compounds such as "add-oauth-2".
        if (token !== token.toUpperCase() && /\w-$/.test(text.slice(Math.max(0, match.index - 2), match.index))) continue;
        add({ id: token.toUpperCase(), workspace: null });
      }
    }
  }
  function visit(node: MarkdownNode, depth: number) {
    if (depth > 100) return;
    if (node.type === "link" || node.type === "linkReference") {
      if (content[node.position.start.offset] !== "<") add(linearIssueReferenceFromUrl(node.url ?? definitions.get(node.identifier)));
      return;
    }
    if (!node.children) return;
    // Buzz pairs spoiler delimiters in text siblings. A labeled link or formatted
    // phrase between two delimiters is hidden along with the surrounding text.
    const delimiters: number[] = [];
    for (const child of node.children) {
      if (child.type !== "text") continue;
      const start = child.position.start.offset;
      const raw = content.slice(start, child.position.end.offset);
      for (const match of raw.matchAll(/\\[\s\S]|\|\|/g)) {
        if (match[0] === "||") delimiters.push(start + match.index);
      }
    }
    if (delimiters.length % 2) delimiters.pop();
    let next = 0;
    for (const child of node.children) {
      let start = child.position.start.offset;
      const end = child.position.end.offset;
      if (child.type === "text") {
        if (!delimiters.length) { scanText(child.value); continue; }
        while (next < delimiters.length && delimiters[next] < end) {
          if (next % 2 === 0) scanText(content.slice(start, delimiters[next]));
          start = delimiters[next++] + 2;
        }
        if (next % 2 === 0) scanText(content.slice(start, end));
      } else if (next % 2 === 0) {
        visit(child, depth + 1);
      }
    }
  }
  visit(tree, 0);
  return [...references.values()];
}

/**
 * Plugin-owned deep links accept a single canonical issue identifier, and optionally in: "panel" (the
 * "For you" sidebar card) to open it in the side panel beside the issues rather than as a full page.
 */
export function linearIssueRoute(params: unknown): { issue: string; panel?: boolean } | null {
  if (!isObject(params) || Array.isArray(params) ||
    Object.keys(params).some((key) => key !== "issue" && key !== "in") ||
    (params.in !== undefined && params.in !== "panel") ||
    typeof params.issue !== "string" || !/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(params.issue)) return null;
  return { issue: params.issue.toUpperCase(), ...(params.in === "panel" ? { panel: true } : {}) };
}
