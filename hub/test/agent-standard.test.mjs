import assert from "node:assert/strict";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";
import { inject, verifiedAgentStandard } from "../plugin.js";
import { mount } from "./test-helpers.mjs";

const origin = "https://verticalint.communities.buzz.xyz";
const author = "a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431";
const slug = "buzz-agent-standard";

function activation(t) {
  const tools = [], instructions = [];
  const app = mount({ services: { agents: {
    addTool: tool => tools.push(tool),
    addInstructions: entry => instructions.push(entry),
  } } });
  t.after(app.stop);
  assert.ok(inject.includes("agents"));
  assert.deepEqual(tools.map(tool => tool.name), ["hub_get_team_status", "hub_get_agent_standard"]);
  assert.equal(instructions.length, 1);
  assert.equal(tools[1].name, "hub_get_agent_standard");
  assert.ok(instructions[0].text.includes(tools[1].name));
  assert.ok(instructions[0].text.includes("verticalint.communities.buzz.xyz"));
  assert.ok(instructions[0].text.length <= 600);
  return tools[1].call;
}

test("one registration serves existing and new agents, querying the pinned address as each caller", async t => {
  const call = activation(t);
  for (const key of ["1".repeat(64), "2".repeat(64)]) {
    const reads = [];
    const client = { key, communityOrigin: origin, async query(filters) {
      reads.push(filters);
      return [];
    } };
    await assert.rejects(call(client, {}, { author: key }), e =>
      e.message.includes(`buzz notes get --naddr 30023:${author}:${slug}`));
    assert.deepEqual(reads, [[{ kinds: [30023], authors: [author], "#d": [slug], limit: 1, consistency: "strong" }]]);
  }
});

test("no team note query for another community or an unknown origin", async t => {
  const call = activation(t);
  let reads = 0;
  for (const communityOrigin of [undefined, origin + ".example.org", "http://verticalint.communities.buzz.xyz"]) {
    await assert.rejects(call({ communityOrigin, query: () => { reads++; } }, {}, {}), /requires a verified/);
  }
  assert.equal(reads, 0);
});

test("a failed lookup exposes no raw errors and preserves cancellation", async t => {
  const call = activation(t);
  const fail = error => call({ communityOrigin: origin, query: async () => { throw error; } }, {}, {});
  await assert.rejects(fail(new Error("sensitive details")), e => e.message.startsWith("EL Hub:") && !e.message.includes("sensitive"));
  const cancelled = new DOMException("cancelled", "AbortError");
  await assert.rejects(fail(cancelled), e => e === cancelled);
});

test("a signed note must match the author, kind, slug, digest and signature", async () => {
  const sk = generateSecretKey(), pk = getPublicKey(sk);
  const note = finalizeEvent({ kind: 30023, created_at: 1730000000, tags: [["d", slug]], content: "Agent guide" }, sk);
  assert.equal(await verifiedAgentStandard(note, pk), true);
  assert.equal(await verifiedAgentStandard(note), false);
  for (const change of [{ kind: 9 }, { content: "changed" }, { id: "0".repeat(64) }, { sig: "0".repeat(128) },
    { tags: [["d", "other"]] }, { tags: [["d", slug], ["d", "other"]] }]) {
    assert.equal(await verifiedAgentStandard({ ...note, ...change }, pk), false);
  }
});
