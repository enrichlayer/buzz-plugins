#!/usr/bin/env node
// npm test: every test of this repository in one `node --test` run, stopped after TIMEOUT_MS. Tests live in a test/
// folder beside what they test (<plugin>/test/, shared/test/, scripts/test/, helpers/<helper>/test/, and test/ at the
// root for tests across plugins), as *.test.mjs or *.test.ts (run by Node's type stripping; docs/converting-a-plugin.md,
// Tests in TypeScript). A test file anywhere else fails the run, so none is silently skipped.
//   npm test                  every test
//   npm test -- <folder> ...  the tests under those folders only, such as `npm test -- alerts`
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
export const TIMEOUT_MS = 300_000;
const TEST_FILE = /\.test\.(?:mjs|ts)$/;

/** Every test file under dir (relative to base, "/" separators, sorted), skipping node_modules and dot folders. */
export function testFiles(base = root, dir = "") {
  return readdirSync(join(base, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return entry.name === "node_modules" || entry.name.startsWith(".") ? [] : testFiles(base, path);
    return TEST_FILE.test(entry.name) ? [path] : [];
  }).sort();
}

/** Test files that are not directly in a test/ folder. */
export const misplacedTests = (files) => files.filter((file) => !/(?:^|\/)test\/[^/]+$/.test(file));

if (import.meta.url === `file://${process.argv[1]}`) {
  const folders = process.argv.slice(2).map((folder) => folder.replace(/\/+$/, ""));
  const all = testFiles();
  const misplaced = misplacedTests(all);
  if (misplaced.length) {
    console.error(`Tests outside a test/ folder (move each into the test/ folder beside what it tests):\n${misplaced.map((file) => `  ${file}`).join("\n")}`);
    process.exit(1);
  }
  const files = folders.length ? all.filter((file) => folders.some((folder) => file.startsWith(`${folder}/`))) : all;
  if (!files.length) {
    console.error(`No tests under ${folders.join(", ")}.`);
    process.exit(1);
  }
  const child = spawn(process.execPath, ["--test", ...files], { cwd: root, stdio: "inherit" });
  const timer = setTimeout(() => {
    console.error(`npm test: stopped after ${TIMEOUT_MS / 1000} s.`);
    child.kill("SIGKILL");
  }, TIMEOUT_MS);
  child.on("exit", (code, signal) => {
    clearTimeout(timer);
    process.exit(signal ? 1 : (code ?? 1));
  });
}
