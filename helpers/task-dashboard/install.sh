#!/bin/sh
# Installs Operator's task dashboard helper: a program on Buzz's search path that runs the managed Tools dashboard port.
# Usage: sh helpers/task-dashboard/install.sh [destination]
set -eu

DESTINATION=${1:-"$HOME/.local/bin/enrichlayer-buzz-dashboard"}
SCRIPTS="$HOME/.el-cli-main/claude/skills/dashboard-builder/scripts"

# Buzz starts programs with a short search path, so the wrapper carries the folders these are in now.
SEARCH=""
for PROGRAM in node el-vault; do
  FOUND=$(command -v "$PROGRAM" 2>/dev/null) || {
    printf '%s is required.\n' "$PROGRAM" >&2
    exit 1
  }
  case "$FOUND" in /*) ;; *) printf 'Could not find where %s is.\n' "$PROGRAM" >&2; exit 1 ;; esac
  SEARCH="$SEARCH$(dirname -- "$FOUND"):"
done
[ "$(node -p 'Number(process.versions.node.split(".")[0]) >= 22')" = true ] || {
  printf '%s\n' 'Node 22 or later is required.' >&2
  exit 1
}
SEARCH="$SEARCH/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
quote() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }

mkdir -p "$(dirname -- "$DESTINATION")"
STAGED="$DESTINATION.new.$$"
trap 'rm -f "$STAGED"' EXIT
{
  printf '%s\n' '#!/bin/sh' '# Installed by helpers/task-dashboard/install.sh. It takes no arguments and reads one JSON request on stdin.' 'set -eu' '[ "$#" = 0 ] || exit 2'
  # The rest of Buzz's environment stays: el-vault signs in with the Cloudflare Access pair in it. Without the pair it
  # waits for a browser sign-in, and hosted dashboards never load.
  printf 'export PATH=%s\n' "$(quote "$SEARCH")"
  printf '[ -r %s ] || { printf "%%s\\n" "Update managed Tools to a version with Buzz task dashboards, then reopen this panel." >&2; exit 1; }\n' "$(quote "$SCRIPTS/buzz-port.mjs")"
  printf 'exec %s %s buzz-port\n' "$(quote "$(command -v node)")" "$(quote "$SCRIPTS/dashboard.mjs")"
} > "$STAGED"
chmod 755 "$STAGED"
mv "$STAGED" "$DESTINATION"
printf 'Installed %s\n' "$DESTINATION"
