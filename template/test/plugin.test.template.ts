// {{name}}: the built plugin.js (npm run build) loads, announces its version and registers its page.
import assert from "node:assert/strict";
import test from "node:test";
import type { Context } from "@buzz/author";
import * as plugin from "./plugin.ts";

/** What the test reads of a registered page. */
type Registered = Readonly<{ id: string; title: string; primary?: boolean }>;

// The fake hands apply only the services the plugin reads; Buzz's Context type is the whole host.
const host = (services: object): Context => services as Context;

test("plugin.js exports inject, apply and VERSION, and apply registers one page", () => {
  assert.deepEqual(plugin.inject, ["react", "pages"]);
  assert.match(plugin.VERSION, /^\d+\.\d+\.\d+$/);
  const pages: Registered[] = [];
  plugin.apply(host({ react: { useState: (v: unknown) => [v, () => {}], createElement: () => null }, pages: { register: (page: Registered) => pages.push(page) } }));
  assert.deepEqual(pages.map((page) => [page.id, page.title, page.primary]), [["main", "{{name}}", true]]);
});
