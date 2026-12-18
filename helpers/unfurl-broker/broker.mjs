#!/usr/bin/env node
// Generic authenticated unfurl broker helper for el-unfurl (`enrichlayer-unfurl-broker`).
//
// Reads user-configured broker rules from `~/.config/el-unfurl/brokers.json` (or
// `EL_UNFURL_BROKERS_CONFIG`). Credentials stay strictly inside this helper and
// are sent ONLY to the matching rule's HTTPS `brokerUrl` — never to the target
// URL, never to another broker, never to Buzz Desktop / localStorage.
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_URL = 2048;
const MAX_TITLE = 200;
const MAX_SUBTITLE = 300;
const MAX_LABEL = 64;
const DEFAULT_TIMEOUT_MS = 10_000;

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

export async function loadBrokerConfig(configPath = defaultConfigPath(), options = {}) {
  let raw;
  try {
    raw = await readFile(configPath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return { brokers: [] };
    throw err;
  }
  const parsed = JSON.parse(raw);
  const rows = Array.isArray(parsed?.brokers) ? parsed.brokers : [];
  const brokers = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const brokerUrl = parseHttpsUrl(row.brokerUrl, options);
    if (!brokerUrl) continue;
    const patterns = (Array.isArray(row.hostPatterns) ? row.hostPatterns : [])
      .map(normalizeHostPattern)
      .filter(Boolean);
    if (patterns.length === 0) continue;
    const tokenEnv = typeof row.tokenEnv === "string" && /^[A-Z_][A-Z0-9_]*$/.test(row.tokenEnv) ? row.tokenEnv : null;
    const token = tokenEnv ? (process.env[tokenEnv] || "") : (typeof row.token === "string" ? row.token : "");
    brokers.push({
      name: cleanText(row.name || brokerUrl.hostname, MAX_LABEL),
      hostPatterns: patterns,
      brokerUrl: brokerUrl.href,
      token,
    });
  }
  return { brokers };
}

/** Return ONLY the configured host patterns — never broker URLs or tokens. */
export function listHostPatterns(config) {
  const seen = new Set();
  for (const broker of config.brokers) {
    for (const p of broker.hostPatterns) seen.add(p);
  }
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

export async function unfurlViaBroker(rawUrl, config, { fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const targetUrl = parseHttpsUrl(rawUrl);
  if (!targetUrl) return null;
  const broker = findMatchingBroker(config, targetUrl);
  if (!broker) return null;

  const headers = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (broker.token) {
    headers.authorization = `Bearer ${broker.token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Never follow redirects when sending a bearer token to a broker.
    const res = await fetchImpl(broker.brokerUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ url: targetUrl.href }),
      redirect: "error",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return sanitizeBrokerCard(data, targetUrl.href);
  } finally {
    clearTimeout(timer);
  }
}

async function main(argv) {
  const [command, target] = argv;
  const config = await loadBrokerConfig();
  if (command === "hosts") {
    process.stdout.write(JSON.stringify({ hostPatterns: listHostPatterns(config) }) + "\n");
    return;
  }
  if (command === "unfurl" && target) {
    const card = await unfurlViaBroker(target, config);
    process.stdout.write(JSON.stringify({ card }) + "\n");
    return;
  }
  process.stderr.write("Usage: enrichlayer-unfurl-broker <hosts|unfurl <https-url>>\n");
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => {
    process.stderr.write((err instanceof Error ? err.message : String(err)) + "\n");
    process.exitCode = 1;
  });
}
