#!/usr/bin/env node
// Keeps every plugin.js self-contained with no build step:
// - embeds shared/buzz-components.css as `const BUZZ_COMPONENT_CSS = "...";` between the BEGIN/END lines;
// - stamps each plugin's VERSION (and announceVersion) after that block, from shared/versions.json, and
//   records the hash of its shipped files there. Sync never changes a version: `npm run bump` does (VERSIONING.md).
// - EL Hub's LATEST_VERSIONS table is written only by `npm run bump -- hub ...`, so other plugins never change EL Hub;
//   built from TypeScript, EL Hub keeps it in hub/src/latest-versions.json and its build writes the block too.
// - first copies the standard (shared/standard/) into every plugin that has adopted it (scripts/standard.mjs), then
//   builds every plugin written in TypeScript (<folder>/src, scripts/build-plugins.mjs) into its plugin.js, whose
//   version block the build writes the same way; --check fails when a copy of the standard is stale, when a built
//   plugin.js is not what its src builds to, and when an adopted plugin's export does not build the same plugin.js by
//   itself (scripts/export-plugin.mjs).
//   node scripts/sync-buzz-components.mjs                    build, then rewrite the generated blocks and recorded hashes
//   node scripts/sync-buzz-components.mjs --check [--base R] change nothing; exit 1 naming stale blocks or built files,
//        and any plugin changed versus R (default origin/main) without a version bump, or bumped without a change
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LATEST_BEGIN, LATEST_END, buildAll, latestBlock, sourcePlugins } from "./build-plugins.mjs";
import { standaloneProblems, standalonePlugins } from "./export-plugin.mjs";
import { adopted, adoptedFolders, standardProblems, syncStandard } from "./standard.mjs";
import { VERSION_BEGIN, VERSION_END, VERSION_KEY_PREFIX, versionBlock } from "./plugin-build-config.mjs";

export { LATEST_BEGIN, LATEST_END, VERSION_BEGIN, VERSION_END, VERSION_KEY_PREFIX, latestBlock, versionBlock };

export const PLUGINS = ["alerts", "annotations", "coding", "deck", "el-buzz-theme", "enrich", "hub", "linear", "provision", "review", "standups", "unfurl"];
/**
 * Plugins drawn with Buzz's own CSS variables (AGENTS.md, Design) that embed no shared/buzz-components.css: sync
 * stamps only their version block, which they keep at the top of plugin.js.
 */
export const OWN_STYLES = ["enrich"];
/** Plugins built from TypeScript (found, never listed): like OWN_STYLES, sync stamps only their version block. */
export const BUILT = sourcePlugins();
/** Whether sync leaves a plugin's styles alone: it draws its own (OWN_STYLES) or its build embeds them (BUILT). */
export const ownStyles = (folder, built = BUILT) => OWN_STYLES.includes(folder) || built.includes(folder);
export const HUB = "hub";
export const BEGIN = "// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`";
export const END = "// END shared/buzz-components.css";
const root = new URL("../", import.meta.url);
const VERSIONS_FILE = new URL("shared/versions.json", root);
const CSS_FILE = new URL("shared/buzz-components.css", root);
const PIN_FILE = new URL("shared/components-source.json", root);

/** Verify the vendored el-lander export before embedding it in any plugin. */
export function verifyStyles(css, pin) {
  if (!/^[a-f0-9]{40}$/.test(pin.revision) ||
      createHash("sha256").update(css).digest("hex") !== pin.sha256) {
    throw new Error("Shared styles differ from the pinned el-lander export. See Updating shared styles in README.md.");
  }
  return css;
}

function pinnedStyles() {
  const css = readFileSync(CSS_FILE, "utf8");
  return verifyStyles(css, JSON.parse(readFileSync(PIN_FILE, "utf8")));
}

/** The embedded block for the current shared source. */
export function block(css = pinnedStyles()) {
  return `${BEGIN}\nconst BUZZ_COMPONENT_CSS = ${JSON.stringify(css)};\n${END}`;
}

/** { source, next, problem } for one plugin.js text: next is the text with an up-to-date block. */
export function syncSource(source, expected = block()) {
  const start = source.indexOf(BEGIN);
  const end = source.indexOf(END);
  if (start >= 0 && end > start) {
    const current = source.slice(start, end + END.length);
    return { next: source.slice(0, start) + expected + source.slice(end + END.length), problem: current === expected ? "" : "stale shared styles" };
  }
  // First run: wrap the existing hand-maintained line in markers.
  const line = /^const BUZZ_COMPONENT_CSS = .*;$/m.exec(source);
  if (!line) return { next: source, problem: "no BUZZ_COMPONENT_CSS block" };
  return { next: source.slice(0, line.index) + expected + source.slice(line.index + line[0].length), problem: "missing markers" };
}

const SEMVER = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
/** "1.2.3" when version is a semantic version, else undefined. */
export const validSemver = (version) => (typeof version === "string" && SEMVER.test(version) ? version : undefined);
/** Negative, zero or positive as semantic version a is older than, equal to or newer than b. */
export function compareSemver(a, b) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}
export const BUMP_LEVELS = ["patch", "minor", "major"];
/** version raised by one level: patch for fixes, minor for features or visible changes, major for host access. */
export function bumpVersion(version, level) {
  const [major, minor, patch] = validSemver(version).split(".").map(Number);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  if (level === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`level must be one of ${BUMP_LEVELS.join(", ")}`);
}

/** source with the block between begin/end replaced by `content`; inserted after `after` when absent. */
export function replaceBlock(source, begin, end, content, after = END) {
  const start = source.indexOf(begin);
  const stop = source.indexOf(end, start);
  if (start >= 0 && stop > start) return source.slice(0, start) + content + source.slice(stop + end.length);
  const anchor = source.indexOf(after);
  if (anchor < 0) throw new Error(`no ${after} line to place ${begin} after`);
  const at = anchor + after.length;
  return `${source.slice(0, at)}\n${content}${source.slice(at)}`;
}

/**
 * The hash of a plugin's shipped files, leaving out its own version block (so stamping never counts as a change):
 * manifest.json, plugin.js and, for a plugin that has adopted the standard, README.md, which Buzz installs with it
 * (a plugin that has not adopted it keeps the hash it was released with).
 */
export function pluginHash(manifest, source, readme = undefined) {
  const start = source.indexOf(VERSION_BEGIN);
  const stop = source.indexOf(VERSION_END, start);
  // replaceBlock inserts the block on a line of its own after END; leave that newline out too.
  const from = start > 0 && source[start - 1] === "\n" ? start - 1 : start;
  const body = start >= 0 && stop > start ? source.slice(0, from) + source.slice(stop + VERSION_END.length) : source;
  const hash = createHash("sha256").update(manifest).update("\0").update(body);
  if (readme !== undefined) hash.update("\0").update(readme);
  return hash.digest("hex").slice(0, 16);
}

/** An adopted plugin's README.md text ("" when it has none yet), else undefined: what pluginHash counts of it. */
export const hashedReadme = (folder, base = fileURLToPath(root)) =>
  adopted(join(base, folder)) ? (existsSync(join(base, folder, "README.md")) ? readFileSync(join(base, folder, "README.md"), "utf8") : "") : undefined;

/** { id: version } for every plugin but EL Hub: the LATEST_VERSIONS table EL Hub ships. */
export const latestTable = (versions) => Object.fromEntries(Object.entries(versions.plugins).filter(([id]) => id !== "enrichlayer.hub").map(([id, v]) => [id, v.version]));

/**
 * Plans one sync: { files: { folder: next text }, versions: next versions.json object }. Versions stay as
 * recorded (a plugin new to versions.json starts at 1.0.0); hashes are refreshed. With `latest`, EL Hub's
 * LATEST_VERSIONS block is rewritten to it (only `npm run bump -- hub` passes it); otherwise it is kept.
 * read(folder, file) returns a file's text; recorded is the current versions.json object.
 */
export function plan(read, recorded = { plugins: {} }, css = block(), latest = undefined, readmeOf = hashedReadme) {
  const files = {};
  const plugins = {};
  for (const folder of PLUGINS) {
    const manifest = read(folder, "manifest.json");
    const id = JSON.parse(manifest).id;
    const version = validSemver(recorded.plugins?.[id]?.version) ?? "1.0.0";
    const legacy = recorded.plugins?.[id]?.legacy;
    let text = read(folder, "plugin.js");
    if (ownStyles(folder)) {
      if (!text.includes(VERSION_BEGIN)) throw new Error(`${folder}/plugin.js: no version block (${VERSION_BEGIN} ... ${VERSION_END}) at its top`);
    } else {
      text = syncSource(text, css).next;
    }
    // A built EL Hub has the block after its version block, as its build writes it (scripts/build-plugins.mjs bannerFor).
    if (folder === HUB && latest) text = replaceBlock(text, LATEST_BEGIN, LATEST_END, latestBlock(latest), text.includes(VERSION_END) ? VERSION_END : END);
    text = replaceBlock(text, VERSION_BEGIN, VERSION_END, versionBlock(id, version, legacy));
    plugins[id] = { version, ...(Number.isInteger(legacy) ? { legacy } : {}), hash: pluginHash(manifest, text, readmeOf(folder)) };
    files[folder] = text;
  }
  const sortedPlugins = Object.fromEntries(Object.entries(plugins).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { files, versions: { plugins: sortedPlugins } };
}

/**
 * Problems with versions against base (versions.json at the last release, origin/main): a plugin whose hash
 * changed needs a higher version, and one whose hash did not must keep its version. A plugin new since base, or
 * a base from before semantic versions (integer versions), sets no rule.
 */
export function versionProblems(base, current, folderOf = (id) => id) {
  const problems = [];
  for (const [id, now] of Object.entries(current?.plugins ?? {})) {
    const then = base?.plugins?.[id];
    if (!validSemver(then?.version)) continue;
    const order = compareSemver(now.version, then.version);
    if (then.hash !== now.hash && order <= 0) problems.push(`${id}: its shipped files changed since the last release (v${then.version}) without a version bump. Run npm run bump -- ${folderOf(id)} patch|minor|major (VERSIONING.md).`);
    if (then.hash === now.hash && order !== 0) problems.push(`${id}: its version changed (v${then.version} → v${now.version}) but its shipped files did not. Put it back to ${then.version}.`);
  }
  return problems;
}

/** versions with plugin id at base's version (or its current one) raised by level. Repeating it changes nothing. */
export function bumpPlan(recorded, base, id, level) {
  const from = validSemver(base?.plugins?.[id]?.version) ?? recorded.plugins[id].version;
  return { ...recorded, plugins: { ...recorded.plugins, [id]: { ...recorded.plugins[id], version: bumpVersion(from, level) } } };
}

export const versionsText = (versions) => `${JSON.stringify(versions, null, 2)}\n`;

const read = (folder, file) => readFileSync(new URL(`${folder}/${file}`, root), "utf8");
const folderIds = () => Object.fromEntries(PLUGINS.map((folder) => [JSON.parse(read(folder, "manifest.json")).id, folder]));

/** versions.json as recorded at git ref, or null when the ref or file is missing. */
export function versionsAt(ref) {
  try { return JSON.parse(execFileSync("git", ["show", `${ref}:shared/versions.json`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { return null; }
}

/** Writes the planned files and versions.json; with check, writes nothing and returns the problems. */
export function apply(versions, { check = false, latest } = {}) {
  let recordedText = "";
  try { recordedText = readFileSync(VERSIONS_FILE, "utf8"); } catch {}
  const problems = [];
  for (const folder of PLUGINS) if (!ownStyles(folder) && syncSource(read(folder, "plugin.js")).problem === "no BUZZ_COMPONENT_CSS block") problems.push(`${folder}/plugin.js: no BUZZ_COMPONENT_CSS block`);
  if (problems.length) return problems;
  const next = plan(read, versions, block(), latest);
  for (const folder of PLUGINS) {
    if (next.files[folder] === read(folder, "plugin.js")) continue;
    if (check) problems.push(`${folder}/plugin.js: stale shared styles or version stamp (run npm run sync)`);
    else writeFileSync(new URL(`${folder}/plugin.js`, root), next.files[folder]);
  }
  if (versionsText(next.versions) !== recordedText) {
    if (check) problems.push("shared/versions.json: stale hashes (run npm run sync)");
    else writeFileSync(VERSIONS_FILE, versionsText(next.versions));
  }
  return { problems, versions: next.versions };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes("--check");
  const baseAt = process.argv.indexOf("--base");
  const baseRef = baseAt > 0 ? process.argv[baseAt + 1] : "origin/main";
  const recorded = JSON.parse(readFileSync(VERSIONS_FILE, "utf8"));
  // The standard's copies first (scripts/standard.mjs): the build reads them.
  const base = fileURLToPath(root);
  const standard = adoptedFolders(PLUGINS).flatMap((folder) => (check ? standardProblems : syncStandard)(join(base, folder), folder));
  const built = await buildAll(BUILT, { check, versions: recorded });
  const result = apply(recorded, { check });
  const problems = [...standard, ...built, ...(Array.isArray(result) ? result : result.problems)];
  // Each adopted plugin's folder, exported by itself, builds the same plugin.js (scripts/export-plugin.mjs).
  if (check && !problems.length) problems.push(...standalonePlugins().flatMap((folder) => standaloneProblems(folder, recorded)));
  if (check && !Array.isArray(result)) {
    const base = versionsAt(baseRef);
    const ids = folderIds();
    if (base) problems.push(...versionProblems(base, result.versions, (id) => ids[id] ?? id));
    else console.log(`No shared/versions.json at ${baseRef}: version bumps not checked.`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(check ? `Generated blocks, hashes and versions are current; the standard's copies are current and ${standalonePlugins().join(", ") || "no plugin"} stand${standalonePlugins().length === 1 ? "s" : ""} alone.` : `Copied the standard into ${adoptedFolders(PLUGINS).join(", ") || "no plugin"}; built ${BUILT.join(", ") || "no TypeScript plugins"}; embedded shared/buzz-components.css and version stamps in every plugin.`);
}
