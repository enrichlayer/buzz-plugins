// Copied from shared/standard/linear-links.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Linear's issue link rules for a whole message: the issues a message mentions, read with the bundled Markdown parser
// (markdown-parser.js, which a plugin carrying this module carries too). The rules for one URL are in
// linear-link-urls.ts and are exported from here as well.
import type { IssueReference } from "./linear-link-urls";
import { linearIssueReferenceFromUrl } from "./linear-link-urls";
import type { MarkdownNode } from "./markdown-parser.js";
import { LinearMarkdown } from "./markdown-parser.js";

export type { IssueReference } from "./linear-link-urls";
export { issueIdFromUrl, linearIssueReferenceFromUrl } from "./linear-link-urls";

/**
 * A key standing alone: not after a letter, digit, underscore, hyphen, dot, slash, @ or #, and not before a letter,
 * digit, underscore, hyphen or slash, or a dot or comma that continues a number (GRO-12.5). Team keys are upper case.
 */
const BARE_KEY = /(?<![\p{L}\p{N}_\-./@#])([A-Z][A-Z0-9]{0,9})-(\d{1,9})(?![\p{L}\p{N}_\-/]|[.,]\p{N})/gu;

/**
 * The ranges of a text's bare issue keys whose team is one of `teams`, leaving out those in `skip`: the keys Linear
 * links in a message, and Standups in a card's text.
 */
export function issueKeyRanges(text: string, teams: ReadonlySet<string>, skip: ReadonlySet<string> = new Set()) {
  const ranges: { start: number; end: number }[] = [];
  for (const match of text.matchAll(BARE_KEY)) {
    if (teams.has(match[1]) && !skip.has(match[0])) ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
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
