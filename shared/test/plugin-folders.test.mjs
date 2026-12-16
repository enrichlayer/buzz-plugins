// Silent updates keep working whatever a plugin is written in. Buzz installs a plugin from a Git commit by reading,
// in each folder with a manifest.json, only manifest.json, plugin.js, plugin.artifact.json, plugin.signature.json,
// README.md, icon.png and icon.jpg (block/buzz-app crates/plugin-manager/src/imports.rs, v1.0.12-preview.5): src/,
// tsconfig.json and tests beside them change nothing Buzz sees. These tests pin what Buzz sees per folder, keep every
// other folder free of a manifest.json (Buzz would list it as a plugin), and keep build output and node_modules out.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PLUGINS } from "../../scripts/sync-buzz-components.mjs";
import { adopted } from "../../scripts/standard.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
/** The files Buzz's Git import reads from a plugin folder. */
export const BUZZ_READS = ["manifest.json", "plugin.js", "plugin.artifact.json", "plugin.signature.json", "README.md", "icon.png", "icon.jpg"];
/**
 * What Buzz reads from each plugin folder: the same before and after the move to TypeScript (only plugin.js's text
 * changes), and a README.md once the plugin has adopted the standard (shared/plugin-readme.test.mjs).
 */
const SHIPPED = Object.fromEntries(PLUGINS.map((folder) => [folder, folder === "unfurl" || adopted(`${root}${folder}`) ? ["README.md", "manifest.json", "plugin.js"] : ["manifest.json", "plugin.js"]]));

test("each plugin folder ships to Buzz exactly the files it did before TypeScript (manifest.json, plugin.js, unfurl's README.md), and README.md once it has adopted the standard", () => {
  for (const folder of PLUGINS) {
    const read = tracked.filter((path) => path.startsWith(`${folder}/`) && BUZZ_READS.includes(path.slice(folder.length + 1))).map((path) => path.slice(folder.length + 1)).sort();
    assert.deepEqual(read, SHIPPED[folder], `${folder}/: Buzz would read ${read.join(", ")}`);
  }
});

test("no folder but a released plugin's, or a retired one's last version, holds a manifest.json (template/ has manifest.template.json)", async () => {
  const { RETIRED } = await import("../../hub/plugin.js");
  const emptied = RETIRED.flatMap((r) => (r.path ? [r.path] : []));
  const manifests = tracked.filter((path) => path.split("/").at(-1) === "manifest.json").sort();
  assert.deepEqual(manifests, [...PLUGINS, ...emptied].map((folder) => `${folder}/manifest.json`).sort());
  // A retired plugin's last version is its manifest and a plugin.js that registers nothing and asks for no access.
  for (const folder of emptied) {
    assert.deepEqual(tracked.filter((path) => path.startsWith(`${folder}/`)).sort(), [`${folder}/manifest.json`, `${folder}/plugin.js`]);
    const plugin = await import(`../../${folder}/plugin.js`);
    assert.deepEqual(plugin.inject, []);
    assert.equal(plugin.apply(), undefined);
    assert.equal(execFileSync("git", ["show", `HEAD:${folder}/manifest.json`], { cwd: root, encoding: "utf8" }).includes('"host"'), false, `${folder} asks for no host access`);
  }
});

test("no node_modules, dist or other build output is committed, and .gitignore keeps node_modules out at any depth", () => {
  assert.deepEqual(tracked.filter((path) => /(^|\/)(node_modules|dist|build|\.vite)\//.test(path)), []);
  const ignored = execFileSync("git", ["check-ignore", "--no-index", "enrich/node_modules/x", "node_modules/x"], { cwd: root, encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(ignored, ["enrich/node_modules/x", "node_modules/x"]);
});
