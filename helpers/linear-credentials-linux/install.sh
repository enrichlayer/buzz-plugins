#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DESTINATION=${1:-"$HOME/.local/bin/enrichlayer-linear-credentials"}
command -v python3 >/dev/null 2>&1 || {
  printf '%s\n' 'python3 is required.' >&2
  exit 1
}
command -v secret-tool >/dev/null 2>&1 || {
  printf '%s\n' 'secret-tool is required (Debian/Ubuntu: sudo apt install libsecret-tools).' >&2
  exit 1
}
mkdir -p "$(dirname -- "$DESTINATION")"
install -m 755 "$ROOT/enrichlayer-linear-credentials" "$DESTINATION"
printf 'Installed %s\n' "$DESTINATION"
if command -v sha256sum >/dev/null 2>&1; then
  HASH=$(sha256sum "$DESTINATION" | awk '{print $1}')
else
  HASH=$(shasum -a 256 "$DESTINATION" | awk '{print $1}')
fi
printf 'SHA-256 %s\n' "$HASH"
printf 'Optional Buzz artifact pin: path=%s sha256=%s\n' "$DESTINATION" "$HASH"
printf '%s\n' 'Unlock GNOME Keyring or KWallet before connecting Linear in Buzz.'
