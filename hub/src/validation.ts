import type { CatalogRow, InstallSource, InvalidRow } from "./types";
import type { JsonObject } from "./standard/json";
import { isObject, isPlainObject } from "./standard/json";

// ---- Validation: same grammar as Buzz src/plugins/installer.ts (git sources) ----

const pluginIdRe = /^[a-z][a-z0-9.-]{0,127}$/;
const referenceRe = /^[A-Za-z0-9._/-]{1,200}$/;
const pathSegmentRe = /^[A-Za-z0-9._@+-]{1,100}$/;
const commitRe = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const sshUserRe = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
/** Whether a value is 64 lowercase hex characters: a public key or an event id as Buzz gives them. */
export const isHex = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

export const scpRepositoryRe = /^([A-Za-z0-9][A-Za-z0-9._-]{0,63})@([A-Za-z0-9.-]+):([A-Za-z0-9._~/+-]+)$/;

/** Installer id regex plus the manifest rules: at most 80 bytes, no empty segments, no trailing dot. */
export function isValidPluginId(id: unknown): id is string {
  return typeof id === "string" && pluginIdRe.test(id) && id.length <= 80 && !id.includes("..") && !id.includes("-.") && !id.endsWith(".");
}

function githubTree(host: string, path: string) {
  const name = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  return name === "github.com" && path.split("/").filter(Boolean).length !== 2;
}

function gitRepository(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  if (/[\s\p{Cc}\p{Cf}\P{ASCII}]/u.test(value)) return null;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\/[^/?#]*%/.test(value)) return null;
  const scp = scpRepositoryRe.exec(value);
  if (scp) return scp[2].startsWith("-") || githubTree(scp[2], scp[3]) ? null : value;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "ssh:") ||
      !url.hostname ||
      url.hostname.startsWith("-") ||
      url.password ||
      (url.protocol === "https:" && url.username) ||
      (url.protocol === "ssh:" && url.username && !sshUserRe.test(url.username)) ||
      url.search ||
      url.hash ||
      url.pathname.replaceAll("/", "") === "" ||
      githubTree(url.hostname, url.pathname)
    ) return null;
    return value;
  } catch {
    return null;
  }
}

function gitReference(value: unknown) {
  if (
    typeof value !== "string" ||
    !referenceRe.test(value) ||
    value.startsWith("-") ||
    value.startsWith("/") ||
    value.endsWith("/") ||
    value.includes("//") ||
    value.includes("..")
  ) return null;
  return value;
}

function relativePath(value: unknown) {
  if (value === ".") return value;
  if (typeof value !== "string" || value.length > 512) return null;
  return value.split("/").every((s) => s !== "." && s !== ".." && pathSegmentRe.test(s)) ? value : null;
}

/** The normalized git install source, or null when any field is outside the grammar Buzz accepts. */
export function parseInstallSource(input: unknown): InstallSource | null {
  if (!isPlainObject(input)) return null;
  // A catalog or policy entry is untyped JSON: each field is checked below.
  const { repository, reference, path, commit, ...rest } = input;
  if (Object.keys(rest).length) return null;
  const repo = gitRepository(repository);
  const ref = gitReference(reference);
  if (!repo || !ref) return null;
  const p = path === undefined ? undefined : relativePath(path);
  if (p === null) return null;
  let pin: string | undefined;
  if (commit !== undefined) {
    if (typeof commit !== "string" || !commitRe.test(commit.toLowerCase())) return null;
    pin = commit.toLowerCase();
  }
  return { repository: repo, reference: ref, ...(p === undefined ? {} : { path: p }), ...(pin === undefined ? {} : { commit: pin }) };
}

/**
 * Checks every catalog entry; never throws.
 * Returns rows: { ok: true, id, name, description, required, source? } or { ok: false, label, error }.
 * required defaults to true; only an explicit false makes an entry optional.
 */
export function validateCatalog(catalog: unknown): CatalogRow[] {
  if (!Array.isArray(catalog)) return [{ ok: false, label: "Plugin list", error: "The plugin list could not be read" }];
  const seen = new Set<string>();
  return catalog.map((entry: unknown, i): CatalogRow => {
    // An entry is untyped (the catalog may come from anywhere): each field is checked below.
    const e: JsonObject = isObject(entry) ? entry : {};
    const name = typeof e.name === "string" ? e.name.trim() : "";
    const label = name || (typeof e.id === "string" && e.id) || `Entry ${i + 1}`;
    const bad = (error: string): InvalidRow => ({ ok: false, label, error });
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return bad("This entry is not set up correctly");
    if (!isValidPluginId(e.id)) return bad("This entry has an invalid plugin id");
    if (seen.has(e.id)) return bad("This plugin is listed twice");
    if (!name || name.length > 80) return bad("This entry needs a name");
    if (e.description !== undefined && typeof e.description !== "string") return bad("This entry has an invalid description");
    if (e.required !== undefined && typeof e.required !== "boolean") return bad("This entry has an invalid required flag");
    let source: InstallSource | null | undefined;
    if (e.source !== undefined) {
      source = parseInstallSource(e.source);
      if (!source) return bad("This entry has an invalid install link");
    }
    seen.add(e.id);
    return { ok: true, id: e.id, name, description: e.description ?? "", required: e.required !== false, ...(source ? { source } : {}) };
  });
}
