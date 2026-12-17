import assert from "node:assert/strict";
import { test } from "node:test";
import { npubEncode, nsecEncode } from "nostr-tools/nip19";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { bytesToHex } from "nostr-tools/utils";
import { normalizeRelayUrl, parseSecretKey, setBotProfile } from "../../scripts/bot-profile.mjs";

test("relay URL normalization follows the buzz CLI", () => {
  assert.equal(normalizeRelayUrl("wss://relay.example.test/"), "https://relay.example.test");
  assert.equal(normalizeRelayUrl("ws://localhost:3000"), "http://localhost:3000");
  assert.equal(normalizeRelayUrl("relay.example.test"), "https://relay.example.test");
  assert.equal(normalizeRelayUrl("https://relay.example.test"), "https://relay.example.test");
  assert.throws(() => normalizeRelayUrl(""), /BUZZ_RELAY_URL is not set/);
  assert.throws(() => normalizeRelayUrl("ftp://x"), /must be http/);
});

test("private key: hex or nsec; errors never echo the value", () => {
  // Throwaway test key, not a real identity.
  const secret = new Uint8Array(32).fill(7);
  const hex = bytesToHex(secret);
  assert.equal(bytesToHex(parseSecretKey(hex)), hex);
  assert.equal(bytesToHex(parseSecretKey(nsecEncode(secret))), hex);
  for (const bad of ["abc", npubEncode(getPublicKey(secret)), `nsec1${"q".repeat(20)}`]) {
    assert.throws(() => parseSecretKey(bad), (e) => /64 hex characters or an nsec/.test(e.message) && !e.message.includes(bad));
  }
  assert.throws(() => parseSecretKey(undefined), /BUZZ_PRIVATE_KEY is not set/);
});

test("standalone provisioning and edits enforce a signed bot flag and preserve metadata", async () => {
  const secret = generateSecretKey();
  const env = {
    BUZZ_AGENT_PUBKEY: getPublicKey(secret),
    BUZZ_PRIVATE_KEY: Buffer.from(secret).toString("hex"),
    BUZZ_RELAY_URL: "https://example.test",
  };
  let event;
  const run = ([command], _, input) => {
    if (command === "query") return JSON.stringify(event ? [event] : []);
    event = finalizeEvent({ ...JSON.parse(input), created_at: 1 }, secret);
  };
  await setBotProfile(["--name", "Build"], env, run);
  assert.equal(JSON.parse(event.content).bot, true);
  event = finalizeEvent({ kind: 0, created_at: 1, tags: [["t", "build"]],
    content: JSON.stringify({ display_name: "Build", custom: 42, bot: false }) }, secret);
  await setBotProfile(["--about", "CI"], env, run);
  assert.deepEqual(JSON.parse(event.content), { display_name: "Build", custom: 42, bot: true, about: "CI" });
  assert.deepEqual(event.tags, [["t", "build"]]);
  await assert.rejects(setBotProfile([], { ...env, BUZZ_AGENT_PUBKEY: "wrong" }, run), /matching/);
  await assert.rejects(setBotProfile(["--name", "Changed"], env, () => JSON.stringify([event])), /confirm/);
});
