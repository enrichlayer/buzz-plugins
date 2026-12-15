// Copied from shared/standard/short-links.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Short link names: a Linear issue link reads as its key (GRO-1476), an Intercom conversation link as Intercom #<id>,
// a gitlab.com merge request or issue link as group/project!123 or group/project#123, and a github.com repository,
// pull request, issue or commit link as owner/repo, owner/repo#123 or owner/repo@abc1234. Read from the address alone:
// nothing is fetched and no account is needed. One copy for el-unfurl (links in messages, through Buzz's inline-link
// API) and Standups (links in its cards, where Buzz calls no plugin's link renderer). In messages GitHub's links are
// named by Buzz's bundled GitHub plugin, so el-unfurl leaves them to it; in a card nothing else names them.
import type { LinkSite } from "./link-marks";
import { linearIssueReferenceFromUrl } from "./linear-link-urls";

/** Intercom's app hosts: app.intercom.com and its EU and Australian regions. */
const INTERCOM_HOST = /^app(?:\.(?:eu|au))?\.intercom\.com$/;
/**
 * The paths of an Intercom conversation, its id last: /a/inbox/<app>/inbox[/shared/all, /view/<n>, /admin/<n>, ...]/
 * conversation/<id>, /a/apps/<app>/conversations/<id>, and the older /a/apps/<app>/inbox/.../conversation(s)/<id>.
 */
const INTERCOM_CONVERSATION =
  /^\/a\/(?:inbox\/[^/]+\/inbox(?:\/[^/]+){0,2}\/conversation|apps\/[^/]+\/conversations|apps\/[^/]+\/inbox(?:\/[^/]+){0,3}\/conversations?)\/(\d+)\/?$/;
/** A gitlab.com merge request or issue: <namespace>/<project>/-/merge_requests/<n> or /-/issues/<n>. */
const GITLAB_ITEM = /^\/((?:[\w.-]+\/)+[\w.-]+)\/-\/(merge_requests|issues)\/([1-9]\d{0,9})\/?$/;
/** A github.com repository, pull request, issue or commit: <owner>/<repo>, then /pull/<n>, /issues/<n> or /commit/<sha>. */
const GITHUB_ITEM = /^\/([\w.-]+\/[\w.-]+)(?:\/(?:(?:pull|issues)\/([1-9]\d{0,9})|commit\/([a-fA-F0-9]{7,40})))?\/?$/;
/** First path segments that are github.com's own pages, not an account: github.com/orgs/acme is no repository. */
const GITHUB_PAGES = new Set(["about", "apps", "collections", "enterprises", "features", "login", "marketplace", "notifications",
  "organizations", "orgs", "settings", "sponsors", "topics", "users"]);

/** Each site's short name for a link, or null when the link is not one of its shapes; tried in this order. */
const NAMES: readonly Readonly<{ site: LinkSite; name(url: URL): string | null }>[] = [
  { site: "linear", name: url => linearIssueReferenceFromUrl(url.href)?.id ?? null },
  {
    site: "intercom",
    name: url => {
      if (url.protocol !== "https:" || !INTERCOM_HOST.test(url.hostname)) return null;
      const conversation = INTERCOM_CONVERSATION.exec(url.pathname);
      return conversation ? "Intercom #" + conversation[1] : null;
    },
  },
  {
    site: "gitlab",
    name: url => {
      if (url.protocol !== "https:" || url.hostname !== "gitlab.com" || url.port || url.username || url.password) return null;
      const item = GITLAB_ITEM.exec(url.pathname);
      if (!item) return null;
      // A project in subgroups reads as its top-level group and its own name: gitlab.com/acme/platform/api is acme/api.
      const path = item[1].split("/");
      return path[0] + "/" + path[path.length - 1] + (item[2] === "merge_requests" ? "!" : "#") + item[3];
    },
  },
  {
    site: "github",
    name: url => {
      if (url.protocol !== "https:" || url.hostname !== "github.com" || url.port || url.username || url.password) return null;
      const item = GITHUB_ITEM.exec(url.pathname);
      if (!item || GITHUB_PAGES.has(item[1].split("/")[0].toLowerCase())) return null;
      // A pull request and an issue both read as #<n>, as GitHub writes them; a commit as its first seven characters.
      return item[1] + (item[2] ? "#" + item[2] : item[3] ? "@" + item[3].slice(0, 7).toLowerCase() : "");
    },
  },
];

/** A link's short name and the site it names, or null for any other address (or text that is not a URL). */
export function shortLink(value: unknown): Readonly<{ site: LinkSite; name: string }> | null {
  if (typeof value !== "string") return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  for (const entry of NAMES) {
    let name: string | null;
    try {
      name = entry.name(url);
    } catch {
      name = null;
    }
    if (name !== null) return { site: entry.site, name };
  }
  return null;
}
