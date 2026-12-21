import { test } from "node:test";
import assert from "node:assert/strict";
import { personalPass } from "../personal.mjs";

const mention = ["p", "mine"];
const reply = ["e", "topic", "", "reply"];
const nested = [["e", "topic", "", "root"], ["e", "parent", "", "reply"]];
function fixture(tags, parent = "mine", pubkey = "person") {
  const m = { id: "q", kind: 9, created_at: 3, pubkey, tags };
  return {
    selfPubkey: "mine", agentPubkeys: new Set(["bot"]),
    state: { since: 0, spoken: ["topic", "old"], seen: [] },
    transport: {
      list: async () => [m],
      get: async () => [{ ...m, id: "parent", created_at: 2, pubkey: parent, tags: [reply] }],
    },
    saveState: s => s,
  };
}
for (const [label, tags, parent, author] of [
  ["shared request", []], ["another bot", [mention], "mine", "bot"],
  ["Factory follow-up", nested, "factory"], ["other mention", [reply, ["p", "peer"]]],
  ["unfollowed thread", [["e", "new", "", "reply"]]], ["self", [mention], "mine", "mine"],
  ["ambiguous reply", [reply, reply]], ["Factory message", [mention], "mine", "factory"],
]) {
  test("no model input for " + label, async () => {
    const pass = await personalPass(fixture(tags, parent, author), "factory", x => x);
    assert.equal(pass.only, undefined);
    assert.deepEqual(await pass.transport.list(), []);
  });
}
for (const tags of [[mention], [reply], nested, [reply, mention]]) {
  test("routes one personal message and preserves other follows " + JSON.stringify(tags), async () => {
    const pass = await personalPass(fixture(tags), "factory", x => x);
    assert.deepEqual([...pass.only], ["q"]);
    const updated = pass.saveState({ ...pass.state, spoken: [...pass.state.spoken, "new"], seen: ["q"] });
    assert.deepEqual(updated.spoken, ["topic", "old", "new"]);
    assert.deepEqual(updated.seen, ["q"]);
  });
}

test("rollout isolates selected channels and preserves normal operation elsewhere", async () => {
  const { listenerPass } = await import("../owner-followup.mjs");
  for (const [channels, expected] of [["support", 0], ["other", 1], [undefined, 1], ["*", 0]]) {
    const opts = { ...fixture([]), channel: "support", prompt: { version: "v", triage: "", research: "" } };
    const pass = await listenerPass(opts, "person", "factory", channels, x => x);
    assert.equal((await pass.transport.list()).length, expected);
  }
});
