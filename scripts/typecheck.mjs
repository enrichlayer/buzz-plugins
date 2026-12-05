#!/usr/bin/env node
// Typechecks every plugin written in TypeScript (scripts/build-plugins.mjs finds them) with `tsc -p <folder>`, against
// its tsconfig.json, which must extend ../tsconfig.base.json and loosen none of its checks, and refuses @ts-nocheck,
// @ts-ignore, @ts-expect-error and `any` as a type in src (docs/converting-a-plugin.md, Rules). template/ too.
//   node scripts/typecheck.mjs [folder ...]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

/** Escapes from the checks in one source file's text: @ts-nocheck/-ignore/-expect-error, and `any` as a type. */
export function escapeProblems(file, text) {
  const problems = [];
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  if (/@ts-(?:nocheck|ignore|expect-error)\b/.test(text)) problems.push(`${file}: @ts-nocheck, @ts-ignore or @ts-expect-error`);
  if (/(?::\s*any\b|\bas any\b|<any\b|\bany\[\]|,\s*any>)/.test(code)) problems.push(`${file}: \`any\` as a type`);
  return problems;
}

/** escapeProblems for every .ts/.tsx file under <folder>/src. */
export function sourceEscapes(folder) {
  const dir = join(root, folder, "src");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true }).filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => escapeProblems(`${folder}/src/${file}`, readFileSync(join(dir, file), "utf8")));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const folders = named.length ? named : [...sourcePlugins(), "template"];
  const tsc = join(root, "node_modules/.bin/tsc");
  let failed = false;
  for (const folder of folders) {
    const file = join(root, folder, "tsconfig.json");
    const problems = [...(existsSync(file) ? tsconfigProblems(folder, readFileSync(file, "utf8")) : [`${folder}/tsconfig.json is missing`]), ...sourceEscapes(folder)];
    try { if (existsSync(file)) execFileSync(tsc, ["-p", file], { cwd: root, stdio: "inherit" }); }
    catch { problems.push(`${folder}: tsc found type errors`); }
    if (problems.length) { failed = true; console.error(problems.join("\n")); }
    else console.log(`${folder}: types check.`);
  }
  if (failed) process.exit(1);
}
