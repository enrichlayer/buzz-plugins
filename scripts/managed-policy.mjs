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
// Policies are signed with Buzz's own `buzzodz plugin sign-policy` in CI. SHA256SUMS signatures use the same
// event shape with another t tag (SUMS_MARKER), so neither signature can stand in for the other.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { CATALOG, POLICY_MARKER, SILENT_SIGNER, SUMS_MARKER, verifyDetached } from "../hub/plugin.js";

const root = new URL("../", import.meta.url);
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

/**
 * Problems with the team policy (team/managed-plugins.json) as EL Hub applies it: Enrich Layer's version 2
 * policy, every catalog plugin pinned to a full commit on main of this repository, updates automatic.
 * Installs keep Buzz's default (recommend). The committed file is a template: CI pins every entry (pinPolicy).
 */
export function policyProblems(policy) {
  const problems = [];
  if (policy?.version !== 2 || policy?.source !== "Enrich Layer" || !Array.isArray(policy?.plugins)) return ["must be Enrich Layer's version 2 policy"];
  const ids = new Set();
  for (const entry of policy.plugins) {
    const row = CATALOG.find((r) => r.id === entry.id);
    if (ids.has(entry.id)) problems.push(`${entry.id} is listed twice`);
    ids.add(entry.id);
    if (!row) { problems.push(`${entry.id} is not in EL Hub's catalog`); continue; }
    if (entry.repository !== row.source.repository || entry.reference !== "main" || entry.path !== row.source.path) problems.push(`${entry.id}: repository, reference or path differs from EL Hub's catalog`);
    if (!/^[0-9a-f]{40}$/.test(entry.commit ?? "")) problems.push(`${entry.id}: commit must be a full commit id`);
    if (entry.update !== "automatic") problems.push(`${entry.id}: update must be "automatic"`);
    if ("install" in entry && entry.install !== "recommend") problems.push(`${entry.id}: installs stay recommendations`);
  }
  for (const row of CATALOG) if (!ids.has(row.id)) problems.push(`${row.id} is missing`);
  if (policy.plugins.at(-1)?.id !== "enrichlayer.hub") problems.push("list enrichlayer.hub last: its own update reloads EL Hub and ends the run");
  return problems;
}

/**
 * The template with each entry's commit replaced by commitFor(entry) (a full commit id). A plugin folder is
 * all Buzz installs, so the last commit that changed it holds the same files as HEAD, and a plugin nobody
 * changed keeps its pin (no reinstall on every Mac for an unrelated push). Returns the policy as written.
 */
export function pinPolicy(template, commitFor) {
  const plugins = template.plugins.map((entry) => {
    const commit = commitFor(entry);
    if (!/^[0-9a-f]{40}$/.test(commit ?? "")) throw new Error(`${entry.id}: no commit for ${entry.path}/`);
    return { ...entry, commit };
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

if (import.meta.url === `file://${process.argv[1]}`) {
  const [command, file, kind] = process.argv.slice(2);
  const signer = process.env.BUZZ_MANAGED_PLUGINS_SIGNER || SILENT_SIGNER;
  try {
    if (command === "pin" && file && kind) {
      const text = pinPolicy(JSON.parse(readFileSync(file, "utf8")), (entry) => git("rev-list", "-1", "HEAD", "--", `${entry.path}/`));
      writeFileSync(kind, text);
      const problems = policyProblems(JSON.parse(text));
      if (problems.length) throw new Error(problems.join("\n"));
      for (const p of JSON.parse(text).plugins) console.log(`${p.id} ${p.commit.slice(0, 12)}`);
    } else if (command === "check" && file) {
      const policy = JSON.parse(readFileSync(file, "utf8"));
      const problems = policyProblems(policy);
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
    } else if (command === "verify" && file && (kind === "policy" || kind === "sums")) {
      const check = await verifyDetached(readFileSync(file, "utf8"), readFileSync(`${file}.sig`, "utf8"), kind === "policy" ? POLICY_MARKER : SUMS_MARKER, signer);
      if (!check.ok) throw new Error(`${file}: ${check.reason}`);
      console.log(`${file}: signed by ${signer} (${check.sha256})`);
    } else {
      throw new Error("Usage: managed-policy.mjs pin TEMPLATE OUT | check FILE | sign-sums FILE | verify FILE policy|sums");
    }
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(1);
  }
}
