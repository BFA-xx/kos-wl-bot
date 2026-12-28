#!/bin/bash
#
# Prepare an Ubuntu 24.04 server for Mazli. Safe to run again, and safe on a
# server that already runs other sites: it only writes Mazli's own files.
# scripts/deploy-server.sh setup copies this folder over and runs it as root.
#
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
here="$(cd "$(dirname "$0")" && pwd)"

if ! node -v 2>/dev/null | grep -q '^v22\.' || ! command -v caddy >/dev/null; then
  echo "▶ Programs"
  apt-get update -qq
  apt-get install -yqq curl ca-certificates gnupg rsync >/dev/null
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key |
    gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
  echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
  echo "deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" >/etc/apt/sources.list.d/caddy.list
  apt-get update -qq
  apt-get install -yqq nodejs caddy >/dev/null
fi
command -v pnpm >/dev/null || npm install -g --silent pnpm@9.12.0

echo "▶ User and folders"
id mazli >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/mazli --shell /usr/sbin/nologin mazli
install -d -m 750 -o mazli -g mazli /srv/mazli
install -d -o mazli -g mazli /srv/mazli/{releases,uploads,uploads/public,proofs}
install -d -m 700 -o mazli -g mazli /srv/mazli/uploads/private
# The settings, one NAME=value a line, readable by root only.
for part in site bot; do
  [ -f "/etc/mazli-$part.env" ] || install -m 600 /dev/null "/etc/mazli-$part.env"
done

echo "▶ Services"
install -m 644 "$here"/mazli-{site,bot}.service /etc/systemd/system/
systemctl daemon-reload

echo "✅ Node $(node -v), $(caddy version | cut -d' ' -f1). Next: the settings, then the site and the web address."
