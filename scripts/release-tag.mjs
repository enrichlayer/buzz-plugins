#!/usr/bin/env node
// Tags each plugin version not tagged yet: an annotated git tag <folder>/v<version> (VERSIONING.md).
// Tags record what shipped; installs still use main (Buzz never updates a tag-pinned install). Refuses while
// versions are stale or a plugin's host access changed without an acknowledgement (managed-policy host-check).
//   npm run release:tag              create the tags on HEAD and push them to origin
//   npm run release:tag -- --no-push create them locally only
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const fail = (message) => { console.error(message); process.exit(1); };

/** [{ tag, message }] for each plugin: tag "<folder>/v<version>". folders: { id: folder }. */
export function releaseTags(versions, folders) {
  return Object.entries(versions.plugins ?? {}).filter(([id]) => folders[id]).map(([id, v]) => ({
    tag: `${folders[id]}/v${v.version}`,
    message: `${id} v${v.version}\n\nInstall from main, not from this tag: Buzz never updates a tag-pinned install.\n`,
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const push = !process.argv.includes("--no-push");
  try { execFileSync(process.execPath, ["scripts/sync-buzz-components.mjs", "--check"], { cwd: root, stdio: "inherit" }); } catch { fail("Versions are stale: run npm run sync (and npm run bump) and commit first."); }
  if (git("status", "--porcelain")) fail("Commit or stash your changes first: the tags must name a committed state.");
  try { execFileSync(process.execPath, ["scripts/managed-policy.mjs", "host-check"], { cwd: root, stdio: "inherit" }); } catch { fail("Host access changed without an acknowledgement in team/host-changes.json (see above)."); }
  const { PLUGINS } = await import("./sync-buzz-components.mjs");
  const folders = Object.fromEntries(PLUGINS.map((f) => [JSON.parse(readFileSync(new URL(`${f}/manifest.json`, root), "utf8")).id, f]));
  const versions = JSON.parse(readFileSync(new URL("shared/versions.json", root), "utf8"));
  const made = [];
  for (const { tag, message } of releaseTags(versions, folders)) {
    try { git("rev-parse", `${tag}^{commit}`); continue; } catch {}
    git("tag", "-a", tag, "-m", message);
    made.push(tag);
  }
  if (push && made.length) git("push", "origin", ...made);
  console.log(made.length ? `Tagged ${made.join(", ")}${push ? " and pushed them" : " (not pushed)"}.` : "Every plugin version is already tagged.");
}
