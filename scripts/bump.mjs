#!/usr/bin/env node
// Raises one plugin's version for the next release (VERSIONING.md):
//   npm run bump -- <folder> patch|minor|major
// The new version is the last release's (shared/versions.json at origin/main) raised by one level, so running it
// again, or with another level, on the same branch never bumps twice. Bumping EL Hub (folder hub) also refreshes
// its LATEST_VERSIONS table from shared/versions.json; no other plugin's bump touches EL Hub.
import { readFileSync } from "node:fs";
import { BUMP_LEVELS, HUB, MIRRORED, PLUGINS, apply, bumpPlan, latestTable, versionsAt } from "./sync-buzz-components.mjs";

const [folder, level] = process.argv.slice(2);
if (MIRRORED.includes(folder)) {
  console.error(`${folder} is a copy of its own repository (scripts/mirror-enrich.mjs): bump its VERSION there.`);
  process.exit(1);
}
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
console.log(`${id}: v${recorded.plugins[id].version} → v${next.plugins[id].version}`);
