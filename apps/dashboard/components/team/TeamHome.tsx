"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Segmented } from "@/components/ui";
import { IconPlus } from "@/components/icons";
import { RaffleQuickActions } from "@/components/RaffleQuickActions";
import { RaffleArt } from "@/components/member/RaffleArt";
import { fetchJson, useNow } from "@/components/member/useMemberRaffles";
import { dayAndTime, shortTimeLeft } from "@/lib/member-raffles";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { lowerDay, needsHeading, type TeamNeed } from "@/lib/team-needs";
import { LiveColour, useArtColour } from "@/components/live/LiveColour";
import { Rolling } from "@/components/live/Rolling";
import { artChip } from "@/lib/live-colour";
import { EntryBars } from "./EntryBars";
import { NeedsList } from "./NeedsList";
import { Bone } from "@/components/live/Handoff";

interface HomeRaffle {
  id: number;
  projectName: string;
  title: string;
  status: string;
  spots: number;
  entryCount: number;
  startAt: string;
  endAt: string;
  bannerUrl: string | null;
}

interface Overview {
  error?: string;
  stats: {
    totalRaffles: number;
    liveRaffles: number;
    rangeRaffles: number;
    rangeEntries: number;
    rangeWinners: number;
    uniqueParticipants: number;
    trends: { raffles: number; entries: number; winners: number } | null;
  };
  series: { label: string; value: number }[];
  live: HomeRaffle[];
}

type Range = "7d" | "1m" | "3m" | "all";
const RANGES: { key: Range; label: string; long: string }[] = [
  { key: "7d", label: "7D", long: "last 7 days" },
  { key: "1m", label: "1M", long: "last 30 days" },
  { key: "3m", label: "3M", long: "last 90 days" },
  { key: "all", label: "All", long: "all time" },
];

export function TeamHome() {
  const { slug } = useOrg();
  const now = useNow(30_000);
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const [range, setRange] = useState<Range>("7d");
  const overview = useSWR<Overview>(
    `/api/${slug}/overview?range=${range}`,
    fetchJson,
    { refreshInterval: 5000, keepPreviousData: true },
  );
  const needs = useSWR<{ needs?: TeamNeed[]; error?: string }>(
    `/api/${slug}/needs`,
    fetchJson,
    { refreshInterval: 30_000 },
  );
  const list = needs.data?.needs;
  const data = overview.data?.stats ? overview.data : undefined;
  const failed = Boolean(overview.error || overview.data?.error);
  const [lit, setLit] = useState<number | null>(null);
  const running = data?.live.filter((raffle) => raffle.status === "LIVE") ?? [];
  const shown = running.find((raffle) => raffle.id === lit) ?? running[0];

  return (
    <>
      {shown ? (
        <LiveColour src={shown.bannerUrl} name={shown.projectName} />
      ) : null}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          {list ? needsHeading(list.length) : "Home"}
        </h1>
        {canCreate ? (
          <Link
            href={`/${slug}/raffles/new`}
            data-magnetic
            className="kos-btn-primary kos-focus min-h-11"
          >
            <IconPlus strokeWidth={2.25} /> New raffle
          </Link>
        ) : null}
      </header>

      <div className="mt-5">
        {needs.error || needs.data?.error ? (
          <p role="alert" className="text-sm text-kos-warn">
            Couldn’t check what needs you. It will try again in a moment.
          </p>
        ) : list && list.length > 0 && now !== null ? (
          <NeedsList needs={list} slug={slug} now={now} />
        ) : null}
      </div>

      <div className="mt-8 grid gap-x-12 gap-y-10 xl:grid-cols-[1.25fr_1fr]">
        <section aria-labelledby="live-now" className="min-w-0">
          <h2
            id="live-now"
            className="text-xl font-semibold tracking-[-0.02em]"
          >
            Live now
          </h2>
          <LiveRaffles
            raffles={data?.live ?? null}
            failed={failed}
            now={now}
            slug={slug}
            onChange={() => void overview.mutate()}
            onLight={setLit}
          />
        </section>
        <Entries
          data={data}
          failed={failed}
          range={range}
          onRange={setRange}
          slug={slug}
        />
      </div>
    </>
  );
}

function LiveRaffles({
  raffles,
  failed,
  now,
  slug,
  onChange,
  onLight,
}: {
  raffles: HomeRaffle[] | null;
  failed: boolean;
  now: number | null;
  slug: string;
  onChange: () => void;
  /** The raffle whose colours the page should take. */
  onLight: (id: number) => void;
}) {
  if (!raffles || now === null)
    return failed ? (
      <p role="alert" className="mt-4 text-sm text-kos-muted">
        Couldn’t load your raffles. Trying again.
      </p>
    ) : (
      <div aria-hidden className="kos-outline mt-4 grid gap-5 sm:grid-cols-2">
        {[0, 1].map((tile) => (
          <div key={tile}>
            <Bone className="kos-cut h-44 w-full [--cut:22px]" />
            <Bone className="mt-3.5 h-5 w-3/5" />
            <Bone className="mt-2.5 h-4 w-2/5" />
          </div>
        ))}
      </div>
    );
  const live = raffles.filter((raffle) => raffle.status === "LIVE");
  const upcoming = raffles
    .filter((raffle) => raffle.status === "UPCOMING")
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  return (
    <>
      {live.length > 0 ? (
        <ul className="mt-4 grid gap-x-5 gap-y-8 sm:grid-cols-2">
          {live.map((raffle) => (
            <LiveRaffle
              key={raffle.id}
              raffle={raffle}
              now={now}
              slug={slug}
              onChange={onChange}
              onLight={onLight}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[15px] text-kos-muted">
          No raffle is open right now.
        </p>
      )}

      {upcoming.length > 0 ? (
        <>
          <div className="mt-9 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-[-0.02em]">
              Opening next
            </h2>
            <Link
              href={`/${slug}/calendar`}
              className="kos-focus -my-3 rounded-lg py-3 text-sm font-medium text-kos-muted hover:text-kos-fg"
            >
              Open calendar
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-kos-border">
            {upcoming.map((raffle) => (
              <li key={raffle.id} className="flex items-center gap-2 py-2">
                <Link
                  href={`/${slug}/raffles/${raffle.id}`}
                  className="kos-focus group flex min-h-12 min-w-0 flex-1 items-center gap-3.5 rounded-lg"
                >
                  <RaffleArt
                    src={raffle.bannerUrl}
                    name={raffle.projectName}
                    className="kos-cut h-11 w-11 shrink-0 [--cut:8px]"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
                      {raffle.projectName}
                    </span>
                    <span className="block text-sm text-kos-muted">
                      Opens {lowerDay(dayAndTime(raffle.startAt, now))}
                    </span>
                  </span>
                </Link>
                <RowActions raffle={raffle} slug={slug} onChange={onChange} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

function LiveRaffle({
  raffle,
  now,
  slug,
  onChange,
  onLight,
}: {
  raffle: HomeRaffle;
  now: number;
  slug: string;
  onChange: () => void;
  onLight: (id: number) => void;
}) {
  const colour = useArtColour(raffle.bannerUrl, raffle.projectName);
  const chip = colour ? artChip(colour) : null;
  return (
    <li className="group min-w-0">
      <Link
        href={`/${slug}/raffles/${raffle.id}`}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") onLight(raffle.id);
        }}
        aria-label={`Open ${raffle.projectName}`}
        className="kos-focus relative block transition-transform duration-300 ease-out active:scale-[0.985] group-hover:-translate-y-1"
      >
        <RaffleArt
          lively
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-44 w-full [--cut:22px]"
        />
        <span
          className="absolute bottom-0 right-0 border-l-4 border-t-4 border-kos-bg px-3 py-1.5 text-sm font-semibold tabular-nums"
          style={{ background: chip?.fill, color: chip?.ink }}
        >
          {Date.parse(raffle.endAt) > now
            ? `${shortTimeLeft(raffle.endAt, now)} left`
            : "Closing now"}
        </span>
      </Link>
      <div className="mt-3 flex items-start gap-2">
        <Link
          href={`/${slug}/raffles/${raffle.id}`}
          className="kos-focus min-w-0 flex-1 rounded-lg"
        >
          <span className="line-clamp-2 text-lg font-semibold leading-tight tracking-[-0.02em]">
            {raffle.projectName}
          </span>
          <span className="mt-0.5 block truncate text-sm text-kos-muted">
            {raffle.spots.toLocaleString("en-US")}{" "}
            {raffle.spots === 1 ? "spot" : "spots"}, {raffle.title}
          </span>
        </Link>
        <span className="shrink-0 text-right text-[32px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
          <Rolling value={raffle.entryCount} />
          <span className="block text-sm font-normal tracking-normal text-kos-muted">
            {raffle.entryCount === 1 ? "entry" : "entries"}
          </span>
        </span>
        <RowActions raffle={raffle} slug={slug} onChange={onChange} />
      </div>
    </li>
  );
}

function RowActions({
  raffle,
  slug,
  onChange,
}: {
  raffle: HomeRaffle;
  slug: string;
  onChange: () => void;
}) {
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const canEdit = useCan(PERMISSIONS.RAFFLE_EDIT);
  const canDelete = useCan(PERMISSIONS.RAFFLE_DELETE);
  return (
    <div className="shrink-0">
      <RaffleQuickActions
        raffleId={raffle.id}
        projectName={raffle.projectName}
        canDuplicate={canCreate}
        canDelete={canDelete}
        orgSlug={slug}
        raffleStatus={raffle.status}
        onDeleted={onChange}
        editHref={canEdit ? `/${slug}/raffles/${raffle.id}?edit=1` : undefined}
      />
    </div>
  );
}

function Entries({
  data,
  failed,
  range,
  onRange,
  slug,
}: {
  data: Overview | undefined;
  failed: boolean;
  range: Range;
  onRange: (range: Range) => void;
  slug: string;
}) {
  const [copied, setCopied] = useState(false);
  const stats = data?.stats;
  const chosen = RANGES.find((option) => option.key === range)!;
  // These are rolling 24-hour stretches, so the last one is not "today".
  const bars = (data?.series ?? []).map((point, index, all) =>
    range === "7d" && index === all.length - 1
      ? { ...point, label: "Last 24h" }
      : point,
  );

  async function copyStats() {
    if (!stats) return;
    const text = [
      `KOS Raffle Stats, ${chosen.long}`,
      `Raffles: ${stats.rangeRaffles}`,
      `Entries: ${stats.rangeEntries}`,
      `Unique participants: ${stats.uniqueParticipants}`,
      `Winners: ${stats.rangeWinners}`,
      `Live now: ${stats.liveRaffles}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* The clipboard can be blocked; the numbers are on screen anyway. */
    }
  }

  return (
    <section aria-labelledby="entries" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="entries" className="text-xl font-semibold tracking-[-0.02em]">
          Entries, {chosen.long}
        </h2>
        <Segmented options={RANGES} value={range} onChange={onRange} />
      </div>
      {stats ? (
        <>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-6xl font-semibold leading-none tracking-[-0.05em] tabular-nums">
              <Rolling value={stats.rangeEntries} />
            </span>
            <Trend value={stats.trends?.entries} />
          </p>
          {bars.some((point) => point.value > 0) ? (
            <div className="mt-5">
              <EntryBars data={bars} />
            </div>
          ) : (
            <p className="mt-3 text-[15px] text-kos-muted">
              {range === "all"
                ? "Nobody has entered in the last 8 weeks."
                : "Nobody has entered yet in this time."}
            </p>
          )}
          {range === "all" && bars.some((point) => point.value > 0) ? (
            <p className="mt-2 text-sm text-kos-muted">
              Bars show the last 8 weeks.
            </p>
          ) : null}
          <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-kos-border pt-4">
            <Figure
              label="Raffles"
              value={stats.rangeRaffles}
              trend={stats.trends?.raffles}
            />
            <Figure label="People" value={stats.uniqueParticipants} />
            <Figure
              label="Winners"
              value={stats.rangeWinners}
              trend={stats.trends?.winners}
            />
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-x-5">
            <button
              type="button"
              onClick={copyStats}
              className="kos-focus min-h-11 rounded-lg text-sm font-medium text-kos-muted hover:text-kos-fg"
            >
              <span aria-live="polite">
                {copied ? "Copied" : "Copy these numbers"}
              </span>
            </button>
            <Link
              href={`/${slug}/analytics`}
              className="kos-focus inline-flex min-h-11 items-center rounded-lg text-sm font-medium text-kos-muted hover:text-kos-fg"
            >
              Open analytics
            </Link>
          </div>
        </>
      ) : failed ? (
        <p role="alert" className="mt-4 text-sm text-kos-muted">
          Couldn’t load the numbers. Trying again.
        </p>
      ) : (
        <div aria-hidden className="kos-outline mt-3">
          <Bone className="h-14 w-36" />
          <Bone className="mt-6 h-40 w-full" />
          <Bone className="mt-6 h-12 w-full" />
        </div>
      )}
    </section>
  );
}

function Figure({
  label,
  value,
  trend,
}: {
  label: string;
  value: number;
  trend?: number;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-kos-muted">{label}</dt>
      <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
        <Rolling value={value} />
        <Trend value={trend} />
      </dd>
    </div>
  );
}

/** Change against the stretch before, in words a screen reader can follow. */
function Trend({ value }: { value: number | undefined }) {
  if (!value) return null;
  const up = value > 0;
  return (
    <span
      className={`text-sm font-medium tracking-normal ${up ? "text-kos-ok" : "text-kos-muted"}`}
    >
      <span className="sr-only">{up ? "up" : "down"} </span>
      <span aria-hidden>{up ? "↑" : "↓"}</span> {Math.abs(value)}%
    </span>
  );
}
