# Linear

## What it does

Linear brings your Linear issues into Buzz. It adds a Linear page with your issues or a team's as a list or a board,
a search, and each issue in full. In conversations it previews Linear issue links and the issue keys a message
mentions (such as `GRO-12`), and opens a Linear link in a panel beside the conversation. A "Linear · For you" card in
Buzz's sidebar lists your assigned issues that changed since you last caught up. The el-unfurl plugin, not this one,
shows a link to a Linear issue in a message as the issue's key with Linear's mark (such as `GRO-1476`).

Once you have added a Linear key, an issue key written in a message (such as `GRO-9399`) becomes a link to that issue
when its prefix is one of your workspace's team keys, with Linear's mark before it; it opens beside the conversation
like a Linear link, though a right click shows your system's link menu rather than Buzz's. Keys in code, inside links, or part of a longer word are
left as they are. In a standup card the Standups plugin links the same keys, with your workspace's name and team keys,
which this plugin shares with it.

In channels switched on under **Settings → Plugins → Linear** (`enrichlayer.linear.quiet-channels.v1`) or named in your
team's defaults (EL Hub, `linear.quietChannels`, such as a daily channel where people already discuss the issues),
Linear draws no issue preview cards under messages. Key links, the panel and the Linear page are unchanged there.

If you are a member of a sprint track (a Linear team the plugin names as one, first **Growth Sprint**, `GSP`), the
Linear page has a **Sprint** tab beside List and Board, and the For you card says "Your sprint for this week isn’t set"
until you save this week's sprint. Members of no track see neither. Who is on a track is that Linear team's members.

With Ask agent turned on, your own agent running in this Buzz can read Linear for you and move an issue, create one or add a comment.
Changes run directly; turn on **Ask before my agent changes Linear** in View to Allow each one first (it waits ten
minutes for your answer). With Ask agent off, moving an issue always asks first.

## How to use it

1. Open the Linear page from Buzz's sidebar and enter a personal Linear API key (it starts with `lin_api_`), which
   you create in Linear's settings.
2. The page shows the open issues assigned to you. Switch between List and Board, and pick My issues or a team with
   the menu beside the page title.
3. Type in the search field to filter what is already loaded; press Enter to ask Linear at once. Linear's own results
   follow under "More from Linear". On My issues, typing a team key and a colon (`GRO:`) keeps the search to that team.
4. On the board, drag a card to another lane or place, or use its menu to move it up, down or to another workflow
   state. With a card focused, Alt+Shift+Up or Down moves it to the top or bottom of its lane. A lane's menu hides
   the lane; View shows hidden lanes again.
5. Open an issue to see its description, comments, journey through the workflow, planning, relationships and the Buzz
   reviews and messages that link it. Where Buzz has a panel workspace, issues open as tabs beside the list.
6. Ask agent, at the end of the toolbar, opens a chat with your agent in a Linear thread of your DM with it. Your first
   click turns Ask agent on for you; View, Turn off Ask agent turns it off.

7. On a sprint track, open **Sprint** (or the For you card's reminder) to write this week's sprint: **Weekly
   objectives**, **Blockers / dependencies** and **Notes**, all three required. Saving creates the Linear issue
   `Sprint: <your name>, week of <Monday>` in the track's team, assigned to you and in the cycle running now (if any),
   with the three sections as headings; saving again that week updates the same issue, found in Linear by assignee,
   team and week. A week starts on Monday in your own time zone; last week's sprint shows above the form. Issue keys
   under Blockers (such as `GRO-1478`) become the issue's "blocked by" relations, and keys you take out are removed.
   Below the form, each track member's issue for the week, or "not set yet".

### How the agent works

The plugin tells your agent to follow your team's own agent skills when it works on Linear: `linear-operations` for any
Linear work, and `internal-research` for research questions such as how something was done or what is known about a
customer. Those skills are your team's, installed on your machine; they are not part of this plugin. The agent is to
read the installed version each session and to say so if it cannot load it. Whatever a skill says, the plugin's own
rules hold: before proposing an issue the agent searches for duplicates and tells you what it found, it reads teams,
labels, projects and people from Linear instead of guessing them, and it changes Linear only when you asked for that
change (and you allow it, when Linear asks first).

## Settings

- **For you in sidebar** (`enrichlayer.linear.sidebar.v1`, available in both **Linear → View → For you in sidebar** and
  **Settings → Plugins → Linear**): shows or hides the `Linear · For you` card in Buzz's left sidebar immediately
  without restarting Buzz (on by default). When turned off, changed assigned issues appear at the top of the Linear page
  instead.
- **Channels without issue previews** (`enrichlayer.linear.quiet-channels.v1`, under **Settings → Plugins → Linear**):
  per-channel switches for muting or unmuting Linear issue preview cards for you on this device, layered on top of EL
  Hub's team default (`linear.quietChannels`).
- **View menu** (on the Linear page): Include closed issues, For you in sidebar, hidden lanes, Ask agent, and the Linear
  key (where it is stored, Move to Keychain, Remove key). The page remembers the board's scope and hidden lanes on this
  device.

## Access it asks for

- Network: `https://api.linear.app`, Linear's GraphQL API, which every read and change goes to, with your key.
- Process: `enrichlayer-linear-credentials`, an optional native helper. When it is installed it keeps your key in macOS
  Keychain (or Linux Secret Service) and sends the requests to Linear itself, so the key never reaches the page.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page, the panels, the previews and the sidebar card.
- `pages`: to add the Linear page.
- `settingsCards`: to add the Linear sidebar widget toggle under Settings → Plugins.
- `panels`: to open a Linear link beside a conversation, and issue tabs beside the list where Buzz has a panel
  workspace.
- `host`: to send requests to Linear, and to start the native helper.
- `relay`: to find the Buzz reviews and messages that link an issue, and to find or start your DM with an agent for
  Ask agent.
- `agents`: to give your local agents the Linear tools and their instructions, and to list the agents running here.
- `navigation`: to open a review or a message that links an issue, and your DM with an agent.
- `conversation`: to show issue keys as links with Linear's mark, to preview Linear links and keys in messages, to show
  your DM thread in the Ask agent tab, and to send your first message there.

It also asks Buzz for three optional services when they are there: notices, to ask you to Allow a change an agent
wants to make when Linear asks first, sidebar sections, for the For you card, and Buzz's own controls (`ui`), for the Sprint form.

## What it stores and shares

On this device, in localStorage:

- `enrichlayer.linear.api-key.v1`: your Linear key, only when the native helper is not installed. It is stored
  unencrypted in Buzz's app storage until you remove it.
- `enrichlayer.linear.saved-views.v1`: a copy of up to 5 recently used views (up to 1,000 issues each), so the page
  shows them at once; removed when you remove or replace the key.
- `enrichlayer.linear.board-prefs.v1`: the board's scope and each scope's hidden lanes.
- `enrichlayer.linear.last-seen.v1` and `enrichlayer.linear.caught-up-states.v1`: when you last caught up on For you,
  and your issues' states then.
- `enrichlayer.linear.sidebar.v1`: whether the `Linear · For you` sidebar card is shown in Buzz's left sidebar.
- `enrichlayer.linear.hidden-previews.v1`: issue preview cards you dismissed with `×` on this device, keyed by community,
  message and issue key (up to 500 entries).
- `enrichlayer.linear.quiet-channels.v1`: per-channel personal choices for muting or unmuting issue preview cards on
  this device.
- `enrichlayer.linear.agent-beta.v1` and `enrichlayer.linear.agent.v1`: whether Ask agent is on for you, the agent
  you chose and the ids of its Linear thread.
- `enrichlayer.linear.agent-confirm.v1`: whether Linear asks you to Allow each change from your agent first.
- `enrichlayer.plugin-version:enrichlayer.linear`: this plugin's version, which EL Hub reads.

It reads, and never writes, EL Hub's `enrichlayer.team-defaults.v1` for the channels where it draws no preview cards.

For the browser session it records whether the live issue read succeeded under `el.readiness.v1:linear:<relay scope>`
in sessionStorage, which EL Hub reads. Everything else it reads from Linear (issues, comments, previews, search
results, sprint tracks) stays in memory while the plugin runs. Sprints are written to Linear with your own key and kept
only there.

While it runs it shares two things with the Standups plugin in this Buzz window, never your key: its issue preview,
which a standup card draws, and your workspace's name and team keys, with which the card links typed issue keys.

It sends your key and requests to Linear only. Ask agent sends the messages you write to your own agent, in your DM
with it, and the Linear tools give your agent what they read from Linear (issues, teams, labels, projects, and the
names of active people, without email addresses). While the Ask agent tab is open and sharing is on, your agent can read what the page shows (the scope, list
or board, search and selected issue), and only from that thread. The Standups plugin draws Linear previews with this
plugin's preview component; the key is never shared with it.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- linear` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- linear <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components`,
`markdown-parser`, `linear-links`, `link-marks` and `shared-slots` modules, listed in `src/standard.json`.
