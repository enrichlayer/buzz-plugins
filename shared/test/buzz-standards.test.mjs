// Every plugin follows Block's standards for Buzz plugins (scripts/buzz-standards.mjs has the rules and their
// sources), except the violations shared/buzz-standards-baseline.json still lists for it. The baseline only shrinks:
// a new violation fails here, and so does an entry a fix made unnecessary (lower it with
// `npm run standards -- --update`). A plugin the baseline does not name is fully enforced.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RULES, TOKENS_FILE, checkAll, pluginFolders, ratchetMessage, readBaseline, readExceptions } from "../../scripts/buzz-standards.mjs";

const results = checkAll();
const baseline = readBaseline();

for (const result of results) {
  test(`Buzz standards: ${result.folder} has no violation beyond its baseline, and its baseline nothing it no longer needs`, () => {
    assert.deepEqual(result.problems, [], "shared/buzz-standards-exceptions.json");
    const message = ratchetMessage(result.folder, result);
    assert.equal(message, "", `\n${message}`);
  });
}

test("Buzz standards: the baseline names only plugin folders and rules that exist, with positive counts", () => {
  const folders = new Set(pluginFolders());
  assert.ok(folders.size >= 10);
  for (const [folder, rules] of Object.entries(baseline)) {
    assert.ok(folders.has(folder), `${folder} is not a plugin folder: remove it from the baseline`);
    for (const [rule, items] of Object.entries(rules)) {
      assert.ok(RULES[rule], `${folder}: no rule ${rule}`);
      for (const [key, count] of Object.entries(items)) assert.ok(Number.isInteger(count) && count > 0, `${folder} ${rule} ${key}: ${count}`);
    }
  }
});

test("Buzz standards: declared artwork belongs to plugin folders and says why", () => {
  const folders = new Set(pluginFolders());
  for (const [folder, declared] of Object.entries(readExceptions())) {
    assert.ok(folders.has(folder), folder);
    assert.ok(declared.artwork.reason?.length > 20, `${folder}: artwork needs its reason`);
  }
});

test("Buzz standards: the token fixture comes from Buzz's registry at a named commit, and agrees with enrich's", () => {
  const tokens = JSON.parse(readFileSync(TOKENS_FILE, "utf8"));
  assert.equal(tokens.tag, "v1.0.12-preview.5");
  assert.match(tokens.commit, /^[0-9a-f]{40}$/);
  assert.ok(tokens.colour.includes("--text-standard") && tokens.space.includes("--space-panel-inset") && tokens.font.includes("--font-sans"));
  assert.ok(!tokens.colour.includes("--neutral-12") && !tokens.colour.includes("--affordance-row-hover"), "private palette steps and proposed roles stay out");
  // enrich/test/fixtures/buzz-core-tokens.json predates the shared fixture; both come from the same registry.
  const enrich = JSON.parse(readFileSync(new URL("../../enrich/test/fixtures/buzz-core-tokens.json", import.meta.url), "utf8"));
  assert.equal(enrich.commit, tokens.commit);
  for (const group of ["colour", "type", "space", "radius", "motion", "elevation"]) assert.deepEqual([...enrich[group]].sort(), [...tokens[group]].sort(), group);
});

test("Buzz standards: every rule cites its source and says how to fix it", () => {
  for (const [id, rule] of Object.entries(RULES)) {
    assert.ok(rule.title && rule.quote && rule.fix, id);
    const part = "(?:(?:guide|registry|design|plugins|manager|verification|spec|audit):[\\d-]+|ours)";
    assert.match(rule.source, new RegExp(`^${part}(, ${part})*$`), id);
  }
});
