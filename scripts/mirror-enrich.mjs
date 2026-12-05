#!/usr/bin/env node
// enrich/ is a copy of Enrich Layer's own repository, the only place Enrich is edited. The team policy keeps
// installing it from this repository's enrich/ folder because Buzz moves an installed plugin to a new pin only
// within the repository it came from: an entry naming another repository leaves existing installs where they are.
//   node scripts/mirror-enrich.mjs [commit]   copy manifest.json, plugin.js and LICENSE at commit (default: that
//        repository's main) into enrich/, record the version and hash in shared/versions.json, and print
//        "<version> <commit>". The managed-policy workflow runs it on the enrich-layer-updated dispatch.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { apply, mirroredVersion } from "./sync-buzz-components.mjs";

export const ENRICH_REPOSITORY = "https://github.com/enrichlayer/Enrich-Layer-Buzz-Plugin.git";
export const ENRICH_FILES = ["manifest.json", "plugin.js", "LICENSE"];
const RAW = "https://raw.githubusercontent.com/enrichlayer/Enrich-Layer-Buzz-Plugin";
const root = new URL("../", import.meta.url);

/** The commit refs/heads/main names in ENRICH_REPOSITORY. */
export function enrichMain() {
  const line = execFileSync("git", ["ls-remote", ENRICH_REPOSITORY, "refs/heads/main"], { encoding: "utf8" }).trim();
  const commit = line.split(/\s/)[0];
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`no main branch in ${ENRICH_REPOSITORY}`);
  return commit;
}

async function fetchFile(commit, file) {
  const response = await fetch(`${RAW}/${commit}/${file}`);
  if (!response.ok) throw new Error(`${file} at ${commit}: HTTP ${response.status}`);
  return response.text();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const commit = process.argv[2] ?? enrichMain();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("commit must be 40 hex digits");
  const files = Object.fromEntries(await Promise.all(ENRICH_FILES.map(async (file) => [file, await fetchFile(commit, file)])));
  if (JSON.parse(files["manifest.json"]).id !== "enrichlayer.enrich") throw new Error("manifest.json is not enrichlayer.enrich");
  const version = mirroredVersion(files["plugin.js"]);
  if (!version) throw new Error(`plugin.js at ${commit} declares no VERSION`);
  for (const [file, text] of Object.entries(files)) writeFileSync(new URL(`enrich/${file}`, root), text);
  const result = apply(JSON.parse(readFileSync(new URL("shared/versions.json", root), "utf8")));
  if (Array.isArray(result)) throw new Error(result.join("\n"));
  console.log(`${version} ${commit}`);
}
