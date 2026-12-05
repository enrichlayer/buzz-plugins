# buzz-plugins: instructions for agents

## Versions

Follow [VERSIONING.md](VERSIONING.md): bump a plugin with `npm run bump -- <folder> patch|minor|major` only when its own files change, once per push to `main`; never bump other plugins or EL Hub for it.

## Release Enrich Layer to its public repository

`enrich/` is Enrich Layer's source; the team installs it from here like any plugin. Publish each released version to the public
[enrichlayer/EnrichLayer-Buzz-Plugin](https://github.com/enrichlayer/EnrichLayer-Buzz-Plugin) right after the team
release, without asking the owner (standing instruction): on a clean `main` matching `origin/main`, run `npm run publish:enrich -- <path to its clone>` (`--dry-run`
first to see what would change). It checks the files (no forbidden terms from its hashed list, no full owner email, Buzz's manifest
limits), copies `manifest.json`, `plugin.js`, `LICENSE`, the tests and fixtures, sets the package version, runs that
repository's `npm test` and Block's checker, commits `Enrich Layer <version>` and prints the push command. Its README,
listing, assets, fonts and workflows are edited there by hand.

## Design: look native to Buzz

Anything we draw inside Buzz must look like Buzz drew it. A person should not be able to tell where Buzz ends and our plugin begins.

- **Start from Buzz, not from our own styles.** Before designing or restyling anything, read how Buzz draws its nearest equivalent in `block/buzz-app` at the tag people run (a card, a row, a preview, a notice, a table) and model ours on it. Name the Buzz component or stylesheet you modelled on in the commit message or report.
- **Use Buzz's own CSS variables for every visual value**, each with Buzz's light value as the fallback: shape and colour (`--radius-container`, `--border-standard`, `--affordance-subtle`, `--surface-inset`, `--text-standard`, `--text-subtle`, `--border-focus`), type (`--text-body-sm`, `--text-caption`, `--type-weight-semibold`), spacing (`--space-*`) and motion (`--duration-*`, `--ease-*`). No hard-coded colours, radii, shadows or durations.
- **No square, boxed look.** Rounded containers, Buzz's surfaces and borders, Buzz's padding and type scale, Buzz's hover and focus ring.
- **Content should already be there.** Paint what is known in the first frame from a cache, reserve the final size for anything still loading (a placeholder of realistic height, an image box with its aspect ratio), and never let a late result push the conversation or page around. Fade in; do not pop in.
- **Light and dark both come from Buzz's variables.** Respect `prefers-reduced-motion`.
- **Check it.** Render old, new and Buzz's own equivalent side by side, in light and dark, before calling a design done. el-unfurl's preview card, from v7 on, is the reference implementation.

The shared square component styles in `shared/buzz-components.css` (embedded in each `plugin.js` as `BUZZ_COMPONENT_CSS`) predate this rule. Do not apply them to anything new, and never to content shown inside a Buzz conversation, sidebar or panel. Existing plugin pages keep them until they are redesigned.
