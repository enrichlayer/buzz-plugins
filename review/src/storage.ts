function viewedScopes(storage) {
  try {
    const value = JSON.parse(storage.getItem(VIEWED_STORAGE) ?? "[]");
    return Array.isArray(value) ? value.filter((entry) => entry &&
      typeof entry.scope === "string" && typeof entry.digest === "string" &&
      Array.isArray(entry.files) && entry.files.every((file) => typeof file === "string")) : [];
  } catch {
    return [];
  }
}

export function viewedFiles(storage, scope, digest) {
  const entry = viewedScopes(storage).find((entry) => entry.scope === scope && entry.digest === digest);
  return new Set(entry?.files ?? []);
}

export function markFileViewed(storage, scope, digest, filePath) {
  const entries = viewedScopes(storage).filter((entry) => !(entry.scope === scope && entry.digest === digest));
  const files = [...new Set([...viewedFiles(storage, scope, digest), filePath])].slice(-2_000);
  entries.push({ scope, digest, files });
  storage.setItem(VIEWED_STORAGE, JSON.stringify(entries.slice(-50)));
  return new Set(files);
}

function readCheckouts() {
  try {
    const value = JSON.parse(localStorage.getItem(CHECKOUT_STORAGE) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeCheckout(repository, directory) {
  const values = readCheckouts();
  values[repository] = directory;
  const entries = Object.entries(values).slice(-50);
  localStorage.setItem(CHECKOUT_STORAGE, JSON.stringify(Object.fromEntries(entries)));
}
