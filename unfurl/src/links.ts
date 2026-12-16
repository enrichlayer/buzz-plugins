import { MAX_URL } from "./constants";
import { postId } from "./x";

/**
 * Links that act when fetched (sign-in, magic-link, reset, verify, unsubscribe, invite) or carry a signature or
 * secret: no card is previewed for them, since every viewer's client would fetch them. A query key matches
 * (case-insensitive) when it is one of the short names, contains token, secret, signature, password or api_key
 * ("reset_password_token", "client_secret"), ends with otp, or ends with code after a one-time word
 * ("auth_code", "passcode", not "zip_code"); X-Amz-* and X-Goog-* match as prefixes. A path segment matches
 * when it is one of ONE_TIME_PATH's words, or starts or ends with one ("reset-password", "sign-in").
 * ONE_TIME_PATH_WITH_QUERY's words also name ordinary pages ("/wiki/OAuth", "nba.com/magic",
 * "/docs/authenticate/login"), so they match only when the link also carries a query string.
 */
const ONE_TIME_QUERY = new RegExp("^(?:code|key|sig|auth|session|sessionid|pwd|passwd|ticket|nonce|jwt|x-amz-.+|x-goog-.+)$" +
  "|token|secret|signature|password|api[_.-]?key|otp$" +
  "|(?:auth|access|verify|verification|confirm|confirmation|reset|otp|invite|invitation|activation|login|magic|security|pass)[_.-]?code$", "i");
const ONE_TIME_PATH = new Set(["reset", "verify", "verification", "confirm", "confirmation", "unsubscribe", "magiclink",
  "invite", "invites", "invitation", "invitations", "signin", "logon", "activate", "activation", "sso", "otp"]);
const ONE_TIME_PATH_WITH_QUERY = new Set(["login", "oauth", "oauth2", "callback", "magic"]);
/** Query parameters that only track where a link was shared; the same page with or without them is one entry. */
const TRACKING_PARAM = /^(?:utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|twclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|si|ref_src)$/i;
/** Names that resolve only inside a network: the host refuses private addresses, but a name on a VPN can resolve publicly. */
const LOCAL_NAME = /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|home\.arpa|test|example|invalid|onion)$/i;
/**
 * Sites whose card another plugin draws, which get no page card: a Linear issue's card needs a Linear account, so it is
 * the Linear plugin's (el-unfurl draws only the link's short name and mark); Linear's pages are behind a sign-in anyway.
 */
const OWNED_BY_A_PLUGIN = /(?:^|\.)linear\.app$/i;
/** Links to files rather than pages: no head to read. */
const FILE_PATH = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?|heic|pdf|zip|gz|tgz|bz2|xz|7z|rar|dmg|pkg|exe|msi|deb|rpm|apk|mp[34]|m4[av]|mov|webm|mkv|avi|wav|ogg|flac|csv|json|xml|txt|wasm)$/i;

/** `value` (resolved against `base`) as an https URL on a public name, or null. Every hop is checked here. */
export function publicUrl(value: unknown, base?: string): URL | null {
  if (typeof value !== "string" || !value || value.length > MAX_URL) return null;
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  const name = url.hostname.replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      !name.includes(".") || LOCAL_NAME.test(name) || /^[\d.]+$/.test(name) || name.startsWith("[") ||
      url.href.length > MAX_URL) return null;
  return url;
}

/** The cache key and the address asked: https, public name, no fragment, no tracking parameters. */
export function normalisePageUrl(value: unknown): string | null {
  const url = publicUrl(value);
  if (!url) return null;
  url.hash = "";
  const tracking = [...url.searchParams.keys()].filter(name => TRACKING_PARAM.test(name));
  if (tracking.length) {
    for (const name of tracking) url.searchParams.delete(name);
    if (![...url.searchParams.keys()].length) url.search = "";
  }
  return url.href.length <= MAX_URL ? url.href : null;
}

/** The video ID of a YouTube watch, short, live or embed link, or null. */
export function youtubeId(value: unknown): string | null {
  const url = publicUrl(value);
  if (!url) return null;
  const name = url.hostname.replace(/^(?:www|m|music)\./, "");
  const id = name === "youtu.be" ? url.pathname.slice(1)
    : name === "youtube.com" || name === "youtube-nocookie.com"
      ? url.pathname === "/watch" ? url.searchParams.get("v") : /^\/(?:shorts|live|embed)\/([\w-]+)\/?$/.exec(url.pathname)?.[1]
      : null;
  return typeof id === "string" && /^[\w-]{11}$/.test(id) ? id : null;
}

/** Whether `url` (a URL) looks like a one-time or signed link: see ONE_TIME_QUERY and ONE_TIME_PATH. */
export function oneTimeLink(url: URL): boolean {
  if ([...url.searchParams.keys()].some(name => ONE_TIME_QUERY.test(name))) return true;
  const words = url.search ? [ONE_TIME_PATH, ONE_TIME_PATH_WITH_QUERY] : [ONE_TIME_PATH];
  return url.pathname.split("/").some(segment => {
    let parts;
    try {
      parts = decodeURIComponent(segment).toLowerCase().split(/[-_.+]+/).filter(Boolean);
    } catch {
      return true;
    }
    return parts.length > 0 && [parts[0], parts.at(-1), parts.join("")].some(part => words.some(set => part !== undefined && set.has(part)));
  });
}

/** Whether the generic card may preview `value`: an https page on a public name that is not an X post, a one-time link or a site whose card another plugin draws (Linear). */
export function previewsPage(value: unknown): boolean {
  if (postId(value) !== null) return false;
  const key = normalisePageUrl(value);
  if (key === null) return false;
  const url = new URL(key);
  return !FILE_PATH.test(url.pathname) && !oneTimeLink(url) && !OWNED_BY_A_PLUGIN.test(url.hostname);
}

/** The key a site's icon is remembered under: `https://<host>/`, or null. */
export function siteKey(value: unknown): string | null {
  const url = publicUrl(value);
  return url ? url.origin + "/" : null;
}
