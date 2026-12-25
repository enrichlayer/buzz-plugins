# Operator

## What it does

Operator shows the state of Enrich Layer's agent work in Buzz and runs the reviewed el-deck controls from there. It
reads everything through programs installed on this machine: the el-deck daemon (through its Operator bridge), the
el-deck command line and a few helpers. It adds:

- the Operator page, with views in four groups: Operations (Work, Work threads, Decision inbox, Task dashboards, Dispatch, Fleet,
  Factory workspaces, Usage & limits, Team agents, Local evidence sessions), Delivery (Merge requests, Pipelines, Checks, Workflows, Visual evidence),
  Diagnostics (Notifications, Agent graph, Convergence, Factory durability, Sync) and Setup & maintenance (Setup
  health, Setup wizard, Hygiene, Catalog, Utilities);
- a Workbench panel beside a thread, toggled by the Workbench button in the channel header, with the agent work in
  that thread and links to its task dashboard and work details;
- a Task dashboard panel, which shows the dashboard an agent keeps for a work thread and sends your answers back;
- a Work thread page that opens Workbench session links in their real thread.

## How to use it

Open Operator from the navigation. Choose a view in its list; each view says where its data comes from, when the
source last observed it, and whether that is current, stale or unavailable. Use Refresh to read it again.

- Work lists the review decisions and permission requests waiting for you, the team's blockers, and the work to
  continue. Work threads lists the threads where agents are working; each opens in its conversation.
- Task dashboards lists the dashboards agents keep for long tasks, on this machine and on the hosted Workbench: running
  ones first, with their progress, open questions, blockers and last update. Search them, or show only those waiting on
  you or stuck. Choose one to read its steps, questions, deliverables and timeline and to answer its agent; a dashboard
  connected to a thread offers Open its thread. If a source cannot be read, the view says which and why. It needs a
  managed Tools version whose dashboard helper can list dashboards, and says so when yours is older.
- Decision inbox lists every question and loose end that waits on a person, from the team's owner queue (`el-bot
  owner-queue` in Tools): what each one unblocks, how long it has waited, who has it and when it counts as closed. With
  a row focused, Enter accepts its recommendation and a letter picks that option; the answer goes back to the tab that
  asked, and the view says whether it arrived. A row can also be answered in words, handed over, dropped or closed, and
  rows alike can be selected and closed together. Since you last looked lists what changed until you mark it seen. The
  Operator page shows how many rows need you once the inbox has been read. It needs a managed Tools version whose
  dashboard helper can read the queue, and says so when yours is older or when this machine cannot read the queue.
  A link opens the view, or one dashboard in it:
  `buzz://plugin?id=enrichlayer.deck&page=operator&route.topic=task-dashboards&route.dashboard=<name>`. The old
  Workbench pages use these links.
- Fleet lists this machine's agent sessions in Enrich Layer repositories; it counts the others without showing them.
  When that check cannot run, such as without its helper, it says why and offers to show the unchecked ones.
  Go to session shows a session's Rex tab, or the row says it has none. Open thread opens the work thread bound to it
  on this device, where a reply reaches the session. Start session opens a Claude session in a new Rex tab, with the
  name, folder, profile and brief you give.
- Factory workspaces lists the workspaces el-git reports for a checkout, yours or everyone's. Attach opens the
  workspace's agent, Claude or Codex, in Rex; Open preview opens its preview once el-git has verified it, or says why there is none and
  offers to start it. When the repository has several apps, it asks which one. A preview that runs with a problem keeps
  its link beside what el-git found. A workspace someone else holds is shown with its holder and no controls. Start takes an issue.
  Reading the list takes a minute or two: the last one stays, with the time it was read, until the new one is there.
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
- `enrichlayer-buzz-dashboard`, for task dashboards: the Task dashboards view reads the local ones again every minute
  while it is open, and the hosted ones when you open it or choose Refresh. Install it from this plugin's repository
  with `sh helpers/task-dashboard/install.sh`. It runs the dashboard script of the managed Tools release. The Decision
  inbox reads and changes the owner queue through the same helper, again every minute while it is open.
- `enrichlayer-factory-workspace-timeline`, for a Factory sync alert's timeline.
- `enrichlayer-agent-work`, for Factory workspaces and Fleet's sessions: a helper with a fixed set of operations that
  runs `el-git factory workspace`, `el-claude tabs` and `rex`. Install it from this plugin's repository with
  `sh helpers/agent-work/install.sh`. Without it, both views say so, and Fleet shows no session, because it cannot tell
  which are in Enrich Layer repositories.
- `enrichlayer-tools-mirror`, for the Sync view's Tools mirror head.

The manifest also declares el-deck topic commands (fleet, dispatch, merge requests, setup health, hygiene, Factory
durability, agent graph, convergence) that this version does not run.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page, the panels and the Factory notices.
- `pages`: to add the Operator and Work thread pages, and to see whether EL Hub's page is there before offering
  Open readiness.
- `panels`: to add the Workbench and Task dashboard panels, and to show other Enrich Layer plugins' panels (review
  and coding decisions, work details) when they are installed. Each is drawn so that a failure in it leaves only
  that part out.
- `host`: to run the programs above.
- `navigation`: to open threads, channels, Linear issues, reviews and EL Hub.
- `relay`: to read your channels, threads, profiles and agent activity.
- `ui`, when Buzz has it: Buzz's own buttons, badges, tabs, search field and lists in the Task dashboards and Decision inbox views, and its
  choice lists elsewhere; without it, plain ones.
- `conversation`: to draw Factory notices in a conversation (no Factory channel is trusted in this build).

## What it stores and shares

On this device it keeps:

- `enrichlayer.operator.last-daemon-read`: when the daemon last answered a read.
- `enrichlayer.operator.mr-project`: the last GitLab project you loaded.
- `enrichlayer.deck.workbench.v1.<viewer>.<session>`: the thread a Workbench session link is bound to.
- `enrichlayer.deck.workspaces.v1.<checkout>`: your workspaces as last read, for the first view after a restart.
- `enrichlayer.deck.fleet-folders.v1`: folders already found to be in Enrich Layer repositories.
- `el.readiness.v1:machine:<origin>:<viewer>` in session storage: this machine's setup readiness, which EL Hub shows, with
  an `el-readiness-changed` event when it changes.
- `enrichlayer.plugin-version:enrichlayer.deck`: its version, recorded at start, which EL Hub reads.

It sends nothing to other people. The programs it runs act with your access: they read GitLab, Linear and Control
Panel, and change what you ask them to (a claim, a workspace or session you start, a workflow decision, a cleanup, a credential). Answers you give in a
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
