import { test } from "node:test";
import assert from "node:assert/strict";
import { upgrade } from "../upgrade-listener.mjs";

const original = `if (me?.pubkey !== "${"a".repeat(64)}" || me.relay !== "expected") throw Error("Unexpected bot identity");
await buzz("channels", "list");
let list = await buzz("channels", "members", "--channel", channel);
if (c.visibility === "open" && !list.some((m) => m.pubkey === me.pubkey)) {
  await buzz("channels", "join", "--channel", channel);
  list = await buzz("channels", "members", "--channel", channel);
}
if (!list.some((m) => m.pubkey === me.pubkey)) throw Error("Not enrolled");
await listenerPass();`;

test("rotated listener requires a valid pin and current membership and cannot join", async () => {
  const code = upgrade(original);
  const run = new (async () => {}).constructor("process", "me", "buzz", "channel", "listenerPass", code);
  const pubkey = "b".repeat(64);
  const calls = [];
  const check = (pin, members, relay = "expected") => run({ env: { BUZZ_LAPTOP_PUBKEY: pin } },
    { pubkey, relay }, async (...args) => { calls.push(args); return members; }, "stream", () => calls.push("pass"));
  for (const pin of [undefined, "", "a".repeat(64)]) await assert.rejects(check(pin, []), /identity/);
  await assert.rejects(check(pubkey, [], "other"), /identity/);
  assert.deepEqual(calls, []);
  await assert.rejects(check(pubkey, []), /Not enrolled/);
  await check(pubkey, [{ pubkey }]);
  const reads = [["channels", "list", "--member"], ["channels", "members", "--channel", "stream"]];
  assert.deepEqual(calls, [...reads, ...reads, "pass"]);
  assert.throws(() => upgrade(code));
  assert.throws(() => upgrade(original + original));
});
