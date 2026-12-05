// What this device remembers in localStorage: the files viewed in each diff, and each repository's local checkout.
import { CHECKOUT_STORAGE, VIEWED_STORAGE } from "./constants";
import { isObject } from "./visual-review/protocol";

export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;
/** The files marked viewed in one diff: a review head in one scope, and the digest of the diff's text. */
type ViewedScope = Readonly<{ scope: string; digest: string; files: readonly string[] }>;

const isViewedScope = (entry: unknown): entry is ViewedScope => isObject(entry) &&
  typeof entry.scope === "string" && typeof entry.digest === "string" &&
  Array.isArray(entry.files) && entry.files.every((file) => typeof file === "string");

function viewedScopes(storage: KeyValueStorage): ViewedScope[] {
  try {
    const value = JSON.parse(storage.getItem(VIEWED_STORAGE) ?? "[]");
    return Array.isArray(value) ? value.filter(isViewedScope) : [];
  } catch {
    return [];
  }
}

export function viewedFiles(storage: KeyValueStorage, scope: string, digest: string) {
  const entry = viewedScopes(storage).find((entry) => entry.scope === scope && entry.digest === digest);
  return new Set(entry?.files ?? []);
}

export function markFileViewed(storage: KeyValueStorage, scope: string, digest: string, filePath: string) {
  const entries = viewedScopes(storage).filter((entry) => !(entry.scope === scope && entry.digest === digest));
  const files = [...new Set([...viewedFiles(storage, scope, digest), filePath])].slice(-2_000);
  entries.push({ scope, digest, files });
  storage.setItem(VIEWED_STORAGE, JSON.stringify(entries.slice(-50)));
  return new Set(files);
}

/** Each repository's checkout directory, by repository address; the values are as stored, checked where read. */
export function readCheckouts(): Record<string, unknown> {
  try {
    const value = JSON.parse(localStorage.getItem(CHECKOUT_STORAGE) ?? "{}");
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}

export function writeCheckout(repository: string, directory: string) {
  const values = readCheckouts();
  values[repository] = directory;
  const entries = Object.entries(values).slice(-50);
  localStorage.setItem(CHECKOUT_STORAGE, JSON.stringify(Object.fromEntries(entries)));
}
