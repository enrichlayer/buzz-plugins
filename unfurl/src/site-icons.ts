/** A built-in site mark: a glyph, or one path in a 16 × 16 box in the site's colour (else Buzz's text colour). */
export type SiteMark = Readonly<
  | { glyph: string; color?: undefined; d?: undefined }
  | { glyph?: undefined; color?: string; d: string }
>;

/**
 * Marks for the most common sites, drawn in a 16 × 16 box: one path each, in the site's colour, or in Buzz's
 * text colour where colour is not part of the mark. X reuses the glyph the X card draws.
 */
const X_MARK: SiteMark = { glyph: "𝕏" };
const YOUTUBE_MARK: SiteMark = { color: "#ff0000", d: "M15.7 4.2a2 2 0 0 0-1.4-1.4C13 2.5 8 2.5 8 2.5s-5 0-6.3.3A2 2 0 0 0 .3 4.2C0 5.4 0 8 0 8s0 2.6.3 3.8a2 2 0 0 0 1.4 1.4c1.3.3 6.3.3 6.3.3s5 0 6.3-.3a2 2 0 0 0 1.4-1.4C16 10.6 16 8 16 8s0-2.6-.3-3.8ZM6.4 10.4V5.6L10.6 8Z" };
const STACK_MARK: SiteMark = { color: "#f48024", d: "M2 9.5h1.4v3.6h8.2V9.5H13v5H2ZM4.5 11h5.6v1.2H4.5Zm.2-1.8 5.4 1.1-.25 1.2-5.4-1.1Zm.5-2.2 5 2.3-.5 1.1-5-2.3Zm1.2-2.1 4.2 3.5-.8.9-4.2-3.5Zm1.8-1.8 3.2 4.4-1 .7-3.2-4.4Z" };
const GOOGLE_DOCS_MARK: SiteMark = { color: "#4285f4", d: "M3 1h6.5L13 4.5V15H3ZM5 7v1h6V7Zm0 2v1h6V9Zm0 2v1h4v-1Z" };
const NOTION_MARK: SiteMark = { d: "M2.5 1.5h11l1 1v11l-1 1h-11l-1-1v-11ZM3 3v10h10V3ZM5 5v6h1.4V6.6L9.6 11H11V5H9.6v4.4L6.4 5Z" };
/** One table, keyed by host; a subdomain uses its parent's mark (m.youtube.com, en.wikipedia.org, gist.github.com). */
export const BUILT_IN_SITE_ICONS: Readonly<Record<string, SiteMark>> = {
  "x.com": X_MARK,
  "twitter.com": X_MARK,
  "youtube.com": YOUTUBE_MARK,
  "youtu.be": YOUTUBE_MARK,
  "github.com": { d: "M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" },
  "stackoverflow.com": STACK_MARK,
  "stackexchange.com": STACK_MARK,
  "wikipedia.org": { d: "M0 3h4v.8H3l2.6 7.4L7.4 6.6 6.3 3.8H5.6V3h3.6v.8h-.9l2.4 7.4 2.4-7.4H12V3h4v.8h-1l-3.7 10.4h-.8L8.2 8.4l-2.3 5.8h-.8L1.2 3.8H0Z" },
  "docs.google.com": GOOGLE_DOCS_MARK,
  "drive.google.com": { color: "#1fa463", d: "M5.3 1.5h5.4l5 8.7-2.7 4.3H3L.3 10.2ZM8 5.2 5.3 10h5.4Z" },
  "linear.app": { color: "#5e6ad2", d: "M1.2 9.3l5.5 5.5a7 7 0 0 1-5.5-5.5ZM1 7.4 8.6 15a7 7 0 0 0 1.6-.3L1.3 5.8A7 7 0 0 0 1 7.4Zm.9-3 9.7 9.7a7 7 0 0 0 1.1-.8L2.7 3.3a7 7 0 0 0-.8 1.1Zm1.8-2A7 7 0 1 1 13.6 12.3Z" },
  "reddit.com": { color: "#ff4500", d: "M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0ZM3.5 9.5a4.5 3 0 1 0 9 0 4.5 3 0 1 0-9 0Zm2.3-.5a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0Zm2.6 0a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0Zm2.1-5a1 1 0 1 0 2 0 1 1 0 1 0-2 0Z" },
  "medium.com": { d: "M4.5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm7.2.3c1.2 0 2.2 1.9 2.2 4.2s-1 4.2-2.2 4.2S9.5 10.3 9.5 8s1-4.2 2.2-4.2Zm3.5.4c.4 0 .8 1.7.8 3.8s-.4 3.8-.8 3.8-.8-1.7-.8-3.8.4-3.8.8-3.8Z" },
  "notion.so": NOTION_MARK,
  "notion.site": NOTION_MARK,
  "figma.com": { d: "M5.5 1H8v4.7H5.5a2.35 2.35 0 0 1 0-4.7ZM8 1h2.5a2.35 2.35 0 0 1 0 4.7H8Zm-2.5 4.7H8v4.6H5.5a2.3 2.3 0 0 1 0-4.6Zm5 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6Zm-5 4.6H8v2.35a2.35 2.35 0 1 1-2.5-2.35Z" },
};

/** The host `BUILT_IN_SITE_ICONS` draws `hostname` with (itself or its nearest listed parent), or null. */
export function builtInSiteIconHost(hostname: string): string | null {
  let host = String(hostname).toLowerCase().replace(/\.$/, "");
  for (;;) {
    if (Object.hasOwn(BUILT_IN_SITE_ICONS, host)) return host;
    const dot = host.indexOf(".");
    if (dot < 0) return null;
    host = host.slice(dot + 1);
  }
}
