// Buzz refuses to load a plugin whose manifest breaks these rules: an install says "This repository has no
// plugin at <folder>" and a managed update never applies. Limits from block/buzz-app
// crates/plugin-manager/src/lib.rs (Manifest::validate, v1.0.12-preview.5). Covers enrich/, the copy of
// EnrichLayer-Buzz-Plugin, too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const bytes = (text) => Buffer.byteLength(text, "utf8");
const folders = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(new URL(`${entry.name}/manifest.json`, root)))
  .map((entry) => entry.name);

test("every plugin manifest is one Buzz will load", () => {
  assert.ok(folders.length >= 10);
  for (const folder of folders) {
    const m = JSON.parse(readFileSync(new URL(`${folder}/manifest.json`, root), "utf8"));
    assert.equal(m.apiVersion, 1, `${folder}: apiVersion`);
    assert.ok(m.name?.trim() && bytes(m.name) <= 80, `${folder}: name 1–80 bytes`);
    if (m.description !== undefined) {
      assert.ok(m.description.trim() && bytes(m.description) <= 280, `${folder}: description 1–280 bytes, is ${bytes(m.description)}`);
    }
    const tags = m.discovery?.tags ?? [];
    assert.ok(tags.length <= 16, `${folder}: at most 16 discovery tags`);
    assert.equal(new Set(tags).size, tags.length, `${folder}: duplicate discovery tag`);
    for (const tag of tags) assert.ok(tag.trim() && bytes(tag) <= 80 && !/[\x00-\x1f\x7f]/.test(tag), `${folder}: tag ${tag}`);
  }
});
