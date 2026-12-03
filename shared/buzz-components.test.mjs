// Every plugin.js embeds the current shared/buzz-components.css between the generated markers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BEGIN, END, PLUGINS, block, syncSource } from "../scripts/sync-buzz-components.mjs";

test("each plugin embeds the current shared component stylesheet (run npm run sync if this fails)", () => {
  const expected = block();
  for (const plugin of PLUGINS) {
    const source = readFileSync(new URL(`../${plugin}/plugin.js`, import.meta.url), "utf8");
    assert.equal(source.split(BEGIN).length - 1, 1, `${plugin}: one BEGIN marker`);
    assert.equal(source.split(END).length - 1, 1, `${plugin}: one END marker`);
    assert.equal(syncSource(source, expected).problem, "", `${plugin}/plugin.js is out of sync with shared/buzz-components.css`);
  }
});

test("the check reports a stale copy and a missing block", () => {
  const stale = `x\n${block("a{}")}\ny`;
  assert.equal(syncSource(stale, block("b{}")).problem, "stale shared styles");
  assert.equal(syncSource(stale, block("b{}")).next, `x\n${block("b{}")}\ny`);
  assert.equal(syncSource("const OTHER = 1;", block("b{}")).problem, "no BUZZ_COMPONENT_CSS block");
});
