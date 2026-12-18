#!/usr/bin/env node
// The local helper of the Answer ratings plugin (helpful/): it keeps each community's rating service address and
// credential out of Buzz, and sends a rating there. Setup: helpful/README.md, Settings.
//   stdin  {"action":"status","community":"wss://…"}             → {"ok":true,"configured":true|false}
//   stdin  {"action":"rate","community":"wss://…","rating":{…}}  → {"ok":true} or {"ok":false,"error":"…"}
// It never prints an address or a header's value. No dependencies; Node 22.7 or newer.
import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG = join(homedir(), ".config", "buzz-answer-ratings", "config.json");
/** Buzz stops a plugin's command after 5 seconds; answer before that, so the person reads what went wrong. */
const TIMEOUT_MS = 4000;
const MAX_REPLY_BYTES = 64 * 1024;
const FIELDS = ["message_id", "channel_id", "thread_id", "agent_id", "prompt_version", "model", "tools_called", "rating", "rater_pubkey", "note", "created_at"];

/** A problem whose message is safe to show. */
class Problem extends Error {}
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const hostOf = (url) => { try { return new URL(url).host || null; } catch { return null; } };

/** The community's { url, headers }, or null when it has none. Throws a Problem for a config that cannot be used. */
function service(community) {
  let text;
  try {
    if (statSync(CONFIG).mode & 0o077) throw new Problem("other users can read the helper's config.json; run chmod 600 on it.");
    text = readFileSync(CONFIG, "utf8");
  } catch (error) {
    if (error instanceof Problem) throw error;
    if (error.code === "ENOENT") return null;
    throw new Problem("the helper's config.json cannot be read.");
  }
  let config;
  try { config = JSON.parse(text); } catch { throw new Problem("the helper's config.json is not valid JSON."); }
  const host = hostOf(community);
  const entries = isObject(config) && isObject(config.communities) ? Object.entries(config.communities) : [];
  const entry = host && entries.find(([address]) => hostOf(address) === host)?.[1];
  if (!entry) return null;
  let url;
  try { url = new URL(entry.endpoint); } catch { throw new Problem("the endpoint in the helper's config.json is not a web address."); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password) {
    throw new Problem("the endpoint in the helper's config.json must be an https address without a password in it.");
  }
  const named = entry.headers ?? {};
  let headers;
  try {
    if (!isObject(named) || !Object.values(named).every((value) => typeof value === "string")) throw new TypeError();
    headers = new Headers(named);
  } catch { throw new Problem("the headers in the helper's config.json are not valid."); }
  return { url, headers };
}

async function replyText(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_REPLY_BYTES) throw new Problem("the rating service's reply was too long.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function rate(community, rating) {
  if (!isObject(rating) || !Number.isInteger(rating.rating) || rating.rating < 1 || rating.rating > 5) throw new Problem("the rating is not valid.");
  const to = service(community);
  if (!to) throw new Problem("no rating service is set up for this community.");
  to.headers.set("content-type", "application/json");
  to.headers.set("accept", "application/json");
  const body = JSON.stringify(Object.fromEntries(FIELDS.map((field) => [field, rating[field] ?? null])));
  let response, text;
  try {
    // A redirect could carry the credential to another address, so it is never followed.
    response = await fetch(to.url, { method: "POST", headers: to.headers, body, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
    text = await replyText(response);
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw new Problem(error?.name === "TimeoutError" ? "the rating service took too long to answer." : "the rating service could not be reached.");
  }
  if (response.status === 401 || response.status === 403) throw new Problem(`the rating service refused the credential (HTTP ${response.status}).`);
  let saved = false;
  try { saved = response.status === 200 && JSON.parse(text)?.ok === true; } catch { /* not JSON: not saved */ }
  if (!saved) throw new Problem(`the rating service did not save it (HTTP ${response.status}).`);
  return { ok: true };
}

async function answer() {
  let request;
  try { request = JSON.parse(readFileSync(0, "utf8")); } catch { throw new Problem("the request is not valid JSON."); }
  if (request?.action === "status") return { ok: true, configured: service(request.community) !== null };
  if (request?.action === "rate") return rate(request.community, request.rating);
  throw new Problem("the request names no known action.");
}

answer()
  .catch((error) => ({ ok: false, error: error instanceof Problem ? error.message : "the rating helper failed." }))
  .then((reply) => process.stdout.write(`${JSON.stringify(reply)}\n`));
