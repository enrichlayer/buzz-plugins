import test from "node:test";
import assert from "node:assert/strict";
import { createBrokerClient, matchesBrokerHost } from "./plugin.ts";

function fakeProcess(output: string, code = 0) {
  return {
    stdout: {
      async *[Symbol.asyncIterator]() {
        if (output) yield output;
      },
    },
    exited: Promise.resolve({ code }),
  };
}

test("matchesBrokerHost matches wildcard and exact hosts, rejects non-HTTPS and unmatched hosts", () => {
  const patterns = ["*.acme.com", "docs.company.co"];
  assert.equal(matchesBrokerHost("https://crm.acme.com/deal/1", patterns), true);
  assert.equal(matchesBrokerHost("https://docs.company.co/guide", patterns), true);
  assert.equal(matchesBrokerHost("https://acme.com/home", patterns), false);
  assert.equal(matchesBrokerHost("https://other.org/page", patterns), false);
  assert.equal(matchesBrokerHost("http://crm.acme.com/deal/1", patterns), false);
});

test("createBrokerClient discovers hosts, loads and caches sanitized cards, and degrades gracefully when helper is absent", async () => {
  const absent = createBrokerClient(() => ({}));
  assert.deepEqual(await absent.refreshHosts(), []);
  assert.equal(absent.matches("https://crm.acme.com/1"), false);
  assert.equal(await absent.load("https://crm.acme.com/1"), null);

  const calls: string[][] = [];
  const client = createBrokerClient(() => ({
    async spawn(id: string, opts?: { args?: readonly string[] }) {
      assert.equal(id, "unfurl-broker");
      const args = [...(opts?.args ?? [])];
      calls.push(args);
      if (args[0] === "hosts") {
        return fakeProcess(JSON.stringify({ hostPatterns: ["*.acme.com"] }));
      }
      return fakeProcess(JSON.stringify({
        card: {
          title: "PAYG Conversion — Acme",
          subtitle: "$36k · Stage: REPLIED",
          provider: "Twenty CRM",
          badge: "REPLIED",
          url: "https://crm.acme.com/object/opportunity/123",
        },
      }));
    },
  }));

  assert.deepEqual(await client.refreshHosts(), ["*.acme.com"]);
  assert.equal(client.matches("https://crm.acme.com/object/opportunity/123"), true);
  assert.equal(client.matches("https://other.org/page"), false);

  const card = await client.load("https://crm.acme.com/object/opportunity/123");
  assert.deepEqual(card, {
    title: "PAYG Conversion — Acme",
    subtitle: "$36k · Stage: REPLIED",
    provider: "Twenty CRM",
    badge: "REPLIED",
    url: "https://crm.acme.com/object/opportunity/123",
  });
  // Cached on second read/load (no duplicate spawn)
  assert.deepEqual(client.read("https://crm.acme.com/object/opportunity/123"), card);
  await client.load("https://crm.acme.com/object/opportunity/123");
  assert.equal(calls.length, 2);
});
