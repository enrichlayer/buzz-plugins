#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DESTINATION=${1:-"$HOME/.local/bin/enrichlayer-linear-credentials"}
mkdir -p "$(dirname -- "$DESTINATION")"
BINARY=$(mktemp "${TMPDIR:-/tmp}/enrichlayer-linear-credentials.XXXXXX")
trap 'rm -f "$BINARY"' EXIT HUP INT TERM
xcrun swiftc -O "$ROOT/main.swift" -o "$BINARY"
install -m 755 "$BINARY" "$DESTINATION"
printf 'Installed %s\n' "$DESTINATION"
HASH=$(shasum -a 256 "$DESTINATION" | awk '{print $1}')
printf 'SHA-256 %s\n' "$HASH"
printf 'Optional Buzz artifact pin: path=%s sha256=%s\n' "$DESTINATION" "$HASH"
