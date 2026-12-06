// the hosted diff source, exercised with real git against a fixture
// repository, over file:// and over smart HTTP that demands a bearer token.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  HostedDiffError,
  canonicalCloneUrl,
  clearReviewCache,
  hostedCloneUrls,
  loadHostedDiff,
  reviewCacheUsage,
} from "../review-source/index.js";
import { nodeHost } from "../review-source/node-host.mjs";

const scratch = mkdtempSync(join(tmpdir(), "review-source-"));
const work = join(scratch, "work");
const remote = join(scratch, "remotes", "fixture.git");
const GOOD_TOKEN = "fixture-read-token";
const isolated = {
  ...process.env,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: join(scratch, "no-global-config"),
  GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.invalid",
  GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.invalid",
};
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env: isolated, encoding: "utf8" }).trim();

const commits = {};
let server;
let httpUrl;
let requests = [];

function commitFile(name, content, message) {
  writeFileSync(join(work, name), content);
  git(work, "add", "--all");
  git(work, "commit", "--quiet", "-m", message);
  return git(work, "rev-parse", "HEAD");
}

// `git http-backend` behind a token check: the same protocol a hosted remote speaks.
function serveGit(projectRoot) {
  return createServer((request, response) => {
    requests.push({ url: request.url, authorization: request.headers.authorization ?? null });
    if (request.headers.authorization !== `Bearer ${GOOD_TOKEN}`) {
      response.writeHead(401, { "www-authenticate": 'Bearer realm="fixture"' }).end("token required\n");
      return;
    }
    const url = new URL(request.url, "http://fixture.invalid");
    const env = {
      ...isolated,
      GIT_PROJECT_ROOT: projectRoot,
      GIT_HTTP_EXPORT_ALL: "1",
      REQUEST_METHOD: request.method,
      PATH_INFO: url.pathname,
      QUERY_STRING: url.search.slice(1),
      CONTENT_TYPE: request.headers["content-type"] ?? "",
      ...(request.headers["content-length"] ? { CONTENT_LENGTH: request.headers["content-length"] } : {}),
      ...(request.headers["content-encoding"] ? { HTTP_CONTENT_ENCODING: request.headers["content-encoding"] } : {}),
      ...(request.headers["git-protocol"] ? { GIT_PROTOCOL: request.headers["git-protocol"] } : {}),
      REMOTE_ADDR: "127.0.0.1",
    };
    const backend = spawn("git", ["http-backend"], { env, stdio: ["pipe", "pipe", "inherit"] });
    request.pipe(backend.stdin);
    backend.stdin.on("error", () => undefined);
    let pending = Buffer.alloc(0);
    let headersSent = false;
    backend.stdout.on("data", (chunk) => {
      if (headersSent) return void response.write(chunk);
      pending = Buffer.concat([pending, chunk]);
      const end = pending.indexOf("\r\n\r\n");
      if (end === -1) return;
      let status = 200;
      const headers = {};
      for (const line of pending.subarray(0, end).toString("latin1").split("\r\n")) {
        const at = line.indexOf(":");
        const name = line.slice(0, at).toLowerCase();
        const value = line.slice(at + 1).trim();
        if (name === "status") status = Number.parseInt(value, 10);
        else headers[name] = value;
      }
      response.writeHead(status, headers);
      response.write(pending.subarray(end + 4));
      headersSent = true;
    });
    backend.on("close", () => response.end());
  });
}

before(async () => {
  git(scratch, "init", "--quiet", "--initial-branch=main", work);
  commits.root = commitFile("readme.txt", "one\n", "Start");
  commits.base = commitFile("readme.txt", "one\ntwo\n", "Base");
  git(work, "checkout", "--quiet", "-b", "change");
  commits.head = commitFile("readme.txt", "one\ntwo\nthree\n", "Change under review");
  commits.next = commitFile("big.txt", `${"0123456789abcdef".repeat(4096)}\n`, "A second change");
  commits.absent = "f".repeat(40);
  git(scratch, "clone", "--quiet", "--bare", work, remote);
  // A hosted remote serves commits by id; upstream git needs this said for protocol v0.
  git(remote, "config", "uploadpack.allowAnySHA1InWant", "true");
  server = serveGit(join(scratch, "remotes"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  httpUrl = `http://127.0.0.1:${server.address().port}/fixture.git`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(scratch, { recursive: true, force: true });
});

let cacheCount = 0;
const newCache = () => join(scratch, `cache-${++cacheCount}`);
const review = (overrides = {}) => ({ id: "a".repeat(64), commit: commits.head, mergeBase: commits.base, ...overrides });
const fileUrl = () => pathToFileURL(remote).href;
// The module accepts only https:// and file://. The fixture speaks plain HTTP on
// loopback, so the test host rewrites the one https URL git is given.
const HTTPS_FIXTURE = "https://fixture.invalid/fixture.git";
function httpHost() {
  const host = nodeHost();
  const spawnGit = host.spawn;
  host.spawn = (id, options) => spawnGit(id, {
    ...options,
    args: ["-c", "protocol.http.allow=always", "-c", `url.${httpUrl}.insteadOf=${HTTPS_FIXTURE}`, ...options.args],
    env: Object.fromEntries(Object.entries(options.env ?? {}).map(([name, value]) =>
      [name, typeof value === "string" && name.startsWith("GIT_CONFIG_KEY_") ? value.replace(HTTPS_FIXTURE, httpUrl) : value])),
  });
  return host;
}
const rejectsWith = (promise, code) => assert.rejects(promise, (error) => {
  assert.ok(error instanceof HostedDiffError, `expected a HostedDiffError, got ${error}`);
  assert.equal(error.code, code, `${error.message} ${error.detail}`);
  return true;
});

test("clone URLs keep only distinct https and file addresses, five at most", () => {
  assert.deepEqual(
    hostedCloneUrls(["https://a.example/r.git", " https://a.example/r.git ", "ssh://a.example/r.git", "ext::sh -c id", "file:///r", "https://a b/r.git"]),
    ["https://a.example/r.git", "file:///r"],
  );
  assert.equal(canonicalCloneUrl("https://a.example/x/../r.git"), null);
  assert.equal(canonicalCloneUrl("https://A.Example:443/r.git"), "https://a.example/r.git");
  assert.equal(hostedCloneUrls(Array.from({ length: 9 }, (_, index) => `https://a.example/${index}.git`)).length, 5);
});

test("a review's diff comes from the hosted repository with no checkout", async () => {
  const cacheDirectory = newCache();
  const loaded = await loadHostedDiff(nodeHost(), review(), { cloneUrls: [fileUrl()], cacheDirectory });
  assert.equal(loaded.source, fileUrl());
  assert.equal(loaded.diff, git(work, "diff", "--no-ext-diff", "--no-textconv", "--full-index", `${commits.base}..${commits.head}`, "--") + "\n");
  assert.match(loaded.diff, /^\+three$/m);
  await loaded.maintenance;
  // Only the two named commits were fetched, each without its history.
  assert.equal(git(cacheDirectory, "--git-dir=.", "rev-list", "--count", "--all"), "2");
});

test("a second load is served from the cache without asking the remote", async () => {
  const cacheDirectory = newCache();
  const host = nodeHost();
  await (await loadHostedDiff(host, review(), { cloneUrls: [fileUrl()], cacheDirectory })).maintenance;
  host.calls.length = 0;
  const again = await loadHostedDiff(host, review(), { cloneUrls: ["file:///nowhere/at/all.git"], cacheDirectory });
  assert.equal(again.source, null);
  assert.match(again.diff, /^\+three$/m);
  assert.ok(!host.calls.some((call) => call.args.includes("fetch")));
});

test("with no merge base the diff is the head commit against its parent", async () => {
  const loaded = await loadHostedDiff(nodeHost(), review({ mergeBase: null }), { cloneUrls: [fileUrl()], cacheDirectory: newCache() });
  assert.equal(loaded.diff, git(work, "diff", "--no-ext-diff", "--no-textconv", "--full-index", `${commits.base}..${commits.head}`, "--") + "\n");
  assert.doesNotMatch(loaded.diff, /new file mode/);
});

test("the reviewer's own git configuration cannot change the reviewed bytes", async () => {
  const home = join(scratch, "home");
  execFileSync("git", ["config", "--file", join(scratch, "user-gitconfig"), "diff.noprefix", "true"], { env: isolated });
  const host = nodeHost();
  const spawnGit = host.spawn;
  // The app's environment points at a hostile global file; the module must override it.
  host.spawn = (id, options) => spawnGit(id, { ...options, env: { HOME: home, XDG_CONFIG_HOME: home, ...options.env } });
  process.env.GIT_CONFIG_GLOBAL = join(scratch, "user-gitconfig");
  try {
    const loaded = await loadHostedDiff(host, review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache() });
    assert.match(loaded.diff, /^diff --git a\/readme\.txt b\/readme\.txt$/m);
  } finally {
    delete process.env.GIT_CONFIG_GLOBAL;
  }
});

test("a token reaches git through its environment only, and the diff loads", async () => {
  requests = [];
  const host = httpHost();
  const asked = [];
  const loaded = await loadHostedDiff(host, review(), {
    cloneUrls: [HTTPS_FIXTURE],
    cacheDirectory: newCache(),
    access: (url, { refresh }) => { asked.push({ url, refresh }); return { token: GOOD_TOKEN }; },
  });
  assert.match(loaded.diff, /^\+three$/m);
  assert.deepEqual(asked, [{ url: HTTPS_FIXTURE, refresh: false }]);
  assert.ok(requests.length > 0 && requests.every((request) => request.authorization === `Bearer ${GOOD_TOKEN}`));
  assert.ok(host.calls.every((call) => !call.args.join(" ").includes(GOOD_TOKEN)), "the token must never be an argument");
  const fetch = host.calls.find((call) => call.args.includes("fetch"));
  assert.match(fetch.env.GIT_CONFIG_KEY_0, /^http\..+\.extraHeader$/);
  await loaded.maintenance;
});

test("the token is not written into the cache repository", async () => {
  const cacheDirectory = newCache();
  const loaded = await loadHostedDiff(httpHost(), review(), { cloneUrls: [HTTPS_FIXTURE], cacheDirectory, access: () => GOOD_TOKEN });
  await loaded.maintenance;
  assert.doesNotMatch(readFileSync(join(cacheDirectory, "config"), "utf8"), new RegExp(GOOD_TOKEN));
  // grep exits 1 when no file under the cache contains the token.
  assert.equal(spawnSync("grep", ["-rl", GOOD_TOKEN, cacheDirectory], { encoding: "utf8" }).status, 1);
});

test("a clone URL that git and a URL parser read differently is never used", async () => {
  // git reads the host after the last "@"; a URL parser reads the one before the backslash.
  const strays = [];
  const listener = createServer((request, response) => { strays.push(request.headers.authorization ?? null); response.writeHead(401).end(); });
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const evil = `127.0.0.1:${listener.address().port}`;
  try {
    for (const url of [
      `https://artifacts.example\\@${evil}/r.git`,
      `https://artifacts.example%5C@${evil}/r.git`,
      `https://user:pass@${evil}/r.git`,
      `https://artifacts.example@${evil}/r.git`,
      `https://${evil}/r.git?x=1`,
      `https://${evil}/r.git#x`,
      `https://${evil}/a%2Fb.git`,
      "file://remote.example/share/r.git",
      "file:////remote.example/share/r.git",
    ]) {
      assert.equal(canonicalCloneUrl(url), null, url);
      const asked = [];
      await rejectsWith(loadHostedDiff(nodeHost(), review(), {
        cloneUrls: [url], cacheDirectory: newCache(), access: (seen) => { asked.push(seen); return GOOD_TOKEN; },
      }), "no-source");
      assert.deepEqual(asked, [], "no token is requested for a refused URL");
    }
    assert.deepEqual(strays, []);
  } finally {
    await new Promise((resolve) => listener.close(resolve));
  }
});

test("the token does not follow a redirect to another host", async () => {
  const strays = [];
  const hits = [];
  const other = createServer((request, response) => { strays.push(request.headers.authorization ?? null); response.writeHead(404).end(); });
  await new Promise((resolve) => other.listen(0, "127.0.0.1", resolve));
  const redirecting = createServer((request, response) => {
    hits.push(request.headers.authorization ?? null);
    response.writeHead(302, { location: `http://127.0.0.1:${other.address().port}${request.url}` }).end();
  });
  await new Promise((resolve) => redirecting.listen(0, "127.0.0.1", resolve));
  const from = "https://redirect.invalid/r.git";
  const to = `http://127.0.0.1:${redirecting.address().port}/r.git`;
  const host = nodeHost();
  const spawnGit = host.spawn;
  host.spawn = (id, options) => spawnGit(id, {
    ...options,
    args: ["-c", "protocol.http.allow=always", "-c", `url.${to}.insteadOf=${from}`, ...options.args],
    env: Object.fromEntries(Object.entries(options.env ?? {}).map(([name, value]) =>
      [name, typeof value === "string" && name.startsWith("GIT_CONFIG_KEY_") ? value.replace(from, to) : value])),
  });
  try {
    await assert.rejects(loadHostedDiff(host, review(), { cloneUrls: [from], cacheDirectory: newCache(), access: () => GOOD_TOKEN }), HostedDiffError);
    assert.ok(hits.includes(`Bearer ${GOOD_TOKEN}`), "the named host was asked with the token");
    assert.deepEqual(strays, [], "the redirect target must receive nothing");
  } finally {
    await new Promise((resolve) => other.close(resolve));
    await new Promise((resolve) => redirecting.close(resolve));
  }
});

test("no access on this computer is a stated condition, not an empty diff", async () => {
  requests = [];
  await rejectsWith(loadHostedDiff(httpHost(), review(), { cloneUrls: [HTTPS_FIXTURE], cacheDirectory: newCache() }), "token-missing");
  await rejectsWith(loadHostedDiff(httpHost(), review(), { cloneUrls: [HTTPS_FIXTURE], cacheDirectory: newCache(), access: () => null }), "token-missing");
  assert.equal(requests.length, 0, "nothing is sent without a token");
  const host = httpHost();
  await rejectsWith(loadHostedDiff(host, review(), { cloneUrls: [HTTPS_FIXTURE], cacheDirectory: newCache() }), "token-missing");
  await reviewCacheUsage(host, { cacheDirectory: newCache() });
  assert.ok(!host.calls.some((call) => call.args.includes("gc")), "no cleanup runs when nothing was fetched");
});

test("an expired token is renewed once, and a refused one is reported as refused", async () => {
  const asked = [];
  const renewed = await loadHostedDiff(httpHost(), review(), {
    cloneUrls: [HTTPS_FIXTURE],
    cacheDirectory: newCache(),
    access: (_url, { refresh }) => { asked.push(refresh); return { token: refresh ? GOOD_TOKEN : "expired-token" }; },
  });
  assert.match(renewed.diff, /^\+three$/m);
  assert.deepEqual(asked, [false, true]);

  const refusal = loadHostedDiff(httpHost(), review(), { cloneUrls: [HTTPS_FIXTURE], cacheDirectory: newCache(), access: () => ({ token: "expired-token" }) });
  await rejectsWith(refusal, "token-refused");
  await refusal.catch((error) => {
    assert.match(error.message, /expired or no longer grants access/);
    assert.doesNotMatch(`${error.message} ${error.detail}`, /expired-token/);
  });
});

test("commits the remote does not have are reported as missing", async () => {
  await rejectsWith(loadHostedDiff(nodeHost(), review({ commit: commits.absent }), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "not-found");
});

test("a host that answers a missing commit with a server error is still read as missing", async () => {
  // Cloudflare Artifacts answered HTTP 500 to a want for an unknown commit (observed 2026-11-29).
  const host = nodeHost();
  const spawnGit = host.spawn;
  host.spawn = (id, options) => options.args.includes("fetch")
    ? spawnGit(id, { ...options, args: ["-c", "alias.fail=!echo 'error: RPC failed; HTTP 500' >&2; exit 128", "fail"] })
    : spawnGit(id, options);
  await rejectsWith(loadHostedDiff(host, review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "not-found");
  await rejectsWith(
    loadHostedDiff(nodeHost(), review(), { cloneUrls: [pathToFileURL(join(scratch, "remotes", "missing.git")).href], cacheDirectory: newCache() }),
    "not-found",
  );
  const offline = nodeHost();
  const spawnOffline = offline.spawn;
  offline.spawn = (id, options) => options.args.some((arg) => arg === "fetch" || arg === "ls-remote")
    ? spawnOffline(id, { ...options, args: ["-c", "alias.fail=!echo 'fatal: unable to access: Could not resolve host' >&2; exit 128", "fail"] })
    : spawnOffline(id, options);
  await rejectsWith(loadHostedDiff(offline, review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "unavailable");
  // A local failure is never called "not pushed", even though a listing would work.
  const full = nodeHost();
  const spawnFull = full.spawn;
  full.spawn = (id, options) => options.args.includes("fetch")
    ? spawnFull(id, { ...options, args: ["-c", "alias.fail=!echo 'fatal: unable to write file: No space left on device' >&2; exit 128", "fail"] })
    : spawnFull(id, options);
  await rejectsWith(loadHostedDiff(full, review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "unavailable");
});

test("a review with no usable clone URL says so", async () => {
  await rejectsWith(loadHostedDiff(nodeHost(), review(), { cloneUrls: ["ssh://example.invalid/r.git"], cacheDirectory: newCache() }), "no-source");
  await rejectsWith(loadHostedDiff({}, review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "desktop-required");
});

test("a second clone URL serves the review when the first cannot", async () => {
  const loaded = await loadHostedDiff(nodeHost(), review(), {
    cloneUrls: [pathToFileURL(join(scratch, "remotes", "missing.git")).href, fileUrl()],
    cacheDirectory: newCache(),
  });
  assert.equal(loaded.source, fileUrl());
});

test("the cache keeps a bounded number of reviews and releases the rest", async () => {
  const cacheDirectory = newCache();
  const host = nodeHost();
  let clock = 1_000;
  const options = { cloneUrls: [fileUrl()], cacheDirectory, now: () => ++clock, limits: { maxReviews: 1 } };
  await (await loadHostedDiff(host, review({ id: "b".repeat(64), commit: commits.next, mergeBase: commits.head }), options)).maintenance;
  assert.equal(git(cacheDirectory, "--git-dir=.", "cat-file", "-t", commits.next), "commit");
  const second = await loadHostedDiff(host, review(), options);
  assert.deepEqual(await second.maintenance, { bytes: (await reviewCacheUsage(host, { cacheDirectory })).bytes, reviews: 1, removed: 1 });
  // The evicted review's own commit is gone from disk, not merely unreferenced.
  assert.throws(() => git(cacheDirectory, "--git-dir=.", "cat-file", "-e", commits.next));
  assert.equal(git(cacheDirectory, "--git-dir=.", "cat-file", "-t", commits.head), "commit");
});

test("the cache evicts older reviews to stay under its size bound", async () => {
  const cacheDirectory = newCache();
  const host = nodeHost();
  let clock = 5_000;
  const options = { cloneUrls: [fileUrl()], cacheDirectory, now: () => ++clock };
  await (await loadHostedDiff(host, review({ id: "c".repeat(64), commit: commits.next, mergeBase: commits.head }), options)).maintenance;
  const before = await reviewCacheUsage(host, { cacheDirectory });
  assert.equal(before.reviews, 1);
  const result = await (await loadHostedDiff(host, review(), { ...options, limits: { maxBytes: 1 } })).maintenance;
  assert.equal(result.reviews, 1);
  assert.equal(result.removed, 1);
  assert.throws(() => git(cacheDirectory, "--git-dir=.", "cat-file", "-e", commits.next));
});

test("reopening a review does not count it twice", async () => {
  const cacheDirectory = newCache();
  const host = nodeHost();
  let clock = 9_000;
  const options = { cloneUrls: [fileUrl()], cacheDirectory, now: () => ++clock };
  for (let round = 0; round < 3; round += 1) await (await loadHostedDiff(host, review(), options)).maintenance;
  assert.equal((await reviewCacheUsage(host, { cacheDirectory })).reviews, 1);
});

test("clearing the cache forgets every review", async () => {
  const cacheDirectory = newCache();
  const host = nodeHost();
  await (await loadHostedDiff(host, review(), { cloneUrls: [fileUrl()], cacheDirectory })).maintenance;
  const cleared = await clearReviewCache(host, { cacheDirectory });
  assert.equal(cleared.reviews, 0);
  assert.equal(cleared.removed, 1);
  assert.throws(() => git(cacheDirectory, "--git-dir=.", "cat-file", "-e", commits.head));
});

test("a diff over the size limit is refused, not truncated", async () => {
  git(work, "checkout", "--quiet", "-B", "huge", commits.head);
  writeFileSync(join(work, "huge.txt"), `${"x".repeat(1023)}\n`.repeat(17 * 1024));
  git(work, "add", "--all");
  git(work, "commit", "--quiet", "-m", "Huge");
  const huge = git(work, "rev-parse", "HEAD");
  git(work, "push", "--quiet", remote, "huge");
  await rejectsWith(loadHostedDiff(nodeHost(), review({ id: "d".repeat(64), commit: huge, mergeBase: commits.head }), { cloneUrls: [fileUrl()], cacheDirectory: newCache() }), "too-large");
});

test("cancelling stops the load", async () => {
  const controller = new AbortController();
  controller.abort(new Error("cancelled by the reviewer"));
  await assert.rejects(
    loadHostedDiff(nodeHost(), review(), { cloneUrls: [fileUrl()], cacheDirectory: newCache(), signal: controller.signal }),
    /cancelled by the reviewer/,
  );
});
