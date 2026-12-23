"use client";

import { useState, type ReactNode } from "react";
import { RowBones } from "@/components/live/Handoff";
import { calendarDays } from "@/lib/team-calendar";
import { dayName } from "./DayList";

/** Weeks as rows of dates; the one you tap opens underneath. */
export function PhoneCalendar({
  from,
  days: length,
  month = null,
  today,
  way,
  ready,
  count,
  describe,
  children,
}: {
  from: number;
  days: number;
  /** The first of the month shown; dates outside it sit back. */
  month?: number | null;
  today: number;
  way: "back" | "on" | null;
  ready: (day: number) => boolean;
  /** How much happens on a day. */
  count: (day: number) => number;
  /** The same in words, for people who can't see the dots. */
  describe: (day: number) => string;
  children: (day: number) => ReactNode;
}) {
  const days = calendarDays(from, length);
  const inside = (day: number) =>
    month === null || new Date(day).getMonth() === new Date(month).getMonth();
  const own = days.filter(inside);
  const [picked, setPicked] = useState<number | null>(null);
  const chosen =
    picked !== null && days.includes(picked)
      ? picked
      : own.includes(today)
        ? today
        : (own.find((day) => count(day) > 0) ?? own[0]!);
  return (
    <>
      <div
        key={from}
        data-way={way ?? undefined}
        className="kos-weeks grid grid-cols-7 gap-1"
      >
        {days.slice(0, 7).map((day) => (
          <span
            key={`name-${day}`}
            aria-hidden
            className="pb-1 text-center text-[13px] text-kos-muted"
          >
            {new Date(day).toLocaleDateString("en-GB", { weekday: "short" })}
          </span>
        ))}
        {days.map((day) => {
          const on = day === chosen;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${describe(day)}`}
              onClick={() => setPicked(day)}
              className={`kos-focus flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${length > 14 ? "h-11" : "h-[52px]"} ${
                on
                  ? "bg-kos-primary text-kos-on"
                  : day === today
                    ? "bg-white/[0.05] text-kos-hot"
                    : inside(day)
                      ? "bg-white/[0.05]"
                      : "text-kos-muted"
              }`}
            >
              <span className="text-lg font-semibold leading-none tabular-nums tracking-[-0.03em]">
                {new Date(day).getDate()}
              </span>
              <span aria-hidden className="flex h-1.5 gap-0.5">
                {ready(day) ? (
                  Array.from({ length: Math.min(3, count(day)) }, (_, dot) => (
                    <span
                      key={dot}
                      className="h-1.5 w-1.5 rounded-full bg-current"
                    />
                  ))
                ) : (
                  <span className="kos-bone h-1.5 w-4" />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <section aria-live="polite" className="mt-5">
        <h2
          className={`mb-2 text-xl font-semibold tracking-[-0.02em] ${chosen === today ? "text-kos-hot" : ""}`}
        >
          {dayName(chosen, today)}
        </h2>
        {ready(chosen) ? (
          children(chosen)
        ) : (
          <div aria-hidden className="kos-outline">
            <RowBones rows={3} art />
          </div>
        )}
      </section>
    </>
  );
}
