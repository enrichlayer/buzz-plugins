// EL Hub: a plugin its updater reported at the team policy's pin is Up to date, shown at the version it announces.
// Buzz gives plugins no installed commit, so `buzzodz plugin managed --apply` saying "installed, current" (or just
// updated it) under the signed policy is the authority for the badge (atPolicyPin), never the baked version list.
import test from "node:test";
import assert from "node:assert/strict";
import { LATEST_VERSIONS, atPolicyPin, pluginUpdateState, policyPinRevisions, updaterVerdictOf, updaterVerdicts } from "../plugin.js";

const ID = "enrichlayer.enrich";
const LATEST = LATEST_VERSIONS[ID];
const REV = "a".repeat(64);
const state = (extra) => pluginUpdateState({ id: ID, status: "installed", source: "git", origin: "unknown", revision: REV, snapshot: null, now: 1, latestVersion: LATEST, ...extra });

test("installed at the pin: Up to date at the version the plugin announces, whatever the baked list says", () => {
  assert.deepEqual(state({ version: "1.5.1", updater: "current" }), { revision: REV, version: "1.5.1", latestVersion: LATEST, update: "current" });
  assert.deepEqual(state({ version: "99.0.0", updater: "current" }), { revision: REV, version: "99.0.0", latestVersion: LATEST, update: "current" });
});

test("installed at the pin with no announcement: Up to date with the baked version", () => {
  assert.deepEqual(state({ updater: "current" }), { revision: REV, version: LATEST, latestVersion: LATEST, update: "current" });
});

test("without the updater's word: no badge, whatever the versions say", () => {
  for (const version of ["1.5.1", LATEST, "99.0.0", undefined]) assert.equal(state({ version }).update, "unknown", String(version));
});

test("held for review: Update available; Buzz's own candidate and another source still win", () => {
  assert.deepEqual(state({ version: "1.5.1", updater: "available" }), { revision: REV, version: "1.5.1", latestVersion: LATEST, update: "available" });
  assert.equal(state({ version: "1.5.1", updater: "current", origin: "pinned" }).update, "pinned");
  const snapshot = { candidates: [{ id: ID, token: "t", installedRevision: REV, candidateRevision: "b".repeat(64) }] };
  assert.equal(state({ version: LATEST, updater: "current", snapshot }).update, "available");
  assert.deepEqual(pluginUpdateState({ id: ID, status: "not-installed", updater: "current", latestVersion: LATEST }), {});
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
    assert.deepEqual(updaterVerdicts(result, ids, {}), { current: {}, behind: {} }, JSON.stringify(result));
  }

  // updaterVerdicts: held for review or could not apply is behind; another source is neither.
  const failedLine = "Could not apply managed plugin enrichlayer.unfurl: network";
  const verdicts = updaterVerdicts({ outcome: "applied", output: `${output}\n${failedLine}` }, ids, { [ID]: REV, "enrichlayer.deck": REV, "enrichlayer.unfurl": REV });
  assert.deepEqual(verdicts.behind, { "enrichlayer.deck": REV, "enrichlayer.unfurl": REV });
  assert.equal(updaterVerdictOf(verdicts, ID, REV), "current");
  assert.equal(updaterVerdictOf(verdicts, "enrichlayer.deck", REV), "available");
  assert.equal(updaterVerdictOf(verdicts, "enrichlayer.deck", "d".repeat(64)), undefined, "moved since the run: no verdict");
  assert.equal(updaterVerdictOf(updaterVerdicts({ outcome: "applied", output: "enrichlayer.unfurl installed from another source" }, ids, {}), "enrichlayer.unfurl", REV), undefined);
});
