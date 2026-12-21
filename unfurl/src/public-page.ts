// The client and the Worker both check every destination. This file has no runtime dependencies.
export const PREVIEW_HOST = "buzz-product-preview.verticalint-cloudflare.workers.dev";

const PRIVATE = /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|arpa|localdomain|svc|consul|ts\.net|test|example|invalid|onion|localnet|private|alt)$/i;
const ACCOUNT = /(?:^|\.)(?:linear\.app|intercom\.(?:com|io)|buzz\.xyz|cloudflareaccess\.com|accounts\.google\.com|login\.microsoftonline\.com|docs\.google\.com|drive\.google\.com|slack\.com|sharepoint\.com)$/i;
const SECRET_PATH = /(?:^|\/)(?:auth|oauth2?|login|log-in|sign-?in|sign-?out|logout|sso|reset(?:-password)?|password|magic-link|invites?|unsubscribe|verify|callback|checkout|session|token|api-key|webhooks?)(?:[./;_-]|$)/i;
const SECRET_KEY = /(?:token|secret|key|pass|auth|sig(?:nature)?|credential|session|jwt|code|nonce|ticket|saml|assertion|email|redirect|returnurl|^state$|^expires$|^x-amz|^x-goog|^sas$|^policy$)/i;

function publicHost(host: string): boolean {
  return host.length <= 253 && /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*$/i.test(host) &&
    !PRIVATE.test(host) && host !== PREVIEW_HOST;
}

/** Only send a public HTTPS page, without userinfo, fragments, signed URLs or account actions.
 * Buzz and the deployed Worker separately enforce public IPs when making the connection. */
export function shareablePage(value: string, base?: string): URL | null {
  try {
    const url = new URL(value, base);
    url.hash = "";
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !publicHost(url.hostname) || ACCOUNT.test(url.hostname) || url.href.length > 2048) return null;
    const path = decodeURIComponent(url.pathname);
    if (SECRET_PATH.test(path) || /(?:^|[;?&])[^=]*?(?:token|session|secret|key|sig)=/i.test(path) || /[\\@\u0000-\u001f]|%[a-f0-9]{2}/i.test(path) ||
        /(?:^|\/)[\w-]{40,}(?:\/|$)/.test(path) && /[A-Za-z0-9_]{32,}/.test(path)) return null;
    for (const [name, data] of url.searchParams) {
      if (SECRET_KEY.test(name) || /[@%]/.test(name) || /[@%]|:\/\/|[a-zA-Z0-9_-]{48,}/.test(data)) return null;
    }
    return url;
  } catch {
    return null;
  }
}
