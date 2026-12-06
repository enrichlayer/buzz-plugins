// Every plugin manifest is one Buzz will load (scripts/manifest-limits.mjs has Buzz's limits).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { manifestProblems } from "../../scripts/manifest-limits.mjs";

const root = new URL("../../", import.meta.url);
const folders = readdirSync(root, { withFileTypes: true })
  // Not dot-folders: scripts/new-plugin.test.mjs makes a short-lived one with a manifest while this file runs.
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules" && existsSync(new URL(`${entry.name}/manifest.json`, root)))
  .map((entry) => entry.name);

test("every plugin manifest is one Buzz will load", () => {
  assert.ok(folders.length >= 10);
  for (const folder of folders) assert.deepEqual(manifestProblems(JSON.parse(readFileSync(new URL(`${folder}/manifest.json`, root), "utf8")), folder), []);
});

test("manifestProblems names each limit a manifest breaks", () => {
  const ok = { apiVersion: 1, name: "Enrich Layer", description: "Look up a person.", discovery: { tags: ["enrichment"] } };
  assert.deepEqual(manifestProblems(ok, "x"), []);
  assert.deepEqual(manifestProblems({ ...ok, apiVersion: 2 }, "x"), ["x: apiVersion"]);
  assert.deepEqual(manifestProblems({ ...ok, name: " " }, "x"), ["x: name 1–80 bytes"]);
  assert.deepEqual(manifestProblems({ ...ok, description: "é".repeat(141) }, "x"), ["x: description 1–280 bytes, is 282"]);
  assert.deepEqual(manifestProblems({ ...ok, discovery: { tags: Array(17).fill(0).map((_, i) => `t${i}`) } }, "x"), ["x: at most 16 discovery tags"]);
  assert.deepEqual(manifestProblems({ ...ok, discovery: { tags: ["a", "a"] } }, "x"), ["x: duplicate discovery tag"]);
  assert.deepEqual(manifestProblems({ ...ok, discovery: { tags: ["a\nb"] } }, "x"), ["x: tag a\nb"]);
});
