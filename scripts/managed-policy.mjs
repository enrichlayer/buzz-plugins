#!/usr/bin/env node
// The signed team policy behind EL Hub's silent updates (README "Silent updates"), and our SHA256SUMS signatures.
//   node scripts/managed-policy.mjs pin TEMPLATE OUT
//                                                   write the policy CI signs: TEMPLATE (ids, paths, modes) with
//                                                   each entry's commit set to the last commit on HEAD that
//                                                   changed its folder, so every plugin ships exactly what HEAD has
//   node scripts/managed-policy.mjs check FILE      check the team policy: version 2, every catalog plugin
//                                                   pinned to a commit on HEAD, updates automatic
//   node scripts/managed-policy.mjs sign-sums FILE  sign a SHA256SUMS file (BUZZ_MANAGED_PLUGINS_SIGNING_KEY,
//                                                   nsec or hex); writes FILE.sig
//   node scripts/managed-policy.mjs verify FILE policy|sums
//                                                   check FILE.sig exactly as EL Hub does, against
//                                                   BUZZ_MANAGED_PLUGINS_SIGNER (default: EL Hub's SILENT_SIGNER)
//   node scripts/managed-policy.mjs sign-policy FILE sign a policy as `buzzodz plugin sign-policy` does (same
//                                                   key and event), so a freshly built buzzodz never holds the key
//   node scripts/managed-policy.mjs host-check [POLICY]
//                                                   fail when a plugin's effective `host` block differs from the one
//                                                   at the commit the published policy (or POLICY) pins, unless
//                                                   team/host-changes.json acknowledges it: Buzz holds such an
//                                                   update for every teammate's review instead of applying it
// Policies are signed with Buzz's own `buzzodz plugin sign-policy` in CI. SHA256SUMS signatures use the same
// event shape with another t tag (SUMS_MARKER), so neither signature can stand in for the other.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { CATALOG, RETIRED, TEAM_REPOSITORY, POLICY_MARKER, POLICY_TAG, RELEASES, SILENT_SIGNER, SUMS_MARKER, compareVersions, reviewPath, validSemver, verifyDetached } from "../hub/plugin.js";

const root = new URL("../", import.meta.url);
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

/**
 * Problems with the team policy (team/managed-plugins.json) as EL Hub applies it: Enrich Layer's version 2
 * policy, every catalog plugin pinned to a full commit on main of this repository, updates automatic.
 * Installs keep Buzz's default (recommend). A retired plugin that keeps a last, empty version (RETIRED with a
 * path) is listed too, as install "manual": Buzz updates the copies people have and offers it to nobody.
 * The committed file is a template: CI pins every entry (pinPolicy).
 */
export function policyProblems(policy, { reference = "main" } = {}) {
  const problems = [];
  if (reference !== "main" && reference !== "development") return [`reference must be "main" or "development"`];
  if (policy?.version !== 2 || policy?.source !== "Enrich Layer" || !Array.isArray(policy?.plugins)) return ["must be Enrich Layer's version 2 policy"];
  const ids = new Set();
  for (const entry of policy.plugins) {
    const row = CATALOG.find((r) => r.id === entry.id);
    if (ids.has(entry.id)) problems.push(`${entry.id} is listed twice`);
    ids.add(entry.id);
    const retired = RETIRED.find((r) => r.id === entry.id && r.path);
    if (retired) {
      if (entry.repository !== TEAM_REPOSITORY || entry.reference !== reference || entry.path !== retired.path) problems.push(`${entry.id}: repository, reference or path differs from EL Hub's retired list`);
      if (!/^[0-9a-f]{40}$/.test(entry.commit ?? "")) problems.push(`${entry.id}: commit must be a full commit id`);
      if (entry.update !== "automatic") problems.push(`${entry.id}: update must be "automatic"`);
      if (entry.install !== "manual") problems.push(`${entry.id}: a retired plugin is install "manual", so Buzz offers it to nobody`);
      continue;
    }
    if (!row) { problems.push(`${entry.id} is not in EL Hub's catalog`); continue; }
    if (entry.repository !== row.source.repository || entry.reference !== reference || entry.path !== row.source.path) problems.push(`${entry.id}: repository, reference or path differs from EL Hub's catalog`);
    if (!/^[0-9a-f]{40}$/.test(entry.commit ?? "")) problems.push(`${entry.id}: commit must be a full commit id`);
    if (entry.update !== "automatic") problems.push(`${entry.id}: update must be "automatic"`);
    if ("install" in entry && entry.install !== "recommend") problems.push(`${entry.id}: installs stay recommendations`);
  }
  for (const row of CATALOG) if (!ids.has(row.id)) problems.push(`${row.id} is missing`);
  for (const r of RETIRED) if (r.path && !ids.has(r.id)) problems.push(`${r.id} is missing: its last version still updates the copies people have`);
  if (policy.plugins.at(-1)?.id !== "enrichlayer.hub") problems.push("list enrichlayer.hub last: its own update reloads EL Hub and ends the run");
  return problems;
}

/**
 * The template with each entry's commit replaced by commitFor(entry) (a full commit id). A plugin folder is
 * all Buzz installs, so the last commit that changed it holds the same files as HEAD, and a plugin nobody
 * changed keeps its pin (no reinstall on every Mac for an unrelated push). Returns the policy as written.
 */
export function pinPolicy(template, commitFor, { reference } = {}) {
  const plugins = template.plugins.map((entry) => {
    const commit = commitFor(entry);
    if (!/^[0-9a-f]{40}$/.test(commit ?? "")) throw new Error(`${entry.id}: no commit for ${entry.path}/`);
    return { ...entry, ...(reference ? { reference } : {}), commit };
  });
  return `${JSON.stringify({ ...template, plugins }, null, 2)}\n`;
}

/** A detached signature event, the shape Buzz uses for policies (kind 1064, x = SHA-256, t = marker). */
export async function signDetached(bytes, marker, keyText) {
  const { finalizeEvent, nip19 } = await import("nostr-tools");
  const text = String(keyText ?? "").trim();
  const key = text.startsWith("nsec1") ? nip19.decode(text).data : Uint8Array.from(Buffer.from(text, "hex"));
  if (key.length !== 32) throw new Error("BUZZ_MANAGED_PLUGINS_SIGNING_KEY is not an nsec or 64 hex digits");
  const x = createHash("sha256").update(bytes).digest("hex");
  return JSON.stringify(finalizeEvent({ kind: 1064, created_at: Math.floor(Date.now() / 1000), content: "", tags: [["x", x], ["t", marker]] }, key));
}

/** Buzz's default for a host command's maxOutputBytes (crates/plugin-manager DEFAULT_HOST_COMMAND_OUTPUT_BYTES). */
export const DEFAULT_COMMAND_OUTPUT_BYTES = 4096;

/**
 * A manifest `host` block as Buzz compares it before an automatic update (crates/plugin-manager automatic.rs,
 * effective_grants): absent is empty, empty lists and nulls are absent, key order does not count, list order
 * does, and a command without maxOutputBytes gets Buzz's default. Two blocks are the same grants exactly when
 * JSON.stringify of their effectiveHost is equal.
 */
export function effectiveHost(host) {
  const clean = (v) => {
    if (Array.isArray(v)) return v.map(clean);
    if (!v || typeof v !== "object") return v;
    const out = {};
    for (const k of Object.keys(v).sort()) {
      const c = clean(v[k]);
      if (c === undefined || c === null || (Array.isArray(c) && !c.length)) continue;
      out[k] = c;
    }
    return out;
  };
  const h = clean(host ?? {});
  if (h.commands) h.commands = h.commands.map((c) => clean({ ...c, maxOutputBytes: c.maxOutputBytes ?? DEFAULT_COMMAND_OUTPUT_BYTES }));
  return h;
}

/**
 * Plugins whose host grants differ from what teammates run, and the problems for those not acknowledged.
 * entries: [{ id, name, commit, pinnedHost, currentHost, pinnedVersion, currentVersion }], one per plugin the
 * published policy pins. acks: team/host-changes.json, [{ plugin, version }]: an entry counts for a plugin when
 * its version is newer than the pinned one and not newer than the current one, so an old acknowledgement never
 * lets a later change through.
 */
export function hostChanges(entries, acks = []) {
  const changed = [];
  const problems = [];
  for (const e of entries) {
    if (JSON.stringify(effectiveHost(e.pinnedHost)) === JSON.stringify(effectiveHost(e.currentHost))) continue;
    // Versions are semantic ("1.2.0"); a pinned integer is from before the reset (VERSIONING.md), older than any.
    const ok = (Array.isArray(acks) ? acks : []).some((a) => a?.plugin === e.id && validSemver(a.version) && validSemver(e.currentVersion)
      && (e.pinnedVersion === undefined || compareVersions(a.version, e.pinnedVersion) > 0) && compareVersions(a.version, e.currentVersion) <= 0);
    changed.push({ id: e.id, acknowledged: ok });
    if (ok) continue;
    problems.push(`${e.id} (${e.name}): its host access differs from the version teammates run (v${e.pinnedVersion ?? "?"}, pinned at ${String(e.commit).slice(0, 7)} in the published policy).\n`
      + `  Buzz does not apply such an update silently: this release will need every teammate to approve once, in ${reviewPath(e.name)}.\n`
      + `  If that is intended, add {"plugin": "${e.id}", "version": "${e.currentVersion}"} to team/host-changes.json and tell the team; otherwise restore the host block.`);
  }
  return { changed, problems };
}

/** The published policy, checked against signer like EL Hub checks it. */
async function publishedPolicy(signer) {
  const get = async (name) => {
    const res = await fetch(`${RELEASES}${POLICY_TAG}/${name}`);
    if (!res.ok) throw new Error(`published policy: HTTP ${res.status} for ${name}`);
    return res.text();
  };
  const [text, sig] = await Promise.all([get("managed-plugins.json"), get("managed-plugins.json.sig")]);
  const check = await verifyDetached(text, sig, POLICY_MARKER, signer);
  if (!check.ok) throw new Error(`published policy: ${check.reason}`);
  return JSON.parse(text);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rawArgs = process.argv.slice(2);
  let reference = "main";
  const pos = [];
  for (let i = 0; i < rawArgs.length; i++) {
    if (rawArgs[i] === "--reference" && rawArgs[i + 1]) { reference = rawArgs[++i]; continue; }
    pos.push(rawArgs[i]);
  }
  const [command, file, kind] = pos;
  const signer = process.env.BUZZ_MANAGED_PLUGINS_SIGNER || SILENT_SIGNER;
  try {
    if (command === "pin" && file && kind) {
      const text = pinPolicy(JSON.parse(readFileSync(file, "utf8")), (entry) => git("rev-list", "-1", "HEAD", "--", `${entry.path}/`), { reference });
      writeFileSync(kind, text);
      const problems = policyProblems(JSON.parse(text), { reference });
      if (problems.length) throw new Error(problems.join("\n"));
      for (const p of JSON.parse(text).plugins) console.log(`${p.id} (${p.reference}) ${p.commit.slice(0, 12)}`);
    } else if (command === "check" && file) {
      const policy = JSON.parse(readFileSync(file, "utf8"));
      const problems = policyProblems(policy, { reference });
      for (const p of policy.plugins ?? []) {
        try { git("merge-base", "--is-ancestor", p.commit, "HEAD"); } catch { problems.push(`${p.id}: ${p.commit} is not on this branch`); continue; }
        const later = git("rev-list", "--count", `${p.commit}..HEAD`, "--", `${p.path}/`);
        console.log(`${p.id} ${p.commit.slice(0, 12)}${later !== "0" ? ` (${later} later change(s) to ${p.path}/ not pinned yet)` : ""}`);
      }
      if (problems.length) throw new Error(problems.join("\n"));
    } else if (command === "sign-sums" && file) {
      if (signer !== SILENT_SIGNER) throw new Error("BUZZ_MANAGED_PLUGINS_SIGNER differs from EL Hub's SILENT_SIGNER");
      const bytes = readFileSync(file);
      const sig = await signDetached(bytes, SUMS_MARKER, process.env.BUZZ_MANAGED_PLUGINS_SIGNING_KEY);
      const check = await verifyDetached(bytes.toString("utf8"), sig, SUMS_MARKER, signer);
      if (!check.ok) throw new Error(`the key does not sign for ${signer}: ${check.reason}`);
      writeFileSync(`${file}.sig`, sig);
      console.log(`signed ${file} (${check.sha256})`);
    } else if (command === "sign-policy" && file) {
      const bytes = readFileSync(file);
      const sig = await signDetached(bytes, POLICY_MARKER, process.env.BUZZ_MANAGED_PLUGINS_SIGNING_KEY);
      const check = await verifyDetached(bytes.toString("utf8"), sig, POLICY_MARKER, signer);
      if (!check.ok) throw new Error(`the key does not sign for ${signer}: ${check.reason}`);
      writeFileSync(`${file}.sig`, sig);
      console.log(`signed ${file} (${check.sha256})`);
    } else if (command === "host-check") {
      const policy = file ? JSON.parse(readFileSync(file, "utf8")) : await publishedPolicy(signer);
      const read = (path) => { try { return readFileSync(new URL(path, root), "utf8"); } catch { return null; } };
      const versionsNow = JSON.parse(read("shared/versions.json")).plugins;
      const entries = [];
      for (const p of policy.plugins ?? []) {
        const now = read(`${p.path}/manifest.json`);
        if (now === null) continue; // a plugin we no longer ship
        let then;
        try { then = git("show", `${p.commit}:${p.path}/manifest.json`); } catch { throw new Error(`${p.id}: ${p.commit} is not in this clone (fetch full history)`); }
        let pinnedVersion;
        try { pinnedVersion = JSON.parse(git("show", `${p.commit}:shared/versions.json`)).plugins?.[p.id]?.version; } catch {}
        const manifest = JSON.parse(now);
        entries.push({ id: p.id, name: manifest.name, commit: p.commit, pinnedHost: JSON.parse(then).host, currentHost: manifest.host, pinnedVersion, currentVersion: versionsNow[p.id]?.version });
      }
      const { changed, problems } = hostChanges(entries, JSON.parse(read("team/host-changes.json") ?? "[]"));
      for (const c of changed) console.log(`${c.id}: host access changed${c.acknowledged ? " (acknowledged in team/host-changes.json: every teammate approves once)" : ""}`);
      if (problems.length) throw new Error(problems.join("\n"));
      console.log(`host access: ${entries.length - changed.length} of ${entries.length} plugins unchanged from the published policy`);
    } else if (command === "verify" && file && (kind === "policy" || kind === "sums")) {
      const check = await verifyDetached(readFileSync(file, "utf8"), readFileSync(`${file}.sig`, "utf8"), kind === "policy" ? POLICY_MARKER : SUMS_MARKER, signer);
      if (!check.ok) throw new Error(`${file}: ${check.reason}`);
      console.log(`${file}: signed by ${signer} (${check.sha256})`);
    } else {
      throw new Error("Usage: managed-policy.mjs pin TEMPLATE OUT [--reference main|development] | check FILE [--reference main|development] | sign-sums FILE | sign-policy FILE | verify FILE policy|sums | host-check [POLICY]");
    }
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(1);
  }
}
