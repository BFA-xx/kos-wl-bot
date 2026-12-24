"use client";

import type { CSSProperties } from "react";
import useSWR from "swr";
import { MoreList } from "@/components/live/MoreList";
import { Rolling } from "@/components/live/Rolling";
import { useNow } from "@/components/member/useMemberRaffles";
import { Empty, SectionTitle } from "@/components/ui";
import { ago, plural } from "@/lib/format";
import type { KosMemberResponse } from "@/lib/kos/types";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/**
 * KOS points on the website. They are the same ones the KOS bot shows in
 * Telegram: one person, one ledger, one number.
 */
export function KosPointsSection() {
  const { data } = useSWR<KosMemberResponse>("/api/me/kos", fetcher, {
    refreshInterval: 30000,
  });
  const now = useNow(60_000);
  if (!data || !data.linked) return null;

  const { points, recentAwards } = data;
  return (
    <section className="mt-14 border-t border-kos-border pt-8">
      <SectionTitle>Mazli points</SectionTitle>
      <p className="-mt-1 mb-7 max-w-xl text-[15px] text-kos-muted">
        You get these for what you do anywhere on Mazli, in Telegram too. They
        lift your level; rewards are bought with community points.
      </p>
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
        <KosLevel points={points} />
        <div className="min-w-0">
          {recentAwards.length === 0 ? (
            <Empty>
              None yet. Finish signing up in the bot and enter a raffle.
            </Empty>
          ) : (
            <MoreList step={5}>
              {recentAwards.map((award) => (
                <li key={award.id} className="flex items-center gap-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {award.reason}
                    </span>
                    {now === null ? null : (
                      <span className="block text-sm text-kos-muted">
                        {ago(award.createdAt, now)}
                      </span>
                    )}
                  </span>
                  <span className="text-lg font-semibold tabular-nums tracking-[-0.02em] text-kos-ok">
                    +{award.amount}
                  </span>
                </li>
              ))}
            </MoreList>
          )}
        </div>
      </div>
    </section>
  );
}

/** The KOS level and how far the next one is. */
export function KosLevel({
  points: { points, level, nextLevel },
}: {
  points: Extract<KosMemberResponse, { linked: true }>["points"];
}) {
  const from = level?.minPoints ?? 0;
  const span = nextLevel ? nextLevel.minPoints - from : 0;
  const share = nextLevel
    ? span > 0
      ? Math.min(100, Math.max(0, ((points - from) / span) * 100))
      : 0
    : 100;
  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <p className="text-6xl font-semibold leading-none tracking-[-0.055em] tabular-nums">
          <Rolling value={points} />
        </p>
        <p className="text-right text-xl font-semibold leading-tight tracking-[-0.025em]">
          {level ? level.name : "No level yet"}
        </p>
      </div>
      <span
        aria-hidden
        className="kos-share mt-4 !h-2.5"
        style={{ "--share": `${share}%` } as CSSProperties}
      >
        <span />
      </span>
      <p className="mt-2 text-[15px] text-kos-muted">
        {nextLevel
          ? `${plural(Math.max(0, nextLevel.minPoints - points), "point")} to ${nextLevel.name}`
          : "That’s the top level."}
      </p>
    </div>
  );
}
