import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { npubEncode, nsecEncode } from "nostr-tools/nip19";
import { getPublicKey, verifyEvent } from "nostr-tools/pure";
import { bytesToHex } from "nostr-tools/utils";

import { CATALOG, PROFILE_KIND, ROSTER_KIND, STATUS_D, STATUS_KIND } from "./plugin.js";
import { main, nip98Header, normalizeRelayUrl, parseArgs, parseAuthTag, parseSecretKey } from "./report.mjs";

// Throwaway test key, not a real identity.
const SECRET = new Uint8Array(32).fill(7);
const HEX = bytesToHex(SECRET);
const ME = getPublicKey(SECRET);
const RELAY_KEY = "f".repeat(64);
const pk = (n) => n.toString(16).padStart(64, "0");
const NOW = Date.parse("2026-12-03T12:00:00Z");
const current = { state: "installed", revision: "ab".repeat(6), update: "current" };
const ev = (pubkey, kind, tags, content, n) => ({ id: pk(1000 + n), pubkey, kind, created_at: Math.floor((NOW - 3600000) / 1000), tags, content, sig: "0".repeat(128) });

const EVENTS = [
  ev(RELAY_KEY, ROSTER_KIND, [["member", pk(1), "owner"], ["member", pk(2), "member"], ["member", pk(3), "member"]], "", 1),
  ev(pk(1), PROFILE_KIND, [], JSON.stringify({ display_name: "Ana" }), 2),
  ev(pk(2), PROFILE_KIND, [], JSON.stringify({ name: "Ben" }), 3),
  ev(pk(3), PROFILE_KIND, [], JSON.stringify({ name: "Helper", is_agent: true }), 4),
  ev(pk(1), STATUS_KIND, [["d", STATUS_D]], JSON.stringify({ v: 2, plugins: Object.fromEntries(CATALOG.map((c) => [c.id, current])), catalog: CATALOG.map((c) => c.id) }), 5),
];

/** Fake relay: NIP-11 at /, NIP-98-checked POST /query answering by kind and authors. */
function fakeRelay({ status = 200, events = EVENTS, base = "https://relay.example.test" } = {}) {
  const seen = [];
  const fetchImpl = async (url, init = {}) => {
    seen.push({ url, init });
    if (url === `${base}/`) return new Response(JSON.stringify({ self: RELAY_KEY }), { status: 200 });
    assert.equal(url, `${base}/query`);
    if (status !== 200) return new Response("auth-required: unknown member", { status });
    const auth = JSON.parse(Buffer.from(init.headers.authorization.slice(6), "base64").toString());
    assert.ok(verifyEvent(auth), "NIP-98 event is signed");
    const filters = JSON.parse(init.body);
    const out = events.filter((e) => filters.some((f) => f.kinds.includes(e.kind) && (!f.authors || f.authors.includes(e.pubkey)) &&
      (!f["#d"] || e.tags.some((t) => t[0] === "d" && f["#d"].includes(t[1])))));
    return new Response(JSON.stringify(out), { status: 200 });
  };
  return { fetchImpl, seen };
}
const sink = () => { let text = ""; return { write: (s) => { text += s; }, get text() { return text; } }; };
const run = async (argv, env, relay = fakeRelay()) => {
  const stdout = sink();
  const stderr = sink();
  const code = await main(argv, env, { fetchImpl: relay.fetchImpl, stdout, stderr, now: () => NOW });
  return { code, out: stdout.text, err: stderr.text, seen: relay.seen };
};
const ENV = { BUZZ_RELAY_URL: "wss://relay.example.test/", BUZZ_PRIVATE_KEY: HEX };

test("relay URL normalization follows the buzz CLI", () => {
  assert.equal(normalizeRelayUrl("wss://relay.example.test/"), "https://relay.example.test");
  assert.equal(normalizeRelayUrl("ws://localhost:3000"), "http://localhost:3000");
  assert.equal(normalizeRelayUrl("relay.example.test"), "https://relay.example.test");
  assert.equal(normalizeRelayUrl("https://relay.example.test"), "https://relay.example.test");
  assert.throws(() => normalizeRelayUrl(""), /BUZZ_RELAY_URL is not set/);
  assert.throws(() => normalizeRelayUrl("ftp://x"), /must be http/);
});

test("private key: hex or nsec; errors never echo the value", () => {
  assert.equal(bytesToHex(parseSecretKey(HEX)), HEX);
  assert.equal(bytesToHex(parseSecretKey(nsecEncode(SECRET))), HEX);
  for (const bad of ["abc", npubEncode(ME), `nsec1${"q".repeat(20)}`]) {
    assert.throws(() => parseSecretKey(bad), (e) => /64 hex characters or an nsec/.test(e.message) && !e.message.includes(bad));
  }
  assert.throws(() => parseSecretKey(undefined), /BUZZ_PRIVATE_KEY is not set/);
  assert.equal(parseAuthTag(undefined), undefined);
  assert.equal(parseAuthTag('["auth","a","b","c"]'), '["auth","a","b","c"]');
  assert.throws(() => parseAuthTag("{"), /not valid JSON/);
  assert.throws(() => parseAuthTag('["p","x"]'), /\["auth"/);
  assert.deepEqual(parseArgs(["--json", "--needs-action"]), { json: true, needsAction: true, help: false });
  assert.throws(() => parseArgs(["--bogus"]), /Unknown argument/);
});

test("NIP-98 proof: kind 27235 with u, method, payload hash and nonce, signed by the member key", () => {
  const body = JSON.stringify([{ kinds: [1] }]);
  const header = nip98Header(SECRET, "https://relay.example.test/query", body, NOW);
  assert.match(header, /^Nostr [A-Za-z0-9+/]+=*$/);
  const event = JSON.parse(Buffer.from(header.slice(6), "base64").toString());
  assert.equal(event.kind, 27235);
  assert.equal(event.pubkey, ME);
  assert.equal(event.created_at, NOW / 1000);
  assert.ok(verifyEvent(event));
  const tag = (n) => event.tags.find((t) => t[0] === n)?.[1];
  assert.equal(tag("u"), "https://relay.example.test/query");
  assert.equal(tag("method"), "POST");
  assert.equal(tag("payload"), createHash("sha256").update(body).digest("hex"));
  assert.match(tag("nonce"), /^[0-9a-f-]{36}$/);
});

test("default output: grouped text, bots excluded", async () => {
  const { code, out, err, seen } = await run([], ENV);
  assert.equal(code, 0, err);
  assert.match(out, /^EL Hub team status\n1 of 2 people need action: 1 no report, 0 missing, 0 out of date, 0 could not check; 1 all set\. 1 bot excluded\./);
  assert.match(out, /No report \(EL Hub not installed or never opened\) \(1\)\n  - Ben \(00000000…0002\) · EL Hub is not installed or has never been opened\. · never reported/);
  assert.match(out, /All set \(1\)\n  - Ana \(00000000…0001\) · owner · All plugins installed and up to date\. · Optional: Enrich Layer theme, Standups, el-unfurl, Operator, Provision installed · reported 1 h ago/);
  assert.ok(!out.includes("Helper"), "the agent is not listed");
  assert.equal(seen[0].init.headers.Accept, "application/nostr+json");
  assert.ok(seen.slice(1).every((s) => s.init.method === "POST" && !("x-auth-tag" in s.init.headers)));
});

test("--json: the agent tool's shape; BUZZ_AUTH_TAG goes in x-auth-tag", async () => {
  const tag = JSON.stringify(["auth", pk(9), "", "ab".repeat(64)]);
  const { code, out, seen } = await run(["--json", "--needs-action"], { ...ENV, BUZZ_AUTH_TAG: tag });
  assert.equal(code, 0);
  const report = JSON.parse(out);
  assert.deepEqual(Object.keys(report).sort(), ["counts", "filter", "generatedAt", "groups", "notes", "optional", "rosterAvailable", "statusCounts", "summary"]);
  // Optional plugins are reported per plugin over the people with a report, never as a group.
  assert.deepEqual(report.optional, CATALOG.filter((c) => !c.required).map((c) => ({ name: c.name, installed: 1, notInstalled: 0, outOfDate: 0, couldNotCheck: 0 })));
  assert.equal(report.filter, "needs-action");
  assert.deepEqual(report.groups.noReport.map((p) => p.name), ["Ben"]);
  assert.deepEqual(report.groups.allSet, []);
  assert.equal(report.counts.botsExcluded, 1);
  assert.ok(seen.slice(1).every((s) => s.init.headers["x-auth-tag"] === tag));
});

test("exit codes: 2 for configuration, 1 for relay and auth errors, 0 for --help", async () => {
  let r = await run([], {});
  assert.equal(r.code, 2);
  assert.match(r.err, /BUZZ_RELAY_URL is not set/);
  r = await run([], { BUZZ_RELAY_URL: "relay.example.test", BUZZ_PRIVATE_KEY: "nope" });
  assert.equal(r.code, 2);
  assert.ok(!r.err.includes("nope"));
  r = await run([], ENV, fakeRelay({ status: 401 }));
  assert.equal(r.code, 1);
  assert.match(r.err, /Could not read status reports: relay refused the request \(401\): auth-required: unknown member/);
  r = await run([], ENV, { fetchImpl: async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); }, seen: [] });
  assert.equal(r.code, 1);
  assert.match(r.err, /Could not reach the relay at relay\.example\.test: ENOTFOUND/);
  r = await run(["--help"], {});
  assert.equal(r.code, 0);
  assert.match(r.out, /BUZZ_PRIVATE_KEY/);
});
