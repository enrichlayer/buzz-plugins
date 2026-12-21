import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  hostMatchesPattern,
  listHostPatterns,
  loadBrokerConfig,
  normalizeHostPattern,
  sanitizeBrokerCard,
  unfurlViaBroker,
} from "../broker.mjs";

test("normalizeHostPattern accepts exact and wildcard domains and rejects bare/invalid patterns", () => {
  assert.equal(normalizeHostPattern("*.Acme.COM."), "*.acme.com");
  assert.equal(normalizeHostPattern("crm.example.org"), "crm.example.org");
  assert.equal(normalizeHostPattern("*"), null);
  assert.equal(normalizeHostPattern("*.com"), null);
  assert.equal(normalizeHostPattern("localhost"), null);
  assert.equal(normalizeHostPattern("https://crm.example.org"), null);
});

test("hostMatchesPattern matches subdomains for wildcards and exact hosts only", () => {
  assert.equal(hostMatchesPattern("crm.acme.com", "*.acme.com"), true);
  assert.equal(hostMatchesPattern("a.b.acme.com", "*.acme.com"), true);
  assert.equal(hostMatchesPattern("acme.com", "*.acme.com"), false);
  assert.equal(hostMatchesPattern("evil-acme.com", "*.acme.com"), false);
  assert.equal(hostMatchesPattern("crm.acme.com", "crm.acme.com"), true);
  assert.equal(hostMatchesPattern("docs.acme.com", "crm.acme.com"), false);
});

test("loadBrokerConfig reads token from env and listHostPatterns never leaks URLs or tokens", async () => {
  const dir = await mkdtemp(join(tmpdir(), "el-unfurl-broker-"));
  const prev = process.env.TEST_UNFURL_TOKEN;
  process.env.TEST_UNFURL_TOKEN = "super-secret-token";
  try {
    const file = join(dir, "brokers.json");
    await writeFile(file, JSON.stringify({
      brokers: [
        {
          name: "Acme Internal",
          hostPatterns: ["*.acme.internal.example", "docs.acme.example"],
          brokerUrl: "https://unfurl.acme.example/api/unfurl",
          tokenEnv: "TEST_UNFURL_TOKEN",
        },
        {
          // Non-HTTPS brokerUrl must be dropped
          name: "Insecure",
          hostPatterns: ["*.insecure.example"],
          brokerUrl: "http://insecure.example/api/unfurl",
          token: "should-never-load",
        },
      ],
    }));
    const cfg = await loadBrokerConfig(file);
    assert.equal(cfg.brokers.length, 1);
    assert.equal(cfg.brokers[0].token, "super-secret-token");
    assert.deepEqual(listHostPatterns(cfg), ["*.acme.internal.example", "docs.acme.example"]);
  } finally {
    if (prev === undefined) delete process.env.TEST_UNFURL_TOKEN;
    else process.env.TEST_UNFURL_TOKEN = prev;
    await rm(dir, { recursive: true, force: true });
  }
});

test("unfurlViaBroker sends bearer token ONLY to matching brokerUrl with redirect=error", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      async json() {
        return {
          title: "PAYG Conversion — Acme\u0007",
          subtitle: "$36k · Stage: REPLIED",
          provider: "Twenty CRM",
          badge: "REPLIED",
          url: "https://crm.acme.example/object/opportunity/123",
        };
      },
    };
  };
  const cfg = {
    brokers: [
      {
        name: "Acme",
        hostPatterns: ["*.acme.example"],
        brokerUrl: "https://broker.acme.example/api/unfurl",
        token: "tok-acme",
      },
    ],
  };

  // Unmatched host must NEVER trigger a network call or send any token
  const unmatched = await unfurlViaBroker("https://other.example/page", cfg, { fetchImpl: fakeFetch });
  assert.equal(unmatched, null);
  assert.equal(calls.length, 0);

  // Matched host sends POST to brokerUrl with redirect: "error"
  const card = await unfurlViaBroker("https://crm.acme.example/object/opportunity/123", cfg, { fetchImpl: fakeFetch });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://broker.acme.example/api/unfurl");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.headers.authorization, "Bearer tok-acme");
  assert.deepEqual(JSON.parse(calls[0].init.body), { url: "https://crm.acme.example/object/opportunity/123" });
  assert.deepEqual(card, {
    title: "PAYG Conversion — Acme",
    subtitle: "$36k · Stage: REPLIED",
    provider: "Twenty CRM",
    badge: "REPLIED",
    url: "https://crm.acme.example/object/opportunity/123",
  });
});

test("sanitizeBrokerCard rejects missing title or non-HTTPS URLs", () => {
  assert.equal(sanitizeBrokerCard({}, "https://crm.acme.example/1"), null);
  assert.equal(sanitizeBrokerCard({ title: "Hi", url: "javascript:alert(1)" }, "http://bad"), null);
  assert.deepEqual(
    sanitizeBrokerCard({ title: "Hi", url: "javascript:alert(1)" }, "https://crm.acme.example/1"),
    { title: "Hi", subtitle: undefined, provider: undefined, badge: undefined, url: "https://crm.acme.example/1" },
  );
});
