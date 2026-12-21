# Buzz owner follow-ups

The laptop listener normally speaks once per thread. A direct reply from the configured owner to this listener's answer gets another research pass. The engine still checks protected requests, evidence, duplicate messages and newer replies. The helper leaves the thread limit in place for everyone else.

This helper runs inside the DEV-17844 launchd service. EL Hub does not install it. It needs the existing service, verified Buzz transport, engine and BUZZ_WORK_OWNER public key in the service environment. No identity or conversation data belongs in this repository.

## Install on an existing listener

From this directory, run the following for an unmodified service. Stop if the patch does not apply and compare the installed adapter with the patch. For upgrades where the service already calls listenerPass, copy both modules and restart after any active turn completes.

```sh
target="$HOME/.local/state/buzz-proactive"
patch -C -d "$target" -p1 < service.patch &&
  install -m 600 owner-followup.mjs personal.mjs "$target/" &&
  patch -d "$target" -p1 < service.patch &&
  node --check "$target/service.mjs" &&
  launchctl kickstart -k "gui/$(id -u)/co.verticalint.buzz-proactive"
```

Run `npm test -- helpers/buzz-proactive` in the repository root. For live verification, use an authorized direct reply and check the relay for one answer by the expected agent with both the original root and the exact parent. A local receipt alone cannot prove delivery.

## Hand a channel over to Factory

Install both `personal.mjs` and `owner-followup.mjs` beside the service and apply the current `service.patch` to the original adapter. On an earlier installation reverse the prior patch first. Check the service diff before restarting.

Set the launchd service's `BUZZ_PERSONAL_CHANNELS` environment variable to a comma-separated list of channel IDs after the hosted listener is verified for those channels. The value `*` makes the entire laptop personal-only, including private channels. An unset variable keeps the earlier behavior during migration. Changing this variable never grants the hosted listener access to a channel.

A direct mention opens a personal turn. A thread the laptop has answered stays in its existing spoken history. Replies addressed elsewhere, including direct replies to Factory, stay out of local inference. The hosted side must also defer on personal mentions and personal threads. Test with the laptop service stopped and verify the author and parent of the hosted answer before switching ownership.

## Rotating the laptop identity

Before the first restart of a patched legacy service, verify the new public key, relay and assigned memberships independently. Set the launchd environment variable `BUZZ_LAPTOP_PUBKEY` to the verified public key. Use `BUZZ_PERSONAL_CHANNELS=*` for a personal listener. Back up the plist and service, then run `node upgrade-listener.mjs "$target/service.mjs" > "$target/service.next.mjs"` once. Review the diff locally and check syntax before replacing the service. Reload the plist with launchctl bootout and bootstrap. Later rotations only require changing the public pin and reloading the plist.

The upgraded service lists joined channels only and checks the roster before processing. It never joins a stream. Compare the cycle and fresh per-channel health files with the verified roster after restart. Keep prior conversation state for any later authorized re-enrollment. Never restore a retired signing identity to recover coverage.
