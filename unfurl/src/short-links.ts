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
// The look of these links is el-unfurl's alone (AGENTS.md, Each site's links): the names and marks are the standard's
// (standard/short-links.ts, standard/link-marks.ts), which Standups carries too for its cards. The Linear plugin adds
// what needs a Linear account: issue cards, the issue panel, and typed issue keys as links. GitHub is left to Buzz:
// its bundled GitHub plugin, on by default at v1.0.11 and v1.0.12-preview.5, already names repository, pull request,
// issue and commit links (src/bundled/github/GitHubLink.tsx) at order -1.
import type * as React from "react";
import { LINK_MARKS, type LinkSite } from "./standard/link-marks";
import { shortLink as namedLink } from "./standard/short-links";

/**
 * Buzz's match order for each site's links: the lowest wins, a tie going to the lower contribution key
 * (`<plugin id>/<id>`). Linear and Intercom links are web links to Buzz, which draws them at order 100, and Enrich
 * Layer claims company websites at 50: the default band (0) wins. Buzz's own Links plugin claims gitlab.com at 0 and
 * wins a tie by its id (buzz.links before enrichlayer.unfurl), so GitLab links take -1. GitHub links have no order:
 * the standard names them for Standups' cards, and in messages they are Buzz's bundled GitHub plugin's.
 */
const ORDER: Readonly<Record<LinkSite, number | null>> = { linear: 0, intercom: 0, gitlab: -1, github: null };

/** A link's short name, the site it names and Buzz's match order for it, or null for any other address and for GitHub's. */
export function shortLink(value: unknown): Readonly<{ site: LinkSite; name: string; order: number }> | null {
  const link = namedLink(value);
  if (!link) return null;
  const order = ORDER[link.site];
  return order === null ? null : { ...link, order };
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
