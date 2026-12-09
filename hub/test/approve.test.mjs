// Update's manual route (approveInBuzz): Buzz's own review at the team's freshly verified pin.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";
import {
  APPROVE_BAD_POLICY, APPROVE_CANCELLED, APPROVE_CANCELLED_KEPT, APPROVE_MISS_WINDOW_MS, APPROVE_MOVE_WAIT_MS, APPROVE_NO_INSTALLER, APPROVE_SETTLED_KEY, APPROVE_TRY_OTHER, APPROVE_NO_POLICY, APPROVE_UNAVAILABLE,
  POLICY_MARKER, POLICY_TAG, RELEASES, UPDATER_APPLIED_KEY, approvalSource, approveInBuzz, fetchTeamPolicy, updateStepOutcome,
} from "../plugin.js";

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
const memoryStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), map: m }; };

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

test("approveInBuzz (real Buzz: getInstallationSource returns only the kind): the freshly fetched pin with the policy's .git address", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  const installer = fakeInstaller(["updated"]);
  const r = await approveInBuzz({ installer, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, revision: (id) => installer.revisions[id], sleep: noSleep, storage: memoryStorage() });
  assert.deepEqual(installer.calls, [{ repository: REPO, reference: "main", path: "linear", commit: FRESH }]);
  assert.deepEqual(r, { note: "", result: "approved in Buzz", moved: ["enrichlayer.linear"] });
});

// FUTURE-BUZZ CASE: upstream getInstallationSource (installer.ts:73-78, v1.0.11 and v1.0.12-preview.4) returns only
// the source kind, never an object. These fakes cover a Buzz that one day exposes the recorded address.
test("approveInBuzz (future Buzz exposing the recorded address): the freshly fetched pin is requested, never the local stale one, and the step counts only when the plugin moved", async () => {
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

  // Buzz says updated but the revision did not move: not counted as done, and remembered for this policy.
  const same = fakeInstaller(["updated"], { keepRevision: true });
  const store = memoryStorage();
  const r2 = await approveInBuzz({ installer: same, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, revision: (id) => same.revisions[id], sleep: noSleep, storage: store });
  assert.equal(r2.result, "approve: unchanged");
  assert.deepEqual(r2.moved, []);
  assert.match(r2.note, /^Buzz's review left Linear as it was under the team's current plugin list, so EL Hub offers no review until that list changes; nothing to do\.$/);
  assert.deepEqual(JSON.parse(store.getItem(APPROVE_SETTLED_KEY)), { "enrichlayer.linear": policy.sha });
  assert.deepEqual(updateStepOutcome(r2), { stopped: r2.note });

  // The review moved it to an older version (EL Hub sees the pinned version only afterwards): said plainly, remembered.
  const down = fakeInstaller(["updated"]);
  let v = 7;
  const store2 = memoryStorage();
  const r3 = await approveInBuzz({ installer: down, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, revision: (id) => down.revisions[id], version: () => v--, sleep: noSleep, storage: store2 });
  assert.equal(r3.result, "approve: unchanged");
  assert.match(r3.note, /^The team's plugin list pins an older version of Linear than you had/);
  assert.deepEqual(JSON.parse(store2.getItem(APPROVE_SETTLED_KEY)), { "enrichlayer.linear": policy.sha });
});

test("approveInBuzz: no verified policy or no requestInstall opens nothing; unavailable, cancelled and errors say so", async () => {
  const installer = fakeInstaller();
  const refused = await approveInBuzz({ installer, policy: { ok: false, reason: "signature: bad" }, ids: ["enrichlayer.linear"] });
  assert.deepEqual(refused, { note: APPROVE_BAD_POLICY, result: "approve: no verified policy", moved: [] }, "a failed signature check is not an internet problem");
  const offline = await approveInBuzz({ installer, policy: { ok: false, reason: "HTTP 503 for https://github.com/…" }, ids: ["enrichlayer.linear"] });
  assert.equal(offline.note, APPROVE_NO_POLICY);
  assert.equal(installer.calls.length, 0, "never an unpinned or unverified install");
  assert.equal((await approveInBuzz({ installer: {}, policy: { ok: true, pins: new Map() }, ids: ["enrichlayer.linear"] })).note, APPROVE_NO_INSTALLER);

  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  // unavailable: asked again every second for about 10 s, on the first review too; then the note.
  const slept = [];
  const stillBusy = fakeInstaller(Array(20).fill("unavailable"));
  const busy = await approveInBuzz({ installer: stillBusy, policy, ids: ["enrichlayer.linear"], sleep: async (ms) => { slept.push(ms); }, storage: memoryStorage() });
  assert.deepEqual(busy, { note: APPROVE_UNAVAILABLE, result: "approve unavailable", moved: [] });
  assert.equal(stillBusy.calls.length, 11);
  assert.equal(slept.reduce((a, b) => a + b, 0), 10_000);
  const freed = fakeInstaller(["unavailable", "unavailable", "updated"]);
  const later = await approveInBuzz({ installer: freed, policy, ids: ["enrichlayer.linear"], revision: (id) => freed.revisions[id], sleep: noSleep, storage: memoryStorage() });
  assert.equal(later.result, "approved in Buzz");
  assert.equal(freed.calls.length, 3);
  const cancelled = await approveInBuzz({ installer: fakeInstaller(["cancelled"]), policy, ids: ["enrichlayer.linear"], sleep: noSleep });
  assert.equal(cancelled.note, APPROVE_TRY_OTHER);
  assert.equal(APPROVE_CANCELLED, "Update cancelled in Buzz. If Buzz said it is already installed from another address, choose Update again: EL Hub then asks with the other address.");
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

test("approveInBuzz: EL Hub's own update starts without .git where the updater never applied, with .git where it did (this session or saved)", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.hub", "hub", FRESH)]), signer });
  const press = (buzz, updaterApplied, storage = memoryStorage()) => approveInBuzz({ installer: buzz, policy, ids: ["enrichlayer.hub"], revision: (i) => buzz.revisions[i], sleep: noSleep, storage, updaterApplied });
  // Saved from an earlier EL Hub session: durable evidence, .git first after a restart too.
  const saved = memoryStorage();
  saved.setItem(UPDATER_APPLIED_KEY, "1");
  const restarted = recordingBuzz(REPO);
  assert.equal((await press(restarted, false, saved)).result, "approved in Buzz");
  assert.deepEqual(restarted.calls, [REPO]);
  // Held by the updater (old recorded address kept): .git refused first, then the other spelling works.
  const heldHub = recordingBuzz(BARE);
  const heldStore = memoryStorage();
  heldStore.setItem(UPDATER_APPLIED_KEY, "1");
  assert.equal((await press(heldHub, false, heldStore)).note, APPROVE_CANCELLED);
  assert.equal((await press(heldHub, false, heldStore)).result, "approved in Buzz");
  assert.deepEqual(heldHub.calls, [REPO, BARE]);
  const byHand = recordingBuzz(BARE);
  assert.equal((await press(byHand, false)).result, "approved in Buzz");
  assert.deepEqual(byHand.calls, [BARE], "hand-added from the README's older address: one press");
  // Hand-added from the README's current .git address, no updater: the first press is refused and its note says
  // to choose Update again; that works, and .git is then remembered (a later Cancel keeps it).
  const byHandNow = recordingBuzz(REPO);
  const handStore = memoryStorage();
  assert.equal((await press(byHandNow, false, handStore)).note, APPROVE_TRY_OTHER);
  assert.match(APPROVE_TRY_OTHER, /choose Update again: EL Hub then asks with the other address\.$/);
  assert.equal((await press(byHandNow, false, handStore)).result, "approved in Buzz");
  assert.equal((await press(byHandNow, false, handStore)).result, "approved in Buzz");
  assert.deepEqual(byHandNow.calls, [BARE, REPO, REPO]);
  const cancelOnce = recordingBuzz(REPO, { personCancels: 1 });
  assert.equal((await press(cancelOnce, false, handStore)).note, APPROVE_CANCELLED_KEPT);
  assert.equal((await press(cancelOnce, false, handStore)).result, "approved in Buzz");
  assert.deepEqual(cancelOnce.calls, [REPO, REPO]);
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
  // Held under the policy Buzz has now: Buzz's own Review update (ignores .git) comes before any Delete advice.
  const held = recordingBuzz("git@github.com:enrichlayer/buzz-plugins.git");
  const heldStorage = memoryStorage();
  const pressHeld = () => approveInBuzz({ installer: held, policy, ids: ["enrichlayer.hub"], names: { "enrichlayer.hub": "EL Hub" }, revision: (i) => held.revisions[i], sleep: noSleep, storage: heldStorage, now: () => clock, held: ["enrichlayer.hub"] });
  await pressHeld();
  const heldNote = (await pressHeld()).note;
  assert.match(heldNote, /go to Settings → Plugins → EL Hub → Review update instead\.$/);
  assert.doesNotMatch(heldNote, /Delete/);

  // Recorded with .git, no spelling has worked here yet, the person cancels: the next press tries without .git
  // (refused), and the one after is back on .git and works. Bounded: at most three presses after a genuine Cancel.
  // (Once a spelling has worked, a single Cancel keeps it: see the next test.)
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

test("approveInBuzz: a spelling that has worked survives a person's Cancel; only two cancels in a row on it try the other", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  let clock = 1_000_000;
  const press = (buzz, storage) => approveInBuzz({ installer: buzz, policy, ids: ["enrichlayer.linear"], names: { "enrichlayer.linear": "Linear" }, revision: (i) => buzz.revisions[i], sleep: noSleep, storage, now: () => clock });
  const storage = memoryStorage();
  assert.equal((await press(recordingBuzz(REPO), storage)).result, "approved in Buzz");

  // A real Cancel: the next press asks with .git again (never Buzz's "remove it first" dialog).
  const person = recordingBuzz(REPO, { personCancels: 1 });
  const cancelled = await press(person, storage);
  assert.equal(cancelled.note, APPROVE_CANCELLED_KEPT);
  assert.equal(updateStepOutcome(cancelled), "cancelled");
  assert.equal((await press(person, storage)).result, "approved in Buzz");
  assert.deepEqual(person.calls, [REPO, REPO]);

  // Cancels far apart are each a first cancel: the good spelling stays.
  const slow = recordingBuzz(REPO, { personCancels: 2 });
  assert.equal((await press(slow, storage)).note, APPROVE_CANCELLED_KEPT);
  clock += APPROVE_MISS_WINDOW_MS + 1;
  assert.equal((await press(slow, storage)).note, APPROVE_CANCELLED_KEPT);
  assert.equal((await press(slow, storage)).result, "approved in Buzz");
  assert.deepEqual(slow.calls, [REPO, REPO, REPO]);

  // Re-added since from the other address: two cancels in a row on .git, then the other spelling, remembered.
  const readded = recordingBuzz(BARE);
  assert.equal((await press(readded, storage)).note, APPROVE_CANCELLED_KEPT);
  clock += 60_000;
  assert.equal((await press(readded, storage)).note, APPROVE_TRY_OTHER);
  assert.equal((await press(readded, storage)).result, "approved in Buzz");
  assert.equal((await press(readded, storage)).result, "approved in Buzz");
  assert.deepEqual(readded.calls, [REPO, REPO, BARE, BARE]);
});

test("approveInBuzz: after Buzz answers updated, the new revision is awaited for up to about 10 s before calling it unchanged", async () => {
  const policy = await fetchTeamPolicy({ host: published([entry("enrichlayer.linear", "linear", FRESH)]), signer });
  const names = { "enrichlayer.linear": "Linear" };
  // Buzz's catalog shows the new revision only after 4 s: moved, not "left as it was".
  const lagging = fakeInstaller(["updated"], { keepRevision: true });
  let clock = 0;
  const revision = (id) => (clock >= 4000 ? "r-new" : lagging.revisions[id]);
  const slow = await approveInBuzz({ installer: lagging, policy, ids: ["enrichlayer.linear"], names, revision, sleep: async (ms) => { clock += ms; }, storage: memoryStorage() });
  assert.deepEqual(slow, { note: "", result: "approved in Buzz", moved: ["enrichlayer.linear"] });
  assert.equal(clock, 4000, "stops looking as soon as it moved");
  // Never moves: unchanged only after the whole wait.
  const same = fakeInstaller(["updated"], { keepRevision: true });
  let waited = 0;
  const r = await approveInBuzz({ installer: same, policy, ids: ["enrichlayer.linear"], names, revision: (id) => same.revisions[id], sleep: async (ms) => { waited += ms; }, storage: memoryStorage() });
  assert.equal(r.result, "approve: unchanged");
  assert.equal(waited, APPROVE_MOVE_WAIT_MS);
  assert.equal(APPROVE_MOVE_WAIT_MS, 10_000);
});

test("updateOffer: a pinned row offers Update (it has the button); settled, unreported and stale-updated states say what is true", async () => {
  const { updateOffer, setupQueue, settledIds } = await import("../plugin.js");
  const unsupported = { outcome: "failed", unsupported: { version: "1.0.1" }, policySha: "p1" };
  const pinned = updateOffer({ silent: unsupported, ids: ["enrichlayer.linear"], names: ["Linear"], pinned: true });
  assert.equal(pinned.approve, true, "the row gets an Update button, so Choose Update is true");
  // S2: the review left it as it was under this policy: Update still asks again (it is behind the pin).
  const settled = updateOffer({ silent: unsupported, ids: ["enrichlayer.linear"], names: ["Linear"], settled: settledIds(["enrichlayer.linear"], "p1", { "enrichlayer.linear": "p1" }) });
  assert.deepEqual([settled.approve, settled.waits], [true, false]);
  assert.equal(settled.text, "You left Linear as it was in Buzz's review. Choose Update: Buzz opens its review, and you approve Linear once.");
  assert.deepEqual(settledIds(["enrichlayer.linear"], "p2", { "enrichlayer.linear": "p1" }), [], "a new policy offers the review again");
  // N1: one plugin current, one not reported: the header says "did not report", not "nothing to do".
  const run = { outcome: "applied", policyInstalled: true, at: 0, output: "enrichlayer.linear       installed, current\n" };
  assert.match(updateOffer({ silent: run, ids: ["enrichlayer.linear", "enrichlayer.review"], names: ["Linear", "Review"], now: 1 }).text, /did not report/);
  // N2: "Updated; Buzz is loading" only just after the run; later the true sentence.
  const updated = { outcome: "applied", policyInstalled: true, at: 1000, output: "Updated Linear (enrichlayer.linear) at abc\n" };
  assert.match(updateOffer({ silent: updated, ids: ["enrichlayer.linear"], names: ["Linear"], now: 2000 }).text, /^Updated; Buzz is loading/);
  assert.match(updateOffer({ silent: updated, ids: ["enrichlayer.linear"], names: ["Linear"], now: 600_000 }).text, /^Buzz already has the version the team policy pins/);
  // N3: an old copy at the pinned version never reads "nothing to do".
  assert.doesNotMatch(updateOffer({ silent: run, ids: ["enrichlayer.linear"], names: ["Linear"], pinned: true, now: 1 }).text, /nothing to do/);
  // Set me up: EL Hub's own update goes last (approving it reloads EL Hub).
  const rows = [{ ok: true, id: "enrichlayer.hub", name: "EL Hub" }, { ok: true, id: "enrichlayer.linear", name: "Linear" }];
  const steps = setupQueue({ rows, statuses: { "enrichlayer.hub": "installed", "enrichlayer.linear": "installed" }, details: { "enrichlayer.hub": { update: "available" }, "enrichlayer.linear": { update: "available" } }, retired: [] });
  assert.deepEqual(steps.map((s) => s.id), ["enrichlayer.linear", "enrichlayer.hub"]);
});
