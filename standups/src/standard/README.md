<!-- Copied from shared/standard/README.md by `npm run sync`: edit it there, then run `npm run sync`. -->
# The standard

The source every plugin in this repository shares. It is kept once, in `shared/standard/`, and copied into each
plugin that adopts it, as `<plugin>/src/standard/`, so every plugin folder builds on its own. Edit a file here, never
a copy; `npm run sync` writes the copies and `npm run sync:check` refuses any copy that differs. How a plugin adopts
it: docs/adopting-the-standard.md, at the root of the repository.

Every adopted plugin carries the core files. A plugin lists the optional modules it carries in its
`src/standard.json`, as `{ "optional": ["markdown-parser", "linear-link-urls", "linear-links"] }`. Code a plugin does not import never
reaches its `plugin.js`: the build keeps only what is used, and the types are erased.

## Core files

| File | What it holds |
| --- | --- |
| `json.ts` | Narrowing for values that arrive untyped (parsed JSON, saved settings, relay events, host values): `isObject`, `isPlainObject`, `hasFields`, `isInteger`, `isFiniteNumber`, `list`, `isOneOf`, `isOneOfStrictly`, `fieldOf`, `plainFieldOf`, `parseJson`. |
| `errors.ts` | Reading what was thrown: `thrownField`, `messageOf`, `messageText`, `errorText`. |
| `storage.ts` | localStorage read and written without throwing: `readStored`, `writeStored`, `removeStored`, `readStoredJson`, and the `KeyValueStorage` type a test can pass. |
| `lib.d.ts` | Library typings made stricter: `JSON.parse` returns `unknown`, `Array.isArray` narrows to `unknown[]`, `Object.entries` and `Object.values` of an object without an index signature give `unknown`. Nothing that widens a typing. |
| `host.ts` | What Buzz gives plugins that the vendored `@buzz/author` does not type yet, once for every plugin, each with the file and line where Buzz declares it. |
| `README.md` | This file. |

## Optional modules

| Module | Files | Carried by |
| --- | --- | --- |
| `buzz-components` | `buzz-components.css`, the pinned el-lander export (`shared/buzz-components.css`), copied byte for byte with no header, or scoped to the plugin's root when `src/standard.json` names one (`"buzzComponentsRoot"`, below) | plugins whose pages use the shared component styles: alerts, annotations, coding, deck, hub, linear, provision, review, standups (not enrich or unfurl, which draw their own) |
| `choice-list` | `choice-list.ts`: one choice from a list, drawn with Buzz's `Select`, or a native select on an older Buzz | coding, deck, hub, linear, standups |
| `markdown-parser` | `markdown-parser.js` (a bundle of mdast-util-from-markdown, its license at its top) and `markdown-parser.d.ts` | linear, standups |
| `linear-link-urls` | `linear-link-urls.ts`: the issue a single linear.app link names (needs nothing) | linear, standups, unfurl |
| `link-marks` | `link-marks.ts`: the marks of Linear, Intercom, GitLab and GitHub, drawn before a short link (needs nothing) | linear, standups, unfurl |
| `short-links` | `short-links.ts`: the short name a Linear, Intercom, GitLab or GitHub link reads as, and its site (needs `link-marks` and `linear-link-urls`) | standups, unfurl |
| `linear-links` | `linear-links.ts`: the issues a whole message mentions (needs `markdown-parser` and `linear-link-urls`) | linear, standups |
| `shared-slots` | `shared-slots.ts`: the window slots Linear and Standups share | linear, standups |

## Differences kept

Where two plugins' helpers behaved differently, both forms are here under their own names, so no plugin changes what
it does:

- `isObject` accepts arrays (as `typeof` does), `isPlainObject` does not. Enrich's `isRecord` and most plugins'
  `isObject` are `isObject`; Enrich's `isPlainRecord` and Reviews' visual-review `isObject` are `isPlainObject`.
  `hasFields` also accepts functions.
- `fieldOf` reads a field of any object, arrays included; `plainFieldOf` reads nothing from an array (Reviews'
  visual-review `field`).
- `isOneOf` decides as `includes` does (NaN is one of `[NaN]`; hub, coding); `isOneOfStrictly` as `===` does (NaN
  never is; Reviews' visual-review `oneOf`).
- `messageOf` returns an error's `message` field of whatever type, from an object or a function (coding, provision);
  `messageText` returns it only when it is a string, and only from an object, else `""` (Enrich's `errorMessage`);
  `errorText` gives an Error's message and any other thrown value as `String(value)` (Reviews' `errorMessage`).
  `thrownField` is `messageOf` for any field (coding's `nameOf` and `deliveryOf`).
- `parseJson` converts its argument to a string, as `JSON.parse` does, so `null` parses as `null` (Enrich, deck). For
  a Symbol both throw, `JSON.parse` a TypeError and `parseJson` a SyntaxError.
- `JsonObject` is read-only; coding's own was writable.

## Host types

`host.ts` describes Buzz as it is at v1.0.12-preview.5: the union of what the plugins read or pass of each feature,
narrowed to those fields. A plugin that also runs on older Buzz versions reads each member it may lack as optional
(`Partial<...>`, or a check before use), as it always has. A field Buzz does not declare (for example `tags` on a
message, which some plugins read in case a message is event-shaped) and a plugin's own narrowed view of a Buzz type
stay in that plugin's types, with the reason.

## Scoped component styles

The shared component styles are global, so each plugin's copy styles every other plugin's elements too. A plugin that
carries `buzz-components` can scope its copy to its own root by naming the root selector in `src/standard.json`:

```json
{ "optional": ["buzz-components"], "buzzComponentsRoot": "[data-el-plugin=\"notes\"]" }
```

`npm run sync` then writes `buzz-components.css` with every rule limited to that root and what is inside it, the
`@keyframes` renamed for the plugin, and `@font-face` kept (`scripts/scope-css.mjs`). Elements the plugin renders
outside its root (dialogs, menus and popovers in `document.body`) need the root selector on their own top element.
How to turn it on: docs/adopting-the-standard.md, Scoping the stylesheet to the plugin's root.
