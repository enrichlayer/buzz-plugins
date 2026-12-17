# EL Hub

## What it does

EL Hub is one page for the team's Buzz plugins. It lists them, installs each one through Buzz's own review, keeps
them up to date and shows who on the team is set up. It also checks credentials and local services (Readiness),
writes a setup report you can share, and lets you browse the community's open channels.

## How to use it

1. Add EL Hub once: Settings > Plugins > Add a plugin, this repository, folder `hub`.
2. Open EL Hub from its icon in the dock.
3. Choose Set me up to install, update and remove plugins one at a time, or use the Install or Update button on a
   plugin's row. Each step opens Buzz's review; approve it there and come back.
4. Team status lists everyone in the community with what they have installed. Refresh reloads it. Status
   reports are switched off for now, so it shows only the reports already posted.
5. Readiness, Share a setup report and Diagnostics are below. Browse channels is at the bottom of the page.

On macOS, EL Hub updates team plugins without a review, to the versions in the team's signed update policy. Check for
updates runs that now; otherwise it runs 15 seconds after EL Hub starts and checks again every 5 minutes. While a team
plugin is missing, EL Hub sends a reminder notification at most once every 20 hours.

EL Hub also watches Buzz's outbox, where Buzz keeps every send it could not deliver until someone retries or removes
it; at 256 outstanding items Buzz stops sending anything, your own messages included. On every computer, at start, a
few seconds after the outbox changes and every 15 minutes, EL Hub removes the sends our plugins make in the background
(kind 30315 with a `d` tag starting `enrichlayer.`, such as EL Hub's reports and Enrich Layer's shared lookups) once
they have failed or gone unconfirmed. It never removes a chat message (yours, an EL Hub status message or a Reviews
message), a send still in flight, or anything another plugin or Buzz sent. It records the latest 50 sends of our
plugins that Buzz refused, and Diagnostics shows them under "Sends Buzz refused" with the outbox's totals. When Buzz
holds 128 unsent items or more, the top of the page says so and EL Hub sends one notification a day. On the Bleeding
edge role only, a new refusal of a team plugin's send also sends a notification, at most once a day per plugin, so it
is fixed before Stable.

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
- `pages`: registers the EL Hub page (with a badge counting what needs doing) and the Browse channels page.
- `host`: runs the command and the process above, and the policy and buzzodz downloads.

EL Hub also reads these services when Buzz has them, so an older Buzz can still start it:

- `pluginInstaller`: install states, installed revisions, Buzz's own update check and its install review.
- `relay`: the community session, to read and publish team status, to list channels and to send the setup report to
  a channel.
- `navigation`: opens Buzz's settings, other plugins' pages and channels.
- `notifications`: the reminder and update notifications, and the outbox watch's warnings.
- `ui`: Buzz's action menu on each installed plugin's row.
- `agents`: the `hub_get_team_status` tool, which tells a Buzz agent who on the team is set up.

## What it stores and shares

On this device (localStorage):

- `enrichlayer.hub:lastReminder`: when the last reminder was sent.
- `enrichlayer.hub:lastReport`: the last team status report sent, for each status channel, community and identity
  (the 8 most recent).
- `enrichlayer.hub:report-refused.v1`: the EL Hub version whose report was refused, for each community and identity
  (old kind 30315 reports) or status channel; that version sends no more reports there.
- `enrichlayer.hub:mobileSeen`: the day this person's Buzz mobile app last registered for notifications, for each
  community and identity (the 8 most recent).
- `enrichlayer.hub:linearSeen`: whether this person's Linear API key worked at their last check, for each community
  and identity (the 8 most recent).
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
- `enrichlayer.hub:outboxRefusals`: the latest 50 sends of our plugins that Buzz refused, for each community and
  identity (the 8 most recent): when, the plugin, the event kind, its `d` tag up to the first `:` (for a message, its
  channel id; never its text), Buzz's state and error, and the Buzz and EL Hub versions.
- `enrichlayer.hub:outboxWarned`: when EL Hub last warned that Buzz's outbox is half full.
- `enrichlayer.hub:refusalNotified`: when EL Hub last notified a refusal, for each plugin (Bleeding edge only).
- `enrichlayer.team-defaults.v1`: the team's default settings for other plugins (Enrich Layer, el-unfurl and Linear read it).

EL Hub reads the version every team plugin announces (`enrichlayer.plugin-version:<plugin id>`) and, in session
storage, the readiness checks the other plugins record (`el.readiness.v1:<check>:<community>`). EL Hub works
without any of them: a value it cannot read counts as nothing recorded.

Status reports are switched off for now (`statusChannelReporting` in `src/status-channel.ts`): EL Hub posts nothing and
asks nobody to join the channel. What follows describes the reporting when it is on.

On the relay, EL Hub posts each person's team status report as a message in the `#el-hub-status` channel (kind 9,
one `h` tag): a first line such as "EL Hub status: 2 plugins out of date · EL Hub 2.2.0" (ending with the sending EL
Hub's version; messages without it still read), then the report as JSON in a code block.
The report holds the plugin ids with their install states, short installed revisions and update flags, the Buzz
version, the UTC day the mobile app last registered for notifications, and whether their Linear key worked at the last
check. Every member of that channel can read it. It is sent again when something changes, and at least once a day.
EL Hub records a report as sent just before sending it (in storage and in memory), so another window, a reload, storage
that refuses writes or a send Buzz cannot confirm never posts the same report twice; only a send that certainly failed
is taken back. A send that keeps failing without a refusal waits 1 hour, then 2, 4 … up to 24 hours.
Buzz 1.0.16 and later refuse the kind 30315 report (`d` tag `enrichlayer.hub/status`) that EL Hub 2.1 and earlier
published; EL Hub still reads those and uses whichever report of a person is newer. If the channel is missing or you
have not joined it, EL Hub sends nothing and Team status and Diagnostics say to join it (or to ask an admin to create
it); while Buzz's channel list failed or is only a cached copy they say "Could not check the channel list yet." and
nothing is sent. A failed report is removed from Buzz's outbox only when it is EL Hub's own: a status message in the
status channel that replies to nothing, never a report pasted elsewhere. A report the relay refuses is removed from
Buzz's outbox, and that EL Hub version sends no more there. EL Hub
does not delete older report messages (Buzz removes only messages it has loaded); mute the channel if it is noisy.
An admin who hides agents from Team status publishes that list as kind 30315 (`d` tag `enrichlayer.hub/not-people`),
which Buzz 1.0.16 and later also refuse.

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
