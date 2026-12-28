#!/bin/bash
#
# Runs on the server as root, started by scripts/deploy-server.sh:
#   activate.sh site|bot|all <version>   switch to a version that was copied over
#   activate.sh back                     go back to the version before
#
set -euo pipefail
root=/srv/mazli
cd "$root"
what="$1"
before="$(readlink current 2>/dev/null || true)"

go_live() { ln -sfn "$1" current.new && mv -T current.new current; }
running() { systemctl is-active -q "mazli-$1"; }
site_ok() {
  for _ in $(seq 40); do
    curl -fsS -o /dev/null -m 5 -H 'host: mazli.xyz' http://127.0.0.1:3001/login 2>/dev/null && return 0
    sleep 1
  done
  return 1
}
bot_ok() {
  local port
  port="$(sed -n 's/^INTERNAL_API_PORT=//p' /etc/mazli-bot.env)"
  for _ in $(seq 45); do
    curl -fsS -m 5 "http://127.0.0.1:$port/internal/health" 2>/dev/null |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const h=JSON.parse(s);process.exit(h.ok&&h.ready&&h.scheduler?.lastTickOk===true?0:1)}catch{process.exit(1)}})' && return 0
    sleep 2
  done
  return 1
}

if [ "$what" = back ]; then
  target="$(ls -1d releases/* | awk -v now="$before" '$0 < now' | tail -1)"
  [ -n "$target" ] || { echo "There is no earlier version to go back to." >&2; exit 1; }
  parts=""
  for part in site bot; do if running "$part"; then parts="$parts $part"; fi; done
else
  target="releases/${2:?version}"
  # Copied under a hidden name, so a copy that broke off never counts as a version.
  mv "releases/.$2" "$target"
  parts="$what"
  if [ "$what" = all ]; then parts="site bot"; fi
  echo "▶ Installing"
  # Gently: other sites share this server.
  systemd-run --quiet --wait --pipe --collect -p User=mazli -p "WorkingDirectory=$root/$target" \
    -p Nice=15 -p CPUWeight=20 -p MemoryMax=800M -E HOME="$root" -E CI=1 \
    pnpm install --frozen-lockfile --prefer-offline --reporter=append-only >"/tmp/mazli-install.log" 2>&1 ||
    { tail -30 /tmp/mazli-install.log >&2; rm -rf "${root:?}/$target"; exit 1; }
fi

echo "▶ Going live with $target"
go_live "$target"
if [ "$what" != back ] && [[ " $parts " == *" bot "* ]]; then
  echo "▶ Registering the slash commands"
  systemd-run --quiet --wait --pipe --collect -p User=mazli -p "WorkingDirectory=$root/current" \
    -p EnvironmentFile=/etc/mazli-bot.env node apps/bot/dist/deploy-commands.js --global >/tmp/mazli-commands.log 2>&1 ||
    { echo "Discord did not take the slash commands; the old ones still work:" >&2; tail -5 /tmp/mazli-commands.log >&2; }
fi
for part in $parts; do
  systemctl enable -q "mazli-$part"
  systemctl restart "mazli-$part"
  if ! "${part}_ok"; then
    echo "mazli-$part did not come up. Its last lines:" >&2
    journalctl -u "mazli-$part" -n 40 --no-pager >&2
    if [ -n "$before" ] && [ "$before" != "$target" ]; then
      go_live "$before"
      for again in $parts; do systemctl restart "mazli-$again"; done
      echo "Went back to $before." >&2
    else
      systemctl disable -q --now "mazli-$part"
    fi
    exit 1
  fi
  echo "✓ mazli-$part is up"
done
# Keep the live version and the two before it.
live="$(readlink current)"
rm -rf releases/.[0-9]*
ls -1d releases/* | awk -v live="$live" '$0 != live' | head -n -2 | xargs -r rm -rf
