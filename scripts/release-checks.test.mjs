// Release checks: the host-access gate (a changed host block needs every teammate's one-time review) and the
// stable-only Buzz version detection behind the hourly buzzodz build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import { MAX_PREVIEWS, addVersion, addVersions, catalog, compareStable, compareVersions, keepVersions, newReleases, wantedVersions } from "./buzz-versions.mjs";
import { effectiveHost, hostChanges, signDetached } from "./managed-policy.mjs";
import { POLICY_MARKER, verifyDetached } from "../hub/plugin.js";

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
  const entry = { id: "enrichlayer.hub", name: "EL Hub", commit: "105357d0000", pinnedVersion: 19, currentVersion: 23,
    pinnedHost: { commands: [{ id: "machine", program: "uname" }, { id: "buzz-version", program: "plutil" }] },
    currentHost: { commands: [{ id: "machine", program: "uname" }] } };
  assert.deepEqual(hostChanges([{ ...entry, currentHost: entry.pinnedHost }]), { changed: [], problems: [] });
  const r = hostChanges([entry]);
  assert.deepEqual(r.changed, [{ id: "enrichlayer.hub", acknowledged: false }]);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /^enrichlayer\.hub \(EL Hub\): its host access differs from the version teammates run \(v19, pinned at 105357d/);
  assert.match(r.problems[0], /this release will need every teammate to approve once, in Settings → Plugins → EL Hub → Review update/);
  assert.match(r.problems[0], /add \{"plugin": "enrichlayer\.hub", "version": 23\} to team\/host-changes\.json/);
  for (const version of [20, 23]) assert.deepEqual(hostChanges([entry], [{ plugin: "enrichlayer.hub", version }]).problems, [], `v${version} acknowledged`);
  for (const ack of [{ plugin: "enrichlayer.hub", version: 19 }, { plugin: "enrichlayer.hub", version: 24 }, { plugin: "enrichlayer.linear", version: 23 }, { plugin: "enrichlayer.hub", version: "23" }]) {
    assert.equal(hostChanges([entry], [ack]).problems.length, 1, `not acknowledged by ${JSON.stringify(ack)}`);
  }
});

test("team/host-changes.json is a list of { plugin, version }", () => {
  const acks = JSON.parse(readFileSync(new URL("../team/host-changes.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(acks));
  for (const a of acks) assert.ok(/^enrichlayer\.[a-z0-9-]+$/.test(a.plugin) && Number.isInteger(a.version), JSON.stringify(a));
});

test("sign-policy signs exactly as Buzz's sign-policy (kind 1064, x = SHA-256, t = policy marker)", async () => {
  const key = generateSecretKey();
  const text = "{\"version\":2}\n";
  const sig = await signDetached(Buffer.from(text), POLICY_MARKER, Buffer.from(key).toString("hex"));
  assert.equal((await verifyDetached(text, sig, POLICY_MARKER, getPublicKey(key))).ok, true);
  assert.equal(JSON.parse(sig).kind, finalizeEvent({ kind: 1064, created_at: 0, content: "", tags: [] }, key).kind);
});

const rel = (tag, prerelease = false, draft = false) => ({ tag_name: tag, prerelease, draft });

test("semver order: previews before their release, numeric identifiers", () => {
  const sorted = ["1.0.12", "1.0.12-preview.10", "1.0.11", "1.0.12-preview.2", "1.0.12-preview.9", "1.0.10", "1.0.12-beta.1", "1.0.100-preview.1"]
    .sort(compareVersions);
  assert.deepEqual(sorted, ["1.0.10", "1.0.11", "1.0.12-beta.1", "1.0.12-preview.2", "1.0.12-preview.9", "1.0.12-preview.10", "1.0.12", "1.0.100-preview.1"]);
  assert.equal(compareVersions("1.0.12-preview.4", "1.0.12-preview.4"), 0);
  assert.ok(compareVersions("1.0.12-preview", "1.0.12-preview.1") < 0);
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

test("adding a version and the catalog EL Hub reads", () => {
  assert.deepEqual(addVersion(["1.0.11"], "1.0.12"), ["1.0.12", "1.0.11"]);
  assert.deepEqual(addVersion(["1.0.11"], "1.0.11"), ["1.0.11"]);
  assert.throws(() => addVersion([], "1.0.12\n"));
  assert.deepEqual(catalog(["1.0.12-preview.3", "1.0.11", "1.0.9"]), { supported: ["1.0.12-preview.3", "1.0.11", "1.0.9"], stable: "1.0.11" });
  assert.deepEqual(catalog(["1.0.12-preview.3"]), { supported: ["1.0.12-preview.3"], stable: null });
});
