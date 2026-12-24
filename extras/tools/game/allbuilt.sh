#!/bin/zsh
# every piece, at most seven at a time
cd /private/tmp/claude-501/s/237776497725/scratchpad
if [ $# -eq 0 ]; then set -- $(node -e "import('./tools/built.mjs').then(m=>console.log(m.NAMES.join(' ')))" </dev/null); fi
printf '%s\n' "$@" | xargs -P 7 -n 1 node tools/built.mjs
