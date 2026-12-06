#!/usr/bin/env node
// Publishes enrich/ to a clone of the public enrichlayer/EnrichLayer-Buzz-Plugin, after each team release
// (AGENTS.md, Release Enrich Layer to its public repository):
//   npm run publish:enrich -- <clone> [--dry-run]
// Refuses unless this repository is clean, on main and at origin/main, and enrich/ passes the publication checks
// (publicationProblems). Copies manifest.json (with Buzz's update notices on: publicManifestText), plugin.js, LICENSE,
// test/ (its tests and fixtures; deleting tests and fixtures enrich/ no longer has, and those from before they moved into
// test/), never the standard's README (src/standard/README.md, which describes this repository's other plugins), sets
// package.json and package-lock.json to
// plugin.js's VERSION. With enrich/src
// (TypeScript), also copies src/ and the build setup (buildSetupFiles: tsconfig.json, vite.config.ts,
// plugin-build-config.mjs, the @buzz/author types in vendor/, and for tests in TypeScript a stand-alone
// test/tsconfig.json), adds build, typecheck and test scripts (a test script that fails with no test file), Node
// engines and their dev dependencies, runs `npm install` and `npm run build` there and refuses unless that rebuilds plugin.js byte for byte.
// Then runs the clone's `npm test`, commits "Enrich Layer <version>" with the clone's own git identity, runs Block's checker on that commit
// (undoing it on a FAIL other than "not pushed") and prints the push command. Never touches the clone's README, listing, assets, fonts or workflows, and never pushes.
// --dry-run: only lists what would change.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSetupFiles as exportSetupFiles } from "./export-plugin.mjs";
import { manifestProblems } from "./manifest-limits.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
/** Block's buzz-plugins checker, run when this clone of it exists (BLOCK_CHECKER overrides). */
const BLOCK_CHECKER = process.env.BLOCK_CHECKER || join(homedir(), "el/orchestrator/.scratch/block-buzz-plugins-src");
/** The owner's full address, which must never be published (spelled in parts so this file does not publish it). */
const OWNER_EMAIL = ["charlesc", "enrichlayer.com"].join("@");
/**
 * Terms that must never be published (Enrich Layer's legal rule: don't name a certain professional network or its
 * image host), as SHA-256 hashes of the lowercase word, so this public file does not spell them either. A file is
 * refused when any run of letters and digits in it, lowercased, hashes to one of these.
 */
export const FORBIDDEN_TERMS = new Set([
  "84308bea454057aa509a12fbd5212988973d7cd513bc555a24a06dd2cc72e39e",
  "f0c49be5668227485d3ba1c95f39fd86fcb217f292fedf55a0bab29cfa87fd6a",
]);
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
/** Whether text contains a word whose hash is in terms. */
export const hasForbiddenTerm = (text, terms = FORBIDDEN_TERMS) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).some((word) => terms.has(sha256(word)));
const OWNER_EMAIL_PATTERN = new RegExp(OWNER_EMAIL.replace(/\./g, "\\."), "i");

/** Every file under dir, as paths relative to it with "/" separators, sorted. */
function filesUnder(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`)
    : [`${prefix}${entry.name}`]).sort();
}

/**
 * Files of enrich/ never copied: the standard's README.md (it describes this repository's other plugins), which a clone
 * that has one loses, and test/tsconfig.json, which points at this repository's root and is written stand-alone instead
 * (testSetupFiles).
 */
export const NOT_COPIED = new Set(["src/standard/README.md", "test/tsconfig.json"]);
/** Files a clone loses when it has them, though enrich/ has them too. */
export const WITHDRAWN = new Set(["src/standard/README.md"]);

/**
 * Whether a path (relative to the plugin folder or the clone) is one this command publishes and keeps in sync. Tests
 * and fixtures at the top level and in fixtures/ are where they were before test/, so a clone that still has them
 * loses them.
 */
export const isPublished = (path) => !NOT_COPIED.has(path) && (["manifest.json", "plugin.js", "LICENSE"].includes(path) || path.startsWith("test/") || path.startsWith("src/") || /^[^/]+\.test\.mjs$/.test(path) || path.startsWith("fixtures/"));

/**
 * The clone's test script: fails when test/ holds no test file (`node --test` alone passes with none), then runs
 * test/*.test.mjs and test/*.test.ts (Node's type stripping), never a helper or fixture in test/.
 */
export const PUBLIC_TEST_SCRIPT = `node -e "if (!require('fs').readdirSync('test').some((f) => /\\.test\\.(mjs|ts)$/.test(f))) { console.error('No test files in test/.'); process.exit(1); }" && node --test "test/*.test.mjs" "test/*.test.ts"`;
/** Dev dependencies a clone needs to typecheck tests in TypeScript (this repository's, by name). */
const TEST_TYPES = ["@types/jsdom", "@types/node", "@types/react-dom"];

const rootPackage = () => JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

/** The public repository's vite.config.ts: this repository's build (plugin-build-config.mjs), version from package.json. */
export const VITE_CONFIG = `// Builds src/ into plugin.js exactly as Enrich Layer's team repository does (plugin-build-config.mjs, copied from it).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { pluginViteConfig, versionBlock } from "./plugin-build-config.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const { version } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));
const { id } = JSON.parse(readFileSync(new URL("manifest.json", import.meta.url), "utf8"));
export default defineConfig(pluginViteConfig({ root, entry: "src/index.ts", banner: versionBlock(id, version) }));
`;

/**
 * { path: text or bytes }: the build setup a clone needs to build src/ (only for a plugin folder with src/): every
 * plugin's export setup (scripts/export-plugin.mjs), with Enrich Layer's own vite.config.ts.
 */
export const buildSetupFiles = () => exportSetupFiles(VITE_CONFIG);

/** Whether the plugin folder dir has tests in TypeScript (its test/tsconfig.json; docs/converting-a-plugin.md). */
export const hasTypedTests = (dir) => existsSync(join(dir, "test/tsconfig.json"));

/**
 * { path: text }: for a plugin folder with tests in TypeScript, test/tsconfig.json stand-alone: tsconfig.base.json's and
 * tsconfig.test.json's options in one file, as its own test/tsconfig.json gets them from this repository's root.
 */
export function testSetupFiles(dir) {
  if (!hasTypedTests(dir)) return {};
  const options = (file) => JSON.parse(readFileSync(join(root, file), "utf8")).compilerOptions;
  const config = JSON.parse(readFileSync(join(dir, "test/tsconfig.json"), "utf8"));
  return { "test/tsconfig.json": `${JSON.stringify({ compilerOptions: { ...options("tsconfig.base.json"), ...options("tsconfig.test.json") }, include: config.include }, null, 2)}\n` };
}

/**
 * package.json for a clone that builds src/: build, typecheck and test scripts (PUBLIC_TEST_SCRIPT), this repository's
 * Node engines (type stripping), and their pinned dev dependencies; with typedTests, the tests' typecheck and types too.
 */
export function withBuild(pkg, typedTests = false) {
  const { devDependencies: dev, engines } = rootPackage();
  const types = typedTests ? Object.fromEntries(TEST_TYPES.map((name) => [name, dev[name]])) : {};
  return {
    ...pkg,
    description: "Enrich Layer for Buzz. src/ is the source; npm run build writes plugin.js (committed), which Buzz loads.",
    engines,
    scripts: { ...pkg.scripts, build: "tsc && vite build", typecheck: typedTests ? "tsc && tsc -p test" : "tsc", test: PUBLIC_TEST_SCRIPT },
    devDependencies: Object.fromEntries(Object.entries({ ...pkg.devDependencies, ...types, "@buzz/author": dev["@buzz/author"], typescript: dev.typescript, vite: dev.vite }).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

/** The files of the plugin folder dir this command publishes. */
export const publishedFiles = (dir) => filesUnder(dir).filter(isPublished);

/** Problems that stop a publication of the plugin folder dir: forbidden text in any published file, or a manifest Buzz refuses. */
export function publicationProblems(dir, terms = FORBIDDEN_TERMS) {
  const problems = [];
  const files = publishedFiles(dir);
  for (const file of ["manifest.json", "plugin.js", "LICENSE"]) if (!files.includes(file)) problems.push(`${file} is missing`);
  for (const file of files) {
    const text = readFileSync(join(dir, file), "utf8");
    if (hasForbiddenTerm(text, terms)) problems.push(`${file} names a forbidden term`);
    if (OWNER_EMAIL_PATTERN.test(text)) problems.push(`${file} has the owner's full email address`);
  }
  if (files.includes("manifest.json")) {
    try { problems.push(...manifestProblems(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")), "manifest.json")); }
    catch (e) { problems.push(`manifest.json: ${e.message}`); }
  }
  return problems;
}

/** The `export const VERSION = "x.y.z";` plugin.js declares, or undefined. */
export const declaredVersion = (source) => /^export const VERSION = "(\d+\.\d+\.\d+)";$/m.exec(source)?.[1];

/** package.json and package-lock.json texts with their own version set to version (and build setup, with build). */
export function versionedPackageFiles(packageText, lockText, version, build = false, typedTests = false) {
  const pkg = build ? withBuild(JSON.parse(packageText), typedTests) : JSON.parse(packageText);
  const lock = JSON.parse(lockText);
  pkg.version = version;
  lock.version = version;
  if (lock.packages?.[""]) lock.packages[""].version = version;
  const text = (value) => `${JSON.stringify(value, null, 2)}\n`;
  return { "package.json": text(pkg), "package-lock.json": text(lock) };
}

/**
 * The public manifest.json text: the team's, with Buzz's own update notices on (updates.defaultEnabled true). The team
 * keeps them off because EL Hub updates its plugins; people who install from the public repository have no EL Hub.
 */
export function publicManifestText(text) {
  const manifest = JSON.parse(text);
  manifest.updates = { ...manifest.updates, defaultEnabled: true };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** { write: { path: text }, remove: [path] }: what makes the clone match the plugin folder dir at version. */
export function publicationPlan(dir, clone, version) {
  const write = {};
  for (const file of publishedFiles(dir)) {
    const source = readFileSync(join(dir, file), "utf8");
    const text = file === "manifest.json" ? publicManifestText(source) : source;
    if (!existsSync(join(clone, file)) || readFileSync(join(clone, file), "utf8") !== text) write[file] = text;
  }
  const build = existsSync(join(dir, "src"));
  if (build) {
    for (const [file, content] of Object.entries({ ...buildSetupFiles(), ...testSetupFiles(dir) })) {
      const same = existsSync(join(clone, file)) && Buffer.compare(readFileSync(join(clone, file)), Buffer.from(content)) === 0;
      if (!same) write[file] = content;
    }
  }
  const remove = filesUnder(clone).filter((file) => (isPublished(file) && !existsSync(join(dir, file))) || WITHDRAWN.has(file));
  const packages = versionedPackageFiles(readFileSync(join(clone, "package.json"), "utf8"), readFileSync(join(clone, "package-lock.json"), "utf8"), version, build, hasTypedTests(dir));
  for (const [file, text] of Object.entries(packages)) if (readFileSync(join(clone, file), "utf8") !== text) write[file] = text;
  return { write, remove };
}

const run = (command, args, cwd, options = {}) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options });
const fail = (message) => { console.error(message); process.exit(1); };

if (import.meta.url === `file://${process.argv[1]}`) {
  const dryRun = process.argv.includes("--dry-run");
  const cloneArg = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
  if (!cloneArg) fail("Usage: npm run publish:enrich -- <path to a clone of enrichlayer/EnrichLayer-Buzz-Plugin> [--dry-run]");
  const clone = resolve(cloneArg);
  const enrich = join(root, "enrich");

  // (a) Publish only what the team runs: a clean main at origin/main.
  const git = (...args) => run("git", args, root).trim();
  if (git("status", "--porcelain")) fail("buzz-plugins has uncommitted changes: publish from a clean main.");
  if (git("rev-parse", "--abbrev-ref", "HEAD") !== "main") fail("buzz-plugins is not on main: publish from main.");
  try { git("fetch", "-q", "origin", "main"); } catch (e) { fail(`Could not fetch origin main: ${e.stderr || e.message}`); }
  if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) fail("buzz-plugins main differs from origin/main: push or pull first.");

  // The clone: Enrich Layer's repository, clean, with its own commit identity.
  const cloneGit = (...args) => run("git", ["-C", clone, ...args], root).trim();
  let manifestId;
  try { manifestId = JSON.parse(readFileSync(join(clone, "manifest.json"), "utf8")).id; } catch {}
  if (manifestId !== "enrichlayer.enrich" || !existsSync(join(clone, "package-lock.json"))) fail(`${clone} is not a clone of EnrichLayer-Buzz-Plugin.`);
  if (cloneGit("status", "--porcelain")) fail(`${clone} has uncommitted changes.`);
  let identity = "";
  try { identity = cloneGit("config", "--local", "user.email"); } catch {}
  if (!identity) fail(`${clone} has no local git user.email: set the public repository's commit identity there first.`);

  // (b) Nothing that must not be public, and a manifest Buzz loads.
  const problems = publicationProblems(enrich);
  if (problems.length) fail(`enrich/ cannot be published:\n${problems.map((p) => `  ${p}`).join("\n")}`);
  const version = declaredVersion(readFileSync(join(enrich, "plugin.js"), "utf8"));
  if (!version) fail("enrich/plugin.js declares no export const VERSION.");

  // (c, d) Files and version.
  const { write, remove } = publicationPlan(enrich, clone, version);
  const changes = [...Object.keys(write).map((f) => `update ${f}`), ...remove.map((f) => `delete ${f}`)];
  if (!changes.length) { console.log(`Nothing to change: ${clone} already has Enrich Layer ${version}.`); process.exit(0); }
  console.log(`Enrich Layer ${version} into ${clone}:\n${changes.map((c) => `  ${c}`).join("\n")}`);
  if (dryRun) { console.log("Dry run: nothing written."); process.exit(0); }
  for (const [file, text] of Object.entries(write)) { mkdirSync(dirname(join(clone, file)), { recursive: true }); writeFileSync(join(clone, file), text); }
  for (const file of remove) rmSync(join(clone, file));

  // (e) A clone that builds src/: install its build tools, rebuild, and refuse unless plugin.js comes out the same.
  const undo = () => { cloneGit("checkout", "--", "."); cloneGit("clean", "-fdq", "--", "."); };
  if (existsSync(join(enrich, "src"))) {
    try {
      execFileSync("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: clone, stdio: "inherit" });
      execFileSync("npm", ["run", "build"], { cwd: clone, stdio: "inherit" });
    } catch { undo(); fail("npm install or npm run build failed in the clone; it is back as it was."); }
    if (readFileSync(join(clone, "plugin.js"), "utf8") !== readFileSync(join(enrich, "plugin.js"), "utf8")) { undo(); fail("The clone's npm run build does not rebuild enrich/plugin.js byte for byte; it is back as it was."); }
    write["package-lock.json"] = readFileSync(join(clone, "package-lock.json"), "utf8");
  }
  // The clone's tests; then commit (f) and run Block's checker on the commit, whose "not pushed" FAIL is expected.
  try { execFileSync("npm", ["test"], { cwd: clone, stdio: "inherit" }); } catch {
    cloneGit("checkout", "--", "."); cloneGit("clean", "-fdq", "--", ".");
    fail("npm test failed in the clone; it is back as it was.");
  }
  cloneGit("add", "-A", "--", ...new Set([...Object.keys(write), ...remove]));
  cloneGit("commit", "-q", "-m", `Enrich Layer ${version}`);
  if (existsSync(join(BLOCK_CHECKER, "package.json"))) {
    let output = "";
    try { output = run("mise", ["exec", "node@24", "--", "pnpm", "run", "check-plugin", clone], BLOCK_CHECKER); }
    catch (e) { output = `${e.stdout ?? ""}${e.stderr ?? ""}`; }
    console.log(output.trim());
    const failures = output.split("\n").filter((line) => /^FAIL\b/.test(line) && !/commits? (is|are) not pushed/.test(line));
    if (failures.length || !/^ok\s+manifest\.json/m.test(output)) {
      cloneGit("reset", "-q", "--hard", "HEAD~1");
      fail("Block's checker failed; the commit is undone and the clone is back as it was.");
    }
  } else {
    console.log(`Block's checker not found at ${BLOCK_CHECKER}: skipped.`);
  }
  console.log(`Committed ${cloneGit("rev-parse", "--short", "HEAD")} "Enrich Layer ${version}" as ${identity}. Push it with:\n  git -C ${clone} push origin main`);
}
