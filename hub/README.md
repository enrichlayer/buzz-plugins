# EL Hub

## What it does

EL Hub is one page for the team's Buzz plugins. It lists them, installs each one through Buzz's own review and keeps
them up to date. It also checks credentials and local services (Readiness), writes a setup report you can share,
keeps Buzz's outbox clear of what our plugins leave there, and lets you browse the community's open channels.

## How to use it

1. Add EL Hub once: Settings > Plugins > Add a plugin, this repository, folder `hub`.
2. Open EL Hub from its icon in the dock.
3. Choose Set me up to install, update and remove plugins one at a time, or use the Install or Update button on a
   plugin's row. Each step opens Buzz's review; approve it there and come back.
4. Readiness, Share a setup report and Diagnostics are below. Browse channels is at the bottom of the page.

### How agents find the team standard

EL Hub gives existing and new Buzz agents a short instruction to use `hub_get_agent_standard` in the Vertical Int
community. It reads the current signed team note as the agent on demand. The calling agent must be in that
community even if the operator has switched to another one. The tool checks the author, slug and signature.
It leaves saved prompts, identities, listeners and channel memberships untouched.

On hosts without plugin tools, read the same note in the team community with

```sh
buzz notes get --naddr 30023:a0a19f5868ed538b69156e3748570e792bd4a45353e425318144965bb218f431:buzz-agent-standard --relay verticalint.communities.buzz.xyz
```

### Plugin updates and outbox

On macOS, EL Hub updates team plugins without a review, to the versions in the team's signed update policy. Check for
updates runs that now; otherwise it runs 15 seconds after EL Hub starts and checks again every 5 minutes. While a team
plugin is missing, EL Hub sends a reminder notification at most once every 20 hours.

EL Hub also watches Buzz's outbox, where Buzz keeps every send until it is confirmed, and one it could not deliver
until someone retries or removes it; at 256 items Buzz stops sending anything, your own messages included. On every
computer, at start, a few seconds after the outbox changes and every 15 minutes, EL Hub removes the background updates
of EL Hub and Enrich Layer that Buzz could not send (kind 30315 with a `d` tag starting `enrichlayer.`, such as the
status reports and hidden-agents lists older EL Hubs sent and Enrich Layer's shared lookups, once failed or
unconfirmed), at most 32 a pass so a full outbox clears over a few seconds, and the status messages EL Hub 2.2.0 and
2.2.1 posted in `#el-hub-status` that failed or went unconfirmed, matched exactly as those versions wrote them (one
`h` tag, no reply, the header line and the one-line JSON report). It never removes any other chat message (yours, even
one starting "EL Hub status:", or a Reviews message), a send still in flight, or anything another plugin or Buzz sent.
It reads each part of the outbox with care, so a Buzz that lacks one or shapes it differently gets no clean-up, never
a wrong one. It records the latest 50 failed sends of our plugins, each marked refused (Buzz turned it down) or failed
(it timed out or never left), and Diagnostics shows them under "Sends Buzz refused" with the outbox's totals. From
Buzz 1.0.19, Buzz's own count also includes what other Buzz windows left, so it can be higher than the one EL Hub
shows. When 128 items or more stay in the outbox (counting everything Buzz holds, not only ours, less what EL Hub is
removing), the top of the page says so and EL Hub sends one notification a day. On the Bleeding edge role only, a new
refusal of a team plugin's send (not a timeout) also sends a notification, at most once a day per plugin, so it is
fixed before Stable.

## Settings

On the EL Hub page, **Release role** chooses which signed policy applies to all team plugins on this Mac: **Stable**
(`main`, always the default for everyone) or **Bleeding edge** (`development`, for testing updates before they are
promoted to Stable).

## Access it asks for

- `networkOrigins`: `https://github.com`, `https://release-assets.githubusercontent.com` and
  `https://objects.githubusercontent.com`, to download the team's signed update policy and Buzz's plugin tool
  (buzzodz) from this repository's releases.
- `commands`: `machine` runs `uname -m`, to pick the buzzodz build for this Mac.
- `processes`: `apply-updates` runs `updater.sh` (written out in `manifest.json`). It downloads the files again,
  refuses any whose SHA-256 differs from the signed list, runs buzzodz against the policy, then installs the policy
  in Buzz's app data folder unless another organization's policy is there.

Services in `inject`:

- `react`: draws the pages.
- `agents`: adds the team standard lookup and a short instruction for agent turns.
- `pages`: registers the EL Hub page (with a badge counting what needs doing) and the Browse channels page.
- `host`: runs the command and the process above, and the policy and buzzodz downloads.

EL Hub also reads these services when Buzz has them, so an older Buzz can still start it:

- `pluginInstaller`: install states, installed revisions, Buzz's own update check and its install review.
- `relay`: the community session, its outbox (the outbox watch), its channel list (Browse channels) and sending the
  setup report to a channel.
- `navigation`: opens Buzz's settings, other plugins' pages and channels.
- `notifications`: the reminder and update notifications, and the outbox watch's warnings.
- `ui`: Buzz's action menu on each installed plugin's row.

## What it stores and shares

On this device (localStorage):

- `enrichlayer.hub:lastReminder`: when the last reminder was sent.
- `enrichlayer.hub:checkResult`: the result of the last update run a person asked for.
- `enrichlayer.hub:needsOk`: when EL Hub last told you that a plugin needs your OK in Buzz, so it says so at most
  once a day.
- `enrichlayer.hub:updaterApplied`: that the updater has run on this device.
- `enrichlayer.hub:approveSettled`: the plugins Buzz's review left as they were under the current policy, so EL Hub
  does not ask again until the policy changes.
- `enrichlayer.hub:approveForm:<plugin id>`: which spelling of the team's repository address to send to Buzz's review
  for that plugin.
- `enrichlayer.hub.track`: the chosen release role when set to `bleeding-edge` (absent means `stable`, the default for
  everyone).
- `enrichlayer.hub.updater-verdict:<plugin id>`: whether the last updater run left the plugin current or behind.
- `enrichlayer.hub.version-since:<plugin id>`: since when a plugin has been at its current version.
- `enrichlayer.hub:outboxRefusals`: the latest 50 failed sends of our plugins (refused or failed), for each community
  and identity (the 8 most recent): when, the plugin, the event kind, its `d` tag up to the first `:` (for a message,
  its channel id; never its text), refused or failed, Buzz's error (with the full `d` tag shortened the same way), and
  the Buzz and EL Hub versions.
- `enrichlayer.hub:outboxWarned`: when EL Hub last warned that Buzz's outbox is half full.
- `enrichlayer.hub:refusalNotified`: when EL Hub last notified a refusal, for each plugin (Bleeding edge only).
- `enrichlayer.team-defaults.v1`: the team's default settings for other plugins (Enrich Layer, el-unfurl and Linear read it).

EL Hub reads the version every team plugin announces (`enrichlayer.plugin-version:<plugin id>`) and, in session
storage, the readiness checks the other plugins record (`el.readiness.v1:<check>:<community>`). EL Hub works
without any of them: a value it cannot read counts as nothing recorded.

EL Hub publishes nothing on the relay. Team status, which showed each person's install states from the status
reports EL Hub used to post, is gone; older EL Hubs' keys (`enrichlayer.hub:lastReport`, `report-refused.v1`,
`mobileSeen`, `linearSeen`) may stay in storage, unused.

The setup report goes to a channel only when you choose Send report.

On macOS, the updater keeps its lock and its copy of the policy in `~/Library/Application Support/enrichlayer.hub`.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. `src/latest-versions.json`
holds every other team plugin's version as of this release; `npm run bump -- hub` writes it. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `npm test -- hub` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- hub <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional module listed in
`src/standard.json`: `buzz-components`, the shared component styles its pages use, scoped to EL Hub's own
elements (`buzzComponentsRoot`).
