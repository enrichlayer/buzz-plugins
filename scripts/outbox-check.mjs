#!/usr/bin/env node
// npm run outbox:check: what is outstanding in Buzz's outbox on this computer, read only. macOS and Linux (Ubuntu);
// untested on Linux. Windows is not supported.
//   npm run outbox:check              print outstanding entries by kind and delivery, and ours (below) one by one
//   npm run outbox:check -- --dir D   look under D instead of Buzz's own folders (outboxRoots)
// Exit 0: nothing of ours is failed or unknown. 1: an entry of ours is failed or unknown. 2: the outbox cannot be read.
//
// Buzz keeps every send in its outbox (IndexedDB `buzz-outbox-v2`, object store `events`, one row
// `{ scope, id, operation }` per send: block/buzz-app src/features/relay/outbox-storage.ts, v1.0.19 and
// v1.0.20-preview.10) and refuses every new send once 256 are outstanding in one community (outbox.ts `MAX_PENDING`).
// WebKit keeps that database in an IndexedDB.sqlite3 under folders named by hashes (outboxRoots says where): each
// candidate's IDBDatabaseInfo names its database. WebKit's SQLite store and value format are WebKit's own on every
// port (Source/WebCore/Modules/indexeddb/server/SQLiteIDBBackingStore.cpp), so Linux reads the same way. Buzz has the file open, so it is copied (with its -wal and -shm) to
// a temporary folder and opened there read only; nothing under Buzz's folder is ever written.
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATABASE_NAME = "buzz-outbox-v2";
const EVENTS_STORE = "events";
/** outbox.ts `MAX_PENDING` (v1.0.19 :324, v1.0.20-preview.10 :336). */
export const MAX_PENDING = 256;
const BUNDLE_ID = "xyz.block.buzz.desktop";

/**
 * The folders Buzz's WebKit storage lives under on `platform`, or null where this check does not run.
 * macOS: WKWebView's ~/Library/WebKit/<bundle id>. Linux (untested): Tauri gives each webview the app's local data
 * folder as its data directory (tauri src/manager/webview.rs: `app_local_data_dir()` on Linux and Windows when the
 * window sets none, which Buzz's do not: $XDG_DATA_HOME/<identifier>, ~/.local/share without it), and wry hands
 * WebKitGTK that folder as both its data and cache directory (wry src/webkitgtk/web_context.rs `WebContextImpl::new`).
 * Read in tauri 2.12.4 and wry 0.57.0; Buzz v1.0.19 locks tauri 2.13.0 and wry 0.58.2. The cache folder is searched as
 * well in case a later wry moves storage there, as its own comment proposes. Identifier: src-tauri/tauri.conf.json.
 */
export function outboxRoots(platform = process.platform, env = process.env, home = homedir()) {
  if (platform === "darwin") return [join(home, "Library/WebKit", BUNDLE_ID)];
  if (platform === "linux") {
    return [join(env.XDG_DATA_HOME || join(home, ".local/share"), BUNDLE_ID), join(env.XDG_CACHE_HOME || join(home, ".cache"), BUNDLE_ID)];
  }
  return null;
}

// WebKit's SerializedScriptValue (Source/WebCore/bindings/js/SerializedScriptValue.cpp, SerializationTag): what Buzz's
// outbox rows hold. Only the tags a plain object of strings, numbers, booleans and arrays uses are read; any other
// fails the read (exit 2) rather than guessing.
const TAG = {
  array: 1, object: 2, undefined: 3, null: 4, int: 5, zero: 6, one: 7, false: 8, true: 9, double: 10,
  string: 16, emptyString: 17, objectReference: 19,
};
const TERMINATOR = 0xffffffff;
const STRING_POOL = 0xfffffffe;
const STRING_8BIT = 0x80000000;

/** The JavaScript value in one WebKit serialized blob (Uint8Array). Throws on a tag this reader does not know. */
export function decodeSerializedValue(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 4; // the format version
  const strings = [];
  const objects = [];
  const u8 = () => view.getUint8(at++);
  const u32 = () => { const v = view.getUint32(at, true); at += 4; return v; };
  // A constant pool index is as wide as the pool is long when it is written (writeConstantPoolIndex).
  const index = (pool) => {
    if (pool.length <= 0xff) return u8();
    if (pool.length <= 0xffff) { const v = view.getUint16(at, true); at += 2; return v; }
    return u32();
  };
  const string = () => {
    const head = u32();
    if (head === STRING_POOL) {
      const i = index(strings);
      if (i >= strings.length) throw new Error(`string pool index ${i} out of range`);
      return strings[i];
    }
    if (head === TERMINATOR) return null;
    const length = head & ~STRING_8BIT & 0xffffffff;
    let text;
    if (head & STRING_8BIT) {
      text = Buffer.from(bytes.subarray(at, at + length)).toString("latin1");
      at += length;
    } else {
      text = Buffer.from(bytes.subarray(at, at + length * 2)).toString("utf16le");
      at += length * 2;
    }
    strings.push(text);
    return text;
  };
  const properties = (target) => {
    for (;;) {
      const name = string();
      if (name === null) return target;
      target[name] = value();
    }
  };
  const value = () => {
    const tag = u8();
    switch (tag) {
      case TAG.undefined: return undefined;
      case TAG.null: return null;
      case TAG.int: { const v = view.getInt32(at, true); at += 4; return v; }
      case TAG.zero: return 0;
      case TAG.one: return 1;
      case TAG.false: return false;
      case TAG.true: return true;
      case TAG.double: { const v = view.getFloat64(at, true); at += 8; return v; }
      case TAG.emptyString: return "";
      case TAG.string: {
        const text = string();
        if (text === null) throw new Error("string expected");
        return text;
      }
      case TAG.objectReference: {
        const i = index(objects);
        if (i >= objects.length) throw new Error(`object reference ${i} out of range`);
        return objects[i];
      }
      case TAG.object: {
        const target = {};
        objects.push(target);
        return properties(target);
      }
      case TAG.array: {
        const target = new Array(u32());
        objects.push(target);
        for (;;) {
          const i = u32();
          if (i === TERMINATOR) break;
          target[i] = value();
        }
        return properties(target);
      }
      default: throw new Error(`unknown serialization tag ${tag} at byte ${at - 1}`);
    }
  };
  return value();
}

/** Whether Buzz counts a saved operation toward MAX_PENDING when its outbox loads (outbox.ts `pendingRecord`). */
export function outstanding(operation) {
  return ((!(operation.event?.kind === 9000 && operation.acknowledged) && operation.delivery !== "seen") || !!operation.recovery);
}

const tagValues = (event, name) => (Array.isArray(event?.tags) ? event.tags : []).filter((tag) => Array.isArray(tag) && tag[0] === name).map((tag) => String(tag[1] ?? ""));

/**
 * Which of our plugins an outbox entry belongs to, or "" when none: a tag value under `enrichlayer.` (EL Hub's and
 * Enrich Layer's d tags, Reviews' protocol t tag, Coding's artifact types and keys), or an old EL Hub status report
 * (a kind 9 whose text starts with "EL Hub status:", hub/src/outbox-watch.ts OLD_STATUS_HEADER: EL Hub 2.2.0 and 2.2.1
 * posted them in #el-hub-status, and an unsent one may still sit in an outbox; it holds the channel's id, not its name).
 */
export function ourPlugin(event) {
  for (const tag of Array.isArray(event?.tags) ? event.tags : []) {
    const value = Array.isArray(tag) && typeof tag[1] === "string" ? tag[1] : "";
    const match = /^enrichlayer\.([a-z-]+)/.exec(value);
    if (match) return match[1] === "review" || match[1] === "visual-feedback" ? "review" : match[1];
  }
  if (event?.kind === 9 && typeof event.content === "string" && event.content.startsWith("EL Hub status:")) return "hub";
  return "";
}

/** Every IndexedDB.sqlite3 under dir. */
function candidates(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true }).map(String).filter((path) => path.endsWith("IndexedDB.sqlite3")).map((path) => join(dir, path));
}

/** Opens a copy of file (with its -wal and -shm) read only; calls read(db) and removes the copy. */
function withCopy(file, read) {
  const dir = mkdtempSync(join(tmpdir(), "outbox-check-"));
  try {
    for (const suffix of ["", "-wal", "-shm"]) if (existsSync(file + suffix)) copyFileSync(file + suffix, join(dir, "IndexedDB.sqlite3" + suffix));
    const db = new DatabaseSync(join(dir, "IndexedDB.sqlite3"), { readOnly: true });
    try { return read(db); } finally { db.close(); }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** { file, rows: [{ scope, id, operation }] } for each buzz-outbox-v2 database under the folders dirs. */
export function readOutboxes(dirs) {
  const found = [];
  for (const file of [...new Set(dirs.flatMap(candidates))]) {
    const rows = withCopy(file, (db) => {
      let name;
      try { name = db.prepare("SELECT value FROM IDBDatabaseInfo WHERE key = 'DatabaseName'").get()?.value; } catch { return null; }
      if (name !== DATABASE_NAME) return null;
      const store = db.prepare("SELECT id FROM ObjectStoreInfo WHERE name = ?").get(EVENTS_STORE);
      if (!store) throw new Error(`${file}: no object store "${EVENTS_STORE}"`);
      return db.prepare("SELECT value FROM Records WHERE objectStoreID = ?").all(store.id).map((row) => decodeSerializedValue(new Uint8Array(row.value)));
    });
    if (rows) found.push({ file, rows });
  }
  return found;
}

const pad = (text, width) => String(text).padEnd(width);
const clip = (text, width) => (text.length > width ? `${text.slice(0, width - 1)}…` : text);

/** The report's lines and exit code for the rows of every outbox found. */
export function report(outboxes) {
  const lines = [];
  const rows = outboxes.flatMap((outbox) => outbox.rows).filter((row) => row?.operation && outstanding(row.operation));
  const scopes = new Map();
  for (const row of rows) scopes.set(row.scope, (scopes.get(row.scope) ?? 0) + 1);
  lines.push(`Outstanding in Buzz's outbox: ${rows.length} (Buzz refuses every send at ${MAX_PENDING} in one community).`);
  for (const [scope, count] of scopes) lines.push(`  ${pad(count, 4)} of ${MAX_PENDING}  ${String(scope).replace(/:[0-9a-f]{64}$/, "")}`);
  const byKind = new Map();
  for (const { operation } of rows) {
    const key = `${operation.event?.kind}\t${operation.delivery}`;
    byKind.set(key, (byKind.get(key) ?? 0) + 1);
  }
  lines.push("", `${pad("kind", 7)}${pad("delivery", 10)}count`);
  for (const [key, count] of [...byKind].sort()) {
    const [kind, delivery] = key.split("\t");
    lines.push(`${pad(kind, 7)}${pad(delivery, 10)}${count}`);
  }
  const ours = rows.filter(({ operation }) => ourPlugin(operation.event));
  lines.push("", `Ours: ${ours.length}`);
  let bad = 0;
  for (const { operation } of ours) {
    const event = operation.event;
    const failed = operation.delivery === "failed" || operation.delivery === "unknown";
    if (failed) bad++;
    const d = tagValues(event, "d").join(",");
    const h = tagValues(event, "h").join(",");
    const when = Number.isInteger(event.created_at) ? new Date(event.created_at * 1000).toISOString().slice(0, 16).replace("T", " ") : "?";
    lines.push(`  ${failed ? "!" : " "} ${pad(ourPlugin(event), 8)}kind ${pad(event.kind, 6)}${pad(operation.delivery, 9)}${pad(operation.refused ? "refused" : "", 8)}${when}` +
      `${d ? `  d=${d}` : ""}${h ? `  h=${clip(h, 40)}` : ""}${operation.error ? `  error: ${clip(String(operation.error), 80)}` : ""}`);
  }
  if (bad) lines.push("", `${bad} of ours failed or unknown: a plugin sends what Buzz refuses, or leaves its failures behind.`);
  return { lines, code: bad ? 1 : 0 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--help")) {
    console.log("npm run outbox:check [-- --dir D]: what is outstanding in Buzz's outbox, read from a copy of its storage.\n" +
      "macOS and Linux; untested on Linux. Windows is not supported. Exit 0 ok, 1 a failed or unknown send of ours, 2 unreadable.");
    process.exit(0);
  }
  const at = process.argv.indexOf("--dir");
  const dirs = at > 0 ? [process.argv[at + 1]] : outboxRoots();
  let outboxes;
  try {
    if (!dirs) throw new Error(`not supported on ${process.platform} (macOS and Linux only)`);
    outboxes = readOutboxes(dirs);
    if (!outboxes.length) throw new Error(`no ${DATABASE_NAME} database under ${dirs.join(" or ")}. Is Buzz installed and signed in for this user?`);
  } catch (error) {
    console.error(`outbox:check: cannot read Buzz's outbox: ${error instanceof Error ? error.message : error}`);
    process.exit(2);
  }
  const { lines, code } = report(outboxes);
  console.log(lines.join("\n"));
  process.exit(code);
}
