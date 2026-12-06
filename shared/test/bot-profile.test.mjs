import assert from "node:assert/strict";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { setBotProfile } from "../../scripts/bot-profile.mjs";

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
