#!/usr/bin/env node
// The Buzz versions EL Hub can update team plugins on (team/buzz-versions.json; one buzzodz release each).
//   node scripts/buzz-versions.mjs new FILE < releases.json
//        print a JSON array with the newest stable block/buzz-app release when it is newer than every stable
//        version in FILE, else []. releases.json: GitHub's /repos/block/buzz-app/releases list. Pre-releases,
//        drafts and anything that is not a plain vX.Y.Z tag are ignored.
//   node scripts/buzz-versions.mjs add FILE VERSION
//        put VERSION first in FILE (no-op when listed)
//   node scripts/buzz-versions.mjs catalog VERSION...
//        print buzz-versions.json for the policy release: { supported: [VERSION...], stable: newest stable }
// The buzzodz workflow runs these hourly and on every build; EL Hub shows `stable` to people on a Buzz
// without a buzzodz release.
import { readFileSync, writeFileSync } from "node:fs";

export const isStable = (v) => typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v);
const ANY = /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/;

/** Compares two stable versions numerically: negative, 0 or positive. */
export function compareStable(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** The newest stable release (as "X.Y.Z") newer than every stable version listed, or null. */
export function newStableRelease(releases, listed) {
  const stable = (Array.isArray(releases) ? releases : [])
    .filter((r) => r && r.draft === false && r.prerelease === false && typeof r.tag_name === "string" && /^v\d+\.\d+\.\d+$/.test(r.tag_name))
    .map((r) => r.tag_name.slice(1))
    .sort(compareStable);
  const newest = stable.at(-1);
  if (!newest) return null;
  const known = listed.filter(isStable).sort(compareStable).at(-1);
  return !known || compareStable(newest, known) > 0 ? newest : null;
}

/** The list with version first (unchanged when it is already listed). */
export function addVersion(list, version) {
  if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
  return list.includes(version) ? list : [version, ...list];
}

/** buzz-versions.json: the versions given (those with a published buzzodz) and the newest stable one. */
export function catalog(versions) {
  const supported = [...new Set(versions)].filter((v) => ANY.test(v));
  return { supported, stable: supported.filter(isStable).sort(compareStable).at(-1) ?? null };
}

const readList = (file) => {
  const list = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(list) || !list.every((v) => typeof v === "string" && ANY.test(v))) throw new Error(`${file}: not a list of Buzz versions`);
  return list;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const [command, ...rest] = process.argv.slice(2);
  try {
    if (command === "new" && rest.length === 1) {
      const found = newStableRelease(JSON.parse(readFileSync(0, "utf8")), readList(rest[0]));
      console.log(JSON.stringify(found ? [found] : []));
    } else if (command === "add" && rest.length === 2) {
      writeFileSync(rest[0], `${JSON.stringify(addVersion(readList(rest[0]), rest[1]), null, 2)}\n`);
    } else if (command === "catalog") {
      console.log(JSON.stringify(catalog(rest)));
    } else {
      throw new Error("Usage: buzz-versions.mjs new FILE < releases.json | add FILE VERSION | catalog VERSION...");
    }
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(1);
  }
}
