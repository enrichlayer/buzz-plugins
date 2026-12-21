# Buzz owner follow-ups

The laptop listener normally speaks once per thread. A direct reply from the configured owner to this listener's answer gets another research pass. The engine still checks protected requests, evidence, duplicate messages and newer replies. The helper leaves the thread limit in place for everyone else.

This helper runs inside the DEV-17844 launchd service. EL Hub does not install it. It needs the existing service, verified Buzz transport, engine and BUZZ_WORK_OWNER public key in the service environment. No identity or conversation data belongs in this repository.

## Install on an existing listener

From this directory, run the following for an unmodified service. Stop if the patch does not apply and compare the installed adapter with the patch. For upgrades where the service already calls ownerFollowup, copy only the module and restart after any active turn completes.

```sh
target="$HOME/.local/state/buzz-proactive"
patch -C -d "$target" -p1 < service.patch &&
  install -m 600 owner-followup.mjs "$target/owner-followup.mjs" &&
  patch -d "$target" -p1 < service.patch &&
  node --check "$target/service.mjs" &&
  launchctl kickstart -k "gui/$(id -u)/co.verticalint.buzz-proactive"
```

Run `npm test -- helpers/buzz-proactive` in the repository root. For live verification, use an authorized direct reply and check the relay for one answer by the expected agent with both the original root and the exact parent. A local receipt alone cannot prove delivery.
