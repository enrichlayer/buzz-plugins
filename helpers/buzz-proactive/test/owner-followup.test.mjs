import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerFollowup } from "../owner-followup.mjs";

const root = ["e", "topic", "", "root"];
const reply = ["e", "answer", "", "reply"];
const question = { id: "question", kind: 9, pubkey: "owner", created_at: 2, tags: [root, reply] };
const answer = { id: "answer", kind: 9, pubkey: "bot", created_at: 1, tags: [["e", "topic", "", "reply"]] };

function fixture(message = question, parent = answer) {
  let reads = 0;
  return {
    selfPubkey: "bot",
    state: { spoken: ["topic", "another"], seen: [], since: 1 },
    prompt: { version: "v1", triage: "", research: "" },
    transport: {
      list: async () => (++reads === 1 ? [message] : []),
      thread: async () => [parent, message],
    },
    saveState: (state) => state,
  };
}

test("only the direct follow-up is eligible and the next poll keeps the thread limit", async () => {
  const options = fixture();
  const pass = await ownerFollowup(options, "owner", (x) => x);
  assert.deepEqual([...pass.only], ["question"]);
  assert.deepEqual(pass.state.spoken, ["another"]);
  assert.match(pass.prompt.triage, /factual lookups/);
  assert.match(pass.prompt.research, /linear_search/);
  const next = await pass.saveState({ ...pass.state, seen: ["question"] });
  assert.deepEqual(next, { ...options.state, seen: ["question"] });
  assert.deepEqual(options.state.seen, []);
});

for (const [name, message, parent] of [
  ["other participant", { pubkey: "peer" }],
  ["other branch", { tags: [root] }],
  ["ambiguous parent", { tags: [root, reply, reply] }],
  ["another agent", {}, { pubkey: "other" }],
  ["wrong thread", {}, { tags: [["e", "different", "", "reply"]] }],
  ["future parent", {}, { created_at: 3 }],
  ["already seen", { id: "seen" }],
]) {
  test(name + " keeps normal limits and a fresh final read", async () => {
    const options = fixture({ ...question, ...message }, { ...answer, ...parent });
    options.state.seen.push("seen");
    const pass = await ownerFollowup(options, "owner", (x) => x);
    assert.equal(pass.only, undefined);
    assert.equal(pass.state, options.state);
    assert.equal((await pass.transport.list(1)).length, 1);
    assert.deepEqual(await pass.transport.list(2), []);
  });
}
