# Delivery

## What it does

Delivery shows how Tools changes get from review to deploy: what landed on main, where each change is, what the landing
queue is doing, and which deploys ran. It is for the engineers who land Tools changes, and it only reads.

## How to use it

Open **Delivery** in Buzz's sidebar. It has four views:

- **Commits**: what landed on main, by day, with the changes in each commit and its deploy.
- **Changes**: every change, filtered by state. Search by Linear issue, change id or commit to see where an issue is.
- **Queue**: whether landing is running, open batches, approved changes that are waiting, and changes that
  came back with the reason.
- **Deploys**: each deploy of main, its result and what it carried.

Open a change to see its journey, from written to deployed, and its full history. Links to an issue open Linear.

The page checks for news every ten seconds while it is visible and says when it last heard from Control Panel. When a
source can't be read, the page says so where its data would be; it never shows that as empty or healthy.

## Settings

None.

## Access it asks for

- `host.commands`: `delivery` runs `enrichlayer-delivery` with no arguments and one JSON request on its input (at most 8 KB),
  and at most 1 MB of output. The helper makes only `GET` requests to `/api/factory/delivery` on `cp.enrichlayer.com`, for one
  repository (`vertical-int/tools`).

The manifest asks for no network or file access. The plugin uses these Buzz services (`inject` in `src/index.tsx`):

- `react`: to draw the page.
- `pages`: to add the Delivery page.
- `host`: to run the helper.

It also uses Buzz's own controls (`ui`) when the host has them.

### The helper

Put `helpers/delivery/enrichlayer-delivery` from this repository on Buzz's executable search path. It needs Python 3,
curl and `cloudflared`, signed in to Control Panel with `cloudflared access login cp.enrichlayer.com`. The
sign-in stays with the helper: the plugin never receives it. Control Panel answers only members of its engineering
group.

## What it stores and shares

It stores nothing on this device beyond the version stamp every plugin keeps, and sends nothing to anyone but the
requests above.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- delivery` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm test -- helpers/delivery` tests the helper without a network.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`src/contract.ts` is the shape of Control Panel's answers and is the same file as the one its routes use (el-lander,
`apps/control-panel`). `npm run export -- <folder> <dir>` writes this folder as a repository of its own.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy.
