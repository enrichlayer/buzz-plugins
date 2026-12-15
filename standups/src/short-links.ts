// Long links in a standup read as short names in its card, after their site's mark: a Linear issue link as its key
// (GRO-2993), an Intercom conversation link as "Intercom #<id>", a gitlab.com merge request or issue link as
// group/project!12 or group/project#7, and a github.com repository, pull request, issue or commit link as owner/repo,
// owner/repo#12 or owner/repo@abc1234. Display only: the card hands Buzz's Markdown renderer the text with those
// links written as labelled links to the same URL, so each is still Buzz's own link; the message is not changed and
// nothing is fetched. A link the person labelled, and anything in code, is left as written.
//
// In messages this look is el-unfurl's (GitHub's links are named there by Buzz's bundled GitHub plugin). Buzz's Markdown in a card draws links through its own link component and
// calls no plugin's link renderer (registerLink), so el-unfurl cannot draw here: the card uses the standard's copy of
// the same names and marks (standard/short-links.ts, standard/link-marks.ts), and looks the same with el-unfurl off
// (AGENTS.md, Each site's links). The marks are drawn by the card's stylesheet (LINK_MARK_CSS in styles.ts), since
// the card gives Buzz text, not elements.
//
// An issue key typed without a link (GRO-1479) reads as a link to its issue too, when the Linear plugin has put its
// workspace's name and team keys in its window slot (standard/shared-slots.ts: TEAM_KEYS_KEY): an address needs the
// workspace, and only a team's key is an issue key (UTF-8 is not), both of which take a Linear account to know. In
// messages Linear links those keys itself; Buzz offers a plugin's own card to no inline renderer, so here the card
// does, by the same rule (standard/linear-links.ts: issueKeyRanges). Without Linear the keys stay text.
import type { MarkdownNode } from "./standard/markdown-parser.js";
import { LinearMarkdown } from "./standard/markdown-parser.js";
import { fieldOf } from "./standard/json";
import { issueKeyRanges } from "./standard/linear-links";
import { shortLink } from "./standard/short-links";

/** The address of a Linear issue in a workspace. */
export const linearIssueUrl = (workspace: string, id: string) => "https://linear.app/" + workspace + "/issue/" + id;

/** A workspace and its team keys, for linking the issue keys typed in a card. */
export type TeamKeys = Readonly<{ workspace: string; teams: ReadonlySet<string> }>;

/**
 * Linear's workspace and team keys as its window slot holds them, or undefined for anything else: the slot is
 * another plugin's, so only a workspace name that can stand in an address and keys shaped like team keys are taken.
 */
export function teamKeysFrom(slot: unknown): TeamKeys | undefined {
  const workspace = fieldOf(slot, "workspace"), keys = fieldOf(slot, "keys");
  if (typeof workspace !== "string" || !/^[a-z0-9_-]{1,100}$/i.test(workspace) || !Array.isArray(keys) || keys.length > 1000) return;
  const teams = new Set<string>();
  for (const key of keys) if (typeof key === "string" && /^[A-Z][A-Z0-9]{0,9}$/.test(key)) teams.add(key);
  return teams.size ? { workspace, teams } : undefined;
}

/** The short name a link reads as in a card, or undefined to keep its text. */
export const shortLinkName = (url: string): string | undefined => shortLink(url)?.name;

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
 * The Markdown a card draws: content with each Linear issue, Intercom conversation, GitLab and GitHub link that reads as its URL
 * (a bare URL, a <url>, or a link labelled with its own URL) written as that link labelled with its short name. Links
 * labelled otherwise, link references, code spans and code blocks are kept as written.
 *
 * With `keys` (Linear's workspace and team keys, and the keys the message already links by address, which are not
 * linked again), an issue key typed in the text is written as a link to its issue, labelled with the key. A key
 * inside an address, a link, or code is not one.
 */
export function shortenLinks(content: string, keys?: TeamKeys & Readonly<{ skip: ReadonlySet<string> }>): string {
  if (!keys && !content.includes("https://")) return content;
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
      if (keys) {
        // Whole addresses, of any scheme: a key in one belongs to the address.
        const addresses = [...node.value.matchAll(/[a-z][a-z\d+.-]*:\/\/[^\s<]+/gi)].map((match) => ({ from: match.index, to: match.index + match[0].length }));
        for (const range of issueKeyRanges(node.value, keys.teams, keys.skip)) {
          if (addresses.some(({ from, to }) => range.start < to && range.end > from)) continue;
          const key = node.value.slice(range.start, range.end);
          edits.push({ start: start + range.start, end: start + range.end, text: labelled(key, linearIssueUrl(keys.workspace, key)) });
        }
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
