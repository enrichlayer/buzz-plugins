// The buzz-answer-ratings program, run as Buzz runs it: installed without its extension, JSON on stdin, under a home
// folder of its own and against a rating service on this computer.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const COMMUNITY = "wss://community.example";
const TOKEN = "Bearer test-token";
const RATING = { message_id: "m", channel_id: "c", thread_id: null, agent_id: "a", prompt_version: "p", model: "m", tools_called: [], rating: 4, rater_pubkey: "r", note: null, created_at: "2026-01-01T00:00:00.000Z" };

const home = mkdtempSync(join(tmpdir(), "answer-ratings-"));
const program = join(home, "buzz-answer-ratings");
copyFileSync(fileURLToPath(new URL("../buzz-answer-ratings.mjs", import.meta.url)), program);
chmodSync(program, 0o755);
const folder = join(home, ".config", "buzz-answer-ratings");
mkdirSync(folder, { recursive: true });

const received = [];
let respond = (response) => response.end('{"ok":true}');
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  received.push({ method: request.method, url: request.url, headers: request.headers, body });
  respond(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const endpoint = `http://127.0.0.1:${server.address().port}/ratings`;
test.after(() => { server.closeAllConnections(); server.close(); rmSync(home, { recursive: true, force: true }); });

function configure(config, mode = 0o600) {
  const file = join(folder, "config.json");
  rmSync(file, { force: true });
  if (config !== null) { writeFileSync(file, typeof config === "string" ? config : JSON.stringify(config)); chmodSync(file, mode); }
}
const community = (entry) => ({ communities: { [COMMUNITY]: { endpoint, headers: { Authorization: TOKEN }, ...entry } } });

function run(request) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, { env: { PATH: process.env.PATH, HOME: home } });
    let out = "", err = "";
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => { err += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      assert.equal(code, 0, err);
      assert.ok(!out.includes("test-token") && !out.includes("127.0.0.1"), "no credential or address in the reply");
      resolve(JSON.parse(out));
    });
    child.stdin.end(typeof request === "string" ? request : JSON.stringify(request));
  });
}
const status = (name = COMMUNITY) => run({ action: "status", community: name });
const rate = (rating = RATING, name = COMMUNITY) => run({ action: "rate", community: name, rating });

test("not set up: no config, another community, or an empty request; nothing is sent", async () => {
  configure(null);
  assert.deepEqual(await status(), { ok: true, configured: false });
  configure(community());
  assert.deepEqual(await status("wss://other.example"), { ok: true, configured: false });
  assert.deepEqual(await rate(RATING, "wss://other.example"), { ok: false, error: "no rating service is set up for this community." });
  assert.equal((await run("")).ok, false);
  assert.equal((await run({ action: "other" })).ok, false);
  assert.deepEqual(received, []);
});

test("a rating is posted with the headers and only the agreed fields", async () => {
  configure(community());
  assert.deepEqual(await status(`${COMMUNITY}/`), { ok: true, configured: true });
  assert.deepEqual(received, [], "asking for the status sends nothing");
  assert.deepEqual(await rate({ ...RATING, extra: "no" }), { ok: true });
  const [post] = received.splice(0);
  assert.deepEqual([post.method, post.url, post.headers.authorization, post.headers["content-type"]], ["POST", "/ratings", TOKEN, "application/json"]);
  assert.deepEqual(JSON.parse(post.body), RATING);
});

test("a rating outside 1 to 5 is refused before it is sent", async () => {
  for (const rating of [0, 6, 2.5, "4"]) assert.deepEqual(await rate({ ...RATING, rating }), { ok: false, error: "the rating is not valid." });
  assert.deepEqual(received, []);
});

test("a config others can read, or that cannot be used, is refused with the reason", async () => {
  const cases = [
    [community(), 0o644, /chmod 600/],
    ["{", 0o600, /not valid JSON/],
    [community({ endpoint: "ratings" }), 0o600, /not a web address/],
    [community({ endpoint: "http://ratings.example/" }), 0o600, /must be an https address/],
    [community({ endpoint: "https://me:secret@ratings.example/" }), 0o600, /must be an https address/],
    [community({ headers: { Authorization: 1 } }), 0o600, /headers .* not valid/],
    [community({ headers: { "Bad name": "x" } }), 0o600, /headers .* not valid/],
  ];
  for (const [config, mode, error] of cases) {
    configure(config, mode);
    const reply = await status();
    assert.equal(reply.ok, false);
    assert.match(reply.error, error);
  }
  assert.deepEqual(received, []);
});

test("every answer but 200 {ok:true} is a failure, and a redirect is not followed", async () => {
  configure(community());
  const cases = [
    [(r) => r.writeHead(401).end(), /refused the credential \(HTTP 401\)/],
    [(r) => r.writeHead(500).end("private detail"), /did not save it \(HTTP 500\)\.$/],
    [(r) => r.end('{"ok":false}'), /did not save it/],
    [(r) => r.end("<html>"), /did not save it/],
    [(r) => r.writeHead(302, { location: `${endpoint}/elsewhere` }).end(), /did not save it \(HTTP 302\)/],
    [(r) => r.end("x".repeat(70_000)), /too long/],
    [(r) => r.destroy(), /could not be reached/],
  ];
  for (const [answer, error] of cases) {
    respond = answer;
    const reply = await rate();
    assert.equal(reply.ok, false);
    assert.match(reply.error, error);
  }
  assert.equal(received.splice(0).length, cases.length);
});

test("a service that does not answer is given up before Buzz's 5 seconds", async () => {
  configure(community());
  respond = () => {};
  const started = Date.now();
  assert.deepEqual(await rate(), { ok: false, error: "the rating service took too long to answer." });
  assert.ok(Date.now() - started < 5000);
});
