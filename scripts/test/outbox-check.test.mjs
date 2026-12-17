// scripts/outbox-check.mjs: decoding WebKit's serialized values, what counts as outstanding and as ours, the exit code,
// and reading a buzz-outbox-v2 database found by its name among other IndexedDB files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { decodeSerializedValue, ourPlugin, outboxRoots, outstanding, readOutboxes, report } from "../outbox-check.mjs";

/** WebKit's SerializedScriptValue for plain objects, arrays, strings, integers and booleans (the subset Buzz's rows use). */
function serialize(value) {
  const bytes = [];
  const u32 = (n) => bytes.push(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff);
  const strings = new Map();
  const string = (text) => {
    if (strings.has(text)) { u32(0xfffffffe); bytes.push(strings.get(text)); return; }
    strings.set(text, strings.size);
    if (/^[\x00-\xff]*$/.test(text)) { u32(text.length | 0x80000000); for (const c of text) bytes.push(c.charCodeAt(0)); }
    else { u32(text.length); for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); bytes.push(c & 0xff, c >> 8); } }
  };
  const write = (v) => {
    if (v === true) bytes.push(9);
    else if (v === false) bytes.push(8);
    else if (v === undefined) bytes.push(3);
    else if (v === null) bytes.push(4);
    else if (typeof v === "number") { bytes.push(5); u32(v); }
    else if (v === "") bytes.push(17);
    else if (typeof v === "string") { bytes.push(16); string(v); }
    else if (Array.isArray(v)) { bytes.push(1); u32(v.length); v.forEach((item, i) => { u32(i); write(item); }); u32(0xffffffff); u32(0xffffffff); }
    else { bytes.push(2); for (const [key, item] of Object.entries(v)) { string(key); write(item); } u32(0xffffffff); }
  };
  u32(15);
  write(value);
  return new Uint8Array(bytes);
}

const SCOPE = `https://team.example:${"a".repeat(64)}`;
const row = (id, kind, tags, delivery, extra = {}) => ({ scope: SCOPE, id, operation: { event: { id, kind, tags, content: "x", created_at: 1_765_000_000 }, delivery, ...extra } });

test("decodes objects, arrays, pooled strings, UTF-16 text, integers and booleans", () => {
  const value = { scope: SCOPE, id: "é→", operation: { event: { kind: 30315, tags: [["d", "enrichlayer.hub/not-people"], ["client-id", "id"]], content: "" }, delivery: "failed", refused: true, again: SCOPE } };
  assert.deepEqual(decodeSerializedValue(serialize(value)), value);
});

test("outstanding is what Buzz's outbox counts toward MAX_PENDING", () => {
  assert.equal(outstanding({ event: { kind: 9 }, delivery: "seen" }), false);
  assert.equal(outstanding({ event: { kind: 9 }, delivery: "seen", recovery: { key: "k", value: "v" } }), true);
  assert.equal(outstanding({ event: { kind: 9000 }, delivery: "accepted", acknowledged: true }), false);
  for (const delivery of ["sending", "accepted", "unknown", "failed"]) assert.equal(outstanding({ event: { kind: 9 }, delivery }), true);
});

test("ours: tags under enrichlayer. and EL Hub's status messages", () => {
  assert.equal(ourPlugin({ kind: 30315, tags: [["d", "enrichlayer.enrich/lookups"]] }), "enrich");
  assert.equal(ourPlugin({ kind: 9, tags: [["h", "c"], ["t", "enrichlayer.review.v2"]] }), "review");
  assert.equal(ourPlugin({ kind: 9, tags: [["h", "c"]], content: "EL Hub status: all current" }), "hub");
  assert.equal(ourPlugin({ kind: 9, tags: [["h", "c"]], content: "hello" }), "");
});

test("exit 1 only for a failed or unknown entry of ours", () => {
  const theirs = row("1", 9, [["h", "c"]], "failed", { error: "Channel is archived" });
  const ours = row("2", 30315, [["d", "enrichlayer.hub/not-people"]], "failed", { error: "Status rejected" });
  const sending = row("3", 30315, [["d", "enrichlayer.enrich/lookups"]], "sending");
  assert.equal(report([{ rows: [theirs, sending] }]).code, 0);
  const result = report([{ rows: [theirs, ours, row("4", 9, [], "seen")] }]);
  assert.equal(result.code, 1);
  assert.match(result.lines.join("\n"), /Outstanding in Buzz's outbox: 2 /);
  assert.match(result.lines.join("\n"), /! hub +kind 30315 failed .*d=enrichlayer\.hub\/not-people .*error: Status rejected/);
});

/** Writes a WebKit IndexedDB.sqlite3 at dir/path named name, with stores [[id, store name, values]]. */
function database(dir, path, name, stores) {
  mkdirSync(join(dir, path), { recursive: true });
  const db = new DatabaseSync(join(dir, path, "IndexedDB.sqlite3"));
  db.exec("CREATE TABLE IDBDatabaseInfo (key TEXT, value TEXT); CREATE TABLE ObjectStoreInfo (id INTEGER, name TEXT); CREATE TABLE Records (objectStoreID INTEGER, key TEXT, value BLOB, recordID INTEGER PRIMARY KEY)");
  db.prepare("INSERT INTO IDBDatabaseInfo VALUES ('DatabaseName', ?)").run(name);
  for (const [id, store, rows] of stores) {
    db.prepare("INSERT INTO ObjectStoreInfo VALUES (?, ?)").run(id, store);
    for (const value of rows) db.prepare("INSERT INTO Records (objectStoreID, key, value) VALUES (?, '', ?)").run(id, serialize(value));
  }
  db.close();
}
const tempDir = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "outbox-check-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("finds buzz-outbox-v2 by its name and reads its events store", (t) => {
  const dir = tempDir(t);
  database(dir, "A1", "buzz-read-state-v1", [[1, "partitions", [{ scope: SCOPE }]]]);
  database(dir, "B2", "buzz-outbox-v2", [[7, "partitions", [true]], [8, "events", [row("5", 9, [["h", "c"]], "failed")]]]);
  const found = readOutboxes([dir]);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].rows.map((r) => r.operation.delivery), ["failed"]);
});

test("where Buzz's storage is: macOS, Linux with and without XDG folders, not Windows", () => {
  assert.deepEqual(outboxRoots("darwin", {}, "/Users/ada"), ["/Users/ada/Library/WebKit/xyz.block.buzz.desktop"]);
  assert.deepEqual(outboxRoots("linux", {}, "/home/ada"), ["/home/ada/.local/share/xyz.block.buzz.desktop", "/home/ada/.cache/xyz.block.buzz.desktop"]);
  assert.deepEqual(outboxRoots("linux", { XDG_DATA_HOME: "/data", XDG_CACHE_HOME: "/cache" }, "/home/ada"), ["/data/xyz.block.buzz.desktop", "/cache/xyz.block.buzz.desktop"]);
  assert.equal(outboxRoots("win32", {}, "C:\\Users\\ada"), null);
});

test("Linux: finds the outbox in a WebKitGTK tree under the XDG data folder (untested on a real Ubuntu)", (t) => {
  const home = tempDir(t);
  const [data, cache] = outboxRoots("linux", {}, home);
  // WebKitGTK 2.40 and later keep origin storage under storage/<salted origin>/<origin>/IndexedDB/<hash>; older
  // releases under databases/indexeddb/v1/<origin>/<hash>. Either is found by name.
  database(data, "storage/S1/S1/IndexedDB/F00D", "buzz-outbox-v2", [[2, "events", [row("6", 30315, [["d", "enrichlayer.enrich/lookups"]], "failed")]]]);
  database(data, "databases/indexeddb/v1/https_team.example_0/BEEF", "buzz-channel-heads-v1", [[3, "heads", []]]);
  mkdirSync(cache, { recursive: true });
  const found = readOutboxes([data, cache]);
  assert.equal(found.length, 1);
  assert.equal(report(found).code, 1);
});

test("exit 2 with a clear message when no outbox is found", (t) => {
  const run = spawnSync(process.execPath, [new URL("../outbox-check.mjs", import.meta.url).pathname, "--dir", tempDir(t)], { encoding: "utf8" });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /cannot read Buzz's outbox: no buzz-outbox-v2 database under /);
});
