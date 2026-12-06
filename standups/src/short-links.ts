// Long links in a standup read as short names in its card: a Linear issue link as its key (GRO-2993), an Intercom
// conversation link as "Intercom #<id>". Display only: the card hands Buzz's Markdown renderer the text with those
// links written as labelled links to the same URL, so each is still Buzz's own link; the message is not changed and
// nothing is fetched. A link the person labelled, and anything in code, is left as written.
// This is Standups' own copy of the short names, not the Linear plugin's: Buzz's Markdown in a card draws links through
// its own link component and never calls another plugin's link renderer (registerLink), so only a copy can do this
// here, and plugins share code only by copying it (AGENTS.md, One repository, independent plugins).
import type { MarkdownNode } from "./standard/markdown-parser.js";
import { LinearMarkdown } from "./standard/markdown-parser.js";
import { linearIssueReferenceFromUrl } from "./standard/linear-links";

/** Intercom's app hosts: app.intercom.com and its EU and Australian regions. */
const INTERCOM_HOST = /^app(?:\.(?:eu|au))?\.intercom\.com$/;
/**
 * The paths of an Intercom conversation, its id last: /a/inbox/<app>/inbox[/shared/all, /view/<n>, /admin/<n>, ...]/
 * conversation/<id>, /a/apps/<app>/conversations/<id>, and the older /a/apps/<app>/inbox/.../conversation(s)/<id>.
 */
const INTERCOM_CONVERSATION =
  /^\/a\/(?:inbox\/[^/]+\/inbox(?:\/[^/]+){0,2}\/conversation|apps\/[^/]+\/conversations|apps\/[^/]+\/inbox(?:\/[^/]+){0,3}\/conversations?)\/(\d+)\/?$/;

/** The short name a link reads as in a card (a Linear issue's key, "Intercom #<id>"), or undefined to keep its text. */
export function shortLinkName(url: string): string | undefined {
  try {
    const issue = linearIssueReferenceFromUrl(url);
    if (issue) return issue.id;
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !INTERCOM_HOST.test(parsed.hostname)) return;
    const conversation = INTERCOM_CONVERSATION.exec(parsed.pathname);
    return conversation ? "Intercom #" + conversation[1] : undefined;
  } catch {
    return;
  }
}

/** A labelled Markdown link to url; an address with brackets or parentheses is written <url>, as CommonMark allows. */
const labelled = (label: string, url: string) => "[" + label + "](" + (/[()<>]/.test(url) ? "<" + url + ">" : url) + ")";

/**
 * The bare https URLs in content from one offset to another (a run of text), split as GFM's literal autolinks are
 * (remark-gfm, which Buzz's Markdown uses: mdast-util-gfm-autolink-literal's findUrl and splitUrl): after the start, a
 * space or punctuation, up to a space or <; trailing punctuation stays outside, except a ) that closes a ( in the URL.
 * Offsets are content's.
 */
function bareUrls(content: string, from: number, to: number): { start: number; url: string }[] {
  const found: { start: number; url: string }[] = [];
  const count = (text: string, char: string) => text.split(char).length - 1;
  for (const match of content.slice(from, to).matchAll(/https:\/\/[^\s<]+/g)) {
    const before = content[from + match.index - 1];
    if (before !== undefined && !/[\s\p{P}\p{S}]/u.test(before)) continue;
    let url = match[0];
    const trail = /[!"&'),.:;<>?\]}*_~]+$/.exec(url);
    if (trail) {
      let rest = trail[0];
      url = url.slice(0, trail.index);
      const opening = count(url, "(");
      let closing = count(url, ")"), close = rest.indexOf(")");
      while (close !== -1 && opening > closing) {
        url += rest.slice(0, close + 1);
        rest = rest.slice(close + 1);
        close = rest.indexOf(")");
        closing++;
      }
    }
    found.push({ start: from + match.index, url });
  }
  return found;
}

/**
 * The Markdown a card draws: content with each Linear issue link and Intercom conversation link that reads as its URL
 * (a bare URL, a <url>, or a link labelled with its own URL) written as that link labelled with its short name. Links
 * labelled otherwise, link references, code spans and code blocks are kept as written.
 */
export function shortenLinks(content: string): string {
  if (!content.includes("https://")) return content;
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: MarkdownNode, depth: number) => {
    if (depth > 100) return;
    const start = node.position.start.offset, end = node.position.end.offset;
    if (node.type === "link") {
      const label = node.children.length === 1 ? node.children[0] : undefined;
      if (content[start] === "<") {
        const url = content.slice(start + 1, end - 1);
        const name = shortLinkName(url);
        if (name) edits.push({ start, end, text: labelled(name, url) });
      } else if (label?.type === "text" && label.value === node.url) {
        const name = shortLinkName(node.url);
        if (name) edits.push({ start: label.position.start.offset, end: label.position.end.offset, text: name });
      }
      return;
    }
    if (node.type === "text") {
      // Only text written as it reads: an escape or an entity would move the offsets.
      if (content.slice(start, end) !== node.value) return;
      for (const { start: at, url } of bareUrls(content, start, end)) {
        const name = shortLinkName(url);
        if (name) edits.push({ start: at, end: at + url.length, text: labelled(name, url) });
      }
      return;
    }
    if (node.type === "linkReference") return;
    if (node.children) for (const child of node.children) visit(child, depth + 1);
  };
  visit(LinearMarkdown.fromMarkdown(content), 0);
  let shortened = content;
  for (const edit of edits.sort((a, b) => b.start - a.start)) shortened = shortened.slice(0, edit.start) + edit.text + shortened.slice(edit.end);
  return shortened;
}
