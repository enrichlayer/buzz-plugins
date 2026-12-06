# {{name}}

## What it does

One or two plain sentences: what {{name}} adds to Buzz and for whom.

## How to use it

Where to find it in Buzz (a page, a card, a button) and what to do there, step by step.

## Settings

Each setting, what it changes and its default; "None." when there are none.

## Access it asks for

What `manifest.json` asks for (network origins, host access) and why, one line each; "The manifest asks for no
network, files or other host access." when it asks for none. Then each Buzz service in `inject` (`src/index.tsx`)
and what the plugin uses it for.

## What it stores and shares

What it keeps on this device (each localStorage key, all starting with `{{id}}`), what it sends and to whom (Buzz
messages, other services), and how long it keeps it.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- <folder>` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- <folder> <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional modules listed in
`src/standard.json` (none when it has no such file).
