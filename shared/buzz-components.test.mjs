// Every plugin.js embeds the current shared/buzz-components.css between the generated markers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BEGIN, END, PLUGINS, VERSION_BEGIN, VERSION_END, block, nextVersion, plan, pluginHash, syncSource, verifyStyles, versionBlock, versionsText,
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
    assert.ok(read(folder, "plugin.js").includes(versionBlock(id, recorded.plugins[id].version)), `${folder}: VERSION matches versions.json`);
    assert.match(read(folder, "plugin.js"), /export function apply\(ctx\) \{\n  announceVersion\(\);/, `${folder}: apply() announces its version first`);
  }
  assert.ok(read("hub", "plugin.js").includes(`export const LATEST_VERSIONS = ${JSON.stringify(Object.fromEntries(Object.entries(recorded.plugins).filter(([id]) => id !== "enrichlayer.hub").map(([id, v]) => [id, v.version])))};`));
});

test("a version goes up once when a plugin's shipped files change, never for its own stamp", () => {
  const source = `x\n${block("a{}")}\n${versionBlock("p.x", 3)}\ny`;
  const restamped = source.replace(versionBlock("p.x", 3), versionBlock("p.x", 9));
  assert.equal(pluginHash("{}", source), pluginHash("{}", restamped), "the stamp is left out of the hash");
  assert.notEqual(pluginHash("{}", source), pluginHash("{}", source.replace("y", "z")));
  assert.notEqual(pluginHash("{}", source), pluginHash('{"id":"p.x"}', source), "manifest changes count");
  assert.deepEqual(nextVersion({ version: 3, hash: "h" }, "h"), { version: 3, hash: "h", bumped: false });
  assert.deepEqual(nextVersion({ version: 3, hash: "h" }, "k"), { version: 4, hash: "k", bumped: true });
  assert.deepEqual(nextVersion(undefined, "k"), { version: 1, hash: "k", bumped: true });
  // A change to one plugin bumps it, EL Hub (its LATEST_VERSIONS changed) and the release, once.
  const changed = (folder, file) => (folder === "linear" && file === "plugin.js" ? `${read(folder, file)}\n// change` : read(folder, file));
  const once = plan(changed, recorded);
  const v = (versions, id) => versions.plugins[id].version;
  assert.equal(v(once.versions, "enrichlayer.linear"), v(recorded, "enrichlayer.linear") + 1);
  assert.equal(v(once.versions, "enrichlayer.hub"), v(recorded, "enrichlayer.hub") + 1);
  assert.equal(v(once.versions, "enrichlayer.review"), v(recorded, "enrichlayer.review"));
  assert.equal(once.versions.release, recorded.release + 1);
  const twice = plan((folder, file) => (file === "plugin.js" ? once.files[folder] : read(folder, file)), once.versions);
  assert.deepEqual(twice.versions, once.versions, "stable after stamping");
  assert.ok(VERSION_BEGIN && VERSION_END);
});
