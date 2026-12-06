// A link to a Linear issue in any message reads as its key with Linear's mark: https://linear.app/<workspace>/issue/
// GRO-1476/some-title is drawn as GRO-1476. Through Buzz's inline-link API (ctx.conversation.registerLink), which draws
// only the link's text: Buzz keeps the anchor, its address, title (the full URL), click, keyboard, focus, link menu
// (Copy link, and Open beside the conversation through the issue panel) and copy, exactly as for its own links. Nothing
// is read or fetched, so no Linear key is needed. Buzz versions without registerLink keep drawing the URL.
//
// What Buzz gives the drawing (block/buzz-app v1.0.12-preview.5 src/features/conversation/contracts.ts:154-174,
// MessageLink.tsx:361-371): { url, written, messageId?, interactive, dismiss? }; v1.0.11 gives { url } only. The text
// of a labelled link ([text](url)) is not given (Buzz passes it only to its own renderers through an internal React
// context), so a labelled link also reads as its key; Buzz still names it by the author's text for assistive
// technology (the anchor's aria-label). Code spans and blocks are never drawn as links, so their URLs stay as written.
import type { ReactNode } from "react";
import type { LinearRuntime } from "./runtime";
import { linearIssueReferenceFromUrl } from "./standard/linear-links";

/** Linear's mark (24 by 24, even-odd), drawn in the link's colour before an issue's key. */
const LINEAR_MARK = "M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z";

/**
 * An issue's key as Buzz draws a link with an icon (bundled/links/InlineLink.tsx, LinkLabel): Linear's mark, decorative,
 * kept with the key's first character, then the rest. Its classes are styled by KEY_LINK_CSS.
 */
export function issueKeyText(h: LinearRuntime["h"], key: string): ReactNode[] {
  const lead = key.slice(0, 1);
  return [
    h("span", { className: "el-linear-key-lead" },
      h("svg", { className: "el-linear-key-icon", viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "currentColor", "aria-hidden": "true", focusable: "false" },
        h("path", { d: LINEAR_MARK, fillRule: "evenodd" })),
      lead),
    key.slice(lead.length),
  ];
}

/** The issue key a link to a Linear issue reads as (GRO-1476), or null for any other address. */
export const issueLinkKey = (url: unknown): string | null => linearIssueReferenceFromUrl(url)?.id ?? null;

export function registerIssueLinks(rt: LinearRuntime): void {
  const { ctx, h } = rt;
  if (typeof ctx.conversation?.registerLink !== "function") return;

  function IssueKeyLink({ url }: { url: string }) {
    const key = issueLinkKey(url);
    return key === null ? url : h("span", null, ...issueKeyText(h, key));
  }

  // No order: the default band (0), which wins over Buzz's catch-all for web links (100) and Enrich Layer's company
  // websites (50); at a tie Buzz takes the lower contribution key (`<plugin id>/<id>`), so Linear's wins over another
  // plugin's at 0 (enrichlayer.linear before enrichlayer.unfurl). Buzz refusing the registration fails activation, so
  // the error shows in Settings, as for every other registration.
  ctx.conversation.registerLink({
    id: "linear-issue-links", title: "Linear issue links", matches: (url) => issueLinkKey(url) !== null,
    className: "el-linear-key-link", component: IssueKeyLink,
  });
}
