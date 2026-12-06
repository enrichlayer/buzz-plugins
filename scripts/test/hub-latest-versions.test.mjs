// EL Hub's LATEST_VERSIONS block, now that hub/plugin.js is built from hub/src (VERSIONING.md, "How EL Hub knows the
// latest versions"): only `npm run bump -- hub` rewrites it, in hub/src/latest-versions.json and in the built
// hub/plugin.js alike, so `npm run build` gives the same file; another plugin's bump leaves hub/ as it is.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { LATEST_BEGIN, LATEST_END, LATEST_FILE } from "../build-plugins.mjs";
import { PLUGINS } from "../sync-buzz-components.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Every file under dir (relative path → text), for comparing a folder before and after. */
const snapshot = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .map((path) => [path.slice(dir.length + 1), readFileSync(path, "utf8")]));

const latestBlockOf = (text) => text.slice(text.indexOf(LATEST_BEGIN), text.indexOf(LATEST_END) + LATEST_END.length);

test("bump: another plugin's bump leaves hub/ alone; EL Hub's own bump writes LATEST_VERSIONS into hub/src and the built hub/plugin.js", () => {
  // A throwaway copy of the tree, under node_modules/ (git-ignored, and where the build finds vite).
  const copy = mkdtempSync(join(root, "node_modules", ".hub-latest-versions-test-"));
  try {
    for (const entry of ["package.json", "scripts", "shared", ...PLUGINS]) cpSync(join(root, entry), join(copy, entry), { recursive: true });
    // No release to compare with: each bump raises the recorded version by one level.
    const env = { ...process.env, BUMP_BASE: "refs/hub-latest-versions-test/none" };
    const bump = (folder) => execFileSync(process.execPath, [join(copy, "scripts/bump.mjs"), folder, "patch"], { cwd: copy, env, encoding: "utf8" });
    const versions = () => JSON.parse(readFileSync(join(copy, "shared/versions.json"), "utf8")).plugins;
    const hub = join(copy, "hub");
    const before = snapshot(hub);
    const alerts = versions()["enrichlayer.alerts"].version;

    bump("alerts");
    const raised = versions()["enrichlayer.alerts"].version;
    assert.notEqual(raised, alerts);
    assert.deepEqual(snapshot(hub), before, "bumping alerts changes nothing under hub/");

    bump("hub");
    const block = latestBlockOf(readFileSync(join(hub, "plugin.js"), "utf8"));
    assert.ok(block.includes(`"enrichlayer.alerts":"${raised}"`), "the built hub/plugin.js carries alerts' new version");
    assert.equal(JSON.parse(readFileSync(join(hub, LATEST_FILE), "utf8"))["enrichlayer.alerts"], raised, `hub/${LATEST_FILE} carries it too`);
    assert.match(readFileSync(join(hub, "plugin.js"), "utf8"), new RegExp(`^// BEGIN version[^\\n]*\\nexport const VERSION = "${versions()["enrichlayer.hub"].version}";`));
    // Building hub/src again gives the very file the bump wrote.
    execFileSync(process.execPath, [join(copy, "scripts/build-plugins.mjs"), "--check", "hub"], { cwd: copy, encoding: "utf8" });
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});
