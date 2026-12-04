set -u;f=managed-plugins.json;s="$HOME/Library/Application Support";d="$s/enrichlayer.hub";a="$s/xyz.block.buzz.desktop/$f";l="$d/lock";p="$d/$f"
[ $# = 5 ]||exit 64;for x;do case $x in ""|*..*|*[!A-Za-z0-9._-]*)exit 64;;esac;done
mkdir -p "$d"&&if ! mkdir "$l" 2>/dev/null;then kill -0 "$(cat "$l/p")" 2>/dev/null&&exit 75;rm -rf "$l";mkdir "$l"||exit 75;fi
echo $$>"$l/p";trap 'rm -rf "$l" "$d/.t"' EXIT;trap 'exit 143' 1 2 15
h(){ [ -f "$1" ]&&[ "$(shasum -a 256 "$1"|cut -c1-64)" = "$2" ];}
g(){ h "$2" "$3"&&return;curl -fsSL --proto =https -m 600 -o "$d/.t" "https://github.com/enrichlayer/buzz-plugins/releases/download/$1"||exit 69;h "$d/.t" "$3"||exit 65;chmod 755 "$d/.t";mv -f "$d/.t" "$2";}
g managed-policy/$f "$p" "$1";g managed-policy/$f.sig "$p.sig" "$2";g "$5/$3" "$d/$3" "$4"
BUZZ_MANAGED_PLUGINS="$p" "$d/$3" plugin managed --apply||exit 70
[ -e "$a" ]&&! grep -q '"source": *"Enrich Layer"' "$a"&&exit 66
cp "$p" "$a.t"&&cp "$p.sig" "$a.sig.t"&&mv -f "$a.t" "$a"&&mv -f "$a.sig.t" "$a.sig"||exit 71
