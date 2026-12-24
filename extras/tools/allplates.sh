#!/bin/zsh
# Paints the named stops at every hour, a few at a time: allplates.sh home lake ...
cd "$(dirname "$0")"
typeset -A P; P=(path "hx=.80 hw=.13" bamboo "hx=.80 hw=.155 bx=.09" camp "hy=.70 hh=.40 by=.78 bh=.25")
for n in "$@"; do for w in day dusk night; do echo "s_${n}_$w ${n}_$w ${P[$n]:-hx=.815}"; done; done | xargs -P 7 -L 1 python3 plates.py
