#!/usr/bin/env bash
# Builds the website and puts it live at https://helmme.corsacloud.com.
# Run it from a computer that can reach the server (ssh corsa).
# To go back to the version before:
#   ssh corsa 'cd /opt/helmme && ln -sfn "$(readlink previous)" live.new && mv -T live.new live'
set -euo pipefail
cd "$(dirname "$0")/.."
npx tsc --noEmit
npx vite build
name="$(date -u +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
tar -C dist -czf - . | ssh -o ConnectTimeout=15 corsa "set -eu; d=/opt/helmme/releases/$name; mkdir -p \$d; tar -C \$d -xzf -; test -s \$d/index.html; chmod -R a+rX \$d"
# The swap is one step, so visitors never meet half a website.
ssh -o ConnectTimeout=15 corsa "set -eu; cd /opt/helmme; if [ -L live ]; then ln -sfn \"\$(readlink live)\" previous; fi; ln -sfn releases/$name live.new; mv -T live.new live"
[ "$(curl -s -o /dev/null -m 20 -w '%{http_code}' https://helmme.corsacloud.com/)" = 200 ] || { echo "The site is not answering. See the top of this file for how to go back." >&2; exit 1; }
echo "Live: https://helmme.corsacloud.com"
