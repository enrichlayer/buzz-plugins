#!/usr/bin/env node
// EL Hub team status from the command line: who has not installed or updated the team plugins.
// Reads the same relay data as EL Hub's Team status section through the same helpers (./plugin.js).
// People only: bots and agents are excluded. Reads only; never publishes.
//
// Env (the same as the official `buzz` CLI): BUZZ_RELAY_URL, BUZZ_PRIVATE_KEY (hex or nsec),
// optional BUZZ_AUTH_TAG (NIP-OA auth tag JSON, for agent keys).
// Auth, as in block/buzz crates/buzz-cli/src/client.rs (query_multi, authorize) and
// block/buzz-app src/buzz-mcp/node.ts: POST <relay>/query with a NIP-98 (kind 27235) proof in
// `Authorization: Nostr <base64>` carrying u, method, payload (SHA-256 of the body) and nonce tags,
// plus `x-auth-tag` when BUZZ_AUTH_TAG is set. The relay key comes from the NIP-11 `self` field.
//
// Usage: node hub/report.mjs [--json] [--needs-action] [--help]

import { createHash, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { decode } from "nostr-tools/nip19";
import { finalizeEvent } from "nostr-tools/pure";
import { hexToBytes } from "nostr-tools/utils";
import { CATALOG, formatTeamReport, groupTeam, loadTeam, validateCatalog } from "./plugin.js";

export const USAGE = `Usage: node hub/report.mjs [--json] [--needs-action]

EL Hub team status: which people have not installed or updated the team Buzz plugins.
Bots and agents are excluded. Reads only.

Environment (the same as the buzz CLI):
  BUZZ_RELAY_URL     Relay URL (https://, wss:// or a bare host)
  BUZZ_PRIVATE_KEY   A community member's key, hex or nsec
  BUZZ_AUTH_TAG      NIP-OA auth tag JSON [optional, for agent keys]

Options:
  --json             Machine-readable output
  --needs-action     Leave out the people who are all set (counts stay)
  --help             This text`;

class ConfigError extends Error {}

/** As the buzz CLI: ws -> http, wss -> https, no trailing slash; a bare host means https://. */
export function normalizeRelayUrl(value) {
  if (typeof value !== "string" || !value.trim()) throw new ConfigError("BUZZ_RELAY_URL is not set.");
  let v = value.trim().replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
  let url;
  try { url = new URL(v); } catch { throw new ConfigError("BUZZ_RELAY_URL is not a valid URL."); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new ConfigError("BUZZ_RELAY_URL must be http(s) or ws(s).");
  return url.href.replace(/\/+$/, "");
}

/** 32-byte secret key from 64 hex characters or an nsec. Never echoes the value. */
export function parseSecretKey(value) {
  if (typeof value !== "string" || !value.trim()) throw new ConfigError("BUZZ_PRIVATE_KEY is not set.");
  const v = value.trim();
  if (/^[0-9a-fA-F]{64}$/.test(v)) return hexToBytes(v.toLowerCase());
  if (v.startsWith("nsec1")) {
    try {
      const d = decode(v);
      if (d.type === "nsec") return d.data;
    } catch {}
  }
  throw new ConfigError("BUZZ_PRIVATE_KEY must be 64 hex characters or an nsec.");
}

/** The BUZZ_AUTH_TAG JSON, checked to be an ["auth", ...] tag; undefined when unset. */
export function parseAuthTag(value) {
  if (value === undefined || value === null || !String(value).trim()) return undefined;
  const v = String(value).trim();
  let tag;
  try { tag = JSON.parse(v); } catch { throw new ConfigError("BUZZ_AUTH_TAG is not valid JSON."); }
  if (!Array.isArray(tag) || tag[0] !== "auth" || !tag.every((x) => typeof x === "string")) throw new ConfigError('BUZZ_AUTH_TAG must be a JSON ["auth", owner, conditions, signature] tag.');
  return v;
}

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/** NIP-98 Authorization header value for a POST of `body` to `url`. */
export function nip98Header(secret, url, body, now = Date.now()) {
  const event = finalizeEvent({
    kind: 27235, created_at: Math.floor(now / 1000), content: "",
    tags: [["u", url], ["method", "POST"], ["payload", sha256(body)], ["nonce", randomUUID()]],
  }, secret);
  return `Nostr ${Buffer.from(JSON.stringify(event)).toString("base64")}`;
}

/** { json, needsAction, help } or throws ConfigError on an unknown argument. */
export function parseArgs(argv) {
  const out = { json: false, needsAction: false, help: false };
  for (const a of argv) {
    if (a === "--json") out.json = true;
    else if (a === "--needs-action") out.needsAction = true;
    else if (a === "--help" || a === "-h") out.help = true;
    else throw new ConfigError(`Unknown argument: ${a}`);
  }
  return out;
}

async function relayText(response) {
  try { return (await response.text()).replace(/\s+/g, " ").trim().slice(0, 300); } catch { return ""; }
}

/** A relay client for loadTeam: { relayAuthor, readRemote(filters) }. */
export async function connect({ relay, secret, authTag, fetchImpl = globalThis.fetch, timeoutMs = 20000 }) {
  let info;
  try {
    info = await fetchImpl(`${relay}/`, { headers: { Accept: "application/nostr+json" }, redirect: "error", signal: AbortSignal.timeout(10000) });
  } catch (e) {
    throw new Error(`Could not reach the relay at ${new URL(relay).host}: ${e?.cause?.code ?? e?.message ?? e}`);
  }
  if (!info.ok) throw new Error(`The relay answered ${info.status} for its information document.`);
  let self;
  try { self = (await info.json())?.self; } catch { throw new Error("The relay's information document is not JSON."); }
  if (self !== undefined && self !== null && !(typeof self === "string" && /^[0-9a-f]{64}$/.test(self))) throw new Error("The relay advertises an unusable key.");
  const url = `${relay}/query`;
  return {
    relayAuthor: self ?? undefined,
    async readRemote(filters) {
      const body = JSON.stringify(filters);
      let response;
      try {
        response = await fetchImpl(url, {
          method: "POST", body, redirect: "error", signal: AbortSignal.timeout(timeoutMs),
          headers: { "content-type": "application/json", authorization: nip98Header(secret, url, body), ...(authTag ? { "x-auth-tag": authTag } : {}) },
        });
      } catch (e) {
        throw new Error(`relay request failed: ${e?.cause?.code ?? e?.message ?? e}`);
      }
      if (response.status === 401 || response.status === 403) throw Object.assign(new Error(`relay refused the request (${response.status}): ${await relayText(response)}`), { auth: true });
      if (!response.ok) throw new Error(`relay error ${response.status}: ${await relayText(response)}`);
      const events = await response.json();
      if (!Array.isArray(events)) throw new Error("relay returned something other than a list of events");
      return events;
    },
  };
}

/** Runs the report; returns the exit code. 0 ok, 1 relay/auth error, 2 configuration error. */
export async function main(argv = process.argv.slice(2), env = process.env, { fetchImpl = globalThis.fetch, stdout = process.stdout, stderr = process.stderr, now = () => Date.now() } = {}) {
  let args;
  let relay;
  let secret;
  let authTag;
  try {
    args = parseArgs(argv);
    if (args.help) { stdout.write(`${USAGE}\n`); return 0; }
    relay = normalizeRelayUrl(env.BUZZ_RELAY_URL);
    secret = parseSecretKey(env.BUZZ_PRIVATE_KEY);
    authTag = parseAuthTag(env.BUZZ_AUTH_TAG);
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    stderr.write(`hub/report: ${e.message}\n${e.message.startsWith("Unknown") ? USAGE : "Set BUZZ_RELAY_URL and BUZZ_PRIVATE_KEY (see --help)."}\n`);
    return 2;
  }
  try {
    const session = await connect({ relay, secret, authTag, fetchImpl });
    const at = now();
    const team = await loadTeam(session, validateCatalog(CATALOG).filter((r) => r.ok), at);
    if (team.error) throw new Error(team.error);
    const report = groupTeam(team, { now: at, filter: args.needsAction ? "needs-action" : "all" });
    stdout.write(args.json ? `${JSON.stringify(report, null, 2)}\n` : `${formatTeamReport(report)}\n`);
    return 0;
  } catch (e) {
    stderr.write(`hub/report: ${e?.message ?? e}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
