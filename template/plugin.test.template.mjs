// {{name}}: the built plugin.js (npm run build) loads, announces its version and registers its page.
import assert from "node:assert/strict";
import test from "node:test";
import * as plugin from "./plugin.js";

test("plugin.js exports inject, apply and VERSION, and apply registers one page", () => {
  assert.deepEqual(plugin.inject, ["react", "pages"]);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
  const pages = [];
  plugin.apply({ react: { useState: (v) => [v, () => {}], createElement: () => null }, pages: { register: (page) => pages.push(page) } });
  assert.deepEqual(pages.map((page) => [page.id, page.title, page.primary]), [["main", "{{name}}", true]]);
});
