// Every plugin.js embeds the current shared/buzz-components.css between the generated markers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BEGIN, END, MIRRORED, PLUGINS, VERSION_BEGIN, VERSION_END, block, bumpPlan, bumpVersion, latestTable, plan, pluginHash, mirroredVersion, versionProblems, versionsAt, syncSource, verifyStyles, versionBlock, versionsText,
} from "../scripts/sync-buzz-components.mjs";

test("sync refuses local design changes and missing source revisions", () => {
  const pin = JSON.parse(readFileSync(new URL("components-source.json", import.meta.url), "utf8"));
  const css = readFileSync(new URL("buzz-components.css", import.meta.url), "utf8");
  assert.throws(() => verifyStyles(css + " ", pin), /pinned el-lander/);
  assert.throws(() => verifyStyles(css, { ...pin, revision: "main" }), /pinned el-lander/);
});

test("each plugin embeds the current shared component stylesheet (run npm run sync if this fails)", () => {
  const expected = block();
  for (const plugin of PLUGINS) {
    const source = readFileSync(new URL(`../${plugin}/plugin.js`, import.meta.url), "utf8");
    assert.equal(source.split(BEGIN).length - 1, 1, `${plugin}: one BEGIN marker`);
    assert.equal(source.split(END).length - 1, 1, `${plugin}: one END marker`);
    assert.equal(syncSource(source, expected).problem, "", `${plugin}/plugin.js is out of sync with shared/buzz-components.css`);
  }
});

test("the check reports a stale copy and a missing block", () => {
  const stale = `x\n${block("a{}")}\ny`;
  assert.equal(syncSource(stale, block("b{}")).problem, "stale shared styles");
  assert.equal(syncSource(stale, block("b{}")).next, `x\n${block("b{}")}\ny`);
  assert.equal(syncSource("const OTHER = 1;", block("b{}")).problem, "no BUZZ_COMPONENT_CSS block");
});

const read = (folder, file) => readFileSync(new URL(`../${folder}/${file}`, import.meta.url), "utf8");
const recorded = JSON.parse(readFileSync(new URL("./versions.json", import.meta.url), "utf8"));

test("version stamps and shared/versions.json are current (run npm run sync if this fails)", () => {
  const { files, versions } = plan(read, recorded);
  assert.equal(versionsText(versions), versionsText(recorded), "shared/versions.json is stale");
  for (const folder of PLUGINS) {
    assert.equal(files[folder], read(folder, "plugin.js"), `${folder}/plugin.js has a stale version stamp`);
    const id = JSON.parse(read(folder, "manifest.json")).id;
    assert.match(recorded.plugins[id].version, /^\d+\.\d+\.\d+$/, `${folder}: a semantic version`);
    assert.ok(read(folder, "plugin.js").includes(versionBlock(id, recorded.plugins[id].version, recorded.plugins[id].legacy)), `${folder}: VERSION matches versions.json`);
    assert.match(read(folder, "plugin.js"), /export function apply\(ctx\) \{\n  announceVersion\(\);/, `${folder}: apply() announces its version first`);
  }
  assert.ok(!("release" in recorded), "no global release counter");
});

test("the stamp is left out of a plugin's hash; its files are in it", () => {
  const source = `x\n${block("a{}")}\n${versionBlock("p.x", "1.0.0")}\ny`;
  const restamped = source.replace(versionBlock("p.x", "1.0.0"), versionBlock("p.x", "2.3.4"));
  assert.equal(pluginHash("{}", source), pluginHash("{}", restamped), "the stamp is left out of the hash");
  assert.notEqual(pluginHash("{}", source), pluginHash("{}", source.replace("y", "z")));
  assert.notEqual(pluginHash("{}", source), pluginHash('{"id":"p.x"}', source), "manifest changes count");
  assert.ok(VERSION_BEGIN && VERSION_END);
});

test("announcement: semver for new EL Hubs, the plugin's frozen integer for EL Hubs before semantic versions", () => {
  assert.match(versionBlock("p.x", "1.2.3", 11), /export const VERSION = "1\.2\.3";/);
  assert.match(versionBlock("p.x", "1.2.3", 11), /JSON\.stringify\(\{ v: 11, semver: VERSION, at: Date\.now\(\) \}\)/);
  assert.match(versionBlock("p.new", "1.0.0"), /JSON\.stringify\(\{ semver: VERSION, at: Date\.now\(\) \}\)/, "a plugin with no integer past announces none");
});

test("frozen integers: the live values at the reset (origin/main 4497871), the same in versions.json and EL Hub", async () => {
  const { LEGACY_VERSIONS } = await import("../hub/plugin.js");
  // Plugins first released after the reset (Enrich) have no frozen integer: old EL Hubs never knew them.
  const legacy = Object.fromEntries(Object.entries(recorded.plugins).filter(([, v]) => v.legacy !== undefined).map(([id, v]) => [id, v.legacy]));
  assert.deepEqual(legacy, { "enrichlayer.alerts": 1, "enrichlayer.annotations": 3, "enrichlayer.coding": 3, "enrichlayer.deck": 3, "enrichlayer.el-buzz-theme": 3,
    "enrichlayer.hub": 51, "enrichlayer.linear": 11, "enrichlayer.provision": 3, "enrichlayer.review": 7, "enrichlayer.standups": 6, "enrichlayer.unfurl": 13 });
  assert.deepEqual(LEGACY_VERSIONS, legacy);
});

test("npm run bump: one level up from the last release, never twice on one branch", () => {
  assert.equal(bumpVersion("1.0.0", "patch"), "1.0.1");
  assert.equal(bumpVersion("1.2.3", "minor"), "1.3.0");
  assert.equal(bumpVersion("1.2.3", "major"), "2.0.0");
  assert.throws(() => bumpVersion("1.0.0", "huge"), /patch, minor, major/);
  const base = { plugins: { "p.a": { version: "1.0.0", hash: "h" }, "p.b": { version: "1.4.0", hash: "k" } } };
  const once = bumpPlan(base, base, "p.a", "patch");
  assert.equal(once.plugins["p.a"].version, "1.0.1");
  assert.equal(once.plugins["p.b"].version, "1.4.0", "another plugin keeps its version");
  assert.deepEqual(bumpPlan(once, base, "p.a", "patch"), once, "again: no second bump");
  assert.equal(bumpPlan(once, base, "p.a", "minor").plugins["p.a"].version, "1.1.0", "another level replaces, not adds");
  assert.equal(bumpPlan(base, null, "p.b", "minor").plugins["p.b"].version, "1.5.0", "no base: from the current version");
});

test("check: changed without a bump fails, a bump without a change fails, a bump with a change passes", () => {
  const base = { plugins: { "p.a": { version: "1.0.0", hash: "h" }, "p.b": { version: "1.0.0", hash: "k" } } };
  const now = (a, b = { version: "1.0.0", hash: "k" }) => ({ plugins: { "p.a": a, "p.b": b } });
  assert.deepEqual(versionProblems(base, base), []);
  assert.match(versionProblems(base, now({ version: "1.0.0", hash: "changed" }), () => "a")[0], /^p\.a: its shipped files changed since the last release \(v1\.0\.0\) without a version bump\. Run npm run bump -- a patch\|minor\|major/);
  assert.match(versionProblems(base, now({ version: "1.0.1", hash: "h" }))[0], /^p\.a: its version changed \(v1\.0\.0 → v1\.0\.1\) but its shipped files did not/);
  assert.match(versionProblems(base, now({ version: "0.9.0", hash: "changed" }))[0], /without a version bump/, "down is not up");
  assert.deepEqual(versionProblems(base, now({ version: "1.1.0", hash: "changed" })), []);
  assert.deepEqual(versionProblems({ release: 50, plugins: { "p.a": { version: 50, hash: "h" } } }, now({ version: "1.0.0", hash: "x" })), [], "a base from before semantic versions sets no rule (the reset)");
  assert.deepEqual(versionProblems(base, { plugins: { ...base.plugins, "p.new": { version: "1.0.0", hash: "n" } } }), [], "a new plugin sets no rule");
});

test("one plugin's change changes only its own hash: EL Hub's files and every other plugin stay the same", () => {
  const changed = (folder, file) => (folder === "linear" && file === "plugin.js" ? `${read(folder, file)}\n// change` : read(folder, file));
  const once = plan(changed, recorded);
  for (const folder of PLUGINS) {
    const id = JSON.parse(read(folder, "manifest.json")).id;
    if (folder === "linear") assert.notEqual(once.versions.plugins[id].hash, recorded.plugins[id].hash);
    else {
      assert.equal(once.files[folder], read(folder, "plugin.js"), `${folder}/plugin.js unchanged`);
      assert.deepEqual(once.versions.plugins[id], recorded.plugins[id], `${folder}: same version and hash`);
    }
  }
  // Even a bump of Linear leaves EL Hub alone; only EL Hub's own bump rewrites its LATEST_VERSIONS table.
  const bumped = bumpPlan(once.versions, recorded, "enrichlayer.linear", "minor");
  const after = plan(changed, bumped);
  assert.equal(after.files.hub, read("hub", "plugin.js"));
  assert.deepEqual(versionProblems(recorded, after.versions), []);
  const hubRelease = plan(changed, bumped, undefined, latestTable(bumped));
  const [major, minor] = recorded.plugins["enrichlayer.linear"].version.split(".").map(Number);
  assert.ok(hubRelease.files.hub.includes(`"enrichlayer.linear":"${major}.${minor + 1}.0"`));
});

test("this tree against origin/main: every changed plugin bumped, no bump without a change (npm run bump)", () => {
  assert.deepEqual(versionProblems(versionsAt("origin/main"), recorded), []);
});

test("enrich/ is mirrored: copied as is, versioned by its own VERSION, never held to this repository's bump rule", () => {
  assert.deepEqual(MIRRORED, ["enrich"]);
  assert.ok(!PLUGINS.includes("enrich"), "sync never rewrites a mirrored plugin.js");
  const manifest = readFileSync(new URL("../enrich/manifest.json", import.meta.url), "utf8");
  const source = readFileSync(new URL("../enrich/plugin.js", import.meta.url), "utf8");
  assert.equal(mirroredVersion('export const VERSION = "1.6.0";\nrest'), "1.6.0");
  assert.equal(mirroredVersion('export const VERSION = "v2";'), undefined);
  const read = (folder, file) => readFileSync(new URL(`../${folder}/${file}`, import.meta.url), "utf8");
  const next = plan(read, recorded);
  assert.equal(next.files.enrich, undefined);
  assert.deepEqual(next.versions.plugins["enrichlayer.enrich"], { version: mirroredVersion(source), hash: pluginHash(manifest, source) });
  assert.deepEqual(recorded.plugins["enrichlayer.enrich"], next.versions.plugins["enrichlayer.enrich"], "shared/versions.json records the copy (run node scripts/mirror-enrich.mjs)");
  // A new copy with the same VERSION, or a lower one, is not a problem here: Enrich Layer's repository owns its version.
  const base = { plugins: { "enrichlayer.enrich": { version: "1.6.0", hash: "a" }, "enrichlayer.linear": { version: "1.0.0", hash: "a" } } };
  const current = { plugins: { "enrichlayer.enrich": { version: "1.6.0", hash: "b" }, "enrichlayer.linear": { version: "1.0.0", hash: "b" } } };
  const folderOf = (id) => ({ "enrichlayer.enrich": "enrich", "enrichlayer.linear": "linear" })[id];
  assert.deepEqual(versionProblems(base, current, folderOf).map((p) => p.split(":")[0]), ["enrichlayer.linear"]);
});
