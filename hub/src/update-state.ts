import type { HubInstaller } from "./host-types";
import type { GitSourceAnswer, UpdateSnapshot } from "./standard/host";
import type { InstallOrigin, SourceInfo, UpdateTrack, UpdateVerdict } from "./types";
import { TEAM_REPOSITORY } from "./catalog";
import { BLEEDING_BRANCH } from "./silent-constants";
import { scpRepositoryRe } from "./validation";

// ---- Update state, from what this person's own Buzz reports (no network, no grants) ----
//
// Checked against upstream block/buzz-app src/plugins/installer.ts and updates.ts:
// - pluginInstaller.getInstallationArtifactHash(id) (optional, newer hosts) returns the SHA-256 Buzz
//   recorded for the installed revision. Buzz exposes no manifest version and no git commit to
//   plugins, so this digest is the installed "revision". Reports carry its first 12 hex characters.
// - pluginInstaller.updates (optional) is Buzz's own update checker: getSnapshot() gives an aggregate
//   status plus known candidates { token, id, installedRevision, candidateRevision } and errors.
//   Absence from candidates is not a per-plugin verdict, so "current" is only claimed when the check
//   is fresh (Buzz: under 1h old, sources unchanged), the plugin came from git (the only source Buzz
//   checks) and it has no candidate and no error. A "current" verdict is kept for 24h while the same
//   revision stays installed, so the report does not flip to unknown when the 1h freshness lapses.
// - updates.queueUpdates(tokens) opens Buzz's own update review; it never updates silently. EL Hub
//   calls it only from requestUpdates, with tokens read from the snapshot at that moment.
//
// Install source ("Pinned to an old version"). Buzz's checker follows the saved reference: a plugin
// installed from the v1.0.0 tag is checked against that tag, which never moves, so the check finds
// nothing newer. "current" therefore also needs the install source to be this repository's main.
// Checked against upstream block/buzz-app:
// - src/plugins/installer.ts: getInstallationSource(id) returns only the source kind
//   ("git" | "url" | "folder" | "bundled" | "absent" | "unavailable"); no repository or reference.
//   compareInstallationRelease needs a signed publisher and a saved commit, so it answers "unknown"
//   for these unsigned plugins. Plugins cannot see the reference today.
// - src/plugins/update-checks.ts: checkGit(repository, reference, ..., gitScope(undefined, path)) and
//   crates/plugin-manager/src/imports.rs clone_tip: an empty reference clones without --branch, so it
//   follows the repository default branch (main here). A commit beside an empty reference is the
//   installed revision, not a pin.
// So with a host that only gives the kind (origin "unknown"), a clean fresh git check counts as
// "current": a tag-pinned install then also reads "current" (known gap, see README). A host that
// returns { repository, reference, ... } from getInstallationSource gets the full main/pinned check.

/** "host/owner/repo" for https, ssh and scp-style git URLs (lowercase, no .git, no trailing slash); null otherwise. */
export function repositoryKey(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  let v = value.trim();
  const scp = scpRepositoryRe.exec(v);
  if (scp) v = `ssh://${scp[1]}@${scp[2]}/${scp[3]}`;
  try {
    const url = new URL(v);
    if (!["https:", "ssh:", "http:", "git:"].includes(url.protocol) || !url.hostname) return null;
    const path = url.pathname.replace(/\/+$/, "").replace(/\.git$/i, "").replace(/^\/+/, "");
    return path ? `${url.hostname.toLowerCase().replace(/^www\./, "")}/${path.toLowerCase()}` : null;
  } catch {
    return null;
  }
}

/**
 * True when Buzz counts two git addresses as one source (crates/plugin-manager/src/managed.rs
 * same_repository, v1.0.11 to v1.0.12-preview.4): same scheme, user, host (any case), port and path (exact
 * case, ignoring a trailing "/" or ".git"). So an SSH and an HTTPS address of one repository differ, and
 * text that is not a URL (git@host:owner/repo) only matches itself. The team policy's Git entries move an
 * install only when this holds for its recorded address.
 */
export function sameRepository(a: unknown, b: unknown) {
  const canonical = (text: string) => {
    let url: URL;
    try { url = new URL(text); } catch { return text; }
    const trimmed = url.pathname.replace(/\/+$/, "");
    const path = trimmed.endsWith(".git") ? trimmed.slice(0, -4) : trimmed;
    return `${url.protocol}//${url.username}@${url.hostname.toLowerCase()}:${url.port}${path}`;
  };
  return typeof a === "string" && typeof b === "string" && canonical(a) === canonical(b);
}

/**
 * Where an installed plugin follows updates from: "main" (this repository, main or the repository
 * default), "pinned" (a tag, another branch, another repository or another address of this one, such as
 * SSH) or "unknown" (no details). The repository is compared as Buzz compares it (sameRepository).
 * source: a kind string (all upstream Buzz gives plugins today) or { repository, reference, path?, commit? }.
 */
export function classifyInstallSource(source: GitSourceAnswer | string | null | undefined, home = TEAM_REPOSITORY, track: UpdateTrack = "stable"): InstallOrigin {
  if (!source || typeof source !== "object" || Array.isArray(source)) return "unknown";
  if (!repositoryKey(source.repository)) return "unknown";
  if (!sameRepository(source.repository.trim(), home)) return "pinned";
  const ref = typeof source.reference === "string" ? source.reference.trim() : source.reference == null ? "" : null;
  if (ref === null) return "unknown";
  if (ref === "" || ref === "main" || ref === "refs/heads/main") return "main";
  if (track === "bleeding-edge" && (ref === BLEEDING_BRANCH || ref === `refs/heads/${BLEEDING_BRANCH}`)) return "main";
  return "pinned";
}

export const REVISION_CHARS = 12;
export const UPDATE_VERDICT_MS = 24 * 60 * 60 * 1000;
export const UPDATE_REFRESH_MS = 12 * 60 * 60 * 1000;
export const UPDATE_STATES: ReadonlySet<unknown> = new Set<UpdateVerdict>(["available", "current", "pinned", "unknown"]);
export const isUpdateVerdict = (v: unknown): v is UpdateVerdict => UPDATE_STATES.has(v);
const REVISION_RE = /^[0-9a-f]{7,64}$/;
export const shortRevision = (v: unknown) => (typeof v === "string" && REVISION_RE.test(v.toLowerCase()) ? v.toLowerCase().slice(0, REVISION_CHARS) : undefined);

/** The update snapshot, or null when this Buzz has no update checker for plugins. Never throws. */
export function readUpdateSnapshot(installer: HubInstaller | null | undefined): UpdateSnapshot | null {
  try {
    const s = installer?.updates?.getSnapshot?.();
    return s && typeof s === "object" ? s : null;
  } catch {
    return null;
  }
}

/** True when two revision digests name the same artifact (one may be a prefix of the other). */
export function sameRevision(a: unknown, b: unknown) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x.startsWith(y) || y.startsWith(x);
}

/** Installed revision digest from getInstallationArtifactHash, or undefined. Never throws. */
export function readRevision(installer: HubInstaller | null | undefined, id: string) {
  try {
    const r = installer?.getInstallationArtifactHash?.(id);
    return r?.status === "available" && typeof r.sha256 === "string" && /^[0-9a-f]{64}$/.test(r.sha256) ? r.sha256 : undefined;
  } catch {
    return undefined;
  }
}

/** Saved source kind ("git" | "url" | "folder" | "bundled" | ...) or undefined. Never throws. */
export function readSource(installer: HubInstaller | null | undefined, id: string) {
  const s = readSourceInfo(installer, id);
  return s.kind;
}

/** { kind?, details? }: details only when the host returns the saved git source object. Never throws. */
export function readSourceInfo(installer: HubInstaller | null | undefined, id: string): SourceInfo {
  try {
    const s = installer?.getInstallationSource?.(id);
    if (typeof s === "string") return { kind: s };
    if (s && typeof s === "object" && typeof s.repository === "string") return { kind: "git", details: s };
    if (s && typeof s === "object" && typeof s.kind === "string") return { kind: s.kind };
  } catch {}
  return {};
}
