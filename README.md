# Buzz plugins

Five independent plugins for [Buzz 1.0](https://github.com/block/buzz-app).
Install only the ones you want. No build, GitHub account or Enrich Layer
membership is required.

## Install one plugin

1. Open **Settings → Plugins → Manage plugins → Add** in Buzz and choose Git.
2. Enter the values below. Change the folder to choose a different plugin.
3. Choose **Find plugins**, review the requested access and select
   **Install plugin** with **Enable plugin** on.

| Field | Value |
| --- | --- |
| Repository | `https://github.com/enrichlayer/buzz-plugins.git` |
| Branch or tag | `v1.0.0` |
| Folder | `annotations` |

The tag selects this release. To follow new versions, use `main` and check
for updates in Buzz. If you have a checkout, choose **Add from folder → Browse**
and select the individual folder containing `manifest.json` and `plugin.js`.
Use **Update and reload** for a folder install.

Already using the team distribution? Keep your current source. These plugins
use the same IDs and device settings. The two editions aren't intended to run
side by side.

## Choose a folder

| Folder | What to try | Access and prerequisites |
| --- | --- | --- |
| [`annotations`](annotations) | Select text or lines of code in a message, add a comment and reply with a link back to the selection. | No additional host grants. The quote and comment are visible to people in the thread. |
| [`el-buzz-theme`](el-buzz-theme) | Open Appearance to try the dark palette, customize focus and status colors or change sidebar icons. | No additional host grants. Preferences stay on the device. |
| [`linear`](linear) | Preview issue links, search issues, read comments and move cards on a board. | Your own Linear key. Requests go to Linear. Buzz asks for network access and permission to run the optional credential helper. Moving a card changes the issue in Linear. |
| [`coding`](coding) | Answer questions, approve or deny permission requests and track a coding agent's plan inside a thread. | A compatible agent that publishes Buzz question or permission artifacts. The plugin doesn't start an agent. Decisions are sent to the thread. |
| [`review`](review) | Open a compatible review thread, inspect a diff, comment on lines and send a signed verdict. | Local diffs require a checkout, file access and Git or Jujutsu (`jj`). No review service is trusted by default. Comments and verdicts go to the relay. |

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
