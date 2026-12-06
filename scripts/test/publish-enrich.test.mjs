// npm run publish:enrich: what stops a publication of enrich/, and what it copies, versions and deletes in the clone.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { declaredVersion, isPublished, PUBLIC_TEST_SCRIPT, publicManifestText, publicationPlan, publicationProblems, publishedFiles } from "../publish-enrich.mjs";
import { testFiles } from "../test.mjs";

const enrich = fileURLToPath(new URL("../../enrich/", import.meta.url));
const manifest = { apiVersion: 1, id: "enrichlayer.enrich", name: "Enrich Layer", description: "Look up a person." };

function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), "publish-enrich-"));
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}
const plugin = (extra = {}) => folder({ "manifest.json": JSON.stringify(manifest), "plugin.js": 'export const VERSION = "2.0.0";\n', LICENSE: "PolyForm", "a.test.mjs": "", "fixtures/person.json": "{}", ...extra });

test("enrich/ as it is now can be published", () => {
  assert.deepEqual(publicationProblems(enrich), []);
  assert.ok(publishedFiles(enrich).includes("test/fixtures/person.json"));
  assert.ok(publishedFiles(enrich).every(isPublished));
});

test("enrich/'s tests are all published, and nothing describing this repository's other plugins", () => {
  const tests = testFiles(enrich);
  assert.ok(tests.length > 0 && tests.every((file) => file.startsWith("test/")), "enrich/ has its tests in test/");
  assert.deepEqual(tests.filter((file) => !publishedFiles(enrich).includes(file)), []);
  assert.ok(!publishedFiles(enrich).includes("src/standard/README.md"), "the standard's README names the other plugins");
});

test("publicationProblems: a forbidden term in any case, the owner's full address, and a manifest Buzz refuses", () => {
  const dirs = [];
  // A stand-in term, so this public test does not spell the real ones.
  const terms = new Set([createHash("sha256").update("forbiddenword").digest("hex"), createHash("sha256").update("fbimg").digest("hex")]);
  const problems = (extra) => { const dir = plugin(extra); dirs.push(dir); return publicationProblems(dir, terms); };
  try {
    assert.deepEqual(problems(), []);
    assert.deepEqual(problems({ "a.test.mjs": "const url = 'https://www.ForbiddenWord.com/in/x';" }), ["a.test.mjs names a forbidden term"]);
    assert.deepEqual(problems({ "fixtures/person.json": '{"photo":"https://media.fbimg.com/x.jpg"}' }), ["fixtures/person.json names a forbidden term"]);
    assert.deepEqual(problems({ "plugin.js": "// forbiddenwords and notforbiddenword are other words\n" }), [], "whole words only");
    assert.deepEqual(problems({ "plugin.js": `// ask ${["charlesc", "enrichlayer.com"].join("@")}\n` }), ["plugin.js has the owner's full email address"]);
    assert.deepEqual(problems({ "plugin.js": "// Email charlesc at enrichlayer dot com\n" }), [], "the spelled-out form is fine");
    assert.deepEqual(problems({ "manifest.json": JSON.stringify({ ...manifest, description: "x".repeat(281) }) }), ["manifest.json: description 1–280 bytes, is 281"]);
    assert.deepEqual(problems({ "manifest.json": "{" })[0].startsWith("manifest.json: "), true);
    assert.deepEqual(problems({ "README.md": "forbiddenword", "assets/x.svg": "fbimg" }), [], "files it does not publish are not its business");
  } finally {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  }
});

test("publicationPlan: copies what changed, deletes tests and fixtures gone from enrich/, sets both package versions, leaves the rest", () => {
  const source = plugin();
  const lock = { name: "p", version: "1.0.0", lockfileVersion: 3, packages: { "": { name: "p", version: "1.0.0" } } };
  const clone = folder({ "manifest.json": publicManifestText(JSON.stringify(manifest)), "plugin.js": "old", LICENSE: "PolyForm", "a.test.mjs": "", "gone.test.mjs": "", "fixtures/person.json": "{}", "fixtures/old.json": "{}",
    "README.md": "readme", "assets/logo.svg": "<svg/>", "package.json": JSON.stringify({ name: "p", version: "1.0.0" }, null, 2) + "\n", "package-lock.json": JSON.stringify(lock, null, 2) + "\n" });
  try {
    assert.equal(declaredVersion(readFileSync(join(source, "plugin.js"), "utf8")), "2.0.0");
    const { write, remove } = publicationPlan(source, clone, "2.0.0");
    assert.deepEqual(Object.keys(write).sort(), ["package-lock.json", "package.json", "plugin.js"]);
    assert.deepEqual(remove, ["fixtures/old.json", "gone.test.mjs"]);
    assert.equal(JSON.parse(write["package.json"]).version, "2.0.0");
    assert.deepEqual([JSON.parse(write["package-lock.json"]).version, JSON.parse(write["package-lock.json"]).packages[""].version], ["2.0.0", "2.0.0"]);
    for (const [file, text] of Object.entries(write)) writeFileSync(join(clone, file), text);
    for (const file of remove) rmSync(join(clone, file));
    assert.deepEqual(publicationPlan(source, clone, "2.0.0"), { write: {}, remove: [] }, "then nothing to change");
    assert.equal(readFileSync(join(clone, "README.md"), "utf8"), "readme");
  } finally {
    rmSync(source, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});

test("publicationPlan: tests in TypeScript get a stand-alone test/tsconfig.json, their types and typecheck; the standard's README leaves the clone", () => {
  const source = plugin({ "src/index.ts": "export function apply() {}\n", "src/standard/README.md": "# The standard", "test/b.test.ts": "", "test/tsconfig.json": JSON.stringify({ extends: "../../tsconfig.test.json", include: [".", "../src"] }) });
  const lock = { name: "p", version: "1.0.0", lockfileVersion: 3, packages: { "": { name: "p", version: "1.0.0" } } };
  const clone = folder({ "manifest.json": JSON.stringify(manifest), "src/standard/README.md": "# The standard", "package.json": JSON.stringify({ name: "p", version: "1.0.0" }, null, 2) + "\n", "package-lock.json": JSON.stringify(lock, null, 2) + "\n" });
  try {
    const { write, remove } = publicationPlan(source, clone, "2.0.0");
    assert.deepEqual(remove, ["src/standard/README.md"]);
    assert.ok("test/b.test.ts" in write && !("src/standard/README.md" in write));
    const config = JSON.parse(write["test/tsconfig.json"]);
    assert.deepEqual([config.extends, config.include, config.compilerOptions.strict, config.compilerOptions.erasableSyntaxOnly, config.compilerOptions.types], [undefined, [".", "../src"], true, true, ["node"]]);
    const pkg = JSON.parse(write["package.json"]);
    assert.equal(pkg.scripts.typecheck, "tsc && tsc -p test");
    assert.deepEqual(Object.keys(pkg.devDependencies), ["@buzz/author", "@types/jsdom", "@types/node", "@types/react-dom", "typescript", "vite"]);
  } finally {
    rmSync(source, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});

test("the clone's npm test fails with no test file in test/, and runs .test.mjs and .test.ts there", () => {
  const dir = folder({ "package.json": JSON.stringify({ type: "module", scripts: { test: PUBLIC_TEST_SCRIPT } }), "test/plugin.ts": "export const x = 1;\n" });
  // Outside this run's test context, so the clone's node --test reports as it would on its own.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const npmTest = () => spawnSync("npm", ["test"], { cwd: dir, encoding: "utf8", env });
  try {
    assert.notEqual(npmTest().status, 0, "a helper alone is no test");
    writeFileSync(join(dir, "test/a.test.mjs"), 'import test from "node:test";\ntest("a", () => {});\n');
    writeFileSync(join(dir, "test/b.test.ts"), 'import test from "node:test";\nconst name: string = "b";\ntest(name, () => {});\n');
    const run = npmTest();
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /^ℹ tests 2$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("publicationPlan: tests and fixtures moved into test/ are published there and leave the clone's top level", () => {
  const source = folder({ "manifest.json": JSON.stringify(manifest), "plugin.js": 'export const VERSION = "2.0.0";\n', LICENSE: "PolyForm", "test/a.test.mjs": "", "test/fixtures/person.json": "{}" });
  const lock = { name: "p", version: "2.0.0", lockfileVersion: 3, packages: { "": { name: "p", version: "2.0.0" } } };
  const clone = folder({ "manifest.json": publicManifestText(JSON.stringify(manifest)), "plugin.js": 'export const VERSION = "2.0.0";\n', LICENSE: "PolyForm", "a.test.mjs": "", "fixtures/person.json": "{}",
    "package.json": JSON.stringify({ name: "p", version: "2.0.0" }, null, 2) + "\n", "package-lock.json": JSON.stringify(lock, null, 2) + "\n" });
  try {
    const { write, remove } = publicationPlan(source, clone, "2.0.0");
    assert.deepEqual(Object.keys(write).sort(), ["test/a.test.mjs", "test/fixtures/person.json"]);
    assert.deepEqual(remove, ["a.test.mjs", "fixtures/person.json"]);
  } finally {
    rmSync(source, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});

test("publicationPlan: the public manifest turns Buzz's update notices on (no EL Hub there); the team's stays off and nothing else changes", () => {
  const team = readFileSync(join(enrich, "manifest.json"), "utf8");
  assert.equal(JSON.parse(team).updates.defaultEnabled, false, "the team copy: EL Hub updates its plugins");
  const pub = publicManifestText(team);
  assert.deepEqual(JSON.parse(pub), { ...JSON.parse(team), updates: { ...JSON.parse(team).updates, defaultEnabled: true } });
  assert.deepEqual(team.split("\n").filter((line, i) => line !== pub.split("\n")[i]), ['    "defaultEnabled": false'], "only that line differs");
  assert.equal(publicManifestText(pub), pub, "already public: unchanged");
  assert.deepEqual(JSON.parse(publicManifestText(JSON.stringify(manifest))).updates, { defaultEnabled: true }, "a manifest without updates gets it");
  const source = plugin();
  const clone = folder({ "manifest.json": JSON.stringify(manifest), "package.json": "{}\n", "package-lock.json": "{}\n" });
  try {
    const { write } = publicationPlan(source, clone, "2.0.0");
    assert.equal(write["manifest.json"], publicManifestText(JSON.stringify(manifest)));
    assert.equal(readFileSync(join(source, "manifest.json"), "utf8"), JSON.stringify(manifest), "the team's file is left as it is");
    writeFileSync(join(clone, "manifest.json"), write["manifest.json"]);
    assert.equal(publicationPlan(source, clone, "2.0.0").write["manifest.json"], undefined, "then nothing to change");
  } finally {
    rmSync(source, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});

test("publicationPlan: a plugin folder with src/ also publishes its source and the build setup that rebuilds plugin.js", () => {
  const source = plugin({ "src/index.ts": "export function apply() {}\n" });
  const lock = { name: "p", version: "1.0.0", lockfileVersion: 3, packages: { "": { name: "p", version: "1.0.0" } } };
  const clone = folder({ "manifest.json": JSON.stringify(manifest), "src/gone.ts": "", "package.json": JSON.stringify({ name: "p", version: "1.0.0", scripts: { test: "node --test" } }, null, 2) + "\n", "package-lock.json": JSON.stringify(lock, null, 2) + "\n" });
  try {
    const { write, remove } = publicationPlan(source, clone, "2.0.0");
    for (const file of ["src/index.ts", "tsconfig.json", "vite.config.ts", "plugin-build-config.mjs"]) assert.ok(file in write, file);
    assert.ok(Object.keys(write).some((file) => /^vendor\/buzz-author-.*\.tgz$/.test(file)), "the @buzz/author types");
    assert.deepEqual(remove, ["src/gone.ts"]);
    const pkg = JSON.parse(write["package.json"]);
    assert.deepEqual([pkg.version, pkg.scripts.build, pkg.scripts.typecheck, pkg.scripts.test], ["2.0.0", "tsc && vite build", "tsc", PUBLIC_TEST_SCRIPT]);
    assert.deepEqual(pkg.engines, JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).engines, "Node with type stripping");
    assert.deepEqual(Object.keys(pkg.devDependencies), ["@buzz/author", "typescript", "vite"]);
    assert.deepEqual(JSON.parse(write["tsconfig.json"]).include, ["src"]);
    assert.ok(isPublished("src/api.ts") && !isPublished("vite.config.ts"), "the build setup is generated, never deleted as unpublished");
  } finally {
    rmSync(source, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});
