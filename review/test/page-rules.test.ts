// The declarations Linear's page rules gave this plugin's own elements while Linear leaked them (Linear 1.11.0 and
// earlier), which the plugin now carries itself (src/styles.ts, PAGE_RULES_CSS): pinned here, with Linear's specificity,
// and matching only [data-el-review] and what is inside it, never another plugin's elements with the same markers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const RULES: readonly (readonly [string, string])[] = [
  [":root:root:root:root [data-el-page-header]:where([data-el-review], [data-el-review] *)", "margin-bottom: 0;"],
  [":root:root:root:root [data-el-button]:where([data-el-review], [data-el-review] *)", "cursor: pointer; border-radius: var(--radius-capsule, 2.125rem);"],
];

/** value, failing the test when it is missing (where the test expects it present). */
function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

test("page rules: the declarations Linear's rules gave this plugin, in the built stylesheet, matching only its own elements", () => {
  const code = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
  for (const [selector, declarations] of RULES) assert.ok(code.includes(`${selector} { ${declarations} }`), selector);
  const markers = 'data-el-page-stack="" data-el-page-header="" data-el-button=""';
  const { document } = new JSDOM(`<div data-el-review="" id="root" ${markers}><span id="inside" ${markers}></span></div><div id="other" ${markers}><span id="nested" ${markers}></span></div>`).window;
  for (const [selector] of RULES) {
    const at = (id: string) => present(document.getElementById(id)).matches(selector);
    assert.deepEqual([at("root"), at("inside"), at("other"), at("nested")], [true, true, false, false], selector);
  }
});
