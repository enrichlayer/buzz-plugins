// Copied from shared/standard/storage.ts by `npm run sync`: edit it there, then run `npm run sync`.
// This device's localStorage, read and written without throwing: reading `localStorage` throws where storage is
// blocked, and setItem throws when it is full. Each function takes the storage to use (a test's, or Buzz's window's
// by default); every key a plugin uses starts with its manifest id (docs/cross-plugin-contract.md; `npm run
// standards`, rule storage-keys).

/** The parts of Storage the plugins read and write; a test passes a plain object with them. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** A storage, or none (no window, or storage blocked). */
export type MaybeStorage = KeyValueStorage | null | undefined;

/** The window's localStorage, or undefined where there is none or reading it throws. */
export function localStorageOrUndefined(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/** The text saved under key, or null when there is none or storage cannot be read. */
export function readStored(key: string, storage: Pick<Storage, "getItem"> | null | undefined = localStorageOrUndefined()): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

/** Saves text under key; false when there is no storage or it refused (full, blocked). */
export function writeStored(key: string, value: string, storage: Pick<Storage, "setItem"> | null | undefined = localStorageOrUndefined()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** Removes key; false when there is no storage or it refused. */
export function removeStored(key: string, storage: Pick<Storage, "removeItem"> | null | undefined = localStorageOrUndefined()): boolean {
  try {
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * The JSON saved under key, typed unknown until checked; undefined when there is none, storage cannot be read or the
 * text is not JSON.
 */
export function readStoredJson(key: string, storage: Pick<Storage, "getItem"> | null | undefined = localStorageOrUndefined()): unknown {
  const text = readStored(key, storage);
  if (text === null) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    return undefined;
  }
}

