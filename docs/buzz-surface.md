# What our plugins use in Buzz

Every part of Buzz (block/buzz-app) that a team plugin depends on, so that a new Buzz release can be checked against
it (`.agents/skills/buzz-release-check/SKILL.md`). Built by reading each plugin's `src/` (not `plugin.js`, not
`src/standard/`), and each Buzz path read with `git show v1.0.19:<path>` in a clone of block/buzz-app.

- **Checked at:** Buzz `v1.0.19` (Dec 17, 2026). `src-tauri/src/relay/validation.rs` is identical at
  `v1.0.20-preview.6` and `v1.0.20-preview.10`. Line numbers are at `v1.0.19`.
- **Status words:** *Passes* (the source says Buzz accepts it), *Refused* (the source says Buzz refuses it), *unverified*
  (not traced to the end, or defined outside block/buzz-app). Nothing here was run on a real Buzz.
- **Not covered:** the relay server's own checks. Its source is not in block/buzz-app.
- `el-buzz-theme` has no `src/` and does nothing (manifest: "No longer used"). `template` is not a plugin.

## Regenerating

Run from the repository root. `P` is every plugin with a `src/`.

```sh
P="alerts annotations coding deck delivery enrich hub linear provision review standups unfurl"
X="--include=*.ts --include=*.tsx --exclude-dir=standard"
# Kinds sent and read: kind constants, filters, inputs
for p in $P; do grep -rnE $X 'kind\s*[:=]\s*[0-9]|kinds\s*:\s*\[|KIND[A-Z_]*\s*=\s*[0-9]' $p/src; done
# Send paths
grep -rnE $X 'outbox|messages\.(send|edit|reply)|conversation\.publish|client\.publish' */src
# Tags of each kind 9 / 40003 input (check e-tag markers against validation.rs)
grep -rnE $X '\["e",' */src
# Session members and services
grep -rnoE $X 'session\??\.[a-zA-Z]+\??\.?[a-zA-Z]*' */src | sort -u
grep -rnE '^export const inject' */src/index.ts*
grep -rnoE $X 'reflect\.get\("[a-zA-Z]+"\)|service\(ctx, "[a-zA-Z]+"\)' */src | sort -u
grep -rhoE $X '\bui\??\.[A-Z][a-zA-Z]+|conversation\??\.ui\??\.[A-Za-z]+' */src | sort -u
# Buzz internals: DOM, markers, classes, globals, tokens (the standards baseline lists the known ones)
grep -rnE $X 'querySelector(All)?\(|\.closest\(|data-[a-z-]+|__TAURI|buzz-[a-z]+' */src
node -e 'const b=require("./shared/buzz-standards-baseline.json").plugins;for(const p in b)for(const r of ["host-dom","host-markers","host-classes","undocumented-global","tokens"])if(b[p][r])console.log(p,r,Object.keys(b[p][r]).join(" | "))'
```

Then, for each Buzz path below, `git show <tag>:<path>` and find the line again. Update this file whenever a plugin
starts to use something new in Buzz.

## 1. Event kinds our plugins send

How a send reaches Buzz's rules: `session.outbox.send` (Outbox `src/features/relay/outbox.ts:75`, `send` :102)
checks the kind against the writer's kinds (`supports` :1443, desktop list `nativeWriteKinds`
`src/features/relay/native.ts:122`), the size (:1259-1271) and `MAX_PENDING` (:1272), and keeps the event. The desktop
then signs it with `relay_sign` (`src-tauri/src/relay.rs:355`), which calls `validate_event_at`
(`src-tauri/src/relay/validation.rs:42`). A refusal there happens after `send` returned an id: the event stays in the
outbox as failed until someone dismisses it. The browser host's broker (`browser-host/relay-broker.mjs`) has the same
rules (`validMessageTemplate` :643, `validStatusTemplate` in `browser-host/user-status.mjs`, write kinds :2124, 45010
only with `artifactSupport` :2139). Before signing, the outbox adds a `client-id` tag to every input (and an `ms`
tag to a channel row such as kind 9; `outbox.ts:1340-1341`): those tags are part of what `validate_event_at` checks.

`test/send-contract.test.mjs` (in `npm test`) builds every send below with the plugin's own code and runs it through
a port of these rules (`test/buzz-validation.mjs`, read at the tags in its `BUZZ_VALIDATION`). A send it finds refused
must be listed in its `KNOWN_REFUSED`, and a send call it does not know fails it.

Older Buzz, which teammates still run (1.0.12 to the 1.0.20 previews): `validation.rs` first appears at
`v1.0.15-preview.11` (commit `143ea39a3`); in stable releases at `desktop-v1.0.16`. Before it, `validate_event` in
`src-tauri/src/relay.rs` signs kinds 9, 40003 and 30315 unchecked (`desktop-v1.0.12` :479), so every **Refused** row
below starts at those versions and nothing we send is refused only by an older Buzz. From `v1.0.16-preview.13` and
`v1.0.18-preview.1` on, a 40003 edit may also carry `thread-title`; the outbox's write kinds and the tags it adds are
the same at every tag from `desktop-v1.0.12`.

`session.messages.send/reply/edit` and `conversation.publish` build the tags in Buzz, so their events follow Buzz's own
shape. An agent tool's `client.publish` (`src/buzz-mcp/client.ts:225`) signs as the agent, not through `relay_sign`;
which checks apply there is unverified.

| # | Plugin | Kind | Tags and content | Sent from | Buzz path | Buzz's rule at v1.0.19 | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | enrich | 30315 | `["d","enrichlayer.enrich/lookup:<key>"]`, JSON profile up to 30,000 bytes | `enrich/src/team.ts:76` `lookupEvent`, sent `enrich/src/team-sync.ts:216` | outbox → `relay_sign` | `validation.rs:151` → `valid_status` (:574): only tags d, emoji, expiration, at most 3; d must be `general` (:613); content at most 100 UTF-16 units (`STATUS_TEXT_LIMIT` :21), no newline. The outbox adds a `client-id` tag to every send (`outbox.ts:1340`), so no 30315 sent through the outbox passes, whatever its d | **Refused** since 1.0.16. Sharing is on by default (`enrich/src/settings.ts` `readTeamSharing`); Enrich dismisses its failed shares and stops sharing in that community after a refusal (`team-sync.ts` `watchShare`, `clearFailedShares`, `TEAM_SHARE_REFUSED_STORAGE`) |
| 2 | enrich | 30315 | `["d","enrichlayer.enrich/lookups"]`, JSON index | `enrich/src/team.ts:89` `indexEvent`, sent `team-sync.ts:218` | outbox → `relay_sign` | same as #1 | **Refused**, as #1 |
| 3 | enrich | 30315 | `["d","enrichlayer.enrich/lookup:<key>"]`, company JSON | `enrich/src/team.ts:180` `companyLookupEvent`, sent `team-sync.ts:239` | outbox → `relay_sign` | same as #1 | **Refused**, as #1 |
| 4 | coding | 45010 | `ar`, `d`, `h`, `type`, `title`, `op=update`, `prev`, `root`, carried tags; JSON | `coding/src/questions-buzz.ts:219` (tags `questions-protocol.ts:249`) | outbox → `relay_sign` | `validation.rs:177`: `created_at` safe, content at most 256 KiB (`ARTIFACT_CONTENT_BYTES`, `crates/agent-controller/src/app_agent.rs:34`); outbox caps the whole input at 32 KiB (`OUTBOX_INPUT_MAX_BYTES`, `src/features/relay/budget.ts:1`, `outbox.ts:1269`) | Passes under 32 KiB |
| 5 | coding | 45010 | `ar`, `d`, `h`, `type`, `title`, `op=create`, `root`; JSON | `coding/src/coding-question.ts:109` (agent tool) | `client.publish`, agent key | unverified | unverified |
| 6 | coding | 9 | `["h",ch]`, `["e",root,"","reply"]`, `["t",plan]` or none, `["d",key]` | `coding/src/coding-question.ts:185`, `coding/src/plan.ts:265` (agent tool) | `client.publish`, agent key | if checked like `validation.rs:333`: one `reply` reference passes | unverified path; tags pass the desktop rule |
| 7 | coding | 40003 | `["h",ch]`, `["e",id]`, `imeta` | `coding/src/plan.ts:290` (agent tool) | `client.publish`, agent key | if checked like `validation.rs:305`: tags h, e, emoji, client-id, imeta, thread-title only; one 2-item e | unverified path; tags pass the desktop rule |
| 8 | coding | 9 | built by Buzz (reply) | `coding/src/legacy-choice.ts:171`, `coding/src/evidence-views.ts:129` | `session.messages.reply` (`src/features/relay/messages.ts:817`, 10 positional parameters; Coding passes the 9th, `mediaTargetUrl`) | `validation.rs:280` `valid_message_template` | Passes (Buzz's shape) |
| 9 | alerts | 9 | built by Buzz, content `ack` | `alerts/src/apply.ts:240` | `messages.reply` (`messages.ts:817`) | `validation.rs:280` | Passes |
| 10 | annotations | 9 | built by Buzz (reply) | `annotations/src/observer.ts:246` | `messages.reply` | `validation.rs:280` | Passes |
| 11 | standups | 9 / 40003 | built by Buzz | `standups/src/apply.ts:199-200` | `messages.send` (`messages.ts:634`), `messages.edit` (:874) | `validation.rs:280`, 40003 arm :305 | Passes |
| 12 | hub | 9 | built by Buzz | `hub/src/readiness-view.ts:74` (Setup report, a person's click) | `messages.send` | `validation.rs:280` | Passes |
| 13 | linear | 9 | built by Buzz | `linear/src/agent-panel.ts:97` | `conversation.publish` (`src/features/conversation/service.tsx:160`) | `validation.rs:280` | Passes |
| 14 | review | 9 | `["e",review,"","review"]`, `["e",conv,"","root"]` and `["e",conv,"","reply"]` (same id), `a`, `p`, `t` | `review/src/model.ts:282-303`, sent `review/src/workspace.ts:200` | outbox → `relay_sign` | `validation.rs:333-343`: e tags must be none, one `reply`, or `root` then a different `reply` | **Refused** (source reading): a `review` marker and root = reply |
| 15 | review | 9 | `["e",review,"","review"]`, optional root/reply (same id), `a`, `c`, `p`, `t` | `review/src/model.ts:323-331`, sent via `decisions.ts:91` → `workspace.ts:200` | outbox → `relay_sign` | same as #14 | **Refused** (source reading) |
| 16 | review | 9 | `["e",review,"","review"]`, optional root/reply (same id) | `review/src/model.ts:343-351`, via `decisions.ts:197` | outbox → `relay_sign` | same as #14 | **Refused** (source reading) |
| 17 | review | 9 | `["e",review,"","review"]`, `a`, `c`, `t` | `review/src/discovery.ts:272-274`, sent `review/src/thread.ts:124` | outbox → `relay_sign` | same as #14 | **Refused** (source reading) |
| 18 | review | 9 | `["e",review,"","review"]`, `["e",run,"","visual-run"]`, root/reply, `feedback-action` | `review/src/visual-review/feedback.ts:84-93`, `workspace.ts:341-346` | outbox → `relay_sign` | same as #14 | **Refused** (source reading) |
| 19 | review | 9 | `["e",bundle,"","bundle"]`, optional root/reply (same id) | `review/src/bundles.ts:58-63`, via `decisions.ts:139` | outbox → `relay_sign` | same as #14 | **Refused** (source reading) |
| 20 | review | 9 | `h`, `t`, `a`, `p`, no e | `review/src/review-open.ts:64-80`, sent `review/src/channel-tools.ts:56` | outbox → `relay_sign` | `validation.rs:280` | Passes |
| 21 | review | 9 | `["h",ch]`, `["t",marker]` | `review/src/channel-tools.ts:119` | outbox → `relay_sign` | `validation.rs:280` | Passes |

## 2. Event kinds our plugins read

Reads go through `session.read` (`src/features/relay/session.ts:4185`), `session.readRemote` (:4160),
`session.observe` (:4341) or `session.artifacts` (:4251). The filter type is `ReadFilter`
(`src/features/relay/events.ts:16`: `#<letter>` tags, `artifact`, `consistency`, `search`, `since`, `limit`).

| Plugin | Kinds | Filters | Our file | Where Buzz defines the kind |
| --- | --- | --- | --- | --- |
| alerts | 9, 40003, 5 | authors, `#h` | `alerts/src/apply.ts:282` | `src/features/relay/channel-kinds.ts:3` |
| annotations | 9, 40002 | `#h` | `annotations/src/observer.ts:229` | `channel-kinds.ts:3` |
| coding | 9, 45010 | `#h`, `#e`, `#d`, `#t`, `#type`, `artifact` current/history, `consistency: "strong"` | `coding/src/watch.ts:28-87`, `decision-feed.ts:33-64`, `questions-buzz.ts:47-228` (a question's history with `limit` 65, its message by `ids`), `plan-views.ts:216`, `coding-question.ts:68-82` (agent `client.query`) | `channel-kinds.ts:3`; 45010 `validation.rs:177` |
| deck | 9, 40002, 40008 | `#h`, ids | `deck/src/work-threads.ts:170,189` | `src/features/relay/channel-activity.ts:5` |
| enrich | 0 | authors | `enrich/src/team-sync.ts:38`, `message-links.ts:61` | profile, `validation.rs:70` |
| enrich | 30315 | `#d` `enrichlayer.enrich/lookups`, `lookup:<key>` | `enrich/src/team-sync.ts:62,81` | `validation.rs:151` (reads return only what was ever accepted) |
| hub | 30023 | authors, `#d`, `consistency: "strong"` | `hub/src/agent-standard.ts` (agent `client.query`, scoped by `client.communityOrigin`) | NIP-23 and `src/buzz-mcp/client.ts` |
| linear | 1618 | `#r` | `linear/src/issue-work.ts:90` | `src/features/repos/destinations.ts` |
| linear | 9, 40002 | `#h`, `search` | `linear/src/issue-work.ts:92,105` | `channel-kinds.ts:3`; `search` `events.ts` |
| review | 1618, 1619, 1630-1633 | ids, `#p`, `#e`, `#E` | `review/src/discovery.ts:28-396` (`constants.ts:17`) | `src/features/repos/destinations.ts` |
| review | 1, 9, 40002, 40008 | `#e`, `#h`, `#t` | `review/src/discovery.ts`, `workspace.ts:108-128`, `conversation.ts:282-312` | 9/40002/40008 `channel-kinds.ts:3`; kind 1 not a Buzz channel kind (legacy notes) |
| review | 45010 | `#h`, `#type`, `artifact: "current"`, authors | `review/src/relay-hooks.ts:28-66` | `validation.rs:177` |
| review | 40003 | `#e` | `review/src/provider-link.ts:54` | `channel-kinds.ts:3` |
| standups | 9, 40002, 40003, 5 | `#h`, authors, since | `standups/src/roster.ts:76`, `review-page.ts:178`, `own-posts.ts:177`, `today-panel.ts:146`, `sidebar.ts:144` | `channel-kinds.ts:3` |

## 3. Buzz services and methods

`inject` (each `src/index.ts`): alerts `react conversation relay pages navigation`; annotations `react relay
conversation`; coding `react relay conversation agents panels navigation`; deck `react pages panels host navigation
relay conversation`; enrich `react pages panels host relay agents conversation navigation`; hub `react pages host agents`
(`hub/src/apply.ts:20`, the rest through `reflect.get`, `hub/src/runtime.ts:35`); linear `react pages panels host relay
agents navigation conversation settingsCards`; provision `react pages navigation`; review `react pages relay host panels
navigation conversation`; standups `react conversation pages relay navigation host panels settingsCards`; unfurl
`react conversation host navigation relay settingsCards`.

| Service | Members used | Plugins | Buzz (v1.0.19) |
| --- | --- | --- | --- |
| relay | `snapshot`, `subscribe` | alerts annotations coding deck enrich linear review standups; hub and unfurl through their own wrappers (`hub/src/buzz-services.ts:20`, `unfurl/src/host.ts:121`) | `src/features/relay/service.ts:63-64`, provided :606 |
| session (relay snapshot) | `viewer` | alerts coding deck enrich hub linear review standups | `src/features/relay/session.ts:3368` (object :3350) |
| session | `read`, `readRemote`, `observe`, `thread` | read: alerts annotations coding deck enrich linear review standups; readRemote: coding enrich review; observe: coding review; thread: coding | `session.ts:4185`, `:4160`, `:4341`, `:3966` |
| session | `scope`, `relayAuthor`, `channelLifecycle` | scope: hub review standups; the rest: hub | `session.ts:3385`, `:3369`, `:4121` |
| session | `subscribeIncoming` | alerts standups | `session.ts:3413` |
| session | `media(url, size?)` | coding review standups | `session.ts:4149` |
| session | `profiles.ensure/snapshot/subscribe` | alerts coding standups | `session.ts:4100` |
| session | `channels.list/get/resolve/ensure/ensureList/subscribeList/window/subscribeWindow` | alerts coding hub linear review standups unfurl | `session.ts:4098`; type `src/features/relay/contracts.ts:337-472` |
| session | `directMessages.open` | linear | `session.ts:3581` |
| session | `agentChoices.snapshot/subscribe` | coding | `session.ts:4104` |
| session | `artifacts.sync/follow` | coding review | `session.ts:4251` |
| session | `messages.send/reply/edit` | send: hub standups; reply: alerts annotations coding; edit: standups | `session.ts:3778`; `src/features/relay/messages.ts:634`, `:817`, `:874` |
| session | `outbox.send/snapshot/subscribe/observeSend/supports` | coding enrich hub (snapshot, subscribe; supports in Diagnostics) review standups | `src/features/relay/outbox.ts:102`, `:77`, `:78`, `:81`, `:82` (impl :1443); `session.ts:4152` |
| session | `outbox.dismiss` | hub (`hub/src/outbox-watch.ts` `dismissSettled`, the outbox watch's sweep) enrich (`enrich/src/team-sync.ts:92`) coding (`coding/src/question-sends.ts` `dismissFailed`, its own failed answers) | `outbox.ts:164`, impl :1728 |
| session | `outbox.observeDismiss` | coding (`coding/src/question-sends.ts` `follow`: a dismissed answer may be given again) | `outbox.ts:178`, impl :1803 (at v1.0.20-preview.12) |
| agent tool client | `publish`, `query`, `pubkey`, `signal`; ToolContext | coding | `src/buzz-mcp/client.ts:225` (publish), context :263 (from `shared/standard/host.ts` comments) |
| conversation | `registerMessage` | alerts annotations coding deck review | `src/features/conversation/service.tsx:114`, provided :323 |
| conversation | `registerAccessory`, `registerTool` | accessory: coding enrich review; tool: coding | `service.tsx:119`, `:121` |
| conversation | `registerInline`, `registerLink`, `registerLinkPreview` | inline: linear; link: enrich unfurl; preview: review unfurl | `service.tsx:131`, `:133`, `:136` |
| conversation | `publish` | linear | `service.tsx:160` |
| conversation | `ui.Markdown`, `ui.SmallCard`, `ui.Workspace` | Markdown: standups; SmallCard: unfurl; Workspace: alerts linear standups | `service.tsx:176`, `:198`, `:209` (Workspace is optional) |
| pages | `register` (with `badge`: deck); `snapshot`, `subscribe` | register: alerts deck enrich hub linear provision review standups; snapshot/subscribe: deck | `src/features/pages/service.ts:163`, `:93`, `:94`, provided :205 |
| panels | `register`, `resolve`, `subscribe`, `requestOpen`, `ui.Workspace` | register: coding deck enrich linear; requestOpen: deck enrich linear review standups; resolve: deck review; subscribe: deck; ui: enrich linear | `src/features/panels/service.ts:188`, `:189`, `:191`, `:194`, `:183`, provided :217 |
| navigation | `open`, `snapshot` | open: alerts coding deck hub linear provision standups; snapshot: enrich | `src/features/navigation/controller.ts:93`, `:91`; provided `src/features/navigation/service.ts:94` |
| host | `request` | deck enrich hub linear review unfurl | `src/features/host/service.ts:409`, provided :582 |
| host | `requestBytes`, `readPage` | unfurl | `host/service.ts:426`, `:434` |
| host | `runCommand` | deck delivery hub (`uname -m`) standups | `host/service.ts:327` |
| host | `spawn` | deck hub (`apply-updates`) linear review unfurl (`unfurl-broker`) | `host/service.ts:330` |
| host | `resolveDirectory` | review | `host/service.ts:397` |
| host | `writeClipboardText` | enrich | `host/service.ts:462` |
| agents | `addTool` | coding enrich hub linear | `src/features/agents/service.ts:2544`, provided :1040 |
| agents | `addInstructions` | coding enrich hub linear | `agents/service.ts:2631` |
| agents | `snapshot`, `subscribe` | linear | `agents/service.ts:3139`, `:2085` |
| agents | `types` | provision (`reflect.get("agents")`, not injected) | `agents/service.ts:1116` |
| settingsCards | `register` | linear standups unfurl | `src/features/settings/service.ts:39`, provided :55 |
| notifications | `register` | hub (`hub/src/reminders.ts:14`) | `src/features/notifications/service.ts:57`, provided :150 |
| sidebarSections | `registerCard` (`reflect.get`) | standups (`standups/src/sidebar.ts:58`) | `src/features/channel-navigation/sidebar-sections-service.ts:137`, provided :195 |
| pluginInstaller | `requestInstall`, `getInstallationStatus`, `getInstallationSource`, `subscribeInstallationStatus`, `sources`, `updates.refresh/subscribe` (`reflect.get`) | hub | `src/plugins/installer.ts:69`, `:80`, `:91`, `:102`, `:67`, `:109`; provided :876 |
| communityReader | `snapshot` (`reflect.get`) | provision (`provision/src/apply.ts:72`) | `src/app/services.ts:182` |
| ui | `Button`, `Input`, `Field`, `Switch`, `Dialog`, `Menu`, `Badge`, `Accordion`, `IconButton`, `Popover`, `SearchField`, `Select`, `Tabs`, `PreferenceRow`, `SettingsGroup`, `EmptyState` (`reflect.get("ui")`) | Button: alerts coding deck enrich hub linear standups unfurl; Badge: alerts deck review; SearchField: deck review; Tabs, PreferenceRow, SettingsGroup, EmptyState: deck; Accordion, IconButton, Popover: review; each with a plain fallback; Select: coding deck hub linear review standups, with a native select fallback; Field: deck enrich linear; Input: coding deck enrich; Dialog: enrich; Switch: linear; Menu: hub | `src/features/plugin-ui/service.tsx:382-398`, `:410` (Badge on v1.0.21), `:415` Select, `:448` Accordion, `:451` Popover, `:467` SearchField, `:469` IconButton; provided `src/app/services.ts:201` |
| ui | `Workspace`, `Markdown`, `SmallCard` read from the `ui` object | enrich review standups unfurl | not in `plugin-ui/service.tsx` controls at v1.0.19: the plugins fall back to `conversation.ui` / `panels.ui` (unverified for each call) |

## 4. Buzz internals plugins lean on (not API)

Buzz's guide: "Rely only on the `core` roles in `src/shared/design-system/tokens/registry.ts`; other custom
properties, classes and `data-*` attributes are internal" (`docs/plugin-authoring-guide.md:367`). Any of these can
change in any release without notice.

| What | Plugin and file | Where Buzz has it (v1.0.19) |
| --- | --- | --- |
| `[data-message-id]`, `[data-channel-timeline]`, `[data-message-action-anchor]` | annotations `src/selection.ts:121-130` | `src/bundled/channels/ChannelBody.tsx`, `src/features/messages/ChannelTimeline.tsx`, `src/features/messages/MessageRow.tsx` |
| `:scope > [data-line]` inside a code block | annotations `src/selection.ts:44` | not found in `src/` at v1.0.19 (unverified: may come from a rendering library) |
| `[data-panel-dock]` | coding `src/message-links.ts:36` | `src/app/App.tsx`, `src/app/focus-navigation.ts` |
| `[data-panel-resize]` (hidden) | linear `src/styles.ts:159` | `src/bundled/channels/Channels.module.css` |
| `data-sidebar-group-icon` (worn) | linear `src/for-you-card.ts:216` | `src/bundled/channels/SidebarGroupIcon.tsx`, `Channels.module.css` |
| class `buzz-button`, `data-button-shape` (worn) | hub `src/controls.ts:6`; enrich styles name `.buzz-button` in comments (`src/styles.ts:44-74`) | `src/shared/design-system/styles/components.css`, `src/shared/design-system/ui/Button.tsx` |
| `.dark`, `[data-color-mode="dark"]` | enrich `src/styles.ts:233` | `src/app/AppearanceSettings.tsx` |
| root font size via `getComputedStyle(document.documentElement)` | deck `src/work-threads.ts:33` | the page's root style |
| `window.__TAURI__.app.getVersion` / `__TAURI_INTERNALS__.invoke("plugin:app\|version")` | hub `src/buzz-versions.ts:9-24` (Buzz version for silent updates) | `src-tauri/capabilities/default.json:285` (`core:app:allow-version`) |
| `__TAURI_INTERNALS__.invoke("app_agent_list" / "app_agent_create" / "app_agent_set_type")` | provision `src/native.ts:6-13` | `src-tauri/src/app_agents.rs:719`, `:729`, `:927`; allowed in `src-tauri/build.rs:293-302` |
| Custom properties beyond `shared/buzz-core-tokens.json` | 74 distinct, in alerts annotations coding deck hub linear provision review standups unfurl (each listed under `tokens` in `shared/buzz-standards-baseline.json`) | Defined in `src/shared/design-system/**` and `src/**/*.css`; 21 of them are defined nowhere in Buzz at v1.0.19 and only their fallbacks apply (for example `--main`, `--ring`, `--background`, `--muted-foreground`, `--radius-full`) |
| `buzz://plugin?id=…&page=…&route.<key>=…` links | review `src/discovery.ts:272`, `src/change-views.ts` (`changeAddress`), deck `src/work-threads.ts:228,308`, `src/work.ts` (`operatorRoute`, the links Operator accepts) | `src/features/navigation/buzz-links.ts`, `deep-links.ts` |
| `buzz://message/?channel=…&id=…&thread=…` links | coding `src/message-links.ts:19` | `src/features/navigation/buzz-links.ts` |
| A click on an `<a target="_blank">` opens the system browser, also when a script makes the click; the click script discards the result, and no plugin API returns it | coding `src/question-record-card.ts` (`OpenLink`: Buzz's `ui.Button` cannot be a link, so it clicks one) | `tauri-plugin-opener` 2.7.3 `src/init-iife.js` (`Cargo.lock` at v1.0.23-preview.22); `src-tauri/capabilities/default.json` (`opener:allow-open-url`) |
| `buzz-media:` URLs | coding `src/capture.ts:178` | `src/features/messages/attachment-source.ts` |
| buzzodz command `plugin managed --apply` | hub `updater.sh` (run by `src/silent-updates.ts:189`) | `crates/plugin-manager/src/main.rs:170` |
| buzzodz output `Updated\|Installed <name> (<id>) at <rev>` | hub `src/approve.ts:434` (`parseApplyOutput`) | `main.rs:363-371` |
| buzzodz output `<id>  installed, current` / `installed, update available` / `installed from another source` / `not installed` | hub `src/approve.ts:436`, `src/silent-updates.ts:329` | `main.rs:375-378`, printed :398 |
| buzzodz stderr `Could not apply managed plugin <id>: <reason>` | hub `src/approve.ts:438` | `crates/plugin-manager/src/automatic.rs:149` |
| `BUZZ_MANAGED_PLUGINS` (policy path override) | hub `updater.sh` line 10 | `main.rs:43` |
| Policy file `managed-plugins.json` and `.sig` in `~/Library/Application Support/xyz.block.buzz.desktop/` | hub `updater.sh` line 1, 9 | `crates/plugin-manager/src/managed.rs:22`, app data names `crates/plugin-manager/src/lib.rs:1377-1382` |
| Policy signature domain `buzz-managed-plugins-v2`; build signer `BUZZ_BUILD_MANAGED_PLUGINS_SIGNER` | hub `src/silent-constants.ts:20`; `.github/workflows/buzzodz.yml` | `lib.rs:1219`; `managed.rs:27` |
| Policy entry states and repository (`ManagedState::Other`, "installed from another source") | `scripts/managed-policy.mjs` (`policyProblems`), EL Hub catalog | `main.rs:375-378`; `crates/plugin-manager/src/managed.rs` |

No plugin opens Buzz's IndexedDB or reads Buzz's localStorage. `buzz-outbox-v2` (`src/features/relay/outbox-storage.ts:7`)
is read only by the postmortem skill, from a copy.

## 5. Limits that can hurt

| Limit | Value at v1.0.19 | Where | Who is near it |
| --- | --- | --- | --- |
| Outstanding outbox operations | 256; every send refused beyond it | `src/features/relay/outbox.ts:324` (`MAX_PENDING`), check :1272 | every plugin that sends; enrich (#1-3) and older EL Hubs leave refused 30315 events, which EL Hub's outbox watch dismisses; it warns at half (`BUZZ_MAX_PENDING` in `hub/src/outbox-watch.ts`) |
| Outbox input size | 32 KiB for the whole input (kind, content, tags) | `src/features/relay/budget.ts:1`, `outbox.ts:1269` | enrich (`TEAM_EVENT_MAX_BYTES` 30,000, `enrich/src/team.ts:31`), coding 45010 (#4; `fitsOutbox` in `coding/src/question-record.ts` checks a version 2 answer before it is sent), review bundle verdicts (textarea `maxLength` 60,000, `review/src/decisions.ts`) |
| Read `limit` | 1 to 500 for each filter; what a relay returns below that is unverified | `src/features/relay/reader.ts:312` (at v1.0.20-preview.12) | coding (65 revisions of one question, 500 for the permission requests list) |
| Message content | 32 KiB, not blank, one `h` tag | `src-tauri/src/relay/validation.rs:15`, :280 | all kind 9 / 40003 senders |
| Kind 9 references | none, one `reply`, or `root` + different `reply`; e tags are 4 items with empty relay | `validation.rs:333-343` | review (#14-19) |
| Kind 40003 tags | h, e, emoji, client-id, imeta, thread-title; one 2-item e; content trimmed | `validation.rs:305-323` | standups (Buzz builds), coding (#7) |
| Status (30315) | d `general`, at most 3 tags, 100 UTF-16 units, no newline, at most 300 s in the future | `validation.rs:574-643`, :21, :23 | enrich (#1-3); EL Hub sent them up to 2.1 (d `enrichlayer.hub/status`) and for hidden agents up to 2.2 (d `enrichlayer.hub/not-people`) |
| Artifact (45010) content | 256 KiB; signed event 512 KiB - 16 | `validation.rs:177-183`; `crates/agent-controller/src/app_agent.rs:34-36` | coding (outbox caps it lower, at 32 KiB) |
| Declared process and command | program at most 80 bytes; at most 16 arguments, each at most 1024 bytes, no NUL | `crates/plugin-manager/src/lib.rs:312-322` (`valid_program`) | hub `updater.sh` is 998 bytes as one `sh -c` argument (`hub/test/silent-updates.test.mjs:387`) |
| Silent updates need Buzz | 1.0.14 or later, macOS, and a `buzzodz-v<version>` release (else the newest older one) | hub `src/silent-constants.ts` (`MIN_BUZZ`), `src/silent-updates.ts:148-175` | everyone on a Buzz newer than the newest buzzodz build |

## 6. Buzz features that overlap ours (for the release check)

Bundled at v1.0.19 (`src/bundled/`): `link-previews` and `links` (unfurl; Buzz's link previews already replaced
el-unfurl's page cards), `github` (names GitHub links in messages), `repos`, `changesets` and `diffs` (review: kinds
1618-1633), `reminders` and `scheduled` (standups, EL Hub reminders), `agent-activity` (deck). Overlap noted, not
assessed.
