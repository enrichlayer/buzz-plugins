// What EL Hub says when a team plugin stays behind: an unsupported Buzz (no buzzodz release), an update Buzz
// holds for review (Settings → Plugins → <plugin> → Review update), or a policy it could not refresh; Settings
// opens only when Buzz has something to offer there. Team status flags people on an unsupported Buzz.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import {
  BUZZ_VERSIONS_ASSET, CATALOG, POLICY_MARKER, POLICY_TAG, RELEASES, STATUS_D, STATUS_KIND, SUMS_MARKER, VERSION_KEY_PREFIX,
  buildStatusPayload, buildTeamRows, isStableVersion, parseBuzzVersions, parseStatusEvent, personDetails, reportKey, reviewPath,
  runSilentUpdate, silentBuzz, statusCounts, statusLine, statusTitle, teamStatusLine, teamSummary, unsupportedBuzzText, updateOffer, newBuzzPreview, unsupportedBuzzDetail,
} from "./plugin.js";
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
  assert.deepEqual(parseBuzzVersions(VERSIONS), { supported: ["1.0.12-preview.3", "1.0.11"], stable: "1.0.11" });
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: ["1.0.11", "<b>"], stable: "1.0.12-preview.3" })), { supported: ["1.0.11"], stable: null }, "a preview is never shown as the stable one");
  assert.deepEqual(parseBuzzVersions(JSON.stringify({ supported: ["1.0.11"], stable: "1.0.13" })).stable, null, "stable must be supported");
  assert.equal(parseBuzzVersions("nope"), null);
});

test("an unsupported Buzz (no buzzodz release, e.g. a build from source at 1.0.1) is reported with the supported stable version", async () => {
  const log = [];
  const host = fakeHost(policyFiles({ [`${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`]: VERSIONS }));
  const r = await runSilentUpdate({ host, runtime: host.runtime, nav: MAC, signer, log: (l) => log.push(l) });
  assert.equal(r.outcome, "failed");
  assert.match(r.reason, /no buzzodz for Buzz 1\.0\.1 \(HTTP 404/);
  assert.deepEqual(r.unsupported, { version: "1.0.1", stable: "1.0.11" });
  assert.deepEqual(host.spawned, []);
  assert.match(log.join("\n"), /supported Buzz versions: 1\.0\.12-preview\.3, 1\.0\.11/);
  // Without the versions file the stable version is unknown, not guessed.
  const bare = fakeHost(policyFiles());
  assert.deepEqual((await runSilentUpdate({ host: bare, runtime: bare.runtime, nav: MAC, signer })).unsupported, { version: "1.0.1", stable: null });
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

test("updateOffer: Settings only when Buzz has an update there, the exact path, and why not otherwise", () => {
  assert.equal(reviewPath("EL Hub"), "Settings → Plugins → EL Hub → Review update");
  const held = updateOffer({ silent: { outcome: "applied", policyInstalled: true }, names: ["EL Hub"] });
  assert.equal(held.open, true);
  assert.equal(held.hint, "Needs your OK: Settings → Plugins → EL Hub → Review update.");
  assert.equal(held.opened, "Opened Settings → Plugins → EL Hub. Choose Review update and approve it once.");
  assert.equal(held.text, "Buzz needs your OK for this update. Open Settings → Plugins → EL Hub → Review update and approve it once.");
  assert.match(updateOffer({ silent: { outcome: "applied", policyInstalled: true }, names: ["Linear", "Reviews"] }).opened, /Choose Review update on each/);
  assert.equal(updateOffer({ silent: null, names: ["Linear"], candidate: true }).open, true, "Buzz lists a candidate itself");

  const unsupported = updateOffer({ silent: { outcome: "failed", unsupported: { version: "1.0.1", stable: "1.0.11" } }, names: ["Linear"] });
  assert.equal(unsupported.open, false);
  assert.equal(unsupported.text, unsupportedBuzzText("1.0.1", "1.0.11"));
  assert.match(unsupported.text, /^Silent updates need a supported Buzz version\. This Mac runs Buzz 1\.0\.1, .*Install the current stable Buzz \(1\.0\.11\) from github\.com\/block\/buzz-app\/releases\/latest/);
  assert.doesNotMatch(unsupported.text, /preview/);
  assert.match(unsupported.hint, /this Mac runs 1\.0\.1\)\. Install the current stable Buzz \(1\.0\.11\)\./);

  const cases = [
    [{ outcome: "failed", reason: "policy: bad signature" }, /could not refresh the team plugin policy \(policy: bad signature\), so Buzz's Settings has no update to offer yet/],
    [{ outcome: "applied", policyInstalled: false }, /Another organization's plugin policy/],
    [{ outcome: "skipped", reason: "not macOS" }, /macOS only/],
    [{ outcome: "skipped", reason: "another update run is in progress" }, /in a minute/],
    [null, /could not refresh/],
  ];
  for (const [silent, re] of cases) {
    const o = updateOffer({ silent, names: ["Linear"] });
    assert.equal(o.open, false, JSON.stringify(silent));
    assert.match(o.text, re);
    assert.doesNotMatch(o.text, /Choose Update there/);
  }
});

test("a new preview without a buzzodz yet is told to wait; an old one to install the stable Buzz", () => {
  assert.equal(newBuzzPreview("1.0.12-preview.4", "1.0.11"), true);
  assert.equal(newBuzzPreview("1.1.0-preview.1", "1.0.11"), true);
  assert.equal(newBuzzPreview("1.0.12-preview.4", null), true, "stable unknown: a preview is most likely new");
  assert.equal(newBuzzPreview("1.0.12-preview.4", "1.0.12"), false, "older than its own release");
  assert.equal(newBuzzPreview("1.0.7-preview.12", "1.0.11"), false);
  assert.equal(newBuzzPreview("1.0.13", "1.0.11"), false, "stable versions are never waited for here");
  assert.equal(newBuzzPreview(undefined, "1.0.11"), false);

  const wait = updateOffer({ silent: { outcome: "failed", unsupported: { version: "1.0.12-preview.4", stable: "1.0.11" } }, names: ["Linear"] });
  assert.equal(wait.open, false);
  assert.match(wait.text, /^Silent updates are waiting for Buzz 1\.0\.12-preview\.4, a new preview release\. .*within the hour; silent updates then resume on their own, with nothing to install\.$/);
  assert.doesNotMatch(wait.text, /Install/);
  assert.equal(wait.hint, "Not updated yet: EL Hub's updater for Buzz 1.0.12-preview.4 (a new preview) usually arrives within the hour, then updates resume on their own.");

  const old = updateOffer({ silent: { outcome: "failed", unsupported: { version: "1.0.7-preview.12", stable: "1.0.11" } }, names: ["Linear"] });
  assert.match(old.text, /This Mac runs Buzz 1\.0\.7-preview\.12, which EL Hub cannot update team plugins on \(an old or unknown version, or a build from source\)\. Install the current stable Buzz \(1\.0\.11\)/);
  assert.equal(old.hint, "Not updated: silent updates need a supported Buzz (this Mac runs 1.0.7-preview.12). Install the current stable Buzz (1.0.11).");

  assert.match(unsupportedBuzzDetail("1.0.12-preview.4"), /a preview EL Hub has no updater for\. A new preview is usually covered within the hour; an older one needs the current stable Buzz\.$/);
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
  const detail = "Silent updates off: on Buzz 1.0.1, which EL Hub cannot update on. Needs the current stable Buzz.";
  assert.deepEqual(personDetails(row, [{ id: "enrichlayer.a", name: "A", required: true }])[0], { text: detail });
  assert.match(statusTitle(row.status, row.issues), /Silent updates off: on Buzz 1\.0\.1/);
  assert.equal(teamStatusLine(row), `All set & up to date · ${detail}`);
  assert.match(teamSummary(team.counts), /1 on an unsupported Buzz \(no silent updates\)/);
  assert.match(statusLine(statusCounts(team.rows)), /· 1 on an unsupported Buzz$/);

  const ok = parseStatusEvent(event(plain));
  assert.equal(ok.buzz, undefined);
  const okRow = buildTeamRows({ roster: null, reports: new Map([[pk, ok]]), catalog, now: 100_000 }).rows[0];
  assert.equal(teamStatusLine(okRow), "All set & up to date");
  assert.equal(okRow.issues.unsupportedBuzz, undefined);
});

test("Update on a Mac whose policy check fails: no Settings with nothing to offer, the reason instead", async () => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: MAC, configurable: true, writable: true });
  const saved = globalThis.localStorage;
  globalThis.localStorage = mapStorage(announced(new Map([[`${VERSION_KEY_PREFIX}enrichlayer.linear`, JSON.stringify({ v: 1, at: 1 })]])));
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const opened = [];
  // The policy is signed by a test key, not EL Hub's signer: the run fails closed.
  const hostService = { ...fakeHost(policyFiles()), spawn: async () => { throw new Error("must not run"); } };
  const m = mount({ statuses, services: { host: hostService, navigation: { open: async (t) => { opened.push(t); return { status: "opened" }; } } } });
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const row = () => find(view(), (n) => n.props?.["data-plugin"] === "enrichlayer.linear")[0];
  try {
    find(row(), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
    for (let i = 0; i < 400 && !/could not refresh/.test(text(row())); i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(opened, []);
    assert.match(text(row()), /EL Hub could not refresh the team plugin policy \(policy: signed by another key\), so Buzz's Settings has no update to offer yet/);
  } finally {
    m.stop();
    globalThis.localStorage = saved;
    if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  }
});
