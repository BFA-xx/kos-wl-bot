"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { useParams } from "next/navigation";
import { Face } from "@/components/Face";
import {
  Empty,
  PageTitle,
  SectionTitle,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { plural } from "@/lib/format";
import { Bone, Loading } from "@/components/live/Handoff";
import { LiveColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { StatsShare } from "@/components/team/StatsShare";
import { TrendBars, type TrendPoint } from "@/components/team/TrendBars";
import { IconShare } from "@/components/icons";
import { useOrg } from "@/lib/org-context";
import { datesBack, type StatsPicture } from "@/lib/stats-image";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Analytics {
  entriesSeries: TrendPoint[];
  rafflesSeries: TrendPoint[];
  topRaffles: {
    id: number;
    projectName: string;
    title: string;
    entryCount: number;
    spots: number;
    status: string;
    createdByName: string | null;
    bannerUrl: string | null;
    hideEntries: boolean;
  }[];
  hosts: { name: string; raffles: number; entries: number }[];
  totalEntries: number;
  totalRaffles: number;
  error?: string;
}

const RANGES = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
];

export default function AnalyticsPage() {
  const { org } = useParams<{ org: string }>();
  const { name } = useOrg();
  const [days, setDays] = useState("30");
  const [sharing, setSharing] = useState(false);
  const { data } = useSWR<Analytics>(
    `/api/${org}/analytics?days=${days}`,
    fetcher,
    { keepPreviousData: true },
  );

  if (data?.error)
    return (
      <>
        <PageTitle title="Analytics" />
        <Empty>You don’t have permission to see analytics.</Empty>
      </>
    );

  const top = data?.topRaffles[0];
  const sum = (points: TrendPoint[]) =>
    points.reduce((total, point) => total + point.value, 0);
  const picture: StatsPicture | null = data
    ? {
        name,
        span: datesBack(Number(days), Date.now()),
        entries: sum(data.entriesSeries),
        figures: [
          { label: "New raffles", value: sum(data.rafflesSeries) },
          { label: "Raffles so far", value: data.totalRaffles },
        ],
        bars: data.entriesSeries.map((point, index, all) => ({
          value: point.value,
          // The end belongs to the next bar, so step back into this one.
          label: new Date(
            index === all.length - 1
              ? Date.parse(point.to) - 1
              : Date.parse(point.from),
          ).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        })),
        // Members see a count only while entries are open and not hidden, and
        // this picture ends up with them.
        top: data.topRaffles
          .filter(
            (raffle) =>
              raffle.status === "LIVE" &&
              !raffle.hideEntries &&
              raffle.entryCount > 0,
          )
          .slice(0, 3)
          .map((raffle) => ({
            // One project often runs a GTD and an FCFS raffle.
            name: [raffle.projectName, raffle.title].filter(Boolean).join(", "),
            entries: raffle.entryCount,
          })),
      }
    : null;
  return (
    <>
      {top ? <LiveColour src={top.bannerUrl} name={top.projectName} /> : null}
      <PageTitle
        title="Analytics"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Segmented options={RANGES} value={days} onChange={setDays} />
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={!data}
              onClick={() => setSharing(true)}
              className="kos-btn kos-focus min-h-11"
            >
              <IconShare width={18} height={18} strokeWidth={2} /> Share
            </button>
          </div>
        }
      />
      <StatsShare
        open={sharing}
        stats={picture}
        slug={org}
        onClose={() => setSharing(false)}
      />

      {data ? (
        <TrendBars
          entries={data.entriesSeries}
          raffles={data.rafflesSeries}
          span={`last ${days} days`}
        />
      ) : (
        <div aria-hidden className="kos-outline mb-12">
          <Bone className="h-16 w-40" />
          <Bone className="mt-9 h-64 w-full" />
        </div>
      )}

      <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
        <section className="min-w-0">
          <SectionTitle
            action={
              data ? (
                <span className="text-[15px] text-kos-muted">
                  {plural(data.totalEntries, "entry", "entries")} and{" "}
                  {plural(data.totalRaffles, "raffle")} in all
                </span>
              ) : null
            }
          >
            Most entered
          </SectionTitle>
          {!data ? (
            <Loading label="Loading raffles" art />
          ) : data.topRaffles.length === 0 ? (
            <Empty>No raffles yet.</Empty>
          ) : (
            <ol className="divide-y divide-kos-border border-t border-kos-border">
              {data.topRaffles.map((raffle) => (
                <li key={raffle.id}>
                  <Link
                    href={`/${org}/raffles/${raffle.id}`}
                    className="kos-focus group flex items-center gap-4 rounded-xl py-2.5"
                  >
                    <RaffleArt
                      src={raffle.bannerUrl}
                      name={raffle.projectName}
                      className="kos-cut h-14 w-14 shrink-0 transition-transform duration-300 [--cut:10px] group-hover:-rotate-3 group-hover:scale-105"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-4">
                        <span className="truncate font-semibold underline-offset-4 group-hover:underline">
                          {raffle.projectName}
                        </span>
                        <span className="shrink-0 text-xl font-semibold tabular-nums tracking-[-0.03em]">
                          {raffle.entryCount.toLocaleString("en-US")}
                        </span>
                      </span>
                      <span
                        aria-hidden
                        className="kos-share mt-1.5"
                        style={
                          {
                            "--share": `${top?.entryCount ? (raffle.entryCount / top.entryCount) * 100 : 0}%`,
                          } as CSSProperties
                        }
                      >
                        <span />
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-4 text-sm text-kos-muted">
                        <span className="truncate">
                          {raffle.title}, {plural(raffle.spots, "spot")}
                          {raffle.createdByName
                            ? `, hosted by ${raffle.createdByName}`
                            : ""}
                        </span>
                        <StatusBadge status={raffle.status} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="min-w-0">
          <SectionTitle>Hosts</SectionTitle>
          {!data ? (
            <Loading label="Loading hosts" />
          ) : data.hosts.length === 0 ? (
            <Empty>Nobody has hosted a raffle yet.</Empty>
          ) : (
            <ul className="divide-y divide-kos-border border-t border-kos-border">
              {data.hosts.map((host) => (
                <li
                  key={host.name}
                  className="flex min-h-16 items-center gap-3.5 py-2"
                >
                  <Face name={host.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {host.name}
                    </span>
                    <span className="block text-sm text-kos-muted">
                      {plural(host.raffles, "raffle")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xl font-semibold tabular-nums tracking-[-0.03em]">
                    {host.entries.toLocaleString("en-US")}
                    <span className="block text-sm font-normal tracking-normal text-kos-muted">
                      {host.entries === 1 ? "entry" : "entries"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
