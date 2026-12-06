// End to end through apply(): a Mac on a Buzz with no updater (a build from source reporting 1.0.1, or a
// preview not built yet), for as long as it stays there. The published policy and its signature are real
// (fixtures/, from the managed-policy release), so EL Hub's own signer checks them as in Buzz.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  APPROVE_SETTLED_KEY, APPROVE_TRY_OTHER, BUZZ_VERSIONS_ASSET, CATALOG, POLICY_TAG, RELEASES, SILENT_SIGNER, VERSION_KEY_PREFIX, fetchTeamPolicy, silentBuzz,
} from "../plugin.js";
import { announced, fakeReact, find, mapStorage, mount, render, text } from "./test-helpers.mjs";

const POLICY = readFileSync(new URL("./fixtures/managed-plugins.json", import.meta.url), "utf8");
const POLICY_SIG = readFileSync(new URL("./fixtures/managed-plugins.json.sig", import.meta.url), "utf8");
const PINS = new Map(JSON.parse(POLICY).plugins.map((p) => [p.id, p]));
const LATEST = JSON.parse(readFileSync(new URL("../../shared/versions.json", import.meta.url), "utf8")).plugins;
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
/** EL Hub's first silent run (it starts one shortly after it opens): here it finds no updater for this Buzz. */
const firstRun = (t) => find(t.view(), (n) => n.props?.["data-el-action"] === "check-updates")[0].props.onClick();
const settleUntil = async (cond) => { for (let i = 0; i < 400 && !cond(); i++) await new Promise((r) => setTimeout(r, 5)); };

function files(version) {
  const versions = JSON.stringify({ supported: ["1.0.11"], stable: "1.0.11" });
  return {
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]: POLICY,
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: POLICY_SIG,
    [`${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`]: versions,
    _version: version,
  };
}

/** Mounts EL Hub on a Mac running Buzz `version`, with `behind` plugins announcing version 1. */
function setup({ version = "1.0.1", behind = ["enrichlayer.linear"], outcomes = [] } = {}) {
  const saved = { nav: Object.getOwnPropertyDescriptor(globalThis, "navigator"), window: globalThis.window, storage: globalThis.localStorage };
  Object.defineProperty(globalThis, "navigator", { value: MAC, configurable: true, writable: true });
  const served = files(version);
  const host = {
    request: async ({ url }) => (url in served ? { status: 200, headers: {}, body: served[url] } : { status: 404, headers: {}, body: "Not Found" }),
    runCommand: async () => "arm64",
    spawn: async () => { throw new Error("no updater runs on this Buzz"); },
  };
  globalThis.window = { __TAURI_INTERNALS__: { invoke: async () => version } };
  const store = new Map(behind.map((id) => [`${VERSION_KEY_PREFIX}${id}`, JSON.stringify({ v: 1, at: 1 })]));
  globalThis.localStorage = mapStorage(announced(store));
  const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
  const revisions = Object.fromEntries(CATALOG.map((c) => [c.id, "0".repeat(63) + "1"]));
  const requests = [];
  const installer = {
    getInstallationStatus: (id) => statuses[id] ?? "absent",
    subscribeInstallationStatus: () => () => {},
    getInstallationSource: () => "git",
    getInstallationArtifactHash: (id) => ({ status: "available", sha256: revisions[id] }),
    async requestInstall(source) {
      requests.push(source);
      const outcome = outcomes.shift() ?? "updated";
      const id = CATALOG.find((c) => c.source?.path === source.path)?.id;
      if (outcome === "updated" && id) {
        // Buzz installs the reviewed version and reloads the plugin, which announces its version again.
        revisions[id] = "0".repeat(63) + "2";
        globalThis.localStorage.setItem(`${VERSION_KEY_PREFIX}${id}`, JSON.stringify({ v: 51, semver: LATEST[id].version, at: Date.now() }));
      }
      return outcome;
    },
  };
  const m = mount({ statuses, services: { host, pluginInstaller: installer } });
  const view = () => render(fakeReact.createElement(m.pages.find((p) => p.id === "main").component, {}));
  const row = (id) => find(view(), (n) => n.props?.["data-plugin"] === id)[0];
  const restore = () => {
    m.stop();
    globalThis.localStorage = saved.storage;
    globalThis.window = saved.window;
    if (saved.nav) Object.defineProperty(globalThis, "navigator", saved.nav); else delete globalThis.navigator;
  };
  return { m, view, row, requests, restore };
}

test("fixture: the published policy checks out with EL Hub's own signer", async () => {
  const host = { request: async ({ url }) => ({ status: 200, headers: {}, body: url.endsWith(".sig") ? POLICY_SIG : POLICY }) };
  const policy = await fetchTeamPolicy({ host, signer: SILENT_SIGNER });
  assert.equal(policy.ok, true);
  assert.equal(policy.pins.get("enrichlayer.linear").commit, PINS.get("enrichlayer.linear").commit);
});

test("Buzz 1.0.1 (no updater): Update opens Buzz's review at the published pin; an informational notice leads with what works", async () => {
  const t = setup();
  try {
    // Before EL Hub's first run says this Buzz has no updater, nothing claims Linear is behind.
    assert.match(text(t.row("enrichlayer.linear")), /Checking…/);
    assert.equal(find(t.row("enrichlayer.linear"), (n) => n.props?.["data-el-action"] === "update").length, 0);
    firstRun(t);
    await settleUntil(() => find(t.row("enrichlayer.linear"), (n) => n.props?.["data-el-action"] === "update").length > 0);
    find(t.row("enrichlayer.linear"), (n) => n.props?.["data-el-action"] === "update")[0].props.onClick();
    await settleUntil(() => t.requests.length > 0 && !/Updating/.test(text(t.row("enrichlayer.linear"))));
    const pin = PINS.get("enrichlayer.linear");
    assert.deepEqual(t.requests, [{ repository: pin.repository, reference: "main", path: "linear", commit: pin.commit }]);
    // Moved to the pin and announcing EL Hub's baked version: no longer behind, but versions never say "Up to date".
    await settleUntil(() => !/Update available/.test(text(t.row("enrichlayer.linear"))));
    assert.match(text(t.row("enrichlayer.linear")), /Not checked/);
    assert.doesNotMatch(text(t.row("enrichlayer.linear")), /Update available|Up to date/);
    assert.doesNotMatch(text(t.view()), /Install the current stable Buzz|reopen Buzz/, "never told to reinstall Buzz");

    const notice = find(t.view(), (n) => n.props?.["data-el-section"] === "silent-updates")[0];
    assert.equal(notice.props["data-el-notice"], "", "informational, not an alert");
    assert.equal(text(notice), "Automatic updates can't run on this Buzz version (1.0.1). Everything else works: choose Update on a plugin that is out of date and approve it in Buzz. To get them back (optional), install a supported Buzz such as 1.0.11 from github.com/block/buzz-app/releases/latest, or the latest preview from github.com/block/buzz-app/releases.");
    assert.equal(find(notice, (n) => n.type === "a").length, 0, "plain text: Buzz gives plugins no safe way to open a web address");
  } finally { t.restore(); }
});

test("Buzz 1.0.1: the row says why and what Update does before anything is pressed, and Update all opens one review per plugin", async () => {
  // EL Hub announces its own current version, so it is never behind here; its place last is in approve.test.mjs.
  const t = setup({ behind: ["enrichlayer.linear", "enrichlayer.review"] });
  try {
    // A first silent run (EL Hub starts one shortly after it opens) finds no updater for this Buzz.
    firstRun(t);
    await settleUntil(() => find(t.view(), (n) => n.props?.["data-el-section"] === "silent-updates").length > 0);
    assert.match(text(t.row("enrichlayer.linear")), /Automatic updates can't run on this Buzz version \(1\.0\.1\)\. Choose Update: Buzz opens its review, and you approve Linear once\./);
    const header = text(find(t.view(), (n) => n.props?.["data-el-page-description"] === "")[0]);
    assert.match(header, /Automatic updates can't run on this Buzz version \(1\.0\.1\)\. Choose Update/);

    find(t.view(), (n) => n.props?.["data-el-action"] === "update-all")[0].props.onClick();
    await settleUntil(() => t.requests.length === 2);
    assert.deepEqual(t.requests.map((r) => r.path), ["linear", "review"], "one review each");
    for (const r of t.requests) assert.equal(r.commit, [...PINS.values()].find((p) => p.path === r.path).commit);
  } finally { t.restore(); }
});

test("Buzz 1.0.1: Set me up's update step goes through Buzz's review and counts only once the plugin moved", async () => {
  const t = setup();
  try {
    firstRun(t);
    await settleUntil(() => find(t.view(), (n) => n.props?.["data-el-action"] === "set-me-up").length > 0);
    find(t.view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
    await settleUntil(() => /Done: 1 step finished/.test(text(t.view())));
    assert.match(text(t.view()), /Done: 1 step finished/);
    assert.equal(t.requests.length, 1);
  } finally { t.restore(); }
  const kept = setup({ outcomes: ["cancelled"] });
  try {
    firstRun(kept);
    await settleUntil(() => find(kept.view(), (n) => n.props?.["data-el-action"] === "set-me-up").length > 0);
    find(kept.view(), (n) => n.props?.["data-el-action"] === "set-me-up")[0].props.onClick();
    await settleUntil(() => kept.requests.length > 0 && !/Step 1 of 1/.test(text(kept.view())));
    assert.equal(kept.requests.length, 1);
    assert.doesNotMatch(text(kept.view()), /Done: 1 step finished/, "a cancelled review is not counted");
    // The row's cancel note (what the next press does) is in Set me up's own message too.
    const message = text(find(kept.view(), (n) => n.props?.["data-el-section"] === "set-me-up")[0]);
    assert.ok(message.includes(`was not finished. ${APPROVE_TRY_OTHER} Choose Set me up to continue.`), message);
  } finally { kept.restore(); }
});

test("Buzz 1.0.1: a review that left Linear as it was stays settled after the failed run; Set me up never says it installs by itself", async () => {
  const t = setup();
  try {
    firstRun(t);
    await settleUntil(() => find(t.view(), (n) => n.props?.["data-el-action"] === "set-me-up").length > 0);
    // Pressed while the step still showed: by then Buzz's review (another window) had left Linear as it was.
    const [go] = find(t.view(), (n) => n.props?.["data-el-action"] === "set-me-up");
    globalThis.localStorage.setItem(APPROVE_SETTLED_KEY, JSON.stringify({ "enrichlayer.linear": createHash("sha256").update(POLICY).digest("hex") }));
    assert.equal(find(t.row("enrichlayer.linear"), (n) => n.props?.["data-el-action"] === "update").length, 0, "no Update button for a settled review");
    assert.equal(find(t.view(), (n) => n.props?.["data-el-action"] === "set-me-up").length, 0);
    await go.props.onClick();
    const message = text(find(t.view(), (n) => n.props?.["data-el-section"] === "set-me-up")[0]);
    assert.doesNotMatch(message, /by themselves|by itself/);
    assert.match(message, /^Nothing to review now\. Buzz's review left Linear as it was/);
    assert.equal(t.requests.length, 0);
  } finally { t.restore(); }
});

test("Team status still shows who is on a Buzz without automatic updates", () => {
  assert.deepEqual(silentBuzz({ outcome: "failed", unsupported: { version: "1.0.1", stable: "1.0.11" } }), { version: "1.0.1", silent: "unsupported" });
});
