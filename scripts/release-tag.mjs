#!/usr/bin/env node
// Tags a release: an annotated git tag r<N>, N being the release counter in shared/versions.json (npm run
// sync raises it whenever any plugin version changed), with every plugin's version in the message.
// Tags record what shipped; installs still use main (Buzz never updates a tag-pinned install). Refuses while
// versions are stale or a plugin's host access changed without an acknowledgement (managed-policy host-check).
//   npm run release:tag              create r<N> on HEAD and push it to origin
//   npm run release:tag -- --no-push create it locally only
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const fail = (message) => { console.error(message); process.exit(1); };

/** "Release r3" and one "<id> v<version>" line per plugin. */
export function tagMessage(versions) {
  const lines = Object.entries(versions.plugins ?? {}).map(([id, v]) => `${id} v${v.version}`);
  return `Release r${versions.release}\n\nPlugin versions:\n${lines.join("\n")}\n\nInstall from main, not from this tag: Buzz never updates a tag-pinned install.\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const push = !process.argv.includes("--no-push");
  try { execFileSync(process.execPath, ["scripts/sync-buzz-components.mjs", "--check"], { cwd: root, stdio: "inherit" }); } catch { fail("Versions are stale: run npm run sync and commit first."); }
  if (git("status", "--porcelain")) fail("Commit or stash your changes first: the tag must name a committed state.");
  // A plugin whose host access changed since the published policy needs every teammate's one-time review.
  try { execFileSync(process.execPath, ["scripts/managed-policy.mjs", "host-check"], { cwd: root, stdio: "inherit" }); } catch { fail("Host access changed without an acknowledgement in team/host-changes.json (see above)."); }
  const versions = JSON.parse(readFileSync(new URL("shared/versions.json", root), "utf8"));
  if (!Number.isInteger(versions.release) || versions.release < 1) fail("shared/versions.json has no release number.");
  const tag = `r${versions.release}`;
  const head = git("rev-parse", "HEAD");
  let existing = "";
  try { existing = git("rev-parse", `${tag}^{commit}`); } catch {}
  if (existing && existing !== head) fail(`${tag} already names ${existing.slice(0, 7)}; no plugin version changed since. Nothing to tag.`);
  if (!existing) git("tag", "-a", tag, "-m", tagMessage(versions));
  if (push) git("push", "origin", tag);
  console.log(`${existing ? "Already tagged" : "Tagged"} ${tag} at ${head.slice(0, 7)}${push ? " and pushed it" : " (not pushed)"}.`);
}
