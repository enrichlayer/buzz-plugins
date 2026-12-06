// A Linear issue link in any message reads as its key: https://linear.app/<workspace>/issue/GRO-1476/some-title is
// drawn as GRO-1476. Through Buzz's inline-link API (ctx.conversation.registerLink), which draws only the link's text:
// Buzz keeps the anchor, its address, title (the full URL), click, keyboard, focus, link menu (Copy link, and Open
// beside the conversation through the issue panel) and copy, exactly as for its own links. Nothing is read or fetched,
// so no Linear key is needed. Buzz versions without registerLink keep drawing the URL.
//
// What Buzz gives the drawing (block/buzz-app v1.0.12-preview.5 src/features/conversation/contracts.ts:154-174,
// MessageLink.tsx:361-371): { url, written, messageId?, interactive, dismiss? }; v1.0.11 gives { url } only. The text
// of a labelled link ([text](url)) is not given (Buzz passes it only to its own renderers through an internal React
// context), so a labelled link also reads as its key; Buzz still names it by the author's text for assistive
// technology (the anchor's aria-label). Code spans and blocks are never drawn as links, so their URLs stay as written.
import type { LinearRuntime } from "./runtime";
import { linearIssueReferenceFromUrl } from "./standard/linear-links";

/** The paths of Buzz's link icon for a web page (GlobeIcon: Tabler's world outline), drawn as Buzz draws it. */
const GLOBE_PATHS = ["M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0", "M3.6 9h16.8", "M3.6 15h16.8", "M11.5 3a17 17 0 0 0 0 18", "M12.5 3a17 17 0 0 1 0 18"];

/** The issue key a link to a Linear issue reads as (GRO-1476), or null for any other address. */
export const issueLinkKey = (url: unknown): string | null => linearIssueReferenceFromUrl(url)?.id ?? null;

export function registerIssueLinks(rt: LinearRuntime): void {
  const { ctx, h } = rt;
  if (typeof ctx.conversation?.registerLink !== "function") return;

  /**
   * A link's text, as Buzz's own Links plugin draws a web link (bundled/links/InlineLink.tsx, LinkLabel): the globe,
   * kept with the first character, then the rest, here the issue's key in place of the address.
   */
  function IssueKeyLink({ url }: { url: string }) {
    const text = issueLinkKey(url) ?? url;
    const lead = text.slice(0, 1);
    return h("span", null,
      h("span", { className: "el-linear-link-lead" },
        h("svg", { className: "el-linear-link-icon", viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "none", stroke: "currentColor",
          strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" },
        GLOBE_PATHS.map((d) => h("path", { key: d, d }))),
        lead),
      text.slice(lead.length));
  }

  // No order: the default band (0), which wins over Buzz's catch-all for web links (100) and Enrich Layer's company
  // websites (50), as a renderer dedicated to these addresses should. Buzz refusing the registration fails activation,
  // so the error shows in Settings, as for every other registration.
  ctx.conversation.registerLink({
    id: "linear-issue-links", title: "Linear issue links", matches: (url) => issueLinkKey(url) !== null,
    className: "el-linear-link", component: IssueKeyLink,
  });
}
