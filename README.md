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

   Type the repository address exactly as shown, ending in `.git`: Buzz
   remembers it as written, and EL Hub's own installs and updates use this form.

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
needs action, one at a time: missing team plugins are installed, team plugins
with an update are updated (as with **Update**, below) and plugins we no longer
use are removed. It never uninstalls a plugin the team still uses. Each step opens
Buzz's own review, and EL Hub shows where it is (**Step 2 of 5**). Cancel a
review or choose **Stop** to stop; choose **Set me up** again later to carry on.
For a removal, Buzz opens the plugin in **Manage plugins**: choose **⋯ → Delete**,
then **Delete plugin**, and EL Hub moves on by itself (or choose **Continue**).
A stopped or finished result clears itself once a plugin's state changes, or
choose **Dismiss**.

**Installed from the archived repo, a tag or a local folder?** See
[Switch an existing installation to public main](#switch-an-existing-installation-to-public-main)
before deleting a copy.

To install a single plugin instead, choose **Install** beside it in EL Hub. If Buzz opens a prefilled Git form, keep the values and
select **Find**. Read the [access and prerequisites](#choose-a-folder), review
Buzz’s prompt, then select **Install plugin**. Return to EL Hub and repeat.
Each install needs your approval.

Grafana Alerts is optional. EL Hub counts the ten required plugins in **Set me up**, reminders and team status. Individual Buzz users can install any plugin separately. For **Unknown**, check
**Manage plugins** before reinstalling.

The EL Hub page has these parts, top to bottom:

| Part | What it does |
| --- | --- |
| **Plugins** | **Team plugins**: each plugin with its state (**Not installed**, **Update available**, **Up to date**, or a dashed **Not checked** when Buzz has not checked it for updates), then **Install** or **Update** when one applies, then **⋯ → Uninstall** for an installed plugin (a plain **Uninstall** button on Buzz versions without the host menu). Uninstall opens the plugin in **Settings → Plugins**; choose **⋯ → Delete** there, and the row turns back to **Install** once it is gone. States come from EL Hub's own version check (each plugin's announced version against the versions EL Hub ships with), not from Buzz's checker. **Check for updates** runs the silent updater now (macOS) and shows when EL Hub last read the team policy; **Update all** appears when two or more plugins are out of date. |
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
longer use are still installed (`retired`, only when there are any) and when
the UTC day your mobile app last registered for notifications (`mobile`, see below)
and whether your Linear key worked at your last Linear check (`linear`, see below),
nothing else. EL Hub reports itself too, so its update state shows like any team
plugin; a report from an older EL Hub that did not list itself counts EL Hub
as not reported and lowers nobody's status. The **Team status** table on the EL Hub page loads by itself and lists
each person with a **Status**, **Mobile**, **Linear** and plain-text **Details**. Status counts team
plugins only: **Up to date**, **Partially up to date**, **Not up to date**,
**Not installed** (no report) or **Old EL Hub**. Details name the plugins:
**Out of date**, **Not installed**, **Installed**, **Not checked for updates**,
**Remove** for a plugin we no longer use.
**Last update** says when their EL Hub last reported (exact time on hover). The
table updates row by row as reports arrive, without reloading.

Team status is a tight list, one line per person. In a narrow window each row
shows avatar, name, the Status chip, a phone glyph for **Mobile** and a striped
disc for **Linear** (quiet when unknown, amber when the Linear check is failing
or there is no key; hover or a screen reader says, for example, **Mobile: Yes**
or **Linear: Check failing**) and the last update. Click the row, or press
Enter or Space on it, to show Mobile, Linear and Details in a compact block
under it (at phone width the last update moves there too). The wide table keeps
every cell on one line, with Details cut short (the full text on hover); click a
name to show Details whole. **Expand all** / **Collapse all** sits beside the
note above the table. Open rows stay open for the rest of the session (nothing
is saved).

**Mobile** says **Yes** when that person has used the Buzz mobile app with
notifications on in this community at least once, or a quiet **—** when
nothing is known, which is not a no. It never says when: no date or age shows
in the cell, its hover text, the line under the table, `hub_get_team_status`
(`mobile: true` or `"unknown"`) or `hub/report.mjs`, which have no columns and
keep it as a Details line: **Mobile: yes (has used the Buzz mobile app with
notifications on)**. In a narrow window an expanded row labels the
cell **Mobile:**. Turning notifications off also counts as a registration,
so it does not say whether notifications are on now. Their own EL Hub
finds this out by reading their own notification registrations (kind 30350,
which the relay shows only to them) and adds the day to their report
(`mobile.seenAt`, rounded down to the start of the UTC day, never the time of
day), which older EL Hubs read to show the column; current EL Hubs show only
Yes. EL Hub keeps the day after the registration
expires, so it also shows people who used the app once. It cannot tell
whether the app is still installed, or iPhone from Android. It shows **—**,
rather than "no", for someone who never turned notifications on in the mobile
app, whose EL Hub is not installed, is older or has not been opened since, or
whose EL Hub could not read their registrations. It does not change the Status
or the counts. On your own EL Hub, **Diagnostics** shows what the last read
returned (**mobile push leases**: how many, the exact newest time, whether one
is unexpired, or the error) and the exact time it keeps.

**Linear** says whether that person's Linear API key worked at their last
Linear check: **Connected** (a key is saved and Linear's live check
succeeded), **Check failing** (a key is saved, but Linear refused it or could
not be reached), **No key** (Linear is installed, but no key is saved), or a
quiet **—** when nothing is known, which is not a no: they have not opened
Linear's issue list since updating EL Hub, or their EL Hub is not installed or
is older than 1.1.0. Hover text gives the UTC day of that check. The Linear
plugin records each live check in the window (the same record Readiness reads);
their own EL Hub keeps the latest result on that device and adds it to their
report as `linear: { state, checkedAt }` (`connected`, `failing` or `no-key`,
and the start of the check's UTC day), never the key, the workspace or the
error. It is left out while Linear is not installed (Status already says so),
and only a change of state publishes a new report. `hub_get_team_status` gives
`linear` (the state or `"unknown"`) and `linearCheckedOn`; `hub/report.mjs` and
the agent's Details lines say, for example, **Linear: connected, last checked
2026-12-03**. In a narrow window the cell is labelled **Linear:**. It does not
change the Status or the counts.
**Old EL Hub** means only that their status report uses an old format: an old
EL Hub, most likely the retired `el.hub`, which is a different plugin ID. The
current EL Hub then installs beside it with one Buzz review and nothing to
delete: **Settings → Plugins → Manage plugins → Add**, use
`github.com/enrichlayer/buzz-plugins` on `main`, folder `hub`. Only if Buzz
says EL Hub is already installed: **Settings → Plugins → EL Hub → ⋯ → Delete**,
then add it again the same way.
Team status lists people only: bots and agents are left out. The CLI and the
`hub_get_team_status` agent tool keep the detailed groups (missing, out of date,
remove, no report) for the team plugins, and give
each person the same status and Details wording as the table.
Native Buzz agents are identified by their agent records or owner attestations.
After admitting a standalone bot or service, use the same command for its
initial profile and every edit. Run `npm ci` and supply `BUZZ_RELAY_URL`,
`BUZZ_AGENT_PUBKEY` and the matching bot's `BUZZ_PRIVATE_KEY` through the
integration's environment.

```sh
node scripts/bot-profile.mjs --name "Build reporter"
node scripts/bot-profile.mjs --about "Reports build results"
```

The command merges the supplied fields, enforces the NIP-24 boolean
`"bot": true`, and verifies the signed profile on the relay. Run it without
arguments to repair an existing named profile. Buzz CLI's `users set-profile`
can drop this flag. EL Hub watches for identity and membership changes and
excludes marked keys from the table and totals.
For legacy unmarked identities, admins can use Team status → Hide agents.

### Versions

Every plugin has its own semantic version (`v1.0.0`), raised with
`npm run bump -- <folder> patch|minor|major` only when its own shipped files
change, once per push to `main`. [VERSIONING.md](VERSIONING.md) is the rule,
including the frozen integer kept for EL Hubs from before the reset to 1.0.0.
Each plugin announces its version when Buzz starts it, and EL Hub compares it
with the latest it knows (its own table, written at EL Hub's own release, or a
newer one in teammates' reports), whatever branch or tag a plugin was
installed from: the latest version is **Up to date**, a lower one is **Update
available**, and a plugin that announces no version is code from before
version numbers and shows **Old version**. On a Mac the silent updater
moves it to `main` like any other update: Buzz's team policy compares the
repository address, commit and folder, never the branch or tag an install
followed. Only an install from another address (an SSH address, another
repository) is not moved; its row says so and gives the route (below).
Team status uses the same versions, for example **Out of date: Linear
(v1.0.0, latest v1.1.0)**.

Each plugin version is tagged `<folder>/v<version>` (`npm run release:tag`).
Tags only record what shipped: always install from `main`, never from a tag.
Off a Mac, Buzz's own update check follows the recorded branch or tag, so a
tag install there does not move.

### Silent updates (macOS)

On a Mac, EL Hub keeps the team plugins at the versions the team policy pins,
with no prompt and no click. Buzz's own update checker is off for every team
plugin (`"updates": { "defaultEnabled": false }` in each manifest), so Buzz
never shows its own update notice for them. EL Hub runs the steps below about
15 seconds after it starts and whenever someone chooses **Check for updates**,
**Update** or **Update all**. Every 5 minutes it downloads the policy alone
and goes on only when the policy changed or a team plugin's installed
revision is no longer the one its last run left, or that run left a team
plugin behind for a reason that can heal. A plugin the updater `Could not
apply` (for example a commit pushed seconds before), or an installed team
plugin missing from its list, is tried again at every check for the first half
hour, then every 30 minutes. `buzzodz` prints no separate marker for an update
Buzz holds for review: a held one and one left behind by a race both read
`installed, update available`. So such a plugin is tried again three times (the
next check, the one after, then 30 minutes later); still behind after that, EL
Hub takes it as held for review and stops retrying (its *needs your OK*
notice is unchanged). A new policy or a new installed revision starts afresh.
Until a run applies, every
check is a full run, so a newly published updater or policy is picked up
within 5 minutes with no restart. The toolbar shows when EL Hub last checked,
or when its last attempt failed and why (**Last check failed 3 min ago: could
not reach GitHub**). One run at a time; a run
reuses what it already verified while EL Hub runs (the policy's signature is
checked again only when the policy changed). A run:

1. reads the running Buzz version through Tauri’s app API (also shown in Diagnostics on macOS, Windows and Linux, regardless of install location)
   and the machine type (`uname -m`);
2. fetches `SHA256SUMS` and `SHA256SUMS.sig` from the release
   `buzzodz-v<Buzz version>`, and the policy `managed-plugins.json` and
   `managed-plugins.json.sig` from the release `managed-policy`, and checks both
   signatures against the public key built into EL Hub
   (`2372a688…cb2b3b`);
3. starts its declared updater ([`hub/updater.sh`](hub/updater.sh), shown in
   full in Buzz's access review) with those SHA-256 values. The updater
   downloads the same files into `~/Library/Application Support/enrichlayer.hub/`,
   refuses any whose SHA-256 differs, runs
   `buzzodz plugin managed --apply` against that copy of the policy, then
   writes the policy into Buzz's app data folder (temporary file, then
   rename). It never replaces another organization's policy there. One run at
   a time.

`buzzodz` is Buzz's own plugin CLI, built by
[a workflow here](.github/workflows/buzzodz.yml) from the matching
`block/buzz-app` tag with our policy signer compiled in, so Buzz's own code
applies the update under Buzz's lock. Buzz still leaves an update that adds or
changes a plugin's host access, or changes its publisher, for you to review,
and never touches a plugin installed from a folder. The policy installs nothing
by itself: installing stays with you, through EL Hub or Buzz's recommendations.

**Our one change to buzzodz.** Our `buzzodz` differs from upstream by exactly
one patch,
[`buzzodz/patches/managed-updates-may-narrow-access.patch`](buzzodz/patches/managed-updates-may-narrow-access.patch)
(only `crates/plugin-manager/src/automatic.rs`, with its tests). Upstream
applies a pinned automatic update only when the plugin's host access is
unchanged. So when EL Hub v21 dropped a command it no longer needed
(`buzz-version`), the update to it was held for review on every Mac running
v19 or v20, and `--apply` only said `update available`, which left teammates
stuck on the old version without knowing it. With the patch, an update from
the same publisher whose only change to host access is fewer commands also
applies:

- `commands` may lose entries. Every command left must equal an installed
  command exactly (`id`, `program`, `args`, `artifact`, `maxInputBytes`,
  `maxOutputBytes`), after Buzz fills in defaults (a command's
  `maxOutputBytes`). Each installed command can match only once, and order
  does not matter. A changed or dropped field inside a command counts as a
  change, not a removal, because dropping a pin or a limit can widen access.
- Every other host field must stay exactly the same: `processes`,
  `networkOrigins`, every true/false grant, the agent lists,
  `federatedIdentity`, `fileWrites`, `privateFolders`, and any field a later
  Buzz adds. Dropping a process or an origin, or turning a grant off, is held
  for review like any other change: we have not traced what an empty
  `networkOrigins` or a missing process means at run time, and EL Hub does not
  need it.

Anything else is still held for review, as upstream does: a new command, a
changed one, any other change to host access (even alongside a dropped
command), two commands with the same `id` in either version (Buzz runs the
first match, so dropping one could run another program under that id), or a
different publisher.

Why fewer commands means less access: Buzz runs a plugin's host command only
through `plugin_host_run_command` (`src-tauri/src/host_command.rs`, lines
204-219 at v1.0.11 and v1.0.12-preview.3, 200-215 at v1.0.12-preview.4). It
reads the grants of the plugin's installed revision (`host_grants` and
`current_artifact` in `crates/plugin-manager/src/lib.rs`: lines 1690 and 1707
at v1.0.11 and preview.3, 1813 at preview.4; a revision other than the
installed one is refused), looks the requested id up in `commands`, and
answers `Command is not declared` and runs nothing when it is not there. A
plugin only chooses the id; the program, arguments and artifact come from the
installed manifest. A missing `host` is `HostGrants::default()`, which has no
commands; there is no wildcard or fallback.

The buzzodz workflow, before it builds each Buzz tag, hashes the upstream
source that this argument rests on (`scripts/buzzodz-grants.mjs`: the grant
types from `HostGrants` through `ProcessArtifactSibling`, `effective_grants`,
`host_grants`, `current_artifact`, `Manifest::validate`'s host command checks
(which reject a duplicate command id), `plugin_host_run_command`, and every
line in `src-tauri/src` and `crates/plugin-manager/src` (`*.rs`) that calls
`host_grants(` or reads `.commands`, sorted with its file name, so a new call
site or a second dispatcher changes the hash) and stops unless the script
prints that the hash is in
[`buzzodz/reviewed-grants.txt`](buzzodz/reviewed-grants.txt), which a person
fills in after re-reading that source at the new tag. The list is keyed by
hash; a later Buzz tag with an already reviewed hash builds without a new
line. Then it pins the patch's SHA-256, applies it with `git apply` (no
fuzz), runs the crate's automatic-update tests and checks that all of the
patch's tests ran, before it builds, and checks that the binary's
architecture matches the target. If the hash is new or the patch does not
apply, that tag's build fails and nothing unreviewed or unpatched is
published. The fix steps are in the workflow header.

What the hash does not cover: Rust outside those two folders, the
TypeScript front end, code that reaches the command list without the text
`host_grants(` or `.commands` (for example by destructuring `HostGrants` or
through a macro), and the helpers `validate` calls (`valid_id`,
`valid_program`, `valid_artifact`). A change there that lets a plugin run a
command its installed manifest does not declare (or that reads fewer commands
as more access) would not stop the build, so a person reading a new Buzz
release should look for one.

A policy pin can already move a plugin to an older version silently when its
host access is equal (Buzz compares pins, not version numbers). With the
patch, it can also move silently to an older version that has fewer
commands. Either way it takes a policy signed with our key, so this is the
same kind of change as before.

The policy workflow's host-change check (`team/host-changes.json`) still asks
for an acknowledgement for any host change, narrowing included.

When the update lands, the running Buzz reloads the plugin within about a
second (an open EL Hub page reloads too) and its row shows **Up to date**.
EL Hub announces it with its own notification, **Team plugins updated:
Linear, Operator**, once per run that moved something, and says nothing when
nothing changed. When a person is needed, it notifies (at most once a day per
plugin; clicking it opens EL Hub):

- **Linear needs your OK: open EL Hub and choose Update, then approve it in
  Buzz's review** only when the run's own `buzzodz` output says Buzz left the
  update for review (the plugin's host access was added to or changed, or its publisher
  changed; our buzzodz applies an update whose only access change is fewer
  commands, see **Our one change to buzzodz** above) and the run installed our policy. A plugin
  EL Hub sees as behind for another reason (say, a newer version the policy
  does not pin yet) is never sent there.
- **An update for Linear is waiting for your approval: open EL Hub and choose
  Update** when this Buzz version has no `buzzodz` release (see below).
- **Linear not updated: …** when EL Hub could not read the Buzz version.

Failures EL Hub retries by itself (GitHub unreachable, an update file that
fails its signature check, an updater that stopped) do not notify: the row, the page header and the toolbar each
say what happened and that there is nothing to do. **Diagnostics** has the
details (**silent updates**).

On Windows and Linux EL Hub does not install updates by itself. The row says:
*EL Hub installs team plugin updates by itself on macOS only. Choose Update:
Buzz opens its review, and you approve <plugin> once.* (see **Manual update**
below).

**Supported Buzz versions.** Silent updates work on a Buzz version that has a
`buzzodz-v<version>` release: the versions in
[`team/buzz-versions.json`](team/buzz-versions.json), and older ones trimmed
from it, whose releases stay. A Buzz without one (a new preview not built yet,
an old or unknown version, or Buzz built from source, which reports `1.0.1`) is
fully usable, for as long as someone stays on it: every out-of-date plugin
updates through **Update** (see **Manual update**). EL Hub shows an
informational notice above the plugin list: *Automatic updates can't run on
this Buzz version (1.0.1). Everything else works: choose Update on a plugin that
is out of date and approve it in Buzz.* It ends with *To get them back
(optional), install a supported Buzz such as 1.0.11 from
github.com/block/buzz-app/releases/latest, or the latest preview from
github.com/block/buzz-app/releases* (plain text: Buzz gives plugins no safe
way to open a web address), or, on a new preview, *They come
back by themselves once EL Hub's updater for this preview is published* (no
time is promised). Its status report says so too, and
**Team status** flags the person (**Automatic updates off on this Buzz (1.0.1);
they update with Update in EL Hub.**, and
*N on an unsupported Buzz* in the header). The supported versions come from
`buzz-versions.json` on the `managed-policy` release, written by the buzzodz
workflow (`{ supported, stable }`, versions with a published release; `stable`
is the newest stable one, never a preview).

New Buzz releases, **stable and preview**, are picked up automatically.
Buzz's own updater puts people on the preview channel, and `block/buzz-app`
publishes a new `-preview.N` most days at about 10:15 UTC. Every hour (and at
10:25 and 10:45 UTC) the [buzzodz workflow](.github/workflows/buzzodz.yml)
lists `block/buzz-app`'s published, non-draft releases and builds, signs and
publishes `buzzodz-v<version>` for each *wanted* one newer than the newest
version `team/buzz-versions.json` lists, then adds each one whose release is
out (has `SHA256SUMS.sig`) to it on `main`; a version that failed does not hold
back the others. The rule ([`scripts/buzz-versions.mjs`](scripts/buzz-versions.mjs)):

- **Wanted:** the newest stable release (a plain `vX.Y.Z` tag) and the 3 newest
  previews (`vX.Y.Z-…` tags) newer than it. Only versions newer than every
  listed one are built, so an older release nobody runs any more is never
  backfilled.
- **Kept in the list:** the 2 newest stable versions and the 3 newest previews
  newer than the newest of them. When a stable release ships, the previews
  before it drop out. The list bounds what the workflow looks after (at most 5
  versions): a trimmed version is no longer checked or rebuilt, but its release
  is never deleted, so anyone still on it keeps silent updates.

**Only incomplete releases are built.** A push that changes the workflow or
`team/buzz-versions.json`, and every hourly run, check each listed (or new)
version's release and build it only when it is not complete
(`releaseProblems` in [`scripts/buzz-versions.mjs`](scripts/buzz-versions.mjs)):
no release yet; a binary, `SHA256SUMS`, `SHA256SUMS.sig` or `RECIPE` missing;
`SHA256SUMS` not signed by the current signer; a binary whose SHA-256 differs
from `SHA256SUMS` (a publish that stopped halfway); or a `RECIPE` other than the
current one. `RECIPE`'s first word is the SHA-256 of what decides the binary
(`recipeHash`): the build job's `runs-on` label and its `source` and `compile`
steps without their `id` and `name`, each `run` script reduced to its command
lines (blank and comment-only lines dropped), as JSON with sorted keys. So
changing a command, `uses`, `with`, `env` or `working-directory` in those steps,
or the runner label, rebuilds every listed version once; comments, key order,
ids, names, other steps and GitHub's updates to the runner image rebuild
nothing. Its other lines name the run and commit that built the binaries and
are not compared. A complete release is never re-uploaded, so its hashes stay
put and no Mac downloads it again; a push or hourly run with nothing missing
runs no macOS job. To rebuild anyway, run the workflow by hand with
**rebuild** (every Mac then downloads the new binaries). To test detection,
run it by hand with **detect**.

A failed build or publish is tried again by later runs. Hourly and detect
runs skip a version whose build or publish failed in 3 runs of the last 24
hours, with a warning in the run's annotations and summary, so a tag that never
builds costs at most 6 macOS jobs a day; pushes and manual runs always try. A
new version still failing when a newer one is recorded is not tried again.

Only one buzzodz run goes at a time, whatever started it: runs write the same
releases. GitHub keeps one more waiting and replaces it with any newer one.
That loses nothing for a push or hourly run, since every run works out what
to build from the releases (a push run does not look for new Buzz releases;
the next hourly run does), but a replaced manual run with **versions** or
**rebuild** has to be started again.

Only the build jobs need macOS: 2 per Buzz version (one per architecture), at
most 4 at a time, so with one run at a time the workflow stays within the
GitHub Free plan's 5 concurrent macOS jobs and leaves one for `managed-policy`
(whose own runs also go one at a time). Each build job proves its binary
accepts our signer by running it against the published signed team policy
(checked first with our own script; no policy signed by the current key, no
build: see *Rotating the signing key* below), so no job that runs a freshly
built binary holds the signing key. Publishing
(hashing, signing `SHA256SUMS`, uploading) runs on Linux and runs no binary.

Releases are created at `main`, not at the run's commit: GitHub refuses
(HTTP 403, *Resource not accessible by integration*) to let `GITHUB_TOKEN`
create a tag at a commit whose `.github/workflows` differ from the default
branch's, which is what happens when `main` moves on with a workflow change
while a run is in flight. `RECIPE` records the run and commit that built the
current binaries.

The updater writes the policy into Buzz's app data folder before it runs
`buzzodz`, so Buzz never compares freshly updated plugins with an older
policy. (In the other order Buzz briefly offered the older version back.)

**Risk.** Every push to `main` is a release: CI signs a policy pinning every
plugin to what `main` now holds, without anyone approving the run, and every Mac
running EL Hub installs it within about 5 minutes (EL Hub's policy check), with
no review in Buzz as long as the code asks for no new host access. Anyone who can
push to `main` (or read the signing key) can therefore ship plugin code to the
whole team. A signature never expires, so an older signed policy can roll
people back to older pins. The private key is in Vault at
`secret/buzz-plugins/managed-plugins-signing-key` and in the secret
`BUZZ_MANAGED_PLUGINS_SIGNING_KEY` of the GitHub environment `plugin-signing`,
which only `main` can deploy to. The public key is the Actions
variable `BUZZ_MANAGED_PLUGINS_SIGNER` and `SILENT_SIGNER` in
`hub/plugin.js`.

**Rotating the signing key.** CI cannot do this alone: each buzzodz build job
proves its new binary has our signer compiled in by running it against the
policy published on the `managed-policy` release, which must therefore be
signed by the new key; and the managed-policy workflow only publishes a policy
that its `buzzodz` (`TOOL_VERSION`), built with the old signer, accepts. Neither
workflow can go first, so one policy is signed and uploaded by hand:

1. Generate the new key. Store the private key in Vault at
   `secret/buzz-plugins/managed-plugins-signing-key` and in the
   `BUZZ_MANAGED_PLUGINS_SIGNING_KEY` secret of the `plugin-signing`
   environment; set the Actions variable `BUZZ_MANAGED_PLUGINS_SIGNER` and
   `SILENT_SIGNER` in `hub/plugin.js` to the new public key (`sign-sums`
   refuses to sign while they differ) and push. The managed-policy run for
   that push fails; that is expected.
2. On an up-to-date `main`, sign the policy with the new key and upload it
   (the one manual upload that breaks the deadlock):
   ```sh
   node scripts/managed-policy.mjs pin team/managed-plugins.json /tmp/managed-plugins.json
   BUZZ_MANAGED_PLUGINS_SIGNER=<new public key> BUZZ_MANAGED_PLUGINS_SIGNING_KEY=<new private key> \
     node scripts/managed-policy.mjs sign-policy /tmp/managed-plugins.json
   gh release upload managed-policy /tmp/managed-plugins.json /tmp/managed-plugins.json.sig --clobber
   ```
3. Run the buzzodz workflow by hand. Every listed release now fails the
   completeness check (its `SHA256SUMS.sig` is by the old key), so all are
   rebuilt with the new signer and re-signed.
4. Make sure `TOOL_VERSION` in
   [`managed-policy.yml`](.github/workflows/managed-policy.yml) names a version
   rebuilt in step 3 (or run buzzodz by hand with `versions` set to it), then
   run the managed-policy workflow: CI signs and publishes the policy again.

Macs keep ignoring policies signed by the new key until their EL Hub has the
new `SILENT_SIGNER`.

The policy template is [`team/managed-plugins.json`](team/managed-plugins.json):
version 2, every team plugin, `update: "automatic"`, installs left as
recommendations, EL Hub listed last (its own update reloads it and ends the run;
the new EL Hub's first run finishes the rest). Its `commit` values are
placeholders: on every push to `main`, [a workflow](.github/workflows/managed-policy.yml)
sets each entry's commit to the last commit on that `main` that changed the
plugin's folder (the same files as `main`, so pins never lag it, and a plugin
nobody changed is not reinstalled), checks the result, signs the exact bytes with `buzzodz plugin sign-policy`, checks the
result with `buzzodz plugin managed` (signed, nothing ignored) and publishes
both files on the `managed-policy` release. New Buzz versions, stable and
preview, are added to [`team/buzz-versions.json`](team/buzz-versions.json) by
the hourly buzzodz run (above).

**Host access changes cost everyone a review.** Buzz applies an automatic
update only when the plugin's effective `host` block (commands, processes,
network origins and the rest, with Buzz's defaults filled in) is exactly the
one installed and the publisher is unchanged; anything else, including a
removed grant, waits in **Settings → Plugins → <plugin> → Review update** on
every Mac. So the same workflow, and `npm run release:tag`, run
`node scripts/managed-policy.mjs host-check` (also `npm run host:check`): it
compares each plugin's `host` block with the one at the commit the published
policy pins and fails, saying that this release will need every teammate to
approve once, unless [`team/host-changes.json`](team/host-changes.json) lists
the change: `{"plugin": "enrichlayer.hub", "version": 25}`, the plugin's new
version from `shared/versions.json` (an entry counts only for versions newer
than the pinned one). When you add one, tell the team to approve the update
once.

### Updates

On a Mac, **Update** and **Update all** first run the silent updater and are
done when every chosen plugin is up to date. If Buzz itself lists an update for
the plugin (someone turned Buzz's checks back on for it), EL Hub opens Buzz's
update review with Buzz's own token, as before.

#### Manual update

When a plugin is still behind after that, **Update** is the manual fallback:
one click in EL Hub, then one approval in Buzz, with nothing to uninstall.
EL Hub downloads the team policy from the `managed-policy` release at that
moment, checks its signature, and asks Buzz to install the plugin at the
commit that policy pins (`pluginInstaller.requestInstall`, the same call
**Install** uses). Buzz opens its own review with an **Update** button; check
the access it lists and approve. It never uses Buzz's local copy of the policy
and never installs an unpinned version: if the policy cannot be downloaded or
its signature does not check out, it opens nothing and says so. Each row says
in one sentence why the plugin did not update by itself:

| State | The row says |
|---|---|
| Its access changed | *Linear asks for different access, so Buzz does not update it by itself. Choose Update: Buzz opens its review, and you approve Linear once.* |
| No updater for this Buzz | *Automatic updates can't run on this Buzz version (1.0.1). Choose Update: …* |
| Windows or Linux | *EL Hub installs team plugin updates by itself on macOS only. Choose Update: …* |
| Another Buzz copy | *EL Hub's automatic updates reach only the main Buzz app, not this copy of Buzz. Choose Update: …* (the updater reported the update, but this Buzz's own installed version did not change) |

If Buzz still cannot take the request after about 10 seconds, the note says
*Buzz did not open its review: it may already have a review open, or it is
still loading its plugins. Finish or close any open review, then choose Update
again.*

Buzz offers its **Update** only when the address EL Hub sends is the one it
recorded for the plugin, written the same way (`.git` counts), and it does not
tell plugins that address. EL Hub therefore sends one of the two spellings of
the policy's address, always with the pinned commit: with `.git` (what EL Hub's
**Install** and the updater record), except for EL Hub itself on a Buzz the
updater has not applied to, which was usually added by hand without `.git`. When
the spelling does not match, Buzz's review says the plugin is *already
installed from …; remove it first* and offers only Cancel; EL Hub cannot tell
that from a Cancel, so after any cancel the note says *Update cancelled in
Buzz. If Buzz said it is already installed from another address, choose Update
again: EL Hub then asks with the other address.* and the next press uses the
other spelling. Once the updater has applied the team policy on this Buzz
(remembered across restarts), every plugin, EL Hub included, starts with `.git`. The
spelling that worked is remembered for the next update, and a single Cancel
does not change it: the note then says *Update cancelled in Buzz. Choose Update
to try again; …* and only a second cancel in a row moves to the other spelling.
Only when both were
cancelled in a row (within 30 minutes) does the note suggest, for a plugin the
updater held under the policy Buzz has now, **Settings → Plugins → <plugin> →
Review update** (it ignores `.git`), and otherwise **⋯ → Delete**,
then **Install** (for EL Hub itself: add it again as above), after one more
try; the next press starts over, so a real Cancel never fixes a spelling.
After Buzz answers that it updated a plugin, EL Hub looks for the new version
for up to about 10 seconds before saying the review left it as it was.

**Update all**
opens one review per plugin, EL Hub last: approving EL Hub's own update
reloads EL Hub with the new version. In **Set me up**, an update step counts as
done only when the installed version really changed; a cancelled review stops
the run like any other cancel, and Set me up's message repeats the row's note. The page header and notifications say the same
(*open EL Hub and choose Update*). A failed run EL Hub retries by itself, a
version the policy does not pin yet and another organization's policy open
nothing and say what is happening.

Buzz's policy moves an install only when its recorded address is the policy's
(same scheme, user, host, port and path; an SSH and an HTTPS address of one
repository differ). When `buzzodz` reports a team plugin *installed from
another source*, the row says: *Installed from a different address, so EL
Hub's automatic updates skip it. It keeps working.* To update it from that
address: **Settings → Plugins → <plugin> → Check for updates**, then
**Update**. To have EL Hub update it instead: **⋯ → Delete**, then **Install**
in EL Hub. A plugin installed from a folder gets only the Delete, then Install
route (a folder has no update source). Buzz refuses a review from the team's
address for such a plugin, so EL Hub's **Update** cannot help there. When
adding a plugin by hand, use the full address
`https://github.com/enrichlayer/buzz-plugins.git`: Buzz compares addresses as
written. An install from `https://github.com/enrichlayer/buzz-plugins` (no
`.git`) still updates through **Update**, on the second press at most (see
above); any other spelling gets no review from **Update**.

A `Could not apply …` line from the updater is a failure, not a held update:
the row asks to send **Diagnostics** and **Update** still offers Buzz's review;
instead of "needs your OK", a notification at most once a day per plugin says
*EL Hub's updater could not install <plugin>. Open EL Hub and choose Update,
then approve it in Buzz.* Failures that do not heal by
themselves (the updater refused its arguments, Buzz's app data folder cannot be
written, an unknown Mac model) likewise ask for **Diagnostics** and notify once
a day, instead of saying there is nothing to do.
**Diagnostics** shows what happened on the last try.
Reports from older EL Hub versions show that the update status was not reported.

### Switch an existing installation to public main

Buzz checks the source recorded for each plugin ID. **Already installed** or
**Installed from a different source** can mean a folder copy is in use. Its
**Update** reloads that folder. A check with zero updates can still leave you
on an older release. The archived repository and pinned tags such as `v1.0.0`
cannot follow public `main`.

If your team manages the plugin under **Recommended by**, keep that source.
Choose **Review update** when offered and check the pinned tag, commit, folder
and requested access. For a manual migration, switch one plugin at a time.

1. In **Settings → Plugins → Manage plugins**, open the plugin and check its
   ID and source. For a developer folder, compare `manifest.json` and
   `plugin.js` with the [public folder](#choose-a-folder) and save local work.
2. Choose **⋯ → Delete** and read the removal dialog. Deletion removes the
   installed copy and rollback history. Save any local data you need before
   confirming **Delete plugin**.
3. Follow the [Git install steps](#install-el-hub) with `main` and the matching
   folder. Review the source and requested access, then select **Install plugin**.
4. Verify the source and enabled state in the plugin details. In EL Hub, select
   **Check for updates** before moving to the next plugin.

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
| **Grafana Alerts** | [`alerts`](alerts) | Optional incident queue and acknowledgement cards. | Requires private channel membership. Reads incidents in Buzz and sends a thread reply as you when clicked. |
| **Enrich** | [`enrich`](enrich) | Optional. Look up a person by LinkedIn URL, username or email with your own Enrich Layer API key; keeps a history of lookups, shows what the team looked up and reuses it, and lets your Buzz agent enrich contacts. | Network access to `https://api.enrichlayer.com` only. The key and your history stay on this Mac; each lookup is shared with your Buzz community. |
| **Standups** | [`standups`](standups) | Daily updates, check-outs and member status. | Runs the read-only enrichlayer-standups helper for Vertical Int. |
| **el-unfurl** | [`unfurl`](unfurl) | Preview links in conversations: X posts, and the title, description and image of any public web page. | Opening a conversation with a link makes Buzz fetch that page's title and image from the site, without cookies; the site (or X) sees your IP address. Review the [three HTTPS origins and the public page and image reads](unfurl/manifest.json). |
| **Linear** | [`linear`](linear) | Preview issue links, search issues, read comments and move cards on a board. Issues open in Buzz's side panel beside the list or board; **Linear · For you** in Buzz's sidebar lists your issues that changed since you last caught up: each with its status, title and age, a summary of what is new, moved or updated (hover a row for the issue ID and the change), the five newest and a row to the rest, and **Mark all as seen** in its header. | Your own Linear key. Requests go to Linear. Buzz asks for network access and permission to run the optional credential helper. Moving a card changes the issue in Linear. |
| **Coding controls** | [`coding`](coding) | Answer questions, approve or deny permission requests and track a coding agent's plan inside a thread. | A compatible agent that publishes Buzz question or permission artifacts. The plugin doesn't start an agent. Decisions are sent to the thread. |
| **Reviews** | [`review`](review) | Open a compatible review thread, inspect a diff, comment on lines and send a signed verdict. | Local diffs require a checkout, file access and Git or Jujutsu (`jj`). No review service is trusted by default. Native comments and verdicts go to the relay. The optional [review provider helper](docs/review-providers.md) reads hosted code and posts to explicitly enabled MRs and PRs. |
| **EL Hub** | [`hub`](hub) | Install and update the team plugins, check readiness, see team status and browse channels. | Each installation requires your review. Publishes your plugin install states, when your mobile app last registered for notifications and whether your Linear key worked at your last check, to the community (see Team status). On macOS, reads the Buzz version, fetches from GitHub releases and runs its updater, which applies signed team updates without review (see [Silent updates](#silent-updates-macos)). |
| **Operator** | [`deck`](deck) | Open Operator to monitor agents and dispatch work. | Runs [local programs](deck/manifest.json) with your access. Requires team services and Tools. Factory message actions require the managed edition. |
| **Provision** | [`provision`](provision) | Create team agent identities for the signed-in owner. | **Buzz’s access dialog omits native access.** This plugin can list agents, create identities and change agent types through native Buzz commands. Enable only if you trust it and need these actions. |

### el-unfurl post cards

The card is drawn with Buzz's own design tokens (`--radius-container`, `--border-standard`, `--affordance-subtle`, `--text-subtle`, `--space-*`, `--surface-inset`, `--bg-media-glass` and the motion tokens), so it follows Buzz's light and dark palettes: a rounded card with a muted `x.com` source row, the author in bold with the handle muted, the post text, and images attached to the bottom edge with a play mark on video stills.

A post you have seen before paints its card in the first frame when a chat opens: el-unfurl keeps up to 200 posts (author, handle, text and image sizes; no tokens) in Buzz's local storage under `enrichlayer.unfurl.posts.v1`, at most 100,000 characters, least recently used first; a post not checked for 30 days is dropped when Buzz starts. It asks X about a stored post at most once a day, in the background, and keeps the card when X does not answer. A new post shows a placeholder card with quiet skeleton lines (static with reduced motion) until X answers; a post that does not exist folds away. Image boxes take their size from the post data before the image arrives, and images are kept in the Cache API (`enrichlayer.unfurl.media.v1`, one 100 MB budget for X photos, page images and icons together, counted with the downscaled sizes; past it the least recently viewed images leave first while their posts stay, and an image leaves with its post) so they show again without a download. An image stays in that cache only while a saved post shows it: when local storage is blocked or full, el-unfurl keeps posts in memory and caches no images for the session, leftovers are removed once per start, and a cache that takes over a second to answer is turned off for the session. An image that fails to load leaves the card and is tried again the next time the post is shown.

### el-unfurl page cards

Any other https link in a sent message gets a card in the same style: the site's icon, its name and then the real host name (`The Verge · theverge.com`; only the host when the page names none or names the host), so a page cannot pass itself off as another site, the page title in bold (two lines at most), its description muted (three lines at most) and the page's image. A large landscape image sits full width at the bottom; a small or square one becomes a square thumbnail on the trailing edge; a YouTube still is shown full width with the same quiet play mark as an X video. A page that names no title gets no card. X posts keep their own card, and any other plugin's preview (for example Linear issues) wins over this one, because Buzz draws one card per link and this card registers last in order.

Privacy: opening a conversation with a link makes Buzz fetch that page's title, description, image and icon from the site, without cookies. The site sees your IP address. Buzz reads only the page's head and hands el-unfurl the named fields, never the page itself; it refuses plain http, other ports, localhost and private, shared or reserved addresses, and el-unfurl also refuses IP literals and local names such as `.local` or `.internal`, on every redirect. Tracking parameters (`utm_*`, `fbclid`, `gclid`, `si` and similar) and fragments are dropped before asking. A card is read only once it is on screen. Links that act when opened or carry a secret are never previewed, nor are links that redirect to one: a path segment such as `signin`, `reset`, `verify`, `confirm`, `unsubscribe`, `magic-link`, `invite` or `activate` (`login`, `oauth`, `callback` and `magic` count only when the link also has a query string, so pages such as Wikipedia's OAuth article still preview), or a query key such as `code`, `key`, `sig`, `jwt`, `auth`, `session`, `X-Amz-*` or `X-Goog-*`, or one that contains `token`, `secret`, `signature`, `password` or `api_key` or ends with `otp`. A long host is cut from its start, so its real domain stays visible; the tooltip shows all of it. Images are shown only when their header names a size of at most 16 megapixels (icons: 1 megapixel); an image of unknown size is not shown. Where Buzz can decode and re-encode images (`createImageBitmap` and a canvas), el-unfurl keeps only a smaller copy: the longest side at most 1,000 pixels for page images and X photos and 128 for icons, never enlarged, as WebP (JPEG where WebP cannot be written; PNG for icons). That copy is what the card shows and what goes in the image cache, and its size counts against the cache cap. An animation under 1 MB is kept as it is; a larger one keeps its first frame. Without those APIs the checked original is used, as before. Image bytes live on disk, not in memory: a card reads them from the image cache when it appears and lets go of them when it leaves the screen, and only cards shown at the same time share one read. With the image cache off, each card downloads its image again, within the same limits.

Pages are cached like posts, with the same rules: up to 200 pages under `enrichlayer.unfurl.pages.v1`, at most 100,000 characters, least recently used first, dropped after 30 days without a check, read again at most once a day in the background, and kept when a refresh fails. A page without a title is remembered for an hour. Common sites (X, YouTube, GitHub, Stack Overflow and Stack Exchange, Wikipedia, Google Docs and Drive, Linear, LinkedIn, Reddit, Medium, Notion and Figma, with their subdomains) get a small mark built into the plugin, so their icon is never downloaded and nothing the page declares replaces it. Every other site's icon is kept per host, shared by all its pages, under `enrichlayer.unfurl.icons.v1`: the icon the page names, or, when Buzz cannot read it (Buzz reads PNG, JPEG, GIF, WebP and AVIF, not `.ico` or SVG), the site's `/apple-touch-icon.png`, then `/favicon.png`, with the same limits. A page refresh does not download it again: a host's icon is checked at most every 30 days, and kept when that check fails; a host with no icon is asked again at most once a day, and its cards show a globe. A known host's icon shows in the card's first frame. Icons do not expire; at most 500 hosts and 5 MB of icons are kept, the least recently viewed hosts leaving first. Images and icons share the post image cache and its single 100 MB budget, from which icons leave only when nothing else is left; like post images, they stay there only while a saved page or host record shows them. This needs Buzz's `host.publicPages` and `host.publicImages` grants, so this release asks every teammate to approve the update once.

## Parked

Linear (web), an embedded linear.app view, is parked on the `parked/linear-web` branch: the embedded view cannot use password managers or passkeys.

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

Once connected, the page shows nothing about the connection. The key's
controls sit at the bottom of **View**: where the key is stored, **Move to
Keychain** (or Secret Service) when the helper is installed and the key is not
in it yet, and **Remove key**. A notice appears only when something is wrong:
Linear refused the key (**Enter a new key** removes it and shows the form) or
cannot be reached (**Try again**).

### Team boards and hidden lanes

The page has one toolbar row: a search field (results update as you type; **×** clears
the search and goes back to the board), **List / Board**, and **View**. **View**
holds **Include closed**, the lanes you have hidden and, on the board, how to move
cards. **Jump to lane** sits at the end of the board's caption line.

The menu beside the **Linear** title picks the board: **My issues** (your assigned
issues, the default) or any team your key can see, named with the prefix of its
issue IDs, such as **Growth · GRO**. Your own teams come first. A team
board shows all of that team's issues with its own lanes, and keeps **Include
closed**, search (within the team) and the card Move menu.

The first 100 issues show at once and the rest load by themselves, one page at a
time, while the caption says **Loading…**; the caption counts every issue loaded
(**Growth · 213 issues**) and so do the lanes. A view reads at most 1,000 issues
and then says **First 1,000 issues; search to find others.** If a later page
fails, the issues already loaded stay and the connection notice offers **Try again**.

Search is instant: each keystroke filters the issues already on this device (the
view and your other saved views) by ID (`GRO-1449` or `1449`), title, labels, project
and assignee, ignoring case and accents, and marks the matching text. About 300 ms
after you stop typing (at once on Enter) it also asks Linear, so a brand-new issue
is found: Linear's results that are not already shown appear in place as a **More
from Linear** group at the end of the list (a lane at the end of the board), with **Searching Linear…** while it runs and **Couldn't reach Linear;
showing saved issues** if it fails. On **My issues**, whose search covers the whole
workspace, start the search with a team's key and a colon (`GRO: utm`, any case) to
keep it to that team, all assignees (a team board already searches only its team,
so there `GRO:` is plain text): the key becomes a tag in the field (**Growth · GRO**) and the caption reads
**Results for “utm” in Growth**. Backspace at the start of the text, or the tag's
**×**, removes it; an unknown key stays plain text.

The page keeps a saved copy of up to five views (My issues and the team boards
you open, 1,000 issues each, least recently used dropped first) on this device and
paints it at once, then reads Linear again. A sync reads only the issues changed
since the last one (one small request) and updates the saved views: every 10 seconds
while the Linear page is visible, at once when it regains focus, with every Linear
search (so an issue created seconds ago is found before Linear's search index has
it), and every 3 minutes otherwise while Buzz runs. New issues appear in their lane or
group, briefly marked; closed, moved, unassigned and archived issues drop out. Every
30 minutes a view is read in full, which also drops deleted issues. It waits while offline and backs off when
Linear rate limits. The caption says how fresh the view is (**Growth · 307 issues ·
updated 2 min ago**, or **Syncing…**). Removing or replacing the Linear key deletes
the saved copy.

**Ask agent** is a button after **View** wherever this Buzz runs one of your agents.
It is off for you until you first click it: that click turns it on (remembered for you
on this device) and opens the panel. Until then, and after **View → Turn off Ask agent**,
there is no panel and the agent tools `linear_create_issue`, `linear_add_comment`,
`linear_current_view` and `linear_list_teams` refuse and change or share nothing.

Once on, **Ask agent** opens a chat with your own agent
running in this Buzz as a tab beside issue tabs: a **Linear** thread in your DM with it
(the DM is created only when you send the first message; **Open in DM** leads there).
The chip **Viewing Growth board** or **Viewing GRO-1449** shares what you are looking
at through the read-only `linear_current_view` tool, but only with that thread and only
while the tab is open; **×** stops sharing. The agent can list teams, create issues,
comment and move issues. Every change, including **Move** (also with Ask agent off),
asks you first in a Buzz notice that starts with the team key or issue ID, says where
it was asked (**Asked in DM with …** or **Asked in #channel**) and quotes the first
300 characters of the description or comment (**… N more characters not shown**).
Descriptions and comments over 2,000 characters are refused. **Allow** is the only
yes; **Cancel**, dismissing it, no answer in two minutes, or Linear being turned off
or updated counts as Cancel. The board then refreshes. On a Buzz without the embedded
thread, **Ask agent** opens the DM instead.

Each lane's **⋯** button has **Hide lane**. Hidden lanes leave the board and
**Jump to lane**, and the same states are hidden as groups in the List view
(search results still list every match). **View** shows how many lanes are
hidden and lists them, each with **Show**, plus **Show all**; past four, the rest
wait behind **Show N more**. Hiding never changes
anything in Linear. The chosen board and each board's hidden lanes are kept on
this device under `enrichlayer.linear.board-prefs.v1`.

Empty lanes keep their full width and say **No issues**. The **Compact empty
lanes** option was removed in v1.1.0; hide a lane you do not need instead.

## Checks and licenses

Run `npm install`, then `node --test daily.test.mjs plugins.test.mjs alerts/*.test.mjs enrich/*.test.mjs hub/*.test.mjs linear/*.test.mjs shared/*.test.mjs unfurl/*.test.mjs` with
Node.js 22 or later to check the entry points, public access defaults, the
team report and the shared styles. Every plugin embeds the same component
stylesheet from the el-lander design system. Run `npm run sync` after changing any plugin. It
raises that plugin's version (and EL Hub's list of latest versions) in `shared/versions.json` and
the `VERSION` stamps. `npm run sync:check` fails if a copy or a stamp is stale. The plugin folders themselves need no package installation or
build; only the command-line report uses `nostr-tools`.

### Labeled actions

Use a native button with a visible label and a matching `data-el-action`.
Use `data-el-plugin` on the plugin root to opt into the standard controls.
EL Hub uses `install`, `update` and `refresh`. Additional icons include
`acknowledge`, `recover` and `reset`. Mark one main action with
`data-el-emphasis="primary"` when the host has no primary variant.

```html
<section data-el-plugin>
  <button type="button" data-el-button data-el-action="acknowledge" data-el-emphasis="primary">
    Acknowledge &amp; take ownership
  </button>
</section>
```

The local SVG mask follows the text color. Controls give hover, press and
keyboard focus feedback and respect reduced motion. While an action is
pending, disable the button, set `aria-busy="true"` and change the label
to describe the wait. If you use `aria-disabled` to retain focus, also
guard the event handler. Announce the result in a nearby status region.

### Updating shared styles

`shared/buzz-components.css` is generated. Make design changes in el-lander.
The adapter there binds its Button styles, tokens and icons to plugin markup.
The export includes the icon license. Buzz loads each plugin offline.

For an independent comparison, use an authorized el-lander workspace at the
revision in `shared/components-source.json`. With its locked dependencies,
run `pnpm exec tsx scripts/export-buzz-components.mts /tmp/buzz.css`.
Retrieve the exported file and run `cmp /tmp/buzz.css shared/buzz-components.css`
here. For a new release, copy the reviewed export into that path, record the
full source revision and file SHA-256 in `shared/components-source.json`, then
run `npm run sync` and `npm run sync:check`. Both commands check the pinned
digest offline before checking or writing embedded copies.

Enrich Layer's code is [MIT licensed](LICENSE). Third-party notices are
included in the plugins. Inter is distributed under the
[SIL Open Font License](el-buzz-theme/Inter-OFL.txt). The theme can use a
locally installed Retron 2000 font. No Retron font file is distributed.

### Grafana Alerts

Choose **Install** under **Optional** in EL Hub, review access in Buzz and enable
the plugin. Search Buzz for **Grafana Alerts** to see incidents needing an owner.
Open a thread and choose **Acknowledge & take ownership**, then wait for the
publisher to confirm. On mobile, reply `ack` directly to the incident.

Access depends on existing membership in the configured private channel.
The plugin verifies the community, channel and publisher together on this
device. It declares no additional host, network or credential access.
The queue covers recent Buzz history. Slack continues in parallel.

### Enrich

Choose **Install** next to **Enrich** under **Optional** in EL Hub (or install the
[`enrich`](enrich) folder directly), review its access in Buzz (one network origin,
`https://api.enrichlayer.com`) and enable it. Open **Enrich** in the sidebar.

1. Paste your Enrich Layer API key (from your Enrich Layer dashboard) and choose
   **Save key**. The **Settings** menu beside the search field replaces it (**Replace**),
   deletes it (**Remove key**) and clears the history (**Clear history**).
2. Type a LinkedIn profile URL (`linkedin.com/in/<name>`, with or without `www`,
   a trailing slash or a query string), a bare LinkedIn username or an email address,
   and press Enter or **Look up**. The person goes to the top of the history (a full-width list:
   name, title, company, LinkedIn or email, when); the full profile opens in the panel beside it:
   photo, name, headline, current companies, location and links, then About, Contact (emails with
   their type, phone numbers, social links, website), every role with dates, location and
   description, Education, Skills and career (seniority, skills, estimated salary), Certifications,
   accomplishments, Volunteering, Languages, Interests, Groups, Recommendations, Developer profile
   (GitHub), Recent activity (posts newest first, the first 5 with **Show all**), similar names and
   people also viewed, and **Data from** the date Enrich Layer recorded it. Empty sections are left
   out; long lists show their first few with **Show all**.
   A lookup saved before Enrich asked for every section is asked again once (any cached age) the
   next time it is opened or searched for, yours or a teammate's.
   Searching for someone already in your history, or someone a teammate already looked up, opens
   what is there with no new Enrich Layer request and says so quietly (**From your history** or
   **From Alice's lookup · Dec 3, 2026**). **Refresh** in the panel asks Enrich Layer for a freshly
   fetched copy (`maxAgeSeconds=0`), updates your history and shares it again; if Enrich Layer cannot
   fetch a fresh copy (409), the profile you have stays and the panel says no fresh copy is available.
   Nothing refreshes on its own.
   **Private** beside **Look up** (a lock; off by default, on until Buzz quits) keeps new lookups
   to yourself: they are saved to your history with a lock and nothing is shared. Searching still
   checks your history and the team's lookups first. Refreshing a private person keeps them private;
   **Share with team** in their panel shares them.
3. **Personal | Team** beside the search switches between your own lookups (the default; your choice
   is remembered) and everyone's: one row per person looked up, newest first, with **Looked up by**
   (the latest person's Buzz name and picture, `+2` when others looked them up too; hover for who
   and when).
4. Ask your Buzz agent to "enrich this contact jane@example.com". It checks your history, then the
   team's lookups, and answers from those with no Enrich Layer request, saying where the result came
   from (for example "from Yury's lookup on Dec 4, 2026"); only someone nobody has looked up is
   requested with your key, saved to your history and shared with the team (or kept private when you
   ask it to look someone up privately, `private: true`). Ask it for fresh or
   updated data and it does what **Refresh** does (`refresh: true`); if no fresh copy is available it
   answers with the one already there and says so. The agent gets the whole profile (the newest 20
   posts), writes a full summary by default (role, company, location, career history with dates,
   education, skills, contact details when present, notable activity) and answers follow-up
   questions from it without looking the person up again.
5. In any conversation, a message that names someone by email address or LinkedIn profile link
   (`linkedin.com/in/<name>`) gets a small **Enrich jane@acme.com** button under it, one per person,
   up to 3 (shown only once you have saved a key; addresses in code, links to other LinkedIn pages
   and your own email from your Buzz profile get none). Nothing happens until you click it: the person
   opens in Enrich's panel beside the conversation (or on the Enrich page when no panel can open there),
   at once from your history or the team's lookups, otherwise as a normal lookup saved to your history
   and shared with the team. The button then reads **Looking up…**, **Open Jane Doe**, or **Retry**
   when the lookup failed.

Every lookup except **Refresh** accepts Enrich Layer's cached profile, however old (`maxAgeSeconds` of 10 years), so
Enrich Layer answers from its cache instead of trying a live fetch; if it still has no profile to
return, the panel says so plainly. After a rate-limit answer (trial keys allow 2 lookups a
minute) Enrich waits before sending again, 1 minute at first and twice as long after each further
limit, up to 16 minutes; it never retries on its own.
Other errors show Enrich Layer's own reason under a plain title (for example **Out of Enrich
Layer credits**, **Auto top-up limit reached** or **Account suspended**). When Enrich Layer
reports what a lookup cost, the panel shows it quietly (**Used 1 credit**).

Privacy: lookups go from Buzz on your Mac straight to Enrich Layer with your own key.
Every lookup asks for every optional section (emails, phone numbers, social links, career insight,
developer profile, recent posts). The key, the history (the last
200 people, at most 1.5 million characters: over that, older lookups keep only their newest 5 posts,
then none, then the oldest lookups go; the panel says when posts were not kept) and their stored
profiles are kept in Buzz's local storage on this
Mac: not in the Keychain, not synced. **Lookups you make are shared with your Buzz community**
unless you choose **Private** (private lookups are never published, nor listed in the Team view):
each one is published through the community's relay as a replaceable event (kind 30315, one per
person looked up, so looking someone up again replaces it) with who looked them up, when, the
LinkedIn name or email and the profile **without its contact details (emails and phone numbers) and
recent posts**, which stay only in your own history (a teammate who opens it sees a note and can
**Refresh** to fetch them into their own history); a profile over Buzz's 32 KiB event limit is
shared without its long lists (similar names, people also viewed, recommendations, groups, headline
history), and if still too big as a summary. Plus a short list of your recent lookups for the Team view. Anyone who can read the
community, its agents included, can read them. The API key is never shared.
**Clear history** deletes the history on this Mac (what was shared stays); **Remove key** deletes the key.

### Daily standups

Install the `standups` folder on its own. Open **Standups** in Buzz search to
pick a joined channel for this viewer and community. A unique `team-daily`
is selected by default. The selected channel offers
**Check in**, **Check out** and **Team status** beside the main composer.
Replies and ordinary messages stay available. The form sends readable Markdown.
**Team status** opens the native conversation below a compact summary, blockers and searchable roster.
Outside Vertical Int, the first signed standup beginning with a section heading and containing Today
counts as a check-in. The last explicit check-out counts independently.
Each day follows the member’s Buzz profile time zone, falling back to the
viewer’s day. The roster reads up to 200 recent events over 27 hours and
refreshes every minute. Missing evidence is shown as **Not seen**.

Updates without issues use the full card width. Linear URLs appear as links
on the right. Enable and connect the current Linear plugin for titles, status,
bare issue keys and the issue detail panel. Standups never needs a Linear key.

[Managed recommendations](team/managed-plugins.json) pin the required plugins and optional Grafana Alerts to reviewed releases. Installation requires user review. On macOS, EL Hub
applies the pinned updates silently (see [Silent updates](#silent-updates-macos)).
The signature covers the file's exact bytes, so EL Hub never merges it into another
policy: it installs ours only where there is none or ours, and leaves another
organization's policy in place (that organization must reissue and sign its own).
The archived private catalog follower cannot manage mixed sources.

Vertical Int’s team-daily uses Control Panel’s UTC reporting day, People names
and required roster across Slack and Buzz. The local helper needs Python 3,
curl and an existing cloudflared Access login for Control Panel. Install
`helpers/standups/enrichlayer-standups` on Buzz’s executable search path.
It reads only the fixed standups endpoint, accepts no arguments, and returns
the required roster, verified keys, times and blocker excerpts. No tokens
are passed to Buzz. Without access, requirements are unavailable and posting
remains enabled. Other communities do not invoke this helper.

The current helper requires Control Panel attendance version 2. That feed
accepts top-level updates with a nonempty Today section and treats check-outs
separately. Install the matching helper when updating the plugin.
