"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import useSWR from "swr";
import { Crest } from "@/components/Face";
import { KosPointsSection } from "@/components/KosPointsSection";
import { Bone, Loading } from "@/components/live/Handoff";
import { MoreList } from "@/components/live/MoreList";
import { Rolling } from "@/components/live/Rolling";
import { EarnTasks } from "@/components/member/EarnTasks";
import { useNow } from "@/components/member/useMemberRaffles";
import { Empty, SectionTitle } from "@/components/ui";
import { ago, plural, signed } from "@/lib/format";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Org {
  slug: string;
  name: string;
  logoUrl: string | null;
}
interface PointsData {
  totalPoints: number;
  balances: {
    organizationId: string;
    org: Org;
    points: number;
    events: number;
  }[];
  recent: {
    id: string;
    delta: number;
    reason: string;
    createdAt: string;
    org: Org;
  }[];
  error?: string;
}

export default function MePointsPage() {
  const { data } = useSWR<PointsData>("/api/me/points", fetcher, {
    refreshInterval: 15000,
  });
  const now = useNow(60_000);
  if (data?.error) return <Empty>{data.error}</Empty>;
  const most = Math.max(1, ...(data?.balances ?? []).map((row) => row.points));

  return (
    <>
      <header className="mb-11 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div>
          <h1 className="text-lg font-semibold">Points</h1>
          <p className="mt-1 text-[clamp(4.5rem,15vw,9.5rem)] font-semibold leading-[0.85] tracking-[-0.065em] tabular-nums">
            {data ? (
              <Rolling value={data.totalPoints} />
            ) : (
              <Bone className="h-[0.8em] w-[2em]" />
            )}
          </p>
          <p className="mt-4 text-[15px] text-kos-muted">
            {data && data.balances.length > 1
              ? `to spend, across ${data.balances.length} communities`
              : "to spend"}
          </p>
        </div>
        <Link
          href="/me/rewards"
          data-magnetic
          className="kos-btn-primary min-h-12 px-6 text-base"
        >
          See the rewards
        </Link>
      </header>

      <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
        <section className="min-w-0">
          <SectionTitle>Earn more</SectionTitle>
          <EarnTasks />
        </section>

        <div className="min-w-0 space-y-12">
          <section>
            <SectionTitle>Where they are</SectionTitle>
            {!data ? (
              <Loading label="Loading points" rows={2} />
            ) : data.balances.length === 0 ? (
              <Empty>No points yet. Your first task will change that.</Empty>
            ) : (
              <ul className="divide-y divide-kos-border border-t border-kos-border">
                {data.balances.map((row) => (
                  <li key={row.organizationId}>
                    <Link
                      href={
                        row.org.slug ? `/c/${row.org.slug}` : "/me/communities"
                      }
                      className="kos-focus group flex items-center gap-3.5 rounded-xl py-3"
                    >
                      <Crest name={row.org.name} src={row.org.logoUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-4">
                          <span className="truncate font-semibold underline-offset-4 group-hover:underline">
                            {row.org.name}
                          </span>
                          <span className="text-xl font-semibold tabular-nums tracking-[-0.03em]">
                            {row.points.toLocaleString("en-US")}
                          </span>
                        </span>
                        <span
                          aria-hidden
                          className="kos-share mt-1.5"
                          style={
                            {
                              "--share": `${Math.max(0, (row.points / most) * 100)}%`,
                            } as CSSProperties
                          }
                        >
                          <span />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm text-kos-muted">
              Points from a community buy rewards from that same community.
            </p>
          </section>

          <section>
            <SectionTitle>Latest</SectionTitle>
            {!data ? (
              <Loading label="Loading the latest points" rows={3} />
            ) : data.recent.length === 0 ? (
              <Empty>Nothing yet.</Empty>
            ) : (
              <MoreList step={6}>
                {data.recent.map((row) => (
                  <li key={row.id} className="flex items-center gap-4 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {row.reason}
                      </span>
                      <span className="block truncate text-sm text-kos-muted">
                        {row.org.name}
                        {now === null ? "" : `, ${ago(row.createdAt, now)}`}
                      </span>
                    </span>
                    <span
                      aria-label={`${plural(Math.abs(row.delta), "point")} ${row.delta < 0 ? "spent" : "earned"}`}
                      className={`shrink-0 text-lg font-semibold tabular-nums tracking-[-0.02em] ${row.delta < 0 ? "text-kos-muted" : "text-kos-ok"}`}
                    >
                      {signed(row.delta)}
                    </span>
                  </li>
                ))}
              </MoreList>
            )}
          </section>
        </div>
      </div>

      <KosPointsSection />
    </>
  );
}
