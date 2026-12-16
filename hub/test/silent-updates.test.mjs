// Silent updates: signature checks, the fail-closed gates in runSilentUpdate, and hub/updater.sh itself.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import {
  BUZZ_VERSIONS_ASSET, POLICY_MARKER, POLICY_TAG, RELEASES, SILENT_SIGNER, SUMS_MARKER, apply, buzzodzAsset, fallbackBuzzodzVersion, meetsMinimum, parseBuzzVersions, MIN_BUZZ, parseSums, runningBuzzVersion, runSilentUpdate, schnorrVerify,
  silentUpdateLines, silentUpdater, silentUnchanged, parseApplyOutput, updateNotifications, NEEDS_OK_GAP_MS, SILENT_PROBLEMS, verifyDetached,
  SILENT_POLL_MS, SILENT_RUN_LIMIT_MS,
} from "../plugin.js";

const SCRIPT = readFileSync(new URL("../updater.sh", import.meta.url), "utf8").replace(/\n$/, "");
const sha = (text) => createHash("sha256").update(text).digest("hex");
const key = generateSecretKey();
const signer = getPublicKey(key);
const sign = (text, marker, sk = key) =>
  JSON.stringify(finalizeEvent({ kind: 1064, created_at: 1_700_000_000, content: "", tags: [["x", sha(text)], ["t", marker]] }, sk));

const VERSION = "1.0.15-preview.3";
const ASSET = `buzzodz-${VERSION}-aarch64-apple-darwin`;
const BINARY = "#!/bin/sh\necho 'Status: current'\n";
const POLICY = JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [] }, null, 2) + "\n";
const SUMS = `${sha(BINARY)}  ${ASSET}\n${sha("x")}  buzzodz-${VERSION}-x86_64-apple-darwin\n`;
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit" };

function release(overrides = {}) {
  const files = {
    [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS`]: SUMS,
    [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS.sig`]: sign(SUMS, SUMS_MARKER),
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]: POLICY,
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign(POLICY, POLICY_MARKER),
    ...overrides,
  };
  return files;
}

function fakeHost({ files = release(), version = VERSION, machine = "arm64", exit = 0, stdout = "Status: current\n" } = {}) {
  const spawned = [];
  return {
    spawned,
    runtime: { __TAURI_INTERNALS__: { invoke: async () => version } },
    runCommand: async (id) => (id === "machine" ? machine : null),
    request: async ({ url }) => {
      if (url in files && files[url] !== undefined) {
        const body = files[url];
        if (body?.redirect) return { status: 302, headers: { Location: body.redirect }, body: "" };
        return { status: 200, headers: {}, body };
      }
      return { status: 404, headers: {}, body: "Not Found" };
    },
    spawn: async (id, { args, onStdout }) => {
      spawned.push({ id, args });
      onStdout?.(stdout);
      return { end: async () => {}, exited: Promise.resolve(exit) };
    },
  };
}
const run = (host, extra = {}) => runSilentUpdate({ host, runtime: host.runtime, nav: MAC, signer, ...extra });

test("schnorrVerify agrees with nostr-tools and rejects tampering", async () => {
  const event = JSON.parse(sign("hello", POLICY_MARKER));
  assert.equal(await schnorrVerify(event.sig, event.id, signer), true);
  const flipped = event.sig.slice(0, 127) + (event.sig[127] === "0" ? "1" : "0");
  assert.equal(await schnorrVerify(flipped, event.id, signer), false);
  assert.equal(await schnorrVerify(event.sig, sha("other"), signer), false);
  assert.equal(await schnorrVerify(event.sig, event.id, getPublicKey(generateSecretKey())), false);
  assert.equal(await schnorrVerify("zz", event.id, signer), false);
});

test("verifyDetached: right bytes, key and purpose only", async () => {
  assert.equal((await verifyDetached(POLICY, sign(POLICY, POLICY_MARKER), POLICY_MARKER, signer)).ok, true);
  assert.equal((await verifyDetached(POLICY + " ", sign(POLICY, POLICY_MARKER), POLICY_MARKER, signer)).reason, "signature is for other bytes");
  // A SHA256SUMS signature cannot stand in for a policy signature, and the other way round.
  assert.equal((await verifyDetached(POLICY, sign(POLICY, SUMS_MARKER), POLICY_MARKER, signer)).reason, "signature is for another purpose");
  assert.equal((await verifyDetached(SUMS, sign(SUMS, POLICY_MARKER), SUMS_MARKER, signer)).reason, "signature is for another purpose");
  assert.equal((await verifyDetached(POLICY, sign(POLICY, POLICY_MARKER, generateSecretKey()), POLICY_MARKER, signer)).reason, "signed by another key");
  const forged = { ...JSON.parse(sign(POLICY, POLICY_MARKER)), created_at: 1 };
  assert.equal((await verifyDetached(POLICY, JSON.stringify(forged), POLICY_MARKER, signer)).reason, "signature event id mismatch");
  assert.match(SILENT_SIGNER, /^[0-9a-f]{64}$/);
});

test("asset names and SHA256SUMS", () => {
  assert.deepEqual(buzzodzAsset(" 1.0.15-preview.3\n", "arm64\n"), { tag: "buzzodz-v1.0.15-preview.3", name: ASSET });
  assert.equal(buzzodzAsset("1.0.12", "x86_64").name, "buzzodz-1.0.12-x86_64-apple-darwin");
  for (const [v, m] of [["", "arm64"], ["1.0", "arm64"], ["1.0.12;rm", "arm64"], ["1.0.12", "ppc"], [null, null]]) assert.equal(buzzodzAsset(v, m), null);
  assert.equal(parseSums(SUMS).get(ASSET), sha(BINARY));
  assert.equal(parseSums("junk\n../x  y").size, 0);
});

test("applies with the signed hashes", async () => {
  const files = release();
  const host = fakeHost({ files });
  const log = [];
  const result = await run(host, { log: (l) => log.push(l) });
  assert.equal(result.outcome, "applied", log.join("\n"));
  assert.deepEqual(host.spawned, [{ id: "apply-updates", args: [sha(POLICY), sha(files[`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]), ASSET, sha(BINARY), `buzzodz-v${VERSION}`, POLICY_TAG] }]);
  assert.equal(log.at(-1), "applied");
});

test("a triggered run reuses what it verified: only the policy is downloaded again", async () => {
  const files = release();
  const fetched = [];
  const commands = [];
  const host = fakeHost({ files });
  const { request, runCommand } = host;
  host.request = async (r) => { fetched.push(r.url); return request(r); };
  host.runCommand = async (id) => { commands.push(id); return runCommand(id); };
  const cache = {};
  assert.equal((await run(host, { cache })).outcome, "applied");
  assert.equal(fetched.length, 4);
  fetched.length = 0;
  assert.equal((await run(host, { cache })).outcome, "applied");
  assert.deepEqual(fetched, [`${RELEASES}${POLICY_TAG}/managed-plugins.json`], "same policy: no signature or SHA256SUMS download");
  assert.deepEqual(commands, ["machine"], "only the architecture requires a command");
  assert.deepEqual(host.spawned[1].args, host.spawned[0].args);

  // A new policy is verified again, and one whose signature fails never reaches the updater.
  const next = POLICY.replace("[]", "[ ]");
  files[`${RELEASES}${POLICY_TAG}/managed-plugins.json`] = next;
  files[`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`] = sign(next, POLICY_MARKER, generateSecretKey());
  const bad = await run(host, { cache });
  assert.equal(bad.outcome, "failed");
  assert.match(bad.reason, /signed by another key/);
  assert.equal(host.spawned.length, 2);
  files[`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`] = sign(next, POLICY_MARKER);
  fetched.length = 0;
  assert.equal((await run(host, { cache })).outcome, "applied");
  assert.deepEqual(fetched, [`${RELEASES}${POLICY_TAG}/managed-plugins.json`, `${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]);
  assert.equal(host.spawned[2].args[0], sha(next));

  // Exit 65 (a download no longer matches its hash) drops the verified hashes, so the next run checks afresh.
  const changed = fakeHost({ files: release(), exit: 65 });
  const c2 = {};
  await run(changed, { cache: c2 });
  assert.equal(c2.policy, undefined);
  assert.equal(c2.binaries, undefined);
});

test("follows GitHub's redirect only to a declared origin", async () => {
  const sumsUrl = `${RELEASES}buzzodz-v${VERSION}/SHA256SUMS`;
  const ok = release({ [sumsUrl]: { redirect: "https://release-assets.githubusercontent.com/x" }, "https://release-assets.githubusercontent.com/x": SUMS });
  assert.equal((await run(fakeHost({ files: ok }))).outcome, "applied");
  const bad = release({ [sumsUrl]: { redirect: "https://evil.example/x" } });
  const host = fakeHost({ files: bad });
  assert.equal((await run(host)).outcome, "failed");
  assert.equal(host.spawned.length, 0);
});

// Every gate below fails closed: nothing is started, and the reason is logged for Diagnostics.
for (const [name, options, reason] of [
  ["bad SHA256SUMS signature", { files: release({ [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS.sig`]: sign(SUMS, SUMS_MARKER, generateSecretKey()) }) }, /SHA256SUMS: signed by another key/],
  ["tampered SHA256SUMS", { files: release({ [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS`]: SUMS.replace(/^./, "0") }) }, /SHA256SUMS: signature is for other bytes/],
  ["unsigned policy", { files: release({ [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: undefined }) }, /policy is unsigned/],
  ["policy signed as SHA256SUMS", { files: release({ [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign(POLICY, SUMS_MARKER) }) }, /policy: signature is for another purpose/],
  ["version 1 policy", { files: release({ [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]: "{\"version\":1}", [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign("{\"version\":1}", POLICY_MARKER) }) }, /not Enrich Layer's version 2/],
  ["version not in SHA256SUMS", { files: release({ [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS`]: "", [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS.sig`]: sign("", SUMS_MARKER) }) }, /lists no buzzodz/],
]) {
  test(`fails closed: ${name}`, async () => {
    const host = fakeHost(options);
    const log = [];
    const result = await run(host, { log: (l) => log.push(l) });
    assert.equal(result.outcome, "failed");
    assert.match(result.reason, reason);
    assert.equal(host.spawned.length, 0);
    assert.match(log.join("\n"), reason);
    // Once the policy checked out, the failure carries its hash (a settled review stays settled); never before.
    assert.equal(result.policySha, /policy|version 2/.test(name) ? undefined : sha(POLICY));
  });
}

test("fails closed on the updater's exit codes", async () => {
  for (const [code, outcome, reason] of [[65, "failed", /did not match its signed SHA-256/], [70, "failed", /buzzodz failed/], [75, "skipped", /in progress/], [1, "failed", /exit 1/]]) {
    const result = await run(fakeHost({ exit: code }));
    assert.equal(result.outcome, outcome, String(code));
    assert.match(result.reason, reason);
    assert.equal(result.policySha, sha(POLICY), String(code));
  }
  const unsigned = await run(fakeHost({ stdout: "Not signed by the build's policy signer: entries are recommendations\n" }));
  assert.equal(unsigned.outcome, "failed");
  assert.equal((await run(fakeHost({ exit: 66 }))).outcome, "applied");
});

// A Buzz version without its own buzzodz release runs the newest supported older one (fallbackBuzzodzVersion).
const CATALOG_URL = `${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`;
const sumsFor = (v) => `${sha(BINARY)}  buzzodz-${v}-aarch64-apple-darwin\n${sha("x")}  buzzodz-${v}-x86_64-apple-darwin\n`;
const published = (v, sums = sumsFor(v)) => ({ [`${RELEASES}buzzodz-v${v}/SHA256SUMS`]: sums, [`${RELEASES}buzzodz-v${v}/SHA256SUMS.sig`]: sign(sums, SUMS_MARKER) });
/** The policy, a buzzodz release for each of supported, and the catalog listing them. */
function fallbackFiles(supported) {
  const files = release({ [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS`]: undefined, [`${RELEASES}buzzodz-v${VERSION}/SHA256SUMS.sig`]: undefined });
  for (const v of supported) Object.assign(files, published(v));
  files[CATALOG_URL] = JSON.stringify({ supported });
  return files;
}
/** A fake host that records the URLs it was asked for. */
function watchedHost(options) {
  const host = fakeHost(options);
  const request = host.request;
  host.urls = [];
  host.request = (req) => { host.urls.push(req.url); return request(req); };
  return host;
}
const ranBuzzodzOf = (host, v) => {
  assert.equal(host.spawned.length, 1);
  assert.deepEqual(host.spawned[0].args.slice(2).filter((_, i) => i !== 1), [`buzzodz-${v}-aarch64-apple-darwin`, `buzzodz-v${v}`, POLICY_TAG]);
  assert.equal(host.spawned[0].args[3], sha(BINARY));
};

test("the minimum Buzz version: 1.0.14, release versions only", () => {
  assert.equal(MIN_BUZZ, "1.0.14");
  for (const v of ["1.0.14", "1.0.15-preview.1", "1.0.15", "1.1.0", "2.0.0"]) assert.equal(meetsMinimum(v), true, v);
  for (const v of ["1.0.13", "1.0.14-preview.9", "1.0.12-preview.7", "1.0.11", "1.0.1", "1.0.14+abc", " 1.0.14", "", undefined, null, "1.0", "1.0.14;x"]) assert.equal(meetsMinimum(v), false, String(v));
});

test("fallbackBuzzodzVersion: newest supported older version, from the minimum up, never newer", () => {
  const p = (n) => `1.0.15-preview.${n}`;
  assert.equal(fallbackBuzzodzVersion(p(5), [p(4), p(3), "1.0.14"]), p(4));
  assert.equal(fallbackBuzzodzVersion(p(6), [p(3), p(5), p(4), "1.0.14"]), p(5), "order in the catalog does not matter");
  assert.equal(fallbackBuzzodzVersion("1.0.15", [p(5), p(4), "1.0.14"]), p(5), "a stable release falls back to its newest preview");
  assert.equal(fallbackBuzzodzVersion("1.0.16", ["1.0.17", "1.0.15", p(5)]), "1.0.15", "never newer");
  assert.equal(fallbackBuzzodzVersion(p(2), [p(3), p(4)]), undefined, "every build is newer");
  assert.equal(fallbackBuzzodzVersion(p(9), ["1.0.12-preview.7", "1.0.11"]), undefined, "only builds below the minimum");
  assert.equal(fallbackBuzzodzVersion(p(6), []), undefined, "an empty catalog");
  // Read from the published file: only `supported` counts, anything that is not a version is dropped.
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: [p(5), "<b>", 3] })), [p(5)]);
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: [p(5)], stable: "1.0.11", noFallback: [p(6)], fallbackFloor: "1.0.12-preview.0" })), [p(5)], "an older catalog's other fields are ignored");
  for (const text of ["not json", "[]", "{}", JSON.stringify({ supported: "1.0.14" })]) assert.equal(parseBuzzVersions(text), undefined, text);
});

test("below the minimum, or with an unreadable version, only the policy is checked and nothing runs", async () => {
  for (const [version, shown] of [["1.0.13", "1.0.13"], ["1.0.12-preview.7", "1.0.12-preview.7"], ["1.0.11", "1.0.11"], ["1.0.1", "1.0.1"], ["1.0.15+abc", "1.0.15+abc"], [null, undefined], ["", undefined]]) {
    const host = watchedHost({ files: fallbackFiles(["1.0.14"]), version });
    const result = await run(host);
    assert.equal(result.outcome, "failed", String(version));
    assert.deepEqual(result.unsupported, shown ? { version: shown } : {}, String(version));
    assert.match(result.reason, /automatic updates need Buzz 1\.0\.14 or newer/);
    assert.equal(result.problem, undefined);
    assert.equal(host.spawned.length, 0, String(version));
    assert.deepEqual(host.urls, [`${RELEASES}${POLICY_TAG}/managed-plugins.json`, `${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`], String(version));
    assert.equal(result.policySha, sha(POLICY), "a settled review stays settled");
  }
});

test("fallback: the exact release is used when it exists, without reading the catalog", async () => {
  const host = watchedHost({ files: { ...fallbackFiles(["1.0.14"]), ...release() } });
  const result = await run(host);
  assert.equal(result.outcome, "applied");
  assert.equal(result.via, undefined);
  ranBuzzodzOf(host, VERSION);
  assert.equal(host.urls.includes(CATALOG_URL), false);
});

test("fallback: a Buzz without its release runs the newest older buzzodz, checked against its signed SHA256SUMS", async () => {
  for (const [version, supported, via] of [
    ["1.0.15-preview.5", ["1.0.15-preview.4", "1.0.15-preview.3", "1.0.14"], "1.0.15-preview.4"],
    ["1.0.15-preview.1", ["1.0.14"], "1.0.14"],
    ["1.0.15", ["1.0.15-preview.5", "1.0.15-preview.4", "1.0.14"], "1.0.15-preview.5"],
    ["1.0.16", ["1.0.15", "1.0.15-preview.5", "1.0.14"], "1.0.15"],
  ]) {
    const log = [];
    const host = fakeHost({ files: fallbackFiles(supported), version });
    const result = await run(host, { log: (l) => log.push(l) });
    assert.equal(result.outcome, "applied", `${version}: ${log.join("\n")}`);
    assert.equal(result.buzzVersion, version);
    assert.equal(result.via, via);
    ranBuzzodzOf(host, via);
    assert.ok(log.includes(`Buzz ${version}: no buzzodz yet, using buzzodz-v${via}`), log.join("\n"));
  }
});

test("fallback: the choice is not cached; the next run uses the exact release once it is published", async () => {
  const cache = {};
  const files = fallbackFiles(["1.0.15-preview.5"]);
  const first = fakeHost({ files, version: "1.0.15-preview.6" });
  assert.equal((await run(first, { cache })).via, "1.0.15-preview.5");
  const again = fakeHost({ files, version: "1.0.15-preview.6" });
  assert.equal((await run(again, { cache })).via, "1.0.15-preview.5");
  ranBuzzodzOf(again, "1.0.15-preview.5");
  const later = fakeHost({ files: { ...files, ...published("1.0.15-preview.6") }, version: "1.0.15-preview.6" });
  const result = await run(later, { cache });
  assert.equal(result.via, undefined);
  ranBuzzodzOf(later, "1.0.15-preview.6");
});

test("fallback: with no usable older buzzodz the run is a download problem EL Hub retries, never a newer buzzodz", async () => {
  const unreadable = fallbackFiles(["1.0.15-preview.5"]);
  unreadable[CATALOG_URL] = "not json";
  for (const [name, version, files] of [
    ["every build is newer", "1.0.15-preview.2", fallbackFiles(["1.0.15-preview.3", "1.0.15-preview.4"])],
    ["catalog unreadable", "1.0.15-preview.6", unreadable],
    ["no catalog", "1.0.15-preview.6", (({ [CATALOG_URL]: _, ...rest }) => rest)(fallbackFiles(["1.0.15-preview.5"]))],
    ["only builds below the minimum", "1.0.15-preview.9", fallbackFiles(["1.0.12-preview.7", "1.0.11"])],
  ]) {
    const host = fakeHost({ files, version });
    const result = await run(host);
    assert.equal(result.outcome, "failed", name);
    assert.equal(result.problem, "download", name);
    assert.equal(result.unsupported, undefined, name);
    assert.equal(result.via, undefined, name);
    assert.equal(host.spawned.length, 0, name);
  }
});

test("fallback: the older release's SHA256SUMS fails closed like the exact one", async () => {
  const B = "1.0.15-preview.5";
  const badSig = { ...fallbackFiles([B]), [`${RELEASES}buzzodz-v${B}/SHA256SUMS.sig`]: sign(sumsFor(B), SUMS_MARKER, generateSecretKey()) };
  const noEntry = { ...fallbackFiles([B]), ...published(B, `${sha(BINARY)}  buzzodz-${B}-x86_64-apple-darwin\n`) };
  for (const files of [badSig, noEntry]) {
    const host = fakeHost({ files, version: "1.0.15-preview.6" });
    const result = await run(host);
    assert.equal(result.problem, "signature");
    assert.equal(result.unsupported, undefined);
    assert.equal(host.spawned.length, 0);
  }
  const gone = { ...fallbackFiles([B]), [`${RELEASES}buzzodz-v${B}/SHA256SUMS`]: undefined };
  const host = fakeHost({ files: gone, version: "1.0.15-preview.6" });
  assert.equal((await run(host)).problem, "download");
  assert.equal(host.spawned.length, 0);
});

test("fallback: an older buzzodz that refuses the newer Buzz's data (exit 70) waits for this version's own updater", async () => {
  const host = fakeHost({ files: fallbackFiles(["1.0.15-preview.5", "1.0.14"]), version: "1.0.15-preview.6", exit: 70 });
  const result = await run(host);
  assert.equal(result.outcome, "failed");
  assert.match(result.reason, /no buzzodz for Buzz 1\.0\.15-preview\.6 .*buzzodz-v1\.0\.15-preview\.5 failed on it/);
  assert.equal(result.problem, "pending");
  assert.equal(result.unsupported, undefined);
  assert.match(SILENT_PROBLEMS.pending.text, /not published yet.*nothing to do\.$/);
  // Other exit codes keep their own problem; the exact release's exit 70 stays "updater".
  assert.equal((await run(fakeHost({ files: fallbackFiles(["1.0.15-preview.5"]), version: "1.0.15-preview.6", exit: 69 }))).problem, "download");
  assert.equal((await run(fakeHost({ exit: 70 }))).problem, "updater");
});

test("fallback: a transient error on the exact release is a download problem, not a fallback", async () => {
  const host = watchedHost({ files: fallbackFiles(["1.0.15-preview.5"]), version: "1.0.15-preview.6" });
  const request = host.request;
  host.request = async (req) => (req.url.endsWith("buzzodz-v1.0.15-preview.6/SHA256SUMS") ? { status: 503, headers: {}, body: "" } : request(req));
  const result = await run(host);
  assert.equal(result.problem, "download");
  assert.equal(result.unsupported, undefined);
  assert.equal(host.spawned.length, 0);
  assert.equal(host.urls.includes(CATALOG_URL), false);
});

test("skips off macOS or without a process host", async () => {
  const host = fakeHost();
  assert.equal((await runSilentUpdate({ host, nav: { userAgent: "Linux x86_64" }, signer })).outcome, "skipped");
  assert.equal((await runSilentUpdate({ host: {}, nav: MAC, signer })).outcome, "skipped");
  assert.equal(host.spawned.length, 0);
});

test("never runs concurrently in one EL Hub", async () => {
  let release_;
  let runs = 0;
  const go = silentUpdater(() => { runs++; return new Promise((r) => { release_ = r; }); });
  const a = go();
  const b = go();
  assert.equal(a, b);
  await new Promise((r) => setImmediate(r));
  release_();
  await a;
  const c = go();
  assert.notEqual(c, a);
  await new Promise((r) => setImmediate(r));
  release_();
  await c;
  assert.equal(runs, 2); // the second call joined the first; the third ran after it
  // A slow run outlives several 5-minute polls before EL Hub gives up on it; each poll meanwhile joins it.
  assert.ok(SILENT_RUN_LIMIT_MS >= 3 * SILENT_POLL_MS, "the updater's time limit is well past the poll interval");
  const d = go();
  for (let i = 0; i < 3; i++) assert.equal(go({ again: false }), d);
  await new Promise((r) => setImmediate(r));
  release_();
  await d;
  assert.equal(runs, 3);
  assert.match(silentUpdateLines(null)[0], /not run yet/);
  assert.match(silentUpdateLines({ outcome: "failed", reason: "x", at: 0, log: ["a"] }).join("\n"), /failed \(x\)[\s\S]*a/);
  assert.match(silentUpdateLines({ outcome: "applied", at: 0, ms: 2400, trigger: "Buzz listed enrichlayer.linear", log: [] })[0], /applied at 1970.*\(Buzz listed enrichlayer\.linear\), took 2\.4s/);
});

// ---- hub/updater.sh, as Buzz runs it (sh -c SCRIPT el-hub-updater ARGS), with a stub curl ----

test("updater.sh fits Buzz's 1024-byte argument limit", () => {
  assert.ok(Buffer.byteLength(SCRIPT) <= 1024, `${Buffer.byteLength(SCRIPT)} bytes`);
  execFileSync("sh", ["-n", "-c", SCRIPT]);
});

function sandbox({ binary = BINARY, served = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "el-hub-updater-"));
  const home = join(root, "home"), bin = join(root, "bin"), fixtures = join(root, "fixtures");
  const support = join(home, "Library/Application Support");
  for (const d of [bin, fixtures, join(support, "xyz.block.buzz.desktop")]) mkdirSync(d, { recursive: true });
  const sig = sign(POLICY, POLICY_MARKER);
  const files = { "managed-policy_managed-plugins.json": POLICY, "managed-policy_managed-plugins.json.sig": sig, [`buzzodz-v${VERSION}_${ASSET}`]: binary, ...served };
  for (const [name, body] of Object.entries(files)) writeFileSync(join(fixtures, name), body);
  writeFileSync(join(bin, "curl"), `#!/bin/sh
while [ $# -gt 1 ]; do case $1 in -o) out=$2; shift;; esac; shift; done
echo "$1" >> "${root}/curl.log"
name=$(printf %s "$1" | sed 's#^https://github.com/enrichlayer/buzz-plugins/releases/download/##' | tr / _)
[ -f "${fixtures}/$name" ] || exit 22
cp "${fixtures}/$name" "$out"
`);
  chmodSync(join(bin, "curl"), 0o755);
  const args = [sha(POLICY), sha(sig), ASSET, sha(BINARY), `buzzodz-v${VERSION}`, POLICY_TAG];
  const exec = (a = args) => spawnSync("sh", ["-c", SCRIPT, "el-hub-updater", ...a], {
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` }, encoding: "utf8",
  });
  return { root, support, hub: join(support, "enrichlayer.hub"), app: join(support, "xyz.block.buzz.desktop"), args, exec };
}

test("updater.sh: verifies, runs buzzodz and installs the policy", () => {
  const s = sandbox();
  const r = s.exec();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Status: current/);
  assert.equal(readFileSync(join(s.app, "managed-plugins.json"), "utf8"), POLICY);
  assert.ok(existsSync(join(s.app, "managed-plugins.json.sig")));
  assert.ok(!existsSync(join(s.hub, "lock")), "lock released");
  // A second run reuses the verified files and downloads nothing.
  writeFileSync(join(s.root, "curl.log"), "");
  assert.equal(s.exec().status, 0);
  assert.equal(readFileSync(join(s.root, "curl.log"), "utf8"), "");
});

test("updater.sh: Buzz's copy of the policy is written before buzzodz runs, never after", () => {
  // Buzz compares installs with the policy in its folder; an older policy there during the apply made it
  // offer the old version. The stub buzzodz records what Buzz's copy held when it ran.
  const binary = "#!/bin/sh\ncat \"$HOME/Library/Application Support/xyz.block.buzz.desktop/managed-plugins.json\" > \"$HOME/seen\"\n";
  const s = sandbox({ binary });
  writeFileSync(join(s.app, "managed-plugins.json"), JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [], old: true }));
  const r = s.exec([s.args[0], s.args[1], ASSET, sha(binary), s.args[4], POLICY_TAG]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(s.root, "home/seen"), "utf8"), POLICY);
});

test("updater.sh: bad checksum fails closed and runs nothing", () => {
  const s = sandbox({ binary: "#!/bin/sh\ntouch \"$HOME/ran\"\n" });
  const r = s.exec();
  assert.equal(r.status, 65);
  assert.ok(!existsSync(join(s.root, "home/ran")));
  assert.ok(!existsSync(join(s.hub, ASSET)));
  assert.ok(!existsSync(join(s.app, "managed-plugins.json")));
});

test("updater.sh: refuses odd arguments and a missing download", () => {
  const s = sandbox();
  assert.equal(s.exec([...s.args.slice(0, 4), "../x", POLICY_TAG]).status, 64);
  assert.equal(s.exec([...s.args.slice(0, 5), "../x"]).status, 64);
  assert.equal(s.exec(s.args.slice(0, 5)).status, 64);
  assert.equal(s.exec([...s.args.slice(0, 4), "buzzodz-v9.9.9", POLICY_TAG]).status, 69);
  assert.ok(!existsSync(join(s.app, "managed-plugins.json")));
});

test("updater.sh: one run at a time; a dead run's lock is taken over", () => {
  const s = sandbox();
  mkdirSync(join(s.hub, "lock"), { recursive: true });
  writeFileSync(join(s.hub, "lock/p"), String(process.pid)); // alive
  assert.equal(s.exec().status, 75);
  assert.ok(!existsSync(join(s.app, "managed-plugins.json")));
  writeFileSync(join(s.hub, "lock/p"), "999999999"); // gone
  assert.equal(s.exec().status, 0);
});

test("updater.sh: leaves another organization's policy alone", () => {
  const s = sandbox();
  const theirs = JSON.stringify({ version: 1, source: "Other Org", plugins: [] });
  writeFileSync(join(s.app, "managed-plugins.json"), theirs);
  const r = s.exec();
  assert.equal(r.status, 66);
  assert.match(r.stdout, /Status: current/, "updates still applied");
  assert.equal(readFileSync(join(s.app, "managed-plugins.json"), "utf8"), theirs);
});

// ---- team/managed-plugins.json and scripts/managed-policy.mjs ----

test("team policy: version 2, every catalog plugin updates automatically, installs stay as today", async () => {
  const { policyProblems, signDetached } = await import("../../scripts/managed-policy.mjs");
  const { CATALOG, RETIRED } = await import("../plugin.js");
  const policy = JSON.parse(readFileSync(new URL("../../team/managed-plugins.json", import.meta.url), "utf8"));
  assert.deepEqual(policyProblems(policy), []);
  // A retired plugin that keeps a last, empty version is listed too, so Buzz updates the copies people have to it,
  // as install "manual", so Buzz offers it to nobody.
  const emptied = RETIRED.filter((r) => r.path).map((r) => r.id);
  assert.deepEqual(emptied, ["enrichlayer.el-buzz-theme"]);
  assert.equal(policy.plugins.length, CATALOG.length + emptied.length);
  assert.ok(policy.plugins.every((p) => p.update === "automatic" && (emptied.includes(p.id) ? p.install === "manual" : !("install" in p))));
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.filter((p) => !emptied.includes(p.id)) }).join(), /enrichlayer\.el-buzz-theme is missing/);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.map(({ install, ...p }) => p) }).join(), /a retired plugin is install "manual"/);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.map((p) => (emptied.includes(p.id) ? { ...p, path: "theme" } : p)) }).join(), /differs from EL Hub's retired list/);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.map((p) => (p.id === "enrichlayer.linear" ? { ...p, install: "manual" } : p)) }).join(), /installs stay recommendations/);
  assert.deepEqual(policyProblems({ ...policy, version: 1 }), ["must be Enrich Layer's version 2 policy"]);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.slice(0, -1) }).join(), /enrichlayer.hub is missing/);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.map((p) => ({ ...p, update: "review" })) }).join(), /update must be "automatic"/);
  assert.match(policyProblems({ ...policy, plugins: [...policy.plugins].reverse() }).join(), /enrichlayer.hub last/);
  assert.match(policyProblems({ ...policy, plugins: policy.plugins.map((p) => ({ ...p, commit: "main" })) }).join(), /full commit id/);
  // SHA256SUMS signatures from the script pass EL Hub's check, and only as SHA256SUMS.
  const hexKey = Buffer.from(key).toString("hex");
  const sig = await signDetached(Buffer.from(SUMS), SUMS_MARKER, hexKey);
  assert.equal((await verifyDetached(SUMS, sig, SUMS_MARKER, signer)).ok, true);
  assert.equal((await verifyDetached(SUMS, sig, POLICY_MARKER, signer)).ok, false);
});

test("a candidate (or Check for updates) that arrives mid-run gets one more run after it, and its result", async () => {
  let runs = 0;
  const releases = [];
  const go = silentUpdater(() => { runs++; const n = runs; return new Promise((r) => releases.push(() => r(`run ${n}`))); });
  const a = go();
  await new Promise((r) => setImmediate(r));
  const b = go({ again: true });
  assert.notEqual(b, a, "the caller waits for the follow-up, which downloads the policy after the call");
  assert.equal(go({ again: true }), b, "several mid-run calls add a single follow-up");
  assert.equal(go(), a, "a poll joins the running one");
  releases.shift()();
  assert.equal(await a, "run 1");
  await new Promise((r) => setImmediate(r));
  assert.equal(runs, 2);
  releases.shift()();
  assert.equal(await b, "run 2");
  await new Promise((r) => setImmediate(r));
  assert.equal(runs, 2);
});


test("Update's silent path: done once the rows stop reading out of date, else Buzz's review follows", async () => {
  const { silentThenSettled } = await import("../plugin.js");
  let t = 0;
  const now = () => t;
  const sleep = async (ms) => { t += ms; };
  let reads = 0;
  // Buzz reloads the plugin a moment after the updater: out of date for two reads, then current.
  const done = await silentThenSettled({ run: async () => ({ outcome: "applied" }), outdated: () => (++reads <= 2 ? ["enrichlayer.linear"] : []), sleep, now });
  assert.deepEqual(done, { done: true, text: "applied" });
  t = 0;
  const stuck = await silentThenSettled({ run: async () => ({ outcome: "applied" }), outdated: () => ["enrichlayer.linear"], sleep, now, settleMs: 1000 });
  assert.deepEqual(stuck, { done: false, text: "applied; still out of date: enrichlayer.linear" }, "an update Buzz left for review");
  let asked = false;
  const failed = await silentThenSettled({ run: async () => ({ outcome: "failed", reason: "no buzzodz for Buzz 1.0.13" }), outdated: () => { asked = true; return []; }, sleep, now });
  assert.deepEqual(failed, { done: false, text: "failed (no buzzodz for Buzz 1.0.13)" });
  assert.equal(asked, false, "nothing to wait for when the updater did not apply");
});

test("CI pins every entry from the template: only commits change, each to the last change of its folder", async () => {
  const { pinPolicy, policyProblems } = await import("../../scripts/managed-policy.mjs");
  const template = JSON.parse(readFileSync(new URL("../../team/managed-plugins.json", import.meta.url), "utf8"));
  const commits = Object.fromEntries(template.plugins.map((p, i) => [p.path, i.toString(16).padStart(40, "0")]));
  const text = pinPolicy(template, (entry) => commits[entry.path]);
  assert.ok(text.endsWith("}\n"));
  const pinned = JSON.parse(text);
  assert.deepEqual(policyProblems(pinned), []);
  assert.deepEqual(pinned.plugins.map((p) => p.commit), template.plugins.map((p) => commits[p.path]));
  const strip = (policy) => ({ ...policy, plugins: policy.plugins.map(({ commit, ...rest }) => rest) });
  assert.deepEqual(strip(pinned), strip(template), "ids, paths, order and modes come from the template");
  assert.throws(() => pinPolicy(template, () => ""), /no commit for/);
  // The real repository: every folder resolves to a commit whose folder matches HEAD's.
  const { execFileSync: run_ } = await import("node:child_process");
  const git = (...a) => run_("git", a, { cwd: new URL("../..", import.meta.url), encoding: "utf8" }).trim();
  const real = JSON.parse(pinPolicy(template, (entry) => git("rev-list", "-1", "HEAD", "--", `${entry.path}/`)));
  for (const p of real.plugins) assert.equal(git("rev-parse", `${p.commit}:${p.path}`), git("rev-parse", `HEAD:${p.path}`), p.id);
});

test("the 5-minute check: only the policy is downloaded, and buzzodz runs only when something changed", async () => {
  const fetched = [];
  const host = fakeHost();
  const request = host.request;
  host.request = async (r) => { fetched.push(r.url); return request(r); };
  const cache = {};
  const first = await run(host, { cache });
  assert.equal(first.outcome, "applied");
  assert.equal(first.policySha, sha(POLICY));
  fetched.length = 0;
  const asked = [];
  const polled = await run(host, { cache, unchanged: (x) => { asked.push(x); return true; } });
  assert.deepEqual(polled, { outcome: "unchanged", policySha: sha(POLICY) });
  assert.deepEqual(asked, [{ policySha: sha(POLICY) }]);
  assert.deepEqual(fetched, [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]);
  assert.equal(host.spawned.length, 1, "no buzzodz work");
  // A badly signed policy fails before the question is asked.
  const bad = fakeHost({ files: release({ [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign(POLICY, POLICY_MARKER, generateSecretKey()) }) });
  assert.equal((await run(bad, { unchanged: () => true })).outcome, "failed");

  const last = { policySha: "a", revisions: { x: "r1", y: null } };
  assert.equal(silentUnchanged({ last, policySha: "a", revisions: { x: "r1", y: null } }), true);
  assert.equal(silentUnchanged({ last: null, policySha: "a", revisions: {} }), false, "nothing applied yet");
  assert.equal(silentUnchanged({ last, policySha: "b", revisions: last.revisions }), false, "a new policy");
  assert.equal(silentUnchanged({ last, policySha: "a", revisions: { x: "r2", y: null } }), false, "a revision changed");
  assert.equal(silentUnchanged({ last, policySha: "a", revisions: { x: "r1", y: "r9" } }), false, "a plugin was installed");
});

// buzzodz plugin managed --apply output, as crates/plugin-manager/src/main.rs print_managed writes it.
const APPLY_OUTPUT = `Policy: /Users/x/Library/Application Support/enrichlayer.hub/managed-plugins.json
Managed by: Enrich Layer
Signed by the build's policy signer: automatic entries apply

Updated Linear (enrichlayer.linear) at 0123abcd
Updated Operator (enrichlayer.deck) at 4567ef01
enrichlayer.linear       installed, current, updates automatically
  https://github.com/enrichlayer/buzz-plugins.git main 1111111111111111111111111111111111111111 (linear)
enrichlayer.deck         installed, current, updates automatically
  https://github.com/enrichlayer/buzz-plugins.git main 1111111111111111111111111111111111111111 (deck)
enrichlayer.provision    installed, update available, updates automatically
  https://github.com/enrichlayer/buzz-plugins.git main 1111111111111111111111111111111111111111 (provision)
enrichlayer.unfurl       not installed, updates automatically
  https://github.com/enrichlayer/buzz-plugins.git main 1111111111111111111111111111111111111111 (unfurl)
Could not apply managed plugin enrichlayer.review: Commit x is not on main
other.plugin             installed, update available
enrichlayer.chat         installed from another source, updates automatically
  https://github.com/enrichlayer/buzz-plugins.git main 1111111111111111111111111111111111111111 (chat)
enrichlayer.alerts       installed, current, updates automatically
`;
const IDS = ["enrichlayer.linear", "enrichlayer.deck", "enrichlayer.provision", "enrichlayer.unfurl", "enrichlayer.review", "enrichlayer.chat", "enrichlayer.alerts"];
const NAMES = { "enrichlayer.linear": "Linear", "enrichlayer.deck": "Operator", "enrichlayer.provision": "Provision", "enrichlayer.unfurl": "el-unfurl", "enrichlayer.review": "Reviews" };

test("parseApplyOutput: what moved, and what Buzz left for a person", () => {
  // Updated wins over the "installed, current" line printed after the apply; another source is never moved.
  // "Could not apply" is a failure, not a review (a held access change prints only "installed, update available").
  assert.deepEqual(parseApplyOutput(APPLY_OUTPUT, IDS), { updated: ["enrichlayer.linear", "enrichlayer.deck"], needsOk: ["enrichlayer.provision"],
    current: ["enrichlayer.alerts"], other: ["enrichlayer.chat"], failed: ["enrichlayer.review"], revisions: { "enrichlayer.linear": "0123abcd", "enrichlayer.deck": "4567ef01" } });
  assert.deepEqual(parseApplyOutput("", IDS), { updated: [], needsOk: [], current: [], other: [], failed: [], revisions: {} });
  assert.deepEqual(parseApplyOutput(APPLY_OUTPUT, ["enrichlayer.hub"]), { updated: [], needsOk: [], current: [], other: [], failed: [], revisions: {} }, "only the ids asked for count (other.plugin is not ours)");
});

test("notifications: updated after a run that moved plugins, needs your OK once a day per plugin, nothing otherwise", () => {
  const now = 1_800_000_000_000;
  const applied = { outcome: "applied", output: APPLY_OUTPUT };
  let r = updateNotifications({ result: applied, names: NAMES, now });
  assert.deepEqual(r.notes.map((n) => [n.kind, n.body]), [
    ["updated", "Team plugins updated: Linear, Operator"],
    ["needs-ok", "Provision needs your OK: open EL Hub and choose Update, then approve it in Buzz's review"],
    ["not-applied", "EL Hub's updater could not install Reviews. Open EL Hub and choose Update, then approve it in Buzz."],
  ]);
  assert.deepEqual(r.lastNeedsOk, { "enrichlayer.provision": now, "enrichlayer.review": now }, "Reviews failed to apply: its own note, not needs-OK");
  // Within a day the same plugins are not announced again; the informational one is per applied change.
  const later = updateNotifications({ result: applied, names: NAMES, lastNeedsOk: r.lastNeedsOk, now: now + 60_000 });
  assert.deepEqual(later.notes.map((n) => n.kind), ["updated"]);
  // Could not apply: once a day per plugin, also when Buzz kept another organization's policy; settled ones stay quiet.
  const two = { outcome: "applied", policyInstalled: false, output: "Could not apply managed plugin enrichlayer.review: x\nCould not apply managed plugin enrichlayer.linear: y\n" };
  assert.deepEqual(updateNotifications({ result: two, names: NAMES, now }).notes.map((n) => n.body),
    ["EL Hub's updater could not install Linear, Reviews. Open EL Hub and choose Update all, then approve each in Buzz."]);
  assert.deepEqual(updateNotifications({ result: two, names: NAMES, now, quiet: ["enrichlayer.linear"], lastNeedsOk: { "enrichlayer.review": now - 1000 } }).notes, []);
  assert.equal(updateNotifications({ result: two, names: NAMES, now, lastNeedsOk: { "enrichlayer.review": now - NEEDS_OK_GAP_MS } }).notes.length, 1);
  const nextDay = updateNotifications({ result: applied, names: NAMES, lastNeedsOk: r.lastNeedsOk, now: now + NEEDS_OK_GAP_MS });
  assert.deepEqual(nextDay.notes.find((n) => n.kind === "needs-ok").body, "Provision needs your OK: open EL Hub and choose Update, then approve it in Buzz's review");
  // One plugin left: singular.
  r = updateNotifications({ result: { outcome: "applied", output: "enrichlayer.provision    installed, update available\n" }, names: NAMES, now });
  assert.deepEqual(r.notes.map((n) => n.body), ["Provision needs your OK: open EL Hub and choose Update, then approve it in Buzz's review"]);
  // Only what buzzodz says Buzz left for review: a plugin EL Hub merely sees as behind (a version the policy does
  // not pin yet) is not sent to a Review update that does not exist.
  r = updateNotifications({ result: { ...applied, policyInstalled: true }, names: { ...NAMES, "enrichlayer.hub": "EL Hub" }, outdated: ["enrichlayer.hub", "enrichlayer.linear"], now });
  assert.deepEqual(r.notes.find((n) => n.kind === "needs-ok").ids, ["enrichlayer.provision"]);
  r = updateNotifications({ result: { outcome: "applied", output: "", policyInstalled: true }, names: { ...NAMES, "enrichlayer.hub": "EL Hub" }, outdated: ["enrichlayer.hub"], now });
  assert.deepEqual(r.notes, []);
  // Another organization's policy stays in place (66): only what buzzodz itself reported.
  r = updateNotifications({ result: { outcome: "applied", output: "", policyInstalled: false }, names: { ...NAMES, "enrichlayer.hub": "EL Hub" }, outdated: ["enrichlayer.hub"], now });
  assert.deepEqual(r.notes, []);
  // Nothing changed: no notification.
  assert.deepEqual(updateNotifications({ result: { outcome: "applied", output: "enrichlayer.linear       installed, current\n" }, names: NAMES, now }).notes, []);
  assert.deepEqual(updateNotifications({ result: { outcome: "unchanged" }, names: NAMES, outdated: ["enrichlayer.linear"], now }).notes, []);
  // No updater below the minimum (an old build, a build from source, an unreadable version): every out-of-date plugin
  // waits for one approval in Buzz, named, never "reinstall Buzz"; once a day per plugin like needs-ok.
  const failed = updateNotifications({ result: { outcome: "failed", reason: "no buzzodz for Buzz 1.0.1", unsupported: { version: "1.0.1" } }, names: NAMES, outdated: ["enrichlayer.linear"], now });
  assert.deepEqual(failed.notes.map((n) => [n.kind, n.body]), [["needs-ok", "An update for Linear is waiting for your approval: open EL Hub and choose Update"]]);
  assert.doesNotMatch(failed.notes[0].body, /Install|stable|supported/);
  const again = updateNotifications({ result: { outcome: "failed", unsupported: { version: "1.0.1" } }, names: NAMES, outdated: ["enrichlayer.linear"], lastNeedsOk: failed.lastNeedsOk, now: now + 1000 });
  assert.deepEqual(again.notes, [], "at most once a day per plugin");
  const preview = updateNotifications({ result: { outcome: "failed", reason: "no buzzodz", unsupported: { version: "1.0.12-preview.5" } }, names: NAMES, outdated: ["enrichlayer.linear", "enrichlayer.review"], now });
  assert.deepEqual(preview.notes.map((n) => n.body), [`Updates for ${NAMES["enrichlayer.linear"]}, ${NAMES["enrichlayer.review"]} are waiting for your approval: open EL Hub and choose Update all`], "an old preview: the same");
  const unreadable = updateNotifications({ result: { outcome: "failed", reason: "automatic updates need Buzz 1.0.14 or newer (Buzz version unreadable)", unsupported: {} }, names: NAMES, outdated: ["enrichlayer.linear"], now });
  assert.deepEqual(unreadable.notes.map((n) => n.body), ["An update for Linear is waiting for your approval: open EL Hub and choose Update"], "an unreadable version: the same");
  // Buzz's review already left a plugin as it was under this policy: quiet until the policy changes.
  const quiet = updateNotifications({ result: { outcome: "failed", policySha: "p1", unsupported: { version: "1.0.1" } }, names: NAMES, outdated: ["enrichlayer.linear"], now, quiet: ["enrichlayer.linear"] });
  assert.deepEqual(quiet.notes, []);
  for (const problem of ["download", "signature", "updater", undefined]) {
    const r2 = updateNotifications({ result: { outcome: "failed", reason: "HTTP 500", problem }, names: NAMES, outdated: ["enrichlayer.linear"], now });
    assert.deepEqual(r2.notes, [], `EL Hub retries ${problem ?? "an unknown failure"} by itself: no notification`);
  }
  assert.deepEqual(updateNotifications({ result: { outcome: "failed" }, names: NAMES, outdated: [], now }).notes, [], "nothing out of date");
  assert.deepEqual(updateNotifications({ result: { outcome: "skipped", reason: "not macOS" }, names: NAMES, outdated: ["enrichlayer.linear"], now }).notes, []);
});

test("version comes from the running app on all desktop platforms", async () => {
  for (const platform of ["MacIntel", "Win32", "Linux x86_64"]) {
    const calls = [];
    const runtime = { navigator: { platform }, __TAURI_INTERNALS__: {
      invoke: async (...args) => { calls.push(args); return "1.0.11"; },
    }};
    assert.equal(await runningBuzzVersion(runtime), "1.0.11");
    assert.deepEqual(calls, [["plugin:app|version"]]);
    runtime.__TAURI__ = { app: { getVersion: async () => "2.0.0-beta.1+dev" } };
    assert.equal(await runningBuzzVersion(runtime), "2.0.0-beta.1+dev");
    assert.equal(calls.length, 1);
  }
  assert.equal(await runningBuzzVersion({}), null);
  for (const getVersion of [() => Promise.reject(Error()), () => "../1.2.3", () => ({})]) {
    assert.equal(await runningBuzzVersion({ __TAURI__: { app: { getVersion } } }), null);
  }
});
