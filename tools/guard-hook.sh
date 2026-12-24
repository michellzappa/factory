#!/bin/sh
# The hook that a harness calls before each tool call (standards/factory.md
# §10, Guard). It reads the call as JSON on stdin. A session that is not a
# factory run leaves here at once: only a run has a state file.
input=$(cat)
sid=${input#*\"session_id\":\"}
sid=${sid%%\"*}
case "$sid" in '' | *[!A-Za-z0-9_-]*) exit 0 ;; esac
[ -f "${FACTORY_RUNS:-$HOME/.factory/runs}/$sid.json" ] || exit 0
node=$(command -v node || true)
for n in /opt/homebrew/bin/node /usr/local/bin/node; do [ -n "$node" ] || { [ -x "$n" ] && node=$n; }; done
if [ -z "$node" ]; then echo 'factory guard: node not found, so the guard cannot check this call' >&2; exit 2; fi
printf '%s' "$input" | "$node" "$(dirname "$0")/run-guard.mjs" hook
