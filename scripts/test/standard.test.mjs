// The standard's copies (scripts/standard.mjs), the stand-alone export (scripts/export-plugin.mjs) and the rule
// against widened typings (scripts/typecheck.mjs typingProblems).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkSharedStyles, modulePathsFromFolder } from "../build-plugins.mjs";
import { scopeCss } from "../scope-css.mjs";
import { exportFiles, importsOf, importProblems } from "../export-plugin.mjs";
import { CORE, COMPONENTS_ROOT, COPY_DIR, OPTIONAL, OPTIONS_FILE, STANDARD, header, optionalModules, standardProblems, syncStandard } from "../standard.mjs";
import { escapeProblems, typingProblems } from "../typecheck.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** A throwaway folder inside the repository (git ignores .export-check/), removed after fn. */
function withFolder(fn) {
  mkdirSync(join(root, ".export-check"), { recursive: true });
  const dir = mkdtempSync(join(root, ".export-check", "test-"));
  try { return fn(dir, dir.slice(root.length)); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("every file of shared/standard is a core file or an optional module's, and every source exists", () => {
  const optionalSources = Object.values(OPTIONAL).flatMap((module) => Object.values(module.files));
  const listed = new Set([...CORE.map((name) => `${STANDARD}/${name}`), ...optionalSources]);
  for (const name of readdirSync(join(root, STANDARD))) assert.ok(listed.has(`${STANDARD}/${name}`), `${STANDARD}/${name} is in no module`);
  for (const source of listed) assert.ok(readFileSync(join(root, source)), source);
  for (const [name, module] of Object.entries(OPTIONAL)) for (const need of module.needs) assert.ok(OPTIONAL[need], `${name} needs ${need}`);
});

test("sync writes the copies with their header, the stylesheet byte for byte, and removes what the standard lacks", () => withFolder((dir, label) => {
  mkdirSync(join(dir, COPY_DIR), { recursive: true });
  writeFileSync(join(dir, OPTIONS_FILE), JSON.stringify({ optional: ["buzz-components"] }));
  writeFileSync(join(dir, COPY_DIR, "old.ts"), "export {};\n");
  assert.ok(standardProblems(dir, label).some((p) => p.endsWith("json.ts: missing (run npm run sync)")));
  assert.deepEqual(syncStandard(dir, label), []);
  assert.deepEqual(standardProblems(dir, label), []);
  assert.deepEqual(readdirSync(join(dir, COPY_DIR)).sort(), [...CORE, "buzz-components.css"].sort());
  assert.equal(readFileSync(join(dir, COPY_DIR, "json.ts"), "utf8"), header("json.ts", `${STANDARD}/json.ts`) + readFileSync(join(root, STANDARD, "json.ts"), "utf8"));
  assert.ok(readFileSync(join(dir, COPY_DIR, "json.ts"), "utf8").startsWith("// Copied from shared/standard/json.ts by `npm run sync`"));
  assert.equal(readFileSync(join(dir, COPY_DIR, "buzz-components.css"), "utf8"), readFileSync(join(root, "shared/buzz-components.css"), "utf8"));
  writeFileSync(join(dir, COPY_DIR, "json.ts"), "// edited by hand\n");
  writeFileSync(join(dir, COPY_DIR, "linear-links.ts"), "");
  assert.deepEqual(standardProblems(dir, label), [
    `${label}/${COPY_DIR}/json.ts: differs from its source (edit the source, then run npm run sync)`,
    `${label}/${COPY_DIR}/linear-links.ts: not a file of the standard this plugin lists (run npm run sync to remove it)`,
  ]);
}));

test("src/standard.json names only known modules, each with the modules it needs", () => withFolder((dir, label) => {
  mkdirSync(join(dir, COPY_DIR), { recursive: true });
  writeFileSync(join(dir, OPTIONS_FILE), JSON.stringify({ optional: ["linear-links", "markdown"] }));
  const problems = syncStandard(dir, label);
  assert.deepEqual(problems, [
    `${label}/${OPTIONS_FILE}: "linear-links" needs "markdown-parser" too`,
    `${label}/${OPTIONS_FILE}: "linear-links" needs "linear-link-urls" too`,
    `${label}/${OPTIONS_FILE}: no optional module "markdown" (there are ${Object.keys(OPTIONAL).join(", ")})`,
  ]);
}));

test("buzzComponentsRoot scopes a plugin's copy of buzz-components.css to its root, which the build accepts", () => withFolder((dir, label) => {
  const scope = '[data-el-plugin="notes"]';
  const source = readFileSync(join(root, "shared/buzz-components.css"), "utf8");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src/index.ts"), 'import css from "./standard/buzz-components.css?raw";\nexport { css };\n');
  writeFileSync(join(dir, OPTIONS_FILE), JSON.stringify({ optional: ["buzz-components"], [COMPONENTS_ROOT]: scope }));
  assert.deepEqual(syncStandard(dir, label), []);
  assert.equal(readFileSync(join(dir, COPY_DIR, "buzz-components.css"), "utf8"), scopeCss(source, scope));
  assert.deepEqual(standardProblems(dir, label), []);
  assert.doesNotThrow(() => checkSharedStyles(dir));
  writeFileSync(join(dir, COPY_DIR, "buzz-components.css"), source);
  assert.ok(standardProblems(dir, label).some((p) => p.endsWith("buzz-components.css: differs from its source (edit the source, then run npm run sync)")));
  assert.throws(() => checkSharedStyles(dir), /differ from the pinned el-lander export/);
  writeFileSync(join(dir, OPTIONS_FILE), JSON.stringify({ optional: [], [COMPONENTS_ROOT]: "a, b" }));
  assert.deepEqual(optionalModules(dir, label).problems, [
    `${label}/${OPTIONS_FILE}: "${COMPONENTS_ROOT}" scopes buzz-components, which it does not list`,
    `${label}/${OPTIONS_FILE}: "${COMPONENTS_ROOT}" "a, b" must be one selector, without a comma, braces, semicolon or comment`,
  ]);
}));

test("the stand-alone check finds every import that leaves a plugin's folder or brings in a package", () => {
  assert.deepEqual(importsOf([
    'import type { Context } from "@buzz/author";',
    'import { a } from "./a";',
    'export { b } from "../../shared/b";',
    'import css from "./standard/buzz-components.css?raw";',
    '// import { gone } from "../../commented";',
    'const lazy = () => import("../lazy");',
  ].join("\n")), [
    { specifier: "@buzz/author", typeOnly: true },
    { specifier: "./a", typeOnly: false },
    { specifier: "../../shared/b", typeOnly: false },
    { specifier: "./standard/buzz-components.css?raw", typeOnly: false },
    { specifier: "../lazy", typeOnly: false },
  ]);
  assert.deepEqual(importProblems("alerts"), []);
  withFolder((dir, label) => {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/index.ts"), 'import css from "../../shared/buzz-components.css?raw";\nimport { x } from "nostr-tools";\nimport type { ReactNode } from "react";\nexport { css, x };\n');
    assert.deepEqual(importProblems(label).map((p) => p.split(":").slice(0, 2).join(":")), [
      `${label}/src/index.ts: imports "../../shared/buzz-components.css?raw", outside ${label}/ (carry a copy`,
      `${label}/src/index.ts: imports "nostr-tools"`,
    ]);
  });
});

test("an export holds the plugin's files and its own build setup, and nothing from outside it", () => {
  const files = exportFiles("alerts");
  for (const file of ["manifest.json", "plugin.js", "README.md", "LICENSE", "src/index.ts", "src/standard/json.ts", "src/standard/buzz-components.css", "tsconfig.json", "vite.config.ts", "plugin-build-config.mjs", "package.json"]) assert.ok(files[file], file);
  assert.ok(!Object.keys(files).some((file) => file.startsWith("..") || file.startsWith("node_modules/")));
  const pkg = JSON.parse(files["package.json"]);
  assert.equal(pkg.legacyVersion, 1);
  assert.match(files["vite.config.ts"], /entry: "src\/index\.ts", banner/);
  assert.deepEqual(JSON.parse(files["tsconfig.json"]).include, ["src"]);
});

test("an adopted plugin's module headings are paths from its folder, as its export's build writes them", () => {
  const code = "// BEGIN version\n// alerts/src/standard/json.ts\nfunction a() {}\n// src/index.ts\n// other/src/x.ts\n";
  assert.equal(modulePathsFromFolder(code, join(root, "alerts"), root), "// BEGIN version\n// src/standard/json.ts\nfunction a() {}\n// src/index.ts\n// other/src/x.ts\n");
});

test("an adopted plugin widens no built-in typing: its own global typings only declare wildcard modules", () => withFolder((dir, label) => {
  mkdirSync(join(dir, "src/standard"), { recursive: true });
  writeFileSync(join(dir, "src/standard/lib.d.ts"), "interface JSON { parse(text: string): unknown }\n");
  writeFileSync(join(dir, "src/env.d.ts"), 'declare module "*?raw" {\n  const text: string;\n  export default text;\n}\n');
  writeFileSync(join(dir, "src/parser.d.ts"), "export function parse(text: string): unknown;\n");
  assert.deepEqual(typingProblems(label, root), []);
  writeFileSync(join(dir, "src/env.d.ts"), 'declare module "*?raw" { const text: string; export default text; }\ninterface Set<T> { has(value: unknown): boolean }\n');
  writeFileSync(join(dir, "src/slots.ts"), "export {};\ndeclare global { interface Window { x?: string } }\n");
  writeFileSync(join(dir, "src/host.ts"), 'export {};\ndeclare module "@buzz/author" { interface Context { extra?: string } }\n');
  assert.deepEqual(typingProblems(label, root).map((p) => p.split(":")[0]), [`${label}/src/env.d.ts`, `${label}/src/host.ts`, `${label}/src/slots.ts`]);
}));

test("typecheck refuses a non-null assertion, but not a negation, an inequality or a `!` in a string", () => {
  assert.deepEqual(escapeProblems("a.ts", "const x = a!.b;\nf(list[0]!);\n"), ["a.ts: a non-null assertion (`!`); check the value instead"]);
  assert.deepEqual(escapeProblems("b.ts", 'if (!x && a !== b) f("hi! there", /a!b/, `${a}! x`);\n'), []);
});

test("an export's vite.config.ts is valid JavaScript, with and without EL Hub's latest-versions block", async () => {
  const { viteConfigText } = await import("../export-plugin.mjs");
  const { execFileSync } = await import("node:child_process");
  const dir = mkdtempSync(join(root, "node_modules", ".vite-config-test-"));
  try {
    for (const latest of [false, true]) {
      const file = join(dir, `vite.config.${latest ? "latest" : "plain"}.mjs`);
      writeFileSync(file, viteConfigText({ entry: "src/index.ts", latest }));
      execFileSync(process.execPath, ["--check", file], { stdio: "pipe" }); // throws on a syntax error
    }
    // The block's marker lines reach the banner unchanged, backticks included.
    assert.match(viteConfigText({ entry: "src/index.ts", latest: true }), /"\/\/ BEGIN latest versions: generated by `npm run bump -- hub` from shared\/versions\.json"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
