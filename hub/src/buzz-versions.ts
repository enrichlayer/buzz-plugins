import { BUZZ_DOWNLOAD, MIN_BUZZ } from "./silent-constants";
import { hasFields, isObject } from "./standard/json";

/** value[key] when value is an object or a function, else undefined: how Buzz's Tauri globals are read. */
const member = (value: unknown, key: string): unknown => (hasFields(value) ? value[key] : undefined);

// Buzz uses @tauri-apps/api/app.getVersion(). Single-file plugins cannot import
// that package, so use the global API or its exact read-only IPC command.
export async function runningBuzzVersion(runtime: unknown = globalThis.window) {
  try {
    // Tauri's globals are untyped: each one is read as unknown, a call made only on a function.
    const app = member(member(runtime, "__TAURI__"), "app");
    const getVersion = member(app, "getVersion");
    let value: unknown;
    if (typeof getVersion === "function") value = await getVersion.call(app);
    else {
      const internals = member(runtime, "__TAURI_INTERNALS__");
      const invoke = member(internals, "invoke");
      value = await (typeof invoke === "function" ? invoke.call(internals, "plugin:app|version") : undefined);
    }
    if (typeof value !== "string") return null;
    const version = value.trim();
    return /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(version) && !version.includes("..") ? version : null;
  } catch { return null; }
}

/** The buzzodz release asset for Buzz `version` on `machine` (uname -m), or null. */
export function buzzodzAsset(version: string | null | undefined, machine: string | null | undefined) {
  const arches: Readonly<Partial<Record<string, string>>> = { arm64: "aarch64", aarch64: "aarch64", x86_64: "x86_64" };
  const arch = arches[String(machine ?? "").trim()];
  const v = String(version ?? "").trim();
  if (!arch || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v) || v.includes("..")) return null;
  return { tag: `buzzodz-v${v}`, name: `buzzodz-${v}-${arch}-apple-darwin` };
}

/**
 * Semver order for Buzz versions X.Y.Z[-pre]: negative, 0 or positive. A pre-release sorts before its X.Y.Z;
 * numeric identifiers compare as numbers. (Plugin versions use compareVersions.)
 */
export function compareBuzzVersions(a: string, b: string) {
  const split = (v: string): [number[], string] => { const core = v.split("-")[0]; return [core.split(".").map(Number), v.slice(core.length + 1)]; };
  const [[ca, pa], [cb, pb]] = [split(a), split(b)];
  for (let i = 0; i < 3; i++) if (ca[i] !== cb[i]) return ca[i] - cb[i];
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

/** True for a Buzz release version (X.Y.Z or X.Y.Z-pre, no build metadata) at or above MIN_BUZZ. */
export const meetsMinimum = (version: string | null | undefined): version is string => typeof version === "string"
  && version.length <= 40 && /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version) && !version.includes("..") && compareBuzzVersions(version, MIN_BUZZ) >= 0;

/** buzz-versions.json text as its `supported` list (the Buzz versions with a published buzzodz); undefined when unreadable. */
export function parseBuzzVersions(text: string): string[] | undefined {
  let body: unknown;
  try { body = JSON.parse(text); } catch { return undefined; }
  if (!isObject(body) || !Array.isArray(body.supported)) return undefined;
  return body.supported.filter((v): v is string => typeof v === "string" && /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v)).slice(0, 32);
}

/**
 * The buzzodz to run on Buzz `version` while release buzzodz-v<version> does not exist yet (README "Silent
 * updates"): the newest supported version older than it and at or above MIN_BUZZ, never a newer one (a newer
 * buzzodz can delete or add what an older Buzz rejects, while an older one refuses data it does not know before
 * writing anything). Undefined when there is none.
 */
export function fallbackBuzzodzVersion(version: string, supported: readonly string[]) {
  return supported
    .filter((v) => meetsMinimum(v) && compareBuzzVersions(v, version) < 0)
    .sort((a, b) => compareBuzzVersions(b, a))
    .at(0);
}

/** The notice for a Buzz below MIN_BUZZ, or one whose version EL Hub cannot read: no automatic updates there. */
export const BELOW_MINIMUM_TEXT = `Update Buzz to get the best experience with EL Hub: from Buzz ${MIN_BUZZ}, team plugins update by themselves. Download it from ${BUZZ_DOWNLOAD}. Until then, choose Update on a plugin that is out of date and approve it in Buzz.`;

/** The "why" sentence for a plugin row on such a Buzz (approveText adds what Update does). */
export const BELOW_MINIMUM_WHY = `Automatic updates need Buzz ${MIN_BUZZ} or newer.`;
