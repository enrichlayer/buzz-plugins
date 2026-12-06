// What EL Hub says when a team plugin stays behind: an unsupported Buzz (no buzzodz release), an update Buzz
// holds for review (Settings → Plugins → <plugin> → Review update), or a policy it could not refresh; Settings
// opens only when Buzz has something to offer there. Team status flags people on an unsupported Buzz.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import {
  BUZZ_VERSIONS_ASSET, CATALOG, POLICY_MARKER, POLICY_TAG, RELEASES, STATUS_D, STATUS_KIND, SUMS_MARKER, UPDATER_VERDICT_KEY_PREFIX, VERSION_KEY_PREFIX,
  buildStatusPayload, buildTeamRows, isStableVersion, parseBuzzVersions, parseStatusEvent, personDetails, reportKey, OTHER_COPY_TEXT,
  runSilentUpdate, silentBuzz, statusCounts, statusLine, statusTitle, teamStatusLine, teamSummary, unsupportedBuzzText, updateNotifications, updateOffer, awaitsBuzzodz, unsupportedBuzzDetail,
  SILENT_PROBLEMS, ageText, nonMacText, otherSourceText, silentProblem, lastCheckText,
  CHECK_RESULT_MS, SILENT_RUN_LIMIT_MS, VERSION, checkRecordResult, checkResultText,
} from "../plugin.js";
import { announced, fakeReact, find, mapStorage, mount, render, text } from "./test-helpers.mjs";

const sha = (t) => createHash("sha256").update(t).digest("hex");
const key = generateSecretKey();
const signer = getPublicKey(key);
const sign = (t, marker) => JSON.stringify(finalizeEvent({ kind: 1064, created_at: 1_700_000_000, content: "", tags: [["x", sha(t)], ["t", marker]] }, key));
const POLICY = JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [] }, null, 2) + "\n";
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
const VERSIONS = JSON.stringify({ supported: ["1.0.12-preview.3", "1.0.11"], stable: "1.0.11" });

function fakeHost(files, { version = "1.0.1", exit = 0 } = {}) {
  const spawned = [];
  return {
    spawned,
    runtime: { __TAURI_INTERNALS__: { invoke: async () => version } },
    runCommand: async () => "arm64",
    request: async ({ url }) => (url in files ? { status: 200, headers: {}, body: files[url] } : { status: 404, headers: {}, body: "Not Found" }),
    spawn: async (id, { onStdout }) => { spawned.push(id); onStdout?.("Status: current\n"); return { end: async () => {}, exited: Promise.resolve(exit) }; },
  };
}
const policyFiles = (extra = {}) => ({
  [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]: POLICY,
  [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign(POLICY, POLICY_MARKER),
  ...extra,
});

test("stable versions and buzz-versions.json", () => {
  assert.equal(isStableVersion("1.0.11"), true);
  for (const v of ["1.0.12-preview.4", "1.0", "", null, "1.0.11 "]) assert.equal(isStableVersion(v), false, String(v));
  assert.deepEqual(parseBuzzVersions(VERSIONS), { supported: ["1.0.12-preview.3", "1.0.11"], stable: "1.0.11", noFallback: [], fallbackFloor: null });
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: ["1.0.11", "<b>"], stable: "1.0.12-preview.3" })), { supported: ["1.0.11"], stable: null, noFallback: [], fallbackFloor: null }, "a preview is never shown as the stable one");
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: ["1.0.11"], stable: "1.0.13" })).stable, null, "stable must be supported");
  assert.equal(parseBuzzVersions("nope"), null);
});

test("an unsupported Buzz (no buzzodz release, e.g. a build from source at 1.0.1) is reported with the supported stable version", async () => {
  const log = [];
  const host = fakeHost(policyFiles({ [`${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`]: VERSIONS }));
  const r = await runSilentUpdate({ host, runtime: host.runtime, nav: MAC, signer, log: (l) => log.push(l) });
  assert.equal(r.outcome, "failed");
  assert.match(r.reason, /no buzzodz for Buzz 1\.0\.1 \(HTTP 404/);
  assert.deepEqual(r.unsupported, { version: "1.0.1", stable: "1.0.11", newest: "1.0.12-preview.3" });
  assert.deepEqual(host.spawned, []);
  assert.match(log.join("\n"), /supported Buzz versions: 1\.0\.12-preview\.3, 1\.0\.11/);
  // Without the versions file the stable version is unknown, not guessed.
  const bare = fakeHost(policyFiles());
  assert.deepEqual((await runSilentUpdate({ host: bare, runtime: bare.runtime, nav: MAC, signer })).unsupported, { version: "1.0.1", stable: null, newest: null });
  // A network error is not "unsupported".
  const down = fakeHost(policyFiles());
  const request = down.request;
  down.request = async (req) => (/SHA256SUMS$/.test(req.url) ? { status: 503, headers: {}, body: "" } : request(req));
  const r3 = await runSilentUpdate({ host: down, runtime: down.runtime, nav: MAC, signer });
  assert.equal(r3.outcome, "failed");
  assert.equal(r3.unsupported, undefined);
  assert.deepEqual(silentBuzz(r), { version: "1.0.1", silent: "unsupported" });
  assert.equal(silentBuzz(r3), null);
});

test("an applied run says whether Buzz's own policy copy is now ours", async () => {
  const v = "1.0.11";
  const asset = `buzzodz-${v}-aarch64-apple-darwin`;
  const sums = `${sha("bin")}  ${asset}\n`;
  const files = policyFiles({ [`${RELEASES}buzzodz-v${v}/SHA256SUMS`]: sums, [`${RELEASES}buzzodz-v${v}/SHA256SUMS.sig`]: sign(sums, SUMS_MARKER) });
  for (const [exit, installed] of [[0, true], [66, false]]) {
    const host = fakeHost(files, { version: v, exit });
    const r = await runSilentUpdate({ host, runtime: host.runtime, nav: MAC, signer });
    assert.equal(r.outcome, "applied");
    assert.equal(r.policyInstalled, installed, String(exit));
    assert.equal(r.buzzVersion, v);
    assert.deepEqual(silentBuzz(r), { version: v, silent: "ok" });
  }
});

test("updateOffer: Buzz's review at the team's pin when only an approval is missing, why not otherwise, never a Settings hunt", () => {
  const review = "Choose Update: Buzz opens its review, and you approve Linear once.";
  // Held: the last run's own buzzodz output says Buzz left the plugin for review (its access changed).
  const heldRun = { outcome: "applied", policyInstalled: true, output: "enrichlayer.hub          installed, update available\n" };
  const held = updateOffer({ silent: heldRun, ids: ["enrichlayer.hub"], names: ["EL Hub"] });
  assert.equal(held.approve, true);
  assert.equal(held.waits, false);
  assert.equal(held.text, "EL Hub asks for different access, so Buzz does not update it by itself. Choose Update: Buzz opens its review, and you approve EL Hub once.");
  assert.equal(held.hint, held.text);
  const two = { outcome: "applied", policyInstalled: true, output: "enrichlayer.linear installed, update available\nenrichlayer.review installed, update available\n" };
  assert.equal(updateOffer({ silent: two, ids: ["enrichlayer.linear", "enrichlayer.review"], names: ["Linear", "Reviews"] }).text,
    "Linear, Reviews ask for different access, so Buzz does not update them by itself. Choose Update: Buzz opens its review, and you approve each of them once.");
  assert.equal(updateOffer({ silent: null, ids: ["enrichlayer.linear"], names: ["Linear"], candidate: true }).approve, true, "Buzz lists a candidate itself");

  // An applied run that left nothing for review: no review, and the real situation.
  const notPinned = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "" }, ids: ["enrichlayer.hub"], names: ["EL Hub"] });
  assert.equal(notPinned.approve, false, "EL Hub's own version check alone never opens a review");
  const current = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "enrichlayer.hub          installed, current\n" }, ids: ["enrichlayer.hub"], names: ["EL Hub"] });
  assert.equal(current.text, "Buzz already has the version the team policy pins; the newer version is not in the policy yet. It installs by itself once it is; nothing to do.");
  assert.equal(current.waits, true);
  // Another address: Buzz refuses a review from the team's address, so v31's text stays.
  const other = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "enrichlayer.linear       installed from another source\n" }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(other.approve, false);
  assert.equal(other.text, otherSourceText(["Linear"]));
  assert.equal(other.text, "Linear is installed from a different address than EL Hub's (for example over SSH, or from another repository), so EL Hub's automatic updates skip it. It keeps working. To update it from that address: Settings → Plugins → Linear → Check for updates, then Update. To have EL Hub update it instead: ⋯ → Delete there, then choose Install here.");
  const folder = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "enrichlayer.linear       installed from another source\n" }, ids: ["enrichlayer.linear"], names: ["Linear"], folders: ["enrichlayer.linear"] });
  assert.equal(folder.text, "Linear is installed from a folder on this computer, so EL Hub's automatic updates skip it. It keeps working. To have EL Hub update it: Settings → Plugins → Linear → ⋯ → Delete, then choose Install here.");
  assert.doesNotMatch(folder.text, /Check for updates/, "a folder install has no update source");
  // "Could not apply": a failure (Diagnostics), and Update still tries Buzz's review at the team's pin.
  const couldNot = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "Could not apply managed plugin enrichlayer.linear: Commit x is not on main\n" }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(couldNot.approve, true);
  assert.equal(couldNot.text, "EL Hub's updater could not install Linear (Diagnostics has its message; please send it to the EL Hub maintainers). Choose Update: Buzz opens its review, and you approve Linear once.");
  assert.doesNotMatch(couldNot.text, /needs your OK/);
  assert.doesNotMatch(other.text, /settings (are )?kept|keeps your settings/i, "never claims a delete keeps settings");

  // The updater reported Linear updated, but this Buzz's own revision did not move: another Buzz copy.
  const copy = updateOffer({ silent: { outcome: "applied", policyInstalled: true, output: "Updated Linear (enrichlayer.linear) at abc123\n", notReached: ["enrichlayer.linear"] }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(copy.approve, true);
  assert.equal(copy.text, `${OTHER_COPY_TEXT} ${review}`);
  assert.equal(OTHER_COPY_TEXT, "EL Hub's automatic updates reach only the main Buzz app, not this copy of Buzz.");

  const unsupported = updateOffer({ silent: { outcome: "failed", unsupported: { version: "1.0.1", stable: "1.0.11" } }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(unsupported.approve, true);
  assert.equal(unsupported.text, `Automatic updates can't run on this Buzz version (1.0.1). ${review}`);
  assert.doesNotMatch(unsupported.text, /Install|stable|reopen/, "the row leads with what works now");

  // Each failure has its own sentence; a download or signature problem opens no review (the list cannot be checked).
  const cases = [
    [{ outcome: "failed", reason: "policy: HTTP 500", problem: "download" }, SILENT_PROBLEMS.download.text, true, false],
    [{ outcome: "failed", reason: "policy: bad signature", problem: "signature" }, SILENT_PROBLEMS.signature.text, true, false],
    [{ outcome: "failed", reason: "exit 70", problem: "updater" }, SILENT_PROBLEMS.updater.text, true, false],
    [{ outcome: "failed", reason: "from an older EL Hub" }, SILENT_PROBLEMS.updater.text, true, false],
    [{ outcome: "failed", reason: "unknown Buzz version", problem: "version" }, `EL Hub could not read which Buzz version this is, so its automatic updates cannot run. ${review}`, false, true],
    [{ outcome: "applied", policyInstalled: false, output: "enrichlayer.linear installed, update available\n" }, /another organization's plugin policy/, false, false],
    [{ outcome: "skipped", reason: "not macOS" }, `EL Hub installs team plugin updates by itself on macOS only. ${review}`, false, true],
    [{ outcome: "skipped", reason: "this Buzz has no process host" }, `This Buzz cannot run EL Hub's automatic updates. ${review}`, false, true],
    [{ outcome: "skipped", reason: "another update run is in progress" }, "EL Hub is already updating team plugins; nothing to do.", true, false],
    [null, "EL Hub installs team plugin updates by itself shortly after it starts; nothing to do.", true, false],
  ];
  for (const [silent, want, waits, approve] of cases) {
    const o = updateOffer({ silent, ids: ["enrichlayer.linear"], names: ["Linear"] });
    assert.equal(o.approve, approve, JSON.stringify(silent));
    if (typeof want === "string") assert.equal(o.text, want); else assert.match(o.text, want);
    assert.equal(o.waits, waits, JSON.stringify(silent));
    assert.doesNotMatch(o.text, /Settings|Choose Update there|could not refresh the team plugin policy|Uninstall/);
  }
  assert.equal(silentProblem({ outcome: "failed", unsupported: { version: "1.0.1" } }), null, "unsupported has its own text");
});

test("a Buzz newer than every supported one, with no usable buzzodz, is told to wait; an old one to install a supported Buzz", () => {
  assert.equal(awaitsBuzzodz("1.0.12-preview.4", "1.0.12-preview.3"), true);
  assert.equal(awaitsBuzzodz("1.1.0-preview.1", "1.0.11"), true);
  assert.equal(awaitsBuzzodz("1.0.13", "1.0.12"), true, "the workflow builds new stable releases too");
  assert.equal(awaitsBuzzodz("1.0.12-preview.4", null), true, "no catalog: a preview is most likely new");
  assert.equal(awaitsBuzzodz("1.0.13", null), false, "no catalog: a stable version is not waited for");
  assert.equal(awaitsBuzzodz("1.0.12-preview.4", "1.0.12"), false, "older than its own release");
  assert.equal(awaitsBuzzodz("1.0.12-preview.4", "1.0.12-preview.4"), false);
  assert.equal(awaitsBuzzodz("1.0.7-preview.12", "1.0.11"), false);
  assert.equal(awaitsBuzzodz(undefined, "1.0.11"), false);

  // On a new preview as on an old Buzz, Update offers Buzz's review rather than waiting.
  const wait = updateOffer({ silent: { outcome: "failed", unsupported: { version: "1.0.12-preview.4", stable: "1.0.11" } }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(wait.approve, true);
  assert.equal(wait.waits, false);
  assert.equal(wait.text, "Automatic updates can't run on this Buzz version (1.0.12-preview.4). Choose Update: Buzz opens its review, and you approve Linear once.");
  // The page notice: what works now first; a supported Buzz only as the optional way back to automatic updates.
  assert.equal(unsupportedBuzzText("1.0.12-preview.4", "1.0.11", "1.0.12-preview.3"), "Automatic updates can't run on this Buzz version (1.0.12-preview.4). Everything else works: choose Update on a plugin that is out of date and approve it in Buzz. They start by themselves once EL Hub's updater for this version is published.");
  assert.match(unsupportedBuzzText("1.0.12-preview.4", "1.0.12", "1.0.12"), /install a supported Buzz such as 1\.0\.12 /, "an older preview never gets its own build (no backfill)");
  assert.equal(unsupportedBuzzText("1.0.1", "1.0.11"), "Automatic updates can't run on this Buzz version (1.0.1). Everything else works: choose Update on a plugin that is out of date and approve it in Buzz. To get them back (optional), install a supported Buzz such as 1.0.11 from github.com/block/buzz-app/releases/latest, or the latest preview from github.com/block/buzz-app/releases.");
  assert.match(unsupportedBuzzText("1.0.1", null), /install a supported Buzz from github\.com\/block\/buzz-app\/releases\/latest, or the latest preview from github\.com\/block\/buzz-app\/releases\.$/);

  assert.match(unsupportedBuzzDetail("1.0.12-preview.4"), /a preview EL Hub has no updater for yet\. On a new preview they resume by themselves once its updater is published; an older preview needs the current stable Buzz\.$/);
  assert.doesNotMatch(unsupportedBuzzDetail("1.0.12-preview.4"), /hour/);
});

test("Team status flags people on an unsupported Buzz; reports without it read as before", () => {
  const catalog = [{ id: "enrichlayer.a", name: "A" }];
  const payload = buildStatusPayload({ "enrichlayer.a": "installed" }, ["enrichlayer.a"], 0, { "enrichlayer.a": { update: "current" } }, [], { version: "1.0.1", silent: "unsupported" });
  assert.deepEqual(payload.buzz, { version: "1.0.1", silent: "unsupported" });
  const plain = buildStatusPayload({ "enrichlayer.a": "installed" }, ["enrichlayer.a"], 0, { "enrichlayer.a": { update: "current" } });
  assert.equal("buzz" in plain, false);
  assert.notEqual(reportKey(payload), reportKey(plain), "a change of Buzz support re-publishes");
  assert.equal(reportKey(plain), reportKey({ ...plain, buzz: { version: "x", silent: "?" } }), "an invalid entry is ignored");
  assert.equal(buildStatusPayload({}, [], 0, {}, [], { version: "1.0.1; rm", silent: "unsupported" }).buzz, undefined);

  const pk = "a".repeat(64);
  const event = (content) => ({ kind: STATUS_KIND, pubkey: pk, id: "e", created_at: 100, tags: [["d", STATUS_D]], content: JSON.stringify(content) });
  const report = parseStatusEvent(event(payload));
  assert.deepEqual(report.buzz, { version: "1.0.1", silent: "unsupported" });
  const team = buildTeamRows({ roster: null, reports: new Map([[pk, report]]), catalog, profile: () => ({ name: "Pat" }), now: 100_000 });
  const [row] = team.rows;
  assert.equal(row.issues.unsupportedBuzz, "1.0.1");
  assert.equal(team.counts.unsupportedBuzz, 1);
  // Update works on such a Buzz, so the line no longer says it needs another Buzz.
  const detail = "Automatic updates off on this Buzz (1.0.1); they update with Update in EL Hub.";
  assert.deepEqual(personDetails(row, [{ id: "enrichlayer.a", name: "A", required: true }])[0], { text: detail });
  assert.doesNotMatch(detail, /cannot update|Needs the current stable/);
  assert.match(statusTitle(row.status, row.issues), /Automatic updates off on this Buzz \(1\.0\.1\)/);
  assert.equal(teamStatusLine(row), `All set & up to date · ${detail}`);
  assert.match(teamSummary(team.counts), /1 on an unsupported Buzz \(no silent updates\)/);
  assert.match(statusLine(statusCounts(team.rows)), /· 1 on an unsupported Buzz$/);

  const ok = parseStatusEvent(event(plain));
  assert.equal(ok.buzz, undefined);
  const okRow = buildTeamRows({ roster: null, reports: new Map([[pk, ok]]), catalog, now: 100_000 }).rows[0];
  assert.equal(teamStatusLine(okRow), "All set & up to date");
  assert.equal(okRow.issues.unsupportedBuzz, undefined);
});

test("Update on a Mac whose policy check fails: no Settings with nothing to offer, that failure's own reason in the row, header and toolbar", async () => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: MAC, configurable: true, writable: true });
  const saved = globalThis.localStorage;
  // An earlier session's updater run left Linear held for review (a saved verdict for what it still announces).
  globalThis.localStorage = mapStorage(announced(new Map([[`${VERSION_KEY_PREFIX}enrichlayer.linear`, JSON.stringify({ v: 1, at: 1 })],
    [`${UPDATER_VERDICT_KEY_PREFIX}enrichlayer.linear`, JSON.stringify({ update: "available", policySha: null, version: 1 })]])));
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const opened = [];
  // The policy is signed by a test key, not EL Hub's signer: the run fails closed.
  const hostService = { ...fakeHost(policyFiles()), spawn: async () => { throw new Error("must not run"); } };
  const m = mount({ statuses, services: { host: hostService, navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const row = () => find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.linear")[0];
  try {
    find(row(), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
    for (let i = 0; i < 400 && !/signature check/.test(text(row())); i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(opened, []);
    assert.ok(text(row()).includes(SILENT_PROBLEMS.signature.text), "its own sentence, not a generic policy failure");
    const header = text(find(view(), (n) => n.props?.["data-el-page-description"] === "")[0]);
    assert.ok(header.includes(SILENT_PROBLEMS.signature.text), "the header says the same");
    assert.doesNotMatch(header, /Choose Update to review/);
    assert.match(text(find(view(), (n) => n.props?.["data-el-last-checked"] === "")[0]), /^Last check failed (just now|\d+ \w+ ago): an update file failed its signature check$/);
  } finally {
    m.stop();
    globalThis.localStorage = saved;
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  }
});

test("lastCheckText: when EL Hub last checked, or when its last attempt failed and why", () => {
  const now = 10 * 3_600_000;
  assert.equal(lastCheckText(null, 0, now), "Not checked yet");
  assert.equal(lastCheckText(null, now - 60_000, now), `Checked ${ageText(now - 60_000, now)}`);
  const failed = { outcome: "failed", problem: "download", at: now - 120_000 };
  assert.equal(lastCheckText(failed, 0, now), `Last check failed ${ageText(now - 120_000, now)}: could not reach GitHub`);
  assert.equal(lastCheckText(failed, now - 60_000, now), `Checked ${ageText(now - 60_000, now)}`, "a later good check wins");
  assert.equal(lastCheckText({ outcome: "failed", at: now, unsupported: { version: "1.0.12-preview.5", stable: "1.0.11" } }, 0, now), `Checked ${ageText(now, now)}: automatic updates can't run on Buzz 1.0.12-preview.5`);
  assert.equal(lastCheckText({ outcome: "failed", at: now, unsupported: { version: "1.0.1", stable: "1.0.11" } }, 0, now), `Checked ${ageText(now, now)}: automatic updates can't run on Buzz 1.0.1`);
  assert.equal(lastCheckText({ outcome: "skipped", reason: "not macOS", at: now }, 0, now), "Automatic updates are macOS only");
  assert.equal(lastCheckText({ outcome: "skipped", reason: "another update run is in progress", at: now }, 0, now), "Not checked yet");
});

test("checkResultText: what Check for updates, Update and Update all found, for a minute after the run", () => {
  const now = 10 * 3_600_000;
  const names = { "enrichlayer.hub": "EL Hub", "enrichlayer.linear": "Linear", "enrichlayer.deck": "Deck", "enrichlayer.unfurl": "Unfurl" };
  const versions = { "enrichlayer.linear": "1.6.2", "enrichlayer.deck": "1.0.1" };
  const versionOf = (id) => versions[id];
  const ran = (result, { endedAt = now - 2_000, version = VERSION } = {}) => ({ at: now - 10_000, version, endedAt, result: checkRecordResult(result) });
  const say = (record, opts = {}) => checkResultText({ record, now, names, versionOf, ...opts });
  const current = "enrichlayer.hub installed, current\nenrichlayer.linear installed, current\n";

  // Nothing to do: the owner's case (every plugin "installed, current").
  assert.equal(say(ran({ outcome: "applied", output: current, policyInstalled: true, log: ["x"] })), "Everything is up to date · checked just now");
  assert.equal(say(ran({ outcome: "unchanged" })), "Everything is up to date · checked just now");
  assert.equal(say(ran({ outcome: "applied", output: current }), { outdated: ["enrichlayer.linear"] }),
    "Nothing new to install: the team's plugin list does not have the newer version yet · checked just now", "a row still behind: not 'up to date'");

  // Applied: names and versions from the run's report.
  assert.equal(say(ran({ outcome: "applied", output: "Updated Linear (enrichlayer.linear) at abc123\n" })), "Updated Linear to 1.6.2");
  assert.equal(say(ran({ outcome: "applied", output: "Updated Unfurl (enrichlayer.unfurl) at abc123\n" })), "Updated Unfurl", "no version known: the name only");
  assert.equal(say(ran({ outcome: "applied", output: "Updated Linear (enrichlayer.linear) at a1\nInstalled Deck (enrichlayer.deck) at b2\nUpdated Unfurl (enrichlayer.unfurl) at c3\n" })),
    "Updated 3 plugins: Linear, Deck, Unfurl");

  // EL Hub itself: the EL Hub that ran it (Buzz is about to reload it), and the one Buzz loaded in its place.
  const hubOutput = { outcome: "applied", output: "Updated EL Hub (enrichlayer.hub) at abc123\n" };
  assert.equal(say(ran(hubOutput)), "EL Hub updated; it reloads by itself");
  versions["enrichlayer.hub"] = "99.0.0";
  assert.equal(say(ran(hubOutput)), "EL Hub updated to 99.0.0; it reloads by itself", "a newer EL Hub seen in a report");
  versions["enrichlayer.hub"] = VERSION;
  assert.equal(say(ran(hubOutput)), "EL Hub updated; it reloads by itself", "never 'to' the version already running");
  assert.equal(say(ran({ outcome: "applied", output: `${hubOutput.output}Updated Linear (enrichlayer.linear) at abc123\n` })),
    "EL Hub updated; it reloads by itself; also updated Linear to 1.6.2");
  const started = { at: now - 10_000, version: "0.0.1" }; // recorded by the replaced EL Hub before its run ended
  assert.equal(say(started), `EL Hub updated to ${VERSION}`);
  assert.equal(say(ran(hubOutput, { version: "0.0.1" })), `EL Hub updated to ${VERSION}`);
  assert.equal(say(ran({ outcome: "applied", output: current }, { version: "0.0.1" })), `EL Hub updated to ${VERSION}`, "Buzz replaced it during the run");
  assert.equal(say({ at: now - 10_000, version: VERSION }), null, "this EL Hub's own run, still going (or never ended): no result");
  assert.equal(say({ ...started, at: now - SILENT_RUN_LIMIT_MS }), null, "a run that started too long ago");

  // Waiting for Buzz's review, could not install, failed, unsupported: the existing texts.
  assert.match(say(ran({ outcome: "applied", output: "enrichlayer.linear installed, update available\n", policyInstalled: true })), /^Linear asks for different access.* Choose Update: Buzz opens its review/);
  assert.match(say(ran({ outcome: "applied", output: "Could not apply managed plugin enrichlayer.deck: fetch failed\n" })), /^EL Hub's updater could not install Deck/);
  assert.equal(say(ran({ outcome: "failed", problem: "download", reason: "policy: HTTP 503" })), "Last check failed just now: could not reach GitHub");
  assert.equal(say(ran({ outcome: "failed", reason: "no buzzodz", unsupported: { version: "1.0.1", stable: "1.0.11" } })), "Checked just now: automatic updates can't run on Buzz 1.0.1");
  assert.equal(say(ran({ outcome: "skipped", reason: "not macOS" })), "Automatic updates are macOS only");
  assert.equal(say(ran({ outcome: "skipped", reason: "another update run is in progress" })), "EL Hub is already updating team plugins; nothing to do.");

  // A minute after the run ended the toolbar says "Checked <age>" again (lastCheckText).
  assert.equal(say(ran({ outcome: "unchanged" }, { endedAt: now - CHECK_RESULT_MS })), null);
  assert.notEqual(say(ran({ outcome: "unchanged" }, { endedAt: now - CHECK_RESULT_MS + 1 })), null);
  assert.equal(say(null), null);
  assert.deepEqual(Object.keys(checkRecordResult({ outcome: "applied", output: "x", log: ["y"], at: 1, policySha: "z" })), ["outcome", "output"], "only what the text needs is stored");
});

test("a failed silent run names its problem, so each failure gets its own sentence", async () => {
  const v = "1.0.11";
  const asset = `buzzodz-${v}-aarch64-apple-darwin`;
  const sums = `${sha("bin")}  ${asset}\n`;
  const good = policyFiles({ [`${RELEASES}buzzodz-v${v}/SHA256SUMS`]: sums, [`${RELEASES}buzzodz-v${v}/SHA256SUMS.sig`]: sign(sums, SUMS_MARKER) });
  const run = async (files, opts = {}, patch = (h) => h) => {
    const host = patch(fakeHost(files, { version: v, ...opts }));
    return runSilentUpdate({ host, runtime: host.runtime, nav: MAC, signer });
  };
  const offline = await run(good, {}, (h) => ({ ...h, request: async () => { throw new Error("network down"); } }));
  assert.deepEqual([offline.outcome, offline.problem], ["failed", "download"]);
  assert.equal((await run(good, {}, (h) => { const req = h.request; return { ...h, request: async (r) => (/SHA256SUMS$/.test(r.url) ? { status: 503, headers: {}, body: "" } : req(r)) }; })).problem, "download");
  const badSums = { ...good, [`${RELEASES}buzzodz-v${v}/SHA256SUMS.sig`]: sign("other", SUMS_MARKER) };
  assert.equal((await run(badSums)).problem, "signature");
  const noEntry = `${sha("bin")}  something-else\n`;
  assert.equal((await run({ ...good, [`${RELEASES}buzzodz-v${v}/SHA256SUMS`]: noEntry, [`${RELEASES}buzzodz-v${v}/SHA256SUMS.sig`]: sign(noEntry, SUMS_MARKER) })).problem, "signature");
  assert.equal((await run(good, { exit: 70 })).problem, "updater");
  assert.equal((await run(good, { exit: 65 })).problem, "signature");
  assert.equal((await run(good, { exit: 69 })).problem, "download");
  // A version with build metadata has no updater: the unsupported notice, not a generic failure.
  const build = await run(policyFiles(), { version: "1.0.11+abc" });
  assert.deepEqual(build.unsupported, { version: "1.0.11+abc", stable: null, newest: null });
  assert.equal(silentProblem(build), null);
  // An unreadable version: the person is told what to do.
  const unreadable = await run(good, {}, (h) => ({ ...h, runtime: {} }));
  assert.equal(unreadable.problem, "version");
  assert.equal(silentProblem(unreadable), SILENT_PROBLEMS.version);
  // Failures that never heal by themselves (bad arguments, an unwritable policy folder, an unknown machine) are
  // not "nothing to do": Update opens Buzz's review, and the person is asked to send Diagnostics.
  for (const exit of [64, 71]) assert.equal((await run(good, { exit })).problem, "stuck", `exit ${exit}`);
  const unknownMachine = await run(good, {}, (h) => ({ ...h, runCommand: async () => "sparc64" }));
  assert.equal(unknownMachine.problem, "stuck");
  const stuck = updateOffer({ silent: { outcome: "failed", reason: "exit 71", problem: "stuck" }, ids: ["enrichlayer.linear"], names: ["Linear"] });
  assert.equal(stuck.approve, true);
  assert.equal(stuck.text, "EL Hub's updater cannot run on this Mac (please send Diagnostics to the EL Hub maintainers). Choose Update: Buzz opens its review, and you approve Linear once.");
  assert.doesNotMatch(stuck.text, /nothing to do/);
  const note = updateNotifications({ result: { outcome: "failed", reason: "exit 71", problem: "stuck" }, names: { "enrichlayer.linear": "Linear" }, outdated: ["enrichlayer.linear"], now: 1 });
  assert.deepEqual(note.notes.map((n) => [n.kind, n.body]), [["not-updated", `Linear not updated: ${SILENT_PROBLEMS.stuck.text}`]]);
});
