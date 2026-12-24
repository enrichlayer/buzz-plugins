#!/bin/sh
# Installs Operator's agent-work helper: the program on Buzz's search path, and the script it runs beside it.
# Usage: sh helpers/agent-work/install.sh [destination]
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DESTINATION=${1:-"$HOME/.local/bin/enrichlayer-agent-work"}
REPOSITORIES=${ENRICHLAYER_REPOSITORIES:-"$HOME/git/enrichlayer"}
SHARE="${XDG_DATA_HOME:-"$HOME/.local/share"}/enrichlayer/agent-work"

# Buzz starts programs with a short search path, so the wrapper carries the folders these are in now.
SEARCH=""
for PROGRAM in node el-git el-claude rex git; do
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

mkdir -p "$(dirname -- "$DESTINATION")" "$SHARE"
install -m 644 "$ROOT/agent-work.mjs" "$SHARE/agent-work.mjs"
STAGED="$DESTINATION.new.$$"
trap 'rm -f "$STAGED"' EXIT
{
  printf '%s\n' '#!/bin/sh' '# Installed by helpers/agent-work/install.sh. It takes no arguments and reads one JSON request on stdin.' 'set -eu' '[ "$#" = 0 ] || exit 2'
  printf 'export PATH=%s\n' "$(quote "$SEARCH")"
  printf 'export ENRICHLAYER_REPOSITORIES=%s\n' "$(quote "$REPOSITORIES")"
  printf 'exec %s %s\n' "$(quote "$(command -v node)")" "$(quote "$SHARE/agent-work.mjs")"
} > "$STAGED"
chmod 755 "$STAGED"
mv "$STAGED" "$DESTINATION"
printf 'Installed %s\n' "$DESTINATION"
printf 'Script %s\n' "$SHARE/agent-work.mjs"
