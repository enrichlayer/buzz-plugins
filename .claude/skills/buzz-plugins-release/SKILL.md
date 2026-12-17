---
name: buzz-plugins-release
description: Release workflow for Enrich Layer Buzz plugins (enrichlayer/buzz-plugins) and EL Hub roles — Bleeding edge (development branch) vs Stable (main branch). Use whenever editing, bumping, shipping, testing, or promoting any plugin in buzz-plugins.
---

# Buzz Plugins Release Workflow (`Bleeding edge` → `Stable`)

EL Hub supports two release roles in `enrichlayer/buzz-plugins`:

| Role | Git branch | Signed policy release | Who gets it |
| --- | --- | --- | --- |
| **Stable** | `main` | `managed-policy` | **Everyone by default** (`Stable` is always the default in EL Hub) |
| **Bleeding edge** | `development` | `managed-policy-bleeding` | Opt-in testers (**Release role → Bleeding edge** on the EL Hub page) |

## Standing rule for agents

- **Always ship to `Bleeding edge` (`development`) by default.**
- **Never push, merge, or promote changes to `Stable` (`main`) unless the operator explicitly says to add/promote to `Stable`.**
- **`Stable` is always the default role for everyone** in EL Hub — never change the default away from `Stable`.

---

## 1. Shipping a change to Bleeding edge (`development`)

1. Start from an up-to-date `development` branch (fast-forwarded with `origin/main` if `main` moved ahead):
   ```sh
   git fetch origin
   git checkout development
   git pull --ff-only origin development
   ```
2. Edit the plugin's TypeScript source under `<folder>/src/` (never hand-edit a built `<folder>/plugin.js`).
3. Bump **only** the changed plugin once relative to `origin/main` (`Stable`), then sync generated blocks and hashes:
   ```sh
   npm run bump -- <folder> patch|minor|major
   npm run sync
   ```
   - `patch`: bug fix with no visible UI/behavior change.
   - `minor`: new feature or visible change.
   - `major`: any change to `manifest.json`'s `host` block (also add `{"plugin": "<id>", "version": "<x.y.z>"}` to `team/host-changes.json`; Buzz will hold that update for a one-time approval click).
   - If the plugin was already bumped on `development` since `origin/main`, running `npm run bump` again is idempotent (it stays one version step ahead of `origin/main`, while `managed-policy-bleeding` still pins the newest commit SHA on `development`).
4. Run all verification gates locally before committing:
   ```sh
   npm run typecheck
   npm run build:check
   npm run sync:check
   npm run standards
   npm test
   ```
5. Commit and push to `development`:
   ```sh
   git push origin development
   ```
6. Verify CI (`managed-policy` workflow on `development`) finishes green and updates the `managed-policy-bleeding` release:
   ```sh
   gh run list --repo enrichlayer/buzz-plugins --branch development --limit 3
   ```
   Teammates who selected **Bleeding edge** under **Release role** on the EL Hub page receive the update silently within 5 minutes (or immediately via **Check for updates**).

---

## 2. Promoting to Stable (`main`) — ONLY when explicitly asked

Run these steps **only** when the operator explicitly instructs you to add/promote to `Stable`:

1. Ensure `development`'s latest `managed-policy` CI run is green.
2. On a Mac or Ubuntu machine that has run the Bleeding edge build (Buzz open, signed in, after the plugins' normal
   use), check Buzz's outbox. It reads a copy of Buzz's storage and never writes to it. It is untested on Linux (it
   looks under `$XDG_DATA_HOME/xyz.block.buzz.desktop`, then the cache folder); Windows is not supported:
   ```sh
   npm run outbox:check
   ```
   Exit 1 means one of our plugins has a failed or unknown send outstanding: Buzz refused something we send, or a
   plugin leaves its failures behind (AGENTS.md, Sending events through Buzz). **Do not promote while it exits 1**;
   find the send and fix it on `development` first. Exit 2 means the outbox could not be read: say so, do not count it
   as a pass.
3. Merge or fast-forward `main` to the approved `development` commit and run checks:
   ```sh
   git fetch origin
   git checkout main
   git pull --ff-only origin main
   git merge --ff-only origin/development   # or git merge origin/development if main diverged
   npm run sync:check
   npm run standards
   npm test
   git push origin main
   ```
4. Wait for `managed-policy` on `main` to finish green (publishes to `managed-policy`, reaching everyone on `Stable` within 5 minutes):
   ```sh
   gh run list --repo enrichlayer/buzz-plugins --branch main --limit 3
   ```
5. Tag released plugin versions on `main`:
   ```sh
   npm run release:tag
   ```
6. If `enrich/` changed in this `Stable` release, publish it to the public `enrichlayer/EnrichLayer-Buzz-Plugin` repository (`npm run publish:enrich -- <path-to-public-clone>`).
