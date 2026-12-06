// Short link names: in any message, a Linear issue link reads as its key (GRO-1476), an Intercom conversation link
// as Intercom #<id>, and a gitlab.com merge request or issue link as group/project!123 or group/project#123, each
// after its site's mark. Through Buzz's inline-link API (ctx.conversation.registerLink), which draws only the link's
// text: Buzz keeps the anchor, its address, title (the full URL), click, keyboard, focus, link menu and copy, as for
// its own links. Nothing is read or fetched. Any other address keeps Buzz's own rendering.
//
// What Buzz gives the drawing (block/buzz-app v1.0.12-preview.5 src/features/conversation/contracts.ts:154-174):
// { url, written, messageId?, interactive, dismiss? }; v1.0.11 gives { url } only. The text of a labelled link
// ([text](url)) is not given to plugins, so a labelled link also reads as its short name. Code spans and blocks are
// never drawn as links, so their URLs stay as written.
//
// GitHub is left to Buzz: its bundled GitHub plugin, on by default at v1.0.11 and v1.0.12-preview.5, already names
// repository, pull request, issue and commit links (src/bundled/github/GitHubLink.tsx) at order -1.
import type * as React from "react";
import { LINK_MARKS, type LinkSite } from "./site-icons";
import { linearIssueReferenceFromUrl } from "./standard/linear-link-urls";

/** Intercom's app hosts: app.intercom.com and its EU and Australian regions. */
const INTERCOM_HOST = /^app(?:\.(?:eu|au))?\.intercom\.com$/;
/**
 * The paths of an Intercom conversation, its id last: /a/inbox/<app>/inbox[/shared/all, /view/<n>, /admin/<n>, ...]/
 * conversation/<id>, /a/apps/<app>/conversations/<id>, and the older /a/apps/<app>/inbox/.../conversation(s)/<id>.
 * The same shapes as Standups' cards (standups/src/short-links.ts), kept here so each plugin stands alone.
 */
const INTERCOM_CONVERSATION =
  /^\/a\/(?:inbox\/[^/]+\/inbox(?:\/[^/]+){0,2}\/conversation|apps\/[^/]+\/conversations|apps\/[^/]+\/inbox(?:\/[^/]+){0,3}\/conversations?)\/(\d+)\/?$/;
/** A gitlab.com merge request or issue: <namespace>/<project>/-/merge_requests/<n> or /-/issues/<n>. */
const GITLAB_ITEM = /^\/((?:[\w.-]+\/)+[\w.-]+)\/-\/(merge_requests|issues)\/([1-9]\d{0,9})\/?$/;

/** One site whose links read as a short name. */
type ShortLinkSite = Readonly<{
  site: LinkSite;
  /** The short name a link reads as, or null when the link is not one of this site's shapes. */
  name(url: URL): string | null;
  /** Buzz's match order: the lowest wins, a tie going to the lower plugin id (see SHORT_LINK_SITES). */
  order: number;
}>;

/**
 * The sites, in the order they are tried. Linear and Intercom links are web links to Buzz, which draws them at order
 * 100, and Enrich Layer claims company websites at 50: the default band (0) wins. Buzz's own Links plugin claims
 * gitlab.com at 0 and wins a tie by its id (buzz.links before enrichlayer.unfurl), so GitLab links take -1.
 */
const SHORT_LINK_SITES: readonly ShortLinkSite[] = [
  { site: "linear", order: 0, name: url => linearIssueReferenceFromUrl(url.href)?.id ?? null },
  {
    site: "intercom",
    order: 0,
    name: url => {
      if (url.protocol !== "https:" || !INTERCOM_HOST.test(url.hostname)) return null;
      const conversation = INTERCOM_CONVERSATION.exec(url.pathname);
      return conversation ? "Intercom #" + conversation[1] : null;
    },
  },
  {
    site: "gitlab",
    order: -1,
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
export function shortLink(value: unknown): Readonly<{ site: LinkSite; name: string; order: number }> | null {
  if (typeof value !== "string") return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  for (const entry of SHORT_LINK_SITES) {
    let name: string | null;
    try {
      name = entry.name(url);
    } catch {
      name = null;
    }
    if (name !== null) return { site: entry.site, name, order: entry.order };
  }
  return null;
}

/** The short name a link reads as, or null to keep Buzz's own rendering. */
export function shortLinkName(value: unknown): string | null {
  return shortLink(value)?.name ?? null;
}

/** The parts of the host's React a short link draws with (ctx.react). */
type ShortLinkReact = Pick<typeof React, "createElement">;

/**
 * A short link's text, as Buzz's own Links plugin draws a link (bundled/links/InlineLink.tsx, LinkLabel): the site's
 * mark kept with the first character, then the rest. Any other address (never matched) is drawn as itself.
 */
export function createShortLinkText({ createElement: h }: ShortLinkReact) {
  return function ShortLinkText({ url }: Readonly<{ url: string }>) {
    const link = shortLink(url);
    const text = link?.name ?? url;
    const lead = text.slice(0, 1);
    return h("span", null,
      h("span", { className: "el-unfurl-link-lead" },
        link && h("svg", {
          className: "el-unfurl-link-icon", viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "currentColor",
          "aria-hidden": "true", focusable: "false",
        }, h("path", { d: LINK_MARKS[link.site], fillRule: "evenodd" })),
        lead),
      text.slice(lead.length));
  };
}
