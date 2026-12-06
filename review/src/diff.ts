// Diffs: parsing unified diffs into rows, searching them, and their canonical identity (git patch-id plus the changed
// content), which a verdict carries to a later head with the same diff.
import { MAX_DIFF } from "./constants";
import { spawns, type HostProcess, type ReviewHost, type SpawningHost } from "./host";
import type { DiffFile, DiffIdentity, DiffLine, DiffPair } from "./types";

export async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

/** One search match: a row of one file, and with includeLine the matching lines of that row. */
export type DiffMatch = { filePath: string; sourceIndex: number; rows?: DiffLine[] };

/** A match with its matching lines (searchDiff with includeLine). */
export type LineMatch = DiffMatch & { rows: DiffLine[] };

export function searchDiff(files: readonly DiffFile[], query: string, split: boolean, limit: number, includeLine: true): { matches: LineMatch[]; truncated: boolean };
export function searchDiff(files: readonly DiffFile[], query: string, split?: boolean, limit?: number, includeLine?: boolean): { matches: DiffMatch[]; truncated: boolean };
export function searchDiff(files: readonly DiffFile[], query: string, split = false, limit = 200, includeLine = false) {
  const needle = query.toLocaleLowerCase();
  const matches: DiffMatch[] = [];
  if (!needle) return { matches, truncated: false };
  for (const file of files) {
    const rows = split ? splitDiffRows(file.rows) : file.rows.map((row) => ({ left: row, right: row }));
    for (let sourceIndex = 0; sourceIndex < rows.length; sourceIndex++) {
      const { left, right } = rows[sourceIndex];
      const text = `${left?.text ?? ""}\n${right?.text ?? ""}`.toLocaleLowerCase();
      if (!text.includes(needle)) continue;
      if (matches.length >= limit) return { matches, truncated: true };
      const match: DiffMatch = { filePath: file.path, sourceIndex };
      if (includeLine) {
        match.rows = [left, right].filter((row, index, both): row is DiffLine => row !== null && both.indexOf(row) === index && row.text.toLocaleLowerCase().includes(needle));
      }
      matches.push(match);
    }
  }
  return { matches, truncated: false };
}

export function cleanPath(path: string | null | undefined) {
  if (
    typeof path !== "string" ||
    !path ||
    path.length > 4096 ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    return null;
  }
  return path;
}

export function hasOpaqueBinaryChange(diff: string) {
  let declaresBinary = false;
  let carriesPayload = false;
  const opaque = () => declaresBinary && !carriesPayload;
  for (const raw of String(diff).split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line.startsWith("diff --git ")) {
      if (opaque()) return true;
      declaresBinary = false;
      carriesPayload = false;
    } else if (line.startsWith("Binary files ") && line.endsWith(" differ")) {
      declaresBinary = true;
    } else if (line === "GIT binary patch") {
      declaresBinary = true;
      carriesPayload = true;
    }
  }
  return opaque();
}

async function changedContentHash(diff: string) {
  const material = [];
  let inHunk = false;
  for (const raw of diff.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (!line) continue;
    if (line.startsWith("diff --git ")) {
      inHunk = false;
      material.push(line);
    } else if (line.startsWith("@@")) {
      inHunk = true;
    } else if (!line.startsWith("index ") && !(!inHunk && (line.startsWith("--- ") || line.startsWith("+++ "))) && !(inHunk && line.startsWith(" "))) {
      material.push(line);
    }
  }
  return sha256(material.join("\n"));
}

export async function diffHunkEpochs(diff: string) {
  const result: { path: string; hunkEpoch: string }[] = [];
  let header: string | null = null;
  let path = "";
  let metadata: string[] = [];
  let body: string[] | null = null;
  let sawHunk = false;
  const identity = async (lines: readonly string[]) => sha256(lines.join("\n"));
  const flushHunk = async () => {
    if (header !== null && body !== null) result.push({ path, hunkEpoch: await identity([header, ...metadata, "@@", ...body]) });
    body = null;
  };
  const flushFile = async () => {
    await flushHunk();
    if (header !== null && !sawHunk) result.push({ path, hunkEpoch: await identity([header, ...metadata]) });
  };
  for (const raw of String(diff).split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line.startsWith("diff --git ")) {
      await flushFile();
      header = line;
      const rest = line.slice("diff --git ".length);
      const split = rest.lastIndexOf(" b/");
      path = split === -1 ? rest : rest.slice(split + 3);
      metadata = [];
      sawHunk = false;
    } else if (header !== null && line.startsWith("@@")) {
      await flushHunk();
      body = [];
      sawHunk = true;
    } else if (header !== null && line) {
      if (body !== null) body.push(line);
      else if (!line.startsWith("index ")) {
        if (line.startsWith("+++ ")) {
          if (line.startsWith("+++ b/")) path = line.slice(6);
        } else if (!line.startsWith("--- ")) metadata.push(line);
      }
    }
  }
  await flushFile();
  return result;
}

async function runPatchId(host: SpawningHost, diff: string, signal: AbortSignal | undefined) {
  let output = "";
  let child: HostProcess | undefined;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 30_000);
  const stop = () => child?.kill();
  timeout.signal.addEventListener("abort", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    child = await host.spawn("git", {
      args: ["patch-id", "--stable"],
      onStdout(chunk) {
        output += chunk;
        if (output.length > 4096) timeout.abort(new Error("git patch-id returned too much output."));
      },
      onStderr() {},
    });
    await child.end(diff);
    const code = await child.exited;
    if (timeout.signal.aborted || signal?.aborted) throw timeout.signal.reason ?? signal?.reason;
    if (code !== 0) return null;
    const id = output.trim().split(/\s+/)[0];
    if (!id) return "no-textual-hunks";
    return /^[0-9a-f]{40,64}$/.test(id) ? id : null;
  } finally {
    clearTimeout(timer);
    timeout.signal.removeEventListener("abort", stop);
    signal?.removeEventListener("abort", stop);
  }
}

// Canonical identity: stable patch-id plus whitespace-exact
// changed content. An opaque binary marker can never carry an approval.
export async function computeDiffIdentity(host: ReviewHost | null | undefined, diff: string, signal?: AbortSignal): Promise<DiffIdentity> {
  if (!spawns(host)) throw new Error("Diff identity requires the desktop Git host.");
  if (diff.length > MAX_DIFF) throw new Error("This diff is too large to identify.");
  signal?.throwIfAborted();
  const opaqueBinary = hasOpaqueBinaryChange(diff);
  if (!diff.trim()) return { diffHash: "empty", hunks: [], opaqueBinary };
  const structural = diff.split("\n").some((line) => line.startsWith("@@"))
    ? await runPatchId(host, diff, signal)
    : "no-textual-hunks";
  if (!structural) throw new Error("Git could not compute a stable patch identity.");
  return {
    diffHash: await sha256(`${structural}:${await changedContentHash(diff)}`),
    hunks: await diffHunkEpochs(diff),
    opaqueBinary,
  };
}

/** A file while parseDiff reads it. */
type ParsingFile = Omit<DiffFile, "path"> & { path: string | null };

export function parseDiff(text: unknown): DiffFile[] {
  if (typeof text !== "string" || text.length > MAX_DIFF) throw new Error("This diff is too large to show.");
  // A file's path is null until its +++ line names it; files without one are dropped.
  const files: ParsingFile[] = [];
  let file: ParsingFile | null = null;
  let oldLine = 0;
  let newLine = 0;
  let lines = 0;
  const finish = () => {
    if (file) files.push(file);
    file = null;
  };
  for (const line of text.split("\n")) {
    if (line.startsWith("diff --git ")) {
      finish();
      file = { path: null, rows: [] };
      oldLine = 0;
      newLine = 0;
      continue;
    }
    if (!file) continue;
    if (!file.rows.length && line.startsWith("--- ")) {
      const raw = line.slice(4);
      file.oldPath = raw === "/dev/null" ? null : cleanPath(raw.replace(/^a\//, ""));
      if (raw !== "/dev/null" && !file.oldPath) throw new Error("The diff contains an unsafe file path.");
      continue;
    }
    if (!file.rows.length && line.startsWith("+++ ")) {
      const raw = line.slice(4);
      file.newPath = raw === "/dev/null" ? null : cleanPath(raw.replace(/^b\//, ""));
      if (raw !== "/dev/null" && !file.newPath) throw new Error("The diff contains an unsafe file path.");
      const path = file.newPath ?? file.oldPath;
      if (!path) throw new Error("The diff contains an unsafe file path.");
      file.path = path;
      continue;
    }
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      file.rows.push({ type: "hunk", text: line });
      continue;
    }
    if (line.startsWith("\\")) continue;
    if (!file.path || (!oldLine && !newLine)) continue;
    if (++lines > 100_000) throw new Error("This diff has too many lines to show.");
    if (line.startsWith(" ")) {
      file.rows.push({ type: "context", oldLine: oldLine++, newLine: newLine++, text: line.slice(1) });
    } else if (line.startsWith("-")) {
      file.rows.push({ type: "old", oldLine: oldLine++, text: line.slice(1) });
    } else if (line.startsWith("+")) {
      file.rows.push({ type: "new", newLine: newLine++, text: line.slice(1) });
    }
  }
  finish();
  return files.filter((value): value is DiffFile => Boolean(value.path));
}

export function splitDiffRows(rows: readonly DiffLine[]) {
  const paired: DiffPair[] = [];
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    if (row.type === "hunk" || row.type === "context") {
      paired.push({ left: row, right: row });
      index++;
      continue;
    }
    if (row.type === "old") {
      const oldRows = [];
      const newRows = [];
      while (rows[index]?.type === "old") oldRows.push(rows[index++]);
      while (rows[index]?.type === "new") newRows.push(rows[index++]);
      const count = Math.max(oldRows.length, newRows.length);
      for (let offset = 0; offset < count; offset++) {
        paired.push({ left: oldRows[offset] ?? null, right: newRows[offset] ?? null });
      }
      continue;
    }
    paired.push({ left: null, right: row });
    index++;
  }
  return paired;
}
