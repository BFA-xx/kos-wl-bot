#!/usr/bin/env bash
#
# Put Mazli on its own server. Run from your Mac, on an up-to-date main:
#
#   ./scripts/deploy-server.sh setup   prepare a new server (safe to repeat)
#   ./scripts/deploy-server.sh site    the website
#   ./scripts/deploy-server.sh bot     the Discord bot
#   ./scripts/deploy-server.sh all     both, from one build
#   ./scripts/deploy-server.sh back    go back to the version before
#
# Which server is kept out of git, in ~/.config/mazli/server:
#   HOST=ubuntu@1.2.3.4
#   KEY=~/.ssh/name-of-key.pem
#
# A new version is built beside the live one, so the site stays up while it is
# built, and a failed build changes nothing.
#
set -euo pipefail

WHAT="${1:-}"
case "$WHAT" in setup | site | bot | all | back) ;; *)
  sed -n '3,18p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
  ;;
esac

CONFIG="${MAZLI_SERVER:-$HOME/.config/mazli/server}"
[ -f "$CONFIG" ] || { echo "Missing $CONFIG. See the top of this file." >&2; exit 1; }
# shellcheck source=/dev/null
. "$CONFIG"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SSH=(ssh -i "${KEY/#\~/$HOME}" -o ServerAliveInterval=15)

if [ "$WHAT" = setup ]; then
  "${SSH[@]}" "$HOST" 'bash -s' <"$ROOT/infra/server/setup.sh"
  exit
fi

STAMP="$(date -u +%Y%m%d-%H%M%S)"
if [ "$WHAT" != back ]; then
  echo "▶ Copying the code"
  rsync -az --delete \
    --link-dest=../../current/ \
    --exclude node_modules --exclude .next --exclude dist --exclude .git \
    --exclude '.env' --exclude '.env.*' --exclude generated --exclude .vercel \
    --exclude .claude --exclude .DS_Store --exclude .pnpm-store \
    -e "${SSH[*]}" "$ROOT/" "$HOST:mazli/releases/$STAMP/"
fi

"${SSH[@]}" "$HOST" WHAT="$WHAT" STAMP="$STAMP" bash -s <<'REMOTE'
set -euo pipefail
cd ~/mazli
before="$(readlink current 2>/dev/null || true)"

go_live() { ln -sfn "$1" current.new && mv -T current.new current; }
start() { pm2 startOrReload current/infra/server/pm2.config.cjs --only "$1" --update-env >/dev/null; }
site_ok() {
  for _ in $(seq 1 30); do
    curl -fsS -o /dev/null --max-time 5 -H 'host: mazli.xyz' http://127.0.0.1:3001/login && return 0
    sleep 1
  done
  return 1
}
bot_ok() {
  local port
  port="$(sed -n 's/^INTERNAL_API_PORT=//p' settings/bot.env)"
  for _ in $(seq 1 45); do
    curl -fsS --max-time 5 "http://127.0.0.1:$port/internal/health" 2>/dev/null |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const h=JSON.parse(s);process.exit(h.ok&&h.ready&&h.scheduler?.lastTickOk===true?0:1)}catch{process.exit(1)}})' && return 0
    sleep 2
  done
  return 1
}
running() { pm2 pid "$1" 2>/dev/null | grep -qE '^[1-9]'; }

if [ "$WHAT" = back ]; then
  target="$(ls -1d releases/* | grep -vx "$before" | awk -v now="$before" '$0 < now' | tail -1)"
  [ -n "$target" ] || { echo "There is no earlier version to go back to." >&2; exit 1; }
  parts=""
  if running mazli-site; then parts="site"; fi
  if running mazli-bot; then parts="$parts bot"; fi
else
  target="releases/$STAMP"
  parts="$WHAT"
  if [ "$WHAT" = all ]; then parts="site bot"; fi
  cd "$target"
  echo "▶ Installing"
  pnpm install --frozen-lockfile --prefer-offline --reporter=silent
  echo "▶ Building"
  pnpm --filter @kos/db build >/dev/null
  # Both are always built, so either can be started from any version.
  pnpm --filter @kos/bot build >/dev/null
  set -a
  # Only the public address is needed while building, never the secrets.
  eval "$(grep '^NEXT_PUBLIC_' ~/mazli/settings/site.env)"
  set +a
  (cd apps/dashboard && NEXT_TELEMETRY_DISABLED=1 npx next build >build.log 2>&1) ||
    { tail -40 apps/dashboard/build.log >&2; cd ~/mazli; rm -rf "$target"; exit 1; }
  cd ~/mazli
fi

echo "▶ Going live with $target"
go_live "$target"
for part in $parts; do
  start "mazli-$part"
  if ! "${part}_ok"; then
    echo "mazli-$part did not come up. Its last lines:" >&2
    pm2 logs "mazli-$part" --lines 40 --nostream >&2 || true
    if [ -n "$before" ] && [ "$before" != "$target" ]; then
      go_live "$before"
      for again in $parts; do if running "mazli-$again"; then start "mazli-$again"; fi; done
      echo "Went back to $before." >&2
    fi
    exit 1
  fi
  echo "✓ mazli-$part is up"
done
pm2 save >/dev/null
# Keep the live version and the two before it.
ls -1d releases/* | grep -vx "$(readlink current)" | head -n -2 | xargs -r rm -rf
REMOTE
echo "✅ Done."
