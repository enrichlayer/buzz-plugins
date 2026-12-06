# Converting a plugin to TypeScript

Our plugins move to Block's plugin template setup: TypeScript source in `<folder>/src/`, built by Vite into the one
`<folder>/plugin.js` Buzz loads, typed against Block's plugin SDK (`@buzz/author`). Enrich Layer (`enrich/`) went
first. This page is everything needed to convert one more plugin; read the repository's `AGENTS.md` (Pitfalls, Design)
and `VERSIONING.md` too. One person (or agent) converts one plugin and touches only that plugin's folder.

## What a converted plugin looks like

```
<folder>/
  manifest.json      unchanged, never edited by a conversion (its host block above all)
  plugin.js          BUILT from src/ by `npm run build` / `npm run sync`; committed; Buzz loads this file
  src/index.ts(x)    the entry: exports `inject`, `apply(ctx)` and every name plugin.js exported before
  src/*.ts(x)        the modules
  tsconfig.json      exactly { "extends": "../tsconfig.base.json", "include": ["src"] }
  test/              the tests, their helpers and fixtures: they import ../plugin.js (the built file);
                     *.test.mjs until converted to *.test.ts (Tests in TypeScript, below)
```

Nothing else is needed: the root tooling finds a plugin with `manifest.json` and `src/index.ts` or `src/index.tsx`
(`scripts/build-plugins.mjs`, `sourcePlugins`), so converting one never edits `package.json`, `scripts/`, the
workflow or `AGENTS.md`.

The shared setup, at the root, once:

- `tsconfig.base.json`: fully strict (Block's template settings). `npm run typecheck` refuses a plugin tsconfig that
  sets any `compilerOptions` of its own.
- `scripts/plugin-build-config.mjs`: the Vite config (Block's `template/vite.config.ts`: classic JSX on the host's
  React, `react` and `@buzz/author` refused as runtime imports, one self-contained ES module exporting `apply`), plus
  the generated version block put first.
- `vendor/buzz-author-*.tgz`: Block's type-only SDK (`@buzz/author`, also brings `@types/react`), a root dev
  dependency with `typescript` and `vite`, pinned to the versions Block's template uses.

## Rules

- **Full strict, no exceptions.** No `any` (explicit or implied), no `@ts-nocheck` / `@ts-ignore` /
  `@ts-expect-error`, no non-null assertions, no `compilerOptions` in the plugin's `tsconfig.json`. `npm run typecheck`
  must pass for the plugin before it is released. Then adopt the standard (shared helpers, host types and strict
  typings copied into the plugin, no widened typings): [adopting-the-standard.md](adopting-the-standard.md).
- **Behaviour identical.** The existing tests pass unchanged against the built `plugin.js`. Keep every exported name
  (tests and EL Hub import them), every localStorage key, event name, relay kind and `d` tag, CSS text and data URL.
- **Type the host from the SDK.** `import type { Context, Host, HostRequest, HostResponse, Page, Pages, Panel,
  Panels, Conversation, RelayData, AgentHook, SettingsCard } from "@buzz/author";` (see
  `node_modules/@buzz/author/types/plugins/author.d.ts` for the full list). `apply(ctx: Context)`; React is
  `ctx.react` (typed `typeof React`), components are `React.FC`/`ComponentType` from `import type ... from "react"`.
  Imports from `@buzz/author` and `react` must be `import type` (the build refuses runtime ones).
- **Where the SDK has no type** (Buzz's ui registry `ctx.reflect.get("ui")`, an untyped event payload, JSON from a
  network API or localStorage): read it as `unknown` and narrow with checks the code already makes, behind a small
  interface the plugin declares (see `template/src/index.tsx`, `hostUi`). Never widen to `any`.
- **A plugin's own types live in its own `src/types.ts`** (or beside the module that owns them). Nothing goes in a
  shared root file; plugins do not import each other's source.
- **`declare function announceVersion(): void;`** in the module whose `apply` calls it: the build defines it (below).
- Classic JSX (`.tsx`) or `React.createElement` calls are both fine; keep what the plugin has unless you are already
  rewriting a component.

## How the version block and shared styles survive the build

- **Version block.** `npm run sync` and `npm run build` both write `<folder>/plugin.js` starting with
  `// BEGIN version ... // END version` (`export const VERSION` and `announceVersion()`), from
  `shared/versions.json`, byte for byte as for a plain plugin. So `npm run bump -- <folder> patch|minor|major` and
  the version checks work unchanged; the source never holds a version.
- **Shared component styles** (`shared/buzz-components.css`, every plugin but enrich): sync no longer stamps a
  `BUZZ_COMPONENT_CSS` block into a built plugin. Import the stylesheet instead, and the build embeds it, after
  checking it against its pin (`shared/components-source.json`):

  ```ts
  import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
  ```

  with `src/env.d.ts`: `declare module "*?raw" { const text: string; export default text; }`.
- **Output.** Vite re-prints the code (tabs, its own line breaks) and keeps only JSDoc and legal comments; template
  literals (CSS, SVG) stay as written. It heads each module with `// src/<file>.ts`.

## Steps

1. Branch from `origin/main`; `npm ci`.
2. Write `<folder>/src/` from `<folder>/plugin.js`: drop the generated version block (and the `BUZZ_COMPONENT_CSS`
   block), split the rest into modules, and re-export every previously exported name from `src/index.ts(x)` by name
   (`export { a, b } from "./x";`, not `export *`, so no new names appear). Keep the file's header comment in
   `src/index.ts(x)`.
3. Add `<folder>/tsconfig.json` exactly as above.
4. `npm run sync` (builds `plugin.js`, restamps, refreshes hashes), then `npm run bump -- <folder> patch` (plugin.js
   changed; no behaviour change is a PATCH).
5. Check, all of them green:

   ```sh
   npm run typecheck                 # every TypeScript plugin, full strict
   npm run build:check               # committed plugin.js == what src builds to
   npm run sync:check                # generated blocks, hashes, versions (also checks the build)
   npm run standards                 # Block's standards: nothing beyond the plugin's baseline (AGENTS.md)
   npm test -- <folder>              # this plugin's tests
   npm test                          # every test (stops after 5 minutes)
   npm run host:check                # host blocks unchanged from the published policy (12 of 12)
   git status --short                # nothing under node_modules/, dist/ or other build output
   ```
6. Commit `<folder>/src/`, `<folder>/tsconfig.json`, `<folder>/plugin.js`, `shared/versions.json`.

## Silent updates stay silent

Checked against Buzz's plugin manager (`gh api 'repos/block/buzz-app/contents/crates/plugin-manager/src/imports.rs?ref=v1.0.12-preview.5' -H 'Accept: application/vnd.github.raw'`, also `managed.rs`, `automatic.rs`):

- Buzz's Git import treats every folder with a `manifest.json` as a plugin and reads from it only `manifest.json`,
  `plugin.js`, `plugin.artifact.json`, `plugin.signature.json`, `README.md`, `icon.png` and `icon.jpg`; folders named
  `node_modules` or `target` are skipped. `src/`, `tsconfig.json` and tests in the folder change nothing Buzz installs
  or hashes. A new `README.md` or icon in a plugin folder *would* (Buzz shows and hashes them): do not add one.
- A managed update installs silently (`Outdated` → automatic) when the policy pins the same repository and path, the
  host grants are unchanged and the publisher is unchanged (`automatic.rs`). A conversion changes only `plugin.js`'s
  text, so all of that holds; never change `manifest.json`, the repository or the path.
- Repository limits: 20,000 tree entries, 256 MB. `node_modules/` is git-ignored at any depth and
  `shared/test/plugin-folders.test.mjs` fails if build output, `node_modules` or a stray `manifest.json` (outside the
  released plugin folders) is committed, or if a plugin folder's Buzz-read files change.

## Plugin-specific traps

- **hub.** `manifest.json` carries `hub/updater.sh` verbatim as a host command: never touch either (the silent-update
  tests in `hub/test/silent-updates.test.mjs` read it). EL Hub's `LATEST_VERSIONS` block is written into
  `hub/plugin.js` by `npm run bump -- hub` (`scripts/sync-buzz-components.mjs` `plan`, `HUB` branch), which sync
  skips for a built plugin: converting hub needs that block generated into `hub/src` (for example a
  `src/latest-versions.ts` written by bump) and the matching change in `scripts/bump.mjs` / `plan`, the only root
  change a conversion may need; keep `LEGACY_VERSIONS` and `VERSION_KEY_PREFIX` exported. Run every `hub/test/*.test.mjs` (`npm test -- hub`).
- **unfurl.** `unfurl/README.md` is read by Buzz: leave it as is. Its built-in site icons and image cache constants
  (data URLs, `ICON_BYTES`, `MAX_ICON_PIXELS`, Cache API names) must stay byte-equal; keep them as string literals.
- **linear** (and every plugin with `BUZZ_COMPONENT_CSS`): import the shared stylesheet as above; the concatenation
  order (`LINEAR_CSS + BUZZ_COMPONENT_CSS + LINEAR_NATIVE_CSS ...`) stays the same.
- **Any plugin whose tests read `plugin.js` as text** (regexes over its source): CSS and template literals survive,
  but code formatting does not; such a test may need its pattern loosened, with the reason in the commit.

## Tests in TypeScript

Every plugin's tests are in `<folder>/test/`, with their helpers and fixtures, and import the built `../plugin.js`:
they test what ships. They are `*.test.mjs` until the plugin's tests are converted; `alerts` is converted and is the
reference (`alerts/test/`). One person (or agent) converts one plugin's tests, touching only `<folder>/test/` and
`<folder>/README.md` (and the version bump that README needs). The root is set up once, already:

- `tsconfig.test.json`: `tsconfig.base.json`'s strict settings plus what Node runs tests with: Node's types
  (`@types/node`), `.ts` extensions in imports, `erasableSyntaxOnly` (no `enum`, `namespace`, parameter properties or
  other syntax Node cannot strip) and `verbatimModuleSyntax` (a type-only import must say `import type`).
- `npm test` (`scripts/test.mjs`) runs every `test/*.test.mjs` and `test/*.test.ts` in one `node --test` run, stopped
  after 5 minutes; `npm test -- <folder>` runs one plugin's. Node 24 (CI and `engines`) strips types unflagged.
- `npm run typecheck` runs `tsc -p <folder>/test` for a plugin with `test/tsconfig.json` (it then prints
  `<folder>: types check, tests included.`) and refuses in `test/` what it refuses in `src/` (`testProblems`,
  `scripts/typecheck.mjs`). Tests still in `.mjs` are not typechecked.
- Root dev dependencies with types: `@types/node`, `@types/jsdom`, `@types/react-dom`, and `@types/react` through
  `@buzz/author`. A test that needs another package's types asks before adding one.

### What converted tests look like

```
<folder>/test/
  tsconfig.json      exactly { "extends": "../../tsconfig.test.json", "include": [".", "../src"] }
  plugin.ts          the built ../plugin.js, typed from ../src/index.ts(x) (below)
  *.test.ts          the tests
  <helper>.ts        each helper .mjs, same name (hub's test-helpers, coding's test-dom, deck's conversion-fixtures)
  fixtures/ ...      unchanged (JSON, HTML snapshots)
```

### The typed plugin.js: `test/plugin.ts`

`plugin.js` has no types. `test/plugin.ts` imports it by path, which TypeScript does not follow, and types it from the
source it is built from, so the tests still run the built file and the types cannot drift from it:

```ts
// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.ts) and the
// version block the build puts first.
import type * as Source from "../src/index.ts";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const { apply, inject, parse, queue, VERSION } = plugin;
```

- `export const { ... }` lists every name `src/index.ts(x)` exports, plus `VERSION`. Use `src/index.tsx` where that is
  the entry. A name the build adds besides `VERSION` (hub: its generated version lists) goes into the
  `Readonly<{ ... }>` with its type.
- In the tests, `from "../plugin.js"` becomes `from "./plugin.ts"` (`import * as plugin from "./plugin.ts"` for a
  namespace import). A test that loads `plugin.js` afresh (a query string, or a `data:` URL of edited text) keeps
  doing so and annotates the result: `const { apply }: Plugin = await import(...)` with
  `import type { Plugin } from "./plugin.ts"`. A test that reads `plugin.js` as text keeps reading it.
- Another plugin's `plugin.js`, a root script (`../../scripts/*.mjs`) or `hub/report.mjs`: import it by path and
  declare, at the import, only the shape the test reads, as `alerts` does with EL Hub's catalog:

  ```ts
  // EL Hub's built plugin.js: this test declares only the catalog fields it checks (a contract between the two plugins).
  const { CATALOG }: { CATALOG: readonly Readonly<{ id: string; required: boolean }>[] } = await import(
    new URL("../../hub/plugin.js", import.meta.url).href
  );
  ```

  Never import another plugin's `src/`.

### Rules

The source's rules (Rules, above) hold for tests: no `any`, no `@ts-` comments, no non-null assertions, no
`declare global`, `declare module` or `.d.ts` in `test/`, no widened built-in typings (`../src/standard/lib.d.ts`
applies: `JSON.parse` returns `unknown`), and no `.tsx` (Node cannot strip JSX; use `React.createElement`).

- **No assertion changes.** A conversion moves, renames and adds types. Where a test must change to typecheck, it
  changes only by these typing-only rewrites, each listed in the commit message:
  - annotations on variables, parameters and empty arrays (`const reads: (readonly Filter[])[] = []`,
    `new Map<string, unknown>()`);
  - `present(value)` where the test uses a value it expects present (`querySelector`, `find`, a callback's
    capture): a helper that fails the test when the value is missing and narrows it otherwise. Copy it from
    `alerts/test/plugin.test.ts` into the test file, or into a helper file when several tests use it;
  - `Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })`
    for jsdom's globals, which TypeScript will not let a test assign one by one;
  - the fake host: `apply(host({ ... }))` with
    `const host = (services: object): Context => services as Context;` and the comment above it in `alerts`;
  - import specifiers (`./plugin.ts`, `.ts` helpers, path imports with a declared shape).
- **Fakes are typed by what the test reads.** Declare small local types for what a fake receives and captures (a
  registered page or card, a relay filter, a listener's batch: `alerts` has `Rendered`, `Card`, `Filter`, `Batch`),
  not Buzz's whole SDK types; they meet the plugin's types only at `host()`.
- **Casts only at a real untyped boundary, with a one-line reason above them:** the fake host (`host()`), and a
  fixture parsed from JSON (`JSON.parse(text) as Person`: `// a fixture recorded from the API: a Person`). None
  elsewhere.
- **Helpers** are `.ts` files in `test/` without `.test.` in their name, imported with their `.ts` extension; the
  runner never runs them as tests.

### Steps

1. Branch from `origin/main`; `npm ci`. Note `npm test -- <folder>`'s test count.
2. `git mv` each `<folder>/test/*.test.mjs` to `.test.ts`, and each helper `.mjs` to `.ts`, before editing, so
   history follows the files.
3. Write `<folder>/test/tsconfig.json` (exactly as above) and `<folder>/test/plugin.ts`.
4. Point the imports at `./plugin.ts` and the `.ts` helpers, then `npm run typecheck` until it prints
   `<folder>: types check, tests included.`, fixing only by the typing-only rewrites above.
5. `<folder>/README.md`, Development: the test line becomes
   ``- `npm test -- <folder>` runs the tests in `test/`, which exercise the built `plugin.js`.`` and the typecheck line
   ``- `npm run typecheck` checks the types, of the tests in `test/` too.`` (as in `alerts/README.md`). Buzz installs
   README.md, so this is a release: `npm run sync`, then `npm run bump -- <folder> patch` (once per push;
   VERSIONING.md).
6. Check, all of them green, and paste the last lines in your report:

   ```sh
   npm run build && git status --short   # after committing: a rebuild leaves no diff
   npm run typecheck                     # "<folder>: types check, tests included."
   npm run standards
   npm run sync:check
   npm test -- <folder>                  # the same number of tests as in step 1
   npm test                              # every test
   npm run host:check                    # 12 of 12 unchanged
   node -e 'import("./scripts/publish-enrich.mjs").then(({ hasForbiddenTerm }) => { const fs = require("fs"); const bad = require("child_process").execSync("git ls-files <folder>", { encoding: "utf8" }).split("\n").filter((f) => f && hasForbiddenTerm(fs.readFileSync(f, "utf8"))); console.log(bad.length ? bad : "no forbidden terms"); })'
   ```

7. Commit `<folder>/test/`, `<folder>/README.md`, `<folder>/plugin.js` and `shared/versions.json`, with the
   typing-only rewrites listed in the message.

### Isolation

While converting a plugin's tests, check it against AGENTS.md, One repository, independent plugins, and fix what
fails in the same plugin (a fix changes `plugin.js`: one bump per push, VERSIONING.md):

- **No runtime sharing with another plugin.** No window slot, global, event, storage key or component that one
  plugin hands another. The only exceptions are EL Hub's: its team defaults (`enrichlayer.team-defaults.v1`) and the
  version reports every plugin writes. Shared code is copied in (the standard), never read from another plugin.
- **Scoped CSS.** Every rule matches only the plugin's own elements; its copy of the shared component styles is
  scoped with `"buzzComponentsRoot"` (adopting-the-standard.md, Scoping the stylesheet to the plugin's root), after
  checking the dialogs, menus and popovers it renders outside its root.
- **No reads of another plugin's attributes or markers.** No selector or query on another plugin's `data-*`
  attributes, classes or markers (el-buzz-theme's included: nothing may depend on it).
- **Links into another plugin's page degrade.** Where a link opens another plugin's page, a missing or disabled
  plugin leaves a plain sentence or the web address (a linear.app link, for example), never Buzz's raw reason code.
- **A test for each.** The plugin's tests run with no other plugin present; a test proves the degraded case where
  the plugin used to depend on another.

### Plugin notes

- **enrich**: `npm run publish:enrich` copies `test/` to the public repository and, once `enrich/test/tsconfig.json`
  exists, writes a stand-alone `test/tsconfig.json` there, adds the test types and `tsc -p test` to its typecheck; the
  public `npm test` runs `test/*.test.mjs` and `test/*.test.ts` on Node 24 (`engines`) and fails with no test file.
  The public repository's own workflows are edited there by hand: check they run Node 24 before publishing.
- **hub**: `test/test-helpers.mjs` becomes `test/test-helpers.ts`; `report.mjs` is EL Hub's command-line report, not a
  test helper: it stays `.mjs` beside `manifest.json`, and its tests import it by path with a declared shape.
  `updater.sh` is read by the silent-update tests and is never edited.
- **standups, linear**: `test/daily.test.mjs` at the root checks both plugins and stays `.mjs`.

## Enrich Layer: follow-up

`enrich/` is converted and fully typed. `src/api-types.ts` is generated from the published v3 spec
(`npm run gen:api-types -- <openapi.json>`, the file at https://enrichlayer.com/docs/api/v3/openapi.json); never
edit it by hand. One optional follow-up remains.

`src/apply.ts` is the old `apply(ctx)` closure, moved intact (about 1,880 lines). Splitting it into page, panels,
message links and agent tools means turning its shared closure state into one runtime object created in `apply` and
passed to each module: the stores (`history`, `companyHistory`, `storage`), the listener sets and version counters
with their `notify*`/`subscribe*` pairs (pending lookups, key, settings, team, company searches, own emails), the
team state and relay session, the `backoff`, the pending/wanted company maps, `privateMode`, the host ui (`hostUi`,
`panelUi`, `HostMenu`), and `React`/`h` with the hooks. Components then take that object (or a React context)
instead of closing over it.

## New plugins

`npm run new-plugin -- <folder> <id> "<Name>"` copies `template/` (a page drawn with Buzz's tokens and its ui
controls, `updates.defaultEnabled: false`, no host access, a test in TypeScript in `test/`) and builds it. `template/` has
`manifest.template.json`, never `manifest.json`, so Buzz never offers it; `scripts/test/new-plugin.test.mjs` builds,
typechecks and tests a plugin made from it on every CI run, and checks it against Block's standards with no
baseline (`npm run standards`; AGENTS.md). A new plugin ships only when someone adds it on purpose:

1. `PLUGINS` in `scripts/sync-buzz-components.mjs`, then `npm run sync` (it starts at 1.0.0; `VERSIONING.md`).
2. EL Hub's catalog row in `hub/plugin.js` (an EL Hub release, `npm run bump -- hub minor`).
3. An entry in `team/managed-plugins.json` (repository, path, install/update) for the managed policy.
4. Host access, if any: declared in `manifest.json` and acknowledged in `team/host-changes.json` (README, Silent
   updates); it is a MAJOR bump for a released plugin.
5. Follow `AGENTS.md`, Design: look native to Buzz (Buzz's core CSS variables with light fallbacks, its ui controls
   when the host has them, dark mode via `html[data-color-mode="dark"]`), and its Pitfalls.
