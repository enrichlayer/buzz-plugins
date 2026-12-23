# Grafana Alerts

## What it does

Grafana Alerts draws incident and issue cards in private Buzz channels. It checks your current membership and
verifies the community, channel and publisher together before showing a card. For Sentry it also verifies the
issue link's hostname. Other messages stay readable as text.

- In `#alerts-grafana` and the original `#alerts`, a Grafana card shows severity, status, the number of alerts
  firing and the latest change. Edits update the card. Thread replies show ownership, changes and recovery.
- In `#alerts-sentry` and `#alerts-endpoint-middleware`, a Sentry card shows the issue title and details.
  **Open in Sentry** takes you to the original issue. These cards are read-only.

## How to use it

Install **Grafana Alerts** under **Optional** in EL Hub and enable it in Buzz. You need access to the private
channel whose alerts you want to see.

Select **Acknowledge & take ownership** on an unclaimed Grafana incident to reply `ack` in its thread. Wait for
the publisher to confirm ownership. On mobile, reply `ack` in the thread yourself. Read-only viewers see the
incident without the claim action.

The Grafana Alerts page lists the newest update for each incident thread. It uses `#alerts-grafana` when
verified and falls back to the original `#alerts`. Select an incident to open its thread. Sentry issues stay
in their own channels.

## Settings

None.

## Access it asks for

The plugin requests no additional network, file or credential access. It uses Buzz's `react`, `conversation`
and optional `ui` services to draw cards and controls. It uses `relay` to check channel membership, read
Grafana incident history and send a claim, `pages` for the queue and `navigation` to open a thread.

## What it stores and shares

The plugin records its version under `enrichlayer.plugin-version:enrichlayer.alerts` for EL Hub. It keeps
verified channel information in memory for the current session. It sends only the `ack` reply when you choose
to claim a Grafana incident. Rendering a card never reposts an alert or fetches an issue from Sentry.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- alerts` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- alerts <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

The route pins in `src/access.ts` bind each publisher to one channel. Use the documented field order there
when a publisher changes. Keep real messages, channel IDs and publisher keys out of test fixtures.
`test/fixtures.ts` substitutes fictitious pins in the built plugin for the rendering and access tests.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`). Edit the source there and run
`npm run sync`. This plugin uses the core files and the optional `buzz-components` module for the queue page.
Conversation cards use Buzz's controls and core tokens. Styles are scoped to `[data-el-alerts]`.
