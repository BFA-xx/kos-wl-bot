#!/usr/bin/env bash
#
# Put Mazli on its server. Run from your Mac, on an up-to-date main:
#
#   ./scripts/deploy-server.sh setup     prepare the server (safe to repeat)
#   ./scripts/deploy-server.sh site      the website
#   ./scripts/deploy-server.sh bot       the Discord bot
#   ./scripts/deploy-server.sh all       both, from one build
#   ./scripts/deploy-server.sh address   answer for mazli.xyz, once it points there
#   ./scripts/deploy-server.sh back      go back to the version before
#
# Which server is kept out of git, in ~/.config/mazli/server:
#   HOST=ubuntu@1.2.3.4
#   KEY=~/.ssh/name-of-key
#
# The site is built here, not on the server, which is small and shared. A new
# version sits beside the live one until it is ready, and if it does not answer
# the one before comes back. If your connection drops near the end, the server
# still finishes; /var/log/mazli-deploy.log there says how it went.
#
set -euo pipefail

WHAT="${1:-}"
case "$WHAT" in setup | site | bot | all | address | back) ;; *)
  sed -n '3,20p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
  ;;
esac

CONFIG="${MAZLI_SERVER:-$HOME/.config/mazli/server}"
[ -f "$CONFIG" ] || { echo "Missing $CONFIG. See the top of this file." >&2; exit 1; }
# shellcheck source=/dev/null
. "$CONFIG"
cd "$(dirname "$0")/.."
SSH=(ssh -i "${KEY/#\~/$HOME}" -o ServerAliveInterval=15)

# The server finishes the switch by itself, even if this connection drops.
activate() {
  "${SSH[@]}" "$HOST" "sudo systemd-run --quiet --collect --wait --unit=mazli-deploy \
    -p StandardOutput=truncate:/var/log/mazli-deploy.log -p StandardError=append:/var/log/mazli-deploy.log \
    /bin/bash \$PWD/mazli-setup/activate.sh $*; code=\$?; sudo cat /var/log/mazli-deploy.log; exit \$code"
}

"${SSH[@]}" "$HOST" 'mkdir -p mazli-setup'
rsync -az --delete -e "${SSH[*]}" infra/server/ "$HOST:mazli-setup/"

case "$WHAT" in
  setup | address) exec "${SSH[@]}" "$HOST" "sudo bash mazli-setup/$WHAT.sh" ;;
  back) activate back; exit ;;
esac

echo "▶ Building"
pnpm install --frozen-lockfile --prefer-offline --reporter=silent
pnpm --filter @kos/db build >/dev/null
if [ "$WHAT" != site ]; then
  # Made-up settings, as on GitHub, so a test can never reach the real ones.
  env NODE_ENV=test DATABASE_URL=postgresql://kos:kos@127.0.0.1:5432/kos \
    DISCORD_TOKEN=placeholder DISCORD_CLIENT_ID=000000000000000000 \
    WALLET_ENCRYPTION_KEY="$(printf '0%.0s' {1..64})" \
    pnpm --filter @kos/bot test >"${TMPDIR:-/tmp}/mazli-bot-test.log" 2>&1 ||
    { tail -40 "${TMPDIR:-/tmp}/mazli-bot-test.log" >&2; exit 1; }
fi
# Both are always built, so either can be started from any version.
rm -rf apps/bot/dist
pnpm --filter @kos/bot build >/dev/null &
bot=$!
LOG="$(mktemp)"
(cd apps/dashboard && rm -rf .next/server .next/static &&
  NEXT_PUBLIC_RAFFLE_ORIGIN=https://mazli.xyz NEXT_TELEMETRY_DISABLED=1 npx next build >"$LOG" 2>&1) ||
  { tail -40 "$LOG" >&2; exit 1; }
wait "$bot"

STAMP="$(date -u +%Y%m%d-%H%M%S)"
echo "▶ Copying version $STAMP"
rsync -az --rsync-path='sudo -u mazli rsync' \
  --exclude node_modules --exclude .next/cache --exclude .git \
  --exclude '.env' --exclude '.env.*' --exclude /generated --exclude .vercel \
  --exclude .claude --exclude .DS_Store --exclude .pnpm-store \
  -e "${SSH[*]}" ./ "$HOST:/srv/mazli/releases/.$STAMP/"

activate "$WHAT" "$STAMP"
echo "✅ Done."
