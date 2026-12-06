// The new-plugin starter (template/) builds, typechecks and passes its own test, so it never rots unused.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { manifestProblems } from "../manifest-limits.mjs";
import { bannerFor, buildPlugin } from "../build-plugins.mjs";
import { newPluginProblems, writePlugin } from "../new-plugin.mjs";
import { checkPlugin, readBuzzVersions, readPlugin } from "../buzz-standards.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("new-plugin: a plugin made from template/ builds into one plugin.js that passes its own test", async () => {
  // Inside the repository, so the plugin's tsconfig.json finds ../tsconfig.base.json and node_modules.
  const dir = mkdtempSync(join(root, ".new-plugin-test-"));
  try {
    writePlugin(dir, "enrichlayer.starter", "Starter");
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    assert.deepEqual(manifestProblems(manifest, "manifest.json"), []);
    assert.deepEqual([manifest.id, manifest.name, manifest.updates.defaultEnabled, manifest.host], ["enrichlayer.starter", "Starter", false, undefined]);
    const code = await buildPlugin(dir, bannerFor(dir, { plugins: {} }), { write: true });
    assert.ok(code.startsWith("// BEGIN version"), "the version block comes first");
    assert.doesNotMatch(code, /^import /m, "no runtime imports");
    execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", join(dir, "tsconfig.json")], { stdio: "pipe" });
    execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", join(dir, "test/tsconfig.json")], { stdio: "pipe" });
    execFileSync(process.execPath, ["--test", join(dir, "test/plugin.test.ts")], { stdio: "pipe" });
    // A new plugin has no baseline: it follows every one of Block's standards from its first commit.
    const { violations, problems } = checkPlugin(readPlugin(basename(dir), root), { buzzVersions: readBuzzVersions() });
    assert.deepEqual([violations, problems], [[], []], "npm run standards");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("new-plugin: refuses a taken folder, a bad id and a name that would break the template", () => {
  assert.match(newPluginProblems("enrich", "enrichlayer.x", "X").join(), /already exists/);
  assert.match(newPluginProblems("notes", "Not An Id", "Notes").join(), /id:/);
  assert.match(newPluginProblems("notes", "enrichlayer.notes", 'Say "hi"').join(), /name:/);
  assert.deepEqual(newPluginProblems("notes-x", "enrichlayer.notes", "Notes"), []);
});

test("template/ holds no manifest.json, so Buzz never offers it as a plugin of this repository", () => {
  assert.throws(() => readFileSync(join(root, "template/manifest.json")), /ENOENT/);
});
