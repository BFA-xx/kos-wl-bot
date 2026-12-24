"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { IconPlus } from "@/components/icons";
import { NewRaffleModal } from "@/components/NewRaffleModal";
import { RaffleQuickActions } from "@/components/RaffleQuickActions";
import { DrawnArt } from "@/components/live/DrawnArt";
import { useArtColour } from "@/components/live/LiveColour";
import { RaffleArt } from "@/components/member/RaffleArt";
import { plural } from "@/lib/format";
import { artChip } from "@/lib/live-colour";
import { dayAndTime, shortTimeLeft } from "@/lib/member-raffles";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { lowerDay } from "@/lib/team-needs";

export interface HomeRaffle {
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

export interface FinishedRaffle extends HomeRaffle {
  winners: number;
  /** Drawn, but the results are not out yet. */
  held: boolean;
}

interface Place {
  now: number;
  slug: string;
  onChange: () => void;
}

export function RowActions({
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
  const over = raffle.status === "ENDED";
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
        editHref={
          canEdit && !over ? `/${slug}/raffles/${raffle.id}?edit=1` : undefined
        }
      />
    </div>
  );
}

/** A small raffle in a list: picture, name, and one line about it. */
export function RaffleRow({
  raffle,
  slug,
  onChange,
  children,
}: Omit<Place, "now"> & { raffle: HomeRaffle; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 py-2">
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
          <span className="block truncate text-sm text-kos-muted">
            {children}
          </span>
        </span>
      </Link>
      <RowActions raffle={raffle} slug={slug} onChange={onChange} />
    </li>
  );
}

/** One raffle with its whole banner, for when nothing else wants the space. */
function Showpiece({
  raffle,
  slug,
  chip,
  number,
  unit,
  children,
}: {
  raffle: HomeRaffle;
  slug: string;
  chip: string;
  number: number;
  unit: string;
  children: ReactNode;
}) {
  const colour = useArtColour(raffle.bannerUrl, raffle.projectName);
  const look = colour ? artChip(colour) : null;
  const href = `/${slug}/raffles/${raffle.id}`;
  return (
    <article className="group mt-4">
      <Link
        href={href}
        aria-label={`Open ${raffle.projectName}`}
        className="kos-focus relative block transition-transform duration-300 ease-out active:scale-[0.985] group-hover:-translate-y-1"
      >
        <RaffleArt
          lively
          whole
          src={raffle.bannerUrl}
          name={raffle.projectName}
          className="kos-cut h-52 w-full [--cut:26px] sm:h-72"
        />
        <span
          className="absolute bottom-0 right-0 border-l-4 border-t-4 border-kos-bg px-3 py-1.5 text-sm font-semibold tabular-nums"
          style={{ background: look?.fill, color: look?.ink }}
        >
          {chip}
        </span>
      </Link>
      <div className="mt-4 flex items-start gap-4">
        <Link href={href} className="kos-focus min-w-0 flex-1 rounded-lg">
          <span className="line-clamp-2 text-2xl font-semibold leading-tight tracking-[-0.03em]">
            {raffle.projectName}
          </span>
          <span className="mt-0.5 block truncate text-[15px] text-kos-muted">
            {plural(raffle.spots, "spot")}, {raffle.title}
          </span>
        </Link>
        <span className="shrink-0 text-right text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
          {number.toLocaleString("en-US")}
          <span className="mt-1 block text-sm font-normal tracking-normal text-kos-muted">
            {unit}
          </span>
        </span>
      </div>
      {children}
    </article>
  );
}

/** Nothing is open, but something is about to be. */
export function NextRaffle({
  raffle,
  now,
  slug,
}: Omit<Place, "onChange"> & { raffle: HomeRaffle }) {
  const canEdit = useCan(PERMISSIONS.RAFFLE_EDIT);
  const soon = Date.parse(raffle.startAt) > now;
  return (
    <Showpiece
      raffle={raffle}
      slug={slug}
      chip={
        soon ? `Opens in ${shortTimeLeft(raffle.startAt, now)}` : "Opening now"
      }
      number={raffle.spots}
      unit={raffle.spots === 1 ? "spot" : "spots"}
    >
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link
          href={`/${slug}/raffles/${raffle.id}`}
          className="kos-btn kos-focus min-h-11"
        >
          Open raffle
        </Link>
        {canEdit ? (
          <Link
            href={`/${slug}/raffles/${raffle.id}?edit=1`}
            className="kos-btn kos-focus min-h-11"
          >
            Edit
          </Link>
        ) : null}
        <span className="text-[15px] text-kos-muted sm:ml-1">
          Opens {lowerDay(dayAndTime(raffle.startAt, now))}
        </span>
      </div>
    </Showpiece>
  );
}

function outcome(raffle: FinishedRaffle): string {
  if (raffle.held) return "Winners drawn, results not out yet";
  if (raffle.winners === 0) return "No winners";
  return plural(raffle.winners, "winner");
}

/**
 * What finished last. It leads the page while nothing is open, and sits under
 * the open raffles while there is room.
 */
export function LatestResults({
  raffles,
  lead,
  now,
  slug,
  onChange,
}: Place & { raffles: FinishedRaffle[]; lead: boolean }) {
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const [again, setAgain] = useState<number | null>(null);
  const [first, ...others] = raffles;
  if (!first) return null;
  const rows = lead ? others : raffles.slice(0, 3);
  return (
    <section aria-labelledby="latest" className={lead ? "" : "mt-9"}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="latest" className="text-xl font-semibold tracking-[-0.02em]">
          Latest results
        </h2>
        <Link
          href={`/${slug}/raffles`}
          className="kos-focus -my-3 rounded-lg py-3 text-sm font-medium text-kos-muted hover:text-kos-fg"
        >
          All raffles
        </Link>
      </div>
      {lead ? (
        <Showpiece
          raffle={first}
          slug={slug}
          chip={`Closed ${lowerDay(dayAndTime(first.endAt, now))}`}
          number={first.entryCount}
          unit={first.entryCount === 1 ? "entry" : "entries"}
        >
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={`/${slug}/raffles/${first.id}`}
              className="kos-btn kos-focus min-h-11"
            >
              See results
            </Link>
            {canCreate ? (
              <button
                type="button"
                onClick={() => setAgain(first.id)}
                className="kos-btn kos-focus min-h-11"
              >
                Run it again
              </button>
            ) : null}
            <span className="text-[15px] text-kos-muted sm:ml-1">
              {outcome(first)}
            </span>
          </div>
        </Showpiece>
      ) : null}
      {rows.length > 0 ? (
        <ul
          className={`divide-y divide-kos-border ${lead ? "mt-5 border-t border-kos-border" : "mt-2"}`}
        >
          {rows.map((raffle) => (
            <RaffleRow
              key={raffle.id}
              raffle={raffle}
              slug={slug}
              onChange={onChange}
            >
              Closed {lowerDay(dayAndTime(raffle.endAt, now))},{" "}
              {plural(raffle.entryCount, "entry", "entries")},{" "}
              {outcome(raffle).toLowerCase()}
            </RaffleRow>
          ))}
        </ul>
      ) : null}
      {again !== null ? (
        <NewRaffleModal
          duplicate={{ raffleId: again, variant: "SAME" }}
          onClose={() => setAgain(null)}
        />
      ) : null}
    </section>
  );
}

/** A community that has never run a raffle. */
export function FirstRaffle({ slug }: { slug: string }) {
  const { name } = useOrg();
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  return (
    <section aria-labelledby="first">
      <div className="kos-cut relative h-52 w-full overflow-hidden [--cut:26px] sm:h-72">
        <DrawnArt name={name} />
      </div>
      <h2 id="first" className="mt-4 text-2xl font-semibold tracking-[-0.03em]">
        {canCreate ? "Run your first raffle" : "No raffles yet"}
      </h2>
      <p className="mt-1 max-w-md text-[15px] text-kos-muted">
        {canCreate
          ? "Pick a project, how many spots there are and when it closes. Mazli posts it in your server and draws the winners."
          : "Your team’s raffles show up here once the first one is made."}
      </p>
      {canCreate ? (
        <Link
          href={`/${slug}/raffles/new`}
          className="kos-btn-primary kos-focus mt-4 inline-flex min-h-11"
        >
          <IconPlus strokeWidth={2.25} /> New raffle
        </Link>
      ) : null}
    </section>
  );
}
