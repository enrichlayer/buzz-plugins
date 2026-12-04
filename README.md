<p align="center">
  <img src="docs/images/buzz-plugins-logo.png" alt="Buzz plugins logo" width="160" height="160">
</p>

# Buzz plugins

**Install EL Hub first.** It checks which of the other eight plugins are
installed on this computer and guides you through adding the ones you want.
It also checks readiness (credentials and local services) and shows who on the
team is set up.
You only enter the Git repository once. No build or GitHub account is required.

## Install EL Hub

1. In [Buzz](https://github.com/block/buzz-app), open **Settings → Plugins → Manage plugins** and select **Add**.

   <img src="docs/images/hub-add.jpg" width="620" alt="Add button at the top right of Manage plugins">

2. Fill in the Git fields and select **Find** (or **Find plugins**).

   | Field | Value |
   | --- | --- |
   | Git or GitHub repository | `https://github.com/enrichlayer/buzz-plugins.git` |
   | Branch or tag | `main` |
   | Folder | `hub` |

   <img src="docs/images/hub-git.jpg" width="408" alt="Buzz Git form filled in with the public repository, main and hub">

3. Review **EL Hub** and its requested access. Leave **Enable plugin** on
   and select **Install plugin**. If Buzz says **Already installed**, open
   its details and make sure it’s enabled. Keep your existing source.
4. Close Settings and open **EL Hub** in the app dock on the left.

**Seeing a list instead?** Select **EL Hub → Continue**. If there are only
five choices, go **Back** and use `main` and `hub` as shown above.
The `v1.0.0` tag predates EL Hub.

## Finish a partial installation

Choose **Set me up** at the top of EL Hub. It goes through everything that
needs action, one at a time: missing team plugins are installed and plugins we
no longer use are removed. Updates have their own **Update** buttons (see below). Each step opens
Buzz's own review, and EL Hub shows where it is (**Step 2 of 5**). Cancel a
review or choose **Stop** to stop; choose **Set me up** again later to carry on.
For a removal, Buzz opens the plugin in **Manage plugins**: choose **⋯ → Delete**,
then **Delete plugin**, and EL Hub moves on by itself (or choose **Continue**).
A stopped or finished result clears itself once a plugin's state changes, or
choose **Dismiss**.

**Installed from the old repo or the v1.0.0 tag?** Those copies never get
updates, and Buzz doesn't tell EL Hub where a plugin came from, so EL Hub can't
spot them yet. Reinstall each one from `main`: in **Manage plugins**, open the
plugin, choose **⋯ → Delete**, then add it again with the
[Git steps above](#install-el-hub) and its folder. EL Hub flags such copies by
itself on a Buzz that reports the install source.

To install a single plugin instead, choose **Install** beside it in EL Hub. If Buzz opens a prefilled Git form, keep the values and
select **Find**. Read the [access and prerequisites](#choose-a-folder), review
Buzz’s prompt, then select **Install plugin**. Return to EL Hub and repeat.
Each install needs your approval.

EL Hub lists **Team plugins** first: EL Hub itself, Linear, Annotations,
Coding controls and Reviews, which everyone needs. EL Hub's own row never
offers **Install** (it is open), but shows **Update** like the others.
**Optional** plugins follow:
the Enrich Layer theme is a matter of taste, [Linear (web)](#linear-web) is
on trial and macOS only, and Operator and Provision need internal programs or
services, or are admin tools. Their rows still offer
**Install**, but **Set me up**, the reminder and the count leave them out:
**5 of 5 installed** means every team plugin is present. For **Unknown**, check
**Manage plugins** before reinstalling.

The EL Hub page has these parts, top to bottom:

| Part | What it does |
| --- | --- |
| **Plugins** | **Team plugins**, then **Optional**: each plugin with **Install**, **Update** or its state (**Up to date**, or a dashed **Installed** when Buzz has not checked it for updates). **Check for updates** asks Buzz to look now and shows when Buzz itself last checked; **Update all** opens one Buzz review when two or more updates are waiting. |
| **Readiness** | Credentials and local services: machine checks (Operator), the Linear connection, team agent roles (Provision) and the theme. Each row shows the last result the plugin recorded in this window and opens the page that runs the check. It opens by itself when something needs attention. |
| **Team status** | Who on the team is set up (see below). |
| **Share a setup report** | A plain-text summary of this computer's plugins to copy or send to a channel. Only plugin names, states and short revisions. |
| **Diagnostics** | Technical details for troubleshooting. |
| **Manage plugins**, **Browse channels** | Buzz's plugin settings, and the community's open channels to preview or join. |

### Plugins we no longer use

EL Hub replaces **Vertical Int Setup** (`enrichlayer.setup`), and the old
EL Hub (`el.hub`) is replaced by this one. If either is still installed, EL Hub
shows it as **No longer used: remove it**. Buzz does not let a plugin remove
another plugin, so **Remove** opens that plugin in **Manage plugins**. There,
choose **⋯ (More actions) → Delete**, then **Delete plugin**. Without
**Remove**, go to **Settings → Plugins → Manage plugins**, open the plugin and
do the same.

**Team status.** EL Hub publishes your install states to your Buzz community
as a kind 30315 event with `d` = `enrichlayer.hub/status`. The report holds
plugin IDs, installed or not, the first 12 characters of the installed
revision digest, whether your Buzz found an update and which plugins we no
longer use are still installed (`retired`, only when there are any), nothing
else. EL Hub reports itself too, so its update state shows like any team
plugin; a report from an older EL Hub that did not list itself counts EL Hub
as not reported and lowers nobody's status. The **Team status** table on the EL Hub page loads by itself and lists
each person with a **Status** and plain-text **Details**. Status counts team
plugins only: **Up to date**, **Partially up to date**, **Not up to date**,
**Not installed** (no report) or **Old EL Hub**. Details name the plugins:
**Out of date**, **Not installed**, **Installed**, **Not checked for updates**,
**Remove** for a plugin we no longer use, and a quieter **Optional** line.
**Last update** says when their EL Hub last reported (exact time on hover). The
table updates row by row as reports arrive, without reloading.
**Old EL Hub** means their EL Hub came from the archived repository and never updates: delete EL Hub and add it again from `main`.
Team status lists people only: bots and agents are left out. The CLI and the
`hub_get_team_status` agent tool keep the detailed groups (missing, out of date,
remove, no report) for the team plugins, list optional plugins separately, and give
each person the same status and Details wording as the table.
Admins can hide agents that Buzz doesn't mark as agents (Team status → Hide agents).

Update information comes from your own Buzz update checker, so EL Hub needs
no extra access. It shows **Up to date** only after a recent check found
nothing newer for a plugin installed from Git. Folder installs and Buzz
versions without the checker show the update status as unknown, as do all
plugins when update checks are turned off. Buzz does not tell plugins about
update checks turned off for a single plugin, so that plugin can show as up
to date. When a plugin is out of date, choose **Update** (or **Update all**) to
open Buzz's update review and confirm it there. If Buzz refuses the request,
EL Hub asks it to check again and tries once more; if Buzz still refuses, EL Hub
opens the plugin in **Settings → Plugins** so you can choose **Update** there.
**Diagnostics** shows what happened on the last try. Reports from older EL Hub versions show
that the update status was not reported. Select **Check for updates** next to
the installed count to ask Buzz to check now.

A plugin installed from a tag such as `v1.0.0`, another branch or another
repository never gets updates, because Buzz checks the source it was installed
from. It counts as **Pinned to an old version**: remove it and install it again
from `main`. An empty **Branch or tag** (Buzz shows **Repository default**)
follows `main`. Buzz currently tells plugins only the kind of source, not the
branch or tag, so EL Hub cannot spot a pin yet: a plugin installed from a tag
shows **Up to date**. Check **Settings → Plugins** if in doubt.

Already using a **Recommended by** source in **Manage plugins**? Keep it.
The plugin IDs are the same.

## Team report from the command line

The same Team status, without opening Buzz. Run it with the key of a community
member, set the way the `buzz` CLI expects:

| Variable | Value |
| --- | --- |
| `BUZZ_RELAY_URL` | Your community's relay (`https://`, `wss://` or a bare host) |
| `BUZZ_PRIVATE_KEY` | A member's key, hex or `nsec` |
| `BUZZ_AUTH_TAG` | Optional. The NIP-OA auth tag JSON, for an agent key |

```sh
npm install
node hub/report.mjs                 # grouped summary
node hub/report.mjs --json          # machine-readable, for agents
node hub/report.mjs --needs-action  # leave out people who are all set
```

It lists people with no report (EL Hub not installed or never opened), missing
plugins, out-of-date or pinned plugins, plugins to remove, and plugins it could not check, with
each person's report age. Bots and agents are excluded. An agent can run it to
answer “who hasn't installed the EL Hub plugins?”. It reads only and exits
with a non-zero code and a message if the relay or the key is refused.

Ask any Buzz agent: “who hasn't installed the EL Hub plugins?” EL Hub adds the
`hub_get_team_status` agent tool, which returns the same report from chat, without
a checkout or keys.

## Install one plugin

To install directly, use the [Git steps above](#install-el-hub) with a different
folder, or leave **Folder** blank to see all nine. With a local checkout, choose
**Browse** and select the folder containing `manifest.json` and `plugin.js`.
Use **Update and reload** for a folder install.

## Choose a folder

| Plugin | Folder | What to try | Access and prerequisites |
| --- | --- | --- | --- |
| **Annotations** | [`annotations`](annotations) | Select text or lines of code in a message, add a comment and reply with a link back to the selection. | No additional host grants. The quote and comment are visible to people in the thread. |
| **Enrich Layer theme** | [`el-buzz-theme`](el-buzz-theme) | Open Enrich Layer theme to try the dark palette, customize focus and status colors or change sidebar icons. | No additional host grants. Preferences stay on the device. |
| **Linear** | [`linear`](linear) | Preview issue links, search issues, read comments and move cards on a board. | Your own Linear key. Requests go to Linear. Buzz asks for network access and permission to run the optional credential helper. Moving a card changes the issue in Linear. |
| **Linear (web)** | [`linear-web`](linear-web) | Optional, macOS only. Use the Linear website in Buzz with an **In Buzz** sidebar listing the Buzz messages about the issue on screen. See [Linear (web)](#linear-web). | No additional host grants. Uses Buzz's embedded browser; your Linear sign-in stays in Buzz's browser storage. Reads messages only and never posts. |
| **Coding controls** | [`coding`](coding) | Answer questions, approve or deny permission requests and track a coding agent's plan inside a thread. | A compatible agent that publishes Buzz question or permission artifacts. The plugin doesn't start an agent. Decisions are sent to the thread. |
| **Reviews** | [`review`](review) | Open a compatible review thread, inspect a diff, comment on lines and send a signed verdict. | Local diffs require a checkout, file access and Git or Jujutsu (`jj`). No review service is trusted by default. Comments and verdicts go to the relay. |
| **EL Hub** | [`hub`](hub) | Install and update the team plugins, check readiness, see team status and browse channels. | No host grants. Each installation requires your review. Publishes your plugin install states to the community (see Team status). |
| **Operator** | [`deck`](deck) | Open Operator to monitor agents and dispatch work. | Runs [local programs](deck/manifest.json) with your access. Requires team services and Tools. Factory message actions require the managed edition. |
| **Provision** | [`provision`](provision) | Create team agent identities for the signed-in owner. | **Buzz’s access dialog omits native access.** This plugin can list agents, create identities and change agent types through native Buzz commands. Enable only if you trust it and need these actions. |

## Linear (web)

An optional, separate plugin (folder `linear-web`, page **Linear (web)**) that
shows the real linear.app website inside Buzz. It does not replace **Linear**,
which stays a team plugin; install both if you like. On the right, an
**In Buzz** sidebar follows the issue on screen and lists the Buzz messages
that mention it, grouped by channel; select one to read and reply in its
thread, or **Open in Buzz** to jump to it. On other pages it shows an
issue-key box and the issues recently talked about in Buzz. The plugin never
posts anything itself.

Limits:

- **macOS only.** Elsewhere, or on a Buzz without the embedded browser, the
  page offers **Open Linear in your browser** instead.
- **Sign in with Linear's email code.** Google sign-in and pop-up windows are
  blocked in the embedded view, and SAML or passkey sign-in may fail too.
- Links that open a new tab do nothing in the view. Copy them, or use the
  address bar.
- Buzz draws its own browser bar (back, forward, reload and address) above the
  website.
- The sidebar searches the 25 most recently active channels you can read, so
  older or unindexed messages can be missed.

## Connect Linear

Open Linear in Buzz and enter your personal API key. Use the native helper
to keep credentials in macOS Keychain or Linux Secret Service. Without the
helper, the optional direct connection saves the key unencrypted in Buzz's
WebView storage. Use it only on a trusted device.

To install the helper, download or clone this release and review the script
for your platform. From the checkout, run one command.

| Platform | Prerequisites | Command |
| --- | --- | --- |
| macOS | Xcode Command Line Tools | `sh helpers/linear-credentials/install.sh` |
| Linux | Python 3, `secret-tool` and an unlocked Secret Service | `sh helpers/linear-credentials-linux/install.sh` |

Both scripts install `enrichlayer-linear-credentials` in `~/.local/bin` by
default. Make sure Buzz can find the executable and review its process grant.
Confirm that the connection form names your native credential store before
saving the key. Never put a key in a checkout, conversation or bug report.

## Checks and licenses

Run `npm install`, then `node --test plugins.test.mjs hub/*.test.mjs shared/*.test.mjs` with
Node.js 22 or later to check the entry points, public access defaults, the
team report and the shared styles. Every plugin embeds the same component
stylesheet from `shared/buzz-components.css`: edit that file, then run
`npm run sync` to update the copies; `npm run sync:check` fails if any copy is stale. The plugin folders themselves need no package installation or
build; only the command-line report uses `nostr-tools`.

Enrich Layer's code is [MIT licensed](LICENSE). Third-party notices are
included in the plugins. Inter is distributed under the
[SIL Open Font License](el-buzz-theme/Inter-OFL.txt). The theme can use a
locally installed Retron 2000 font. No Retron font file is distributed.
