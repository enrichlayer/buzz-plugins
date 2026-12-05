export const VERSION = "1.8.0";
// Enrich Layer for Buzz (plugin API v1, no build step).
//
// Looks up a person with the Enrich Layer v3 Person API (GET https://api.enrichlayer.com/v3/person), and a company
// with the v3 Company Search API (GET https://api.enrichlayer.com/v3/company/search, no credits), using the person's
// own API key, from the Enrich Layer page, the button under a message, or the enrich_contact and enrich_company
// agent tools.
// Requests go through Buzz's host (ctx.host.request, the origin declared in manifest.json), so the WebView's CORS
// rules do not apply. The key, the settings and the Personal history stay in this computer's Buzz WebView
// localStorage. Every lookup asks for every optional section (contact details, career insight, developer profile,
// recent posts).
//
// Two settings, both off for a new install's riskier side:
// - "Ask before my agent looks someone up" (on by default): the agent tool asks the person with a Buzz notice before
//   it spends credits; a profile already in the history is returned without asking.
// - "Share lookups with my community" (off by default): when on, each lookup is also published to the Buzz
//   community's relay (see "Team lookups"), so a teammate's search reuses it instead of asking Enrich Layer again.
//   Contact details and posts are never published. When off, nothing is published and the Team view says so.
//
// Page and panel follow Buzz's own look (block/buzz-app v1.0.12-preview.4): full width, one toolbar row (Buzz's
// search-field.css pill, Look up, a Settings menu), a quiet caption, then full-width history rows with columns; the
// detail opens in Buzz's panel workspace (ctx.panels.ui.Workspace with useSplit).

export const inject = ["react", "pages", "panels", "host", "relay", "agents", "conversation", "navigation"];

export const API_URL = "https://api.enrichlayer.com/v3/person";
export const COMPANY_SEARCH_URL = "https://api.enrichlayer.com/v3/company/search";
/** Using a key calls the Enrich Layer API, which these cover; the key card and the Settings menu link to both. */
export const TERMS_URL = "https://enrichlayer.com/terms-of-use";
export const PRIVACY_URL = "https://enrichlayer.com/privacy-policy";
export const KEY_STORAGE = "enrichlayer.enrich.api-key.v1";
export const HISTORY_STORAGE = "enrichlayer.enrich.history.v1";
/** The window event every write to the history sends, so other copies of the plugin in this window re-read it. */
export const HISTORY_EVENT = "enrichlayer.enrich.history";
/** Most lookups the history keeps; the least recently used go first. */
export const HISTORY_MAX = 200;
/** Most characters the stored history may take (localStorage holds about 5 MB per origin, shared with every plugin). */
export const HISTORY_MAX_CHARS = 600_000;
/**
 * Freshness asked of Enrich Layer: any age, so it answers from its cache instead of trying a live fetch (a live
 * fetch that fails answers 409). The v3 OpenAPI sets no maximum and no "any age" value (integer, minimum 0,
 * default 30 days), so this is 10 years of 365 days, well inside a 32-bit integer.
 */
export const MAX_AGE_SECONDS = 315_360_000;
/** Freshness asked by the panel's Refresh: 0, the OpenAPI's minimum, so Enrich Layer fetches a fresh profile or answers 409. */
export const FRESH_MAX_AGE_SECONDS = 0;
/** The v3 Person API's optional sections (all default "exclude"); every lookup asks for each with "include". */
export const OPTIONAL_SECTIONS = ["socialLink", "phoneNumber", "personalEmail", "workEmail", "careerInsight", "developerProfile", "activities"];
/**
 * Marks a lookup made with every optional section (an entry's and a shared lookup's `sections`). A profile without it
 * was looked up before Enrich asked for them, so reusing it asks Enrich Layer once more (any cached age).
 */
export const ALL_SECTIONS = "all";
/** Posts and articles an older lookup keeps when the history is over HISTORY_MAX_CHARS (see fitHistory). */
export const HISTORY_TRIMMED_ACTIVITIES = 5;
/** Posts the agent tool returns, newest first. */
export const AGENT_MAX_POSTS = 20;
/**
 * Which list the page shows, "personal" (the default) or "team", and the Personal history's filter (All, the default,
 * People or Companies), remembered on this computer as JSON { view, kind }.
 */
export const VIEW_STORAGE = "enrichlayer.enrich.view.v1";
/** The Personal history's filter: [kind, label], All first (the default). */
const HISTORY_KINDS = [["all", "All"], ["people", "People"], ["companies", "Companies"]];
const REQUEST_TIMEOUT_MS = 30_000;
/** How long the agent's lookup waits for the person to answer "Look up" before it counts as refused. */
export const CONFIRM_TIMEOUT_MS = 120_000;
/** Longest a lookup waits for Buzz's host to answer before it fails ("timeout"), whatever the host does with timeoutMs. */
export const LOOKUP_TIMEOUT_MS = 60_000;

/** Settles as `promise`, or with `onTimeout()` (its value, or its throw) after `ms`. */
function within(promise, ms, onTimeout) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve, reject) => { timer = setTimeout(() => { try { resolve(onTimeout()); } catch (error) { reject(error); } }, ms); }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * The Enrich Layer logomark in one colour (currentColor; the three left faces at half opacity). Buzz draws a page icon
 * that paints with currentColor as a mask in the text colour, so it follows light, dark, hover and selected states.
 */
const LOGOMARK_PATHS = [
  ["path", { d: "M55.2903,12.8387v9.0323l-16.2581-5.4194,5.4194-14.4516,10.8387,10.8387ZM30,39.4839l25.2903.9032v-9.9355l-19.871-7.2258-5.4194,16.2581ZM39.0323,58h16.2581v-9.0323l-10.8387-4.4729-5.4194,13.5052Z" }],
  ["path", { opacity: 0.5, d: "M44.4516,2L4.7097,12.8387v9.0322l34.3225-5.4193ZM35.4193,23.2258L4.7097,30.4516v9.9355L30,39.4839ZM4.7097,58h34.3226l5.4194-13.5051-39.7419,4.4729Z" }],
];
/** The Enrich Layer logotype (logomark and wordmark in the brand typeface, as paths); the wordmark's colour follows Buzz's theme. */
const LOGOTYPE_PATHS = [["path",{"d":"M66.0779,40.5908h16.5234v5.2734h-22.7812V10.9424h22.6875v5.2734h-16.4297v9.4219h15.2109v5.2031h-15.2109v9.75ZM105.3376,20.4814c-1.3438-.7656-2.9141-1.1484-4.7109-1.1484-2.1406,0-3.9219.5664-5.3438,1.6992-1.1477.9146-2.0603,2.2168-2.76,3.8694l-.0759-5.2405h-5.7656v26.2031h6.0938v-15.3516c0-1.2656.2422-2.3477.7266-3.2461s1.1484-1.582,1.9922-2.0508,1.8047-.7031,2.8828-.7031c1.5938,0,2.8438.5,3.75,1.5s1.3594,2.375,1.3594,4.125v15.7266h6.0938v-16.6641c0-2.1094-.3711-3.8984-1.1133-5.3672s-1.7852-2.5859-3.1289-3.3516ZM126.7849,19.3096c-1.5,0-2.8359.4102-4.0078,1.2305s-1.9922,1.9883-2.4609,3.5039h-.2812v-4.3828h-5.9062v26.2031h6.0938v-15.4219c0-1.1094.2539-2.0898.7617-2.9414s1.2109-1.5195,2.1094-2.0039,1.9102-.7266,3.0352-.7266c.5469,0,1.1016.0312,1.6641.0938s.9688.1328,1.2188.2109v-5.6016c-.2969-.0469-.6562-.0859-1.0781-.1172s-.8047-.0469-1.1484-.0469ZM134.615,9.2783c-.9688,0-1.8008.3242-2.4961.9727s-1.043,1.4414-1.043,2.3789c0,.9062.3477,1.6875,1.043,2.3438s1.5273.9844,2.4961.9844c.9844,0,1.8242-.3281,2.5195-.9844s1.043-1.4453,1.043-2.3672-.3477-1.707-1.043-2.3555-1.5352-.9727-2.5195-.9727ZM131.5681,45.8643h6.0938v-26.2031h-6.0938v26.2031ZM158.5232,38.7158c-.3281.5781-.7305,1.0703-1.207,1.4766s-1.0234.7188-1.6406.9375-1.3008.3281-2.0508.3281c-1.4219,0-2.6016-.3789-3.5391-1.1367s-1.6406-1.7852-2.1094-3.082-.7031-2.75-.7031-4.3594c0-1.6406.2344-3.1055.7031-4.3945s1.1719-2.3125,2.1094-3.0703,2.1172-1.1367,3.5391-1.1367c.7344,0,1.4062.1055,2.0156.3164s1.1484.5117,1.6172.9023.8633.8633,1.1836,1.418.5664,1.168.7383,1.8398l5.6953-1.1953c-.2812-1.2812-.7539-2.4297-1.418-3.4453s-1.4883-1.8789-2.4727-2.5898-2.1016-1.2539-3.3516-1.6289-2.6016-.5625-4.0547-.5625c-2.5469,0-4.7578.5625-6.6328,1.6875s-3.3242,2.707-4.3477,4.7461-1.5352,4.418-1.5352,7.1367c0,2.6875.5117,5.043,1.5352,7.0664s2.4727,3.6016,4.3477,4.7344,4.0859,1.6992,6.6328,1.6992c1.4688,0,2.832-.1953,4.0898-.5859s2.3828-.9492,3.375-1.6758,1.8203-1.6055,2.4844-2.6367,1.1367-2.2031,1.418-3.5156l-5.6953-1.1953c-.1562.7031-.3984,1.3438-.7266,1.9219ZM186.9197,20.4814c-1.3516-.7656-2.9258-1.1484-4.7227-1.1484-2.1406,0-3.9219.5664-5.3438,1.6992-1.0581.8428-1.9243,2.002-2.6016,3.4722v-13.562h-6v34.9219h6.0938v-15.3516c0-1.2656.2422-2.3477.7266-3.2461s1.1484-1.582,1.9922-2.0508,1.8047-.7031,2.8828-.7031c1.5938,0,2.8438.5,3.75,1.5s1.3594,2.375,1.3594,4.125v15.7266h6.1172v-16.6641c0-2.1094-.3711-3.8984-1.1133-5.3672s-1.7891-2.5859-3.1406-3.3516ZM212.4343,10.9424h-6.2578v34.9219h21.6797v-5.2734h-15.4219V10.9424ZM251.2488,23.9971c.6406,1.1562.9609,2.6094.9609,4.3594v17.5078h-5.8359v-3.6094h-.2344c-.3906.7344-.9258,1.418-1.6055,2.0508s-1.5234,1.1406-2.5312,1.5234-2.1992.5742-3.5742.5742c-1.6562,0-3.1484-.3008-4.4766-.9023s-2.375-1.4883-3.1406-2.6602-1.1484-2.6172-1.1484-4.3359c0-1.4844.2773-2.7109.832-3.6797s1.3047-1.7422,2.25-2.3203,2.0117-1.0156,3.1992-1.3125,2.4219-.5078,3.7031-.6328c1.5156-.1719,2.75-.3203,3.7031-.4453s1.6523-.3281,2.0977-.6094.668-.7188.668-1.3125v-.1172c0-.8594-.1719-1.5898-.5156-2.1914s-.8555-1.0625-1.5352-1.3828-1.5195-.4805-2.5195-.4805c-1.0156,0-1.8945.1562-2.6367.4688s-1.3477.7188-1.8164,1.2188-.8125,1.0391-1.0312,1.6172l-5.6484-1.1484c.5156-1.5469,1.3125-2.8242,2.3906-3.832s2.3633-1.7617,3.8555-2.2617,3.1133-.75,4.8633-.75c1.2344,0,2.4805.1445,3.7383.4336s2.4102.7773,3.457,1.4648,1.8906,1.6094,2.5312,2.7656ZM246.1628,33.3721c-.2031.1562-.543.3047-1.0195.4453s-1.0078.2656-1.5938.375-1.1641.2031-1.7344.2812-1.0508.1406-1.4414.1875c-.9062.125-1.7266.3281-2.4609.6094s-1.3086.6758-1.7227,1.1836-.6211,1.168-.6211,1.9805c0,.75.1914,1.3789.5742,1.8867s.9062.8945,1.5703,1.1602,1.4258.3984,2.2852.3984c1.2656,0,2.3555-.25,3.2695-.75s1.625-1.1602,2.1328-1.9805.7617-1.7148.7617-2.6836v-3.0938ZM268.6648,33.9111c-.5625,1.6719-1.0547,3.3477-1.4766,5.0273-.1519.6042-.3035,1.2373-.4553,1.8506-.1404-.6162-.2815-1.2329-.4119-1.8389-.3594-1.6719-.8203-3.3516-1.3828-5.0391l-4.7812-14.25h-6.5156l9.8906,26.2969-.375,1.6641c-.2031,1-.5469,1.7617-1.0312,2.2852s-1.0859.8359-1.8047.9375-1.5391.0352-2.4609-.1992l-.7266-.1875-1.4297,4.7578c.4062.1719.9727.3203,1.6992.4453s1.5195.1875,2.3789.1875c1.5781,0,2.9453-.2578,4.1016-.7734s2.1328-1.2695,2.9297-2.2617,1.4609-2.1836,1.9922-3.5742l11.25-29.5781h-6.4453l-4.9453,14.25ZM303.6003,26.6104c.6328,1.6641.9492,3.6445.9492,5.9414v1.9219h-18.2361c.052,1.438.3176,2.6802.822,3.7031.5625,1.1406,1.3516,2,2.3672,2.5781s2.1953.8672,3.5391.8672c.8906,0,1.6992-.1289,2.4258-.3867s1.3555-.6406,1.8867-1.1484.9297-1.1289,1.1953-1.8633l5.6016,1.1484c-.4219,1.4062-1.1406,2.6367-2.1562,3.6914s-2.2852,1.875-3.8086,2.4609-3.2617.8789-5.2148.8789c-2.6406,0-4.9102-.5547-6.8086-1.6641s-3.3594-2.6719-4.3828-4.6875-1.5352-4.3906-1.5352-7.125c0-2.7031.5039-5.0703,1.5117-7.1016s2.4375-3.6211,4.2891-4.7695,4.0273-1.7227,6.5273-1.7227c1.5938,0,3.1133.2578,4.5586.7734s2.7266,1.3125,3.8438,2.3906,1.9922,2.4492,2.625,4.1133ZM298.6052,30.3252c-.0928-.9746-.2954-1.864-.6182-2.6602-.4531-1.1172-1.1289-1.9883-2.0273-2.6133s-2.0195-.9375-3.3633-.9375-2.4844.3164-3.4219.9492-1.6523,1.4766-2.1445,2.5312c-.3889.8335-.6179,1.7456-.6997,2.7305h12.2749ZM321.6609,19.3564c-.4219-.0312-.8047-.0469-1.1484-.0469-1.5,0-2.8359.4102-4.0078,1.2305s-1.9922,1.9883-2.4609,3.5039h-.2812v-4.3828h-5.9062v26.2031h6.0938v-15.4219c0-1.1094.2539-2.0898.7617-2.9414s1.2109-1.5195,2.1094-2.0039,1.9102-.7266,3.0352-.7266c.5469,0,1.1016.0312,1.6641.0938s.9688.1328,1.2188.2109v-5.6016c-.2969-.0469-.6562-.0859-1.0781-.1172Z","className":"el-enrich-wordmark"}],["polygon",{"points":"7.261 18.9527 7.261 18.9527 32.827 14.916 32.827 14.916 15.2552 12.7424 7.261 18.9527","fill":"#688466"}],["polygon",{"points":"7.2611 12.2248 7.261 12.2248 7.261 18.9527 15.2552 12.7424 7.2611 12.2248","fill":"#597358"}],["polygon",{"points":"15.2552 12.7424 32.827 14.916 36.8637 4.1514 36.8635 4.1514 15.2552 12.7424","fill":"#8eaa8c"}],["polygon",{"points":"7.261 32.7449 7.261 32.7449 26.0991 32.0721 26.0991 32.0721 13.1011 27.2819 7.261 32.7449","fill":"#688466"}],["polygon",{"points":"7.2611 25.3442 7.261 25.3442 7.261 32.7449 13.1011 27.2819 7.2611 25.3442","fill":"#597358"}],["polygon",{"points":"13.1011 27.2819 26.0991 32.0721 30.1358 19.9619 30.1357 19.9621 13.1011 27.2819","fill":"#8eaa8c"}],["polygon",{"points":"30.1357 19.9621 7.2611 25.3442 13.1011 27.2819 30.1357 19.9621","fill":"#769174"}],["polygon",{"points":"7.2611 12.2248 15.2552 12.7424 36.8635 4.1514 7.2611 12.2248","fill":"#769174"}],["polygon",{"points":"7.261 45.8643 7.261 45.8643 32.827 45.8643 32.827 45.8643 15.2552 41.4196 7.261 45.8643","fill":"#688466"}],["polygon",{"points":"7.2612 39.1364 7.261 39.1364 7.261 45.8643 15.2552 41.4196 7.2612 39.1364","fill":"#597358"}],["polygon",{"points":"15.2552 41.4196 32.827 45.8643 36.8637 35.8046 15.2552 41.4196","fill":"#8eaa8c"}],["polygon",{"points":"7.2612 39.1364 15.2552 41.4195 36.8637 35.8046 7.2612 39.1364","fill":"#769174"}],["path",{"d":"M44.9372,12.2248v6.7279l-12.1102-4.0367,4.0367-10.7646,8.0735,8.0735ZM26.0991,32.0721l18.8381.6728v-7.4007l-14.8014-5.3823-4.0367,12.1102ZM32.827,45.8643h12.1102v-6.7279l-8.0735-3.3317-4.0367,10.0596Z","fill":"#f3eee8"}]];
const attrText = (attrs) => Object.entries(attrs).map(([name, value]) => `${name}="${value}"`).join(" ");
export const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" fill="currentColor">${LOGOMARK_PATHS.map(([tag, attrs]) => `<${tag} ${attrText(attrs)}/>`).join("")}</svg>`);

// ---------------------------------------------------------------------------------------------------------------
// Identifiers

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
/** A public profile handle: letters (any script), digits, hyphens and underscores, 3-100 characters. */
const PROFILE_NAME = /^[\p{L}\p{N}][\p{L}\p{N}_-]{2,99}$/u;
/** A profile URL: any host, a path of /in/<handle> (optionally ending in /), any query or fragment. */
const PROFILE_URL = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\/in\/([^/?#\s]+)\/?(?:[?#]\S*)?$/i;

/**
 * What a person typed, as one Enrich Layer identifier: { kind: "profile" | "email", value, key, label } or
 * { error }. value is what the API is sent (the profile URL as pasted, or the email); key is the history's dedupe
 * key (profile:<handle> or email:<address>, lower case, so the same person typed two ways is one entry); label is
 * what the page shows (the handle, or the email).
 */
export function parseIdentifier(input) {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text) return { error: "Enter a work email or a profile URL." };
  if (text.length > 320) return { error: "That is too long for a profile URL or an email address." };
  const mail = text.replace(/^mailto:/i, "");
  if (mail.includes("@") && !/\/in\//i.test(mail)) {
    if (!EMAIL.test(mail)) return { error: "That does not look like an email address." };
    const email = mail.toLowerCase();
    return { kind: "email", value: email, key: `email:${email}`, label: email };
  }
  const url = PROFILE_URL.exec(text);
  if (!url) return { error: "Enter a work email or a profile URL (one whose path is /in/<name>)." };
  let name;
  try { name = decodeURIComponent(url[1]); } catch { return { error: "That profile name is not valid." }; }
  if (!PROFILE_NAME.test(name)) return { error: "That profile name is not valid." };
  return { kind: "profile", value: text, key: `profile:${name.toLowerCase()}`, label: name };
}

/** Most Enrich buttons under one message, one per distinct person. */
export const MESSAGE_MAX_IDENTIFIERS = 3;
/** Message text scanned for identifiers; a longer message is scanned up to here. */
const MESSAGE_SCAN_CHARS = 20_000;
/** Fenced code blocks (``` or ~~~, closed or running to the end) and inline code spans. */
const MESSAGE_CODE = /(```|~~~)[\s\S]*?(?:\1|$)|`[^`\n]+`/g;
/**
 * In text order: a profile link (any host, path /in/<handle>), any other link (a company website, else skipped, so an
 * address inside it is not read as an email), or an email address.
 */
const MESSAGE_TOKEN = /(?<![\w.@-])((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\/in\/[^\s<>()[\]{}"'`|\\]+)|(https?:\/\/[^\s<>]+)|([a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi;

/**
 * The people a message names, for its Enrich buttons: parseIdentifier results for its email addresses and profile
 * links, in text order, deduped by key, at most MESSAGE_MAX_IDENTIFIERS. Code blocks and inline code, other links
 * and the viewer's own addresses (ownEmails, lower case) are skipped.
 */
export function messageIdentifiers(text, { ownEmails } = {}) {
  if (typeof text !== "string" || !text) return [];
  const prose = text.slice(0, MESSAGE_SCAN_CHARS).replace(MESSAGE_CODE, " ");
  if (!/@|\/in\//i.test(prose)) return [];
  const found = [];
  for (const match of prose.matchAll(MESSAGE_TOKEN)) {
    const raw = match[1] ?? match[3];
    if (!raw) continue;
    const identifier = parseIdentifier(raw.replace(/[.,;:!?'"*_~]+$/, ""));
    if (identifier.error || found.some((item) => item.key === identifier.key)) continue;
    if (identifier.kind === "email" && ownEmails?.has(identifier.value)) continue;
    found.push(identifier);
    if (found.length === MESSAGE_MAX_IDENTIFIERS) break;
  }
  return found;
}

/**
 * Hosts that are not a company's own website: social networks, video, blog and developer platforms, link shorteners,
 * chat and meeting tools, and free email providers. A link to one of them (or a subdomain) gets no company button.
 */
export const NOT_COMPANY_SITES = [
  // social networks
  "facebook.com", "fb.com", "instagram.com", "twitter.com", "x.com", "threads.net", "tiktok.com", "snapchat.com", "pinterest.com",
  "reddit.com", "tumblr.com", "mastodon.social", "bsky.app", "xing.com", "vk.com", "weibo.com",
  // video and streaming
  "youtube.com", "youtu.be", "vimeo.com", "twitch.tv", "loom.com",
  // blogs and publishing
  "medium.com", "substack.com", "wordpress.com", "blogspot.com", "ghost.io", "notion.site", "notion.so",
  // developer platforms and code hosting
  "github.com", "github.io", "gitlab.com", "bitbucket.org", "stackoverflow.com", "npmjs.com", "pypi.org", "vercel.app", "netlify.app", "pages.dev", "herokuapp.com",
  // link shorteners
  "bit.ly", "t.co", "tinyurl.com", "goo.gl", "ow.ly", "buff.ly", "lnkd.in", "rebrand.ly", "is.gd",
  // chat and meetings
  "slack.com", "discord.com", "discord.gg", "zoom.us", "meet.google.com", "teams.microsoft.com", "calendly.com", "wa.me", "whatsapp.com", "t.me", "telegram.org",
  // free email providers and big consumer platforms
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "icloud.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "yandex.com", "mail.ru",
  "docs.google.com", "drive.google.com",
];

/** "acme.com" for a website: a host, a URL or an address with a dot; lower case, without www.; null otherwise. */
export function websiteDomain(input) {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text || /[\s@]/.test(text) || !/\./.test(text)) return null;
  let url;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port && !/^https?:\/\//i.test(text)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null;
}

/** Whether a domain is a company website (not on NOT_COMPANY_SITES, itself or as a subdomain). */
export function isCompanySite(domain) {
  return typeof domain === "string" && !NOT_COMPANY_SITES.some((site) => domain === site || domain.endsWith(`.${site}`));
}

/**
 * What a company search for one input asks for: { name, domain, key, label } or { error }. A website (acme.com,
 * www.acme.com/about) searches by its main name (acme) and keeps the results with that domain; anything else is a
 * company name. key is the history's key: company:<domain>, or company:<name> for a name.
 */
export function parseCompanyQuery(input) {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text) return { error: "Enter a company name or website." };
  if (text.length > 200) return { error: "That is too long for a company name or website." };
  if (/@/.test(text) || /\/in\//i.test(text)) return { error: "That is a person, not a company." };
  const domain = /\s/.test(text) || !/\.[a-z]{2,}(?:[/:?#]|$)/i.test(text) ? null : websiteDomain(text);
  if (domain) {
    const labels = domain.split(".");
    // The main name: the label before the suffix (acme.co.uk → acme; app.acme.com → acme).
    const suffix = labels.length > 2 && labels.at(-2).length <= 3 && labels.at(-1).length === 2 ? 2 : 1;
    return { name: labels[labels.length - suffix - 1], domain, key: `company:${domain}`, label: domain };
  }
  const name = text.replace(/\s+/g, " ");
  return { name, domain: null, key: `company:${name.toLowerCase()}`, label: name };
}

/**
 * The company websites a message links to, for its Look up buttons: { key, domain, label } in text order, deduped,
 * at most MESSAGE_MAX_IDENTIFIERS. Profile links, links in code and links to NOT_COMPANY_SITES are skipped.
 */
export function messageWebsites(text) {
  if (typeof text !== "string" || !/https?:\/\//i.test(text)) return [];
  const prose = text.slice(0, MESSAGE_SCAN_CHARS).replace(MESSAGE_CODE, " ");
  const found = [];
  for (const match of prose.matchAll(MESSAGE_TOKEN)) {
    if (!match[2]) continue;
    const domain = websiteDomain(match[2].replace(/[.,;:!?'"*_~)]+$/, ""));
    if (!domain || !isCompanySite(domain) || found.some((item) => item.domain === domain)) continue;
    found.push({ key: `company:${domain}`, domain, label: domain });
    if (found.length === MESSAGE_MAX_IDENTIFIERS) break;
  }
  return found;
}

/** The viewer's own email addresses (lower case) from their newest Buzz profile (kind 0 `email`, or `nip05` shaped as one). */
export function ownEmailsFrom(events, viewer) {
  const latest = (events ?? []).filter((event) => event?.kind === 0 && event.pubkey === viewer)
    .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0))[0];
  let body = null;
  try { body = JSON.parse(latest?.content ?? "null"); } catch {}
  const emails = new Set();
  for (const value of [body?.email, body?.nip05]) {
    const parsed = typeof value === "string" && !value.startsWith("_@") ? parseIdentifier(value) : null;
    if (parsed?.kind === "email") emails.add(parsed.value);
  }
  return emails;
}

/** A Buzz panel target for one person (an identifier key), opened beside the conversation. */
export const PERSON_PANEL_PREFIX = "enrichlayer.enrich:person:";
export function personPanelTarget(key) {
  return PERSON_PANEL_PREFIX + key;
}
/** The identifier key a person's panel target or page route names, or null. */
export function personKey(value) {
  const key = typeof value === "string" && value.startsWith(PERSON_PANEL_PREFIX) ? value.slice(PERSON_PANEL_PREFIX.length) : value;
  const match = typeof key === "string" ? /^(profile|email):(.+)$/.exec(key) : null;
  if (match?.[1] === "profile") return PROFILE_NAME.test(match[2]) && match[2] === match[2].toLowerCase() ? key : null;
  const parsed = match ? parseIdentifier(match[2]) : null;
  return parsed && !parsed.error && parsed.key === key ? key : null;
}
/** The company key (company:<domain or name>) a panel target or page route names, or null. */
export function companyKey(value) {
  const key = typeof value === "string" && value.startsWith(PERSON_PANEL_PREFIX) ? value.slice(PERSON_PANEL_PREFIX.length) : value;
  const match = typeof key === "string" ? /^company:(.+)$/.exec(key) : null;
  const parsed = match ? parseCompanyQuery(match[1]) : null;
  return parsed && !parsed.error && parsed.key === key ? key : null;
}

// ---------------------------------------------------------------------------------------------------------------
// API key, settings and history (this computer only)

/** "off" once the person turns off "Ask before my agent looks someone up"; any other stored value means on. Unset
 * follows the organization default (TEAM_DEFAULTS_STORAGE), else on. */
export const ASK_AGENT_STORAGE = "enrichlayer.enrich.ask-agent.v1";
/** "on" once the person turns on "Share lookups with my community"; any other stored value means off. Unset follows
 * the organization default (TEAM_DEFAULTS_STORAGE), else off. */
export const TEAM_SHARING_STORAGE = "enrichlayer.enrich.team-sharing.v1";
/**
 * Organization defaults another plugin or the host app in the same Buzz may set, as JSON:
 * { "enrich": { "share": boolean, "askAgent": boolean } }. A setting follows its default only while the person has
 * never changed it (its own key is unset); values that are not booleans are ignored.
 */
export const TEAM_DEFAULTS_STORAGE = "enrichlayer.team-defaults.v1";
/** The same-document event that says TEAM_DEFAULTS_STORAGE changed (the window `storage` event covers other documents). */
export const TEAM_DEFAULTS_EVENT = "enrichlayer.team-defaults";
/** { share?, askAgent? }: only the organization defaults that are booleans; {} when unset, unreadable or malformed. */
export function readTeamDefaults(storage) {
  try {
    const enrich = JSON.parse(storage?.getItem(TEAM_DEFAULTS_STORAGE) ?? "null")?.enrich;
    if (!enrich || typeof enrich !== "object") return {};
    const defaults = {};
    if (typeof enrich.share === "boolean") defaults.share = enrich.share;
    if (typeof enrich.askAgent === "boolean") defaults.askAgent = enrich.askAgent;
    return defaults;
  } catch { return {}; }
}
/** "on" or "off" once the person chose, else null (the setting follows the organization default, if any). */
function readExplicitSetting(storage, key) {
  try { const value = storage?.getItem(key); return value === null || value === undefined ? null : value; } catch { return null; }
}
export function readAskAgent(storage) {
  const explicit = readExplicitSetting(storage, ASK_AGENT_STORAGE);
  return explicit !== null ? explicit !== "off" : readTeamDefaults(storage).askAgent ?? true;
}
export function readTeamSharing(storage) {
  const explicit = readExplicitSetting(storage, TEAM_SHARING_STORAGE);
  return explicit !== null ? explicit === "on" : readTeamDefaults(storage).share ?? false;
}
/** Whether a setting currently follows an organization default: the person never changed it and a default is set. */
export function followsTeamDefault(storage, key) {
  const field = key === ASK_AGENT_STORAGE ? "askAgent" : key === TEAM_SHARING_STORAGE ? "share" : null;
  return field !== null && readExplicitSetting(storage, key) === null && typeof readTeamDefaults(storage)[field] === "boolean";
}

export function readKey(storage) {
  try { return storage?.getItem(KEY_STORAGE)?.trim() || ""; } catch { return ""; }
}
export function saveKey(storage, key) {
  const value = String(key ?? "").trim();
  if (!value) throw new Error("Paste your Enrich Layer API key first.");
  storage.setItem(KEY_STORAGE, value);
}
export function removeKey(storage) {
  try { storage?.removeItem(KEY_STORAGE); } catch {}
}

function validEntry(entry) {
  return entry && typeof entry === "object" && typeof entry.key === "string" && /^(profile|email):./.test(entry.key)
    && (entry.kind === "profile" || entry.kind === "email") && typeof entry.value === "string"
    && Number.isFinite(entry.at)
    && (entry.profile && typeof entry.profile === "object" && !Array.isArray(entry.profile)
      || entry.profile === undefined && entry.error && typeof entry.error === "object" && typeof entry.error.kind === "string" && typeof entry.error.message === "string");
}

/** The entry with its posts and articles cut to `keep` each (newest first), marked activitiesTrimmed. */
function trimActivities(entry, keep) {
  const activities = entry.profile.activities;
  const profile = { ...entry.profile, activities: { ...activities, posts: postsNewestFirst(activities?.posts).slice(0, keep), articles: arr(activities?.articles).slice(0, keep) } };
  if (!keep) delete profile.activities;
  return { ...entry, profile, activitiesTrimmed: true };
}

/**
 * The entries that fit in maxChars of JSON. Over the cap, older lookups give up their posts and articles first:
 * oldest first, each is cut to the newest HISTORY_TRIMMED_ACTIVITIES posts and articles, then, if still over, oldest
 * first, each loses them altogether (both marked activitiesTrimmed); then the oldest lookups are dropped. The newest
 * lookup, the one just made, keeps its posts unless it alone is over the cap; is it still, nothing is kept.
 */
export function fitHistory(entries, maxChars) {
  const next = entries.slice();
  const sizes = next.map((entry) => JSON.stringify(entry).length);
  const total = () => sizes.reduce((sum, size) => sum + size, 0) + Math.max(0, next.length - 1) + 2;
  const trim = (from, to) => {
    for (const keep of [HISTORY_TRIMMED_ACTIVITIES, 0]) {
      for (let i = from; i >= to && total() > maxChars; i -= 1) {
        const activities = next[i].profile?.activities;
        const over = keep ? arr(activities?.posts).length > keep || arr(activities?.articles).length > keep : activities !== undefined;
        if (!over) continue;
        next[i] = trimActivities(next[i], keep);
        sizes[i] = JSON.stringify(next[i]).length;
      }
    }
  };
  trim(next.length - 1, 1);
  while (next.length > 1 && total() > maxChars) { next.pop(); sizes.pop(); }
  if (next.length) trim(0, 0);
  return total() > maxChars ? [] : next;
}

/**
 * The lookup history: lookups, newest first, deduped by identifier key. An entry is
 * { key, kind, value, label, at, profile, sections?, private?, activitiesTrimmed? } where profile is Enrich Layer's
 * response, sections is ALL_SECTIONS for a lookup made with every optional section, private marks a lookup kept off
 * the team and activitiesTrimmed one whose posts were cut to fit (fitHistory), or, for a lookup that failed and has no
 * profile yet, { key, kind, value, label, at, error: { kind, message }, private? } (never shared). Storage errors and
 * corrupt data never throw: unreadable data reads as an empty history, invalid entries are dropped.
 *
 * With `events` (the window), every write is announced with a HISTORY_EVENT, and a HISTORY_EVENT from another store
 * or a `storage` event for the history re-reads it and notifies subscribers: Buzz can run more than one copy of the
 * plugin in one window (an update replaces it while the old copy's buttons and panels still draw), and each must see
 * what the others saved. `dispose` stops listening.
 */
export function createHistory(storage, { max = HISTORY_MAX, maxChars = HISTORY_MAX_CHARS, events } = {}) {
  const listeners = new Set();
  let cache = null;
  const source = {};
  const notify = () => { for (const listener of [...listeners]) listener(); };
  const reread = () => { cache = null; notify(); };
  const onHistoryEvent = (event) => { if (event?.detail?.source !== source) reread(); };
  const onStorage = (event) => { if (event?.key === HISTORY_STORAGE || event?.key === null) reread(); };
  const listen = typeof events?.addEventListener === "function";
  if (listen) {
    events.addEventListener(HISTORY_EVENT, onHistoryEvent);
    events.addEventListener("storage", onStorage);
  }
  function announce() {
    if (!listen) return;
    try {
      const Custom = events.CustomEvent ?? globalThis.CustomEvent;
      events.dispatchEvent(new Custom(HISTORY_EVENT, { detail: { source } }));
    } catch {}
  }
  function read() {
    if (cache) return cache;
    let parsed;
    try { parsed = JSON.parse(storage?.getItem(HISTORY_STORAGE) ?? "[]"); } catch { parsed = []; }
    const seen = new Set();
    cache = (Array.isArray(parsed) ? parsed : []).filter((entry) => validEntry(entry) && !seen.has(entry.key) && seen.add(entry.key))
      .sort((a, b) => b.at - a.at).slice(0, max);
    return cache;
  }
  function write(entries) {
    let next = fitHistory(entries.slice(0, max), maxChars);
    let text = JSON.stringify(next);
    for (;;) {
      try { storage?.setItem(HISTORY_STORAGE, text); break; } catch {
        // Quota: drop the oldest until it fits; an empty history is always storable.
        if (!next.length) break;
        next = next.slice(0, -1);
        text = JSON.stringify(next);
      }
    }
    cache = next;
    notify();
    announce();
  }
  return {
    list: () => read(),
    get: (key) => read().find((entry) => entry.key === key) ?? null,
    /** Adds or refreshes one lookup and moves it to the top. */
    put(identifier, profile, at = Date.now(), { creditCost, private: isPrivate = false } = {}) {
      const entry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at, profile, sections: ALL_SECTIONS,
        ...(Number.isFinite(creditCost) ? { creditCost } : {}), ...(isPrivate ? { private: true } : {}) };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return entry;
    },
    /** Records a failed lookup at the top, unless a profile for this person is already kept; returns the entry or null. */
    fail(identifier, error, at = Date.now(), { private: isPrivate = false } = {}) {
      if (read().some((item) => item.key === identifier.key && item.profile)) return null;
      const entry = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label, at,
        error: { kind: String(error.kind), message: String(error.message ?? "") }, ...(isPrivate ? { private: true } : {}) };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return entry;
    },
    /** Drops a recorded failure (a lookup since found elsewhere); a kept profile stays. */
    forgetFailure(key) {
      if (read().some((item) => item.key === key && !item.profile)) write(read().filter((item) => item.key !== key));
    },
    /** Marks one lookup shared (no longer private), in place; returns the entry or null. */
    share(key) {
      const entries = read();
      const found = entries.find((item) => item.key === key);
      if (!found?.profile) return null;
      const { private: _private, ...entry } = found;
      write(entries.map((item) => (item.key === key ? entry : item)));
      return entry;
    },
    clear() {
      try { storage?.removeItem(HISTORY_STORAGE); } catch {}
      cache = [];
      notify();
      announce();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() {
      if (!listen) return;
      events.removeEventListener(HISTORY_EVENT, onHistoryEvent);
      events.removeEventListener("storage", onStorage);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The API

/** Why a lookup failed: kind picks the page's state, message is the person-readable reason. */
export class EnrichError extends Error {
  constructor(kind, message, status, details = {}) {
    super(message);
    this.name = "EnrichError";
    this.kind = kind;
    this.status = status;
    // Rate limit: when the next lookup may go out (ms since epoch).
    if (Number.isFinite(details.retryAt)) this.retryAt = details.retryAt;
    if (Number.isFinite(details.creditCost)) this.creditCost = details.creditCost;
  }
}

/** Credits Enrich Layer charged for one response (its X-EnrichLayer-Credit-Cost header), or undefined when absent. */
export function creditCostOf(headers) {
  if (!headers || typeof headers !== "object") return undefined;
  const name = Object.keys(headers).find((key) => key.toLowerCase() === "x-enrichlayer-credit-cost");
  const value = name === undefined ? NaN : Number(String(headers[name]).trim());
  return Number.isFinite(value) && value >= 0 && String(headers[name]).trim() !== "" ? value : undefined;
}

/** The page's title and advice for each failure kind (Enrich Layer v3's documented error responses). */
export const ERROR_STATES = {
  "no-key": { title: "Add your API key", advice: "Add your Enrich Layer API key on the Enrich Layer page first." },
  "bad-input": { title: "Enrich Layer could not read that identifier", advice: "Check the profile URL or email and try again." },
  "not-found": { title: "No profile found", advice: "Enrich Layer has no person for this identifier. Check the spelling or try their profile URL." },
  "invalid-key": { title: "Enrich Layer refused this API key", advice: "Check the key in your Enrich Layer dashboard and save it again." },
  credits: { title: "Out of Enrich Layer credits", advice: "Top up the account in your Enrich Layer dashboard, then try again." },
  "top-up-limit": { title: "Auto top-up limit reached", advice: "Raise the limit or top up in your Enrich Layer dashboard, then try again." },
  suspended: { title: "Account suspended", advice: "Contact support@enrichlayer.com." },
  deleted: { title: "Account deleted", advice: "Contact support@enrichlayer.com." },
  refused: { title: "Enrich Layer refused this key", advice: "Check the key's account in your Enrich Layer dashboard." },
  "rate-limit": { title: "Too many lookups", advice: "Enrich Layer is rate limiting this key (trial accounts: 2 lookups a minute). Wait and try again." },
  stale: { title: "No profile available", advice: "Enrich Layer could not return a profile for this person just now. Try again later." },
  service: { title: "Enrich Layer is unavailable", advice: "Enrich Layer could not answer just now. Try again in a few minutes." },
  network: { title: "Could not reach Enrich Layer", advice: "Check your connection and try again." },
  timeout: { title: "Enrich Layer took too long", advice: "It did not answer within a minute. Try again." },
};

/** 403 kinds: the key's account cannot make lookups; the page and the agent show Enrich Layer's own reason. */
export const ACCOUNT_PROBLEMS = ["credits", "top-up-limit", "suspended", "deleted", "refused"];

/** The EnrichError for a non-2xx response. */
function errorFor(status, payload) {
  const description = payload?.description;
  const said = typeof description === "string" && description.trim() ? description.trim().slice(0, 300) : "";
  const make = (kind, fallback, details) => new EnrichError(kind, said || fallback, status, details);
  if (status === 400) return make("bad-input", "Enrich Layer could not read that identifier.");
  if (status === 401) return make("invalid-key", "Invalid API key.");
  // 403: the key's account cannot make lookups; its documented reasons get their own titles, the text is Enrich Layer's.
  if (status === 403 && /insufficient credits/i.test(said)) return make("credits", "Insufficient credits.");
  if (status === 403 && /auto top.?up/i.test(said)) return make("top-up-limit", "Auto top-up limit reached.");
  if (status === 403 && /suspended/i.test(said)) return make("suspended", "Account has been suspended.");
  if (status === 403 && /deleted/i.test(said)) return make("deleted", "This account has been deleted.");
  if (status === 403) return make("refused", "No reason given.");
  if (status === 404) return make("not-found", "Person not found.");
  if (status === 409) return make("stale", "A fresh profile could not be fetched.");
  if (status === 429) return make("rate-limit", "Rate limit exceeded.");
  if (status === 500) return make("service", "Failed to fetch data.");
  if (status === 503) return make("service", "Billing service unavailable.");
  return make("service", `Enrich Layer returned HTTP ${status}.`);
}

/**
 * The request for one identifier: one identifier parameter, every optional section, and MAX_AGE_SECONDS (any cached
 * age) or, for a Refresh, FRESH_MAX_AGE_SECONDS.
 */
export function personRequest(apiKey, identifier, { fresh = false } = {}) {
  const url = new URL(API_URL);
  url.searchParams.set(identifier.kind, identifier.value);
  for (const section of OPTIONAL_SECTIONS) url.searchParams.set(section, "include");
  url.searchParams.set("maxAgeSeconds", String(fresh ? FRESH_MAX_AGE_SECONDS : MAX_AGE_SECONDS));
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}

/**
 * Exponential backoff after HTTP 429: no lookup goes out until the wait is over, which doubles with each
 * consecutive 429 (1, 2, 4 ... up to 16 minutes; trial keys allow 2 lookups a minute) and resets on success.
 */
export function createBackoff({ baseMs = 60_000, maxMs = 960_000 } = {}) {
  let strikes = 0;
  let until = 0;
  return {
    waitMs: (now = Date.now()) => Math.max(0, until - now),
    limited(now = Date.now()) {
      strikes += 1;
      until = now + Math.min(maxMs, baseMs * 2 ** (strikes - 1));
      return until;
    },
    succeeded() { strikes = 0; until = 0; },
  };
}

function waitText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 90 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

/**
 * One Person API lookup through Buzz's host. Resolves to { profile, creditCost } (creditCost only when Enrich Layer
 * reported one), or throws an EnrichError. With a backoff, a lookup during the wait after a 429 throws without
 * sending anything.
 */
export async function lookupPerson(host, apiKey, identifier, { backoff, fresh = false, now = () => Date.now() } = {}) {
  if (!apiKey) throw new EnrichError("no-key", "Add your Enrich Layer API key first.");
  if (typeof host?.request !== "function") throw new EnrichError("network", "This Buzz cannot make network requests for plugins.");
  const wait = backoff?.waitMs(now()) ?? 0;
  if (wait > 0) throw new EnrichError("rate-limit", `Enrich Layer is rate limiting this key. Try again in ${waitText(wait)}.`, 429, { retryAt: now() + wait });
  let response;
  try {
    response = await within(host.request(personRequest(apiKey, identifier, { fresh })), LOOKUP_TIMEOUT_MS, () => { throw new EnrichError("timeout", "Enrich Layer did not answer in time."); });
  } catch (error) {
    if (error?.kind === "timeout") throw error;
    throw new EnrichError("network", "Could not reach Enrich Layer.");
  }
  let payload = null;
  try { payload = JSON.parse(response?.body ?? ""); } catch {}
  const status = Number(response?.status);
  const creditCost = creditCostOf(response?.headers);
  if (status >= 200 && status < 300) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status, { creditCost });
    backoff?.succeeded();
    return creditCost === undefined ? { profile: payload } : { profile: payload, creditCost };
  }
  const error = errorFor(status, payload);
  if (creditCost !== undefined) error.creditCost = creditCost;
  if (status === 429 && backoff) {
    const retryAt = backoff.limited(now());
    error.retryAt = retryAt;
    error.message = `${error.message} Try again in ${waitText(retryAt - now())}.`;
  }
  throw error;
}

/** The Company Search request for one name. */
export function companySearchRequest(apiKey, name) {
  const url = new URL(COMPANY_SEARCH_URL);
  url.searchParams.set("q", name);
  return { method: "GET", url: url.href, headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, timeoutMs: REQUEST_TIMEOUT_MS };
}

const lowerHost = (value) => (typeof value === "string" ? value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/:?#].*$/, "") : "");

/**
 * One company result as the plugin keeps it: name, logo (https only), domain { resolved, original, alternatives },
 * industry, employeeCount and location. Nothing else in the response is read.
 */
export function pickCompany(item) {
  const text = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : "");
  const domain = item?.domain && typeof item.domain === "object" ? item.domain : {};
  const resolved = lowerHost(domain.resolved);
  const original = lowerHost(domain.original);
  return {
    name: text(item?.companyName),
    logoUrl: /^https:\/\//i.test(text(item?.logoUrl)) ? text(item.logoUrl) : "",
    domain: { resolved, original, alternatives: (Array.isArray(domain.alternatives) ? domain.alternatives : []).map(lowerHost).filter(Boolean).slice(0, 20) },
    industry: text(item?.industry),
    employeeCount: Number.isFinite(item?.employeeCount) ? item.employeeCount : null,
    location: text(item?.location),
  };
}
/** A company's website domain: the resolved one, else the original. */
export const companyDomain = (company) => company?.domain?.resolved || company?.domain?.original || "";
/** Whether a company's resolved, original or alternative domains include `domain`. */
export function companyHasDomain(company, domain) {
  const d = company?.domain ?? {};
  return [d.resolved, d.original, ...(d.alternatives ?? [])].some((item) => item === domain);
}
/** "1,200 employees" for a company's size; "" when unknown. */
export function companySize(company) {
  return Number.isFinite(company?.employeeCount) ? `${company.employeeCount.toLocaleString("en-US")} employee${company.employeeCount === 1 ? "" : "s"}` : "";
}

/**
 * One Company Search through Buzz's host for a parseCompanyQuery result. Resolves to { companies, creditCost? }:
 * for a name, every company found (picked); for a website, only those with that domain, the resolved match first.
 * Throws an EnrichError as lookupPerson does.
 */
export async function searchCompanies(host, apiKey, query) {
  if (!apiKey) throw new EnrichError("no-key", "Add your Enrich Layer API key first.");
  if (typeof host?.request !== "function") throw new EnrichError("network", "This Buzz cannot make network requests for plugins.");
  let response;
  try {
    response = await within(host.request(companySearchRequest(apiKey, query.name)), LOOKUP_TIMEOUT_MS, () => { throw new EnrichError("timeout", "Enrich Layer did not answer in time."); });
  } catch (error) {
    if (error?.kind === "timeout") throw error;
    throw new EnrichError("network", "Could not reach Enrich Layer.");
  }
  let payload = null;
  try { payload = JSON.parse(response?.body ?? ""); } catch {}
  const status = Number(response?.status);
  const creditCost = creditCostOf(response?.headers);
  if (!(status >= 200 && status < 300)) {
    const error = errorFor(status, payload);
    if (status === 404) { error.kind = "not-found"; error.message = "No company found."; }
    throw error;
  }
  if (!Array.isArray(payload)) throw new EnrichError("service", "Enrich Layer returned an unreadable response.", status);
  let companies = payload.filter((item) => item && typeof item === "object").map(pickCompany).filter((company) => company.name);
  if (query.domain) {
    companies = companies.filter((company) => companyHasDomain(company, query.domain))
      .sort((a, b) => Number(b.domain.resolved === query.domain) - Number(a.domain.resolved === query.domain));
  }
  return creditCost === undefined ? { companies } : { companies, creditCost };
}

/** The company history's localStorage key: companies opened from a search, newest first (they cost nothing). */
export const COMPANY_HISTORY_STORAGE = "enrichlayer.enrich.company-history.v1";
/** Most companies the company history keeps. */
export const COMPANY_HISTORY_MAX = 200;
/** The key a company is kept under: company:<its domain>, or company:<its name> without one. */
export const companyEntryKey = (company) => `company:${companyDomain(company) || company.name.toLowerCase()}`;

/**
 * Companies opened on this computer, newest first, deduped by key: { key, at, company } (company is pickCompany's).
 * Never shared with the team. Storage errors and corrupt data never throw.
 */
export function createCompanyHistory(storage, { max = COMPANY_HISTORY_MAX } = {}) {
  const listeners = new Set();
  let cache = null;
  const valid = (entry) => entry && typeof entry === "object" && typeof entry.key === "string" && /^company:./.test(entry.key) && Number.isFinite(entry.at)
    && entry.company && typeof entry.company === "object" && typeof entry.company.name === "string" && entry.company.name;
  function read() {
    if (cache) return cache;
    let parsed;
    try { parsed = JSON.parse(storage?.getItem(COMPANY_HISTORY_STORAGE) ?? "[]"); } catch { parsed = []; }
    const seen = new Set();
    cache = (Array.isArray(parsed) ? parsed : []).filter((entry) => valid(entry) && !seen.has(entry.key) && seen.add(entry.key))
      .map((entry) => ({ key: entry.key, at: entry.at, company: pickCompany({ ...entry.company, companyName: entry.company.name }) }))
      .sort((a, b) => b.at - a.at).slice(0, max);
    return cache;
  }
  function write(entries) {
    let next = entries.slice(0, max);
    for (;;) {
      try { storage?.setItem(COMPANY_HISTORY_STORAGE, JSON.stringify(next)); break; } catch { if (!next.length) break; next = next.slice(0, -1); }
    }
    cache = next;
    for (const listener of [...listeners]) listener();
  }
  return {
    list: () => read(),
    get: (key) => read().find((entry) => entry.key === key) ?? null,
    /** Adds or refreshes one company and moves it to the top; returns the entry. */
    put(company, at = Date.now()) {
      const entry = { key: companyEntryKey(company), at, company };
      write([entry, ...read().filter((item) => item.key !== entry.key)]);
      return entry;
    },
    clear() {
      try { storage?.removeItem(COMPANY_HISTORY_STORAGE); } catch {}
      cache = [];
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

/** "Used 1 credit", from what Enrich Layer reported for a lookup. */
export function creditText(cost) {
  return `Used ${cost} credit${cost === 1 ? "" : "s"}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Response to view

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const str = (value) => (typeof value === "string" && value.trim() ? value.trim() : "");
const arr = (value) => (Array.isArray(value) ? value : []);

/** "2022-03" → "Mar 2022"; "2019" → "2019"; Enrich Layer dates are YYYY, YYYY-MM or YYYY-MM-DD. */
export function formatDate(value) {
  const match = /^(\d{4})(?:-(\d{2}))?/.exec(str(value));
  if (!match) return "";
  const month = match[2] ? MONTHS[Number(match[2]) - 1] : "";
  return month ? `${month} ${match[1]}` : match[1];
}
/** An ISO date and time as "Nov 28, 2026" (UTC, as Enrich Layer records it); "" when unreadable. */
export function formatDay(value) {
  const time = Date.parse(str(value));
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
}
export function dateRange(start, end, { open = "Present" } = {}) {
  const from = formatDate(start);
  const to = formatDate(end);
  if (!from && !to) return "";
  if (!to) return from ? `${from} – ${open}` : "";
  return from ? `${from} – ${to}` : to;
}

export function locationText(location) {
  if (!location || typeof location !== "object") return "";
  return str(location.rawLocationString) || [location.city, location.stateFullName ?? location.state, location.countryFullName ?? location.country].map(str).filter(Boolean).join(", ");
}

/** An https URL to show as a link; "" for anything else, and for a profile-path URL (/in/<handle>, never linked). */
const withUrl = (url) => (/^https:\/\//i.test(str(url)) && !/^https:\/\/[^/]+\/in\//i.test(str(url)) ? str(url) : "");
const SLUG_URLS = { twitter: (s) => `https://x.com/${s}`, facebook: (s) => `https://www.facebook.com/${s}`, github: (s) => `https://github.com/${s}` };
/** A profile URL for one network: contactInformation.socialLinks first, else built from the slug. */
function socialUrl(p, network) {
  const link = withUrl(p.contactInformation?.socialLinks?.[`${network}Url`]);
  const slug = str(p.slug?.[network]);
  return link || (slug && SLUG_URLS[network] ? SLUG_URLS[network](encodeURIComponent(slug)) : "");
}

/** What the history row and the panel header show for one profile. */
export function profileSummary(profile, identifier) {
  const p = profile ?? {};
  const name = str(p.fullName) || [p.firstName, p.lastName].map(str).filter(Boolean).join(" ") || identifier?.label || "Unknown person";
  const current = arr(p.experience).find((item) => !str(item?.endDate) && str(item?.company?.name));
  const currentCompanies = arr(p.currentCompanies).map(str).filter(Boolean);
  const company = currentCompanies[0] || str(current?.company?.name);
  const links = [["Twitter", socialUrl(p, "twitter")], ["Facebook", socialUrl(p, "facebook")], ["GitHub", socialUrl(p, "github")], ["Website", withUrl(p.websiteUrl)]]
    .filter(([, url]) => url).map(([label, url]) => ({ label, url }));
  return {
    name,
    headline: str(p.headline) || [str(p.jobTitle), company].filter(Boolean).join(" at "),
    company,
    currentCompanies,
    location: locationText(p.location),
    avatar: withUrl(p.profileImageUrl?.twitter) || withUrl(p.profileImageUrl?.github),
    links,
    updatedAt: str(p.meta?.updatedAt),
    activityAt: str(p.meta?.activityAt),
    experienceRestrictedOn: str(p.meta?.experienceRestrictedOn),
  };
}

/** Posts newest first (by publishedDate, YYYY[-MM[-DD]]), undated posts last, as Enrich Layer documents them. */
export function postsNewestFirst(posts) {
  return arr(posts).filter((post) => str(post?.title))
    .map((post, i) => ({ post, i, date: str(post.publishedDate) }))
    .sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) : a.date ? -1 : b.date ? 1 : 0) || a.i - b.i)
    .map(({ post }) => post);
}

const words = (list) => arr(list).map((word) => str(word).replace(/_/g, " ")).filter(Boolean);
const capital = (text) => (text ? text[0].toUpperCase() + text.slice(1) : "");
const count = (n, one, many = `${one}s`) => (Number.isFinite(n) ? `${n.toLocaleString("en-US")} ${n === 1 ? one : many}` : "");
const join = (...parts) => parts.flat().filter(Boolean).join(" · ");
const DOMAIN_EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;

/**
 * The panel's sections, in reading order, each { title, text?, items?, chips?, limit? } where an item is
 * { title, subtitle, meta, extra, body, url } (url is https, mailto: or tel:), chips a list of words, and limit how
 * many items show before "Show all". Empty sections, items without a title and empty fields are left out.
 */
export function profileSections(profile) {
  const p = profile ?? {};
  const sections = [];
  const add = (title, items, options = {}) => { if (items.length) sections.push({ title, items, ...options }); };
  const chips = (title, list) => { const chipList = words(list); if (chipList.length) sections.push({ title, chips: chipList }); };
  if (str(p.about)) sections.push({ title: "About", text: str(p.about) });

  const contact = p.contactInformation ?? {};
  add("Contact", [
    ...arr(contact.emails).filter((e) => str(e?.email)).map((e) => ({
      title: str(e.email),
      url: DOMAIN_EMAIL.test(str(e.email)) ? `mailto:${str(e.email)}` : "",
      subtitle: str(e.type) ? `${capital(str(e.type))} email` : "Email",
      meta: join(capital(str(e.validity)), formatDay(e.validatedAt) ? `checked ${formatDay(e.validatedAt)}` : ""),
    })),
    ...arr(contact.phoneNumbers).map(str).filter(Boolean).map((phone) => ({ title: phone, subtitle: "Phone", url: /\d/.test(phone) ? `tel:${phone.replace(/[^\d+]/g, "")}` : "" })),
    ...[["Twitter", socialUrl(p, "twitter")], ["Facebook", socialUrl(p, "facebook")], ["GitHub", socialUrl(p, "github")], ["Website", withUrl(p.websiteUrl)]]
      .filter(([, url]) => url).map(([network, url]) => ({ title: url.replace(/^https:\/\/(www\.)?/i, "").replace(/\/$/, ""), subtitle: network, url })),
  ]);

  add("Experience", arr(p.experience).filter(Boolean).map((e) => ({
    title: str(e.title) || str(e.company?.name) || "Role",
    subtitle: str(e.title) ? str(e.company?.name) : "",
    meta: join(dateRange(e.startDate, e.endDate), str(e.location)),
    extra: join(capital(words(e.employmentType).join(", ")), capital(words(e.seniority).join(", ")), capital(words(e.jobFunction).join(", ")),
      e.isDecisionMaker === true ? "Decision maker" : "", arr(e.company?.industries).map((i) => str(i?.value)).filter(Boolean).join(", ")),
    body: str(e.description),
    url: withUrl(e.company?.websiteUrl),
  })));
  add("Education", arr(p.education).filter(Boolean).map((e) => ({
    title: str(e.school?.name) || "School",
    subtitle: [str(e.degreeName), str(e.fieldOfStudy)].filter(Boolean).join(", "),
    meta: join(dateRange(e.startDate, e.endDate, { open: "" }).replace(/ – $/, ""), str(e.grade)),
    body: [str(e.activities), str(e.description)].filter(Boolean).join("\n"),
  })));

  const insight = p.careerInsight ?? {};
  const salary = insight.estimatedSalary;
  const seniority = insight.seniority ?? {};
  const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
  const years = (n) => (Number.isFinite(n) ? `${n} year${n === 1 ? "" : "s"}` : "");
  const careerItems = [
    Number.isFinite(seniority.totalExperienceYears) || Number.isFinite(seniority.currentTenureYears) || Number.isFinite(seniority.averageTenureYears) || seniority.isInfluencer === true
      ? { title: "Seniority", subtitle: join(years(seniority.totalExperienceYears) && `${years(seniority.totalExperienceYears)} in total`,
        years(seniority.currentTenureYears) && `${years(seniority.currentTenureYears)} in the current role`,
        years(seniority.averageTenureYears) && `${years(seniority.averageTenureYears)} per role on average`, seniority.isInfluencer === true ? "Influencer" : "") } : null,
    Number.isFinite(salary?.min) || Number.isFinite(salary?.max) ? { title: "Estimated salary", subtitle: [salary.min, salary.max].filter(Number.isFinite).map(money).join(" – ") } : null,
  ].filter(Boolean);
  const skills = words(insight.skills);
  if (careerItems.length || skills.length) sections.push({ title: "Skills and career", ...(careerItems.length ? { items: careerItems } : {}), ...(skills.length ? { chips: skills } : {}) });

  add("Certifications", arr(p.certifications).filter(Boolean).map((c) => ({
    title: str(c.name) || "Certification",
    subtitle: str(c.organization?.name) || str(c.displaySource),
    meta: dateRange(c.startDate, c.endDate, { open: "" }).replace(/ – $/, ""),
    extra: str(c.licenseNumber) ? `License ${str(c.licenseNumber)}` : "",
    url: withUrl(c.url),
  })));
  const a = p.accomplishments ?? {};
  add("Projects", arr(a.projects).filter(Boolean).map((x) => ({ title: str(x.title), meta: dateRange(x.startDate, x.endDate), body: str(x.description), url: withUrl(x.url) })));
  add("Honors and awards", arr(a.honorsAwards).filter(Boolean).map((x) => ({ title: str(x.title), subtitle: str(x.issuer), meta: formatDate(x.issuedDate), body: str(x.description) })));
  add("Publications", arr(a.publications).filter(Boolean).map((x) => ({ title: str(x.title), subtitle: str(x.publisher), meta: formatDate(x.publishedDate), body: str(x.description), url: withUrl(x.url) })));
  add("Patents", arr(a.patents).filter(Boolean).map((x) => ({ title: str(x.title), subtitle: str(x.issuer), meta: formatDate(x.issuedDate),
    extra: join(str(x.patentNumber) ? `Patent ${str(x.patentNumber)}` : "", str(x.applicationNumber) ? `Application ${str(x.applicationNumber)}` : ""), body: str(x.description), url: withUrl(x.url) })));
  add("Organizations", arr(a.organizations).filter(Boolean).map((x) => ({ title: str(x.name), subtitle: str(x.position), meta: dateRange(x.startDate, x.endDate), body: str(x.description) })));
  add("Courses", arr(a.courses).filter(Boolean).map((x) => ({ title: str(x.name), subtitle: str(x.number) })));
  add("Test scores", arr(a.testScores).filter(Boolean).map((x) => ({ title: str(x.name), subtitle: str(x.score), meta: formatDate(x.date), body: str(x.description) })));
  add("Volunteering", arr(p.volunteering).filter(Boolean).map((v) => ({
    title: str(v.title) || str(v.organization?.name) || "Volunteering",
    subtitle: str(v.title) ? str(v.organization?.name) : "",
    meta: join(dateRange(v.startDate, v.endDate), capital(str(v.cause).replace(/_/g, " "))),
    body: str(v.description),
  })));
  add("Languages", arr(p.languages).filter((l) => str(l?.name)).map((l) => ({ title: str(l.name), subtitle: str(l.proficiency) })));
  chips("Interests", p.interests);
  chips("Industries", arr(p.industries).map((i) => i?.value));
  add("Groups", arr(p.groups).filter((g) => str(g?.name)).map((g) => ({ title: str(g.name) })), { limit: 10 });
  add("Recommendations", arr(p.recommendations).map(str).filter(Boolean).map((text) => ({ title: "Recommendation", body: text })), { limit: 3 });

  const github = p.developerProfile?.github;
  if (github && str(github.username)) {
    add("Developer profile", [{ title: `GitHub · ${str(github.username)}`, url: `https://github.com/${encodeURIComponent(str(github.username))}`,
      subtitle: join(count(github.publicReposCount, "public repository", "public repositories"), count(github.publicGistsCount, "gist"),
        count(github.followersCount, "follower"), Number.isFinite(github.followingCount) ? `${github.followingCount.toLocaleString("en-US")} following` : "",
        count(github.contributionsCount, "contribution")),
      meta: words(github.languages).join(", ") }]);
  }

  add("Recent activity", postsNewestFirst(p.activities?.posts).map((x) => ({ title: str(x.title),
    meta: join(formatDate(x.publishedDate), count(x.likes, "like"), count(x.comments, "comment")) })), { limit: 5 });
  add("Articles", arr(p.activities?.articles).filter((x) => str(x?.title)).map((x) => ({ title: str(x.title), subtitle: str(x.author), meta: formatDate(x.publishedDate) })), { limit: 5 });

  const reach = [["twitter", "Twitter"], ["facebook", "Facebook"], ["github", "GitHub"]].map(([network, title]) => {
    const followers = p.socialPresence?.followers?.[network];
    const connections = p.socialPresence?.connections?.[network];
    const subtitle = join(count(followers, "follower"), Number.isFinite(connections) ? `${connections.toLocaleString("en-US")} connections` : "");
    return subtitle ? { title, subtitle } : null;
  }).filter(Boolean);
  const overTime = (list) => arr(list).filter((x) => str(x?.date) && (Number.isFinite(x.value) || str(x.value)))
    .map((x) => `${formatDate(x.date)}: ${Number.isFinite(x.value) ? x.value.toLocaleString("en-US") : str(x.value)}`);
  const followerHistory = overTime(p.socialPresence?.followerCountOverTime);
  add("Reach", [...reach, followerHistory.length ? { title: "Followers over time", subtitle: followerHistory.join(" · ") } : null].filter(Boolean));
  add("Earlier headlines", arr(p.headlineOverTime).filter((x) => str(x?.date) && str(String(x.value ?? ""))).map((x) => ({ title: String(x.value).trim(), meta: formatDate(x.date) })), { limit: 5 });
  add("Details", [["Middle name", str(p.middleName)], ["Nickname", str(p.nickname)], ["Suffix", str(p.suffix)], ["Gender", capital(str(p.gender))]]
    .filter(([, value]) => value).map(([title, subtitle]) => ({ title, subtitle })));

  const person = (r) => ({ title: str(r.name), subtitle: join(str(r.headline), str(r.location)) });
  add("Similar names", arr(p.similarNames).filter((r) => str(r?.name)).map(person), { limit: 5, compact: true });
  add("People also viewed", arr(p.relatedProfiles).filter((r) => str(r?.name)).map(person), { limit: 5, compact: true });
  return sections.map((section) => (section.items ? { ...section, items: section.items.filter((item) => item.title) } : section))
    .filter((section) => !section.items || section.items.length || section.chips);
}

/** Drops nulls, empty strings, empty lists and objects, and the keys in `noise`, recursively. */
function prune(value, noise) {
  if (Array.isArray(value)) { const list = value.map((item) => prune(item, noise)).filter((item) => item !== undefined); return list.length ? list : undefined; }
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      if (noise.has(key)) continue;
      const kept = prune(child, noise);
      if (kept !== undefined) out[key] = kept;
    }
    return Object.keys(out).length ? out : undefined;
  }
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return undefined;
  return value;
}
/** Image URLs, map coordinates and source ids: nothing an answer about a person uses. */
const AGENT_NOISE = new Set(["profileImageUrl", "backgroundImageUrl", "logoUrl", "avatarUrl", "imageUrl", "coordinates", "schoolId", "organizationId"]);
/** The response's per-network maps, and the networks the agent may see in them (others are left out). */
const NETWORK_MAPS = new Set(["slug", "socialLinks", "followers", "connections", "companyInfo"]);
const AGENT_NETWORKS = new Set(["twitter", "facebook", "github", "crunchbase", "total", "twitterUrl", "facebookUrl", "githubUrl", "websiteUrl"]);
/** The profile without per-network entries outside AGENT_NETWORKS, links or url fields to profile-path URLs (recursively). */
function agentSafe(value, parent) {
  if (Array.isArray(value)) return value.map((item) => agentSafe(item));
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      if (NETWORK_MAPS.has(parent) && !AGENT_NETWORKS.has(key)) continue;
      if (typeof child === "string" && /^(?:https?:\/\/)?[^/\s]+\/in\//i.test(child.trim())) continue;
      out[key] = agentSafe(child, key);
    }
    return out;
  }
  return value;
}

/**
 * What the agent gets back: the whole profile, compact (no empty fields, images or coordinates), with its posts cut
 * to the newest AGENT_MAX_POSTS (postsOmitted says how many more there are), led by who the person is.
 */
export function agentProfile(profile, identifier) {
  const s = profileSummary(profile, identifier);
  const p = agentSafe(profile ?? {});
  const posts = postsNewestFirst(p.activities?.posts);
  if (p.activities) p.activities = { ...p.activities, posts: posts.slice(0, AGENT_MAX_POSTS) };
  const out = prune({
    identifier: identifier.label,
    name: s.name,
    location: s.location,
    profile: p,
    postsOmitted: posts.length > AGENT_MAX_POSTS ? posts.length - AGENT_MAX_POSTS : undefined,
  }, AGENT_NOISE);
  return out;
}

export function timeAgo(at, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "Dec 3, 2026" for a time in ms. */
export function dayOf(at) {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ---------------------------------------------------------------------------------------------------------------
// Team lookups
//
// Shared through the community relay as kind 30315 (user status, NIP-33 addressable: the newest event per
// author and d tag replaces the older one), as other Buzz plugins use for small shared records. Buzz's relay keeps it
// community-wide (global-only, no channel), and Buzz's own status display reads only d "general", so these never
// show as a status. Two events per person:
// - one lookup event per identifier (d TEAM_LOOKUP_D + identifier key): who, when and the profile, so a
//   teammate's search for the same person opens it without an Enrich Layer request;
// - one index event (d TEAM_INDEX_D): a one-line summary of that person's recent lookups, for the Team list.
// The shared profile is everything Enrich Layer returned except contact details (emails and phone numbers) and
// recent posts (teamProfile): those stay in the Personal history of whoever looked the person up.
// Buzz's outbox refuses a plugin event over 32 KiB of JSON (OUTBOX_INPUT_MAX_BYTES, block/buzz-app
// src/features/relay/budget.ts), so a profile still too big is shared without its long lists (similar names, people
// also viewed, recommendations, groups, headline and follower history) and, if still too big, as a summary only;
// opening that one asks Enrich Layer for its cached copy.

export const TEAM_KIND = 30315;
export const TEAM_LOOKUP_D = "enrichlayer.enrich/lookup:";
export const TEAM_INDEX_D = "enrichlayer.enrich/lookups";
/** Largest event Enrich sends: under Buzz's 32 KiB outbox limit, with room for the event's other fields. */
export const TEAM_EVENT_MAX_BYTES = 30_000;
/** Longest a search waits for the team's shared copy before asking Enrich Layer. */
const TEAM_READ_TIMEOUT_MS = 8_000;
/** Left out of a shared profile only when it is over TEAM_EVENT_MAX_BYTES with them. */
const TEAM_LONG_LISTS = ["similarNames", "relatedProfiles", "recommendations", "groups", "headlineOverTime"];
const HEX64 = /^[0-9a-f]{64}$/;

const byteSize = (value) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

/**
 * The profile as shared with the team: Enrich Layer's whole response except what stays personal, the contact
 * details (contactInformation.emails and .phoneNumbers; the social links are shared) and recent posts (activities).
 */
export function teamProfile(profile) {
  const { activities: _activities, contactInformation, ...out } = profile ?? {};
  if (contactInformation && typeof contactInformation === "object") {
    const { emails: _emails, phoneNumbers: _phoneNumbers, ...rest } = contactInformation;
    if (Object.keys(rest).length) out.contactInformation = rest;
  }
  return out;
}
/** A shared profile without its long lists, for one over TEAM_EVENT_MAX_BYTES. */
function shortTeamProfile(profile) {
  const out = { ...profile };
  for (const field of TEAM_LONG_LISTS) delete out[field];
  if (out.socialPresence) out.socialPresence = { ...out.socialPresence, followerCountOverTime: [] };
  return out;
}

function summaryFields(profile, identifier) {
  const s = profileSummary(profile, identifier);
  return { name: s.name, headline: s.headline, company: s.company, avatar: s.avatar };
}

/**
 * The outbox input sharing one lookup: teamProfile, or without its long lists when that is too big, or only a summary.
 * sections says it was looked up with every optional section (ALL_SECTIONS), so teammates reuse it as it is.
 */
export function lookupEvent(entry, via = "page") {
  const base = { v: 1, key: entry.key, kind: entry.kind, value: entry.value, label: entry.label, at: entry.at, via,
    ...(entry.sections === ALL_SECTIONS ? { sections: ALL_SECTIONS } : {}) };
  const tags = [["d", TEAM_LOOKUP_D + entry.key]];
  const shared = teamProfile(entry.profile);
  for (const profile of [shared, shortTeamProfile(shared)]) {
    const input = { kind: TEAM_KIND, tags, content: JSON.stringify({ ...base, profile }) };
    if (byteSize(input) <= TEAM_EVENT_MAX_BYTES) return input;
  }
  return { kind: TEAM_KIND, tags, content: JSON.stringify({ ...base, summary: summaryFields(entry.profile, entry) }) };
}

/** The outbox input listing this person's own lookups, newest first, as many as fit. */
export function indexEvent(entries) {
  let items = entries.map((entry) => ({ key: entry.key, kind: entry.kind, value: entry.value, label: entry.label, at: entry.at, ...summaryFields(entry.profile, entry) }));
  const make = () => ({ kind: TEAM_KIND, tags: [["d", TEAM_INDEX_D]], content: JSON.stringify({ v: 1, lookups: items }) });
  let input = make();
  while (items.length && byteSize(input) > TEAM_EVENT_MAX_BYTES) {
    items = items.slice(0, Math.max(0, Math.floor(items.length * 0.9)));
    input = make();
  }
  return input;
}

const dTag = (event) => (Array.isArray(event?.tags) ? event.tags.find((tag) => Array.isArray(tag) && tag[0] === "d")?.[1] : undefined);
const validItem = (item) => item && typeof item === "object" && typeof item.key === "string" && /^(profile|email):./.test(item.key)
  && (item.kind === "profile" || item.kind === "email") && typeof item.value === "string" && typeof item.label === "string" && Number.isFinite(item.at);

/** One shared lookup from a relay event, or null: { key, kind, value, label, at, via, profile | null, summary, pubkey }. */
export function parseLookupEvent(event) {
  if (event?.kind !== TEAM_KIND || !HEX64.test(event.pubkey ?? "")) return null;
  let body;
  try { body = JSON.parse(event.content); } catch { return null; }
  if (!validItem(body) || dTag(event) !== TEAM_LOOKUP_D + body.key) return null;
  const profile = body.profile && typeof body.profile === "object" && !Array.isArray(body.profile) ? body.profile : null;
  return { key: body.key, kind: body.kind, value: body.value, label: body.label, at: body.at, via: body.via === "agent" ? "agent" : "page",
    ...(body.sections === ALL_SECTIONS ? { sections: ALL_SECTIONS } : {}), profile, summary: profile ? summaryFields(profile, body) : { ...summaryFields(null, body), ...(body.summary && typeof body.summary === "object" ? body.summary : {}) },
    pubkey: event.pubkey };
}

/**
 * The Team list from everyone's index events: one row per identifier, newest lookup first, each with its
 * `lookers` ({ pubkey, at }, newest first). Only each author's newest index counts.
 */
export function teamRows(events) {
  const newest = new Map();
  for (const event of events ?? []) {
    if (event?.kind !== TEAM_KIND || dTag(event) !== TEAM_INDEX_D || !HEX64.test(event.pubkey ?? "") || !Number.isFinite(event.created_at)) continue;
    if ((newest.get(event.pubkey)?.created_at ?? -1) < event.created_at) newest.set(event.pubkey, event);
  }
  const rows = new Map();
  for (const event of newest.values()) {
    let body;
    try { body = JSON.parse(event.content); } catch { continue; }
    for (const item of Array.isArray(body?.lookups) ? body.lookups : []) {
      if (!validItem(item)) continue;
      const row = rows.get(item.key);
      const looker = { pubkey: event.pubkey, at: item.at };
      if (!row) { rows.set(item.key, { ...pick(item), lookers: [looker] }); continue; }
      if (row.lookers.some((l) => l.pubkey === event.pubkey)) continue;
      row.lookers.push(looker);
      if (item.at > row.at) Object.assign(row, pick(item));
    }
  }
  return [...rows.values()].map((row) => ({ ...row, lookers: row.lookers.sort((a, b) => b.at - a.at) })).sort((a, b) => b.at - a.at);
}
function pick(item) {
  const text = (value) => (typeof value === "string" ? value.slice(0, 300) : "");
  return { key: item.key, kind: item.kind, value: item.value, label: item.label, at: item.at,
    name: text(item.name) || item.label, headline: text(item.headline), company: text(item.company), avatar: /^https:\/\//.test(text(item.avatar)) ? text(item.avatar) : "" };
}

/** Buzz names and pictures from kind 0 events, display_name first as Buzz shows them: Map pubkey -> { name, picture }. */
export function peopleFrom(events) {
  const latest = new Map();
  for (const event of events ?? []) {
    if (event?.kind !== 0 || !HEX64.test(event.pubkey ?? "")) continue;
    if ((latest.get(event.pubkey)?.created_at ?? -1) >= (event.created_at ?? 0)) continue;
    latest.set(event.pubkey, event);
  }
  const people = new Map();
  for (const [pubkey, event] of latest) {
    let body;
    try { body = JSON.parse(event.content); } catch { continue; }
    const name = [body?.display_name, body?.name].find((value) => typeof value === "string" && value.trim())?.trim().slice(0, 80);
    const picture = typeof body?.picture === "string" && /^https:\/\//.test(body.picture) ? body.picture : "";
    people.set(pubkey, { name: name ?? "", picture });
  }
  return people;
}

// ---------------------------------------------------------------------------------------------------------------
// Styles: Buzz's tokens (block/buzz-app src/shared/design-system/styles/tokens.css), Buzz's light values as fallbacks.

const R = ":root:root:root:root";
/** Work Sans 600, latin subset (SIL Open Font License 1.1; see fonts/OFL.txt). */
const WORK_SANS_600 = "data:font/woff2;base64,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";
export const ENRICH_CSS = `
${R} [data-el-enrich] { box-sizing: border-box; min-width: 0; color: var(--text-standard, #0f0f0f); font-size: var(--text-body-sm, .875rem); line-height: var(--text-body-sm--line-height, 1.4286); }
${R} [data-el-enrich] * { box-sizing: border-box; }
${R} .el-enrich-split { position: relative; display: grid; grid-template-columns: minmax(0,1fr) auto; height: 100%; min-height: 0; min-width: 0; container: el-enrich-split / inline-size; }
${R} .el-enrich-split > [data-el-enrich] { min-height: 0; overflow: auto; }
${R} .el-enrich-panel { position: relative; display: grid; grid-auto-rows: minmax(0,1fr); width: max(18.75rem, var(--secondary-panel-width, 27.5rem)); min-width: 0; min-height: 0; border-inline-start: 1px solid var(--border-standard, #e8e8e8); }
@container el-enrich-split (max-width: 48rem) {
  ${R} .el-enrich-panel { position: absolute; inset: 0; width: auto; z-index: 2; border: 0; background: var(--surface-panel, #fff); }
}
/* Page: full width (header, one toolbar row, a quiet caption, the list). */
${R} [data-el-enrich] .el-enrich-page { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-4, 1rem); width: 100%; padding: clamp(var(--space-4, 1rem), 3%, var(--space-6, 1.5rem)); }
${R} [data-el-enrich] .el-enrich-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3, .75rem) var(--space-4, 1rem); min-width: 0; }
${R} [data-el-enrich] h1 { margin: 0; font-size: var(--text-heading-sm, 1.25rem); line-height: 1.3; font-weight: var(--type-weight-semibold, 500); letter-spacing: -.01em; }
${R} [data-el-enrich] h2 { margin: 0 0 var(--space-2, .5rem); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); font-weight: var(--type-weight-semibold, 500); color: var(--text-subtle, #525252); }
/* Toolbar row: the search field stretches, then Look up and the Settings menu. */
${R} [data-el-enrich] .el-enrich-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2, .5rem); min-width: 0; }
${R} [data-el-enrich] .el-enrich-toolbar > form { display: flex; align-items: center; gap: var(--space-2, .5rem); flex: 1 1 18rem; min-width: 0; margin: 0; }
/* Search field: Buzz's search-field.css pill, the icon inside, Enter looks up, × clears; its one focus ring is the pill's border. */
${R} [data-el-enrich] .el-enrich-search { display: flex; align-items: center; gap: var(--space-2, .5rem); flex: 1; min-width: 0; min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-1, .25rem) 0 var(--space-control-inset, 1rem); border: 1px solid var(--border-prominent, #c9c9c9); border-radius: var(--radius-pill, 9999px); background: var(--surface-panel, #fff); color: var(--text-metadata, var(--text-subtle, #525252)); cursor: text; transition: border-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-search:focus-within { border-color: var(--border-focus, #000); }
${R} [data-el-enrich] .el-enrich-search > svg { flex: none; width: 1rem; height: 1rem; }
${R} [data-el-enrich] .el-enrich-search input, ${R} [data-el-enrich] .el-enrich-search input:focus-visible { flex: 1; width: 0; min-width: 0; height: calc(var(--size-control-sm, 2rem) - 2px); margin: 0; padding: 0; border: 0; border-radius: 0; outline: none !important; box-shadow: none !important; background: transparent; color: var(--text-standard, #0f0f0f); font: inherit; appearance: none; }
${R} [data-el-enrich] .el-enrich-search input::-webkit-search-cancel-button { display: none; }
${R} [data-el-enrich] .el-enrich-search button.el-enrich-clear { display: grid; flex: none; place-items: center; width: 1.5rem; height: 1.5rem; margin: 0 var(--space-half, .125rem) 0 0; padding: 0; border: 0; border-radius: var(--radius-pill, 9999px); background: transparent; color: var(--text-subtle, #525252); cursor: pointer; }
${R} [data-el-enrich] .el-enrich-search button.el-enrich-clear:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); }
${R} [data-el-enrich] .el-enrich-search button.el-enrich-clear svg { width: .875rem; height: .875rem; }
${R} [data-el-enrich] .el-enrich-toolbar button svg { width: 1rem; height: 1rem; }
/* The caption under the toolbar: History · N, then a quiet status (what the field will look up, or failures). */
${R} [data-el-enrich] .el-enrich-caption { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1, .25rem) var(--space-3, .75rem); min-height: var(--text-caption--line-height, 1rem); margin: 0 0 var(--space-2, .5rem); }
${R} [data-el-enrich] .el-enrich-caption h2 { margin: 0; }
${R} [data-el-enrich] .el-enrich-hint { margin: 0; min-width: 0; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); overflow-wrap: anywhere; }
${R} [data-el-enrich] .el-enrich-hint[data-invalid] { color: var(--text-danger, #b42318); }
/* Buttons: Buzz's .buzz-button capsule; prominent for the primary action. */
${R} [data-el-enrich] button.el-enrich-button { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-1h, .375rem); min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-4, 1rem); border: 0; border-radius: var(--radius-capsule, 2.125rem); background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); font: inherit; font-weight: var(--type-weight-semibold, 500); cursor: pointer; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] button.el-enrich-button:hover:not(:disabled) { background: var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-enrich] button.el-enrich-button[data-variant=prominent] { background: var(--affordance-prominent, #0f0f0f); color: var(--text-on-prominent, #fff); }
${R} [data-el-enrich] button.el-enrich-button[data-variant=prominent]:hover:not(:disabled) { opacity: .88; }
${R} [data-el-enrich] button.el-enrich-button[data-variant=ghost] { background: transparent; color: var(--text-subtle, #525252); }
${R} [data-el-enrich] button.el-enrich-button[data-variant=danger] { color: var(--text-danger, #b42318); }
${R} [data-el-enrich] button:disabled { opacity: .5; cursor: default; }
/* One focus ring: buttons, links and the menu button get the outline; text fields show focus with their own border. */
${R} [data-el-enrich] :is(button, a, summary, [role=button]):focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
/* Cards and notices: Buzz's link preview card (LinkPreviews.module.css .setup). */
${R} [data-el-enrich] .el-enrich-card { display: grid; gap: var(--space-3, .75rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); background: var(--surface-inset, #fafafa); }
${R} [data-el-enrich] .el-enrich-card p { margin: 0; }
${R} [data-el-enrich] .el-enrich-card-title { margin: 0; font-size: var(--text-body-sm, .875rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-note { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] [data-terms] a { color: inherit; text-decoration: underline; text-decoration-color: var(--border-prominent, #c9c9c9); }
${R} [data-el-enrich] .el-enrich-row-actions { display: flex; flex-wrap: wrap; gap: var(--space-2, .5rem); align-items: center; }
${R} [data-el-enrich] .el-enrich-key { flex: 1 1 14rem; min-width: 0; min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-3, .75rem); border: 1px solid var(--border-prominent, #c9c9c9); border-radius: var(--radius-pill, 9999px); background: var(--surface-panel, #fff); color: var(--text-standard, #0f0f0f); font: inherit; outline: none; }
${R} [data-el-enrich] .el-enrich-key:focus { border-color: var(--border-focus, #000); outline: none; }
/* Settings menu: Buzz's menu button (a subtle .buzz-button with a chevron) and .buzz-menu-popup. */
${R} [data-el-enrich] .el-enrich-menu { position: relative; flex: none; }
${R} [data-el-enrich] .el-enrich-menu > summary { display: inline-flex; align-items: center; gap: var(--space-1h, .375rem); min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-2h, .625rem) 0 var(--space-3, .75rem); border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-standard, #0f0f0f); font-weight: var(--type-weight-semibold, 500); list-style: none; cursor: pointer; user-select: none; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-menu > summary::-webkit-details-marker { display: none; }
${R} [data-el-enrich] :is(.el-enrich-menu > summary:hover, .el-enrich-menu[open] > summary) { background: var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-enrich] .el-enrich-menu-chevron { flex: none; width: .75rem; height: .75rem; color: var(--text-subtle, #525252); transition: transform var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-menu[open] .el-enrich-menu-chevron { transform: rotate(180deg); }
${R} [data-el-enrich] .el-enrich-menu-popup { position: absolute; z-index: 20; top: calc(100% + var(--space-1, .25rem)); right: 0; display: grid; width: 20rem; max-width: calc(100vw - var(--space-8, 2rem)); padding: var(--space-1, .25rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); background: var(--surface-panel, #fff); box-shadow: var(--shadow-popover, 0 8px 24px rgba(0,0,0,.12)); animation: el-enrich-fade var(--duration-enter, 200ms) var(--ease-out, ease-out); }
${R} [data-el-enrich] .el-enrich-menu-label { padding: var(--space-2, .5rem) var(--space-3, .75rem) var(--space-1, .25rem); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-menu-note { margin: 0; padding: var(--space-1, .25rem) var(--space-3, .75rem) var(--space-2, .5rem); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); line-height: var(--text-caption--line-height, 1.3333); }
${R} [data-el-enrich] .el-enrich-menu-popup form { display: flex; gap: var(--space-2, .5rem); padding: var(--space-1, .25rem) var(--space-2, .5rem) var(--space-2, .5rem); }
${R} [data-el-enrich] .el-enrich-menu-popup .el-enrich-key { flex: 1 1 auto; }
${R} [data-el-enrich] button.el-enrich-menu-item { display: flex; align-items: center; width: 100%; min-height: var(--size-row, 2rem); margin: 0; padding: var(--space-1h, .375rem) var(--space-3, .75rem); border: 0; border-radius: var(--radius-row, 1rem); background: transparent; color: var(--text-standard, #0f0f0f); font: inherit; text-align: start; cursor: pointer; }
${R} [data-el-enrich] button.el-enrich-menu-item:hover:not(:disabled) { background: var(--affordance-subtle-hover, #f1f1f2); }
${R} [data-el-enrich] button.el-enrich-menu-item[data-variant=danger] { color: var(--text-danger, #b42318); }
${R} [data-el-enrich] .el-enrich-menu-separator { height: 1px; margin: var(--space-1, .25rem) 0; background: var(--border-standard, #e8e8e8); }
/* History: full-width one-line rows with columns, in one rounded list (Buzz's row height
   2.75rem and 24px avatar); each cell is cut with an ellipsis. Narrow lists keep name, title and time. */
${R} [data-el-enrich] .el-enrich-table { border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); overflow: clip; container: el-enrich-list / inline-size; }
${R} [data-el-enrich] .el-enrich-list { margin: 0; padding: 0; list-style: none; }
${R} [data-el-enrich] .el-enrich-empty { margin: 0; padding: var(--space-4, 1rem); border: 1px dashed var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); color: var(--text-subtle, #525252); text-align: center; }
${R} [data-el-enrich] .el-enrich-list > li + li { border-top: 1px solid var(--border-standard, #e8e8e8); }
${R} [data-el-enrich] :is(.el-enrich-list-head, .el-enrich-item) { display: grid; grid-template-columns: 1.5rem minmax(0, 1.2fr) minmax(0, 2fr) 5.5rem; align-items: center; gap: var(--space-3, .75rem); width: 100%; padding: var(--space-2, .5rem) var(--space-4, 1rem); }
${R} [data-el-enrich] .el-enrich-list-head { min-height: 2rem; border-bottom: 1px solid var(--border-standard, #e8e8e8); background: var(--surface-inset, #fafafa); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-item { min-height: 2.75rem; margin: 0; border: 0; border-radius: 0; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-item:hover { background: var(--affordance-row-hover, var(--affordance-subtle, #f5f5f6)); }
${R} [data-el-enrich] .el-enrich-item[aria-current=true] { background: var(--affordance-subtle, #f5f5f6); }
${R} [data-el-enrich] .el-enrich-item:focus-visible { outline-offset: -2px; }
/* A failed row's Retry sits over the empty time column, beside (not inside) the row's button. */
${R} [data-el-enrich] .el-enrich-list > li[data-failed] { position: relative; }
${R} [data-el-enrich] .el-enrich-list button.el-enrich-retry { position: absolute; inset-inline-end: var(--space-3, .75rem); top: 50%; transform: translateY(-50%); min-height: var(--size-control-xs, 1.75rem); padding: 0 var(--space-3, .75rem); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] :is(.el-enrich-list-head, .el-enrich-item) > :not(.el-enrich-avatar) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${R} [data-el-enrich] :is(.el-enrich-list-head, .el-enrich-item) > .el-enrich-col-wide { display: none; }
${R} [data-el-enrich] .el-enrich-name { font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-item > :is(.el-enrich-headline, .el-enrich-company, .el-enrich-id) { color: var(--text-subtle, #525252); }
${R} [data-el-enrich] .el-enrich-meta { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] .el-enrich-time { color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
@container el-enrich-list (min-width: 48rem) {
  ${R} [data-el-enrich] :is(.el-enrich-list-head, .el-enrich-item) { grid-template-columns: 1.5rem minmax(0, 1.1fr) minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1.2fr) 6.5rem; }
  ${R} [data-el-enrich] :is(.el-enrich-list-head, .el-enrich-item) > .el-enrich-col-wide { display: block; }
}
${R} [data-el-enrich] .el-enrich-item[data-state=error] .el-enrich-headline { color: var(--text-danger, #b42318); }
/* Team list: "Looked up by" stays visible when narrow, in place of the identifier. */
${R} [data-el-enrich] .el-enrich-table[data-view=team] :is(.el-enrich-list-head, .el-enrich-item) { grid-template-columns: 1.5rem minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 1.1fr) 5.5rem; }
@container el-enrich-list (min-width: 48rem) {
  ${R} [data-el-enrich] .el-enrich-table[data-view=team] :is(.el-enrich-list-head, .el-enrich-item) { grid-template-columns: 1.5rem minmax(0, 1.1fr) minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1.2fr) 6.5rem; }
}
${R} [data-el-enrich] .el-enrich-item > .el-enrich-by { display: flex; align-items: center; gap: var(--space-1h, .375rem); color: var(--text-subtle, #525252); }
${R} [data-el-enrich] .el-enrich-by > span:not(.el-enrich-avatar) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
${R} [data-el-enrich] .el-enrich-by .el-enrich-avatar[data-size=xs] { width: 1.25rem; height: 1.25rem; font-size: calc(var(--text-caption, .75rem) * .7); }
${R} [data-el-enrich] .el-enrich-more { flex: none; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
/* Personal | Team: Buzz's segmented tabs (components.css .buzz-tabs[data-variant=segmented], size sm). */
${R} [data-el-enrich] .el-enrich-segmented { display: inline-flex; flex: none; gap: var(--space-1, .25rem); padding: var(--space-1, .25rem); border-radius: var(--radius-pill, 9999px); background: var(--surface-inset, #fafafa); }
${R} [data-el-enrich] .el-enrich-segmented > button { min-height: calc(var(--size-control-sm, 2rem) - 2 * var(--space-1, .25rem)); padding: 0 var(--space-3, .75rem); border: 0; border-radius: var(--radius-pill, 9999px); background: transparent; color: var(--text-subtle, #525252); font: inherit; font-weight: var(--type-weight-semibold, 500); cursor: pointer; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-segmented > button:hover:not([aria-pressed=true]) { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); }
${R} [data-el-enrich] .el-enrich-segmented > button[aria-pressed=true] { background: var(--surface-control-selected, #fff); color: var(--text-control-selected, var(--text-standard, #0f0f0f)); box-shadow: var(--shadow-xs, 0 1px 2px rgba(0,0,0,.06)); }
/* Avatar: Buzz's round avatar; initials while the picture loads or when it cannot. */
${R} [data-el-enrich] .el-enrich-avatar { position: relative; display: grid; place-items: center; flex: none; width: 2.25rem; height: 2.25rem; overflow: hidden; border-radius: 9999px; background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-avatar[data-size=sm] { width: 1.5rem; height: 1.5rem; font-size: calc(var(--text-caption, .75rem) * .8); }
${R} [data-el-enrich] .el-enrich-avatar[data-size=lg] { width: 3.5rem; height: 3.5rem; font-size: var(--text-body-sm, .875rem); }
${R} [data-el-enrich] .el-enrich-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity var(--duration-enter, 200ms) var(--ease-out, ease-out); }
${R} [data-el-enrich] .el-enrich-avatar img[data-loaded] { opacity: 1; }
/* Detail */
${R} [data-el-enrich].el-enrich-detail { height: 100%; overflow: auto; padding: var(--space-panel-inset, 1rem); }
${R} [data-el-enrich] .el-enrich-detail-head { display: flex; gap: var(--space-3, .75rem); align-items: center; margin-bottom: var(--space-4, 1rem); }
${R} [data-el-enrich] .el-enrich-detail-head h1 { font-size: var(--text-body-lg, 1rem); }
${R} [data-el-enrich] .el-enrich-private { display: inline-grid; place-items: center; vertical-align: -.125em; margin-inline-end: var(--space-1, .25rem); color: var(--text-subtle, #525252); }
/* All: a Person or Company marker before the row's name (data-kind-marker), like the chips' pill. */
${R} [data-el-enrich] .el-enrich-name[data-kind-marker]::before { content: attr(data-kind-marker); display: inline-block; margin-inline-end: var(--space-1h, .375rem); padding: 0 var(--space-1h, .375rem); border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-normal, 400); }
${R} [data-el-enrich] .el-enrich-private svg { width: .875rem; height: .875rem; }
/* Private switch: Buzz's switch (components.css .buzz-switch, .buzz-switch-control, .buzz-switch-thumb), label then track,
   the whole control one button as tall as Look up. On takes the Enrich Layer theme's accent when it is applied. */
${R} [data-el-enrich] button.el-enrich-switch { display: inline-flex; flex: none; align-items: center; gap: var(--space-2, .5rem); min-height: var(--size-control-sm, 2rem); padding: 0 var(--space-1, .25rem); border: 0; border-radius: var(--radius-pill, 9999px); background: transparent; color: var(--text-standard, #0f0f0f); font: inherit; font-size: var(--text-body-sm, .875rem); white-space: nowrap; cursor: pointer; }
${R} [data-el-enrich] .el-enrich-switch-track { display: inline-flex; flex: none; align-items: center; box-sizing: border-box; width: 2.25rem; height: 1.25rem; padding: .125rem; border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle-hover, #f1f1f2); transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), border-color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich] .el-enrich-switch-thumb { display: block; width: .875rem; height: .875rem; border-radius: var(--radius-pill, 9999px); background: var(--text-on-prominent, #fff); box-shadow: var(--shadow-xs, 0 1px 2px rgba(0,0,0,.06)); transition: transform var(--duration-settle, 220ms) var(--easing-settle, ease); }
${R} [data-el-enrich] .el-enrich-switch[aria-checked=true] .el-enrich-switch-track { border-color: var(--affordance-prominent, #0f0f0f); background: var(--affordance-prominent, #0f0f0f); }
${R} [data-el-enrich] .el-enrich-switch[aria-checked=true] .el-enrich-switch-thumb { transform: translateX(1rem); }
${R} [data-el-enrich] button.el-enrich-switch:focus-visible { outline: none; }
${R} [data-el-enrich] button.el-enrich-switch:focus-visible .el-enrich-switch-track { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
${R} [data-el-enrich] .el-enrich-detail-head > button { flex: none; margin-inline-start: auto; align-self: flex-start; }
${R} [data-el-enrich] .el-enrich-detail-head p { margin: var(--space-half, .125rem) 0 0; color: var(--text-subtle, #525252); }
${R} [data-el-enrich] .el-enrich-links { display: flex; flex-wrap: wrap; gap: var(--space-2, .5rem) var(--space-3, .75rem); margin: 0 0 var(--space-4, 1rem); font-size: var(--text-caption, .75rem); color: var(--text-subtle, #525252); }
${R} [data-el-enrich] a { color: var(--text-link, var(--text-standard, #0f0f0f)); text-decoration: underline; text-decoration-color: var(--border-prominent, #c9c9c9); text-underline-offset: 2px; }
${R} [data-el-enrich] .el-enrich-section { padding: var(--space-3, .75rem) 0; border-top: 1px solid var(--border-standard, #e8e8e8); }
${R} [data-el-enrich] .el-enrich-section p { margin: 0; white-space: pre-line; }
${R} [data-el-enrich] .el-enrich-entry { display: grid; gap: var(--space-half, .125rem); padding: var(--space-1h, .375rem) 0; }
${R} [data-el-enrich] .el-enrich-entry-title { font-weight: var(--type-weight-semibold, 500); }
${R} [data-el-enrich] .el-enrich-entry-title a { color: inherit; text-decoration: none; }
${R} [data-el-enrich] .el-enrich-entry-title a:hover { text-decoration: underline; text-decoration-color: var(--border-prominent, #c9c9c9); }
${R} [data-el-enrich] .el-enrich-entry-body { color: var(--text-subtle, #525252); white-space: pre-line; }
/* Similar names and people also viewed: one line each, name then a quiet headline. */
${R} [data-el-enrich] .el-enrich-section[data-compact] .el-enrich-entry { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--space-2, .5rem); padding: var(--space-1, .25rem) 0; }
${R} [data-el-enrich] .el-enrich-section[data-compact] .el-enrich-entry-subtitle { min-width: 0; color: var(--text-subtle, #525252); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] .el-enrich-section .el-enrich-chips:not(:first-child) { margin-top: var(--space-2, .5rem); }
/* Show all: a quiet text button under a long list (Buzz's ghost button). */
${R} [data-el-enrich] button.el-enrich-show-all { min-height: var(--size-control-xs, 1.75rem); margin-top: var(--space-1, .25rem); padding: 0 var(--space-2, .5rem); margin-inline-start: calc(-1 * var(--space-2, .5rem)); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] button.el-enrich-show-all:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); }
${R} [data-el-enrich] .el-enrich-section > .el-enrich-note { margin: var(--space-1, .25rem) 0 0; }
${R} [data-el-enrich] .el-enrich-footer { margin: 0; padding-top: var(--space-3, .75rem); border-top: 1px solid var(--border-standard, #e8e8e8); }
${R} [data-el-enrich] .el-enrich-chips { display: flex; flex-wrap: wrap; gap: var(--space-1h, .375rem); margin: 0; padding: 0; list-style: none; }
${R} [data-el-enrich] .el-enrich-chips li { padding: var(--space-half, .125rem) var(--space-2, .5rem); border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); font-size: var(--text-caption, .75rem); }
${R} [data-el-enrich] .el-enrich-state { display: grid; gap: var(--space-1, .25rem); padding: var(--space-3, .75rem) var(--space-4, 1rem); margin-bottom: var(--space-4, 1rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-container, 1rem); background: var(--surface-inset, #fafafa); }
${R} [data-el-enrich] .el-enrich-state[role=alert] strong { color: var(--text-danger, #b42318); }
${R} [data-el-enrich] .el-enrich-state p { margin: 0; color: var(--text-subtle, #525252); }
/* Loading: placeholders of the final size, a slow shimmer. */
${R} [data-el-enrich] .el-enrich-skeleton { display: block; height: .75rem; border-radius: var(--radius-pill, 9999px); background: var(--affordance-subtle, #f5f5f6); animation: el-enrich-pulse 1.4s var(--ease-in-out, ease-in-out) infinite; }
@keyframes el-enrich-pulse { 50% { opacity: .5; } }
${R} [data-el-enrich] .el-enrich-fade { animation: el-enrich-fade var(--duration-enter, 200ms) var(--ease-out, ease-out); }
@keyframes el-enrich-fade { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  ${R} [data-el-enrich] *, ${R} [data-el-enrich].el-enrich-fade { animation: none !important; transition: none !important; }
}
/* Enrich buttons under a message: Buzz's add reaction button (MessageReactions.tsx: REACTION_PILL_BASE_CLASSES, h-7
   w-10, a 1rem glyph, a rounded border on a muted fill), the Enrich glyph alone; someone already looked up gets a
   small Open enrichment pill. Looking up dims the glyph slowly; a failure takes the danger tone. */
${R} [data-el-enrich-message] { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1, .25rem); min-width: 0; max-width: 100%; margin: var(--space-1h, .375rem) 0 0; user-select: none; animation: el-enrich-fade var(--duration-enter, 200ms) var(--ease-out, ease-out); }
${R} [data-el-enrich-message] button { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: var(--space-1, .25rem); box-sizing: border-box; min-width: 2.5rem; height: calc(var(--size-control-sm, 2rem) - var(--space-1, .25rem)); margin: 0; padding: 0 var(--space-2, .5rem); border: 1px solid var(--border-standard, #e8e8e8); border-radius: var(--radius-pill, 9999px); background: var(--reaction-surface, var(--affordance-reaction, var(--affordance-subtle, #f5f5f6))); color: var(--text-subtle, #525252); font: inherit; font-size: var(--text-caption, .75rem); font-weight: var(--type-weight-semibold, 500); line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color var(--duration-state, 150ms) var(--easing-state, ease), color var(--duration-state, 150ms) var(--easing-state, ease); }
${R} [data-el-enrich-message] button:not([data-state=done]) { width: 2.5rem; padding: 0; }
${R} [data-el-enrich-message] button:hover { background: var(--affordance-subtle-hover, #f1f1f2); color: var(--text-standard, #0f0f0f); }
${R} [data-el-enrich-message] button:focus-visible { outline: 2px solid var(--border-focus, #000); outline-offset: 2px; }
${R} [data-el-enrich-message] button[aria-busy=true] { cursor: progress; }
${R} [data-el-enrich-message] button[aria-busy=true] > svg { animation: el-enrich-pulse 1.4s var(--ease-in-out, ease-in-out) infinite; }
${R} [data-el-enrich-message] button[data-state=failed] { color: var(--text-danger, #b42318); }
${R} [data-el-enrich-message] button > svg { flex: none; width: 1rem; height: 1rem; }
${R} [data-el-enrich-message] button[data-state=done] > svg { width: .875rem; height: .875rem; }
@media (prefers-reduced-motion: reduce) {
  ${R} [data-el-enrich-message], ${R} [data-el-enrich-message] button, ${R} [data-el-enrich-message] button > svg { animation: none; transition: none; }
}
/* Enrich Layer's own type, scoped to the plugin: Work Sans 600 (the Enrich Layer site's heading face) for headings
   and the person's name, and small uppercase labels for section titles. Body text stays in Buzz's font. The face is
   registered under its own family name so it never changes anything outside the plugin. */
@font-face { font-family: "Enrich Layer Work Sans"; font-style: normal; font-weight: 600; font-display: swap; src: url(${WORK_SANS_600}) format("woff2"); }
${R} [data-el-enrich] { --el-enrich-heading-font: "Enrich Layer Work Sans", var(--font-sans, ui-sans-serif, system-ui, sans-serif); --el-enrich-label-font: var(--el-enrich-heading-font); }
${R} [data-el-enrich] :is(.el-enrich-caption h2, .el-enrich-detail-head h1, .el-enrich-card-title) { font-family: var(--el-enrich-heading-font); font-weight: 600; letter-spacing: -.01em; }
${R} [data-el-enrich] .el-enrich-section > h2 { font-family: var(--el-enrich-label-font); font-weight: 600; font-size: .6875rem; text-transform: uppercase; letter-spacing: .08em; color: var(--text-subtle, #525252); }
/* Page header: the Enrich Layer logotype at about the height of Buzz's page title; the wordmark follows the theme. */
${R} [data-el-enrich] h1.el-enrich-brand { display: flex; align-items: center; margin: 0; line-height: 1; }
${R} [data-el-enrich] h1.el-enrich-brand svg { display: block; height: 1.625rem; width: auto; }
${R} [data-el-enrich] .el-enrich-wordmark { fill: #597358; }
${R}.dark [data-el-enrich] .el-enrich-wordmark { fill: #fff; }
/* Settings switches: a checkbox with its label and a note, in the menu's padding. */
${R} [data-el-enrich] label.el-enrich-menu-switch { display: grid; grid-template-columns: auto minmax(0,1fr); gap: var(--space-2, .5rem); align-items: start; padding: var(--space-1, .25rem) var(--space-3, .75rem); cursor: pointer; }
${R} [data-el-enrich] label.el-enrich-menu-switch input { margin: .15rem 0 0; accent-color: var(--text-standard, #0f0f0f); }
${R} [data-el-enrich] label.el-enrich-menu-switch .el-enrich-menu-note { display: block; padding: 0; }
${R} [data-el-enrich] .el-enrich-menu-switch-label { display: block; font-weight: var(--type-weight-semibold, 500); }
`;

const LOCK_PATHS = [["rect", { x: 3.5, y: 7, width: 9, height: 6.5, rx: 1.5 }], ["path", { d: "M5.5 7V5a2.5 2.5 0 0 1 5 0v2" }]];

function initials(name) {
  return name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]?.toUpperCase() ?? "").join("") || "?";
}

// ---------------------------------------------------------------------------------------------------------------
// Plugin

export function apply(ctx) {
  const doc = globalThis.document;
  if (doc?.head) {
    const sheet = doc.createElement("style");
    sheet.textContent = ENRICH_CSS;
    doc.head.appendChild(sheet);
    ctx.effect?.(() => () => sheet.remove());
  }
  const React = ctx.react;
  const h = React.createElement;
  const { useState, useSyncExternalStore, useRef, useEffect } = React;
  const storage = globalThis.localStorage;
  const history = createHistory(storage, { events: globalThis.window });
  const companyHistory = createCompanyHistory(storage);
  ctx.effect?.(() => () => history.dispose());
  // Lookups in flight or failed this session, by identifier key: { identifier, state: "loading" | "error", error,
  // refresh?, upgrade? }; upgrade marks the background ask for every section of a profile already shown.
  const pending = new Map();
  const pendingListeners = new Set();
  let pendingVersion = 0;
  const notifyPending = () => { pendingVersion += 1; for (const listener of [...pendingListeners]) listener(); };
  const keyListeners = new Set();
  let keyVersion = 0;
  const notifyKey = () => { keyVersion += 1; for (const listener of [...keyListeners]) listener(); };
  const settingsListeners = new Set();
  let settingsVersion = 0;
  const notifySettings = () => { settingsVersion += 1; for (const listener of [...settingsListeners]) listener(); };
  function saveSetting(key, value) {
    try { storage?.setItem(key, value); } catch {}
    notifySettings();
  }
  // Stops the agent's confirmation notices when Buzz turns the plugin off or reloads it.
  const activation = new AbortController();
  ctx.effect?.(() => () => activation.abort());
  // Organization defaults changed (another document, or this one): settings that follow them are re-read at once.
  const settingsEvents = globalThis.window;
  if (typeof settingsEvents?.addEventListener === "function") {
    const onTeamDefaults = () => notifySettings();
    const onStorage = (event) => { if (event?.key === TEAM_DEFAULTS_STORAGE || event?.key === null) notifySettings(); };
    settingsEvents.addEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
    settingsEvents.addEventListener("storage", onStorage);
    ctx.effect?.(() => () => {
      settingsEvents.removeEventListener(TEAM_DEFAULTS_EVENT, onTeamDefaults);
      settingsEvents.removeEventListener("storage", onStorage);
    });
  }

  // ---- Team lookups (see "Team lookups" above) ----
  // The relay session while the community is connected: viewer, outbox and reads.
  const relaySession = () => {
    try {
      const connection = ctx.relay?.snapshot?.();
      return connection?.status === "ready" && connection.session && typeof connection.session === "object" ? connection.session : null;
    } catch { return null; }
  };
  const readRelay = (session, filters) => (typeof session.readRemote === "function" ? session.readRemote(filters, { fresh: true }) : session.read(filters, { fresh: true }));
  // Profiles shared by teammates and opened here this session, by identifier key: { entry, pubkey, at }. Not in
  // the Personal history, which lists only this person's own lookups.
  const teamProfiles = new Map();
  // The Team list: { state: "idle" | "loading" | "ready" | "unavailable" | "off", rows, people }; "off" while team
  // sharing is turned off.
  let team = { state: "idle", rows: [], indexes: [], people: new Map() };
  const teamListeners = new Set();
  const setTeam = (next) => { team = { ...team, ...next }; for (const listener of [...teamListeners]) listener(); };

  /** Buzz names and pictures for these authors, cached for the session. Never throws. */
  async function readPeople(session, pubkeys) {
    const missing = [...new Set(pubkeys)].filter((pubkey) => !team.people.has(pubkey));
    if (!missing.length) return team.people;
    try {
      const found = peopleFrom(await within(readRelay(session, [{ kinds: [0], authors: missing, limit: missing.length * 2 }]), TEAM_READ_TIMEOUT_MS, () => { throw new Error("timeout"); }));
      const people = new Map(team.people);
      for (const pubkey of missing) people.set(pubkey, found.get(pubkey) ?? { name: "", picture: "" });
      setTeam({ people });
    } catch {}
    return team.people;
  }
  function personName(pubkey, viewer) {
    if (pubkey === viewer) return "You";
    return team.people.get(pubkey)?.name || "A teammate";
  }

  /** Reads everyone's lookup lists into the Team list. Never throws. */
  async function readTeam() {
    if (!readTeamSharing(storage)) { setTeam({ state: "off" }); return; }
    const session = relaySession();
    if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) { setTeam({ state: "unavailable" }); return; }
    setTeam({ state: team.rows.length ? "ready" : "loading" });
    try {
      const indexes = await within(readRelay(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_INDEX_D], limit: 500 }]), TEAM_READ_TIMEOUT_MS, () => { throw new Error("timeout"); }) ?? [];
      const rows = teamRows(indexes);
      await readPeople(session, rows.flatMap((row) => row.lookers.map((l) => l.pubkey)));
      setTeam({ state: "ready", rows, indexes });
    } catch {
      setTeam({ state: team.rows.length ? "ready" : "unavailable" });
    }
  }

  /** A teammate's (or this person's own, from another computer) shared lookup with its full profile, newest first, or null. */
  async function findTeamLookup(identifier) {
    if (!readTeamSharing(storage)) return null;
    const session = relaySession();
    if (!session || (typeof session.readRemote !== "function" && typeof session.read !== "function")) return null;
    // A slow relay must not hold up a lookup: after TEAM_READ_TIMEOUT_MS it goes to Enrich Layer instead.
    const events = await within(readRelay(session, [{ kinds: [TEAM_KIND], "#d": [TEAM_LOOKUP_D + identifier.key], limit: 50 }]), TEAM_READ_TIMEOUT_MS, () => []);
    const found = (events ?? []).map(parseLookupEvent).filter((item) => item?.profile && item.key === identifier.key).sort((a, b) => b.at - a.at)[0];
    if (!found) return null;
    await readPeople(session, [found.pubkey]);
    return { entry: { key: found.key, kind: found.kind, value: found.value, label: found.label, at: found.at, profile: found.profile, ...(found.sections ? { sections: found.sections } : {}) },
      pubkey: found.pubkey, at: found.at };
  }

  /** Shares one of this person's lookups with the community, then their updated list (private ones left out). Resolves to whether both were sent; never throws. */
  async function publishLookup(entry, via) {
    const session = relaySession();
    const outbox = session?.outbox;
    try {
      if (!readTeamSharing(storage) || entry.private || typeof outbox?.send !== "function" || outbox.supports?.(TEAM_KIND) !== true) return false;
      await outbox.send(lookupEvent(entry, via));
      const index = indexEvent(history.list().filter((item) => item.profile && !item.private));
      await outbox.send(index);
      // The Team list shows this lookup at once, without waiting for a new read.
      if (team.state === "ready" && HEX64.test(session.viewer ?? "")) {
        const indexes = [...(team.indexes ?? []).filter((event) => event.pubkey !== session.viewer), { ...index, pubkey: session.viewer, created_at: Math.floor(Date.now() / 1000) }];
        setTeam({ rows: teamRows(indexes), indexes });
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The one Enrich Layer lookup the page, the agent and Refresh share: the result goes to the Personal history and
   * to the team unless it is private. A failure is shown from `pending` and, when no profile is kept for the person, also
   * recorded in the history (never shared) so it outlives a reload; a failed Refresh keeps the profile already there.
   * A private lookup, and any later lookup or Refresh of a person kept private, is saved but never shared.
   */
  const backoff = createBackoff();
  async function enrich(identifier, { fresh = false, via = "page", private: isPrivate = false, upgrade = false } = {}) {
    pending.set(identifier.key, { identifier, state: "loading", refresh: fresh, ...(upgrade ? { upgrade: true } : {}) });
    notifyPending();
    try {
      const { profile, creditCost } = await lookupPerson(ctx.host, readKey(storage), identifier, { backoff, fresh });
      const keepPrivate = isPrivate || history.get(identifier.key)?.private === true;
      const entry = history.put(identifier, profile, Date.now(), { creditCost, private: keepPrivate });
      teamProfiles.delete(identifier.key);
      pending.delete(identifier.key);
      notifyPending();
      publishLookup(entry, via);
      return entry;
    } catch (error) {
      const failure = error instanceof EnrichError ? error : new EnrichError("service", String(error?.message ?? error));
      pending.set(identifier.key, { identifier, state: "error", refresh: fresh, ...(upgrade ? { upgrade: true } : {}),
        error: { kind: failure.kind, message: failure.message, status: failure.status, retryAt: failure.retryAt, creditCost: failure.creditCost } });
      // A 409 (no fresh copy) answers a Refresh; it is not a lookup that failed.
      if (failure.kind !== "stale") history.fail(identifier, failure, Date.now(), { private: isPrivate || history.get(identifier.key)?.private === true });
      notifyPending();
      throw failure;
    }
  }

  /**
   * Find before asking: the Personal history, then the team's shared lookups, then Enrich Layer (kept private when
   * `private`; reading what is already there shares nothing). A copy looked up before Enrich asked for every optional
   * section (no ALL_SECTIONS) is asked again (any cached age) and stands in only if that fails. Resolves to
   * { entry, source: "history" | "team" | "api", by? } where by is { pubkey, at } for a teammate's lookup.
   *
   * With `background` (a click), an older copy answers at once and is asked again behind it (upgradeInBackground);
   * the agent waits for the full profile instead. A failed ask again is never shown over the copy that stands in.
   */
  async function lookup(identifier, { via = "page", private: isPrivate = false, background = false } = {}) {
    const own = history.get(identifier.key);
    const held = own?.profile ? null : teamProfiles.get(identifier.key);
    let older = own?.profile ? { entry: own, source: "history" } : held ? { entry: held.entry, source: "team", by: held } : null;
    if (!older) {
      const searching = { identifier, state: "loading" };
      pending.set(identifier.key, searching);
      notifyPending();
      try { older = await earlierLookup(identifier); } catch { older = null; }
      if (older && pending.get(identifier.key) === searching) {
        pending.delete(identifier.key);
        notifyPending();
      }
    }
    if (older?.entry.sections === ALL_SECTIONS) return older;
    if (older && background) {
      upgradeInBackground(identifier, older, { via, private: isPrivate });
      return older;
    }
    upgraded.add(identifier.key);
    try {
      return { entry: await enrich(identifier, { via, private: isPrivate, upgrade: Boolean(older) }), source: "api" };
    } catch (error) {
      if (!older) throw error;
      // The older copy stands in; a failed ask again is not shown as a failed row.
      if (older.source === "team") history.forgetFailure(identifier.key);
      return older;
    }
  }
  /** Asks Enrich Layer once for every section of an older copy already shown, which is swapped in when it comes. */
  function upgradeInBackground(identifier, older, { via = "page", private: isPrivate = false } = {}) {
    if (upgraded.has(identifier.key) || pending.get(identifier.key)?.state === "loading" || !readKey(storage)) return;
    upgraded.add(identifier.key);
    const asked = { key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label };
    enrich(asked, { via, private: isPrivate, upgrade: true }).catch(() => { if (older.source === "team") history.forgetFailure(identifier.key); });
  }
  // Lookups from before every optional section was asked for, already asked again this session (once each).
  const upgraded = new Set();
  /** Shares a private lookup with the team on request: marks it shared and publishes it once. */
  async function shareLookup(key) {
    const entry = history.share(key);
    return entry ? publishLookup(entry, "page") : false;
  }
  // The page's Private switch: off by default, never stored; it covers the next page lookup only.
  let privateMode = false;

  /** A lookup already here or shared by the team, without asking Enrich Layer, or null. Never throws. */
  async function earlierLookup(identifier) {
    const own = history.get(identifier.key);
    if (own?.profile) return { entry: own, source: "history" };
    const held = teamProfiles.get(identifier.key);
    if (held) return { entry: held.entry, source: "team", by: held };
    let found = null;
    try { found = await findTeamLookup(identifier); } catch {}
    if (!found) return null;
    teamProfiles.set(identifier.key, found);
    // The team's copy stands in for a failure recorded earlier.
    history.forgetFailure(identifier.key);
    notifyPending();
    return { entry: found.entry, source: "team", by: found };
  }
  /** What the agent says about where a result came from: "From Dana's lookup on Dec 4, 2026; no new Enrich Layer request". */
  function agentSource(result) {
    const none = "; no new Enrich Layer request";
    if (result.source === "history") return `From the owner's Enrich Layer history (looked up ${dayOf(result.entry.at)})${none}`;
    if (result.source === "team") {
      const name = personName(result.by.pubkey, relaySession()?.viewer);
      return `From ${name === "You" ? "the owner's own" : `${name}'s`} lookup on ${dayOf(result.by.at)}, shared in their Buzz community${none}`;
    }
    return `Enrich Layer, a new lookup; ${savedText(result.entry)}`;
  }
  function savedText(entry) {
    if (!readTeamSharing(storage)) return "saved to the owner's history only (team sharing is off)";
    return entry.private ? "saved to the owner's history only, private (not shared with their Buzz community)" : "saved to the owner's history and shared with their Buzz community";
  }
  /** "From Dana's lookup · Dec 3, 2026" or "From your history". */
  function sourceNote(result) {
    if (result.source === "history") return "From your history";
    if (result.source !== "team") return "";
    const name = personName(result.by.pubkey, relaySession()?.viewer);
    return name === "You" ? `From your lookup · ${dayOf(result.by.at)}` : `From ${name}'s lookup · ${dayOf(result.by.at)}`;
  }

  /**
   * Asks the person with Buzz's notice before the agent spends credits. Resolves to true for "Look up"; otherwise to
   * the reason nothing was looked up, for the agent to pass on. "Look up" is the only yes: Cancel, dismissing it, a
   * two-minute wait, the call being cancelled or the plugin being turned off all refuse, and a late "Look up" does
   * nothing.
   */
  async function confirmAgentLookup(client, identifier, refresh) {
    const howToSkip = "The owner can look this person up on the Enrich Layer page, or turn off \"Ask before my agent looks someone up\" in Enrich Layer's Settings.";
    let notices;
    try { notices = ctx.reflect?.get?.("notices"); } catch { notices = undefined; }
    if (typeof notices?.show !== "function") return `This Buzz cannot ask the owner to confirm a lookup, so nothing was looked up. ${howToSkip}`;
    client?.signal?.throwIfAborted?.();
    if (activation.signal.aborted) return "Enrich Layer was turned off or updated. Nothing was looked up.";
    const content = {
      title: `Look up ${identifier.label} with Enrich Layer?`,
      description: `Your agent asked${refresh ? " for fresh data" : ""}. This uses credits from your Enrich Layer account.`,
      actions: [{ id: "cancel", label: "Cancel" }, { id: "lookup", label: "Look up", prominent: true }],
    };
    const dismiss = new AbortController();
    let decide;
    const decided = new Promise((resolve) => { decide = resolve; });
    const timer = setTimeout(() => decide({ ended: "timeout" }), CONFIRM_TIMEOUT_MS);
    const cancelled = () => decide({ ended: "cancelled" });
    const stopped = () => decide({ ended: "stopped" });
    client?.signal?.addEventListener?.("abort", cancelled, { once: true });
    activation.signal.addEventListener("abort", stopped, { once: true });
    Promise.resolve().then(() => notices.show(content, { signal: dismiss.signal })).then((choice) => decide({ choice }), (error) => decide({ error }));
    let outcome;
    try {
      outcome = await decided;
    } finally {
      clearTimeout(timer);
      client?.signal?.removeEventListener?.("abort", cancelled);
      activation.signal.removeEventListener("abort", stopped);
      dismiss.abort(); // closes the notice if it is still open
    }
    client?.signal?.throwIfAborted?.();
    if (outcome.ended === "stopped") return "Enrich Layer was turned off or updated before the owner answered. Nothing was looked up.";
    if (outcome.ended === "timeout") return `The owner did not answer within two minutes, so nothing was looked up. ${howToSkip}`;
    if (outcome.error || outcome.choice !== "lookup") return "The owner did not allow this lookup (Cancel or dismissed). Nothing was looked up. Do not ask again unless the owner asks.";
    return true;
  }

  ctx.agents?.addInstructions?.({
    id: "enrich-tools",
    text: "When the owner asks to enrich or look up a contact by profile URL or email address " +
      "(for example \"enrich this contact jane@acme.com\"), call enrich_contact with that identifier exactly as given. " +
      "It answers from the owner's history or a teammate's earlier lookup when there is one; tell the owner where the result came from (its `source`). " +
      "If it returns status \"needs-confirmation\", nothing was looked up: tell the owner its `message` and do not call it again for that person unless the owner asks. " +
      "Pass refresh: true only when the owner explicitly asks for fresh or updated data about that person. " +
      "Pass private: true when the owner asks to look someone up privately or without sharing it with the team. " +
      "Do not look up people the owner did not name. " +
      "enrich_contact returns the person's full profile. Unless the owner asks for something narrower, answer with a full summary: " +
      "current role, company and location; career history with companies, titles and dates; education; skills and career insight; " +
      "contact details (emails with their type, phone numbers, social links) when present; and notable recent activity. " +
      "Answer follow-up questions about the same person from the profile already returned in this conversation, without calling enrich_contact again.",
  });
  ctx.agents?.addTool?.({
    name: "enrich_contact",
    description: "Enrich Layer: look up one person by profile URL or email address. " +
      "Returns the full profile (experience, education, skills and career insight, contact details, certifications, " +
      "accomplishments, languages, developer profile, the newest 20 posts and the rest), and `source`: where the result came from. It checks the owner's " +
      "history first, then the lookups their Buzz community shared, and answers from those with no Enrich Layer request; only " +
      "someone nobody has looked up is requested from Enrich Layer, saved to the owner's history and, when the owner turned on team sharing, shared with the community. " +
      "Unless the owner turned off \"Ask before my agent looks someone up\", a new Enrich Layer request first asks the owner in Buzz; if they do not allow it the tool returns " +
      "{ status: \"needs-confirmation\", message } and nothing was looked up. " +
      "With refresh: true it always asks Enrich Layer for freshly fetched data (use only when the owner asks for fresh or updated data). " +
      "With private: true a new lookup is saved to the owner's history only and not shared with the community (use when the owner asks for a private lookup). " +
      "Contact details and posts are never shared with the community: a teammate's lookup comes without them (see `note`).",
    inputSchema: {
      type: "object",
      properties: {
        identifier: { type: "string", description: "A profile URL (one whose path is /in/<name>) or an email address" },
        refresh: { type: "boolean", default: false, description: "Ask Enrich Layer for freshly fetched data instead of an earlier lookup. Only when the owner explicitly asks for fresh or updated data." },
        private: { type: "boolean", default: false, description: "Keep a new lookup off the team: saved to the owner's history only, not shared with their Buzz community. When the owner asks to look someone up privately or without sharing." },
      },
      required: ["identifier"],
      additionalProperties: false,
    },
    async call(client, _context, args) {
      const identifier = parseIdentifier(args?.identifier);
      if (identifier.error) throw new Error(`Enrich Layer: ${identifier.error}`);
      if (!readKey(storage)) throw new Error("Enrich Layer: the owner has not added an Enrich Layer API key. They can add it on the Enrich Layer page. Nothing was looked up.");
      const isPrivate = args?.private === true;
      const answer = (result, source) => {
        const note = result.source === "team"
          ? "Contact details and recent posts are only in the copy of whoever looked this person up. If the owner wants them, call enrich_contact with refresh: true."
          : result.entry.activitiesTrimmed ? "Older posts were not kept in the owner's history. If the owner wants them, call enrich_contact with refresh: true." : undefined;
        return JSON.stringify({ ...agentProfile(result.entry.profile, identifier), source, ...(note ? { note } : {}) });
      };
      try {
        // Ask before my agent looks someone up: a profile already in the history (or a complete one the team shared)
        // answers without asking and without a new request; anything that would use credits asks the person first.
        if (readAskAgent(storage)) {
          if (args?.refresh !== true) {
            const ready = await earlierLookup(identifier).catch(() => null);
            if (ready && (ready.source === "history" || ready.entry.sections === ALL_SECTIONS)) return answer(ready, agentSource(ready));
          }
          const allowed = await confirmAgentLookup(client, identifier, args?.refresh === true);
          if (allowed !== true) return JSON.stringify({ status: "needs-confirmation", identifier: identifier.label, message: allowed });
        }
        if (args?.refresh === true) {
          // As the panel's Refresh: a freshly fetched profile, saved and shared; a 409 answers with the copy already there.
          try {
            const entry = await enrich(identifier, { fresh: true, via: "agent", private: isPrivate });
            return answer({ entry }, `Enrich Layer, freshly fetched just now; ${savedText(entry)}`);
          } catch (error) {
            if (error?.kind !== "stale") throw error;
            const kept = await earlierLookup(identifier);
            if (!kept) throw error;
            return answer(kept, `No fresh copy available from Enrich Layer just now; this is ${agentSource(kept).replace(/^From /, "from ").replace(/; no new Enrich Layer request$/, "")}`);
          }
        }
        const result = await lookup(identifier, { via: "agent", private: isPrivate });
        return answer(result, agentSource(result));
      } catch (error) {
        const state = ERROR_STATES[error?.kind];
        const accountProblem = ACCOUNT_PROBLEMS.includes(error?.kind);
        // A 409's own text suggests raising maxAgeSeconds, which the owner cannot do; our advice stands alone.
        const reason = accountProblem ? `${state.title}: ${error.message}`
          : error?.kind === "stale" ? `${state.title}. ${state.advice}`
            : `${state ? `${state.title}. ` : ""}${error?.message ?? error}`;
        throw new Error(`Enrich Layer: ${reason}`, { cause: error });
      }
    },
  });

  /** One company search, the exact website match first; saves the first result to the company history when `save`. */
  async function findCompanies(query, { save = false } = {}) {
    const result = await searchCompanies(ctx.host, readKey(storage), query);
    if (save && result.companies[0]) companyHistory.put(result.companies[0]);
    return result;
  }
  ctx.agents?.addTool?.({
    name: "enrich_company",
    description: "Enrich Layer: find a company by name or website domain (Company Search; uses no credits, so it never asks first). " +
      "Returns up to 10 matches with name, website domain (and other domains), industry, employee count and location. " +
      "For a domain, only companies with that domain are returned, the exact match first; an empty list means none matched.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "A company name (\"Acme\") or its website domain (\"acme.com\")" } },
      required: ["query"],
      additionalProperties: false,
    },
    async call(_client, _context, args) {
      const query = parseCompanyQuery(args?.query);
      if (query.error) throw new Error(`Enrich Layer: ${query.error}`);
      if (!readKey(storage)) throw new Error("Enrich Layer: the owner has not added an Enrich Layer API key. They can add it on the Enrich Layer page. Nothing was looked up.");
      try {
        const { companies } = await findCompanies(query, { save: Boolean(query.domain) });
        const list = companies.slice(0, 10).map(({ logoUrl: _logo, ...company }) => company);
        return JSON.stringify({ query: query.label, companies: list,
          ...(list.length ? {} : { message: query.domain ? `No company with the website ${query.domain} was found.` : `No company named ${query.name} was found.` }) });
      } catch (error) {
        throw new Error(`Enrich Layer: ${error?.message ?? error}`);
      }
    },
  });

  const panelUi = (() => { try { return ctx.panels?.ui; } catch { return undefined; } })();
  const canPanel = typeof panelUi?.Workspace === "function" && typeof panelUi?.useSplit === "function";
  const subscribeHistory = (listener) => history.subscribe(listener);
  const subscribePending = (listener) => { pendingListeners.add(listener); return () => pendingListeners.delete(listener); };
  const subscribeKey = (listener) => { keyListeners.add(listener); return () => keyListeners.delete(listener); };
  const subscribeCompanies = (listener) => companyHistory.subscribe(listener);
  function useCompanies() {
    useSyncExternalStore(subscribeCompanies, () => companyHistory.list());
    return companyHistory.list();
  }
  function useHistory() {
    useSyncExternalStore(subscribeHistory, () => history.list());
    useSyncExternalStore(subscribePending, () => pendingVersion);
    return history.list();
  }
  /** A lookup's state: in flight or failed this session, else a failure recorded in the history (kept across reloads). */
  function lookupState(key, stored) {
    return pending.get(key) ?? (stored && !stored.profile ? { identifier: stored, state: "error", error: stored.error } : undefined);
  }
  /** Asks Enrich Layer again for a failed lookup; success replaces the failure, a failure is shown where it was. */
  function retry(identifier) {
    enrich({ key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label }).catch(() => {});
  }
  function RetryButton({ identifier, apiKey, className }) {
    return h("button", { type: "button", className: `el-enrich-button${className ? ` ${className}` : ""}`, "data-retry": "", disabled: !apiKey,
      "aria-label": `Retry ${identifier.label}`, title: apiKey ? "Ask Enrich Layer again" : "Add your Enrich Layer API key to retry", onClick: () => retry(identifier) }, "Retry");
  }
  function useKey() {
    useSyncExternalStore(subscribeKey, () => keyVersion);
    return readKey(storage);
  }
  const subscribeSettings = (listener) => { settingsListeners.add(listener); return () => settingsListeners.delete(listener); };
  /** { askAgent, teamSharing }, re-read whenever either changes. */
  function useSettings() {
    useSyncExternalStore(subscribeSettings, () => settingsVersion);
    return { askAgent: readAskAgent(storage), teamSharing: readTeamSharing(storage) };
  }
  /** One on/off setting in the Settings menu: a switch with its label and a short note under it. */
  function SettingSwitch({ label, note, checked, onChange, organizationDefault = false }) {
    return h("label", { className: "el-enrich-menu-switch" },
      h("input", { type: "checkbox", role: "switch", checked, onChange: (event) => onChange(event.target.checked) }),
      h("span", null, h("span", { className: "el-enrich-menu-switch-label" }, label), h("span", { className: "el-enrich-menu-note" }, note),
        organizationDefault ? h("span", { className: "el-enrich-menu-note", "data-organization-default": "" }, "Set by your organization") : null));
  }
  const subscribeTeam = (listener) => { teamListeners.add(listener); return () => teamListeners.delete(listener); };
  function useTeam() {
    return useSyncExternalStore(subscribeTeam, () => team);
  }
  // The picture Buzz serves for a Buzz identity (its media proxy when it has one).
  function personPicture(picture) {
    if (!picture) return "";
    try { const media = relaySession()?.media?.(picture, "small"); return typeof media === "string" && media ? media : picture; } catch { return picture; }
  }

  function LockIcon() {
    return h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
      LOCK_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs })));
  }

  function Avatar({ name, src, size }) {
    const [state, setState] = useState("loading");
    return h("span", { className: "el-enrich-avatar", "data-size": size, "aria-hidden": "true" },
      state === "loaded" ? null : initials(name),
      src && state !== "failed" ? h("img", { src, alt: "", referrerPolicy: "no-referrer", loading: "lazy", "data-loaded": state === "loaded" ? "" : undefined,
        onLoad: () => setState("loaded"), onError: () => setState("failed") }) : null);
  }

  /** Paste and save a key; `replace` words it for replacing the saved one. */
  function KeyForm({ replace, onSaved }) {
    const [draft, setDraft] = useState("");
    const [problem, setProblem] = useState("");
    const save = (event) => {
      event?.preventDefault?.();
      try { saveKey(storage, draft); setDraft(""); setProblem(""); notifyKey(); onSaved?.(); } catch (error) { setProblem(error.message); }
    };
    return h(React.Fragment, null,
      h("form", { className: "el-enrich-row-actions", onSubmit: save },
        h("input", { className: "el-enrich-key", type: "password", autoComplete: "off", spellCheck: false, placeholder: replace ? "Replace with a new key" : "Paste your API key",
          "aria-label": "Enrich Layer API key", value: draft, onChange: (event) => setDraft(event.target.value) }),
        h("button", { type: "submit", className: "el-enrich-button", "data-variant": "prominent", disabled: !draft.trim() }, replace ? "Replace" : "Save key")),
      problem ? h("p", { role: "alert", className: "el-enrich-note" }, problem) : null);
  }

  /** The Terms of Use and Privacy Policy links, opened in the browser like profile links. */
  function TermsNote({ className, children }) {
    return h("p", { className, "data-terms": "" }, children,
      h("a", linkProps(TERMS_URL), "Terms of Use"), " and ", h("a", linkProps(PRIVACY_URL), "Privacy Policy"), ".");
  }

  /** Without a key: the page asks for one before anything else. */
  function KeyCard({ onSaved }) {
    return h("section", { className: "el-enrich-card", "aria-label": "Enrich Layer API key" },
      h("h3", { className: "el-enrich-card-title" }, "Enrich Layer API key"),
      h("p", null, "Add your key to look people up."),
      h(KeyForm, { onSaved }),
      h("p", { className: "el-enrich-note" }, "Stored only in Buzz's local storage on this computer, never shared or synced. Get a key at enrichlayer.com/dashboard."),
      h(TermsNote, { className: "el-enrich-note" }, "By adding a key you agree to the Enrich Layer "));
  }

  /**
   * The Settings menu beside the search: the key, the agent and team settings, and the history. A details/summary menu:
   * Escape and a click outside close it; its content is drawn only while it is open.
   */
  function SettingsMenu({ hasHistory }) {
    const menu = useRef(null);
    const settings = useSettings();
    const [open, setOpen] = useState(false);
    useEffect(() => {
      const closeOutside = (event) => { if (menu.current?.open && !menu.current.contains(event.target)) menu.current.open = false; };
      doc?.addEventListener("pointerdown", closeOutside);
      return () => doc?.removeEventListener("pointerdown", closeOutside);
    }, []);
    const close = () => {
      if (!menu.current) return;
      menu.current.open = false;
      setOpen(false);
      menu.current.querySelector("summary")?.focus?.();
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    return h("details", { ref: menu, className: "el-enrich-menu", onToggle: (event) => setOpen(event.currentTarget.open), onKeyDown },
      h("summary", { "aria-label": "Settings: API key, agent, team sharing and history" }, "Settings",
        h("svg", { className: "el-enrich-menu-chevron", viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, h("path", { d: "M4 6l4 4 4-4" }))),
      open ? h("div", { className: "el-enrich-menu-popup" },
        h("div", { className: "el-enrich-menu-label" }, "Enrich Layer API key"),
        h("p", { className: "el-enrich-menu-note" }, "Saved only in Buzz's local storage on this computer, never shared or synced."),
        h(KeyForm, { replace: true, onSaved: close }),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", onClick: () => { removeKey(storage); notifyKey(); } }, "Remove key"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "Agent and team"),
        h(SettingSwitch, { label: "Ask before my agent looks someone up", note: "Your agent asks you in Buzz before it uses credits. People already in your history are answered without asking.",
          checked: settings.askAgent, organizationDefault: followsTeamDefault(storage, ASK_AGENT_STORAGE), onChange: (on) => saveSetting(ASK_AGENT_STORAGE, on ? "on" : "off") }),
        h(SettingSwitch, { label: "Share lookups with my community", note: "Your lookups are published to your Buzz community, without emails, phone numbers or posts, and you see theirs.",
          checked: settings.teamSharing, organizationDefault: followsTeamDefault(storage, TEAM_SHARING_STORAGE), onChange: (on) => { saveSetting(TEAM_SHARING_STORAGE, on ? "on" : "off"); readTeam(); } }),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h("div", { className: "el-enrich-menu-label" }, "History"),
        h("p", { className: "el-enrich-menu-note" }, settings.teamSharing
          ? "Your history is kept on this computer; each lookup is also shared with your Buzz community unless it is Private. Clearing it here does not remove what was shared."
          : "Your history is kept on this computer and is not shared."),
        h("button", { type: "button", className: "el-enrich-menu-item", "data-variant": "danger", disabled: !hasHistory, onClick: () => { history.clear(); pending.clear(); notifyPending(); close(); } }, "Clear history"),
        h("div", { className: "el-enrich-menu-separator", role: "separator" }),
        h(TermsNote, { className: "el-enrich-menu-note" }, "Enrich Layer ")) : null);
  }

  // Enrich Layer's own text where it says more than our title (which identifier part is wrong; why the key was
  // refused); elsewhere our advice alone. A rate limit says when the next lookup can go.
  function errorDetail(error, state) {
    if (error.kind === "rate-limit" && Number.isFinite(error.retryAt)) {
      return `${state.advice.replace(/ Wait and try again\.$/, "")} Try again after ${new Date(error.retryAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
    }
    // Account problems: Enrich Layer's own reason says what to do (top up, contact support), so it stands alone.
    if (ACCOUNT_PROBLEMS.includes(error.kind) && error.message) return error.message;
    const own = ["bad-input", "network"].includes(error.kind) && error.message && error.message !== state.title;
    return own ? `${error.message} ${state.advice}` : state.advice;
  }
  function StateNotice({ error }) {
    const state = ERROR_STATES[error.kind] ?? ERROR_STATES.service;
    return h("div", { className: "el-enrich-state el-enrich-fade", role: "alert", "data-error": error.kind },
      h("strong", null, state.title),
      h("p", null, errorDetail(error, state)),
      Number.isFinite(error.creditCost) && error.creditCost > 0 ? h("p", { className: "el-enrich-note" }, creditText(error.creditCost)) : null);
  }

  // Links open outside Buzz: https in the browser (no opener, no referrer); mail and phone links in their own app.
  function linkProps(url) {
    if (/^https:\/\//i.test(url)) return { href: url, target: "_blank", rel: "noopener noreferrer" };
    return /^(mailto|tel):/i.test(url) ? { href: url } : null;
  }
  /** One panel section; a long list shows its first `limit` items, then Show all. */
  function Section({ section, note }) {
    const [expanded, setExpanded] = useState(false);
    const items = section.items ?? [];
    const shown = section.limit && !expanded ? items.slice(0, section.limit) : items;
    return h("section", { className: "el-enrich-section", "data-section": section.title, "data-compact": section.compact ? "" : undefined },
      h("h2", null, section.title),
      section.text ? h("p", null, section.text) : null,
      shown.map((item, i) => {
        const link = item.url ? linkProps(item.url) : null;
        return h("div", { key: i, className: "el-enrich-entry" },
          h("span", { className: "el-enrich-entry-title" }, link ? h("a", link, item.title) : item.title),
          item.subtitle ? h("span", { className: "el-enrich-entry-subtitle" }, item.subtitle) : null,
          item.meta ? h("span", { className: "el-enrich-meta" }, item.meta) : null,
          item.extra ? h("span", { className: "el-enrich-meta" }, item.extra) : null,
          item.body ? h("span", { className: "el-enrich-entry-body" }, item.body) : null);
      }),
      section.chips ? h("ul", { className: "el-enrich-chips" }, section.chips.map((chip, i) => h("li", { key: i }, chip))) : null,
      shown.length < items.length ? h("button", { type: "button", className: "el-enrich-button el-enrich-show-all", "data-variant": "ghost", "data-show-all": "",
        "aria-expanded": "false", onClick: () => setExpanded(true) }, `Show all ${items.length}`) : null,
      note ? h("p", { className: "el-enrich-note" }, note) : null);
  }

  function Detail({ entryKey }) {
    const entries = useHistory();
    useTeam();
    const apiKey = useKey();
    const stored = entries.find((item) => item.key === entryKey);
    const shared = stored ? null : teamProfiles.get(entryKey) ?? null;
    const entry = (stored?.profile ? stored : null) ?? shared?.entry ?? null;
    const lookup = lookupState(entryKey, stored);
    const identifier = entry ?? lookup?.identifier;
    // An own lookup from before every optional section was asked for: asked again once (any cached age) when opened,
    // behind the copy already shown.
    useEffect(() => {
      if (!stored?.profile || stored.sections === ALL_SECTIONS || !apiKey) return;
      upgradeInBackground(stored, { entry: stored, source: "history" });
    }, [entryKey, stored?.sections, Boolean(stored?.profile), apiKey]);
    if (!identifier) return h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This lookup is no longer in your history."));
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const sections = entry ? profileSections(entry.profile) : [];
    // Posts cut to fit the history's size cap (fitHistory) say so where they were.
    const trimmedNote = entry?.activitiesTrimmed && !shared ? "Older posts were not kept on this computer to save space; Refresh to fetch them." : "";
    // Manual only: asks Enrich Layer for a freshly fetched profile; a 409 keeps this one.
    const refresh = () => enrich({ key: identifier.key, kind: identifier.kind, value: identifier.value, label: identifier.label }, { fresh: true }).catch(() => {});
    const staleRefresh = entry && lookup?.state === "error" && lookup.refresh && lookup.error.kind === "stale";
    // A failed ask for every section of a profile already shown is not news: the profile stays, quietly.
    const quietFailure = entry && lookup?.state === "error" && lookup.upgrade;
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": lookup?.state === "loading" ? "true" : undefined },
      staleRefresh ? h("div", { className: "el-enrich-state el-enrich-fade", role: "status", "data-error": "stale-refresh" },
        h("strong", null, "No fresh copy available"),
        h("p", null, "Enrich Layer could not fetch a newer profile just now. The profile below is kept."))
        : lookup?.state === "error" && !quietFailure ? h(StateNotice, { error: lookup.error }) : null,
      lookup?.state === "loading" && !entry ? h("div", { role: "status", "aria-label": `Looking up ${identifier.label}` },
        h("div", { className: "el-enrich-detail-head" }, h("span", { className: "el-enrich-avatar", "data-size": "lg" }),
          h("div", { style: { flex: 1, display: "grid", gap: ".5rem" } }, h("span", { className: "el-enrich-skeleton", style: { width: "55%", height: "1rem" } }), h("span", { className: "el-enrich-skeleton", style: { width: "80%" } }))),
        [0, 1, 2].map((i) => h("div", { key: i, className: "el-enrich-section" }, h("span", { className: "el-enrich-skeleton", style: { width: "30%", marginBottom: ".75rem" } }),
          h("span", { className: "el-enrich-skeleton", style: { width: "90%", marginBottom: ".5rem" } }), h("span", { className: "el-enrich-skeleton", style: { width: "70%" } })))) : null,
      !entry && lookup?.state === "error" ? h("p", { className: "el-enrich-note" }, identifier.label) : null,
      !entry && lookup?.state === "error" ? h("div", { className: "el-enrich-row-actions" }, h(RetryButton, { identifier, apiKey })) : null,
      entry ? h("div", { className: "el-enrich-fade" },
        h("header", { className: "el-enrich-detail-head" },
          h(Avatar, { name: summary.name, src: summary.avatar, size: "lg" }),
          h("div", { style: { minWidth: 0 } }, h("h1", null, summary.name), summary.headline ? h("p", null, summary.headline) : null,
            summary.currentCompanies.length ? h("p", { "data-current-companies": "" }, summary.currentCompanies.join(" · ")) : null,
            summary.location ? h("p", null, summary.location) : null),
          h("button", { type: "button", className: "el-enrich-button", "data-refresh": "", disabled: !apiKey || lookup?.state === "loading",
            title: apiKey ? "Ask Enrich Layer for fresh data about this person" : "Add your Enrich Layer API key to refresh", onClick: refresh }, "Refresh")),
        h("p", { className: "el-enrich-links" },
          summary.links.map((link) => h("a", { key: link.label, href: link.url, target: "_blank", rel: "noopener noreferrer" }, link.label)),
          h("span", { "data-source": shared ? "team" : "history" }, shared ? `${sourceNote({ source: "team", by: shared })} · ${entry.label}` : `Looked up ${timeAgo(entry.at)} · ${entry.label}`),
          Number.isFinite(entry.creditCost) ? h("span", null, creditText(entry.creditCost)) : null,
          lookup?.state === "loading" ? h("span", { role: "status" }, lookup.upgrade ? "Updating…" : "Refreshing…") : null),
        shared ? h("p", { className: "el-enrich-note", "data-shared-note": "", style: { margin: "0 0 var(--space-3, .75rem)" } },
          "Contact details and recent posts are only on the original lookup; Refresh to fetch them.") : null,
        entry.private && !shared ? h("div", { className: "el-enrich-state", "data-private": "" },
          h("strong", null, h("span", { className: "el-enrich-private", "aria-hidden": "true" }, h(LockIcon)), "Private lookup"),
          h("p", null, "Kept in your history only; your team cannot see it. Refreshing keeps it private."),
          readTeamSharing(storage) ? h("div", { className: "el-enrich-row-actions" }, h("button", { type: "button", className: "el-enrich-button", "data-share": "", onClick: () => { shareLookup(entry.key); } }, "Share with team")) : null) : null,
        formatDay(summary.experienceRestrictedOn) ? h("p", { className: "el-enrich-note", style: { margin: "0 0 var(--space-3, .75rem)" } }, `This person has hidden their work history (recorded since ${formatDay(summary.experienceRestrictedOn)}).`) : null,
        sections.map((section) => h(Section, { key: section.title, section, note: section.title === "Recent activity" ? trimmedNote : "" })),
        trimmedNote && !sections.some((section) => section.title === "Recent activity")
          ? h(Section, { key: "Recent activity", section: { title: "Recent activity", items: [] }, note: trimmedNote }) : null,
        formatDay(summary.updatedAt) || formatDay(summary.activityAt) ? h("p", { className: "el-enrich-note el-enrich-footer", "data-updated": "" },
          [formatDay(summary.updatedAt) ? `Data from ${formatDay(summary.updatedAt)}` : "", formatDay(summary.activityAt) ? `last change noticed ${formatDay(summary.activityAt)}` : ""].filter(Boolean).join(" · ")) : null) : null);
  }

  /** One company: logo (initials when it does not load), name, website, industry, size and location. */
  function CompanyCard({ company }) {
    const domain = companyDomain(company);
    const others = [company.domain.original, ...company.domain.alternatives].filter((item) => item && item !== domain);
    return h("div", { className: "el-enrich-fade", "data-company": domain || company.name },
      h("header", { className: "el-enrich-detail-head" },
        h(Avatar, { name: company.name, src: company.logoUrl, size: "lg" }),
        h("div", { style: { minWidth: 0 } }, h("h1", null, company.name),
          company.industry ? h("p", null, company.industry) : null,
          company.location ? h("p", null, company.location) : null)),
      h("p", { className: "el-enrich-links" },
        domain ? h("a", { href: `https://${domain}`, target: "_blank", rel: "noopener noreferrer" }, domain) : null,
        companySize(company) ? h("span", null, companySize(company)) : null,
        h("span", null, "Company search · no credits used")),
      others.length ? h(Section, { section: { title: "Other domains", chips: [...new Set(others)] } }) : null);
  }
  /**
   * A company in a panel: from the company history, else searched for (a website from a message: its exact match is
   * kept). Company searches use no credits.
   */
  function CompanyDetail({ entryKey }) {
    const companies = useCompanies();
    const stored = companies.find((item) => item.key === entryKey);
    const [state, setState] = useState(stored ? { state: "ready" } : { state: "loading" });
    useEffect(() => {
      if (stored) return;
      const query = parseCompanyQuery(entryKey.replace(/^company:/, ""));
      if (query.error) { setState({ state: "error", message: query.error }); return; }
      let live = true;
      findCompanies(query).then(({ companies: found }) => {
        if (!live) return;
        const match = query.domain ? found[0] : found.find((company) => company.name.toLowerCase() === query.name.toLowerCase()) ?? found[0];
        if (match) { companyHistory.put(match); setState({ state: "ready" }); }
        else setState({ state: "error", message: query.domain ? `No company with the website ${query.domain} was found.` : `No company named ${query.name} was found.` });
      }, (error) => { if (live) setState({ state: "error", message: (ERROR_STATES[error?.kind] ?? ERROR_STATES.service).title }); });
      return () => { live = false; };
    }, [entryKey, Boolean(stored)]);
    const entry = stored ?? companies.find((item) => item.key === entryKey);
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": !entry && state.state === "loading" ? "true" : undefined },
      entry ? h(CompanyCard, { company: entry.company })
        : state.state === "error" ? h("div", { className: "el-enrich-state", role: "status" }, h("strong", null, "No company found"), h("p", null, state.message))
        : h("p", { className: "el-enrich-note", role: "status" }, `Looking up ${entryKey.replace(/^company:/, "")}…`));
  }
  /** One company row (results and the Companies history): logo, name, website, industry, size and location. */
  function CompanyRow({ company, at, current, onOpen, marked = false }) {
    const domain = companyDomain(company);
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "data-company-row": domain || company.name, "aria-current": current ? "true" : undefined, onClick: onOpen },
      h(Avatar, { name: company.name, src: company.logoUrl, size: "sm" }),
      h("span", { className: "el-enrich-name", title: company.name, "data-kind-marker": marked ? "Company" : undefined }, company.name),
      h("span", { className: "el-enrich-headline", title: company.industry || undefined }, join(domain, company.industry)),
      h("span", { className: "el-enrich-company el-enrich-col-wide" }, companySize(company)),
      h("span", { className: "el-enrich-id el-enrich-col-wide", title: company.location || undefined }, company.location),
      h("span", { className: "el-enrich-time" }, Number.isFinite(at) ? timeAgo(at) : "")));
  }

  /**
   * One history row: avatar, name, title, then company and identifier where the list is wide, and the time. A failed
   * lookup shows the error's title and, in place of the time, Retry.
   */
  function HistoryRow({ entry, lookup, identifier, current, open, apiKey, marked = false }) {
    const failed = lookup?.state === "error" && !entry;
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const name = summary?.name ?? identifier.label;
    const headline = lookup?.state === "loading" && !entry ? "Looking up…"
      : lookup?.state === "error" && !entry ? (ERROR_STATES[lookup.error.kind] ?? ERROR_STATES.service).title
      : summary.headline;
    const company = summary?.company ?? "";
    const label = entry ? identifier.label : "";
    return h("li", { "data-failed": failed ? "" : undefined }, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, "data-state": entry ? "done" : lookup?.state, onClick: () => open(identifier.key) },
      h(Avatar, { name: summary?.name ?? identifier.value, src: summary?.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: name, "data-kind-marker": marked ? "Person" : undefined },
        entry?.private ? h("span", { className: "el-enrich-private", role: "img", "aria-label": "Private", title: "Private: not shared with your team" }, h(LockIcon)) : null,
        name),
      h("span", { className: "el-enrich-headline", title: headline || undefined }, headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: company || undefined }, company),
      h("span", { className: "el-enrich-id el-enrich-col-wide", title: label || undefined }, label),
      h("span", { className: "el-enrich-time" }, entry ? timeAgo(entry.at) : "")),
    failed ? h(RetryButton, { identifier, apiKey, className: "el-enrich-retry" }) : null);
  }

  /** One Team row: the person looked up, then who looked them up (the newest, +N more; the tooltip lists everyone and when). */
  function TeamRow({ row, viewer, current, open }) {
    const [first, ...others] = row.lookers;
    const firstName = personName(first.pubkey, viewer);
    const who = row.lookers.map((l) => `${personName(l.pubkey, viewer)} · ${dayOf(l.at)}`).join("\n");
    return h("li", null, h("button", { type: "button", className: "el-enrich-item", "aria-current": current ? "true" : undefined, onClick: () => open(row) },
      h(Avatar, { name: row.name, src: row.avatar, size: "sm" }),
      h("span", { className: "el-enrich-name", title: row.name }, row.name),
      h("span", { className: "el-enrich-headline", title: row.headline || undefined }, row.headline),
      h("span", { className: "el-enrich-company el-enrich-col-wide", title: row.company || undefined }, row.company),
      h("span", { className: "el-enrich-by", title: `Looked up by\n${who}` },
        h(Avatar, { name: firstName, src: personPicture(team.people.get(first.pubkey)?.picture), size: "xs" }),
        h("span", null, firstName),
        others.length ? h("span", { className: "el-enrich-more" }, `+${others.length}`) : null),
      h("span", { className: "el-enrich-time" }, timeAgo(row.at))));
  }

  /**
   * The page's remembered choices in VIEW_STORAGE: { view: "personal" | "team", kind: "all" | "people" | "companies" }.
   * Earlier versions stored the view alone as a plain "personal" or "team"; anything unreadable is Personal, All.
   */
  function readViewChoice() {
    let raw = null;
    try { raw = storage?.getItem(VIEW_STORAGE) ?? null; } catch {}
    if (raw === "team" || raw === "personal") return { view: raw, kind: "all" };
    let stored = null;
    try { stored = JSON.parse(raw ?? "null"); } catch {}
    return {
      view: stored?.view === "team" ? "team" : "personal",
      kind: HISTORY_KINDS.some(([id]) => id === stored?.kind) ? stored.kind : "all",
    };
  }
  function saveViewChoice(choice) {
    try { storage?.setItem(VIEW_STORAGE, JSON.stringify({ ...readViewChoice(), ...choice })); } catch {}
  }

  /** A person's name for a panel tab: the profile's name once there is one, else the identifier. */
  function personLabel(key, entries = history.list()) {
    const entry = entries.find((item) => item.key === key) ?? teamProfiles.get(key)?.entry;
    return entry?.profile ? profileSummary(entry.profile, entry).name : entry?.label ?? pending.get(key)?.identifier.label ?? key.replace(/^\w+:/, "");
  }

  function EnrichPage({ navigation } = {}) {
    // A message's Enrich button opens its person here when no panel beside the conversation can (see openPerson).
    const routeKey = personKey(navigation?.target?.route?.params?.person) ?? companyKey(navigation?.target?.route?.params?.person);
    const entries = useHistory();
    const companyEntries = useCompanies();
    const [kind, setKindState] = useState(() => readViewChoice().kind);
    const [found, setFound] = useState(null);
    const apiKey = useKey();
    const teamList = useTeam();
    const { teamSharing } = useSettings();
    const [view, setViewState] = useState(() => readViewChoice().view);
    const [isPrivate, setPrivateState] = useState(privateMode);
    const setPrivate = (next) => { privateMode = next; setPrivateState(next); };
    const [note, setNote] = useState("");
    const [query, setQuery] = useState("");
    const [problem, setProblem] = useState("");
    const [tabs, setTabs] = useState([]);
    const [tab, setTab] = useState(null);
    const [inline, setInline] = useState(null);
    const relayConnection = useSyncExternalStore(ctx.relay?.subscribe ?? (() => () => {}), ctx.relay?.snapshot ?? (() => null), ctx.relay?.snapshot ?? (() => null));
    const split = canPanel ? panelUi.useSplit(relayConnection?.scope, "enrichlayer.enrich.person", 440, 316) : null;
    const inputRef = useRef(null);
    function open(key) {
      if (!canPanel) { setInline(key); return; }
      setTabs((current) => (current.includes(key) ? current : [...current, key]));
      setTab(key);
    }
    function close(key) {
      setTabs((current) => {
        const next = current.filter((item) => item !== key);
        setTab((selected) => (selected === key ? next.at(-1) ?? null : selected));
        return next;
      });
    }
    function setView(next) {
      setViewState(next);
      saveViewChoice({ view: next });
    }
    function setKind(next) {
      setKindState(next);
      saveViewChoice({ kind: next });
    }
    useEffect(() => { if (view === "team") readTeam(); }, [view, teamSharing]);
    useEffect(() => { if (routeKey) open(routeKey); }, [routeKey]);
    const person = query.trim() ? parseIdentifier(query) : null;
    const company = person?.error ? parseCompanyQuery(query) : null;
    const parsed = person && !person.error ? person : company && !company.error ? { ...company, kind: "company" } : person;
    // Finds before asking (history, then the team, then Enrich Layer) and says quietly where the profile came from.
    // Private applies to this lookup only: the switch goes back off as soon as it is submitted, whatever the outcome.
    function show(identifier) {
      setNote("");
      open(identifier.key);
      lookup(identifier, { private: isPrivate, background: true }).then((result) => setNote(sourceNote(result)), () => {}); // the panel and the row show a failure
      if (isPrivate) setPrivate(false);
    }
    function submit(event) {
      event?.preventDefault?.();
      const identifier = parseIdentifier(query);
      const companyQuery = identifier.error ? parseCompanyQuery(query) : null;
      if (identifier.error && companyQuery.error) { setProblem(identifier.error); return; }
      setProblem("");
      setQuery("");
      if (!identifier.error) { show(identifier); return; }
      searchCompany(companyQuery);
    }
    // Company search: the results list over the history; a website with one exact match opens it at once.
    function searchCompany(companyQuery) {
      setNote("");
      setKindState("companies"); // the results are listed under Companies; the remembered filter stays as chosen
      setFound({ query: companyQuery, state: "loading", companies: [] });
      findCompanies(companyQuery).then(({ companies }) => {
        setFound({ query: companyQuery, state: "ready", companies });
        if (companyQuery.domain && companies[0]) openCompany(companies[0]);
      }, (error) => setFound({ query: companyQuery, state: "error", companies: [], error: (ERROR_STATES[error?.kind] ?? ERROR_STATES.service).title }));
    }
    function openCompany(item) {
      open(companyHistory.put(item).key);
    }
    const pendingRows = [...pending.values()].filter((lookup) => !entries.some((entry) => entry.key === lookup.identifier.key)).reverse();
    const selected = canPanel ? tab : inline;
    if (!canPanel && inline) {
      return h("div", { "data-el-enrich": "", style: { height: "100%", display: "grid", gridTemplateRows: "auto minmax(0,1fr)" } },
        h("div", { style: { padding: "var(--space-3, .75rem) var(--space-panel-inset, 1.5rem) 0" } }, h("button", { type: "button", className: "el-enrich-button", "data-variant": "ghost", onClick: () => setInline(null) }, "← Back to history")),
        h(inline.startsWith("company:") ? CompanyDetail : Detail, { entryKey: inline }));
    }
    // What the field will look up, or why it cannot; a half-typed value stays quiet until it is a few characters long.
    const invalid = problem || (parsed?.error && query.trim().length > 3 ? parsed.error : "");
    const hint = invalid || (parsed && !parsed.error ? (parsed.kind === "email" ? `Email · ${parsed.label}` : parsed.kind === "company" ? `${parsed.domain ? "Website" : "Company"} · ${parsed.label} · no credits` : `Profile · ${parsed.label}`) : "");
    // The caption counts the rows shown (lookups in flight and failed ones included) and says how many failed.
    const shown = pendingRows.length + entries.length;
    // An ask for every section behind a profile already shown is neither looking up nor failed.
    const states = [...pendingRows, ...entries.map((entry) => lookupState(entry.key, entry))].map((lookup) => (lookup?.upgrade ? undefined : lookup?.state));
    const failed = states.filter((state) => state === "error").length;
    const looking = states.filter((state) => state === "loading").length;
    const status = hint || [looking ? "Looking up…" : "", failed ? `${failed} failed` : "", looking ? "" : note].filter(Boolean).join(" · ");
    const viewer = relaySession()?.viewer;
    const teamSection = h("section", { "aria-label": "Team lookups" },
      h("div", { className: "el-enrich-caption" },
        h("h2", null, teamList.rows.length ? `Team · ${teamList.rows.length}` : "Team"),
        h("p", { className: "el-enrich-hint", "data-invalid": invalid ? "" : undefined, "aria-live": "polite" }, status || (teamSharing ? "Lookups you make are shared with your Buzz community, except Private ones." : ""))),
      !teamSharing
        ? h("p", { className: "el-enrich-empty", "data-team-off": "" },
          "Team sharing is off. To share your lookups with your Buzz community and see theirs, open Settings and turn on Share lookups with my community. Emails, phone numbers and posts are never shared.")
        : teamList.rows.length
        ? h("div", { className: "el-enrich-table", "data-view": "team" },
          h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
            h("span", null), h("span", null, "Name"), h("span", null, "Title"),
            h("span", { className: "el-enrich-col-wide" }, "Company"), h("span", null, "Looked up by"),
            h("span", { className: "el-enrich-time" }, "Looked up")),
          h("ul", { className: "el-enrich-list" },
            teamList.rows.map((row) => h(TeamRow, { key: row.key, row, viewer, current: selected === row.key, open: (item) => show(item) }))))
        : teamList.state === "loading" || teamList.state === "idle"
          ? h("div", { className: "el-enrich-table", role: "status", "aria-label": "Loading team lookups" },
            h("ul", { className: "el-enrich-list" }, [0, 1, 2].map((i) => h("li", { key: i }, h("div", { className: "el-enrich-item" },
              h("span", { className: "el-enrich-avatar", "data-size": "sm" }), h("span", { className: "el-enrich-skeleton", style: { width: "70%" } }), h("span", { className: "el-enrich-skeleton", style: { width: "50%" } }), h("span", null))))))
          : h("p", { className: "el-enrich-empty" }, teamList.state === "unavailable"
            ? "Team lookups appear here when Buzz is connected to your community."
            : "Nobody on your team has looked anyone up yet. Lookups appear here, newest first, with who looked them up."));
    // All: people and companies in one list, newest first (lookups in flight stay on top), each with a kind marker.
    const showAll = kind === "all";
    const historyRows = showAll ? [...entries, ...companyEntries].sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0)) : entries;
    const historyCount = pendingRows.length + historyRows.length;
    const kindFilter = h("div", { className: "el-enrich-segmented", role: "group", "aria-label": "All, people or companies", "data-kind-filter": "" },
      HISTORY_KINDS.map(([id, label]) => h("button", { key: id, type: "button", "data-kind": id, "aria-pressed": kind === id ? "true" : "false", onClick: () => setKind(id) }, label)));
    const companyHead = h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
      h("span", null), h("span", null, "Name"), h("span", null, "Website · industry"),
      h("span", { className: "el-enrich-col-wide" }, "Size"), h("span", { className: "el-enrich-col-wide" }, "Location"), h("span", { className: "el-enrich-time" }, ""));
    const companySection = h("section", { "aria-label": "Companies" },
      found ? h("div", { "data-company-results": "" },
        h("div", { className: "el-enrich-caption" },
          h("h2", null, `Results for ${found.query.label}`),
          h("p", { className: "el-enrich-hint", "aria-live": "polite" }, found.state === "loading" ? "Searching…" : found.state === "error" ? found.error
            : found.companies.length ? (found.query.domain ? "Exact website match first · no credits used" : "No credits used")
            : found.query.domain ? `No company with the website ${found.query.domain} was found.` : `No company named ${found.query.name} was found.`)),
        found.companies.length ? h("div", { className: "el-enrich-table" }, companyHead,
          h("ul", { className: "el-enrich-list" }, found.companies.map((item, i) => h(CompanyRow, { key: `${companyEntryKey(item)}:${i}`, company: item, current: selected === companyEntryKey(item), onOpen: () => openCompany(item) })))) : null) : null,
      h("div", { className: "el-enrich-caption" },
        h("h2", null, companyEntries.length ? `History · ${companyEntries.length}` : "History"), kindFilter,
        h("p", { className: "el-enrich-hint", "data-invalid": invalid ? "" : undefined, "aria-live": "polite" }, hint)),
      companyEntries.length
        ? h("div", { className: "el-enrich-table" }, companyHead,
          h("ul", { className: "el-enrich-list" }, companyEntries.map((entry) => h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key) }))))
        : h("p", { className: "el-enrich-empty" }, "Companies you open appear here, newest first. Company searches use no credits and are not shared with your team."));
    const browse = h("div", { "data-el-enrich": "" }, h("div", { className: "el-enrich-page" },
      h("header", { className: "el-enrich-head" }, h("h1", { className: "el-enrich-brand" },
        h("svg", { viewBox: "0 0 330 60", role: "img", "aria-label": "Enrich Layer" }, LOGOTYPE_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))))),
      apiKey ? null : h(KeyCard, { onSaved: () => inputRef.current?.focus?.() }),
      // One toolbar row: the search field (icon inside, Enter looks up, × clears), Look up, then Settings.
      h("div", { className: "el-enrich-toolbar" },
        h("form", { role: "search", onSubmit: submit },
          h("label", { className: "el-enrich-search" },
            h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
              h("circle", { cx: 11, cy: 11, r: 7 }), h("path", { d: "m20 20-3.5-3.5" })),
            h("input", { ref: inputRef, type: "search", value: query, disabled: !apiKey, enterKeyHint: "search", placeholder: "Look up a person by work email or profile URL, or a company by name or website", "aria-label": "Work email, profile URL, company name or website",
              "aria-invalid": invalid ? "true" : undefined, onChange: (event) => { setQuery(event.target.value); setProblem(""); } }),
            query ? h("button", { type: "button", className: "el-enrich-clear", "aria-label": "Clear", title: "Clear",
              onClick: () => { setQuery(""); setProblem(""); inputRef.current?.focus?.(); } },
              h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", "aria-hidden": "true" }, h("path", { d: "M4.5 4.5l7 7M11.5 4.5l-7 7" }))) : null),
          h("button", { type: "submit", className: "el-enrich-button", "data-variant": "prominent", disabled: !apiKey || !parsed || Boolean(parsed.error) }, "Look up"),
          // Private: the next lookup stays in the Personal history and is not shared; the switch then goes back off.
          // Space and Enter toggle it here (default prevented, so the button's own click does not toggle it back).
          teamSharing && h("button", { type: "button", role: "switch", className: "el-enrich-switch", "data-private-toggle": "", "aria-checked": isPrivate ? "true" : "false",
            title: "Private: the next lookup is saved to your history only, not shared with your team", onClick: () => setPrivate(!isPrivate),
            onKeyDown: (event) => {
              if (event.key !== " " && event.key !== "Enter") return;
              event.preventDefault();
              if (!event.repeat) setPrivate(!isPrivate);
            },
            onKeyUp: (event) => { if (event.key === " ") event.preventDefault(); } },
            "Private", h("span", { className: "el-enrich-switch-track", "aria-hidden": "true" }, h("span", { className: "el-enrich-switch-thumb" })))),
        h("div", { className: "el-enrich-segmented", role: "group", "aria-label": "Whose lookups" },
          [["personal", "Personal"], ["team", "Team"]].map(([id, label]) => h("button", { key: id, type: "button", "data-view": id, "aria-pressed": view === id ? "true" : "false", onClick: () => setView(id) }, label))),
        apiKey ? h(SettingsMenu, { hasHistory: shown > 0 }) : null),
      view === "team" ? teamSection : kind === "companies" ? companySection : h("section", { "aria-label": "Lookup history" },
        h("div", { className: "el-enrich-caption" },
          h("h2", null, historyCount ? `History · ${historyCount}` : "History"), kindFilter,
          h("p", { className: "el-enrich-hint", "data-invalid": invalid ? "" : undefined, "aria-live": "polite" }, status)),
        historyCount
          ? h("div", { className: "el-enrich-table" },
            h("div", { className: "el-enrich-list-head", "aria-hidden": "true" },
              h("span", null), h("span", null, "Name"), h("span", null, showAll ? "Title or website" : "Title"),
              h("span", { className: "el-enrich-col-wide" }, showAll ? "Company or size" : "Company"), h("span", { className: "el-enrich-col-wide" }, showAll ? "Profile, email or location" : "Profile or email"),
              h("span", { className: "el-enrich-time" }, "Looked up")),
            h("ul", { className: "el-enrich-list" },
              pendingRows.map((lookup) => h(HistoryRow, { key: lookup.identifier.key, entry: teamProfiles.get(lookup.identifier.key)?.entry ?? null, lookup, identifier: lookup.identifier, current: selected === lookup.identifier.key, open, apiKey, marked: showAll })),
              historyRows.map((entry) => (entry.key.startsWith("company:")
                ? h(CompanyRow, { key: entry.key, company: entry.company, at: entry.at, current: selected === entry.key, onOpen: () => open(entry.key), marked: true })
                : h(HistoryRow, { key: entry.key, entry: entry.profile ? entry : null, lookup: lookupState(entry.key, entry), identifier: entry, current: selected === entry.key, open, apiKey, marked: showAll })))))
          : h("p", { className: "el-enrich-empty" }, showAll
            ? "People and companies you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too."
            : "People you look up appear here, newest first. Ask your Buzz agent to \"enrich this contact\" and its lookups appear here too."))));
    if (!canPanel || !tabs.length) return h("div", { style: { height: "100%", overflow: "auto" } }, browse);
    // Buzz's own panel workspace beside the history: its tabs, Close and resize handle (the width is remembered
    // per community by useSplit). Narrow panes show the panel over the list.
    const labelFor = (key) => (key.startsWith("company:") ? companyHistory.get(key)?.company.name ?? key.slice(8) : personLabel(key, entries));
    return h("div", { ref: split.ref, className: "el-enrich-split", "data-panel-open": "" },
      browse,
      h("aside", { className: "el-enrich-panel", "aria-label": "Enrich Layer profile" },
        split.handle,
        h(panelUi.Workspace, {
          label: "Enrich Layer profiles",
          value: tab ?? tabs.at(-1),
          select: setTab,
          items: tabs.map((key) => ({ id: key, label: labelFor(key), content: h(key.startsWith("company:") ? CompanyDetail : Detail, { key, entryKey: key }), close: () => close(key) })),
        })));
  }

  // ---- Enrich buttons under messages ----
  // Buzz's message accessory (conversation.registerAccessory, placement "message"; upstream
  // src/features/conversation/contracts.ts ComposerAccessory) draws them beside the message's reactions. Nothing is looked up until a click; a click opens the person in Enrich Layer's panel beside the
  // conversation (ctx.panels.requestOpen, else the accessory's own open), else on the Enrich Layer page.

  // The viewer's own email addresses, from their Buzz profile, read once per session and only for a message with an email.
  let ownEmails = null;
  let ownEmailsRead = null;
  let ownVersion = 0;
  const ownListeners = new Set();
  const subscribeOwn = (listener) => { ownListeners.add(listener); return () => ownListeners.delete(listener); };
  function readOwnEmails() {
    if (ownEmails || ownEmailsRead) return;
    const settle = (emails) => { ownEmails = emails; ownVersion += 1; for (const listener of [...ownListeners]) listener(); };
    const session = relaySession();
    const viewer = session?.viewer;
    const read = typeof session?.read === "function" ? session.read : session?.readRemote;
    if (!HEX64.test(viewer ?? "") || typeof read !== "function") { settle(new Set()); return; }
    let timer;
    ownEmailsRead = Promise.race([
      Promise.resolve().then(() => read.call(session, [{ kinds: [0], authors: [viewer], limit: 1 }])).then((events) => ownEmailsFrom(events, viewer), () => new Set()),
      new Promise((resolve) => { timer = setTimeout(() => resolve(new Set()), 2_000); }),
    ]).then((emails) => { clearTimeout(timer); settle(emails); });
  }

  /** Opens one person beside the conversation, else on the Enrich Layer page with that person selected. Never throws. */
  function openPerson(key, { channelId, threadRootId, open }) {
    const target = personPanelTarget(key);
    try { if (channelId && ctx.panels?.requestOpen?.({ target, channelId, ...(threadRootId ? { rootId: threadRootId } : {}) })) return; } catch {}
    try { if (open?.(target)) return; } catch {}
    try {
      Promise.resolve(ctx.navigation?.open?.({ version: 1, kind: "plugin", pluginId: "enrichlayer.enrich", pageId: "enrich", params: { person: key } })).catch(() => {});
    } catch {}
  }

  /**
   * One message's button for one person. Idle, looking up and failed: the Enrich glyph alone, as small as Buzz's add
   * reaction button, named in its label and tooltip (Enrich <identifier>, Looking up <identifier>, Retry <identifier>).
   * Someone already looked up (Personal history, or the team's copy opened this session): a small Open enrichment, with
   * the person's name in the tooltip, from the first frame; an older copy is asked again behind it, never shown as looking.
   */
  function MessageButton({ identifier, place }) {
    const entries = useHistory();
    useTeam();
    const [clicked, setClicked] = useState(false);
    const stored = entries.find((item) => item.key === identifier.key);
    const entry = (stored?.profile ? stored : null) ?? teamProfiles.get(identifier.key)?.entry ?? null;
    const lookupNow = lookupState(identifier.key, stored);
    const state = lookupNow?.state;
    const shown = entry ? "done" : !clicked ? "idle" : state === "error" ? "failed" : "looking";
    const name = entry ? profileSummary(entry.profile, entry).name : "";
    const label = shown === "done" ? `Open enrichment for ${name}` : shown === "looking" ? `Looking up ${identifier.label}`
      : shown === "failed" ? `Retry ${identifier.label}` : `Enrich ${identifier.label}`;
    const title = shown === "done" ? name
      : shown === "failed" ? `Retry ${identifier.label}: ${(ERROR_STATES[lookupNow?.error?.kind] ?? ERROR_STATES.service).title}` : label;
    function click(event) {
      event.stopPropagation();
      setClicked(true);
      // A normal lookup: the Personal history, then the team's shared lookups, then Enrich Layer (saved and shared).
      if (state !== "loading") lookup(identifier, { via: "page", background: true }).catch(() => {}); // the button and the panel show a failure
      openPerson(identifier.key, place);
    }
    return h("button", { type: "button", "data-state": shown, "aria-busy": shown === "looking" ? "true" : undefined, "aria-label": label, title, onClick: click },
      h("svg", { viewBox: "0 0 60 60", fill: "currentColor", "aria-hidden": "true" }, LOGOMARK_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))),
      shown === "done" ? h("span", null, "Open enrichment") : null);
  }

  /** One message's button for one company website: the Enrich glyph, "Look up <domain>"; opens the company (no credits). */
  function CompanyButton({ website, place }) {
    const companies = useCompanies();
    const entry = companies.find((item) => item.key === website.key);
    const label = entry ? `Open ${entry.company.name}` : `Look up ${website.label}`;
    return h("button", { type: "button", "data-state": entry ? "done" : "idle", "data-company-button": website.domain, "aria-label": label, title: label,
      onClick: (event) => { event.stopPropagation(); openPerson(website.key, place); } },
      h("svg", { viewBox: "0 0 60 60", fill: "currentColor", "aria-hidden": "true" }, LOGOMARK_PATHS.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))));
  }

  function MessageButtons({ message, channelId, threadRootId, open }) {
    const apiKey = useKey();
    useSyncExternalStore(subscribeOwn, () => ownVersion);
    const skipped = !message || message.diff || message.agentEnvelope || message.audience === "agents" || message.pluginRequest;
    const text = skipped ? "" : message.forward?.note ?? message.content;
    const identifiers = React.useMemo(() => (apiKey ? messageIdentifiers(text, { ownEmails }) : []), [apiKey, text, ownVersion]);
    const websites = React.useMemo(() => (apiKey ? messageWebsites(text) : []), [apiKey, text]);
    const hasEmail = identifiers.some((identifier) => identifier.kind === "email");
    useEffect(() => { if (hasEmail) readOwnEmails(); }, [hasEmail]);
    // An email waits for the viewer's own addresses (once a session), so their own never flashes up.
    if ((!identifiers.length && !websites.length) || (hasEmail && !ownEmails)) return null;
    const place = { channelId, threadRootId, open };
    return h("div", { "data-el-enrich-message": "", role: "group", "aria-label": "Enrich Layer" },
      identifiers.map((identifier) => h(MessageButton, { key: identifier.key, identifier, place })),
      websites.map((website) => h(CompanyButton, { key: website.key, website, place })));
  }
  /** A failure while drawing the buttons leaves the message as Buzz drew it. */
  class MessageButtonsBoundary extends React.Component {
    constructor(props) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() {}
    render() { return this.state.failed ? null : h(MessageButtons, this.props); }
  }
  function EnrichMessageAccessory(props) {
    return h(MessageButtonsBoundary, props);
  }

  /** One person in Buzz's panel beside the conversation, named by their profile once it is there. */
  const useTabTitle = (() => { try { return typeof ctx.panels?.useTabTitle === "function" ? ctx.panels.useTabTitle : null; } catch { return null; } })();
  function PersonPanel({ target }) {
    const key = personKey(target);
    const company = key ? null : companyKey(target);
    const entries = useHistory();
    const companies = useCompanies();
    useTeam();
    useTabTitle?.(key ? personLabel(key, entries) : company ? companies.find((item) => item.key === company)?.company.name ?? company.slice(8) : "Enrich Layer");
    if (company) return h(CompanyDetail, { entryKey: company });
    return key ? h(Detail, { entryKey: key })
      : h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This link does not name a person."));
  }

  try {
    ctx.conversation?.registerAccessory?.({ id: "enrich-people", title: "Enrich Layer", placement: "message", component: EnrichMessageAccessory });
  } catch {}
  try {
    ctx.panels?.register?.({ id: "person", title: "Enrich Layer", matches: (target) => (personKey(target) !== null || companyKey(target) !== null) && String(target).startsWith(PERSON_PANEL_PREFIX), component: PersonPanel });
  } catch {}

  ctx.pages.register({
    id: "enrich",
    title: "Enrich Layer",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => personKey(params?.person) !== null || companyKey(params?.person) !== null },
    component: EnrichPage,
  });
}
