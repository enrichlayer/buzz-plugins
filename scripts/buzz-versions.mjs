#!/usr/bin/env node
// The Buzz versions EL Hub can update team plugins on (team/buzz-versions.json; one buzzodz release each).
//   node scripts/buzz-versions.mjs new FILE < releases.json
//        print a JSON array (newest first) of the block/buzz-app releases EL Hub should cover (wanted, below)
//        that are newer than every version FILE lists (new, below), else []. releases.json: GitHub's
//        /repos/block/buzz-app/releases list.
//        Drafts and anything that is not a vX.Y.Z or vX.Y.Z-<pre> tag are ignored.
//   node scripts/buzz-versions.mjs add FILE VERSION...
//        put each VERSION first in FILE (no-op when listed), then trim FILE to the kept set (keep, below)
//   node scripts/buzz-versions.mjs catalog VERSION... [--no-fallback VERSION...]
//        print buzz-versions.json for the policy release: { supported: [VERSION...], stable: newest stable,
//        noFallback: [the VERSIONs after --no-fallback], fallbackFloor: FALLBACK_FLOOR } (catalog, below)
//   node scripts/buzz-versions.mjs incomplete DIR RECIPE VERSION...
//        print a JSON array of the VERSIONs whose release buzzodz-v<VERSION> is not complete (releaseProblems,
//        below), with the reasons on stderr. DIR/<VERSION>/ holds what the workflow fetched: release.json
//        (GitHub's release, absent when there is none), SHA256SUMS, SHA256SUMS.sig and RECIPE (each absent when
//        the release lacks it). RECIPE is the hash of the build recipe the workflow builds with now. Signer:
//        BUZZ_MANAGED_PLUGINS_SIGNER (default: EL Hub's SILENT_SIGNER).
//   node scripts/buzz-versions.mjs recipe < build-job.json
//        print the build recipe hash (recipeHash, below) of the buzzodz workflow's build job, given as JSON
//        (yq -o=json '.jobs.build' .github/workflows/buzzodz.yml).
//   node scripts/buzz-versions.mjs retry FAILED.json VERSION...
//        print a JSON array of the VERSIONs to try again now (retryable, below). FAILED.json: one array per
//        failed buzzodz run of the last RETRY_WINDOW_HOURS, of the names of that run's failed jobs.
//
// The rule (README "Silent updates"). Buzz's own updater puts people on the preview channel, which gets a
// new pre-release most days, so both channels are covered:
//   wanted: the newest stable release, plus the MAX_PREVIEWS newest pre-releases newer than it.
//   new:    the wanted versions newer than the newest version FILE lists, so an older release is never
//           backfilled.
//   keep:   FILE's KEEP_STABLE newest stable versions, plus its MAX_PREVIEWS newest previews newer than the
//           newest stable one it lists.
// Everything wanted is kept, so a trimmed version is never wanted again (no rebuild loop). Trimming a version
// only stops the workflow checking it and rebuilding it when incomplete; its buzzodz release stays published, so
// anyone still on it keeps silent updates.
// The buzzodz workflow runs these hourly and on every build. EL Hub runs the newest supported buzzodz older
// than a Buzz version that has none yet (from fallbackFloor up, unless noFallback lists it), and shows `stable`
// to people on a Buzz with no usable buzzodz.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { SILENT_SIGNER, SUMS_MARKER, compareBuzzVersions, parseSums, verifyDetached } from "../hub/plugin.js";

export const MAX_PREVIEWS = 3;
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

const newestFirst = (list) => [...new Set(list)].sort((a, b) => compareBuzzVersions(b, a));

/** The newest stable version and up to MAX_PREVIEWS newest previews newer than it (newest first). */
function bounded(versions, stableCount) {
  const stable = newestFirst(versions.filter(isStable)).slice(0, stableCount);
  const previews = newestFirst(versions.filter(isPreview)).filter((v) => !stable[0] || compareBuzzVersions(v, stable[0]) > 0).slice(0, MAX_PREVIEWS);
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
 * Wanted versions newer than the newest listed one (newest first): what the hourly run builds. Never an
 * older release nobody runs any more (no backfill), and only versions the list keeps once they are added, so
 * the run never builds a version that record trims straight away (which would then be built again every hour).
 */
export function newReleases(releases, listed) {
  const newest = newestFirst(listed.filter((v) => ANY.test(v)))[0];
  const found = wantedVersions(releases).filter((v) => !newest || compareBuzzVersions(v, newest) > 0);
  const kept = addVersions(listed, found);
  return found.filter((v) => kept.includes(v));
}

/** The listed versions the workflow keeps looking after (the rest keep their published release). */
export const keepVersions = (listed) => bounded(listed.filter((v) => ANY.test(v)), KEEP_STABLE);

/** The list with version first (unchanged when it is already listed). */
export function addVersion(list, version) {
  if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
  return list.includes(version) ? list : [version, ...list];
}

/** The list with each version added, trimmed to keepVersions, newest first. */
export const addVersions = (list, versions) => keepVersions(versions.reduce(addVersion, list));

/**
 * The oldest Buzz version EL Hub may run an older buzzodz on, and the oldest buzzodz it may run there, when the
 * Buzz version has no buzzodz release yet (README "Silent updates"). Published in buzz-versions.json, so moving it
 * needs no EL Hub release.
 */
export const FALLBACK_FLOOR = "1.0.12-preview.0";

/**
 * buzz-versions.json: the versions given (those with a published buzzodz), the newest stable one, noFallback
 * (versions whose grants hash is not reviewed: EL Hub never runs an older buzzodz on them) and FALLBACK_FLOOR.
 */
export function catalog(versions, noFallback = []) {
  const supported = [...new Set(versions)].filter((v) => ANY.test(v));
  return {
    supported,
    stable: supported.filter(isStable).sort(compareStable).at(-1) ?? null,
    noFallback: [...new Set(noFallback)].filter((v) => ANY.test(v)),
    fallbackFloor: FALLBACK_FLOOR,
  };
}

/** The Mac architectures each buzzodz release has a binary for: buzzodz-<version>-<target>. */
export const TARGETS = ["aarch64-apple-darwin", "x86_64-apple-darwin"];

/**
 * Why release buzzodz-v<version> has to be built (again); [] when it is complete: both binaries, SHA256SUMS
 * signed by signer and naming each binary with the SHA-256 GitHub reports for that asset (so a half-replaced
 * release is caught), and a RECIPE asset naming recipe, the build the workflow does now. files: release
 * (GitHub's release JSON, or null when there is none) and the text of SHA256SUMS, SHA256SUMS.sig and RECIPE
 * (null when the release lacks it).
 */
export async function releaseProblems(version, files, recipe, signer = SILENT_SIGNER) {
  const { release, sums, sig, recipe: builtWith } = files;
  if (!release) return ["no release"];
  if (release.draft) return ["a draft release"];
  const assets = new Map((release.assets ?? []).map((a) => [a.name, a]));
  const binaries = TARGETS.map((t) => `buzzodz-${version}-${t}`);
  const problems = [...binaries, "SHA256SUMS", "SHA256SUMS.sig", "RECIPE"].filter((n) => !assets.has(n)).map((n) => `no ${n}`);
  if (sums != null && sig != null) {
    const check = await verifyDetached(sums, sig, SUMS_MARKER, signer);
    if (!check.ok) problems.push(`SHA256SUMS.sig: ${check.reason}`);
    const listed = parseSums(sums);
    for (const name of binaries.filter((n) => assets.has(n))) {
      if (assets.get(name).digest !== `sha256:${listed.get(name)}`) problems.push(`${name} differs from SHA256SUMS`);
    }
  }
  if (builtWith != null && builtWith.split(/\s/)[0] !== recipe) problems.push("built by another recipe");
  return problems;
}

/** A run script without its blank and comment-only lines (comments do not change the binary). */
const runCommands = (run) => run.split("\n").filter((line) => line.trim() !== "" && !line.trim().startsWith("#")).join("\n");

const canonical = (value) =>
  Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical(value[k])]))
  : value;

/**
 * RECIPE: the SHA-256 (hex) of what decides a buzzodz binary, from the workflow's build job (parsed YAML):
 * its runs-on label and its steps with id source and compile, each without its id and name, with run
 * scripts reduced to their command lines (blank and comment-only lines dropped), as JSON with sorted keys.
 * YAML comments, key order, ids, names and every other step do not count.
 */
export function recipeHash(buildJob) {
  const step = (id) => {
    const found = (buildJob?.steps ?? []).filter((s) => s?.id === id);
    if (found.length !== 1) throw new Error(`the build job needs exactly one step with id ${id}`);
    const { id: _id, name: _name, ...rest } = found[0];
    return typeof rest.run === "string" ? { ...rest, run: runCommands(rest.run) } : rest;
  };
  if (buildJob?.["runs-on"] == null) throw new Error("the build job needs runs-on");
  const parts = canonical([buildJob["runs-on"], step("source"), step("compile")]);
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

/** A version whose build or publish failed in this many runs of the last RETRY_WINDOW_HOURS waits. */
export const MAX_FAILED_RUNS = 3;
export const RETRY_WINDOW_HOURS = 24;

/**
 * The versions to try again now: those whose build or publish job failed in fewer than MAX_FAILED_RUNS of
 * failedRuns (one array per failed run, of its failed job names, e.g. "build (1.0.12, aarch64-apple-darwin)"
 * or "publish (1.0.12)"). So an unbuildable version costs at most 2 × MAX_FAILED_RUNS macOS jobs a window.
 */
export function retryable(versions, failedRuns) {
  const failedIn = (v) => failedRuns.filter((names) => names.some((name) => {
    const words = String(name).split(/[\s(),]+/).filter(Boolean);
    return (words[0] === "build" || words[0] === "publish") && words.includes(v);
  })).length;
  return versions.filter((v) => failedIn(v) < MAX_FAILED_RUNS);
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
      const at = rest.indexOf("--no-fallback");
      const [versions, noFallback] = at < 0 ? [rest, []] : [rest.slice(0, at), rest.slice(at + 1)];
      for (const version of noFallback) if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
      console.log(JSON.stringify(catalog(versions, noFallback)));
    } else if (command === "incomplete" && rest.length >= 2) {
      const [dir, recipe, ...versions] = rest;
      if (!/^[0-9a-f]{64}$/.test(recipe)) throw new Error(`not a recipe hash: ${recipe}`);
      const signer = process.env.BUZZ_MANAGED_PLUGINS_SIGNER || SILENT_SIGNER;
      const read = (version, name) => (existsSync(join(dir, version, name)) ? readFileSync(join(dir, version, name), "utf8") : null);
      const build = [];
      for (const version of versions) {
        if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
        const release = read(version, "release.json");
        const files = { release: release && JSON.parse(release), sums: read(version, "SHA256SUMS"), sig: read(version, "SHA256SUMS.sig"), recipe: read(version, "RECIPE") };
        const problems = await releaseProblems(version, files, recipe, signer);
        console.error(`buzzodz-v${version}: ${problems.length ? problems.join("; ") : "complete"}`);
        if (problems.length) build.push(version);
      }
      console.log(JSON.stringify(build));
    } else if (command === "recipe" && rest.length === 0) {
      console.log(recipeHash(JSON.parse(readFileSync(0, "utf8"))));
    } else if (command === "retry" && rest.length >= 1) {
      const [file, ...versions] = rest;
      const failedRuns = JSON.parse(readFileSync(file, "utf8"));
      if (!Array.isArray(failedRuns) || !failedRuns.every(Array.isArray)) throw new Error(`${file}: not a list of job name lists`);
      for (const version of versions) if (!ANY.test(version)) throw new Error(`not a Buzz version: ${version}`);
      console.log(JSON.stringify(retryable(versions, failedRuns)));
    } else {
      throw new Error("Usage: buzz-versions.mjs new FILE < releases.json | add FILE VERSION... | catalog VERSION... [--no-fallback VERSION...] | incomplete DIR RECIPE VERSION... | recipe < build-job.json | retry FAILED.json VERSION...");
    }
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(1);
  }
}
