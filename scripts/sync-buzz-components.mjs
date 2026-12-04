#!/usr/bin/env node
// Embeds shared/buzz-components.css in every plugin.js as `const BUZZ_COMPONENT_CSS = "...";` between
// the BEGIN/END marker lines, so each plugin stays one self-contained file with no build step.
//   node scripts/sync-buzz-components.mjs          rewrite the embedded blocks
//   node scripts/sync-buzz-components.mjs --check  change nothing; exit 1 naming stale or missing blocks
import { readFileSync, writeFileSync } from "node:fs";

export const PLUGINS = ["annotations", "coding", "deck", "el-buzz-theme", "hub", "linear", "linear-web", "provision", "review"];
export const BEGIN = "// BEGIN shared/buzz-components.css: generated, edit the source and run `npm run sync`";
export const END = "// END shared/buzz-components.css";
const root = new URL("../", import.meta.url);

/** The embedded block for the current shared source. */
export function block(css = readFileSync(new URL("shared/buzz-components.css", root), "utf8")) {
  return `${BEGIN}\nconst BUZZ_COMPONENT_CSS = ${JSON.stringify(css)};\n${END}`;
}

/** { source, next, problem } for one plugin.js text: next is the text with an up-to-date block. */
export function syncSource(source, expected = block()) {
  const start = source.indexOf(BEGIN);
  const end = source.indexOf(END);
  if (start >= 0 && end > start) {
    const current = source.slice(start, end + END.length);
    return { next: source.slice(0, start) + expected + source.slice(end + END.length), problem: current === expected ? "" : "stale shared styles" };
  }
  // First run: wrap the existing hand-maintained line in markers.
  const line = /^const BUZZ_COMPONENT_CSS = .*;$/m.exec(source);
  if (!line) return { next: source, problem: "no BUZZ_COMPONENT_CSS block" };
  return { next: source.slice(0, line.index) + expected + source.slice(line.index + line[0].length), problem: "missing markers" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes("--check");
  const expected = block();
  const problems = [];
  for (const plugin of PLUGINS) {
    const file = new URL(`${plugin}/plugin.js`, root);
    const source = readFileSync(file, "utf8");
    const { next, problem } = syncSource(source, expected);
    if (!problem) continue;
    if (check || problem === "no BUZZ_COMPONENT_CSS block") problems.push(`${plugin}/plugin.js: ${problem}`);
    else writeFileSync(file, next);
  }
  if (problems.length) {
    console.error(`${problems.join("\n")}\n${check ? "Run npm run sync to update the embedded copies." : ""}`.trim());
    process.exit(1);
  }
  if (!check) console.log("Embedded shared/buzz-components.css in every plugin.");
}
