# Mazli — Runbook (when something goes wrong)

Your live setup, since 2026-12-27:

- **Website** (`https://mazli.xyz`) and **Discord bot** → one small Amazon server, as the
  services `mazli-site` and `mazli-bot`.
- **Database** → Neon, shared by both.
- **DNS** → Cloudflare, every record "DNS only". The domain is registered, and renews, at Vercel.
- **Certificate** → Caddy on the server gets and renews it by itself.

The server is shared with another site. Only touch what is Mazli's:

| What                        | Where                                                                 |
| --------------------------- | --------------------------------------------------------------------- |
| The live version            | `/srv/mazli/current` (a link into `/srv/mazli/releases`)              |
| Settings                    | `/etc/mazli-site.env` and `/etc/mazli-bot.env`, readable by root only |
| Uploaded pictures and files | `/srv/mazli/uploads`                                                  |
| Draw proofs                 | `/srv/mazli/proofs`                                                   |
| Web server part             | `/etc/caddy/sites/mazli.caddy`                                        |

The server's address and key are not in this public repository. They are on the owner's Mac in
`~/.config/mazli/server`, as two lines: `HOST=ubuntu@…` and `KEY=~/.ssh/…`. To connect:

```bash
. ~/.config/mazli/server; ssh -i "${KEY/#\~/$HOME}" "$HOST"
```

---

## Deploy a code update (from your Mac, on an up-to-date `main`)

```bash
./scripts/deploy-server.sh all
```

Use `site` or `bot` instead of `all` for one of them. It builds on the Mac, copies the result,
starts it, and waits until it answers. If it doesn't answer, the version before comes back.
If your internet drops near the end, the server still finishes the switch by itself; read how it went
in `/var/log/mazli-deploy.log` there.
**Pushing to GitHub does not update the live site.**

For a new Prisma enum value, deploy `bot` before `site`.

## Go back to the version before

```bash
./scripts/deploy-server.sh back
```

The live version and the two before it stay on the server.

---

## Quick health checks (on the server)

```bash
systemctl status mazli-site mazli-bot        # running? restarting?
journalctl -u mazli-bot -n 50 --no-pager     # recent lines; mazli-site for the website
curl -s http://127.0.0.1:4100/internal/health   # "ready":true and "lastTickOk":true
free -m                                      # memory left
```

---

## Common problems & fixes

### The site or bot is down

```bash
sudo systemctl restart mazli-site     # or mazli-bot
journalctl -u mazli-site -n 50 --no-pager
```

- **"Used disallowed intents"** → enable **Server Members Intent** in the Discord Developer
  Portal → your app → Bot.
- **Can't reach database / P1001** → Neon may be paused or the address changed. Check
  `DATABASE_URL` in both settings files, then restart both.
- **Killed for memory** → each has a limit (`MemoryMax` in `infra/server/*.service`). If the whole
  server is short, it needs the next size up.

### Change a setting

Edit the file as root, one `NAME=value` a line, then restart that service:

```bash
sudo nano /etc/mazli-site.env
sudo systemctl restart mazli-site
```

`NEXT_PUBLIC_…` values are built into the pages, so they need a new deploy.

### A raffle won't post ("I'm missing … in #channel")

This is a real Discord permission. In the server: **Edit Channel → Permissions →** add the bot (or
its role) → allow **View Channel, Send Messages, Embed Links, Attach Files**. Then in Discord run
`/raffle repost id:<#>`.

### Slash commands missing or outdated

Deploying the bot registers them again. Reopen Discord if they still look old.

### Telegram doesn't answer

The webhook is `https://mazli.xyz/api/integrations/telegram/webhook`. Its secret is
`TELEGRAM_WEBHOOK_SECRET` in the site's settings; `getWebhookInfo` shows Telegram's last error.

---

## One bot only

Never run the bot in two places: both would post and draw. A stopped copy, `kos-bot`, is still on
the old server. Don't start it.

## Reboot

Both services start by themselves after the server restarts.

## Backups

- **Database:** Neon keeps backups. For a copy of your own: `pg_dump "<your-neon-url>" > backup-$(date +%F).sql`
- **Uploads and proofs** are only on the server's disk. Copy `/srv/mazli/uploads` somewhere else
  from time to time.

## Emergency stop / start

```bash
sudo systemctl stop mazli-bot
sudo systemctl start mazli-bot
```

---

## Set up a new server

Ubuntu 24.04, with ports 22, 80 and 443 open. Put its address and key in `~/.config/mazli/server`.

1. `./scripts/deploy-server.sh setup` makes the user, folders and services. It is safe on a server
   that already runs other sites.
2. Fill in `/etc/mazli-site.env` and `/etc/mazli-bot.env`. `.env.example` explains each name; the
   site also needs `UPLOAD_DIR=/srv/mazli/uploads` and the bot `PROOF_OUTPUT_DIR=/srv/mazli/proofs`.
3. Copy `/srv/mazli/uploads` and `/srv/mazli/proofs` over from the old server.
4. `./scripts/deploy-server.sh site`
5. Point the DNS records of `mazli.xyz` and `www` at the server, then run
   `./scripts/deploy-server.sh address`. The certificate comes within a minute.
6. Stop the old bot, then `./scripts/deploy-server.sh bot`.
