// EL Hub: a plugin its updater reported at the team policy's pin is Up to date, whatever version it last announced.
// Buzz gives plugins no installed commit, so `buzzodz plugin managed --apply` saying "installed, current" (or just
// updated it) under the signed policy is the authority (atPolicyPin), not a stale announcement.
import test from "node:test";
import assert from "node:assert/strict";
import { LATEST_VERSIONS, atPolicyPin, pluginUpdateState, policyPinRevisions } from "./plugin.js";

const ID = "enrichlayer.enrich";
const LATEST = LATEST_VERSIONS[ID];
const REV = "a".repeat(64);
const state = (extra) => pluginUpdateState({ id: ID, status: "installed", source: "git", origin: "unknown", revision: REV, snapshot: null, now: 1, latestVersion: LATEST, ...extra });

test("installed at the pin with a stale announcement (v1.5.1 from before the update): Up to date, shown at the catalog's version", () => {
  assert.equal(state({ version: "1.5.1" }).update, "available", "without the updater's word, the old announcement decides (as before)");
  assert.deepEqual(state({ version: "1.5.1", atPin: true }), { revision: REV, version: LATEST, latestVersion: LATEST, update: "current" });
});

test("installed at the pin with no announcement: Up to date with the catalog's version", () => {
  assert.equal(state({}).update, "pinned", "without the updater's word, no announcement is an old copy (as before)");
  assert.deepEqual(state({ atPin: true }), { revision: REV, version: LATEST, latestVersion: LATEST, update: "current" });
});

test("installed at the pin and announcing the catalog's version: that version", () => {
  assert.deepEqual(state({ version: LATEST, atPin: true }), { revision: REV, version: LATEST, latestVersion: LATEST, update: "current" });
});

test("not at the pin: Update available as before; Buzz's own candidate and another source still win", () => {
  assert.deepEqual(state({ version: "1.5.1", atPin: false }), { revision: REV, version: "1.5.1", latestVersion: LATEST, update: "available" });
  assert.equal(state({ version: "1.5.1", atPin: true, origin: "pinned" }).update, "pinned");
  const snapshot = { candidates: [{ id: ID, token: "t", installedRevision: REV, candidateRevision: "b".repeat(64) }] };
  assert.equal(state({ version: LATEST, atPin: true, snapshot }).update, "available");
  assert.deepEqual(pluginUpdateState({ id: ID, status: "not-installed", atPin: true, latestVersion: LATEST }), {});
});

test("policyPinRevisions: the plugins an applied run left at the pin, by installed revision; atPolicyPin holds until the revision changes", () => {
  const ids = [ID, "enrichlayer.linear", "enrichlayer.deck", "enrichlayer.unfurl"];
  const output = [
    `${ID}        installed, current, updates automatically`,
    "Updated Linear (enrichlayer.linear) at abc123",
    "enrichlayer.deck         installed, update available",
    "enrichlayer.unfurl       installed from another source",
  ].join("\n");
  const pinned = policyPinRevisions({ outcome: "applied", output }, ids, { [ID]: REV, "enrichlayer.linear": "c".repeat(64) });
  assert.deepEqual(pinned, { [ID]: REV, "enrichlayer.linear": "c".repeat(64) });
  assert.equal(atPolicyPin(pinned, ID, REV), true);
  assert.equal(atPolicyPin(pinned, ID, "d".repeat(64)), false, "reinstalled or moved since the run: not known to be at the pin");
  assert.equal(atPolicyPin(pinned, "enrichlayer.deck", REV), false, "held for review: behind the pin");
  assert.equal(atPolicyPin(pinned, "enrichlayer.unfurl", REV), false, "another source: never at the team's pin");
  assert.equal(atPolicyPin(policyPinRevisions({ outcome: "applied", output: `${ID} installed, current` }, ids, {}), ID, undefined), true, "no revision readable: still at the pin");
  for (const result of [null, { outcome: "failed", output }, { outcome: "unchanged" }, { outcome: "skipped", reason: "not macOS" }]) {
    assert.deepEqual(policyPinRevisions(result, ids, {}), {}, JSON.stringify(result));
  }
});
