#!/usr/bin/env node
// Exports a plugin folder as a repository of its own: its files, with the build setup it needs to build src/ outside
// this repository (buildSetupFiles: tsconfig.json, vite.config.ts, plugin-build-config.mjs, the @buzz/author types
// tarball, package.json). publish:enrich publishes Enrich Layer with the same setup. The stand-alone check (run by
// `npm run sync:check`) exports every plugin that has adopted the standard (scripts/standard.mjs) and requires that
// no import in its src/ leaves its folder, but type-only imports of @buzz/author and React, and that the export, built
// by itself, writes the same plugin.js. It reuses this repository's node_modules instead of installing.
//   npm run export -- <folder> <dir>         write <folder>'s export into dir (made if missing; must be empty)
//   node scripts/export-plugin.mjs --check   the stand-alone check for every adopted plugin
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { LATEST_BEGIN, LATEST_END, LATEST_FILE, readVersions, sourceEntry, sourcePlugins } from "./build-plugins.mjs";
import { adopted } from "./standard.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const rootPackage = () => JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
/** The @buzz/author types tarball this repository builds with (package.json devDependencies). */
export const authorTarball = () => rootPackage().devDependencies["@buzz/author"].replace(/^file:/, "");

/**
 * A plugin export's vite.config.ts: this repository's build (plugin-build-config.mjs) from entry, its version block
 * from package.json (version, and legacyVersion for EL Hubs from before semantic versions), and, with latest, EL Hub's
 * LATEST_VERSIONS block from src/latest-versions.json, as scripts/build-plugins.mjs bannerFor writes them.
 */
export function viteConfigText({ entry, latest = false }) {
  const latestLines = latest
    ? `const latest = JSON.parse(readFileSync(new URL(${JSON.stringify(LATEST_FILE)}, import.meta.url), "utf8"));\n` +
      `const sorted = Object.fromEntries(Object.entries(latest).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));\n` +
      // The marker lines are written as JSON strings: LATEST_BEGIN holds backticks, which would end a template literal.
      `const banner = versionBlock(id, version, legacyVersion) + "\\n" + ${JSON.stringify(LATEST_BEGIN)} + "\\nexport const LATEST_VERSIONS = " + JSON.stringify(sorted) + ";\\n" + ${JSON.stringify(LATEST_END)};\n`
    : `const banner = versionBlock(id, version, legacyVersion);\n`;
  return `// Builds src/ into plugin.js exactly as the buzz-plugins repository does (plugin-build-config.mjs, copied from it).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { pluginViteConfig, versionBlock } from "./plugin-build-config.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const { version, legacyVersion } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));
const { id } = JSON.parse(readFileSync(new URL("manifest.json", import.meta.url), "utf8"));
${latestLines}export default defineConfig(pluginViteConfig({ root, entry: ${JSON.stringify(entry)}, banner }));
`;
}

/**
 * { path: text or bytes }: the build setup a plugin needs to build src/ outside this repository, with its
 * vite.config.ts text: tsconfig.json (tsconfig.base.json's options), vite.config.ts, plugin-build-config.mjs and the
 * @buzz/author tarball.
 */
export function buildSetupFiles(viteConfig) {
  const base = JSON.parse(readFileSync(join(root, "tsconfig.base.json"), "utf8"));
  const tarball = authorTarball();
  return {
    "tsconfig.json": `${JSON.stringify({ compilerOptions: base.compilerOptions, include: ["src"] }, null, 2)}\n`,
    "vite.config.ts": viteConfig,
    "plugin-build-config.mjs": readFileSync(join(root, "scripts/plugin-build-config.mjs"), "utf8"),
    [tarball]: readFileSync(join(root, tarball)),
  };
}

/** Every file under dir but node_modules, as paths relative to it with "/" separators, sorted. */
function filesUnder(dir, prefix = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.name === "node_modules" ? []
    : entry.isDirectory() ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]).sort();
}

/** { path: text or bytes }: the plugin folder `folder` as a repository of its own. */
export function exportFiles(folder, versions = readVersions()) {
  const dir = join(root, folder);
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const recorded = versions.plugins?.[manifest.id] ?? {};
  const files = {};
  for (const file of filesUnder(dir)) if (file !== "tsconfig.json") files[file] = readFileSync(join(dir, file));
  if (!files.LICENSE) files.LICENSE = readFileSync(join(root, "LICENSE"));
  const dev = rootPackage().devDependencies;
  const pkg = {
    name: folder,
    version: recorded.version ?? "1.0.0",
    ...(Number.isInteger(recorded.legacy) ? { legacyVersion: recorded.legacy } : {}),
    private: true,
    type: "module",
    description: `${manifest.name} for Buzz. src/ is the source; npm run build writes plugin.js (committed), which Buzz loads.`,
    scripts: { build: "tsc && vite build", typecheck: "tsc", test: "node --test" },
    devDependencies: dev,
  };
  const entry = sourceEntry(dir);
  return {
    ...files,
    ...buildSetupFiles(viteConfigText({ entry, latest: existsSync(join(dir, LATEST_FILE)) })),
    "package.json": `${JSON.stringify(pkg, null, 2)}\n`,
  };
}

/** Writes the export of `folder` into target (absolute), which must be missing or empty. */
export function writeExport(folder, target, versions = readVersions()) {
  if (existsSync(target) && readdirSync(target).length) throw new Error(`${target} is not empty`);
  for (const [file, content] of Object.entries(exportFiles(folder, versions))) {
    mkdirSync(dirname(join(target, file)), { recursive: true });
    writeFileSync(join(target, file), content);
  }
}

/** The import specifiers of a source text, each with whether it imports types only. */
export function importsOf(text) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
  const found = [];
  for (const m of code.matchAll(/(?:^|[\s;}])(import|export)\s+(type\s+)?(?:[^;'"]*?\s+from\s*)?["']([^"']+)["']/g)) found.push({ specifier: m[3], typeOnly: Boolean(m[2]) });
  for (const m of code.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) found.push({ specifier: m[1], typeOnly: false });
  for (const m of text.matchAll(/^\/\/\/\s*<reference\s+path\s*=\s*["']([^"']+)["']/gm)) found.push({ specifier: m[1].startsWith(".") ? m[1] : `./${m[1]}`, typeOnly: true });
  return found;
}

/** Bare imports a plugin's source may have: types the root provides (the vendored SDK, React). */
const TYPE_PACKAGES = /^(?:@buzz\/author|react|react-dom)(?:\/|$)/;

/** Imports in folder's src/ that leave its folder, or import a package for more than its types. */
export function importProblems(folder) {
  const dir = join(root, folder);
  const src = join(dir, "src");
  const problems = [];
  for (const file of filesUnder(src).filter((name) => /\.(?:[cm]?[jt]sx?)$/.test(name))) {
    for (const { specifier, typeOnly } of importsOf(readFileSync(join(src, file), "utf8"))) {
      const label = `${folder}/src/${file}: imports "${specifier}"`;
      if (specifier.startsWith(".")) {
        const target = resolve(dirname(join(src, file)), specifier.replace(/\?.*$/, ""));
        if (relative(dir, target).startsWith(`..${sep}`) || relative(dir, target) === "..") problems.push(`${label}, outside ${folder}/ (carry a copy: docs/adopting-the-standard.md)`);
      } else if (!TYPE_PACKAGES.test(specifier) || !typeOnly) {
        problems.push(`${label}: a plugin imports only types from @buzz/author and React, and nothing else from outside its folder`);
      }
    }
  }
  return problems;
}

/** Where the stand-alone check exports a plugin: inside this repository (git ignores it), so its node_modules resolve. */
export const CHECK_DIR = ".export-check";

/**
 * The stand-alone check for folder: importProblems, then its export typechecked and built by itself, from its own
 * folder, as `npm run build` there does; a problem when its plugin.js differs from folder/plugin.js.
 */
export function standaloneProblems(folder, versions = readVersions()) {
  const problems = importProblems(folder);
  if (problems.length) return problems;
  const target = join(root, CHECK_DIR, folder);
  rmSync(target, { recursive: true, force: true });
  writeExport(folder, target, versions);
  try {
    execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", join(target, "tsconfig.json")], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [join(root, "node_modules/vite/bin/vite.js"), "build", "--logLevel", "error"], { cwd: target, stdio: "pipe" });
  } catch (e) {
    return [`${folder}: its export does not build by itself (npm run export -- ${folder} <dir>, then npm run build there):\n${e.stdout ?? ""}${e.stderr ?? ""}`];
  }
  if (readFileSync(join(target, "plugin.js"), "utf8") !== readFileSync(join(root, folder, "plugin.js"), "utf8"))
    problems.push(`${folder}: its export, built by itself, writes a plugin.js that differs from ${folder}/plugin.js`);
  else {
    rmSync(target, { recursive: true, force: true });
    if (!readdirSync(join(root, CHECK_DIR)).length) rmSync(join(root, CHECK_DIR), { recursive: true });
  }
  return problems;
}

/** The plugins the stand-alone check covers: every plugin built from src/ that has adopted the standard. */
export const standalonePlugins = () => sourcePlugins().filter((folder) => adopted(join(root, folder)));

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--check")) {
    const folders = standalonePlugins();
    const problems = folders.flatMap((folder) => standaloneProblems(folder));
    if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
    console.log(`Stand alone: ${folders.join(", ") || "no plugin has adopted the standard yet"}.`);
  } else {
    const [folder, dir] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
    if (!folder || !dir || !existsSync(join(root, folder, "manifest.json")) || !sourceEntry(join(root, folder))) {
      console.error("Usage: npm run export -- <plugin folder built from src/> <empty or new directory>");
      process.exit(1);
    }
    writeExport(folder, resolve(process.env.INIT_CWD ?? process.cwd(), dir));
    console.log(`Exported ${folder}/ to ${dir}. There: npm install, then npm run build rebuilds plugin.js byte for byte.`);
  }
}
