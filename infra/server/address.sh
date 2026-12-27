#!/bin/bash
#
# Let the web server answer for mazli.xyz. Run once the address points at this
# server, because that is how the certificate is given out.
# scripts/deploy-server.sh address runs this as root.
#
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
sites=/etc/caddy/sites
install -d "$sites"
grep -qE '^import (/etc/caddy/)?sites/\*\.caddy' /etc/caddy/Caddyfile || {
  echo "Add this line to /etc/caddy/Caddyfile first: import sites/*.caddy" >&2
  exit 1
}
before="$(mktemp)"
had=0
if [ -f "$sites/mazli.caddy" ]; then cp "$sites/mazli.caddy" "$before"; had=1; fi
install -m 644 "$here/mazli.caddy" "$sites/mazli.caddy"
# A mistake here would take the other sites down too, so check before loading it.
if ! caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>"$before.log"; then
  tail -3 "$before.log" >&2
  if [ "$had" = 1 ]; then cp "$before" "$sites/mazli.caddy"; else rm "$sites/mazli.caddy"; fi
  exit 1
fi
systemctl reload caddy
echo "✅ The web server answers for mazli.xyz."
