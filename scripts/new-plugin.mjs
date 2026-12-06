#!/usr/bin/env node
// Starts a new plugin written in TypeScript from template/ (README, Creating a new plugin):
//   npm run new-plugin -- <folder> <id> "<Name>"      e.g. npm run new-plugin -- notes enrichlayer.notes "Notes"
// Writes <folder>/manifest.json, src/index.tsx, tsconfig.json, test/ (a test in TypeScript, test/plugin.ts typing the
// built plugin.js, test/tsconfig.json) and README.md (to fill in), and the
// plugin's copy of the standard, src/standard/ (scripts/standard.mjs), then builds plugin.js. The plugin
// is not released until someone adds it on purpose: PLUGINS in scripts/sync-buzz-components.mjs (then npm run sync
// gives it a version), EL Hub's catalog, and team/managed-plugins.json (docs/converting-a-plugin.md, New plugins).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { syncStandard } from "./standard.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const TEMPLATE = join(root, "template");
/** template file → the new plugin's file. */
export const TEMPLATE_FILES = {
  "manifest.template.json": "manifest.json",
  "src/index.tsx": "src/index.tsx",
  "tsconfig.json": "tsconfig.json",
  "test/plugin.test.template.ts": "test/plugin.test.ts",
  "test/plugin.ts": "test/plugin.ts",
  "test/tsconfig.json": "test/tsconfig.json",
  "README.template.md": "README.md",
};
const FOLDER = /^[a-z][a-z0-9-]{1,40}$/;
const ID = /^[a-z0-9][a-z0-9.-]{2,100}$/;

/** Problems with the arguments; [] when a plugin can be made at base/folder. */
export function newPluginProblems(folder, id, name, base = root) {
  const problems = [];
  if (!FOLDER.test(folder ?? "")) problems.push("folder: lower-case letters, digits and dashes");
  else if (existsSync(join(base, folder))) problems.push(`${folder} already exists`);
  if (!ID.test(id ?? "")) problems.push("id: lower-case letters, digits, dots and dashes, such as enrichlayer.notes");
  if (!(typeof name === "string" && name.trim() && Buffer.byteLength(name) <= 80 && !/["\\{}]/.test(name))) problems.push("name: 1–80 bytes, no quotes, braces or backslashes");
  return problems;
}

/** Writes the plugin folder dir from template/, with {{id}} and {{name}} filled in, and its copy of the standard. */
export function writePlugin(dir, id, name) {
  for (const [from, to] of Object.entries(TEMPLATE_FILES)) {
    const text = readFileSync(join(TEMPLATE, from), "utf8").replaceAll("{{id}}", id).replaceAll("{{name}}", name);
    mkdirSync(join(dir, to, ".."), { recursive: true });
    writeFileSync(join(dir, to), text);
  }
  syncStandard(dir);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [folder, id, name] = process.argv.slice(2);
  const problems = newPluginProblems(folder, id, name);
  if (problems.length) {
    console.error(`Usage: npm run new-plugin -- <folder> <id> "<Name>"\n${problems.map((p) => `  ${p}`).join("\n")}`);
    process.exit(1);
  }
  writePlugin(join(root, folder), id, name);
  const { bannerFor, buildPlugin, readVersions } = await import("./build-plugins.mjs");
  await buildPlugin(join(root, folder), bannerFor(join(root, folder), readVersions()), { write: true });
  console.log(`Made ${folder}/ (${id}) and built ${folder}/plugin.js. Next: docs/converting-a-plugin.md, New plugins.`);
}
