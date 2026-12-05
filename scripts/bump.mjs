#!/usr/bin/env node
// Raises one plugin's version for the next release (VERSIONING.md):
//   npm run bump -- <folder> patch|minor|major
// The new version is the last release's (shared/versions.json at origin/main) raised by one level, so running it
// again, or with another level, on the same branch never bumps twice. Bumping EL Hub (folder hub) also refreshes
// its LATEST_VERSIONS table from shared/versions.json (built from TypeScript, also its source's hub/src/latest-versions.json,
// which its build reads); no other plugin's bump touches EL Hub.
import { readFileSync, writeFileSync } from "node:fs";
import { LATEST_FILE } from "./build-plugins.mjs";
import { BUILT, BUMP_LEVELS, HUB, PLUGINS, apply, bumpPlan, latestTable, versionsAt } from "./sync-buzz-components.mjs";

const [folder, level] = process.argv.slice(2);
if (!PLUGINS.includes(folder) || !BUMP_LEVELS.includes(level)) {
  console.error(`Usage: npm run bump -- <${PLUGINS.join("|")}> <${BUMP_LEVELS.join("|")}>`);
  process.exit(1);
}
const root = new URL("../", import.meta.url);
const id = JSON.parse(readFileSync(new URL(`${folder}/manifest.json`, root), "utf8")).id;
const recorded = JSON.parse(readFileSync(new URL("shared/versions.json", root), "utf8"));
const next = bumpPlan(recorded, versionsAt(process.env.BUMP_BASE || "origin/main"), id, level);
const result = apply(next, folder === HUB ? { latest: latestTable(next) } : {});
if (Array.isArray(result)) { console.error(result.join("\n")); process.exit(1); }
if (folder === HUB && BUILT.includes(HUB)) writeFileSync(new URL(`${HUB}/${LATEST_FILE}`, root), `${JSON.stringify(latestTable(next), null, 2)}\n`);
console.log(`${id}: v${recorded.plugins[id].version} → v${next.plugins[id].version}`);
