#!/usr/bin/env node
// Builds every plugin written in TypeScript: a top-level folder with manifest.json and src/index.ts(x) (found, never
// listed), into its committed plugin.js, with scripts/plugin-build-config.mjs. docs/converting-a-plugin.md.
//   node scripts/build-plugins.mjs [folder ...]          write <folder>/plugin.js
//   node scripts/build-plugins.mjs --check [folder ...]  write nothing; exit 1 naming each stale plugin.js
//   node scripts/build-plugins.mjs --list                 print the folders it builds, one per line (CI runs their tests)
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENTRIES, pluginViteConfig, versionBlock } from "./plugin-build-config.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

/** The source entry of a plugin folder (relative to it), or undefined when it has no src/index.ts(x). */
export const sourceEntry = (dir) => ENTRIES.find((entry) => existsSync(join(dir, entry)));

/** Top-level folders under base with a manifest.json and a TypeScript source: the plugins this script builds. */
export function sourcePlugins(base = root) {
  return readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules")
    .map((entry) => entry.name)
    .filter((folder) => existsSync(join(base, folder, "manifest.json")) && sourceEntry(join(base, folder)))
    .sort();
}

/** The version block a plugin's build starts with, from shared/versions.json (as `npm run sync` stamps it). */
export function bannerFor(dir, versions) {
  const id = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).id;
  const recorded = versions.plugins?.[id] ?? {};
  return versionBlock(id, recorded.version ?? "1.0.0", recorded.legacy);
}

/** plugin.js built from the plugin folder dir (absolute), as text; writes it too unless write is false. */
export async function buildPlugin(dir, banner, { write = false } = {}) {
  const { build } = await import("vite");
  const result = await build(pluginViteConfig({ root: dir, entry: join(dir, sourceEntry(dir)), banner, write: false }));
  const [chunk] = (Array.isArray(result) ? result[0] : result).output;
  if (write) writeFileSync(join(dir, "plugin.js"), chunk.code);
  return chunk.code;
}

/**
 * A plugin that embeds Buzz components' shared styles imports "../../shared/buzz-components.css?raw"; the build
 * refuses a stylesheet that differs from its pinned el-lander export (shared/components-source.json), as sync does.
 */
export function checkSharedStyles(dir) {
  const files = readdirSync(join(dir, "src"), { recursive: true }).filter((file) => /\.tsx?$/.test(file));
  if (!files.some((file) => readFileSync(join(dir, "src", file), "utf8").includes("shared/buzz-components.css"))) return;
  const css = readFileSync(join(root, "shared/buzz-components.css"));
  const pin = JSON.parse(readFileSync(join(root, "shared/components-source.json"), "utf8"));
  if (createHash("sha256").update(css).digest("hex") !== pin.sha256) throw new Error("Shared styles differ from the pinned el-lander export. See Updating shared styles in README.md.");
}

/** Builds each folder; with check, writes nothing and returns "<folder>/plugin.js: ..." for each one that differs. */
export async function buildAll(folders = sourcePlugins(), { check = false, versions = readVersions() } = {}) {
  const problems = [];
  for (const folder of folders) {
    const dir = join(root, folder);
    checkSharedStyles(dir);
    const code = await buildPlugin(dir, bannerFor(dir, versions), { write: !check });
    if (check && code !== readFileSync(join(dir, "plugin.js"), "utf8")) problems.push(`${folder}/plugin.js: not built from ${folder}/src (run npm run build)`);
  }
  return problems;
}

export const readVersions = () => JSON.parse(readFileSync(join(root, "shared/versions.json"), "utf8"));

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--list")) { if (sourcePlugins().length) console.log(sourcePlugins().join("\n")); process.exit(0); }
  const check = process.argv.includes("--check");
  const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const folders = named.length ? named : sourcePlugins();
  const problems = await buildAll(folders, { check });
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`${check ? "Built files are current" : "Built"}: ${folders.map((f) => `${f}/plugin.js`).join(", ") || "no TypeScript plugins"}.`);
}
