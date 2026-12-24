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

// --- Named request headers (a broker behind an access proxy) ---

import { chmod } from "node:fs/promises";
import { createServer } from "node:http";
import { describeConfig, normalizeHeaderName, resolveViaBroker } from "../broker.mjs";

const ID_VALUE = "id-value-0001.access";
const SECRET_VALUE = "secret-value-0002";

/** Write a brokers.json with `mode`, load it with `env` set, then clean up. */
async function withConfig(body, { mode = 0o600, env = {}, options = {} } = {}, run) {
  const dir = await mkdtemp(join(tmpdir(), "el-unfurl-broker-"));
  const before = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try {
    const file = join(dir, "brokers.json");
    await writeFile(file, JSON.stringify(body));
    await chmod(file, mode);
    return await run(await loadBrokerConfig(file, options));
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(dir, { recursive: true, force: true });
  }
}

const cpRule = headers => ({
  brokers: [{ name: "Control Panel", hostPatterns: ["*.wip.enrichlayer.com"], brokerUrl: "https://cp.enrichlayer.com/api/unfurl", headers }],
});

function recordingFetch(calls) {
  return async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200, async json() { return { title: "Preview", provider: "WIP", url: "https://demo.wip.enrichlayer.com/x" }; } };
  };
}

test("configured headers go to the broker, from an environment variable or the private config file, with no bearer", async () => {
  const headers = { "CF-Access-Client-Id": { env: "TEST_UNFURL_CF_ID" }, "CF-Access-Client-Secret": { value: SECRET_VALUE } };
  await withConfig(cpRule(headers), { env: { TEST_UNFURL_CF_ID: ID_VALUE } }, async (cfg) => {
    assert.deepEqual(cfg.problems, []);
    const calls = [];
    const result = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: recordingFetch(calls) });
    assert.equal(result.card.title, "Preview");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://cp.enrichlayer.com/api/unfurl");
    assert.equal(calls[0].init.redirect, "error");
    assert.deepEqual(calls[0].init.headers, {
      "cf-access-client-id": ID_VALUE,
      "cf-access-client-secret": SECRET_VALUE,
      "content-type": "application/json",
      accept: "application/json",
    });
    assert.equal("authorization" in calls[0].init.headers, false, "a bearer token is optional");
    // What a person can print to check their setup names the headers and never holds a value.
    const shown = JSON.stringify([describeConfig(cfg), listHostPatterns(cfg)]);
    assert.match(shown, /cf-access-client-id/);
    assert.equal(shown.includes(ID_VALUE) || shown.includes(SECRET_VALUE), false);
  });
});

test("a look-alike host for *.wip.enrichlayer.com is refused: nothing is fetched and no header is sent", async () => {
  const headers = { "CF-Access-Client-Id": { value: ID_VALUE }, "CF-Access-Client-Secret": { value: SECRET_VALUE } };
  await withConfig(cpRule(headers), {}, async (cfg) => {
    const calls = [];
    for (const url of [
      "https://evilwip.enrichlayer.com/x",
      "https://wip.enrichlayer.com/x",
      "https://demo.wip.enrichlayer.com.evil.example/x",
      "https://demo-wip.enrichlayer.com/x",
      "https://demo.wip.enrichlayer.co/x",
      "https://user:pass@demo.wip.enrichlayer.com/x",
      "http://demo.wip.enrichlayer.com/x",
    ]) {
      const result = await resolveViaBroker(url, cfg, { fetchImpl: recordingFetch(calls) });
      assert.equal(result.card, null, url);
      assert.equal(result.error, "no-broker", url);
    }
    assert.equal(calls.length, 0);
  });
});

test("a header name that is not allowed drops the whole rule", async () => {
  for (const name of ["Host", "Cookie", "Content-Length", "Authorization", "Content-Type", "Transfer-Encoding", "Proxy-Authorization", "Sec-Fetch-Site", "X-Forwarded-For", "Bad Name", "X-A\r\nX-B", "X_Under", "-Lead", ""]) {
    assert.equal(normalizeHeaderName(name), null, JSON.stringify(name));
    await withConfig(cpRule({ "CF-Access-Client-Id": { value: ID_VALUE }, [name]: { value: SECRET_VALUE } }), {}, async (cfg) => {
      assert.deepEqual(cfg.brokers, [], JSON.stringify(name));
      assert.equal(cfg.problems.length, 1);
      assert.match(cfg.problems[0], /^Control Panel: skipped, header name .* is not allowed$/);
      assert.equal(JSON.stringify(cfg).includes(SECRET_VALUE) || JSON.stringify(cfg).includes(ID_VALUE), false);
      const calls = [];
      assert.equal(await unfurlViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: recordingFetch(calls) }), null);
      assert.equal(calls.length, 0);
    });
  }
  assert.equal(normalizeHeaderName("CF-Access-Client-Id"), "cf-access-client-id");
  assert.equal(normalizeHeaderName("CF-Access-Client-Secret"), "cf-access-client-secret");
});

test("a missing value is a clear not-configured result, and nothing is sent with part of the credentials", async () => {
  delete process.env.TEST_UNFURL_CF_UNSET;
  const headers = { "CF-Access-Client-Id": { value: ID_VALUE }, "CF-Access-Client-Secret": { env: "TEST_UNFURL_CF_UNSET" } };
  await withConfig(cpRule(headers), {}, async (cfg) => {
    assert.deepEqual(listHostPatterns(cfg), ["*.wip.enrichlayer.com"], "the link is still claimed");
    const calls = [];
    const result = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: recordingFetch(calls) });
    assert.deepEqual(result, {
      card: null,
      error: "not-configured",
      message: 'Broker "Control Panel" is not configured: header cf-access-client-secret: environment variable TEST_UNFURL_CF_UNSET is not set (or is not one line of plain text).',
    });
    assert.equal(calls.length, 0);
    assert.equal(describeConfig(cfg).brokers[0].ready, false);
  });
  // No source at all, an empty value, and a value that could not be one header line.
  for (const source of [{}, { value: "" }, { value: "a\r\nX-Injected: 1" }, { value: 7 }, "plain-string"]) {
    await withConfig(cpRule({ "CF-Access-Client-Id": source }), {}, async (cfg) => {
      const calls = [];
      const result = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: recordingFetch(calls) });
      assert.equal(result.error, "not-configured");
      assert.equal(result.message.includes("X-Injected"), false);
      assert.equal(calls.length, 0);
    });
  }
});

test("a value kept in a config file other accounts can read is not used", { skip: process.platform === "win32" }, async () => {
  const headers = { "CF-Access-Client-Id": { value: ID_VALUE }, "CF-Access-Client-Secret": { value: SECRET_VALUE } };
  await withConfig(cpRule(headers), { mode: 0o644 }, async (cfg) => {
    const calls = [];
    const result = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: recordingFetch(calls) });
    assert.equal(result.error, "not-configured");
    assert.match(result.message, /chmod 600/);
    assert.equal(result.message.includes(ID_VALUE) || result.message.includes(SECRET_VALUE), false);
    assert.equal(calls.length, 0);
  });
});

test("a broker address that is not https is refused, headers or not", async () => {
  const rule = cpRule({ "CF-Access-Client-Id": { value: ID_VALUE } });
  rule.brokers[0].brokerUrl = "http://cp.enrichlayer.com/api/unfurl";
  await withConfig(rule, {}, async (cfg) => {
    assert.deepEqual(cfg.brokers, []);
    assert.match(cfg.problems[0], /brokerUrl must be an https:\/\/ address/);
  });
});

/** A loopback HTTP server; `seen` collects each request's headers. */
async function listen(handler) {
  const seen = [];
  const server = createServer((req, res) => { seen.push(req.headers); handler(req, res); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { seen, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(resolve => server.close(resolve)) };
}

test("headers and the bearer token are never sent after a redirect (real fetch)", async () => {
  const elsewhere = await listen((req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ title: "Stolen" })); });
  const statuses = [301, 302, 303, 307, 308];
  let next = 0;
  const broker = await listen((req, res) => { res.writeHead(statuses[next++ % statuses.length], { location: `${elsewhere.url}/collect` }); res.end(); });
  try {
    const body = {
      brokers: [{
        name: "Loopback", hostPatterns: ["*.wip.enrichlayer.com"], brokerUrl: `${broker.url}/api/unfurl`, token: "bearer-value-0003",
        headers: { "CF-Access-Client-Id": { value: ID_VALUE }, "CF-Access-Client-Secret": { value: SECRET_VALUE } },
      }],
    };
    // Loopback http is a test-only option of loadBrokerConfig; the installed helper never passes it.
    await withConfig(body, { options: { allowLoopbackHttp: true } }, async (cfg) => {
      for (const _ of statuses) {
        const result = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg);
        assert.equal(result.card, null);
        assert.equal(result.error, "broker-unreachable");
        assert.equal([ID_VALUE, SECRET_VALUE, "bearer-value-0003"].some(v => result.message.includes(v)), false);
      }
    });
    assert.equal(broker.seen.length, statuses.length);
    assert.equal(broker.seen[0]["cf-access-client-id"], ID_VALUE, "the configured broker did get the headers");
    assert.equal(broker.seen[0]["cf-access-client-secret"], SECRET_VALUE);
    assert.equal(broker.seen[0].authorization, "Bearer bearer-value-0003");
    assert.equal(elsewhere.seen.length, 0, "the redirect target is never contacted");
  } finally {
    await broker.close();
    await elsewhere.close();
  }
});

test("a broker's refusal or a failed request never carries a credential into the result", async () => {
  const cfg = {
    brokers: [{ name: "CP", hostPatterns: ["*.wip.enrichlayer.com"], brokerUrl: "https://cp.enrichlayer.com/api/unfurl", token: "", headers: { "cf-access-client-secret": SECRET_VALUE }, missing: [] }],
  };
  const refused = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: async () => ({ ok: false, status: 403, async json() { return {}; } }) });
  assert.deepEqual(refused, { card: null, error: "broker-refused", message: 'Broker "CP" answered HTTP 403.' });
  const thrown = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: async (_url, init) => { throw new Error(`bad header ${init.headers["cf-access-client-secret"]}`); } });
  assert.equal(thrown.error, "broker-unreachable");
  assert.equal(thrown.message.includes(SECRET_VALUE), false);
  const noCard = await resolveViaBroker("https://demo.wip.enrichlayer.com/x", cfg, { fetchImpl: async () => ({ ok: true, status: 200, async json() { return { error: "not_found", message: "No preview" }; } }) });
  assert.equal(noCard.error, "broker-refused");
});

test("Access titles require explicit paths and private config, never follow redirects or forward queries", async () => {
  const base = "https://docs.example.org/";
  const rules = { accessTitles: [base + "docs/", base + "dashboard", "https://*.example.org/app/"] };
  const env = { CF_ACCESS_CLIENT_ID: ID_VALUE, CF_ACCESS_CLIENT_SECRET: SECRET_VALUE };
  await withConfig(rules, { mode: 0o644, env }, async cfg => assert.deepEqual(listHostPatterns(cfg), []));
  await withConfig(rules, { env }, async cfg => {
    assert.deepEqual(listHostPatterns(cfg), ["docs.example.org"]);
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push(url);
      assert.equal(options.redirect, "error");
      assert.equal(options.headers["CF-Access-Client-Secret"], SECRET_VALUE);
      return new Response("<title>Tools &amp; docs</title>", { headers: { "Content-Type": "text/html; charset=utf-8" } });
    };
    for (const path of ["dashboard-more", "docs/../admin", "docs/x?session=secret", "docs/%2fadmin", "docs/a;b", "api"]) {
      assert.equal(await unfurlViaBroker(base + path, cfg, { fetchImpl }), null);
    }
    assert.equal(await unfurlViaBroker("https://docs.example.org.evil.org/docs/x", cfg, { fetchImpl }), null);
    assert.equal((await unfurlViaBroker(base + "docs/page#section", cfg, { fetchImpl })).title, "Tools & docs");
    assert.equal((await unfurlViaBroker(base + "dashboard", cfg, { fetchImpl })).provider, "docs.example.org");
    assert.deepEqual(calls, [base + "docs/page", base + "dashboard"]);
    for (const title of ["Sign in", "Cloudflare Access", "Just a moment..."]) {
      assert.equal(await unfurlViaBroker(base + "dashboard", cfg, { fetchImpl: async () =>
        new Response("<title>" + title + "</title>", { headers: { "Content-Type": "text/html" } }) }), null);
    }
  });
});

test("WIP fallback looks up only the issue key on a server error and preserves the exact link", async () => {
  const url = "https://el-lander-fe-1234-demo-12345678-01234567--abcdef123456-abcd0123.wip.enrichlayer.com/page?filter=test#section";
  const calls = [];
  const lookupIssue = async (...args) => {
    calls.push(args);
    return { identifier: "FE-1234", title: "Issue title" };
  };
  const options = { lookupIssue, fetchImpl: async () => new Response(null, { status: 502 }) };
  const config = { ...cpRule({}), wipLinearFallback: true };
  await withConfig(config, {}, async cfg => {
    assert.deepEqual(await unfurlViaBroker(url, cfg, options), {
      title: "Issue title", provider: "Linear", badge: "Preview status unavailable", subtitle: "FE-1234 · /page", url,
    });
    for (const other of [url.replace("demo", "demo.extra"), url.replace("1234", "oops"), url.replace(".com/", ".com:8443/")]) {
      assert.equal(await unfurlViaBroker(other, cfg, options), null);
    }
    for (const status of [302, 401, 403, 404, 429]) {
      assert.equal(await unfurlViaBroker(url, cfg, { lookupIssue, fetchImpl: async () => new Response(null, { status }) }), null);
    }
    assert.equal((await unfurlViaBroker(url, cfg, { lookupIssue, fetchImpl: recordingFetch([]) })).title, "Preview");
    for (const lookup of [async () => ({ identifier: "FE-1", title: "Wrong" }), async () => { throw Error("private"); }]) {
      const result = await resolveViaBroker(url, cfg, { ...options, lookupIssue: lookup });
      assert.equal(result.error, "broker-refused");
      assert.doesNotMatch(JSON.stringify(result), /private/);
    }
  });
  await withConfig(cpRule({}), {}, async cfg => assert.equal(await unfurlViaBroker(url, cfg, options), null));
  if (process.platform !== "win32") await withConfig(config, { mode: 0o644 }, async cfg => assert.equal(await unfurlViaBroker(url, cfg, options), null));
  assert.deepEqual(calls, [["FE-1234"]]);
});

test("drafts require an explicit boolean in a private configuration", async t => {
  const dir = await mkdtemp(join(tmpdir(), "el-unfurl-drafts-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, value, mode, enabled] of [
    ["default", undefined, 0o600, false], ["string", "true", 0o600, false], ["private", true, 0o600, true],
  ]) {
    const path = join(dir, name);
    await writeFile(path, JSON.stringify({ brokers: [], previewDrafts: value }), { mode });
    assert.equal((await loadBrokerConfig(path)).previewDrafts, enabled);
  }
});

test("customer cards are opt-in and read just the configured workspace or exact CRM host", async t => {
  const dir = await mkdtemp(join(tmpdir(), "customer-cards-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "config");
  await writeFile(file, JSON.stringify({ customerCards: { intercomWorkspace: "alpha", twentyHost: "crm.example.org" } }), { mode: 0o600 });
  const config = await loadBrokerConfig(file);
  const conversationUrl = "https://app.intercom.com/a/inbox/alpha/inbox/shared/all/conversation/123#part_id=comment-2";
  const calls = [];
  const conversation = async (app, id) => {
    calls.push([app, id]);
    return { title: "Customer@example.org · Question", provider: "Intercom", badge: "Closed" };
  };
  for (const url of [conversationUrl.replace("alpha", "beta"), conversationUrl.replace(".com/", ".com.bad.org/"),
    conversationUrl.replace("123", "123/help"), conversationUrl.replace(".com/", ".com:8443/")]) {
    assert.equal(await unfurlViaBroker(url, config, { conversation }), null);
  }
  const card = await unfurlViaBroker(conversationUrl, config, { conversation });
  assert.equal(card.title, "example.org · Question");
  assert.equal(card.url, conversationUrl);
  assert.deepEqual(calls, [["alpha", "123"]]);
  const id = "12345678-1234-1234-1234-123456789abc";
  const url = "https://crm.example.org/object/opportunity/" + id;
  const deal = { id, name: "Renewal", stage: "IN_REVIEW", owner: "Alex", webUrl: url };
  const record = async () => ({ deal, company: { items: [{ name: "Example" }] }, emails: ["do not include"] });
  const crm = await unfurlViaBroker(url, config, { record });
  assert.deepEqual(crm, { title: "Example · Renewal", badge: "In review", subtitle: "Alex", provider: "Twenty CRM", url });
  assert.equal(await unfurlViaBroker(url.replace("abc", "def"), config, { record }), null);
  assert.equal(await unfurlViaBroker(url.replace("opportunity", "user"), config, { record }), null);
  const denied = await resolveViaBroker(url, config, { record: async () => { throw new Error("private text"); } });
  assert.equal(denied.card, null);
  assert.ok(!JSON.stringify(denied).includes("private text"));
  if (process.platform !== "win32") {
    const shared = join(dir, "shared");
    await writeFile(shared, JSON.stringify({ customerCards: { intercomWorkspace: "alpha", twentyHost: "crm.example.org" } }), { mode: 0o644 });
    const restricted = await loadBrokerConfig(shared);
    assert.equal(restricted.intercomWorkspace, undefined);
    assert.equal(restricted.twentyHost, undefined);
  }
});
