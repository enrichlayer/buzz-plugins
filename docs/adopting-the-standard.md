# Adopting the standard

This repository is a monorepo of independent Buzz plugins. Each plugin folder must stand on its own: everything it
builds from is inside it. The source every plugin shares (JSON narrowing, error text, safe localStorage, strict
library typings, the Buzz host types the vendored SDK lacks, and a few optional modules) is kept once in
`shared/standard/` and **copied** into each plugin as `<plugin>/src/standard/` by `npm run sync`. A plugin never
imports from outside its folder.

This page is the whole recipe for one plugin. `alerts` was adopted first and is the example to compare with
(`alerts/src/standard.json`, `alerts/src/standard/`, `alerts/README.md`, and the commit that adopted it). Read
`shared/standard/README.md` before you start: it lists every helper, which plugins' helpers each one replaces, and
where two plugins' helpers behaved differently.

## The rule

**What the plugin does must not change.** Its built `plugin.js` may change only in ways that do the same thing
(a helper's name, a module heading, a type that is erased). Its tests pass unchanged, and the names it exports
(`apply`, `inject` and any others in `src/index.ts(x)`) stay the same. When a standard helper does not do exactly what
the plugin's own did, keep the plugin's own (or use the standard's other form: see Differences kept in
`shared/standard/README.md`); never change behaviour to fit the standard.

Change only your plugin's folder, plus, where this page says so, `shared/standard/` and the root lists it names.
Never change `manifest.json`'s `host` block or `hub/updater.sh`.

## Steps

### 1. Opt in

```sh
git fetch origin && git merge origin/main && npm ci
mkdir <plugin>/src/standard
```

If the plugin needs optional modules, list them in `<plugin>/src/standard.json`:

```json
{ "optional": ["buzz-components"] }
```

| Module | Carry it when the plugin |
| --- | --- |
| `buzz-components` | imports `../../shared/buzz-components.css?raw` today |
| `markdown-parser` | has its own `markdown-parser.js` and `markdown-parser.d.ts` (linear, standups) |
| `linear-link-urls` | only needs to recognise a linear.app issue link (unfurl); needs nothing |
| `linear-links` | has Linear's issue link rules in `links.ts` (linear, standups); needs `markdown-parser` and `linear-link-urls` |
| `link-marks` | draws the mark of Linear, Intercom or GitLab before a link (linear, standups, unfurl); needs nothing |
| `short-links` | shows Linear, Intercom or GitLab links as short names (standups, unfurl); needs `link-marks` and `linear-link-urls` |
| `shared-slots` | has `shared-slots.ts`, the window slots Linear and Standups share (linear, standups) |

Then run `npm run sync`. It writes `<plugin>/src/standard/` (each file headed "Copied from shared/standard/...";
the stylesheet has no header, so it is embedded byte for byte) and removes any file there that the standard does not
list for this plugin. Never edit a copy.

### 2. Take the stylesheet from the folder

Replace `"../../shared/buzz-components.css?raw"` with `"./standard/buzz-components.css?raw"` (the path from the
importing file). Run `npm run build` and check that the plugin's `plugin.js` is unchanged:

```sh
npm run build && git diff --quiet <plugin>/plugin.js && echo unchanged
```

A plugin whose source is all directly in `src/` (no subfolder, no `.js` file) builds byte for byte the same here.
Otherwise only its module headings change: once adopted, the build writes every module heading as its path from the
plugin folder (`// src/visual-review/view.ts`, `// src/markdown-parser.js`, not `// review/src/visual-review/view.ts`),
so that the folder exported by itself builds the same file.

#### Scoping the stylesheet to the plugin's root

The shared stylesheet's rules are global (`[data-el-action]`, `[data-el-page-*]`, `[data-el-badge]` …), so every
plugin's copy also styles every other plugin's elements (AGENTS.md: styles are scoped to the plugin's own elements). A
plugin that carries `buzz-components` scopes its copy by naming its root selector in `src/standard.json`:

```json
{ "optional": ["buzz-components"], "buzzComponentsRoot": "[data-el-plugin=\"notes\"]" }
```

`npm run sync` then writes `src/standard/buzz-components.css` scoped to that root (`scripts/scope-css.mjs`): each rule
matches only the root and what is inside it (`:root:root:root :is(<selector>):where(<root>, <root> *)`, the same
specificity as before), a `:root` rule's custom properties are set on the root, `@media` and other group rules are
scoped inside, `@keyframes` get a name of the plugin's own (and its animations use it), and `@font-face` is kept as it
is. The build accepts that copy in place of the pinned export, and `npm run sync:check` refuses one that is stale.

Before turning it on, give every element the plugin draws with these styles the root attribute, including dialogs,
menus and popovers it renders outside its root (portals into `document.body`): each portal's own top element carries
the root selector too, or it loses the shared styles. Then compare the plugin's pages, panels and dialogs in light
and dark before and after. It changes `plugin.js` (a PATCH release). No plugin has it on yet.

### 3. Replace the plugin's own helpers

Import from `./standard/json`, `./standard/errors` and `./standard/storage` (relative to the importing file) and
delete the plugin's own copies. Match each by what it does, not by its name:

| The plugin's own | The standard's |
| --- | --- |
| `typeof v === "object" && v !== null`, `Boolean(v) && typeof v === "object"` (`isObject`, `isRecord`, `isFields`) | `isObject` (arrays pass) |
| the same and `!Array.isArray(v)` (`isPlainRecord`, visual-review's `isObject`) | `isPlainObject` |
| an object or a function (`hasFields`) | `hasFields` |
| `isObject(v) ? v[key] : undefined` | `fieldOf`; `plainFieldOf` when arrays must read as nothing |
| `Array.isArray(v) ? v : []` | `list` |
| `list.includes(v)` as a guard | `isOneOf`; `isOneOfStrictly` for `list.some((x) => x === v)` |
| `Number.isFinite` / `Number.isInteger` as guards | `isFiniteNumber` / `isInteger` |
| `JSON.parse(String(v))` | `parseJson` |
| `error?.message` of any type / `error?.<key>` | `messageOf` / `thrownField` |
| the message only when it is a string, else `""` | `messageText` |
| `error instanceof Error ? error.message : String(error)` | `errorText` |
| `try { localStorage.getItem(k) } catch { null }`, and the same for set and remove | `readStored`, `writeStored`, `removeStored`, `readStoredJson` (each takes the storage to use; `KeyValueStorage` is its type) |

A helper only your plugin has stays in your plugin. If a helper several plugins share is missing from the standard,
add it to `shared/standard/` in your change (see Changing the standard).

### 4. Replace the plugin's Buzz host types

Import Buzz types the vendored `@buzz/author` lacks from `./standard/host` (types only: `import type`) and delete
the plugin's own declarations of them (`host.ts`, `host-ui.ts`, `host-types.ts`, parts of `types.ts`). Every type
there names the file and line where Buzz declares it. Keep in your plugin, with their reason:

- a narrowed view of a Buzz type that only your plugin reads (the fields it uses), built from the standard's types;
- a field Buzz does not declare (for example `tags` on a message);
- a stricter reading than Buzz's: the standard describes Buzz at v1.0.12-preview.5, so a member your plugin checks
  for because older hosts lack it is read as optional in your code (`Partial<...>`, or the check you already have);
- a type that describes another plugin (Deck's panel props), not Buzz.

A type cast (`as`) at an untyped boundary stays where it is, with its comment. If a Buzz feature or field your
plugin uses is missing from `shared/standard/host.ts`, add it there, in its section, with Buzz's file and line.

### 5. Remove widened typings

The standard's `src/standard/lib.d.ts` is the only library typing an adopted plugin has. It makes types stricter:
`JSON.parse` returns `unknown`, `Array.isArray` narrows to `unknown[]`, and `Object.entries` / `Object.values` of an
object without an index signature give `unknown`. Your own `src/env.d.ts` may only declare wildcard modules, such as:

```ts
declare module "*?raw" {
  const text: string;
  export default text;
}
```

Delete everything else from it (the standard has the strict `JSON`, `ArrayConstructor` and `ObjectConstructor`
declarations), and delete every widening: `includes(unknown)`, `has(unknown)`, `get(unknown)`, `test(unknown)`,
`Date.parse(null)`, `hasOwn(o, unknown)`, `filter(Boolean)` returning non-null items, `Number.isFinite` as a guard,
`declare global` and `declare module "<package>"` augmentations (window globals, the SDK's `Context`). Then fix each
type error `npm run typecheck` reports by narrowing the value in the code, with the same result for every value:

| Was | Narrow it so |
| --- | --- |
| `set.has(v)`, `map.get(v)`, `list.includes(v)` with `v: unknown` on string keys | `typeof v === "string" && set.has(v)`, `isOneOf(list, v)` (a non-string was never there) |
| `re.test(v)` with `v: unknown` | `re.test(String(v))` when `v` is a string, number, boolean, null or undefined; a Symbol made `test` throw, so keep that case if it can occur |
| `Date.parse(v)` with `v: string \| null \| undefined` | `Date.parse(String(v))` (null and undefined parse as NaN either way) |
| `JSON.parse(v)` with `v: string \| null` | `parseJson(v)` |
| `items.filter(Boolean)` used as non-null | `items.filter((x): x is NonNullable<typeof x> => Boolean(x))` |
| `Number.isFinite(v)` used to narrow | `isFiniteNumber(v)` (its false branch must not read `v` as a number) |
| `window.__SOMETHING__` from a `Window` declaration | `fieldOf(globalThis, "__SOMETHING__")`, then narrow what you read |
| a service from a module augmentation | `ctx.reflect.get("<name>")` read as `unknown`, then a guard such as `isNotices` |

`npm run typecheck` refuses an adopted plugin whose own files widen a typing (`scripts/typecheck.mjs`,
`typingProblems`), as it refuses `any`, `@ts-` comments and non-null assertions. `null` stays in a type only where
the data itself can be null.

### 6. Write README.md

Copy `template/README.template.md` to `<plugin>/README.md` (unfurl rewrites its existing one) and fill in each
section in plain, short sentences a person would write: no marketing words, no emoji. The sections, in this order:

1. `# <the manifest's name>`
2. `## What it does`
3. `## How to use it`
4. `## Settings` ("None." when there are none)
5. `## Access it asks for`: what `manifest.json` asks for (network origins, host access) and why; then each
   service in `inject` and what it is used for
6. `## What it stores and shares`: each localStorage key, what it sends and to whom, how long it keeps it
7. `## Development`: `src/` is the source and `plugin.js` is built; the build, typecheck and test commands
8. `## Standard files`: `src/standard/` is a copy of `shared/standard/` written by `npm run sync`, and the optional
   modules it lists in `src/standard.json`

Buzz installs README.md with the plugin (UTF-8, at most 256 KB), so it is part of what the plugin ships:
`shared/test/plugin-readme.test.mjs` checks it, and once the plugin has adopted the standard its README.md counts in its
hash in `shared/versions.json`. Adding one, and any later edit to it, is an ordinary update that needs a version bump.

### 7. Bump

```sh
npm run sync
npm run bump -- <plugin> patch
```

Once per push to `main`, and only your plugin (VERSIONING.md).

### 8. Check

All of these must pass; paste their last lines in your report:

```sh
npm run build && git status --short        # after committing: a rebuild leaves no diff
npm run typecheck
npm run standards                          # baselines only shrink: npm run standards -- --update after a fix
npm run sync:check                         # copies current, versions bumped, and the plugin stands alone
npm test                                   # every test (stops after 5 minutes)
npm run host:check                         # every plugin's host access unchanged
```

`npm run sync:check` runs the stand-alone check for every adopted plugin (`scripts/export-plugin.mjs`): no import in
its `src/` leaves its folder, except `import type` from `@buzz/author` and React, and its folder exported by itself
(`npm run export -- <plugin> <dir>`: its files, `tsconfig.json`, `vite.config.ts`, `plugin-build-config.mjs`, the SDK
types and `package.json`) typechecks and builds the same `plugin.js`. The plugin's tests are not part of that check;
a test may still read another plugin's `plugin.js` to check a contract between them.

## Changing the standard

Edit `shared/standard/`, then run `npm run sync`, which rewrites every adopted plugin's copy. Keep each change
additive: never change what an existing helper does or remove an export another adopted plugin may import (search
`*/src/standard.json` and `*/src/**/*.ts` first). A type or a new helper changes no other plugin's `plugin.js` (types
are erased and unused code is dropped), so no other plugin needs a bump; check with `npm run sync:check`, which fails
when a plugin's shipped files changed without one. A new optional module also needs its entry in `OPTIONAL` in
`scripts/standard.mjs`, and a row in `shared/standard/README.md`.

## Notes for particular plugins

- **linear, standups**: carry `markdown-parser`, `linear-link-urls`, `linear-links` and `shared-slots` and delete their own
  `markdown-parser.js`, `markdown-parser.d.ts`, `shared-slots.ts` and the shared part of `links.ts` (Linear keeps
  `linearIssueRoute` and its `ISSUE_URL` in its own files). `shared-slots.ts` holds the one description of both
  slots: `IssuePreviewProps` and `ClaimedMessage`, the fields Standups' claim reads. `test/daily.test.mjs` keeps checking
  that both plugins read links alike.
- **hub**: its `Window` declaration of Tauri's globals and its `declare module "@deepseek-ai/cordis"` augmentation
  are widenings: read them as unknown and narrow. Its `LATEST_VERSIONS` block is built into the export too.
- **enrich**: `npm run publish:enrich` publishes `src/`, so the public repository gets `src/standard/` as well and
  its build (`vite.config.ts`, from the repository's root) writes the same headings. Enrich draws its own styles and
  carries no `buzz-components`.
- **deck, review, coding**: their `env.d.ts` widen `includes`, `has`, `get`, `test`, `Date.parse`, `hasOwn`,
  `filter(Boolean)` and `Number.isFinite`; step 5 replaces each with a narrowing in the code.
