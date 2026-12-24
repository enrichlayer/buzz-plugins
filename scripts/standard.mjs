// The standard: the source every plugin shares, kept once in shared/standard/ and COPIED into each plugin that adopts
// it, as <folder>/src/standard/, so every plugin folder builds on its own (docs/adopting-the-standard.md). A plugin
// adopts it by having src/standard/; it lists the optional modules it carries in src/standard.json
// ({ "optional": ["markdown-parser"] }; no file: none). `npm run sync` writes the copies and `npm run sync:check`
// refuses a copy that differs from its source, a file in src/standard/ the standard no longer has, and an optional
// module that is unknown or misses a module it needs. A plugin carrying buzz-components can name its root selector
// ({ "optional": ["buzz-components"], "buzzComponentsRoot": "[data-el-plugin=\"notes\"]" }): its copy of the
// stylesheet is then scoped to that root (scripts/scope-css.mjs), so the shared rules style none of another plugin's
// elements.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { rootProblems, scopeCss } from "./scope-css.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
/** The canonical standard, from the repository root. */
export const STANDARD = "shared/standard";
/** Where a plugin carries its copy, from its folder; its presence is the opt-in. */
export const COPY_DIR = "src/standard";
/** The optional modules a plugin carries, from its folder. */
export const OPTIONS_FILE = "src/standard.json";
/** The files every adopted plugin carries (shared/standard/<name> → src/standard/<name>). */
export const CORE = ["README.md", "errors.ts", "host.ts", "json.ts", "lib.d.ts", "storage.ts"];
/**
 * Modules only some plugins carry: each copy's name and its source from the root, and the modules it needs.
 * buzz-components.css is the pinned el-lander export (shared/components-source.json), copied without a header so the
 * styles a plugin embeds are byte for byte the source's.
 */
export const OPTIONAL = {
  "buzz-components": { files: { "buzz-components.css": "shared/buzz-components.css" }, needs: [] },
  "choice-list": { files: { "choice-list.ts": `${STANDARD}/choice-list.ts` }, needs: [] },
  "markdown-parser": { files: { "markdown-parser.js": `${STANDARD}/markdown-parser.js`, "markdown-parser.d.ts": `${STANDARD}/markdown-parser.d.ts` }, needs: [] },
  "linear-link-urls": { files: { "linear-link-urls.ts": `${STANDARD}/linear-link-urls.ts` }, needs: [] },
  "linear-links": { files: { "linear-links.ts": `${STANDARD}/linear-links.ts` }, needs: ["markdown-parser", "linear-link-urls"] },
  "link-marks": { files: { "link-marks.ts": `${STANDARD}/link-marks.ts` }, needs: [] },
  "short-links": { files: { "short-links.ts": `${STANDARD}/short-links.ts` }, needs: ["link-marks", "linear-link-urls"] },
  "shared-slots": { files: { "shared-slots.ts": `${STANDARD}/shared-slots.ts` }, needs: [] },
};

/**
 * The sections of every adopted plugin's README.md, in order (template/README.template.md; shared/test/plugin-readme.test.mjs).
 * Buzz installs README.md with the plugin (block/buzz-app v1.0.12-preview.5 crates/plugin-manager/src/imports.rs:453, MAX_README_BYTES in lib.rs:27: at most 256 KB).
 */
export const README_SECTIONS = ["What it does", "How to use it", "Settings", "Access it asks for", "What it stores and shares", "Development", "Standard files"];
/** Buzz's limit on a plugin's README.md, in bytes. */
export const README_LIMIT = 256 * 1024;

/** Whether the plugin folder dir (absolute) has adopted the standard. */
export const adopted = (dir) => existsSync(join(dir, COPY_DIR));

/** The generated first line of a copy, by its kind; none for a stylesheet (it is embedded as it is). */
export function header(name, source) {
  const note = `Copied from ${source} by \`npm run sync\`: edit it there, then run \`npm run sync\`.`;
  if (name.endsWith(".css")) return "";
  if (name.endsWith(".md")) return `<!-- ${note} -->\n`;
  return `// ${note}\n`;
}

/** The key of src/standard.json naming the root selector a plugin's copy of buzz-components.css is scoped to. */
export const COMPONENTS_ROOT = "buzzComponentsRoot";

/**
 * { modules, componentsRoot, problems }: the optional modules dir's src/standard.json lists, the root selector it
 * scopes buzz-components.css to (undefined: not scoped), and what is wrong with the file.
 */
export function optionalModules(dir, label = dir) {
  const file = join(dir, OPTIONS_FILE);
  if (!existsSync(file)) return { modules: [], problems: [] };
  let options;
  try { options = JSON.parse(readFileSync(file, "utf8")); } catch (e) { return { modules: [], problems: [`${label}/${OPTIONS_FILE}: ${e.message}`] }; }
  const modules = Array.isArray(options?.optional) ? options.optional : [];
  const problems = [];
  if (!Array.isArray(options?.optional) || Object.keys(options).some((key) => key !== "optional" && key !== COMPONENTS_ROOT)) problems.push(`${label}/${OPTIONS_FILE}: must be { "optional": [module, ...] }, with "${COMPONENTS_ROOT}": "<root selector>" when it carries buzz-components`);
  const componentsRoot = options?.[COMPONENTS_ROOT];
  if (componentsRoot !== undefined) {
    if (!modules.includes("buzz-components")) problems.push(`${label}/${OPTIONS_FILE}: "${COMPONENTS_ROOT}" scopes buzz-components, which it does not list`);
    for (const problem of rootProblems(componentsRoot)) problems.push(`${label}/${OPTIONS_FILE}: "${COMPONENTS_ROOT}" ${problem}`);
  }
  for (const module of modules) {
    if (!Object.hasOwn(OPTIONAL, module)) problems.push(`${label}/${OPTIONS_FILE}: no optional module "${module}" (there are ${Object.keys(OPTIONAL).join(", ")})`);
    else for (const need of OPTIONAL[module].needs) if (!modules.includes(need)) problems.push(`${label}/${OPTIONS_FILE}: "${module}" needs "${need}" too`);
  }
  const scoped = componentsRoot !== undefined && modules.includes("buzz-components") && !rootProblems(componentsRoot).length;
  return { modules: modules.filter((module) => Object.hasOwn(OPTIONAL, module)), componentsRoot: scoped ? componentsRoot : undefined, problems };
}

/** A copy's text from its source's: buzz-components.css scoped to componentsRoot when the plugin names one. */
export const copyText = (name, source, text, componentsRoot) =>
  header(name, source) + (name === "buzz-components.css" && componentsRoot !== undefined ? scopeCss(text, componentsRoot) : text);

/** { copies: { name: text }, problems }: what dir's src/standard/ must hold, each copy with its header. */
export function expectedCopies(dir, label = dir, base = root) {
  const { modules, componentsRoot, problems } = optionalModules(dir, label);
  const sources = Object.fromEntries(CORE.map((name) => [name, `${STANDARD}/${name}`]));
  for (const module of modules) Object.assign(sources, OPTIONAL[module].files);
  const copies = Object.fromEntries(Object.entries(sources).map(([name, source]) => [name, copyText(name, source, readFileSync(join(base, source), "utf8"), componentsRoot)]));
  return { copies, problems };
}

/** Every file under dir, as paths relative to it with "/" separators. */
const filesUnder = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1).split("\\").join("/")).sort();

/** Problems with dir's copy of the standard: a stale or missing copy, a file the standard does not have, a bad list. */
export function standardProblems(dir, label = dir) {
  const { copies, problems } = expectedCopies(dir, label);
  const copyDir = join(dir, COPY_DIR);
  for (const [name, text] of Object.entries(copies)) {
    const path = join(copyDir, name);
    if (!existsSync(path)) problems.push(`${label}/${COPY_DIR}/${name}: missing (run npm run sync)`);
    else if (readFileSync(path, "utf8") !== text) problems.push(`${label}/${COPY_DIR}/${name}: differs from its source (edit the source, then run npm run sync)`);
  }
  for (const name of filesUnder(copyDir)) if (!Object.hasOwn(copies, name)) problems.push(`${label}/${COPY_DIR}/${name}: not a file of the standard${existsSync(join(root, STANDARD, name)) ? " this plugin lists" : ""} (run npm run sync to remove it)`);
  return problems;
}

/** Writes dir's copy of the standard and removes what it should not hold; returns the problems with its list. */
export function syncStandard(dir, label = dir) {
  const { copies, problems } = expectedCopies(dir, label);
  const copyDir = join(dir, COPY_DIR);
  mkdirSync(copyDir, { recursive: true });
  for (const [name, text] of Object.entries(copies)) {
    const path = join(copyDir, name);
    if (!existsSync(path) || readFileSync(path, "utf8") !== text) writeFileSync(path, text);
  }
  for (const name of filesUnder(copyDir)) if (!Object.hasOwn(copies, name)) rmSync(join(copyDir, name));
  return problems;
}

/** The folders (of the given ones) that have adopted the standard, with template/, which new plugins start from. */
export const adoptedFolders = (folders) => [...folders, "template"].filter((folder) => adopted(join(root, folder)));
