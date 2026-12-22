/**
 * Raffles are matched to the member's own Discord servers. Without that list
 * only raffles they already entered can be shown, so say so.
 */
export function ReconnectDiscordNotice({ next }: { next: string }) {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-kos-warn/40 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="font-semibold">
          Reconnect Discord to see all your raffles
        </div>
        <p className="mt-0.5 text-sm text-kos-muted">
          Until then, only raffles you’ve already entered are listed.
        </p>
      </div>
      <a
        href={`/api/auth/discord/login?next=${encodeURIComponent(next)}`}
        className="kos-btn shrink-0"
      >
        Reconnect Discord
      </a>
    </div>
  );
}
