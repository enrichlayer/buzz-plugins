// Copied from shared/standard/short-links.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Short link names: a Linear issue link reads as its key (GRO-1476), an Intercom conversation link as Intercom #<id>,
// and a gitlab.com merge request or issue link as group/project!123 or group/project#123. Read from the address alone:
// nothing is fetched and no account is needed. One copy for el-unfurl (links in messages, through Buzz's inline-link
// API) and Standups (links in its cards, where Buzz calls no plugin's link renderer). GitHub's links are named by
// Buzz's bundled GitHub plugin.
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
