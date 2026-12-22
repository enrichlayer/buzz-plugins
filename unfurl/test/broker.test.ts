import test from "node:test";
import assert from "node:assert/strict";
import { createBrokerClient, matchesBrokerHost } from "./plugin.ts";

function fakeProcess(write: (data: string) => void, output: string, code = 0) {
  write(output.slice(0, 3));
  write(output.slice(3));
  return { exited: Promise.resolve(code), async kill() {} };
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
    async spawn(id: string, opts: { args: readonly string[]; onStdout(data: string): void }) {
      assert.equal(id, "unfurl-broker");
      const args = [...(opts?.args ?? [])];
      calls.push(args);
      if (args[0] === "hosts") {
        return fakeProcess(opts.onStdout, JSON.stringify({ hostPatterns: ["*.acme.com"] }));
      }
      return fakeProcess(opts.onStdout, JSON.stringify({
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

test("failed broker reads are retried on remount and oversized output is rejected", async () => {
  let tries = 0;
  const client = createBrokerClient(() => ({
    async spawn(_id: string, { onStdout }: { onStdout(data: string): void }) {
      tries++;
      const json = JSON.stringify({ card: { title: "Preview" } });
      return fakeProcess(onStdout, tries === 2 ? json + " ".repeat(66000) : json, tries === 1 ? 1 : 0);
    },
  }));
  const url = "https://example.org/docs";
  assert.equal(await client.load(url), null);
  assert.equal(await client.load(url), null);
  assert.equal((await client.load(url))?.title, "Preview");
});

test("status cards refresh on remount after one minute, including fallback to live transitions", async () => {
  let now = 0;
  const replies = [
    { title: "Issue", badge: "Preview status unavailable" },
    { title: "Preview not running", badge: "Down" },
    { title: "Live page", badge: "Up" },
  ];
  const client = createBrokerClient(() => ({
    async spawn(_id: string, { onStdout }: { onStdout(data: string): void }) {
      return fakeProcess(onStdout, JSON.stringify({ card: replies.shift() }));
    },
  }), () => now);
  const url = "https://preview.example.org/page";
  assert.equal((await client.load(url))?.title, "Issue");
  now = 59_999;
  assert.equal((await client.load(url))?.title, "Issue");
  now++;
  assert.equal(client.read(url), undefined);
  assert.equal((await client.load(url))?.badge, "Down");
  now += 60_000;
  const [first, second] = await Promise.all([client.load(url), client.load(url)]);
  assert.equal(first?.title, "Live page");
  assert.equal(first, second);
});
