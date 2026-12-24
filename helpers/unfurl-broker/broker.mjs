#!/usr/bin/env node
// Generic authenticated unfurl broker helper for el-unfurl (`enrichlayer-unfurl-broker`).
//
// Reads user-configured broker rules from `~/.config/el-unfurl/brokers.json` (or
// `EL_UNFURL_BROKERS_CONFIG`). Credentials stay strictly inside this helper and
// are sent only to the configured HTTPS broker. Optional local title reads use separate
// Access environment variables on exact, explicitly approved origins and paths.
//
// A broker rule may carry a bearer token and/or named request headers (for a broker
// behind an access proxy, e.g. `CF-Access-Client-Id` / `CF-Access-Client-Secret`).
// Each value comes from an environment variable or from this 0600 config file; a
// value is never printed, never put in an error and never sent after a redirect.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_URL = 2048;
const MAX_TITLE = 200;
const MAX_SUBTITLE = 300;
const MAX_LABEL = 64;
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_HEADERS = 8;
const MAX_HEADER_VALUE = 4096;
const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
/** A header name is a short token starting with a letter: letters, digits and hyphens only. */
const HEADER_NAME = /^[a-z][a-z0-9-]{0,63}$/;
/** Headers the request itself owns, or that change where or how it is sent. Never configurable. */
const REFUSED_HEADERS = new Set([
  "accept", "accept-encoding", "authorization", "connection", "content-encoding", "content-length", "content-type",
  "cookie", "cookie2", "expect", "forwarded", "host", "keep-alive", "origin", "referer", "set-cookie", "te", "trailer",
  "transfer-encoding", "upgrade", "user-agent", "via",
]);
const REFUSED_HEADER_PREFIXES = ["proxy-", "sec-", "x-forwarded-", "x-http-method"];

/** The lower-case form of a header name a broker rule may set, or null when it is refused. */
export function normalizeHeaderName(name) {
  if (typeof name !== "string") return null;
  const lower = name.toLowerCase();
  if (!HEADER_NAME.test(lower) || REFUSED_HEADERS.has(lower)) return null;
  if (REFUSED_HEADER_PREFIXES.some(prefix => lower.startsWith(prefix))) return null;
  return lower;
}

/** A credential as one visible-ASCII header value, or "" when it is absent or could not be sent safely. */
function headerValue(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_HEADER_VALUE && /^[\x20-\x7e]+$/.test(trimmed) ? trimmed : "";
}

export function defaultConfigPath() {
  return process.env.EL_UNFURL_BROKERS_CONFIG || join(homedir(), ".config", "el-unfurl", "brokers.json");
}

/** Untrusted text as one clean line, stripping control and bidi-override characters. */
export function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Normalize a hostname pattern (`*.example.com` or `crm.example.com`). Returns null if invalid. */
export function normalizeHostPattern(pattern) {
  if (typeof pattern !== "string") return null;
  const trimmed = pattern.trim().toLowerCase().replace(/\.$/, "");
  if (!trimmed || trimmed.length > 253) return null;
  if (trimmed.startsWith("*.")) {
    const base = trimmed.slice(2);
    if (!base.includes(".") || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(base)) return null;
    return `*.${base}`;
  }
  if (!trimmed.includes(".") || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(trimmed)) return null;
  return trimmed;
}

/** True when `hostname` matches a normalized `hostPattern` (`exact` or `*.suffix`). */
export function hostMatchesPattern(hostname, pattern) {
  const host = String(hostname || "").trim().toLowerCase().replace(/\.$/, "");
  const norm = normalizeHostPattern(pattern);
  if (!host || !norm) return false;
  if (norm.startsWith("*.")) {
    const suffix = norm.slice(1); // ".example.com"
    return host.endsWith(suffix) && host.length > suffix.length;
  }
  return host === norm;
}

/** Validate a target or broker HTTPS URL. Rejects credentials, non-HTTPS, and malformed URLs. */
export function parseHttpsUrl(raw, { allowLoopbackHttp = false } = {}) {
  if (typeof raw !== "string" || !raw || raw.length > MAX_URL) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const isLoopback = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (url.protocol === "https:") return url;
  if (allowLoopbackHttp && url.protocol === "http:" && isLoopback) return url;
  return null;
}

/**
 * Where one credential comes from: an environment variable (`env`) or the config file itself (`value`). Returns
 * `{ value, problem }`; `problem` names the source (never the value) when nothing usable is there.
 */
function readSecret(label, envName, inline, fileIsPrivate) {
  if (envName !== undefined) {
    if (typeof envName !== "string" || !ENV_NAME.test(envName)) return { value: "", problem: `${label}: its environment variable name is not valid` };
    const value = headerValue(process.env[envName]);
    return value ? { value } : { value: "", problem: `${label}: environment variable ${envName} is not set (or is not one line of plain text)` };
  }
  if (inline === undefined) return { value: "", problem: `${label}: no value or environment variable is configured` };
  if (!fileIsPrivate) return { value: "", problem: `${label}: a value kept in the config file needs the file to be private (chmod 600)` };
  const value = headerValue(inline);
  return value ? { value } : { value: "", problem: `${label}: the value in the config file is empty or is not one line of plain text` };
}

/**
 * A rule's `headers`: `{ "<Header-Name>": { "env": "VAR" } | { "value": "..." } }`. Returns `{ headers, missing }`
 * (`missing`: what is not configured yet, without values), or `{ refused }` when a name may not be set at all.
 */
function readHeaders(raw, fileIsPrivate) {
  if (raw === undefined || raw === null) return { headers: {}, missing: [] };
  if (typeof raw !== "object" || Array.isArray(raw)) return { refused: "headers must be an object of header names" };
  const entries = Object.entries(raw);
  if (entries.length > MAX_HEADERS) return { refused: `more than ${MAX_HEADERS} headers` };
  const headers = {};
  const missing = [];
  for (const [rawName, source] of entries) {
    const name = normalizeHeaderName(rawName);
    // The name comes from the person's own file; cleanText keeps a hostile one to a short, single line.
    if (!name) return { refused: `header name ${JSON.stringify(cleanText(rawName, MAX_LABEL))} is not allowed` };
    if (name in headers || missing.some(m => m.startsWith(`header ${name}:`))) return { refused: `header ${name} is listed twice` };
    const shape = source && typeof source === "object" && !Array.isArray(source) ? source : {};
    const { value, problem } = readSecret(`header ${name}`, shape.env, shape.value, fileIsPrivate);
    if (problem) missing.push(problem);
    else headers[name] = value;
  }
  return { headers, missing };
}

/** True when nobody but the owner can read `configPath` (always true on Windows, which has no such mode bits). */
async function isPrivateFile(configPath) {
  if (process.platform === "win32") return true;
  return ((await stat(configPath)).mode & 0o077) === 0;
}

export async function loadBrokerConfig(configPath = defaultConfigPath(), options = {}) {
  let raw;
  try {
    raw = await readFile(configPath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return { brokers: [], problems: [] };
    throw err;
  }
  const fileIsPrivate = await isPrivateFile(configPath);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Never echo the parser's message: it can quote the file, which may hold credentials.
    throw new Error("The unfurl broker config file is not valid JSON.");
  }
  const rows = Array.isArray(parsed?.brokers) ? parsed.brokers : [];
  const brokers = [];
  const problems = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const brokerUrl = parseHttpsUrl(row.brokerUrl, options);
    const name = cleanText(row.name || brokerUrl?.hostname || "broker", MAX_LABEL);
    if (!brokerUrl) {
      problems.push(`${name}: skipped, brokerUrl must be an https:// address without credentials`);
      continue;
    }
    const patterns = (Array.isArray(row.hostPatterns) ? row.hostPatterns : [])
      .map(normalizeHostPattern)
      .filter(Boolean);
    if (patterns.length === 0) {
      problems.push(`${name}: skipped, no valid hostPatterns`);
      continue;
    }
    const read = readHeaders(row.headers, fileIsPrivate);
    if (read.refused) {
      // A rule with a refused header is dropped whole: it never runs with part of what it asked for.
      problems.push(`${name}: skipped, ${read.refused}`);
      continue;
    }
    const missing = [...read.missing];
    let token = "";
    if (row.tokenEnv !== undefined || row.token !== undefined) {
      const secret = readSecret("bearer token", row.tokenEnv, row.token, fileIsPrivate);
      token = secret.value;
      if (secret.problem) missing.push(secret.problem);
    }
    brokers.push({
      name,
      hostPatterns: patterns,
      brokerUrl: brokerUrl.href,
      token,
      headers: read.headers,
      missing,
    });
  }
  const privateOwner = fileIsPrivate && (process.getuid === undefined || (await stat(configPath)).uid === process.getuid());
  const titles = [];
  for (const raw of Array.isArray(parsed?.accessTitles) ? parsed.accessTitles : []) {
    const rule = titleRule(raw);
    if (rule && privateOwner) titles.push(rule);
    else problems.push("Skipped an invalid Access title path or non-private configuration.");
  }
  const customer = privateOwner && parsed?.customerCards;
  const twenty = normalizeHostPattern(customer?.twentyHost);
  const twentyHost = twenty && !twenty.startsWith("*.") ? twenty : undefined;
  const intercomWorkspace = typeof customer?.intercomWorkspace === "string" && /^[a-z0-9]{1,32}$/.test(customer.intercomWorkspace)
    ? customer.intercomWorkspace : undefined;
  return { brokers, problems, titles, twentyHost, intercomWorkspace, previewDrafts: privateOwner && parsed?.previewDrafts === true, wipLinearFallback: privateOwner && parsed?.wipLinearFallback === true };
}

/** Return ONLY the configured host patterns — never broker URLs or tokens. */
export function listHostPatterns(config) {
  const seen = new Set();
  for (const broker of config.brokers) {
    for (const p of broker.hostPatterns) seen.add(p);
  }
  for (const rule of config.titles ?? []) seen.add(rule.hostname);
  return [...seen];
}

/** Find the first broker whose `hostPatterns` match `targetUrl.hostname`. */
export function findMatchingBroker(config, targetUrl) {
  for (const broker of config.brokers) {
    if (broker.hostPatterns.some(p => hostMatchesPattern(targetUrl.hostname, p))) {
      return broker;
    }
  }
  return null;
}

/** Sanitize a broker's JSON card response into the minimal safe shape el-unfurl renders. */
export function sanitizeBrokerCard(payload, fallbackUrl) {
  if (!payload || typeof payload !== "object") return null;
  const title = cleanText(payload.title, MAX_TITLE);
  if (!title) return null;
  const subtitle = cleanText(payload.subtitle, MAX_SUBTITLE) || undefined;
  const provider = cleanText(payload.provider, MAX_LABEL) || undefined;
  const badge = cleanText(payload.badge, MAX_LABEL) || undefined;
  const parsedUrl = parseHttpsUrl(payload.url) || parseHttpsUrl(fallbackUrl);
  if (!parsedUrl) return null;
  return { title, subtitle, provider, badge, url: parsedUrl.href };
}

// Optional local HTML reads. Only a private, user-owned configuration can opt in.
// Exact origins and simple paths keep credentials away from redirects and lookalike hosts.
function titleRule(raw) {
  const url = parseHttpsUrl(raw);
  if (!url || url.href !== raw || url.port || url.hostname.includes("*") || normalizeHostPattern(url.hostname) !== url.hostname || /^\d+[.\d]*$/.test(url.hostname) ||
      !/^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/?$/i.test(url.pathname)) return null;
  return url;
}

async function localTitle(target, rule, fetchImpl, timeoutMs) {
  const refused = { card: null, error: "broker-refused", message: "No readable title at this address." };
  if (target.search || !/^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/?$/i.test(target.pathname)) return refused;
  const id = headerValue(process.env.CF_ACCESS_CLIENT_ID);
  const secret = headerValue(process.env.CF_ACCESS_CLIENT_SECRET);
  if (!id || !secret) return { card: null, error: "not-configured", message: "Local Access credentials unavailable." };
  try {
    const page = await fetchImpl(rule.origin + target.pathname, {
      method: "GET", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "text/html", "CF-Access-Client-Id": id, "CF-Access-Client-Secret": secret },
    });
    if (page.status !== 200 || !/^text\/html(?:;|$)/i.test(page.headers.get("content-type") ?? "")) {
      await page.body?.cancel();
      return refused;
    }
    let head = "";
    const decoder = new TextDecoder();
    for await (const chunk of page.body) {
      head += decoder.decode(chunk, { stream: true });
      if (/<\/title\s*>|<\/head\s*>/i.test(head) || head.length >= 131072) break;
    }
    const raw = head.slice(0, 131072).replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .match(/<title\b[^>]*>([^<]{1,1024})<\/title\s*>/i)?.[1];
    const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", "#39": "'", "#x27": "'" };
    const title = cleanText(raw?.replace(/&(amp|quot|apos|lt|gt|#39|#x27);/g, (_, key) => entities[key]), MAX_TITLE);
    if (!title || /cloudflare access|just a moment|access denied|\b(?:sign[ -]?in|log[ -]?in|forbidden|not found)\b/i.test(title)) return refused;
    return { card: { title, provider: rule.hostname, url: target.href } };
  } catch {
    return refused;
  }
}

// Only the issue key leaves the helper for this lookup. Keep the CLI inside Buzz's 15s budget.
async function readIssue(key) {
  const cli = process.platform === "darwin" ? join(homedir(), "Library", "pnpm", "el-linear") : "el-linear";
  const { stdout } = await promisify(execFile)(cli, [
    "issue", "get", key, "--profile", "verticalint", "--fields", "identifier,title", "--json",
  ], { cwd: homedir(), timeout: 3500, maxBuffer: 65536 });
  return JSON.parse(stdout);
}

async function wipIssueCard(target, lookup) {
  // Factory immutable preview hosts include two short hashes before the revision and digest.
  const match = /^[a-z0-9-]+?-([a-z]{2,10}-[1-9][0-9]{0,5})(?:-[a-z0-9-]+)?-[a-f0-9]{8}-[a-f0-9]{8}--[a-f0-9]{12}-[a-f0-9]{8}\.wip\.enrichlayer\.com$/.exec(target.hostname);
  if (!match || target.port || target.hostname.split(".")[0].length > 63) return null;
  const key = match[1].toUpperCase();
  try {
    const issue = await lookup(key);
    if (issue?.identifier !== key) return null;
    return sanitizeBrokerCard({
      title: issue.title, provider: "Linear", badge: "Preview status unavailable",
      subtitle: key + " · " + target.pathname,
    }, target.href);
  } catch {
    return null;
  }
}

/**
 * Ask the matching broker for a card. Returns `{ card }`, or `{ card: null, error, message }` where `error` is
 * `no-broker`, `not-configured`, `broker-refused` or `broker-unreachable`. A message names a header or an
 * environment variable, never a value.
 */
// Local opt-in only. Never send a pasted URL, query or fragment to an API or executable.
const intercomHost = "app.intercom.com";
const conversationPath = /^\/a\/(?:inbox\/([a-z0-9]+)\/inbox(?:\/[\w-]+){0,2}\/conversation|apps\/([a-z0-9]+)\/(?:inbox\/(?:[\w-]+\/){0,3})?conversations?)\/([1-9]\d{0,19})\/?$/;
const recordPath = /^\/object\/(opportunity|interaction|company)\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})\/?$/;
const words = value => cleanText(value, 60).toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const labels = (...parts) => parts.map(x => cleanText(x, 100)).filter(Boolean).join(" · ");
const toolPath = name => process.platform === "darwin" ? join(homedir(), "Library", "pnpm", name) : name;

async function readConversation(app, id, fetchImpl) {
  const { stdout } = await promisify(execFile)(toolPath("el-vault"), ["read", "EL_ACCESS_INTERCOM_TOKEN"],
    { cwd: homedir(), timeout: 8000, maxBuffer: 8192 });
  const token = headerValue(stdout);
  if (!token) return;
  const signal = AbortSignal.timeout(12000);
  async function get(path) {
    const response = await fetchImpl("https://api.intercom.io/" + path, {
      redirect: "error", signal, headers: { accept: "application/json", "Intercom-Version": "2.11", authorization: "Bearer " + token },
    });
    if (!response.ok) throw new Error("Intercom refused the read.");
    return response.json();
  }
  if ((await get("me"))?.app?.id_code !== app) return;
  const c = await get("conversations/" + id + "?display_as=plaintext");
  if (String(c?.id) !== id) return;
  const assignee = String(c.admin_assignee_id);
  const admin = /^[1-9]\d{0,19}$/.test(assignee) ? await get("admins/" + assignee).catch(() => null) : null;
  const sender = c.source?.author;
  const domain = /@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(sender?.email ?? "")?.[1];
  const customer = ["user", "lead", "contact"].includes(sender?.type) ? cleanText(sender.name, 80) || domain : "";
  const subject = cleanText(c.title, 150) || cleanText(c.source?.subject, 200).replace(/<[^>]*>/g, "").trim();
  return {
    title: labels(customer, subject) || "Conversation #" + id,
    provider: "Intercom", badge: words(c.state) || "Conversation", subtitle: admin?.name,
  };
}

async function readRecord(kind, id) {
  const args = kind === "opportunity" ? ["deal-status", id, "--limit", "1", "--fields", "deal,company,plan"] :
    kind === "company" ? ["company", "show", id, "--limit", "1", "--fields", "company"] :
    ["interaction", "show", id, "--fields", "interaction,company"];
  const { stdout } = await promisify(execFile)(toolPath("el-twenty"), ["crm", ...args],
    { cwd: homedir(), timeout: 35000, maxBuffer: 1024 * 1024 });
  return JSON.parse(stdout);
}

export function customerHosts(config) {
  return [config.intercomWorkspace && intercomHost, config.twentyHost].filter(Boolean);
}

async function customerCard(url, config, { fetchImpl, conversation = readConversation, record = readRecord }) {
  if (url.port) return;
  if (url.hostname === intercomHost && config.intercomWorkspace) {
    const match = conversationPath.exec(url.pathname);
    if (!match || (match[1] ?? match[2]) !== config.intercomWorkspace) return;
    return conversation(config.intercomWorkspace, match[3], fetchImpl);
  }
  const match = recordPath.exec(url.pathname);
  if (!match || url.hostname !== config.twentyHost) return;
  const [, kind, id] = match;
  const data = await record(kind, id);
  const item = kind === "opportunity" ? data.deal : data[kind];
  if (item?.id !== id || (item.webUrl && item.webUrl !== url.origin + "/object/" + kind + "/" + id)) return;
  const provider = "Twenty CRM";
  if (kind === "company") return { title: item.name, provider, badge: "Company", subtitle: labels(item.segment, item.domain) };
  if (kind === "interaction") return { title: item.name, provider, badge: words(item.interactionType) || "Interaction",
    subtitle: labels(data.company?.name, item.nextStepDate && "Next " + item.nextStepDate.slice(0, 10)) };
  const company = cleanText(data.company?.items?.[0]?.name, 100);
  const name = cleanText(item.name, 150);
  return { title: company && !name.toLowerCase().includes(company.toLowerCase()) ? labels(company, name) : name,
    provider, badge: words(item.stage) || "Opportunity", subtitle: labels(item.owner, data.plan?.active?.title) };
}

export async function resolveViaBroker(rawUrl, config, { fetchImpl = globalThis.fetch, lookupIssue = readIssue, conversation, record, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const targetUrl = parseHttpsUrl(rawUrl);
  if (!targetUrl) return { card: null, error: "no-broker", message: "Not an https:// link." };
  if (customerHosts(config).includes(targetUrl.hostname)) {
    try {
      const payload = await customerCard(targetUrl, config, { fetchImpl, conversation, record });
      const card = sanitizeBrokerCard(payload, targetUrl.href);
      if (card) {
        for (const key of ["title", "subtitle", "badge"]) {
          if (card[key]) card[key] = card[key].replace(/[^\s@]+@([^\s@]+)/g, "$1");
        }
      }
      return { card };
    } catch {
      return { card: null, error: "broker-unreachable", message: "Customer preview unavailable." };
    }
  }
  const rule = config.titles?.find(path => path.origin === targetUrl.origin &&
    (path.pathname.endsWith("/") ? targetUrl.pathname.startsWith(path.pathname) : targetUrl.pathname === path.pathname));
  if (rule) return localTitle(targetUrl, rule, fetchImpl, timeoutMs);
  const broker = findMatchingBroker(config, targetUrl);
  if (!broker) return { card: null, error: "no-broker", message: "No configured broker matches this link's host." };
  const missing = broker.missing ?? [];
  if (missing.length > 0) {
    // Nothing is sent with half its credentials: the broker would only answer with a sign-in page.
    return { card: null, error: "not-configured", message: `Broker "${broker.name}" is not configured: ${missing.join("; ")}.` };
  }

  // Own headers last, so a configured header can never replace them (their names are refused at load too).
  const headers = { ...broker.headers, "content-type": "application/json", accept: "application/json" };
  if (broker.token) headers.authorization = `Bearer ${broker.token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Credentials go to the configured brokerUrl only: a redirect is an error, never followed.
    const res = await fetchImpl(broker.brokerUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ url: targetUrl.href }),
      redirect: "error",
      signal: controller.signal,
    });
    if (config.wipLinearFallback && broker.brokerUrl === "https://cp.enrichlayer.com/api/unfurl" &&
        res.status >= 500 && res.status < 600) {
      await res.body?.cancel();
      const fallback = await wipIssueCard(targetUrl, lookupIssue);
      if (fallback) return { card: fallback };
    }
    if (!res.ok) return { card: null, error: "broker-refused", message: `Broker "${broker.name}" answered HTTP ${Number(res.status) || 0}.` };
    const card = sanitizeBrokerCard(await res.json(), targetUrl.href);
    return card ? { card } : { card: null, error: "broker-refused", message: `Broker "${broker.name}" returned no preview for this link.` };
  } catch {
    // The cause is dropped on purpose: a fetch error can quote the request, headers included.
    return { card: null, error: "broker-unreachable", message: `Broker "${broker.name}" could not be reached, redirected, or did not answer with JSON.` };
  } finally {
    clearTimeout(timer);
  }
}

/** The card for `rawUrl` from its matching broker, or null. See `resolveViaBroker` for the reason. */
export async function unfurlViaBroker(rawUrl, config, options) {
  return (await resolveViaBroker(rawUrl, config, options)).card;
}

/** What is set up, for a person to check: names, patterns, the broker's host and header names. Never a value. */
export function describeConfig(config) {
  return {
    brokers: config.brokers.map(broker => ({
      name: broker.name,
      hostPatterns: broker.hostPatterns,
      brokerHost: new URL(broker.brokerUrl).host,
      bearer: Boolean(broker.token),
      headers: Object.keys(broker.headers ?? {}),
      ready: (broker.missing ?? []).length === 0,
      missing: broker.missing ?? [],
    })),
    problems: config.problems ?? [],
  };
}

async function main(argv) {
  const [command, target] = argv;
  const config = await loadBrokerConfig();
  if (command === "hosts") {
    process.stdout.write(JSON.stringify({ hostPatterns: listHostPatterns(config), customerHosts: customerHosts(config), ...(config.previewDrafts ? { previewDrafts: true } : {}) }) + "\n");
    return;
  }
  if (command === "unfurl" && target) {
    process.stdout.write(JSON.stringify(await resolveViaBroker(target, config)) + "\n");
    return;
  }
  if (command === "check") {
    process.stdout.write(JSON.stringify(describeConfig(config), null, 2) + "\n");
    return;
  }
  process.stderr.write("Usage: enrichlayer-unfurl-broker <hosts|check|unfurl <https-url>>\n");
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => {
    process.stderr.write((err instanceof Error ? err.message : String(err)) + "\n");
    process.exitCode = 1;
  });
}
