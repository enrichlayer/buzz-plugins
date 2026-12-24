// Generic authenticated unfurl broker client for el-unfurl.
//
// Calls the optional local `enrichlayer-unfurl-broker` helper via `host.spawn` so
// credentials stay outside Buzz Desktop and any organization can configure its own
// broker in `~/.config/el-unfurl/brokers.json`. Zero internal hosts or secrets are
// hardcoded here.
import type { privatePreviews } from "./private";
import type { Host } from "@buzz/author";
import { publicUrl } from "./links";
import { fieldOf, isObject } from "./standard/json";

export interface BrokerCard {
  title: string;
  subtitle?: string | undefined;
  provider?: string | undefined;
  badge?: string | undefined;
  url: string;
}

// Use Buzz's real callback and exit-code contract, including in test doubles.
type Spawn = NonNullable<Host["spawn"]>;
type Child = Pick<Awaited<ReturnType<Spawn>>, "exited" | "kill">;
export interface BrokerSpawningHost {
  spawn(id: string, options: { args: readonly string[]; onStdout(data: string): void }): Promise<Child>;
}

export function spawnsBroker(host: unknown): host is BrokerSpawningHost {
  return typeof fieldOf(host, "spawn") === "function";
}

/** Normalize a hostname pattern (`*.example.com` or `crm.example.com`). */
export function normalizeHostPattern(pattern: unknown): string | null {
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

/** True when `url`'s hostname matches any configured broker host pattern. */
export function matchesBrokerHost(value: string, patterns: readonly string[]): boolean {
  if (patterns.length === 0) return false;
  const url = publicUrl(value);
  if (!url) return false;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  for (const pattern of patterns) {
    const norm = normalizeHostPattern(pattern);
    if (!norm) continue;
    if (norm.startsWith("*.")) {
      const suffix = norm.slice(1);
      if (host.endsWith(suffix) && host.length > suffix.length) return true;
    } else if (host === norm) {
      return true;
    }
  }
  return false;
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

async function runHelperJson(host: unknown, args: readonly string[], deadline = 15_000): Promise<unknown> {
  if (!spawnsBroker(host)) return null;
  try {
    let out = "";
    const child = await host.spawn("unfurl-broker", {
      args,
      onStdout(chunk) { if (out.length <= 65_536) out += chunk.slice(0, 65_537 - out.length); },
    });
    const timer = setTimeout(() => { void child.kill().catch(() => {}); }, deadline);
    const code = await child.exited.finally(() => clearTimeout(timer));
    if (code !== 0 || out.length > 65_536 || !out.trim()) return null;
    return JSON.parse(out);
  } catch {
    return null;
  }
}

export interface BrokerClient {
  /** Only enabled explicitly in the owner-private helper configuration. */
  readonly previewDrafts: boolean;
  /** Whether `url` matches one of the user's locally configured broker host patterns. */
  matches(url: string): boolean;
  customer(url: string): boolean;
  /** Current cached result for `url`, or undefined while unrequested/pending. */
  read(url: string): BrokerCard | null | undefined;
  /** Fetch (or reuse in-flight/cached) broker card for `url`. */
  load(url: string): Promise<BrokerCard | null>;
  /** Trigger initial discovery of locally configured host patterns (safe no-op if helper absent). */
  refreshHosts(): Promise<readonly string[]>;
}

/** In-memory broker client: discovers configured host patterns once and caches fetched cards per session. */
export function createBrokerClient(getHost: () => unknown, now = Date.now, team?: ReturnType<typeof privatePreviews>): BrokerClient {
  let hostPatterns: string[] = [];
  let previewDrafts = false;
  let customerHosts: string[] = [];
  let active = 0;
  const waiting: (() => void)[] = [];
  function customer(url: string) {
    return !!team?.managed(url) || matchesBrokerHost(url, customerHosts);
  }
  async function localRead(url: string) {
    if (active >= 3) await new Promise<void>(resume => waiting.push(resume));
    else active++;
    try { return await runHelperJson(getHost(), ["unfurl", url], 40_000); }
    finally {
      const next = waiting.shift();
      if (next) next(); else active--;
    }
  }
  const cache = new Map<string, { card: BrokerCard; expires: number }>();
  const inflight = new Map<string, Promise<BrokerCard | null>>();

  async function refreshHosts(): Promise<readonly string[]> {
    const parsed = await runHelperJson(getHost(), ["hosts"]);
    const raw = isObject(parsed) && Array.isArray(parsed.hostPatterns) ? parsed.hostPatterns : [];
    customerHosts = isObject(parsed) && Array.isArray(parsed.customerHosts)
      ? parsed.customerHosts.map(normalizeHostPattern).filter((p): p is string => !!p && !p.startsWith("*.")) : [];
    previewDrafts = isObject(parsed) && parsed.previewDrafts === true;
    hostPatterns = raw.map(normalizeHostPattern).filter((p): p is string => p !== null);
    return hostPatterns;
  }

  function matches(url: string): boolean {
    return customer(url) || matchesBrokerHost(url, hostPatterns);
  }

  function read(url: string): BrokerCard | null | undefined {
    if (team?.managed(url)) return undefined;
    const entry = cache.get(url);
    if (!entry || now() >= entry.expires) return undefined;
    return entry.card;
  }

  function load(url: string): Promise<BrokerCard | null> {
    const cached = read(url);
    if (cached) return Promise.resolve(cached);
    const managed = team?.managed(url);
    const key = (team?.snapshot() ?? "") + "|" + url;
    const existing = inflight.get(key);
    if (existing) return existing;
    const pending = (async () => {
      const parsed = managed && team ? await team.load(url) : customer(url) ? await localRead(url) : await runHelperJson(getHost(), ["unfurl", url]);
      const rawCard = isObject(parsed) && isObject(parsed.card) ? parsed.card : null;
      if (!rawCard) {
        return null;
      }
      const title = cleanText(rawCard.title, 200);
      const validUrl = customer(url) ? publicUrl(url) : publicUrl(rawCard.url) ?? publicUrl(url);
      if (!title || !validUrl) {
        return null;
      }
      const card: BrokerCard = {
        title,
        subtitle: cleanText(rawCard.subtitle, 300) || undefined,
        provider: cleanText(rawCard.provider, 64) || undefined,
        badge: cleanText(rawCard.badge, 64) || undefined,
        url: validUrl.href,
      };
      // Keep the shared link even when the broker returned the current workspace.
      if (card.provider === "Factory preview") {
        const original = publicUrl(url);
        const bookmark = original?.pathname.match(/^\/(?:[^/]+\/){2,}?change\/([^/]+)\/[^/]+(?:\/|$)/)?.[1];
        if (original && bookmark) {
          card.url = original.href;
          card.provider = "Live preview";
          const issue = bookmark.match(/(?:^|-|%2f)([a-z]{2,10}-[1-9]\d{0,6})(?=$|-|%2f)/i)?.[1];
          if (issue) card.subtitle = issue.toUpperCase();
        }
      }
      if (managed) return card;
      if (cache.size >= 128) cache.clear();
      // A status badge can change while Buzz stays open. Recheck on remount or return, without background polling.
      cache.set(url, { card, expires: card.badge ? now() + 60_000 : Infinity });
      return card;
    })().finally(() => {
      inflight.delete(key);
    });
    inflight.set(key, pending);
    return pending;
  }

  return { matches, customer, read, load, refreshHosts, get previewDrafts() { return previewDrafts; } };
}
