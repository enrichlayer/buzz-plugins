// Every plugin that has adopted the standard (scripts/standard.mjs) has a README.md with the agreed sections, in the
// order of template/README.template.md, that Buzz can install with it: UTF-8, at most 256 KB, no emoji.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PLUGINS } from "../../scripts/sync-buzz-components.mjs";
import { README_LIMIT, README_SECTIONS, adopted } from "../../scripts/standard.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Problems with a README's bytes, as a plugin's README.md or the template's. */
export function readmeProblems(label, bytes) {
  const problems = [];
  if (bytes.length > README_LIMIT) problems.push(`${label}: ${bytes.length} bytes, over Buzz's ${README_LIMIT}`);
  let text = "";
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return [...problems, `${label}: not UTF-8`]; }
  if (!/^# \S/.test(text)) problems.push(`${label}: starts with "# <plugin name>"`);
  const sections = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  if (JSON.stringify(sections) !== JSON.stringify(README_SECTIONS)) problems.push(`${label}: its sections are ${sections.join(" / ") || "none"}; they must be ${README_SECTIONS.join(" / ")}`);
  if (/\p{Extended_Pictographic}/u.test(text)) problems.push(`${label}: has an emoji`);
  return problems;
}

test("each plugin that has adopted the standard has a README.md with the agreed sections that Buzz can install", () => {
  const folders = PLUGINS.filter((folder) => adopted(`${root}${folder}`));
  const problems = folders.flatMap((folder) => existsSync(`${root}${folder}/README.md`)
    ? readmeProblems(`${folder}/README.md`, readFileSync(`${root}${folder}/README.md`))
    : [`${folder}/README.md is missing (template/README.template.md)`]);
  assert.deepEqual(problems, []);
});

test("template/README.template.md, which new plugins start from, has the agreed sections", () => {
  assert.deepEqual(readmeProblems("template/README.template.md", readFileSync(`${root}template/README.template.md`)), []);
});

test("a README with other sections, over 256 KB or with an emoji is refused", () => {
  const good = `# X\n${README_SECTIONS.map((s) => `\n## ${s}\n\nText.\n`).join("")}`;
  assert.deepEqual(readmeProblems("x", Buffer.from(good)), []);
  assert.equal(readmeProblems("x", Buffer.from(good.replace("## Settings", "## Options"))).length, 1);
  assert.equal(readmeProblems("x", Buffer.from(good + "\u{1F680}")).length, 1);
  assert.equal(readmeProblems("x", Buffer.from(good + "a".repeat(README_LIMIT))).length, 1);
  assert.deepEqual(readmeProblems("x", Buffer.from([0xff, 0xfe])), ["x: not UTF-8"]);
});
