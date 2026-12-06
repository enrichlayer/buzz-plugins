# Operator

## What it does

Operator shows the state of Enrich Layer's agent work in Buzz and runs the reviewed el-deck controls from there. It
reads everything through programs installed on this machine: the el-deck daemon (through its Operator bridge), the
el-deck command line and a few helpers. It adds:

- the Operator page, with views in four groups: Operations (Work, Work threads, Dispatch, Fleet, Usage & limits,
  Team agents, Local evidence sessions), Delivery (Merge requests, Pipelines, Checks, Workflows, Visual evidence),
  Diagnostics (Notifications, Agent graph, Convergence, Factory durability, Sync) and Setup & maintenance (Setup
  health, Setup wizard, Hygiene, Catalog, Utilities);
- a Workbench panel beside a thread, toggled by the Workbench button in the channel header, with the agent work in
  that thread and links to its task dashboard and work details;
- a Task dashboard panel, which shows the dashboard an agent keeps for a work thread and sends your answers back;
- a Work thread page that opens Workbench session links in their real thread.

## How to use it

Open Operator from the navigation. Choose a view in its list; each view says where its data comes from, when the
source last observed it, and whether that is current, stale or unavailable. Use Refresh to read it again.

- Work points you to your decisions: Open Reviews opens the Reviews page, and permission requests are answered in
  their threads, beside which Coding controls shows them. Team work lists the team's paused workflows and blocked
  dispatch tasks. Below are your recent work threads. Work threads lists the threads where agents are working; each
  opens in its conversation. Operator draws no other plugin's components: without Reviews or Coding controls, Work
  says so in a sentence.
- Setup health and the Setup wizard offer Open readiness, which opens EL Hub's readiness page, when EL Hub is there.
  Without EL Hub, Operator works the same, without that button.
- Merge requests and Pipelines need a GitLab project: enter it as namespace/project and choose Load project.
- Actions (claiming a task, pausing dispatch, cleaning worktrees, running a workflow, setting up a credential) show
  their progress and result beside the control that started them. Cancel action stops a running command.
- In a thread, select Workbench in the channel header to see that thread's agent work, open its task dashboard, or
  copy a session link.

## Settings

None. The Merge requests and Pipelines views remember the last GitLab project you loaded.

## Access it asks for

The manifest asks for no network access. It asks to run these programs on this machine:

- `el-deckd status --json`, to report whether the el-deck daemon is running and up to date.
- `buzz-operator-agent`, the Operator bridge to the el-deck daemon: the views' data, merge requests, pipelines,
  checks, dispatch claims and its breaker, catalog manuals, and Control Panel sign-in.
- `el-deck-mac-agent`, the older sidecar, for the actions not yet in the daemon: opening a Fleet folder or
  transcript, visual reviews, setup repair, the automatic cleanup setting, the setup wizard and onboarding,
  credential setup and connecting an account.
- `el-deck`, for one-shot commands: worktree scans and cleanup, workflows, Workbench sessions and the utilities.
- `el-workbench`, for the Convergence view's event-log operations.
- `enrichlayer-buzz-dashboard`, for task dashboards.
- `enrichlayer-factory-workspace-timeline`, for a Factory sync alert's timeline.
- `enrichlayer-tools-mirror`, for the Sync view's Tools mirror head.

The manifest also declares el-deck topic commands (fleet, dispatch, merge requests, setup health, hygiene, Factory
durability, agent graph, convergence) that this version does not run.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page, the panels and the Factory notices.
- `pages`: to add the Operator and Work thread pages, and to see whether the Reviews and EL Hub pages are there
  before offering a button that opens them.
- `panels`: to add the Workbench and Task dashboard panels, and to see whether Coding controls' Work panel is there,
  so a work thread opens with it beside.
- `host`: to run the programs above.
- `navigation`: to open threads, channels, Linear issues, reviews and EL Hub.
- `relay`: to read your channels, threads, profiles and agent activity.
- `conversation`: to draw Factory notices in a conversation (no Factory channel is trusted in this build).

## What it stores and shares

On this device it keeps:

- `enrichlayer.operator.last-daemon-read`: when the daemon last answered a read.
- `enrichlayer.operator.mr-project`: the last GitLab project you loaded.
- `enrichlayer.deck.workbench.v1.<viewer>.<session>`: the thread a Workbench session link is bound to.
- `el.readiness.v1:machine:<origin>:<viewer>` in session storage: this machine's setup readiness, which EL Hub shows, with
  an `el-readiness-changed` event when it changes.
- `enrichlayer.plugin-version:enrichlayer.deck`: its version, recorded at start, which EL Hub reads.

It sends nothing to other people. The programs it runs act with your access: they read GitLab, Linear and Control
Panel, and change what you ask them to (a claim, a workflow decision, a cleanup, a credential). Answers you give in a
task dashboard go to that dashboard's agent. Copy session link puts a Buzz link on your clipboard.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. `src/operator-charts.js` is a
generated bundle of the charts; its licenses are at its top. From the root of this repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- deck` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- deck <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`.
