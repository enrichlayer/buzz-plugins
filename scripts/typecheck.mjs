#!/usr/bin/env node
// Typechecks every plugin written in TypeScript (scripts/build-plugins.mjs finds them) with `tsc -p <folder>`, against
// its tsconfig.json, which must extend ../tsconfig.base.json and loosen none of its checks, and refuses @ts-nocheck,
// @ts-ignore, @ts-expect-error, `any` as a type and non-null assertions in src (docs/converting-a-plugin.md, Rules), and, in a plugin that
// has adopted the standard, widened built-in typings (typingProblems). template/ too. A plugin's tests in TypeScript
// (<folder>/test/*.ts) get the same checks with `tsc -p <folder>/test` (testProblems; docs/converting-a-plugin.md, Tests
// in TypeScript); tests still in .mjs are not typechecked.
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

/**
 * Escapes from the checks in one source file's text: @ts-nocheck/-ignore/-expect-error, `any` as a type, and non-null
 * assertions (`value!.field`, `list[0]!`), found in the code with its comments, strings and regular expressions left out.
 */
export function escapeProblems(file, text) {
  const problems = [];
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  if (/@ts-(?:nocheck|ignore|expect-error)\b/.test(text)) problems.push(`${file}: @ts-nocheck, @ts-ignore or @ts-expect-error`);
  if (/(?::\s*any\b|\bas any\b|<any\b|\bany\[\]|,\s*any>)/.test(code)) problems.push(`${file}: \`any\` as a type`);
  const bare = code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""').replace(/\/(?:[^/\\\n*]|\\.)(?:[^/\\\n]|\\.)*\/[dgimsuvy]*/g, "/r/");
  if (/[\w$)\]]!(?=[.[),;:\s}])/.test(bare)) problems.push(`${file}: a non-null assertion (\`!\`); check the value instead`);
  return problems;
}

/** escapeProblems for every .ts/.tsx file under <folder>/src. */
export function sourceEscapes(folder) {
  const dir = join(root, folder, "src");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true }).filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => escapeProblems(`${folder}/src/${file}`, readFileSync(join(dir, file), "utf8")));
}

/** Text without comments, and with each wildcard `declare module "*..." { ... }` block (such as "*?raw") removed. */
function withoutModuleDeclarations(text) {
  let code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  for (let m; (m = /declare\s+module\s+["'][^"']*\*[^"']*["']\s*\{/.exec(code)); ) {
    let depth = 0;
    let end = m.index + m[0].length - 1;
    for (; end < code.length; end++) {
      if (code[end] === "{") depth++;
      else if (code[end] === "}" && --depth === 0) break;
    }
    code = code.slice(0, m.index) + code.slice(end + 1);
  }
  return code;
}

/**
 * For a plugin that has adopted the standard (scripts/standard.mjs): no widened built-in typings. Its src/standard/
 * lib.d.ts holds the only library typings it gets (stricter ones); outside src/standard/, no file augments the
 * globals (`declare global`) or a package's types (`declare module "<package>"`), and a global .d.ts (one without import or
 * export) may only declare wildcard modules, such as `*?raw` (docs/adopting-the-standard.md, Typings).
 */
export function typingProblems(folder, base = root) {
  const dir = join(base, folder, "src");
  if (!existsSync(join(dir, "standard"))) return [];
  const problems = [];
  for (const file of readdirSync(dir, { recursive: true }).map((f) => f.split("\\").join("/")).sort().filter((f) => /\.(?:d\.ts|tsx?)$/.test(f) && !f.startsWith("standard/"))) {
    const text = readFileSync(join(dir, file), "utf8");
    const code = withoutModuleDeclarations(text);
    if (/\bdeclare\s+module\s+["']/.test(code)) problems.push(`${folder}/src/${file}: declares a module that is not a wildcard such as "*?raw" (augmenting a package's types widens them; read the value as unknown and narrow it)`);
    else if (/\bdeclare\s+global\b/.test(code)) problems.push(`${folder}/src/${file}: declare global (the standard's lib.d.ts holds the plugin's library typings; narrow the value in the code instead)`);
    else if (file.endsWith(".d.ts") && !/^\s*(?:import|export)\b/m.test(code) && code.trim()) problems.push(`${folder}/src/${file}: declares more than modules (a plugin's own global typings may only add module declarations such as "*?raw")`);
  }
  return problems;
}

/** A plugin's test/tsconfig.json, exactly: tsconfig.test.json's settings, for its tests and the source they type from. */
export const TEST_TSCONFIG = { extends: "../../tsconfig.test.json", include: [".", "../src"] };

/**
 * Problems with a plugin's tests in TypeScript (<folder>/test, fixtures included): each .ts file's escapes
 * (escapeProblems), no typings of their own (no .d.ts, `declare global` or `declare module`: a test types what it reads
 * where it reads it), no .tsx (Node cannot run JSX), and test/tsconfig.json exactly TEST_TSCONFIG when there is any.
 */
export function testProblems(folder, base = root) {
  const dir = join(base, folder, "test");
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir, { recursive: true }).map((f) => f.split("\\").join("/")).sort().filter((f) => /\.(?:[cm]?ts|tsx)$/.test(f));
  const problems = [];
  const config = join(dir, "tsconfig.json");
  if (existsSync(config)) {
    let parsed;
    try { parsed = JSON.parse(readFileSync(config, "utf8")); } catch (e) { parsed = e.message; }
    if (JSON.stringify(parsed) !== JSON.stringify(TEST_TSCONFIG)) problems.push(`${folder}/test/tsconfig.json: must be exactly ${JSON.stringify(TEST_TSCONFIG)}`);
  } else if (files.length) problems.push(`${folder}/test/tsconfig.json is missing (its tests in TypeScript are not typechecked without it)`);
  for (const file of files) {
    const label = `${folder}/test/${file}`;
    const text = readFileSync(join(dir, file), "utf8");
    const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    problems.push(...escapeProblems(label, text));
    if (file.endsWith(".tsx")) problems.push(`${label}: .tsx (Node runs tests by stripping types and cannot run JSX; use React.createElement)`);
    if (file.endsWith(".d.ts") || /\bdeclare\s+(?:global\b|module\s+["'])/.test(code)) problems.push(`${label}: declares typings (a test widens no typing; type what it reads where it reads it)`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const folders = named.length ? named : [...sourcePlugins(), "template"];
  const tsc = join(root, "node_modules/.bin/tsc");
  let failed = false;
  for (const folder of folders) {
    const file = join(root, folder, "tsconfig.json");
    const tests = join(root, folder, "test/tsconfig.json");
    const problems = [...(existsSync(file) ? tsconfigProblems(folder, readFileSync(file, "utf8")) : [`${folder}/tsconfig.json is missing`]), ...sourceEscapes(folder), ...typingProblems(folder), ...testProblems(folder)];
    try { if (existsSync(file)) execFileSync(tsc, ["-p", file], { cwd: root, stdio: "inherit" }); }
    catch { problems.push(`${folder}: tsc found type errors`); }
    try { if (existsSync(tests)) execFileSync(tsc, ["-p", tests], { cwd: root, stdio: "inherit" }); }
    catch { problems.push(`${folder}/test: tsc found type errors`); }
    if (problems.length) { failed = true; console.error(problems.join("\n")); }
    else console.log(`${folder}: types check${existsSync(tests) ? ", tests included" : ""}.`);
  }
  if (failed) process.exit(1);
}
