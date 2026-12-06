// Buzz refuses to load a plugin whose manifest breaks these rules, and an install or update then fails with
// "This repository has no plugin at …". Limits from block/buzz-app crates/plugin-manager/src/lib.rs
// (Manifest::validate, v1.0.12-preview.5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** The manifest fields these tests check. */
type Manifest = Readonly<{ apiVersion: number; name: string; description: string; discovery?: Readonly<{ tags?: readonly string[] }> }>;
// the plugin's own manifest.json, read as JSON: Manifest
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")) as Manifest;
const bytes = (text: string) => Buffer.byteLength(text, "utf8");

test("manifest stays within Buzz's validation limits", () => {
  assert.equal(manifest.apiVersion, 1);
  assert.ok(manifest.name.trim() && bytes(manifest.name) <= 80, "name: 1–80 bytes");
  assert.ok(manifest.description.trim() && bytes(manifest.description) <= 280, `description: 1–280 bytes, is ${bytes(manifest.description)}`);
  const tags = manifest.discovery?.tags ?? [];
  assert.ok(tags.length <= 16, "at most 16 discovery tags");
  assert.equal(new Set(tags).size, tags.length, "no duplicate tags");
  for (const tag of tags) assert.ok(tag.trim() && bytes(tag) <= 80 && !/[\x00-\x1f\x7f]/.test(tag), `tag ${tag}`);
});

test("manifest description tells Buzz's install review that lookups are shared with the person's Buzz community by default", () => {
  assert.match(manifest.description, /Lookups are shared with your Buzz community by default\./);
  assert.match(manifest.description, /your own API key/);
});
