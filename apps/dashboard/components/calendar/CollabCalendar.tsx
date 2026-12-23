"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { PartnerMark } from "@/components/CollabMedia";
import { IconBack } from "@/components/icons";
import { Segmented } from "@/components/Segmented";
import { useNow } from "@/components/member/useMemberRaffles";
import { plural } from "@/lib/format";
import {
  calendarDays,
  dayStart,
  monthsBetween,
  monthStart,
  monthTitle,
  monthWeeks,
  rangeTitle,
  weekStart,
} from "@/lib/team-calendar";
import { MonthGrid, type MonthEntry } from "./MonthGrid";
import { PhoneCalendar } from "./PhoneCalendar";
import { useRoom } from "./useRoom";
import { useSideways } from "./useSideways";

export type CollabCalendarMode = "MONTH" | "WEEK" | "AGENDA";

/** One date in a collab's life. */
export interface CollabDate {
  id: string;
  time: number;
  /** The project. */
  name: string;
  /** "Wallets due" */
  label: string;
  tone: "hosting" | "wallets" | "done";
  href: string;
  logo: string | null;
}

const MODES: { key: CollabCalendarMode; label: string }[] = [
  { key: "MONTH", label: "Month" },
  { key: "WEEK", label: "Week" },
  { key: "AGENDA", label: "List" },
];
const LOOK = { hosting: "solid", wallets: "outline", done: "soft" } as const;
const RANK = { hosting: 0, wallets: 1, done: 2 };
const LEAST = 240;
/** With this much room there is some to spare for what the colours mean. */
const SPARE = 470;
const LEGEND = 34;

/** Hosting days and wallet deadlines, fitted to the window like the raffles. */
export function CollabCalendar({
  dates,
  mode,
  day,
  onMode,
  onDay,
  children,
}: {
  dates: CollabDate[];
  mode: CollabCalendarMode;
  /** Any time in the month or week shown. */
  day: number;
  onMode: (mode: CollabCalendarMode) => void;
  onDay: (day: number) => void;
  /** The search and the filters, which share the calendar's own line. */
  children?: ReactNode;
}) {
  const now = useNow(60_000);
  const { ref, room } = useRoom<HTMLDivElement>(LEAST);
  const [way, setWay] = useState<"back" | "on" | null>(null);
  const today = dayStart(now ?? day);
  const list = mode === "AGENDA";
  const month = mode === "MONTH" ? monthStart(day) : null;
  const { from, weeks } =
    month === null ? { from: weekStart(day), weeks: 1 } : monthWeeks(month);
  const away =
    month === null
      ? from !== weekStart(today)
      : monthsBetween(today, month) !== 0;
  const unit = month === null ? "week" : "month";
  const phone = room !== null && room.width < 600;

  const byDay = useMemo(() => {
    const days = new Map<number, CollabDate[]>();
    for (const date of [...dates].sort((a, b) => a.time - b.time)) {
      const key = dayStart(date.time);
      days.set(key, [...(days.get(key) ?? []), date]);
    }
    return days;
  }, [dates]);
  const entries = useMemo(
    () =>
      dates.map(
        (date): MonthEntry => ({
          id: date.id,
          name: date.name,
          startAt: new Date(date.time).toISOString(),
          endAt: new Date(date.time + 1).toISOString(),
          href: date.href,
          title: `${date.name}. ${date.label}`,
          look: LOOK[date.tone],
          rank: RANK[date.tone],
        }),
      ),
    [dates],
  );

  function step(by: 1 | -1 | 0) {
    if (list) return;
    setWay(by === 0 ? (day > today ? "back" : "on") : by > 0 ? "on" : "back");
    onDay(
      by === 0
        ? Date.now()
        : month === null
          ? dayStart(from, by * 7)
          : monthStart(month, by),
    );
  }
  const sideways = useSideways<HTMLDivElement>(step);
  const on = (time: number) => byDay.get(time) ?? [];
  const describe = (time: number) => plural(on(time).length, "collab date");
  const rows = (time: number) =>
    on(time).length ? (
      <DateRows dates={on(time)} />
    ) : (
      <p className="border-t border-kos-border py-3 text-[15px] text-kos-muted">
        Nothing planned.
      </p>
    );
  const title = (style: "long" | "short") =>
    list
      ? "Every date"
      : month === null
        ? rangeTitle(from, today, 7, style)
        : monthTitle(month, style);
  const arrow =
    "kos-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-kos-border transition-colors hover:bg-white/[0.06]";
  const legend = room !== null && !phone && !list && room.height >= SPARE;
  const height = room ? room.height - (legend ? LEGEND : 0) : 0;

  return (
    <section data-testid="collab-calendar" aria-label="Calendar">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 items-center gap-2 max-sm:w-full sm:mr-auto">
          <h2 className="mr-auto text-2xl font-semibold tracking-[-0.03em] sm:mr-3">
            <span className="lg:hidden">{title("short")}</span>
            <span className="max-lg:hidden">{title("long")}</span>
          </h2>
          {list ? null : (
            <>
              <button
                type="button"
                className={arrow}
                onClick={() => step(-1)}
                aria-label={`Previous ${unit}`}
              >
                <IconBack width={20} height={20} />
              </button>
              <button
                type="button"
                className={arrow}
                onClick={() => step(1)}
                aria-label={`Next ${unit}`}
              >
                <IconBack width={20} height={20} className="rotate-180" />
              </button>
              {away ? (
                <button
                  type="button"
                  className="kos-btn kos-focus min-h-11 max-sm:px-3"
                  onClick={() => step(0)}
                >
                  Today
                </button>
              ) : null}
            </>
          )}
        </div>
        {children}
        <div role="group" aria-label="Calendar range" className="min-w-0">
          <Segmented
            options={MODES}
            value={mode}
            onChange={(next) => {
              setWay(null);
              onMode(next);
            }}
          />
        </div>
      </div>

      <div
        ref={ref}
        className="mt-4"
        style={{ minHeight: phone || list ? undefined : LEAST }}
      >
        <div ref={sideways.ref} {...sideways.swipe} className="touch-pan-y">
          {list ? (
            dates.length ? (
              <DateRows
                dates={[...byDay.values()].flat()}
                className="border-b border-kos-border"
              />
            ) : (
              <p className="text-[15px] text-kos-muted">
                No dates yet. Hosting dates and wallet deadlines show up here.
              </p>
            )
          ) : room === null || now === null ? null : phone ? (
            <PhoneCalendar
              from={from}
              days={weeks * 7}
              month={month}
              today={today}
              way={way}
              ready={() => true}
              count={(time) => on(time).length}
              describe={describe}
            >
              {rows}
            </PhoneCalendar>
          ) : month !== null ? (
            <MonthGrid
              entries={entries}
              from={from}
              weeks={weeks}
              month={month}
              today={today}
              height={height}
              way={way}
              describe={describe}
              empty="No collab dates this month."
            >
              {rows}
            </MonthGrid>
          ) : (
            <div
              key={from}
              data-way={way ?? undefined}
              className="kos-weeks grid grid-cols-7"
              style={{ height }}
            >
              {calendarDays(from, 7).map((time) => (
                <WeekDay
                  key={time}
                  time={time}
                  current={time === today}
                  dates={on(time)}
                />
              ))}
            </div>
          )}
          {legend ? (
            <p className="pt-3 text-sm leading-[22px] text-kos-muted">
              Solid is a hosting day. Outlined is a wallet deadline. Plain is
              finished.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function WeekDay({
  time,
  current,
  dates,
}: {
  time: number;
  current: boolean;
  dates: CollabDate[];
}) {
  return (
    <div
      aria-current={current ? "date" : undefined}
      className={`flex min-h-0 min-w-0 flex-col border-l border-kos-border ${current ? "bg-kos-card" : ""}`}
    >
      <div
        className={`shrink-0 pb-2 pt-1.5 text-center ${current ? "text-kos-hot" : ""}`}
      >
        <div className={`text-sm ${current ? "" : "text-kos-muted"}`}>
          {new Date(time).toLocaleDateString("en-GB", { weekday: "short" })}
        </div>
        <div className="text-[22px] font-semibold leading-tight tracking-[-0.03em]">
          {new Date(time).getDate()}
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-1.5 pb-1.5">
        {dates.map((date) => (
          <Link
            key={date.id}
            href={date.href}
            title={`${date.name}. ${date.label}`}
            className={`kos-focus block px-2 py-1.5 text-[13px] leading-snug underline-offset-2 hover:underline focus-visible:ring-inset ${
              date.tone === "hosting"
                ? "bg-kos-primary text-kos-on"
                : date.tone === "wallets"
                  ? "text-kos-warn shadow-[inset_0_0_0_1.5px_currentColor]"
                  : "bg-kos-border text-kos-fg"
            }`}
          >
            <span className="line-clamp-2 font-semibold [overflow-wrap:anywhere]">
              {date.name}
            </span>
            <span className="block">{date.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function DateRows({
  dates,
  className = "",
}: {
  dates: CollabDate[];
  className?: string;
}) {
  return (
    <ul className={className}>
      {dates.map((date) => (
        <li key={date.id} className="border-t border-kos-border">
          <Link
            href={date.href}
            className="kos-focus group flex min-h-16 items-center gap-4 rounded-lg py-2.5"
          >
            <span className="w-16 shrink-0 text-[15px] font-semibold tabular-nums">
              {new Date(date.time).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              })}
            </span>
            <PartnerMark
              name={date.name}
              src={date.logo}
              className="kos-cut h-11 w-11 [--cut:8px]"
            />
            <span className="min-w-0">
              <span className="block truncate font-semibold underline-offset-4 group-hover:underline">
                {date.name}
              </span>
              <span
                className={`block text-sm ${date.tone === "wallets" ? "text-kos-warn" : "text-kos-muted"}`}
              >
                {date.label}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
