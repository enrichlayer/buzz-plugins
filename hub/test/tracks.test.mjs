// EL Hub release roles: Stable (main, always default for everyone) and Bleeding edge (development).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";

import {
  BLEEDING_BRANCH, BLEEDING_POLICY_TAG, BUZZ_VERSIONS_ASSET, CATALOG, DEFAULT_TRACK, POLICY_MARKER, POLICY_TAG,
  RELEASES, STABLE_BRANCH, SUMS_MARKER, TRACK_KEY, branchOf, classifyInstallSource, fetchTeamPolicy, policyTagOf,
  readUpdateTrack, runSilentUpdate, trackLabel, writeUpdateTrack,
} from "../plugin.js";
import { pinPolicy, policyProblems } from "../../scripts/managed-policy.mjs";
import { find, mapStorage, mount, statefulReact, text } from "./test-helpers.mjs";

const SCRIPT = readFileSync(new URL("../updater.sh", import.meta.url), "utf8").replace(/\n$/, "");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const key = generateSecretKey();
const signer = getPublicKey(key);
const sign = (body, marker) =>
  JSON.stringify(finalizeEvent({ kind: 1064, created_at: 1_700_000_000, content: "", tags: [["x", sha(body)], ["t", marker]] }, key));

test("Stable is always the default role for everyone", () => {
  assert.equal(DEFAULT_TRACK, "stable");
  assert.equal(readUpdateTrack(undefined), "stable");
  const storage = mapStorage(new Map());
  assert.equal(readUpdateTrack(storage), "stable");
  for (const junk of ["", "tester", "beta", "main", "development", "STABLE"]) {
    storage.setItem(TRACK_KEY, junk);
    assert.equal(readUpdateTrack(storage), "stable", `junk ${JSON.stringify(junk)} falls back to stable`);
  }
  writeUpdateTrack("bleeding-edge", storage);
  assert.equal(storage.getItem(TRACK_KEY), "bleeding-edge");
  assert.equal(readUpdateTrack(storage), "bleeding-edge");
  writeUpdateTrack("stable", storage);
  assert.equal(storage.getItem(TRACK_KEY), null);
  assert.equal(readUpdateTrack(storage), "stable");

  assert.equal(branchOf("stable"), STABLE_BRANCH);
  assert.equal(branchOf("bleeding-edge"), BLEEDING_BRANCH);
  assert.equal(policyTagOf("stable"), POLICY_TAG);
  assert.equal(policyTagOf("bleeding-edge"), BLEEDING_POLICY_TAG);
  assert.equal(trackLabel("stable"), "Stable");
  assert.equal(trackLabel("bleeding-edge"), "Bleeding edge");
});

test("Bleeding edge silent and manual policy checks read managed-policy-bleeding while keeping buzz-versions on managed-policy", async () => {
  const version = "1.0.18-preview.9";
  const fallback = "1.0.17";
  const asset = `buzzodz-${fallback}-aarch64-apple-darwin`;
  const binary = "#!/bin/sh\necho 'Status: current'\n";
  const sums = `${sha(binary)}  ${asset}\n`;
  const stablePolicy = JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [] }, null, 2) + "\n";
  const bleedingPolicy = JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [{ id: "enrichlayer.hub", repository: "https://github.com/enrichlayer/buzz-plugins.git", reference: "development", path: "hub", commit: "a".repeat(40), update: "automatic" }] }, null, 2) + "\n";

  const files = {
    [`${RELEASES}${POLICY_TAG}/${BUZZ_VERSIONS_ASSET}`]: JSON.stringify({ supported: [fallback] }),
    [`${RELEASES}buzzodz-v${fallback}/SHA256SUMS`]: sums,
    [`${RELEASES}buzzodz-v${fallback}/SHA256SUMS.sig`]: sign(sums, SUMS_MARKER),
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json`]: stablePolicy,
    [`${RELEASES}${POLICY_TAG}/managed-plugins.json.sig`]: sign(stablePolicy, POLICY_MARKER),
    [`${RELEASES}${BLEEDING_POLICY_TAG}/managed-plugins.json`]: bleedingPolicy,
    [`${RELEASES}${BLEEDING_POLICY_TAG}/managed-plugins.json.sig`]: sign(bleedingPolicy, POLICY_MARKER),
  };
  const spawned = [];
  const host = {
    request: async ({ url }) => (url in files ? { status: 200, headers: {}, body: files[url] } : { status: 404, headers: {}, body: "" }),
    runCommand: async () => "arm64\n",
    spawn: async (id, opts) => {
      spawned.push({ id, args: opts.args });
      opts.onStdout("Status: current\n");
      return { exited: Promise.resolve(0) };
    },
  };
  const runtime = { __TAURI_INTERNALS__: { invoke: async () => version } };
  const nav = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
  const cache = {};

  const r1 = await runSilentUpdate({ host, runtime, nav, signer, policyTag: BLEEDING_POLICY_TAG, cache });
  assert.equal(r1.outcome, "applied");
  assert.equal(r1.policySha, sha(bleedingPolicy));
  assert.equal(spawned[0].args[5], BLEEDING_POLICY_TAG);

  // Switching back to Stable verifies Stable's signature rather than reusing Bleeding edge's cache entry.
  const r2 = await runSilentUpdate({ host, runtime, nav, signer, policyTag: POLICY_TAG, cache });
  assert.equal(r2.outcome, "applied");
  assert.equal(r2.policySha, sha(stablePolicy));
  assert.equal(spawned[1].args[5], POLICY_TAG);

  const manual = await fetchTeamPolicy({ host, signer, policyTag: BLEEDING_POLICY_TAG });
  assert.equal(manual.ok, true);
  assert.equal(manual.pins.get("enrichlayer.hub")?.reference, "development");
});

test("updater.sh downloads and installs from managed-policy-bleeding when passed as $6", () => {
  const root = mkdtempSync(join(tmpdir(), "el-hub-bleeding-"));
  const home = join(root, "home"), bin = join(root, "bin"), fixtures = join(root, "fixtures");
  const support = join(home, "Library/Application Support");
  for (const d of [bin, fixtures, join(support, "xyz.block.buzz.desktop")]) mkdirSync(d, { recursive: true });
  const policy = JSON.stringify({ version: 2, source: "Enrich Layer", plugins: [], track: "bleeding" }) + "\n";
  const sig = sign(policy, POLICY_MARKER);
  const binary = "#!/bin/sh\necho 'Status: current'\n";
  const asset = "buzzodz-1.0.17-aarch64-apple-darwin";
  writeFileSync(join(fixtures, `${BLEEDING_POLICY_TAG}_managed-plugins.json`), policy);
  writeFileSync(join(fixtures, `${BLEEDING_POLICY_TAG}_managed-plugins.json.sig`), sig);
  writeFileSync(join(fixtures, `buzzodz-v1.0.17_${asset}`), binary);
  writeFileSync(join(bin, "curl"), `#!/bin/sh
while [ $# -gt 1 ]; do case $1 in -o) out=$2; shift;; esac; shift; done
name=$(printf %s "$1" | sed 's#^https://github.com/enrichlayer/buzz-plugins/releases/download/##' | tr / _)
[ -f "${fixtures}/$name" ] || exit 22
cp "${fixtures}/$name" "$out"
`);
  chmodSync(join(bin, "curl"), 0o755);
  const r = spawnSync("sh", ["-c", SCRIPT, "el-hub-updater", sha(policy), sha(sig), asset, sha(binary), "buzzodz-v1.0.17", BLEEDING_POLICY_TAG], {
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` }, encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(support, "xyz.block.buzz.desktop/managed-plugins.json"), "utf8"), policy);
});

test("classifyInstallSource and managed-policy.mjs support main for Stable and development for Bleeding edge", () => {
  const repo = "https://github.com/enrichlayer/buzz-plugins.git";
  assert.equal(classifyInstallSource({ repository: repo, reference: "development", path: "hub" }, repo, "stable"), "pinned");
  assert.equal(classifyInstallSource({ repository: repo, reference: "development", path: "hub" }, repo, "bleeding-edge"), "main");
  assert.equal(classifyInstallSource({ repository: repo, reference: "refs/heads/development", path: "hub" }, repo, "bleeding-edge"), "main");
  assert.equal(classifyInstallSource({ repository: repo, reference: "v1.0.0", path: "hub" }, repo, "bleeding-edge"), "pinned");

  const template = JSON.parse(readFileSync(new URL("../../team/managed-plugins.json", import.meta.url), "utf8"));
  const devPolicy = JSON.parse(pinPolicy(template, () => "b".repeat(40), { reference: "development" }));
  assert.deepEqual(policyProblems(devPolicy, { reference: "development" }), []);
  assert.ok(policyProblems(devPolicy, { reference: "main" }).length > 0);
});

test("ReleaseRole section on the EL Hub page defaults to Stable and switching to Bleeding edge applies to all plugins", async () => {
  const prevStorage = globalThis.localStorage;
  const storage = mapStorage();
  globalThis.localStorage = storage;
  let m, sr;
  try {
    const installedSources = [];
    sr = statefulReact();
    const Button = (props) => sr.react.createElement("button", { "data-test-role-btn": text(props.children), "data-variant": props.variant, onClick: props.onClick }, props.children);
    const statuses = Object.fromEntries(CATALOG.map((c) => [c.id, "installed"]));
    statuses["enrichlayer.linear"] = "absent";
    m = mount({
      statuses,
      react: sr.react,
      services: {
        ui: { Button },
        pluginInstaller: {
          getInstallationStatus: (id) => statuses[id] ?? "absent",
          subscribeInstallationStatus: () => () => {},
          requestInstall: async (source) => { installedSources.push(source); return "cancelled"; },
        },
      },
    });
    const main = m.pages.find((p) => p.id === "main");
    let tree = sr.render(sr.react.createElement(main.component, {}));
    const roleSection1 = find(tree, (n) => n.props?.["data-el-section"] === "release-role")[0];
    assert.ok(roleSection1, "rendered as a dedicated section on the EL Hub page");
    assert.match(text(roleSection1), /Applies to all team plugins/);
    assert.match(text(roleSection1), /Default · main/);
    const toolbar = find(tree, (n) => n.props?.["data-el-toolbar"] === "plugins")[0];
    assert.equal(find(toolbar, (n) => n.props?.["data-test-role-btn"]).length, 0, "not in the toolbar");

    const stableBtn1 = find(roleSection1, (n) => n.props?.["data-test-role-btn"] === "Stable")[0];
    const bleedingBtn1 = find(roleSection1, (n) => n.props?.["data-test-role-btn"] === "Bleeding edge")[0];
    assert.equal(stableBtn1.props["data-variant"], "prominent");
    assert.equal(bleedingBtn1.props["data-variant"], "subtle");

    // Switch to Bleeding edge
    bleedingBtn1.props.onClick();
    assert.equal(storage.getItem(TRACK_KEY), "bleeding-edge");

    tree = sr.render(sr.react.createElement(main.component, {}));
    const roleSection2 = find(tree, (n) => n.props?.["data-el-section"] === "release-role")[0];
    assert.match(text(roleSection2), /Bleeding edge/);
    assert.equal(find(roleSection2, (n) => n.props?.["data-test-role-btn"] === "Bleeding edge")[0].props["data-variant"], "prominent");

    // Click Install on Linear -> requests reference: "development"
    const linearRow = find(tree, (n) => n.props?.["data-plugin"] === "enrichlayer.linear")[0];
    const installBtn = find(linearRow, (n) => n.props?.["data-el-action"] === "install")[0];
    await installBtn.props.onClick();
    assert.equal(installedSources.at(-1)?.reference, "development");

    // Switch back to Stable
    find(roleSection2, (n) => n.props?.["data-test-role-btn"] === "Stable")[0].props.onClick();
    assert.equal(storage.getItem(TRACK_KEY), null);
    tree = sr.render(sr.react.createElement(main.component, {}));
    const roleSection3 = find(tree, (n) => n.props?.["data-el-section"] === "release-role")[0];
    assert.equal(find(roleSection3, (n) => n.props?.["data-test-role-btn"] === "Stable")[0].props["data-variant"], "prominent");
  } finally {
    sr?.stop();
    m?.stop();
    globalThis.localStorage = prevStorage;
  }
});
