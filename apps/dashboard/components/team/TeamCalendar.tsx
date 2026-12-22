"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { IconBack, IconPlus } from "@/components/icons";
import { RaffleArt } from "@/components/member/RaffleArt";
import { fetchJson, useNow } from "@/components/member/useMemberRaffles";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import {
  CALENDAR_DAYS,
  calendarBars,
  calendarDays,
  dayMoments,
  dayStart,
  itemNote,
  rangeTitle,
  weekStart,
  type CalendarBar,
  type CalendarItem,
} from "@/lib/team-calendar";
import { Loading } from "@/components/live/Handoff";

export function TeamCalendar() {
  const { slug } = useOrg();
  const canCreate = useCan(PERMISSIONS.RAFFLE_CREATE);
  const now = useNow(60_000);
  const [weeks, setWeeks] = useState(0);
  const from = now === null ? null : dayStart(weekStart(now), weeks * 7);
  const query =
    from === null
      ? null
      : `from=${new Date(from).toISOString()}&to=${new Date(dayStart(from, CALENDAR_DAYS)).toISOString()}`;
  const { data, error } = useSWR<{ items?: CalendarItem[]; error?: string }>(
    query ? `/api/${slug}/calendar?${query}` : null,
    fetchJson,
    { refreshInterval: 60_000 },
  );
  if (now === null || from === null) return null;

  const items = data?.items;
  const today = dayStart(now);
  const step =
    "kos-focus flex h-11 w-11 items-center justify-center rounded-xl border border-kos-border hover:bg-white/[0.06]";
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          {rangeTitle(from, now)}
        </h1>
        {weeks !== 0 ? (
          <button
            type="button"
            className="kos-btn kos-focus min-h-11"
            onClick={() => setWeeks(0)}
          >
            This week
          </button>
        ) : null}
        <button
          type="button"
          aria-label="One week earlier"
          className={step}
          onClick={() => setWeeks((value) => value - 1)}
        >
          <IconBack width={20} height={20} />
        </button>
        <button
          type="button"
          aria-label="One week later"
          className={step}
          onClick={() => setWeeks((value) => value + 1)}
        >
          <IconBack width={20} height={20} className="rotate-180" />
        </button>
        {canCreate ? (
          <Link
            href={`/${slug}/raffles/new`}
            className="kos-btn-primary kos-focus min-h-11"
          >
            <IconPlus strokeWidth={2.25} /> New raffle
          </Link>
        ) : null}
      </header>

      {!items ? (
        <div className="mt-8">
          {error || data?.error ? (
            <p role="alert" className="text-sm text-kos-muted">
              Couldn’t load the calendar. Trying again.
            </p>
          ) : (
            <Loading label="Loading the calendar" rows={6} />
          )}
        </div>
      ) : (
        <>
          <Grid
            bars={calendarBars(items, from)}
            from={from}
            today={today}
            now={now}
            slug={slug}
          />
          {/* Two days beside the grid; the whole range on phones. */}
          <div className="mt-8 hidden gap-12 md:grid md:grid-cols-2">
            {[today, dayStart(today, 1)].map((day, index) => (
              <Day
                key={day}
                heading={index === 0 ? "Today" : "Tomorrow"}
                items={items}
                day={day}
                now={now}
                slug={slug}
                inRange={day >= from && day < dayStart(from, CALENDAR_DAYS)}
              />
            ))}
          </div>
          <PhoneList
            items={items}
            from={from}
            today={today}
            now={now}
            slug={slug}
          />
        </>
      )}
    </>
  );
}

function Grid({
  bars,
  from,
  today,
  now,
  slug,
}: {
  bars: CalendarBar[];
  from: number;
  today: number;
  now: number;
  slug: string;
}) {
  const rows = Math.max(3, ...bars.map((bar) => bar.row + 1));
  return (
    <div className="mt-7 hidden overflow-x-auto md:block">
      <div
        className="grid min-w-[900px]"
        style={{
          gridTemplateColumns: `repeat(${CALENDAR_DAYS}, minmax(0, 1fr))`,
          gridTemplateRows: `auto repeat(${rows}, 82px)`,
        }}
      >
        {calendarDays(from).map((day, index) => {
          const current = day === today;
          return (
            <div key={day} className="contents">
              <div
                style={{ gridColumn: index + 1, gridRow: 1 }}
                aria-current={current ? "date" : undefined}
                className={`pb-3 text-center ${current ? "text-kos-hot" : ""}`}
              >
                <span
                  className={`block text-sm ${current ? "" : "text-kos-muted"}`}
                >
                  {new Date(day).toLocaleDateString("en-GB", {
                    weekday: "short",
                  })}
                </span>
                <span className="block text-[22px] font-semibold leading-tight tracking-[-0.03em]">
                  {new Date(day).getDate()}
                </span>
              </div>
              <div
                aria-hidden
                style={{ gridColumn: index + 1, gridRow: `2 / ${rows + 2}` }}
                className={`border-l border-kos-border ${current ? "bg-kos-card" : ""}`}
              />
            </div>
          );
        })}
        {bars.map((bar) => (
          <Bar key={bar.item.id} bar={bar} now={now} slug={slug} />
        ))}
      </div>
      {bars.length === 0 ? (
        <p className="mt-4 text-center text-[15px] text-kos-muted">
          Nothing is planned for these two weeks.
        </p>
      ) : null}
    </div>
  );
}

function Bar({
  bar: { item, from, to, row },
  now,
  slug,
}: {
  bar: CalendarBar;
  now: number;
  slug: string;
}) {
  const over =
    item.status === "ENDED" ||
    (item.endAt !== null && Date.parse(item.endAt) <= now);
  // Raffles still to finish carry the solid colour; the rest sit back.
  const solid = item.kind === "raffle" && !over && item.status !== "DRAFT";
  const days = to - from;
  const art = item.bannerUrl && days > 2;
  return (
    <Link
      href={`/${slug}/${item.path}`}
      title={`${item.name}. ${itemNote(item, now)}`}
      style={{
        gridColumn: `${from + 1} / ${to + 1}`,
        gridRow: row + 2,
        clipPath:
          "polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%)",
      }}
      className={`kos-focus group z-[1] mx-0.5 my-[5px] flex min-w-0 items-center gap-2.5 overflow-hidden focus-visible:ring-inset ${
        solid ? "bg-kos-primary text-kos-on" : "bg-kos-border text-kos-fg"
      }`}
    >
      {art ? (
        <RaffleArt
          src={item.bannerUrl}
          name={item.name}
          className="h-full w-12 shrink-0"
        />
      ) : null}
      {days === 1 ? (
        // One day is too narrow for a line of text, so the name takes them all.
        <strong className="line-clamp-3 px-1 text-xs font-semibold leading-tight [overflow-wrap:anywhere] underline-offset-2 group-hover:underline">
          {item.name}
        </strong>
      ) : (
        <span
          className={`min-w-0 pr-2 text-[13px] leading-snug ${art ? "" : "pl-2.5"}`}
        >
          <strong className="block truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">
            {item.name}
          </strong>
          <span className="block truncate">{itemNote(item, now)}</span>
        </span>
      )}
    </Link>
  );
}

function Moments({
  items,
  day,
  now,
  slug,
}: {
  items: CalendarItem[];
  day: number;
  now: number;
  slug: string;
}) {
  return (
    <ul className="divide-y divide-kos-border border-t border-kos-border">
      {dayMoments(items, day).map(({ time, item, text }) => (
        <li key={`${item.id}-${time}`}>
          <Link
            href={`/${slug}/${item.path}`}
            className="kos-focus group flex min-h-16 items-center gap-4 rounded-lg py-2.5"
          >
            <span
              className={`w-12 shrink-0 text-[17px] font-semibold tabular-nums ${time < now ? "text-kos-muted" : ""}`}
            >
              {new Date(time).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <RaffleArt
              src={item.bannerUrl}
              name={item.name}
              className="kos-cut h-11 w-11 shrink-0 [--cut:8px]"
            />
            <span className="min-w-0">
              <span className="block break-words font-semibold leading-snug underline-offset-4 group-hover:underline">
                {text}
              </span>
              <span className="block truncate text-sm text-kos-muted">
                {item.kind === "raffle"
                  ? item.detail
                  : item.kind === "raid"
                    ? "Raid"
                    : "Campaign"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Day({
  heading,
  inRange,
  ...rest
}: {
  heading: string;
  inRange: boolean;
  items: CalendarItem[];
  day: number;
  now: number;
  slug: string;
}) {
  if (!inRange) return null;
  const empty = dayMoments(rest.items, rest.day).length === 0;
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold tracking-[-0.02em]">
        {heading}
      </h2>
      {empty ? (
        <p className="border-t border-kos-border pt-3 text-[15px] text-kos-muted">
          Nothing opens or closes.
        </p>
      ) : (
        <Moments {...rest} />
      )}
    </section>
  );
}

/** A grid of 14 columns can't fit a phone, so list the days that matter. */
function PhoneList({
  items,
  from,
  today,
  now,
  slug,
}: {
  items: CalendarItem[];
  from: number;
  today: number;
  now: number;
  slug: string;
}) {
  const days = calendarDays(from).filter(
    (day) => dayMoments(items, day).length > 0,
  );
  const running = calendarBars(items, from).filter(
    ({ item }) =>
      Date.parse(item.startAt) < from &&
      (item.endAt === null ||
        Date.parse(item.endAt) >= dayStart(from, CALENDAR_DAYS)),
  );
  return (
    <div className="mt-6 space-y-7 md:hidden">
      {days.map((day) => (
        <section key={day}>
          <h2
            className={`mb-2 text-lg font-semibold tracking-[-0.02em] ${day === today ? "text-kos-hot" : ""}`}
          >
            {day === today
              ? "Today"
              : day === dayStart(today, 1)
                ? "Tomorrow"
                : new Date(day).toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
          </h2>
          <Moments items={items} day={day} now={now} slug={slug} />
        </section>
      ))}
      {days.length === 0 ? (
        <p className="text-[15px] text-kos-muted">
          Nothing opens or closes in these two weeks.
        </p>
      ) : null}
      {running.length > 0 ? (
        <p className="text-sm text-kos-muted">
          Running throughout: {running.map(({ item }) => item.name).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
