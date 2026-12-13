# Standups

## What it does

Standups lets a team post daily check-ins and check-outs in one Buzz channel and see who has posted. A compact
**Standups** card in Buzz's left sidebar gives quick **Check in** and **Check out** buttons from any conversation or
page. Under **Plugins → Standups** in Buzz's left sidebar, a read-only personal review page lists your own standups and
check-outs across **This week**, **Last week**, and **Week before** (no input controls — purely a reference lookup).
A standup message in the standups channel is drawn as a card with its sections (Today, Since last update, Blockers). A
Today panel beside the channel shows who has checked in and who has not, and the team status page shows the team's
status above the channel. Groups that run their own sprint post it to their track's private channel from the same
composer (**Sprint tracks**, below).

## How to use it

1. Open **Standups** in Buzz search. If you have joined exactly one channel named `team-daily`, it is chosen for you;
   otherwise pick one under **Standups channel**.
2. In Buzz's left sidebar, the compact **Standups** card has **Check in** and **Check out** buttons — with no extra
   status text, letting the button colors do the talking — so you can post or update today's standup from anywhere in
   Buzz (its header button opens Today's standups). You can hide or show the sidebar card under
   **Settings → Plugins → Standups**. In the standups channel itself, the composer bar aligns with the composer's left
   edge and flows left to right: your status pill, **Check in**, **Check out** and **Today**.
3. **Check in** opens a form with Today, Since last update (optional) and Blockers. **No blockers** fills in "None".
   **Post to #channel** sends your answers as one Markdown message. The dialog closes once the relay has accepted it;
   if the relay refuses it or has not answered within 12 seconds, the dialog stays open with your answers and says it
   couldn't confirm delivery. Once you have checked in, **Update standup** opens the same form filled in with your
   latest standup of the day; posting it edits that message instead of posting another. Check out works the same
   way: the first posts your check-out, and checking out again edits it.
4. **Check out** opens the same form, asking "What did you do today?", and posts your answers under a "Checked out"
   line. It opens filled in with your latest check-out of the day, if you have one.
5. **Today** opens the Today panel beside the channel, so you stay in the chat. It shows the day, how many people
   have checked in and out, and three lists: **Checked in**, in the order people checked in, with their check-in
   time; **Checked out**, in the order people checked out, with both times; and **Not yet**, by name. Each person shows their Buzz profile
   picture, or their initial when they have none or it cannot be loaded. A warning mark next to a name means that
   person reported a blocker; hover it to read it. Click someone who checked in to see their standup in the channel;
   the panel stays open. Pressing **Today** again while the panel is open brings it forward. Where Buzz cannot open a
   panel there, **Today** opens the Standups page instead.

   Hover over a person, or move to them with the keyboard, to see their week, Monday to Friday: a check mark for a
   day they checked in, a cross for a day they did not, a clock for today if they have not yet, a dot for days still to
   come, and the red mark on a day they reported a blocker; under each day, a door mark if they checked out and a dash if
   not. Click a day's check-in or check-out mark (or Tab to it from the person's row) to see that message in the
   channel; the card stays open while you move into it, and Escape closes it. On a weekend it shows the week that just ended. Click a
   person to open their own tab beside Today (Today stays open): this week's days, newest first, each with its
   check-in and check-out times and the standup itself, **Show in channel** to find it in the channel, and **Show
   check-out in channel** on a day they checked out. Where Buzz
   cannot open a second tab, clicking someone who checked in shows their standup in the channel instead. The week
   comes from the channel's posts since Monday (one read of at most 500 posts, refreshed every minute); in a very busy
   week, earlier days the read does not reach say "unknown" rather than missed, and a check-in made outside Buzz (in
   Vertical Int's Control Panel roster) is not counted. On touch screens there is no hover; tap a person for their tab.

   The standups channel's header also has a people button, as Buzz's Pinned button does: it opens and closes the
   same panel and looks pressed while the panel is open. It appears on that channel only.
6. **Plugins → Standups** (in Buzz's left sidebar) is a pure read-only reference lookup of your own standups and
   check-outs grouped under **This week**, **Last week**, and **Week before** (newest day first, with no input or
   posting controls).
7. The team Standups workspace page (in Buzz search) shows how many people checked in and out, the reported blockers, and
   **View team** for each person's check-in and check-out times, with a search box. The channel is shown below, and
   once you have checked in, its **Check in** reads **Update standup**.
8. **Sprint tracks** are for groups that run their own sprint (Growth first), apart from the company sprint, which
   Standups does not touch or show. A track is any private channel named `sprint-<track>` (for example
   `#sprint-growth`, made in Settings or by hand in Buzz): its members are the track. If you are a member of one, the
   standups channel's composer has a **Sprint** button after **Check out** (**Sprint · Growth** and so on, one per
   track, if you are in several). It opens the check-in's form with the track's sections and your last sprint above it
   for reference, and posts to the track's channel, never to the standups channel. A period runs from Monday to
   Sunday on this device's clock: one week, or two for a track an admin set to every two weeks. Pressing **Sprint**
   again in the same period opens the form with that period's sprint, and posting it edits that message instead of
   posting another; the next period starts a new one. The Today panel and the Standups page then show a **Sprint**
   section with each track you are in: every member's sprint for this period, or "not posted yet". Anyone in no
   sprint channel sees no Sprint button and no Sprint section.

   Each track has its own format: its cadence (weekly, or every two weeks from the Monday it was set) and its named
   sections. A track with none uses the default: weekly, with **Weekly objectives**, **Blockers / dependencies** and
   **Notes**, so a channel made by hand works with no setup. Admins set a track's format in Settings, and it is saved
   as a "Sprint format" section of the track channel's canvas, which the rest of the canvas keeps around.

   **Settings** on the Standups page is shown only to the three sprint admins (Coop, Nico and Yury, matched by Buzz key,
   `SPRINT_ADMINS` in `src/sprints.ts`). It lists everyone in the standups channel with their track (None by default)
   and, for each track, its format (cadence and sections, with **Save format**) and its people, with **Remove** for
   each and **Add people** to add anyone from the standups channel, through Buzz's own membership calls (the relay
   still decides: removing someone needs the admin to be an owner or admin of that channel). **New sprint track**
   creates the private channel `#sprint-<track>`, which starts with the default format. Only the track's members can
   read its channel, as Buzz's relay enforces for any private channel.

Outside Vertical Int, the roster is the channel's members. A person's first standup of their local day (from the time
zone in their Buzz profile, else yours) is their check-in, and their last check-out (a message whose first line is "Checked out") is their check-out.

A check-out always stays paired with the check-in it closes. It counts on the day of the person's latest check-in
before it, so a check-out posted after midnight belongs to the day before, and the new day shows no check-out until
that day's own check-in is closed. A check-out with no check-in that day and none in the 24 hours before it counts on
no day. The roster, the Today panel, a person's week and the review page all follow this rule. The
roster reads up to 200 posts from the last 27 hours and refreshes every minute and when a new message arrives in the
channel. Anyone with no post shows as **Not seen** on the page and under **Not yet** in the panel. The page and the
panel read the same roster.

In Vertical Int's `team-daily`, the roster comes from Control Panel through the `enrichlayer-standups` helper instead:
the required team and its UTC day, refreshed every minute. Without the helper or access to Control Panel (or when it
answers something that is not a roster), the page and the Today panel show the channel's members as in any other
channel, with the note "Channel members. The required roster from Control Panel is unavailable." Those members leave
out the people Control Panel marks exempt from standups, and count an unused duplicate Buzz identity in its owner's
row, matched by Buzz key (`src/team-daily.ts`, a copy of Control Panel's people registry). They keep asking
Control Panel once a minute and show its roster as soon as it answers. Posting works either way.

**Linear issues** on a standup card lists the Linear issues it links to. When Enrich Layer's Linear plugin is
installed, each one shows its preview, and issue keys written without a link are listed too. Once you have added a
Linear key there, an issue key typed in a standup (such as `GRO-1479`) is also a link to its issue in the card's text,
with Linear's mark, when its prefix is one of your workspace's team keys; without the Linear plugin it stays text. A link written as
`<url>`, which is what Buzz writes when someone removes a link's preview, is left out. Standups never needs a Linear
key.

In a standup card, long links read as short names after their site's mark and still open the same page, as el-unfurl
shows them in messages (the card draws them itself, with or without el-unfurl): a Linear issue link reads as its
key (`https://linear.app/acme/issue/GRO-2993/fix-the-export` reads **GRO-2993**), an Intercom conversation link
reads as **Intercom #** and the conversation's number, and a gitlab.com merge request or issue link reads as
**group/project!12** or **group/project#7**. Intercom links on app.intercom.com, app.eu.intercom.com and
app.au.intercom.com are read in these forms: `/a/inbox/<app>/inbox/conversation/<id>`, `/a/inbox/<app>/inbox/shared/all/conversation/<id>`
(and the other inbox views, such as `/view/<n>/` and `/admin/<n>/`), `/a/apps/<app>/conversations/<id>` and
`/a/apps/<app>/inbox/.../conversations/<id>`. This applies to a link pasted as a URL, written as `<url>`, or labelled
with its own URL. A link you labelled yourself keeps your text, after the mark. A link in code, and other Linear,
Intercom or GitLab pages (projects, documents, views, settings, searches, pipelines) keep their text. Only the card's display changes: the message is not edited,
and nothing is fetched.

## Settings

- **Standups channel** (on the Standups page): the channel used for standups, for each community. The default is your
  joined `team-daily` channel when there is exactly one.
- **Standups sidebar & reminders** (Settings → Plugins → Standups, stored under `enrichlayer.standups.reminders`):
  - **Show Standups widget in left sidebar** (on by default): shows or hides the compact **Standups** card in Buzz's
    left sidebar immediately without restarting Buzz.
  - **Color reminders when check-in or check-out is due** (on by default, **Monday through Friday only** by default):
    turns **Check in** orange at **10:00 AM** local time and red past **12:00 PM** local time while you have not checked
    in today, and turns **Check out** orange at **5:00 PM** local time and red past **7:00 PM** local time while you are
    checked in and have not checked out yet. All four local times, the **Monday through Friday only** switch, and the
    reminder switch can be changed in Settings. "Today", the weekday and the four times are always this device's own
    clock and time zone, for each person separately, whatever day the team roster keeps (Control Panel's roster is on
    the UTC day). A check-out you post after midnight closes yesterday's check-in, so it does not mark today checked
    out or silence today's check-in reminder.

## Access it asks for

- `host.commands`: `standup-roster` runs `enrichlayer-standups` with no arguments, at most 64 KB of output, to read
  Vertical Int's required roster from Control Panel. It runs only for the `team-daily` channel of Vertical Int's
  community. Install the helper from `helpers/standups/` on Buzz's executable search path.

The manifest asks for no network or file access. The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the card, the composer actions, the check-in dialog, the page and the Today panel.
- `conversation`: to draw standup messages as cards, add the composer actions, render Markdown and show the channel on
  the page.
- `pages`: to add the Standups page.
- `settingsCards`: to add the Standups reminder settings card under Settings → Plugins.
- `relay`: to list your channels, read the channel's recent posts and its members' profiles, and send your check-in
  and check-out messages; for sprint tracks, to read and post (or edit) sprints in your sprint channels and read
  their canvas (`session.canvas.read`), and for an admin, to save a track's format in its canvas
  (`session.canvas.save`), create a track's private channel (`session.channelCreation.create`), and add or remove
  its people (`session.memberAdditions.add`, `session.memberAdministration.run`).
- `ui` (optional, `ctx.reflect.get("ui")`): Buzz's own button, input, field and dialog for the admins' Settings;
  without it there is no Settings.
- `navigation`: to open the Standups page from **Today** where the panel cannot open, and to show a standup in the
  channel when you click someone in the Today panel.
- `host`: to run the `standup-roster` command.
- `panels`: to add the Today panel, open it beside the standups channel, and add its button to that channel's header.

## What it stores and shares

On this device it keeps the channel you chose for each community under `enrichlayer.standups.channel:<community>`,
until you choose another, and your local check-in / check-out overdue reminder times under
`enrichlayer.standups.reminders`. At start it records its version under `enrichlayer.plugin-version:enrichlayer.standups`,
which EL Hub reads.

A sprint track keeps nothing on this device: its channel's members are the track and its canvas holds its format.
Sprints are ordinary Buzz messages in the track's private channel, seen only by its members.

Your check-ins and check-outs are ordinary Buzz messages in the chosen channel, seen by its members. The helper reads
Control Panel over your own cloudflared login; no token passes through Buzz.

The Today panel shows people's profile pictures. Each one loads from the address Buzz gives for it (Buzz's own media
address for pictures stored on the community's relay), or else straight from the https URL the person put in their
Buzz profile, so that site sees the request, as it does when Buzz shows the picture itself. Nothing is sent with it
(no referrer), and Standups keeps no copy.

In Buzz's window, Standups and Enrich Layer's Linear plugin share two slots: Linear's issue preview, which Standups uses
to draw issues, and Standups' check of whether a message is a standup, so Linear adds no previews of its own to it.
No key or other credential is shared.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- standups` runs the tests in `test/`, which exercise the built `plugin.js`: `today.test.ts` checks the
  Today action and panel, `week.test.ts` the week card and a person's tab, `links.test.ts` the short link names,
  `plugin.test.ts` the fixes since 1.1.3 and that a broken Linear preview cannot break the card, `sprint.test.ts`
  who sees sprint tracks and Settings, the default and saved formats, people in Settings, the local Monday week,
  editing a period's sprint and that none goes to the
  standups channel, and
  `conversion.test.ts` pins what the plugin draws and does. The repository's `test/daily.test.mjs` checks it with the
  Linear plugin.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- standups <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional modules listed in
`src/standard.json`: `buzz-components`, `markdown-parser`, `linear-links`, `link-marks`, `short-links` and
`shared-slots`.
