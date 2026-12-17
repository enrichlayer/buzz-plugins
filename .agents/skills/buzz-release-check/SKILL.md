---
name: buzz-release-check
description: Check a new Buzz release against what Enrich Layer's team plugins (enrichlayer/buzz-plugins) use in Buzz. Use when a new Buzz stable or preview release appears (block/buzz-app tag vX.Y.Z or vX.Y.Z-preview.N), before telling the team to upgrade Buzz, or when asked "will this Buzz update break our plugins". Reports Safe, Needs a plugin change before the team upgrades, or Breaks now, with evidence at both tags.
---

# Buzz Release Check

Why: Buzz 1.0.16 started to validate kind 30315 on the desktop and silently refused EL Hub's Team status reports. The
refused reports filled Buzz's outbox until one teammate could not send messages
([postmortem](../../../docs/postmortems/2026-12-16-status-reports-filled-outbox.md)). Nobody had checked that release
against what our plugins send. Run this for every new Buzz release, stable or preview, before the team is on it.

The inventory to check against is [docs/buzz-surface.md](../../../docs/buzz-surface.md).

## Standing rules

- Read Buzz at its tags, never at `main`.
- Write only what the source shows. Mark everything else `unverified`.
- This skill changes no plugin. A needed plugin change is a follow-up task, shipped to Bleeding edge first
  (`buzz-plugins-release` skill).

## a. Find the versions

What the team runs:

- **Ask the team** which Buzz version and platform each person runs (EL Hub no longer reports it).
- **EL Hub's Diagnostics on a Bleeding edge machine:** "Sends Buzz refused" records refusals with the Buzz version.
- **`team/buzz-versions.json`** on `origin/main`: the Buzz versions this repository builds buzzodz for.

```sh
git fetch origin && git show origin/main:team/buzz-versions.json
```

The new release(s), in the local clone of block/buzz-app:

```sh
cd ~/code/buzz-main && git fetch --tags origin
git tag -l 'v*' 'desktop-v*' --sort=-creatordate | head -15
gh release list -R block/buzz-app --limit 10
```

Releases 1.0.16 and 1.0.17 are tagged only `desktop-v…`; later ones have both, on the same commit. Set `OLD` to the
oldest Buzz the team runs (or the last tag already checked) and `NEW` to the release being checked:

```sh
OLD=v1.0.19 NEW=v1.0.20-preview.6
```

## b. Diff the plugin-facing files

```sh
FILES="src-tauri/src/relay/validation.rs src-tauri/src/relay.rs browser-host/relay-broker.mjs browser-host/user-status.mjs
  src/features/relay/outbox.ts src/features/relay/messages.ts src/features/relay/native.ts src/features/relay/session.ts
  src/features/relay/contracts.ts src/features/relay/store.ts src/features/relay/events.ts src/features/relay/budget.ts
  src/features/relay/service.ts src/features/relay/channel-kinds.ts
  src/features/conversation/contracts.ts src/features/conversation/service.tsx
  src/features/host/service.ts src/app/services.ts src/features/plugin-ui/service.tsx
  src/features/pages/service.ts src/features/panels/service.ts src/features/navigation/controller.ts
  src/features/settings/service.ts src/features/notifications/service.ts
  src/features/channel-navigation/sidebar-sections-service.ts src/features/agents/service.ts
  src/plugins/installer.ts src/buzz-mcp/client.ts
  crates/plugin-manager/src/main.rs crates/plugin-manager/src/automatic.rs crates/plugin-manager/src/managed.rs
  crates/plugin-manager/src/imports.rs crates/plugin-manager/src/lib.rs crates/agent-controller/src/app_agent.rs
  src-tauri/capabilities/default.json src-tauri/build.rs src-tauri/src/app_agents.rs
  docs/plugins.md docs/managed-plugins.md docs/plugin-authoring-guide.md
  src/shared/design-system/tokens/registry.ts"
git diff --stat $OLD $NEW -- $FILES
git log --oneline $OLD..$NEW -- $FILES
git diff $OLD $NEW -- $FILES > /tmp/buzz-$NEW.diff
```

Also diff the Buzz markup plugins select (section 4 of the inventory: `ChannelBody.tsx`, `ChannelTimeline.tsx`,
`MessageRow.tsx`, `App.tsx`, `focus-navigation.ts`, `Channels.module.css`, `SidebarGroupIcon.tsx`, `Button.tsx`,
`components.css`, `AppearanceSettings.tsx`, `buzz-links.ts`, `deep-links.ts`, `attachment-source.ts`) and check that
each attribute still exists at `NEW`:

```sh
for m in data-message-id data-channel-timeline data-message-action-anchor data-panel-dock data-panel-resize \
  data-sidebar-group-icon data-button-shape buzz-button data-color-mode; do
  echo "$m: $(git grep -lF -- "$m" $NEW -- src ':!*.test.*' | wc -l) files"; done
```

A path missing at `NEW` was moved or deleted: find where it went (`git log --oneline --diff-filter=DR $OLD..$NEW --
<path>`) and use the new path from here on.

Read every removed or changed line in the diff, not only the stat. For each change, note whether a plugin uses that
function, type, kind, string or line.

## c. Walk the inventory

Go through [docs/buzz-surface.md](../../../docs/buzz-surface.md) row by row against the diff.

**Sent kinds (section 1).** For each kind a plugin sends, re-read its arm at `NEW` and check one real payload from our
source, tag by tag:

```sh
git show $NEW:src-tauri/src/relay/validation.rs | grep -n 'fn validate_event_at' -A160
git show $NEW:src/features/relay/native.ts | grep -n 'nativeWriteKinds' -A25
git show $NEW:browser-host/relay-broker.mjs | grep -n 'writeKinds' -A20
```

- The kind is still in `nativeWriteKinds` (else `outbox.supports` turns false and `send` throws).
- Its arm in `validate_event_at` accepts our tags and content. A kind with no arm falls to `_ =>` and is refused.
- The sizes still fit (`MESSAGE_CONTENT_BYTES`, `OUTBOX_INPUT_MAX_BYTES`, `ARTIFACT_CONTENT_BYTES`).

**The send contract test.** `test/buzz-validation.mjs` ports these rules, and `test/send-contract.test.mjs` (in
`npm test`) runs every send our plugins make, built by their own code, through the port, at every Buzz version in
`BUZZ_VALIDATION` (1.0.12 to the newest preview: the team runs all of them). Each entry names a tag, its rule set
(`RULE_SETS`: only where the rules for our kinds differ) and the sha256 of the file holding its checks. On every
release:

```sh
git show $NEW:src-tauri/src/relay/validation.rs | shasum -a 256   # compare with the newest entry in BUZZ_VALIDATION
LAST=v1.0.20-preview.10   # the newest tag in BUZZ_VALIDATION
git diff $LAST $NEW -- src-tauri/src/relay/validation.rs src-tauri/src/relay.rs src/features/relay/outbox.ts \
  src/features/relay/native.ts src/features/relay/messages.ts src/features/relay/membership.ts src/features/relay/budget.ts
```

- Same hash and no change the port relies on (the outbox's write kinds and the tags it adds, Buzz's message builders):
  add `NEW` with its hash and the newest rule set to `BUZZ_VALIDATION`.
- Otherwise read `validation.rs` at `NEW` against the port, rule by rule for every kind our plugins send. A change
  to those rules is a new rule set in `RULE_SETS`, chosen in `validateEventAt`, with the function and tag in its
  comment; a change elsewhere in the file keeps the rule set. Add `NEW` with its hash. Keep every older tag the team
  still runs (ask the team which Buzz each person runs); drop one only once nobody runs it.
- Run `npm test -- test`. A send `NEW` refuses goes into the verdict below. It goes into `KNOWN_REFUSED` (with the
  rule sets that refuse it) only with the reason it cannot fill the outbox; the table only shrinks otherwise.

Worked example (the check that broke EL Hub): EL Hub 2.1 and earlier sent kind 30315 with tags
`[["d","enrichlayer.hub/status"]]` and JSON content. At `desktop-v1.0.16` and later, `validate_event_at` sends 30315 to
`valid_status` (`validation.rs:151` at v1.0.19). That sets `has_general` only for a d tag equal to `general`, and
`if !has_general { return false; }` (`validation.rs:613`) refuses everything else with "Status rejected". The JSON is
also over `STATUS_TEXT_LIMIT` (100 UTF-16 units, :21). Before 1.0.16 the desktop let 30315 through unchecked
(`git show v1.0.15:src-tauri/src/relay.rs`, line 484: kinds in a passthrough arm). Commit `143ea39a3` added the check.

**Read kinds (section 2).** The kind still exists, the filter keys plugins use still exist in `ReadFilter`
(`src/features/relay/events.ts`), and nothing now hides those events from reads.

**Services (section 3).** Each member still exists with the same parameters. Watch positional parameters
(`messages.reply` has 10; Coding passes the 9th) and members read through `reflect.get` (no type error warns).
Typecheck against the new Buzz types when a matching `@buzz/author` archive exists (`vendor/`); else read the types.

**Internals (section 4).** Markers and classes still exist; Tauri commands still exist and are allowed;
custom properties still defined. Check the core tokens:

```sh
git worktree add /tmp/buzz-$NEW $NEW
node scripts/buzz-core-tokens.mjs /tmp/buzz-$NEW && git diff --stat shared/buzz-core-tokens.json
git checkout -- shared/buzz-core-tokens.json   # unless updating the list is the intended change
git worktree remove /tmp/buzz-$NEW
```

**Limits (section 5).** `MAX_PENDING`, size limits and `valid_program` (`crates/plugin-manager/src/lib.rs`) are
unchanged or still above what we send. `hub/updater.sh` must stay at most 1024 bytes.

## d. Check silent updates

EL Hub updates plugins on macOS by running buzzodz (`hub/updater.sh`, `hub/src/silent-updates.ts`).

1. **Command and output.** In the `crates/plugin-manager/src/main.rs` and `automatic.rs` diff, check `plugin managed
   --apply`, `BUZZ_MANAGED_PLUGINS`, the lines `Updated|Installed <name> (<id>) at <rev>`,
   `<id>  installed, current|installed, update available|installed from another source|not installed`, and
   `Could not apply managed plugin <id>:`. EL Hub parses exactly these (`hub/src/approve.ts` `parseApplyOutput`,
   `hub/src/silent-updates.ts` near `parseApplyOutput(result?.output`). Also check `managed.rs` `FILE_NAME`, the app
   data folder in `lib.rs` (`xyz.block.buzz.desktop`) and the signature domain (`buzz-managed-plugins-v2`).
2. **A buzzodz build for the new version.**

   ```sh
   git show origin/main:team/buzz-versions.json
   gh release list -R enrichlayer/buzz-plugins --limit 15 | grep buzzodz
   gh run list -R enrichlayer/buzz-plugins --workflow buzzodz.yml --limit 5
   ```

   The hourly `buzzodz` workflow builds the newest stable and at most 3 newer previews. A version without its own build
   uses the newest older one (`fallbackBuzzodzVersion`); if that refuses the newer Buzz's data (exit 70), the person
   gets no silent update until their build is published, and Update in EL Hub is the path.
3. **Platforms.** Silent updates run only on macOS with Buzz 1.0.14 or later. Linux and Windows press Update.

## e. Look for new Buzz features

- Bundled features that now do what a plugin does (as Buzz's bundled link previews replaced el-unfurl's page cards):
  `git diff --stat $OLD $NEW -- src/bundled/` and new folders under `src/bundled/`. Compare with section 6 of the
  inventory.
- New plugin APIs worth adopting: read the diff of `docs/plugin-authoring-guide.md`, `docs/plugins.md`,
  `src/features/conversation/service.tsx`, `src/features/host/service.ts` and `src/app/services.ts`. Note an API that
  removes one of our internals (section 4) or a workaround.

## f. Report the verdict

One of:

- **Safe:** nothing a plugin uses changed in a way that breaks it.
- **Needs a plugin change before the team upgrades:** something breaks or misbehaves on `NEW`; nobody is on it yet.
- **Breaks now:** teammates already run `NEW`, or Buzz's updater has offered it.

```markdown
## Buzz <NEW> release check (against <OLD>)

Verdict: Safe | Needs a plugin change before the team upgrades | Breaks now

| Finding | Plugin | Evidence at <OLD> | Evidence at <NEW> | Effect | Who is affected |
| --- | --- | --- | --- | --- | --- |
| e.g. kind 30315 now needs d `general` | hub | validation.rs:<line> (passthrough) | validation.rs:<line> `valid_status` | reports refused, outbox fills | everyone on <NEW>, all platforms |

Silent updates: buzzodz-v<NEW> published | missing (fallback <version>) ; command/output changed: yes | no
New Buzz features that overlap or help: …
Follow-up tasks: <task, plugin, owner>, each shipped to Bleeding edge first.
Not checked on a real Buzz: <list>.
```

Name the Buzz version people run that is affected, and their platform. A send that Buzz refuses must also be checked
for harm: does the plugin retry it, leave it in the outbox, or send it in the background (AGENTS.md, Sending events
through Buzz)?

When a plugin's use of Buzz changed, or Buzz moved something the inventory names, update
[docs/buzz-surface.md](../../../docs/buzz-surface.md) (paths and line numbers at `NEW`, its "Checked at" line) in the
same change as the report or the fix.

## g. Say what this check is not

This is a comparison of source at two tags. It does not run Buzz. Say plainly in the report what was not run on a real
Buzz: for example "No event was sent from Buzz <NEW>; the refusal is read from validation.rs, not observed". The relay
server's own checks are not in block/buzz-app and are not covered. Where it matters, ask someone on the new Buzz to try
the affected action and check Buzz's outbox (the `buzz-plugins-postmortem` skill shows how to read it).
