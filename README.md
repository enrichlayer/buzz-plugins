# Buzz plugins

**Nine plugins are available on `main`** for [Buzz 1.0](https://github.com/block/buzz-app).
The `v1.0.0` tag contains the original five. If Buzz shows only five choices,
select **Back**, change **Branch or tag** to `main`, clear **Folder** and
choose **Find plugins** again.

## Install one plugin

1. Open **Settings → Plugins → Manage plugins → Add** and choose Git.
2. Enter the values below and choose **Find plugins**.
3. Select a plugin and choose **Continue**. Read its [access and prerequisites](#choose-a-folder),
   review Buzz's access dialog, then choose **Install plugin** with **Enable plugin** on.

| Field | Value |
| --- | --- |
| Repository | `https://github.com/enrichlayer/buzz-plugins.git` |
| Branch or tag | `main` |
| Folder | Leave blank to see all nine, or enter one folder below. |

No build or GitHub account is required. With a local checkout, choose
**Add from folder → Browse** and select the folder containing `manifest.json`
and `plugin.js`. Use **Update and reload** for a folder install.

## Finish a partial installation

Install **EL Hub** first to see which plugins are missing. Its **Install**
buttons open Buzz's review for each plugin from public `main`.

**Setup · Readiness** checks the other eight plugins on this computer.
**7 of 8 installed** means one is unconfirmed. Look above **Installed plugins**
for its name. For **Not installed**, use EL Hub or the Git steps above.
For **Unknown**, check **Manage plugins** first. **8 of 8 installed** means
all nine are present. Credentials and local services may still need setup.

Already using **Recommended by Vertical Int**? Keep your existing source.
The public and managed editions share plugin IDs. Use the
[private team guide](https://github.com/enrichlayer/el-buzz-plugins#install-the-team-plugins-recommended)
for pinned releases, team services and local helpers.

## Choose a folder

| Folder | What to try | Access and prerequisites |
| --- | --- | --- |
| [`annotations`](annotations) | Select text or lines of code in a message, add a comment and reply with a link back to the selection. | No additional host grants. The quote and comment are visible to people in the thread. |
| [`el-buzz-theme`](el-buzz-theme) | Open Appearance to try the dark palette, customize focus and status colors or change sidebar icons. | No additional host grants. Preferences stay on the device. |
| [`linear`](linear) | Preview issue links, search issues, read comments and move cards on a board. | Your own Linear key. Requests go to Linear. Buzz asks for network access and permission to run the optional credential helper. Moving a card changes the issue in Linear. |
| [`coding`](coding) | Answer questions, approve or deny permission requests and track a coding agent's plan inside a thread. | A compatible agent that publishes Buzz question or permission artifacts. The plugin doesn't start an agent. Decisions are sent to the thread. |
| [`review`](review) | Open a compatible review thread, inspect a diff, comment on lines and send a signed verdict. | Local diffs require a checkout, file access and Git or Jujutsu (`jj`). No review service is trusted by default. Comments and verdicts go to the relay. |
| [`hub`](hub) | Open EL Hub and install missing plugins. | Each installation requires your review. |
| [`setup`](setup) | Check readiness and browse channels. | Reads plugin status and the current community’s channel list. |
| [`deck`](deck) | Open Operator to monitor agents and dispatch work. | Runs [local programs](deck/manifest.json) with your access. Requires team services and Tools. Factory message actions require the managed edition. |
| [`provision`](provision) | Create team agent identities for the signed-in owner. | **Buzz’s access dialog omits native access.** This plugin can list agents, create identities and change agent types through native Buzz commands. Enable only if you trust it and need these actions. |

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

Run `node --test` with Node.js 22 or later to check the independent entry
points and public access defaults. No package installation is required.

Enrich Layer's code is [MIT licensed](LICENSE). Third-party notices are
included in the plugins. Inter is distributed under the
[SIL Open Font License](el-buzz-theme/Inter-OFL.txt). The theme can use a
locally installed Retron 2000 font. No Retron font file is distributed.
