#!/usr/bin/env node
// The Buzz versions EL Hub can update team plugins on (team/buzz-versions.json; one buzzodz release each).
//   node scripts/buzz-versions.mjs new FILE < releases.json
//        print a JSON array (newest first) of the block/buzz-app releases EL Hub should cover (wanted, below)
//        that FILE does not list yet, else []. releases.json: GitHub's /repos/block/buzz-app/releases list.
//        Drafts and anything that is not a vX.Y.Z or vX.Y.Z-<pre> tag are ignored.
//   node scripts/buzz-versions.mjs add FILE VERSION...
//        put each VERSION first in FILE (no-op when listed), then trim FILE to the kept set (keep, below)
//   node scripts/buzz-versions.mjs catalog VERSION...
//        print buzz-versions.json for the policy release: { supported: [VERSION...], stable: newest stable }
//
// The rule (README "Silent updates"). Buzz's own updater puts people on the preview channel, which gets a
// new pre-release most days, so both channels are covered:
//   wanted: the newest stable release, plus the MAX_PREVIEWS newest pre-releases newer than it.
//   keep:   FILE's KEEP_STABLE newest stable versions, plus its MAX_PREVIEWS newest previews newer than the
//           newest stable one it lists.
// Everything wanted is kept, so a trimmed version is never wanted again (no rebuild loop). Trimming a version
// only stops the workflow rebuilding and re-signing it on push; its buzzodz release stays published, so
// anyone still on it keeps silent updates.
// The buzzodz workflow runs these hourly and on every build; EL Hub shows `stable` to people on a Buzz
// without a buzzodz release.
import { readFileSync, writeFileSync } from "node:fs";

export const MAX_PREVIEWS = 6;
export const KEEP_STABLE = 2;

export const isStable = (v) => typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v);
const ANY = /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/;
const isPreview = (v) => ANY.test(v) && !isStable(v);

/** Compares two stable versions numerically: negative, 0 or positive. */
export function compareStable(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** Semver order for X.Y.Z[-pre]: a pre-release sorts before its X.Y.Z; numeric identifiers compare as numbers. */
export function compareVersions(a, b) {
  const [ca, pa] = [a.split("-")[0], a.slice(a.split("-")[0].length + 1)];
  const [cb, pb] = [b.split("-")[0], b.slice(b.split("-")[0].length + 1)];
  const core = compareStable(ca, cb);
  if (core !== 0) return core;
  if (!pa || !pb) return (pa ? -1 : 0) - (pb ? -1 : 0);
  const ia = pa.split("."), ib = pb.split(".");
  for (let i = 0; i < Math.max(ia.length, ib.length); i++) {
    if (ia[i] === undefined) return -1;
    if (ib[i] === undefined) return 1;
    const na = /^\d+$/.test(ia[i]), nb = /^\d+$/.test(ib[i]);
    if (na && nb && Number(ia[i]) !== Number(ib[i])) return Number(ia[i]) - Number(ib[i]);
    if (na !== nb) return na ? -1 : 1;
    if (!na && ia[i] !== ib[i]) return ia[i] < ib[i] ? -1 : 1;
  }
  return 0;
}

const newestFirst = (list) => [...new Set(list)].sort((a, b) => compareVersions(b, a));

/** The newest stable version and up to MAX_PREVIEWS newest previews newer than it (newest first). */
function bounded(versions, stableCount) {
  const stable = newestFirst(versions.filter(isStable)).slice(0, stableCount);
  const previews = newestFirst(versions.filter(isPreview)).filter((v) => !stable[0] || compareVersions(v, stable[0]) > 0).slice(0, MAX_PREVIEWS);
  return newestFirst([...stable, ...previews]);
}

/** The published (non-draft) block/buzz-app versions, from GitHub's releases list. */
export function upstreamVersions(releases) {
  return (Array.isArray(releases) ? releases : [])
    .filter((r) => r && r.draft === false && typeof r.tag_name === "string" && /^v/.test(r.tag_name) && ANY.test(r.tag_name.slice(1)))
    .map((r) => ({ v: r.tag_name.slice(1), pre: r.prerelease === true }))
    .filter(({ v, pre }) => !(pre && isStable(v))) // a plain X.Y.Z marked pre-release is neither channel
    .map(({ v }) => v);
}

/** The versions EL Hub should cover: the newest stable release and the newest previews after it. */
export const wantedVersions = (releases) => bounded(upstreamVersions(releases), 1);

/**
 * Wanted versions that are not listed yet (newest first): what the hourly run builds. Only versions newer
 * than every listed stable one, and only those the list keeps once they are added, so the run never builds a
 * version that record trims straight away (which would then be built again every hour).
 */
export function newReleases(releases, listed) {
  const stable = newestFirst(listed.filter(isStable))[0];
  const found = wantedVersions(releases).filter((v) => !listed.includes(v) && (!stable || compareVersions(v, stable) > 0));
  const kept = addVersions(listed, found);
  return found.filter((v) => kept.includes(v));
}

/** The listed versions the workflow keeps rebuilding (the rest keep their published release). */
export const keepVersions = (listed) => bounded(listed.filter((v) => ANY.test(v)), KEEP_STABLE);

/** The list with version first (unchanged when it is already listed). */
export function addVersion(list, version) {
  if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
  return list.includes(version) ? list : [version, ...list];
}

/** The list with each version added, trimmed to keepVersions, newest first. */
export const addVersions = (list, versions) => keepVersions(versions.reduce(addVersion, list));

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
      console.log(JSON.stringify(newReleases(JSON.parse(readFileSync(0, "utf8")), readList(rest[0]))));
    } else if (command === "add" && rest.length >= 2) {
      writeFileSync(rest[0], `${JSON.stringify(addVersions(readList(rest[0]), rest.slice(1)), null, 2)}\n`);
    } else if (command === "catalog") {
      console.log(JSON.stringify(catalog(rest)));
    } else {
      throw new Error("Usage: buzz-versions.mjs new FILE < releases.json | add FILE VERSION... | catalog VERSION...");
    }
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(1);
  }
}
