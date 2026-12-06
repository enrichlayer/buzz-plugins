# Standups

## What it does

Standups lets a team post daily check-ins and check-outs in one Buzz channel and see who has posted. A standup message
in that channel is drawn as a card with its sections (Today, Since last update, Blockers), and a Standups page shows
the team's status above the channel.

## How to use it

1. Open **Standups** in Buzz search. If you have joined exactly one channel named `team-daily`, it is chosen for you;
   otherwise pick one under **Standups channel**.
2. In that channel, the composer has **Check in**, **Check out** and **Team status**.
3. **Check in** opens a form with Today, Since last update (optional) and Blockers. **No blockers** fills in "None".
   **Post to #channel** sends your answers as one Markdown message. The dialog closes once the relay has accepted it;
   if the relay refuses it or has not answered within 12 seconds, the dialog stays open with your answers and says it
   couldn't confirm delivery.
4. **Check out** asks you to confirm, then posts "Checked out" to the channel.
5. **Team status** opens the Standups page: how many people checked in and out, the reported blockers, and
   **View team** for each person's check-in and check-out times, with a search box. The channel is shown below, and
   once you have checked in, its **Check in** reads **Update standup**.

Outside Vertical Int, the roster is the channel's members. A person's first standup of their local day (from the time
zone in their Buzz profile, else yours) is their check-in, and their last "Checked out" message is their check-out. The
roster reads up to 200 posts from the last 27 hours and refreshes every minute and when a new message arrives in the
channel. Anyone with no post shows as **Not seen**.

In Vertical Int's `team-daily`, the roster comes from Control Panel through the `enrichlayer-standups` helper instead:
the required team and its UTC day, refreshed every minute. Without the helper or access to Control Panel, the page says
the requirements are unavailable and posting still works.

**Linear issues** on a standup card lists the Linear issues it links to. When Enrich Layer's Linear plugin is
installed, each one shows its preview, and issue keys written without a link are listed too. A link written as
`<url>`, which is what Buzz writes when someone removes a link's preview, is left out. Standups never needs a Linear
key.

## Settings

- **Standups channel** (on the Standups page): the channel used for standups, for each community. The default is your
  joined `team-daily` channel when there is exactly one.

## Access it asks for

- `host.commands`: `standup-roster` runs `enrichlayer-standups` with no arguments, at most 64 KB of output, to read
  Vertical Int's required roster from Control Panel. It runs only for the `team-daily` channel of Vertical Int's
  community. Install the helper from `helpers/standups/` on Buzz's executable search path.

The manifest asks for no network or file access. The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the card, the composer actions, the check-in dialog and the page.
- `conversation`: to draw standup messages as cards, add the composer actions, render Markdown and show the channel on
  the page.
- `pages`: to add the Standups page.
- `relay`: to list your channels, read the channel's recent posts and its members' profiles, and send your check-in
  and check-out messages.
- `navigation`: to open the Standups page from **Team status**.
- `host`: to run the `standup-roster` command.

## What it stores and shares

On this device it keeps the channel you chose for each community under `enrichlayer.standups.channel:<community>`,
until you choose another. At start it records its version under `enrichlayer.plugin-version:enrichlayer.standups`,
which EL Hub reads.

Your check-ins and check-outs are ordinary Buzz messages in the chosen channel, seen by its members. The helper reads
Control Panel over your own cloudflared login; no token passes through Buzz.

In Buzz's window, Standups and Enrich Layer's Linear plugin share two slots: Linear's issue preview, which Standups uses
to draw issues, and Standups' check of whether a message is a standup, so Linear adds no previews of its own to it.
No key or other credential is shared.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `node --test standups/plugin.test.mjs standups/conversion.test.mjs daily.test.mjs` runs the tests: the first checks
  the fixes since 1.1.3, the second pins what the plugin draws and does, and the third checks it with the Linear
  plugin.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- standups <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional modules listed in
`src/standard.json`: `buzz-components`, `markdown-parser`, `linear-links` and `shared-slots`.
