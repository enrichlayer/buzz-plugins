// Release checks: the host-access gate (a changed host block needs every teammate's one-time review) and the
// Buzz version detection and the release completeness check behind the buzzodz workflow.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import { MAX_FAILED_RUNS, MAX_PREVIEWS, addVersion, addVersions, FALLBACK_FLOOR, catalog, compareStable, keepVersions, newReleases, recipeHash, releaseProblems, retryable, wantedVersions } from "../buzz-versions.mjs";
import { grantsSource, reviewedHashes } from "../buzzodz-grants.mjs";
import { effectiveHost, hostChanges, signDetached } from "../managed-policy.mjs";
import { POLICY_MARKER, SUMS_MARKER, compareBuzzVersions, verifyDetached } from "../../hub/plugin.js";

test("effectiveHost compares grants the way Buzz does", () => {
  const same = (a, b) => JSON.stringify(effectiveHost(a)) === JSON.stringify(effectiveHost(b));
  assert.ok(same(undefined, {}));
  assert.ok(same({ commands: [], networkOrigins: [] }, undefined), "empty lists are absent");
  assert.ok(same({ commands: [{ id: "m", program: "uname" }] }, { commands: [{ program: "uname", id: "m", maxOutputBytes: 4096 }] }), "key order and Buzz's default output size");
  assert.ok(!same({ commands: [{ id: "m", program: "uname", maxOutputBytes: 8192 }] }, { commands: [{ id: "m", program: "uname" }] }));
  assert.ok(!same({ networkOrigins: ["https://a", "https://b"] }, { networkOrigins: ["https://b", "https://a"] }), "list order counts");
  // EL Hub v19 → v23: the buzz-version (plutil) command was removed, which Buzz treats as a change.
  const v19 = { commands: [{ id: "machine", program: "uname", args: ["-m"] }, { id: "buzz-version", program: "plutil", args: ["-extract"] }] };
  const v23 = { commands: [{ id: "machine", program: "uname", args: ["-m"] }] };
  assert.ok(!same(v19, v23), "a removal is a change");
});

test("hostChanges: unchanged passes, a change fails with the teammate cost unless acknowledged for this release", () => {
  const entry = { id: "enrichlayer.hub", name: "EL Hub", commit: "105357d0000", pinnedVersion: "1.2.0", currentVersion: "2.0.0",
    pinnedHost: { commands: [{ id: "machine", program: "uname" }, { id: "buzz-version", program: "plutil" }] },
    currentHost: { commands: [{ id: "machine", program: "uname" }] } };
  assert.deepEqual(hostChanges([{ ...entry, currentHost: entry.pinnedHost }]), { changed: [], problems: [] });
  const r = hostChanges([entry]);
  assert.deepEqual(r.changed, [{ id: "enrichlayer.hub", acknowledged: false }]);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /^enrichlayer\.hub \(EL Hub\): its host access differs from the version teammates run \(v1\.2\.0, pinned at 105357d/);
  assert.match(r.problems[0], /this release will need every teammate to approve once, in Settings → Plugins → EL Hub → Review update/);
  assert.match(r.problems[0], /add \{"plugin": "enrichlayer\.hub", "version": "2\.0\.0"\} to team\/host-changes\.json/);
  for (const version of ["1.2.1", "2.0.0"]) assert.deepEqual(hostChanges([entry], [{ plugin: "enrichlayer.hub", version }]).problems, [], `v${version} acknowledged`);
  for (const ack of [{ plugin: "enrichlayer.hub", version: "1.2.0" }, { plugin: "enrichlayer.hub", version: "2.0.1" }, { plugin: "enrichlayer.linear", version: "2.0.0" }, { plugin: "enrichlayer.hub", version: 23 }]) {
    assert.equal(hostChanges([entry], [ack]).problems.length, 1, `not acknowledged by ${JSON.stringify(ack)}`);
  }
  // The first release after the reset: teammates run a pre-reset integer, older than every 1.x.
  assert.deepEqual(hostChanges([{ ...entry, pinnedVersion: 50, currentVersion: "1.0.0" }], [{ plugin: "enrichlayer.hub", version: "1.0.0" }]).problems, []);
});

test("team/host-changes.json is a list of { plugin, version } with semantic versions", () => {
  const acks = JSON.parse(readFileSync(new URL("../../team/host-changes.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(acks));
  for (const a of acks) assert.ok(/^enrichlayer\.[a-z0-9-]+$/.test(a.plugin) && /^\d+\.\d+\.\d+$/.test(a.version), JSON.stringify(a));
});

test("sign-policy signs exactly as Buzz's sign-policy (kind 1064, x = SHA-256, t = policy marker)", async () => {
  const key = generateSecretKey();
  const text = "{\"version\":2}\n";
  const sig = await signDetached(Buffer.from(text), POLICY_MARKER, Buffer.from(key).toString("hex"));
  assert.equal((await verifyDetached(text, sig, POLICY_MARKER, getPublicKey(key))).ok, true);
  assert.equal(JSON.parse(sig).kind, finalizeEvent({ kind: 1064, created_at: 0, content: "", tags: [] }, key).kind);
});

const rel = (tag, prerelease = false, draft = false) => ({ tag_name: tag, prerelease, draft });

test("compareBuzzVersions (hub/plugin.js): previews before their release, numeric identifiers", () => {
  const sorted = ["1.0.12", "1.0.12-preview.10", "1.0.11", "1.0.12-preview.2", "1.0.12-preview.9", "1.0.10", "1.0.12-beta.1", "1.0.100-preview.1"]
    .sort(compareBuzzVersions);
  assert.deepEqual(sorted, ["1.0.10", "1.0.11", "1.0.12-beta.1", "1.0.12-preview.2", "1.0.12-preview.9", "1.0.12-preview.10", "1.0.12", "1.0.100-preview.1"]);
  assert.equal(compareBuzzVersions("1.0.12-preview.4", "1.0.12-preview.4"), 0);
  assert.ok(compareBuzzVersions("1.0.12-preview", "1.0.12-preview.1") < 0);
  assert.ok(compareStable("1.0.9", "1.0.10") < 0);
});

test("the hourly run builds new stable and preview releases, bounded", () => {
  const listed = ["1.0.12-preview.3", "1.0.11"];
  assert.deepEqual(newReleases([rel("v1.0.12-preview.4", true), rel("v1.0.12-preview.3", true), rel("v1.0.11"), rel("v1.0.1")], listed), ["1.0.12-preview.4"], "a new preview");
  assert.deepEqual(newReleases([rel("v1.0.12-preview.3", true), rel("v1.0.11")], listed), [], "nothing new");
  assert.deepEqual(newReleases([rel("v1.0.12"), rel("v1.0.12-preview.4", true), rel("v1.0.11")], listed), ["1.0.12"], "a new stable; previews before it are not wanted");
  assert.deepEqual(newReleases([rel("v1.0.13-preview.1", true), rel("v1.0.12")], listed), ["1.0.13-preview.1", "1.0.12"]);
  assert.deepEqual(newReleases([rel("v1.0.12-preview.5", false), rel("v1.0.11")], listed), ["1.0.12-preview.5"], "a preview tag is a preview, flag or not");
  assert.deepEqual(newReleases([rel("v1.0.13", false, true), rel("v1.0.13-preview.1", true, true), rel("v1.0.11")], listed), [], "drafts are skipped");
  assert.deepEqual(newReleases([rel("v1.0.13", true), rel("v1.0.11")], listed), [], "a plain tag marked pre-release is skipped");
  assert.deepEqual(newReleases([rel("v1.0.10"), rel("v1.0.9")], listed), [], "an older stable is never built (it would be trimmed again)");
  assert.deepEqual(newReleases([rel("v1.0.11-preview.1", true), rel("v1.0.11")], listed), [], "a preview older than the stable one");
  assert.deepEqual(newReleases([rel("v1.0.10"), rel("v1.0.9")], ["1.0.9-preview.1"]), ["1.0.10"], "no stable listed yet");
  assert.deepEqual(newReleases([rel("v1.0.12;rm -rf /"), rel("1.0.13"), rel("v1.0.13-x y"), { tag_name: 5 }, null], listed), [], "odd tags are ignored");
  assert.deepEqual(newReleases([rel("v1.0.100"), rel("v1.0.11")], listed), ["1.0.100"], "numeric order");
  // No backfill: older previews nobody runs any more are never built, only what is newer than the list.
  const today = ["1.0.12-preview.4", "1.0.12-preview.3", "1.0.11"];
  const upstream = [4, 3, 2, 1].map((n) => rel(`v1.0.12-preview.${n}`, true)).concat(rel("v1.0.11"));
  assert.deepEqual(newReleases(upstream, today), [], "preview.1 and preview.2 are not backfilled");
  assert.deepEqual(newReleases([rel("v1.0.12-preview.5", true), ...upstream], today), ["1.0.12-preview.5"]);
  assert.deepEqual(newReleases([rel("v1.0.12-preview.3", true), rel("v1.0.11")], ["1.0.12-preview.4", "1.0.11"]), [], "nothing older than the newest listed");
  // A long preview streak: only the newest MAX_PREVIEWS are built.
  const streak = Array.from({ length: 12 }, (_, i) => rel(`v1.0.12-preview.${i + 1}`, true));
  const built = newReleases([...streak, rel("v1.0.11")], listed);
  assert.equal(built.length, MAX_PREVIEWS);
  assert.equal(built[0], "1.0.12-preview.12");
  assert.deepEqual(wantedVersions([...streak, rel("v1.0.11")]), ["1.0.12-preview.12", ...built.slice(1), "1.0.11"].slice(0, MAX_PREVIEWS + 1));
});

test("record trims the list; wanted versions are always kept (no rebuild loop)", () => {
  assert.deepEqual(addVersions(["1.0.12-preview.3", "1.0.11"], ["1.0.12-preview.4"]), ["1.0.12-preview.4", "1.0.12-preview.3", "1.0.11"]);
  assert.deepEqual(addVersions(["1.0.12-preview.4", "1.0.12-preview.3", "1.0.11", "1.0.10"], ["1.0.12"]), ["1.0.12", "1.0.11"], "a stable release drops the previews before it and the third stable");
  assert.deepEqual(keepVersions(["1.0.9", "1.0.12-preview.1", "1.0.11", "1.0.10"]), ["1.0.12-preview.1", "1.0.11", "1.0.10"]);
  const many = Array.from({ length: 10 }, (_, i) => `1.0.12-preview.${i + 1}`);
  assert.deepEqual(keepVersions([...many, "1.0.11"]).length, MAX_PREVIEWS + 1);
  // Whatever the release list, adding what newReleases finds leaves nothing for the next hour.
  const shapes = [
    [rel("v1.0.12"), rel("v1.0.12-preview.4", true), rel("v1.0.13-preview.1", true)],
    [rel("v1.0.10"), rel("v1.0.10-preview.2", true)],
    Array.from({ length: 9 }, (_, i) => rel(`v1.0.12-preview.${i + 1}`, true)),
  ];
  for (const releases of shapes) {
    const listed = addVersions(["1.0.12-preview.3", "1.0.11"], newReleases(releases, ["1.0.12-preview.3", "1.0.11"]));
    assert.deepEqual(newReleases(releases, listed), [], JSON.stringify(listed));
  }
});

test("recipeHash: only what builds the binary counts, not ids, names, comments or key order", () => {
  const job = () => ({
    "runs-on": "macos-15",
    strategy: { matrix: { target: ["aarch64-apple-darwin"] } },
    steps: [
      { name: "Fetch the signed team policy", run: "curl policy\n" },
      { id: "source", name: "Check out Buzz ${{ matrix.version }}", uses: "actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
        with: { repository: "block/buzz-app", ref: "v${{ matrix.version }}", path: "buzz", "persist-credentials": false } },
      { id: "compile", name: "Build buzzodz", "working-directory": "buzz", env: { TARGET: "${{ matrix.target }}" },
        run: "rustup target add \"$TARGET\"\ncargo build --release --locked -p buzzodz-plugins --bin buzzodz --target \"$TARGET\"\n" },
      { name: "The binary accepts our signer", run: "buzzodz plugin managed\n" },
    ],
  });
  const base = recipeHash(job());
  assert.match(base, /^[0-9a-f]{64}$/);
  const variant = (change) => { const j = job(); change(j, j.steps[1], j.steps[2]); return recipeHash(j); };
  const same = {
    "no id or name on other steps, another name": (j, source, compile) => { compile.name = "Compile"; delete source.name; },
    "comments and blank lines in run": (j, source, compile) => { compile.run = `# The signer check follows.\n\n${compile.run.replace("\n", "\n   # indented comment\n\n")}\n`; },
    "no trailing newline": (j, source, compile) => { compile.run = compile.run.trimEnd(); },
    "key order": (j, source, compile) => { j.steps[2] = Object.fromEntries(Object.entries(compile).reverse()); },
    "other steps and the matrix": (j) => { j.steps[0].run = "curl other\n"; j.steps[3].run = "true\n"; j.strategy.matrix.target.push("x86_64-apple-darwin"); },
  };
  for (const [what, change] of Object.entries(same)) assert.equal(variant(change), base, what);
  const different = {
    "a changed command": (j, source, compile) => { compile.run = compile.run.replace(" --locked", ""); },
    "an added command": (j, source, compile) => { compile.run += "strip buzzodz\n"; },
    "a checkout input": (j, source) => { source.with.ref = "main"; },
    "an action version": (j, source) => { source.uses = "actions/checkout@v5"; },
    "a build env": (j, source, compile) => { compile.env.RUSTFLAGS = "-C debuginfo=0"; },
    "the runner label": (j) => { j["runs-on"] = "macos-14"; },
  };
  for (const [what, change] of Object.entries(different)) assert.notEqual(variant(change), base, what);
  assert.throws(() => variant((j, source) => { delete source.id; }), /id source/);
  assert.throws(() => variant((j) => { j.steps.push({ id: "compile", run: "x" }); }), /id compile/);
});

test("retryable: a version that failed in MAX_FAILED_RUNS runs of the window waits", () => {
  const failedBuild = (v) => [`build (${v}, aarch64-apple-darwin)`, `build (${v}, x86_64-apple-darwin)`, `publish (${v})`];
  const versions = ["1.0.12", "1.0.12-preview.5"];
  assert.deepEqual(retryable(versions, []), versions);
  const runs = Array.from({ length: MAX_FAILED_RUNS }, () => failedBuild("1.0.12-preview.5"));
  assert.deepEqual(retryable(versions, runs), ["1.0.12"], "1.0.12 is not 1.0.12-preview.5");
  assert.deepEqual(retryable(versions, runs.slice(1)), versions, "fewer failed runs: try again");
  assert.deepEqual(retryable(versions, Array.from({ length: MAX_FAILED_RUNS }, () => ["publish (1.0.12)"])), ["1.0.12-preview.5"], "a failed publish counts");
  assert.deepEqual(retryable(versions, Array.from({ length: MAX_FAILED_RUNS }, () => ["catalog", "record", "versions"])), versions, "other jobs do not count");
});

test("macOS budget: one buzzodz run at a time (4 build jobs) plus one managed-policy sign job stays within 5", () => {
  const read = (file) => readFileSync(new URL(`../../.github/workflows/${file}`, import.meta.url), "utf8");
  const buzzodz = read("buzzodz.yml"), policy = read("managed-policy.yml");
  assert.match(buzzodz, /\nconcurrency:\n  group: buzzodz\n  cancel-in-progress: false\n/, "one group for every event");
  assert.match(policy, /\nconcurrency:\n  group: managed-policy\n  cancel-in-progress: false\n/);
  assert.equal(buzzodz.match(/runs-on: macos/g).length, 1, "only build runs on macOS");
  assert.equal(policy.match(/runs-on: macos/g).length, 1, "only sign runs on macOS");
  assert.match(buzzodz, /\n      max-parallel: 4 /);
  assert.doesNotMatch(policy, /matrix:/, "sign is a single job");
});

test("buzzodz patch: the compile step checks the reviewed grants hash, pins the patch, applies it without fuzz, counts its tests, then builds", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/buzzodz.yml", import.meta.url), "utf8");
  const patch = readFileSync(new URL("../../buzzodz/patches/managed-updates-may-narrow-access.patch", import.meta.url));
  const pinned = workflow.match(/\n          PATCH_SHA256: ([0-9a-f]{64})\n/);
  assert.ok(pinned, "the compile step's env pins PATCH_SHA256");
  assert.equal(pinned[1], createHash("sha256").update(patch).digest("hex"), "PATCH_SHA256 is the patch file's SHA-256");
  const files = [...patch.toString("utf8").matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)].map((m) => [m[1], m[2]]);
  assert.deepEqual(files, [["crates/plugin-manager/src/automatic.rs", "crates/plugin-manager/src/automatic.rs"]], "the patch changes only automatic.rs");
  const steps = [
    'grants=$(node "$GITHUB_WORKSPACE/ours/scripts/buzzodz-grants.mjs" check . "$GITHUB_WORKSPACE/ours/buzzodz/reviewed-grants.txt" "$VERSION") || { echo "$grants"; exit 1; }\n',
    "echo \"$grants\" | grep -q '^grants hash [0-9a-f]\\{64\\} reviewed: ' || {",
    'echo "$PATCH_SHA256  $patch" | shasum -a 256 -c',
    'git apply --check "$patch" ||',
    'git apply "$patch"\n',
    'cargo test --locked -p buzzodz-plugins --lib automatic > "$tests" 2>&1 || { cat "$tests"; exit 1; }\n',
    'test "$ran" -eq "$PATCH_TESTS" ||',
    "cargo build --release --locked -p buzzodz-plugins --bin buzzodz",
    'archs=$(lipo -archs "$out")\n',
    '[ "$archs" = "$want" ] || {',
  ].map((step) => workflow.indexOf(step));
  assert.ok(steps.every((at) => at > 0), `every step is present: ${steps}`);
  assert.deepEqual(steps, [...steps].sort((a, b) => a - b), "in this order");
  assert.doesNotMatch(workflow, /git apply[^\n]*(-C|--unidiff-zero|--reject|-3|--3way)/, "no fuzz");
  const patchTests = workflow.match(/\n          PATCH_TESTS: (\d+)\n/);
  assert.ok(patchTests, "the compile step's env pins PATCH_TESTS");
  assert.equal(Number(patchTests[1]), patch.toString("utf8").match(/^\+    #\[test\]$/gm).length, "PATCH_TESTS is the patch's test count");
  assert.match(workflow, /sparse-checkout: \|\n            scripts\n            hub\n            buzzodz\n/, "the reviewed list is checked out");
});

test("buzzodz reviewed grants: the list is keyed by hash, parses, is non-empty and lists a hash once, and the hash script fails closed", () => {
  const list = readFileSync(new URL("../../buzzodz/reviewed-grants.txt", import.meta.url), "utf8");
  const reviewed = reviewedHashes(list);
  assert.ok(reviewed.length > 0);
  assert.ok(reviewed.every((entry) => entry.note.trim()), "every hash has a note");
  assert.throws(() => reviewedHashes("abc note"), /bad reviewed-grants line/);
  assert.throws(() => reviewedHashes("a".repeat(64)), /bad reviewed-grants line/);
  assert.throws(() => reviewedHashes(`${"a".repeat(64)} one\n${"a".repeat(64)} two`), /listed twice/);
  assert.throws(() => grantsSource(new URL("../fixtures-that-do-not-exist", import.meta.url).pathname), /ENOENT/);
});

test("buzzodz grants check: runs (and fails closed) through a symlinked path, never exiting 0 without its success line", () => {
  const dir = mkdtempSync(join(tmpdir(), "buzzodz grants %20 "));
  try {
    const script = fileURLToPath(new URL("../buzzodz-grants.mjs", import.meta.url));
    const linked = join(dir, "linked.mjs");
    symlinkSync(script, linked);
    const run = spawnSync(process.execPath, [linked, "check", join(dir, "no-buzz-app"), join(dir, "no-list"), "9.9.9"], { encoding: "utf8" });
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stdout, /::error::Buzz 9\.9\.9 grants source: .*ENOENT/);
    assert.doesNotMatch(run.stdout, /^grants hash /m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("adding a version and the catalog EL Hub reads", () => {
  assert.deepEqual(addVersion(["1.0.11"], "1.0.12"), ["1.0.12", "1.0.11"]);
  assert.deepEqual(addVersion(["1.0.11"], "1.0.11"), ["1.0.11"]);
  assert.throws(() => addVersion([], "1.0.12\n"));
  assert.deepEqual(catalog(["1.0.12-preview.3", "1.0.11", "1.0.9"]), { supported: ["1.0.12-preview.3", "1.0.11", "1.0.9"], stable: "1.0.11", noFallback: [], fallbackFloor: "1.0.12-preview.0" });
  assert.deepEqual(catalog(["1.0.12-preview.3"]), { supported: ["1.0.12-preview.3"], stable: null, noFallback: [], fallbackFloor: FALLBACK_FLOOR });
});

test("catalog emits noFallback and fallbackFloor, from the CLI too", () => {
  assert.equal(FALLBACK_FLOOR, "1.0.12-preview.0");
  assert.deepEqual(catalog(["1.0.12-preview.5"], ["1.0.12-preview.6", "1.0.12-preview.6", "nope"]).noFallback, ["1.0.12-preview.6"]);
  const cli = (...args) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL("../buzz-versions.mjs", import.meta.url)), "catalog", ...args], { encoding: "utf8" }));
  assert.deepEqual(cli("1.0.12-preview.5", "1.0.11", "--no-fallback", "1.0.13"), { supported: ["1.0.12-preview.5", "1.0.11"], stable: "1.0.11", noFallback: ["1.0.13"], fallbackFloor: FALLBACK_FLOOR });
  assert.deepEqual(cli("1.0.12-preview.5", "--no-fallback").noFallback, []);
  assert.deepEqual(cli("1.0.11").noFallback, []);
  assert.throws(() => execFileSync(process.execPath, [fileURLToPath(new URL("../buzz-versions.mjs", import.meta.url)), "catalog", "1.0.11", "--no-fallback", "x;y"], { stdio: "pipe" }));
});

test("workflows create releases at main: GITHUB_TOKEN cannot tag a commit whose workflows differ from main's", () => {
  for (const file of ["buzzodz.yml", "managed-policy.yml"]) {
    const text = readFileSync(new URL(`../../.github/workflows/${file}`, import.meta.url), "utf8");
    const creates = text.split("\n").filter((line) => /gh release create /.test(line));
    assert.ok(creates.length > 0, file);
    for (const line of creates) assert.match(line, /--target main /, `${file}: ${line.trim()}`);
  }
});

test("releaseProblems: a buzzodz release is rebuilt only when it is missing, incomplete, unsigned, mismatched or built by another recipe", async () => {
  const key = generateSecretKey();
  const signer = getPublicKey(key);
  const recipe = "a".repeat(64);
  const hash = { aarch64: "1".repeat(64), x86_64: "2".repeat(64) };
  const sums = `${hash.aarch64}  buzzodz-1.0.12-aarch64-apple-darwin\n${hash.x86_64}  buzzodz-1.0.12-x86_64-apple-darwin\n`;
  const sig = await signDetached(Buffer.from(sums), SUMS_MARKER, Buffer.from(key).toString("hex"));
  const asset = (name, digest) => ({ name, digest: digest && `sha256:${digest}` });
  const assets = [asset("buzzodz-1.0.12-aarch64-apple-darwin", hash.aarch64), asset("buzzodz-1.0.12-x86_64-apple-darwin", hash.x86_64),
    asset("SHA256SUMS", "3".repeat(64)), asset("SHA256SUMS.sig", "4".repeat(64)), asset("RECIPE", "5".repeat(64))];
  const complete = { release: { draft: false, assets }, sums, sig, recipe: `${recipe}  .github/workflows/buzzodz.yml jobs.build at 0123abc\n` };
  const problems = (files) => releaseProblems("1.0.12", { ...complete, ...files }, recipe, signer);

  assert.deepEqual(await problems({}), [], "complete: nothing to build");
  assert.deepEqual(await problems({ release: null }), ["no release"]);
  assert.deepEqual(await problems({ release: { draft: true, assets } }), ["a draft release"]);
  assert.deepEqual(await problems({ release: { draft: false, assets: assets.slice(0, 3) }, recipe: null, sig: null }), ["no SHA256SUMS.sig", "no RECIPE"], "a publish that stopped after SHA256SUMS");
  assert.deepEqual(await problems({ release: { draft: false, assets: assets.filter((a) => a.name !== "RECIPE") }, recipe: null }), ["no RECIPE"], "a release from before RECIPE");
  assert.deepEqual(await problems({ release: { draft: false, assets: [assets[0], ...assets.slice(2)] } }), ["no buzzodz-1.0.12-x86_64-apple-darwin"]);
  const replaced = [asset("buzzodz-1.0.12-aarch64-apple-darwin", "9".repeat(64)), ...assets.slice(1)];
  assert.deepEqual(await problems({ release: { draft: false, assets: replaced } }), ["buzzodz-1.0.12-aarch64-apple-darwin differs from SHA256SUMS"], "binaries replaced, sums not yet");
  const noDigest = [asset("buzzodz-1.0.12-aarch64-apple-darwin", null), ...assets.slice(1)];
  assert.deepEqual(await problems({ release: { draft: false, assets: noDigest } }), ["buzzodz-1.0.12-aarch64-apple-darwin differs from SHA256SUMS"], "no digest from GitHub: cannot tell, so rebuild");
  assert.match((await problems({ sig: await signDetached(Buffer.from(sums), SUMS_MARKER, Buffer.from(generateSecretKey()).toString("hex")) }))[0], /^SHA256SUMS\.sig: signed by another key/, "a rotated signer");
  assert.match((await problems({ sig: await signDetached(Buffer.from(sums), POLICY_MARKER, Buffer.from(key).toString("hex")) }))[0], /^SHA256SUMS\.sig: /, "a policy signature is not a sums signature");
  const oneLine = sums.split("\n")[0] + "\n";
  const oneLineSig = await signDetached(Buffer.from(oneLine), SUMS_MARKER, Buffer.from(key).toString("hex"));
  assert.deepEqual(await problems({ sums: oneLine, sig: oneLineSig }), ["buzzodz-1.0.12-x86_64-apple-darwin differs from SHA256SUMS"], "sums that leave out a binary");
  assert.deepEqual(await problems({ recipe: `${"b".repeat(64)}\n` }), ["built by another recipe"], "the build job changed");
  const builtBy = (run, commit) => `${recipe}  recipe of .github/workflows/buzzodz.yml jobs.build (header)\nrun: https://github.com/enrichlayer/buzz-plugins/actions/runs/${run}\ncommit: ${commit}\n`;
  assert.deepEqual(await problems({ recipe: builtBy(47344149808, "a3f20b2a7e22980adf0c56b4162a27aa148ea261") }), [], "the run and commit lines are not compared");
  assert.deepEqual(await problems({ recipe: builtBy(1, "0".repeat(40)) }), []);
});
