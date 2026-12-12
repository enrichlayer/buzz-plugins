# Versioning

Every plugin has its own version, a semantic version `MAJOR.MINOR.PATCH`, shown to people as `v1.0.0` (always
three numbers). All plugins were reset to `1.0.0` in December 2026; before that each had a single number that
went up on every sync (EL Hub reached v51).

## When a version goes up

- **PATCH** (`1.0.0` → `1.0.1`): a fix, with nothing new to see.
- **MINOR** (`1.0.0` → `1.1.0`): a new feature or any visible change.
- **MAJOR** (`1.0.0` → `2.0.0`): a change every teammate has to approve (any change to the `host` block in
  `manifest.json`), or one that breaks compatibility with other plugins or older EL Hubs.

A version changes only when that plugin's own shipped files (`manifest.json`, `plugin.js`, and `README.md` once the
plugin has adopted the standard: docs/adopting-the-standard.md) change relative to `origin/main` (Stable). Several
commits on `development` (Bleeding edge) before promoting to `main` (Stable) are one bump: Bleeding edge updates follow
each commit SHA on `development` automatically, and `main` advances one clean semantic version when promoted. One
plugin's change never bumps another plugin, EL Hub included.

## How to bump

```sh
npm run bump -- <folder> patch|minor|major   # e.g. npm run bump -- unfurl minor
npm run sync                                 # after any edit: refreshes generated blocks and file hashes
```

`bump` raises the version recorded at `origin/main` (the last release) by one level, so running it again, or with
another level, never bumps twice. It updates `shared/versions.json` and the plugin's `VERSION` stamp. `npm run sync`
never changes a version.

## What is checked

`npm run sync:check` (CI, and `shared/test/buzz-components.test.mjs`) fails when:

- a generated block or a hash in `shared/versions.json` is stale (run `npm run sync`);
- a plugin's shipped files differ from the hash recorded at `origin/main` and its version did not go up;
- a plugin's version changed while its files did not.

Pass `--base <ref>` to compare with something other than `origin/main`.

Host changes: `npm run host:check` fails when a plugin's `host` block differs from the published policy, unless
`team/host-changes.json` lists `{"plugin": "<id>", "version": "<x.y.z>"}` for a version newer than the one
teammates run and not newer than the current one. Such a release is a MAJOR bump.

## How EL Hub knows the latest versions

- Each plugin announces `{ v: <frozen integer>, semver: "1.0.0", at }` under `enrichlayer.plugin-version:<id>` when it starts.
- EL Hub's `LATEST_VERSIONS` table (every other plugin's version) is written only when EL Hub itself is bumped
  (`npm run bump -- hub ...`), so other plugins' releases never change EL Hub's files. Between EL Hub releases EL
  Hub also takes the highest semantic version it sees in teammates' status reports, for every plugin, in Team status.
- EL Hub's own rows show the version a plugin announces (the table's only when it announces none), never a
  teammate's; their "Up to date" / "Update available" come from the updater's verdict under the signed policy, not
  from versions (where the updater cannot run, an announcement lower than the table's is "Update available").
- Status reports carry `version` (the plugin's frozen integer) and `semver` per plugin.

## Transition from the old single numbers

EL Hubs up to v51 read only the integer `v`. So new plugins and new EL Hubs keep writing each plugin's last
integer version, frozen at the reset and never bumped: `legacy` in `shared/versions.json`, `LEGACY_VERSIONS` in
`hub/plugin.js` (alerts 1, annotations 3, coding 3, deck 3, el-buzz-theme 3, EL Hub 51, Linear 11, provision 3,
review 7, standups 6, unfurl 13, the live values on `main` at the reset):

- each is at least the latest an old EL Hub knows for that plugin, so old EL Hubs call new plugins up to date;
  without it they would show them as pinned to an old version;
- EL Hub's 51 is above v50, so an EL Hub v50 that reads a new teammate's report learns a newer EL Hub exists
  (an EL Hub v51 does not; its silent updater still moves it).

New EL Hubs compare semantic versions. A plugin that still announces only an integer runs pre-reset code and is
older than every `1.x`. In teammates' reports an integer alone gives no version verdict (the report's own update
state stands), and an integer never makes EL Hub think a newer EL Hub exists.

**When to delete the transition:** once Team status shows no teammate on an EL Hub from before `1.0.0`. Then drop
`v` from the announcement and `version` from reports (`legacy` in `shared/versions.json`, `LEGACY_VERSIONS` in
`hub/plugin.js`) in a MINOR release of every plugin.

## Release tags

`npm run release:tag` tags every plugin version not tagged yet as `<folder>/v<version>` (for example
`unfurl/v1.0.0`) on `HEAD` and pushes the tags. Tags record what shipped; installs still use `main`. The old
global `r<N>` counter is retired.
