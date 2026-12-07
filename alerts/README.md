# Grafana Alerts

## What it does

Grafana Alerts shows the team's Grafana incidents in Buzz and lets you claim one. A publisher posts each incident to a
private `#alerts` channel as a six-line root and edits it as the incident changes. The plugin draws
the current state on the incident card. Publisher replies show the change and the number still firing. Both one-line updates and earlier
six-line replies render as compact rows. The owner appears on the root. The final reply marks the incident recovered. The Grafana
Alerts page lists the newest version of each incident thread with the channel beside it.

Nothing is shown or sent until the plugin has checked where the incident comes from: the community, the channel and
the publisher must hash to the one pinned in the plugin, and you must be a member of that private channel. Any other
message stays an ordinary message.

## How to use it

Open the Grafana Alerts page, or open the private `#alerts` channel. An incident that needs an owner has an
**Acknowledge & take ownership** button: it replies `ack` in the incident's thread, and the publisher's next update
names you as its owner. On mobile, reply `ack` in the thread yourself. Select an incident in the page's list to open
its thread beside its root in the channel.

## Settings

None.

## Access it asks for

The manifest asks for no network, files or other host access. The plugin uses these Buzz services
(`inject` in `src/index.ts`):

- `react`: to draw the card and the page.
- `relay`: to read the `#alerts` channel, its members and the incident threads, and to send the `ack` reply.
- `conversation`: to draw incident messages as cards, and the channel beside the page's list.
- `pages`: to add the Grafana Alerts page.
- `navigation`: to open an incident's thread.

## What it stores and shares

It stores nothing of its own on this device; at start it records its version under
`enrichlayer.plugin-version:enrichlayer.alerts`, which EL Hub reads. It sends one thing: the `ack` reply when you
claim an incident, a Buzz message in that incident's thread, which the channel's members and the publisher see.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- alerts` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- alerts <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`: the shared component styles its card and page use, scoped to Grafana Alerts' own root,
`[data-el-alerts]` (`buzzComponentsRoot`), so they style none of another plugin's elements.
