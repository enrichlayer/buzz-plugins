// Release checks: the host-access gate (a changed host block needs every teammate's one-time review) and the
// stable-only Buzz version detection behind the hourly buzzodz build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import { addVersion, catalog, compareStable, newStableRelease } from "./buzz-versions.mjs";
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

test("only a newer stable block/buzz-app release is picked up; previews never are", () => {
  const listed = ["1.0.12-preview.3", "1.0.11"];
  assert.equal(newStableRelease([rel("v1.0.12-preview.4", true), rel("v1.0.11"), rel("v1.0.1")], listed), null);
  assert.equal(newStableRelease([rel("v1.0.12-preview.4", true), rel("v1.0.12"), rel("v1.0.11")], listed), "1.0.12");
  assert.equal(newStableRelease([rel("v1.0.12-preview.5", false)], listed), null, "a preview tag not marked pre-release is still skipped");
  assert.equal(newStableRelease([rel("v1.0.13", false, true)], listed), null, "drafts are skipped");
  assert.equal(newStableRelease([rel("v1.0.13", true)], listed), null, "pre-releases are skipped");
  assert.equal(newStableRelease([rel("v1.0.10"), rel("v1.0.9")], listed), null, "an older stable is not added");
  assert.equal(newStableRelease([rel("v1.0.10"), rel("v1.0.9")], ["1.0.9-preview.1"]), "1.0.10", "no stable listed yet");
  assert.equal(newStableRelease([rel("v1.0.12;rm -rf /"), rel("1.0.13"), { tag_name: 5 }], listed), null, "odd tags are ignored");
  assert.equal(newStableRelease([rel("v1.0.100"), rel("v1.0.11")], listed), "1.0.100", "numeric order");
  assert.ok(compareStable("1.0.9", "1.0.10") < 0);
});

test("adding a version and the catalog EL Hub reads", () => {
  assert.deepEqual(addVersion(["1.0.11"], "1.0.12"), ["1.0.12", "1.0.11"]);
  assert.deepEqual(addVersion(["1.0.11"], "1.0.11"), ["1.0.11"]);
  assert.throws(() => addVersion([], "1.0.12\n"));
  assert.deepEqual(catalog(["1.0.12-preview.3", "1.0.11", "1.0.9"]), { supported: ["1.0.12-preview.3", "1.0.11", "1.0.9"], stable: "1.0.11" });
  assert.deepEqual(catalog(["1.0.12-preview.3"]), { supported: ["1.0.12-preview.3"], stable: null });
});
