// ---------------------------------------------------------------------------------------------------------------
// Identifiers

import type { Identifier, MessageWebsite, ParsedCompanyQuery, ParsedIdentifier, RelayEventLike } from "./types";
import { isObject } from "./standard/json";

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
/** A public profile handle: letters (any script), digits, hyphens and underscores, 3-100 characters. */
const PROFILE_NAME = /^[\p{L}\p{N}][\p{L}\p{N}_-]{2,99}$/u;
/** A profile URL: any host, a path of /in/<handle> (optionally ending in /), any query or fragment. */
const PROFILE_URL = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)\/in\/([^/?#\s]+)\/?(?:[?#]\S*)?$/i;

/**
 * What someone typed or pasted, without what surrounds it: spaces, one pair of <>, (), [], {} or quotes around it,
 * and sentence punctuation or dots after it ("<https://acme.com>", "(acme.com).", "acme.com." → "acme.com").
 */
export function unwrapInput(input: unknown): string {
  let text = typeof input === "string" ? input.trim() : "";
  const pairs: Record<string, string> = { "<": ">", "(": ")", "[": "]", "{": "}", "\"": "\"", "'": "'", "\u201c": "\u201d", "\u2018": "\u2019" };
  for (let round = 0; round < 3; round++) {
    const before = text;
    text = text.replace(/[.,;:!?\u2026]+$/u, "").trim();
    if (text.length > 1 && pairs[text[0]] === text.at(-1)) text = text.slice(1, -1).trim();
    else if (text.length > 1 && Object.values(pairs).includes(text[text.length - 1])
      && !text.slice(0, -1).includes(String(Object.keys(pairs).find((open) => pairs[open] === text.at(-1))))) text = text.slice(0, -1).trim(); // "acme.com)"
    else if (text.length > 1 && pairs[text[0]] && !text.slice(1).includes(pairs[text[0]])) text = text.slice(1).trim(); // "(acme.com"
    if (text === before) break;
  }
  return text;
}

/**
 * What a person typed, as one Enrich Layer identifier: { kind: "profile" | "email", value, key, label } or
 * { error }. value is what the API is sent (the profile URL as pasted, or the email); key is the history's dedupe
 * key (profile:<handle> or email:<address>, lower case, so the same person typed two ways is one entry); label is
 * what the page shows (the handle, or the email).
 */
export function parseIdentifier(input: unknown): ParsedIdentifier {
  const text = unwrapInput(input);
  if (!text) return { error: "Enter a work email or a profile URL." };
  if (text.length > 320) return { error: "That is too long for a profile URL or an email address." };
  const mail = /^mailto:/i.test(text) ? text.replace(/^mailto:/i, "").replace(/[?#].*$/, "") : text;
  if (mail.includes("@") && !/\/in\//i.test(mail)) {
    if (!EMAIL.test(mail)) return { error: "That does not look like an email address." };
    const email = mail.toLowerCase();
    return { kind: "email", value: email, key: `email:${email}`, label: email };
  }
  const url = PROFILE_URL.exec(text);
  if (!url) return { error: "Enter a work email or a profile URL (one whose path is /in/<name>)." };
  let name: string;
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
const MESSAGE_TOKEN = /(?<![\w.@-])((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\/in\/[^\s<>()[\]{}"'`|\\]+)|((?:https?:\/\/|www\.)[^\s<>]+)|([a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi;

/**
 * The people a message names, for its Enrich buttons: parseIdentifier results for its email addresses and profile
 * links, in text order, deduped by key, at most MESSAGE_MAX_IDENTIFIERS. Code blocks and inline code, other links
 * and the viewer's own addresses (ownEmails, lower case) are skipped.
 */
export function messageIdentifiers(text: unknown, { ownEmails }: { ownEmails?: ReadonlySet<string> | null } = {}): Identifier[] {
  if (typeof text !== "string" || !text) return [];
  const prose = text.slice(0, MESSAGE_SCAN_CHARS).replace(MESSAGE_CODE, " ");
  if (!/@|\/in\//i.test(prose)) return [];
  const found: Identifier[] = [];
  for (const match of prose.matchAll(MESSAGE_TOKEN)) {
    const raw = match[1] ?? match[3];
    if (!raw) continue;
    const identifier = parseIdentifier(raw.replace(/[.,;:!?'"*_~]+$/, ""));
    if (identifier.error !== undefined || found.some((item) => item.key === identifier.key)) continue;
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
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.com", "msn.com", "yahoo.com", "yahoo.co.uk", "yahoo.co.jp", "ymail.com", "icloud.com",
  "me.com", "mac.com", "aol.com", "proton.me", "pm.me", "protonmail.com", "tutanota.com", "fastmail.com", "hey.com", "zoho.com", "mail.com", "gmx.com", "gmx.net", "gmx.de",
  "web.de", "yandex.com", "yandex.ru", "mail.ru", "qq.com", "163.com", "126.com", "naver.com", "comcast.net", "verizon.net", "att.net", "sbcglobal.net",
  "docs.google.com", "drive.google.com",
];

/** "acme.com" for a website: a host, a URL or an address with a dot; lower case, without www.; null otherwise. */
export function websiteDomain(input: unknown): string | null {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text || /[\s@]/.test(text) || !/\./.test(text)) return null;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port && !/^https?:\/\//i.test(text)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(host) ? host : null;
}

/** Second-level labels under a two-letter country code that are part of the suffix (acme.co.uk, acme.com.au). */
const SECOND_LEVEL = /^(?:co|com|net|org|gov|edu|ac|ltd|plc|or|ne|go|gob|mil|nic|sch|nom|biz|info|gen|firm|in)$/;
/** The registrable domain of a host, its company's own name under the suffix: app.acme.com → acme.com, shop.acme.co.uk → acme.co.uk. */
export function registrableDomain(domain: string): string;
export function registrableDomain(domain: unknown): string | null;
export function registrableDomain(domain: unknown): string | null {
  const labels = typeof domain === "string" ? domain.split(".") : [];
  if (labels.length < 2) return typeof domain === "string" ? domain : null;
  const suffix = labels.length > 2 && /^[a-z]{2}$/.test(labels.at(-1) ?? "") && SECOND_LEVEL.test(labels.at(-2) ?? "") ? 2 : 1;
  return labels.slice(-(suffix + 1)).join(".");
}

/** Whether a domain is a company website (not on NOT_COMPANY_SITES, itself or as a subdomain). */
export function isCompanySite(domain: unknown): domain is string {
  return typeof domain === "string" && !NOT_COMPANY_SITES.some((site) => domain === site || domain.endsWith(`.${site}`));
}

/**
 * What a company search for one input asks for: { name, domain, key, label } or { error }. A website (acme.com,
 * www.acme.com/about) searches by its main name (acme) and keeps the results with that domain; anything else is a
 * company name. key is the history's key: company:<domain>, or company:<name> for a name.
 */
export function parseCompanyQuery(input: unknown): ParsedCompanyQuery {
  const text = unwrapInput(input);
  if (!text) return { error: "Enter a company name or website." };
  if (text.length > 200) return { error: "That is too long for a company name or website." };
  if (/@/.test(text) || /\/in\//i.test(text)) return { error: "That is a person, not a company." };
  if (!/[\p{L}\p{N}]/u.test(text)) return { error: "Enter a company name or website." };
  const linked = /^(?:https?:\/\/|www\.)/i.test(text);
  const domain = /\s/.test(text) || !/\.[\p{L}\p{N}-]{2,}(?:[/:?#]|$)/iu.test(text) ? null : websiteDomain(text);
  if (linked && !domain) return { error: "That link has no website address in it. Enter a website such as acme.com, or a company name." };
  if (domain) {
    // The main name: the label before the suffix of the registrable domain (acme.co.uk → acme; app.acme.com → acme).
    const registrable = registrableDomain(domain);
    return { name: registrable.split(".")[0], domain, ...(registrable !== domain ? { registrable } : {}), key: `company:${domain}`, label: domain };
  }
  const name = text.replace(/\s+/g, " ");
  return { name, domain: null, key: `company:${name.toLowerCase()}`, label: name };
}

/**
 * The companies a message names, for its Enrich links: { key, domain, label } in text order, deduped, at most
 * MESSAGE_MAX_IDENTIFIERS. A company is a website it links to (https://, http:// or www., as Buzz links them), or the
 * domain of an email address in it (jane@acme.com → acme.com), except the viewer's own addresses and their domains
 * (ownEmails, lower case). Profile links, code and NOT_COMPANY_SITES (social and platform sites, free email providers) are skipped.
 * emails: false keeps only linked websites (the message accessory offers an email's company in the person's panel).
 */
export function messageWebsites(text: unknown, { ownEmails, emails = true }: { ownEmails?: ReadonlySet<string> | null; emails?: boolean } = {}): MessageWebsite[] {
  if (typeof text !== "string" || !/https?:\/\/|www\.|@/i.test(text)) return [];
  const prose = text.slice(0, MESSAGE_SCAN_CHARS).replace(MESSAGE_CODE, " ");
  const found: MessageWebsite[] = [];
  for (const match of prose.matchAll(MESSAGE_TOKEN)) {
    let domain: string | null = null;
    if (match[2]) domain = websiteDomain(unwrapInput(match[2].replace(/[.,;:!?'"*_~)\]}]+$/, "")));
    else if (match[3] && emails) {
      const email = parseIdentifier(match[3]);
      if (email.kind !== "email" || ownEmails?.has(email.value)) continue;
      domain = websiteDomain(email.value.split("@")[1]);
      // The viewer's own company (the domain of their own address) is not offered for a colleague's address.
      if ([...(ownEmails ?? [])].some((own) => own.split("@")[1] === domain)) continue;
    }
    if (!domain || !isCompanySite(domain) || found.some((item) => item.domain === domain)) continue;
    found.push({ key: `company:${domain}`, domain, label: domain });
    if (found.length === MESSAGE_MAX_IDENTIFIERS) break;
  }
  return found;
}

/** The viewer's own email addresses (lower case) from their newest Buzz profile (kind 0 `email`, or `nip05` shaped as one). */
export function ownEmailsFrom(events: readonly (RelayEventLike | null | undefined)[] | null | undefined, viewer: string | null | undefined): Set<string> {
  const latest = (events ?? []).filter((event): event is RelayEventLike => event?.kind === 0 && event.pubkey === viewer)
    .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0))[0];
  let body: unknown = null;
  try { body = JSON.parse(latest?.content ?? "null"); } catch {}
  const emails = new Set<string>();
  for (const value of isObject(body) ? [body.email, body.nip05] : []) {
    const parsed = typeof value === "string" && !value.startsWith("_@") ? parseIdentifier(value) : null;
    if (parsed?.kind === "email") emails.add(parsed.value);
  }
  return emails;
}

/** A Buzz panel target for one person (an identifier key), opened beside the conversation. */
/**
 * A profile lookup is shown by its handle only (profile:<handle>), never the URL it was looked up with: entries saved
 * before 1.7.0 kept the whole URL as their label. Other kinds are unchanged.
 */
export function withHandleLabel<T extends { kind?: unknown; key?: unknown; label?: unknown } | null | undefined>(entry: T): T {
  if (entry?.kind !== "profile" || typeof entry.key !== "string" || !entry.key.startsWith("profile:")) return entry;
  const handle = entry.key.slice("profile:".length);
  return entry.label === handle ? entry : { ...entry, label: handle };
}
export const PERSON_PANEL_PREFIX = "enrichlayer.enrich:person:";
export function personPanelTarget(key: string): string {
  return PERSON_PANEL_PREFIX + key;
}
/** The identifier key a person's panel target or page route names, or null. */
export function personKey(value: unknown): string | null {
  const key = typeof value === "string" && value.startsWith(PERSON_PANEL_PREFIX) ? value.slice(PERSON_PANEL_PREFIX.length) : value;
  if (typeof key !== "string") return null;
  const match = /^(profile|email):(.+)$/.exec(key);
  if (match?.[1] === "profile") return PROFILE_NAME.test(match[2]) && match[2] === match[2].toLowerCase() ? key : null;
  const parsed = match ? parseIdentifier(match[2]) : null;
  return parsed && !parsed.error && parsed.key === key ? key : null;
}
/**
 * What a web link in a message can be looked up as, for its link menu: a profile-path URL's person key, else a company
 * website's company:<domain> (not social and platform sites, as the message buttons), else null.
 */
export function webLinkKey(url: unknown): string | null {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url.trim())) return null;
  const person = parseIdentifier(url);
  if (!person.error && person.kind === "profile") return person.key;
  const domain = websiteDomain(url);
  return domain && isCompanySite(domain) ? `company:${domain}` : null;
}
/** The company key (company:<domain or name>) a panel target or page route names, or null. */
export function companyKey(value: unknown): string | null {
  const key = typeof value === "string" && value.startsWith(PERSON_PANEL_PREFIX) ? value.slice(PERSON_PANEL_PREFIX.length) : value;
  if (typeof key !== "string") return null;
  const match = /^company:(.+)$/.exec(key);
  const parsed = match ? parseCompanyQuery(match[1]) : null;
  return parsed && !parsed.error && parsed.key === key ? key : null;
}
