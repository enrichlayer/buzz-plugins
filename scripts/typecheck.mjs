#!/usr/bin/env node
// Typechecks every plugin written in TypeScript (scripts/build-plugins.mjs finds them) with `tsc -p <folder>`, against
// its tsconfig.json, which must extend ../tsconfig.base.json and loosen none of its checks (docs/converting-a-plugin.md).
//   node scripts/typecheck.mjs [folder ...]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sourcePlugins } from "./build-plugins.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

/** Problems with a plugin's tsconfig.json text: it must extend the base and set no compiler option of its own. */
export function tsconfigProblems(folder, text) {
  let config;
  try { config = JSON.parse(text); } catch (e) { return [`${folder}/tsconfig.json: ${e.message}`]; }
  const problems = [];
  if (config.extends !== "../tsconfig.base.json") problems.push(`${folder}/tsconfig.json: must extend ../tsconfig.base.json`);
  if (config.compilerOptions && Object.keys(config.compilerOptions).length) problems.push(`${folder}/tsconfig.json: sets compilerOptions (${Object.keys(config.compilerOptions).join(", ")}); the base's checks apply to every plugin`);
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const folders = named.length ? named : [...sourcePlugins(), "template"];
  const tsc = join(root, "node_modules/.bin/tsc");
  let failed = false;
  for (const folder of folders) {
    const file = join(root, folder, "tsconfig.json");
    const problems = existsSync(file) ? tsconfigProblems(folder, readFileSync(file, "utf8")) : [`${folder}/tsconfig.json is missing`];
    try { if (!problems.length) execFileSync(tsc, ["-p", file], { cwd: root, stdio: "inherit" }); }
    catch { problems.push(`${folder}: tsc found type errors`); }
    if (problems.length) { failed = true; console.error(problems.join("\n")); }
    else console.log(`${folder}: types check.`);
  }
  if (failed) process.exit(1);
}
