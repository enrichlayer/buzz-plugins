# buzz-plugins: instructions for agents

Team improvements to Buzz belong in plugins in this catalog. Keep contributions out of Block’s host repository.

## Release roles: Bleeding edge (`development`) vs Stable (`main`)

EL Hub has two release roles:

- **Stable (`main` branch, release `managed-policy`):** **Always the default for everyone.**
- **Bleeding edge (`development` branch, release `managed-policy-bleeding`):** Opt-in role on the EL Hub page (**Release role → Bleeding edge**, applies to all team plugins) for testing plugin updates live before the rest of the team gets them.

**Hard rule for agents:** Unless the operator explicitly says to **add/promote this to `Stable`**, **always add changes to `Bleeding edge` (`development`) only** — never push or merge directly to `main`. See `.agents/skills/buzz-plugins-release/SKILL.md` for the full release and promotion workflow.

## Versions

Follow [VERSIONING.md](VERSIONING.md): bump a plugin with `npm run bump -- <folder> patch|minor|major` only when its own files change relative to `origin/main` (Stable), once per Stable release cycle; never bump other plugins or EL Hub for it.

## Release Enrich Layer to its public repository

`enrich/` is Enrich Layer's source; the team installs it from here like any plugin. Publish each **Stable (`main`)** released version to the public
[enrichlayer/EnrichLayer-Buzz-Plugin](https://github.com/enrichlayer/EnrichLayer-Buzz-Plugin) right after promoting to `main`, without asking the owner (standing instruction): on a clean `main` matching `origin/main`, run `npm run publish:enrich -- <path to its clone>` (`--dry-run`
first to see what would change). It checks the files (no forbidden terms from its hashed list, no full owner email, Buzz's manifest
limits), copies `manifest.json`, `plugin.js`, `LICENSE`, `test/` (the tests and fixtures; its `npm test` fails with no test file, and runs `.test.ts` on Node 24), and `src/` (not `src/standard/README.md`, which names the other plugins) with its build setup (tsconfig, Vite config, `@buzz/author` types), sets the package version, checks that `npm run build` there rebuilds `plugin.js` byte for byte, runs that
repository's `npm test` and Block's checker, commits `Enrich Layer <version>` and prints the push command. Its README,
listing, assets, fonts and workflows are edited there by hand.

## Pitfalls we have hit (read before releasing)

Each: cause → rule → guard.

- **Manifest too long.** A `description` over Buzz's 280-byte limit made Enrich Layer uninstallable ("no plugin at enrich") → keep manifests within Buzz's limits → `shared/test/manifest-limits.test.mjs`.
- **Dark mode through Buzz's markers.** Our styles switched light and dark on `.dark` (only Buzz's design viewer), then on `html[data-color-mode="dark"]`, but Buzz's guide makes its classes and `data-*` attributes internal ("Rely only on the `core` roles in `src/shared/design-system/tokens/registry.ts`; other custom properties, classes and `data-*` attributes are internal", block/buzz-app `docs/plugin-authoring-guide.md:367`) → no host markers: light and dark come from core tokens alone, which switch with Buzz's theme ("Use host color tokens (`var(--...)`) so light and dark themes both work", same line) → `npm run standards` (rule `host-markers`).
- **EL Hub showed a version nobody runs.** Its baked `LATEST_VERSIONS` goes stale whenever another plugin releases without an EL Hub release, and it once preferred that list and teammates' reports over the plugin's own announcement ("v1.10.2 · Up to date" with 1.11.0 running) → a row's version is the plugin's announcement (baked list only when none); "Up to date" / "Update available" come only from the updater under the signed policy, except that where the updater cannot run an announcement lower than the baked version is "Update available" → `hub/test/version-truth.test.mjs`, `hub/test/policy-pin.test.mjs`.
- **"Not updated yet" right after a release.** The published policy reaches people within about 5 minutes (EL Hub's policy check, `SILENT_POLL_MS`) → check the release time (`gh api "repos/enrichlayer/buzz-plugins/actions/runs?per_page=3"`) before calling it a bug → none (expected behaviour).
- **Moving a plugin's repository strands everyone.** Buzz never migrates a plugin installed from another repository (`ManagedState::Other`: "installed from another source") → never change a plugin's repository → `policyProblems` (`scripts/managed-policy.mjs`) checks the policy against EL Hub's catalog, not against history: review any `source.repository` change by hand.
- **The forbidden network name.** Never spell it anywhere (code, docs, commits, reports) → `npm run publish:enrich` refuses files containing any term from its hashed list → `scripts/test/publish-enrich.test.mjs`.
- **Labeled links show their URL.** Buzz's `registerLink` gives a renderer `{ url, written, messageId, interactive, dismiss }`, never the author's label, and reading Buzz's DOM (`data-link-label`) is off limits for Block's directory → Enrich Layer's inline `[Enrich]` link draws `[text](url)` as its URL, like a bare link → `enrich/test/inline-link.test.mjs`.
- **Drifting from Block's standards.** Plugins called Buzz's native IPC, read Buzz's DOM, used private tokens and drew their own controls until an audit counted the breaches → follow Block's rules for Buzz plugins (below) → `npm run standards` (`shared/test/buzz-standards.test.mjs`), also run by the managed-policy check before every release.
- **Enrich Layer release order.** Ship to `development` (Bleeding edge) by default; once the owner asks to add it to `Stable` (`main`) and the `managed-policy` run on `main` is green, run `npm run publish:enrich` to the public repository without asking again (see above) → none automated.

## Sending events through Buzz

EL Hub's Team status reports were refused by Buzz 1.0.16 and filled Buzz's outbox until one teammate could not send
messages ([postmortem](docs/postmortems/2026-12-16-status-reports-filled-outbox.md)). Every plugin that sends:

- **Send only what Buzz accepts.** Every Nostr event kind a plugin sends must pass Buzz's desktop validation
  (block/buzz-app `src-tauri/src/relay/validation.rs`, `validate_event_at`) and the relay at every Buzz version the team
  runs. Check it there before shipping, and again when Buzz changes that file. `test/send-contract.test.mjs` (in
  `npm test`) runs every send our plugins make through a port of it (`test/buzz-validation.mjs`); a new send call must
  be added there. `npm run outbox:check` shows what is outstanding in Buzz's outbox (macOS; Ubuntu untested).
- **Never let your own failed sends pile up.** Buzz keeps each failed send in its outbox and refuses every send at
  256 outstanding (`src/features/relay/outbox.ts`, `MAX_PENDING`). Dismiss settled failures the plugin created
  (`outbox.dismiss`), and stop resending what the relay refused. EL Hub's outbox watch (`hub/src/outbox-watch.ts`)
  also dismisses settled kind 30315 sends with a `d` tag under `enrichlayer.` on every machine, as a safety net, and the
  failed status messages EL Hub 2.2.0 and 2.2.1 posted in `#el-hub-status`, and records our failed and refused sends
  in its Diagnostics ("Sends Buzz refused").
- **Cap and back off background sends** (any send no person asked for).
- **A fix meant for everyone must reach Linux and Windows.** They get no silent update and must press Update; check
  that path, not only the Mac it was tested on.

Run a postmortem with `.agents/skills/buzz-plugins-postmortem/SKILL.md`.

Check every new Buzz release, stable or preview, before the team is on it: run
`.agents/skills/buzz-release-check/SKILL.md`, which compares the release with
[docs/buzz-surface.md](docs/buzz-surface.md), the list of everything our plugins use in Buzz (kinds sent and read,
services, internals, limits). When a plugin starts to use something new in Buzz, add it to that list in the same change.

## Plugin source layout

A plugin with `<folder>/src/index.ts(x)` is written in TypeScript: `src/` is the source and `<folder>/plugin.js` is
built from it (`npm run build`, also run by `npm run sync`) and committed, since Buzz loads only `manifest.json` and
`plugin.js`. Never edit a built `plugin.js` by hand. Check with `npm run typecheck` (full strict: no `any`, no
`@ts-nocheck`, no per-plugin relaxations), `npm run build:check`, `npm run sync:check` and `npm run standards` (Block's
standards, below). Tests live in a `test/` folder beside what they test (`<folder>/test/` with their helpers and
fixtures, `shared/test/`, `scripts/test/`, and `test/` at the root for tests across plugins) and exercise the built
`plugin.js`; `npm test` runs them all (`npm test -- <folder>` one plugin's) and fails on a test file outside a `test/`
folder. Tests in TypeScript (`*.test.ts`, run by Node's type stripping on Node 24) are typechecked by
`npm run typecheck` as strictly as `src/`; each plugin's `.test.mjs` tests move to TypeScript one plugin per change
([docs/converting-a-plugin.md](docs/converting-a-plugin.md), Tests in TypeScript; `alerts` is done). Enrich Layer is built this
way; every other plugin moves the same way, one plugin per change, following
[docs/converting-a-plugin.md](docs/converting-a-plugin.md), which needs no edit to root files. New plugins start
from `npm run new-plugin` (same document, New plugins), and follow the Design rules below and the Pitfalls above.

## One repository, independent plugins

This is a monorepo of independent Buzz plugins. Each plugin folder holds everything specific to it (manifest, source
with its copy of the standard in `src/standard/`, tests in `test/`, README, built `plugin.js`) and can be exported to stand alone
(`npm run export -- <folder> <dir>`); the root holds only tooling, the canonical standard (`shared/standard/`) and team
policy. Never import from outside a plugin's folder: the standard is copied in by `npm run sync`, edited only in
`shared/standard/`. A plugin that has adopted it widens no built-in typing (`npm run typecheck`), has a README.md with
the template's sections, and its export builds the same `plugin.js` (`npm run sync:check`). Each plugin adopts it with
[docs/adopting-the-standard.md](docs/adopting-the-standard.md).

Build every plugin to work on its own at runtime too:

- **Each plugin works fully with every other plugin disabled, missing or failing.** Share code by copying it in (the
  standard). Add no new runtime handoff between plugins (window slots, globals, events, storage, components) without
  the owner's decision, recorded in [docs/cross-plugin-contract.md](docs/cross-plugin-contract.md): the one added
  since is Linear's workspace and team keys for Standups (2026-12-07), so a typed issue key is a link in a standup card.
- **Isolation work is not a redesign.** Nothing a person sees changes for it. The existing handoffs that show one
  plugin's content inside another (Linear's issue preview in a standup card; Reviews' and Coding controls' panels in
  Deck's Work view) stay, as optional extras: the receiving plugin draws them inside an error boundary or try/catch,
  looks complete without them, and never breaks when the other plugin is off, missing or throws.
- **EL Hub is the one exception.** It is required for the team, so its silent updates, version reports and team
  defaults (`enrichlayer.team-defaults.v1`, [docs/cross-plugin-contract.md](docs/cross-plugin-contract.md)) are
  allowed. Without EL Hub a plugin must still fully work; it loses only updates and the team's defaults.
- **Each site's links: the look in one place, the data with its owner (separation of concerns).** el-unfurl owns how
  a link reads in a message, for every site: its short name and mark (Linear issues, Intercom conversations, GitLab
  merge requests and issues), read from the address alone, with no account. A plugin that holds a site's account adds
  only what needs it: Linear draws issue cards, opens the issue panel and turns typed issue keys into links (in a
  standup card Standups links them, with the workspace and team keys Linear shares). The names
  and marks live once in the standard (`short-links`, `link-marks`). A plugin carries a copy only where Buzz never
  calls el-unfurl, and says so in a comment: a standup card (Buzz's Markdown in a plugin's own card calls no link
  renderer) and Linear's key links (Linear makes that link itself). GitHub is the one site el-unfurl leaves alone in
  messages, where Buzz's bundled GitHub plugin names its links; the standard names GitHub repositories, pull
  requests, issues and commits for a standup card, which nothing else reaches. Do not move a site's short names or marks into
  the plugin that holds its account: Linear 1.11.0 did, and the owner reversed it the next day (2026-12-07).
- **Disabling or updating a plugin never changes another's look or behaviour.** Styles are scoped to the plugin's own
  elements, and dispose removes only what the plugin added.
- **Shared stylesheets are fine, shipped as copies.** A stylesheet several plugins use lives once in the standard
  (`shared/standard/`, an optional module such as `buzz-components`), is edited only there, and `npm run sync` ships
  a copy into each plugin that lists it. Each plugin embeds its own copy, scoped to its own root
  (`buzzComponentsRoot`), so it still stands alone. Never rely on a stylesheet another plugin injects at runtime, and
  never wear another plugin's attributes or class names to pick up its styles.

## Block's standards: `npm run standards`

`scripts/buzz-standards.mjs` checks every plugin folder against Block's own rules for Buzz plugins (the plugin
authoring guide and design registry of `block/buzz-app`, and the directory's SPEC and Verified review in
`block/buzz-plugins`): `inject` matches the services used, optional services only through `ctx.reflect.get`, no Tauri
or other internal globals, no Buzz DOM, classes or `data-*` markers, core tokens only, no colours outside declared logo
artwork, no custom fonts, scoped styles, no overlays or `<style>` per render, Buzz's `ui` controls, the host's
clipboard, storage keys under the plugin's id, agent tool names, manifest and grant rules, readable source, and Block's
directory audit flags. A failure quotes the rule, names its file and line upstream, and says how to fix it.

Plugins that broke rules before the check existed carry those violations in `shared/buzz-standards-baseline.json`. It
only shrinks: the test fails on any violation beyond it, and on an entry a fix made unnecessary. After fixing one, run
`npm run standards -- --update`, which lowers the baseline and refuses while anything is new; never add to it by hand
to get a change through. A plugin the baseline does not name, including every new one, is fully enforced. Logo
artwork that may keep its own colours is declared with its reason in `shared/buzz-standards-exceptions.json`. The
contract plugins share outside Buzz's API (storage keys, window events, globals) is in
[docs/cross-plugin-contract.md](docs/cross-plugin-contract.md).

## Design: look native to Buzz

Anything we draw inside Buzz must look like Buzz drew it: Buzz's controls, tokens and spacing, so that a person cannot tell where Buzz ends and our plugin begins. One exception: anything that asks for a key, password or other secret says plainly that our plugin is asking ("Enrich Layer API key", "Linear API key"), because Block's Verified review fails a plugin that "imitate[s] Buzz's own interface to ask for secrets" (block/buzz-plugins `VERIFICATION.md:26`).

- **Start from Buzz, not from our own styles.** Before designing or restyling anything, read how Buzz draws its nearest equivalent in `block/buzz-app` at the tag people run (a card, a row, a preview, a notice, a table) and model ours on it. Name the Buzz component or stylesheet you modelled on in the commit message or report.
- **Use Buzz's core tokens for every visual value**, each with Buzz's light value as the fallback, and no other custom property of Buzz's ("Rely only on the `core` roles in registry.ts", guide:367; the list is `shared/buzz-core-tokens.json`): shape and colour (`--radius-container`, `--border-standard`, `--affordance-subtle`, `--surface-inset`, `--text-standard`, `--text-subtle`, `--border-focus`), type (`--text-body-sm`, `--text-caption` and their `--line-height`; weights 400 and 500 only, `DESIGN.md:125`), spacing (`--space-*`) and motion (`--duration-*`, `--easing-*`). No hard-coded colours, radii, shadows or durations, no private palette steps (`--neutral-*`, `--accent-*`), and none of Buzz's classes or `data-*` markers.
- **No square, boxed look.** Rounded containers, Buzz's surfaces and borders, Buzz's padding and type scale, Buzz's hover and focus ring.
- **Content should already be there.** Paint what is known in the first frame from a cache, reserve the final size for anything still loading (a placeholder of realistic height, an image box with its aspect ratio), and never let a late result push the conversation or page around. Fade in; do not pop in.
- **Light and dark both come from Buzz's variables.** Respect `prefers-reduced-motion`.
- **Check it.** Render old, new and Buzz's own equivalent side by side, in light and dark, before calling a design done. el-unfurl's preview card, from v7 on, is the reference implementation.

The shared square component styles in `shared/buzz-components.css` (embedded in each `plugin.js` as `BUZZ_COMPONENT_CSS`) predate this rule. Do not apply them to anything new, and never to content shown inside a Buzz conversation, sidebar or panel. Existing plugin pages keep them until they are redesigned.
