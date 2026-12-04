// Update's manual route (approveInBuzz): Buzz's own review at the team's freshly verified pin.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";
import {
  APPROVE_CANCELLED, APPROVE_MISS_WINDOW_MS, APPROVE_NO_INSTALLER, APPROVE_TRY_OTHER, APPROVE_NO_POLICY, APPROVE_UNAVAILABLE, POLICY_MARKER, POLICY_TAG, RELEASES,
  approvalSource, approveInBuzz, fetchTeamPolicy, updateStepOutcome,
} from "./plugin.js";

const sha = (t) => createHash("sha256").update(t).digest("hex");
const key = generateSecretKey();
const signer = getPublicKey(key);
const sign = (t, marker = POLICY_MARKER) => JSON.stringify(finalizeEvent({ kind: 1064, created_at: 1_700_000_000, content: "", tags: [["x", sha(t)], ["t", marker]] }, key));
const REPO = "https://github.com/enrichlayer/buzz-plugins.git";
const FRESH = "a".repeat(40);
const STALE = "b".repeat(40);
const entry = (id, path, commit) => ({ id, path, commit, reference: "main", repository: REPO, update: "automatic" });
const policyText = (plugins) => JSON.stringify({ version: 2, source: "Enrich Layer", plugins }, null, 2) + "\n";
const hostFor = (files) => ({
  request: async ({ url }) => {
    const name = url.slice(`${RELEASES}${POLICY_TAG}/`.length);
    return name in files ? { status: 200, body: files[name] } : { status: 404, body: "" };
  },
});
const published = (plugins, sigText) => {
  const text = policyText(plugins);
  return hostFor({ "managed-plugins.json": text, "managed-plugins.json.sig": sigText ?? sign(text) });
};
const noSleep = async () => {};

/** A fake pluginInstaller: requestInstall answers from outcomes and, for "updated", moves the revision. */
function fakeInstaller(outcomes = [], { recorded = {}, keepRevision = false } = {}) {
  const calls = [];
  const revisions = { "enrichlayer.linear": "r-old", "enrichlayer.hub": "h-old" };
  return {
    calls, revisions,
    getInstallationSource: (id) => recorded[id] ?? "git",
    async requestInstall(source) {
      calls.push(source);
      const outcome = outcomes.shift() ?? "updated";
      const id = `enrichlayer.${source.path}`;
      if (outcome === "updated" && !keepRevision) revisions[id] = `r-${source.commit.slice(0, 4)}`;
      return outcome;
    },
  };
}

test("fetchTeamPolicy: the published, signed policy's pins; a bad signature, a wrong policy or no network host refuses", async () => {
  const ok = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.pins.get("enrichlayer.linear"), { repository: REPO, reference: "main", path: "linear", commit: FRESH });
  assert.match(ok.sha, /^[0-9a-f]{64}$/);

  const otherKey = generateSecretKey();
  const text = policyText([entry("enrichlayer.linear", "linear", FRESH)]);
  const forged = JSON.stringify(finalizeEvent({ kind: 1064, created_at: 1, content: "", tags: [["x", sha(text)], ["t", POLICY_MARKER]] }, otherKey));
  const bad = await fetchTeamPolicy({ host: hostFor({ "managed-plugins.json": text, "managed-plugins.json.sig": forged }), signer });
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /^signature/);
  const unsigned = await fetchTeamPolicy({ host: hostFor({ "managed-plugins.json": text }), signer });
  assert.equal(unsigned.ok, false, "an unsigned policy is never used");
  const wrong = JSON.stringify({ version: 1, source: "Enrich Layer", plugins: [] });
  assert.equal((await fetchTeamPolicy({ host: hostFor({ "managed-plugins.json": wrong, "managed-plugins.json.sig": sign(wrong) }), signer })).ok, false);
  assert.deepEqual(await fetchTeamPolicy({ host: {}, signer }), { ok: false, reason: "this Buzz has no network host" });
  const shortCommit = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", "abc123")]), signer });
  assert.equal(shortCommit.pins.has("enrichlayer.linear"), false, "only full commit ids are pins");
});

test("approvalSource: the recorded repository text when it names the same repository and folder, else the policy's", () => {
  const pin = { repository: REPO, reference: "main", path: "linear", commit: FRESH.toUpperCase() };
  assert.deepEqual(approvalSource(pin, undefined), { repository: REPO, reference: "main", path: "linear", commit: FRESH, recorded: false });
  assert.equal(approvalSource(pin, { repository: "https://github.com/enrichlayer/buzz-plugins", path: "linear" }).repository, "https://github.com/enrichlayer/buzz-plugins");
  assert.equal(approvalSource(pin, { repository: "https://github.com/someone/fork.git", path: "linear" }).repository, REPO);
  assert.equal(approvalSource(pin, { repository: REPO.replace(".git", ""), path: "other" }).repository, REPO);
});

test("approveInBuzz: the freshly fetched pin is requested, never the local stale one, and the step counts only when the plugin moved", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  // The local Buzz copy of the policy pins STALE; EL Hub never reads it, only the published one.
  const installer = fakeInstaller(["updated"], { recorded: { "enrichlayer.linear": { repository: REPO, path: "linear", commit: STALE } } });
  const opened = [];
  const r = await approveInBuzz({ installer, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, opened: (id) => opened.push(id), revision: (id) => installer.revisions[id], sleep: noSleep });
  assert.deepEqual(installer.calls, [{ repository: REPO, reference: "main", path: "linear", commit: FRESH }]);
  assert.notEqual(installer.calls[0].commit, STALE);
  assert.deepEqual(opened, ["enrichlayer.linear"]);
  assert.deepEqual(r, { note: "", result: "approved in Buzz", moved: ["enrichlayer.linear"] });
  assert.equal(updateStepOutcome(r), "done");

  // Buzz says updated but the revision did not move: not counted as done.
  const same = fakeInstaller(["updated"], { keepRevision: true });
  const r2 = await approveInBuzz({ installer: same, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, revision: (id) => same.revisions[id], sleep: noSleep });
  assert.equal(r2.result, "approve: unchanged");
  assert.deepEqual(r2.moved, []);
  assert.match(r2.note, /Buzz kept the same version of Linear/);
  assert.deepEqual(updateStepOutcome(r2), { stopped: r2.note });
});

test("approveInBuzz: no verified policy or no requestInstall opens nothing; unavailable, cancelled and errors say so", async () => {
  const installer = fakeInstaller();
  const refused = await approveInBuzz({ installer, policy: { ok: false, reason: "signature: bad" }, ids: ["enrichlayer.linear"] });
  assert.deepEqual(refused, { note: APPROVE_NO_POLICY, result: "approve: no verified policy", moved: [] });
  assert.equal(installer.calls.length, 0, "never an unpinned or unverified install");
  assert.equal((await approveInBuzz({ installer: {}, policy: { ok: true, pins: new Map() }, ids: ["enrichlayer.linear"] })).note, APPROVE_NO_INSTALLER);

  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  const busy = await approveInBuzz({ installer: fakeInstaller(["unavailable"]), policy, ids: ["enrichlayer.linear"], sleep: noSleep });
  assert.deepEqual(busy, { note: APPROVE_UNAVAILABLE, result: "approve unavailable", moved: [] });
  assert.equal(APPROVE_UNAVAILABLE, "Buzz already has a review open. Finish or close it, then choose Update again.");
  const cancelled = await approveInBuzz({ installer: fakeInstaller(["cancelled"]), policy, ids: ["enrichlayer.linear"], sleep: noSleep });
  assert.equal(cancelled.note, APPROVE_TRY_OTHER);
  const known = { "enrichlayer.linear": { repository: REPO, path: "linear" } };
  const cancelledKnown = await approveInBuzz({ installer: fakeInstaller(["cancelled"], { recorded: known }), policy, ids: ["enrichlayer.linear"], sleep: noSleep });
  assert.equal(cancelledKnown.note, APPROVE_CANCELLED, "with the recorded address known, a cancel is only a cancel");
  assert.equal(updateStepOutcome(cancelled), "cancelled");
  const throwing = { requestInstall: async () => { throw new Error("Plugin installs must be requested by an installed plugin"); } };
  const err = await approveInBuzz({ installer: throwing, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, sleep: noSleep });
  assert.match(err.note, /^Buzz could not open its review for Linear \(error \(Plugin installs must be requested by an installed plugin\)\)\. Choose Update to try again\.$/);
  const missing = await approveInBuzz({ installer: fakeInstaller(), policy, ids: ["enrichlayer.coding"], names: { "enrichlayer.coding": "Coding" }, sleep: noSleep });
  assert.equal(missing.note, "Coding is not in the team's plugin list yet, so there is nothing to approve.");
});

test("approveInBuzz: EL Hub's own update is requested last, after every other plugin", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.hub", "hub", FRESH), entry("enrichlayer.linear", "linear", FRESH)]), signer });
  const installer = fakeInstaller();
  const opened = [];
  const r = await approveInBuzz({ installer, policy, ids: ["enrichlayer.hub", "enrichlayer.linear"], opened: (id) => opened.push(id), revision: (id) => installer.revisions[id], sleep: noSleep });
  assert.deepEqual(installer.calls.map((c) => c.path), ["linear", "hub"]);
  assert.deepEqual(opened, ["enrichlayer.linear", "enrichlayer.hub"]);
  assert.equal(r.result, "approved in Buzz");
});

// Buzz exposes only the source kind, so EL Hub sends one of the two spellings of the team's address and, after
// a cancel (how Buzz ends a review that says "already installed from …; remove it first"), the other one.
const BARE = REPO.replace(/\.git$/, "");
const memoryStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), map: m }; };
/** A Buzz whose recorded address for every plugin is `recorded`: any other spelling is cancelled. */
function recordingBuzz(recorded, { personCancels = 0 } = {}) {
  const calls = [];
  const revisions = { "enrichlayer.linear": "r-old", "enrichlayer.hub": "h-old" };
  return {
    calls, revisions,
    getInstallationSource: () => "git",
    async requestInstall(source) {
      calls.push(source.repository);
      assert.equal(source.commit, FRESH, "the pinned commit is always sent");
      if (source.repository !== recorded || personCancels-- > 0) return "cancelled";
      revisions[`enrichlayer.${source.path}`] = `r-${calls.length}`;
      return "updated";
    },
  };
}

test("approveInBuzz: both recorded spellings update, on the first press or the second, and the working one is reused", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.hub", "hub", FRESH), entry("enrichlayer.linear", "linear", FRESH)]), signer });
  const press = (buzz, storage, id = "enrichlayer.linear", extra = {}) => approveInBuzz({ installer: buzz, policy, ids: [id], names: { [id]: id === "enrichlayer.hub" ? "EL Hub" : "Linear" }, revision: (i) => buzz.revisions[i], sleep: noSleep, storage, now: () => 1_000_000, ...extra });

  // Recorded with .git (EL Hub's Install, the updater): first press.
  const withGit = recordingBuzz(REPO);
  assert.equal((await press(withGit, memoryStorage())).result, "approved in Buzz");
  assert.deepEqual(withGit.calls, [REPO]);

  // Recorded without .git: the first press is refused, the note says only to choose Update again, the second works.
  const bare = recordingBuzz(BARE);
  const storage = memoryStorage();
  const first = await press(bare, storage);
  assert.equal(first.note, APPROVE_TRY_OTHER);
  assert.doesNotMatch(first.note, /Delete|remove|reinstall/i);
  assert.equal(updateStepOutcome(first), "cancelled");
  assert.equal((await press(bare, storage)).result, "approved in Buzz");
  assert.deepEqual(bare.calls, [REPO, BARE]);
  // Remembered: the next update goes straight to the spelling that worked.
  assert.equal((await press(bare, storage)).result, "approved in Buzz");
  assert.deepEqual(bare.calls, [REPO, BARE, BARE]);
});

test("approveInBuzz: EL Hub's own update starts without .git where the updater never applied, with .git where it did", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.hub", "hub", FRESH)]), signer });
  const press = (buzz, updaterApplied) => approveInBuzz({ installer: buzz, policy, ids: ["enrichlayer.hub"], revision: (i) => buzz.revisions[i], sleep: noSleep, storage: memoryStorage(), updaterApplied });
  const byHand = recordingBuzz(BARE);
  assert.equal((await press(byHand, false)).result, "approved in Buzz");
  assert.deepEqual(byHand.calls, [BARE], "hand-added from the README's older address: one press");
  const managed = recordingBuzz(REPO);
  assert.equal((await press(managed, true)).result, "approved in Buzz");
  assert.deepEqual(managed.calls, [REPO]);
});

test("approveInBuzz: both spellings refused gives Delete, then install as the last resort; a person's Cancel never pins a spelling", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.hub", "hub", FRESH), entry("enrichlayer.linear", "linear", FRESH)]), signer });
  let clock = 1_000_000;
  const press = (buzz, storage, id = "enrichlayer.linear") => approveInBuzz({ installer: buzz, policy, ids: [id], names: { [id]: id === "enrichlayer.hub" ? "EL Hub" : "Linear" }, revision: (i) => buzz.revisions[i], sleep: noSleep, storage, now: () => clock });

  // Recorded from some other address: both spellings refused, then the last-resort text.
  const elsewhere = recordingBuzz("git@github.com:enrichlayer/buzz-plugins.git");
  const storage = memoryStorage();
  assert.equal((await press(elsewhere, storage)).note, APPROVE_TRY_OTHER);
  clock += 60_000;
  const both = await press(elsewhere, storage);
  assert.match(both.note, /^Buzz did not update Linear from either spelling of the team's address\. Choose Update once more; .*⋯ → Delete, then choose Install here\.$/);
  assert.deepEqual(elsewhere.calls, [REPO, BARE], "only the two spellings of the policy's address are ever sent");
  const self = recordingBuzz("git@github.com:enrichlayer/buzz-plugins.git");
  const selfStorage = memoryStorage();
  await press(self, selfStorage, "enrichlayer.hub");
  assert.match((await press(self, selfStorage, "enrichlayer.hub")).note, /add EL Hub again as the EL Hub README says\.$/);

  // Recorded with .git, the person cancels: the next press tries without .git (refused), and the one after
  // is back on .git and works. Bounded: at most three presses after a genuine Cancel.
  const cancels = recordingBuzz(REPO, { personCancels: 1 });
  const s2 = memoryStorage();
  assert.equal((await press(cancels, s2)).note, APPROVE_TRY_OTHER);
  assert.match((await press(cancels, s2)).note, /^Buzz did not update Linear from either spelling/);
  assert.equal((await press(cancels, s2)).result, "approved in Buzz");
  assert.deepEqual(cancels.calls, [REPO, BARE, REPO]);

  // A cancel long after the previous one is a first cancel again, not both refused.
  const later = recordingBuzz(REPO, { personCancels: 1 });
  const s3 = memoryStorage();
  await press(later, s3);
  clock += APPROVE_MISS_WINDOW_MS + 1;
  assert.equal((await press(later, s3)).note, APPROVE_TRY_OTHER);
  assert.equal((await press(later, s3)).result, "approved in Buzz");
  assert.deepEqual(later.calls, [REPO, BARE, REPO]);
});
