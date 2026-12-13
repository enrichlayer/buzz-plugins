# What our plugins share outside Buzz's API

Buzz gives each plugin its own `ctx` and nothing to talk to another plugin with. Its guide is silent on sharing and
warns that "global side effects aren't contained" (block/buzz-app `docs/plugin-authoring-guide.md:57`). Our plugins
still share some state through the one window and its storage, which every plugin in that window can read and write.
This page is the whole list. Anything not listed here is private to one plugin. Change an entry only together with every
plugin that reads it, and keep the old form readable until all of them have been released.

`npm run standards` (rule `storage-keys`) accepts a `localStorage`/`sessionStorage` key only when it starts with the
plugin's manifest id (`enrichlayer.<folder>.` or `enrichlayer.<folder>:`) or is one of the shared keys marked
"allowed" below (`SHARED_STORAGE` in `scripts/buzz-standards.mjs`). The keys listed as baseline are counted in
`shared/buzz-standards-baseline.json` until they move under `enrichlayer.`.

## Storage keys

| Key | Storage | Written by | Read by | Value | Check |
|---|---|---|---|---|---|
| `enrichlayer.plugin-version:<manifest id>` | `localStorage` | every plugin, on activation: the `announceVersion()` that `scripts/plugin-build-config.mjs` puts in each TypeScript plugin's `plugin.js`, and the same code by hand in coding and deck | EL Hub (`hub/src/versions.ts`), for the version a row shows | `{ semver, at }` (JSON) | allowed |
| `enrichlayer.team-defaults.v1` | `localStorage` | EL Hub (`hub/src/team-defaults.ts`) | Enrich Layer (`enrich/src/settings.ts`), el-unfurl (`unfurl/src/quiet.ts`), Linear | the team's defaults for other plugins (JSON): Enrich Layer's sharing and agent settings and its skipped sites (`enrich.skipSites`), el-unfurl's and Linear's quiet channels | allowed |
| `el.readiness.v1:<id>:<scope>` | `sessionStorage` | deck (`el.readiness.v1:machine:<scope>`), Linear (`el.readiness.v1:linear:<revision>`), Provision (`el.readiness.v1:roles:<origin>:<owner>`) | EL Hub (`hub/src/readiness.ts`, `hub/src/linear.ts`), for its readiness rows | the last check's result | baseline: not under `enrichlayer.`; move it to `enrichlayer.readiness.v1:…` in every writer and EL Hub together |

## Window events

Dispatched on `window` with `CustomEvent`; each listener is removed when its plugin is disabled.

| Event | Dispatched by | Listened to by | Meaning |
|---|---|---|---|
| `el-readiness-changed` | deck, Linear, Provision | EL Hub | a readiness entry above changed |
| `enrichlayer.team-defaults` | EL Hub | Enrich Layer, el-unfurl, Linear | `enrichlayer.team-defaults.v1` changed; `detail` is the new value |
| `enrichlayer.standups.integration.v1` | Linear, Standups | Linear, Standups | one of the window slots below was filled or emptied |

## Window slots

`window[Symbol.for(…)]`, so each plugin finds the other's value without importing it (`linear/src/shared-slots.ts`,
`standups/src/shared-slots.ts`; one description of both, for when they adopt the standard: `shared/standard/shared-slots.ts`). Each plugin empties its slot when it is disabled.

| Slot | Filled by | Read by | Value |
|---|---|---|---|
| `Symbol.for("enrichlayer.linear.preview.v1")` | Linear | Standups | Linear's issue preview component, which Standups draws Linear links with |
| `Symbol.for("enrichlayer.linear.team-keys.v1")` | Linear, once it has read them with the person's Linear key | Standups | `{ workspace, keys }`: the Linear workspace's name as its issue links spell it and its teams' keys, never the Linear key. Standups links the issue keys typed in a standup card with them (Buzz offers a plugin's own card to no inline renderer, so Linear cannot). Added on the owner's decision (2026-12-07), after the rule against new handoffs |
| `Symbol.for("enrichlayer.standups.claims.v1")` | Standups | Linear | whether Standups shows a message itself (a standup or a Sprint Focus post), so Linear adds no previews to it |
| `Symbol.for("enrichlayer.linear.sprint-focus.v1")` | Linear, while it has a key (direct or the Keychain helper's) | Standups | `{ getMySprintFocusContext, submitSprintFocusLink }` (`LinearSprintFocusBridge`), a frozen object of two functions that run inside Linear with Linear's own client: the first answers the sprint team's (`ALL`) cycles and the signed-in person's one open "Sprint focus…" issue in each (key, title, state, whether a Reviewer outcome is written; never a description or the key), the second attaches a delivered Buzz post's `buzz://message` link to one of that person's own Sprint Focus issues (attachment and one comment, each skipped when the link is already there), moves it forward (In Review, then In Progress) and, at kickoff only, moves the person's open Sprint Focus issue of the immediately preceding cycle to Done. It refuses any other issue or link, any issue canceled or in a Duplicate state, checks Linear's success flags, and never creates an issue. Each bridge object belongs to one activation and one key: a kept reference or queued call does nothing once Linear is turned off or its key changes. Standups calls it only after the relay accepted or echoed the post. Added for Sprint Focus (DEV-17714) |

## Attributes on Buzz's root element

| Attribute | Set by | Read by | Meaning |
|---|---|---|---|
| `data-el-buzz-theme-status` on `<html>` | el-buzz-theme (`el-buzz-theme/src/constants.ts`) | EL Hub (readiness row), and the stylesheets of Linear and Standups | whether the theme is active |

Rule `host-dom` counts reading Buzz's root element (`observe(document.documentElement)`, its `dataset` or
`classList`); reading this attribute by name (`getAttribute("data-el-buzz-theme-status")`) is allowed.

## Markup one plugin reads from another

| Marker | Drawn by | Read by | Meaning |
|---|---|---|---|
| `code[data-el-buzz-syntax]` | el-buzz-theme's code-block renderer | Annotations (`annotations/src/selection.ts`) | a code block's language, for the selected lines |

## Panels one plugin opens with another's props

| Panel | Registered by | Resolved by | Props outside Buzz's panel contract |
|---|---|---|---|
| `enrichlayer.coding:question-shortcut` and coding's work panels | coding | deck, through `ctx.panels.resolve` | `onSnapshot`, `openQuestion` |

Buzz's panel contract does not include these props (`panels/service.ts:157` types `resolve` only); they work because
both plugins are ours and released together.
