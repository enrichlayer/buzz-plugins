# buzz-plugins: instructions for agents

## Versions

Follow [VERSIONING.md](VERSIONING.md): bump a plugin with `npm run bump -- <folder> patch|minor|major` only when its own files change, once per push to `main`; never bump other plugins or EL Hub for it.

## Release Enrich Layer to its public repository

`enrich/` is Enrich Layer's source; the team installs it from here like any plugin. Publish each released version to the public
[enrichlayer/EnrichLayer-Buzz-Plugin](https://github.com/enrichlayer/EnrichLayer-Buzz-Plugin) right after the team
release, without asking the owner (standing instruction): on a clean `main` matching `origin/main`, run `npm run publish:enrich -- <path to its clone>` (`--dry-run`
first to see what would change). It checks the files (no forbidden terms from its hashed list, no full owner email, Buzz's manifest
limits), copies `manifest.json`, `plugin.js`, `LICENSE`, the tests and fixtures, and `src/` with its build setup (tsconfig, Vite config, `@buzz/author` types), sets the package version, checks that `npm run build` there rebuilds `plugin.js` byte for byte, runs that
repository's `npm test` and Block's checker, commits `Enrich Layer <version>` and prints the push command. Its README,
listing, assets, fonts and workflows are edited there by hand.

## Pitfalls we have hit (read before releasing)

Each: cause → rule → guard.

- **Manifest too long.** A `description` over Buzz's 280-byte limit made Enrich Layer uninstallable ("no plugin at enrich") → keep manifests within Buzz's limits → `shared/manifest-limits.test.mjs`.
- **Wrong dark-mode marker.** Buzz's dark mode is `html[data-color-mode="dark"]`; `.dark` is only its design viewer → style and test harnesses set `data-color-mode` → `enrich/defaults.test.mjs` ("the wordmark turns white under Buzz's real dark-mode marker").
- **EL Hub showed a version nobody runs.** Its baked `LATEST_VERSIONS` goes stale whenever another plugin releases without an EL Hub release, and it once preferred that list and teammates' reports over the plugin's own announcement ("v1.10.2 · Up to date" with 1.11.0 running) → a row's version is the plugin's announcement (baked list only when none); "Up to date" / "Update available" come only from the updater under the signed policy, except that where the updater cannot run an announcement lower than the baked version is "Update available" → `hub/version-truth.test.mjs`, `hub/policy-pin.test.mjs`.
- **"Not updated yet" right after a release.** The published policy reaches people within about 5 minutes (EL Hub's policy check, `SILENT_POLL_MS`) → check the release time (`gh api "repos/enrichlayer/buzz-plugins/actions/runs?per_page=3"`) before calling it a bug → none (expected behaviour).
- **Moving a plugin's repository strands everyone.** Buzz never migrates a plugin installed from another repository (`ManagedState::Other`: "installed from another source") → never change a plugin's repository → `policyProblems` (`scripts/managed-policy.mjs`) checks the policy against EL Hub's catalog, not against history: review any `source.repository` change by hand.
- **The forbidden network name.** Never spell it anywhere (code, docs, commits, reports) → `npm run publish:enrich` refuses files containing any term from its hashed list → `scripts/publish-enrich.test.mjs`.
- **Labeled links show their URL.** Buzz's `registerLink` gives a renderer `{ url, written, messageId, interactive, dismiss }`, never the author's label, and reading Buzz's DOM (`data-link-label`) is off limits for Block's directory → Enrich Layer's inline `[Enrich]` link draws `[text](url)` as its URL, like a bare link → `enrich/inline-link.test.mjs`.
- **Enrich Layer release order.** Release here first (push to `main`, managed-policy run green), then `npm run publish:enrich` to the public repository, without asking (see above) → none automated.

## Plugin source layout

A plugin with `<folder>/src/index.ts(x)` is written in TypeScript: `src/` is the source and `<folder>/plugin.js` is
built from it (`npm run build`, also run by `npm run sync`) and committed, since Buzz loads only `manifest.json` and
`plugin.js`. Never edit a built `plugin.js` by hand. Check with `npm run typecheck` (full strict: no `any`, no
`@ts-nocheck`, no per-plugin relaxations), `npm run build:check` and `npm run sync:check`. Enrich Layer is built this
way; every other plugin moves the same way, one plugin per change, following
[docs/converting-a-plugin.md](docs/converting-a-plugin.md), which needs no edit to root files. New plugins start
from `npm run new-plugin` (same document, New plugins), and follow the Design rules below and the Pitfalls above.

## Design: look native to Buzz

Anything we draw inside Buzz must look like Buzz drew it. A person should not be able to tell where Buzz ends and our plugin begins.

- **Start from Buzz, not from our own styles.** Before designing or restyling anything, read how Buzz draws its nearest equivalent in `block/buzz-app` at the tag people run (a card, a row, a preview, a notice, a table) and model ours on it. Name the Buzz component or stylesheet you modelled on in the commit message or report.
- **Use Buzz's own CSS variables for every visual value**, each with Buzz's light value as the fallback: shape and colour (`--radius-container`, `--border-standard`, `--affordance-subtle`, `--surface-inset`, `--text-standard`, `--text-subtle`, `--border-focus`), type (`--text-body-sm`, `--text-caption`, `--type-weight-semibold`), spacing (`--space-*`) and motion (`--duration-*`, `--ease-*`). No hard-coded colours, radii, shadows or durations.
- **No square, boxed look.** Rounded containers, Buzz's surfaces and borders, Buzz's padding and type scale, Buzz's hover and focus ring.
- **Content should already be there.** Paint what is known in the first frame from a cache, reserve the final size for anything still loading (a placeholder of realistic height, an image box with its aspect ratio), and never let a late result push the conversation or page around. Fade in; do not pop in.
- **Light and dark both come from Buzz's variables.** Respect `prefers-reduced-motion`.
- **Check it.** Render old, new and Buzz's own equivalent side by side, in light and dark, before calling a design done. el-unfurl's preview card, from v7 on, is the reference implementation.

The shared square component styles in `shared/buzz-components.css` (embedded in each `plugin.js` as `BUZZ_COMPONENT_CSS`) predate this rule. Do not apply them to anything new, and never to content shown inside a Buzz conversation, sidebar or panel. Existing plugin pages keep them until they are redesigned.
