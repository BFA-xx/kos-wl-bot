"use client";

import Link from "next/link";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  calendarBars,
  calendarDays,
  weekThatFits,
  type CalendarBar,
  type Span,
} from "@/lib/team-calendar";
import { DayCard } from "./DayCard";

/** The names of the days along the top. */
const HEAD = 28;
/** A date's own line. */
const DATE = 25;

export interface MonthEntry extends Span {
  id: string;
  href: string;
  /** In full, for the pointer and for people who can't see the colours. */
  title: string;
  look: "solid" | "outline" | "soft";
  /** Which to show when a day is too full for all; the lowest wins. */
  rank: number;
}

const LOOK = {
  solid: "bg-kos-primary text-kos-on",
  outline: "text-kos-warn shadow-[inset_0_0_0_1.5px_currentColor]",
  soft: "bg-kos-border text-kos-fg",
};

/**
 * A month as weeks of days, exactly as tall as it is told to be. What a day
 * has no room for is counted, and a click on the day lists it all.
 */
export function MonthGrid({
  entries,
  from,
  weeks,
  month,
  today,
  height,
  way,
  ready = () => true,
  describe,
  empty,
  children,
}: {
  entries: MonthEntry[];
  from: number;
  weeks: number;
  month: number;
  today: number;
  height: number;
  way: "back" | "on" | null;
  ready?: (day: number) => boolean;
  /** What happens on a day, in words: "2 things opening or closing". */
  describe: (day: number) => string;
  empty: string;
  /** Everything on one day. */
  children: (day: number) => ReactNode;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const cell = useRef<HTMLButtonElement | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpened(null), []);

  const days = calendarDays(from, weeks * 7);
  const inside = (day: number) =>
    new Date(day).getMonth() === new Date(month).getMonth();
  // One date takes the Tab key; the arrows move between them.
  const [held, setHeld] = useState<number | null>(null);
  const tab =
    held !== null && days.includes(held)
      ? held
      : days.includes(today) && inside(today)
        ? today
        : month;

  const tall = Math.floor((height - HEAD) / weeks);
  const roomy = tall >= 128;
  const line = roomy ? 27 : 21;
  const rows = Math.max(0, Math.floor((tall - DATE - 3) / line));
  const plan = useMemo(
    () =>
      Array.from({ length: weeks }, (_, week) =>
        weekThatFits(
          calendarBars(
            entries,
            calendarDays(from, weeks * 7)[week * 7]!,
            7,
            (entry) => entry.rank,
          ),
          rows,
        ),
      ),
    [entries, from, weeks, rows],
  );

  function onKeyDown(event: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
      event.key
    ];
    const index = days.findIndex(
      (day) => String(day) === (event.target as HTMLElement).dataset.day,
    );
    const next = by === undefined || index < 0 ? undefined : days[index + by];
    if (next === undefined) return;
    event.preventDefault();
    setHeld(next);
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)
      ?.focus();
  }

  const quiet =
    days.every(ready) &&
    plan.every((week) => !week.shown.length && !week.more.some(Boolean));

  return (
    <div style={{ height }} className="relative">
      <div
        aria-hidden
        className="grid grid-cols-7 text-sm text-kos-muted"
        style={{ height: HEAD }}
      >
        {days.slice(0, 7).map((day) => (
          <span key={day} className="px-2">
            {new Date(day).toLocaleDateString("en-GB", { weekday: "short" })}
          </span>
        ))}
      </div>
      <div
        ref={grid}
        key={from}
        data-way={way ?? undefined}
        onKeyDown={onKeyDown}
        className="kos-weeks grid border-l border-t border-kos-border"
        style={{
          height: height - HEAD,
          gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))`,
        }}
      >
        {plan.map(({ shown, more }, week) => (
          <div key={days[week * 7]} className="relative">
            <div className="absolute inset-0 grid grid-cols-7">
              {days.slice(week * 7, week * 7 + 7).map((day, index) => (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  tabIndex={day === tab ? 0 : -1}
                  aria-haspopup="dialog"
                  aria-expanded={opened === day}
                  aria-current={day === today ? "date" : undefined}
                  aria-label={`${new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${describe(day)}`}
                  onClick={(event) => {
                    cell.current = event.currentTarget;
                    setHeld(day);
                    setOpened((was) => (was === day ? null : day));
                  }}
                  className={`kos-focus relative min-w-0 overflow-hidden border-b border-r border-kos-border text-left transition-colors hover:bg-white/[0.06] focus-visible:ring-inset ${
                    opened === day
                      ? "bg-white/[0.08]"
                      : day === today
                        ? "bg-kos-card"
                        : ""
                  }`}
                >
                  <span
                    className={`absolute left-2 top-0.5 text-[15px] font-semibold tabular-nums ${
                      day === today
                        ? "text-kos-hot"
                        : inside(day)
                          ? ""
                          : "font-normal text-kos-muted"
                    }`}
                  >
                    {new Date(day).getDate()}
                  </span>
                  {!ready(day) ? (
                    <span
                      className="kos-bone absolute inset-x-0 !rounded-none"
                      style={{ top: DATE, height: Math.max(6, line - 3) }}
                    />
                  ) : more[index] ? (
                    <span className="absolute right-1.5 top-1 text-xs font-medium text-kos-muted">
                      {more[index]}{" "}
                      {shown.some((bar) => bar.from <= index && index < bar.to)
                        ? "more"
                        : "on"}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <div
              className="pointer-events-none absolute inset-x-0 grid grid-cols-7"
              style={{ top: DATE, gridAutoRows: line }}
            >
              {shown.map((bar) => (
                <Bar
                  key={bar.item.id}
                  bar={bar}
                  end={days[week * 7 + bar.to] ?? Infinity}
                  roomy={roomy}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      {quiet ? (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-[17px] text-kos-muted">
          <span className="rounded-lg bg-kos-bg px-4 py-2">{empty}</span>
        </p>
      ) : null}
      <DayCard day={opened} from={cell} today={today} beside onClose={close}>
        {children}
      </DayCard>
    </div>
  );
}

function Bar({
  bar: { item, from, to, row },
  end,
  roomy,
}: {
  bar: CalendarBar<MonthEntry>;
  /** Midnight after its last day here; it goes on next week if later. */
  end: number;
  roomy: boolean;
}) {
  const ends = item.endAt !== null && Date.parse(item.endAt) <= end;
  return (
    <Link
      href={item.href}
      title={item.title}
      style={{
        gridColumn: `${from + 1} / ${to + 1}`,
        gridRow: row + 1,
        // The corner is cut where it really ends; an outline would break there.
        clipPath:
          ends && item.look !== "outline"
            ? "polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%)"
            : undefined,
      }}
      className={`kos-focus pointer-events-auto mb-0.5 ml-0.5 flex min-w-0 items-center px-1.5 font-semibold underline-offset-2 hover:underline focus-visible:ring-inset ${ends ? "mr-1" : ""} ${roomy ? "text-[13px]" : "text-xs"} ${LOOK[item.look]}`}
    >
      <span className="truncate">{item.name}</span>
    </Link>
  );
}
