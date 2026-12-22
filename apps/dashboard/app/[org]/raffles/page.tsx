"use client";

import useSWR from "swr";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  Empty,
  PageTitle,
  SectionTitle,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { IconPlus } from "@/components/icons";
import { RaffleQuickActions } from "@/components/RaffleQuickActions";
import { Loading } from "@/components/live/Handoff";
import { LiveColour } from "@/components/live/LiveColour";
import { Rolling } from "@/components/live/Rolling";
import { SearchField } from "@/components/live/SearchField";
import { RaffleArt } from "@/components/member/RaffleArt";
import { useNow } from "@/components/member/useMemberRaffles";
import { useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { plural } from "@/lib/format";
import { dayAndTime, shortTimeLeft } from "@/lib/member-raffles";
import { lowerDay } from "@/lib/team-needs";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Raffle {
  id: number;
  projectName: string;
  title: string;
  status: string;
  spots: number;
  entryCount: number;
  startAt: string;
  endAt: string;
  bannerUrl: string | null;
  createdByName: string | null;
}

type Filter = "" | "LIVE" | "UPCOMING" | "ENDED";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "", label: "All" },
  { key: "LIVE", label: "Live" },
  { key: "UPCOMING", label: "Upcoming" },
  { key: "ENDED", label: "Ended" },
];

/** What is running comes first, whatever was made last. */
const GROUPS: { status: string; title: string }[] = [
  { status: "LIVE", title: "Live now" },
  { status: "UPCOMING", title: "Opening next" },
  { status: "DRAFT", title: "Waiting to post" },
  { status: "ENDED", title: "Ended" },
  { status: "CANCELLED", title: "Cancelled" },
];

const NOTHING: Record<Filter, string> = {
  "": "No raffles yet. Start one here, or from Discord with /raffle.",
  LIVE: "No raffle is open right now.",
  UPCOMING: "Nothing is scheduled.",
  ENDED: "No raffle has ended yet.",
};

export default function RafflesPage() {
  return (
    <Suspense fallback={<Loading label="Loading raffles" art />}>
      <RafflesInner />
    </Suspense>
  );
}

function RafflesInner() {
  const { org } = useParams<{ org: string }>();
  const asked = useSearchParams().get("q")?.trim() ?? "";
  const [status, setStatus] = useState<Filter>("");
  const [query, setQuery] = useState(asked);
  const [q, setQ] = useState(asked);
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const now = useNow(20_000);

  // The top search opens this page with its words in the address.
  useEffect(() => {
    setQuery(asked);
    setQ(asked);
  }, [asked]);
  useEffect(() => {
    const words = query.trim();
    if (words === q) return;
    const timer = window.setTimeout(() => {
      setQ(words);
      window.history.replaceState(
        null,
        "",
        words ? `?q=${encodeURIComponent(words)}` : window.location.pathname,
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, q]);

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/api/${org}/raffles${qs ? `?${qs}` : ""}`;
  }, [org, q, status]);
  const { data, error, mutate } = useSWR<{
    raffles?: Raffle[];
    error?: string;
  }>(apiUrl, fetcher, { refreshInterval: 8000, keepPreviousData: true });
  const raffles = data?.raffles;

  const [lit, setLit] = useState<number | null>(null);
  const rest = useRef<number>();
  function point(id: number | null) {
    window.clearTimeout(rest.current);
    if (id !== null) rest.current = window.setTimeout(() => setLit(id), 160);
  }
  const shown =
    raffles?.find((raffle) => raffle.id === lit) ??
    raffles?.find((raffle) => raffle.status === "LIVE") ??
    raffles?.[0];

  return (
    <>
      {shown ? (
        <LiveColour src={shown.bannerUrl} name={shown.projectName} />
      ) : null}
      <PageTitle
        title="Raffles"
        action={
          canCreate ? (
            <Link
              href={`/${org}/raffles/new`}
              data-magnetic
              className="kos-btn-primary kos-focus min-h-11"
            >
              <IconPlus strokeWidth={2.25} /> New raffle
            </Link>
          ) : null
        }
      />
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={FILTERS} value={status} onChange={setStatus} />
        <SearchField
          value={query}
          onChange={setQuery}
          label="Search raffles"
          placeholder="Project, title, host or number"
        />
      </div>

      {!raffles ? (
        error || data?.error ? (
          <Empty>Couldn’t load your raffles. This page keeps trying.</Empty>
        ) : (
          <Loading label="Loading raffles" rows={6} art />
        )
      ) : raffles.length === 0 ? (
        <Empty
          action={
            q ? (
              <button
                type="button"
                className="kos-btn"
                onClick={() => setQuery("")}
              >
                Clear the search
              </button>
            ) : null
          }
        >
          {q ? `Nothing here matches “${q}”.` : NOTHING[status]}
        </Empty>
      ) : (
        <div className="space-y-10">
          {GROUPS.map((group) => {
            const list = raffles.filter(
              (raffle) => raffle.status === group.status,
            );
            if (list.length === 0) return null;
            return (
              <section key={group.status} aria-label={group.title}>
                {status ? null : <SectionTitle>{group.title}</SectionTitle>}
                <ul className="divide-y divide-kos-border border-t border-kos-border">
                  {list.map((raffle) => (
                    <Row
                      key={raffle.id}
                      raffle={raffle}
                      org={org}
                      now={now}
                      onPoint={point}
                      onChange={() => void mutate()}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

/** When it closes, opens or closed, in the words that matter now. */
function whenText(raffle: Raffle, now: number | null): string {
  if (now === null) return "";
  switch (raffle.status) {
    case "LIVE":
      return Date.parse(raffle.endAt) > now
        ? `${shortTimeLeft(raffle.endAt, now)} left`
        : "Closing now";
    case "UPCOMING":
      return `Opens ${lowerDay(dayAndTime(raffle.startAt, now))}`;
    case "DRAFT":
      return "Not in Discord yet";
    case "CANCELLED":
      return "Not run";
    default:
      return `Ended ${lowerDay(dayAndTime(raffle.endAt, now))}`;
  }
}

function Row({
  raffle,
  org,
  now,
  onPoint,
  onChange,
}: {
  raffle: Raffle;
  org: string;
  now: number | null;
  onPoint: (id: number | null) => void;
  onChange: () => void;
}) {
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const canEdit = useCan(PERMISSIONS.RAFFLE_EDIT);
  const canDelete = useCan(PERMISSIONS.RAFFLE_DELETE);
  const over = raffle.status === "ENDED" || raffle.status === "CANCELLED";
  const live = raffle.status === "LIVE";
  return (
    <li
      className="flex items-center gap-2 py-2.5"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onPoint(raffle.id);
      }}
      onPointerLeave={() => onPoint(null)}
    >
      <Link
        href={`/${org}/raffles/${raffle.id}`}
        className="kos-focus group flex min-w-0 flex-1 items-center gap-4 rounded-xl"
      >
        <RaffleArt
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className={`kos-cut shrink-0 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105 ${live ? "h-16 w-16 [--cut:12px] sm:h-20 sm:w-28" : "h-14 w-14 [--cut:10px]"}`}
        />
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate font-semibold leading-tight tracking-[-0.01em] transition-transform duration-300 group-hover:translate-x-1 ${live ? "text-lg sm:text-xl" : "text-[17px]"}`}
          >
            {raffle.projectName}
          </span>
          <span className="mt-0.5 block truncate text-sm text-kos-muted">
            {raffle.title}
            <span className="hidden sm:inline">
              , hosted by {raffle.createdByName ?? "someone unknown"}
            </span>
          </span>
          <span
            className={`mt-0.5 block truncate text-sm md:hidden ${live ? "text-kos-fg" : "text-kos-muted"}`}
          >
            {raffle.status === "UPCOMING" || raffle.status === "DRAFT"
              ? whenText(raffle, now)
              : `${plural(raffle.entryCount, "entry", "entries")}, ${lowerFirst(whenText(raffle, now))}`}
          </span>
        </span>
        <span className="hidden w-44 shrink-0 md:block">
          <StatusBadge status={raffle.status} />
          <span className="mt-0.5 block text-sm text-kos-muted">
            {whenText(raffle, now)}
          </span>
        </span>
        <span className="hidden w-28 shrink-0 text-right md:block">
          <span
            className={`block font-semibold leading-none tracking-[-0.03em] ${live ? "text-3xl" : "text-xl"}`}
          >
            <Rolling value={raffle.entryCount} />
          </span>
          <span className="mt-1 block text-sm text-kos-muted">
            for {plural(raffle.spots, "spot")}
          </span>
        </span>
      </Link>
      <RaffleQuickActions
        raffleId={raffle.id}
        projectName={raffle.projectName}
        canDuplicate={canCreate}
        canDelete={canDelete}
        orgSlug={org}
        raffleStatus={raffle.status}
        onDeleted={onChange}
        editHref={
          canEdit && !over ? `/${org}/raffles/${raffle.id}?edit=1` : undefined
        }
      />
    </li>
  );
}

const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);
