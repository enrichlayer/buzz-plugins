import { BUZZ_DOWNLOAD, BUZZ_PREVIEWS } from "./silent-constants";
import { isFields } from "./types";

/** The catalog of Buzz versions EL Hub's updater supports (parseBuzzVersions). */
export interface BuzzVersions {
  supported: string[];
  stable: string | null;
  noFallback: string[];
  fallbackFloor: string | null;
}

/** value[key] when value is an object or a function, else undefined: how Buzz's Tauri globals are read. */
const member = (value: unknown, key: string): unknown =>
  (typeof value === "object" && value !== null) || typeof value === "function" ? Reflect.get(value, key) : undefined;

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

/** True for a stable release number (1.0.11), false for previews (1.0.12-preview.4) and anything else. */
export const isStableVersion = (v: unknown): v is string => typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v);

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

/**
 * buzz-versions.json text as { supported, stable, noFallback, fallbackFloor }; null when unreadable. stable: a
 * supported stable version, or null. noFallback: versions the buzzodz workflow found unreviewed grants in, so
 * EL Hub must not run an older buzzodz on them. fallbackFloor: the oldest version a fallback may run on or use,
 * or null (no fallback at all).
 */
export function parseBuzzVersions(text: string): BuzzVersions | null {
  let body: unknown;
  try { body = JSON.parse(text); } catch { return null; }
  if (!isFields(body)) return null;
  const ok = (v: unknown): v is string => typeof v === "string" && v.length <= 40 && /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v);
  const supported = Array.isArray(body.supported) ? body.supported.filter(ok).slice(0, 32) : [];
  const stable = isStableVersion(body.stable) && supported.includes(body.stable) ? body.stable : null;
  const noFallback = Array.isArray(body.noFallback) ? body.noFallback.filter(ok).slice(0, 32) : [];
  const fallbackFloor = ok(body.fallbackFloor) ? body.fallbackFloor : null;
  return { supported, stable, noFallback, fallbackFloor };
}

/**
 * The buzzodz to run on Buzz `version` when release buzzodz-v<version> does not exist (README "Silent
 * updates"): the newest supported version older than it, never a newer one (a newer buzzodz can delete or add
 * what an older Buzz rejects, while an older one refuses data it does not know before writing anything). Null
 * when the catalog (parseBuzzVersions) is missing or has no fallbackFloor, when version or every older
 * supported version is below that floor, or when the catalog lists version in noFallback.
 */
export function fallbackBuzzodzVersion(version: string | null | undefined, known: BuzzVersions | null | undefined) {
  const floor = known?.fallbackFloor;
  if (!floor || typeof version !== "string" || known.noFallback.includes(version) || compareBuzzVersions(version, floor) < 0) return null;
  return known.supported
    .filter((v) => compareBuzzVersions(v, floor) >= 0 && compareBuzzVersions(v, version) < 0)
    .sort((a, b) => compareBuzzVersions(b, a))[0] ?? null;
}

/**
 * True when the buzzodz workflow will publish an updater for this version by itself, so the person need only
 * wait: a version newer than the newest supported one (newest, from the catalog), or, with no catalog, any
 * preview. An older version without a release (or a build from source) needs a supported Buzz.
 */
export function awaitsBuzzodz(version: string | null | undefined, newest: string | null | undefined) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(String(version ?? ""))) return false;
  if (typeof newest !== "string" || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(newest)) return !isStableVersion(version);
  return compareBuzzVersions(version, newest) > 0;
}

/**
 * The notice for a Buzz with no buzzodz EL Hub can use (neither its own nor an older one). A version the
 * workflow has yet to build: updates start by themselves once it is published (no time is promised: the
 * build can lag), nothing to do. An old or unknown version (or a build from source): install a supported Buzz.
 */
export function unsupportedBuzzText(version: string | null | undefined, stable: string | null | undefined, newest: string | null | undefined) {
  const later = awaitsBuzzodz(version, newest)
    ? "They start by themselves once EL Hub's updater for this version is published."
    : `To get them back (optional), install a supported Buzz${stable ? ` such as ${stable}` : ""} from ${BUZZ_DOWNLOAD}, or the latest preview from ${BUZZ_PREVIEWS}.`;
  return `Automatic updates can't run on this Buzz version (${version}). Everything else works: choose Update on a plugin that is out of date and approve it in Buzz. ${later}`;
}

/** The "why" sentence for a plugin row on such a Buzz (approveText adds what Update does). */
export const unsupportedBuzzWhy = (version: string | null | undefined) => `Automatic updates can't run on this Buzz version (${version ?? "unknown"}).`;
