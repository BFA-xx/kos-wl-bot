#!/usr/bin/env bash
#
# Prepare a new Ubuntu server for Mazli. Safe to run again.
# scripts/deploy-server.sh setup copies this over and runs it.
#
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

echo "▶ Memory"
memory_mb=$(free -m | awk '/^Mem:/{print $2}')
if [ "$memory_mb" -lt 7000 ] && [ "$(swapon --noheadings | wc -l)" -eq 0 ]; then
  # Building the site needs more memory than a small server has.
  sudo fallocate -l 4G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null
  sudo swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "▶ Programs"
sudo apt-get update -qq
sudo apt-get install -y -qq curl ca-certificates gnupg rsync >/dev/null
if ! node -v 2>/dev/null | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key |
    sudo gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
  echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" |
    sudo tee /etc/apt/sources.list.d/nodesource.list >/dev/null
  sudo apt-get update -qq
  sudo apt-get install -y -qq nodejs >/dev/null
fi
if ! command -v caddy >/dev/null; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt |
    sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -qq
  sudo apt-get install -y -qq caddy >/dev/null
fi
command -v pnpm >/dev/null || sudo npm install -g --silent pnpm@9.12.0
command -v pm2 >/dev/null || sudo npm install -g --silent pm2

echo "▶ Folders"
mkdir -p ~/mazli/{releases,uploads/public,uploads/private,settings,proofs}
chmod 700 ~/mazli/settings ~/mazli/uploads/private

echo "▶ Starting by itself after a restart"
sudo env PATH="$PATH" "$(command -v pm2)" startup systemd -u "$USER" --hp "$HOME" >/dev/null

echo "✅ Node $(node -v), pnpm $(pnpm -v), pm2 $(pm2 -v | tail -1), $(caddy version | cut -d' ' -f1)"
